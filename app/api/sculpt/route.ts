import { NextResponse } from "next/server";
import { MASCOT_SYSTEM, mascotPrompt, normalizeSpec } from "@/engine/sculpt";
import { VISION_MODELS, callGemini, geminiKey, limited, parseJson } from "@/lib/gemini";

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
  try {
    const { text, model } = await callGemini(MASCOT_SYSTEM, user, key, { models: VISION_MODELS, temperature: 0.9, maxTokens: 14000, timeout: 50_000 });
    const spec = normalizeSpec(parseJson(text));
    // A mascot needs enough parts to read as designed, and a body to stand on.
    if (!spec || spec.parts.length < 8) return NextResponse.json({ ok: false, note: "model-failed", error: "The sculptor's design did not come out. Try again." });
    return NextResponse.json({ ok: true, spec: { ...spec, kind: "character" }, model });
  } catch {
    return NextResponse.json({ ok: false, note: "model-failed", error: "The sculptor did not answer in time. Try again." });
  }
}

export async function GET() {
  return NextResponse.json({ enabled: !!geminiKey() }, { headers: { "cache-control": "no-store" } });
}
