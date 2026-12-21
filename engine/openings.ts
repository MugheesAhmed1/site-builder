import { actions, balance, credit, esc, isNum, k, media, plain, rich, stat, pictureFor, type Ctx } from "./kit";
import type { Media, Scene, SiteSpec } from "./types";
import type { LayoutId } from "./layouts";

// The openings. Each layout has its own, designed around moving footage (a photo or a backdrop
// takes the clip's place when there is none). Scroll-driven ones are pinned (data-pinned): the
// runtime sets --hp from 0 to 1 while the stage stays on screen, and the CSS (engine/styles.ts)
// turns that into the window opening, the circle growing, the bars parting, and so on.
// Openings with words over footage carry .on-media: light type on a dark scrim, whatever the look.

const year = () => new Date().getFullYear();

/** The opening for a layout. A 3D object always uses the direction's own opening. */
export function opening(layout: LayoutId, c: Ctx): string {
  if (c.s.media.hero.kind === "model" && layout !== "stage" && layout !== "orbit") return directionHero(c);
  return (THREE_OPENINGS[layout] ?? OPENINGS[layout as keyof typeof OPENINGS] ?? OPENINGS.cinema)(c);
}

/** The opening's picture. Words sit over it in most openings, so a backdrop there glows dark
 * whatever the look; split and reel set it beside the words and keep the look's own colours. */
const hm = (c: Ctx, cls = "media intro", dark = true) => media(c.s.media.hero, dark ? onDark(c) : c, cls, c.d.backdrop, "hero");
const onDark = (c: Ctx): Ctx => ({ ...c, d: { ...c.d, glow: ["#08070c", "#1d1a2a", c.accent], mode: "dark" } });
/** Mixes two #rrggbb colours. */
const mix = (a: string, b: string, t: number) => {
  const p = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const [x, y] = [p(a), p(b)];
  return "#" + x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, "0")).join("");
};
/** A backdrop in the accent's own colours, so it reads inside the masked letters on any page. */
const vivid = (c: Ctx): Ctx => ({ ...c, d: { ...c.d, glow: [mix(c.accent, "#000000", 0.6), mix(c.accent, "#000000", 0.2), mix(c.accent, "#ffffff", 0.25)] } });
const late = ` data-late="0.72"`;
const title = (c: Ctx, attrs = 'data-split style="--d:150ms"') => `<h1 class="display" ${attrs}${k("hero.title")}>${rich(c.s.hero.title)}</h1>`;
const lead = (c: Ctx, delay = 450) => `<p class="lead" data-reveal style="--d:${delay}ms"${k("hero.sub")}>${esc(c.s.hero.sub)}</p>`;
const pill = (c: Ctx) => `<p class="pill" data-reveal><span class="dot"></span><span${k("hero.eyebrow")}>${esc(c.s.hero.eyebrow)}</span></p>`;
const kicker = (c: Ctx) => `<p class="kicker" data-reveal${k("hero.eyebrow")}>${esc(c.s.hero.eyebrow)}</p>`;

