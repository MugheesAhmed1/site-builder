import { afterEach, describe, expect, it, vi } from "vitest";
import { JOB_ID, modalConf, modalResult, modalStart } from "@/lib/cloud-modal";
import { POST as stillPost } from "@/app/api/cloud/still/route";
import { POST as clipPost } from "@/app/api/cloud/clip/route";
import { GET as jobGet } from "@/app/api/cloud/job/route";
import { follow } from "@/lib/cloud-ai";

const URL_OK = "https://mughees--site-builder-film.modal.run";
const ENV = { MODAL_FILM_URL: URL_OK, MODAL_KEY: "wk-test", MODAL_SECRET: "ws-test" };

/** A fake Modal app: jobs start at once and are ready after `readyAfter` asks. */
function fakeModal(opts: { readyAfter?: number; start?: { status: number; body: unknown }; fail?: boolean; file?: Blob } = {}) {
  const calls: { url: string; init?: RequestInit }[] = [];
  let asks = 0;
  const f = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    calls.push({ url, init });
    if (url === `${URL_OK}/still` || url === `${URL_OK}/clip`) {
      const s = opts.start ?? { status: 202, body: { ok: true, job: "fc-01JABCDEFGHIJKLMNOP" } };
      return Response.json(s.body, { status: s.status });
    }
    if (url.startsWith(`${URL_OK}/jobs/`)) {
      if (opts.fail) return Response.json({ ok: false, kind: "busy", error: "The job failed: CUDA out of memory" }, { status: 502 });
      if (++asks <= (opts.readyAfter ?? 0)) return Response.json({ ok: true, pending: true }, { status: 202 });
      const file = opts.file ?? new Blob(["RIFF....WEBP"], { type: "image/webp" });
      return new Response(file, { headers: { "content-type": file.type } });
    }
    return new Response("not here", { status: 404 });
  }) as typeof fetch;
  return { f, calls };
}

const stillReq = (ip: string) => new Request("http://x/api/cloud/still", { method: "POST", body: JSON.stringify({ prompt: "a loaf on linen", seed: 3 }), headers: { "x-forwarded-for": ip } });

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.useRealTimers();
});

