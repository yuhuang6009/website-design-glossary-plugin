# Create 实现规格（v2）

基线 `54bc9e1` 之后的重构。首版固定为「页头 → 首屏文案 → 首屏媒体 → 作品 → 近况 → 页脚」；v2 改为**四套强风格 + 可增删的区块库 + 空白骨架起点**，模板不再是填好文案的示例页。

## 1. 入口与用户流程

1. 从 `options.html` 的「Create 模板工作台」进入 `extension/create/index.html`。
2. 模板选择页展示四张个人主页模板卡：**纸面志（paper）**、**暖冬电影（warm）**、**编辑杂志（editorial）**、**潮痕索引（tide-index）**，每张用该风格的完整示例实时渲染缩略预览。阅读页继续占位，下一轮接入。
3. 点「开始编辑」进入工作台。首次进入是**空白骨架**：按该风格排好页头、首屏、作品等空白区块，字段为空，画布显示该主题下的占位结构、术语标签与主题画面；不填任何示例文案。
4. 编辑器三栏：左侧「页面结构」（当前区块列表，选中 / 上移 / 下移 / 删除）+「添加元素」（按结构、首屏、内容、媒体、联系分组的区块库）；中间画布；右侧区块面板（内容字段、布局、请 Agent 建议）。
5. 工具栏：模板切换、宽度（1440 / 768 / 390 / 自定义）、撤销 / 重做、「填入示例」、「重置空白」、预览、导出 HTML、导出草稿、导入草稿。窄窗口下左侧栏收为「元素与结构」抽屉。
6. 草稿按模板+风格分别存本机；切换页面重开可恢复。空白骨架、填入示例、重置空白、应用 Agent 建议都是可撤销操作。

## 2. 模板数据（v2）

`create/templates/personal-home.json`（构建时复制到 `extension/create/shared/`）：

| 字段 | 含义 |
| --- | --- |
| `id` / `version` / `label` / `summary` | 模板身份；v2 为 `version: 2` |
| `themes[]` | `id`、`label`、`labelEn`、`tagline`、`summary`、`swatch`、`assets`（该主题可用画面）、`skeleton`（空白骨架的区块实例 `{id, kind}`）、`layout`（骨架区块的初始比例/列数）、`sample`（`blockId → 字段值` 的完整示例） |
| `blocks{}` | 区块库，键是 `kind`。每个区块：`label`、`labelEn`、`group`、`hint`、`anchor`、`heading`（1 表示主标题块）、`fields`、`layout`（可选 split / grid / media 配置）、`blank`（空白初始值） |
| `defaultConfig` | `page`（内容最大宽 1120，左右留白 16/24）、`previewWidths`、`blockGroups` |

区块库（10 种）：`masthead`、`hero-split`、`hero-cover`、`work-grid`、`about`、`now`、`quote`、`links`、`image`、`footer`。

- 文本字段 `{type:"text", label, required, maxLength, agentEditable?, multiline?}`；列表 `{type:"list", label, blankItems, minItems?, maxItems?, itemFields}`，列表项有 `id`（`type:"id"`）与文本 / 链接 / 画面子字段；`href` 字段 `nullable: true`；`asset` 字段选项来自当前主题的 `assets`。
- 空白骨架在实例化时按 `blankItems` 生成空白列表项，并为 `asset` 填上主题默认画面。示例内容只存在 `themes[].sample`，由「填入示例」写入当前文档。
- 四套风格共用同一套区块语义与布局约束，视觉由 `extension/create/src/theme-css.js` 的四份主题 CSS、`src/art.js` 的 12 个 SVG 画面和 `create/assets/fonts/` 的本地字体（OFL，构建时转 data URI）实现。字体随导出 HTML 内嵌，可离线打开。

## 3. 文档与校验

```json
{
  "schemaVersion": "create/2",
  "documentId": "doc-...",
  "templateId": "personal-home",
  "templateVersion": 2,
  "themeId": "paper",
  "revision": 0,
  "blocks": [{ "id": "hero", "kind": "hero-split", "fields": {} }],
  "layout": { "hero": { "ratio": 0.56 }, "work": { "columns": 3 } }
}
```

