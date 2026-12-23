import { Space, SpaceError, type SpaceOptions } from "./hf-space";

// "Build with free AI": the film's stills and clips come from public Hugging Face Spaces on
// ZeroGPU, the same open models the local kit ran (Z-Image Turbo for stills, Wan 2.2 14B with the
// 4-step Lightning LoRA for the moves), so nothing has to run on the person's computer.
// Used by our Vercel routes (app/api/cloud/*, with the site's HF_TOKEN) and by the browser as a
// fallback (the visitor's own free allowance). Inputs are sent in the Space's own order; the
// Spaces were read on 2026-12-22 (Z-Image Turbo on Gradio 6.0, the Wan Spaces on 5.44 and 6.1).

export const STILL_SPACE = "Tongyi-MAI/Z-Image-Turbo";
/** First-and-last-frame Wan 2.2 (each move ends exactly on the next still), then a plain
 * image-to-video Wan 2.2 when the first is down. */
export const CLIP_SPACES = ["r3gm/wan2-2-fp8da-aoti-preview", "zerogpu-aoti/wan2-2-fp8da-aoti-faster"] as const;

export const CREDITS = "Stills: Z-Image Turbo by Tongyi-MAI (Apache 2.0). Clips: Wan 2.2 by Wan-AI (Apache 2.0) with the Lightx2v step-distill LoRA. Run on our own free GPU (Modal) or free on Hugging Face ZeroGPU.";

// The Wan Spaces' own default negative prompt (Wan's recommended one), plus words and logos.
const NEGATIVE =
  "色调艳丽, 过曝, 静态, 细节模糊不清, 字幕, 风格, 作品, 画作, 画面, 静止, 整体发灰, 最差质量, 低质量, JPEG压缩残留, 丑陋的, 残缺的, 多余的手指, 画得不好的手部, 画得不好的脸部, 畸形的, 毁容的, 形态畸形的肢体, 手指融合, 静止不动的画面, 杂乱的背景, 三条腿, 背景人很多, 倒着走, text, watermark, logo";

/** Seconds of each move: 80 frames at Wan's 16 fps, the length the reel's clip windows expect. */
export const CLIP_SECONDS = 5;

const seedOf = (n: number) => Math.abs(Math.floor(n)) % 2 ** 31;

/** One 1280 x 720 photograph. Z-Image Turbo takes 8 steps; the seed keeps a film's look steady. */
export async function makeStill(prompt: string, seed: number, opts: SpaceOptions = {}): Promise<Blob> {
  const s = new Space(STILL_SPACE, opts);
  const out = await s.call("generate", [prompt.slice(0, 1500), "1280x720 ( 16:9 )", seedOf(seed), 8, 3, false, []]);
  return s.file(out[0]);
}

/** A move from one still into the next (832 x 480, 5 s). */
export async function makeClip(first: Blob, last: Blob | null, prompt: string, seed: number, opts: SpaceOptions = {}): Promise<Blob> {
  let lastErr: unknown;
  for (const id of CLIP_SPACES) {
    try {
      const s = new Space(id, opts);
      const a = await s.upload(first, "first.jpg");
      if (id === CLIP_SPACES[0]) {
        const b = last ? await s.upload(last, "last.jpg") : null;
        // input_image, last_image, prompt, steps, negative, seconds, guidance, guidance 2, seed,
        // random seed, quality, scheduler, flow shift, frame multiplier, video component, safe mode,
        // safety checker
        const out = await s.call("generate_video", [a, b, prompt.slice(0, 1500), 6, NEGATIVE, CLIP_SECONDS, 1, 1, seedOf(seed), false, 6, "UniPCMultistep", 3, 16, true, false, true]);
        return await s.file(out[0]);
      }
      // input_image, prompt, steps, negative, seconds, guidance, guidance 2, seed, random seed
      const out = await s.call("generate_video", [a, prompt.slice(0, 1500), 6, NEGATIVE, CLIP_SECONDS, 1, 1, seedOf(seed), false]);
      return await s.file(out[0]);
    } catch (e) {
      lastErr = e;
      // Out of allowance holds for every Space alike; only a busy or changed Space passes on.
      if ((e as Error).name === "AbortError" || (e instanceof SpaceError && e.kind === "quota")) throw e;
    }
  }
  throw lastErr;
}
