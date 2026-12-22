// The scroll film, as the best hand-built scroll sites do it (the Saffron Kitchen build): the page
// is a pure function of scroll position. Scroll progress through the pinned opening is smoothed
// into pd; everything in the film (which frame of a clip is on screen, which words show, the
// counter, the progress line) is worked out from pd alone, so scrolling back up reverses it exactly.
//
// Clips are never played: their frames are captured once into ImageBitmaps (by seeking a muted
// <video>, which works for any file the browser plays: the person's MP4 or WebM, or the clips
// ComfyUI made) and drawn on a canvas by index. Until frames are in, the shots (still, clip poster
// or backdrop) cross-fade over the same windows; with reduced motion they switch at thirds.
//
//   pd  0 .. .10   scene 1 holds
//       .10 .. .45 clip 1 (scene 1's video), frame = easeInOutCubic(seg) * (n - 1)
//       .45 .. .55 scene 2 holds
//       .55 .. .90 clip 2 (scene 2's video)
//       .90 .. 1   scene 3 holds

import { openAt } from "./frames";

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const seg = (t: number, a: number, b: number) => clamp((t - a) / (b - a));
const easeInOutCubic = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
const easeOutCubic = (t: number) => 1 - (1 - t) ** 3;

/** Words in, per scene: [in from, in by, out from, out by]. Scene 1 starts shown. */
const WORDS: [number, number, number, number][] = [
  [-1, -1, 0.06, 0.14],
  [0.4, 0.48, 0.52, 0.6],
  [0.85, 0.93, 9, 10],
];
const CALM_WORDS: [number, number, number, number][] = [
  [-1, -1, 0.29, 0.33],
  [0.33, 0.37, 0.62, 0.66],
  [0.66, 0.7, 9, 10],
];
// Each line after the first enters a little later; the last scene's last line is in by .97.
const LAG = [0, 0.012, 0.012];

interface Clip {
  video: HTMLVideoElement;
  /** Drawn inside its own shot, over the video, so the shots' cross-fades carry it. */
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  /** The stretch of the film it runs over. */
  a: number;
  b: number;
  drawn: number;
  frames: (ImageBitmap | undefined)[];
  n: number;
  w: number;
  h: number;
}

export interface Reel {
  /** Called every frame with the opening's raw progress; returns true while it is still moving. */
  frame(hp: number, dt: number): boolean;
  /** Puts the film at a place at once (after a jump), without playing its way there. */
  snap(hp: number): void;
  resize(): void;
}

