import { afterEach, describe, expect, it, vi } from "vitest";
import { GET, POST } from "@/app/api/photo3d/route";
import { briefFromLine } from "@/engine/brief";
import { MADE, PHOTO, castFor, nextStar, starOf } from "@/engine/cast";
import { renderSite } from "@/engine/render";
import { RECIPES, glbUrl, isGlb } from "@/lib/photo3d";
import type { SiteSpec } from "@/engine/types";

// Photo to 3D: the owner's photo becomes the model a 3D site is built around.

describe("photo to 3D", () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it("finds the GLB in each Space's answer", () => {
    // TRELLIS: [Model3D file, DownloadButton file]
    expect(glbUrl([{ path: "/tmp/a/sample.glb", url: "https://x.hf.space/gradio_api/file=/tmp/a/sample.glb", orig_name: "sample.glb" }, null])).toBe("https://x.hf.space/gradio_api/file=/tmp/a/sample.glb");
    // Stable Fast 3D: updates, the model in the fifth one's value.
    expect(glbUrl([{ __type__: "update" }, null, null, { __type__: "update" }, { __type__: "update", visible: true, value: { path: "/tmp/b/x.glb", url: "https://y.hf.space/file=/tmp/b/x.glb" } }, {}])).toBe("https://y.hf.space/file=/tmp/b/x.glb");
    // Anything else is not a model.
    expect(glbUrl([{ path: "/tmp/v.mp4", url: "https://x/file=/tmp/v.mp4" }, "<div>preview</div>"])).toBeNull();
    expect(glbUrl(null)).toBeNull();
  });

  it("knows a GLB by its header", () => {
    const glb = new Uint8Array(64);
    glb.set([0x67, 0x6c, 0x54, 0x46]);
    expect(isGlb(glb.buffer)).toBe(true);
    expect(isGlb(new TextEncoder().encode("<!doctype html><html>…</html>").buffer as ArrayBuffer)).toBe(false);
  });

  it("tries the best free Spaces first, all with open code licences", () => {
    expect(RECIPES[0].space).toBe("microsoft/TRELLIS.2");
    expect(RECIPES.map((r) => r.id)).toContain("sf3d");
    for (const r of RECIPES) expect(r.credit).toMatch(/MIT|Community Licence/);
    // No Space whose licence leaves out whole countries (Hunyuan3D excludes the EU, UK and South Korea).
    expect(RECIPES.some((r) => /hunyuan/i.test(r.space))).toBe(false);
  });

  it("puts the made model on stage, credits it and packs it in downloads", () => {
    const base = briefFromLine("A sneaker shop in Karachi");
    const s: SiteSpec = { ...base, layout: "orbit", star: PHOTO, photo3d: { id: "photo-abc", name: "Red runner", credit: "3D made from a photo with TRELLIS.2 by Microsoft (MIT)" } };
    expect(starOf(s).src).toBe(MADE + "photo-abc");
    expect(castFor(s)[0].id).toBe(PHOTO);
    const html = renderSite(s, { runtime: "/r.js", origin: "https://site.test" });
    expect(html).toContain('data-model="made:photo-abc"');
    expect(html).toContain("TRELLIS.2 by Microsoft");
    const local = renderSite(s, { runtime: "./runtime.js", mapSrc: (x) => (x === MADE + "photo-abc" ? "./models/photo.glb" : x) });
    expect(local).toContain('data-model="./models/photo.glb"');
    // Next model moves on to the library and comes back round to it.
    let n: SiteSpec = s;
    const seen = new Set<string>();
    for (let i = 0; i < castFor(s).length; i++) {
      seen.add(starOf(n).id);
      n = nextStar(n);
    }
    expect(seen.has(PHOTO)).toBe(true);
    expect(starOf(n).id).toBe(PHOTO);
    // Without its model (another browser), the site falls back to one that suits the business.
    expect(starOf({ ...s, photo3d: undefined }).id).not.toBe(PHOTO);
  });

  it("is off without a Hugging Face token, and answers inside the minute when the Space hangs", async () => {
    vi.stubEnv("HF_TOKEN", "");
    expect(await (await GET()).json()).toEqual({ enabled: false });
    const form = () => {
      const f = new FormData();
      f.append("photo", new Blob([new Uint8Array(32)], { type: "image/png" }), "p.png");
      return new Request("http://x/api/photo3d", { method: "POST", body: f, headers: { "x-forwarded-for": `t-${Math.random()}` } });
    };
    expect((await (await POST(form())).json()).note).toBe("no-key");

    vi.useFakeTimers();
    vi.stubEnv("HF_TOKEN", "hf_test");
    vi.stubGlobal("fetch", vi.fn(() => new Promise<Response>(() => undefined)));
    let done = false;
    const res = POST(form()).then((r) => ((done = true), r));
    await vi.advanceTimersByTimeAsync(50_000);
    expect(done).toBe(false);
    await vi.advanceTimersByTimeAsync(4_000);
    expect(done).toBe(true);
    expect((await (await res).json()).note).toBe("space-failed");
  });
});
