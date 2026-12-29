(() => {
  const MODEL = globalThis.__DTL_CREATE_MODEL;
  const RENDER = globalThis.__DTL_CREATE_RENDER;
  const ART = globalThis.__DTL_CREATE_ART;
  const STORE_KEY = 'dtlCreateDocsV2';
  const TEMPLATE_FILE = 'personal-home.json';
  const INSTANCE_ID = MODEL.newId('tab');

  function freshAgent(question = '') {
    return {
      question,
      share: false,
      shareFields: {},
      pendingRequest: null,
      pendingRequestJson: '',
      paste: '',
      error: '',
      status: '',
      preview: null,
    };
  }

  const state = {
    templates: {},
    validator: null,
    template: null,
    doc: null,
    widthPx: 1440,
    selectedBlockId: null,
    past: [],
    future: [],
    drafts: {},
    edit: null,
    liveDrag: null,
    locked: false,
    previewOpen: false,
    resizeObserver: null,
    renderTimer: 0,
    statusTimer: 0,
    probeTimer: 0,
    agent: freshAgent(),
    exportErrors: [],
    exportAttempted: false,
    pendingScrollBlockId: null,
    canvasScrollY: 0,
    scrollToTop: false,
  };

  const ICONS = {
    up: '<path d="M10 15V5M5.5 9.5 10 5l4.5 4.5"/>',
    down: '<path d="M10 5v10M5.5 10.5 10 15l4.5-4.5"/>',
    trash: '<path d="M4 6h12M8 6V4h4v2M6 6l.7 10h6.6L14 6M8.5 9v4M11.5 9v4"/>',
    plus: '<path d="M10 4v12M4 10h12"/>',
    masthead: '<rect x="3" y="4" width="14" height="12" rx="2"/><path d="M3 8h14M6 6h3"/>',
    'hero-split': '<rect x="3" y="4" width="6" height="12" rx="1.5"/><rect x="11" y="4" width="6" height="12" rx="1.5"/>',
    'hero-cover': '<rect x="3" y="4" width="14" height="12" rx="2"/><path d="M6 12h8M6 9h5"/>',
    'work-grid': '<rect x="3" y="4" width="6" height="5" rx="1"/><rect x="11" y="4" width="6" height="5" rx="1"/><rect x="3" y="11" width="6" height="5" rx="1"/><rect x="11" y="11" width="6" height="5" rx="1"/>',
    about: '<rect x="3" y="4" width="14" height="12" rx="2"/><circle cx="7" cy="9" r="1.6"/><path d="M10.5 8h4M10.5 11h4M6 13.5h8"/>',
    now: '<path d="M6 5h11M6 10h11M6 15h11"/><circle cx="3" cy="5" r="1" fill="currentColor"/><circle cx="3" cy="10" r="1" fill="currentColor"/><circle cx="3" cy="15" r="1" fill="currentColor"/>',
    quote: '<path d="M5 12c0-3 1.5-5 4-6M5 7h3v5H5zM12 12c0-3 1.5-5 4-6M12 7h3v5h-3z"/>',
    links: '<path d="M8 12l4-4M6.5 9.5 4.8 11.2a3 3 0 0 0 4.2 4.2l1.7-1.7M13.5 10.5l1.7-1.7a3 3 0 0 0-4.2-4.2L9.3 6.3"/>',
    image: '<rect x="3" y="4" width="14" height="12" rx="2"/><circle cx="7" cy="8" r="1.4"/><path d="M4 15l4-4 3 3 2-2 3 3"/>',
    footer: '<rect x="3" y="4" width="14" height="12" rx="2"/><path d="M3 13h14M6 15h4"/>',
  };

  const $ = id => document.getElementById(id);
  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }
  function iconSvg(name) {
    return `<svg viewBox="0 0 20 20" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name] || ICONS.about}</svg>`;
  }
  function pct(ratio) {
    return Math.round(ratio * 1000) / 10;
  }
  function isBlank(v) {
    return String(v == null ? '' : v).trim() === '';
  }
  function draftKey(templateId, themeId) {
    return `${templateId}:${themeId}`;
  }
  function currentTheme() {
    return state.template && state.doc ? MODEL.themeById(state.template, state.doc.themeId) : null;
  }
  function findBlock(blockId, doc = state.doc) {
    return doc && Array.isArray(doc.blocks) ? doc.blocks.find(block => block.id === blockId) || null : null;
  }
  function selectedBlock() {
    return findBlock(state.selectedBlockId);
  }
  function blockDef(block) {
    return block && state.template ? state.template.blocks[block.kind] || null : null;
  }
  function defaultSelection(doc) {
    if (!doc || !doc.blocks.length) return null;
    const hero = doc.blocks.find(block => blockDef(block) && blockDef(block).heading === 1);
    return (hero || doc.blocks[0]).id;
  }

  // ---------- status ----------
  function setPickerStatus(text, kind = 'info') {
    const box = $('pickerStatus');
    if (!text) {
      box.hidden = true;
      return;
    }
    box.hidden = false;
    box.className = `status-line ${kind}`;
    box.textContent = text;
  }
  function setEditorStatus(text, kind = 'info') {
    const box = $('editorStatus');
    clearTimeout(state.statusTimer);
    if (!text) {
      box.hidden = true;
      return;
    }
    box.hidden = false;
    box.className = `editor-status ${kind}`;
    box.textContent = text;
    if (kind === 'ok') {
      state.statusTimer = setTimeout(() => {
        if (box.textContent === text) box.hidden = true;
      }, 4200);
    }
  }

  // ---------- resources ----------
  async function loadResources() {
    const response = await fetch(new URL(`shared/${TEMPLATE_FILE}`, location.href));
    if (!response.ok) throw new Error(`无法加载模板（${response.status}）`);
    const template = await response.json();
    state.templates[template.id] = template;
    state.validator = await import(new URL('shared/validate.mjs', location.href).href);
  }

  // ---------- storage ----------
  async function readDrafts() {
    try {
      if (globalThis.chrome && chrome.storage && chrome.storage.local) {
        const r = await chrome.storage.local.get(STORE_KEY);
        const v = r[STORE_KEY];
        if (v && typeof v === 'object' && !Array.isArray(v)) return v;
        return {};
      }
    } catch {
      /* fall back */
    }
    try {
      const raw = localStorage.getItem(STORE_KEY);
      const v = raw ? JSON.parse(raw) : {};
      return v && typeof v === 'object' && !Array.isArray(v) ? v : {};
    } catch {
      return {};
    }
  }
  async function persistDrafts() {
    try {
      if (globalThis.chrome && chrome.storage && chrome.storage.local) {
        await chrome.storage.local.set({ [STORE_KEY]: state.drafts });
        return true;
      }
    } catch {
      /* fall back */
    }
    try {
      localStorage.setItem(STORE_KEY, JSON.stringify(state.drafts));
      return true;
    } catch {
      setEditorStatus('本地保存失败：请及时导出草稿', 'error');
      return false;
    }
  }
  let saveTimer = 0;
  async function saveDraftNow() {
    if (!state.template || !state.doc) return;
    clearTimeout(saveTimer);
    state.drafts[draftKey(state.template.id, state.doc.themeId)] = MODEL.clone(state.doc);
    await persistDrafts();
  }
  function saveDraftSoon() {
    if (!state.template || !state.doc) return;
    state.drafts[draftKey(state.template.id, state.doc.themeId)] = MODEL.clone(state.doc);
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => persistDrafts(), 180);
  }

  // ---------- single writer lock ----------
  let channel = null;
  function showLock() {
    state.locked = true;
    $('lockOverlay').hidden = false;
  }
  function probeLock() {
    if (!channel) return;
    state.locked = false;
    $('lockOverlay').hidden = true;
    channel.postMessage({ type: 'hello', id: INSTANCE_ID });
    clearTimeout(state.probeTimer);
    state.probeTimer = setTimeout(() => {}, 300);
  }
  function initLock() {
    if (typeof BroadcastChannel === 'undefined') return;
    channel = new BroadcastChannel('dtl-create-workspace-v1');
    channel.onmessage = ev => {
      const msg = ev.data;
      if (!msg || msg.id === INSTANCE_ID) return;
      if (msg.type === 'hello') channel.postMessage({ type: 'here', id: INSTANCE_ID });
      else if (msg.type === 'here') showLock();
    };
    probeLock();
  }

  // ---------- picker ----------
  function fitMiniPreview(preview, iframe) {
    if (!iframe) return;
    const width = preview.clientWidth;
    if (!width) return;
    iframe.style.width = '1280px';
    iframe.style.height = '960px';
    iframe.style.transform = `scale(${width / 1280})`;
  }
  function fitAllMiniPreviews() {
    for (const preview of document.querySelectorAll('#templateCards .template-preview')) {
      fitMiniPreview(preview, preview.querySelector('iframe'));
    }
  }
  function renderPicker() {
    const box = $('templateCards');
    box.replaceChildren();
    const tpl = state.templates['personal-home'];
    if (!tpl) return;
    for (const theme of tpl.themes) {
      const key = draftKey(tpl.id, theme.id);
      const stored = state.drafts[key];
      let draft = null;
      let draftError = '';
      if (stored) {
        const check = MODEL.validateDocument(stored, tpl);
        if (check.ok && stored.themeId === theme.id) draft = stored;
        else draftError = check.ok ? '草稿主题与模板不匹配' : check.errors[0];
      }
      const card = el('article', `template-card theme-card-${theme.id}`);
      card.dataset.theme = theme.id;
      const preview = el('div', 'template-preview');
      preview.dataset.theme = theme.id;
      const iframe = document.createElement('iframe');
      iframe.title = `${theme.label}示例预览`;
      iframe.tabIndex = -1;
      iframe.setAttribute('aria-hidden', 'true');
      const sampleDoc = MODEL.createDocument(tpl, theme.id, { sample: true });
      iframe.srcdoc = RENDER.renderDocumentHtml(sampleDoc, tpl, { mode: 'export', widthPx: 1280 });
      preview.appendChild(iframe);
      card.appendChild(preview);

      const body = el('div', 'template-card-body');
      const top = el('div', 'template-card-top');
      const names = el('div');
      names.appendChild(el('p', 'template-card-kicker', `个人主页模板 · ${theme.labelEn}`));
      names.appendChild(el('h2', 'template-card-title', theme.label));
      top.appendChild(names);
      const sw = el('div', 'theme-swatches');
      for (const color of theme.swatch || []) {
        const dot = el('span', 'theme-swatch');
        dot.style.background = color;
        sw.appendChild(dot);
      }
      top.appendChild(sw);
      body.appendChild(top);
      body.appendChild(el('p', 'template-card-tagline', theme.tagline));
      body.appendChild(el('p', 'template-card-summary', theme.summary));
      let metaText = '尚未创建草稿 · 从空白开始';
      if (draft) metaText = `已有草稿 · 修订 ${draft.revision} · 从上次编辑继续`;
      else if (stored && draftError) metaText = `草稿无法识别：${draftError}`;
      body.appendChild(el('p', 'template-meta', metaText));

      const actions = el('div', 'template-actions');
      const openBtn = el('button', 'btn primary', draft ? '继续编辑' : '开始编辑');
      openBtn.type = 'button';
      openBtn.addEventListener('click', () => openTheme(theme.id, { reset: false }));
      actions.appendChild(openBtn);
      if (stored) {
        const resetBtn = el('button', 'btn ghost', '重置为空白');
        resetBtn.type = 'button';
        resetBtn.addEventListener('click', () => {
          if (confirm(`重置「${theme.label}」为空白页面？当前草稿会被替换。`)) openTheme(theme.id, { reset: true });
        });
        actions.appendChild(resetBtn);
        if (!draft) {
          const rawBtn = el('button', 'btn ghost', '导出原草稿');
          rawBtn.type = 'button';
          rawBtn.addEventListener('click', () => downloadText(`create-${theme.id}-raw.json`, JSON.stringify(stored, null, 2), 'application/json'));
          actions.appendChild(rawBtn);
        }
      }
      body.appendChild(actions);
      card.appendChild(body);
      box.appendChild(card);
    }
    const reading = el('article', 'template-card disabled');
    const rprev = el('div', 'template-preview placeholder-preview');
    rprev.textContent = '阅读页模板 · 下一版接入';
    reading.appendChild(rprev);
    const rbody = el('div', 'template-card-body');
    rbody.appendChild(el('p', 'template-card-kicker', '阅读页模板 · Reading Page'));
    rbody.appendChild(el('h2', 'template-card-title', '阅读页'));
    rbody.appendChild(el('p', 'template-card-summary', '连续阅读的长文页：目录派生、正文列宽与延伸阅读。下一轮接入同一工作台。'));
    const ra = el('div', 'template-actions');
    const rb = el('button', 'btn ghost', '下一版接入');
    rb.type = 'button';
    rb.disabled = true;
    ra.appendChild(rb);
    rbody.appendChild(ra);
    reading.appendChild(rbody);
    box.appendChild(reading);
    requestAnimationFrame(fitAllMiniPreviews);
  }

  function openTheme(themeId, { reset = false } = {}) {
    if (state.locked) return;
    const template = state.templates['personal-home'];
    if (!template) return;
    const theme = MODEL.themeById(template, themeId);
    if (!theme) return;
    const key = draftKey(template.id, themeId);
    const stored = state.drafts[key];
    if (!reset && stored) {
      const check = MODEL.validateDocument(stored, template);
      if (!check.ok || stored.themeId !== themeId) {
        setPickerStatus(`「${theme.label}」的本机草稿无法识别：${check.ok ? '主题不匹配' : check.errors[0]}。可在卡片上导出原草稿或重置为空白。`, 'error');
        return;
      }
    }
    const doc = !reset && stored ? MODEL.clone(stored) : MODEL.createDocument(template, themeId, { sample: false });
    if (!doc.layout || typeof doc.layout !== 'object' || Array.isArray(doc.layout)) doc.layout = {};
    for (const block of doc.blocks || []) {
      const def = template.blocks[block.kind];
      if (def && def.layout && !doc.layout[block.id]) doc.layout[block.id] = MODEL.layoutEntryFor(template, theme, block);
    }
    state.template = template;
    state.doc = doc;
    state.widthPx = (template.defaultConfig.previewWidths && template.defaultConfig.previewWidths.desktop) || 1440;
    state.selectedBlockId = defaultSelection(doc);
    state.past = [];
    state.future = [];
    state.edit = null;
    state.liveDrag = null;
    state.agent = freshAgent();
    state.exportErrors = [];
    state.exportAttempted = false;
    state.pendingScrollBlockId = null;
    state.canvasScrollY = 0;
    state.scrollToTop = true;
    $('pickerView').hidden = true;
    $('editorView').hidden = false;
    $('editorView').classList.remove('library-open');
    updateToolbar();
    renderStructure();
    renderLibrary();
    renderInspector();
    renderCanvas();
    saveDraftNow();
    setEditorStatus(
      reset
        ? `已把「${theme.label}」重置为空白页面`
        : stored
          ? `已恢复「${theme.label}」的本机草稿（修订 ${doc.revision}）`
          : `已创建空白页面 — 从左侧添加元素，或点「填入示例」直接看完成效果`,
      'ok',
    );
  }

  async function backToPicker() {
    flushEditing();
    await saveDraftNow();
    state.template = null;
    state.doc = null;
    state.past = [];
    state.future = [];
    state.selectedBlockId = null;
    state.edit = null;
    state.liveDrag = null;
    state.agent = freshAgent();
    state.exportErrors = [];
    state.exportAttempted = false;
    closePreview();
    $('editorView').hidden = true;
    $('editorView').classList.remove('library-open');
    $('pickerView').hidden = false;
    state.drafts = await readDrafts();
    renderPicker();
  }

  // ---------- toolbar ----------
  function updateToolbar() {
    if (!state.template || !state.doc) return;
    const theme = currentTheme();
    $('editorTitle').textContent = `${state.template.label} · ${theme ? theme.label : state.doc.themeId}`;
    $('docBadge').hidden = false;
    $('docBadge').textContent = `修订 ${state.doc.revision} · ${state.doc.documentId}`;
    for (const btn of document.querySelectorAll('#toolbar [data-width]')) {
      const active = Number(btn.dataset.width) === state.widthPx;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-pressed', active ? 'true' : 'false');
    }
    $('customWidth').value = String(state.widthPx);
    $('undoBtn').disabled = state.past.length === 0;
    $('redoBtn').disabled = state.future.length === 0;
    $('canvasMeta').textContent = `画布 ${state.widthPx}px · ${state.doc.blocks.length} 个区块`;
  }
  function handleToolbarClick(e) {
    const btn = e.target && e.target.closest ? e.target.closest('button') : null;
    if (!btn) return;
    if (btn.dataset.width) {
      setWidth(Number(btn.dataset.width));
      return;
    }
    switch (btn.dataset.action) {
      case 'back': backToPicker(); break;
      case 'library-toggle': $('editorView').classList.toggle('library-open'); break;
      case 'undo': undo(); break;
      case 'redo': redo(); break;
      case 'fill-sample': fillSample(); break;
      case 'reset-blank': resetBlank(); break;
      case 'preview': openPreview(); break;
      case 'export-html': exportHtml(); break;
      case 'export-draft': exportDraft(); break;
      default: break;
    }
  }
  function setWidth(px) {
    const width = Math.max(320, Math.min(1600, Math.round(px)));
    if (width === state.widthPx) return;
    flushEditing();
    state.widthPx = width;
    state.exportErrors = [];
    state.exportAttempted = false;
    invalidateAgent();
    updateToolbar();
    renderInspector();
    renderCanvas();
  }

  // ---------- canvas ----------
  function activeDoc() {
    return state.agent && state.agent.preview ? state.agent.preview.previewDoc : state.doc;
  }
  function renderCanvas() {
    if (!state.doc || !state.template) return;
    const iframe = $('canvasIframe');
    try {
      if (!state.scrollToTop && iframe.contentWindow) state.canvasScrollY = iframe.contentWindow.scrollY || 0;
    } catch {
      state.canvasScrollY = 0;
    }
    iframe.style.width = `${state.widthPx}px`;
    iframe.srcdoc = RENDER.renderDocumentHtml(activeDoc(), state.template, {
      mode: 'edit',
      selectedBlockId: state.selectedBlockId,
      widthPx: state.widthPx,
    });
  }
  function scheduleCanvasRender(delay = 90) {
    clearTimeout(state.renderTimer);
    state.renderTimer = setTimeout(() => {
      state.renderTimer = 0;
      renderCanvas();
    }, delay);
  }
  function fitCanvas() {
    const frame = $('canvasIframe');
    let doc;
    try {
      doc = frame.contentDocument;
    } catch {
      return;
    }
    if (!doc || !doc.documentElement) return;
    const height = Math.max(doc.documentElement.scrollHeight || 0, doc.body ? doc.body.scrollHeight || 0 : 0, 260);
    frame.style.height = `${height}px`;
    const stage = $('canvasStage');
    const avail = Math.max(280, stage.clientWidth - 48);
    const scale = Math.min(1, avail / state.widthPx);
    frame.style.transform = `scale(${scale})`;
    const scaler = $('canvasScaler');
    scaler.style.width = `${Math.round(state.widthPx * scale)}px`;
    scaler.style.height = `${Math.round(height * scale)}px`;
    $('canvasHint').textContent = `预览宽度 ${state.widthPx}px${scale < 1 ? ` · 显示缩放 ${Math.round(scale * 100)}%` : ''} · 点击区块选中，拖动首屏中线调列宽`;
  }
  function attachCanvas() {
    const frame = $('canvasIframe');
    let doc;
    try {
      doc = frame.contentDocument;
    } catch {
      return;
    }
    if (!doc || !doc.body) {
      fitCanvas();
      return;
    }
    doc.addEventListener('click', onCanvasClick, true);
    for (const handle of doc.querySelectorAll('[data-handle]')) {
      handle.addEventListener('pointerdown', onHandleDown);
      handle.addEventListener('keydown', onHandleKey);
    }
    if (state.resizeObserver) state.resizeObserver.disconnect();
    if (typeof ResizeObserver !== 'undefined') {
      state.resizeObserver = new ResizeObserver(() => fitCanvas());
      state.resizeObserver.observe(doc.body);
    }
    fitCanvas();
    if (state.scrollToTop) {
      state.scrollToTop = false;
      try {
        if (frame.contentWindow) frame.contentWindow.scrollTo(0, 0);
      } catch {
        /* ignore */
      }
    } else if (state.pendingScrollBlockId) {
      const target = doc.querySelector(`[data-block-id="${state.pendingScrollBlockId}"]`);
      state.pendingScrollBlockId = null;
      if (target && target.scrollIntoView) target.scrollIntoView({ block: 'center', inline: 'nearest' });
    } else if (state.canvasScrollY > 0 && frame.contentWindow) {
      frame.contentWindow.scrollTo(0, state.canvasScrollY);
    }
    if (doc.fonts && doc.fonts.ready) doc.fonts.ready.then(() => fitCanvas()).catch(() => {});
  }
  function onCanvasClick(e) {
    if (state.locked) return;
    e.preventDefault();
    const target = e.target;
    if (target && target.closest && target.closest('[data-handle]')) return;
    const block = target && target.closest ? target.closest('[data-block-id]') : null;
    if (block && block.dataset.blockId) selectBlock(block.dataset.blockId);
  }
  function closeLibraryIfNarrow() {
    if (window.innerWidth <= 1240) $('editorView').classList.remove('library-open');
  }
  function selectBlock(blockId) {
    if (!state.template || !findBlock(blockId)) return;
    if (blockId === state.selectedBlockId) return;
    closeLibraryIfNarrow();
    flushEditing();
    const hadPreview = Boolean(state.agent && state.agent.preview);
    state.selectedBlockId = blockId;
    state.agent = freshAgent();
    if (hadPreview) {
      renderCanvas();
    } else {
      const doc = $('canvasIframe').contentDocument;
      if (doc) {
        for (const node of doc.querySelectorAll('[data-block-id]')) {
          node.classList.toggle('is-selected', node.dataset.blockId === blockId);
        }
      }
    }
    renderStructure();
    renderInspector();
  }

  // ---------- hero split drag ----------
  const MEDIA_ASPECT_LABELS = { wide: '宽幅 16:7', landscape: '横图 4:3', square: '方形 1:1', portrait: '竖图 4:5' };
  const MEDIA_SPACING_LABELS = { compact: '紧凑', normal: '标准', airy: '舒展' };
  const MEDIA_LAYOUT_LABELS = { aspect: '画幅', spacing: '上下留白' };
  function mediaValueLabel(field, value) {
    if (field === 'aspect') return MEDIA_ASPECT_LABELS[value] || value;
    if (field === 'spacing') return MEDIA_SPACING_LABELS[value] || value;
    return value;
  }
  function layoutReadoutHtml(blockId, ratio) {
    const block = findBlock(blockId);
    if (!block) return '';
    const def = blockDef(block);
    const cfg = def.layout;
    const metrics = MODEL.splitMetrics(ratio, state.widthPx, state.template, block);
    if (metrics.stacked) return `当前 ${state.widthPx}px：单列堆叠（≥${cfg.minWidthPx}px 并列）`;
    return `当前 ${state.widthPx}px：左 ${Math.round(metrics.left)}px / 右 ${Math.round(metrics.right)}px · 可分配 ${Math.round(metrics.W)}px · 比例 ${pct(ratio)}%`;
  }
  function onHandleDown(e) {
    if (state.locked || !state.template) return;
    e.preventDefault();
    e.stopPropagation();
    const handle = e.currentTarget;
    const blockId = handle.dataset.handle;
    const block = findBlock(blockId);
    const grid = handle.closest('.hero-split-grid');
    if (!block || !grid) return;
    const def = blockDef(block);
    const cfg = def.layout;
    const start = MODEL.clone(state.doc);
    const entry = start.layout[blockId];
    state.liveDrag = {
      handle,
      grid,
      blockId,
      cfg,
      start,
      ratio: entry && typeof entry.ratio === 'number' ? entry.ratio : cfg.defaultRatio,
      moved: false,
      pointerId: e.pointerId,
    };
    try {
      handle.setPointerCapture(e.pointerId);
    } catch {
      /* ignore */
    }
    handle.addEventListener('pointermove', onHandleMove);
    handle.addEventListener('pointerup', onHandleUp);
    handle.addEventListener('pointercancel', onHandleCancel);
    handle.ownerDocument.addEventListener('keydown', onDragKeydown, true);
    try {
      handle.focus({ preventScroll: true });
    } catch {
      /* ignore */
    }
  }
  function onHandleMove(e) {
    const drag = state.liveDrag;
    if (!drag) return;
    const rect = drag.grid.getBoundingClientRect();
    const W = drag.grid.clientWidth - drag.cfg.gapPx;
    if (W <= 0) return;
    const minPct = Math.max(drag.cfg.minFirstRatio * 100, (drag.cfg.minFirstWidthPx / W) * 100);
    const maxPct = Math.min(drag.cfg.maxFirstRatio * 100, ((W - drag.cfg.minSecondWidthPx) / W) * 100);
    let p = ((e.clientX - rect.left) / W) * 100;
    p = minPct <= maxPct ? Math.min(maxPct, Math.max(minPct, p)) : pct(drag.cfg.defaultRatio);
    const ratio = Math.round(p * 10) / 1000;
    drag.moved = true;
    drag.ratio = ratio;
    drag.grid.style.setProperty('--split-ratio', String(ratio));
    drag.handle.setAttribute('aria-valuenow', String(ratio));
    const out = $('layoutReadout');
    if (out) out.textContent = layoutReadoutHtml(drag.blockId, ratio);
  }
  function cleanupDrag() {
    const drag = state.liveDrag;
    if (!drag) return null;
    state.liveDrag = null;
    const { handle } = drag;
    handle.removeEventListener('pointermove', onHandleMove);
    handle.removeEventListener('pointerup', onHandleUp);
    handle.removeEventListener('pointercancel', onHandleCancel);
    try {
      handle.ownerDocument.removeEventListener('keydown', onDragKeydown, true);
      if (handle.releasePointerCapture) handle.releasePointerCapture(drag.pointerId);
    } catch {
      /* ignore */
    }
    return drag;
  }
  function onHandleUp(e) {
    const drag = state.liveDrag;
    if (!drag) return;
    e.preventDefault();
    e.stopPropagation();
    cleanupDrag();
    const before = drag.start;
    const entry = before.layout[drag.blockId];
    const oldRatio = entry && typeof entry.ratio === 'number' ? entry.ratio : drag.cfg.defaultRatio;
    if (drag.moved && drag.ratio !== oldRatio) {
      const after = MODEL.clone(before);
      after.layout[drag.blockId] = { ...(after.layout[drag.blockId] || {}), ratio: drag.ratio };
      after.revision = before.revision + 1;
      state.doc = after;
      state.past.push(before);
      if (state.past.length > 60) state.past.shift();
      state.future = [];
      invalidateAgent();
      saveDraftNow();
    }
    updateToolbar();
    renderInspector();
    renderCanvas();
  }
  function onHandleCancel() {
    if (!state.liveDrag) return;
    cleanupDrag();
    renderInspector();
    renderCanvas();
  }
  function onDragKeydown(e) {
    if (e.key !== 'Escape' || !state.liveDrag) return;
    e.preventDefault();
    e.stopPropagation();
    cleanupDrag();
    renderInspector();
    renderCanvas();
  }
  function onHandleKey(e) {
    if (state.locked || !state.template || !state.doc) return;
    if (!['ArrowLeft', 'ArrowRight', 'Home'].includes(e.key)) return;
    const blockId = e.currentTarget.dataset.handle;
    const block = findBlock(blockId);
    if (!block) return;
    e.preventDefault();
    e.stopPropagation();
    const cfg = blockDef(block).layout;
    const entry = state.doc.layout[blockId];
    const current = entry && typeof entry.ratio === 'number' ? entry.ratio : cfg.defaultRatio;
    const next = e.key === 'Home' ? cfg.defaultRatio : MODEL.clampRatio(current + (e.key === 'ArrowRight' ? 0.02 : -0.02), cfg);
    if (next === current) return;
    commitLayoutRatio(blockId, next);
  }
  function commitLayoutRatio(blockId, next) {
    const block = findBlock(blockId);
    if (!block) return;
    const cfg = blockDef(block).layout;
    const clamped = MODEL.clampRatio(next, cfg);
    const entry = state.doc.layout[blockId];
    const current = entry && typeof entry.ratio === 'number' ? entry.ratio : cfg.defaultRatio;
    if (clamped === current) return;
    const before = MODEL.clone(state.doc);
    const after = MODEL.clone(before);
    after.layout[blockId] = { ...(after.layout[blockId] || {}), ratio: clamped };
    after.revision = before.revision + 1;
    state.doc = after;
    state.past.push(before);
    if (state.past.length > 60) state.past.shift();
    state.future = [];
    invalidateAgent();
    saveDraftNow();
    updateToolbar();
    renderInspector();
    renderCanvas();
  }
  function commitGridColumns(blockId, columns) {
    const block = findBlock(blockId);
    if (!block) return;
    const cfg = blockDef(block).layout;
    if (!cfg.desktopColumns.includes(columns)) return;
    const entry = state.doc.layout[blockId];
    if ((entry && entry.columns) === columns) return;
    const before = MODEL.clone(state.doc);
    const after = MODEL.clone(before);
    after.layout[blockId] = { ...(after.layout[blockId] || {}), columns };
    after.revision = before.revision + 1;
    state.doc = after;
    state.past.push(before);
    if (state.past.length > 60) state.past.shift();
    state.future = [];
    invalidateAgent();
    saveDraftNow();
    updateToolbar();
    renderInspector();
    renderCanvas();
  }

  // ---------- sidebar: structure & library ----------
  function libraryTitle(def) {
    const parts = String(def.label || '').split(' · ');
    if (parts[0] === '首屏' && parts[1]) return parts[1];
    return parts[0] || def.label || '';
  }
  function renderStructure() {
    const box = $('structureList');
    box.replaceChildren();
    if (!state.doc) return;
    $('blockCount').textContent = `${state.doc.blocks.length} 块`;
    if (!state.doc.blocks.length) {
      box.appendChild(el('p', 'sidebar-empty', '页面还是空的。'));
      return;
    }
    state.doc.blocks.forEach((block, index) => {
      const def = blockDef(block);
      if (!def) return;
      const item = el('div', `structure-item${block.id === state.selectedBlockId ? ' is-active' : ''}`);
      const main = el('button', 'structure-main');
      main.type = 'button';
      main.dataset.selectBlock = block.id;
      main.appendChild(el('span', 'structure-idx', String(index + 1).padStart(2, '0')));
      main.appendChild(el('span', 'structure-name', def.label));
      item.appendChild(main);
      const acts = el('div', 'structure-actions');
      for (const [action, iconName, label, disabled] of [
        ['up', 'up', '上移', index === 0],
        ['down', 'down', '下移', index === state.doc.blocks.length - 1],
        ['remove', 'trash', '删除', false],
      ]) {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'mini-btn';
        b.dataset.blockAction = action;
        b.dataset.blockId = block.id;
        b.title = `${label}${def.label}`;
        b.setAttribute('aria-label', `${label}：${def.label}`);
        b.disabled = disabled;
        b.innerHTML = iconSvg(iconName);
        acts.appendChild(b);
      }
      item.appendChild(acts);
      box.appendChild(item);
    });
  }
  function renderLibrary() {
    const box = $('libraryList');
    box.replaceChildren();
    if (!state.template) return;
    const groups = state.template.defaultConfig.blockGroups || [{ id: 'content', label: '内容' }];
    for (const group of groups) {
      const defs = Object.values(state.template.blocks).filter(def => def.group === group.id);
      if (!defs.length) continue;
      const wrap = el('div', 'library-group');
      wrap.appendChild(el('p', 'library-group-title', group.label));
      const grid = el('div', 'library-items');
      for (const def of defs) {
        const btn = el('button', 'library-item');
        btn.type = 'button';
        btn.dataset.addKind = def.kind;
        btn.title = `添加 ${def.label}`;
        const ico = el('span', 'library-icon');
        ico.innerHTML = iconSvg(def.kind);
        btn.appendChild(ico);
        btn.appendChild(el('span', 'library-item-name', libraryTitle(def)));
        btn.appendChild(el('span', 'library-item-sub', def.labelEn || def.kind));
        grid.appendChild(btn);
      }
      wrap.appendChild(grid);
      box.appendChild(wrap);
    }
  }
  function addBlock(kind) {
    if (state.locked || !state.template || !state.doc) return;
    const def = state.template.blocks[kind];
    if (!def) return;
    flushEditing();
    if (state.doc.blocks.length >= 24) {
      setEditorStatus('一页最多 24 个区块；可以先删除不用的区块。', 'error');
      return;
    }
    if (def.heading === 1 && state.doc.blocks.some(block => blockDef(block) && blockDef(block).heading === 1)) {
      setEditorStatus('页面已有主标题区块；一个页面只保留一个首屏。可以先删除现有首屏，再换成另一种封面。', 'error');
      return;
    }
    const before = MODEL.clone(state.doc);
    const after = MODEL.clone(before);
    const theme = currentTheme();
    const block = MODEL.instantiateBlock(state.template, theme, kind);
    let insertAt = after.blocks.length;
    const selIndex = after.blocks.findIndex(b => b.id === state.selectedBlockId);
    if (selIndex >= 0) insertAt = selIndex + 1;
    const last = after.blocks[after.blocks.length - 1];
    if (insertAt === after.blocks.length && last && last.kind === 'footer' && kind !== 'footer') {
      insertAt = after.blocks.length - 1;
    }
    after.blocks.splice(insertAt, 0, block);
    const entry = MODEL.layoutEntryFor(state.template, theme, block);
    if (entry) after.layout[block.id] = entry;
    after.revision = before.revision + 1;
    state.doc = after;
    state.selectedBlockId = block.id;
    state.past.push(before);
    if (state.past.length > 60) state.past.shift();
    state.future = [];
    state.agent = freshAgent();
    state.exportErrors = [];
    state.exportAttempted = false;
    state.pendingScrollBlockId = block.id;
    saveDraftNow();
    updateToolbar();
    renderStructure();
    renderInspector();
    renderCanvas();
    const where = insertAt > 0 ? `「${blockDef(after.blocks[insertAt - 1]).label}」之后` : '页面开头';
    closeLibraryIfNarrow();
    setEditorStatus(`已添加「${def.label}」到${where}，在右侧填写内容。`, 'ok');
  }
  function handleBlockAction(action, blockId) {
    const index = state.doc.blocks.findIndex(block => block.id === blockId);
    if (index < 0) return;
    if (action === 'up' || action === 'down') {
      const next = index + (action === 'up' ? -1 : 1);
      if (next < 0 || next >= state.doc.blocks.length) return;
      const before = MODEL.clone(state.doc);
      const after = MODEL.clone(before);
      const [moved] = after.blocks.splice(index, 1);
      after.blocks.splice(next, 0, moved);
      after.revision = before.revision + 1;
      state.doc = after;
      state.past.push(before);
      if (state.past.length > 60) state.past.shift();
      state.future = [];
      invalidateAgent();
      state.pendingScrollBlockId = blockId;
      saveDraftNow();
      updateToolbar();
      renderStructure();
      renderInspector();
      renderCanvas();
      return;
    }
    if (action === 'remove') {
      const removed = state.doc.blocks[index];
      const def = blockDef(removed);
      const before = MODEL.clone(state.doc);
      const after = MODEL.clone(before);
      after.blocks.splice(index, 1);
      delete after.layout[blockId];
      let cleared = 0;
      const target = `#${blockId}`;
      for (const block of after.blocks) {
        const bdef = blockDef(block);
        for (const [name, fdef] of Object.entries(bdef.fields)) {
          if (fdef.type === 'href' && block.fields[name] === target) {
            block.fields[name] = null;
            cleared += 1;
          } else if (fdef.type === 'list' && Array.isArray(block.fields[name])) {
            for (const item of block.fields[name]) {
              for (const [key, idef] of Object.entries(fdef.itemFields || {})) {
                if (idef.type === 'href' && item[key] === target) {
                  item[key] = null;
                  cleared += 1;
                }
              }
            }
          }
        }
      }
      after.revision = before.revision + 1;
      state.doc = after;
      state.past.push(before);
      if (state.past.length > 60) state.past.shift();
      state.future = [];
      if (state.selectedBlockId === blockId) {
        const neighbor = after.blocks[index] || after.blocks[index - 1] || after.blocks[0];
        state.selectedBlockId = neighbor ? neighbor.id : null;
      }
      state.agent = freshAgent();
      state.exportErrors = [];
      state.exportAttempted = false;
      saveDraftNow();
      updateToolbar();
      renderStructure();
      renderInspector();
      renderCanvas();
      setEditorStatus(`已删除「${def.label}」${cleared ? `，并清除了 ${cleared} 条指向它的链接` : ''}（可撤销）`, 'ok');
    }
  }

  // ---------- inspector ----------
  function errorNode() {
    const p = el('p', 'field-error');
    p.hidden = true;
    return p;
  }
  function setFieldError(target, message) {
    const wrap = target.closest('.field, .sub-field');
    if (!wrap) return;
    const node = wrap.querySelector('.field-error');
    target.classList.toggle('is-invalid', Boolean(message));
    if (node) {
      node.hidden = !message;
      node.textContent = message || '';
    }
  }
  function controlFor(meta, value, def, name) {
    let control;
    if (def.type === 'asset') {
      control = document.createElement('select');
      const options = Array.isArray(currentTheme().assets) ? currentTheme().assets : [];
      for (const key of options) {
        const opt = document.createElement('option');
        opt.value = key;
        opt.textContent = ART.label(key);
        if (key === value) opt.selected = true;
        control.appendChild(opt);
      }
    } else if (def.type === 'text' && (def.multiline || (def.maxLength && def.maxLength >= 240))) {
      control = document.createElement('textarea');
      control.rows = def.maxLength && def.maxLength >= 400 ? 4 : 3;
    } else {
      control = document.createElement('input');
      control.type = 'text';
    }
    control.dataset.edit = meta.kind;
    control.dataset.block = meta.blockId;
    control.dataset.name = meta.name;
    if (meta.index != null) control.dataset.index = String(meta.index);
    if (meta.key) control.dataset.key = meta.key;
    if (def.type === 'href') {
      control.dataset.kind = 'href';
      control.placeholder = '#本页区块、https://… 或 邮箱';
      control.spellcheck = false;
      control.autocomplete = 'off';
    } else if (def.type === 'text') {
      control.dataset.kind = 'text';
      if (def.maxLength) control.maxLength = def.maxLength;
      control.placeholder = `${def.label || name}${def.required ? '（必填）' : '（可选）'}`;
    } else if (def.type === 'asset') {
      control.dataset.kind = 'asset';
    }
    if (def.type !== 'asset') control.value = value == null ? '' : String(value);
    return control;
  }
  function appendHrefPicker(wrap, meta, value) {
    const pick = document.createElement('select');
    pick.className = 'anchor-pick';
    pick.dataset.anchorPick = '';
    pick.dataset.anchorKind = meta.kind;
    pick.dataset.block = meta.blockId;
    pick.dataset.name = meta.name;
    if (meta.index != null) pick.dataset.index = String(meta.index);
    if (meta.key) pick.dataset.key = meta.key;
    const first = document.createElement('option');
    first.value = '';
    first.textContent = '跳到本页区块…';
    pick.appendChild(first);
    const currentValue = typeof value === 'string' ? value.trim() : '';
    for (const block of state.doc.blocks) {
      if (block.id === meta.blockId) continue;
      const def = blockDef(block);
      if (!def) continue;
      const opt = document.createElement('option');
      opt.value = `#${block.id}`;
      opt.textContent = `${def.label}（#${block.id}）`;
      if (currentValue === `#${block.id}`) opt.selected = true;
      pick.appendChild(opt);
    }
    pick.setAttribute('aria-label', '选择本页区块作为链接目标');
    wrap.appendChild(pick);
  }
  function renderField(block, def, name, fdef, value) {
    const wrap = el('div', 'field');
    if (state.exportAttempted && fdef.required && fdef.type === 'text' && isBlank(value)) wrap.classList.add('is-missing');
    const label = el('label', '', `${fdef.label || name}${fdef.required ? ' *' : fdef.type === 'href' && fdef.nullable === false ? ' *' : ''}`);
    if (fdef.type === 'list') {
      wrap.appendChild(label);
      const list = Array.isArray(value) ? value : [];
      if (!list.length) wrap.appendChild(el('p', 'field-hint', '还没有条目，点下方按钮添加。'));
      list.forEach((item, index) => {
        const itemBox = el('div', 'field-item');
        itemBox.dataset.itemBox = name;
        const head = el('div', 'item-head');
        head.appendChild(el('span', 'item-index', `${fdef.label || '条目'} ${index + 1}`));
        const btns = el('div', 'item-btns');
        for (const [action, iconName, labelText, disabled] of [
          ['up', 'up', '上移', index === 0],
          ['down', 'down', '下移', index === list.length - 1],
          ['remove', 'trash', '删除', false],
        ]) {
          const b = document.createElement('button');
          b.type = 'button';
          b.className = `mini-btn${action === 'remove' ? ' danger' : ''}`;
          b.dataset.itemAction = action;
          b.dataset.block = block.id;
          b.dataset.name = name;
          b.dataset.index = String(index);
          b.title = `${labelText}${fdef.label || '条目'}`;
          b.setAttribute('aria-label', `${labelText}：${fdef.label || '条目'} ${index + 1}`);
          b.disabled = disabled;
          b.innerHTML = iconSvg(iconName);
          btns.appendChild(b);
        }
        head.appendChild(btns);
        itemBox.appendChild(head);
        for (const [key, subDef] of Object.entries(fdef.itemFields || {})) {
          if (subDef.type === 'id') continue;
          const sub = el('div', 'sub-field');
          if (state.exportAttempted && subDef.required && subDef.type === 'text' && isBlank(item[key])) sub.classList.add('is-missing');
          sub.appendChild(el('label', '', `${subDef.label || key}${subDef.required ? ' *' : ''}`));
          const meta = { kind: 'item', blockId: block.id, name, index, key };
          const control = controlFor(meta, item[key], subDef, key);
          sub.appendChild(control);
          if (subDef.type === 'href') appendHrefPicker(sub, meta, item[key]);
          sub.appendChild(errorNode());
          itemBox.appendChild(sub);
        }
        wrap.appendChild(itemBox);
      });
      const add = el('button', 'btn small', `+ 添加${fdef.label || '条目'}`);
      add.type = 'button';
      add.dataset.itemAction = 'add';
      add.dataset.block = block.id;
      add.dataset.name = name;
      add.disabled = Boolean(fdef.maxItems && list.length >= fdef.maxItems);
      wrap.appendChild(add);
      return wrap;
    }
    wrap.appendChild(label);
    const meta = { kind: 'field', blockId: block.id, name, index: null, key: null };
    const control = controlFor(meta, value, fdef, name);
    wrap.appendChild(control);
    if (fdef.type === 'href') appendHrefPicker(wrap, meta, value);
    wrap.appendChild(errorNode());
    if (fdef.type === 'href') {
      wrap.appendChild(el('p', 'field-hint', '可以直接填邮箱地址（自动生成 mailto 链接），也可以填 https:// 地址或本页区块。'));
    }
    return wrap;
  }
  function renderSplitLayoutPanel(block, def) {
    const cfg = def.layout;
    const entry = state.doc.layout[block.id];
    const ratio = entry && typeof entry.ratio === 'number' ? entry.ratio : cfg.defaultRatio;
    const metrics = MODEL.splitMetrics(ratio, state.widthPx, state.template, block);
    const section = el('section', 'insp-section');
    section.appendChild(el('h3', '', '布局'));
    const panel = el('div', 'layout-panel');
    panel.appendChild(el('h4', 'layout-title', '首屏两列比例'));
    const readout = el('p', 'layout-readout');
    readout.id = 'layoutReadout';
    readout.textContent = layoutReadoutHtml(block.id, ratio);
    panel.appendChild(readout);
    let bounds = `可调 ${pct(cfg.minFirstRatio)}%–${pct(cfg.maxFirstRatio)}%；左列 ≥${cfg.minFirstWidthPx}px，右列 ≥${cfg.minSecondWidthPx}px`;
    if (!metrics.stacked) bounds += `；当前宽度实际可拖到 ${metrics.minPct.toFixed(1)}%–${metrics.maxPct.toFixed(1)}%`;
    panel.appendChild(el('p', 'layout-bounds', bounds));
    const btns = el('div', 'row-btns');
    const dec = el('button', 'btn small', '−2%');
    dec.type = 'button';
    dec.dataset.layoutAction = 'ratio-dec';
    dec.dataset.blockId = block.id;
    dec.disabled = ratio <= cfg.minFirstRatio + 0.001;
    const inc = el('button', 'btn small', '+2%');
    inc.type = 'button';
    inc.dataset.layoutAction = 'ratio-inc';
    inc.dataset.blockId = block.id;
    inc.disabled = ratio >= cfg.maxFirstRatio - 0.001;
    const reset = el('button', 'btn small', `重置 ${Math.round(cfg.defaultRatio * 100)}%`);
    reset.type = 'button';
    reset.dataset.layoutAction = 'ratio-reset';
    reset.dataset.blockId = block.id;
    btns.append(dec, inc, reset);
    panel.appendChild(btns);
    panel.appendChild(el('p', 'field-hint', '也可以在画布里拖动分隔线；聚焦分隔线后用方向键每次调 2%，Home 重置，Esc 取消拖动。'));
    section.appendChild(panel);
    return section;
  }
  function renderMediaLayoutPanel(block, def) {
    const cfg = def.layout;
    const entry = state.doc.layout[block.id] || {};
    const aspect = cfg.aspects.includes(entry.aspect) ? entry.aspect : cfg.defaultAspect;
    const spacing = cfg.spacings.includes(entry.spacing) ? entry.spacing : cfg.defaultSpacing;
    const section = el('section', 'insp-section');
    section.appendChild(el('h3', '', '布局'));
    const panel = el('div', 'layout-panel');
    panel.appendChild(el('h4', 'layout-title', '画幅'));
    const aspectRow = el('div', 'row-btns');
    for (const value of cfg.aspects) {
      const b = el('button', `btn small${aspect === value ? ' active' : ''}`, MEDIA_ASPECT_LABELS[value] || value);
      b.type = 'button';
      b.dataset.layoutAction = 'media-aspect';
      b.dataset.value = value;
      b.dataset.blockId = block.id;
      b.setAttribute('aria-pressed', aspect === value ? 'true' : 'false');
      aspectRow.appendChild(b);
    }
    panel.appendChild(aspectRow);
    panel.appendChild(el('h4', 'layout-title', '上下留白'));
    const spacingRow = el('div', 'row-btns');
    for (const value of cfg.spacings) {
      const b = el('button', `btn small${spacing === value ? ' active' : ''}`, MEDIA_SPACING_LABELS[value] || value);
      b.type = 'button';
      b.dataset.layoutAction = 'media-spacing';
      b.dataset.value = value;
      b.dataset.blockId = block.id;
      b.setAttribute('aria-pressed', spacing === value ? 'true' : 'false');
      spacingRow.appendChild(b);
    }
    panel.appendChild(spacingRow);
    panel.appendChild(el('p', 'field-hint', '画幅改变图片的宽高比；上下留白只调整这一块与前后区块的距离。'));
    section.appendChild(panel);
    return section;
  }
  function commitMediaLayout(blockId, field, value) {
    const block = findBlock(blockId);
    if (!block) return;
    const cfg = blockDef(block).layout;
    if (!cfg || cfg.type !== 'media') return;
    const allowed = field === 'aspect' ? cfg.aspects : field === 'spacing' ? cfg.spacings : null;
    if (!allowed || !allowed.includes(value)) return;
    const entry = state.doc.layout[blockId] || { aspect: cfg.defaultAspect, spacing: cfg.defaultSpacing };
    if (entry[field] === value) return;
    const before = MODEL.clone(state.doc);
    const after = MODEL.clone(before);
    after.layout[blockId] = { ...entry, [field]: value };
    after.revision = before.revision + 1;
    state.doc = after;
    state.past.push(before);
    if (state.past.length > 60) state.past.shift();
    state.future = [];
    invalidateAgent();
    saveDraftNow();
    updateToolbar();
    renderInspector();
    renderCanvas();
  }
  function renderGridLayoutPanel(block, def) {
    const cfg = def.layout;
    const entry = state.doc.layout[block.id];
    const cols = entry && entry.columns ? entry.columns : cfg.defaultColumns;
    const section = el('section', 'insp-section');
    section.appendChild(el('h3', '', '布局'));
    const panel = el('div', 'layout-panel');
    panel.appendChild(el('h4', 'layout-title', '桌面列数（≥1024px）'));
    const btns = el('div', 'row-btns');
    for (const n of cfg.desktopColumns) {
      const b = el('button', `btn small${cols === n ? ' active' : ''}`, `${n} 列`);
      b.type = 'button';
      b.dataset.layoutAction = 'columns';
      b.dataset.columns = String(n);
      b.dataset.blockId = block.id;
      b.setAttribute('aria-pressed', cols === n ? 'true' : 'false');
      btns.appendChild(b);
    }
    panel.appendChild(btns);
    panel.appendChild(el('p', 'field-hint', '手机 1 列、平板（768–1023px）2 列由模板固定；桌面列数在这里切换，卡片会就地重排。'));
    section.appendChild(panel);
    return section;
  }

  // ---------- agent suggestion (create-request/2 -> create-answer/2) ----------
  function agentFieldsFor(block) {
    const def = blockDef(block);
    return Object.entries(def.fields)
      .filter(([, fdef]) => fdef.type === 'text' && fdef.agentEditable === true)
      .map(([name]) => name);
  }
  function agentLayoutFieldsFor(block) {
    const def = blockDef(block);
    return def && def.layout && def.layout.type === 'media' ? ['aspect', 'spacing'] : [];
  }
  function layoutSummaryText(layout) {
    if (!layout) return 'layout: null';
    if (layout.type === 'split') return `两列分栏 · ${layout.columns} 列`;
    if (layout.type === 'media') {
      return `图片画幅 ${mediaValueLabel('aspect', layout.aspect)} · 上下留白 ${mediaValueLabel('spacing', layout.spacing)}`;
    }
    return `作品网格 · ${layout.columns} 列`;
  }
  async function copyText(text) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      try {
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.style.cssText = 'position:fixed;left:-9999px;top:0;';
        document.body.appendChild(ta);
        ta.select();
        const ok = document.execCommand('copy');
        ta.remove();
        return ok;
      } catch {
        return false;
      }
    }
  }
  function agentCurrentContext() {
    const block = selectedBlock();
    return {
      templateId: state.doc.templateId,
      templateVersion: state.doc.templateVersion,
      documentId: state.doc.documentId,
      blockId: block ? block.id : null,
      blockKind: block ? block.kind : null,
      revision: state.doc.revision,
    };
  }
  function buildAgentRequest(blockId) {
    const template = state.template;
    const block = findBlock(blockId);
    const fields = agentFieldsFor(block);
    const layout = MODEL.layoutForBlock(template, state.doc, block, state.widthPx);
    const request = {
      schemaVersion: 'create-request/2',
      id: MODEL.newId('create'),
      documentId: state.doc.documentId,
      templateId: template.id,
      templateVersion: template.version,
      themeId: state.doc.themeId,
      blockId,
      blockKind: block.kind,
      baseRevision: state.doc.revision,
      widthPx: state.widthPx,
      layout: layout
        ? layout.type === 'media'
          ? { type: 'media', aspect: layout.aspect, spacing: layout.spacing }
          : { type: layout.type, columns: layout.columns }
        : null,
      question: state.agent.question.trim(),
      fields,
    };
    if (state.agent.share) {
      const currentText = {};
      for (const name of fields) {
        if (state.agent.shareFields[name]) currentText[name] = block.fields[name];
      }
      if (Object.keys(currentText).length) request.currentText = currentText;
    }
    return request;
  }
  function buildAgentAnswerArea(block) {
    const wrap = el('div', 'agent-answer');
    const editFields = agentFieldsFor(block);
    const layoutFields = agentLayoutFieldsFor(block);
    if (!editFields.length && !layoutFields.length) {
      wrap.appendChild(el('p', 'field-hint', '此区块没有可由 Agent 改写的字段；请直接在上方编辑，或换一个有可改内容的区块。'));
      return wrap;
    }
    const def = blockDef(block);
    const layout = MODEL.layoutForBlock(state.template, state.doc, block, state.widthPx);
    const layoutText = layoutSummaryText(layout);
    wrap.appendChild(
      el('p', 'field-hint', `请求会带上：画布 ${state.widthPx}px · ${layoutText} · 修订 ${state.doc.revision}。页面浏览数据、相邻区块、图片和词条库不会进入请求。`),
    );
    const ta = document.createElement('textarea');
    ta.rows = 4;
    ta.placeholder = '粘贴 create-answer/2 JSON';
    ta.dataset.agentPaste = '';
    ta.value = state.agent.paste || '';
    ta.addEventListener('input', () => {
      state.agent.paste = ta.value;
    });
    wrap.appendChild(ta);
    const row = el('div', 'row-btns');
    const checkBtn = el('button', 'btn small primary', '校验并预览');
    checkBtn.type = 'button';
    checkBtn.dataset.agentAction = 'check-answer';
    row.appendChild(checkBtn);
    wrap.appendChild(row);
    if (state.agent.preview) {
      const card = el('div', 'agent-preview');
      const hasChanges = state.agent.preview.changes.length > 0;
      card.appendChild(el('div', 'agent-preview-title', hasChanges ? '待应用的 Agent 建议' : 'Agent 建议'));
      card.appendChild(el('p', 'sub', state.agent.preview.summary));
      if (!hasChanges) card.appendChild(el('p', 'agent-empty', '仅有建议，无可应用的改动'));
      for (const change of state.agent.preview.changes) {
        const isLayout = change.op === 'setLayout';
        const label = isLayout
          ? MEDIA_LAYOUT_LABELS[change.field] || change.field
          : (def.fields[change.field] || {}).label || change.field;
        const shown = value => (isLayout ? mediaValueLabel(change.field, value) : value || '（空）');
        const box = el('div', 'agent-change');
        box.appendChild(el('div', 'agent-change-field', label));
        box.appendChild(el('div', 'agent-change-old', `原：${shown(change.oldValue)}`));
        box.appendChild(el('div', 'agent-change-new', `新：${shown(change.newValue)}`));
        card.appendChild(box);
      }
      if (state.agent.preview.affected.length) {
        card.appendChild(el('p', 'field-hint', `应用后可能随内容长度重排的后续区块：${state.agent.preview.affected.join('、')}`));
      }
      card.appendChild(el('p', 'field-hint', '画布正在预览待应用效果；直接导出仍使用已提交版本。'));
      const act = el('div', 'row-btns');
      const apply = el('button', 'btn small primary', '应用');
      apply.type = 'button';
      apply.dataset.agentAction = 'apply-answer';
      apply.disabled = state.agent.preview.changes.length === 0;
      const ignore = el('button', 'btn small', '忽略');
      ignore.type = 'button';
      ignore.dataset.agentAction = 'ignore-answer';
      act.append(apply, ignore);
      card.appendChild(act);
      wrap.appendChild(card);
    }
    return wrap;
  }
  function refreshAgentSlots() {
    const block = selectedBlock();
    if (!block) return;
    const pre = $('inspector').querySelector('[data-agent-slot="request-preview"]');
    if (pre) pre.textContent = state.agent.pendingRequestJson || '（尚未生成请求：填写问题后点「生成并复制请求」）';
    const status = $('inspector').querySelector('[data-agent-slot="agent-status"]');
    if (status) {
      const message = state.agent.error || state.agent.status || '';
      status.textContent = message;
      status.className = state.agent.error ? 'field-error' : 'field-hint';
      status.hidden = !message;
    }
    const host = $('inspector').querySelector('[data-agent-answer]');
    if (host) host.replaceChildren(buildAgentAnswerArea(block));
  }
  function renderAgentSection(block) {
    const def = blockDef(block);
    const section = el('section', 'insp-section');
    section.dataset.agentSection = '';
    section.appendChild(el('h3', '', '请 Agent 建议'));
    const editFields = agentFieldsFor(block);
    const layoutFields = agentLayoutFieldsFor(block);
    if (!editFields.length && !layoutFields.length) {
      section.appendChild(el('p', 'field-hint', '此区块没有可由 Agent 改写的字段；请直接在上方编辑，或换一个有可改内容的区块。'));
      return section;
    }
    const scopeLabels = [
      ...editFields.map(name => def.fields[name].label || name),
      ...layoutFields.map(field => MEDIA_LAYOUT_LABELS[field] || field),
    ];
    const scope = el('div', 'agent-scope');
    scope.dataset.agentScope = '';
    scope.appendChild(el('div', 'agent-scope-title', `这个区块的 Agent 可改项：${scopeLabels.join('、')}`));
    scope.appendChild(el('p', 'field-hint', '只改上述字段；图片素材、列表条目等请在右侧面板或画布里调整。'));
    section.appendChild(scope);
    section.appendChild(el('p', 'field-hint', '手动复制请求 → 粘贴答案 JSON。'));
    const qWrap = el('div', 'sub-field');
    qWrap.appendChild(el('label', '', '问题 *'));
    const qInput = document.createElement('textarea');
    qInput.rows = 2;
    qInput.maxLength = 2000;
    qInput.placeholder = def.hint || '你希望 Agent 帮忙看什么？';
    qInput.dataset.agentField = 'question';
    qInput.value = state.agent.question || '';
    qInput.addEventListener('input', () => {
      state.agent.question = qInput.value;
      state.agent.pendingRequest = null;
      state.agent.pendingRequestJson = '';
      state.agent.preview = null;
      state.agent.error = '';
      state.agent.status = '';
      refreshAgentSlots();
    });
    qWrap.appendChild(qInput);
    section.appendChild(qWrap);

    const shareLabel = el('label', 'check');
    const shareBox = document.createElement('input');
    shareBox.type = 'checkbox';
    shareBox.dataset.agentShare = '';
    shareBox.checked = Boolean(state.agent.share);
    shareBox.addEventListener('change', () => {
      state.agent.share = shareBox.checked;
      state.agent.pendingRequest = null;
      state.agent.pendingRequestJson = '';
      state.agent.preview = null;
      state.agent.error = '';
      state.agent.status = '';
      renderInspector();
    });
    shareLabel.append(shareBox, document.createTextNode(' 附上此区块已填内容（逐项勾选）'));
    section.appendChild(shareLabel);

    if (state.agent.share) {
      for (const name of editFields) {
        const fdef = def.fields[name];
        const row = el('label', 'check');
        const box = document.createElement('input');
        box.type = 'checkbox';
        box.dataset.agentShareField = name;
        box.checked = Boolean(state.agent.shareFields[name]);
        box.addEventListener('change', () => {
          state.agent.shareFields[name] = box.checked;
          state.agent.pendingRequest = null;
          state.agent.pendingRequestJson = '';
          state.agent.preview = null;
          state.agent.error = '';
          state.agent.status = '';
          refreshAgentSlots();
        });
        const value = String(block.fields[name] || '');
        const shown = value.length > 42 ? `${value.slice(0, 42)}…` : value || '（空）';
        row.append(box, document.createTextNode(` ${fdef.label || name}：${shown}`));
        section.appendChild(row);
      }
    }

    const makeRow = el('div', 'row-btns');
    const makeBtn = el('button', 'btn small primary', '生成并复制请求 JSON');
    makeBtn.type = 'button';
    makeBtn.dataset.agentAction = 'make-request';
    makeRow.appendChild(makeBtn);
    section.appendChild(makeRow);

    const status = el('p', 'field-hint');
    status.dataset.agentSlot = 'agent-status';
    status.hidden = true;
    section.appendChild(status);

    const details = document.createElement('details');
    details.appendChild(el('summary', '', '查看当前请求 JSON'));
    const pre = el('pre', 'request-preview');
    pre.dataset.agentSlot = 'request-preview';
    pre.textContent = state.agent.pendingRequestJson || '（尚未生成请求：填写问题后点「生成并复制请求」）';
    details.appendChild(pre);
    section.appendChild(details);

    const answerHost = el('div');
    answerHost.dataset.agentAnswer = '';
    answerHost.appendChild(buildAgentAnswerArea(block));
    section.appendChild(answerHost);
    return section;
  }
  async function makeAgentRequest() {
    flushEditing();
    const block = selectedBlock();
    if (!block) return;
    if (!state.agent.question.trim()) {
      state.agent.error = '请先填写问题。';
      refreshAgentSlots();
      return;
    }
    const request = buildAgentRequest(block.id);
    const check = state.validator.validateCreateRequest(request, state.template);
    if (!check.ok) {
      state.agent.error = `${check.path}：${check.message}`;
      state.agent.pendingRequest = null;
      state.agent.pendingRequestJson = '';
      refreshAgentSlots();
      return;
    }
    const json = JSON.stringify(request, null, 2);
    state.agent.pendingRequest = request;
    state.agent.pendingRequestJson = json;
    state.agent.paste = '';
    state.agent.preview = null;
    state.agent.error = '';
    const copied = await copyText(json);
    state.agent.status = copied ? '已生成并复制请求 JSON；把答复 JSON 粘贴到下方。' : '已生成请求 JSON（复制失败，请手动从下方复制）。';
    refreshAgentSlots();
  }
  function checkAgentAnswer() {
    flushEditing();
    const block = selectedBlock();
    if (!block) return;
    if (!state.agent.pendingRequest) {
      state.agent.error = '请先生成并复制请求，再粘贴答复。';
      refreshAgentSlots();
      return;
    }
    let answer;
    try {
      answer = JSON.parse(state.agent.paste);
    } catch (err) {
      state.agent.error = `不是合法 JSON：${err && err.message ? err.message : err}`;
      state.agent.preview = null;
      refreshAgentSlots();
      return;
    }
    const result = state.validator.validateCreateAnswer(answer, {
      template: state.template,
      request: state.agent.pendingRequest,
      current: agentCurrentContext(),
    });
    if (!result.ok) {
      state.agent.error = `${result.path}：${result.message}`;
      state.agent.preview = null;
      refreshAgentSlots();
      return;
    }
    const previewDoc = MODEL.clone(state.doc);
    const target = previewDoc.blocks.find(b => b.id === block.id);
    if (!target) {
      state.agent.error = '选中的区块已不存在。';
      state.agent.preview = null;
      refreshAgentSlots();
      return;
    }
    const changes = [];
    const layoutCfg = blockDef(block).layout;
    for (const op of answer.ops) {
      if (op.op === 'setLayout') {
        const currentEntry = previewDoc.layout[block.id] || (layoutCfg && layoutCfg.type === 'media'
          ? { aspect: layoutCfg.defaultAspect, spacing: layoutCfg.defaultSpacing }
          : {});
        const oldValue = currentEntry[op.field];
        previewDoc.layout[block.id] = { ...currentEntry, [op.field]: op.value };
        changes.push({ op: op.op, field: op.field, oldValue, newValue: op.value });
      } else {
        const oldValue = target.fields[op.field];
        target.fields[op.field] = op.value;
        changes.push({ op: op.op, field: op.field, oldValue, newValue: op.value });
      }
    }
    const index = state.doc.blocks.findIndex(b => b.id === block.id);
    const affected = state.doc.blocks.slice(index + 1).map(b => blockDef(b).label);
    state.agent.preview = { answer, changes, affected, previewDoc, summary: answer.summary };
    state.agent.error = '';
    state.agent.status = '';
    refreshAgentSlots();
    renderCanvas();
  }
  function applyAgentAnswer() {
    flushEditing();
    const block = selectedBlock();
    if (!block || !state.agent.preview) return;
    const result = state.validator.validateCreateAnswer(state.agent.preview.answer, {
      template: state.template,
      request: state.agent.pendingRequest,
      current: agentCurrentContext(),
    });
    if (!result.ok) {
      state.agent.error = `应用前校验失败：${result.path}：${result.message}`;
      state.agent.preview = null;
      refreshAgentSlots();
      renderCanvas();
      return;
    }
    const ops = state.agent.preview.answer.ops;
    if (!ops.length) {
      state.agent.error = '这份答复没有可应用的字段改动。';
      refreshAgentSlots();
      return;
    }
    const before = MODEL.clone(state.doc);
    const after = MODEL.clone(state.doc);
    const target = after.blocks.find(b => b.id === block.id);
    for (const op of ops) {
      if (op.op === 'setLayout') after.layout[block.id] = { ...(after.layout[block.id] || {}), [op.field]: op.value };
      else target.fields[op.field] = op.value;
    }
    after.revision = before.revision + 1;
    state.doc = after;
    state.past.push(before);
    if (state.past.length > 60) state.past.shift();
    state.future = [];
    state.agent = freshAgent();
    state.exportErrors = [];
    state.exportAttempted = false;
    saveDraftNow();
    updateToolbar();
    setEditorStatus('已应用 Agent 建议（可一次撤销还原）', 'ok');
    renderInspector();
    renderCanvas();
  }
  function ignoreAgentAnswer() {
    state.agent.preview = null;
    state.agent.paste = '';
    state.agent.error = '';
    state.agent.status = '已忽略建议；可以继续粘贴答复或重新生成请求。';
    refreshAgentSlots();
    renderCanvas();
  }
  function handleAgentAction(action) {
    if (action === 'make-request') makeAgentRequest();
    else if (action === 'check-answer') checkAgentAnswer();
    else if (action === 'apply-answer') applyAgentAnswer();
    else if (action === 'ignore-answer') ignoreAgentAnswer();
  }
  function invalidateAgent() {
    const prev = state.agent;
    const hadSomething = Boolean(prev.pendingRequest || prev.preview || prev.error || prev.status || prev.paste);
    const next = freshAgent(prev.question);
    next.share = prev.share;
    next.shareFields = prev.shareFields;
    state.agent = next;
    if (hadSomething && $('inspector').querySelector('[data-agent-section]')) refreshAgentSlots();
    return hadSomething;
  }

  function refreshErrorSummary() {
    const box = $('inspector').querySelector('[data-error-slot]');
    if (!box) return;
    const errors = state.exportErrors || [];
    box.hidden = errors.length === 0;
    box.replaceChildren();
    if (!errors.length) return;
    box.appendChild(el('strong', '', `还差 ${errors.length} 处才能预览 / 导出`));
    const ul = el('ul');
    errors.slice(0, 6).forEach(message => ul.appendChild(el('li', '', message)));
    if (errors.length > 6) ul.appendChild(el('li', '', `…还有 ${errors.length - 6} 项`));
    box.appendChild(ul);
  }
  function emptyInspector() {
    const box = el('div', 'inspector-empty');
    box.appendChild(el('h2', '', state.doc && state.doc.blocks.length ? '选一个区块开始编辑' : '从左侧添加第一个元素'));
    box.appendChild(el('p', '', state.doc && state.doc.blocks.length
      ? '在画布里点击区块，或从左侧「页面结构」里选一个。选中后可以在这里改内容、调布局、请 Agent 建议。'
      : '左侧「添加元素」里有页头、首屏、作品网格、近况、链接等区块。也可以先点「填入示例」看看完整效果。'));
    return box;
  }
  function renderInspector() {
    const box = $('inspector');
    if (!state.template || !state.doc) {
      box.replaceChildren();
      return;
    }
    const block = selectedBlock();
    if (!block) {
      box.replaceChildren(emptyInspector());
      return;
    }
    const def = blockDef(block);
    const frag = document.createDocumentFragment();
    const head = el('div', 'insp-head');
    const titles = el('div');
    titles.appendChild(el('p', 'insp-kicker', `区块 · ${def.labelEn || block.kind}`));
    titles.appendChild(el('h2', 'insp-title', def.label));
    head.appendChild(titles);
    const idx = state.doc.blocks.findIndex(b => b.id === block.id);
    const actions = el('div', 'insp-block-actions');
    for (const [action, iconName, label, disabled] of [
      ['up', 'up', '上移', idx === 0],
      ['down', 'down', '下移', idx === state.doc.blocks.length - 1],
      ['remove', 'trash', '删除', false],
    ]) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'icon-btn';
      b.dataset.blockAction = action;
      b.dataset.blockId = block.id;
      b.title = label;
      b.setAttribute('aria-label', `${label}：${def.label}`);
      b.disabled = disabled;
      b.innerHTML = iconSvg(iconName);
      actions.appendChild(b);
    }
    head.appendChild(actions);
    frag.appendChild(head);
    frag.appendChild(el('p', 'insp-hint', def.hint || ''));
    const anchor = el('p', 'insp-anchor');
    anchor.append(document.createTextNode('区块锚点 '));
    anchor.append(el('code', '', `#${block.id}`));
    anchor.append(document.createTextNode(def.anchor ? ' · 可被本页链接指向' : ''));
    frag.appendChild(anchor);
    const errorsBox = el('div', 'insp-errors');
    errorsBox.dataset.errorSlot = '';
    errorsBox.hidden = true;
    frag.appendChild(errorsBox);

    const sec = el('section', 'insp-section');
    sec.appendChild(el('h3', '', '内容'));
    for (const [name, fdef] of Object.entries(def.fields)) {
      sec.appendChild(renderField(block, def, name, fdef, block.fields[name]));
    }
    frag.appendChild(sec);
    if (def.layout) {
      const layoutPanel = def.layout.type === 'split'
        ? renderSplitLayoutPanel(block, def)
        : def.layout.type === 'media'
          ? renderMediaLayoutPanel(block, def)
          : renderGridLayoutPanel(block, def);
      frag.appendChild(layoutPanel);
    }
    frag.appendChild(renderAgentSection(block));
    box.replaceChildren(frag);
    refreshErrorSummary();
  }

  // ---------- inspector editing ----------
  function readMeta(target) {
    const d = target && target.dataset;
    if (!d || (d.edit !== 'field' && d.edit !== 'item')) return null;
    return {
      kind: d.edit,
      blockId: d.block,
      name: d.name,
      index: d.index != null && d.index !== '' ? Number(d.index) : null,
      key: d.key || null,
    };
  }
  function fieldDefFor(meta) {
    const block = findBlock(meta.blockId);
    const def = blockDef(block);
    if (!def) return null;
    if (meta.kind === 'field') return def.fields[meta.name] || null;
    const listDef = def.fields[meta.name];
    return listDef && listDef.itemFields ? listDef.itemFields[meta.key] || null : null;
  }
  function targetObject(doc, meta) {
    const block = findBlock(meta.blockId, doc);
    if (!block) return null;
    if (meta.kind === 'field') return { holder: block.fields, key: meta.name };
    const list = block.fields[meta.name];
    if (!Array.isArray(list) || !list[meta.index]) return null;
    return { holder: list[meta.index], key: meta.key };
  }
  function getDocValue(doc, meta) {
    const t = targetObject(doc, meta);
    return t ? t.holder[t.key] : undefined;
  }
  function applyDocValue(doc, meta, value) {
    const t = targetObject(doc, meta);
    if (t) t.holder[t.key] = value;
  }
  function clearExportErrors() {
    if (state.exportErrors.length || state.exportAttempted) {
      state.exportErrors = [];
      state.exportAttempted = false;
      refreshErrorSummary();
    }
  }
  function flushEditing() {
    if (state.edit && state.edit.el && document.contains(state.edit.el)) {
      commitControl(state.edit.el);
    } else {
      state.edit = null;
    }
  }
  function onInspectorClick(e) {
    const target = e.target;
    const blockBtn = target.closest ? target.closest('[data-block-action]') : null;
    if (blockBtn) {
      flushEditing();
      handleBlockAction(blockBtn.dataset.blockAction, blockBtn.dataset.blockId);
      return;
    }
    const itemBtn = target.closest ? target.closest('[data-item-action]') : null;
    if (itemBtn) {
      flushEditing();
      handleItemAction(itemBtn);
      return;
    }
    const layoutBtn = target.closest ? target.closest('[data-layout-action]') : null;
    if (layoutBtn) {
      flushEditing();
      handleLayoutAction(layoutBtn);
      return;
    }
    const agentBtn = target.closest ? target.closest('[data-agent-action]') : null;
    if (agentBtn) handleAgentAction(agentBtn.dataset.agentAction);
  }
  function onInspectorFocusIn(e) {
    const target = e.target;
    if (!target || !target.matches || !target.matches('[data-edit]')) return;
    if (state.edit && state.edit.el !== target) flushEditing();
    if (!state.edit || state.edit.el !== target) state.edit = { el: target, base: MODEL.clone(state.doc) };
  }
  function onInspectorInput(e) {
    const target = e.target;
    if (!target || !target.matches || !target.matches('[data-edit]')) return;
    const meta = readMeta(target);
    const def = fieldDefFor(meta);
    if (!meta || !def) return;
    if (!state.edit || state.edit.el !== target) state.edit = { el: target, base: MODEL.clone(state.doc) };
    if (def.type === 'href') {
      const err = MODEL.hrefError(target.value, MODEL.anchorSet(state.doc));
      if (err) {
        setFieldError(target, err);
      } else {
        setFieldError(target, '');
        applyDocValue(state.doc, meta, target.value);
        scheduleCanvasRender(90);
      }
    } else {
      applyDocValue(state.doc, meta, target.value);
      scheduleCanvasRender(90);
    }
    invalidateAgent();
    clearExportErrors();
    saveDraftSoon();
  }
  function commitControl(target) {
    const meta = readMeta(target);
    if (!meta) return;
    const def = fieldDefFor(meta);
    if (!def) return;
    const base = state.edit && state.edit.el === target ? state.edit.base : MODEL.clone(state.doc);
    if (state.edit && state.edit.el === target) state.edit = null;
    let value = target.value;
    if (def.type === 'href') {
      const err = MODEL.hrefError(value, MODEL.anchorSet(state.doc));
      if (err) {
        setFieldError(target, err);
        const oldValue = getDocValue(base, meta);
        target.value = oldValue == null ? '' : String(oldValue);
        applyDocValue(state.doc, meta, oldValue);
        scheduleCanvasRender(0);
        return;
      }
      if (value.trim() === '') value = null;
    }
    applyDocValue(state.doc, meta, value);
    setFieldError(target, '');
    const same = JSON.stringify({ ...state.doc, revision: 0 }) === JSON.stringify({ ...base, revision: 0 });
    if (same) return;
    state.doc.revision = base.revision + 1;
    state.past.push(base);
    if (state.past.length > 60) state.past.shift();
    state.future = [];
    invalidateAgent();
    state.exportErrors = [];
    state.exportAttempted = false;
    saveDraftNow();
    updateToolbar();
    refreshErrorSummary();
    renderCanvas();
  }
  function onInspectorChange(e) {
    const target = e.target;
    if (!target || !target.matches) return;
    if (target.matches('[data-anchor-pick]')) {
      handleAnchorPick(target);
      return;
    }
    if (target.matches('[data-edit]')) commitControl(target);
  }
  function handleAnchorPick(select) {
    if (!select.value) return;
    const wrap = select.closest('.field, .sub-field');
    const input = wrap ? wrap.querySelector('[data-edit][data-kind="href"]') : null;
    if (!input) return;
    input.value = select.value;
    commitControl(input);
  }
  function handleItemAction(btn) {
    const block = findBlock(btn.dataset.block);
    const def = blockDef(block);
    if (!block || !def) return;
    const name = btn.dataset.name;
    const fdef = def.fields[name];
    if (!fdef || fdef.type !== 'list') return;
    const action = btn.dataset.itemAction;
    const index = btn.dataset.index != null ? Number(btn.dataset.index) : -1;
    const before = MODEL.clone(state.doc);
    const after = MODEL.clone(before);
    const list = after.blocks.find(b => b.id === block.id).fields[name];
    if (action === 'add') {
      if (fdef.maxItems && list.length >= fdef.maxItems) {
        setEditorStatus(`「${fdef.label || name}」最多 ${fdef.maxItems} 项。`, 'error');
        return;
      }
      list.push(MODEL.blankItem(fdef, currentTheme(), list.length));
    } else if (action === 'remove') {
      if (index < 0 || index >= list.length) return;
      list.splice(index, 1);
    } else if (action === 'up' || action === 'down') {
      const next = index + (action === 'up' ? -1 : 1);
      if (next < 0 || next >= list.length) return;
      const [moved] = list.splice(index, 1);
      list.splice(next, 0, moved);
    } else {
      return;
    }
    after.revision = before.revision + 1;
    state.doc = after;
    state.past.push(before);
    if (state.past.length > 60) state.past.shift();
    state.future = [];
    state.agent = freshAgent(state.agent.question);
    state.exportErrors = [];
    state.exportAttempted = false;
    saveDraftNow();
    updateToolbar();
    renderInspector();
    renderCanvas();
    if (action === 'add') {
      const boxes = $('inspector').querySelectorAll(`[data-item-box="${name}"]`);
      const last = boxes[boxes.length - 1];
      if (last && last.scrollIntoView) last.scrollIntoView({ block: 'nearest' });
    }
  }
  function handleLayoutAction(btn) {
    const action = btn.dataset.layoutAction;
    const blockId = btn.dataset.blockId;
    const block = findBlock(blockId);
    if (!block) return;
    const cfg = blockDef(block).layout;
    if (action === 'columns') {
      commitGridColumns(blockId, Number(btn.dataset.columns));
      return;
    }
    if (action === 'media-aspect') {
      commitMediaLayout(blockId, 'aspect', btn.dataset.value);
      return;
    }
    if (action === 'media-spacing') {
      commitMediaLayout(blockId, 'spacing', btn.dataset.value);
      return;
    }
    const entry = state.doc.layout[blockId];
    const current = entry && typeof entry.ratio === 'number' ? entry.ratio : cfg.defaultRatio;
    if (action === 'ratio-dec') commitLayoutRatio(blockId, current - 0.02);
    else if (action === 'ratio-inc') commitLayoutRatio(blockId, current + 0.02);
    else if (action === 'ratio-reset') commitLayoutRatio(blockId, cfg.defaultRatio);
  }

  // ---------- history ----------
  function undo() {
    if (state.locked || !state.past.length || !state.doc) return;
    flushEditing();
    const current = MODEL.clone(state.doc);
    const prev = state.past.pop();
    state.future.push(current);
    prev.revision = current.revision + 1;
    state.doc = prev;
    state.edit = null;
    state.agent = freshAgent();
    state.exportErrors = [];
    state.exportAttempted = false;
    if (!findBlock(state.selectedBlockId)) state.selectedBlockId = defaultSelection(prev);
    saveDraftNow();
    updateToolbar();
    renderStructure();
    renderInspector();
    renderCanvas();
  }
  function redo() {
    if (state.locked || !state.future.length || !state.doc) return;
    flushEditing();
    const current = MODEL.clone(state.doc);
    const next = state.future.pop();
    state.past.push(current);
    next.revision = current.revision + 1;
    state.doc = next;
    state.edit = null;
    state.agent = freshAgent();
    state.exportErrors = [];
    state.exportAttempted = false;
    if (!findBlock(state.selectedBlockId)) state.selectedBlockId = defaultSelection(next);
    saveDraftNow();
    updateToolbar();
    renderStructure();
    renderInspector();
    renderCanvas();
  }

  // ---------- preview / export / import / sample ----------
  function downloadText(filename, text, mime) {
    const blob = new Blob([text], { type: mime || 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  function docTitle(doc) {
    for (const block of doc.blocks) {
      const def = blockDef(block);
      if (def && def.heading === 1 && !isBlank(block.fields.title)) return String(block.fields.title).trim();
    }
    for (const block of doc.blocks) {
      if (block.kind === 'masthead' && !isBlank(block.fields.brand)) return String(block.fields.brand).trim();
    }
    return (currentTheme() && currentTheme().label) || 'personal-home';
  }
  function checkCompleteness(actionLabel) {
    flushEditing();
    const errors = MODEL.completenessErrors(state.doc, state.template);
    if (errors.length) {
      state.exportAttempted = true;
      state.exportErrors = errors;
      setEditorStatus(`${actionLabel}前请先补完：${errors.slice(0, 3).join('；')}${errors.length > 3 ? ` 等 ${errors.length} 项` : ''}`, 'error');
      renderInspector();
      return false;
    }
    state.exportErrors = [];
    state.exportAttempted = false;
    refreshErrorSummary();
    return true;
  }
  function openPreview() {
    if (!state.doc) return;
    if (!checkCompleteness('预览')) return;
    state.previewOpen = true;
    $('previewOverlay').hidden = false;
    $('previewTitle').textContent = `预览网页 · ${currentTheme().label} · ${state.widthPx}px`;
    const iframe = $('previewIframe');
    iframe.style.width = `${state.widthPx}px`;
    iframe.onload = () => {
      fitPreview();
      try {
        const doc = iframe.contentDocument;
        if (doc && doc.fonts && doc.fonts.ready) doc.fonts.ready.then(() => fitPreview()).catch(() => {});
      } catch {
        /* ignore */
      }
    };
    const html = RENDER.renderDocumentHtml(state.doc, state.template, { mode: 'export', widthPx: state.widthPx });
    iframe.srcdoc = html.replace('<head>', '<head>\n<base href="about:srcdoc">');
  }
  function fitPreview() {
    const iframe = $('previewIframe');
    let doc;
    try {
      doc = iframe.contentDocument;
    } catch {
      return;
    }
    if (!doc || !doc.documentElement) return;
    const height = Math.max(doc.documentElement.scrollHeight || 0, doc.body ? doc.body.scrollHeight || 0 : 0, 240);
    iframe.style.height = `${height}px`;
    const stage = $('previewStage');
    const avail = Math.max(280, stage.clientWidth - 40);
    const scale = Math.min(1, avail / state.widthPx);
    iframe.style.transform = `scale(${scale})`;
    const scaler = $('previewScaler');
    scaler.style.width = `${Math.round(state.widthPx * scale)}px`;
    scaler.style.height = `${Math.round(height * scale)}px`;
  }
  function closePreview() {
    state.previewOpen = false;
    $('previewOverlay').hidden = true;
  }
  function exportHtml() {
    if (!state.doc) return;
    if (!checkCompleteness('导出 HTML')) return;
    const html = RENDER.renderDocumentHtml(state.doc, state.template, { mode: 'export', widthPx: state.widthPx });
    const title = docTitle(state.doc).replace(/[\\/:*?"<>|]+/g, '-').trim().slice(0, 40);
    downloadText(`${title || state.doc.themeId}.html`, html, 'text/html;charset=utf-8');
    setEditorStatus('已导出独立 HTML（无脚本，字体内嵌，可离线打开）', 'ok');
  }
  function exportDraft() {
    if (!state.doc) return;
    flushEditing();
    const check = MODEL.validateDocument(state.doc, state.template);
    if (!check.ok) {
      setEditorStatus(`无法导出草稿：${check.errors.slice(0, 3).join('；')}`, 'error');
      return;
    }
    downloadText(`create-${state.doc.themeId}-draft.json`, JSON.stringify(state.doc, null, 2), 'application/json');
    setEditorStatus('已导出草稿 JSON', 'ok');
  }
  function fieldHasContent(value, def) {
    if (!def) return false;
    if (def.type === 'text' || def.type === 'href') return typeof value === 'string' && value.trim() !== '';
    if (def.type === 'list') {
      return Array.isArray(value) && value.some(item =>
        Object.entries(def.itemFields || {}).some(([key, subDef]) => subDef.type !== 'id' && fieldHasContent(item[key], subDef)),
      );
    }
    return false;
  }
  function docHasContent(doc) {
    return doc.blocks.some(block => {
      const def = blockDef(block);
      return def ? Object.entries(def.fields).some(([name, fdef]) => fieldHasContent(block.fields[name], fdef)) : false;
    });
  }
  function replaceDocumentContent({ sample, label }) {
    flushEditing();
    if (!state.template || !state.doc) return;
    if (docHasContent(state.doc) && !confirm(`${label}会覆盖当前页面内容（可以用撤销还原）。继续吗？`)) return;
    const before = MODEL.clone(state.doc);
    const theme = currentTheme();
    const built = MODEL.buildBlocks(state.template, theme, { sample });
    const after = MODEL.clone(before);
    after.blocks = built.blocks;
    after.layout = built.layout;
    after.revision = before.revision + 1;
    state.doc = after;
    state.past.push(before);
    if (state.past.length > 60) state.past.shift();
    state.future = [];
    state.selectedBlockId = defaultSelection(after);
    state.agent = freshAgent();
    state.exportErrors = [];
    state.exportAttempted = false;
    state.scrollToTop = true;
    state.pendingScrollBlockId = null;
    saveDraftNow();
    updateToolbar();
    renderStructure();
    renderInspector();
    renderCanvas();
    setEditorStatus(sample ? '已填入示例内容（可撤销）' : '已重置为空白骨架（可撤销）', 'ok');
  }
  function fillSample() {
    replaceDocumentContent({ sample: true, label: '填入示例' });
  }
  function resetBlank() {
    replaceDocumentContent({ sample: false, label: '重置为空白骨架' });
  }
  function showImportError(message) {
    if (state.template) setEditorStatus(message, 'error');
    else setPickerStatus(message, 'error');
  }
  async function handleImportFile(file) {
    if (!file) return;
    let text;
    try {
      text = await file.text();
    } catch (err) {
      showImportError(`读取失败：${err && err.message ? err.message : err}`);
      return;
    }
    let obj;
    try {
      obj = JSON.parse(text);
    } catch (err) {
      showImportError(`不是合法 JSON：${err && err.message ? err.message : err}`);
      return;
    }
    const template = obj && typeof obj === 'object' && !Array.isArray(obj) ? state.templates[obj.templateId] : null;
    if (!template) {
      showImportError('不支持的模板（当前只支持 personal-home）');
      return;
    }
    const check = MODEL.validateDocument(obj, template);
    if (!check.ok) {
      showImportError(`草稿校验失败：${check.errors.slice(0, 4).join('；')}`);
      return;
    }
    const theme = MODEL.themeById(template, obj.themeId);
    if (!theme) {
      showImportError('草稿使用了未知主题');
      return;
    }
    const title = docTitleFrom(obj, template, theme);
    if (!confirm(`导入草稿：${theme.label}\n标题：${title}\n修订：${obj.revision}\n将替换该风格的已存草稿并生成新会话。继续？`)) return;
    const next = MODEL.clone(obj);
    next.documentId = MODEL.newId('doc');
    next.revision = 0;
    state.drafts[draftKey(template.id, theme.id)] = next;
    await persistDrafts();
    openTheme(theme.id, { reset: false });
    setEditorStatus(`已导入「${theme.label}」草稿，可继续编辑`, 'ok');
  }
  function docTitleFrom(doc, template, theme) {
    for (const block of doc.blocks || []) {
      const def = template.blocks[block.kind];
      if (def && def.heading === 1 && !isBlank(block.fields.title)) return String(block.fields.title).trim();
    }
    for (const block of doc.blocks || []) {
      if (block.kind === 'masthead' && !isBlank(block.fields.brand)) return String(block.fields.brand).trim();
    }
    return theme.label;
  }

  // ---------- init ----------
  function wire() {
    $('toolbar').addEventListener('click', handleToolbarClick);
    $('customWidth').addEventListener('change', e => {
      let n = Number(e.target.value);
      if (!Number.isFinite(n)) n = 1440;
      setWidth(Math.max(320, Math.min(1600, Math.round(n))));
    });
    $('structureList').addEventListener('click', e => {
      const actionBtn = e.target.closest ? e.target.closest('[data-block-action]') : null;
      if (actionBtn) {
        flushEditing();
        handleBlockAction(actionBtn.dataset.blockAction, actionBtn.dataset.blockId);
        return;
      }
      const sel = e.target.closest ? e.target.closest('[data-select-block]') : null;
      if (sel) selectBlock(sel.dataset.selectBlock);
    });
    $('libraryList').addEventListener('click', e => {
      const btn = e.target.closest ? e.target.closest('[data-add-kind]') : null;
      if (btn) addBlock(btn.dataset.addKind);
    });
    $('inspector').addEventListener('click', onInspectorClick);
    $('inspector').addEventListener('focusin', onInspectorFocusIn);
    $('inspector').addEventListener('input', onInspectorInput);
    $('inspector').addEventListener('change', onInspectorChange);
    $('canvasIframe').addEventListener('load', () => {
      if (state.template && state.doc) attachCanvas();
    });
    $('previewClose').addEventListener('click', closePreview);
    $('lockRetry').addEventListener('click', probeLock);
    $('pickerImportInput').addEventListener('change', async e => {
      const file = e.target.files && e.target.files[0];
      e.target.value = '';
      await handleImportFile(file);
    });
    $('editorImportInput').addEventListener('change', async e => {
      const file = e.target.files && e.target.files[0];
      e.target.value = '';
      await handleImportFile(file);
    });
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape' && state.previewOpen) {
        e.preventDefault();
        closePreview();
      }
    });
    window.addEventListener('resize', () => {
      if (state.template) fitCanvas();
      if (state.previewOpen) fitPreview();
      if (!$('pickerView').hidden) fitAllMiniPreviews();
    });
  }

  async function init() {
    wire();
    state.drafts = await readDrafts();
    await loadResources();
    renderPicker();
    initLock();
  }
  init().catch(err => setPickerStatus(`初始化失败：${err && err.message ? err.message : err}`, 'error'));
})();
