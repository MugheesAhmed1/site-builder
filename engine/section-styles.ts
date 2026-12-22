// Styles for the sections added with the second set of layouts (engine/sections.ts: stack, panels,
// menu, timeline, band) and for the phone menu and the marked nav link (runtime/nav.ts). Values
// that move with the scroll come from the runtime: --p (the timeline's line), --page (how far down
// the page the visitor is).

export const SECTION_MORE_CSS = String.raw`
/* Phone menu: a button in the nav opens a sheet with the links, the call to action and contacts */
.nav-pill{position:relative}
.nav-menu{display:none;align-items:center;gap:10px;height:40px;padding:0 16px;border-radius:999px;border:1px solid var(--line-strong);font-size:14px;font-weight:500;background:color-mix(in srgb,var(--bg) 40%,transparent)}
.nav-menu i{position:relative;width:16px;height:9px}
.nav-menu i::before,.nav-menu i::after{content:"";position:absolute;left:0;right:0;height:1.5px;border-radius:2px;background:currentColor;transition:translate .45s var(--ease),rotate .45s var(--ease)}
.nav-menu i::before{top:0}
.nav-menu i::after{bottom:0}
.menu-open .nav-menu i::before{translate:0 3.75px;rotate:45deg}
.menu-open .nav-menu i::after{translate:0 -3.75px;rotate:-45deg}
.nav-sheet{position:fixed;inset:0;z-index:49;display:flex;flex-direction:column;justify-content:flex-end;gap:6px;padding:110px var(--gut) max(36px,env(safe-area-inset-bottom));background:var(--bg);color:var(--ink);clip-path:inset(0 0 100% 0);visibility:hidden;transition:clip-path .7s var(--ease),visibility 0s linear .7s}
.nav-sheet nav{display:flex;flex-direction:column;gap:4px}
.ns-link{display:flex;align-items:baseline;gap:14px;padding:6px 0;border-bottom:1px solid var(--line);font:var(--d-weight) clamp(38px,11vw,62px)/1.06 var(--f-display),sans-serif;letter-spacing:var(--d-track);text-transform:var(--d-case);opacity:0;translate:0 26px;transition:opacity .4s,translate .6s var(--ease)}
.ns-link b{font:500 12px/1 var(--f-mono),monospace;color:var(--muted);letter-spacing:.1em}
.ns-link.on{color:var(--acc-ink)}
.nav-sheet>.btn{align-self:flex-start;margin-top:26px;opacity:0;translate:0 26px;transition:opacity .4s,translate .6s var(--ease)}
.ns-foot{margin:22px 0 0;font-size:14px;color:var(--muted)}
.menu-open,.menu-open body{overflow:hidden}
.menu-open .nav-sheet{clip-path:inset(0);visibility:visible;transition:clip-path .7s var(--ease)}
.menu-open .ns-link,.menu-open .nav-sheet>.btn{opacity:1;translate:none;transition-delay:calc(.18s + var(--i,0)*.06s)}
.menu-open .nav.hide .nav-pill{transform:none}
.nav-links a.on{color:var(--ink);background-size:100% 1px}
@media (max-width:820px){.nav-menu{display:inline-flex;margin-left:auto}.nav-pill>.btn{display:none}}
@media (min-width:821px){.nav-sheet{display:none}}

/* Stacking cards: each service sticks a little below the one before, so they pile up */
.stk{display:grid}
.stk-card{position:sticky;top:calc(96px + var(--i,0)*24px);display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.15fr);min-height:min(64svh,560px);margin-bottom:clamp(40px,8svh,100px);border-radius:calc(var(--r)*1.4 + 6px);background:var(--surface);border:1px solid var(--line);overflow:hidden;isolation:isolate;box-shadow:0 -28px 60px -40px rgba(0,0,0,.55)}
.stk-card:last-child{margin-bottom:0}
.stk-card::before{content:"";position:absolute;inset:0;z-index:-1;opacity:0;transition:opacity .4s;background:radial-gradient(520px circle at var(--mx,50%) var(--my,50%),color-mix(in srgb,var(--accent) 16%,transparent),transparent 60%)}
.stk-txt{padding:clamp(28px,4vw,60px);display:flex;flex-direction:column;justify-content:space-between;gap:30px}
.stk-txt .num{font:500 12px/1 var(--f-mono),monospace;letter-spacing:.14em;color:var(--muted)}
.stk-txt h3{font-size:clamp(32px,4.2vw,68px);margin:0 0 16px}
.stk-txt p{margin:0;color:var(--muted);font-size:clamp(16px,1.3vw,19px);max-width:36ch}
.stk-pic{position:relative;margin:12px;border-radius:calc(var(--r)*1.2 + 2px);overflow:hidden;min-height:240px}
.pic{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
@media (hover:hover) and (pointer:fine){.stk-card:hover::before{opacity:1}}
@media (max-width:820px){.stk-card{grid-template-columns:1fr;top:calc(76px + var(--i,0)*14px);min-height:0}.stk-pic{order:-1;min-height:190px}}

/* Opening panels: the one in play opens wide and tells its story */
.pnl{display:flex;gap:12px;height:clamp(420px,70svh,640px)}
.pnl-i{position:relative;flex:1 1 0;min-width:0;border-radius:calc(var(--r)*1.2 + 4px);overflow:hidden;background:var(--surface);border:1px solid var(--line);padding:clamp(20px,2.4vw,32px);display:flex;flex-direction:column;justify-content:space-between;cursor:pointer;isolation:isolate;transition:flex-grow .8s var(--ease),border-color .4s}
.pnl-i:focus-visible{outline-offset:4px}
.pnl-pic{position:absolute;inset:0;z-index:-2;transition:scale 1.4s var(--ease)}
.pnl-veil{position:absolute;inset:0;z-index:-1;background:linear-gradient(to top,color-mix(in srgb,var(--surface) 96%,transparent),color-mix(in srgb,var(--surface) 55%,transparent) 50%,color-mix(in srgb,var(--surface) 10%,transparent))}
.pnl-i .num{font:500 12px/1 var(--f-mono),monospace;color:var(--ink);letter-spacing:.12em}
.pnl-i h3{font-size:clamp(22px,2.2vw,34px);margin:0 0 12px}
.pnl-txt{min-width:0}
.pnl-i p{margin:0;color:var(--muted);width:min(34ch,30vw);opacity:0;translate:0 12px;transition:opacity .4s var(--ease),translate .6s var(--ease)}
.pnl-i.on{flex-grow:3.2;border-color:color-mix(in srgb,var(--accent) 50%,var(--line))}
.pnl-i.on .pnl-pic{scale:1.06}
.pnl-i.on p{opacity:1;translate:none;transition-delay:.2s}
@media (max-width:820px){.pnl{flex-direction:column;height:auto}.pnl-i{flex:none;min-height:250px;justify-content:flex-end;gap:60px}.pnl-i p{opacity:1;translate:none;width:auto}}

/* A list like a menu: each service on a line with a dotted leader to its number */
.mn-grid{display:grid;grid-template-columns:minmax(0,.9fr) minmax(0,1.3fr);gap:clamp(30px,6vw,100px);align-items:start}
.mn-head{position:sticky;top:max(110px,14svh)}
.mn-head .lead{margin-top:24px}
.mn{list-style:none;margin:0;padding:0}
.mn li{padding:clamp(22px,2.6vw,34px) 0;border-bottom:1px solid var(--line)}
.mn li:first-child{border-top:1px solid var(--line)}
.mn-row{display:flex;align-items:baseline;gap:16px}
.mn-row h3{font-size:clamp(24px,2.6vw,42px);margin:0;flex:0 1 auto;transition:color .35s,translate .5s var(--ease)}
.mn-dots{flex:1 1 30px;min-width:24px;border-bottom:2px dotted color-mix(in srgb,var(--ink) 32%,transparent);translate:0 -7px;transition:border-color .35s}
.mn-row .num{font:500 13px/1 var(--f-mono),monospace;color:var(--acc-ink);letter-spacing:.08em}
.mn li p{margin:10px 0 0;color:var(--muted);max-width:52ch}
@media (hover:hover) and (pointer:fine){.mn li:hover h3{color:var(--acc-ink);translate:8px 0}.mn li:hover .mn-dots{border-color:var(--accent)}}
@media (max-width:820px){.mn-grid{grid-template-columns:1fr}.mn-head{position:static}}

/* Timeline: the steps on a line that draws itself with the scroll */
.tl-grid{display:grid;grid-template-columns:minmax(0,.9fr) minmax(0,1.3fr);gap:clamp(30px,6vw,100px);align-items:start}
.tl-head{position:sticky;top:max(110px,14svh)}
.tl-body{position:relative;padding-left:72px}
.tl-line{position:absolute;left:23px;top:10px;bottom:10px;width:2px;background:var(--line)}
.tl-line i{position:absolute;inset:0;transform-origin:50% 0;transform:scaleY(var(--p,1));background:var(--accent)}
.tl{list-style:none;margin:0;padding:0;display:grid;gap:clamp(44px,8svh,90px)}
.tl li{position:relative}
.tl-dot{position:absolute;left:-72px;top:-6px;width:48px;height:48px;border-radius:50%;display:grid;place-items:center;background:var(--bg);border:2px solid var(--accent);font:500 12px/1 var(--f-mono),monospace;color:var(--ink)}
.tl h3{font-size:clamp(26px,2.8vw,44px);margin:0 0 10px}
.tl p{margin:0;color:var(--muted);max-width:46ch;font-size:clamp(16px,1.25vw,18px)}
@media (max-width:820px){.tl-grid{grid-template-columns:1fr}.tl-head{position:static}.tl-body{padding-left:60px}.tl-line{left:19px}.tl-dot{left:-60px;width:40px;height:40px}}

/* The numbers band: the accent colour from edge to edge, numbers huge */
.band{position:relative;overflow:hidden;background:var(--accent);color:var(--on-accent);padding:clamp(70px,10vw,130px) 0 clamp(26px,3vw,40px)}
.band+.sec{padding-top:clamp(90px,13vw,180px)}
.band .kicker,[data-layout] .band .kicker{color:var(--on-accent);opacity:.8;margin-bottom:clamp(28px,4vw,48px)}
.bd-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:clamp(20px,4vw,60px)}
.bd-grid b{display:block;font:var(--d-weight) clamp(64px,10vw,176px)/.85 var(--f-display),sans-serif;letter-spacing:-.05em}
.bd-grid span{display:block;margin-top:16px;font-size:clamp(14px,1.2vw,17px);max-width:22ch;opacity:.85}
.bd-tag{margin:clamp(44px,6vw,80px) 0 0;white-space:nowrap;font:var(--d-weight) clamp(44px,8vw,140px)/1 var(--f-display),sans-serif;letter-spacing:-.04em;text-transform:var(--d-case);opacity:.14;translate:calc(12vw - var(--page,0)*30vw) 0}
@media (max-width:720px){.bd-grid{grid-template-columns:1fr;gap:34px}}
`;
