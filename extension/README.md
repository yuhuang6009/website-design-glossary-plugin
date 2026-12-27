# 术语透镜 · Design Term Lens（MV3 扩展 v0.1.0）

Live 模式的浏览器扩展：在真实网页上指到元素 → 显示中英文术语与证据 → 固定后看词条卡 / 切父级 → 生成给 Agent 的描述或脱敏请求；`?` 时可复制给 Agent，再把手动粘贴回来的答案 JSON 采用为新词条。

## 安装（Edge / Chrome，加载已解压的扩展程序）

1. 打开 `edge://extensions`（Chrome：`chrome://extensions`），打开右上角「开发人员模式」。
2. 点「加载解压缩的扩展」，选择本目录 `extension/`。
3. 打开要观察的网页（如 https://yuhuang6009.github.io/warm-even-in-winter/ ），点击工具栏里的扩展图标进入点选模式。
4. 鼠标移动看轮廓与标签；点击固定并打开右侧面板；`↑ 父级 / ↓ 子级` 或 `ArrowUp / ArrowDown` 切换层级；`Esc` 或面板 `✕` 退出。
5. 需要看效果验证时刷新页面、重新点扩展图标即可（改代码后在扩展页点「重新加载」）。

只申请 `activeTab` + `scripting` + `storage`：不点扩展图标不会在任何页面运行；页面数据默认不导出（导出前有脱敏与预览，可勾选是否带选中文字 / 标题）。

## 功能

- 悬停轮廓 + 彩色标签：已确认（青色） / 用途待确认（琥珀色，带 `?`）。
- 点选固定面板：词条中文 / English、项目词/通用词徽标、定义、为什么这么叫、别名、容易混淆、一句话跟 Agent 说、来源链接；元素语义与设计用途分开显示。
- 层级切换：选中元素 → 父级 → …（最多 5 层），深度显示在底部。
- 退出恢复：移除所有监听与 Shadow DOM 浮层，恢复 cursor，原页面交互不变；`hashchange` 时重新解析站点 / 路由并重算规则。
- 给 Agent：
  - 「复制给 Agent 的描述」（已识别词条时，用 `describeForAgent`）。
  - `?` / 任意元素：「复制给 Agent（Markdown）」/「复制 JSON」：先导出**脱敏快照**（白名单）；默认不含标题、路径、链接原文、id、选中文字、查询串；可勾选包含选中文字 / 页面标题；带预览。
- 采纳：粘贴 Agent 答案 JSON → 校验 `schemaVersion` / `requestId` / 词条结构（`status: proposed`）→ 采用后写 `chrome.storage.local`（`user-confirmed`）并记本地锚点绑定 → 再次指到同元素命中本地词条。

## 本地词条（v0.1 · 来自 `terms/terms.json`）

`terms/terms.json` 是维护入口（Codex 交付，30 条：22 通用 + 8 项目词）。扩展内使用生成的 `src/terms.data.js`：

```bash
node extension/scripts/build-terms.mjs   # terms/terms.json → extension/src/terms.data.js
```

注入顺序：`sites.js → terms.data.js → terms.js → evidence.js → rules.js → content.js`。用户确认的新词条存在 `chrome.storage.local`。

## 文件

```
extension/
  manifest.json          MV3 清单（activeTab + scripting + storage）
  background.js          点扩展图标：按需注入 6 个脚本并切换 picker
  scripts/build-terms.mjs  terms/terms.json → src/terms.data.js 生成脚本
  src/sites.js           SiteRegistry + hash 路由归一化（去掉 hash 查询段）
  src/terms.data.js      生成的 30 条 TermEntry（勿手改）
  src/terms.js           把 terms.data.js 装入 DTL.termById
  src/evidence.js        SelectionEvidence 提取、可见文本遍历、ExportedSelectionEvidence 脱敏、Markdown 请求（同 agent-workflow/format-request.mjs）
  src/rules.js           分层规则引擎（element-semantics / design-pattern）、本地绑定（含 pageKey）、答案校验
  src/content.js         点选、Shadow DOM 浮层、面板、复制 / 粘贴采纳
tests/rules.test.cjs     Node 单元测试（规则 / 脱敏 / Markdown / 校验 / 站点 / 绑定边界）
```

## 测试

```bash
node tests/rules.test.cjs
node --test agent-workflow/verify.mjs   # Codex 工作流 6 项
```

集成验收记录见仓库根 `05-Claude-集成验收.md`。

## v0.1 契约补记（已写回 `02-共享字段契约-v0.1.md`）

选中「容器」本身时规则需要目标自身的子元素统计，故 `SelectionEvidence.facts` 增加可选本地字段：
`directButtonCount / directLinkCount / directIconLinkCount / childNameHints`（仅本地规则用，`ExportedSelectionEvidence` 白名单不包含）。
