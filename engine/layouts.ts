// A layout is the page's structure: its opening (built for footage, and good with a photo or a
// backdrop too) and the order and kind of the sections after it. The direction (engine/directions)
// is the look: type, colour, backdrop. Any layout wears any look, so 14 layouts x 20 looks keep
// two sites for the same trade from looking alike. Each layout was designed around moving footage:
// where the clip sits, how it opens as you scroll, and what the page does with it afterwards.

export type LayoutId =
  | "cinema" | "billboard" | "window" | "split" | "masked" | "letterbox" | "portal"
  | "columns" | "cover" | "reel" | "horizon" | "ticker" | "mosaic" | "chapters" | "living" | "stage" | "orbit" | "film";

/** The sections a layout can use, in the order it lists them. */
export type SectionId =
  | "marquee" | "intro" | "film" | "bento" | "rows" | "sticky" | "gallery" | "process" | "stats" | "quote" | "faq" | "cta" | "finale";

/** What each section is called in the maker's section list. */
export const SECTION_NAMES: Record<SectionId, string> = {
  marquee: "Word strip",
  intro: "Statement",
  film: "Scroll clip",
  bento: "Services grid",
  rows: "Services list",
  sticky: "Services, pinned",
  gallery: "Gallery",
  process: "Steps",
  stats: "Numbers",
  quote: "Quote",
  faq: "Questions",
  cta: "Contact",
  finale: "Closing scene (3D)",
};

export interface Layout {
  id: LayoutId;
  name: string;
  /** One line for the switcher. */
  note: string;
  sections: SectionId[];
  /** 3D layouts: the whole page is built around one model (engine/cast.ts). Where it stands while
   * each section is on screen (engine/runtime/stage.ts), and which side the words take. */
  three?: { poses: Partial<Record<SectionId, string>>; sides?: Partial<Record<SectionId, "left" | "right" | "center">> };
}

export const LAYOUTS: Record<LayoutId, Layout> = {
  cinema: {
    id: "cinema",
    name: "Cinema",
    note: "Full-screen footage, the headline low and to the left",
    sections: ["marquee", "intro", "film", "bento", "gallery", "process", "stats", "quote", "faq", "cta"],
  },
  billboard: {
    id: "billboard",
    name: "Billboard",
    note: "One giant line of type sliding across the footage",
    sections: ["intro", "rows", "film", "stats", "quote", "cta"],
  },
  window: {
    id: "window",
    name: "Window",
    note: "The footage opens from a framed window to the whole screen",
    sections: ["intro", "bento", "process", "gallery", "faq", "cta"],
  },
  split: {
    id: "split",
    name: "Split",
    note: "Words on one half, footage on the other",
    sections: ["sticky", "stats", "film", "quote", "process", "faq", "cta"],
  },
  masked: {
    id: "masked",
    name: "Masked",
    note: "The footage plays inside the letters, then fills the screen",
    sections: ["intro", "film", "rows", "quote", "cta"],
  },
  letterbox: {
    id: "letterbox",
    name: "Letterbox",
    note: "A widescreen film frame whose bars open as you scroll",
    sections: ["quote", "intro", "film", "bento", "stats", "cta"],
  },
  portal: {
    id: "portal",
    name: "Portal",
    note: "A round window in the middle grows to the whole screen",
    sections: ["intro", "process", "film", "gallery", "bento", "faq", "cta"],
  },
  columns: {
    id: "columns",
    name: "Columns",
    note: "The footage in three tall columns that drift apart",
    sections: ["marquee", "rows", "film", "gallery", "stats", "quote", "cta"],
  },
  cover: {
    id: "cover",
    name: "Cover",
    note: "A magazine cover: masthead, cover lines, footage behind",
    sections: ["intro", "bento", "film", "quote", "gallery", "faq", "cta"],
  },
  reel: {
    id: "reel",
    name: "Reel",
    note: "An upright phone-shaped clip beside the words",
    sections: ["marquee", "sticky", "stats", "process", "faq", "cta"],
  },
  horizon: {
    id: "horizon",
    name: "Horizon",
    note: "The footage rises under a curved edge below the headline",
    sections: ["intro", "gallery", "film", "bento", "process", "quote", "cta"],
  },
  ticker: {
    id: "ticker",
    name: "Ticker",
    note: "Live-broadcast feel: a running ticker, place and time",
    sections: ["stats", "rows", "film", "faq", "cta"],
  },
  mosaic: {
    id: "mosaic",
    name: "Mosaic",
    note: "Footage, pictures and numbers in one grid",
    sections: ["intro", "bento", "film", "process", "stats", "faq", "cta"],
  },
  chapters: {
    id: "chapters",
    name: "Chapters",
    note: "The opening is a film in three chapters as you scroll",
    sections: ["intro", "sticky", "quote", "faq", "cta"],
  },
  living: {
    id: "living",
    name: "Living photo",
    note: "A real photo turns 3D: the camera glides into it as you scroll",
    sections: ["intro", "bento", "film", "quote", "stats", "faq", "cta"],
  },
  film: {
    id: "film",
    name: "Scroll film",
    note: "A pinned full-screen film in three held scenes, with a counter and progress line",
    sections: ["marquee", "intro", "bento", "gallery", "process", "quote", "faq", "cta"],
  },
  stage: {
    id: "stage",
    name: "Stage",
    note: "A 3D character or object walks the page with you, section by section",
    sections: ["intro", "rows", "film", "stats", "quote", "faq", "finale"],
    three: { poses: { intro: "right", rows: "left", film: "away", stats: "right", quote: "left", faq: "right", finale: "cta" } },
  },
  orbit: {
    id: "orbit",
    name: "Orbit",
    note: "A 3D model in the middle turns a full circle as the page goes by",
    sections: ["intro", "rows", "stats", "film", "quote", "faq", "finale"],
    three: {
      poses: { intro: "orbit-r", rows: "orbit-l", stats: "orbit-r", film: "away", quote: "orbit-l", faq: "orbit-r", finale: "orbit-cta" },
      sides: { intro: "left", rows: "right", stats: "left", quote: "right", faq: "left", finale: "center" },
    },
  },
};

