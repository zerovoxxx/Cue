"""Exercise the actual scheduler with isolated HTTP services. No real account or share."""

import json
import time
from urllib.parse import parse_qs

import httpx
import pytest
from fastapi.testclient import TestClient

from cinebridge.app import create_app
from cinebridge.connectors import DoubanSource

MOVIE = {"title": "蜘蛛侠：英雄无归", "subject_id": "26933210", "year": 2021}


def client_for(app):
    return TestClient(app, headers={"Authorization": "Bearer " + app.state.store.token})


def configure(app):
    store = app.state.store
    store.save_connection(
        {"kind": "resource_site", "name": "本站", "config": {"cookie": "session=fixture-private"}}
    )
    return store.save_connection(
        {
            "kind": "baidu",
            "name": "百度网盘",
            "config": {
                "account": "测试",
                "uid": "123",
                "jar": [{"domain": ".baidu.com", "path": "/", "name": "fixture", "value": "baidu-private"}],
                "root": "/Cue影音",
            },
        }
    )


class Services:
    def __init__(self):
        self.search = []
        self.submits = []
        self.dirs = {"/", "/Cue影音"}
        self.files = ["蜘蛛侠：英雄无归.2021.mkv", "trailer.mp4", "电影.srt"]
        self.shares = ["蜘蛛侠3 2007 4K", "蜘蛛侠：英雄无归 2021 1080p", "蜘蛛侠：英雄无归 2021 预告 4K"]
        self.item = MOVIE
        self.kind, self.info = "mv", "美国 / 动作"

    def handle(self, req):
        url, path = req.url, req.url.path
        if url.host == "www.xn--74qz10cqsltibh40akss.com":
            assert req.headers.get("cookie") == "session=fixture-private"
            self.search.append((path, url.params.get("q")))
            if path == "/res/search":
                return httpx.Response(
                    200,
                    json={
                        "inlist": {
                            "i": ["testid"],
                            "d": [self.kind],
                            "title": [self.item["title"]],
                            "year": [str(self.item["year"])],
                            "info": [self.info],
                        },
                        "page": {"curr": 1, "pages": 1},
                    },
                )
            assert path == f"/res/downurl/{self.kind}/testid" and url.params["tab"] == "pan"
            return httpx.Response(
                200,
                json={
                    "code": 200,
                    "panlist": {
                        "name": self.shares,
                        "url": [
                            f"https://pan.baidu.com/s/1DemoShare{i}?pwd=Q7aP" for i in range(len(self.shares))
                        ],
                    },
                },
            )
        assert url.host in ("pan.baidu.com", "pcs.baidu.com")
        assert "fixture-private" not in req.headers.get("cookie", "")
        data = parse_qs(req.content.decode())
        if path == "/api/user/getinfo":
            body = {"records": [{"uk": 123, "uname": "测试"}]}
        elif path.startswith("/s/"):
            return httpx.Response(
                200, text='locals.mset({"loginstate":1,"bdstoken":"fake","shareid":12,"share_uk":234})'
            )
        elif path == "/share/verify":
            assert data["pwd"] == ["Q7aP"]
            body = {}
        elif path == "/share/list":
            body = {"list": [{"server_filename": "正片", "fs_id": 321, "isdir": 1}]}
        elif path == "/rest/2.0/pcs/file":
            folder = url.params["path"]
            assert folder not in self.dirs
            self.dirs.add(folder)
            body = {"path": folder}
        elif path == "/share/transfer":
            assert json.loads(data["fsidlist"][0]) == [321]
            folder = data["path"][0]
            assert folder in self.dirs
            self.submits.append(folder)
            self.dirs.add(folder + "/正片")
            body = {"info": [{"path": folder + "/正片", "errno": 0}]}
        elif path == "/api/list":
            folder = url.params["dir"]
            entries = [
                {"isdir": 1, "server_filename": p.rsplit("/", 1)[1], "path": p}
                for p in self.dirs
                if p != "/" and (p.rsplit("/", 1)[0] or "/") == folder
            ]
            if folder.endswith("/正片"):
                entries.extend(
                    {"isdir": 0, "server_filename": name, "size": 100, "path": folder + "/" + name}
                    for name in self.files
                )
            body = {"list": entries}
        else:
            raise AssertionError(str(path))
        return httpx.Response(200, json={"errno": 0, **body})


