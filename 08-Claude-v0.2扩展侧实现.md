# 08 · Claude v0.2 桥接扩展侧实现记录

> 基线：`main` @ `9673d01`（含 v0.1 全部实现与严格 `validateAnswer`）
> 分支：`claude/v0.2-bridge-extension`
> 对应草案：[07-Codex-v0.2-Agent桥接草案.md](07-Codex-v0.2-Agent桥接草案.md)
> 状态：扩展侧已实现并用「真实 Edge 扩展 + 本地模拟 WebSocket 桥」跑通；**尚未接 Codex 的真实本地桥 / MCP 工具**。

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

## 3. 需要与 Codex 对齐 / 待联调

1. **默认端口与配对码获取方式**：当前默认 `ws://127.0.0.1:17321` 只是占位；需要 Codex 桥 README 写清启动命令、默认端口、用户从哪里拿到 pairing token（终端输出 / 本地配对页 / 文件等），然后把扩展默认值与提示文案对齐。
2. **真实桥联调**：用 Codex 的 MCP 本地桥替换模拟桥，跑 07 验收第 1–3 条（正常链路、乱序 / 重试、脱敏与降级）。
3. **Origin 校验**：扩展后台握手带 `Origin: chrome-extension://<扩展ID>`；本地 unpacked 扩展 ID 由路径决定，桥侧按配对时记录的扩展 ID 校验即可。
4. **严格校验**：扩展侧 `validateAnswer` 已严格；桥接入口按 07 再做完整校验（白名单、枚举、必填、来源结构、`needsUserConfirmation` 一致性等）。
5. **后续**：`choices` / `followUp` 真正交互、本地词条管理、版本号提升（当前 manifest 仍为 0.1.0，联调后统一改为 0.2.0）。
