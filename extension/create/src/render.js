(() => {
  const R = (globalThis.__DTL_CREATE_RENDER = {});
  const MODEL = globalThis.__DTL_CREATE_MODEL;

  const esc = v =>
    String(v == null ? '' : v).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]);

  const BASE_CSS = `
* { box-sizing: border-box; }
html { -webkit-text-size-adjust: 100%; }
body { margin: 0; background: #faf8f5; color: #1c1917; font-family: ui-sans-serif, system-ui, -apple-system, "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif; line-height: 1.65; }
a { color: inherit; }
img { max-width: 100%; display: block; }
.container { width: 100%; max-width: 1168px; margin: 0 auto; padding: 0 24px; }
@media (max-width: 767px) { .container { padding: 0 16px; } }
.masthead { padding: 20px 0; border-bottom: 1px solid #e7e0d8; }
.masthead-inner { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 10px 24px; }
.brand { font-weight: 700; letter-spacing: .02em; font-size: 17px; }
.nav { display: flex; flex-wrap: wrap; gap: 8px 20px; font-size: 14px; color: #57534e; align-items: center; }
.nav a { color: #44403c; text-decoration: none; }
.nav a:hover { color: #1c1917; text-decoration: underline; }
.nav .plain-link { color: #57534e; }
.hero-split { --hero-ratio: 0.6; --hero-track: clamp(max(360px, calc((100% - 32px) * 0.52)), calc((100% - 32px) * var(--hero-ratio)), min(calc((100% - 32px) * 0.68), calc(100% - 32px - 240px))); display: grid; grid-template-columns: minmax(0, 1fr); gap: 32px; align-items: center; padding: 56px 0 64px; }
@media (min-width: 768px) { .hero-split { grid-template-columns: var(--hero-track) minmax(0, 1fr); } }
.hero-copy .eyebrow { margin: 0 0 10px; font-size: 12px; font-weight: 700; letter-spacing: .14em; text-transform: uppercase; color: #8a7f72; }
.hero-copy h1 { margin: 0; font-size: clamp(34px, 5.2vw, 58px); line-height: 1.08; letter-spacing: -.02em; }
.hero-copy .summary { margin: 18px 0 0; font-size: 18px; color: #44403c; max-width: 46ch; }
.cta { display: inline-flex; align-items: center; gap: 8px; margin-top: 24px; padding: 10px 18px; border-radius: 999px; background: #1c1917; color: #faf8f5; text-decoration: none; font-weight: 600; font-size: 14px; }
.cta.plain { background: #e7e0d8; color: #1c1917; }
.hero-media { margin: 0; }
.hero-media img { width: 100%; height: auto; aspect-ratio: 4 / 3; object-fit: cover; border-radius: 18px; background: #e7e0d8; }
.hero-media figcaption { margin-top: 10px; font-size: 12.5px; color: #78716c; }
.section-title { margin: 0 0 20px; font-size: clamp(22px, 2.6vw, 30px); letter-spacing: -.01em; }
.featured-work { padding: 8px 0 56px; }
.work-grid { display: grid; grid-template-columns: minmax(0, 1fr); gap: 20px; }
@media (min-width: 768px) { .work-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
@media (min-width: 1024px) { .work-grid { grid-template-columns: repeat(var(--work-cols, 3), minmax(0, 1fr)); } }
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

  const WIREFRAME_CSS = `
