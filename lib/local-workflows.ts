// ComfyUI graphs (API format) for "Build with my computer", written from ComfyUI's own templates:
// Z-Image Turbo for the stills (Apache 2.0, ~16 GB) or FLUX.1 schnell fp8 for smaller cards, and
// Wan 2.2 for the clips: the 14B image-to-video pair from a start frame to an end frame (with the
// 4-step lightx2v LoRAs when present, or the 4-step distilled pair with them baked in), or the 5B
// text-image-to-video model from a start frame on smaller cards. On old or small cards (2 to 6 GB,
// such as a GTX 960M) LTX-Video 2B films forward from each still instead. Model files are the ones
// ComfyUI finds on the machine (lib/local-ai.ts reads them from /object_info), so renamed or
// quantised copies work too; a .gguf file loads through ComfyUI-GGUF (city96) by its own nodes.

export type Graph = Record<string, { class_type: string; inputs: Record<string, unknown> }>;

export interface StillModels {
  kind: "zimage" | "flux";
  unet?: string;
  clip?: string;
  vae?: string;
  ckpt?: string;
}

export interface ClipModels {
  kind: "wan14" | "wan5" | "ltxv";
  high?: string;
  low?: string;
  loraHigh?: string;
  loraLow?: string;
  /** The 14B pair is the 4-step distilled one (lightx2v baked in): fast without the LoRAs. */
  distilled?: boolean;
  unet?: string;
  clip: string;
  vae: string;
}

/** A diffusion model loader: ComfyUI-GGUF's for a .gguf file, ComfyUI's own otherwise. */
const unetNode = (name: string | undefined) =>
  name?.toLowerCase().endsWith(".gguf") ? { class_type: "UnetLoaderGGUF", inputs: { unet_name: name } } : { class_type: "UNETLoader", inputs: { unet_name: name, weight_dtype: "default" } };

/** A text encoder loader, the same way. */
const clipNode = (name: string | undefined, type: string) =>
  name?.toLowerCase().endsWith(".gguf") ? { class_type: "CLIPLoaderGGUF", inputs: { clip_name: name, type } } : { class_type: "CLIPLoader", inputs: { clip_name: name, type, device: "default" } };

const NEG = "blurry, low quality, distorted, deformed, watermark, text, letters, logo, subtitles, jpeg artifacts, flicker, cartoon, illustration";

/** A still from a written prompt. */
export function stillGraph(m: StillModels, prompt: string, seed: number, width: number, height: number): Graph {
  if (m.kind === "flux")
    return {
      "1": { class_type: "CheckpointLoaderSimple", inputs: { ckpt_name: m.ckpt } },
      "2": { class_type: "CLIPTextEncode", inputs: { clip: ["1", 1], text: prompt } },
      "3": { class_type: "CLIPTextEncode", inputs: { clip: ["1", 1], text: "" } },
      "4": { class_type: "EmptySD3LatentImage", inputs: { width, height, batch_size: 1 } },
      "5": { class_type: "KSampler", inputs: { model: ["1", 0], positive: ["2", 0], negative: ["3", 0], latent_image: ["4", 0], seed, steps: 4, cfg: 1, sampler_name: "euler", scheduler: "simple", denoise: 1 } },
      "6": { class_type: "VAEDecode", inputs: { samples: ["5", 0], vae: ["1", 2] } },
      "7": { class_type: "SaveImage", inputs: { images: ["6", 0], filename_prefix: "site-builder/still" } },
    };
  return {
    "1": unetNode(m.unet),
    "2": clipNode(m.clip, "lumina2"),
    "3": { class_type: "VAELoader", inputs: { vae_name: m.vae } },
    "4": { class_type: "ModelSamplingAuraFlow", inputs: { model: ["1", 0], shift: 3 } },
    "5": { class_type: "CLIPTextEncode", inputs: { clip: ["2", 0], text: prompt } },
    "6": { class_type: "ConditioningZeroOut", inputs: { conditioning: ["5", 0] } },
    "7": { class_type: "EmptySD3LatentImage", inputs: { width, height, batch_size: 1 } },
    "8": { class_type: "KSampler", inputs: { model: ["4", 0], positive: ["5", 0], negative: ["6", 0], latent_image: ["7", 0], seed, steps: 8, cfg: 1, sampler_name: "res_multistep", scheduler: "simple", denoise: 1 } },
    "9": { class_type: "VAEDecode", inputs: { samples: ["8", 0], vae: ["3", 0] } },
    "10": { class_type: "SaveImage", inputs: { images: ["9", 0], filename_prefix: "site-builder/still" } },
  };
}

