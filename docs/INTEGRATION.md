# lesstk.app 新增与同步 App 集成规范（INTEGRATION.md）

本文档定义了如何在任意关联项目（如 `ai-server`、`pick`、`squeeze`、`paper` 或未来的新 iOS/macOS 工具）中，将新产品或版本更新**标准、安全、高审美地集成到 `lesstk.app` 官网**。

---

## 一、核心原则（红线）

1. **禁止直接手改 `public/`**：`public/` 是构建产物（由 `node scripts/build.mjs` 自动覆盖生成）。所有产品数据必须写在 `content/apps/<slug>.json`，真实图片资源放在 `content/assets/<slug>/`。
2. **绝不造假与夸大**：
   - 未通过 App Store 审核上架的产品，**严禁**填写 `appStoreUrl`，`status` 必须如实标为 `concept`、`in_development`、`beta` 或 `in_review`。
   - 所有能力描述、支持平台、语言、定价方式与隐私说明，必须严格对照目标项目的真实代码 / `README.md` / `PrivacyInfo.xcprivacy` / `.storekit` 配置核实，未实机验收的功能只能放进 `roadmap`。
3. **跨项目隔离**：在新增或更新某个 App 时，**不要擅自修改其他 App 的 JSON 文件**，也不要改动全局品牌视觉体系（`src/styles.css` 除非新增通用展示组件，否则保持不动）。
4. **保持编辑审美与文字克制**：
   - 写具体工程细节，不堆砌形容词（写「SHA-256 审批摘要 15 分钟过期」而不是「行业领先的 AI 安全保障」）。
   - `pitch` 控制在 90 字符以内，保留简短有力的断句节奏。

---

## 二、目录与生成机制

```text
lesstk-app/
├── content/
│   ├── site.json                  # 全局品牌信息、导航、底部页脚、定价理念
│   ├── assets/<slug>/             # 该 App 的真实图标或截图（可选）
│   └── apps/<slug>.json           # 每个 App 一份独立清单（唯一数据源）
├── src/
│   ├── styles.css                 # 统一设计系统（暖纸底色 #F3F0E9 / 墨黑 #141312 / 信号橙 #FF4A1C）
│   └── app.js                     # 首屏动画与轻量交互
├── scripts/
│   ├── validate.mjs               # 校验所有 JSON 与资源引用
│   └── build.mjs                  # 自动生成 public/ 全部静态页面
└── public/                        # 部署到 Cloudflare Pages 的最终静态目录
```

每次新增或修改 `content/apps/<slug>.json` 并运行 `npm run check`，会自动生成或更新以下页面：
- **首页** `https://lesstk.app/`（自动按 `order` 排序渲染产品章节，未上架产品自动出现在底部 Beta 订阅多选框）
- **独立产品页** `https://lesstk.app/apps/<slug>/`（可用于 App Store Connect 的 **Marketing URL**）
- **隐私政策页** `https://lesstk.app/privacy/`（自动汇总每个 App 的 `privacy` 章节，可直接作为 App Store Connect **Privacy Policy URL**，或锚点 `https://lesstk.app/privacy/#<slug>`）
- **技术支持页** `https://lesstk.app/support/#<slug>`（自动汇总每个 App 的 FAQ 与支持邮箱，可直接作为 App Store Connect **Support URL**）
- **机器可读目录** `https://lesstk.app/apps.json` 与 `sitemap.xml`

---

## 三、`content/apps/<slug>.json` 字段规范

文件名必须与 `slug` 完全一致（例如 `content/apps/my-tool.json` 对应 `"slug": "my-tool"`）。

