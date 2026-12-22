import type { BackdropId, DirectionId, Theme } from "./types";

// A design direction is a whole art direction, not a colour swap: its own type pairing, palette,
// opening, section layouts and backdrop. Each was designed by hand against a reference page of
// the same kind of business; the generator only chooses between them and fills them.

export interface Direction {
  id: DirectionId;
  name: string;
  /** One line for the switcher. */
  note: string;
  mode: "dark" | "light";
  fonts: { display: string; accent: string; body: string; mono: string; google: string };
  /** Display weight and tracking, so each face is set the way it looks best. */
  display: { weight: number; tracking: string; leading: number; case: "none" | "uppercase" };
  colors: { bg: string; surface: string; ink: string; muted: string; line: string; accents: string[] };
  backdrop: BackdropId;
  /** Backdrop colours, darkest first. */
  glow: [string, string, string];
  hero: "center" | "split" | "kinetic" | "poster";
  radius: number;
}

/** How each look moves its 3D model (layouts Stage and Orbit): calm looks glide and linger, lively
 * ones bounce along, bold ones snap from pose to pose and lean hard into the scroll. */
export const TEMPO: Record<DirectionId, "calm" | "lively" | "bold"> = {
  nocturne: "calm", editorial: "calm", atelier: "calm", gallery: "calm", velvet: "calm", dune: "calm", ledger: "calm", botanic: "calm", clear: "calm", terra: "calm", tide: "calm", mono: "calm",
  aurora: "lively", studio: "lively", bloom: "lively", playground: "lively", arcade: "lively",
  pulse: "bold", forge: "bold", noir: "bold",
};

