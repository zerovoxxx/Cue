"""Read-only, fixed-origin adapter for the two resource catalog endpoints."""

import hashlib
import re
import threading
import time
from datetime import datetime, timezone
from email.utils import parsedate_to_datetime
from urllib.parse import parse_qs, urlsplit

import httpx
from bs4 import BeautifulSoup

BASE = "https://www.xn--74qz10cqsltibh40akss.com"
KINDS = {"mv": "电影", "tv": "电视剧", "ac": "动漫"}
BAD_DATA = "资源站返回格式变化，已暂停本次检索"
BROWSER_EXPIRED = "资源站提示浏览器验证已过期，已暂停自动检索。请在站点完成验证后复查。"
LINK = re.compile(r"https?://pan\.baidu\.com/(?:s/[\w-]+|share/init)(?:\?[A-Za-z0-9&%_+=.-]+)?", re.ASCII)
CODE = re.compile(r"(?:提取码|访问码|密码|口令)\s*[:：=]?\s*([a-zA-Z0-9]{4})(?![a-zA-Z0-9])")


class SiteError(ValueError):
    pass


def safe_label(raw):
    return CODE.sub("", LINK.sub("", str(raw or ""))).strip()[:200]


def parse_share(text, separate=""):
    links = LINK.findall(text)
    if len(links) != 1:
        raise SiteError("请一次选择一条百度网盘分享")
    u = urlsplit(links[0])
    query = parse_qs(u.query)
    key = u.path[3:] if u.path.startswith("/s/") else "1" + query.get("surl", [""])[0]
    if not re.fullmatch(r"1[a-zA-Z0-9_-]{2,64}", key):
        raise SiteError("百度分享地址格式不正确")
    codes = set(query.get("pwd", [])) | set(CODE.findall(text))
    if separate:
        codes.add(str(separate).strip())
    if len(codes) > 1:
        raise SiteError("提取码冲突，请手动核对")
    if not codes or not re.fullmatch("[A-Za-z0-9]{4}", next(iter(codes))):
        raise SiteError("请提供四位提取码")
    return {"key": key, "code": codes.pop(), "hash": hashlib.sha256(key.encode()).hexdigest()}


def _field(cols, name, index):
    vals = cols.get(name)
    if isinstance(vals, list) and index < len(vals):
        return str(vals[index] or "").strip()
    return ""


def parse_page(obj, page):
    meta, rows = obj.get("page"), obj.get("inlist")
    if not isinstance(meta, dict) or not str(meta.get("pages")).isdecimal():
        raise SiteError("资源站搜索响应缺少有效的分页信息")
    pages = int(meta["pages"])
    if pages == 0 and rows in (None, [], {}):
        return {"items": [], "page": page, "pages": 0}
    if not str(meta.get("curr")).isdecimal() or int(meta["curr"]) != page or pages < page:
        raise SiteError("资源站返回的页码与请求不一致")
    if not isinstance(rows, dict):
        raise SiteError("资源站搜索响应缺少有效的作品列表")
    if not isinstance(rows.get("i"), list) or not rows["i"]:
        raise SiteError("资源站作品列表缺少站内编号")
    n = len(rows["i"])
    if any(not isinstance(rows.get(k), list) or len(rows[k]) != n for k in ("d", "title")):
        raise SiteError("资源站作品列表的分类、片名与编号数量不一致")
    works = {}
    for j in range(n):
        d, i = _field(rows, "d", j), _field(rows, "i", j)
        if d not in KINDS:
            raise SiteError("资源站返回了暂不支持的作品分类")
        if not re.fullmatch("[A-Za-z0-9_-]{1,64}", i):
            raise SiteError("资源站作品编号格式异常")
        fields = {
            k: safe_label(_field(rows, k, j))
            for k in ("title", "name", "ename", "info", "daoyan", "zhuyan", "bianju")
        }
        if not fields["title"]:
            raise SiteError("资源站作品列表中有空片名")
        year = re.search(r"(?:19|20)\d\d", _field(rows, "year", j))
        total = re.search(r"(?<!\d)([1-9]\d{0,3})\s*[集话]", fields["info"])
        fields.update(
            site_key=d + "/" + i,
            category=d,
            type=KINDS[d],
            year=int(year[0]) if year else None,
            episodes=int(total[1]) if total and not re.search("更新|连载|更至", fields["info"]) else None,
        )
        # The observed catalog exposes scores only. Never infer an ID from a score.
        explicit = _field(rows, "douban_id", j)
        if explicit.isdecimal():
            fields["subject_id"] = explicit
        works[fields["site_key"]] = fields
    return {"items": list(works.values()), "page": page, "pages": pages}


