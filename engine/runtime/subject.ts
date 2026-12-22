// The subject both 3D views show: the opening's studio film (runtime/studio.ts) and the 3D
// explorer section (runtime/explore.ts). It is either one of our own built subjects (forms.ts, by
// film id) or the person's own 3D model (a .glb file), and either way it comes as parts that can
// come apart (an exploded view) and back, with up to three anchors for the explorer's pins and a
// colourway that recolours its painted parts.
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { clone as cloneRig } from "three/examples/jsm/utils/SkeletonUtils.js";
import { FORMS, type Mat, type V3 } from "./forms";

export const css = (el: Element, name: string, fall: string) => getComputedStyle(el).getPropertyValue(name).trim() || fall;

/** The site's colours, read from the page. */
export interface Palette {
  bg: THREE.Color;
  accent: string;
  ink: string;
  dark: boolean;
}

export function palette(): Palette {
  const root = document.documentElement;
  const bg = new THREE.Color(css(root, "--bg", "#101010"));
  return { bg, accent: css(root, "--accent", "#ffffff"), ink: css(root, "--ink", "#ffffff"), dark: bg.getHSL({ h: 0, s: 0, l: 0 }).l < 0.5 };
}

/** One part of the subject, as it moves between whole (0) and apart (1). */
export interface Piece {
  obj: THREE.Object3D;
  home: THREE.Vector3;
  rot: THREE.Euler;
  out: V3;
  spin: V3;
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
  /** Particles' colours. */
  dust: [string, string];
  /** Whether it can come apart at all (a single-piece model cannot). */
  splits: boolean;
  /** Puts every part at its place between whole (0) and apart (1). */
  apart(a: number): void;
  /** Recolours the painted parts (null puts the site's own colours back). */
  paint(color: string | null): void;
  /** Whether a colourway means anything for this subject. */
  paints: boolean;
  /** Runs the model's own animation, when it has one (a walk, an idle). */
  tick(dt: number): void;
  /** It has an animation of its own, so it is drawn every frame. */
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
  renderer.domElement.setAttribute("aria-hidden", "true");
  return renderer;
}

/** The studio: an environment for reflections, a seamless backdrop in the site's colour (lit from
 * behind the subject, so glass refracts it too), a warm key, a rim in the accent and a soft fill. */
export function makeStage(renderer: THREE.WebGLRenderer, pal: Palette) {
  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.85;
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
  const key = new THREE.DirectionalLight("#fff3e2", 2.4);
  key.position.set(-3, 5, 4);
  const rim = new THREE.DirectionalLight(pal.accent, 2.2);
  rim.position.set(3, 2.5, -4);
  const fill = new THREE.HemisphereLight("#ffffff", "#" + pal.bg.getHexString(), 0.5);
  scene.add(key, rim, fill);
  return { scene, paint, back, key, rim, fill };
}

/** A soft round shadow where the subject stands. */
export function makeShadow(width: number): THREE.Mesh {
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
  m.scale.set(width, width, 1);
  return m;
}

