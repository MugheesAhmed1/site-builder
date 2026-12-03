import { LIBRARY, type Shot } from "./living-library";
import type { Media, SiteSpec } from "./types";

// Living photos: real, freely licensed photographs (CC0, public domain or CC BY), each sharpened
// 2x by a free upscaler (Swin2SR) and given a depth map by a free depth model (Depth Anything V2
// Small), both run once by scripts/make-living.mjs. The runtime (engine/runtime/living.ts) moves a
// camera through them, so the opening plays like a film shot on location. motionsites makes its
// openings with paid AI photo and video models; this is the free way to the same feel.
//
// Animals the owner names ("whale-watching tours") open on that animal. Everything else gets a
// place or trade that suits the business (a café, a workshop, a resort pool).

export type { Shot } from "./living-library";
export const LIVING: Shot[] = LIBRARY;

/** The animal a line names, if we have a living photo of it. */
export function livingNamed(line: string): Shot | undefined {
  return LIVING.find((x) => x.star && x.named?.test(line));
}

/** True when the line names an animal we have a living photo of. */
export const namesLiving = (line: string) => !!livingNamed(line);

/** The living photos that suit a site, best first: the animal it names, the place or trade its
 * words name, then the ones filed under its business, then the open landscapes. */
export function livingFor(spec: Pick<SiteSpec, "business" | "kind"> & { query?: string }): Shot[] {
  const line = spec.query ?? "";
  const business = spec.kind === "portfolio" ? "portfolio" : spec.business;
  const out: Shot[] = [];
  const add = (x: Shot | undefined) => x && !out.includes(x) && out.push(x);
  add(livingNamed(line));
  for (const x of LIVING) if (x.named?.test(line) || x.about?.test(line)) add(x);
  for (const x of LIVING) if (x.fits.includes(business)) add(x);
  for (const x of LIVING) if (x.fits.includes("general")) add(x);
  return out;
}

/** The living photo a site opens on: the one chosen, else the best fit for its line. Sites of
 * the same trade with no subject of their own turn through their trade's photos by seed. */
export function livingOf(spec: SiteSpec): Shot {
  const chosen = spec.living && LIVING.find((x) => x.id === spec.living);
  if (chosen) return chosen;
  const list = livingFor(spec);
  const line = spec.query ?? "";
  const named = list.filter((x) => x.named?.test(line) || x.about?.test(line));
  if (named.length) return named[0];
  return list.length ? list[Math.abs(Math.floor(spec.seed)) % Math.min(list.length, 3)] : LIVING[0];
}

export function livingMedia(x: Shot): Media {
  return { kind: "living", src: x.src, depth: x.depth, alt: x.name, focus: x.focus, tint: x.tint, credit: x.credit, creditUrl: x.creditUrl };
}

/** The next photo in the list, for the "Next photo" button. */
export function nextLiving(spec: SiteSpec): SiteSpec {
  const list = livingFor(spec);
  // From the owner's own living photo, back to the library's first.
  if (spec.media.hero.kind === "living") return { ...spec, living: livingOf(spec).id, media: { ...spec.media, hero: { kind: "shader", preset: "silk" } } };
  const at = list.findIndex((x) => x.id === livingOf(spec).id);
  return { ...spec, living: list[(at + 1) % list.length].id };
}

/** What the opening shows: the Living layout opens on a living photo (the owner's own when the
 * hero already is one), every other layout on the hero the site has. */
export function heroOf(spec: SiteSpec, layout: string): Media {
  if (layout !== "living" || spec.media.hero.kind === "living") return spec.media.hero;
  return livingMedia(livingOf(spec));
}
