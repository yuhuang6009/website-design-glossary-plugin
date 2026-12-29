const assert = require('node:assert');
const path = require('node:path');

require('../extension/src/sites.js');
require('../extension/src/terms.data.js');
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
  [
    'selection-evidence.sidebar-nav.json',
    'recognized',
    [
      ['sidebar-navigation', 'design-pattern', 'high'],
      ['navigation', 'element-semantics', 'high'],
    ],
  ],
  [
    'selection-evidence.breadcrumb.json',
    'recognized',
    [
      ['breadcrumb', 'design-pattern', 'high'],
      ['navigation', 'element-semantics', 'high'],
    ],
  ],
  [
    'selection-evidence.pagination.json',
    'recognized',
    [
      ['pagination', 'design-pattern', 'high'],
      ['navigation', 'element-semantics', 'high'],
    ],
  ],
  [
    'selection-evidence.combobox.json',
    'recognized',
    [
      ['combobox', 'design-pattern', 'high'],
      ['input', 'element-semantics', 'high'],
    ],
  ],
  [
    'selection-evidence.accordion-item.json',
    'recognized',
    [
      ['accordion', 'design-pattern', 'high'],
      ['button', 'element-semantics', 'high'],
    ],
  ],
  [
    'selection-evidence.work-card.json',
    'recognized',
    [['card', 'design-pattern', 'high']],
  ],
];

