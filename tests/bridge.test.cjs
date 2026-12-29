const assert = require('node:assert');

require('../extension/src/bridge.js');
const B = globalThis.__DTL_BRIDGE;

class FakeWS {
  static instances = [];
  constructor(url) {
    this.url = url;
    this.readyState = 0;
    this.sent = [];
    this.listeners = {};
    FakeWS.instances.push(this);
  }
  addEventListener(type, fn) {
    (this.listeners[type] = this.listeners[type] || []).push(fn);
  }
  emit(type, ev) {
    for (const fn of this.listeners[type] || []) fn(ev || {});
  }
  open() {
    this.readyState = 1;
    this.emit('open');
  }
  send(raw) {
    this.sent.push(JSON.parse(raw));
  }
  close() {
    this.readyState = 3;
    this.emit('close');
  }
  serverClose() {
    this.readyState = 3;
    this.emit('close');
  }
  message(obj) {
    this.emit('message', { data: JSON.stringify(obj) });
  }
  last() {
    return this.sent[this.sent.length - 1];
  }
}

function makeTimers() {
  let next = 1;
  const timers = new Map();
  return {
    setTimer(fn, ms) {
      const id = next++;
      timers.set(id, { fn, ms });
      return id;
    },
    clearTimer(id) {
      timers.delete(id);
    },
    flush() {
      const list = [...timers.values()];
      timers.clear();
      for (const t of list) t.fn();
    },
    pending() {
      return timers.size;
    },
  };
}

const tick = () => new Promise(r => setTimeout(r, 0));

