import { applyCopy, copyPrompt } from "./local-copy";
import { makeClip, makeStill } from "./cloud-spaces";
import { SpaceError } from "./hf-space";
import type { SiteSpec } from "@/engine/types";

// "Build with free AI", in the browser. Nothing runs on the person's computer: our Vercel routes
// do the work (app/api/cloud/*). Gemini rewrites every word; our own free GPU (Modal's monthly
// credit, gpu/film_app.py) paints a still for each scene and films the moves between them. Without
// it, or when its month is used up, free Hugging Face Spaces do the same on the site's free
// allowance, and after that the browser asks the Spaces itself, on the visitor's own allowance.

export interface CloudJob {
  /** Called as each piece is ready: a still for a scene, then a clip that replaces it. */
  onMedia: (scene: number, kind: "image" | "video", file: Blob) => void | Promise<void>;
  /** What is happening now, for the progress line. */
  onStep: (text: string, done: number, total: number) => void;
  signal?: AbortSignal;
}

interface Failure {
  ok: false;
  kind: "quota" | "busy" | "refused" | "limit";
  error: string;
  retryIn?: number;
}

/** Gemini on our server rewrites the draft's words and shot list. */
export async function cloudCopy(spec: SiteSpec, signal?: AbortSignal): Promise<SiteSpec> {
  const res = await fetch("/api/cloud/words", { method: "POST", signal, headers: { "content-type": "application/json" }, body: JSON.stringify({ prompt: copyPrompt(spec) }) });
  const j = (await res.json().catch(() => ({}))) as { ok?: boolean; copy?: unknown; error?: string };
  if (!res.ok || !j.ok) throw new Error(j.error ?? `The words AI answered ${res.status}`);
  return applyCopy(spec, j.copy);
}

/** Asks our route; a file comes back, or the reason it could not be made. A route that hands back
 * a job (our own GPU, still working on it) is asked again until the file is ready. */
async function viaServer(url: string, body: BodyInit, json: boolean, signal?: AbortSignal): Promise<Blob | Failure> {
  try {
    const res = await fetch(url, { method: "POST", body, signal, headers: json ? { "content-type": "application/json" } : undefined });
    const type = res.headers.get("content-type") ?? "";
    if (res.ok && !type.includes("json")) return await res.blob();
    const j = (await res.json().catch(() => ({}))) as Partial<Failure> & { job?: unknown };
    if (res.status === 202 && typeof j.job === "string") return await follow(j.job, signal);
    // Vercel cutting a long call short answers 504 with a page, not our JSON.
    return { ok: false, kind: j.kind ?? "busy", error: j.error ?? `Our server answered ${res.status}`, retryIn: j.retryIn };
  } catch (e) {
    if ((e as Error).name === "AbortError") throw e;
    return { ok: false, kind: "busy", error: "Can't reach our server" };
  }
}

/** How long a job on our GPU may take before the free Spaces take over: a cold start and a move. */
export const JOB_PATIENCE = 20 * 60_000;

/** Asks /api/cloud/job for the job's file until it is ready (each ask waits up to 20 s there). A
 * dropped connection or two is asked again; the job keeps running on the GPU meanwhile. */
export async function follow(job: string, signal?: AbortSignal, pause = 1000, patience = JOB_PATIENCE): Promise<Blob | Failure> {
  const end = Date.now() + patience;
  let misses = 0;
  while (Date.now() < end) {
    try {
      const res = await fetch(`/api/cloud/job?id=${encodeURIComponent(job)}`, { signal, cache: "no-store" });
      const type = res.headers.get("content-type") ?? "";
      if (res.ok && res.status !== 202 && !type.includes("json")) return await res.blob();
      if (res.status !== 202) {
        const j = (await res.json().catch(() => ({}))) as Partial<Failure>;
        // The GPU's own answer is final; a rate limit or a hiccup on the way is asked again.
        if ((j.kind && j.kind !== "limit") || ++misses > 8) return { ok: false, kind: j.kind ?? "busy", error: j.error ?? `Our server answered ${res.status}`, retryIn: j.retryIn };
      } else misses = 0;
    } catch (e) {
      if ((e as Error).name === "AbortError") throw e;
      if (++misses > 8) return { ok: false, kind: "busy", error: "Can't reach our server" };
    }
    await new Promise((ok) => setTimeout(ok, misses ? pause * 4 : pause));
  }
  return { ok: false, kind: "busy", error: "Our GPU took too long" };
}

