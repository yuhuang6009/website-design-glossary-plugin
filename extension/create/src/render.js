(() => {
  const R = (globalThis.__DTL_CREATE_RENDER = {});
  const MODEL = globalThis.__DTL_CREATE_MODEL;
  const ART = globalThis.__DTL_CREATE_ART || { assets: {}, label: id => id, svg: () => '' };
  const CSS = globalThis.__DTL_CREATE_THEME_CSS;

  const esc = v =>
    String(v == null ? '' : v).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]);

  const str = v => (v == null ? '' : String(v));
  const isBlank = v => str(v).trim() === '';

  function phText(placeholder, edit) {
    if (!edit) return '';
    return `<span class="ph">${esc(placeholder)}</span>`;
  }

  function valueOrPh(value, placeholder, edit) {
    if (!isBlank(value)) return esc(value);
    return edit ? phText(placeholder, edit) : '';
  }

  function externalAttrs(href) {
    return /^https:/i.test(href) ? ' target="_blank" rel="noreferrer"' : '';
  }

  function linkHtml(item, className, ctx) {
    const label = str(item && item.label).trim();
    if (!label && !ctx.edit) return '';
    const text = label ? esc(label) : phText('导航链接', ctx.edit);
    const href = MODEL.safeHref(item && item.href, ctx.anchors);
    if (href) {
      return `<a${className ? ` class="${className}"` : ''} href="${esc(href)}"${externalAttrs(href)}>${text}</a>`;
    }
    const classes = [className, 'plain-link'].filter(Boolean).join(' ');
    return `<span class="${classes}"${ctx.edit && !label ? ' data-ph="1"' : ''}>${text}</span>`;
  }

  function blockAttrs(block, def, ctx, extraClass = '') {
    const classes = ['block', `block-${block.kind}`, extraClass, ctx.edit && ctx.selectedBlockId === block.id ? 'is-selected' : '']
      .filter(Boolean)
      .join(' ');
    const data = ctx.edit ? ` data-block-id="${esc(block.id)}"` : '';
    return `class="${classes}"${data} id="${esc(block.id)}"`;
  }

  function tag(block, def, ctx) {
    return ctx.edit ? `<span class="dtl-block-tag">${esc(def.label)}</span>` : '';
  }

  function artBlock(assetId, alt, label) {
    const svg = ART.svg(assetId);
    const aria = isBlank(alt) ? 'aria-hidden="true"' : `role="img" aria-label="${esc(alt)}"`;
    return `<div class="art" ${aria}>${svg}</div>`;
  }

  function assetIndex(assetId, theme) {
    const index = Array.isArray(theme.assets) ? theme.assets.indexOf(assetId) : -1;
    return String((index >= 0 ? index : 0) + 1).padStart(2, '0');
  }

  function ctaHtml(label, target, ctx) {
    const hasLabel = !isBlank(label);
    if (!hasLabel && !ctx.edit) return '';
    const text = hasLabel ? esc(label) : phText('主行动文字', ctx.edit);
    const href = MODEL.safeHref(target, ctx.anchors);
    if (href) return `<a class="cta" href="${esc(href)}"${externalAttrs(href)}>${text}</a>`;
    return `<span class="cta plain">${text}</span>`;
  }

  function heroCopyFields(fields) {
    return {
      note: fields.note,
      title: fields.title,
      summary: fields.summary,
      primaryLabel: fields.primaryLabel,
      primaryTarget: fields.primaryTarget,
    };
  }

  function renderHeroLead(fields, ctx) {
    const note = valueOrPh(fields.note, '题注 / 期号', ctx.edit);
    const title = valueOrPh(fields.title, '主标题', ctx.edit);
    const summary = valueOrPh(fields.summary, '一两句介绍：你是谁、在做什么', ctx.edit);
    const cta = ctaHtml(fields.primaryLabel, fields.primaryTarget, ctx);
    return `
      ${note || ctx.edit ? `<p class="hero-note">${note || phText('题注 / 期号', ctx.edit)}</p>` : ''}
      <h1 class="hero-title">${title || phText('主标题', ctx.edit)}</h1>
      ${summary || ctx.edit ? `<p class="hero-summary">${summary || phText('一两句介绍：你是谁、在做什么', ctx.edit)}</p>` : ''}
      ${cta ? `<div class="hero-actions">${cta}</div>` : ''}
    `;
  }

  function renderHeroSplit(block, def, ctx) {
    const cfg = def.layout;
    const entry = ctx.doc.layout && ctx.doc.layout[block.id];
    const ratio = entry && typeof entry.ratio === 'number' ? entry.ratio : cfg.defaultRatio;
    const f = block.fields;
    const assetId = f.assetId;
    const caption = valueOrPh(f.caption, '图注', ctx.edit);
    const style = [
      `--split-ratio:${ratio}`,
      `--split-gap:${cfg.gapPx}px`,
      `--split-min-ratio:${cfg.minFirstRatio}`,
      `--split-max-ratio:${cfg.maxFirstRatio}`,
      `--split-min-first:${cfg.minFirstWidthPx}px`,
      `--split-min-second:${cfg.minSecondWidthPx}px`,
    ].join(';');
    const handle = ctx.edit
      ? `<div class="split-handle" role="separator" tabindex="0" aria-orientation="vertical" aria-label="调整首屏列宽" aria-valuemin="${cfg.minFirstRatio}" aria-valuemax="${cfg.maxFirstRatio}" aria-valuenow="${ratio}" data-handle="${esc(block.id)}"></div>`
      : '';
    return `<section ${blockAttrs(block, def, ctx, 'hero-split')}>
  ${tag(block, def, ctx)}
  <div class="shell">
    <div class="hero-split-grid" style="${style}" data-layout-group="split" data-split-block="${esc(block.id)}">
      <div class="hero-copy">${renderHeroLead(f, ctx)}</div>
      <figure class="hero-art-frame">
        <div class="frame-head"><span>PLATE ${assetIndex(assetId, ctx.theme)}</span><span class="frame-rule"></span><span>${esc(ART.label(assetId))}</span></div>
        ${artBlock(assetId, f.alt)}
        ${caption || ctx.edit ? `<figcaption>${caption || phText('图注', ctx.edit)}</figcaption>` : ''}
      </figure>
      ${handle}
    </div>
  </div>
</section>`;
  }

  function renderHeroCover(block, def, ctx) {
    const f = block.fields;
    const caption = valueOrPh(f.caption, '图注', ctx.edit);
    return `<section ${blockAttrs(block, def, ctx, 'hero-cover')}>
  ${tag(block, def, ctx)}
  ${artBlock(f.assetId, f.alt).replace('class="art"', 'class="art hero-cover-bg"')}
  <div class="hero-cover-glow" aria-hidden="true"></div>
  <div class="shell hero-cover-inner">
    <div class="hero-cover-copy">${renderHeroLead(f, ctx)}</div>
    ${caption || ctx.edit ? `<p class="hero-cover-caption">${caption || phText('图注', ctx.edit)}</p>` : ''}
  </div>
</section>`;
  }

  function renderWorkGrid(block, def, ctx) {
    const f = block.fields;
    const cols = MODEL.gridColumns(ctx.template, block, ctx.doc.layout && ctx.doc.layout[block.id], ctx.widthPx);
    const items = Array.isArray(f.items) ? f.items : [];
    const cards = items.map(item => {
      const href = MODEL.safeHref(item.href, ctx.anchors);
      const titleText = valueOrPh(item.title, '作品名', ctx.edit);
      const title = href
        ? `<a href="${esc(href)}"${externalAttrs(href)}>${titleText || phText('作品名', ctx.edit)}</a>`
        : titleText || phText('作品名', ctx.edit);
      const summary = valueOrPh(item.summary, '一句话说明访客会看到什么', ctx.edit);
      const meta = valueOrPh(item.meta, '标签 / 年份', ctx.edit);
      const alt = isBlank(item.title) ? ART.label(item.assetId) : item.title;
      return `<article class="work-card">
  ${artBlock(item.assetId, alt).replace('class="art"', 'class="art work-media"')}
  <div class="work-body">
    ${meta || ctx.edit ? `<p class="work-meta">${meta || phText('标签 / 年份', ctx.edit)}</p>` : ''}
    <h3 class="work-title">${title}</h3>
    ${summary || ctx.edit ? `<p class="work-summary">${summary || phText('一句话说明访客会看到什么', ctx.edit)}</p>` : ''}
    ${href ? `<span class="work-arrow">查看作品</span>` : ''}
  </div>
</article>`;
    }).join('\n');
    const intro = valueOrPh(f.intro, '一句导语，说明这一组作品', ctx.edit);
    return `<section ${blockAttrs(block, def, ctx, 'work-grid')}>
  ${tag(block, def, ctx)}
  <div class="shell">
    <div class="section-head">
      <h2 class="section-title">${valueOrPh(f.title, '区块标题', ctx.edit) || phText('区块标题', ctx.edit)}</h2>
      ${intro || ctx.edit ? `<p class="section-intro">${intro || phText('一句导语，说明这一组作品', ctx.edit)}</p>` : ''}
    </div>
    ${items.length ? `<div class="work-items" style="--work-cols:${cols}">${cards}</div>` : ctx.edit ? '<p class="empty-hint">还没有作品条目 — 在右侧面板点「＋ 添加作品」。</p>' : ''}
  </div>
</section>`;
  }

  function renderAbout(block, def, ctx) {
    const f = block.fields;
    const facts = Array.isArray(f.facts) ? f.facts : [];
    const factHtml = facts.map(item => `<li><span class="fact-label">${valueOrPh(item.label, '标签', ctx.edit) || phText('标签', ctx.edit)}</span><span class="fact-value">${valueOrPh(item.value, '内容', ctx.edit) || phText('内容', ctx.edit)}</span></li>`).join('');
    return `<section ${blockAttrs(block, def, ctx, 'about')}>
  ${tag(block, def, ctx)}
  <div class="shell">
    <div class="about-inner">
      <div class="about-head"><h2 class="about-title">${valueOrPh(f.title, '标题', ctx.edit) || phText('标题', ctx.edit)}</h2></div>
      <div class="about-main">
        <p class="about-body">${valueOrPh(f.body, '两三句话介绍你自己、你在做的事', ctx.edit) || phText('两三句话介绍你自己、你在做的事', ctx.edit)}</p>
        ${facts.length ? `<ul class="about-facts">${factHtml}</ul>` : ''}
      </div>
    </div>
  </div>
</section>`;
  }

  function renderNow(block, def, ctx) {
    const f = block.fields;
    const items = Array.isArray(f.items) ? f.items : [];
    const rows = items.map(item => {
      const hasDate = !isBlank(item.date) || ctx.edit;
      return `<li class="now-item${hasDate ? '' : ' no-date'}">${hasDate ? `<span class="now-date">${valueOrPh(item.date, '时间', ctx.edit) || phText('时间', ctx.edit)}</span>` : ''}<span class="now-text">${valueOrPh(item.text, '写一条近况', ctx.edit) || phText('写一条近况', ctx.edit)}</span></li>`;
    }).join('');
    return `<section ${blockAttrs(block, def, ctx, 'now')}>
  ${tag(block, def, ctx)}
  <div class="shell">
    <div class="now-panel">
      <div class="now-head"><h2 class="section-title">${valueOrPh(f.title, '标题', ctx.edit) || phText('标题', ctx.edit)}</h2></div>
      ${items.length ? `<ul class="now-list">${rows}</ul>` : ctx.edit ? '<p class="empty-hint">还没有近况条目 — 在右侧面板点「＋ 添加近况」。</p>' : ''}
    </div>
  </div>
</section>`;
  }

  function renderQuote(block, def, ctx) {
    const f = block.fields;
    const source = valueOrPh(f.source, '出处 / 署名', ctx.edit);
    return `<section ${blockAttrs(block, def, ctx, 'quote')}>
  ${tag(block, def, ctx)}
  <div class="shell">
    <div class="quote-inner">
      <span class="quote-mark" aria-hidden="true">“</span>
      <blockquote class="quote-text">${valueOrPh(f.text, '一句能代表你的话', ctx.edit) || phText('一句能代表你的话', ctx.edit)}</blockquote>
      ${source || ctx.edit ? `<p class="quote-source">${source || phText('出处 / 署名', ctx.edit)}</p>` : ''}
    </div>
  </div>
</section>`;
  }

  function renderLinks(block, def, ctx) {
    const f = block.fields;
    const rows = Array.isArray(f.links) ? f.links : [];
    const intro = valueOrPh(f.intro, '一句导语，说明怎么联系你', ctx.edit);
    const rowHtml = rows.map(item => {
      const label = valueOrPh(item.label, '链接文字', ctx.edit) || phText('链接文字', ctx.edit);
      const note = valueOrPh(item.note, '补充说明', ctx.edit);
      const href = MODEL.safeHref(item.href, ctx.anchors);
      const inner = `<span class="link-label">${label}</span>${note || ctx.edit ? `<span class="link-note">${note || phText('补充说明', ctx.edit)}</span>` : ''}<span class="link-arrow" aria-hidden="true">↗</span>`;
      return href
        ? `<li><a class="link-row" href="${esc(href)}"${externalAttrs(href)}>${inner}</a></li>`
        : `<li><span class="link-row">${inner}</span></li>`;
    }).join('');
    return `<section ${blockAttrs(block, def, ctx, 'links')}>
  ${tag(block, def, ctx)}
  <div class="shell">
    <div class="section-head">
      <h2 class="section-title">${valueOrPh(f.title, '标题', ctx.edit) || phText('标题', ctx.edit)}</h2>
      ${intro || ctx.edit ? `<p class="section-intro">${intro || phText('一句导语，说明怎么联系你', ctx.edit)}</p>` : ''}
    </div>
    ${rows.length ? `<ul class="links-list">${rowHtml}</ul>` : ctx.edit ? '<p class="empty-hint">还没有链接 — 在右侧面板点「＋ 添加链接」，链接目标可以直接填邮箱。</p>' : ''}
  </div>
</section>`;
  }

  function renderImage(block, def, ctx) {
    const f = block.fields;
    const caption = valueOrPh(f.caption, '图注', ctx.edit);
    const cfg = def.layout;
    const entry = ctx.doc && ctx.doc.layout ? ctx.doc.layout[block.id] : null;
    const aspect = cfg && cfg.aspects && entry && cfg.aspects.includes(entry.aspect) ? entry.aspect : (cfg && cfg.defaultAspect) || 'wide';
    const spacing = cfg && cfg.spacings && entry && cfg.spacings.includes(entry.spacing) ? entry.spacing : (cfg && cfg.defaultSpacing) || 'normal';
    return `<section ${blockAttrs(block, def, ctx, `image image-aspect-${aspect} image-spacing-${spacing}`)}>
  ${tag(block, def, ctx)}
  <div class="shell">
    <figure class="image-frame">
      ${artBlock(f.assetId, f.alt)}
      ${caption || ctx.edit ? `<figcaption><span>${caption || phText('图注', ctx.edit)}</span><span>${esc(ART.label(f.assetId))}</span></figcaption>` : ''}
    </figure>
  </div>
</section>`;
  }

  function renderMasthead(block, def, ctx) {
    const f = block.fields;
    const links = Array.isArray(f.links) ? f.links : [];
    const nav = links.map(link => linkHtml(link, '', ctx)).filter(Boolean).join('');
    const brand = valueOrPh(f.brand, '字标', ctx.edit);
    return `<header ${blockAttrs(block, def, ctx, 'masthead')}>
  ${tag(block, def, ctx)}
  <div class="shell masthead-inner">
    <span class="wordmark">${brand || phText('字标', ctx.edit)}</span>
    <nav class="site-nav" aria-label="主导航">${nav}</nav>
  </div>
</header>`;
  }

  function renderFooter(block, def, ctx) {
    const f = block.fields;
    const links = Array.isArray(f.links) ? f.links : [];
    const nav = links.map(link => linkHtml(link, '', ctx)).filter(Boolean).join('');
    const note = valueOrPh(f.note, '署名 / 说明', ctx.edit);
    return `<footer ${blockAttrs(block, def, ctx, 'footer')}>
  ${tag(block, def, ctx)}
  <div class="shell footer-inner">
    ${note || ctx.edit ? `<p class="footer-note">${note || phText('署名 / 说明', ctx.edit)}</p>` : ''}
    <nav class="footer-links" aria-label="页脚链接">${nav}</nav>
  </div>
</footer>`;
  }

  const RENDERERS = {
    'masthead': renderMasthead,
    'hero-split': renderHeroSplit,
    'hero-cover': renderHeroCover,
    'work-grid': renderWorkGrid,
    'about': renderAbout,
    'now': renderNow,
    'quote': renderQuote,
    'links': renderLinks,
    'image': renderImage,
    'footer': renderFooter,
  };

  function renderBlock(block, ctx) {
    const def = ctx.template.blocks[block.kind];
    const renderer = RENDERERS[block.kind];
    if (!def || !renderer) return '';
    return renderer(block, def, ctx);
  }

  function documentTitle(doc, template, theme) {
    for (const block of doc.blocks || []) {
      const def = template.blocks[block.kind];
      if (def && def.heading === 1 && block.fields && !isBlank(block.fields.title)) return String(block.fields.title).trim();
    }
    for (const block of doc.blocks || []) {
      if (block.kind === 'masthead' && block.fields && !isBlank(block.fields.brand)) return String(block.fields.brand).trim();
    }
    return (theme && theme.label) || template.label || '个人主页';
  }

  function renderDocumentHtml(doc, template, options = {}) {
    const mode = options.mode || 'export';
    const edit = mode === 'edit';
    const theme = MODEL.themeById(template, doc.themeId) || template.themes[0];
    const anchors = MODEL.anchorSet(doc);
    const ctx = {
      mode,
      edit,
      selectedBlockId: options.selectedBlockId || null,
      anchors,
      template,
      theme,
      doc,
      widthPx: Math.max(320, Number(options.widthPx) || template.defaultConfig.previewWidths.desktop || 1440),
    };
    const html = (doc.blocks || []).map(block => renderBlock(block, ctx)).filter(Boolean).join('\n');
    const bodyHtml = html || (edit
      ? '<p style="margin:0;padding:72px 24px;text-align:center;font:14px/1.7 ui-sans-serif,system-ui,sans-serif;opacity:.55">页面是空的 — 从左侧「添加元素」开始搭一页。</p>'
      : '');
    const title = documentTitle(doc, template, theme);
    const css = CSS ? CSS.css(theme.id, mode) : '';
    return `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<style>${css}</style>
</head>
<body class="mode-${edit ? 'edit' : 'export'} theme-${esc(theme.id)}">
${bodyHtml}
</body>
</html>`;
  }

  R.esc = esc;
  R.renderDocumentHtml = renderDocumentHtml;
})();
