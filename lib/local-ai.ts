import { COPY_SCHEMA, COPY_SYSTEM, applyCopy, copyPrompt, parseCopy } from "./local-copy";
import { clipGraph, pickModels, stillGraph, type ClipModels, type Graph, type StillModels } from "./local-workflows";
import KITS from "./ai-models.json";
import type { SiteSpec } from "@/engine/types";

// "Build with my computer": the browser talks straight to AI that runs on the person's own
// machine, so it costs nothing and nothing leaves it. A language model (Ollama, or anything with an
// OpenAI-style API such as LM Studio or llama.cpp) writes the site's words and shot list
// (lib/local-copy.ts); ComfyUI paints a still for each scene and films the moves between them
// (lib/local-workflows.ts). Both must allow this site's origin (the setup guide at /local).
//
// ComfyUI can also run on Kaggle's free graphics cards (lib/ai-models.json, scripts/kaggle): either
// live, through the address the notebook prints (two cards = two addresses, so both moves film at
// once), or as a film job the editor copies, the notebook makes and the editor reads back as a zip.

export interface LocalSettings {
  /** The language model server: Ollama's root (http://127.0.0.1:11434) or an OpenAI-style /v1 root. */
  llm: string;
  /** The model to use; empty picks the best one the server has. */
  model: string;
  /** ComfyUI's address. */
  comfy: string;
  /** A second ComfyUI (Kaggle's second graphics card): it paints the stills, then both film at once. */
  comfy2: string;
  /** Picture size: "light" for old or small cards (2 to 6 GB), "fast" (clips 832 x 480) or "best"
   * (1280 x 720, needs 24 GB or more). */
  quality: Quality;
}

export type Quality = "light" | "fast" | "best";

export const DEFAULT_SETTINGS: LocalSettings = { llm: "http://127.0.0.1:11434", model: "", comfy: "http://127.0.0.1:8188", comfy2: "", quality: "fast" };
const KEY = "local-ai:v1";

export function loadSettings(): LocalSettings {
  try {
    return { ...DEFAULT_SETTINGS, ...(JSON.parse(localStorage.getItem(KEY) ?? "{}") as Partial<LocalSettings>) };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}
export function saveSettings(s: LocalSettings) {
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    /* settings stay for this visit */
  }
}

const trim = (u: string) => u.trim().replace(/\/+$/, "");

/** Models that write this kind of copy well, best first (by name, so any size or quant matches). */
const PREFERRED = [/qwen3?\.?\d*.*coder/i, /qwen4/i, /qwen3\.[6-9]/i, /devstral/i, /glm-?4/i, /qwen3/i, /gpt-oss/i, /gemma/i, /mistral/i, /llama/i, /qwen2\.5/i];

export interface LlmStatus {
  ok: boolean;
  kind?: "ollama" | "openai";
  models: string[];
  model?: string;
  error?: string;
}

export interface ComfyStatus {
  ok: boolean;
  still: StillModels | null;
  clip: ClipModels | null;
  error?: string;
}

async function getJson(url: string, init?: RequestInit, ms = 6000): Promise<unknown> {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), ms);
  try {
    const res = await fetch(url, { ...init, signal: init?.signal ?? ctl.signal });
    if (!res.ok) throw new Error(`${res.status} ${(await res.text().catch(() => "")).slice(0, 300)}`);
    return await res.json();
  } finally {
    clearTimeout(t);
  }
}

const reach = (what: string, e: unknown) =>
  e instanceof TypeError || (e as Error)?.name === "AbortError" ? `Can't reach ${what}. Is it running, and does it allow this site (see the setup guide)?` : String((e as Error)?.message ?? e);

export async function llmStatus(s: LocalSettings): Promise<LlmStatus> {
  const base = trim(s.llm);
  try {
    const j = (await getJson(base + "/api/tags")) as { models?: { name: string }[] };
    if (Array.isArray(j.models)) return finish("ollama", j.models.map((m) => m.name));
  } catch {
    /* not Ollama: try the OpenAI-style list */
  }
  try {
    const root = /\/v1$/.test(base) ? base : base + "/v1";
    const j = (await getJson(root + "/models")) as { data?: { id: string }[] };
    return finish("openai", (j.data ?? []).map((m) => m.id));
  } catch (e) {
    return { ok: false, models: [], error: reach("the language model server", e) };
  }
  function finish(kind: "ollama" | "openai", models: string[]): LlmStatus {
    const usable = models.filter((m) => !/embed|whisper|tts|vision-only/i.test(m));
    const model = s.model && usable.includes(s.model) ? s.model : (PREFERRED.map((re) => usable.find((m) => re.test(m))).find(Boolean) ?? usable[0]);
    return model ? { ok: true, kind, models: usable, model } : { ok: false, kind, models: usable, error: "The server is running but has no model yet. Pull one, for example: ollama pull qwen3-coder:30b" };
  }
}

