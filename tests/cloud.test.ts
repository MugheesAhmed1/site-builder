import { afterEach, describe, expect, it, vi } from "vitest";
import { Space, SpaceError, findFile, sortError, spaceRoot } from "@/lib/hf-space";
import { makeClip, makeStill, CLIP_SPACES } from "@/lib/cloud-spaces";
import { POST as stillPost } from "@/app/api/cloud/still/route";
import { POST as wordsPost } from "@/app/api/cloud/words/route";
import { copyPrompt } from "@/lib/local-copy";
import { filmSite } from "@/lib/film-site";

// A fake Space: /config (answered by one replica), uploads, the queue and its event stream, files.
function fakeSpace(opts: { replica?: string; result?: unknown[]; error?: string; fns?: string[] } = {}) {
  const calls: { url: string; init?: RequestInit }[] = [];
  const f = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    calls.push({ url, init });
    if (url.endsWith("/config")) {
      const headers = new Headers({ "content-type": "application/json" });
      if (opts.replica) headers.set("x-proxied-replica", opts.replica);
      return new Response(JSON.stringify({ dependencies: (opts.fns ?? ["generate", "generate_video"]).map((n, i) => ({ id: i + 3, api_name: n })) }), { headers });
    }
    if (url.includes("/upload")) return Response.json(["/tmp/gradio/abc/first.jpg"]);
    if (url.includes("/queue/join")) return Response.json({ event_id: "e1" });
    if (url.includes("/queue/data")) {
      const done = opts.error
        ? { msg: "process_completed", event_id: "e1", success: false, output: { error: opts.error } }
        : { msg: "process_completed", event_id: "e1", success: true, output: { data: opts.result ?? [] } };
      const events = [{ msg: "estimation", event_id: "e1", rank: 2 }, { msg: "heartbeat" }, { msg: "process_starts", event_id: "e1" }, done];
      const body = events.map((e) => `data: ${JSON.stringify(e)}\n\n`).join("");
      // Sent in two uneven pieces, as a real stream is.
      const bytes = new TextEncoder().encode(body);
      const stream = new ReadableStream({
        start(c) {
          c.enqueue(bytes.slice(0, 50));
          c.enqueue(bytes.slice(50));
          c.close();
        },
      });
      return new Response(stream, { headers: { "content-type": "text/event-stream" } });
    }
    if (url.includes("/file=")) return new Response(new Blob(["made"], { type: "video/mp4" }));
    return new Response("nope", { status: 404 });
  }) as typeof fetch;
  return { f, calls };
}

describe("Hugging Face Space client", () => {
  it("finds a Space's address", () => {
    expect(spaceRoot("Tongyi-MAI/Z-Image-Turbo")).toBe("https://tongyi-mai-z-image-turbo.hf.space");
    expect(spaceRoot("r3gm/wan2-2-fp8da-aoti-preview")).toBe("https://r3gm-wan2-2-fp8da-aoti-preview.hf.space");
    expect(spaceRoot("http://127.0.0.1:7860/")).toBe("http://127.0.0.1:7860");
  });

  it("sorts errors: used-up allowance (with when it comes back), busy, refused", () => {
    const q = sortError("You have exceeded your ZeroGPU quota (60s requested vs. 0s left). Try again in 3:12:05.");
    expect(q.kind).toBe("quota");
    expect(q.retryIn).toBe(3 * 3600 + 12 * 60 + 5);
    expect(sortError("You have exceeded your ZeroGPU runs limit. Authenticate with a Hugging Face token").kind).toBe("quota");
    expect(sortError("Space is sleeping").kind).toBe("busy");
    expect(sortError("Value: 9 is not in the list of choices").kind).toBe("refused");
  });

  it("finds the file in any output shape", () => {
    expect(findFile([[{ image: { path: "/a.webp", url: "https://x/a.webp" }, caption: null }], "7"])?.path).toBe("/a.webp");
    expect(findFile([{ video: { path: "/v.mp4" }, subtitles: null }, { path: "/v.mp4" }, 3])?.path).toBe("/v.mp4");
    expect(findFile(["/not-a-file", 3])).toBeNull();
  });

  it("keeps a job on the replica that answered, sends the token and reads the stream", async () => {
    const { f, calls } = fakeSpace({ replica: "t9e7xve5-9pbm5", result: [{ path: "/tmp/out.mp4" }] });
    const status: string[] = [];
    const s = new Space("owner/space", { fetch: f, token: "hf_test", onStatus: (x) => status.push(x) });
    const up = await s.upload(new Blob(["x"], { type: "image/jpeg" }), "first.jpg");
    expect(up).toMatchObject({ path: "/tmp/gradio/abc/first.jpg", meta: { _type: "gradio.FileData" } });
    const out = await s.call("generate_video", [up, "move"]);
    const file = await s.file(out[0]);
    expect(await file.text()).toBe("made");
    // Everything after /config goes to the same replica.
    for (const c of calls.slice(1)) expect(c.url).toContain("/--replicas/9pbm5/gradio_api/");
    const join = calls.find((c) => c.url.includes("/queue/join"))!;
    expect(JSON.parse(String(join.init?.body))).toMatchObject({ fn_index: 4, data: [up, "move"] });
    expect(new Headers(join.init?.headers).get("authorization")).toBe("Bearer hf_test");
    expect(status).toEqual(["in the queue, 2 ahead", "working"]);
  });

  it("turns a failed job into a sorted error", async () => {
    const { f } = fakeSpace({ error: "You have exceeded your ZeroGPU quota (60s requested vs. 0s left). Try again in 0:20:00." });
    const err = await new Space("owner/space", { fetch: f }).call("generate", []).catch((e) => e);
    expect(err).toBeInstanceOf(SpaceError);
    expect(err.kind).toBe("quota");
    expect(err.retryIn).toBe(1200);
  });

  it("says so when the Space no longer has the endpoint", async () => {
    const { f } = fakeSpace({ fns: ["other"] });
    const err = await new Space("owner/space", { fetch: f }).call("generate", []).catch((e) => e);
    expect(err.kind).toBe("refused");
  });
});

