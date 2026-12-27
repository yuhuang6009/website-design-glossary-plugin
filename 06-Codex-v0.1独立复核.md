# 06 · Codex 独立复核 Live v0.1

复核基线为 GitHub `main` 的 `e437682`，其中包含 `eb87e72` 的三项修复。两套仓库测试在 `main` 的工作树运行。补充验证使用相同提交的扩展代码，在 Node 的 VM 中提供测试用 DOM 和存储对象。真实 Edge 手工流程沿用 [Claude 的集成验收记录](05-Claude-集成验收.md)。

## 基线、规则与词库

| 检查 | 实际结果 |
| --- | --- |
| `node tests/rules.test.cjs` | 全部通过。包含 7 个冻结选区样例、30 条词库覆盖、脱敏、Markdown、答复校验和跨页绑定 |
| `node --test agent-workflow/verify.mjs` | 6/6 通过 |
| `extension/src/terms.data.js` 对 `terms/terms.json` | `main` 中的生成文件与构建脚本的确定性输出字节一致。本地工作副本比较时归一化换行，加载后的 30 个词条完整一致 |

## 三项修复与 v0.1 契约

| 修复 | 复核依据 | 判断 |
| --- | --- | --- |
| 捕捉页标题 | `buildEvidence` 把 `document.title` 传给 `resolvePage`。额外覆盖默认、仅授权文字、仅授权标题三种导出。前两者没有 `page.title`。仅授权标题时带上标题，`containsTitle=true`、`containsPageText=false` | 符合本地完整证据与脱敏快照的分离约定 |
| 未识别标签文案 | 用真实扩展 `positionFor` 验证空候选显示「设计用途待确认 · Unconfirmed ?」，只显示一个问号。Canvas 有高置信的元素语义时保留「Canvas 画布」与 `?` | 符合元素语义、设计用途与 `designDecision` 的分层 |
| 采用后刷新标签 | 导入合法答案时检查存储保持空。调用真实扩展的采用逻辑后，记录 `user-confirmed` 词条和本地 `pageKey`，重新判定为 `recognized`，标签立即更新。再指同一选区的规则命中新词 | 符合先确认再入库与再命中的约定 |

## 独立生成的一份答复

以 Claude 工作树的 `feedback/# 网站设计术语判定请求.md` 为输入，解析两个 JSON 块，使用当前扩展的 `buildMarkdown` 与参考格式重新渲染，归一化换行后均与原请求一致。原始反馈保留在原本的本地目录。

请求 `req-20261227-032` 选中了 Warm 首页 `.hero-desc` 里的 Canvas。选区提供画布与直接父级证据，源码进一步确认该容器启用了 WarpText。我独立生成 [首屏简介文字画布答复 JSON](agent-workflow/examples/warm-hero-canvas-review-answer.json)，将其作为限定站点与路由的 `proposed` 词条。它使用的是项目称呼，公开的项目源码链接随答复附上。

真实 `validateAnswer` 接受了该答复，并拒绝提前把词条写成 `user-confirmed` 的变体。另用 Node VM 调用扩展的真实 `importAnswer` 与 `adoptAnswer`。错误请求 ID 被导入方法拒绝，正确请求 ID 能导入；到采用时才写入测试存储，并立即刷新标签。由此验证了 Markdown 请求 → Agent 答复 → 扩展校验 → 采用与再命中的代码路径。

**补充发现。** `validateAnswer` 当前可以接受缺少 `verdict.confidence` 和 `observedFacts` 的对象，已用变体复现。本次交付的答案按完整契约填写，三项修复与此问题独立。v0.2 的桥接入口应做严格的完整校验，拒绝这种不完整答案，并把错误交给 Agent 修正后重试。
