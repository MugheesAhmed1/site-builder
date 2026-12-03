import { NextResponse } from "next/server";
import { RECIPES, Session, glbUrl, isGlb, sf3d } from "@/lib/photo3d";
import { limited } from "@/lib/gemini";

// POST multipart { photo } -> the GLB (model/gltf-binary), or JSON { ok: false, error }.
// The fallback for Photo to 3D (lib/photo3d.ts): the browser calls the free Hugging Face Spaces
// itself first, on the visitor's own free allowance. When those are busy, this route asks the
// quickest Space (Stable Fast 3D, seconds of GPU) with the site's free Hugging Face token
// (HF_TOKEN, set in Vercel, never sent to the browser). It answers inside the minute, and the
// model stays under Vercel's 4.5 MB answer limit. GET says whether it is switched on.

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const token = () => {
  const t = (process.env.HF_TOKEN ?? "").trim();
  return t.startsWith("hf_") ? t : "";
};

export async function POST(req: Request) {
  const key = token();
  if (!key) return NextResponse.json({ ok: false, note: "no-key", error: "Photo to 3D has no Hugging Face token here." });
  const ip = (req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim() || "local";
  if (limited("photo3d:" + ip)) return NextResponse.json({ ok: false, note: "busy", error: "Busy. Try again in a minute." });
  let photo: Blob | null = null;
  try {
    const form = await req.formData();
    const f = form.get("photo");
    if (f instanceof Blob) photo = f;
  } catch {
    /* not a form */
  }
  if (!photo || !photo.type.startsWith("image/") || photo.size > 6_000_000) return NextResponse.json({ ok: false, error: "Send one photo (under 6 MB)" }, { status: 400 });

  const recipe = RECIPES.find((r) => r.id === "sf3d")!;
  const deadline = new AbortController();
  let s: Session | undefined;
  const work = async (): Promise<ArrayBuffer> => {
    s = await Session.open(recipe.space, () => undefined, { token: key, signal: deadline.signal });
    if (deadline.signal.aborted) s.close();
    const url = glbUrl(await sf3d(s, photo!));
    if (!url) throw new Error("no GLB in the answer");
    const res = await fetch(url, { headers: { authorization: `Bearer ${key}` }, signal: deadline.signal });
    if (!res.ok) throw new Error(`file ${res.status}`);
    const bytes = await res.arrayBuffer();
    if (!isGlb(bytes)) throw new Error("not a GLB");
    if (bytes.byteLength > 4_400_000) throw new Error("model too large to send");
    return bytes;
  };
  // Every step (waking the Space, the queue, the file) counts against one deadline, so the answer
  // always comes back inside the function's minute.
  let timer: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<never>((_, no) => {
    timer = setTimeout(() => {
      deadline.abort();
      no(new Error("timed out"));
    }, 52_000);
  });
  try {
    const bytes = await Promise.race([work(), late]);
    return new Response(bytes, { headers: { "content-type": "model/gltf-binary", "cache-control": "no-store" } });
  } catch (e) {
    const why = deadline.signal.aborted ? "timed out" : (e as Error).message.slice(0, 160);
    return NextResponse.json({ ok: false, note: "space-failed", error: `The 3D maker did not answer (${why}). Try again in a few minutes.` });
  } finally {
    clearTimeout(timer);
    (s as Session | undefined)?.close();
  }
}

export async function GET() {
  return NextResponse.json({ enabled: !!token() }, { headers: { "cache-control": "no-store" } });
}
