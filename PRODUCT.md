# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

独立创作者（写作、设计、开发或综合方向）想拥有一个不像通用建站模板的个人主页，但不想从零写代码；也包括正在试用 Create 工作台的术语透镜扩展用户。

## Product Purpose

术语透镜扩展的 Create 模板工作台让用户选一套有明确视觉世界的模板，从空白区块开始搭建一页个人主页：从侧栏添加/删除/排序区块，编辑区块内容与布局，向 Agent 请求文案建议，预览并导出可离线打开的独立 HTML。成功标准是成品达到用户个人站点（warm-even-in-winter、anno-paper）的完成度，而不是把示例文案填进简单版式。

## Positioning

同一扩展里既有针对真实网页的术语学习（Live），也有面向产出的模板工作台（Create）。Create 的模板不是填好内容的 demo，而是由区块库、空白骨架和四套强风格组成的设计系统。

## Operating Context

- 运行在 Edge/Chrome MV3 扩展页 `extension/create/index.html`，从 `options.html` 进入。
- 用户先选模板风格（纸面志 / 暖冬电影 / 杂志），进入后在画布编辑，本地草稿按模板风格分别保存。
- 成品导出为单文件 HTML，不依赖扩展、网络或 Agent，可离线打开；字体以 data URI 内嵌。
- Agent 建议走复制请求 / 粘贴答案的手动闭环，默认不发送已填文字。

## Capabilities and Constraints

- 四个个人主页主题：纸面志（1-bit 纸面像素）、暖冬电影（深色电影氛围与玻璃导航）、编辑杂志（黑白编辑排版 + 冷调强调色）、潮痕索引（盐绿档案、编号作品与 `:target` 潮位签）。
- 十种可添加区块：页头、图文分栏、满屏封面、作品网格、自述、近况、引用、链接、图片、页脚；列表条目可增删排序。
- 空白骨架为默认起点；"填入示例" 可随时载入完整示例内容并撤销。
- 链接字段接受 `#本页区块`、`https://…`、`mailto:` 或直接填邮箱（自动生成 mailto 链接）。
- 导出 HTML 不包含脚本、编辑控件或未应用建议。
- 旧 `create/1` 草稿不迁移到新结构，新草稿使用独立存储键。

## Brand Commitments

- 用户明确把以下作品设为质量标尺与视觉参考：
  - `https://yuhuang6009.github.io/anno-paper`（1-bit 纸面像素）
  - `https://yuhuang6009.github.io/warm-even-in-winter`（暖冬电影感）
- 用户明确要求：进入模板时先看到空白区块，侧栏提供可添加的元素；模板本身必须达到上述参考的完成度。
- 编辑杂志风格为第三套方向：黑白编辑/杂志排版，强网格、衬线大标题、大面积留白。
- 第四套方向《潮痕索引》（`tide-index`）来自 Codex 提案：盐绿底 + 墨绿字 + 潮标黄，海岸档案与编号作品，跳到完整图版时以 `:target` 露出潮位签。

## Evidence on Hand

- 参考站点源码：`D:\Codex Project\项目开发\warm-even-in-winter`、`D:\Claude Project\learning for myself\vibecoding\anno-paper`。
- 旧 Create 首版实现与规格：`extension/create/`、`create-research/Create-实现规格.md`。
- 现有示例文案为虚构角色与作品，属于可替换的演示内容；不编造真实客户、业绩或背书。

## Product Principles

1. 模板先证明品味，再要求用户填内容。
2. 空白不是空壳：每个空白区块都应展示该设计语言下的结构、比例与提示。
3. 区块是可组合的页面单位，不把用户锁进单一长页结构。
4. 离线可用的导出是最终成品，编辑能力不能渗进成品 HTML。
5. 发送给 Agent 的内容由用户逐项授权，默认只带问题与字段白名单。

## Accessibility & Inclusion

- 键盘可访问：区块选择、侧栏按钮、弹窗、分隔线方向键调节。
- 编辑与导出都保持语义标题层级、可聚焦链接与足够对比度。
- 尊重 `prefers-reduced-motion`，装饰动效不承载信息。
