# Create 模板工作台：Agent 手动答复流程

用户在个人主页工作台选中区块、写下希望看到的改变，再复制工作台给出的 `create-request/2` 请求。工作台默认只分享模板、风格、区块类型与 ID、布局、问题和可改写字段名。用户勾选后，请求才通过 `currentText` 附上对应现值（空白字段可以是空字符串）。

## 你要做的事

1. 读取请求 JSON。`blockKind` 是区块类型（如 `hero-split`、`hero-cover`、`work-grid`、`about`、`now`、`quote`、`links`、`image`、`masthead`、`footer`）；`blockId` 是页面里这个区块实例的锚点。参考 `create/templates/personal-home.json` 中该 `blockKind` 的字段说明和长度限制，以及 `themes[themeId]` 的示例语气。
2. 只回答 `fields` 白名单里的字段。可以只改其中一部分；不要改链接、画面素材、列表结构，也不要新增字段或额外元数据。若 `blockKind` 是 `image`，还可以在 `ops` 里用 `setLayout` 调整 `aspect`（`wide` / `landscape` / `square` / `portrait`）或 `spacing`（`compact` / `normal` / `airy`），当前值见请求 `layout`，允许值见模板 `blocks.image.layout`；其它区块不要提出布局改动。
3. 返回一个可直接粘贴的 JSON 对象，`schemaVersion` 为 `create-answer/2`。将请求的 `id` 复制到 `requestId`，原样回显 `documentId`、`blockId` 和 `baseRevision`。`summary` 简要说明本次建议。文本改动用 `{ "op": "replaceField", "field": "...", "value": "..." }`，图片布局改动用 `{ "op": "setLayout", "field": "aspect" | "spacing", "value": "..." }`；每个字段（同一操作内）至多出现一次。可以参照[完整答复样例](../create/examples/create-answer.example.json)。
4. 保持用户原文的语言与语气；必填字段（`title` 等）不要给纯空白，可选字段可留空，长度不超过模板的 `maxLength`。
5. 如果 `fields` 为空或请求有异常，直接向用户说明，不要编造 JSON。若只有建议而没有可执行改动，返回 `ops: []` 即可。

## 示例

请求（节选）：

```json
{
  "schemaVersion": "create-request/2",
  "id": "create-54a5",
  "documentId": "doc-weekend-01",
  "templateId": "personal-home",
  "templateVersion": 2,
  "themeId": "paper",
  "blockId": "hero",
  "blockKind": "hero-split",
  "baseRevision": 3,
  "widthPx": 768,
  "layout": { "type": "split", "columns": 2 },
  "question": "让第一次来的访客更快明白可以去哪里看作品。",
  "fields": ["note", "title", "summary", "primaryLabel", "caption"],
  "currentText": {
    "summary": "我是一名独立网站创作者，喜欢在散步时记下走过的路线和街角的声音。",
    "primaryLabel": "查看作品"
  }
}
```

答复：

```json
{
  "schemaVersion": "create-answer/2",
  "requestId": "create-54a5",
  "documentId": "doc-weekend-01",
  "blockId": "hero",
  "baseRevision": 3,
  "summary": "把主行动具体成作品合集，保留原来的跳转目标。",
  "ops": [
    { "op": "replaceField", "field": "primaryLabel", "value": "浏览路线与声音作品" }
  ]
}
```

工作台会校验归属、修订号、白名单、必填与长度；换区块、改文档或改宽度后旧请求失效，需要用户重新生成。