def run_wish(app, services, monkeypatch):
    engine = app.state.engine
    store = app.state.store
    configure(app)
    client = client_for(app)
    assert client.post("/api/cue/mode", json={"mode": "baidu"}).is_success
    engine.baidu.site.interval = 0
    engine.baidu.site.transport = engine.baidu.transport = httpx.MockTransport(services.handle)
    sub = store.save_subscription(
        {"user_id": "testviewer", "statuses": ["wish"], "auto_download": True, "downloader_id": "baidu"}
    )
    engine.ingest(sub["id"], [{"title": "历史", "year": 1999, "subject_id": "9999"}])
    monkeypatch.setattr(DoubanSource, "fetch", lambda self, user, statuses: [services.item])
    engine.sync(sub["id"], manual=False)
    engine.search_waiting()
    engine.tick()
    return client


def test_spider_man_wish_to_library(tmp_path, monkeypatch):
    app = create_app(tmp_path, worker=False)
    services = Services()
    client = run_wish(app, services, monkeypatch)
    assert services.search == [("/res/search", "26933210"), ("/res/downurl/mv/testid", None)]
    assert len(services.submits) == 1
    (task,) = client.get("/api/library").json()
    assert task["kind"] == "baidu" and task["status"] == "completed"
    assert task["subject_id"] == MOVIE["subject_id"] and task["folder"] == services.submits[0]
    assert "1080p" in task["version"]
    assert task["files"] == [task["folder"] + "/正片/" + services.files[0]]
    rows = client.get("/api/watchlist").json()
    assert rows[0]["task_id"] == task["id"] and rows[1]["status"] == "baseline"
    for path in ("/api/cue/state", "/api/diagnostics", "/api/tasks", "/api/connections"):
        result = client.get(path).text
        assert not any(v in result for v in ("DemoShare", "Q7aP", "fixture-private", "baidu-private"))
    restored = create_app(tmp_path, worker=False).state.engine
    restored.store.recover()
    restored.search_waiting()
    restored.tick()
    assert len(restored.store.tasks()) == len(services.submits) == 1


def test_journey_full_before_4k_and_report_missing(tmp_path, monkeypatch):
    app = create_app(tmp_path, worker=False)
    service = Services()
    service.item = {"title": "西游记", "subject_id": "2156663", "year": 1986}
    service.kind, service.info = "tv", "25集 / 大陆 / 神话"
    service.shares = ["西游记 更新至12集 2160p", "西游记 第1集 4K", "西游记 全25集 1080p", "西游记 1999 4K"]
    service.files = [f"西游记 第{i}集.mkv" for i in range(1, 26) if i not in (7, 18)] + [
        "S01E01.mp4",
        "花絮.mp4",
    ]
    client = run_wish(app, service, monkeypatch)
    (task,) = client.get("/api/library").json()
    assert task["version"] == service.shares[2]
    assert task["media"]["missing"] == [7, 18]
    assert "23/25" in task["message"]
    app.state.engine.tick()
    assert len(service.submits) == 1


def test_jujutsu_season_one_mixed_pack(tmp_path, monkeypatch):
    app = create_app(tmp_path, worker=False)
    service = Services()
    service.item = {"title": "咒术回战 第一季", "subject_id": "34895145", "year": 2020}
    service.kind, service.info = "ac", "24集 / 日本"
    service.shares = ["咒术回战 S02 全23集 2160p", "咒术回战 剧场版 0 4K", "咒术回战 S01-S02 合集 1080p"]
    service.files = [f"S01E{i:02d}.mkv" for i in range(1, 25) if i != 7] + [
        "S02E07.mkv",
        "OP.mp4",
        "ED.mp4",
        "SP01.mkv",
    ]
    client = run_wish(app, service, monkeypatch)
    (task,) = client.get("/api/library").json()
    assert task["version"] == service.shares[2]
    assert task["media"]["missing"] == [7] and len(task["files"]) == 23
    assert len(service.submits) == 1


