// The scroll film, as the best hand-built scroll sites do it (the Saffron Kitchen build and the
// reference prompts): the page is a pure function of scroll position. Scroll progress through the
// pinned opening is smoothed once (a 0.1 s time constant) and mapped onto the film's own time, pd;
// everything in the film (which frame of a clip is on screen, which words show, the counter, the
// progress line) is worked out from pd alone, so scrolling back up reverses it exactly.
//
// Clips are never played: they are decoded once into frames (runtime/clips.ts: WebCodecs in a
// worker, repeats left out) and drawn on a canvas by index, the two frames either side of the
// playhead blended, so a slow scroll glides. Where that cannot run, frames are captured by seeking
// the <video>. While a clip has no frames yet, the shots (still, clip poster or backdrop) cross-fade
// over its window; once it has, the film is one unbroken shot: the next scene's shot only comes in
// with a short dissolve where its clip begins (or where the clip ends, for a still).
//
//   film time pd   0 .. .10  scene 1 holds        scroll  0 .. .07
//                .10 .. .45  clip 1                       .07 .. .38
//                .45 .. .55  scene 2 holds                .38 .. .52
//                .55 .. .90  clip 2                       .52 .. .84
//                .90 .. 1    scene 3 holds                .84 .. 1
//
// The holds take more of the scroll than of film time, so each scene rests long enough to read.

import { canDecode, decodeClip, type ClipFrames } from "./clips";
import { openAt } from "./frames";
import { clipSrc, UPRIGHT, upright } from "./upright";

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const seg = (t: number, a: number, b: number) => clamp((t - a) / (b - a));
const easeInOutCubic = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
const easeOutCubic = (t: number) => 1 - (1 - t) ** 3;
const smooth = (t: number) => t * t * (3 - 2 * t);
/** How a clip's frames are paced over its window: nearly even, eased a little at both ends, so
 * no stretch of the clip rushes past. */
const pace = (t: number) => 0.45 * t + 0.55 * smooth(t);

/** At rest on a hold, the film breathes: the clip on screen drifts a little way into its own
 * footage and back (a share of the clip's frames, over a slow cosine), so the opening is never a
 * frozen picture. It fades in after a moment of rest and out as soon as the scroll moves. */
const IDLE_SHARE = 0.1;
const IDLE_PERIOD = 8;
const IDLE_AFTER = 0.8;

/** Where to put a picture `full` wide in a view `view` wide: centred, or, as the view crops more
 * of it (a tall phone screen over a landscape film), around its subject at `f` (0..1 across). A
 * view that shows most of the picture keeps it centred, so wide screens keep the composition. */
export const aim = (f: number | undefined, view: number, full: number) => {
  if (f === undefined || !isFinite(f) || full <= view + 0.5) return (view - full) / 2;
  const g = 0.5 + (f - 0.5) * clamp((0.85 - view / full) / 0.35);
  return clamp(view / 2 - g * full, view - full, 0);
};

/** Scroll progress to film time: the stops above, straight lines between. */
const S = [0, 0.07, 0.38, 0.52, 0.84, 1];
const P = [0, 0.1, 0.45, 0.55, 0.9, 1];
export const filmAt = (s: number) => {
  s = clamp(s);
  for (let i = 1; i < S.length; i++) if (s <= S[i]) return P[i - 1] + ((s - S[i - 1]) / (S[i] - S[i - 1])) * (P[i] - P[i - 1]);
  return 1;
};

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
  /** What is on the canvas now: frame and blend. */
  drawn: string;
  /** Its frames, once they start to arrive. */
  fr: ClipFrames | null;
  /** True while a frame of it is on screen this frame. */
  live: boolean;
  /** Its shot. */
  shot: HTMLElement;
  /** Where its subject sits across the frame at its start and end (data-fx), if known. */
  fx: number[];
}

