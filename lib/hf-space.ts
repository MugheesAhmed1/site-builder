// A small Gradio client for public Hugging Face Spaces, with plain fetch so it runs the same on
// our Vercel server and in the browser. It speaks the Space's own queue (sse_v3): look the
// endpoint up by name in /config, upload any files, join the queue, read the event stream until
// the job finishes, then fetch the files it made.
//
// On the server a Hugging Face token (HF_TOKEN) is sent, so ZeroGPU counts the work against that
// account's free daily allowance. In the browser no token is sent and the Space counts it against
// the visitor's own allowance.

export interface SpaceOptions {
  token?: string;
  signal?: AbortSignal;
  /** Date.now() time the job must finish by. */
  deadline?: number;
  /** Queue position and progress, for the progress line. */
  onStatus?: (text: string) => void;
  /** For tests. */
  fetch?: typeof fetch;
}

export interface FileData {
  path: string;
  url?: string;
  orig_name?: string;
  mime_type?: string;
  meta: { _type: "gradio.FileData" };
}

/** A Space's error, with the reason sorted so the caller can decide what to try next. */
export class SpaceError extends Error {
  constructor(
    message: string,
    /** "quota": the free GPU allowance is used up; "busy": the Space is asleep, full or broken. */
    public kind: "quota" | "busy" | "refused",
    /** For a quota: seconds until it comes back, when the Space says. */
    public retryIn?: number,
  ) {
    super(message);
    this.name = "SpaceError";
  }
}

