(() => {
  const DTL = globalThis.__DTL;
  if (!DTL || globalThis.__DTL_CONTENT_LOADED) return;
  globalThis.__DTL_CONTENT_LOADED = true;

  const EXT_VERSION = '0.2.0';
  const STORE_KEYS = ['dtlUserTerms', 'dtlBindings', 'dtlReqCounter'];
  const DEFAULT_QUESTION = '这个元素在页面里承担什么设计用途？应该叫什么、为什么？怎么用一句话跟 Agent 说？';

  let session = null;
  let store = { userTerms: [], bindings: [], reqCounter: 0 };

  const esc = v =>
    String(v == null ? '' : v).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]);
  const confLabel = c => (c === 'high' ? '高置信度' : c === 'medium' ? '中置信度' : '低置信度');
  const confClass = c => (c === 'high' ? 'high' : c === 'medium' ? 'medium' : 'low');

  // ---------- storage ----------
  async function loadStore() {
    try {
      const r = await chrome.storage.local.get(STORE_KEYS);
      store = {
        userTerms: Array.isArray(r.dtlUserTerms) ? r.dtlUserTerms : [],
        bindings: Array.isArray(r.dtlBindings) ? r.dtlBindings : [],
        reqCounter: Number(r.dtlReqCounter) || 0,
      };
    } catch {
      /* keep defaults */
    }
  }
  function saveStore() {
    try {
      chrome.storage.local.set({
        dtlUserTerms: store.userTerms,
        dtlBindings: store.bindings,
        dtlReqCounter: store.reqCounter,
      });
    } catch {
      /* ignore */
    }
  }
  if (chrome.storage && chrome.storage.onChanged) {
    chrome.storage.onChanged.addListener((changes, area) => {
      if (area !== 'local') return;
      if (!changes.dtlUserTerms && !changes.dtlBindings) return;
      const nextTerms = changes.dtlUserTerms
        ? Array.isArray(changes.dtlUserTerms.newValue)
          ? changes.dtlUserTerms.newValue
          : []
        : store.userTerms;
      const nextBindings = changes.dtlBindings
        ? Array.isArray(changes.dtlBindings.newValue)
          ? changes.dtlBindings.newValue
          : []
        : store.bindings;
      if (
        JSON.stringify(nextTerms) === JSON.stringify(store.userTerms) &&
        JSON.stringify(nextBindings) === JSON.stringify(store.bindings)
      ) {
        return;
      }
      store.userTerms = nextTerms;
      store.bindings = nextBindings;
      if (!session || !session.evidence || !session.result) return;
      const ev = session.evidence;
      const res = DTL.evaluate(ev, { userTerms: store.userTerms, bindings: store.bindings });
      ev.candidates = res.candidates;
      ev.designDecision = res.designDecision;
      session.result = res;
      if (session.lockedEl && document.contains(session.lockedEl)) positionFor(session, session.lockedEl, res);
      renderPanel(session);
    });
  }

  const findTerm = id => {
    const local = store.userTerms.find(t => t && t.id === id);
    return local || (DTL.termById ? DTL.termById(id) : null);
  };

  // ---------- candidate helpers ----------
  function primaryPattern(result) {
    if (!result) return null;
    const pats = result.candidates.filter(c => c.kind === 'design-pattern');
    if (result.designDecision === 'recognized') return pats.find(c => c.confidence === 'high') || pats[0] || null;
    return null;
  }
  function elementPrimary(result) {
    if (!result) return null;
    const els = result.candidates.filter(c => c.kind === 'element-semantics');
    return els.find(c => c.confidence === 'high') || els[0] || null;
  }
  function summarize(result) {
    const p = primaryPattern(result);
    if (p) return { zh: p.labelZh, en: p.labelEn, unknown: false, primary: p };
    const e = elementPrimary(result);
    if (e) return { zh: e.labelZh, en: e.labelEn, unknown: true, primary: null };
    return { zh: '设计用途待确认', en: 'Unconfirmed', unknown: true, primary: null };
  }

  // ---------- template ----------
  const STYLE = `
:host { all: initial; }
*, *::before, *::after { box-sizing: border-box; }
.dtl-outline { position: fixed; left: 0; top: 0; width: 0; height: 0; display: none; border: 2px solid #22d3ee; background: rgba(34,211,238,.10); border-radius: 4px; pointer-events: none; box-shadow: 0 0 0 2px rgba(34,211,238,.16); z-index: 1; }
.dtl-outline.unknown { border-color: #f59e0b; background: rgba(245,158,11,.10); box-shadow: 0 0 0 2px rgba(245,158,11,.16); }
.dtl-chip { position: fixed; left: 0; top: 0; display: none; max-width: 340px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; background: #0f172a; color: #f8fafc; border: 1px solid rgba(148,163,184,.35); border-radius: 999px; padding: 4px 10px; font: 600 12px/1.35 ui-sans-serif, system-ui, -apple-system, "Segoe UI", "Microsoft YaHei", sans-serif; box-shadow: 0 6px 18px rgba(15,23,42,.35); pointer-events: none; z-index: 2; }
.dtl-chip .en { font-weight: 500; color: #cbd5e1; }
.dtl-chip .q { color: #fbbf24; margin-left: 4px; font-weight: 800; }
.dtl-panel { position: fixed; top: 14px; right: 14px; width: 348px; max-height: calc(100vh - 28px); display: none; flex-direction: column; pointer-events: auto; background: #ffffff; color: #0f172a; border-radius: 14px; box-shadow: 0 20px 60px rgba(15,23,42,.30), 0 0 0 1px rgba(15,23,42,.08); font: 13px/1.55 ui-sans-serif, system-ui, -apple-system, "Segoe UI", "Microsoft YaHei", sans-serif; z-index: 3; overflow: hidden; }
.p-head { display: flex; align-items: center; justify-content: space-between; padding: 9px 12px; border-bottom: 1px solid #e2e8f0; background: #f8fafc; flex-shrink: 0; }
.p-title { display: flex; align-items: baseline; gap: 8px; }
.p-title strong { font-size: 14px; }
.p-hint { font-size: 11px; color: #64748b; }
.icon-btn { border: none; background: transparent; color: #475569; cursor: pointer; font-size: 14px; padding: 2px 6px; border-radius: 6px; }
.icon-btn:hover { background: #e2e8f0; }
.p-scroll { overflow: auto; padding: 10px 12px; display: flex; flex-direction: column; gap: 8px; }
.p-foot { display: flex; gap: 6px; align-items: center; padding: 8px 10px; border-top: 1px solid #e2e8f0; background: #f8fafc; flex-shrink: 0; }
.p-depth { margin-left: auto; font-size: 11px; color: #64748b; }
.ident { font-size: 12px; color: #475569; word-break: break-word; line-height: 1.7; }
.ident code, .sub code, .meta-line code { background: #f1f5f9; padding: 1px 5px; border-radius: 4px; font-family: ui-monospace, Consolas, monospace; font-size: 11px; }
.card { border: 1px solid #e2e8f0; border-radius: 10px; padding: 10px 12px; background: #fff; }
.card.primary { border-color: #a5f3fc; background: #ecfeff; }
.card.unknown { border-style: dashed; border-color: #fcd34d; background: #fffbeb; }
.term-line { display: flex; align-items: baseline; flex-wrap: wrap; gap: 2px 4px; }
.term-zh { font-size: 16px; font-weight: 700; }
.term-en { font-size: 12px; color: #64748b; font-weight: 500; }
.badge { display: inline-block; font-size: 10.5px; padding: 0 6px; border-radius: 999px; background: #e0f2fe; color: #0369a1; margin-left: 4px; vertical-align: 2px; white-space: nowrap; }
.badge.proj { background: #fef3c7; color: #92400e; }
.q-badge { display: inline-flex; align-items: center; justify-content: center; width: 20px; height: 20px; border-radius: 999px; background: #fbbf24; color: #78350f; font-size: 13px; font-weight: 800; vertical-align: -2px; margin-right: 2px; }
.def { margin: 6px 0 0; }
.sub { margin: 5px 0 0; color: #475569; font-size: 12px; }
.sub b { color: #0f172a; }
details { margin-top: 5px; font-size: 12px; }
summary { cursor: pointer; color: #334155; font-weight: 600; }
.confused-list { margin: 4px 0 0; padding-left: 16px; color: #475569; font-size: 12px; }
.cand { margin-top: 6px; padding: 6px 8px; border-radius: 8px; background: #f8fafc; border: 1px solid #e2e8f0; font-size: 12px; }
.cand .row { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }
.c-name { font-weight: 600; }
.conf { font-size: 10px; padding: 0 6px; border-radius: 999px; border: 1px solid #cbd5e1; color: #475569; white-space: nowrap; }
.conf.high { background: #dcfce7; border-color: #86efac; color: #166534; }
.conf.medium { background: #fef9c3; border-color: #fde047; color: #854d0e; }
.conf.low { background: #fee2e2; border-color: #fca5a5; color: #991b1b; }
.kind-tag { font-size: 10px; color: #64748b; margin-left: auto; white-space: nowrap; }
.reason { color: #475569; margin-top: 2px; font-size: 11.5px; }
.cands-title { font-size: 11px; font-weight: 700; color: #64748b; margin: 2px 0 0; letter-spacing: .02em; }
.row-btns { display: flex; gap: 6px; flex-wrap: wrap; margin-top: 6px; }
.btn { border: 1px solid #cbd5e1; background: #fff; color: #0f172a; border-radius: 8px; padding: 5px 9px; font: 600 12px/1.3 ui-sans-serif, system-ui, -apple-system, "Segoe UI", "Microsoft YaHei", sans-serif; cursor: pointer; }
.btn:hover { background: #f1f5f9; }
.btn.primary { background: #0f172a; border-color: #0f172a; color: #fff; }
.btn.primary:hover { background: #1e293b; }
.btn[disabled] { opacity: .45; cursor: default; }
.agent-box, .answer-box { border: 1px solid #e2e8f0; border-radius: 10px; padding: 8px 10px; background: #f8fafc; display: flex; flex-direction: column; gap: 5px; }
.live-box { border: 1px solid #cbd5e1; border-radius: 8px; padding: 7px 8px; background: #fff; display: flex; flex-direction: column; gap: 5px; }
.live-head { display: flex; align-items: center; gap: 6px; font-size: 12px; font-weight: 600; color: #334155; flex-wrap: wrap; }
.live-head code { background: #f1f5f9; padding: 1px 5px; border-radius: 4px; font-family: ui-monospace, Consolas, monospace; font-size: 10.5px; color: #475569; }
.live-dot { width: 8px; height: 8px; border-radius: 999px; background: #94a3b8; display: inline-block; flex-shrink: 0; }
.live-dot.on { background: #22c55e; }
.live-dot.warn { background: #f59e0b; }
.live-dot.err { background: #ef4444; }
.live-status { color: #334155; }
.bridge-input { min-height: 28px; font-size: 11.5px; padding: 4px 7px; }
.btn.small { padding: 3px 7px; font-size: 11px; }
.sep { border: none; border-top: 1px solid #e2e8f0; margin: 2px 0; }
.agent-title { font-size: 12px; font-weight: 700; color: #334155; }
.check { display: flex; gap: 6px; align-items: center; font-size: 12px; color: #475569; cursor: pointer; }
.check input { margin: 0; }
.q-input, .paste { width: 100%; resize: vertical; border: 1px solid #cbd5e1; border-radius: 8px; padding: 6px 8px; font: 12px/1.5 ui-sans-serif, system-ui, -apple-system, "Segoe UI", "Microsoft YaHei", sans-serif; color: #0f172a; background: #fff; }
.q-input { min-height: 48px; }
.paste { min-height: 64px; font-family: ui-monospace, Consolas, monospace; font-size: 11px; }
.preview { margin: 0; padding: 8px; background: #0f172a; color: #e2e8f0; border-radius: 8px; max-height: 150px; overflow: auto; white-space: pre-wrap; word-break: break-word; font: 11px/1.5 ui-monospace, Consolas, "Microsoft YaHei", monospace; }
.meta-line { font-size: 11px; color: #64748b; margin: 0; word-break: break-word; }
.src a { color: #0369a1; word-break: break-all; }
.msg { font-size: 11.5px; color: #b45309; margin: 0; }
.ok { color: #15803d; }
.store-line { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }
.store-line .meta-line { margin: 0; }
.round-box { border: 1px solid #cbd5e1; border-radius: 8px; padding: 7px 8px; background: #fff; display: flex; flex-direction: column; gap: 5px; }
.choice-btn { text-align: left; line-height: 1.35; }
.choice-btn .term-en { display: block; font-weight: 500; color: #64748b; font-size: 11px; }
.dtl-toast { position: fixed; left: 50%; bottom: 22px; transform: translateX(-50%); background: #0f172a; color: #f8fafc; padding: 7px 13px; border-radius: 999px; font: 600 12px/1.4 ui-sans-serif, system-ui, sans-serif; z-index: 4; box-shadow: 0 8px 24px rgba(15,23,42,.35); pointer-events: none; }
.dtl-toast[hidden] { display: none; }
`;

  const TEMPLATE = `
<style>${STYLE}</style>
<div class="dtl-outline"></div>
<div class="dtl-chip"></div>
<aside class="dtl-panel" aria-label="术语透镜面板">
  <header class="p-head">
    <div class="p-title"><strong>术语透镜</strong><span class="p-hint">点击固定 · Esc 退出</span></div>
    <button type="button" class="icon-btn" data-action="exit" title="退出 (Esc)">✕</button>
  </header>
  <div class="p-scroll">
    <div data-slot="identity"></div>
    <div data-slot="card"></div>
    <div data-slot="actions"></div>
    <div data-slot="agent"></div>
    <div data-slot="answer"></div>
    <div data-slot="store"></div>
  </div>
  <footer class="p-foot">
    <button type="button" class="btn" data-action="parent">↑ 父级</button>
    <button type="button" class="btn" data-action="child">↓ 子级</button>
    <button type="button" class="btn" data-action="reset">重新选择</button>
    <span class="p-depth" data-slot="depth"></span>
  </footer>
</aside>
<div class="dtl-toast" hidden></div>
`;

  // ---------- pick / render ----------
  function isPanelEvent(e, s) {
    const path = typeof e.composedPath === 'function' ? e.composedPath() : [];
    return path.includes(s.host) || path.includes(s.shadow);
  }
  function stop(e) {
    e.preventDefault();
    e.stopPropagation();
    e.stopImmediatePropagation();
  }
  function normalizePick(el) {
    // 从 svg 子图形 / span 等内部节点向上找到最近的交互元素（button / a[href] / role=button/tab/link / tabindex）
    let cur = el;
    for (let n = cur; n && n !== document.body && n !== document.documentElement; n = n.parentElement) {
      const tag = n.tagName.toLowerCase();
      const role = (n.getAttribute && n.getAttribute('role') || '').trim().toLowerCase().split(/\s+/)[0];
      const tabbable = n.hasAttribute && n.hasAttribute('tabindex') && Number(n.getAttribute('tabindex')) >= 0;
      if (tag === 'button' || (tag === 'a' && n.hasAttribute('href')) || ['button', 'tab', 'link'].includes(role) || tabbable) {
        return n;
      }
    }
    return cur;
  }
  function pickAt(x, y, s) {
    const list = document.elementsFromPoint ? document.elementsFromPoint(x, y) : [document.elementFromPoint(x, y)];
    for (const el of list) {
      if (!el) continue;
      if (el === s.host || el.id === 'dtl-root') continue;
      return normalizePick(el);
    }
    return null;
  }

  function evaluateFor(el, depth, s) {
    const ev = DTL.buildEvidence(el, depth);
    if (!ev) return null;
    const res = DTL.evaluate(ev, { userTerms: store.userTerms, bindings: store.bindings });
    ev.candidates = res.candidates;
    ev.designDecision = res.designDecision;
    s.evidence = ev;
    s.result = res;
    return ev;
  }

  function positionFor(s, el, result) {
    if (!el || !document.contains(el)) return;
    const r = el.getBoundingClientRect();
    const o = s.outline;
    o.style.display = 'block';
    o.style.left = `${r.left}px`;
    o.style.top = `${r.top}px`;
    o.style.width = `${Math.max(2, r.width)}px`;
    o.style.height = `${Math.max(2, r.height)}px`;
    o.classList.toggle('unknown', result.designDecision !== 'recognized');

    const sum = summarize(result);
    const chip = s.chip;
    chip.style.transform = '';
    chip.style.display = 'block';
    chip.innerHTML = `<span>${esc(sum.zh)}</span><span class="en"> · ${esc(sum.en)}</span>${sum.unknown ? '<span class="q">?</span>' : ''}`;
    const chipW = chip.offsetWidth || 160;
    const left = Math.min(Math.max(8, r.left), Math.max(8, window.innerWidth - chipW - 8));
    let top = r.top - 30;
    if (top < 8) top = Math.min(window.innerHeight - 30, r.bottom + 6);
    chip.style.left = `${left}px`;
    chip.style.top = `${top}px`;
  }

  function previewElement(s, el) {
    const ev = evaluateFor(el, 0, s);
    if (ev) positionFor(s, el, s.result);
  }

  function selectChain(s, idx) {
    if (!s.chain.length) return;
    if (isLivePending(s)) cancelPendingLive(s);
    s.chainIndex = Math.max(0, Math.min(s.chain.length - 1, idx));
    const el = s.chain[s.chainIndex];
    s.answer = null;
    s.answerSource = null;
    s.answerRaw = '';
    s.answerError = '';
    s.live = freshLive();
    resetRoundState(s);
    s.adoptedTermId = null;
    s.lastRequest = null;
    s.question = DEFAULT_QUESTION;
    const ev = evaluateFor(el, s.chainIndex, s);
    if (!ev) return;
    positionFor(s, el, s.result);
    renderPanel(s);
  }

  function lockElement(s, el) {
    s.lockedEl = el;
    s.chain = [];
    for (let n = el; n && n !== document.body && n !== document.documentElement; n = n.parentElement) s.chain.push(n);
    s.chainIndex = 0;
    selectChain(s, 0);
    s.panel.style.display = 'flex';
  }

  function stepParent(s) {
    if (!s.chain.length || s.chainIndex >= s.chain.length - 1) return;
    selectChain(s, s.chainIndex + 1);
  }
  function stepChild(s) {
    if (!s.chain.length || s.chainIndex <= 0) return;
    selectChain(s, s.chainIndex - 1);
  }

  // ---------- panel render ----------
  function renderPanel(s) {
    const ev = s.evidence;
    const res = s.result;
    if (!ev || !res) return;
    const q = name => s.shadow.querySelector(`[data-slot="${name}"]`);
    const p = ev.page;
    const siteLine = p.siteId
      ? `站点 <code>${esc(p.siteId)}</code> · 路由 <code>${esc(p.hashRoute || '—')}</code>`
      : `通用页面 <code>${esc(p.origin)}</code>`;
    q('identity').innerHTML = `<div class="ident"><code>&lt;${esc(ev.target.tag)}&gt;</code> ${
      ev.target.nameHint ? `· ${esc(ev.target.nameHint)}` : '· （无文字）'
    } · ${siteLine}</div>`;
    q('card').innerHTML = renderCard(s);
    q('actions').innerHTML = renderActions(s);
    q('agent').innerHTML = renderAgent(s);
    q('answer').innerHTML = renderAnswer(s);
    const storeSlot = q('store');
    if (storeSlot) storeSlot.innerHTML = renderStoreEntry(s);
    const depth = q('depth');
    if (depth) depth.textContent = s.chain.length ? `层级 ${s.chainIndex + 1}/${s.chain.length}` : '';
    const pb = s.shadow.querySelector('[data-action="parent"]');
    const cb = s.shadow.querySelector('[data-action="child"]');
    if (pb) pb.disabled = s.chainIndex >= s.chain.length - 1;
    if (cb) cb.disabled = s.chainIndex <= 0;
    updatePreview(s);
  }

  function renderCard(s) {
    const res = s.result;
    const pats = res.candidates.filter(c => c.kind === 'design-pattern');
    const els = res.candidates.filter(c => c.kind === 'element-semantics');
    const primary = primaryPattern(res);
    let html = '';
    if (primary) {
      const term = findTerm(primary.termId);
      const proj = primary.scope === 'project';
      html += `<div class="card primary">`;
      html += `<div class="term-line"><span class="term-zh">${esc(primary.labelZh)}</span><span class="term-en">${esc(primary.labelEn)}</span><span class="badge ${proj ? 'proj' : ''}">${proj ? '项目词' : '通用词'}</span></div>`;
      if (term) {
        html += `<p class="def">${esc(term.definition)}</p>`;
        if (term.aliases && term.aliases.length) html += `<p class="sub"><b>也叫：</b>${esc(term.aliases.join('、'))}</p>`;
        html += `<details open><summary>为什么这么叫</summary><p class="sub">${esc(term.why)}</p></details>`;
        if (term.confusedWith && term.confusedWith.length) {
          html += `<details><summary>容易混淆</summary><ul class="confused-list">${term.confusedWith
            .map(c => `<li><b>${esc(c.name)}${c.en ? `（${esc(c.en)}）` : ''}</b>：${esc(c.difference)}</li>`)
            .join('')}</ul></details>`;
        }
        html += `<p class="sub"><b>一句话跟 Agent 说：</b>${esc(term.describeForAgent)}</p>`;
        if (term.source && term.source.length) {
          html += `<p class="meta-line src">来源：${term.source
            .map(x => `<a href="${esc(x.url)}" target="_blank" rel="noreferrer">${esc(x.title)}</a>`)
            .join(' · ')}</p>`;
        }
      }
      html += `</div>`;
      if (els.length) {
        html += `<div class="cand">${els
          .map(
            c =>
              `<div class="row"><span class="c-name">元素语义：${esc(c.labelZh)} (${esc(c.labelEn)})</span><span class="conf ${confClass(c.confidence)}">${confLabel(c.confidence)}</span></div><div class="reason">${esc(c.reason)}</div>`,
          )
          .join('')}</div>`;
      }
    } else {
      const label = elementPrimary(res);
      html += `<div class="card unknown">`;
      html += `<div class="term-line"><span class="term-zh"><span class="q-badge">?</span> 设计用途待确认</span>${
        label ? `<span class="badge">元素语义：${esc(label.labelZh)} · ${esc(label.labelEn)}</span>` : ''
      }</div>`;
      html += `<p class="sub">${
        res.designDecision === 'ambiguous'
          ? '存在多个候选或证据不足；请核对候选，或点「复制给 Agent」去查证。'
          : '没有足够证据判断它的设计用途；可以问 Agent 或补充说明。'
      }</p></div>`;
      const all = [...pats, ...els];
      if (all.length) {
        html += `<div class="cands"><div class="cands-title">候选</div>${all
          .map(
            c =>
              `<div class="cand"><div class="row"><span class="c-name">${esc(c.labelZh)} <span class="term-en">${esc(c.labelEn)}</span></span><span class="conf ${confClass(c.confidence)}">${confLabel(c.confidence)}</span><span class="kind-tag">${c.kind === 'design-pattern' ? '设计用途' : '元素语义'}</span></div><div class="reason">${esc(c.reason)}</div></div>`,
          )
          .join('')}</div>`;
      }
    }
    return html;
  }

  function renderActions(s) {
    const sum = summarize(s.result);
    const term = sum.primary ? findTerm(sum.primary.termId) : null;
    if (!term) return '';
    return `<div class="row-btns"><button type="button" class="btn primary" data-action="copy-desc">复制给 Agent 的描述</button></div>`;
  }

  function makeRequestId() {
    const now = new Date();
    const ymd = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}${String(now.getDate()).padStart(2, '0')}`;
    store.reqCounter = (store.reqCounter || 0) + 1;
    const id = `req-${ymd}-${String(store.reqCounter).padStart(3, '0')}`;
    saveStore();
    return { id, createdAt: now.toISOString() };
  }

  function ensureRequest(s) {
    const exported = DTL.toExportedEvidence(s.evidence, s.options);
    const flags = DTL.privacyFlagsFor(exported, false);
    const key = JSON.stringify({ selection: exported, question: s.question });
    if (s.lastRequest && s.lastRequest.key === key) return s.lastRequest;
    const meta = makeRequestId();
    const request = {
      schemaVersion: '0.1',
      id: meta.id,
      createdAt: meta.createdAt,
      question: s.question,
      selection: exported,
      privacyFlags: flags,
    };
    s.lastRequest = { key, id: meta.id, request };
    return s.lastRequest;
  }

  function freshLive() {
    return { status: 'idle', requestId: null, answerId: null, interaction: null, error: '', request: null, parent: null };
  }
  function freshFollowUpForm() {
    return { draft: '', includeText: false, includeTitle: false, requestId: null, createdAt: null, error: '' };
  }
  function resetRoundState(s) {
    s.pickRound = null;
    s.followUpForm = freshFollowUpForm();
  }
  function bridgeCapabilities(s) {
    return s.bridge && Array.isArray(s.bridge.capabilities) ? s.bridge.capabilities : [];
  }
  function parseInteraction(raw) {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
    const out = {};
    if (Array.isArray(raw.choices)) {
      const choices = raw.choices
        .filter(c => c && typeof c === 'object' && typeof c.choiceId === 'string' && c.choiceId && typeof c.zh === 'string' && c.zh.trim())
        .slice(0, 3)
        .map(c => ({
          choiceId: c.choiceId,
          zh: c.zh.trim(),
          ...(typeof c.en === 'string' && c.en.trim() ? { en: c.en.trim() } : {}),
          ...(typeof c.detail === 'string' && c.detail.trim() ? { detail: c.detail.trim() } : {}),
          ...(typeof c.confidence === 'string' ? { confidence: c.confidence } : {}),
        }));
      if (choices.length) out.choices = choices;
    }
    if (raw.followUp && typeof raw.followUp === 'object' && !Array.isArray(raw.followUp)) {
      const f = raw.followUp;
      if (typeof f.followUpId === 'string' && f.followUpId && typeof f.question === 'string' && f.question.trim()) {
        out.followUp = {
          followUpId: f.followUpId,
          question: f.question.trim(),
          ...(typeof f.actionLabel === 'string' && f.actionLabel.trim() ? { actionLabel: f.actionLabel.trim() } : {}),
        };
      }
    }
    return out.choices || out.followUp ? out : null;
  }
  function choiceQuestion(choice) {
    return `我选了『${choice.zh}${choice.en ? `（${choice.en}）` : ''}』，请结合证据确认并说明怎么描述。`;
  }
  function followUpQuestion(followUp, answer) {
    return `追问：${followUp.question}\n我的回答：${answer.trim()}`;
  }
  function buildRoundRequest(s, target, question) {
    const exported = DTL.toExportedEvidence(s.evidence, {
      includeText: Boolean(target.includeText),
      includeTitle: Boolean(target.includeTitle),
    });
    const flags = DTL.privacyFlagsFor(exported, false);
    return {
      schemaVersion: '0.1',
      id: target.requestId,
      createdAt: target.createdAt,
      question,
      selection: exported,
      privacyFlags: flags,
    };
  }
  function currentRoundRequest(s) {
    if (s.pickRound) return buildRoundRequest(s, s.pickRound, s.pickRound.question);
    const it = s.live && s.live.interaction;
    if (it && it.followUp && s.followUpForm && s.followUpForm.draft.trim() && s.followUpForm.requestId) {
      return buildRoundRequest(s, s.followUpForm, followUpQuestion(it.followUp, s.followUpForm.draft));
    }
    return null;
  }
  function privacySummary(request) {
    if (!request) return '填写回答后显示本轮导出的脱敏信息。';
    const f = request.privacyFlags;
    return `本轮将导出：${f.containsPageText ? '含选中文字' : '不含页面文字'} · ${f.containsTitle ? '含标题' : '不含标题'} · 不含查询串 / 原始链接`;
  }
  function previewText(request) {
    return request ? DTL.buildMarkdown(request) : '（填写回答后显示预览）';
  }
  function refreshRoundPreview(s) {
    const request = currentRoundRequest(s);
    const pre = s.shadow.querySelector('[data-slot="round-preview"]');
    if (pre) pre.textContent = previewText(request);
    const meta = s.shadow.querySelector('[data-slot="round-privacy"]');
    if (meta) meta.textContent = privacySummary(request);
    const error = s.shadow.querySelector('[data-slot="round-error"]');
    if (error) {
      const message = s.pickRound ? s.pickRound.error : s.followUpForm && s.followUpForm.error;
      error.textContent = message || '';
      error.hidden = !message;
    }
  }
  function isLivePending(s) {
    return Boolean(s.live && (s.live.status === 'sending' || s.live.status === 'queued' || s.live.status === 'claimed'));
  }
  function liveStatusText(s) {
    switch (s.live && s.live.status) {
      case 'sending':
        return '正在发送请求…';
      case 'queued':
        return '请求已排队，等待 Agent 读取（在 Agent 会话里说「等下一条网页选区」）。';
      case 'claimed':
        return 'Agent 已领取请求，正在处理…';
      case 'answered':
        return '已收到 Agent 答复。';
      case 'cancelled':
        return '请求已取消。';
      case 'expired':
        return '请求已过期，可重新提问或复制请求。';
      case 'ignored':
        return '已忽略 Agent 建议。';
      case 'error':
        return s.live.error || '实时请求失败，可重试或复制请求。';
      default:
        return '';
    }
  }
  function bridgeStatusLabel(b) {
    switch (b && b.status) {
      case 'connected':
        return '已连接';
      case 'connecting':
        return '连接中…';
      case 'reconnecting':
        return '重连中…';
      case 'error':
        return '连接失败';
      default:
        return '未连接';
    }
  }
  function renderLiveBox(s) {
    const b = s.bridge || { status: 'unpaired' };
    const connected = Boolean(b.connected);
    const dotClass = connected ? 'on' : b.status === 'connecting' || b.status === 'reconnecting' ? 'warn' : b.status === 'error' ? 'err' : '';
    let html = `<div class="live-box">`;
    html += `<div class="live-head"><span class="live-dot ${dotClass}"></span><span>实时 Agent：${esc(bridgeStatusLabel(b))}</span>${
      b.sessionId ? `<code>${esc(String(b.sessionId).slice(0, 14))}</code>` : ''
    }</div>`;
    if (connected) {
      const pending = isLivePending(s);
      const asked = pending || (s.live && s.live.status === 'answered');
      html += `<div class="row-btns"><button type="button" class="btn primary" data-action="ask-live">${
        asked ? '重新问 Agent' : '问 Agent（实时）'
      }</button>${pending ? '<button type="button" class="btn" data-action="cancel-live">取消请求</button>' : ''}</div>`;
      if (s.live && s.live.status !== 'idle' && s.live.status !== 'error') html += `<p class="meta-line live-status">${esc(liveStatusText(s))}</p>`;
      if (s.live && s.live.error) html += `<p class="msg">${esc(s.live.error)}</p>`;
      html += `<div class="row-btns"><button type="button" class="btn small" data-action="bridge-disconnect">断开实时桥</button></div>`;
    } else {
      html += `<p class="meta-line">${
        b.status === 'connecting' || b.status === 'reconnecting'
          ? '正在连接本地 Agent 桥…'
          : '尚未配对本地桥；配对后可把当前选区实时发给 Agent，离线仍可复制请求。'
      }</p>`;
      html += `<div class="row-btns"><button type="button" class="btn" data-action="bridge-toggle">${
        s.bridgeForm.open ? '收起连接设置' : '连接 Agent 桥'
      }</button></div>`;
      if (s.bridgeForm.open) {
        const urlVal = s.bridgeForm.url || b.url || b.defaultUrl || 'ws://127.0.0.1:17321';
        html += `<input class="q-input bridge-input" data-field="bridgeUrl" placeholder="ws://127.0.0.1:17321" value="${esc(urlVal)}">`;
        html += `<input class="q-input bridge-input" data-field="bridgeToken" placeholder="本地桥提供的配对码" value="${esc(s.bridgeForm.token || '')}">`;
        html += `<div class="row-btns"><button type="button" class="btn primary" data-action="bridge-pair">配对并连接</button></div>`;
        html += `<p class="meta-line">仅连接本机回环地址；配对成功后使用恢复凭证重连，配对码不写入日志。</p>`;
      }
      if (b.lastError) html += `<p class="msg">${esc(b.lastError)}</p>`;
      if (s.live && s.live.error) html += `<p class="msg">${esc(s.live.error)}</p>`;
      else if (s.live && s.live.status !== 'idle') html += `<p class="meta-line live-status">${esc(liveStatusText(s))}</p>`;
    }
    html += `</div>`;
    return html;
  }

  function renderAgent(s) {
    const readout = ensureRequest(s).request;
    updatePreviewCache(s);
    const flags = readout.privacyFlags;
    return `<div class="agent-box">
  <div class="agent-title">问 Agent（实时）</div>
  ${renderLiveBox(s)}
  <hr class="sep">
  <div class="agent-title">复制给 Agent（离线兜底）</div>
  <label class="check"><input type="checkbox" data-option="includeText" ${s.options.includeText ? 'checked' : ''}> 包含选中文字（名称 / 摘录）</label>
  <label class="check"><input type="checkbox" data-option="includeTitle" ${s.options.includeTitle ? 'checked' : ''}> 包含页面标题</label>
  <textarea class="q-input" data-field="question" placeholder="你想问 Agent 什么？">${esc(s.question)}</textarea>
  <p class="meta-line" data-slot="privacy">将导出：${flags.containsPageText ? '含选中文字' : '不含页面文字'} · ${flags.containsTitle ? '含标题' : '不含标题'} · 不含查询串 / 原始链接</p>
  <details><summary>预览将复制的内容</summary><pre class="preview">${esc(DTL.buildMarkdown(readout))}</pre></details>
  <div class="row-btns">
    <button type="button" class="btn" data-action="copy-md">复制给 Agent（Markdown）</button>
    <button type="button" class="btn" data-action="copy-json">复制 JSON</button>
  </div>
