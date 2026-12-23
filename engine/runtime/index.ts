import Lenis from "lenis";
import { navBoot } from "./nav";
import { films, type Film } from "./film";
import { reel } from "./reel";
import { backdrop, type Backdrop } from "./shader";

// The motion runtime every generated site ships with (public/engine/runtime.js, built by
// scripts/build-engine.mjs). It reads data attributes written by engine/render.ts:
//   data-split    words rise into place when the element enters
//   data-reveal   fades and un-blurs in, delayed by --d
//   data-clip     opens from an inset rounded frame
//   data-scrub    words light up one by one with the scroll
//   data-count    numbers count up
//   data-magnetic buttons lean toward the pointer (eased, with the label leaning further)
//   data-spot     cards light up under the pointer
//   data-tilt     cards lean towards the pointer in 3D, with a glare (the most they lean, in degrees)
//   data-explore  a 3D explorer section: loads the 3D runtime (studio.js, runtime/explore.ts)
//   data-hero     sets --hp (0 to 1) as the opening scrolls away
//   data-pinned   on the opening: it holds the screen and --hp runs while it does (--he eased)
//   data-late     inside the opening: shows (and its words enter) once --hp passes its value
//   data-sticky   features beside a sticky picture: the item at the middle takes it over
//   data-fit      a one-line title that shrinks to its width once the font is in
//   data-clock    the visitor's time, kept current
//   data-pin      a pinned scene: sets --p and switches its steps
//   data-hscroll  a pinned row that slides sideways: sets --p
//   data-backdrop a WebGL backdrop (shader.ts)
//   data-vfilm    a pinned clip that plays by itself; the scroll moves its words and camera (film.ts)
//   .marquee      runs on its own and speeds up (and turns round) with the scroll
// With reduced motion everything shows at once and nothing moves.
//
// One loop drives everything. Positions of the scroll-linked sections are measured once (and
// again on resize, font load or a change of page height), so a frame only does arithmetic on the
// scroll position and writes a style when its value actually changed: no layout reads per frame.

const html = document.documentElement;
// Where this script came from: the 3D studio film (studio.js) sits beside it.
const self = (document.currentScript as HTMLScriptElement | null)?.src ?? "";
const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
const fine = matchMedia("(hover: hover) and (pointer: fine)").matches;
const phone = innerWidth < 760;
const clamp = (v: number, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
/** Frame-rate independent easing: the share of the gap to close this frame. */
const damp = (rate: number, dt: number) => 1 - Math.exp(-rate * dt);


/** Writes a style property only when its text changed. */
const last = new WeakMap<HTMLElement, Record<string, string>>();
function put(el: HTMLElement, prop: string, value: string) {
  let m = last.get(el);
  if (!m) last.set(el, (m = {}));
  if (m[prop] === value) return;
  m[prop] = value;
  if (prop.startsWith("--")) el.style.setProperty(prop, value);
  else (el.style as unknown as Record<string, string>)[prop] = value;
}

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
          // Long lines stop adding delay after a dozen words, so the last word is never late.
          w.style.setProperty("--i", String(Math.min(i++, 12)));
          frag.appendChild(w);
        }
        child.replaceWith(frag);
      } else if (child.nodeType === 1 && !(child as Element).classList.contains("blob")) walk(child);
    }
  };
  walk(el);
}

