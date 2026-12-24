// Styles for the scroll-film opening (engine/openings.ts) and the feature sections rows and sticky. Scroll-linked values come from the runtime: --hp is the opening's
// progress (0 to 1), --he the same eased in and out, for openings pinned with data-pinned.
// Elements that move with the scroll use translate, rotate or scale, never transform, when they
// also carry an entrance (data-reveal, data-split), so the two never fight over one property.

export const LAYOUT_CSS = String.raw`
/* Words over footage: light type on a dark scrim, whatever the look */
.on-media{--ink:#fff;--bg:#0a0a0b;--surface:#141416;--muted:rgba(255,255,255,.74);--line:rgba(255,255,255,.18);--line-strong:rgba(255,255,255,.32);--acc-ink:color-mix(in srgb,var(--accent) 62%,#fff);color:#fff}
.hero.on-media{background:#0a0a0b}

.on-media .lead{color:rgba(255,255,255,.84)}
.hero .index{margin:0;font:400 12px/1 var(--f-mono),monospace;letter-spacing:.14em;text-transform:uppercase;color:var(--muted)}

/* Pinned openings hold the screen while the scroll plays them */
.hero[data-pinned]{height:var(--ph,220svh);min-height:0;display:block}
.pin-hero{position:sticky;top:0;height:100svh;overflow:hidden;isolation:isolate}
.js [data-late]{opacity:0;visibility:hidden;transition:opacity .6s var(--ease),visibility 0s linear .6s}
.js [data-late].on,.editing [data-late]{opacity:1;visibility:visible;transition:opacity .6s var(--ease)}

/* Chapters: the opening plays in three chapters as you scroll */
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

.lv-cue{position:absolute;left:50%;bottom:clamp(22px,4svh,40px);z-index:3;translate:-50% 0;display:flex;flex-direction:column;align-items:center;gap:10px;font:400 11px/1 var(--f-mono),monospace;letter-spacing:.14em;text-transform:uppercase;color:rgba(255,255,255,.7);opacity:calc(1 - var(--hp,0)*8)}
.lv-cue i{width:1px;height:42px;background:linear-gradient(rgba(255,255,255,.8),rgba(255,255,255,0));transform-origin:top;animation:lv-cue 2.2s var(--ease) infinite}
@keyframes lv-cue{0%{transform:scaleY(0)}50%{transform:scaleY(1)}100%{transform:scaleY(1);opacity:0}}
/* Scroll film: three held scenes over full-screen shots that cross-fade with the scroll; the page's own ink over a wash of its own colour */
.hero-film{--ph:520svh;color:var(--ink)}
/* Run by the runtime (runtime/reel.ts): the clips drawn frame by frame on a canvas, words revealed with lift and blur */
.fm-reel{position:absolute;inset:0;z-index:1;width:100%;height:100%;visibility:hidden;pointer-events:none}
.reel .fm-s1,.reel .fm-s2{opacity:0}
/* The 3D studio film (runtime/studio.ts): under the scenes' own media; their backdrops step aside once it draws */
.fm-studio{position:absolute;inset:0}
.fm-studio canvas{position:absolute;inset:0;width:100%;height:100%;display:block;opacity:0;transition:opacity 1s var(--ease)}
.studio-on .fm-studio canvas{opacity:1}
.studio-on .fm-shot:not(:has(img,video,iframe)){visibility:hidden}
.reel .ch-beat{opacity:1;translate:none;filter:none;transition:none;visibility:hidden;pointer-events:none}
.reel .ch-beat.on{visibility:visible}
.reel .ch-beat.live{pointer-events:auto}
.reel .ch-beat>*{will-change:opacity,transform,filter}
.reel .fm-line i{transform:scaleX(0)}
.reel .fm-cue{opacity:1}
.fm-shots{position:absolute;inset:0;z-index:0;background:var(--bg)}
.fm-shot{will-change:opacity,transform;pointer-events:none}
.fm-shot.on{pointer-events:auto}
.fm-s0{transform:scale(calc(1.03 + var(--hp,0)*.3))}
.fm-s1{opacity:clamp(0,calc((var(--hp,0) - .27)*12),1);transform:scale(calc(1.16 - var(--hp,0)*.16))}
.fm-s2{opacity:clamp(0,calc((var(--hp,0) - .6)*12),1);transform:scale(calc(.94 + var(--hp,0)*.1))}
/* Once the clips scrub (runtime/reel.ts) the film is one unbroken shot: every shot shares one slow push, so a clip's last frame and the next clip's first meet at the same size */
.hero-film.scrub .fm-shot{transform:scale(calc(1.01 + var(--hp,0)*.05))}
.fm-wash{position:absolute;inset:0;z-index:1;pointer-events:none;background:linear-gradient(90deg,color-mix(in srgb,var(--bg) 90%,transparent),color-mix(in srgb,var(--bg) 62%,transparent) 40%,transparent 70%),linear-gradient(to top,color-mix(in srgb,var(--bg) 72%,transparent),transparent 30%),linear-gradient(to bottom,color-mix(in srgb,var(--bg) 60%,transparent),transparent 24%)}
.fm-wash::after{content:"";position:absolute;inset:0;background:radial-gradient(62% 58% at 50% 30%,color-mix(in srgb,var(--bg) 80%,transparent),transparent 78%),linear-gradient(to top,color-mix(in srgb,var(--bg) 70%,transparent),transparent 40%);opacity:clamp(0,min(calc((var(--hp,0) - .28)*12),calc((.7 - var(--hp,0))*12)),1)}
.hero-film[data-own] .fm-title{text-shadow:0 2px 30px color-mix(in srgb,var(--bg) 70%,transparent)}
.hero-film[data-own] .fm-sub,.hero-film[data-own] .fm-price,.hero-film[data-own] .fm-eyebrow,.hero-film[data-own] .fm-stats span{text-shadow:0 1px 3px color-mix(in srgb,var(--bg) 75%,transparent),0 0 22px color-mix(in srgb,var(--bg) 90%,transparent)}
.fm-beats{align-items:start;padding-top:clamp(108px,20svh,210px);padding-bottom:clamp(70px,12svh,130px)}
.fm-b0,.fm-b2{max-width:min(46%,700px)}
.fm-b2{align-self:center}
.fm-b1{justify-self:center;text-align:center;max-width:min(1000px,100%);height:100%;display:flex;flex-direction:column;align-items:center}
.ch-beat .fm-title{font-size:clamp(52px,8.4vw,150px);max-width:calc(12ch + 12 * var(--d-track));margin:0}
.ch-beat.fm-b1 .fm-title{font-size:clamp(44px,6.4vw,112px);max-width:calc(16ch + 16 * var(--d-track))}
.ch-beat.fm-b2 .fm-title{font-size:clamp(46px,6.8vw,120px)}
.fm-eyebrow{font:500 12px/1.2 var(--f-body),sans-serif;letter-spacing:.2em;text-transform:uppercase;margin:0 0 22px;color:var(--acc-ink)}
.fm-sub{max-width:34ch;text-wrap:balance;font-size:clamp(16px,1.35vw,20px);line-height:1.45;color:color-mix(in srgb,var(--ink) 90%,transparent);margin:22px 0 0;text-shadow:0 1px 14px color-mix(in srgb,var(--bg) 60%,transparent)}
.fm-title,.fm-stats{text-shadow:0 2px 26px color-mix(in srgb,var(--bg) 32%,transparent)}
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
.st-item .num{font:400 12px/1 var(--f-mono),monospace;color:var(--muted)}
.st-item h3{font-size:clamp(30px,3.6vw,56px);margin:16px 0 14px}
.st-item p{margin:0;color:var(--muted);font-size:clamp(16px,1.3vw,19px);max-width:40ch}
@media (max-width:820px){.st-grid{grid-template-columns:1fr;gap:0}.st-media{top:68px;height:38svh;z-index:2}.st-head{margin-top:28px}.st-item{min-height:52svh}}

/* ===== Layouts (engine/layouts.ts): one film, framed its own way ===== */
/* The frame: framed media sits in the box (measured by runtime/reel.ts into --bx/--by/--bw/--bh)
   and grows from it to cover the screen as the frame opens (--open 0..1, from the runtime). */
.fm-box{position:absolute;inset:0;visibility:hidden;pointer-events:none}
.hero-film[data-frames*=F] .fm-box{top:var(--ft);right:var(--fr);bottom:var(--fb);left:var(--fl)}
.hero-film[data-frames*=F] .fm-shots{--c:calc(1 - var(--open,0));clip-path:inset(calc(var(--ft)*var(--c)) calc(var(--fr)*var(--c)) calc(var(--fb)*var(--c)) calc(var(--fl)*var(--c)) round calc(var(--frt,var(--frad))*var(--c)) calc(var(--frt,var(--frad))*var(--c)) calc(var(--frb,var(--frad))*var(--c)) calc(var(--frb,var(--frad))*var(--c)))}
.hero-film[data-frames*=F] .fm-shot>img,.hero-film[data-frames*=F] .fm-shot>video,.hero-film[data-frames*=F] .fm-reel{inset:auto;max-width:none;max-height:none;left:var(--bx,0px);top:var(--by,0px);width:var(--bw,100%);height:var(--bh,100%);scale:var(--ms,calc(1 + (var(--fs,1) - 1)*var(--open,0)));translate:calc(var(--fdx,0px)*var(--open,0) + var(--mx,0px)) calc(var(--fdy,0px)*var(--open,0))}
/* The shots' slow push-in scales about the frame's centre, so a framed shot stays centred in it. */
.hero-film[data-frames*=F] .fm-shot{transform-origin:calc(var(--bx,0px) + var(--bw,100%)/2 + var(--fdx,0px)*var(--open,0)) calc(var(--by,0px) + var(--bh,100%)/2 + var(--fdy,0px)*var(--open,0))}
.hero-film[data-frames*=F] .pin-hero{background:color-mix(in srgb,var(--bg) 91%,var(--ink))}
.hero-film[data-frames*=F] .fm-wash{opacity:var(--open,0)}
.hero-film[data-frames*=F] .fm-beats{width:auto;margin:0;inset:0 var(--gut)}
.hero-film[data-frames*=F] .fm-b0,.hero-film[data-frames*=F] .fm-b2{max-width:none}

/* Showcase: words in a column, the product in a big panel that opens to the whole screen */
[data-layout=showcase] .hero-film{--ft:max(96px,13svh);--fr:var(--gut);--fb:max(20px,4svh);--fl:max(41vw,calc(var(--gut) + 440px));--frad:calc(var(--r)*1.4 + 12px)}
[data-layout=showcase] .fm-b0,[data-layout=showcase] .fm-b2{align-self:center;justify-self:start;width:calc(var(--fl) - var(--gut) - clamp(28px,4vw,64px))}
[data-layout=showcase] .ch-beat.fm-b0 .fm-title,[data-layout=showcase] .ch-beat.fm-b2 .fm-title{font-size:clamp(40px,4.7vw,86px);max-width:calc(11ch + 11 * var(--d-track))}
[data-layout=showcase] .fm-count{bottom:var(--fb);flex-direction:column;gap:12px}
[data-layout=showcase] .fm-count li{display:flex;gap:6px;opacity:.38;transition:opacity .4s}
[data-layout=showcase] .fm-count li.on{opacity:1;animation:none}
[data-layout=showcase] .fm-count span{margin-left:14px}
[data-layout=showcase] .fm-line{left:var(--gut);right:auto;bottom:calc(var(--fb) + 92px);width:clamp(100px,11vw,160px);opacity:calc(1 - var(--open,0))}
[data-layout=showcase] .fm-cue{display:none}

/* Horizon: the film rises under a curved edge below the headline, then fills the screen */
[data-layout=horizon] .hero-film{--ft:max(50svh,330px);--fr:0px;--fb:0px;--fl:0px;--hh:calc(100svh - var(--ft))}
/* The ellipse's size comes from the runtime (reel.ts shapeAt), which scales the footage with it */
[data-layout=horizon] .hero-film{--shape:ellipse}
[data-layout=horizon] .hero-film[data-frames] .fm-shots{clip-path:ellipse(var(--srx,84vw) var(--sry,calc(var(--hh)*1.24)) at 50% var(--sy,calc(100svh + var(--hh)*.24)))}
.hz-arc{position:absolute;z-index:1;left:50%;top:var(--ft);width:168vw;height:calc(var(--hh)*2.48);translate:-50% 0;border-radius:50%;border-top:1px solid color-mix(in srgb,var(--ink) 30%,transparent);box-shadow:0 -24px 70px -30px color-mix(in srgb,var(--accent) 55%,transparent);opacity:calc(1 - var(--open,0)*4);pointer-events:none}
[data-layout=horizon] .fm-b0{align-self:start;width:100%;display:grid;grid-template-columns:minmax(0,1.5fr) minmax(0,1fr);column-gap:clamp(24px,5vw,90px);align-items:end}
[data-layout=horizon] .fm-b0>*{grid-column:1}
[data-layout=horizon] .fm-b0>.fm-more{grid-column:2;grid-row:2;justify-self:end;text-align:right}
[data-layout=horizon] .fm-b0 .fm-sub{margin-left:auto}
[data-layout=horizon] .ch-beat.fm-b0 .fm-title{font-size:clamp(46px,6.4vw,116px);max-width:calc(13ch + 13 * var(--d-track))}
[data-layout=horizon] .fm-b2{align-self:end}
[data-layout=horizon] .fm-cue{bottom:auto;top:calc(var(--ft) - 70px);opacity:calc(1 - var(--open,0)*4)}

/* Widescreen: bars, subtitles and a slate */
[data-layout=cinema] .hero-film{--bar:clamp(46px,11svh,104px)}
.cn-bar{position:absolute;left:0;right:0;z-index:3;height:var(--bar);background:#060606;color:rgba(255,255,255,.62);display:flex;align-items:center;justify-content:space-between;gap:24px;padding:0 var(--gut);font:500 11px/1 var(--f-mono),monospace;letter-spacing:.18em;text-transform:uppercase;pointer-events:none}
.cn-top{top:0}
.cn-bot{bottom:0}
.cn-tag{position:absolute;left:50%;translate:-50% 0;max-width:40vw;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
@keyframes cn-rec{50%{opacity:.2}}
[data-layout=cinema] .fm-shots{top:var(--bar);bottom:var(--bar)}
[data-layout=cinema] .fm-wash{background:linear-gradient(to top,color-mix(in srgb,var(--bg) 82%,transparent),transparent 46%)}
[data-layout=cinema] .fm-wash::after{background:radial-gradient(60% 50% at 50% 50%,color-mix(in srgb,var(--bg) 70%,transparent),transparent 80%)}
[data-layout=cinema] .hero-film[data-own] .fm-wash{background:linear-gradient(to top,color-mix(in srgb,var(--bg) 94%,transparent),color-mix(in srgb,var(--bg) 78%,transparent) 34%,color-mix(in srgb,var(--bg) 30%,transparent) 56%,transparent 72%)}
[data-layout=cinema] .fm-beats{padding-top:calc(var(--bar) + 30px);padding-bottom:calc(var(--bar) + clamp(22px,4svh,44px))}
[data-layout=cinema] .fm-b0,[data-layout=cinema] .fm-b2{align-self:end;justify-self:center;text-align:center;max-width:min(980px,100%)}
[data-layout=cinema] .fm-b2{align-self:end}
[data-layout=cinema] .fm-b1{justify-content:center}
[data-layout=cinema] .fm-b1 .fm-stats{margin:34px 0 0}
[data-layout=cinema] .ch-beat .fm-title,[data-layout=cinema] .ch-beat.fm-b2 .fm-title{font-size:clamp(38px,4.8vw,86px);max-width:calc(18ch + 18 * var(--d-track));margin-inline:auto}
[data-layout=cinema] .fm-sub{margin-inline:auto;max-width:46ch}
[data-layout=cinema] .fm-eyebrow{margin-bottom:16px}
[data-layout=cinema] .ch-beat .fm-actions{justify-content:center}
[data-layout=cinema] .fm-price{margin-top:16px}
[data-layout=cinema] .fm-count{z-index:4;bottom:calc(var(--bar)/2 - 6px);color:rgba(255,255,255,.85)}
[data-layout=cinema] .fm-count li.on,[data-layout=cinema] .fm-count b{color:#fff}
[data-layout=cinema] .fm-count li.on::before{content:"";display:block;width:7px;height:7px;border-radius:50%;background:#ff3b30;margin-right:10px;align-self:center;animation:cn-rec 1.6s steps(2) infinite}
[data-layout=cinema] .fm-line{z-index:4;bottom:calc(var(--bar)/2 - 1px);background:rgba(255,255,255,.22)}
[data-layout=cinema] .fm-line i{background:#fff}
[data-layout=cinema] .fm-cue{display:none}
[data-layout=cinema] .nav{inset:0 0 auto}
[data-layout=cinema] .nav-pill{width:100%;border-radius:0;border:0;background:#060606;backdrop-filter:none;-webkit-backdrop-filter:none;padding:14px var(--gut);color:#fff;box-shadow:none}
[data-layout=cinema] .nav.scrolled .nav-pill{background:#060606}
[data-layout=cinema] .nav-links{color:rgba(255,255,255,.66);text-transform:uppercase;font-size:12px;letter-spacing:.16em}
[data-layout=cinema] .nav .mark{background:#fff;color:#060606}

/* Portal: the film in a round window between the words, opening to the whole screen */
[data-layout=portal] .hero-film{--R:min(21vw,26svh);--cy:56svh}
[data-layout=portal] .hero-film .fm-box{top:calc(var(--cy) - var(--R));left:calc(50% - var(--R));width:calc(var(--R)*2);height:calc(var(--R)*2);right:auto;bottom:auto}
/* The circle's size and place come from the runtime (reel.ts shapeAt), which scales the footage with it */
[data-layout=portal] .hero-film{--shape:circle}
[data-layout=portal] .hero-film[data-frames] .fm-shots{clip-path:circle(var(--sr,var(--R)) at var(--sx,50%) var(--sy,var(--cy)))}
.pt-edge{position:absolute;z-index:1;left:50%;top:var(--cy);width:calc(var(--R)*2);height:calc(var(--R)*2);translate:-50% -50%;border-radius:50%;box-shadow:inset 0 0 0 1px color-mix(in srgb,var(--ink) 22%,transparent),0 40px 90px -40px color-mix(in srgb,var(--bg) 40%,#000);opacity:calc(1 - var(--open,0)*3);pointer-events:none}
.pt-ring{position:absolute;z-index:2;left:50%;top:var(--cy);width:calc(var(--R)*2 + 74px);height:calc(var(--R)*2 + 74px);translate:-50% -50%;rotate:calc(var(--hp,0)*300deg);opacity:calc(1 - var(--open,0)*3);pointer-events:none;overflow:visible}
.pt-ring text{font:500 7.4px/1 var(--f-mono),monospace;letter-spacing:.2em;text-transform:uppercase;fill:var(--ink);opacity:.7}
.js .pt-ring{animation:pt-spin 60s linear infinite}
@keyframes pt-spin{to{transform:rotate(360deg)}}
[data-layout=portal] .fm-b0,[data-layout=portal] .fm-b2{align-self:stretch;width:100%;display:grid;grid-template-columns:minmax(0,1fr) calc(var(--R)*2 + clamp(110px,10vw,170px)) minmax(0,1fr);align-content:center;margin:calc(-1*clamp(108px,20svh,210px)) 0 calc(-1*clamp(70px,12svh,130px));padding-top:calc((var(--cy) - 50svh)*2)}
[data-layout=portal] .fm-b0>*,[data-layout=portal] .fm-b2>*{grid-column:3}
[data-layout=portal] .fm-b0>.fm-eyebrow{grid-column:1;grid-row:1}
[data-layout=portal] .fm-b0>.fm-title{grid-column:1;grid-row:2}
[data-layout=portal] .fm-b0>.fm-more{grid-row:1/3;align-self:center}
[data-layout=portal] .fm-b2>.fm-title{grid-column:1;grid-row:1/4;align-self:center}
[data-layout=portal] .fm-b2>.fm-sub{grid-row:1;margin-top:0}
[data-layout=portal] .fm-b2>.fm-price{grid-row:2}
[data-layout=portal] .fm-b2>.fm-actions{grid-row:3}
[data-layout=portal] .ch-beat.fm-b0 .fm-title,[data-layout=portal] .ch-beat.fm-b2 .fm-title{font-size:clamp(34px,3.9vw,70px);max-width:calc(11ch + 11 * var(--d-track));justify-self:end;text-align:right}
[data-layout=portal] .fm-b0>.fm-eyebrow{justify-self:end}
[data-layout=portal] .fm-b0 .fm-sub,[data-layout=portal] .fm-b2>.fm-sub{margin-top:0}
[data-layout=portal] .fm-count{left:50%;translate:-50% 0}
[data-layout=portal] .fm-count span{display:none}
[data-layout=portal] .fm-line,[data-layout=portal] .fm-cue{display:none}
[data-layout=portal] .nav-pill{width:auto;gap:30px}

/* Arch poster: a tall arch in the middle, a giant word across it, words in the corners */
[data-layout=arch] .hero-film{--aw:min(32vw,46svh);--ft:max(96px,12svh);--fb:max(18px,3.5svh);--fl:calc(50% - var(--aw)/2);--fr:calc(50% - var(--aw)/2);--frt:calc(var(--aw)/2);--frb:calc(var(--r) + 6px);--frad:var(--frb)}
.ar-word{position:absolute;left:0;right:0;top:46%;translate:0 -50%;margin:0;text-align:center;white-space:nowrap;font:var(--d-weight) clamp(88px,17vw,290px)/.8 var(--f-display),sans-serif;letter-spacing:-.04em;text-transform:uppercase;color:transparent;-webkit-text-stroke:1.5px color-mix(in srgb,var(--ink) 80%,transparent);pointer-events:none}
[data-layout=arch] .fm-b0,[data-layout=arch] .fm-b2{align-self:end;width:100%;display:grid;grid-template-columns:minmax(0,1fr) var(--aw) minmax(0,1fr);column-gap:clamp(20px,3vw,48px);align-items:end}
[data-layout=arch] .fm-b0>*,[data-layout=arch] .fm-b2>*{grid-column:3}
[data-layout=arch] .fm-b0>.fm-eyebrow{grid-column:1;grid-row:1}
[data-layout=arch] .fm-b0>.fm-title,[data-layout=arch] .fm-b2>.fm-title{grid-column:1;grid-row:2/5}
[data-layout=arch] .fm-b0>.fm-more{grid-row:2}
[data-layout=arch] .fm-b2>.fm-sub{grid-row:2;margin:0}
[data-layout=arch] .fm-b2>.fm-price{grid-row:3}
[data-layout=arch] .fm-b2>.fm-actions{grid-row:4;flex-wrap:wrap}
[data-layout=arch] .ch-beat.fm-b0 .fm-title,[data-layout=arch] .ch-beat.fm-b2 .fm-title{font-size:clamp(34px,3.7vw,66px);max-width:calc(10ch + 10 * var(--d-track));align-self:end}
[data-layout=arch] .fm-sub{margin:0}
[data-layout=arch] .fm-count{top:max(104px,13svh);bottom:auto;left:auto;right:var(--gut)}
[data-layout=arch] .fm-line{top:calc(max(104px,13svh) + 26px);bottom:auto}
[data-layout=arch] .fm-cue{display:none}
[data-layout=arch] .nav-pill{background:transparent;border-color:transparent;backdrop-filter:none;-webkit-backdrop-filter:none}
[data-layout=arch] .nav.scrolled .nav-pill{background:color-mix(in srgb,var(--bg) 82%,transparent);border-color:var(--line)}
[data-layout=arch] .nav-links{text-transform:uppercase;letter-spacing:.14em;font-size:12px}

/* Editorial: a magazine spread, masthead, a tall picture beside the column, captions and rules */
[data-layout=editorial] .hero-film{--ft:calc(max(84px,10svh) + min(11vw,20svh) + 26px);--fl:var(--gut);--fb:max(18px,4svh);--fw:min(calc(48vw - var(--gut)),calc((100svh - var(--ft) - var(--fb)) * .8),600px);--fr:calc(100% - var(--gut) - var(--fw));--frad:2px}
.ed-mast{position:absolute;z-index:2;left:var(--gut);right:var(--gut);top:max(84px,10svh);margin:0;padding-bottom:14px;border-bottom:1px solid var(--ink);font:var(--d-weight) min(11vw,20svh,calc(170vw / var(--n,8)))/.86 var(--f-display),serif;letter-spacing:-.035em;text-transform:var(--d-case);white-space:nowrap;overflow:hidden;opacity:calc(1 - var(--open,0)*2.5);translate:0 calc(var(--open,0)*-30px);pointer-events:none}
.ed-fig{position:absolute;z-index:2;right:var(--gut);bottom:var(--fb);margin:0;font:400 12px/1.4 var(--f-mono),monospace;letter-spacing:.06em;color:var(--muted);opacity:calc(1 - var(--open,0)*3)}
.ed-fig b{color:var(--ink);font-weight:500;margin-right:8px}
[data-layout=editorial] .fm-b0,[data-layout=editorial] .fm-b2{align-self:start;justify-self:end;width:min(calc(100% - var(--fw) - clamp(28px,4vw,72px)),720px);margin-top:calc(var(--ft) + 40px - clamp(108px,20svh,210px));border-top:1px solid var(--line);padding-top:22px}
[data-layout=editorial] .ch-beat.fm-b0 .fm-title,[data-layout=editorial] .ch-beat.fm-b2 .fm-title{font-size:clamp(38px,4.4vw,80px);max-width:calc(13ch + 13 * var(--d-track))}
[data-layout=editorial] .fm-eyebrow{font-family:var(--f-accent),serif;font-style:italic;text-transform:none;letter-spacing:0;font-size:18px;color:var(--ink)}
[data-layout=editorial] .fm-count{left:auto;right:var(--gut);top:calc(var(--ft) + 14px);bottom:auto}
[data-layout=editorial] .fm-count span{display:none}
[data-layout=editorial] .fm-line,[data-layout=editorial] .fm-cue{display:none}
[data-layout=editorial] .nav-pill{border-radius:0;border:0;border-bottom:1px solid transparent;background:transparent;backdrop-filter:none;-webkit-backdrop-filter:none;padding-inline:0}
[data-layout=editorial] .nav.scrolled .nav-pill{background:var(--bg);border-bottom-color:var(--ink);padding-inline:14px}
[data-layout=editorial] .nav .mark{display:none}
[data-layout=editorial] .brand{font-family:var(--f-display),serif;font-size:20px}
[data-layout=editorial] .sec{border-top:1px solid var(--line)}
[data-layout=editorial] .sec+.sec{padding-top:clamp(90px,13vw,180px)}
[data-layout=editorial] .kicker{font-family:var(--f-accent),serif;font-style:italic;text-transform:none;letter-spacing:0;font-size:17px;color:var(--ink)}

/* Product window: the film in an app window rising from the bottom */
[data-layout=console] .hero-film{--ft:max(48svh,330px);--fl:max(8vw,var(--gut));--fr:max(8vw,var(--gut));--fb:0px;--frt:16px;--frb:0px}
.cs-chrome{position:absolute;z-index:2;top:var(--ft);left:var(--fl);right:var(--fr);height:40px;display:flex;align-items:center;gap:18px;padding:0 16px;border-radius:16px 16px 0 0;background:color-mix(in srgb,var(--bg) 70%,transparent);backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px);border:1px solid var(--line);border-bottom:0;font:500 12px/1 var(--f-mono),monospace;color:var(--muted);opacity:calc(1 - var(--open,0)*3);translate:0 calc(var(--open,0)*-40px);pointer-events:none}
.cs-dots{display:flex;gap:7px}
.cs-dots i{width:10px;height:10px;border-radius:50%;background:color-mix(in srgb,var(--ink) 22%,transparent)}
.cs-url{flex:1;text-align:center}
.cs-url b{color:var(--ink);font-weight:500}
.cs-live{display:flex;align-items:center;gap:7px}
.cs-live i{width:7px;height:7px;border-radius:50%;background:var(--accent);box-shadow:0 0 0 4px color-mix(in srgb,var(--accent) 25%,transparent)}
[data-layout=console] .fm-beats{padding-top:clamp(100px,14svh,150px)}
[data-layout=console] .fm-b0{align-self:start;justify-self:center;text-align:center;max-width:min(900px,100%)}
[data-layout=console] .ch-beat.fm-b0 .fm-title{font-size:clamp(38px,4.6vw,80px);max-width:calc(17ch + 17 * var(--d-track));margin-inline:auto}
[data-layout=console] .fm-b0 .fm-sub{margin-inline:auto;margin-top:16px}
[data-layout=console] .fm-eyebrow{display:inline-flex;align-items:center;gap:8px;padding:7px 12px;border:1px solid var(--line);border-radius:999px;margin-bottom:18px}
[data-layout=console] .fm-stats>div{padding:18px 22px;border:1px solid color-mix(in srgb,var(--ink) 18%,transparent);border-radius:14px;background:color-mix(in srgb,var(--bg) 55%,transparent);backdrop-filter:blur(12px);-webkit-backdrop-filter:blur(12px);min-width:160px}
[data-layout=console] .ch-stats b{font-size:clamp(40px,4.6vw,76px)}
[data-layout=console] .fm-cue{display:none}
[data-layout=console] .nav-pill{border-radius:14px}
[data-layout=console] .sec:not(.quote){background-image:linear-gradient(var(--line) 1px,transparent 1px),linear-gradient(90deg,var(--line) 1px,transparent 1px);background-size:72px 72px;background-position:-1px -1px;-webkit-mask:linear-gradient(transparent,#000 14%,#000 86%,transparent);mask:linear-gradient(transparent,#000 14%,#000 86%,transparent)}
[data-layout=console] .card .num{color:var(--muted)}

/* Section skins: each layout dresses the sections after the film its own way */
[data-layout=showcase] .nav-pill{border-radius:0;border:0;border-bottom:1px solid var(--line);background:transparent;backdrop-filter:none;-webkit-backdrop-filter:none;padding-inline:0}
[data-layout=showcase] .nav.scrolled .nav-pill{background:color-mix(in srgb,var(--bg) 88%,transparent);backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px);padding-inline:14px}
[data-layout=showcase] .statement{font-size:clamp(34px,5.4vw,84px);max-width:16ch}
[data-layout=horizon] .nav-pill{background:transparent;border-color:transparent;backdrop-filter:none;-webkit-backdrop-filter:none}
[data-layout=horizon] .nav.scrolled .nav-pill{background:color-mix(in srgb,var(--bg) 80%,transparent);border-color:var(--line);backdrop-filter:blur(18px);-webkit-backdrop-filter:blur(18px)}
[data-layout=horizon] .cta-card{border-radius:50% 50% calc(var(--r)*1.4) calc(var(--r)*1.4)/18% 18% calc(var(--r)*1.4) calc(var(--r)*1.4)}
[data-layout=portal] #intro .wrap{text-align:center}
[data-layout=portal] #intro .statement{margin-inline:auto}
[data-layout=portal] #intro .kicker{justify-content:center}
[data-layout=portal] #intro .statement-body{grid-template-columns:1fr;justify-items:center}
[data-layout=portal] #intro .statement-body .lead{grid-column:1;text-align:center}
[data-layout=portal] .cta-card{border-radius:min(30vw,360px)}
[data-layout=arch] .cta-card{border-radius:min(42vw,560px) min(42vw,560px) calc(var(--r)*1.4) calc(var(--r)*1.4)}
[data-layout=arch] .quote blockquote{font:var(--d-weight) clamp(34px,5.4vw,84px)/.95 var(--f-display),sans-serif;font-style:normal;text-transform:uppercase}
[data-layout=cinema] .marquee{background:#060606;border:0;padding:26px 0}
[data-layout=cinema] .marquee span{color:rgba(255,255,255,.82)}
[data-layout=cinema] .quote blockquote{max-width:26ch}
[data-layout=cinema] .cta-card{border-radius:0}
[data-layout=editorial] .cta-card{border-radius:2px}

@media (max-width:820px){
  .hero-film[data-frames*=F] .fm-b0,.hero-film[data-frames*=F] .fm-b2{display:block;width:auto;margin-top:0;border-top:0;padding-top:0;justify-self:center;align-self:start;text-align:center}
  [data-layout=console] .fm-stats>div{min-width:0;padding:12px 10px;flex:1 1 0}
  [data-layout=console] .ch-stats b{font-size:clamp(30px,9vw,44px)}
  .hero-film[data-frames*=F] .ch-beat .fm-title{font-size:clamp(36px,10.5vw,56px);max-width:calc(14ch + 14 * var(--d-track));margin-inline:auto;text-align:center}
  .hero-film[data-frames*=F] .ch-beat .fm-sub{margin:16px auto 0}
  .hero-film[data-frames*=F] .fm-wash{opacity:calc(.35 + var(--open,0)*.65)}
  .hero-film[data-frames*=F] .fm-count{left:var(--gut);right:auto;top:auto;bottom:clamp(22px,4svh,40px);translate:none;flex-direction:row}
  .hero-film[data-frames*=F] .fm-count li{display:none}
  .hero-film[data-frames*=F] .fm-count li.on{display:flex}
  [data-layout=showcase] .hero-film,[data-layout=editorial] .hero-film{--ft:54svh;--fl:var(--gut);--fr:var(--gut);--fb:max(70px,9svh);--frt:var(--frad)}
  [data-layout=console] .hero-film{--ft:56svh;--fl:var(--gut);--fr:var(--gut)}
  [data-layout=arch] .hero-film{--aw:min(66vw,40svh);--ft:52svh;--fb:max(70px,9svh)}
  [data-layout=portal] .hero-film{--R:min(34vw,19svh);--cy:72svh}
  [data-layout=horizon] .hero-film{--ft:58svh}
  [data-layout=portal] .fm-beats,[data-layout=console] .fm-beats{padding-top:clamp(96px,13svh,130px);padding-bottom:84px}
  [data-layout=portal] .fm-b0,[data-layout=portal] .fm-b2{align-self:start;margin:0;padding-top:0}
  .hz-arc{width:220vw}
  .cn-tag{display:none}
  .ar-word{top:62%;font-size:24vw}
  .ed-mast,.ed-fig,.cs-live{display:none}
  .cs-chrome{height:32px}
  .pt-ring{width:calc(var(--R)*2 + 50px);height:calc(var(--R)*2 + 50px)}
  .pt-ring text{font-size:9px}
  [data-layout=showcase] .fm-line,[data-layout=arch] .fm-line{display:none}
  [data-layout=cinema] .hero-film{--bar:clamp(40px,7svh,64px)}
  [data-layout=cinema] .ch-beat .fm-title,[data-layout=cinema] .ch-beat.fm-b2 .fm-title{font-size:clamp(34px,9.6vw,52px)}
  [data-layout=cinema] .fm-b0,[data-layout=cinema] .fm-b2{align-self:end}
  [data-layout=cinema] .fm-count span{display:none}
  [data-layout=horizon] .fm-b0{display:block;text-align:center;justify-self:center}
  [data-layout=horizon] .fm-b0>.fm-more{text-align:center}
  [data-layout=horizon] .fm-b0 .fm-sub{margin-inline:auto}
  [data-layout=horizon] .ch-beat.fm-b0 .fm-title{font-size:clamp(40px,11vw,60px)}
}
@media (prefers-reduced-motion:reduce){.js .pt-ring{animation:none}[data-layout=cinema] .fm-count li.on::before{animation:none}}

/* Sections that follow one another share the gap between them */
.sec+.sec{padding-top:0}

@media (hover:hover) and (pointer:fine){
.row:hover h3{translate:12px 0;color:var(--acc-ink)}
.row:hover .row-arr{background:var(--accent);color:var(--on-accent);border-color:transparent;rotate:-45deg}
.row:hover .row-peek{opacity:1;scale:1}
}
@media (prefers-reduced-motion:reduce){.lv-cue i{animation:none}}
`;
