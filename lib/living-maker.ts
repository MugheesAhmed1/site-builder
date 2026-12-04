// "Your photo, living": the owner's own photo (their shop, their view, their dog) becomes a living
// photo (engine/runtime/living.ts), free and in their own browser. A free depth model (Depth
// Anything V2 Small, Apache-2.0) runs with transformers.js, loaded from the jsDelivr CDN only on
// click (it is not part of the site's bundle); the model's weights (about 25 MB, then cached by
// the browser) come from Hugging Face. It uses the GPU where the browser offers WebGPU, else
// WebAssembly (a few seconds either way). Nothing is uploaded.

const CDN = "https://cdn.jsdelivr.net/npm/@huggingface/transformers@4.3.2";
const MODEL = "onnx-community/depth-anything-v2-small";

export interface LivingResult {
  /** The photo, at most 1920 wide (WebP, or JPEG where the browser cannot write WebP). */
  photo: Blob;
  /** Its depth map, 960 wide, white near. */
  depth: Blob;
  focus: [number, number];
  tint: string;
}

type Pipe = (img: unknown) => Promise<{ depth: { width: number; height: number; data: Uint8Array | Uint8ClampedArray; channels: number } }>;
let pipe: Promise<Pipe> | null = null;

/** A native import of a URL, out of the bundler's sight (it would try to bundle the address). */
interface Lib {
  pipeline(task: string, model: string, o: object): Promise<unknown>;
  env: { backends: { onnx: { wasm: { wasmPaths?: string } } } };
  RawImage: { fromBlob(b: Blob): Promise<unknown> };
}
const importUrl = new Function("u", "return import(u)") as (u: string) => Promise<Lib>;
const lib = () => importUrl((globalThis as { __TRANSFORMERS__?: { url: string } }).__TRANSFORMERS__?.url ?? CDN);

/** The depth model, loaded once. __TRANSFORMERS__ can point it at other copies of the library. */
function depthModel(): Promise<Pipe> {
  pipe ??= (async () => {
    const o = (globalThis as { __TRANSFORMERS__?: { url: string; wasm?: string } }).__TRANSFORMERS__;
    const t = await lib();
    if (o?.wasm) t.env.backends.onnx.wasm.wasmPaths = o.wasm;
    const gpu = typeof navigator !== "undefined" && "gpu" in navigator;
    try {
      if (gpu) return (await t.pipeline("depth-estimation", MODEL, { device: "webgpu", dtype: "fp16" })) as Pipe;
    } catch {
      /* fall back to WebAssembly */
    }
    return (await t.pipeline("depth-estimation", MODEL, { dtype: "q8" })) as Pipe;
  })();
  pipe.catch(() => (pipe = null));
  return pipe;
}

const canvasOf = (w: number, h: number) => {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return c;
};
const blobOf = (c: HTMLCanvasElement, type: string, q: number) => new Promise<Blob>((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error("could not save the picture"))), type, q));

/** Grows the near (bright) parts by r pixels, so an edge passing over the background stays clean. */
function grow(px: Uint8ClampedArray | Uint8Array, w: number, h: number, r: number): Uint8Array {
  const tmp = new Uint8Array(px.length);
  const out = new Uint8Array(px.length);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      let m = 0;
      for (let k = Math.max(0, x - r); k <= Math.min(w - 1, x + r); k++) m = Math.max(m, px[y * w + k]);
      tmp[y * w + x] = m;
    }
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      let m = 0;
      for (let k = Math.max(0, y - r); k <= Math.min(h - 1, y + r); k++) m = Math.max(m, tmp[k * w + x]);
      out[y * w + x] = m;
    }
  return out;
}

export async function makeLiving(file: Blob, step: (what: string) => void = () => {}): Promise<LivingResult> {
  step("Reading your photo");
  const bmp = await createImageBitmap(file);
  const k = Math.min(1, 1920 / bmp.width);
  const W = Math.round(bmp.width * k);
  const H = Math.round(bmp.height * k);
  const big = canvasOf(W, H);
  big.getContext("2d")!.drawImage(bmp, 0, 0, W, H);
  bmp.close();
  let photo = await blobOf(big, "image/webp", 0.85);
  if (photo.type !== "image/webp") photo = await blobOf(big, "image/jpeg", 0.88);

  step("Loading the free depth model (once, about 25 MB)");
  const model = await depthModel();
  step("Measuring the depth of your photo");
  const t = await lib();
  const out = (await model(await t.RawImage.fromBlob(photo))).depth;

  // To 960 wide, one channel.
  const dw = 960;
  const dh = Math.max(1, Math.round((dw * H) / W));
  const src = canvasOf(out.width, out.height);
  const sctx = src.getContext("2d")!;
  const id = sctx.createImageData(out.width, out.height);
  for (let i = 0; i < out.width * out.height; i++) {
    const v = out.data[i * out.channels];
    id.data[i * 4] = id.data[i * 4 + 1] = id.data[i * 4 + 2] = v;
    id.data[i * 4 + 3] = 255;
  }
  sctx.putImageData(id, 0, 0);
  const small = canvasOf(dw, dh);
  const ctx = small.getContext("2d", { willReadFrequently: true })!;
  ctx.drawImage(src, 0, 0, dw, dh);
  const rgba = ctx.getImageData(0, 0, dw, dh).data;
  const raw = new Uint8Array(dw * dh);
  for (let i = 0; i < raw.length; i++) raw[i] = rgba[i * 4];
  const grown = grow(raw, dw, dh, 3);
  const g = ctx.createImageData(dw, dh);
  for (let i = 0; i < grown.length; i++) {
    g.data[i * 4] = g.data[i * 4 + 1] = g.data[i * 4 + 2] = grown[i];
    g.data[i * 4 + 3] = 255;
  }
  ctx.putImageData(g, 0, 0);
  const soft = canvasOf(dw, dh);
  const softCtx = soft.getContext("2d")!;
  softCtx.filter = "blur(1.2px)";
  softCtx.drawImage(small, 0, 0);
  const depth = await blobOf(soft, "image/png", 1);

  // Where the subject stands: what stands out of its own row of depth.
  let sx = 0;
  let sy = 0;
  let sw = 0;
  for (let y = 0; y < dh; y++) {
    const row = Array.from(raw.subarray(y * dw, (y + 1) * dw)).sort((a, b) => a - b);
    const mid = row[dw >> 1];
    for (let x = 0; x < dw; x++) {
      const v = Math.max(0, raw[y * dw + x] - mid) ** 2;
      sx += v * x;
      sy += v * y;
      sw += v;
    }
  }
  const focus: [number, number] = sw < 1 ? [0.5, 0.5] : [+(sx / sw / dw).toFixed(3), +Math.max(0, sy / sw / dh - 0.05).toFixed(3)];

  // The colour of the distance, for the haze.
  const look = canvasOf(dw, dh);
  const lctx = look.getContext("2d", { willReadFrequently: true })!;
  lctx.drawImage(big, 0, 0, dw, dh);
  const px = lctx.getImageData(0, 0, dw, dh).data;
  const sum = [0, 0, 0];
  let n = 0;
  for (let i = 0; i < raw.length; i++)
    if (raw[i] < 60) {
      sum[0] += px[i * 4];
      sum[1] += px[i * 4 + 1];
      sum[2] += px[i * 4 + 2];
      n++;
    }
  const tint = n > 200 ? sum.map((v) => +(v / n / 255).toFixed(3)).join(",") : "0.6,0.66,0.74";
  return { photo, depth, focus, tint };
}
