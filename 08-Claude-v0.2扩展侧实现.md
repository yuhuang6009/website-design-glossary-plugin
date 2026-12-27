# 08 · Claude v0.2 桥接扩展侧实现记录

> 基线：`main` @ `9673d01`（含 v0.1 全部实现与严格 `validateAnswer`）
> 分支：`claude/v0.2-integration`（合并 `claude/v0.2-bridge-extension` @ `ff6ffbb`、`codex/v0.2-agent-bridge` @ `8988f59`、`codex/v0.2-bridge-daemon` @ `000190c`）
> 对应草案：[07-Codex-v0.2-Agent桥接草案.md](07-Codex-v0.2-Agent桥接草案.md) · 本地桥说明：[bridge/README.md](bridge/README.md)
> 状态：**扩展侧 + Codex 真实本地桥 / 常驻 daemon 联调通过**（真实 Edge 面板 ↔ 真实 daemon 桥 + 薄 MCP 代理，验收第 1–3 条与 Desktop 多代理场景通过）；扩展版本号统一为 `0.2.0`。

## 1. 实现范围（按 07）

- `extension/src/bridge.js`（新）：本地桥客户端状态机，`background.js` 通过 `importScripts('src/bridge.js')` 加载。
  - 仅允许 `ws://127.0.0.1:<port>` / `ws://localhost:<port>` / `[::1]`；默认地址暂用 `ws://127.0.0.1:17321`（面板可修改，待 Codex 桥 README 公布默认端口后对齐）。
  - `hello`：`{ bridgeVersion: '0.2', type: 'hello', pairingToken }` 或 `resumeToken`，`capabilities: []`（`choices` / `followUp` 首轮仅预留字段）。
  - `hello.ok`：保存 `{ url, resumeToken, sessionId }` 到 `chrome.storage.local` 的 `dtlBridgeConfig`；配对码不持久化；重发未完成的 `request.submit` 与待确认的 `answer.received`。
  - `request.submit`（外层 `requestId` 与 `request.id` 一致）、`request.status`（queued / claimed / answered / cancelled / expired）、`answer.ready`、`answer.received`、`request.cancel`、`error`。
  - 断线重连：`resumeToken` + 1s / 2s / 5s / 10s 退避；握手超时 8s；认证错误（连接前的 `error`）清除凭证并停在 error 状态，等待重新配对。
- `extension/background.js`：加载 bridge、读写 `dtlBridgeConfig`、把桥事件广播给已注入内容脚本的 tab、把内容脚本的 `DTL_BRIDGE_*` 消息转给 bridge；原有点击图标注入/切换逻辑保留。
- `extension/src/content.js`：
  - 面板新增「问 Agent（实时）」区域：桥状态（未连接 / 连接中 / 已连接 / 重连中 / 连接失败 / sessionId 短码）、连接设置（地址 + 配对码 + 配对并连接）、问 Agent（实时）/ 重新问 Agent、取消请求、断开实时桥。
  - 状态显示：正在发送 → 请求已排队 → Agent 已领取处理 → 已收到答复；错误文案单独显示。
  - 实时答案：`answer.ready` 到达后先做完整 `validateAnswer` + `requestId` 校验，通过后回 `answer.received`，在面板展示 Agent 判断 / 事实 / 解释 / 来源 / 建议新词条，复用「采用 / 忽略」；非法答案显示校验失败且不回 ack。
  - 取消语义：换选区、↑/↓ 层级、重新选择、修改选项 / 问题 / 文字授权、点取消请求、Esc 退出都会发 `request.cancel` 并丢弃晚到答案。
  - 离线兜底：未配对 / 断线 / 失败时保留「复制给 Agent（Markdown）」「复制 JSON」以及手动粘贴区。
  - `choices` / `followUp` 若随 `answer.ready` 返回，只在实时区域提示「将于后续版本启用」，不渲染交互按钮。
- `tests/bridge.test.cjs`（新）：Node 单元测试覆盖回环地址校验、配对输入校验、hello/hello.ok、提交 / 状态 / 答案 / ack、取消、断线重连恢复并重发活动请求与排队 ack、认证错误清理凭证。
- 回归：原有 `tests/rules.test.cjs`、`agent-workflow/verify.mjs` 保持通过。

## 2. 验证结果

