// The subject both 3D views show: the opening's studio film (runtime/studio.ts) and the 3D
// explorer section (runtime/explore.ts). It is either one of our own built subjects (forms.ts, by
// film id) or the person's own 3D model (a .glb file), and either way it comes as parts that can
// come apart (an exploded view) and back, with up to three anchors for the explorer's pins and a
// colourway that recolours its painted parts.
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import { clone as cloneRig } from "three/examples/jsm/utils/SkeletonUtils.js";
import { FORMS, TAU, clamp, type Bit, type Fx, type Live, type Part, type V3 } from "./forms";
import { popsOf, texturer } from "./textures";

export const css = (el: Element, name: string, fall: string) => getComputedStyle(el).getPropertyValue(name).trim() || fall;

/** The site's colours, read from the page, and the pops chosen to sit with them. */
export interface Palette {
  bg: THREE.Color;
  accent: string;
  ink: string;
  dark: boolean;
  /** Three colours that sit with the site (textures.ts popsOf), a pastel and a dark of the first. */
  pop: [string, string, string];
  pale: string;
  deep: string;
  /** The rim light's colour: the accent when it is a real colour, else the first pop. */
  rim: string;
  /** The brand's name and display face, for printed labels. */
  name: string;
  font: string;
}

// Hue, saturation and lightness as the eye sees them on the page (sRGB, not linear light).
const hsl = (c: string) => new THREE.Color(c).getHSL({ h: 0, s: 0, l: 0 }, THREE.SRGBColorSpace);
const ofHsl = (h: number, s: number, l: number) => "#" + new THREE.Color().setHSL(h, s, l, THREE.SRGBColorSpace).getHexString();

export function palette(): Palette {
  const root = document.documentElement;
  const bg = new THREE.Color(css(root, "--bg", "#101010"));
  const accent = css(root, "--accent", "#ffffff");
  const pop = popsOf("#" + bg.getHexString(), accent);
  const p = hsl(pop[0]);
  const a = hsl(accent);
  const name = (document.title.split(/\s[|·—–-]\s|[|·—–]/)[0] || "").trim().slice(0, 24) || "Studio";
  return {
    bg,
    accent,
    ink: css(root, "--ink", "#ffffff"),
    dark: bg.getHSL({ h: 0, s: 0, l: 0 }).l < 0.5,
    pop,
    pale: ofHsl(p.h, 0.55, 0.85),
    deep: ofHsl(p.h, 0.4, 0.2),
    rim: a.s > 0.25 && a.l > 0.15 && a.l < 0.9 ? accent : pop[0],
    name,
    font: css(root, "--f-display", "Georgia").split(",")[0].trim() || "Georgia",
  };
}

/** A colour in a form: hex, or one of the site's own. */
export function tone(pal: Palette, c = "#ffffff"): string {
  switch (c) {
    case "accent":
      return pal.accent;
    case "ink":
      return pal.ink;
    case "pop":
      return pal.pop[0];
    case "pop2":
      return pal.pop[1];
    case "pop3":
      return pal.pop[2];
    case "pale":
      return pal.pale;
    case "deep":
      return pal.deep;
    default:
      return c;
  }
}

/** One part of the subject, as it moves between whole (0) and apart (1). */
export interface Piece {
  obj: THREE.Object3D;
  home: THREE.Vector3;
  rot: THREE.Euler;
  /** Its own size (a model's parts can be scaled in the file). */
  scl: THREE.Vector3;
  out: V3;
  spin: V3;
  live?: Live;
  /** How far it is lifted (the part under the pointer, or the picked one), and where it is going. */
  lift: number;
  liftT: number;
}

export interface Subject {
  /** Turn this; the subject inside is scaled to about two units tall and stood on the floor. */
  root: THREE.Group;
  pieces: Piece[];
  /** Whole size, after scaling. */
  size: THREE.Vector3;
  /** Lowest point before scaling, and the scale: the floor sits at y 0. */
  minY: number;
  fit: number;
  /** The explorer's pins, in order: a point that moves with its part. */
  anchors: { obj: THREE.Object3D; local: THREE.Vector3 }[];
  /** For the person's own model: what its pinned parts are called in the file ("" when the file
   * gives them no real name), so the editor can name the explorer's parts after them. */
  names?: string[];
  /** Particles' colours, and their shape. */
  dust: [string, string];
  bits: Bit;
  /** Whether it can come apart at all (a single-piece model cannot). */
  splits: boolean;
  /** Puts every part at its place between whole (0) and apart (1). */
  apart(a: number): void;
  /** Its own small motions (a record turning, a flame flickering), its effects (steam, sparkles)
   * and the lifted part, at t seconds. Call after apart(), every frame it is drawn. */
  life(t: number, dt: number): void;
  /** Glows and effects that move with it but are not part of its size or its hits: add to the scene. */
  fx: THREE.Group;
  /** Lifts the part an object belongs to (under the pointer, or picked); null settles them all. */
  hover(obj: THREE.Object3D | null): void;
  /** The part an object belongs to (a hit from a ray), or -1. */
  pieceOf(obj: THREE.Object3D): number;
  /** Recolours the painted parts (null puts the site's own colours back). */
  paint(color: string | null): void;
  /** Whether a colourway means anything for this subject. */
  paints: boolean;
  /** Runs the model's own animation, when it has one (a walk, an idle). */
  tick(dt: number): void;
  /** It moves by itself (a model's animation, or its own small life), so it is drawn every frame. */
  animated: boolean;
  /** A warm light that belongs to the subject (a candle's flame), if any. */
  light?: THREE.PointLight;
}

