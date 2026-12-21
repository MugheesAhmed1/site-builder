import { NextResponse } from "next/server";
import { limited } from "@/lib/limit";
import { MAX_IDEA, nearestPrompts } from "@/lib/prompt-writer";
import { filmPrompt } from "@/lib/prompt-film-writer";

// POST { idea, turn? } -> { ok, prompt, source: "rules", like: [{ id, title }] }
// The prompt writer: our own rules (lib/prompt-film-writer.ts) expand a few lines into a complete
// scroll-film build prompt. No AI service is called. `turn` gives another take on the same idea.

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  let body: { idea?: unknown; turn?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: "Send JSON" }, { status: 400 });
  }
  const idea = typeof body.idea === "string" ? body.idea.trim().slice(0, MAX_IDEA) : "";
  if (idea.length < 8) return NextResponse.json({ ok: false, error: "Tell us in a few words what the website is for" }, { status: 400 });
  const ip = (req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim() || "local";
  if (limited("prompt:" + ip)) return NextResponse.json({ ok: false, error: "Too many at once. Try again in a minute." }, { status: 429 });
  const turn = Math.max(0, Math.min(99, Math.floor(Number(body.turn) || 0)));
  const like = nearestPrompts(idea, 3).map((p) => ({ id: p.id, title: p.title }));
  return NextResponse.json({ ok: true, prompt: filmPrompt(idea, turn), source: "rules", like });
}
