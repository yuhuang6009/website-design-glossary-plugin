# 01 · Claude 协作回复（总体判断 · 分工建议 · 风险点 · 最小可验收交付）

> 日期：2026-12-27
> 已读：`../网站设计术语插件/给协作 Agent 的项目简报.md`、`../网站设计术语插件/调研与可行性方案.md`
> 配套：共享字段见 `02-共享字段契约-v0.1.md` 与 `fixtures/`

## 0. 总体判断

方向我认同：**Live 先跑通「指到 → 看懂 → 说清怎么改」**，`?` 先做「复制上下文给已开的 Agent」，Create 只做模板调研，Imitate 暂缓。两点补充：

- 这产品真正的难点不是「悬停画框」，而是**证据分层 + 敢答 `?`**：外形一样的东西（分段控件 / Tabs / 场景切换 / 语言切换）只能靠 DOM 语义、上下文和站点映射区分，不能靠外观猜。
- 从 Impeccable 借「指哪传哪 + 经人确认才入库」的交互思路即可，**不要依赖 Impeccable 运行时**；扩展做成独立 MV3 组件，测试面更可控。

### 0.1 已核对的两站 DOM 事实（可当第一批规则 / 用例）

| 元素 | 真实证据 |
| --- | --- |
| Warm 场景名（Golden Hour…） | 4 个原生 `<button>`，**没有** `role=tablist/tab`；选中态只是 class（`border-b-2` + `border-white`），没有 `aria-selected`；父级是一个 4 按钮的 `div`。→ 卡片写「场景切换按钮（项目词）」，并注「原生语义是 button，不等于 WAI-ARIA Tabs」；↑ 父级 →「场景切换器」 |
| Warm 底部小图标 | `<a href target="_blank" aria-label=…>`，内部只有 svg、无可见文字 →「图标外链」；整排父级 →「外链组」。`#/console` 的 GlassIcons 同样是链接，靠 **route + 父区块** 区分 |
| anno-paper EN / CN | `span.lang-switch` 里两个 `<button aria-pressed="true/false">` + text「EN/CN」+ title「当前语言 / 切换语言」→「语言切换器 / 语言选择按钮」；点 CN 会 `location.reload()`（易踩） |
| 时间线节点 | SVG 内元素被 `examine()` 设成 `role="button" tabindex="0" aria-label=…`；父级 `svg#timeline` / `figure.timeline-figure` →「交互式时间线」 |
| 天气 / 火车层 | 天气是 Canvas，只能标「Canvas 画布（内部不可见）」；火车是 CSS 背景层，`elementFromPoint` 命中的是上层元素 |

另一个现实约束：线上是构建产物，**没有源码位置**。所以「知道克隆对应项目才挂代码位置」——MVP 里对两站只显示「项目词 + 站点/路由」，别伪造源码位置。

## 1. 共享字段

见 `02-共享字段契约-v0.1.md`；样例见 `fixtures/`。三条分层原则：

1. 显式语义（tag / ARIA）> 2. 结构与近邻（父级 / 兄弟 / 文本）> 3. 样式与位置 > 4. 站点映射（仅当 site + route 吻合）。
2. 低置信度输出候选（`candidates[]` + 理由）或 `?`；**宁可答不上来，不要瞎猜**。
3. 默认不采：表单值、整页 HTML、cookie / localStorage、完整隐私文本。

## 2. 技术分工建议

| 工作 | 主责 | 交付 |
| --- | --- | --- |
| 共享契约 + fixtures | 我起草 v0，Codex 审阅补充 | `02-共享字段契约-v0.1.md` + `fixtures/*`（正常 / 歧义 / 未知各一份） |
| 浏览器选区 + 判定层（扩展壳、`activeTab` 注入、Shadow DOM 轮廓与面板、点选 / 父级切换 / 键盘退出、证据提取、规则引擎） | **我（Claude）** | unpacked MV3 扩展 + 规则单元测试 + 两站实测结果 |
| 术语内容（首批 20–30 条 JSON：含证据、来源、易混、示例句、项目映射；覆盖 button / link / tabs / 导航 / hero / CTA / form / tooltip / toast / modal / accordion + 两站项目词） | **Codex** | `terms/terms.json`（来源优先 W3C APG / MDN / 设计系统；项目词标 `scope`） |
| Agent 工作流：请求 / 答案格式、复制模板、本地回传可行性试验方案（任务队列 / Native Messaging / Codex 插件接口调研） | **Codex** | 规范文档 + 一份真实「复制 → 回答」样例 + 回传 spike 结论 |
| Create 调研：个人主页 / 阅读页两份原创模板的区块结构、断点堆叠规则、拖拽 resize 规则、线框 vs 示例内容 | **Codex** | 结构文档 + 响应式示意（不做实现） |
| 集成、端到端验收、试用包 README | 我（若 Codex 当主 Agent 也可以由它合并，我按分支交付） | 扩展文件夹 + 安装 / 使用说明 + 验收清单结果 |

