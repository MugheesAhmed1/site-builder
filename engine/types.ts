import type { LayoutId } from "./layouts";
import type { SculptSpec } from "./sculpt";

// The site spec: everything one generated site says and shows, as plain data.
// The AI director (app/api/brief) or the rules (engine/brief.ts) write it; engine/render.ts turns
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
  /** The 3D model the 3D layouts are built around (engine/cast.ts); one that suits the business when unset. */
  star?: string;
  /** An AI-sculpted mascot made for this site (engine/sculpt.ts); on stage when star is "sculpt". */
  sculpt?: SculptSpec;
  /** A model made from the owner's photo (Photo to 3D, lib/photo3d.ts). Its GLB lives in this
   * browser's IndexedDB under id (lib/model-store.ts); on stage when star is "photo". */
  photo3d?: { id: string; name: string; credit: string };
  /** The living photo the Living layout opens on (engine/living.ts); one that suits the line when unset. */
  living?: string;
  /** The prompt-library template the site was started from (lib/prompt-templates.ts). */
  template?: string;
  /** Footage searches a template chose for its opening, tried before the business's own. */
  clips?: string[];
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
  media: { hero: Media; feature?: Media; gallery: Media[]; film?: Media };
  /** What the media provider looks for, written by the director. */
  look: { photo: string; video: string; mood: string };
}
