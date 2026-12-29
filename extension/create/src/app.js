(() => {
  const TEMPLATES = globalThis.__DTL_CREATE_TEMPLATES || {};
  const MODEL = globalThis.__DTL_CREATE_MODEL;
  const RENDER = globalThis.__DTL_CREATE_RENDER;
  const STORE_KEY = 'dtlCreateDraftsV1';
  const INSTANCE_ID = MODEL.newId('tab');

  const state = {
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
    state.probeTimer = setTimeout(() => {
      /* no peer answered: stay unlocked */
    }, 300);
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
    const tpl = TEMPLATES['personal-home'];
    if (tpl) {
      const draft = state.drafts[tpl.id];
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
      if (draft) {
        const resetBtn = el('button', 'btn', '从示例重置');
        resetBtn.type = 'button';
        resetBtn.addEventListener('click', () => {
          if (confirm(`从示例重置${tpl.label}？当前草稿会被替换。`)) openTemplate(tpl.id, { reset: true });
        });
        actions.appendChild(resetBtn);
        if (!validDraft) {
          const rawBtn = el('button', 'btn', '导出原草稿');
          rawBtn.type = 'button';
          rawBtn.addEventListener('click', () => downloadText('create-draft-raw.json', JSON.stringify(draft, null, 2), 'application/json'));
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
    const template = TEMPLATES[templateId];
    if (!template) return;
    let doc = null;
    const saved = state.drafts[templateId];
    if (!reset && saved) {
      const check = MODEL.validateDocument(saved, template);
      if (!check.ok) {
        setPickerStatus(`草稿无法识别：${check.errors[0]}。可以导出原草稿或从示例重置。`, 'error');
        return;
      }
      doc = MODEL.clone(saved);
    }
    if (!doc) doc = MODEL.defaultDocument(template);
    state.templateId = templateId;
    state.template = template;
    state.doc = doc;
    state.view = 'example';
    state.widthPx = 1440;
    state.selectedBlockId = 'hero-copy';
    state.past = [];
    state.future = [];
    state.edit = null;
    state.liveDrag = null;
    $('pickerView').hidden = true;
    $('editorView').hidden = false;
    $('docBadge').hidden = false;
    $('docBadge').textContent = `${template.label} · ${doc.documentId}`;
    setEditorStatus(reset ? '已从示例重置并创建新草稿' : saved ? '已恢复本机草稿' : '已从示例创建草稿', 'ok');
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
    state.widthPx = Math.max(320, Math.min(1600, Math.round(px)));
    updateToolbar();
    renderInspector();
    renderCanvas();
  }

  // ---------- canvas ----------
  function renderCanvas() {
    if (!state.doc || !state.template) return;
    const iframe = $('canvasIframe');
    iframe.style.width = `${state.widthPx}px`;
    iframe.srcdoc = RENDER.renderDocumentHtml(state.doc, state.template, {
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
    state.selectedBlockId = blockId;
    const doc = $('canvasIframe').contentDocument;
    if (doc) {
      for (const node of doc.querySelectorAll('[data-block-id]')) {
        node.classList.toggle('is-selected', node.dataset.blockId === blockId);
      }
    }
    renderInspector();
  }

  // ---------- hero split drag ----------
  function layoutReadoutHtml(ratio) {
    const group = state.template.layoutGroups['hero-split'];
    const metrics = MODEL.heroMetrics(ratio, state.widthPx, group);
    if (metrics.stacked) return `当前 ${state.widthPx}px：单列堆叠（≥${group.minWidth}px 并列）`;
    return `当前 ${state.widthPx}px：左 ${Math.round(metrics.left)}px / 右 ${Math.round(metrics.right)}px · 可分配 ${Math.round(metrics.W)}px · 比例 ${String(ratio).replace(/\.0$/, '')}%`;
  }
  function onHandleDown(e) {
    if (state.locked || !state.template) return;
    e.preventDefault();
    e.stopPropagation();
    const handle = e.currentTarget;
    const heroSplit = handle.closest('.hero-split');
    if (!heroSplit) return;
    const group = state.template.layoutGroups['hero-split'];
    const start = MODEL.clone(state.doc);
    state.liveDrag = {
      handle,
      heroSplit,
      group,
      start,
      ratio: start.layout['hero-split'],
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
    const minPct = Math.max(drag.group.minRatio, (drag.group.leftMinPx / W) * 100);
    const maxPct = Math.min(drag.group.maxRatio, ((W - drag.group.rightMinPx) / W) * 100);
    let pct = ((e.clientX - rect.left) / W) * 100;
    pct = minPct <= maxPct ? Math.min(maxPct, Math.max(minPct, pct)) : drag.group.defaultRatio;
    const ratio = Math.round(pct * 10) / 10;
    drag.moved = true;
    drag.ratio = ratio;
    drag.handle.ownerDocument.documentElement.style.setProperty('--hero-ratio', String(ratio / 100));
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
    if (drag.moved && drag.ratio !== drag.start.layout['hero-split']) {
      const before = drag.start;
      const after = MODEL.clone(before);
      after.layout['hero-split'] = drag.ratio;
      after.revision = before.revision + 1;
      state.doc = after;
      state.past.push(before);
      state.future = [];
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
    const group = state.template.layoutGroups['hero-split'];
    const current = state.doc.layout['hero-split'];
    const next = e.key === 'Home' ? group.defaultRatio : MODEL.clampRatio(current + (e.key === 'ArrowRight' ? 2 : -2), group);
    if (next === current) return;
    commitLayoutRatio(next);
  }
  function commitLayoutRatio(next) {
    const group = state.template.layoutGroups['hero-split'];
    const clamped = MODEL.clampRatio(next, group);
    if (clamped === state.doc.layout['hero-split']) return;
    const before = MODEL.clone(state.doc);
    const after = MODEL.clone(before);
    after.layout['hero-split'] = clamped;
    after.revision = before.revision + 1;
    state.doc = after;
    state.past.push(before);
    state.future = [];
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
  function inputFor(meta, value, def, className) {
    let control;
    if (def && def.type === 'textarea') {
      control = document.createElement('textarea');
      control.rows = 3;
    } else {
      control = document.createElement('input');
      control.type = 'text';
    }
    if (className) control.className = className;
    control.value = value == null ? '' : String(value);
    control.dataset.edit = meta.kind;
    control.dataset.block = meta.blockId;
    control.dataset.name = meta.name;
    if (meta.index !== null) control.dataset.index = String(meta.index);
    if (meta.key) control.dataset.key = meta.key;
    if (def && def.kind === 'href') {
      control.dataset.kind = 'href';
      control.placeholder = '#区块 或 https://…';
    } else {
      if (meta.key || meta.kind === 'field') control.dataset.kind = 'text';
      if (def && def.maxLength) control.maxLength = def.maxLength;
    }
    return control;
  }
  function renderField(blockId, name, def, value) {
    const wrap = el('div', 'field');
    const label = el('label', '', `${def.label || name}${def.required ? ' *' : ''}`);
    wrap.appendChild(label);
    if (def.type === 'text' || def.type === 'textarea') {
      wrap.appendChild(inputFor({ kind: 'field', blockId, name, index: null, key: null }, value, def));
      wrap.appendChild(errorNode());
    } else if (def.type === 'asset') {
      const select = document.createElement('select');
      select.dataset.edit = 'select';
      select.dataset.block = blockId;
      select.dataset.name = name;
      for (const [key, asset] of Object.entries(state.template.assets || {})) {
        const opt = document.createElement('option');
        opt.value = key;
        opt.textContent = asset.label || key;
        if (key === value) opt.selected = true;
        select.appendChild(opt);
      }
      wrap.appendChild(select);
    } else if (def.type === 'anchor') {
      const select = document.createElement('select');
      select.dataset.edit = 'select';
      select.dataset.block = blockId;
      select.dataset.name = name;
      for (const id of state.template.blockOrder) {
        const opt = document.createElement('option');
        opt.value = `#${id}`;
        opt.textContent = `#${id} · ${state.template.blocks[id].label}`;
        if (`#${id}` === value) opt.selected = true;
        select.appendChild(opt);
      }
      wrap.appendChild(select);
    } else if (def.type === 'links' || def.type === 'workItems' || def.type === 'nowItems') {
      wrap.appendChild(el('div', 'field-label', def.label || name));
      const list = Array.isArray(value) ? value : [];
      list.forEach((item, index) => {
        const itemBox = el('div', 'field-item');
        const head = el('div', 'item-head');
        head.appendChild(el('span', 'item-index', `${def.itemLabel || '条目'} ${index + 1}`));
        const btns = el('div', 'item-btns');
        const up = el('button', 'btn small', '↑');
        up.type = 'button';
        up.title = '上移';
        up.dataset.itemAction = 'up';
        up.dataset.block = blockId;
        up.dataset.name = name;
        up.dataset.index = String(index);
        up.disabled = index === 0;
        const down = el('button', 'btn small', '↓');
        down.type = 'button';
        down.title = '下移';
        down.dataset.itemAction = 'down';
        down.dataset.block = blockId;
        down.dataset.name = name;
        down.dataset.index = String(index);
        down.disabled = index === list.length - 1;
        const del = el('button', 'btn small danger', '删除');
        del.type = 'button';
        del.dataset.itemAction = 'remove';
        del.dataset.block = blockId;
        del.dataset.name = name;
        del.dataset.index = String(index);
        btns.append(up, down, del);
        head.appendChild(btns);
        itemBox.appendChild(head);
        for (const [key, fdef] of Object.entries(def.itemFields || {})) {
          const sub = el('div', 'sub-field');
          sub.appendChild(el('label', '', `${fdef.label || key}${fdef.required ? ' *' : ''}`));
          const control = inputFor({ kind: 'item', blockId, name, index, key }, item[key], fdef);
          sub.appendChild(control);
          sub.appendChild(errorNode());
          itemBox.appendChild(sub);
        }
        wrap.appendChild(itemBox);
      });
      const add = el('button', 'btn small', `+ 添加${def.itemLabel || '条目'}`);
      add.type = 'button';
      add.dataset.itemAction = 'add';
      add.dataset.block = blockId;
      add.dataset.name = name;
      add.disabled = list.length >= (def.maxItems || 99);
      wrap.appendChild(add);
    }
    return wrap;
  }
  function renderHeroLayoutPanel() {
    const group = state.template.layoutGroups['hero-split'];
    const ratio = state.doc.layout['hero-split'];
    const section = el('section', 'insp-section');
    const panel = el('div', 'layout-panel');
    panel.appendChild(el('h3', '', '首屏两列比例'));
    const readout = el('p', 'layout-readout', layoutReadoutHtml(ratio));
    readout.id = 'layoutReadout';
    panel.appendChild(readout);
    const metrics = MODEL.heroMetrics(ratio, state.widthPx, group);
    let bounds = `可调 ${group.minRatio}%–${group.maxRatio}%；左列 ≥${group.leftMinPx}px，媒体 ≥${group.rightMinPx}px`;
    if (!metrics.stacked) bounds += `；当前宽度实际可拖到 ${metrics.minPct.toFixed(1)}%–${metrics.maxPct.toFixed(1)}%`;
    panel.appendChild(el('p', 'layout-bounds', bounds));
    const btns = el('div', 'row-btns');
    const dec = el('button', 'btn small', '−2%');
    dec.type = 'button';
    dec.dataset.layoutAction = 'ratio-dec';
    dec.disabled = ratio <= group.minRatio + 0.01;
    const inc = el('button', 'btn small', '+2%');
    inc.type = 'button';
    inc.dataset.layoutAction = 'ratio-inc';
    inc.disabled = ratio >= group.maxRatio - 0.01;
    const reset = el('button', 'btn small', `重置 ${group.defaultRatio}%`);
    reset.type = 'button';
    reset.dataset.layoutAction = 'ratio-reset';
    btns.append(dec, inc, reset);
    panel.appendChild(btns);
    panel.appendChild(el('p', 'field-hint', '也可以在画布里拖动首屏分隔线，或在分隔线上用方向键每次调 2%。'));
    section.appendChild(panel);
    return section;
  }
  function renderWorkColumnsPanel() {
    const section = el('section', 'insp-section');
    const panel = el('div', 'layout-panel');
    panel.appendChild(el('h3', '', '宽屏作品网格列数'));
    const cols = state.doc.layout.workColumns;
    const btns = el('div', 'row-btns');
    for (const n of [3, 2]) {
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
      chip.title = tpl.blocks[id].term;
      nav.appendChild(chip);
    }
    box.appendChild(nav);

    const head = el('section', 'insp-section');
    head.appendChild(el('div', 'insp-term', block.term));
    head.appendChild(el('h2', '', `${tpl.label} · ${block.label}`));
    head.appendChild(el('p', 'insp-suggestion', block.suggestion));
    box.appendChild(head);

    const form = el('section', 'insp-section');
    for (const [name, def] of Object.entries(block.fields)) form.appendChild(renderField(selectedId, name, def, fields[name]));
    box.appendChild(form);

    if (selectedId === 'hero-copy' || selectedId === 'hero-media') box.appendChild(renderHeroLayoutPanel());
    if (selectedId === 'featured-work') box.appendChild(renderWorkColumnsPanel());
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
    if (meta.key && target.dataset.kind === 'href') return raw.trim() === '' ? null : raw.trim();
    return raw;
  }
  function validateEditedValue(meta, value) {
    const anchors = MODEL.anchorSet(state.template);
    if (meta.kind === 'field') {
      const def = state.template.blocks[meta.blockId].fields[meta.name];
      if (!def) return '未知字段';
      if (typeof value !== 'string') return '必须是文字';
      if (def.required && !value.trim()) return '不能为空';
      if (def.maxLength && value.length > def.maxLength) return `不能超过 ${def.maxLength} 字`;
      return '';
    }
    if (meta.kind === 'item') {
      const listDef = state.template.blocks[meta.blockId].fields[meta.name];
      const fdef = listDef && listDef.itemFields ? listDef.itemFields[meta.key] : null;
      if (!fdef) return '未知字段';
      if (fdef.kind === 'href') return MODEL.hrefError(value, anchors);
      if (typeof value !== 'string') return '必须是文字';
      if (fdef.required && !value.trim()) return '不能为空';
      if (fdef.maxLength && value.length > fdef.maxLength) return `不能超过 ${fdef.maxLength} 字`;
      return '';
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
    if (edit.meta.key && target.dataset.kind === 'href' && typeof value === 'string') value = value.trim();
    applyDocValue(state.doc, edit.meta, value);
    state.edit = null;
    if (JSON.stringify(state.doc) === JSON.stringify(edit.snapshot)) return;
    state.doc.revision = edit.snapshot.revision + 1;
    state.past.push(edit.snapshot);
    state.future = [];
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
  function createListItem(def) {
    if (def.type === 'links') return { label: '新链接', href: null };
    if (def.type === 'workItems') return { id: MODEL.newId(def.idPrefix || 'work'), title: '新作品', summary: '', href: null };
    if (def.type === 'nowItems') return { id: MODEL.newId(def.idPrefix || 'now'), text: '新的近况' };
    return {};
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
      if (list.length >= (def.maxItems || 99)) return;
      list.push(createListItem(def));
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
    saveDraftNow();
    updateToolbar();
    renderInspector();
    renderCanvas();
  }
  function handleLayoutAction(action) {
    if (state.edit && state.edit.el) finalizeEdit(state.edit.el);
    if (action === 'ratio-dec') commitLayoutRatio(state.doc.layout['hero-split'] - 2);
    else if (action === 'ratio-inc') commitLayoutRatio(state.doc.layout['hero-split'] + 2);
    else if (action === 'ratio-reset') commitLayoutRatio(state.template.layoutGroups['hero-split'].defaultRatio);
    else if (action === 'columns-2' || action === 'columns-3') {
      const n = action === 'columns-2' ? 2 : 3;
      if (state.doc.layout.workColumns === n) return;
      const before = MODEL.clone(state.doc);
      const after = MODEL.clone(before);
      after.layout.workColumns = n;
      after.revision = before.revision + 1;
      state.doc = after;
      state.past.push(before);
      state.future = [];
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
    const template = obj && typeof obj === 'object' && !Array.isArray(obj) ? TEMPLATES[obj.templateId] : null;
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
    renderPicker();
    initLock();
  }
  init().catch(err => setPickerStatus(`初始化失败：${err && err.message ? err.message : err}`, 'error'));
})();