</div>`;
  }

  function updatePreviewCache(s) {
    /* kept for readability: ensureRequest stores readout in s.lastRequest */
  }

  function renderStoreEntry() {
    return `<div class="store-line"><button type="button" class="btn small" data-action="open-options">管理本地词条</button><span class="meta-line">已采用 ${store.userTerms.length} 条 · 绑定 ${store.bindings.length} 条</span></div>`;
  }

  function updatePreview(s) {
    const pre = s.shadow.querySelector('.preview');
    const meta = s.shadow.querySelector('[data-slot="privacy"]');
    if (!pre) return;
    try {
      const readout = ensureRequest(s).request;
      pre.textContent = DTL.buildMarkdown(readout);
      if (meta) {
        const f = readout.privacyFlags;
        meta.textContent = `将导出：${f.containsPageText ? '含选中文字' : '不含页面文字'} · ${f.containsTitle ? '含标题' : '不含标题'} · 不含查询串 / 原始链接`;
      }
    } catch {
      /* ignore */
    }
  }

  function renderAnswerCard(s, a) {
    const v = a.verdict || {};
    const vc = v.confidence === 'high' ? 'high' : v.confidence === 'medium' ? 'medium' : 'low';
    let html = `<div class="card">`;
    html += `<div class="term-line"><b>Agent 判断：</b>${esc(v.zh || '')} <span class="term-en">${esc(v.en || '')}</span> <span class="conf ${vc}">${esc(
      v.confidence || 'unknown',
    )}</span></div>`;
    if (Array.isArray(a.observedFacts) && a.observedFacts.length) {
      html += `<details><summary>观察到的事实</summary><ul class="confused-list">${a.observedFacts
        .map(f => `<li>${esc(f)}</li>`)
        .join('')}</ul></details>`;
    }
    if (a.explanation) html += `<p class="sub">${esc(a.explanation)}</p>`;
    if (Array.isArray(a.sources) && a.sources.length) {
      html += `<p class="meta-line src">来源：${a.sources
        .map(x => `<a href="${esc(x.url)}" target="_blank" rel="noreferrer">${esc(x.title)}</a>`)
        .join(' · ')}</p>`;
    }
    const t = a.suggestedTermEntry;
    if (t) {
      html += `<div class="card primary" style="margin-top:6px"><div class="term-line"><span class="term-zh">${esc(t.zh)}</span><span class="term-en">${esc(t.en)}</span><span class="badge proj">建议新词条</span></div><p class="sub">${esc(
        t.definition || '',
      )}</p>`;
      if (s.adoptedTermId === t.id) {
        html += `<p class="sub ok">已采用：再次指到同元素时会命中这个本地词条。</p>`;
      } else {
        html += `<div class="row-btns"><button type="button" class="btn primary" data-action="adopt">采用为新词条</button><button type="button" class="btn" data-action="ignore">忽略</button></div>`;
      }
      html += `</div>`;
    } else {
      html += `<p class="meta-line">Agent 未提出新词条建议；结果直接展示。</p>`;
    }
    html += `</div>`;
    return html;
  }

  function renderInteraction(s) {
    const it = s.live && s.live.interaction;
    if (!it || !s.live || !s.live.answerId || !s.live.requestId) return '';
    const caps = bridgeCapabilities(s);
    const hasChoices = Boolean(it.choices && it.choices.length && caps.includes('choices'));
    const hasFollowUp = Boolean(it.followUp && caps.includes('followUp'));
    let html = '';
    if (hasChoices) {
      if (s.pickRound) {
        const request = currentRoundRequest(s);
        html += `<div class="round-box">
  <div class="agent-title">第二轮确认（会作为新请求发送）</div>
  <p class="sub"><b>问题：</b>${esc(s.pickRound.question)}</p>
  <label class="check"><input type="checkbox" data-round-option="includeText" ${s.pickRound.includeText ? 'checked' : ''}> 包含选中文字（本轮）</label>
  <label class="check"><input type="checkbox" data-round-option="includeTitle" ${s.pickRound.includeTitle ? 'checked' : ''}> 包含页面标题（本轮）</label>
  <p class="meta-line" data-slot="round-privacy">${esc(privacySummary(request))}</p>
  <details><summary>预览第二轮请求</summary><pre class="preview" data-slot="round-preview">${esc(previewText(request))}</pre></details>
  <p class="msg" data-slot="round-error" ${s.pickRound.error ? '' : 'hidden'}>${esc(s.pickRound.error || '')}</p>
  <div class="row-btns"><button type="button" class="btn primary" data-action="send-round">发送第二轮</button><button type="button" class="btn" data-action="cancel-round">取消</button></div>
