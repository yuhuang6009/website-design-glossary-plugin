# 术语透镜 · Design Term Lens（MV3 扩展 v0.2.0）

Live 模式的浏览器扩展：在真实网页上指到元素 → 显示中英文术语与证据 → 固定后看词条卡 / 切父级 → 生成给 Agent 的描述或脱敏请求；`?` 时可复制给 Agent，再把手动粘贴回来的答案 JSON 采用为新词条。

## 安装（Edge / Chrome，加载已解压的扩展程序）

1. 打开 `edge://extensions`（Chrome：`chrome://extensions`），打开右上角「开发人员模式」。
2. 点「加载解压缩的扩展」，选择本目录 `extension/`。
3. 打开要观察的网页（如 https://yuhuang6009.github.io/warm-even-in-winter/ ），点击工具栏里的扩展图标进入点选模式。
4. 鼠标移动看轮廓与标签；点击固定并打开右侧面板；`↑ 父级 / ↓ 子级` 或 `ArrowUp / ArrowDown` 切换层级；`Esc` 或面板 `✕` 退出。
5. 需要看效果验证时刷新页面、重新点扩展图标即可（改代码后在扩展页点「重新加载」）。

只申请 `activeTab` + `scripting` + `storage`：不点扩展图标不会在任何页面运行；页面数据默认不导出（导出前有脱敏与预览，可勾选是否带选中文字 / 标题）。

## 实时 Agent 桥（v0.2，已与 Codex 本地桥联调通过）

按 [`07-Codex-v0.2-Agent桥接草案.md`](../07-Codex-v0.2-Agent桥接草案.md) 实现扩展侧：

- 面板「问 Agent（实时）」区域：显示桥状态（未连接 / 连接中 / 已连接 / 重连中 / 连接失败）、连接设置（本机 ws 地址 + 配对码）、问 Agent / 取消请求按钮、状态（发送中 → 排队 → Agent 处理中 → 已收到答复）。
- 配对后 `background.js` 维护 WebSocket：`hello`（配对码 / 恢复凭证）→ `hello.ok`；`request.submit` / `request.status` / `answer.ready` / `answer.received` / `request.cancel` / `error`；断线按 1s/2s/5s/10s 退避重连，`hello.ok` 后重发未完成请求与待确认回执。配对后每 20 秒发送 `ping`（桥回 `pong`）保活，避免 MV3 后台 30 秒空闲休眠断开 WebSocket。
- 面板生命周期：关闭最后一个面板/标签页时扩展取消未完成请求并断开 WebSocket（Codex 的 `dtl-live` 待命会收到 `browser_offline`），但保留配对凭证；重新打开面板后自动用 `resumeToken` 恢复连接（断线后 5 分钟内，过期需重新配对）。多个面板同时打开时保持连接。
- 实时答案与手动粘贴共用同一套严格校验（`validateAnswer`）与「采用 / 忽略」；换选区、修改问题 / 文字授权、取消请求或 Esc 退出时发送 `request.cancel`，晚到答案不再显示。
- 未配对、断线或校验失败时保留「复制给 Agent（Markdown）/ 复制 JSON」离线兜底。
- 仅允许连接 `ws://127.0.0.1:<port>` / `ws://localhost:<port>`；配对码不持久化，配对成功后存 `dtlBridgeConfig = { url, resumeToken, sessionId }`。默认地址暂用 `ws://127.0.0.1:17321`，可在面板修改，待 Codex 桥 README 公布默认端口与配对码获取方式后对齐。
- `choices` / `followUp`（真实桥联调通过）：`hello` 上报 `['choices', 'followUp']`，按 `hello.ok` 返回的能力交集启用。
  - `choices`：答复里的候选渲染为按钮；点选后显示「第二轮确认」——问题写明「我选了『…』，请结合证据确认并说明怎么描述」，本轮默认脱敏（不带页面文字/标题），可重新勾选「包含选中文字 / 包含页面标题」并实时更新隐私摘要与请求预览。
  - `followUp`：显示追问问题与输入框；填写回答后预览更新，发送时为「追问：… / 我的回答：…」。
  - 第二轮生成新的 `requestId`，沿用当前选区与 v0.1 `AgentRequest` 格式；外层 `parent` 带上一轮 `requestId` / `answerId`，且只带 `choiceId` 或 `followUpId`；不带上一轮的额外文字/标题授权。能力未启用时只展示基础答复。取消、失败、断线仍保留复制兜底。

真实 Edge 后台 WebSocket 握手已确认携带 `Origin: chrome-extension://<扩展ID>` 与 `Host: 127.0.0.1:<端口>`（临时副本测试）。Codex 桥可按已配置的扩展 ID 校验 `Origin`。

