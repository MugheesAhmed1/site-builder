import { afterEach, describe, expect, it, vi } from "vitest";
import { callGemini, MODELS } from "@/lib/gemini";
import { HEADINGS, PROMPT_SYSTEM, cleanPrompt, examples, firstHalfComplete, geminiComplete, geminiPrompt, planNotes, secondHalfComplete, writerUser } from "@/lib/prompt-gemini";
import { POST } from "@/app/api/prompt/route";

// A prompt in the shape Gemini is asked for, long enough to pass the check.
const GOOD = [
  "# Crumb & Co: flour becomes a loaf (rebuild prompt)",
  "",
  "Build a one-page site. " + "word ".repeat(2300),
  ...HEADINGS.map((t, i) => `## ${i + 1}. ${t}\n\nDetails.`),
].join("\n");

// The two halves Gemini writes.
const section = (n: number) => `## ${n}. ${HEADINGS[n - 1]}\n\n` + "detail ".repeat(260).trim();
const HALF1 = "# Crumb & Co: flour becomes a loaf (rebuild prompt)\n\nBuild a one-page site.\n\n" + [1, 2, 3, 4, 5, 6].map(section).join("\n\n");
const HALF2 = [7, 8, 9, 10, 11, 12].map(section).join("\n\n");
const halves = async (_url: string, init?: RequestInit) => answer(String(init?.body).includes("Write the FIRST HALF") ? HALF1 : "Sure.\n\n" + HALF2);

const answer = (text: string) => new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text }] }, finishReason: "STOP" }] }), { status: 200 });

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("Gemini prompt writer", () => {
  it("has the four reference prompts, with no asset links left in them", () => {
    const ex = examples();
    expect(ex.map((e) => e.name)).toEqual(["01-koko-scroll-film", "02-ravel-knitwear-film", "03-kalapa-3d-carousel", "04-energy-fibres-webgl"]);
    for (const e of ex) {
      expect(e.text.split(/\s+/).length).toBeGreaterThan(2000);
      expect(e.text).not.toMatch(/cloudfront|higgs\.ai|hf_\d{8}/i);
    }
  });

  it("gives Gemini the house rules, the references, our plan and the idea", () => {
    expect(PROMPT_SYSTEM).toContain("## 12. Acceptance checks");
    expect(PROMPT_SYSTEM).toMatch(/NEVER reuse their brand names/);
    const u = writerUser("A small bakery in Lahore called Crumb & Co with pre-orders");
    expect(u).toContain("REFERENCE 4");
    expect(u).toMatch(/Brand name: .+ \(in Lahore\)/);
    expect(u).toContain('"""A small bakery in Lahore called Crumb & Co with pre-orders"""');
    expect(planNotes("A small bakery in Lahore called Crumb & Co")).toMatch(/--bg #[0-9A-F]{6}/);
    expect(writerUser("A small bakery in Lahore", 2)).toContain("take 3");
  });

  it("keeps only complete prompts and tidies them", () => {
    expect(geminiComplete(GOOD)).toBe(true);
    expect(geminiComplete("# Short\n\n## 1. Assets\n\ntoo short")).toBe(false);
    expect(cleanPrompt("Here you go:\n```markdown\n" + GOOD + "\n```")).toBe(GOOD);
  });

  it("writes the prompt in two halves, the second against the first", async () => {
    const bodies: string[] = [];
    vi.stubGlobal("fetch", async (url: string, init?: RequestInit) => {
      bodies.push(String(init?.body));
      return halves(url, init);
    });
    expect(firstHalfComplete(HALF1)).toBe(true);
    expect(secondHalfComplete(HALF2)).toBe(true);
    expect(firstHalfComplete(HALF2)).toBe(false);
    const a = await geminiPrompt("A small bakery in Lahore", 0, "k", Date.now() + 120_000);
    expect(a.prompt).toBe(`${HALF1}\n\n${HALF2}`);
    expect(geminiComplete(a.prompt)).toBe(true);
    expect(bodies).toHaveLength(2);
    expect(bodies[1]).toContain("Write the SECOND HALF");
    expect(bodies[1]).toContain("## 6. Scroll timing");
  });

  it("passes a busy model over and takes the next one's answer", async () => {
    const calls: string[] = [];
    vi.stubGlobal("fetch", async (url: string) => {
      calls.push(url);
      return calls.length === 1 ? new Response("{}", { status: 503 }) : answer(GOOD);
    });
    const a = await callGemini("system", "user", "k", { accept: geminiComplete, rounds: 1 });
    expect(a.model).toBe(MODELS[1]);
    expect(a.skipped).toEqual([`${MODELS[0]}: 503`]);
    expect(calls[0]).toContain(encodeURIComponent(MODELS[0]) + ":generateContent");
  });

  it("the route answers with Gemini's prompt when it has a key", async () => {
    vi.stubEnv("GEMINI_API_KEY", "test-key");
    vi.stubGlobal("fetch", halves);
    const res = await POST(new Request("http://x/api/prompt", { method: "POST", headers: { "content-type": "application/json", "x-forwarded-for": `g-${Math.random()}` }, body: JSON.stringify({ idea: "A small bakery in Lahore with pre-orders" }) }));
    const data = await res.json();
    expect(data).toMatchObject({ ok: true, source: "gemini", prompt: `${HALF1}\n\n${HALF2}` });
  });

  it("the route falls back to our rules when Gemini gives nothing usable", async () => {
    vi.stubEnv("GEMINI_API_KEY", "test-key");
    vi.stubGlobal("fetch", async () => answer("# Too short\n\nnot a prompt"));
    const res = await POST(new Request("http://x/api/prompt", { method: "POST", headers: { "content-type": "application/json", "x-forwarded-for": `g-${Math.random()}` }, body: JSON.stringify({ idea: "A small bakery in Lahore with pre-orders" }) }));
    const data = await res.json();
    expect(data.ok).toBe(true);
    expect(data.source).toBe("rules");
    expect(data.prompt).toMatch(/^# /);
    expect(data.note).toMatch(/Gemini/);
  }, 20_000);
});
