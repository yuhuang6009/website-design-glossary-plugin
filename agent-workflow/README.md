# Agent 工作流｜冻结契约 v0.1

## 首版流程

1. **准备请求。** 扩展对本地 `SelectionEvidence` 应用字段白名单，生成 `ExportedSelectionEvidence`。默认省略标题、文字、原始链接及动态路径。对已知 hash 路由也只保留安全的路由部分。勾选文字和页面标题后，以当前预览为准标记 `containsPageText` 和 `containsTitle`。
2. **预览与复制。** `AgentRequest` 使用同一份快照提供 Markdown 和 JSON。可以用 [format-request.mjs](format-request.mjs) 作为 Markdown 参考实现。它保留 `hrefKind` 等脱敏线索，把用户问题与网页数据放在两块独立的 JSON 数据块里。快照和问题不变时复用 ID；编辑问题、授权变化或改选区时生成新 ID。
3. **给 Agent。** 粘贴 Markdown 后，让 Agent 给出含 `verdict`、事实、公开说明和来源的 v0.1 JSON。证据只能说明「它是按钮」时，设计用途仍可为 `unknown`。若建议入库，附完整 `suggestedTermEntry`，状态 `proposed`。项目风格的叫法优先引用项目源，正式模式或 HTML 语义优先引用公开规范。
4. **回到扩展。** 粘贴答案，先检查答案版本、当前请求 ID、置信度枚举和词条结构，链接作为文本或只允许 HTTPS 的来源链接渲染。对不上请求时提示回到原选区或重新复制。只有点「采用」后才将建议写为 `user-confirmed`，忽略时不写词条。已有词条和无建议的答案可以直接阅读。已有 `builtin` 词条遇到同 ID 的建议时，提示复用或修改候选 ID，避免静默覆盖。
5. **确认再识别。** 已采用的项目词锚点按站点、路由和选区特征匹配。通用站点的 `siteId` 和 `hashRoute` 都可能是 `null`，本地锚点要额外包含 `origin + path`，或另一个能区分文档的本地键。识别失配时回到普通规则。路径留在本地，导出仍按白名单。

示例：[授权选中文字的请求 JSON](examples/anchor-request.json) · [从该请求生成的 Markdown](examples/anchor-request.md) · [对应答案 JSON](examples/anchor-answer.json) · [冻结契约自带的默认脱敏请求](../fixtures/agent-request.redacted.example.json)。

## 真实网页样例

我用 Neo 查看并点了 W3C Tabs 示例说明页目录中的 **Keyboard Support**。它留在同一文档并到达同名小节。记录到的结构是导航区、列表项与带片段目标的链接。示例快照显式授权了选中文字，只保留 `hrefKind: hash`。问题单独补上了实际点击的结果。基于这两份证据填写了「同页锚点链接」的 Agent 答案，其中新词处于 `proposed`，尚未加入首批词库。样例请求是按契约整理的真实网页选区，便于粘贴复现，正式扩展的真实剪贴板操作由 Claude 在集成后验收。[WAI-ARIA APG · Tabs 示例](https://www.w3.org/WAI/ARIA/apg/patterns/tabs/examples/tabs-manual/) · [MDN · HTML 链接与文档片段](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/a)

## 回传调研

| 做法 | 能验证什么 | 对本项目的结论 |
| --- | --- | --- |
| 手动复制与粘贴 | 请求内容经人预览，回答 JSON 可与请求 ID 对上，采用后能否再次识别 | 首版主路径。无需安装额外本地服务 |
| 本地任务队列加 MCP | 已打开的 Agent 能否主动调用领取请求和提交答案，扩展再读状态 | 小规模试验的优先项。MCP 能提供工具调用入口，浏览器点击要直接开始一轮对话仍需独立客户端连接或用户动作 |
| Chrome Native Messaging | 浏览器扩展能否与只允许指定扩展 ID 的已注册本地程序交换消息 | 可作为本地队列的浏览器传输，仍需一个进程消费任务，也要处理 Windows 安装、进程停止和重试 |
| Codex App Server | 外部客户端在自身管理的线程中启动一轮并接收完成事件 | 可尝试 `initialize`、`thread/start` 或已知线程的 `thread/resume`、`turn/start`。现有 Codex 桌面会话是否可以作为稳定对接对象，需要实测线程标识、权限、生命周期和并发 |

建议未来先用合成请求验证一个任务 ID 能唯一对应一个答案。Agent 等待、重试或离线时面板保留复制路径。收到旧答案时显示与当前请求不匹配。只有这些通过，再试让用户主动触发一个由本地客户端管理的对话。本轮只核对了接口与模块可行性，没有注册或启动自动回传服务。[Codex MCP](https://learn.chatgpt.com/docs/extend/mcp?surface=cli) · [Codex App Server](https://learn.chatgpt.com/docs/app-server) · [Chrome Native Messaging](https://developer.chrome.com/docs/extensions/develop/concepts/native-messaging) · [Chrome 扩展存储](https://developer.chrome.com/docs/extensions/reference/api/storage)

## 验证与集成检查

- 在仓库根目录运行 `node --test agent-workflow/verify.mjs`。6 项检查覆盖词库和契约样例、Markdown 与 JSON 快照一致、默认文字脱敏、正文仍在数据块内，以及新词建议与请求 ID 的对应。
- 用 Claude 扩展的 `6ead1c3` 版规则临时读取这批 `terms.json`。7 份冻结选区样例均命中预期的高置信词条和 `designDecision`。扩展的默认导出函数在歧义样例中省略了文字、标题与路径，答案校验函数接受有效 `proposed` 并拒绝预先标为 `user-confirmed` 的建议。传入已确认的合成绑定后，同一选区能在规则层重新命中。

### Claude 集成时复核

| 项目 | 复核证据与期望 |
| --- | --- |
| Markdown 到答案 JSON | `6ead1c3` 的格式输出省略了 `hrefKind`，也没有给出可直接粘贴回扩展的完整 JSON 答案格式。可比对本分支的[格式实现](format-request.mjs)和[锚点链接样例](examples/anchor-request.md) |
| 默认快照的 hash 路由 | 模块检查中 `#/console?demo=redact-me` 保留了查询片段。期望默认导出只含 `#/console`，并覆盖带查询的 hash 路由回归用例 |
| 采用后再识别的页面边界 | 规则层确认同一选区重指能命中；换到另一条路径、同名链接也命中。期望在通用页面给本地锚点增加文档标识，同名跨页时回退普通识别 |
| Warm 首页图标外链 | 线上四个 `a.hero-link` 都有图标和可读名称。Neo 确认未悬停时 `innerText` 仍含绝对定位、`opacity: 0` 的提示文字。当前规则把 `textExcerpt` 当作标签可见文字，会把图标链接及其组误判。期望把提示说明与常驻链接标签区分，复测单项和父级组 |

上述核对使用公开页面及规则函数。Edge 工具栏装载、剪贴板实操作、采用和刷新后的回归仍由 Claude 在集成工作树做整链验收。
