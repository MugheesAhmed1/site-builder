import { actions, esc, isNum, k, media, modelAttrs, plain, rich, type Ctx } from "./kit";
import { LAYOUTS, isLayout, type LayoutId } from "./layouts";
import type { BackdropId, Media, Scene, SiteSpec } from "./types";

/** The layout a spec uses: its own when it has one, else the full-screen film. */
export function layoutOf(spec: SiteSpec): LayoutId {
  return isLayout(spec.layout) ? spec.layout : "film";
}

// The opening: the scroll film the build prompt describes (lib/prompt-film-writer.ts). It is pinned
// (data-pinned): the runtime sets --hp from 0 to 1 while it holds the screen, and runtime/reel.ts
// plays the film from it: clips drawn frame by frame, cross-fades, words, numbers, counter and line.
// The CSS (engine/layout-styles.ts) adds the camera push.

/** The page's opening. */
export function opening(c: Ctx): string {
  return filmOpening(c);
}

/** The scroll film's three scenes: the site's own, else made from the opening's words. */
export function scenesOf(s: SiteSpec): Scene[] {
  const own = s.scenes ?? [];
  const made: Scene[] = [
    { name: plain(s.nav.links[0] ?? "Arrive"), title: s.hero.title, sub: s.hero.sub },
    { name: plain(s.nav.links[1] ?? "Inside"), title: s.intro.title, sub: s.intro.body },
    { name: plain(s.nav.links[2] ?? "Yours"), title: s.cta.title, sub: s.cta.sub },
  ];
  // The first scene is the opening's own headline and sentence, so every editor of those edits it.
  return made.map((m, i) => (i ? { ...m, ...own[i] } : { ...m, name: own[0]?.name ?? m.name }));
}

/** The film's shot for each scene: the opening's own for the first; for the others their own, else
 * the scroll clip or a picture the person added, else the opening's own media, which then plays
 * through the whole film (one shot, not three copies). With nothing added, each scene gets its own
 * light backdrop in the page's colours, so the film still moves on. */
export function shotsOf(s: SiteSpec): (Media | undefined)[] {
  const own = [null, ...(s.media.scenes ?? []).slice(1)];
  const real = (m?: Media | null) => (m && m.kind !== "shader" ? m : undefined);
  const fall = [s.media.hero, real(s.media.film) ?? real(s.media.feature) ?? real(s.media.hero), real(s.media.gallery[0]) ?? real(s.media.feature) ?? real(s.media.hero)];
  return fall.map((m, i) => own[i] ?? m);
}

/** A different backdrop for each scene that has no media of its own. */
function sceneBackdrops(first: BackdropId, own?: BackdropId): BackdropId[] {
  const rest = ([own, "aurora", "liquid", "mesh", "silk", "topo", "rays"].filter(Boolean) as BackdropId[]).filter((b) => b !== first);
  return [first, rest[0], rest[1]];
}

/** The word the film shows through: the name, or its first word when the name is long. */
export const wordOf = (name: string) => {
  const n = plain(name).trim();
  const first = n.split(/\s+/)[0] ?? n;
  return n.length <= 10 || first.length < 3 ? n : first;
};

/** A site's own web address, for the product window's address bar. */
const domainOf = (name: string) => (plain(name).toLowerCase().replace(/&/g, "and").replace(/[^a-z0-9]+/g, "") || "studio") + ".com";

