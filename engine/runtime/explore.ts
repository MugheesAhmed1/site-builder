// The 3D explorer section (engine/sections.ts "explore"): the site's subject, ours or the person's
// own model, in a viewer the visitor plays with.
//
//   drag            turns it round and tilts it (a throw carries on and slows)
//   pinch, ctrl+wheel, + and -   zoom, within limits (a plain wheel still scrolls the page)
//   arrow keys      turn and tilt it; + and - zoom; 0 puts the view back
//   numbered pins   sit on its parts and follow them; a pin or its line in the list turns the
//                   subject to that part, moves in, opens it up a little and lights the line
//   Take it apart   a slider from whole to an exploded view
//   colourways      swatches recolour its painted parts (our subjects only), here and in the
//                   opening's 3D film
//   Auto-turn       turns slowly when left alone (not with reduced motion)
//   the pointer     the part under it lifts (a hand over a numbered part); a click on a part
//                   opens its number, on any other part it bobs; the key light follows the
//                   pointer, so highlights and the shadow move over the subject
//
// Between all that it lives a little on its own (forms.ts live and fx: a record turns, steam rises).
//
// It draws only while on screen and while something moves. Without WebGL the section still reads
// as words: its list of parts and what each one does.
import * as THREE from "three";
import { clamp, ease } from "./forms";
import { makeRenderer, makeShadow, makeStage, palette, subjectFor } from "./subject";

const damp = (rate: number, dt: number) => 1 - Math.exp(-rate * dt);