/** A renderer on its own canvas, set up for product shots. Null when the browser has no WebGL. */
export function makeRenderer(pal: Palette, phone: boolean): THREE.WebGLRenderer | null {
  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
  } catch {
    return null;
  }
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, phone ? 1.5 : 1.75));
  // Neutral keeps the subject's own colours (ACES washes saturated food out).
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = pal.dark ? 1.05 : 0.95;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  // Soft real shadows from the key light, onto the floor and the subject itself.
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.domElement.setAttribute("aria-hidden", "true");
  return renderer;
}

/** The room the reflections come from: a photo studio in the site's colours, with a big warm
 * softbox for the key, a tall strip in the accent behind on the right, a strip in the second pop
 * behind on the left, a white overhead and a fill card. Glossy, metal and glass parts mirror it,
 * so they carry the site's colours in their highlights. */
function studioRoom(pal: Palette): THREE.Scene {
  const s = new THREE.Scene();
  // Walls a little lighter than the page (metal and gloss mirror them: a black room makes gold brown).
  const wall = pal.bg.clone().lerp(new THREE.Color("#9a9a9a"), pal.dark ? 0.4 : 0.25);
  const room = new THREE.Mesh(new THREE.BoxGeometry(18, 12, 18), new THREE.MeshBasicMaterial({ color: wall, side: THREE.BackSide }));
  room.position.y = 4;
  s.add(room);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(18, 18), new THREE.MeshBasicMaterial({ color: pal.bg.clone().lerp(new THREE.Color("#808080"), pal.dark ? 0.3 : 0.15) }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -0.4;
  s.add(floor);
  const panel = (color: string, k: number, at: V3, w: number, h: number) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(k), side: THREE.DoubleSide }));
    m.position.set(...at);
    m.lookAt(0, 1, 0);
    s.add(m);
  };
  panel("#fff2df", 9, [-4.5, 6, 4.5], 6, 4);
  panel(pal.rim, 6, [5.5, 3, -3.5], 1.6, 7);
  panel(pal.pop[1], 4, [-6, 2.5, -2.5], 1.6, 6);
  panel("#ffffff", 2.6, [0, 8, 0], 8, 8);
  panel("#ffffff", 2.6, [4.5, 1.8, 5.5], 4, 2.6);
  panel("#ffffff", 1.6, [-5, 1.2, 1], 2, 3);
  // A wide soft light behind, a little above the subject: rims every edge and lights the faces
  // that look up at it (a coin's top, a cake's glaze), as a product photographer would.
  panel("#ffffff", 2.6, [0, 6, -6], 10, 3);
  return s;
}

/** The studio: an environment for reflections, a seamless backdrop in the site's colour (lit from
 * behind the subject, so glass refracts it too), a warm key that casts soft shadows (and follows
 * the pointer, via aim), a rim in the accent, a low kicker in the second pop and a soft fill. */
export function makeStage(renderer: THREE.WebGLRenderer, pal: Palette, phone = false) {
  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  const room = studioRoom(pal);
  scene.environment = pmrem.fromScene(room, 0.04).texture;
  room.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.isMesh) {
      m.geometry.dispose();
      (m.material as THREE.Material).dispose();
    }
  });
  pmrem.dispose();
  scene.environmentIntensity = 0.9;
  const paper = document.createElement("canvas");
  paper.width = paper.height = 512;
  const back = new THREE.CanvasTexture(paper);
  back.colorSpace = THREE.SRGBColorSpace;
  scene.background = back;
  /** Paints the backdrop with its light ox (a share of the width) off centre. */
  const paint = (ox: number, oy = 0) => {
    const g = paper.getContext("2d")!;
    const lit = pal.bg.clone().lerp(new THREE.Color("#ffffff"), pal.dark ? 0.14 : 0.32);
    const low = pal.bg.clone().multiplyScalar(pal.dark ? 0.6 : 0.82);
    const grad = g.createRadialGradient(256 + ox * 512, 230 + oy * 512, 10, 256 + ox * 512, 230 + oy * 512, 420);
    grad.addColorStop(0, "#" + lit.getHexString());
    grad.addColorStop(0.55, "#" + pal.bg.getHexString());
    grad.addColorStop(1, "#" + low.getHexString());
    g.fillStyle = grad;
    g.fillRect(0, 0, 512, 512);
    back.needsUpdate = true;
  };
  paint(0);
  const key = new THREE.DirectionalLight("#fff3e2", 2.1);
  key.position.set(-3, 5, 4);
  key.castShadow = true;
  const sh = key.shadow;
  sh.mapSize.set(phone ? 512 : 1024, phone ? 512 : 1024);
  Object.assign(sh.camera, { left: -3.4, right: 3.4, top: 3.4, bottom: -3.4, near: 0.5, far: 20 });
  sh.camera.updateProjectionMatrix();
  sh.radius = 6;
  sh.bias = -0.0005;
  sh.normalBias = 0.025;
  const rim = new THREE.DirectionalLight(pal.rim, 2.1);
  rim.position.set(3, 2.5, -4);
  const kick = new THREE.DirectionalLight(pal.pop[1], 0.45);
  kick.position.set(-4, 0.6, 2);
  const fill = new THREE.HemisphereLight("#ffffff", "#" + pal.bg.getHexString(), 0.45);
  // The floor only shows the shadow: the backdrop stays the page's own colour.
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), new THREE.ShadowMaterial({ opacity: pal.dark ? 0.42 : 0.2, depthWrite: false }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = 0.001;
  floor.receiveShadow = true;
  scene.add(key, rim, kick, fill, floor);
  /** Moves the key light with the pointer (x, y from -0.5 to 0.5), so highlights and the shadow
   * travel over and round the subject. */
  const aim = (x: number, y: number) => key.position.set(-3 + x * 6, 5 - y * 2.4, 4);
  return { scene, paint, back, key, rim, fill, floor, aim };
}