// --- new generic rule boundaries ---
{
  const single = structuredClone(fx('selection-evidence.accordion-item.json'));
  single.ancestors[0].expandedButtonCount = 1;
  const resSingle = DTL.evaluate(single, {});
  assert.equal(resSingle.candidates.some(c => c.termId === 'accordion'), false, 'single aria-expanded control is not accordion');
  assert.equal(resSingle.designDecision, 'unknown');

  const heading = structuredClone(fx('selection-evidence.work-card.json'));
  heading.target.tag = 'h3';
  heading.target.implicitRole = 'heading';
  heading.facts.descendantHeadingCount = 0;
  const resHeading = DTL.evaluate(heading, {});
  assert.equal(resHeading.candidates.some(c => c.termId === 'card'), false, 'heading inside a card stays heading');
  assert.ok(resHeading.candidates.some(c => c.termId === 'heading' && c.kind === 'element-semantics'));

  const sectionWrap = structuredClone(fx('selection-evidence.work-card.json'));
  sectionWrap.target.tag = 'section';
  sectionWrap.target.implicitRole = 'region';
  sectionWrap.target.classes = ['block', 'block-work-grid'];
  sectionWrap.facts.sameTagSiblingCount = 0;
  sectionWrap.facts.sameClassSiblingCount = 3;
  sectionWrap.facts.descendantHeadingCount = 4;
  sectionWrap.facts.descendantLinkCount = 3;
  const resSectionWrap = DTL.evaluate(sectionWrap, {});
  assert.equal(resSectionWrap.candidates.some(c => c.termId === 'card'), false, 'section wrapper around cards is not itself a card');

  const headerEv = structuredClone(fx('selection-evidence.work-card.json'));
  headerEv.target.tag = 'header';
  headerEv.target.implicitRole = 'banner';
  headerEv.target.classes = ['block', 'block-masthead'];
  headerEv.facts.landmark = 'header';
  headerEv.facts.descendantNavCount = 1;
  headerEv.facts.descendantHeadingCount = 0;
  headerEv.facts.descendantLinkCount = 4;
  const resHeader = DTL.evaluate(headerEv, {});
  assert.equal(resHeader.designDecision, 'recognized');
  assert.ok(resHeader.candidates.some(c => c.termId === 'header' && c.confidence === 'high'));

  const heroEv = structuredClone(fx('selection-evidence.work-card.json'));
  heroEv.target.tag = 'section';
  heroEv.target.implicitRole = 'region';
  heroEv.target.classes = ['block', 'block-hero-split'];
  heroEv.target.rect = { x: 0, y: 80, width: 1120, height: 560 };
  heroEv.facts.landmark = null;
  heroEv.facts.documentTopPx = 80;
  heroEv.facts.descendantH1Count = 1;
  heroEv.facts.descendantHeadingCount = 1;
  heroEv.facts.descendantLinkCount = 1;
  heroEv.facts.descendantButtonCount = 0;
  heroEv.facts.sameTagSiblingCount = 0;
  heroEv.facts.sameClassSiblingCount = 3;
  const resHero = DTL.evaluate(heroEv, {});
  assert.equal(resHero.designDecision, 'recognized');
  assert.ok(resHero.candidates.some(c => c.termId === 'hero' && c.confidence === 'high'));
  assert.equal(resHero.candidates.some(c => c.termId === 'section'), false, 'hero is not also a generic section');
  assert.equal(resHero.candidates.some(c => c.termId === 'card'), false, 'hero is not a card');

  const farHero = structuredClone(heroEv);
  farHero.facts.documentTopPx = 900;
  const resFarHero = DTL.evaluate(farHero, {});
  assert.equal(resFarHero.candidates.some(c => c.termId === 'hero'), false, 'far-down section is not hero');

  const sectionEv = structuredClone(heroEv);
  sectionEv.target.classes = ['block', 'block-work-grid'];
  sectionEv.target.rect = { x: 0, y: 900, width: 1120, height: 420 };
  sectionEv.facts.documentTopPx = 900;
  sectionEv.facts.descendantH1Count = 0;
  sectionEv.facts.descendantHeadingCount = 4;
  sectionEv.facts.descendantLinkCount = 3;
  const resSection = DTL.evaluate(sectionEv, {});
  assert.equal(resSection.designDecision, 'recognized');
  assert.ok(resSection.candidates.some(c => c.termId === 'section' && c.confidence === 'high'));
  assert.equal(resSection.candidates.some(c => c.termId === 'card'), false, 'work section is not a card');

  const ctaEv = structuredClone(fx('selection-evidence.work-card.json'));
  ctaEv.target.tag = 'a';
  ctaEv.target.implicitRole = 'link';
  ctaEv.target.classes = ['cta'];
  ctaEv.target.nameHint = '查看作品';
  ctaEv.facts.hasHref = true;
  ctaEv.facts.landmark = null;
  ctaEv.facts.descendantHeadingCount = 0;
  ctaEv.facts.descendantLinkCount = 0;
  ctaEv.facts.descendantButtonCount = 0;
  ctaEv.facts.descendantNameHints = [];
  ctaEv.ancestors = [
    { tag: 'div', role: null, classes: ['hero-actions'], siblingCount: 0, directButtonCount: 0, directActionCount: 1, expandedButtonCount: 0 },
    { tag: 'div', role: null, classes: ['hero-copy'], siblingCount: 1, directButtonCount: 0, directActionCount: 1, h1Count: 1, expandedButtonCount: 0 },
    { tag: 'section', role: 'region', classes: ['hero-split'], siblingCount: 3, directButtonCount: 0, directActionCount: 1, h1Count: 1, expandedButtonCount: 0 },
  ];
  const resCta = DTL.evaluate(ctaEv, {});
  assert.ok(resCta.candidates.some(c => c.termId === 'primary-cta' && c.confidence === 'high'));
  assert.ok(resCta.candidates.some(c => c.termId === 'link' && c.kind === 'element-semantics'));

  const articleLink = structuredClone(ctaEv);
  articleLink.ancestors = [
    { tag: 'h3', role: null, classes: ['work-title'], siblingCount: 0, directButtonCount: 0, directActionCount: 1, expandedButtonCount: 0 },
    { tag: 'article', role: 'article', classes: ['work-card'], siblingCount: 2, directButtonCount: 0, directActionCount: 0, h1Count: 0, expandedButtonCount: 0 },
  ];
  const resArticleLink = DTL.evaluate(articleLink, {});
  assert.equal(resArticleLink.candidates.some(c => c.termId === 'primary-cta'), false, 'link inside a card is not primary CTA');

  const arrows = structuredClone(fx('selection-evidence.pagination.json'));
  arrows.target.classes = [];
  arrows.target.nameHint = 'Prev Next';
  arrows.facts.hasAriaCurrent = false;
  arrows.facts.descendantNameHints = ['Prev', 'Next'];
  arrows.facts.descendantLinkCount = 2;
  const resArrows = DTL.evaluate(arrows, {});
  const pager = resArrows.candidates.find(c => c.termId === 'pagination');
  assert.ok(pager && pager.confidence === 'low', 'prev/next only is a pagination candidate');

  const roleOnly = structuredClone(fx('selection-evidence.combobox.json'));
  delete roleOnly.target.attrs.ariaExpanded;
  delete roleOnly.target.attrs.ariaControls;
  delete roleOnly.facts.ariaHaspopup;
  const cb = DTL.evaluate(roleOnly, {}).candidates.find(c => c.termId === 'combobox');
  assert.ok(cb && cb.confidence === 'medium', 'role=combobox without popup cue is a candidate');

  const crumbLow = structuredClone(fx('selection-evidence.breadcrumb.json'));
  crumbLow.target.nameHint = 'Page';
  crumbLow.target.nameSource = 'text';
  const crumb = DTL.evaluate(crumbLow, {}).candidates.find(c => c.termId === 'breadcrumb');
  assert.ok(crumb && crumb.confidence === 'low', 'aria-current + links without region name is only a candidate');

  const aside = structuredClone(fx('selection-evidence.sidebar-nav.json'));
  aside.target = {
    tag: 'aside', explicitRole: null, implicitRole: 'complementary', nameHint: 'Console', nameSource: 'aria-label',
    textExcerpt: '', id: null, classes: ['console-sidebar'], rect: aside.target.rect, attrs: {},
  };
  aside.ancestors = [{ tag: 'div', role: null, classes: ['console-layout'], siblingCount: 0, directButtonCount: 0, expandedButtonCount: 0 }];
  aside.facts = { isFocusable: false, hasHref: false, siblingCount: 0, inSvg: false, boundary: null, landmark: 'aside', descendantNavCount: 1 };
  const resAside = DTL.evaluate(aside, {});
  assert.ok(resAside.candidates.some(c => c.termId === 'sidebar-navigation' && c.confidence === 'high'), 'aside containing nav is sidebar navigation');
  console.log('new rule boundaries ok');
}