const OPENINGS: Record<Exclude<LayoutId, "stage" | "orbit">, (c: Ctx) => string> = {
  // Full-screen footage, the headline low and to the left.
  cinema: (c) => `<section class="hero hero-cinema on-media" data-hero id="top">
  ${hm(c)}
  <div class="veil"></div>
  <div class="cine wrap">
    ${pill(c)}
    ${title(c)}
    <div class="cine-foot">${lead(c)}${actions(c.s, 600)}</div>
  </div>
  ${credit(c.s.media.hero)}
</section>`,

  // One giant line of type that slides across the footage as the page scrolls.
  billboard: (c) => {
    const words = plain(c.s.hero.title);
    return `<section class="hero hero-billboard on-media" data-hero id="top">
  ${hm(c)}
  <div class="veil"></div>
  <div class="bb-top wrap">${pill(c)}<p class="index" data-reveal>${esc(c.s.city || plain(c.s.brand.tagline))}</p></div>
  <h1 class="bb-line display"><span class="bb-run" data-reveal style="--d:150ms"><span${k("hero.title")}>${rich(c.s.hero.title)}</span> <em class="acc" aria-hidden="true">✦</em> <span aria-hidden="true">${esc(words)}</span></span></h1>
  <div class="bb-foot wrap">${lead(c)}${actions(c.s, 600)}</div>
  ${credit(c.s.media.hero)}
</section>`;
  },

  // A framed window under the headline opens to the whole screen as you scroll.
  window: (c) => `<section class="hero hero-window" data-hero data-pinned id="top">
  <div class="pin-hero">
    <div class="hw-head wrap"><div>${kicker(c)}${title(c)}</div>${actions(c.s, 450)}</div>
    <div class="hw-frame on-media">
      ${hm(c)}
      <div class="veil"></div>
      <div class="hw-over wrap"${late}><p class="lead" data-reveal${k("hero.sub")}>${esc(c.s.hero.sub)}</p><div class="hw-stats">${c.s.hero.stats.slice(0, 3).map(stat).join("")}</div></div>
      ${credit(c.s.media.hero)}
    </div>
  </div>
</section>`,

  // Words on one half, footage on the other.
  split: (c) => `<section class="hero hero-halves" data-hero id="top">
  <div class="hv-text">
    ${kicker(c)}
    ${title(c)}
    ${lead(c, 400)}
    ${actions(c.s, 550)}
    <div class="hv-stats">${c.s.hero.stats.slice(0, 3).map(stat).join("")}</div>
  </div>
  <div class="hv-media" data-clip>${hm(c, "media intro", false)}${credit(c.s.media.hero)}</div>
</section>`,

  // The footage plays inside the letters of the name, which grow until the clip fills the screen.
  masked: (c) => {
    const name = plain(c.s.brand.name);
    const word = name.split(/\s+/).sort((a, b) => b.length - a.length)[0] || name;
    const upper = c.d.display.case === "uppercase";
    const shown = upper ? word.toUpperCase() : word;
    return `<section class="hero hero-masked" data-hero data-pinned id="top">
  <div class="pin-hero">
    ${media(c.s.media.hero, vivid(c), "media intro", c.d.backdrop, "hero")}
    <svg class="mx-mask" aria-hidden="true" style="--n:${(Math.max(3, word.length) * (upper ? 1.18 : 1)).toFixed(2)}"><defs><mask id="mx-cut"><rect width="100%" height="100%" fill="#fff"/><text x="50%" y="50%" text-anchor="middle" dominant-baseline="central">${esc(shown)}</text></mask></defs><rect class="mx-fill" width="100%" height="100%" mask="url(#mx-cut)"/></svg>
    <div class="mx-hint wrap"><p class="kicker"${k("hero.eyebrow")}>${esc(c.s.hero.eyebrow)}</p><p class="kicker mx-cue">Scroll</p></div>
    <div class="mx-copy on-media"${late}>
      <div class="veil"></div>
      <div class="cine wrap">${pill(c)}${title(c)}<div class="cine-foot">${lead(c, 250)}${actions(c.s, 350)}</div></div>
    </div>
    ${credit(c.s.media.hero)}
  </div>
</section>`;
  },

  // A widescreen film frame: black bars with credits, which part as you scroll.
  letterbox: (c) => `<section class="hero hero-letterbox on-media" data-hero data-pinned id="top">
  <div class="pin-hero">
    ${hm(c)}
    <div class="veil"></div>
    <div class="lb-bar lb-top"><span>${esc(plain(c.s.brand.name))} presents</span><span>${esc(c.s.city || plain(c.s.brand.tagline))} · ${year()}</span></div>
    <div class="lb-title wrap">${pill(c)}${title(c)}</div>
    <div class="lb-foot wrap"><p class="lead"${k("hero.sub")}>${esc(c.s.hero.sub)}</p>${actions(c.s, 0)}</div>
    <div class="lb-bar lb-bottom"><span${k("hero.eyebrow")}>${esc(c.s.hero.eyebrow)}</span><span>Scroll</span></div>
    ${credit(c.s.media.hero)}
  </div>
</section>`,

  // A round window in the middle, the headline either side, growing to the whole screen.
  portal: (c) => {
    const words = plain(c.s.hero.title).split(/\s+/);
    const [a, b] = balance(words, 2);
    return `<section class="hero hero-portal" data-hero data-pinned id="top">
  <div class="pin-hero">
    <div class="pt-media on-media">${hm(c)}<div class="veil"></div></div>
    <h1 class="pt-title display" aria-label="${esc(plain(c.s.hero.title))}"${k("hero.title")}><span class="pt-l" data-reveal style="--d:200ms">${esc((a ?? []).join(" "))}</span> <span class="pt-r" data-reveal style="--d:320ms">${esc((b ?? []).join(" "))}</span></h1>
    <p class="pt-eyebrow kicker" data-reveal${k("hero.eyebrow")}>${esc(c.s.hero.eyebrow)}</p>
    <div class="pt-foot wrap on-media"${late}><p class="lead" data-reveal${k("hero.sub")}>${esc(c.s.hero.sub)}</p>${actions(c.s, 120)}</div>
    ${credit(c.s.media.hero)}
  </div>
</section>`;
  },

  // The footage in three tall columns that drift apart as you scroll.
  columns: (c) => `<section class="hero hero-columns on-media" data-hero id="top">
  <div class="cl-cols">${[-1, 1, -0.5]
    .map((v, i) => {
      const m = i === 1 ? c.s.media.hero : pictureFor(c.s, i ? 1 : 0) ?? c.s.media.hero;
      return `<div class="cl-col" style="--v:${v}">${media(m, onDark(c), "media intro", c.d.backdrop, i === 1 ? "hero" : "")}</div>`;
    })
    .join("")}</div>
  <div class="veil"></div>
  <div class="cine wrap">${pill(c)}${title(c)}<div class="cine-foot">${lead(c)}${actions(c.s, 600)}</div></div>
  ${credit(c.s.media.hero)}
</section>`,

  // A magazine cover: the name as a masthead, cover lines, footage behind.
  cover: (c) => {
    const name = plain(c.s.brand.name);
    return `<section class="hero hero-cover on-media" data-hero id="top">
  ${hm(c)}
  <div class="veil"></div>
  <div class="cv-mast wrap">
    <div class="cv-meta" data-reveal><span>Issue ${String((Math.abs(c.s.seed) % 24) + 1).padStart(2, "0")}</span><span>${esc(c.s.city || "Est. " + year())}</span><span>${year()}</span></div>
    <div class="cv-name display" data-split data-fit="fill" style="--n:${Math.max(4, name.length) * (c.d.display.case === "uppercase" ? 1.25 : 1)}" aria-hidden="true">${esc(name)}</div>
  </div>
  <div class="cv-lines wrap">
    <div class="cv-main">${kicker(c)}${title(c, 'data-split style="--d:300ms"')}${lead(c, 550)}${actions(c.s, 650)}</div>
    <ol class="cv-side">${c.s.features.items
      .slice(0, 3)
      .map((it, i) => `<li data-reveal style="--d:${500 + i * 90}ms"><b>${String(i + 1).padStart(2, "0")}</b>${esc(it.title)}</li>`)
      .join("")}</ol>
  </div>
  ${credit(c.s.media.hero)}
</section>`;
  },

  // An upright phone-shaped clip beside the words, with numbers floating round it.
  reel: (c) => `<section class="hero hero-reel" data-hero id="top">
  <div class="rl-glow">${media({ kind: "shader", preset: c.d.backdrop }, c)}</div>
  <div class="rl-grid wrap">
    <div class="rl-copy">${kicker(c)}${title(c)}${lead(c, 400)}${actions(c.s, 550)}</div>
    <div class="rl-device">
      <div class="rl-phone" data-reveal style="--d:200ms">${hm(c, "media intro", false)}</div>
      ${c.s.hero.stats
        .slice(0, 2)
        .map((x, i) => `<div class="rl-chip rl-chip-${i}" data-reveal style="--d:${700 + i * 150}ms"><b${isNum(x.value) ? ` data-count="${esc(x.value)}"` : ""}>${esc(x.value)}</b><span>${esc(x.label)}</span></div>`)
        .join("")}
    </div>
  </div>
  ${credit(c.s.media.hero)}
</section>`,

  // The footage rises under a curved edge below a centred headline.
  horizon: (c) => `<section class="hero hero-horizon" data-hero id="top">
  <div class="hz-copy wrap">${pill(c)}${title(c)}${lead(c)}${actions(c.s, 600)}</div>
  <div class="hz-band on-media">${hm(c)}<div class="veil"></div>${credit(c.s.media.hero)}</div>
</section>`,

  // A live broadcast: place and time, a running ticker along the bottom.
  ticker: (c) => `<section class="hero hero-ticker on-media" data-hero id="top">
  ${hm(c)}
  <div class="veil"></div>
  <div class="tk-top wrap" data-reveal><span class="tk-live"><i></i>Live</span><span>${esc(c.s.city || plain(c.s.brand.name))}</span><span data-clock>--:--</span></div>
  <div class="tk-main wrap">${title(c)}<div class="tk-side">${lead(c)}${actions(c.s, 600)}</div></div>
  <div class="marquee tk-bar" aria-hidden="true"><div class="track">${[...c.s.marquee, ...c.s.marquee].map((w) => `<span>${esc(w)}</span>`).join("")}</div></div>
  ${credit(c.s.media.hero)}
</section>`,

  // Footage, pictures and numbers in one grid under the headline.
  mosaic: (c) => {
    const x = c.s.hero.stats[0];
    const pic = (i: number, slot: string) => media(pictureFor(c.s, i) ?? { kind: "shader", preset: c.d.backdrop }, c, "media", i ? "mesh" : c.d.backdrop, slot);
    return `<section class="hero hero-mosaic" data-hero id="top">
  <div class="mo-head wrap">${kicker(c)}${title(c)}</div>
  <div class="mo-grid wrap">
    <div class="mo-tile mo-main on-media" data-clip>${hm(c)}${credit(c.s.media.hero)}</div>
    <div class="mo-tile mo-a" data-clip>${pic(0, "gallery.0")}</div>
    <div class="mo-tile mo-stat" data-reveal style="--d:300ms">${x ? `<b${isNum(x.value) ? ` data-count="${esc(x.value)}"` : ""}>${esc(x.value)}</b><span>${esc(x.label)}</span>` : ""}</div>
    <div class="mo-tile mo-b" data-clip>${pic(1, "gallery.1")}</div>
    <div class="mo-tile mo-cta" data-reveal style="--d:400ms"><p${k("hero.sub")}>${esc(c.s.hero.sub)}</p>${actions(c.s, 0)}</div>
  </div>
</section>`;
  },

  // The opening is a film in three chapters: the headline, the promise, the numbers.
  chapters: (c) => `<section class="hero hero-chapters on-media" data-hero data-pinned id="top">
  <div class="pin-hero">
    ${hm(c)}
    <div class="veil"></div>
    <div class="ch-beats wrap">
      <div class="ch-beat on" data-beat="0">${pill(c)}${title(c)}</div>
      <div class="ch-beat" data-beat="1"><p class="ch-big display"${k("hero.sub")}>${esc(c.s.hero.sub)}</p></div>
      <div class="ch-beat" data-beat="2"><div class="ch-stats">${c.s.hero.stats.slice(0, 3).map((x) => `<div><b${isNum(x.value) ? ` data-count="${esc(x.value)}"` : ""}>${esc(x.value)}</b><span>${esc(x.label)}</span></div>`).join("")}</div>${actions(c.s, 0)}</div>
    </div>
    <ol class="ch-rail" aria-hidden="true"><li class="on">01</li><li>02</li><li>03</li></ol>
    ${credit(c.s.media.hero)}
  </div>
</section>`,

  // A real photo turned 3D (a living photo): the camera settles in on arrival, drifts with the
  // pointer and glides into the scene as you scroll, while the words take three beats over it.
  film: filmOpening,

  living: (c) => `<section class="hero hero-living on-media" data-hero data-pinned id="top">
  <div class="pin-hero">
    ${hm(c)}
    <div class="veil"></div>
    <div class="lv-top wrap">${pill(c)}<p class="index" data-reveal>${esc(c.s.city || plain(c.s.brand.tagline))}</p></div>
    <div class="ch-beats lv-beats wrap">
      <div class="ch-beat on" data-beat="0">${title(c)}${actions(c.s, 600)}</div>
      <div class="ch-beat" data-beat="1"><p class="ch-big display"${k("hero.sub")}>${esc(c.s.hero.sub)}</p></div>
      <div class="ch-beat" data-beat="2"><div class="ch-stats">${c.s.hero.stats.slice(0, 3).map((x) => `<div><b${isNum(x.value) ? ` data-count="${esc(x.value)}"` : ""}>${esc(x.value)}</b><span>${esc(x.label)}</span></div>`).join("")}</div></div>
    </div>
    <div class="lv-cue" aria-hidden="true"><span>Scroll</span><i></i></div>
    <div class="lv-bar" aria-hidden="true"><i></i></div>
    ${credit(c.s.media.hero)}
  </div>
</section>`,
};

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
 * the film clip and a photo. */