export interface Reel {
  /** Called every frame with the opening's raw progress; returns true while it is still moving. */
  frame(hp: number, dt: number): boolean;
  /** Puts the film at a place at once (after a jump), without playing its way there. */
  snap(hp: number): void;
  resize(): void;
}

export function reel(hero: HTMLElement, opts: { reduced: boolean; phone: boolean; editing: () => boolean; clips?: string }): Reel {
  const { reduced: calm, phone } = opts;
  hero.classList.add("reel");
  // A library film with an upright phone version plays the shape that fits the screen (upright.ts).
  let tall = matchMedia(UPRIGHT).matches;
  upright(hero, tall);
  // By scene: a scene whose shot repeats the one before has none of its own.
  const shots = [0, 1, 2].map((i) => hero.querySelector<HTMLElement>(`.fm-s${i}`));
  const fxOf = (el: HTMLElement | null) => (el?.dataset.fx ?? "").split(",").filter(Boolean).map(Number).filter(isFinite);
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
  // A frame shaped as a circle or an ellipse (the layout's CSS names it in --shape) grows faster
  // than a box, so its shape and the media's scale are worked out together here: the footage
  // always covers the part of the shape that is on screen.
  const shape = framed ? getComputedStyle(hero).getPropertyValue("--shape").trim() : "";
  const geo = { W: 0, H: 0, bx: 0, by: 0, bw: 1, bh: 1 };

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
    clips.push({ video, canvas, ctx, a, b, drawn: "", fr: null, live: false, shot: s, fx: fxOf(s) });
  });
  const scrub = clips.length > 0;
  // With reduced motion a clip does not play: each scene shows a still from its own part of it.
  const still = calm ? shots[0]?.querySelector<HTMLVideoElement>("video") ?? null : null;
  let stillAt = -1;
  /** Smoothed scroll progress, the film time it maps to, and which way the scroll last went. */
  let sp = 0;
  let pd = 0;
  let dir = 1;
  let last = -1;
  let fresh = false;
  let wasEdit = false;
  let counted = false;
  /** Rest: seconds since the scroll last moved, how strongly the film breathes, its clock. */
  let rest = 0;
  let amp = 0;
  let clock = 0;
  /** How far the breath has taken the clips, as a share of each clip (0 when still). */
  const breath = () => amp * IDLE_SHARE * (1 - Math.cos((2 * Math.PI * clock) / IDLE_PERIOD)) * 0.5;

  /** The shape (width over height) of a shot's own picture or clip, once known; 0 for none. */
  const aspectOf = (s: HTMLElement) => {
    const m = s.querySelector<HTMLVideoElement | HTMLImageElement>(":scope>video,:scope>img");
    if (!m) return 0;
    const [w, h] = m instanceof HTMLVideoElement ? [m.videoWidth, m.videoHeight] : [m.naturalWidth, m.naturalHeight];
    return w && h ? w / h : 0;
  };
  /** A shot's picture or poster, cropped by the CSS cover fit, framed around its subject the way
   * its clip's frames are. */
  const placePictures = () => {
    for (const shot of shots) {
      const fx = fxOf(shot);
      if (!shot || !fx.length) continue;
      const a = aspectOf(shot);
      for (const el of shot.querySelectorAll<HTMLElement>(":scope>video,:scope>img")) {
        const W = el.clientWidth;
        const H = el.clientHeight;
        const full = H * a;
        if (!a || !W || !H || full <= W + 0.5) {
          el.style.objectPosition = "";
          continue;
        }
        el.style.objectPosition = `${((aim(fx[0], W, full) / (W - full)) * 100).toFixed(2)}% 50%`;
      }
    }
  };

  /** Per shot: the size its media is laid out at, the scale that makes it cover the screen, where
   * its subject sits (data-fx), the scale a shaped frame gives it now (--ms) and how far it is
   * moved sideways to keep the subject in view (--mx). */
  const rects = new Map<HTMLElement, { mw: number; mh: number; fs: number; fx: number[]; ms?: number; d?: number }>();
  /** How far along its clip each shot is (0 at its first frame, 1 at its last). */
  const along = new Map<HTMLElement, number>();
  /** The part of the screen a shaped frame shows now, across. */
  const win = { x0: 0, x1: 0 };

  /** Measures the frame box: framed media sits in it, and grows from it to cover the screen as
   * the frame opens (--fs, --fdx, --fdy). Each shot's media keeps its own shape, just covering the
   * box and centred on it (the frame shows the same middle part a cover fit would), so once the
   * frame is open it shows the whole picture instead of a blown-up crop of the box; a tall clip in
   * a tall frame is still shown whole. */
  const measure = () => {
    if (!framed || !box) return;
    const W = pin.clientWidth || innerWidth;
    const H = pin.clientHeight || innerHeight;
    const bw = box.offsetWidth || W;
    const bh = box.offsetHeight || H;
    const bx = box.offsetLeft;
    const by = box.offsetTop;
    fs = Math.max(W / bw, H / bh) * 1.01;
    Object.assign(geo, { W, H, bx, by, bw, bh });
    lastOpen = -1;
    const set = (n: string, v: string) => hero.style.setProperty(n, v);
    set("--bx", bx + "px");
    set("--by", by + "px");
    set("--bw", bw + "px");
    set("--bh", bh + "px");
    set("--fs", fs.toFixed(4));
    set("--fdx", (W / 2 - (bx + bw / 2)).toFixed(1) + "px");
    set("--fdy", (H / 2 - (by + bh / 2)).toFixed(1) + "px");
    for (const shot of shots) {
      if (!shot) continue;
      const a = aspectOf(shot);
      const mw = a ? Math.max(bw, bh * a) : bw;
      const mh = a ? Math.max(bh, bw / a) : bh;
      const f = Math.max(W / mw, H / mh) * 1.01;
      rects.set(shot, { mw, mh, fs: f, fx: fxOf(shot) });
      const put = (n: string, v: string) => shot.style.setProperty(n, v);
      put("--bx", (bx + (bw - mw) / 2).toFixed(1) + "px");
      put("--by", (by + (bh - mh) / 2).toFixed(1) + "px");
      put("--bw", mw.toFixed(1) + "px");
      put("--bh", mh.toFixed(1) + "px");
      put("--fs", f.toFixed(4));
    }
  };
  measure();
  placePictures();
  // A shot's media shape is known once its file has loaded.
  for (const shot of shots) {
    shot?.querySelectorAll(":scope>video,:scope>img").forEach((m) =>
      m.addEventListener(m.tagName === "VIDEO" ? "loadedmetadata" : "load", () => {
        measure();
        placePictures();
        if (scrub) size();
        fresh = true;
      }),
    );
  }

  /** The shaped frame at an opening (0 framed .. 1 open): the shape's size and place, and the
   * smallest scale of the media (from the box it fits) that covers the shape's part on screen. */
  const shapeAt = (o: number) => {
    const { W, H, bx, by, bw, bh } = geo;
    const lerp = (a: number, b: number) => a + (b - a) * o;
    // The media's middle moves from the box's to the screen's as the frame opens.
    const mx = lerp(bx + bw / 2, W / 2);
    const my = lerp(by + bh / 2, H / 2);
    let x0 = 0, x1 = W, y0 = 0, y1 = H;
    const vars: Record<string, number> = {};
    if (shape === "circle") {
      // A circle round the box, growing until it covers the screen's corners.
      const r = lerp(Math.min(bw, bh) / 2, Math.hypot(W, H) / 2 * 1.02);
      x0 = Math.max(0, mx - r); x1 = Math.min(W, mx + r);
      y0 = Math.max(0, my - r); y1 = Math.min(H, my + r);
      Object.assign(vars, { "--sr": r, "--sx": mx, "--sy": my });
    } else if (shape === "ellipse") {
      // A horizon: an ellipse whose top is the box's top and whose middle sits below the screen,
      // rising and widening until it covers the screen's top corners.
      const cy = H + bh * 0.24;
      const rx = lerp(W * 0.84, W * 2.2);
      const ry = lerp(bh * 1.24, cy * 1.25);
      const hx = rx * Math.sqrt(Math.max(0, 1 - ((cy - H) / ry) ** 2));
      x0 = Math.max(0, W / 2 - hx); x1 = Math.min(W, W / 2 + hx);
      y0 = Math.max(0, cy - ry);
      Object.assign(vars, { "--srx": rx, "--sry": ry, "--sy": cy });
    }
    for (const [k, v] of Object.entries(vars)) hero.style.setProperty(k, v.toFixed(1) + "px");
    for (const [shot, r] of rects) {
      const ms = Math.max(1 + (r.fs - 1) * o, (mx - x0) / (r.mw / 2), (x1 - mx) / (r.mw / 2), (my - y0) / (r.mh / 2), (y1 - my) / (r.mh / 2)) * 1.004;
      shot.style.setProperty("--ms", ms.toFixed(4));
      r.ms = ms;
    }
    Object.assign(win, { x0, x1 });
  };

  /** Framed media is cut to the frame, which on a phone held upright is a narrow slice of a
   * landscape film: each shot slides sideways (--mx) so its subject stays in that slice, following
   * it along its clip, and never so far that the media stops covering the frame. On a wide screen
   * the film barely overflows and stays centred (see aim). */
  const steer = (o: number) => {
    const { W, bx, bw } = geo;
    const c = bx + bw / 2 + (W / 2 - (bx + bw / 2)) * o;
    for (const [shot, r] of rects) {
      if (!r.fx.length) continue;
      const t = along.get(shot) ?? 0;
      const f = r.fx[0] + ((r.fx[1] ?? r.fx[0]) - r.fx[0]) * t;
      const s = shape ? r.ms ?? 1 : 1 + (r.fs - 1) * o;
      const [x0, x1] = shape ? [win.x0, win.x1] : [bx * (1 - o), bx + bw + (W - bx - bw) * o];
      const full = r.mw * s;
      const d = x0 + aim(f, x1 - x0, full) + full / 2 - c;
      if (r.d !== undefined && Math.abs(d - r.d) < 0.3) continue;
      r.d = d;
      shot.style.setProperty("--mx", d.toFixed(1) + "px");
    }
  };

  /** Each clip's canvas matches the box it is shown in, with room to stay sharp as the frame opens. */
  const size = () => {
    const k = Math.min(devicePixelRatio || 1, phone ? 1.5 : 2);
    for (const c of clips) {
      const w = c.canvas.clientWidth || hero.clientWidth;
      const h = c.canvas.clientHeight || innerHeight;
      const shot = c.video.closest<HTMLElement>(".fm-shot");
      const up = Math.min((shot && rects.get(shot)?.fs) || fs, 2);
      const m = Math.min(1, 2560 / (w * k * up), 2560 / (h * k * up));
      c.canvas.width = Math.round(w * k * up * m) || 1;
      c.canvas.height = Math.round(h * k * up * m) || 1;
      c.drawn = "";
    }
  };

  /** Where frames cannot be decoded: captures them by seeking the muted <video>, about 24 a
   * second (60 to 150 in all), held at most 1440 wide (960 on phones), every eighth one first so a
   * fast scroll always has something near to draw. */
  const capture = async (c: Clip) => {
    const v = c.video;
    if (v.readyState < 1) await new Promise((r) => v.addEventListener("loadedmetadata", r, { once: true }));
    if (!isFinite(v.duration) || v.duration <= 0) return;
    const max = phone ? 960 : 1440;
    const k = Math.min(1, max / (v.videoWidth || max));
    const maps: (ImageBitmap | undefined)[] = [];
    const fr: ClipFrames = {
      n: Math.round(clamp(v.duration * 24, 60, 150)),
      w: Math.round((v.videoWidth || 1280) * k),
      h: Math.round((v.videoHeight || 720) * k),
      done: false,
      get: (i) => maps[i],
      nearest(i) {
        if (maps[i]) return i;
        for (let d = 1; d < fr.n; d++) {
          if (maps[i - d]) return i - d;
          if (maps[i + d]) return i + d;
        }
        return -1;
      },
      want() {},
    };
    c.fr = fr;
    const src = clipSrc(v);
    const order = [...Array(fr.n).keys()].sort((a, b) => (a % 8 ? 1 : 0) - (b % 8 ? 1 : 0) || a - b);
    for (const i of order) {
      // The screen turned: the other shape's clip is captured next.
      if (clipSrc(v) !== src) return;
      const t = (i / Math.max(1, fr.n - 1)) * Math.max(0, v.duration - 0.04);
      await new Promise<void>((r) => {
        const done = () => r();
        v.addEventListener("seeked", done, { once: true });
        setTimeout(done, 1500);
        v.currentTime = t;
      });
      try {
        maps[i] = await createImageBitmap(v, { resizeWidth: fr.w, resizeHeight: fr.h, resizeQuality: "high" });
      } catch {
        return;
      }
      fresh = true;
    }
    fr.done = true;
  };
  /** A clip's frames: decoded once where the browser can, else captured by seeking. */
  const load = async (c: Clip) => {
    const v = c.video;
    v.pause();
    v.removeAttribute("autoplay");
    v.loop = false;
    v.muted = true;
    const src = clipSrc(v);
    if (src && opts.clips && canDecode()) {
      const fr = await decodeClip(src, phone ? 1080 : 1600, opts.clips, phone ? 24 : 40, () => (fresh = true));
      // The screen turned while it decoded: the other shape's file is queued already.
      if (clipSrc(v) !== src) return;
      if (fr) {
        c.fr = fr;
        fresh = true;
        // How its frames were made, for checks.
        v.dataset.frames = "decoded";
        return;
      }
    }
    v.dataset.frames = "seek";
    await capture(c);
  };
  // One clip at a time, in order: scene 1's first.
  let chain = Promise.resolve();
  const queue = (c: Clip) => (chain = chain.then(() => load(c)).catch(() => {}));
  if (scrub) {
    size();
    for (const c of clips) {
      const v = c.video;
      if (clipSrc(v)) queue(c);
      // A file the builder hands over later (engine-files) gives the video its source: start then.
      else
        new MutationObserver((_, mo) => {
          if (!v.getAttribute("src")) return;
          mo.disconnect();
          c.fr = null;
          queue(c);
        }).observe(v, { attributes: true, attributeFilter: ["src"] });
    }
  }

  /** Draws the frame pd asks for, blended with the next one; false while the clip has none yet. */
  const drawClip = (c: Clip) => {
    const fr = c.fr;
    if (!fr || !fr.n) return false;
    const at = pace(seg(pd, c.a, c.b));
    // Breathing at a hold: into the clip from its first frame, back from its last.
    const x = clamp(at + (at < 0.5 ? 1 : -1) * breath()) * (fr.n - 1);
    const i = Math.min(fr.n - 1, Math.floor(x));
    fr.want(i, dir);
    const j = fr.nearest(i);
    if (j < 0) return false;
    const a = fr.get(j)!;
    // The next frame over it, as much as the playhead has moved on: a slow scroll glides.
    const t = j === i ? x - i : 0;
    const b = t > 0.02 ? fr.get(i + 1) : undefined;
    const key = b ? `${j}+${t.toFixed(2)}` : `${j}`;
    if (key !== c.drawn) {
      const { canvas, ctx } = c;
      const s = Math.max(canvas.width / a.width, canvas.height / a.height);
      const w = a.width * s;
      const h = a.height * s;
      const f = c.fx.length ? c.fx[0] + ((c.fx[1] ?? c.fx[0]) - c.fx[0]) * (x / Math.max(1, fr.n - 1)) : undefined;
      along.set(c.shot, x / Math.max(1, fr.n - 1));
      const x0 = aim(f, canvas.width, w);
      const y0 = (canvas.height - h) / 2;
      ctx.imageSmoothingQuality = "high";
      ctx.globalAlpha = 1;
      ctx.drawImage(a, x0, y0, w, h);
      if (b) {
        ctx.globalAlpha = t;
        ctx.drawImage(b, x0, y0, w, h);
        ctx.globalAlpha = 1;
      }
      c.drawn = key;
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
        if (shape) shapeAt(open);
        lastOpen = open;
      }
    }
    for (const c of clips) {
      c.live = drawClip(c);
      c.canvas.style.visibility = c.live ? "visible" : "hidden";
    }
    if (framed) steer(lastOpen);
    // Once the clip before a shot scrubs, the film is one unbroken shot: the next shot comes in
    // with a short dissolve where its own clip begins (its first frames meet the clip before's
    // last one), or, for a still, where the clip before ends. Until then the shots cross-fade over
    // the clip's whole window, and a clip with no frames yet just plays.
    const clipOf = (i: number) => clips.find((c) => c.video.closest(".fm-shot") === shots[i]);
    const fadeIn = (i: number, from: Clip | undefined, win: [number, number]) => {
      const own = clipOf(i);
      if (calm) return +(pd >= (i === 1 ? 0.33 : 0.66));
      if (from?.live) return own?.live ? smooth(seg(pd, own.a, own.a + 0.035)) : smooth(seg(pd, from.b - 0.025, from.b + 0.015));
      return seg(pd, win[0], win[1]);
    };
    const first = clipOf(0);
    if (shots[1]) shots[1].style.opacity = fadeIn(1, first, [0.1, 0.45]).toFixed(3);
    if (shots[2]) shots[2].style.opacity = fadeIn(2, shots[1] ? clipOf(1) : first, [0.55, 0.9]).toFixed(3);
    hero.classList.toggle("scrub", !!first?.live);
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
    // Turned upright or back: the other shape's files, and its frames decoded afresh.
    const on = matchMedia(UPRIGHT).matches;
    if (on !== tall) {
      tall = on;
      if (upright(hero, on))
        for (const c of clips) {
          c.fx = fxOf(c.shot);
          c.fr = null;
          c.drawn = "";
          queue(c);
        }
    }
    measure();
    placePictures();
    if (scrub) size();
  });

  return {
    frame(hp, dt) {
      // The scroll's aim (not the smooth-scrolled page, so there is one smoothing, not two),
      // smoothed once with a 0.1 s time constant, so it feels the same at any frame rate.
      const k = calm ? 1 : 1 - Math.exp(-Math.min(dt, 0.1) / 0.1);
      const next = Math.abs(hp - sp) < 0.0004 ? hp : sp + (hp - sp) * k;
      const edit = opts.editing();
      const moving = next !== sp || next !== last || edit !== wasEdit;
      if (next !== sp) dir = next > sp ? 1 : -1;
      sp = next;
      pd = calm ? sp : filmAt(sp);
      wasEdit = edit;
      // At rest on scene 1 or 2 (not the last hold, where the final still covers the clip), the
      // film breathes; any scroll stops it at once.
      rest = moving ? 0 : rest + dt;
      const want = !calm && !edit && scrub && pd < 0.9 && rest > IDLE_AFTER ? 1 : 0;
      const was = amp;
      amp += (want - amp) * (1 - Math.exp(-Math.min(dt, 0.1) / (want > amp ? 1.2 : 0.12)));
      if (amp < 0.002 && !want) amp = 0;
      clock = amp ? clock + dt : 0;
      // A newly decoded frame may be the one this place asks for.
      if (moving || fresh || amp || was) apply();
      last = sp;
      return moving;
    },
    snap(hp) {
      sp = last = hp;
      pd = calm ? sp : filmAt(sp);
      apply();
    },
    resize() {
      measure();
      placePictures();
      if (scrub) size();
      apply();
    },
  };
}
