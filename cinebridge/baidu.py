"""Baidu Netdisk adapter. User-confirmed login, read-only preflight and a single transfer POST."""

import json
import logging
import posixpath
import re
import time
import uuid
from urllib.parse import urlsplit

import httpx

from .core import normalize_cloud_path

PAN = "https://pan.baidu.com"
PCS = "https://pcs.baidu.com/rest/2.0/pcs/"
PASSPORT = "https://passport.baidu.com"
COMMON = dict(app_id="250528", channel="chunlei", clienttype=0, web=1)
INVALID = "百度接口返回异常，请稍后核对"
AUTH = "百度网盘需要重新授权，请使用原账号扫码"


class BaiduError(ValueError):
    """Only local, display-safe text."""


class InvalidShare(BaiduError):
    """An unambiguous resource error before any remote write."""


def _hide_private_urls(record):
    # httpx info logging normally includes complete QR and share query strings.
    return not any(host in record.getMessage() for host in (PAN, PASSPORT, PCS))


logging.getLogger("httpx").addFilter(_hide_private_urls)


def _json(res):
    try:
        data = res.json()
        if isinstance(data, dict):
            return data
    except (TypeError, ValueError):
        pass
    raise BaiduError(INVALID)


def _check(data):
    code = str(data.get("errno", data.get("error_code", "")))
    if code in ("-6", "-7", "111", "31045", "31024"):
        raise BaiduError(AUTH)
    if code in ("8001", "-62", "-20"):
        raise BaiduError("百度要求本人验证，已暂停")
    if code in ("-10", "-12", "31066"):
        raise BaiduError("百度文件或目录不存在，请核对")
    if code != "0":
        raise BaiduError("百度未确认操作，请检查登录状态、目录和可用空间")
    return data


def _allowed(url):
    u = urlsplit(str(url))
    return u.scheme == "https" and u.netloc in ("passport.baidu.com", "pan.baidu.com", "pcs.baidu.com")