/** A soft round shadow where the subject stands (the contact shade under the real shadow). */
export function makeShadow(width: number): THREE.Mesh {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const g = c.getContext("2d")!;
  const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grad.addColorStop(0, "rgba(0,0,0,.42)");
  grad.addColorStop(0.5, "rgba(0,0,0,.16)");
  grad.addColorStop(1, "rgba(0,0,0,0)");
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, toneMapped: false }));
  m.rotation.x = -Math.PI / 2;
  m.position.y = 0.002;
  m.scale.set(width, width, 1);
  return m;
}

/** The bits' shapes. */
export function bitGeometry(b: Bit): THREE.BufferGeometry {
  switch (b) {
    case "bean":
      return new THREE.SphereGeometry(0.055, 12, 8).scale(1, 0.62, 0.76);
    case "petal":
      return new THREE.SphereGeometry(0.075, 12, 8).scale(1, 0.15, 0.6);
    case "leaf":
      return new THREE.SphereGeometry(0.07, 12, 8).scale(1, 0.12, 0.42);
    case "drop":
      return new THREE.SphereGeometry(0.045, 12, 10).scale(1, 1.35, 1);
    case "cube":
      return new THREE.BoxGeometry(0.07, 0.07, 0.07);
    case "coin":
      return new THREE.CylinderGeometry(0.07, 0.07, 0.014, 20);
    case "crumb":
      return new THREE.DodecahedronGeometry(0.04);
    case "confetti":
      return new THREE.BoxGeometry(0.1, 0.006, 0.045);
    case "seed":
      return new THREE.SphereGeometry(0.028, 10, 8).scale(1, 0.5, 2);
    default:
      return new THREE.OctahedronGeometry(0.045);
  }
}

