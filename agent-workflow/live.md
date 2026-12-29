# DTL Live

DTL Live 让 Codex 在一个对话轮次内处理多个网页选区。Skill 复用已安装的 `dtl_bridge` 和当前配对。判断出现在 Edge 面板，由用户决定是否采用词条。

## 安装与使用

1. 在 Codex 中打开此仓库，Skill 会从 `.agents/skills/dtl-live/` 加载。要在其他项目使用，从仓库根目录运行以下命令，把 Skill 复制到个人技能目录。Codex 支持自动发现，也可以显式调用 `$dtl-live`。[Codex Skill 安装与发现](https://learn.chatgpt.com/docs/build-skills#where-codex-loads-local-skills)

   ```powershell
   $dtlSkillDir = Join-Path $env:USERPROFILE '.agents\skills\dtl-live'
   New-Item -ItemType Directory -Path $dtlSkillDir -Force | Out-Null
   Copy-Item -LiteralPath '.agents\skills\dtl-live\SKILL.md' -Destination (Join-Path $dtlSkillDir 'SKILL.md')
   ```

2. 在 Edge 打开术语透镜，确认实时桥已连接。首次安装见[本地桥配对步骤](../bridge/README.md#启动及配对)。测试关页退出时，在 Edge 中加载此分支的 `extension/`。
3. 在 Codex 输入 `dtl live on`，或显式调用 `$dtl-live on`。回到 Edge，选元素，预览证据后点「问 Agent（实时）」。面板收到答复后可以换一个元素继续。`术语透镜 live on` 也可触发。
4. `dtl live off`、`术语透镜 live off` 或 Desktop 停止按钮会结束待命。如果 Desktop 把停止消息排在当前轮次之后，点停止按钮即可。暂停后用 `继续` 或 `dtl live continue` 恢复。

## 候选和追问

桥和扩展都支持交互时，Agent 可以在证据不足的答复里给出少量候选，或追加一个能区分用途的问题。点候选或提交答案后，Codex 继续在同一轮待命，读取带 `parent` 的新请求，结合当前快照和用户补充重新判断。选候选只进入第二轮，采用词条仍由用户在结果面板确认。

桥回归覆盖了候选、追问、错误父请求、重连和旧扩展兼容。真实桥 daemon + MCP + 真实 Edge 面板的第二轮联调已通过：候选和追问两种 `parent`（`choiceId` / `followUpId`）进入 MCP，第二轮答复回到当前面板并收到 `acknowledged` 回执；每轮默认脱敏（不带上一轮的文字/标题授权），重问使用新 `requestId`。[请求和返回字段约定](../07-Codex-v0.2-Agent桥接草案.md#6-候选与追问的第二轮)

## 超时与退出

- 每次 MCP 等待 25 秒，连续 24 次空等后暂停，累计约 10 分钟。收到新选区会重置计数。验收时可明确指定「`dtl live on`，本轮连续两次空等后暂停」，两次完整等待约 50 秒。
- 桥的单次等待上限是 30 秒，Codex 默认 MCP 工具超时是 60 秒。25 秒无需改配置。若本机已调低工具超时，在现有 `[mcp_servers.dtl_bridge]` 表中恢复默认或设 `tool_timeout_sec = 60`。[Codex MCP 配置](https://learn.chatgpt.com/docs/config-file/config-reference)
- 关闭最后一个术语透镜面板或其标签页后，扩展断开 WebSocket，待命返回 `browser_offline`。其他仍开着的面板可以继续工作。重新打开面板后，扩展会尝试恢复配对，沿用桥的五分钟恢复期限。Codex 的 `live off` 只结束 Codex 等待。
- `REQUEST_CLOSED`、`CLAIM_INVALID` 等只影响当前请求。`INVALID_PAYLOAD` 修正一次后仍失败时，Codex 简短报告并继续等待。面板收到答复才会回 `acknowledged`。

## 验收步骤

1. 一次 `dtl live on` 后在 Edge 连续问两个不同元素。每次等面板显示答复再换选区。这两次之间无需在 Codex 发消息。同一答案可用原 ID 和原内容重查 `acknowledged`。
2. 指定两次空等的测试窗口，等暂停，再发 `继续`。恢复后的待命中点 Desktop 停止，重新开启应能接住下一条选区。
3. 在 Codex 等待时关闭最后一个术语透镜标签页，核对 `browser_offline`。保留第二个面板时关闭第一个，确认第二个仍能收答。
4. 问完立即换选区，旧请求返回 `REQUEST_CLOSED` 后继续下一条。用不完整答复测试 `INVALID_PAYLOAD`，再用同一请求和答案 ID 发送合法答复。

运行 `node tests/bridge.test.cjs` 检查扩展连接的暂停与恢复。其他回归命令见[本地桥独立验证](../bridge/README.md#独立验证)。

## 本次验证

- 在真实 Codex Desktop 会话中，Edge 连续发送 `req-20261227-081` 和 `req-20261227-082`，两条都是围绕控制台欢迎区的提问。两次之间没有额外聊天指令，两条答复均收到 `acknowledged`。测试直接在当前对话执行 Skill 流程。
- 用两次 25 秒空等验证暂停。用户回复「继续」后恢复轮询，再发送 `dtl live off` 提前终止等待。停止后的 `wait_for_selection(0)` 返回 `timeout`，说明等待已释放，Edge 仍在线。
- 独立无界面 Edge 使用此分支的扩展和真实本地桥验证双标签页。关闭其中一个仍在线，关闭最后一个立即让在途等待返回 `browser_offline`，重新打开后在原配对上恢复。测试扩展副本只为环回测试页增加了页面注入权限。
- Skill 格式校验、扩展桥测试、规则测试、Agent 工作流 6 项及真实 stdio MCP / WebSocket 桥 4 项通过。`INVALID_PAYLOAD` 的拒绝与同请求修正后接收、取消后的 `REQUEST_CLOSED`、`PARENT_INVALID` / `CAPABILITY_UNAVAILABLE` 由桥回归覆盖；真实桥 + 真实 Edge 的第二轮候选/追问联调通过（`REAL BRIDGE + REAL EDGE SECOND-ROUND E2E PASSED`）。完整 10 分钟等待与不同元素的连续提交可按上面的步骤复验。