export function shotsOf(s: SiteSpec): Media[] {
  const own = [null, ...(s.media.scenes ?? []).slice(1)];
  const moving = (m?: Media) => (m && m.kind !== "shader" ? m : undefined);
  const fall = [s.media.hero, moving(s.media.film) ?? moving(s.media.feature) ?? s.media.hero, moving(s.media.gallery[0]) ?? moving(s.media.feature) ?? s.media.hero];
  return fall.map((m, i) => own[i] ?? m);
}

/** The scroll film: three held scenes over full-screen shots that cross-fade as the scroll moves
 * on, each with its own headline and sentence; the second adds the numbers, the third a price and
 * the buttons. A counter names the scene and a thin line shows how far the film has run. Words are
 * set in the page's own ink over a wash of its own colour, so the film wears the site's palette. */
function filmOpening(c: Ctx): string {
  const sc = scenesOf(c.s);
  const shots = shotsOf(c.s);
  const key = (i: number, part: "title" | "sub") => k(i ? `scenes.${i}.${part}` : `hero.${part}`);
  const sub = (i: number) => `<p class="fm-sub"${key(i, "sub")}>${esc(sc[i].sub)}</p>`;
  const head = (i: number, tag: string, attrs = "") => `<${tag} class="display fm-title"${attrs}${key(i, "title")}>${rich(sc[i].title)}</${tag}>`;
  const stats = c.s.hero.stats.slice(0, 3);
  return `<section class="hero hero-film" data-hero data-pinned id="top">
  <div class="pin-hero">
    <div class="fm-shots">${shots.map((m, i) => media(m, c, `media fm-shot fm-s${i}`, c.d.backdrop, `scene.${i}`)).join("")}</div>
    <div class="fm-wash" aria-hidden="true"></div>
    <div class="ch-beats fm-beats wrap">
      <div class="ch-beat on fm-b0" data-beat="0"><p class="fm-eyebrow" data-reveal${k("hero.eyebrow")}>${esc(c.s.hero.eyebrow)}</p>${head(0, "h1", ' data-split style="--d:150ms"')}<div data-reveal style="--d:450ms">${sub(0)}</div></div>
      <div class="ch-beat fm-b1" data-beat="1">${head(1, "h2")}${sub(1)}${stats.length ? `<div class="ch-stats fm-stats">${stats.map((x, i) => `<div><b${isNum(x.value) ? ` data-count="${esc(x.value)}"` : ""}${k(`hero.stats.${i}.value`)}>${esc(x.value)}</b><span${k(`hero.stats.${i}.label`)}>${esc(x.label)}</span></div>`).join("")}</div>` : ""}</div>
      <div class="ch-beat fm-b2" data-beat="2">${head(2, "h2")}${sub(2)}${sc[2].price ? `<p class="fm-price"${k("scenes.2.price")}>${esc(sc[2].price)}</p>` : ""}${actions(c.s, 0, "actions fm-actions")}</div>
    </div>
    <ol class="ch-rail fm-count" aria-hidden="true">${sc.map((x, i) => `<li${i ? "" : ' class="on"'}><b>${String(i + 1).padStart(2, "0")}</b> / ${String(sc.length).padStart(2, "0")}<span>${esc(plain(x.name))}</span></li>`).join("")}</ol>
    <div class="fm-line" aria-hidden="true"><i></i></div>
    <div class="lv-cue fm-cue" aria-hidden="true"><span>Scroll</span><i></i></div>
    ${credit(shots[0])}
  </div>
</section>`;
}