export function reel(hero: HTMLElement, opts: { reduced: boolean; phone: boolean; editing: () => boolean }): Reel {
  const { reduced: calm, phone } = opts;
  hero.classList.add("reel");
  // By scene: a scene whose shot repeats the one before has none of its own.
  const shots = [0, 1, 2].map((i) => hero.querySelector<HTMLElement>(`.fm-s${i}`));
  const beats = Array.from(hero.querySelectorAll<HTMLElement>(".ch-beat"));
  const rail = Array.from(hero.querySelectorAll<HTMLElement>(".ch-rail li"));
  const line = hero.querySelector<HTMLElement>(".fm-line i");
  const cue = hero.querySelector<HTMLElement>(".fm-cue");
  const words = beats.map((b) => Array.from(b.children) as (HTMLElement & { _q?: number })[]);
  // Scene 1's words start as the page's own entrance left them; the film only takes over once
  // they have to move.
  words[0]?.forEach((el) => (el._q = 1));
  const nums = Array.from(hero.querySelectorAll<HTMLElement>("[data-count]"));
  // The layout's frame: framed or open per scene, and the box framed media fits.
  const frames = hero.dataset.frames ?? "OOO";
  const framed = frames.includes("F");
  const box = hero.querySelector<HTMLElement>(".fm-box");
  const pin = hero.querySelector<HTMLElement>(".pin-hero") ?? hero;
  const consoleUrl = hero.querySelector<HTMLElement>(".cs-url b");
  const names = rail.map((li) => li.querySelector("span")?.textContent?.toLowerCase() ?? "");
  let fs = 1;
  let lastOpen = -1;

  // Clips: scene 1's runs from .10 to .45 (to .90 when scene 2 has no shot of its own), scene 2's
  // from .55 to .90. Scene 3 is the last hold: a clip there just plays.
  const clips: Clip[] = [];
  const fits = !calm && "createImageBitmap" in window;
  shots.slice(0, 2).forEach((s, i) => {
    const video = s?.querySelector<HTMLVideoElement>("video");
    if (!s || !video || !fits) return;
    const canvas = document.createElement("canvas");
    canvas.className = "fm-reel";
    canvas.setAttribute("aria-hidden", "true");
    const ctx = canvas.getContext("2d", { alpha: false });
    if (!ctx) return;
    video.after(canvas);
    const [a, b] = i ? [0.55, 0.9] : [0.1, shots[1] ? 0.45 : 0.9];
    clips.push({ video, canvas, ctx, a, b, drawn: -1, frames: [], n: 0, w: 0, h: 0 });
  });
  const scrub = clips.length > 0;
  // With reduced motion a clip does not play: each scene shows a still from its own part of it.
  const still = calm ? shots[0]?.querySelector<HTMLVideoElement>("video") ?? null : null;
  let stillAt = -1;
  let pd = 0;
  let last = -1;
  let fresh = false;
  let wasEdit = false;
  let counted = false;

  /** Measures the frame box: framed media sits in it, and grows from it to cover the screen as
   * the frame opens (--fs, --fdx, --fdy), so a tall clip in a tall frame is shown whole, not cropped
   * from a full-screen cover. */
  const measure = () => {
    if (!framed || !box) return;
    const W = pin.clientWidth || innerWidth;
    const H = pin.clientHeight || innerHeight;
    const bw = box.offsetWidth || W;
    const bh = box.offsetHeight || H;
    const bx = box.offsetLeft;
    const by = box.offsetTop;
    fs = Math.max(W / bw, H / bh) * 1.01;
    const set = (n: string, v: string) => hero.style.setProperty(n, v);
    set("--bx", bx + "px");
    set("--by", by + "px");
    set("--bw", bw + "px");
    set("--bh", bh + "px");
    set("--fs", fs.toFixed(4));
    set("--fdx", (W / 2 - (bx + bw / 2)).toFixed(1) + "px");
    set("--fdy", (H / 2 - (by + bh / 2)).toFixed(1) + "px");
  };
  measure();

  /** Each clip's canvas matches the box it is shown in, with room to stay sharp as the frame opens. */
  const size = () => {
    const k = Math.min(devicePixelRatio || 1, phone ? 1.5 : 2);
    for (const c of clips) {
      const w = c.canvas.clientWidth || hero.clientWidth;
      const h = c.canvas.clientHeight || innerHeight;
      const up = Math.min(fs, 2);
      const m = Math.min(1, 2560 / (w * k * up), 2560 / (h * k * up));
      c.canvas.width = Math.round(w * k * up * m) || 1;
      c.canvas.height = Math.round(h * k * up * m) || 1;
      c.drawn = -1;
    }
  };

  /** Captures a clip's frames by seeking: enough for a smooth scrub (about 24 a second, 60 to
   * 150 in all), held at most 1440 wide (960 on phones) to keep memory sane. */
  const capture = async (c: Clip) => {
    const v = c.video;
    v.pause();
    v.removeAttribute("autoplay");
    v.loop = false;
    v.muted = true;
    if (v.readyState < 1) await new Promise((r) => v.addEventListener("loadedmetadata", r, { once: true }));
    if (!isFinite(v.duration) || v.duration <= 0) return;
    const max = phone ? 960 : 1440;
    const k = Math.min(1, max / (v.videoWidth || max));
    c.w = Math.round((v.videoWidth || 1280) * k);
    c.h = Math.round((v.videoHeight || 720) * k);
    c.n = Math.round(clamp(v.duration * 24, 60, 150));
    // Every eighth frame first, so a fast scroll always has something near to draw.
    const order = [...Array(c.n).keys()].sort((a, b) => (a % 8 ? 1 : 0) - (b % 8 ? 1 : 0) || a - b);
    for (const i of order) {
      const t = (i / Math.max(1, c.n - 1)) * Math.max(0, v.duration - 0.04);
      await new Promise<void>((r) => {
        const done = () => r();
        v.addEventListener("seeked", done, { once: true });
        setTimeout(done, 1500);
        v.currentTime = t;
      });
      try {
        c.frames[i] = await createImageBitmap(v, { resizeWidth: c.w, resizeHeight: c.h, resizeQuality: "high" });
      } catch {
        return;
      }
      fresh = true;
    }
  };
  // One clip at a time, in order: scene 1's first.
  let chain = Promise.resolve();
  const queue = (c: Clip) => (chain = chain.then(() => capture(c)).catch(() => {}));
  if (scrub) {
    size();
    for (const c of clips) {
      const v = c.video;
      if (v.getAttribute("src")) queue(c);
      // A file the builder hands over later (engine-files) gives the video its source: start then.
      else
        new MutationObserver((_, mo) => {
          if (!v.getAttribute("src")) return;
          mo.disconnect();
          c.frames = [];
          queue(c);
        }).observe(v, { attributes: true, attributeFilter: ["src"] });
    }
  }

  const nearest = (c: Clip, i: number) => {
    if (c.frames[i]) return i;
    for (let d = 1; d < c.n; d++) {
      if (c.frames[i - d]) return i - d;
      if (c.frames[i + d]) return i + d;
    }
    return -1;
  };

  /** Draws the frame pd asks for; false while the clip has none to show yet. */
  const drawClip = (c: Clip) => {
    if (!c.n) return false;
    const i = nearest(c, Math.round(easeInOutCubic(seg(pd, c.a, c.b)) * (c.n - 1)));
    if (i < 0) return false;
    if (i !== c.drawn) {
      const { canvas, ctx } = c;
      const s = Math.max(canvas.width / c.w, canvas.height / c.h);
      const w = c.w * s;
      const h = c.h * s;
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(c.frames[i]!, (canvas.width - w) / 2, (canvas.height - h) / 2, w, h);
      c.drawn = i;
    }
    return true;
  };

  /** opacity, lift and blur from one number, as in the Saffron build. */
  const reveal = (el: HTMLElement & { _q?: number }, q: number) => {
    q = clamp(q);
    if (el._q === q) return;
    el._q = q;
    if (q === 1) {
      el.style.opacity = el.style.transform = el.style.filter = el.style.transition = "";
      return;
    }
    // Its own entrance (data-reveal) would otherwise ease every change the scroll makes.
    el.style.transition = "none";
    el.style.opacity = easeOutCubic(q).toFixed(3);
    if (calm) return;
    el.style.transform = `translateY(${((1 - q) * 22).toFixed(1)}px)`;
    el.style.filter = q > 0 ? `blur(${((1 - q) * 8).toFixed(2)}px)` : "none";
  };

  const countUp = () => {
    counted = true;
    if (calm) return;
    const t0 = performance.now();
    const ends = nums.map((d) => parseFloat(d.dataset.count ?? "0"));
    const decs = nums.map((d) => (d.dataset.count ?? "").split(".")[1]?.length ?? 0);
    const step = (t: number) => {
      const k = easeOutCubic(clamp((t - t0) / 1200));
      nums.forEach((d, i) => isFinite(ends[i]) && (d.textContent = (k * ends[i]).toFixed(decs[i])));
      if (k < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  };

  let hpAt = "";
  const apply = () => {
    fresh = false;
    // The opening's --hp (and its eased --he) is this smoothed progress, not the raw scroll, so
    // everything the CSS moves with it (the shots' zoom, a ring, the line) and the 3D subject
    // (runtime/studio.ts reads it) stay in step with the words and the frame.
    const hpText = pd.toFixed(4);
    if (hpText !== hpAt) {
      hpAt = hpText;
      hero.style.setProperty("--hp", hpText);
      hero.style.setProperty("--he", easeInOutCubic(pd).toFixed(4));
    }
    if (framed) {
      const open = openAt(pd, frames, calm);
      if (Math.abs(open - lastOpen) > 1e-4) {
        hero.style.setProperty("--open", open.toFixed(4));
        lastOpen = open;
      }
    }
    for (const c of clips) c.canvas.style.visibility = drawClip(c) ? "visible" : "hidden";
    // The shots cross-fade over the clips' windows; a clip with no frames yet just plays.
    const a = calm ? +(pd >= 0.33) : seg(pd, 0.1, 0.45);
    const b = calm ? +(pd >= 0.66) : seg(pd, 0.55, 0.9);
    if (shots[1]) shots[1].style.opacity = a.toFixed(3);
    if (shots[2]) shots[2].style.opacity = b.toFixed(3);
    const T = calm ? CALM_WORDS : WORDS;
    const edit = opts.editing();
    const scene = sceneAt();
    words.forEach((list, n) => {
      const [i0, i1, o0, o1] = T[n] ?? T[2];
      let top = 0;
      list.forEach((el, j) => {
        const l = j * LAG[Math.min(n, 2)];
        const q = edit ? +(n === scene) : Math.min(n ? seg(pd, i0 + l, i1 + l) : 1, 1 - seg(pd, o0, o1));
        top = Math.max(top, q);
        reveal(el, q);
      });
      beats[n]?.classList.toggle("on", top > 0);
      beats[n]?.classList.toggle("live", top > 0.5);
    });
    rail.forEach((li, i) => li.classList.toggle("on", i === scene));
    if (still && scene !== stillAt && still.readyState >= 1 && isFinite(still.duration)) {
      stillAt = scene;
      still.currentTime = still.duration * (0.05 + scene * 0.45);
    }
    if (consoleUrl && consoleUrl.textContent !== names[scene]) consoleUrl.textContent = names[scene] ?? "";
    // The shot on screen takes clicks (a photo of your own, while editing).
    const own = scene - [...shots.slice(0, scene + 1)].reverse().findIndex((el) => el);
    shots.forEach((el, i) => el?.classList.toggle("on", i === own));
    if (line) line.style.transform = `scaleX(${pd.toFixed(4)})`;
    if (cue) cue.style.opacity = String(1 - seg(pd, 0, 0.04));
    if (!counted && pd >= 0.47) countUp();
  };
  still?.addEventListener("loadedmetadata", () => {
    stillAt = -1;
    apply();
  });
  const sceneAt = () => (calm ? (pd < 0.33 ? 0 : pd < 0.66 ? 1 : 2) : pd < 0.275 ? 0 : pd < 0.725 ? 1 : 2);

  addEventListener("resize", () => {
    measure();
    if (scrub) size();
  });

  return {
    frame(hp, dt) {
      // Smoothed with a time constant, so it feels the same at any frame rate.
      const k = calm ? 1 : 1 - Math.exp(-8 * Math.min(dt, 0.1));
      const next = Math.abs(hp - pd) < 0.0004 ? hp : pd + (hp - pd) * k;
      const edit = opts.editing();
      const moving = next !== pd || next !== last || edit !== wasEdit;
      pd = next;
      wasEdit = edit;
      // A newly captured frame may be the one this place asks for.
      if (moving || fresh) apply();
      last = pd;
      return moving;
    },
    snap(hp) {
      pd = last = hp;
      apply();
    },
    resize() {
      measure();
      if (scrub) size();
      apply();
    },
  };
}
