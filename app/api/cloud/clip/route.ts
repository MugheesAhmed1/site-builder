import { NextResponse } from "next/server";
import { makeClip } from "@/lib/cloud-spaces";
import { failure, fileResponse, hfToken, ipOf, tooMany } from "@/lib/cloud-server";
import { limited } from "@/lib/limit";

// POST form { first: image, last?: image, prompt, seed } -> the clip (mp4 bytes), or
// { ok: false, kind, error, retryIn? }. Wan 2.2 on a free Hugging Face Space, run with the site's
// HF_TOKEN (lib/cloud-spaces.ts). The browser sends the stills as JPEG, well under Vercel's 4.5 MB.

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
// A 5 s move takes about a minute of GPU, more while the Space has a queue.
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
  try {
    const clip = await makeClip(first, isImage(last) ? last : null, prompt, Number(form.get("seed")) || 0, { token: hfToken(), deadline: Date.now() + 285_000, signal: req.signal });
    return fileResponse(clip, "video/mp4");
  } catch (e) {
    return failure(e, "clip");
  }
}
