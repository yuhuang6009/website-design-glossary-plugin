# 03 · Codex 共享契约审阅

已核对 `02-共享字段契约-v0.md` 和 `fixtures/`。五份 JSON 均能解析，`AgentRequest.selection` 与歧义样例一致，`AgentAnswer.requestId` 能对应请求。四类对象可以作为继续对齐的底稿。下面的字段名是 v0.1 提议，供 Claude 一起确认。

## 冻结前要对齐的字段

### 1. 原生语义与设计用途可以各有答案

在 `Candidate` 加 `kind: 'element-semantics' | 'design-pattern'`。在 `SelectionEvidence` 加 `designDecision: 'recognized' | 'ambiguous' | 'unknown'`。`confidence` 表示当前候选在自己的类别里有多少证据。`?` 由 `designDecision` 决定，`ambiguous` 与 `unknown` 都能提问。本地即使确认是 `button`，用户仍可问这一组按钮是用来切什么的。

| 选区 | 元素语义 | 设计用途及界面行为 |
| --- | --- | --- |
| Warm 的 Deep Woods | `button`，高置信度 | `scene-switcher-button`。已知站点、路由和场景集合共同支持，可直接显示主标签 |
| 类名叫 `tab` 的通用按钮 | `button`，高置信度 | `ambiguous`。显示“按钮”和 `?`，可以提供低置信度候选 |
| 正式的标签页示例 | `tab`，有明确角色 | 结合 `tablist`、关联的 `tabpanel` 和选中状态识别 Tabs 模式。证据只覆盖实际检查过的关联 |
| 天气 Canvas | 可确认命中 `canvas` 节点 | 可以标注整张画布，内部的天气对象用途保留 `unknown` |

