(() => {
  const DTL = (globalThis.__DTL = globalThis.__DTL || {});
  const RAW = Array.isArray(globalThis.__DTL_TERMS_DATA) ? globalThis.__DTL_TERMS_DATA : [];

  const TERMS = RAW.map(t => ({
    schemaVersion: '0.1',
    aliases: [],
    confusedWith: [],
    source: [],
    status: 'builtin',
    ...t,
  }));
  const BY_ID = Object.fromEntries(TERMS.map(t => [t.id, t]));

  DTL.TERMS = TERMS;
  DTL.termById = id => BY_ID[id] || null;
})();