/** The file names a ComfyUI loader offers, in either shape /object_info answers with. */
function optionsOf(info: unknown, node: string, input: string): string[] {
  const spec = (info as Record<string, { input?: { required?: Record<string, unknown> } }>)?.[node]?.input?.required?.[input];
  if (!Array.isArray(spec)) return [];
  if (Array.isArray(spec[0])) return spec[0] as string[];
  const opts = (spec[1] as { options?: string[] } | undefined)?.options;
  return Array.isArray(opts) ? opts : [];
}

export async function comfyStatus(s: LocalSettings): Promise<ComfyStatus> {
  const base = trim(s.comfy);
  try {
    const get = (node: string) => getJson(`${base}/object_info/${node}`);
    const none = () => ({});
    const [u, c, v, l, k, gu, gc] = await Promise.all([get("UNETLoader"), get("CLIPLoader"), get("VAELoader"), get("LoraLoaderModelOnly").catch(none), get("CheckpointLoaderSimple").catch(none), get("UnetLoaderGGUF").catch(none), get("CLIPLoaderGGUF").catch(none)]);
    const picked = pickModels({
      // .gguf files show only in ComfyUI-GGUF's loaders (when that node pack is installed).
      unets: [...optionsOf(u, "UNETLoader", "unet_name"), ...optionsOf(gu, "UnetLoaderGGUF", "unet_name")],
      clips: [...new Set([...optionsOf(c, "CLIPLoader", "clip_name"), ...optionsOf(gc, "CLIPLoaderGGUF", "clip_name")])],
      vaes: optionsOf(v, "VAELoader", "vae_name"),
      loras: optionsOf(l, "LoraLoaderModelOnly", "lora_name"),
      ckpts: optionsOf(k, "CheckpointLoaderSimple", "ckpt_name"),
    });
    return { ok: true, ...picked };
  } catch (e) {
    return { ok: false, still: null, clip: null, error: reach("ComfyUI", e) };
  }
}

/** The local model rewrites the draft's words and shot list. */
export async function writeCopy(s: LocalSettings, st: LlmStatus, spec: SiteSpec, signal?: AbortSignal): Promise<SiteSpec> {
  const base = trim(s.llm);
  const messages = [
    { role: "system", content: COPY_SYSTEM },
    { role: "user", content: copyPrompt(spec) },
  ];
  let text = "";
  if (st.kind === "ollama") {
    const res = await fetch(base + "/api/chat", {
      method: "POST",
      signal,
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ model: st.model, messages, stream: false, format: COPY_SCHEMA, options: { num_ctx: 16384, temperature: 0.6 } }),
    });
    if (!res.ok) throw new Error(`The language model answered ${res.status}: ${(await res.text()).slice(0, 200)}`);
    text = ((await res.json()) as { message?: { content?: string } }).message?.content ?? "";
  } else {
    const root = /\/v1$/.test(base) ? base : base + "/v1";
    const ask = (structured: boolean) =>
      fetch(root + "/chat/completions", {
        method: "POST",
        signal,
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ model: st.model, messages, temperature: 0.6, ...(structured ? { response_format: { type: "json_schema", json_schema: { name: "site", schema: COPY_SCHEMA } } } : {}) }),
      });
    let res = await ask(true);
    // Some servers don't take an output schema: ask again for plain JSON.
    if (res.status === 400 || res.status === 422) res = await ask(false);
    if (!res.ok) throw new Error(`The language model answered ${res.status}: ${(await res.text()).slice(0, 200)}`);
    text = ((await res.json()) as { choices?: { message?: { content?: string } }[] }).choices?.[0]?.message?.content ?? "";
  }
  return applyCopy(spec, parseCopy(text));
}

/** Puts an image in ComfyUI's input folder; returns the name LoadImage takes. */
async function upload(base: string, image: Blob, name: string): Promise<string> {
  const form = new FormData();
  form.append("image", new File([image], name, { type: image.type || "image/png" }));
  form.append("overwrite", "true");
  const j = (await getJson(base + "/upload/image", { method: "POST", body: form }, 60000)) as { name: string; subfolder?: string };
  return j.subfolder ? `${j.subfolder}/${j.name}` : j.name;
}

