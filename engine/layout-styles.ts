// Styles for the layouts' openings (engine/openings.ts) and the feature sections only some
// layouts use (rows, sticky). Scroll-linked values come from the runtime: --hp is the opening's
// progress (0 to 1), --he the same eased in and out, for openings pinned with data-pinned.
// Elements that move with the scroll use translate, rotate or scale, never transform, when they
// also carry an entrance (data-reveal, data-split), so the two never fight over one property.

export const LAYOUT_CSS = String.raw`
/* Words over footage: light type on a dark scrim, whatever the look */
.on-media{--ink:#fff;--bg:#0a0a0b;--surface:#141416;--muted:rgba(255,255,255,.74);--line:rgba(255,255,255,.18);--line-strong:rgba(255,255,255,.32);--acc-ink:color-mix(in srgb,var(--accent) 62%,#fff);color:#fff}
.hero.on-media{background:#0a0a0b}
.on-media .credit{color:rgba(255,255,255,.55)}
.on-media .lead{color:rgba(255,255,255,.84)}
.hero .index{margin:0;font:400 12px/1 var(--f-mono),monospace;letter-spacing:.14em;text-transform:uppercase;color:var(--muted)}

/* Pinned openings hold the screen while the scroll plays them */
.hero[data-pinned]{height:var(--ph,220svh);min-height:0;display:block}
.pin-hero{position:sticky;top:0;height:100svh;overflow:hidden;isolation:isolate}
.js [data-late]{opacity:0;visibility:hidden;transition:opacity .6s var(--ease),visibility 0s linear .6s}
.js [data-late].on,.editing [data-late]{opacity:1;visibility:visible;transition:opacity .6s var(--ease)}

/* Billboard: one giant line slides across the footage */
.hero-billboard{justify-content:space-between}
.hero-billboard .media{transform:scale(calc(1.06 + var(--hp,0)*.1))}
.hero-billboard .veil{background:linear-gradient(to bottom,rgba(0,0,0,.55),rgba(0,0,0,.1) 30%,rgba(0,0,0,.28) 55%,rgba(0,0,0,.82))}
.bb-top{position:relative;z-index:2;display:flex;justify-content:space-between;align-items:center;gap:20px;padding-top:110px}
.bb-top .pill{margin:0}
.bb-line{position:relative;z-index:2;margin-top:auto;padding:0 var(--gut);font-size:clamp(84px,18vw,330px);line-height:.9;white-space:nowrap;text-wrap:nowrap}
.bb-run{display:inline-block;translate:calc(var(--hp,0)*-34%) 0}
.bb-run .acc{font-size:.5em;vertical-align:.3em;margin:0 .12em}
.bb-foot{position:relative;z-index:2;display:grid;grid-template-columns:minmax(0,1fr) auto;gap:clamp(20px,4vw,64px);align-items:end;margin-top:clamp(12px,2vw,24px);padding:clamp(18px,2.4vw,28px) 0 clamp(34px,5vw,60px);border-top:1px solid var(--line)}
.bb-foot .actions{margin:0;justify-content:flex-end}
@media (max-width:820px){.bb-foot{grid-template-columns:1fr}.bb-foot .actions{justify-content:flex-start}.bb-line{font-size:clamp(68px,22vw,150px)}.bb-top{padding-top:90px}.bb-top .index{display:none}}

/* Window: a framed window under the headline opens to the whole screen */
.hero-window{--hw-top:max(46svh,340px);--hw-side:max(var(--gut),calc((100vw - 1240px)/2));--hw-bottom:4svh}
.hw-head{position:absolute;left:0;right:0;top:0;z-index:2;display:grid;grid-template-columns:minmax(0,1fr) auto;align-items:end;gap:20px 48px;padding-top:clamp(100px,13svh,130px);opacity:calc(1 - var(--hp,0)*2.4);translate:0 calc(var(--hp,0)*-80px)}
.hw-head .display{font-size:clamp(40px,5.4vw,90px);max-width:16ch}
.hw-head .actions{margin:0 0 8px;justify-content:flex-end}
.hw-frame{position:absolute;inset:0;z-index:1;background:#0a0a0b;clip-path:inset(calc((1 - var(--he,0))*var(--hw-top)) calc((1 - var(--he,0))*var(--hw-side)) calc((1 - var(--he,0))*var(--hw-bottom)) round calc((1 - var(--he,0))*var(--r) + (1 - var(--he,0))*10px))}
.hw-frame .media{transform:scale(calc(1.2 - var(--he,0)*.2))}
.hw-frame .veil{background:linear-gradient(to top,rgba(0,0,0,.75),rgba(0,0,0,.05) 55%);opacity:var(--he,0)}
.hw-over{position:absolute;left:0;right:0;bottom:clamp(34px,6svh,72px);z-index:2;display:grid;grid-template-columns:minmax(0,1fr) auto;gap:32px;align-items:end}
.hw-stats{display:flex;gap:clamp(18px,3vw,48px)}
.hw-stats>div{display:flex;flex-direction:column;gap:6px}
.hw-stats b{font:var(--d-weight) clamp(34px,4vw,60px)/1 var(--f-display),sans-serif;letter-spacing:-.04em}
.hw-stats span{font-size:13px;color:var(--muted);max-width:16ch;line-height:1.3}
@media (max-width:820px){.hw-head{grid-template-columns:1fr}.hw-head .actions{justify-content:flex-start;margin:0}.hero-window{--hw-bottom:2svh}.hw-over{grid-template-columns:1fr}.hw-stats{gap:20px}}

/* Split: words on one half, footage on the other */
.hero-halves{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);min-height:100svh}
.hv-text{display:flex;flex-direction:column;justify-content:flex-end;padding:130px clamp(24px,5vw,80px) clamp(28px,4vw,48px) max(var(--gut),calc((100vw - 1240px)/2))}
.hv-text .display{font-size:clamp(44px,5.6vw,96px)}
.hv-text .lead{margin-top:26px}
.hv-text .actions{justify-content:flex-start;margin-top:34px}
.hv-stats{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:20px;margin-top:clamp(36px,6svh,72px);padding-top:20px;border-top:1px solid var(--line)}
.hv-stats b{display:block;font:var(--d-weight) clamp(28px,2.8vw,44px)/1 var(--f-display),sans-serif;letter-spacing:-.04em}
.hv-stats span{display:block;margin-top:8px;font-size:13px;line-height:1.35;color:var(--muted)}
.hv-media{position:relative;margin:12px 12px 12px 0;border-radius:calc(var(--r)*1.4 + 4px);overflow:hidden;background:var(--surface)}
.hv-media .media{inset:-6% 0;transform:translateY(calc(var(--hp,0)*6%))}
@media (max-width:860px){.hero-halves{grid-template-columns:1fr;min-height:0}.hv-media{order:-1;height:56svh;margin:0;border-radius:0 0 calc(var(--r)*1.4) calc(var(--r)*1.4)}.hv-text{padding:32px var(--gut) 28px}.hv-stats span{font-size:12px}}

/* Masked: the footage plays inside the letters, which grow until it fills the screen */
.hero-masked{--ph:240svh}
.hero-masked .media{transform:scale(calc(1.16 - var(--he,0)*.16))}
.mx-mask{position:absolute;inset:0;z-index:1;width:100%;height:100%;opacity:calc(1 - max(0,var(--hp,0) - .5)*3.2);transform:scale(calc(1 + var(--he,0)*var(--he,0)*14));transform-origin:50% 50%;will-change:transform}
.mx-fill{fill:var(--bg)}
.mx-mask text{font-family:var(--f-display),sans-serif;font-weight:var(--d-weight);letter-spacing:var(--d-track);font-size:min(150vw / var(--n,6),44svh);fill:#000}
/* the runtime sets the word's size so it spans most of the screen once the font is in */
.mx-hint{position:absolute;left:0;right:0;bottom:clamp(24px,5svh,48px);z-index:2;display:flex;justify-content:space-between;opacity:calc(1 - var(--hp,0)*5)}
.mx-hint .kicker{margin:0}
.mx-cue::before{display:none}
.mx-cue::after{content:"";width:1px;height:18px;background:currentColor;animation:cue 1.8s var(--ease) infinite}
@keyframes cue{0%{transform:scaleY(0);transform-origin:0 0}45%{transform:scaleY(1);transform-origin:0 0}55%{transform:scaleY(1);transform-origin:0 100%}100%{transform:scaleY(0);transform-origin:0 100%}}
.mx-copy{position:absolute;inset:0;z-index:2;display:flex;flex-direction:column;justify-content:flex-end}
.mx-copy .veil{background:linear-gradient(to bottom,rgba(0,0,0,.4),transparent 28%,rgba(0,0,0,.3) 55%,rgba(0,0,0,.84))}
.mx-copy .display{font-size:clamp(46px,8vw,136px);max-width:15ch}
.mx-copy .cine{transform:none;opacity:1}

/* Letterbox: a widescreen frame whose bars part as you scroll */
.hero-letterbox{--ph:200svh;--lb:clamp(56px,13svh,130px)}
.hero-letterbox .media{transform:scale(calc(1.12 - var(--he,0)*.08))}
.hero-letterbox .veil{background:radial-gradient(90% 75% at 50% 50%,rgba(0,0,0,.18),rgba(0,0,0,.62))}
.lb-bar{position:absolute;left:0;right:0;z-index:3;height:var(--lb);background:#000;display:flex;justify-content:space-between;gap:20px;padding:0 var(--gut);font:400 11px/1 var(--f-mono),monospace;letter-spacing:.16em;text-transform:uppercase;color:rgba(255,255,255,.62)}
.lb-top{top:0;align-items:flex-end;padding-bottom:14px;transform:translateY(calc(var(--he,0)*-100%))}
.lb-bottom{bottom:0;align-items:flex-start;padding-top:14px;transform:translateY(calc(var(--he,0)*100%))}
.lb-title{position:absolute;inset:0;z-index:2;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;translate:0 calc(var(--hp,0)*-14svh);opacity:calc(1 - var(--hp,0)*1.5)}
.lb-title .display{font-size:clamp(44px,7.4vw,124px);max-width:15ch}
.lb-foot{position:absolute;left:0;right:0;bottom:calc(var(--lb) + 22px);z-index:2;display:grid;grid-template-columns:minmax(0,1fr) auto;gap:24px;align-items:end;translate:0 calc(var(--he,0)*var(--lb))}
.lb-foot .lead{max-width:48ch}
.lb-foot .actions{margin:0;justify-content:flex-end}
@media (max-width:820px){.hero-letterbox{--lb:11svh}.lb-foot{grid-template-columns:1fr}.lb-foot .actions{justify-content:flex-start}.lb-foot .lead{display:none}.lb-top span+span{display:none}}

/* Portal: a round window in the middle grows to the whole screen */
.hero-portal{--pt-r:min(19vmin,200px)}
.pt-media{position:absolute;inset:0;z-index:0;clip-path:circle(calc(var(--pt-r) + var(--he,0)*80vmax) at 50% 50%)}
.pt-media .veil{background:linear-gradient(to top,rgba(0,0,0,.78),rgba(0,0,0,.1) 50%);opacity:var(--he,0)}
.pt-media .media{transform:scale(calc(1.3 - var(--he,0)*.3))}
.pt-title{position:absolute;inset:0;z-index:2;display:grid;grid-template-columns:minmax(0,1fr) calc(var(--pt-r)*2 + 5vw) minmax(0,1fr);align-items:center;padding:0 var(--gut);font-size:clamp(32px,4.8vw,88px);pointer-events:none;opacity:calc(1 - var(--he,0)*1.6)}
.pt-l{grid-column:1;text-align:right;translate:calc(var(--he,0)*-24vw) 0}
.pt-r{grid-column:3;text-align:left;translate:calc(var(--he,0)*24vw) 0}
.pt-eyebrow{position:absolute;left:0;right:0;top:calc(50% - var(--pt-r) - 58px);z-index:2;display:flex;justify-content:center;margin:0;opacity:calc(1 - var(--hp,0)*4)}
.pt-foot{position:absolute;left:0;right:0;bottom:clamp(34px,6svh,72px);z-index:3;display:grid;grid-template-columns:minmax(0,1fr) auto;gap:32px;align-items:end}
.pt-foot .actions{margin:0;justify-content:flex-end}
@media (max-width:720px){.hero-portal{--pt-r:30vw}.pt-title{grid-template-columns:1fr;grid-template-rows:minmax(0,1fr) calc(var(--pt-r)*2 + 40px) minmax(0,1fr);font-size:clamp(30px,9vw,48px)}.pt-l{grid-row:1;align-self:end;text-align:center;translate:0 calc(var(--he,0)*-30svh)}.pt-r{grid-row:3;grid-column:1;align-self:start;text-align:center;translate:0 calc(var(--he,0)*30svh)}.pt-eyebrow{top:auto;bottom:clamp(24px,5svh,40px)}.pt-foot{grid-template-columns:1fr}.pt-foot .actions{justify-content:flex-start}}

/* Columns: three tall columns that drift apart */
.hero-columns{justify-content:flex-end}
.cl-cols{position:absolute;inset:-14svh 0;display:grid;grid-template-columns:1fr 1.3fr 1fr;gap:clamp(6px,.8vw,12px);padding:0 clamp(6px,.8vw,12px)}
.cl-col{position:relative;overflow:hidden;border-radius:calc(var(--r)*.7);transform:translateY(calc(var(--v,0)*-4svh + var(--hp,0)*var(--v,0)*10svh))}
.hero-columns .veil{z-index:1;background:linear-gradient(to bottom,rgba(0,0,0,.45),rgba(0,0,0,.08) 30%,rgba(0,0,0,.3) 55%,rgba(0,0,0,.86))}
.hero-columns .display{font-size:clamp(48px,8.4vw,144px);max-width:15ch}
@media (max-width:720px){.cl-cols{grid-template-columns:.55fr 1.5fr .55fr}}

/* Cover: a magazine cover, the name as the masthead */
.hero-cover{justify-content:space-between}
.hero-cover .media{transform:scale(calc(1.04 + var(--hp,0)*.1))}
.hero-cover .veil{background:linear-gradient(to bottom,rgba(0,0,0,.55),rgba(0,0,0,.12) 34%,rgba(0,0,0,.25) 55%,rgba(0,0,0,.86))}
.cv-mast{position:relative;z-index:2;padding-top:92px;translate:0 calc(var(--hp,0)*-50px)}
.cv-meta{display:flex;justify-content:space-between;gap:16px;padding-bottom:12px;border-bottom:1px solid var(--line);font:400 11px/1 var(--f-mono),monospace;letter-spacing:.16em;text-transform:uppercase;color:var(--muted)}
.cv-name{margin-top:10px;font-size:min(150vw / var(--n,8),1900px / var(--n,8),30svh);line-height:.84;white-space:nowrap;text-wrap:nowrap;text-align:center;letter-spacing:calc(var(--d-track) - .02em)}
.cv-lines{position:relative;z-index:2;display:grid;grid-template-columns:minmax(0,1.5fr) minmax(220px,.7fr);gap:clamp(24px,5vw,80px);align-items:end;padding-bottom:clamp(34px,5vw,64px)}
.cv-main .display{font-size:clamp(34px,4.4vw,74px);max-width:16ch}
.cv-main .lead{margin-top:18px}
.cv-main .actions{justify-content:flex-start;margin-top:26px}
.cv-side{list-style:none;margin:0;padding:0;border-top:1px solid var(--line)}
.cv-side li{display:flex;gap:14px;align-items:baseline;padding:14px 0;border-bottom:1px solid var(--line);font:var(--d-weight) clamp(17px,1.5vw,22px)/1.2 var(--f-display),sans-serif;letter-spacing:-.02em;text-transform:var(--d-case)}
.cv-side b{font:400 11px/1 var(--f-mono),monospace;color:var(--acc-ink)}
@media (max-width:820px){.cv-lines{grid-template-columns:1fr}.cv-side{display:none}.cv-mast{padding-top:80px}}

/* Reel: an upright phone-shaped clip beside the words */
.hero-reel{justify-content:center;padding:110px 0 64px}
.rl-glow{position:absolute;inset:0;z-index:-1}
.rl-glow::after{content:"";position:absolute;inset:0;background:radial-gradient(80% 70% at 30% 40%,color-mix(in srgb,var(--bg) 55%,transparent),transparent 70%),linear-gradient(to bottom,transparent 55%,var(--bg))}
.rl-grid{display:grid;grid-template-columns:minmax(0,1.15fr) minmax(0,.85fr);gap:clamp(30px,5vw,90px);align-items:center}
.rl-copy .display{font-size:clamp(44px,6vw,100px)}
.rl-copy .lead{margin-top:24px;color:color-mix(in srgb,var(--ink) 76%,transparent)}
.rl-copy .actions{justify-content:flex-start;margin-top:32px}
.rl-device{position:relative;justify-self:center;width:min(330px,78%);perspective:1200px}
.rl-phone{position:relative;aspect-ratio:9/19;border-radius:clamp(30px,3vw,46px);overflow:hidden;background:#000;box-shadow:0 0 0 1px rgba(255,255,255,.14),0 0 0 9px #0c0c0e,0 0 0 10px rgba(255,255,255,.1),0 60px 110px -30px rgba(0,0,0,.65);rotate:calc(-4deg + var(--hp,0)*7deg);translate:0 calc(var(--hp,0)*-50px)}
.rl-phone::after{content:"";position:absolute;top:12px;left:50%;width:30%;height:22px;border-radius:999px;background:#000;translate:-50% 0;z-index:2}
.rl-chip{position:absolute;z-index:3;display:flex;flex-direction:column;gap:4px;padding:14px 18px;border-radius:18px;background:color-mix(in srgb,var(--bg) 72%,transparent);border:1px solid var(--line);backdrop-filter:blur(16px);-webkit-backdrop-filter:blur(16px);box-shadow:0 24px 50px -24px rgba(0,0,0,.5);min-width:140px}
.rl-chip b{font:var(--d-weight) clamp(28px,2.6vw,40px)/1 var(--f-display),sans-serif;letter-spacing:-.04em;color:var(--acc-ink)}
.rl-chip span{font-size:12.5px;line-height:1.3;color:var(--muted);max-width:18ch}
.rl-chip-0{left:-26%;top:16%;translate:0 calc(var(--hp,0)*-40px)}
.rl-chip-1{right:-22%;bottom:18%;translate:0 calc(var(--hp,0)*30px)}
@media (max-width:860px){.rl-grid{grid-template-columns:1fr}.rl-device{width:min(250px,62vw);margin-top:20px}.rl-chip{min-width:0;padding:10px 12px}.rl-chip-0{left:-16%}.rl-chip-1{right:-14%}}

/* Horizon: the footage rises under a curved edge */
.hero-horizon{min-height:0;padding-top:clamp(120px,16svh,170px);align-items:center}
.hz-copy{position:relative;z-index:2;display:flex;flex-direction:column;align-items:center;text-align:center}
.hz-copy .display{font-size:clamp(44px,7vw,118px);max-width:15ch}
.hz-copy .lead{margin:24px auto 0;text-align:center}
.hz-band{position:relative;width:100%;height:clamp(380px,76svh,860px);margin-top:clamp(44px,7svh,84px);border-radius:50% 50% 0 0/clamp(60px,11vw,190px) clamp(60px,11vw,190px) 0 0;overflow:hidden;transform-origin:50% 0;transform:scale(calc(.88 + var(--hp,0)*.12));box-shadow:0 -40px 140px -40px color-mix(in srgb,var(--accent) 60%,transparent)}
.hz-band .veil{background:linear-gradient(to bottom,rgba(0,0,0,.25),transparent 35%)}
@media (max-width:720px){.hz-band{height:62svh}}

/* Ticker: a live broadcast, with a running ticker along the bottom */
.hero-ticker{justify-content:space-between}
.hero-ticker .media{transform:scale(calc(1.04 + var(--hp,0)*.1))}
.hero-ticker .veil{background:linear-gradient(to bottom,rgba(0,0,0,.6),rgba(0,0,0,.1) 26%,rgba(0,0,0,.28) 55%,rgba(0,0,0,.86))}
.tk-top{position:relative;z-index:2;display:flex;gap:clamp(14px,2.4vw,28px);align-items:center;padding-top:104px;font:500 12px/1 var(--f-mono),monospace;letter-spacing:.14em;text-transform:uppercase;color:rgba(255,255,255,.82)}
.tk-live{display:inline-flex;align-items:center;gap:8px;padding:7px 10px;border-radius:4px;background:var(--accent);color:var(--on-accent)}
.tk-live i{width:7px;height:7px;border-radius:50%;background:currentColor;animation:blink 1.4s ease-in-out infinite}
@keyframes blink{50%{opacity:.2}}
.tk-top [data-clock]{margin-left:auto;font-variant-numeric:tabular-nums}
.tk-main{position:relative;z-index:2;display:grid;grid-template-columns:minmax(0,1.5fr) minmax(0,1fr);gap:clamp(24px,4vw,64px);align-items:end;margin-top:auto;padding-bottom:clamp(28px,4vw,48px);translate:0 calc(var(--hp,0)*-60px)}
.tk-main .display{font-size:clamp(46px,7.2vw,124px)}
.tk-side .actions{justify-content:flex-start;margin-top:26px}
.hero-ticker .credit{bottom:auto;top:clamp(140px,19svh,170px)}
.marquee.tk-bar{position:relative;z-index:2;padding:16px 0;border:0;border-top:1px solid var(--line);background:rgba(0,0,0,.5);backdrop-filter:blur(12px);-webkit-backdrop-filter:blur(12px);-webkit-mask:none;mask:none}
.tk-bar span{color:#fff;font-size:clamp(16px,1.6vw,22px)}
@media (max-width:820px){.tk-main{grid-template-columns:1fr}.tk-top{padding-top:88px}}

/* Mosaic: footage, pictures and numbers in one grid */
.hero-mosaic{min-height:0;padding:clamp(110px,15svh,150px) 0 clamp(16px,2vw,28px)}
.mo-head{margin-bottom:clamp(22px,3vw,40px)}
.mo-head .display{font-size:clamp(42px,6.4vw,108px);max-width:18ch}
.mo-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));grid-template-rows:repeat(2,minmax(190px,28svh));gap:clamp(8px,1vw,14px)}
.mo-tile{position:relative;overflow:hidden;border-radius:var(--r);background:var(--surface);border:1px solid var(--line)}
.mo-main{grid-column:1/3;grid-row:1/3;border:0}
.mo-main .media{transform:scale(calc(1.04 + var(--hp,0)*.08))}
.mo-a{grid-column:3;grid-row:1}
.mo-stat{grid-column:4;grid-row:1;display:flex;flex-direction:column;justify-content:space-between;padding:22px}
.mo-stat b{font:var(--d-weight) clamp(54px,6vw,104px)/.9 var(--f-display),sans-serif;letter-spacing:-.05em;color:var(--acc-ink)}
.mo-stat span{color:var(--muted);font-size:14px;line-height:1.35}
.mo-b{grid-column:4;grid-row:2}
.mo-cta{grid-column:3;grid-row:2;display:flex;flex-direction:column;justify-content:space-between;gap:16px;padding:22px;background:var(--ink);color:var(--bg);border:0}
.mo-cta p{margin:0;font-size:15px;line-height:1.5}
.mo-cta .actions{margin:0;justify-content:flex-start}
.mo-cta .btn-primary{background:var(--bg);color:var(--ink)}
.mo-cta .btn-ghost{display:none}
@media (max-width:900px){.mo-grid{grid-template-columns:1fr 1fr;grid-template-rows:none}.mo-main{grid-column:1/3;grid-row:auto;aspect-ratio:4/3.3}.mo-a,.mo-b,.mo-stat,.mo-cta{grid-column:auto;grid-row:auto;min-height:170px}.mo-cta{grid-column:1/3}}

/* Chapters: the opening plays in three chapters as you scroll */
.hero-chapters{--ph:320svh}
.hero-chapters .media{transform:scale(calc(1.06 + var(--hp,0)*.16))}
.hero-chapters .veil{background:linear-gradient(to bottom,rgba(0,0,0,.45),rgba(0,0,0,.14) 30%,rgba(0,0,0,.35) 60%,rgba(0,0,0,.86))}
.ch-beats{position:absolute;inset:0;z-index:2;display:grid;align-items:end;padding-bottom:clamp(48px,9svh,110px)}
.ch-beat{grid-area:1/1;opacity:0;translate:0 30px;filter:blur(8px);transition:opacity .7s var(--ease),translate .9s var(--ease),filter .7s var(--ease);pointer-events:none}
.ch-beat.on{opacity:1;translate:none;filter:none;pointer-events:auto}
.ch-beat .display{font-size:clamp(46px,8.2vw,140px);max-width:15ch}
.ch-beat .ch-big{font-size:clamp(28px,3.6vw,58px);line-height:1.08;max-width:24ch;margin:0;text-transform:none}
.ch-stats{display:flex;gap:clamp(24px,5vw,80px);margin-bottom:34px}
.ch-stats b{display:block;font:var(--d-weight) clamp(54px,7.6vw,124px)/.9 var(--f-display),sans-serif;letter-spacing:-.05em}
.ch-stats span{display:block;margin-top:10px;color:var(--muted);max-width:18ch}
.ch-beat .actions{justify-content:flex-start;margin:0}
.ch-rail{position:absolute;right:var(--gut);top:50%;z-index:3;translate:0 -50%;list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:14px;font:400 11px/1 var(--f-mono),monospace;color:rgba(255,255,255,.45)}
.ch-rail li{display:flex;align-items:center;gap:10px;transition:color .4s}
.ch-rail li::before{content:"";width:18px;height:1px;background:currentColor;transition:width .5s var(--ease),background-color .4s}
.ch-rail li.on{color:#fff}
.ch-rail li.on::before{width:36px;background:var(--accent)}
@media (max-width:720px){.ch-rail{display:none}.ch-stats{flex-direction:column;gap:18px;margin-bottom:24px}}

/* Living photo: a real photo turned 3D; the camera glides in as you scroll, the words in the middle */
.hero-living{--ph:300svh}
.hero-living .veil{background:radial-gradient(120% 90% at 50% 50%,rgba(0,0,0,0) 40%,rgba(0,0,0,.5)),linear-gradient(to bottom,rgba(0,0,0,.42),rgba(0,0,0,0) 28%,rgba(0,0,0,.08) 55%,rgba(0,0,0,.62))}
.lv-top{position:absolute;inset:clamp(88px,13svh,124px) 0 auto;z-index:3;display:flex;justify-content:space-between;align-items:center;gap:16px}
.lv-top .index{margin:0;font:400 12px/1 var(--f-mono),monospace;letter-spacing:.08em;text-transform:uppercase;color:rgba(255,255,255,.7)}
.lv-beats{align-items:center;justify-items:center;text-align:center;padding:0;padding-top:4svh}
.lv-beats .display{font-size:clamp(44px,7.6vw,132px);max-width:14ch;margin-inline:auto;text-shadow:0 2px 40px rgba(0,0,0,.35)}
.lv-beats .ch-big{max-width:22ch;margin-inline:auto;text-shadow:0 2px 30px rgba(0,0,0,.4)}
.lv-beats .actions{justify-content:center;margin-top:30px}
.lv-beats .ch-stats{justify-content:center;margin:0}
.lv-beats .ch-stats span{margin-inline:auto}
.lv-cue{position:absolute;left:50%;bottom:clamp(22px,4svh,40px);z-index:3;translate:-50% 0;display:flex;flex-direction:column;align-items:center;gap:10px;font:400 11px/1 var(--f-mono),monospace;letter-spacing:.14em;text-transform:uppercase;color:rgba(255,255,255,.7);opacity:calc(1 - var(--hp,0)*8)}
.lv-cue i{width:1px;height:42px;background:linear-gradient(rgba(255,255,255,.8),rgba(255,255,255,0));transform-origin:top;animation:lv-cue 2.2s var(--ease) infinite}
@keyframes lv-cue{0%{transform:scaleY(0)}50%{transform:scaleY(1)}100%{transform:scaleY(1);opacity:0}}
.lv-bar{position:absolute;left:0;right:0;bottom:0;z-index:3;height:2px;background:rgba(255,255,255,.12)}
.lv-bar i{display:block;height:100%;background:var(--accent);transform:scaleX(var(--hp,0));transform-origin:left}
.hero-living .veil::after{content:"";position:absolute;inset:0;background:linear-gradient(to bottom,rgba(0,0,0,0) 35%,rgba(0,0,0,.72));opacity:min(1,calc(var(--hp,0)*2.4))}
.lv-beats .ch-beat:not([data-beat="0"]){align-self:end;padding-bottom:clamp(64px,12svh,140px)}
.lv-beats .ch-stats b,.lv-beats .ch-stats span{text-shadow:0 2px 24px rgba(0,0,0,.45)}
.hero-living .credit{z-index:3}
@media (max-width:720px){.lv-beats .ch-stats{flex-direction:column;gap:18px}.lv-top .index{display:none}}
@media (prefers-reduced-motion:reduce){.lv-cue i{animation:none}}
/* Scroll film: three held scenes over full-screen shots that cross-fade with the scroll; the page's own ink over a wash of its own colour */
.hero-film{--ph:520svh;color:var(--ink)}
.fm-shots{position:absolute;inset:0;z-index:0;background:var(--bg)}
.fm-shot{will-change:opacity,transform;pointer-events:none}
.fm-shot.on{pointer-events:auto}
.fm-s0{transform:scale(calc(1.03 + var(--hp,0)*.3))}
.fm-s1{opacity:clamp(0,calc((var(--hp,0) - .27)*12),1);transform:scale(calc(1.16 - var(--hp,0)*.16))}
.fm-s2{opacity:clamp(0,calc((var(--hp,0) - .6)*12),1);transform:scale(calc(.94 + var(--hp,0)*.1))}
.fm-wash{position:absolute;inset:0;z-index:1;pointer-events:none;background:linear-gradient(90deg,color-mix(in srgb,var(--bg) 90%,transparent),color-mix(in srgb,var(--bg) 62%,transparent) 40%,transparent 70%),linear-gradient(to top,color-mix(in srgb,var(--bg) 72%,transparent),transparent 30%),linear-gradient(to bottom,color-mix(in srgb,var(--bg) 60%,transparent),transparent 24%)}
.fm-wash::after{content:"";position:absolute;inset:0;background:radial-gradient(62% 58% at 50% 30%,color-mix(in srgb,var(--bg) 80%,transparent),transparent 78%),linear-gradient(to top,color-mix(in srgb,var(--bg) 70%,transparent),transparent 40%);opacity:clamp(0,min(calc((var(--hp,0) - .28)*12),calc((.7 - var(--hp,0))*12)),1)}
.fm-beats{align-items:start;padding-top:clamp(108px,20svh,210px);padding-bottom:clamp(70px,12svh,130px)}
.fm-b0,.fm-b2{max-width:min(46%,700px)}
.fm-b2{align-self:center}
.fm-b1{justify-self:center;text-align:center;max-width:min(1000px,100%);height:100%;display:flex;flex-direction:column;align-items:center}
.ch-beat .fm-title{font-size:clamp(52px,8.4vw,150px);max-width:12ch;margin:0}
.ch-beat.fm-b1 .fm-title{font-size:clamp(44px,6.4vw,112px);max-width:16ch}
.ch-beat.fm-b2 .fm-title{font-size:clamp(46px,6.8vw,120px)}
.fm-eyebrow{font:500 12px/1.2 var(--f-body),sans-serif;letter-spacing:.2em;text-transform:uppercase;margin:0 0 22px;color:var(--acc-ink)}
.fm-sub{max-width:34ch;font-size:clamp(16px,1.35vw,20px);line-height:1.45;color:color-mix(in srgb,var(--ink) 90%,transparent);margin:22px 0 0;text-shadow:0 1px 18px color-mix(in srgb,var(--bg) 85%,transparent)}
.fm-title,.fm-stats{text-shadow:0 2px 30px color-mix(in srgb,var(--bg) 60%,transparent)}
.fm-stats{margin:auto 0 0;justify-content:center}
.fm-stats span{color:color-mix(in srgb,var(--ink) 75%,transparent);text-transform:uppercase;font-size:13px;letter-spacing:.12em;margin-inline:auto}
.fm-price{font:var(--d-weight) clamp(30px,2.8vw,46px)/1 var(--f-display),sans-serif;letter-spacing:var(--d-track);color:var(--acc-ink);margin:26px 0 0}
.ch-beat .fm-actions{margin-top:30px;justify-content:flex-start}
.fm-count{left:var(--gut);right:auto;top:auto;bottom:clamp(22px,4svh,40px);translate:none;flex-direction:row;color:var(--ink);font:500 12px/1 var(--f-mono),monospace;letter-spacing:.2em}
.fm-count li{display:none}
.fm-count li::before{content:none}
.fm-count li.on{display:flex;gap:6px;color:var(--ink);animation:fm-roll .5s var(--ease)}
.fm-count b{font-weight:500;color:var(--acc-ink)}
.fm-count span{margin-left:14px;opacity:.7;text-transform:uppercase}
@keyframes fm-roll{from{opacity:0;translate:0 80%}}
.fm-line{position:absolute;right:var(--gut);bottom:clamp(27px,4.4svh,45px);z-index:3;width:clamp(100px,11vw,160px);height:2px;background:color-mix(in srgb,var(--ink) 28%,transparent)}
.fm-line i{display:block;height:100%;background:var(--ink);transform:scaleX(var(--hp,0));transform-origin:left}
.fm-cue{color:color-mix(in srgb,var(--ink) 70%,transparent)}
.fm-cue i{background:linear-gradient(var(--ink),transparent)}
@media (max-width:820px){.hero-film{--ph:440svh}.fm-wash{background:linear-gradient(to bottom,color-mix(in srgb,var(--bg) 90%,transparent),color-mix(in srgb,var(--bg) 72%,transparent) 42%,color-mix(in srgb,var(--bg) 25%,transparent) 62%,color-mix(in srgb,var(--bg) 85%,transparent))}.fm-beats{padding-top:clamp(96px,13svh,130px);padding-bottom:84px}.fm-b0,.fm-b2{max-width:none;text-align:center;justify-self:center}.fm-b2{align-self:start}.ch-beat .fm-title,.ch-beat.fm-b1 .fm-title,.ch-beat.fm-b2 .fm-title{font-size:clamp(40px,12vw,64px);margin-inline:auto}.fm-sub{margin-inline:auto}.ch-beat .fm-actions{justify-content:center}.fm-actions .btn{flex:1 1 100%;justify-content:center}.ch-stats.fm-stats{flex-direction:row;gap:18px}.fm-stats b{font-size:clamp(34px,10vw,48px)}.fm-stats span{font-size:11px}.fm-count{display:flex}.fm-count span{display:none}.fm-cue{display:none}}
@media (prefers-reduced-motion:reduce){.fm-shot{transform:none}}


/* Features as big numbered rows; with a mouse, the row's picture follows the pointer */
.rows{list-style:none;margin:0;padding:0;border-top:1px solid var(--line)}
.row{position:relative;display:grid;grid-template-columns:64px minmax(0,1.1fr) minmax(0,1fr) 44px;gap:clamp(16px,3vw,48px);align-items:center;padding:clamp(24px,3vw,40px) 0;border-bottom:1px solid var(--line)}
.row .num{font:400 12px/1 var(--f-mono),monospace;color:var(--muted)}
.row h3{font-size:clamp(28px,3.6vw,58px);margin:0;transition:translate .5s var(--ease),color .4s}
.row p{margin:0;color:var(--muted);max-width:44ch}
.row-arr{justify-self:end;width:44px;height:44px;border-radius:50%;border:1px solid var(--line-strong);display:grid;place-items:center;transition:background-color .35s,color .35s,border-color .35s,rotate .45s var(--ease)}
.row-peek{position:absolute;left:0;top:0;z-index:5;width:clamp(190px,17vw,270px);aspect-ratio:4/5;border-radius:var(--r);overflow:hidden;pointer-events:none;opacity:0;scale:.6;transition:opacity .3s,scale .45s var(--ease);box-shadow:0 30px 60px -30px rgba(0,0,0,.6)}
@media (max-width:820px){.row{grid-template-columns:40px minmax(0,1fr);gap:10px 14px}.row p{grid-column:2}.row-arr,.row-peek{display:none}}

/* Features beside a sticky picture: each item takes the picture over as it reaches the middle */
.st-grid{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:clamp(30px,6vw,100px);align-items:start}
.st-media{position:sticky;top:max(90px,12svh);height:min(76svh,760px)}
.st-frame{position:relative;height:100%;border-radius:calc(var(--r)*1.2);overflow:hidden;background:var(--surface)}
.st-slide{position:absolute;inset:0;opacity:0;scale:1.06;transition:opacity .8s var(--ease),scale 1.2s var(--ease)}
.st-slide.on{opacity:1;scale:1}
.st-count{position:absolute;left:16px;bottom:16px;z-index:2;padding:7px 12px;border-radius:999px;background:rgba(0,0,0,.5);backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px);color:rgba(255,255,255,.7);font:400 12px/1 var(--f-mono),monospace}
.st-count b{color:#fff;font-weight:500}
.st-head{margin-bottom:clamp(10px,3svh,30px)}
.st-item{min-height:min(60svh,540px);display:flex;flex-direction:column;justify-content:center;border-top:1px solid var(--line);opacity:.26;transition:opacity .5s var(--ease)}
.st-item.on{opacity:1}
.st-item .num{font:400 12px/1 var(--f-mono),monospace;color:var(--acc-ink)}
.st-item h3{font-size:clamp(30px,3.6vw,56px);margin:16px 0 14px}
.st-item p{margin:0;color:var(--muted);font-size:clamp(16px,1.3vw,19px);max-width:40ch}
@media (max-width:820px){.st-grid{grid-template-columns:1fr;gap:0}.st-media{top:68px;height:38svh;z-index:2}.st-head{margin-top:28px}.st-item{min-height:52svh}}

/* 3D layouts (Stage, Orbit): one model in a fixed canvas between the page's background and its
   words (engine/runtime/stage.ts). Sections are see-through and give the model one side. */
.stage3d{position:fixed;inset:0;width:100vw;height:100vh;z-index:1;pointer-events:none;opacity:0}
[data-layout=stage] main>section,[data-layout=orbit] main>section{position:relative;z-index:2}
[data-layout=stage] .hero,[data-layout=orbit] .hero{isolation:auto;z-index:auto}
[data-layout=stage] .vfilm,[data-layout=orbit] .vfilm{z-index:3}
[data-layout=stage] .foot,[data-layout=orbit] .foot{position:relative;z-index:2;background:var(--bg)}
@media (min-width:821px){
[data-pose=right]>.wrap{padding-right:min(48%,620px)}
[data-pose=left]>.wrap{padding-left:min(48%,620px)}
[data-side=left]>.wrap{padding-right:min(64%,820px)}
[data-side=right]>.wrap{padding-left:min(64%,820px)}
}
[data-pose] .sec-head{grid-template-columns:1fr}
/* A side column is about a third of the screen: its headings shrink so a long word (in a wide face, in capitals) still fits */
[data-side=left] .h2,[data-side=right] .h2{font-size:clamp(30px,3.5vw,56px);overflow-wrap:break-word}
[data-pose] .sec-head .lead{justify-self:start}
[data-pose] .statement{font-size:clamp(28px,3.4vw,54px)}
[data-pose] .statement-body{grid-template-columns:1fr;margin-top:32px}
[data-pose] .statement-body .lead{grid-column:1}
[data-pose] .stats{grid-template-columns:1fr;border-top:0}
[data-pose] .stats>div{display:flex;align-items:baseline;gap:20px;padding:18px 0!important;border-right:0;border-bottom:1px solid var(--line)}
[data-pose] .stats b{font-size:clamp(52px,6vw,96px)}
[data-pose] .stats span{margin:0}
[data-pose] .faq{grid-template-columns:1fr}
.quote[data-pose]{text-align:left}
.quote[data-pose] blockquote{margin:0;max-width:none;font-size:clamp(30px,3.6vw,56px)}
[data-pose] .row{grid-template-columns:44px minmax(0,1fr);gap:8px 14px}
[data-pose] .row p{grid-column:2}
[data-pose] .row-arr{display:none}
[data-pose] .row h3{font-size:clamp(26px,2.8vw,44px)}
.finale{min-height:100svh;text-align:center;padding-top:clamp(96px,13svh,140px)}
.finale .wrap{display:flex;flex-direction:column;align-items:center}
.finale .kicker{justify-content:center}
.finale .display{font-size:clamp(40px,5.6vw,96px);max-width:14ch}
.finale .lead{margin:18px auto 0;text-align:center}
.finale .btn{margin-top:28px}

/* Stage: the giant name behind the model, the words in front */
.hero-stage{justify-content:space-between}
.sg-spot{position:absolute;inset:0;z-index:0;pointer-events:none;background:radial-gradient(36% 62% at 50% 0%,color-mix(in srgb,var(--accent) 24%,transparent),transparent 74%),radial-gradient(26% 7% at 50% 86%,color-mix(in srgb,var(--ink) 9%,transparent),transparent 72%)}
.sg-name{position:absolute;left:var(--gut);right:var(--gut);top:clamp(120px,21svh,210px);z-index:0;font-size:min(150vw / var(--n,8),30svh);line-height:.82;white-space:nowrap;text-wrap:nowrap;text-align:center;color:color-mix(in srgb,var(--ink) 94%,transparent);translate:0 calc(var(--hp,0)*-70px);opacity:calc(1 - var(--hp,0)*.8)}
.sg-top{position:relative;z-index:2;display:flex;justify-content:space-between;align-items:center;gap:20px;padding-top:104px}
.sg-top .pill{margin:0}
.sg-foot{position:relative;z-index:2;display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);align-items:end;gap:40px;padding-bottom:clamp(30px,5vw,56px)}
.sg-copy{max-width:min(420px,28vw)}
.sg-copy .display{font-size:clamp(32px,3.6vw,58px)}
.sg-copy .lead{margin-top:16px;font-size:clamp(15px,1.2vw,17px)}
.sg-side{display:flex;flex-direction:column;align-items:flex-end;gap:24px}
.sg-side .actions{margin:0;justify-content:flex-end}
.sg-stats{display:flex;gap:28px}
.sg-stats>div{display:flex;flex-direction:column;align-items:flex-end;text-align:right}
.sg-stats b{font:var(--d-weight) clamp(26px,2.4vw,36px)/1 var(--f-display),sans-serif;letter-spacing:-.04em}
.sg-stats span{margin-top:6px;font-size:12.5px;line-height:1.3;color:var(--muted);max-width:16ch}
@media (max-width:820px){.sg-foot{grid-template-columns:1fr;gap:22px}.sg-copy{max-width:none}.sg-copy .lead{display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:3;overflow:hidden}.sg-side{align-items:flex-start}.sg-side .actions{justify-content:flex-start}.sg-stats{display:none}.sg-top{padding-top:86px}.sg-top .index{display:none}.sg-name{top:clamp(120px,17svh,170px)}}

/* Orbit: the model in the middle of a turning ring, the headline either side */
.hero-orbit{justify-content:space-between}
.ob-ring{position:absolute;left:50%;top:50%;z-index:0;width:min(84vmin,820px);aspect-ratio:1;translate:-50% -50%;pointer-events:none;rotate:calc(var(--hp,0)*70deg)}
.ob-ring::before{content:"";position:absolute;inset:16%;border-radius:50%;background:radial-gradient(closest-side,color-mix(in srgb,var(--accent) 32%,transparent),transparent);filter:blur(24px)}
.ob-ring i{position:absolute;inset:0;border-radius:50%;border:1px solid var(--line-strong)}
.ob-ring b{position:absolute;inset:5%;border-radius:50%;background:repeating-conic-gradient(from 0deg,var(--line-strong) 0 .5deg,transparent .5deg 6deg);-webkit-mask:radial-gradient(closest-side,transparent calc(100% - 14px),#000 calc(100% - 13px));mask:radial-gradient(closest-side,transparent calc(100% - 14px),#000 calc(100% - 13px))}
.ob-top{position:relative;z-index:2;display:flex;justify-content:space-between;align-items:center;gap:20px;padding-top:104px}
.ob-top .kicker{margin:0}
.ob-title{position:absolute;inset:0;z-index:2;display:grid;grid-template-columns:minmax(0,1fr) min(32vw,420px) minmax(0,1fr);align-items:center;padding:0 var(--gut);font-size:clamp(34px,4.6vw,84px);pointer-events:none;opacity:calc(1 - var(--hp,0)*1.2)}
.ob-l{grid-column:1;text-align:right;translate:calc(var(--hp,0)*-8vw) 0}
.ob-r{grid-column:3;text-align:left;translate:calc(var(--hp,0)*8vw) 0}
.ob-foot{position:relative;z-index:2;display:grid;grid-template-columns:minmax(0,1fr) auto;gap:32px;align-items:end;padding-bottom:clamp(30px,5vw,56px)}
.ob-foot .lead{max-width:42ch}
.ob-foot .actions{margin:0;justify-content:flex-end}
@media (max-width:820px){.ob-title{grid-template-columns:1fr;grid-template-rows:minmax(0,1fr) 46svh minmax(0,1fr);font-size:clamp(30px,8.6vw,46px);padding-top:70px}.ob-l{grid-row:1;align-self:end;text-align:center}.ob-r{grid-row:3;grid-column:1;align-self:start;text-align:center}.ob-foot{grid-template-columns:1fr}.ob-foot .lead{display:none}.ob-foot .actions{justify-content:center}.ob-top{padding-top:86px}.ob-top .index{display:none}}

/* Sections that follow one another share the gap between them */
.sec+.sec{padding-top:0}

@media (hover:hover) and (pointer:fine){
.row:hover h3{translate:12px 0;color:var(--acc-ink)}
.row:hover .row-arr{background:var(--accent);color:var(--on-accent);border-color:transparent;rotate:-45deg}
.row:hover .row-peek{opacity:1;scale:1}
}
@media (prefers-reduced-motion:reduce){.mx-mask{transform:none!important}.cl-col,.bb-run,.pt-l,.pt-r{transform:none!important;translate:none!important}}
`;
