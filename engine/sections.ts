import { esc, isNum, k, media, modelAttrs, plain, pictureFor, rich, srcOf, stat, type Ctx } from "./kit";
import { LAYOUTS, isLayout, type SectionId } from "./layouts";
import type { BackdropId } from "./types";
import { mixHex } from "./directions";
import { colorways, exploreOf } from "./explore";
import { art, seedOf, type ArtKind } from "./art";
import type { Media } from "./types";

/** The scroll clip's address, or data-local for a file kept in this browser (filled by the runtime). */
const filmSrc = (c: Ctx, src: string) => {
  const mapped = c.o.mapSrc ? c.o.mapSrc(src) : src;
  return mapped.startsWith("local:") ? `data-film="" data-local="${esc(mapped.slice(6))}"` : `data-film="${srcOf({ ...c.o, mapSrc: undefined }, mapped)}"`;
};

// The sections a layout lines up after its opening. Features come in three forms: a bento grid,
// big numbered rows (a picture follows the pointer over each), and a sticky picture beside items
// that take the screen in turn. Each section keeps the same id wherever it sits, so the nav and
// buttons always land.

export const SECTION_IDS: Record<SectionId, string> = {
  marquee: "",
  intro: "intro",
  explore: "explore",
  film: "film",
  bento: "features",
  rows: "features",
  sticky: "features",
  stack: "features",
  panels: "features",
  menu: "features",
  gallery: "inside",
  process: "process",
  timeline: "process",
  stats: "numbers",
  band: "numbers",
  quote: "voices",
  faq: "faq",
  cta: "contact",
};

export function section(id: SectionId, c: Ctx, first: boolean): string {
  return SECTIONS[id](c, first);
}

/** A picture for a card: the person's own photo when there is one (a plain image: these cards hold
 * no WebGL backdrop, a page has room for only so many), else a piece of generative art in the
 * site's colours, different for each card. */
function picture(c: Ctx, m: Media | undefined, i: number, kinds: ArtKind[]): string {
  if (m && m.kind === "image") {
    const mapped = c.o.mapSrc ? c.o.mapSrc(m.src) : m.src;
    const src = mapped.startsWith("local:") ? ` data-local="${esc(mapped.slice(6))}"` : ` src="${srcOf({ ...c.o, mapSrc: undefined }, mapped)}"`;
    return `<img class="pic"${src} alt="${esc(m.alt)}" loading="lazy" decoding="async">`;
  }
  return art(seedOf(c.s.brand.name + c.s.seed) + i * 7919, kinds[i % kinds.length]);
}

/** The layout's own light backdrop for its panels, else the given one. */
const dropOf = (c: Ctx, fall: BackdropId): BackdropId => (isLayout(c.s.layout) ? LAYOUTS[c.s.layout].drop : undefined) ?? fall;

/** Which pictures a layout's cards draw, so the same section looks like its layout. */
const ART_BY: Record<string, ArtKind[]> = {
  grid: ["halftone", "rays", "arcs", "rings"],
  scrapbook: ["petals", "orbs", "waves", "rings"],
  split: ["arcs", "stripes", "rings", "halftone"],
  letters: ["rays", "orbs", "stripes", "waves"],
  slant: ["stripes", "rays", "waves", "arcs"],
  tiles: ["orbs", "arcs", "halftone", "petals"],
};
const kindsFor = (c: Ctx): ArtKind[] => ART_BY[c.s.layout ?? ""] ?? ["orbs", "rings", "waves", "arcs"];

const featureHead = (c: Ctx) =>
  `<div class="sec-head"><div><p class="kicker" data-reveal${k("features.kicker")}>${esc(c.s.features.kicker)}</p><h2 class="display h2" data-split${k("features.title")}>${rich(c.s.features.title)}</h2></div><p class="lead" data-reveal${k("brand.tagline")}>${esc(c.s.brand.tagline)}</p></div>`;

