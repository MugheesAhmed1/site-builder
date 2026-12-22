import { NextResponse } from "next/server";
import { makeStill } from "@/lib/cloud-spaces";
import { modalConf, modalStart, modalWait } from "@/lib/cloud-modal";
import { failed, failure, fileResponse, hfToken, ipOf, tooMany } from "@/lib/cloud-server";
import { limited } from "@/lib/limit";

// POST { prompt, seed } -> the still (image bytes); or 202 { ok: true, job } when it takes longer
// (ask /api/cloud/job?id= for it); or { ok: false, kind, error, retryIn? }.
// Z-Image Turbo on our own free GPU (Modal, lib/cloud-modal.ts) when the site has one, else on a
// free Hugging Face Space with the site's HF_TOKEN (lib/cloud-spaces.ts).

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
  const seed = Number(body.seed) || 0;

  const modal = modalConf();
  if (modal) {
    const started = await modalStart(modal, "still", { prompt, seed }, req.signal);
    if ("job" in started) {
      // A warm GPU paints it in seconds; a cold one needs about a minute, so the browser waits for it.
      const r = await modalWait(modal, started.job, Date.now() + 45_000, req.signal);
      if (r instanceof Blob) return fileResponse(r, "image/webp");
      if (r === "pending") return NextResponse.json({ ok: true, job: started.job }, { status: 202 });
      if (r.kind === "refused") return failed(r, "still");
      console.warn(`cloud still: our GPU failed (${r.error.slice(0, 120)}), trying the free Space`);
    } else if (started.kind === "refused") return failed(started, "still");
  }

  try {
    const img = await makeStill(prompt, seed, { token: hfToken(), deadline: Date.now() + 110_000, signal: req.signal });
    return fileResponse(img, "image/webp");
  } catch (e) {
    return failure(e, "still");
  }
}
