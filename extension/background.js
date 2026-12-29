importScripts('src/bridge.js');

const FILES = [
  'src/sites.js',
  'src/terms.data.js',
  'src/terms.js',
  'src/evidence.js',
  'src/rules.js',
  'src/content.js',
];

const BRIDGE_KEY = 'dtlBridgeConfig';
const DTL_BRIDGE = globalThis.__DTL_BRIDGE;
const panels = new Set();

async function broadcast(msg) {
  try {
    const tabs = await chrome.tabs.query({});
    for (const tab of tabs) {
      if (!tab || !tab.id) continue;
      try {
        await chrome.tabs.sendMessage(tab.id, msg);
      } catch {
        /* 该 tab 没有注入内容脚本 */
      }
    }
  } catch {
    /* ignore */
  }
}

const bridge = DTL_BRIDGE.createBridge({
  connectOnInit: false,
  WebSocketImpl: typeof WebSocket !== 'undefined' ? WebSocket : null,
  loadConfig: async () => {
    const r = await chrome.storage.local.get(BRIDGE_KEY);
    return r[BRIDGE_KEY] || {};
  },
  saveConfig: async cfg => {
    await chrome.storage.local.set({ [BRIDGE_KEY]: cfg });
  },
  notify: msg => {
    broadcast(msg);
  },
});

bridge.init().catch(() => {});

chrome.runtime.onConnect.addListener(port => {
  if (port.name !== 'dtl-panel' || !port.sender?.tab?.id || port.sender.frameId !== 0) return;
  panels.add(port);
  port.onDisconnect.addListener(() => {
    panels.delete(port);
    if (panels.size === 0) bridge.suspend();
  });
  if (panels.size === 1) bridge.resume().catch(() => {});
});

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (msg && msg.type === 'DTL_OPEN_OPTIONS') {
    try {
      chrome.runtime.openOptionsPage();
      sendResponse({ ok: true });
    } catch (err) {
      sendResponse({ ok: false, error: err && err.message ? err.message : String(err) });
    }
    return;
  }
  if (!msg || typeof msg.type !== 'string' || !msg.type.startsWith('DTL_BRIDGE_')) return;
  bridge
    .handleContentMessage(msg, sender)
    .then(res => sendResponse(res))
    .catch(err => sendResponse({ ok: false, error: err && err.message ? err.message : String(err) }));
  return true;
});

async function ping(tabId) {
  try {
    return await chrome.tabs.sendMessage(tabId, { type: 'DTL_PING' });
  } catch {
    return null;
  }
}

chrome.action.onClicked.addListener(async tab => {
  if (!tab || !tab.id) return;
  const tabId = tab.id;
  try {
    const pong = await ping(tabId);
    if (!pong) {
      await chrome.scripting.executeScript({ target: { tabId }, files: FILES });
    }
    await chrome.tabs.sendMessage(tabId, { type: 'DTL_TOGGLE' });
  } catch (err) {
    console.warn('[术语透镜] 无法在当前页面运行：', err && err.message ? err.message : err);
  }
});
