(() => {
  const US = globalThis.__DTL && globalThis.__DTL.userStore;
  if (!US) return;
  const KEYS = ['dtlUserTerms', 'dtlBindings'];
  const state = { userTerms: [], bindings: [] };
  let statusTimer = 0;

  const $ = id => document.getElementById(id);

  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function setStatus(text, kind = 'info') {
    const box = $('status');
    clearTimeout(statusTimer);
    if (!text) {
      box.hidden = true;
      box.textContent = '';
      return;
    }
    box.hidden = false;
    box.className = `status ${kind}`;
    box.textContent = text;
    if (kind === 'ok') {
      statusTimer = setTimeout(() => {
        box.hidden = true;
      }, 5000);
    }
  }

  function fmtTime(value) {
    if (!value) return '';
    const d = new Date(value);
    return Number.isNaN(d.getTime()) ? String(value) : d.toLocaleString();
  }

  function locationText(b) {
    const site = b.siteId ? `${b.siteId}${b.hashRoute ? ` ${b.hashRoute}` : ''}` : '';
    return [site, b.pageKey || ''].filter(Boolean).join(' · ') || '未知页面';
  }

  function anchorText(anchor) {
    if (!anchor) return '';
    const parts = [`<${anchor.tag}>`];
    if (anchor.nameHint) parts.push(`“${anchor.nameHint}”`);
    if (anchor.explicitRole) parts.push(`role=${anchor.explicitRole}`);
    return parts.join(' · ');
  }

  async function readStore() {
    const r = await chrome.storage.local.get(KEYS);
    return {
      userTerms: Array.isArray(r.dtlUserTerms) ? r.dtlUserTerms : [],
      bindings: Array.isArray(r.dtlBindings) ? r.dtlBindings : [],
    };
  }

  async function writeStore(next) {
    await chrome.storage.local.set({ dtlUserTerms: next.userTerms, dtlBindings: next.bindings });
  }

  function addExtraRow(parent, label, text) {
    if (!text) return;
    const p = el('p');
    p.appendChild(el('b', '', `${label}：`));
    p.appendChild(document.createTextNode(text));
    parent.appendChild(p);
  }

  function renderTerm(term, bindings) {
    const card = el('article', 'card term');
    const head = el('div', 'term-head');
    head.appendChild(el('span', 'zh', term.zh || term.id));
    if (term.en) head.appendChild(el('span', 'en', term.en));
    if (term.scope && (term.scope.site || term.scope.route)) {
      head.appendChild(el('span', 'badge', `限定：${[term.scope.site, term.scope.route].filter(Boolean).join(' ')}`));
    } else {
      head.appendChild(el('span', 'badge', '通用'));
    }
    if (term.category) head.appendChild(el('span', 'badge muted', term.category));
    card.appendChild(head);
    if (term.definition) card.appendChild(el('p', 'def', term.definition));
    card.appendChild(el('p', 'meta', `id：${term.id}${term.updatedAt ? ` · 更新于 ${fmtTime(term.updatedAt)}` : ''}`));

    const hasExtra =
      (term.aliases && term.aliases.length) ||
      term.why ||
      term.describeForAgent ||
      term.evidenceRule ||
      (term.confusedWith && term.confusedWith.length) ||
      (term.source && term.source.length) ||
      term.codeRef;
    if (hasExtra) {
      const details = el('details');
      details.appendChild(el('summary', '', '更多信息'));
      const extra = el('div', 'extra');
      if (term.aliases && term.aliases.length) addExtraRow(extra, '也叫', term.aliases.join('、'));
      addExtraRow(extra, '为什么这么叫', term.why);
      addExtraRow(extra, '一句话跟 Agent 说', term.describeForAgent);
      addExtraRow(extra, '证据规则', term.evidenceRule);
      if (term.codeRef) addExtraRow(extra, '代码位置', term.codeRef);
      if (term.confusedWith && term.confusedWith.length) {
        const p = el('p');
        p.appendChild(el('b', '', '容易混淆：'));
        extra.appendChild(p);
        const ul = el('ul');
        for (const c of term.confusedWith) {
          const li = el('li');
          li.appendChild(el('b', '', c.name + (c.en ? `（${c.en}）` : '')));
          li.appendChild(document.createTextNode(`：${c.difference || ''}`));
          ul.appendChild(li);
        }
        extra.appendChild(ul);
      }
      if (term.source && term.source.length) {
        const p = el('p');
        p.appendChild(el('b', '', '来源：'));
        term.source.forEach((s, i) => {
          if (i) p.appendChild(document.createTextNode(' · '));
          const url = typeof s.url === 'string' && /^https?:\/\//i.test(s.url) ? s.url : '';
          const label = s.title || s.url || '来源';
          if (url) {
            const a = el('a', '', label);
            a.href = url;
            a.target = '_blank';
            a.rel = 'noreferrer';
            p.appendChild(a);
          } else {
            p.appendChild(document.createTextNode(label));
          }
        });
        extra.appendChild(p);
      }
      details.appendChild(extra);
      card.appendChild(details);
    }

    const bWrap = el('div', 'bindings');
    bWrap.appendChild(el('div', 'bindings-title', `页面绑定（${bindings.length}）`));
    if (!bindings.length) {
      bWrap.appendChild(el('div', 'bindings-empty', '暂无页面绑定；采用该词条时所在的页面元素会记录在这里。'));
    } else {
      for (const b of bindings) {
        const row = el('div', 'binding-row');
        const info = el('div', 'binding-info');
        info.appendChild(el('div', 'binding-loc', locationText(b)));
        info.appendChild(el('div', 'binding-anchor', anchorText(b.anchor)));
        row.appendChild(info);
        const del = el('button', 'btn small danger', '删除绑定');
        del.type = 'button';
        del.addEventListener('click', () => deleteBinding(term.id, b, term.zh || term.id));
        row.appendChild(del);
        bWrap.appendChild(row);
      }
    }
    card.appendChild(bWrap);
    const delTerm = el('button', 'btn small danger', '删除词条');
    delTerm.type = 'button';
    delTerm.style.marginTop = '10px';
    delTerm.addEventListener('click', () => deleteTerm(term));
    card.appendChild(delTerm);
    return card;
  }

  function render() {
    const termIds = new Set(state.userTerms.map(t => t && t.id));
    const byTerm = new Map();
    const orphans = [];
    for (const b of state.bindings) {
      if (!b || typeof b !== 'object') continue;
      if (termIds.has(b.termId)) {
        if (!byTerm.has(b.termId)) byTerm.set(b.termId, []);
        byTerm.get(b.termId).push(b);
      } else {
        orphans.push(b);
      }
    }

    $('stats').textContent = `本地词条 ${state.userTerms.length} 条 · 页面绑定 ${state.bindings.length} 条`;
    $('termCount').textContent = state.userTerms.length ? `（${state.userTerms.length}）` : '';
    const termsBox = $('terms');
    termsBox.replaceChildren();
    $('termsEmpty').hidden = state.userTerms.length > 0;
    const sorted = [...state.userTerms].sort((a, b) => String(b.updatedAt || '').localeCompare(String(a.updatedAt || '')));
    for (const term of sorted) {
      termsBox.appendChild(renderTerm(term, byTerm.get(term.id) || []));
    }

    const orphanSection = $('orphanSection');
    orphanSection.hidden = orphans.length === 0;
    $('orphanCount').textContent = orphans.length ? `（${orphans.length}）` : '';
    const orphanBox = $('orphans');
    orphanBox.replaceChildren();
    for (const b of orphans) {
      const row = el('div', 'card binding-row');
      const info = el('div', 'binding-info');
      info.appendChild(el('div', 'binding-loc', `${locationText(b)} · 引用词条 ${b.termId || '（空）'}`));
      info.appendChild(el('div', 'binding-anchor', anchorText(b.anchor)));
      row.appendChild(info);
      const del = el('button', 'btn small danger', '删除绑定');
      del.type = 'button';
      del.addEventListener('click', () => deleteBinding(b.termId, b, b.termId || '未关联词条'));
      row.appendChild(del);
      orphanBox.appendChild(row);
    }
  }

  async function load() {
    const fresh = await readStore();
    state.userTerms = fresh.userTerms;
    state.bindings = fresh.bindings;
    render();
  }

  async function deleteTerm(term) {
    const fresh = await readStore();
    const bound = fresh.bindings.filter(b => b && b.termId === term.id).length;
    const message =
      `删除本地词条「${term.zh || term.id}」（${term.en || term.id}）？` +
      (bound ? `\n会同时删除它关联的 ${bound} 条页面绑定。` : '');
    if (!window.confirm(message)) return;
    const removed = US.removeTerm(fresh.userTerms, fresh.bindings, term.id);
    await writeStore({ userTerms: removed.userTerms, bindings: removed.bindings });
    state.userTerms = removed.userTerms;
    state.bindings = removed.bindings;
    render();
    setStatus(`已删除词条「${term.zh || term.id}」及 ${removed.removedBindings} 条绑定`, 'ok');
  }

  async function deleteBinding(termId, binding, label) {
    const message = `删除这条页面绑定？\n${label} · ${locationText(binding)} · ${anchorText(binding.anchor)}`;
    if (!window.confirm(message)) return;
    const key = US.bindingKey(binding);
    const fresh = await readStore();
    const next = fresh.bindings.filter(b => !(b && b.termId === termId && US.bindingKey(b) === key));
    if (next.length === fresh.bindings.length) {
      state.userTerms = fresh.userTerms;
      state.bindings = fresh.bindings;
      render();
      setStatus('这条绑定已经不存在，已刷新列表', 'info');
      return;
    }
    await writeStore({ userTerms: fresh.userTerms, bindings: next });
    state.userTerms = fresh.userTerms;
    state.bindings = next;
    render();
    setStatus('已删除页面绑定', 'ok');
  }

  async function exportBackup() {
    const fresh = await readStore();
    state.userTerms = fresh.userTerms;
    state.bindings = fresh.bindings;
    render();
    const backup = US.makeBackup(fresh.userTerms, fresh.bindings);
    const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const d = new Date();
    const stamp = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`;
    const a = document.createElement('a');
    a.href = url;
    a.download = `design-term-lens-backup-${stamp}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    setStatus(`已导出 ${fresh.userTerms.length} 条词条、${fresh.bindings.length} 条绑定`, 'ok');
  }

  async function importFile(file) {
    let text;
    try {
      text = await file.text();
    } catch (err) {
      setStatus(`读取文件失败：${err && err.message ? err.message : err}`, 'error');
      return;
    }
    const parsed = US.parseBackup(text);
    if (!parsed.ok) {
      setStatus(`导入失败：${parsed.errors.join('；')}`, 'error');
      return;
    }
    if (!parsed.terms.length && !parsed.bindings.length) {
      setStatus(
        `备份里没有可导入的词条或绑定${parsed.warnings.length ? `（${parsed.warnings.length} 条无效记录已跳过）` : ''}`,
        'error',
      );
      return;
    }
    const fresh = await readStore();
    const preview = US.mergeBackup(fresh.userTerms, fresh.bindings, parsed.terms, parsed.bindings);
    const lines = [
      `导入备份：${parsed.terms.length} 条词条、${parsed.bindings.length} 条绑定。`,
      `将新增 ${preview.summary.addedTerms} 条、覆盖 ${preview.summary.updatedTerms} 条同 ID 词条，新增 ${preview.summary.addedBindings} 条绑定（重复绑定会跳过）。`,
    ];
    if (parsed.warnings.length) lines.push(`另有 ${parsed.warnings.length} 条无效记录会被跳过。`);
    lines.push('继续导入？');
    if (!window.confirm(lines.join('\n'))) return;
    await writeStore({ userTerms: preview.userTerms, bindings: preview.bindings });
    state.userTerms = preview.userTerms;
    state.bindings = preview.bindings;
    render();
    const parts = [
      `新增 ${preview.summary.addedTerms} 条词条`,
      `覆盖 ${preview.summary.updatedTerms} 条`,
      `新增 ${preview.summary.addedBindings} 条绑定`,
    ];
    if (preview.summary.duplicateBindings) parts.push(`跳过重复绑定 ${preview.summary.duplicateBindings} 条`);
    if (preview.summary.invalidBindings) parts.push(`丢弃无主绑定 ${preview.summary.invalidBindings} 条`);
    if (parsed.warnings.length) parts.push(`跳过无效记录 ${parsed.warnings.length} 条`);
    setStatus(`导入完成：${parts.join('，')}`, parsed.warnings.length ? 'warn' : 'ok');
  }

  $('exportBtn').addEventListener('click', exportBackup);
  $('refreshBtn').addEventListener('click', async () => {
    await load();
    setStatus('已刷新', 'info');
    setTimeout(() => {
      const box = $('status');
      if (box.textContent === '已刷新') box.hidden = true;
    }, 1500);
  });
  $('importInput').addEventListener('change', async event => {
    const input = event.target;
    const file = input.files && input.files[0];
    input.value = '';
    if (file) await importFile(file);
  });

  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== 'local') return;
    if (!changes.dtlUserTerms && !changes.dtlBindings) return;
    load().catch(() => {});
  });

  load().catch(err => setStatus(`读取本地词条失败：${err && err.message ? err.message : err}`, 'error'));
})();