describe("Build with free AI: stills and clips", () => {
  it("asks Z-Image Turbo for a 16:9 still with a fixed seed", async () => {
    const { f, calls } = fakeSpace({ result: [[{ image: { path: "/tmp/s.webp" }, caption: null }], "7", 7] });
    const img = await makeStill("a loaf on linen", 7.6, { fetch: f });
    expect(await img.text()).toBe("made");
    const join = calls.find((c) => c.url.includes("/queue/join"))!;
    expect(join.url).toContain("tongyi-mai-z-image-turbo.hf.space");
    const data = JSON.parse(String(join.init?.body)).data;
    expect(data.slice(0, 6)).toEqual(["a loaf on linen", "1280x720 ( 16:9 )", 7, 8, 3, false]);
  });

  it("films from the first still to the last, and falls back to first-frame only when that Space is down", async () => {
    const good = fakeSpace({ result: [{ video: { path: "/tmp/v.mp4" }, subtitles: null }, { path: "/tmp/v.mp4" }, 1] });
    const first = new Blob(["a"], { type: "image/jpeg" });
    await makeClip(first, first, "the loaf turns", 3, { fetch: good.f });
    const join = good.calls.find((c) => c.url.includes("/queue/join"))!;
    expect(join.url).toContain("r3gm-wan2-2-fp8da-aoti-preview");
    const data = JSON.parse(String(join.init?.body)).data;
    expect(data).toHaveLength(17);
    expect(data[1]).toMatchObject({ path: "/tmp/gradio/abc/first.jpg" });

    // The first Space is broken (busy), so the second takes the job.
    const tried: string[] = [];
    const ok = fakeSpace({ result: [{ path: "/tmp/v.mp4" }, 1] });
    const mixed = (async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      tried.push(url);
      if (url.includes("r3gm")) return new Response("down", { status: 503 });
      return ok.f(input, init);
    }) as typeof fetch;
    const clip = await makeClip(first, first, "the loaf turns", 3, { fetch: mixed });
    expect(await clip.text()).toBe("made");
    expect(tried.some((u) => u.includes("zerogpu-aoti-wan2-2-fp8da-aoti-faster"))).toBe(true);
    expect(CLIP_SPACES).toHaveLength(2);
  });

  it("stops at the first Space when the allowance is used up (the next would say the same)", async () => {
    const { f, calls } = fakeSpace({ error: "You have exceeded your ZeroGPU runs limit." });
    const err = await makeClip(new Blob(["a"], { type: "image/jpeg" }), null, "move", 1, { fetch: f }).catch((e) => e);
    expect(err.kind).toBe("quota");
    expect(calls.some((c) => c.url.includes("zerogpu-aoti"))).toBe(false);
  });
});

describe("Build with free AI: our routes", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    delete process.env.GEMINI_API_KEY;
  });

  it("the still route answers with a sorted failure the browser can act on", async () => {
    vi.stubGlobal("fetch", fakeSpace({ error: "You have exceeded your ZeroGPU quota (60s requested vs. 0s left). Try again in 1:00:00." }).f);
    const res = await stillPost(new Request("http://x/api/cloud/still", { method: "POST", body: JSON.stringify({ prompt: "a loaf on linen", seed: 3 }), headers: { "x-forwarded-for": "10.0.0.1" } }));
    expect(res.status).toBe(429);
    expect(await res.json()).toMatchObject({ ok: false, kind: "quota", retryIn: 3600 });
  });

  it("the still route sends the image back", async () => {
    vi.stubGlobal("fetch", fakeSpace({ result: [[{ image: { path: "/tmp/s.webp" } }]] }).f);
    const res = await stillPost(new Request("http://x/api/cloud/still", { method: "POST", body: JSON.stringify({ prompt: "a loaf on linen", seed: 3 }), headers: { "x-forwarded-for": "10.0.0.2" } }));
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toBe("video/mp4"); // the fake Space's file type, passed through
  });

  it("the words route asks Gemini for JSON and sends back the parsed object", async () => {
    process.env.GEMINI_API_KEY = "test-key";
    let sent: { generationConfig?: { responseMimeType?: string }; systemInstruction?: { parts: { text: string }[] } } = {};
    vi.stubGlobal("fetch", (async (_u: RequestInfo | URL, init?: RequestInit) => {
      sent = JSON.parse(String(init?.body));
      return Response.json({ candidates: [{ content: { parts: [{ text: '{"brand":{"name":"Nimbu","tagline":"Cold-pressed"}}' }] } }] });
    }) as typeof fetch);
    const spec = filmSite("A cold-pressed juice brand in Lahore");
    const res = await wordsPost(new Request("http://x/api/cloud/words", { method: "POST", body: JSON.stringify({ prompt: copyPrompt(spec) }), headers: { "x-forwarded-for": "10.0.0.3" } }));
    expect(await res.json()).toMatchObject({ ok: true, copy: { brand: { name: "Nimbu" } } });
    expect(sent.generationConfig?.responseMimeType).toBe("application/json");
    expect(sent.systemInstruction?.parts[0].text).toContain("JSON Schema");
  });

  it("the words route says so without a key", async () => {
    const res = await wordsPost(new Request("http://x/api/cloud/words", { method: "POST", body: JSON.stringify({ prompt: "x".repeat(60) }) }));
    expect(res.status).toBe(503);
  });
});