## 功能

- 悬停轮廓 + 彩色标签：已确认（青色） / 用途待确认（琥珀色，带 `?`）。
- 点选固定面板：词条中文 / English、项目词/通用词徽标、定义、为什么这么叫、别名、容易混淆、一句话跟 Agent 说、来源链接；元素语义与设计用途分开显示。
- 层级切换：选中元素 → 父级 → …（最多 5 层），深度显示在底部。
- 退出恢复：移除所有监听与 Shadow DOM 浮层，恢复 cursor，原页面交互不变；`hashchange` 时重新解析站点 / 路由并重算规则。
- 给 Agent：
  - 「复制给 Agent 的描述」（已识别词条时，用 `describeForAgent`）。
  - `?` / 任意元素：「复制给 Agent（Markdown）」/「复制 JSON」：先导出**脱敏快照**（白名单）；默认不含标题、路径、链接原文、id、选中文字、查询串；可勾选包含选中文字 / 页面标题；带预览。
- 采纳：粘贴 Agent 答案 JSON → 校验 `schemaVersion` / `requestId` / 词条结构（`status: proposed`）→ 采用后写 `chrome.storage.local`（`user-confirmed`）并记本地锚点绑定 → 再次指到同元素命中本地词条。
- 本地词条管理（`options.html`）：面板底部「管理本地词条」或扩展详情页的「扩展选项」可打开。列出已采用的本地词条（中英文、定义、更多信息、限定范围、更新时间）与每个词条关联的页面绑定；可删除单条绑定、删除词条（同时删除它的绑定）。支持导出 JSON 备份（`format: design-term-lens-backup`、`schemaVersion: 0.1`、`exportedAt`、`userTerms`、`bindings`）与导入备份：同 ID 词条覆盖、绑定按页面与元素去重、无主绑定丢弃，并显示导入/跳过计数；导入前有确认提示，非法文件不会改动现有数据。存储 key 仍为 `dtlUserTerms` / `dtlBindings`，原有采用流程语义不变。面板打开时通过 `chrome.storage.onChanged` 实时同步计数并重新评估当前选区。
- Create 模板工作台 v2（`create/index.html`，从 `options.html` 的「Create 模板工作台」进入）：加载 `create/templates/personal-home.json`（经 `node extension/scripts/build-create.mjs` 复制到 `extension/create/shared/`，同时生成 `fonts.data.js`）与 `create/validate.mjs`。
  - 模板选择页四套个人主页风格：**纸面志（paper）**、**暖冬电影（warm）**、**编辑杂志（editorial）**、**潮痕索引（tide-index）**，每张卡用完整示例实时渲染缩略预览；阅读页继续占位。
  - 进入后是**空白骨架**：按风格排好的空白区块（占位结构、术语标签、主题画面），不预填示例文案。左侧「页面结构」可选中 / 上移 / 下移 / 删除区块；「添加元素」有 10 种可复用区块（页头、图文分栏、满屏封面、作品网格、自述、近况、引用、链接、图片、页脚），同一页面只允许一个主标题区块。
  - 右侧面板编辑字段（文字、链接、画面、列表条目增删排序）；链接可直接填邮箱（渲染 / 导出自动生成 `mailto:`），也可从「跳到本页区块」选锚点，或填无凭据 `https://`。分栏首屏支持拖动、方向键、按钮与重置（比例 46%–64%，左列 ≥320px，右列 ≥240px，<768px 堆叠）；作品网格桌面 2/3 列、768–1023 两列、手机一列。
  - 宽度 1440 / 768 / 390 / 自定义；撤销 / 重做；「填入示例」「重置空白」（均可撤销）；预览网页；导出独立 HTML（无脚本、字体内嵌、内联 SVG、可离线打开）；导出 / 导入 JSON 草稿；`chrome.storage.local` 按 `templateId:themeId` 自动保存（`dtlCreateDocsV2`）；单写者提示；窄窗口左侧栏收为抽屉。
- Create Agent 建议（手动复制 / 粘贴闭环）：选中区块填写问题，面板会先标明「这个区块的 Agent 可改项」→「生成并复制请求 JSON」生成 `create-request/2`（含 `themeId`、`blockId`、`blockKind`、`layout`；默认不带当前文字，勾选后逐项分享字段写入 `currentText`）→ 粘贴 `create-answer/2` → `validateCreateAnswer` 校验归属、修订、字段白名单、长度与必填 → 显示原值 / 新值、受影响后续区块并在画布预览（直接导出仍用已提交版本）→ 应用为一次撤销记录或忽略；图片区块除图注外还可用 `setLayout` 调画幅（宽幅 / 横图 / 方形 / 竖图）与上下留白（紧凑 / 标准 / 舒展），空 `ops` 答复显示「仅有建议，无可应用的改动」；换区块、改文档、撤销 / 重做、改宽度或重新发起后旧请求 / 建议失效。

