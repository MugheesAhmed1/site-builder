import { OBJECTS } from "./objects";
import type { SculptSpec } from "./sculpt";
import type { Media, SiteSpec } from "./types";

// The cast: the 3D models a whole page can be built around (layouts "stage" and "orbit"). Animated
// characters wave when the page opens and cheer at the call to action; realistic objects (a car, a
// sneaker, a watch) turn in studio light. All come from the cleared library (public/assets/3d,
// licences in docs/assets/3d-licences.json). engine/runtime/stage.ts plays them.

export interface Star {
  id: string;
  name: string;
  src: string;
  /** Animation clip names, for models that have them. */
  anims?: { idle: string; hello?: string; yes?: string };
  credit?: string;
  creditUrl?: string;
  /** An AI-sculpted mascot, built from its part tree instead of a file. */
  sculpt?: SculptSpec;
}

/** The id of the site's own AI-sculpted mascot. */
export const MASCOT = "sculpt";
const mascotOf = (spec: SculptSpec): Star => ({ id: MASCOT, name: spec.subject, src: "", sculpt: spec, anims: { idle: "idle", hello: "hello", yes: "yes" } });

/** The id of the model made from the owner's photo (Photo to 3D). */
export const PHOTO = "photo";
/** Where a model made in this browser is found: the preview asks the builder for its bytes, the
 * download packs it as a file (engine/export.ts). */
export const MADE = "made:";
const photoOf = (p: NonNullable<SiteSpec["photo3d"]>): Star => ({ id: PHOTO, name: p.name, src: MADE + p.id, credit: p.credit });

const c = (id: string, name: string, anims?: Star["anims"], credit?: string, creditUrl?: string): Star => ({
  id,
  name,
  src: `/assets/3d/character/${id}.glb`,
  ...(anims ? { anims } : {}),
  ...(credit ? { credit, creditUrl } : {}),
});

export const CHARACTERS: Star[] = [
  c("character-robot-001", "Friendly robot", { idle: "idle", hello: "wave", yes: "thumbs-up" }),
  c("character-astronaut-001", "Little astronaut"),
  c("character-robot-bee-001", "Bee robot"),
  c("character-kid-001", "Kid", { idle: "idle" }),
  c("animal-fox-001", "Fox", { idle: "idle" }, "3D: PixelMannen, tomkranis, AsoboStudio and scurest (CC BY 4.0)", "https://github.com/KhronosGroup/glTF-Sample-Assets/tree/main/Models/Fox"),
  c("character-dragon-pink-001", "Winged dragon"),
  c("character-dragon-001", "Baby dragon"),
  c("character-armored-warrior-001", "Armoured warrior"),
  c("animal-deer-001", "Red deer"),
  c("animal-macaw-001", "Macaw"),
];

const asStar = (id: string): Star | undefined => {
  const ch = CHARACTERS.find((x) => x.id === id);
  if (ch) return ch;
  const o = OBJECTS.find((x) => x.id === id);
  return o ? { id: o.id, name: o.name, src: o.src, credit: o.credit, creditUrl: o.creditUrl } : undefined;
};

/** Who suits each business, best first: a character to guide the visitor, or the thing it sells. */
const FOR: Record<string, string[]> = {
  agency: ["character-robot-001", "character-astronaut-001", "abstract-blob-001"],
  consulting: ["character-robot-001", "game-chess-001", "character-astronaut-001"],
  product: ["character-robot-001", "product-phone-fold-001", "character-robot-bee-001"],
  shop: ["shoe-sneaker-001", "watch-chronograph-001", "product-backpack-001", "eyewear-black-001"],
  auto: ["vehicle-hypercar-black-001", "car-concept-001", "vehicle-coupe-white-001"],
  creator: ["character-astronaut-001", "camera-antique-001", "character-robot-001"],
  portfolio: ["character-astronaut-001", "character-robot-001", "abstract-ribbon-001"],
  school: ["character-astronaut-001", "character-robot-001", "character-kid-001"],
  events: ["character-dragon-pink-001", "character-robot-001", "prop-giftbox-001"],
  fitness: ["character-armored-warrior-001", "character-robot-001"],
  pets: ["animal-fox-001", "animal-macaw-001", "animal-deer-001"],
  nonprofit: ["animal-deer-001", "nature-earth-001", "animal-fox-001"],
  food: ["teacup-001", "food-avocado-001", "dish-olives-001"],
  beauty: ["flowers-vase-001", "lamp-iridescent-001"],
  hotel: ["sofa-velvet-001", "chair-damask-001"],
  property: ["sofa-velvet-001", "lamp-barn-001"],
  photo: ["camera-antique-001", "character-astronaut-001"],
  health: ["character-robot-001", "plant-potted-001"],
  dentist: ["character-robot-001", "abstract-pill-001"],
  hospital: ["character-robot-001", "abstract-pill-001"],
  law: ["game-chess-001", "prop-book-001"],
  trades: ["character-robot-001", "lantern-001"],
};
const ANYONE = ["character-robot-001", "character-astronaut-001", "character-robot-bee-001", "character-dragon-pink-001"];

/** The models offered for a site: its own mascot, the ones that suit it, then the friendliest characters. */
export function castFor(spec: Pick<SiteSpec, "business" | "kind" | "sculpt" | "photo3d">): Star[] {
  const ids = [...(FOR[spec.kind === "portfolio" ? "portfolio" : spec.business] ?? []), ...ANYONE];
  const lib = [...new Set(ids)].map(asStar).filter((x): x is Star => !!x);
  return [...(spec.photo3d ? [photoOf(spec.photo3d)] : []), ...(spec.sculpt ? [mascotOf(spec.sculpt)] : []), ...lib];
}

/** The model a 3D layout is built around: the one chosen, or the first that suits the business. */
export function starOf(spec: SiteSpec): Star {
  if (spec.star === MASCOT && spec.sculpt) return mascotOf(spec.sculpt);
  if (spec.star === PHOTO && spec.photo3d) return photoOf(spec.photo3d);
  const chosen = spec.star && asStar(spec.star);
  const lib = castFor({ ...spec, sculpt: undefined, photo3d: undefined });
  return chosen || lib[Math.abs(spec.seed) % Math.min(2, lib.length)];
}

/** True for the characters (they wave and cheer), false for objects (they turn). */
export const isCharacter = (star: Star) => !!star.sculpt || CHARACTERS.some((x) => x.id === star.id);

/** The model as page media (for credits and downloads). */
export function starMedia(star: Star): Media {
  return { kind: "model", id: star.id, src: star.src, alt: star.name, credit: star.credit, creditUrl: star.creditUrl };
}

/** The next model in the list, for the "Next model" button. */
export function nextStar(spec: SiteSpec): SiteSpec {
  const list = castFor(spec);
  const at = list.findIndex((x) => x.id === starOf(spec).id);
  return { ...spec, star: list[(at + 1) % list.length].id };
}