class Baidu:
    def __init__(self, config=None, transport=None):
        self.config = config or {}
        self.http = httpx.Client(timeout=20, transport=transport, follow_redirects=False)
        # Restore only the jar created by this adapter's own verified QR session.
        for c in self.config.get("jar", []):
            self.http.cookies.set(c["name"], c["value"], domain=c["domain"], path=c["path"])

    def close(self):
        self.http.close()

    def request(self, url, params=None, data=None, referer=PAN + "/disk/main", timeout=20):
        method = "GET" if data is None else "POST"
        try:
            for _ in range(5):
                if not _allowed(url):
                    raise BaiduError("百度要求额外验证，请在官方客户端处理")
                res = self.http.request(
                    method, url, params=params, data=data, timeout=timeout, headers={"Referer": referer}
                )
                if res.is_redirect and method == "GET":
                    url, params = str(res.next_request.url), None
                    continue
                res.raise_for_status()
                return res
        except httpx.TimeoutException:
            raise BaiduError("百度请求超时") from None
        except (httpx.HTTPError, ValueError, UnicodeError) as exc:
            if isinstance(exc, BaiduError):
                raise
            raise BaiduError("百度请求未完成，请检查网络和登录状态") from None
        raise BaiduError(AUTH)

    def identity(self):
        records = _check(_json(self.request(PAN + "/api/user/getinfo", {"need_selfinfo": 1}))).get("records")
        if not isinstance(records, list) or len(records) != 1 or not isinstance(records[0], dict):
            raise BaiduError(AUTH)
        data = records[0]
        uid = str(data.get("uk", ""))
        if not uid.isdecimal() or int(uid) <= 0 or str(data.get("loginstate")) == "0":
            raise BaiduError(AUTH)
        if self.config.get("uid") and str(self.config["uid"]) != uid:
            raise BaiduError("当前百度账号与任务不符，请重新绑定原账号")
        return uid, str(
            data.get("uname") or data.get("username") or data.get("display_name") or "百度网盘用户"
        )[:80]

    def ls(self, folder, *, first_only=False):
        folder = normalize_cloud_path(folder, default="/")
        items, seen = [], set()
        limit = 1 if first_only else 1000
        for page in range(1, 101):
            data = _check(
                _json(
                    self.request(
                        PAN + "/api/list",
                        {**COMMON, "dir": folder, "num": limit, "page": page, "order": "name", "desc": 0},
                    )
                )
            )
            rows = data.get("list")
            if not isinstance(rows, list):
                raise BaiduError(INVALID)
            for row in rows:
                if not isinstance(row, dict):
                    raise BaiduError(INVALID)
                name = row.get("server_filename")
                if (
                    not isinstance(name, str)
                    or not name
                    or "/" in name
                    or name in (".", "..")
                    or name in seen
                ):
                    raise BaiduError(INVALID)
                seen.add(name)
                path = posixpath.join(folder, name)
                if row.get("path", path) != path:
                    raise BaiduError(INVALID)
                items.append(
                    dict(
                        path=path,
                        name=name,
                        is_dir=str(row.get("isdir")) == "1",
                        size=int(row.get("size") or 0),
                    )
                )
            if first_only or len(rows) < limit and not data.get("has_more"):
                return items
        raise BaiduError("百度目录过大，需人工核对")

    def mkdir(self, folder):
        result = _json(self.request(PCS + "file", dict(app_id=266719, method="mkdir", path=folder), data={}))
        if result.get("path") != folder or result.get("error_code"):
            raise BaiduError("创建百度目录失败，请检查重名与权限")

    def prepare(self, folder, *, exclusive=True):
        current = "/"
        for part in normalize_cloud_path(folder).split("/"):
            if not part:
                continue
            path = posixpath.join(current, part)
            existing = next((x for x in self.ls(current) if x["name"] == part), None)
            if existing:
                if not existing["is_dir"] or (path == folder and exclusive):
                    raise BaiduError("百度目标已存在，请核对目录，未覆盖文件")
            else:
                self.mkdir(path)
            current = path

    def share_page(self, url):
        text = self.request(url).text
        if "platform-non-found" in text or "error-404" in text:
            raise InvalidShare("百度分享已失效")
        # Parse data, never execute remote scripts.
        decoder = json.JSONDecoder()
        for match in re.finditer(r'"loginstate"\s*:', text):
            # Pages can contain arrays/objects in the same bootstrap object.
            start = match.start()
            for _ in range(16):
                start = text.rfind("{", max(0, match.start() - 65536), start)
                if start < 0:
                    break
                try:
                    info, end = decoder.raw_decode(text, start)
                except (ValueError, RecursionError):
                    continue
                if end <= match.start() or not isinstance(info, dict) or "loginstate" not in info:
                    continue
                if str(info["loginstate"]) == "0":
                    raise BaiduError(AUTH)
                if all(info.get(k) for k in ("bdstoken", "shareid", "share_uk")):
                    return info
        raise BaiduError("百度分享页需要验证或格式变化，请核对")

    def preflight(self, share):
        url = PAN + "/s/" + share["key"]
        info = self.share_page(url)
        verify = _json(
            self.request(
                PAN + "/share/verify",
                {
                    "shareid": info["shareid"],
                    "uk": info["share_uk"],
                    "time": int(time.time() * 1000),
                    "clienttype": 1,
                },
                {"pwd": share["code"], "bdstoken": info["bdstoken"], "vcode": "", "vcode_str": ""},
                url,
            )
        )
        if str(verify.get("errno")) == "-9":
            raise InvalidShare("提取码错误")
        _check(verify)
        info = self.share_page(url)
        roots, seen = [], set()
        for page in range(1, 51):
            data = _check(
                _json(
                    self.request(
                        PAN + "/share/list",
                        {
                            **COMMON,
                            "clienttype": 1,
                            "web": 5,
                            "root": 1,
                            "shorturl": share["key"][1:],
                            "bdstoken": info["bdstoken"],
                            "page": page,
                            "num": 100,
                        },
                        referer=url,
                    )
                )
            )
            rows = data.get("list")
            if not isinstance(rows, list):
                raise BaiduError(INVALID)
            for row in rows:
                fid = str(row.get("fs_id", ""))
                name = row.get("server_filename")
                if not fid.isdigit() or fid in seen or not name or "/" in name or name in (".", ".."):
                    raise BaiduError("分享清单不完整，已停止转存")
                seen.add(fid)
                roots.append({"id": int(fid), "name": name, "dir": str(row.get("isdir")) == "1"})
            if (len(rows) < 100 and str(data.get("has_more", "0")) not in ("1", "True")) or str(
                data.get("has_more", "")
            ) in ("0", "False"):
                break
        else:
            raise BaiduError("分享条目超限，未提交")
        if data.get("total") is not None and int(data["total"]) != len(roots):
            raise BaiduError("分享清单不完整，未提交")
        if not roots:
            raise InvalidShare("分享中没有文件")
        return dict(
            roots=roots,
            url=url,
            params={
                **COMMON,
                "shareid": info["shareid"],
                "from": info["share_uk"],
                "bdstoken": info["bdstoken"],
            },
        )

    def transfer(self, manifest, folder):
        # There is deliberately no transport-level retry or automatic redirect for this write.
        ids = [r["id"] for r in manifest["roots"]]
        result = _json(
            self.request(
                PAN + "/share/transfer",
                manifest["params"],
                {"path": folder, "fsidlist": json.dumps(ids, separators=(",", ":"))},
                manifest["url"],
            )
        )
        info = result.get("info")
        if str(result.get("errno")) != "0" or not isinstance(info, list) or len(info) != len(ids):
            raise BaiduError("百度未完整确认转存，需核对原目录")
        if any(str(row.get("errno", 0)) != "0" for row in info):
            raise BaiduError("百度部分文件未成功，需核对原目录")

    def scan(self, folder, roots, cursor, budget=12):
        """Resume broad trees in small turns. An incomplete walk cannot prove missing episodes."""
        pending = cursor.setdefault("pending", [folder])
        files = cursor.setdefault("files", [])
        seen = set(cursor.get("seen", []))
        while pending and budget:
            current = pending.pop()
            if (current != folder and not current.startswith(folder + "/")) or current in seen:
                raise BaiduError("目录结构异常，请核对原目录")
            if len(seen) >= 4096 or len(files) > 50000 or current.count("/") - folder.count("/") > 40:
                raise BaiduError("目录过大，需人工核对")
            seen.add(current)
            budget -= 1
            rows = self.ls(current)
            if current == folder and not set(roots).issubset({x["name"] for x in rows}):
                return []
            for x in rows:
                if current == folder and x["name"] not in roots:
                    continue
                if x["is_dir"]:
                    pending.append(x["path"])
                else:
                    files.append({"path": x["path"], "size": x["size"]})
        cursor["seen"] = list(seen)
        return None if pending else files


