import Lenis from "lenis";
import { films } from "./film";
import { backdrop, type Backdrop } from "./shader";

// The motion runtime every generated site ships with (public/engine/runtime.js, built by
// scripts/build-engine.mjs). It reads data attributes written by engine/render.ts:
//   data-split    words rise into place when the element enters
//   data-reveal   fades and un-blurs in, delayed by --d
//   data-clip     opens from an inset rounded frame
//   data-scrub    words light up one by one with the scroll
//   data-count    numbers count up
//   data-magnetic buttons lean toward the pointer
//   data-spot     cards light up under the pointer
//   data-hero     sets --hp (0 to 1) as the opening scrolls away
//   data-pin      a pinned scene: sets --p and switches its steps
//   data-backdrop a WebGL backdrop (shader.ts)
//   data-model    a 3D object; loads model.js (three.js) beside this file
//   data-vfilm    a pinned clip whose time follows the scroll (film.ts)
// With reduced motion everything shows at once and nothing moves.

const html = document.documentElement;
// model.js (three.js and the 3D object) sits next to this file and loads only when needed.
const here = (document.currentScript as HTMLScriptElement | null)?.src ?? "";
const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
const fine = matchMedia("(pointer: fine)").matches;
const phone = innerWidth < 760;

/** Wraps each word of an element's text in <span class=w><i>, keeping inner markup such as <em>. */
function splitWords(el: Element, scrub = false) {
  let i = 0;
  const walk = (node: Node) => {
    for (const child of Array.from(node.childNodes)) {
      if (child.nodeType === 3) {
        const parts = (child.textContent ?? "").split(/(\s+)/);
        const frag = document.createDocumentFragment();
        for (const part of parts) {
          if (!part) continue;
          if (/^\s+$/.test(part)) {
            frag.appendChild(document.createTextNode(" "));
            continue;
          }
          const w = document.createElement("span");
          w.className = "w";
          if (scrub) w.textContent = part;
          else {
            const inner = document.createElement("i");
            inner.textContent = part;
            w.appendChild(inner);
          }
          w.style.setProperty("--i", String(i++));
          frag.appendChild(w);
        }
        child.replaceWith(frag);
      } else if (child.nodeType === 1 && !(child as Element).classList.contains("blob")) walk(child);
    }
  };
  walk(el);
}

