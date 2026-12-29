# Create 个人主页数据与校验

[`templates/personal-home.json`](templates/personal-home.json) 是个人主页模板 v2 数据源，依据[实现规格](../create-research/Create-实现规格.md)。[`validate.mjs`](validate.mjs) 是无运行时依赖的 ES 模块，Node 测试和扩展页共用同一份校验逻辑。字体与 SVG 画面在 `extension/create/`：`create/assets/fonts/` 是 OFL 字体源文件，构建脚本会把字体转成 data URI 写入 `extension/create/shared/fonts.data.js`。

## 模板结构（v2）

- `themes[]` 四套风格：`paper`（纸面志）、`warm`（暖冬电影）、`editorial`（编辑杂志）、`tide-index`（潮痕索引）。每套有 `assets`（可选画面）、`skeleton`（空白骨架区块实例）、`layout`（初始比例/列数/图片画幅留白）与 `sample`（「填入示例」用的完整内容）。`tide-index` 的「跳到完整图版时露出潮位签」由导出/预览模式的 CSS `:target` 实现。
- `blocks{}` 是 10 种可复用区块的**定义**：`masthead`、`hero-split`、`hero-cover`、`work-grid`、`about`、`now`、`quote`、`links`、`image`、`footer`。`fields` 生成右侧面板，`blank` 是空白值，`layout` 给分栏/网格元素约束，`heading: 1` 标记主标题区块。
- 文档（`create/2`）的 `blocks` 是 `{ id, kind, fields }` 的有序数组；`layout` 以区块 `id` 为键存 `{ ratio }`、`{ columns }` 或图片区块的 `{ aspect, spacing }`。`id` 同时作为导出锚点。
- 列表字段用 `blankItems` 控制新建 / 空白骨架时的空白条目数，`minItems` 只在完整度校验（预览 / 导出）生效。`asset` 字段的可用值来自当前主题 `assets`。
- `href` 接受本页已有区块锚点 `#id`、无凭据 `https://`、`mailto:`，或直接填邮箱地址（渲染 / 导出自动转 `mailto:`）。`http://`、`javascript:`、无效邮箱被拒绝。
- `validateDocument`（工作台结构校验）允许空白骨架（必填为空、列表为空）；`completenessErrors` 检查必填文本、列表最少条目、链接与唯一主标题区块，在预览 / 导出前使用。

扩展以 `extension/` 为加载根目录；`node extension/scripts/build-create.mjs` 会把 `validate.mjs`、模板 JSON 和字体数据复制到 `extension/create/shared/`。

## 请求与答复（v2）

`validateCreateRequest(request, template)` 与 `validateCreateAnswer(answer, { template, request, current })` 保持返回 `{ ok: true }` 或 `{ ok: false, path, message }`。

- `create-request/2`：`schemaVersion`、`id`、`documentId`、`templateId`、`templateVersion`、`themeId`、`blockId`、`blockKind`、`baseRevision`、`widthPx`、`layout`（`null`、`{ type: "split" | "grid", columns }`，或图片区块的 `{ type: "media", aspect, spacing }`）、`question`、`fields`，可选 `currentText`。
- `fields` 只列该区块类型中 `type: "text"` 且 `agentEditable: true` 的字段，至少一项且不重复。
- `currentText` 只包含用户勾选且属于 `fields` 的字段；**允许空字符串**（空白区块也可以分享“当前为空”），长度上限取模板定义。
- `create-answer/2`：`schemaVersion`、`requestId`、`documentId`、`blockId`、`baseRevision`、`summary`、`ops`。`ops` 接受 `replaceField`（文本字段须在 `fields` 白名单内且不重复；必填文本拒绝纯空白，可选文本允许空字符串）与 `setLayout`（仅图片区块：`field` 为 `aspect` 或 `spacing`，`value` 取模板 `blocks.image.layout` 中的选项，同一字段至多一次）。
- 应用前还需 `current` 匹配：`templateId`、`templateVersion`、`documentId`、`blockId`、`blockKind`、`revision === baseRevision`。

```js
import { validateCreateRequest, validateCreateAnswer } from './shared/validate.mjs';

const requestResult = validateCreateRequest(request, template);
const answerResult = validateCreateAnswer(answer, {
  template,
  request: pendingRequest,
  current: {
    templateId: document.templateId,
    templateVersion: document.templateVersion,
    documentId: document.documentId,
    blockId: selectedBlockId,
    blockKind: selectedBlockKind,
    revision: document.revision,
  },
});
```

- 两个函数只校验，不读取剪贴板、不修改对象、不渲染页面。
- 换区块、改文档、改宽度、撤销 / 重做或重新发起请求后，工作台清除旧请求与预览；草稿导入、链接选择、邮箱规范化由工作台负责。
- 页脚没有可改写字段时面板只提示手动编辑；其余区块的 `agentEditable` 文本字段均可请求。图片区块除图注文字外，还允许 Agent 用 `setLayout` 调整画幅（`wide` / `landscape` / `square` / `portrait`）与上下留白（`compact` / `normal` / `airy`）。

[请求样例](examples/create-request.example.json)、[答复样例](examples/create-answer.example.json)与规格一致；Agent 回答步骤见[手动 Create 工作流](../agent-workflow/create.md)。

在仓库根目录运行：

```bash
node --test create/tests/validate.test.mjs
node tests/create.test.cjs
```