export const DIRECTIONS: Record<DirectionId, Direction> = {
  nocturne: {
    id: "nocturne",
    name: "Nocturne",
    note: "Cinematic and dark, a film-like opening",
    mode: "dark",
    fonts: {
      display: "Inter Tight",
      accent: "Instrument Serif",
      body: "Inter",
      mono: "JetBrains Mono",
      google: "family=Inter+Tight:wght@500;600;700&family=Instrument+Serif:ital@0;1&family=Inter:wght@400;500&family=JetBrains+Mono:wght@400",
    },
    display: { weight: 600, tracking: "-0.045em", leading: 0.95, case: "none" },
    colors: { bg: "#07070a", surface: "#111116", ink: "#f5f4f1", muted: "#9a9aa3", line: "rgba(255,255,255,.09)", accents: ["#e9c27b", "#9db4ff", "#f08a6c", "#8fe0c0"] },
    backdrop: "silk",
    glow: ["#07070a", "#2a2440", "#e9c27b"],
    hero: "center",
    radius: 22,
  },
  aurora: {
    id: "aurora",
    name: "Aurora",
    note: "Glowing light for tech, AI and finance",
    mode: "dark",
    fonts: {
      display: "Geist",
      accent: "Instrument Serif",
      body: "Geist",
      mono: "Geist Mono",
      google: "family=Geist:wght@400;500;600;700&family=Instrument+Serif:ital@0;1&family=Geist+Mono:wght@400",
    },
    display: { weight: 600, tracking: "-0.05em", leading: 0.98, case: "none" },
    colors: { bg: "#050510", surface: "#0d0d1c", ink: "#f3f3ff", muted: "#9696b4", line: "rgba(160,160,255,.12)", accents: ["#8b7bff", "#3ee0c8", "#ff7ac6", "#5aa2ff"] },
    backdrop: "aurora",
    glow: ["#050510", "#1b1660", "#8b7bff"],
    hero: "center",
    radius: 18,
  },
  editorial: {
    id: "editorial",
    name: "Editorial",
    note: "Warm paper and a serif, for places people visit",
    mode: "light",
    fonts: {
      display: "Fraunces",
      accent: "Fraunces",
      body: "Inter",
      mono: "JetBrains Mono",
      google: "family=Fraunces:ital,opsz,wght@0,9..144,300;0,9..144,400;1,9..144,300;1,9..144,400&family=Inter:wght@400;500;600&family=JetBrains+Mono:wght@400",
    },
    display: { weight: 300, tracking: "-0.035em", leading: 1, case: "none" },
    colors: { bg: "#f3efe7", surface: "#ebe5d9", ink: "#1b1915", muted: "#6c665b", line: "rgba(27,25,21,.12)", accents: ["#b4532a", "#2f5d50", "#8a6a2f", "#3b4f7a"] },
    backdrop: "mesh",
    glow: ["#efe8da", "#e3cdb0", "#b4532a"],
    hero: "split",
    radius: 4,
  },
  studio: {
    id: "studio",
    name: "Studio",
    note: "Loud kinetic type for creative and fitness brands",
    mode: "light",
    fonts: {
      display: "Archivo",
      accent: "Instrument Serif",
      body: "Inter",
      mono: "JetBrains Mono",
      google: "family=Archivo:wdth,wght@62..125,800;62..125,900&family=Instrument+Serif:ital@0;1&family=Inter:wght@400;500;600&family=JetBrains+Mono:wght@400",
    },
    display: { weight: 900, tracking: "-0.04em", leading: 0.86, case: "uppercase" },
    colors: { bg: "#f2f1ec", surface: "#e6e4dc", ink: "#0d0d0d", muted: "#5f5e58", line: "rgba(13,13,13,.14)", accents: ["#ff4b1f", "#2747ff", "#00a676", "#d6ff3f"] },
    backdrop: "rays",
    glow: ["#0d0d0d", "#2b2b2b", "#ff4b1f"],
    hero: "kinetic",
    radius: 0,
  },
  atelier: {
    id: "atelier",
    name: "Atelier",
    note: "Quiet luxury for hotels, homes and fashion",
    mode: "dark",
    fonts: {
      display: "Cormorant Garamond",
      accent: "Cormorant Garamond",
      body: "Manrope",
      mono: "JetBrains Mono",
      google: "family=Cormorant+Garamond:ital,wght@0,400;0,500;1,400&family=Manrope:wght@400;500;600&family=JetBrains+Mono:wght@400",
    },
    display: { weight: 400, tracking: "-0.02em", leading: 0.95, case: "none" },
    colors: { bg: "#0e1612", surface: "#16201b", ink: "#efe8d8", muted: "#a5a594", line: "rgba(239,232,216,.12)", accents: ["#c9a45c", "#d8b4a0", "#9fb8a0", "#e6d3a3"] },
    backdrop: "silk",
    glow: ["#0b120e", "#1f3328", "#c9a45c"],
    hero: "poster",
    radius: 2,
  },
  mono: {
    id: "mono",
    name: "Mono",
    note: "Swiss and exact, for firms and advisers",
    mode: "light",
    fonts: {
      display: "Inter Tight",
      accent: "Instrument Serif",
      body: "Inter",
      mono: "JetBrains Mono",
      google: "family=Inter+Tight:wght@500;600;700&family=Instrument+Serif:ital@0;1&family=Inter:wght@400;500;600&family=JetBrains+Mono:wght@400",
    },
    display: { weight: 600, tracking: "-0.055em", leading: 0.92, case: "none" },
    colors: { bg: "#fafaf8", surface: "#efefeb", ink: "#0a0a0a", muted: "#666660", line: "rgba(10,10,10,.12)", accents: ["#2448ff", "#ff5a1f", "#0a0a0a", "#0f8a5f"] },
    backdrop: "mesh",
    glow: ["#f4f4f0", "#dfe3f5", "#2448ff"],
    hero: "center",
    radius: 6,
  },
  bloom: {
    id: "bloom",
    name: "Bloom",
    note: "Soft, warm and friendly, for care and learning",
    mode: "light",
    fonts: {
      display: "Bricolage Grotesque",
      accent: "Instrument Serif",
      body: "Inter",
      mono: "JetBrains Mono",
      google: "family=Bricolage+Grotesque:opsz,wght@12..96,500;12..96,700&family=Instrument+Serif:ital@0;1&family=Inter:wght@400;500;600&family=JetBrains+Mono:wght@400",
    },
    display: { weight: 600, tracking: "-0.04em", leading: 0.95, case: "none" },
    colors: { bg: "#fbf3ee", surface: "#f5e6de", ink: "#2a1a17", muted: "#7f6a64", line: "rgba(42,26,23,.12)", accents: ["#ef6f53", "#7a63f0", "#2f9e7a", "#e5a33a"] },
    backdrop: "mesh",
    glow: ["#fbefe8", "#f7cfc0", "#ef6f53"],
    hero: "split",
    radius: 28,
  },
  pulse: {
    id: "pulse",
    name: "Pulse",
    note: "Loud and electric, for sport, nights and events",
    mode: "dark",
    fonts: {
      display: "Anton",
      accent: "Instrument Serif",
      body: "Inter",
      mono: "JetBrains Mono",
      google: "family=Anton&family=Instrument+Serif:ital@0;1&family=Inter:wght@400;500;600&family=JetBrains+Mono:wght@400",
    },
    display: { weight: 400, tracking: "-0.01em", leading: 0.9, case: "uppercase" },
    colors: { bg: "#080808", surface: "#121212", ink: "#f4f4f0", muted: "#8f8f8a", line: "rgba(255,255,255,.1)", accents: ["#c6ff3d", "#ff3d6e", "#3dd9ff", "#ffb03d"] },
    backdrop: "rays",
    glow: ["#050505", "#1a1a1a", "#c6ff3d"],
    hero: "poster",
    radius: 0,
  },
  noir: {
    id: "noir",
    name: "Noir",
    note: "Black and white with a red mark, for photo, fashion and law",
    mode: "dark",
    fonts: {
      display: "Playfair Display",
      accent: "Playfair Display",
      body: "Inter",
      mono: "JetBrains Mono",
      google: "family=Playfair+Display:ital,wght@0,400;0,600;1,400&family=Inter:wght@400;500;600&family=JetBrains+Mono:wght@400",
    },
    display: { weight: 500, tracking: "-0.03em", leading: 0.98, case: "none" },
    colors: { bg: "#0a0a0a", surface: "#151515", ink: "#f2f0eb", muted: "#9b9892", line: "rgba(255,255,255,.1)", accents: ["#d8352a", "#e8e2d4", "#b8a27a", "#8aa0b8"] },
    backdrop: "silk",
    glow: ["#060606", "#262626", "#d8d4cc"],
    hero: "split",
    radius: 0,
  },
  terra: {
    id: "terra",
    name: "Terra",
    note: "Clay, linen and a warm serif, for kitchens, farms and makers",
    mode: "light",
    fonts: {
      display: "Young Serif",
      accent: "Instrument Serif",
      body: "Inter",
      mono: "JetBrains Mono",
      google: "family=Young+Serif&family=Instrument+Serif:ital@0;1&family=Inter:wght@400;500;600&family=JetBrains+Mono:wght@400",
    },
    display: { weight: 400, tracking: "-0.03em", leading: 1, case: "none" },
    colors: { bg: "#f1e7d8", surface: "#e7d9c4", ink: "#2b1d14", muted: "#7a6552", line: "rgba(43,29,20,.13)", accents: ["#b5532e", "#6b7a3a", "#c8902f", "#7d3f2b"] },
    backdrop: "dunes",
    glow: ["#f3e9da", "#d9b58e", "#b5532e"],
    hero: "poster",
    radius: 10,
  },
  clear: {
    id: "clear",
    name: "Clear",
    note: "Bright, calm and clean, for clinics and care",
    mode: "light",
    fonts: {
      display: "Plus Jakarta Sans",
      accent: "Instrument Serif",
      body: "Plus Jakarta Sans",
      mono: "JetBrains Mono",
      google: "family=Plus+Jakarta+Sans:wght@400;500;600;700&family=Instrument+Serif:ital@0;1&family=JetBrains+Mono:wght@400",
    },
    display: { weight: 600, tracking: "-0.045em", leading: 0.98, case: "none" },
    colors: { bg: "#f5f8fb", surface: "#e9f0f6", ink: "#0f1d2b", muted: "#5b6b7b", line: "rgba(15,29,43,.1)", accents: ["#1f7ae0", "#13a89e", "#6a5cff", "#e0723a"] },
    backdrop: "mesh",
    glow: ["#f2f7fb", "#cfe4f6", "#1f7ae0"],
    hero: "center",
    radius: 20,
  },
  tide: {
    id: "tide",
    name: "Tide",
    note: "Deep water and soft light, for the coast, travel and wellness",
    mode: "dark",
    fonts: {
      display: "DM Serif Display",
      accent: "DM Serif Display",
      body: "DM Sans",
      mono: "JetBrains Mono",
      google: "family=DM+Serif+Display:ital@0;1&family=DM+Sans:wght@400;500;600&family=JetBrains+Mono:wght@400",
    },
    display: { weight: 400, tracking: "-0.02em", leading: 0.98, case: "none" },
    colors: { bg: "#06161b", surface: "#0c2229", ink: "#eef6f4", muted: "#8fb0ae", line: "rgba(200,240,235,.12)", accents: ["#5fd4c4", "#f2c58a", "#8ab8ff", "#f08a7a"] },
    backdrop: "liquid",
    glow: ["#041014", "#0f3a44", "#5fd4c4"],
    hero: "center",
    radius: 16,
  },
  forge: {
    id: "forge",
    name: "Forge",
    note: "Steel and sparks, for trades, garages and builders",
    mode: "dark",
    fonts: {
      display: "Barlow Condensed",
      accent: "Instrument Serif",
      body: "Barlow",
      mono: "JetBrains Mono",
      google: "family=Barlow+Condensed:wght@700;800&family=Instrument+Serif:ital@0;1&family=Barlow:wght@400;500;600&family=JetBrains+Mono:wght@400",
    },
    display: { weight: 800, tracking: "-0.01em", leading: 0.88, case: "uppercase" },
    colors: { bg: "#0e0f10", surface: "#17191b", ink: "#f1efe9", muted: "#93918b", line: "rgba(255,255,255,.1)", accents: ["#ff7a1a", "#ffd23d", "#4cc3ff", "#e8e6df"] },
    backdrop: "rays",
    glow: ["#08090a", "#22262a", "#ff7a1a"],
    hero: "kinetic",
    radius: 2,
  },
  arcade: {
    id: "arcade",
    name: "Arcade",
    note: "Neon grid at night, for games, music and tech launches",
    mode: "dark",
    fonts: {
      display: "Unbounded",
      accent: "Instrument Serif",
      body: "Space Grotesk",
      mono: "JetBrains Mono",
      google: "family=Unbounded:wght@600;800&family=Instrument+Serif:ital@0;1&family=Space+Grotesk:wght@400;500;600&family=JetBrains+Mono:wght@400",
    },
    display: { weight: 800, tracking: "-0.05em", leading: 0.95, case: "none" },
    colors: { bg: "#07041a", surface: "#110a2b", ink: "#f4f0ff", muted: "#a39bc8", line: "rgba(200,180,255,.14)", accents: ["#ff3dd8", "#3df2ff", "#c6ff3d", "#ffb03d"] },
    backdrop: "grid",
    glow: ["#05021a", "#2a0a4a", "#ff3dd8"],
    hero: "center",
    radius: 14,
  },
  botanic: {
    id: "botanic",
    name: "Botanic",
    note: "Leaf green and fine type, for gardens, wellness and good causes",
    mode: "light",
    fonts: {
      display: "Newsreader",
      accent: "Newsreader",
      body: "Inter",
      mono: "JetBrains Mono",
      google: "family=Newsreader:ital,opsz,wght@0,6..72,400;0,6..72,500;1,6..72,400&family=Inter:wght@400;500;600&family=JetBrains+Mono:wght@400",
    },
    display: { weight: 400, tracking: "-0.035em", leading: 1, case: "none" },
    colors: { bg: "#eef1e7", surface: "#e2e8d8", ink: "#16241a", muted: "#5d6b5f", line: "rgba(22,36,26,.12)", accents: ["#2f6b3f", "#c0783a", "#6a7fd1", "#a3a03a"] },
    backdrop: "topo",
    glow: ["#edf1e6", "#cddcc4", "#2f6b3f"],
    hero: "split",
    radius: 14,
  },
  ledger: {
    id: "ledger",
    name: "Ledger",
    note: "Navy, gold and exact numbers, for finance and property",
    mode: "dark",
    fonts: {
      display: "IBM Plex Sans",
      accent: "IBM Plex Serif",
      body: "IBM Plex Sans",
      mono: "IBM Plex Mono",
      google: "family=IBM+Plex+Sans:wght@400;500;600&family=IBM+Plex+Serif:ital,wght@1,400&family=IBM+Plex+Mono:wght@400",
    },
    display: { weight: 600, tracking: "-0.04em", leading: 0.98, case: "none" },
    colors: { bg: "#08111f", surface: "#0f1b2e", ink: "#eef2f8", muted: "#8e9bb0", line: "rgba(180,200,240,.12)", accents: ["#d9b66b", "#4fa3ff", "#5fd49b", "#e98a6b"] },
    backdrop: "topo",
    glow: ["#060d18", "#13233d", "#d9b66b"],
    hero: "center",
    radius: 8,
  },
  playground: {
    id: "playground",
    name: "Playground",
    note: "Round, bright and happy, for schools, kids and pets",
    mode: "light",
    fonts: {
      display: "Fredoka",
      accent: "Instrument Serif",
      body: "Nunito",
      mono: "JetBrains Mono",
      google: "family=Fredoka:wght@500;600;700&family=Instrument+Serif:ital@0;1&family=Nunito:wght@400;600;700&family=JetBrains+Mono:wght@400",
    },
    display: { weight: 600, tracking: "-0.03em", leading: 0.95, case: "none" },
    colors: { bg: "#fff8ec", surface: "#fdeccd", ink: "#1f1a3a", muted: "#6c6585", line: "rgba(31,26,58,.12)", accents: ["#ff6b4a", "#3a7bff", "#1fb57a", "#ffb81f"] },
    backdrop: "mesh",
    glow: ["#fff6e6", "#ffd9a8", "#3a7bff"],
    hero: "split",
    radius: 32,
  },
  gallery: {
    id: "gallery",
    name: "Gallery",
    note: "White walls and big type, for artists, architects and studios",
    mode: "light",
    fonts: {
      display: "Syne",
      accent: "Instrument Serif",
      body: "Inter",
      mono: "JetBrains Mono",
      google: "family=Syne:wght@600;700;800&family=Instrument+Serif:ital@0;1&family=Inter:wght@400;500;600&family=JetBrains+Mono:wght@400",
    },
    display: { weight: 700, tracking: "-0.05em", leading: 0.9, case: "none" },
    colors: { bg: "#fbfbfa", surface: "#f0f0ee", ink: "#111111", muted: "#6b6b68", line: "rgba(17,17,17,.1)", accents: ["#111111", "#ff4f2b", "#3b5bff", "#c9b28a"] },
    backdrop: "topo",
    glow: ["#fbfbfa", "#e6e6e2", "#111111"],
    hero: "kinetic",
    radius: 0,
  },
  velvet: {
    id: "velvet",
    name: "Velvet",
    note: "Deep red velvet and gold, for restaurants, bars and salons",
    mode: "dark",
    fonts: {
      display: "Bodoni Moda",
      accent: "Bodoni Moda",
      body: "Jost",
      mono: "JetBrains Mono",
      google: "family=Bodoni+Moda:ital,opsz,wght@0,6..96,400;0,6..96,500;1,6..96,400&family=Jost:wght@400;500;600&family=JetBrains+Mono:wght@400",
    },
    display: { weight: 400, tracking: "-0.03em", leading: 0.95, case: "none" },
    colors: { bg: "#170709", surface: "#230c10", ink: "#f6e9e2", muted: "#b89a95", line: "rgba(246,233,226,.12)", accents: ["#e3b17a", "#f08aa0", "#c9d6a3", "#f2d3b0"] },
    backdrop: "liquid",
    glow: ["#120406", "#4a1018", "#e3b17a"],
    hero: "poster",
    radius: 4,
  },
  dune: {
    id: "dune",
    name: "Dune",
    note: "Sand, sun and slow time, for retreats, villas and travel",
    mode: "light",
    fonts: {
      display: "Marcellus",
      accent: "Instrument Serif",
      body: "Karla",
      mono: "JetBrains Mono",
      google: "family=Marcellus&family=Instrument+Serif:ital@0;1&family=Karla:wght@400;500;600&family=JetBrains+Mono:wght@400",
    },
    display: { weight: 400, tracking: "-0.02em", leading: 1, case: "none" },
    colors: { bg: "#f4ece0", surface: "#eadfcd", ink: "#2a2118", muted: "#7c6e5d", line: "rgba(42,33,24,.12)", accents: ["#c46a3a", "#3f7a8c", "#a88a3c", "#7a4f8c"] },
    backdrop: "dunes",
    glow: ["#f6eee2", "#e2c39a", "#c46a3a"],
    hero: "center",
    radius: 12,
  },
};

