import { NextResponse } from "next/server";
import { SpaceError } from "./hf-space";

// Shared by the app/api/cloud routes: the site's Hugging Face token, the visitor's address for the
// rate limit, and one shape for every failure, so the browser can decide what to try next.

/** The free Hugging Face token set in Vercel (HF_TOKEN). Never sent to the browser. */
export const hfToken = () => (process.env.HF_TOKEN || process.env.HUGGINGFACE_TOKEN || "").trim() || undefined;

export const ipOf = (req: Request) => (req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim() || "local";

/** { ok: false, kind, error, retryIn? }: kind "quota" (free allowance used up), "busy" (try again or
 * elsewhere), "refused" (the input was wrong), "limit" (too many calls from this visitor). */
export function failure(e: unknown, what: string): NextResponse {
  if (e instanceof SpaceError) {
    console.warn(`cloud ${what}: ${e.kind}: ${e.message.slice(0, 200)}`);
    return NextResponse.json({ ok: false, kind: e.kind, error: e.message.slice(0, 300), retryIn: e.retryIn }, { status: e.kind === "quota" ? 429 : e.kind === "busy" ? 503 : 422 });
  }
  console.warn(`cloud ${what}: ${String((e as Error)?.message ?? e).slice(0, 200)}`);
  return NextResponse.json({ ok: false, kind: "busy", error: `The ${what} could not be made just now` }, { status: 503 });
}

export const tooMany = () => NextResponse.json({ ok: false, kind: "limit", error: "Too many at once. Try again in a minute." }, { status: 429 });

/** A file back to the browser, never cached (each one is made for one site). */
export async function fileResponse(b: Blob, fallbackType: string): Promise<Response> {
  return new Response(await b.arrayBuffer(), { headers: { "content-type": b.type || fallbackType, "cache-control": "no-store" } });
}
