(() => {
  const DTL = (globalThis.__DTL = globalThis.__DTL || {});
  const BACKUP_FORMAT = 'design-term-lens-backup';
  const TERM_ID = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
  const isObj = v => Boolean(v) && typeof v === 'object' && !Array.isArray(v);
  const str = v => (typeof v === 'string' ? v : '');
  const nullableStr = v => (typeof v === 'string' && v.trim() ? v.trim() : null);
  const arr = v => (Array.isArray(v) ? v : []);

  function normalizeTerm(raw) {
    if (!isObj(raw)) return { ok: false, error: '不是对象' };
    const id = str(raw.id).trim();
    if (!TERM_ID.test(id)) return { ok: false, error: 'id 不符合术语 ID 格式' };
    const zh = str(raw.zh).trim();
    const en = str(raw.en).trim();
    if (!zh || !en) return { ok: false, error: '缺少 zh / en' };
    const term = {
      schemaVersion: '0.1',
      id,
      zh,
      en,
      aliases: arr(raw.aliases)
        .filter(x => typeof x === 'string' && x.trim())
        .map(x => x.trim()),
      category: str(raw.category).trim(),
      definition: str(raw.definition).trim(),
      why: str(raw.why).trim(),
      confusedWith: arr(raw.confusedWith)
        .filter(isObj)
        .map(c => ({
          name: str(c.name).trim(),
          ...(str(c.en).trim() ? { en: str(c.en).trim() } : {}),
          difference: str(c.difference).trim(),
        })),
      describeForAgent: str(raw.describeForAgent).trim(),
      evidenceRule: str(raw.evidenceRule).trim(),
      source: arr(raw.source)
        .filter(isObj)
        .map(s => ({
          title: str(s.title).trim(),
          url: str(s.url).trim(),
          ...(str(s.type).trim() ? { type: str(s.type).trim() } : {}),
        })),
      status: 'user-confirmed',
      updatedAt: typeof raw.updatedAt === 'string' && raw.updatedAt ? raw.updatedAt : new Date().toISOString(),
    };
    if (isObj(raw.scope)) {
      const site = nullableStr(raw.scope.site);
      const route = nullableStr(raw.scope.route);
      if (site || route) term.scope = { ...(site ? { site } : {}), ...(route ? { route } : {}) };
    }
    if (str(raw.codeRef).trim()) term.codeRef = str(raw.codeRef).trim();
    return { ok: true, term };
  }

  function normalizeBinding(raw) {
    if (!isObj(raw)) return { ok: false, error: '不是对象' };
    const termId = str(raw.termId).trim();
    if (!termId) return { ok: false, error: '缺少 termId' };
    const a = isObj(raw.anchor) ? raw.anchor : null;
    const tag = a ? str(a.tag).trim() : '';
    if (!a || !tag) return { ok: false, error: '缺少 anchor.tag' };
    return {
      ok: true,
      binding: {
        termId,
        siteId: nullableStr(raw.siteId),
        hashRoute: nullableStr(raw.hashRoute),
        pageKey: nullableStr(raw.pageKey),
        anchor: {
          tag,
          explicitRole: nullableStr(a.explicitRole),
          nameHint: nullableStr(a.nameHint),
        },
      },
    };
  }

  function bindingKey(b) {
    return JSON.stringify([
      b.termId,
      b.siteId ?? null,
      b.hashRoute ?? null,
      b.pageKey ?? null,
      b.anchor ? b.anchor.tag ?? null : null,
      b.anchor ? b.anchor.nameHint ?? null : null,
    ]);
  }

  function makeBackup(userTerms, bindings, now = new Date()) {
    return {
      format: BACKUP_FORMAT,
      schemaVersion: '0.1',
      exportedAt: now.toISOString(),
      userTerms: arr(userTerms),
      bindings: arr(bindings),
    };
  }

  function dedupeTerms(terms) {
    const byId = new Map();
    for (const t of terms) byId.set(t.id, t);
    return [...byId.values()];
  }

  function parseBackup(input) {
    const fail = errors => ({ ok: false, errors, warnings: [], terms: [], bindings: [] });
    let obj = input;
    if (typeof input === 'string') {
      try {
        obj = JSON.parse(input);
      } catch (err) {
        return fail([`不是合法 JSON：${err && err.message ? err.message : err}`]);
      }
    }
    if (!isObj(obj)) return fail(['备份内容必须是 JSON 对象']);
    if (obj.format !== BACKUP_FORMAT) return fail([`不是术语透镜备份文件（需要 format: "${BACKUP_FORMAT}"）`]);
    if (!Array.isArray(obj.userTerms) || !Array.isArray(obj.bindings)) return fail(['备份缺少 userTerms / bindings 数组']);
    const warnings = [];
    const terms = [];
    const bindings = [];
    obj.userTerms.forEach((raw, i) => {
      const r = normalizeTerm(raw);
      if (r.ok) terms.push(r.term);
      else warnings.push(`词条 #${i + 1} 已跳过：${r.error}`);
    });
    obj.bindings.forEach((raw, i) => {
      const r = normalizeBinding(raw);
      if (r.ok) bindings.push(r.binding);
      else warnings.push(`绑定 #${i + 1} 已跳过：${r.error}`);
    });
    return { ok: true, errors: [], warnings, terms: dedupeTerms(terms), bindings };
  }

  function mergeBackup(currentTerms, currentBindings, incomingTerms, incomingBindings) {
    const byId = new Map();
    for (const t of arr(currentTerms)) if (isObj(t) && typeof t.id === 'string') byId.set(t.id, t);
    let addedTerms = 0;
    let updatedTerms = 0;
    for (const t of arr(incomingTerms)) {
      if (byId.has(t.id)) updatedTerms++;
      else addedTerms++;
      byId.set(t.id, t);
    }
    const userTerms = [...byId.values()];
    const seen = new Set();
    const bindings = [];
    for (const b of arr(currentBindings)) {
      if (!isObj(b) || !byId.has(b.termId)) continue;
      const key = bindingKey(b);
      if (seen.has(key)) continue;
      seen.add(key);
      bindings.push(b);
    }
    let addedBindings = 0;
    let duplicateBindings = 0;
    let invalidBindings = 0;
    for (const b of arr(incomingBindings)) {
      if (!isObj(b) || !byId.has(b.termId)) {
        invalidBindings++;
        continue;
      }
      const key = bindingKey(b);
      if (seen.has(key)) {
        duplicateBindings++;
        continue;
      }
      seen.add(key);
      bindings.push(b);
      addedBindings++;
    }
    return {
      userTerms,
      bindings,
      summary: { addedTerms, updatedTerms, addedBindings, duplicateBindings, invalidBindings },
    };
  }

  function removeTerm(userTerms, bindings, termId) {
    const remainingTerms = arr(userTerms).filter(t => !(isObj(t) && t.id === termId));
    const remainingBindings = arr(bindings).filter(b => !(isObj(b) && b.termId === termId));
    return {
      userTerms: remainingTerms,
      bindings: remainingBindings,
      removedBindings: arr(bindings).length - remainingBindings.length,
    };
  }

  function removeBindingAt(bindings, index) {
    const list = arr(bindings);
    if (!Number.isInteger(index) || index < 0 || index >= list.length) return list.slice();
    return [...list.slice(0, index), ...list.slice(index + 1)];
  }

  DTL.userStore = {
    BACKUP_FORMAT,
    normalizeTerm,
    normalizeBinding,
    bindingKey,
    makeBackup,
    parseBackup,
    mergeBackup,
    removeTerm,
    removeBindingAt,
  };
})();
