import Anthropic from "@anthropic-ai/sdk";
import { limited } from "@/lib/limit";
import { MAX_IDEA } from "@/lib/prompt-writer";
import { filmPrompt } from "@/lib/prompt-film-writer";
import { BUILDER_SYSTEM, builderModel, builderOn, takeDailySlot } from "@/lib/builder";

// POST { idea, prompt? } -> a streamed, complete one-file website (text/html).
// The builder: our prompt writer (or a prompt the person edited) goes to Claude on the server,
// which writes the whole page. Off unless ANTHROPIC_API_KEY is set; BUILDER_MODEL picks the
// model and BUILDER_DAILY_CAP caps the sites a day (per server instance). GET says whether it is on.

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 300;

export async function GET() {
  return Response.json({ on: builderOn(), model: builderOn() ? builderModel() : null });
}

export async function POST(req: Request) {
  if (!builderOn()) return Response.json({ ok: false, error: "The site builder is not switched on yet." }, { status: 503 });
  let body: { idea?: unknown; prompt?: unknown };
  try {
    body = await req.json();
  } catch {
    return Response.json({ ok: false, error: "Send JSON" }, { status: 400 });
  }
  const idea = typeof body.idea === "string" ? body.idea.trim().slice(0, MAX_IDEA) : "";
  const given = typeof body.prompt === "string" ? body.prompt.trim().slice(0, 40_000) : "";
  if (idea.length < 8 && given.length < 200) return Response.json({ ok: false, error: "Tell us in a few words what the website is for" }, { status: 400 });
  const ip = (req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim() || "local";
  // A site takes minutes and real money: two a minute per visitor, and a daily cap for the server.
  if (limited("build:" + ip, 2))
    return Response.json({ ok: false, error: "One site at a time. Try again in a minute." }, { status: 429 });
  if (!takeDailySlot()) return Response.json({ ok: false, error: "Today's sites are all made. Come back tomorrow." }, { status: 429 });

  const prompt = given || filmPrompt(idea);
  const client = new Anthropic();
  const stream = client.beta.messages.stream({
    model: builderModel(),
    max_tokens: 64000,
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
    output_config: { effort: "high" },
    system: BUILDER_SYSTEM,
    messages: [{ role: "user", content: prompt }],
  });

  const enc = new TextEncoder();
  const body2 = new ReadableStream<Uint8Array>({
    async start(ctrl) {
      try {
        for await (const ev of stream) {
          if (ev.type === "content_block_delta" && ev.delta.type === "text_delta") ctrl.enqueue(enc.encode(ev.delta.text));
        }
        const done = await stream.finalMessage();
        if (done.stop_reason === "refusal") ctrl.enqueue(enc.encode("\n<!-- builder: refused -->"));
        if (done.stop_reason === "max_tokens") ctrl.enqueue(enc.encode("\n<!-- builder: cut short -->"));
      } catch (e) {
        const msg = e instanceof Anthropic.RateLimitError ? "busy" : e instanceof Anthropic.AuthenticationError ? "key" : e instanceof Anthropic.APIError ? `api ${e.status}` : "network";
        ctrl.enqueue(enc.encode(`\n<!-- builder: error ${msg} -->`));
      } finally {
        ctrl.close();
      }
    },
    cancel() {
      stream.abort();
    },
  });
  return new Response(body2, { headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store", "x-builder-model": builderModel() } });
}