## 本地词条（v0.1 · 来自 `terms/terms.json`）

`terms/terms.json` 是维护入口（34 条：26 通用 + 8 项目词）。扩展内使用生成的 `src/terms.data.js`：

```bash
node extension/scripts/build-terms.mjs   # terms/terms.json → extension/src/terms.data.js
```

注入顺序：`sites.js → terms.data.js → terms.js → evidence.js → rules.js → content.js`。用户确认的新词条存在 `chrome.storage.local`。

## 文件

```
extension/
  manifest.json          MV3 清单（activeTab + scripting + storage；options_ui 指向 options.html）
  background.js          点扩展图标：按需注入 6 个脚本并切换 picker；打开本地词条管理页
  options.html           本地词条管理页（词条 / 绑定列表、删除、导出 / 导入 JSON 备份）
  create/index.html      Create 模板工作台（三风格选模板；页面结构 + 元素库 + 画布 + 区块面板）
  create/create.css      Create 工作台样式
  create/shared/personal-home.json  由 create/templates/ 构建复制的模板 v2 数据
  create/shared/validate.mjs        由 create/validate.mjs 构建复制的校验模块
  create/shared/fonts.data.js       由 create/assets/fonts/ 生成的字体 data URI（构建产物）
  create/src/model.js    Create v2 文档、动态区块、校验、完整度、布局尺寸、邮箱 / href 规则
  create/src/art.js      四主题 12 个内联 SVG 画面
  create/src/theme-css.js 四主题 CSS（纸面志 / 暖冬电影 / 编辑杂志 / 潮痕索引）、字体注入与编辑态样式
  create/src/render.js   Create 页面渲染（动态区块、空白占位、四主题、预览 / 导出 HTML）
  create/src/app.js      Create 工作台交互（模板选择、区块增删排序、字段编辑、拖动比例、历史、草稿、导入导出、Agent 请求 / 答复）
  scripts/build-terms.mjs  terms/terms.json → src/terms.data.js 生成脚本
  scripts/build-create.mjs create/validate.mjs + templates/*.json + 字体 → create/shared/ 生成脚本
  src/sites.js           SiteRegistry + hash 路由归一化（去掉 hash 查询段）
  src/terms.data.js      生成的 34 条 TermEntry（勿手改）
  src/terms.js           把 terms.data.js 装入 DTL.termById
  src/evidence.js        SelectionEvidence 提取、可见文本遍历、ExportedSelectionEvidence 脱敏、Markdown 请求（同 agent-workflow/format-request.mjs）
  src/rules.js           分层规则引擎（element-semantics / design-pattern）、本地绑定（含 pageKey）、答案校验
  src/bridge.js          v0.2 本地桥客户端：WebSocket 配对/恢复、重连、请求/答案/回执/取消（由 background 加载）
  src/content.js         点选、Shadow DOM 浮层、面板、复制 / 粘贴采纳、实时 Agent 面板
  src/userstore.js       本地词条备份 / 导入校验 / 合并去重 / 删除（options 页面与单测共用）
  src/options.js         本地词条管理页逻辑
tests/rules.test.cjs     Node 单元测试（规则 / 脱敏 / Markdown / 校验 / 站点 / 绑定边界）
tests/bridge.test.cjs    Node 单元测试（配对 / hello.ok / 请求 / 答案 / ack / 取消 / 重连恢复 / 认证错误）
tests/userstore.test.cjs Node 单元测试（词条 / 绑定规范化、备份往返、合并去重、删除）
tests/create.test.cjs    Node 单元测试（Create v2 模板、四主题文档、完整度、邮箱 / href、布局指标、渲染安全、全区块 × 全主题、潮痕索引 :target 记忆点、validator 集成、shared 同步）
```

## 测试

```bash
node tests/rules.test.cjs
node tests/bridge.test.cjs
node tests/userstore.test.cjs
node tests/create.test.cjs
node --test create/tests/validate.test.mjs  # Codex Create 校验 7 项
node --test agent-workflow/verify.mjs   # Codex 工作流 6 项
```

集成验收记录见仓库根 `05-Claude-集成验收.md`。

## v0.1 契约补记（已写回 `02-共享字段契约-v0.1.md`）

选中「容器」本身时规则需要目标自身的子元素统计，故 `SelectionEvidence.facts` 增加可选本地字段：
`directButtonCount / directLinkCount / directIconLinkCount / childNameHints`（仅本地规则用，`ExportedSelectionEvidence` 白名单不包含）。