function boot() {
  // The phone menu, the marked nav link, the timeline's line, panels, the scene list (nav.ts).
  navBoot({ reduced });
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
  // Words in a late part of the opening enter when the scroll reaches it, not when it loads.
  const entering = (root: ParentNode = document) =>
    Array.from(root.querySelectorAll<HTMLElement>("[data-split],[data-reveal],[data-clip]")).filter((el) => !el.closest("[data-late]"));
  entering().forEach((el) => io.observe(el));

  // Counters: ease out over a time that grows a little with the number's size.
  const counted = new IntersectionObserver(
    (entries) => {
      for (const e of entries) {
        if (!e.isIntersecting) continue;
        counted.unobserve(e.target);
        const el = e.target as HTMLElement;
        const end = parseFloat(el.dataset.count ?? "0");
        const dec = (el.dataset.count ?? "").split(".")[1]?.length ?? 0;
        if (reduced || !isFinite(end)) continue;
        const span = 1100 + Math.min(900, Math.log10(Math.max(10, end)) * 220);
        const t0 = performance.now();
        const step = (t: number) => {
          const k = Math.min(1, (t - t0) / span);
          el.textContent = (end * (1 - Math.pow(1 - k, 4))).toFixed(dec);
          if (k < 1) requestAnimationFrame(step);
        };
        el.textContent = (0).toFixed(dec);
        requestAnimationFrame(step);
      }
    },
    { threshold: 0.6 },
  );
  // The scroll film counts its own numbers when its second scene arrives.
  document.querySelectorAll<HTMLElement>("[data-count]").forEach((el) => el.closest(".hero-film") || counted.observe(el));

  // Smooth scroll. lerp keeps the wheel responsive (each frame closes a tenth of the gap) instead
  // of a fixed-length glide; touch keeps the phone's own scrolling.
  let lenis: Lenis | null = null;
  if (!reduced) {
    lenis = new Lenis({ lerp: 0.1, wheelMultiplier: 1, smoothWheel: true });
    const glide = (t: number) => (t < 0.5 ? 8 * t ** 4 : 1 - (-2 * t + 2) ** 4 / 2);
    document.querySelectorAll<HTMLAnchorElement>('a[href^="#"]').forEach((a) =>
      a.addEventListener("click", (ev) => {
        if (html.classList.contains("editing")) return;
        const id = a.getAttribute("href")!;
        const target = id === "#top" || id === "#" ? 0 : (document.querySelector(id) as HTMLElement | null);
        if (target === null) return;
        ev.preventDefault();
        const to = target === 0 ? 0 : target.getBoundingClientRect().top + scrollY;
        // The skip link jumps straight past the film and hands the keyboard over with it.
        if (a.classList.contains("skip") && target !== 0) {
          lenis!.scrollTo(to, { immediate: true, force: true });
          target.focus({ preventScroll: true });
          return;
        }
        const far = Math.abs(to - scrollY) / innerHeight;
        lenis!.scrollTo(to, { duration: clamp(0.9 + far * 0.12, 0.9, 2.2), easing: glide });
      }),
    );
  }

  // Pointer
  const mouse: [number, number] = [0.5, 0.4];
  const eased: [number, number] = [0.5, 0.4];
  addEventListener(
    "pointermove",
    (e) => {
      mouse[0] = e.clientX / innerWidth;
      mouse[1] = e.clientY / innerHeight;
    },
    { passive: true },
  );

  // Magnetic buttons: the button follows the pointer a little, its label a little more. Eased in
  // the loop rather than by a CSS transition, so it never stutters when the pointer moves fast.
  // Uses the translate property, so the button's press (scale) and the arrow's hover (transform)
  // still apply on top.
  type Magnet = { el: HTMLElement; labels: HTMLElement[]; x: number; y: number; tx: number; ty: number };
  const magnets: Magnet[] = [];
  type Tilt = { el: HTMLElement; max: number; x: number; y: number; tx: number; ty: number };
  const tilts: Tilt[] = [];
  if (fine && !reduced) {
    document.querySelectorAll<HTMLElement>("[data-magnetic]").forEach((el) => {
      const m: Magnet = { el, labels: Array.from(el.querySelectorAll<HTMLElement>(":scope > span")), x: 0, y: 0, tx: 0, ty: 0 };
      el.addEventListener("pointermove", (e) => {
        const r = el.getBoundingClientRect();
        m.tx = (e.clientX - r.left - r.width / 2) * 0.28;
        m.ty = (e.clientY - r.top - r.height / 2) * 0.38;
      });
      el.addEventListener("pointerleave", () => ((m.tx = 0), (m.ty = 0)));
      magnets.push(m);
    });
    // Cards tilt towards the pointer in 3D, a glare following it (data-tilt: the most it leans, in degrees).
    document.querySelectorAll<HTMLElement>("[data-tilt]").forEach((el) => {
      const t: Tilt = { el, max: Number(el.dataset.tilt) || 6, x: 0, y: 0, tx: 0, ty: 0 };
      el.addEventListener("pointermove", (e) => {
        const r = el.getBoundingClientRect();
        t.tx = (e.clientX - r.left) / r.width - 0.5;
        t.ty = (e.clientY - r.top) / r.height - 0.5;
        el.style.setProperty("--mx", e.clientX - r.left + "px");
        el.style.setProperty("--my", e.clientY - r.top + "px");
        put(el, "--glare", "1");
      });
      el.addEventListener("pointerleave", () => {
        t.tx = t.ty = 0;
        put(el, "--glare", "0");
      });
      tilts.push(t);
    });
    document.querySelectorAll<HTMLElement>("[data-spot]").forEach((el) =>
      el.addEventListener("pointermove", (e) => {
        const r = el.getBoundingClientRect();
        el.style.setProperty("--mx", e.clientX - r.left + "px");
        el.style.setProperty("--my", e.clientY - r.top + "px");
      }),
    );
  }

  // Rows: the hovered row's picture follows the pointer, eased in the loop, leaning into the move.
  const peek = { el: null as HTMLElement | null, tx: 0, ty: 0, x: 0, y: 0, tilt: 0 };
  if (fine && !reduced)
    document.querySelectorAll<HTMLElement>(".row").forEach((row) => {
      const pic = row.querySelector<HTMLElement>(".row-peek");
      if (!pic) return;
      const at = (e: PointerEvent) => {
        const r = row.getBoundingClientRect();
        peek.tx = e.clientX - r.left;
        peek.ty = e.clientY - r.top;
      };
      row.addEventListener("pointerenter", (e) => {
        at(e);
        if (peek.el !== pic) (peek.x = peek.tx), (peek.y = peek.ty), (peek.tilt = 0);
        peek.el = pic;
      });
      row.addEventListener("pointermove", at);
    });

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

  // Photographs drift against the pointer, only while on screen and only with a mouse.
  const drift = new Set<HTMLElement>();
  if (fine && !reduced) {
    const near = new IntersectionObserver((entries) => entries.forEach((e) => (e.isIntersecting ? drift.add(e.target as HTMLElement) : drift.delete(e.target as HTMLElement))));
    document.querySelectorAll<HTMLElement>("[data-drift]").forEach((img) => near.observe(img));
  }

  // Scroll films (film.ts)
  const reels: Film[] = films();

  // Marquees run in the loop: a steady drift that speeds up with the scroll and follows its
  // direction, the words leaning slightly into the motion.
  const marquees = reduced
    ? []
    : Array.from(document.querySelectorAll<HTMLElement>(".marquee .track")).map((track) => {
        track.classList.add("live");
        const m = { track, words: Array.from(track.children) as HTMLElement[], x: 0, half: 0, dir: 1, skew: 0, on: true };
        new IntersectionObserver(([e]) => (m.on = e.isIntersecting)).observe(track);
        return m;
      });

  // Scroll-linked state, measured once and re-measured when the layout changes.
  const hero = document.querySelector<HTMLElement>("[data-hero]");
  const pinned = !!hero?.hasAttribute("data-pinned");
  const lates = hero
    ? Array.from(hero.querySelectorAll<HTMLElement>("[data-late]")).map((el) => ({
        el,
        at: Number(el.dataset.late) || 0.7,
        on: null as boolean | null,
        kids: Array.from(el.querySelectorAll<HTMLElement>("[data-split],[data-reveal],[data-clip]")),
      }))
    : [];
  // The scroll film runs itself from the opening's progress (runtime/reel.ts).
  // Its clips are decoded by the frame maker (clips.js), which sits beside this script.
  const film =
    hero && pinned && hero.classList.contains("hero-film")
      ? reel(hero, { reduced, phone, editing: () => html.classList.contains("editing"), clips: self ? self.replace(/runtime\.js(\?.*)?$/, "clips.js") : "" })
      : null;
  let hpNow = 0;
  // An opening with a 3D studio film loads it; its scenes' backdrops rest once it is up.
  const studio = hero?.querySelector("[data-studio]") ?? document.querySelector("[data-explore]");
  if (studio && self) {
    const s = document.createElement("script");
    s.src = self.replace(/runtime\.js(\?.*)?$/, "studio.js");
    s.async = true;
    // Nothing to wait for if it cannot load.
    s.onerror = () => hero?.classList.add("studio-none");
    document.head.append(s);
  }
  // The opening's 3D subject: the page waits for its first frame (a little), so the words and the
  // subject arrive together and a builder never shows the opening without it.
  const studioHost = hero?.querySelector("[data-studio]") ?? null;
  const studioDrawn = new Promise<void>((ok) => {
    if (!studioHost || !self) return ok();
    const until = performance.now() + 2000;
    const check = () => (hero!.classList.contains("studio-on") || hero!.classList.contains("studio-none") || performance.now() > until ? ok() : setTimeout(check, 40));
    check();
  });
  const beats = hero && !film ? Array.from(hero.querySelectorAll<HTMLElement>(".ch-beat")) : [];
  const rail = hero ? Array.from(hero.querySelectorAll<HTMLElement>(".ch-rail li")) : [];
  // The scroll film's shots: the one on screen takes clicks (a photo of your own, while editing).
  const shots = hero ? Array.from(hero.querySelectorAll<HTMLElement>(".fm-shot")) : [];
  shots[0]?.classList.add("on");
  let beat = 0;
  const windowHead = hero?.querySelector<HTMLElement>(".hw-head") ?? null;
  const stickies = Array.from(document.querySelectorAll<HTMLElement>("[data-sticky]")).map((el) => ({
    el,
    items: Array.from(el.querySelectorAll<HTMLElement>(".st-item")),
    slides: Array.from(el.querySelectorAll<HTMLElement>(".st-slide")),
    count: el.querySelector<HTMLElement>(".st-count b"),
    mids: [] as number[],
    idx: 0,
  }));
  const fits = Array.from(document.querySelectorAll<HTMLElement>("[data-fit]")).map((el) => ({ el, size: el.style.fontSize, fill: el.dataset.fit === "fill" }));
  // The masked opening's word: sized so it spans most of the screen, whatever the font.
  const maskWord = hero?.querySelector<SVGTextElement>(".mx-mask text") ?? null;
  const pins = Array.from(document.querySelectorAll<HTMLElement>("[data-pin]")).map((el) => ({
    el,
    n: Number(el.dataset.steps ?? 1),
    steps: Array.from(el.querySelectorAll<HTMLElement>(".steps li")),
    slides: Array.from(el.querySelectorAll<HTMLElement>(".slide")),
    idx: -1,
    top: 0,
    h: 0,
  }));
  const rows = Array.from(document.querySelectorAll<HTMLElement>("[data-hscroll]")).map((el) => ({ el, track: el.querySelector<HTMLElement>(".hs-track"), top: 0, h: 0 }));
  const scrubs = Array.from(document.querySelectorAll<HTMLElement>("[data-scrub]")).map((el) => ({ el, words: Array.from(el.querySelectorAll<HTMLElement>(".w")), lit: -1, top: 0, h: 0 }));
  const foot = document.querySelector<HTMLElement>("[data-foot]");
  const footBox = { top: 0, h: 1 };
  const nav = document.querySelector<HTMLElement>(".nav");
  // Kinetic headlines are sized by a guess at the font's width; once the real font is in, a line
  // that still runs past the edge shrinks the whole headline to fit.
  const kinetic = Array.from(document.querySelectorAll<HTMLElement>(".hero-kinetic .lines")).map((el) => ({ el, size: el.style.fontSize, lines: Array.from(el.querySelectorAll<HTMLElement>(".line")) }));
  let heroH = 1;
  let vh = innerHeight;
  let dirty = true;

  const measure = () => {
    vh = innerHeight;
    const y = scrollY;
    const box = (el: HTMLElement) => {
      const r = el.getBoundingClientRect();
      return { top: r.top + y, h: r.height };
    };
    for (const k of kinetic) {
      k.el.style.fontSize = k.size;
      // Right-aligned lines overflow to the left, which scrollWidth does not see: measure left-aligned.
      k.lines.forEach((l) => (l.style.justifyContent = "flex-start"));
      const worst = Math.max(1, ...k.lines.map((l) => l.scrollWidth / Math.max(1, l.clientWidth)));
      k.lines.forEach((l) => (l.style.justifyContent = ""));
      if (worst > 1.001) k.el.style.fontSize = (parseFloat(getComputedStyle(k.el).fontSize) / worst) * 0.98 + "px";
    }
    for (const f of fits) {
      f.el.style.fontSize = f.size;
      // "fill" also grows a short line to the full width (never past a third of the screen's height).
      const room = f.el.clientWidth;
      f.el.style.width = "max-content";
      const over = f.el.offsetWidth / Math.max(1, room);
      f.el.style.width = "";
      if (over > 1.001 || (f.fill && over < 0.97)) f.el.style.fontSize = Math.min(vh * 0.3, (parseFloat(getComputedStyle(f.el).fontSize) / over) * 0.98) + "px";
    }
    if (maskWord) {
      maskWord.style.fontSize = "";
      const wide = maskWord.getBBox().width;
      const size = parseFloat(getComputedStyle(maskWord).fontSize);
      if (wide > 0) maskWord.style.fontSize = Math.min(vh * 0.5, (size * innerWidth * (phone ? 0.9 : 0.84)) / wide) + "px";
    }
    heroH = hero?.offsetHeight || 1;
    // The window opens from just under the headline, wherever the headline ends.
    if (hero && windowHead) put(hero, "--hw-top", Math.round(windowHead.offsetTop + windowHead.offsetHeight + 26) + "px");
    for (const st of stickies) st.mids = st.items.map((it) => { const b = box(it); return b.top + b.h / 2; });
    for (const p of pins) Object.assign(p, box(p.el));
    for (const r of rows) {
      Object.assign(r, box(r.el));
      if (r.track) put(r.el, "--hs-shift", Math.max(0, r.track.scrollWidth - innerWidth + 40) + "px");
    }
    for (const s of scrubs) Object.assign(s, box(s.el));
    if (foot) Object.assign(footBox, box(foot));
    for (const m of marquees) m.half = m.track.scrollWidth / 2;
    for (const f of reels) f.measure(y);
    dirty = true;
  };
  measure();
  let pending = 0;
  const remeasure = () => {
    cancelAnimationFrame(pending);
    pending = requestAnimationFrame(measure);
  };
  addEventListener("resize", remeasure);
  addEventListener("load", remeasure);
  new ResizeObserver(remeasure).observe(document.body);

  if (reduced) {
    scrubs.forEach(({ words }) => words.forEach((w) => w.classList.add("on")));
    pins.forEach((p) => p.el.style.setProperty("--p", "0"));
    // Clips stand still on a frame instead of looping (the film turns them per scene).
    document.querySelectorAll<HTMLVideoElement>("video[autoplay]").forEach((v) => {
      v.removeAttribute("autoplay");
      v.loop = false;
      v.preload = "auto";
      v.pause();
    });
  }

  // 3D scenes (the person's own HTML page in a frame) hear the scroll: { type: "scroll",
  // progress } where progress runs 0 to 1 through the opening, and page through the whole page.
  const scenes3d = Array.from(document.querySelectorAll<HTMLIFrameElement>("iframe.scene3d"));
  let sceneAt = "";
  const tellScenes = (hp: number, y: number) => {
    const page = clamp(y / Math.max(1, document.documentElement.scrollHeight - vh));
    const key = hp.toFixed(3) + page.toFixed(3);
    if (!scenes3d.length || key === sceneAt) return;
    sceneAt = key;
    for (const f of scenes3d) f.contentWindow?.postMessage({ type: "scroll", progress: hp, page }, "*");
  };
  for (const f of scenes3d)
    f.addEventListener("load", () => {
      sceneAt = "";
      dirty = true;
    });

  let lastY = -1;
  let down = 0;
  let up = 0;
  let hidden = false;
  const scrollFrame = (y: number) => {
    if (hero) {
      // A pinned opening plays while it holds the screen; any other, as it scrolls away.
      const hp = pinned ? clamp(y / Math.max(1, heroH - vh)) : clamp(y / (heroH * 0.9));
      // The scroll film writes its own --hp and --he from its smoothed progress (runtime/reel.ts),
      // so the CSS, its words and the 3D subject all move on one value, in step.
      if (!film) put(hero, "--hp", hp.toFixed(4));
      hpNow = hp;
      if (reduced) film?.frame(hp, 1);
      tellScenes(hp, y);
      if (pinned && !film) put(hero, "--he", (hp < 0.5 ? 4 * hp ** 3 : 1 - (-2 * hp + 2) ** 3 / 2).toFixed(4));
      if (!html.classList.contains("editing"))
        for (const g of lates) {
          const on = hp >= g.at;
          if (on === g.on) continue;
          g.on = on;
          g.el.classList.toggle("on", on);
          g.kids.forEach((el) => el.classList.toggle("in", on));
        }
      if (beats.length) {
        const b = Math.min(beats.length - 1, Math.floor(hp * beats.length * 0.999));
        if (b !== beat) {
          beats.forEach((el, i) => el.classList.toggle("on", i === b));
          rail.forEach((el, i) => el.classList.toggle("on", i === b));
          shots.forEach((el, i) => el.classList.toggle("on", i === Math.min(b, shots.length - 1)));
          beat = b;
        }
      }
    }
    for (const st of stickies) {
      const line = y + vh * (phone ? 0.68 : 0.5);
      let idx = 0;
      st.mids.forEach((m, i) => m - vh * 0.1 <= line && (idx = i));
      if (idx !== st.idx) {
        st.items.forEach((el, i) => el.classList.toggle("on", i === idx));
        st.slides.forEach((el, i) => el.classList.toggle("on", i === idx));
        if (st.count) st.count.textContent = String(idx + 1).padStart(2, "0");
        st.idx = idx;
      }
    }
    for (const pin of pins) {
      const p = clamp((y - pin.top) / Math.max(1, pin.h - vh));
      put(pin.el, "--p", p.toFixed(4));
      const idx = Math.min(pin.n - 1, Math.floor(p * pin.n * 0.999));
      if (idx !== pin.idx) {
        pin.steps.forEach((li, i) => li.classList.toggle("on", i === idx));
        pin.slides.forEach((s, i) => s.classList.toggle("on", i === idx));
        pin.idx = idx;
      }
    }
    for (const r of rows) put(r.el, "--p", clamp((y - r.top) / Math.max(1, r.h - vh)).toFixed(4));
    if (!reduced)
      for (const s of scrubs) {
        const p = clamp((y + vh * 0.85 - s.top) / (vh * 0.6 + s.h * 0.4));
        const lit = Math.round(p * s.words.length);
        if (lit !== s.lit) {
          s.words.forEach((w, i) => w.classList.toggle("on", i < lit));
          s.lit = lit;
        }
      }
    if (foot) put(foot, "--fp", clamp((y + vh - footBox.top) / footBox.h).toFixed(3));

    // The nav slips away while reading down and comes back on the first deliberate scroll up.
    if (nav && lastY >= 0) {
      const dy = y - lastY;
      if (dy > 0) (down += dy), (up = 0);
      else if (dy < 0) (up -= dy), (down = 0);
      const hide = y > vh * 0.7 && (hidden ? up < 14 : down > 28);
      if (hide !== hidden) {
        hidden = hide;
        nav.classList.toggle("hide", hide);
      }
      nav.classList.toggle("scrolled", y > 24);
    }
    lastY = y;
  };

  // One loop for everything
  const t0 = performance.now();
  let prev = t0;
  let prevY = -1;
  const tick = (now: number) => {
    const dt = Math.min(0.05, (now - prev) / 1000);
    prev = now;
    lenis?.raf(now);
    const y = lenis ? lenis.animatedScroll : scrollY;
    if (dirty || y !== prevY) {
      scrollFrame(y);
      prevY = y;
      dirty = false;
    }
    for (const f of reels) f.frame(y, vh, dt);
    // The scroll film smooths the scroll itself, from where the scroll is headed: on top of the
    // smooth-scrolled page it would lag twice.
    film?.frame(lenis && pinned ? clamp(lenis.targetScroll / Math.max(1, heroH - vh)) : hpNow, dt);

    const k = damp(3, dt);
    eased[0] += (mouse[0] - eased[0]) * k;
    eased[1] += (mouse[1] - eased[1]) * k;
    const sc = Math.min(1, y / vh);
    // A backdrop under a loaded picture has nothing to show, so it rests.
    const studioOn = !!hero?.classList.contains("studio-on");
    if (!document.hidden) for (const d of drops) if (d.b.visible && !(d.cover?.isConnected && d.cover.classList.contains("ok")) && !(studioOn && hero!.contains(d.el))) d.b.frame(now - t0, eased, sc);

    if (!reduced) {
      const dx = ((eased[0] - 0.5) * -14).toFixed(2);
      const dy = ((eased[1] - 0.5) * -10).toFixed(2);
      for (const img of drift) put(img, "transform", `scale(1.08) translate3d(${dx}px,${dy}px,0)`);

      if (peek.el) {
        const pk = damp(10, dt);
        const vx = (peek.tx - peek.x) * pk;
        peek.x += vx;
        peek.y += (peek.ty - peek.y) * pk;
        peek.tilt += (clamp(vx * 0.6, -10, 10) - peek.tilt) * damp(8, dt);
        put(peek.el, "translate", `calc(${peek.x.toFixed(1)}px - 50%) calc(${peek.y.toFixed(1)}px - 50%)`);
        put(peek.el, "rotate", `${peek.tilt.toFixed(2)}deg`);
      }

      const tk = damp(8, dt);
      for (const t of tilts) {
        t.x += (t.tx - t.x) * tk;
        t.y += (t.ty - t.y) * tk;
        if (Math.abs(t.x) < 0.001 && Math.abs(t.y) < 0.001 && !t.tx && !t.ty) (t.x = 0), (t.y = 0);
        // Leaning away under the pointer: round the axis across it, by how far it is from the middle.
        const lean = Math.hypot(t.x, t.y) * 2 * t.max;
        put(t.el, "--tx", (-t.y).toFixed(4));
        put(t.el, "--ty", t.x.toFixed(4));
        put(t.el, "--ta", lean < 0.02 ? "0deg" : lean.toFixed(2) + "deg");
      }

      const mk = damp(11, dt);
      for (const m of magnets) {
        m.x += (m.tx - m.x) * mk;
        m.y += (m.ty - m.y) * mk;
        if (Math.abs(m.x) < 0.01 && Math.abs(m.y) < 0.01 && !m.tx && !m.ty) (m.x = 0), (m.y = 0);
        const moved = m.x || m.y;
        put(m.el, "translate", moved ? `${m.x.toFixed(2)}px ${m.y.toFixed(2)}px` : "");
        const lx = moved ? `${(m.x * 0.35).toFixed(2)}px ${(m.y * 0.35).toFixed(2)}px` : "";
        for (const l of m.labels) put(l, "translate", lx);
      }

      const v = lenis ? lenis.velocity : 0;
      for (const m of marquees) {
        if (v > 0.5) m.dir = 1;
        else if (v < -0.5) m.dir = -1;
        m.skew += (clamp(v * -0.12, -5, 5) - m.skew) * damp(8, dt);
        if (!m.on || !m.half) continue;
        const speed = m.half / 38 + Math.min(1400, Math.abs(v) * 42);
        m.x -= speed * m.dir * dt;
        if (m.x <= -m.half) m.x += m.half;
        if (m.x > 0) m.x -= m.half;
        put(m.track, "transform", `translate3d(${m.x.toFixed(2)}px,0,0)`);
        const sk = Math.abs(m.skew) < 0.05 ? "" : `skewX(${m.skew.toFixed(2)}deg)`;
        for (const w of m.words) put(w, "transform", sk);
      }
      requestAnimationFrame(tick);
    }
  };
  requestAnimationFrame(tick);
  if (reduced) addEventListener("scroll", () => scrollFrame(scrollY), { passive: true });

  // The visitor's own time, for openings that show one.
  const clocks = document.querySelectorAll<HTMLElement>("[data-clock]");
  if (clocks.length) {
    const now = () => clocks.forEach((el) => (el.textContent = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })));
    now();
    setInterval(now, 15000);
  }

  // The opening plays once fonts are in, so words never jump.
  const go = () => {
    if (html.classList.contains("ready")) return;
    html.classList.add("ready");
    const h = document.querySelector("[data-hero]");
    if (h) entering(h).forEach((el) => el.classList.add("in"));
    remeasure();
  };
  const fonts = (document as Document & { fonts?: FontFaceSet }).fonts;
  Promise.race([fonts?.ready ?? Promise.resolve(), new Promise((r) => setTimeout(r, 1200))])
    .then(() => studioDrawn)
    .then(() => requestAnimationFrame(go));
  fonts?.addEventListener?.("loadingdone", remeasure);

  // The builder's preview: a fresh layout pass, and edit mode, where words are typed in place and
  // photographs are swapped with a click. Edits go back to the builder as spec paths.
  const toText = (el: HTMLElement) => {
    const c = el.cloneNode(true) as HTMLElement;
    c.querySelectorAll("em.acc").forEach((em) => em.replaceWith("*" + (em.textContent ?? "") + "*"));
    return (c.textContent ?? "").replace(/\s+/g, " ").replace(/\*\s*\*/g, "").trim();
  };
  const post = (msg: unknown) => parent !== window && parent.postMessage(msg, "*");
  const showAll = () => {
    document.querySelectorAll("[data-split],[data-reveal],[data-clip]").forEach((el) => el.classList.add("in"));
    scrubs.forEach(({ words }) => words.forEach((w) => w.classList.add("on")));
  };
  const setEditing = (on: boolean) => {
    html.classList.toggle("editing", on);
    document.querySelectorAll<HTMLElement>("[data-k]").forEach((el) => {
      if (on) el.setAttribute("contenteditable", "true");
      else el.removeAttribute("contenteditable");
    });
    if (on) showAll();
    // Late parts of the opening follow the scroll again once editing ends.
    lates.forEach((g) => (g.on = null));
    dirty = true;
  };
  document.addEventListener("input", (e) => {
    const el = (e.target as HTMLElement).closest<HTMLElement>("[data-k]");
    if (el && html.classList.contains("editing")) post({ type: "engine-text", key: el.dataset.k, value: toText(el) });
  });
  document.addEventListener(
    "click",
    (e) => {
      if (!html.classList.contains("editing")) return;
      const t = e.target as HTMLElement;
      if (t.closest("a")) e.preventDefault();
      const slot = t.closest<HTMLElement>("[data-slot]");
      if (slot && !t.closest("[data-k]")) post({ type: "engine-photo", slot: slot.dataset.slot });
    },
    true,
  );
  document.addEventListener("keydown", (e) => {
    if (e.key === "Enter" && (e.target as HTMLElement).closest?.("[data-k]")) {
      e.preventDefault();
      (e.target as HTMLElement).blur();
    }
  });
  // "engine-scroll" restores the builder's place after a re-render. With instant, the page shows
  // as it already was (no opening replay, no entrances on screen), so a change of colour or look
  // swaps in place.
  const jump = (y: number, instant: boolean) => {
    if (instant) {
      html.classList.add("instant", "ready");
      const h = document.querySelector("[data-hero]");
      if (h) entering(h).forEach((el) => el.classList.add("in"));
    }
    if (lenis) lenis.scrollTo(y, { immediate: true, force: true });
    else scrollTo(0, y);
    measure();
    scrollFrame(lenis ? lenis.animatedScroll : scrollY);
    // A jump lands: the film is at its place at once, not playing its way there.
    film?.snap(hpNow);
    if (instant) {
      // Whatever is on screen now is shown at once; the rest still enters as it scrolls in.
      for (const el of entering()) {
        const r = el.getBoundingClientRect();
        if (r.top < innerHeight && r.bottom > 0) el.classList.add("in");
      }
      requestAnimationFrame(() => requestAnimationFrame(() => html.classList.remove("instant")));
    }
  };
  addEventListener("message", (e) => {
    if (!e.data) return;
    if (e.data.type === "engine-refresh") remeasure();
    if (e.data.type === "engine-edit") setEditing(!!e.data.on);
    if (e.data.type === "engine-scroll") jump(Number(e.data.y) || 0, !!e.data.instant);
    // The builder's own files (videos, 3D scenes, kept in its browser) for the slots marked data-local.
    if (e.data.type === "engine-files" && e.data.files) {
      const files = e.data.files as Record<string, Blob | string>;
      document.querySelectorAll<HTMLElement>("[data-local]").forEach((el) => {
        const f = files[el.dataset.local!];
        if (!f) return;
        if (el instanceof HTMLIFrameElement) {
          el.srcdoc = typeof f === "string" ? f : "";
          return;
        }
        // The person's own 3D model: the 3D runtime waits for it (runtime/subject.ts modelOf).
        if ("model" in el.dataset) {
          el.dataset.model = typeof f === "string" ? f : URL.createObjectURL(f);
          el.removeAttribute("data-local");
          el.dispatchEvent(new Event("model"));
          return;
        }
        const url = typeof f === "string" ? f : URL.createObjectURL(f);
        if (el instanceof HTMLVideoElement && "film" in el.dataset) el.dataset.film = url;
        (el as HTMLVideoElement | HTMLImageElement).src = url;
        el.removeAttribute("data-local");
      });
    }
  });
  addEventListener("scroll", () => post({ type: "engine-at", y: scrollY }), { passive: true });
  post({ type: "engine-ready" });
  // Painted: fonts in (or given up on), the opening's 3D subject drawn (or given up on) and two
  // frames drawn, so a builder can show this page. From here on it may be on screen: a 3D subject
  // that only arrives now fades in (html.shown), one that was already there just shows.
  Promise.race([fonts?.ready ?? Promise.resolve(), new Promise((r) => setTimeout(r, 900))])
    .then(() => studioDrawn)
    .then(() =>
      requestAnimationFrame(() =>
        requestAnimationFrame(() => {
          html.classList.add("shown");
          post({ type: "engine-painted" });
        }),
      ),
    );
}

if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
else boot();
