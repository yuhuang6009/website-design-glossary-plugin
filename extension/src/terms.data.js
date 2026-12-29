// Generated from terms/terms.json — do not edit by hand; run: node extension/scripts/build-terms.mjs
globalThis.__DTL_TERMS_DATA = [
  {
    "schemaVersion": "0.1",
    "id": "button",
    "zh": "按钮",
    "en": "Button",
    "aliases": [
      "按键",
      "操作按钮"
    ],
    "category": "controls",
    "definition": "触发一个操作的可交互控件，例如提交、关闭或切换状态。",
    "why": "原生 <button> 或明确的 button 角色能提供按钮语义。页面里的具体操作要结合周围内容或交互确认。",
    "confusedWith": [
      {
        "name": "链接",
        "en": "Link",
        "difference": "链接通常负责导航，按钮触发操作。两者的外观可以一样。"
      }
    ],
    "describeForAgent": "调整提交按钮的加载态，提交过程中禁用并保留原有提交逻辑。",
    "evidenceRule": "命中原生 button 或显式 role=button，且没有应优先采用的其他显式角色。",
    "source": [
      {
        "title": "WAI-ARIA APG · Button",
        "url": "https://www.w3.org/WAI/ARIA/apg/patterns/button/",
        "type": "standard"
      },
      {
        "title": "WAI-ARIA APG · Link",
        "url": "https://www.w3.org/WAI/ARIA/apg/patterns/link/",
        "type": "standard"
      }
    ],
    "status": "builtin"
  },
  {
    "schemaVersion": "0.1",
    "id": "link",
    "zh": "链接",
    "en": "Link",
    "aliases": [
      "超链接",
      "跳转入口"
    ],
    "category": "navigation",
    "definition": "指向其他资源、页面或当前页某个位置的可交互控件。",
    "why": "带 href 的原生 <a> 或显式 link 角色能提供链接语义。",
    "confusedWith": [
      {
        "name": "按钮",
        "en": "Button",
        "difference": "看点击后是否跟随导航目标。按钮通常执行某个动作。"
      }
    ],
    "describeForAgent": "将页脚的源码链接改到项目仓库，保留链接的可读名称。",
    "evidenceRule": "原生 a[href] 或显式 role=link。仅有 a 标签而没有 href 或相应语义时降低置信度。",
    "source": [
      {
        "title": "WAI-ARIA APG · Link",
        "url": "https://www.w3.org/WAI/ARIA/apg/patterns/link/",
        "type": "standard"
      },
      {
        "title": "MDN · HTML 链接",
        "url": "https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/a",
        "type": "mdn"
      }
    ],
    "status": "builtin"
  },
  {
    "schemaVersion": "0.1",
    "id": "icon-only-link",
    "zh": "图标链接",
    "en": "Icon-only link",
    "aliases": [
      "纯图标链接",
      "图标外链"
    ],
    "category": "navigation",
    "definition": "可见内容主要是一个图标的链接，仍需提供能让人理解其目标的名称。",
    "why": "链接语义、图标内容和名称线索分别回答能否导航、看到什么、去哪儿。",
    "confusedWith": [
      {
        "name": "图标按钮",
        "en": "Icon-only button",
        "difference": "图标按钮触发动作。图标链接指向目的地。"
      },
      {
        "name": "外链",
        "en": "External link",
        "difference": "是否外链由目标决定，图标只是视觉载体。"
      }
    ],
    "describeForAgent": "在页脚图标链接中加一个源码入口，并保留键盘聚焦和可读名称。",
    "evidenceRule": "a[href]、无可见文字、有名称提示且内含 svg/img。只在目标域名确定时称外链。",
    "source": [
      {
        "title": "WAI-ARIA APG · Link",
        "url": "https://www.w3.org/WAI/ARIA/apg/patterns/link/",
        "type": "standard"
      },
      {
        "title": "MDN · HTML 链接",
        "url": "https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/a",
        "type": "mdn"
      },
      {
        "title": "MDN · aria-label",
        "url": "https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA/Reference/Attributes/aria-label",
        "type": "mdn"
      }
    ],
    "status": "builtin"
  },
  {
    "schemaVersion": "0.1",
    "id": "header",
    "zh": "页头",
    "en": "Header",
    "aliases": [
      "页首",
      "站点顶部栏",
      "masthead"
    ],
    "category": "layout",
    "definition": "页面开始处的引导区域，一般承载站点身份与导航。",
    "why": "靠近文档根部的 header 或 banner 地标可支持页头判断，区块也可能拥有自己的 header。",
    "confusedWith": [
      {
        "name": "导航栏",
        "en": "Navigation",
        "difference": "导航栏负责提供导航路径，可以作为页头的一部分。"
      }
    ],
    "describeForAgent": "精简主页页头，只保留站名字标和最常用的导航，保留跳到正文的入口。",
    "evidenceRule": "站点级 header 或 banner，结合页面层级和品牌、导航内容。局部文章标题区按其上下文描述。",
    "source": [
      {
        "title": "MDN · HTML 页头",
        "url": "https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/header",
        "type": "mdn"
      }
    ],
    "status": "builtin"
  },
  {
    "schemaVersion": "0.1",
    "id": "navigation",
    "zh": "导航区",
    "en": "Navigation",
    "aliases": [
      "导航栏",
      "站内导航",
      "navbar"
    ],
    "category": "navigation",
    "definition": "组织一组导航链接的区域，帮助访客前往站点页面或当前页的各段。",
    "why": "nav 或 navigation 角色是结构证据，区域名可说明主导航、目录或页脚导航。",
    "confusedWith": [
      {
        "name": "菜单按钮",
        "en": "Menu button",
        "difference": "菜单按钮会触发一个菜单。导航区则是导航链接的区域。"
      }
    ],
    "describeForAgent": "在主导航里增加作品入口，同时保留移动端的可访问名称。",
    "evidenceRule": "nav 元素或显式 role=navigation。根据可读区域名和链接目标区分主导航、同页目录和页脚导航。",
    "source": [
      {
        "title": "MDN · HTML 导航区",
        "url": "https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/nav",
        "type": "mdn"
      }
    ],
    "status": "builtin"
  },
  {
    "schemaVersion": "0.1",
    "id": "sidebar-navigation",
    "zh": "侧边栏导航",
    "en": "Side navigation",
    "aliases": [
      "侧栏导航",
      "侧边导航",
      "sidebar nav"
    ],
    "category": "navigation",
    "definition": "位于页面侧边、集中列出多个栏目或页面入口的导航区域，常见于控制台和内容站点。",
    "why": "aside / complementary 地标与其中的 nav 导航共同说明它承担侧边导航用途；单看位置或样式不足以确认。",
    "confusedWith": [
      {
        "name": "导航区",
        "en": "Navigation",
        "difference": "导航区是通用的导航地标；侧边栏导航特指位于 aside 等侧边容器内、用于栏目跳转的导航。"
      },
      {
        "name": "内容区块",
        "en": "Section",
        "difference": "正文旁的文章推荐或补充内容也可能放在 aside，但没有导航链接集合时不算侧边栏导航。"
      }
    ],
    "describeForAgent": "保持控制台左侧边栏导航的栏目顺序，窄屏时折叠成抽屉。",
    "evidenceRule": "nav / role=navigation 位于 aside 或 role=complementary 内，或 aside 内包含 nav；结合可读区域名与链接集合判断。",
    "source": [
      {
        "title": "WAI-ARIA APG · Complementary landmark",
        "url": "https://www.w3.org/WAI/ARIA/apg/patterns/landmarks/examples/complementary.html",
        "type": "standard"
      },
      {
        "title": "MDN · HTML aside",
        "url": "https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/aside",
        "type": "mdn"
      }
    ],
    "status": "builtin"
  },
  {
    "schemaVersion": "0.1",
    "id": "breadcrumb",
    "zh": "面包屑导航",
    "en": "Breadcrumb",
    "aliases": [
      "面包屑",
      "层级导航",
      "路径导航"
    ],
    "category": "navigation",
    "definition": "按页面层级列出从上级到当前页面路径的一组导航链接，通常最后一项是当前页面。",
    "why": "带 Breadcrumb 等区域名的 nav、层级链接与当前页标记共同说明它是路径导航，而不是主导航或分页。",
    "confusedWith": [
      {
        "name": "分页导航",
        "en": "Pagination",
        "difference": "分页导航在多个结果页之间切换，面包屑导航表示当前页面在站点层级中的位置。"
      },
      {
        "name": "导航区",
        "en": "Navigation",
        "difference": "导航区是通用导航地标；面包屑特指层级路径导航。"
      }
    ],
    "describeForAgent": "在文章页顶部保留面包屑导航，显示从栏目到当前页面的路径。",
    "evidenceRule": "nav 的可读名称匹配 Breadcrumb / 面包屑 / 路径；仅有 aria-current 和多个链接时只给候选，分隔符本身不足以确认。",
    "source": [
      {
        "title": "WAI-ARIA APG · Breadcrumb",
        "url": "https://www.w3.org/WAI/ARIA/apg/patterns/breadcrumb/",
        "type": "standard"
      }
    ],
    "status": "builtin"
  },
  {
    "schemaVersion": "0.1",
    "id": "pagination",
    "zh": "分页导航",
    "en": "Pagination",
    "aliases": [
      "分页",
      "页码导航",
      "分页器"
    ],
    "category": "navigation",
    "definition": "用于在一组结果页或内容页之间切换的一组链接或按钮，通常标出当前页、页码或上一页/下一页。",
    "why": "带分页区域名、连续页码和上一页/下一页关系的导航集合能支持判断；章节步骤条与图集翻页只有箭头时保留候选。",
    "confusedWith": [
      {
        "name": "面包屑导航",
        "en": "Breadcrumb",
        "difference": "面包屑表示层级路径，分页在并列的结果页之间切换。"
      },
      {
        "name": "标签页（Tabs 模式）",
        "en": "Tabs pattern",
        "difference": "标签页在同一个视图内切换面板，分页会加载或跳转到不同页。"
      }
    ],
    "describeForAgent": "底部保留分页导航，显示当前页并让上一页/下一页在移动端可点。",
    "evidenceRule": "nav 的可读名称匹配 Pagination / 分页，或 nav 内包含多个页码链接并带上一页/下一页或当前页标记；只有前后箭头时仅给候选。",
    "source": [
      {
        "title": "GOV.UK Design System · Pagination",
        "url": "https://design-system.service.gov.uk/components/pagination/",
        "type": "design-system"
      }
    ],
    "status": "builtin"
  },
  {
    "schemaVersion": "0.1",
    "id": "section",
    "zh": "内容区块",
    "en": "Section",
    "aliases": [
      "区块",
      "模块"
    ],
    "category": "layout",
    "definition": "围绕同一个主题组织的一段内容，通常有标题。",
    "why": "section 元素或有名称、标题及一致主题的区域提供结构线索。",
    "confusedWith": [
      {
        "name": "卡片",
        "en": "Card",
        "difference": "卡片通常封装一个可并列浏览的条目。区块可容纳一整组卡片或其他内容。"
      }
    ],
    "describeForAgent": "在项目列表之后插入一个独立的学习记录区块，加二级标题。",
    "evidenceRule": "section 元素用于实体区块；普通容器需结合标题与内容主题判断。带名称时可进一步核对区域语义。",
    "source": [
      {
        "title": "MDN · HTML 内容区块",
        "url": "https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/section",
        "type": "mdn"
      }
    ],
    "status": "builtin"
  },
  {
    "schemaVersion": "0.1",
    "id": "hero",
    "zh": "首屏主视觉",
    "en": "Hero",
    "aliases": [
      "首屏",
      "hero 区",
      "开场区"
    ],
    "category": "layout",
    "definition": "靠近页面开头、承担主要介绍或引导任务的高显著区块。它可以包含标题、简介、图片或主要行动。",
    "why": "Hero 是页面中的设计用途，靠入口位置、标题层级和内容组织共同判断。",
    "confusedWith": [
      {
        "name": "页头",
        "en": "Header",
        "difference": "页头承载站点级入口。Hero 解释当前页面内容或邀请访客开始行动。"
      }
    ],
    "describeForAgent": "只改首页首屏，把第一句简介缩短并让主行动更容易看到。",
    "evidenceRule": "页面开头的主内容区域，结合主标题、介绍、行动或显著视觉。只有 h1 或面积很大时不足以确认。",
    "source": [
      {
        "title": "USWDS · Landing page hero 示例",
        "url": "https://designsystem.digital.gov/templates/landing-page/",
        "type": "design-system"
      },
      {
        "title": "MDN · HTML 标题级别",
        "url": "https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/Heading_Elements",
        "type": "mdn"
      }
    ],
    "status": "builtin"
  },
  {
    "schemaVersion": "0.1",
    "id": "heading",
    "zh": "标题",
    "en": "Heading",
    "aliases": [
      "区块标题",
      "主标题"
    ],
    "category": "typography",
    "definition": "标明页面或内容段落主题的文本。HTML 用 h1 至 h6 表达结构层级。",
    "why": "标题语义和级别可由元素或显式角色确认，视觉大小也可以由 CSS 独立设置。",
    "confusedWith": [
      {
        "name": "眉题",
        "en": "Eyebrow",
        "difference": "眉题补充语境，标题负责在文档里标明主题。"
      }
    ],
    "describeForAgent": "只调整正文一级标题的字重，保留它的语义级别。",
    "evidenceRule": "原生 h1–h6 或明确 heading 角色。实际级别须有原生元素或 aria-level 证据。",
    "source": [
      {
        "title": "MDN · HTML 标题级别",
        "url": "https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/Heading_Elements",
        "type": "mdn"
      }
    ],
    "status": "builtin"
  },
  {
    "schemaVersion": "0.1",
    "id": "eyebrow",
    "zh": "眉题",
    "en": "Eyebrow",
    "aliases": [
      "标题上方的小字",
      "上标题",
      "kicker"
    ],
    "category": "typography",
    "definition": "出现在主标题上方的短标签，用来补充类别、系列或内容语境。",
    "why": "同一标题组里的位置、字级和文字内容能区分眉题与标题本身。",
    "confusedWith": [
      {
        "name": "副标题",
        "en": "Subtitle",
        "difference": "副标题通常紧接主标题，并解释或展开主标题的内容。"
      }
    ],
    "describeForAgent": "把首屏眉题换成栏目名，保留主标题的级别和文字。",
    "evidenceRule": "同一标题组里位于标题之前、提供短语境的独立文本。只靠字号、颜色或位置给候选。",
    "source": [
      {
        "title": "术语手册 · 通用术语表",
        "url": "https://github.com/yuhuang6009/website-design-glossary/blob/main/03-通用术语表.md",
        "type": "project"
      },
      {
        "title": "VA.gov Design System · Typography / Eyebrow",
        "url": "https://design.va.gov/foundation/typography",
        "type": "design-system"
      }
    ],
    "status": "builtin"
  },
  {
    "schemaVersion": "0.1",
    "id": "primary-cta",
    "zh": "主行动入口",
    "en": "Primary call to action",
    "aliases": [
      "主 CTA",
      "主要操作",
      "主行动按钮"
    ],
    "category": "controls",
    "definition": "页面或区块最希望用户下一步执行的操作入口，载体可以是按钮或链接。",
    "why": "它是否主要，需要看页面目标、操作结果和同组入口的优先级。",
    "confusedWith": [
      {
        "name": "按钮",
        "en": "Button",
        "difference": "按钮是控件语义。主行动说明交互在页面中的优先级。"
      }
    ],
    "describeForAgent": "把首屏的「看作品」设为主行动入口，其余路径保留为次要链接。",
    "evidenceRule": "结合页面任务、明确动词和相邻操作对比判断。单靠颜色或尺寸不能确定主行动。",
    "source": [
      {
        "title": "GOV.UK Design System · Button",
        "url": "https://design-system.service.gov.uk/components/button/",
        "type": "design-system"
      },
      {
        "title": "USWDS · Landing page hero 示例",
        "url": "https://designsystem.digital.gov/templates/landing-page/",
        "type": "design-system"
      }
    ],
    "status": "builtin"
  },
  {
    "schemaVersion": "0.1",
    "id": "form",
    "zh": "表单",
    "en": "Form",
    "aliases": [
      "资料填写区",
      "输入提交区"
    ],
    "category": "controls",
    "definition": "由输入控件、说明和操作组成的区域，用于提交或处理一组数据。",
    "why": "form 语义及字段与提交行为的关联提供证据。单个输入框可能独立工作。",
    "confusedWith": [
      {
        "name": "输入框",
        "en": "Input",
        "difference": "输入框是字段。表单通常组织字段、错误提示和提交动作。"
      }
    ],
    "describeForAgent": "在订阅表单的邮箱字段下显示校验错误，提交逻辑保留。",
    "evidenceRule": "form 元素或 form 角色，结合标签、字段与提交动作。观察结构时避免读取实际输入值。",
    "source": [
      {
        "title": "MDN · HTML 表单",
        "url": "https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/form",
        "type": "mdn"
      }
    ],
    "status": "builtin"
  },
  {
    "schemaVersion": "0.1",
    "id": "input",
    "zh": "表单控件",
    "en": "Form control",
    "aliases": [
      "输入框",
      "输入控件",
      "选择框"
    ],
    "category": "controls",
    "definition": "让用户输入或选择值的控件，如文本框、下拉选择或复选框。",
    "why": "控件的原生元素和 type 能提供具体语义。同是 input，文本框、复选框和提交控件也要分别理解。",
    "confusedWith": [
      {
        "name": "表单",
        "en": "Form",
        "difference": "表单组织字段和提交过程。单个字段只承担当前信息的输入或选择。"
      }
    ],
    "describeForAgent": "增大邮箱输入框的触控面积，保留可读标签和原有校验。",
    "evidenceRule": "input、textarea 或 select 等控件。结合 type 与显式角色进一步区分，过滤 hidden 和按钮类输入。",
    "source": [
      {
        "title": "MDN · HTML input",
        "url": "https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/input",
        "type": "mdn"
      }
    ],
    "status": "builtin"
  },
  {
    "schemaVersion": "0.1",
    "id": "combobox",
    "zh": "组合框",
    "en": "Combobox",
    "aliases": [
      "组合输入框",
      "下拉组合框",
      "自动补全框"
    ],
    "category": "controls",
    "definition": "把文本输入或选择控件与可展开的选项弹层组合在一起的控件，常用于搜索建议或下拉选择。",
    "why": "显式 role=combobox 加上弹出状态或弹层关联能说明它可展开选项；普通文本框和样式像下拉的控件不足以确认。",
    "confusedWith": [
      {
        "name": "表单控件",
        "en": "Form control",
        "difference": "表单控件是通用输入元素语义；组合框强调可展开的选项弹层。"
      },
      {
        "name": "模态对话框",
        "en": "Modal dialog",
        "difference": "组合框的弹层附着在输入控件旁，不是独立模态窗口。"
      }
    ],
    "describeForAgent": "保留搜索建议组合框的 role=combobox 和 aria-expanded 状态，让键盘可以展开并选择建议项。",
    "evidenceRule": "元素显式声明 role=combobox，并出现 aria-expanded、aria-controls 或 aria-haspopup 等弹层线索；只有 role 时降低置信度，普通输入框不判。",
    "source": [
      {
        "title": "WAI-ARIA APG · Combobox",
        "url": "https://www.w3.org/WAI/ARIA/apg/patterns/combobox/",
        "type": "standard"
      },
      {
        "title": "MDN · ARIA combobox role",
        "url": "https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA/Reference/Roles/combobox_role",
        "type": "mdn"
      }
    ],
    "status": "builtin"
  },
  {
    "schemaVersion": "0.1",
    "id": "tooltip",
    "zh": "工具提示",
    "en": "Tooltip",
    "aliases": [
      "悬停提示",
      "提示气泡"
    ],
    "category": "feedback",
    "definition": "在触发元素悬停或聚焦时显示的简短辅助说明。",
    "why": "tooltip 角色、描述关系和触发过程可用于核对这一模式。",
    "confusedWith": [
      {
        "name": "浮出面板",
        "en": "Popover",
        "difference": "浮出面板可容纳可操作内容。工具提示通常只解释当前触发元素。"
      },
      {
        "name": "轻提示",
        "en": "Toast",
        "difference": "轻提示通常反馈事件结果，出现时不需要指向某个元素。"
      }
    ],
    "describeForAgent": "给源码图标加工具提示，要求键盘聚焦时也能读到同一句说明。",
    "evidenceRule": "role=tooltip 或已观察到的悬停/聚焦提示及其描述关系。原生 title 只记为标题提示线索。",
    "source": [
      {
        "title": "WAI-ARIA APG · Tooltip",
        "url": "https://www.w3.org/WAI/ARIA/apg/patterns/tooltip/",
        "type": "standard"
      }
    ],
    "status": "builtin"
  },
  {
    "schemaVersion": "0.1",
    "id": "toast",
    "zh": "轻提示",
    "en": "Toast",
    "aliases": [
      "短暂通知",
      "操作结果提示"
    ],
    "category": "feedback",
    "definition": "在操作或事件发生后短时显示的独立反馈，例如保存成功。",
    "why": "操作后的出现时机、自动消失和焦点表现比屏幕位置更能说明用途。",
    "confusedWith": [
      {
        "name": "工具提示",
        "en": "Tooltip",
        "difference": "工具提示依附于触发控件，目的是解释控件。"
      },
      {
        "name": "状态区",
        "en": "Status region",
        "difference": "状态区是可访问的状态更新容器。它可以常驻，也可以给轻提示提供播报。"
      }
    ],
    "describeForAgent": "保存完成后显示一条轻提示，有需要时用状态区播报，保持焦点在当前操作处。",
    "evidenceRule": "观察到事件后短暂反馈且焦点通常不迁移。role=status/alert 是播报证据，单独出现时不足以确认 Toast。",
    "source": [
      {
        "title": "Fluent 2 · Toast",
        "url": "https://fluent2.microsoft.design/components/web/react/core/toast/usage",
        "type": "design-system"
      },
      {
        "title": "MDN · status 角色",
        "url": "https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA/Reference/Roles/status_role",
        "type": "mdn"
      }
    ],
    "status": "builtin"
  },
  {
    "schemaVersion": "0.1",
    "id": "modal-dialog",
    "zh": "模态对话框",
    "en": "Modal dialog",
    "aliases": [
      "模态弹窗",
      "遮罩弹窗"
    ],
    "category": "controls",
    "definition": "临时接管当前任务的对话界面。打开时背景内容不可交互，关闭后返回原来的工作位置。",
    "why": "对话框语义、模态状态、焦点管理和背景交互共同说明其行为。",
    "confusedWith": [
      {
        "name": "浮出面板",
        "en": "Popover",
        "difference": "浮出面板可能不阻止背景交互。先观察焦点和背景行为。"
      }
    ],
    "describeForAgent": "把删除确认放进模态对话框，关闭后将焦点还给原按钮。",
    "evidenceRule": "候选依据 dialog/alertdialog 及 aria-modal，或可验证的原生模态行为。仅见遮罩不宣称已验证。",
    "source": [
      {
        "title": "WAI-ARIA APG · Dialog (Modal)",
        "url": "https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/",
        "type": "standard"
      }
    ],
    "status": "builtin"
  },
  {
    "schemaVersion": "0.1",
    "id": "accordion",
    "zh": "手风琴",
    "en": "Accordion",
    "aliases": [
      "折叠面板组",
      "展开收起列表"
    ],
    "category": "controls",
    "definition": "由一组可展开标题及其内容面板组成的界面，可按需要显示各部分内容。",
    "why": "标题、展开状态和面板关联提供证据。实现可以允许一个或多个面板同时展开。",
    "confusedWith": [
      {
        "name": "标签页",
        "en": "Tabs pattern",
        "difference": "标签页把一个选项和展示面板配对。手风琴的内容紧跟各自标题展开。"
      }
    ],
    "describeForAgent": "让常见问题手风琴默认收起，并保留每项标题的键盘操作。",
    "evidenceRule": "多个标题按钮有 aria-expanded 或等效状态，能关联合适的面板。单个展开控件可以称 disclosure。",
    "source": [
      {
        "title": "WAI-ARIA APG · Accordion",
        "url": "https://www.w3.org/WAI/ARIA/apg/patterns/accordion/",
        "type": "standard"
      }
    ],
    "status": "builtin"
  },
  {
    "schemaVersion": "0.1",
    "id": "tab",
    "zh": "标签项",
    "en": "Tab",
    "aliases": [
      "页签项",
      "标签页按钮"
    ],
    "category": "controls",
    "definition": "标签页模式里用于选择相应内容面板的单个控件。",
    "why": "明确的 tab 角色能说明控件语义，选中状态及关联面板需要分别核对。",
    "confusedWith": [
      {
        "name": "标签页模式",
        "en": "Tabs pattern",
        "difference": "tab 是一个成员，整组由标签列表和相关内容面板组成。"
      }
    ],
    "describeForAgent": "把「项目」标签项移动到标签列表第二项，保留面板对应关系和键盘顺序。",
    "evidenceRule": "显式 role=tab 作为语义证据。仅有 tab 类名或下划线按样式线索处理。",
    "source": [
      {
        "title": "WAI-ARIA APG · Tabs",
        "url": "https://www.w3.org/WAI/ARIA/apg/patterns/tabs/",
        "type": "standard"
      }
    ],
    "status": "builtin"
  },
  {
    "schemaVersion": "0.1",
    "id": "tabpanel",
    "zh": "标签内容面板",
    "en": "Tab panel",
    "aliases": [
      "页签内容区",
      "标签面板"
    ],
    "category": "content",
    "definition": "与一个标签项相联系的内容区域。选中相应标签项后，该区域作为当前面板显示。",
    "why": "明确的 tabpanel 角色与标签关联可以帮助定位需要编辑的内容区域。",
    "confusedWith": [
      {
        "name": "标签项",
        "en": "Tab",
        "difference": "Tab 是用于选择的控件，tabpanel 是呈现内容的区域。"
      }
    ],
    "describeForAgent": "只修改「项目」标签的内容面板，保留标签项和其他面板。",
    "evidenceRule": "显式 role=tabpanel；有 aria-labelledby 或与 tab 的真实关联时可说明关联对象。",
    "source": [
      {
        "title": "WAI-ARIA APG · Tabs",
        "url": "https://www.w3.org/WAI/ARIA/apg/patterns/tabs/",
        "type": "standard"
      }
    ],
    "status": "builtin"
  },
  {
    "schemaVersion": "0.1",
    "id": "tabs-pattern",
    "zh": "标签页（Tabs 模式）",
    "en": "Tabs pattern",
    "aliases": [
      "标签页",
      "页签切换",
      "tabbed interface"
    ],
    "category": "controls",
    "definition": "一组标签项与各自的面板配对，一次显示当前选中项对应的内容。",
    "why": "tablist、tab、选中状态与面板关联可共同支持判断，键盘行为要单独验证。",
    "confusedWith": [
      {
        "name": "标签式按钮组",
        "en": "Tab-like button group",
        "difference": "外观相似可作为候选。证据需要覆盖标签角色、选中状态和面板关系。"
      }
    ],
    "describeForAgent": "保留标签页的语义和键盘操作，只调整标签项与当前内容面板之间的距离。",
    "evidenceRule": "role=tab 处于 tablist，观察 aria-selected 与 aria-controls。只有存在性时不得宣称已观察到目标面板。",
    "source": [
      {
        "title": "WAI-ARIA APG · Tabs",
        "url": "https://www.w3.org/WAI/ARIA/apg/patterns/tabs/",
        "type": "standard"
      }
    ],
    "status": "builtin"
  },
  {
    "schemaVersion": "0.1",
    "id": "card",
    "zh": "卡片",
    "en": "Card",
    "aliases": [
      "内容卡",
      "条目卡片"
    ],
    "category": "layout",
    "definition": "把一个独立主题或条目聚在一起的内容容器，常可与同类条目并列展示。",
    "why": "内容边界、标题与重复结构比圆角和阴影更能说明卡片用途。",
    "confusedWith": [
      {
        "name": "内容区块",
        "en": "Section",
        "difference": "区块可能组织多张卡片，或者包含没有卡片外观的连续内容。"
      }
    ],
    "describeForAgent": "把项目卡片的标题和简述统一对齐，卡片外的栏目边距保持原样。",
    "evidenceRule": "寻找主题完整的小容器与可重复的条目结构。缺少内容关系时只给候选。",
    "source": [
      {
        "title": "USWDS · Card",
        "url": "https://designsystem.digital.gov/components/card/",
        "type": "design-system"
      }
    ],
    "status": "builtin"
  },
  {
    "schemaVersion": "0.1",
    "id": "canvas",
    "zh": "Canvas 画布",
    "en": "Canvas",
    "aliases": [
      "画布",
      "绘制区域"
    ],
    "category": "content",
    "definition": "HTML 提供的绘制区域，脚本可以在其中生成图像、图形或动画。",
    "why": "命中 canvas 能确认画布边界。像素中的图形通常不提供可直接点选的 DOM 子对象。",
    "confusedWith": [
      {
        "name": "SVG",
        "en": "Scalable Vector Graphics",
        "difference": "SVG 的图形常以独立元素存在，可以按 DOM 语义继续检查。"
      }
    ],
    "describeForAgent": "只调整天气画布的显示范围，先确认能定位到的容器和动画实现。",
    "evidenceRule": "target.tag 为 canvas 或已确认 facts.boundary=canvas，只报告画布和内部可见性限制。",
    "source": [
      {
        "title": "MDN · HTML Canvas",
        "url": "https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/canvas",
        "type": "mdn"
      },
      {
        "title": "MDN · SVG",
        "url": "https://developer.mozilla.org/en-US/docs/Web/SVG",
        "type": "mdn"
      }
    ],
    "status": "builtin"
  },
  {
    "schemaVersion": "0.1",
    "id": "scene-switcher-button",
    "zh": "场景切换按钮",
    "en": "Scene switcher button",
    "aliases": [
      "场景标签",
      "视频场景按钮"
    ],
    "category": "controls",
    "definition": "Warm 首页用来选择一个背景视频场景的单个按钮。",
    "why": "Home 的 switchVideo 更新 activeVideo，选中状态也参与首页配色。原生按钮语义与用途可以同时展示。",
    "confusedWith": [
      {
        "name": "标签项",
        "en": "Tab",
        "difference": "此控件证据指向背景场景选择。正式标签项还应检查对应的 tab 角色和面板。"
      }
    ],
    "describeForAgent": "改首页首屏的 Deep Woods 场景切换按钮，保留其触发的视频与配色。",
    "evidenceRule": "site=warm-even-in-winter、route=#/、原生 button。直属父级有四个按钮，当前名称属于站点场景名单。",
    "source": [
      {
        "title": "Warm 首页源码",
        "url": "https://github.com/yuhuang6009/warm-even-in-winter/blob/main/src/pages/Home.tsx",
        "type": "project"
      },
      {
        "title": "WAI-ARIA APG · Tabs",
        "url": "https://www.w3.org/WAI/ARIA/apg/patterns/tabs/",
        "type": "standard"
      }
    ],
    "status": "builtin",
    "scope": {
      "site": "warm-even-in-winter",
      "route": "#/"
    }
  },
  {
    "schemaVersion": "0.1",
    "id": "scene-switcher",
    "zh": "场景切换器",
    "en": "Scene switcher",
    "aliases": [
      "场景按钮组",
      "背景场景选择器"
    ],
    "category": "controls",
    "definition": "Warm 首页首屏里四个背景场景按钮组成的控件组。",
    "why": "四个已知场景作为同一组显示，各自改变首页背景视频。",
    "confusedWith": [
      {
        "name": "场景切换按钮",
        "en": "Scene switcher button",
        "difference": "按钮是组中单个场景的控件，切换器是其父容器。"
      }
    ],
    "describeForAgent": "在首页首屏场景切换器的下方添加一行外链，保留场景切换行为，修改范围限首页。",
    "evidenceRule": "site=warm-even-in-winter、route=#/。目标 facts.directButtonCount=4，且 childNameHints 对应四个场景。",
    "source": [
      {
        "title": "Warm 首页源码",
        "url": "https://github.com/yuhuang6009/warm-even-in-winter/blob/main/src/pages/Home.tsx",
        "type": "project"
      }
    ],
    "status": "builtin",
    "scope": {
      "site": "warm-even-in-winter",
      "route": "#/"
    }
  },
  {
    "schemaVersion": "0.1",
    "id": "icon-link-group",
    "zh": "图标链接组",
    "en": "Icon link group",
    "aliases": [
      "外链组",
      "图标外链行",
      "页脚图标排"
    ],
    "category": "navigation",
    "definition": "用一组图标提供多个导航目的地的区域，常见于页脚或署名区。",
    "why": "多个相关图标链接共享一个容器，各链接有独立目的地及可读名称。Warm 首页底部是一个实例。",
    "confusedWith": [
      {
        "name": "控制台玻璃外链组",
        "en": "Console glass credit links",
        "difference": "两组可链接至相同资源。按首页与控制台路由、容器和组件区分。"
      }
    ],
    "describeForAgent": "只在首页首屏底部的图标外链组追加一个入口，保持图标行的位置。",
    "evidenceRule": "目标至少有两个直属图标链接，核对 facts.directIconLinkCount 与页面上下文。区分容器和单个链接。",
    "source": [
      {
        "title": "Warm 首页源码",
        "url": "https://github.com/yuhuang6009/warm-even-in-winter/blob/main/src/pages/Home.tsx",
        "type": "project"
      },
      {
        "title": "Warm 首页与控制台的外链配置",
        "url": "https://github.com/yuhuang6009/warm-even-in-winter/blob/main/src/data/credits.tsx",
        "type": "project"
      }
    ],
    "status": "builtin"
  },
  {
    "schemaVersion": "0.1",
    "id": "glass-icon-link",
    "zh": "控制台玻璃图标链接",
    "en": "Console glass icon link",
    "aliases": [
      "玻璃图标外链",
      "单个 GlassIcons 入口"
    ],
    "category": "navigation",
    "definition": "Warm 控制台 GlassIcons 图标组中的单个链接入口。",
    "why": "控制台路由及 GlassIcons 的条目结构能确定位置，实际链接元素与目的地决定导航语义。",
    "confusedWith": [
      {
        "name": "图标链接组",
        "en": "Icon link group",
        "difference": "这个词条定位单个 GlassIcons 入口。选中父容器时可以改整组间距。"
      }
    ],
    "describeForAgent": "只改控制台玻璃图标组里的源码链接，保留其目标和可读名称。",
    "evidenceRule": "site=warm-even-in-winter、route=#/console，匹配 GlassIcons 条目结构或 .glass-icon，并结合链接语义。",
    "source": [
      {
        "title": "Warm GlassIcons 源码",
        "url": "https://github.com/yuhuang6009/warm-even-in-winter/blob/main/src/components/GlassIcons.tsx",
        "type": "project"
      }
    ],
    "scope": {
      "site": "warm-even-in-winter",
      "route": "#/console"
    },
    "status": "builtin"
  },
  {
    "schemaVersion": "0.1",
    "id": "glass-icon-group",
    "zh": "控制台玻璃图标外链组",
    "en": "Console glass credit links",
    "aliases": [
      "控制台玻璃图标",
      "GlassIcons 外链组"
    ],
    "category": "navigation",
    "definition": "Warm 控制台仪表盘底部以 GlassIcons 组件呈现的一组外链。",
    "why": "控制台路由与仪表盘容器提供范围，GlassIcons 源码提供组件身份。视觉材质可以作为补充线索。",
    "confusedWith": [
      {
        "name": "首页图标外链组",
        "en": "Home credit links",
        "difference": "首页同样有图标外链。路由和容器能定位到具体组。"
      }
    ],
    "describeForAgent": "只把控制台仪表盘底部的玻璃图标组间距调大，保持每个链接的目的地。",
    "evidenceRule": "site=warm-even-in-winter、route=#/console。核对仪表盘底部及链接结构，单凭玻璃视觉效果不命中。",
    "source": [
      {
        "title": "Warm 控制台源码",
        "url": "https://github.com/yuhuang6009/warm-even-in-winter/blob/main/src/pages/Console.tsx",
        "type": "project"
      },
      {
        "title": "Warm 首页与控制台的外链配置",
        "url": "https://github.com/yuhuang6009/warm-even-in-winter/blob/main/src/data/credits.tsx",
        "type": "project"
      }
    ],
    "status": "builtin",
    "scope": {
      "site": "warm-even-in-winter",
      "route": "#/console"
    }
  },
  {
    "schemaVersion": "0.1",
    "id": "language-option",
    "zh": "语言选择按钮",
    "en": "Language option",
    "aliases": [
      "EN/CN 按钮",
      "语言选项"
    ],
    "category": "controls",
    "definition": "纸面站页头用来选用中文或英文的单个按钮。",
    "why": "按钮名称、语言选择组与 aria-pressed 状态一起表明这是语言选项。",
    "confusedWith": [
      {
        "name": "标签项",
        "en": "Tab",
        "difference": "该按钮影响整页语言。标签页通常切换相关内容面板。"
      }
    ],
    "describeForAgent": "调整纸面页头的 CN 语言选择按钮样式，保留语言切换和当前语言状态。",
    "evidenceRule": "site=anno-paper，button 带 ariaPressed 布尔值，父级 .lang-switch 有两个直属按钮，名称为 EN 或 CN。",
    "source": [
      {
        "title": "anno-paper 交互与渲染",
        "url": "https://github.com/yuhuang6009/anno-paper/blob/main/script.js",
        "type": "project"
      },
      {
        "title": "anno-paper · 语言说明",
        "url": "https://github.com/yuhuang6009/anno-paper/blob/main/README.md",
        "type": "project"
      }
    ],
    "status": "builtin",
    "scope": {
      "site": "anno-paper"
    }
  },
  {
    "schemaVersion": "0.1",
    "id": "language-switcher",
    "zh": "语言切换器",
    "en": "Language switcher",
    "aliases": [
      "EN/CN 切换器",
      "语言选择组"
    ],
    "category": "navigation",
    "definition": "纸面站页头里切换整页显示语言的一组控件。",
    "why": "一对 EN/CN 按钮处在 .lang-switch 容器，点选后页面文本与语言状态更新。",
    "confusedWith": [
      {
        "name": "语言选择按钮",
        "en": "Language option",
        "difference": "语言切换器是整组，语言选择按钮是其中一项。"
      }
    ],
    "describeForAgent": "微调纸面站页头语言切换器的位置，保留 EN 和 CN 的操作行为。",
    "evidenceRule": "site=anno-paper，.lang-switch 容器包含两个直属按钮，名称提示为 EN 与 CN。",
    "source": [
      {
        "title": "anno-paper 交互与渲染",
        "url": "https://github.com/yuhuang6009/anno-paper/blob/main/script.js",
        "type": "project"
      },
      {
        "title": "anno-paper · 语言说明",
        "url": "https://github.com/yuhuang6009/anno-paper/blob/main/README.md",
        "type": "project"
      }
    ],
    "status": "builtin",
    "scope": {
      "site": "anno-paper"
    }
  },
  {
    "schemaVersion": "0.1",
    "id": "timeline-node",
    "zh": "时间线节点",
    "en": "Timeline node",
    "aliases": [
      "时间点",
      "时间线事件点"
    ],
    "category": "content",
    "definition": "纸面站首页 SVG 时间线上的单个阶段、习惯或里程碑入口。",
    "why": "SVG 内的按钮角色、可聚焦状态、名称和时间线父容器共同定位节点。",
    "confusedWith": [
      {
        "name": "整条时间线",
        "en": "Interactive timeline",
        "difference": "节点只对应当前条目的内容，整条时间线包含多个节点及其组织方式。"
      }
    ],
    "describeForAgent": "更新纸面首页时间线中「大二」节点的文案，保留其定位及键盘交互。",
    "evidenceRule": "site=anno-paper、route=#/，facts.inSvg=true，显式 button 角色及 tabIndex=0，祖先位于 .timeline-figure。",
    "source": [
      {
        "title": "anno-paper 页面结构",
        "url": "https://github.com/yuhuang6009/anno-paper/blob/main/index.html",
        "type": "project"
      },
      {
        "title": "anno-paper 交互与渲染",
        "url": "https://github.com/yuhuang6009/anno-paper/blob/main/script.js",
        "type": "project"
      }
    ],
    "status": "builtin",
    "scope": {
      "site": "anno-paper",
      "route": "#/"
    }
  },
  {
    "schemaVersion": "0.1",
    "id": "timeline",
    "zh": "交互式时间线",
    "en": "Interactive timeline",
    "aliases": [
      "时间线",
      "经历轴"
    ],
    "category": "content",
    "definition": "纸面站首页按时间组织阶段、习惯与里程碑的可交互图表。",
    "why": "时间线容器含可访问的 SVG 组与交互节点，图表同页面其它图形容器的用途不同。",
    "confusedWith": [
      {
        "name": "时间线节点",
        "en": "Timeline node",
        "difference": "节点是某条记录的交互入口。时间线是承载这些记录的整组。"
      }
    ],
    "describeForAgent": "保持纸面首页的互动时间线，给整组增加一段简短的键盘操作说明。",
    "evidenceRule": "site=anno-paper、route=#/。命中 .timeline-figure 或其中具时间线语义的 SVG 组，结合多个交互节点。",
    "source": [
      {
        "title": "anno-paper 页面结构",
        "url": "https://github.com/yuhuang6009/anno-paper/blob/main/index.html",
        "type": "project"
      },
      {
        "title": "anno-paper 交互与渲染",
        "url": "https://github.com/yuhuang6009/anno-paper/blob/main/script.js",
        "type": "project"
      }
    ],
    "status": "builtin",
    "scope": {
      "site": "anno-paper",
      "route": "#/"
    }
  }
];