/** Materials, shared by kind, colour and pattern. Colours can be the site's own (tone). */
function materials(pal: Palette) {
  const texOf = texturer({ bg: "#" + pal.bg.getHexString(), accent: pal.accent, ink: pal.ink, pop: pal.pop, name: pal.name, font: pal.font });
  // Surface detail for parts with no pattern of their own, drawn once: a fine grain (cloth,
  // paper, stone: a little bump and an uneven sheen) and brushed streaks for metal.
  const maps = new Map<string, THREE.CanvasTexture>();
  /** Random values at `res` per side, smoothed up to n (tiling: drawn three by three, the middle kept). */
  const layer = (res: number, n: number, streak: boolean) => {
    const small = document.createElement("canvas");
    small.width = small.height = res;
    const sg = small.getContext("2d")!;
    const img = sg.createImageData(res, res);
    let row = 0;
    for (let i = 0; i < res * res; i++) {
      if (i % res === 0) row = Math.random();
      const v = Math.round((streak ? row * 0.85 + Math.random() * 0.15 : Math.random()) * 255);
      img.data.set([v, v, v, 255], i * 4);
    }
    sg.putImageData(img, 0, 0);
    const big = document.createElement("canvas");
    big.width = big.height = n;
    const bg = big.getContext("2d")!;
    bg.imageSmoothingEnabled = true;
    bg.imageSmoothingQuality = "high";
    for (let y = -1; y <= 1; y++) for (let x = -1; x <= 1; x++) bg.drawImage(small, x * n, y * n, n, n);
    return big;
  };
  const surface = (kind: "grain" | "brushed", mean: number, spread: number, repeat: number) => {
    const key = kind + mean + spread + repeat;
    if (maps.has(key)) return maps.get(key)!;
    const n = 256;
    const c = document.createElement("canvas");
    c.width = c.height = n;
    const g = c.getContext("2d")!;
    g.fillStyle = `rgb(${mean},${mean},${mean})`;
    g.fillRect(0, 0, n, n);
    const layers: [number, number][] = kind === "brushed" ? [[256, 1]] : [[24, 0.55], [96, 0.45]];
    for (const [res, w] of layers) {
      g.globalAlpha = (w * spread) / 128;
      g.globalCompositeOperation = "overlay";
      g.drawImage(layer(res, n, kind === "brushed"), 0, 0);
    }
    g.globalAlpha = 1;
    g.globalCompositeOperation = "source-over";
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(repeat, repeat);
    t.anisotropy = 4;
    maps.set(key, t);
    return t;
  };
  /** How hard a pattern's relief shows, by kind of material. */
  const BUMP: Partial<Record<Part["mat"], number>> = { matte: 2.2, paper: 1.2, ceramic: 0.5, gloss: 0.7, metal: 0.6, gold: 0.9, fabric: 1.6, rubber: 1.8, satin: 0.5, liquid: 0.3, pearl: 0.3 };
  const made = new Map<string, THREE.Material>();
  return (p: Pick<Part, "mat" | "color" | "tex" | "grad">, own = false): THREE.Material => {
    const col = tone(pal, p.color);
    const [kind, rep] = p.tex ? (Array.isArray(p.tex) ? p.tex : [p.tex, 1]) : [null, 1];
    const t = kind ? texOf(kind, col, rep) : null;
    // A print carries its own colours, and colour running up a part comes from its vertices.
    const base = t?.print || p.grad ? "#ffffff" : col;
    const k = `${p.mat}|${col}|${kind ?? ""}|${rep}`;
    // A painted part gets a material of its own, so a colourway recolours only it.
    const shared = !own && !p.grad;
    if (shared && made.has(k)) return made.get(k)!;
    let mat: THREE.Material;
    switch (p.mat) {
      case "glass":
        mat = new THREE.MeshPhysicalMaterial({ color: "#ffffff", transmission: 1, roughness: 0.04, thickness: 0.5, ior: 1.5, specularIntensity: 1, envMapIntensity: 1.3 });
        break;
      case "prism":
        // Glass with a thin film on it: the colours of a soap bubble at its edges.
        mat = new THREE.MeshPhysicalMaterial({ color: "#ffffff", transmission: 1, roughness: 0.05, thickness: 0.6, ior: 1.5, specularIntensity: 1, envMapIntensity: 1.4, iridescence: 0.6, iridescenceIOR: 1.4, iridescenceThicknessRange: [200, 480] });
        break;
      case "tint":
        mat = new THREE.MeshPhysicalMaterial({ color: "#ffffff", transmission: 1, roughness: 0.06, thickness: 0.8, ior: 1.5, attenuationColor: new THREE.Color(col), attenuationDistance: 0.6, envMapIntensity: 1.3 });
        break;
      case "frost":
        mat = new THREE.MeshPhysicalMaterial({ color: new THREE.Color(col).lerp(new THREE.Color("#ffffff"), 0.55), transmission: 1, roughness: 0.4, thickness: 0.4, ior: 1.45, attenuationColor: new THREE.Color(col), attenuationDistance: 0.4, envMapIntensity: 1.2 });
        break;
      case "liquid":
        // Solid, so the glass around it (which only sees solid things through itself) shows it.
        // A printed top (crema, foam, a citrus face) is soft, not a mirror, so its picture shows.
        mat = t?.print
          ? new THREE.MeshPhysicalMaterial({ color: base, roughness: 0.5, clearcoat: 0.25, clearcoatRoughness: 0.4 })
          : new THREE.MeshPhysicalMaterial({ color: base, roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.05 });
        break;
      case "ceramic":
        mat = new THREE.MeshPhysicalMaterial({ color: base, roughness: 0.32, clearcoat: 0.85, clearcoatRoughness: 0.15, ...(t ? {} : { bumpMap: surface("grain", 128, 50, 3), bumpScale: 0.6 }) });
        break;
      case "pearl":
        mat = new THREE.MeshPhysicalMaterial({ color: base, roughness: 0.22, clearcoat: 1, clearcoatRoughness: 0.08, iridescence: 0.55, iridescenceIOR: 1.45, iridescenceThicknessRange: [120, 380], sheen: 0.4, sheenColor: new THREE.Color("#ffffff") });
        break;
      case "metal":
        mat = new THREE.MeshStandardMaterial({ color: base === "#ffffff" && !t ? "#d8d8dc" : base, metalness: 1, roughness: 1, roughnessMap: surface("brushed", 62, 70, 2), envMapIntensity: 1.4 });
        break;
      case "gold":
        mat = new THREE.MeshStandardMaterial({ color: "#E2B65A", metalness: 1, roughness: 0.42, envMapIntensity: 1.8 });
        break;
      case "gloss":
        mat = new THREE.MeshPhysicalMaterial({ color: base, roughness: 0.28, clearcoat: 1, clearcoatRoughness: 0.12 });
        break;
      case "satin":
        // Powder coat or car paint: a little metal under a soft clear coat.
        mat = new THREE.MeshPhysicalMaterial({ color: base, metalness: 0.25, roughness: 0.38, clearcoat: 0.7, clearcoatRoughness: 0.25 });
        break;
      case "fabric":
        mat = new THREE.MeshPhysicalMaterial({ color: base, roughness: 0.9, sheen: 1, sheenRoughness: 0.45, sheenColor: new THREE.Color(col).lerp(new THREE.Color("#ffffff"), 0.5), roughnessMap: surface("grain", 232, 40, 2) });
        break;
      case "rubber":
        mat = new THREE.MeshStandardMaterial({ color: base, roughness: 0.88 });
        break;
      case "glow":
        mat = new THREE.MeshBasicMaterial({ color: base, toneMapped: false });
        break;
      case "paper":
        mat = new THREE.MeshStandardMaterial({ color: base, roughness: 1, roughnessMap: surface("grain", 232, 40, 2), ...(t ? {} : { bumpMap: surface("grain", 128, 128, 3), bumpScale: 2 }) });
        break;
      default:
        mat = new THREE.MeshStandardMaterial({ color: base, roughness: 1, roughnessMap: surface("grain", 182, 70, 2), ...(t ? {} : { bumpMap: surface("grain", 128, 128, 2), bumpScale: 2.5 }) });
    }
    if (t && mat instanceof THREE.MeshStandardMaterial) {
      mat.map = t.map;
      if (t.bump) {
        mat.bumpMap = t.bump;
        mat.bumpScale = BUMP[p.mat] ?? 1;
      }
    } else if (t && mat instanceof THREE.MeshBasicMaterial) mat.map = t.map;
    if (p.grad) mat.vertexColors = true;
    if (shared) made.set(k, mat);
    return mat;
  };
}

/** Colour running up a part's height, as vertex colours: [where 0 to 1, colour] stops. */
function gradient(geo: THREE.BufferGeometry, stops: [number, string][], pal: Palette) {
  geo.computeBoundingBox();
  const b = geo.boundingBox!;
  const h = b.max.y - b.min.y || 1;
  const pos = geo.attributes.position;
  const out = new Float32Array(pos.count * 3);
  const cs = stops.map(([t, c]) => [t, new THREE.Color(tone(pal, c))] as const);
  const c = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const t = (pos.getY(i) - b.min.y) / h;
    let j = 0;
    while (j < cs.length - 2 && t > cs[j + 1][0]) j++;
    const [t0, c0] = cs[j];
    const [t1, c1] = cs[Math.min(j + 1, cs.length - 1)];
    c.copy(c0).lerp(c1, clamp((t - t0) / (t1 - t0 || 1)));
    out.set([c.r, c.g, c.b], i * 3);
  }
  geo.setAttribute("color", new THREE.BufferAttribute(out, 3));
}