/** Runs a graph and returns its first saved file. ComfyUI works through its queue in order. */
async function run(base: string, graph: Graph, signal: AbortSignal | undefined, tick?: (seconds: number) => void): Promise<Blob> {
  const res = await fetch(base + "/prompt", { method: "POST", signal, headers: { "content-type": "application/json" }, body: JSON.stringify({ prompt: graph, client_id: "site-builder" }) });
  const j = (await res.json().catch(() => ({}))) as { prompt_id?: string; error?: { message?: string }; node_errors?: Record<string, { errors?: { message?: string; details?: string }[] }> };
  if (!res.ok || !j.prompt_id) {
    const first = Object.values(j.node_errors ?? {})[0]?.errors?.[0];
    throw new Error(`ComfyUI refused the job: ${first ? `${first.message} ${first.details ?? ""}` : (j.error?.message ?? res.status)}`.trim());
  }
  const id = j.prompt_id;
  const t0 = Date.now();
  for (;;) {
    if (signal?.aborted) {
      await fetch(base + "/interrupt", { method: "POST" }).catch(() => {});
      throw new DOMException("Stopped", "AbortError");
    }
    await new Promise((r) => setTimeout(r, 2000));
    tick?.(Math.round((Date.now() - t0) / 1000));
    const h = ((await getJson(`${base}/history/${id}`, undefined, 15000).catch(() => ({}))) as Record<string, { status?: { status_str?: string; messages?: [string, { exception_message?: string }][] }; outputs?: Record<string, Record<string, { filename: string; subfolder: string; type: string }[]>> }>)[id];
    if (!h) continue;
    if (h.status?.status_str === "error") {
      const msg = h.status.messages?.find((m) => m[0] === "execution_error")?.[1]?.exception_message;
      throw new Error(`ComfyUI stopped with an error${msg ? `: ${msg.trim().slice(0, 300)}` : ""}.`);
    }
    for (const out of Object.values(h.outputs ?? {}))
      for (const files of Object.values(out))
        if (Array.isArray(files) && files[0]?.filename) {
          const f = files[0];
          const view = await fetch(`${base}/view?${new URLSearchParams({ filename: f.filename, subfolder: f.subfolder ?? "", type: f.type ?? "output" })}`, { signal });
          if (!view.ok) throw new Error(`ComfyUI made the file but would not send it (${view.status}).`);
          return await view.blob();
        }
    if (h.status?.status_str === "success") throw new Error("ComfyUI finished without saving a file.");
  }
}

export interface MediaJob {
  /** Called as each piece is ready: a still for a scene, then a clip that replaces it. */
  onMedia: (scene: number, kind: "image" | "video", file: Blob) => void | Promise<void>;
  /** What is happening now, for the progress line. */
  onStep: (text: string, done: number, total: number) => void;
  signal?: AbortSignal;
}

/** What one film is made of: three stills, then the two moves between them (scene 1 moves into
 * scene 2, scene 2 into scene 3), as the build prompt asks. Scene 3 holds on its still, which is
 * where the second move ends. `stillName(i)` is the name ComfyUI's input folder holds still i by. */
export function filmPlan(cs: Pick<ComfyStatus, "still" | "clip">, spec: SiteSpec, quality: Quality, stillName: (i: number) => string) {
  const shoot = spec.shoot;
  if (!shoot || !cs.still) return null;
  const still = cs.still;
  const seed = (spec.seed * 7919 + 17) % 2 ** 31;
  const [sw, sh] = quality === "best" ? [1344, 768] : quality === "light" ? [1024, 576] : [1280, 720];
  const stills = [0, 1, 2].map((i) => ({ scene: i, graph: stillGraph(still, `${shoot.stills[i]}, ${shoot.look}`, seed + i, sw, sh) }));
  const clip = cs.clip;
  if (!clip) return { stills, clips: [] };
  const [w, h] =
    clip.kind === "ltxv" ? (quality === "best" ? [1216, 704] : quality === "light" ? [768, 416] : [1024, 576])
    : clip.kind === "wan5" ? (quality === "best" ? [1280, 704] : [960, 544])
    : quality === "best" ? [1280, 720] : [832, 480];
  const frames = clip.kind === "wan5" ? 121 : clip.kind === "ltxv" ? 97 : 81;
  const motion = "slow motion, locked-off camera, smooth continuous movement, photorealistic";
  const clips = [0, 1].map((i) => {
    const end = clip.kind === "wan14" ? stillName(i + 1) : null;
    return { scene: i, needs: end ? [i, i + 1] : [i], graph: clipGraph(clip, `${shoot.moves[i]}, ${motion}`, stillName(i), end, seed + 10 + i, w, h, frames) };
  });
  return { stills, clips };
}

const stillFile = (spec: SiteSpec, i: number) => `site-builder-${spec.seed}-${i + 1}.png`;

/** The film's media on the person's machine (or a Kaggle notebook): the stills first, each shown as
 * soon as it is painted, then the two moves. With a second ComfyUI (Kaggle's second card) the
 * stills are painted there, it lets go of the image model, and both moves film at once. */
