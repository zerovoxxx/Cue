# 资源站排查记录 · 浏览器可访问，Cue 后台提示验证过期

**当前阻塞在资源站搜索。** Mac 开发实例已完成豆瓣首次同步，百度网盘已扫码绑定并设为自动入库目标。桌面 Chrome 通过站点验证后，Cue 用已保存的配置复查一次，仍收到浏览器验证过期的提示。本次联调没有取得候选作品，也没有向百度提交转存。

待确认的核心问题是[资源站](https://www.xn--74qz10cqsltibh40akss.com/)是否支持独立后台客户端持续访问，以及支持哪种授权方式。现有证据不足以认定搜索参数缺失或接口结构已变更。

## 环境与影响范围

| 项目 | 本次联调环境 |
| --- | --- |
| 代码 | [zerovoxxx/Cue · feat_baidu_pcs](https://github.com/zerovoxxx/Cue/tree/feat_baidu_pcs)，基于 Cue 2.1.1 |
| 运行环境 | macOS、Python 3.14、FastAPI、httpx |
| 实例 | 仅监听本机 `127.0.0.1:18766`，使用独立数据目录，未改动原服务 |
| 目标流程 | 豆瓣新增「想看」 → 按豆瓣 ID 查找作品 → 获取百度分享 → 版本优选 → 转存 → 核验视频文件 |
| 影响范围 | 依赖该站的手动检索和豆瓣自动选片。百度授权独立，手动导入已有分享无需经过该站 |

## 实际观察

| 场景 | 结果 |
| --- | --- |
| 桌面 Chrome 登录后浏览 | 可以访问。偶尔出现浏览器检测页面，等待后自行通过 |
| 内置浏览器浏览 | 可以访问 |
| Cue 设置中点击「检测连接」 | 后台以「电影」进行搜索，未取得正常结果 |
| Cue 按豆瓣 ID `26933210` 搜索《蜘蛛侠：英雄无归》 | 同样未取得正常结果 |
| 桌面 Chrome 通过验证后，在 Cue 中手动复查 | 仍提示浏览器验证过期，自动检索保持暂停 |

浏览器侧只确认了页面可访问。尚未确认浏览器与后台在同一时刻对同一次搜索具有相同的访问权限。

### 如何解读报错

1. 旧版提示「资源站返回格式变化，已暂停本次检索」。原因是搜索解析器没有拿到预期的分页信息 `page` 和作品列表 `inlist`。
2. 脱敏诊断显示站点返回了 JSON 对象。`code` 为整数，`msg` 为字符串，消息中同时出现了「浏览器」「验证」「过期」。诊断记录不含原始响应或登录凭据。测试代码中的错误码为模拟数据。
3. 当前版本先识别验证状态，再解析作品。界面显示「资源站提示浏览器验证已过期，已暂停自动检索。请在站点完成验证后复查。」

**HTTP 400 来自 Cue 本地接口。** Cue 将业务异常转换为 HTTP 400。排查时应分别记录 Cue 的响应状态、站点的 HTTP 状态和站点的业务错误类别，不能从本地 400 推断站点也返回了 400。

## 复现与回归

### 先用模拟响应复现

在新的工作目录中使用 Python 3.11 或更高版本。以下用例使用模拟响应和临时数据库，无需真实账号，也不会访问网盘。

```bash
git clone --branch feat_baidu_pcs --single-branch https://github.com/zerovoxxx/Cue.git
cd Cue
python3 -m venv .venv
.venv/bin/python -m pip install -e '.[dev]'
.venv/bin/pytest -q tests/test_baidu_flow.py -k 'expired_browser_verification or site_access_pause or site_test_reports'
```

重点看 [test_expired_browser_verification_stops_search_until_manual_success](../tests/test_baidu_flow.py)。首次收到过期提示后，普通搜索和普通检测不再向站点发请求。手动复查失败时保留暂停状态，收到有效搜索响应后才恢复。这个测试验证 Cue 的处理逻辑，真实站点的授权恢复仍待验证。

### 真实环境核对

使用独立数据目录和本人获准使用的测试账号，按[百度网盘与资源站设置](./BAIDU.md)配置。只排查搜索时无需绑定百度、修改豆瓣片单或写入网盘。

1. 打开「设置 → 影片去向 → 百度网盘」，确认站点授权已保存。输入框有未保存的内容时，界面会先提示处理该内容。
2. 点击一次「检测连接」。本地入口为 `POST /api/site/test`，只验证搜索结果能否解析。分享访问权限在选中作品后单独检查。
3. 如果出现浏览器验证过期提示，停止自动请求。在站点完成本人验证后，点击一次「已完成验证，复查」。若仍失败，保留暂停状态，避免反复登录和连续重试。
4. 搜索恢复后，优先验证下表中的电影。确认匹配唯一且分享可用，再用有权保存的测试资源验证转存和目录核验。

排查记录只保留版本、环境、操作、状态码、错误类别、字段类型和结果数量。请勿上传 Cookie、令牌、二维码、请求头、原始响应、分享链接、提取码或本地数据库。

## 代码入口

| 文件 | 建议检查的位置 |
| --- | --- |
| [cinebridge/static/app.js](../cinebridge/static/app.js) | `baiduPanel`、`baiduAction` 展示检测状态，区分未保存输入与已保存授权 |
| [cinebridge/baidu_api.py](../cinebridge/baidu_api.py) | `test_site` 处理普通检测和本人验证后的复查，`works` 处理作品检索 |
| [cinebridge/resource_site.py](../cinebridge/resource_site.py) | `ResourceSite._get` 控制暂停、缓存与冷却，`_catalog_json` 识别业务异常，`parse_page` 校验分页和作品字段 |
| [cinebridge/app.py](../cinebridge/app.py) | `cue_state` 返回 `site_message` 和 `site_can_recheck`，`validation_error` 将异常映射为本地 HTTP 400 |
| [cinebridge/matching.py](../cinebridge/matching.py) | `identify` 核对豆瓣 ID、片名、年份和季数 |
| [cinebridge/baidu_flow.py](../cinebridge/baidu_flow.py) | `BaiduFlow.auto` 选片和入队，`search_waiting` 保留待检索条目 |
| [tests/test_baidu_flow.py](../tests/test_baidu_flow.py) | 覆盖验证过期、冷却、脱敏、扫码绑定和三部作品的模拟入库 |

## 待确认问题

- 站点如何区分账号登录与浏览器验证？两个状态是否有独立的有效期？
- 站点是否提供允许后台客户端使用的接口、授权和续期机制？是否支持在 Mac 和 Docker/NAS 上关闭浏览器后继续运行？
- 根据站点支持的接口约定，如何区分授权失效、访问受限、正常空结果和响应结构变化？哪些情况允许恢复检索？

## 验收用例

| 顺序 | 作品 | 豆瓣 ID | 核验重点 |
| --- | --- | --- | --- |
| 1 | 电影《蜘蛛侠：英雄无归》（2021） | `26933210` | 精确定位，排除 2007 年同名系列作品，单次转存后找到正片 |
| 2 | 电视剧《西游记》（1986） | `2156663` | 排除其他年份及单集，优先全集，缺集时标明集号 |
| 3 | 动漫《咒术回战 第一季》（2020） | `34895145` | 排除第二季单独版本和剧场版，核对第一季集数 |

恢复后分别验证片名搜索、分页、豆瓣 ID 匹配、影片详情、百度分享及提取码。再从新增「想看」开始验证自动转存和视频核验。重复同步不得重复提交，原有 115 和磁力流程应继续正常工作。

提交前运行 `.venv/bin/pytest -q`。请在排查结论中分别注明模拟测试、Mac 实测和 Docker/NAS 实测结果。本次尚未完成真实自动转存或 NAS 验收。