def parse_shares(obj):
    rows = obj.get("panlist")
    if str(obj.get("code", "200")) != "200" or "panlist" not in obj:
        raise SiteError(BAD_DATA)
    if rows is None or rows == []:
        return [], 0
    if not isinstance(rows, dict) or not isinstance(rows.get("url"), list):
        raise SiteError(BAD_DATA)
    urls = rows["url"]
    if not isinstance(rows.get("name"), list) or len(rows["name"]) != len(urls):
        raise SiteError(BAD_DATA)
    if rows.get("p") and (not isinstance(rows["p"], list) or len(rows["p"]) != len(urls)):
        raise SiteError(BAD_DATA)
    found, excluded = {}, set()
    skipped = 0
    for j, url in enumerate(urls):
        if not isinstance(url, str) or not LINK.fullmatch(url.strip()):
            continue
        try:
            row = parse_share(url, _field(rows, "p", j))
        except SiteError:
            skipped += 1
            continue
        row["name"] = safe_label(_field(rows, "name", j)) or "百度分享"
        key = row["hash"]
        if key in found and found[key]["code"] != row["code"]:
            excluded.add(key)
        found.setdefault(key, row)
    return [r for k, r in found.items() if k not in excluded], skipped + len(excluded)


class ResourceSite:
    interval = 5.0
    transport = None

    def __init__(self, store):
        self.store = store
        self.lock = threading.Lock()
        self.cache = {}
        self.next_at = 0

    def connection(self):
        conn = self.store.connection("resource_site", private=True)
        if not conn or not conn["enabled"]:
            raise SiteError("请先在设置中绑定资源站")
        return conn["config"]

    def reset(self):
        with self.lock:
            self.cache.clear()
            self.store.set_setting("site_paused", "")

    def _pause(self, message):
        self.cache.clear()
        self.store.set_setting("site_paused", message)
        raise SiteError(message)

    def _catalog_json(self, res):
        try:
            obj = res.json()
        except (ValueError, RecursionError):
            raise SiteError("资源站接口未返回有效的 JSON，无法确认授权状态") from None
        if not isinstance(obj, dict):
            raise SiteError("资源站接口未返回预期的 JSON 对象")
        # Never forward remote text to the UI, task history or diagnostics.
        code = str(obj.get("code", ""))
        notice = " ".join(obj[k][:256] for k in ("message", "msg", "error") if isinstance(obj.get(k), str))
        if code == "429" or re.search(r"频率过高|过于频繁|访问频繁", notice):
            self.store.set_setting("site_retry", str(time.time() + 900))
            raise SiteError("资源站限制访问频率，已暂停检索")
        if "浏览器" in notice and "验证" in notice and re.search(r"过期|失效", notice):
            self._pause(BROWSER_EXPIRED)
        if code == "403" or re.search(r"人机验证|安全验证|访问受限", notice):
            self._pause("资源站要求验证或拒绝访问，已暂停检索")
        if code == "401" or re.search(
            r"(?:请先?|未|需要)登[录陆]|登[录陆](?:已?失效|已?过期|后访问)", notice
        ):
            self._pause("资源站未确认登录，已暂停检索")
        return obj

    def _get(self, path, params, parse, *, after_verification=False):
        with self.lock:
            config = self.connection()
            paused = self.store.get_setting("site_paused", "")
            # Only an explicit manual check can ask the site whether browser
            # verification has succeeded. A failed check leaves searches paused.
            recheck = after_verification and paused == BROWSER_EXPIRED and path == "/res/search"
            if paused and not recheck:
                raise SiteError(paused)
            if float(self.store.get_setting("site_retry", "0")) > time.time():
                raise SiteError("资源站请求冷却中，请稍后再试")
            cache_key = (config["revision"], path, tuple(params.items()))
            now = time.monotonic()
            self.cache = {k: v for k, v in self.cache.items() if v[0] > now}
            if not recheck and cache_key in self.cache:
                return self.cache[cache_key][1]
            time.sleep(max(0, self.next_at - now))
            if self.connection()["revision"] != config["revision"]:
                raise SiteError("本站授权已更新，请重新查询")
            try:
                with httpx.Client(transport=self.transport, timeout=12, follow_redirects=False) as http:
                    res = http.get(BASE + path, params=params, headers={"Cookie": config["cookie"]})
                if res.status_code == 429:
                    wait = res.headers.get("Retry-After", "")
                    try:
                        delay = (
                            int(wait)
                            if wait.isdecimal()
                            else int(
                                (parsedate_to_datetime(wait) - datetime.now(timezone.utc)).total_seconds()
                            )
                        )
                    except (TypeError, ValueError, OverflowError):
                        delay = 900
                    self.store.set_setting("site_retry", str(time.time() + max(60, delay)))
                    raise SiteError("资源站限制访问频率，已暂停检索")
                if res.status_code in (401, 403) or res.is_redirect:
                    self._pause("资源站未确认访问权限，已暂停检索")
                res.raise_for_status()
                if not res.content.strip():
                    self._pause("资源站返回空内容，已暂停检索")
                if path.startswith("/res/"):
                    if res.content.lstrip().startswith(b"<"):
                        self._pause("资源站接口返回了网页，已暂停检索，请在站内确认访问状态")
                    data = parse(self._catalog_json(res))
                else:
                    data = parse(res.text)
            except SiteError:
                raise
            except httpx.HTTPError:
                self.store.set_setting("site_retry", str(time.time() + 180))
                raise SiteError("资源站暂时无法访问，稍后重试") from None
            except (TypeError, ValueError, KeyError, IndexError):
                raise SiteError(BAD_DATA) from None
            finally:
                self.next_at = time.monotonic() + self.interval
            if recheck:
                self.store.set_setting("site_paused", "")
            if len(self.cache) >= 128:
                self.cache.pop(next(iter(self.cache)))
            self.cache[cache_key] = time.monotonic() + 600, data
            return data

    def search(self, query, page=1, *, after_verification=False):
        if not 1 <= len(query.strip()) <= 100 or not 1 <= page <= 10000:
            raise SiteError("请检查关键词和页码")
        return self._get(
            "/res/search",
            dict(q=query.strip(), type=0, ziyuan="", tj="", mode=1, page=page),
            lambda obj: parse_page(obj, page),
            after_verification=after_verification,
        )

    def shares(self, work):
        return self._get("/res/downurl/" + work["site_key"], {"tab": "pan"}, parse_shares)

    def details(self, work):
        def parse(html):
            soup = BeautifulSoup(html, "html.parser")
            ids = set(re.findall(r"movie\.douban\.com/subject/(\d+)", html))
            ids.update(re.findall(r'"pf"\s*:\s*\{\s*"db"\s*:\s*\{[^{}]*?"id"\s*:\s*"?(\d+)', html))
            summary = soup.select_one("meta[name=description]")
            return {
                "subject_id": ids.pop() if len(ids) == 1 else "",
                "summary": safe_label(summary.get("content", "")) if summary else "",
            }

        return self._get("/" + work["site_key"], {}, parse)