(async () => {
  FakeWS.instances = [];
  const timers = makeTimers();
  const events = [];
  let stored = {};
  const bridge = B.createBridge({
    WebSocketImpl: FakeWS,
    loadConfig: async () => stored,
    saveConfig: async cfg => {
      stored = { ...cfg };
    },
    notify: msg => events.push(msg),
    setTimer: timers.setTimer,
    clearTimer: timers.clearTimer,
    reconnectDelays: [100, 200],
    connectTimeoutMs: 5000,
    pingIntervalMs: 5000,
  });

  assert.equal(B.isLoopbackWsUrl('ws://127.0.0.1:17321'), true);
  assert.equal(B.isLoopbackWsUrl('ws://localhost:9000'), true);
  assert.equal(B.isLoopbackWsUrl('ws://example.com:17321'), false);
  assert.equal(B.isLoopbackWsUrl('http://127.0.0.1:17321'), false);
  console.log('loopback validation ok');

  await bridge.init();
  assert.equal(bridge.state().status, 'unpaired');

  const badUrl = await bridge.pair({ url: 'ws://example.com:1', pairingToken: 't' });
  assert.equal(badUrl.ok, false);
  assert.equal(FakeWS.instances.length, 0);
  const noToken = await bridge.pair({ url: 'ws://127.0.0.1:17321', pairingToken: ' ' });
  assert.equal(noToken.ok, false);
  console.log('pair input validation ok');

  // ---- pair + hello.ok ----
  const p = await bridge.pair({ url: 'ws://127.0.0.1:17321', pairingToken: 'pair-1' });
  assert.equal(p.ok, true);
  assert.equal(FakeWS.instances.length, 1);
  let ws = FakeWS.instances[0];
  assert.equal(ws.url, 'ws://127.0.0.1:17321');
  assert.equal(stored.resumeToken, null, 'pairing token must not be saved before hello.ok');
  ws.open();
  assert.deepStrictEqual(ws.last(), { bridgeVersion: '0.2', type: 'hello', pairingToken: 'pair-1', capabilities: ['choices', 'followUp'] });
  assert.equal(timers.pending() > 0, true, 'auth timeout armed');
  ws.message({
    bridgeVersion: '0.2',
    type: 'hello.ok',
    sessionId: 'sess-1',
    resumeToken: 'res-1',
    capabilities: ['choices'],
  });
  await tick();
  assert.equal(bridge.state().connected, true);
  assert.equal(bridge.state().sessionId, 'sess-1');
  assert.deepStrictEqual(bridge.state().capabilities, ['choices'], 'capabilities are the intersection with this client');
  assert.equal(stored.resumeToken, 'res-1');
  assert.equal('pairingToken' in stored, false);
  assert.equal(timers.pending(), 1, 'keepalive timer armed after hello.ok');
  timers.flush();
  assert.deepStrictEqual(ws.last(), { bridgeVersion: '0.2', type: 'ping', sessionId: 'sess-1' });
  ws.message({ bridgeVersion: '0.2', type: 'pong', sessionId: 'sess-1' });
  await tick();
  assert.equal(events[events.length - 1].type, 'DTL_BRIDGE_STATE');
  assert.equal(events[events.length - 1].state.connected, true);
  console.log('pair hello.ok + keepalive ping ok');

  // ---- request.submit -> status -> answer.ready -> ack ----
  const req1 = { schemaVersion: '0.1', id: 'req-1', question: 'q', selection: { target: { tag: 'button' } }, privacyFlags: {} };
  assert.equal(bridge.submit(req1).ok, true);
  assert.deepStrictEqual(ws.last(), {
    bridgeVersion: '0.2',
    type: 'request.submit',
    sessionId: 'sess-1',
    requestId: 'req-1',
    request: req1,
  });
  await bridge.handleRaw(JSON.stringify({ bridgeVersion: '0.2', type: 'request.status', requestId: 'req-1', state: 'claimed' }));
  assert.deepStrictEqual(events[events.length - 1], { type: 'DTL_BRIDGE_STATUS', requestId: 'req-1', state: 'claimed' });
  const answer1 = { schemaVersion: '0.1', requestId: 'req-1', verdict: { termId: null, zh: 'x', en: 'x', confidence: 'low' } };
  await bridge.handleRaw(
    JSON.stringify({ bridgeVersion: '0.2', type: 'answer.ready', requestId: 'req-1', answerId: 'a-1', answer: answer1, interaction: { choices: [] } }),
  );
  const ansEv = events[events.length - 1];
  assert.equal(ansEv.type, 'DTL_BRIDGE_ANSWER');
  assert.equal(ansEv.requestId, 'req-1');
  assert.equal(ansEv.answerId, 'a-1');
  assert.deepStrictEqual(ansEv.answer, answer1);
  assert.deepStrictEqual(ansEv.interaction, { choices: [] });
  assert.equal(bridge.ack('req-1', 'a-1').ok, true);
  assert.deepStrictEqual(ws.last(), {
    bridgeVersion: '0.2',
    type: 'answer.received',
    sessionId: 'sess-1',
    requestId: 'req-1',
    answerId: 'a-1',
  });
  console.log('submit/status/answer/ack ok');

  // ---- second round submit with parent ----
  const req4 = { ...req1, id: 'req-4' };
  const parent4 = { requestId: 'req-1', answerId: 'a-1', followUpId: 'f-1' };
  assert.equal(bridge.submit(req4, parent4).ok, true);
  assert.deepStrictEqual(ws.last(), {
    bridgeVersion: '0.2',
    type: 'request.submit',
    sessionId: 'sess-1',
    requestId: 'req-4',
    request: req4,
    parent: parent4,
  });
  assert.equal(bridge.submit({ ...req1, id: 'req-bad' }, []).ok, false, 'invalid parent rejected');
  assert.equal(bridge.cancel('req-4').ok, true);
  console.log('submit with parent ok');

  // ---- cancel ----
  const req2 = { ...req1, id: 'req-2' };
  assert.equal(bridge.submit(req2).ok, true);
  assert.equal(bridge.cancel('req-2').ok, true);
  assert.deepStrictEqual(ws.last(), {
    bridgeVersion: '0.2',
    type: 'request.cancel',
    sessionId: 'sess-1',
    requestId: 'req-2',
  });
  console.log('cancel ok');

  // ---- disconnect while pending -> reconnect resume, resend active request + queued ack ----
  const req3 = { ...req1, id: 'req-3' };
  const parent3 = { requestId: 'req-1', answerId: 'a-1', choiceId: 'c-1' };
  assert.equal(bridge.submit(req3, parent3).ok, true);
  ws.serverClose();
  await tick();
  assert.equal(bridge.state().status, 'reconnecting');
  assert.equal(timers.pending() > 0, true);
  const queuedAck = bridge.ack('req-3', 'a-3');
  assert.equal(queuedAck.ok, true);
  assert.equal(queuedAck.queued, true);
  timers.flush();
  assert.equal(FakeWS.instances.length, 2);
  ws = FakeWS.instances[1];
  ws.open();
  assert.deepStrictEqual(ws.last(), { bridgeVersion: '0.2', type: 'hello', resumeToken: 'res-1', capabilities: ['choices', 'followUp'] });
  ws.message({ bridgeVersion: '0.2', type: 'hello.ok', sessionId: 'sess-1', resumeToken: 'res-2', capabilities: ['choices', 'followUp', 'unknown-cap'] });
  await tick();
  assert.equal(bridge.state().connected, true);
  assert.equal(stored.resumeToken, 'res-2');
  assert.deepStrictEqual(bridge.state().capabilities, ['choices', 'followUp']);
  const sent = ws.sent.map(m => m.type);
  assert.ok(sent.includes('request.submit'), 'active request resent after resume');
  assert.ok(sent.includes('answer.received'), 'queued ack resent after resume');
  const resubmit = ws.sent.find(m => m.type === 'request.submit');
  assert.equal(resubmit.requestId, 'req-3');
  assert.deepStrictEqual(resubmit.request, req3);
  assert.deepStrictEqual(resubmit.parent, parent3, 'parent resent after resume');
  console.log('reconnect/resume ok');

  // Closing the final panel drops the socket but preserves pairing for reopen.
  const visibleBridge = B.createBridge({
    WebSocketImpl: FakeWS,
    loadConfig: async () => stored,
    connectOnInit: false,
    setTimer: timers.setTimer,
    clearTimer: timers.clearTimer,
  });
  const instanceCount = FakeWS.instances.length;
  await visibleBridge.init();
  assert.equal(FakeWS.instances.length, instanceCount);
  await visibleBridge.resume();
  const panelSocket = FakeWS.instances.at(-1);
  panelSocket.open();
  assert.equal(panelSocket.last().resumeToken, 'res-2');
  panelSocket.message({ bridgeVersion: '0.2', type: 'hello.ok', sessionId: 'sess-1', resumeToken: 'res-2' });
  await tick();
  assert.equal(visibleBridge.submit(req3).ok, true);
  visibleBridge.suspend();
  assert.equal(panelSocket.last().type, 'request.cancel');
  assert.equal(panelSocket.readyState, 3);
  assert.equal(visibleBridge.state().connected, false);
  assert.equal(visibleBridge.state().paired, true);
  await visibleBridge.resume();
  const reopenedPanelSocket = FakeWS.instances.at(-1);
  reopenedPanelSocket.open();
  assert.equal(reopenedPanelSocket.last().resumeToken, 'res-2');
  visibleBridge.resetForTests();
  console.log('panel close cancels outstanding request and keeps pairing for reopen');

  // ---- auth error clears token and stops ----
  await bridge.disconnect();
  assert.equal(bridge.state().status, 'unpaired');
  assert.equal(stored.resumeToken, null);
  assert.equal(stored.sessionId, null);
  await bridge.pair({ url: 'ws://127.0.0.1:17321', pairingToken: 'bad-token' });
  ws = FakeWS.instances[FakeWS.instances.length - 1];
  ws.open();
  ws.message({ bridgeVersion: '0.2', type: 'error', code: 'INVALID_PAIRING_TOKEN', message: 'bad token' });
  await tick();
  assert.equal(bridge.state().status, 'error');
  assert.equal(bridge.state().connected, false);
  assert.ok(bridge.state().lastError.includes('INVALID_PAIRING_TOKEN'));
  assert.equal(stored.resumeToken, null);
  console.log('auth error ok');

  bridge.resetForTests();
  console.log('BRIDGE TESTS PASSED');
})().catch(err => {
  console.error('BRIDGE TEST FAILED:', err && err.stack ? err.stack : err);
  process.exit(1);
});