/** owner/name -> https://owner-name.hf.space (a full URL passes through, for tests). */
export function spaceRoot(space: string): string {
  if (/^https?:\/\//.test(space)) return space.replace(/\/+$/, "");
  return `https://${space.toLowerCase().replace(/[/._]/g, "-")}.hf.space`;
}

/** Sorts a Space's error message. "Try again in 3:12:05" becomes retryIn seconds. */
export function sortError(message: string): SpaceError {
  const m = message.trim() || "The Space stopped without saying why";
  if (/zerogpu (quota|runs limit)|exceeded your .*(gpu )?quota|gpu quota/i.test(m)) {
    const t = m.match(/try again in (?:(\d+):)?(\d+):(\d+)/i);
    const retry = t ? (Number(t[1] ?? 0) * 3600 + Number(t[2]) * 60 + Number(t[3])) : undefined;
    return new SpaceError(m, "quota", retry);
  }
  if (/sleeping|paused|building|runtime error|no gpu|queue is full|too many|503|502|504|timed out/i.test(m)) return new SpaceError(m, "busy");
  return new SpaceError(m, "refused");
}

const sessionHash = () => Math.random().toString(36).slice(2, 13);

export class Space {
  readonly root: string;
  /** The root pinned to one replica (see ready()); the API lives under it. */
  private api: string;
  private f: typeof fetch;
  private hash = sessionHash();
  private fns: Record<string, number> | null = null;

  constructor(
    space: string,
    private opts: SpaceOptions = {},
  ) {
    this.root = spaceRoot(space);
    this.api = this.root + "/gradio_api";
    this.f = opts.fetch ?? ((...a) => fetch(...a));
  }

  private headers(extra: Record<string, string> = {}): Record<string, string> {
    return this.opts.token ? { ...extra, authorization: `Bearer ${this.opts.token}` } : extra;
  }

  private timeLeft(): number {
    return this.opts.deadline ? this.opts.deadline - Date.now() : 10 * 60_000;
  }

  private async get(url: string, init: RequestInit = {}): Promise<Response> {
    const ctl = new AbortController();
    const stop = () => ctl.abort();
    this.opts.signal?.addEventListener("abort", stop);
    const t = setTimeout(stop, Math.max(1000, Math.min(60_000, this.timeLeft())));
    try {
      const res = await this.f(url, { ...init, headers: this.headers((init.headers as Record<string, string>) ?? {}), signal: ctl.signal });
      if (!res.ok) {
        const text = (await res.text().catch(() => "")).slice(0, 300);
        throw res.status >= 500 || res.status === 429 ? new SpaceError(`The Space answered ${res.status} ${text}`.trim(), "busy") : sortError(`The Space answered ${res.status} ${text}`);
      }
      return res;
    } catch (e) {
      if (e instanceof SpaceError) throw e;
      if (this.opts.signal?.aborted) throw new DOMException("Stopped", "AbortError");
      throw new SpaceError(`Can't reach the Space (${(e as Error).name === "AbortError" ? "timed out" : "offline"})`, "busy");
    } finally {
      clearTimeout(t);
      this.opts.signal?.removeEventListener("abort", stop);
    }
  }

  /** Reads the Space's /config once: its endpoints, and which replica answered. A Space with
   * several replicas keeps a job's queue on one of them, and the HF proxy spreads plain requests
   * across all, so every later request goes to /--replicas/<id>/ (checked 2026-12-22: without it
   * most jobs come back "session not found"). */
  private async ready(): Promise<Record<string, number>> {
    if (this.fns) return this.fns;
    const res = await this.get(this.root + "/config");
    const replica = (res.headers.get("x-proxied-replica") ?? "").trim().split("-").pop();
    if (replica && /^[a-z0-9]+$/i.test(replica)) this.api = `${this.root}/--replicas/${replica}/gradio_api`;
    const cfg = (await res.json()) as { dependencies?: { id?: number; api_name?: string | false }[] };
    const fns: Record<string, number> = {};
    (cfg.dependencies ?? []).forEach((d, i) => {
      if (d.api_name) fns[String(d.api_name).replace(/^\//, "")] = d.id ?? i;
    });
    return (this.fns = fns);
  }

  /** The endpoint's number in the Space's queue. */
  private async fnIndex(name: string): Promise<number> {
    const n = (await this.ready())[name.replace(/^\//, "")];
    if (n === undefined) throw new SpaceError(`The Space has no ${name} any more`, "refused");
    return n;
  }

  /** Puts a file in the Space's upload folder and returns what its inputs take. */
  async upload(file: Blob, name: string): Promise<FileData> {
    await this.ready();
    const form = new FormData();
    form.append("files", file, name);
    const res = await this.get(`${this.api}/upload?upload_id=${sessionHash()}`, { method: "POST", body: form });
    const [path] = (await res.json()) as string[];
    if (!path) throw new SpaceError("The Space did not keep the upload", "busy");
    return { path, orig_name: name, mime_type: file.type || undefined, meta: { _type: "gradio.FileData" } };
  }

  /** Runs an endpoint with its inputs in order and returns its outputs. */
  async call(name: string, data: unknown[]): Promise<unknown[]> {
    const fn = await this.fnIndex(name);
    const join = await this.get(`${this.api}/queue/join`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ data, fn_index: fn, event_data: null, session_hash: this.hash, trigger_id: null }),
    });
    const { event_id } = (await join.json()) as { event_id?: string };
    if (!event_id) throw new SpaceError("The Space did not take the job", "busy");
    return this.listen(event_id);
  }

  private async listen(eventId: string): Promise<unknown[]> {
    const ctl = new AbortController();
    const stop = () => ctl.abort();
    this.opts.signal?.addEventListener("abort", stop);
    const t = setTimeout(stop, Math.max(1000, this.timeLeft()));
    try {
      const res = await this.f(`${this.api}/queue/data?session_hash=${this.hash}`, { headers: this.headers({ accept: "text/event-stream" }), signal: ctl.signal });
      if (!res.ok || !res.body) throw new SpaceError(`The Space answered ${res.status}`, res.status >= 500 ? "busy" : "refused");
      const reader = res.body.getReader();
      const dec = new TextDecoder();
      let buf = "";
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        buf += dec.decode(value, { stream: true });
        let cut: number;
        while ((cut = buf.indexOf("\n\n")) >= 0) {
          const chunk = buf.slice(0, cut);
          buf = buf.slice(cut + 2);
          const line = chunk.split("\n").find((l) => l.startsWith("data:"));
          if (!line) continue;
          let msg: { msg?: string; event_id?: string | null; rank?: number; rank_eta?: number; success?: boolean; message?: string; output?: { data?: unknown[]; error?: string | null } };
          try {
            msg = JSON.parse(line.slice(5));
          } catch {
            continue;
          }
          if (msg.event_id && msg.event_id !== eventId) continue;
          if (msg.msg === "estimation" && typeof msg.rank === "number") this.opts.onStatus?.(msg.rank > 0 ? `in the queue, ${msg.rank} ahead` : "starting");
          else if (msg.msg === "process_starts") this.opts.onStatus?.("working");
          else if (msg.msg === "unexpected_error") throw sortError(msg.message ?? "");
          else if (msg.msg === "process_completed") {
            if (msg.success === false || msg.output?.error) throw sortError(msg.output?.error ?? msg.message ?? "");
            return msg.output?.data ?? [];
          } else if (msg.msg === "close_stream") throw new SpaceError("The Space closed the job without an answer", "busy");
        }
      }
      throw new SpaceError("The Space closed the job without an answer", "busy");
    } catch (e) {
      if (e instanceof SpaceError) throw e;
      if (this.opts.signal?.aborted) throw new DOMException("Stopped", "AbortError");
      throw new SpaceError(`The Space stopped answering (${(e as Error).name === "AbortError" ? "timed out" : "connection lost"})`, "busy");
    } finally {
      clearTimeout(t);
      this.opts.signal?.removeEventListener("abort", stop);
    }
  }

  /** Downloads a file the Space made. */
  async file(f: unknown): Promise<Blob> {
    const fd = findFile(f);
    if (!fd) throw new SpaceError("The Space finished without a file", "refused");
    const url = fd.url && /^https?:/.test(fd.url) ? fd.url : `${this.api}/file=${fd.path}`;
    return (await this.get(url)).blob();
  }
}

/** The first file in a Space's output, whatever it is wrapped in (gallery item, video, list). */
export function findFile(v: unknown): { path: string; url?: string } | null {
  if (!v || typeof v !== "object") return null;
  if (Array.isArray(v)) {
    for (const x of v) {
      const f = findFile(x);
      if (f) return f;
    }
    return null;
  }
  const o = v as Record<string, unknown>;
  if (typeof o.path === "string" && o.path) return { path: o.path, url: typeof o.url === "string" ? o.url : undefined };
  for (const k of ["video", "image", "value", "file"]) {
    const f = findFile(o[k]);
    if (f) return f;
  }
  return null;
}
