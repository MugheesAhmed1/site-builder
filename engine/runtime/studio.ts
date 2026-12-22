// The 3D studio film: when a site has no film of its own yet, its subject is built here in real
// time (three.js) and shot like a product film on a seamless studio backdrop in the site's colours.
// Like runtime/reel.ts it is a pure function of the opening's scroll progress (--hp, smoothed):
//
//   0 .. .10   scene 1: the subject, three-quarter view, beside the headline
//   .10 .. .45 move 1: it turns and comes apart into an exploded view, particles burst out
//   .45 .. .55 scene 2: held apart, centred under the headline and numbers
//   .55 .. .90 move 2: it turns on and puts itself back together
//   .90 .. 1   scene 3: whole again, beside the price and buttons
//
// Loaded on demand (public/engine/studio.js) by the runtime when the opening has data-studio.
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { openAt } from "./frames";

type V3 = [number, number, number];
type Mat = "glass" | "tint" | "liquid" | "ceramic" | "metal" | "gold" | "matte" | "gloss" | "glow" | "paper";
interface Part {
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
}
interface Form {
  parts: Part[];
  /** The particles' colours. */
  dust: [string, string];
}

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const seg = (t: number, a: number, b: number) => clamp((t - a) / (b - a));
const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
const TAU = Math.PI * 2;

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
const FORMS: Record<string, () => Form> = {
  juice: () => ({
    parts: [
      { geo: lathe([[0, 0.06], [0.5, 0.06], [0.51, 0.12], [0.51, 1.12], [0, 1.12]]), mat: "liquid", color: "#F59A23" },
      { geo: lathe([[0, 0], [0.52, 0], [0.56, 0.06], [0.56, 1.15], [0.5, 1.42], [0.22, 1.72], [0.19, 1.95], [0.21, 2], [0, 2]]), mat: "glass", out: [0, 0.55, 0] },
      { geo: cyl(0.565, 0.5, 0.565, true), mat: "paper", color: "#F5EFE4", at: [0, 0.62, 0], out: [0, 0.2, 0], spin: [0, 1.2, 0] },
      { geo: cyl(0.23, 0.24), mat: "gloss", color: "accent", at: [0, 2.12, 0], out: [0, 1.25, 0], spin: [0.5, 0, 0.3] },
    ],
    dust: ["#F59A23", "#FFD15C"],
  }),
  coffee: () => ({
    parts: [
      { geo: lathe([[0, 0], [1.0, 0], [1.12, 0.07], [1.16, 0.14], [0.98, 0.1], [0.46, 0.07], [0, 0.07]]), mat: "ceramic", color: "#F2EEE8", out: [0, -0.35, 0] },
      { geo: lathe([[0, 0.1], [0.42, 0.1], [0.6, 0.3], [0.7, 0.75], [0.72, 1.02], [0.66, 1.02], [0.62, 0.78], [0.5, 0.36], [0, 0.32]]), mat: "ceramic", color: "#F2EEE8", out: [0, 0.55, 0] },
      { geo: torus(0.22, 0.055, Math.PI * 1.15), mat: "ceramic", color: "#F2EEE8", at: [0.7, 0.62, 0], rot: [0, 0, -Math.PI * 0.58], out: [0.35, 0.55, 0] },
      { geo: cyl(0.64, 0.03), mat: "gloss", color: "#3A2216", at: [0, 0.9, 0], out: [0, 1.25, 0] },
    ],
    dust: ["#3A2216", "#C88A4A"],
  }),
  tea: () => ({
    parts: [
      { geo: lathe([[0, 0], [0.36, 0], [0.38, 0.08], [0.86, 0.5], [0.96, 0.78], [0.9, 0.79], [0.8, 0.53], [0, 0.13]]), mat: "ceramic", color: "#2E2A24" },
      { geo: cyl(0.86, 0.03), mat: "gloss", color: "#86A83C", at: [0, 0.64, 0], out: [0, 0.9, 0] },
      { geo: box(1.9, 0.08, 0.9, 0.03), mat: "matte", color: "#B48A5A", at: [0, -0.04, 0], out: [0, -0.4, 0] },
    ],
    dust: ["#86A83C", "#D7E3A0"],
  }),
  cocktail: () => ({
    parts: [
      { geo: lathe([[0, 0.13], [0.6, 0.13], [0.64, 0.78], [0, 0.78]]), mat: "liquid", color: "#D98A2B" },
      { geo: lathe([[0, 0], [0.63, 0], [0.67, 0.05], [0.71, 1.12], [0.65, 1.12], [0.61, 0.13], [0, 0.13]], false), mat: "glass", out: [0, -0.3, 0] },
      { geo: box(0.38, 0.38, 0.38, 0.06), mat: "glass", at: [-0.15, 0.72, 0.1], rot: [0.3, 0.5, 0.1], out: [-0.7, 1.1, 0.3], spin: [1, 1.4, 0] },
      { geo: box(0.36, 0.36, 0.36, 0.06), mat: "glass", at: [0.2, 0.8, -0.12], rot: [0.6, 0.1, 0.4], out: [0.8, 1.3, -0.2], spin: [-1, 0.6, 0.8] },
      { geo: cyl(0.3, 0.05), mat: "gloss", color: "#F2C14E", at: [0.42, 1.18, 0], rot: [0, 0, 1.1], out: [0.6, 1.0, 0], spin: [0, 0, 1.6] },
    ],
    dust: ["#D98A2B", "#F2C14E"],
  }),
  honey: () => ({
    parts: [
      { geo: lathe([[0, 0.06], [0.6, 0.06], [0.62, 0.12], [0.62, 1.0], [0, 1.0]]), mat: "liquid", color: "#E09A1E" },
      { geo: lathe([[0, 0], [0.61, 0], [0.67, 0.08], [0.69, 1.1], [0.6, 1.24], [0.55, 1.32], [0, 1.32]]), mat: "glass", out: [0, 0.35, 0] },
      { geo: cyl(0.6, 0.22), mat: "gloss", color: "accent", at: [0, 1.44, 0], out: [0, 1.4, 0], spin: [0.4, 0, -0.3] },
      { geo: cyl(0.035, 1.5), mat: "matte", color: "#B07A45", at: [0.2, 1.45, 0], rot: [0, 0, -0.35], out: [0.9, 1.5, 0], spin: [0, 0, -0.5] },
    ],
    dust: ["#E09A1E", "#F7C55A"],
  }),
  skincare: () => ({
    parts: [
      { geo: lathe([[0, 0.05], [0.36, 0.05], [0.37, 0.1], [0.37, 0.8], [0, 0.8]]), mat: "liquid", color: "#E7B08A" },
      { geo: lathe([[0, 0], [0.38, 0], [0.42, 0.05], [0.42, 1.1], [0.36, 1.2], [0.14, 1.3], [0.14, 1.42], [0, 1.42]]), mat: "tint", color: "#C9814B" },
      { geo: cyl(0.17, 0.2), mat: "gold", at: [0, 1.52, 0], out: [0, 1.1, 0] },
      { geo: lathe([[0, 0], [0.13, 0], [0.15, 0.1], [0.14, 0.35], [0.08, 0.48], [0, 0.5]]), mat: "matte", color: "#1C1A19", at: [0, 1.62, 0], out: [0, 1.1, 0] },
      { geo: cyl(0.035, 1.1, 0.025), mat: "glass", at: [0, 1.0, 0], out: [0, 1.1, 0] },
    ],
    dust: ["#E7B08A", "#F5DCC6"],
  }),
  candle: () => ({
    // A candle in a tinted glass jar, lit, standing on its own wooden lid.
    parts: [
      { geo: cyl(0.68, 0.12), mat: "matte", color: "#9C7A55", at: [0, 0.06, 0], out: [0, -0.45, 0], spin: [0.3, 0, 0.2] },
      { geo: lathe([[0, 0], [0.62, 0], [0.64, 1.2], [0.58, 1.2], [0.56, 0.08], [0, 0.08]], false), mat: "tint", color: "#8B7B6B", at: [0, 0.12, 0], out: [0, 0.1, 0] },
      { geo: cyl(0.555, 0.9), mat: "matte", color: "#F1E6D2", at: [0, 0.66, 0], out: [0, 0.6, 0] },
      { geo: cyl(0.012, 0.14), mat: "matte", color: "#111111", at: [0, 1.17, 0], out: [0, 0.6, 0] },
      { geo: lathe([[0, 0], [0.05, 0.04], [0.06, 0.1], [0.03, 0.2], [0, 0.26]]), mat: "glow", color: "#FFC46B", at: [0, 1.22, 0], out: [0, 0.6, 0] },
    ],
    dust: ["#FFC46B", "#F1E6D2"],
  }),
  dessert: () => ({
    parts: [
      { geo: lathe([[0, 0], [1.1, 0], [1.25, 0.06], [1.3, 0.1], [0, 0.06]]), mat: "ceramic", color: "#F4F0EA", out: [0, -0.4, 0] },
      { geo: cyl(0.9, 0.35), mat: "matte", color: "#E5B97F", at: [0, 0.26, 0], out: [0, 0, 0] },
      { geo: cyl(0.92, 0.12), mat: "gloss", color: "#FFF4E6", at: [0, 0.5, 0], out: [0, 0.35, 0] },
      { geo: cyl(0.9, 0.35), mat: "matte", color: "#E5B97F", at: [0, 0.74, 0], out: [0, 0.7, 0] },
      { geo: cyl(0.93, 0.12), mat: "gloss", color: "#4A2418", at: [0, 0.98, 0], out: [0, 1.05, 0] },
      { geo: sph(0.15), mat: "gloss", color: "#B3122E", at: [0, 1.18, 0], out: [0, 1.6, 0] },
    ],
    dust: ["#4A2418", "#B3122E"],
  }),
  bakery: () => {
    // A round loaf with a cross scored into its crust, a small roll beside it, on a board.
    const R = 1.9;
    const score = (rotY: number): Part => ({ geo: torus(R, 0.055, 0.78), mat: "matte", color: "#F1DDB0", at: [0, 0.12 + 0.98 - R, 0], rot: [0, rotY, Math.PI / 2 - 0.39], out: [0, 1.25, 0], spin: [0, 0.6, 0] });
    const loaf = (r: number) => lathe([[0, 0], [0.86 * r, 0], [1.02 * r, 0.1 * r], [1.08 * r, 0.3 * r], [1.0 * r, 0.56 * r], [0.76 * r, 0.8 * r], [0.4 * r, 0.93 * r], [0, 0.96 * r]]);
    return {
      parts: [
        { geo: box(3.1, 0.12, 1.7, 0.05), mat: "matte", color: "#A9784A", at: [0.35, 0.06, 0], out: [0, -0.5, 0] },
        { geo: loaf(1), mat: "matte", color: "#C27A34", at: [0, 0.12, 0], out: [0, 0.55, 0], spin: [0.25, 0.8, 0] },
        score(0),
        score(Math.PI / 2),
        { geo: loaf(0.42), mat: "matte", color: "#B8702E", at: [1.35, 0.12, 0.35], out: [0.7, 0.35, 0.3], spin: [0.5, 1.2, 0.2] },
      ],
      dust: ["#E9DCC4", "#C8873E"],
    };
  },
  pizza: () => ({
    parts: [
      { geo: cyl(1.2, 0.08), mat: "matte", color: "#E6B566", at: [0, 0.04, 0] },
      { geo: torus(1.16, 0.1), mat: "matte", color: "#C98B3E", at: [0, 0.1, 0], rot: [Math.PI / 2, 0, 0] },
      { geo: cyl(1.08, 0.025), mat: "gloss", color: "#B3261E", at: [0, 0.1, 0], out: [0, 0.35, 0] },
      { geo: sph(0.17, 1, 0.25, 1), mat: "gloss", color: "#F7E3A1", many: disc(14, 0.85, 0.13, 5), out: [0, 0.7, 0] },
      { geo: sph(0.1, 1, 0.2, 0.6), mat: "gloss", color: "#3F7A2E", many: disc(7, 0.8, 0.16, 9), out: [0, 1.05, 0] },
    ],
    dust: ["#B3261E", "#F7E3A1"],
  }),
  burger: () => ({
    parts: [
      { geo: lathe([[0, 0], [0.95, 0], [1.0, 0.1], [0.98, 0.28], [0, 0.3]]), mat: "matte", color: "#C98533", out: [0, -0.3, 0] },
      { geo: cyl(1.05, 0.28), mat: "matte", color: "#4A2A1A", at: [0, 0.44, 0], out: [0, 0.05, 0] },
      { geo: box(1.9, 0.04, 1.9, 0.02), mat: "gloss", color: "#F2B233", at: [0, 0.6, 0], rot: [0, Math.PI / 4, 0], out: [0, 0.4, 0] },
      { geo: cyl(1.12, 0.07), mat: "gloss", color: "#6FAE3A", at: [0, 0.66, 0], out: [0, 0.75, 0] },
      { geo: cyl(0.85, 0.1), mat: "gloss", color: "#D7362B", at: [0, 0.75, 0], out: [0, 1.05, 0] },
      { geo: lathe([[0, 0], [0.96, 0], [1.0, 0.1], [0.98, 0.34], [0.8, 0.6], [0, 0.66]]), mat: "gloss", color: "#C98533", at: [0, 0.81, 0], out: [0, 1.45, 0] },
      { geo: sph(0.035, 1, 0.5, 2), mat: "gloss", color: "#F6E7C1", many: ring(18, 0.55, 1.43, 0.9, 7).map(([x, , z]) => [x, 0.81 + 0.66 * Math.cos(Math.min(1.4, Math.hypot(x, z) / 0.95)), z] as V3), out: [0, 1.45, 0] },
    ],
    dust: ["#C98533", "#6FAE3A"],
  }),
  sushi: () => ({
    parts: [
      { geo: box(3, 0.1, 1.4, 0.03), mat: "matte", color: "#2A2A2E", at: [0, 0.05, 0], out: [0, -0.4, 0] },
      { geo: box(1.5, 0.5, 0.75, 0.24), mat: "matte", color: "#F3F0E6", at: [0, 0.36, 0] },
      { geo: box(1.8, 0.16, 0.9, 0.08), mat: "gloss", color: "#F07A4A", at: [0, 0.68, 0], out: [0, 0.8, 0], spin: [0, 0.3, 0.1] },
      { geo: box(0.3, 0.72, 0.92, 0.04), mat: "matte", color: "#1E2A1E", at: [0, 0.44, 0], out: [0, 0.4, 0] },
    ],
    dust: ["#F07A4A", "#F3F0E6"],
  }),
  hotel: () => ({
    parts: [0, 1, 2].map((i): Part => ({ geo: box(1.8, 0.3, 1.2, 0.14), mat: "matte", color: "#F4F1EA", at: [0, 0.16 + i * 0.31, 0], rot: [0, i * 0.12, 0], out: [0, i * 0.45, 0], spin: [0, (i - 1) * 0.5, 0] })).concat([
      { geo: sph(0.2, 1, 0.55, 0.75), mat: "ceramic", color: "accent", at: [0.3, 1.04, 0.1], out: [0, 1.4, 0] },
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
        { geo: slab([[-1.1, 0], [1.02, 0], [1.14, 0.06], [1.1, 0.1], [-1.12, 0.1]], 0.92, 0.03), mat: "matte", color: "#A4703F", at: [0, 0.02, 0], out: [0, -0.75, 0] },
        { geo: slab(upper, 0.62, 0.07, true), mat: "matte", color: "#1D1D20", at: [0, 0.06, 0], out: [0, 0.45, 0], spin: [0, 0.25, 0] },
        { geo: slab([[-0.62, 0.34], [0.28, 0.34], [0.08, 0.7], [-0.3, 0.86]], 0.8, 0.02), mat: "gloss", color: "accent", at: [0, 0.06, 0], out: [0, 0.6, 0.5], spin: [0, -0.3, 0] },
        { geo: slab([[-0.42, 0.86], [-0.3, 1.24], [-0.12, 1.2], [0.02, 0.9]], 0.36, 0.06, true), mat: "matte", color: "#2A2A2E", at: [0, 0.04, 0], out: [-0.2, 1.05, 0], spin: [0, 0, 0.4] },
        { geo: box(0.2, 0.36, 0.22, 0.08), mat: "gloss", color: "accent", at: [-1.14, 0.86, 0], rot: [0, 0, 0.18], out: [-0.6, 0.5, 0], spin: [0, 0.6, 0.4] },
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
        { geo: slab(shirt, 0.1, 0.07), mat: "matte", color: "accent", out: [0, -0.2, 0.25], spin: [0.15, 0.45, 0] },
        { geo: torus(0.24, 0.05, Math.PI), mat: "matte", color: "ink", at: [0, 1.98, 0], rot: [0, 0, Math.PI], out: [0, 0.35, 0.3] },
        { geo: cyl(0.03, 0.86), mat: "gold", at: [-0.37, 2.1, 0.09], rot: [0, 0, -1.08], out: [0, 0.9, 0] },
        { geo: cyl(0.03, 0.86), mat: "gold", at: [0.37, 2.1, 0.09], rot: [0, 0, 1.08], out: [0, 0.9, 0] },
        { geo: cyl(0.03, 1.5), mat: "gold", at: [0, 1.9, 0.09], rot: [0, 0, Math.PI / 2], out: [0, 0.9, 0] },
        { geo: cyl(0.025, 0.16), mat: "gold", at: [0, 2.38, 0.09], out: [0, 0.9, 0] },
        { geo: torus(0.12, 0.025, Math.PI * 1.4), mat: "gold", at: [0, 2.56, 0.09], rot: [0, 0, -0.4], out: [0, 0.9, 0] },
      ],
      dust: ["accent", "#E9E2D6"],
    };
  },
  dental: () => ({
    // A molar: a rounded crown with four cusps, two roots, and a ring of clear water round it.
    parts: [
      { geo: lathe([[0, 0.58], [0.42, 0.58], [0.6, 0.76], [0.66, 1.0], [0.62, 1.2], [0.48, 1.3], [0, 1.28]]), mat: "ceramic", color: "#FBFAF7" },
      ...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([a, b]): Part => ({ geo: sph(0.27, 1, 0.8, 1), mat: "ceramic", color: "#FBFAF7", at: [a * 0.24, 1.26, b * 0.24], out: [a * 0.12, 0.5, b * 0.12] })),
      { geo: cyl(0.24, 0.78, 0.06), mat: "ceramic", color: "#F3EFE8", at: [-0.24, 0.26, 0], rot: [0, 0, -0.16], out: [-0.25, -0.35, 0] },
      { geo: cyl(0.24, 0.78, 0.06), mat: "ceramic", color: "#F3EFE8", at: [0.24, 0.26, 0], rot: [0, 0, 0.16], out: [0.25, -0.35, 0] },
      { geo: torus(1.0, 0.05), mat: "glass", at: [0, 0.95, 0], rot: [Math.PI / 2 - 0.25, 0, 0], out: [0, 0.6, 0], spin: [0.5, 0, 0.4] },
    ],
    dust: ["accent", "#FFFFFF"],
  }),
  fitness: () => ({
    parts: [
      { geo: sph(0.85, 1, 0.9, 1), mat: "gloss", color: "#1E1E1E", at: [0, 0.78, 0] },
      { geo: torus(0.5, 0.12, Math.PI), mat: "gloss", color: "#1E1E1E", at: [0, 1.4, 0], out: [0, 0.6, 0] },
      { geo: cyl(0.5, 0.12), mat: "metal", at: [0, 0.06, 0], out: [0, -0.4, 0] },
      { geo: torus(0.62, 0.04), mat: "gloss", color: "accent", at: [0, 0.78, 0], rot: [Math.PI / 2, 0, 0], out: [0, 0.2, 0], spin: [0.4, 0, 0] },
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
        { geo: leaf, mat: "gloss", color: "#5E8C61", at: [0, 0.1, 0], rot: [0.15, 0, 0.1] },
        { geo: cyl(0.025, 0.5), mat: "gloss", color: "#4A7350", at: [0, -0.05, 0] },
        { geo: sph(0.09), mat: "glass", many: [[0.15, 1.1, 0.14], [-0.22, 0.7, 0.14], [0.05, 1.5, 0.14]], out: [0, 0.6, 0.6] },
      ],
      dust: ["#5E8C61", "#E8F0E4"],
    };
  },
  car: () => ({
    // A road wheel: a tyre with a flat tread, a five-spoke alloy, the hub, a brake disc and caliper.
    parts: [
      { geo: lathe([[0.62, -0.26], [0.8, -0.31], [0.93, -0.28], [0.99, -0.18], [1.0, 0], [0.99, 0.18], [0.93, 0.28], [0.8, 0.31], [0.62, 0.26]], true, 128), mat: "matte", color: "#161616", at: [0, 1.15, 0], rot: [Math.PI / 2, 0, 0] },
      { geo: cyl(0.63, 0.5, 0.63, true), mat: "metal", at: [0, 1.15, 0], rot: [Math.PI / 2, 0, 0], out: [0, 0, 0.7] },
      { geo: torus(0.62, 0.04), mat: "metal", at: [0, 1.15, 0.24], out: [0, 0, 1.0] },
      { geo: cyl(0.16, 0.34), mat: "metal", color: "#B8B8BE", at: [0, 1.15, 0.12], rot: [Math.PI / 2, 0, 0], out: [0, 0, 1.3] },
      ...[0, 1, 2, 3, 4].map((i): Part => ({ geo: box(0.17, 0.5, 0.09, 0.04), mat: "metal", at: [Math.sin((i / 5) * TAU) * 0.38, 1.15 + Math.cos((i / 5) * TAU) * 0.38, 0.2], rot: [0, 0, -(i / 5) * TAU], out: [0, 0, 1.15] })),
      { geo: cyl(0.5, 0.05), mat: "metal", color: "#8E8E94", at: [0, 1.15, -0.12], rot: [Math.PI / 2, 0, 0], out: [0, 0, -0.7] },
      { geo: box(0.26, 0.46, 0.22, 0.06), mat: "gloss", color: "accent", at: [0.42, 1.5, -0.05], rot: [0, 0, -0.6], out: [0.2, 0.2, -1.1] },
    ],
    dust: ["accent", "#9A9A9A"],
  }),
  property: () => ({
    parts: [0, 1, 2, 3, 4].flatMap((i): Part[] => [
      { geo: box(1.6, 0.08, 1.1, 0.02), mat: "matte", color: "#D9D4CB", at: [0, i * 0.42, 0], out: [0, i * 0.3, 0] },
      ...(i < 4 ? [{ geo: box(1.48, 0.34, 0.98, 0.01), mat: "tint" as Mat, color: "#6C8A99", at: [0, i * 0.42 + 0.21, 0] as V3, out: [0, i * 0.3 + 0.15, 0] as V3 }] : []),
    ]),
    dust: ["accent", "#D9D4CB"],
  }),
  ai: () => ({
    parts: [
      { geo: sph(0.42), mat: "glow", color: "accent", at: [0, 1.1, 0] },
      { geo: sph(0.85), mat: "glass", at: [0, 1.1, 0], out: [0, 0.2, 0] },
      { geo: torus(1.2, 0.014), mat: "metal", at: [0, 1.1, 0], rot: [1.2, 0.2, 0], out: [0, 0.3, 0], spin: [0.8, 0.6, 0] },
      { geo: torus(1.32, 0.014), mat: "metal", at: [0, 1.1, 0], rot: [0.3, 1.1, 0.4], out: [0, -0.2, 0], spin: [-0.6, 0.4, 0.8] },
      { geo: torus(1.44, 0.014), mat: "gloss", color: "accent", at: [0, 1.1, 0], rot: [1.9, 0.6, 1.2], out: [0, 0.1, 0], spin: [0.4, -0.9, 0.3] },
    ],
    dust: ["accent", "#FFFFFF"],
  }),
  tech: () => ({
    parts: [
      { geo: box(1.1, 2.2, 0.06, 0.12), mat: "metal", color: "#3A3D44", at: [0, 1.2, -0.06], out: [0, 0, -0.9] },
      { geo: box(0.8, 1.4, 0.04, 0.02), mat: "gloss", color: "accent", at: [0, 1.2, 0], out: [0, 0, -0.3] },
      { geo: box(1.02, 2.1, 0.02, 0.1), mat: "glow", color: "screen", at: [0, 1.2, 0.04], out: [0, 0, 0.35] },
      { geo: box(1.1, 2.2, 0.04, 0.12), mat: "glass", at: [0, 1.2, 0.08], out: [0, 0, 0.8] },
    ],
    dust: ["accent", "#FFFFFF"],
  }),
  finance: () => ({
    parts: [0, 1, 2, 3, 4, 5, 6].map((i): Part => ({ geo: cyl(0.7, 0.12), mat: "gold", at: [Math.sin(i * 1.7) * 0.04, 0.06 + i * 0.125, Math.cos(i * 2.3) * 0.04], out: [Math.cos(i * 0.9) * 0.9, i * 0.22, Math.sin(i * 0.9) * 0.9], spin: [0.9, 0, 0.4] })),
    dust: ["#D4A64A", "accent"],
  }),
  pets: () => ({
    parts: [
      { geo: lathe([[0, 0], [0.8, 0], [0.95, 0.1], [1.05, 0.42], [0.98, 0.44], [0.88, 0.16], [0, 0.14]]), mat: "ceramic", color: "accent" },
      { geo: sph(0.08, 1, 0.7, 1), mat: "matte", color: "#8A5A2B", many: disc(26, 0.7, 0.2, 4), out: [0, 0.6, 0] },
      { geo: sph(0.36), mat: "matte", color: "#C8E03A", at: [1.2, 0.36, 0.5], out: [0.3, 1.2, 0.2], spin: [2, 0, 1] },
    ],
    dust: ["accent", "#C8E03A"],
  }),
  education: () => ({
    parts: [
      { geo: box(1.45, 0.07, 1.95, 0.02), mat: "matte", color: "accent", at: [0, 0.035, 0] },
      { geo: box(1.38, 0.32, 1.88, 0.03), mat: "paper", color: "#F6F1E4", at: [0.02, 0.23, 0], out: [0, 0.35, 0] },
      { geo: box(1.45, 0.07, 1.95, 0.02), mat: "matte", color: "accent", at: [0, 0.425, 0], out: [-0.3, 1.0, 0], spin: [0, 0, 0.55] },
    ],
    dust: ["accent", "#F6F1E4"],
  }),
  music: () => ({
    parts: [
      { geo: box(2.5, 2.5, 0.05, 0.02), mat: "matte", color: "accent", at: [-0.3, 1.25, -0.05], out: [-0.6, 0, -0.2] },
      { geo: cyl(1.15, 0.025), mat: "gloss", color: "#0E0E0E", at: [0.05, 1.25, 0.02], rot: [Math.PI / 2, 0, 0], out: [1.1, 0.05, 0.4], spin: [0, 0.5, 0] },
      { geo: cyl(0.38, 0.03), mat: "matte", color: "ink", at: [0.05, 1.25, 0.03], rot: [Math.PI / 2, 0, 0], out: [1.1, 0.05, 0.42], spin: [0, 0.5, 0] },
    ],
    dust: ["accent", "#FFFFFF"],
  }),
  photo: () => ({
    parts: [
      { geo: box(2.0, 1.2, 0.8, 0.12), mat: "matte", color: "#1A1A1A", at: [0, 0.6, 0], out: [0, 0, -0.5] },
      { geo: box(1.6, 0.2, 0.7, 0.06), mat: "metal", at: [0, 1.3, 0], out: [0, 0.5, -0.4] },
      { geo: cyl(0.48, 0.35), mat: "metal", color: "#2A2A2A", at: [0, 0.6, 0.55], rot: [Math.PI / 2, 0, 0], out: [0, 0, 0.5] },
      { geo: cyl(0.44, 0.3), mat: "matte", color: "#111111", at: [0, 0.6, 0.85], rot: [Math.PI / 2, 0, 0], out: [0, 0, 1.0] },
      { geo: sph(0.36, 1, 1, 0.35), mat: "glass", at: [0, 0.6, 1.02], out: [0, 0, 1.6] },
      { geo: torus(0.4, 0.03), mat: "gloss", color: "accent", at: [0, 0.6, 1.0], out: [0, 0, 1.3] },
    ],
    dust: ["accent", "#888888"],
  }),
  construction: () => ({
    parts: [0, 1, 2].flatMap((row) =>
      [0, 1, 2].map((i): Part => ({ geo: box(0.9, 0.4, 0.45, 0.04), mat: "matte", color: "#B5532E", at: [(i - 1) * 0.93 + (row % 2 ? 0.46 : 0), 0.2 + row * 0.42, 0], out: [(i - 1) * 0.35, row * 0.45, (i - 1) * 0.2], spin: [0, (i - 1) * 0.4, 0] })),
    ).concat([{ geo: box(3.2, 0.14, 0.24, 0.02), mat: "gloss", color: "accent", at: [0.2, 1.36, 0], out: [0, 1.2, 0], spin: [0, 0.5, 0] }]),
    dust: ["#B5532E", "accent"],
  }),
  flowers: () => ({
    // Three open blooms on long stems in a clear vase.
    parts: [
      { geo: lathe([[0, 0], [0.42, 0], [0.52, 0.4], [0.38, 0.9], [0.25, 1.1], [0.29, 1.2], [0, 1.2]]), mat: "glass", out: [0, -0.3, 0] },
      ...[-1, 0, 1].map((x, i): Part => ({ geo: cyl(0.025, 1.5), mat: "gloss", color: "#4F7A3A", at: [x * 0.22, 1.55 + (i === 1 ? 0.12 : 0), 0], rot: [0, 0, -x * 0.32], out: [x * 0.5, 0.4, 0] })),
      ...[-1, 0, 1].map((x, i): Part => ({ geo: sph(0.15), mat: "gloss", color: "#F2D16B", many: [[x * 0.72, 2.3 + (i === 1 ? 0.2 : 0), 0.04]], out: [x * 0.5, 0.8 + i * 0.1, 0] })),
      ...[-1, 0, 1].map((x, i): Part => ({ geo: sph(0.27, 1, 0.32, 0.6), mat: "gloss", color: i === 1 ? "#F4F0EA" : "accent", many: ring(7, 0.3, 2.3 + (i === 1 ? 0.2 : 0), 0, i + 2).map(([a, y, b]) => [a + x * 0.72, y, b] as V3), out: [x * 0.5, 0.8 + i * 0.1, 0] })),
    ],
    dust: ["accent", "#F4F0EA"],
  }),
  any: () => ({
    // An abstract glass knot over a stone plinth, for work with no single object of its own.
    parts: [
      { geo: cyl(0.7, 0.36), mat: "ceramic", color: "#E7E2DA", at: [0, 0.18, 0], out: [0, -0.4, 0] },
      { geo: new THREE.TorusKnotGeometry(0.6, 0.18, 256, 48), mat: "glass", at: [0, 1.45, 0], out: [0, 0.3, 0], spin: [0.6, 1, 0] },
      { geo: sph(0.3), mat: "gloss", color: "accent", at: [0, 1.45, 0], out: [0, -0.2, 0.4] },
      { geo: torus(1.15, 0.02), mat: "gloss", color: "accent", at: [0, 1.45, 0], rot: [1.3, 0, 0], out: [0, 0.2, 0], spin: [0.8, 0.6, 0] },
    ],
    dust: ["accent", "#FFFFFF"],
  }),
};