- 文档的 `blocks` 是**有序数组**，每个区块 `{ id, kind, fields }`；`id` 唯一且作为导出锚点。区块增删、排序由工作台管理；`hero-split` / `hero-cover` 是 `heading: 1`，完整页面要求恰好一个主标题块。
- `layout` 以区块 `id` 为键：分栏区块 `{ ratio }`，网格区块 `{ columns }`，图片区块 `{ aspect, spacing }`，仅这些区块允许出现。分栏约束：可分配宽 `W = min(视口 − 2×留白, 1120) − 32`，比例 `0.46–0.64`，左列 `≥320px`，右列 `≥240px`，`<768px` 堆叠。作品网格：`<768` 1 列、`768–1023` 2 列、`≥1024` 按 `columns`（2/3）。图片画幅 `aspect` 取 `wide` / `landscape` / `square` / `portrait`，上下留白 `spacing` 取 `compact` / `normal` / `airy`；旧草稿缺少图片布局时按默认值（`wide` / `normal`）补齐。
- 链接目标接受：本页已存在区块的 `#id`、无凭据的 `https://` URL、`mailto:`，或**直接填邮箱地址**（例如 `hello@example.com`）。直接填邮箱在渲染与导出时自动生成 `mailto:` 链接。`http://`、`javascript:`、带用户名密码的 URL 和无效邮箱均拒绝。
- 草稿存储键 `dtlCreateDocsV2`，按 `templateId:themeId` 保存。结构校验允许必填字段为空、列表为空（用于空白骨架与编辑中草稿）；预览 / 导出前另做完整度校验（必填文本、列表最少条目、链接有效、恰好一个主标题块）。旧 `dtlCreateDraftsV1` 不迁移。
- 单写者锁继续使用 BroadcastChannel；第二个 Create 页显示遮罩，关闭原页后可重试。

## 4. 带着当前区块问 Agent

实时桥不在本轮范围；继续使用手动复制请求 / 粘贴答案。

1. 面板在发请求前明确列出「这个区块的 Agent 可改项」：可改写文字字段（`type:"text"` 且 `agentEditable:true`），图片区块另加「画幅 / 上下留白」两项布局字段；并提示其它内容请在右侧面板或画布调整。「附上此区块已填内容」默认关闭，打开后逐项勾选；`currentText` 可包含空字符串（空白区块），但仅限本次 `fields`。
2. 请求 `create-request/2`：`schemaVersion`、`id`、`documentId`、`templateId`、`templateVersion`、`themeId`、`blockId`、`blockKind`、`baseRevision`、`widthPx`、`layout`（`null`、`{ type:"split"|"grid", columns }`，或图片区块 `{ type:"media", aspect, spacing }`）、`question`、`fields`、可选 `currentText`。
3. 答复 `create-answer/2`：回显 `requestId`、`documentId`、`blockId`、`baseRevision`，带 `summary` 和 `ops`。`ops` 接受 `{ op:"replaceField", field, value }`（目标须在请求 `fields` 内且不重复；必填文本拒绝纯空白，可选文本允许空字符串，长度取模板定义）与图片区块的 `{ op:"setLayout", field:"aspect"|"spacing", value }`（值取模板 `blocks.image.layout` 选项，同一布局字段至多一次）。`ops` 为空时预览显示「仅有建议，无可应用的改动」，不提供应用。
4. 导入时与点击「应用」前都按当前文档/选区/`revision` 再校验；预览在内存副本上渲染，直接导出仍用已提交文档。应用后一次撤销；换区块、改内容、改宽度、撤销/重做、重新生成请求都会使旧请求/建议失效。

请求样例（纸面志 · 首屏）：

