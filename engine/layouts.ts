import type { BackdropId, Media, SiteSpec } from "./types";

// The page's structure: the scroll-film opening (three held scenes, as the build prompt describes
// it) and the sections after it, which the person can add, remove and reorder in the maker.
//
// Every layout plays the same film (runtime/reel.ts: clips frame by frame, words in windows, the
// 3D studio subject) but frames it its own way, sets its words in their own places, wears its own
// nav and section skins and lines up its own sections. A layout frames the film per scene: F is
// framed (a panel, a circle, an arch, a window, a horizon), O is open (the whole screen); the film
// opens and closes the frame over the two moves. Which layout a site gets is picked by its subject
// (the film) and by the shape of the person's own media for the first scene (a tall phone clip, a
// wide film, a square photo, a 3D scene), so the frame fits what fills it.

export type LayoutId =
  | "film" | "showcase" | "horizon" | "cinema" | "portal" | "arch" | "editorial" | "console"
  | "split" | "letters" | "folder" | "rail" | "tiles" | "index" | "slant" | "scrapbook" | "grid";

/** The sections that can follow the film, in any order. */
export type SectionId =
  | "marquee" | "intro" | "explore" | "film" | "bento" | "rows" | "sticky" | "stack" | "panels" | "menu" | "gallery" | "process" | "timeline"
  | "stats" | "band" | "quote" | "faq" | "cta";

/** What each section is called in the maker's section list. */
export const SECTION_NAMES: Record<SectionId, string> = {
  marquee: "Word strip",
  intro: "Statement",
  explore: "3D explorer",
  film: "Scroll clip",
  bento: "Services grid",
  rows: "Services list",
  sticky: "Services, pinned",
  stack: "Services, stacking cards",
  panels: "Services, opening panels",
  menu: "Services, as a list",
  gallery: "Gallery",
  process: "Steps",
  timeline: "Steps, as a timeline",
  stats: "Numbers",
  band: "Numbers, in a colour band",
  quote: "Quote",
  faq: "Questions",
  cta: "Contact",
};

/** The shape of what fills the first scene. */
export type Shape = "none" | "tall" | "square" | "landscape" | "wide" | "scene";

export interface Layout {
  id: LayoutId;
  name: string;
  note: string;
  /** The sections after the opening, in order, until the person changes them. */
  sections: SectionId[];
  /** Framed or open, scene by scene. */
  frames: string;
  /** Film subjects (lib/prompt-films.ts ids) this layout suits. */
  subjects: string[];
  /** Shapes of the person's own first-scene media this frame fits. */
  shapes: Shape[];
  /** Where the 3D studio subject stands in each open scene, as a share of the screen width from the
   * middle (positive is right). Framed scenes put it in the frame. */
  place: [number, number, number];
  /** How far below the middle it stands in each open scene, as a share of the screen height. */
  lift?: [number, number, number];
  /** How big it stands in each open scene (1 fills about half the screen's height): smaller where
   * the words share the middle of the screen with it. */
  size?: [number, number, number];
  /** Where it stands in a framed scene whose words share the frame: off the frame's middle (a
   * share of the frame's width, positive is right), how big (1 as usual), and on phones how far
   * up (a share of the frame's height, negative is up). */
  box?: [number, number, number];
  /** The light backdrop its own panels (the steps' orb, the contact card, the big service card)
   * play when they have no photo, so the backdrops differ from layout to layout too. */
  drop?: BackdropId;
}

const FOOD = ["coffee", "juice", "bakery", "pizza", "burger", "sushi", "dessert", "cocktail", "tea", "honey"];

