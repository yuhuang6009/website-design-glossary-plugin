# Create 个人主页数据与校验

[`templates/personal-home.json`](templates/personal-home.json) 是个人主页首版数据源，依据[实现规格](../create-research/Create-实现规格.md)和[个人主页调研](../create-research/个人主页模板.md)。[`validate.mjs`](validate.mjs) 是无运行时依赖的 ES 模块，Node 测试和扩展页可使用同一份校验逻辑。

## 读取模板

- 按 `blockOrder` 渲染区块。每个区块的 `kind` 选择渲染方式，`label` / `labelEn` / `hint` 用于线框与面板。`headingLevel` 是固定语义。`fields` 供编辑器生成字段，`defaults` 是对应的初始值。
- 建立草稿时深拷贝每个 `blocks[id].defaults` 到文档的 `blocks[id].fields`，深拷贝 `defaultConfig.layout` 到文档的 `layout`，生成 `documentId` 并设置 `revision: 0`。模板是只读配置。
- `text` 使用 `required` 和 `maxLength`。`list.itemFields` 描述列表项，`id` 由编辑器生成。`href` 的 `nullable: true` 允许 `null` 的占位文字，非空值应由画布校验为已有锚点或无凭据的 HTTPS 链接。`asset.options` 是内置素材标识，`streetlight` 由渲染器映射到街角路灯示意图素材，默认作为装饰图。文件中没有素材路径、网页代码或虚构的作品链接。
- `layoutGroups` 用 `blockIds` 指定成员。`hero-split` 用 `minWidthPx`、`gapPx` 和首列比例及最小宽度约束。`work-grid.breakpoints` 中的 `columns` 是从该画布宽度起可用的列数，当前值由 `defaultConfig.layout.desktopWorkColumns` 或草稿值决定。断点列表从小到大，取 `minWidthPx` 不大于画布宽度的最后一项。非布局组区块的请求使用 `layout: null`。

扩展以 `extension/` 为加载根目录，打包时需把 `validate.mjs` 和模板 JSON 复制到根目录内供工作台从同源读取，例如放在 `extension/create/shared/`。仓库根目录的 `create/` 是源文件。以下示例假定工作台模块位于 `extension/create/`，Node 测试直接读取源文件。

```js
import { validateCreateRequest, validateCreateAnswer } from './shared/validate.mjs';

const response = await fetch(new URL('./shared/personal-home.json', import.meta.url));
if (!response.ok) throw new Error('无法加载个人主页模板');
const template = await response.json();
```

## 请求与答复校验

`validateCreateRequest(request, template)` 接收已解析对象与内置可信模板。成功返回 `{ ok: true }`，错误返回 `{ ok: false, path, message }`。请求 `id` 和 `documentId` 为 1–100 个英文字母、数字、连字符或下划线。`widthPx` 为正整数，`baseRevision` 为非负整数。`question` 必填，最多 2000 个 UTF-16 代码单元，与 HTML `maxlength` 一致。

`fields` 只列当前区块中 `type: "text"` 且 `agentEditable: true` 的所需字段，至少一项且不重复。`currentText` 仅包含用户明确勾选、也在 `fields` 中的字段和值，无授权时省略它。即使某字段没随请求附上现值，Agent 也可以根据问题为该字段建议新值。像页脚一样没有可改写直属文字字段的区块，可以在面板提供提示和手动编辑入口。

`validateCreateAnswer(answer, { template, request, current })` 还需要最新待处理请求和编辑器当前状态。在粘贴导入时验证，在应用之前用实时数据再验证一次。下面的 `document` 指编辑器当前的 `CreateDocument` 对象。

```js
const requestResult = validateCreateRequest(request, template);
const answerResult = validateCreateAnswer(answer, {
  template,
  request: pendingRequest,
  current: {
    templateId: document.templateId,
    templateVersion: document.templateVersion,
    documentId: document.documentId,
    blockId: selectedBlockId,
    revision: document.revision,
  },
});
```

- `pendingRequest` 是用户最近确认发送的本地请求副本。换区块、重发、改文档、撤销或重做后，工作台立即清除旧请求和预览。即使用户后来点回相同区块，也需要重新发起请求。
- `summary` 必填，最多 500 个 UTF-16 代码单元。`ops` 只接受 `{ op: "replaceField", field, value }`，每个目标至多一次。`ops: []` 表示只有说明，没有可应用的改动。必填文字拒绝纯空白，可选文字允许空字符串。字段长度从模板读取。
- 两个函数只校验，不读取剪贴板、默认预览、修改对象或渲染页面。粘贴入口先捕获 JSON 解析错误。校验通过后在草稿副本应用 `ops` 生成预览，通过安全 DOM API 按纯文字渲染，用户点「应用」才将所有改动提交为一项撤销记录。草稿导入和链接校验由工作台负责。

[请求样例](examples/create-request.example.json)和[答复样例](examples/create-answer.example.json)与规格一致。Agent 回答步骤见[手动 Create 工作流](../agent-workflow/create.md)。

在仓库根目录运行 `node --test create/tests/validate.test.mjs`，可以验证样例往返、模板数据和输入边界。
