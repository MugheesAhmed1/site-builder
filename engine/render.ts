import { DIRECTIONS, accentFor, themed, type Direction } from "./directions";
import { esc, plain, srcOf, type Ctx, type RenderOptions } from "./kit";
import { LAYOUTS, type SectionId } from "./layouts";
import { layoutOf, opening } from "./openings";
import { SECTION_IDS, section } from "./sections";
import { LAYOUT_CSS } from "./layout-styles";
import { LAYOUT_MORE_CSS } from "./layout-styles-more";
import { SECTION_MORE_CSS } from "./section-styles";
import { ART_CSS } from "./art";
import { KIT_CSS } from "./styles";
import { seoHead } from "./seo-head";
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
const isHex = (h: string) => /^#[0-9a-f]{6}$/i.test(h);
/** Relative luminance (WCAG). */
function lumOf(hex: string): number {
  const [r, g, b] = hexToRgb(hex).map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
const ratioOf = (a: string, b: string) => {
  const [x, y] = [lumOf(a), lumOf(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
};
const mixOf = (a: string, b: string, t: number) =>
  "#" + hexToRgb(a).map((v, i) => Math.round(v + (hexToRgb(b)[i] - v) * t).toString(16).padStart(2, "0")).join("");
/** A colour moved towards `to` in small steps until it reads on `bg` at the given contrast. */
function readable(hex: string, bg: string, to: string, need: number): string {
  if (!isHex(hex) || !isHex(bg) || !isHex(to)) return hex;
  let out = hex;
  for (let t = 0.1; ratioOf(out, bg) < need && t <= 1.001; t += 0.1) out = mixOf(hex, to, t);
  return out;
}

/** Black or white text on a colour, whichever has the higher contrast. */
function onColor(hex: string): string {
  return lumOf(hex) > 0.179 ? "#0b0b0b" : "#ffffff";
}

function tokens(d: Direction, accent: string): string {
  const c = d.colors;
  // Quiet text still reads (5:1 on the page, so 4.5:1 on its cards) and accent words stay clear (3.2:1, large type),
  // whatever page colour the site's theme brings.
  const muted = readable(c.muted, c.bg, c.ink, 5);
  const accInk = isHex(accent) && isHex(c.bg) ? readable(d.mode === "dark" ? mixOf(accent, "#ffffff", 0.3) : accent, c.bg, isHex(c.ink) ? c.ink : d.mode === "dark" ? "#ffffff" : "#000000", 3.2) : d.mode === "dark" ? `color-mix(in srgb, ${accent} 70%, #fff)` : accent;
  return `:root{--bg:${c.bg};--surface:${c.surface};--ink:${c.ink};--muted:${muted};--line:${c.line};--line-strong:${d.mode === "dark" ? "rgba(255,255,255,.18)" : "rgba(0,0,0,.2)"};--accent:${accent};--on-accent:${onColor(accent)};--acc-ink:${accInk};--r:${d.radius}px;--f-display:"${d.fonts.display}";--f-accent:"${d.fonts.accent}";--f-body:"${d.fonts.body}";--f-mono:"${d.fonts.mono}";--d-weight:${d.display.weight};--d-track:${d.display.tracking};--d-lead:${d.display.leading};--d-case:${d.display.case};--grain:${d.mode === "dark" ? 0.06 : 0.035};color-scheme:${d.mode}}`;
}

export { layoutOf };

/** Where each nav link goes: the first section of its kind the layout has, else the top. */
function navTargets(sections: SectionId[]): string[] {
  const has = new Set(sections.map((x) => SECTION_IDS[x]).filter(Boolean));
  const first = (...ids: string[]) => "#" + (ids.find((id) => has.has(id)) ?? "top");
  return [first("intro", "voices", "inside", "numbers"), first("features"), first("process", "inside", "faq", "numbers", "film"), "#contact"];
}

/** The sections after the opening: the person's own order when they changed it, else the layout's. */
export function sectionsOf(spec: SiteSpec): SectionId[] {
  const layout = LAYOUTS[layoutOf(spec)];
  const own = (spec.sections ?? []).filter((x, i, all) => x in SECTION_IDS && all.indexOf(x) === i);
  return own.length ? own : layout.sections;
}

export function renderSite(spec: SiteSpec, o: RenderOptions): string {
  // A site with its own theme (made from a build prompt) wears its colours and faces.
  const d = themed(DIRECTIONS[spec.direction] ?? DIRECTIONS.nocturne, spec.theme);
  const accent = accentFor(d, spec.theme && !spec.accent ? 0 : spec.seed, spec.accent);
  const layout = LAYOUTS[layoutOf(spec)];
  const s = spec;
  const c: Ctx = { s, d, accent, o };
  // The scroll clip needs footage; without it the next section moves up.
  // The 3D explorer needs a subject: ours (studio) or the person's own model.
  const sections = sectionsOf(s).filter((x) => (x !== "film" || s.media.film?.kind === "video") && (x !== "explore" || !!(s.studio || s.model)));
  const targets = navTargets(sections);
  const navHref = (_: string, i: number) => targets[i] ?? "#top";
  const year = new Date().getFullYear();

  return `<!doctype html>
<html lang="en" data-dir="${d.id}" data-mode="${d.mode}" data-layout="${layout.id}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
${seoHead(s, { accent, onAccent: onColor(accent), mapSrc: o.mapSrc })}
<meta name="theme-color" content="${d.colors.bg}">
<script>document.documentElement.classList.add("js");setTimeout(function(){var h=document.documentElement;if(!h.classList.contains("ready")){h.classList.add("ready");document.querySelectorAll("[data-split],[data-reveal],[data-clip]").forEach(function(e){e.classList.add("in")})}},4000)</script>
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?${d.fonts.google}&display=swap">
<style>${tokens(d, accent)}${KIT_CSS}${LAYOUT_CSS}${SECTION_MORE_CSS}${ART_CSS}${LAYOUT_MORE_CSS}</style>
</head>
<body>
<div class="grain" aria-hidden="true"></div>
<a class="skip" href="#content">Skip the film</a>
<header class="nav"><nav class="nav-pill" aria-label="Main">
  <a class="brand" href="#top"><span class="mark">${esc(plain(s.brand.name).charAt(0).toUpperCase())}</span>${esc(plain(s.brand.name))}</a>
  <div class="nav-links">${s.nav.links.map((l, i) => `<a href="${navHref(l, i)}">${esc(l)}</a>`).join("")}</div>
  <a class="btn btn-primary" href="#contact">${esc(s.nav.cta)}</a>
  <button class="nav-menu" type="button" aria-expanded="false" aria-controls="nav-sheet"><span>Menu</span><i aria-hidden="true"></i></button>
</nav></header>
<div class="nav-sheet" id="nav-sheet" inert>
  <nav aria-label="Menu">${s.nav.links.map((l, i) => `<a class="ns-link" href="${navHref(l, i)}" style="--i:${i}"><b>${String(i + 1).padStart(2, "0")}</b>${esc(l)}</a>`).join("")}</nav>
  <a class="btn btn-primary" href="#contact" style="--i:${s.nav.links.length}">${esc(s.nav.cta)} <span class="arr">→</span></a>
  ${s.contact.email || s.contact.phone ? `<p class="ns-foot">${[s.contact.email, s.contact.phone].filter(Boolean).map(esc).join(" · ")}</p>` : ""}
</div>
<main>
${opening(c)}
<div id="content" tabindex="-1"></div>
${sections.map((x, i) => section(x, c, i === 0)).join("\n\n")}
</main>

<footer class="foot" data-foot><div class="wrap">
  <div class="foot-grid">
    <div><h2>${esc(plain(s.brand.name))}</h2><p>${esc(s.brand.tagline)}.</p></div>
    ${s.contact.address || s.contact.hours
      ? `<div><h2>Visit</h2>${s.contact.address ? `<p>${esc(s.contact.address)}</p>` : ""}${s.contact.hours ? `<p>${esc(s.contact.hours)}</p>` : "<p>By appointment</p>"}</div>`
      : "<div><h2>Online</h2><p>Wherever you are</p><p>Replies within a day</p></div>"}
    <div><h2>Contact</h2>${s.contact.email ? `<a href="mailto:${esc(s.contact.email)}">${esc(s.contact.email)}</a>` : ""}${s.contact.phone ? `<a href="tel:${esc(s.contact.phone.replace(/[^+\d]/g, ""))}">${esc(s.contact.phone)}</a>` : ""}</div>
    <div><h2>Explore</h2>${s.nav.links.map((l, i) => `<a href="${navHref(l, i)}">${esc(l)}</a>`).join("")}</div>
  </div>
  <div class="wordmark" style="--n:${(Math.max(4, plain(s.brand.name).length) * (d.display.case === "uppercase" ? 1.3 : 1)).toFixed(1)}" aria-hidden="true">${esc(plain(s.brand.name))}</div>
  <div class="legal"><span>© ${year} ${esc(plain(s.brand.name))}</span><a href="#top">Back to top ↑</a></div>
</div></footer>
<script src="${esc(o.runtime)}" defer></script>
</body>
</html>`;
}