/** Soft round sprites, drawn once: a glow, a puff of steam and a four-point sparkle. */
const sprites = (() => {
  let made: Record<"glow" | "puff" | "star", THREE.CanvasTexture> | null = null;
  return () => {
    if (made) return made;
    const draw = (f: (g: CanvasRenderingContext2D, n: number) => void) => {
      const c = document.createElement("canvas");
      c.width = c.height = 128;
      f(c.getContext("2d")!, 128);
      const t = new THREE.CanvasTexture(c);
      t.colorSpace = THREE.SRGBColorSpace;
      return t;
    };
    const radial = (g: CanvasRenderingContext2D, n: number, stops: [number, string][]) => {
      const r = g.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2);
      for (const [o, c] of stops) r.addColorStop(o, c);
      g.fillStyle = r;
      g.fillRect(0, 0, n, n);
    };
    made = {
      glow: draw((g, n) => radial(g, n, [[0, "rgba(255,255,255,1)"], [0.25, "rgba(255,255,255,.45)"], [1, "rgba(255,255,255,0)"]])),
      puff: draw((g, n) => radial(g, n, [[0, "rgba(255,255,255,.9)"], [0.5, "rgba(255,255,255,.35)"], [1, "rgba(255,255,255,0)"]])),
      star: draw((g, n) => {
        radial(g, n, [[0, "rgba(255,255,255,1)"], [0.12, "rgba(255,255,255,.6)"], [0.3, "rgba(255,255,255,0)"]]);
        g.fillStyle = "rgba(255,255,255,.9)";
        for (const [w, h] of [[n, 3], [3, n]]) {
          const grd = w > h ? g.createLinearGradient(0, 0, n, 0) : g.createLinearGradient(0, 0, 0, n);
          grd.addColorStop(0, "rgba(255,255,255,0)");
          grd.addColorStop(0.5, "rgba(255,255,255,1)");
          grd.addColorStop(1, "rgba(255,255,255,0)");
          g.fillStyle = grd;
          g.fillRect((n - w) / 2, (n - h) / 2, w, h);
        }
      }),
    };
    return made;
  };
})();

/** An effect round the subject (forms.ts fx): sprites that move on their own clock. */
function effect(f: Fx, group: THREE.Group): (t: number, k: number) => void {
  const tex = sprites();
  const r = f.r ?? 0.5;
  const h = f.h ?? 1;
  const [x0, y0, z0] = f.at;
  const n = f.kind === "steam" ? 8 : f.kind === "embers" ? 18 : 14;
  const add = f.kind === "steam" ? THREE.NormalBlending : THREE.AdditiveBlending;
  const color = f.kind === "embers" ? "#FF8A3C" : "#ffffff";
  const list = Array.from({ length: n }, (_, i) => {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: f.kind === "sparkle" ? tex.star : f.kind === "steam" ? tex.puff : tex.glow, color, transparent: true, opacity: 0, depthWrite: false, blending: add, toneMapped: false }));
    s.renderOrder = 2;
    group.add(s);
    // Where each one lives: an angle and a reach round the middle, and its own clock.
    return { s, a: i * 2.399, d: Math.sqrt((i + 0.5) / n), p: (i * 0.618) % 1 };
  });
  return (t, k) => {
    for (const { s, a, d, p } of list) {
      const m = s.material as THREE.SpriteMaterial;
      if (f.kind === "steam") {
        const u = (t * 0.2 + p) % 1;
        s.position.set(x0 + Math.sin(u * 3 + a) * r * 0.35 + Math.cos(a) * r * d * 0.5, y0 + u * h, z0 + Math.cos(u * 2 + a) * r * 0.25);
        s.scale.setScalar(r * (0.6 + u * 1.6));
        m.opacity = Math.sin(u * Math.PI) ** 1.5 * 0.16 * k;
      } else if (f.kind === "embers") {
        const u = (t * 0.32 + p) % 1;
        s.position.set(x0 + Math.cos(a) * r * d + Math.sin(t * 1.3 + a) * 0.06, y0 + u * h, z0 + Math.sin(a) * r * d * 0.6);
        s.scale.setScalar(0.07 * (1 - u * 0.6));
        m.opacity = (1 - u) * (0.6 + Math.sin(t * 11 + a) * 0.4) * k;
      } else {
        const tw = Math.max(0, Math.sin(t * 1.6 + a * 3)) ** 8;
        s.position.set(x0 + Math.cos(a) * r * d, y0 + (Math.sin(a * 1.7) * 0.5) * h + Math.sin(t * 0.5 + a) * 0.03, z0 + Math.sin(a) * r * d);
        s.scale.setScalar(0.22 * tw + 0.001);
        m.opacity = tw * 0.9 * k;
      }
    }
  };
}

/** Scales a group to about two units tall, stands it on the floor and centres it. */
function settle(subject: THREE.Group) {
  subject.updateMatrixWorld(true);
  const bounds = new THREE.Box3().setFromObject(subject);
  const size = bounds.getSize(new THREE.Vector3());
  const fit = 2.1 / Math.max(size.y, size.x * 0.8, size.z * 0.8, 1e-3);
  subject.scale.setScalar(fit);
  subject.position.set(-((bounds.min.x + bounds.max.x) / 2) * fit, -bounds.min.y * fit, -((bounds.min.z + bounds.max.z) / 2) * fit);
  return { fit, minY: bounds.min.y, size: size.multiplyScalar(fit) };
}

