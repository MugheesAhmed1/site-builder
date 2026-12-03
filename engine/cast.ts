import { OBJECTS } from "./objects";
import type { SculptSpec } from "./sculpt";
import type { Media, SiteSpec } from "./types";

// The cast: the 3D models a whole page can be built around (layouts "stage" and "orbit"). Animated
// characters wave when the page opens and cheer at the call to action; realistic objects (a car, a
// sneaker, a watch) turn in studio light. All come from the cleared library (public/assets/3d,
// licences in docs/assets/3d-licences.json). engine/runtime/stage.ts plays them. The realistic cast
// (REAL) is 51 lifelike animals and people from Objaverse on Hugging Face, each CC BY 4.0 by its
// Sketchfab creator (docs/assets/3d-real-licences.json); the owner's line picks one by name.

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
  /** A long animal (a whale, a tiger): the stage turns it to a three-quarter view instead of head-on. */
  side?: boolean;
}

/** A realistic model, and the words in the owner's line that call for it: its own name first
 * ("whale", "parrot"), then the world it belongs to ("ocean", "aviary"). */
interface Real extends Star {
  named: RegExp;
  about?: RegExp;
  /** Search words for real footage of it (Pexels, Pixabay). */
  film: string;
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

const r = (id: string, name: string, named: RegExp, about: RegExp | undefined, credit: string, creditUrl: string, anims?: Star["anims"], side?: boolean): Real => ({
  id: "real-" + id,
  name,
  src: `/assets/3d/real/real-${id}.glb`,
  named,
  film: FILM[id] ?? name.toLowerCase(),
  ...(about ? { about } : {}),
  credit,
  creditUrl,
  ...(anims ? { anims } : {}),
  ...(side ? { side } : {}),
});

/** Footage searches where the plain name finds the wrong clips. */
const FILM: Record<string, string> = {
  "whale-right": "whale underwater", "whale-fin": "whale ocean", "whale-humpback": "humpback whale", porpoise: "dolphin underwater",
  "shark-blacktip": "shark underwater", "shark-hammerhead": "hammerhead shark", "shark-porbeagle": "shark underwater", "shark-white": "great white shark",
  "turtle-flatback": "sea turtle", "turtle-painted": "turtle", "bass-striped": "fish underwater", "goldfish-ryukin": "goldfish", "goldfish-moor": "goldfish",
  "goldfish-tosakin": "goldfish", betta: "betta fish", "dog-shepherd": "german shepherd dog", "dog-shiba": "dog playing", "fox-red": "red fox",
  "gecko-tokay": "gecko", "gecko-house": "lizard", "owl-snowy": "owl", "penguin-blue": "penguins", "butterfly-monarch": "butterfly",
  bee: "bees honey", hoverfly: "insect flower", trex: "dinosaur", dragon: "fantasy dragon", astronaut: "astronaut space", firefighter: "firefighter",
  "model-walk": "fashion runway", "man-sitting": "man sunglasses city", bat: "bats flying", jellyfish: "jellyfish", sturgeon: "fish underwater",
};

/** Lifelike animals and people: scans and hand-made models with their own swim, walk or flight loops. */
export const REAL: Real[] = [
  r("whale-humpback", "Humpback whale", /\b(humpback|whales?|whale[- ]watch)\b/i, /\b(ocean|marine|sea life)/i, "3D: \"Ballena\" by pepetrincado (CC BY 4.0)", "https://sketchfab.com/3d-models/8554d9c0cea14e30a5ac1dc220cabf66", undefined, true),
  r("whale-right", "Southern right whale", /\b(right whales?)\b/i, /\b(ocean|marine)/i, "3D: \"Model 55A - Southern Right Whale\" by DigitalLife3D (CC BY 4.0)", "https://sketchfab.com/3d-models/3bddfdfafc6c43758df9b94bc9e0fe9e", undefined, true),
  r("whale-fin", "Fin whale", /\b(fin whales?)\b/i, /\b(ocean|marine)/i, "3D: \"Fin Whale (Rorqual Commun)\" by BlueMesh (CC BY 4.0)", "https://sketchfab.com/3d-models/90059846c46b4f84b181701fce3d980d", undefined, true),
  r("dolphin", "Bottlenose dolphin", /\b(dolphins?)\b/i, /\b(ocean|marine|boat tours?|snorkel)/i, "3D: \"Model 61A - Bottlenose Dolphin\" by DigitalLife3D (CC BY 4.0)", "https://sketchfab.com/3d-models/2ec20f15b08c4c2fb16e4df5d837b893", undefined, true),
  r("porpoise", "Harbour porpoise", /\b(porpoises?)\b/i, /\b(marine)/i, "3D: \"Model 75A - Harbor Porpoise\" by DigitalLife3D (CC BY 4.0)", "https://sketchfab.com/3d-models/eb02e57f17d741329a66844a3a8d2094", undefined, true),
  r("shark-white", "Great white shark", /\b(sharks?|great white)\b/i, /\b(diving|scuba|dive (shop|school|centre|center))/i, "3D: \"White Pointer\" by artStevenz (CC BY 4.0)", "https://sketchfab.com/3d-models/8e429052939a4677861d0d550a0e27cd", undefined, true),
  r("shark-hammerhead", "Hammerhead shark", /\b(hammerheads?)\b/i, /\b(diving|scuba)/i, "3D: \"Model 73A - Great Hammerhead Shark\" by DigitalLife3D (CC BY 4.0)", "https://sketchfab.com/3d-models/77d52f2b0e084fe7bcefbc86b920f080", undefined, true),
  r("shark-blacktip", "Blacktip shark", /\b(blacktip)\b/i, /\b(reef|diving)/i, "3D: \"Model 9A - Blacktip Shark\" by DigitalLife3D (CC BY 4.0)", "https://sketchfab.com/3d-models/3bdfcf9c47134d4b9dc9888963622be9", undefined, true),
  r("shark-porbeagle", "Porbeagle shark", /\b(porbeagle)\b/i, /\b(fishing charters?)/i, "3D: \"Porbeagle Shark\" by ghostlyfail (CC BY 4.0)", "https://sketchfab.com/3d-models/f15298421b3d4e0fab4c43863a7e72fd", undefined, true),
  r("manta", "Manta ray", /\b(manta|stingrays?)\b/i, /\b(diving|scuba|snorkel)/i, "3D: \"Model 84A - Manta Ray Feeding\" by DigitalLife3D (CC BY 4.0)", "https://sketchfab.com/3d-models/7dfe925693d24f7395ea8166c3de042c", undefined, true),
  r("turtle-green", "Green sea turtle", /\b(sea turtles?|turtles?)\b/i, /\b(beach|reef|snorkel|conservation)/i, "3D: \"Model 46A - Green sea turtle with shark bite\" by DigitalLife3D (CC BY 4.0)", "https://sketchfab.com/3d-models/79d10dc4aa45412ca40f7cf6f099230c", undefined, true),
  r("turtle-flatback", "Flatback sea turtle", /\b(flatback)\b/i, /\b(beach)/i, "3D: \"Model 53A - Flatback sea turtle\" by DigitalLife3D (CC BY 4.0)", "https://sketchfab.com/3d-models/442372b7f02b4730882d41d959726156", undefined, true),
  r("turtle-painted", "Painted turtle", /\b(tortoises?|painted turtles?)\b/i, /\b(reptiles?|pond)/i, "3D: \"Model 64A - Eastern Painted Turtle\" by DigitalLife3D (CC BY 4.0)", "https://sketchfab.com/3d-models/154214dec4c14e959e975aa8d17b1578", {idle: "Swim Cycle"}, true),
  r("jellyfish", "Crystal jellyfish", /\b(jelly ?fish)\b/i, /\b(aquariums?|deep sea)/i, "3D: \"Crystal Jellyfish (Leptomedusae)\" by n- (CC BY 4.0)", "https://sketchfab.com/3d-models/38ac0d91213d447eb3366f615298ce8f"),
  r("sturgeon", "Atlantic sturgeon", /\b(sturgeon|caviar)\b/i, /\b(seafood|fish market)/i, "3D: \"Model 66A - Atlantic Sturgeon\" by DigitalLife3D (CC BY 4.0)", "https://sketchfab.com/3d-models/ffeabdae926d4cf798cd82da55ebd222", undefined, true),
  r("bass-striped", "Striped bass", /\b(\bbass\b|fishing|anglers?)\b/i, /\b(seafood|fish market)/i, "3D: \"Model 69A - Striped Bass\" by DigitalLife3D (CC BY 4.0)", "https://sketchfab.com/3d-models/35be3af9a7c4441c98109e5562d36c09", undefined, true),
  r("betta", "Betta fish", /\b(betta|aquariums?|fish (shop|store|tank))\b/i, /\b(aquascap)/i, "3D: \"Betta Splendens\" by BlueMesh (CC BY 4.0)", "https://sketchfab.com/3d-models/f4eeb7f50ad24873842bd954ad27d23b", undefined, true),
  r("goldfish-tosakin", "Tosakin goldfish", /\b(goldfish|koi)\b/i, /\b(aquariums?|fish (shop|store|tank))/i, "3D: \"Tosakin goldfish\" by somitsu (CC BY 4.0)", "https://sketchfab.com/3d-models/b2f0681c1e2145bcb0289f03ed75ea37", undefined, true),
  r("goldfish-ryukin", "Ryukin goldfish", /\b(ryukin)\b/i, /\b(goldfish|aquariums?)/i, "3D: \"Ryukin goldfish\" by somitsu (CC BY 4.0)", "https://sketchfab.com/3d-models/df9a7c57c2b34d5a818f360e679b576a", undefined, true),
  r("goldfish-moor", "Black moor goldfish", /\b(black moor)\b/i, /\b(goldfish|aquariums?)/i, "3D: \"Broadtail Moor goldfish\" by somitsu (CC BY 4.0)", "https://sketchfab.com/3d-models/e8f3238186914ce5bee41f5518a4b6ff", undefined, true),
  r("clownfish", "Clownfish", /\b(clown ?fish)\b/i, /\b(reef|aquariums?|marine)/i, "3D: \"Clown Fish\" by BlueMesh (CC BY 4.0)", "https://sketchfab.com/3d-models/fe11968d55574131b1bfaa8c87566a79", undefined, true),
  r("macaw", "Scarlet macaw", /\b(parrots?|macaws?)\b/i, /\b(birds?|aviary|tropical|jungle)/i, "3D: \"Parrot\" by fakepad (CC BY 4.0)", "https://sketchfab.com/3d-models/92e36afa506e492eabc12b6fd34c45c9"),
  r("cockatoo", "Sulphur-crested cockatoo", /\b(cockatoos?)\b/i, /\b(parrots?|birds?|aviary)/i, "3D: \"Sulphur-Crested Cockatoo\" by AlexGiardiniere (CC BY 4.0)", "https://sketchfab.com/3d-models/18fca4e421094c789c63cd78565e38b6"),
  r("hummingbird", "Hummingbird", /\b(humming ?birds?)\b/i, /\b(nectar|birds?|flowers?|florist)/i, "3D: \"Animated Hovering Flying Hummingbird Loop\" by LasquetiSpice (CC BY 4.0)", "https://sketchfab.com/3d-models/102884713a2742ce829e368d2a790c45"),
  r("owl-snowy", "Snowy owl", /\b(owls?)\b/i, /\b(night|wisdom|tutor|library|books?)/i, "3D: \"Day 20 - Snowy Owl\" by Lilly! (CC BY 4.0)", "https://sketchfab.com/3d-models/745c105544784b9a80bbec49cccd1580"),
  r("penguin-blue", "Little blue penguin", /\b(penguins?)\b/i, /\b(antarctic|ice cream|frozen)/i, "3D: \"Little Blue Penguin / Koror\u0101\" by Auckland Museum (CC BY 4.0)", "https://sketchfab.com/3d-models/8a58020139cf43bc821bfdfa01e13208"),
  r("butterfly-monarch", "Monarch butterfly", /\b(butterfl)\b/i, /\b(garden|florist|flowers?|bloom|spa\b)/i, "3D: \"Animated Flying Fluttering Butterfly Loop\" by LasquetiSpice (CC BY 4.0)", "https://sketchfab.com/3d-models/80f8d9a6dadc411e89ca366cb0cfb0d9"),
  r("bee", "Honeybee", /\b(bees?|honey|apiar|beekeep)\b/i, /\b(pollinat)/i, "3D: \"Bee\" by Jakob Henerey (CC BY 4.0)", "https://sketchfab.com/3d-models/d4683f98637745f1a989bb013215c8de", {idle: "_bee_hover", hello: "_bee_take_off_and_land"}),
  r("hornet", "Hornet", /\b(hornets?|wasps?|pest control)\b/i, /\b(exterminat)/i, "3D: \"Flying Hornet\" by Damco (CC BY 4.0)", "https://sketchfab.com/3d-models/49d47ed316c24567953223fbc4d1700e"),
  r("hoverfly", "Hoverfly", /\b(hover ?fl|insects?)\b/i, /\b(bugs?|entomolog|pollinat)/i, "3D: \"Syrphus ribesii\" by Digital Archive of Natural History (DiNArDa) (CC BY 4.0)", "https://sketchfab.com/3d-models/215c74ff0fdc4758adc561727c1cc447"),
  r("dog-shepherd", "German shepherd", /\b(german shepherds?|k-?9|guard dogs?)\b/i, /\b(dogs?|kennels?|security dogs?)/i, "3D: \"Dog rigged\" by Nyilonelycompany (CC BY 4.0)", "https://sketchfab.com/3d-models/c421cc55801544d1b40d30478fb9d88f", undefined, true),
  r("dog-shiba", "Shiba Inu", /\b(shiba|(?<!hot )dogs?|pupp(y|ies)|dog groom|pet (shop|store|care)|vets?|veterinar)\b/i, undefined, "3D: \"Animated Dog, Shiba Inu\" by quander (CC BY 4.0)", "https://sketchfab.com/3d-models/9abfce885a834399b2c3ccaed51cd474", {idle: "0|standing_0", hello: "0|shake_0", yes: "0|rollover_0"}, true),
  r("fox-red", "Red fox", /\b(fox(es)?)\b/i, /\b(wildlife|forest)/i, "3D: \"Fox\" by Alexei Ostapenko (CC BY 4.0)", "https://sketchfab.com/3d-models/4e37c303f8a241aaa2511bd9f3019273", undefined, true),
  r("tiger", "Bengal tiger", /\b(tigers?)\b/i, /\b(wildlife|safari|zoo|martial)/i, "3D: \"Tiger\" by Nyilonelycompany (CC BY 4.0)", "https://sketchfab.com/3d-models/51ed5186afb04487ae6adb51f8ffd09b", undefined, true),
  r("jaguar", "Jaguar", /\b(jaguars?|leopards?|big cats?)\b/i, /\b(rainforest|wildlife)/i, "3D: \"jaguar\" by Ear.Rodriguez (CC BY 4.0)", "https://sketchfab.com/3d-models/91c61c329d2a4668816f81f08dfcd492", undefined, true),
  r("bear", "Brown bear", /\b(bears?|grizzl)\b/i, /\b(wilderness|camping|outdoors?)/i, "3D: \"Bear\" by Nyilonelycompany (CC BY 4.0)", "https://sketchfab.com/3d-models/ce0d5eb86cf5459bb6bd20244cb44b27", undefined, true),
  r("elephant", "Elephant", /\b(elephants?)\b/i, /\b(safari|zoo|wildlife|charity)/i, "3D: \"Elephant CYCLE\" by exegetpro (CC BY 4.0)", "https://sketchfab.com/3d-models/50e17ba5c2dc4e3d9ed0effc7d2f9fd5", undefined, true),
  r("giraffe", "Giraffe", /\b(giraffes?)\b/i, /\b(safari|zoo|africa)/i, "3D: \"Giraffe+motions\" by Kapi777 (CC BY 4.0)", "https://sketchfab.com/3d-models/20a57636ec0c44c996e7f36313792cea", {idle: "loopIdle01", hello: "loopEating"}, true),
  r("rhino", "Rhinoceros", /\b(rhino)\b/i, /\b(safari|wildlife|conservation)/i, "3D: \"Animated 3D Grey Rhino Running Loop\" by LasquetiSpice (CC BY 4.0)", "https://sketchfab.com/3d-models/2345603eec5e4e54a293c39833684525", undefined, true),
  r("pig", "Pig", /\b(pigs?|piglets?)\b/i, /\b(pig sanctuary)/i, "3D: \"Pig\" by BojanBabic (CC BY 4.0)", "https://sketchfab.com/3d-models/6d78fe9cec03483ba6d3e4ff30dc6265", undefined, true),
  r("bat", "Fruit bat", /\b(bats|bat (rescue|conservation))\b/i, /\b(caves?|halloween|night tours?)/i, "3D: \"Bat\" by Dzimge (CC BY 4.0)", "https://sketchfab.com/3d-models/8719886cf8f645ca9d53d766976baf9c"),
  r("crocodile", "Crocodile", /\b(crocodiles?|alligators?|crocs?)\b/i, /\b(swamp|reptiles?)/i, "3D: \"Crocodile Free\" by animated3d.us (CC BY 4.0)", "https://sketchfab.com/3d-models/5dc01e4327be4864840d110d7b7f4428", undefined, true),
  r("gecko-tokay", "Tokay gecko", /\b(geckos?|lizards?|reptiles?)\b/i, /\b(exotic pets?)/i, "3D: \"Model 40A - Tokay Gecko 'Big Mama'\" by DigitalLife3D (CC BY 4.0)", "https://sketchfab.com/3d-models/27231576e5d44349891dd5e7d43056a9", undefined, true),
  r("gecko-house", "House gecko", /\b(house geckos?)\b/i, /\b(geckos?|lizards?|reptiles?)/i, "3D: \"Model 58A - House gecko\" by DigitalLife3D (CC BY 4.0)", "https://sketchfab.com/3d-models/50eca44a12d84a39b500658f2f8d891e", undefined, true),
  r("cobra", "Cobra", /\b(cobras?|snakes?)\b/i, /\b(serpent|reptiles?)/i, "3D: \"Cobra\" by Miguelangelo Rosario (CC BY 4.0)", "https://sketchfab.com/3d-models/b15833b5d1314dce8cdc297cb5dd6c0f", {idle: "IdleLoop", yes: "Steady"}),
  r("trex", "Tyrannosaurus rex", /\b(t-?rex|dinosaurs?|dinos?|fossils?|prehistoric)\b/i, /\b(natural history)/i, "3D: \"Animated Tyrannosaurus Rex Dinosaur Running Loop\" by LasquetiSpice (CC BY 4.0)", "https://sketchfab.com/3d-models/38007d947ae74dea83988cb0b08ee053", {idle: "idle", hello: "roar", yes: "bite"}, true),
  r("dragon", "Dragon", /\b(dragons?)\b/i, /\b(fantasy|games?|gaming|esports|legend)/i, "3D: \"Animated Dragon Three Motion Loops\" by LasquetiSpice (CC BY 4.0)", "https://sketchfab.com/3d-models/eca98cf6cd084c1596cecf716e110c29", {idle: "Flying"}),
  r("astronaut", "Astronaut", /\b(astronauts?|outer space|space (travel|tourism|agency|tech|startup)|rockets?|aerospace)\b/i, /\b(space|planets?|satellite|science|stem\b)/i, "3D: \"Animated Astronaut Character in Space Suit Loop\" by LasquetiSpice (CC BY 4.0)", "https://sketchfab.com/3d-models/8fe5c8d3365e4d87bb7bc253d53a64e1", {idle: "floating", hello: "wave", yes: "moon_walk"}),
  r("firefighter", "Firefighter", /\b(fire ?fight|fire (safety|station|brigade|service|protection))\b/i, undefined, "3D: \"Free Realistic Female Woman\" by Semantic Creation (CC BY 4.0)", "https://sketchfab.com/3d-models/fa943206b3884b69aa71765837c555f4"),
  r("model-walk", "Fashion model", /\b(fashion|catwalk|runway|modell?ing)\b/i, /\b(boutique|clothing|apparel)/i, "3D: \"Animated Supermodel Catwalk Walking Loop\" by LasquetiSpice (CC BY 4.0)", "https://sketchfab.com/3d-models/73cb5c1901cf4325a93a2e1de5c1e4a0"),
  r("man-sitting", "Man in sunglasses", /\b(sunglasses|eyewear|streetwear)\b/i, /\b(lifestyle|menswear)/i, "3D: \"Man\" by TheJagStudio (CC BY 4.0)", "https://sketchfab.com/3d-models/3af196cfa5254227ba169c04bea427f9"),
];

/** The realistic models the owner's line calls for: the ones it names, then the ones of its world. */
export function realFor(line = ""): Star[] {
  const named = REAL.filter((x) => x.named.test(line));
  const near = REAL.filter((x) => !named.includes(x) && x.about?.test(line));
  return [...named, ...near].slice(0, 6);
}

/** True when the line names an animal or figure from the realistic cast ("a whale-watching tour"). */
export const namesReal = (line = "") => REAL.some((x) => x.named.test(line));

const asStar = (id: string): Star | undefined => {
  const ch = CHARACTERS.find((x) => x.id === id) ?? REAL.find((x) => x.id === id);
  if (ch) return ch;
  const o = OBJECTS.find((x) => x.id === id);
  return o ? { id: o.id, name: o.name, src: o.src, credit: o.credit, creditUrl: o.creditUrl } : undefined;
};

/** Who suits each business, best first: a character to guide the visitor, or the thing it sells. */
const FOR: Record<string, string[]> = {
  agency: ["real-astronaut", "character-robot-001", "abstract-blob-001"],
  consulting: ["character-robot-001", "game-chess-001", "real-astronaut"],
  product: ["character-robot-001", "product-phone-fold-001", "real-astronaut"],
  shop: ["shoe-sneaker-001", "watch-chronograph-001", "real-model-walk", "product-backpack-001", "eyewear-black-001"],
  auto: ["vehicle-hypercar-black-001", "car-concept-001", "vehicle-coupe-white-001"],
  creator: ["real-astronaut", "real-hummingbird", "camera-antique-001"],
  portfolio: ["real-astronaut", "abstract-ribbon-001", "real-whale-humpback"],
  school: ["real-astronaut", "real-trex", "real-owl-snowy"],
  events: ["real-dragon", "real-trex", "character-dragon-pink-001"],
  fitness: ["real-tiger", "real-jaguar", "character-armored-warrior-001"],
  pets: ["real-dog-shiba", "real-dog-shepherd", "real-macaw", "real-cockatoo", "real-goldfish-tosakin"],
  nonprofit: ["real-whale-humpback", "real-elephant", "real-turtle-green", "animal-deer-001"],
  food: ["teacup-001", "food-avocado-001", "dish-olives-001", "real-bee"],
  beauty: ["real-butterfly-monarch", "real-model-walk", "flowers-vase-001", "lamp-iridescent-001"],
  hotel: ["sofa-velvet-001", "chair-damask-001", "real-turtle-green"],
  property: ["sofa-velvet-001", "lamp-barn-001"],
  photo: ["camera-antique-001", "real-hummingbird", "real-astronaut"],
  health: ["character-robot-001", "plant-potted-001"],
  dentist: ["character-robot-001", "abstract-pill-001"],
  hospital: ["character-robot-001", "abstract-pill-001"],
  law: ["game-chess-001", "prop-book-001"],
  trades: ["character-robot-001", "lantern-001"],
};
const ANYONE = ["real-astronaut", "real-whale-humpback", "real-tiger", "real-macaw", "character-robot-001"];

/** The models offered for a site: the owner's own model, the realistic ones its line names, the
 * ones that suit the business, then the most striking. */
export function castFor(spec: Pick<SiteSpec, "business" | "kind" | "sculpt" | "photo3d"> & { query?: string }): Star[] {
  const ids = [...realFor(spec.query).map((x) => x.id), ...(FOR[spec.kind === "portfolio" ? "portfolio" : spec.business] ?? []), ...ANYONE];
  const lib = [...new Set(ids)].map(asStar).filter((x): x is Star => !!x);
  return [...(spec.photo3d ? [photoOf(spec.photo3d)] : []), ...(spec.sculpt ? [mascotOf(spec.sculpt)] : []), ...lib];
}

/** The model a 3D layout is built around: the one chosen, or the first that suits the business. */
export function starOf(spec: SiteSpec): Star {
  if (spec.star === MASCOT && spec.sculpt) return mascotOf(spec.sculpt);
  if (spec.star === PHOTO && spec.photo3d) return photoOf(spec.photo3d);
  const chosen = spec.star && asStar(spec.star);
  if (chosen) return chosen;
  // A line that names an animal gets that animal; otherwise one of the two that suit it best.
  const named = REAL.find((x) => x.named.test(spec.query ?? ""));
  if (named) return named;
  const lib = castFor({ ...spec, sculpt: undefined, photo3d: undefined });
  return lib[Math.abs(spec.seed) % Math.min(2, lib.length)];
}

/** True for the characters (they wave and cheer), false for objects (they turn). */
export const isCharacter = (star: Star) => !!star.sculpt || CHARACTERS.some((x) => x.id === star.id) || REAL.some((x) => x.id === star.id);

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
