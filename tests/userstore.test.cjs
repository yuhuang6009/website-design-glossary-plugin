const assert = require('node:assert');
const path = require('node:path');

require('../extension/src/userstore.js');
const US = globalThis.__DTL.userStore;
const termFixture = require(path.join(__dirname, '..', 'fixtures', 'term-entry.scene-switcher-button.json'));

const termA = US.normalizeTerm({ ...termFixture, status: 'proposed', updatedAt: '2026-12-28T10:00:00.000Z' });
assert.equal(termA.ok, true, 'normalize real term entry');
assert.equal(termA.term.status, 'user-confirmed');
assert.equal(termA.term.id, termFixture.id);
assert.equal(termA.term.zh, termFixture.zh);
assert.deepStrictEqual(termA.term.aliases, termFixture.aliases);
assert.equal(termA.term.updatedAt, '2026-12-28T10:00:00.000Z');
assert.equal(US.normalizeTerm({ id: 'Bad ID', zh: 'x', en: 'y' }).ok, false);
assert.equal(US.normalizeTerm({ id: 'ok-id', zh: '', en: 'y' }).ok, false);
console.log('normalizeTerm ok');

const bindingA = US.normalizeBinding({
  termId: termA.term.id,
  siteId: 'anno-paper',
  hashRoute: '#/about',
  pageKey: 'https://example.com/about',
  anchor: { tag: 'button', explicitRole: null, nameHint: '关于' },
});
assert.equal(bindingA.ok, true);
assert.deepStrictEqual(bindingA.binding.anchor, { tag: 'button', explicitRole: null, nameHint: '关于' });
assert.equal(US.normalizeBinding({ termId: 'x', anchor: {} }).ok, false);
console.log('normalizeBinding ok');

const backup = US.makeBackup([termA.term], [bindingA.binding], new Date('2026-12-29T00:00:00.000Z'));
assert.equal(backup.format, US.BACKUP_FORMAT);
assert.equal(backup.exportedAt, '2026-12-29T00:00:00.000Z');
const parsed = US.parseBackup(JSON.stringify(backup));
assert.equal(parsed.ok, true);
assert.equal(parsed.errors.length, 0);
assert.equal(parsed.warnings.length, 0);
assert.strictEqual(parsed.terms.length, 1);
assert.strictEqual(parsed.bindings.length, 1);
assert.equal(parsed.terms[0].zh, termA.term.zh);
assert.equal(US.parseBackup('{bad json').ok, false);
assert.equal(US.parseBackup({ format: 'something-else', userTerms: [], bindings: [] }).ok, false);
assert.equal(US.parseBackup({ format: US.BACKUP_FORMAT }).ok, false);
const lenient = US.parseBackup({
  format: US.BACKUP_FORMAT,
  exportedAt: '2026-12-29T00:00:00.000Z',
  userTerms: [{ id: 'Bad ID' }, termA.term],
  bindings: [{ termId: 'x' }, bindingA.binding],
});
assert.equal(lenient.ok, true);
assert.equal(lenient.terms.length, 1);
assert.equal(lenient.bindings.length, 1);
assert.equal(lenient.warnings.length, 2);
console.log('backup round-trip ok');

const termB = US.normalizeTerm({ id: 'term-b', zh: '乙', en: 'B', aliases: [], source: [] }).term;
const updatedA = { ...termA.term, zh: '甲（更新）' };
const bindingB = {
  termId: 'term-b',
  siteId: null,
  hashRoute: null,
  pageKey: 'https://example.com/',
  anchor: { tag: 'a', explicitRole: null, nameHint: null },
};
const orphan = {
  termId: 'missing-term',
  siteId: null,
  hashRoute: null,
  pageKey: 'https://example.com/',
  anchor: { tag: 'div', explicitRole: null, nameHint: null },
};
const merged = US.mergeBackup([termA.term], [bindingA.binding], [updatedA, termB], [bindingA.binding, bindingB, orphan]);
assert.equal(merged.userTerms.length, 2);
assert.equal(merged.userTerms.find(t => t.id === termA.term.id).zh, '甲（更新）');
assert.equal(merged.summary.addedTerms, 1);
assert.equal(merged.summary.updatedTerms, 1);
assert.equal(merged.summary.addedBindings, 1);
assert.equal(merged.summary.duplicateBindings, 1);
assert.equal(merged.summary.invalidBindings, 1);
assert.equal(merged.bindings.length, 2);
console.log('mergeBackup ok');

const removed = US.removeTerm(merged.userTerms, merged.bindings, 'term-b');
assert.equal(removed.userTerms.length, 1);
assert.equal(removed.bindings.length, 1);
assert.equal(removed.removedBindings, 1);
const list = [1, 2, 3];
assert.deepStrictEqual(US.removeBindingAt(list, 1), [1, 3]);
assert.deepStrictEqual(list, [1, 2, 3]);
console.log('removeTerm / removeBindingAt ok');

console.log('USERSTORE TESTS PASSED');