@pytest.mark.parametrize("rss_only", [True, False], ids=["rss", "rss-with-html"])
@pytest.mark.parametrize(
    "exchange_body",
    [
        "{}",
        "<html><script>callback({'errInfo':{'no':'0'}})</script></html>",
        "bd__cbs__login({errInfo:{no:'0',msg:'OK'}});",
    ],
    ids=["json", "html-callback", "js-callback"],
)
def test_native_binding_full_sync_and_no_secret_leak(tmp_path, monkeypatch, caplog, rss_only, exchange_body):
    app = create_app(tmp_path, worker=False)
    engine = app.state.engine
    c = client_for(app)
    service = Services()
    channel = iter([{"status": 1}, {"status": 0, "v": "fake-ticket-private"}])

    detail_requests = []

    def respond(req):
        path = req.url.path
        if path == "/mv/testid":
            detail_requests.append(path)
            return httpx.Response(200, text='<a href="https://movie.douban.com/subject/26933210/">豆瓣</a>')
        if path == "/v2/api/getqrcode":
            return httpx.Response(
                200,
                text='bd__cbs__qrcreate({"errno":0,"imgurl":"//passport.baidu.com/image","sign":"fake-challenge"});',
            )
        if path == "/image":
            return httpx.Response(200, content=b"\x89PNG\r\n\x1a\n")
        if path == "/channel/unicast":
            return httpx.Response(200, json={"errno": "0", "channel_v": json.dumps(next(channel))})
        if path == "/v3/login/main/qrbdusslogin":
            return httpx.Response(
                200,
                text=exchange_body,
                headers={"Set-Cookie": "BDUSS=qr-private-test; Domain=.baidu.com; Path=/; Secure"},
            )
        if path in ("/disk/main", "/v3/login/api/auth/"):
            return httpx.Response(200)
        if path == "/rest/2.0/pcs/quota":
            return httpx.Response(200, json={"quota": 10000, "used": 0})
        if req.url.host == "pan.baidu.com":
            assert "qr-private-test" in req.headers.get("cookie", "")
        return service.handle(req)

    engine.baidu.site.transport = engine.baidu.transport = httpx.MockTransport(respond)
    engine.baidu.site.interval = 0
    caplog.set_level("INFO")
    qr = c.post("/api/baidu/qr/start").json()
    assert c.get(qr["image_url"]).headers["cache-control"] == "no-store"
    poll = "/api/baidu/qr/poll?id=" + qr["id"]
    assert c.post(poll).json()["state"] == "scanned"
    assert not engine.store.connection("baidu")
    result = c.post(poll)
    assert result.json()["state"] == "confirmed" and "qr-private-test" not in result.text
    assert c.post(poll).status_code == 400
    assert c.post("/api/site", json={"cookie": "session=fixture-private"}).is_success
    assert c.post("/api/cue/mode", json={"mode": "baidu"}).is_success
    html = '<h1>测试想看的电影</h1><div class="grid-view"></div>'
    rss = """<rss version="2.0"><channel><item>
    <title>想看蜘蛛侠：英雄无归 / Spider-Man: No Way Home</title>
    <link>https://movie.douban.com/subject/26933210/</link>
    </item></channel></rss>"""
    reads = []

    def douban_text(self, url, **kwargs):
        stream = "rss" if "/feed/people/" in url else "html"
        reads.append(stream)
        return rss if stream == "rss" else html

    monkeypatch.setattr(DoubanSource, "_fetch_text", douban_text)
    # This test drives the scheduler explicitly. Don't race the initial preview's
    # background search against the next simulated poll.
    monkeypatch.setattr(engine, "trigger_search_async", engine.wake)
    sub = c.post("/api/cue/douban", json={"input": "testviewer"}).json()["subscription"]
    assert sub["auto_download"] and sub["initialized"]
    html = """<h1>测试想看的电影(1)</h1><div class="grid-view"><div class="item">
    <div class="title"><a href="https://movie.douban.com/subject/26933210/">蜘蛛侠：英雄无归 / Spider-Man: No Way Home</a></div>
    <div class="intro">2021-12-17 / 美国</div></div></div>"""
    engine.store.save_subscription(dict(sub, last_attempt=0, last_html_poll=time.time() if rss_only else 0))
    engine.sync(sub["id"], manual=False)
    assert reads == (["html", "rss"] if rss_only else ["html", "rss", "html"])
    engine.search_waiting()
    engine.tick()
    assert c.get("/api/library").json()[0]["subject_id"] == "26933210"
    assert len(service.submits) == 1
    assert detail_requests == (["/mv/testid"] if rss_only else [])
    raw = engine.store.path.read_bytes() + caplog.text.encode()
    for secret in (b"fake-ticket-private", b"qr-private-test", b"fixture-private", b"DemoShare1", b"Q7aP"):
        assert secret not in raw


