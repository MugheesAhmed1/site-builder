// The 3D subjects: each film's subject (lib/prompt-films.ts ids) built from simple solids (lathe
// profiles, rounded boxes, extruded side profiles), as parts that can come apart and back. Shared
// by the opening's studio film (runtime/studio.ts) and the 3D explorer section (runtime/explore.ts),
// built into public/engine/studio.js.
//
// A part can carry `spot` (the explorer's numbered pin sits on it: 1, 2, 3, in the order of the
// site's explore.spots) and `paint` (the colourway swatches recolour it, with the accent parts).
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
export type V3 = [number, number, number];
export type Mat = "glass" | "tint" | "liquid" | "ceramic" | "metal" | "gold" | "matte" | "gloss" | "glow" | "paper";
export interface Part {
  geo: THREE.BufferGeometry;
  mat: Mat;
  /** A hex colour, or "accent" / "ink" for the site's own. */
  color?: string;
  at?: V3;
  rot?: V3;
  /** Where it goes in the exploded view, and how it turns on the way. */
  out?: V3;
  spin?: V3;
  /** Draw many copies (sesame, kibble, toppings): positions. */
  many?: V3[];
  /** The 3D explorer's pin on this part: 1, 2 or 3 (the site's explore.spots, in order). */
  spot?: number;
  /** The colourway swatches recolour this part (as well as every "accent" part). */
  paint?: boolean;
}
export interface Form {
  parts: Part[];
  /** The particles' colours. */
  dust: [string, string];
}

export const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const seg = (t: number, a: number, b: number) => clamp((t - a) / (b - a));
export const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
export const TAU = Math.PI * 2;

// Geometry helpers. Profiles are [radius, height] pairs turned on a lathe; smooth ones go through
// a spline first, so edges read as moulded, not faceted.
const lathe = (pts: number[][], smooth = true, n = 96) => {
  const v = pts.map(([r, y]) => new THREE.Vector2(r, y));
  return new THREE.LatheGeometry(smooth ? new THREE.SplineCurve(v).getPoints(pts.length * 10) : v, n);
};
const cyl = (r: number, h: number, r2 = r, open = false) => new THREE.CylinderGeometry(r, r2, h, 96, 1, open);
const sph = (r: number, sx = 1, sy = 1, sz = 1) => new THREE.SphereGeometry(r, 64, 48).scale(sx, sy, sz);
const box = (w: number, h: number, d: number, r = 0.04) => new RoundedBoxGeometry(w, h, d, 4, Math.min(r, w / 2, h / 2, d / 2));
const torus = (R: number, r: number, arc = TAU) => new THREE.TorusGeometry(R, r, 32, 128, arc);
/** A side profile (x, y points, smoothed through a spline when asked) extruded to a depth, soft
 * edged and centred front to back: soles, uppers, garments. */
const slab = (pts: number[][], depth: number, soft = 0.06, smooth = false) => {
  const shape = new THREE.Shape();
  const v = pts.map(([x, y]) => new THREE.Vector2(x, y));
  const line = smooth ? new THREE.SplineCurve([...v, v[0]]).getPoints(pts.length * 12) : v;
  shape.setFromPoints(line);
  const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: soft > 0, bevelThickness: soft, bevelSize: soft * 0.8, bevelSegments: 6, curveSegments: 24 });
  g.translate(0, 0, -depth / 2);
  g.computeVertexNormals();
  return g;
};
const ring = (n: number, r: number, y: number, jitter = 0, seed = 1): V3[] => {
  let s = seed;
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647) - 0.5;
  return Array.from({ length: n }, (_, i) => {
    const a = (i / n) * TAU + rnd() * jitter;
    const rr = r * (1 + rnd() * jitter);
    return [Math.cos(a) * rr, y + rnd() * jitter * 0.2, Math.sin(a) * rr];
  });
};
const disc = (n: number, r: number, y: number, seed = 3): V3[] => {
  let s = seed;
  const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  return Array.from({ length: n }, () => {
    const a = rnd() * TAU;
    const rr = Math.sqrt(rnd()) * r;
    return [Math.cos(a) * rr, y, Math.sin(a) * rr];
  });
};

