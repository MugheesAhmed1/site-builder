// AI-sculpted 3D mascots (layouts "stage" and "orbit"): the AI designs an original character for
// the business and writes it as a part tree of simple shapes (sizes, positions, materials, what
// each part is), the img2threejs way (https://github.com/img2threejs/img2threejs, Apache-2.0).
// engine/runtime/sculpt.ts builds it in three.js with its own idle, wave and cheer, so it plays on
// the stage like any animated model, costs nothing to make and needs no 3D file. This file holds
// the spec, its checks and the words that ask for it; no three.js, no network.

export type SculptShape = "sphere" | "box" | "capsule" | "cylinder" | "cone" | "torus" | "lathe";

export interface SculptMaterial {
  id: string;
  color: string;
  roughness: number;
  metalness: number;
  /** A glow, for lamps, eyes, screens. */
  emissive?: string;
  /** Glass and similar, 0.2 to 1. */
  opacity?: number;
}

export interface SculptPart {
  id: string;
  /** The part it hangs from (it moves with it). */
  parent?: string;
  shape: SculptShape;
  /** Width, height and depth, in model units (the whole model is about 2 tall). */
  size: [number, number, number];
  /** Centre, relative to the parent's centre. */
  position: [number, number, number];
  /** Degrees, x then y then z. */
  rotation?: [number, number, number];
  material: string;
  /** Also place a copy mirrored across the model's middle (arms, legs, eyes, wheels). */
  mirror?: boolean;
  /** Under a mirrored part, keep it on this side only (a prop held in one hand). */
  only?: boolean;
  /** Box corners and capsule ends, 0 (sharp) to 0.5 (fully round). */
  round?: number;
  /** Cylinders: top width as a share of the bottom width. */
  taper?: number;
  /** Torus: how much of the ring is drawn, in degrees (180 with a half turn about z is a smile). */
  arc?: number;
  /** Lathe: the outline turned around the vertical axis, as [radius, height] pairs from 0 to 1. */
  profile?: [number, number][];
  /** What it is, for the idle animation: heads nod, wings flap, tails swish. */
  role?: "head" | "body" | "arm" | "leg" | "wing" | "tail" | "eye" | "wheel" | "detail" | "base";
}

export interface SculptSpec {
  subject: string;
  kind: "object" | "character" | "hybrid";
  materials: SculptMaterial[];
  parts: SculptPart[];
  /** The idle animation the model is exported with. */
  idle: "bob" | "sway" | "spin" | "flap" | "none";
  /** What vision is unsure of, kept for the review pass. */
  notes?: string;
}

export const SHAPES: SculptShape[] = ["sphere", "box", "capsule", "cylinder", "cone", "torus", "lathe"];
const ROLES = ["head", "body", "arm", "leg", "wing", "tail", "eye", "wheel", "detail", "base"] as const;
export const MAX_PARTS = 64;

const HEX = /^#[0-9a-f]{6}$/i;
const num = (v: unknown, d: number, lo: number, hi: number) => (typeof v === "number" && isFinite(v) ? Math.min(hi, Math.max(lo, v)) : d);
const vec = (v: unknown, d: [number, number, number], lo: number, hi: number): [number, number, number] =>
  Array.isArray(v) && v.length >= 3 ? [num(v[0], d[0], lo, hi), num(v[1], d[1], lo, hi), num(v[2], d[2], lo, hi)] : d;
const id = (v: unknown, i: number, pre: string) => String(v ?? "").toLowerCase().replace(/[^a-z0-9_-]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40) || `${pre}-${i + 1}`;
const hex = (v: unknown, d: string) => {
  const s = String(v ?? "").trim();
  if (HEX.test(s)) return s.toLowerCase();
  const short = /^#([0-9a-f])([0-9a-f])([0-9a-f])$/i.exec(s);
  return short ? `#${short[1]}${short[1]}${short[2]}${short[2]}${short[3]}${short[3]}`.toLowerCase() : d;
};

/**
 * A spec from anything vision answers, made safe to build: known shapes, sizes in range, colours
 * as #rrggbb, parents that exist (no loops), at most 64 parts, and a model about 2 units tall
 * standing on y = 0. Null when nothing usable is left.
 */
