# lesstk.app 跨项目集成提示词模板（ADD_APP_PROMPT.md）

当你在其他 App 仓库（例如照片选片、视频压缩、PDF 工具、或任意新工具仓库）中开发完成或迭代新版本时，可以直接复制下方对应提示词发给 AI Coding Agent，让它把当前项目真实、规范地接入到 `lesstk.app` 官网。

## 从官网仓库生成提示词或启动 Codex

在官网根目录运行。第一条只输出提示词，适合已有的 Mood 对话。第二条新开一次本机 Codex CLI 任务，使用官网作为工作目录，产品仓库只读。二选一即可。

```bash
npm run --silent sync:app -- mood
npm run sync:app -- mood --codex
```

在 Mood 仓库的 agent 中也可以直接说：

> 在官网仓库 `/Users/xiaolian/git/lesstk-app` 执行 `npm run --silent sync:app -- mood`，阅读并执行输出的同步任务。只读取当前 Mood 工程。核实正式版本的免费功能、终身版权益、Apple 健康、iCloud 和备份范围。完成后给出检查结果及未同步的外部页面，不提交、不部署。

该对话需要有官网目录的写权限。若只允许写入产品仓库，直接在官网运行带 `--codex` 的命令。无需给两个仓库都开写权限。其他产品及路径配置见 [接入规范](INTEGRATION.md)。

---

## 模板一：将当前新项目首次接入 `lesstk.app`

> 在**目标 App 仓库**中打开对话，直接复制下面整段提示词发送（把 `order` 顺序或截图路径按需微调即可）：

```text
请帮我把当前项目的产品信息集成到 lesstk 品牌官网仓库（本地路径：/Users/xiaolian/git/lesstk-app）。

要求严格按以下流程执行：
1. 先阅读 `/Users/xiaolian/git/lesstk-app/docs/INTEGRATION.md` 和 `/Users/xiaolian/git/lesstk-app/content/apps/ai-server.json`，理解数据规范、文案审美（具体细节、克制、零虚构）和校验规则。
2. 仔细核对**当前项目仓库**的真实状态（README、源码模块、支持的 iOS/macOS 版本、本地化语言、StoreKit 定价配置、PrivacyInfo.xcprivacy 或权限声明，以及是否有真实可展示的 App 图标/截图）。
3. 严禁虚构任何未实现或未上架的信息：
   - 只有真正已上架 App Store 时才把 `status` 设为 `"released"` 并填 `appStoreUrl`；否则按真实进度填 `"concept"` / `"in_development"` / `"beta"` / `"in_review"`，且 `appStoreUrl` 保持 `""`。
   - 尚未验证的功能只写进 `roadmap`，不要写成已支持特性。
4. 在 `/Users/xiaolian/git/lesstk-app/` 中：
   - 仅新增或更新当前项目对应的 `content/apps/<slug>.json`（不要修改其他无关 App 的 JSON 文件）。
   - 如果当前仓库有真实、清晰且适合展示的图标或产品截图，请复制到 `content/assets/<slug>/` 并在 JSON 中以 `/assets/<slug>/...` 引用；如果没有，先用 `builtin` 或 `none`，并在最后提示我补截图。
   - 不要手动编辑 `public/` 里的 HTML。
5. 在 `/Users/xiaolian/git/lesstk-app/` 运行 `npm run check`（含清单、构建和页面检查），确保校验与静态构建全部通过，并检查生成的 `/apps/<slug>/index.html`、`/privacy/index.html` 和 `/support/index.html` 无断链或残留占位符。
6. 最后向我汇报：新增/修改了哪些文件、该 App 在 `lesstk.app` 上的路由地址，以及接下来只需执行哪条 `git commit && git push` 命令即可上线。
```

---

## 模板二：当前项目发新版本 / 上架成功 / 新增核心模块后，同步更新 `lesstk.app`

> 例如：`AI Server` 审核通过拿到 App Store 链接了，或者你给它做好了 `v1.2 MySQL / Redis 运维看板` 并完成测试，在 `ai-server` 仓库里把下面整段发给 Agent：

```text
当前项目刚完成了重要更新（例如：已正式上架 App Store，App Store 链接是 https://apps.apple.com/... / 或已完成 MySQL 与 Redis 运维看板模块并验证通过）。

请帮我把这次真实进展同步更新到 `/Users/xiaolian/git/lesstk-app/`：
1. 先阅读 `/Users/xiaolian/git/lesstk-app/docs/INTEGRATION.md` 和对应的 `content/apps/<slug>.json`。
2. 对照当前项目仓库的真实代码、测试与发布状态（如 `TODO.md`、`README.md`、`.storekit`、真实截图），仅更新该 App 的 `content/apps/<slug>.json`（以及如有新截图，更新 `content/assets/<slug>/`）：
   - 如已正式上架，将 `status` 改为 `"released"`、`statusLabel` 改为 `"Available on the App Store"` 并填入真实 `appStoreUrl`。
   - 将已实测上线的新功能从 `roadmap` 移入 `highlights` / `sections`，文案保持简练、具体、诚实。
   - 如果同步更新了隐私处理或定价方案，一并更新 `privacy` 与 `pricing` 字段。
3. 在 `/Users/xiaolian/git/lesstk-app/` 运行 `npm run check`，确认校验与构建全部通过。
4. 告诉我具体改了哪些字段，并给出提交推送命令以便触发 Cloudflare Pages 自动部署。
```

---

## 模板三：将某个已有的概念占位 App（如 `pick` / `squeeze` / `paper`）升级为独立仓库的真实产品

> 提示词和模板一几乎一致，只需在开头多加一句：
> `当前项目对应的占位清单已存在于 /Users/xiaolian/git/lesstk-app/content/apps/<slug>.json，请基于当前仓库的真实实现替换占位文案和状态。`
