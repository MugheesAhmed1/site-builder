import { afterEach, describe, expect, it, vi } from "vitest";
import { GET } from "@/app/api/video/route";

// The hero-video route with Pixabay only: finds a clip that fits one response, hands back an
// address on this site (Pixabay files are not hotlinked), and refuses to pass through anything else.
describe("/api/video", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it("is off without keys", async () => {
    vi.stubEnv("PEXELS_API_KEY", "");
    vi.stubEnv("PIXABAY_API_KEY", "");
    expect(await (await GET(new Request("http://x/api/video?status=1"))).json()).toEqual({ on: false });
  });

  it("finds a Pixabay clip small enough to serve, with its credit", async () => {
    vi.stubEnv("PEXELS_API_KEY", "");
    vi.stubEnv("PIXABAY_API_KEY", "test-key");
    const big = { url: "https://cdn.pixabay.com/video/2024/01/01/1-large.mp4", width: 1920, height: 1080, size: 9_000_000 };
    const ok = { url: "https://cdn.pixabay.com/video/2024/01/01/1-medium.mp4", width: 1280, height: 720, size: 3_100_000 };
    const fetchMock = vi.fn(async (url: string) => {
      expect(String(url)).toContain("pixabay.com/api/videos/");
      return new Response(JSON.stringify({ hits: [{ id: 1, pageURL: "https://pixabay.com/videos/id-1/", duration: 12, user: "Ana", videos: { large: big, medium: ok } }] }));
    });
    vi.stubGlobal("fetch", fetchMock);
    expect(await (await GET(new Request("http://x/api/video?status=1"))).json()).toEqual({ on: true });
    const res = await GET(new Request("http://x/api/video?json=1&q=modern%20dental%20clinic&s=0", { headers: { "x-forwarded-for": "9.9.9.1" } }));
    const body = await res.json();
    expect(body.src).toBe("/api/video?file=" + encodeURIComponent(ok.url));
    expect(body.credit).toBe("Video: Ana on Pixabay");
    expect(body.creditUrl).toBe("https://pixabay.com/videos/id-1/");
  });

  it("only passes through Pixabay's own clips", async () => {
    const res = await GET(new Request("http://x/api/video?file=" + encodeURIComponent("https://evil.example/x.mp4")));
    expect(res.status).toBe(400);
  });
});