export const LAYOUTS: Record<LayoutId, Layout> = {
  film: {
    id: "film",
    name: "Full-screen film",
    note: "The film fills the screen; words on the left, numbers in the middle",
    sections: ["marquee", "intro", "explore", "bento", "gallery", "process", "quote", "faq", "cta"],
    frames: "OOO",
    subjects: [...FOOD, "car", "fitness", "ai", "craft"],
    shapes: ["none", "landscape", "wide", "scene"],
    place: [0.22, 0, 0.2],
  },
  showcase: {
    id: "showcase",
    name: "Showcase",
    note: "Words in a column, the product in a big panel that opens to the whole screen",
    sections: ["intro", "explore", "sticky", "stats", "quote", "faq", "cta"],
    frames: "FOF",
    subjects: ["sneaker", "skincare", "candle", "fashion", "honey", "juice", "finance", "tech", "music", "dental", "pets"],
    shapes: ["none", "square", "tall", "landscape"],
    place: [0.2, 0, 0.2],
  },
  horizon: {
    id: "horizon",
    name: "Horizon",
    note: "The film rises under a curved horizon, then fills the screen",
    sections: ["intro", "gallery", "rows", "explore", "process", "quote", "faq", "cta"],
    frames: "FOO",
    subjects: ["hotel", "property", "flowers", "tea", "health", "education", "car", "cocktail", "construction", "pets", "juice"],
    shapes: ["none", "landscape", "wide", "scene"],
    place: [0, 0, 0.2],
  },
  cinema: {
    id: "cinema",
    name: "Widescreen",
    note: "A widescreen film with bars, subtitles and a slate",
    sections: ["marquee", "quote", "film", "explore", "rows", "stats", "faq", "cta"],
    frames: "OOO",
    subjects: ["car", "photo", "music", "cocktail", "sushi", "fitness", "hotel", "burger"],
    shapes: ["wide", "landscape", "scene", "none"],
    place: [0, 0, 0],
    lift: [-0.15, 0.02, -0.15],
    size: [0.74, 1, 0.74],
  },
  portal: {
    id: "portal",
    name: "Portal",
    note: "The film in a round portal between the words, opening to the whole screen",
    sections: ["intro", "explore", "process", "bento", "quote", "faq", "cta"],
    frames: "FOF",
    subjects: ["skincare", "health", "tea", "dental", "candle", "flowers", "ai", "dessert", "coffee", "honey", "photo", "craft"],
    shapes: ["none", "square", "landscape"],
    place: [0, 0, 0],
  },
  arch: {
    id: "arch",
    name: "Arch poster",
    note: "A tall arch in the middle, a giant word across it, words in the corners",
    sections: ["marquee", "rows", "explore", "stats", "gallery", "quote", "cta"],
    frames: "FOF",
    subjects: ["sneaker", "fitness", "burger", "music", "fashion", "construction", "pizza", "pets", "cocktail"],
    shapes: ["none", "tall", "square"],
    place: [0, 0, 0],
  },
  editorial: {
    id: "editorial",
    name: "Editorial",
    note: "A magazine spread: masthead, a tall picture beside the column, captions and rules",
    sections: ["intro", "rows", "explore", "quote", "gallery", "faq", "cta"],
    frames: "FOF",
    subjects: ["fashion", "bakery", "photo", "education", "property", "flowers", "coffee", "dessert", "tea", "sushi", "skincare", "craft"],
    shapes: ["none", "tall", "square"],
    place: [0, 0, 0],
  },
  console: {
    id: "console",
    name: "Product window",
    note: "The film in an app window rising from the bottom, tabs for each scene",
    sections: ["marquee", "bento", "explore", "process", "stats", "quote", "faq", "cta"],
    frames: "FOO",
    subjects: ["tech", "ai", "finance", "education", "music", "car", "dental"],
    shapes: ["none", "landscape", "wide", "scene"],
    place: [0, 0, 0.2],
  },
  // Nine more, each built round its own idea rather than a new frame for the same page.
  split: {
    id: "split",
    drop: "glass",
    name: "Colour split",
    note: "Half the screen a block of your colour with the words, half the film; it opens for the finale",
    sections: ["intro", "band", "explore", "panels", "process", "quote", "faq", "cta"],
    frames: "FFO",
    subjects: ["fashion", "sneaker", "finance", "juice", "tech", "music", "fitness", "car", "property", "education", "skincare"],
    shapes: ["none", "tall", "square", "landscape"],
    place: [0, 0, 0],
    lift: [0, 0, 0.06],
    size: [1, 1, 0.82],
  },
  letters: {
    id: "letters",
    drop: "ribbons",
    name: "Through the letters",
    note: "The film shows through your name in giant letters, then you fly through them",
    sections: ["marquee", "intro", "explore", "stack", "stats", "quote", "faq", "cta"],
    frames: "FOO",
    subjects: ["music", "fashion", "sneaker", "cocktail", "burger", "car", "ai", "fitness", "photo", "pizza", "sushi"],
    shapes: ["none", "landscape", "wide", "scene"],
    place: [0, 0.2, 0.22],
    lift: [0, 0, 0],
    size: [1, 0.9, 0.9],
  },
  folder: {
    id: "folder",
    drop: "glass",
    name: "Folder tabs",
    note: "The film in a card with a tab for each scene, a stack of cards behind it",
    sections: ["intro", "explore", "panels", "timeline", "stats", "faq", "cta"],
    frames: "FFF",
    subjects: ["tech", "ai", "finance", "education", "property", "construction", "photo", "craft", "health", "dental"],
    shapes: ["none", "landscape", "wide", "scene"],
    place: [0, 0, 0],
    box: [0.22, 0.86, -0.2],
  },
  rail: {
    id: "rail",
    drop: "bokeh",
    name: "Side rail",
    note: "The menu runs down a rail on the left; the film fills the rest in a rounded panel",
    sections: ["intro", "explore", "menu", "gallery", "timeline", "quote", "faq", "cta"],
    frames: "OOO",
    subjects: ["photo", "property", "hotel", "fashion", "craft", "construction", "education", "finance", "tech", "candle"],
    shapes: ["none", "landscape", "wide", "scene"],
    place: [0.22, 0.24, -0.2],
    lift: [-0.04, -0.06, -0.04],
    size: [0.95, 0.85, 0.9],
  },
  tiles: {
    id: "tiles",
    drop: "bokeh",
    name: "Bento tiles",
    note: "The film in the big tile of a grid, with tiles for your place, time and call to action",
    sections: ["marquee", "bento", "explore", "timeline", "band", "quote", "faq", "cta"],
    frames: "FOF",
    subjects: ["coffee", "tech", "ai", "juice", "fitness", "dessert", "bakery", "pets", "dental", "finance", "music", "health"],
    shapes: ["none", "landscape", "square"],
    place: [0, 0.2, 0],
    lift: [0, -0.06, 0],
    size: [1, 0.86, 1],
    box: [0.24, 0.84, -0.22],
  },
  index: {
    id: "index",
    drop: "glass",
    name: "Index",
    note: "The scenes as a giant list, the one playing filled in, beside a tall frame",
    sections: ["intro", "menu", "explore", "gallery", "quote", "faq", "cta"],
    frames: "FFF",
    subjects: ["fashion", "photo", "craft", "property", "hotel", "flowers", "candle", "skincare", "tea", "education", "sushi"],
    shapes: ["none", "tall", "square"],
    place: [0, 0, 0],
  },
  slant: {
    id: "slant",
    drop: "ribbons",
    name: "Slant",
    note: "The film in a diagonal band with a ribbon of words along it, opening to the whole screen",
    sections: ["marquee", "stack", "explore", "band", "process", "quote", "faq", "cta"],
    frames: "FOF",
    subjects: ["sneaker", "car", "fitness", "music", "burger", "pizza", "cocktail", "construction", "sushi", "juice"],
    shapes: ["none", "wide", "landscape"],
    place: [0, 0.2, 0],
    lift: [0, 0.04, 0],
    size: [1, 0.9, 1],
  },
  scrapbook: {
    id: "scrapbook",
    drop: "bokeh",
    name: "Scrapbook",
    note: "The film in a tilted instant photo, taped down, with stickers and a hand-written note",
    sections: ["intro", "panels", "explore", "timeline", "quote", "faq", "cta"],
    frames: "FOF",
    subjects: ["bakery", "pets", "flowers", "dessert", "coffee", "craft", "candle", "honey", "education", "juice", "tea", "pizza"],
    shapes: ["none", "square", "tall", "landscape"],
    place: [0, 0.2, 0],
    lift: [0, 0.02, 0],
    size: [1, 0.9, 1],
  },
  grid: {
    id: "grid",
    drop: "halftone",
    name: "Blueprint grid",
    note: "Hard rules, a visible grid and labels in mono: the film in one cell of a technical sheet",
    sections: ["band", "menu", "explore", "timeline", "quote", "faq", "cta"],
    frames: "FOF",
    subjects: ["tech", "ai", "construction", "music", "fashion", "finance", "photo", "car", "sneaker", "health"],
    shapes: ["none", "landscape", "square", "wide"],
    place: [0, 0.2, 0],
    lift: [0, 0.06, 0],
    size: [1, 0.9, 1],
  },
};

