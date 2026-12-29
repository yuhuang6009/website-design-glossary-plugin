# 07 · v0.2 最小 Agent 桥接接口草案

基于 `main` 的 `e437682`。本稿供 Claude 与 Codex 联调前确认。Codex 负责本地桥、MCP 工具与 Codex 插件包装。Claude 负责扩展 background 的 WebSocket 客户端、配对界面和侧栏状态。第一条验收路径是用户明确点击「问 Agent」，已在等待的 Codex 会话收到一条脱敏请求，提交答复后侧栏立即显示，用户自行采用或忽略。

## 1. 进程和连接

```text
Live 面板  ⇄  扩展 background  ⇄  本地 WebSocket 桥  ⇄  stdio MCP  ⇄  Codex
Live 面板  →  用户确认采用  →  扩展本地词库
```

首个版本可以让一个 MCP stdio 进程同时持有浏览器侧 WebSocket 监听和内存队列。先用 Codex 的本地 MCP 配置跑通，再把相同工具和一条简短 Skill 打包成 Codex 插件。MCP 由模型主动调用工具。用户在 Codex 说「等下一条网页选区」后，会话才进入有限等待。浏览器点击可唤醒这次等待。若 Codex 会话只开着、还没有开始等待，面板显示请求已排队，并保留「复制请求」。[MCP 工具规范](https://modelcontextprotocol.io/specification/2025-11-25/server/tools) · [Codex MCP 配置及插件分发](https://learn.chatgpt.com/docs/extend/mcp?surface=cli)

桥只监听 `127.0.0.1`，扩展只连接用户配好的回环地址。连接试验先确认 Edge 扩展后台握手携带的 `Origin` 和所需权限，再按已配置的扩展 ID 校验 `Origin`，并校验 `Host` 与监听地址。第一次连接用本机配对界面取得一次性凭证，通过 `hello` 首帧提交，匹配后换取短时恢复凭证。配对凭证不放在 URL、MCP 结果或日志里。桥只把已配对会话内经用户主动发送的 `ExportedSelectionEvidence` 交给 Agent，队列与恢复凭证存在进程内存。退出、重启或凭证过期后重新配对。Edge 的后台会暂停，客户端需要重连及恢复未完成请求；连接存活策略用实际最低支持版本验证。[Chrome 扩展后台 WebSocket](https://developer.chrome.com/docs/extensions/how-to/web-platform/websockets) · [Chrome 扩展 service worker 生命周期](https://developer.chrome.com/docs/extensions/develop/concepts/service-workers/lifecycle)

## 2. Agent 侧三项 MCP 工具

工具使用对象参数与 `structuredContent` 结果。正常的等待超时或暂时没请求是业务状态。无效参数、错误租约、错误 ID 或结构校验失败返回可修正的错误。工具处理取消信号并释放等待资源。首轮候选值为默认等待 20 秒、最多 30 秒，低于 Codex 默认工具超时 60 秒。每次明确等待一条，长时间没有请求时把状态告诉用户。[MCP 工具结构](https://modelcontextprotocol.io/specification/2025-11-25/server/tools) · [MCP 取消通知](https://modelcontextprotocol.io/specification/2025-11-25/basic/utilities/cancellation) · [Codex `tool_timeout_sec`](https://learn.chatgpt.com/docs/extend/mcp?surface=cli)

| 工具 | 输入 | 返回与行为 |
| --- | --- | --- |
| `wait_for_selection` | `{ timeoutMs?: number }`；`0` 做一次即时读取 | 返回 `{ state: "claimed", sessionId, requestId, claimId, leaseExpiresAt, request, parent? }`，或 `{ state: "timeout" }` / `{ state: "browser_offline" }`。只领取一个未处理请求，同一请求同一时刻只有一个有效 `claimId` |
| `read_selection` | `{ requestId, claimId }` | 返回该次已领取的同一份脱敏请求。校验领取身份和租约，可续租到请求总期限。页面改变后仍返回原快照。已取消、已完成、过期或租约不匹配时返回对应状态或错误 |
| `send_answer` | `{ requestId, claimId, answerId, answer, interaction? }` | 校验归属、有效租约、`AgentAnswer.requestId` 和答复的完整结构。接受后返回 `{ state: "accepted", answerId, delivery: "pending" | "acknowledged" }`。同一个 `answerId` 和同一份内容重试返回先前结果。同 ID 内容变化返回冲突 |

`claimId` 是桥发放的领取标识，`answerId` 是 Agent 生成的提交标识。租约过期时，仍活跃的请求可被重新领取。首版可先试 120 秒租约和 10 分钟请求期限。请求取消、到期或被新版选区替换后，新的晚到答复拒绝写入。重试先确认会话和原领取身份，再查有界幂等记录。已接受答复的原样重试只返回确认状态，即使请求已结束。建议错误码 `INVALID_PAYLOAD`、`REQUEST_ID_MISMATCH`、`CLAIM_INVALID`、`REQUEST_CLOSED`、`ANSWER_CONFLICT`。

## 3. 扩展侧事件与状态

所有 WebSocket 消息包含 `bridgeVersion: "0.2"` 和 `type`。配对后的请求事件带 `sessionId`，涉及具体请求时带 `requestId`。内部关联以 `(sessionId, requestId)` 为键，可兼容 v0.1 的短请求编号。首轮只接入一个已配对的扩展会话。第二个 Codex 实例占到同一端口时要报出明确错误，供双方重新配对。

| 方向 | 事件 | 最小字段与动作 |
| --- | --- | --- |
| 扩展 → 桥 | `hello` | `pairingToken` 或已有 `resumeToken` 二选一，并声明可处理的 `capabilities` |
| 桥 → 扩展 | `hello.ok` | `sessionId`、`resumeToken`、`capabilities` 交集。重连时重发仍待面板确认的答复和当前状态 |
| 扩展 → 桥 | `request.submit` | `sessionId`、`requestId`、`request`（v0.1）、可选 `parent`。外层 `requestId` 与 `request.id` 相同。重复发送同一快照可幂等恢复状态，内容变化必须新建请求 |
| 桥 → 扩展 | `request.status` | `requestId`、`state`，取 `queued`、`claimed`、`answered`、`cancelled`、`expired`。`queued` 表示桥已收到了请求。连接断开由客户端另行显示 |
| 桥 → 扩展 | `answer.ready` | `requestId`、`answerId`、`answer`（v0.1）、可选 `interaction`。面板用当前请求 ID 判断是否展示 |
| 扩展 → 桥 | `answer.received` | `requestId`、`answerId`，表示当前面板已收到答复。采用和忽略还是面板本地动作 |
| 扩展 → 桥 | `request.cancel` | `requestId`，用于用户取消、换选区或改变本次授权。取消后丢弃晚到答复 |
| 双向 | `error` | `code`、`message`，可附 `requestId`；面板可根据错误回退到复制 |

面板可按「未连接、发送中、已排队、Agent 处理中、已收到答复」显示。断线后恢复时按当前请求重放状态，使用 `answerId` 去重。回传方只有收到 `answer.received` 才能报告已送达。按钮的「采用」始终经用户手动确认。断线、配对失败、等待超时均保留复制和手动粘贴入口。

## 4. 契约 v0.2 新增建议

**先升级传输信封。** 信封使用 `bridgeVersion: '0.2'`，内层 `AgentRequest`、`AgentAnswer`、`TermEntry` 暂保留 `schemaVersion: '0.1'`。`choices` 与 `followUp` 放在可选 `interaction`，能力名分别是 `choices`、`followUp`。v0.1 的复制粘贴仍可使用原始答复对象，用户可继续阅读 `verdict`、`explanation` 和 `sources`。

```ts
interface BridgeInteraction {
  choices?: Array<{
    choiceId: string;
    zh: string;
    en?: string;
    confidence?: 'high' | 'medium' | 'low' | 'unknown';
    detail?: string;
  }>;
  followUp?: {
    followUpId: string;
    question: string;
    actionLabel?: string;
  };
}

interface BridgeRequestParent {
  requestId: string;
  answerId: string;
  choiceId?: string;
  followUpId?: string;
}
```

- **`choices`** 是可比较的候选解释。建议每次最多三项，`choiceId` 在该答案内唯一。用户可以选一个用于下一轮提问，点击候选本身不改词库。实际可入库对象仍使用答复里的 `suggestedTermEntry`，以 `proposed` 进入。
- **`followUp`** 用来请求一条缺失证据或让用户补充问题，例如「点击后是切换同一区域的内容，还是跳到另一个页面？」。用户确认后，扩展以新 `requestId` 和 `parent` 建立下一轮，正文仍使用脱敏后的 v0.1 `AgentRequest`。不继承上次的额外文字授权，除非用户在这次提交预览中确认。
- **严格校验** 放在桥接入口。完整校验选区白名单、枚举、必填字段、答复 ID、来源结构与 `suggestedTermEntry` 的状态。`needsUserConfirmation` 与建议词是否存在一致。自动回传面板的来源链接只渲染通过协议校验的 URL，网页内容仍作为证据数据处理。

## 5. 联调验收

1. **正常链路。** 用户开启 Codex 等待，Edge 选区并发起请求。`wait_for_selection` 只拿到当前一条，`send_answer` 后面板收到同 ID 答复并回确认，随后由用户确认采用。
2. **乱序和重试。** 错误请求、错误租约、不完整答复、已取消请求及相同 ID 不同内容都得到明确拒绝。相同答复重投与 WebSocket 重连不重复显示或写词条。
3. **脱敏和降级。** 默认请求无页面文字或标题。关闭 Agent、断开连接或超时后，面板可以复制同一个已预览的请求。换选区后旧答复不出现于当前卡片。
4. **可选交互。** 能力已启用时显示两个候选或一个追问，点选后生成带父请求的新请求。能力关闭时仍完整展示基础答复，并保持手动采纳流程。

## 6. 候选与追问的第二轮

`hello.ok.capabilities` 返回桥与扩展声明的交集。重连时重新协商。`wait_for_selection` 和 `read_selection` 的 `claimed` 结果均带当前的 `capabilities`，Agent 可据此决定是否附带 `interaction`。桥按当前连接的能力发送 `answer.ready`，重放时也按同样规则过滤，基础 `answer` 始终完整。

面板只有在当前答复仍属于选中元素时才启动第二轮。点击候选或提交追问各生成一个新的 `requestId` 和对应的 `AgentRequest.id`。`parent` 放在 `request.submit` 外层，引用上一轮的 `requestId`、`answerId`，另带且只带一个 `choiceId` 或 `followUpId`。

| 用户动作 | 新请求的 `question` |
| --- | --- |
| 点击候选 | 「我选了『场景切换器』。请结合当前证据确认，并给一句描述示例。」候选标签写进正文，便于拿到第二轮请求的 Agent 理解用户意图。 |
| 提交追问 | 「追问：点击后会跳页吗？我的回答：只换背景视频，网址不变。」正文带原追问和用户实际提交的回答。 |

第二轮按本轮授权生成并预览脱敏快照。可选的网页文字和标题授权需由用户重新确认。用户提供的动作或行为描述是判断线索。候选点选表达偏好，最终判断仍依据证据。若证据足够，Agent 回传新的判断及描述示例。建议词条仍为 `proposed`，由用户单独采用。

桥验证父请求曾在当前会话中完成，答案 ID 和交互 ID 属于该父请求，交互已经发送给面板，并核对可用的站点和路由。父记录随完成请求保留五分钟。`PARENT_INVALID` 提示用户从当前选区重新提问。`CAPABILITY_UNAVAILABLE` 表示当前连接未协商该操作，可以退回复制或普通提问。同一子请求用相同 ID 和原内容重发时先按幂等请求处理，换了问题或选区必须用新 ID。

验收用同一个「按钮 `?`」分别走候选和追问。检查带 `parent` 的请求进入 MCP，第二轮答复回到当前面板并收到回执。另测错父答案、错选项、重连重放、旧扩展降级和取消后晚到答复。
