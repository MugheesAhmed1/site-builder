// The scroll film (data-vfilm): a pinned section whose clip plays by itself, at its own speed,
// while it is on screen. The scroll moves the story on: the camera pushes in on each of three
// beats and settles between them, the beat's words come and go, and the bar fills.
//
// The scroll does not drive the clip's playhead. Scrubbing froze the picture whenever the visitor
// stopped scrolling and raced it on a flick of the wheel. Instead the story follows a smoothed
// copy of the scroll with a top speed (follow()), so a sudden scroll glides through the beats
// rather than snapping, and each beat's words get time to show.
//
// The clip streams in only when the section is near, and pauses while it is off screen.
//
// The main loop (index.ts) measures each film once per layout change and calls frame() with the
// scroll position, so a frame never reads layout.

const reduced = typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
const smooth = (t: number) => t * t * (3 - 2 * t);
const damp = (rate: number, dt: number) => 1 - Math.exp(-rate * dt);

/** Fastest the story moves, in whole films per second: a flick through all three beats takes about 1.7 s. */
export const TOP_SPEED = 0.6;

/** One frame of the story's progress chasing the scroll's: eased, and never faster than TOP_SPEED. */
export function follow(shown: number, scroll: number, dt: number): number {
  const cap = TOP_SPEED * dt;
  const step = (scroll - shown) * damp(7, dt);
  return shown + (step > cap ? cap : step < -cap ? -cap : step);
}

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
    const n = Math.max(1, beats.length);
    video.muted = true;
    video.loop = true;
    video.playsInline = true;

    // Plays while any of the section is on screen, rests otherwise. play() also starts the
    // download where the browser waits for it (iOS), so the picture never waits on a scroll.
    let near = false;
    let visible = false;
    const run = () => {
      if (near && visible && !reduced) video.play().catch(() => {});
      else if (!video.paused) video.pause();
    };
    video.addEventListener("loadeddata", () => video.classList.add("ok"), { once: true });
    video.addEventListener("playing", () => video.classList.add("ok"), { once: true });
    new IntersectionObserver(
      ([e], io) => {
        if (!e.isIntersecting) return;
        io.disconnect();
        near = true;
        // A file kept in the builder's browser arrives later (engine-files) and sets it then.
        if (video.dataset.film) {
          video.src = video.dataset.film;
          video.load();
        }
        run();
      },
      { rootMargin: "150% 0px" },
    ).observe(sec);
    new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      run();
    }).observe(sec);

    let top = 0;
    let h = 1;
    let away = true;
    let shown = 0;
    let beat = -2;
    let push = 0;
    let side = 1;
    let lastP = "";
    let lastT = "";
    out.push({
      measure(y) {
        const r = sec.getBoundingClientRect();
        top = r.top + y;
        h = r.height;
      },
      frame(y, vh, dt) {
        // Only near the section. Coming back to it, the story starts where the scroll is.
        if (y + vh < top - vh * 0.5 || y > top + h + vh * 0.5) {
          away = true;
          return;
        }
        const rel = top - y;
        const p = Math.min(1, Math.max(0, -rel / Math.max(1, h - vh)));
        shown = away || reduced ? p : follow(shown, p, dt);
        away = false;

        const ps = shown.toFixed(4);
        if (ps !== lastP) {
          sec.style.setProperty("--p", ps);
          lastP = ps;
        }

        // Words: one beat per third, the first from the moment the section pins.
        const b = rel > vh * 0.35 ? -1 : Math.min(beats.length - 1, Math.floor(shown * n * 0.999));
        if (b !== beat) {
          beats.forEach((el, i) => el.classList.toggle("on", i === b));
          beat = b;
        }
        if (reduced) return;

        // Camera: a slow push in to each beat's middle, easing back out between beats, with a
        // little sideways drift that changes side with the beat.
        const local = (shown * n) % 1;
        push += (smooth(Math.sin(Math.PI * local)) - push) * damp(4, dt);
        side += ((beat % 2 ? -1 : 1) - side) * damp(3, dt);
        const zoom = 1.04 + 0.12 * push + 0.05 * shown;
        const t = `scale(${zoom.toFixed(4)}) translate3d(${(side * push * 1.2).toFixed(3)}%,${(-push * 0.9).toFixed(3)}%,0)`;
        if (t !== lastT) {
          video.style.transform = t;
          lastT = t;
        }
      },
    });
  });
  return out;
}