/** Where a numbered pin sits on a part: on the outside of the part (not its middle, where
 * nested parts such as a drink in its glass would share one spot), round the side the explorer
 * first looks from, each number a little further round, so the pins never sit on top of each other.
 * In the part's own space, so the pin follows it when it comes apart. Call with the subject still
 * unscaled at the origin. */
function pinOn(obj: THREE.Object3D, n: number): THREE.Vector3 {
  obj.updateWorldMatrix(true, false);
  const box = new THREE.Box3().setFromObject(obj);
  const mid = box.getCenter(new THREE.Vector3());
  const half = box.getSize(new THREE.Vector3()).multiplyScalar(0.5);
  const a = -0.6 + (n - 2) * 0.7;
  const at = new THREE.Vector3(mid.x + Math.sin(a) * half.x * 0.92, mid.y + (2 - n) * half.y * 0.18, mid.z + Math.cos(a) * half.z * 0.92);
  return obj.worldToLocal(at);
}

/** What dresses a subject without being part of it: glows round some parts and effects round it. */
interface Decor {
  halos?: { piece: number; size: number; color: string }[];
  fx?: Fx[];
}

function finish(root: THREE.Group, subject: THREE.Group, pieces: Piece[], extra: Partial<Subject> & Pick<Subject, "anchors" | "dust" | "paint" | "paints" | "splits">, decor: Decor = {}): Subject {
  const { fit, minY, size } = settle(subject);
  // Effects live in their own group that follows the subject, outside it: they take no part in
  // its size, its framing or the pointer's hits.
  const fx = new THREE.Group();
  fx.matrixAutoUpdate = false;
  const tex = decor.halos?.length ? sprites() : null;
  const halos = (decor.halos ?? []).map(({ piece, size: w, color }) => {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex!.glow, color, transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
    sp.renderOrder = 3;
    fx.add(sp);
    const obj = pieces[piece].obj as THREE.Mesh;
    obj.geometry?.computeBoundingBox();
    const mid = obj.geometry?.boundingBox?.getCenter(new THREE.Vector3()) ?? new THREE.Vector3();
    return { sp, obj, mid, w };
  });
  const effects = (decor.fx ?? []).map((f) => effect(f, fx));
  // A lifted part rises by a share of the whole height, in the subject's own units.
  const liftBy = 0.05 * (2.1 / fit);
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  const pivot = new THREE.Vector3();
  let now = 0;
  let spread = 0;
  const built: Subject = {
    root,
    pieces,
    size,
    minY,
    fit,
    fx,
    bits: "spark",
    apart(a: number) {
      spread = a;
      for (const { obj, home, rot, scl, out, spin } of pieces) {
        obj.position.set(home.x + out[0] * a, home.y + out[1] * a, home.z + out[2] * a);
        obj.rotation.set(rot.x + spin[0] * a, rot.y + spin[1] * a, rot.z + spin[2] * a);
        obj.scale.copy(scl);
      }
    },
    life(t: number, dt: number) {
      now = t;
      let flick = 0;
      pieces.forEach((pc, i) => {
        const o = pc.obj;
        const L = pc.live;
        const ph = L?.phase ?? i * 0.9;
        if (L) {
          if (L.turn) {
            if (L.turn[0]) o.rotateX(L.turn[0] * t);
            if (L.turn[1]) o.rotateY(L.turn[1] * t);
            if (L.turn[2]) o.rotateZ(L.turn[2] * t);
          }
          if (L.bob) o.position.y += Math.sin(t * 1.4 + ph) * L.bob;
          if (L.pulse) o.scale.multiplyScalar(1 + Math.sin(t * 2.4 + ph) * L.pulse);
          if (L.flicker) {
            flick = Math.sin(t * 13 + ph) * 0.5 + Math.sin(t * 23.7) * 0.3 + Math.sin(t * 7.1 + 1) * 0.2;
            o.scale.x *= 1 - flick * 0.07;
            o.scale.z *= 1 - flick * 0.07;
            o.scale.y *= 1 + flick * 0.12;
          }
          if (L.sway) {
            const [amp, px, py, pz] = L.sway;
            q.setFromEuler(e.set(Math.sin(t * 0.8 + ph + 1) * amp * 0.4, 0, Math.sin(t * 1.1 + ph) * amp));
            pivot.set(px, py, pz);
            o.position.sub(pivot).applyQuaternion(q).add(pivot);
            o.quaternion.premultiply(q);
          }
        }
        pc.lift += (pc.liftT - pc.lift) * (1 - Math.exp(-9 * dt));
        if (pc.lift > 1e-3) {
          o.position.y += pc.lift * liftBy;
          o.scale.multiplyScalar(1 + pc.lift * 0.04);
        }
      });
      if (built.light) built.light.intensity = 3 * (1 + flick * 0.18);
      root.updateMatrixWorld(true);
      fx.matrix.copy(subject.matrixWorld);
      fx.matrixWorldNeedsUpdate = true;
      for (const h of halos) {
        h.obj.updateMatrix();
        h.sp.position.copy(h.mid).applyMatrix4(h.obj.matrix);
        h.sp.scale.setScalar(h.w * (1 + flick * 0.06) * h.obj.scale.y);
      }
      const k = 1 - Math.min(1, spread * 1.6);
      for (const run of effects) run(now, k);
    },
    hover(obj: THREE.Object3D | null) {
      const i = obj ? built.pieceOf(obj) : -1;
      pieces.forEach((p, j) => (p.liftT = j === i ? 1 : 0));
    },
    pieceOf(obj: THREE.Object3D) {
      for (let o: THREE.Object3D | null = obj; o; o = o.parent) {
        const i = pieces.findIndex((p) => p.obj === o);
        if (i >= 0) return i;
      }
      return -1;
    },
    tick() {},
    animated: halos.length > 0 || effects.length > 0 || pieces.some((p) => p.live),
    ...extra,
  };
  return built;
}