export const LAYOUT_IDS = Object.keys(LAYOUTS) as LayoutId[];

export const isLayout = (x: unknown): x is LayoutId => typeof x === "string" && x in LAYOUTS;

/** The shape of a piece of media: what kind of frame it fills well. */
export function shapeOf(m: Media | undefined | null): Shape {
  if (!m || m.kind === "shader") return "none";
  if (m.kind === "scene") return "scene";
  const a = m.aspect;
  if (!a) return "landscape";
  if (a < 0.85) return "tall";
  if (a < 1.25) return "square";
  if (a > 1.95) return "wide";
  return "landscape";
}

const SHAPE_WORDS: Record<Shape, string> = {
  none: "your subject",
  tall: "your tall shot",
  square: "your square shot",
  landscape: "your shot",
  wide: "your widescreen shot",
  scene: "your 3D scene",
};
export const shapeWords = (s: Shape) => SHAPE_WORDS[s];

const hash = (s: string) => {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
};

/** How well a layout suits a site: its own media's shape counts most, then its subject. */
export function fitOf(l: Layout, subject: string, shape: Shape): number {
  return (l.shapes.includes(shape) ? (shape === "none" ? 2 : 6) - l.shapes.indexOf(shape) * 0.25 : 0) + (l.subjects.includes(subject) ? 4 - l.subjects.indexOf(subject) * 0.1 : 0);
}

/** The layouts that suit a site best (its media's shape, then its subject), best first: the
 * ones close to the best score, a real choice rather than a stretch. */
export function fitsFor(s: Pick<SiteSpec, "studio" | "business" | "media">): LayoutId[] {
  const subject = s.studio ?? s.business;
  const shape = shapeOf(s.media.hero);
  const scored = LAYOUT_IDS.map((id) => ({ id, k: fitOf(LAYOUTS[id], subject, shape) })).sort((a, b) => b.k - a.k);
  const best = scored[0].k;
  return scored.filter((x) => x.k > 0 && x.k >= best - 1.6).map((x) => x.id);
}

/** The layout for a site: among the layouts that suit it, the one its idea and take (seed) land
 * on, so two sites of the same kind still differ, and Rewrite moves on. */
export function pickLayout(s: Pick<SiteSpec, "studio" | "business" | "media" | "query" | "seed">): LayoutId {
  const near = fitsFor(s);
  if (!near.length) return "film";
  return near[(hash(s.query.trim().toLowerCase()) + s.seed) % near.length];
}
