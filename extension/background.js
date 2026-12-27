const FILES = [
  'src/sites.js',
  'src/terms.data.js',
  'src/terms.js',
  'src/evidence.js',
  'src/rules.js',
  'src/content.js',
];

async function ping(tabId) {
  try {
    return await chrome.tabs.sendMessage(tabId, { type: 'DTL_PING' });
  } catch {
    return null;
  }
}

chrome.action.onClicked.addListener(async (tab) => {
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
