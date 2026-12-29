import { z } from 'zod';

export const BRIDGE_VERSION = '0.2';
export const HOST = '127.0.0.1';
export const DEFAULT_PORT = 17321;
export const SOCKET_PATH = '/';
export const MAX_FRAME_BYTES = 64 * 1024;
export const INTERACTION_CAPABILITIES = ['choices', 'followUp'];

const version = z.literal('0.1');
const timestamp = z.iso.datetime({ offset: true });
const text = z.string().max(4096);
const sentence = text.refine(value => value.trim().length > 0);
const label = z.string().min(1).max(160);
const role = z.string().max(100);
const count = z.number().int().min(0);
const termId = z.string().max(100).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
export const requestId = z.string().regex(/^req-\d{8}-\d{3,12}$/);
const opaqueId = z.string().min(1).max(100).regex(/^[A-Za-z0-9_-]+$/);
const token = z.string().length(32).regex(/^[A-Za-z0-9_-]+$/);
const hashRoute = z.string().max(200).regex(/^#\/(?:[A-Za-z0-9._~-]+\/)*[A-Za-z0-9._~-]*$/);
const origin = z.string().max(300).refine(value => {
  if (value === 'null') return true;
  const url = URL.parse(value);
  return url !== null && ['https:', 'http:'].includes(url.protocol) && url.origin === value;
});
const httpsUrl = z.url({ protocol: /^https$/ }).max(2048).refine(value => {
  const url = URL.parse(value);
  return url !== null && !url.username && !url.password;
});
const confidence = z.enum(['high', 'medium', 'low']);
const answerConfidence = z.enum(['high', 'medium', 'low', 'unknown']);
const sourceFields = { title: label, url: httpsUrl };
const classes = z.array(z.string().min(1).max(100)).max(5);

const selection = z.strictObject({
  schemaVersion: version,
  meta: z.strictObject({ extVersion: label, capturedAt: timestamp, depth: count }),
  page: z.strictObject({ origin, siteId: termId.nullable(), hashRoute: hashRoute.nullable(), title: text.optional() }),
  target: z.strictObject({
    tag: z.string().max(100).regex(/^[a-z][a-z0-9._-]*$/),
    explicitRole: role.nullable(),
    implicitRole: role,
    nameHint: text.nullable(),
    nameSource: z.enum(['aria-label', 'aria-labelledby', 'alt', 'text']).nullable(),
    textExcerpt: z.string().max(80).optional(),
    classes,
    rect: z.strictObject({ x: z.number(), y: z.number(), width: z.number().min(0), height: z.number().min(0) }),
    attrs: z.strictObject({
      hrefKind: z.enum(['hash', 'same-origin', 'external', 'other']).optional(),
      type: z.string().max(160).optional(),
      target: z.string().max(160).optional(),
      ariaPressed: z.boolean().optional(),
      ariaExpanded: z.boolean().optional(),
      ariaSelected: z.boolean().optional(),
      ariaControls: z.boolean().optional(),
      tabIndex: z.number().int().optional(),
      disabled: z.boolean().optional(),
    }),
  }),
  ancestors: z.array(z.strictObject({
    tag: label,
    role: role.nullable(),
    classes,
    siblingCount: count,
    directButtonCount: count.optional(),
    textExcerpt: z.string().max(40).optional(),
  })).max(5),
  facts: z.strictObject({
    isFocusable: z.boolean(),
    hasHref: z.boolean(),
    siblingCount: count,
    inSvg: z.boolean(),
    boundary: z.enum(['canvas', 'iframe', 'unknown']).nullable(),
    landmark: label.nullable(),
    pointerEventsNone: z.boolean().optional(),
  }),
  designDecision: z.enum(['recognized', 'ambiguous', 'unknown']),
  candidates: z.array(z.strictObject({
    termId: termId.nullable(),
    kind: z.enum(['element-semantics', 'design-pattern']),
    labelZh: label,
    labelEn: label,
    confidence,
    reason: sentence,
    evidenceRefs: z.array(label).max(20),
    scope: z.enum(['generic', 'project']).optional(),
  })).max(20),
});

export const agentRequest = z.strictObject({
  schemaVersion: version,
  id: requestId,
  createdAt: timestamp,
  question: sentence,
  selection,
  privacyFlags: z.strictObject({ containsPageText: z.boolean(), containsTitle: z.boolean(), userEdited: z.boolean() }),
}).superRefine(({ selection: evidence, privacyFlags }, ctx) => {
  const { target, ancestors, page } = evidence;
  const hasText = Boolean(target.nameHint || target.textExcerpt || ancestors.some(node => node.textExcerpt));
  if (hasText !== privacyFlags.containsPageText || (!hasText && target.nameSource !== null)) {
    ctx.addIssue({ code: 'custom', path: ['privacyFlags', 'containsPageText'], message: 'Does not match the exported text fields' });
  }
  if (Boolean(page.title) !== privacyFlags.containsTitle) {
    ctx.addIssue({ code: 'custom', path: ['privacyFlags', 'containsTitle'], message: 'Does not match the exported page title' });
  }
  if (page.siteId === null && page.hashRoute !== null) {
    ctx.addIssue({ code: 'custom', path: ['selection', 'page', 'hashRoute'], message: 'Generic pages must omit the hash route' });
  }
});

export const agentAnswer = z.strictObject({
  schemaVersion: version,
  requestId,
  verdict: z.strictObject({ termId: termId.nullable(), zh: label, en: label, confidence: answerConfidence }),
  observedFacts: z.array(sentence).max(30),
  explanation: sentence,
  sources: z.array(z.strictObject(sourceFields)).max(20),
  suggestedTermEntry: z.strictObject({
    schemaVersion: version,
    id: termId,
    zh: label,
    en: label,
    aliases: z.array(label).max(24),
    category: label,
    definition: sentence,
    why: sentence,
    confusedWith: z.array(z.strictObject({ name: label, en: label.optional(), difference: sentence })).max(20),
    describeForAgent: sentence,
    evidenceRule: sentence,
    source: z.array(z.strictObject({ ...sourceFields, type: z.enum(['standard', 'mdn', 'design-system', 'project', 'user']) })).min(1).max(20),
    scope: z.strictObject({ site: termId.optional(), route: hashRoute.optional() }).optional(),
    codeRef: text.optional(),
    status: z.literal('proposed'),
    updatedAt: timestamp.optional(),
  }).nullable(),
  needsUserConfirmation: z.boolean(),
}).refine(answer => answer.needsUserConfirmation === Boolean(answer.suggestedTermEntry), {
  path: ['needsUserConfirmation'],
  message: 'Must reflect whether there is a proposed term',
});

const interaction = z.strictObject({
  choices: z.array(z.strictObject({
    choiceId: opaqueId, zh: label, en: label.optional(), confidence: answerConfidence.optional(), detail: sentence.optional(),
  })).min(1).max(3).refine(choices => new Set(choices.map(choice => choice.choiceId)).size === choices.length).optional(),
  followUp: z.strictObject({ followUpId: opaqueId, question: sentence, actionLabel: label.optional() }).optional(),
});
const parent = z.strictObject({
  requestId, answerId: opaqueId, choiceId: opaqueId.optional(), followUpId: opaqueId.optional(),
}).refine(value => Boolean(value.choiceId) !== Boolean(value.followUpId), {
  message: 'A parent must identify exactly one choice or follow-up',
});
const base = { bridgeVersion: z.literal(BRIDGE_VERSION) };
const requestEnvelope = { ...base, sessionId: opaqueId, requestId };

export const browserMessage = z.discriminatedUnion('type', [
  z.strictObject({
    ...base, type: z.literal('hello'), pairingToken: token.optional(), resumeToken: token.optional(),
    capabilities: z.array(z.enum(INTERACTION_CAPABILITIES)).max(2).optional(),
  }),
  z.strictObject({ ...requestEnvelope, type: z.literal('request.submit'), request: agentRequest, parent: parent.optional() }),
  z.strictObject({ ...requestEnvelope, type: z.literal('request.cancel') }),
  z.strictObject({ ...requestEnvelope, type: z.literal('answer.received'), answerId: opaqueId }),
  z.strictObject({ ...base, type: z.literal('ping'), sessionId: opaqueId }),
]);

export const waitArgs = z.strictObject({ timeoutMs: count.max(30_000).optional() });
export const readArgs = z.strictObject({ requestId, claimId: opaqueId });
export const sendArgs = z.strictObject({ ...readArgs.shape, answerId: opaqueId, answer: agentAnswer, interaction: interaction.optional() });

export class BridgeError extends Error {
  constructor(code, message) {
    super(message);
    this.code = code;
  }
}

export function validated(schema, value) {
  const parsed = schema.safeParse(value);
  if (!parsed.success) {
    // Paths and stable error codes help callers fix input without echoing page data.
    const details = parsed.error.issues.slice(0, 5).map(issue => `${issue.path.join('.') || 'payload'} (${issue.code})`).join(', ');
    throw new BridgeError('INVALID_PAYLOAD', details);
  }
  return parsed.data;
}