/** A clip from a start frame (and, with the 14B pair, to an end frame) under a written move.
 * `start` and `end` are file names ComfyUI already holds (uploaded to its input folder). */
export function clipGraph(m: ClipModels, prompt: string, start: string, end: string | null, seed: number, width: number, height: number, frames: number): Graph {
  if (m.kind === "ltxv") return ltxvGraph(m, prompt, start, seed, width, height, frames);
  const fps = m.kind === "wan5" ? 24 : 16;
  const g: Graph = {
    "1": clipNode(m.clip, "wan"),
    "2": { class_type: "VAELoader", inputs: { vae_name: m.vae } },
    "3": { class_type: "CLIPTextEncode", inputs: { clip: ["1", 0], text: prompt } },
    "4": { class_type: "CLIPTextEncode", inputs: { clip: ["1", 0], text: NEG } },
    "5": { class_type: "LoadImage", inputs: { image: start } },
  };
  const tail = (images: [string, number]) => {
    g["90"] = { class_type: "SaveWEBM", inputs: { images, filename_prefix: "site-builder/clip", codec: "vp9", fps, crf: 24 } };
  };
  if (m.kind === "wan5") {
    g["10"] = unetNode(m.unet);
    g["11"] = { class_type: "ModelSamplingSD3", inputs: { model: ["10", 0], shift: 8 } };
    g["12"] = { class_type: "Wan22ImageToVideoLatent", inputs: { vae: ["2", 0], start_image: ["5", 0], width, height, length: frames, batch_size: 1 } };
    g["13"] = { class_type: "KSampler", inputs: { model: ["11", 0], positive: ["3", 0], negative: ["4", 0], latent_image: ["12", 0], seed, steps: 20, cfg: 5, sampler_name: "uni_pc", scheduler: "simple", denoise: 1 } };
    g["14"] = { class_type: "VAEDecode", inputs: { samples: ["13", 0], vae: ["2", 0] } };
    tail(["14", 0]);
    return g;
  }
  const lora = !m.distilled && !!(m.loraHigh && m.loraLow);
  const fast = lora || !!m.distilled;
  const steps = fast ? 4 : 20;
  const cfg = fast ? 1 : 3.5;
  const split = steps / 2;
  g["10"] = unetNode(m.high);
  g["11"] = unetNode(m.low);
  let high: [string, number] = ["10", 0];
  let low: [string, number] = ["11", 0];
  if (lora) {
    g["12"] = { class_type: "LoraLoaderModelOnly", inputs: { model: high, lora_name: m.loraHigh, strength_model: 1 } };
    g["13"] = { class_type: "LoraLoaderModelOnly", inputs: { model: low, lora_name: m.loraLow, strength_model: 1 } };
    high = ["12", 0];
    low = ["13", 0];
  }
  g["14"] = { class_type: "ModelSamplingSD3", inputs: { model: high, shift: fast ? 5 : 8 } };
  g["15"] = { class_type: "ModelSamplingSD3", inputs: { model: low, shift: fast ? 5 : 8 } };
  if (end) g["6"] = { class_type: "LoadImage", inputs: { image: end } };
  g["16"] = {
    class_type: "WanFirstLastFrameToVideo",
    inputs: { positive: ["3", 0], negative: ["4", 0], vae: ["2", 0], start_image: ["5", 0], ...(end ? { end_image: ["6", 0] } : {}), width, height, length: frames, batch_size: 1 },
  };
  g["17"] = {
    class_type: "KSamplerAdvanced",
    inputs: { model: ["14", 0], positive: ["16", 0], negative: ["16", 1], latent_image: ["16", 2], add_noise: "enable", noise_seed: seed, steps, cfg, sampler_name: "euler", scheduler: "simple", start_at_step: 0, end_at_step: split, return_with_leftover_noise: "enable" },
  };
  g["18"] = {
    class_type: "KSamplerAdvanced",
    inputs: { model: ["15", 0], positive: ["16", 0], negative: ["16", 1], latent_image: ["17", 0], add_noise: "disable", noise_seed: 0, steps, cfg, sampler_name: "euler", scheduler: "simple", start_at_step: split, end_at_step: 10000, return_with_leftover_noise: "disable" },
  };
  g["19"] = { class_type: "VAEDecode", inputs: { samples: ["18", 0], vae: ["2", 0] } };
  tail(["19", 0]);
  return g;
}

/** LTX-Video 2B (distilled, 8 steps) from a start frame: light enough for a 2 to 6 GB card. Width
 * and height snap to 32 and the length to 8n + 1, as the model wants. */