- `node tests/rules.test.cjs`：ALL TESTS PASSED
- `node tests/bridge.test.cjs`：BRIDGE TESTS PASSED
- `node --test agent-workflow/verify.mjs`：6/6
- Playwright 真实 Edge（headless，加载真实扩展，临时副本仅额外加 `host_permissions` 用于自动注入；本地 `ws` 模拟桥）：
  - 配对：面板填地址 + 配对码 → `hello(pairingToken)` → `hello.ok` → UI 已连接；`dtlBridgeConfig` 只存 resumeToken / sessionId / url；握手 `Origin: chrome-extension://<扩展ID>`、`Host: 127.0.0.1:<port>`。
  - 实时请求：`request.submit`（requestId 与 request.id 一致、脱敏默认不含文字 / 标题）→ `request.status` queued / claimed 更新 UI → `answer.ready` → 显示实时答案 → `answer.received` 回执 → 采用后 chip 与 storage 更新。
  - 严格校验：缺 `verdict.confidence` 的实时答案被拒、不渲染、不回 ack。
  - 取消：`request.cancel` 发出；晚到 `answer.ready` 被忽略、不 ack。
  - 重连：改问题生成新 requestId → 断开 socket → 1s 后 `hello(resumeToken)` → `hello.ok(resumeToken')` → 自动重发活动 `request.submit`；UI 恢复已连接；storage 更新 resumeToken。
  - 断开：清除 resumeToken / sessionId，配置区重新出现，复制兜底仍可用；页面零报错。
- 原有手动流程 Playwright 回归（includeTitle、手动导入 / 采用 / 刷新后持久化、通用 fallback chip）：E2E ALL PASSED。
- `node --test bridge/tests/bridge.test.mjs`（Codex 桥）：3/3 通过。
- **真实桥联调**（Playwright 真实 Edge headless + 真实 `bridge/run.mjs` stdio MCP 子进程；`@modelcontextprotocol/sdk` Client 调三个工具；临时副本扩展 ID 传给 `--extension-id`）：
  - 用 `node bridge/run.mjs --pair-code` 取 32 位一次性配对码 → 扩展面板填地址 + 配对码 → 真实桥校验 `Origin: chrome-extension://<扩展ID>` 与 `Host` 通过 → 面板已连接；配对码用后失效。
  - `wait_for_selection` 领取面板提交的 canvas 请求（默认脱敏：无 title / text）；`read_selection` 返回同一快照；面板显示 Agent 已领取。
  - `send_answer` 先提交缺 `verdict.confidence` 的非法答案 → 桥拒绝且面板不显示；提交合法答案 → 面板显示实时答案；扩展回发 `answer.received`；重复提交同答案查询到 `delivery: acknowledged`。
  - 面板「采用为新词条」→ chip 更新、storage 写入 user-confirmed 词条与 canvas 绑定。
  - 换选区 → 扩展发送 `request.cancel` → 旧 claim 的 `send_answer` 返回 `REQUEST_CLOSED`。
  - 面板断开实时桥 → `wait_for_selection(0)` 返回 `browser_offline`，复制兜底仍在，页面零报错。
  - 结果：`REAL BRIDGE EDGE E2E ALL PASSED`。
- **Codex Desktop daemon 修复复验**（`codex/v0.2-bridge-daemon` @ `000190c`）：
  - Codex Desktop 会并发启动多个 stdio MCP（`mcpServerStatus/list`、`thread/resume`、prewarm），旧桥把 17321 绑在 MCP 进程内导致首实例被取消、其余 `EADDRINUSE`；改为单例常驻 daemon（WS + 队列 + 配对状态）+ 薄 MCP 代理。
  - 真实场景模拟：启动 MCP 代理 A（触发 daemon）→ 查 `--daemon-status` / `--pair-code` → 关闭 A → daemon PID 不变、`--pair-code` 仍返回同一配对码 → 启动代理 B attach 到同一 PID。
  - 真实 Edge 面板 + 代理 B 重跑完整链路：配对（Origin 校验）、`wait_for_selection` 领取默认脱敏 canvas 请求、`read_selection`、非法答案拒绝、合法 `send_answer` → 面板显示 → 回执 `acknowledged` → 采用、换选区取消后旧 claim `REQUEST_CLOSED`、断开 → `browser_offline` + 复制兜底；页面零报错。
  - 结果：`DAEMON REAL BRIDGE EDGE E2E ALL PASSED`；测试用临时端口/状态目录并在结束时 `--stop-daemon` 清理。

