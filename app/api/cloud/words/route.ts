import { NextResponse } from "next/server";
import { callGemini, geminiKey } from "@/lib/gemini";
import { COPY_SCHEMA, COPY_SYSTEM, parseCopy } from "@/lib/local-copy";
import { ipOf, tooMany } from "@/lib/cloud-server";
import { limited } from "@/lib/limit";

// POST { prompt } -> { ok, copy, model }: Gemini rewrites every word of the site and its shot list
// (the brief our engine wrote with copyPrompt, lib/local-copy.ts), as one JSON object in the
// fixed shape. The browser lays it over the draft with applyCopy, so a weak answer never breaks
// the page. Only the copywriter's system prompt is ever sent with it.

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 90;

export async function POST(req: Request) {
  let body: { prompt?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: "Send JSON" }, { status: 400 });
  }
  const prompt = typeof body.prompt === "string" ? body.prompt.slice(0, 24_000) : "";
  if (prompt.length < 40) return NextResponse.json({ ok: false, error: "Send the draft" }, { status: 400 });
  const key = geminiKey();
  if (!key) return NextResponse.json({ ok: false, error: "The words AI is not set up on this server (GEMINI_API_KEY)" }, { status: 503 });
  if (limited("cloud-words:" + ipOf(req), 4)) return tooMany();
  const system = `${COPY_SYSTEM}\n\nThe JSON object must match this JSON Schema exactly:\n${JSON.stringify(COPY_SCHEMA)}`;
  try {
    const answer = await callGemini(system, prompt, key, {
      json: true,
      temperature: 0.6,
      maxTokens: 8_000,
      thinking: 0,
      timeout: 45_000,
      deadline: Date.now() + 85_000,
      rounds: 2,
      accept: (t) => {
        try {
          parseCopy(t);
          return true;
        } catch {
          return false;
        }
      },
    });
    return NextResponse.json({ ok: true, copy: parseCopy(answer.text), model: answer.model });
  } catch (e) {
    console.warn("cloud words:", ((e as { skipped?: string[] }).skipped ?? [String(e)]).join("; "));
    return NextResponse.json({ ok: false, error: "Gemini was busy, so the words stayed our own draft" }, { status: 503 });
  }
}