</div>`;
      } else {
        html += `<div class="round-box"><div class="agent-title">Agent 给出候选（点一个继续追问，不会自动改词库）</div><div class="row-btns">${it.choices
          .map(
            c =>
              `<button type="button" class="btn choice-btn" data-action="pick-choice" data-choice-id="${esc(c.choiceId)}" title="${esc(c.detail || '')}">${esc(c.zh)}${
                c.en ? `<span class="term-en">${esc(c.en)}</span>` : ''
              }</button>`,
          )
          .join('')}</div>${
          it.choices.some(c => c.detail)
            ? `<p class="meta-line">${esc(it.choices.map(c => c.detail).filter(Boolean).join('；'))}</p>`
            : ''
        }</div>`;
      }
    }
    if (hasFollowUp && !s.pickRound) {
      const f = s.followUpForm;
      const request = currentRoundRequest(s);
      html += `<div class="round-box">
  <div class="agent-title">Agent 追问</div>
  <p class="sub">${esc(it.followUp.question)}</p>
  <textarea class="q-input" data-field="roundAnswer" placeholder="你的回答（会写入下一轮问题）">${esc(f.draft)}</textarea>
  <label class="check"><input type="checkbox" data-round-option="includeText" ${f.includeText ? 'checked' : ''}> 包含选中文字（本轮）</label>
  <label class="check"><input type="checkbox" data-round-option="includeTitle" ${f.includeTitle ? 'checked' : ''}> 包含页面标题（本轮）</label>
  <p class="meta-line" data-slot="round-privacy">${esc(privacySummary(request))}</p>
  <details><summary>预览第二轮请求</summary><pre class="preview" data-slot="round-preview">${esc(previewText(request))}</pre></details>
  <p class="msg" data-slot="round-error" ${f.error ? '' : 'hidden'}>${esc(f.error || '')}</p>
  <div class="row-btns"><button type="button" class="btn primary" data-action="send-followup" ${f.draft.trim() ? '' : 'disabled'}>发送第二轮</button></div>
