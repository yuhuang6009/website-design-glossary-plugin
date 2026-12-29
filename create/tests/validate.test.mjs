import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { validateCreateAnswer, validateCreateRequest } from '../validate.mjs';

const loadJson = relative => JSON.parse(readFileSync(new URL(relative, import.meta.url), 'utf8'));
const template = loadJson('../templates/personal-home.json');
const exampleRequest = loadJson('../examples/create-request.example.json');
const exampleAnswer = loadJson('../examples/create-answer.example.json');

function context(request = exampleRequest) {
  const { templateId, templateVersion, documentId, blockId, baseRevision } = request;
  return { template, request, current: { templateId, templateVersion, documentId, blockId, revision: baseRevision } };
}

function rejects(result, path) {
  assert.equal(result.ok, false);
  assert.equal(result.path, path);
  assert.ok(result.message);
}

test('personal-home template keeps the documented block order and valid seed content', () => {
  assert.equal(template.id, 'personal-home');
  assert.equal(template.version, 1);
  assert.deepEqual(template.blockOrder, ['masthead', 'hero-copy', 'hero-media', 'featured-work', 'now', 'footer']);
  assert.deepEqual(Object.keys(template.blocks), template.blockOrder);
  assert.deepEqual(template.blockOrder.filter(id => template.blocks[id].headingLevel === 1), ['hero-copy']);
  assert.equal(template.blocks['hero-copy'].defaults.primaryTarget, '#featured-work');
  assert.deepEqual(template.defaultConfig.layout, { ratios: { 'hero-split': 0.6 }, desktopWorkColumns: 3 });
  for (const block of Object.values(template.blocks)) {
    assert.deepEqual(Object.keys(block.fields), Object.keys(block.defaults));
    for (const [name, field] of Object.entries(block.fields)) {
      const value = block.defaults[name];
      if (field.type === 'text') {
        assert.equal(typeof value, 'string');
        assert.ok(value.length <= field.maxLength);
        if (field.required) assert.notEqual(value.trim(), '');
      }
    }
  }
  for (const group of Object.values(template.layoutGroups)) {
    assert.ok(group.blockIds.every(id => template.blockOrder.includes(id)));
  }
});

test('the shipped request and answer match the spec and validate together', () => {
  const spec = readFileSync(new URL('../../create-research/Create-实现规格.md', import.meta.url), 'utf8');
  const jsonBlocks = [...spec.matchAll(/```json\r?\n([\s\S]*?)\r?\n```/g)].map(([, body]) => JSON.parse(body));
  assert.deepEqual(jsonBlocks, [exampleRequest, exampleAnswer]);
  assert.deepEqual(validateCreateRequest(exampleRequest, template), { ok: true });
  assert.deepEqual(validateCreateAnswer(exampleAnswer, context()), { ok: true });
  assert.deepEqual(validateCreateAnswer({ ...exampleAnswer, ops: [] }, context()), { ok: true });
});

test('request authorizes selected fields independently from explicitly shared text', () => {
  const { currentText, ...request } = exampleRequest;
  request.fields = ['primaryLabel'];
  assert.deepEqual(validateCreateRequest(request, template), { ok: true });
  assert.deepEqual(validateCreateAnswer(exampleAnswer, context(request)), { ok: true });
  rejects(validateCreateRequest({ ...request, currentText }, template), 'request.currentText.summary');
  rejects(validateCreateRequest({ ...request, currentText: { primaryLabel: '' } }, template), 'request.currentText.primaryLabel');
  rejects(validateCreateRequest({ ...request, currentText: { primaryLabel: '字'.repeat(33) } }, template), 'request.currentText.primaryLabel');

  for (const field of ['primaryTarget', 'items', 'constructor']) {
    rejects(validateCreateRequest({ ...request, fields: [field] }, template), 'request.fields[0]');
  }
  rejects(validateCreateRequest({ ...request, fields: ['primaryLabel', 'primaryLabel'] }, template), 'request.fields[1]');
  rejects(validateCreateRequest({ ...request, fields: [] }, template), 'request.fields');
  const media = { ...request, blockId: 'hero-media', fields: ['alt'] };
  rejects(validateCreateRequest(media, template), 'request.fields[0]');
});

