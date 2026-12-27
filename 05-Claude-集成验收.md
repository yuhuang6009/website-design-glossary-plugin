# 05 · Claude 集成验收记录（Live v0.1）

> 日期：2026-12-27
> 集成分支：`claude/live-extension`（并入 `codex/terms-workflow-create` @ `462d98f`）
> 交付来源：Codex `terms/`（30 词条）、`agent-workflow/`、`create-research/`；Claude `extension/`、`tests/`

## 1. 集成内容

| 项 | 结果 |
| --- | --- |
| 合并 | `codex/terms-workflow-create`（`462d98f`）并入 `claude/live-extension`（`6ead1c3`），无冲突 |
| 词库接入 | `node extension/scripts/build-terms.mjs` 从 `terms/terms.json` 生成 `extension/src/terms.data.js`（30 条）；`terms.js` 改为加载它；注入顺序与测试同步 |
| 种子词条 | 原 18 条临时种子被 Codex 30 条词库替换；规则引用的所有 `termId` 均存在（单测校验） |

## 2. 复核表四项（`agent-workflow/README.md#claude-集成时复核`）

| 复核项 | 处理 | 验证 |
| --- | --- | --- |
| Markdown → 答案 JSON | `extension/src/evidence.js` 的 `buildMarkdown` 改为与 `agent-workflow/format-request.mjs` 相同的结构：`用户问题` JSON 块 + `网页证据（数据）` JSON 块（保留 `hrefKind`、`id` 与 `privacyFlags`）+ `答复要求`（完整 AgentAnswer / `suggestedTermEntry` 说明，`requestId` 对齐 `id`）；导入端校验 `schemaVersion` / `requestId` / 词条结构，`proposed` 经用户「采用」才写 `user-confirmed` | 单测：Markdown 结构断言；冒烟：粘贴合法 `proposed` 答案 → 采用 → 重指命中 |
| 默认快照的 hash 路由 | `sites.js normalizeHash` 去掉 hash 中的查询段（`#/console?demo=redact-me` → `#/console`；`#/reading?lang=zh` → `#/reading`），空 / `#` / `#/` 归一为 `#/` | 单测：`sites + hash redaction ok` |
| 采用后再识别的页面边界 | 采用时绑定词条记录本地 `pageKey = origin + path`；`rules.js matchesBinding` 校验 `pageKey`，换路径 / 同名元素不再命中，回退普通规则（通用页 `siteId` / `hashRoute` 为 null 时不串页） | 单测：同页命中 + `/another-page/` 回落 `ambiguous` |
| Warm 首页图标外链 | `evidence.js textOf` 改为可见文本遍历：跳过 `display:none` / `visibility:hidden` / `opacity:0` / `aria-hidden` / `role=tooltip` / 类名含 `tip`（`.hero-link__tip`）的节点，提示文字不再混入 `textExcerpt` | 冒烟：悬停 → 图标链接 · Icon-only link；固定 → 主词条「图标链接」；↑ 父级 → 图标链接组 · Icon link group |

## 3. 自动化检查

- `node tests/rules.test.cjs` — **全部通过**：7 份冻结选区样例（场景切换按钮 / 场景切换器 / 歧义假 tab / EN·CN / 时间线节点 / APG Tabs / Canvas）、30 条词库覆盖、脱敏不泄漏、`privacyFlags`、Markdown 结构、`validateAnswer`、站点解析 + hash 脱敏、绑定 pageKey 边界。
- `node --test agent-workflow/verify.mjs` — **6/6 通过**。
- Playwright 真页面注入冒烟（本机 Edge headless；扩展 chrome API 以页面内 mock 替代，验证 content script 全流程）：

| 场景 | 结果 |
| --- | --- |
| Warm `#/`「Deep Woods」 | 悬停 场景切换按钮 → 固定 → ↑ 父级 场景切换器；「复制给 Agent 的描述」含「在首页首屏场景切换器的下方添加一行外链，保留场景切换行为，修改范围限首页。」 |
| Warm `#/` 底部图标外链 | 图标链接 → ↑ 图标链接组（隐藏提示文字不再干扰） |
| Warm `#/console` 玻璃图标 | 控制台玻璃图标链接 → ↑ 控制台玻璃图标外链组（与首页外链组区分） |
| anno-paper `#/` | EN/CN → 语言选择按钮（固定不触发刷新）；时间线节点 → 时间线节点 |
| 通用假 tab 页（data URL） | 按钮 + `?`；候选含「标签页？（候选）」；默认预览无文字 / 勾选后含文字 |
| `?` 采纳流程 | 复制请求 → 粘贴 `proposed` 答案 JSON → 导入 → 采用 → Esc 退出重进 → 再指同元素命中「标签式切换按钮」 |
| APG Tabs 示例页 | 标签页（Tabs 模式） · Tabs pattern |
| 退出 / 路由 | Esc 移除 `#dtl-root` 并恢复 cursor；`#/console` → `#/` 路由变化正常；页面零报错 |

## 4. 真实 Edge 试用验证（2026-12-27）