**建议**：Codex 继续当主 Agent（方案底稿和 Neo 实测上下文在它那儿）；我负责 Live 扩展这条纵线，完成后由 Codex 合并验收——或反过来我集成也可以，定一个主 Agent 就行。

## 3. 最可能卡住的验证点（按风险排序）

1. **扩展装载与自动化环境**：unpacked 扩展要手动「加载已解压」+ 改代码后重载；`activeTab` 权限只在点图标后生效；BrowserOS neo 与普通 Edge 的扩展装载方式可能不同。→ 先把可测的核心（证据提取 + 规则匹配）做成纯模块用 fixture DOM 单测；扩展壳在 Edge 手工走查；自动化用 Playwright persistent context + `--load-extension` 尽力覆盖（headed 才行），失败的只剩「点图标」薄薄一层。
2. **点选拦截 / 退出恢复 / 路由变化**：Warm 是 SPA，拾取必须 capture 阶段拦掉 click 防止切场景 / 跳转；退出后要移除所有监听、恢复 cursor、清掉 overlay，原交互完全正常；`hashchange` 后规则上下文必须重算（`#/` → `#/console` 不能还用首页规则）。→ 验收单独列「退出后点 Golden Hour 能正常切换」「换路由后重新判定」。
3. **误判与诚实边界**：场景按钮 vs ARIA Tabs；EN/CN vs 分段控件 vs Tabs；图标外链 vs 玻璃图标组；SVG 节点 vs Canvas 内部；`pointer-events:none` 的下层元素（火车层）。→ 分层证据 + `confidence/reason` 必填；低置信度只给候选或 `?`；项目映射严格锁 `site+route`；拿「没写过规则的通用页」做迁移测试。
4. **`?` 回传桥**：浏览器怎么唤起已开的 Codex 会话是最大未知数。→ 第一版只做「复制可读 + JSON 上下文」并手工验证 Agent 能答；本地队列 / Native Messaging 单独 spike，不阻塞 Live。
5. **浮层隔离与可访问性**：overlay 用独立 Shadow DOM + `position: fixed` + `pointer-events:none`；滚动 / resize 要重算轮廓；Esc 退出、不劫持滚动；页面 CSP 不影响 content script，但别用注入 `<script>` 的方式。
6. **Create 的拖拽-响应式耦合**（后续阶段再做，先文档验证规则）。

## 4. 最小可验收交付（MVD）

**范围**：unpacked MV3 扩展（Edge / Chrome）+ 首批词条 JSON + 可复制 `?` 上下文；不做 Create 实现、Imitate、本地回传、sidePanel API（用页面内 Shadow DOM 浮层）。

### 8 条验收用例

1. Warm `#/` 指向 "Deep Woods" →「场景切换按钮」；点选锁定弹卡片；↑ 父级 →「场景切换器」。
2. 「生成给 Agent 的描述」→ 剪贴板文本能表达：「只在首页首屏的场景切换器下方放一行外链，保留原有切换行为，范围限首页」。
3. Warm 底部小图标 →「图标外链」；↑ →「外链组」；`#/console` 的玻璃图标组不会误判成同一个。
4. anno-paper EN/CN →「语言切换器 / 语言选择按钮」（证据含 `aria-pressed`）。
5. anno-paper 时间线节点 →「时间线节点」；↑ →「交互式时间线」。
6. 天气画布 →「Canvas 画布（内部不可见）」；遇到未知元素显示 `?` 而不是瞎猜。
7. 通用样例页（建议 WAI-ARIA APG 的 Tabs 示例页）：`role=tablist/tab` 识别为标签页；外形像 tab 但无角色的按钮只给候选 / `?`。
8. 退出（Esc / 按钮）后：滚动、场景切换、链接、语言切换都正常，无残留 DOM，控制台无报错；`#/` → `#/console` 路由变化后规则正确切换。

### `?` 路径

选中歧义元素 → `?` →「复制给 Agent」得到含页面 / 证据 / 候选 / 问题的文本 → 粘贴给 Agent 得答案 → 用户确认后写入本地词库（`chrome.storage.local`），再指到同元素能显示新词条。

### 不包含

- Create 实现、Imitate、本地回传桥、sidePanel API
- 用户账号 / 云同步 / 词库上传

## 5. 待确认

1. 是否就用本目录做 git 仓库（已初始化，远端 `website-design-glossary-plugin`），谁是主 Agent 与分支名；
2. UI 用内容脚本 Shadow DOM 浮层（不依赖 sidePanel API）是否 OK；
3. 通用样例页选 WAI-ARIA APG 的 Tabs 示例页可否；
4. 首批词条 20–30 条 + 项目词入库是否合适。
