import { NextResponse } from "next/server";
import { callGemini, geminiKey, limited } from "@/lib/gemini";
import { MAX_IDEA, PROMPT_SYSTEM, cleanPrompt, looksComplete, nearestPrompts, rulesPrompt, writerUser } from "@/lib/prompt-writer";

// POST { idea } -> { ok, prompt, source, model?, like: [{ id, title }] }
// The prompt writer: Gemini expands a few lines into a complete build prompt in the shape of the
// library (prompts/), shown the nearest library prompt as the example of the detail expected.
// Without a key, over the rate limit, or when no model answers, the rules prompt is the answer.

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function POST(req: Request) {
  let body: { idea?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: "Send JSON" }, { status: 400 });
  }
  const idea = typeof body.idea === "string" ? body.idea.trim().slice(0, MAX_IDEA) : "";
  if (idea.length < 8) return NextResponse.json({ ok: false, error: "Tell us in a few words what the website is for" }, { status: 400 });
  const near = nearestPrompts(idea, 3);
  const like = near.map((p) => ({ id: p.id, title: p.title }));

  const key = geminiKey();
  const ip = (req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim() || "local";
  if (!key || limited("prompt:" + ip)) return NextResponse.json({ ok: true, prompt: rulesPrompt(idea), source: "rules", like });
  try {
    const { text, model } = await callGemini(PROMPT_SYSTEM, writerUser(idea, near), key, { json: false, temperature: 0.9, maxTokens: 6000, timeout: 40_000, deadline: Date.now() + 55_000 });
    const prompt = cleanPrompt(text);
    if (!looksComplete(prompt)) throw new Error("incomplete answer");
    return NextResponse.json({ ok: true, prompt, source: "gemini", model, like });
  } catch (e) {
    return NextResponse.json({ ok: true, prompt: rulesPrompt(idea), source: "rules", like, note: (e as Error).message.slice(0, 120) });
  }
}
