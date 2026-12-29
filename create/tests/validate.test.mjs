import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { validateCreateAnswer, validateCreateRequest } from '../validate.mjs';

const loadJson = relative => JSON.parse(readFileSync(new URL(relative, import.meta.url), 'utf8'));
const template = loadJson('../templates/personal-home.json');
const exampleRequest = loadJson('../examples/create-request.example.json');
const exampleAnswer = loadJson('../examples/create-answer.example.json');

function context(request = exampleRequest) {
  const { templateId, templateVersion, documentId, blockId, blockKind, baseRevision } = request;
  return {
    template,
    request,
    current: { templateId, templateVersion, documentId, blockId, blockKind, revision: baseRevision },
  };
}

function rejects(result, path) {
  assert.equal(result.ok, false);
  assert.equal(result.path, path);
  assert.ok(result.message);
}

test('personal-home template v2 documents four themes and a reusable block library', () => {
  assert.equal(template.id, 'personal-home');
  assert.equal(template.version, 2);
  assert.deepEqual(template.themes.map(theme => theme.id), ['paper', 'warm', 'editorial', 'tide-index']);
  for (const theme of template.themes) {
    const ids = theme.skeleton.map(entry => entry.id);
    assert.equal(new Set(ids).size, ids.length, `${theme.id} skeleton ids unique`);
    for (const entry of theme.skeleton) {
      assert.ok(template.blocks[entry.kind], `${entry.kind} exists`);
      assert.ok(theme.sample[entry.id], `${theme.id} sample for ${entry.id}`);
      for (const [name, def] of Object.entries(template.blocks[entry.kind].fields)) {
        const value = theme.sample[entry.id][name];
        if (def.type === 'text') {
          assert.equal(typeof value, 'string', `${theme.id}.${entry.id}.${name}`);
          assert.ok(value.length <= def.maxLength);
          if (def.required) assert.notEqual(value.trim(), '');
        } else if (def.type === 'href') {
          assert.ok(value === null || typeof value === 'string');
        } else if (def.type === 'asset') {
          assert.ok(theme.assets.includes(value), `${theme.id}.${entry.id}.${name} asset`);
        } else if (def.type === 'list') {
          assert.ok(Array.isArray(value));
        }
      }
    }
    assert.ok(theme.assets.length >= 3);
    assert.ok(Array.isArray(theme.swatch) && theme.swatch.length >= 2);
  }
  assert.ok(template.blocks['hero-split'].layout);
  assert.equal(template.blocks['hero-split'].heading, 1);
  assert.equal(template.blocks['hero-cover'].heading, 1);
  assert.deepEqual(template.blocks['work-grid'].layout.desktopColumns, [2, 3]);
  for (const [kind, block] of Object.entries(template.blocks)) {
    assert.equal(Object.keys(block).includes('fields'), true, `${kind} fields`);
    for (const [name, field] of Object.entries(block.fields)) {
      if (field.type === 'list') {
        assert.ok(field.itemFields.id && field.itemFields.id.type === 'id', `${kind}.${name} item id`);
        assert.ok(Object.keys(block.blank).includes(name), `${kind}.${name} blank`);
      }
    }
  }
});

test('the shipped request and answer match the spec and validate together', () => {
  const spec = readFileSync(new URL('../../create-research/Create-实现规格.md', import.meta.url), 'utf8');
  const jsonBlocks = [...spec.matchAll(/```json\r?\n([\s\S]*?)\r?\n```/g)].map(([, body]) => JSON.parse(body));
  assert.deepEqual(
    jsonBlocks.filter(entry => entry.schemaVersion === 'create-request/2' || entry.schemaVersion === 'create-answer/2'),
    [exampleRequest, exampleAnswer],
  );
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
  assert.deepEqual(validateCreateRequest({ ...request, currentText: { primaryLabel: '' } }, template), { ok: true });
  rejects(validateCreateRequest({ ...request, currentText: { primaryLabel: '字'.repeat(25) } }, template), 'request.currentText.primaryLabel');

  for (const field of ['primaryTarget', 'items', 'constructor']) {
    rejects(validateCreateRequest({ ...request, fields: [field] }, template), 'request.fields[0]');
  }
  rejects(validateCreateRequest({ ...request, fields: ['primaryLabel', 'primaryLabel'] }, template), 'request.fields[1]');
  rejects(validateCreateRequest({ ...request, fields: [] }, template), 'request.fields');
  const cover = { ...request, blockKind: 'hero-cover', fields: ['title'] };
  assert.deepEqual(validateCreateRequest({ ...cover, layout: null }, template), { ok: true });
});