/** Each film's subject (lib/prompt-films.ts ids), as parts that come apart and back. */
export const FORMS: Record<string, () => Form> = {
  juice: () => ({
    parts: [
      { geo: lathe([[0, 0.06], [0.5, 0.06], [0.51, 0.12], [0.51, 1.12], [0, 1.12]]), mat: "liquid", color: "#F59A23", spot: 1 },
      { geo: lathe([[0, 0], [0.52, 0], [0.56, 0.06], [0.56, 1.15], [0.5, 1.42], [0.22, 1.72], [0.19, 1.95], [0.21, 2], [0, 2]]), mat: "glass", out: [0, 0.55, 0], spot: 2 },
      { geo: cyl(0.565, 0.5, 0.565, true), mat: "paper", color: "#F5EFE4", at: [0, 0.62, 0], out: [0, 0.2, 0], spin: [0, 1.2, 0], paint: true },
      { geo: cyl(0.23, 0.24), mat: "gloss", color: "accent", at: [0, 2.12, 0], out: [0, 1.25, 0], spin: [0.5, 0, 0.3], spot: 3 },
    ],
    dust: ["#F59A23", "#FFD15C"],
  }),
  coffee: () => ({
    parts: [
      { geo: lathe([[0, 0], [1.0, 0], [1.12, 0.07], [1.16, 0.14], [0.98, 0.1], [0.46, 0.07], [0, 0.07]]), mat: "ceramic", color: "#F2EEE8", out: [0, -0.35, 0], spot: 3, paint: true },
      { geo: lathe([[0, 0.1], [0.42, 0.1], [0.6, 0.3], [0.7, 0.75], [0.72, 1.02], [0.66, 1.02], [0.62, 0.78], [0.5, 0.36], [0, 0.32]]), mat: "ceramic", color: "#F2EEE8", out: [0, 0.55, 0], spot: 2, paint: true },
      { geo: torus(0.22, 0.055, Math.PI * 1.15), mat: "ceramic", color: "#F2EEE8", at: [0.7, 0.62, 0], rot: [0, 0, -Math.PI * 0.58], out: [0.35, 0.55, 0], paint: true },
      { geo: cyl(0.64, 0.03), mat: "gloss", color: "#3A2216", at: [0, 0.9, 0], out: [0, 1.25, 0], spot: 1 },
    ],
    dust: ["#3A2216", "#C88A4A"],
  }),
  tea: () => ({
    parts: [
      { geo: lathe([[0, 0], [0.36, 0], [0.38, 0.08], [0.86, 0.5], [0.96, 0.78], [0.9, 0.79], [0.8, 0.53], [0, 0.13]]), mat: "ceramic", color: "#2E2A24", spot: 2, paint: true },
      { geo: cyl(0.86, 0.03), mat: "gloss", color: "#86A83C", at: [0, 0.64, 0], out: [0, 0.9, 0], spot: 1 },
      { geo: box(1.9, 0.08, 0.9, 0.03), mat: "matte", color: "#B48A5A", at: [0, -0.04, 0], out: [0, -0.4, 0], spot: 3 },
    ],
    dust: ["#86A83C", "#D7E3A0"],
  }),
  cocktail: () => ({
    parts: [
      { geo: lathe([[0, 0.13], [0.6, 0.13], [0.64, 0.78], [0, 0.78]]), mat: "liquid", color: "#D98A2B", spot: 1, paint: true },
      { geo: lathe([[0, 0], [0.63, 0], [0.67, 0.05], [0.71, 1.12], [0.65, 1.12], [0.61, 0.13], [0, 0.13]], false), mat: "glass", out: [0, -0.3, 0] },
      { geo: box(0.38, 0.38, 0.38, 0.06), mat: "glass", at: [-0.15, 0.72, 0.1], rot: [0.3, 0.5, 0.1], out: [-0.7, 1.1, 0.3], spin: [1, 1.4, 0], spot: 2 },
      { geo: box(0.36, 0.36, 0.36, 0.06), mat: "glass", at: [0.2, 0.8, -0.12], rot: [0.6, 0.1, 0.4], out: [0.8, 1.3, -0.2], spin: [-1, 0.6, 0.8] },
      { geo: cyl(0.3, 0.05), mat: "gloss", color: "#F2C14E", at: [0.42, 1.18, 0], rot: [0, 0, 1.1], out: [0.6, 1.0, 0], spin: [0, 0, 1.6], spot: 3 },
    ],
    dust: ["#D98A2B", "#F2C14E"],
  }),
  honey: () => ({
    parts: [
      { geo: lathe([[0, 0.06], [0.6, 0.06], [0.62, 0.12], [0.62, 1.0], [0, 1.0]]), mat: "liquid", color: "#E09A1E", spot: 1 },
      { geo: lathe([[0, 0], [0.61, 0], [0.67, 0.08], [0.69, 1.1], [0.6, 1.24], [0.55, 1.32], [0, 1.32]]), mat: "glass", out: [0, 0.35, 0], spot: 2 },
      { geo: cyl(0.6, 0.22), mat: "gloss", color: "accent", at: [0, 1.44, 0], out: [0, 1.4, 0], spin: [0.4, 0, -0.3] },
      { geo: cyl(0.035, 1.5), mat: "matte", color: "#B07A45", at: [0.2, 1.45, 0], rot: [0, 0, -0.35], out: [0.9, 1.5, 0], spin: [0, 0, -0.5], spot: 3 },
    ],
    dust: ["#E09A1E", "#F7C55A"],
  }),
  skincare: () => ({
    parts: [
      { geo: lathe([[0, 0.05], [0.36, 0.05], [0.37, 0.1], [0.37, 0.8], [0, 0.8]]), mat: "liquid", color: "#E7B08A", spot: 1 },
      { geo: lathe([[0, 0], [0.38, 0], [0.42, 0.05], [0.42, 1.1], [0.36, 1.2], [0.14, 1.3], [0.14, 1.42], [0, 1.42]]), mat: "tint", color: "#C9814B", spot: 2 },
      { geo: cyl(0.17, 0.2), mat: "gold", at: [0, 1.52, 0], out: [0, 1.1, 0] },
      { geo: lathe([[0, 0], [0.13, 0], [0.15, 0.1], [0.14, 0.35], [0.08, 0.48], [0, 0.5]]), mat: "matte", color: "#1C1A19", at: [0, 1.62, 0], out: [0, 1.1, 0], spot: 3, paint: true },
      { geo: cyl(0.035, 1.1, 0.025), mat: "glass", at: [0, 1.0, 0], out: [0, 1.1, 0] },
    ],
    dust: ["#E7B08A", "#F5DCC6"],
  }),
  candle: () => ({
    // A candle in a tinted glass jar, lit, standing on its own wooden lid.
    parts: [
      { geo: cyl(0.68, 0.12), mat: "matte", color: "#9C7A55", at: [0, 0.06, 0], out: [0, -0.45, 0], spin: [0.3, 0, 0.2], spot: 3 },
      { geo: lathe([[0, 0], [0.62, 0], [0.64, 1.2], [0.58, 1.2], [0.56, 0.08], [0, 0.08]], false), mat: "tint", color: "#8B7B6B", at: [0, 0.12, 0], out: [0, 0.1, 0] },
      { geo: cyl(0.555, 0.9), mat: "matte", color: "#F1E6D2", at: [0, 0.66, 0], out: [0, 0.6, 0], spot: 2, paint: true },
      { geo: cyl(0.012, 0.14), mat: "matte", color: "#111111", at: [0, 1.17, 0], out: [0, 0.6, 0] },
      { geo: lathe([[0, 0], [0.05, 0.04], [0.06, 0.1], [0.03, 0.2], [0, 0.26]]), mat: "glow", color: "#FFC46B", at: [0, 1.22, 0], out: [0, 0.6, 0], spot: 1 },
    ],
    dust: ["#FFC46B", "#F1E6D2"],
  }),
  dessert: () => ({
    parts: [
      { geo: lathe([[0, 0], [1.1, 0], [1.25, 0.06], [1.3, 0.1], [0, 0.06]]), mat: "ceramic", color: "#F4F0EA", out: [0, -0.4, 0] },
      { geo: cyl(0.9, 0.35), mat: "matte", color: "#E5B97F", at: [0, 0.26, 0], out: [0, 0, 0], spot: 3 },
      { geo: cyl(0.92, 0.12), mat: "gloss", color: "#FFF4E6", at: [0, 0.5, 0], out: [0, 0.35, 0], spot: 2 },
      { geo: cyl(0.9, 0.35), mat: "matte", color: "#E5B97F", at: [0, 0.74, 0], out: [0, 0.7, 0] },
      { geo: cyl(0.93, 0.12), mat: "gloss", color: "#4A2418", at: [0, 0.98, 0], out: [0, 1.05, 0], spot: 1, paint: true },
      { geo: sph(0.15), mat: "gloss", color: "#B3122E", at: [0, 1.18, 0], out: [0, 1.6, 0] },
    ],
    dust: ["#4A2418", "#B3122E"],
  }),
  bakery: () => {
    // A round loaf with a cross scored into its crust, a small roll beside it, on a board.
    const R = 1.9;
    const score = (rotY: number, spot?: number): Part => ({ geo: torus(R, 0.055, 0.78), mat: "matte", color: "#F1DDB0", at: [0, 0.12 + 0.98 - R, 0], rot: [0, rotY, Math.PI / 2 - 0.39], out: [0, 1.25, 0], spin: [0, 0.6, 0], spot });
    const loaf = (r: number) => lathe([[0, 0], [0.86 * r, 0], [1.02 * r, 0.1 * r], [1.08 * r, 0.3 * r], [1.0 * r, 0.56 * r], [0.76 * r, 0.8 * r], [0.4 * r, 0.93 * r], [0, 0.96 * r]]);
    return {
      parts: [
        { geo: box(3.1, 0.12, 1.7, 0.05), mat: "matte", color: "#A9784A", at: [0.35, 0.06, 0], out: [0, -0.5, 0] },
        { geo: loaf(1), mat: "matte", color: "#C27A34", at: [0, 0.12, 0], out: [0, 0.55, 0], spin: [0.25, 0.8, 0], spot: 1 },
        score(0, 2),
        score(Math.PI / 2),
        { geo: loaf(0.42), mat: "matte", color: "#B8702E", at: [1.35, 0.12, 0.35], out: [0.7, 0.35, 0.3], spin: [0.5, 1.2, 0.2], spot: 3 },
      ],
      dust: ["#E9DCC4", "#C8873E"],
    };
  },
  pizza: () => ({
    parts: [
      { geo: cyl(1.2, 0.08), mat: "matte", color: "#E6B566", at: [0, 0.04, 0] },
      { geo: torus(1.16, 0.1), mat: "matte", color: "#C98B3E", at: [0, 0.1, 0], rot: [Math.PI / 2, 0, 0], spot: 1 },
      { geo: cyl(1.08, 0.025), mat: "gloss", color: "#B3261E", at: [0, 0.1, 0], out: [0, 0.35, 0], spot: 2 },
      { geo: sph(0.17, 1, 0.25, 1), mat: "gloss", color: "#F7E3A1", many: disc(14, 0.85, 0.13, 5), out: [0, 0.7, 0], spot: 3 },
      { geo: sph(0.1, 1, 0.2, 0.6), mat: "gloss", color: "#3F7A2E", many: disc(7, 0.8, 0.16, 9), out: [0, 1.05, 0] },
    ],
    dust: ["#B3261E", "#F7E3A1"],
  }),
  burger: () => ({
    parts: [
      { geo: lathe([[0, 0], [0.95, 0], [1.0, 0.1], [0.98, 0.28], [0, 0.3]]), mat: "matte", color: "#C98533", out: [0, -0.3, 0] },
      { geo: cyl(1.05, 0.28), mat: "matte", color: "#4A2A1A", at: [0, 0.44, 0], out: [0, 0.05, 0], spot: 1 },
      { geo: box(1.9, 0.04, 1.9, 0.02), mat: "gloss", color: "#F2B233", at: [0, 0.6, 0], rot: [0, Math.PI / 4, 0], out: [0, 0.4, 0], spot: 2 },
      { geo: cyl(1.12, 0.07), mat: "gloss", color: "#6FAE3A", at: [0, 0.66, 0], out: [0, 0.75, 0] },
      { geo: cyl(0.85, 0.1), mat: "gloss", color: "#D7362B", at: [0, 0.75, 0], out: [0, 1.05, 0] },
      { geo: lathe([[0, 0], [0.96, 0], [1.0, 0.1], [0.98, 0.34], [0.8, 0.6], [0, 0.66]]), mat: "gloss", color: "#C98533", at: [0, 0.81, 0], out: [0, 1.45, 0], spot: 3 },
      { geo: sph(0.035, 1, 0.5, 2), mat: "gloss", color: "#F6E7C1", many: ring(18, 0.55, 1.43, 0.9, 7).map(([x, , z]) => [x, 0.81 + 0.66 * Math.cos(Math.min(1.4, Math.hypot(x, z) / 0.95)), z] as V3), out: [0, 1.45, 0] },
    ],
    dust: ["#C98533", "#6FAE3A"],
  }),
  sushi: () => ({
    parts: [
      { geo: box(3, 0.1, 1.4, 0.03), mat: "matte", color: "#2A2A2E", at: [0, 0.05, 0], out: [0, -0.4, 0] },
      { geo: box(1.5, 0.5, 0.75, 0.24), mat: "matte", color: "#F3F0E6", at: [0, 0.36, 0], spot: 2 },
      { geo: box(1.8, 0.16, 0.9, 0.08), mat: "gloss", color: "#F07A4A", at: [0, 0.68, 0], out: [0, 0.8, 0], spin: [0, 0.3, 0.1], spot: 1 },
      { geo: box(0.3, 0.72, 0.92, 0.04), mat: "matte", color: "#1E2A1E", at: [0, 0.44, 0], out: [0, 0.4, 0], spot: 3 },
    ],
    dust: ["#F07A4A", "#F3F0E6"],
  }),
  hotel: () => ({
    parts: [0, 1, 2].map((i): Part => ({ geo: box(1.8, 0.3, 1.2, 0.14), mat: "matte", color: "#F4F1EA", at: [0, 0.16 + i * 0.31, 0], rot: [0, i * 0.12, 0], out: [0, i * 0.45, 0], spin: [0, (i - 1) * 0.5, 0], ...(i === 2 ? { spot: 1 } : i === 0 ? { spot: 3 } : {}) })).concat([
      { geo: sph(0.2, 1, 0.55, 0.75), mat: "ceramic", color: "accent", at: [0.3, 1.04, 0.1], out: [0, 1.4, 0], spot: 2 },
    ]),
    dust: ["#F4F1EA", "accent"],
  }),
  sneaker: () => {
    // A trainer built like a real one: a cupsole with a gum outsole, a soft upper, a tongue, laces
    // across the instep and a heel tab, each a part that flies off in the exploded view.
    const sole = [[-1.12, 0.02], [1.0, 0.02], [1.16, 0.1], [1.2, 0.2], [1.12, 0.3], [-1.08, 0.32], [-1.16, 0.22], [-1.15, 0.08]];
    const upper = [[-1.06, 0.28], [-1.08, 0.62], [-1.02, 0.92], [-0.86, 0.98], [-0.62, 0.84], [-0.36, 0.9], [-0.22, 1.08], [0.12, 0.86], [0.5, 0.62], [0.86, 0.48], [1.08, 0.38], [1.1, 0.28]];
    const lace = (i: number): Part => ({ geo: box(0.07, 0.05, 0.62, 0.02), mat: "gloss", color: "#F6F3EE", at: [-0.12 + i * 0.2, 0.94 - i * 0.12, 0], rot: [0, 0, -0.55], out: [0, 0.9 + i * 0.12, 0], spin: [0.8, 0, 0.3] });
    return {
      parts: [
        { geo: slab(sole, 0.9, 0.06), mat: "gloss", color: "#F4F1EA", at: [0, 0.08, 0], out: [0, -0.35, 0] },
        { geo: slab([[-1.1, 0], [1.02, 0], [1.14, 0.06], [1.1, 0.1], [-1.12, 0.1]], 0.92, 0.03), mat: "matte", color: "#A4703F", at: [0, 0.02, 0], out: [0, -0.75, 0], spot: 1 },
        { geo: slab(upper, 0.62, 0.07, true), mat: "matte", color: "#1D1D20", at: [0, 0.06, 0], out: [0, 0.45, 0], spin: [0, 0.25, 0], spot: 2, paint: true },
        { geo: slab([[-0.62, 0.34], [0.28, 0.34], [0.08, 0.7], [-0.3, 0.86]], 0.8, 0.02), mat: "gloss", color: "accent", at: [0, 0.06, 0], out: [0, 0.6, 0.5], spin: [0, -0.3, 0] },
        { geo: slab([[-0.42, 0.86], [-0.3, 1.24], [-0.12, 1.2], [0.02, 0.9]], 0.36, 0.06, true), mat: "matte", color: "#2A2A2E", at: [0, 0.04, 0], out: [-0.2, 1.05, 0], spin: [0, 0, 0.4] },
        { geo: box(0.2, 0.36, 0.22, 0.08), mat: "gloss", color: "accent", at: [-1.14, 0.86, 0], rot: [0, 0, 0.18], out: [-0.6, 0.5, 0], spin: [0, 0.6, 0.4], spot: 3 },
        ...[0, 1, 2, 3].map(lace),
      ],
      dust: ["accent", "#F6F3EE"],
    };
  },
  fashion: () => {
    // A shirt on a hanger: a soft cut silhouette, a collar and the hanger above it.
    const shirt = [[-0.26, 2.0], [0, 1.86], [0.26, 2.0], [0.74, 1.9], [1.22, 1.52], [1.0, 1.28], [0.64, 1.48], [0.66, 0.18], [-0.66, 0.18], [-0.64, 1.48], [-1.0, 1.28], [-1.22, 1.52], [-0.74, 1.9]];
    return {
      parts: [
        { geo: slab(shirt, 0.1, 0.07), mat: "matte", color: "accent", out: [0, -0.2, 0.25], spin: [0.15, 0.45, 0], spot: 1 },
        { geo: torus(0.24, 0.05, Math.PI), mat: "matte", color: "ink", at: [0, 1.98, 0], rot: [0, 0, Math.PI], out: [0, 0.35, 0.3], spot: 2 },
        { geo: cyl(0.03, 0.86), mat: "gold", at: [-0.37, 2.1, 0.09], rot: [0, 0, -1.08], out: [0, 0.9, 0] },
        { geo: cyl(0.03, 0.86), mat: "gold", at: [0.37, 2.1, 0.09], rot: [0, 0, 1.08], out: [0, 0.9, 0] },
        { geo: cyl(0.03, 1.5), mat: "gold", at: [0, 1.9, 0.09], rot: [0, 0, Math.PI / 2], out: [0, 0.9, 0], spot: 3 },
        { geo: cyl(0.025, 0.16), mat: "gold", at: [0, 2.38, 0.09], out: [0, 0.9, 0] },
        { geo: torus(0.12, 0.025, Math.PI * 1.4), mat: "gold", at: [0, 2.56, 0.09], rot: [0, 0, -0.4], out: [0, 0.9, 0] },
      ],
      dust: ["accent", "#E9E2D6"],
    };
  },
  dental: () => ({
    // A molar: a rounded crown with four cusps, two roots, and a ring of clear water round it.
    parts: [
      { geo: lathe([[0, 0.58], [0.42, 0.58], [0.6, 0.76], [0.66, 1.0], [0.62, 1.2], [0.48, 1.3], [0, 1.28]]), mat: "ceramic", color: "#FBFAF7", spot: 1 },
      ...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([a, b]): Part => ({ geo: sph(0.27, 1, 0.8, 1), mat: "ceramic", color: "#FBFAF7", at: [a * 0.24, 1.26, b * 0.24], out: [a * 0.12, 0.5, b * 0.12] })),
      { geo: cyl(0.24, 0.78, 0.06), mat: "ceramic", color: "#F3EFE8", at: [-0.24, 0.26, 0], rot: [0, 0, -0.16], out: [-0.25, -0.35, 0], spot: 2 },
      { geo: cyl(0.24, 0.78, 0.06), mat: "ceramic", color: "#F3EFE8", at: [0.24, 0.26, 0], rot: [0, 0, 0.16], out: [0.25, -0.35, 0] },
      { geo: torus(1.0, 0.05), mat: "glass", at: [0, 0.95, 0], rot: [Math.PI / 2 - 0.25, 0, 0], out: [0, 0.6, 0], spin: [0.5, 0, 0.4], spot: 3 },
    ],
    dust: ["accent", "#FFFFFF"],
  }),
  fitness: () => ({
    parts: [
      { geo: sph(0.85, 1, 0.9, 1), mat: "gloss", color: "#1E1E1E", at: [0, 0.78, 0], spot: 2, paint: true },
      { geo: torus(0.5, 0.12, Math.PI), mat: "gloss", color: "#1E1E1E", at: [0, 1.4, 0], out: [0, 0.6, 0], spot: 1, paint: true },
      { geo: cyl(0.5, 0.12), mat: "metal", at: [0, 0.06, 0], out: [0, -0.4, 0] },
      { geo: torus(0.62, 0.04), mat: "gloss", color: "accent", at: [0, 0.78, 0], rot: [Math.PI / 2, 0, 0], out: [0, 0.2, 0], spin: [0.4, 0, 0], spot: 3 },
    ],
    dust: ["accent", "#666666"],
  }),
  health: () => {
    const s = new THREE.Shape();
    s.moveTo(0, 0);
    s.bezierCurveTo(0.7, 0.4, 0.8, 1.3, 0, 2);
    s.bezierCurveTo(-0.8, 1.3, -0.7, 0.4, 0, 0);
    const leaf = new THREE.ExtrudeGeometry(s, { depth: 0.04, bevelEnabled: true, bevelThickness: 0.04, bevelSize: 0.04, bevelSegments: 6, curveSegments: 48 });
    return {
      parts: [
        { geo: leaf, mat: "gloss", color: "#5E8C61", at: [0, 0.1, 0], rot: [0.15, 0, 0.1], spot: 1, paint: true },
        { geo: cyl(0.025, 0.5), mat: "gloss", color: "#4A7350", at: [0, -0.05, 0], spot: 3 },
        { geo: sph(0.09), mat: "glass", many: [[0.15, 1.1, 0.14], [-0.22, 0.7, 0.14], [0.05, 1.5, 0.14]], out: [0, 0.6, 0.6], spot: 2 },
      ],
      dust: ["#5E8C61", "#E8F0E4"],
    };
  },
  car: () => ({
    // A road wheel: a tyre with a flat tread, a five-spoke alloy, the hub, a brake disc and caliper.
    parts: [
      { geo: lathe([[0.62, -0.26], [0.8, -0.31], [0.93, -0.28], [0.99, -0.18], [1.0, 0], [0.99, 0.18], [0.93, 0.28], [0.8, 0.31], [0.62, 0.26]], true, 128), mat: "matte", color: "#161616", at: [0, 1.15, 0], rot: [Math.PI / 2, 0, 0], spot: 1 },
      { geo: cyl(0.63, 0.5, 0.63, true), mat: "metal", at: [0, 1.15, 0], rot: [Math.PI / 2, 0, 0], out: [0, 0, 0.7] },
      { geo: torus(0.62, 0.04), mat: "metal", at: [0, 1.15, 0.24], out: [0, 0, 1.0] },
      { geo: cyl(0.16, 0.34), mat: "metal", color: "#B8B8BE", at: [0, 1.15, 0.12], rot: [Math.PI / 2, 0, 0], out: [0, 0, 1.3], spot: 2 },
      ...[0, 1, 2, 3, 4].map((i): Part => ({ geo: box(0.17, 0.5, 0.09, 0.04), mat: "metal", at: [Math.sin((i / 5) * TAU) * 0.38, 1.15 + Math.cos((i / 5) * TAU) * 0.38, 0.2], rot: [0, 0, -(i / 5) * TAU], out: [0, 0, 1.15] })),
      { geo: cyl(0.5, 0.05), mat: "metal", color: "#8E8E94", at: [0, 1.15, -0.12], rot: [Math.PI / 2, 0, 0], out: [0, 0, -0.7] },
      { geo: box(0.26, 0.46, 0.22, 0.06), mat: "gloss", color: "accent", at: [0.42, 1.5, -0.05], rot: [0, 0, -0.6], out: [0.2, 0.2, -1.1], spot: 3 },
    ],
    dust: ["accent", "#9A9A9A"],
  }),
  property: () => ({
    parts: [0, 1, 2, 3, 4].flatMap((i): Part[] => [
      { geo: box(1.6, 0.08, 1.1, 0.02), mat: "matte", color: "#D9D4CB", at: [0, i * 0.42, 0], out: [0, i * 0.3, 0], ...(i === 4 ? { spot: 1 } : i === 0 ? { spot: 3 } : {}) },
      ...(i < 4 ? [{ geo: box(1.48, 0.34, 0.98, 0.01), mat: "tint" as Mat, color: "#6C8A99", at: [0, i * 0.42 + 0.21, 0] as V3, out: [0, i * 0.3 + 0.15, 0] as V3, ...(i === 1 ? { spot: 2 } : {}) }] : []),
    ]),
    dust: ["accent", "#D9D4CB"],
  }),
  ai: () => ({
    parts: [
      { geo: sph(0.42), mat: "glow", color: "accent", at: [0, 1.1, 0], spot: 1 },
      { geo: sph(0.85), mat: "glass", at: [0, 1.1, 0], out: [0, 0.2, 0], spot: 2 },
      { geo: torus(1.2, 0.014), mat: "metal", at: [0, 1.1, 0], rot: [1.2, 0.2, 0], out: [0, 0.3, 0], spin: [0.8, 0.6, 0] },
      { geo: torus(1.32, 0.014), mat: "metal", at: [0, 1.1, 0], rot: [0.3, 1.1, 0.4], out: [0, -0.2, 0], spin: [-0.6, 0.4, 0.8] },
      { geo: torus(1.44, 0.014), mat: "gloss", color: "accent", at: [0, 1.1, 0], rot: [1.9, 0.6, 1.2], out: [0, 0.1, 0], spin: [0.4, -0.9, 0.3], spot: 3 },
    ],
    dust: ["accent", "#FFFFFF"],
  }),
  tech: () => ({
    parts: [
      { geo: box(1.1, 2.2, 0.06, 0.12), mat: "metal", color: "#3A3D44", at: [0, 1.2, -0.06], out: [0, 0, -0.9], spot: 3, paint: true },
      { geo: box(0.8, 1.4, 0.04, 0.02), mat: "gloss", color: "accent", at: [0, 1.2, 0], out: [0, 0, -0.3], spot: 2 },
      { geo: box(1.02, 2.1, 0.02, 0.1), mat: "glow", color: "screen", at: [0, 1.2, 0.04], out: [0, 0, 0.35], spot: 1 },
      { geo: box(1.1, 2.2, 0.04, 0.12), mat: "glass", at: [0, 1.2, 0.08], out: [0, 0, 0.8] },
    ],
    dust: ["accent", "#FFFFFF"],
  }),
  finance: () => ({
    parts: [0, 1, 2, 3, 4, 5, 6].map((i): Part => ({ geo: cyl(0.7, 0.12), mat: "gold", at: [Math.sin(i * 1.7) * 0.04, 0.06 + i * 0.125, Math.cos(i * 2.3) * 0.04], out: [Math.cos(i * 0.9) * 0.9, i * 0.22, Math.sin(i * 0.9) * 0.9], spin: [0.9, 0, 0.4], ...(i === 6 ? { spot: 1 } : i === 3 ? { spot: 2 } : i === 0 ? { spot: 3 } : {}) })),
    dust: ["#D4A64A", "accent"],
  }),
  pets: () => ({
    parts: [
      { geo: lathe([[0, 0], [0.8, 0], [0.95, 0.1], [1.05, 0.42], [0.98, 0.44], [0.88, 0.16], [0, 0.14]]), mat: "ceramic", color: "accent", spot: 2 },
      { geo: sph(0.08, 1, 0.7, 1), mat: "matte", color: "#8A5A2B", many: disc(26, 0.7, 0.2, 4), out: [0, 0.6, 0], spot: 1 },
      { geo: sph(0.36), mat: "matte", color: "#C8E03A", at: [1.2, 0.36, 0.5], out: [0.3, 1.2, 0.2], spin: [2, 0, 1], spot: 3 },
    ],
    dust: ["accent", "#C8E03A"],
  }),
  education: () => ({
    parts: [
      { geo: box(1.45, 0.07, 1.95, 0.02), mat: "matte", color: "accent", at: [0, 0.035, 0], spot: 3 },
      { geo: box(1.38, 0.32, 1.88, 0.03), mat: "paper", color: "#F6F1E4", at: [0.02, 0.23, 0], out: [0, 0.35, 0], spot: 1 },
      { geo: box(1.45, 0.07, 1.95, 0.02), mat: "matte", color: "accent", at: [0, 0.425, 0], out: [-0.3, 1.0, 0], spin: [0, 0, 0.55], spot: 2 },
    ],
    dust: ["accent", "#F6F1E4"],
  }),
  music: () => ({
    parts: [
      { geo: box(2.5, 2.5, 0.05, 0.02), mat: "matte", color: "accent", at: [-0.3, 1.25, -0.05], out: [-0.6, 0, -0.2], spot: 3 },
      { geo: cyl(1.15, 0.025), mat: "gloss", color: "#0E0E0E", at: [0.05, 1.25, 0.02], rot: [Math.PI / 2, 0, 0], out: [1.1, 0.05, 0.4], spin: [0, 0.5, 0], spot: 1 },
      { geo: cyl(0.38, 0.03), mat: "matte", color: "ink", at: [0.05, 1.25, 0.03], rot: [Math.PI / 2, 0, 0], out: [1.1, 0.05, 0.42], spin: [0, 0.5, 0], spot: 2 },
    ],
    dust: ["accent", "#FFFFFF"],
  }),
  photo: () => ({
    parts: [
      { geo: box(2.0, 1.2, 0.8, 0.12), mat: "matte", color: "#1A1A1A", at: [0, 0.6, 0], out: [0, 0, -0.5], spot: 2, paint: true },
      { geo: box(1.6, 0.2, 0.7, 0.06), mat: "metal", at: [0, 1.3, 0], out: [0, 0.5, -0.4], spot: 3 },
      { geo: cyl(0.48, 0.35), mat: "metal", color: "#2A2A2A", at: [0, 0.6, 0.55], rot: [Math.PI / 2, 0, 0], out: [0, 0, 0.5] },
      { geo: cyl(0.44, 0.3), mat: "matte", color: "#111111", at: [0, 0.6, 0.85], rot: [Math.PI / 2, 0, 0], out: [0, 0, 1.0] },
      { geo: sph(0.36, 1, 1, 0.35), mat: "glass", at: [0, 0.6, 1.02], out: [0, 0, 1.6], spot: 1 },
      { geo: torus(0.4, 0.03), mat: "gloss", color: "accent", at: [0, 0.6, 1.0], out: [0, 0, 1.3] },
    ],
    dust: ["accent", "#888888"],
  }),
  construction: () => ({
    parts: [0, 1, 2].flatMap((row) =>
      [0, 1, 2].map((i): Part => ({ geo: box(0.9, 0.4, 0.45, 0.04), mat: "matte", color: "#B5532E", at: [(i - 1) * 0.93 + (row % 2 ? 0.46 : 0), 0.2 + row * 0.42, 0], out: [(i - 1) * 0.35, row * 0.45, (i - 1) * 0.2], spin: [0, (i - 1) * 0.4, 0], ...(row === 1 && i === 1 ? { spot: 2 } : row === 0 && i === 0 ? { spot: 3 } : {}) })),
    ).concat([{ geo: box(3.2, 0.14, 0.24, 0.02), mat: "gloss", color: "accent", at: [0.2, 1.36, 0], out: [0, 1.2, 0], spin: [0, 0.5, 0], spot: 1 }]),
    dust: ["#B5532E", "accent"],
  }),
  flowers: () => ({
    // Three open blooms on long stems in a clear vase.
    parts: [
      { geo: lathe([[0, 0], [0.42, 0], [0.52, 0.4], [0.38, 0.9], [0.25, 1.1], [0.29, 1.2], [0, 1.2]]), mat: "glass", out: [0, -0.3, 0], spot: 3 },
      ...[-1, 0, 1].map((x, i): Part => ({ geo: cyl(0.025, 1.5), mat: "gloss", color: "#4F7A3A", at: [x * 0.22, 1.55 + (i === 1 ? 0.12 : 0), 0], rot: [0, 0, -x * 0.32], out: [x * 0.5, 0.4, 0], ...(i === 1 ? { spot: 2 } : {}) })),
      ...[-1, 0, 1].map((x, i): Part => ({ geo: sph(0.15), mat: "gloss", color: "#F2D16B", many: [[x * 0.72, 2.3 + (i === 1 ? 0.2 : 0), 0.04]], out: [x * 0.5, 0.8 + i * 0.1, 0] })),
      ...[-1, 0, 1].map((x, i): Part => ({ geo: sph(0.27, 1, 0.32, 0.6), mat: "gloss", color: i === 1 ? "#F4F0EA" : "accent", many: ring(7, 0.3, 2.3 + (i === 1 ? 0.2 : 0), 0, i + 2).map(([a, y, b]) => [a + x * 0.72, y, b] as V3), out: [x * 0.5, 0.8 + i * 0.1, 0], ...(i === 1 ? { spot: 1 } : {}) })),
    ],
    dust: ["accent", "#F4F0EA"],
  }),
  any: () => ({
    // An abstract glass knot over a stone plinth, for work with no single object of its own.
    parts: [
      { geo: cyl(0.7, 0.36), mat: "ceramic", color: "#E7E2DA", at: [0, 0.18, 0], out: [0, -0.4, 0], spot: 3 },
      { geo: new THREE.TorusKnotGeometry(0.6, 0.18, 256, 48), mat: "glass", at: [0, 1.45, 0], out: [0, 0.3, 0], spin: [0.6, 1, 0], spot: 1 },
      { geo: sph(0.3), mat: "gloss", color: "accent", at: [0, 1.45, 0], out: [0, -0.2, 0.4], spot: 2 },
      { geo: torus(1.15, 0.02), mat: "gloss", color: "accent", at: [0, 1.45, 0], rot: [1.3, 0, 0], out: [0, 0.2, 0], spin: [0.8, 0.6, 0] },
    ],
    dust: ["accent", "#FFFFFF"],
  }),
};
