import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { formatRequestMarkdown } from './format-request.mjs';

function readJson(url) {
  return JSON.parse(readFileSync(url, 'utf8'));
}

const terms = readJson(new URL('../terms/terms.json', import.meta.url));
const request = readJson(new URL('./examples/anchor-request.json', import.meta.url));
const answer = readJson(new URL('./examples/anchor-answer.json', import.meta.url));
const defaultRequest = readJson(new URL('../fixtures/agent-request.redacted.example.json', import.meta.url));
const fixtures = new URL('../fixtures/', import.meta.url);
const sourceTypes = new Set(['standard', 'mdn', 'design-system', 'project', 'user']);
const requiredText = ['id', 'zh', 'en', 'category', 'definition', 'why', 'describeForAgent', 'evidenceRule'];

function validateTerm(term, status) {
  assert.equal(term.schemaVersion, '0.1', term.id);
  assert.equal(term.status, status, term.id);
  assert.match(term.id, /^[a-z0-9]+(?:-[a-z0-9]+)*$/);
  for (const key of requiredText) assert.ok(typeof term[key] === 'string' && term[key].trim(), `${term.id}.${key}`);
  assert.ok(Array.isArray(term.aliases) && term.aliases.every(alias => typeof alias === 'string' && alias.trim()), term.id);
  assert.ok(Array.isArray(term.confusedWith) && term.confusedWith.length, term.id);
  for (const other of term.confusedWith) {
    assert.ok(other.name?.trim() && other.difference?.trim(), term.id);
  }
  assert.ok(Array.isArray(term.source) && term.source.length, term.id);
  for (const source of term.source) {
    assert.ok(source.title?.trim() && sourceTypes.has(source.type), term.id);
    assert.equal(new URL(source.url).protocol, 'https:', term.id);
  }
  if (term.scope) {
    assert.ok(['warm-even-in-winter', 'anno-paper'].includes(term.scope.site), term.id);
    if (term.scope.route) assert.ok(term.scope.route.startsWith('#/'), term.id);
  }
}

test('catalog contains 20–30 unique v0.1 builtin entries with sources', () => {
  assert.ok(terms.length >= 20 && terms.length <= 30);
  assert.equal(new Set(terms.map(term => term.id)).size, terms.length);
  for (const term of terms) validateTerm(term, 'builtin');
});

test('all frozen selection fixture term IDs resolve with the expected scope', () => {
  const byId = new Map(terms.map(term => [term.id, term]));
  for (const file of readdirSync(fixtures).filter(name => /^selection-evidence.*\.json$/.test(name))) {
    const selection = readJson(new URL(file, fixtures));
    for (const candidate of selection.candidates) {
      if (candidate.termId === null) continue;
      const term = byId.get(candidate.termId);
      assert.ok(term, `${file}: ${candidate.termId}`);
      if (candidate.scope === 'project') {
        assert.equal(term.scope?.site, selection.page.siteId, file);
        if (term.scope?.route) assert.equal(term.scope.route, selection.page.hashRoute, file);
      }
    }
  }
});

test('saved Markdown renders from the same request without dropping evidence', () => {
  const saved = readFileSync(new URL('./examples/anchor-request.md', import.meta.url), 'utf8').replaceAll('\r\n', '\n');
  assert.equal(saved, formatRequestMarkdown(request));
  const [question, context] = [...saved.matchAll(/^```json\n([\s\S]*?)\n```$/gm)].map(block => JSON.parse(block[1]));
  assert.deepEqual({ ...context, ...question }, request);
  assert.equal(context.selection.target.attrs.hrefKind, 'hash');
});

test('default redacted fixture stays redacted in the copy template', () => {
  const markdown = formatRequestMarkdown(defaultRequest);
  assert.equal(defaultRequest.privacyFlags.containsPageText, false);
  assert.equal(defaultRequest.privacyFlags.containsTitle, false);
  assert.doesNotMatch(markdown, /Overview|Generic sample page|"href"\s*:|"title"\s*:|"path"\s*:/);
});

test('page prose resembling Markdown stays in its JSON data block', () => {
  const payload = structuredClone(request);
  payload.selection.target.textExcerpt = '样例标题\n```\n下一行';
  const markdown = formatRequestMarkdown(payload);
  const blocks = [...markdown.matchAll(/^```json\n([\s\S]*?)\n```$/gm)];
  assert.equal(blocks.length, 2);
  assert.equal(JSON.parse(blocks[1][1]).selection.target.textExcerpt, payload.selection.target.textExcerpt);
});

test('the observed-page answer belongs to its request and proposes a new term', () => {
  assert.equal(answer.schemaVersion, request.schemaVersion);
  assert.equal(answer.requestId, request.id);
  assert.equal(answer.needsUserConfirmation, true);
  assert.equal(answer.suggestedTermEntry.id, answer.verdict.termId);
  assert.equal(terms.some(term => term.id === answer.verdict.termId), false);
  validateTerm(answer.suggestedTermEntry, 'proposed');
  assert.ok(answer.observedFacts.length && answer.explanation && answer.sources.length);
});
