(() => {
  const B = (globalThis.__DTL_BRIDGE = globalThis.__DTL_BRIDGE || {});
  const BRIDGE_VERSION = '0.2';
  const DEFAULT_URL = 'ws://127.0.0.1:17321';
  const REQUEST_STATES = new Set(['queued', 'claimed', 'answered', 'cancelled', 'expired']);
  const CLIENT_CAPABILITIES = ['choices', 'followUp'];
  const DEFAULT_RECONNECT_DELAYS = [1000, 2000, 5000, 10000];

  function isLoopbackWsUrl(raw) {
    try {
      const u = new URL(String(raw || '').trim());
      if (u.protocol !== 'ws:') return false;
      return u.hostname === '127.0.0.1' || u.hostname === 'localhost' || u.hostname === '[::1]';
    } catch {
      return false;
    }
  }

  function createBridge(options = {}) {
    const WebSocketImpl = options.WebSocketImpl || (typeof WebSocket !== 'undefined' ? WebSocket : null);
    const loadConfig = options.loadConfig || (async () => ({}));
    const saveConfig = options.saveConfig || (async () => {});
    const notify = options.notify || (() => {});
    const setTimer = options.setTimer || ((fn, ms) => setTimeout(fn, ms));
    const clearTimer = options.clearTimer || (id => clearTimeout(id));
    const reconnectDelays = Array.isArray(options.reconnectDelays) ? options.reconnectDelays : DEFAULT_RECONNECT_DELAYS;
    const connectTimeoutMs = Number(options.connectTimeoutMs) > 0 ? Number(options.connectTimeoutMs) : 8000;
    const pingIntervalMs =
      options.pingIntervalMs === 0 ? 0 : Number(options.pingIntervalMs) > 0 ? Number(options.pingIntervalMs) : 20000;

    let config = { url: DEFAULT_URL, resumeToken: null, sessionId: null };
    let ws = null;
    let status = 'unpaired';
    let lastError = '';
    let pendingPairingToken = null;
    let capabilities = [];
    let attempt = 0;
    let reconnectTimer = null;
    let authTimer = null;
    let pingTimer = null;
    let closedByUs = options.connectOnInit === false;
    let activeRequest = null;
    let pendingAcks = new Map();
    let initPromise = null;

    function state() {
      return {
        configured: Boolean(config.url && (config.resumeToken || pendingPairingToken)),
        paired: Boolean(config.resumeToken && config.sessionId),
        connected: status === 'connected',
        status,
        url: config.url || DEFAULT_URL,
        defaultUrl: DEFAULT_URL,
        sessionId: config.sessionId || null,
        capabilities: status === 'connected' ? capabilities.slice() : [],
        lastError,
      };
    }

    function emitState() {
      notify({ type: 'DTL_BRIDGE_STATE', state: state() });
    }

    function sendRaw(payload) {
      if (!ws || ws.readyState !== 1) return false;
      try {
        ws.send(JSON.stringify({ bridgeVersion: BRIDGE_VERSION, ...payload }));
        return true;
      } catch {
        return false;
      }
    }

    function clearAuthTimer() {
      if (authTimer) {
        clearTimer(authTimer);
        authTimer = null;
      }
    }

    function clearReconnect() {
      if (reconnectTimer) {
        clearTimer(reconnectTimer);
        reconnectTimer = null;
      }
    }

    function clearPing() {
      if (pingTimer) {
        clearTimer(pingTimer);
        pingTimer = null;
      }
    }

    function schedulePing() {
      clearPing();
      if (!pingIntervalMs || status !== 'connected' || !ws) return;
      pingTimer = setTimer(() => {
        pingTimer = null;
        if (status !== 'connected' || !ws) return;
        sendRaw({ type: 'ping', sessionId: config.sessionId });
        schedulePing();
      }, pingIntervalMs);
    }

    function detachSocket() {
      clearAuthTimer();
      clearPing();
      const old = ws;
      ws = null;
      if (old) {
        try {
          old.close();
        } catch {
          /* ignore */
        }
      }
    }

    function failCurrentSocket(message) {
      lastError = message;
      detachSocket();
      closedByUs = false;
      if (pendingPairingToken && !config.resumeToken) {
        pendingPairingToken = null;
        status = 'error';
      } else if (config.resumeToken) {
        attempt += 1;
        status = 'reconnecting';
        scheduleReconnect();
      } else {
        status = 'error';
      }
      emitState();
    }

    function scheduleReconnect() {
      if (reconnectTimer || closedByUs || !config.resumeToken) return;
      const idx = Math.min(Math.max(attempt - 1, 0), reconnectDelays.length - 1);
      const delay = reconnectDelays[idx] || 1000;
      reconnectTimer = setTimer(() => {
        reconnectTimer = null;
        if (config.resumeToken && !closedByUs) openSocket(true);
      }, delay);
    }

    function onSocketClosed(sock) {
      if (ws !== sock) return;
      ws = null;
      clearAuthTimer();
      clearPing();
      if (closedByUs) {
        closedByUs = false;
        status = 'unpaired';
        emitState();
        return;
      }
      if (pendingPairingToken && !config.resumeToken) {
        pendingPairingToken = null;
        status = 'error';
        if (!lastError) lastError = '配对失败：无法连接本地桥或配对码无效';
        emitState();
        return;
      }
      if (config.resumeToken) {
        attempt += 1;
        status = 'reconnecting';
        if (!lastError) lastError = '与本地桥的连接已断开，正在重连';
        scheduleReconnect();
        emitState();
        return;
      }
      status = 'unpaired';
      emitState();
    }

    function openSocket(isResume) {
      if (!WebSocketImpl) {
        lastError = '当前浏览器不支持 WebSocket';
        status = 'error';
        emitState();
        return;
      }
      if (!isLoopbackWsUrl(config.url)) {
        lastError = '桥地址必须是本机回环地址 ws://127.0.0.1:<端口> 或 ws://localhost:<端口>';
        status = 'error';
        emitState();
        return;
      }
      detachSocket();
      clearAuthTimer();
      lastError = '';
      status = isResume && attempt > 0 ? 'reconnecting' : 'connecting';
      emitState();
      let sock;
      try {
        sock = new WebSocketImpl(config.url);
      } catch (err) {
        lastError = `无法创建 WebSocket：${err && err.message ? err.message : err}`;
        status = 'error';
        emitState();
        return;
      }
      ws = sock;
      const listen = (type, fn) => {
        if (typeof sock.addEventListener === 'function') sock.addEventListener(type, fn);
        else sock[`on${type}`] = fn;
      };
      listen('open', () => {
        if (ws !== sock) return;
        if (pendingPairingToken && !config.resumeToken) {
          sendRaw({ type: 'hello', pairingToken: pendingPairingToken, capabilities: CLIENT_CAPABILITIES });
        } else {
          sendRaw({ type: 'hello', resumeToken: config.resumeToken, capabilities: CLIENT_CAPABILITIES });
        }
        clearAuthTimer();
        authTimer = setTimer(() => {
          if (ws === sock) failCurrentSocket('等待本地桥握手超时');
        }, connectTimeoutMs);
      });
      listen('message', ev => {
        if (ws !== sock) return;
        const raw = typeof ev.data === 'string' ? ev.data : String(ev.data || '');
        handleRaw(raw).catch(err => {
          lastError = `处理桥消息失败：${err && err.message ? err.message : err}`;
        });
      });
      listen('error', () => {
        if (ws !== sock) return;
        if (!lastError) lastError = '无法连接本地桥';
      });
      listen('close', () => {
        if (ws !== sock) return;
        onSocketClosed(sock);
      });
    }

    async function handleRaw(raw) {
      let msg;
      try {
        msg = JSON.parse(raw);
      } catch {
        return;
      }
      if (!msg || typeof msg !== 'object' || msg.bridgeVersion !== BRIDGE_VERSION) return;
      if (msg.type === 'hello.ok') {
        if (typeof msg.sessionId !== 'string' || !msg.sessionId || typeof msg.resumeToken !== 'string' || !msg.resumeToken) {
          failCurrentSocket('hello.ok 缺少 sessionId / resumeToken');
          return;
        }
        clearAuthTimer();
        clearReconnect();
        config.sessionId = msg.sessionId;
        config.resumeToken = msg.resumeToken;
        pendingPairingToken = null;
        const serverCapabilities = Array.isArray(msg.capabilities) ? msg.capabilities : [];
        capabilities = CLIENT_CAPABILITIES.filter(cap => serverCapabilities.includes(cap));
        attempt = 0;
        lastError = '';
        status = 'connected';
        const authenticatedSocket = ws;
        await saveConfig({ url: config.url, resumeToken: config.resumeToken, sessionId: config.sessionId });
        if (ws !== authenticatedSocket || closedByUs) return;
        schedulePing();
        emitState();
        if (activeRequest && !activeRequest.final && !activeRequest.cancelled) {
          const payload = {
            type: 'request.submit',
            sessionId: config.sessionId,
            requestId: activeRequest.requestId,
            request: activeRequest.request,
          };
          if (activeRequest.parent) payload.parent = activeRequest.parent;
          sendRaw(payload);
        }
        for (const ack of pendingAcks.values()) {
          sendRaw({ type: 'answer.received', sessionId: config.sessionId, requestId: ack.requestId, answerId: ack.answerId });
        }
        pendingAcks.clear();
        return;
      }
      if (msg.type === 'request.status') {
        if (typeof msg.requestId !== 'string' || !REQUEST_STATES.has(msg.state)) return;
        if (activeRequest && activeRequest.requestId === msg.requestId && (msg.state === 'cancelled' || msg.state === 'expired')) {
          activeRequest = null;
        }
        notify({ type: 'DTL_BRIDGE_STATUS', requestId: msg.requestId, state: msg.state });
        return;
      }
      if (msg.type === 'answer.ready') {
        if (typeof msg.requestId !== 'string' || !msg.requestId || typeof msg.answerId !== 'string' || !msg.answerId || !msg.answer || typeof msg.answer !== 'object') {
          notify({ type: 'DTL_BRIDGE_ERROR', code: 'INVALID_PAYLOAD', message: '桥返回的 answer.ready 结构不完整' });
          return;
        }
        if (activeRequest && activeRequest.requestId === msg.requestId) activeRequest = null;
        const out = { type: 'DTL_BRIDGE_ANSWER', requestId: msg.requestId, answerId: msg.answerId, answer: msg.answer };
        if (msg.interaction && typeof msg.interaction === 'object') out.interaction = msg.interaction;
        notify(out);
        return;
      }
      if (msg.type === 'pong') return;
      if (msg.type === 'error') {
        const code = typeof msg.code === 'string' && msg.code ? msg.code : 'ERROR';
        const message = typeof msg.message === 'string' && msg.message ? msg.message : code;
        if (status !== 'connected' && !msg.requestId) {
          pendingPairingToken = null;
          config.resumeToken = null;
          config.sessionId = null;
          lastError = `${code}: ${message}`;
          detachSocket();
          status = 'error';
          await saveConfig({ url: config.url, resumeToken: null, sessionId: null });
          emitState();
          return;
        }
        const out = { type: 'DTL_BRIDGE_ERROR', code, message };
        if (typeof msg.requestId === 'string' && msg.requestId) out.requestId = msg.requestId;
        notify(out);
      }
    }

    async function init() {
      if (!initPromise) {
        initPromise = (async () => {
          try {
            const saved = (await loadConfig()) || {};
            config = {
              url: typeof saved.url === 'string' && saved.url ? saved.url : DEFAULT_URL,
              resumeToken: typeof saved.resumeToken === 'string' && saved.resumeToken ? saved.resumeToken : null,
              sessionId: typeof saved.sessionId === 'string' && saved.sessionId ? saved.sessionId : null,
            };
          } catch {
            /* keep defaults */
          }
          if (config.url && config.resumeToken && !closedByUs) {
            attempt = 0;
            openSocket(true);
          } else {
            status = 'unpaired';
            emitState();
          }
        })();
      }
      return initPromise;
    }

    async function resume() {
      closedByUs = false;
      await init();
      if (!closedByUs && !ws && config.resumeToken) {
        attempt = 0;
        openSocket(true);
      }
    }

    function suspend() {
      if (activeRequest) cancel(activeRequest.requestId);
      closedByUs = true;
      clearReconnect();
      detachSocket();
      pendingPairingToken = null;
      pendingAcks.clear();
      status = 'unpaired';
      lastError = '';
      emitState();
    }

    async function pair({ url, pairingToken } = {}) {
      await init();
      const nextUrl = String(url || config.url || DEFAULT_URL).trim() || DEFAULT_URL;
      if (!isLoopbackWsUrl(nextUrl)) {
        lastError = '桥地址必须是本机回环地址 ws://127.0.0.1:<端口> 或 ws://localhost:<端口>';
        status = 'error';
        emitState();
        return { ok: false, error: lastError, state: state() };
      }
      const token = String(pairingToken || '').trim();
      if (!token) {
        lastError = '请输入本地桥提供的配对码';
        emitState();
        return { ok: false, error: lastError, state: state() };
      }
      clearReconnect();
      detachSocket();
      closedByUs = false;
      config = { url: nextUrl, resumeToken: null, sessionId: null };
      pendingPairingToken = token;
      attempt = 0;
      lastError = '';
      await saveConfig({ url: config.url, resumeToken: null, sessionId: null });
      if (!closedByUs) openSocket(false);
      return { ok: true, state: state() };
    }

    async function disconnect() {
      await init();
      closedByUs = true;
      clearReconnect();
      detachSocket();
      pendingPairingToken = null;
      activeRequest = null;
      pendingAcks.clear();
      config.resumeToken = null;
      config.sessionId = null;
      status = 'unpaired';
      lastError = '';
      await saveConfig({ url: config.url, resumeToken: null, sessionId: null });
      emitState();
      return { ok: true, state: state() };
    }

    function submit(request, parent) {
      if (!request || typeof request !== 'object' || typeof request.id !== 'string' || !request.id) {
        return { ok: false, error: '请求缺少 id，无法发送实时桥' };
      }
      if (parent !== undefined && (typeof parent !== 'object' || parent === null || Array.isArray(parent))) {
        return { ok: false, error: 'parent 格式不正确，无法发送实时桥' };
      }
      if (status !== 'connected' || !ws) {
        return { ok: false, error: '实时桥未连接，请先配对或使用复制请求', state: state() };
      }
      activeRequest = { requestId: request.id, request, parent: parent || null, cancelled: false, final: false };
      const payload = { type: 'request.submit', sessionId: config.sessionId, requestId: request.id, request };
      if (parent) payload.parent = parent;
      const sent = sendRaw(payload);
      if (!sent) {
        activeRequest = null;
        return { ok: false, error: '实时桥连接不可用，请稍后重试或使用复制请求', state: state() };
      }
      return { ok: true, requestId: request.id };
    }

    function cancel(requestId) {
      if (!requestId || typeof requestId !== 'string') return { ok: false, error: '缺少 requestId' };
      if (activeRequest && activeRequest.requestId === requestId) {
        activeRequest.cancelled = true;
        activeRequest.final = true;
        activeRequest = null;
      }
      if (status === 'connected' && ws) {
        sendRaw({ type: 'request.cancel', sessionId: config.sessionId, requestId });
      }
      return { ok: true };
    }

    function ack(requestId, answerId) {
      if (!requestId || typeof requestId !== 'string' || !answerId || typeof answerId !== 'string') {
        return { ok: false, error: '缺少 requestId / answerId' };
      }
      if (status === 'connected' && ws) {
        pendingAcks.delete(answerId);
        sendRaw({ type: 'answer.received', sessionId: config.sessionId, requestId, answerId });
        return { ok: true };
      }
      pendingAcks.set(answerId, { requestId, answerId });
      return { ok: true, queued: true };
    }

    async function handleContentMessage(msg) {
      await init();
      if (!msg || typeof msg.type !== 'string') return { ok: false, error: '未知消息' };
      switch (msg.type) {
        case 'DTL_BRIDGE_GET_STATE':
          return { ok: true, state: state() };
        case 'DTL_BRIDGE_PAIR':
          return pair({ url: msg.url, pairingToken: msg.pairingToken });
        case 'DTL_BRIDGE_DISCONNECT':
          return disconnect();
        case 'DTL_BRIDGE_SUBMIT':
          return submit(msg.request, msg.parent);
        case 'DTL_BRIDGE_CANCEL':
          return cancel(msg.requestId);
        case 'DTL_BRIDGE_ACK':
          return ack(msg.requestId, msg.answerId);
        default:
          return { ok: false, error: `未知桥接消息：${msg.type}` };
      }
    }

    function resetForTests() {
      // test helper: drop timers and socket without notifying
      clearReconnect();
      clearAuthTimer();
      detachSocket();
    }

    return {
      init,
      resume,
      suspend,
      pair,
      disconnect,
      submit,
      cancel,
      ack,
      state,
      handleRaw,
      handleContentMessage,
      resetForTests,
      _internals: { isLoopbackWsUrl, BRIDGE_VERSION, DEFAULT_URL },
    };
  }

  B.createBridge = createBridge;
  B.isLoopbackWsUrl = isLoopbackWsUrl;
  B.BRIDGE_VERSION = BRIDGE_VERSION;
  B.DEFAULT_URL = DEFAULT_URL;
})();
