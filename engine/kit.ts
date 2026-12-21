import type { Direction } from "./directions";
import type { BackdropId, Media, SiteSpec, Stat } from "./types";

// Shared pieces of the renderer: escaping, the media slot, credits, stats. engine/openings.ts and
// engine/sections.ts build the page from these; engine/render.ts puts it together.

export interface RenderOptions {
  /** Where runtime.js lives: "/engine/runtime.js" in the builder, "./runtime.js" in a download. */
  runtime: string;
  /** Prefix for relative media URLs (the preview frame has no origin of its own). */
  origin?: string;
  /** Rewrites a media URL, so a download can point at its own copies. */
  mapSrc?: (src: string) => string;
}

/** Everything a part of the page needs to render itself. */
export interface Ctx {
  s: SiteSpec;
  d: Direction;
  accent: string;
  o: RenderOptions;
}

export const esc = (s: unknown) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

/** Escapes, then turns *words* into the accent face. */
export function rich(s: string): string {
  return esc(s).replace(/\*([^*]+)\*/g, '<em class="acc">$1</em>');
}
export const plain = (s: string) => String(s ?? "").replace(/\*/g, "");

/** Marks text the person can edit in place (Maker's edit mode); the path points into the spec. */
export const k = (path: string) => ` data-k="${path}"`;

export function srcOf(o: RenderOptions, s: string): string {
  const mapped = o.mapSrc ? o.mapSrc(s) : s;
  return esc(mapped.startsWith("/") && o.origin ? o.origin + mapped : mapped);
}

/** One picture slot: a backdrop that plays while a photo or clip loads (and stays if it fails),
 * a 3D object, or the backdrop alone. */
export function media(m: Media | undefined, c: Ctx, cls = "media", fallback: BackdropId = c.d.backdrop, slot = "", extra = ""): string {
  const { d, accent, o } = c;
  const at = (slot ? ` data-slot="${slot}"` : "") + extra;
  const preset = m?.kind === "shader" ? m.preset : fallback;
  const canvas = (standby: boolean) =>
    `<canvas data-backdrop="${preset}" data-colors="${[d.glow[0], d.glow[1], accent].join(",")}"${standby ? " data-standby" : ""} aria-hidden="true"></canvas>`;
  if (m?.kind === "image")
    return `<div class="${cls}"${at}>${canvas(true)}<img src="${srcOf(o, m.src)}" alt="${esc(m.alt)}" decoding="async" data-drift onload="this.classList.add('ok')" onerror="this.remove()"></div>`;
  // A living photo: the photo shows at once; the runtime draws it again in WebGL over the top, with
  // a camera that moves through it (engine/runtime/living.ts).
  if (m?.kind === "living") {
    const [fx, fy] = m.focus ?? [0.5, 0.5];
    // A photo made in the builder's browser ("made:<id>") gets its address from the runtime.
    const made = m.src.startsWith("made:");
    return `<div class="${cls} living"${at} data-living data-src="${srcOf(o, m.src)}" data-depth="${srcOf(o, m.depth)}" data-focus="${fx},${fy}"${m.tint ? ` data-tint="${esc(m.tint)}"` : ""}>${canvas(true)}<img${made ? "" : ` src="${srcOf(o, m.src)}"`} alt="${esc(m.alt)}" crossorigin="anonymous" decoding="async" style="object-position:${Math.round(fx * 100)}% ${Math.round(fy * 100)}%" onload="this.classList.add('ok')" onerror="this.remove()"><canvas class="lv" aria-hidden="true"></canvas></div>`;
  }
  // A 3D object turns over the backdrop; model.js draws it. "center" and "poster" frames keep it off the headline.
  if (m?.kind === "model") {
    const frame = d.hero === "center" || d.hero === "poster" ? d.hero : "box";
    return `<div class="${cls} has-model">${canvas(false)}<canvas class="model" data-model="${srcOf(o, m.src)}" data-frame="${frame}" role="img" aria-label="${esc(m.alt)}"></canvas></div>`;
  }
  if (m?.kind === "video")
    return `<div class="${cls}"${at}>${canvas(true)}<video src="${srcOf(o, m.src)}"${m.poster ? ` poster="${srcOf(o, m.poster)}"` : ""} autoplay muted loop playsinline aria-label="${esc(m.alt)}" onloadeddata="this.classList.add('ok')" onerror="this.remove()"></video></div>`;
  return `<div class="${cls}"${at}>${canvas(false)}</div>`;
}

export function credit(m: Media | undefined): string {
  if (!m || m.kind === "shader" || !m.credit) return "";
  return `<a class="credit" href="${esc(m.creditUrl ?? "#")}" target="_blank" rel="noopener">${esc(m.credit)}</a>`;
}

/** Every photograph's licence credit, in one quiet line in the footer. */
export function photoCredits(s: SiteSpec, extra: Media[] = []): string {
  const all = [s.media.hero, s.media.feature, ...s.media.gallery, s.media.film, ...(s.media.scenes ?? []), ...extra].filter((m): m is Exclude<Media, { kind: "shader" }> => !!m && m.kind !== "shader" && !!m.credit);
  const seen = new Set<string>();
  const unique = all.filter((m) => !seen.has(m.credit!) && seen.add(m.credit!));
  if (!unique.length) return "";
  return `<span class="credits">${unique.map((m) => `<a href="${esc(m.creditUrl ?? "#")}" target="_blank" rel="noopener">${esc(m.credit!)}</a>`).join(" · ")}</span>`;
}

export const isNum = (v: string) => /^\d+(\.\d+)?$/.test(v.trim());

export function stat(s: Stat, i: number): string {
  return `<div data-reveal style="--d:${i * 90}ms"><b${isNum(s.value) ? ` data-count="${esc(s.value)}"` : ""}>${esc(s.value)}</b><span>${esc(s.label)}</span></div>`;
}

/** Splits words into n lines of about equal length. */
export function balance(words: string[], n: number): string[][] {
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

/** The primary and secondary buttons of an opening. */
export function actions(s: SiteSpec, delay = 500, cls = "actions"): string {
  return `<div class="${cls}" data-reveal style="--d:${delay}ms"><a class="btn btn-primary" data-magnetic href="#contact"><span${k("hero.cta")}>${esc(s.hero.cta)}</span> <span class="arr">→</span></a>${s.hero.cta2 ? `<a class="btn btn-ghost" href="${s.hero.cta2 ? "#features" : "#top"}"><span${k("hero.cta2")}>${esc(s.hero.cta2)}</span></a>` : ""}</div>`;
}

/** A picture for a slot that should not repeat the opening: gallery first, then the feature. */
export function pictureFor(s: SiteSpec, i: number): Media | undefined {
  const pics = [...s.media.gallery, s.media.feature].filter((m): m is Media => !!m && (m.kind === "image" || m.kind === "video"));
  return pics.length ? pics[i % pics.length] : undefined;
}
