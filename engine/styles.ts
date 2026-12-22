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
p,li,dd,blockquote{text-wrap:pretty}
a{color:inherit;text-decoration:none}
button{font:inherit;color:inherit;background:none;border:0;cursor:pointer}
::selection{background:var(--accent);color:var(--on-accent)}
.sr{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)}
.skip{position:fixed;left:16px;top:16px;z-index:100;padding:10px 16px;border-radius:10px;background:var(--ink);color:var(--bg);font-weight:600;text-decoration:none;translate:0 -200%;transition:translate .2s}
.skip:focus{translate:none}
#content{scroll-margin-top:80px}#content:focus{outline:0}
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
.media canvas,.media img,.media video,.media iframe{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;border:0}
.js .media img,.js .media video,.js .media iframe{opacity:0;transition:opacity 1.4s var(--ease)}
.media iframe{pointer-events:none;background:transparent;color-scheme:normal}
.js .media img.ok,.js .media video.ok,.js .media iframe.ok{opacity:1}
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
.veil{position:absolute;inset:0;pointer-events:none}

.actions{display:flex;gap:12px;flex-wrap:wrap;justify-content:center;margin-top:38px}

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
.steps li.on b{color:var(--ink)}
.bar{height:2px;background:var(--line);margin-top:28px;border-radius:2px;overflow:hidden}
.bar i{display:block;height:100%;width:calc(var(--p,0)*100%);background:var(--accent)}
.orb{position:relative;aspect-ratio:1;border-radius:var(--orb-r,50%);overflow:hidden;clip-path:inset(0 round var(--orb-r,50%));isolation:isolate;background:var(--surface);border:1px solid var(--line)}
.orb .media{transform:rotate(calc(var(--p,0)*90deg))}
.orb .slides{position:absolute;inset:0;display:grid;place-items:center;text-align:center;padding:14%}
.orb .slide{grid-area:1/1;opacity:0;transform:translateY(24px);transition:opacity .6s var(--ease),transform .8s var(--ease)}
.orb .slide.on{opacity:1;transform:none}
.orb .slide b{display:block;font:var(--d-weight) clamp(64px,9vw,140px)/.9 var(--f-display),sans-serif;letter-spacing:-.05em;color:var(--ink)}
.orb .slide p{margin:16px auto 0;max-width:30ch;color:color-mix(in srgb,var(--ink) 78%,transparent)}
[data-dir=studio] .orb,[data-dir=editorial] .orb{--orb-r:var(--r)}
[data-dir=studio] .orb .media,[data-dir=editorial] .orb .media{transform:none}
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
.foot-grid h2,.foot-grid h4{margin:0 0 14px;font:500 12px/1 var(--f-mono),monospace;letter-spacing:.12em;text-transform:uppercase;color:var(--muted)}
.foot-grid p,.foot-grid a{margin:0 0 8px;display:block;color:var(--ink)}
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
/* The 3D explorer (sections.ts "explore", runtime/explore.ts) */
.ex-grid{display:grid;grid-template-columns:minmax(0,5fr) minmax(0,7fr);gap:clamp(28px,5vw,80px);align-items:center}
.ex-copy .h2{margin:0 0 20px}
.ex-list{list-style:none;margin:clamp(26px,3vw,40px) 0 0;padding:0;border-top:1px solid var(--line)}
.ex-item{border-bottom:1px solid var(--line);padding:16px 0 18px}
.ex-item h3{margin:0;font:inherit}
.ex-go{display:flex;gap:16px;align-items:baseline;width:100%;text-align:left;font:var(--d-weight) clamp(20px,1.7vw,26px)/1.1 var(--f-display),sans-serif;letter-spacing:var(--d-track);text-transform:var(--d-case);transition:color .3s,translate .4s var(--ease)}
.ex-go .num{font:400 12px/1 var(--f-mono),monospace;letter-spacing:.08em;color:var(--muted);flex:none;width:2.4ch;transition:color .3s}
.ex-live .ex-go:hover{translate:6px 0}
.ex-item p{margin:8px 0 0 calc(16px + 2.4ch);color:var(--muted);font-size:15px;line-height:1.55;max-width:44ch}
.ex-item.on .ex-go,.ex-item.on .ex-go .num{color:var(--acc-ink)}
.ex-tools{display:none;flex-wrap:wrap;gap:16px 26px;align-items:center;margin-top:26px}
.ex-live .ex-tools{display:flex}
.ex-whole .ex-apart,.ex-plain .ex-colors{display:none}
.ex-apart{display:flex;align-items:center;gap:14px;font:500 12px/1 var(--f-mono),monospace;letter-spacing:.12em;text-transform:uppercase;color:var(--muted)}
.ex-apart input{width:clamp(130px,14vw,190px);accent-color:var(--accent);cursor:pointer}
.ex-colors{display:flex;gap:10px}
.ex-colors button{width:28px;height:28px;border-radius:50%;background:var(--c);box-shadow:inset 0 0 0 1px rgba(0,0,0,.18),0 0 0 2px var(--bg),0 0 0 3px transparent;transition:box-shadow .3s,scale .2s var(--ease)}
.ex-colors button:hover{scale:1.08}
.ex-colors button[aria-checked=true]{box-shadow:inset 0 0 0 1px rgba(0,0,0,.18),0 0 0 3px var(--bg),0 0 0 5px var(--ink)}
.ex-stage{position:relative;min-height:clamp(420px,72svh,760px);border-radius:calc(var(--r) * 1.4);overflow:hidden;isolation:isolate;background:radial-gradient(70% 60% at 50% 42%,color-mix(in srgb,var(--bg) 78%,#fff),var(--bg) 70%,color-mix(in srgb,var(--bg) 82%,#000));border:1px solid var(--line)}
.ex-stage::before{content:"";position:absolute;left:50%;top:50%;width:64px;height:64px;margin:-32px 0 0 -32px;border-radius:50%;border:2px solid var(--line-strong);border-top-color:var(--ink);animation:ex-spin 1s linear infinite;transition:opacity .4s}
.ex-live .ex-stage::before{opacity:0;animation:none}
html:not(.js) .ex-stage,.ex-off .ex-stage{display:none}
html:not(.js) .ex-grid,.ex-off .ex-grid{grid-template-columns:1fr}
@keyframes ex-spin{to{transform:rotate(1turn)}}
.ex-view{position:absolute;inset:0;cursor:grab;touch-action:pan-y;outline-offset:-4px;border-radius:inherit}
.ex-view.grab{cursor:grabbing}
.ex-view.ex-point:not(.grab){cursor:pointer}
.ex-view canvas{display:block;width:100%;height:100%;opacity:0;transition:opacity .8s}
.ex-live .ex-view canvas{opacity:1}
.ex-pins{position:absolute;inset:0;pointer-events:none;overflow:hidden}
.ex-pin{position:absolute;left:0;top:0;width:30px;height:30px;margin:-15px 0 0 -15px;border-radius:50%;background:var(--ink);color:var(--bg);font:600 12px/30px var(--f-mono),monospace;text-align:center;pointer-events:auto;cursor:pointer;opacity:0;box-shadow:0 0 0 6px color-mix(in srgb,var(--ink) 16%,transparent),0 6px 18px rgba(0,0,0,.25);transition:opacity .35s,background-color .3s,color .3s,box-shadow .3s;will-change:transform}
.ex-pin::after{content:"";position:absolute;inset:-6px;border-radius:50%;border:1px solid var(--ink);opacity:0;animation:ex-ping 2.4s var(--ease) infinite}
.ex-live .ex-pin{opacity:1}
.ex-live .ex-pin.back{opacity:.3}
.ex-pin.on{background:var(--accent);color:var(--on-accent);box-shadow:0 0 0 8px color-mix(in srgb,var(--accent) 30%,transparent),0 6px 18px rgba(0,0,0,.25)}
.ex-pin.on::after{border-color:var(--accent)}
@keyframes ex-ping{0%{opacity:.7;transform:scale(.8)}70%,100%{opacity:0;transform:scale(1.9)}}
.ex-hud{position:absolute;right:14px;bottom:14px;display:none;gap:6px}
.ex-live .ex-hud{display:flex}
.ex-hud button{height:36px;min-width:36px;padding:0 13px;border-radius:999px;font:500 13px/1 var(--f-body),sans-serif;color:var(--ink);background:color-mix(in srgb,var(--bg) 60%,transparent);border:1px solid var(--line-strong);backdrop-filter:blur(12px);-webkit-backdrop-filter:blur(12px);transition:background-color .3s}
.ex-hud button:hover{background:color-mix(in srgb,var(--bg) 85%,transparent)}
.ex-hud [data-ex=in],.ex-hud [data-ex=out]{padding:0;font-size:18px}
.ex-hud [aria-pressed]::before{content:"";display:inline-block;width:7px;height:7px;border-radius:50%;margin-right:8px;background:var(--muted);vertical-align:1px}
.ex-hud [aria-pressed=true]::before{background:var(--accent);box-shadow:0 0 0 3px color-mix(in srgb,var(--accent) 30%,transparent)}
.ex-hint,.st-hint{display:flex;gap:10px;align-items:center;padding:9px 14px;border-radius:999px;font:500 11px/1 var(--f-mono),monospace;letter-spacing:.1em;text-transform:uppercase;color:var(--ink);background:color-mix(in srgb,var(--bg) 55%,transparent);border:1px solid var(--line);backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px);pointer-events:none;transition:opacity .6s,translate .6s var(--ease);margin:0}
.ex-hint{position:absolute;left:14px;top:14px;opacity:0}
.ex-live .ex-hint{opacity:1}
.ex-hint.gone,.st-hint.gone{opacity:0!important;translate:0 6px}
.ex-hint i,.st-hint i{position:relative;width:20px;height:2px;border-radius:2px;background:color-mix(in srgb,currentColor 35%,transparent)}
.ex-hint i::after,.st-hint i::after{content:"";position:absolute;top:-3px;left:0;width:8px;height:8px;border-radius:50%;background:currentColor;animation:st-nudge 1.8s ease-in-out infinite}
@keyframes st-nudge{50%{transform:translateX(12px)}}
@media (max-width:900px){.ex-grid{grid-template-columns:1fr}.ex-copy{display:contents}.ex-copy>.kicker,.ex-copy>.h2,.ex-copy>.lead{order:0}.ex-stage{order:1;min-height:min(64svh,520px)}.ex-list{order:2;margin-top:0}.ex-tools{order:3;margin-top:0}.ex-hud button[data-ex=turn]{display:none}}
/* The opening's 3D subject is the visitor's to turn (runtime/studio.ts) */
.st-hint{position:absolute;left:50%;bottom:clamp(18px,4.5vh,40px);z-index:6;transform:translateX(-50%);opacity:0}
[data-layout=film] .st-hint,[data-layout=editorial] .st-hint,[data-layout=console] .st-hint,[data-layout=portal] .st-hint{bottom:clamp(70px,11vh,104px)}
.studio-on .st-hint{opacity:1}
.hero-film.studio-on{touch-action:pan-y}
/* A 3D subject drawn before the page was shown just shows; one that arrives later fades in, and the
   backdrop it replaces stays under it until it has (runtime/index.ts html.shown) */
html:not(.shown) .fm-studio canvas{transition:none}
html.shown .studio-on .fm-shot:not(:has(img,video,iframe)){transition:visibility 0s 1s}
.hero-film.st-over .pin-hero{cursor:grab}
.st-dragging,.st-dragging *{cursor:grabbing!important;user-select:none!important;-webkit-user-select:none!important}
/* Cards tilt towards the pointer in 3D (runtime: data-tilt) */
.bento,.hs-track,.cta{perspective:1400px}
[data-tilt]{rotate:var(--tx,0) var(--ty,1) 0 var(--ta,0deg);transform-style:preserve-3d}
[data-tilt]::after{content:"";position:absolute;inset:0;border-radius:inherit;pointer-events:none;opacity:var(--glare,0);background:radial-gradient(600px circle at var(--mx,50%) var(--my,50%),rgba(255,255,255,.16),transparent 45%);transition:opacity .5s;z-index:3}

/* A re-render in the builder shows the page as it was, without replaying anything on screen */
.instant *,.instant *::before,.instant *::after{transition:none!important}
.instant .media.intro{animation:none;opacity:1}
@media (prefers-reduced-motion:reduce){*,*::before,*::after{animation:none!important;transition:none!important}.js [data-split] .w>i,.js [data-reveal],.js [data-clip],.js .media.intro,.js .nav-pill{transform:none!important;translate:none!important;scale:none!important;opacity:1!important;filter:none!important;clip-path:none!important}.js [data-scrub] .w{opacity:1}}
`;
