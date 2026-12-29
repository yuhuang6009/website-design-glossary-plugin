(() => {
  const TEMPLATES = (globalThis.__DTL_CREATE_TEMPLATES = {});

  const streetlightSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 600" role="img" aria-label="街角路灯插画">
<defs>
<linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1e2a3a"/><stop offset="0.6" stop-color="#3b4a5f"/><stop offset="1" stop-color="#8a6f5a"/></linearGradient>
<radialGradient id="glow" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="#ffe9a8" stop-opacity="0.95"/><stop offset="0.5" stop-color="#ffcf6b" stop-opacity="0.35"/><stop offset="1" stop-color="#ffcf6b" stop-opacity="0"/></radialGradient>
</defs>
<rect width="800" height="600" fill="url(#sky)"/>
<path d="M0 470 L800 430 L800 600 L0 600 Z" fill="#232b38"/>
<path d="M0 520 L800 480 L800 600 L0 600 Z" fill="#1a212c"/>
<circle cx="560" cy="190" r="150" fill="url(#glow)"/>
<rect x="552" y="150" width="16" height="330" rx="6" fill="#0f172a"/>
<path d="M560 150 C560 110 620 110 640 130" fill="none" stroke="#0f172a" stroke-width="12" stroke-linecap="round"/>
<rect x="626" y="124" width="56" height="22" rx="10" fill="#0f172a"/>
<circle cx="654" cy="146" r="16" fill="#ffe9a8"/>
<rect x="120" y="360" width="200" height="140" rx="6" fill="#2c3646"/>
<rect x="140" y="390" width="60" height="60" rx="4" fill="#ffd98a" opacity="0.75"/>
<rect x="220" y="390" width="60" height="60" rx="4" fill="#ffd98a" opacity="0.35"/>
</svg>`;

  TEMPLATES['personal-home'] = {
    id: 'personal-home',
    version: 1,
    label: '个人主页',
    summary: '为独立创作者整理一页入口，让第一次来的人知道你在做什么，并马上找到值得看的作品。',
    blockOrder: ['masthead', 'hero-copy', 'hero-media', 'featured-work', 'now', 'footer'],
    blocks: {
      masthead: {
        kind: 'masthead',
        label: '页头',
        term: '页头 · 字标 · 导航',
        termId: 'header',
        suggestion: '优先保留访客最可能寻找的三条路径。',
        fields: {
          brand: { type: 'text', label: '字标', required: true, maxLength: 40 },
          links: {
            type: 'links',
            label: '导航链接',
            itemLabel: '链接',
            maxItems: 6,
            itemFields: {
              label: { label: '名称', required: true, maxLength: 30 },
              href: { label: '目标（#区块 或 https://）', maxLength: 300, kind: 'href' },
            },
          },
        },
        defaults: {
          brand: '周末观察所',
          links: [
            { label: '作品', href: '#featured-work' },
            { label: '近况', href: '#now' },
            { label: '联系', href: '#footer' },
          ],
        },
      },
      'hero-copy': {
        kind: 'hero-copy',
        label: '首屏文案',
        term: '首屏 · 眉题 · H1 · 简介 · 主行动',
        termId: 'hero',
        suggestion: '如果目标是看作品，把主行动指向作品区，简介只交代作者和方向。',
        fields: {
          eyebrow: { type: 'text', label: '眉题', maxLength: 60 },
          title: { type: 'text', label: '主标题（页面唯一 H1）', required: true, maxLength: 80 },
          summary: { type: 'textarea', label: '简介', maxLength: 240 },
          primaryLabel: { type: 'text', label: '主行动文案', required: true, maxLength: 30 },
          primaryTarget: { type: 'anchor', label: '主行动目标', required: true },
        },
        defaults: {
          eyebrow: '个人索引',
          title: '把日常做成小网站',
          summary: '我记录街角、夜路和偶遇的声音，也收集城市里容易被忽略的光。这里放着我做的小网站和最近在做的观察。',
          primaryLabel: '查看作品',
          primaryTarget: '#featured-work',
        },
      },
      'hero-media': {
        kind: 'hero-media',
        label: '首屏媒体',
        term: '首屏 · 媒体位 · 图注',
        termId: 'hero',
        suggestion: '让画面补足文字中的场景。若图像纯装饰，可保留空 alt。',
        fields: {
          assetId: { type: 'asset', label: '示意图', required: true },
          alt: { type: 'text', label: '替代文本', maxLength: 120 },
          caption: { type: 'text', label: '图注', maxLength: 120 },
        },
        defaults: {
          assetId: 'streetlight',
          alt: '夜色中亮着的街角路灯',
          caption: '晚班车还没来',
        },
      },
      'featured-work': {
        kind: 'featured-work',
        label: '作品区',
        term: 'H2 · 项目网格 · 项目卡片',
        termId: 'card',
        suggestion: '每个作品用一句话告诉访客会看到什么，主链接直接打开作品。',
        fields: {
          title: { type: 'text', label: '区块标题', required: true, maxLength: 40 },
          items: {
            type: 'workItems',
            label: '作品条目',
            itemLabel: '作品',
            maxItems: 8,
            idPrefix: 'work',
            itemFields: {
              title: { label: '作品名', required: true, maxLength: 60 },
              summary: { label: '一句话说明', type: 'textarea', maxLength: 160 },
              href: { label: '作品链接（https://）', maxLength: 300, kind: 'href' },
            },
          },
        },
        defaults: {
          title: '近期作品',
          items: [
            { id: 'work-1', title: '散步线路簿', summary: '把三条常走的夜间路线做成可翻阅的小册子。', href: null },
            { id: 'work-2', title: '窗边声音标本', summary: '收录窗外雨声、车流和晚风的短录音。', href: null },
            { id: 'work-3', title: '给冬天的路线图', summary: '一张标记了热饮店与避风路线的城市地图。', href: null },
          ],
        },
      },
      now: {
        kind: 'now',
        label: '近况',
        term: 'H2 · 近况列表',
        termId: 'section',
        suggestion: '使用可更新的短条目，可选保留最近更新时间。',
        fields: {
          title: { type: 'text', label: '区块标题', required: true, maxLength: 40 },
          items: {
            type: 'nowItems',
            label: '近况条目',
            itemLabel: '近况',
            maxItems: 8,
            idPrefix: 'now',
            itemFields: {
              text: { label: '短条目', required: true, maxLength: 120 },
            },
          },
        },
        defaults: {
          title: '近况',
          items: [
            { id: 'now-1', text: '正在制作线下散步地图' },
            { id: 'now-2', text: '本月记录了五条路线' },
          ],
        },
      },
      footer: {
        kind: 'footer',
        label: '页脚',
        term: '页脚 · 联系 · 外链',
        termId: 'section',
        suggestion: '保持链接的名称可读，清楚标示联系与源码入口。',
        fields: {
          links: {
            type: 'links',
            label: '页脚链接',
            itemLabel: '链接',
            maxItems: 6,
            itemFields: {
              label: { label: '名称', required: true, maxLength: 30 },
              href: { label: '目标（#区块 或 https://）', maxLength: 300, kind: 'href' },
            },
          },
        },
        defaults: {
          links: [
            { label: '邮件', href: null },
            { label: 'GitHub', href: 'https://github.com/' },
          ],
        },
      },
    },
    layoutGroups: {
      'hero-split': {
        blocks: ['hero-copy', 'hero-media'],
        minWidth: 768,
        gapPx: 32,
        defaultRatio: 60,
        minRatio: 52,
        maxRatio: 68,
        leftMinPx: 360,
        rightMinPx: 240,
      },
    },
    defaultConfig: { layout: { 'hero-split': 60, workColumns: 3 } },
    assets: {
      streetlight: { label: '街角路灯', svg: streetlightSvg },
    },
  };
})();
