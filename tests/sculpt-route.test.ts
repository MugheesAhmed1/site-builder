import { afterEach, describe, expect, it, vi } from "vitest";
import { POST } from "@/app/api/sculpt/route";
import { SAMPLE_SPEC } from "@/engine/sculpt";

// The sculptor must answer inside the function's one-minute limit, however slow the models are.

const hang = (_url: string, init?: RequestInit) =>
  new Promise<Response>((_, reject) => init?.signal?.addEventListener("abort", () => reject(Object.assign(new Error("aborted"), { name: "AbortError" }))));

const ask = () =>
  POST(new Request("http://x/api/sculpt", { method: "POST", headers: { "content-type": "application/json", "x-forwarded-for": `t-${Math.random()}` }, body: JSON.stringify({ line: "A family bakery in Lahore", business: "food", name: "Bun" }) }));

describe("sculpt route", () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it("gives up inside the minute when every model hangs", async () => {
    vi.useFakeTimers();
    vi.stubEnv("GEMINI_API_KEY", "test");
    const fetch = vi.fn(hang);
    vi.stubGlobal("fetch", fetch);
    let done = false;
    const res = ask().then((r) => ((done = true), r));
    // Still waiting on the models at 50 seconds, answered by 56: inside the 60-second limit.
    await vi.advanceTimersByTimeAsync(50_000);
    expect(done).toBe(false);
    await vi.advanceTimersByTimeAsync(6_000);
    expect(done).toBe(true);
    const body = await (await res).json();
    expect(body.ok).toBe(false);
    expect(body.skipped.join(" ")).toContain("timed out");
    expect(fetch).toHaveBeenCalled();
  });

  it("falls back to the quick models when the full ones are busy, and keeps the reason", async () => {
    vi.stubEnv("GEMINI_API_KEY", "test");
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) =>
        url.includes("lite")
          ? new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: JSON.stringify(SAMPLE_SPEC) }] } }] }), { status: 200 })
          : new Response("{}", { status: 429 }),
      ),
    );
    const body = await (await ask()).json();
    expect(body.ok).toBe(true);
    expect(body.model).toContain("lite");
    expect(body.skipped.some((x: string) => x.includes("429"))).toBe(true);
    expect(body.spec.parts.length).toBe(SAMPLE_SPEC.parts.length);
  });
});