export async function explore(el: HTMLElement) {
  const view = el.querySelector<HTMLElement>(".ex-view");
  if (!view || el.classList.contains("ex-live")) return;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const phone = innerWidth < 760;
  const pal = palette();
  const renderer = makeRenderer(pal, phone);
  if (!renderer) return void el.classList.add("ex-off");
  const { scene, paint, key } = makeStage(renderer, pal, phone);
  const sub = await subjectFor(el, el.dataset.explore || "any");
  scene.add(sub.root, sub.fx);
  const shadow = makeShadow(Math.max(sub.size.x, sub.size.z) * 1.5 + 0.6);
  scene.add(shadow);
  view.append(renderer.domElement);
  el.classList.add("ex-live");
  // The builder names the explorer's parts after the person's own model.
  if (sub.names && parent !== window) parent.postMessage({ type: "engine-model-parts", names: sub.names }, "*");
  if (!sub.splits) el.classList.add("ex-whole");
  if (!sub.paints) el.classList.add("ex-plain");

  const pins = Array.from(el.querySelectorAll<HTMLButtonElement>(".ex-pin"));
  const goes = Array.from(el.querySelectorAll<HTMLButtonElement>(".ex-go"));
  const slider = el.querySelector<HTMLInputElement>(".ex-apart input");
  const swatches = Array.from(el.querySelectorAll<HTMLButtonElement>(".ex-colors button"));
  const auto = el.querySelector<HTMLButtonElement>('[data-ex="turn"]');
  const hint = el.querySelector<HTMLElement>(".ex-hint");
  if (hint && !matchMedia("(hover: hover) and (pointer: fine)").matches) hint.innerHTML = "<i></i>Swipe to turn · tap a number";

  // The camera orbits the subject: a turn (az), a tilt (tilt) and a distance, each eased to its
  // target so every input glides.
  const camera = new THREE.PerspectiveCamera(phone ? 36 : 30, 1, 0.05, 100);
  // How big it is whole and fully apart, and where its middle is each way: the camera frames
  // whichever it is showing, and everything in between.
  const span = (a: number) => {
    sub.apart(a);
    sub.root.updateMatrixWorld(true);
    const b = new THREE.Box3().setFromObject(sub.root);
    return { r: b.getSize(new THREE.Vector3()).length() / 2, mid: b.getCenter(new THREE.Vector3()) };
  };
  const opened = span(1);
  const whole = span(0);
  const radius = whole.r;
  let fitK = 1;
  let W = 1;
  let H = 1;
  const fitView = () => {
    W = view.clientWidth || 600;
    H = view.clientHeight || 500;
    renderer.setSize(W, H, false);
    camera.aspect = W / H;
    camera.updateProjectionMatrix();
    // The whole subject (and room for it to come apart) in view, whichever side is shorter.
    const v = (camera.fov * Math.PI) / 360;
    const h = Math.atan(Math.tan(v) * camera.aspect);
    fitK = 1.08 / Math.sin(Math.min(v, h));
    dirty = true;
  };
  const home = { az: -0.6, tilt: 0.3, zoom: 1 };
  let az = home.az;
  let tilt = home.tilt;
  let zoom = home.zoom;
  let azT = az;
  let tiltT = tilt;
  let zoomT = zoom;
  let apart = 0;
  let apartT = 0;
  let vel = 0;
  let idle = 0;
  let turning = !reduced && auto?.getAttribute("aria-pressed") !== "false";
  auto?.setAttribute("aria-pressed", String(turning));
  let dirty = true;
  let on = false;
  let picked = -1;
  fitView();
  new ResizeObserver(fitView).observe(view);
  new IntersectionObserver(([e]) => (on = e.isIntersecting)).observe(view);

  const touched = () => {
    idle = 0;
    dirty = true;
    hint?.classList.add("gone");
  };

  // Drag to turn and tilt; two fingers pinch to zoom. Vertical page scroll on a phone still
  // works outside the viewer, and inside it a mostly vertical swipe scrolls the page.
  const pointers = new Map<number, { x: number; y: number }>();
  let pinch = 0;
  let dragged = false;
  let downAt = 0;
  // The light leans toward the pointer over the viewer, and the part under it lifts.
  let lx = 0;
  let ly = 0;
  let lxT = 0;
  let lyT = 0;
  let overPart = -1;
  const ray = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  const partAt = (x: number, y: number) => {
    const r = renderer.domElement.getBoundingClientRect();
    ndc.set(((x - r.left) / r.width) * 2 - 1, -((y - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    const hit = ray.intersectObject(sub.root, true)[0]?.object;
    return hit ? sub.pieceOf(hit) : -1;
  };
  /** The numbered part a piece is, or -1. */
  const spotOf = (piece: number) => (piece < 0 ? -1 : sub.anchors.findIndex((a) => a.obj === sub.pieces[piece].obj));
  const lifted = () => {
    const i = overPart >= 0 ? overPart : picked >= 0 ? sub.pieces.findIndex((p) => p.obj === sub.anchors[picked]?.obj) : -1;
    sub.hover(i >= 0 ? sub.pieces[i].obj : null);
    dirty = true;
  };
  view.addEventListener("pointermove", (e) => {
    if (pointers.size || e.pointerType !== "mouse") return;
    const r = view.getBoundingClientRect();
    lxT = (e.clientX - r.left) / r.width - 0.5;
    lyT = (e.clientY - r.top) / r.height - 0.5;
    const i = partAt(e.clientX, e.clientY);
    if (i !== overPart) {
      overPart = i;
      view.classList.toggle("ex-point", spotOf(i) >= 0);
      lifted();
    }
    dirty = true;
  });
  view.addEventListener("pointerleave", () => {
    lxT = lyT = 0;
    overPart = -1;
    view.classList.remove("ex-point");
    lifted();
  });
  view.addEventListener("pointerdown", (e) => {
    if (document.documentElement.classList.contains("editing")) return;
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    dragged = false;
    downAt = performance.now();
    if (pointers.size === 2) {
      const [a, b] = Array.from(pointers.values());
      pinch = Math.hypot(a.x - b.x, a.y - b.y);
    }
    try {
      view.setPointerCapture(e.pointerId);
    } catch {
      /* capture is a nicety */
    }
    view.classList.add("grab");
    touched();
  });
  view.addEventListener("pointermove", (e) => {
    const p = pointers.get(e.pointerId);
    if (!p) return;
    const dx = e.clientX - p.x;
    const dy = e.clientY - p.y;
    p.x = e.clientX;
    p.y = e.clientY;
    if (pointers.size === 2) {
      const [a, b] = Array.from(pointers.values());
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      if (pinch > 0) zoomT = clamp(zoomT * (pinch / d), 0.45, 1.6);
      pinch = d;
    } else {
      const k = (Math.PI * 1.4) / Math.max(360, W);
      azT -= dx * k;
      tiltT = clamp(tiltT + dy * k * 0.8, -0.12, 1.2);
      vel = vel * 0.5 - (dx * k / 0.016) * 0.5;
      if (Math.abs(dx) + Math.abs(dy) > 2) dragged = true;
    }
    touched();
  });
  const release = (e: PointerEvent) => {
    const single = pointers.size === 1;
    pointers.delete(e.pointerId);
    pinch = 0;
    if (!pointers.size) view.classList.remove("grab");
    // A click (not a drag) on a numbered part opens its number; on another part, it bobs.
    if (e.type === "pointerup" && single && !dragged && performance.now() - downAt < 450) {
      const i = partAt(e.clientX, e.clientY);
      const n = spotOf(i);
      if (n >= 0) pick(picked === n ? -1 : n);
      else if (i >= 0 && !reduced) {
        sub.hover(sub.pieces[i].obj);
        dirty = true;
        setTimeout(lifted, 380);
      }
    }
  };
  view.addEventListener("pointerup", release);
  view.addEventListener("pointercancel", (e) => (release(e), (vel = 0)));
  // Double click (or double tap) opens it up or puts it back together.
  view.addEventListener("dblclick", () => setApart(apartT > 0.5 ? 0 : 1));
  view.addEventListener(
    "wheel",
    (e) => {
      if (!e.ctrlKey && !e.metaKey) return; // a plain wheel scrolls the page
      e.preventDefault();
      zoomT = clamp(zoomT * Math.exp(e.deltaY * 0.0015), 0.45, 1.6);
      touched();
    },
    { passive: false },
  );
  view.addEventListener("keydown", (e) => {
    const k = e.key;
    if (k === "ArrowLeft") azT += 0.35;
    else if (k === "ArrowRight") azT -= 0.35;
    else if (k === "ArrowUp") tiltT = clamp(tiltT + 0.18, -0.12, 1.2);
    else if (k === "ArrowDown") tiltT = clamp(tiltT - 0.18, -0.12, 1.2);
    else if (k === "+" || k === "=") zoomT = clamp(zoomT * 0.85, 0.45, 1.6);
    else if (k === "-" || k === "_") zoomT = clamp(zoomT / 0.85, 0.45, 1.6);
    else if (k === "0" || k === "Home") reset();
    else return;
    e.preventDefault();
    touched();
  });

  el.querySelector('[data-ex="in"]')?.addEventListener("click", () => ((zoomT = clamp(zoomT * 0.8, 0.45, 1.6)), touched()));
  el.querySelector('[data-ex="out"]')?.addEventListener("click", () => ((zoomT = clamp(zoomT / 0.8, 0.45, 1.6)), touched()));
  const reset = () => {
    azT = home.az + Math.round((azT - home.az) / (Math.PI * 2)) * Math.PI * 2;
    tiltT = home.tilt;
    zoomT = home.zoom;
    setApart(0);
    pick(-1);
    touched();
  };
  el.querySelector('[data-ex="reset"]')?.addEventListener("click", reset);
  auto?.addEventListener("click", () => {
    turning = !turning;
    auto.setAttribute("aria-pressed", String(turning));
    touched();
  });

  const setApart = (a: number) => {
    apartT = clamp(a);
    if (slider) slider.value = String(Math.round(apartT * 100));
    dirty = true;
  };
  slider?.addEventListener("input", () => {
    apartT = Number(slider.value) / 100;
    touched();
  });

  swatches.forEach((b, i) =>
    b.addEventListener("click", () => {
      swatches.forEach((x) => x.setAttribute("aria-checked", String(x === b)));
      const c = i === 0 ? null : (b.dataset.c ?? null);
      sub.paint(c);
      document.dispatchEvent(new CustomEvent("subject-paint", { detail: c }));
      touched();
    }),
  );

  // A part picked from its pin or its line: turn it to face the camera, move in a little and open
  // the subject up enough to see the part on its own.
  const at = new THREE.Vector3();
  const centre = new THREE.Vector3();
  const anchorAt = (i: number, out: THREE.Vector3) => {
    const a = sub.anchors[i];
    return a ? a.obj.localToWorld(out.copy(a.local)) : out.set(0, 0, 0);
  };
  const pick = (i: number) => {
    picked = i;
    goes.forEach((b, j) => b.setAttribute("aria-pressed", String(j === i)));
    pins.forEach((b, j) => b.classList.toggle("on", j === i));
    el.querySelectorAll(".ex-item").forEach((li, j) => li.classList.toggle("on", j === i));
    lifted();
    if (i < 0 || !sub.anchors[i]) return;
    // Where the part sits round the subject's axis, with the subject as it will be.
    const now = apartT;
    if (sub.splits && sub.anchors[i].obj !== sub.root.children[0]) setApart(Math.max(apartT, 0.45));
    sub.apart(apartT);
    sub.root.updateMatrixWorld(true);
    anchorAt(i, at);
    sub.root.worldToLocal(at);
    sub.apart(apart);
    if (now === apartT) dirty = true;
    const reach = Math.hypot(at.x, at.z);
    // The camera's turn that puts the part in front (the subject turns under it by its own angle).
    // A part near the middle is seen as well from any side, so the view stays where it is.
    const face = reach > radius * 0.35 ? Math.atan2(at.x, at.z) + sub.root.rotation.y : azT;
    azT = azT + ((((face - azT + Math.PI) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2)) - Math.PI;
    tiltT = clamp(Math.atan2(at.y - sub.size.y * 0.5, 3) + 0.25, -0.05, 0.9);
    zoomT = 0.78;
    turning = false;
    auto?.setAttribute("aria-pressed", "false");
    touched();
  };
  goes.forEach((b, i) => b.addEventListener("click", () => pick(picked === i ? -1 : i)));
  pins.forEach((b, i) => b.addEventListener("click", () => pick(picked === i ? -1 : i)));

  const look = new THREE.Vector3();
  const toCam = new THREE.Vector3();
  const draw = (t: number, dt: number) => {
    const a = ease(apart);
    sub.apart(a);
    sub.life(reduced ? 0 : t, dt);
    look.lerpVectors(whole.mid, opened.mid, a);
    look.x = look.z = 0;
    const d = (whole.r + (opened.r - whole.r) * a) * fitK * zoom;
    camera.position.set(Math.sin(az) * Math.cos(tilt) * d, look.y + Math.sin(tilt) * d, Math.cos(az) * Math.cos(tilt) * d);
    camera.lookAt(look);
    (shadow.material as THREE.MeshBasicMaterial).opacity = 1 - a * 0.55;
    renderer.render(scene, camera);
    // The pins follow their parts; a part round the back dims its pin.
    sub.root.updateMatrixWorld(true);
    centre.set(0, look.y, 0);
    toCam.copy(camera.position).sub(centre).normalize();
    pins.forEach((pin, i) => {
      if (!sub.anchors[i]) return void (pin.hidden = true);
      anchorAt(i, at);
      const facing = at.clone().sub(centre).setY(0);
      const back = facing.length() > radius * 0.12 && facing.normalize().dot(toCam.clone().setY(0).normalize()) < -0.15;
      at.project(camera);
      const x = (at.x * 0.5 + 0.5) * W;
      const y = (-at.y * 0.5 + 0.5) * H;
      pin.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`;
      pin.classList.toggle("back", back);
    });
  };

  let lit = 9;
  let prev = performance.now();
  const loop = (now: number) => {
    requestAnimationFrame(loop);
    const dt = Math.min(0.1, (now - prev) / 1000);
    prev = now;
    if (!on || document.hidden) return;
    idle += dt;
    if (!pointers.size) {
      azT += vel * dt;
      vel *= Math.exp(-3 * dt);
      if (turning && idle > 2.5 && picked < 0) azT += dt * 0.32;
    }
    const k = reduced ? 1 : damp(7, dt);
    const moving =
      Math.abs(azT - az) > 1e-4 ||
      Math.abs(tiltT - tilt) > 1e-4 ||
      Math.abs(zoomT - zoom) > 1e-4 ||
      Math.abs(apartT - apart) > 1e-4 ||
      Math.abs(vel) > 1e-3 ||
      Math.abs(lxT - lx) > 1e-3 ||
      Math.abs(lyT - ly) > 1e-3 ||
      sub.pieces.some((p) => Math.abs(p.lift - p.liftT) > 1e-3);
    if (!moving && !dirty && !(turning && idle > 2.5) && !(sub.animated && !reduced)) return;
    az += (azT - az) * k;
    tilt += (tiltT - tilt) * k;
    zoom += (zoomT - zoom) * k;
    apart += (apartT - apart) * (reduced ? 1 : damp(4.5, dt));
    sub.tick(dt);
    // The key light leans with the turn and toward the pointer, so the highlights and the
    // shadow travel over the surface.
    lx += (lxT - lx) * (reduced ? 1 : damp(5, dt));
    ly += (lyT - ly) * (reduced ? 1 : damp(5, dt));
    key.position.set(-3 * Math.cos(az * 0.3) - 1 + lx * 6, 5 - ly * 2.4, 4);
    const glow = Math.sin(az) * 0.08;
    if (Math.abs(glow - lit) > 0.004) paint((lit = glow), -tilt * 0.05);
    draw(now / 1000, dt);
    dirty = false;
  };
  requestAnimationFrame(loop);
}