function ltxvGraph(m: ClipModels, prompt: string, start: string, seed: number, width: number, height: number, frames: number): Graph {
  const w = Math.max(256, Math.round(width / 32) * 32);
  const h = Math.max(256, Math.round(height / 32) * 32);
  const len = Math.max(9, Math.round((frames - 1) / 8) * 8 + 1);
  return {
    "1": clipNode(m.clip, "ltxv"),
    "2": { class_type: "VAELoader", inputs: { vae_name: m.vae } },
    "3": { class_type: "CLIPTextEncode", inputs: { clip: ["1", 0], text: prompt } },
    "4": { class_type: "CLIPTextEncode", inputs: { clip: ["1", 0], text: NEG } },
    "5": { class_type: "LoadImage", inputs: { image: start } },
    "10": unetNode(m.unet),
    "11": { class_type: "LTXVImgToVideo", inputs: { positive: ["3", 0], negative: ["4", 0], vae: ["2", 0], image: ["5", 0], width: w, height: h, length: len, batch_size: 1, strength: 1 } },
    "12": { class_type: "LTXVConditioning", inputs: { positive: ["11", 0], negative: ["11", 1], frame_rate: 24 } },
    "13": { class_type: "KSamplerSelect", inputs: { sampler_name: "lcm" } },
    "14": { class_type: "LTXVScheduler", inputs: { steps: 8, max_shift: 2.05, base_shift: 0.95, stretch: true, terminal: 0.1, latent: ["11", 2] } },
    "15": { class_type: "SamplerCustom", inputs: { model: ["10", 0], add_noise: true, noise_seed: seed, cfg: 1, positive: ["12", 0], negative: ["12", 1], sampler: ["13", 0], sigmas: ["14", 0], latent_image: ["11", 2] } },
    "16": { class_type: "VAEDecode", inputs: { samples: ["15", 0], vae: ["2", 0] } },
    "90": { class_type: "SaveWEBM", inputs: { images: ["16", 0], filename_prefix: "site-builder/clip", codec: "vp9", fps: 24, crf: 24 } },
  };
}

/** Picks the models a ComfyUI install has, by the names ComfyUI's templates download. */
export function pickModels(files: { unets: string[]; clips: string[]; vaes: string[]; loras: string[]; ckpts: string[] }): { still: StillModels | null; clip: ClipModels | null } {
  const find = (list: string[], re: RegExp) => list.find((f) => re.test(f));
  const zUnet = find(files.unets, /z[_-]?image.*turbo/i);
  const zClip = find(files.clips, /qwen[_-]?3[_-]?4b/i);
  const zVae = find(files.vaes, /^(.*[\\/])?ae\.safetensors$/i) ?? find(files.vaes, /flux.*vae|\bae\b/i);
  const flux = find(files.ckpts, /flux1?[_-]?schnell/i);
  const still: StillModels | null = zUnet && zClip && zVae ? { kind: "zimage", unet: zUnet, clip: zClip, vae: zVae } : flux ? { kind: "flux", ckpt: flux } : null;
  const umt5 = find(files.clips, /umt5/i);
  const high = find(files.unets, /wan2\.?2.*i2v.*high/i);
  const low = find(files.unets, /wan2\.?2.*i2v.*low/i);
  const vae21 = find(files.vaes, /wan_?2\.1.*vae/i);
  const five = find(files.unets, /wan2\.?2.*ti2v.*5b/i);
  const vae22 = find(files.vaes, /wan_?2\.2.*vae/i);
  const ltx = find(files.unets, /ltx.*2b.*distill/i) ?? find(files.unets, /ltx.*2b/i);
  const ltxVae = find(files.vaes, /ltx.*vae/i);
  const t5 = files.clips.find((f) => /t5.*xxl/i.test(f) && !/umt5/i.test(f));
  const distilled = (f: string) => /lightx2v|4-?steps?|distill/i.test(f);
  let clip: ClipModels | null = null;
  if (umt5 && high && low && vae21)
    clip =
      distilled(high) && distilled(low)
        ? { kind: "wan14", high, low, clip: umt5, vae: vae21, distilled: true }
        : { kind: "wan14", high, low, clip: umt5, vae: vae21, loraHigh: find(files.loras, /wan2\.?2.*i2v.*(lightx2v|4steps?).*high/i), loraLow: find(files.loras, /wan2\.?2.*i2v.*(lightx2v|4steps?).*low/i) };
  else if (umt5 && five && vae22) clip = { kind: "wan5", unet: five, clip: umt5, vae: vae22 };
  else if (ltx && ltxVae && t5) clip = { kind: "ltxv", unet: ltx, clip: t5, vae: ltxVae };
  return { still, clip };
}
