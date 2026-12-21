import { starMedia, starOf } from "./cast";
import { DIRECTIONS, TEMPO, accentFor, themed, type Direction } from "./directions";
import { esc, photoCredits, plain, srcOf, type Ctx, type RenderOptions } from "./kit";
import { LAYOUTS, isLayout, layoutFor, type LayoutId, type SectionId } from "./layouts";
import { heroOf } from "./living";
import { opening } from "./openings";
import { SECTION_IDS, section } from "./sections";
import { LAYOUT_CSS } from "./layout-styles";
import { KIT_CSS } from "./styles";
import type { SiteSpec } from "./types";

export { rich } from "./kit";
export type { RenderOptions } from "./kit";

// One renderer: a site spec in, one finished HTML page out. The builder's preview frame and the
// download both use this, so there is nothing to keep in step. Text is escaped everywhere; the
// only markup that comes from the spec is the *accent* marker.
//
// The page is the layout's opening (engine/openings.ts) and then the layout's sections in its
// order (engine/sections.ts), dressed in the direction's look.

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

/** The layout a spec uses: its own, or the one that fits its business. */
export function layoutOf(spec: SiteSpec): LayoutId {
  return isLayout(spec.layout) ? spec.layout : layoutFor(spec.business, spec.kind, spec.seed);
}

/** Where each nav link goes: the first section of its kind the layout has, else the top. */
function navTargets(sections: SectionId[]): string[] {
  const has = new Set(sections.map((x) => SECTION_IDS[x]).filter(Boolean));
  const first = (...ids: string[]) => "#" + (ids.find((id) => has.has(id)) ?? "top");
  return [first("intro", "voices", "inside", "numbers"), first("features"), first("process", "inside", "faq", "numbers", "film"), "#contact"];
}

/** The sections after the opening: the person's own order when they changed it, else the layout's. */
export function sectionsOf(spec: SiteSpec): SectionId[] {
  const layout = LAYOUTS[layoutOf(spec)];
  const own = (spec.sections ?? []).filter((x, i, all) => x in SECTION_IDS && (x !== "finale" || !!layout.three) && all.indexOf(x) === i);
  return own.length ? own : layout.sections;
}

export function renderSite(spec: SiteSpec, o: RenderOptions): string {
  // A site with its own theme (made from a build prompt) wears its colours and faces.
  const d = themed(DIRECTIONS[spec.direction] ?? DIRECTIONS.nocturne, spec.theme);
  const accent = accentFor(d, spec.theme && !spec.accent ? 0 : spec.seed, spec.accent);
  const layout = LAYOUTS[layoutOf(spec)];
  // The Living layout opens on a living photo (engine/living.ts).
  const s: SiteSpec = layout.id === "living" ? { ...spec, media: { ...spec.media, hero: heroOf(spec, layout.id) } } : spec;
  const c: Ctx = { s, d, accent, o };
  // The film needs footage; without it the next section moves up.
  const sections = sectionsOf(s).filter((x) => x !== "film" || s.media.film?.kind === "video");
  const targets = navTargets(sections);
  // A 3D layout: one model in a fixed canvas, and each section says where it stands.
  const three = layout.three;
  const star = three ? starOf(s) : null;
  const stageCanvas = star
    ? `<canvas class="stage3d" data-stage="${layout.id}" data-model="${srcOf(o, star.src)}"${star.anims ? ` data-anims="${esc(JSON.stringify(star.anims))}"` : ""}${star.side ? ' data-turn="side"' : ""} data-tempo="${TEMPO[d.id] ?? "calm"}" data-accent="${accent}" data-mode="${d.mode}" aria-hidden="true"></canvas>`
    : "";
  const posed = (html: string, id: SectionId) => {
    const pose = three?.poses[id];
    const side = three?.sides?.[id];
    return pose ? html.replace(/^<section /, `<section data-pose="${pose}" data-beat="${id}"${side ? ` data-side="${side}"` : ""} `) : html;
  };
  const navHref = (_: string, i: number) => targets[i] ?? "#top";
  const year = new Date().getFullYear();
  const title = `${plain(s.brand.name)} | ${plain(s.brand.tagline)}`;

  return `<!doctype html>
<html lang="en" data-dir="${d.id}" data-mode="${d.mode}" data-layout="${layout.id}">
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
<style>${tokens(d, accent)}${KIT_CSS}${LAYOUT_CSS}</style>
</head>
<body>
<div class="grain" aria-hidden="true"></div>${stageCanvas}
<header class="nav"><nav class="nav-pill" aria-label="Main">
  <a class="brand" href="#top"><span class="mark">${esc(plain(s.brand.name).charAt(0).toUpperCase())}</span>${esc(plain(s.brand.name))}</a>
  <div class="nav-links">${s.nav.links.map((l, i) => `<a href="${navHref(l, i)}">${esc(l)}</a>`).join("")}</div>
  <a class="btn btn-primary" href="#contact">${esc(s.nav.cta)}</a>
</nav></header>
<main>
${three ? opening(layout.id, c).replace(/^<section /, `<section data-pose="${layout.id === "orbit" ? "orbit-hero" : "hero"}" `) : opening(layout.id, c)}

${sections.map((x, i) => posed(section(x, c, i === 0), x)).join("\n\n")}
</main>

<footer class="foot" data-foot${three ? ' data-pose="away"' : ""}><div class="wrap">
  <div class="foot-grid">
    <div><h4>${esc(plain(s.brand.name))}</h4><p>${esc(s.brand.tagline)}.</p></div>
    <div><h4>Visit</h4>${s.contact.address ? `<p>${esc(s.contact.address)}</p>` : ""}${s.contact.hours ? `<p>${esc(s.contact.hours)}</p>` : "<p>By appointment</p>"}</div>
    <div><h4>Contact</h4>${s.contact.email ? `<a href="mailto:${esc(s.contact.email)}">${esc(s.contact.email)}</a>` : ""}${s.contact.phone ? `<a href="tel:${esc(s.contact.phone.replace(/[^+\d]/g, ""))}">${esc(s.contact.phone)}</a>` : ""}</div>
    <div><h4>Explore</h4>${s.nav.links.map((l, i) => `<a href="${navHref(l, i)}">${esc(l)}</a>`).join("")}</div>
  </div>
  <div class="wordmark" style="--n:${(Math.max(4, plain(s.brand.name).length) * (d.display.case === "uppercase" ? 1.3 : 1)).toFixed(1)}" aria-hidden="true">${esc(plain(s.brand.name))}</div>
  <div class="legal"><span>© ${year} ${esc(plain(s.brand.name))}</span>${photoCredits(s, star ? [starMedia(star)] : [])}<a href="#top">Back to top ↑</a></div>
</div></footer>
<script src="${esc(o.runtime)}" defer></script>
</body>
</html>`;
}