```json
{
  "schemaVersion": "create-request/2",
  "id": "create-54a5",
  "documentId": "doc-weekend-01",
  "templateId": "personal-home",
  "templateVersion": 2,
  "themeId": "paper",
  "blockId": "hero",
  "blockKind": "hero-split",
  "baseRevision": 3,
  "widthPx": 768,
  "layout": { "type": "split", "columns": 2 },
  "question": "让第一次来的访客更快明白可以去哪里看作品。",
  "fields": ["note", "title", "summary", "primaryLabel", "caption"],
  "currentText": {
    "summary": "我是一名独立网站创作者，喜欢在散步时记下走过的路线和街角的声音。",
    "primaryLabel": "查看作品"
  }
}
```

```json
{
  "schemaVersion": "create-answer/2",
  "requestId": "create-54a5",
  "documentId": "doc-weekend-01",
  "blockId": "hero",
  "baseRevision": 3,
  "summary": "把主行动具体成作品合集，保留原来的跳转目标。",
  "ops": [
    { "op": "replaceField", "field": "primaryLabel", "value": "浏览路线与声音作品" }
  ]
}
```

## 5. 预览与导出

- 预览与导出使用同一文档和 `renderDocumentHtml(doc, template, {mode:'export'})`：不包含 `<script>`、编辑选框、占位符或未应用建议；保留语义标题、锚点、键盘可聚焦链接与响应式布局；外链带 `target="_blank" rel="noreferrer"`。
- 导出 HTML 内嵌当前主题字体（base64 woff2）和 CSS，可离线打开；图片为内联 SVG（`aria-label` 取 alt，空 alt 视为装饰并对辅助技术隐藏）。
- 导出草稿下载 `create/2` JSON；导入时校验 schema、主题、区块、字段、链接、布局，再确认替换该风格草稿并生成新 `documentId`。

## 6. 四套风格

| 主题 | 世界 | 参考 |
| --- | --- | --- |
| `paper` 纸面志 | 1-bit 墨纸、硬边框与硬偏移阴影、抖动纹理、像素 SVG 插画、等宽 / 像素字体、反白栏目条 | `anno-paper` |
| `warm` 暖冬电影 | 深色夜幕、琥珀灯光与冷雾蓝、Instrument Serif 大标题、玻璃胶囊导航与按钮、满屏 SVG 夜景与慢速光晕 | `warm-even-in-winter`（离线 CSS/SVG 重现，不依赖视频） |
| `editorial` 编辑杂志 | 冷调纸白 + 墨黑 + 群青、Bodoni Moda 高对比衬线标题、宋体正文、发丝线网格、双色半调插画 | 用户指定的编辑杂志方向 |
| `tide-index` 潮痕索引 | 盐绿底 + 墨绿字 + 潮标黄、系统无衬线标题与等宽编号、编号作品索引、独立图版与 `:target` 潮位签 | Codex [第四套主题提案](第四套主题提案.md)（Photo Well / Book Archive 手法借鉴，原创海岸档案） |

## 7. 验收与测试

- `node --test create/tests/validate.test.mjs`：模板 v2 数据、样例往返、请求 / 答复边界。
- `node tests/create.test.cjs`：共享文件同步、四主题文档、邮箱与链接、布局指标、完整度、渲染安全、全部区块 × 四主题渲染、潮痕索引 `:target` 记忆点。
- 真实 Edge E2E（临时目录脚本，未提交）：四模板打开、空白骨架、侧栏添加 / 删除 / 排序、字段编辑与撤销重做、邮箱自动 `mailto:`、本页锚点选择、分栏拖拽与键盘（768 边界 320/440、1440 几何）、作品列数、宽度切换、预览（含页内锚点与 `:target` 潮位签）、导出 HTML（无脚本、含 mailto）、草稿导出 / 导入、持久化、单写者锁、Agent request/answer v2 完整闭环。
- 继续跑既有 `tests/rules.test.cjs`、`tests/bridge.test.cjs`、`tests/userstore.test.cjs`、`agent-workflow/verify.mjs`、`bridge/tests/bridge.test.mjs`。

阅读页下一轮接入；Imitate 暂缓。