export async function makeMedia(s: LocalSettings, cs: ComfyStatus, spec: SiteSpec, job: MediaJob): Promise<void> {
  const base = trim(s.comfy);
  const plan = filmPlan(cs, spec, s.quality, (i) => stillFile(spec, i));
  if (!plan) throw new Error("ComfyUI has no image model yet (see the setup guide).");
  let second: string | null = trim(s.comfy2 ?? "") || null;
  if (second) {
    const cs2 = await comfyStatus({ ...s, comfy: second });
    // The second card helps only when it holds the same models.
    if (!cs2.ok || cs2.still?.kind !== cs.still?.kind || (plan.clips.length && cs2.clip?.kind !== cs.clip?.kind)) second = null;
  }
  const painter = second ?? base;
  const total = plan.stills.length + plan.clips.length;
  let done = 0;
  const stills: Blob[] = [];
  for (const st of plan.stills) {
    const what = `Painting the still for scene ${st.scene + 1}`;
    job.onStep(what, done, total);
    const img = await run(painter, st.graph, job.signal, (t) => job.onStep(`${what} (${t}s)`, done, total));
    stills.push(img);
    await job.onMedia(st.scene, "image", img);
    done++;
  }
  if (!plan.clips.length) return;
  const clock = (t: number) => `${Math.floor(t / 60)}:${String(t % 60).padStart(2, "0")}`;
  const film = async (server: string, c: (typeof plan.clips)[number], label: (t: number) => string) => {
    await Promise.all(c.needs.map((i) => upload(server, stills[i], stillFile(spec, i))));
    job.onStep(label(0), done, total);
    const clip = await run(server, c.graph, job.signal, (t) => job.onStep(label(t), done, total));
    await job.onMedia(c.scene, "video", clip);
    done++;
  };
  if (second) {
    // Both cards film at once; the painter first lets go of the image model to make room.
    await fetch(second + "/free", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ unload_models: true, free_memory: true }) }).catch(() => {});
    const t0 = Date.now();
    const label = () => `Filming both moves at once, ${done} of 2 done (${clock(Math.round((Date.now() - t0) / 1000))})`;
    await Promise.all(plan.clips.map((c, i) => film(i ? second! : base, c, label)));
  } else
    for (const c of plan.clips) await film(base, c, (t) => `Filming scene ${c.scene + 1} into scene ${c.scene + 2} (${t ? clock(t) : "a few minutes"})`);
  job.onStep("Done", total, total);
}

/** The models a ready-made setup (lib/ai-models.json) installs, as ComfyUI would report them. */
export function kitStatus(kit: keyof typeof KITS & ("kaggle" | "light")): Pick<ComfyStatus, "still" | "clip"> {
  const files = KITS[kit].files;
  const of = (...dirs: string[]) => files.filter((f) => dirs.includes(f.dir)).map((f) => f.name);
  return pickModels({ unets: of("diffusion_models"), clips: of("text_encoders"), vaes: of("vae"), loras: of("loras"), ckpts: of("checkpoints") });
}

/** A film job for the Kaggle notebook: every ComfyUI graph it runs, written here so the notebook
 * stays a plain runner. It paints each still, saves it into ComfyUI's input folder as `input`, films
 * each move, and zips the files with a manifest the editor reads back (readFilmZip). */
export interface FilmJob {
  v: 1;
  kit: "kaggle";
  name: string;
  seed: number;
  quality: Quality;
  stills: { scene: number; input: string; graph: Graph }[];
  clips: { scene: number; graph: Graph }[];
}

export function filmJob(spec: SiteSpec, quality: Quality = "fast"): FilmJob | null {
  const plan = filmPlan(kitStatus("kaggle"), spec, quality === "light" ? "fast" : quality, (i) => stillFile(spec, i));
  if (!plan) return null;
  return {
    v: 1,
    kit: "kaggle",
    name: spec.brand.name,
    seed: spec.seed,
    quality,
    stills: plan.stills.map((st) => ({ scene: st.scene, input: stillFile(spec, st.scene), graph: st.graph })),
    clips: plan.clips.map((c) => ({ scene: c.scene, graph: c.graph })),
  };
}

/** What the notebook's zip holds, in the order the editor puts it in place. */
export interface FilmManifest {
  v: 1;
  name?: string;
  seed?: number;
  media: { scene: number; kind: "image" | "video"; file: string }[];
}

export function readManifest(text: string): FilmManifest {
  const m = JSON.parse(text) as FilmManifest;
  if (!m || m.v !== 1 || !Array.isArray(m.media)) throw new Error("This zip has no film from the notebook in it.");
  m.media = m.media.filter((x) => Number.isInteger(x.scene) && x.scene >= 0 && x.scene < 3 && (x.kind === "image" || x.kind === "video") && typeof x.file === "string");
  // Stills first, so each clip lands over its own still.
  m.media.sort((a, b) => (a.kind === b.kind ? a.scene - b.scene : a.kind === "image" ? -1 : 1));
  return m;
}
