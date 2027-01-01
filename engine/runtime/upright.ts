// The upright phone version of a library film (gpu/refilm.py --tall): on a screen held upright a
// film plays its 720 x 1280 clips and stills, anywhere wider its landscape ones. The kit lists both
// (engine/kit.ts): a <video> picks its file from its <source media> as it loads, so a phone never
// fetches the landscape clip; pictures and posters are set here; and when the screen turns (or the
// editor switches to its phone view) everything is swapped to the other shape.

/** A screen this shape or taller plays the upright version. */
export const UPRIGHT = "(max-aspect-ratio: 4/5)";

const full = (u: string) => {
  try {
    return new URL(u, document.baseURI).href;
  } catch {
    return u;
  }
};

/** The file a video plays, or will once it loads: its own src, else the first <source> that fits. */
export function clipSrc(v: HTMLVideoElement): string {
  if (v.getAttribute("src")) return v.src;
  if (v.currentSrc) return v.currentSrc;
  for (const s of Array.from(v.querySelectorAll("source"))) if (!s.media || matchMedia(s.media).matches) return s.src;
  return "";
}

/** Puts every picture and clip under root that has both shapes into one of them, with its shot's
 * subject place (data-fx) to match. True when a file changed. */
export function upright(root: ParentNode, on: boolean): boolean {
  let changed = false;
  for (const el of Array.from(root.querySelectorAll<HTMLVideoElement | HTMLImageElement>("video[data-tall],img[data-tall]"))) {
    const want = (on ? el.dataset.tall : el.dataset.wide) ?? "";
    if (!want) continue;
    if (el instanceof HTMLVideoElement) {
      const poster = on ? el.dataset.posterTall : el.dataset.posterWide;
      if (poster && el.getAttribute("poster") !== poster) el.setAttribute("poster", poster);
      if (clipSrc(el) !== full(want)) {
        el.setAttribute("src", want);
        changed = true;
      }
    } else if (el.getAttribute("src") !== want) {
      el.setAttribute("src", want);
      changed = true;
    }
    const shot = el.parentElement;
    if (shot && shot.dataset.fxTall) {
      if (shot.dataset.fxWide === undefined) shot.dataset.fxWide = shot.dataset.fx ?? "";
      const fx = on ? shot.dataset.fxTall : shot.dataset.fxWide;
      if (shot.dataset.fx !== fx) shot.dataset.fx = fx;
    }
  }
  return changed;
}