/** Glass and lights let light through: they cast no solid shadow. */
const CLEAR = new Set<Part["mat"]>(["glass", "tint", "prism", "frost", "glow"]);

/** One of our own subjects, by film id (forms.ts). */
export function buildForm(id: string, pal: Palette): Subject {
  const form = (FORMS[id] ?? FORMS.any)();
  const matOf = materials(pal);
  const root = new THREE.Group();
  const subject = new THREE.Group();
  root.add(subject);
  const painted: { mat: THREE.MeshStandardMaterial; color: THREE.Color }[] = [];
  const anchors: { obj: THREE.Object3D; local: THREE.Vector3; n: number }[] = [];
  const halos: NonNullable<Decor["halos"]> = [];
  const pieces = form.parts.map((p, i): Piece => {
    const paint = p.paint || p.color === "accent";
    if (p.grad) gradient(p.geo, p.grad, pal);
    const mat = matOf(p, paint);
    if (paint && mat instanceof THREE.MeshStandardMaterial) painted.push({ mat, color: mat.color.clone() });
    // A cylinder's side (its first group) can wear its own pattern: a coin's milled edge.
    const mats = p.edge && p.geo.groups.length >= 3 ? [matOf({ ...p, tex: p.edge }), mat, mat] : mat;
    let obj: THREE.Mesh;
    if (p.many) {
      const im = new THREE.InstancedMesh(p.geo, mats, p.many.length);
      const m = new THREE.Matrix4();
      p.many.forEach((at, j) => im.setMatrixAt(j, (p.aligned ? m.identity() : m.makeRotationY(j * 1.3)).setPosition(...at)));
      im.computeBoundingSphere();
      obj = im;
    } else {
      obj = new THREE.Mesh(p.geo, mats);
      obj.position.set(...(p.at ?? [0, 0, 0]));
    }
    obj.rotation.set(...(p.rot ?? [0, 0, 0]));
    obj.castShadow = obj.receiveShadow = !CLEAR.has(p.mat);
    obj.userData.part = i;
    subject.add(obj);
    if (p.spot) anchors.push({ obj, local: new THREE.Vector3(), n: p.spot });
    if (p.halo) halos.push({ piece: i, size: p.halo, color: tone(pal, p.color) });
    return { obj, home: obj.position.clone(), rot: obj.rotation.clone(), scl: obj.scale.clone(), out: p.out ?? [0, 0, 0], spin: p.spin ?? [0, 0, 0], live: p.live, lift: 0, liftT: 0 };
  });
  // Forms that name fewer than three spots get the rest on their biggest parts.
  if (anchors.length < 3) {
    const sized = pieces
      .filter((x) => !anchors.some((a) => a.obj === x.obj))
      .map((x) => ({ x, v: new THREE.Box3().setFromObject(x.obj).getSize(new THREE.Vector3()) }))
      .sort((a, b) => b.v.x * b.v.y * b.v.z - a.v.x * a.v.y * a.v.z);
    for (const { x } of sized) {
      if (anchors.length >= 3) break;
      anchors.push({ obj: x.obj, local: new THREE.Vector3(), n: anchors.length + 1 });
    }
  }
  anchors.sort((a, b) => a.n - b.n);
  subject.updateMatrixWorld(true);
  for (const a of anchors) a.local.copy(pinOn(a.obj, a.n));
  const built = finish(
    root,
    subject,
    pieces,
    {
      anchors,
      dust: form.dust.map((c) => tone(pal, c)) as [string, string],
      bits: form.bits ?? "spark",
      splits: true,
      paints: painted.length > 0,
      paint(color) {
        for (const { mat, color: own } of painted) mat.color.copy(color ? new THREE.Color(color) : own);
      },
    },
    { halos, fx: form.fx },
  );
  if (id === "candle") {
    built.light = new THREE.PointLight("#FFB35C", 3, 4, 2);
    built.light.position.set(0, 1.3 * built.fit, 0);
    root.add(built.light);
  }
  return built;
}

/** A part's name as the 3D app saved it, made readable ("Lantern_Pole.001" -> "Lantern pole"), or
 * "" for the names apps give by themselves ("Mesh_12", "Cube.003", "node0"). */
function partName(obj: THREE.Object3D): string {
  for (let o: THREE.Object3D | null = obj, i = 0; o && i < 2; o = o.parent, i++) {
    const n = (o.name || "")
      .replace(/([a-z])([A-Z])/g, "$1 $2")
      .replace(/[_\-.:]+/g, " ")
      .replace(/\b\d+\b/g, "")
      .replace(/\s+/g, " ")
      .trim();
    if (n.length >= 3 && n.length <= 28 && /[a-z]{3}/i.test(n) && !/^(mesh|object|obj|node|group|geometry|geom|primitive|prim|cube|sphere|cylinder|plane|cone|torus|poly ?surface|default|untitled|scene|root|model|gltf|material|mat|shape|body)( ?(mesh|node|primitive|group|shape|obj))?$/i.test(n))
      return n.charAt(0).toUpperCase() + n.slice(1).toLowerCase();
  }
  return "";
}

/** Part names without the words they all start with ("Lantern pole body", "Lantern pole chain"
 * -> "Body", "Chain"). */
function shortNames(names: string[]): string[] {
  const words = names.map((n) => n.split(" "));
  if (names.length < 2 || !names.every(Boolean)) return names;
  let k = 0;
  while (words.every((w) => w.length > k + 1 && w[k].toLowerCase() === words[0][k].toLowerCase())) k++;
  return k ? words.map((w) => w.slice(k).join(" ").replace(/^./, (c) => c.toUpperCase())) : names;
}

