import { NextResponse } from "next/server";
import { MASCOT_SYSTEM, mascotPrompt, normalizeSpec } from "@/engine/sculpt";
import { MODELS, VISION_MODELS, callGemini, geminiKey, limited, parseJson } from "@/lib/gemini";

// POST { line, business, name, accent, bg, ink, dark, turn? } -> { spec }
// The AI sculptor: Gemini designs an original mascot for the business and writes it as a part tree
// of simple shapes (engine/sculpt.ts); the page builds and animates it (engine/runtime/sculpt.ts).
// Free: one text call on the free tier, no 3D service. GET says whether it is switched on.

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const HEX = /^#[0-9a-f]{6}$/i;
const words = (v: unknown, n: number) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, n) : "");
const colour = (v: unknown, d: string) => (typeof v === "string" && HEX.test(v) ? v : d);

export async function POST(req: Request) {
  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: "Send JSON" }, { status: 400 });
  }
  const line = words(body.line, 400);
  if (line.length < 3) return NextResponse.json({ ok: false, error: "Say in a few words what the site is for" }, { status: 400 });
  const key = geminiKey();
  if (!key) return NextResponse.json({ ok: false, note: "no-key", error: "The AI sculptor is not switched on here." });
  const ip = (req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim() || "local";
  if (limited("sculpt:" + ip)) return NextResponse.json({ ok: false, note: "busy", error: "The sculptor is busy. Try again in a minute." });
  const user = mascotPrompt({
    line,
    business: words(body.business, 40) || "business",
    name: words(body.name, 60) || "the business",
    colors: { accent: colour(body.accent, "#ff7a45"), bg: colour(body.bg, "#111111"), ink: colour(body.ink, "#f5f5f5") },
    dark: body.dark !== false,
    turn: Math.abs(Number(body.turn) || 0) % 1000,
  });
  // The full Flash models design better; they get about half the minute with a short think, and
  // the quick Lite models take over when they are busy or slow. Each step has a deadline, so the
  // whole answer comes back inside the function's limit. A design must have enough parts to read
  // as designed.
  const started = Date.now();
  const skipped: string[] = [];
  const tries: { models: string[]; until: number; thinking?: number }[] = [
    { models: VISION_MODELS.filter((m) => !m.includes("lite")), until: 27_000, thinking: 512 },
    { models: MODELS, until: 54_000 },
  ];
  for (const t of tries) {
    const deadline = started + t.until;
    if (deadline - Date.now() < 8_000) continue;
    try {
      const { text, model, skipped: passed } = await callGemini(MASCOT_SYSTEM, user, key, { models: t.models, temperature: 0.9, maxTokens: 12000, timeout: 26_000, deadline, thinking: t.thinking });
      skipped.push(...passed);
      const spec = normalizeSpec(parseJson(text));
      if (spec && spec.parts.length >= 8) return NextResponse.json({ ok: true, spec: { ...spec, kind: "character" }, model, skipped });
      skipped.push(`${model}: too few parts`);
    } catch (e) {
      const why = (e as Error & { skipped?: string[] }).skipped;
      skipped.push(...(why?.length ? why : [(e as Error).message.slice(0, 80)]));
    }
  }
  return NextResponse.json({ ok: false, note: "model-failed", error: "The sculptor did not answer in time. Try again.", skipped });
}

export async function GET() {
  return NextResponse.json({ enabled: !!geminiKey() }, { headers: { "cache-control": "no-store" } });
}