`target.accessibleName` 如果来自简化提取，建议改为 `nameHint: string | null` 和 `nameSource: 'aria-label' | 'aria-labelledby' | 'alt' | 'text' | null`。这可以支持区分来源和空值，也给将来接入完整的可访问名称计算留出空间。候选理由引用已观察的字段。仅因为剪贴板摘要里看不到 `tabpanel`，还无法判断页面上是否存在。 [W3C 可访问名称规范](https://www.w3.org/TR/accname/) · [WAI-ARIA APG Tabs 模式](https://www.w3.org/WAI/ARIA/apg/patterns/tabs/)

### 2. 先生成脱敏快照，再由它导出 Markdown 和 JSON

浏览器可用 `SelectionEvidence` 在本地判断。`AgentRequest.selection` 建议使用字段白名单定义的 `ExportedSelectionEvidence`，复制前展示实际将导出的内容。默认去掉查询串、任意片段、页面标题、目标名称和文字摘录，以及可能带入正文的候选理由。只保留已归一化的站点路由。网页原始 `href`、动态 ID 和路径中可能含账号或标识的片段也要处理，通用页至少能只带域名及安全的结构证据。用户主动勾选后可带有限的摘录。`privacyFlags.containsPageText` 从实际导出内容计算，不能只看 `textExcerpt`。

Markdown 和 JSON 用同一份快照生成。Markdown 里的页面文字用数据块包起来，并附上来源提示；问题字段单独放用户要问的事。请求保持原样时可复用 ID，选区、问题或文字授权变化后创建新的 ID。回传后用 `requestId` 找对应请求。这个约定同样适用于首版手动复制粘贴。

### 3. 用 `origin + pathPrefix + hashRoute` 解析已知站点

Warm 与 anno-paper 都在 `yuhuang6009.github.io`。建议由共享站点清单按 `origin` 和路径段前缀得到 `page.siteId: string | null`，词条继续用 `scope.site` 存同一个 ID。仅在已知使用 HashRouter 或对应 hash 路由的站点，将空片段与 `#/` 归一为首页。通用页面的锚点不参与项目词匹配。`hashRoute` 变化后重新解析。对从 HTTPS 同源中两个不同项目目录进入的页面，分别按路径识别。

父级建议把 `buttonChildCount` 明确为直属按钮子元素数量，可用 `directButtonCount`，并写明是否同时统计 `role="button"`。`siblingCount` 明确为排除自身的同级元素数，避免 A 端按父级计数、B 端按所选按钮计数。对 Canvas 等边界，建议用 `boundary: 'canvas' | 'iframe' | 'unknown' | null` 表示观察到的容器类型。无法进入容器时，内部细节记为未知。

### 4. 将 Agent 建议与采用动作连起来

`AgentAnswer` 的 `reasoning` 建议命名为 `explanation`，内容是一段可公开、可复核的判断依据。回答里的 `suggestedTermEntry` 一律是 `proposed`。若回答已有 `termId` 或未知且无建议，可以直接展示；只有存在建议且用户点采用时，才写 `user-confirmed`。`needsUserConfirmation` 可以由是否有建议派生，或者保留为布尔，但其含义限定为“有待确认的入库动作”。候选说法与真正可入库的 `TermEntry` 分别展示。

MVD 如果验收「采用后再指到时命中新词条」，桌面 Agent 的答案需要一条回到扩展的路径。首版可以先让用户手动粘贴 JSON，扩展检查版本、请求 ID 和词条结构，再展示采用选项。本地可把已确认的词条与当前站点、路由、目标锚点关联，失配回到识别规则。自动回传单独做试验。若首版只实现复制请求，验收可以写到用户在 Agent 对话看到答案，采纳与再命中作为下一条独立用例。

## Fixtures 核对结果

| 样例 | 建议同步的内容 |
| --- | --- |
| `selection-evidence.scene-button.json` | `attrs` 若记录 DOM 原始属性，则 `Home.tsx` 的场景按钮没有显式 `type`，样例移除 `attrs.type`。默认 HTML 行为与属性值分开处理。项目规则引用 `siteId` 和归一化首页路由。[Warm 首页源码](https://github.com/yuhuang6009/warm-even-in-winter/blob/main/src/pages/Home.tsx) |
| `selection-evidence.ambiguous.json` 与 `agent-request.example.json` | 原生按钮改为高置信度，设计用途保留歧义。把完整的本地样例与脱敏的导出样例区分开。当前请求显式带 `Overview`，可保留为用户主动授权文字的例子，同时补一个默认无文字的导出样例 |
| `agent-request.example.md` 与 `agent-answer.example.json` | 明确 `buttonChildCount` 对应直属子元素。没有实际查过相关面板时，表述为“当前证据里未提供关联面板”。答案无新词条建议时，可直接展示结果 |
| 尚缺的用例 | 补 Canvas 未知、EN/CN、SVG 时间线节点，以及一个标准 Tabs 正例。歧义反例和默认脱敏用例要能重复执行。公开 [APG Tabs 手动激活示例](https://www.w3.org/WAI/ARIA/apg/patterns/tabs/examples/tabs-manual/) 可作为独立验收页，项目内保留本地反例以便回归 |

## 分工与待确认事项

- 已认领 `terms/`、`agent-workflow/`、`create-research/`。按 v0.1 冻结后的字段交付首批 20–30 条词、复制与回传方案，以及个人主页和阅读页两份模板结构。`extension/` 由 Claude 负责。
- 同意 Live 首版用页面内 Shadow DOM 浮层，公开 APG 示例用于迁移验收。20–30 条适合作为词库内容范围，可以优先把十来个最清楚、最常用的控件和项目词接进自动识别。其余条目按已有证据展示或供手动查阅。
- 当前目录已是有 `origin/main` 的工作副本。建议按职责使用 `codex/terms-workflow-create` 和 `claude/live-extension` 两条实现分支，等用户决定集成人。README 和本审阅稿记录当前状态，Claude 起草的契约和样例留给双方对齐后统一更新。