const loaded = new Map<string, Promise<THREE.Group & { animations?: THREE.AnimationClip[] }>>();

/** The person's own 3D model (.glb or .gltf with everything inside). Its meshes become the parts
 * that come apart, each moving out from the middle; a rigged model stays whole and plays its own
 * first animation instead. */
export async function buildModel(url: string, pal: Palette): Promise<Subject> {
  if (!loaded.has(url)) {
    const loader = new GLTFLoader();
    loader.setMeshoptDecoder(MeshoptDecoder);
    loaded.set(
      url,
      loader.loadAsync(url).then((g) => {
        const s = g.scene as THREE.Group & { animations?: THREE.AnimationClip[] };
        s.animations = g.animations;
        return s;
      }),
    );
  }
  const source = await loaded.get(url)!;
  const model = cloneRig(source) as THREE.Group;
  const root = new THREE.Group();
  const subject = new THREE.Group();
  root.add(subject);
  subject.add(model);
  model.updateMatrixWorld(true);
  let rigged = false;
  model.traverse((o) => {
    if ((o as THREE.SkinnedMesh).isSkinnedMesh) rigged = true;
    if ((o as THREE.Mesh).isMesh) o.castShadow = o.receiveShadow = true;
    const m = (o as THREE.Mesh).material as THREE.MeshStandardMaterial | THREE.MeshStandardMaterial[] | undefined;
    for (const x of Array.isArray(m) ? m : m ? [m] : []) if ("envMapIntensity" in x) x.envMapIntensity = 1;
  });
  // The parts: its meshes, or its top-level groups when it has very many meshes.
  const meshes: THREE.Object3D[] = [];
  model.traverse((o) => (o as THREE.Mesh).isMesh && meshes.push(o));
  let parts: THREE.Object3D[] = meshes;
  if (meshes.length > 40) {
    let level: THREE.Object3D = model;
    while (level.children.length === 1 && level.children[0].children.length) level = level.children[0];
    parts = level.children.length >= 2 && level.children.length <= 40 ? [...level.children] : [];
  }
  if (rigged || parts.length < 2) parts = [];
  // Flatten the parts under the subject so each moves in one space; world positions stay.
  for (const p of parts) subject.attach(p);
  const whole = new THREE.Box3().setFromObject(subject);
  const mid = whole.getCenter(new THREE.Vector3());
  const radius = whole.getSize(new THREE.Vector3()).length() / 2 || 1;
  const pieces: Piece[] = parts.map((obj, i) => {
    const c = new THREE.Box3().setFromObject(obj).getCenter(new THREE.Vector3());
    const dir = c.clone().sub(mid);
    const far = dir.length() / radius;
    if (dir.lengthSq() < 1e-8) dir.set(Math.cos(i * 2.4), 0.6, Math.sin(i * 2.4));
    dir.normalize().multiplyScalar(radius * (0.28 + far * 0.55));
    return { obj, home: obj.position.clone(), rot: obj.rotation.clone(), scl: obj.scale.clone(), out: [dir.x, dir.y, dir.z], spin: [0, (i % 3) * 0.2 - 0.2, 0], lift: 0, liftT: 0 };
  });
  // The pins sit on the three biggest parts, or round the whole model when it is one piece.
  const anchors = parts.length
    ? parts
        .map((obj) => ({ obj, box: new THREE.Box3().setFromObject(obj) }))
        .sort((a, b) => {
          const va = a.box.getSize(new THREE.Vector3());
          const vb = b.box.getSize(new THREE.Vector3());
          return vb.x * vb.y * vb.z - va.x * va.y * va.z;
        })
        .slice(0, 3)
        .map(({ obj }, i) => ({ obj, local: pinOn(obj, i + 1), name: partName(obj) }))
    : [
        new THREE.Vector3(mid.x, whole.max.y - (whole.max.y - whole.min.y) * 0.12, mid.z),
        new THREE.Vector3(mid.x, mid.y, whole.max.z),
        new THREE.Vector3(whole.max.x, whole.min.y + (whole.max.y - whole.min.y) * 0.3, mid.z),
      ].map((w, i) => ({ obj: subject as THREE.Object3D, local: w, name: ["Up top", "The front", "The side"][i] }));
  const built = finish(root, subject, pieces, {
    anchors,
    names: shortNames(anchors.map((a) => a.name)),
    dust: [pal.rim, pal.pop[1]],
    splits: pieces.length >= 2,
    paints: false,
    paint() {},
  });
  const clips = source.animations ?? [];
  if (clips.length) {
    const mixer = new THREE.AnimationMixer(model);
    mixer.clipAction(clips[0]).play();
    built.tick = (dt) => mixer.update(dt);
    built.animated = true;
  }
  return built;
}

/** The person's own model for an element: its address, waiting for the builder's preview to hand
 * over a file it keeps in its own browser (data-local), and null when there is none. */
export function modelOf(el: HTMLElement): Promise<string | null> {
  if (el.dataset.model) return Promise.resolve(el.dataset.model);
  if (!el.dataset.local || !("model" in el.dataset)) return Promise.resolve(null);
  return new Promise((done) => {
    const t = setTimeout(() => done(null), 8000);
    el.addEventListener("model", () => (clearTimeout(t), done(el.dataset.model || null)), { once: true });
  });
}

/** The subject for an element: the person's model when there is one and it loads, else ours. */
export async function subjectFor(el: HTMLElement, id: string): Promise<Subject> {
  const pal = palette();
  const url = await modelOf(el);
  if (url)
    try {
      return await buildModel(url, pal);
    } catch {
      /* a model that will not load falls back to our own subject */
    }
  return buildForm(id, pal);
}
