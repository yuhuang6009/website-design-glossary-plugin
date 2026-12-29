(() => {
  const MODEL = globalThis.__DTL_CREATE_MODEL;
  const RENDER = globalThis.__DTL_CREATE_RENDER;
  const STORE_KEY = 'dtlCreateDraftsV1';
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
    templateId: null,
    template: null,
    doc: null,
    view: 'example',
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
  };

  const $ = id => document.getElementById(id);
  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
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
      }, 3600);
    }
  }

  // ---------- resources ----------
  async function loadResources() {
    const response = await fetch(new URL('shared/personal-home.json', location.href));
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
  async function saveDraftNow() {
    if (!state.templateId || !state.doc) return;
    state.drafts[state.templateId] = MODEL.clone(state.doc);
    await persistDrafts();
  }

  function prepareDraft(raw, template) {
    if (!raw || typeof raw !== 'object') return raw;
    const doc = MODEL.clone(raw);
    if (doc.layout && typeof doc.layout['hero-split'] === 'number') {
      const group = MODEL.heroGroup(template);
      doc.layout = {
        ratios: { 'hero-split': group ? MODEL.clampRatio(doc.layout['hero-split'] / 100, group) : MODEL.defaultRatio(template) },
        desktopWorkColumns: doc.layout.workColumns === 2 ? 2 : 3,
      };
    }
    return doc;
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
    const width = preview.clientWidth;
    if (!width) return;
    iframe.style.transform = `scale(${width / 1120})`;
  }
  function renderPicker() {
    const box = $('templateCards');
    box.replaceChildren();
    const tpl = state.templates['personal-home'];
    if (tpl) {
      const stored = state.drafts[tpl.id];
      const draft = stored ? prepareDraft(stored, tpl) : null;
      const check = draft ? MODEL.validateDocument(draft, tpl) : null;
      const validDraft = Boolean(check && check.ok);
      const card = el('article', 'template-card');
      const preview = el('div', 'template-preview');
      const iframe = document.createElement('iframe');
      iframe.title = `${tpl.label}缩略预览`;
      iframe.tabIndex = -1;
      iframe.setAttribute('aria-hidden', 'true');
      iframe.srcdoc = RENDER.renderDocumentHtml(validDraft ? draft : MODEL.defaultDocument(tpl), tpl, { mode: 'preview', view: 'example' });
      preview.appendChild(iframe);
      card.appendChild(preview);
      requestAnimationFrame(() => fitMiniPreview(preview, iframe));
      card.appendChild(el('h2', '', `${tpl.label} · ${tpl.id}`));
      card.appendChild(el('p', '', tpl.summary));
      let metaText = '尚未创建草稿';
      if (draft && validDraft) metaText = `已有草稿 · 修订 ${draft.revision} · ${draft.documentId}`;
      else if (draft && !validDraft) metaText = `草稿无法识别：${check.errors[0]}`;
      card.appendChild(el('div', 'template-meta', metaText));
      const actions = el('div', 'template-actions');
      const openBtn = el('button', 'btn primary', validDraft ? '继续编辑' : '开始编辑');
      openBtn.type = 'button';
      openBtn.addEventListener('click', () => openTemplate(tpl.id, { reset: false }));
      actions.appendChild(openBtn);
      if (stored) {
        const resetBtn = el('button', 'btn', '从示例重置');
        resetBtn.type = 'button';
        resetBtn.addEventListener('click', () => {
          if (confirm(`从示例重置${tpl.label}？当前草稿会被替换。`)) openTemplate(tpl.id, { reset: true });
        });
        actions.appendChild(resetBtn);
        if (!validDraft) {
          const rawBtn = el('button', 'btn', '导出原草稿');
          rawBtn.type = 'button';
          rawBtn.addEventListener('click', () => downloadText('create-draft-raw.json', JSON.stringify(stored, null, 2), 'application/json'));
          actions.appendChild(rawBtn);
        }
      }
      card.appendChild(actions);
      box.appendChild(card);
    }
    const reading = el('article', 'template-card disabled');
    const rprev = el('div', 'template-preview');
    rprev.style.cssText = 'display:flex;align-items:center;justify-content:center;color:#94a3b8;font-size:13px;';
    rprev.textContent = '阅读页模板 · 下一版接入';
    reading.appendChild(rprev);
    reading.appendChild(el('h2', '', '阅读页 · reading-page'));
    reading.appendChild(el('p', '', '连续阅读的文章页，复用同一画布与导出。首版先跑通个人主页。'));
    reading.appendChild(el('div', 'template-meta', '尚未实现'));
    const ra = el('div', 'template-actions');
    const rb = el('button', 'btn', '下一版接入');
    rb.type = 'button';
    rb.disabled = true;
    ra.appendChild(rb);
    reading.appendChild(ra);
    box.appendChild(reading);
  }

  function openTemplate(templateId, { reset = false } = {}) {
    if (state.locked) return;
    const template = state.templates[templateId];
    if (!template) return;
    let doc = null;
    const stored = state.drafts[templateId];
    if (!reset && stored) {
      const prepared = prepareDraft(stored, template);
      const check = MODEL.validateDocument(prepared, template);
      if (!check.ok) {
        setPickerStatus(`草稿无法识别：${check.errors[0]}。可以导出原草稿或从示例重置。`, 'error');
        return;
      }
      doc = prepared;
    }
    if (!doc) doc = MODEL.defaultDocument(template);
    state.templateId = templateId;
    state.template = template;
    state.doc = doc;
    state.view = 'example';
    state.widthPx = (template.defaultConfig.previewWidths && template.defaultConfig.previewWidths.desktop) || 1440;
    state.selectedBlockId = 'hero-copy';
    state.past = [];
    state.future = [];
    state.edit = null;
    state.liveDrag = null;
    state.agent = freshAgent();
    $('pickerView').hidden = true;
    $('editorView').hidden = false;
    $('docBadge').hidden = false;
    $('docBadge').textContent = `${template.label} · ${doc.documentId}`;
    setEditorStatus(reset ? '已从示例重置并创建新草稿' : stored ? '已恢复本机草稿' : '已从示例创建草稿', 'ok');
    saveDraftNow();
    updateToolbar();
    renderInspector();
    renderCanvas();
  }

  function backToPicker() {
    if (state.edit && state.edit.el) finalizeEdit(state.edit.el);
    state.templateId = null;
    state.template = null;
    state.doc = null;
    state.past = [];
    state.future = [];
    state.selectedBlockId = null;
    state.edit = null;
    state.liveDrag = null;
    state.agent = freshAgent();
    closePreview();
    $('editorView').hidden = true;
    $('pickerView').hidden = false;
    $('docBadge').hidden = true;
    readDrafts().then(d => {
      state.drafts = d;
      renderPicker();
    });
  }

  // ---------- toolbar ----------
  function updateToolbar() {
    for (const btn of document.querySelectorAll('#toolbar [data-action="view-example"], #toolbar [data-action="view-wireframe"]')) {
      btn.classList.toggle('active', btn.dataset.action === `view-${state.view}`);
    }
    for (const btn of document.querySelectorAll('#toolbar [data-width]')) {
      btn.classList.toggle('active', Number(btn.dataset.width) === state.widthPx);
    }
    $('customWidth').value = String(state.widthPx);
    $('undoBtn').disabled = state.past.length === 0;
    $('redoBtn').disabled = state.future.length === 0;
  }
  function handleToolbarClick(e) {
    const btn = e.target && e.target.closest ? e.target.closest('button') : null;
    if (!btn) return;
    if (btn.dataset.width) {
      setWidth(Number(btn.dataset.width));
      return;
    }
    switch (btn.dataset.action) {
      case 'view-example':
      case 'view-wireframe':
        setView(btn.dataset.action === 'view-wireframe' ? 'wireframe' : 'example');
        break;
      case 'undo':
        undo();
        break;
      case 'redo':
        redo();
        break;
      case 'preview':
        openPreview();
        break;
      case 'export-html':
        exportHtml();
        break;
      case 'export-draft':
        exportDraft();
        break;
      case 'reset-example':
        resetExample();
        break;
      case 'back':
        backToPicker();
        break;
    }
  }
  function setView(view) {
    if (state.view === view || !state.template) return;
    if (state.edit && state.edit.el) finalizeEdit(state.edit.el);
    state.view = view;
    updateToolbar();
    renderCanvas();
  }
  function setWidth(px) {
    if (!state.template) return;
    if (state.edit && state.edit.el) finalizeEdit(state.edit.el);
    const next = Math.max(320, Math.min(1600, Math.round(px)));
    if (next === state.widthPx) return;
    state.widthPx = next;
    state.agent = freshAgent();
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
    iframe.style.width = `${state.widthPx}px`;
    iframe.srcdoc = RENDER.renderDocumentHtml(activeDoc(), state.template, {
      mode: 'edit',
      view: state.view,
      selectedBlockId: state.selectedBlockId,
    });
  }
  function scheduleCanvasRender(delay = 80) {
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
    const height = Math.max(doc.documentElement.scrollHeight || 0, doc.body ? doc.body.scrollHeight || 0 : 0, 240);
    frame.style.height = `${height}px`;
    const stage = $('canvasStage');
    const avail = Math.max(280, stage.clientWidth - 48);
    const scale = Math.min(1, avail / state.widthPx);
    frame.style.transform = `scale(${scale})`;
    const scaler = $('canvasScaler');
    scaler.style.width = `${Math.round(state.widthPx * scale)}px`;
    scaler.style.height = `${Math.round(height * scale)}px`;
    $('canvasHint').textContent = `预览宽度 ${state.widthPx}px${scale < 1 ? ` · 显示缩放 ${Math.round(scale * 100)}%` : ''} · 在画布里点击区块选择，拖动首屏分隔线调整列宽`;
  }
  function attachCanvas() {
    const frame = $('canvasIframe');
    let doc;
    try {
      doc = frame.contentDocument;
    } catch {
      return;
    }
    if (!doc || !doc.body || !doc.querySelector('[data-block-id]')) {
      fitCanvas();
      return;
    }
    doc.addEventListener('click', onCanvasClick, true);
    const handle = doc.querySelector('[data-handle="hero-split"]');
    if (handle) {
      handle.addEventListener('pointerdown', onHandleDown);
      handle.addEventListener('keydown', onHandleKey);
    }
    if (state.resizeObserver) state.resizeObserver.disconnect();
    if (typeof ResizeObserver !== 'undefined') {
      state.resizeObserver = new ResizeObserver(() => fitCanvas());
      state.resizeObserver.observe(doc.body);
    }
    fitCanvas();
  }
  function onCanvasClick(e) {
    if (state.locked) return;
    e.preventDefault();
    const target = e.target;
    if (target && target.closest && target.closest('[data-handle]')) return;
    const block = target && target.closest ? target.closest('[data-block-id]') : null;
    if (block && block.dataset.blockId) selectBlock(block.dataset.blockId);
  }
  function selectBlock(blockId) {
    if (!state.template || !state.template.blocks[blockId]) return;
    if (blockId === state.selectedBlockId) return;
    const hadPreview = Boolean(state.agent && state.agent.preview);
    state.selectedBlockId = blockId;
    state.agent = freshAgent();
    const doc = $('canvasIframe').contentDocument;
    if (!hadPreview && doc) {
      for (const node of doc.querySelectorAll('[data-block-id]')) {
        node.classList.toggle('is-selected', node.dataset.blockId === blockId);
      }
    } else {
      renderCanvas();
    }
    renderInspector();
  }

  // ---------- hero split drag ----------
  function ratioPercent(fraction) {
    return Math.round(fraction * 1000) / 10;
  }
  function layoutReadoutHtml(ratio) {
    const template = state.template;
    const group = MODEL.heroGroup(template);
    const metrics = MODEL.heroMetrics(ratio, state.widthPx, template);
    if (metrics.stacked) return `当前 ${state.widthPx}px：单列堆叠（≥${group.minWidthPx}px 并列）`;
    return `当前 ${state.widthPx}px：左 ${Math.round(metrics.left)}px / 右 ${Math.round(metrics.right)}px · 可分配 ${Math.round(metrics.W)}px · 比例 ${ratioPercent(ratio)}%`;
  }
  function onHandleDown(e) {
    if (state.locked || !state.template) return;
    e.preventDefault();
    e.stopPropagation();
    const handle = e.currentTarget;
    const heroSplit = handle.closest('.hero-split');
    if (!heroSplit) return;
    const group = MODEL.heroGroup(state.template);
    const start = MODEL.clone(state.doc);
    state.liveDrag = {
      handle,
      heroSplit,
      group,
      start,
      ratio: start.layout.ratios['hero-split'],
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
    const rect = drag.heroSplit.getBoundingClientRect();
    const W = drag.heroSplit.clientWidth - drag.group.gapPx;
    if (W <= 0) return;
    const minPct = Math.max(drag.group.minFirstRatio * 100, (drag.group.minFirstWidthPx / W) * 100);
    const maxPct = Math.min(drag.group.maxFirstRatio * 100, ((W - drag.group.minSecondWidthPx) / W) * 100);
    let pct = ((e.clientX - rect.left) / W) * 100;
    pct = minPct <= maxPct ? Math.min(maxPct, Math.max(minPct, pct)) : ratioPercent(MODEL.defaultRatio(state.template));
    const ratio = Math.round(pct * 10) / 1000;
    drag.moved = true;
    drag.ratio = ratio;
    drag.handle.ownerDocument.documentElement.style.setProperty('--hero-ratio', String(ratio));
    drag.handle.setAttribute('aria-valuenow', String(ratio));
    const out = $('layoutReadout');
    if (out) out.textContent = layoutReadoutHtml(ratio);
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
    if (drag.moved && drag.ratio !== drag.start.layout.ratios['hero-split']) {
      const before = drag.start;
      const after = MODEL.clone(before);
      after.layout.ratios['hero-split'] = drag.ratio;
      after.revision = before.revision + 1;
      state.doc = after;
      state.past.push(before);
      state.future = [];
      state.agent = freshAgent();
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
    e.preventDefault();
    e.stopPropagation();
    const group = MODEL.heroGroup(state.template);
    const current = state.doc.layout.ratios['hero-split'];
    const next = e.key === 'Home' ? MODEL.defaultRatio(state.template) : MODEL.clampRatio(current + (e.key === 'ArrowRight' ? 0.02 : -0.02), group);
    if (next === current) return;
    commitLayoutRatio(next);
  }
  function commitLayoutRatio(next) {
    const group = MODEL.heroGroup(state.template);
    const clamped = MODEL.clampRatio(next, group);
    if (clamped === state.doc.layout.ratios['hero-split']) return;
    const before = MODEL.clone(state.doc);
    const after = MODEL.clone(before);
    after.layout.ratios['hero-split'] = clamped;
    after.revision = before.revision + 1;
    state.doc = after;
    state.past.push(before);
    state.future = [];
    state.agent = freshAgent();
    saveDraftNow();
    updateToolbar();
    renderInspector();
    renderCanvas();
  }

  // ---------- inspector ----------
  function errorNode() {
    const p = el('p', 'field-error');
    p.hidden = true;
    return p;
  }
  function inputFor(meta, value, def, name) {
    const defType = def ? def.type : 'text';
    let control;
    if (defType === 'text' && (name === 'summary' || (def && def.maxLength && def.maxLength >= 240))) {
      control = document.createElement('textarea');
      control.rows = 3;
    } else {
      control = document.createElement('input');
      control.type = 'text';
    }
    control.value = value == null ? '' : String(value);
    control.dataset.edit = meta.kind;
    control.dataset.block = meta.blockId;
    control.dataset.name = meta.name;
    if (meta.index !== null) control.dataset.index = String(meta.index);
    if (meta.key) control.dataset.key = meta.key;
    if (defType === 'href') {
      control.dataset.kind = 'href';
      control.placeholder = def && def.nullable === false ? '#区块 或 https://…（必填）' : '#区块 或 https://…';
    } else {
      if (meta.key || meta.kind === 'field') control.dataset.kind = 'text';
      if (def && def.maxLength) control.maxLength = def.maxLength;
    }
    return control;
  }
  function renderField(blockId, name, def, value) {
    const wrap = el('div', 'field');
    const label = el('label', '', `${def.label || name}${def.required ? ' *' : def.type === 'href' && def.nullable === false ? ' *' : ''}`);
    wrap.appendChild(label);
    if (def.type === 'text' || def.type === 'href') {
      wrap.appendChild(inputFor({ kind: 'field', blockId, name, index: null, key: null }, value, def, name));
      wrap.appendChild(errorNode());
    } else if (def.type === 'asset') {
      const select = document.createElement('select');
      select.dataset.edit = 'select';
      select.dataset.block = blockId;
      select.dataset.name = name;
      const options = Array.isArray(def.options) ? def.options : [];
      for (const key of options) {
        const opt = document.createElement('option');
        opt.value = key;
        opt.textContent = RENDER.assetLabel(key);
        if (key === value) opt.selected = true;
        select.appendChild(opt);
      }
      wrap.appendChild(select);
    } else if (def.type === 'list') {
      wrap.appendChild(el('div', 'field-label', def.label || name));
      const list = Array.isArray(value) ? value : [];
      list.forEach((item, index) => {
        const itemBox = el('div', 'field-item');
        const head = el('div', 'item-head');
        head.appendChild(el('span', 'item-index', `${def.label || '条目'} ${index + 1}`));
        const btns = el('div', 'item-btns');
        for (const [action, labelText, disabled] of [
          ['up', '↑', index === 0],
          ['down', '↓', index === list.length - 1],
          ['remove', '删除', false],
        ]) {
          const b = el('button', `btn small${action === 'remove' ? ' danger' : ''}`, labelText);
          b.type = 'button';
          b.dataset.itemAction = action;
          b.dataset.block = blockId;
          b.dataset.name = name;
          b.dataset.index = String(index);
          b.disabled = disabled;
          btns.appendChild(b);
        }
        head.appendChild(btns);
        itemBox.appendChild(head);
        for (const [key, fdef] of Object.entries(def.itemFields || {})) {
          if (fdef.type === 'id') continue;
          const sub = el('div', 'sub-field');
          sub.appendChild(el('label', '', `${fdef.label || key}${fdef.required ? ' *' : ''}`));
          const control = inputFor({ kind: 'item', blockId, name, index, key }, item[key], fdef, key);
          sub.appendChild(control);
          sub.appendChild(errorNode());
          itemBox.appendChild(sub);
        }
        wrap.appendChild(itemBox);
      });
      const add = el('button', 'btn small', `+ 添加${def.label || '条目'}`);
      add.type = 'button';
      add.dataset.itemAction = 'add';
      add.dataset.block = blockId;
      add.dataset.name = name;
      wrap.appendChild(add);
    }
    return wrap;
  }
  function renderHeroLayoutPanel() {
    const template = state.template;
    const group = MODEL.heroGroup(template);
    const ratio = state.doc.layout.ratios['hero-split'];
    const section = el('section', 'insp-section');
    const panel = el('div', 'layout-panel');
    panel.appendChild(el('h3', '', '首屏两列比例'));
    const readout = el('p', 'layout-readout', layoutReadoutHtml(ratio));
    readout.id = 'layoutReadout';
    panel.appendChild(readout);
    const metrics = MODEL.heroMetrics(ratio, state.widthPx, template);
    let bounds = `可调 ${Math.round(group.minFirstRatio * 100)}%–${Math.round(group.maxFirstRatio * 100)}%；左列 ≥${group.minFirstWidthPx}px，媒体 ≥${group.minSecondWidthPx}px`;
    if (!metrics.stacked) bounds += `；当前宽度实际可拖到 ${metrics.minPct.toFixed(1)}%–${metrics.maxPct.toFixed(1)}%`;
    panel.appendChild(el('p', 'layout-bounds', bounds));
    const btns = el('div', 'row-btns');
    const dec = el('button', 'btn small', '−2%');
    dec.type = 'button';
    dec.dataset.layoutAction = 'ratio-dec';
    dec.disabled = ratio <= group.minFirstRatio + 0.001;
    const inc = el('button', 'btn small', '+2%');
    inc.type = 'button';
    inc.dataset.layoutAction = 'ratio-inc';
    inc.disabled = ratio >= group.maxFirstRatio - 0.001;
    const reset = el('button', 'btn small', `重置 ${Math.round(MODEL.defaultRatio(template) * 100)}%`);
    reset.type = 'button';
    reset.dataset.layoutAction = 'ratio-reset';
    btns.append(dec, inc, reset);
    panel.appendChild(btns);
    panel.appendChild(el('p', 'field-hint', '也可以在画布里拖动首屏分隔线，或在分隔线上用方向键每次调 2%。'));
    section.appendChild(panel);
    return section;
  }
  function renderWorkColumnsPanel() {
    const template = state.template;
    const group = template.layoutGroups['work-grid'];
    const last = group && group.breakpoints ? group.breakpoints[group.breakpoints.length - 1] : null;
    const allowed = (last && last.columns ? last.columns : [2, 3]).filter(n => n >= 2);
    const cols = state.doc.layout.desktopWorkColumns;
    const section = el('section', 'insp-section');
    const panel = el('div', 'layout-panel');
    panel.appendChild(el('h3', '', '宽屏作品网格列数'));
    const btns = el('div', 'row-btns');
    for (const n of allowed) {
      const b = el('button', `btn small${cols === n ? ' primary' : ''}`, `${n} 列`);
      b.type = 'button';
      b.dataset.layoutAction = `columns-${n}`;
      b.disabled = cols === n;
      btns.appendChild(b);
    }
    panel.appendChild(btns);
    panel.appendChild(el('p', 'field-hint', '<768px 一列，768–1023px 两列，≥1024px 使用这里的列数；换列后卡片就地重排。'));
    section.appendChild(panel);
    return section;
  }

  // ---------- agent suggestion (create-request/1 -> create-answer/1) ----------
  function editableAgentFields(blockId) {
    const fields = state.template.blocks[blockId].fields;
    return Object.entries(fields)
      .filter(([, def]) => def.type === 'text' && def.agentEditable === true)
      .map(([name]) => name);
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
    return {
      templateId: state.doc.templateId,
      templateVersion: state.doc.templateVersion,
      documentId: state.doc.documentId,
      blockId: state.selectedBlockId,
      revision: state.doc.revision,
    };
  }
  function buildAgentRequest(blockId) {
    const template = state.template;
    const fields = editableAgentFields(blockId);
    const question = state.agent.question.trim();
    const layout = MODEL.layoutForBlock(template, state.doc, blockId, state.widthPx);
    const request = {
      schemaVersion: 'create-request/1',
      id: MODEL.newId('create'),
      documentId: state.doc.documentId,
      templateId: template.id,
      templateVersion: template.version,
      blockId,
      baseRevision: state.doc.revision,
      widthPx: state.widthPx,
      layout,
      question,
      fields,
    };
    if (state.agent.share) {
      const currentText = {};
      for (const name of fields) {
        if (state.agent.shareFields[name]) currentText[name] = state.doc.blocks[blockId].fields[name];
      }
      if (Object.keys(currentText).length) request.currentText = currentText;
    }
    return request;
  }
  function buildAgentAnswerArea(blockId) {
    const wrap = el('div', 'agent-answer');
    const editFields = editableAgentFields(blockId);
    const block = state.template.blocks[blockId];
    if (!editFields.length) {
      wrap.appendChild(el('p', 'field-hint', '此区块没有可由 Agent 改写的直属文字字段；请直接在上方编辑，或换一个有文字字段的区块。'));
      return wrap;
    }
    const layout = MODEL.layoutForBlock(state.template, state.doc, blockId, state.widthPx);
    wrap.appendChild(
      el(
        'p',
        'field-hint',
        `请求会带上：画布 ${state.widthPx}px · ${layout ? `${layout.group} · ${layout.columns} 列` : 'layout: null'} · 修订 ${state.doc.revision}。页面浏览数据、相邻区块、图片和词条库不会进入请求。`,
      ),
    );
    const ta = document.createElement('textarea');
    ta.rows = 4;
    ta.placeholder = '粘贴 create-answer/1 JSON';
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
      card.appendChild(el('div', 'agent-preview-title', '待应用的 Agent 建议'));
      card.appendChild(el('p', 'sub', state.agent.preview.summary));
      if (!state.agent.preview.changes.length) {
        card.appendChild(el('p', 'field-hint', '这份答复没有可应用的字段改动（ops 为空）。'));
      }
      for (const change of state.agent.preview.changes) {
        const def = block.fields[change.field] || {};
        const box = el('div', 'agent-change');
        box.appendChild(el('div', 'agent-change-field', def.label || change.field));
        box.appendChild(el('div', 'agent-change-old', `原：${change.oldValue || '（空）'}`));
        box.appendChild(el('div', 'agent-change-new', `新：${change.newValue || '（空）'}`));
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
    const blockId = state.selectedBlockId;
    if (!blockId) return;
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
    if (host) host.replaceChildren(buildAgentAnswerArea(blockId));
  }
  function renderAgentSection(blockId) {
    const block = state.template.blocks[blockId];
    const editFields = editableAgentFields(blockId);
    const section = el('section', 'insp-section');
    section.dataset.agentSection = '';
    section.appendChild(el('h2', '', '请 Agent 建议'));
    if (!editFields.length) {
      section.appendChild(el('p', 'field-hint', '此区块没有可由 Agent 改写的直属文字字段；请直接在上方编辑，或换一个有文字字段的区块。'));
      return section;
    }
    section.appendChild(el('p', 'field-hint', `手动复制请求 → 粘贴答案 JSON。可改写字段：${editFields.map(name => block.fields[name].label || name).join('、')}。`));
    const qWrap = el('div', 'sub-field');
    qWrap.appendChild(el('label', '', '问题 *'));
    const qInput = document.createElement('textarea');
    qInput.rows = 2;
    qInput.maxLength = 2000;
    qInput.placeholder = block.hint || '你希望 Agent 帮忙看什么？';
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
        const def = block.fields[name];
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
        const value = state.doc.blocks[blockId].fields[name];
        row.append(box, document.createTextNode(` ${def.label || name}：${String(value || '').slice(0, 42)}${String(value || '').length > 42 ? '…' : ''}`));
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
    answerHost.appendChild(buildAgentAnswerArea(blockId));
    section.appendChild(answerHost);
    return section;
  }
  async function makeAgentRequest() {
    const blockId = state.selectedBlockId;
    if (!state.agent.question.trim()) {
      state.agent.error = '请先填写问题。';
      refreshAgentSlots();
      return;
    }
    const request = buildAgentRequest(blockId);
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
    const blockId = state.selectedBlockId;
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
    const changes = [];
    for (const op of answer.ops) {
      const oldValue = previewDoc.blocks[blockId].fields[op.field];
      previewDoc.blocks[blockId].fields[op.field] = op.value;
      changes.push({ field: op.field, oldValue, newValue: op.value });
    }
    const index = state.template.blockOrder.indexOf(blockId);
    const affected = state.template.blockOrder.slice(index + 1).map(id => state.template.blocks[id].label);
    state.agent.preview = { answer, changes, affected, previewDoc, summary: answer.summary };
    state.agent.error = '';
    state.agent.status = '';
    refreshAgentSlots();
    renderCanvas();
  }
  function applyAgentAnswer() {
    const blockId = state.selectedBlockId;
    if (!state.agent.preview) return;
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
    for (const op of ops) after.blocks[blockId].fields[op.field] = op.value;
    after.revision = before.revision + 1;
    state.doc = after;
    state.past.push(before);
    state.future = [];
    state.agent = freshAgent();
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

  function renderInspector() {
    const box = $('inspector');
    if (!state.template || !state.doc) {
      box.replaceChildren();
      return;
    }
    const tpl = state.template;
    const doc = state.doc;
    let selectedId = state.selectedBlockId;
    if (!selectedId || !tpl.blocks[selectedId]) selectedId = tpl.blockOrder[0];
    state.selectedBlockId = selectedId;
    const block = tpl.blocks[selectedId];
    const fields = doc.blocks[selectedId].fields;
    box.replaceChildren();

    const nav = el('div', 'block-list');
    for (const id of tpl.blockOrder) {
      const chip = el('button', `block-chip${id === selectedId ? ' active' : ''}`, tpl.blocks[id].label);
      chip.type = 'button';
      chip.dataset.selectBlock = id;
      chip.title = tpl.blocks[id].labelEn || tpl.blocks[id].label;
      nav.appendChild(chip);
    }
    box.appendChild(nav);

    const head = el('section', 'insp-section');
    head.appendChild(el('div', 'insp-term', block.label));
    head.appendChild(el('h2', '', `${tpl.label} · ${block.labelEn || block.label}`));
    head.appendChild(el('p', 'insp-suggestion', block.hint || ''));
    box.appendChild(head);

    const form = el('section', 'insp-section');
    for (const [name, def] of Object.entries(block.fields)) form.appendChild(renderField(selectedId, name, def, fields[name]));
    box.appendChild(form);

    if (selectedId === 'hero-copy' || selectedId === 'hero-media') box.appendChild(renderHeroLayoutPanel());
    if (selectedId === 'featured-work') box.appendChild(renderWorkColumnsPanel());
    box.appendChild(renderAgentSection(selectedId));
    box.appendChild(el('p', 'insp-foot', `修订 ${doc.revision} · 草稿自动保存在本机浏览器`));
  }

  // ---------- field editing ----------
  function readMeta(target) {
    return {
      kind: target.dataset.edit,
      blockId: target.dataset.block,
      name: target.dataset.name,
      index: target.dataset.index !== undefined ? Number(target.dataset.index) : null,
      key: target.dataset.key || null,
    };
  }
  function getDocValue(doc, meta) {
    const fields = doc.blocks[meta.blockId].fields;
    if (meta.index !== null && meta.key) return fields[meta.name] && fields[meta.name][meta.index] ? fields[meta.name][meta.index][meta.key] : null;
    return fields[meta.name];
  }
  function applyDocValue(doc, meta, value) {
    const fields = doc.blocks[meta.blockId].fields;
    if (meta.index !== null && meta.key) {
      const item = fields[meta.name] && fields[meta.name][meta.index];
      if (item) item[meta.key] = value;
    } else {
      fields[meta.name] = value;
    }
  }
  function readInputValue(target, meta) {
    const raw = target.value;
    if (target.dataset.kind === 'href') return raw.trim() === '' ? null : raw.trim();
    return raw;
  }
  function validateDef(def, value) {
    if (!def) return '未知字段';
    if (def.type === 'href') {
      if (value === null || value === undefined) return def.nullable === false ? '不能为空' : '';
      if (typeof value !== 'string') return '必须是链接文字或 null';
      if (value.trim() === '') return def.nullable === false ? '不能为空' : '';
      return MODEL.hrefError(value, MODEL.anchorSet(state.template));
    }
    if (def.type === 'text') {
      if (typeof value !== 'string') return '必须是文字';
      if (def.required && !value.trim()) return '不能为空';
      if (def.maxLength && value.length > def.maxLength) return `不能超过 ${def.maxLength} 字`;
      return '';
    }
    return '';
  }
  function validateEditedValue(meta, value) {
    if (meta.kind === 'field') {
      return validateDef(state.template.blocks[meta.blockId].fields[meta.name], value);
    }
    if (meta.kind === 'item') {
      const listDef = state.template.blocks[meta.blockId].fields[meta.name];
      const fdef = listDef && listDef.itemFields ? listDef.itemFields[meta.key] : null;
      return validateDef(fdef, value);
    }
    return '';
  }
  function setFieldError(target, message) {
    const host = target.closest ? target.closest('.sub-field, .field') : null;
    const err = host ? host.querySelector('.field-error') : null;
    if (!err) return;
    err.textContent = message || '';
    err.hidden = !message;
  }
  function beginEdit(target) {
    if (state.edit && state.edit.el !== target) finalizeEdit(state.edit.el);
    state.edit = { el: target, snapshot: MODEL.clone(state.doc), meta: readMeta(target) };
  }
  function clearAgentForMutation() {
    if (state.agent.pendingRequest || state.agent.preview || state.agent.error) {
      state.agent = freshAgent();
      refreshAgentSlots();
    }
  }
  function finalizeEdit(target) {
    if (!state.edit || state.edit.el !== target) return;
    const edit = state.edit;
    let value = readInputValue(target, edit.meta);
    const error = validateEditedValue(edit.meta, value);
    if (error) {
      setFieldError(target, error);
      const oldValue = getDocValue(edit.snapshot, edit.meta);
      applyDocValue(state.doc, edit.meta, oldValue);
      target.value = oldValue == null ? '' : String(oldValue);
      state.edit = null;
      scheduleCanvasRender(0);
      return;
    }
    setFieldError(target, '');
    applyDocValue(state.doc, edit.meta, value);
    state.edit = null;
    if (JSON.stringify(state.doc) === JSON.stringify(edit.snapshot)) return;
    state.doc.revision = edit.snapshot.revision + 1;
    state.past.push(edit.snapshot);
    state.future = [];
    state.agent = freshAgent();
    saveDraftNow();
    updateToolbar();
    scheduleCanvasRender(0);
  }
  function commitSelect(target) {
    const meta = readMeta(target);
    const before = MODEL.clone(state.doc);
    applyDocValue(state.doc, meta, target.value);
    if (JSON.stringify(state.doc) === JSON.stringify(before)) return;
    state.doc.revision = before.revision + 1;
    state.past.push(before);
    state.future = [];
    state.agent = freshAgent();
    saveDraftNow();
    updateToolbar();
    renderCanvas();
  }
  function onInspectorFocusIn(e) {
    const t = e.target;
    if (t && t.matches && t.matches('input[data-edit], textarea[data-edit]')) beginEdit(t);
  }
  function onInspectorInput(e) {
    const t = e.target;
    if (!t || !t.matches || !t.matches('input[data-edit], textarea[data-edit]') || t.dataset.edit === 'select') return;
    if (!state.edit || state.edit.el !== t) beginEdit(t);
    const meta = state.edit.meta;
    applyDocValue(state.doc, meta, readInputValue(t, meta));
    clearAgentForMutation();
    scheduleCanvasRender();
  }
  function onInspectorChange(e) {
    const t = e.target;
    if (!t || !t.matches) return;
    if (t.matches('select[data-edit]')) {
      commitSelect(t);
    } else if (t.matches('input[data-edit], textarea[data-edit]')) {
      finalizeEdit(t);
    }
  }

  // ---------- item & layout actions ----------
  function createListItem(blockId, def) {
    const block = state.template.blocks[blockId];
    const item = {};
    for (const [key, fdef] of Object.entries(def.itemFields || {})) {
      if (fdef.type === 'id') {
        const prefix = block.kind === 'work-grid' ? 'work' : block.kind === 'now-list' ? 'now' : 'item';
        item.id = MODEL.newId(prefix);
      } else if (fdef.type === 'href') {
        item[key] = null;
      } else if (fdef.type === 'text') {
        item[key] = fdef.required ? (key === 'title' ? '新作品' : key === 'text' ? '新的近况' : key === 'label' ? '新链接' : '新内容') : '';
      }
    }
    return item;
  }
  function handleItemAction(btn) {
    if (state.edit && state.edit.el) finalizeEdit(state.edit.el);
    const action = btn.dataset.itemAction;
    const blockId = btn.dataset.block;
    const fieldName = btn.dataset.name;
    const def = state.template.blocks[blockId] && state.template.blocks[blockId].fields[fieldName];
    const list = state.doc.blocks[blockId].fields[fieldName];
    if (!def || !Array.isArray(list)) return;
    const index = btn.dataset.index !== undefined ? Number(btn.dataset.index) : -1;
    const before = MODEL.clone(state.doc);
    if (action === 'add') {
      list.push(createListItem(blockId, def));
    } else if (action === 'remove') {
      if (index < 0 || index >= list.length) return;
      list.splice(index, 1);
    } else if (action === 'up') {
      if (index <= 0 || index >= list.length) return;
      [list[index - 1], list[index]] = [list[index], list[index - 1]];
    } else if (action === 'down') {
      if (index < 0 || index >= list.length - 1) return;
      [list[index + 1], list[index]] = [list[index], list[index + 1]];
    } else {
      return;
    }
    state.doc.revision = before.revision + 1;
    state.past.push(before);
    state.future = [];
    state.agent = freshAgent();
    saveDraftNow();
    updateToolbar();
    renderInspector();
    renderCanvas();
  }
  function handleLayoutAction(action) {
    if (state.edit && state.edit.el) finalizeEdit(state.edit.el);
    if (action === 'ratio-dec') commitLayoutRatio(state.doc.layout.ratios['hero-split'] - 0.02);
    else if (action === 'ratio-inc') commitLayoutRatio(state.doc.layout.ratios['hero-split'] + 0.02);
    else if (action === 'ratio-reset') commitLayoutRatio(MODEL.defaultRatio(state.template));
    else if (action === 'columns-2' || action === 'columns-3') {
      const n = action === 'columns-2' ? 2 : 3;
      const group = state.template.layoutGroups['work-grid'];
      const last = group && group.breakpoints ? group.breakpoints[group.breakpoints.length - 1] : null;
      const allowed = (last && last.columns ? last.columns : [2, 3]).filter(x => x >= 2);
      if (!allowed.includes(n) || state.doc.layout.desktopWorkColumns === n) return;
      const before = MODEL.clone(state.doc);
      const after = MODEL.clone(before);
      after.layout.desktopWorkColumns = n;
      after.revision = before.revision + 1;
      state.doc = after;
      state.past.push(before);
      state.future = [];
      state.agent = freshAgent();
      saveDraftNow();
      updateToolbar();
      renderInspector();
      renderCanvas();
    }
  }
  function onInspectorClick(e) {
    const t = e.target;
    if (!t || !t.closest) return;
    const chip = t.closest('[data-select-block]');
    if (chip) {
      selectBlock(chip.dataset.selectBlock);
      return;
    }
    const agentBtn = t.closest('[data-agent-action]');
    if (agentBtn) {
      handleAgentAction(agentBtn.dataset.agentAction);
      return;
    }
    const itemBtn = t.closest('[data-item-action]');
    if (itemBtn) {
      handleItemAction(itemBtn);
      return;
    }
    const layoutBtn = t.closest('[data-layout-action]');
    if (layoutBtn) handleLayoutAction(layoutBtn.dataset.layoutAction);
  }

  // ---------- history ----------
  function undo() {
    if (state.locked || !state.past.length || !state.doc) return;
    if (state.edit && state.edit.el) finalizeEdit(state.edit.el);
    const current = MODEL.clone(state.doc);
    const prev = state.past.pop();
    state.future.push(current);
    prev.revision = current.revision + 1;
    state.doc = prev;
    state.edit = null;
    state.agent = freshAgent();
    saveDraftNow();
    updateToolbar();
    renderInspector();
    renderCanvas();
  }
  function redo() {
    if (state.locked || !state.future.length || !state.doc) return;
    if (state.edit && state.edit.el) finalizeEdit(state.edit.el);
    const current = MODEL.clone(state.doc);
    const next = state.future.pop();
    state.past.push(current);
    next.revision = current.revision + 1;
    state.doc = next;
    state.edit = null;
    state.agent = freshAgent();
    saveDraftNow();
    updateToolbar();
    renderInspector();
    renderCanvas();
  }

  // ---------- preview / export / import ----------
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
  function openPreview() {
    if (!state.doc) return;
    if (state.edit && state.edit.el) finalizeEdit(state.edit.el);
    const check = MODEL.validateDocument(state.doc, state.template);
    if (!check.ok) {
      setEditorStatus(`预览前请修正：${check.errors.slice(0, 3).join('；')}`, 'error');
      return;
    }
    state.previewOpen = true;
    $('previewOverlay').hidden = false;
    $('previewTitle').textContent = `预览网页 · ${state.widthPx}px`;
    const iframe = $('previewIframe');
    iframe.style.width = `${state.widthPx}px`;
    iframe.onload = () => fitPreview();
    iframe.srcdoc = RENDER.renderDocumentHtml(state.doc, state.template, { mode: 'preview', view: 'example' });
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
    if (state.edit && state.edit.el) finalizeEdit(state.edit.el);
    const check = MODEL.validateDocument(state.doc, state.template);
    if (!check.ok) {
      setEditorStatus(`无法导出 HTML：${check.errors.slice(0, 3).join('；')}`, 'error');
      return;
    }
    const html = RENDER.renderDocumentHtml(state.doc, state.template, { mode: 'export', view: 'example' });
    const title = String((state.doc.blocks['hero-copy'] && state.doc.blocks['hero-copy'].fields.title) || state.templateId)
      .replace(/[\\/:*?"<>|]+/g, '-')
      .trim()
      .slice(0, 40);
    downloadText(`${title || state.templateId}.html`, html, 'text/html;charset=utf-8');
    setEditorStatus('已导出独立 HTML（无脚本，可离线打开）', 'ok');
  }
  function exportDraft() {
    if (!state.doc) return;
    if (state.edit && state.edit.el) finalizeEdit(state.edit.el);
    const check = MODEL.validateDocument(state.doc, state.template);
    if (!check.ok) {
      setEditorStatus(`无法导出草稿：${check.errors.slice(0, 3).join('；')}`, 'error');
      return;
    }
    downloadText(`create-${state.templateId}.json`, JSON.stringify(state.doc, null, 2), 'application/json');
    setEditorStatus('已导出草稿 JSON', 'ok');
  }
  function resetExample() {
    if (!state.template) return;
    if (state.edit && state.edit.el) finalizeEdit(state.edit.el);
    if (!confirm(`从示例重置${state.template.label}？当前草稿会被替换。`)) return;
    openTemplate(state.templateId, { reset: true });
  }
  function showImportError(message) {
    if (state.templateId) setEditorStatus(message, 'error');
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
    const title = obj.blocks && obj.blocks['hero-copy'] && obj.blocks['hero-copy'].fields ? obj.blocks['hero-copy'].fields.title : '';
    if (!confirm(`导入草稿：${template.label}\n标题：${title}\n修订：${obj.revision}\n将替换已存草稿并生成新会话。继续？`)) return;
    const next = MODEL.clone(obj);
    next.documentId = MODEL.newId('doc');
    next.revision = 0;
    state.drafts[template.id] = next;
    await persistDrafts();
    if (state.templateId === template.id) {
      openTemplate(template.id, { reset: false });
    } else {
      state.templateId = null;
      state.template = null;
      state.doc = null;
      $('editorView').hidden = true;
      $('pickerView').hidden = false;
      $('docBadge').hidden = true;
      renderPicker();
      setPickerStatus(`已导入${template.label}草稿，可点击「继续编辑」`, 'ok');
    }
  }

  // ---------- init ----------
  function wire() {
    $('toolbar').addEventListener('click', handleToolbarClick);
    $('customWidth').addEventListener('change', e => {
      let n = Number(e.target.value);
      if (!Number.isFinite(n)) n = 1440;
      setWidth(Math.max(320, Math.min(1600, Math.round(n))));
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
      if (!state.template) return;
      fitCanvas();
      if (state.previewOpen) fitPreview();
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
