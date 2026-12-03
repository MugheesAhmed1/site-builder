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
//
// The model also moves with the page itself: each look has a tempo (calm looks glide, bold ones
// snap and lean), the scroll's speed drives its pace and lean, it banks or turns the way it is
// travelling, and each kind of section gets its own beat (it pops at the numbers, settles and
// faces you for the quote, slows for questions, and perks up when you point at a button).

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

type Tempo = { ease: number; pace: number; lean: number; travel: number; bob: number };
const TEMPOS: Record<string, Tempo> = {
  calm: { ease: 3.2, pace: 0.85, lean: 0.6, travel: 0.8, bob: 0.8 },
  lively: { ease: 5, pace: 1.05, lean: 1, travel: 1, bob: 1.3 },
  bold: { ease: 8, pace: 1.2, lean: 1.6, travel: 1.25, bob: 0.6 },
};
// How each kind of section changes the model's pace (1 is its own), and how much it turns to face you.
const BEATS: Record<string, { pace: number; face: number }> = {
  quote: { pace: 0.55, face: 0.75 },
  faq: { pace: 0.75, face: 0.3 },
  stats: { pace: 1.15, face: 0 },
};
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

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
  const tempo = TEMPOS[canvas.dataset.tempo || "calm"] ?? TEMPOS.calm;
  const long = canvas.dataset.turn === "side";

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
  type Key = { at: number; pose: string; beat: string };
  let keys: Key[] = [];
  const measure = () => {
    const vh = innerHeight;
    const y = scrollY;
    const list: Key[] = [];
    document.querySelectorAll<HTMLElement>("[data-pose]").forEach((el) => {
      const r = el.getBoundingClientRect();
      const top = r.top + y;
      const pose = el.dataset.pose!;
      const beat = el.dataset.beat || "hero";
      const a = Math.max(0, top - vh * 0.35);
      const b = Math.max(a + 1, top + r.height - vh * 0.65);
      list.push({ at: a, pose, beat }, { at: b, pose, beat });
    });
    keys = list.sort((p, q) => p.at - q.at);
  };

  const target = (y: number): { pose: Pose; name: string; beat: string } => {
    const table = narrow() ? NARROW : WIDE;
    const get = (n: string) => table[n] ?? table.right;
    if (!keys.length) return { pose: get(orbit ? "orbit-hero" : "hero"), name: "hero", beat: "hero" };
    if (y <= keys[0].at) return { pose: get(keys[0].pose), name: keys[0].pose, beat: keys[0].beat };
    for (let i = 0; i < keys.length - 1; i++) {
      const a = keys[i], b = keys[i + 1];
      if (y < b.at) {
        if (a.pose === b.pose) return { pose: get(a.pose), name: a.pose, beat: a.beat };
        const t = smooth((y - a.at) / Math.max(1, b.at - a.at));
        const p = get(a.pose), q = get(b.pose);
        return {
          pose: { x: lerp(p.x, q.x, t), y: lerp(p.y, q.y, t), s: lerp(p.s, q.s, t), ry: lerp(p.ry, q.ry, t), dim: lerp(p.dim, q.dim, t) },
          name: t < 0.5 ? a.pose : b.pose,
          beat: t < 0.5 ? a.beat : b.beat,
        };
      }
    }
    const last = keys[keys.length - 1];
    return { pose: get(last.pose), name: last.pose, beat: last.beat };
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

  // Pointing at a link or button perks the model up; at the main button it cheers (now and then).
  let excite = 0;
  let cheered = 0;
  addEventListener("pointerover", (e) => {
    const t = (e.target as Element | null)?.closest?.("a, button");
    if (!t) return;
    excite = 1;
    const now = performance.now();
    if (t.matches(".btn-primary") && now - cheered > 4000) {
      cheered = now;
      gesture("yes");
    }
  });

  const cur = { x: 0, y: -0.06, s: 0.8, ry: 0, dim: 1 };
  // What the page is doing: scroll speed (screens a second), the model's sideways travel, its
  // heading and lean, the pace of its clip, and a pop when it reaches the numbers.
  let lastY = scrollY;
  let vel = 0;
  let prevX = cur.x;
  let head = 0;
  let bank = 0;
  let pitch = 0;
  let pace = 1;
  let pop = 1;
  let face = 0;
  let lastBeat = "";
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
    const { pose, name, beat } = target(y);
    const k = first || reduced ? 1 : 1 - Math.exp(-tempo.ease * dt);
    first = false;
    cur.x += (pose.x - cur.x) * k;
    cur.y += (pose.y - cur.y) * k;
    cur.s += (pose.s - cur.s) * k;
    const b = BEATS[beat];
    face += ((b?.face ?? 0) - face) * (1 - Math.exp(-3 * dt));
    cur.ry += (pose.ry * (1 - face) - cur.ry) * k;
    cur.dim += (pose.dim - cur.dim) * k;
    if (name !== lastPose) {
      const p = (narrow() ? NARROW : WIDE)[name];
      if (p?.clip && lastPose !== "") gesture(p.clip);
      else if (p?.clip && name.includes("hero")) setTimeout(() => gesture("hello"), 700);
      lastPose = name;
    }
    if (beat !== lastBeat) {
      // The numbers: a character says hello, anything else does a quick hop and turn.
      if (beat === "stats" && lastBeat !== "" && !reduced) {
        if (gestures.hello) gesture("hello");
        else pop = 0;
      }
      lastBeat = beat;
    }
    // The page's own motion, eased so nothing jitters.
    const e = 1 - Math.exp(-4 * dt);
    const v = dt > 0 ? (y - lastY) / dt / innerHeight : 0;
    lastY = y;
    vel += (clamp(v, -3, 3) - vel) * e;
    const vx = dt > 0 ? (cur.x - prevX) / dt : 0;
    prevX = cur.x;
    const travel = clamp(vx * 4, -1, 1) * tempo.travel;
    // A character turns to walk the way it goes; a long animal banks into the turn like a swimmer.
    head += ((long ? 0 : travel * 0.55) - head) * e;
    bank += ((long ? -travel * 0.35 : -travel * 0.08) - bank) * e;
    pitch += (clamp(vel * 0.07 * tempo.lean, -0.16, 0.16) - pitch) * e;
    pace += (tempo.pace * (b?.pace ?? 1) * (1 + Math.min(1.4, Math.abs(vel) * 0.9)) + excite * 0.5 - pace) * e;
    excite = Math.max(0, excite - dt * 0.8);
    if (mixer) mixer.timeScale = reduced ? 1 : pace;
    pop = Math.min(1, pop + dt / 0.9);
    const m = 1 - Math.exp(-3 * dt);
    mouse.x += (mouse.tx - mouse.x) * m;
    mouse.y += (mouse.ty - mouse.y) * m;

    // The floor goes under the model, so a low, long one (a car, a shoe) still sits in the middle.
    rig.position.set(cur.x * viewW, cur.y * viewH - viewH * 0.5 * cur.s * high, 0);
    const hop = pop < 1 ? Math.sin(pop * Math.PI) : 0;
    rig.scale.setScalar(cur.s * viewH * (1 + hop * 0.06));
    if (!reduced) spin += dt * (mixer ? 0 : 0.3 * pace) + (pop < 1 && !mixer ? dt * 5.5 * Math.sin(pop * Math.PI) : 0);
    // Orbit: the model turns a full circle over the length of the page.
    const page = Math.max(1, document.documentElement.scrollHeight - innerHeight);
    const around = orbit ? (y / page) * Math.PI * 2 : 0;
    const look = 0.28 * (1 + face + excite * 0.6);
    turn.rotation.y = cur.ry + around + spin + head + mouse.x * look;
    turn.rotation.x = mouse.y * 0.05 + pitch;
    turn.rotation.z = bank;
    holder.position.y = reduced ? 0 : (mixer ? 0 : 0.05 + Math.sin((now / 1100) * pace) * 0.035 * tempo.bob) + hop * 0.12;
    appear = reduced ? 1 : Math.min(1, appear + dt / 1.1);
    canvas.style.opacity = (cur.dim * smooth(appear)).toFixed(3);
    mixer?.update(dt);
    renderer.render(scene, camera);
  };
  requestAnimationFrame(tick);
}
