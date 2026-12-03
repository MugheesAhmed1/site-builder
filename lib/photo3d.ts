// Photo to 3D: the owner's photo of a product, a logo or a pet becomes a textured 3D model (GLB)
// for the 3D site layouts (Stage and Orbit). Free: it runs on public Hugging Face Spaces
// (ZeroGPU), called straight from the visitor's browser with @gradio/client, so each visitor uses
// their own free GPU allowance and no key leaves the server. When every Space says no (busy or
// out of allowance), the builder's own /api/photo3d tries the quick one with the site's free
// Hugging Face token.
//
// Each recipe follows the Space's own buttons, step by step, in one session (the Spaces keep the
// half-made model in session state between steps). Parameters are sent by name, and only the
// names the Space says it takes, so a Space that renames or drops a setting still answers.

import type { Client as GradioClient } from "@gradio/client";

export interface Photo3DResult {
  /** The GLB file. */
  bytes: ArrayBuffer;
  /** Which recipe made it. */
  from: string;
  /** For the credits line. */
  credit: string;
}

export interface Recipe {
  id: string;
  /** The Space, as owner/name (or a full URL, for tests). */
  space: string;
  label: string;
  /** Code licence of the model, for the credits. Outputs belong to the person who made them. */
  credit: string;
  /** Rough minutes it takes, for the message while it works. */
  minutes: number;
  run: (s: Session, photo: Blob) => Promise<unknown>;
}

/** Best first. TRELLIS.2 (MIT) makes the most detailed PBR models; TRELLIS (MIT) is the proven
 * one; Stable Fast 3D (Stability AI Community Licence, free under US$1M a year) takes seconds. */
export const RECIPES: Recipe[] = [
  {
    id: "trellis2",
    space: "microsoft/TRELLIS.2",
    label: "TRELLIS.2",
    credit: "3D made from a photo with TRELLIS.2 by Microsoft (MIT)",
    minutes: 3,
    run: async (s, photo) => {
      await s.maybe("/start_session", {});
      const pic = await s.file(photo);
      const image = await s.call("/preprocess_image", { image: pic, input: pic });
      const settings = {
        image: image[0],
        seed: Math.floor(Math.random() * 2 ** 31),
        resolution: "1024",
        ss_guidance_strength: 7.5,
        ss_guidance_rescale: 0.7,
        ss_sampling_steps: 12,
        ss_rescale_t: 5,
        shape_slat_guidance_strength: 7.5,
        shape_slat_guidance_rescale: 0.5,
        shape_slat_sampling_steps: 12,
        shape_slat_rescale_t: 3,
        tex_slat_guidance_strength: 1,
        tex_slat_guidance_rescale: 0,
        tex_slat_sampling_steps: 12,
        tex_slat_rescale_t: 3,
        // The lightest mesh the Space offers, with a 2K texture: sharp, and still quick on a phone.
        decimation_target: 100000,
        texture_size: 2048,
      };
      // The live Space builds and exports in one step; its source code does it in two.
      if (s.has("/generate_glb")) return s.call("/generate_glb", settings);
      await s.call("/image_to_3d", settings);
      return s.call("/extract_glb", settings);
    },
  },
  ...["trellis-community/TRELLIS"].map(
    (space): Recipe => ({
      id: "trellis",
      space,
      label: "TRELLIS",
      credit: "3D made from a photo with TRELLIS by Microsoft (MIT)",
      minutes: 2,
      run: async (s, photo) => {
        await s.maybe("/start_session", {});
        const pic = await s.file(photo);
        const image = await s.call("/preprocess_image", { image: pic, input: pic });
        const settings = {
          image: image[0],
          multiimages: [],
          seed: Math.floor(Math.random() * 2 ** 31),
          ss_guidance_strength: 7.5,
          ss_sampling_steps: 12,
          slat_guidance_strength: 3,
          slat_sampling_steps: 12,
          multiimage_algo: "stochastic",
          mesh_simplify: 0.95,
          texture_size: 1024,
        };
        if (s.has("/generate_and_extract_glb")) return s.call("/generate_and_extract_glb", settings);
        await s.call("/image_to_3d", settings);
        return s.call("/extract_glb", settings);
      },
    }),
  ),
  {
    id: "sf3d",
    space: "stabilityai/stable-fast-3d",
    label: "Stable Fast 3D",
    credit: "3D made from a photo with Stable Fast 3D by Stability AI (Stability AI Community Licence)",
    minutes: 1,
    run: sf3d,
  },
];

