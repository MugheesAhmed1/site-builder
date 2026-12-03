import { DIRECTIONS, accentFor, type Direction } from "./directions";
import { KIT_CSS } from "./styles";
import type { BackdropId, Media, SiteSpec, Stat } from "./types";

// One renderer: a site spec in, one finished HTML page out. The builder's preview frame and the
// download both use this, so there is nothing to keep in step. Text is escaped everywhere; the
// only markup that comes from the spec is the *accent* marker.

export interface RenderOptions {
  /** Where runtime.js lives: "/engine/runtime.js" in the builder, "./runtime.js" in a download. */
  runtime: string;
  /** Prefix for relative media URLs (the preview frame has no origin of its own). */
  origin?: string;
  /** Rewrites a media URL, so a download can point at its own copies. */
  mapSrc?: (src: string) => string;
}

const esc = (s: unknown) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

/** Escapes, then turns *words* into the accent face. */
export function rich(s: string): string {
  return esc(s).replace(/\*([^*]+)\*/g, '<em class="acc">$1</em>');
}
const plain = (s: string) => String(s ?? "").replace(/\*/g, "");

function hexToRgb(hex: string): [number, number, number] {
  const n = parseInt(hex.replace("#", ""), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
/** Black or white text on a colour, whichever reads better. */
function onColor(hex: string): string {
  const [r, g, b] = hexToRgb(hex).map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.4 ? "#0b0b0b" : "#ffffff";
}

function tokens(d: Direction, accent: string): string {
  const c = d.colors;
  const accInk = d.mode === "dark" ? `color-mix(in srgb, ${accent} 70%, #fff)` : accent;
  return `:root{--bg:${c.bg};--surface:${c.surface};--ink:${c.ink};--muted:${c.muted};--line:${c.line};--line-strong:${d.mode === "dark" ? "rgba(255,255,255,.18)" : "rgba(0,0,0,.2)"};--accent:${accent};--on-accent:${onColor(accent)};--acc-ink:${accInk};--r:${d.radius}px;--f-display:"${d.fonts.display}";--f-accent:"${d.fonts.accent}";--f-body:"${d.fonts.body}";--f-mono:"${d.fonts.mono}";--d-weight:${d.display.weight};--d-track:${d.display.tracking};--d-lead:${d.display.leading};--d-case:${d.display.case};--grain:${d.mode === "dark" ? 0.06 : 0.035};color-scheme:${d.mode}}`;
}

function media(m: Media | undefined, d: Direction, accent: string, o: RenderOptions, cls = "media", fallback: BackdropId = d.backdrop, slot = ""): string {
  const at = slot ? ` data-slot="${slot}"` : "";
  const src = (s: string) => {
    const mapped = o.mapSrc ? o.mapSrc(s) : s;
    return esc(mapped.startsWith("/") && o.origin ? o.origin + mapped : mapped);
  };
  const preset = m?.kind === "shader" ? m.preset : fallback;
  const canvas = (standby: boolean) =>
    `<canvas data-backdrop="${preset}" data-colors="${[d.glow[0], d.glow[1], accent].join(",")}"${standby ? " data-standby" : ""} aria-hidden="true"></canvas>`;
  // A picture plays its backdrop while it loads, and keeps it if the picture never comes.
  if (m?.kind === "image")
    return `<div class="${cls}"${at}>${canvas(true)}<img src="${src(m.src)}" alt="${esc(m.alt)}" decoding="async" data-drift onload="this.classList.add('ok')" onerror="this.remove()"></div>`;
  // A 3D object turns over the backdrop; model.js draws it. "center" and "poster" frames keep it off the headline.
  if (m?.kind === "model") {
    const frame = d.hero === "center" || d.hero === "poster" ? d.hero : "box";
    return `<div class="${cls} has-model">${canvas(false)}<canvas class="model" data-model="${src(m.src)}" data-frame="${frame}" role="img" aria-label="${esc(m.alt)}"></canvas></div>`;
  }
  if (m?.kind === "video")
    return `<div class="${cls}"${at}>${canvas(true)}<video src="${src(m.src)}"${m.poster ? ` poster="${src(m.poster)}"` : ""} autoplay muted loop playsinline aria-label="${esc(m.alt)}" onloadeddata="this.classList.add('ok')" onerror="this.remove()"></video></div>`;
  return `<div class="${cls}"${at}>${canvas(false)}</div>`;
}

/** Every photograph's licence credit, in one quiet line in the footer. */
function photoCredits(s: SiteSpec): string {
  const all = [s.media.hero, s.media.feature, ...s.media.gallery, s.media.film].filter((m): m is Exclude<Media, { kind: "shader" }> => !!m && m.kind !== "shader" && !!m.credit);
  if (!all.length) return "";
  return `<span class="credits">${all.map((m) => `<a href="${esc(m.creditUrl ?? "#")}" target="_blank" rel="noopener">${esc(m.credit!)}</a>`).join(" · ")}</span>`;
}

function credit(m: Media | undefined): string {
  if (!m || m.kind === "shader" || !m.credit) return "";
  return `<a class="credit" href="${esc(m.creditUrl ?? "#")}" target="_blank" rel="noopener">${esc(m.credit)}</a>`;
}

/** Marks text the person can edit in place (Maker's edit mode); the path points into the spec. */
const k = (path: string) => ` data-k="${path}"`;

const anchor = (s: string) => "#" + plain(s).toLowerCase().replace(/[^a-z0-9]+/g, "-");

function stat(s: Stat, i: number): string {
  const n = /^\d+(\.\d+)?$/.test(s.value.trim());
  return `<div data-reveal style="--d:${i * 90}ms"><b${n ? ` data-count="${esc(s.value)}"` : ""}>${esc(s.value)}</b><span>${esc(s.label)}</span></div>`;
}

/** Splits words into n lines of about equal length. */
function balance(words: string[], n: number): string[][] {
  const total = words.join(" ").length;
  const out: string[][] = [[]];
  let len = 0;
  for (const w of words) {
    const cur = out[out.length - 1];
    if (cur.length && len + w.length / 2 > (total / n) * out.length && out.length < n) out.push([w]);
    else cur.push(w);
    len += w.length + 1;
  }
  return out;
}

function hero(s: SiteSpec, d: Direction, accent: string, o: RenderOptions): string {
  const ids = { links: s.nav.links };
  void ids;
  const actions = `<div class="actions" data-reveal style="--d:500ms"><a class="btn btn-primary" data-magnetic href="#contact"><span${k("hero.cta")}>${esc(s.hero.cta)}</span> <span class="arr">→</span></a>${s.hero.cta2 ? `<a class="btn btn-ghost" href="#process">${esc(s.hero.cta2)}</a>` : ""}</div>`;
  // Footage always opens full bleed, whatever the direction's layout: the clip is the opening.
  if (s.media.hero?.kind === "video") {
    return `<section class="hero hero-cinema" data-hero id="top">
  ${media(s.media.hero, d, accent, o, "media intro", d.backdrop, "hero")}
  <div class="veil"></div>
  <div class="cine wrap">
    <p class="pill" data-reveal><span class="dot"></span><span${k("hero.eyebrow")}>${esc(s.hero.eyebrow)}</span></p>
    <h1 class="display" data-split style="--d:150ms"${k("hero.title")}>${rich(s.hero.title)}</h1>
    <div class="cine-foot">
      <p class="lead" data-reveal style="--d:450ms"${k("hero.sub")}>${esc(s.hero.sub)}</p>
      ${actions.replace(' style="--d:500ms"', ' style="--d:600ms"')}
    </div>
  </div>
  ${credit(s.media.hero)}
</section>`;
  }
  if (d.hero === "split") {
    return `<section class="hero hero-split" data-hero id="top">
  <div class="grid">
    <div>
      <p class="kicker" data-reveal${k("hero.eyebrow")}>${esc(s.hero.eyebrow)}</p>
      <h1 class="display" data-split${k("hero.title")}>${rich(s.hero.title)}</h1>
      <p class="lead" data-reveal style="--d:350ms"${k("hero.sub")}>${esc(s.hero.sub)}</p>
      ${actions.replace('class="actions"', 'class="actions"')}
    </div>
    <div class="frame" data-clip>${media(s.media.hero, d, accent, o, "media intro", d.backdrop, "hero")}${credit(s.media.hero)}</div>
  </div>
  <div class="wrap"><div class="meta">${s.hero.stats.map((x) => `<div><b${/^\d+$/.test(x.value) ? ` data-count="${esc(x.value)}"` : ""}>${esc(x.value)}</b>${esc(x.label)}</div>`).join("")}</div></div>
</section>`;
  }
  if (d.hero === "kinetic") {
    const lines = balance(plain(s.hero.title).split(" "), 3);
    const longest = Math.max(...lines.map((l, i) => l.join(" ").length + (i === 1 ? 2.6 : i === 0 ? 1.4 : 0)));
    // The opening's media sits inside a word-sized pill. Its wrapper div comes off (whatever its
    // attributes) so no block element is left open inside the headline's spans: an unclosed div
    // there swallowed the rest of the headline. The photo slot moves to the pill.
    const inner = media(s.media.hero, d, accent, o, "media intro", d.backdrop).replace(/^<div class="media intro[^"]*"[^>]*>/, "").replace(/<\/div>$/, "");
    const blob = `<span class="blob" data-slot="hero">${inner}</span>`;
    return `<section class="hero hero-kinetic" data-hero id="top">
  <h1 class="lines display" style="font-size:min(13.5vw,230px,calc(94vw / ${(longest * 0.68).toFixed(2)}))" aria-label="${esc(plain(s.hero.title))}">${lines
    .map((l, i) => `<span class="line" style="--dx:${i % 2 ? 14 : -14}" data-split>${i === 1 ? blob : ""}${esc(l.join(" "))}${i === 0 ? ' <em class="acc">✦</em>' : ""}</span>`)
    .join("")}</h1>
  <div class="foot">
    <div><p class="kicker" data-reveal${k("hero.eyebrow")}>${esc(s.hero.eyebrow)}</p><p class="lead" data-reveal style="--d:300ms"${k("hero.sub")}>${esc(s.hero.sub)}</p></div>
    ${actions}
  </div>
</section>`;
  }
  if (d.hero === "poster") {
    return `<section class="hero hero-poster" data-hero id="top">
  ${media(s.media.hero, d, accent, o, "media intro", d.backdrop, "hero")}
  <div class="veil"></div>
  <div class="poster-top wrap"><p class="kicker" data-reveal${k("hero.eyebrow")}>${esc(s.hero.eyebrow)}</p><p class="index" data-reveal>${esc(s.city || plain(s.brand.tagline))}</p></div>
  <div class="poster-foot wrap">
    <h1 class="display" data-split style="--d:150ms"${k("hero.title")}>${rich(s.hero.title)}</h1>
    <div class="poster-side">
      <p class="lead" data-reveal style="--d:450ms"${k("hero.sub")}>${esc(s.hero.sub)}</p>
      ${actions.replace(' style="--d:500ms"', ' style="--d:600ms"')}
    </div>
  </div>
  ${credit(s.media.hero)}
</section>`;
  }
  return `<section class="hero hero-center" data-hero id="top">
  ${media(s.media.hero, d, accent, o, "media intro", d.backdrop, "hero")}
  <div class="veil"></div>
  <div class="inner">
    <p class="pill" data-reveal><span class="dot"></span><span${k("hero.eyebrow")}>${esc(s.hero.eyebrow)}</span></p>
    <h1 class="display" data-split style="--d:200ms"${k("hero.title")}>${rich(s.hero.title)}</h1>
    <p class="lead" data-reveal style="--d:450ms"${k("hero.sub")}>${esc(s.hero.sub)}</p>
    ${actions}
  </div>
  <div class="hero-stats">${s.hero.stats.slice(0, 3).map(stat).join("")}</div>
  ${credit(s.media.hero)}
</section>`;
}

/** A horizontal run of photographs, pinned while it slides past: "a look inside". */
/** The scroll film: a pinned clip whose time follows the scroll, zooming in at each of three beats. */
function scrollFilm(s: SiteSpec, o: RenderOptions): string {
  const m = s.media.film;
  if (!m || m.kind !== "video") return "";
  const src = (x: string) => {
    const mapped = o.mapSrc ? o.mapSrc(x) : x;
    return esc(mapped.startsWith("/") && o.origin ? o.origin + mapped : mapped);
  };
  const beats = s.features.items.slice(0, 3);
  return `<section class="vfilm" data-vfilm aria-label="${esc(plain(s.brand.name))} in motion">
  <div class="vf-stage">
    <video data-film="${src(m.src)}" muted playsinline preload="auto" aria-hidden="true"></video>
    <div class="vf-shade"></div>
    <div class="vf-beats wrap">${beats.map((b, i) => `<div class="vf-beat" data-beat="${i}"><span class="num">${String(i + 1).padStart(2, "0")}</span><h3 class="display">${esc(b.title)}</h3><p>${esc(b.body)}</p></div>`).join("")}</div>
    <div class="vf-bar"><i></i></div>
    ${m.credit ? `<a class="credit" href="${esc(m.creditUrl ?? "#")}" target="_blank" rel="noopener">${esc(m.credit)}</a>` : ""}
  </div>
</section>`;
}

function galleryRow(s: SiteSpec, d: Direction, accent: string, o: RenderOptions): string {
  const shots = [0, 1, 3].map((i) => ({ m: s.media.gallery[i], i })).filter((x) => x.m && x.m.kind !== "shader");
  if (shots.length < 2) return "";
  const captions = [...s.features.items.slice(1).map((x) => x.title), ...s.marquee];
  return `<section class="hscroll" data-hscroll style="height:${shots.length * 70 + 60}svh">
  <div class="hs-stage">
    <div class="hs-head wrap"><p class="kicker">A look inside</p><h2 class="display h2">${esc(plain(s.brand.name))}, <em class="acc">up close</em>.</h2></div>
    <div class="hs-track">${shots
      .map((x, n) => `<figure class="hs-card">${media(x.m, d, accent, o, "media", d.backdrop, `gallery.${x.i}`)}<figcaption><b>${String(n + 1).padStart(2, "0")}</b>${esc(captions[n] ?? "")}</figcaption></figure>`)
      .join("")}</div>
  </div>
</section>`;
}

export function renderSite(spec: SiteSpec, o: RenderOptions): string {
  const d = DIRECTIONS[spec.direction] ?? DIRECTIONS.nocturne;
  const accent = accentFor(d, spec.seed, spec.accent);
  const s = spec;
  const navHref = (l: string, i: number) => ["#intro", "#features", "#process", "#contact"][i] ?? anchor(l);
  const gallery = s.media.gallery;
  const feature = s.media.feature ?? gallery[0];
  const year = new Date().getFullYear();
  const title = `${plain(s.brand.name)} | ${plain(s.brand.tagline)}`;

  return `<!doctype html>
<html lang="en" data-dir="${d.id}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(plain(s.hero.sub))}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(plain(s.hero.sub))}">
<meta name="theme-color" content="${d.colors.bg}">
<script>document.documentElement.classList.add("js");setTimeout(function(){var h=document.documentElement;if(!h.classList.contains("ready")){h.classList.add("ready");document.querySelectorAll("[data-split],[data-reveal],[data-clip]").forEach(function(e){e.classList.add("in")})}},4000)</script>
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?${d.fonts.google}&display=swap">
<style>${tokens(d, accent)}${KIT_CSS}</style>
</head>
<body>
<div class="grain" aria-hidden="true"></div>
<header class="nav"><nav class="nav-pill" aria-label="Main">
  <a class="brand" href="#top"><span class="mark">${esc(plain(s.brand.name).charAt(0).toUpperCase())}</span>${esc(plain(s.brand.name))}</a>
  <div class="nav-links">${s.nav.links.map((l, i) => `<a href="${navHref(l, i)}">${esc(l)}</a>`).join("")}</div>
  <a class="btn btn-primary" href="#contact">${esc(s.nav.cta)}</a>
</nav></header>
<main>
${hero(s, d, accent, o)}

<section class="marquee" aria-label="What we do"><div class="track">${[...s.marquee, ...s.marquee].map((w, i) => `<span${i >= s.marquee.length ? ' aria-hidden="true"' : ""}>${esc(w)}</span>`).join("")}</div></section>

<section class="sec" id="intro"><div class="wrap">
  <p class="kicker" data-reveal${k("intro.kicker")}>${esc(s.intro.kicker)}</p>
  <h2 class="display statement" data-scrub${k("intro.title")}>${rich(s.intro.title)}</h2>
  <div class="statement-body"><p class="lead" data-reveal${k("intro.body")}>${esc(s.intro.body)}</p></div>
</div></section>

${scrollFilm(s, o)}

<section class="sec" id="features"${s.media.film?.kind === "video" ? "" : ' style="padding-top:0"'}><div class="wrap">
  <div class="sec-head"><div><p class="kicker" data-reveal${k("features.kicker")}>${esc(s.features.kicker)}</p><h2 class="display h2" data-split${k("features.title")}>${rich(s.features.title)}</h2></div><p class="lead" data-reveal${k("brand.tagline")}>${esc(s.brand.tagline)}</p></div>
  <div class="bento">
    ${s.features.items
      .map((it, i) =>
        i === 0
          ? `<article class="card big" data-clip data-spot>${media(feature, d, accent, o, "media", d.mode === "dark" ? "aurora" : "mesh", "feature")}<div class="veil"></div><div class="txt"><span class="num">01</span><h3${k(`features.items.${i}.title`)}>${esc(it.title)}</h3><p${k(`features.items.${i}.body`)}>${esc(it.body)}</p></div></article>`
          : `<article class="card${i === 3 ? " wide" : ""}" data-reveal data-spot style="--d:${i * 80}ms"><span class="num">${String(i + 1).padStart(2, "0")}</span><div><h3${k(`features.items.${i}.title`)}>${esc(it.title)}</h3><p${k(`features.items.${i}.body`)}>${esc(it.body)}</p></div></article>`,
      )
      .join("")}
  </div>
</div></section>

${galleryRow(s, d, accent, o)}
<section class="pin" id="process" data-pin data-steps="${s.process.steps.length}" style="height:${Math.max(2, s.process.steps.length) * 90 + 40}svh">
  <div class="pin-stage"><div class="pin-grid">
    <div>
      <p class="kicker"${k("process.kicker")}>${esc(s.process.kicker)}</p>
      <h2 class="display h2"${k("process.title")}>${rich(s.process.title)}</h2>
      <ol class="steps">${s.process.steps.map((st, i) => `<li${i === 0 ? ' class="on"' : ""}><b>${String(i + 1).padStart(2, "0")}</b><span${k(`process.steps.${i}.title`)}>${esc(st.title)}</span></li>`).join("")}</ol>
      <div class="bar"><i></i></div>
    </div>
    <div class="orb">${media({ kind: "shader", preset: d.mode === "dark" ? "silk" : "mesh" }, d, accent, o)}<div class="veil" style="background:color-mix(in srgb,var(--bg) 35%,transparent)"></div>
      <div class="slides">${s.process.steps.map((st, i) => `<div class="slide${i === 0 ? " on" : ""}"><b>${String(i + 1).padStart(2, "0")}</b><p${k(`process.steps.${i}.body`)}>${esc(st.body)}</p></div>`).join("")}</div>
    </div>
  </div></div>
</section>

<section class="sec"><div class="wrap">
  <p class="kicker" data-reveal>In numbers</p>
  <div class="stats">${s.stats.slice(0, 3).map(stat).join("")}</div>
</div></section>

<section class="sec quote" style="padding-top:0"><div class="wrap">
  <blockquote data-split${k("quote.text")}>${rich(s.quote.text)}</blockquote>
  <cite data-reveal><b>${esc(s.quote.name)}</b> · ${esc(s.quote.role)}</cite>
</div></section>

${
  s.faq.length
    ? `<section class="sec" style="padding-top:0"><div class="wrap faq">
  <div><p class="kicker" data-reveal>Questions</p><h2 class="display h2" data-split>Good to <em class="acc">know</em>.</h2></div>
  <div>${s.faq.map((f, i) => `<details${i === 0 ? " open" : ""} data-reveal style="--d:${i * 70}ms"><summary><span${k(`faq.${i}.q`)}>${esc(f.q)}</span><i aria-hidden="true"></i></summary><p${k(`faq.${i}.a`)}>${esc(f.a)}</p></details>`).join("")}</div>
</div></section>`
    : ""
}

<section class="cta" id="contact"><div class="cta-card" data-clip>
  ${media(gallery[2] ?? { kind: "shader", preset: d.backdrop === "mesh" ? "silk" : d.backdrop }, { ...d, glow: ["#08070c", "#2b2140", accent], mode: "dark" }, accent, o, "media", d.backdrop, "gallery.2")}
  <div class="veil"></div>
  <h2 class="display" data-split${k("cta.title")}>${rich(s.cta.title)}</h2>
  <p data-reveal${k("cta.sub")}>${esc(s.cta.sub)}</p>
  <a class="btn" data-magnetic href="${s.contact.email ? "mailto:" + esc(s.contact.email) : "#top"}"><span${k("cta.button")}>${esc(s.cta.button)}</span> <span class="arr">→</span></a>
</div></section>
</main>

<footer class="foot" data-foot><div class="wrap">
  <div class="foot-grid">
    <div><h4>${esc(plain(s.brand.name))}</h4><p>${esc(s.brand.tagline)}.</p></div>
    <div><h4>Visit</h4>${s.contact.address ? `<p>${esc(s.contact.address)}</p>` : ""}${s.contact.hours ? `<p>${esc(s.contact.hours)}</p>` : "<p>By appointment</p>"}</div>
    <div><h4>Contact</h4>${s.contact.email ? `<a href="mailto:${esc(s.contact.email)}">${esc(s.contact.email)}</a>` : ""}${s.contact.phone ? `<a href="tel:${esc(s.contact.phone.replace(/[^+\d]/g, ""))}">${esc(s.contact.phone)}</a>` : ""}</div>
    <div><h4>Explore</h4>${s.nav.links.map((l, i) => `<a href="${navHref(l, i)}">${esc(l)}</a>`).join("")}</div>
  </div>
  <div class="wordmark" style="--n:${(Math.max(4, plain(s.brand.name).length) * (d.display.case === "uppercase" ? 1.3 : 1)).toFixed(1)}" aria-hidden="true">${esc(plain(s.brand.name))}</div>
  <div class="legal"><span>© ${year} ${esc(plain(s.brand.name))}</span>${photoCredits(s)}<a href="#top">Back to top ↑</a></div>
</div></footer>
<script src="${esc(o.runtime)}" defer></script>
</body>
</html>`;
}
