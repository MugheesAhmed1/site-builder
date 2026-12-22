// The 3D studio film: when a site has no film of its own yet, its subject (one of ours, built in
// runtime/forms.ts, or the person's own 3D model) is shown here in real time (three.js) and shot
// like a product film on a seamless studio backdrop in the site's colours. Like runtime/reel.ts it
// is a pure function of the opening's scroll progress (--hp, smoothed):
//
//   0 .. .10   scene 1: the subject, three-quarter view, beside the headline
//   .10 .. .45 move 1: it turns and comes apart into an exploded view, particles burst out
//   .45 .. .55 scene 2: held apart, centred under the headline and numbers
//   .55 .. .90 move 2: it turns on and puts itself back together
//   .90 .. 1   scene 3: whole again, beside the price and buttons
//
// On top of the film it is the visitor's to play with: drag (or swipe) sideways to turn it, with
// a throw that carries on and settles back into the film; tap it and it squashes, spins, hops and
// throws out a puff of its bits. A small hint says so until the first turn.
//
// It answers the page too: it leans after the pointer and the key light follows it (so highlights
// and the shadow move), the part under the pointer lifts, a fast scroll makes it wobble on a
// spring, it turns to look at a button the pointer comes to rest on, the page's main button sets
// off its spin, and a colourway picked in the 3D explorer section recolours it here too. Between
// all that it lives a little on its own (forms.ts live and fx: a record turns, steam rises).
//
// Loaded on demand (public/engine/studio.js) by the runtime when the page has a 3D opening or a 3D
// explorer section (runtime/explore.ts, started from here too).
import * as THREE from "three";
import { openAt } from "./frames";
import { TAU, clamp, ease, seg } from "./forms";
import { explore } from "./explore";
import { bitGeometry, makeRenderer, makeShadow, makeStage, palette, subjectFor } from "./subject";

const html = document.documentElement;