### 真实试用发现：MV3 后台空闲休眠导致 `answer.received` 丢失

- 现象：真实 Edge + Codex Desktop 试用中，桥 `send_answer` 返回 accepted 但复查始终 `pending`；面板停在「Agent 已领取请求，正在处理…」且仍显示已连接。
- 根因：扩展后台 service worker 在无消息 30 秒后被浏览器休眠，WebSocket 被关闭；桥发出的 `answer.ready` 落到已关闭连接，扩展未收到也就没有 `answer.received`。`bridge.js` 之前没有按 `bridge/README.md` 的约定发送 `ping` 保活；CDP 检查时也确实没有运行中的 service worker。
- 修复：`bridge.js` 在 `hello.ok` 后每 20 秒发送 `{ type: 'ping', sessionId }`（桥回 `pong`，已忽略）；断线/断开/重配时清除保活定时器。`tests/bridge.test.cjs` 增加 ping 断言。
- 验证：真实 Edge headless 扩展配对后空闲 43 秒（超过 30 秒窗口），期间收到 2 次 ping、WebSocket 未关闭；随后提交请求并收到 `answer.ready`，面板渲染答案并成功回发 `answer.received`（`KEEPALIVE E2E PASSED`）。

### Codex `dtl-live` 待命 Skill 集成（`codex/dtl-live` @ `3904eec`）

- Codex 交付 `.agents/skills/dtl-live/SKILL.md` 与 `agent-workflow/live.md`：用户 `dtl live on`（或 `术语透镜 live on`）一次后，Codex 在同一轮内循环 `wait_for_selection(25s)` → `read_selection` → `send_answer` → 再等待；连续 24 次空等暂停；`继续` 恢复；`dtl live off` / Desktop 停止 / 关闭面板结束。参考 Impeccable Live 的 poll-loop 待命模式。
- Codex 对扩展侧的小改动：`background.js` 用 `chrome.runtime.connect('dtl-panel')` 跟踪面板端口，`connectOnInit:false`；`bridge.js` 增加 `resume()` / `suspend()`；关闭最后一个面板时取消活动请求并断开连接但保留配对，重开面板恢复 `resumeToken`；`tests/bridge.test.cjs` 补测试。
- Claude 集成验证：合并入 `main` 后 `tests/rules.test.cjs`、`tests/bridge.test.cjs`、`agent-workflow/verify.mjs` 6/6、`bridge/tests/bridge.test.mjs` 3/3 全过；手动流程与模拟桥 Playwright E2E 回归通过；真实 Edge 面板关闭/重开 E2E 通过（Esc 关闭最后面板 → `request.cancel` + socket 关闭；重开 → `hello(resumeToken)` → `hello.ok` → 已连接，storage resumeToken 更新）。Codex 另在真实 Codex Desktop 完成 `dtl live on` 连续 4 条请求（091/095/103/107）与恢复/关闭面板验收。

## 3. 已对齐 / 后续事项

1. **默认端口与配对码**：Codex 桥默认 `ws://127.0.0.1:17321`（与扩展默认一致），配对码用 `node bridge/run.mjs --pair-code` 在 MCP 启动后的终端获取；扩展面板可改地址/端口。README 已对齐。
2. **真实桥联调**：07 验收第 1–3 条通过；`choices` / `followUp` 首轮只提示预留，待后续实现交互。
3. **严格校验**：扩展 `validateAnswer` 严格化；真实桥 `send_answer` 也做完整校验（非 HTTPS 来源、缺少字段、scope 不符等会拒绝）。
4. **Origin 校验**：真实 Edge 后台握手 `Origin: chrome-extension://<扩展ID>` 与桥按 `--extension-id` 校验一致。
5. **Codex Desktop daemon**：`bridge/run.mjs` 现为薄 MCP 代理，自动 attach/拉起单例 daemon；`--daemon-status` / `--stop-daemon` / `--pair-code` 可用；重启 Codex Desktop 不会重置配对（改扩展 ID 或升级桥代码时用 `--stop-daemon`）。
6. **后续**：`choices` / `followUp` 交互、本地词条管理（查看/删除已采用词条与绑定）、Create 原型 / Imitate，以及用户试用反馈的词条补充（须经用户确认）。