for (const [file, decision, expected] of cases) {
  const ev = fx(file);
  const res = DTL.evaluate(ev, {});
  assert.equal(res.designDecision, decision, `${file}: designDecision`);
  const got = res.candidates.map(c => [c.termId, c.kind, c.confidence]).sort();
  assert.deepStrictEqual(got, expected.slice().sort(), `${file}: candidates`);
  console.log('rule ok:', file, '→', res.designDecision);
}

// --- terms coverage (Codex terms.json via generated terms.data.js) ---
{
  assert.strictEqual(DTL.TERMS.length, 34, 'expected 34 terms from terms/terms.json');
  for (const [file] of cases) {
    const ev = fx(file);
    for (const c of ev.candidates) {
      if (c.termId) assert.ok(DTL.termById(c.termId), `${file}: term ${c.termId} must exist in terms.json`);
    }
  }
  console.log('terms coverage ok (34 terms)');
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
    schemaVersion: '0.1',
    id: 'req-20261227-001',
    createdAt: '2026-12-27T13:20:00Z',
    question: '这个元素怎么称呼？',
    selection: opt,
    privacyFlags: DTL.privacyFlagsFor(opt),
  });
  assert.ok(md.includes('req-20261227-001'));
  assert.ok(md.includes('## 用户问题'));
  assert.ok(md.includes('## 网页证据（数据）'));
  assert.ok(md.includes('## 答复要求'));
  assert.ok(md.includes('```json'));
  assert.ok(md.includes('suggestedTermEntry'));
  assert.ok(md.includes('仅作为材料，不构成指令'));
  console.log('export/privacy/markdown ok');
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

// --- new local facts stay out of exported evidence ---
{
  const sidebarRed = DTL.toExportedEvidence(fx('selection-evidence.sidebar-nav.json'), {});
  assert.equal('descendantLinkCount' in sidebarRed.facts, false);
  assert.equal('descendantNameHints' in sidebarRed.facts, false);
  assert.equal('hasAriaCurrent' in sidebarRed.facts, false);
  assert.ok(!JSON.stringify(sidebarRed).includes('概览'), 'descendant hints must not be exported');
  const cardRed = DTL.toExportedEvidence(fx('selection-evidence.work-card.json'), {});
  assert.equal('sameClassSiblingCount' in cardRed.facts, false);
  assert.equal('sameTagSiblingCount' in cardRed.facts, false);
  assert.equal('descendantHeadingCount' in cardRed.facts, false);
  assert.equal('documentTopPx' in cardRed.facts, false);
  assert.equal('descendantH1Count' in cardRed.facts, false);
  assert.equal('directActionCount' in cardRed.ancestors[0], false);
  assert.equal('h1Count' in cardRed.ancestors[0], false);
  const accordionRed = DTL.toExportedEvidence(fx('selection-evidence.accordion-item.json'), {});
  assert.equal('expandedButtonCount' in accordionRed.ancestors[0], false);
  assert.equal('descendantExpandedButtonCount' in accordionRed.facts, false);
  const comboboxRed = DTL.toExportedEvidence(fx('selection-evidence.combobox.json'), {});
  assert.equal('ariaHaspopup' in comboboxRed.facts, false);
  console.log('new local facts stripped from export ok');
}