```json
{
  "slug": "my-tool",
  "order": 5,
  "featured": false,
  "name": "My Tool",
  "shortName": "My Tool",
  "discovery": {
    "headline": "PDF annotation for iPhone and Mac",
    "featureLabel": "Local PDF annotation",
    "applicationCategory": "BusinessApplication",
    "priceLabel": "Free trial and one-time purchase planned",
    "privacyLabel": "Files processed locally"
  },
  "category": "Category for iPhone & Mac",
  "tagline": "One-sentence factual summary shown on support page and meta description.",
  "status": "in_development",
  "statusLabel": "In development",
  "platforms": ["iOS 17+", "macOS 14+"],
  "languages": ["English", "简体中文"],
  "appStoreUrl": "",
  "pricing": {
    "model": "one_time",
    "summary": "Free trial included. One-time purchase unlocks Pro across iPhone and Mac.",
    "highlights": ["Universal Purchase", "Family Sharing", "No account required"]
  },
  "icon": {
    "type": "image",
    "src": "/assets/my-tool/icon.png"
  },
  "preview": {
    "type": "image",
    "src": "/assets/my-tool/hero.png",
    "alt": "My Tool macOS main window",
    "captionLeft": "My Tool for Mac",
    "captionRight": "Real screenshot · v1.0"
  },
  "pitch": "Short headline.",
  "pitchEmphasis": "Second half in serif.",
  "summary": "Two to three concrete sentences describing what the app actually does and how data stays local.",
  "highlights": [
    { "lead": "Concrete feature 1", "tail": "with verifiable detail", "keys": ["⌘", "K"] },
    { "lead": "Concrete feature 2", "tail": "with local-first storage" }
  ],
  "sections": [
    {
      "title": "Capability Group Title",
      "items": [
        "Specific capability bullet 1.",
        "Specific capability bullet 2."
      ]
    }
  ],
  "roadmap": [
    "Upcoming verified milestone 1"
  ],
  "privacy": {
    "summary": "Plain-language explanation of what stays on device and whether any network call happens.",
    "bullets": [
      "Zero accounts required.",
      "Zero third-party analytics or ad SDKs."
    ]
  },
  "support": {
    "faq": [
      {
        "q": "Common user question?",
        "a": "Clear, honest answer."
      }
    ]
  }
}
```

### 字段校验硬性规则（由 `scripts/validate.mjs` 强制执行）

| 字段 | 规则说明 |
|---|---|
| `slug` | 仅允许小写字母、数字和连字符 `^[a-z0-9-]+$`，全站唯一，文件名须为 `<slug>.json` |
| `order` | 大于等于 `1` 的整数，全站唯一；决定首页章节和菜单排列顺序 |
| `status` | 仅允许：`concept` / `in_development` / `beta` / `in_review` / `released` |
| `appStoreUrl` | **当 `status !== "released"` 时必须为空字符串 `""`**；只有 `status === "released"` 时才允许填写 `https://apps.apple.com/...` 链接 |
| `websiteAvailable` | 可选布尔值。仅在已核实官网正式开放下载和购买后设为 `true`，同时提供 `productUrl`。首页将产品列入可用清单并移出 Beta 报名。官网开售不改变 App Store 的 `status` 和 `appStoreUrl`。下线含有旧状态的分享图后，缺图的语言和渠道会使用对应的品牌图。重新导出产品图后自动恢复。 |
| `productUrl` | 可选。已核实的独立产品官网首页，格式为 `https://<产品子域名>.lesstk.app/`。Quaver 另支持固定地址 `https://lesstk.com/en/quaver`。上架后详情页保留产品官网入口，未发售时不提供测试收银台和安装包。 |
| `productLocales` | 可选。为产品官网指定已核实的语言目录，如 `{"zh-Hans":"zh","zh-Hant":"zh"}`。中英文站点可共用一个产品域名，两种中文页面链接到 `/zh/`，其余语言沿用 `productUrl`。 |
| `appStoreUrlCN` | 可选。实测有效的中国大陆商店链接，只能用于已上架产品，路径必须是 `/cn/app/` 且数字 ID 与 `appStoreUrl` 一致。不检测或切换用户所在地区。 |
| `pageTitle` | 可选。用于详情页和社交分享卡片的描述性标题，默认使用产品名。站点名自动追加。 |
| `practiceUrl` | 可选。仅 Quaver 使用 `https://lesstk.com/en` 作为浏览器练习入口，在首页产品卡、详情页和目录中同步。 |
| `demo` | 可选。产品页的内嵌演示，`src` 为本产品目录下的 MP4，`poster` 为封面图，`caption` 为简短图注，`description` 为可供屏幕阅读器使用的文字说明。由访客自行播放。 |
| `pitch` | 长度必须 `<= 90` 字符；`pitch` + `pitchEmphasis` 共同组成大号衬线主标语 |
| `highlights` | 1–6 条，每条必填 `lead`，可选 `tail` 与 `keys`（快捷键角标数组） |
| `icon` | 支持 `{"type": "image", "src": "/assets/<slug>/icon.png"}`（文件必须真实存在于 `content/assets/<slug>/icon.png`）或 `{"type": "builtin", "variant": "generic"}` |
| `preview` | 强烈建议新项目放真实截图：`{"type": "image", "src": "/assets/<slug>/preview.png", "alt": "...", "captionLeft": "...", "captionRight": "..."}`；暂无截图时可用 `{"type": "none"}` 自动渲染简洁规格卡片 |
| `privacy` | 必填 `summary` 与至少 1 条 `bullets`，直接用于生成 `/privacy/` |

---

## 四、图片资源规范