/** What a layout adds around the film: bars and a slate, an app window, a ring of words. */
function chrome(c: Ctx, layout: LayoutId, sc: Scene[]): string {
  const name = plain(c.s.brand.name);
  if (layout === "cinema")
    return `<div class="cn-bar cn-top" aria-hidden="true"></div><div class="cn-bar cn-bot" aria-hidden="true"><span class="cn-tag">${esc(plain(c.s.brand.tagline))}</span></div>`;
  if (layout === "console")
    return `<div class="cs-chrome" aria-hidden="true"><span class="cs-dots"><i></i><i></i><i></i></span><span class="cs-url">${esc(domainOf(name))}/<b>${esc(plain(sc[0].name).toLowerCase())}</b></span><span class="cs-live"><i></i>Live</span></div>`;
  if (layout === "portal") {
    const words = [name, plain(c.s.brand.tagline), ...sc.map((x) => plain(x.name))].join(" · ");
    // About one turn of words, whole words only; textLength spreads them round the ring.
    let ring = "";
    while (ring.length < 84) ring += `${words} · `;
    ring = ring.length > 100 ? ring.slice(0, 100).replace(/\s+\S*$/, "") + " · " : ring;
    return `<i class="pt-edge" aria-hidden="true"></i><svg class="pt-ring" viewBox="0 0 200 200" aria-hidden="true"><defs><path id="pt-c" d="M100,100 m-92,0 a92,92 0 1,1 184,0 a92,92 0 1,1 -184,0"/></defs><text><textPath href="#pt-c" textLength="572">${esc(ring)}</textPath></text></svg>`;
  }
  if (layout === "horizon") return `<i class="hz-arc" aria-hidden="true"></i>`;
  if (layout === "split") return `<i class="sp-block" aria-hidden="true"></i>`;
  if (layout === "letters") {
    // The film shows through the name, cut out of a sheet of the page's colour (sized to the screen
    // by the runtime, .mx-mask text); the sheet grows past the screen as the frame opens.
    const word = wordOf(name);
    return `<svg class="mx-mask lt-mask" aria-hidden="true" focusable="false"><defs><mask id="lt-m" maskUnits="userSpaceOnUse" x="0" y="0" width="100%" height="100%"><rect width="100%" height="100%" fill="#fff"/><text id="lt-w" x="50%" y="50%" text-anchor="middle" dominant-baseline="central">${esc(word)}</text></mask></defs><rect class="lt-sheet" width="100%" height="100%" mask="url(#lt-m)"/><use class="lt-edge" href="#lt-w"/></svg>`;
  }
  if (layout === "folder") return `<i class="fd-stack" aria-hidden="true"><i></i><i></i></i><i class="fd-edge" aria-hidden="true"></i>`;
  if (layout === "tiles") {
    const where = plain(c.s.city) || plain(c.s.hero.eyebrow);
    return `<div class="bt-tiles"><div class="bt-t bt-brand" aria-hidden="true"><span class="bt-mark">${esc(name.charAt(0).toUpperCase())}</span><p>${esc(plain(c.s.brand.tagline))}</p></div><div class="bt-t bt-where" aria-hidden="true"><span class="bt-dot"></span><b>${esc(where)}</b><span>${esc(plain(sc[0].name))} · ${esc(plain(sc[1].name))} · ${esc(plain(sc[2].name))}</span></div><a class="bt-t bt-go" href="#contact"><span>${esc(c.s.hero.cta)}</span><i aria-hidden="true">→</i></a></div>`;
  }
  if (layout === "slant") {
    const words = (c.s.marquee.length ? c.s.marquee : sc.map((x) => plain(x.name))).map((w) => esc(w));
    const run = [...words, ...words, ...words].join(" <i>✦</i> ");
    return `<div class="sl-tape" aria-hidden="true"><span>${run} <i>✦</i> ${run}</span></div>`;
  }
  if (layout === "scrapbook") {
    const where = plain(c.s.city);
    return `<div class="sb-paper" aria-hidden="true"><i class="sb-tape sb-t1"></i><i class="sb-tape sb-t2"></i><p class="sb-cap">${esc(plain(sc[0].name))}, ${esc(name)}</p></div>${where ? `<span class="sb-stick" aria-hidden="true">${esc(where)}</span>` : ""}<svg class="sb-arrow" viewBox="0 0 120 80" aria-hidden="true"><path d="M6 62c22-30 52-44 92-40"/><path d="M84 10l16 12-18 10"/></svg>`;
  }
  if (layout === "grid")
    return `<i class="gd-lines" aria-hidden="true"></i><i class="gd-ruler" aria-hidden="true"></i><i class="gd-frame" aria-hidden="true"><i></i><i></i><i></i><i></i></i><span class="gd-lab gd-l1" aria-hidden="true">Fig. 01 / ${esc(name)}</span><span class="gd-lab gd-l2" aria-hidden="true">${esc(plain(c.s.city) || plain(c.s.hero.eyebrow))}</span><span class="gd-lab gd-l3" aria-hidden="true">Scroll ↓</span>`;
  if (layout === "editorial")
    return `<p class="ed-mast" style="--n:${Math.max(5, name.length)}" aria-hidden="true">${esc(name)}</p><p class="ed-fig" aria-hidden="true"><b>Fig. 1</b> ${esc(name)}, ${esc(plain(sc[0].name).toLowerCase())}</p>`;
  return "";
}