export const DIRECTION_IDS = Object.keys(DIRECTIONS) as DirectionId[];

/** Directions that suit each kind of business, best first. */
const FITS: Record<string, DirectionId[]> = {
  portfolio: ["studio", "gallery", "noir", "mono"],
  hotel: ["atelier", "tide", "dune"],
  property: ["atelier", "dune", "ledger"],
  law: ["mono", "noir", "ledger"],
  consulting: ["mono", "ledger", "clear"],
  agency: ["mono", "gallery", "noir"],
  trades: ["forge", "mono"],
  auto: ["forge", "nocturne", "noir"],
  beauty: ["bloom", "velvet", "botanic"],
  school: ["playground", "bloom"],
  creator: ["bloom", "arcade", "gallery"],
  nonprofit: ["botanic", "bloom"],
  fitness: ["pulse", "forge"],
  events: ["pulse", "arcade", "velvet"],
  food: ["editorial", "terra", "velvet"],
  dentist: ["clear", "editorial"],
  health: ["clear", "botanic", "editorial"],
  hospital: ["clear", "editorial"],
  photo: ["noir", "studio", "gallery"],
  shop: ["studio", "noir", "terra"],
  product: ["aurora", "arcade", "tide"],
  pets: ["playground", "bloom"],
};

/** The direction that fits a kind of business, before the AI or the person says otherwise. The
 * seed turns through the ones that fit, so two sites for the same trade need not look alike. */
