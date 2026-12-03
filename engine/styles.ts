// The section kit's styles. One sheet serves every direction: the direction sets the tokens on
// :root (engine/render.ts) and a few [data-dir] rules change composition. Motion states only apply
// under html.js, so a page without scripts shows everything.

export const KIT_CSS = String.raw`
*,*::before,*::after{box-sizing:border-box}
html{-webkit-text-size-adjust:100%;text-rendering:optimizeLegibility}
html.lenis,html.lenis body{height:auto}
.lenis.lenis-smooth{scroll-behavior:auto!important}
body{margin:0;background:var(--bg);color:var(--ink);font:400 16px/1.6 var(--f-body),ui-sans-serif,system-ui,sans-serif;-webkit-font-smoothing:antialiased;overflow-x:hidden}
img,video,canvas{display:block;max-width:100%}
a{color:inherit;text-decoration:none}
button{font:inherit;color:inherit;background:none;border:0;cursor:pointer}
::selection{background:var(--accent);color:var(--on-accent)}
.sr{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)}
.wrap{width:min(1240px,100% - 2*var(--gut));margin-inline:auto}
:root{--gut:clamp(18px,4vw,48px);--ease:cubic-bezier(.22,1,.36,1);--ease-io:cubic-bezier(.65,0,.35,1);interpolate-size:allow-keywords}
:focus-visible{outline:2px solid var(--accent);outline-offset:3px}
[data-count]{font-variant-numeric:tabular-nums}

/* Type */
.display{font-family:var(--f-display),ui-sans-serif,sans-serif;font-weight:var(--d-weight);letter-spacing:var(--d-track);line-height:var(--d-lead);text-transform:var(--d-case);margin:0;text-wrap:balance}
.acc{font-family:var(--f-accent),serif;font-style:italic;font-weight:400;letter-spacing:-.02em;text-transform:none;color:var(--acc-ink)}
[data-dir=studio] .acc{color:var(--accent);font-size:.92em}
[data-dir=editorial] .acc{font-weight:300}
.kicker{font:500 12px/1 var(--f-mono),ui-monospace,monospace;letter-spacing:.14em;text-transform:uppercase;color:var(--muted);display:inline-flex;align-items:center;gap:10px;margin:0 0 22px}
.kicker::before{content:"";width:18px;height:1px;background:currentColor;opacity:.6}
.h2{font-size:clamp(34px,5.4vw,76px)}
.lead{font-size:clamp(16px,1.35vw,19px);line-height:1.6;color:var(--muted);max-width:56ch;margin:0}

/* Buttons */
.btn{--b:var(--ink);display:inline-flex;align-items:center;gap:10px;height:52px;padding:0 26px;border-radius:999px;font-weight:500;font-size:15px;letter-spacing:-.01em;white-space:nowrap;transition:background-color .3s,color .3s,border-color .3s,box-shadow .4s var(--ease),scale .16s var(--ease);-webkit-tap-highlight-color:transparent}
.btn:active{scale:.97}
.btn>span{display:inline-block}
.btn-primary{background:var(--ink);color:var(--bg)}
.btn-ghost{border:1px solid var(--line-strong);background:color-mix(in srgb,var(--bg) 30%,transparent);backdrop-filter:blur(12px);-webkit-backdrop-filter:blur(12px)}
.btn .arr{transition:transform .35s var(--ease)}
[data-dir=studio] .btn{border-radius:0;text-transform:uppercase;font-weight:600;letter-spacing:.02em;font-size:14px}
[data-dir=studio] .btn-primary{background:var(--accent);color:var(--on-accent)}

/* Nav: a floating glass pill */
.nav{position:fixed;inset:16px var(--gut) auto;z-index:50;display:flex;justify-content:center;pointer-events:none}
.nav-pill{pointer-events:auto;width:min(1240px,100%);display:flex;align-items:center;gap:20px;padding:8px 8px 8px 20px;border-radius:999px;border:1px solid var(--line);background:color-mix(in srgb,var(--bg) 55%,transparent);backdrop-filter:blur(18px) saturate(1.4);-webkit-backdrop-filter:blur(18px) saturate(1.4);transition:transform .5s var(--ease),background-color .4s,box-shadow .4s,border-color .4s}
.nav.scrolled .nav-pill{background:color-mix(in srgb,var(--bg) 80%,transparent);box-shadow:0 14px 34px -18px rgba(0,0,0,.45)}
[data-dir=studio] .nav-pill,[data-dir=editorial] .nav-pill{border-radius:var(--r)}
.brand{display:flex;align-items:center;gap:10px;font-weight:600;letter-spacing:-.02em;font-size:16px;margin-right:auto}
.mark{width:26px;height:26px;border-radius:8px;background:var(--accent);color:var(--on-accent);display:grid;place-items:center;font:700 13px/1 var(--f-display),sans-serif}
.nav-links{display:flex;gap:28px;font-size:14px;color:var(--muted)}
.nav-links a{padding-bottom:2px;background:linear-gradient(currentColor,currentColor) 0 100%/0 1px no-repeat;transition:color .3s,background-size .45s var(--ease)}
.nav .btn{height:40px;padding:0 18px;font-size:14px}
.nav.hide .nav-pill{transform:translateY(-140%)}
@media (max-width:820px){.nav-links{display:none}.nav{inset:10px 12px auto}}

/* Hero, shared */
.hero{position:relative;min-height:100svh;display:flex;flex-direction:column;overflow:clip;isolation:isolate}
.media{position:absolute;inset:0;overflow:hidden;background:var(--bg)}
.media canvas,.media img,.media video{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
.js .media img,.js .media video{opacity:0;transition:opacity 1.4s var(--ease)}
.js .media img.ok,.js .media video.ok{opacity:1}
.vfilm{position:relative;height:340svh;background:#000;color:#fff}
.vf-stage{position:sticky;top:0;height:100svh;overflow:hidden}
.vf-stage video{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;transform:scale(1.04);transform-origin:50% 50%;will-change:transform;opacity:0;transition:opacity 1s var(--ease)}
.vf-stage video.ok{opacity:1}
.vf-shade{position:absolute;inset:0;background:linear-gradient(to top,rgba(0,0,0,.72),rgba(0,0,0,.08) 55%,rgba(0,0,0,.35));pointer-events:none}
.vf-beats{position:absolute;inset:auto 0 12svh;display:grid}
.vf-beat{grid-area:1/1;max-width:640px;opacity:0;transform:translateY(28px);filter:blur(6px);transition:opacity .7s var(--ease),transform .9s var(--ease),filter .7s var(--ease)}
.vf-beat.on{opacity:1;transform:none;filter:none}
.vf-beat .num{font:500 12px/1 var(--f-mono),monospace;opacity:.7;letter-spacing:.1em}
.vf-beat h3{font-size:clamp(34px,5.4vw,84px);margin:.25em 0 .2em;color:#fff}
.vf-beat p{font-size:clamp(15px,1.3vw,18px);line-height:1.55;opacity:.85;max-width:46ch}
.vf-bar{position:absolute;left:var(--gut);right:var(--gut);bottom:5svh;height:2px;background:rgba(255,255,255,.2)}
.vf-bar i{position:absolute;inset:0;transform-origin:0 50%;transform:scaleX(var(--p,0));background:var(--accent)}
.vfilm .credit{color:rgba(255,255,255,.6);bottom:calc(5svh + 10px)}
.media canvas.model{opacity:0;transition:opacity 1.6s var(--ease),transform 1.6s var(--ease);transform:translateY(4%) scale(.96)}
.media canvas.model.ok{opacity:1;transform:none}
.has-model::after{content:"";position:absolute;inset:auto 0 0;height:30%;background:linear-gradient(transparent,var(--bg));pointer-events:none;opacity:.55}
.veil{position:absolute;inset:0;pointer-events:none}
.legal .credits{flex:1 1 100%;order:3;font-size:11px;opacity:.6;line-height:1.6}.legal .credits a{color:inherit}
.credit{position:absolute;right:var(--gut);bottom:14px;z-index:3;font:400 11px/1 var(--f-mono),monospace;color:var(--muted);opacity:.7}

/* Hero: centre (nocturne, aurora) */
.hero-center .media{transform:scale(calc(1 + var(--hp,0)*.12));transform-origin:50% 40%}
.hero-center .media.has-model{transform:none}
.hero-center .veil{background:radial-gradient(55% 42% at 50% 50%,color-mix(in srgb,var(--bg) 40%,transparent),transparent 80%),radial-gradient(120% 80% at 50% 40%,transparent 0,color-mix(in srgb,var(--bg) 35%,transparent) 55%,var(--bg) 100%),linear-gradient(to bottom,color-mix(in srgb,var(--bg) 40%,transparent),transparent 30%,transparent 60%,var(--bg))}
.hero-center .inner{position:relative;z-index:2;flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;padding:140px var(--gut) 40px;transform:translateY(calc(var(--hp,0)*-80px));opacity:calc(1 - var(--hp,0)*1.3)}
.hero-center .display{font-size:clamp(46px,8.4vw,132px);max-width:14ch}
.hero-center .lead{margin:28px auto 0;text-align:center;color:color-mix(in srgb,var(--ink) 72%,transparent)}
.pill{display:inline-flex;align-items:center;gap:10px;padding:7px 14px 7px 8px;border-radius:999px;border:1px solid var(--line-strong);background:color-mix(in srgb,var(--bg) 40%,transparent);backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px);font-size:13px;color:color-mix(in srgb,var(--ink) 85%,transparent);margin-bottom:30px}
.pill .dot{width:20px;height:20px;border-radius:50%;background:var(--accent);box-shadow:0 0 18px var(--accent);position:relative}
.pill .dot::after{content:"";position:absolute;inset:6px;border-radius:50%;background:var(--bg)}
.actions{display:flex;gap:12px;flex-wrap:wrap;justify-content:center;margin-top:38px}
.hero-stats{position:relative;z-index:2;display:grid;grid-template-columns:repeat(3,1fr);border-top:1px solid var(--line);opacity:calc(1 - var(--hp,0)*2)}
.hero-stats>div{padding:22px var(--gut);display:flex;align-items:baseline;gap:14px}
.hero-stats>div+div{border-left:1px solid var(--line)}
.hero-stats b{font:var(--d-weight) clamp(26px,2.6vw,38px)/1 var(--f-display),sans-serif;letter-spacing:-.04em}
.hero-stats span{font-size:13px;color:var(--muted);line-height:1.3}
@media (max-width:720px){.hero-stats{grid-template-columns:1fr}.hero-stats>div+div{border-left:0;border-top:1px solid var(--line)}.hero-stats>div{padding:14px var(--gut)}.hero-center .inner{padding-top:120px}}

/* Hero: split (editorial) */
.hero-split{padding:120px 0 0;min-height:auto}
.hero-split .grid{display:grid;grid-template-columns:1.05fr .95fr;gap:clamp(28px,5vw,80px);align-items:end;width:min(1240px,100% - 2*var(--gut));margin:0 auto}
.hero-split .display{font-size:clamp(48px,7.4vw,118px)}
.hero-split .lead{margin-top:30px}
.hero-split .actions{justify-content:flex-start}
.hero-split .frame{position:relative;aspect-ratio:4/5;border-radius:999px 999px var(--r) var(--r);overflow:hidden;background:var(--surface);transform:translateY(calc(var(--hp,0)*40px))}
.hero-split .frame .media{inset:-8% 0;transform:translateY(calc(var(--hp,0)*-8%)) scale(1.06)}
.hero-split .meta{display:flex;justify-content:space-between;gap:20px;border-top:1px solid var(--line);margin-top:48px;padding-top:18px;font-size:13px;color:var(--muted)}
.hero-split .meta b{display:block;font:var(--d-weight) 30px/1 var(--f-display),serif;color:var(--ink);letter-spacing:-.03em;margin-bottom:6px}
@media (max-width:860px){.hero-split .grid{grid-template-columns:1fr}.hero-split .frame{aspect-ratio:4/3.4;border-radius:200px 200px var(--r) var(--r)}}

/* Hero: kinetic (studio) */
.hero-kinetic{padding:110px 0 0;justify-content:space-between;min-height:100svh}
.hero-kinetic .lines{display:flex;flex-direction:column;gap:.04em;overflow:clip;padding:0 var(--gut)}
.hero-kinetic .line{white-space:nowrap;display:flex;align-items:center;gap:.25em;transform:translateX(calc(var(--hp,0)*var(--dx,0)*1%))}
.hero-kinetic .line:nth-child(2){justify-content:flex-end}
.hero-kinetic .blob{display:inline-block;width:1.5em;height:.78em;border-radius:999px;overflow:hidden;position:relative;vertical-align:middle;flex:none;background:var(--ink)}
.hero-kinetic .blob canvas,.hero-kinetic .blob img,.hero-kinetic .blob video{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
.hero-kinetic .foot{display:grid;grid-template-columns:1fr auto;align-items:end;gap:24px;padding:28px var(--gut) 34px;border-top:1px solid var(--line);margin-top:28px}
.hero-kinetic .actions{margin:0}
@media (max-width:720px){.hero-kinetic .foot{grid-template-columns:1fr}.hero-kinetic .actions{justify-content:flex-start}}


/* Hero: cinema (any direction, when the opening is footage). Light text on a dark scrim, always. */
.hero-cinema{--ink:#fff;--bg:#0a0a0b;--muted:rgba(255,255,255,.72);--line:rgba(255,255,255,.16);--line-strong:rgba(255,255,255,.3);--acc-ink:color-mix(in srgb,var(--accent) 65%,#fff);color:#fff;background:#0a0a0b;justify-content:flex-end}
.hero-cinema .media{transform:scale(calc(1.02 + var(--hp,0)*.12));transform-origin:50% 60%}
.hero-cinema .veil{background:linear-gradient(to bottom,rgba(0,0,0,.5),rgba(0,0,0,.08) 26%,rgba(0,0,0,.2) 45%,rgba(0,0,0,.75) 82%,rgba(0,0,0,.88)),radial-gradient(90% 70% at 20% 85%,rgba(0,0,0,.35),transparent 70%)}
.cine{position:relative;z-index:2;padding:150px 0 clamp(40px,7vw,84px);transform:translateY(calc(var(--hp,0)*-70px));opacity:calc(1 - var(--hp,0)*1.2)}
.hero-cinema .pill{margin-bottom:26px}
.hero-cinema .display{font-size:clamp(48px,8.8vw,150px);max-width:15ch}
.cine-foot{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:clamp(20px,4vw,64px);align-items:end;margin-top:clamp(24px,3vw,40px);padding-top:24px;border-top:1px solid var(--line)}
.cine-foot .lead{margin:0;max-width:52ch;color:rgba(255,255,255,.82)}
.cine-foot .actions{margin:0;justify-content:flex-end}
.hero-cinema .credit{color:rgba(255,255,255,.55)}
@media (max-width:820px){.cine-foot{grid-template-columns:1fr}.cine-foot .actions{justify-content:flex-start}.cine{padding-top:120px}}

/* Hero: poster (atelier, pulse) */
.hero-poster{justify-content:space-between;color:var(--ink)}
.hero-poster .media{transform:scale(calc(1.04 + var(--hp,0)*.1))}
.hero-poster .veil{background:linear-gradient(to bottom,color-mix(in srgb,var(--bg) 55%,transparent),transparent 28%,transparent 45%,color-mix(in srgb,var(--bg) 88%,transparent) 82%,var(--bg))}
.poster-top{position:relative;z-index:2;display:flex;justify-content:space-between;align-items:center;padding-top:110px}
.poster-top .kicker{margin:0}
.poster-top .index{margin:0;font:400 12px/1 var(--f-mono),monospace;letter-spacing:.14em;text-transform:uppercase;color:var(--muted)}
.poster-foot{position:relative;z-index:2;display:grid;grid-template-columns:1.6fr 1fr;gap:clamp(24px,4vw,64px);align-items:end;padding-bottom:clamp(36px,6vw,72px);transform:translateY(calc(var(--hp,0)*-60px))}
.hero-poster .display{font-size:clamp(52px,9.6vw,168px)}
.poster-side .actions{justify-content:flex-start;margin-top:26px}
@media (max-width:820px){.poster-foot{grid-template-columns:1fr}.poster-top{padding-top:96px}}

/* Gallery: photographs slide past while the section is pinned */
.hscroll{position:relative}
.hs-stage{position:sticky;top:0;height:100svh;overflow:hidden;display:flex;flex-direction:column;justify-content:center;gap:clamp(20px,4vh,44px)}
.hs-head .h2{font-size:clamp(30px,4.2vw,60px)}
.hs-track{display:flex;gap:clamp(14px,2vw,28px);padding-left:max(var(--gut),calc((100vw - 1240px)/2));width:max-content;transform:translateX(calc(var(--p,0) * -1 * var(--hs-shift,0px)))}
.hs-card{position:relative;margin:0;width:clamp(260px,38vw,560px);aspect-ratio:4/5;border-radius:var(--r);overflow:hidden;background:var(--surface);flex:none}
.hs-card:nth-child(2){aspect-ratio:1;align-self:center}
.hs-card .media{inset:0 -6%;transform:translate3d(calc((var(--p,0) - .5) * -7%),0,0)}
.hs-card .media img{transform:scale(1.08)}
.hs-card figcaption{position:absolute;left:0;right:0;bottom:0;padding:18px 20px;display:flex;gap:12px;align-items:baseline;color:#fff;font-size:15px;background:linear-gradient(to top,rgba(0,0,0,.55),transparent)}
.hs-card figcaption b{font:400 12px/1 var(--f-mono),monospace;opacity:.8}

/* Edit mode (the builder's preview only) */
.editing [data-k]{outline:1px dashed color-mix(in srgb,var(--accent) 70%,transparent);outline-offset:4px;cursor:text;border-radius:2px}
.editing [data-k]:hover,.editing [data-k]:focus{outline-style:solid;outline-color:var(--accent)}
.editing [data-slot]{cursor:pointer}
.editing [data-slot]::after{content:"Change photo";position:absolute;top:14px;left:14px;z-index:5;padding:6px 10px;border-radius:999px;background:rgba(0,0,0,.65);color:#fff;font:500 12px/1 var(--f-body),sans-serif}
.editing .hs-track,.editing .pin-stage{transform:none}
.editing .hero [data-slot]::after{top:auto;bottom:18px;left:auto;right:var(--gut)}

/* Marquee */
.marquee{border-block:1px solid var(--line);overflow:hidden;padding:22px 0;-webkit-mask:linear-gradient(90deg,transparent,#000 12%,#000 88%,transparent);mask:linear-gradient(90deg,transparent,#000 12%,#000 88%,transparent)}
.marquee .track{display:flex;gap:48px;width:max-content;animation:mq 38s linear infinite}
.marquee .track.live{animation:none;will-change:transform}
.marquee span{display:flex;align-items:center;gap:48px;font:var(--d-weight) clamp(20px,2.2vw,30px)/1 var(--f-display),sans-serif;letter-spacing:-.02em;text-transform:var(--d-case);color:color-mix(in srgb,var(--ink) 80%,transparent);white-space:nowrap}
.marquee span::after{content:"✦";font-size:.6em;color:var(--accent)}
@keyframes mq{to{transform:translateX(-50%)}}

/* Sections */
.sec{padding:clamp(90px,13vw,180px) 0;position:relative}
.sec-head{display:grid;grid-template-columns:1fr 1fr;gap:40px;align-items:end;margin-bottom:clamp(40px,6vw,80px)}
.sec-head .lead{justify-self:end}
@media (max-width:820px){.sec-head{grid-template-columns:1fr}.sec-head .lead{justify-self:start}}

/* Intro: a statement whose words light up with the scroll */
.statement{font-size:clamp(30px,4.6vw,66px);max-width:20ch}
.statement-body{display:grid;grid-template-columns:1fr 1fr;gap:40px;margin-top:56px}
.statement-body .lead{grid-column:2}
@media (max-width:820px){.statement-body{grid-template-columns:1fr}.statement-body .lead{grid-column:1}}
.js [data-scrub] .w{opacity:.16;transition:opacity .4s var(--ease)}
.js [data-scrub] .w.on{opacity:1}

/* Features: bento */
.bento{display:grid;grid-template-columns:repeat(6,1fr);gap:14px}
.card{position:relative;grid-column:span 2;min-height:300px;padding:28px;border-radius:var(--r);background:var(--surface);border:1px solid var(--line);overflow:hidden;display:flex;flex-direction:column;justify-content:space-between;isolation:isolate;transition:border-color .4s}
.card::before{content:"";position:absolute;inset:0;z-index:-1;opacity:0;transition:opacity .4s;background:radial-gradient(420px circle at var(--mx,50%) var(--my,50%),color-mix(in srgb,var(--accent) 22%,transparent),transparent 60%)}
.card .num{font:400 12px/1 var(--f-mono),monospace;color:var(--muted)}
.card h3{font:var(--d-weight) clamp(22px,2vw,30px)/1.08 var(--f-display),sans-serif;letter-spacing:-.03em;text-transform:var(--d-case);margin:0 0 10px}
.card p{margin:0;color:var(--muted);font-size:15px;max-width:38ch}
.card.big{grid-column:span 4;grid-row:span 2;min-height:520px;padding:0;justify-content:flex-end}
.card.big .media{z-index:-1}
.card.big .veil{background:linear-gradient(to top,color-mix(in srgb,var(--surface) 92%,transparent),transparent 65%)}
.card.big .txt{padding:32px;position:relative}
.card.wide{grid-column:span 6;min-height:220px;flex-direction:row;align-items:flex-end;gap:40px}
.card.wide>div{max-width:620px}
@media (max-width:900px){.bento{grid-template-columns:1fr 1fr}.card{grid-column:span 1;min-height:240px}.card.wide{grid-column:span 2;flex-direction:column;align-items:stretch}.card.big{grid-column:span 2;min-height:420px}}
@media (max-width:560px){.bento{grid-template-columns:1fr}.card,.card.big,.card.wide{grid-column:span 1}}

/* Process: pinned scroll scene */
.pin{position:relative}
.pin-stage{position:sticky;top:0;height:100svh;display:flex;align-items:center;overflow:hidden}
.pin-grid{display:grid;grid-template-columns:1fr 1fr;gap:clamp(30px,6vw,100px);align-items:center;width:min(1240px,100% - 2*var(--gut));margin:0 auto}
.steps{list-style:none;margin:36px 0 0;padding:0;border-top:1px solid var(--line)}
.steps li{display:flex;gap:18px;align-items:baseline;padding:18px 0;border-bottom:1px solid var(--line);color:var(--muted);transition:color .4s}
.steps li b{font:400 12px/1 var(--f-mono),monospace}
.steps li span{font:var(--d-weight) clamp(18px,1.6vw,24px)/1.2 var(--f-display),sans-serif;letter-spacing:-.02em;text-transform:var(--d-case)}
.steps li.on{color:var(--ink)}
.steps li.on b{color:var(--accent)}
.bar{height:2px;background:var(--line);margin-top:28px;border-radius:2px;overflow:hidden}
.bar i{display:block;height:100%;width:calc(var(--p,0)*100%);background:var(--accent)}
.orb{position:relative;aspect-ratio:1;border-radius:var(--orb-r,50%);overflow:hidden;background:var(--surface);border:1px solid var(--line)}
.orb .media{transform:rotate(calc(var(--p,0)*90deg)) scale(1.3)}
.orb .slides{position:absolute;inset:0;display:grid;place-items:center;text-align:center;padding:14%}
.orb .slide{grid-area:1/1;opacity:0;transform:translateY(24px);transition:opacity .6s var(--ease),transform .8s var(--ease)}
.orb .slide.on{opacity:1;transform:none}
.orb .slide b{display:block;font:var(--d-weight) clamp(64px,9vw,140px)/.9 var(--f-display),sans-serif;letter-spacing:-.05em;color:var(--ink)}
.orb .slide p{margin:16px auto 0;max-width:30ch;color:color-mix(in srgb,var(--ink) 78%,transparent)}
[data-dir=studio] .orb,[data-dir=editorial] .orb{--orb-r:var(--r)}
@media (max-width:820px){.pin-grid{grid-template-columns:1fr;gap:24px}.orb{max-width:340px;width:100%;justify-self:center}.steps{margin-top:18px}.steps li{padding:12px 0}.pin .h2{font-size:clamp(30px,8vw,44px)}}

/* Stats */
.stats{display:grid;grid-template-columns:repeat(3,1fr);border-top:1px solid var(--line)}
.stats>div{padding:40px 0 0;border-right:1px solid var(--line);padding-right:24px}
.stats>div:last-child{border-right:0}
.stats>div+div{padding-left:clamp(16px,3vw,40px)}
.stats b{display:block;font:var(--d-weight) clamp(64px,9vw,150px)/.9 var(--f-display),sans-serif;letter-spacing:-.06em}
.stats span{display:block;margin-top:14px;color:var(--muted)}
@media (max-width:720px){.stats{grid-template-columns:1fr}.stats>div{border-right:0;border-bottom:1px solid var(--line);padding:28px 0!important}}

/* Quote */
.quote{text-align:center}
.quote blockquote{margin:0 auto;max-width:22ch;font:400 clamp(32px,4.8vw,72px)/1.05 var(--f-accent),serif;font-style:italic;letter-spacing:-.025em}
[data-dir=studio] .quote blockquote{font:var(--d-weight) clamp(34px,5.4vw,84px)/.95 var(--f-display),sans-serif;font-style:normal;text-transform:uppercase}
.quote cite{display:block;margin-top:34px;font-style:normal;color:var(--muted);font-size:14px}
.quote cite b{color:var(--ink);font-weight:500}

/* FAQ */
.faq{display:grid;grid-template-columns:1fr 1.4fr;gap:clamp(30px,6vw,100px)}
.faq details{border-top:1px solid var(--line);padding:24px 0}
.faq details:last-child{border-bottom:1px solid var(--line)}
.faq summary{list-style:none;cursor:pointer;display:flex;justify-content:space-between;gap:20px;font:500 clamp(17px,1.5vw,21px)/1.35 var(--f-body),sans-serif;letter-spacing:-.01em}
.faq summary::-webkit-details-marker{display:none}
.faq summary i{flex:none;width:28px;height:28px;border-radius:50%;border:1px solid var(--line-strong);position:relative;transition:transform .5s var(--ease),background .3s}
.faq summary i::before,.faq summary i::after{content:"";position:absolute;left:8px;right:8px;top:13px;height:1px;background:currentColor}
.faq summary i::after{transform:rotate(90deg);transition:transform .5s var(--ease)}
.faq details[open] summary i{background:var(--accent);border-color:var(--accent);color:var(--on-accent)}
.faq details[open] summary i::after{transform:rotate(0)}
.faq details p{margin:14px 0 0;color:var(--muted);max-width:60ch;opacity:0;translate:0 -6px;transition:opacity .35s var(--ease),translate .45s var(--ease)}
.faq details[open] p{opacity:1;translate:none}
.faq details::details-content{block-size:0;overflow-y:clip;transition:block-size .5s var(--ease),content-visibility .5s allow-discrete}
.faq details[open]::details-content{block-size:auto}
@media (max-width:820px){.faq{grid-template-columns:1fr}}

/* Call to action */
.cta{padding:0 var(--gut) clamp(20px,3vw,40px)}
.cta-card{position:relative;overflow:hidden;isolation:isolate;border-radius:calc(var(--r) * 1.4);min-height:min(78svh,720px);display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;padding:80px var(--gut);color:#fff}
.cta-card .veil{background:radial-gradient(80% 70% at 50% 50%,rgba(0,0,0,.05),rgba(0,0,0,.45))}
.cta-card .display{position:relative;font-size:clamp(44px,8vw,128px);max-width:13ch;color:#fff}
.cta-card .display .acc{color:#fff}
.cta-card p{position:relative;margin:24px 0 0;color:rgba(255,255,255,.8);font-size:18px}
.cta-card .btn{position:relative;margin-top:36px;background:#fff;color:#0b0b0b}
[data-dir=studio] .cta-card{border-radius:0}

/* Footer with a giant wordmark */
.foot{padding:70px 0 0;overflow:hidden}
.foot-grid{display:grid;grid-template-columns:1.4fr 1fr 1fr 1fr;gap:30px;font-size:14px}
.foot-grid h4{margin:0 0 14px;font:500 12px/1 var(--f-mono),monospace;letter-spacing:.12em;text-transform:uppercase;color:var(--muted)}
.foot-grid p,.foot-grid a{margin:0 0 8px;display:block;color:color-mix(in srgb,var(--ink) 80%,transparent)}
.foot-grid a{transition:color .3s}
.wordmark{font:var(--d-weight) min(330px,calc(150vw / var(--n,8)),calc(1900px / var(--n,8)))/.8 var(--f-display),sans-serif;letter-spacing:-.06em;text-transform:var(--d-case);white-space:nowrap;text-align:center;margin:60px 0 -0.12em;background:linear-gradient(to bottom,var(--ink),color-mix(in srgb,var(--ink) 0%,transparent) 92%);-webkit-background-clip:text;background-clip:text;color:transparent;transform:translateY(calc((1 - var(--fp,1))*30%))}
.legal{display:flex;flex-wrap:wrap;justify-content:space-between;gap:20px;border-top:1px solid var(--line);padding:18px 0 22px;font-size:12px;color:var(--muted)}
@media (max-width:820px){.foot-grid{grid-template-columns:1fr 1fr}}

/* Film grain over everything, very light */
.grain{position:fixed;inset:-50%;z-index:60;pointer-events:none;opacity:var(--grain,.05);background-image:url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='160' height='160'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='.9' numOctaves='2' stitchTiles='stitch'/></filter><rect width='100%' height='100%' filter='url(%23n)'/></svg>");animation:grain 1s steps(6) infinite}
@keyframes grain{0%{transform:translate(0,0)}20%{transform:translate(-3%,2%)}40%{transform:translate(2%,-4%)}60%{transform:translate(-4%,1%)}80%{transform:translate(3%,3%)}}

/* Hover belongs to a mouse: touch screens never get stuck in a hover state */
@media (hover:hover) and (pointer:fine){
.btn-primary:hover{box-shadow:0 10px 40px -10px var(--accent)}
.btn-ghost:hover{border-color:var(--ink)}
.btn:hover .arr{transform:translateX(4px)}
.nav-links a:hover{color:var(--ink);background-size:100% 1px}
.card:hover{border-color:var(--line-strong)}
.card:hover::before{opacity:1}
.foot-grid a:hover{color:var(--accent)}
.faq summary:hover i{border-color:var(--ink)}
}

/* Motion states (only with scripts) */
.js [data-split] .w{display:inline-block;overflow:clip;vertical-align:top;padding:0 .06em .08em;margin:0 -.06em -.08em}
.js [data-split] .w>i{display:inline-block;font-style:inherit;transform:translateY(105%) rotate(4deg);transform-origin:0 100%;transition:transform 1.1s var(--ease);transition-delay:calc(var(--i)*55ms + var(--d,0ms))}
.js [data-split].in .w>i{transform:none}
.js [data-reveal]{opacity:0;transform:translateY(24px);filter:blur(5px);transition:opacity .9s var(--ease),transform 1.1s var(--ease),filter .9s var(--ease);transition-delay:var(--d,0ms)}
.js [data-reveal].in{opacity:1;transform:none;filter:none}
.js [data-clip]{clip-path:inset(12% 8% 12% 8% round var(--r));transition:clip-path 1.4s var(--ease)}
.js [data-clip].in{clip-path:inset(0 0 0 0 round var(--r))}
.js .nav-pill{opacity:0;translate:0 -20px;transition:opacity .9s var(--ease) .15s,translate 1s var(--ease) .15s,transform .5s var(--ease),background-color .4s,box-shadow .4s,border-color .4s}
.js.ready .nav-pill{opacity:1;translate:none}
/* The opening settles in with its own properties (opacity, scale), so the scroll's transform on
   the same element is never held back by the opening's long easing. */
.js .media.intro{opacity:0}
.js.ready .media.intro{animation:intro 2.2s var(--ease) both}
@keyframes intro{0%{opacity:0;scale:1.14}55%{opacity:1}100%{opacity:1;scale:1}}
/* A re-render in the builder shows the page as it was, without replaying anything on screen */
.instant *,.instant *::before,.instant *::after{transition:none!important}
.instant .media.intro{animation:none;opacity:1}
@media (prefers-reduced-motion:reduce){*,*::before,*::after{animation:none!important;transition:none!important}.js [data-split] .w>i,.js [data-reveal],.js [data-clip],.js .media.intro,.js .nav-pill{transform:none!important;translate:none!important;scale:none!important;opacity:1!important;filter:none!important;clip-path:none!important}.js [data-scrub] .w{opacity:1}}
`;
