(() => {
  const T = (globalThis.__DTL_CREATE_THEME_CSS = {});
  const F = globalThis.__DTL_CREATE_FONTS || {};

  function fontFace(family, key, { style = 'normal', weight = '400' } = {}) {
    const src = F[key];
    if (!src) return '';
    return `@font-face{font-family:"${family}";font-style:${style};font-weight:${weight};font-display:swap;src:url("${src}") format("woff2");}`;
  }

  function fontFaces(themeId) {
    if (themeId === 'paper') {
      return [
        fontFace('Silkscreen', 'silkscreen-latin', { weight: '400' }),
        fontFace('Pixelify Sans', 'pixelify-latin', { weight: '400 700' }),
        fontFace('IBM Plex Mono', 'plex-mono-400', { weight: '400' }),
        fontFace('IBM Plex Mono', 'plex-mono-500', { weight: '500' }),
        fontFace('Jersey 15', 'jersey-15', { weight: '400' }),
      ].join('\n');
    }
    if (themeId === 'warm') {
      return [
        fontFace('Instrument Serif', 'instrument-serif-400', { weight: '400' }),
        fontFace('Instrument Serif', 'instrument-serif-400-italic', { style: 'italic', weight: '400' }),
      ].join('\n');
    }
    if (themeId === 'editorial') {
      return [
        fontFace('Bodoni Moda', 'bodoni-moda-var', { weight: '400 900' }),
        fontFace('Bodoni Moda', 'bodoni-moda-var-italic', { style: 'italic', weight: '400 900' }),
        fontFace('IBM Plex Mono', 'plex-mono-400', { weight: '400' }),
        fontFace('IBM Plex Mono', 'plex-mono-500', { weight: '500' }),
      ].join('\n');
    }
    if (themeId === 'tide-index') {
      return [
        fontFace('IBM Plex Mono', 'plex-mono-400', { weight: '400' }),
        fontFace('IBM Plex Mono', 'plex-mono-500', { weight: '500' }),
      ].join('\n');
    }
    return '';
  }

  const BASE = `
*,*::before,*::after{box-sizing:border-box}
html{-webkit-text-size-adjust:100%}
body{margin:0}
img,svg{display:block;max-width:100%}
a{color:inherit}
ul.links-list{list-style:none;margin:0;padding:0}
.hero-split-grid{--split-track:clamp(max(var(--split-min-first) , calc((100% - var(--split-gap)) * var(--split-min-ratio))), calc((100% - var(--split-gap)) * var(--split-ratio)), min(calc((100% - var(--split-gap)) * var(--split-max-ratio)), calc(100% - var(--split-gap) - var(--split-min-second))))}
`;

  const PAPER = `
body.theme-paper{
  --paper:#ffffff;--ink:#111111;--ink-soft:#343434;--muted:#5f5f5f;--faint:#c8c8c8;
  --pixel:"Silkscreen","PingFang SC","Microsoft YaHei","Noto Sans CJK SC",monospace;
  --display:"Pixelify Sans","Silkscreen","PingFang SC","Microsoft YaHei","Noto Sans CJK SC",sans-serif;
  --mono:"IBM Plex Mono",ui-monospace,"PingFang SC","Microsoft YaHei",monospace;
  --tally:"Jersey 15","Silkscreen",ui-monospace,monospace;
  background:var(--paper);color:var(--ink);font:400 15px/1.7 var(--mono);
  -webkit-font-smoothing:antialiased;
}
body.theme-paper a{text-decoration-thickness:2px;text-underline-offset:4px}
body.theme-paper a:hover{background:var(--ink);color:var(--paper);text-decoration:none}
body.theme-paper ::selection{background:var(--ink);color:var(--paper)}
body.theme-paper :focus-visible{outline:2px solid var(--ink);outline-offset:3px}
body.theme-paper .shell{width:100%;max-width:1168px;margin:0 auto;padding:0 16px}
@media (min-width:768px){body.theme-paper .shell{padding:0 24px}}
body.theme-paper .art{overflow:hidden;background:var(--paper)}
body.theme-paper .art svg{width:100%;height:100%;display:block;image-rendering:pixelated}

body.theme-paper .masthead{background:var(--paper);border-bottom:2px solid var(--ink)}
body.theme-paper .masthead-inner{display:flex;flex-wrap:wrap;align-items:center;gap:6px 16px;padding-top:14px;padding-bottom:14px}
body.theme-paper .wordmark{font:700 20px/1 var(--display);letter-spacing:.01em;text-decoration:none;padding:4px 2px;margin-left:-2px}
body.theme-paper .wordmark:hover{background:var(--ink);color:var(--paper)}
body.theme-paper .site-nav{display:flex;flex-wrap:wrap;gap:2px;margin-left:auto}
body.theme-paper .site-nav a,body.theme-paper .site-nav .plain-link{display:inline-flex;align-items:center;min-height:32px;padding:0 9px;font:400 12px/1 var(--pixel);letter-spacing:.05em;text-transform:uppercase;text-decoration:none}
body.theme-paper .site-nav a:hover{background:var(--ink);color:var(--paper)}

body.theme-paper .hero-note{display:inline-flex;align-items:center;gap:8px;margin:0 0 18px;font:400 12px/1.6 var(--pixel);text-transform:uppercase;letter-spacing:.06em;color:var(--muted)}
body.theme-paper .hero-note::before{content:"";display:inline-block;width:8px;height:8px;background:var(--ink)}
body.theme-paper .hero-title{margin:0;font:700 clamp(42px,6vw,68px)/1.05 var(--display);letter-spacing:-.01em;text-wrap:balance;overflow-wrap:anywhere}
body.theme-paper .hero-summary{margin:20px 0 0;max-width:46ch;font-size:16.5px;line-height:1.75;color:var(--ink-soft);white-space:pre-line}
body.theme-paper .hero-actions{margin-top:28px}
body.theme-paper .cta{display:inline-flex;align-items:center;gap:10px;padding:12px 18px;border:2px solid var(--ink);background:var(--ink);color:var(--paper);font:400 13px/1 var(--pixel);letter-spacing:.05em;text-transform:uppercase;text-decoration:none}
body.theme-paper .cta::after{content:"→";font-family:var(--mono)}
body.theme-paper .cta:hover{background:var(--paper);color:var(--ink)}
body.theme-paper .cta.plain{background:var(--paper);color:var(--ink)}

body.theme-paper .hero-split-grid{position:relative;display:grid;grid-template-columns:minmax(0,1fr);gap:32px;align-items:center;padding:48px 0 56px}
@media (min-width:768px){body.theme-paper .hero-split-grid{grid-template-columns:var(--split-track) minmax(0,1fr);gap:var(--split-gap);padding:64px 0 72px}}
body.theme-paper .hero-art-frame{margin:0;border:2px solid var(--ink);background:var(--paper);box-shadow:6px 6px 0 var(--ink)}
body.theme-paper .frame-head{display:flex;align-items:center;gap:10px;padding:7px 10px;border-bottom:2px solid var(--ink);font:400 12px/1 var(--pixel);letter-spacing:.05em;text-transform:uppercase}
body.theme-paper .frame-rule{flex:1;height:10px;background:repeating-linear-gradient(to bottom,var(--ink) 0 2px,transparent 2px 4px)}
body.theme-paper .hero-art-frame .art{aspect-ratio:4/3}
body.theme-paper .hero-art-frame figcaption{padding:8px 10px;border-top:2px solid var(--ink);font:400 12px/1.5 var(--mono);color:var(--ink-soft)}

body.theme-paper .hero-cover{position:relative;overflow:hidden;background:var(--ink);color:var(--paper)}
body.theme-paper .hero-cover-bg{position:absolute;inset:0;opacity:.5}
body.theme-paper .hero-cover-bg svg{width:100%;height:100%}
body.theme-paper .hero-cover::before{content:"";position:absolute;inset:0;z-index:1;background:linear-gradient(90deg,#111 8%,rgba(17,17,17,.78) 52%,rgba(17,17,17,.32) 100%)}
body.theme-paper .hero-cover-inner{position:relative;z-index:2;display:flex;flex-direction:column;justify-content:flex-end;min-height:420px;padding-top:64px;padding-bottom:72px}
body.theme-paper .hero-cover-copy{max-width:700px}
body.theme-paper .hero-cover .hero-note{color:#c8c8c8}
body.theme-paper .hero-cover .hero-note::before{background:#ffffff}
body.theme-paper .hero-cover .hero-title{color:#ffffff}
body.theme-paper .hero-cover .hero-summary{color:#d8d8d8}
body.theme-paper .hero-cover .cta{background:var(--paper);color:var(--ink);border-color:var(--paper)}
body.theme-paper .hero-cover .cta:hover{background:transparent;color:var(--paper)}
body.theme-paper .hero-cover-caption{position:absolute;right:24px;bottom:18px;margin:0;font:400 11px/1.5 var(--mono);color:#bdbdbd}

body.theme-paper .section-head{margin-bottom:22px}
body.theme-paper .section-title{margin:0;font:700 clamp(28px,3.4vw,40px)/1.1 var(--display);letter-spacing:-.005em}
body.theme-paper .section-intro{margin:10px 0 0;max-width:44ch;font-size:14.5px;line-height:1.7;color:var(--ink-soft)}

body.theme-paper .work-grid{padding:8px 0 64px}
body.theme-paper .work-items{display:grid;grid-template-columns:minmax(0,1fr);gap:20px}
@media (min-width:768px){body.theme-paper .work-items{grid-template-columns:repeat(2,minmax(0,1fr))}}
@media (min-width:1024px){body.theme-paper .work-items{grid-template-columns:repeat(var(--work-cols,3),minmax(0,1fr))}}
body.theme-paper .work-card{display:flex;flex-direction:column;border:2px solid var(--ink);background:var(--paper);box-shadow:5px 5px 0 var(--ink);transition:transform .16s steps(2,end),box-shadow .16s steps(2,end)}
body.theme-paper .work-card:hover{transform:translate(-2px,-2px);box-shadow:7px 7px 0 var(--ink)}
body.theme-paper .work-media{aspect-ratio:4/3;border-bottom:2px solid var(--ink);overflow:hidden;background:var(--paper)}
body.theme-paper .work-media svg{width:100%;height:100%}
body.theme-paper .work-body{display:flex;flex-direction:column;gap:8px;flex:1;padding:16px 16px 18px}
body.theme-paper .work-meta{font:400 11px/1.5 var(--pixel);letter-spacing:.06em;text-transform:uppercase;color:var(--muted)}
body.theme-paper .work-title{margin:0;font:700 21px/1.25 var(--display);letter-spacing:-.005em}
body.theme-paper .work-title a{text-decoration:none}
body.theme-paper .work-title a:hover{background:var(--ink);color:var(--paper)}
body.theme-paper .work-summary{margin:0;font-size:13.5px;line-height:1.65;color:var(--ink-soft)}
body.theme-paper .work-arrow{display:inline-flex;gap:6px;margin-top:auto;padding-top:8px;font:400 12px/1 var(--mono);color:var(--ink);text-decoration:none}
body.theme-paper .work-arrow::after{content:"→"}

body.theme-paper .about{padding:8px 0 64px}
body.theme-paper .about-inner{border:2px solid var(--ink);background:var(--paper);box-shadow:6px 6px 0 var(--ink)}
body.theme-paper .about-head{padding:8px 14px;background:var(--ink);color:var(--paper)}
body.theme-paper .about-title{margin:0;font:400 13px/1.5 var(--pixel);letter-spacing:.06em;text-transform:uppercase}
body.theme-paper .about-main{padding:20px 18px}
body.theme-paper .about-body{margin:0;max-width:64ch;font-size:14.5px;line-height:1.75;color:var(--ink-soft);white-space:pre-line}
body.theme-paper .about-facts{list-style:none;margin:20px 0 0;padding:0;border-top:1px dashed var(--muted)}
body.theme-paper .about-facts li{display:grid;grid-template-columns:78px minmax(0,1fr);gap:12px;padding:9px 0;border-bottom:1px dashed var(--muted)}
body.theme-paper .fact-label{font:400 11px/1.8 var(--pixel);text-transform:uppercase;color:var(--muted)}
body.theme-paper .fact-value{font-size:13.5px;line-height:1.6;color:var(--ink)}

body.theme-paper .now{padding:8px 0 64px}
body.theme-paper .now-panel{border:2px solid var(--ink);background:var(--paper);box-shadow:6px 6px 0 var(--ink)}
body.theme-paper .now-head{padding:8px 14px;background:var(--ink);color:var(--paper)}
body.theme-paper .now-head .section-title{font:400 13px/1.5 var(--pixel);letter-spacing:.06em;text-transform:uppercase;color:var(--paper)}
body.theme-paper .now-list{list-style:none;margin:0;padding:4px 14px}
body.theme-paper .now-item{display:grid;grid-template-columns:72px minmax(0,1fr);gap:12px;padding:10px 0;align-items:baseline}
body.theme-paper .now-item.no-date{grid-template-columns:minmax(0,1fr)}
body.theme-paper .now-item + .now-item{border-top:1px dashed var(--muted)}
body.theme-paper .now-date{font:400 11px/1.8 var(--pixel);text-transform:uppercase;color:var(--muted)}
body.theme-paper .now-text{font-size:14px;line-height:1.65;color:var(--ink-soft)}

body.theme-paper .quote{padding:8px 0 64px}
body.theme-paper .quote-inner{position:relative;border:2px solid var(--ink);background:var(--paper);box-shadow:6px 6px 0 var(--ink);padding:30px 26px 26px}
body.theme-paper .quote-mark{font:700 64px/0.7 var(--display);color:var(--ink);display:block;margin-bottom:8px}
body.theme-paper .quote-text{margin:0;font:700 clamp(24px,3vw,34px)/1.35 var(--display);letter-spacing:-.005em;white-space:pre-line}
body.theme-paper .quote-source{margin:16px 0 0;font:400 12px/1.5 var(--pixel);letter-spacing:.05em;text-transform:uppercase;color:var(--muted)}

body.theme-paper .links{padding:8px 0 64px}
body.theme-paper .links-list{display:grid;gap:10px;margin-top:22px}
body.theme-paper .link-row{display:flex;align-items:center;gap:14px;padding:14px 16px;border:2px solid var(--ink);background:var(--paper);text-decoration:none;font:700 16px/1.3 var(--display)}
body.theme-paper .link-row:hover{background:var(--ink);color:var(--paper)}
body.theme-paper .link-note{margin-left:auto;font:400 12px/1.5 var(--mono);color:var(--muted);text-align:right}
body.theme-paper .link-row:hover .link-note{color:#c8c8c8}
body.theme-paper .link-arrow{font-family:var(--mono)}

body.theme-paper .image{padding:8px 0 64px}
body.theme-paper .image-frame{margin:0;border:2px solid var(--ink);background:var(--paper);box-shadow:6px 6px 0 var(--ink)}
body.theme-paper .image-frame .art{aspect-ratio:16/7}
body.theme-paper .image.image-spacing-compact{padding:0 0 28px}
body.theme-paper .image.image-spacing-normal{padding:8px 0 64px}
body.theme-paper .image.image-spacing-airy{padding:32px 0 104px}
body.theme-paper .image.image-aspect-landscape .image-frame .art{aspect-ratio:4/3}
body.theme-paper .image.image-aspect-square .image-frame .art{aspect-ratio:1/1}
body.theme-paper .image.image-aspect-portrait .image-frame .art{aspect-ratio:4/5}
body.theme-paper .image-frame figcaption{display:flex;justify-content:space-between;gap:12px;padding:8px 10px;border-top:2px solid var(--ink);font:400 12px/1.5 var(--mono);color:var(--ink-soft)}

body.theme-paper .footer{border-top:2px solid var(--ink);padding:18px 0 32px;font:400 11.5px/1.6 var(--mono);color:var(--muted)}
body.theme-paper .footer-inner{display:flex;flex-wrap:wrap;gap:10px 24px;align-items:center;justify-content:space-between}
body.theme-paper .footer-note{margin:0}
body.theme-paper .footer-links{display:flex;flex-wrap:wrap;gap:2px}
body.theme-paper .footer-links a,body.theme-paper .footer-links .plain-link{padding:4px 8px;font:400 11px/1.4 var(--pixel);letter-spacing:.05em;text-transform:uppercase;text-decoration:none;color:var(--ink)}
body.theme-paper .footer-links a:hover{background:var(--ink);color:var(--paper)}

body.theme-paper.mode-edit .ph{opacity:.5;background-image:repeating-linear-gradient(to right,currentColor 0 5px,transparent 5px 10px);background-size:100% 2px;background-repeat:no-repeat;background-position:0 100%;padding-bottom:2px}
body.theme-paper .empty-hint{margin:0;padding:16px;border:2px dashed var(--faint);font:400 12px/1.6 var(--mono);color:var(--muted);opacity:.85}
`;

  const WARM = `
body.theme-warm{
  --night:#0b0d12;--night-2:#10141d;--cream:#f6f1e8;--cream-soft:rgba(246,241,232,.72);--cream-faint:rgba(246,241,232,.46);
  --amber:#f0b46a;--amber-soft:#ffd9a0;--mist:#9db7d4;--line:rgba(255,255,255,.12);
  --display:"Instrument Serif","Songti SC","STSong","Noto Serif CJK SC",serif;
  --sans:"PingFang SC","Microsoft YaHei","Noto Sans CJK SC",ui-sans-serif,system-ui,sans-serif;
  --mono:"IBM Plex Mono",ui-monospace,"PingFang SC",monospace;
  background:var(--night);color:var(--cream);font:400 16px/1.75 var(--sans);
  -webkit-font-smoothing:antialiased;
}
body.theme-warm a{color:inherit}
body.theme-warm ::selection{background:var(--amber);color:#1a1410}
body.theme-warm :focus-visible{outline:2px solid var(--amber-soft);outline-offset:3px}
body.theme-warm .shell{width:100%;max-width:1168px;margin:0 auto;padding:0 16px}
@media (min-width:768px){body.theme-warm .shell{padding:0 24px}}
body.theme-warm .art{overflow:hidden;background:#0c111c}
body.theme-warm .art svg{width:100%;height:100%;display:block}

body.theme-warm .masthead{position:sticky;top:0;z-index:50;background:linear-gradient(180deg,rgba(7,10,18,.88),rgba(7,10,18,.36));-webkit-backdrop-filter:blur(16px);backdrop-filter:blur(16px);border-bottom:1px solid rgba(255,255,255,.06)}
body.theme-warm .masthead-inner{display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:8px 20px;padding-top:14px;padding-bottom:14px}
body.theme-warm .wordmark{font:400 25px/1 var(--display);letter-spacing:.02em;text-decoration:none;color:var(--cream)}
body.theme-warm .site-nav{display:flex;flex-wrap:wrap;align-items:center;gap:2px;padding:4px;border-radius:999px;background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.16);box-shadow:inset 0 1px 1px rgba(255,255,255,.14),0 10px 30px rgba(0,0,0,.24);-webkit-backdrop-filter:blur(10px);backdrop-filter:blur(10px)}
body.theme-warm .site-nav a,body.theme-warm .site-nav .plain-link{display:inline-flex;align-items:center;min-height:32px;padding:0 14px;border-radius:999px;font-size:13px;color:rgba(246,241,232,.84);text-decoration:none;transition:background .2s ease,color .2s ease}
body.theme-warm .site-nav a:hover{background:rgba(255,255,255,.14);color:#fff}

body.theme-warm .hero-note{display:inline-flex;align-items:center;gap:9px;margin:0 0 22px;padding:6px 14px;border-radius:999px;background:rgba(255,255,255,.07);border:1px solid rgba(255,255,255,.18);-webkit-backdrop-filter:blur(10px);backdrop-filter:blur(10px);font:500 10.5px/1.4 var(--mono);letter-spacing:.16em;text-transform:uppercase;color:rgba(255,255,255,.78)}
body.theme-warm .hero-note::before{content:"";width:6px;height:6px;border-radius:50%;background:var(--amber);box-shadow:0 0 10px rgba(240,180,106,.9)}
body.theme-warm .hero-title{margin:0;font:400 clamp(54px,8.4vw,108px)/0.98 var(--display);letter-spacing:-.012em;color:var(--cream);text-wrap:balance;overflow-wrap:anywhere;text-shadow:0 12px 50px rgba(0,0,0,.4)}
body.theme-warm .hero-summary{margin:24px auto 0;max-width:40ch;font-size:17.5px;line-height:1.8;color:var(--cream-soft);white-space:pre-line}
body.theme-warm .hero-actions{margin-top:30px}
body.theme-warm .cta{display:inline-flex;align-items:center;gap:10px;padding:12px 26px;border-radius:999px;border:1px solid rgba(255,255,255,.24);background:rgba(255,255,255,.12);color:#fff;font:500 14px/1.2 var(--sans);letter-spacing:.02em;text-decoration:none;-webkit-backdrop-filter:blur(14px);backdrop-filter:blur(14px);box-shadow:inset 0 1px 1px rgba(255,255,255,.16),0 12px 34px rgba(0,0,0,.28);transition:background .25s ease,transform .25s ease}
body.theme-warm .cta::after{content:"→";opacity:.7}
body.theme-warm .cta:hover{background:rgba(255,255,255,.22);transform:translateY(-2px)}
body.theme-warm .cta.plain{background:rgba(255,255,255,.06);color:rgba(255,255,255,.8)}

body.theme-warm .hero-cover{position:relative;overflow:hidden;background:#0b0d12;padding-top:72px}
@media (min-width:768px){body.theme-warm .masthead + .hero-cover{margin-top:-68px}}
body.theme-warm .hero-cover-bg{position:absolute;inset:0;z-index:0}
body.theme-warm .hero-cover-bg svg{width:100%;height:100%}
body.theme-warm .hero-cover::before{content:"";position:absolute;inset:0;z-index:1;background:radial-gradient(72% 56% at 50% 54%,rgba(7,10,18,.62) 0%,rgba(7,10,18,.32) 52%,rgba(7,10,18,0) 100%),radial-gradient(120% 90% at 50% 38%,rgba(7,10,18,0) 0%,rgba(7,10,18,.18) 45%,rgba(7,10,18,.78) 100%),linear-gradient(180deg,rgba(7,10,18,.5) 0%,rgba(7,10,18,0) 32%,rgba(7,10,18,0) 52%,rgba(7,10,18,.88) 100%)}
body.theme-warm .hero-cover-glow{position:absolute;z-index:1;left:50%;top:38%;width:72vw;height:60vh;transform:translate(-50%,-50%);background:radial-gradient(closest-side,rgba(240,180,106,.2),rgba(240,180,106,0) 70%);filter:blur(30px);pointer-events:none;animation:warmDrift 16s ease-in-out infinite alternate}
@keyframes warmDrift{from{transform:translate(-52%,-50%) scale(1)}to{transform:translate(-46%,-54%) scale(1.08)}}
body.theme-warm .hero-cover-inner{position:relative;z-index:2;display:flex;flex-direction:column;justify-content:flex-end;min-height:min(90vh,920px);padding-top:150px;padding-bottom:96px;text-align:center}
body.theme-warm .hero-cover-copy{margin:0 auto;max-width:920px}
body.theme-warm .hero-cover .hero-summary{margin-left:auto;margin-right:auto}
body.theme-warm .hero-cover .hero-actions{justify-content:center}
body.theme-warm .hero-cover-caption{position:absolute;right:24px;bottom:22px;margin:0;font:400 11px/1.5 var(--mono);letter-spacing:.12em;text-transform:uppercase;color:rgba(246,241,232,.5)}

body.theme-warm .hero-split-grid .hero-title{font-size:clamp(42px,5.4vw,72px);line-height:1.02}
body.theme-warm .hero-split-grid{position:relative;display:grid;grid-template-columns:minmax(0,1fr);gap:32px;align-items:center;padding:56px 0 72px}
@media (min-width:768px){body.theme-warm .hero-split-grid{grid-template-columns:var(--split-track) minmax(0,1fr);gap:var(--split-gap);padding:72px 0 88px}}
body.theme-warm .hero-art-frame{margin:0}
body.theme-warm .frame-head{display:flex;align-items:center;gap:10px;padding:0 0 10px;font:500 10px/1.4 var(--mono);letter-spacing:.14em;text-transform:uppercase;color:rgba(246,241,232,.45)}
body.theme-warm .frame-rule{display:none}
body.theme-warm .hero-art-frame .art{aspect-ratio:4/3;border-radius:24px;border:1px solid rgba(255,255,255,.12);box-shadow:0 30px 80px rgba(0,0,0,.4)}
body.theme-warm .hero-art-frame figcaption{margin-top:12px;font-size:12px;color:rgba(246,241,232,.46)}

body.theme-warm .section-head{margin-bottom:30px}
body.theme-warm .section-title{margin:0;font:400 clamp(34px,4.2vw,54px)/1.04 var(--display);letter-spacing:-.008em;color:var(--cream)}
body.theme-warm .section-intro{margin:14px 0 0;max-width:46ch;font-size:15px;line-height:1.75;color:var(--cream-soft)}

body.theme-warm .work-grid{padding:56px 0 84px}
body.theme-warm .work-items{display:grid;grid-template-columns:minmax(0,1fr);gap:24px}
@media (min-width:768px){body.theme-warm .work-items{grid-template-columns:repeat(2,minmax(0,1fr))}}
@media (min-width:1024px){body.theme-warm .work-items{grid-template-columns:repeat(var(--work-cols,3),minmax(0,1fr))}}
body.theme-warm .work-card{display:flex;flex-direction:column;overflow:hidden;border-radius:22px;border:1px solid var(--line);background:rgba(255,255,255,.045);box-shadow:0 20px 50px rgba(0,0,0,.28);-webkit-backdrop-filter:blur(10px);backdrop-filter:blur(10px);transition:transform .35s cubic-bezier(.2,.8,.2,1),border-color .35s ease,box-shadow .35s ease}
body.theme-warm .work-card:hover{transform:translateY(-4px);border-color:rgba(255,214,160,.34);box-shadow:0 28px 70px rgba(0,0,0,.42)}
body.theme-warm .work-media{aspect-ratio:16/10;overflow:hidden;background:#141a28}
body.theme-warm .work-media svg{width:100%;height:100%;transition:transform .7s cubic-bezier(.2,.8,.2,1)}
body.theme-warm .work-card:hover .work-media svg{transform:scale(1.04)}
body.theme-warm .work-body{display:flex;flex-direction:column;gap:10px;flex:1;padding:22px 22px 24px}
body.theme-warm .work-meta{font:500 10.5px/1.6 var(--mono);letter-spacing:.14em;text-transform:uppercase;color:var(--amber)}
body.theme-warm .work-title{margin:0;font:400 28px/1.15 var(--display);letter-spacing:.004em;color:var(--cream)}
body.theme-warm .work-title a{text-decoration:none}
body.theme-warm .work-title a:hover{text-decoration:underline;text-underline-offset:5px;text-decoration-thickness:1px}
body.theme-warm .work-summary{margin:0;font-size:14.5px;line-height:1.72;color:var(--cream-soft)}
body.theme-warm .work-arrow{display:inline-flex;align-items:center;gap:6px;margin-top:auto;padding-top:8px;font:500 11px/1 var(--mono);letter-spacing:.12em;text-transform:uppercase;color:rgba(246,241,232,.5);text-decoration:none}
body.theme-warm .work-arrow::after{content:"→";color:var(--amber)}

body.theme-warm .about{padding:0 0 88px}
body.theme-warm .about-inner{display:grid;grid-template-columns:minmax(0,1fr);gap:24px;padding:36px;border-radius:28px;border:1px solid var(--line);background:linear-gradient(135deg,rgba(255,255,255,.07),rgba(255,255,255,.022));box-shadow:0 26px 70px rgba(0,0,0,.3);-webkit-backdrop-filter:blur(12px);backdrop-filter:blur(12px)}
@media (min-width:900px){body.theme-warm .about-inner{grid-template-columns:minmax(0,.8fr) minmax(0,1.2fr);gap:48px;padding:52px}}
body.theme-warm .about-title{margin:0;font:400 clamp(32px,3.6vw,44px)/1.08 var(--display);color:var(--cream)}
body.theme-warm .about-body{margin:0;font-size:16px;line-height:1.9;color:var(--cream-soft);white-space:pre-line}
body.theme-warm .about-facts{list-style:none;margin:26px 0 0;padding:0;border-top:1px solid var(--line)}
body.theme-warm .about-facts li{display:grid;grid-template-columns:72px minmax(0,1fr);gap:14px;padding:11px 0;border-bottom:1px solid rgba(255,255,255,.08);font-size:13.5px;align-items:baseline}
body.theme-warm .fact-label{font:500 10.5px/1.8 var(--mono);letter-spacing:.12em;text-transform:uppercase;color:rgba(246,241,232,.44)}
body.theme-warm .fact-value{color:rgba(246,241,232,.88)}

body.theme-warm .now{padding:0 0 88px}
body.theme-warm .now-head{margin-bottom:8px;padding-bottom:16px;border-bottom:1px solid var(--line)}
body.theme-warm .now-list{list-style:none;margin:0;padding:0}
body.theme-warm .now-item{display:grid;grid-template-columns:96px minmax(0,1fr);gap:18px;padding:18px 0;border-bottom:1px solid rgba(255,255,255,.1);align-items:baseline}
body.theme-warm .now-item.no-date{grid-template-columns:minmax(0,1fr)}
body.theme-warm .now-date{font:500 11px/1.7 var(--mono);letter-spacing:.12em;text-transform:uppercase;color:var(--amber)}
body.theme-warm .now-text{font-size:16px;line-height:1.72;color:var(--cream-soft)}
@media (max-width:600px){body.theme-warm .now-item{grid-template-columns:minmax(0,1fr);gap:4px}}

body.theme-warm .quote{padding:8px 0 88px}
body.theme-warm .quote-inner{position:relative;max-width:880px;margin:0 auto;padding:48px 20px;text-align:center}
body.theme-warm .quote-inner::before{content:"";position:absolute;inset:-10% 10%;background:radial-gradient(closest-side,rgba(240,180,106,.16),transparent 70%);filter:blur(24px);pointer-events:none}
body.theme-warm .quote-mark{display:block;font:400 74px/0.6 var(--display);color:var(--amber);margin-bottom:22px;position:relative}
body.theme-warm .quote-text{position:relative;margin:0;font:italic 400 clamp(30px,4.2vw,52px)/1.22 var(--display);letter-spacing:.004em;color:var(--cream);white-space:pre-line}
body.theme-warm .quote-source{position:relative;margin:22px 0 0;font:500 11px/1.6 var(--mono);letter-spacing:.14em;text-transform:uppercase;color:rgba(246,241,232,.46)}

body.theme-warm .links{padding:0 0 90px}
body.theme-warm .links-list{display:grid;grid-template-columns:minmax(0,1fr);gap:12px;margin-top:26px}
@media (min-width:768px){body.theme-warm .links-list{grid-template-columns:repeat(2,minmax(0,1fr))}}
body.theme-warm .link-row{display:flex;align-items:center;gap:14px;padding:16px 20px;border-radius:18px;border:1px solid rgba(255,255,255,.14);background:rgba(255,255,255,.05);text-decoration:none;transition:background .25s ease,border-color .25s ease,transform .25s ease}
body.theme-warm .link-row:hover{background:rgba(255,255,255,.1);border-color:rgba(255,214,160,.3);transform:translateY(-2px)}
body.theme-warm .link-label{font-size:15px;color:var(--cream)}
body.theme-warm .link-note{margin-left:auto;font-size:12px;color:rgba(246,241,232,.45);text-align:right}
body.theme-warm .link-arrow{color:var(--amber);font-family:var(--mono)}

body.theme-warm .image{padding:0 0 84px}
body.theme-warm .image-frame{margin:0;border-radius:26px;overflow:hidden;border:1px solid var(--line);box-shadow:0 30px 80px rgba(0,0,0,.35)}
body.theme-warm .image-frame .art{aspect-ratio:16/7}
body.theme-warm .image.image-spacing-compact{padding:0 0 40px}
body.theme-warm .image.image-spacing-normal{padding:0 0 84px}
body.theme-warm .image.image-spacing-airy{padding:40px 0 132px}
body.theme-warm .image.image-aspect-landscape .image-frame .art{aspect-ratio:4/3}
body.theme-warm .image.image-aspect-square .image-frame .art{aspect-ratio:1/1}
body.theme-warm .image.image-aspect-portrait .image-frame .art{aspect-ratio:4/5}
body.theme-warm .image-frame figcaption{display:flex;justify-content:space-between;gap:12px;padding:12px 18px;border-top:1px solid rgba(255,255,255,.08);background:rgba(255,255,255,.03);font-size:12.5px;color:rgba(246,241,232,.5)}

body.theme-warm .footer{padding:28px 0 40px;border-top:1px solid rgba(255,255,255,.1);font-size:13px;color:rgba(246,241,232,.5)}
body.theme-warm .footer-inner{display:flex;flex-wrap:wrap;gap:10px 24px;align-items:center;justify-content:space-between}
body.theme-warm .footer-note{margin:0}
body.theme-warm .footer-links{display:flex;flex-wrap:wrap;gap:4px 18px}
body.theme-warm .footer-links a,body.theme-warm .footer-links .plain-link{text-decoration:none;color:rgba(246,241,232,.72)}
body.theme-warm .footer-links a:hover{color:#fff;text-decoration:underline;text-underline-offset:4px}

body.theme-warm.mode-edit .ph{opacity:.42;font-style:italic}
body.theme-warm .empty-hint{margin:0;padding:20px 18px;border:1px dashed rgba(255,255,255,.24);border-radius:16px;font-size:13px;color:rgba(246,241,232,.5)}
@media (prefers-reduced-motion:reduce){body.theme-warm .hero-cover-glow{animation:none}body.theme-warm .work-card,body.theme-warm .work-media svg,body.theme-warm .cta,body.theme-warm .link-row{transition:none}}
`;

  const EDITORIAL = `
body.theme-editorial{
  --paper:#f2f1ec;--paper-2:#faf9f5;--ink:#141414;--ink-soft:#3b3a37;--muted:#66645e;--rule:rgba(20,20,20,.24);--accent:#1f2bff;
  --display:"Bodoni Moda","Times New Roman","Songti SC","STSong","Noto Serif CJK SC",serif;
  --serif:"Songti SC","STSong","Noto Serif CJK SC","SimSun",serif;
  --mono:"IBM Plex Mono",ui-monospace,"PingFang SC",monospace;
  --sans:"PingFang SC","Microsoft YaHei","Noto Sans CJK SC",ui-sans-serif,sans-serif;
  background:var(--paper);color:var(--ink);font:400 16px/1.75 var(--sans);
  -webkit-font-smoothing:antialiased;
}
body.theme-editorial a{color:var(--ink);text-decoration-thickness:2px;text-underline-offset:4px;text-decoration-color:var(--accent)}
body.theme-editorial a:hover{color:var(--accent)}
body.theme-editorial ::selection{background:var(--accent);color:var(--paper)}
body.theme-editorial :focus-visible{outline:2px solid var(--accent);outline-offset:3px}
body.theme-editorial .shell{width:100%;max-width:1168px;margin:0 auto;padding:0 16px}
@media (min-width:768px){body.theme-editorial .shell{padding:0 24px}}
body.theme-editorial .art{overflow:hidden;background:var(--paper-2)}
body.theme-editorial .art svg{width:100%;height:100%;display:block}

body.theme-editorial .masthead{border-top:6px solid var(--ink);border-bottom:1px solid var(--ink)}
body.theme-editorial .masthead-inner{display:flex;flex-wrap:wrap;align-items:flex-end;justify-content:space-between;gap:10px 24px;padding-top:18px;padding-bottom:12px}
body.theme-editorial .wordmark{font:700 clamp(26px,3vw,36px)/1 var(--display);letter-spacing:-.01em;text-transform:uppercase;text-decoration:none}
body.theme-editorial .wordmark:hover{color:var(--ink)}
body.theme-editorial .site-nav{display:flex;flex-wrap:wrap;gap:4px 20px;padding-bottom:4px}
body.theme-editorial .site-nav a,body.theme-editorial .site-nav .plain-link{font:500 11px/1.6 var(--mono);letter-spacing:.12em;text-transform:uppercase;text-decoration:none;border-bottom:1px solid transparent;padding-bottom:3px}
body.theme-editorial .site-nav a:hover{color:var(--accent);border-color:var(--accent)}

body.theme-editorial .hero-note{display:flex;align-items:center;gap:12px;margin:0 0 22px;font:500 11px/1.6 var(--mono);letter-spacing:.14em;text-transform:uppercase;color:var(--muted)}
body.theme-editorial .hero-note::after{content:"";flex:1;height:1px;background:var(--ink);opacity:.32}
body.theme-editorial .hero-title{margin:0;font:400 clamp(46px,6.2vw,84px)/0.98 var(--display);letter-spacing:-.022em;text-wrap:balance;overflow-wrap:anywhere}
body.theme-editorial .hero-summary{margin:26px 0 0;max-width:36em;font:400 17px/1.9 var(--serif);color:var(--ink-soft);white-space:pre-line}
body.theme-editorial .hero-actions{margin-top:30px}
body.theme-editorial .cta{display:inline-flex;align-items:baseline;gap:10px;padding-bottom:4px;border-bottom:2px solid var(--ink);font:500 12px/1.6 var(--mono);letter-spacing:.12em;text-transform:uppercase;text-decoration:none;color:var(--ink)}
body.theme-editorial .cta::after{content:"↗";font-size:15px;line-height:1;color:var(--accent)}
body.theme-editorial .cta:hover{color:var(--accent);border-color:var(--accent)}
body.theme-editorial .cta.plain{border-color:transparent;color:var(--muted)}

body.theme-editorial .hero-split-grid{position:relative;display:grid;grid-template-columns:minmax(0,1fr);gap:32px;padding:44px 0 64px}
@media (min-width:768px){body.theme-editorial .hero-split-grid{grid-template-columns:var(--split-track) minmax(0,1fr);gap:var(--split-gap);padding:60px 0 84px;align-items:start}}
body.theme-editorial .hero-art-frame{margin:0;padding-top:18px;position:relative}
body.theme-editorial .hero-art-frame::before{content:"";position:absolute;top:0;left:0;right:0;height:1px;background:var(--ink)}
body.theme-editorial .frame-head{display:flex;align-items:center;gap:10px;padding:0 0 8px;border-bottom:1px solid var(--rule);font:500 10.5px/1.5 var(--mono);letter-spacing:.1em;text-transform:uppercase;color:var(--muted)}
body.theme-editorial .frame-rule{display:none}
body.theme-editorial .hero-art-frame .art{aspect-ratio:4/3;border:1px solid var(--ink)}
body.theme-editorial .hero-art-frame figcaption{margin-top:10px;padding-top:8px;border-top:1px solid var(--rule);display:flex;justify-content:space-between;gap:12px;font:500 10.5px/1.5 var(--mono);letter-spacing:.08em;text-transform:uppercase;color:var(--muted)}

body.theme-editorial .hero-cover{position:relative;overflow:hidden;border-bottom:1px solid var(--ink);padding:0}
body.theme-editorial .hero-cover-bg{position:relative;opacity:1;aspect-ratio:16/7;overflow:hidden;border-bottom:1px solid var(--ink);background:var(--paper-2)}
body.theme-editorial .hero-cover-bg svg{width:100%;height:100%}
body.theme-editorial .hero-cover-glow{display:none}
body.theme-editorial .hero-cover-inner{position:relative;z-index:1;display:flex;flex-direction:column;justify-content:center;min-height:0;padding-top:44px;padding-bottom:56px}
body.theme-editorial .hero-cover-copy{max-width:900px}
body.theme-editorial .hero-title{font-size:clamp(42px,5.8vw,78px)}
body.theme-editorial .hero-cover .hero-summary{max-width:34em}
body.theme-editorial .hero-cover-caption{margin:32px 0 0;padding-top:10px;border-top:1px solid var(--rule);font:500 10.5px/1.5 var(--mono);letter-spacing:.1em;text-transform:uppercase;color:var(--muted)}

body.theme-editorial .section-head{display:grid;gap:12px;padding-bottom:20px;margin-bottom:30px;border-bottom:1px solid var(--ink)}
@media (min-width:768px){body.theme-editorial .section-head{grid-template-columns:minmax(0,1fr) minmax(0,28em);align-items:end;gap:32px}}
body.theme-editorial .section-title{margin:0;font:400 clamp(34px,4vw,54px)/1.02 var(--display);letter-spacing:-.018em}
body.theme-editorial .section-intro{margin:0;font:400 15px/1.75 var(--serif);color:var(--ink-soft)}

body.theme-editorial .work-grid{padding:60px 0 76px}
body.theme-editorial .work-items{display:grid;grid-template-columns:minmax(0,1fr);gap:38px 28px}
@media (min-width:768px){body.theme-editorial .work-items{grid-template-columns:repeat(2,minmax(0,1fr))}}
@media (min-width:1024px){body.theme-editorial .work-items{grid-template-columns:repeat(var(--work-cols,2),minmax(0,1fr))}}
body.theme-editorial .work-card{display:flex;flex-direction:column;gap:13px}
body.theme-editorial .work-media{aspect-ratio:4/3;overflow:hidden;background:var(--paper-2);border:1px solid var(--ink)}
body.theme-editorial .work-media svg{width:100%;height:100%;transition:transform .7s cubic-bezier(.2,.8,.2,1)}
body.theme-editorial .work-card:hover .work-media svg{transform:scale(1.03)}
body.theme-editorial .work-meta{font:500 10.5px/1.6 var(--mono);letter-spacing:.14em;text-transform:uppercase;color:var(--accent)}
body.theme-editorial .work-title{margin:0;font:400 clamp(24px,2.3vw,32px)/1.1 var(--display);letter-spacing:-.012em}
body.theme-editorial .work-title a{text-decoration:none;background-image:linear-gradient(var(--accent),var(--accent));background-size:0 2px;background-repeat:no-repeat;background-position:0 100%;transition:background-size .35s ease}
body.theme-editorial .work-title a:hover{background-size:100% 2px;color:var(--ink)}
body.theme-editorial .work-summary{margin:0;font:400 15px/1.75 var(--serif);color:var(--ink-soft)}
body.theme-editorial .work-arrow{display:inline-flex;align-items:center;gap:8px;margin-top:2px;font:500 11px/1 var(--mono);letter-spacing:.12em;text-transform:uppercase;color:var(--ink);text-decoration:none}
body.theme-editorial .work-arrow::after{content:"→";color:var(--accent)}

body.theme-editorial .about{padding:56px 0 76px;border-top:1px solid var(--ink)}
body.theme-editorial .about-inner{display:grid;grid-template-columns:minmax(0,1fr);gap:24px}
@media (min-width:900px){body.theme-editorial .about-inner{grid-template-columns:minmax(0,.85fr) minmax(0,1.15fr);gap:56px}}
body.theme-editorial .about-title{margin:0;font:400 clamp(36px,4vw,56px)/1.02 var(--display);letter-spacing:-.018em}
body.theme-editorial .about-body{margin:0;max-width:38em;font:400 17px/1.9 var(--serif);color:var(--ink-soft);white-space:pre-line}
body.theme-editorial .about-facts{list-style:none;margin:28px 0 0;padding:0;border-top:1px solid var(--ink)}
body.theme-editorial .about-facts li{display:grid;grid-template-columns:86px minmax(0,1fr);gap:14px;padding:10px 0;border-bottom:1px solid var(--rule)}
body.theme-editorial .fact-label{font:500 10.5px/1.8 var(--mono);letter-spacing:.12em;text-transform:uppercase;color:var(--muted)}
body.theme-editorial .fact-value{font:400 14.5px/1.7 var(--serif);color:var(--ink)}

body.theme-editorial .now{padding:56px 0 76px}
body.theme-editorial .now-head{margin-bottom:4px;padding-bottom:18px;border-bottom:1px solid var(--ink)}
body.theme-editorial .now-list{list-style:none;margin:0;padding:0}
body.theme-editorial .now-item{display:grid;grid-template-columns:96px minmax(0,1fr);gap:20px;padding:16px 0;border-bottom:1px solid var(--rule);align-items:baseline}
body.theme-editorial .now-item.no-date{grid-template-columns:minmax(0,1fr)}
body.theme-editorial .now-date{font:500 11px/1.6 var(--mono);letter-spacing:.1em;color:var(--accent)}
body.theme-editorial .now-text{font:400 16.5px/1.75 var(--serif);color:var(--ink)}
@media (max-width:600px){body.theme-editorial .now-item{grid-template-columns:minmax(0,1fr);gap:4px}}

body.theme-editorial .quote{padding:72px 0 80px;border-top:1px solid var(--ink)}
body.theme-editorial .quote-inner{position:relative;max-width:980px;padding-left:clamp(0px,6vw,84px)}
body.theme-editorial .quote-mark{position:absolute;left:0;top:-22px;font:700 clamp(80px,11vw,144px)/0.82 Georgia,"Times New Roman",serif;color:var(--accent);pointer-events:none}
@media (max-width:600px){body.theme-editorial .quote-mark{position:static;display:block;margin-bottom:-8px}}
body.theme-editorial .quote-text{margin:0;font:italic 400 clamp(30px,4.2vw,52px)/1.22 var(--display);letter-spacing:-.012em;color:var(--ink);white-space:pre-line}
body.theme-editorial .quote-source{margin:22px 0 0;font:500 11px/1.6 var(--mono);letter-spacing:.14em;text-transform:uppercase;color:var(--muted)}

body.theme-editorial .links{padding:56px 0 76px;border-top:1px solid var(--ink)}
body.theme-editorial .links-list{list-style:none;margin:28px 0 0;padding:0;border-top:1px solid var(--ink)}
body.theme-editorial .link-row{display:flex;flex-wrap:wrap;align-items:baseline;gap:8px 18px;padding:16px 0;border-bottom:1px solid var(--rule);text-decoration:none}
body.theme-editorial .link-label{font:400 clamp(26px,3vw,40px)/1.1 var(--display);letter-spacing:-.012em}
body.theme-editorial .link-note{font:400 13.5px/1.6 var(--serif);color:var(--muted);margin-right:auto}
body.theme-editorial .link-arrow{font:500 12px/1 var(--mono);color:var(--accent)}
body.theme-editorial .link-row:hover .link-label{color:var(--accent)}

body.theme-editorial .image{padding:56px 0 72px}
body.theme-editorial .image-frame{margin:0}
body.theme-editorial .image-frame .art{aspect-ratio:16/7;border:1px solid var(--ink)}
body.theme-editorial .image.image-spacing-compact{padding:24px 0 32px}
body.theme-editorial .image.image-spacing-normal{padding:56px 0 72px}
body.theme-editorial .image.image-spacing-airy{padding:88px 0 116px}
body.theme-editorial .image.image-aspect-landscape .image-frame .art{aspect-ratio:4/3}
body.theme-editorial .image.image-aspect-square .image-frame .art{aspect-ratio:1/1}
body.theme-editorial .image.image-aspect-portrait .image-frame .art{aspect-ratio:4/5}
body.theme-editorial .image-frame figcaption{display:flex;justify-content:space-between;gap:12px;padding-top:10px;margin-top:10px;border-top:1px solid var(--rule);font:500 10.5px/1.5 var(--mono);letter-spacing:.1em;text-transform:uppercase;color:var(--muted)}

body.theme-editorial .footer{padding:22px 0 34px;border-top:2px solid var(--ink);font:500 11px/1.6 var(--mono);letter-spacing:.06em;color:var(--muted)}
body.theme-editorial .footer-inner{display:flex;flex-wrap:wrap;gap:10px 24px;align-items:baseline;justify-content:space-between}
body.theme-editorial .footer-note{margin:0}
body.theme-editorial .footer-links{display:flex;flex-wrap:wrap;gap:4px 18px}
body.theme-editorial .footer-links a,body.theme-editorial .footer-links .plain-link{text-decoration:none;border-bottom:1px solid transparent;padding-bottom:2px;color:var(--ink)}
body.theme-editorial .footer-links a:hover{color:var(--accent);border-color:var(--accent)}

body.theme-editorial.mode-edit .ph{opacity:.4;font-style:italic}
body.theme-editorial .empty-hint{margin:0;padding:18px;border:1px dashed var(--rule);font:400 14px/1.7 var(--serif);color:var(--muted)}
@media (prefers-reduced-motion:reduce){body.theme-editorial .work-media svg,body.theme-editorial .work-title a{transition:none}}
`;

  const TIDE = `
body.theme-tide-index{
  --salt:#DDEEE8;--paper:#F4F8F2;--wash:#CFE4DB;--pine:#14332D;--soft:#36564E;--muted:#4D6A61;
  --rule:rgba(20,51,45,.22);--yellow:#F1C65B;
  --sans:ui-sans-serif,system-ui,-apple-system,"Segoe UI","PingFang SC","Microsoft YaHei","Noto Sans CJK SC",sans-serif;
  --mono:"IBM Plex Mono",ui-monospace,SFMono-Regular,Menlo,Consolas,"PingFang SC",monospace;
  background:var(--salt);color:var(--pine);font:400 15.5px/1.75 var(--sans);
  -webkit-font-smoothing:antialiased;
}
body.theme-tide-index a{text-decoration-thickness:1px;text-underline-offset:4px;text-decoration-color:rgba(20,51,45,.35)}
body.theme-tide-index a:hover{text-decoration-color:var(--pine)}
body.theme-tide-index ::selection{background:var(--yellow);color:var(--pine)}
body.theme-tide-index :focus-visible{outline:2px solid var(--pine);outline-offset:3px}
body.theme-tide-index .shell{width:100%;max-width:1168px;margin:0 auto;padding:0 16px}
@media (min-width:768px){body.theme-tide-index .shell{padding:0 24px}}
body.theme-tide-index .art{overflow:hidden;background:var(--wash)}
body.theme-tide-index .art svg{width:100%;height:100%;display:block}

body.theme-tide-index .masthead{border-bottom:1.5px solid var(--pine)}
body.theme-tide-index .masthead-inner{display:flex;flex-wrap:wrap;align-items:center;gap:8px 20px;padding-top:16px;padding-bottom:16px}
body.theme-tide-index .wordmark{display:inline-flex;align-items:center;gap:9px;font:800 19px/1 var(--sans);letter-spacing:-.01em;text-decoration:none;padding:3px 2px}
body.theme-tide-index .wordmark::before{content:"";width:9px;height:9px;background:var(--yellow);border:1.5px solid var(--pine)}
body.theme-tide-index .site-nav{display:flex;flex-wrap:wrap;gap:2px 18px;margin-left:auto}
body.theme-tide-index .site-nav a,body.theme-tide-index .site-nav .plain-link{display:inline-flex;align-items:center;min-height:32px;padding:0 2px;font:500 11px/1.4 var(--mono);letter-spacing:.06em;text-transform:uppercase;text-decoration:none;border-bottom:1px solid transparent}
body.theme-tide-index .site-nav a:hover{border-color:var(--pine)}

body.theme-tide-index .hero-split-grid{position:relative;display:grid;grid-template-columns:minmax(0,1fr);gap:32px;align-items:center;padding:48px 0 44px}
@media (min-width:768px){body.theme-tide-index .hero-split-grid{grid-template-columns:var(--split-track) minmax(0,1fr);gap:var(--split-gap);padding:56px 0 60px}}
body.theme-tide-index .hero-copy{min-width:0}
body.theme-tide-index .hero-note{display:inline-flex;align-items:center;gap:8px;margin:0 0 18px;font:500 11px/1.6 var(--mono);letter-spacing:.06em;text-transform:uppercase;color:var(--soft)}
body.theme-tide-index .hero-note::before{content:"";width:8px;height:8px;background:var(--yellow);border:1.5px solid var(--pine)}
body.theme-tide-index .hero-title{margin:0;font:800 clamp(38px,5.4vw,66px)/1.07 var(--sans);letter-spacing:-.032em;text-wrap:balance;overflow-wrap:anywhere}
body.theme-tide-index .hero-summary{margin:20px 0 0;max-width:44ch;font-size:16px;line-height:1.82;color:var(--soft);white-space:pre-line}
body.theme-tide-index .hero-actions{margin-top:28px}
body.theme-tide-index .cta{display:inline-flex;align-items:center;gap:10px;padding:12px 17px;border:1.5px solid var(--pine);background:var(--pine);color:var(--paper);font:600 13px/1 var(--sans);letter-spacing:.01em;text-decoration:none;border-radius:2px}
body.theme-tide-index .cta::after{content:"→";color:var(--yellow);font-family:var(--mono);font-weight:500}
body.theme-tide-index .cta:hover{background:var(--paper);color:var(--pine)}
body.theme-tide-index .cta.plain{background:var(--paper);color:var(--pine)}
body.theme-tide-index .hero-art-frame{margin:0;border:1.5px solid var(--pine);background:var(--paper);box-shadow:0 18px 40px rgba(20,51,45,.12)}
body.theme-tide-index .frame-head{display:flex;align-items:center;gap:10px;padding:9px 12px;border-bottom:1px solid var(--rule);font:500 10px/1 var(--mono);letter-spacing:.06em;text-transform:uppercase;color:var(--soft)}
body.theme-tide-index .frame-rule{flex:1;height:6px;background:repeating-linear-gradient(90deg,var(--pine) 0 1px,transparent 1px 5px)}
body.theme-tide-index .hero-art-frame .art{aspect-ratio:4/3}
body.theme-tide-index .hero-art-frame figcaption{padding:9px 12px;border-top:1px solid var(--rule);font:400 10.5px/1.5 var(--mono);color:var(--muted)}

body.theme-tide-index .hero-cover{position:relative;overflow:hidden;background:var(--pine);color:var(--paper);padding-top:72px}
@media (min-width:768px){body.theme-tide-index .masthead + .hero-cover{margin-top:-68px}}
body.theme-tide-index .hero-cover-bg{position:absolute;inset:0;z-index:0;background:#0D2621}
body.theme-tide-index .hero-cover-bg svg{width:100%;height:100%}
body.theme-tide-index .hero-cover::before{content:"";position:absolute;inset:0;z-index:1;background:linear-gradient(180deg,rgba(13,38,33,.3) 0%,rgba(13,38,33,.46) 48%,rgba(13,38,33,.88) 100%)}
body.theme-tide-index .hero-cover-glow{position:absolute;inset:0;z-index:1;background:radial-gradient(ellipse at 72% 36%,rgba(241,198,91,.22),transparent 55%);pointer-events:none}
body.theme-tide-index .hero-cover-inner{position:relative;z-index:2;display:flex;flex-direction:column;justify-content:flex-end;min-height:460px;padding-top:88px;padding-bottom:64px}
body.theme-tide-index .hero-cover-copy{max-width:720px}
body.theme-tide-index .hero-cover .hero-note{color:#D5E8E1}
body.theme-tide-index .hero-cover .hero-note::before{border-color:var(--paper)}
body.theme-tide-index .hero-cover .hero-title{color:#F4F8F2}
body.theme-tide-index .hero-cover .hero-summary{color:rgba(244,248,242,.82)}
body.theme-tide-index .hero-cover .cta{background:var(--yellow);border-color:var(--yellow);color:var(--pine)}
body.theme-tide-index .hero-cover .cta::after{color:var(--pine)}
body.theme-tide-index .hero-cover .cta:hover{background:transparent;color:var(--yellow)}
body.theme-tide-index .hero-cover-caption{position:absolute;right:24px;bottom:18px;margin:0;font:400 10.5px/1.5 var(--mono);color:rgba(244,248,242,.65)}

body.theme-tide-index .section-head{display:flex;flex-wrap:wrap;align-items:baseline;justify-content:space-between;gap:8px 24px;padding-bottom:16px;border-bottom:1.5px solid var(--pine)}
body.theme-tide-index .section-title{margin:0;font:800 clamp(26px,2.9vw,36px)/1.15 var(--sans);letter-spacing:-.022em}
body.theme-tide-index .section-intro{margin:0;max-width:46ch;font:400 12.5px/1.65 var(--mono);color:var(--muted)}

body.theme-tide-index .work-grid{padding:24px 0 64px}
body.theme-tide-index .work-items{display:grid;grid-template-columns:repeat(var(--work-cols,3),minmax(0,1fr));gap:20px;margin-top:24px}
body.theme-tide-index .work-card{display:flex;flex-direction:column;background:var(--paper);border:1.5px solid var(--pine);transition:transform .2s ease,box-shadow .2s ease;min-width:0}
body.theme-tide-index .work-card:hover{transform:translateY(-3px);box-shadow:0 14px 30px rgba(20,51,45,.15)}
body.theme-tide-index .work-media{aspect-ratio:16/10;background:var(--wash);border-bottom:1px solid var(--rule)}
body.theme-tide-index .work-media svg{width:100%;height:100%}
body.theme-tide-index .work-body{display:flex;flex-direction:column;flex:1;padding:16px 16px 18px}
body.theme-tide-index .work-meta{align-self:flex-start;margin:0 0 10px;padding:3px 7px;background:var(--yellow);color:var(--pine);font:500 10px/1.35 var(--mono);letter-spacing:.04em}
body.theme-tide-index .work-title{margin:0 0 8px;font:700 19px/1.35 var(--sans);letter-spacing:-.01em;overflow-wrap:anywhere}
body.theme-tide-index .work-title a{text-decoration:none}
body.theme-tide-index .work-title a:hover{text-decoration:underline;text-decoration-thickness:1px;text-underline-offset:4px}
body.theme-tide-index .work-summary{margin:0 0 14px;font-size:13.5px;line-height:1.68;color:var(--soft)}
body.theme-tide-index .work-arrow{margin-top:auto;display:inline-flex;align-items:center;gap:6px;font:500 10.5px/1.4 var(--mono);letter-spacing:.06em;text-transform:uppercase}
body.theme-tide-index .work-arrow::after{content:"→";color:var(--pine)}

body.theme-tide-index .about{padding:8px 0 64px}
body.theme-tide-index .about-inner{display:grid;grid-template-columns:minmax(0,1fr);gap:22px}
@media (min-width:900px){body.theme-tide-index .about-inner{grid-template-columns:minmax(180px,.72fr) minmax(0,1.6fr);gap:48px;align-items:start}}
body.theme-tide-index .about-title{margin:0;font:800 clamp(25px,2.7vw,34px)/1.2 var(--sans);letter-spacing:-.02em}
body.theme-tide-index .about-body{margin:0 0 22px;font-size:16px;line-height:1.85;color:var(--soft);max-width:62ch}
body.theme-tide-index .about-facts{list-style:none;margin:0;padding:0}
body.theme-tide-index .about-facts li{display:grid;grid-template-columns:74px minmax(0,1fr);gap:14px;padding:10px 0;border-top:1px solid var(--rule);align-items:baseline}
body.theme-tide-index .about-facts li:last-child{border-bottom:1px solid var(--rule)}
body.theme-tide-index .fact-label{font:500 10.5px/1.7 var(--mono);letter-spacing:.05em;text-transform:uppercase;color:var(--muted)}
body.theme-tide-index .fact-value{font-size:14px;line-height:1.65;color:var(--pine)}

body.theme-tide-index .now{padding:8px 0 64px}
body.theme-tide-index .now-head{padding-bottom:16px;border-bottom:1.5px solid var(--pine)}
body.theme-tide-index .now-head .section-title{margin:0}
body.theme-tide-index .now-list{list-style:none;margin:0;padding:0}
body.theme-tide-index .now-item{display:grid;grid-template-columns:112px minmax(0,1fr);gap:16px;padding:16px 0;border-bottom:1px solid var(--rule);align-items:baseline}
body.theme-tide-index .now-item.no-date{grid-template-columns:minmax(0,1fr)}
body.theme-tide-index .now-date{font:500 11px/1.6 var(--mono);letter-spacing:.03em;color:var(--pine)}
body.theme-tide-index .now-text{font-size:15px;line-height:1.72;color:var(--pine)}

body.theme-tide-index .quote{padding:8px 0 64px}
body.theme-tide-index .quote-inner{position:relative;padding:32px 0 28px;border-top:1.5px solid var(--pine);border-bottom:1.5px solid var(--pine)}
body.theme-tide-index .quote-mark{display:block;font:800 46px/.72 var(--sans);color:var(--yellow);-webkit-text-stroke:1px var(--pine)}
body.theme-tide-index .quote-text{margin:12px 0 0;max-width:25em;font:700 clamp(24px,3.2vw,38px)/1.38 var(--sans);letter-spacing:-.022em;color:var(--pine);text-wrap:balance}
body.theme-tide-index .quote-source{margin:16px 0 0;display:flex;align-items:center;gap:10px;font:500 11px/1.5 var(--mono);letter-spacing:.05em;color:var(--muted)}
body.theme-tide-index .quote-source::before{content:"";width:24px;height:6px;background:var(--yellow);border:1px solid var(--pine)}

body.theme-tide-index .links{padding:8px 0 64px}
body.theme-tide-index .links-list{list-style:none;margin:0;padding:0}
body.theme-tide-index .link-row{display:flex;flex-wrap:wrap;align-items:baseline;gap:7px 18px;padding:18px 0;border-bottom:1px solid var(--rule);text-decoration:none}
body.theme-tide-index .link-row:hover .link-label{color:#081C18}
body.theme-tide-index .link-label{font:700 clamp(19px,2vw,24px)/1.3 var(--sans);letter-spacing:-.012em}
body.theme-tide-index .link-note{margin-left:auto;font-size:13px;line-height:1.6;color:var(--muted);text-align:right}
body.theme-tide-index .link-arrow{display:inline-flex;align-items:center;justify-content:center;width:24px;height:24px;background:var(--yellow);border:1px solid var(--pine);font:500 12px/1 var(--mono);color:var(--pine)}
body.theme-tide-index .link-row:hover .link-arrow{background:var(--pine);color:var(--yellow)}

body.theme-tide-index .image{padding:24px 0 64px;scroll-margin-block-start:1.25rem}
body.theme-tide-index .image-frame{position:relative;margin:0;border:1.5px solid var(--pine);background:var(--paper)}
body.theme-tide-index .image-frame .art{aspect-ratio:16/7;background:var(--wash)}
body.theme-tide-index .image.image-spacing-compact{padding:12px 0 36px}
body.theme-tide-index .image.image-spacing-normal{padding:24px 0 64px}
body.theme-tide-index .image.image-spacing-airy{padding:48px 0 104px}
body.theme-tide-index .image.image-aspect-landscape .image-frame .art{aspect-ratio:4/3}
body.theme-tide-index .image.image-aspect-square .image-frame .art{aspect-ratio:1/1}
body.theme-tide-index .image.image-aspect-portrait .image-frame .art{aspect-ratio:4/5}
body.theme-tide-index .image-frame figcaption{display:flex;justify-content:space-between;gap:12px;padding:10px 14px;border-top:1px solid var(--rule);font:500 10.5px/1.55 var(--mono);letter-spacing:.04em;color:var(--muted)}
body.theme-tide-index.mode-export .image:target .image-frame{box-shadow:0 0 0 2px var(--yellow),0 18px 36px rgba(20,51,45,.16)}
body.theme-tide-index.mode-export .image:target .image-frame::after{content:"";position:absolute;inset-block-start:0;inset-inline-end:1rem;inline-size:2.25rem;block-size:.5rem;background:repeating-linear-gradient(90deg,var(--pine) 0 1px,var(--yellow) 1px 7px);pointer-events:none}

body.theme-tide-index .footer{padding:24px 0 36px;border-top:1.5px solid var(--pine);font:500 10.5px/1.7 var(--mono);letter-spacing:.04em;color:var(--muted)}
body.theme-tide-index .footer-inner{display:flex;flex-wrap:wrap;gap:10px 24px;align-items:center;justify-content:space-between}
body.theme-tide-index .footer-note{margin:0}
body.theme-tide-index .footer-links{display:flex;flex-wrap:wrap;gap:4px 18px}
body.theme-tide-index .footer-links a,body.theme-tide-index .footer-links .plain-link{text-decoration:none;border-bottom:1px solid transparent;padding-bottom:2px;color:var(--pine)}
body.theme-tide-index .footer-links a:hover{border-color:var(--pine)}

body.theme-tide-index.mode-edit .ph{opacity:.45}
body.theme-tide-index .empty-hint{margin:0;padding:18px;border:1px dashed var(--rule);font:400 13px/1.7 var(--sans);color:var(--muted)}
@media (prefers-reduced-motion:reduce){body.theme-tide-index .work-card,body.theme-tide-index .work-card:hover{transition:none;transform:none}}
`;

  const EDIT_CSS = `
body.mode-edit{cursor:default}
body.mode-edit [data-block-id]{position:relative;cursor:pointer;outline:2px solid transparent;outline-offset:-2px;transition:outline-color .12s ease}
body.mode-edit [data-block-id]:hover{outline-color:rgba(47,107,255,.42)}
body.mode-edit [data-block-id].is-selected{outline-color:#2f6bff;outline-offset:-2px}
body.mode-edit [data-block-id] a,body.mode-edit [data-block-id] button{pointer-events:none}
body.mode-edit .dtl-block-tag{position:absolute;top:10px;left:10px;z-index:30;display:inline-flex;align-items:center;gap:6px;max-width:calc(100% - 20px);padding:4px 9px;border-radius:999px;background:rgba(17,24,39,.88);color:#fff;font:500 10.5px/1.4 ui-monospace,Consolas,monospace;letter-spacing:.02em;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;opacity:0;pointer-events:none;transition:opacity .15s ease;box-shadow:0 6px 18px rgba(0,0,0,.22)}
body.mode-edit [data-block-id]:hover > .dtl-block-tag,body.mode-edit [data-block-id].is-selected > .dtl-block-tag{opacity:1}
body.mode-edit [data-block-id].is-selected > .dtl-block-tag{background:#2f6bff}
body.mode-edit .split-handle{position:absolute;top:12px;bottom:12px;left:calc(var(--split-track) + (var(--split-gap) / 2));width:14px;margin-left:-7px;z-index:25;display:none;align-items:center;justify-content:center;cursor:col-resize;touch-action:none;border-radius:999px;background:rgba(47,107,255,.16);border:1px solid rgba(47,107,255,.75);box-shadow:0 2px 8px rgba(0,0,0,.12)}
body.mode-edit .split-handle::before{content:"";width:2px;height:26px;border-radius:2px;background:#2f6bff}
body.mode-edit .split-handle:focus-visible{outline:2px solid #2f6bff;outline-offset:2px}
@media (min-width:768px){body.mode-edit .hero-split-grid .split-handle{display:flex}}
`;

  T.fontFaces = fontFaces;
  T.css = function css(themeId, mode = 'export') {
    const themes = { paper: PAPER, warm: WARM, editorial: EDITORIAL, 'tide-index': TIDE };
    const theme = themes[themeId] || '';
    return [
      fontFaces(themeId),
      BASE,
      theme,
      mode === 'edit' ? EDIT_CSS : '',
    ].join('\n');
  };
})();