async function start() {
  const host = document.querySelector<HTMLElement>("[data-studio]");
  const hero = host?.closest<HTMLElement>("[data-hero]");
  if (!host || !hero) return;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const phone = innerWidth < 760;
  const id = host.dataset.studio ?? "any";
  const pal = palette();
  const renderer = makeRenderer(pal, phone);
  // No WebGL: the page stops waiting for the subject (runtime/index.ts) and keeps its backdrops.
  if (!renderer) return hero.classList.add("studio-none");
  const canvas = renderer.domElement;
  const { scene, paint, back, aim } = makeStage(renderer, pal, phone);
  const sub = await subjectFor(host, id);
  host.append(canvas);
  scene.add(sub.root, sub.fx);
  const size = sub.size;

  // A soft shadow where it stands, fading as it comes apart.
  const blob = makeShadow(Math.max(size.x, size.z) * 1.5 + 0.6);
  scene.add(blob);

  // Its bits (beans, petals, drops, sparks: forms.ts bits) burst out with the first move and
  // settle back with the second, tumbling as they go, in its colours and the site's first pop.
  const N = phone ? 40 : 70;
  const dust = new THREE.InstancedMesh(bitGeometry(sub.bits), new THREE.MeshPhysicalMaterial({ roughness: 0.3, clearcoat: 1 }), N);
  const from: THREE.Vector3[] = [];
  const to: THREE.Vector3[] = [];
  const tumble: THREE.Vector3[] = [];
  const cols = [...sub.dust, pal.pop[0]].map((c) => new THREE.Color(c));
  for (let i = 0; i < N; i++) {
    const u = Math.random() * 2 - 1;
    const a = Math.random() * TAU;
    const r = 1.4 + Math.random() * 1.6;
    const s = Math.sqrt(1 - u * u);
    from.push(new THREE.Vector3((Math.random() - 0.5) * 0.4, 0.6 + Math.random() * 0.9, (Math.random() - 0.5) * 0.4));
    to.push(new THREE.Vector3(s * Math.cos(a) * r, 1.1 + u * r * 0.7, s * Math.sin(a) * r));
    tumble.push(new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize());
    dust.setColorAt(i, cols[i % 5 === 4 ? 2 : i % 2]);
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
      const wide = (Math.max(size.x, size.z) * 1.1 * fill0 * hh) / 2.1 / (host.clientWidth || W);
      gaps.push([clamp(mid / hh - 0.5, -0.4, 0.4), clamp(Math.min((0.72 * Math.max(0, room)) / hh / fill0, 0.86 / wide), 0.4, 1.3)]);
    });
  };
  const measure = () => {
    measureGaps();
    if (!box || !frames.includes("F")) return;
    const bw = box.offsetWidth || W;
    const bh = box.offsetHeight || H;
    // A layout with words inside its frame stands the subject off the frame's middle, and smaller
    // (data-box: a share of the frame's width, a size, and on phones, where the words take the
    // frame's lower part, a share of its height), so the two never overlap.
    const [dx, dk, dy] = (host.dataset.box ?? "").split(",").map(Number);
    bWhere = (box.offsetLeft + bw / 2 + (phone ? 0 : dx || 0) * bw - W / 2) / W;
    bUp = (box.offsetTop + bh / 2 + (phone ? dy || 0 : 0) * bh - H / 2) / H;
    // Fits the box: the subject stands about two thirds of the box's height (a little more in a
    // wide, short box such as a horizon or an app window), whatever the screen.
    bK = clamp(((bw > bh * 1.4 ? 0.7 : 0.62) * Math.min(bh, bw * 0.8) * (phone ? 1 : dk || 1)) / H / fill0, 0.2, 1.4);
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
  const hover = matchMedia("(hover: hover)").matches && !reduced;
  if (hover)
    addEventListener("pointermove", (e) => {
      tx = e.clientX / innerWidth - 0.5;
      ty = e.clientY / innerHeight - 0.5;
    });
  // A spring the scroll's speed and the page's buttons kick: it wobbles forward and back and
  // settles. And a turn toward a button the pointer rests on, easing away again.
  let wob = 0;
  let wv = 0;
  let nudge = 0;
  let nudgeT = 0;
  let kick = 0;
  let prevPd = pd;
  let painted = -1;
  let on = true;
  new IntersectionObserver(([e]) => (on = e.isIntersecting)).observe(host);

  // The visitor's own turn: a drag sideways turns it (a throw carries on and slows), and once left
  // alone it settles back to the film's own angle by the shortest way round. A tap on it spins it
  // once and hops it. Vertical moves stay the page's scroll (touch-action: pan-y in the CSS).
  let spin = 0;
  let vel = 0;
  let still = 9;
  let pop = -1;
  let down: { x: number; y: number; id: number; t: number; last: number } | null = null;
  let dragging = false;
  const ray = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  /** The part of the subject at a point on the screen, or null. */
  const hitAt = (x: number, y: number) => {
    const r = canvas.getBoundingClientRect();
    ndc.set(((x - r.left) / r.width) * 2 - 1, -((y - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    return ray.intersectObject(sub.root, true)[0]?.object ?? null;
  };
  const hits = (x: number, y: number) => !!hitAt(x, y);
  const hint = document.createElement("p");
  hint.className = "st-hint";
  hint.setAttribute("aria-hidden", "true");
  hint.innerHTML = `<i></i>${phone ? "Swipe" : "Drag"} to turn it`;
  pinEl.append(hint);
  const busy = (t: EventTarget | null) => !!(t as Element | null)?.closest?.("a,button,input,textarea,select,label,summary,[contenteditable],.nav");
  hero.addEventListener("pointerdown", (e) => {
    if (e.button !== 0 || html.classList.contains("editing") || busy(e.target)) return;
    down = { x: e.clientX, y: e.clientY, id: e.pointerId, t: performance.now(), last: e.clientX };
  });
  addEventListener("pointermove", (e) => {
    if (down && e.pointerId === down.id) {
      const dx = e.clientX - down.x;
      if (!dragging && Math.abs(dx) > 8 && Math.abs(dx) > Math.abs(e.clientY - down.y) * 1.2) {
        dragging = true;
        html.classList.add("st-dragging");
        hint.classList.add("gone");
      }
      if (dragging) {
        const d = ((e.clientX - down.last) / Math.max(320, W)) * TAU * 0.8;
        spin += d;
        vel = vel * 0.6 + (d / 0.016) * 0.4;
        still = 0;
      }
      down.last = e.clientX;
      return;
    }
    // With a mouse, the hand shows over the subject itself, and the part under it lifts.
    if (!down && e.pointerType === "mouse" && on && painted >= 0) {
      const hit = busy(e.target) ? null : hitAt(e.clientX, e.clientY);
      hero.classList.toggle("st-over", !!hit);
      sub.hover(hit);
    }
  });
  hero.addEventListener("pointerleave", () => sub.hover(null));
  // The page's own buttons: resting on one turns it to look; the main button sets off its spin.
  if (!reduced) {
    let over: Element | null = null;
    document.addEventListener("pointerover", (e) => {
      const b = (e.target as Element | null)?.closest?.(".btn, .cta a, .nav a, .nav-links a");
      if (b === over) return;
      over = b ?? null;
      if (!b || !on) return;
      const r = b.getBoundingClientRect();
      nudgeT = clamp((r.left + r.width / 2) / innerWidth - 0.5, -0.5, 0.5) * 0.9;
      wv += 1.4;
    });
    document.addEventListener("click", (e) => {
      if (on && (e.target as Element | null)?.closest?.(".btn-primary")) {
        pop = 0;
        kick = 1;
      }
    });
  }
  // A colourway picked in the 3D explorer section recolours the subject here too.
  document.addEventListener("subject-paint", (e) => sub.paint((e as CustomEvent<string | null>).detail ?? null));
  const up = (e: PointerEvent) => {
    if (!down || e.pointerId !== down.id) return;
    const tap = !dragging && performance.now() - down.t < 400 && Math.hypot(e.clientX - down.x, e.clientY - down.y) < 8;
    if (tap && !reduced && hits(e.clientX, e.clientY)) {
      pop = 0;
      kick = 1;
      hint.classList.add("gone");
    }
    if (dragging) html.classList.remove("st-dragging");
    dragging = false;
    down = null;
  };
  addEventListener("pointerup", up);
  addEventListener("pointercancel", (e) => {
    if (down && e.pointerId === down.id) up(e);
    vel = 0;
  });

  const draw = (t: number, dt: number) => {
    const e1 = ease(seg(pd, 0.1, 0.45));
    const e2 = ease(seg(pd, 0.55, 0.9));
    const apart = ease(seg(pd, 0.12, 0.42)) * (1 - ease(seg(pd, 0.57, 0.88)));
    // The visitor's turn: thrown on, then home to the film's angle once left alone.
    if (!dragging) {
      spin += vel * dt;
      vel *= Math.exp(-3.2 * dt);
      if (Math.abs(vel) < 0.05) still += dt;
      if (still > 2.2) spin += (Math.round(spin / TAU) * TAU - spin) * (1 - Math.exp(-2.4 * dt));
    }
    let hop = 0;
    let whirl = 0;
    let squash = 0;
    if (pop >= 0) {
      pop = Math.min(1, pop + dt / 1.05);
      // A crouch before it leaves the floor and a squash as it lands, a stretch in the air.
      const p = clamp((pop - 0.1) / 0.9);
      whirl = ease(p) * TAU;
      hop = Math.sin(Math.PI * Math.min(1, p * 1.12)) * 0.34;
      squash = pop < 0.1 ? Math.sin((pop / 0.1) * Math.PI) * 0.12 : p > 0.86 ? Math.sin(((p - 0.86) / 0.14) * Math.PI) * 0.09 : -Math.sin(((p) / 0.86) * Math.PI) * 0.04;
      if (pop >= 1) pop = -1;
    }
    // The scroll's speed and the buttons kick a spring: it rocks forward and back, and settles.
    wv += (-wob * 90 - wv * 11) * dt;
    wob += wv * dt;
    nudge += (nudgeT - nudge) * (1 - Math.exp(-4 * dt));
    nudgeT *= Math.exp(-0.9 * dt);
    kick *= Math.exp(-2.2 * dt);
    // Turn: three-quarter, round through the first move, all the way round by the end; it leans
    // after the pointer and toward a button the pointer rests on.
    sub.root.rotation.set(my * 0.14 + wob * 0.35, -0.55 + e1 * Math.PI * 0.85 + e2 * Math.PI * 1.15 + mx * 0.3 + nudge + spin + whirl, -mx * 0.05);
    sub.root.scale.set(1 + squash * 0.6, 1 - squash, 1 + squash * 0.6);
    sub.apart(apart);
    sub.tick(dt);
    sub.root.position.y = (reduced ? 0 : Math.sin(t * 0.0011) * 0.025) + hop;
    sub.life(reduced ? 0 : t / 1000, dt);
    if (hover) aim(mx, my);
    (blob.material as THREE.MeshBasicMaterial).opacity = (1 - apart * 0.6) * (1 - hop * 1.4);
    // Particles: out with the first move, round and home with the second (and out in a puff
    // when it is tapped), tumbling.
    const burst = ease(seg(pd, 0.1, 0.4));
    const home = ease(seg(pd, 0.58, 0.86));
    const out = Math.max(burst * (1 - home), kick * 0.75);
    for (let i = 0; i < N; i++) {
      v.copy(from[i]).lerp(to[i], out);
      const a = t * 0.00012 * (i % 2 ? 1 : -1) + pd * 2;
      const c = Math.cos(a);
      const s = Math.sin(a);
      v.set(v.x * c - v.z * s, v.y + (reduced ? 0 : Math.sin(t * 0.001 + i) * 0.03 * burst), v.x * s + v.z * c);
      const k = Math.max(Math.min(burst, 1 - home), kick) * (0.6 + (i % 5) * 0.2);
      q.setFromAxisAngle(tumble[i], (reduced ? 0 : t * 0.0015 * (1 + (i % 3))) + i + pd * 6);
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
    // The scroll film (runtime/reel.ts) already smooths --hp, and the frame and the words follow
    // that same value: the subject takes it as it is, so it never drifts against them.
    const k = reduced || hero.classList.contains("reel") ? 1 : 1 - Math.exp(-6 * dt);
    pd += (hp - pd) * k;
    mx += (tx - mx) * (1 - Math.exp(-3 * dt));
    my += (ty - my) * (1 - Math.exp(-3 * dt));
    if (hp > 0.12) hint.classList.add("gone");
    // The scroll's speed kicks the wobble spring (progress a second; a hard flick is about 2).
    if (dt > 0 && !reduced) wv += clamp((pd - prevPd) / dt, -3, 3) * dt * 26;
    prevPd = pd;
    // The visitor is playing with it: draw every frame until it has settled.
    const playing = dragging || pop >= 0 || Math.abs(vel) > 0.01 || Math.abs(spin - Math.round(spin / TAU) * TAU) > 1e-3 || Math.abs(wv) > 0.01 || kick > 0.01;
    // With reduced motion, draw only when the scroll moves. On phones at rest, every other frame
    // is enough for the slow idle drift, and saves the battery.
    if (!playing && reduced && Math.abs(pd - painted) < 1e-4) return;
    if (!playing && phone && Math.abs(hp - pd) < 1e-4 && ++rest % 2) return;
    draw(now - t0, dt);
    painted = pd;
    if (!hero.classList.contains("studio-on")) hero.classList.add("studio-on");
  };
  requestAnimationFrame(loop);
}

function boot() {
  // Whatever goes wrong, the page stops waiting for the subject.
  start().catch(() => document.querySelector("[data-studio]")?.closest("[data-hero]")?.classList.add("studio-none"));
  // The 3D explorer sections start when they come near the screen.
  const near = new IntersectionObserver(
    (entries) =>
      entries.forEach((e) => {
        if (!e.isIntersecting) return;
        near.unobserve(e.target);
        explore(e.target as HTMLElement);
      }),
    { rootMargin: "100% 0px" },
  );
  document.querySelectorAll<HTMLElement>("[data-explore]").forEach((el) => near.observe(el));
}

if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
else boot();
