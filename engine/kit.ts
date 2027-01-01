import type { Direction } from "./directions";
import type { BackdropId, Media, SiteSpec, Stat } from "./types";
import { UPRIGHT } from "./runtime/upright";

// Shared pieces of the renderer: escaping, the media slot, stats. engine/openings.ts and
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

/** One picture slot: a backdrop that plays while the person's photo, clip or 3D scene loads (and
 * stays if it fails), or the backdrop alone. A file kept in this browser ("local:<id>") that the
 * render has no address for is marked data-local; the preview's runtime fills it in when the
 * maker sends the file (engine-files). A 3D scene is its own page in a frame; it hears the scroll. */
export function media(m: Media | undefined, c: Ctx, cls = "media", fallback: BackdropId = c.d.backdrop, slot = "", extra = ""): string {
  const { d, accent, o } = c;
  const pic = m?.kind === "image" || m?.kind === "video" ? m : undefined;
  const places = (f: number[]) => f.map((v) => +v.toFixed(3)).join(",");
  // A library film's upright version, for screens held upright (runtime/upright.ts).
  const tall = pic?.tall && !(o.mapSrc ? o.mapSrc(pic.src) : pic.src).startsWith("local:") ? pic.tall : undefined;
  const fx = (pic?.focus?.length ? ` data-fx="${places(pic.focus)}"` : "") + (tall?.focus?.length ? ` data-fx-tall="${places(tall.focus)}"` : "");
  const at = (slot ? ` data-slot="${slot}"` : "") + fx + extra;
  const preset = m?.kind === "shader" ? m.preset : fallback;
  const canvas = (standby: boolean) =>
    `<canvas data-backdrop="${preset}" data-colors="${[d.glow[0], d.glow[1], accent].join(",")}"${standby ? " data-standby" : ""} aria-hidden="true"></canvas>`;
  if (!m || m.kind === "shader") return `<div class="${cls}"${at}>${canvas(false)}</div>`;
  const mapped = o.mapSrc ? o.mapSrc(m.src) : m.src;
  const src = mapped.startsWith("local:") ? ` data-local="${esc(mapped.slice(6))}"` : ` src="${srcOf({ ...o, mapSrc: undefined }, mapped)}"`;
  if (tall && m.kind === "image") {
    const [wide, up] = [srcOf(o, m.src), srcOf(o, tall.src)];
    return `<div class="${cls}"${at}>${canvas(true)}<img src="${wide}" data-wide="${wide}" data-tall="${up}" alt="${esc(m.alt)}" decoding="async" data-drift onload="this.classList.add('ok')" onerror="this.remove()"></div>`;
  }
  if (tall && m.kind === "video") {
    // The <video> picks its file by the screen's shape as it loads, so a phone never fetches both.
    const [wide, up] = [srcOf(o, m.src), srcOf(o, tall.src)];
    const posters = m.poster ? ` poster="${srcOf(o, m.poster)}" data-poster-wide="${srcOf(o, m.poster)}"` + (tall.poster ? ` data-poster-tall="${srcOf(o, tall.poster)}"` : "") : "";
    return `<div class="${cls}"${at}>${canvas(true)}<video data-wide="${wide}" data-tall="${up}"${posters} autoplay muted loop playsinline aria-label="${esc(m.alt)}" onloadeddata="this.classList.add('ok')" onerror="this.remove()"><source media="${UPRIGHT}" src="${up}"><source src="${wide}"></video></div>`;
  }
  if (m.kind === "image") return `<div class="${cls}"${at}>${canvas(true)}<img${src} alt="${esc(m.alt)}" decoding="async" data-drift onload="this.classList.add('ok')" onerror="this.remove()"></div>`;
  if (m.kind === "video")
    return `<div class="${cls}"${at}>${canvas(true)}<video${src}${m.poster ? ` poster="${srcOf(o, m.poster)}"` : ""} autoplay muted loop playsinline aria-label="${esc(m.alt)}" onloadeddata="this.classList.add('ok')" onerror="this.remove()"></video></div>`;
  return `<div class="${cls} has-scene"${at}>${canvas(true)}<iframe class="scene3d"${src} title="${esc(m.alt)}" sandbox="allow-scripts" loading="lazy" tabindex="-1" onload="this.classList.add('ok')"></iframe></div>`;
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
  const pics = [...s.media.gallery, s.media.feature].filter((m): m is Media => !!m && m.kind !== "shader");
  return pics.length ? pics[i % pics.length] : undefined;
}

/** The person's own 3D model on a 3D element: its address, or data-local for a file kept in this
 * browser (the runtime hands it over, runtime/subject.ts modelOf). Empty when there is none. */
export function modelAttrs(c: Ctx): string {
  const m = c.s.model;
  if (!m?.src) return "";
  const own = c.o.mapSrc ? c.o.mapSrc(m.src) : m.src;
  return own.startsWith("local:") ? ` data-model="" data-local="${esc(own.slice(6))}"` : ` data-model="${srcOf({ ...c.o, mapSrc: undefined }, own)}"`;
}
