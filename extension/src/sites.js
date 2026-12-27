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
    let h = (hash || '').trim();
    if (!h || h === '#') return '#/';
    if (!h.startsWith('#')) h = `#${h}`;
    let rest = h.slice(1);
    const q = rest.indexOf('?');
    if (q >= 0) rest = rest.slice(0, q);
    if (!rest || rest === '/') return '#/';
    if (!rest.startsWith('/')) rest = `/${rest}`;
    return `#${rest}`;
  }

  function resolvePage(loc, title) {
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
    const page = {
      origin,
      path,
      hashRoute: site ? normalizeHash(loc.hash, site.routing) : null,
      siteId: site ? site.siteId : null,
    };
    if (typeof title === 'string') page.title = title;
    return page;
  }

  DTL.SITES = SITES;
  DTL.resolvePage = resolvePage;
  DTL.normalizeHash = normalizeHash;
})();