/** The scroll film: three held scenes over shots that cross-fade as the scroll moves on, each with
 * its own headline and sentence; the second adds the numbers, the third a price and the buttons. A
 * counter names the scene and a thin line shows how far the film has run. The layout frames the
 * shots (data-frames: framed or open per scene) and sets the words in its own places; the frame
 * box (.fm-box) is where framed media fits, measured by the runtime. */
function filmOpening(c: Ctx): string {
  const layout = layoutOf(c.s);
  const L = LAYOUTS[layout];
  const sc = scenesOf(c.s);
  const shots = shotsOf(c.s);
  const drops = sceneBackdrops(c.s.media.hero.kind === "shader" ? c.s.media.hero.preset : c.d.backdrop, L.drop);
  const key = (i: number, part: "title" | "sub") => k(i ? `scenes.${i}.${part}` : `hero.${part}`);
  const sub = (i: number) => `<p class="fm-sub"${key(i, "sub")}>${esc(sc[i].sub)}</p>`;
  const head = (i: number, tag: string, attrs = "") => `<${tag} class="display fm-title"${attrs}${key(i, "title")}>${rich(sc[i].title)}</${tag}>`;
  const stats = c.s.hero.stats.slice(0, 3);
  // The arch poster sets its framed scenes' names huge across the film.
  const big = (i: number) => (layout === "arch" && i !== 1 ? `<p class="ar-word" aria-hidden="true">${esc(plain(sc[i].name))}</p>` : "");
  // The 3D studio film fills the scenes until the person adds a film of their own.
  const studio = c.s.media.hero.kind === "shader" && !c.s.studioOff ? (c.s.studio ?? (c.s.model ? "any" : undefined)) : undefined;
  // The person's own photo or clip can be bright anywhere, so the words get a deeper wash.
  const own = shots.some((m) => m && m.kind !== "shader");
  return `<section class="hero hero-film" data-hero data-pinned data-frames="${L.frames}"${own ? " data-own" : ""} id="top">
  <div class="pin-hero">
    <i class="fm-box" aria-hidden="true"></i>
    <div class="fm-shots">${studio ? `<div class="fm-studio" data-studio="${esc(studio)}"${modelAttrs(c)} data-place="${L.place.join(",")}"${L.lift ? ` data-lift="${L.lift.join(",")}"` : ""}${L.size ? ` data-size="${L.size.join(",")}"` : ""}${L.box ? ` data-box="${L.box.join(",")}"` : ""} aria-hidden="true"></div>` : ""}${shots.map((m, i) => (i && m && m === c.s.media.hero ? "" : media(m, c, `media fm-shot fm-s${i}`, drops[i], `scene.${i}`))).join("")}</div>
    <div class="fm-wash" aria-hidden="true"></div>
    ${chrome(c, layout, sc)}
    <div class="ch-beats fm-beats wrap">
      <div class="ch-beat on fm-b0" data-beat="0">${big(0)}<p class="fm-eyebrow" data-reveal${k("hero.eyebrow")}>${esc(c.s.hero.eyebrow)}</p>${head(0, "h1", ' data-split style="--d:150ms"')}<div class="fm-more" data-reveal style="--d:450ms">${sub(0)}</div></div>
      <div class="ch-beat fm-b1" data-beat="1">${big(1)}${head(1, "h2")}${sub(1)}${stats.length ? `<div class="ch-stats fm-stats">${stats.map((x, i) => `<div><b${isNum(x.value) ? ` data-count="${esc(x.value)}"` : ""}${k(`hero.stats.${i}.value`)}>${esc(x.value)}</b><span${k(`hero.stats.${i}.label`)}>${esc(x.label)}</span></div>`).join("")}</div>` : ""}</div>
      <div class="ch-beat fm-b2" data-beat="2">${big(2)}${head(2, "h2")}${sub(2)}${sc[2].price ? `<p class="fm-price"${k("scenes.2.price")}>${esc(sc[2].price)}</p>` : ""}${actions(c.s, 0, "actions fm-actions")}</div>
    </div>
    <ol class="ch-rail fm-count" aria-hidden="true">${sc.map((x, i) => `<li${i ? "" : ' class="on"'}><b>${String(i + 1).padStart(2, "0")}</b> / ${String(sc.length).padStart(2, "0")}<span>${esc(plain(x.name))}</span></li>`).join("")}</ol>
    <div class="fm-line" aria-hidden="true"><i></i></div>
    <div class="lv-cue fm-cue" aria-hidden="true"><span>Scroll</span><i></i></div>
  </div>
</section>`;
}
