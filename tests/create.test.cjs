const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');
const template = JSON.parse(fs.readFileSync(path.join(ROOT, 'create/templates/personal-home.json'), 'utf8'));
require('../extension/create/src/model.js');
require('../extension/create/src/render.js');
const M = globalThis.__DTL_CREATE_MODEL;
const R = globalThis.__DTL_CREATE_RENDER;

(async () => {
  // --- shared copies stay in sync with create/ sources ---
  {
    assert.equal(
      fs.readFileSync(path.join(ROOT, 'extension/create/shared/validate.mjs'), 'utf8'),
      fs.readFileSync(path.join(ROOT, 'create/validate.mjs'), 'utf8'),
      'shared validate.mjs must match create/validate.mjs (run build-create.mjs)',
    );
    assert.equal(
      fs.readFileSync(path.join(ROOT, 'extension/create/shared/personal-home.json'), 'utf8'),
      fs.readFileSync(path.join(ROOT, 'create/templates/personal-home.json'), 'utf8'),
      'shared template JSON must match create/templates/personal-home.json',
    );
    console.log('shared create files in sync');
  }

  // --- default document + validation ---
  {
    const doc = M.defaultDocument(template);
    assert.equal(doc.schemaVersion, 'create/1');
    assert.equal(doc.templateId, 'personal-home');
    assert.equal(doc.revision, 0);
    assert.equal(doc.layout.ratios['hero-split'], 0.6);
    assert.equal(doc.layout.desktopWorkColumns, 3);
    const check = M.validateDocument(doc, template);
    assert.equal(check.ok, true, JSON.stringify(check.errors));
    console.log('default document valid');
  }

  // --- validation negatives ---
  {
    const bad = (mutate, label) => {
      const doc = M.defaultDocument(template);
      mutate(doc);
      const check = M.validateDocument(doc, template);
      assert.equal(check.ok, false, label);
      return check.errors.join(' ');
    };
    assert.match(bad(d => { d.blocks.masthead.fields.links[0].href = 'http://example.com'; }, 'http href'), /https|#/);
    assert.match(bad(d => { d.blocks.masthead.fields.links[0].href = 'javascript:alert(1)'; }, 'javascript href'), /https|#/);
    assert.match(bad(d => { d.blocks.masthead.fields.links[0].href = '#missing'; }, 'missing anchor'), /锚点/);
    assert.match(bad(d => { d.blocks.masthead.fields.links[0].href = 'https://u:p@example.com/'; }, 'credentials'), /https/);
    assert.match(bad(d => { d.blocks['hero-copy'].fields.title = ''; }, 'empty title'), /不能为空/);
    assert.match(bad(d => { d.blocks['hero-copy'].fields.primaryTarget = null; }, 'null target'), /不能为空/);
    assert.match(bad(d => { d.blocks['hero-copy'].fields.primaryTarget = '#nope'; }, 'bad target'), /锚点/);
    assert.match(bad(d => { d.blocks['hero-media'].fields.assetId = 'missing'; }, 'bad asset'), /素材/);
    assert.match(bad(d => { d.blocks['featured-work'].fields.items[1].id = 'walk-notebook'; }, 'duplicate ids'), /重复/);
    assert.match(bad(d => { d.layout.ratios['hero-split'] = 0.8; }, 'ratio bounds'), /0\.52–0\.68/);
    assert.match(bad(d => { d.layout.desktopWorkColumns = 4; }, 'columns'), /2 或 3/);
    assert.match(bad(d => { d.blocks.extra = { fields: {} }; }, 'extra block'), /未知区块/);
    assert.match(bad(d => { d.blocks['hero-copy'].fields.unknown = 'x'; }, 'extra field'), /未知字段/);
    assert.match(bad(d => { d.templateVersion = 9; }, 'version'), /templateVersion/);
    const okHttps = M.defaultDocument(template);
    okHttps.blocks['featured-work'].fields.items[0].href = 'https://example.com/work';
    assert.equal(M.validateDocument(okHttps, template).ok, true);
    console.log('document validation negatives ok');
  }

  // --- href helpers ---
  {
    const anchors = M.anchorSet(template);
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
    const m1440 = M.heroMetrics(0.6, 1440, template);
    assert.equal(m1440.content, 1120);
    assert.ok(Math.abs(m1440.left - 652.8) < 0.01);
    assert.ok(Math.abs(m1440.right - 435.2) < 0.01);
    const m768 = M.heroMetrics(0.6, 768, template);
    assert.equal(m768.content, 720);
    assert.equal(m768.W, 688);
    assert.ok(Math.abs(m768.left - 412.8) < 0.01);
    assert.ok(Math.abs(m768.right - 275.2) < 0.01);
    const m768max = M.heroMetrics(0.68, 768, template);
    assert.ok(Math.abs(m768max.right - 240) < 0.01);
    assert.ok(Math.abs(m768max.left - 448) < 0.01);
    const m768min = M.heroMetrics(0.52, 768, template);
    assert.ok(Math.abs(m768min.left - 360) < 0.01);
    assert.equal(M.heroMetrics(0.6, 390, template).stacked, true);
    assert.equal(M.heroMetrics(0.6, 390, template).content, 358);
    assert.equal(M.heroMetrics(0.6, 320, template).content, 288);
    assert.equal(M.clampRatio(0.8, M.heroGroup(template)), 0.68);
    assert.equal(M.clampRatio(0.5, M.heroGroup(template)), 0.52);
    console.log('hero layout metrics ok');
  }

  // --- layoutForBlock matches the validator rules ---
  {
    const doc = M.defaultDocument(template);
    assert.deepEqual(M.layoutForBlock(template, doc, 'hero-copy', 1440), { group: 'hero-split', columns: 2 });
    assert.deepEqual(M.layoutForBlock(template, doc, 'hero-copy', 768), { group: 'hero-split', columns: 2 });
    assert.deepEqual(M.layoutForBlock(template, doc, 'hero-copy', 390), { group: 'hero-split', columns: 1 });
    assert.deepEqual(M.layoutForBlock(template, doc, 'featured-work', 1440), { group: 'work-grid', columns: 3 });
    assert.deepEqual(M.layoutForBlock(template, doc, 'featured-work', 800), { group: 'work-grid', columns: 2 });
    assert.deepEqual(M.layoutForBlock(template, doc, 'featured-work', 390), { group: 'work-grid', columns: 1 });
    doc.layout.desktopWorkColumns = 2;
    assert.deepEqual(M.layoutForBlock(template, doc, 'featured-work', 1440), { group: 'work-grid', columns: 2 });
    assert.equal(M.layoutForBlock(template, doc, 'now', 1440), null);
    assert.equal(M.layoutForBlock(template, doc, 'footer', 1440), null);
    console.log('layoutForBlock ok');
  }

  // --- validator integration ---
  {
    const { validateCreateRequest, validateCreateAnswer } = await import(
      new URL('../create/validate.mjs', require('node:url').pathToFileURL(__filename)).href
    );
    const doc = M.defaultDocument(template);
    const request = {
      schemaVersion: 'create-request/1',
      id: 'create-test-1',
      documentId: doc.documentId,
      templateId: template.id,
      templateVersion: template.version,
      blockId: 'hero-copy',
      baseRevision: doc.revision,
      widthPx: 1440,
      layout: M.layoutForBlock(template, doc, 'hero-copy', 1440),
      question: '请把主行动写得更具体。',
      fields: ['eyebrow', 'title', 'summary', 'primaryLabel'],
      currentText: { primaryLabel: doc.blocks['hero-copy'].fields.primaryLabel },
    };
    assert.deepEqual(validateCreateRequest(request, template), { ok: true });
    assert.equal(validateCreateRequest({ ...request, currentText: { custom: 'x' } }, template).ok, false);
    assert.equal(validateCreateRequest({ ...request, layout: { group: 'hero-split', columns: 1 } }, template).ok, false);
    const answer = {
      schemaVersion: 'create-answer/1',
      requestId: request.id,
      documentId: request.documentId,
      blockId: request.blockId,
      baseRevision: request.baseRevision,
      summary: '把主行动改成浏览路线。',
      ops: [{ op: 'replaceField', field: 'primaryLabel', value: '浏览路线' }],
    };
    const current = {
      templateId: doc.templateId,
      templateVersion: doc.templateVersion,
      documentId: doc.documentId,
      blockId: 'hero-copy',
      revision: doc.revision,
    };
    assert.deepEqual(validateCreateAnswer(answer, { template, request, current }), { ok: true });
    assert.equal(validateCreateAnswer({ ...answer, baseRevision: 9 }, { template, request, current }).ok, false);
    assert.equal(validateCreateAnswer(answer, { template, request, current: { ...current, revision: 1 } }).ok, false);
    assert.equal(validateCreateAnswer({ ...answer, ops: [{ op: 'replaceField', field: 'primaryTarget', value: '#now' }] }, { template, request, current }).ok, false);
    console.log('validator integration ok');
  }

  // --- render: export / edit / wireframe ---
  {
    const doc = M.defaultDocument(template);
    const exported = R.renderDocumentHtml(doc, template, { mode: 'export', view: 'example' });
    assert.ok(exported.startsWith('<!doctype html>'));
    assert.ok(exported.includes('<title>把日常做成小网站</title>'));
    assert.equal((exported.match(/<h1>/g) || []).length, 1);
    assert.ok(exported.includes('id="featured-work"'));
    assert.ok(exported.includes('id="now"'));
    assert.ok(exported.includes('id="footer"'));
    assert.ok(exported.includes('data:image/svg+xml'));
    assert.ok(exported.includes('--hero-ratio: 0.6'));
    assert.ok(exported.includes('--work-cols: 3'));
    assert.ok(exported.includes('精选作品'));
    assert.ok(!exported.includes('<script'));
    assert.ok(!exported.includes('data-block-id'));
    assert.ok(!exported.includes('split-handle'));
    assert.ok(!exported.includes('contenteditable'));

    const edit = R.renderDocumentHtml(doc, template, { mode: 'edit', view: 'example', selectedBlockId: 'hero-copy' });
    assert.ok(edit.includes('data-block-id="hero-copy"'));
    assert.ok(edit.includes('split-handle'));
    assert.ok(edit.includes('role="separator"'));
    assert.ok(edit.includes('is-selected'));

    const wire = R.renderDocumentHtml(doc, template, { mode: 'edit', view: 'wireframe', selectedBlockId: 'hero-copy' });
    assert.ok(wire.includes('view-wireframe'));
    assert.ok(wire.includes('wf-label'));
    assert.ok(wire.includes('首屏 · 眉题 · 主标题 · 简介 · 主行动'));
    assert.ok(wire.includes('data-block-id="hero-copy"'));
    assert.ok(wire.includes('is-selected'));
    assert.ok(wire.includes('split-handle'));

    const xss = M.defaultDocument(template);
    xss.blocks.masthead.fields.links[0].href = 'javascript:alert(1)';
    xss.blocks['hero-copy'].fields.title = '<img src=x onerror=alert(1)>';
    const unsafe = R.renderDocumentHtml(xss, template, { mode: 'edit', view: 'example' });
    assert.ok(!unsafe.includes('javascript:'));
    assert.ok(!unsafe.includes('<img src=x'));
    assert.ok(unsafe.includes('&lt;img src=x onerror=alert(1)&gt;'));
    console.log('render export/edit/wireframe ok');
  }

  console.log('CREATE MODEL/RENDER TESTS PASSED');
})().catch(err => {
  console.error('CREATE MODEL/RENDER TESTS FAILED:', err && err.stack ? err.stack : err);
  process.exit(1);
});
