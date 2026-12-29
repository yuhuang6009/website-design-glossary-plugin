(() => {
  const DTL = (globalThis.__DTL = globalThis.__DTL || {});

  const SCENES = ['Golden Hour', 'Still Water', 'Deep Woods', 'Quiet Dawn'];
  const SCENE_SET = new Set(SCENES);
  const LANG_SET = new Set(['EN', 'CN']);
  const SIDEBAR_CLASS = /(?:^|[-_])(sidebar|side-nav|sidenav|side_nav)(?:$|[-_])/i;
  const BREADCRUMB_NAME = /(?:breadcrumb|面包屑|路径导航|当前位置|you are here)/i;
  const PAGINATION_NAME = /(?:pagination|pager|分页|页码)/i;
  const PAGINATION_CLASS = /(?:^|[-_])(pagination|pager|paging)(?:$|[-_])/i;
  const PAGE_NUMBER = /^(?:\d{1,3}|第\s*\d+\s*页)$/;
  const PREV_NEXT = /^(?:prev(?:ious)?|next|上一页|下一页|上页|下页|前[一]?页|后[一]?页|«|»|‹|›|<|>|←|→)$/i;

  function labelOf(termId) {
    const t = DTL.termById ? DTL.termById(termId) : null;
    return t ? { zh: t.zh, en: t.en } : { zh: termId, en: termId };
  }

  function makeCandidate(termId, kind, confidence, reason, evidenceRefs, scope) {
    const l = labelOf(termId);
    return {
      termId,
      kind,
      labelZh: l.zh,
      labelEn: l.en,
      confidence,
      reason,
      evidenceRefs,
      ...(scope ? { scope } : {}),
    };
  }

  function matchesBinding(b, ev) {
    if (!b || !b.anchor) return false;
    const page = ev.page || {};
    if (b.pageKey !== undefined && b.pageKey !== null) {
      if (b.pageKey !== `${page.origin || ''}${page.path || ''}`) return false;
    }
    if ((b.siteId ?? null) !== (page.siteId ?? null)) return false;
    if ((b.hashRoute ?? null) !== (page.hashRoute ?? null)) return false;
    const a = b.anchor;
    if (a.tag && a.tag !== ev.target.tag) return false;
    if ((a.explicitRole ?? null) !== (ev.target.explicitRole ?? null)) return false;
    if (a.nameHint !== undefined && a.nameHint !== null && a.nameHint !== ev.target.nameHint) return false;
    return true;
  }

  function evaluate(ev, opts = {}) {
    if (!ev || !ev.target) return { candidates: [], designDecision: 'unknown' };
    const userTerms = opts.userTerms || [];
    const bindings = opts.bindings || [];
    const t = ev.target;
    const f = ev.facts || {};
    const page = ev.page || {};
    const site = page.siteId || null;
    const route = page.hashRoute || null;
    const name = (t.nameHint || '').trim();
    const cls = t.classes || [];
    const attrs = t.attrs || {};
    const anc = ev.ancestors || [];
    const ancRoles = anc.map(a => a.role);
    const ancHasClass = c => anc.some(a => (a.classes || []).includes(c));

    const bindingPatterns = [];
    const projectPatterns = [];
    const genericPatterns = [];
    const element = [];

    // 0) 本地已确认词条（锚点绑定）
    for (const b of bindings) {
      if (!matchesBinding(b, ev)) continue;
      const term = userTerms.find(x => x && x.id === b.termId);
      if (!term) continue;
      bindingPatterns.push({
        termId: term.id,
        kind: 'design-pattern',
        labelZh: term.zh,
        labelEn: term.en,
        confidence: 'high',
        reason: '本地锚点绑定：用户已确认的本地词条。',
        evidenceRefs: [`binding:${term.id}`],
        scope: term.scope ? 'project' : 'generic',
      });
    }

    // 1) 元素语义（generic element-semantics）
    if (t.explicitRole === 'tab') {
      element.push(makeCandidate('tab', 'element-semantics', 'high', '元素显式 role=tab。', ['target.explicitRole:tab']));
    } else if (t.tag === 'button') {
      element.push(makeCandidate('button', 'element-semantics', 'high', '原生 <button>，隐式 role = button。', ['target.tag:button']));
    } else if (t.explicitRole === 'button') {
      element.push(makeCandidate('button', 'element-semantics', 'high', '元素显式 role=button。', ['target.explicitRole:button']));
    }
    if (t.tag === 'a' && f.hasHref && (!t.explicitRole || t.explicitRole === 'link')) {
      element.push(makeCandidate('link', 'element-semantics', 'high', '<a href> 超链接，隐式 role = link。', ['target.tag:a', 'facts.hasHref:true']));
    }
    if (t.tag === 'canvas') {
      element.push(makeCandidate('canvas', 'element-semantics', 'high', '命中 <canvas> 节点；内部绘制对象无法从 DOM 读取，只能标注整张画布。', ['target.tag:canvas', 'facts.boundary:canvas']));
    }
    if (/^h[1-6]$/.test(t.tag)) {
      element.push(makeCandidate('heading', 'element-semantics', 'high', `<${t.tag}> 标题元素。`, [`target.tag:${t.tag}`]));
    }
    if (t.tag === 'nav') {
      element.push(makeCandidate('navigation', 'element-semantics', 'high', '<nav> 导航地标。', ['target.tag:nav']));
    }
    if (['input', 'textarea', 'select'].includes(t.tag)) {
      element.push(makeCandidate('input', 'element-semantics', 'high', `<${t.tag}> 表单控件。`, [`target.tag:${t.tag}`]));
    }

    // 2) 通用设计模式
    let tabsFound = false;
    if (t.explicitRole === 'tab') {
      tabsFound = true;
      const refs = ['target.explicitRole:tab'];
      let conf = 'medium';
      let reason = '元素显式 role=tab，但当前证据里祖先没有 role=tablist；Tabs 模式证据不完整。';
      if (ancRoles[0] === 'tablist') {
        conf = 'high';
        reason =
          'target 显式 role=tab 且位于 role=tablist 容器内' +
          (attrs.ariaSelected !== undefined ? '；存在 aria-selected' : '') +
          (attrs.ariaControls ? '；存在 aria-controls 引用' : '') +
          '。当前证据未包含关联的 tabpanel 本身。';
        refs.push('ancestors[0].role:tablist');
        if (attrs.ariaSelected !== undefined) refs.push(`target.attrs.ariaSelected:${attrs.ariaSelected}`);
        if (attrs.ariaControls) refs.push('target.attrs.ariaControls:true');
      }
      genericPatterns.push(makeCandidate('tabs-pattern', 'design-pattern', conf, reason, refs, 'generic'));
    } else if (t.explicitRole === 'tablist') {
      tabsFound = true;
      genericPatterns.push(
        makeCandidate('tabs-pattern', 'design-pattern', 'high', '容器显式 role=tablist，作为标签页（Tabs）的容器角色。', ['target.explicitRole:tablist'], 'generic'),
      );
    }
    if (!tabsFound && cls.some(c => /^tabs?($|[-_])/i.test(c))) {
      genericPatterns.push({
        termId: 'tab',
        kind: 'design-pattern',
        labelZh: '标签页？（候选）',
        labelEn: 'Tab? (candidate)',
        confidence: 'low',
        reason: 'class 名像 tab，但元素无 role=tab、无 aria-selected，父级也无 role=tablist；当前证据里未提供关联的 tablist/tabpanel 语义，仅样式线索不足以确认。',
        evidenceRefs: ['target.classes:tab', '缺少:role=tab', '缺少:aria-selected'],
        scope: 'generic',
      });
    }

    if (t.tag === 'a' && f.hasHref && !t.textExcerpt && t.nameHint) {
      genericPatterns.push(
        makeCandidate(
          'icon-only-link',
          'design-pattern',
          'high',
          'a[href] 无可见文字、有可读名称，符合图标外链特征。',
          ['target.tag:a', 'facts.hasHref:true', 'target.nameHint'],
          'generic',
        ),
      );
    }
    if ((f.directIconLinkCount || 0) >= 2) {
      genericPatterns.push(
        makeCandidate(
          'icon-link-group',
          'design-pattern',
          'high',
          `容器直属 ${f.directIconLinkCount} 个图标外链（a[href]、无可见文字、有可读名称）。`,
          [`facts.directIconLinkCount:${f.directIconLinkCount}`],
          'generic',
        ),
      );
    }

    const isNavTarget = t.tag === 'nav' || t.explicitRole === 'navigation' || t.implicitRole === 'navigation';
    const isButtonTarget = t.tag === 'button' || t.explicitRole === 'button' || t.implicitRole === 'button';
    const isHeadingTarget = /^h[1-6]$/.test(t.tag) || t.explicitRole === 'heading' || t.implicitRole === 'heading';
    const isAsideTarget = t.tag === 'aside' || t.explicitRole === 'complementary';
    const inAside = anc.some(a => a.tag === 'aside' || a.role === 'complementary');
    const hints = Array.isArray(f.descendantNameHints) ? f.descendantNameHints.map(h => String(h || '').trim()) : [];
    const numericHints = hints.filter(h => PAGE_NUMBER.test(h)).length;
    const prevNextHints = hints.filter(h => PREV_NEXT.test(h)).length;
    const descendantLinks = f.descendantLinkCount || 0;
    const descendantButtons = f.descendantButtonCount || 0;

    if (isNavTarget && inAside) {
      genericPatterns.push(
        makeCandidate(
          'sidebar-navigation',
          'design-pattern',
          'high',
          'nav / navigation 地标位于 aside 或 complementary 容器内。',
          ['target.role:navigation', 'ancestors[].tag:aside', 'rule:sidebar-navigation'],
          'generic',
        ),
      );
    } else if (isAsideTarget && (f.descendantNavCount || 0) >= 1) {
      genericPatterns.push(
        makeCandidate(
          'sidebar-navigation',
          'design-pattern',
          'high',
          'aside / complementary 容器内包含 nav 导航地标。',
          ['target.tag:aside', `facts.descendantNavCount:${f.descendantNavCount}`, 'rule:sidebar-navigation'],
          'generic',
        ),
      );
    } else if (isNavTarget && cls.some(c => SIDEBAR_CLASS.test(c))) {
      genericPatterns.push(
        makeCandidate(
          'sidebar-navigation',
          'design-pattern',
          'medium',
          'nav 的 class 含 sidebar / side-nav 线索，但祖先没有 aside / complementary 地标。',
          ['target.classes:sidebar', 'rule:sidebar-navigation'],
          'generic',
        ),
      );
    }

    if (isNavTarget && BREADCRUMB_NAME.test(name)) {
      genericPatterns.push(
        makeCandidate(
          'breadcrumb',
          'design-pattern',
          'high',
          'nav 的可读区域名指明面包屑 / 路径导航。',
          ['target.nameHint:breadcrumb', 'rule:breadcrumb-name'],
          'generic',
        ),
      );
    } else if (isNavTarget && f.hasAriaCurrent && descendantLinks >= 2 && numericHints < 2 && prevNextHints === 0 && !PAGINATION_NAME.test(name)) {
      genericPatterns.push(
        makeCandidate(
          'breadcrumb',
          'design-pattern',
          'low',
          'nav 内有多个链接和 aria-current，但缺少面包屑区域名；只作候选。',
          ['facts.hasAriaCurrent:true', `facts.descendantLinkCount:${descendantLinks}`, 'rule:breadcrumb-candidate'],
          'generic',
        ),
      );
    }

    const pagerClass = cls.some(c => PAGINATION_CLASS.test(c));
    if (isNavTarget && (PAGINATION_NAME.test(name) || pagerClass)) {
      genericPatterns.push(
        makeCandidate(
          'pagination',
          'design-pattern',
          'high',
          'nav 的可读区域名或 class 指明分页导航。',
          ['target.nameHint:pagination', ...(pagerClass ? ['target.classes:pagination'] : []), 'rule:pagination-name'],
          'generic',
        ),
      );
    } else if (isNavTarget && numericHints >= 2 && (prevNextHints >= 1 || f.hasAriaCurrent)) {
      genericPatterns.push(
        makeCandidate(
          'pagination',
          'design-pattern',
          'high',
          `nav 内含 ${numericHints} 个页码链接/按钮，并有上一页/下一页或当前页标记。`,
          [
            `facts.descendantNameHints:${numericHints}`,
            ...(prevNextHints ? ['facts.descendantNameHints:prev-next'] : []),
            ...(f.hasAriaCurrent ? ['facts.hasAriaCurrent:true'] : []),
            'rule:pagination-pages',
          ],
          'generic',
        ),
      );
    } else if (isNavTarget && numericHints >= 2) {
      genericPatterns.push(
        makeCandidate(
          'pagination',
          'design-pattern',
          'medium',
          `nav 内含 ${numericHints} 个疑似页码，但缺少上一页/下一页或当前页标记。`,
          [`facts.descendantNameHints:${numericHints}`, 'rule:pagination-pages'],
          'generic',
        ),
      );
    } else if (isNavTarget && prevNextHints >= 1) {
      genericPatterns.push(
        makeCandidate(
          'pagination',
          'design-pattern',
          'low',
          'nav 内只有上一页/下一页类链接，可能是分页或图集翻页，仅作候选。',
          ['facts.descendantNameHints:prev-next', 'rule:pagination-prev-next'],
          'generic',
        ),
      );
    } else if (!isNavTarget && numericHints >= 2 && (prevNextHints >= 1 || f.hasAriaCurrent)) {
      genericPatterns.push(
        makeCandidate(
          'pagination',
          'design-pattern',
          'medium',
          `容器内含 ${numericHints} 个页码链接/按钮和上一页/下一页或当前页标记，但不是 nav 地标。`,
          ['facts.descendantNameHints', 'rule:pagination-pages'],
          'generic',
        ),
      );
    }

    const popupCue =
      attrs.ariaExpanded !== undefined ||
      attrs.ariaControls === true ||
      (typeof f.ariaHaspopup === 'string' && ['true', 'menu', 'listbox', 'tree', 'grid', 'dialog'].includes(f.ariaHaspopup));
    if (t.explicitRole === 'combobox') {
      genericPatterns.push(
        makeCandidate(
          'combobox',
          'design-pattern',
          popupCue ? 'high' : 'medium',
          popupCue ? '元素显式 role=combobox，并有展开或弹层关联线索。' : '元素显式 role=combobox，但当前证据里没有展开或弹层线索。',
          [
            'target.explicitRole:combobox',
            ...(attrs.ariaExpanded !== undefined ? ['target.attrs.ariaExpanded'] : []),
            ...(attrs.ariaControls ? ['target.attrs.ariaControls'] : []),
            ...(typeof f.ariaHaspopup === 'string' ? [`facts.ariaHaspopup:${f.ariaHaspopup}`] : []),
            'rule:combobox-role',
          ],
          'generic',
        ),
      );
    } else if (
      (t.tag === 'input' || t.tag === 'button' || t.explicitRole === 'button') &&
      typeof f.ariaHaspopup === 'string' &&
      ['listbox', 'grid', 'tree', 'dialog'].includes(f.ariaHaspopup) &&
      attrs.ariaExpanded !== undefined
    ) {
      genericPatterns.push(
        makeCandidate(
          'combobox',
          'design-pattern',
          'medium',
          '输入/按钮带 aria-haspopup 弹层线索和 aria-expanded，但未显式声明 role=combobox。',
          [`facts.ariaHaspopup:${f.ariaHaspopup}`, 'target.attrs.ariaExpanded', 'rule:combobox-popup'],
          'generic',
        ),
      );
    }

    const expandedInGroup = (anc[0] && (anc[0].expandedButtonCount || 0) >= 2) || (anc[1] && (anc[1].expandedButtonCount || 0) >= 2);
    if (isButtonTarget && (attrs.ariaExpanded !== undefined || attrs.ariaControls === true) && expandedInGroup) {
      genericPatterns.push(
        makeCandidate(
          'accordion',
          'design-pattern',
          attrs.ariaExpanded !== undefined ? 'high' : 'medium',
          '按钮位于包含多个 aria-expanded 按钮的容器内，符合手风琴的一项。',
          [
            'target.attrs.ariaExpanded',
            ...(attrs.ariaControls ? ['target.attrs.ariaControls'] : []),
            'ancestors[].expandedButtonCount>=2',
            'rule:accordion-group',
          ],
          'generic',
        ),
      );
    }
    if (!isButtonTarget && (f.descendantExpandedButtonCount || 0) >= 2) {
      genericPatterns.push(
        makeCandidate(
          'accordion',
          'design-pattern',
          'high',
          `容器内包含 ${f.descendantExpandedButtonCount} 个带 aria-expanded 的按钮，符合手风琴容器。`,
          [`facts.descendantExpandedButtonCount:${f.descendantExpandedButtonCount}`, 'rule:accordion-group'],
          'generic',
        ),
      );
    }

    const isInteractiveTarget = isButtonTarget || t.explicitRole === 'link' || (t.tag === 'a' && f.hasHref);
    const sameClassSiblings = f.sameClassSiblingCount || 0;
    const sameSiblings = sameClassSiblings + ((t.tag === 'article' || t.tag === 'li') ? f.sameTagSiblingCount || 0 : 0);
    const explicitCardSection = t.tag === 'section' && Array.isArray(t.classes) && t.classes.some(name => /card|tile/i.test(String(name)));

    // 2b) 页面结构：页头 / 首屏 / 内容区块 / 主行动入口
    const isHeaderLandmark = t.tag === 'header' || t.explicitRole === 'banner' || t.implicitRole === 'banner';
    if (isHeaderLandmark && !isInteractiveTarget) {
      const hasNav = (f.descendantNavCount || 0) >= 1;
      genericPatterns.push(
        makeCandidate(
          'header',
          'design-pattern',
          hasNav ? 'high' : 'medium',
          hasNav
            ? '页面级 <header> 地标，内部包含导航，承载站点身份与主要入口。'
            : '<header> 地标；未发现导航，需结合页面上下文核对是否为页面页头。',
          ['target.tag:header', ...(hasNav ? ['facts.descendantNavCount>=1'] : []), 'rule:header-landmark'],
          'generic',
        ),
      );
    }

    const topPx = typeof f.documentTopPx === 'number' ? f.documentTopPx : null;
    const targetHeight = t.rect && typeof t.rect.height === 'number' ? t.rect.height : 0;
    const actionCount = (f.descendantLinkCount || 0) + (f.descendantButtonCount || 0);
    const heroTarget =
      ['section', 'div'].includes(t.tag) &&
      !isInteractiveTarget &&
      !isHeadingTarget &&
      !isNavTarget &&
      !['header', 'nav', 'footer', 'aside'].includes(f.landmark || '') &&
      (f.descendantH1Count || 0) >= 1 &&
      actionCount >= 1 &&
      topPx !== null &&
      topPx <= 320 &&
      targetHeight >= 280;
    if (heroTarget) {
      genericPatterns.push(
        makeCandidate(
          'hero',
          'design-pattern',
          'high',
          `页面开头的主内容区域：包含 ${f.descendantH1Count} 个主标题与行动入口，距文档顶部约 ${Math.round(topPx)}px、高度约 ${Math.round(targetHeight)}px。`,
          [
            'facts.descendantH1Count>=1',
            'facts.descendantLinkCount+descendantButtonCount>=1',
            `facts.documentTopPx<=320`,
            'target.rect.height>=280',
            'rule:hero-top',
          ],
          'generic',
        ),
      );
    } else if (
      t.tag === 'section' &&
      !isInteractiveTarget &&
      !isHeadingTarget &&
      !isNavTarget &&
      !explicitCardSection &&
      (f.descendantHeadingCount || 0) >= 1
    ) {
      genericPatterns.push(
        makeCandidate(
          'section',
          'design-pattern',
          'high',
          '<section> 元素内含标题，围绕同一主题组织内容。',
          ['target.tag:section', 'facts.descendantHeadingCount>=1', 'rule:section-heading'],
          'generic',
        ),
      );
    }

    const actionTarget = isButtonTarget || (t.tag === 'a' && f.hasHref) || t.explicitRole === 'link';
    const inHeroHeading = anc.some(a => (a.h1Count || 0) > 0);
    const insideArticle = anc.some(a => a.tag === 'article' || a.role === 'article');
    const ctaClass = cls.some(c => /(?:^|[-_])(cta|primary-cta|main-cta|hero-cta)(?:$|[-_])/i.test(String(c)));
    const inExcludedLandmark = ['header', 'nav', 'footer'].includes(f.landmark || '');
    const inHeadingWrapper = anc[0] && /^h[1-6]$/.test(anc[0].tag);
    if (actionTarget && !insideArticle && name && inHeroHeading && !inExcludedLandmark && !inHeadingWrapper) {
      const soleAction = Boolean(anc[0] && anc[0].directActionCount === 1);
      const confidence = ctaClass || soleAction ? 'high' : 'medium';
      genericPatterns.push(
        makeCandidate(
          'primary-cta',
          'design-pattern',
          confidence,
          ctaClass
            ? '位于主标题区块内、带主行动命名/样式的行动入口。'
            : soleAction
              ? '位于主标题区块内且是所在行动组里的唯一入口。'
              : '位于主标题区块内的行动入口；需结合页面目标与相邻操作核对优先级。',
          [
            'ancestors[].h1Count>=1',
            ...(ctaClass ? ['target.classes:cta'] : []),
            ...(soleAction ? ['ancestors[0].directActionCount:1'] : []),
            'rule:primary-cta-in-hero',
          ],
          'generic',
        ),
      );
    }

    if (
      (['article', 'li', 'div'].includes(t.tag) || explicitCardSection) &&
      !isInteractiveTarget &&
      !isHeadingTarget &&
      !isNavTarget &&
      sameSiblings >= 1 &&
      (f.descendantHeadingCount || 0) >= 1 &&
      descendantLinks + descendantButtons >= 1
    ) {
      const strong = (t.tag === 'article' || t.explicitRole === 'article') && sameSiblings >= 1;
      genericPatterns.push(
        makeCandidate(
          'card',
          'design-pattern',
          strong ? 'high' : 'medium',
          strong ? '一组重复的 article 内容块，每个块内有标题与入口链接/按钮。' : '同类兄弟容器内包含标题与入口链接/按钮，符合卡片结构；按候选展示。',
          [
            'facts.sameClassSiblingCount',
            ...((t.tag === 'article' || t.tag === 'li') && f.sameTagSiblingCount ? ['facts.sameTagSiblingCount'] : []),
            'facts.descendantHeadingCount>=1',
            `facts.descendantLinkCount:${descendantLinks}`,
            ...(descendantButtons ? [`facts.descendantButtonCount:${descendantButtons}`] : []),
            'rule:card-repeat',
          ],
          'generic',
        ),
      );
    }

    // 3) 站点项目规则
    if (site === 'warm-even-in-winter' && route === '#/') {
      if (t.tag === 'button' && anc[0] && anc[0].directButtonCount === 4 && f.siblingCount === 3 && SCENE_SET.has(name)) {
        projectPatterns.push(
          makeCandidate(
            'scene-switcher-button',
            'design-pattern',
            'high',
            '站点 = warm-even-in-winter；路由 #/；target 是 button；父级直属按钮 = 4；目标同级元素 = 3；文本属于场景集合。',
            [
              'page.siteId:warm-even-in-winter',
              'page.hashRoute:#/',
              'target.tag:button',
              'ancestors[0].directButtonCount:4',
              'facts.siblingCount:3',
              'rule:warm-home-scene-switcher',
            ],
            'project',
          ),
        );
      }
      const hints = f.childNameHints;
      if (f.directButtonCount === 4 && Array.isArray(hints) && hints.length === 4 && hints.every(x => SCENE_SET.has(x))) {
        projectPatterns.push(
          makeCandidate(
            'scene-switcher',
            'design-pattern',
            'high',
            '站点 = warm-even-in-winter；路由 #/；容器直属 4 个按钮；按钮名称属于场景集合。',
            [
              'page.siteId:warm-even-in-winter',
              'page.hashRoute:#/',
              'facts.directButtonCount:4',
              'facts.childNameHints',
              'rule:warm-home-scene-switcher',
            ],
            'project',
          ),
        );
      }
    }

    if (site === 'anno-paper' && route === '#/') {
      if (
        t.tag === 'button' &&
        attrs.ariaPressed !== undefined &&
        anc[0] &&
        (anc[0].classes || []).includes('lang-switch') &&
        (name === 'EN' || name === 'CN')
      ) {
        projectPatterns.push(
          makeCandidate(
            'language-option',
            'design-pattern',
            'high',
            '站点 = anno-paper；路由 #/；button 带 aria-pressed；同级按钮文本为 EN / CN；位于 masthead 的 .lang-switch 组内。',
            [
              'page.siteId:anno-paper',
              'page.hashRoute:#/',
              'target.attrs.ariaPressed:true',
              'ancestors[0].classes:lang-switch',
              'ancestors[0].directButtonCount:2',
              'rule:anno-lang-switch',
            ],
            'project',
          ),
        );
      }
      const hints = f.childNameHints;
      if (f.directButtonCount === 2 && Array.isArray(hints) && hints.length === 2 && hints.every(x => LANG_SET.has(x))) {
        projectPatterns.push(
          makeCandidate(
            'language-switcher',
            'design-pattern',
            'high',
            '站点 = anno-paper；路由 #/；容器直属 2 个按钮，名称属于语言集合 {EN, CN}。',
            ['page.siteId:anno-paper', 'page.hashRoute:#/', 'facts.directButtonCount:2', 'facts.childNameHints', 'rule:anno-lang-switch'],
            'project',
          ),
        );
      }
      if (f.inSvg && t.explicitRole === 'button' && ancHasClass('timeline-figure')) {
        projectPatterns.push(
          makeCandidate(
            'timeline-node',
            'design-pattern',
            'high',
            '站点 = anno-paper；路由 #/；SVG 内元素显式 role=button 且 tabindex=0；祖先含 .timeline-figure。',
            [
              'page.siteId:anno-paper',
              'page.hashRoute:#/',
              'facts.inSvg:true',
              'target.explicitRole:button',
              'target.attrs.tabIndex:0',
              'ancestors[].classes:timeline-figure',
              'rule:anno-timeline-node',
            ],
            'project',
          ),
        );
      }
      const timelineSvg = t.tag === 'svg' && t.explicitRole === 'group' && ancHasClass('timeline-figure');
      const timelineFigure = t.tag === 'figure' && cls.includes('timeline-figure');
      if (timelineSvg || timelineFigure) {
        projectPatterns.push(
          makeCandidate(
            'timeline',
            'design-pattern',
            'high',
            '站点 = anno-paper；路由 #/；SVG 时间线 / figure.timeline-figure 整块区域。',
            ['page.siteId:anno-paper', 'page.hashRoute:#/', 'rule:anno-timeline'],
            'project',
          ),
        );
      }
    }

    if (site === 'warm-even-in-winter' && route === '#/console') {
      if (cls.includes('glass-icon')) {
        projectPatterns.push(
          makeCandidate(
            'glass-icon-link',
            'design-pattern',
            'high',
            '站点 = warm-even-in-winter；路由 #/console；target.classes 含 glass-icon（GlassIcons 条目）。',
            ['page.siteId:warm-even-in-winter', 'page.hashRoute:#/console', 'target.classes:glass-icon', 'rule:warm-console-glass-icons'],
            'project',
          ),
        );
      }
      if (cls.includes('glass-icons')) {
        projectPatterns.push(
          makeCandidate(
            'glass-icon-group',
            'design-pattern',
            'high',
            '站点 = warm-even-in-winter；路由 #/console；target.classes 含 glass-icons（GlassIcons 容器）。',
            ['page.siteId:warm-even-in-winter', 'page.hashRoute:#/console', 'target.classes:glass-icons', 'rule:warm-console-glass-icons'],
            'project',
          ),
        );
      }
    }

    const patterns = bindingPatterns.length
      ? bindingPatterns
      : projectPatterns.length
        ? projectPatterns
        : genericPatterns;
    const high = patterns.filter(c => c.confidence === 'high');
    let designDecision = 'unknown';
    if (patterns.length === 0) designDecision = 'unknown';
    else if (high.length === 1) designDecision = 'recognized';
    else designDecision = 'ambiguous';

    return { candidates: [...patterns, ...element], designDecision };
  }

  function validateAnswer(obj) {
    const errors = [];
    if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return { ok: false, errors: ['答案不是 JSON 对象'] };
    if (obj.schemaVersion !== '0.1') errors.push('schemaVersion 必须为 "0.1"');
    if (typeof obj.requestId !== 'string' || !obj.requestId) errors.push('缺少 requestId');
    const v = obj.verdict;
    if (!v || typeof v !== 'object' || Array.isArray(v)) {
      errors.push('缺少 verdict（需含 termId / zh / en / confidence）');
    } else {
      if (!('termId' in v) || !(v.termId === null || typeof v.termId === 'string')) {
        errors.push('verdict.termId 必须为字符串或 null');
      }
      if (typeof v.zh !== 'string') errors.push('verdict.zh 必须是字符串');
      if (typeof v.en !== 'string') errors.push('verdict.en 必须是字符串');
      if (!['high', 'medium', 'low', 'unknown'].includes(v.confidence)) {
        errors.push('verdict.confidence 必须为 high / medium / low / unknown');
      }
    }
    if (!Array.isArray(obj.observedFacts) || obj.observedFacts.some(x => typeof x !== 'string')) {
      errors.push('observedFacts 必须是字符串数组');
    }
    if (typeof obj.explanation !== 'string') errors.push('缺少 explanation');
    if (!Array.isArray(obj.sources)) {
      errors.push('缺少 sources 数组');
    } else {
      for (const s of obj.sources) {
        if (!s || typeof s !== 'object' || typeof s.title !== 'string' || typeof s.url !== 'string') {
          errors.push('sources 每项需含字符串 title / url');
          break;
        }
      }
    }
    const t = obj.suggestedTermEntry;
    if (typeof obj.needsUserConfirmation !== 'boolean') {
      errors.push('needsUserConfirmation 必须是布尔值');
    } else if (t != null && obj.needsUserConfirmation !== true) {
      errors.push('有 suggestedTermEntry 时 needsUserConfirmation 必须为 true');
    } else if (t == null && obj.needsUserConfirmation !== false) {
      errors.push('无 suggestedTermEntry 时 needsUserConfirmation 必须为 false');
    }
    if (t != null) {
      if (typeof t !== 'object' || Array.isArray(t)) {
        errors.push('suggestedTermEntry 必须是对象或 null');
      } else {
        for (const k of ['id', 'zh', 'en', 'definition', 'why', 'describeForAgent', 'evidenceRule']) {
          if (typeof t[k] !== 'string' || !t[k]) errors.push(`suggestedTermEntry 缺少 ${k}`);
        }
        if (t.schemaVersion !== '0.1') errors.push('suggestedTermEntry.schemaVersion 必须为 "0.1"');
        if (!Array.isArray(t.source)) errors.push('suggestedTermEntry.source 必须是数组');
        if (!Array.isArray(t.aliases)) errors.push('suggestedTermEntry.aliases 必须是数组');
        if (!Array.isArray(t.confusedWith)) errors.push('suggestedTermEntry.confusedWith 必须是数组');
        if (t.status !== 'proposed') errors.push('suggestedTermEntry.status 必须为 "proposed"');
      }
    }
    return { ok: errors.length === 0, errors };
  }

  DTL.evaluate = evaluate;
  DTL.validateAnswer = validateAnswer;
})();