/** The 3D layouts' openings. The model (engine/runtime/stage.ts) stands in a fixed canvas between
 * the page's background and its words: the giant name sits behind it, everything else in front. */
const THREE_OPENINGS: Partial<Record<LayoutId, (c: Ctx) => string>> = {
  stage: (c) => {
    const name = plain(c.s.brand.name);
    return `<section class="hero hero-stage" data-hero id="top">
  <div class="sg-spot" aria-hidden="true"></div>
  <div class="sg-name display" data-fit="fill" aria-hidden="true">${esc(name)}</div>
  <div class="sg-top wrap">${pill(c)}<p class="index" data-reveal>${esc(c.s.city || plain(c.s.brand.tagline))}</p></div>
  <div class="sg-foot wrap">
    <div class="sg-copy">${title(c)}${lead(c)}</div>
    <div class="sg-side">${actions(c.s, 600)}<div class="sg-stats">${c.s.hero.stats.slice(0, 2).map(stat).join("")}</div></div>
  </div>
</section>`;
  },
  orbit: (c) => {
    const [a, b] = balance(plain(c.s.hero.title).split(/\s+/), 2);
    return `<section class="hero hero-orbit" data-hero id="top">
  <div class="ob-ring" aria-hidden="true"><i></i><b></b></div>
  <div class="ob-top wrap">${kicker(c)}<p class="index" data-reveal>${esc(c.s.city || plain(c.s.brand.tagline))}</p></div>
  <h1 class="ob-title display" aria-label="${esc(plain(c.s.hero.title))}"${k("hero.title")}><span class="ob-l" data-reveal style="--d:200ms">${esc((a ?? []).join(" "))}</span> <span class="ob-r" data-reveal style="--d:320ms">${esc((b ?? []).join(" "))}</span></h1>
  <div class="ob-foot wrap">${lead(c)}${actions(c.s, 600)}</div>
</section>`;
  },
};