export function directionFor(business: string, kind: "website" | "portfolio", seed = 0): DirectionId {
  const list = FITS[kind === "portfolio" ? "portfolio" : business] ?? ["nocturne", "aurora", "tide"];
  return list[Math.abs(seed) % list.length];
}

/** The accent for a seed: the direction's first accent, then the others as the person remixes. */
export function accentFor(d: Direction, seed: number, override?: string): string {
  if (override && /^#[0-9a-f]{6}$/i.test(override)) return override;
  return d.colors.accents[Math.abs(seed) % d.colors.accents.length];
}

const rgbOf = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
export const mixHex = (a: string, b: string, t: number) => "#" + rgbOf(a).map((v, i) => Math.round(v + (rgbOf(b)[i] - v) * t).toString(16).padStart(2, "0")).join("");
const luma = (h: string) => {
  const [r, g, b] = rgbOf(h).map((v) => v / 255);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

/** A direction wearing a site's own theme (the build prompt's colour tokens and fonts): the same
 * structure, radius and motion, with the theme's page colour, ink, accent and faces. */
export function themed(d: Direction, t?: Theme): Direction {
  if (!t || !/^#[0-9a-f]{6}$/i.test(t.bg) || !/^#[0-9a-f]{6}$/i.test(t.ink)) return d;
  const mode = luma(t.bg) < 0.45 ? "dark" : "light";
  const mono = t.third && /mono/i.test(t.third) ? t.third : d.fonts.mono;
  const script = t.third && !/mono/i.test(t.third) ? t.third : t.display;
  const [r, g, b] = rgbOf(t.ink);
  return {
    ...d,
    mode,
    fonts: { display: t.display, accent: script, body: t.body, mono, google: t.google + (t.third && /mono/i.test(t.third) ? "" : `&family=${mono.replace(/ /g, "+")}`) },
    display: { weight: t.weight, tracking: t.tracking, leading: t.leading, case: t.case },
    colors: {
      bg: t.bg,
      surface: mixHex(t.bg, t.ink, 0.05),
      ink: t.ink,
      muted: mixHex(t.ink, t.bg, 0.4),
      line: `rgba(${r},${g},${b},.1)`,
      accents: [t.accent, ...d.colors.accents],
    },
    glow: [mixHex(t.bg, "#000000", 0.35), mixHex(t.bg, t.accent, 0.25), t.accent],
  };
}
