// The 3D subjects: each film's subject (lib/prompt-films.ts ids) built from shaped solids (lathe
// profiles, rounded boxes, extruded side profiles), as parts that can come apart and back. Shared
// by the opening's studio film (runtime/studio.ts) and the 3D explorer section (runtime/explore.ts),
// built into public/engine/studio.js.
//
// Each subject is dressed like a product shot: real colours (a glazed cup, coloured towels, a
// powder-coated kettlebell), surface patterns drawn in the browser (textures.ts: wood grain, crust,
// speckled glaze, terry cloth, a printed label with the site's own name), colour running up a part
// (grad), a small life of its own (live: a record turns, a flame flickers, a leaf sways), effects
// round it (fx: steam, sparkles, embers) and the bits that burst out when it comes apart (bits).
//
// A part can carry `spot` (the explorer's numbered pin sits on it: 1, 2, 3, in the order of the
// site's explore.spots) and `paint` (the colourway swatches recolour it, with the accent parts).
//
// Colours are hex, or the site's own: "accent", "ink", and the pops chosen to sit with the site
// (subject.ts palette): "pop", "pop2", "pop3", "pale" (a pastel of pop) and "deep" (a dark of it).
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { TexKind } from "./textures";
export type V3 = [number, number, number];
export type Mat =
  | "glass" | "tint" | "liquid" | "ceramic" | "metal" | "gold" | "matte" | "gloss" | "glow" | "paper"
  | "fabric" | "pearl" | "prism" | "frost" | "rubber" | "satin";
/** A part's own small motion, while the page is still. */
export interface Live {
  /** Turns on its own axes, radians a second (a record, a wheel, a ring). */
  turn?: V3;
  /** Floats up and down by this much. */
  bob?: number;
  /** Rocks by this angle round a pivot point (a leaf on its stem, a shirt on its hook). */
  sway?: [number, ...V3];
  /** Breathes in size by this share. */
  pulse?: number;
  /** A flame's flicker (and the subject's own light with it). */
  flicker?: boolean;
  /** Where in its cycle it starts. */
  phase?: number;
}
export interface Part {
  geo: THREE.BufferGeometry;
  mat: Mat;
  /** A hex colour, or one of the site's own (see above). */
  color?: string;
  at?: V3;
  rot?: V3;
  /** Where it goes in the exploded view, and how it turns on the way. */
  out?: V3;
  spin?: V3;
  /** Draw many copies (sesame, kibble, toppings): positions. Each copy is turned a little
   * differently unless `aligned` (chopsticks, fins, buttons keep one direction). */
  many?: V3[];
  aligned?: boolean;
  /** The 3D explorer's pin on this part: 1, 2 or 3 (the site's explore.spots, in order). */
  spot?: number;
  /** The colourway swatches recolour this part (as well as every "accent" part). */
  paint?: boolean;
  /** A surface pattern (textures.ts), and how many times it repeats across the part. */
  tex?: TexKind | [TexKind, number];
  /** A cylinder's side gets its own pattern (a coin's milled edge), its ends keep `tex`. */
  edge?: TexKind | [TexKind, number];
  /** Colour up its height in place of one flat colour: [where 0 to 1, colour] stops. */
  grad?: [number, string][];
  live?: Live;
  /** A soft glow round it, this wide (a flame, a lit core). */
  halo?: number;
}
export interface Fx {
  kind: "steam" | "sparkle" | "embers";
  /** Where it starts, how far round it spreads and how high it goes. */
  at: V3;
  r?: number;
  h?: number;
}
/** The shape of the bits that burst out as it comes apart. */
export type Bit = "bean" | "petal" | "drop" | "spark" | "cube" | "leaf" | "coin" | "crumb" | "confetti" | "seed";
export interface Form {
  parts: Part[];
  /** The bits' colours. */
  dust: [string, string];
  bits?: Bit;
  fx?: Fx[];
}

export const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const seg = (t: number, a: number, b: number) => clamp((t - a) / (b - a));
export const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
export const TAU = Math.PI * 2;
const PI = Math.PI;

// Geometry helpers. Profiles are [radius, height] pairs turned on a lathe; smooth ones go through
// a spline first, so edges read as moulded, not faceted.
const lathe = (pts: number[][], smooth = true, n = 96) => {
  const v = pts.map(([r, y]) => new THREE.Vector2(r, y));
  return new THREE.LatheGeometry(smooth ? new THREE.SplineCurve(v).getPoints(pts.length * 10) : v, n);
};
const cyl = (r: number, h: number, r2 = r, open = false, n = 96) => new THREE.CylinderGeometry(r, r2, h, n, 1, open);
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
/** Moves, turns and scales a geometry in place. */
const put = (g: THREE.BufferGeometry, at: V3 = [0, 0, 0], rot: V3 = [0, 0, 0], s: number | V3 = 1) =>
  g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(...at), new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot)), typeof s === "number" ? new THREE.Vector3(s, s, s) : new THREE.Vector3(...s)));
/** Several pieces as one part (one material): a key, a wheel's spokes, a hard hat. */
const merge = (...gs: THREE.BufferGeometry[]) => {
  const flat = gs.map((g) => {
    const x = g.index ? g.toNonIndexed() : g;
    for (const k of Object.keys(x.attributes)) if (!["position", "normal", "uv"].includes(k)) x.deleteAttribute(k);
    return x;
  });
  return mergeGeometries(flat) ?? flat[0];
};
/** A leaf outline (u across, v up), extruded thin: health, flowers, garnishes. Its UVs run 0 to 1
 * over the outline, so the veins pattern lines up with it. */
const leaf = (s = 1, thick = 0.04) => {
  const sh = new THREE.Shape();
  sh.moveTo(0, 0);
  sh.bezierCurveTo(0.7 * s, 0.4 * s, 0.8 * s, 1.3 * s, 0, 2 * s);
  sh.bezierCurveTo(-0.8 * s, 1.3 * s, -0.7 * s, 0.4 * s, 0, 0);
  const g = new THREE.ExtrudeGeometry(sh, { depth: thick * s, bevelEnabled: true, bevelThickness: thick * s, bevelSize: thick * s, bevelSegments: 6, curveSegments: 48 });
  const uv = g.attributes.uv as THREE.BufferAttribute;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / (1.7 * s) + 0.5, uv.getY(i) / (2 * s));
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
/** Points scattered over a patch of floor (x from a to b, z from c to d). */
const scatter = (n: number, [a, b]: [number, number], [c, d]: [number, number], y: number, seed = 5): V3[] => {
  let s = seed;
  const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  return Array.from({ length: n }, () => [a + rnd() * (b - a), y, c + rnd() * (d - c)]);
};

