import { NextResponse } from "next/server";
import { makeClip } from "@/lib/cloud-spaces";
import { base64Of, modalConf, modalStart } from "@/lib/cloud-modal";
import { failed, failure, fileResponse, hfToken, ipOf, tooMany } from "@/lib/cloud-server";
import { limited } from "@/lib/limit";

// POST form { first: image, last?: image, prompt, seed, size? } -> 202 { ok: true, job } on our own
// free GPU (Modal, lib/cloud-modal.ts: ask /api/cloud/job?id= for the clip), else the clip itself
// (mp4 bytes) from a free Hugging Face Space with the site's HF_TOKEN (lib/cloud-spaces.ts), or
// { ok: false, kind, error, retryIn? }. The browser sends the stills as JPEG, well under Vercel's 4.5 MB.

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
// A 5 s move takes about a minute of GPU on the Space, more while it has a queue.
export const maxDuration = 300;

const MAX = 2_000_000;

export async function POST(req: Request) {
  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return NextResponse.json({ ok: false, kind: "refused", error: "Send the stills as a form" }, { status: 400 });
  }
  const first = form.get("first");
  const last = form.get("last");
  const prompt = String(form.get("prompt") ?? "").trim().slice(0, 1500);
  const isImage = (f: FormDataEntryValue | null): f is File => f instanceof Blob && /^image\//.test(f.type) && f.size > 0 && f.size <= MAX;
  if (!isImage(first) || (last !== null && !isImage(last)) || prompt.length < 3) return NextResponse.json({ ok: false, kind: "refused", error: "Send a first still (JPEG under 2 MB) and the move" }, { status: 400 });
  if (limited("cloud-clip:" + ipOf(req), 4)) return tooMany();
  const seed = Number(form.get("seed")) || 0;

  const modal = modalConf();
  if (modal) {
    // 720p is for the film library; a site's own film is 480p, like the free Space's.
    const size = form.get("size") === "720p" ? "720p" : "480p";
    const started = await modalStart(modal, "clip", { first: await base64Of(first), last: isImage(last) ? await base64Of(last) : undefined, prompt, seed, size }, req.signal);
    if ("job" in started) return NextResponse.json({ ok: true, job: started.job }, { status: 202 });
    if (started.kind === "refused") return failed(started, "clip");
  }

  try {
    const clip = await makeClip(first, isImage(last) ? last : null, prompt, seed, { token: hfToken(), deadline: Date.now() + 285_000, signal: req.signal });
    return fileResponse(clip, "video/mp4");
  } catch (e) {
    return failure(e, "clip");
  }
}
