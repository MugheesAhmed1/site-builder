import {
  ACESFilmicToneMapping,
  AnimationMixer,
  Box3,
  CanvasTexture,
  Color,
  DirectionalLight,
  Group,
  HemisphereLight,
  LoopOnce,
  Mesh,
  MeshBasicMaterial,
  PCFSoftShadowMap,
  PerspectiveCamera,
  PlaneGeometry,
  PMREMGenerator,
  Scene,
  ShadowMaterial,
  SRGBColorSpace,
  Vector3,
  WebGLRenderer,
  type AnimationAction,
  type AnimationClip,
  type Object3D,
} from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { normalizeSpec } from "../sculpt";
import { buildSculpt } from "./sculpt";

// The 3D stage: one model the whole page is built around (layouts "stage" and "orbit"). A fixed,
// full-screen canvas sits between the page's background and its words. Each section says where
// the model stands while it is on screen (data-pose); between sections the model walks, turns and
// grows from one pose to the next with the scroll, eased. Characters with animations play their
// idle loop and a gesture when they arrive somewhere that asks for one (a wave in the opening, a
// cheer at the call to action). Objects without animations float and turn.

type Pose = { x: number; y: number; s: number; ry: number; dim: number; clip?: "hello" | "yes" };

// x and y are shares of the visible width and height at the model's depth (where the middle of the
// model goes), s the model's longest side as a share of the visible height, ry its turn (radians, 0 faces the camera), dim the canvas opacity.
const WIDE: Record<string, Pose> = {
  hero: { x: 0, y: -0.08, s: 0.64, ry: 0, dim: 1, clip: "hello" },
  right: { x: 0.25, y: -0.06, s: 0.64, ry: -0.6, dim: 1 },
  left: { x: -0.25, y: -0.06, s: 0.64, ry: 0.6, dim: 1 },
  far: { x: 0.3, y: -0.1, s: 0.42, ry: -0.9, dim: 1 },
  away: { x: 0, y: -0.75, s: 0.5, ry: 0, dim: 1 },
  cta: { x: 0, y: -0.26, s: 0.44, ry: 0, dim: 1, clip: "yes" },
  // Orbit keeps the model near the middle and nudges it away from the words beside it.
  orbit: { x: 0, y: -0.04, s: 0.52, ry: 0, dim: 1 },
  "orbit-r": { x: 0.09, y: -0.04, s: 0.52, ry: 0, dim: 1 },
  "orbit-l": { x: -0.09, y: -0.04, s: 0.52, ry: 0, dim: 1 },
  "orbit-hero": { x: 0, y: -0.02, s: 0.62, ry: 0, dim: 1, clip: "hello" },
  "orbit-cta": { x: 0, y: -0.26, s: 0.44, ry: 0, dim: 1, clip: "yes" },
};
// On a phone the words take the full width, so the model stands above them and steps back while
// you read.
const NARROW: Record<string, Pose> = {
  hero: { x: 0, y: 0.16, s: 0.4, ry: 0, dim: 1, clip: "hello" },
  right: { x: 0.18, y: 0.2, s: 0.34, ry: -0.5, dim: 0.22 },
  left: { x: -0.18, y: 0.2, s: 0.34, ry: 0.5, dim: 0.22 },
  far: { x: 0.2, y: 0.22, s: 0.3, ry: -0.8, dim: 0.22 },
  away: { x: 0, y: -0.75, s: 0.4, ry: 0, dim: 1 },
  cta: { x: 0, y: -0.26, s: 0.34, ry: 0, dim: 1, clip: "yes" },
  orbit: { x: 0, y: 0.18, s: 0.36, ry: 0, dim: 0.24 },
  "orbit-r": { x: 0, y: 0.18, s: 0.36, ry: 0, dim: 0.24 },
  "orbit-l": { x: 0, y: 0.18, s: 0.36, ry: 0, dim: 0.24 },
  "orbit-hero": { x: 0, y: 0.04, s: 0.36, ry: 0, dim: 1, clip: "hello" },
  "orbit-cta": { x: 0, y: -0.26, s: 0.34, ry: 0, dim: 1, clip: "yes" },
};

