import type { LayoutId, SectionId } from "./layouts";
import type { SeoSettings } from "./seo-head";

// The site spec: everything one generated site says and shows, as plain data.
// Our rules copywriter (engine/brief.ts) writes it; engine/render.ts turns
// it into one HTML page; engine/runtime brings that page to life. The builder's preview and the
// download are the same HTML, so what you see is what you ship.

export type DirectionId =
  | "nocturne" | "aurora" | "editorial" | "studio" | "atelier" | "mono" | "bloom" | "pulse"
  | "noir" | "terra" | "clear" | "tide" | "forge" | "arcade" | "botanic" | "ledger" | "playground" | "gallery" | "velvet" | "dune";

/** A WebGL backdrop drawn by engine/runtime/shader.ts. No files, no licences, instant. */
export type BackdropId = "silk" | "aurora" | "mesh" | "rays" | "grid" | "liquid" | "dunes" | "topo" | "bokeh" | "ribbons" | "halftone" | "glass";

/** The upright (720 x 1280) version of a library film's picture or clip, which a screen held
 * upright plays instead (engine/runtime/upright.ts): its file, poster and subject place. */
export interface Upright {
  src: string;
  poster?: string;
  focus?: number[];
}

/** What fills a picture slot. `shader` is always there; the rest is the person's own: a photo, a
 * clip, or a 3D scene (one HTML page, made in Claude chat or anywhere) that plays behind the words.
 * A `src` of "local:<id>" is a file kept in this browser (lib/local-media.ts) until the download. */
export type Media =
  | { kind: "shader"; preset: BackdropId }
  | { kind: "image"; src: string; alt: string; /** Width over height, read when it was added. */ aspect?: number; focus?: number[]; tall?: Upright }
  | { kind: "video"; src: string; poster?: string; alt: string; aspect?: number; /** Where the subject sits across the frame (0 left, 1 right): at the start, and at the end of a clip. A tall screen crops around it. */ focus?: number[]; tall?: Upright }
  | { kind: "scene"; src: string; alt: string };

export interface Stat {
  value: string; // "12", "4.9", "98%": numbers count up, anything else shows as written
  label: string;
}

export interface Item {
  title: string;
  body: string;
}

/** One held scene of the scroll film (layout "film"): the counter's name, the headline (the accent
 * word in *stars*), one sentence, and on the last scene a price when the business sells something. */
export interface Scene {
  name: string;
  title: string;
  sub: string;
  price?: string;
}

/** A look written for one site (the build prompt's own fonts and colour tokens), worn over the
 * direction: the page keeps the direction's structure and motion but these colours and faces. */
export interface Theme {
  bg: string;
  ink: string;
  accent: string;
  display: string;
  body: string;
  /** A third face: a script for one handwritten line, or a mono for labels. */
  third?: string;
  /** The Google Fonts families, as in a css2 URL ("family=A&family=B:wght@500"). */
  google: string;
  weight: number;
  tracking: string;
  leading: number;
  case: "none" | "uppercase";
}

export interface SiteSpec {
  v: 2;
  /** The one line the person typed. */
  query: string;
  kind: "website" | "portfolio";
  /** A category id from lib/categories.ts. */
  business: string;
  city: string;
  direction: DirectionId;
  /** The page structure (engine/layouts.ts): the opening and the order of the sections. */
  layout?: LayoutId;
  /** The person picked the layout themselves: it stays, whatever media they add. */
  layoutOwn?: boolean;
  /** The sections after the opening, in order, when the person has changed them; the layout's own when unset. */
  sections?: SectionId[];
  /** What to film for each scene (the build prompt's shot list): three stills, the two moves
   * between them and the words every shot ends with. The maker turns it into prompts to copy. */
  shoot?: { stills: [string, string, string]; moves: [string, string]; look: string };
  /** The 3D studio film (runtime/studio.ts): the film's subject built in real time, for openings
   * with no film of their own yet. Its value names the subject (a film id from lib/prompt-films.ts). */
  studio?: string;
  /** The person turned the 3D studio film off. */
  studioOff?: boolean;
  /** The scroll film's three scenes (layout "film"); made from the opening's own words when unset. */
  scenes?: Scene[];
  /** The build prompt's own fonts and colours (lib/film-site.ts), over the direction's. */
  theme?: Theme;
  /** Picks the remix: alternate accent, wording and layout details. */
  seed: number;
  /** Overrides the direction's accent colour. */
  accent?: string;
  brand: { name: string; tagline: string };
  nav: { links: string[]; cta: string };
  hero: {
    eyebrow: string;
    /** Words between *stars* get the accent face. */
    title: string;
    sub: string;
    cta: string;
    cta2?: string;
    stats: Stat[];
  };
  /** A drifting strip of words under the opening: services, places, promises. */
  marquee: string[];
  intro: { kicker: string; title: string; body: string };
  features: { kicker: string; title: string; items: Item[] };
  /** A pinned scroll scene: each step takes the screen in turn. */
  process: { kicker: string; title: string; steps: Item[] };
  stats: Stat[];
  quote: { text: string; name: string; role: string };
  faq: { q: string; a: string }[];
  cta: { title: string; sub: string; button: string };
  contact: { email: string; phone: string; address: string; hours: string };
  /** `film`: a clip that plays in a pinned section while the scroll moves its story on (engine/runtime: data-vfilm). */
  media: { hero: Media; feature?: Media; gallery: Media[]; film?: Media; /** The scroll film's shot for scenes 2 and 3 (layout "film"); null keeps the default. Scene 1 is the hero. */ scenes?: (Media | null)[] };
  /** The subject and mood, written by the director. */
  look: { photo: string; video: string; mood: string };
  /** Search settings from the editor's SEO panel (engine/seo-head.ts); rules fill in what is unset. */
  seo?: SeoSettings;
  /** The 3D explorer section (engine/explore.ts): its words, the three parts its pins name, and the
   * colourways its swatches offer (the first is the site's own). Made from the subject when unset. */
  explore?: { kicker: string; title: string; sub: string; spots: Item[]; colors?: string[]; /** The own model its parts were named after. */ from?: string };
  /** The person's own 3D model (a .glb file): it stands in for our built subject in the opening's
   * 3D film and the explorer. A `src` of "local:<id>" is kept in this browser until the download. */
  model?: { src: string; name: string };
}