body.view-wireframe { background: #f8fafc; color: #334155; }
body.view-wireframe .hero-split { padding: 14px 0; }
body.view-wireframe .hero-copy, body.view-wireframe .hero-media, body.view-wireframe .featured-work, body.view-wireframe .now { padding: 12px; }
body.view-wireframe .masthead, body.view-wireframe .footer { padding: 0; }
body.view-wireframe .masthead .container, body.view-wireframe .footer .container { padding-top: 12px; padding-bottom: 12px; }
body.view-wireframe .featured-work, body.view-wireframe .now { margin: 12px 0; }
body.view-wireframe .block { border: 1.5px dashed #94a3b8; border-radius: 12px; background: #fff; }
body.view-wireframe .wf-label { display: block; font: 600 11px/1.45 ui-monospace, Consolas, monospace; color: #334155; letter-spacing: .02em; word-break: break-word; }
body.view-wireframe .wf-sub { display: block; margin-top: 4px; font-size: 11px; color: #64748b; }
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

  function assetDataUri(template, assetId) {
    const asset = template.assets && template.assets[assetId];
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

  function renderHeroSplit(doc, template, ctx) {
    const { mode, view, selected, anchors } = ctx;
    const wire = view === 'wireframe' && mode === 'edit';
    const group = template.layoutGroups['hero-split'];
    const ratio = Number(doc.layout && doc.layout['hero-split']) || group.defaultRatio;
    const handle =
      mode === 'edit'
        ? `<div class="split-handle" role="separator" tabindex="0" aria-orientation="vertical" aria-label="调整首屏列宽" aria-valuemin="${group.minRatio}" aria-valuemax="${group.maxRatio}" aria-valuenow="${ratio}" data-handle="hero-split"></div>`
        : '';
    if (wire) {
      return `<div class="hero-split" data-layout-group="hero-split">
  <div ${blockAttrs('hero-copy', 'hero-copy', mode, selected)}>
    <span class="wf-label">${esc(template.blocks['hero-copy'].term)}</span>
    <span class="wf-bar short"></span>
    <span class="wf-bar" style="height:22px;width:78%"></span>
    <span class="wf-bar"></span>
    <span class="wf-bar short"></span>
    <div class="wf-row"><span class="wf-chip">主行动</span></div>
  </div>
  <div ${blockAttrs('hero-media', 'hero-media', mode, selected)}>
    <span class="wf-label">${esc(template.blocks['hero-media'].term)}</span>
    <span class="wf-bar tall"></span>
    <span class="wf-bar short"></span>
  </div>
  ${handle}
</div>`;
    }
    const copy = doc.blocks['hero-copy'].fields;
    const media = doc.blocks['hero-media'].fields;
    const ctaHref = MODEL.safeHref(copy.primaryTarget, anchors);
    const cta = ctaHref
      ? `<a class="cta" href="${esc(ctaHref)}"${/^https:/i.test(ctaHref) ? ' target="_blank" rel="noreferrer"' : ''}>${esc(copy.primaryLabel)}</a>`
      : `<span class="cta plain">${esc(copy.primaryLabel)}</span>`;
    const imgSrc = assetDataUri(template, media.assetId);
    return `<div class="hero-split" data-layout-group="hero-split">
  <div ${blockAttrs('hero-copy', 'hero-copy', mode, selected)}>
    ${copy.eyebrow ? `<p class="eyebrow">${esc(copy.eyebrow)}</p>` : ''}
    <h1>${esc(copy.title)}</h1>
    ${copy.summary ? `<p class="summary">${esc(copy.summary)}</p>` : ''}
    ${cta}
  </div>
  <figure ${blockAttrs('hero-media', 'hero-media', mode, selected)}>
    ${imgSrc ? `<img src="${imgSrc}" alt="${esc(media.alt || '')}">` : ''}
    ${media.caption ? `<figcaption>${esc(media.caption)}</figcaption>` : ''}
  </figure>
  ${handle}
</div>`;
  }

  function renderExampleBlock(blockId, doc, template, ctx) {
    const fields = doc.blocks[blockId].fields;
    const attrs = blockAttrs(blockId, template.blocks[blockId].kind, ctx.mode, ctx.selected);
    switch (template.blocks[blockId].kind) {
      case 'masthead':
        return `<header ${attrs}><div class="container masthead-inner"><span class="brand">${esc(fields.brand)}</span><nav class="nav" aria-label="主导航">${(fields.links || [])
          .map(link => linkHtml(link, ctx.anchors))
          .join('')}</nav></div></header>`;
      case 'featured-work': {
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
      case 'now':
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
    const attrs = blockAttrs(blockId, block.kind, ctx.mode, ctx.selected);
    let inner = `<span class="wf-label">${esc(block.term)}</span>`;
    if (block.kind === 'masthead') {
      inner += `<div class="wf-row"><span class="wf-chip">字标</span><span class="wf-chip">导航 × ${(fields.links || []).length}</span></div>`;
      return `<header ${attrs}><div class="container">${inner}</div></header>`;
    }
    if (block.kind === 'featured-work') {
      const cols = doc.layout && doc.layout.workColumns === 2 ? 2 : 3;
      const cards = Array.from({ length: cols })
        .map(() => '<div class="wf-card"><span class="wf-label">项目卡片</span><span class="wf-bar"></span><span class="wf-bar short"></span></div>')
        .join('');
      inner += `<div class="work-grid">${cards}</div>`;
      return `<section ${attrs}>${inner}</section>`;
    }
    if (block.kind === 'now') {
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
    const ratio = Number(doc.layout && doc.layout['hero-split']) || 60;
    const workCols = doc.layout && doc.layout.workColumns === 2 ? 2 : 3;
    const title = String((doc.blocks['hero-copy'] && doc.blocks['hero-copy'].fields.title) || template.label).trim() || '页面';
    const wireframe = view === 'wireframe' && mode === 'edit';
    const heroIds = template.layoutGroups['hero-split'] ? template.layoutGroups['hero-split'].blocks : [];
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
    const css = [BASE_CSS, wireframe ? WIREFRAME_CSS : '', mode === 'edit' ? EDIT_CSS : '', `:root { --hero-ratio: ${ratio / 100}; --work-cols: ${workCols}; }`].join('\n');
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
  R.renderDocumentHtml = renderDocumentHtml;
})();