/** Stable Fast 3D's two clicks: cut the background out, then build. Shared with /api/photo3d. */
export async function sf3d(s: Session, photo: Blob): Promise<unknown> {
  const opts = { foreground_ratio: 0.85, remesh_option: "None", vertex_count: -1, texture_size: 1024 };
  const input_image = await s.file(photo);
  const first = await s.call("/requires_bg_remove", { image: input_image, fr: opts.foreground_ratio });
  const button = labelOf(first[0]);
  if (button !== "Run") await s.call("/run_button", { run_btn: "Remove Background", input_image, ...opts });
  return s.call("/run_button", { run_btn: "Run", input_image, ...opts });
}

const labelOf = (v: unknown): string => (typeof v === "string" ? v : v && typeof v === "object" && "value" in v ? String((v as { value: unknown }).value) : "");

/** One conversation with a Space: its API, and calls by name. */
export class Session {
  private api: Record<string, { parameters: { parameter_name: string; parameter_default?: unknown }[] }> = {};
  constructor(
    private app: GradioClient,
    private onStatus: (s: string) => void,
    private signal?: AbortSignal,
  ) {}

  static async open(space: string, onStatus: (s: string) => void, opts: { token?: string; signal?: AbortSignal } = {}): Promise<Session> {
    const { Client } = await import("@gradio/client");
    const app = await Client.connect(space, {
      events: ["data", "status"],
      record_history: false,
      ...(opts.token ? { token: opts.token as `hf_${string}` } : {}),
      status_callback: (st) => {
        if (st.status === "sleeping" || st.status === "building") onStatus("Waking the 3D model up");
      },
    });
    const s = new Session(app, onStatus, opts.signal);
    const info = await app.view_api();
    s.api = info.named_endpoints as unknown as Session["api"];
    return s;
  }

  has(endpoint: string): boolean {
    return endpoint in this.api;
  }

  /** The photo, uploaded the way this client expects. */
  async file(photo: Blob): Promise<unknown> {
    const { handle_file } = await import("@gradio/client");
    return handle_file(photo);
  }

  /**
   * Calls one endpoint by its parameter names. The values go in the order of the button's own
   * inputs (from the Space's config), so inputs the API listing leaves out (a button whose label
   * the function reads, session state) still line up: state is left to the session, a button
   * gets the label in params[name] or its own, and anything not given gets the Space's default.
   */
  async call(endpoint: string, params: Record<string, unknown>): Promise<unknown[]> {
    const info = this.api[endpoint];
    if (!info) throw new Error(`no ${endpoint}`);
    const cfg = this.app.config as unknown as { dependencies?: { api_name?: string | null; inputs: number[] }[]; components?: { id: number; type: string; props?: { value?: unknown; label?: string } }[] } | undefined;
    const dep = cfg?.dependencies?.find((d) => d.api_name === endpoint.slice(1));
    // The client's listing can hold empty places for session state; the rest are in input order.
    const named = info.parameters.filter((p) => p && typeof p.parameter_name === "string");
    let data: unknown[] | Record<string, unknown>;
    if (dep && cfg?.components) {
      const out: unknown[] = [];
      let at = 0;
      for (const id of dep.inputs) {
        const c = cfg.components.find((x) => x.id === id);
        if (c?.type === "state") continue;
        if (c?.type === "button") {
          const key = Object.keys(params).find((k) => k.endsWith("btn") || k === "button");
          out.push(key ? params[key] : c.props?.value);
          continue;
        }
        const p = named[at++];
        out.push(p && p.parameter_name in params ? params[p.parameter_name] : p?.parameter_default ?? c?.props?.value ?? null);
      }
      data = out;
    } else {
      data = {};
      for (const p of named) if (p.parameter_name in params) data[p.parameter_name] = params[p.parameter_name];
    }
    const job = this.app.submit(endpoint, data);
    const stop = () => job.cancel();
    this.signal?.addEventListener("abort", stop, { once: true });
    try {
      for await (const msg of job) {
        if (this.signal?.aborted) throw new Error("stopped");
        if (msg.type === "status") {
          if (msg.stage === "error") throw new Error(String(msg.message || "the Space said no").slice(0, 200));
          if (msg.stage === "pending" && typeof msg.position === "number" && msg.position > 0) this.onStatus(`In the queue (${msg.position} ahead)`);
          else if (msg.stage === "pending" || msg.stage === "generating") this.onStatus("");
        }
        if (msg.type === "data") return (msg.data as unknown[]) ?? [];
      }
    } finally {
      this.signal?.removeEventListener("abort", stop);
    }
    throw new Error(`${endpoint} ended without an answer`);
  }

  /** Calls an endpoint when the Space has it, and shrugs off any error. */
  async maybe(endpoint: string, params: Record<string, unknown>): Promise<void> {
    if (!this.has(endpoint)) return;
    await this.call(endpoint, params).catch(() => undefined);
  }