export function normalizeSpec(raw: unknown): SculptSpec | null {
  const r = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const mats: SculptMaterial[] = (Array.isArray(r.materials) ? r.materials : []).slice(0, 24).map((m, i) => {
    const o = (m && typeof m === "object" ? m : {}) as Record<string, unknown>;
    const em = hex(o.emissive, "");
    return {
      id: id(o.id, i, "mat"),
      color: hex(o.color, "#b8b8c0"),
      roughness: num(o.roughness, 0.55, 0.03, 1),
      metalness: num(o.metalness, 0, 0, 1),
      ...(em && em !== "#000000" ? { emissive: em } : {}),
      ...(typeof o.opacity === "number" && o.opacity < 0.98 ? { opacity: num(o.opacity, 1, 0.2, 1) } : {}),
    };
  });
  if (!mats.length) mats.push({ id: "mat-1", color: "#b8b8c0", roughness: 0.55, metalness: 0 });
  const matIds = new Set(mats.map((m) => m.id));
  const seen = new Set<string>();
  const parts: SculptPart[] = [];
  for (const [i, p] of (Array.isArray(r.parts) ? r.parts : []).slice(0, MAX_PARTS).entries()) {
    const o = (p && typeof p === "object" ? p : {}) as Record<string, unknown>;
    const shape = SHAPES.includes(o.shape as SculptShape) ? (o.shape as SculptShape) : "sphere";
    let pid = id(o.id, i, "part");
    while (seen.has(pid)) pid += "-b";
    seen.add(pid);
    const size = vec(o.size, [0.3, 0.3, 0.3], 0.01, 4);
    const part: SculptPart = {
      id: pid,
      shape,
      size,
      position: vec(o.position, [0, 1, 0], -4, 4),
      rotation: vec(o.rotation, [0, 0, 0], -360, 360),
      material: matIds.has(id(o.material, 0, "mat")) ? id(o.material, 0, "mat") : mats[0].id,
    };
    if (typeof o.parent === "string" && o.parent) part.parent = id(o.parent, 0, "part");
    if (o.mirror === true) part.mirror = true;
    if (o.only === true) part.only = true;
    if (typeof o.round === "number") part.round = num(o.round, 0.1, 0, 0.5);
    if (typeof o.taper === "number") part.taper = num(o.taper, 1, 0, 3);
    if (shape === "torus" && typeof o.arc === "number" && o.arc < 359) part.arc = num(o.arc, 360, 20, 360);
    if (shape === "lathe") {
      const prof = (Array.isArray(o.profile) ? o.profile : [])
        .filter((q): q is [number, number] => Array.isArray(q) && q.length >= 2)
        .map(([a, b]) => [num(a, 0.3, 0, 1), num(b, 0, 0, 1)] as [number, number])
        .slice(0, 32);
      part.profile = prof.length >= 3 ? prof.sort((a, b) => a[1] - b[1]) : [[0, 0], [0.5, 0.1], [0.45, 0.9], [0, 1]];
    }
    if (ROLES.includes(o.role as (typeof ROLES)[number])) part.role = o.role as SculptPart["role"];
    parts.push(part);
  }
  if (!parts.length) return null;
  // Parents must exist and must not loop back.
  const byId = new Map(parts.map((p) => [p.id, p]));
  for (const p of parts) {
    if (!p.parent) continue;
    if (!byId.has(p.parent) || p.parent === p.id) {
      delete p.parent;
      continue;
    }
    const chain = new Set([p.id]);
    let q: SculptPart | undefined = byId.get(p.parent);
    while (q) {
      if (chain.has(q.id)) {
        delete p.parent;
        break;
      }
      chain.add(q.id);
      q = q.parent ? byId.get(q.parent) : undefined;
    }
  }
  tidy(parts);
  const kind = r.kind === "character" || r.kind === "hybrid" ? r.kind : "object";
  const idle = ["bob", "sway", "spin", "flap", "none"].includes(r.idle as string) ? (r.idle as SculptSpec["idle"]) : kind === "object" ? "spin" : "bob";
  return { subject: String(r.subject ?? "model").slice(0, 80), kind, materials: mats, parts, idle, ...(typeof r.notes === "string" ? { notes: r.notes.slice(0, 400) } : {}) };
}