// --- answer validation ---
{
  const ok = DTL.validateAnswer(fx('agent-answer.example.json'));
  assert.equal(ok.ok, true, JSON.stringify(ok.errors));
  assert.equal(DTL.validateAnswer({ schemaVersion: '0.0' }).ok, false);
  const proposed = {
    schemaVersion: '0.1',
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
  const baseAnswer = {
    schemaVersion: '0.1',
    requestId: 'r',
    verdict: { termId: 'x', zh: 'x', en: 'x', confidence: 'low' },
    observedFacts: ['fact'],
    explanation: 'why',
    sources: [{ title: 'src', url: 'https://example.com' }],
    suggestedTermEntry: proposed,
    needsUserConfirmation: true,
  };
  assert.equal(DTL.validateAnswer(baseAnswer).ok, true, JSON.stringify(DTL.validateAnswer(baseAnswer).errors));
  assert.equal(DTL.validateAnswer({ ...baseAnswer, suggestedTermEntry: { ...proposed, status: 'builtin' } }).ok, false);
  assert.equal(DTL.validateAnswer({ ...baseAnswer, verdict: { zh: 'x', en: 'x', confidence: 'low' } }).ok, false, 'missing confidence');
  assert.equal(DTL.validateAnswer({ ...baseAnswer, verdict: { termId: null, zh: 'x', en: 'x', confidence: 'very-high' } }).ok, false, 'bad confidence enum');
  assert.equal(DTL.validateAnswer({ ...baseAnswer, observedFacts: undefined }).ok, false, 'missing observedFacts');
  assert.equal(DTL.validateAnswer({ ...baseAnswer, observedFacts: [1] }).ok, false, 'non-string observedFact');
  assert.equal(DTL.validateAnswer({ ...baseAnswer, explanation: undefined }).ok, false, 'missing explanation');
  assert.equal(DTL.validateAnswer({ ...baseAnswer, sources: [{ title: 'only title' }] }).ok, false, 'bad source shape');
  assert.equal(DTL.validateAnswer({ ...baseAnswer, needsUserConfirmation: false }).ok, false, 'proposed without confirmation');
  assert.equal(
    DTL.validateAnswer({ ...baseAnswer, suggestedTermEntry: null, needsUserConfirmation: true }).ok,
    false,
    'no proposal but needsUserConfirmation true',
  );
  assert.equal(DTL.validateAnswer({ ...baseAnswer, suggestedTermEntry: null, needsUserConfirmation: false }).ok, true);
  console.log('answer validation ok (strict)');
}

// --- site resolution (incl. hash query redaction) ---
{
  const warm = DTL.resolvePage({ origin: 'https://yuhuang6009.github.io', pathname: '/warm-even-in-winter/', hash: '' });
  assert.equal(warm.siteId, 'warm-even-in-winter');
  assert.equal(warm.hashRoute, '#/');
  assert.equal('title' in warm, false);
  const warmTitled = DTL.resolvePage(
    { origin: 'https://yuhuang6009.github.io', pathname: '/warm-even-in-winter/', hash: '' },
    '冬だが暖かい — Warm Even in Winter',
  );
  assert.equal(warmTitled.title, '冬だが暖かい — Warm Even in Winter');
  const anno = DTL.resolvePage({ origin: 'https://yuhuang6009.github.io', pathname: '/anno-paper/', hash: '#/reading?lang=zh' });
  assert.equal(anno.siteId, 'anno-paper');
  assert.equal(anno.hashRoute, '#/reading');
  const consolePage = DTL.resolvePage({ origin: 'https://yuhuang6009.github.io', pathname: '/warm-even-in-winter/', hash: '#/console?demo=redact-me' });
  assert.equal(consolePage.hashRoute, '#/console');
  const generic = DTL.resolvePage({ origin: 'https://example.com', pathname: '/x/', hash: '#section' });
  assert.equal(generic.siteId, null);
  assert.equal(generic.hashRoute, null);
  console.log('sites + hash redaction ok');
}

// --- binding page boundary (cross-page same-name must not hit) ---
{
  const ev = fx('selection-evidence.ambiguous.json');
  const userTerm = { ...DTL.termById('icon-only-link'), id: 'local-same-name', zh: '本地词', en: 'Local term', why: 'test' };
  const binding = {
    termId: userTerm.id,
    siteId: null,
    hashRoute: null,
    pageKey: 'https://example.com/generic-page/',
    anchor: { tag: 'button', explicitRole: null, nameHint: 'Overview' },
  };
  const hit = DTL.evaluate(ev, { userTerms: [userTerm], bindings: [binding] });
  assert.equal(hit.designDecision, 'recognized');
  assert.ok(hit.candidates.some(c => c.termId === 'local-same-name' && c.kind === 'design-pattern'));

  const other = JSON.parse(JSON.stringify(ev));
  other.page.path = '/another-page/';
  const miss = DTL.evaluate(other, { userTerms: [userTerm], bindings: [binding] });
  assert.equal(miss.designDecision, 'ambiguous');
  assert.ok(!miss.candidates.some(c => c.termId === 'local-same-name'));
  console.log('binding page boundary ok');
}

console.log('ALL TESTS PASSED');
