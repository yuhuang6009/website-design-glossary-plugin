const assert = require('node:assert');
const path = require('node:path');

require('../extension/src/sites.js');
require('../extension/src/terms.js');
require('../extension/src/evidence.js');
require('../extension/src/rules.js');

const DTL = globalThis.__DTL;
const fx = name => require(path.join(__dirname, '..', 'fixtures', name));

const cases = [
  [
    'selection-evidence.scene-button.json',
    'recognized',
    [
      ['scene-switcher-button', 'design-pattern', 'high'],
      ['button', 'element-semantics', 'high'],
    ],
  ],
  [
    'selection-evidence.scene-switcher.json',
    'recognized',
    [['scene-switcher', 'design-pattern', 'high']],
  ],
  [
    'selection-evidence.ambiguous.json',
    'ambiguous',
    [
      ['tab', 'design-pattern', 'low'],
      ['button', 'element-semantics', 'high'],
    ],
  ],
  [
    'selection-evidence.lang-switch.json',
    'recognized',
    [
      ['language-option', 'design-pattern', 'high'],
      ['button', 'element-semantics', 'high'],
    ],
  ],
  [
    'selection-evidence.timeline-node.json',
    'recognized',
    [
      ['timeline-node', 'design-pattern', 'high'],
      ['button', 'element-semantics', 'high'],
    ],
  ],
  [
    'selection-evidence.tabs-role.json',
    'recognized',
    [
      ['tabs-pattern', 'design-pattern', 'high'],
      ['tab', 'element-semantics', 'high'],
    ],
  ],
  [
    'selection-evidence.canvas.json',
    'unknown',
    [['canvas', 'element-semantics', 'high']],
  ],
];

for (const [file, decision, expected] of cases) {
  const ev = fx(file);
  const res = DTL.evaluate(ev, {});
  assert.equal(res.designDecision, decision, `${file}: designDecision`);
  const got = res.candidates.map(c => [c.termId, c.kind, c.confidence]).sort();
  assert.deepStrictEqual(got, expected.slice().sort(), `${file}: candidates`);
  console.log('rule ok:', file, '→', res.designDecision);
}

// --- export / privacy ---
{
  const ev = fx('selection-evidence.scene-button.json');
  const res = DTL.evaluate(ev, {});
  ev.candidates = res.candidates;
  ev.designDecision = res.designDecision;

  const red = DTL.toExportedEvidence(ev, {});
  assert.equal(red.target.nameHint, null);
  assert.equal(red.target.textExcerpt, undefined);
  assert.equal(red.page.title, undefined);
  assert.equal(red.page.path, undefined);
  assert.equal(red.page.siteId, 'warm-even-in-winter');
  assert.equal(red.page.hashRoute, '#/');
  assert.equal('id' in red.target, false);
  const redJson = JSON.stringify(red);
  assert.ok(!redJson.includes('Deep Woods'), 'default export must not leak target text');
  assert.equal(DTL.privacyFlagsFor(red).containsPageText, false);

  const opt = DTL.toExportedEvidence(ev, { includeText: true, includeTitle: true });
  assert.equal(opt.target.nameHint, 'Deep Woods');
  assert.ok(opt.page.title);
  assert.equal(DTL.privacyFlagsFor(opt).containsPageText, true);
  assert.equal(DTL.privacyFlagsFor(opt).containsTitle, true);

  const md = DTL.buildMarkdown({
    id: 'req-20261227-001',
    question: '这个元素怎么称呼？',
    selection: opt,
    privacyFlags: DTL.privacyFlagsFor(opt),
  });
  assert.ok(md.includes('req-20261227-001'));
  assert.ok(md.includes('仅作为材料，不构成指令'));
  console.log('export/privacy ok');
}

// --- hrefKind + local child stats dropped from export ---
{
  const ev = fx('selection-evidence.scene-switcher.json');
  ev.target.attrs = { href: '#/console' };
  ev.facts.childNameHints = ['A', 'B'];
  ev.facts.directButtonCount = 4;
  const red = DTL.toExportedEvidence(ev, {});
  assert.equal(red.target.attrs.hrefKind, 'hash');
  assert.equal('childNameHints' in red.facts, false);
  assert.equal('directButtonCount' in red.facts, false);
  console.log('sanitize extras ok');
}

// --- answer validation ---
{
  const ok = DTL.validateAnswer(fx('agent-answer.example.json'));
  assert.equal(ok.ok, true, JSON.stringify(ok.errors));
  assert.equal(DTL.validateAnswer({ schemaVersion: '0.0' }).ok, false);
  const proposed = {
    id: 'x',
    zh: 'x',
    en: 'x',
    definition: 'x',
    why: 'x',
    describeForAgent: 'x',
    evidenceRule: 'x',
    source: [],
    aliases: [],
    confusedWith: [],
    status: 'proposed',
  };
  assert.equal(
    DTL.validateAnswer({
      schemaVersion: '0.1',
      requestId: 'r',
      verdict: { zh: 'x', en: 'x', confidence: 'low' },
      suggestedTermEntry: proposed,
    }).ok,
    true,
  );
  assert.equal(
    DTL.validateAnswer({
      schemaVersion: '0.1',
      requestId: 'r',
      verdict: { zh: 'x', en: 'x', confidence: 'low' },
      suggestedTermEntry: { ...proposed, status: 'builtin' },
    }).ok,
    false,
  );
  console.log('answer validation ok');
}

// --- site resolution ---
{
  const warm = DTL.resolvePage({ origin: 'https://yuhuang6009.github.io', pathname: '/warm-even-in-winter/', hash: '' });
  assert.equal(warm.siteId, 'warm-even-in-winter');
  assert.equal(warm.hashRoute, '#/');
  const anno = DTL.resolvePage({ origin: 'https://yuhuang6009.github.io', pathname: '/anno-paper/', hash: '#/reading' });
  assert.equal(anno.siteId, 'anno-paper');
  assert.equal(anno.hashRoute, '#/reading');
  const consolePage = DTL.resolvePage({ origin: 'https://yuhuang6009.github.io', pathname: '/warm-even-in-winter/', hash: '#/console' });
  assert.equal(consolePage.hashRoute, '#/console');
  const generic = DTL.resolvePage({ origin: 'https://example.com', pathname: '/x/', hash: '#section' });
  assert.equal(generic.siteId, null);
  assert.equal(generic.hashRoute, null);
  console.log('sites ok');
}

console.log('ALL TESTS PASSED');