/** Server first (the site's allowance), then the visitor's own allowance from the browser. */
async function twoWays(server: () => Promise<Blob | Failure>, browser: () => Promise<Blob>, signal?: AbortSignal): Promise<Blob> {
  const a = await server();
  if (a instanceof Blob) return a;
  if (a.kind === "refused") throw new Error(a.error);
  try {
    return await browser();
  } catch (e) {
    if ((e as Error).name === "AbortError" || signal?.aborted) throw e;
    // Both allowances out: say when the site's comes back, if the Space said.
    const quota = a.kind === "quota" || (e instanceof SpaceError && e.kind === "quota");
    if (quota) throw new Error(`Today's free AI time is used up${a.retryIn ? `; it comes back in about ${wait(a.retryIn)}` : (e instanceof SpaceError && e.retryIn ? `; it comes back in about ${wait(e.retryIn)}` : ", try again later")}. Your site is ready to edit meanwhile.`);
    throw new Error(`The free AI is busy right now (${(e as Error).message.slice(0, 120)}). Try "Make the film" again in a few minutes.`);
  }
}

const wait = (s: number) => (s >= 3600 ? `${Math.round(s / 3600)} h` : `${Math.max(1, Math.round(s / 60))} min`);

/** A still as a JPEG under 1 MB, for the clip route and the Spaces' uploads. */
async function asJpeg(b: Blob): Promise<Blob> {
  if (b.type === "image/jpeg" && b.size < 1_000_000) return b;
  const bmp = await createImageBitmap(b);
  const c = document.createElement("canvas");
  c.width = bmp.width;
  c.height = bmp.height;
  c.getContext("2d")!.drawImage(bmp, 0, 0);
  bmp.close();
  return new Promise((resolve, reject) => c.toBlob((x) => (x ? resolve(x) : reject(new Error("Could not read the still"))), "image/jpeg", 0.9));
}

/** The film's media: three stills, then the two moves between them (scene 1 into scene 2, scene 2
 * into scene 3). Scene 3 holds on its still, which is where the second move ends. Each piece
 * shows as soon as it is made. */
export async function makeCloudMedia(spec: SiteSpec, job: CloudJob): Promise<void> {
  const shoot = spec.shoot;
  if (!shoot) throw new Error("This site has no shot list yet.");
  const total = 5;
  let done = 0;
  const seed = (spec.seed * 7919 + 17) % 2 ** 31;
  const tick = (label: string) => {
    const t0 = Date.now();
    job.onStep(label, done, total);
    const iv = setInterval(() => {
      const t = Math.round((Date.now() - t0) / 1000);
      job.onStep(`${label} (${Math.floor(t / 60)}:${String(t % 60).padStart(2, "0")})`, done, total);
    }, 1000);
    return () => clearInterval(iv);
  };

  const stills: Blob[] = [];
  for (let i = 0; i < 3; i++) {
    const prompt = `${shoot.stills[i]}, ${shoot.look}`;
    const stop = tick(`Painting the still for scene ${i + 1}`);
    try {
      const img = await twoWays(
        () => viaServer("/api/cloud/still", JSON.stringify({ prompt, seed: seed + i }), true, job.signal),
        () => makeStill(prompt, seed + i, { signal: job.signal }),
        job.signal,
      );
      stills.push(img);
      await job.onMedia(i, "image", img);
    } finally {
      stop();
    }
    done++;
  }

  const jpegs = await Promise.all(stills.map(asJpeg));
  const motion = "slow motion, locked-off camera, smooth continuous movement, photorealistic";
  for (let i = 0; i < 2; i++) {
    const prompt = `${shoot.moves[i]}, ${motion}`;
    const stop = tick(`Filming scene ${i + 1} into scene ${i + 2}, a few minutes`);
    try {
      const form = () => {
        const f = new FormData();
        f.append("first", jpegs[i], "first.jpg");
        f.append("last", jpegs[i + 1], "last.jpg");
        f.append("prompt", prompt);
        f.append("seed", String(seed + 10 + i));
        return f;
      };
      const clip = await twoWays(
        () => viaServer("/api/cloud/clip", form(), false, job.signal),
        () => makeClip(jpegs[i], jpegs[i + 1], prompt, seed + 10 + i, { signal: job.signal }),
        job.signal,
      );
      await job.onMedia(i, "video", clip);
    } finally {
      stop();
    }
    done++;
  }
  job.onStep("Done", total, total);
}