const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
const smooth = (t: number) => t * t * (3 - 2 * t);
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/** A soft round glow for the floor under the model, in the accent colour. */
function glowTexture(color: string): CanvasTexture {
  const c = document.createElement("canvas");
  c.width = c.height = 256;
  const g = c.getContext("2d")!;
  const grad = g.createRadialGradient(128, 128, 0, 128, 128, 128);
  const col = new Color(color);
  const rgb = `${Math.round(col.r * 255)},${Math.round(col.g * 255)},${Math.round(col.b * 255)}`;
  grad.addColorStop(0, `rgba(${rgb},0.55)`);
  grad.addColorStop(0.45, `rgba(${rgb},0.18)`);
  grad.addColorStop(1, `rgba(${rgb},0)`);
  g.fillStyle = grad;
  g.fillRect(0, 0, 256, 256);
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  return t;
}

export function stage(canvas: HTMLCanvasElement) {
  const orbit = canvas.dataset.stage === "orbit";
  const accent = canvas.dataset.accent || "#ffffff";
  const dark = canvas.dataset.mode !== "light";
  const narrow = () => innerWidth < 760;

  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(devicePixelRatio, narrow() ? 1.35 : 1.6));
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = dark ? 1.1 : 1.0;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFSoftShadowMap;

  const scene = new Scene();
  const pmrem = new PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = dark ? 0.55 : 0.75;
  const camera = new PerspectiveCamera(28, 1, 0.05, 100);
  const DEPTH = 6;
  camera.position.set(0, 0.35, DEPTH);
  camera.lookAt(0, 0, 0);

  // Studio light: a key from above and in front that casts the floor shadow, a rim in the accent
  // colour from behind, and a soft sky/ground fill.
  const key = new DirectionalLight(0xffffff, dark ? 2.4 : 2.1);
  key.position.set(-2.5, 5, 4);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.camera.left = key.shadow.camera.bottom = -2.5;
  key.shadow.camera.right = key.shadow.camera.top = 2.5;
  key.shadow.radius = 6;
  key.shadow.bias = -0.0005;
  const rim = new DirectionalLight(new Color(accent), dark ? 3.2 : 1.6);
  rim.position.set(3, 2.5, -4);
  scene.add(new HemisphereLight(0xffffff, dark ? 0x202028 : 0xd8d2c8, dark ? 0.5 : 0.8));

  // The rig is where the model stands; the floor (shadow and glow) goes with it.
  const rig = new Group();
  const turn = new Group();
  rig.add(turn, key, key.target, rim);
  scene.add(rig);
  const floor = new Mesh(new PlaneGeometry(6, 6), new ShadowMaterial({ opacity: dark ? 0.45 : 0.18 }));
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  const glow = new Mesh(new PlaneGeometry(3.2, 3.2), new MeshBasicMaterial({ map: glowTexture(accent), transparent: true, depthWrite: false, opacity: dark ? 0.9 : 0.6 }));
  glow.rotation.x = -Math.PI / 2;
  glow.position.y = 0.002;
  rig.add(floor, glow);

  let viewW = 1;
  let viewH = 1;
  const size = () => {
    const w = innerWidth;
    const h = innerHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    viewH = 2 * DEPTH * Math.tan((camera.fov * Math.PI) / 360);
    viewW = viewH * camera.aspect;
    measure();
  };

  // Where each pose holds: from when its section reaches the middle of the screen until it leaves.
  type Key = { at: number; pose: string };
  let keys: Key[] = [];
  const measure = () => {
    const vh = innerHeight;
    const y = scrollY;
    const list: Key[] = [];
    document.querySelectorAll<HTMLElement>("[data-pose]").forEach((el) => {
      const r = el.getBoundingClientRect();
      const top = r.top + y;
      const pose = el.dataset.pose!;
      const a = Math.max(0, top - vh * 0.35);
      const b = Math.max(a + 1, top + r.height - vh * 0.65);
      list.push({ at: a, pose }, { at: b, pose });
    });
    keys = list.sort((p, q) => p.at - q.at);
  };

  const target = (y: number): { pose: Pose; name: string } => {
    const table = narrow() ? NARROW : WIDE;
    const get = (n: string) => table[n] ?? table.right;
    if (!keys.length) return { pose: get(orbit ? "orbit-hero" : "hero"), name: "hero" };
    if (y <= keys[0].at) return { pose: get(keys[0].pose), name: keys[0].pose };
    for (let i = 0; i < keys.length - 1; i++) {
      const a = keys[i], b = keys[i + 1];
      if (y < b.at) {
        if (a.pose === b.pose) return { pose: get(a.pose), name: a.pose };
        const t = smooth((y - a.at) / Math.max(1, b.at - a.at));
        const p = get(a.pose), q = get(b.pose);
        return {
          pose: { x: lerp(p.x, q.x, t), y: lerp(p.y, q.y, t), s: lerp(p.s, q.s, t), ry: lerp(p.ry, q.ry, t), dim: lerp(p.dim, q.dim, t) },
          name: t < 0.5 ? a.pose : b.pose,
        };
      }
    }
    const last = keys[keys.length - 1];
    return { pose: get(last.pose), name: last.pose };
  };

  // The model
  let ready = false;
  let high = 1; // the model's height as a share of its longest side
  let mixer: AnimationMixer | null = null;
  let idle: AnimationAction | null = null;
  const gestures: Partial<Record<"hello" | "yes", AnimationAction>> = {};
  const holder = new Group();
  turn.add(holder);
  const find = (clips: AnimationClip[], want: string | undefined, guess: RegExp) =>
    (want && clips.find((c) => c.name === want)) || clips.find((c) => guess.test(c.name));

  const place = (gltf: { scene: Object3D; animations: AnimationClip[] }) => {
    const obj: Object3D = gltf.scene;
    obj.traverse((o) => {
      const m = o as Mesh;
      if (m.isMesh) {
        m.castShadow = true;
        m.frustumCulled = false;
      }
    });
    if (gltf.animations.length) {
      let names: Record<string, string> = {};
      try {
        names = JSON.parse(canvas.dataset.anims || "{}");
      } catch {
        /* guess by name */
      }
      mixer = new AnimationMixer(obj);
      const clipIdle = find(gltf.animations, names.idle, /idle|breath|stand/i) ?? gltf.animations[0];
      idle = mixer.clipAction(clipIdle);
      idle.play();
      for (const [k, re] of [["hello", /wave|hello|greet|cheer|interact/i], ["yes", /yes|thumb|cheer|jump|dance/i]] as const) {
        const c = find(gltf.animations, names[k], re);
        if (c && c !== clipIdle) {
          const a = mixer.clipAction(c);
          a.setLoop(LoopOnce, 1);
          a.clampWhenFinished = false;
          gestures[k] = a;
        }
      }
      mixer.addEventListener("finished", () => idle && idle.reset().fadeIn(0.35).play());
      mixer.update(0);
    }
    // A long animal (a whale, a tiger) seen head-on is a blob: turn it to a three-quarter view.
    if (canvas.dataset.turn === "side") {
      obj.updateMatrixWorld(true);
      const d0 = new Box3().setFromObject(obj, true).getSize(new Vector3());
      if (d0.z > d0.x * 1.15) obj.rotation.y += 0.95;
      else if (d0.x > d0.z * 1.15) obj.rotation.y -= 0.4;
    }
    // Stand it on the floor, centred, 1 unit tall (the pose scales it to the screen). Measured in
    // its idle pose, so a rigged character's bind pose does not throw the size off.
    obj.updateMatrixWorld(true);
    const box = new Box3().setFromObject(obj, true);
    const dim = box.getSize(new Vector3());
    const centre = box.getCenter(new Vector3());
    obj.position.set(-centre.x, -box.min.y, -centre.z);
    // Long things (a car, a shoe, a dragon's wings) are sized by their length, so they fit too.
    const tall = Math.max(dim.y, Math.max(dim.x, dim.z), 1e-6);
    holder.scale.setScalar(1 / tall);
    high = dim.y / tall;
    holder.add(obj);
    ready = true;
    canvas.classList.add("ok");
    lastPose = "";
  };
  // An AI-sculpted mascot is built here from its part tree; any other model is a GLB file.
  // (Placed after this function has set everything up, like a file that arrives later.)
  if (canvas.dataset.sculpt)
    queueMicrotask(() => {
      try {
        const spec = normalizeSpec(JSON.parse(canvas.dataset.sculpt!));
        if (!spec) throw new Error("no parts");
        place(buildSculpt(spec));
      } catch {
        canvas.remove();
      }
    });
  else if (canvas.dataset.model!.startsWith("made:")) {
    // A model made from the owner's photo lives in the builder's browser storage: the builder
    // sends its bytes over (the preview is sandboxed, so it cannot read that storage itself).
    const id = canvas.dataset.model!.slice(5);
    const got = (e: MessageEvent) => {
      const m = e.data as { type?: string; id?: string; bytes?: ArrayBuffer } | null;
      if (m?.type !== "engine-model" || m.id !== id) return;
      removeEventListener("message", got);
      if (m.bytes) new GLTFLoader().parse(m.bytes, "", place, () => canvas.remove());
      else canvas.remove();
    };
    addEventListener("message", got);
    if (parent !== window) parent.postMessage({ type: "engine-need-model", id }, "*");
    else canvas.remove();
  } else new GLTFLoader().load(canvas.dataset.model!, place, undefined, () => canvas.remove());

  const gesture = (k: "hello" | "yes") => {
    const a = gestures[k];
    if (!a || !idle || reduced) return;
    idle.fadeOut(0.3);
    a.reset().fadeIn(0.3).play();
  };

  size();
  addEventListener("resize", size);
  addEventListener("load", measure);
  new ResizeObserver(measure).observe(document.body);
  document.fonts?.ready.then(measure);

  const mouse = { x: 0, y: 0, tx: 0, ty: 0 };
  addEventListener("pointermove", (e) => {
    mouse.tx = (e.clientX / innerWidth) * 2 - 1;
    mouse.ty = (e.clientY / innerHeight) * 2 - 1;
  });

  const cur = { x: 0, y: -0.06, s: 0.8, ry: 0, dim: 1 };
  let appear = 0;
  let lastPose = "";
  let spin = 0;
  let first = true;
  let last = performance.now();
  const tick = (now: number) => {
    requestAnimationFrame(tick);
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (!ready || document.hidden) return;
    const y = scrollY;
    const { pose, name } = target(y);
    const k = first || reduced ? 1 : 1 - Math.exp(-5 * dt);
    first = false;
    cur.x += (pose.x - cur.x) * k;
    cur.y += (pose.y - cur.y) * k;
    cur.s += (pose.s - cur.s) * k;
    cur.ry += (pose.ry - cur.ry) * k;
    cur.dim += (pose.dim - cur.dim) * k;
    if (name !== lastPose) {
      const p = (narrow() ? NARROW : WIDE)[name];
      if (p?.clip && lastPose !== "") gesture(p.clip);
      else if (p?.clip && name.includes("hero")) setTimeout(() => gesture("hello"), 700);
      lastPose = name;
    }
    const m = 1 - Math.exp(-3 * dt);
    mouse.x += (mouse.tx - mouse.x) * m;
    mouse.y += (mouse.ty - mouse.y) * m;

    // The floor goes under the model, so a low, long one (a car, a shoe) still sits in the middle.
    rig.position.set(cur.x * viewW, cur.y * viewH - viewH * 0.5 * cur.s * high, 0);
    rig.scale.setScalar(cur.s * viewH);
    if (!reduced) spin += dt * (mixer ? 0 : 0.3);
    // Orbit: the model turns a full circle over the length of the page.
    const page = Math.max(1, document.documentElement.scrollHeight - innerHeight);
    const around = orbit ? (y / page) * Math.PI * 2 : 0;
    turn.rotation.y = cur.ry + around + spin + mouse.x * 0.28;
    turn.rotation.x = mouse.y * 0.05;
    holder.position.y = mixer || reduced ? 0 : 0.05 + Math.sin(now / 1100) * 0.035;
    appear = reduced ? 1 : Math.min(1, appear + dt / 1.1);
    canvas.style.opacity = (cur.dim * smooth(appear)).toFixed(3);
    mixer?.update(dt);
    renderer.render(scene, camera);
  };
  requestAnimationFrame(tick);
}