@pytest.mark.parametrize(
    "body,domain,expected",
    [
        ('{"errInfo":{"no":"400101","msg":"private-response"}}', ".baidu.com", "本人验证"),
        ("<script>callback({'errInfo':{'no':400023}})</script>", "", "本人验证"),
        ("bd__cbs__login({errInfo:{no:'17'}});", ".baidu.com", "未确认"),
        ('{"errno":-1}', ".baidu.com", "未确认"),
        ('{"errInfo":{"no":0}}', "", "未建立"),
        ('{"errInfo":{"no":0}}', ".passport.baidu.com", "未建立"),
        ("<html>private-response</html>", ".baidu.com", "格式"),
    ],
)
def test_qr_exchange_failure_keeps_previous_account(tmp_path, caplog, body, domain, expected):
    app = create_app(tmp_path, worker=False)
    engine = app.state.engine
    configure(app)
    before = engine.store.connection("baidu")
    c = client_for(app)
    paths = []

    def respond(req):
        path = req.url.path
        paths.append(path)
        if path == "/v2/api/getqrcode":
            return httpx.Response(
                200, json={"errno": 0, "sign": "test", "imgurl": "//passport.baidu.com/image"}
            )
        if path == "/image":
            return httpx.Response(200, content=b"\x89PNG\r\n\x1a\n")
        if path == "/channel/unicast":
            return httpx.Response(200, json={"errno": 0, "channel_v": {"status": 0, "v": "private-ticket"}})
        if path == "/v3/login/main/qrbdusslogin":
            headers = (
                {"Set-Cookie": f"BDUSS=private-session; Domain={domain}; Path=/; Secure"} if domain else {}
            )
            return httpx.Response(200, text=body, headers=headers)
        raise AssertionError("A rejected login must stop before making any account requests")

    engine.baidu.transport = httpx.MockTransport(respond)
    caplog.set_level("INFO")
    qr = c.post("/api/baidu/qr/start").json()
    url = "/api/baidu/qr/poll?id=" + qr["id"]
    result = c.post(url)
    assert result.status_code == 400 and expected in result.text
    assert c.post(url).status_code == 400
    assert len(paths) == 4
    assert engine.store.connection("baidu") == before
    for secret in ("private-response", "private-session", "private-ticket"):
        assert secret not in result.text + caplog.text


def test_only_three_invalid_shares_then_wait(tmp_path, monkeypatch):
    app = create_app(tmp_path, worker=False)
    service = Services()
    service.shares = [f"蜘蛛侠：英雄无归 1080p 版本{i}" for i in range(4)]
    handle = service.handle
    calls = []

    def expired(req):
        if req.url.path == "/share/verify":
            calls.append(req.url.path)
            return httpx.Response(200, json={"errno": -9})
        return handle(req)

    service.handle = expired
    client = run_wish(app, service, monkeypatch)
    engine = app.state.engine
    for _ in range(2):
        engine.tick()
        engine.search_waiting()
    assert len(calls) == 3 and not service.submits
    assert client.get("/api/watchlist").json()[0]["status"] == "waiting"
    assert sorted(t["attempt"] for t in engine.store.tasks()) == [1, 2, 3]


def test_after_timeout_recover_without_resubmit(tmp_path, monkeypatch):
    app = create_app(tmp_path, worker=False)
    service = Services()
    handle = service.handle

    def timeout(req):
        result = handle(req)
        if req.url.path == "/share/transfer":
            raise httpx.ReadTimeout("not to be logged")
        return result

    service.handle = timeout
    client = run_wish(app, service, monkeypatch)
    (task,) = app.state.store.tasks()
    assert task["phase"] == "unknown" and task["status"] == "needs_review"
    assert (
        client.post(f"/api/tasks/{task['id']}/retry", json={"confirm_not_submitted": True}).status_code == 400
    )
    app = create_app(tmp_path, worker=False)
    engine = app.state.engine
    engine.baidu.transport = httpx.MockTransport(timeout)
    engine.store.recover()
    assert client_for(app).post(f"/api/tasks/{task['id']}/recheck").is_success
    engine.tick()
    assert engine.store.task(task["id"])["status"] == "completed"
    assert len(service.submits) == 1


def test_third_version_succeeds_and_archive_does_not_requeue(tmp_path, monkeypatch):
    app = create_app(tmp_path, worker=False)
    service = Services()
    service.shares = ["蜘蛛侠：英雄无归 1080p"] * 3
    service.files = ["movie.zip", "sample.mkv"]
    handle = service.handle

    def expired(req):
        if req.url.path in ("/s/1DemoShare0", "/s/1DemoShare1"):
            return httpx.Response(200, text="platform-non-found")
        return handle(req)

    service.handle = expired
    client = run_wish(app, service, monkeypatch)
    assert not client.get("/api/library").json()
    t = app.state.store.tasks()[0]
    assert t["phase"] == "saved" and t["attempt"] == 3
    service.files = ["电影.mkv"]
    assert client.post(f"/api/tasks/{t['id']}/recheck").is_success
    app.state.engine.tick()
    assert len(client.get("/api/library").json()) == len(service.submits) == 1


