const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');
const template = JSON.parse(fs.readFileSync(path.join(ROOT, 'create/templates/personal-home.json'), 'utf8'));
require('../extension/create/shared/fonts.data.js');
require('../extension/create/src/art.js');
require('../extension/create/src/theme-css.js');
require('../extension/create/src/model.js');
require('../extension/create/src/render.js');
const M = globalThis.__DTL_CREATE_MODEL;
const R = globalThis.__DTL_CREATE_RENDER;
const ART = globalThis.__DTL_CREATE_ART;

function blockOf(doc, kind) {
  return doc.blocks.find(block => block.kind === kind);
}
function countMatches(text, re) {
  return (text.match(re) || []).length;
}
function kitchenDoc(theme) {
  const assets = theme.assets;
  const doc = {
    schemaVersion: 'create/2',
    documentId: 'doc-kitchen',
    templateId: template.id,
    templateVersion: template.version,
    themeId: theme.id,
    revision: 0,
    blocks: [],
    layout: {},
  };
  const add = (id, kind, fields) => {
    const block = M.instantiateBlock(template, theme, kind, id);
    Object.assign(block.fields, fields);
    doc.blocks.push(block);
    const entry = M.layoutEntryFor(template, theme, block);
    if (entry) doc.layout[block.id] = entry;
  };
  add('masthead', 'masthead', { brand: '全区块', links: [{ id: 'n1', label: '作品', href: '#work' }] });
  add('hero', 'hero-split', {
    note: '题注', title: '图文分栏', summary: '简介', primaryLabel: '查看', primaryTarget: '#work',
    assetId: assets[0], alt: '图', caption: '图注',
  });
  add('cover', 'hero-cover', {
    note: '封面', title: '满屏封面', summary: '封面简介', primaryLabel: '看看', primaryTarget: '#work',
    assetId: assets[1], alt: '', caption: '封面图注',
  });
  add('work', 'work-grid', {
    title: '作品', intro: '导语',
    items: [
      { id: 'w1', title: '作品一', summary: '说明', meta: '2026', href: 'https://example.com/', assetId: assets[0] },
      { id: 'w2', title: '作品二', summary: '', meta: '', href: null, assetId: assets[1] },
    ],
  });
  add('about', 'about', {
    title: '关于', body: '自述正文',
    facts: [{ id: 'f1', label: '坐标', value: '杭州' }],
  });
  add('now', 'now', {
    title: '近况',
    items: [{ id: 't1', date: '12.20', text: '更新一' }, { id: 't2', date: '', text: '更新二' }],
  });
  add('quote', 'quote', { text: '一句引用', source: '— 笔记' });
  add('links', 'links', {
    title: '联系', intro: '找我',
    links: [
      { id: 'l1', label: '写信', note: 'hello@example.com', href: 'hello@example.com' },
      { id: 'l2', label: 'GitHub', note: '', href: 'https://github.com/' },
    ],
  });
  add('image', 'image', { assetId: assets[2], alt: '插图', caption: '图注' });
  add('footer', 'footer', { note: '© 2026', links: [{ id: 'fl1', label: '邮件', href: 'hello@example.com' }] });
  return doc;
}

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
    const fonts = fs.readFileSync(path.join(ROOT, 'extension/create/shared/fonts.data.js'), 'utf8');
    assert.equal(countMatches(fonts, /data:font\/woff2;base64,/g), 9, '9 embedded font files');
    console.log('shared create files in sync');
  }

  // --- template v2 shape ---
  {
    assert.equal(template.id, 'personal-home');
    assert.equal(template.version, 2);
    assert.deepEqual(template.themes.map(theme => theme.id), ['paper', 'warm', 'editorial', 'tide-index']);
    const kinds = Object.keys(template.blocks).sort();
    assert.deepEqual(kinds, ['about', 'footer', 'hero-cover', 'hero-split', 'image', 'links', 'masthead', 'now', 'quote', 'work-grid'].sort());
    for (const theme of template.themes) {
      for (const entry of theme.skeleton) {
        assert.ok(template.blocks[entry.kind], `${theme.id}: unknown skeleton kind ${entry.kind}`);
        assert.ok(theme.sample[entry.id], `${theme.id}: missing sample ${entry.id}`);
        for (const asset of theme.assets) {
          assert.ok(ART.assets[asset], `missing art asset ${asset}`);
          assert.equal(ART.assets[asset].theme, theme.id, `asset ${asset} belongs to ${theme.id}`);
        }
      }
      assert.equal(theme.swatch.length >= 2, true);
    }
    for (const block of Object.values(template.blocks)) {
      assert.ok(block.label && block.labelEn && block.hint);
      assert.ok(template.defaultConfig.blockGroups.some(group => group.id === block.group), `${block.kind} group`);
    }
    console.log('template v2 shape ok');
  }

  // --- documents: sample valid + complete, blank structurally valid + incomplete ---
  for (const theme of template.themes) {
    const sample = M.createDocument(template, theme.id, { sample: true });
    assert.equal(sample.schemaVersion, 'create/2');
    assert.equal(sample.themeId, theme.id);
    assert.equal(sample.revision, 0);
    const check = M.validateDocument(sample, template);
    assert.equal(check.ok, true, `${theme.id} sample invalid: ${check.errors.join('; ')}`);
    assert.deepEqual(M.completenessErrors(sample, template), [], `${theme.id} sample incomplete`);

    const blank = M.createDocument(template, theme.id, { sample: false });
    const blankCheck = M.validateDocument(blank, template);
    assert.equal(blankCheck.ok, true, `${theme.id} blank invalid: ${blankCheck.errors.join('; ')}`);
    assert.ok(M.completenessErrors(blank, template).length > 0, `${theme.id} blank should need content`);
    const hero = blockOf(blank, theme.id === 'warm' ? 'hero-cover' : 'hero-split');
    assert.equal(hero.fields.title, '');
    assert.ok(theme.assets.includes(hero.fields.assetId));
    const work = blockOf(blank, 'work-grid');
    assert.ok(work.fields.items.length >= 1);
    assert.equal(work.fields.items[0].title, '');
  }
  {
    const paper = M.createDocument(template, 'paper', { sample: true });
    assert.equal(paper.layout.hero.ratio, 0.56);
    assert.equal(paper.layout.work.columns, 3);
    const editorial = M.createDocument(template, 'editorial', { sample: true });
    assert.equal(editorial.layout.hero.ratio, 0.58);
    assert.equal(editorial.layout.work.columns, 2);
    const warm = M.createDocument(template, 'warm', { sample: true });
    assert.equal(warm.layout.hero, undefined);
    assert.equal(warm.layout.work.columns, 3);
    console.log('sample/blank documents ok');
  }

  // --- validation negatives (structural) ---
  {
    const bad = (mutate, label) => {
      const doc = M.createDocument(template, 'paper', { sample: true });
      mutate(doc);
      const check = M.validateDocument(doc, template);
      assert.equal(check.ok, false, label);
      return check.errors.join(' ');
    };
    assert.match(bad(d => { blockOf(d, 'hero-split').fields.title = '字'.repeat(65); }, 'title length'), /超过 64/);
    assert.match(bad(d => { blockOf(d, 'hero-split').fields.title = 5; }, 'title type'), /必须是文字/);
    assert.match(bad(d => { blockOf(d, 'hero-split').fields.unknown = 'x'; }, 'extra field'), /未知字段/);
    assert.match(bad(d => { delete blockOf(d, 'hero-split').fields.title; }, 'missing field'), /缺少字段/);
    assert.match(bad(d => { blockOf(d, 'hero-split').fields.assetId = 'nope'; }, 'bad asset'), /画面选项/);
    assert.match(bad(d => { blockOf(d, 'masthead').fields.links[0].href = 'http://example.com'; }, 'http href'), /https/);
    assert.match(bad(d => { blockOf(d, 'masthead').fields.links[0].href = 'javascript:alert(1)'; }, 'javascript href'), /https|邮箱/);
    assert.match(bad(d => { blockOf(d, 'masthead').fields.links[0].href = '#missing'; }, 'missing anchor'), /本页没有这个区块/);
    assert.match(bad(d => { blockOf(d, 'masthead').fields.links[0].href = 'https://u:p@example.com/'; }, 'credentials'), /https/);
    assert.match(bad(d => { blockOf(d, 'masthead').fields.links[0].href = 'bad@'; }, 'bad email'), /邮箱/);
    assert.match(bad(d => { blockOf(d, 'work-grid').fields.items[1].id = blockOf(d, 'work-grid').fields.items[0].id; }, 'duplicate item ids'), /重复/);
    assert.match(bad(d => { d.blocks[1].id = d.blocks[0].id; }, 'duplicate block id'), /重复/);
    assert.match(bad(d => { d.blocks[1].id = 'bad id!'; }, 'bad block id'), /只允许/);
    assert.match(bad(d => { d.blocks[0].kind = 'nope'; }, 'bad kind'), /不是可用区块/);
    assert.match(bad(d => { d.blocks[0].extra = true; }, 'extra block key'), /未知字段/);
    assert.match(bad(d => { blockOf(d, 'work-grid').fields.items.push(...Array.from({ length: 7 }, (_, i) => ({ id: `x${i}`, title: 'x', summary: '', meta: '', href: null, assetId: themeAsset(d) }))); }, 'too many items'), /最多 9 项/);
    assert.match(bad(d => { d.layout.hero.ratio = 0.8; }, 'ratio bounds'), /0\.46–0\.64/);
    assert.match(bad(d => { d.layout.work.columns = 4; }, 'columns'), /2 或 3/);
    assert.match(bad(d => { d.layout.now = { ratio: 0.5 }; }, 'layout on plain block'), /没有可调布局/);
    assert.match(bad(d => { d.layout.unknown = { ratio: 0.5 }; }, 'unknown layout key'), /没有可调布局/);
    assert.match(bad(d => { d.themeId = 'neon'; }, 'unknown theme'), /themeId/);
    assert.match(bad(d => { d.templateVersion = 1; }, 'version'), /templateVersion/);
    assert.match(bad(d => { d.schemaVersion = 'create/1'; }, 'schema'), /create\/2/);
    assert.match(bad(d => { d.blocks = {}; }, 'blocks not array'), /blocks 必须是数组/);
    function themeAsset(doc) { return doc.themeId === 'paper' ? 'paper-street' : 'x'; }
    console.log('structural validation negatives ok');
  }

  // --- completeness ---
  {
    const base = () => M.createDocument(template, 'paper', { sample: true });
    {
      const doc = base();
      blockOf(doc, 'hero-split').fields.title = '';
      assert.ok(M.completenessErrors(doc, template).some(e => e.includes('缺少必填：主标题')));
    }
    {
      const doc = base();
      doc.blocks.push(M.instantiateBlock(template, M.themeById(template, 'paper'), 'hero-cover', 'cover'));
      assert.ok(M.completenessErrors(doc, template).some(e => e.includes('只能有一个主标题区块')));
    }
    {
      const doc = base();
      doc.blocks = doc.blocks.filter(block => block.kind !== 'hero-split');
      delete doc.layout.hero;
      assert.ok(M.completenessErrors(doc, template).some(e => e.includes('需要一个主标题区块')));
    }
    {
      const doc = base();
      blockOf(doc, 'work-grid').fields.items = [];
      assert.ok(M.completenessErrors(doc, template).some(e => e.includes('至少需要 1 项')));
    }
    {
      const doc = base();
      blockOf(doc, 'work-grid').fields.items[0].title = '';
      assert.ok(M.completenessErrors(doc, template).some(e => e.includes('作品名')));
    }
    {
      const doc = base();
      blockOf(doc, 'footer').fields.note = '';
      assert.deepEqual(M.completenessErrors(doc, template), []);
    }
    {
      const doc = base();
      blockOf(doc, 'masthead').fields.links[0].href = '#missing';
      assert.ok(M.completenessErrors(doc, template).some(e => e.includes('本页没有这个区块')));
    }
    console.log('completeness checks ok');
  }

  // --- href + email helpers ---
  {
    const doc = M.createDocument(template, 'paper', { sample: true });
    const anchors = M.anchorSet(doc);
    assert.equal(anchors.has('#work'), true);
    assert.equal(M.safeHref('#work', anchors), '#work');
    assert.equal(M.safeHref('https://example.com/a', anchors), 'https://example.com/a');
    assert.equal(M.safeHref('hello@example.com', anchors), 'mailto:hello@example.com');
    assert.equal(M.safeHref('  hello@example.com  ', anchors), 'mailto:hello@example.com');
    assert.equal(M.safeHref('mailto:hello@example.com', anchors), 'mailto:hello@example.com');
    assert.equal(M.safeHref('MAILTO:hello@example.com?subject=Hi', anchors), 'mailto:hello@example.com');
    assert.equal(M.safeHref('javascript:alert(1)', anchors), null);
    assert.equal(M.safeHref('http://example.com', anchors), null);
    assert.equal(M.safeHref('https://u:p@example.com/', anchors), null);
    assert.equal(M.safeHref('#nope', anchors), null);
    assert.equal(M.safeHref('bad@', anchors), null);
    assert.equal(M.safeHref('', anchors), null);
    assert.equal(M.safeHref(null, anchors), null);
    assert.equal(M.hrefError('#work', anchors), '');
    assert.equal(M.hrefError('hello@example.com', anchors), '');
    assert.notEqual(M.hrefError('#nope', anchors), '');
    assert.notEqual(M.hrefError('hello@', anchors), '');
    assert.notEqual(M.hrefError('hello', anchors), '');
    console.log('href/email helpers ok');
  }

  // --- layout metrics + grid rules ---
  {
    const doc = M.createDocument(template, 'paper', { sample: true });
    const hero = blockOf(doc, 'hero-split');
    const cfg = M.splitConfig(template, hero);
    const m1440 = M.splitMetrics(0.56, 1440, template, hero);
    assert.equal(m1440.content, 1120);
    assert.equal(m1440.W, 1088);
    assert.ok(Math.abs(m1440.left - 609.28) < 0.01 && Math.abs(m1440.right - 478.72) < 0.01);
    const m768 = M.splitMetrics(0.56, 768, template, hero);
    assert.equal(m768.content, 720);
    assert.equal(m768.W, 688);
    assert.ok(Math.abs(m768.left - 385.28) < 0.01 && Math.abs(m768.right - 302.72) < 0.01);
    const mMax = M.splitMetrics(0.64, 768, template, hero);
    assert.ok(Math.abs(mMax.left - 440.32) < 0.01 && Math.abs(mMax.right - 247.68) < 0.01);
    const mMin = M.splitMetrics(0.46, 768, template, hero);
    assert.ok(Math.abs(mMin.left - 320) < 0.01 && Math.abs(mMin.right - 368) < 0.01);
    assert.equal(M.splitMetrics(0.56, 390, template, hero).stacked, true);
    assert.equal(M.splitMetrics(0.56, 390, template, hero).content, 358);
    assert.equal(M.splitMetrics(0.56, 320, template, hero).content, 288);
    assert.equal(M.clampRatio(0.8, cfg), 0.64);
    assert.equal(M.clampRatio(0.4, cfg), 0.46);
    assert.deepEqual(M.layoutForBlock(template, doc, hero, 1440), { type: 'split', columns: 2, ratio: 0.56 });
    assert.deepEqual(M.layoutForBlock(template, doc, hero, 390), { type: 'split', columns: 1, ratio: 0.56 });
    const work = blockOf(doc, 'work-grid');
    assert.deepEqual(M.layoutForBlock(template, doc, work, 1440), { type: 'grid', columns: 3 });
    assert.deepEqual(M.layoutForBlock(template, doc, work, 800), { type: 'grid', columns: 2 });
    assert.deepEqual(M.layoutForBlock(template, doc, work, 390), { type: 'grid', columns: 1 });
    doc.layout.work.columns = 2;
    assert.deepEqual(M.layoutForBlock(template, doc, work, 1440), { type: 'grid', columns: 2 });
    assert.equal(M.layoutForBlock(template, doc, blockOf(doc, 'now'), 1440), null);
    const editorial = M.createDocument(template, 'editorial', { sample: true });
    assert.deepEqual(M.layoutForBlock(template, editorial, blockOf(editorial, 'work-grid'), 1440), { type: 'grid', columns: 2 });

    const imageDoc = kitchenDoc(template.themes[0]);
    const image = blockOf(imageDoc, 'image');
    assert.deepEqual(M.layoutEntryFor(template, template.themes[0], image), { aspect: 'wide', spacing: 'normal' });
    assert.deepEqual(M.layoutForBlock(template, imageDoc, image, 1440), { type: 'media', aspect: 'wide', spacing: 'normal' });
    imageDoc.layout[image.id] = { aspect: 'portrait', spacing: 'airy' };
    assert.deepEqual(M.layoutForBlock(template, imageDoc, image, 1440), { type: 'media', aspect: 'portrait', spacing: 'airy' });
    assert.equal(M.validateDocument(imageDoc, template).ok, true, 'valid media layout');
    imageDoc.layout[image.id] = { aspect: 'tall', spacing: 'normal' };
    const badImageLayout = M.validateDocument(imageDoc, template);
    assert.equal(badImageLayout.ok, false, 'invalid aspect rejected');
    assert.match(badImageLayout.errors.join(' '), /aspect/);
    console.log('layout metrics ok');
  }

  // --- rendering: all themes export/edit/blank, email, safety ---
  for (const theme of template.themes) {
    const doc = M.createDocument(template, theme.id, { sample: true });
    const title = blockOf(doc, theme.id === 'warm' ? 'hero-cover' : 'hero-split').fields.title;
    const exported = R.renderDocumentHtml(doc, template, { mode: 'export', widthPx: 1440 });
    assert.ok(exported.includes(`theme-${theme.id}`));
    assert.equal(countMatches(exported, /<h1\b/g), 1, `${theme.id} one h1`);
    assert.ok(exported.includes(title));
    assert.ok(!/<script/i.test(exported), 'export has no scripts');
    assert.ok(!exported.includes('data-block-id'), 'export has no edit hooks');
    assert.ok(!exported.includes('split-handle'), 'export has no split handle');
    assert.ok(!exported.includes('class="ph"'), 'export has no placeholders');
    assert.ok(exported.includes('data:font/woff2;base64,'), 'export embeds fonts');
    const sampleJson = JSON.stringify(theme.sample);
    if (sampleJson.includes('@')) assert.ok(exported.includes('href="mailto:'), `${theme.id} plain email renders as mailto`);
    assert.ok(exported.includes('id="hero"') && exported.includes('id="work"'));
    if (sampleJson.includes('https://')) assert.ok(exported.includes('target="_blank"'), `${theme.id} external links open in new tab`);

    const edit = R.renderDocumentHtml(doc, template, { mode: 'edit', selectedBlockId: 'hero', widthPx: 1440 });
    assert.ok(edit.includes('data-block-id="hero"'));
    assert.ok(edit.includes('is-selected'));
    if (theme.id !== 'warm') {
      assert.ok(edit.includes('data-handle="hero"'), `${theme.id} split handle in edit`);
      assert.ok(edit.includes('--split-ratio:'));
    } else {
      assert.ok(!edit.includes('data-handle='), 'warm cover has no split handle element');
    }

    const blank = M.createDocument(template, theme.id, { sample: false });
    const blankEdit = R.renderDocumentHtml(blank, template, { mode: 'edit', selectedBlockId: 'hero', widthPx: 1440 });
    assert.ok(blankEdit.includes('class="ph"'), `${theme.id} blank edit placeholders`);
    assert.ok(blankEdit.includes('data-block-id="hero"'));
    assert.ok(!/<script/i.test(blankEdit));
    assert.equal(countMatches(blankEdit, /<h1\b/g), 1);
  }
  console.log('theme render export/edit/blank ok');

  // --- tide-index memory point (:target tide tag) ---
  {
    const doc = M.createDocument(template, 'tide-index', { sample: true });
    const exported = R.renderDocumentHtml(doc, template, { mode: 'export', widthPx: 1440 });
    assert.ok(exported.includes('href="#plate"'), 'sample links to the full plate');
    assert.ok(exported.includes('id="plate"'), 'plate anchor exists');
    assert.ok(exported.includes('image-aspect-wide image-spacing-airy'), 'plate starts wide + airy');
    assert.ok(exported.includes('.theme-tide-index.mode-export .image:target .image-frame::after'), 'tide tag CSS present');
    assert.ok(exported.includes('scroll-margin-block-start'), 'anchor scroll margin present');
    assert.ok(!/<script/i.test(exported), 'tide export has no scripts');
    const edit = R.renderDocumentHtml(doc, template, { mode: 'edit', selectedBlockId: 'plate', widthPx: 1440 });
    assert.ok(edit.includes('data-block-id="plate"'));
    assert.ok(edit.includes('class="mode-edit theme-tide-index"'));
    assert.ok(exported.includes('.theme-tide-index.mode-export .image:target'), 'target tag is scoped to export/preview');
    console.log('tide-index memory point ok');
  }

  // --- escaping and URL safety ---
  {
    const doc = M.createDocument(template, 'paper', { sample: true });
    const hero = blockOf(doc, 'hero-split');
    hero.fields.title = '<img src=x onerror=alert(1)>';
    hero.fields.summary = '"><script>alert(1)</script>';
    blockOf(doc, 'work-grid').fields.items[0].href = 'javascript:alert(1)';
    const html = R.renderDocumentHtml(doc, template, { mode: 'export' });
    assert.ok(html.includes('&lt;img src=x onerror=alert(1)&gt;'));
    assert.ok(!html.includes('<img src=x'));
    assert.ok(!/<script>alert\(1\)<\/script>/i.test(html));
    assert.ok(!html.includes('javascript:alert(1)'));
  }
  console.log('escaping and URL safety ok');

  // --- all block kinds render in all themes ---
  for (const theme of template.themes) {
    const doc = kitchenDoc(theme);
    const check = M.validateDocument(doc, template);
    assert.equal(check.ok, true, `${theme.id} kitchen invalid: ${check.errors.join('; ')}`);
    const html = R.renderDocumentHtml(doc, template, { mode: 'export', widthPx: 1440 });
    for (const kind of Object.keys(template.blocks)) {
      assert.ok(html.includes(`block-${kind}`), `${theme.id} renders ${kind}`);
    }
    assert.ok(!/<script/i.test(html));
    assert.ok(html.includes('mailto:hello@example.com'));
    assert.equal(countMatches(html, /<h1\b/g), 2, 'kitchen has two hero blocks');
    const image = blockOf(doc, 'image');
    const defaultImageLayout = M.layoutEntryFor(template, theme, image);
    assert.ok(
      html.includes(`image-aspect-${defaultImageLayout.aspect} image-spacing-${defaultImageLayout.spacing}`),
      `${theme.id} default image layout classes`,
    );
    doc.layout[image.id] = { aspect: 'portrait', spacing: 'airy' };
    const restyled = R.renderDocumentHtml(doc, template, { mode: 'export', widthPx: 1440 });
    assert.ok(restyled.includes('image-aspect-portrait image-spacing-airy'), `${theme.id} custom image layout classes`);
  }
  console.log('all block kinds × themes render ok');

  // --- validator integration (v2) ---
  {
    const { pathToFileURL } = require('node:url');
    const m = await import(pathToFileURL(path.join(ROOT, 'create/validate.mjs')).href);
    const doc = M.createDocument(template, 'paper', { sample: true });
    const hero = blockOf(doc, 'hero-split');
    const layout = M.layoutForBlock(template, doc, hero, 1440);
    const request = {
      schemaVersion: 'create-request/2',
      id: 'create-int-1',
      documentId: doc.documentId,
      templateId: template.id,
      templateVersion: template.version,
      themeId: doc.themeId,
      blockId: hero.id,
      blockKind: hero.kind,
      baseRevision: doc.revision,
      widthPx: 1440,
      layout: { type: layout.type, columns: layout.columns },
      question: '把主行动写得更具体。',
      fields: ['title', 'primaryLabel'],
      currentText: { primaryLabel: hero.fields.primaryLabel },
    };
    assert.deepEqual(m.validateCreateRequest(request, template), { ok: true });
    const answer = {
      schemaVersion: 'create-answer/2',
      requestId: request.id,
      documentId: doc.documentId,
      blockId: hero.id,
      baseRevision: doc.revision,
      summary: '具体化主行动。',
      ops: [{ op: 'replaceField', field: 'primaryLabel', value: '浏览作品' }],
    };
    const current = {
      templateId: doc.templateId,
      templateVersion: doc.templateVersion,
      documentId: doc.documentId,
      blockId: hero.id,
      blockKind: hero.kind,
      revision: doc.revision,
    };
    assert.deepEqual(m.validateCreateAnswer(answer, { template, request, current }), { ok: true });
    assert.equal(m.validateCreateAnswer(answer, { template, request, current: { ...current, revision: 9 } }).ok, false);
    assert.equal(m.validateCreateAnswer({ ...answer, ops: [{ op: 'replaceField', field: 'primaryTarget', value: '#work' }] }, { template, request, current }).ok, false);

    const imageDoc = kitchenDoc(template.themes[0]);
    const image = blockOf(imageDoc, 'image');
    const imageLayout = M.layoutForBlock(template, imageDoc, image, 1440);
    const imageRequest = {
      ...request,
      id: 'create-int-image',
      blockId: image.id,
      blockKind: 'image',
      layout: { type: imageLayout.type, aspect: imageLayout.aspect, spacing: imageLayout.spacing },
      fields: ['caption'],
    };
    delete imageRequest.currentText;
    assert.deepEqual(m.validateCreateRequest(imageRequest, template), { ok: true });
    const imageAnswer = {
      ...answer,
      requestId: imageRequest.id,
      blockId: image.id,
      ops: [
        { op: 'replaceField', field: 'caption', value: '新的图注' },
        { op: 'setLayout', field: 'aspect', value: 'portrait' },
        { op: 'setLayout', field: 'spacing', value: 'compact' },
      ],
    };
    const imageCurrent = { ...current, blockId: image.id, blockKind: 'image' };
    assert.deepEqual(m.validateCreateAnswer(imageAnswer, { template, request: imageRequest, current: imageCurrent }), { ok: true });
    assert.equal(m.validateCreateAnswer({ ...imageAnswer, ops: [{ op: 'setLayout', field: 'aspect', value: 'tall' }] }, { template, request: imageRequest, current: imageCurrent }).ok, false);
  }
  console.log('validator integration ok');

  console.log('ALL TESTS PASSED');
})().catch(err => {
  console.error(err);
  process.exit(1);
});