/**
 * Fixes the slips a quick model makes, so the mascot holds together and its gestures read: parts
 * left without a parent below the ground hang from the body; a mirrored limb whose twin was also
 * written out stops mirroring; arms lean out from the body, not into it; arms that float beside
 * the body move in to touch it.
 */
function tidy(parts: SculptPart[]) {
  const body = parts.find((p) => p.role === "body" && !p.parent) ?? parts.find((p) => !p.parent);
  if (!body) return;
  for (const p of parts) if (p !== body && !p.parent && p.role !== "base" && (p.position[1] < 0.05 || p.position[1] + p.size[1] / 2 < 0.15)) p.parent = body.id;
  const near = (a: number, b: number) => Math.abs(a - b) < 0.12;
  for (const p of parts) {
    if (!p.mirror) continue;
    const twin = parts.find((q) => q !== p && !q.mirror && q.parent === p.parent && (q.role ?? "detail") === (p.role ?? "detail") && near(q.position[0], -p.position[0]) && near(q.position[1], p.position[1]) && Math.abs(p.position[0]) > 0.05);
    if (twin) delete p.mirror;
  }
  for (const p of parts) {
    if (p.role !== "arm" || p.parent !== body.id) continue;
    const side = Math.sign(p.position[0]) || 1;
    const r = (p.rotation ??= [0, 0, 0]);
    if (Math.abs(r[2]) < 60) r[2] = side * Math.abs(r[2]);
    const edge = body.size[0] / 2;
    const gap = Math.abs(p.position[0]) - p.size[0] / 2 - edge;
    if (gap > 0.02) p.position[0] = side * (edge + p.size[0] * 0.25);
  }
}

const SPEC_SHAPE = `{"subject":"<what it is, a few words>","kind":"character","idle":"bob|sway|flap",
"materials":[{"id":"<short id>","color":"#rrggbb","roughness":0.5,"metalness":0,"emissive":"#rrggbb (optional, for things that glow)","opacity":1}],
"parts":[{"id":"<short id>","parent":"<id of the part it is attached to, or omit>","shape":"sphere|box|capsule|cylinder|cone|torus|lathe","size":[w,h,d],"position":[x,y,z],"rotation":[rx,ry,rz],"material":"<material id>","mirror":false,"only":false,"round":0.1,"taper":1,"arc":360,"profile":[[r,h]],"role":"head|body|arm|leg|wing|tail|eye|wheel|detail|base"}]}`;

