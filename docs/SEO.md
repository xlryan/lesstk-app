# SEO 与产品资料

应用名称、上架状态、平台、商店链接和定价模式取自 `content/apps/*.json`。首页 H1 包含品牌标语与 `scope`。每款应用的 H2 由产品名、商店别名和 `discovery.headline` 组成。卡片的定义列表展示平台、`featureLabel`、`privacyLabel` 和 `priceLabel`。各语言的 `llms.txt` 优先使用 `spec` 补充细节，未填写时沿用核心功能。每款应用均需填写 `applicationCategory`。Lesstk SSH 的 `storeName` 是 AI Server，两者使用同一个软件标识和同一条商店记录。

首页的 `ItemList` 按卡片顺序引用各个 `SoftwareApplication`。首页和详情页共用应用标识、开发状态、产品简介与隐私说明。开发中的产品不生成下载地址或报价。

首页标题、描述、工作室简介和 FAQ 的英文原文在 `content/seo.json`，其余语言在 `content/locales/`。FAQ 页面文字和 JSON-LD 共用同一组问答。更新商店名称、平台或付费权益时，同时核对这组文案。已上架应用的链接来自各自的 `appStoreUrl`，语言与商店地区分别选择。

## GEO 检测与复测

`/geo/` 与七个翻译路径共用同一个 `POST /api/geo`。在项目根目录执行 `npm run check` 后，运行 `npm run dev:geo`。首次运行用 npx 取得指定版本的 workerd。打开 [简体中文预览](http://127.0.0.1:8793/zh-hans/geo/)。普通 `npm run dev` 仅提供静态文件，不能生成报告。专用预览只监听本机，使用只读静态目录和仅允许公网的网络绑定。单独使用 Wrangler Pages 本地开发时，工具只接受 lesstk.app 和 example.com。

- 检查指定的一个公开 HTML 页面。输入域名自动使用 HTTPS。浏览器在提交前去掉查询参数和片段。接口只接收同源 JSON 请求，不转发身份信息。遇到明确禁止 LesstkGeoBot 的规则会停止，抓取不执行网页脚本。
- 16 项检查分别是 5 个搜索爬虫的路径规则、索引和摘要限制、规范网址、标题、描述、语言、H1、H2、正文段落、JSON-LD 和站点地图。每项通过计一次。40 字符段落是本工具的启发式检查。JSON-LD 只检查解析和类型，业务事实需要人工核实。缺少可选标记不代表搜索引擎会降权。
- 报告展示 HTML 和响应头中的限制声明。爬虫规则根据 [RFC 9309](https://www.rfc-editor.org/rfc/rfc9309) 的分组、通配符和路径规则判断，不冒充搜索爬虫，无法确认防火墙是否放行其真实访问。[OpenAI 的搜索爬虫和训练爬虫](https://developers.openai.com/api/docs/bots) 用途不同。无需为了通过检测开放训练爬虫。
- 只读取首个声明的同源站点地图，未声明时检查 `/sitemap.xml`。索引文件、跨域文件或无法读取的文件标为未确认，不跟踪子地图。最多接受三次同主机或 www 变体的 HTTPS 页面跳转。页面上限 1.5 MiB，robots.txt 500 KiB，地图 1 MiB。超过限制请直接提交轻量的最终页面。
- 访客可以导出文本、打印为 PDF，或主动保存基准。浏览器按最终网址保存时间和各项状态，再次提交同一网址可查看状态变化。删除对照会清除该页的基准。服务器不建立报告库，不把提交的网址、网页内容或检测结果发给分析服务或模型。
- 线上请求依赖 [Cloudflare Workers 对出站请求的地址限制](https://developers.cloudflare.com/workers/runtime-apis/fetch/)。接口每个运行实例按来源 IP 做一分钟 10 次的短时限制，计数只在内存中。需要跨实例限流时，可对 `POST /api/geo` 配置独立的 Cloudflare Rate Limiting 规则。勿将没有公网出站隔离的开发服务器暴露给外部。
- 在本地预览运行时，另开终端执行 `npm run geo:check -- --local`，用本机检测接口读取 lesstk.app 的 8 个线上首页。发布之后可执行 `npm run geo:check` 使用线上接口。脚本逐项核对语言和检查结果，失败会以非零状态退出。

### 看实际引荐和转化

在现有私有 D1 数据库中运行下面的只读查询，无需新增表。只统计可以从来源域名或活动标签识别的访问。没有来源信息的 AI 访问无法还原。访问次数、商店点击、回答里的引用次数和安装量各有不同含义。要核查实际引用，需要另行记录问题、平台、日期和答案中的来源链接。

```sql
SELECT day, source, engaged_visits, deep_visits, download_clicks, converted_visits, conversion_pct
FROM daily_sources
WHERE source IN ('chatgpt','claude','perplexity','gemini','copilot','deepseek','doubao')
  AND day >= date('now','+8 hours','-29 days')
ORDER BY day DESC, engaged_visits DESC;
```

## App Store 每日同步

[同步任务](https://github.com/xlryan/lesstk-app/actions/workflows/store-sync.yml) 在北京时间每天 08:37 计划运行。也可在 Actions 里对 main 选择 Run workflow。读取 Apple 的公开数据，不需要 App Store Connect 密钥，也不会修改 App Store 上的定价。

- 当前报价以 [商店快照](../content/store-prices.json) 为准。覆盖官网地区选择器的 14 个地区，清单见 `src/storefront.mjs`。每次逐区向 Apple Lookup 查询 5 个应用 ID，验证发布者、Bundle ID、地区、币种和下载价。再从对应地区商品页读取内购并交叉检查下载价。历史上架记录消失时，会用单独的 ID 再次查询。
- `download` 表示下载价。`monthly`、`yearly`、`lifetime`、`trial` 和 `themes` 分别记录月付、年付、买断、试用和每款主题价格。主题同价时网页合并显示。商店链接优先使用美区，其次选择其他可用地区。路径名不同时使用 `storeSlug`，中国大陆链接使用 `appStoreUrlCN`。
- 币种、可用性和价格取决于商店地区，语言决定标签和数字格式。无地区偏好时显示标明地区的默认报价。静态 HTML 与 llms.txt 含默认报价，JSON-LD 为每个有售地区生成独立的 Offer。price 仅描述下载价，内购金额列入 description。
- `checkedAt` 是发布快照的核验日期。日常无变化时仅记录 Actions 摘要。若发现变化，任务更新清单和快照，执行 `npm run check`，通过后提交并直接调用 Cloudflare 发布流程。发布后核验 8 个首页和 40 个产品页。上轮若提交成功但未上线，下次检查到首页报价不匹配会重新发布。
- 视频压缩的 Mac 版在审核期间由清单中的 `pendingMac` 提供提示。美区完整商品页的应用 ID、规范网址、Mac 平台和 Mac 截图均核实后，同步任务才会将 macOS 加入可下载平台，切换状态并移除提示。后续检查缺少截图不会撤销发布。此操作只更新官网。线上校验也会比对版本号、平台和发布状态。
- Apple 更改商品名称时，只接受一次指向同一商店地区、同一应用 ID 的 Apple 商品页永久跳转。请求出错、其他跳转、数据矛盾、内购缺项、出现未知内购或某款应用在全部地区消失时，同步停止并在 Actions 报错。先查看运行记录，再决定重跑或更新 `scripts/apple-store.mjs` 的识别规则和测试。更换收费模式时，还需复核产品权益与 FAQ 文案。
- 本地只读检查使用 `npm run store:check`。需要落盘时运行 `npm run store:sync`，再执行 `npm run check`。可用 `node scripts/verify-store.mjs` 比对当前构建与线上报价。误发布时先暂停同步，回退对应同步提交并推送 main，核对官网后修复规则再启用。公开仓库连续 60 天无活动时，[GitHub 可能停用计划任务](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#schedule)，可在 Actions 里重新启用。

### 2026 年 12 月 21 日的初始核对记录

以下为迁移到每日同步前的历史记录，最新价格请查看上方商店快照。

2026 年 12 月 21 日核对官网支持的 14 个商店地区。按地区查询 [Apple Lookup](https://itunes.apple.com/lookup?id=6841816432,6847154504,6754647237,6752542780,6841764234&country=us) 的商店 ID、上架状态、下载价、币种和详情链接，再逐区查看 App Store 页面列出的内购项目。下表的金额为商店原价，没有按汇率折算。横线代表该地区未上架。

- [Lesstk SSH（AI Server）](https://apps.apple.com/us/app/ai-server-ssh-monitoring/id6841816432) 可免费下载并保存 2 台主机。Pro 提供月付、年付与买断三种选择。
- [Lesstk Video Compressor](https://apps.apple.com/us/app/lesstk-video-compressor/id6847154504) 可免费下载，单条视频压缩无水印。Pro 一次买断，解锁批量压缩、总大小限制和保存预设，无需订阅。
- [Lesstk Mood](https://apps.apple.com/us/app/lesstk-mood/id6754647237) 可免费下载。Lifetime 为一次性内购。
- [Quaver](https://apps.apple.com/us/app/quaver-metronome-tuner/id6752542780) 可免费下载。Pro 为一次性内购，另有 7 天免费试用。各地列出的 6 款主题按件计价，同一地区内单价一致。网页版 Pro 单独计费。
- [What Happens Next?](https://apps.apple.com/us/app/what-happens-next-by-lesstk/id6841764234) 是一次性付费下载，包含 8 个故事，没有额外内购。

| 地区 | 币种 | SSH 月付 | SSH 年付 | SSH 买断 | 视频压缩 Pro 买断 | Mood 买断 | Quaver 买断 | 单款主题 | What Happens Next? |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| US | USD | 3.99 | 29.99 | 89.99 | 2.99 | 3.99 | 3.99 | 1.00 | 0.99 |
| CN | CNY | — | — | — | — | — | 28.00 | 8.00 | — |
| HK | HKD | 32.00 | 228.00 | 688.00 | 22.00 | 32.00 | 32.00 | 8.00 | 8.00 |
| TW | TWD | 120.00 | 990.00 | 2,990.00 | 90.00 | 120.00 | 120.00 | 30.00 | 30.00 |
| SG | SGD | 5.98 | 39.98 | 129.98 | 3.98 | 5.98 | 5.98 | 0.98 | 0.98 |
| JP | JPY | 600 | 5,000 | 15,000 | 500 | 600 | 600 | 150 | 150 |
| KR | KRW | 6,600 | 49,000 | 149,000 | 4,400 | 6,600 | 6,600 | 1,100 | 1,100 |
| DE | EUR | 3.99 | 34.99 | 99.99 | 2.99 | 3.99 | 3.99 | 1.00 | 0.99 |
| FR | EUR | — | — | — | 2.99 | 3.99 | 3.99 | 1.00 | 0.99 |
| ES | EUR | 3.99 | 34.99 | 99.99 | 2.99 | 3.99 | 3.99 | 1.00 | 0.99 |
| GB | GBP | 3.99 | 29.99 | 89.99 | 2.99 | 3.99 | 3.99 | 1.00 | 0.99 |
| CA | CAD | 4.99 | 39.99 | 119.99 | 3.99 | 4.99 | 4.99 | 1.00 | 0.99 |
| AU | AUD | 5.99 | 49.99 | 149.99 | 4.99 | 5.99 | 5.99 | 2.00 | 1.99 |
| MX | MXN | 89.00 | 599.00 | 1,999.00 | 69.00 | 89.00 | 89.00 | 19.00 | 19.00 |

## TODO 待确认的商业信息

| 产品 | 待确认项目 | 当前处理 |
| --- | --- | --- |
| Pick、Paper | TODO 确认各自最低操作系统版本、最终试用条款、买断金额、币种和正式商店链接 | 开发中，保留计划说明，无商店报价 |
| TidySense | TODO 确认最终售价、授权设备数和正式购买链接 | 资料中的 19 美元、最多两台 Mac 是计划，尚未开放销售 |

页面不发布占位符或猜测的价格。详见 [Google 软件应用标记说明](https://developers.google.com/search/docs/appearance/structured-data/software-app)。

## 发布前验证

执行 `npm run check`，从源文件重建 `public/`。检查包含标题层级、各语言的 canonical 和 hreflang 互指、商店链接、FAQ 与 JSON-LD 逐项比对，以及各语言的 llms.txt 链接。根目录 robots.txt 使用统一的通配规则允许抓取，覆盖 GPTBot、OAI-SearchBot、ClaudeBot、PerplexityBot 和 Google-Extended。站点统计中的机器人过滤不影响页面访问。

发布后检查 [站点地图](https://lesstk.app/sitemap.xml)、[抓取规则](https://lesstk.app/robots.txt) 和 [产品索引](https://lesstk.app/llms.txt)，并核对各语言页面源码。搜索引擎是否收录、展示增强结果或引用页面由各平台决定。
