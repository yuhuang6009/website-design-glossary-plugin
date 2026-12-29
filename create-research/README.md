# Create 模板调研

[Create 实现规格 v2](Create-实现规格.md)是当前有效规格：个人主页为四套强风格（纸面志 / 暖冬电影 / 编辑杂志 / 潮痕索引）、10 种可复用区块库与空白骨架起点，文档 schema `create/2`，Agent 手动协议 `create-request/2` / `create-answer/2`。[第四套主题提案](第四套主题提案.md)记录潮痕索引的来源与记忆点。`个人主页模板.md` 与 `阅读页模板.md` 保留为首版调研记录；个人主页 v2 的主题、区块库与示例以 `create/templates/personal-home.json` 和规格为准，阅读页仍待下一轮接入。

## 画布怎么工作

1. 选一套风格进入空白骨架；左侧页面结构与元素库可增删、排序区块，画布显示当前主题下的空白区块与占位结构；「填入示例」可载入完整示例内容（可撤销）。
2. 点选区块时右侧面板给出术语、提示、内容字段、布局控制与「请 Agent 建议」。选中状态与画布预览共用一份已提交文档；未应用建议只影响预览。
3. 向 Agent 提交模板、风格、区块 ID / 类型、当前布局、问题与字段白名单。Agent 返回 `replaceField` 建议；预览标出原值 / 新值，用户采纳后写入一次可撤销的操作。
4. 拖动或键盘调的是分栏区块内的可分配列宽或网格列数。窄屏堆叠不沿用桌面比例，切回桌面恢复；分隔线可聚焦、方向键可调、可重置、Esc 取消拖动。
5. 导出前做完整度校验（必填、列表最少条目、链接、唯一主标题区块），导出 HTML 不含脚本与编辑控件，字体内嵌、可离线打开。

## 建议的编辑意图

| 编辑动作 | 记录 | 采纳前验证 |
| --- | --- | --- |
| 改文案或语义 | 区块 ID、变更内容、现有标题级别 | 标题层级、主行动目标、长文案换行 |
| 改同排比例 | 布局组 ID、断点、比例、两列最小宽度 | 相邻列联动、宽度下限与取消操作 |
| 移动区块或增加区块 | 区块 ID、插入锚点、顺序 | 窄屏叠放、目录锚点、阅读和键盘顺序 |

这些是 Create 的模板内部数据约定。Live v0.1 词条可以给区块提供术语和表达建议；模板 ID、拖动比例和断点不需要写进 Live 的 `SelectionEvidence`。

参考：[MDN · CSS Grid](https://developer.mozilla.org/en-US/docs/Web/CSS/Guides/Grid_layout) · [W3C · Reflow](https://www.w3.org/WAI/WCAG22/Understanding/reflow.html) · [W3C · Dragging Movements](https://www.w3.org/WAI/WCAG22/Understanding/dragging-movements.html)。
