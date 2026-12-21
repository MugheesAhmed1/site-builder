import { LOOK } from "./brief";
import { REAL } from "./cast";
import { DIRECTIONS } from "./directions";
import type { Media, SiteSpec } from "./types";

// Real photographs for a site. Each slot gets a written prompt and short search words; /api/image
// finds a photo on Pixabay or a freely licensed one on Openverse (or makes one with Gemini when that is on). The address is
// the prompt itself, so the same picture is served from the CDN cache every time after the first.

export type Slot = "hero" | "feature" | "detail" | "space" | "closing" | "texture";

const SIZE: Record<Slot, { w: number; h: number; ratio: string }> = {
  hero: { w: 1600, h: 900, ratio: "16:9" },
  feature: { w: 1200, h: 1200, ratio: "1:1" },
  detail: { w: 1200, h: 1200, ratio: "1:1" },
  closing: { w: 1600, h: 900, ratio: "16:9" },
  space: { w: 1200, h: 1500, ratio: "4:5" },
  texture: { w: 1200, h: 1500, ratio: "4:5" },
};

const STYLE =
  "Authentic editorial photograph, shot on a full-frame camera with a 35mm lens, natural light, true-to-life colours and materials, subtle film grain, shallow depth of field. Photorealistic, not an illustration, not 3D, not cartoon. No text, no letters, no logos, no watermark.";

/** The prompt for one slot, from what the director wrote about the business and the look. */
export function slotPrompt(spec: SiteSpec, slot: Slot): string {
  const d = DIRECTIONS[spec.direction];
  const light = d.mode === "dark" ? "Low-key, moody lighting with deep shadows and a warm highlight; generous dark negative space in the upper half for a headline." : "Bright, airy, soft daylight; calm composition with clean negative space.";
  const subject = spec.look.photo;
  const place = spec.city ? ` in ${spec.city}` : "";
  const what =
    slot === "hero"
      ? `A wide establishing shot for ${spec.brand.name}, a ${subject}${place}.`
      : slot === "feature"
        ? `A close, tactile detail shot that shows the work of a ${subject}: hands, tools or materials in use.`
        : slot === "detail"
          ? `A quiet still life or interior detail that captures the feeling of a ${subject}.`
          : slot === "space"
            ? `The place itself: the room, counter, studio or setting of a ${subject}, shot as an architectural interior with depth.`
            : slot === "texture"
              ? `An abstract close-up of the materials and textures of a ${subject}, beautiful enough to frame.`
              : `An atmospheric wide shot of people enjoying the result of a ${subject}, seen from behind or at a distance, faces not in focus.`;
  return `${what} Mood: ${spec.look.mood}. ${light} ${STYLE}`;
}

/** Footage searches per business: what moves on screen, not what sits on a table. */
const FOOTAGE: Record<string, string[]> = {
  food: ["chef cooking", "kitchen fire cooking", "restaurant dining"],
  beauty: ["hair salon", "spa relaxation", "makeup artist"],
  fitness: ["gym workout", "boxing training", "running athlete"],
  health: ["doctor patient", "medical care", "hospital"],
  dentist: ["dentist", "dental clinic", "smile"],
  hospital: ["hospital", "doctor patient", "medical team"],
  agency: ["creative team office", "design studio", "office team"],
  consulting: ["business meeting", "city skyline", "office"],
  photo: ["photographer camera", "camera lens", "photoshoot"],
  property: ["modern house", "luxury home interior", "architecture"],
  hotel: ["hotel room", "resort pool", "beach sunset"],
  product: ["technology abstract", "smartphone", "digital network"],
  shop: ["fashion", "shopping", "clothing store"],
  nonprofit: ["volunteers", "community", "children smiling"],
  events: ["wedding", "concert crowd", "party lights"],
  creator: ["filming camera", "studio lights", "podcast"],
  law: ["office", "library books", "city buildings"],
  school: ["students classroom", "learning", "university campus"],
  trades: ["carpenter", "construction worker", "workshop tools"],
  auto: ["car driving", "sports car", "car night city"],
  pets: ["dog playing", "puppy", "cat"],
  portfolio: ["ink in water", "abstract motion", "light"],
  general: ["abstract light", "city timelapse", "nature"],
};

/** Search words for a clip; `pick` turns through the searches. A line that names an animal or
 * figure we have ("whale-watching tours") films that first, in real footage; then the business's. */
export function footageWords(spec: Pick<SiteSpec, "business" | "kind"> & { query?: string; clips?: string[] }, pick = 0): string {
  const named = REAL.find((x) => x.named.test(spec.query ?? ""));
  const list = [...(spec.clips ?? []), ...(named ? [named.film] : []), ...(FOOTAGE[spec.kind === "portfolio" ? "portfolio" : spec.business] ?? FOOTAGE.general)];
  return list[pick % list.length];
}

const SLOTS: Slot[] = ["hero", "feature", "detail", "space", "closing", "texture"];

/** Short search words for a real photograph of the business, when one has to be found, not made. */
export function searchWords(spec: SiteSpec): string {
  const base = LOOK[spec.kind === "portfolio" ? "portfolio" : spec.business]?.photo ?? spec.look.photo;
  return base
    .replace(/\b(warm|soft|natural|dramatic|studio|golden|light|hour|dusk|view|interior)\b/gi, " ")
    .replace(/\s+/g, " ")
    .trim()
    .split(" ")
    .slice(0, 3)
    .join(" ");
}

export function imageUrl(prompt: string, slot: Slot, seed: number, words = ""): string {
  const s = SIZE[slot];
  const q = new URLSearchParams({ p: prompt, r: s.ratio, w: String(s.w), h: String(s.h), s: String(seed) });
  if (words) {
    q.set("q", words);
    q.set("k", String(SLOTS.indexOf(slot)));
    q.set("v", "3");
  }
  return `/api/image?${q.toString()}`;
}

/** Gives a spec real photographs in every picture slot, keeping any the person chose. */
export function withPhotos(spec: SiteSpec): SiteSpec {
  const make = (slot: Slot, alt: string): Media => ({ kind: "image", src: imageUrl(slotPrompt(spec, slot), slot, spec.seed, searchWords(spec)), alt });
  const keep = (m: Media | undefined) => m && m.kind !== "shader" && (m.kind === "model" || !m.src.startsWith("/api/image"));
  return {
    ...spec,
    media: {
      hero: keep(spec.media.hero) ? spec.media.hero : make("hero", `${spec.brand.name}`),
      feature: keep(spec.media.feature) ? spec.media.feature : make("feature", `The work at ${spec.brand.name}`),
      gallery: [make("detail", `Inside ${spec.brand.name}`), make("space", `The space at ${spec.brand.name}`), make("closing", `People at ${spec.brand.name}`), make("texture", `Details at ${spec.brand.name}`)],
    },
  };
}

/** Takes the pictures out again (the person can choose light and motion only). */
export function withoutPhotos(spec: SiteSpec): SiteSpec {
  return { ...spec, media: { hero: { kind: "shader", preset: DIRECTIONS[spec.direction].backdrop }, gallery: [] } };
}

export const hasPhotos = (spec: SiteSpec) => spec.media.hero.kind === "image" || spec.media.gallery.some((m) => m.kind === "image");
