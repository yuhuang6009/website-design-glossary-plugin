(() => {
  const R = (globalThis.__DTL_CREATE_RENDER = {});
  const MODEL = globalThis.__DTL_CREATE_MODEL;

  const esc = v =>
    String(v == null ? '' : v).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]);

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
<rect x="666" y="124" width="56" height="22" rx="10" fill="#0f172a" transform="translate(-40 0)"/>
<circle cx="654" cy="146" r="16" fill="#ffe9a8"/>
<rect x="120" y="360" width="200" height="140" rx="6" fill="#2c3646"/>
<rect x="140" y="390" width="60" height="60" rx="4" fill="#ffd98a" opacity="0.75"/>
<rect x="220" y="390" width="60" height="60" rx="4" fill="#ffd98a" opacity="0.35"/>
</svg>`;

  const ASSETS = {
    streetlight: { label: '街角路灯', svg: streetlightSvg },
  };

  function assetLabel(assetId) {
    return (ASSETS[assetId] && ASSETS[assetId].label) || assetId;
  }
  function assetDataUri(assetId) {
    const asset = ASSETS[assetId];
    return asset ? `data:image/svg+xml;charset=utf-8,${encodeURIComponent(asset.svg)}` : '';
  }

  function linkHtml(item, anchors, className = '') {
    const label = esc(item && item.label != null ? item.label : '');
    const href = item ? MODEL.safeHref(item.href, anchors) : null;
    if (!href) return `<span class="${className ? `${className} ` : ''}plain-link">${label}</span>`;
    const external = /^https:/i.test(href) ? ' target="_blank" rel="noreferrer"' : '';
    return `<a${className ? ` class="${className}"` : ''} href="${esc(href)}"${external}>${label}</a>`;
  }

  function blockAttrs(blockId, extraClass, mode, selected) {
    const classes = ['block', extraClass, mode === 'edit' && selected === blockId ? 'is-selected' : ''].filter(Boolean).join(' ');
    const data = mode === 'edit' ? ` data-block-id="${esc(blockId)}"` : '';
    return `class="${classes}"${data} id="${esc(blockId)}"`;
  }

  function buildBaseCss(template, doc) {
    const group = template.layoutGroups['hero-split'];
    const page = template.defaultConfig.page;
    const paddings = page.paddingInlineByWidth || [{ minWidthPx: 0, paddingPx: 0 }];
    const basePad = (paddings.find(p => p.minWidthPx === 0) || paddings[0] || { paddingPx: 0 }).paddingPx;
    const maxPad = Math.max(...paddings.map(p => p.paddingPx));
    const padQueries = paddings
      .filter(p => p.minWidthPx > 0)
      .map(p => `@media (min-width: ${p.minWidthPx}px) { .container { padding: 0 ${p.paddingPx}px; } }`)
      .join('\n');
    const ratio = doc.layout && doc.layout.ratios && doc.layout.ratios['hero-split'];
    const workGroup = template.layoutGroups['work-grid'];
    const gridRules = [];
    let firstGrid = true;
    for (const bp of workGroup.breakpoints || []) {
      const cols = bp.columns || [1];
      const expr = cols.length > 1 ? `repeat(var(--work-cols, ${cols[cols.length - 1]}), minmax(0, 1fr))` : `repeat(${cols[0]}, minmax(0, 1fr))`;
      if (firstGrid && bp.minWidthPx === 0) {
        gridRules.push(`.work-grid { grid-template-columns: ${expr}; }`);
        firstGrid = false;
      } else if (firstGrid) {
        gridRules.push(`.work-grid { grid-template-columns: minmax(0, 1fr); }`);
        gridRules.push(`@media (min-width: ${bp.minWidthPx}px) { .work-grid { grid-template-columns: ${expr}; } }`);
        firstGrid = false;
      } else {
        gridRules.push(`@media (min-width: ${bp.minWidthPx}px) { .work-grid { grid-template-columns: ${expr}; } }`);
      }
    }
    const heroTrack = `clamp(max(${group.minFirstWidthPx}px, calc((100% - ${group.gapPx}px) * ${group.minFirstRatio})), calc((100% - ${group.gapPx}px) * var(--hero-ratio)), min(calc((100% - ${group.gapPx}px) * ${group.maxFirstRatio}), calc(100% - ${group.gapPx}px - ${group.minSecondWidthPx}px)))`;
    return `
