import { COPY_SCHEMA, COPY_SYSTEM, applyCopy, copyPrompt, parseCopy } from "./local-copy";
import { clipGraph, pickModels, stillGraph, type ClipModels, type Graph, type StillModels } from "./local-workflows";
import type { SiteSpec } from "@/engine/types";

// "Build with my computer": the browser talks straight to AI that runs on the person's own
// machine, so it costs nothing and nothing leaves it. A language model (Ollama, or anything with an
// OpenAI-style API such as LM Studio or llama.cpp) writes the site's words and shot list
// (lib/local-copy.ts); ComfyUI paints a still for each scene and films the moves between them
// (lib/local-workflows.ts). Both must allow this site's origin (docs/LOCAL-AI.md).

export interface LocalSettings {
  /** The language model server: Ollama's root (http://127.0.0.1:11434) or an OpenAI-style /v1 root. */
  llm: string;
  /** The model to use; empty picks the best one the server has. */
  model: string;
  /** ComfyUI's address. */
  comfy: string;
  /** Clip size: "fast" (832 x 480) or "best" (1280 x 720, needs 24 GB or more). */
  quality: "fast" | "best";
}

export const DEFAULT_SETTINGS: LocalSettings = { llm: "http://127.0.0.1:11434", model: "", comfy: "http://127.0.0.1:8188", quality: "fast" };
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
    const [u, c, v, l, k] = await Promise.all([get("UNETLoader"), get("CLIPLoader"), get("VAELoader"), get("LoraLoaderModelOnly").catch(() => ({})), get("CheckpointLoaderSimple").catch(() => ({}))]);
    const picked = pickModels({
      unets: optionsOf(u, "UNETLoader", "unet_name"),
      clips: optionsOf(c, "CLIPLoader", "clip_name"),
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

/** The film's media on the person's machine: three stills, then the two moves between them (scene 1
 * moves into scene 2, scene 2 into scene 3), as the build prompt asks. Scene 3 holds on its still,
 * which is where the second move ends. */
export async function makeMedia(s: LocalSettings, cs: ComfyStatus, spec: SiteSpec, job: MediaJob): Promise<void> {
  const base = trim(s.comfy);
  const shoot = spec.shoot;
  if (!shoot || !cs.still) throw new Error("ComfyUI has no image model yet (see the setup guide).");
  const best = s.quality === "best";
  const total = 3 + (cs.clip ? 2 : 0);
  let done = 0;
  const stills: Blob[] = [];
  const seed = (spec.seed * 7919 + 17) % 2 ** 31;
  for (let i = 0; i < 3; i++) {
    job.onStep(`Painting the still for scene ${i + 1}`, done, total);
    const img = await run(base, stillGraph(cs.still, `${shoot.stills[i]}, ${shoot.look}`, seed + i, best ? 1344 : 1280, best ? 768 : 720), job.signal, (t) => job.onStep(`Painting the still for scene ${i + 1} (${t}s)`, done, total));
    stills.push(img);
    await job.onMedia(i, "image", img);
    done++;
  }
  if (!cs.clip) return;
  const names = await Promise.all(stills.map((b, i) => upload(base, b, `site-builder-${spec.seed}-${i + 1}.png`)));
  const [w, h] = cs.clip.kind === "wan5" ? (best ? [1280, 704] : [960, 544]) : best ? [1280, 720] : [832, 480];
  const frames = cs.clip.kind === "wan5" ? 121 : 81;
  const motion = "slow motion, locked-off camera, smooth continuous movement, photorealistic";
  for (let i = 0; i < 2; i++) {
    const move = `${shoot.moves[i]}, ${motion}`;
    const end = cs.clip.kind === "wan14" ? names[i + 1] : null;
    const label = `Filming scene ${i + 1} into scene ${i + 2}`;
    job.onStep(`${label} (a few minutes)`, done, total);
    const clip = await run(base, clipGraph(cs.clip, move, names[i], end, seed + 10 + i, w, h, frames), job.signal, (t) => job.onStep(`${label} (${Math.floor(t / 60)}:${String(t % 60).padStart(2, "0")})`, done, total));
    await job.onMedia(i, "video", clip);
    done++;
  }
  job.onStep("Done", total, total);
}