def test_page_cache_copy_expiry_and_cross_entry_dedup(tmp_path):
    app = create_app(tmp_path, worker=False)
    configure(app)
    flow = app.state.engine.baidu
    service = Services()
    flow.site.transport = flow.transport = httpx.MockTransport(service.handle)
    flow.site.interval = 0
    client = client_for(app)
    data = client.get("/api/site/works", params={"q": "蜘蛛侠：英雄无归"}).json()
    hit = data["items"][0]
    assert len(service.search) == 1
    response = client.get(f"/api/site/works/{hit['ref']}/shares")
    assert "DemoShare" not in response.text and "Q7aP" not in response.text
    share = response.json()["items"][1]
    assert "Q7aP" in client.post(f"/api/site/shares/{share['id']}/copy").json()["text"]
    task = client.post("/api/tasks", json={"resource_id": share["id"]}).json()
    assert client.post("/api/tasks", json={"resource_id": share["id"]}).json()["id"] == task["id"]
    assert len(service.search) == 2
    assert client.post("/api/site", json={"cookie": "session=fixture-private"}).is_success
    assert client.post("/api/tasks", json={"resource_id": share["id"]}).status_code == 400
    store = app.state.store
    store.set_setting("mode", "baidu")
    sub = store.save_subscription(
        {
            "user_id": "viewer",
            "statuses": ["wish"],
            "initialized": True,
            "auto_download": True,
            "downloader_id": "baidu",
        }
    )
    app.state.engine.ingest(sub["id"], [MOVIE])
    app.state.engine.search_waiting()
    assert store.watchlist()[0]["task_id"] == task["id"]
    assert store.task(task["id"])["subject_id"] == "26933210"
    assert len(service.search) == 3
    app.state.engine.tick()
    assert len(service.submits) == 1


def test_import_confirmation_and_account_isolation(tmp_path):
    from concurrent.futures import ThreadPoolExecutor

    app = create_app(tmp_path, worker=False)
    configure(app)
    client = client_for(app)
    service = Services()
    app.state.engine.baidu.transport = httpx.MockTransport(service.handle)
    assert client.delete("/api/site").is_success
    link = "https://pan.baidu.com/share/init?surl=DemoShare1"
    preview = client.post("/api/import", json={"title": "测试", "share": "链接 " + link + " 提取码 Q7aP"})
    assert preview.is_success and not app.state.store.tasks()
    rid = preview.json()["id"]
    with ThreadPoolExecutor(max_workers=4) as pool:
        tasks = list(pool.map(lambda _: app.state.engine.enqueue_resource(rid), range(8)))
    assert len({t["id"] for t in tasks}) == 1
    store = app.state.store
    old = store.connection("baidu", private=True)
    store.save_connection(dict(old, config=dict(old["config"], uid="456")))
    app.state.engine.tick()
    assert not service.submits
    store.save_connection(old)
    app.state.engine.tick()
    assert len(service.submits) == 1 and not service.search
    assert (
        client.post(
            "/api/import", json={"title": "test", "share": link + "&pwd=ABCD 提取码 Q7aP"}
        ).status_code
        == 400
    )


def test_disabled_default_does_not_break_old_sources(tmp_path, monkeypatch):
    app = create_app(tmp_path, worker=False, use_default_source=True)
    configure(app)
    client = client_for(app)
    engine = app.state.engine
    calls = []

    class Source:
        http = httpx.Client()

        def search(self, q):
            calls.append(q)
            return []

    monkeypatch.setattr(engine, "source", lambda c: Source() if c["kind"] == "gateway" else None)
    assert client.get("/api/search?q=movie").is_success and calls == ["movie"]
    engine.store.set_setting("mode", "baidu")
    sub = engine.store.save_subscription(
        {"user_id": "viewer", "statuses": ["wish"], "auto_download": True, "downloader_id": "baidu"}
    )
    assert client.delete("/api/cue/115").is_success
    assert (
        engine.store.get_setting("mode") == "baidu" and engine.store.subscription(sub["id"])["auto_download"]
    )
    assert client.get("/api/cue/state").json()["has_115"] is False