const SECTIONS: Record<SectionId, (c: Ctx, first: boolean) => string> = {
  marquee: ({ s }) =>
    `<section class="marquee" aria-label="What we do"><div class="track">${[...s.marquee, ...s.marquee].map((w, i) => `<span${i >= s.marquee.length ? ' aria-hidden="true"' : ""}>${esc(w)}</span>`).join("")}</div></section>`,

  intro: ({ s }) => `<section class="sec" id="intro"><div class="wrap">
  <p class="kicker" data-reveal${k("intro.kicker")}>${esc(s.intro.kicker)}</p>
  <h2 class="display statement" data-scrub${k("intro.title")}>${rich(s.intro.title)}</h2>
  <div class="statement-body"><p class="lead" data-reveal${k("intro.body")}>${esc(s.intro.body)}</p></div>
</div></section>`,

  // The 3D explorer: the site's subject in a viewer the visitor turns, zooms and takes apart, with
  // numbered pins on three of its parts (runtime/explore.ts). Its words read on their own without
  // WebGL; the controls show once the viewer is up (.ex-live).
  explore: (c) => {
    const { s } = c;
    const x = exploreOf(s);
    const spots = x.spots.slice(0, 3);
    const colors = (x.colors?.length ? x.colors : colorways(c.accent)).slice(0, 5);
    const what = s.model?.name || plain(s.brand.name);
    return `<section class="sec explore" id="explore" data-explore="${esc(s.studio ?? "any")}"${modelAttrs(c)} aria-label="${esc(what)} in 3D"><div class="wrap ex-grid">
  <div class="ex-copy">
    <p class="kicker" data-reveal${k("explore.kicker")}>${esc(x.kicker)}</p>
    <h2 class="display h2" data-split${k("explore.title")}>${rich(x.title)}</h2>
    <p class="lead" data-reveal${k("explore.sub")}>${esc(x.sub)}</p>
    <ol class="ex-list">${spots.map((p, i) => `<li class="ex-item" data-reveal style="--d:${i * 80}ms"><h3><button type="button" class="ex-go" aria-pressed="false"><b class="num">${String(i + 1).padStart(2, "0")}</b><span${k(`explore.spots.${i}.title`)}>${esc(p.title)}</span></button></h3><p${k(`explore.spots.${i}.body`)}>${esc(p.body)}</p></li>`).join("")}</ol>
    <div class="ex-tools">
      <label class="ex-apart"><span>Take it apart</span><input type="range" min="0" max="100" value="0" step="1"></label>
      ${colors.length > 1 ? `<div class="ex-colors" role="radiogroup" aria-label="Colour">${colors.map((col, i) => `<button type="button" role="radio" aria-checked="${i === 0}" aria-label="${i === 0 ? "Our colour" : `Colour ${i + 1}`}" data-c="${esc(col)}" style="--c:${esc(col)}"></button>`).join("")}</div>` : ""}
    </div>
  </div>
  <div class="ex-stage" data-clip>
    <div class="ex-view" tabindex="0" role="group" aria-roledescription="3D viewer" aria-label="${esc(what)} in 3D. Drag or use the arrow keys to turn it, plus and minus to zoom, 0 to reset."></div>
    <div class="ex-pins">${spots.map((p, i) => `<button type="button" class="ex-pin" tabindex="-1" aria-hidden="true" title="${esc(p.title)}">${i + 1}</button>`).join("")}</div>
    <div class="ex-hud"><button type="button" data-ex="in" aria-label="Zoom in">+</button><button type="button" data-ex="out" aria-label="Zoom out">−</button><button type="button" data-ex="turn" aria-pressed="true">Auto-turn</button><button type="button" data-ex="reset">Reset</button></div>
    <p class="ex-hint" aria-hidden="true"><i></i>Drag to turn · double-click to open it up</p>
  </div>
</div></section>`;
  },

  film: (c) => {
    const { s } = c;
    const m = s.media.film;
    if (!m || m.kind !== "video") return "";
    const beats = s.features.items.slice(0, 3);
    return `<section class="vfilm" id="film" data-vfilm aria-label="${esc(plain(s.brand.name))} in motion">
  <div class="vf-stage">
    <video ${filmSrc(c, m.src)} muted loop playsinline preload="auto" aria-hidden="true"></video>
    <div class="vf-shade"></div>
    <div class="vf-beats wrap">${beats.map((b, i) => `<div class="vf-beat" data-beat="${i}"><span class="num">${String(i + 1).padStart(2, "0")}</span><h3 class="display">${esc(b.title)}</h3><p>${esc(b.body)}</p></div>`).join("")}</div>
    <div class="vf-bar"><i></i></div>
  </div>
</section>`;
  },

  bento: (c) => {
    const { s, d } = c;
    const feature = s.media.feature ?? s.media.gallery[0];
    return `<section class="sec" id="features"><div class="wrap">
  ${featureHead(c)}
  <div class="bento">
    ${s.features.items
      .map((it, i) =>
        i === 0
          ? `<article class="card big" data-clip data-spot data-tilt="4">${media(feature, c, "media", dropOf(c, d.mode === "dark" ? "aurora" : "mesh"), "feature")}<div class="veil"></div><div class="txt"><span class="num">01</span><h3${k(`features.items.${i}.title`)}>${esc(it.title)}</h3><p${k(`features.items.${i}.body`)}>${esc(it.body)}</p></div></article>`
          : `<article class="card${i === 3 ? " wide" : ""}" data-reveal data-spot data-tilt="${i === 3 ? 3 : 7}" style="--d:${i * 80}ms"><span class="num">${String(i + 1).padStart(2, "0")}</span><div><h3${k(`features.items.${i}.title`)}>${esc(it.title)}</h3><p${k(`features.items.${i}.body`)}>${esc(it.body)}</p></div></article>`,
      )
      .join("")}
  </div>
</div></section>`;
  },

  // Big numbered rows; with a mouse, that row's picture follows the pointer.
  rows: (c) => {
    const { s } = c;
    return `<section class="sec rows-sec" id="features"><div class="wrap">
  ${featureHead(c)}
  <ol class="rows">${s.features.items
    .map((it, i) => {
      const pic = pictureFor(s, i);
      const peek = pic && pic.kind === "image" ? `<span class="row-peek" aria-hidden="true">${media(pic, c, "media")}</span>` : "";
      return `<li class="row" data-reveal data-spot style="--d:${i * 70}ms"><b class="num">${String(i + 1).padStart(2, "0")}</b><h3 class="display"${k(`features.items.${i}.title`)}>${esc(it.title)}</h3><p${k(`features.items.${i}.body`)}>${esc(it.body)}</p><span class="row-arr" aria-hidden="true">→</span>${peek}</li>`;
    })
    .join("")}</ol>
</div></section>`;
  },

  // A sticky picture beside the items; each item takes the picture over as it reaches the middle.
  sticky: (c) => {
    const { s, d } = c;
    const items = s.features.items;
    const pics = items.map((_, i) => (i === 0 && s.media.film?.kind === "video" ? s.media.film : pictureFor(s, i)) ?? ({ kind: "shader", preset: i % 2 ? (d.mode === "dark" ? "aurora" : "mesh") : d.backdrop } as const));
    return `<section class="sec sticky-sec" id="features" data-sticky><div class="wrap st-grid">
  <div class="st-media"><div class="st-frame" data-clip>${pics.map((m, i) => `<div class="st-slide${i === 0 ? " on" : ""}">${media(m, c, "media")}</div>`).join("")}<span class="st-count"><b>01</b> / ${String(items.length).padStart(2, "0")}</span></div></div>
  <div class="st-items">
    <div class="st-head"><p class="kicker" data-reveal${k("features.kicker")}>${esc(s.features.kicker)}</p><h2 class="display h2" data-split${k("features.title")}>${rich(s.features.title)}</h2></div>
    ${items.map((it, i) => `<article class="st-item${i === 0 ? " on" : ""}" data-st="${i}"><b class="num">${String(i + 1).padStart(2, "0")}</b><h3 class="display"${k(`features.items.${i}.title`)}>${esc(it.title)}</h3><p${k(`features.items.${i}.body`)}>${esc(it.body)}</p></article>`).join("")}
  </div>
</div></section>`;
  },

  // Stacking cards: each service a big card that sticks under the one before as the page scrolls,
  // so they pile up like a deck.
  stack: (c) => {
    const { s } = c;
    const kinds = kindsFor(c);
    return `<section class="sec stack-sec" id="features"><div class="wrap">
  ${featureHead(c)}
  <div class="stk">${s.features.items
    .map(
      (it, i) => `<article class="stk-card" style="--i:${i}" data-spot><div class="stk-txt"><b class="num">${String(i + 1).padStart(2, "0")} / ${String(s.features.items.length).padStart(2, "0")}</b><h3 class="display"${k(`features.items.${i}.title`)}>${esc(it.title)}</h3><p${k(`features.items.${i}.body`)}>${esc(it.body)}</p></div><div class="stk-pic">${picture(c, pictureFor(s, i), i, kinds)}</div></article>`,
    )
    .join("")}</div>
</div></section>`;
  },

  // Opening panels: the services side by side as tall panels; the one under the pointer (or
  // keyboard focus, or a tap) opens wide to tell its story. Stacked open on phones.
  panels: (c) => {
    const { s } = c;
    const kinds = kindsFor(c);
    return `<section class="sec panels-sec" id="features"><div class="wrap">
  ${featureHead(c)}
  <div class="pnl" data-panels>${s.features.items
    .map(
      (it, i) => `<article class="pnl-i${i === 0 ? " on" : ""}" tabindex="0" data-reveal style="--d:${i * 80}ms"><div class="pnl-pic">${picture(c, pictureFor(s, i), i, kinds)}</div><div class="pnl-veil"></div><b class="num">${String(i + 1).padStart(2, "0")}</b><div class="pnl-txt"><h3 class="display"${k(`features.items.${i}.title`)}>${esc(it.title)}</h3><p${k(`features.items.${i}.body`)}>${esc(it.body)}</p></div></article>`,
    )
    .join("")}</div>
</div></section>`;
  },

  // A list like a menu or a price list: each service on its own line, a dotted leader to its
  // number, its sentence under it; the heading stays beside the list as it scrolls.
  menu: (c) => {
    const { s } = c;
    return `<section class="sec menu-sec" id="features"><div class="wrap mn-grid">
  <div class="mn-head"><p class="kicker" data-reveal${k("features.kicker")}>${esc(s.features.kicker)}</p><h2 class="display h2" data-split${k("features.title")}>${rich(s.features.title)}</h2><p class="lead" data-reveal${k("brand.tagline")}>${esc(s.brand.tagline)}</p></div>
  <ol class="mn">${s.features.items
    .map(
      (it, i) => `<li data-reveal style="--d:${i * 70}ms"><div class="mn-row"><h3 class="display"${k(`features.items.${i}.title`)}>${esc(it.title)}</h3><i class="mn-dots" aria-hidden="true"></i><b class="num">${String(i + 1).padStart(2, "0")}</b></div><p${k(`features.items.${i}.body`)}>${esc(it.body)}</p></li>`,
    )
    .join("")}</ol>
</div></section>`;
  },

  // The steps on a line that draws itself as the page scrolls past (runtime/nav.ts sets --p).
  timeline: (c) => {
    const { s } = c;
    return `<section class="sec tl-sec" id="process" data-tl><div class="wrap tl-grid">
  <div class="tl-head"><p class="kicker" data-reveal${k("process.kicker")}>${esc(s.process.kicker)}</p><h2 class="display h2" data-split${k("process.title")}>${rich(s.process.title)}</h2></div>
  <div class="tl-body"><i class="tl-line" aria-hidden="true"><i></i></i><ol class="tl">${s.process.steps
    .map(
      (st, i) => `<li data-reveal style="--d:${i * 90}ms"><b class="tl-dot">${String(i + 1).padStart(2, "0")}</b><h3 class="display"${k(`process.steps.${i}.title`)}>${esc(st.title)}</h3><p${k(`process.steps.${i}.body`)}>${esc(st.body)}</p></li>`,
    )
    .join("")}</ol></div>
</div></section>`;
  },

  // The numbers big, on a full-width band of the accent colour.
  band: ({ s }) =>
    s.stats.length
      ? `<section class="band" id="numbers"><div class="wrap"><h2 class="kicker" data-reveal>${esc(plain(s.brand.name))} in numbers</h2></div><div class="wrap bd-grid">${s.stats
          .slice(0, 3)
          .map((x, i) => `<div data-reveal style="--d:${i * 90}ms"><b${isNum(x.value) ? ` data-count="${esc(x.value)}"` : ""}${k(`stats.${i}.value`)}>${esc(x.value)}</b><span${k(`stats.${i}.label`)}>${esc(x.label)}</span></div>`)
          .join("")}</div><p class="bd-tag" aria-hidden="true">${esc(plain(s.brand.name))} · ${esc(plain(s.brand.tagline))}</p></section>`
      : "",

  gallery: (c) => {
    const { s, d } = c;
    const shots = [0, 1, 3].map((i) => ({ m: s.media.gallery[i], i })).filter((x) => x.m && x.m.kind !== "shader");
    if (shots.length < 2) return "";
    const captions = [...s.features.items.slice(1).map((x) => x.title), ...s.marquee];
    return `<section class="hscroll" id="inside" data-hscroll style="height:${shots.length * 70 + 60}svh">
  <div class="hs-stage">
    <div class="hs-head wrap"><p class="kicker">A look inside</p><h2 class="display h2">${esc(plain(s.brand.name))}, <em class="acc">up close</em>.</h2></div>
    <div class="hs-track">${shots
      .map((x, n) => `<figure class="hs-card" data-tilt="6">${media(x.m, c, "media", d.backdrop, `gallery.${x.i}`)}<figcaption><b>${String(n + 1).padStart(2, "0")}</b>${esc(captions[n] ?? "")}</figcaption></figure>`)
      .join("")}</div>
  </div>
</section>`;
  },

  process: (c) => {
    const { s, d } = c;
    return `<section class="pin" id="process" data-pin data-steps="${s.process.steps.length}" style="height:${Math.max(2, s.process.steps.length) * 90 + 40}svh">
  <div class="pin-stage"><div class="pin-grid">
    <div>
      <p class="kicker"${k("process.kicker")}>${esc(s.process.kicker)}</p>
      <h2 class="display h2"${k("process.title")}>${rich(s.process.title)}</h2>
      <ol class="steps">${s.process.steps.map((st, i) => `<li${i === 0 ? ' class="on"' : ""}><b>${String(i + 1).padStart(2, "0")}</b><span${k(`process.steps.${i}.title`)}>${esc(st.title)}</span></li>`).join("")}</ol>
      <div class="bar"><i></i></div>
    </div>
    <div class="orb">${media({ kind: "shader", preset: dropOf(c, d.mode === "dark" ? "silk" : "mesh") }, c)}<div class="veil" style="background:color-mix(in srgb,var(--bg) 35%,transparent)"></div>
      <div class="slides">${s.process.steps.map((st, i) => `<div class="slide${i === 0 ? " on" : ""}"><b>${String(i + 1).padStart(2, "0")}</b><p${k(`process.steps.${i}.body`)}>${esc(st.body)}</p></div>`).join("")}</div>
    </div>
  </div></div>
</section>`;
  },

  stats: ({ s }) => `<section class="sec" id="numbers"><div class="wrap">
  <h2 class="kicker" data-reveal>${esc(plain(s.brand.name))} in numbers</h2>
  <div class="stats">${s.stats.slice(0, 3).map(stat).join("")}</div>
</div></section>`,

  quote: ({ s }) => `<section class="sec quote" id="voices"><div class="wrap">
  <blockquote data-split${k("quote.text")}>${rich(s.quote.text)}</blockquote>
  <cite data-reveal><b>${esc(s.quote.name)}</b> · ${esc(s.quote.role)}</cite>
</div></section>`,

  faq: ({ s }) =>
    s.faq.length
      ? `<section class="sec" id="faq"><div class="wrap faq">
  <div><p class="kicker" data-reveal>Questions</p><h2 class="display h2" data-split>Good to <em class="acc">know</em>.</h2></div>
  <div>${s.faq.map((f, i) => `<details${i === 0 ? " open" : ""} data-reveal style="--d:${i * 70}ms"><summary><span${k(`faq.${i}.q`)}>${esc(f.q)}</span><i aria-hidden="true"></i></summary><p${k(`faq.${i}.a`)}>${esc(f.a)}</p></details>`).join("")}</div>
</div></section>`
      : "",

  cta: (c) => {
    const { s, d, accent } = c;
    const gallery = s.media.gallery;
    // The card is always dark, in the site's own colours: its page colour pressed towards black,
    // then warmed by the accent, so it never brings in a hue the rest of the site does not use.
    const hex = (h: string) => (/^#[0-9a-f]{6}$/i.test(h) ? h : "#101010");
    const deep = mixHex(hex(d.colors.bg), "#000000", 0.82);
    const glow: [string, string, string] = [deep, mixHex(deep, hex(accent), 0.35), hex(accent)];
    return `<section class="cta" id="contact"><div class="cta-card" data-clip data-tilt="2.5">
  ${media(gallery[2] ?? { kind: "shader", preset: dropOf(c, d.backdrop === "mesh" ? "silk" : d.backdrop) }, { ...c, d: { ...d, glow, mode: "dark" } }, "media", d.backdrop, "gallery.2")}
  <div class="veil"></div>
  <h2 class="display" data-split${k("cta.title")}>${rich(s.cta.title)}</h2>
  <p data-reveal${k("cta.sub")}>${esc(s.cta.sub)}</p>
  <a class="btn" data-magnetic href="${s.contact.email ? "mailto:" + esc(s.contact.email) : "#top"}"><span${k("cta.button")}>${esc(s.cta.button)}</span> <span class="arr">→</span></a>
</div></section>`;
  },
};
