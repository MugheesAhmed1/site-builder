// How open a layout's frame is at a point of the film (engine/layouts.ts: "F" framed, "O" open,
// one letter per scene). The frame opens or closes over the moves between scenes, smoothly, so the
// reel (words, clips) and the 3D studio film agree on it.

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const seg = (t: number, a: number, b: number) => clamp((t - a) / (b - a));
const smooth = (t: number) => t * t * (3 - 2 * t);

/** 0 framed .. 1 open, from the film's smoothed progress. With reduced motion it switches at thirds. */
export function openAt(pd: number, frames = "OOO", calm = false): number {
  const o = [0, 1, 2].map((i) => (frames[i] === "F" ? 0 : 1));
  if (calm) return o[pd < 0.33 ? 0 : pd < 0.66 ? 1 : 2];
  return pd < 0.5 ? o[0] + (o[1] - o[0]) * smooth(seg(pd, 0.12, 0.42)) : o[1] + (o[2] - o[1]) * smooth(seg(pd, 0.58, 0.88));
}
