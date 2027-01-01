"""Routing and durable transitions for Baidu transfers. No HTTP inside SQLite transactions."""

import hashlib
import json
import posixpath
import threading
import time
import uuid

from .baidu import Baidu, BaiduError, InvalidShare
from .connectors import _extract_resolution, _extract_seasons
from .core import clean_folder_title, safe_folder
from .matching import alternate_title, identify, ranked, release_grade, verify_media
from .resource_site import ResourceSite, SiteError, parse_share, safe_label

ACTIVE = "kind='baidu' AND status NOT IN ('failed','cancelled')"
WAIT = 6 * 3600


def account_key(cfg):
    return hashlib.sha256(("baidu:" + str(cfg["uid"])).encode()).hexdigest()


def work_key(work):
    return work.get("site_key", "") + (f"#{work['season']}" if work.get("season") else "")


class BaiduFlow:
    def __init__(self, store):
        self.store = store
        self.site = ResourceSite(store)
        self.transport = None
        self.refs = {}
        self._refs_lock = threading.Lock()

    def config(self):
        conn = self.store.connection("baidu", private=True)
        if not conn or not conn["enabled"]:
            raise BaiduError("请先在设置中绑定百度网盘")
        return conn["config"]

    def _ref(self, kind, data, revision):
        handle = "bd-" + uuid.uuid4().hex
        with self._refs_lock:
            now = time.monotonic()
            while self.refs and (len(self.refs) >= 4096 or next(iter(self.refs.values()))[0] < now):
                self.refs.pop(next(iter(self.refs)))
            self.refs[handle] = (now + 600, kind, data, revision)
        return handle

    def _read(self, handle, expected):
        with self._refs_lock:
            ref = self.refs.get(handle)
        if not ref or ref[0] < time.monotonic() or expected != ref[1]:
            raise SiteError("结果已过期，请重新搜索或导入")
        if ref[3] and self.site.connection()["revision"] != ref[3]:
            raise SiteError("本站授权已更新，请重新搜索")
        return ref[2]

    def works(self, q, page=1, subject_id="", year=None):
        revision = self.site.connection()["revision"]
        if subject_id:
            result = identify(self.site, dict(title=q, subject_id=subject_id, year=year))
            data = {"items": [result] if result else [], "page": 1, "pages": 1 if result else 0}
        else:
            data = self.site.search(q, page)
            alias = alternate_title(q)
            if alias != q:
                data = dict(data, alternate=alias)
        items = []
        for w in data["items"]:
            seasons = _extract_seasons(w["title"] + " " + w.get("name", ""))
            if not w.get("season") and len(seasons) == 1:
                w = dict(w, season=next(iter(seasons)))
            items.append(dict(w, ref=self._ref("work", w, revision)))
        return dict(data, items=items)

    def _preview(self, work, row, revision=""):
        return dict(
            id=self._ref("share", (work, row), revision),
            kind="baidu",
            title=work["title"],
            name=row["name"],
            resolution=_extract_resolution(row),
            grade=release_grade(work, row["name"]),
        )

    def shares(self, handle):
        work = self._read(handle, "work")
        revision = self.site.connection()["revision"]
        rows, skipped = self.site.shares(work)
        return {"items": [self._preview(work, row, revision) for row in rows], "skipped": skipped}

    def copy_text(self, handle):
        _, row = self._read(handle, "share")
        return f"https://pan.baidu.com/s/{row['key']}?pwd={row['code']}"

    def preview_import(self, text, title):
        row = parse_share(text)
        label = safe_label(title) or "百度分享"
        return self._preview({"title": label}, dict(row, name=label))

    def manual(self, handle):
        work, row = self._read(handle, "share")
        return self.enqueue(work, [row], "manual", account_key(self.config()))

    @staticmethod
    def _existing(db, account, work, shares, auto):
        base = "SELECT * FROM tasks WHERE " + ACTIVE + " AND account_key=? AND "
        subject = work.get("subject_id") or ""
        key = work_key(work)
        if auto and (subject or key):
            match = db.execute(
                base + "((?<>'' AND subject_id=?) OR (?<>'' AND work_key=?)) ORDER BY created DESC LIMIT 1",
                (account, subject, subject, key, key),
            ).fetchone()
            if match:
                if subject and match["subject_id"] and match["subject_id"] != subject:
                    raise SiteError("站内作品与已入库条目编号冲突，请手动核对")
                return match
        for row in shares:
            match = db.execute(base + "resource_key=?", (account, row["hash"])).fetchone()
            if match:
                if auto and subject and match["subject_id"] and match["subject_id"] != subject:
                    raise SiteError("同一分享已关联其他豆瓣作品，请核对目标季")
                return match
        return None

    def _insert(self, db, work, shares, origin, account, root, attempt=1):
        tid = uuid.uuid4().hex
        now = time.time()
        title = work["title"]
        if work.get("year"):
            title += f" ({work['year']})"
        folder = posixpath.join(root, safe_folder(clean_folder_title(title)) + " [" + tid[:8] + "]")
        db.execute(
            """INSERT INTO tasks(id,title,kind,downloader_id,folder,created,updated,
                   account_key,resource_key,work_key,subject_id,version,phase,origin,attempt,message)
                   VALUES(?,?,'baidu','baidu',?,?,?,?,?,?,?,?,'prepare',?,?,?)""",
            (
                tid,
                work["title"],
                folder,
                now,
                now,
                account,
                shares[0]["hash"],
                work_key(work),
                work.get("subject_id") or "",
                shares[0]["name"],
                origin,
                attempt,
                "等待百度转存",
            ),
        )
        private = dict(work=work, shares=shares, root=root)
        db.execute("INSERT INTO task_private VALUES(?,?)", (tid, self.store.protect(private)))
        return tid

    def enqueue(self, work, shares, origin, account, item=None):
        auto = origin != "manual"
        with self.store.write_db() as db:
            row = db.execute("SELECT * FROM connections WHERE kind='baidu' AND enabled=1").fetchone()
            if not row:
                raise BaiduError("请先绑定百度网盘")
            conn = self.store._decode_connection(row, private=True)
            if not conn["enabled"] or account_key(conn["config"]) != account:
                raise BaiduError("百度账号已变更，请重新选择")
            if auto:
                mode = db.execute("SELECT value FROM settings WHERE key='mode'").fetchone()
                if not mode or mode[0] != "baidu":
                    return None
            if item:
                sub = db.execute(
                    """SELECT s.data FROM subscriptions s JOIN watchlist w ON s.id=w.subscription_id
                    WHERE w.id=? AND w.status='waiting'""",
                    (item["id"],),
                ).fetchone()
                sub = json.loads(sub[0]) if sub else {}
                if not (
                    sub.get("enabled") and sub.get("auto_download") and sub.get("downloader_id") == "baidu"
                ):
                    return None
            existing = self._existing(db, account, work, shares, auto)
            if existing:
                tid = existing["id"]
                if work.get("subject_id") and not existing["subject_id"]:
                    db.execute("UPDATE tasks SET subject_id=? WHERE id=?", (work["subject_id"], tid))
                if work_key(work) and not existing["work_key"]:
                    db.execute("UPDATE tasks SET work_key=? WHERE id=?", (work_key(work), tid))
            elif not shares:
                return None
            else:
                tid = self._insert(db, work, shares[:3], origin, account, conn["config"]["root"])
            if item:
                db.execute(
                    """UPDATE watchlist SET status='queued', task_id=?,search_message='',last_search=?
                           WHERE id=?""",
                    (tid, time.time(), item["id"]),
                )
        return self.store.task(tid)

    def auto(self, item, shortcut=False):
        account = account_key(self.config())
        origin = "shortcut" if shortcut else "douban"
        link = None if shortcut else item
        if item.get("subject_id"):
            known = self.enqueue(item, [], origin, account, link)
            if known:
                return known
        revision = self.site.connection()["revision"]
        work = identify(self.site, item)
        if not work:
            return None
        known = self.enqueue(work, [], origin, account, link)
        if known:
            return known
        rows, skipped = self.site.shares(work)
        if self.site.connection()["revision"] != revision:
            raise SiteError("本站授权已更新，请重新检索")
        candidates = ranked(work, rows)
        # Don't let the first three dead shares starve the fourth on the next search.
        with self.store.db() as db:
            prior = {
                r[0]: r[1]
                for r in db.execute(
                    """SELECT resource_key, MAX(updated) FROM tasks
                WHERE kind='baidu' AND phase='invalid' AND account_key=? AND work_key=?
                GROUP BY resource_key""",
                    (account, work_key(work)),
                )
            }
        candidates.sort(key=lambda r: prior.get(r["hash"], 0))
        if skipped and not candidates:
            raise SiteError("分享提取码缺失或冲突，请手动核对")
        return self.enqueue(work, candidates, origin, account, link)

    def search_waiting(self, item):
        delay, msg = WAIT, "暂未找到适合的百度分享"
        try:
            if self.auto(item):
                return True
        except (SiteError, BaiduError) as exc:
            msg, delay = str(exc), 300
        except Exception:
            msg, delay = "百度入库检索异常，请稍后重试", 300
        with self.store.write_db() as db:
            db.execute(
                """UPDATE watchlist SET next_search_at=?,search_message=? WHERE id=? AND status='waiting'
                          AND (SELECT value FROM settings WHERE key='mode')='baidu'""",
                (time.time() + delay, msg, item["id"]),
            )

    def _invalid(self, task, payload, reason):
        with self.store.write_db() as db:
            tid = task["id"]
            db.execute(
                "UPDATE tasks SET status='failed',phase='invalid',message=?,updated=? WHERE id=?",
                (reason, time.time(), tid),
            )
            db.execute("DELETE FROM task_private WHERE task_id=?", (tid,))
            if task["origin"] == "manual":
                return
            more = payload["shares"][1:]
            if more and task["attempt"] < 3:
                match = self._existing(db, task["account_key"], payload["work"], more, True)
                new = (
                    match["id"]
                    if match
                    else self._insert(
                        db,
                        payload["work"],
                        more,
                        task["origin"],
                        task["account_key"],
                        payload["root"],
                        task["attempt"] + 1,
                    )
                )
                db.execute("UPDATE watchlist SET task_id=? WHERE task_id=?", (new, tid))
            else:
                db.execute(
                    """UPDATE watchlist SET task_id=NULL,status='waiting',next_search_at=?,search_message=?
                           WHERE task_id=?""",
                    (time.time() + WAIT, "本轮分享均不可用，等待下次检索", tid),
                )

    def _check(self, remote, task, payload):
        tid = task["id"]
        cursor = payload.setdefault("cursor", {})
        entries = remote.scan(task["folder"], payload["roots"], cursor)
        if entries is None:
            with self.store.write_db() as db:
                db.execute(
                    "UPDATE task_private SET payload=? WHERE task_id=?", (self.store.protect(payload), tid)
                )
                db.execute(
                    "UPDATE tasks SET next_check=?,message=?,updated=? WHERE id=?",
                    (
                        time.time() + 15,
                        f"正在核对目录，已检查 {len(cursor['seen'])} 个文件夹",
                        time.time(),
                        tid,
                    ),
                )
            return
        payload.pop("cursor", None)
        if task["phase"] == "unknown" and not entries:
            self._defer(task, "尚未确认写入")
            return
        files, media, label = verify_media(payload["work"], entries, task["folder"])
        if files:
            with self.store.write_db() as db:
                db.execute(
                    """UPDATE tasks SET status='completed',phase='verified',files=?,media=?,progress=100,
                    message=?,updated=? WHERE id=?""",
                    (json.dumps(files), json.dumps(media), "百度 · 已验证入库 · " + label, time.time(), tid),
                )
                # Keep the non-credential root manifest for a future read-only recount.
                db.execute(
                    "UPDATE task_private SET payload=? WHERE task_id=?", (self.store.protect(payload), tid)
                )
        else:
            with self.store.write_db() as db:
                db.execute(
                    "UPDATE task_private SET payload=? WHERE task_id=?", (self.store.protect(payload), tid)
                )
            self._defer(task, "未找到可确认的正片")

    def _defer(self, task, reason):
        delays = (30, 120, 600)
        checks = task["checks"]
        prefix = "已转存" if task["phase"] == "saved" else "转存结果未知"
        message = prefix + " · " + reason + "，" + ("待核对" if checks >= len(delays) else "将再次核对")
        with self.store.write_db() as db:
            db.execute(
                """UPDATE tasks SET status=?,message=?,checks=checks+1,next_check=?,updated=?
                        WHERE id=?""",
                (
                    "needs_review"
                    if checks >= len(delays)
                    else "downloaded"
                    if task["phase"] == "saved"
                    else "needs_review",
                    message,
                    time.time() + delays[checks] if checks < len(delays) else -1,
                    time.time(),
                    task["id"],
                ),
            )

    def _run(self, task, cfg):
        tid = task["id"]
        remote = Baidu(cfg, self.transport)
        try:
            payload = self.store.task_private(tid)
            remote.identity()
            if task["phase"] == "prepare":
                try:
                    manifest = remote.preflight(payload["shares"][0])
                    roots = manifest["roots"]
                    if (
                        task["origin"] != "manual"
                        and len(roots) == 1
                        and release_grade(
                            {**payload["work"], "season": None}
                            if roots[0]["dir"] and not _extract_seasons(roots[0]["name"])
                            else payload["work"],
                            roots[0]["name"],
                        )
                        is None
                    ):
                        raise InvalidShare("分享清单与目标版本不符")
                except InvalidShare as exc:
                    self._invalid(task, payload, str(exc))
                    return
                if account_key(self.config()) != task["account_key"]:
                    raise BaiduError("等待原百度账号重新绑定")
                remote.prepare(task["folder"])
                payload = {"work": payload["work"], "roots": [x["name"] for x in roots]}
                with self.store.write_db() as db:
                    active = db.execute(
                        "SELECT * FROM connections WHERE kind='baidu' AND enabled=1"
                    ).fetchone()
                    if (
                        not active
                        or account_key(self.store._decode_connection(active, True)["config"])
                        != task["account_key"]
                    ):
                        raise BaiduError("等待原百度账号重新绑定")
                    db.execute(
                        "UPDATE task_private SET payload=? WHERE task_id=?",
                        (self.store.protect(payload), tid),
                    )
                    db.execute("UPDATE tasks SET phase='writing',message='百度转存中' WHERE id=?", (tid,))
                task["phase"] = "unknown"
                try:
                    remote.transfer(manifest, task["folder"])
                except Exception:
                    with self.store.write_db() as db:
                        db.execute(
                            """UPDATE tasks SET phase='unknown',status='needs_review',message=?,
                        next_check=?,updated=? WHERE id=?""",
                            ("百度转存结果不明，只核对原目录", time.time() + 30, time.time(), tid),
                        )
                    return
                with self.store.write_db() as db:
                    db.execute(
                        """UPDATE tasks SET status='downloaded',phase='saved',message='已转存 · 正在核对',
                                  updated=? WHERE id=?""",
                        (time.time(), tid),
                    )
                task["phase"] = "saved"
            self._check(remote, task, payload)
        except Exception as exc:
            reason = str(exc) if isinstance(exc, BaiduError) else "百度任务异常，请核对"
            if task["phase"] == "prepare":
                with self.store.write_db() as db:
                    db.execute(
                        "UPDATE tasks SET status='paused',message=?,updated=? WHERE id=?",
                        (reason, time.time(), tid),
                    )
            else:
                self._defer(task, reason)
        finally:
            remote.close()

    def tick(self):
        try:
            cfg = self.config()
        except BaiduError:
            return
        account = account_key(cfg)
        # Bound each turn so the old magnet queue and Douban cannot be starved.
        for _ in range(3):
            with self.store.write_db() as db:
                row = db.execute(
                    """SELECT * FROM tasks WHERE kind='baidu' AND account_key=? AND
                      ((status='queued' AND phase='prepare') OR
                       (status IN ('needs_review','downloaded') AND phase IN ('saved','unknown')
                       AND next_check>=0 AND next_check<=?)) ORDER BY created LIMIT 1""",
                    (account, time.time()),
                ).fetchone()
                if not row:
                    return
                if row["phase"] == "prepare":
                    db.execute(
                        "UPDATE tasks SET status='submitting',updated=? WHERE id=?", (time.time(), row["id"])
                    )
            self._run(dict(row), cfg)

    def action(self, tid, action):
        account = account_key(self.config())
        with self.store.write_db() as db:
            task = db.execute("SELECT * FROM tasks WHERE id=? AND kind='baidu'", (tid,)).fetchone()
            if not task or task["account_key"] != account:
                raise BaiduError("请先绑定该任务的原百度账号")
            if action == "recheck" and task["phase"] in ("saved", "unknown", "verified"):
                if task["phase"] == "verified":
                    db.execute("UPDATE tasks SET status='downloaded',phase='saved' WHERE id=?", (tid,))
                db.execute(
                    "UPDATE tasks SET next_check=0,checks=0,message='等待核对原目录' WHERE id=?", (tid,)
                )
            elif action == "retry" and task["status"] == "paused" and task["phase"] == "prepare":
                db.execute("UPDATE tasks SET status='queued',message='等待百度转存' WHERE id=?", (tid,))
            elif action == "cancel" and task["status"] in ("queued", "paused"):
                db.execute("UPDATE tasks SET status='cancelled',message='本地任务已取消' WHERE id=?", (tid,))
                db.execute("UPDATE watchlist SET status='baseline',task_id=NULL WHERE task_id=?", (tid,))
                db.execute("DELETE FROM task_private WHERE task_id=?", (tid,))
            else:
                raise BaiduError("当前任务不允许此操作，已提交的任务只能核对原目录")
        return self.store.task(tid)
