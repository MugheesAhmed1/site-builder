// The page's structure: the scroll-film opening (three held scenes over full-screen footage, as the
// build prompt describes it) and the sections after it, which the person can add, remove and
// reorder in the maker. The direction (engine/directions) and the prompt's theme are the look.

export type LayoutId = "film";

/** The sections that can follow the film, in any order. */
export type SectionId =
  | "marquee" | "intro" | "film" | "bento" | "rows" | "sticky" | "gallery" | "process" | "stats" | "quote" | "faq" | "cta";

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
};

export interface Layout {
  id: LayoutId;
  name: string;
  note: string;
  /** The sections after the opening, in order, until the person changes them. */
  sections: SectionId[];
}

export const LAYOUTS: Record<LayoutId, Layout> = {
  film: {
    id: "film",
    name: "Scroll film",
    note: "A pinned full-screen film in three held scenes, with a counter and progress line",
    sections: ["marquee", "intro", "bento", "gallery", "process", "quote", "faq", "cta"],
  },
};

export const LAYOUT_IDS = Object.keys(LAYOUTS) as LayoutId[];

export const isLayout = (x: unknown): x is LayoutId => typeof x === "string" && x in LAYOUTS;
