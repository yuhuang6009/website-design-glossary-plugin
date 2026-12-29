const OK = Object.freeze({ ok: true });
const REQUEST_KEYS = [
  'schemaVersion', 'id', 'documentId', 'templateId', 'templateVersion', 'themeId',
  'blockId', 'blockKind', 'baseRevision', 'widthPx', 'layout', 'question', 'fields',
];
const ANSWER_KEYS = ['schemaVersion', 'requestId', 'documentId', 'blockId', 'baseRevision', 'summary', 'ops'];
const OPAQUE_ID = /^[A-Za-z0-9_-]{1,100}$/;
const BLOCK_ID = /^[A-Za-z0-9_-]{1,60}$/;
const MAX_QUESTION_LENGTH = 2000;
const MAX_SUMMARY_LENGTH = 500;

function invalid(path, message) {
  return { ok: false, path, message };
}

function isRecord(value) {
  if (value === null || typeof value !== 'object') return false;
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

function checkObject(value, path, required, optional = []) {
  if (!isRecord(value)) return invalid(path, '必须是 JSON 对象。');
  for (const key of required) {
    if (!Object.hasOwn(value, key)) return invalid(`${path}.${key}`, '缺少必填字段。');
  }
  for (const key of Object.keys(value)) {
    if (!required.includes(key) && !optional.includes(key)) {
      return invalid(`${path}.${key}`, '包含未定义的字段。');
    }
  }
  return OK;
}

function checkText(value, path, { required, maxLength }) {
  if (typeof value !== 'string') return invalid(path, '必须是纯文字字符串。');
  if (required && value.trim() === '') return invalid(path, '必须填写非空文字。');
  if (maxLength && value.length > maxLength) return invalid(path, `长度不能超过 ${maxLength}。`);
  return OK;
}

function activeBreakpoint(breakpoints, widthPx) {
  return breakpoints.findLast(entry => entry.minWidthPx <= widthPx);
}

function splitColumns(group, page, widthPx) {
  const { paddingPx } = activeBreakpoint(page.paddingInlineByWidth, widthPx);
  const available = Math.min(widthPx - 2 * paddingPx, page.maxWidthPx) - group.gapPx;
  const min = Math.max(group.minFirstRatio * available, group.minFirstWidthPx);
  const max = Math.min(group.maxFirstRatio * available, available - group.minSecondWidthPx);
  return widthPx >= group.minWidthPx && min <= max ? 2 : 1;
}

function checkLayout(request, template, block) {
  const definition = block.layout;
  if (!definition) {
    return request.layout === null ? OK : invalid('request.layout', '此区块的布局应为 null。');
  }
  if (definition.type === 'media') {
    const shape = checkObject(request.layout, 'request.layout', ['type', 'aspect', 'spacing']);
    if (!shape.ok) return shape;
    const layout = request.layout;
    if (layout.type !== 'media') return invalid('request.layout.type', '布局类型与区块不符。');
    if (!definition.aspects.includes(layout.aspect)) {
      return invalid('request.layout.aspect', `画幅只能取 ${definition.aspects.join(' / ')}。`);
    }
    if (!definition.spacings.includes(layout.spacing)) {
      return invalid('request.layout.spacing', `上下留白只能取 ${definition.spacings.join(' / ')}。`);
    }
    return OK;
  }
  const shape = checkObject(request.layout, 'request.layout', ['type', 'columns']);
  if (!shape.ok) return shape;
  const layout = request.layout;
  if (definition.type === 'split') {
    if (layout.type !== 'split') return invalid('request.layout.type', '布局类型与区块不符。');
    const allowed = splitColumns(definition, template.defaultConfig.page, request.widthPx);
    return layout.columns === allowed ? OK : invalid('request.layout.columns', '列数与画布宽度不符。');
  }
  if (layout.type !== 'grid') return invalid('request.layout.type', '布局类型与区块不符。');
  const active = activeBreakpoint(definition.breakpoints, request.widthPx);
  const allowed = Array.isArray(active?.columns) ? active.columns : [];
  return allowed.includes(layout.columns) ? OK : invalid('request.layout.columns', '列数与画布宽度不符。');
}

/** Validate a parsed request against the trusted template bundled with the editor. */
export function validateCreateRequest(request, template) {
  const shape = checkObject(request, 'request', REQUEST_KEYS, ['currentText']);
  if (!shape.ok) return shape;
  if (request.schemaVersion !== 'create-request/2') return invalid('request.schemaVersion', '请求版本不受支持。');
  for (const key of ['id', 'documentId']) {
    if (typeof request[key] !== 'string' || !OPAQUE_ID.test(request[key])) {
      return invalid(`request.${key}`, 'ID 须为 1–100 个英文字母、数字、连字符或下划线。');
    }
  }
  if (typeof request.templateId !== 'string' || request.templateId !== template?.id) {
    return invalid('request.templateId', '请求使用了不同的模板。');
  }
  if (!Number.isSafeInteger(request.templateVersion) || request.templateVersion !== template.version) {
    return invalid('request.templateVersion', '请求使用了不同的模板版本。');
  }
  const themes = Array.isArray(template.themes) ? template.themes : [];
  if (typeof request.themeId !== 'string' || !themes.some(theme => theme.id === request.themeId)) {
    return invalid('request.themeId', '模板没有此主题。');
  }
  if (typeof request.blockKind !== 'string' || !Object.hasOwn(template.blocks, request.blockKind)) {
    return invalid('request.blockKind', '模板没有此区块类型。');
  }
  if (typeof request.blockId !== 'string' || !BLOCK_ID.test(request.blockId)) {
    return invalid('request.blockId', '区块 ID 只允许 1–60 个英文字母、数字、连字符或下划线。');
  }
  if (!Number.isSafeInteger(request.baseRevision) || request.baseRevision < 0) {
    return invalid('request.baseRevision', '文档修订号必须为非负整数。');
  }
  if (!Number.isSafeInteger(request.widthPx) || request.widthPx <= 0) {
    return invalid('request.widthPx', '画布宽度必须为正整数。');
  }
  const block = template.blocks[request.blockKind];
  const layout = checkLayout(request, template, block);
  if (!layout.ok) return layout;
  const question = checkText(request.question, 'request.question', { required: true, maxLength: MAX_QUESTION_LENGTH });
  if (!question.ok) return question;

  if (!Array.isArray(request.fields) || request.fields.length === 0) {
    return invalid('request.fields', '至少提供一个可改写的文字字段。');
  }
  const definitions = block.fields;
  const allowed = new Set();
  for (const [index, field] of request.fields.entries()) {
    const path = `request.fields[${index}]`;
    if (typeof field !== 'string' || !Object.hasOwn(definitions, field)
      || definitions[field].type !== 'text' || definitions[field].agentEditable !== true) {
      return invalid(path, '字段不允许由 Agent 改写。');
    }
    if (allowed.has(field)) return invalid(path, '字段重复。');
    allowed.add(field);
  }

  if (!Object.hasOwn(request, 'currentText')) return OK;
  if (!isRecord(request.currentText)) return invalid('request.currentText', '必须是 JSON 对象。');
  for (const [field, value] of Object.entries(request.currentText)) {
    const path = `request.currentText.${field}`;
    if (!allowed.has(field)) return invalid(path, '只可包含本次请求允许改写的区块文字字段。');
    const text = checkText(value, path, { required: false, maxLength: definitions[field].maxLength });
    if (!text.ok) return text;
  }
  return OK;
}

/** Validate a parsed answer at import and again immediately before applying it. */
export function validateCreateAnswer(answer, { template, request, current } = {}) {
  const shape = checkObject(answer, 'answer', ANSWER_KEYS);
  if (!shape.ok) return shape;
  if (answer.schemaVersion !== 'create-answer/2') return invalid('answer.schemaVersion', '答复版本不受支持。');

  const validRequest = validateCreateRequest(request, template);
  if (!validRequest.ok) return validRequest;
  const requestKeys = { requestId: 'id', documentId: 'documentId', blockId: 'blockId', baseRevision: 'baseRevision' };
  for (const [key, requestKey] of Object.entries(requestKeys)) {
    if (answer[key] !== request[requestKey]) return invalid(`answer.${key}`, '答复与最近一次请求不匹配。');
  }
  const currentKeys = {
    templateId: 'templateId',
    templateVersion: 'templateVersion',
    documentId: 'documentId',
    blockId: 'blockId',
    blockKind: 'blockKind',
    revision: 'baseRevision',
  };
  for (const [key, requestKey] of Object.entries(currentKeys)) {
    if (current?.[key] !== request[requestKey]) return invalid(`current.${key}`, '当前文档或选区已变化，请重新发起请求。');
  }

  const summary = checkText(answer.summary, 'answer.summary', { required: true, maxLength: MAX_SUMMARY_LENGTH });
  if (!summary.ok) return summary;
  if (!Array.isArray(answer.ops)) return invalid('answer.ops', '必须是修改列表。');

  const allowed = new Set(request.fields);
  const definitions = template.blocks[request.blockKind].fields;
  const layoutDefinition = template.blocks[request.blockKind].layout || null;
  const layoutFields = ['aspect', 'spacing'];
  const allowedLayout = new Set(layoutDefinition && layoutDefinition.type === 'media' ? layoutFields : []);
  for (const [index, operation] of answer.ops.entries()) {
    const path = `answer.ops[${index}]`;
    const opShape = checkObject(operation, path, ['op', 'field', 'value']);
    if (!opShape.ok) return opShape;
    if (operation.op === 'setLayout') {
      if (!layoutDefinition || layoutDefinition.type !== 'media') return invalid(`${path}.op`, '此区块没有可由 Agent 调整的布局。');
      const field = operation.field;
      if (typeof field !== 'string' || !layoutFields.includes(field)) return invalid(`${path}.field`, '只允许调整画幅或上下留白。');
      if (!allowedLayout.delete(field)) return invalid(`${path}.field`, '同一布局字段只能修改一次。');
      const options = field === 'aspect' ? layoutDefinition.aspects : layoutDefinition.spacings;
      if (typeof operation.value !== 'string' || !options.includes(operation.value)) {
        return invalid(`${path}.value`, `${field === 'aspect' ? '画幅' : '上下留白'}只能取 ${options.join(' / ')}。`);
      }
      continue;
    }
    if (operation.op !== 'replaceField') return invalid(`${path}.op`, '只允许 replaceField 或 setLayout。');
    if (!request.fields.includes(operation.field)) return invalid(`${path}.field`, '此字段不在本次改写白名单内。');
    if (!allowed.delete(operation.field)) return invalid(`${path}.field`, '同一字段只能修改一次。');
    const value = checkText(operation.value, `${path}.value`, definitions[operation.field]);
    if (!value.ok) return value;
  }
  return OK;
}