def test_site_access_pause_and_retry_after_persist(tmp_path):
    for status in (403, 429, 200):
        base = tmp_path / str(status)
        app = create_app(base, worker=False)
        configure(app)
        count = []

        def limited(req):
            count.append(1)
            return httpx.Response(status, headers={"Retry-After": "900"}, content=b"")

        for _ in range(2):
            app = create_app(base, worker=False)
            app.state.engine.baidu.site.transport = httpx.MockTransport(limited)
            assert client_for(app).get("/api/site/works?q=movie").status_code == 400
        assert len(count) == 1


@pytest.mark.parametrize(
    "body,expected,paused",
    [
        ("not-json private-text", "JSON", False),
        ({"code": 0, "msg": "请先登录 private-text"}, "登录", True),
        ({"code": 403, "message": "private-text"}, "验证", True),
        ({"code": 429, "message": "private-text"}, "频率", False),
        ({"msg": "private-text"}, "分页", False),
        ({"page": {"curr": 1, "pages": 1}, "inlist": "private-text"}, "列表", False),
    ],
)
def test_site_test_reports_only_safe_failure_reasons(tmp_path, body, expected, paused):
    app = create_app(tmp_path, worker=False)
    configure(app)
    attempts = []

    def respond(req):
        attempts.append(req.url.path)
        if isinstance(body, str):
            return httpx.Response(200, text=body)
        return httpx.Response(200, json=body)

    engine = app.state.engine
    engine.baidu.site.transport = httpx.MockTransport(respond)
    client = client_for(app)
    result = client.post("/api/site/test")
    assert result.status_code == 400 and expected in result.json()["detail"]
    assert bool(engine.store.get_setting("site_paused", "")) == paused
    assert "private-text" not in result.text + client.get("/api/cue/state").text
    if paused or expected == "频率":
        assert client.post("/api/site/test").status_code == 400
    assert attempts == ["/res/search"]


def test_expired_browser_verification_stops_search_until_manual_success(tmp_path):
    app = create_app(tmp_path, worker=False)
    configure(app)
    site = app.state.engine.baidu.site
    site.interval = 0
    client = client_for(app)
    seen = []
    expired = {"code": -99, "msg": "浏览器验证已过期 private-text"}
    pages = iter([expired, expired, {"page": {"pages": 0}, "inlist": []}])

    def respond(req):
        seen.append(req.url.path)
        return httpx.Response(200, json=next(pages))

    site.transport = httpx.MockTransport(respond)
    test_url = "/api/site/test"
    result = client.post(test_url)
    assert result.status_code == 400 and "浏览器验证" in result.text and "过期" in result.text
    assert "private-text" not in result.text
    assert client.get("/api/site/works?q=movie").status_code == 400
    assert client.post(test_url).status_code == 400
    assert len(seen) == 1
    assert client.post(test_url + "?after_verification=true").status_code == 400
    assert client.get("/api/cue/state").json()["site_can_recheck"]
    assert len(seen) == 2
    assert client.post(test_url + "?after_verification=true").is_success
    assert not client.get("/api/cue/state").json()["site_message"]
    assert len(seen) == 3


def test_legacy_schema_migration_preserves_tasks(tmp_path):
    import sqlite3

    from cinebridge.core import Store

    magnet = "magnet:?xt=urn:btih:" + "ac" * 20
    with sqlite3.connect(tmp_path / "cinebridge.db") as db:
        db.execute("""CREATE TABLE tasks(id TEXT PRIMARY KEY,title TEXT NOT NULL,magnet TEXT NOT NULL,
                   info_hash TEXT NOT NULL,downloader_id TEXT NOT NULL,folder TEXT NOT NULL,status TEXT NOT NULL,
                   progress REAL NOT NULL,message TEXT NOT NULL,files TEXT NOT NULL,created REAL NOT NULL,
                   updated REAL NOT NULL,UNIQUE(info_hash,downloader_id))""")
        db.execute(
            "INSERT INTO tasks VALUES(?,?,?,?,?,?,?,?,?,?,?,?)",
            (
                "legacy",
                "原电影",
                magnet,
                "ac" * 20,
                "p115",
                "/old",
                "completed",
                100,
                "ok",
                '["video.mkv"]',
                1,
                2,
            ),
        )
    store = Store(tmp_path)
    with sqlite3.connect(tmp_path / "cinebridge.pre-baidu.db") as backup:
        assert backup.execute("SELECT title FROM tasks WHERE id='legacy'").fetchone()[0] == "原电影"
    assert store.task("legacy")["files"] == ["video.mkv"]
    assert store.enqueue("原电影", magnet, "p115", "/old")["id"] == "legacy"
    assert Store(tmp_path).tasks() == store.tasks()
    with store.db() as db:
        assert db.execute("PRAGMA integrity_check").fetchone()[0] == "ok"