/** A finished mascot (a little baker), shown to the AI as an example of structure and finish. */
const EXAMPLE = `{"subject":"little baker bun","kind":"character","materials":[{"id":"dough","color":"#f3c98b","roughness":0.75,"metalness":0},{"id":"crust","color":"#c9853f","roughness":0.7,"metalness":0},{"id":"white","color":"#fbf7f0","roughness":0.8,"metalness":0},{"id":"accent","color":"#e2553b","roughness":0.6,"metalness":0},{"id":"dark","color":"#2a1d18","roughness":0.4,"metalness":0},{"id":"steel","color":"#d9dde3","roughness":0.2,"metalness":0.9},{"id":"blush","color":"#f08f7a","roughness":0.8,"metalness":0}],"parts":[{"id":"body","shape":"capsule","size":[0.82,0.8,0.7],"position":[0,0.62,0],"material":"white","role":"body"},{"id":"apron","shape":"box","size":[0.6,0.5,0.08],"position":[0,-0.05,0.33],"material":"accent","parent":"body","round":0.3,"role":"detail"},{"id":"pocket","shape":"box","size":[0.24,0.12,0.04],"position":[0,-0.08,0.04],"material":"white","parent":"apron","round":0.4,"role":"detail"},{"id":"head","shape":"sphere","size":[1,0.86,0.9],"position":[0,0.74,0],"material":"dough","parent":"body","role":"head"},{"id":"crust","shape":"sphere","size":[1.02,0.5,0.92],"position":[0,0.2,-0.02],"material":"crust","parent":"head","role":"detail"},{"id":"hat-band","shape":"cylinder","size":[0.62,0.16,0.62],"position":[0,0.42,0],"material":"white","parent":"head","role":"detail"},{"id":"hat-puff","shape":"sphere","size":[0.78,0.46,0.72],"position":[0,0.26,0],"material":"white","parent":"hat-band","role":"detail"},{"id":"hat-puff2","shape":"sphere","size":[0.42,0.34,0.42],"position":[0.18,0.12,0.04],"material":"white","parent":"hat-puff","mirror":true,"role":"detail"},{"id":"eye","shape":"sphere","size":[0.13,0.17,0.08],"position":[0.17,-0.02,0.42],"material":"dark","parent":"head","mirror":true,"role":"eye"},{"id":"shine","shape":"sphere","size":[0.05,0.05,0.03],"position":[0.025,0.04,0.035],"material":"white","parent":"eye","role":"detail"},{"id":"cheek","shape":"sphere","size":[0.14,0.08,0.04],"position":[0.3,-0.14,0.38],"material":"blush","parent":"head","mirror":true,"role":"detail"},{"id":"smile","shape":"torus","size":[0.16,0.16,0.03],"position":[0,-0.16,0.44],"rotation":[0,0,180],"material":"dark","parent":"head","arc":180,"role":"detail"},{"id":"arm","shape":"capsule","size":[0.18,0.5,0.18],"position":[0.48,0,0.02],"rotation":[0,0,16],"material":"white","parent":"body","mirror":true,"role":"arm"},{"id":"hand","shape":"sphere","size":[0.2,0.2,0.2],"position":[0,-0.28,0],"material":"dough","parent":"arm","role":"detail"},{"id":"whisk-handle","shape":"cylinder","size":[0.06,0.3,0.06],"position":[0.02,-0.4,0.08],"rotation":[20,0,0],"material":"accent","parent":"arm","only":true,"role":"detail"},{"id":"whisk-head","shape":"lathe","size":[0.2,0.3,0.2],"position":[0,-0.28,0],"material":"steel","parent":"whisk-handle","profile":[[0,0],[0.7,0.3],[0.9,0.7],[0.15,1]],"role":"detail"},{"id":"leg","shape":"capsule","size":[0.22,0.36,0.22],"position":[0.18,-0.5,0],"material":"dark","parent":"body","mirror":true,"role":"leg"},{"id":"shoe","shape":"capsule","size":[0.24,0.16,0.34],"position":[0,-0.17,0.05],"material":"dark","parent":"leg","role":"detail"}],"idle":"bob"}`;

/** The instructions for designing a mascot for a business (img2threejs spec stage, from words). */
export const MASCOT_SYSTEM = `You are a character designer at a motion design studio. You design one original 3D mascot for a business's website, built only from simple shapes, that stands on the homepage, waves hello, walks beside the words as the visitor scrolls and cheers at the call to action.
Design:
1. Original and charming, never a copy of a known character, brand or logo. Stylised toy proportions: a big head (about 40 to 45% of the height), a small rounded body, short limbs. It must read instantly as belonging to this trade: give it one prop or costume piece from the work (a chef's hat and whisk for a bakery, a tooth-shaped body and toothbrush for a dentist, a hard hat and wrench for a builder, headphones for a studio, a stethoscope for a clinic, a book and graduation cap for a school, a camera for a photographer). Animals and friendly robots are welcome when they fit.
2. Use the brand colours given: the accent for the most visible piece (costume, body or prop), soft neutrals for the rest, and a darker tone for eyes and details. Eyes are two dark spheres with a tiny white sphere highlight each; add cheeks and a smile for warmth: a smile is a thin torus with "arc": 180 and "rotation": [0, 0, 180], so it curves down.
Build:
3. Every visible part is one primitive: sphere, box (round 0 to 0.5 for soft corners), capsule (round ends; size is width, total height, depth), cylinder (taper < 1 narrows the top), cone, torus (size w and h are the ring, d is the tube thickness; "arc" draws only part of the ring, in degrees, starting at +x and turning toward +y), or lathe (an outline turned around the vertical axis: profile points [radius 0 to 1, height 0 to 1], scaled by size). Sizes are full widths, not radii.
4. Coordinates: y is up, x is to the viewer's right, z points at the viewer. The mascot stands on y = 0 and is about 2 units tall, facing the viewer. Positions are each part's centre RELATIVE TO ITS PARENT's centre (or to the origin with no parent). Rotations are degrees.
5. Structure, so it can move: one "body" part (role body) with no parent; the head (role head) hangs from the body; arms (role arm) and legs (role leg) hang from the body; hands, props and sleeves hang from an arm; hats, ears, eyes and mouth hang from the head. Put each symmetric pair once on the +x side with "mirror": true (one arm at +x, one leg at +x, one eye at +x); the twin is made at -x. An arm hangs down beside the body, slightly out, roughly as long as the body is tall. A prop held in one hand hangs from the +x arm with "only": true, so the other hand stays empty. Wings (role wing) and tails (role tail) flap and swish.
6. Materials: few, reused, exact #rrggbb. Skin, fabric and plastic are rough (0.5 to 0.85), polished metal has metalness 0.8 to 1 and low roughness, glass has opacity 0.3 to 0.5, screens and lamps glow (emissive).
7. 22 to 44 parts: enough to feel designed and finished (hands, feet, a costume piece, the prop, eye highlights, cheeks, a smile), no tiny noise. Parts should touch or overlap so nothing floats.
Never output text, letters or logos.
Return JSON only, exactly like: ${SPEC_SHAPE}
Here is a finished example for a bakery, to show the structure and the level of finish only. For any other trade, design something completely different.
${EXAMPLE}`;

