import type { Media, SiteSpec } from "./types";

// 3D hero objects: a hand-picked set of realistic models from the cleared asset library
// (public/assets/3d, licences in library/assets/manifest.json). The engine picks one that suits the
// business; the person can turn through the others. Low-poly game props are left out on purpose:
// they read as cartoons next to real photographs.

export interface Obj {
  id: string;
  name: string;
  src: string;
  /** Only for licences that ask for it (CC BY). */
  credit?: string;
  creditUrl?: string;
}

const K = "https://github.com/KhronosGroup/glTF-Sample-Assets/tree/main/Models/";
const o = (id: string, cat: string, name: string, credit?: string, path?: string): Obj => ({
  id,
  name,
  src: `/assets/3d/${cat}/${id}.glb`,
  ...(credit ? { credit: `3D: ${credit} (CC BY 4.0)`, creditUrl: K + path } : {}),
});

export const OBJECTS: Obj[] = [
  o("abstract-glass-orb-001", "abstract", "Glass orb"),
  o("abstract-crystal-001", "abstract", "Crystal shard"),
  o("abstract-torus-knot-001", "abstract", "Chrome knot"),
  o("abstract-rings-001", "abstract", "Orbital rings"),
  o("abstract-ribbon-001", "abstract", "Silk ribbon"),
  o("abstract-blob-001", "abstract", "Liquid blob"),
  o("abstract-pill-001", "abstract", "Frosted capsule"),
  o("shoe-sneaker-001", "product", "Sneaker", "Shopify", "MaterialsVariantsShoe"),
  o("product-loafers-black-001", "product", "Leather loafers"),
  o("watch-chronograph-001", "product", "Chronograph watch", "Eric Chadwick", "ChronographWatch"),
  o("product-phone-fold-001", "product", "Foldable phone"),
  o("product-backpack-001", "product", "Backpack"),
  o("eyewear-black-001", "product", "Sunglasses", "Eric Chadwick", "SunglassesKhronos"),
  o("speaker-boombox-001", "product", "Boombox"),
  o("lamp-iridescent-001", "product", "Iridescent lamp", "Eric Chadwick", "IridescenceLamp"),
  o("dish-olives-001", "prop", "Dish of olives", "Eric Chadwick", "IridescentDishWithOlives"),
  o("teacup-001", "prop", "Porcelain teacup"),
  o("food-avocado-001", "prop", "Avocado"),
  o("camera-antique-001", "product", "Antique camera"),
  o("vehicle-hypercar-black-001", "vehicle", "Hypercar", "LC Design", ""),
  o("vehicle-coupe-white-001", "vehicle", "Track coupe"),
  o("vehicle-formula-001", "vehicle", "Formula racer"),
  o("car-concept-001", "vehicle", "Concept car", "Eric Chadwick", "CarConcept"),
  o("sofa-velvet-001", "product", "Velvet sofa", "Eric Chadwick", "GlamVelvetSofa"),
  o("chair-damask-001", "product", "Damask armchair", "Eric Chadwick", "ChairDamaskPurplegold"),
  o("lamp-barn-001", "product", "Barn lamp", "Eric Chadwick", "AnisotropyBarnLamp"),
  o("flowers-vase-001", "nature", "Flowers in a vase"),
  o("plant-potted-001", "nature", "Potted plant", "Eric Chadwick and Rico Cilliers", "DiffuseTransmissionPlant"),
  o("nature-earth-001", "nature", "Planet Earth"),
  o("game-chess-001", "prop", "Chess set", "MaterialX Project and Ed Mackey", "ABeautifulGame"),
  o("prop-book-001", "prop", "Hardcover book"),
  o("prop-giftbox-001", "prop", "Gift box"),
  o("lantern-001", "prop", "Lantern"),
  o("prop-blueprints-001", "prop", "Blueprints"),
];

// The hypercar's credit points at its own page, not a Khronos folder.
const car = OBJECTS.find((x) => x.id === "vehicle-hypercar-black-001")!;
car.creditUrl = "https://sketchfab.com/3d-models/mclaren-p1-gtr-2015-187bdc110d16417e8a02e71af4ebd8d8";

const ABSTRACT = ["abstract-glass-orb-001", "abstract-crystal-001", "abstract-blob-001", "abstract-torus-knot-001", "abstract-rings-001", "abstract-ribbon-001"];

/** Objects that suit a business, best first. */
const FOR: Record<string, string[]> = {
  food: ["teacup-001", "food-avocado-001", "dish-olives-001"],
  beauty: ["flowers-vase-001", "lamp-iridescent-001", "eyewear-black-001"],
  fitness: ["abstract-torus-knot-001", "abstract-rings-001"],
  health: ["abstract-pill-001", "abstract-glass-orb-001", "abstract-crystal-001"],
  dentist: ["abstract-pill-001", "abstract-glass-orb-001", "abstract-crystal-001"],
  hospital: ["abstract-pill-001", "abstract-glass-orb-001"],
  agency: ["abstract-blob-001", "abstract-ribbon-001", "abstract-torus-knot-001"],
  portfolio: ["abstract-ribbon-001", "abstract-blob-001", "abstract-glass-orb-001"],
  creator: ["camera-antique-001", "speaker-boombox-001", "abstract-blob-001"],
  consulting: ["game-chess-001", "abstract-glass-orb-001", "prop-book-001"],
  law: ["prop-book-001", "game-chess-001"],
  photo: ["camera-antique-001"],
  property: ["sofa-velvet-001", "chair-damask-001", "lamp-barn-001"],
  hotel: ["sofa-velvet-001", "chair-damask-001", "lamp-barn-001"],
  product: ["product-phone-fold-001", "abstract-glass-orb-001", "abstract-crystal-001", "abstract-rings-001"],
  shop: ["shoe-sneaker-001", "product-loafers-black-001", "watch-chronograph-001", "product-backpack-001", "eyewear-black-001"],
  nonprofit: ["plant-potted-001", "nature-earth-001"],
  school: ["prop-book-001", "nature-earth-001", "plant-potted-001"],
  events: ["prop-giftbox-001", "abstract-rings-001"],
  trades: ["lantern-001", "prop-blueprints-001"],
  auto: ["vehicle-hypercar-black-001", "vehicle-coupe-white-001", "car-concept-001", "vehicle-formula-001"],
};

/** The objects offered for a site: the ones that suit it, then the abstract set. */
export function objectsFor(spec: Pick<SiteSpec, "business" | "kind">): Obj[] {
  const ids = [...(FOR[spec.kind === "portfolio" ? "portfolio" : spec.business] ?? []), ...ABSTRACT];
  return [...new Set(ids)].map((id) => OBJECTS.find((x) => x.id === id)!).filter(Boolean);
}

export const hasObject = (spec: SiteSpec) => spec.media.hero.kind === "model";

/** Puts a 3D object in the opening (the first that suits, or the one asked for). */
export function withObject(spec: SiteSpec, id?: string): SiteSpec {
  const list = objectsFor(spec);
  const pick = (id && OBJECTS.find((x) => x.id === id)) || list[0];
  const hero: Media = { kind: "model", id: pick.id, src: pick.src, alt: pick.name, credit: pick.credit, creditUrl: pick.creditUrl };
  return { ...spec, media: { ...spec.media, hero } };
}

/** The next object in the list, for the "Next object" button. */
export function nextObject(spec: SiteSpec): SiteSpec {
  const list = objectsFor(spec);
  const at = spec.media.hero.kind === "model" ? list.findIndex((x) => x.id === (spec.media.hero as { id: string }).id) : -1;
  return withObject(spec, list[(at + 1) % list.length].id);
}
