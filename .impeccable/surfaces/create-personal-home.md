# Create · personal-home templates

Mode: Experience（模板成品）；编辑工作台为 Operate。

Scope: `extension/create/` 的个人主页四套主题（纸面志 / 暖冬电影 / 编辑杂志 / 潮痕索引）与其编辑体验。阅读页不在本轮。

Confirmed brief:
- 进入模板先看到空白区块；侧栏提供可添加的元素；区块为主，区块内条目可增删。
- 达到 `yuhuang6009.github.io/anno-paper` 与 `yuhuang6009.github.io/warm-even-in-winter` 的完成度。
- 三套风格：纸面像素、暖冬电影、编辑杂志；随后按 Codex《潮痕索引》提案新增第四套 `tide-index`。
- 邮箱输入不需要 `https://` 前缀。

## Direction contract · 纸面志 Paper Ledger

THESIS: 一张用 1-bit 墨水和像素排出来的个人刊物；拒绝圆角卡片 + 柔和阴影的通用建站模板。
OWN-WORLD: 纯白纸 + 纯黑墨，无灰填充，靠抖动网点与硬边框制造层次；Silkscreen / Pixelify Sans / IBM Plex Mono / Jersey 15；2px 实线、6px 硬偏移阴影、反白标题条、像素插画；链接悬停整块反白。
STORY: 访客第一眼认出这是一个做东西的人，然后沿作品卡片进入，最后在近况和页脚找到继续联系的入口。
FIRST VIEWPORT: 左 56% 是像素眉标、像素字大标题、短简介与黑色实心主按钮；右 44% 是带标题条与硬阴影的像素画框；页头是细中线加等宽导航。
FORM: 方向由用户点名 anno-paper 整体钉住（`seed: none (pinned)`："纸面像素（anno-paper 的 1-bit 墨纸、像素/等宽字、硬边框、抖动纹理）"）。
FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance.

## Direction contract · 暖冬电影 Warm Cinema

THESIS: 把个人主页做成一部有开场镜头的冬日短片；拒绝首屏白底大标题 + 三栏卖点。
OWN-WORLD: 近黑暖色夜幕 + 琥珀灯光 + 冷雾蓝；Instrument Serif 大标题、系统无衬线正文；液体玻璃胶囊导航、圆角 20–24px 的画面、柔和光晕、细颗粒与慢速漂浮光点；内容区用大字与充足呼吸感延续电影感。
STORY: 访客先被一个安静、有温度的场景留住，再往下看见作品与作者，最后用玻璃按钮或页脚联系。
FIRST VIEWPORT: 满屏深色主视觉，SVG 冬夜场景铺满并叠暗角与暖光；左上玻璃品牌 + 右上玻璃胶囊导航；中央超大米白衬线标题、柔和简介与玻璃主按钮。
FORM: 方向由用户点名 warm-even-in-winter 整体钉住（`seed: none (pinned)`："暖冬电影感（warm-even-in-winter 的深色氛围、衬线大标题、玻璃导航；用离线 CSS/SVG 光影实现，不依赖大视频）"）。
FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance.

## Direction contract · 杂志 Folio

THESIS: 一本关于一个人的独立杂志跨页；拒绝奶油底 + 陶土红 + 小号全大写眉标的通用编辑风。
OWN-WORLD: 冷调纸白 `#f2f1ec` + 墨黑 + 群青 `#1f2bff` 强调；Bodoni Moda 高对比衬线标题、宋体正文、IBM Plex Mono 期号/索引；发丝分隔线、12 栏不对称网格、半调网点双色插画、超大页码与留白。
STORY: 访客像翻阅一本杂志：先读封面故事（作者是谁），再按编号浏览作品，在引语处停顿，最后读近况并翻到封底。
FIRST VIEWPORT: 页头是杂志报头（左品牌、右期号）；左栏是巨大的两行 Bodoni 标题 + 导语 + 下划线箭头链接，右栏是稍有下移的双色插画与图注，中间留有宽栏距。
FORM: 方向由用户选择并描述（`seed: none (pinned)`："编辑杂志（衬线大标题、强网格、大面积留白）"）。
FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance.
