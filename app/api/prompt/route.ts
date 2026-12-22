import { NextResponse } from "next/server";
import { limited } from "@/lib/limit";
import { MAX_IDEA } from "@/lib/prompt-writer";
import { filmPrompt } from "@/lib/prompt-film-writer";
import { geminiKey } from "@/lib/gemini";
import { geminiPrompt } from "@/lib/prompt-gemini";
import { briefReady, briefToIdea, cleanBrief } from "@/lib/brief-form";

// POST { brief | idea, turn? } -> { ok, prompt, source: "gemini" | "rules", idea, model?, note? }
// `idea` in the answer is the brief as one line: the builders (/create?film=) read that.
// The prompt writer. Gemini writes the prompt (lib/prompt-gemini.ts: house rules, the reference
// prompts and our engine's plan for the idea), in two halves. Without GEMINI_API_KEY, or when no model answers in
// time, our own rules writer (lib/prompt-film-writer.ts) writes it instead, so the page always
// gets a prompt. `turn` gives another take on the same idea.

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
// Gemini writes a prompt in two halves of about 20 s each, more when the free models are busy and it retries.
export const maxDuration = 180;

export async function POST(req: Request) {
  let body: { idea?: unknown; brief?: unknown; turn?: unknown; rules?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: "Send JSON" }, { status: 400 });
  }
  // The home page sends the brief form (lib/brief-form.ts); a plain idea line still works.
  const brief = body.brief !== undefined ? cleanBrief(body.brief) : undefined;
  if (brief && !briefReady(brief)) return NextResponse.json({ ok: false, error: "Pick an industry and say in a few words what you offer" }, { status: 400 });
  const idea = brief ? briefToIdea(brief) : typeof body.idea === "string" ? body.idea.trim().slice(0, MAX_IDEA) : "";
  if (idea.length < 8) return NextResponse.json({ ok: false, error: "Tell us in a few words what the website is for" }, { status: 400 });
  const ip = (req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim() || "local";
  const turn = Math.max(0, Math.min(99, Math.floor(Number(body.turn) || 0)));
  const rules = () => filmPrompt(idea, turn);

  const key = geminiKey();
  if (!key || body.rules === true) {
    if (limited("prompt:" + ip)) return NextResponse.json({ ok: false, error: "Too many at once. Try again in a minute." }, { status: 429 });
    return NextResponse.json({ ok: true, prompt: rules(), source: "rules", idea });
  }
  // Each Gemini call sends the four reference prompts (about 20k tokens), so the free quota allows
  // only a few a minute from one visitor.
  if (limited("prompt-ai:" + ip, 4)) return NextResponse.json({ ok: false, error: "Too many at once. Try again in a minute." }, { status: 429 });

  try {
    const answer = await geminiPrompt(idea, turn, key, Date.now() + 170_000, brief);
    if (answer.skipped.length) console.warn("prompt: passed over", answer.skipped.join("; "));
    return NextResponse.json({ ok: true, prompt: answer.prompt, source: "gemini", model: answer.models.join(" + "), idea });
  } catch (e) {
    console.warn("prompt: Gemini failed, rules instead:", ((e as { skipped?: string[] }).skipped ?? [String(e)]).join("; "));
    return NextResponse.json({ ok: true, prompt: rules(), source: "rules", note: "Gemini was busy, so our own rules wrote this one.", idea });
  }
}