* { box-sizing: border-box; }
html { -webkit-text-size-adjust: 100%; }
body { margin: 0; background: #faf8f5; color: #1c1917; font-family: ui-sans-serif, system-ui, -apple-system, "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif; line-height: 1.65; }
a { color: inherit; }
img { max-width: 100%; display: block; }
.container { width: 100%; max-width: ${page.maxWidthPx + 2 * maxPad}px; margin: 0 auto; padding: 0 ${basePad}px; }
${padQueries}
.masthead { padding: 20px 0; border-bottom: 1px solid #e7e0d8; }
.masthead-inner { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 10px 24px; }
.brand { font-weight: 700; letter-spacing: .02em; font-size: 17px; }
.nav { display: flex; flex-wrap: wrap; gap: 8px 20px; font-size: 14px; color: #57534e; align-items: center; }
.nav a { color: #44403c; text-decoration: none; }
.nav a:hover { color: #1c1917; text-decoration: underline; }
.nav .plain-link { color: #57534e; }
.hero-split { --hero-ratio: ${ratio}; --hero-track: ${heroTrack}; display: grid; grid-template-columns: minmax(0, 1fr); gap: ${group.gapPx}px; align-items: center; padding: 56px 0 64px; }
@media (min-width: ${group.minWidthPx}px) { .hero-split { grid-template-columns: var(--hero-track) minmax(0, 1fr); } }
.hero-copy .eyebrow { margin: 0 0 10px; font-size: 12px; font-weight: 700; letter-spacing: .14em; text-transform: uppercase; color: #8a7f72; }
.hero-copy h1 { margin: 0; font-size: clamp(34px, 5.2vw, 58px); line-height: 1.08; letter-spacing: -.02em; }
.hero-copy .summary { margin: 18px 0 0; font-size: 18px; color: #44403c; max-width: 46ch; white-space: pre-line; }
.cta { display: inline-flex; align-items: center; gap: 8px; margin-top: 24px; padding: 10px 18px; border-radius: 999px; background: #1c1917; color: #faf8f5; text-decoration: none; font-weight: 600; font-size: 14px; }
.cta.plain { background: #e7e0d8; color: #1c1917; }
.hero-media { margin: 0; }
.hero-media img { width: 100%; height: auto; aspect-ratio: 4 / 3; object-fit: cover; border-radius: 18px; background: #e7e0d8; }
.hero-media figcaption { margin-top: 10px; font-size: 12.5px; color: #78716c; }
.section-title { margin: 0 0 20px; font-size: clamp(22px, 2.6vw, 30px); letter-spacing: -.01em; }
.featured-work { padding: 8px 0 56px; }
.work-grid { display: grid; gap: 20px; }
${gridRules.join('\n')}
.work-card { background: #fff; border: 1px solid #e7e0d8; border-radius: 16px; padding: 20px; display: flex; flex-direction: column; gap: 8px; }
.work-card h3 { margin: 0; font-size: 18px; line-height: 1.35; }
.work-card h3 a { text-decoration: none; }
.work-card h3 a:hover { text-decoration: underline; }
.work-card p { margin: 0; color: #57534e; font-size: 14px; }
.now { padding: 8px 0 56px; }
.now-list { margin: 0; padding: 0; list-style: none; display: grid; gap: 10px; }
.now-list li { padding: 12px 16px; border-left: 3px solid #d6cec4; background: #fff; border-radius: 0 10px 10px 0; color: #44403c; font-size: 15px; }
.footer { border-top: 1px solid #e7e0d8; padding: 24px 0 40px; font-size: 13px; color: #78716c; }
.footer-inner { display: flex; flex-wrap: wrap; gap: 10px 24px; justify-content: space-between; align-items: center; }
.footer .nav { font-size: 13px; }
`;
  }

  const WIREFRAME_CSS = `
body.view-wireframe { background: #f8fafc; color: #334155; }
body.view-wireframe .hero-split { padding: 14px 0; }
body.view-wireframe .hero-copy, body.view-wireframe .hero-media, body.view-wireframe .featured-work, body.view-wireframe .now { padding: 12px; }
body.view-wireframe .masthead, body.view-wireframe .footer { padding: 0; }
body.view-wireframe .masthead .container, body.view-wireframe .footer .container { padding-top: 12px; padding-bottom: 12px; }
body.view-wireframe .featured-work, body.view-wireframe .now { margin: 12px 0; }
body.view-wireframe .block { border: 1.5px dashed #94a3b8; border-radius: 12px; background: #fff; }
body.view-wireframe .wf-label { display: block; font: 600 11px/1.45 ui-monospace, Consolas, monospace; color: #334155; letter-spacing: .02em; word-break: break-word; }
body.view-wireframe .wf-bar { height: 10px; border-radius: 999px; background: #e2e8f0; margin-top: 8px; }
body.view-wireframe .wf-bar.short { width: 55%; }
body.view-wireframe .wf-bar.tall { height: 54px; border-radius: 8px; }
body.view-wireframe .wf-row { display: flex; align-items: center; justify-content: space-between; gap: 8px; margin-top: 10px; flex-wrap: wrap; }
body.view-wireframe .wf-chip { font-size: 11px; padding: 3px 8px; border-radius: 999px; background: #f1f5f9; color: #475569; border: 1px solid #cbd5e1; }
body.view-wireframe .wf-card { border: 1px dashed #cbd5e1; border-radius: 10px; padding: 10px; background: #fff; }
body.view-wireframe .work-grid { margin-top: 12px; }
`;

  const EDIT_CSS = `
body.mode-edit .block { cursor: pointer; }
body.mode-edit .block:hover { outline: 2px dashed rgba(37,99,235,.45); outline-offset: 2px; }
body.mode-edit .block.is-selected { outline: 2px solid #2563eb; outline-offset: 3px; }
body.mode-edit .hero-split { position: relative; }
body.mode-edit .split-handle { position: absolute; top: 14px; bottom: 14px; left: calc(var(--hero-track) + 16px); width: 12px; margin-left: -6px; display: none; align-items: center; justify-content: center; cursor: col-resize; touch-action: none; z-index: 5; border-radius: 999px; background: rgba(37,99,235,.14); border: 1px solid rgba(37,99,235,.55); }
@media (min-width: 768px) { body.mode-edit .split-handle { display: flex; } }
body.mode-edit .split-handle::before { content: ""; width: 2px; height: 24px; border-radius: 2px; background: #2563eb; }
body.mode-edit .split-handle:focus-visible { outline: 2px solid #2563eb; outline-offset: 2px; }
`;

  function renderHeroSplit(doc, template, ctx) {
    const { mode, view, selected, anchors } = ctx;
    const wire = view === 'wireframe' && mode === 'edit';
    const group = template.layoutGroups['hero-split'];
    const ratio = (doc.layout && doc.layout.ratios && doc.layout.ratios['hero-split']) || MODEL.defaultRatio(template);
    const handle =
      mode === 'edit'
        ? `<div class="split-handle" role="separator" tabindex="0" aria-orientation="vertical" aria-label="调整首屏列宽" aria-valuemin="${group.minFirstRatio}" aria-valuemax="${group.maxFirstRatio}" aria-valuenow="${ratio}" data-handle="hero-split"></div>`
        : '';
    const copyId = group.blockIds[0] || 'hero-copy';
    const mediaId = group.blockIds[1] || 'hero-media';
    if (wire) {
      return `<div class="hero-split" data-layout-group="hero-split">
  <div ${blockAttrs(copyId, 'hero-copy', mode, selected)}>
    <span class="wf-label">${esc(template.blocks[copyId].label)}</span>
    <span class="wf-bar short"></span>
    <span class="wf-bar" style="height:22px;width:78%"></span>
    <span class="wf-bar"></span>
    <span class="wf-bar short"></span>
    <div class="wf-row"><span class="wf-chip">主行动</span></div>
  </div>
  <div ${blockAttrs(mediaId, 'hero-media', mode, selected)}>
    <span class="wf-label">${esc(template.blocks[mediaId].label)}</span>
    <span class="wf-bar tall"></span>
    <span class="wf-bar short"></span>
  </div>
  ${handle}
</div>`;
    }
    const copy = doc.blocks[copyId].fields;
    const media = doc.blocks[mediaId].fields;
    const ctaHref = MODEL.safeHref(copy.primaryTarget, anchors);
    const cta = ctaHref
      ? `<a class="cta" href="${esc(ctaHref)}"${/^https:/i.test(ctaHref) ? ' target="_blank" rel="noreferrer"' : ''}>${esc(copy.primaryLabel)}</a>`
      : `<span class="cta plain">${esc(copy.primaryLabel)}</span>`;
    const imgSrc = assetDataUri(media.assetId);
    const heading = `h${template.blocks[copyId].headingLevel || 1}`;
    return `<div class="hero-split" data-layout-group="hero-split">
  <div ${blockAttrs(copyId, 'hero-copy', mode, selected)}>
    ${copy.eyebrow ? `<p class="eyebrow">${esc(copy.eyebrow)}</p>` : ''}
    <${heading}>${esc(copy.title)}</${heading}>
    ${copy.summary ? `<p class="summary">${esc(copy.summary)}</p>` : ''}
    ${cta}
  </div>
  <figure ${blockAttrs(mediaId, 'hero-media', mode, selected)}>
    ${imgSrc ? `<img src="${imgSrc}" alt="${esc(media.alt || '')}">` : ''}
    ${media.caption ? `<figcaption>${esc(media.caption)}</figcaption>` : ''}
  </figure>
  ${handle}
</div>`;
  }

  function renderExampleBlock(blockId, doc, template, ctx) {
    const block = template.blocks[blockId];
    const fields = doc.blocks[blockId].fields;
    const attrs = blockAttrs(blockId, `block-${block.kind}`, ctx.mode, ctx.selected);
    switch (block.kind) {
      case 'masthead':
        return `<header ${attrs}><div class="container masthead-inner"><span class="brand">${esc(fields.brand)}</span><nav class="nav" aria-label="主导航">${(fields.links || [])
          .map(link => linkHtml(link, ctx.anchors))
          .join('')}</nav></div></header>`;
      case 'work-grid': {
        const cards = (fields.items || [])
          .map(item => {
            const href = MODEL.safeHref(item.href, ctx.anchors);
            const title = href
              ? `<a href="${esc(href)}"${/^https:/i.test(href) ? ' target="_blank" rel="noreferrer"' : ''}>${esc(item.title)}</a>`
              : esc(item.title);
            return `<article class="work-card"><h3>${title}</h3>${item.summary ? `<p>${esc(item.summary)}</p>` : ''}</article>`;
          })
          .join('');
        return `<section ${attrs}><h2 class="section-title">${esc(fields.title)}</h2><div class="work-grid">${cards}</div></section>`;
      }
      case 'now-list':
        return `<section ${attrs}><h2 class="section-title">${esc(fields.title)}</h2><ul class="now-list">${(fields.items || [])
          .map(item => `<li>${esc(item.text)}</li>`)
          .join('')}</ul></section>`;
      case 'footer':
        return `<footer ${attrs}><div class="container footer-inner"><nav class="nav" aria-label="页脚链接">${(fields.links || [])
          .map(link => linkHtml(link, ctx.anchors))
          .join('')}</nav></div></footer>`;
      default:
        return '';
    }
  }

  function renderWireframeBlock(blockId, doc, template, ctx) {
    const block = template.blocks[blockId];
    const fields = doc.blocks[blockId].fields;
    const attrs = blockAttrs(blockId, `block-${block.kind}`, ctx.mode, ctx.selected);
    let inner = `<span class="wf-label">${esc(block.label)}</span>`;
    if (block.kind === 'masthead') {
      inner += `<div class="wf-row"><span class="wf-chip">字标</span><span class="wf-chip">导航 × ${(fields.links || []).length}</span></div>`;
      return `<header ${attrs}><div class="container">${inner}</div></header>`;
    }
    if (block.kind === 'work-grid') {
      const cols = doc.layout && doc.layout.desktopWorkColumns === 2 ? 2 : 3;
      const cards = Array.from({ length: cols })
        .map(() => '<div class="wf-card"><span class="wf-label">项目卡片</span><span class="wf-bar"></span><span class="wf-bar short"></span></div>')
        .join('');
      inner += `<div class="work-grid">${cards}</div>`;
      return `<section ${attrs}>${inner}</section>`;
    }
    if (block.kind === 'now-list') {
      inner += `<span class="wf-bar"></span><span class="wf-bar short"></span>`;
      return `<section ${attrs}>${inner}</section>`;
    }
    if (block.kind === 'footer') {
      inner += `<div class="wf-row"><span class="wf-chip">页脚链接 × ${(fields.links || []).length}</span></div>`;
      return `<footer ${attrs}><div class="container">${inner}</div></footer>`;
    }
    return `<div ${attrs}>${inner}</div>`;
  }

  function renderDocumentHtml(doc, template, options = {}) {
    const mode = options.mode || 'export';
    const view = options.view || 'example';
    const selected = options.selectedBlockId || null;
    const anchors = MODEL.anchorSet(template);
    const ctx = { mode, view, selected, anchors };
    const ratio = (doc.layout && doc.layout.ratios && doc.layout.ratios['hero-split']) || MODEL.defaultRatio(template);
    const workCols = (doc.layout && doc.layout.desktopWorkColumns) || 3;
    const heroFields = (doc.blocks['hero-copy'] && doc.blocks['hero-copy'].fields) || {};
    const title = String(heroFields.title || template.label || '页面').trim() || '页面';
    const wireframe = view === 'wireframe' && mode === 'edit';
    const heroIds = (template.layoutGroups['hero-split'] && template.layoutGroups['hero-split'].blockIds) || [];
    let heroRendered = false;
    const blocksHtml = [];
    for (const blockId of template.blockOrder) {
      if (heroIds.includes(blockId)) {
        if (!heroRendered) {
          blocksHtml.push(renderHeroSplit(doc, template, ctx));
          heroRendered = true;
        }
        continue;
      }
      blocksHtml.push(wireframe ? renderWireframeBlock(blockId, doc, template, ctx) : renderExampleBlock(blockId, doc, template, ctx));
    }
    const head = blocksHtml.filter(html => html.startsWith('<header')).join('');
    const foot = blocksHtml.filter(html => html.startsWith('<footer')).join('');
    const middle = blocksHtml.filter(html => !html.startsWith('<header') && !html.startsWith('<footer')).join('\n');
    const body = `${head}
<main class="container">
${middle}
</main>
${foot}`;
    const css = [buildBaseCss(template, doc), wireframe ? WIREFRAME_CSS : '', mode === 'edit' ? EDIT_CSS : '', `:root { --hero-ratio: ${ratio}; --work-cols: ${workCols}; }`].join('\n');
    return `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<style>${css}</style>
</head>
<body class="mode-${mode} view-${wireframe ? 'wireframe' : 'example'}">
${body}
</body>
</html>`;
  }

  R.esc = esc;
  R.assetDataUri = assetDataUri;
  R.assetLabel = assetLabel;
  R.renderDocumentHtml = renderDocumentHtml;
})();
