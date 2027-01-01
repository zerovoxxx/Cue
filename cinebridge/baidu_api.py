"""Local UI endpoints. Private share material never goes through the public resource cache."""

import threading
import time

from fastapi import Response
from pydantic import BaseModel, Field

from .baidu import Baidu, BaiduError, BaiduLogin
from .baidu_flow import account_key
from .core import normalize_cloud_path


class SiteBinding(BaseModel):
    cookie: str = Field(min_length=1, max_length=32768)


class Folder(BaseModel):
    root: str = Field(min_length=1, max_length=300)
    create: bool = False


def register_baidu(app, engine, guard):
    store, flow = engine.store, engine.baidu
    login = None
    qr_lock = threading.Lock()
    poll_lock = threading.Lock()

    def wake_site():
        with store.write_db() as db:
            db.execute("UPDATE watchlist SET next_search_at=0 WHERE status='waiting'")
        engine.wake()

    @app.post("/api/site")
    def save_site(body: SiteBinding):
        guard()
        result = store.save_connection(
            {"kind": "resource_site", "name": "资源站", "config": {"cookie": body.cookie.strip()}}
        )
        flow.site.reset()
        wake_site()
        return result

    @app.post("/api/site/test")
    def test_site(after_verification: bool = False):
        guard()
        flow.site.search("电影", after_verification=after_verification)
        return {"ok": True}

    @app.delete("/api/site")
    def remove_site():
        guard()
        store.delete_connection("resource_site")
        flow.site.reset()
        return {"ok": True}

    @app.get("/api/site/works")
    def works(q: str, page: int = 1, subject_id: str = "", year: int | None = None):
        guard()
        if subject_id and not subject_id.isdecimal():
            raise ValueError("豆瓣编号格式不正确")
        return flow.works(q, page, subject_id, year)

    @app.get("/api/site/works/{ref}/shares")
    def shares(ref: str):
        guard()
        return flow.shares(ref)

    @app.get("/api/site/works/{ref}/details")
    def details(ref: str):
        guard()
        return flow.site.details(flow._read(ref, "work"))

    @app.post("/api/site/shares/{ref}/copy")
    def copy(ref: str):
        guard()
        return {"text": flow.copy_text(ref)}

    def cancel():
        nonlocal login
        if login:
            login.close()
            login = None

    def current(handle):
        if not login or login.id != handle or time.monotonic() >= login.expires:
            raise BaiduError("二维码已过期，请重新扫码")
        return login

    @app.post("/api/baidu/qr/start")
    def start():
        nonlocal login
        guard()
        with qr_lock:
            cancel()
            login = BaiduLogin(flow.transport)
            try:
                login.start()
            except Exception:
                cancel()
                raise BaiduError("暂时无法生成二维码，请检查网络或稍后再试") from None
            return {"id": login.id, "image_url": "/api/baidu/qr/image?id=" + login.id}

    @app.get("/api/baidu/qr/image")
    def image(id: str):
        guard()
        with qr_lock:
            data = current(id).image
            mime = (
                "image/png"
                if data.startswith(b"\x89")
                else "image/gif"
                if data.startswith(b"GIF")
                else "image/jpeg"
            )
            return Response(data, media_type=mime)

    @app.post("/api/baidu/qr/cancel")
    def cancel_qr(id: str):
        guard()
        with qr_lock:
            if login and login.id == id:
                cancel()
        return {"ok": True}

    @app.post("/api/baidu/qr/poll")
    def poll(id: str):
        guard()
        with poll_lock:
            with qr_lock:
                client = current(id)
            try:
                cfg = client.poll()
            except Exception as exc:
                with qr_lock:
                    if client is login:
                        cancel()
                raise BaiduError(str(exc) if isinstance(exc, BaiduError) else "扫码授权未完成") from None
            with qr_lock:
                current(id)
                if cfg is None:
                    return {"state": "scanned" if client.scanned else "waiting"}
                with engine.lock:
                    prior = store.connection("baidu", private=True)
                    if prior and prior["config"].get("uid") == cfg["uid"]:
                        cfg["root"] = prior["config"]["root"]
                    conn = store.save_connection({"kind": "baidu", "name": "百度网盘", "config": cfg})
                    if store.get_setting("mode") == "baidu":
                        for sub in store.subscriptions():
                            if sub.get("enabled"):
                                store.save_subscription(dict(sub, auto_download=True, downloader_id="baidu"))
                    key = account_key(cfg)
                    with store.write_db() as db:
                        db.execute(
                            """UPDATE tasks SET status='queued',message='等待百度转存'
                           WHERE account_key=? AND phase='prepare' AND status='paused'""",
                            (key,),
                        )
                        db.execute(
                            """UPDATE tasks SET checks=0,next_check=0 WHERE account_key=?
                           AND phase IN ('saved','unknown') AND status='needs_review'""",
                            (key,),
                        )
                        db.execute(
                            """UPDATE tasks SET status='paused',message='等待原百度账号重新绑定'
                           WHERE account_key<>? AND phase='prepare' AND status='queued'""",
                            (key,),
                        )
                cancel()
                wake_site()
                return {"state": "confirmed", "connection": conn}

    @app.delete("/api/baidu")
    def unbind():
        guard()
        with qr_lock, engine.lock:
            cancel()
            with store.write_db() as db:
                db.execute("DELETE FROM connections WHERE kind='baidu'")
                db.execute("""UPDATE tasks SET status='paused',message='等待原百度账号重新绑定'
                          WHERE kind='baidu' AND phase='prepare' AND status='queued'""")
        return {"ok": True}

    @app.get("/api/baidu/folders")
    def folders(path: str = "/"):
        guard()
        drive = Baidu(flow.config(), flow.transport)
        try:
            return {
                "items": [row for row in drive.ls(normalize_cloud_path(path, default="/")) if row["is_dir"]]
            }
        finally:
            drive.close()

    @app.post("/api/baidu/folders")
    def folder(body: Folder):
        guard()
        cfg = flow.config()
        root = normalize_cloud_path(body.root)
        drive = Baidu(cfg, flow.transport)
        try:
            drive.identity()
            if body.create:
                drive.prepare(root, exclusive=False)
            drive.ls(root, first_only=True)
        finally:
            drive.close()
        with engine.lock:
            active = flow.config()
            if account_key(active) != account_key(cfg):
                raise BaiduError("网盘账号已切换，请重新选择")
            return store.save_connection(
                {"name": "百度网盘", "kind": "baidu", "config": dict(active, root=root)}
            )