test('requests reject unsupported identities, invalid question, and extra metadata', () => {
  const invalidFields = {
    schemaVersion: 'create-request/1',
    id: 'create/123',
    documentId: '',
    templateVersion: 1,
    templateId: 'reading-page',
    themeId: 'neon',
    blockKind: 'constructor',
    blockId: 'bad id!',
    baseRevision: -1,
    widthPx: 1.5,
    question: ' \n ',
    selection: {},
  };
  for (const [key, value] of Object.entries(invalidFields)) {
    rejects(validateCreateRequest({ ...exampleRequest, [key]: value }, template), `request.${key}`);
  }
  rejects(validateCreateRequest({ ...exampleRequest, question: '字'.repeat(2001) }, template), 'request.question');
  rejects(validateCreateRequest(null, template), 'request');
  rejects(validateCreateRequest([], template), 'request');
});

test('request layout represents the active split, grid, or ungrouped block', () => {
  const phone = { ...exampleRequest, widthPx: 767, layout: { type: 'split', columns: 1 } };
  assert.deepEqual(validateCreateRequest(phone, template), { ok: true });
  rejects(validateCreateRequest({ ...phone, layout: exampleRequest.layout }, template), 'request.layout.columns');
  rejects(validateCreateRequest({ ...phone, layout: { ...phone.layout, ratio: 0.6 } }, template), 'request.layout.ratio');

  const { currentText, ...request } = exampleRequest;
  const grid = {
    ...request,
    blockId: 'work',
    blockKind: 'work-grid',
    widthPx: 1024,
    fields: ['intro'],
    layout: { type: 'grid', columns: 3 },
  };
  assert.deepEqual(validateCreateRequest(grid, template), { ok: true });
  assert.deepEqual(validateCreateRequest({ ...grid, layout: { type: 'grid', columns: 2 } }, template), { ok: true });
  rejects(validateCreateRequest({ ...grid, widthPx: 1023 }, template), 'request.layout.columns');
  rejects(validateCreateRequest({ ...grid, layout: { type: 'split', columns: 3 } }, template), 'request.layout.type');
  rejects(validateCreateRequest({ ...grid, layout: exampleRequest.layout }, template), 'request.layout.type');

  const ungrouped = { ...request, blockId: 'now', blockKind: 'now', fields: ['title', 'intro'].slice(0, 1), layout: null };
  assert.deepEqual(validateCreateRequest(ungrouped, template), { ok: true });
  rejects(validateCreateRequest({ ...ungrouped, layout: exampleRequest.layout }, template), 'request.layout');
});

test('answers must match the latest pending request and the current selection and revision', () => {
  for (const [key, value] of Object.entries({ requestId: 'create-another', documentId: 'new-doc', blockId: 'now', baseRevision: 8 })) {
    rejects(validateCreateAnswer({ ...exampleAnswer, [key]: value }, context()), `answer.${key}`);
  }
  for (const [key, value] of Object.entries({
    templateId: 'reading-page',
    templateVersion: 1,
    documentId: 'new-doc',
    blockId: 'now',
    blockKind: 'hero-cover',
    revision: 4,
  })) {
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
    [{ ...op, blockId: 'hero' }, 'blockId'],
    [{ ...op, op: 'append' }, 'op'],
    [{ ...op, field: 'primaryTarget' }, 'field'],
    [{ ...op, field: 'layout.ratios.hero-split' }, 'field'],
    [{ ...op, value: { html: 'hello' } }, 'value'],
    [{ ...op, value: '字'.repeat(25) }, 'value'],
  ]) {
    rejects(validateCreateAnswer({ ...exampleAnswer, ops: [operation] }, context()), `answer.ops[0].${path}`);
  }
  const { currentText, ...request } = exampleRequest;
  request.fields = ['title', 'summary'];
  rejects(validateCreateAnswer(exampleAnswer, context(request)), 'answer.ops[0].field');
  assert.deepEqual(validateCreateAnswer({ ...exampleAnswer, ops: [{ ...op, field: 'summary', value: '' }] }, context(request)), { ok: true });
  rejects(validateCreateAnswer({ ...exampleAnswer, ops: [{ ...op, field: 'title', value: '   ' }] }, context(request)), 'answer.ops[0].value');
});