describe("our own GPU on Modal", () => {
  it("only takes Modal's own https addresses, with both halves of the key", () => {
    expect(modalConf(ENV)).toEqual({ url: URL_OK, headers: { "Modal-Key": "wk-test", "Modal-Secret": "ws-test" } });
    expect(modalConf({ ...ENV, MODAL_FILM_URL: URL_OK + "/" })?.url).toBe(URL_OK);
    expect(modalConf({ ...ENV, MODAL_FILM_URL: "http://mughees--site-builder-film.modal.run" })).toBeNull();
    expect(modalConf({ ...ENV, MODAL_FILM_URL: "https://mughees--site-builder-film.us-east.modal.run" })?.url).toBe("https://mughees--site-builder-film.us-east.modal.run");
    expect(modalConf({ ...ENV, MODAL_FILM_URL: "https://modal.run.example.com" })).toBeNull();
    expect(modalConf({ ...ENV, MODAL_FILM_URL: "https://evil.com/.modal.run" })).toBeNull();
    expect(modalConf({ ...ENV, MODAL_FILM_URL: "https://x.modal.run/still" })).toBeNull();
    expect(modalConf({ ...ENV, MODAL_SECRET: "" })).toBeNull();
    expect(modalConf({})).toBeNull();
  });

  it("checks job ids before they go into an address", async () => {
    expect(JOB_ID.test("fc-01JABCDEFGHIJKLMNOP")).toBe(true);
    expect(JOB_ID.test("fc-../../still")).toBe(false);
    const conf = modalConf(ENV)!;
    expect(await modalResult(conf, "../health")).toMatchObject({ ok: false, kind: "refused" });
  });

  it("sends the proxy-auth key and reads the job back", async () => {
    const { f, calls } = fakeModal({ readyAfter: 1 });
    vi.stubGlobal("fetch", f);
    const conf = modalConf(ENV)!;
    const started = await modalStart(conf, "still", { prompt: "a loaf", seed: 1 });
    expect(started).toEqual({ job: "fc-01JABCDEFGHIJKLMNOP" });
    expect(new Headers(calls[0].init?.headers).get("modal-key")).toBe("wk-test");
    expect(new Headers(calls[0].init?.headers).get("modal-secret")).toBe("ws-test");
    expect(await modalResult(conf, "fc-01JABCDEFGHIJKLMNOP")).toBe("pending");
    const file = await modalResult(conf, "fc-01JABCDEFGHIJKLMNOP");
    expect(file).toBeInstanceOf(Blob);
    expect((file as Blob).type).toBe("image/webp");
  });

  it("the still route paints on our GPU when the site has one", async () => {
    vi.stubEnv("MODAL_FILM_URL", ENV.MODAL_FILM_URL);
    vi.stubEnv("MODAL_KEY", ENV.MODAL_KEY);
    vi.stubEnv("MODAL_SECRET", ENV.MODAL_SECRET);
    const { f, calls } = fakeModal();
    vi.stubGlobal("fetch", f);
    const res = await stillPost(stillReq("10.1.0.1"));
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toBe("image/webp");
    expect(JSON.parse(String(calls[0].init?.body))).toEqual({ prompt: "a loaf on linen", seed: 3 });
    expect(calls.every((c) => c.url.startsWith(URL_OK))).toBe(true);
  });

  it("hands back a job when the GPU is still starting", async () => {
    vi.stubEnv("MODAL_FILM_URL", ENV.MODAL_FILM_URL);
    vi.stubEnv("MODAL_KEY", ENV.MODAL_KEY);
    vi.stubEnv("MODAL_SECRET", ENV.MODAL_SECRET);
    vi.useFakeTimers();
    vi.stubGlobal("fetch", fakeModal({ readyAfter: 1000 }).f);
    const p = stillPost(stillReq("10.1.0.2"));
    await vi.advanceTimersByTimeAsync(60_000);
    const res = await p;
    expect(res.status).toBe(202);
    expect(await res.json()).toEqual({ ok: true, job: "fc-01JABCDEFGHIJKLMNOP" });
  });

  it("goes to the free Space when our GPU's month is used up", async () => {
    vi.stubEnv("MODAL_FILM_URL", ENV.MODAL_FILM_URL);
    vi.stubEnv("MODAL_KEY", ENV.MODAL_KEY);
    vi.stubEnv("MODAL_SECRET", ENV.MODAL_SECRET);
    const modal = fakeModal({ start: { status: 429, body: { ok: false, kind: "quota", error: "This month's free GPU time is used up." } } });
    const seen: string[] = [];
    vi.stubGlobal("fetch", (async (input: RequestInfo | URL, init?: RequestInit) => {
      seen.push(String(input));
      if (String(input).startsWith(URL_OK)) return modal.f(input, init);
      // The Space is down too, so the answer shows the Space was asked.
      return new Response("Space is sleeping", { status: 503 });
    }) as typeof fetch);
    const res = await stillPost(stillReq("10.1.0.3"));
    expect(seen[0]).toBe(`${URL_OK}/still`);
    expect(seen.some((u) => u.includes("hf.space"))).toBe(true);
    expect(res.status).toBe(503);
  });

  it("the clip route starts a job with both stills in base64", async () => {
    vi.stubEnv("MODAL_FILM_URL", ENV.MODAL_FILM_URL);
    vi.stubEnv("MODAL_KEY", ENV.MODAL_KEY);
    vi.stubEnv("MODAL_SECRET", ENV.MODAL_SECRET);
    const { f, calls } = fakeModal();
    vi.stubGlobal("fetch", f);
    const form = new FormData();
    form.append("first", new Blob(["first-jpeg"], { type: "image/jpeg" }), "first.jpg");
    form.append("last", new Blob(["last-jpeg"], { type: "image/jpeg" }), "last.jpg");
    form.append("prompt", "the beans burst into grounds");
    form.append("seed", "11");
    const res = await clipPost(new Request("http://x/api/cloud/clip", { method: "POST", body: form, headers: { "x-forwarded-for": "10.1.0.4" } }));
    expect(res.status).toBe(202);
    expect(await res.json()).toEqual({ ok: true, job: "fc-01JABCDEFGHIJKLMNOP" });
    const sent = JSON.parse(String(calls[0].init?.body));
    expect(sent).toEqual({ first: btoa("first-jpeg"), last: btoa("last-jpeg"), prompt: "the beans burst into grounds", seed: 11, size: "480p" });
  });

  it("the job route answers pending, then the file, then a failure as JSON", async () => {
    vi.stubEnv("MODAL_FILM_URL", ENV.MODAL_FILM_URL);
    vi.stubEnv("MODAL_KEY", ENV.MODAL_KEY);
    vi.stubEnv("MODAL_SECRET", ENV.MODAL_SECRET);
    const ask = (id: string, ip: string) => jobGet(new Request(`http://x/api/cloud/job?id=${id}`, { headers: { "x-forwarded-for": ip } }));
    expect((await ask("nope", "10.1.0.5")).status).toBe(400);

    vi.useFakeTimers();
    vi.stubGlobal("fetch", fakeModal({ readyAfter: 1000 }).f);
    const p = ask("fc-01JABCDEFGHIJKLMNOP", "10.1.0.5");
    await vi.advanceTimersByTimeAsync(25_000);
    expect((await p).status).toBe(202);
    vi.useRealTimers();

    vi.stubGlobal("fetch", fakeModal({ file: new Blob(["mp4"], { type: "video/mp4" }) }).f);
    const ready = await ask("fc-01JABCDEFGHIJKLMNOP", "10.1.0.5");
    expect(ready.status).toBe(200);
    expect(ready.headers.get("content-type")).toBe("video/mp4");

    vi.stubGlobal("fetch", fakeModal({ fail: true }).f);
    const bad = await ask("fc-01JABCDEFGHIJKLMNOP", "10.1.0.5");
    expect(bad.status).toBe(503);
    expect(await bad.json()).toMatchObject({ ok: false, kind: "busy" });
  });

  it("the browser keeps asking for a job until the file is ready", async () => {
    let n = 0;
    vi.stubGlobal("fetch", (async (input: RequestInfo | URL) => {
      expect(String(input)).toBe("/api/cloud/job?id=fc-01JABCDEFGHIJKLMNOP");
      n++;
      if (n === 1) return Response.json({ ok: true, pending: true }, { status: 202 });
      if (n === 2) throw new TypeError("network dropped");
      if (n === 3) return Response.json({ ok: false, kind: "limit", error: "Too many" }, { status: 429 });
      return new Response(new Blob(["mp4"], { type: "video/mp4" }), { headers: { "content-type": "video/mp4" } });
    }) as typeof fetch);
    const out = await follow("fc-01JABCDEFGHIJKLMNOP", undefined, 1);
    expect(out).toBeInstanceOf(Blob);
    expect(n).toBe(4);
  });

  it("the browser stops at the GPU's own failure", async () => {
    vi.stubGlobal("fetch", (async () => Response.json({ ok: false, kind: "busy", error: "The job failed" }, { status: 503 })) as typeof fetch);
    expect(await follow("fc-01JABCDEFGHIJKLMNOP", undefined, 1)).toMatchObject({ ok: false, kind: "busy", error: "The job failed" });
  });
});