/** The direction's own opening, used when the opening is a 3D object. */
export function directionHero(c: Ctx): string {
  const { s, d } = c;
  const acts = actions(s);
  if (d.hero === "split") {
    return `<section class="hero hero-split" data-hero id="top">
  <div class="grid">
    <div>
      ${kicker(c)}
      <h1 class="display" data-split${k("hero.title")}>${rich(s.hero.title)}</h1>
      <p class="lead" data-reveal style="--d:350ms"${k("hero.sub")}>${esc(s.hero.sub)}</p>
      ${acts}
    </div>
    <div class="frame" data-clip>${hm(c)}${credit(s.media.hero)}</div>
  </div>
  <div class="wrap"><div class="meta">${s.hero.stats.map((x) => `<div><b${isNum(x.value) ? ` data-count="${esc(x.value)}"` : ""}>${esc(x.value)}</b>${esc(x.label)}</div>`).join("")}</div></div>
</section>`;
  }
  if (d.hero === "kinetic") {
    const lines = balance(plain(s.hero.title).split(" "), 3);
    const longest = Math.max(...lines.map((l, i) => l.join(" ").length + (i === 1 ? 2.6 : i === 0 ? 1.4 : 0)));
    // The media sits inside a word-sized pill. Its wrapper div comes off (whatever its attributes)
    // so no block element is left open inside the headline's spans.
    const inner = media(s.media.hero, c, "media intro").replace(/^<div class="media intro[^"]*"[^>]*>/, "").replace(/<\/div>$/, "");
    const blob = `<span class="blob" data-slot="hero">${inner}</span>`;
    return `<section class="hero hero-kinetic" data-hero id="top">
  <h1 class="lines display" style="font-size:min(13.5vw,230px,calc(94vw / ${(longest * 0.68).toFixed(2)}))" aria-label="${esc(plain(s.hero.title))}">${lines
    .map((l, i) => `<span class="line" style="--dx:${i % 2 ? 14 : -14}" data-split>${i === 1 ? blob : ""}${esc(l.join(" "))}${i === 0 ? ' <em class="acc">✦</em>' : ""}</span>`)
    .join("")}</h1>
  <div class="foot">
    <div>${kicker(c)}<p class="lead" data-reveal style="--d:300ms"${k("hero.sub")}>${esc(s.hero.sub)}</p></div>
    ${acts}
  </div>
</section>`;
  }
  if (d.hero === "poster") {
    return `<section class="hero hero-poster" data-hero id="top">
  ${hm(c)}
  <div class="veil"></div>
  <div class="poster-top wrap">${kicker(c)}<p class="index" data-reveal>${esc(s.city || plain(s.brand.tagline))}</p></div>
  <div class="poster-foot wrap">
    <h1 class="display" data-split style="--d:150ms"${k("hero.title")}>${rich(s.hero.title)}</h1>
    <div class="poster-side">
      <p class="lead" data-reveal style="--d:450ms"${k("hero.sub")}>${esc(s.hero.sub)}</p>
      ${actions(s, 600)}
    </div>
  </div>
  ${credit(s.media.hero)}
</section>`;
  }
  return `<section class="hero hero-center" data-hero id="top">
  ${hm(c)}
  <div class="veil"></div>
  <div class="inner">
    ${pill(c)}
    <h1 class="display" data-split style="--d:200ms"${k("hero.title")}>${rich(s.hero.title)}</h1>
    ${lead(c)}
    ${acts}
  </div>
  <div class="hero-stats">${s.hero.stats.slice(0, 3).map(stat).join("")}</div>
  ${credit(s.media.hero)}
</section>`;
}