test('requests reject unsupported identities, invalid question, and extra metadata', () => {
  const invalidFields = {
    schemaVersion: '0.1', id: 'create/123', documentId: '', templateVersion: 2, templateId: 'reading-page',
    blockId: 'constructor', baseRevision: -1, widthPx: 1.5, question: ' \n ', selection: {},
  };
  for (const [key, value] of Object.entries(invalidFields)) {
    rejects(validateCreateRequest({ ...exampleRequest, [key]: value }, template), `request.${key}`);
  }
  rejects(validateCreateRequest({ ...exampleRequest, question: '字'.repeat(2001) }, template), 'request.question');
  rejects(validateCreateRequest(null, template), 'request');
  rejects(validateCreateRequest([], template), 'request');
});

test('request layout represents the active split, grid, or ungrouped block', () => {
  const phone = { ...exampleRequest, widthPx: 767, layout: { group: 'hero-split', columns: 1 } };
  assert.deepEqual(validateCreateRequest(phone, template), { ok: true });
  rejects(validateCreateRequest({ ...phone, layout: exampleRequest.layout }, template), 'request.layout.columns');
  rejects(validateCreateRequest({ ...phone, layout: { ...phone.layout, ratios: [0.6, 0.4] } }, template), 'request.layout.ratios');

  const { currentText, ...request } = exampleRequest;
  const grid = { ...request, blockId: 'featured-work', widthPx: 1024, fields: ['title'], layout: { group: 'work-grid', columns: 3 } };
  assert.deepEqual(validateCreateRequest(grid, template), { ok: true });
  assert.deepEqual(validateCreateRequest({ ...grid, layout: { ...grid.layout, columns: 2 } }, template), { ok: true });
  rejects(validateCreateRequest({ ...grid, widthPx: 1023 }, template), 'request.layout.columns');
  rejects(validateCreateRequest({ ...grid, layout: exampleRequest.layout }, template), 'request.layout.group');

  const ungrouped = { ...request, blockId: 'now', fields: ['title'], layout: null };
  assert.deepEqual(validateCreateRequest(ungrouped, template), { ok: true });
  rejects(validateCreateRequest({ ...ungrouped, layout: exampleRequest.layout }, template), 'request.layout');
});

test('answers must match the latest pending request and the current selection and revision', () => {
  for (const [key, value] of Object.entries({ requestId: 'create-another', documentId: 'new-doc', blockId: 'now', baseRevision: 8 })) {
    rejects(validateCreateAnswer({ ...exampleAnswer, [key]: value }, context()), `answer.${key}`);
  }
  for (const [key, value] of Object.entries({ templateId: 'reading-page', templateVersion: 2, documentId: 'new-doc', blockId: 'now', revision: 4 })) {
    const state = context();
    state.current[key] = value;
    rejects(validateCreateAnswer(exampleAnswer, state), `current.${key}`);
  }
  rejects(validateCreateAnswer(exampleAnswer, { ...context(), request: null }), 'request');
  rejects(validateCreateAnswer(exampleAnswer, context({ ...exampleRequest, id: 'create-reissued' })), 'answer.requestId');
});

test('answers reject extras, unauthorized operations, duplicate targets, and invalid values', () => {
  const op = exampleAnswer.ops[0];
  rejects(validateCreateAnswer({ ...exampleAnswer, interaction: {} }, context()), 'answer.interaction');
  rejects(validateCreateAnswer({ ...exampleAnswer, summary: '' }, context()), 'answer.summary');
  rejects(validateCreateAnswer({ ...exampleAnswer, ops: null }, context()), 'answer.ops');
  rejects(validateCreateAnswer({ ...exampleAnswer, ops: [op, op] }, context()), 'answer.ops[1].field');
  for (const [operation, path] of [
    [{ ...op, blockId: 'hero-media' }, 'blockId'],
    [{ ...op, op: 'append' }, 'op'],
    [{ ...op, field: 'primaryTarget' }, 'field'],
    [{ ...op, field: 'layout.ratios.hero-split' }, 'field'],
    [{ ...op, value: { html: 'hello' } }, 'value'],
    [{ ...op, value: ' \n ' }, 'value'],
    [{ ...op, value: '字'.repeat(33) }, 'value'],
  ]) {
    rejects(validateCreateAnswer({ ...exampleAnswer, ops: [operation] }, context()), `answer.ops[0].${path}`);
  }
  const { currentText, ...request } = exampleRequest;
  request.fields = ['summary'];
  rejects(validateCreateAnswer(exampleAnswer, context(request)), 'answer.ops[0].field');
  assert.deepEqual(validateCreateAnswer({ ...exampleAnswer, ops: [{ ...op, field: 'summary', value: '' }] }, context(request)), { ok: true });
});
