import { NextResponse } from "next/server";
import { briefFromLine } from "@/engine/brief";
import { DIRECTOR_SYSTEM, directorUser, mergeDirector } from "@/engine/director";
import { callGemini, geminiKey, limited, parseJson } from "@/lib/gemini";

// POST { line, seed? } -> { spec, source }
// The AI director: Gemini writes every word of the site and chooses its art direction; the rules
// spec fills anything it leaves out. Without a key, or when the model does not answer, the rules
// spec is the answer, so a site always comes back.

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function POST(req: Request) {
  let body: { line?: unknown; seed?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: "Send JSON" }, { status: 400 });
  }
  const line = typeof body.line === "string" ? body.line.trim().slice(0, 400) : "";
  if (line.length < 3) return NextResponse.json({ ok: false, error: "Say in a few words what the site is for" }, { status: 400 });
  const seed = Math.abs(Number(body.seed) || 0) % 1000;
  const base = briefFromLine(line, seed);

  const key = geminiKey();
  const ip = (req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim() || "local";
  if (!key || limited("brief:" + ip)) return NextResponse.json({ ok: true, spec: base, source: "rules" });
  try {
    const { text, model } = await callGemini(DIRECTOR_SYSTEM, directorUser(line, base), key, { temperature: 0.85, maxTokens: 4000, timeout: 30_000 });
    const spec = mergeDirector(base, parseJson(text));
    return NextResponse.json({ ok: true, spec, source: "gemini", model });
  } catch (e) {
    return NextResponse.json({ ok: true, spec: base, source: "rules", note: (e as Error).message.slice(0, 120) });
  }
}
