import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { FORMS } from "@/engine/runtime/forms";
import { PRINTS, popsOf } from "@/engine/runtime/textures";
import { FILMS } from "@/lib/prompt-films";

// The 3D subjects are dressed like product shots: real colours (not white plastic), surface
// patterns, a small life of their own and the site's colours where it makes sense.

const TOKENS = new Set(["accent", "ink", "pop", "pop2", "pop3", "pale", "deep"]);
const HEX = /^#[0-9a-f]{6}$/i;
const PATTERNS = new Set([...PRINTS, "wood", "crust", "speckle", "weave", "terry", "leather", "marble", "brick", "sponge", "patty", "rice", "tread", "grooves", "coin", "veins", "stone", "knit", "pages", "milled"]);
const hsl = (c: string) => new THREE.Color(c).getHSL({ h: 0, s: 0, l: 0 }, THREE.SRGBColorSpace);

describe("3D subjects", () => {
  it("name only real colours, patterns and bits", () => {
    for (const [id, make] of Object.entries(FORMS)) {
      const f = make();
      for (const p of f.parts) {
        if (p.color) expect(TOKENS.has(p.color) || HEX.test(p.color), `${id} ${p.color}`).toBe(true);
        const kind = Array.isArray(p.tex) ? p.tex[0] : p.tex;
        if (kind) expect(PATTERNS.has(kind), `${id} ${kind}`).toBe(true);
        for (const [t, c] of p.grad ?? []) {
          expect(t >= 0 && t <= 1, id).toBe(true);
          expect(TOKENS.has(c) || HEX.test(c), `${id} ${c}`).toBe(true);
        }
      }
      for (const c of f.dust) expect(TOKENS.has(c) || HEX.test(c), `${id} dust ${c}`).toBe(true);
      expect(f.bits, id).toBeDefined();
    }
  });

  it("are not mostly white: most of each subject's parts carry colour or a pattern", () => {
    for (const [id, make] of Object.entries(FORMS)) {
      const parts = make().parts.filter((p) => !["glass", "prism", "glow", "gold", "metal"].includes(p.mat));
      const plainWhite = parts.filter((p) => {
        if (p.tex || p.grad || (p.color && TOKENS.has(p.color))) return false;
        const c = p.color ?? "#ffffff";
        const { s, l } = hsl(c);
        return l > 0.85 && s < 0.4;
      });
      // A tooth is white; everything round it is not.
      expect(plainWhite.length / Math.max(1, parts.length), id).toBeLessThan(0.5);
    }
  });

  it("each live part moves in a way the runtime knows, and every film keeps its subject", () => {
    for (const [id, make] of Object.entries(FORMS)) {
      for (const p of make().parts) {
        if (!p.live) continue;
        const keys = Object.keys(p.live);
        expect(keys.every((k) => ["turn", "bob", "sway", "pulse", "flicker", "phase"].includes(k)), `${id} ${keys}`).toBe(true);
        if (p.live.sway) expect(p.live.sway).toHaveLength(4);
      }
    }
    for (const f of FILMS.filter((x) => x.id !== "craft")) expect(FORMS[f.id], f.id).toBeDefined();
  });

  it("picks pops from a real accent, else against the backdrop, and keeps them off the backdrop", () => {
    // A real accent leads.
    const [a] = popsOf("#2B1A12", "#D9A35B");
    expect(Math.abs(hsl(a).h - hsl("#D9A35B").h)).toBeLessThan(0.03);
    // A white or black accent: the backdrop decides (a counterpoint to its hue).
    const [b] = popsOf("#0B8F8A", "#FFFFFF");
    const d = Math.abs(hsl(b).h - hsl("#0B8F8A").h);
    expect(Math.min(d, 1 - d)).toBeGreaterThan(0.3);
    // Every pop is a colour, never grey.
    for (const [bg, ac] of [["#8C7B6B", "#38312B"], ["#000000", "#FFFFFF"], ["#EFE7E1", "#9C6B5A"], ["#D7263D", "#FFFFFF"]]) {
      const pops = popsOf(bg, ac);
      expect(pops).toHaveLength(3);
      for (const p of pops) {
        expect(HEX.test(p)).toBe(true);
        expect(hsl(p).s).toBeGreaterThan(0.35);
      }
    }
  });
});