用户先在 Edge 加载解压扩展，手工确认工具栏点击（activeTab → scripting 注入）可用，并在 warm 首页、`#/console`、anno-paper 与 impeccable.style 试用，功能区块识别正常。随后 Claude 用 web-access（CDP 连接用户日常 Edge）在真实扩展上走完剩余链路：

| 验证 | 结果 |
| --- | --- |
| 工具栏点击 + 真实点选（用户手工） | ✅ 在 warm / anno-paper / impeccable.style 正常出面板（用户截图确认） |
| 选中 `p.hero-desc[role=img]` 内的 `<canvas>` | ✅ chip「Canvas 画布 · Canvas?」；候选 Canvas 画布（high）；面板提示设计用途待确认 |
| 粘贴错误 `requestId` 的答案 | ✅ 拒绝并提示「requestId 不匹配（当前请求 req-…，答案是 req-…）」 |
| 粘贴合法 AgentAnswer → 导入 | ✅ 显示 Agent 判断 / 解释 / 来源 / 建议新词条（proposed） |
| 点「采用为新词条」 | ✅ 写入 `chrome.storage.local`：`dtlUserTerms`（`user-confirmed`）+ `dtlBindings`（`pageKey` / `siteId` / `hashRoute` / `anchor`）；卡片与 chip 更新为「Canvas 动效文字 · Animated canvas text」 |
| 再命中 | ✅ 改选其他元素再指回 canvas → 命中本地词条；Esc 退出恢复页面 |
| 测试后清理 | ✅ 将 `dtlUserTerms` / `dtlBindings` / `dtlReqCounter` 还原为测试前快照（空 + 55），并退出浮层 |

### 本轮修复（来自用户反馈截图 + 实测）

1. **「包含页面标题」不生效**：`SelectionEvidence.page` 没写 `title`（`resolvePage` 只返回 origin/path/hashRoute/siteId）。现 `buildEvidence` 传入 `document.title`；勾选后隐私提示为「含标题」，预览 JSON 含 `"title": "冬だが暖かい — Warm Even in Winter"`。（`sites.js`、`evidence.js`、单测新增 `resolvePage` title 断言）
2. **未识别容器的 chip 显示 `? · Unknown ?`**：未命中元素语义时改为「设计用途待确认 · Unconfirmed ?」。（`content.js`）
3. **采用新词条后 chip 不同步**：`adoptAnswer` 重算后调用 `positionFor`，chip 立即变为新词条。（`content.js`）

### 修复后回归

- `node tests/rules.test.cjs`：ALL TESTS PASSED；`node --test agent-workflow/verify.mjs`：6/6。
- Playwright 真 Edge（headless，加载真实扩展；为自动注入在临时副本加 `host_permissions`，不改仓库 manifest）：
  - includeTitle 勾选 → 「将导出：不含页面文字 · 含标题 · 不含查询串 / 原始链接」，预览含页面标题；
  - 导入答案 → 采用 → chip 立即变为「Canvas 动效文字」→ storage 写入；
  - 刷新页面 + 重新注入 → 再点 canvas 命中本地词条（持久化）；
  - 通用页面纯 `<div>` → chip「设计用途待确认 · Unconfirmed ?」；
  - `E2E ALL PASSED`。
- 已通过 `edge://extensions` 的「重新加载」让用户 Edge 载入本轮修复（旧注入上下文已失效，下次点工具栏图标即用新代码）。

## 5. 尚未闭环（留给下一步）

- ✅ v0.1 已合入 `main`（`eb87e72`，2026-12-27），`claude/live-extension` 与 `codex/terms-workflow-create` 均已在其中。
- 用户继续试用后的产品反馈：术语是否学会、复制描述是否顺手、下一版范围（v0.2 最小 Agent 桥接优先；Create 原型 / Imitate 仍后置）。
- 已知契约行为：通用页的纯标题（如 impeccable.style 的 Heading）因没有 design-pattern 证据仍带 `?`，面板同时展示「元素语义：标题 · Heading（高置信度）」。

## 6. Codex 独立复核反馈处理（2026-12-27）

Codex 在 `codex/v0.2-agent-bridge-draft`（`179b35a`）的 06 复核记录中指出：`validateAnswer` 会放过缺少 `verdict.confidence`、`observedFacts`、`explanation`、`sources` 等字段的不完整答案。已在 `main` 收紧校验并补负例：

- `verdict` 必须含 `termId`（字符串或 null）、`zh`、`en` 与枚举内 `confidence`（high/medium/low/unknown）
- `observedFacts` 必须为字符串数组；`explanation` 必须为字符串；`sources` 每项需含字符串 `title` / `url`
- `needsUserConfirmation` 必须为布尔值，且与是否有 `suggestedTermEntry` 一致
- `suggestedTermEntry` 增加 `schemaVersion: '0.1'` 校验
- Codex 的独立样例 `warm-hero-canvas-review-answer.json` 通过严格校验

## 7. 文件

- 扩展：`extension/manifest.json`、`background.js`、`src/{sites,terms.data,terms,evidence,rules,content}.js`、`scripts/build-terms.mjs`、`README.md`
- 测试：`tests/rules.test.cjs`
- Codex 交付：`terms/`、`agent-workflow/`、`create-research/`