export const LAYOUT_IDS = Object.keys(LAYOUTS) as LayoutId[];

/** Layouts that suit each kind of business. */
const FITS: Record<string, LayoutId[]> = {
  portfolio: ["masked", "billboard", "cover", "columns", "letterbox", "chapters", "orbit", "living"],
  hotel: ["window", "letterbox", "horizon", "portal", "chapters", "cinema", "living"],
  property: ["window", "split", "horizon", "mosaic", "chapters", "living"],
  law: ["split", "cover", "letterbox", "window", "mosaic", "living"],
  consulting: ["split", "mosaic", "ticker", "window", "horizon", "orbit", "living"],
  agency: ["masked", "billboard", "columns", "cover", "chapters", "ticker", "stage", "living"],
  trades: ["ticker", "split", "mosaic", "cinema", "billboard", "living"],
  auto: ["letterbox", "billboard", "cinema", "chapters", "masked", "orbit", "living"],
  beauty: ["reel", "cover", "portal", "columns", "split", "living"],
  school: ["mosaic", "horizon", "split", "reel", "window", "stage", "living"],
  creator: ["reel", "columns", "masked", "billboard", "ticker", "stage", "living"],
  nonprofit: ["horizon", "chapters", "window", "split", "mosaic", "living"],
  fitness: ["billboard", "reel", "ticker", "columns", "chapters", "stage", "living"],
  events: ["ticker", "masked", "billboard", "letterbox", "columns", "stage", "living"],
  food: ["portal", "cover", "reel", "window", "cinema", "columns", "living", "film"],
  dentist: ["split", "window", "horizon", "mosaic", "portal", "living"],
  health: ["split", "horizon", "window", "chapters", "mosaic", "living"],
  hospital: ["split", "mosaic", "horizon", "window", "living"],
  photo: ["columns", "letterbox", "masked", "cover", "chapters", "living"],
  shop: ["reel", "cover", "mosaic", "billboard", "columns", "orbit", "living"],
  product: ["chapters", "portal", "window", "masked", "reel", "stage", "living", "film"],
  pets: ["reel", "portal", "mosaic", "horizon", "columns", "stage", "living"],
};
const ANY: LayoutId[] = ["cinema", "window", "split", "mosaic", "chapters", "horizon", "living", "stage", "orbit"];

/** The layouts that suit a business. */
export function layoutsFor(business: string, kind: "website" | "portfolio"): LayoutId[] {
  return FITS[kind === "portfolio" ? "portfolio" : business] ?? ANY;
}

/** The layout for a business before the person picks one. The turn is a number made from the
 * owner's line (and the seed), so two bakeries described differently get different structures. */
export function layoutFor(business: string, kind: "website" | "portfolio", turn = 0): LayoutId {
  const list = layoutsFor(business, kind);
  return list[Math.abs(Math.floor(turn)) % list.length];
}

/** A layout without a 3D model on stage that suits the business, for leaving a 3D layout. */
export function flatLayoutFor(business: string, kind: "website" | "portfolio", turn = 0, not?: LayoutId): LayoutId {
  const list = layoutsFor(business, kind).filter((id) => !LAYOUTS[id].three && id !== not);
  return list.length ? list[Math.abs(Math.floor(turn)) % list.length] : "cinema";
}

export const isLayout = (x: unknown): x is LayoutId => typeof x === "string" && x in LAYOUTS;
