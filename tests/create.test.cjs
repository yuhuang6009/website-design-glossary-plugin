const assert = require('node:assert');

require('../extension/create/src/templates.js');
require('../extension/create/src/model.js');
require('../extension/create/src/render.js');
const T = globalThis.__DTL_CREATE_TEMPLATES['personal-home'];
const M = globalThis.__DTL_CREATE_MODEL;
const R = globalThis.__DTL_CREATE_RENDER;

// --- default document + validation ---
{
  const doc = M.defaultDocument(T);
  assert.equal(doc.schemaVersion, 'create/1');
  assert.equal(doc.templateId, 'personal-home');
  assert.equal(doc.revision, 0);
  assert.equal(doc.layout['hero-split'], 60);
  assert.equal(doc.layout.workColumns, 3);
  const check = M.validateDocument(doc, T);
  assert.equal(check.ok, true, JSON.stringify(check.errors));
  assert.equal(M.validateDocument(M.clone(doc), T).ok, true);
  console.log('default document valid');
}

// --- validation negatives ---
{
  const bad = (mutate, label) => {
    const doc = M.defaultDocument(T);
    mutate(doc);
    const check = M.validateDocument(doc, T);
    assert.equal(check.ok, false, label);
    return check.errors.join(' ');
  };
  assert.match(bad(d => { d.blocks.masthead.fields.links[0].href = 'http://example.com'; }, 'http href'), /https/);
  assert.match(bad(d => { d.blocks.masthead.fields.links[0].href = 'javascript:alert(1)'; }, 'javascript href'), /https|#/);
  assert.match(bad(d => { d.blocks.masthead.fields.links[0].href = '#missing'; }, 'missing anchor'), /锚点/);
  assert.match(bad(d => { d.blocks.masthead.fields.links[0].href = 'https://u:p@example.com/'; }, 'credentials'), /https/);
  assert.match(bad(d => { d.blocks['hero-copy'].fields.title = ''; }, 'empty title'), /不能为空/);
  assert.match(bad(d => { d.blocks['hero-copy'].fields.primaryTarget = '#nope'; }, 'bad target'), /锚点/);
  assert.match(bad(d => { d.blocks['hero-media'].fields.assetId = 'missing'; }, 'bad asset'), /素材/);
  assert.match(bad(d => { d.blocks['featured-work'].fields.items[1].id = 'work-1'; }, 'duplicate ids'), /重复/);
  assert.match(bad(d => { d.layout['hero-split'] = 80; }, 'ratio bounds'), /52–68/);
  assert.match(bad(d => { d.layout.workColumns = 4; }, 'columns'), /2 或 3/);
  assert.match(bad(d => { d.blocks.extra = { fields: {} }; }, 'extra block'), /未知区块/);
  assert.match(bad(d => { d.blocks['hero-copy'].fields.unknown = 'x'; }, 'extra field'), /未知字段/);
  assert.match(bad(d => { d.templateVersion = 9; }, 'version'), /templateVersion/);
  const okHttps = M.defaultDocument(T);
  okHttps.blocks['featured-work'].fields.items[0].href = 'https://example.com/work';
  assert.equal(M.validateDocument(okHttps, T).ok, true);
  console.log('document validation negatives ok');
}

// --- href helpers ---
{
  const anchors = M.anchorSet(T);
  assert.equal(M.safeHref('#featured-work', anchors), '#featured-work');
  assert.equal(M.safeHref('https://example.com/a', anchors), 'https://example.com/a');
  assert.equal(M.safeHref('javascript:alert(1)', anchors), null);
  assert.equal(M.safeHref('http://example.com', anchors), null);
  assert.equal(M.safeHref('', anchors), null);
  assert.equal(M.safeHref(null, anchors), null);
  assert.equal(M.hrefError('#featured-work', anchors), '');
  assert.notEqual(M.hrefError('#nope', anchors), '');
  assert.equal(M.hrefError(null, anchors), '');
  console.log('href helpers ok');
}

// --- layout metrics from the spec ---
{
  const group = T.layoutGroups['hero-split'];
  const m1440 = M.heroMetrics(60, 1440, group);
  assert.equal(m1440.content, 1120);
  assert.ok(Math.abs(m1440.left - 652.8) < 0.01);
  assert.ok(Math.abs(m1440.right - 435.2) < 0.01);
  const m768 = M.heroMetrics(60, 768, group);
  assert.equal(m768.content, 720);
  assert.equal(m768.W, 688);
  assert.ok(Math.abs(m768.left - 412.8) < 0.01);
  assert.ok(Math.abs(m768.right - 275.2) < 0.01);
  const m768max = M.heroMetrics(68, 768, group);
  assert.ok(Math.abs(m768max.right - 240) < 0.01);
  assert.ok(Math.abs(m768max.left - 448) < 0.01);
  const m768min = M.heroMetrics(52, 768, group);
  assert.ok(Math.abs(m768min.left - 360) < 0.01);
  assert.equal(M.heroMetrics(60, 390, group).stacked, true);
  assert.equal(M.heroMetrics(60, 390, group).content, 358);
  assert.equal(M.heroMetrics(60, 320, group).content, 288);
  assert.equal(M.clampRatio(70, group), 68);
  assert.equal(M.clampRatio(50, group), 52);
  console.log('hero layout metrics ok');
}

// --- render: export / edit / wireframe ---
{
  const doc = M.defaultDocument(T);
  const exported = R.renderDocumentHtml(doc, T, { mode: 'export', view: 'example' });
  assert.ok(exported.startsWith('<!doctype html>'));
  assert.ok(exported.includes('<title>把日常做成小网站</title>'));
  assert.equal((exported.match(/<h1>/g) || []).length, 1);
  assert.ok(exported.includes('id="featured-work"'));
  assert.ok(exported.includes('id="now"'));
  assert.ok(exported.includes('id="footer"'));
  assert.ok(exported.includes('data:image/svg+xml'));
  assert.ok(exported.includes('--hero-ratio: 0.6'));
  assert.ok(exported.includes('--work-cols: 3'));
  assert.ok(!exported.includes('<script'));
  assert.ok(!exported.includes('data-block-id'));
  assert.ok(!exported.includes('split-handle'));
  assert.ok(!exported.includes('contenteditable'));

  const edit = R.renderDocumentHtml(doc, T, { mode: 'edit', view: 'example', selectedBlockId: 'hero-copy' });
  assert.ok(edit.includes('data-block-id="hero-copy"'));
  assert.ok(edit.includes('split-handle'));
  assert.ok(edit.includes('role="separator"'));
  assert.ok(edit.includes('is-selected'));

  const wire = R.renderDocumentHtml(doc, T, { mode: 'edit', view: 'wireframe', selectedBlockId: 'hero-copy' });
  assert.ok(wire.includes('view-wireframe'));
  assert.ok(wire.includes('wf-label'));
  assert.ok(wire.includes('首屏 · 眉题 · H1 · 简介 · 主行动'));
  assert.ok(wire.includes('data-block-id="hero-copy"'));
  assert.ok(wire.includes('is-selected'));
  assert.ok(wire.includes('split-handle'));

  const xss = M.defaultDocument(T);
  xss.blocks.masthead.fields.links[0].href = 'javascript:alert(1)';
  xss.blocks['hero-copy'].fields.title = '<img src=x onerror=alert(1)>';
  const unsafe = R.renderDocumentHtml(xss, T, { mode: 'edit', view: 'example' });
  assert.ok(!unsafe.includes('javascript:'));
  assert.ok(!unsafe.includes('<img src=x'));
  assert.ok(unsafe.includes('&lt;img src=x onerror=alert(1)&gt;'));
  console.log('render export/edit/wireframe ok');
}

console.log('CREATE MODEL/RENDER TESTS PASSED');