class BaiduLogin(Baidu):
    """One short-lived QR authorization. The browser only receives an opaque local handle."""

    def __init__(self, transport=None):
        super().__init__(transport=transport)
        self.id = uuid.uuid4().hex
        self.expires = time.monotonic() + 300
        self.gid = str(uuid.uuid4()).upper()
        self.scanned = False

    def _passport_body(self, path, callback, **args):
        now = str(int(time.time() * 1000))
        res = self.request(
            PASSPORT + path,
            dict(args, tpl="netdisk", apiver="v3", gid=self.gid, tt=now, callback=callback),
            timeout=35,
        )
        raw = res.text.removeprefix("\ufeff").strip()
        match = re.fullmatch(re.escape(callback) + r"\s*\((.*)\)\s*;?", raw, re.DOTALL)
        return match[1].strip() if match else raw

    def _passport(self, path, callback, **args):
        raw = self._passport_body(path, callback, **args)
        try:
            result = json.loads(raw)
        except (ValueError, RecursionError):
            raise BaiduError("百度扫码状态返回格式异常，无法确认登录") from None
        if not isinstance(result, dict):
            raise BaiduError(INVALID)
        return result

    def _check_exchange(self, raw):
        # The final QR response can be an HTML/JS callback instead of JSON.
        # Only inspect its status. Never run a script or echo the response.
        try:
            data = json.loads(raw)
        except (ValueError, RecursionError):
            data = None
        if isinstance(data, dict):
            codes = [str(data[key]) for key in ("errno", "error_code") if key in data]
            if "errInfo" in data:
                info = data["errInfo"]
                codes.append(str(info.get("no")) if isinstance(info, dict) else "")
        else:
            codes = re.findall(
                r"""['"]?\berrInfo\b['"]?\s*:\s*\{[^{}]{0,1024}?['"]?\bno\b['"]?\s*:\s*['"]?(-?\d+)['"]?\s*(?=[,}])""",
                raw,
            )
            if not codes:
                raise BaiduError("百度扫码确认回调格式异常，未完成绑定")
        if any(code in {"400101", "400023", "8001", "-62", "-20"} for code in codes):
            raise BaiduError("百度要求本人验证，请先在官方客户端处理")
        if any(code != "0" for code in codes):
            raise BaiduError("百度未确认扫码登录，未更换账号")
        # This client is created for one QR attempt only. A success message
        # alone (or a session limited to Passport) cannot authorize Netdisk.
        if not any(
            c.name == "BDUSS"
            and c.value
            and c.domain.lstrip(".") in ("baidu.com", "pan.baidu.com")
            and c.path == "/"
            and not c.is_expired()
            for c in self.http.cookies.jar
        ):
            raise BaiduError("百度未建立网盘登录会话，未完成绑定")

    def start(self):
        challenge = _check(
            self._passport(
                "/v2/api/getqrcode",
                "bd__cbs__qrcreate",
                lp="pc",
                qrloginfrom="pc",
                logPage="traceId:pc_loginv4,logPage:loginv4",
            )
        )
        self.sign = challenge.get("sign")
        url = str(challenge.get("imgurl", ""))
        if url.startswith("//"):
            url = "https:" + url
        elif "://" not in url:
            url = "https://" + url
        if not self.sign or not url.startswith(PASSPORT + "/"):
            raise BaiduError(INVALID)
        image = self.request(url).content
        if len(image) > 2_000_000 or not image.startswith((b"\x89PNG\r\n", b"\xff\xd8\xff", b"GIF8")):
            raise BaiduError("二维码无效")
        self.image = image

    def poll(self):
        if time.monotonic() >= self.expires:
            raise BaiduError("二维码已过期")
        try:
            result = self._passport("/channel/unicast", "bd__cbs__qrpoll", channel_id=self.sign, _sdkFrom=1)
        except BaiduError as exc:
            if str(exc) == "百度请求超时":
                return None
            raise
        if str(result.get("errno")) == "1":
            return None
        channel = _check(result).get("channel_v")
        if isinstance(channel, str):
            try:
                channel = json.loads(channel)
            except ValueError:
                raise BaiduError(INVALID) from None
        if not isinstance(channel, dict):
            raise BaiduError(INVALID)
        if str(channel.get("status")) == "1":
            self.scanned = True
            return None
        if str(channel.get("status")) != "0" or not channel.get("v"):
            raise BaiduError("百度授权未完成，请重新扫码")
        raw = self._passport_body(
            "/v3/login/main/qrbdusslogin",
            "bd__cbs__login",
            v=int(time.time() * 1000),
            bduss=channel["v"],
            u=PAN + "/disk/main",
            loginVersion="v4",
            qrcode=1,
            time=int(time.time()),
            alg="v3",
        )
        self._check_exchange(raw)
        stage = "同步网盘登录状态"
        try:
            self.request(PAN + "/disk/main")
            self.request(
                PASSPORT + "/v3/login/api/auth/", dict(return_type=5, tpl="netdisk", u=PAN + "/disk/main")
            )
            stage = "核对百度账号"
            uid, account = self.identity()
            stage = "读取百度根目录"
            self.ls("/", first_only=True)
            stage = "读取百度容量"
            quota = _json(self.request(PCS + "quota", dict(method="info", app_id=266719)))
        except BaiduError as exc:
            raise BaiduError(f"{stage}失败，{exc}") from None
        if str(quota.get("error_code", 0)) != "0" or not all(
            str(quota.get(key, "")).isdecimal() for key in ("quota", "used")
        ):
            raise BaiduError("百度容量验证失败，未更换账号")
        jar = [
            {"name": c.name, "value": c.value, "domain": c.domain, "path": c.path}
            for c in self.http.cookies.jar
            if c.domain.lstrip(".") in ("baidu.com", "pan.baidu.com", "pcs.baidu.com") and not c.is_expired()
        ]
        if not jar:
            raise BaiduError(AUTH)
        return dict(uid=uid, account=account, jar=jar)
