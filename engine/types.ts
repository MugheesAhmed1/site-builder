import type { LayoutId, SectionId } from "./layouts";

// The site spec: everything one generated site says and shows, as plain data.
// Our rules copywriter (engine/brief.ts) writes it; engine/render.ts turns
// it into one HTML page; engine/runtime brings that page to life. The builder's preview and the
// download are the same HTML, so what you see is what you ship.

export type DirectionId =
  | "nocturne" | "aurora" | "editorial" | "studio" | "atelier" | "mono" | "bloom" | "pulse"
  | "noir" | "terra" | "clear" | "tide" | "forge" | "arcade" | "botanic" | "ledger" | "playground" | "gallery" | "velvet" | "dune";

/** A WebGL backdrop drawn by engine/runtime/shader.ts. No files, no licences, instant. */
export type BackdropId = "silk" | "aurora" | "mesh" | "rays" | "grid" | "liquid" | "dunes" | "topo";

/** What fills a picture slot. `shader` is always available; photos and video come from a provider. */
export type Media =
  | { kind: "shader"; preset: BackdropId }
  | { kind: "image"; src: string; alt: string; credit?: string; creditUrl?: string }
  | { kind: "video"; src: string; poster?: string; alt: string; credit?: string; creditUrl?: string }
  /** A living photo: a real photo and its depth map (white is near), which the runtime draws in
   * WebGL so the camera moves through it (engine/runtime/living.ts). focus is the subject's place. */
  | { kind: "living"; src: string; depth: string; alt: string; focus?: [number, number]; tint?: string; credit?: string; creditUrl?: string }
  /** A 3D object (a GLB from public/assets/3d) turning over a light backdrop. */
  | { kind: "model"; id: string; src: string; alt: string; credit?: string; creditUrl?: string };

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
  /** Set once the maker has tried footage for this site (hero clip and scroll film). */
  footage?: boolean;
  /** The one line the person typed. */
  query: string;
  kind: "website" | "portfolio";
  /** A category id from lib/categories.ts. */
  business: string;
  city: string;
  direction: DirectionId;
  /** The page structure (engine/layouts.ts): the opening and the order of the sections. */
  layout?: LayoutId;
  /** The sections after the opening, in order, when the person has changed them; the layout's own when unset. */
  sections?: SectionId[];
  /** The 3D model the 3D layouts are built around (engine/cast.ts); one that suits the business when unset. */
  star?: string;
  /** The living photo the Living layout opens on (engine/living.ts); one that suits the line when unset. */
  living?: string;
  /** The prompt-library template the site was started from (lib/prompt-templates.ts). */
  template?: string;
  /** Footage searches a template chose for its opening, tried before the business's own. */
  clips?: string[];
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
  /** What the media provider looks for, written by the director. */
  look: { photo: string; video: string; mood: string };
}
