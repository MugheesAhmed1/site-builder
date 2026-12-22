import { NextResponse } from "next/server";
import { makeStill } from "@/lib/cloud-spaces";
import { failure, fileResponse, hfToken, ipOf, tooMany } from "@/lib/cloud-server";
import { limited } from "@/lib/limit";

// POST { prompt, seed } -> the still (image bytes), or { ok: false, kind, error, retryIn? }.
// Z-Image Turbo on a free Hugging Face Space, run with the site's HF_TOKEN (lib/cloud-spaces.ts).

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 120;

export async function POST(req: Request) {
  let body: { prompt?: unknown; seed?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, kind: "refused", error: "Send JSON" }, { status: 400 });
  }
  const prompt = typeof body.prompt === "string" ? body.prompt.trim().slice(0, 1500) : "";
  if (prompt.length < 3) return NextResponse.json({ ok: false, kind: "refused", error: "Say what the still shows" }, { status: 400 });
  if (limited("cloud-still:" + ipOf(req), 8)) return tooMany();
  try {
    const img = await makeStill(prompt, Number(body.seed) || 0, { token: hfToken(), deadline: Date.now() + 110_000, signal: req.signal });
    return fileResponse(img, "image/webp");
  } catch (e) {
    return failure(e, "still");
  }
}
