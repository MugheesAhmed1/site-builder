// Styles for the second set of layouts (engine/layouts.ts: split, letters, folder, rail, tiles,
// index, slant, scrapbook, grid): their openings, nav and section skins. Like the first set
// (layout-styles.ts) each frames the same film its own way, using the frame box (--ft, --fr, --fb,
// --fl: insets from the screen's edges) and --open (0 framed .. 1 open) from the runtime; --hp is
// the opening's progress. These come after the first set, so where both apply these win.

export const LAYOUT_MORE_CSS = String.raw`
/* ===== Colour split: half the screen a block of the accent with the words, half the film ===== */
[data-layout=split] .hero-film{--ft:0px;--fr:0px;--fb:0px;--fl:50%;--frad:0px}
.sp-block{position:absolute;z-index:1;left:0;top:0;bottom:0;width:50%;background:var(--accent);translate:calc(var(--open,0)*-101%) 0;pointer-events:none}
[data-layout=split] .fm-b0,[data-layout=split] .fm-b1{--acc-ink:var(--on-accent);color:var(--on-accent);justify-self:start;align-self:center;width:calc(50vw - 2*var(--gut) - 24px);max-width:640px;height:auto;display:block;text-align:left}
[data-layout=split] .fm-b0 .fm-title,[data-layout=split] .fm-b1 .fm-title{text-shadow:none;color:var(--on-accent)}
[data-layout=split] .ch-beat.fm-b0 .fm-title,[data-layout=split] .ch-beat.fm-b1 .fm-title{font-size:clamp(40px,5vw,92px);max-width:calc(12ch + 12 * var(--d-track))}
[data-layout=split] .fm-b0 .fm-sub,[data-layout=split] .fm-b1 .fm-sub{color:color-mix(in srgb,var(--on-accent) 86%,transparent);text-shadow:none}
[data-layout=split] .fm-b0 .fm-eyebrow{color:var(--on-accent);opacity:.8}
[data-layout=split] .fm-b1 .fm-stats{justify-content:flex-start;margin-top:40px;text-shadow:none}
[data-layout=split] .fm-b1 .fm-stats span{margin-inline:0;color:color-mix(in srgb,var(--on-accent) 75%,transparent)}
[data-layout=split] .fm-b2{justify-self:center;align-self:center;text-align:center;max-width:min(920px,100%)}
[data-layout=split] .fm-b2 .fm-sub{margin-inline:auto}
[data-layout=split] .fm-b2 .fm-actions{justify-content:center}
[data-layout=split] .hero-film .fm-wash{background:radial-gradient(64% 58% at 50% 50%,color-mix(in srgb,var(--bg) 80%,transparent),transparent 82%)}
[data-layout=split] .hero-film .fm-wash::after{display:none}
[data-layout=split] .fm-count{color:var(--on-accent);opacity:calc(1 - var(--open,0)*2)}
[data-layout=split] .fm-count li.on,[data-layout=split] .fm-count b{color:var(--on-accent)}
[data-layout=split] .fm-line{opacity:calc(1 - var(--open,0)*2)}
[data-layout=split] .fm-cue{display:none}
[data-layout=split] .nav-pill{background:transparent;border-color:transparent;backdrop-filter:none;-webkit-backdrop-filter:none;padding-left:0}
[data-layout=split] .brand{background:var(--accent);color:var(--on-accent);padding:7px 16px 7px 7px;border-radius:999px}
[data-layout=split] .nav .mark{background:var(--on-accent);color:var(--accent)}
[data-layout=split] .nav-links{padding:12px 20px;border-radius:999px;background:color-mix(in srgb,var(--bg) 72%,transparent);backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px);color:var(--ink)}
[data-layout=split] .kicker{background:var(--accent);color:var(--on-accent);padding:8px 12px}
[data-layout=split] .kicker::before{display:none}
[data-layout=split] .cta-card,[data-layout=split] .pnl-i,[data-layout=split] .card{border-radius:0}

/* ===== Through the letters: the film shows through the name, then the name flies past ===== */
[data-layout=letters] .hero-film{--ft:0px;--fr:0px;--fb:0px;--fl:0px;--frad:0px}
[data-layout=letters] .hero-film[data-frames] .fm-shots{clip-path:none}
.lt-mask{position:absolute;inset:0;z-index:1;width:100%;height:100%;overflow:visible;pointer-events:none;transform-origin:50% 50%;scale:calc(1 + var(--open,0)*var(--open,0)*var(--open,0)*16);opacity:clamp(0,calc((1 - var(--open,0))*2.6),1);will-change:transform}
.lt-mask text{font:var(--d-weight) 24vw/1 var(--f-display),sans-serif;letter-spacing:-.045em;text-transform:var(--d-case)}
.lt-sheet{fill:var(--bg)}
.lt-edge{fill:none;stroke:color-mix(in srgb,var(--accent) 70%,transparent);stroke-width:1.5px;vector-effect:non-scaling-stroke}
[data-layout=letters] .hero-film[data-frames] .fm-beats{padding-top:clamp(92px,13svh,130px);padding-bottom:clamp(64px,10svh,110px)}
[data-layout=letters] .fm-b0{align-self:stretch;width:100%;max-width:none;display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);grid-template-rows:auto 1fr auto;column-gap:clamp(24px,5vw,90px)}
[data-layout=letters] .fm-b0>.fm-eyebrow{grid-column:1/3;justify-self:center;margin:0}
[data-layout=letters] .ch-beat.fm-b0>.fm-title{grid-column:1;grid-row:3;align-self:end;font-size:clamp(28px,3vw,52px);max-width:calc(16ch + 16 * var(--d-track))}
[data-layout=letters] .fm-b0>.fm-more{grid-column:2;grid-row:3;align-self:end;justify-self:end;text-align:right}
[data-layout=letters] .fm-b0 .fm-sub{margin:0 0 0 auto}
[data-layout=letters] .fm-b1{justify-self:stretch;align-self:end;max-width:none;height:auto;display:grid;grid-template-columns:minmax(0,1.5fr) minmax(0,1fr);align-items:end;text-align:left;column-gap:40px}
[data-layout=letters] .fm-b1>.fm-title{grid-column:1;grid-row:1}
[data-layout=letters] .fm-b1>.fm-sub{grid-column:1;grid-row:2}
[data-layout=letters] .ch-beat.fm-b1 .fm-title{font-size:clamp(48px,7vw,124px);max-width:calc(12ch + 12 * var(--d-track))}
[data-layout=letters] .fm-b1>.fm-stats{grid-column:2;grid-row:1/3;flex-direction:column;gap:22px;margin:0;justify-self:end;text-align:right}
[data-layout=letters] .fm-b1 .fm-stats span{margin-inline:auto 0}
[data-layout=letters] .fm-b1 .fm-stats b{font-size:clamp(40px,4.6vw,78px)}
[data-layout=letters] .fm-wash{background:linear-gradient(to top,color-mix(in srgb,var(--bg) 88%,transparent),transparent 55%),linear-gradient(90deg,color-mix(in srgb,var(--bg) 70%,transparent),transparent 60%)}
[data-layout=letters] .fm-count{opacity:clamp(0,calc(var(--open,0)*3),1)}
[data-layout=letters] .fm-cue{bottom:auto;top:clamp(92px,13svh,130px);display:none}
[data-layout=letters] .nav-pill{background:transparent;border-color:transparent;backdrop-filter:none;-webkit-backdrop-filter:none}
[data-layout=letters] .nav.scrolled .nav-pill{background:color-mix(in srgb,var(--bg) 84%,transparent);border-color:var(--line);backdrop-filter:blur(16px);-webkit-backdrop-filter:blur(16px)}
[data-layout=letters] .marquee{padding:30px 0;border:0}
[data-layout=letters] .marquee span{font-size:clamp(46px,7vw,120px);color:transparent;-webkit-text-stroke:1.2px color-mix(in srgb,var(--ink) 70%,transparent)}
[data-layout=letters] .marquee span:nth-child(3n+2){color:var(--ink);-webkit-text-stroke:0}

/* ===== Folder tabs: the film in a card with a tab per scene, a stack of cards behind ===== */
[data-layout=folder] .hero-film{--ft:max(150px,21svh);--fb:max(24px,4svh);--fl:max(var(--gut),6vw);--fr:max(var(--gut),6vw);--frad:calc(var(--r)*1.2 + 12px)}
[data-layout=folder] .hero-film[data-frames] .fm-shots{clip-path:inset(var(--ft) var(--fr) var(--fb) var(--fl) round 0 var(--frad) var(--frad) var(--frad))}
.fd-edge{position:absolute;z-index:1;top:var(--ft);left:var(--fl);right:var(--fr);bottom:var(--fb);border-top:3px solid var(--accent);border-radius:0 var(--frad) var(--frad) var(--frad);box-shadow:0 50px 90px -50px rgba(0,0,0,.55);pointer-events:none}
.fd-stack{position:absolute;inset:0;z-index:-1;pointer-events:none}
.fd-stack i{position:absolute;left:calc(var(--fl) + 52%);right:calc(var(--fr) + 26px);top:calc(var(--ft) - 18px);height:80px;border-radius:var(--frad) var(--frad) 0 0;background:color-mix(in srgb,var(--ink) 12%,var(--bg));translate:0 calc(var(--hp,0)*-8px)}
.fd-stack i+i{left:calc(var(--fl) + 56%);right:calc(var(--fr) + 54px);top:calc(var(--ft) - 34px);background:color-mix(in srgb,var(--ink) 6%,var(--bg));translate:0 calc(var(--hp,0)*-14px)}
[data-layout=folder] .hero-film[data-frames] .fm-wash{opacity:1;clip-path:inset(var(--ft) var(--fr) var(--fb) var(--fl) round 0 var(--frad) var(--frad) var(--frad));background:linear-gradient(to top,color-mix(in srgb,var(--bg) 84%,transparent),transparent 56%),linear-gradient(90deg,color-mix(in srgb,var(--bg) 66%,transparent),transparent 52%)}
[data-layout=folder] .hero-film .fm-wash::after{display:none}
[data-layout=folder] .hero-film[data-frames] .fm-beats{inset:var(--ft) var(--fr) var(--fb) var(--fl);padding:clamp(26px,3.4vw,52px)}
[data-layout=folder] .fm-b0,[data-layout=folder] .fm-b2{align-self:end;justify-self:start;width:min(46%,600px)}
[data-layout=folder] .ch-beat.fm-b0 .fm-title,[data-layout=folder] .ch-beat.fm-b2 .fm-title,[data-layout=folder] .ch-beat.fm-b1 .fm-title{font-size:clamp(34px,4vw,72px);max-width:calc(12ch + 12 * var(--d-track))}
[data-layout=folder] .fm-b1{justify-self:start;align-items:flex-start;text-align:left;max-width:min(46%,600px)}
[data-layout=folder] .fm-b1 .fm-stats{justify-content:flex-start}
[data-layout=folder] .fm-b1 .fm-stats span{margin-inline:0}
[data-layout=folder] .hero-film .fm-count{left:var(--fl);right:auto;top:calc(var(--ft) - 48px);bottom:auto;height:48px;translate:none;flex-direction:row;gap:6px;align-items:stretch;z-index:4}
[data-layout=folder] .hero-film .fm-count li{display:flex;align-items:center;gap:6px;padding:0 20px;border-radius:14px 14px 0 0;background:color-mix(in srgb,var(--ink) 8%,var(--bg));color:var(--muted);letter-spacing:.14em;cursor:pointer;transition:background-color .45s var(--ease),color .45s}
[data-layout=folder] .fm-count li.on{background:var(--accent);color:var(--on-accent);animation:none}
[data-layout=folder] .fm-count li.on b,[data-layout=folder] .fm-count li b{color:inherit}
[data-layout=folder] .fm-count li span{display:inline;margin-left:10px;opacity:1}
[data-layout=folder] .fm-line{left:auto;right:calc(var(--fr) + 24px);top:calc(var(--ft) - 24px);bottom:auto}
[data-layout=folder] .fm-cue{display:none}
[data-layout=folder] .nav-pill{border-radius:16px}
[data-layout=folder] .sec-head,[data-layout=folder] .mn-head,[data-layout=folder] .tl-head{border-top:3px solid var(--accent);padding-top:22px}
[data-layout=folder] .kicker{padding:10px 16px;margin:0 0 22px;border-radius:12px 12px 0 0;background:color-mix(in srgb,var(--ink) 8%,var(--bg));color:var(--ink)}
[data-layout=folder] .kicker::before{display:none}

/* ===== Side rail: the menu runs down a rail on the left, the film fills the rest ===== */
@media (min-width:821px){
  [data-layout=rail]{--rail:92px}
  [data-layout=rail] body{padding-left:var(--rail)}
  [data-layout=rail] .skip{left:calc(var(--rail) + 16px)}
  [data-layout=rail] .nav{inset:0 auto 0 0;width:var(--rail)}
  [data-layout=rail] .nav-pill{width:100%;height:100%;flex-direction:column;justify-content:space-between;align-items:center;gap:24px;padding:22px 0;border-radius:0;border:0;border-right:1px solid var(--line);background:var(--bg);backdrop-filter:none;-webkit-backdrop-filter:none;box-shadow:none}
  [data-layout=rail] .nav.scrolled .nav-pill{background:var(--bg);box-shadow:none}
  [data-layout=rail] .nav.hide .nav-pill{transform:none}
  [data-layout=rail] .nav-pill::after{content:"";position:absolute;right:-1px;top:0;width:2px;height:calc(var(--page,0)*100%);background:var(--accent)}
  [data-layout=rail] .brand{writing-mode:vertical-rl;gap:14px;font-size:15px;margin:0}
  [data-layout=rail] .nav .mark{writing-mode:horizontal-tb}
  [data-layout=rail] .nav-links{flex-direction:column;gap:26px;font-size:12px;letter-spacing:.16em;text-transform:uppercase}
  [data-layout=rail] .nav-links a{writing-mode:vertical-rl;padding:0 0 0 3px;background-position:0 0;background-size:1px 0;transition:color .3s,background-size .45s var(--ease)}
  [data-layout=rail] .nav-links a:hover,[data-layout=rail] .nav-links a.on{background-size:1px 100%}
  [data-layout=rail] .nav .btn{writing-mode:vertical-rl;height:auto;width:46px;padding:20px 0;justify-content:center}
  [data-layout=rail] .hero-film .pin-hero{background:color-mix(in srgb,var(--bg) 90%,var(--ink))}
  [data-layout=rail] .hero-film .fm-shots{clip-path:inset(12px 12px 12px 12px round calc(var(--r) + 14px))}
  [data-layout=rail] .hero-film .fm-wash{clip-path:inset(12px round calc(var(--r) + 14px))}
}
[data-layout=rail] .fm-b0{align-self:end;justify-self:stretch;max-width:none;width:100%;display:grid;grid-template-columns:minmax(0,1.5fr) minmax(0,1fr);column-gap:clamp(24px,5vw,90px);align-items:end}
[data-layout=rail] .fm-b0>*{grid-column:1}
[data-layout=rail] .fm-b0>.fm-more{grid-column:2;grid-row:1/3;justify-self:end}
[data-layout=rail] .ch-beat.fm-b0 .fm-title{font-size:clamp(50px,7.4vw,136px);max-width:calc(11ch + 11 * var(--d-track))}
[data-layout=rail] .fm-b1{justify-self:stretch;align-items:flex-start;text-align:left;max-width:none}
[data-layout=rail] .ch-beat.fm-b1 .fm-title{max-width:calc(14ch + 14 * var(--d-track))}
[data-layout=rail] .fm-b1 .fm-stats{align-self:stretch;justify-content:space-between;padding:22px clamp(20px,3vw,40px);border-radius:calc(var(--r) + 10px);border:1px solid color-mix(in srgb,var(--ink) 16%,transparent);background:color-mix(in srgb,var(--bg) 50%,transparent);backdrop-filter:blur(16px);-webkit-backdrop-filter:blur(16px)}
[data-layout=rail] .fm-b1 .fm-stats span{margin-inline:0}
[data-layout=rail] .fm-b2{justify-self:end;text-align:right}
[data-layout=rail] .fm-b2 .fm-sub{margin-left:auto}
[data-layout=rail] .fm-b2 .fm-actions{justify-content:flex-end}
[data-layout=rail] .fm-wash{background:linear-gradient(to top,color-mix(in srgb,var(--bg) 86%,transparent),transparent 50%),linear-gradient(to bottom,color-mix(in srgb,var(--bg) 40%,transparent),transparent 24%)}
[data-layout=rail] .fm-wash::after{background:linear-gradient(90deg,transparent 40%,color-mix(in srgb,var(--bg) 75%,transparent));opacity:clamp(0,calc((var(--hp,0) - .8)*8),1)}
[data-layout=rail] .fm-count{top:clamp(26px,4svh,40px);bottom:auto}
[data-layout=rail] .fm-line{top:calc(clamp(26px,4svh,40px) + 5px);bottom:auto}
[data-layout=rail] .fm-cue{display:none}
[data-layout=rail] .sec-head{border-top:1px solid var(--line);padding-top:26px}

/* ===== Bento tiles: the film in the big tile, small tiles for the place and the call ===== */
[data-layout=tiles] .hero-film{--tw:clamp(240px,26vw,370px);--tg:14px;--ft:max(96px,13svh);--fb:max(18px,3svh);--fl:var(--gut);--fr:calc(var(--gut) + var(--tw) + var(--tg));--frad:calc(var(--r)*1.2 + 10px)}
[data-layout=tiles] .hero-film[data-frames] .fm-wash{opacity:1;--c:calc(1 - var(--open,0));clip-path:inset(calc(var(--ft)*var(--c)) calc(var(--fr)*var(--c)) calc(var(--fb)*var(--c)) calc(var(--fl)*var(--c)) round calc(var(--frad)*var(--c)));background:linear-gradient(to top,color-mix(in srgb,var(--bg) 86%,transparent),transparent 52%),linear-gradient(to bottom,color-mix(in srgb,var(--bg) 50%,transparent),transparent 30%)}
[data-layout=tiles] .hero-film .fm-wash::after{display:none}
.bt-tiles{position:absolute;z-index:3;top:var(--ft);bottom:var(--fb);right:var(--gut);width:var(--tw);display:grid;grid-template-rows:1fr 1fr 1.1fr;gap:var(--tg);translate:calc(var(--open,0)*(var(--tw) + var(--gut) + 30px)) 0;opacity:calc(1 - var(--open,0)*1.3)}
.bt-t{position:relative;overflow:hidden;border-radius:var(--frad);border:1px solid var(--line);background:color-mix(in srgb,var(--ink) 6%,var(--bg));padding:clamp(18px,1.8vw,26px);display:flex;flex-direction:column;justify-content:space-between;gap:12px}
.bt-mark{width:48px;height:48px;border-radius:14px;display:grid;place-items:center;background:var(--ink);color:var(--bg);font:var(--d-weight) 24px/1 var(--f-display),sans-serif}
.bt-brand p{margin:0;font-size:15px;line-height:1.4;color:var(--muted);max-width:26ch}
.bt-where b{font:var(--d-weight) clamp(24px,2.2vw,36px)/1.02 var(--f-display),sans-serif;letter-spacing:var(--d-track);text-transform:var(--d-case)}
.bt-where>span:last-child{font:500 11px/1.6 var(--f-mono),monospace;letter-spacing:.12em;text-transform:uppercase;color:var(--muted)}
.bt-dot{width:10px;height:10px;border-radius:50%;background:var(--accent);box-shadow:0 0 0 0 color-mix(in srgb,var(--accent) 50%,transparent);animation:bt-ping 2.4s var(--ease) infinite}
@keyframes bt-ping{70%{box-shadow:0 0 0 12px transparent}100%{box-shadow:0 0 0 0 transparent}}
.bt-go{background:var(--accent);color:var(--on-accent);border-color:transparent;flex-direction:row;align-items:flex-end;font:var(--d-weight) clamp(22px,2vw,34px)/1.05 var(--f-display),sans-serif;letter-spacing:var(--d-track);text-transform:var(--d-case);transition:filter .3s}
.bt-go i{font-style:normal;font-size:1.4em;line-height:.8;transition:translate .45s var(--ease)}
.bt-go:hover i{translate:8px 0}
.bt-go:hover{filter:brightness(1.06)}
[data-layout=tiles] .hero-film[data-frames] .fm-beats{inset:var(--ft) var(--fr) var(--fb) var(--fl);padding:clamp(26px,3.2vw,48px)}
[data-layout=tiles] .fm-b0,[data-layout=tiles] .fm-b2{align-self:end;width:min(56%,640px)}
[data-layout=tiles] .ch-beat.fm-b0 .fm-title,[data-layout=tiles] .ch-beat.fm-b2 .fm-title{font-size:clamp(38px,4.6vw,84px);max-width:calc(11ch + 11 * var(--d-track))}
[data-layout=tiles] .fm-b1{justify-self:stretch;align-items:flex-start;text-align:left;max-width:none}
[data-layout=tiles] .fm-b1 .fm-stats{align-self:stretch;justify-content:stretch;gap:12px}
[data-layout=tiles] .fm-b1 .fm-stats>div{flex:1 1 0;padding:20px 22px;border-radius:var(--frad);border:1px solid color-mix(in srgb,var(--ink) 16%,transparent);background:color-mix(in srgb,var(--bg) 52%,transparent);backdrop-filter:blur(16px);-webkit-backdrop-filter:blur(16px);text-align:left}
[data-layout=tiles] .fm-b1 .fm-stats span{margin-inline:0}
[data-layout=tiles] .fm-count{left:calc(var(--fl) + 22px);top:calc(var(--ft) + 22px);bottom:auto}
[data-layout=tiles] .fm-line{right:calc(var(--fr) + 22px);top:calc(var(--ft) + 27px);bottom:auto}
[data-layout=tiles] .fm-cue{display:none}
[data-layout=tiles] .nav-pill{border-radius:calc(var(--r) + 10px)}
[data-layout=tiles] #intro>.wrap,[data-layout=tiles] #faq>.wrap{padding:clamp(28px,5vw,70px);border-radius:calc(var(--r)*1.2 + 10px);background:color-mix(in srgb,var(--ink) 5%,var(--bg));border:1px solid var(--line)}

/* ===== Index: the scenes as a giant list beside a tall frame ===== */
[data-layout=index] .hero-film{--iw:min(34vw,calc((100svh - max(110px,15svh) - max(24px,4svh))*.78));--ft:max(110px,15svh);--fb:max(24px,4svh);--fr:var(--gut);--fl:calc(100% - var(--gut) - var(--iw));--frad:calc(var(--r) + 4px)}
[data-layout=index] .hero-film[data-frames*=F] .pin-hero{background:var(--bg)}
[data-layout=index] .hero-film .fm-count{left:var(--gut);right:auto;top:max(110px,15svh);bottom:auto;translate:none;flex-direction:column;align-items:flex-start;gap:0;width:calc(100% - var(--iw) - 3*var(--gut));z-index:3;color:var(--ink)}
[data-layout=index] .hero-film .fm-count li,[data-layout=index] .hero-film .fm-count li.on{display:flex;align-items:flex-start;gap:16px;font-size:0;max-width:100%;cursor:pointer;animation:none}
[data-layout=index] .fm-count li b{font:500 12px/1 var(--f-mono),monospace;color:var(--muted);margin-top:1.1em;letter-spacing:.1em}
[data-layout=index] .fm-count li span{display:block;margin:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font:var(--d-weight) clamp(48px,7.2vw,128px)/1 var(--f-display),sans-serif;letter-spacing:var(--d-track);text-transform:var(--d-case);color:transparent;-webkit-text-stroke:1.2px color-mix(in srgb,var(--ink) 50%,transparent);transition:color .6s var(--ease),-webkit-text-stroke-color .6s,translate .6s var(--ease)}
[data-layout=index] .fm-count li.on span{color:var(--ink);-webkit-text-stroke-color:transparent;translate:14px 0}
[data-layout=index] .fm-count li.on b{color:var(--acc-ink)}
[data-layout=index] .fm-b0,[data-layout=index] .fm-b1,[data-layout=index] .fm-b2{align-self:end;justify-self:start;width:calc(100% - var(--iw) - clamp(40px,6vw,96px));max-width:620px;height:auto;display:block;text-align:left}
[data-layout=index] .ch-beat .fm-title,[data-layout=index] .ch-beat.fm-b1 .fm-title,[data-layout=index] .ch-beat.fm-b2 .fm-title{font-size:clamp(26px,2.7vw,46px);max-width:calc(20ch + 20 * var(--d-track));text-shadow:none}
[data-layout=index] .fm-sub{text-shadow:none;margin-top:14px}
[data-layout=index] .fm-b1 .fm-stats{justify-content:flex-start;margin-top:26px;text-shadow:none}
[data-layout=index] .fm-b1 .fm-stats b{font-size:clamp(34px,3.4vw,56px)}
[data-layout=index] .fm-b1 .fm-stats span{margin-inline:0;font-size:11px}
[data-layout=index] .fm-eyebrow{margin-bottom:14px}
[data-layout=index] .fm-line{left:var(--fl);right:var(--fr);width:auto;bottom:calc(var(--fb) - 12px)}
[data-layout=index] .fm-cue{display:none}
[data-layout=index] .nav-pill{background:transparent;border-color:transparent;backdrop-filter:none;-webkit-backdrop-filter:none;padding-left:0}
[data-layout=index] .nav.scrolled .nav-pill{background:color-mix(in srgb,var(--bg) 86%,transparent);border-color:var(--line);padding-left:20px}
[data-layout=index] .mn-row h3{font-size:clamp(28px,3.4vw,56px)}

/* ===== Slant: the film in a diagonal band with a ribbon of words along its edge ===== */
[data-layout=slant] .hero-film{--ft:18svh;--fb:18svh;--fl:0px;--fr:0px;--frad:0px}
[data-layout=slant] .hero-film[data-frames] .fm-shots{--c:calc(1 - var(--open,0));clip-path:polygon(0 calc(40% * var(--c)),100% calc(20% * var(--c)),100% calc(100% - 40% * var(--c)),0 calc(100% - 20% * var(--c)))}
[data-layout=slant] .hero-film[data-frames*=F] .pin-hero{background:var(--bg)}
.sl-tape{position:absolute;z-index:2;left:50%;top:30%;width:130vw;height:44px;translate:-50% -50%;rotate:atan2(-20svh,100vw);display:flex;align-items:center;overflow:hidden;background:var(--accent);color:var(--on-accent);font:600 13px/1 var(--f-mono),monospace;letter-spacing:.18em;text-transform:uppercase;white-space:nowrap;opacity:calc(1 - var(--open,0)*3);pointer-events:none;box-shadow:0 10px 30px -12px rgba(0,0,0,.4)}
.sl-tape span{display:flex;gap:22px;padding-left:22px;animation:sl-run 40s linear infinite}
.sl-tape i{font-style:normal;opacity:.7}
@keyframes sl-run{to{transform:translateX(-50%)}}
[data-layout=slant] .hero-film[data-frames] .fm-beats{padding-top:clamp(92px,12svh,124px);padding-bottom:clamp(30px,5svh,56px)}
[data-layout=slant] .fm-b0,[data-layout=slant] .fm-b2{align-self:stretch;justify-self:stretch;width:100%;max-width:none;display:grid;grid-template-rows:auto auto 1fr auto auto auto;justify-items:start}
[data-layout=slant] .ch-beat.fm-b0 .fm-title,[data-layout=slant] .ch-beat.fm-b2 .fm-title{font-size:clamp(38px,4.6vw,84px);max-width:calc(13ch + 13 * var(--d-track))}
[data-layout=slant] .fm-b0>.fm-more{grid-row:4;justify-self:end;text-align:right}
[data-layout=slant] .fm-b0 .fm-sub{margin:0 0 0 auto}
[data-layout=slant] .fm-b2>.fm-sub{grid-row:4;justify-self:end;text-align:right;margin:0}
[data-layout=slant] .fm-b2>.fm-price{grid-row:5;justify-self:end;margin-top:14px}
[data-layout=slant] .fm-b2>.fm-actions{grid-row:6;justify-self:end;margin-top:20px}
[data-layout=slant] .fm-b1{justify-self:stretch;align-items:flex-start;text-align:left;max-width:none}
[data-layout=slant] .ch-beat.fm-b1 .fm-title{max-width:calc(12ch + 12 * var(--d-track))}
[data-layout=slant] .fm-b1 .fm-stats{align-self:flex-end;justify-content:flex-end}
[data-layout=slant] .fm-b1 .fm-stats span{margin-inline:auto 0;text-align:right}
[data-layout=slant] .fm-b1 .fm-stats>div{text-align:right}
[data-layout=slant] .fm-wash{background:linear-gradient(170deg,color-mix(in srgb,var(--bg) 82%,transparent),transparent 42%),linear-gradient(to top,color-mix(in srgb,var(--bg) 70%,transparent),transparent 34%)}
[data-layout=slant] .fm-wash::after{display:none}
[data-layout=slant] .fm-count{top:clamp(98px,13svh,130px);bottom:auto;left:auto;right:var(--gut)}
[data-layout=slant] .fm-line{display:none}
[data-layout=slant] .fm-cue{display:none}
[data-layout=slant] .band{clip-path:polygon(0 7%,100% 0,100% 93%,0 100%);padding-block:clamp(100px,13vw,170px) clamp(50px,6vw,80px)}
[data-layout=slant] .stk-card{border-radius:4px calc(var(--r)*1.4 + 20px) 4px calc(var(--r)*1.4 + 20px)}
[data-layout=slant] .cta-card{clip-path:polygon(0 6%,100% 0,100% 94%,0 100%)}

/* ===== Scrapbook: the film in a tilted instant photo, taped down, a sticker and a note ===== */
[data-layout=scrapbook] .hero-film{--pw:min(32vw,48svh);--ft:calc(47svh - var(--pw)*.55);--fb:calc(53svh - var(--pw)*.55);--fl:calc(64% - var(--pw)/2);--fr:calc(36% - var(--pw)/2);--frad:2px;--tilt:-3.5deg}
[data-layout=scrapbook] .hero-film[data-frames] .pin-hero{background:radial-gradient(circle at 1px 1px,color-mix(in srgb,var(--ink) 18%,transparent) 1.1px,transparent 1.6px) 0 0/24px 24px,var(--bg)}
[data-layout=scrapbook] .hero-film[data-frames] .fm-shots{rotate:calc(var(--tilt)*(1 - var(--open,0)));transform-origin:64% calc(var(--ft) + var(--pw)*.55)}
.sb-paper{position:absolute;z-index:-1;left:calc(var(--fl) - 16px);right:calc(var(--fr) - 16px);top:calc(var(--ft) - 16px);bottom:calc(var(--fb) - 78px);background:#fbf8f1;border-radius:3px;box-shadow:0 34px 60px -26px rgba(0,0,0,.5),0 2px 6px rgba(0,0,0,.16);rotate:calc(var(--tilt)*(1 - var(--open,0)));transform-origin:calc(var(--pw)/2 + 16px) calc(var(--pw)*.55 + 16px);opacity:calc(1 - var(--open,0)*2.4);pointer-events:none}
.sb-tape{position:absolute;top:-14px;width:96px;height:30px;background:color-mix(in srgb,var(--accent) 38%,rgba(255,255,255,.6));box-shadow:0 1px 3px rgba(0,0,0,.12);opacity:.9}
.sb-t1{left:-24px;rotate:-38deg}
.sb-t2{right:-24px;rotate:36deg}
.sb-cap{position:absolute;left:0;right:0;bottom:16px;margin:0;text-align:center;font:italic 400 clamp(18px,1.7vw,26px)/1.1 var(--f-accent),cursive;color:#2b2622;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;padding:0 16px}
.sb-stick{position:absolute;z-index:3;left:calc(100% - var(--fr) - 56px);top:calc(var(--ft) - 52px);width:110px;height:110px;border-radius:50%;display:grid;place-items:center;padding:14px;text-align:center;background:var(--accent);color:var(--on-accent);font:600 13px/1.15 var(--f-mono),monospace;letter-spacing:.1em;text-transform:uppercase;rotate:14deg;outline:2px dashed color-mix(in srgb,var(--on-accent) 55%,transparent);outline-offset:-9px;box-shadow:0 12px 24px -10px rgba(0,0,0,.45);opacity:calc(1 - var(--open,0)*3);pointer-events:none;animation:sb-wob 6s ease-in-out infinite alternate}
@keyframes sb-wob{to{rotate:6deg}}
.sb-arrow{position:absolute;z-index:3;left:calc(var(--fl) - 150px);top:calc(var(--ft) + var(--pw)*.7);width:132px;fill:none;stroke:var(--ink);stroke-width:2.4;stroke-linecap:round;stroke-linejoin:round;opacity:calc((1 - var(--open,0)*3)*.85);pointer-events:none}
[data-layout=scrapbook] .fm-b0,[data-layout=scrapbook] .fm-b2{align-self:center;justify-self:start;width:calc(var(--fl) - var(--gut) - 180px);min-width:280px;max-width:560px}
[data-layout=scrapbook] .ch-beat.fm-b0 .fm-title,[data-layout=scrapbook] .ch-beat.fm-b2 .fm-title{font-size:clamp(40px,4.4vw,80px);max-width:calc(11ch + 11 * var(--d-track));text-shadow:none}
[data-layout=scrapbook] .hero-film .acc,[data-layout=scrapbook] .h2 .acc,[data-layout=scrapbook] .statement .acc{background:linear-gradient(transparent 60%,color-mix(in srgb,var(--accent) 42%,transparent) 60%,color-mix(in srgb,var(--accent) 42%,transparent) 92%,transparent 92%);padding:0 .08em;-webkit-box-decoration-break:clone;box-decoration-break:clone}
[data-layout=scrapbook] .fm-b1{position:relative;isolation:isolate;justify-self:start;align-self:center;align-items:flex-start;text-align:left;height:auto;max-width:min(540px,44vw);padding:clamp(26px,3vw,42px);--ink:#231f1a;--acc-ink:#231f1a;color:#231f1a}
[data-layout=scrapbook] .fm-b1::before{content:"";position:absolute;inset:0;z-index:-1;background:#fbf1bf;rotate:-2deg;box-shadow:0 26px 50px -22px rgba(0,0,0,.5);opacity:var(--open,0)}
[data-layout=scrapbook] .ch-beat.fm-b1 .fm-title{font-size:clamp(34px,3.6vw,64px);text-shadow:none;color:#231f1a}
[data-layout=scrapbook] .fm-b1 .fm-sub{color:#3a332b;text-shadow:none}
[data-layout=scrapbook] .fm-b1 .fm-stats{justify-content:flex-start;margin-top:28px;text-shadow:none}
[data-layout=scrapbook] .fm-b1 .fm-stats b{font-size:clamp(34px,3.4vw,58px)}
[data-layout=scrapbook] .fm-b1 .fm-stats span{margin-inline:0;color:#3a332b}
[data-layout=scrapbook] .fm-count{opacity:calc(var(--open,0))}
[data-layout=scrapbook] .fm-line,[data-layout=scrapbook] .fm-cue{display:none}
[data-layout=scrapbook] .nav-pill{rotate:-.6deg;border-radius:12px;box-shadow:0 10px 26px -14px rgba(0,0,0,.4)}
[data-layout=scrapbook] body{background-image:radial-gradient(circle at 1px 1px,color-mix(in srgb,var(--ink) 12%,transparent) 1px,transparent 1.5px);background-size:24px 24px}
[data-layout=scrapbook] .pnl-i:nth-child(odd),[data-layout=scrapbook] .card:nth-child(odd){rotate:-.8deg}
[data-layout=scrapbook] .pnl-i:nth-child(even),[data-layout=scrapbook] .card:nth-child(even){rotate:.7deg}
[data-layout=scrapbook] .cta-card{rotate:-.8deg}
[data-layout=scrapbook] .quote blockquote{font-family:var(--f-accent),serif;font-style:italic}

/* ===== Blueprint grid: hard rules, a visible grid and mono labels ===== */
[data-layout=grid] .hero-film{--ft:max(124px,17svh);--fb:max(64px,9svh);--fl:52%;--fr:var(--gut);--frad:0px}
[data-layout=grid] .hero-film[data-frames*=F] .pin-hero{background:var(--bg)}
.gd-lines{position:absolute;inset:0;z-index:1;pointer-events:none;background-image:linear-gradient(90deg,color-mix(in srgb,var(--ink) 9%,transparent) 1px,transparent 1px),linear-gradient(color-mix(in srgb,var(--ink) 7%,transparent) 1px,transparent 1px);background-size:calc((100% - 2*var(--gut))/12) 100%,100% 64px;background-position:var(--gut) 0,0 0;opacity:calc(1 - var(--open,0))}
.gd-ruler{position:absolute;z-index:1;left:var(--gut);right:var(--gut);top:calc(var(--ft) - 28px);height:12px;background:repeating-linear-gradient(90deg,var(--ink) 0 1px,transparent 1px 10px) 0 100%/100% 5px no-repeat,repeating-linear-gradient(90deg,var(--ink) 0 1px,transparent 1px 50px) 0 100%/100% 12px no-repeat;opacity:calc((1 - var(--open,0)*3)*.55);pointer-events:none}
.gd-frame{position:absolute;z-index:1;top:var(--ft);left:var(--fl);right:var(--fr);bottom:var(--fb);border:2px solid var(--ink);opacity:calc(1 - var(--open,0)*3);pointer-events:none}
.gd-frame i{position:absolute;width:10px;height:10px;background:var(--accent)}
.gd-frame i:nth-child(1){left:-6px;top:-6px}
.gd-frame i:nth-child(2){right:-6px;top:-6px}
.gd-frame i:nth-child(3){right:-6px;bottom:-6px}
.gd-frame i:nth-child(4){left:-6px;bottom:-6px}
.gd-lab{position:absolute;z-index:2;font:500 11px/1 var(--f-mono),monospace;letter-spacing:.16em;text-transform:uppercase;color:var(--ink);opacity:calc(1 - var(--open,0)*3);pointer-events:none;white-space:nowrap}
.gd-l1{left:calc(var(--fl) + 18px);top:calc(var(--ft) + 18px);padding:6px 8px;background:var(--bg)}
.gd-l2{right:calc(var(--fr) + 18px);top:calc(var(--ft) + 18px);padding:6px 8px;background:var(--bg)}
.gd-l3{display:none}
[data-layout=grid] .hero-film[data-frames] .fm-beats{padding-top:var(--ft);padding-bottom:var(--fb)}
[data-layout=grid] .fm-b0,[data-layout=grid] .fm-b2{align-self:stretch;justify-self:start;width:calc(52% - var(--gut) - clamp(28px,4vw,64px));max-width:none;border-top:2px solid var(--ink);padding-top:22px;display:flex;flex-direction:column}
[data-layout=grid] .fm-b0>.fm-more,[data-layout=grid] .fm-b2>.fm-actions{margin-top:auto}
[data-layout=grid] .fm-b2>.fm-sub{margin-top:18px}
[data-layout=grid] .ch-beat.fm-b0 .fm-title,[data-layout=grid] .ch-beat.fm-b2 .fm-title{font-size:clamp(38px,4.6vw,84px);max-width:calc(12ch + 12 * var(--d-track));text-shadow:none}
[data-layout=grid] .fm-sub{text-shadow:none}
[data-layout=grid] .fm-eyebrow{font-family:var(--f-mono),monospace;color:var(--ink)}
[data-layout=grid] .fm-eyebrow::before{content:"[ "}
[data-layout=grid] .fm-eyebrow::after{content:" ]"}
[data-layout=grid] .fm-b1{justify-self:stretch;align-items:flex-start;text-align:left;max-width:none;padding-bottom:0}
[data-layout=grid] .ch-beat.fm-b1 .fm-title{padding:12px 18px;background:var(--bg);border:2px solid var(--ink);text-shadow:none;max-width:calc(14ch + 14 * var(--d-track))}
[data-layout=grid] .fm-b1 .fm-sub{padding:10px 18px;background:var(--bg);border:2px solid var(--ink);border-top:0;margin:0;text-shadow:none}
[data-layout=grid] .fm-b1 .fm-stats{align-self:stretch;gap:0;justify-content:stretch;border:2px solid var(--ink);background:var(--bg);text-shadow:none}
[data-layout=grid] .fm-b1 .fm-stats>div{flex:1 1 0;padding:18px 22px;text-align:left}
[data-layout=grid] .fm-b1 .fm-stats>div+div{border-left:2px solid var(--ink)}
[data-layout=grid] .fm-b1 .fm-stats span{margin-inline:0;color:var(--muted)}
[data-layout=grid] .fm-count{left:auto;right:var(--gut);top:calc(var(--ft) - 52px);bottom:auto}
[data-layout=grid] .fm-line{left:var(--gut);right:auto;width:calc(52% - 2*var(--gut));top:auto;bottom:calc(var(--fb) - 22px);height:4px;opacity:calc(1 - var(--open,0)*3)}
[data-layout=grid] .fm-cue{display:none}
[data-layout=grid] .nav{inset:0 0 auto}
[data-layout=grid] .nav-pill{width:100%;border-radius:0;border:0;border-bottom:2px solid var(--ink);background:var(--bg);backdrop-filter:none;-webkit-backdrop-filter:none;padding:12px var(--gut);box-shadow:none}
[data-layout=grid] .nav.scrolled .nav-pill{background:var(--bg);box-shadow:none}
[data-layout=grid] .nav-links{font:500 12px/1 var(--f-mono),monospace;letter-spacing:.16em;text-transform:uppercase;color:var(--ink)}
[data-layout=grid] .btn,[data-layout=grid] .nav .mark,[data-layout=grid] .nav-menu{border-radius:0}
[data-layout=grid] .btn-ghost{border:2px solid var(--ink)}
[data-layout=grid] .kicker{color:var(--ink)}
[data-layout=grid] .kicker::before{content:"[";width:auto;height:auto;background:none;opacity:1}
[data-layout=grid] .kicker::after{content:"]"}
[data-layout=grid] .sec{background-image:linear-gradient(90deg,color-mix(in srgb,var(--ink) 6%,transparent) 1px,transparent 1px);background-size:calc((100% - 2*var(--gut))/12) 100%;background-position:var(--gut) 0}
[data-layout=grid] .sec-head,[data-layout=grid] .mn-head,[data-layout=grid] .tl-head{border-top:2px solid var(--ink);padding-top:22px}
[data-layout=grid] .mn li,[data-layout=grid] .mn li:first-child{border-color:var(--ink);border-width:2px}
[data-layout=grid] .card,[data-layout=grid] .stk-card,[data-layout=grid] .pnl-i,[data-layout=grid] .cta-card,[data-layout=grid] .ex-stage,[data-layout=grid] details{border-radius:0}
[data-layout=grid] .tl-dot{border-radius:0}
[data-layout=grid] .band{background-image:linear-gradient(90deg,color-mix(in srgb,var(--on-accent) 18%,transparent) 1px,transparent 1px);background-size:calc((100% - 2*var(--gut))/12) 100%;background-position:var(--gut) 0}

/* ===== Phones ===== */
@media (max-width:820px){
  [data-layout=split] .hero-film{--ft:50svh;--fl:0px}
  .sp-block{width:100%;bottom:auto;height:50%;translate:0 calc(var(--open,0)*-101%)}
  [data-layout=split] .fm-b0,[data-layout=split] .fm-b1{width:auto;align-self:start;justify-self:center;text-align:center}
  [data-layout=split] .ch-beat.fm-b0 .fm-title,[data-layout=split] .ch-beat.fm-b1 .fm-title{font-size:clamp(32px,9vw,46px);margin-inline:auto}
  [data-layout=split] .fm-b1 .fm-stats{justify-content:center;margin-top:20px}
  [data-layout=split] .fm-b2{align-self:end}
  [data-layout=split] .fm-count{top:calc(50svh - 40px);bottom:auto}
  [data-layout=split] .fm-line{display:none}
  [data-layout=split] .nav-links{display:none}

  [data-layout=letters] .fm-b0{display:flex;flex-direction:column;justify-content:space-between;align-items:center;text-align:center;height:100%;align-self:stretch}
  [data-layout=letters] .ch-beat.fm-b0>.fm-title{font-size:clamp(26px,7.6vw,36px);margin:0 auto}
  [data-layout=letters] .fm-b0>.fm-more{text-align:center;justify-self:center}
  [data-layout=letters] .fm-b0 .fm-sub{margin:12px auto 0}
  [data-layout=letters] .fm-b1{display:block;text-align:center}
  [data-layout=letters] .ch-beat.fm-b1 .fm-title{font-size:clamp(38px,11vw,56px);margin-inline:auto}
  [data-layout=letters] .fm-b1>.fm-stats{flex-direction:row;justify-content:center;margin-top:24px;text-align:center}
  [data-layout=letters] .fm-b1 .fm-stats span{margin-inline:auto}

  [data-layout=folder] .hero-film{--ft:150px;--fb:max(70px,9svh);--fl:12px;--fr:12px}
  [data-layout=folder] .hero-film .fm-count{left:12px;top:102px;bottom:auto;height:48px}
  [data-layout=folder] .hero-film .fm-count li{display:flex;padding:0 16px}
  [data-layout=folder] .fm-count li span{display:none}
  [data-layout=folder] .hero-film[data-frames] .fm-beats{padding:22px 20px}
  [data-layout=folder] .fm-b0,[data-layout=folder] .fm-b2,[data-layout=folder] .fm-b1{width:auto;max-width:none;align-self:end;text-align:left;justify-self:start}
  [data-layout=folder] .hero-film[data-frames*=F] .fm-b0,[data-layout=folder] .hero-film[data-frames*=F] .fm-b2{align-self:end;text-align:left;justify-self:start}
  [data-layout=folder] .hero-film[data-frames*=F] .ch-beat .fm-title{font-size:clamp(30px,8.6vw,42px);margin-inline:0;text-align:left}
  [data-layout=folder] .hero-film[data-frames*=F] .ch-beat .fm-sub{margin:12px 0 0}
  [data-layout=folder] .hero-film[data-frames*=F] .fm-wash{opacity:1}
  [data-layout=folder] .fm-line,.fd-stack{display:none}

  [data-layout=rail] .nav{inset:auto 12px max(12px,env(safe-area-inset-bottom))}
  [data-layout=rail] .nav.hide .nav-pill{transform:translateY(160%)}
  [data-layout=rail] .nav-sheet{padding-bottom:96px}
  [data-layout=rail] .fm-b0{display:block}
  [data-layout=rail] .ch-beat.fm-b0 .fm-title{font-size:clamp(42px,12vw,64px)}
  [data-layout=rail] .fm-b0>.fm-more{text-align:center}
  [data-layout=rail] .fm-b1 .fm-stats{padding:16px;gap:10px}
  [data-layout=rail] .fm-b2{text-align:center;justify-self:center}
  [data-layout=rail] .fm-b2 .fm-actions{justify-content:center}
  [data-layout=rail] .fm-count{top:84px}
  [data-layout=rail] .fm-line{display:none}

  [data-layout=tiles] .hero-film{--tw:calc(100vw - 2*var(--gut));--ft:92px;--fb:calc(var(--gut) + 100px);--fl:var(--gut);--fr:var(--gut)}
  .bt-tiles{top:auto;height:88px;bottom:var(--gut);left:var(--gut);right:var(--gut);width:auto;grid-template-rows:none;grid-template-columns:1fr 1fr;translate:0 calc(var(--open,0)*140px)}
  .bt-brand{display:none}
  .bt-t{padding:14px}
  .bt-where b{font-size:18px}
  .bt-where>span:last-child{display:none}
  .bt-go{font-size:18px;align-items:center}
  [data-layout=tiles] .hero-film[data-frames] .fm-beats{padding:22px 18px}
  [data-layout=tiles] .hero-film[data-frames*=F] .fm-b0,[data-layout=tiles] .hero-film[data-frames*=F] .fm-b2{width:auto;align-self:end;text-align:left;justify-self:start}
  [data-layout=tiles] .hero-film[data-frames*=F] .ch-beat .fm-title{font-size:clamp(32px,9vw,44px);margin-inline:0;text-align:left}
  [data-layout=tiles] .hero-film[data-frames*=F] .ch-beat .fm-sub{margin:12px 0 0}
  [data-layout=tiles] .hero-film[data-frames*=F] .fm-wash{opacity:1}
  [data-layout=tiles] .fm-b1 .fm-stats{flex-direction:column}
  [data-layout=tiles] .fm-b1 .fm-stats>div{padding:12px 16px;display:flex;align-items:baseline;gap:14px}
  [data-layout=tiles] .fm-b1 .fm-stats span{margin-top:0}
  [data-layout=tiles] .fm-count,[data-layout=tiles] .fm-line{display:none}

  [data-layout=index] .hero-film{--iw:calc(100vw - 2*var(--gut));--ft:60svh;--fb:max(70px,9svh);--fl:var(--gut);--fr:var(--gut)}
  [data-layout=index] .hero-film .fm-count{top:84px;bottom:auto;left:var(--gut);flex-direction:column;width:calc(100% - 2*var(--gut))}
  [data-layout=index] .fm-count li span{font-size:clamp(34px,10.5vw,54px)}
  [data-layout=index] .fm-count li b{margin-top:.8em}
  [data-layout=index] .hero-film[data-frames] .fm-beats{padding-top:calc(96px + 3*clamp(34px,10.5vw,54px));padding-bottom:calc(40svh + 10px)}
  [data-layout=index] .hero-film[data-frames*=F] .fm-b0,[data-layout=index] .hero-film[data-frames*=F] .fm-b2,[data-layout=index] .fm-b1{width:auto;align-self:start;text-align:left;justify-self:start}
  [data-layout=index] .hero-film[data-frames*=F] .ch-beat .fm-title{font-size:clamp(22px,6.4vw,30px);margin-inline:0;text-align:left}
  [data-layout=index] .hero-film[data-frames*=F] .ch-beat .fm-sub{margin:10px 0 0}
  [data-layout=index] .hero-film[data-frames*=F] .fm-wash{opacity:0}
  [data-layout=index] .fm-eyebrow{display:none}
  [data-layout=index] .fm-b1 .fm-stats{margin-top:14px;gap:22px}
  [data-layout=index] .fm-b1 .fm-stats b{font-size:28px}
  [data-layout=index] .ch-beat .fm-actions{justify-content:flex-start;margin-top:16px}
  [data-layout=index] .fm-actions .btn{flex:0 0 auto}

  [data-layout=slant] .hero-film[data-frames] .fm-shots{clip-path:polygon(0 calc(46% * var(--c)),100% calc(30% * var(--c)),100% calc(100% - 34% * var(--c)),0 calc(100% - 18% * var(--c)))}
  [data-layout=slant] .hero-film{--ft:28svh;--fb:16svh}
  .sl-tape{top:38%;height:34px;font-size:11px;rotate:atan2(-16svh,100vw)}
  [data-layout=slant] .hero-film[data-frames*=F] .fm-b0,[data-layout=slant] .hero-film[data-frames*=F] .fm-b2{display:grid;text-align:left;justify-self:stretch;align-self:stretch}
  [data-layout=slant] .hero-film[data-frames*=F] .ch-beat .fm-title{font-size:clamp(32px,9vw,46px);margin-inline:0;text-align:left}
  [data-layout=slant] .hero-film[data-frames*=F] .ch-beat .fm-sub{margin:0}
  [data-layout=slant] .fm-b2>.fm-actions{width:100%}
  [data-layout=slant] .fm-count{display:none}

  [data-layout=scrapbook] .hero-film{--pw:min(60vw,32svh);--ft:calc(66svh - var(--pw)*.55);--fb:calc(34svh - var(--pw)*.55);--fl:calc(50% - var(--pw)/2);--fr:calc(50% - var(--pw)/2);--tilt:-3deg}
  [data-layout=scrapbook] .hero-film[data-frames] .fm-shots{transform-origin:50% calc(var(--ft) + var(--pw)*.55)}
  [data-layout=scrapbook] .fm-b0,[data-layout=scrapbook] .fm-b2{width:auto;min-width:0;align-self:start}
  [data-layout=scrapbook] .hero-film[data-frames*=F] .ch-beat .fm-title{font-size:clamp(30px,8.4vw,42px)}
  [data-layout=scrapbook] .hero-film[data-frames*=F] .fm-wash{opacity:calc(var(--open,0))}
  [data-layout=scrapbook] .fm-b1{max-width:none;align-self:end;margin-bottom:24px}
  [data-layout=scrapbook] .hero-film .fm-wash{background:linear-gradient(to top,color-mix(in srgb,var(--bg) 70%,transparent),transparent 45%)}
  .sb-arrow{display:none}
  .sb-stick{width:84px;height:84px;font-size:10px;left:calc(100% - var(--fr) - 44px);top:calc(var(--ft) - 40px)}
  .sb-cap{font-size:17px;bottom:12px}
  .sb-paper{bottom:calc(var(--fb) - 58px)}

  [data-layout=grid] .hero-film{--ft:58svh;--fb:max(70px,9svh);--fl:var(--gut);--fr:var(--gut)}
  [data-layout=grid] .hero-film[data-frames] .fm-beats{padding-top:84px;padding-bottom:calc(42svh + 20px)}
  [data-layout=grid] .hero-film[data-frames*=F] .fm-b0,[data-layout=grid] .hero-film[data-frames*=F] .fm-b2{width:auto;text-align:left;justify-self:stretch;align-self:stretch;display:flex}
  [data-layout=grid] .hero-film[data-frames*=F] .ch-beat .fm-title{font-size:clamp(30px,8.6vw,42px);margin-inline:0;text-align:left}
  [data-layout=grid] .hero-film[data-frames*=F] .ch-beat .fm-sub{margin:12px 0 0}
  [data-layout=grid] .fm-b0>.fm-more{margin-top:0}
  [data-layout=grid] .gd-ruler,[data-layout=grid] .gd-l2{display:none}
  [data-layout=grid] .fm-count{top:calc(var(--ft) - 40px)}
  [data-layout=grid] .fm-line{display:none}
  [data-layout=grid] .fm-b1 .fm-stats>div{padding:12px}
}
/* Where the "drag to turn it" hint sits, clear of the words */
[data-layout=split] .st-hint{left:75%}
[data-layout=tiles] .st-hint{left:calc((100% - var(--tw) - var(--tg))/2);bottom:calc(var(--fb) + 16px)}
[data-layout=grid] .st-hint,[data-layout=folder] .st-hint{left:calc(var(--fl) + (100% - var(--fl) - var(--fr))/2);bottom:calc(var(--fb) + 16px)}
[data-layout=slant] .st-hint{left:max(110px,22%);bottom:auto;top:64%}
[data-layout=index] .st-hint{left:calc(var(--fl) + var(--iw)/2);bottom:calc(var(--fb) + 16px)}
@media (max-width:820px){[data-layout=split] .st-hint{left:50%}[data-layout=tiles] .st-hint{left:50%;bottom:calc(var(--fb) + 12px)}[data-layout=slant] .st-hint{top:70%}[data-layout=index] .st-hint{left:50%}}
@media (prefers-reduced-motion:reduce){.sl-tape span,.sb-stick,.bt-dot{animation:none}}
`;