/** The words sent with the instructions: the business and its colours. */
export function mascotPrompt(o: { line: string; business: string; name: string; colors: { accent: string; bg: string; ink: string }; dark: boolean; turn?: number }): string {
  const twists = ["", "Make it an animal.", "Make it a friendly robot.", "Make it a little person.", "Make it a living object from the trade."];
  return [
    `Business: ${o.name}, ${o.business}. The owner wrote: "${o.line}".`,
    `Brand colours: accent ${o.colors.accent}; the page is ${o.dark ? "dark" : "light"} (${o.colors.bg}) with text ${o.colors.ink}. Keep the mascot readable against the page.`,
    twists[Math.abs(o.turn ?? 0) % twists.length],
  ]
    .filter(Boolean)
    .join("\n");
}

/** A friendly robot: a sample for tests and the preview without the AI. */
export const SAMPLE_SPEC: SculptSpec = {
  subject: "friendly robot",
  kind: "character",
  idle: "bob",
  materials: [
    { id: "shell", color: "#f2f2f5", roughness: 0.35, metalness: 0.05 },
    { id: "dark", color: "#1d1f2a", roughness: 0.4, metalness: 0.2 },
    { id: "glow", color: "#5ad1ff", roughness: 0.3, metalness: 0, emissive: "#2aa8ff" },
    { id: "accent", color: "#ff7a45", roughness: 0.45, metalness: 0.1 },
  ],
  parts: [
    { id: "body", shape: "capsule", size: [0.9, 1.0, 0.75], position: [0, 0.75, 0], material: "shell", round: 0.45, role: "body" },
    { id: "head", parent: "body", shape: "box", size: [0.95, 0.7, 0.75], position: [0, 0.82, 0], material: "shell", round: 0.3, role: "head" },
    { id: "visor", parent: "head", shape: "box", size: [0.75, 0.38, 0.1], position: [0, 0, 0.35], material: "dark", round: 0.2, role: "detail" },
    { id: "eye", parent: "visor", shape: "sphere", size: [0.14, 0.14, 0.06], position: [0.17, 0.02, 0.05], material: "glow", mirror: true, role: "eye" },
    { id: "antenna", parent: "head", shape: "cylinder", size: [0.04, 0.3, 0.04], position: [0, 0.48, 0], material: "dark", role: "detail" },
    { id: "bulb", parent: "antenna", shape: "sphere", size: [0.12, 0.12, 0.12], position: [0, 0.18, 0], material: "accent", role: "detail" },
    { id: "arm", parent: "body", shape: "capsule", size: [0.2, 0.6, 0.2], position: [0.58, 0.05, 0], rotation: [0, 0, 12], material: "shell", mirror: true, role: "arm" },
    { id: "leg", parent: "body", shape: "capsule", size: [0.24, 0.45, 0.24], position: [0.22, -0.6, 0], material: "dark", mirror: true, role: "leg" },
    { id: "badge", parent: "body", shape: "cylinder", size: [0.22, 0.05, 0.22], position: [0, 0.12, 0.37], rotation: [90, 0, 0], material: "accent", role: "detail" },
  ],
};