const css = (el: Element, name: string, fall: string) => getComputedStyle(el).getPropertyValue(name).trim() || fall;

function start() {
  const host = document.querySelector<HTMLElement>("[data-studio]");
  const hero = host?.closest<HTMLElement>("[data-hero]");
  if (!host || !hero) return;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const phone = innerWidth < 760;
  const id = host.dataset.studio ?? "any";
  const root = document.documentElement;
  const bg = new THREE.Color(css(root, "--bg", "#101010"));
  const accent = css(root, "--accent", "#ffffff");
  const ink = css(root, "--ink", "#ffffff");
  const dark = bg.getHSL({ h: 0, s: 0, l: 0 }).l < 0.5;

  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
  } catch {
    return;
  }
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, phone ? 1.5 : 1.75));
  // Neutral keeps the subject's own colours (ACES washes saturated food out).
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = dark ? 1.05 : 0.95;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  const canvas = renderer.domElement;
  canvas.setAttribute("aria-hidden", "true");
  host.append(canvas);

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.85;

  // The seamless backdrop: the site's colour, lit from behind the subject, in screen space (so the
  // glass refracts it too).
  const paper = document.createElement("canvas");
  paper.width = paper.height = 512;
  const paint = (ox: number) => {
    const g = paper.getContext("2d")!;
    const lit = bg.clone().lerp(new THREE.Color(dark ? "#ffffff" : "#ffffff"), dark ? 0.14 : 0.32);
    const low = bg.clone().multiplyScalar(dark ? 0.6 : 0.82);
    const grad = g.createRadialGradient(256 + ox * 512, 230, 10, 256 + ox * 512, 230, 420);
    grad.addColorStop(0, "#" + lit.getHexString());
    grad.addColorStop(0.55, "#" + bg.getHexString());
    grad.addColorStop(1, "#" + low.getHexString());
    g.fillStyle = grad;
    g.fillRect(0, 0, 512, 512);
    back.needsUpdate = true;
  };
  const back = new THREE.CanvasTexture(paper);
  back.colorSpace = THREE.SRGBColorSpace;
  scene.background = back;

  // Light: a warm key from the front left, a rim in the site's accent from behind, a soft fill.
  const key = new THREE.DirectionalLight("#fff3e2", 2.4);
  key.position.set(-3, 5, 4);
  const rim = new THREE.DirectionalLight(accent, 2.2);
  rim.position.set(3, 2.5, -4);
  const fill = new THREE.HemisphereLight("#ffffff", "#" + bg.getHexString(), 0.5);
  scene.add(key, rim, fill);

  // Materials, shared by colour.
  const screenTex = (() => {
    const c = document.createElement("canvas");
    c.width = 256;
    c.height = 512;
    const g = c.getContext("2d")!;
    const grad = g.createLinearGradient(0, 0, 256, 512);
    grad.addColorStop(0, accent);
    grad.addColorStop(1, "#" + bg.getHexString());
    g.fillStyle = grad;
    g.fillRect(0, 0, 256, 512);
    g.fillStyle = "rgba(255,255,255,.85)";
    g.font = "600 44px system-ui, sans-serif";
    g.fillText(document.title.split(/[|·—-]/)[0].trim().slice(0, 9), 24, 110);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  })();
  const mats = new Map<string, THREE.Material>();
  const matOf = (m: Mat, color = "#ffffff") => {
    const col = color === "accent" ? accent : color === "ink" ? ink : color;
    const k = m + col;
    if (mats.has(k)) return mats.get(k)!;
    let made: THREE.Material;
    switch (m) {
      case "glass":
        made = new THREE.MeshPhysicalMaterial({ color: "#ffffff", transmission: 1, roughness: 0.04, thickness: 0.5, ior: 1.5, specularIntensity: 1, envMapIntensity: 1.3 });
        break;
      case "tint":
        made = new THREE.MeshPhysicalMaterial({ color: "#ffffff", transmission: 1, roughness: 0.06, thickness: 0.8, ior: 1.5, attenuationColor: new THREE.Color(col), attenuationDistance: 0.6, envMapIntensity: 1.3 });
        break;
      case "liquid":
        // Solid, so the glass around it (which only sees solid things through itself) shows it.
        made = new THREE.MeshPhysicalMaterial({ color: col, roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.05 });
        break;
      case "ceramic":
        made = new THREE.MeshPhysicalMaterial({ color: col, roughness: 0.35, clearcoat: 0.8, clearcoatRoughness: 0.18 });
        break;
      case "metal":
        made = new THREE.MeshStandardMaterial({ color: color === "#ffffff" ? "#d8d8dc" : col, metalness: 1, roughness: 0.22 });
        break;
      case "gold":
        made = new THREE.MeshStandardMaterial({ color: "#D4A64A", metalness: 1, roughness: 0.25 });
        break;
      case "gloss":
        made = new THREE.MeshPhysicalMaterial({ color: col, roughness: 0.28, clearcoat: 1, clearcoatRoughness: 0.12 });
        break;
      case "glow":
        made = col === "screen" ? new THREE.MeshBasicMaterial({ map: screenTex, toneMapped: false }) : new THREE.MeshBasicMaterial({ color: col, toneMapped: false });
        break;
      case "paper":
        made = new THREE.MeshStandardMaterial({ color: col, roughness: 0.92 });
        break;
      default:
        made = new THREE.MeshStandardMaterial({ color: col, roughness: 0.7 });
    }
    mats.set(k, made);
    return made;
  };

  // The subject, scaled to about two units tall and stood on the floor.
  const form = (FORMS[id] ?? FORMS.any)();
  const subject = new THREE.Group();
  const turn = new THREE.Group();
  turn.add(subject);
  scene.add(turn);
  const parts = form.parts.map((p) => {
    const mat = matOf(p.mat, p.color);
    const obj: THREE.Object3D = p.many
      ? (() => {
          const im = new THREE.InstancedMesh(p.geo, mat, p.many.length);
          const m = new THREE.Matrix4();
          p.many.forEach((at, i) => im.setMatrixAt(i, m.makeRotationY(i * 1.3).setPosition(...at)));
          return im;
        })()
      : new THREE.Mesh(p.geo, mat);
    obj.position.set(...(p.many ? [0, 0, 0] : (p.at ?? [0, 0, 0])) as V3);
    obj.rotation.set(...(p.rot ?? [0, 0, 0]));
    subject.add(obj);
    return { obj, p, home: obj.position.clone(), rot: obj.rotation.clone() };
  });
  const bounds = new THREE.Box3().setFromObject(subject);
  const size = bounds.getSize(new THREE.Vector3());
  const fit = 2.1 / Math.max(size.y, size.x * 0.8, size.z * 0.8, 0.5);
  subject.scale.setScalar(fit);
  subject.position.set(-((bounds.min.x + bounds.max.x) / 2) * fit, -bounds.min.y * fit, -((bounds.min.z + bounds.max.z) / 2) * fit);
  const flame = form.parts.find((p) => p.mat === "glow" && id === "candle");
  if (flame) {
    const glow = new THREE.PointLight("#FFB35C", 3, 4, 2);
    glow.position.set(0, 1.3 * fit, 0);
    turn.add(glow);
  }

  // A soft shadow where it stands, fading as it comes apart.
  const blob = (() => {
    const c = document.createElement("canvas");
    c.width = c.height = 128;
    const g = c.getContext("2d")!;
    const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    grad.addColorStop(0, "rgba(0,0,0,.55)");
    grad.addColorStop(0.5, "rgba(0,0,0,.22)");
    grad.addColorStop(1, "rgba(0,0,0,0)");
    g.fillStyle = grad;
    g.fillRect(0, 0, 128, 128);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, toneMapped: false }));
    m.rotation.x = -Math.PI / 2;
    m.position.y = 0.002;
    const w = Math.max(size.x, size.z) * fit * 1.5 + 0.6;
    m.scale.set(w, w, 1);
    scene.add(m);
    return m;
  })();

  // Particles that burst out with the first move and settle back with the second.
  const N = phone ? 40 : 70;
  const dust = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.045, 2), new THREE.MeshPhysicalMaterial({ roughness: 0.3, clearcoat: 1 }), N);
  const from: THREE.Vector3[] = [];
  const to: THREE.Vector3[] = [];
  const cols = form.dust.map((c) => new THREE.Color(c === "accent" ? accent : c));
  for (let i = 0; i < N; i++) {
    const u = Math.random() * 2 - 1;
    const a = Math.random() * TAU;
    const r = 1.4 + Math.random() * 1.6;
    const s = Math.sqrt(1 - u * u);
    from.push(new THREE.Vector3((Math.random() - 0.5) * 0.4, 0.6 + Math.random() * 0.9, (Math.random() - 0.5) * 0.4));
    to.push(new THREE.Vector3(s * Math.cos(a) * r, 1.1 + u * r * 0.7, s * Math.sin(a) * r));
    dust.setColorAt(i, cols[i % 2]);
  }
  scene.add(dust);
  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const v = new THREE.Vector3();
  const sc = new THREE.Vector3();

  const camera = new THREE.PerspectiveCamera(phone ? 34 : 28, 1, 0.1, 100);
  let W = 0;
  let H = 0;
  const resize = () => {
    W = host.clientWidth || innerWidth;
    H = host.clientHeight || innerHeight;
    renderer.setSize(W, H, false);
    camera.aspect = W / H;
    camera.updateProjectionMatrix();
  };
  resize();
  addEventListener("resize", resize);

  // Where the subject sits on screen in each open scene: beside the words, or centred under them
  // (the layout's data-place). In a framed scene it stands in the layout's frame box, sized to it.
  const place = (host.dataset.place ?? "").split(",").map(Number);
  const side = phone ? [0, 0, 0] : place.length === 3 && place.every(isFinite) ? place : [0.22, 0, 0.2];
  const frames = hero.dataset.frames ?? "OOO";
  const box = hero.querySelector<HTMLElement>(".fm-box");
  let bWhere = 0;
  let bUp = 0;
  let bK = 1;
  // How much of the screen's height the subject fills when nothing scales it (fk = 1).
  const fill0 = 2.1 / (2 * (phone ? 12.5 : 8.2) * Math.tan(((phone ? 34 : 28) * Math.PI) / 360));
  const beatEls = Array.from(hero.querySelectorAll<HTMLElement>(".ch-beat"));
  const pinEl = hero.querySelector<HTMLElement>(".pin-hero") ?? hero;
  /** On a phone the words of each scene fill much of the screen: the subject stands in the
   * tallest stretch they leave free, sized to it. [lift, size] per scene. */
  const gaps: [number, number][] = [];
  const measureGaps = () => {
    gaps.length = 0;
    if (!phone) return;
    const top = host.getBoundingClientRect().top;
    const hh = host.clientHeight || H;
    const pin = pinEl.getBoundingClientRect();
    beatEls.forEach((b) => {
      const taken = Array.from(b.children)
        .filter((el) => !el.classList.contains("ar-word"))
        .map((el) => el.getBoundingClientRect())
        .filter((r) => r.height > 0 && r.width > 0)
        .map((r) => [r.top - top, r.bottom - top] as [number, number])
        .sort((a, z) => a[0] - z[0]);
      // The nav at the top and the counter at the bottom are taken too.
      const edges: [number, number][] = [[-1e4, Math.max(0, pin.top - top) + 76], ...taken, [Math.min(hh, pin.bottom - top) - 56, 1e4]];
      let best: [number, number] = [0, hh];
      let room = -1;
      let at = edges[0][1];
      for (const [a, z] of edges.slice(1)) {
        if (a - at > room) (room = a - at), (best = [at, a]);
        at = Math.max(at, z);
      }
      const mid = (best[0] + best[1]) / 2;
      // Tall enough to fill most of the gap, never wider than the screen (a saucer, a pizza).
      const wide = (Math.max(size.x, size.z) * fit * 1.1 * fill0 * hh) / 2.1 / (host.clientWidth || W);
      gaps.push([clamp(mid / hh - 0.5, -0.4, 0.4), clamp(Math.min((0.72 * Math.max(0, room)) / hh / fill0, 0.86 / wide), 0.4, 1.3)]);
    });
  };
  const measure = () => {
    measureGaps();
    if (!box || !frames.includes("F")) return;
    const bw = box.offsetWidth || W;
    const bh = box.offsetHeight || H;
    bWhere = (box.offsetLeft + bw / 2 - W / 2) / W;
    bUp = (box.offsetTop + bh / 2 - H / 2) / H;
    // Fits the box: the subject stands about two thirds of the box's height (a little more in a
    // wide, short box such as a horizon or an app window), whatever the screen.
    bK = clamp(((bw > bh * 1.4 ? 0.7 : 0.62) * Math.min(bh, bw * 0.8)) / H / fill0, 0.2, 1.4);
  };
  measure();
  addEventListener("resize", measure);
  // Late web fonts move the words: measure again once they are in.
  document.fonts?.ready.then(measure);
  document.fonts?.addEventListener?.("loadingdone", measure);
  // Positive moves it down the screen: on phones the words take the top half.
  const own = (host.dataset.lift ?? "").split(",").map(Number);
  const ownLift = own.length === 3 && own.every(isFinite) ? own : [0, 0, 0];
  const big = (host.dataset.size ?? "").split(",").map(Number);
  const ownSize = big.length === 3 && big.every((x) => isFinite(x) && x > 0) ? big : [1, 1, 1];
  // Per scene: the phone's measured gap, else the layout's own lift and size.
  const lift = (i: number) => gaps[i]?.[0] ?? ownLift[i];
  const sizes = (i: number) => gaps[i]?.[1] ?? ownSize[i];
  let pd = Number(hero.style.getPropertyValue("--hp")) || 0;
  let mx = 0;
  let my = 0;
  let tx = 0;
  let ty = 0;
  if (matchMedia("(hover: hover)").matches && !reduced)
    addEventListener("pointermove", (e) => {
      tx = e.clientX / innerWidth - 0.5;
      ty = e.clientY / innerHeight - 0.5;
    });
  let painted = -1;
  let on = true;
  new IntersectionObserver(([e]) => (on = e.isIntersecting)).observe(host);

  const draw = (t: number) => {
    const e1 = ease(seg(pd, 0.1, 0.45));
    const e2 = ease(seg(pd, 0.55, 0.9));
    const apart = ease(seg(pd, 0.12, 0.42)) * (1 - ease(seg(pd, 0.57, 0.88)));
    // Turn: three-quarter, round through the first move, all the way round by the end.
    turn.rotation.y = -0.55 + e1 * Math.PI * 0.85 + e2 * Math.PI * 1.15 + mx * 0.25;
    for (const { obj, p, home, rot } of parts) {
      const o = p.out ?? [0, 0, 0];
      const s = p.spin ?? [0, 0, 0];
      obj.position.set(home.x + o[0] * apart, home.y + o[1] * apart, home.z + o[2] * apart);
      obj.rotation.set(rot.x + s[0] * apart, rot.y + s[1] * apart, rot.z + s[2] * apart);
    }
    if (!reduced) subject.position.y = -bounds.min.y * fit + Math.sin(t * 0.0011) * 0.025;
    (blob.material as THREE.MeshBasicMaterial).opacity = 1 - apart * 0.6;
    // Particles: out with the first move, round and home with the second.
    const burst = ease(seg(pd, 0.1, 0.4));
    const home = ease(seg(pd, 0.58, 0.86));
    for (let i = 0; i < N; i++) {
      v.copy(from[i]).lerp(to[i], burst * (1 - home));
      const a = t * 0.00012 * (i % 2 ? 1 : -1) + pd * 2;
      const c = Math.cos(a);
      const s = Math.sin(a);
      v.set(v.x * c - v.z * s, v.y + (reduced ? 0 : Math.sin(t * 0.001 + i) * 0.03 * burst), v.x * s + v.z * c);
      const k = Math.min(burst, 1 - home) * (0.6 + (i % 5) * 0.2);
      m4.compose(v, q, sc.setScalar(Math.max(0.0001, k)));
      dust.setMatrixAt(i, m4);
    }
    dust.instanceMatrix.needsUpdate = true;
    // Camera: a little higher and further back while it is apart.
    const scene2 = seg(pd, 0.3, 0.45) * (1 - seg(pd, 0.55, 0.7));
    const where = pd < 0.5 ? side[0] + (side[1] - side[0]) * ease(scene2) : side[2] + (side[1] - side[2]) * ease(scene2);
    const up = pd < 0.5 ? lift(0) + (lift(1) - lift(0)) * ease(scene2) : lift(2) + (lift(1) - lift(2)) * ease(scene2);
    const grow = pd < 0.5 ? sizes(0) + (sizes(1) - sizes(0)) * ease(scene2) : sizes(2) + (sizes(1) - sizes(2)) * ease(scene2);
    // A framed scene puts it in the frame box, smaller; it moves out with the frame as it opens.
    const open = openAt(pd, frames, reduced);
    const fw = bWhere + (where - bWhere) * open;
    const fu = bUp + (up - bUp) * open;
    const fk = bK + (grow - bK) * open;
    const el = 0.2 + apart * 0.28 + my * 0.08;
    const dist = ((phone ? 12.5 : 8.2) * (1 + apart * 0.32) * (1 - e2 * 0.02 + e1 * 0.02)) / fk;
    const cy = 1.05 + apart * 0.35;
    camera.position.set(0, cy + Math.sin(el) * dist, Math.cos(el) * dist);
    camera.lookAt(0, cy, 0);
    camera.setViewOffset(W, H, -fw * W, -fu * H, W, H);
    if (painted < 0 || Math.abs(fw - (back.userData.w ?? 9)) > 0.01) {
      back.userData.w = fw;
      paint(fw * 0.9);
    }
    renderer.render(scene, camera);
  };

  const t0 = performance.now();
  let prev = t0;
  let rest = 0;
  const loop = (now: number) => {
    requestAnimationFrame(loop);
    const dt = Math.min(0.1, (now - prev) / 1000);
    prev = now;
    if (!on || document.hidden) return;
    const hp = Number(hero.style.getPropertyValue("--hp")) || 0;
    const k = reduced ? 1 : 1 - Math.exp(-6 * dt);
    pd += (hp - pd) * k;
    mx += (tx - mx) * (1 - Math.exp(-3 * dt));
    my += (ty - my) * (1 - Math.exp(-3 * dt));
    // With reduced motion, draw only when the scroll moves. On phones at rest, every other frame
    // is enough for the slow idle drift, and saves the battery.
    if (reduced && Math.abs(pd - painted) < 1e-4) return;
    if (phone && Math.abs(hp - pd) < 1e-4 && ++rest % 2) return;
    draw(now - t0);
    painted = pd;
    if (!hero.classList.contains("studio-on")) hero.classList.add("studio-on");
  };
  requestAnimationFrame(loop);
}

if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start);
else start();