/** Materials, shared by kind and colour. "accent" and "ink" are the site's own. */
function materials(pal: Palette) {
  const screenTex = () => {
    const c = document.createElement("canvas");
    c.width = 256;
    c.height = 512;
    const g = c.getContext("2d")!;
    const grad = g.createLinearGradient(0, 0, 256, 512);
    grad.addColorStop(0, pal.accent);
    grad.addColorStop(1, "#" + pal.bg.getHexString());
    g.fillStyle = grad;
    g.fillRect(0, 0, 256, 512);
    g.fillStyle = "rgba(255,255,255,.85)";
    g.font = "600 44px system-ui, sans-serif";
    g.fillText(document.title.split(/[|·—-]/)[0].trim().slice(0, 9), 24, 110);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  };
  // Surface detail, drawn once: a fine grain (cloth, paper, crust, stone: a little bump and an
  // uneven sheen) and brushed streaks for metal, so nothing reads as smooth plastic.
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
    // Mid grey, then the noise layers over it at the spread asked: soft blotches and a fine tooth
    // for grain; long streaks for brushed metal.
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
  const made = new Map<string, THREE.Material>();
  return (m: Mat, color = "#ffffff", own = false): THREE.Material => {
    const col = color === "accent" ? pal.accent : color === "ink" ? pal.ink : color;
    const k = m + col;
    // A painted part gets a material of its own, so a colourway recolours only it.
    if (!own && made.has(k)) return made.get(k)!;
    let mat: THREE.Material;
    switch (m) {
      case "glass":
        mat = new THREE.MeshPhysicalMaterial({ color: "#ffffff", transmission: 1, roughness: 0.04, thickness: 0.5, ior: 1.5, specularIntensity: 1, envMapIntensity: 1.3 });
        break;
      case "tint":
        mat = new THREE.MeshPhysicalMaterial({ color: "#ffffff", transmission: 1, roughness: 0.06, thickness: 0.8, ior: 1.5, attenuationColor: new THREE.Color(col), attenuationDistance: 0.6, envMapIntensity: 1.3 });
        break;
      case "liquid":
        // Solid, so the glass around it (which only sees solid things through itself) shows it.
        mat = new THREE.MeshPhysicalMaterial({ color: col, roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.05 });
        break;
      case "ceramic":
        mat = new THREE.MeshPhysicalMaterial({ color: col, roughness: 0.35, clearcoat: 0.8, clearcoatRoughness: 0.18, bumpMap: surface("grain", 128, 50, 3), bumpScale: 0.6 });
        break;
      case "metal":
        mat = new THREE.MeshStandardMaterial({ color: color === "#ffffff" ? "#d8d8dc" : col, metalness: 1, roughness: 1, roughnessMap: surface("brushed", 62, 70, 2) });
        break;
      case "gold":
        mat = new THREE.MeshStandardMaterial({ color: "#D4A64A", metalness: 1, roughness: 0.25 });
        break;
      case "gloss":
        mat = new THREE.MeshPhysicalMaterial({ color: col, roughness: 0.28, clearcoat: 1, clearcoatRoughness: 0.12 });
        break;
      case "glow":
        mat = col === "screen" ? new THREE.MeshBasicMaterial({ map: screenTex(), toneMapped: false }) : new THREE.MeshBasicMaterial({ color: col, toneMapped: false });
        break;
      case "paper":
        mat = new THREE.MeshStandardMaterial({ color: col, roughness: 1, roughnessMap: surface("grain", 232, 40, 2), bumpMap: surface("grain", 128, 128, 3), bumpScale: 2 });
        break;
      default:
        mat = new THREE.MeshStandardMaterial({ color: col, roughness: 1, roughnessMap: surface("grain", 182, 70, 2), bumpMap: surface("grain", 128, 128, 2), bumpScale: 2.5 });
    }
    if (!own) made.set(k, mat);
    return mat;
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

function finish(root: THREE.Group, subject: THREE.Group, pieces: Piece[], extra: Partial<Subject> & Pick<Subject, "anchors" | "dust" | "paint" | "paints" | "splits">): Subject {
  const { fit, minY, size } = settle(subject);
  return {
    root,
    pieces,
    size,
    minY,
    fit,
    apart(a: number) {
      for (const { obj, home, rot, out, spin } of pieces) {
        obj.position.set(home.x + out[0] * a, home.y + out[1] * a, home.z + out[2] * a);
        obj.rotation.set(rot.x + spin[0] * a, rot.y + spin[1] * a, rot.z + spin[2] * a);
      }
    },
    tick() {},
    animated: false,
    ...extra,
  };
}

/** One of our own subjects, by film id (forms.ts). */
export function buildForm(id: string, pal: Palette): Subject {
  const form = (FORMS[id] ?? FORMS.any)();
  const matOf = materials(pal);
  const root = new THREE.Group();
  const subject = new THREE.Group();
  root.add(subject);
  const painted: { mat: THREE.MeshStandardMaterial; color: THREE.Color }[] = [];
  const anchors: { obj: THREE.Object3D; local: THREE.Vector3; n: number }[] = [];
  const pieces = form.parts.map((p, i): Piece => {
    const paint = p.paint || p.color === "accent";
    const mat = matOf(p.mat, p.color, paint);
    if (paint && mat instanceof THREE.MeshStandardMaterial) painted.push({ mat, color: mat.color.clone() });
    let obj: THREE.Object3D;
    if (p.many) {
      const im = new THREE.InstancedMesh(p.geo, mat, p.many.length);
      const m = new THREE.Matrix4();
      p.many.forEach((at, j) => im.setMatrixAt(j, m.makeRotationY(j * 1.3).setPosition(...at)));
      obj = im;
    } else {
      obj = new THREE.Mesh(p.geo, mat);
      obj.position.set(...(p.at ?? [0, 0, 0]));
    }
    obj.rotation.set(...(p.rot ?? [0, 0, 0]));
    obj.userData.part = i;
    subject.add(obj);
    if (p.spot) anchors.push({ obj, local: new THREE.Vector3(), n: p.spot });
    return { obj, home: obj.position.clone(), rot: obj.rotation.clone(), out: p.out ?? [0, 0, 0], spin: p.spin ?? [0, 0, 0] };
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
  const built = finish(root, subject, pieces, {
    anchors,
    dust: form.dust.map((c) => (c === "accent" ? pal.accent : c)) as [string, string],
    splits: true,
    paints: painted.length > 0,
    paint(color) {
      for (const { mat, color: own } of painted) mat.color.copy(color ? new THREE.Color(color) : own);
    },
  });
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
    return { obj, home: obj.position.clone(), rot: obj.rotation.clone(), out: [dir.x, dir.y, dir.z], spin: [0, (i % 3) * 0.2 - 0.2, 0] };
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
    dust: [pal.accent, "#ffffff"],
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