1. 存放路径：`content/assets/<slug>/`（如 `content/assets/pick/icon.png`、`content/assets/pick/preview.png`）。
2. 建议格式与尺寸：
   - **App 图标**：`512×512` PNG（不透明直角或圆角由前端统一裁剪为 `22.5%` Apple 圆角，体积建议 `< 150 KB`）。
   - **产品截图**：真实 Mac 窗口或 iPhone 截图（PNG/WebP/JPG，宽度建议 `1400px–2400px`，单张 `< 600 KB`，**禁止**放第三方官网盗图或带水印素材）。
3. 引用路径必须以 `/assets/<slug>/...` 开头（构建时会自动复制到 `public/assets/<slug>/...`）。

---

## 五、跨仓库同步

同一份清单用于首次接入和版本更新。无需在每个 App 工程维护官网副本或安装 CLI 依赖。在官网根目录执行：

```bash
# 默认只输出任务，不调用模型或写入文件
npm run --silent sync:app -- mood

# 明确指定 --codex 后启动一次新的本地 Codex 任务并复检
npm run sync:app -- mood --codex

# 其他工程可指定 Git 仓库根目录，支持绝对路径或相对官网的路径
npm run --silent sync:app -- my-tool --source ../my-tool-ios
```

- 默认查找同级目录 `../<slug>`，Mood 对应 `../lesstk_mood`。找不到 Git 仓库时查找 `~/TODO/lesstk/apps/<slug>`，例如 `npm run --silent sync:app -- tidy-sense`。`--source` 优先。已有产品保持原顺序，新产品建议使用当前最大 order 加一。
- `--codex` 需要已登录并支持 `--no-daemon` 的 Codex CLI。它在官网工作区运行，启用网页查询，不会复用已有聊天。每次只更新一个产品，避免并发重建同一份 public。
- 核对 App Store 公开详情页的 ID、可下载版本和更新记录。以正式版为准，逐项核对免费与付费边界、隐私和素材。若本地新版本仍在审核，保留已上架版本与下载链接。商店状态不明时不要猜测。
- 检查商店现有支持和隐私链接是否仍指向其他站点。更新此仓库不会改变 App Store Connect 字段或其他域名的内容。
- `npm run check` 同时用于本地和 CI。它检查清单、静态构建、下载和 Beta 入口、图片、FAQ、隐私与支持锚点、目录和站点地图。它无法验证外部链接的实时可用性或判断文案真实性。

## 六、标准校验与发布命令

在官网仓库根目录执行。

```bash
# 1. 校验 JSON 规范 + 完整性检查 + 重新构建 public/
npm run check

# 2. 本地启动 HTTP 预览（访问 http://localhost:8080 与 /apps/<slug>/）
npm run dev

# 3. 确认仅修改了目标 App 相关文件后提交并推送（推送后 GitHub Actions 自动部署到 Cloudflare Pages）
git status
# 以 Mood 为例，有其他本地改动时按文件选择构建产物
git add -- content/apps/mood.json content/assets/mood/ public/
git diff --cached --stat
git commit -m "feat(apps): sync Mood with lesstk.app"
git push
```

接入时填写 `discovery` 中的品类标题、核心功能、应用类别、定价方式和隐私说明，并补齐各语言译文。上架时同步检查首页 FAQ、上架数量、商店名称及定价。详见 [SEO 与产品资料](SEO.md)。

### App Store 地区与语言

已发布应用可通过 `storeRegions` 指定已核验的商店地区代码。用 Apple Lookup 按产品 ID 和 country 查询，核对开发者、产品名和 trackViewUrl。HTTP 200 也可能是 Today 首页。请勿以应用的界面语言推断上架地区。
启用地区选择器时，`appStoreUrl` 使用美国区的产品链接。核实国区可用后同时加入 `CN` 和 `appStoreUrlCN`。新增地区需要同步更新 `src/storefront.mjs` 和其余产品的核验结果。地区选择仅保存在当前标签页，国区下载沿用 cn 埋点，其他地区沿用 store。

### 官网多语言

英文使用原路径。简体中文、繁體中文、日语、韩语、西班牙语、法语和德语分别使用 `/zh-hans/`、`/zh-hant/`、`/ja/`、`/ko/`、`/es/`、`/fr/` 和 `/de/`。带语言前缀的链接优先显示对应版本。无前缀页面先读取手动选择，再匹配浏览器语言，最后回退到英文。访问 `/?lang=en` 可选定英文。App Store 地区独立选择。

新增或修改英文内容时，同步更新 `content/locales/*.json` 的对应英文键和译文。数量变化时也要更新首页的应用数量文案。运行 `npm run check` 生成并验证各语言页面。缺少译文会导致构建失败。新加入的运行时文本需在 `scripts/messages.mjs` 和相应页面脚本中接入。提交时一并包含生成的 `public/` 文件。
