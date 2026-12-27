(() => {
  const DTL = (globalThis.__DTL = globalThis.__DTL || {});

  const SITES = [
    {
      siteId: 'warm-even-in-winter',
      routing: 'hash',
      matches: [
        { origin: 'https://yuhuang6009.github.io', pathPrefix: '/warm-even-in-winter/' },
        { origin: 'http://127.0.0.1:8000', pathPrefix: '/' },
      ],
    },
    {
      siteId: 'anno-paper',
      routing: 'hash',
      matches: [
        { origin: 'https://yuhuang6009.github.io', pathPrefix: '/anno-paper/' },
        { origin: 'http://localhost:8010', pathPrefix: '/' },
        { origin: 'http://127.0.0.1:8010', pathPrefix: '/' },
      ],
    },
  ];

  function normalizeHash(hash, routing) {
    if (routing !== 'hash') return null;
    const h = hash || '';
    if (!h || h === '#' || h === '#/') return '#/';
    return h.startsWith('#/') ? h : `#/${h.replace(/^#\/?/, '')}`;
  }

  function resolvePage(loc) {
    const origin = loc.origin;
    const path = loc.pathname || '/';
    let site = null;
    let best = -1;
    for (const candidate of SITES) {
      for (const m of candidate.matches) {
        if (origin === m.origin && path.startsWith(m.pathPrefix) && m.pathPrefix.length > best) {
          site = candidate;
          best = m.pathPrefix.length;
        }
      }
    }
    return {
      origin,
      path,
      hashRoute: site ? normalizeHash(loc.hash, site.routing) : null,
      siteId: site ? site.siteId : null,
    };
  }

  DTL.SITES = SITES;
  DTL.resolvePage = resolvePage;
  DTL.normalizeHash = normalizeHash;
})();
