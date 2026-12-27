(() => {
  const DTL = globalThis.__DTL;
  if (!DTL || globalThis.__DTL_CONTENT_LOADED) return;
  globalThis.__DTL_CONTENT_LOADED = true;

  const EXT_VERSION = '0.1.0';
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
    s.chainIndex = Math.max(0, Math.min(s.chain.length - 1, idx));
    const el = s.chain[s.chainIndex];
    s.answer = null;
    s.answerRaw = '';
    s.answerError = '';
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

  function ensureRequest(s) {
    const exported = DTL.toExportedEvidence(s.evidence, s.options);
    const flags = DTL.privacyFlagsFor(exported, false);
    const key = JSON.stringify({ selection: exported, question: s.question });
    if (s.lastRequest && s.lastRequest.key === key) return s.lastRequest;
    const now = new Date();
    const ymd = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}${String(now.getDate()).padStart(2, '0')}`;
    store.reqCounter = (store.reqCounter || 0) + 1;
    const id = `req-${ymd}-${String(store.reqCounter).padStart(3, '0')}`;
    saveStore();
    const request = {
      schemaVersion: '0.1',
      id,
      createdAt: now.toISOString(),
      question: s.question,
      selection: exported,
      privacyFlags: flags,
    };
    s.lastRequest = { key, id, request };
    return s.lastRequest;
  }

  function renderAgent(s) {
    const readout = s.lastRequest && s.lastRequest.request ? s.lastRequest.request : ensureRequest(s).request;
    updatePreviewCache(s);
    const flags = readout.privacyFlags;
    return `<div class="agent-box">
  <div class="agent-title">需要查证？复制给 Agent</div>
  <label class="check"><input type="checkbox" data-option="includeText" ${s.options.includeText ? 'checked' : ''}> 包含选中文字（名称 / 摘录）</label>
  <label class="check"><input type="checkbox" data-option="includeTitle" ${s.options.includeTitle ? 'checked' : ''}> 包含页面标题</label>
  <textarea class="q-input" data-field="question" placeholder="你想问 Agent 什么？">${esc(s.question)}</textarea>
  <p class="meta-line" data-slot="privacy">将导出：${flags.containsPageText ? '含选中文字' : '不含页面文字'} · ${flags.containsTitle ? '含标题' : '不含标题'} · 不含查询串 / 原始链接</p>
  <details><summary>预览将复制的内容</summary><pre class="preview">${esc(DTL.buildMarkdown(readout))}</pre></details>
  <div class="row-btns">
    <button type="button" class="btn primary" data-action="copy-md">复制给 Agent（Markdown）</button>
    <button type="button" class="btn" data-action="copy-json">复制 JSON</button>
  </div>
</div>`;
  }

  function updatePreviewCache(s) {
    /* kept for readability: ensureRequest stores readout in s.lastRequest */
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

  function renderAnswer(s) {
    let html = `<div class="answer-box">
  <div class="agent-title">已得到 Agent 答案？粘贴 JSON</div>
  <textarea class="paste" data-field="answer" placeholder='{"schemaVersion":"0.1","requestId":"…",…}'>${esc(s.answerRaw || '')}</textarea>
  <div class="row-btns">
    <button type="button" class="btn" data-action="import-answer">导入答案</button>
    ${s.answer ? `<button type="button" class="btn" data-action="clear-answer">清除</button>` : ''}
  </div>`;
    if (s.answerError) html += `<p class="msg">${esc(s.answerError)}</p>`;
    const a = s.answer;
    if (a) {
      const v = a.verdict || {};
      const vc = v.confidence === 'high' ? 'high' : v.confidence === 'medium' ? 'medium' : 'low';
      html += `<div class="card">`;
      html += `<div class="term-line"><b>Agent 判断：</b>${esc(v.zh || '')} <span class="term-en">${esc(v.en || '')}</span> <span class="conf ${vc}">${esc(v.confidence || 'unknown')}</span></div>`;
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
        html += `<div class="card primary" style="margin-top:6px"><div class="term-line"><span class="term-zh">${esc(t.zh)}</span><span class="term-en">${esc(t.en)}</span><span class="badge proj">建议新词条</span></div><p class="sub">${esc(t.definition || '')}</p>`;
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
    }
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

  // ---------- actions ----------
  function handleAction(s, action) {
    if (action === 'exit') return deactivate();
    if (action === 'parent') return stepParent(s);
    if (action === 'child') return stepChild(s);
    if (action === 'reset') {
      s.lockedEl = null;
      s.chain = [];
      s.chainIndex = 0;
      s.answer = null;
      s.answerRaw = '';
      s.answerError = '';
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
      s.answer = null;
      s.answerError = '';
      rerenderAnswer(s);
      return;
    }
    if (action === 'adopt') return adoptAnswer(s);
    if (action === 'ignore') {
      s.answer = null;
      s.answerError = '';
      rerenderAnswer(s);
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
      s.answer = null;
      rerenderAnswer(s);
      return;
    }
    const v = DTL.validateAnswer(obj);
    if (!v.ok) {
      s.answerError = `结构校验失败：${v.errors.join('；')}`;
      s.answer = null;
      rerenderAnswer(s);
      return;
    }
    const wrap = ensureRequest(s);
    if (obj.requestId !== wrap.id) {
      s.answerError = `requestId 不匹配（当前请求 ${wrap.id}，答案是 ${obj.requestId}）`;
      s.answer = null;
      rerenderAnswer(s);
      return;
    }
    s.answerError = '';
    s.answer = obj;
    s.adoptedTermId = null;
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
      answerRaw: '',
      answerError: '',
      adoptedTermId: null,
      prevCursor: document.documentElement.style.cursor || '',
      listeners: [],
      toastTimer: 0,
    };
    session = s;
    document.documentElement.style.cursor = 'crosshair';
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
      s.lockedEl = null;
      s.chain = [];
      s.chainIndex = 0;
      s.hoverEl = null;
      s.panel.style.display = 'none';
      s.outline.style.display = 'none';
      s.chip.style.display = 'none';
    }, false);

    shadow.addEventListener('click', e => {
      const btn = e.target && e.target.closest ? e.target.closest('[data-action]') : null;
      if (!btn) return;
      e.preventDefault();
      handleAction(s, btn.dataset.action);
    });

    shadow.addEventListener('change', e => {
      const t = e.target;
      if (!t || !t.dataset) return;
      if (t.dataset.option) {
        s.options[t.dataset.option] = Boolean(t.checked);
        updatePreview(s);
      } else if (t.dataset.field === 'question') {
        s.question = t.value;
        updatePreview(s);
      }
    });

    shadow.addEventListener('input', e => {
      const t = e.target;
      if (!t || !t.dataset) return;
      if (t.dataset.field === 'answer') s.answerRaw = t.value;
      else if (t.dataset.field === 'question') s.question = t.value;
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
    }
  });
})();
