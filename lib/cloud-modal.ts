// Our own free GPU for "Build with free AI": the Modal app in gpu/film_app.py, run on Modal's free
// monthly credit. Server-side only: the address and its proxy-auth key live in Vercel's settings
// (MODAL_FILM_URL, MODAL_KEY, MODAL_SECRET) and never reach the browser.
//
// Every call is a job. Starting one answers { job } at once; the job's address answers 202 until
// the still or clip is ready, then the file itself. A still is usually ready within a few seconds
// (a minute when the GPU has to start), a 5 s move within a few minutes.

export interface ModalConf {
  url: string;
  headers: Record<string, string>;
}

export interface ModalFailure {
  ok: false;
  kind: "quota" | "busy" | "refused" | "limit";
  error: string;
  retryIn?: number;
}

/** Modal's job ids ("fc-" and letters), checked before one goes into an address. */
export const JOB_ID = /^fc-[A-Za-z0-9]{6,64}$/;

/** The Modal app's address and key, when the site has them; else null and the free Hugging Face
 * Spaces do the work as before. */
export function modalConf(env: Record<string, string | undefined> = process.env): ModalConf | null {
  const raw = (env.MODAL_FILM_URL ?? "").trim().replace(/\/+$/, "");
  const key = (env.MODAL_KEY ?? "").trim();
  const secret = (env.MODAL_SECRET ?? "").trim();
  if (!raw || !key || !secret) return null;
  let u: URL;
  try {
    u = new URL(raw);
  } catch {
    return null;
  }
  // Only Modal's own web addresses, so a wrong setting can't send the key anywhere else.
  if (u.protocol !== "https:" || !/^[a-z0-9-]+(\.[a-z0-9-]+)?\.modal\.run$/i.test(u.hostname) || u.pathname.replace(/\/+$/, "") || u.search) return null;
  return { url: `https://${u.hostname}`, headers: { "Modal-Key": key, "Modal-Secret": secret } };
}

const failed = (kind: ModalFailure["kind"], error: string): ModalFailure => ({ ok: false, kind, error });

async function reason(res: Response): Promise<ModalFailure> {
  const j = (await res.json().catch(() => ({}))) as Partial<ModalFailure>;
  const kind = j.kind ?? (res.status === 429 ? "quota" : res.status === 400 ? "refused" : "busy");
  // 401/403: the key in Vercel's settings is wrong or was revoked. The visitor can't fix that, so
  // it counts as busy and the free Spaces take over.
  if (res.status === 401 || res.status === 403) console.warn("modal: the proxy-auth key was refused; check MODAL_KEY and MODAL_SECRET");
  return { ok: false, kind, error: j.error ?? `Our GPU answered ${res.status}` };
}

/** Starts a still ({ prompt, seed, width?, height? }) or a clip ({ first, last?, prompt, seed, size? }
 * with the pictures in base64). */
export async function modalStart(conf: ModalConf, what: "still" | "clip", body: Record<string, unknown>, signal?: AbortSignal): Promise<{ job: string } | ModalFailure> {
  try {
    const res = await fetch(`${conf.url}/${what}`, { method: "POST", signal, headers: { ...conf.headers, "content-type": "application/json" }, body: JSON.stringify(body) });
    if (!res.ok) return reason(res);
    const j = (await res.json().catch(() => ({}))) as { job?: unknown };
    return typeof j.job === "string" && JOB_ID.test(j.job) ? { job: j.job } : failed("busy", "Our GPU gave no job");
  } catch (e) {
    if ((e as Error).name === "AbortError") throw e;
    return failed("busy", "Can't reach our GPU");
  }
}

/** The job's file when it is ready, "pending" while it runs, or why it failed. */
export async function modalResult(conf: ModalConf, job: string, signal?: AbortSignal): Promise<Blob | "pending" | ModalFailure> {
  if (!JOB_ID.test(job)) return failed("refused", "Unknown job");
  try {
    const res = await fetch(`${conf.url}/jobs/${job}`, { signal, headers: conf.headers, cache: "no-store" });
    if (res.status === 202) return "pending";
    if (!res.ok) return reason(res);
    const type = res.headers.get("content-type") ?? "";
    if (!/^(image|video)\//.test(type)) return failed("busy", "Our GPU sent something that is not a picture or a clip");
    return new Blob([await res.arrayBuffer()], { type });
  } catch (e) {
    if ((e as Error).name === "AbortError") throw e;
    return failed("busy", "Can't reach our GPU");
  }
}

/** Asks for the job's file every `every` ms until `deadline`; "pending" if it is still running then. */
export async function modalWait(conf: ModalConf, job: string, deadline: number, signal?: AbortSignal, every = 1500): Promise<Blob | "pending" | ModalFailure> {
  for (;;) {
    const r = await modalResult(conf, job, signal);
    if (r !== "pending" || Date.now() + every > deadline) return r;
    await new Promise((ok) => setTimeout(ok, every));
  }
}

/** A picture as base64 for the JSON body. */
export const base64Of = async (b: Blob) => Buffer.from(await b.arrayBuffer()).toString("base64");