def test_demo_disallows_all_baidu_endpoints(tmp_path):
    app = create_app(tmp_path, worker=False, demo_mode=True)
    c = client_for(app)
    for path in ("/api/baidu/qr/start", "/api/site/test", "/api/site/shares/sample/copy"):
        assert c.post(path).status_code == 403
    for path in ("/api/site/works?q=test", "/api/baidu/folders"):
        assert c.get(path).status_code == 403


def test_background_worker_wakes_and_verifies_without_manual_tick(tmp_path):
    app = create_app(tmp_path, worker=True, use_default_source=False)
    engine = app.state.engine
    configure(app)
    service = Services()
    engine.baidu.site.interval = 0
    engine.baidu.site.transport = engine.baidu.transport = httpx.MockTransport(service.handle)
    sub = engine.store.save_subscription(
        {"user_id": "viewer", "statuses": ["wish"], "initialized": True, "last_attempt": time.time()}
    )
    engine.ingest(sub["id"], [MOVIE])
    with client_for(app) as client:
        assert client.post("/api/cue/mode", json={"mode": "baidu"}).is_success
        deadline = time.monotonic() + 5
        while not client.get("/api/library").json() and time.monotonic() < deadline:
            time.sleep(0.05)
        assert len(client.get("/api/library").json()) == 1
        assert len(service.submits) == 1
        assert engine.worker_error == ""


def test_site_paging_and_password_conflict():
    from cinebridge.resource_site import SiteError, parse_page, parse_shares

    data = {
        "inlist": {
            "d": ["tv", "ac"],
            "i": ["ldGQ", "RGR7"],
            "title": ["西游记"] * 2,
            "year": ["1986", "1999"],
            "info": ["25集 / 大陆", "52集 / 大陆"],
        },
        "page": {"curr": "2", "pages": "41"},
    }
    p = parse_page(data, 2)
    assert p["pages"] == 41 and [w["site_key"] for w in p["items"]] == ["tv/ldGQ", "ac/RGR7"]
    data["inlist"]["d"].pop()
    with pytest.raises(SiteError):
        parse_page(data, 2)
    url = "https://pan.baidu.com/s/1example"
    rows, n = parse_shares(
        {
            "panlist": {
                "name": ["A", "B", "C", "D"],
                "url": [url + "?pwd=ZZZZ", url, url + "B", url + "C?pwd=AAAA"],
                "p": ["", "abcd", "qwer", "cccc"],
            }
        }
    )
    assert n == 2 and len(rows) == 1 and rows[0]["code"] == "qwer"


def test_series_ranges_and_distinct_seasons():
    from cinebridge.matching import ranked, verify_media

    work = {"title": "咒术回战 第一季", "year": 2020, "category": "ac", "season": 1, "episodes": 24}
    options = [
        {"name": v}
        for v in (
            "咒术回战 S02 4K",
            "咒术回战 S01E01-E24 1080P",
            "咒术回战 S01-S02 全集 4K",
            "咒术回战 S01E01 4K",
            "咒术回战 更新至2集 4K",
        )
    ]
    assert [v["name"] for v in ranked(work, options)] == [options[i]["name"] for i in (1, 2, 4)]
    files = [
        {"path": "/t/" + f, "size": 500}
        for f in ("S01/S01E01-E02.mkv", "S02/03.mkv", "S01/01.mp4", "SP01.mp4")
    ]
    _, media, _ = verify_media(work, files, "/t")
    assert media["episodes"] == [1, 2] and media["missing"] == list(range(3, 25))


def test_preflight_failure_is_not_a_license_to_overwrite(tmp_path, monkeypatch):
    app = create_app(tmp_path, worker=False)
    service = Services()
    handle = service.handle

    def existing_dir(req):
        if req.url.path == "/rest/2.0/pcs/file":
            return httpx.Response(200, json={"error_code": 31061})
        return handle(req)

    service.handle = existing_dir
    run_wish(app, service, monkeypatch)
    (t,) = app.state.store.tasks()
    assert t["status"] == "paused"
    assert not service.submits