</div>`;
    }
    if (!hasChoices && !hasFollowUp && (it.choices || it.followUp)) {
      html += `<p class="meta-line">本地桥未启用 choices / followUp 交互，本次只展示基础答复。</p>`;
    }
    return html;
  }

  function renderAnswer(s) {
    let html = `<div class="answer-box">`;
    if (s.answerSource === 'live' && s.answer) {
      html += `<div class="agent-title">Agent 实时回答</div>`;
      html += renderAnswerCard(s, s.answer);
      if (s.live && s.live.status === 'answered') html += renderInteraction(s);
      html += `<div class="row-btns"><button type="button" class="btn small" data-action="clear-live-answer">清除实时回答</button></div>`;
    }
    html += `<div class="agent-title">已得到 Agent 答案？粘贴 JSON</div>
  <textarea class="paste" data-field="answer" placeholder='{"schemaVersion":"0.1","requestId":"…",…}'>${esc(s.answerRaw || '')}</textarea>
  <div class="row-btns">
    <button type="button" class="btn" data-action="import-answer">导入答案</button>
    ${s.answerSource === 'manual' && s.answer ? `<button type="button" class="btn" data-action="clear-answer">清除</button>` : ''}
  </div>`;
    if (s.answerError) html += `<p class="msg">${esc(s.answerError)}</p>`;
    if (s.answerSource === 'manual' && s.answer) html += renderAnswerCard(s, s.answer);
    html += `</div>`;
    return html;
  }

  function rerenderAnswer(s) {
    const slot = s.shadow.querySelector('[data-slot="answer"]');
    if (slot) slot.innerHTML = renderAnswer(s);
  }

  function toast(s, msg) {
    const el = s.shadow.querySelector('.dtl-toast');
    if (!el) return;
    el.textContent = msg;
    el.hidden = false;
    clearTimeout(s.toastTimer);
    s.toastTimer = setTimeout(() => {
      if (session === s) el.hidden = true;
    }, 1700);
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
        (document.body || document.documentElement).appendChild(ta);
        ta.select();
        const ok = document.execCommand('copy');
        ta.remove();
        return ok;
      } catch {
        return false;
      }
    }
  }

  // ---------- live bridge ----------
  async function sendBridgeMsg(msg) {
    try {
      return await chrome.runtime.sendMessage(msg);
    } catch (err) {
      return { ok: false, error: err && err.message ? err.message : String(err) };
    }
  }
  function rerenderAgent(s) {
    if (!s.evidence) return;
    const slot = s.shadow && s.shadow.querySelector('[data-slot="agent"]');
    if (slot) slot.innerHTML = renderAgent(s);
  }
  function rerenderAgentAndAnswer(s) {
    if (!s.evidence) return;
    rerenderAgent(s);
    rerenderAnswer(s);
  }
  function cancelPendingLive(s) {
    if (!isLivePending(s)) return;
    const rid = s.live.requestId;
    if (rid) sendBridgeMsg({ type: 'DTL_BRIDGE_CANCEL', requestId: rid });
  }
  function resetLiveForNewRequest(s) {
    if (s.live && s.live.status !== 'idle') cancelPendingLive(s);
    s.live = freshLive();
    resetRoundState(s);
    if (s.answerSource === 'live') {
      s.answer = null;
      s.answerSource = null;
      s.adoptedTermId = null;
    }
  }
  function handleBridgeState(s, next) {
    const prev = s.bridge || {};
    s.bridge = { ...prev, ...(next || {}) };
    if (!s.bridgeForm.url) s.bridgeForm.url = s.bridge.url || s.bridge.defaultUrl || '';
    if (s.bridge.connected) s.bridgeForm.token = '';
    const becameConnected = !prev.connected && s.bridge.connected;
    if (becameConnected && isLivePending(s) && s.live.request) {
      sendBridgeMsg({
        type: 'DTL_BRIDGE_SUBMIT',
        request: s.live.request,
        ...(s.live.parent ? { parent: s.live.parent } : {}),
      });
    }
    rerenderAgentAndAnswer(s);
  }
  async function refreshBridgeState(s) {
    const res = await sendBridgeMsg({ type: 'DTL_BRIDGE_GET_STATE' });
    if (session !== s) return;
    if (res && res.ok && res.state) handleBridgeState(s, res.state);
  }
  async function submitLive(s) {
    if (isLivePending(s)) cancelPendingLive(s);
    if (s.live && s.live.status !== 'idle') s.lastRequest = null;
    const req = ensureRequest(s).request;
    s.live = { ...freshLive(), status: 'sending', requestId: req.id, request: req };
    s.answer = null;
    s.answerSource = null;
    s.answerError = '';
    s.adoptedTermId = null;
    resetRoundState(s);
    rerenderAgentAndAnswer(s);
    const res = await sendBridgeMsg({ type: 'DTL_BRIDGE_SUBMIT', request: req });
    if (session !== s) return;
    if (!res || !res.ok) {
      s.live.status = 'error';
      s.live.error = (res && res.error) || '实时桥不可用，可改用复制请求';
      s.live.requestId = null;
      s.live.request = null;
      rerenderAgentAndAnswer(s);
    }
  }

  function pickChoice(s, choiceId) {
    const it = s.live && s.live.interaction;
    if (!it || !it.choices || !s.live.requestId || !s.live.answerId) return;
    if (!bridgeCapabilities(s).includes('choices')) return;
    const choice = it.choices.find(c => c.choiceId === choiceId);
    if (!choice) return;
    const meta = makeRequestId();
    s.pickRound = {
      choiceId: choice.choiceId,
      parent: { requestId: s.live.requestId, answerId: s.live.answerId, choiceId: choice.choiceId },
      question: choiceQuestion(choice),
      includeText: false,
      includeTitle: false,
      requestId: meta.id,
      createdAt: meta.createdAt,
      error: '',
    };
    rerenderAnswer(s);
  }

  async function submitRoundRequest(s, request, parent) {
    if (isLivePending(s)) cancelPendingLive(s);
    s.live = { ...freshLive(), status: 'sending', requestId: request.id, request, parent };
    s.answer = null;
    s.answerSource = null;
    s.answerError = '';
    s.adoptedTermId = null;
    resetRoundState(s);
    rerenderAgentAndAnswer(s);
    const res = await sendBridgeMsg({ type: 'DTL_BRIDGE_SUBMIT', request, parent });
    if (session !== s) return;
    if (!res || !res.ok) {
      s.live.status = 'error';
      s.live.error = (res && res.error) || '实时桥不可用，可改用复制请求';
      s.live.requestId = null;
      s.live.request = null;
      s.live.parent = null;
      rerenderAgentAndAnswer(s);
    }
  }

  async function sendChoiceRound(s) {
    const r = s.pickRound;
    if (!r) return;
    if (r.question.length > 4096) {
      r.error = '第二轮问题超过 4096 字符';
      rerenderAnswer(s);
      return;
    }
    const request = buildRoundRequest(s, r, r.question);
    await submitRoundRequest(s, request, r.parent);
  }

  async function sendFollowUpRound(s) {
    const it = s.live && s.live.interaction;
    if (!it || !it.followUp) return;
    const f = s.followUpForm;
    const answer = f.draft.trim();
    if (!answer) {
      f.error = '请先填写你的回答';
      rerenderAnswer(s);
      return;
    }
    const question = followUpQuestion(it.followUp, answer);
    if (question.length > 4096) {
      f.error = '第二轮问题超过 4096 字符，请精简回答';
      rerenderAnswer(s);
      return;
    }
    if (!f.requestId) {
      const meta = makeRequestId();
      f.requestId = meta.id;
      f.createdAt = meta.createdAt;
    }
    const request = buildRoundRequest(s, f, question);
    const parent = { requestId: s.live.requestId, answerId: s.live.answerId, followUpId: it.followUp.followUpId };
    await submitRoundRequest(s, request, parent);
  }
  async function cancelLive(s) {
    if (!isLivePending(s)) return;
    cancelPendingLive(s);
    s.live.status = 'cancelled';
    s.live.requestId = null;
    s.live.request = null;
    s.live.answerId = null;
    s.live.interaction = null;
    s.live.parent = null;
    s.live.error = '';
    resetRoundState(s);
    rerenderAgentAndAnswer(s);
  }
  async function pairBridge(s) {
    const url = String(s.bridgeForm.url || s.bridge.defaultUrl || 'ws://127.0.0.1:17321').trim();
    const token = String(s.bridgeForm.token || '').trim();
    if (!token) {
      s.bridge = { ...s.bridge, lastError: '请输入本地桥提供的配对码' };
      rerenderAgent(s);
      return;
    }
    s.bridgeForm.url = url;
    s.bridge = { ...s.bridge, status: 'connecting', lastError: '' };
    rerenderAgent(s);
    const res = await sendBridgeMsg({ type: 'DTL_BRIDGE_PAIR', url, pairingToken: token });
    if (session !== s) return;
    if (res && res.ok === false) {
      s.bridge = { ...s.bridge, status: 'error', lastError: res.error || '配对失败' };
      rerenderAgentAndAnswer(s);
      return;
    }
    if (res && res.state) handleBridgeState(s, res.state);
  }
  async function disconnectBridge(s) {
    if (isLivePending(s)) cancelPendingLive(s);
    s.live = freshLive();
    resetRoundState(s);
    if (s.answerSource === 'live') {
      s.answer = null;
      s.answerSource = null;
      s.adoptedTermId = null;
    }
    const res = await sendBridgeMsg({ type: 'DTL_BRIDGE_DISCONNECT' });
    if (session !== s) return;
    s.bridgeForm.open = true;
    s.bridgeForm.token = '';
    if (res && res.state) handleBridgeState(s, res.state);
    else rerenderAgentAndAnswer(s);
  }
  function handleBridgeStatus(s, msg) {
    if (!s.live || msg.requestId !== s.live.requestId) return;
    if (!['queued', 'claimed', 'answered', 'cancelled', 'expired'].includes(msg.state)) return;
    s.live.status = msg.state;
    if (msg.state === 'cancelled' || msg.state === 'expired') {
      s.live.requestId = null;
      s.live.request = null;
    }
    rerenderAgentAndAnswer(s);
  }
  function handleBridgeAnswer(s, msg) {
    if (!s.live || msg.requestId !== s.live.requestId) return;
    const answer = msg.answer;
    const v = DTL.validateAnswer(answer);
    if (!v.ok) {
      s.live.status = 'error';
      s.live.error = `Agent 答案校验失败：${v.errors.join('；')}`;
      s.live.requestId = null;
      s.live.request = null;
      rerenderAgentAndAnswer(s);
      return;
    }
    if (answer.requestId !== msg.requestId) {
      s.live.status = 'error';
      s.live.error = `requestId 不匹配（当前请求 ${s.live.requestId}，答案是 ${answer.requestId}）`;
      s.live.requestId = null;
      s.live.request = null;
      rerenderAgentAndAnswer(s);
      return;
    }
    sendBridgeMsg({ type: 'DTL_BRIDGE_ACK', requestId: msg.requestId, answerId: msg.answerId });
    const duplicate = s.live.answerId === msg.answerId && s.answerSource === 'live' && s.answer;
    const interaction = parseInteraction(msg.interaction);
    s.live.status = 'answered';
    s.live.answerId = msg.answerId;
    s.live.error = '';
    if (!duplicate) {
      resetRoundState(s);
      s.live.interaction = interaction;
      if (interaction && interaction.followUp && bridgeCapabilities(s).includes('followUp')) {
        const meta = makeRequestId();
        s.followUpForm.requestId = meta.id;
        s.followUpForm.createdAt = meta.createdAt;
      }
    } else if (msg.interaction !== undefined) {
      s.live.interaction = interaction;
    }
    s.answer = answer;
    s.answerSource = 'live';
    s.answerError = '';
    if (!duplicate) s.adoptedTermId = null;
    rerenderAgentAndAnswer(s);
    if (!duplicate) toast(s, '已收到 Agent 答复');
  }
  function handleBridgeError(s, msg) {
    if (msg.requestId && (!s.live || msg.requestId !== s.live.requestId)) return;
    const text = `${msg.code || 'ERROR'}: ${msg.message || '实时桥返回错误'}`;
    if (s.live && (s.live.requestId || isLivePending(s))) {
      s.live.status = 'error';
      s.live.error = text;
      s.live.requestId = null;
      s.live.request = null;
    } else {
      s.bridge = { ...s.bridge, lastError: text };
    }
    rerenderAgentAndAnswer(s);
  }

  // ---------- actions ----------
  function handleAction(s, action, btn) {
    if (action === 'exit') return deactivate();
    if (action === 'parent') return stepParent(s);
    if (action === 'child') return stepChild(s);
    if (action === 'reset') {
      if (isLivePending(s)) cancelPendingLive(s);
      s.lockedEl = null;
      s.chain = [];
      s.chainIndex = 0;
      s.answer = null;
      s.answerSource = null;
      s.answerRaw = '';
      s.answerError = '';
      s.live = freshLive();
      resetRoundState(s);
      s.adoptedTermId = null;
      s.lastRequest = null;
      s.panel.style.display = 'none';
      return;
    }
    if (action === 'copy-desc') {
      const sum = summarize(s.result);
      const term = sum.primary ? findTerm(sum.primary.termId) : null;
      if (!term) return;
      const ev = s.evidence;
      const where = ev.page.siteId
        ? `${ev.page.siteId}${ev.page.hashRoute ? ' ' + ev.page.hashRoute : ''}`
        : ev.page.origin;
      const text = `${term.zh}（${term.en}）：${term.definition}\n位置：${where}\n一句话：${term.describeForAgent}`;
      copyText(text).then(ok => toast(s, ok ? '已复制描述' : '复制失败'));
      return;
    }
    if (action === 'copy-md') {
      const req = ensureRequest(s).request;
      copyText(DTL.buildMarkdown(req)).then(ok => toast(s, ok ? '已复制 Markdown 请求' : '复制失败'));
      return;
    }
    if (action === 'copy-json') {
      const req = ensureRequest(s).request;
      copyText(JSON.stringify(req, null, 2)).then(ok => toast(s, ok ? '已复制 JSON 请求' : '复制失败'));
      return;
    }
    if (action === 'import-answer') return importAnswer(s);
    if (action === 'clear-answer') {
      if (s.answerSource === 'manual') {
        s.answer = null;
        s.answerSource = null;
        s.adoptedTermId = null;
      }
      s.answerError = '';
      rerenderAnswer(s);
      return;
    }
    if (action === 'ask-live') return submitLive(s);
    if (action === 'cancel-live') return cancelLive(s);
    if (action === 'pick-choice') {
      if (btn && btn.dataset.choiceId) pickChoice(s, btn.dataset.choiceId);
      return;
    }
    if (action === 'cancel-round') {
      s.pickRound = null;
      rerenderAnswer(s);
      return;
    }
    if (action === 'send-round') return sendChoiceRound(s);
    if (action === 'send-followup') return sendFollowUpRound(s);
    if (action === 'bridge-toggle') {
      s.bridgeForm.open = !s.bridgeForm.open;
      if (s.bridgeForm.open && !s.bridgeForm.url) {
        s.bridgeForm.url = s.bridge.url || s.bridge.defaultUrl || 'ws://127.0.0.1:17321';
      }
      rerenderAgent(s);
      return;
    }
    if (action === 'bridge-pair') return pairBridge(s);
    if (action === 'bridge-disconnect') return disconnectBridge(s);
    if (action === 'open-options') {
      sendBridgeMsg({ type: 'DTL_OPEN_OPTIONS' }).then(res => {
        if (!res || !res.ok) toast(s, '无法打开本地词条管理');
      });
      return;
    }
    if (action === 'clear-live-answer') {
      if (s.answerSource === 'live') {
        s.answer = null;
        s.answerSource = null;
        s.adoptedTermId = null;
      }
      if (s.live.status === 'answered' || s.live.status === 'ignored') s.live.status = 'idle';
      s.live.answerId = null;
      s.live.interaction = null;
      resetRoundState(s);
      rerenderAgentAndAnswer(s);
      return;
    }
    if (action === 'adopt') return adoptAnswer(s);
    if (action === 'ignore') {
      const wasLive = s.answerSource === 'live';
      s.answer = null;
      s.answerSource = null;
      s.answerError = '';
      s.adoptedTermId = null;
      if (wasLive) {
        s.live.status = 'ignored';
        s.live.interaction = null;
        resetRoundState(s);
      }
      rerenderAgentAndAnswer(s);
      toast(s, '已忽略 Agent 建议');
      return;
    }
  }

  function importAnswer(s) {
    const ta = s.shadow.querySelector('[data-field="answer"]');
    const raw = ta ? ta.value : s.answerRaw;
    s.answerRaw = raw;
    let obj;
    try {
      obj = JSON.parse(raw);
    } catch (err) {
      s.answerError = `不是合法 JSON：${err && err.message ? err.message : err}`;
      if (s.answerSource === 'manual') s.answer = null;
      rerenderAnswer(s);
      return;
    }
    const v = DTL.validateAnswer(obj);
    if (!v.ok) {
      s.answerError = `结构校验失败：${v.errors.join('；')}`;
      if (s.answerSource === 'manual') s.answer = null;
      rerenderAnswer(s);
      return;
    }
    const wrap = ensureRequest(s);
    if (obj.requestId !== wrap.id) {
      s.answerError = `requestId 不匹配（当前请求 ${wrap.id}，答案是 ${obj.requestId}）`;
      if (s.answerSource === 'manual') s.answer = null;
      rerenderAnswer(s);
      return;
    }
    s.answerError = '';
    s.answer = obj;
    s.answerSource = 'manual';
    s.adoptedTermId = null;
    if (s.live.status === 'answered') {
      s.live.status = 'idle';
      s.live.answerId = null;
      s.live.interaction = null;
      resetRoundState(s);
    }
    rerenderAnswer(s);
  }

  function adoptAnswer(s) {
    const a = s.answer;
    const t = a && a.suggestedTermEntry;
    if (!t) return;
    const entry = {
      schemaVersion: '0.1',
      ...t,
      aliases: Array.isArray(t.aliases) ? t.aliases : [],
      confusedWith: Array.isArray(t.confusedWith) ? t.confusedWith : [],
      source: Array.isArray(t.source) ? t.source : [],
      status: 'user-confirmed',
      updatedAt: new Date().toISOString(),
    };
    const i = store.userTerms.findIndex(x => x.id === entry.id);
    if (i >= 0) store.userTerms[i] = entry;
    else store.userTerms.push(entry);
    const ev = s.evidence;
    const binding = {
      termId: entry.id,
      siteId: ev.page.siteId,
      hashRoute: ev.page.hashRoute,
      pageKey: `${ev.page.origin}${ev.page.path}`,
      anchor: { tag: ev.target.tag, explicitRole: ev.target.explicitRole, nameHint: ev.target.nameHint || null },
    };
    store.bindings = store.bindings.filter(
      b =>
        !(
          b &&
          b.termId === binding.termId &&
          (b.siteId ?? null) === (binding.siteId ?? null) &&
          (b.hashRoute ?? null) === (binding.hashRoute ?? null) &&
          (b.pageKey ?? null) === (binding.pageKey ?? null) &&
          b.anchor &&
          b.anchor.tag === binding.anchor.tag &&
          (b.anchor.nameHint ?? null) === (binding.anchor.nameHint ?? null)
        ),
    );
    store.bindings.push(binding);
    saveStore();
    s.adoptedTermId = entry.id;
    const res = DTL.evaluate(ev, { userTerms: store.userTerms, bindings: store.bindings });
    ev.candidates = res.candidates;
    ev.designDecision = res.designDecision;
    s.result = res;
    s.lastRequest = null;
    positionFor(s, s.lockedEl, s.result);
    renderPanel(s);
    toast(s, `已采用词条：${entry.zh}`);
  }

  // ---------- listeners ----------
  function listen(s, target, type, fn, capture = true, passive = false) {
    const opts = passive ? { capture, passive: true } : capture;
    target.addEventListener(type, fn, opts);
    s.listeners.push([target, type, fn, opts]);
  }

  function connectPanel(s) {
    try {
      const port = chrome.runtime.connect({ name: 'dtl-panel' });
      s.panelPort = port;
      port.onDisconnect.addListener(() => {
        // Reading lastError prevents warnings after the extension is reloaded.
        void chrome.runtime.lastError;
        if (session === s && s.panelPort === port) {
          s.panelPort = null;
          s.panelRetry = setTimeout(() => connectPanel(s), 1000);
        }
      });
    } catch {
      // Keep selection and copy mode available if the extension context was invalidated.
    }
  }

  function activate() {
    if (session) return;
    const host = document.createElement('div');
    host.id = 'dtl-root';
    host.style.cssText = 'all: initial; position: fixed; inset: 0; z-index: 2147483647; pointer-events: none;';
    const shadow = host.attachShadow({ mode: 'open' });
    shadow.innerHTML = TEMPLATE;
    (document.documentElement || document.body).appendChild(host);

    const s = {
      host,
      shadow,
      outline: shadow.querySelector('.dtl-outline'),
      chip: shadow.querySelector('.dtl-chip'),
      panel: shadow.querySelector('.dtl-panel'),
      toastEl: shadow.querySelector('.dtl-toast'),
      lockedEl: null,
      chain: [],
      chainIndex: 0,
      hoverEl: null,
      evidence: null,
      result: null,
      options: { includeText: false, includeTitle: false },
      question: DEFAULT_QUESTION,
      lastRequest: null,
      answer: null,
      answerSource: null,
      answerRaw: '',
      answerError: '',
      adoptedTermId: null,
      live: freshLive(),
      pickRound: null,
      followUpForm: freshFollowUpForm(),
      bridge: {
        configured: false,
        paired: false,
        connected: false,
        status: 'unknown',
        url: '',
        defaultUrl: 'ws://127.0.0.1:17321',
        sessionId: null,
        lastError: '',
      },
      bridgeForm: { open: false, url: '', token: '' },
      prevCursor: document.documentElement.style.cursor || '',
      listeners: [],
      toastTimer: 0,
    };
    session = s;
    document.documentElement.style.cursor = 'crosshair';
    connectPanel(s);
    refreshBridgeState(s);
    loadStore().then(() => {
      if (session === s && s.lockedEl && document.contains(s.lockedEl)) selectChain(s, s.chainIndex);
    });

    listen(s, window, 'pointermove', e => {
      if (isPanelEvent(e, s) || s.lockedEl) return;
      const el = pickAt(e.clientX, e.clientY, s);
      if (!el || el === s.hoverEl) return;
      s.hoverEl = el;
      previewElement(s, el);
    }, true, true);

    const onPickDown = e => {
      if (isPanelEvent(e, s)) return;
      if (e.button !== undefined && e.button !== 0) return;
      stop(e);
      const el = pickAt(e.clientX, e.clientY, s);
      if (el) lockElement(s, el);
    };
    listen(s, window, 'pointerdown', onPickDown, true);
    listen(s, window, 'mousedown', e => { if (!isPanelEvent(e, s)) e.preventDefault(); }, true);
    listen(s, window, 'click', e => { if (!isPanelEvent(e, s)) stop(e); }, true);
    listen(s, window, 'dblclick', e => { if (!isPanelEvent(e, s)) stop(e); }, true);
    listen(s, window, 'auxclick', e => { if (!isPanelEvent(e, s)) stop(e); }, true);

    listen(s, window, 'keydown', e => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        deactivate();
        return;
      }
      if (isPanelEvent(e, s)) return;
      if (e.key === 'ArrowUp' && s.lockedEl) {
        e.preventDefault();
        e.stopPropagation();
        stepParent(s);
      } else if (e.key === 'ArrowDown' && s.lockedEl) {
        e.preventDefault();
        e.stopPropagation();
        stepChild(s);
      }
    }, true);

    const reposition = () => {
      if (session !== s) return;
      const el = s.lockedEl || s.hoverEl;
      if (el && s.result && document.contains(el)) positionFor(s, el, s.result);
    };
    listen(s, window, 'scroll', reposition, true, true);
    listen(s, window, 'resize', reposition, true, true);

    listen(s, window, 'hashchange', () => {
      if (session !== s) return;
      if (s.lockedEl && document.contains(s.lockedEl)) {
        selectChain(s, s.chainIndex);
        return;
      }
      // SPA 路由切换后原元素可能已卸载：清理旧选区与浮层，等用户重新指选
      if (isLivePending(s)) cancelPendingLive(s);
      s.lockedEl = null;
      s.chain = [];
      s.chainIndex = 0;
      s.hoverEl = null;
      s.answer = null;
      s.answerSource = null;
      s.answerError = '';
      s.live = freshLive();
      resetRoundState(s);
      s.lastRequest = null;
      s.adoptedTermId = null;
      s.panel.style.display = 'none';
      s.outline.style.display = 'none';
      s.chip.style.display = 'none';
    }, false);

    shadow.addEventListener('click', e => {
      const btn = e.target && e.target.closest ? e.target.closest('[data-action]') : null;
      if (!btn) return;
      e.preventDefault();
      handleAction(s, btn.dataset.action, btn);
    });

    shadow.addEventListener('change', e => {
      const t = e.target;
      if (!t || !t.dataset) return;
      if (t.dataset.roundOption) {
        const target = s.pickRound || s.followUpForm;
        if (target) {
          target[t.dataset.roundOption] = Boolean(t.checked);
          refreshRoundPreview(s);
        }
      } else if (t.dataset.option) {
        resetLiveForNewRequest(s);
        s.options[t.dataset.option] = Boolean(t.checked);
        rerenderAgentAndAnswer(s);
      } else if (t.dataset.field === 'question') {
        if (t.value !== s.question) {
          resetLiveForNewRequest(s);
          s.question = t.value;
          updatePreview(s);
          rerenderAnswer(s);
        }
      }
    });

    shadow.addEventListener('input', e => {
      const t = e.target;
      if (!t || !t.dataset) return;
      if (t.dataset.field === 'answer') s.answerRaw = t.value;
      else if (t.dataset.field === 'roundAnswer') {
        if (s.followUpForm) {
          s.followUpForm.draft = t.value;
          s.followUpForm.error = '';
          const btn = s.shadow.querySelector('[data-action="send-followup"]');
          if (btn) btn.disabled = !t.value.trim();
          refreshRoundPreview(s);
        }
      } else if (t.dataset.field === 'question') {
        if (t.value !== s.question && s.live.status !== 'idle') {
          if (isLivePending(s)) cancelPendingLive(s);
          s.live = freshLive();
          if (s.answerSource === 'live') {
            s.answer = null;
            s.answerSource = null;
            s.adoptedTermId = null;
          }
        }
        s.question = t.value;
      } else if (t.dataset.field === 'bridgeUrl') {
        s.bridgeForm.url = t.value;
      } else if (t.dataset.field === 'bridgeToken') {
        s.bridgeForm.token = t.value;
      }
    });

    // hint
    s.chip.style.display = 'block';
    s.chip.innerHTML = '术语透镜：移动鼠标选择元素 · 点击固定 · Esc 退出';
    s.chip.style.left = '50%';
    s.chip.style.top = '14px';
    s.chip.style.transform = 'translateX(-50%)';
    s.hintTimer = setTimeout(() => {
      if (session === s) {
        s.chip.style.transform = '';
        s.chip.style.display = 'none';
      }
    }, 2400);
  }

  function deactivate() {
    const s = session;
    if (!s) return;
    if (isLivePending(s)) cancelPendingLive(s);
    clearTimeout(s.panelRetry);
    const port = s.panelPort;
    s.panelPort = null;
    port?.disconnect();
    for (const [target, type, fn, opts] of s.listeners) {
      try {
        target.removeEventListener(type, fn, opts);
      } catch {
        /* ignore */
      }
    }
    clearTimeout(s.toastTimer);
    clearTimeout(s.hintTimer);
    try {
      document.documentElement.style.cursor = s.prevCursor || '';
    } catch {
      /* ignore */
    }
    try {
      s.host.remove();
    } catch {
      /* ignore */
    }
    session = null;
  }

  // ---------- messaging ----------
  chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
    if (!msg || typeof msg !== 'object') return;
    if (msg.type === 'DTL_PING') {
      sendResponse({ ok: true, version: EXT_VERSION });
      return;
    }
    if (msg.type === 'DTL_TOGGLE') {
      if (session) deactivate();
      else activate();
      sendResponse({ ok: true });
      return;
    }
    if (!session) return;
    if (msg.type === 'DTL_BRIDGE_STATE') {
      handleBridgeState(session, msg.state);
      return;
    }
    if (msg.type === 'DTL_BRIDGE_STATUS') {
      handleBridgeStatus(session, msg);
      return;
    }
    if (msg.type === 'DTL_BRIDGE_ANSWER') {
      handleBridgeAnswer(session, msg);
      return;
    }
    if (msg.type === 'DTL_BRIDGE_ERROR') {
      handleBridgeError(session, msg);
    }
  });
})();