/** Each film's subject (lib/prompt-films.ts ids), as parts that come apart and back. */
export const FORMS: Record<string, () => Form> = {
  juice: () => {
    // A bottle of juice with a printed label, and the fruit it came from cut in half beside it.
    const half = (at: V3, ry: number, out: V3): Part[] => [
      { geo: new THREE.SphereGeometry(0.42, 48, 24, 0, TAU, 0, PI / 2), mat: "gloss", color: "#F08A1C", tex: ["speckle", 2], at, rot: [-2.07, ry, 0], out, spin: [0.6, 0.8, 0] },
      { geo: put(cyl(0.4, 0.02), [0, 0.011, 0]), mat: "liquid", color: "#FFA51F", tex: "citrus", at, rot: [-2.07, ry, 0], out, spin: [0.6, 0.8, 0] },
    ];
    return {
      parts: [
        { geo: lathe([[0, 0.06], [0.5, 0.06], [0.51, 0.12], [0.51, 1.12], [0, 1.12]]), mat: "liquid", color: "#F59A23", grad: [[0, "#E0601A"], [1, "#FFB743"]], spot: 1 },
        { geo: lathe([[0, 0], [0.52, 0], [0.56, 0.06], [0.56, 1.15], [0.5, 1.42], [0.22, 1.72], [0.19, 1.95], [0.21, 2], [0, 2]]), mat: "glass", out: [0, 0.55, 0], spot: 2 },
        { geo: cyl(0.565, 0.5, 0.565, true), mat: "paper", color: "pale", tex: "label", at: [0, 0.62, 0], out: [0, 0.2, 0], spin: [0, 1.2, 0] },
        { geo: lathe([[0, 0], [0.23, 0], [0.24, 0.04], [0.24, 0.2], [0.22, 0.24], [0, 0.24]]), mat: "gloss", color: "pop", at: [0, 2.0, 0], out: [0, 1.25, 0], spin: [0.5, 0, 0.3], spot: 3, paint: true },
        ...half([0.95, 0.42, 0.42], 0.5, [0.7, 0.3, 0.4]),
        ...half([-0.92, 0.42, -0.3], -0.6, [-0.7, 0.35, -0.3]),
      ],
      dust: ["#F59A23", "#FFD15C"],
      bits: "drop",
    };
  },
  coffee: () => ({
    // A glazed cup and saucer, a rosetta poured into the crema, beans on the saucer, steam.
    parts: [
      { geo: lathe([[0, 0], [1.0, 0], [1.12, 0.07], [1.16, 0.14], [0.98, 0.1], [0.46, 0.07], [0, 0.07]]), mat: "ceramic", color: "pop", tex: ["speckle", 2], out: [0, -0.35, 0], spot: 3, paint: true },
      { geo: lathe([[0, 0.1], [0.42, 0.1], [0.6, 0.3], [0.7, 0.75], [0.72, 1.02], [0.66, 1.02], [0.62, 0.78], [0.5, 0.36], [0, 0.32]]), mat: "ceramic", color: "pop", tex: ["speckle", 2], out: [0, 0.55, 0], spot: 2, paint: true },
      { geo: torus(0.22, 0.055, PI * 1.15), mat: "ceramic", color: "pop", tex: ["speckle", 2], at: [0.7, 0.62, 0], rot: [0, 0, -PI * 0.58], out: [0.35, 0.55, 0], paint: true },
      { geo: cyl(0.64, 0.03), mat: "liquid", color: "#ffffff", tex: "latte", at: [0, 0.9, 0], rot: [0, -0.5, 0], out: [0, 1.25, 0], spot: 1 },
      { geo: sph(0.075, 1, 0.6, 0.72), mat: "gloss", color: "#4A2615", tex: ["crust", 3], many: [...ring(6, 0.86, 0.15, 0.25, 11), [1.35, 0.045, 0.55], [1.5, 0.045, 0.3]], out: [0, 0.2, 0] },
    ],
    dust: ["#3A2216", "#C88A4A"],
    bits: "bean",
    fx: [{ kind: "steam", at: [0, 1.0, 0], r: 0.35, h: 1.5 }],
  }),
  tea: () => ({
    // A matcha bowl in a speckled glaze on its clay foot, foam on top, a bamboo scoop and loose leaves.
    parts: [
      { geo: lathe([[0, 0.09], [0.38, 0.09], [0.86, 0.5], [0.96, 0.78], [0.9, 0.79], [0.8, 0.53], [0, 0.13]]), mat: "ceramic", color: "pop", tex: ["speckle", 2], spot: 2, paint: true },
      { geo: lathe([[0, 0], [0.36, 0], [0.38, 0.03], [0.39, 0.1], [0.3, 0.11], [0, 0.1]]), mat: "matte", color: "#C99B6D", tex: "stone" },
      { geo: cyl(0.86, 0.03), mat: "liquid", color: "#ffffff", tex: "matcha", at: [0, 0.64, 0], out: [0, 0.9, 0], spot: 1 },
      { geo: box(1.9, 0.08, 0.9, 0.03), mat: "matte", color: "#B48A5A", tex: "wood", at: [0, -0.04, 0], out: [0, -0.4, 0], spot: 3 },
      { geo: merge(box(0.95, 0.025, 0.07, 0.012), put(sph(0.06, 1.4, 0.3, 1), [0.5, 0.01, 0])), mat: "matte", color: "#D9B98A", tex: "wood", at: [0.15, 0.015, 0.34], rot: [0, 0.25, 0], out: [0.4, -0.15, 0.5], spin: [0, 0.6, 0] },
      { geo: put(sph(0.08, 1, 0.18, 0.45), [0, 0, 0], [0, 0.6, 0]), mat: "gloss", color: "#4E6B2C", many: scatter(7, [-0.85, -0.35], [-0.35, 0.3], 0.015, 17), out: [-0.3, 0.2, 0] },
    ],
    dust: ["#86A83C", "#D7E3A0"],
    bits: "leaf",
    fx: [{ kind: "steam", at: [0, 0.7, 0], r: 0.45, h: 1.3 }],
  }),
  cocktail: () => ({
    // An old fashioned: amber in a heavy glass, clear ice, a citrus wheel and a cherry on a pick.
    parts: [
      { geo: lathe([[0, 0.13], [0.6, 0.13], [0.64, 0.78], [0, 0.78]]), mat: "liquid", color: "#D98A2B", spot: 1, paint: true },
      { geo: lathe([[0, 0], [0.63, 0], [0.67, 0.05], [0.71, 1.12], [0.65, 1.12], [0.61, 0.13], [0, 0.13]], false), mat: "glass", out: [0, -0.3, 0] },
      { geo: box(0.38, 0.38, 0.38, 0.06), mat: "glass", at: [-0.15, 0.72, 0.1], rot: [0.3, 0.5, 0.1], out: [-0.7, 1.1, 0.3], spin: [1, 1.4, 0], spot: 2, live: { bob: 0.015 } },
      { geo: box(0.36, 0.36, 0.36, 0.06), mat: "glass", at: [0.2, 0.8, -0.12], rot: [0.6, 0.1, 0.4], out: [0.8, 1.3, -0.2], spin: [-1, 0.6, 0.8], live: { bob: 0.015, phase: 2 } },
      { geo: cyl(0.3, 0.05), mat: "gloss", color: "#F2C14E", tex: "citrus", at: [0.42, 1.18, 0], rot: [0, 0, 1.1], out: [0.6, 1.0, 0], spin: [0, 0, 1.6], spot: 3 },
      { geo: cyl(0.012, 0.8), mat: "gold", at: [-0.3, 1.18, 0.08], rot: [0.15, 0, 0.5], out: [-0.6, 1.0, 0.2], spin: [0, 0, 0.8] },
      { geo: merge(sph(0.09), put(cyl(0.008, 0.16), [0.02, 0.12, 0], [0, 0, -0.3])), mat: "gloss", color: "#9E0F24", at: [-0.47, 1.48, 0.13], out: [-0.75, 1.3, 0.25], spin: [0, 0, 0.8] },
    ],
    dust: ["#D98A2B", "#F2C14E"],
    bits: "drop",
    fx: [{ kind: "sparkle", at: [0, 0.6, 0], r: 1.1, h: 1.2 }],
  }),
  honey: () => {
    // A jar of honey with a printed label, a dipper leaning on it and a piece of comb behind.
    const dipper = merge(
      put(cyl(0.035, 1.3), [0, 0.85, 0]),
      lathe([[0, 0], [0.12, 0], [0.15, 0.04], [0.1, 0.07], [0.15, 0.1], [0.1, 0.13], [0.15, 0.16], [0.1, 0.19], [0.13, 0.23], [0.04, 0.26], [0, 0.26]], false, 48),
    );
    return {
      parts: [
        { geo: lathe([[0, 0.06], [0.6, 0.06], [0.62, 0.12], [0.62, 1.0], [0, 1.0]]), mat: "liquid", color: "#E09A1E", grad: [[0, "#A8560A"], [1, "#F4B13A"]], spot: 1 },
        { geo: lathe([[0, 0], [0.61, 0], [0.67, 0.08], [0.69, 1.1], [0.6, 1.24], [0.55, 1.32], [0, 1.32]]), mat: "glass", out: [0, 0.35, 0], spot: 2 },
        { geo: cyl(0.7, 0.42, 0.7, true), mat: "paper", color: "pale", tex: "label", at: [0, 0.55, 0], out: [0, 0.2, 0], spin: [0, 1, 0] },
        { geo: lathe([[0, 0], [0.6, 0], [0.62, 0.03], [0.62, 0.19], [0.58, 0.22], [0, 0.22]]), mat: "gloss", color: "accent", at: [0, 1.32, 0], out: [0, 1.4, 0], spin: [0.4, 0, -0.3] },
        { geo: dipper, mat: "matte", color: "#B07A45", tex: "wood", at: [1.05, 0.02, 0.25], rot: [0, 0, 0.32], out: [0.9, 0.5, 0.2], spin: [0, 0, -0.5], spot: 3 },
        { geo: box(0.95, 0.62, 0.14, 0.05), mat: "gloss", color: "#ffffff", tex: "comb", at: [-0.95, 0.33, -0.28], rot: [0, 0.55, 0.12], out: [-0.7, 0.4, -0.3], spin: [0, 0.6, 0.2] },
      ],
      dust: ["#E09A1E", "#F7C55A"],
      bits: "drop",
    };
  },
  skincare: () => ({
    // An amber dropper bottle with a printed label, petals and a sprig at its foot.
    parts: [
      { geo: lathe([[0, 0.05], [0.36, 0.05], [0.37, 0.1], [0.37, 0.8], [0, 0.8]]), mat: "liquid", color: "#E7B08A", grad: [[0, "#D98A5C"], [1, "#F2C9A6"]], spot: 1 },
      { geo: lathe([[0, 0], [0.38, 0], [0.42, 0.05], [0.42, 1.1], [0.36, 1.2], [0.14, 1.3], [0.14, 1.42], [0, 1.42]]), mat: "tint", color: "#C9814B", spot: 2 },
      { geo: cyl(0.43, 0.46, 0.43, true), mat: "paper", color: "pale", tex: "label", at: [0, 0.56, 0], out: [0, 0.15, 0], spin: [0, 1, 0] },
      { geo: cyl(0.17, 0.2), mat: "gold", at: [0, 1.52, 0], out: [0, 1.1, 0] },
      { geo: lathe([[0, 0], [0.13, 0], [0.15, 0.1], [0.14, 0.35], [0.08, 0.48], [0, 0.5]]), mat: "satin", color: "deep", at: [0, 1.62, 0], out: [0, 1.1, 0], spot: 3, paint: true },
      { geo: cyl(0.035, 1.1, 0.025), mat: "glass", at: [0, 1.0, 0], out: [0, 1.1, 0] },
      { geo: put(sph(0.2, 1, 0.12, 0.62), [0, 0, 0], [0, 0.4, 0]), mat: "gloss", color: "pop2", many: [[0.72, 0.025, 0.42], [0.98, 0.025, 0.08], [-0.72, 0.025, 0.4]], out: [0, 0.3, 0.4] },
      { geo: put(leaf(0.3, 0.03), [0, 0, 0], [-1.35, 0, -0.9]), mat: "gloss", color: "#5E8C61", tex: "veins", at: [-0.55, 0.04, 0.15], out: [-0.5, 0.3, 0.3], spin: [0, 0.5, 0] },
    ],
    dust: ["#E7B08A", "#F5DCC6"],
    bits: "petal",
    fx: [{ kind: "sparkle", at: [0, 0.9, 0], r: 0.9, h: 1.4 }],
  }),
  candle: () => ({
    // A candle in a tinted glass jar with a label, lit, standing on its own wooden lid.
    parts: [
      { geo: cyl(0.68, 0.12), mat: "matte", color: "#9C7A55", tex: "wood", at: [0, 0.06, 0], out: [0, -0.45, 0], spin: [0.3, 0, 0.2], spot: 3 },
      { geo: lathe([[0, 0], [0.62, 0], [0.64, 1.2], [0.58, 1.2], [0.56, 0.08], [0, 0.08]], false), mat: "tint", color: "pop", at: [0, 0.12, 0], out: [0, 0.1, 0] },
      { geo: cyl(0.65, 0.4, 0.65, true), mat: "paper", color: "deep", tex: "label", at: [0, 0.6, 0], out: [0, 0.1, 0] },
      { geo: cyl(0.555, 0.9), mat: "matte", color: "pale", at: [0, 0.66, 0], out: [0, 0.6, 0], spot: 2, paint: true },
      { geo: cyl(0.012, 0.14), mat: "matte", color: "#111111", at: [0, 1.17, 0], out: [0, 0.6, 0] },
      { geo: lathe([[0, 0], [0.05, 0.04], [0.06, 0.1], [0.03, 0.2], [0, 0.26]]), mat: "glow", color: "#FFC46B", at: [0, 1.22, 0], out: [0, 0.6, 0], spot: 1, halo: 0.9, live: { flicker: true } },
    ],
    dust: ["#FFC46B", "#F1E6D2"],
    bits: "petal",
  }),
  dessert: () => ({
    // A layer cake on a glazed plate: sponge, pink cream, a glossy ganache running down, a cherry, berries.
    parts: [
      { geo: lathe([[0, 0], [1.1, 0], [1.25, 0.06], [1.3, 0.1], [0, 0.06]]), mat: "ceramic", color: "pop3", tex: ["speckle", 2], out: [0, -0.4, 0] },
      { geo: cyl(0.9, 0.35), mat: "matte", color: "#E5B97F", tex: "sponge", at: [0, 0.26, 0], out: [0, 0, 0], spot: 3 },
      { geo: cyl(0.92, 0.12), mat: "gloss", color: "#F7C9D4", at: [0, 0.5, 0], out: [0, 0.35, 0], spot: 2 },
      { geo: cyl(0.9, 0.35), mat: "matte", color: "#E5B97F", tex: "sponge", at: [0, 0.74, 0], out: [0, 0.7, 0] },
      { geo: cyl(0.93, 0.12), mat: "gloss", color: "#4A2418", at: [0, 0.98, 0], out: [0, 1.05, 0], spot: 1, paint: true },
      { geo: sph(0.06, 1, 2.4, 0.9), mat: "gloss", color: "#4A2418", many: ring(11, 0.925, 0.86, 0.15, 21), out: [0, 1.05, 0], paint: true },
      { geo: merge(sph(0.15), put(cyl(0.012, 0.3), [0.05, 0.25, 0], [0, 0, -0.35])), mat: "gloss", color: "#B3122E", at: [0, 1.18, 0], out: [0, 1.6, 0], live: { bob: 0.012 } },
      { geo: sph(0.09), mat: "gloss", color: "#C2185B", tex: ["speckle", 2], many: [[0.98, 0.15, 0.36], [1.1, 0.15, 0.08], [-0.95, 0.15, 0.48], [-1.08, 0.15, 0.2]], out: [0, 0.2, 0.3] },
      { geo: put(leaf(0.09, 0.03), [0, 0, 0], [-1.2, 0.4, 0]), mat: "gloss", color: "#4F8A3A", at: [0.12, 1.05, 0.1], out: [0.2, 1.5, 0] },
    ],
    dust: ["#4A2418", "#B3122E"],
    bits: "crumb",
  }),
  bakery: () => {
    // A round loaf with a cross scored into its crust, a small roll beside it, flour on the board.
    const R = 1.9;
    const score = (rotY: number, spot?: number): Part => ({ geo: torus(R, 0.055, 0.78), mat: "matte", color: "#F1DDB0", tex: "crust", at: [0, 0.12 + 0.98 - R, 0], rot: [0, rotY, PI / 2 - 0.39], out: [0, 1.25, 0], spin: [0, 0.6, 0], spot });
    const loaf = (r: number) => lathe([[0, 0], [0.86 * r, 0], [1.02 * r, 0.1 * r], [1.08 * r, 0.3 * r], [1.0 * r, 0.56 * r], [0.76 * r, 0.8 * r], [0.4 * r, 0.93 * r], [0, 0.96 * r]]);
    const crust: [number, string][] = [[0, "#F0C07A"], [0.35, "#DE9A4C"], [1, "#B0662A"]];
    return {
      parts: [
        { geo: box(3.1, 0.12, 1.7, 0.05), mat: "matte", color: "#A9784A", tex: "wood", at: [0.35, 0.06, 0], out: [0, -0.5, 0] },
        { geo: loaf(1), mat: "matte", color: "#C27A34", tex: "crust", grad: crust, at: [0, 0.12, 0], out: [0, 0.55, 0], spin: [0.25, 0.8, 0], spot: 1 },
        score(0, 2),
        score(PI / 2),
        { geo: loaf(0.42), mat: "matte", color: "#B8702E", tex: "crust", grad: crust, at: [1.35, 0.12, 0.35], out: [0.7, 0.35, 0.3], spin: [0.5, 1.2, 0.2], spot: 3 },
        { geo: sph(0.05, 1, 0.18, 1), mat: "matte", color: "#F6EFE0", many: scatter(36, [0.9, 1.85], [-0.75, 0.75], 0.125, 9), out: [0, 0.15, 0] },
      ],
      dust: ["#E9DCC4", "#C8873E"],
      bits: "crumb",
      fx: [{ kind: "steam", at: [0, 0.9, 0], r: 0.55, h: 1.2 }],
    };
  },
  pizza: () => ({
    // A wood-fired pizza on a board: blistered crust, sauce and melted cheese, pepperoni, basil.
    parts: [
      { geo: cyl(1.36, 0.07), mat: "matte", color: "#9B6B3F", tex: "wood", at: [0, -0.035, 0], out: [0, -0.4, 0] },
      { geo: cyl(1.2, 0.08), mat: "matte", color: "#E6B566", tex: "crust", at: [0, 0.04, 0] },
      { geo: torus(1.16, 0.1), mat: "matte", color: "#D49A4E", tex: ["crust", 3], at: [0, 0.1, 0], rot: [PI / 2, 0, 0], spot: 1 },
      { geo: cyl(1.08, 0.025), mat: "liquid", color: "#ffffff", tex: "sauce", at: [0, 0.1, 0], out: [0, 0.35, 0], spot: 2 },
      { geo: sph(0.17, 1, 0.25, 1), mat: "gloss", color: "#F7E3A1", many: disc(14, 0.85, 0.13, 5), out: [0, 0.7, 0], spot: 3 },
      { geo: cyl(0.13, 0.03), mat: "gloss", color: "#A8231B", tex: ["speckle", 1], many: disc(9, 0.8, 0.135, 13), out: [0, 0.9, 0] },
      { geo: put(leaf(0.1, 0.02), [0, 0, 0], [-PI / 2, 0, 0]), mat: "gloss", color: "#2F6B23", many: disc(6, 0.75, 0.165, 9), out: [0, 1.15, 0] },
    ],
    dust: ["#B3261E", "#F7E3A1"],
    bits: "leaf",
    fx: [
      { kind: "steam", at: [0, 0.2, 0], r: 0.8, h: 1.1 },
      { kind: "embers", at: [0, 0.1, 0], r: 1.3, h: 1.6 },
    ],
  }),
  burger: () => ({
    // A stacked burger with a flag on a pick, the brand's name on it.
    parts: [
      { geo: lathe([[0, 0], [0.95, 0], [1.0, 0.1], [0.98, 0.28], [0, 0.3]]), mat: "gloss", color: "#ffffff", grad: [[0, "#B86E2A"], [0.4, "#E3A55A"], [1, "#E9B76E"]], out: [0, -0.3, 0] },
      { geo: cyl(1.05, 0.28), mat: "matte", color: "#5A321C", tex: "patty", at: [0, 0.44, 0], out: [0, 0.05, 0], spot: 1 },
      { geo: box(1.9, 0.04, 1.9, 0.02), mat: "gloss", color: "#F2B233", at: [0, 0.6, 0], rot: [0, PI / 4, 0], out: [0, 0.4, 0], spot: 2 },
      { geo: cyl(1.12, 0.07), mat: "gloss", color: "#6FAE3A", tex: ["veins", 2], at: [0, 0.66, 0], out: [0, 0.75, 0] },
      { geo: cyl(0.85, 0.1), mat: "gloss", color: "#D7362B", at: [0, 0.75, 0], out: [0, 1.05, 0] },
      { geo: lathe([[0, 0], [0.96, 0], [1.0, 0.1], [0.98, 0.34], [0.8, 0.6], [0, 0.66]]), mat: "gloss", color: "#ffffff", grad: [[0, "#E9B76E"], [0.35, "#D18A3E"], [1, "#9A541F"]], at: [0, 0.81, 0], out: [0, 1.45, 0], spot: 3 },
      { geo: sph(0.035, 1, 0.5, 2), mat: "gloss", color: "#F6E7C1", many: ring(18, 0.55, 1.43, 0.9, 7).map(([x, , z]) => [x, 0.81 + 0.66 * Math.cos(Math.min(1.4, Math.hypot(x, z) / 0.95)), z] as V3), out: [0, 1.45, 0] },
      { geo: cyl(0.014, 0.9), mat: "matte", color: "#D9B98A", tex: "wood", at: [0.18, 1.55, 0.1], out: [0, 1.9, 0] },
      { geo: box(0.46, 0.26, 0.012, 0.006), mat: "paper", color: "pop", tex: "tag", at: [0.42, 1.86, 0.1], out: [0, 1.9, 0], live: { sway: [0.06, 0.18, 1.86, 0.1] } },
    ],
    dust: ["#C98533", "#6FAE3A"],
    bits: "seed",
    fx: [{ kind: "steam", at: [0, 1.3, 0], r: 0.6, h: 1.0 }],
  }),
  sushi: () => ({
    // Nigiri on a slate: grained rice, salmon with its fat lines, a nori band, wasabi, ginger, chopsticks.
    parts: [
      { geo: box(3, 0.1, 1.4, 0.03), mat: "matte", color: "#2E2E33", tex: "stone", at: [0, 0.05, 0], out: [0, -0.4, 0] },
      { geo: box(1.5, 0.5, 0.75, 0.24), mat: "matte", color: "#F3F0E6", tex: ["rice", 2], at: [0, 0.36, 0], spot: 2 },
      { geo: box(1.8, 0.16, 0.9, 0.08), mat: "gloss", color: "#ffffff", tex: "salmon", at: [0, 0.68, 0], out: [0, 0.8, 0], spin: [0, 0.3, 0.1], spot: 1 },
      { geo: box(0.3, 0.72, 0.92, 0.04), mat: "matte", color: "#1E2A1E", tex: ["weave", 2], at: [0, 0.44, 0], out: [0, 0.4, 0], spot: 3 },
      { geo: lathe([[0, 0], [0.16, 0], [0.18, 0.06], [0.1, 0.16], [0.03, 0.2], [0, 0.2]]), mat: "matte", color: "#8DB43A", tex: ["speckle", 1], at: [1.15, 0.1, 0.3], out: [0.4, 0.4, 0.3] },
      { geo: sph(0.2, 1, 0.1, 0.7), mat: "gloss", color: "#F2B3A6", many: [[1.1, 0.13, -0.28], [1.2, 0.16, -0.2], [1.12, 0.19, -0.12]], out: [0.5, 0.5, -0.2] },
      { geo: put(cyl(0.025, 2.3, 0.014), [0, 0, 0], [0, 0, PI / 2]), mat: "gloss", color: "pop", many: [[0, 0.13, 0.58], [0.04, 0.13, 0.67]], aligned: true, out: [0, 0.2, 0.5], paint: true },
    ],
    dust: ["#F07A4A", "#F3F0E6"],
    bits: "seed",
  }),
  hotel: () => {
    // A stack of folded towels in the site's colours, a brass room key and its leather tag on top.
    const key = merge(
      put(torus(0.13, 0.03), [0, 0, 0], [PI / 2, 0, 0]),
      put(box(0.5, 0.045, 0.05, 0.02), [0.38, 0, 0]),
      put(box(0.05, 0.045, 0.12, 0.015), [0.56, 0, 0.07]),
      put(box(0.05, 0.045, 0.08, 0.015), [0.47, 0, 0.055]),
    );
    const colors = ["pop", "pale", "pop2"];
    return {
      parts: [0, 1, 2]
        .map((i): Part => ({ geo: box(1.8, 0.3, 1.2, 0.14), mat: "fabric", color: colors[i], tex: ["terry", 1], at: [0, 0.16 + i * 0.31, 0], rot: [0, i * 0.12, 0], out: [0, i * 0.45, 0], spin: [0, (i - 1) * 0.5, 0], ...(i === 2 ? { spot: 1, paint: true } : i === 0 ? { spot: 3 } : {}) }))
        .concat([
          { geo: key, mat: "gold", at: [0.15, 0.965, 0.05], rot: [0, 0.4, 0], out: [0, 1.4, 0], spin: [0, 0.8, 0], spot: 2 },
          { geo: box(0.34, 0.03, 0.18, 0.012), mat: "matte", color: "accent", tex: "tag", at: [-0.15, 0.96, 0.175], rot: [0, 0.4, 0], out: [0, 1.4, 0], spin: [0, 0.8, 0] },
        ]),
      dust: ["pop", "#F4F1EA"],
      bits: "petal",
    };
  },
  sneaker: () => {
    // A trainer built like a real one: a cupsole with a gum outsole, a knit upper, a leather
    // overlay, a tongue, laces across the instep and a heel tab, each a part that flies off.
    const sole = [[-1.12, 0.02], [1.0, 0.02], [1.16, 0.1], [1.2, 0.2], [1.12, 0.3], [-1.08, 0.32], [-1.16, 0.22], [-1.15, 0.08]];
    const upper = [[-1.06, 0.28], [-1.08, 0.62], [-1.02, 0.92], [-0.86, 0.98], [-0.62, 0.84], [-0.36, 0.9], [-0.22, 1.08], [0.12, 0.86], [0.5, 0.62], [0.86, 0.48], [1.08, 0.38], [1.1, 0.28]];
    const lace = (i: number): Part => ({ geo: box(0.07, 0.05, 0.62, 0.02), mat: "gloss", color: "#F6F3EE", at: [-0.12 + i * 0.2, 0.94 - i * 0.12, 0], rot: [0, 0, -0.55], out: [0, 0.9 + i * 0.12, 0], spin: [0.8, 0, 0.3] });
    return {
      parts: [
        { geo: slab(sole, 0.9, 0.06), mat: "gloss", color: "#ffffff", grad: [[0, "#E4DED3"], [1, "#FFFFFF"]], at: [0, 0.08, 0], out: [0, -0.35, 0] },
        { geo: slab([[-1.1, 0], [1.02, 0], [1.14, 0.06], [1.1, 0.1], [-1.12, 0.1]], 0.92, 0.03), mat: "rubber", color: "#A4703F", tex: ["speckle", 2], at: [0, 0.02, 0], out: [0, -0.75, 0], spot: 1 },
        { geo: slab(upper, 0.62, 0.07, true), mat: "fabric", color: "pop", tex: ["knit", 2], at: [0, 0.06, 0], out: [0, 0.45, 0], spin: [0, 0.25, 0], spot: 2, paint: true },
        { geo: slab([[-0.62, 0.34], [0.28, 0.34], [0.08, 0.7], [-0.3, 0.86]], 0.8, 0.02), mat: "gloss", color: "#F4F1EA", tex: ["leather", 2], at: [0, 0.06, 0], out: [0, 0.6, 0.5], spin: [0, -0.3, 0] },
        { geo: slab([[-0.42, 0.86], [-0.3, 1.24], [-0.12, 1.2], [0.02, 0.9]], 0.36, 0.06, true), mat: "fabric", color: "deep", tex: ["knit", 2], at: [0, 0.04, 0], out: [-0.2, 1.05, 0], spin: [0, 0, 0.4] },
        { geo: box(0.2, 0.36, 0.22, 0.08), mat: "gloss", color: "pop2", at: [-1.14, 0.86, 0], rot: [0, 0, 0.18], out: [-0.6, 0.5, 0], spin: [0, 0.6, 0.4], spot: 3 },
        ...[0, 1, 2, 3].map(lace),
      ],
      dust: ["pop", "#F6F3EE"],
      bits: "confetti",
    };
  },
  fashion: () => {
    // A shirt on a hanger, swaying a little on its hook: woven cloth, buttons, a pocket, a tag.
    const shirt = [[-0.26, 2.0], [0, 1.86], [0.26, 2.0], [0.74, 1.9], [1.22, 1.52], [1.0, 1.28], [0.64, 1.48], [0.66, 0.18], [-0.66, 0.18], [-0.64, 1.48], [-1.0, 1.28], [-1.22, 1.52], [-0.74, 1.9]];
    const sway: Live = { sway: [0.035, 0, 2.62, 0.09] };
    return {
      parts: [
        { geo: slab(shirt, 0.1, 0.07), mat: "fabric", color: "accent", tex: ["weave", 0.6], out: [0, -0.2, 0.25], spin: [0.15, 0.45, 0], spot: 1, live: sway },
        { geo: torus(0.24, 0.05, PI), mat: "fabric", color: "ink", tex: ["weave", 3], at: [0, 1.98, 0], rot: [0, 0, PI], out: [0, 0.35, 0.3], spot: 2, live: sway },
        { geo: put(cyl(0.045, 0.025), [0, 0, 0], [PI / 2, 0, 0]), mat: "pearl", color: "pop3", many: [[0, 1.62, 0.13], [0, 1.27, 0.13], [0, 0.92, 0.13], [0, 0.57, 0.13]], aligned: true, out: [0, -0.1, 0.5], live: sway },
        { geo: box(0.3, 0.32, 0.02, 0.01), mat: "fabric", color: "accent", tex: ["weave", 0.3], at: [0.33, 1.3, 0.13], out: [0.2, 0, 0.45], live: sway, paint: true },
        { geo: box(0.18, 0.28, 0.01, 0.005), mat: "paper", color: "pop", tex: "tag", at: [-0.9, 1.1, 0.12], rot: [0, 0, 0.25], out: [-0.4, -0.2, 0.4], live: sway },
        { geo: cyl(0.03, 0.86), mat: "gold", at: [-0.37, 2.1, 0.09], rot: [0, 0, -1.08], out: [0, 0.9, 0], live: sway },
        { geo: cyl(0.03, 0.86), mat: "gold", at: [0.37, 2.1, 0.09], rot: [0, 0, 1.08], out: [0, 0.9, 0], live: sway },
        { geo: cyl(0.03, 1.5), mat: "gold", at: [0, 1.9, 0.09], rot: [0, 0, PI / 2], out: [0, 0.9, 0], spot: 3, live: sway },
        { geo: cyl(0.025, 0.16), mat: "gold", at: [0, 2.38, 0.09], out: [0, 0.9, 0], live: sway },
        { geo: torus(0.12, 0.025, PI * 1.4), mat: "gold", at: [0, 2.56, 0.09], rot: [0, 0, -0.4], out: [0, 0.9, 0], live: sway },
      ],
      dust: ["accent", "#E9E2D6"],
      bits: "confetti",
    };
  },
  dental: () => ({
    // A pearly molar in pink gum, a ring of clear mint water round it and a toothbrush beside it.
    parts: [
      { geo: lathe([[0, 0.58], [0.42, 0.58], [0.6, 0.76], [0.66, 1.0], [0.62, 1.2], [0.48, 1.3], [0, 1.28]]), mat: "pearl", color: "#FBFAF7", spot: 1 },
      ...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([a, b]): Part => ({ geo: sph(0.27, 1, 0.8, 1), mat: "pearl", color: "#FBFAF7", at: [a * 0.24, 1.26, b * 0.24], out: [a * 0.12, 0.5, b * 0.12] })),
      { geo: cyl(0.24, 0.78, 0.06), mat: "ceramic", color: "#ffffff", grad: [[0, "#E2C39E"], [1, "#F6F0E6"]], at: [-0.24, 0.26, 0], rot: [0, 0, -0.16], out: [-0.25, -0.35, 0], spot: 2 },
      { geo: cyl(0.24, 0.78, 0.06), mat: "ceramic", color: "#ffffff", grad: [[0, "#E2C39E"], [1, "#F6F0E6"]], at: [0.24, 0.26, 0], rot: [0, 0, 0.16], out: [0.25, -0.35, 0] },
      { geo: lathe([[0.34, 0.42], [0.55, 0.44], [0.68, 0.56], [0.62, 0.7], [0.5, 0.66], [0.4, 0.6]], true, 96), mat: "gloss", color: "#EC8597", out: [0, -0.15, 0] },
      { geo: torus(1.0, 0.05), mat: "tint", color: "#3CC7D6", at: [0, 0.95, 0], rot: [PI / 2 - 0.25, 0, 0], out: [0, 0.6, 0], spin: [0.5, 0, 0.4], spot: 3, live: { turn: [0, 0, 0.4] } },
      { geo: box(0.13, 1.75, 0.08, 0.05), mat: "gloss", color: "pop", at: [1.15, 0.9, 0.15], rot: [0, 0, 0.22], out: [0.6, 0.3, 0.2], paint: true },
      { geo: box(0.15, 0.3, 0.13, 0.04), mat: "fabric", color: "#E8F8FA", tex: ["weave", 2], at: [0.96, 1.62, 0.24], rot: [0, 0, 0.22], out: [0.6, 0.3, 0.2] },
    ],
    dust: ["#3CC7D6", "#FFFFFF"],
    bits: "drop",
    fx: [{ kind: "sparkle", at: [0, 1.0, 0], r: 1.0, h: 1.0 }],
  }),
  fitness: () => ({
    // A powder-coated competition kettlebell with a brushed steel handle, and a smaller one beside it.
    parts: [
      { geo: sph(0.85, 1, 0.9, 1), mat: "satin", color: "pop", tex: ["speckle", 2], at: [0, 0.78, 0], spot: 2, paint: true },
      { geo: torus(0.5, 0.12, PI), mat: "metal", at: [0, 1.4, 0], out: [0, 0.6, 0], spot: 1 },
      { geo: cyl(0.5, 0.12), mat: "rubber", color: "#1E1E20", at: [0, 0.06, 0], out: [0, -0.4, 0] },
      { geo: torus(0.62, 0.04), mat: "gloss", color: "accent", at: [0, 0.78, 0], rot: [PI / 2, 0, 0], out: [0, 0.2, 0], spin: [0.4, 0, 0], spot: 3 },
      { geo: merge(put(sph(0.85, 1, 0.9, 1), [0, 0.78, 0]), put(cyl(0.5, 0.12), [0, 0.06, 0])).scale(0.5, 0.5, 0.5), mat: "satin", color: "pop3", tex: ["speckle", 2], at: [1.2, 0, 0.45], rot: [0, -0.5, 0], out: [0.7, 0.2, 0.4] },
      { geo: torus(0.25, 0.06, PI), mat: "metal", at: [1.2, 0.7, 0.45], rot: [0, -0.5, 0], out: [0.7, 0.2, 0.4] },
    ],
    dust: ["pop", "#DDDDDD"],
    bits: "crumb",
  }),
  health: () => ({
    // A fresh leaf, swaying a little, with dew on it, between two smooth stones.
    parts: [
      { geo: leaf(1), mat: "gloss", color: "#5E8C61", tex: "veins", at: [0, 0.1, 0], rot: [0.15, 0, 0.1], spot: 1, paint: true, live: { sway: [0.05, 0, 0.05, 0] } },
      { geo: cyl(0.025, 0.5), mat: "gloss", color: "#4A7350", at: [0, -0.05, 0], spot: 3, live: { sway: [0.05, 0, 0.05, 0] } },
      { geo: sph(0.09), mat: "glass", many: [[0.15, 1.1, 0.14], [-0.22, 0.7, 0.14], [0.05, 1.5, 0.14]], out: [0, 0.6, 0.6], spot: 2, live: { sway: [0.05, 0, 0.05, 0] } },
      { geo: sph(0.5, 1, 0.42, 0.78), mat: "ceramic", color: "#8F9AA3", tex: "stone", at: [0.75, 0.16, 0.35], rot: [0, 0.4, 0], out: [0.6, -0.2, 0.3] },
      { geo: sph(0.32, 1, 0.45, 0.8), mat: "ceramic", color: "pop3", tex: "stone", at: [-0.7, 0.12, 0.42], rot: [0, -0.3, 0], out: [-0.6, -0.2, 0.3] },
    ],
    dust: ["#5E8C61", "#E8F0E4"],
    bits: "leaf",
  }),
  car: () => {
    // A road wheel turning slowly: a treaded tyre, a five-spoke alloy, the hub, a brake disc and caliper.
    const spokes = merge(...[0, 1, 2, 3, 4].map((i) => put(box(0.17, 0.5, 0.09, 0.04), [Math.sin((i / 5) * TAU) * 0.38, Math.cos((i / 5) * TAU) * 0.38, 0], [0, 0, -(i / 5) * TAU])));
    const roll: Live = { turn: [0, -0.7, 0] };
    return {
      parts: [
        { geo: lathe([[0.62, -0.26], [0.8, -0.31], [0.93, -0.28], [0.99, -0.18], [1.0, 0], [0.99, 0.18], [0.93, 0.28], [0.8, 0.31], [0.62, 0.26]], true, 128), mat: "rubber", color: "#1A1A1C", tex: ["tread", 1], at: [0, 1.15, 0], rot: [PI / 2, 0, 0], spot: 1, live: roll },
        { geo: cyl(0.63, 0.5, 0.63, true), mat: "metal", at: [0, 1.15, 0], rot: [PI / 2, 0, 0], out: [0, 0, 0.7], live: roll },
        { geo: torus(0.62, 0.04), mat: "metal", at: [0, 1.15, 0.24], out: [0, 0, 1.0], live: { turn: [0, 0, 0.7] } },
        { geo: cyl(0.16, 0.34), mat: "metal", color: "#B8B8BE", at: [0, 1.15, 0.12], rot: [PI / 2, 0, 0], out: [0, 0, 1.3], spot: 2, live: roll },
        { geo: put(cyl(0.08, 0.05), [0, 0.19, 0]), mat: "gloss", color: "pop", at: [0, 1.15, 0.12], rot: [PI / 2, 0, 0], out: [0, 0, 1.5], live: roll },
        { geo: spokes, mat: "metal", at: [0, 1.15, 0.2], out: [0, 0, 1.15], live: { turn: [0, 0, 0.7] } },
        { geo: cyl(0.5, 0.05), mat: "metal", color: "#8E8E94", tex: ["grooves", 1], at: [0, 1.15, -0.12], rot: [PI / 2, 0, 0], out: [0, 0, -0.7], live: roll },
        { geo: box(0.26, 0.46, 0.22, 0.06), mat: "gloss", color: "accent", at: [0.42, 1.5, -0.05], rot: [0, 0, -0.6], out: [0.2, 0.2, -1.1], spot: 3 },
      ],
      dust: ["accent", "#9A9A9A"],
      bits: "spark",
    };
  },
  property: () => ({
    // A glass tower: stone floor plates, tinted glazing with warm lit rooms behind it, bronze fins,
    // a garden on the roof and a canopy over the door.
    parts: [0, 1, 2, 3, 4].flatMap((i): Part[] => [
      { geo: box(1.6, 0.08, 1.1, 0.02), mat: "matte", color: "#DCD6CC", tex: "stone", at: [0, i * 0.42, 0], out: [0, i * 0.3, 0], ...(i === 4 ? { spot: 1 } : i === 0 ? { spot: 3 } : {}) },
      ...(i < 4
        ? [
            { geo: box(1.48, 0.34, 0.98, 0.01), mat: "tint" as Mat, color: "#5E93A8", at: [0, i * 0.42 + 0.21, 0] as V3, out: [0, i * 0.3 + 0.15, 0] as V3, ...(i === 1 ? { spot: 2 } : {}) },
            ...(i !== 1 ? [{ geo: box(1.2, 0.26, 0.7, 0.01), mat: "glow" as Mat, color: i % 2 ? "#F6C27F" : "#FBD9A6", at: [0, i * 0.42 + 0.21, 0] as V3, out: [0, i * 0.3 + 0.15, 0] as V3 }] : []),
          ]
        : []),
    ]).concat([
      { geo: box(0.035, 1.64, 0.06, 0.012), mat: "metal", color: "accent", many: [-0.6, -0.3, 0, 0.3, 0.6].map((x) => [x, 0.86, 0.53] as V3), aligned: true, out: [0, 0.2, 0.6] },
      { geo: sph(0.2, 1, 0.55, 1), mat: "matte", color: "#5B8A46", tex: ["leather", 2], many: [[-0.5, 1.74, -0.25], [-0.2, 1.76, 0.2], [0.45, 1.75, -0.1], [0.55, 1.73, 0.3]], out: [0, 1.5, 0] },
      { geo: box(0.7, 0.04, 0.34, 0.015), mat: "gloss", color: "pop", at: [0, 0.4, 0.66], out: [0, 0, 0.6], paint: true },
    ]),
    dust: ["accent", "#D9D4CB"],
    bits: "spark",
  }),
  ai: () => {
    // A glowing core in an iridescent glass shell, three coloured rings turning round it, each
    // carrying a bead.
    const orbit = (R: number) => merge(torus(R, 0.014), put(sph(0.055), [R, 0, 0]));
    return {
      parts: [
        { geo: sph(0.42), mat: "glow", color: "accent", at: [0, 1.1, 0], spot: 1, halo: 2.6, live: { pulse: 0.05 } },
        { geo: sph(0.85), mat: "prism", at: [0, 1.1, 0], out: [0, 0.2, 0], spot: 2 },
        { geo: orbit(1.2), mat: "gloss", color: "pop", at: [0, 1.1, 0], rot: [1.2, 0.2, 0], out: [0, 0.3, 0], spin: [0.8, 0.6, 0], live: { turn: [0, 0, 0.5] } },
        { geo: orbit(1.32), mat: "gloss", color: "pop2", at: [0, 1.1, 0], rot: [0.3, 1.1, 0.4], out: [0, -0.2, 0], spin: [-0.6, 0.4, 0.8], live: { turn: [0, 0, -0.35] } },
        { geo: orbit(1.44), mat: "gloss", color: "accent", at: [0, 1.1, 0], rot: [1.9, 0.6, 1.2], out: [0, 0.1, 0], spin: [0.4, -0.9, 0.3], spot: 3, live: { turn: [0, 0, 0.25] } },
      ],
      dust: ["accent", "pop"],
      bits: "spark",
      fx: [{ kind: "sparkle", at: [0, 1.1, 0], r: 1.6, h: 0.1 }],
    };
  },
  tech: () => ({
    // A phone in coloured aluminium, its app on the screen, a camera bump, and two cards floating by.
    parts: [
      { geo: box(1.1, 2.2, 0.06, 0.12), mat: "metal", color: "pop", at: [0, 1.2, -0.06], out: [0, 0, -0.9], spot: 3, paint: true },
      { geo: box(0.42, 0.42, 0.04, 0.1), mat: "metal", color: "deep", at: [-0.24, 1.98, -0.11], out: [0, 0, -1.2] },
      { geo: put(cyl(0.075, 0.03), [0, 0, 0], [PI / 2, 0, 0]), mat: "glass", many: [[-0.34, 2.08, -0.14], [-0.14, 2.08, -0.14], [-0.34, 1.88, -0.14]], aligned: true, out: [0, 0, -1.3] },
      { geo: box(0.8, 1.4, 0.04, 0.02), mat: "gloss", color: "accent", at: [0, 1.2, 0], out: [0, 0, -0.3], spot: 2 },
      { geo: box(1.02, 2.1, 0.02, 0.1), mat: "glow", color: "#ffffff", tex: "screen", at: [0, 1.2, 0.04], out: [0, 0, 0.35], spot: 1 },
      { geo: box(1.1, 2.2, 0.04, 0.12), mat: "glass", at: [0, 1.2, 0.08], out: [0, 0, 0.8] },
      { geo: box(0.72, 0.42, 0.03, 0.06), mat: "frost", color: "pop2", at: [0.95, 1.75, 0.35], rot: [0, -0.35, 0.05], out: [0.5, 0.3, 0.4], live: { bob: 0.04 } },
      { geo: box(0.6, 0.36, 0.03, 0.06), mat: "frost", color: "pop3", at: [-0.9, 0.8, 0.4], rot: [0, 0.35, -0.05], out: [-0.5, -0.2, 0.4], live: { bob: 0.04, phase: 2.2 } },
    ],
    dust: ["accent", "pop"],
    bits: "confetti",
  }),
  finance: () => ({
    // A stack of milled gold coins with a star on their faces, and a bank card leaning behind.
    parts: [0, 1, 2, 3, 4, 5, 6]
      .map((i): Part => ({ geo: cyl(0.7, 0.12), mat: "gold", tex: "coin", edge: ["milled", 1], at: [Math.sin(i * 1.7) * 0.04, 0.06 + i * 0.125, Math.cos(i * 2.3) * 0.04], out: [Math.cos(i * 0.9) * 0.9, i * 0.22, Math.sin(i * 0.9) * 0.9], spin: [0.9, 0, 0.4], ...(i === 6 ? { spot: 1 } : i === 3 ? { spot: 2 } : i === 0 ? { spot: 3 } : {}) }))
      .concat([{ geo: box(1.5, 0.95, 0.03, 0.07), mat: "satin", color: "pop", tex: "card", at: [0.25, 0.62, -0.62], rot: [-0.18, 0.35, 0.12], out: [0.4, 0.6, -0.5], spin: [0.3, 0.6, 0] }]),
    dust: ["#D4A64A", "pop"],
    bits: "coin",
    fx: [{ kind: "sparkle", at: [0, 0.6, 0], r: 1.1, h: 1.2 }],
  }),
  pets: () => ({
    // A glazed bowl of kibble, a tennis ball and a chew bone.
    parts: [
      { geo: lathe([[0, 0], [0.8, 0], [0.95, 0.1], [1.05, 0.42], [0.98, 0.44], [0.88, 0.16], [0, 0.14]]), mat: "ceramic", color: "accent", tex: ["speckle", 2], spot: 2 },
      { geo: sph(0.08, 1, 0.7, 1), mat: "matte", color: "#8A5A2B", tex: ["crust", 2], many: disc(26, 0.7, 0.2, 4), out: [0, 0.6, 0], spot: 1 },
      { geo: sph(0.36), mat: "fabric", color: "#C8E03A", tex: ["leather", 1], at: [1.2, 0.36, 0.5], out: [0.3, 1.2, 0.2], spin: [2, 0, 1], spot: 3 },
      { geo: torus(0.362, 0.018), mat: "matte", color: "#F5F5F0", at: [1.2, 0.36, 0.5], rot: [0.5, 0, 0.7], out: [0.3, 1.2, 0.2], spin: [2, 0, 1] },
      { geo: merge(put(cyl(0.07, 0.6), [0, 0, 0], [0, 0, PI / 2]), ...[[-0.3, 0.06], [-0.3, -0.06], [0.3, 0.06], [0.3, -0.06]].map(([x, z]) => put(sph(0.1), [x, 0, z]))), mat: "gloss", color: "pop2", at: [-1.15, 0.1, 0.45], rot: [0, 0.6, 0], out: [-0.5, 0.6, 0.3], spin: [0, 1.2, 0.6] },
    ],
    dust: ["accent", "#C8E03A"],
    bits: "crumb",
  }),
  education: () => ({
    // A hardback with the brand on its cover, a ribbon marker and a pencil resting on it.
    parts: [
      { geo: box(1.45, 0.07, 1.95, 0.02), mat: "fabric", color: "accent", tex: ["weave", 2], at: [0, 0.035, 0], spot: 3 },
      { geo: box(1.38, 0.32, 1.88, 0.03), mat: "paper", color: "#F6F1E4", tex: "pages", at: [0.02, 0.23, 0], out: [0, 0.35, 0], spot: 1 },
      { geo: box(1.45, 0.07, 1.95, 0.02), mat: "paper", color: "accent", tex: "cover", at: [0, 0.425, 0], out: [-0.3, 1.0, 0], spin: [0, 0, 0.55], spot: 2 },
      { geo: box(0.07, 0.5, 0.01, 0.004), mat: "fabric", color: "pop", at: [0.35, 0.2, 0.985], rot: [0.12, 0, 0], out: [0, 0.4, 0.4] },
      { geo: cyl(0.06, 1.4, 0.06, false, 6), mat: "gloss", color: "pop2", at: [0, 0.52, 0.1], rot: [0, 0.5, PI / 2], out: [0, 1.5, 0.3], spin: [0, 1, 0] },
      { geo: new THREE.ConeGeometry(0.06, 0.18, 6), mat: "matte", color: "#E8C9A0", tex: "wood", at: [-0.694, 0.52, 0.478], rot: [0, 0.5, PI / 2], out: [0, 1.5, 0.3], spin: [0, 1, 0] },
      { geo: cyl(0.06, 0.1), mat: "matte", color: "#EE8FA0", at: [0.659, 0.52, -0.259], rot: [0, 0.5, PI / 2], out: [0, 1.5, 0.3], spin: [0, 1, 0] },
    ],
    dust: ["accent", "pop"],
    bits: "confetti",
  }),
  music: () => ({
    // A record half out of its sleeve, turning slowly: grooves catching the light, a coloured label.
    parts: [
      { geo: box(2.5, 2.5, 0.05, 0.02), mat: "paper", color: "accent", tex: "sleeve", at: [-0.3, 1.25, -0.05], out: [-0.6, 0, -0.2], spot: 3 },
      { geo: cyl(1.15, 0.025), mat: "gloss", color: "#111114", tex: "grooves", at: [0.05, 1.25, 0.02], rot: [PI / 2, 0, 0], out: [1.1, 0.05, 0.4], spin: [0, 0.5, 0], spot: 1, live: { turn: [0, 0.9, 0] } },
      { geo: cyl(0.38, 0.03), mat: "matte", color: "pop", at: [0.05, 1.25, 0.03], rot: [PI / 2, 0, 0], out: [1.1, 0.05, 0.42], spin: [0, 0.5, 0], spot: 2, paint: true, live: { turn: [0, 0.9, 0] } },
      { geo: cyl(0.03, 0.035), mat: "metal", at: [0.05, 1.25, 0.04], rot: [PI / 2, 0, 0], out: [1.1, 0.05, 0.44] },
    ],
    dust: ["accent", "pop"],
    bits: "spark",
  }),
  photo: () => ({
    // A rangefinder camera: coloured leatherette, a silver top plate, dials, a coated glass lens.
    parts: [
      { geo: box(2.0, 1.2, 0.8, 0.12), mat: "matte", color: "pop", tex: ["leather", 2], at: [0, 0.6, 0], out: [0, 0, -0.5], spot: 2, paint: true },
      { geo: box(1.9, 0.22, 0.82, 0.08), mat: "metal", at: [0, 1.28, 0], out: [0, 0.5, -0.4], spot: 3 },
      { geo: cyl(0.18, 0.1), mat: "metal", tex: ["grooves", 1], at: [-0.55, 1.44, 0], out: [0, 0.9, -0.3] },
      { geo: cyl(0.09, 0.08), mat: "gloss", color: "pop2", at: [0.6, 1.43, 0.1], out: [0, 0.9, -0.2] },
      { geo: box(0.36, 0.22, 0.04, 0.03), mat: "glass", at: [0.6, 1.1, 0.42], out: [0, 0.3, 0.3] },
      { geo: cyl(0.48, 0.35), mat: "metal", color: "#2A2A2C", at: [0, 0.6, 0.55], rot: [PI / 2, 0, 0], out: [0, 0, 0.5] },
      { geo: cyl(0.44, 0.3), mat: "rubber", color: "#141416", tex: ["tread", 1], at: [0, 0.6, 0.85], rot: [PI / 2, 0, 0], out: [0, 0, 1.0] },
      { geo: sph(0.36, 1, 1, 0.35), mat: "prism", at: [0, 0.6, 1.02], out: [0, 0, 1.6], spot: 1 },
      { geo: torus(0.4, 0.03), mat: "gloss", color: "accent", at: [0, 0.6, 1.0], out: [0, 0, 1.3] },
    ],
    dust: ["accent", "#888888"],
    bits: "spark",
  }),
  construction: () => {
    // A brick wall laid in mortar, a steel I-beam across the top and a hard hat on the beam.
    const beam = slab([[-0.15, -0.15], [0.15, -0.15], [0.15, -0.12], [0.025, -0.12], [0.025, 0.12], [0.15, 0.12], [0.15, 0.15], [-0.15, 0.15], [-0.15, 0.12], [-0.025, 0.12], [-0.025, -0.12], [-0.15, -0.12]], 3.2, 0.01);
    const hat = merge(
      lathe([[0, 0], [0.4, 0], [0.43, 0.06], [0.41, 0.2], [0.33, 0.35], [0.18, 0.44], [0, 0.46]]),
      lathe([[0.36, 0], [0.6, -0.01], [0.62, 0.02], [0.4, 0.05]], false),
      put(box(0.08, 0.05, 0.8, 0.02), [0, 0.45, 0]),
    );
    return {
      parts: [0, 1, 2]
        .flatMap((row) =>
          [0, 1, 2].map((i): Part => ({ geo: box(0.9, 0.38, 0.45, 0.04), mat: "matte", color: ["#B5532E", "#A8482A", "#C0613A"][(i + row) % 3], tex: "brick", at: [(i - 1) * 0.93 + (row % 2 ? 0.46 : 0), 0.2 + row * 0.42, 0], out: [(i - 1) * 0.35, row * 0.45, (i - 1) * 0.2], spin: [0, (i - 1) * 0.4, 0], ...(row === 1 && i === 1 ? { spot: 2 } : row === 0 && i === 0 ? { spot: 3 } : {}) })),
        )
        .concat([
          { geo: box(3.0, 1.2, 0.36, 0.02), mat: "matte", color: "#BDB6AC", tex: "stone", at: [0.23, 0.62, 0], out: [0, 0.2, -0.6] },
          { geo: beam, mat: "satin", color: "pop", at: [0.2, 1.42, 0], rot: [0, PI / 2, 0], out: [0, 1.2, 0], spin: [0, 0.5, 0], spot: 1, paint: true },
          { geo: hat, mat: "gloss", color: "#F2C230", at: [1.0, 1.57, 0.05], rot: [0, 0.4, 0.08], out: [0.4, 1.9, 0.2], spin: [0.4, 1.2, 0] },
        ]),
      dust: ["#B5532E", "pop"],
      bits: "crumb",
    };
  },
  flowers: () => {
    // Three open blooms in the site's colours on long stems with leaves, in a tinted glass vase,
    // swaying a little from the vase's mouth.
    const sway: Live = { sway: [0.03, 0, 1.15, 0] };
    const petals = ["pop", "pale", "pop2"];
    return {
      parts: [
        { geo: lathe([[0, 0], [0.42, 0], [0.52, 0.4], [0.38, 0.9], [0.25, 1.1], [0.29, 1.2], [0, 1.2]]), mat: "tint", color: "pop3", out: [0, -0.3, 0], spot: 3 },
        ...[-1, 0, 1].map((x, i): Part => ({ geo: cyl(0.025, 1.5), mat: "gloss", color: "#4F7A3A", at: [x * 0.22, 1.55 + (i === 1 ? 0.12 : 0), 0], rot: [0, 0, -x * 0.32], out: [x * 0.5, 0.4, 0], live: { ...sway, phase: i }, ...(i === 1 ? { spot: 2 } : {}) })),
        { geo: put(leaf(0.22, 0.03), [0, 0, 0], [0, 0, -0.9]), mat: "gloss", color: "#4F7A3A", tex: "veins", at: [0.05, 1.45, 0], out: [0.5, 0.3, 0.2], live: sway },
        { geo: put(leaf(0.2, 0.03), [0, 0, 0], [0, PI, -0.9]), mat: "gloss", color: "#5E8C4A", tex: "veins", at: [-0.08, 1.7, 0], out: [-0.5, 0.4, 0.2], live: { ...sway, phase: 1 } },
        ...[-1, 0, 1].map((x, i): Part => ({ geo: sph(0.15), mat: "gloss", color: "#F2D16B", tex: ["speckle", 1], many: [[x * 0.72, 2.3 + (i === 1 ? 0.2 : 0), 0.04]], out: [x * 0.5, 0.8 + i * 0.1, 0], live: { ...sway, phase: i } })),
        ...[-1, 0, 1].map((x, i): Part => ({ geo: sph(0.27, 1, 0.32, 0.6), mat: "gloss", color: petals[i], many: ring(7, 0.3, 2.3 + (i === 1 ? 0.2 : 0), 0, i + 2).map(([a, y, b]) => [a + x * 0.72, y, b] as V3), out: [x * 0.5, 0.8 + i * 0.1, 0], live: { ...sway, phase: i }, ...(i === 1 ? { spot: 1 } : {}) })),
      ],
      dust: ["pop", "pale"],
      bits: "petal",
    };
  },
  any: () => ({
    // An iridescent glass knot turning slowly over a marble plinth, for work with no single object.
    parts: [
      { geo: cyl(0.7, 0.36), mat: "ceramic", color: "#E7E2DA", tex: "marble", at: [0, 0.18, 0], out: [0, -0.4, 0], spot: 3 },
      { geo: new THREE.TorusKnotGeometry(0.6, 0.18, 256, 48), mat: "prism", at: [0, 1.45, 0], out: [0, 0.3, 0], spin: [0.6, 1, 0], spot: 1, live: { turn: [0, 0.25, 0] } },
      { geo: sph(0.3), mat: "pearl", color: "accent", at: [0, 1.45, 0], out: [0, -0.2, 0.4], spot: 2, live: { bob: 0.04 } },
      { geo: torus(1.15, 0.02), mat: "gloss", color: "pop", at: [0, 1.45, 0], rot: [1.3, 0, 0], out: [0, 0.2, 0], spin: [0.8, 0.6, 0], live: { turn: [0, 0, 0.3] } },
    ],
    dust: ["accent", "pop"],
    bits: "spark",
    fx: [{ kind: "sparkle", at: [0, 1.4, 0], r: 1.3, h: 0.6 }],
  }),
};
