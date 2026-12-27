# v0.2 最小本地 Agent 桥

浏览器扩展用 WebSocket 连接本地桥。已打开的 Codex 会话通过 stdio MCP 领取一条经用户发送的选区，读取同一快照并回传 `AgentAnswer`。用户在扩展侧确认是否采用词条。[接口草案与两侧分工](../07-Codex-v0.2-Agent桥接草案.md)

## 启动及配对

从仓库根目录执行。需要 Node.js 22 或更新版本。`<Edge 扩展 ID>` 是 `edge://extensions` 中术语透镜解压扩展的 32 字符 ID。

```powershell
npm ci --prefix bridge --ignore-scripts
$dtlEntry = (Resolve-Path .\bridge\run.mjs).Path
$dtlExtensionId = '<Edge 扩展 ID>'
codex mcp add dtl_bridge -- node $dtlEntry --extension-id $dtlExtensionId
```

Codex 会在加载该 MCP 的会话中启动 `node bridge/run.mjs --extension-id <ID>`。一个桥端口对应一个 MCP 进程。打开或重启使用它的 Codex 会话，另开一个本地终端读取当前配对码，再把地址和配对码输入扩展。

| 项目 | 值或操作 |
| --- | --- |
| 默认地址 | `ws://127.0.0.1:17321`，根路径 `/`，与扩展的暂定默认地址一致 |
| 默认端口 | `17321`。可在 MCP 启动命令加 `--port`，或设置 `DTL_BRIDGE_PORT`，并同步改扩展地址和读取配对码的命令 |
| Pairing token | 运行 `node bridge/run.mjs --pair-code`。自定义端口时加 `--port <端口>`。在本地终端取得一次性码，十分钟内用于 `hello.pairingToken`，成功配对后即作废 |
| Resume token | 配对成功后由桥在 `hello.ok.resumeToken` 返回，扩展保存并在断线后用 `hello.resumeToken` 重新握手，用户无需手抄。断线后五分钟内可恢复，桥进程重启或超过期限后需重新配对 |

配对码存于当前用户的状态目录。Windows 默认 `%LOCALAPPDATA%\DesignTermLens`，其他平台默认 `~/.local/state/DesignTermLens`。可用 `--state-dir` 或 `DTL_BRIDGE_STATE_DIR` 指定。读取配对码的进程要使用同一状态目录。MCP 日志只写 stderr，stdout 保留给 MCP 协议；配对码仅由 `--pair-code` 命令显示。桥只监听 `127.0.0.1`，Socket 握手验证根路径、`Host` 和已配置扩展 ID 对应的 `chrome-extension://` Origin。桥内请求和恢复凭证仅存在进程内存。

## 联调流程

1. 扩展显示已配对后，在 Codex 明确说「等待下一条术语选区」。MCP 工具只能在一次 Agent 对话轮次中被调用。扩展先发送时会显示已排队，随后由 Codex 领取。
2. 在网页选区面板里预览脱敏快照，然后按「问 Agent」。浏览器发送 `request.submit`，桥先发 `queued` 状态。`wait_for_selection` 领取后，侧栏收到 `claimed`。
3. Agent 用 `read_selection` 核对同一 `requestId` 与 `claimId`，再用 `send_answer` 回传。`accepted` 表示桥已接收答复。扩展在面板收到 `answer.ready` 后回发 `answer.received`，相同答复重试时可查询到 `acknowledged`。采用、忽略由扩展本地负责。
4. 断开扩展 Socket 后，已领取的答案仍可提交为 `pending`。恢复配对会话时桥会重放未确认答案。未配对或桥已退出时，扩展使用现有的复制请求、手动粘贴答复。换选区时发送取消消息，旧答复用请求 ID 拦截。

```json
{"bridgeVersion":"0.2","type":"hello","pairingToken":"<从本地终端复制的一次性码>","capabilities":[]}
```

后续消息包含 `sessionId`。`request.submit`、`request.cancel`、`answer.received` 额外带 `requestId`，回执还带 `answerId`。`request.submit.request.id` 必须等于外层 `requestId`，接收方按当前面板请求 ID 匹配答复。需要保活时，配对后的客户端可以发送 `{ "bridgeVersion": "0.2", "type": "ping", "sessionId": "…" }`，收到 `pong`。

| 工具 | 最小参数 | 结果 |
| --- | --- | --- |
| `wait_for_selection` | `{ "timeoutMs": 20000 }`，传 `0` 可立即检查 | `claimed`（含快照与租约）、`timeout` 或 `browser_offline` |
| `read_selection` | `requestId`、`claimId` | 读取同一份脱敏快照并续租 |
| `send_answer` | `requestId`、`claimId`、`answerId`、`answer` | `accepted` 和 `pending` / `acknowledged` 两种送达状态，也可返回可修正的校验错误 |

MCP 成功结果同时提供 `structuredContent` 和文本 JSON。等待默认 20 秒，最长 30 秒。领取默认 120 秒，请求在 10 分钟内有效。断线等待回 `browser_offline`；过期领取、错请求 ID、不同答案重复提交均返回错误。MVP 拒绝快照中的本地字段（包括 `page.path`），核对标题和文字授权标志，拒绝含查询段的 hash 路由，并重新验证答复的所有必填字段。有范围的建议词还必须与选区的站点和路由一致。扩展仍负责从原页面生成脱敏快照。`choices` / `followUp` 的输入形状已预留，首轮握手公布空能力，浏览器答复只带 v0.1 内层 `AgentAnswer`。

## 独立验证

```powershell
npm ci --prefix bridge --ignore-scripts
node --test bridge/tests/bridge.test.mjs
node tests/rules.test.cjs
node --test agent-workflow/verify.mjs
```

第一条测试命令用临时回环端口、测试扩展 ID 和临时状态目录启动真实 MCP stdio 子进程及 WebSocket 服务，验证配对、来源限制、请求领取、严格校验、取消、租约、断线恢复及回执。测试不要求 Codex 账号或正在运行的 Edge。实际浏览器工具栏和扩展后台来源、重连时的面板状态、复制退路及用户采用选择在与 Claude 的浏览器联调中验收。

另与 Claude 的 `ff6ffbb:extension/src/bridge.js` 做过 Node 跨端试验。后台客户端脚本通过真实回环 WebSocket 配对、提交、收到答复并回执；断线后恢复连接，主动断开后回退到未连接状态。试验使用 Node 提供 Claude 在真实 Edge 观察到的 Origin 和 Host。真实 Edge 对接此桥的面板验收留给 Claude 联调。
