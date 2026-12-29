# 首批网站设计术语

[terms.json](terms.json) 是这一批内容的源文件，内含 34 个 v0.1 `TermEntry`。其中 26 个通用词覆盖元素语义、布局与交互，8 个项目词覆盖 Warm 首页、控制台和 anno-paper。每个词条都有中英文、口语别名、易混词、给 Agent 的描述及来源。

## 接到 Live 扩展

扩展按 `id` 查词条。`Candidate.kind` 决定这是元素语义还是设计用途。词库给候选提供名称与解释；`evidenceRule` 是给人核对的文字，实际判定仍以扩展规则为准。照样保留识别后的 `designDecision` 与 `?`。

| 选区 | 可以用的词条 |
| --- | --- |
| Warm 首页场景的单一按钮、整组 | `button` 与 `scene-switcher-button`，父级为 `scene-switcher` |
| 页脚单个图标、整组 | `icon-only-link`、`icon-link-group` |
| Warm 控制台 GlassIcons 单项、整组 | `glass-icon-link`、`glass-icon-group` |
| 纸面页头语言选项、整组 | `language-option`、`language-switcher` |
| 纸面首页时间线节点、整组 | `timeline-node`、`timeline` |
| 公开 APG 标签页、通用反例 | `tab` 与 `tabs-pattern`，反例仍可保留 `button` 和 `?` |
| Canvas 容器 | `canvas`，内部没有进一步证据时保留未知 |
| 侧边栏导航、面包屑、分页导航 | `sidebar-navigation`、`breadcrumb`、`pagination`；缺少明确区域名或页码关系时保留候选 |
| 手风琴、卡片 | `accordion` 按一组 `aria-expanded` 按钮判定，`card` 按重复容器 + 标题 + 入口判定；单个展开控件或纯样式容器保留 `?` |
| 组合框 | `combobox` 需显式 `role=combobox` 加弹层线索，普通输入框不判 |
| 页面结构术语 | `header` 按 `<header>`/banner 地标（含导航时高置信度）；`hero` 按文档靠前、含 h1 与行动入口且足够高的区块；`section` 按带标题的 `<section>`；`primary-cta` 按主标题区块内的行动入口（带主行动样式或为所在行动组唯一入口时高置信度） |

打包扩展时，可把这一份内容打进 `extension/`，替换当前 `extension/src/terms.js` 中的临时内置词表供 `termById` 使用。仓库的 `terms.json` 作为维护入口，用户确认的新词条继续留在扩展的本地存储。当前目录仅交付词库数据和使用说明。

从仓库根目录运行 `node --test agent-workflow/verify.mjs`，检查词条字段、唯一 ID、来源格式和冻结选区样例的词条引用。

[下一批高频识别样例](高频识别样例.md)记录这批词条与规则的依据、正反例和后续采集线索（已接入 4 条新词与 `accordion` / `card` 规则）。Create 个人主页四套示例导出页已用真实 Live 模式扫过：页头、首屏、内容区块、主行动入口与作品卡片均能识别；`<section>` 容器不再被误判为卡片。页脚与引用暂未设专门规则，保留 `?` 供 Agent 查证。