  /** Lets the session go. The client closes its own event stream once the last job is done;
   * closing it by hand aborts that stream with an error nobody can catch, so this only drops it. */
  close() {
    this.api = {};
  }
}

/** The first GLB file in a Space's answer (a path, a FileData, or an update carrying a value). */
export function glbUrl(out: unknown): string | null {
  const seen = new Set<unknown>();
  const walk = (v: unknown): string | null => {
    if (!v || seen.has(v)) return null;
    if (typeof v === "string") return /\.glb(\?|$)/i.test(v) && /^https?:/i.test(v) ? v : null;
    if (typeof v !== "object") return null;
    seen.add(v);
    const o = v as Record<string, unknown>;
    if (typeof o.url === "string" && /\.glb(\?|$)/i.test(String(o.path ?? o.orig_name ?? o.url))) return o.url;
    for (const x of Array.isArray(v) ? v : Object.values(o)) {
      const u = walk(x);
      if (u) return u;
    }
    return null;
  };
  return walk(out);
}

/** True when the bytes are a binary glTF file. */
export const isGlb = (b: ArrayBuffer) => b.byteLength > 20 && new TextDecoder().decode(new Uint8Array(b, 0, 4)) === "glTF";

/** A photo ready for the Spaces: at most 1024 px on its longest side, as PNG (keeps any cut-out). */
export async function preparePhoto(file: Blob): Promise<Blob> {
  const bmp = await createImageBitmap(file);
  const k = Math.min(1, 1024 / Math.max(bmp.width, bmp.height));
  const c = document.createElement("canvas");
  c.width = Math.round(bmp.width * k);
  c.height = Math.round(bmp.height * k);
  c.getContext("2d")!.drawImage(bmp, 0, 0, c.width, c.height);
  bmp.close();
  return new Promise((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error("could not read the photo"))), "image/png"));
}

/** Spaces to try, best first. Tests point this at local stand-ins. */
function recipes(): Recipe[] {
  const over = (globalThis as { __PHOTO3D_SPACES__?: Record<string, string> }).__PHOTO3D_SPACES__;
  if (!over) return RECIPES;
  return RECIPES.filter((r) => over[r.space]).map((r) => ({ ...r, space: over[r.space] }));
}

/**
 * Turns a photo into a GLB, trying each free Space in turn, then the builder's own route.
 * onStatus gets short words for the person ("Building the 3D model with TRELLIS.2").
 */
export async function photoTo3D(file: Blob, onStatus: (s: string) => void, signal?: AbortSignal): Promise<Photo3DResult> {
  const photo = await preparePhoto(file);
  const tried: string[] = [];
  for (const r of recipes()) {
    if (signal?.aborted) break;
    let s: Session | undefined;
    try {
      onStatus(`Building the 3D model with ${r.label} (about ${r.minutes} min)`);
      s = await Session.open(r.space, (st) => onStatus(st ? `${r.label}: ${st}` : `Building the 3D model with ${r.label} (about ${r.minutes} min)`), { signal });
      const out = await r.run(s, photo);
      const url = glbUrl(out);
      if (!url) throw new Error("no GLB in the answer");
      onStatus("Bringing the model in");
      const res = await fetch(url, { signal });
      if (!res.ok) throw new Error(`file ${res.status}`);
      const bytes = await res.arrayBuffer();
      if (!isGlb(bytes)) throw new Error("not a GLB");
      return { bytes, from: r.id, credit: r.credit };
    } catch (e) {
      tried.push(`${r.label}: ${(e as Error).message}`);
    } finally {
      s?.close();
    }
  }
  if (!signal?.aborted && !(globalThis as { __PHOTO3D_SPACES__?: unknown }).__PHOTO3D_SPACES__) {
    // Every Space was busy or out of free time for this visitor: the builder's own token.
    try {
      onStatus("Trying the builder's own free allowance");
      const form = new FormData();
      form.append("photo", photo, "photo.png");
      const res = await fetch("/api/photo3d", { method: "POST", body: form, signal });
      if (res.ok && (res.headers.get("content-type") ?? "").includes("model/gltf-binary")) {
        const bytes = await res.arrayBuffer();
        if (isGlb(bytes)) return { bytes, from: "sf3d", credit: RECIPES.find((r) => r.id === "sf3d")!.credit };
      }
      const why = await res.json().catch(() => null);
      tried.push(`builder: ${why?.error ?? res.status}`);
    } catch (e) {
      tried.push(`builder: ${(e as Error).message}`);
    }
  }
  const err = new Error("Every free 3D maker was busy. Try again in a few minutes.") as Error & { tried: string[] };
  err.tried = tried;
  throw err;
}