function boot() {
  document.querySelectorAll("[data-split]").forEach((el) => splitWords(el));
  document.querySelectorAll("[data-scrub]").forEach((el) => splitWords(el, true));

  // Entrances
  const io = new IntersectionObserver(
    (entries) => {
      for (const e of entries)
        if (e.isIntersecting) {
          e.target.classList.add("in");
          io.unobserve(e.target);
        }
    },
    { rootMargin: "0px 0px -8% 0px", threshold: 0.12 },
  );
  document.querySelectorAll("[data-split],[data-reveal],[data-clip]").forEach((el) => io.observe(el));

  // Counters
  const counted = new IntersectionObserver((entries) => {
    for (const e of entries) {
      if (!e.isIntersecting) continue;
      counted.unobserve(e.target);
      const el = e.target as HTMLElement;
      const end = parseFloat(el.dataset.count ?? "0");
      const dec = (el.dataset.count ?? "").split(".")[1]?.length ?? 0;
      if (reduced) continue;
      const t0 = performance.now();
      const step = (t: number) => {
        const k = Math.min(1, (t - t0) / 1600);
        const v = end * (1 - Math.pow(1 - k, 4));
        el.textContent = v.toFixed(dec);
        if (k < 1) requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    }
  }, { threshold: 0.6 });
  document.querySelectorAll<HTMLElement>("[data-count]").forEach((el) => counted.observe(el));

  // Smooth scroll
  let lenis: Lenis | null = null;
  if (!reduced) {
    lenis = new Lenis({ duration: 1.15, easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)), smoothWheel: true });
    document.querySelectorAll<HTMLAnchorElement>('a[href^="#"]').forEach((a) =>
      a.addEventListener("click", (ev) => {
        const id = a.getAttribute("href")!;
        const target = id === "#top" ? 0 : (document.querySelector(id) as HTMLElement | null);
        if (target === null) return;
        ev.preventDefault();
        lenis!.scrollTo(target as HTMLElement | number, { offset: 0, duration: 1.6 });
      }),
    );
  }

  // Pointer
  const mouse: [number, number] = [0.5, 0.4];
  const eased: [number, number] = [0.5, 0.4];
  addEventListener("pointermove", (e) => {
    mouse[0] = e.clientX / innerWidth;
    mouse[1] = e.clientY / innerHeight;
  }, { passive: true });

  if (fine && !reduced) {
    document.querySelectorAll<HTMLElement>("[data-magnetic]").forEach((el) => {
      el.addEventListener("pointermove", (e) => {
        const r = el.getBoundingClientRect();
        el.style.transform = `translate(${(e.clientX - r.left - r.width / 2) * 0.25}px,${(e.clientY - r.top - r.height / 2) * 0.35}px)`;
      });
      el.addEventListener("pointerleave", () => (el.style.transform = ""));
    });
    document.querySelectorAll<HTMLElement>("[data-spot]").forEach((el) =>
      el.addEventListener("pointermove", (e) => {
        const r = el.getBoundingClientRect();
        el.style.setProperty("--mx", e.clientX - r.left + "px");
        el.style.setProperty("--my", e.clientY - r.top + "px");
      }),
    );
  }

  // Backdrops
  const scale = phone ? 0.45 : 0.6;
  const drops: { el: HTMLCanvasElement; b: Backdrop; cover: HTMLElement | null }[] = [];
  const seen = new IntersectionObserver((entries) => {
    for (const e of entries) {
      const d = drops.find((x) => x.el === e.target);
      if (d) d.b.visible = e.isIntersecting;
    }
  });
  document.querySelectorAll<HTMLCanvasElement>("canvas[data-backdrop]").forEach((el) => {
    const b = backdrop(el, scale);
    if (!b) {
      el.style.background = `radial-gradient(80% 70% at 50% 40%, ${(el.dataset.colors ?? "").split(",")[2] ?? "#444"}55, ${(el.dataset.colors ?? "").split(",")[0] ?? "#000"})`;
      return;
    }
    drops.push({ el, b, cover: "standby" in el.dataset ? el.parentElement!.querySelector<HTMLElement>("img,video") : null });
    seen.observe(el);
    b.frame(0, mouse, 0);
  });

  // Scroll films (film.ts)
  films();

  // A 3D object in the opening: fetch three.js only now.
  if (document.querySelector("canvas[data-model]") && here) {
    const sc = document.createElement("script");
    sc.src = here.replace(/runtime\.js(\?.*)?$/, "model.js");
    sc.async = true;
    document.body.appendChild(sc);
  }

  // Scroll-linked state
  const hero = document.querySelector<HTMLElement>("[data-hero]");
  const pins = Array.from(document.querySelectorAll<HTMLElement>("[data-pin]"));
  const rows = Array.from(document.querySelectorAll<HTMLElement>("[data-hscroll]")).map((el) => ({ el, track: el.querySelector<HTMLElement>(".hs-track") }));
  const measure = () => rows.forEach(({ el, track }) => track && el.style.setProperty("--hs-shift", Math.max(0, track.scrollWidth - innerWidth + 40) + "px"));
  measure();
  addEventListener("resize", measure);
  const scrubs = Array.from(document.querySelectorAll<HTMLElement>("[data-scrub]")).map((el) => ({ el, words: Array.from(el.querySelectorAll<HTMLElement>(".w")) }));
  const foot = document.querySelector<HTMLElement>("[data-foot]");
  const nav = document.querySelector<HTMLElement>(".nav");
  const drift = Array.from(document.querySelectorAll<HTMLElement>("[data-drift]"));
  let lastY = 0;

  const onScroll = () => {
    const y = scrollY;
    const vh = innerHeight;
    if (hero) hero.style.setProperty("--hp", Math.min(1, Math.max(0, y / (hero.offsetHeight * 0.9))).toFixed(4));
    for (const pin of pins) {
      const r = pin.getBoundingClientRect();
      const p = Math.min(1, Math.max(0, -r.top / Math.max(1, r.height - vh)));
      pin.style.setProperty("--p", p.toFixed(4));
      const n = Number(pin.dataset.steps ?? 1);
      const idx = Math.min(n - 1, Math.floor(p * n * 0.999));
      pin.querySelectorAll(".steps li").forEach((li, i) => li.classList.toggle("on", i === idx));
      pin.querySelectorAll(".slide").forEach((s, i) => s.classList.toggle("on", i === idx));
    }
    for (const { el } of rows) {
      const r = el.getBoundingClientRect();
      el.style.setProperty("--p", Math.min(1, Math.max(0, -r.top / Math.max(1, r.height - vh))).toFixed(4));
    }
    for (const { el, words } of scrubs) {
      const r = el.getBoundingClientRect();
      const p = Math.min(1, Math.max(0, (vh * 0.85 - r.top) / (vh * 0.6 + r.height * 0.4)));
      const lit = Math.round(p * words.length);
      words.forEach((w, i) => w.classList.toggle("on", i < lit));
    }
    if (foot) {
      const r = foot.getBoundingClientRect();
      foot.style.setProperty("--fp", Math.min(1, Math.max(0, (vh - r.top) / r.height)).toFixed(3));
    }
    if (nav) nav.classList.toggle("hide", y > lastY && y > vh * 0.8);
    lastY = y;
  };
  if (reduced) {
    scrubs.forEach(({ words }) => words.forEach((w) => w.classList.add("on")));
    pins.forEach((p) => p.style.setProperty("--p", "0"));
  }
  addEventListener("scroll", onScroll, { passive: true });
  onScroll();

  // One loop for everything
  const t0 = performance.now();
  const tick = (now: number) => {
    lenis?.raf(now);
    eased[0] += (mouse[0] - eased[0]) * 0.05;
    eased[1] += (mouse[1] - eased[1]) * 0.05;
    const sc = Math.min(1, scrollY / innerHeight);
    // A backdrop under a loaded picture has nothing to show, so it rests.
    if (!document.hidden) for (const d of drops) if (d.b.visible && !(d.cover?.isConnected && d.cover.classList.contains("ok"))) d.b.frame(now - t0, eased, sc);
    if (!reduced) for (const img of drift) img.style.transform = `scale(1.08) translate(${(eased[0] - 0.5) * -14}px,${(eased[1] - 0.5) * -10}px)`;
    if (!reduced) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);

  // The opening plays once fonts are in, so words never jump.
  const go = () => {
    html.classList.add("ready");
    const h = document.querySelector("[data-hero]");
    h?.querySelectorAll("[data-split],[data-reveal],[data-clip]").forEach((el) => el.classList.add("in"));
  };
  const fonts = (document as Document & { fonts?: FontFaceSet }).fonts;
  if (fonts?.ready) Promise.race([fonts.ready, new Promise((r) => setTimeout(r, 1200))]).then(() => requestAnimationFrame(go));
  else go();

  // The builder's preview: a fresh layout pass, and edit mode, where words are typed in place and
  // photographs are swapped with a click. Edits go back to the builder as spec paths.
  const toText = (el: HTMLElement) => {
    const c = el.cloneNode(true) as HTMLElement;
    c.querySelectorAll("em.acc").forEach((em) => em.replaceWith("*" + (em.textContent ?? "") + "*"));
    return (c.textContent ?? "").replace(/\s+/g, " ").replace(/\*\s*\*/g, "").trim();
  };
  const post = (msg: unknown) => parent !== window && parent.postMessage(msg, "*");
  const setEditing = (on: boolean) => {
    html.classList.toggle("editing", on);
    document.querySelectorAll<HTMLElement>("[data-k]").forEach((el) => {
      if (on) el.setAttribute("contenteditable", "true");
      else el.removeAttribute("contenteditable");
    });
    if (on) {
      document.querySelectorAll("[data-split],[data-reveal],[data-clip]").forEach((el) => el.classList.add("in"));
      scrubs.forEach(({ words }) => words.forEach((w) => w.classList.add("on")));
    }
  };
  document.addEventListener("input", (e) => {
    const el = (e.target as HTMLElement).closest<HTMLElement>("[data-k]");
    if (el && html.classList.contains("editing")) post({ type: "engine-text", key: el.dataset.k, value: toText(el) });
  });
  document.addEventListener("click", (e) => {
    if (!html.classList.contains("editing")) return;
    const t = e.target as HTMLElement;
    if (t.closest("a")) e.preventDefault();
    const slot = t.closest<HTMLElement>("[data-slot]");
    if (slot && !t.closest("[data-k]")) post({ type: "engine-photo", slot: slot.dataset.slot });
  }, true);
  document.addEventListener("keydown", (e) => {
    if (e.key === "Enter" && (e.target as HTMLElement).closest?.("[data-k]")) {
      e.preventDefault();
      (e.target as HTMLElement).blur();
    }
  });
  addEventListener("message", (e) => {
    if (!e.data) return;
    if (e.data.type === "engine-refresh") onScroll();
    if (e.data.type === "engine-edit") setEditing(!!e.data.on);
    if (e.data.type === "engine-scroll") scrollTo(0, Number(e.data.y) || 0);
  });
  addEventListener("scroll", () => post({ type: "engine-at", y: scrollY }), { passive: true });
  post({ type: "engine-ready" });
}

if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
else boot();
