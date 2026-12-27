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

## 4. 尚未闭环（留给下一步）

- **真实 Edge 加载解压扩展 + 工具栏点击（activeTab → scripting.executeScript 注入）**：自动冒烟用页面内 mock chrome 验证了 content script；工具栏点击这一薄层需按 `extension/README.md` 手工加载 `extension/` 实测（加载 → 点图标 → 点选 → Esc）。
- 刷新页面后 user-confirmed 词条持久化（`chrome.storage.local`）在浏览器实测中的完整走查。
- 用户试用反馈：术语是否学会、复制描述是否顺手、下一版范围。

## 5. 文件

- 扩展：`extension/manifest.json`、`background.js`、`src/{sites,terms.data,terms,evidence,rules,content}.js`、`scripts/build-terms.mjs`、`README.md`
- 测试：`tests/rules.test.cjs`
- Codex 交付：`terms/`、`agent-workflow/`、`create-research/`
