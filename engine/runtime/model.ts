import { ACESFilmicToneMapping, Box3, Group, PerspectiveCamera, PMREMGenerator, Scene, SRGBColorSpace, Vector3, WebGLRenderer, type Object3D } from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { stage } from "./stage";

// The 3D opening object (public/engine/model.js). runtime.js loads this file only when the page
// has a <canvas data-model>, so sites without an object never pay for three.js. The object sits in
// soft studio light, turns slowly, leans toward the pointer, floats, and turns further as the
// opening scrolls away. It draws only while on screen.

const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;

function run(canvas: HTMLCanvasElement) {
  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(devicePixelRatio, innerWidth < 760 ? 1.5 : 1.75));
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;

  const scene = new Scene();
  const pmrem = new PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  const camera = new PerspectiveCamera(30, 1, 0.01, 100);
  camera.position.set(0, 0.15, 4.2);
  const rig = new Group();
  scene.add(rig);

  // Where the object stands: "box" fills its own frame; "center" and "poster" openings keep it
  // clear of the headline (right of it on wide screens, above or below it on phones).
  const frame = canvas.dataset.frame ?? "box";
  let ready = false;
  let visible = true;
  const size = () => {
    const r = canvas.getBoundingClientRect();
    const w = Math.max(2, r.width), h = Math.max(2, r.height);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    const viewH = 2 * 4.2 * Math.tan((15 * Math.PI) / 180);
    const viewW = viewH * camera.aspect;
    const wide = camera.aspect > 1.2;
    const at: [number, number, number] =
      frame === "box" ? [0, 0, 0.95]
      : frame === "poster" ? (wide ? [viewW * 0.25, 0.12, 0.72] : [0, viewH * 0.2, 0.75])
      : wide ? [viewW * 0.34, -0.18, 0.55] : [0, -viewH * 0.3, 0.46];
    rig.position.set(at[0], at[1], 0);
    rig.scale.setScalar(at[2]);
    camera.updateProjectionMatrix();
  };

  new GLTFLoader().load(
    canvas.dataset.model!,
    (gltf) => {
      const obj: Object3D = gltf.scene;
      // Centre it and scale it to fit a 2-unit box, whatever size it was modelled at.
      obj.updateMatrixWorld(true);
      const box = new Box3().setFromObject(obj, true);
      const dim = box.getSize(new Vector3());
      const centre = box.getCenter(new Vector3());
      obj.position.sub(centre);
      const holder = new Group();
      holder.add(obj);
      holder.scale.setScalar(2 / Math.max(dim.x, dim.y, dim.z, 1e-6));
      rig.add(holder);
      ready = true;
      canvas.classList.add("ok");
      size();
    },
    undefined,
    () => canvas.remove(),
  );

  size();
  new ResizeObserver(size).observe(canvas);
  new IntersectionObserver(([e]) => (visible = e.isIntersecting)).observe(canvas);

  const mouse = { x: 0, y: 0, tx: 0, ty: 0 };
  addEventListener("pointermove", (e) => {
    mouse.tx = (e.clientX / innerWidth) * 2 - 1;
    mouse.ty = (e.clientY / innerHeight) * 2 - 1;
  });
  // runtime.js shares how far the opening has scrolled away (0 to 1), so no style is read per frame.
  const shared = (window as unknown as { __engine?: { hp: number } }).__engine;
  let spin = 0;
  let hp = 0;
  let last = performance.now();
  const tick = (now: number) => {
    requestAnimationFrame(tick);
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (!ready || !visible) return;
    const want = shared?.hp ?? 0;
    hp += (want - hp) * (1 - Math.exp(-10 * dt));
    const k = 1 - Math.exp(-3.6 * dt);
    mouse.x += (mouse.tx - mouse.x) * k;
    mouse.y += (mouse.ty - mouse.y) * k;
    if (!reduced) spin += dt * 0.35;
    rig.rotation.y = spin + mouse.x * 0.35 + hp * Math.PI * 0.9;
    rig.rotation.x = 0.12 + mouse.y * 0.12 - hp * 0.25;
    rig.children[0] && (rig.children[0].position.y = reduced ? 0 : Math.sin(now / 1100) * 0.06);
    camera.position.z = 4.2 - hp * 0.35;
    renderer.render(scene, camera);
  };
  requestAnimationFrame(tick);
}

document.querySelectorAll<HTMLCanvasElement>("canvas[data-stage]").forEach((c) => {
  try {
    stage(c);
  } catch {
    c.remove();
  }
});
document.querySelectorAll<HTMLCanvasElement>("canvas[data-model]:not([data-stage])").forEach((c) => {
  try {
    run(c);
  } catch {
    c.remove();
  }
});