test('image blocks expose media layout values and allow setLayout operations', () => {
  const layout = template.blocks.image.layout;
  assert.equal(layout.type, 'media');
  assert.deepEqual(layout.aspects, ['wide', 'landscape', 'square', 'portrait']);
  assert.deepEqual(layout.spacings, ['compact', 'normal', 'airy']);

  const { currentText, ...base } = exampleRequest;
  const imageRequest = {
    ...base,
    blockId: 'image-1',
    blockKind: 'image',
    fields: ['caption'],
    layout: { type: 'media', aspect: 'wide', spacing: 'normal' },
  };
  assert.deepEqual(validateCreateRequest(imageRequest, template), { ok: true });
  assert.deepEqual(validateCreateRequest({ ...imageRequest, layout: { type: 'media', aspect: 'portrait', spacing: 'airy' } }, template), { ok: true });
  rejects(validateCreateRequest({ ...imageRequest, layout: { type: 'media', aspect: 'tall', spacing: 'normal' } }, template), 'request.layout.aspect');
  rejects(validateCreateRequest({ ...imageRequest, layout: { type: 'media', aspect: 'wide', spacing: 'huge' } }, template), 'request.layout.spacing');
  rejects(validateCreateRequest({ ...imageRequest, layout: { type: 'media', aspect: 'wide' } }, template), 'request.layout.spacing');
  rejects(validateCreateRequest({ ...imageRequest, layout: { type: 'split', aspect: 'wide', spacing: 'normal' } }, template), 'request.layout.type');

  const imageAnswer = {
    schemaVersion: 'create-answer/2',
    requestId: imageRequest.id,
    documentId: imageRequest.documentId,
    blockId: imageRequest.blockId,
    baseRevision: imageRequest.baseRevision,
    summary: '把画幅收成竖图，留白放松一点，图注保持不变。',
    ops: [
      { op: 'replaceField', field: 'caption', value: '图 01 — 工作台' },
      { op: 'setLayout', field: 'aspect', value: 'portrait' },
      { op: 'setLayout', field: 'spacing', value: 'airy' },
    ],
  };
  assert.deepEqual(validateCreateAnswer(imageAnswer, context(imageRequest)), { ok: true });
  const duplicateAspect = validateCreateAnswer(
    { ...imageAnswer, ops: [{ op: 'setLayout', field: 'aspect', value: 'portrait' }, { op: 'setLayout', field: 'aspect', value: 'square' }] },
    context(imageRequest),
  );
  assert.equal(duplicateAspect.path, 'answer.ops[1].field');
  assert.match(duplicateAspect.message, /同一布局字段只能修改一次/);
  const reorderedDuplicates = validateCreateAnswer(
    {
      ...imageAnswer,
      ops: [
        { op: 'setLayout', field: 'aspect', value: 'portrait' },
        { op: 'setLayout', field: 'spacing', value: 'airy' },
        { op: 'setLayout', field: 'aspect', value: 'square' },
      ],
    },
    context(imageRequest),
  );
  assert.equal(reorderedDuplicates.path, 'answer.ops[2].field');
  assert.match(reorderedDuplicates.message, /同一布局字段只能修改一次/);
  const unknownLayoutField = validateCreateAnswer(
    { ...imageAnswer, ops: [{ op: 'setLayout', field: 'columns', value: '2' }] },
    context(imageRequest),
  );
  assert.equal(unknownLayoutField.path, 'answer.ops[0].field');
  assert.match(unknownLayoutField.message, /只允许调整画幅或上下留白/);
  rejects(validateCreateAnswer({ ...imageAnswer, ops: [{ op: 'setLayout', field: 'aspect', value: 'tall' }] }, context(imageRequest)), 'answer.ops[0].value');
  rejects(validateCreateAnswer({ ...imageAnswer, ops: [{ op: 'setLayout', field: 'spacing', value: 'huge' }] }, context(imageRequest)), 'answer.ops[0].value');
  rejects(validateCreateAnswer({ ...imageAnswer, ops: [{ op: 'setLayout', field: 'aspect', value: 'portrait', extra: 1 }] }, context(imageRequest)), 'answer.ops[0].extra');
  rejects(validateCreateAnswer({ ...exampleAnswer, ops: [{ op: 'setLayout', field: 'aspect', value: 'square' }] }, context()), 'answer.ops[0].op');
});
