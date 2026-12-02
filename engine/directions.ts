import type { BackdropId, DirectionId } from "./types";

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
};

export const DIRECTION_IDS = Object.keys(DIRECTIONS) as DirectionId[];

/** The direction that fits a kind of business best, before the AI or the person says otherwise. */
export function directionFor(business: string, kind: "website" | "portfolio"): DirectionId {
  if (kind === "portfolio") return "studio";
  if (["hotel", "property"].includes(business)) return "atelier";
  if (["law", "consulting", "agency", "trades"].includes(business)) return "mono";
  if (["beauty", "school", "creator", "nonprofit"].includes(business)) return "bloom";
  if (["fitness", "events"].includes(business)) return "pulse";
  if (["food", "dentist", "health", "hospital"].includes(business)) return "editorial";
  if (["photo", "shop"].includes(business)) return "studio";
  if (business === "product") return "aurora";
  return "nocturne";
}

/** The accent for a seed: the direction's first accent, then the others as the person remixes. */
export function accentFor(d: Direction, seed: number, override?: string): string {
  if (override && /^#[0-9a-f]{6}$/i.test(override)) return override;
  return d.colors.accents[Math.abs(seed) % d.colors.accents.length];
}
