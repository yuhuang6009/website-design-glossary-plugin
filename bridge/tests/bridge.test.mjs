import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { EventEmitter, once } from 'node:events';
import { mkdtempSync, readFileSync, readdirSync, rmdirSync, unlinkSync } from 'node:fs';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
import { WebSocket } from 'ws';
import { agentAnswer, agentRequest, BRIDGE_VERSION, HOST, SOCKET_PATH } from '../protocol.mjs';
import { SelectionQueue } from '../queue.mjs';

const read = path => JSON.parse(readFileSync(new URL(path, import.meta.url), 'utf8'));
const defaultRequest = read('../../fixtures/agent-request.redacted.example.json');
const authorizedRequest = read('../../agent-workflow/examples/anchor-request.json');
const verifiedAnswer = read('../../agent-workflow/examples/anchor-answer.json');
const extensionId = 'a'.repeat(32);
const origin = `chrome-extension://${extensionId}`;
const entryPoint = fileURLToPath(new URL('../run.mjs', import.meta.url));

test('bridge schemas accept the existing clipboard examples and enforce the redacted contract', () => {
  for (const request of [defaultRequest, authorizedRequest, read('../../fixtures/agent-request.example.json')]) {
    assert.equal(agentRequest.safeParse(request).success, true);
  }
  for (const answer of [verifiedAnswer, read('../../fixtures/agent-answer.example.json'),
    read('../../agent-workflow/examples/warm-hero-canvas-review-answer.json')]) {
    assert.equal(agentAnswer.safeParse(answer).success, true);
  }
  const localOnly = structuredClone(defaultRequest);
  localOnly.selection.facts.childNameHints = ['sample'];
  assert.equal(agentRequest.safeParse(localOnly).success, false);
  const rawHref = structuredClone(authorizedRequest);
  rawHref.selection.target.attrs.href = '#example';
  assert.equal(agentRequest.safeParse(rawHref).success, false);
  const missingConsent = structuredClone(authorizedRequest);
  missingConsent.privacyFlags.containsPageText = false;
  assert.equal(agentRequest.safeParse(missingConsent).success, false);
  const rawHashQuery = structuredClone(defaultRequest);
  rawHashQuery.selection.page.siteId = 'warm-even-in-winter';
  rawHashQuery.selection.page.hashRoute = '#/console?sample=private';
  assert.equal(agentRequest.safeParse(rawHashQuery).success, false);
  for (const key of ['observedFacts', 'explanation', 'sources']) {
    const incomplete = structuredClone(verifiedAnswer);
    delete incomplete[key];
    assert.equal(agentAnswer.safeParse(incomplete).success, false, key);
  }
  assert.equal(agentAnswer.safeParse({ ...verifiedAnswer, needsUserConfirmation: false }).success, false);
  const missingConfidence = structuredClone(verifiedAnswer);
  delete missingConfidence.verdict.confidence;
  assert.equal(agentAnswer.safeParse(missingConfidence).success, false);
  const alreadyAdopted = structuredClone(verifiedAnswer);
  alreadyAdopted.suggestedTermEntry.status = 'user-confirmed';
  assert.equal(agentAnswer.safeParse(alreadyAdopted).success, false);
});

test('leases renew, expire and requeue; cancellation of a wait leaves the queue usable', async () => {
  let now = Date.UTC(2026, 11, 27);
  const queue = new SelectionQueue({ now: () => now, leaseMs: 100, requestTtlMs: 300 });
  queue.connect(() => {});
  assert.deepEqual(await queue.waitForSelection({ timeoutMs: 0 }), { state: 'timeout' });
  const controller = new AbortController();
  const waiting = queue.waitForSelection({ timeoutMs: 1000 }, controller.signal);
  controller.abort();
  await assert.rejects(waiting, { name: 'AbortError' });

  const requestId = defaultRequest.id;
  queue.browserEvent({ type: 'request.submit', requestId, request: defaultRequest });
  const first = await queue.waitForSelection({ timeoutMs: 0 });
  now += 90;
  const renewed = queue.readSelection({ requestId, claimId: first.claimId });
  assert.notEqual(renewed.leaseExpiresAt, first.leaseExpiresAt);
  now += 101;
  const second = await queue.waitForSelection({ timeoutMs: 0 });
  assert.notEqual(second.claimId, first.claimId);
  assert.throws(() => queue.readSelection({ requestId, claimId: first.claimId }), { code: 'CLAIM_INVALID' });
  now += 110;
  assert.throws(() => queue.readSelection({ requestId, claimId: second.claimId }), { code: 'REQUEST_CLOSED' });
  queue.close();
});

