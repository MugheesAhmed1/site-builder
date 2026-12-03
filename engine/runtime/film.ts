// The scroll film (data-vfilm): a pinned clip whose playhead follows the scroll, like scrubbing
// a timeline. The camera pushes in on each of three beats and settles between them, and the
// beat's words come and go with it.
//
// Smooth scrubbing needs the whole clip in memory: seeking a half-downloaded stream stalls. So
// the clip is fetched as one blob first (clips are kept under ~4 MB), and only then shown. The
// playhead eases toward the scroll position and a new seek is only asked for when the last one
// has finished, which keeps the decoder from queueing up seeks it cannot keep up with.
//
// The main loop (index.ts) measures each film once per layout change and calls frame() with the
// scroll position, so a frame never reads layout.

const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
const smooth = (t: number) => t * t * (3 - 2 * t);

export interface Film {
  measure(scrollY: number): void;
  frame(y: number, vh: number, dt: number): void;
}

export function films(): Film[] {
  const out: Film[] = [];
  document.querySelectorAll<HTMLElement>("[data-vfilm]").forEach((sec) => {
    const video = sec.querySelector<HTMLVideoElement>("video[data-film]");
    if (!video) return;
    const beats = Array.from(sec.querySelectorAll<HTMLElement>(".vf-beat"));
    const src = video.dataset.film!;
    let ready = false;

    const start = (url: string) => {
      video.src = url;
      video.addEventListener(
        "loadeddata",
        () => {
          ready = true;
          video.classList.add("ok");
          if (reduced) {
            video.loop = true;
            video.play().catch(() => {});
          }
        },
        { once: true },
      );
      video.load();
    };
    // Fetch only when the section is near, so the opening is not slowed by it.
    new IntersectionObserver(
      ([e], io) => {
        if (!e.isIntersecting) return;
        io.disconnect();
        fetch(src)
          .then((r) => (r.ok ? r.blob() : Promise.reject()))
          .then((b) => start(URL.createObjectURL(b)))
          .catch(() => start(src));
      },
      { rootMargin: "150% 0px" },
    ).observe(sec);

    let top = 0;
    let h = 1;
    let shown = 0;
    let beat = -2;
    let zoom = 1.04;
    let last = "";
    out.push({
      measure(y) {
        const r = sec.getBoundingClientRect();
        top = r.top + y;
        h = r.height;
      },
      frame(y, vh, dt) {
        // Only near the section.
        if (y + vh < top - vh * 0.5 || y > top + h + vh * 0.5) return;
        const rel = top - y;
        const p = Math.min(1, Math.max(0, -rel / Math.max(1, h - vh)));
        const ps = p.toFixed(4);
        if (ps !== last) {
          sec.style.setProperty("--p", ps);
          last = ps;
        }

        // Words: one beat per third, the first from the moment the section pins.
        const b = rel > vh * 0.35 ? -1 : Math.min(beats.length - 1, Math.floor(p * beats.length * 0.999));
        if (b !== beat) {
          beats.forEach((el, i) => el.classList.toggle("on", i === b));
          beat = b;
        }
        if (reduced || !ready || !video.duration) return;

        // Playhead: ease toward the scroll (frame-rate independent), seek only when the decoder is free.
        const target = p * Math.max(0, video.duration - 0.05);
        shown += (target - shown) * (1 - Math.exp(-11 * dt));
        if (!video.seeking && Math.abs(video.currentTime - shown) > 1 / 40) video.currentTime = shown;

        // Camera: push in to each beat's middle, ease back out between beats; drift a little sideways.
        const local = (p * beats.length) % 1;
        const push = smooth(Math.sin(Math.PI * local));
        const want = 1.04 + 0.22 * push + 0.06 * p;
        zoom += (want - zoom) * (1 - Math.exp(-9 * dt));
        const side = beat % 2 ? -1 : 1;
        video.style.transform = `scale(${zoom.toFixed(4)}) translate3d(${(side * push * 1.6).toFixed(3)}%,${(-push * 1.2).toFixed(3)}%,0)`;
      },
    });
  });
  return out;
}