def test_status_recovery_knows_whether_write_was_sent(tmp_path):
    app = create_app(tmp_path, worker=False)
    configure(app)
    engine = app.state.engine
    flow = engine.baidu
    service = Services()
    flow.transport = httpx.MockTransport(service.handle)
    for number, phase in enumerate(("prepare", "writing")):
        handle = flow.preview_import("https://pan.baidu.com/s/1Test%d?pwd=Q7aP" % number, "电影")["id"]
        tid = flow.manual(handle)["id"]
        with engine.store.write_db() as db:
            db.execute("UPDATE tasks SET status='submitting',phase=? WHERE id=?", (phase, tid))
    engine.store.recover()
    assert engine.store.task(tid)["phase"] == "unknown"
    engine.tick()
    assert len(service.submits) == 1 and engine.store.task(tid)["status"] == "needs_review"


def test_paginated_directory_scan_persists_before_media_check(tmp_path, monkeypatch):
    service = Services()
    original = service.handle

    def tree(req):
        if req.url.path == "/api/list":
            folder = req.url.params["dir"]
            if folder.endswith("/正片"):
                return httpx.Response(
                    200,
                    json={
                        "errno": 0,
                        "list": [{"isdir": 1, "server_filename": f"disc{i}"} for i in range(20)],
                    },
                )
            if "/正片/disc" in folder:
                return httpx.Response(
                    200, json={"errno": 0, "list": [{"server_filename": "电影.mkv", "size": 100}]}
                )
        return original(req)

    service.handle = tree
    app = create_app(tmp_path, worker=False)
    client = run_wish(app, service, monkeypatch)
    assert not client.get("/api/library").json()
    (task,) = app.state.store.tasks()
    assert "cursor" in app.state.store.task_private(task["id"])
    app = create_app(tmp_path, worker=False)
    app.state.engine.baidu.transport = httpx.MockTransport(tree)
    app.state.engine.baidu.action(task["id"], "recheck")
    app.state.engine.tick()
    assert len(app.state.store.task(task["id"])["files"]) == 20
    assert len(service.submits) == 1


def test_series_recount_only_reads_directory(tmp_path, monkeypatch):
    service = Services()
    service.item = {"title": "西游记", "subject_id": "2156663", "year": 1986}
    service.kind, service.info = "tv", "25集 / 中国"
    service.shares = ["西游记 25集全 1080p"]
    service.files = [f"{i}.mp4" for i in range(1, 25)]
    app = create_app(tmp_path, worker=False)
    client = run_wish(app, service, monkeypatch)
    (task,) = app.state.store.tasks()
    assert task["media"]["missing"] == [25]
    service.files.append("25.mp4")
    assert client.post(f"/api/tasks/{task['id']}/recheck").is_success
    app.state.engine.tick()
    assert app.state.store.task(task["id"])["media"]["missing"] == []
    assert len(service.submits) == 1


def test_switch_target_during_query_does_not_submit(tmp_path, monkeypatch):
    app = create_app(tmp_path, worker=False)
    service = Services()
    fetch = service.handle

    def switch(req):
        if req.url.path.endswith("/testid"):
            client_for(app).post("/api/cue/mode", json={"mode": "magnet"}).raise_for_status()
        return fetch(req)

    service.handle = switch
    run_wish(app, service, monkeypatch)
    assert not app.state.store.tasks() and not service.submits
    assert app.state.store.watchlist()[0]["status"] == "waiting"


def test_conflicting_id_or_wrong_year_stops_before_shares(tmp_path, monkeypatch):
    app = create_app(tmp_path, worker=False)
    service = Services()
    fetch = service.handle

    def wrong(req):
        if req.url.path == "/res/search":
            data = fetch(req).json()
            data["inlist"]["year"] = ["2007"]
            return httpx.Response(200, json=data)
        return fetch(req)

    service.handle = wrong
    run_wish(app, service, monkeypatch)
    assert service.search == [("/res/search", "26933210")]
    assert not app.state.store.tasks()
    assert "手动" in app.state.store.watchlist()[0]["search_message"]


def test_disable_old_drive_while_baidu_active_preserves_subscription(tmp_path, monkeypatch):
    app = create_app(tmp_path, worker=False)
    service = Services()
    client = run_wish(app, service, monkeypatch)
    app.state.store.save_connection(
        {"id": "p115-main", "name": "115", "kind": "p115", "config": {"cookie": "fixture"}}
    )
    state = client.delete("/api/cue/115").json()
    assert state["mode"] == "baidu" and state["douban"]["downloader_id"] == "baidu"
    assert state["douban"]["auto_download"] and len(state["tasks"]) == 1
    assert client.post("/api/cue/mode", json={"mode": "magnet"}).is_success
    app.state.engine.tick()
    assert len(service.submits) == 1 and app.state.store.tasks()[0]["status"] == "completed"