function openBrowser(url, options) {
  const socket = new WebSocket(url, { origin, ...options });
  const arrivals = new EventEmitter();
  const inbox = [];
  socket.on('error', () => {});
  socket.on('message', data => {
    inbox.push(JSON.parse(data.toString()));
    arrivals.emit('message');
  });
  return {
    socket,
    send: payload => socket.send(JSON.stringify({ bridgeVersion: BRIDGE_VERSION, ...payload })),
    async next(type, predicate = () => true) {
      const signal = AbortSignal.timeout(4000);
      for (;;) {
        const index = inbox.findIndex(event => event.type === type && predicate(event));
        if (index >= 0) return inbox.splice(index, 1)[0];
        await once(arrivals, 'message', { signal });
      }
    },
  };
}

test('real stdio MCP and loopback WebSocket pair, exchange, resume and fall back', { timeout: 25_000 }, async t => {
  const stateDir = mkdtempSync(join(tmpdir(), 'dtl-bridge-test-'));
  const probe = createServer();
  probe.listen({ host: HOST, port: 0 });
  await once(probe, 'listening');
  const port = String(probe.address().port);
  await new Promise(resolve => probe.close(resolve));
  const common = ['--port', port, '--state-dir', stateDir];
  const admin = flag => spawnSync(process.execPath, [entryPoint, flag, ...common], { encoding: 'utf8' });
  const clients = [];
  async function openClient() {
    const transport = new StdioClientTransport({
      command: process.execPath, args: [entryPoint, ...common, '--extension-id', extensionId], stderr: 'pipe',
    });
    let diagnostics = '';
    transport.stderr?.on('data', data => { diagnostics += data; });
    const instance = new Client({ name: 'dtl-bridge-test', version: '0.2.0' });
    clients.push(instance);
    try {
      await instance.connect(transport);
    } catch (error) {
      throw new Error(`Test MCP proxy failed to connect: ${diagnostics.trim()}`, { cause: error });
    }
    return instance;
  }
  const sockets = [];
  t.after(async () => {
    for (const socket of sockets) socket.terminate();
    await Promise.all(clients.map(instance => instance.close()));
    admin('--stop-daemon');
    for (const file of readdirSync(stateDir)) unlinkSync(join(stateDir, file));
    rmdirSync(stateDir);
  });
  const initial = await Promise.all([openClient(), openClient(), openClient()]);
  const offline = await Promise.all(initial.map(client => client.callTool({ name: 'wait_for_selection', arguments: { timeoutMs: 0 } })));
  assert.deepEqual(offline.map(result => result.structuredContent), Array(3).fill({ state: 'browser_offline' }));
  const initialPid = JSON.parse(admin('--daemon-status').stdout).pid;
  const initialCode = admin('--pair-code');
  assert.equal(initialCode.status, 0);
  await Promise.all(initial.map(client => client.close()));
  assert.equal(JSON.parse(admin('--daemon-status').stdout).pid, initialPid);
  const client = await openClient();
  const url = `ws://${HOST}:${port}${SOCKET_PATH}`;
  const localCode = () => admin('--pair-code');
  const getCode = localCode();
  assert.equal(getCode.status, 0);
  assert.ok(getCode.stdout === initialCode.stdout, 'Restarting every proxy must preserve the unused pairing code');
  const pairingToken = getCode.stdout.trim();
  assert.equal(pairingToken.length, 32);
  const call = async (name, args) => client.callTool({ name, arguments: args });
  const info = await client.listTools();
  assert.deepEqual(info.tools.map(tool => tool.name).sort(), ['read_selection', 'send_answer', 'wait_for_selection']);
  assert.deepEqual((await call('wait_for_selection', { timeoutMs: 0 })).structuredContent, { state: 'browser_offline' });

  const browser = options => {
    const instance = openBrowser(url, options);
    sockets.push(instance.socket);
    return instance;
  };
  for (const options of [{ origin: 'https://example.com' }, { headers: { Host: 'other.local' } }]) {
    const unexpected = browser(options);
    const [error] = await once(unexpected.socket, 'error', { signal: AbortSignal.timeout(4000) });
    assert.match(error.message, /403/);
  }

  const wrongToken = browser();
  await once(wrongToken.socket, 'open');
  wrongToken.send({ type: 'hello', pairingToken: 'x'.repeat(32), capabilities: [] });
  assert.equal((await wrongToken.next('error')).code, 'PAIR_REQUIRED');
  if (wrongToken.socket.readyState !== WebSocket.CLOSED) await once(wrongToken.socket, 'close');

  const first = browser();
  await once(first.socket, 'open');
  first.send({ type: 'hello', pairingToken, capabilities: ['choices', 'followUp'] });
  const { sessionId, resumeToken, capabilities } = await first.next('hello.ok');
  assert.equal(resumeToken.length, 32);
  assert.deepEqual(capabilities, []);
  assert.equal(localCode().status, 1);
  assert.deepEqual((await call('wait_for_selection', { timeoutMs: 10 })).structuredContent, { state: 'timeout' });
  const prewarm = await openClient();
  const cancelWait = new AbortController();
  const interrupted = prewarm.callTool({ name: 'wait_for_selection', arguments: { timeoutMs: 3000 } }, undefined, { signal: cancelWait.signal });
  // Verify that cancellation and proxy shutdown leave the browser session and listener intact.
  const rejectedWait = assert.rejects(interrupted);
  await new Promise(resolve => setTimeout(resolve, 50));
  cancelWait.abort();
  await rejectedWait;
  await prewarm.close();
  assert.equal((await call('wait_for_selection', { timeoutMs: 25 })).structuredContent.state, 'timeout');
  first.send({ type: 'ping', sessionId });
  assert.equal((await first.next('pong')).sessionId, sessionId);

  const sendRequest = (clientSocket, request) => clientSocket.send({ type: 'request.submit', sessionId, requestId: request.id, request });
  const malformed = structuredClone(authorizedRequest);
  malformed.selection.page.path = '/sample-private-path';
  sendRequest(first, malformed);
  const rejected = await first.next('error');
  assert.equal(rejected.code, 'INVALID_PAYLOAD');
  assert.equal(rejected.requestId, malformed.id);
  const waiting = call('wait_for_selection', { timeoutMs: 3000 });
  sendRequest(first, authorizedRequest);
  assert.equal((await first.next('request.status', event => event.state === 'queued')).requestId, authorizedRequest.id);
  const claim = (await waiting).structuredContent;
  assert.equal(claim.state, 'claimed');
  assert.deepEqual(claim.request, authorizedRequest);
  assert.equal((await first.next('request.status', event => event.state === 'claimed')).requestId, claim.requestId);
  const ids = { requestId: claim.requestId, claimId: claim.claimId };
  assert.deepEqual((await call('read_selection', ids)).structuredContent.request, authorizedRequest);
  assert.equal((await call('read_selection', { ...ids, claimId: 'wrong' })).structuredContent.code, 'CLAIM_INVALID');
  sendRequest(first, { ...authorizedRequest, question: 'Edited without a new request ID' });
  assert.equal((await first.next('error')).code, 'REQUEST_CONFLICT');

  const params = { ...ids, answerId: 'answer-01', answer: verifiedAnswer, interaction: { choices: [{ choiceId: 'anchor', zh: '同页锚点链接' }] } };
  const invalid = await call('send_answer', { ...params, answer: { ...verifiedAnswer, explanation: undefined } });
  assert.equal(invalid.isError, true);
  const wrongId = await call('send_answer', { ...params, answer: { ...verifiedAnswer, requestId: defaultRequest.id } });
  assert.equal(wrongId.structuredContent.code, 'REQUEST_ID_MISMATCH');
  const wrongScope = structuredClone(params);
  wrongScope.answer.suggestedTermEntry.scope = { site: 'anno-paper', route: '#/' };
  assert.equal((await call('send_answer', wrongScope)).structuredContent.code, 'INVALID_PAYLOAD');

  first.socket.close();
  await once(first.socket, 'close');
  assert.equal((await call('wait_for_selection', { timeoutMs: 0 })).structuredContent.state, 'browser_offline');
  assert.equal((await call('send_answer', params)).structuredContent.delivery, 'pending');

  const resumed = browser();
  await once(resumed.socket, 'open');
  resumed.send({ type: 'hello', resumeToken });
  assert.equal((await resumed.next('hello.ok')).sessionId, sessionId);
  const returned = await resumed.next('answer.ready');
  assert.equal(returned.answerId, params.answerId);
  assert.deepEqual(returned.answer, verifiedAnswer);
  assert.equal(Object.hasOwn(returned, 'interaction'), false);
  resumed.send({ type: 'answer.received', sessionId, requestId: ids.requestId, answerId: params.answerId });
  await resumed.next('request.status', event => event.state === 'answered');
  let repeat = await call('send_answer', params);
  if (repeat.structuredContent.delivery === 'pending') {
    await resumed.next('request.status', event => event.state === 'answered');
    repeat = await call('send_answer', params);
  }
  assert.deepEqual(repeat.structuredContent, { state: 'accepted', delivery: 'acknowledged', answerId: params.answerId });
  assert.equal((await call('send_answer', { ...params, answerId: 'answer-02' })).structuredContent.code, 'ANSWER_CONFLICT');

  sendRequest(resumed, defaultRequest);
  await resumed.next('request.status', event => event.requestId === defaultRequest.id && event.state === 'queued');
  const cancelled = (await call('wait_for_selection', { timeoutMs: 0 })).structuredContent;
  resumed.send({ type: 'request.cancel', sessionId, requestId: cancelled.requestId });
  await resumed.next('request.status', event => event.state === 'cancelled');
  assert.equal((await call('read_selection', { requestId: cancelled.requestId, claimId: cancelled.claimId })).structuredContent.code, 'REQUEST_CLOSED');
  assert.equal((await call('send_answer', { ...params, requestId: cancelled.requestId, claimId: cancelled.claimId,
    answer: { ...verifiedAnswer, requestId: cancelled.requestId } })).structuredContent.code, 'REQUEST_CLOSED');
});
