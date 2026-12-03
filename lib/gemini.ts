// Google Gemini on the server, shared by /api/refine and /api/animate. The key lives in the
// GEMINI_API_KEY environment variable and never reaches the browser or the repo. Free-tier
// models are tried in order until one answers.

export const MODELS = [process.env.GEMINI_MODEL, "gemini-flash-lite-latest", "gemini-3.5-flash-lite", "gemini-flash-latest"].filter(Boolean) as string[];
const ENDPOINT = "https://generativelanguage.googleapis.com/v1beta/models/";

export const geminiKey = () => (process.env.GEMINI_API_KEY || process.env.GOOGLE_GENERATIVE_AI_API_KEY || "").trim();

// A small per-instance limit so one open tab cannot run through the free quota.
const hits = new Map<string, number[]>();
export function limited(ip: string): boolean {
  const now = Date.now();
  const list = (hits.get(ip) ?? []).filter((t) => now - t < 60_000);
  list.push(now);
  hits.set(ip, list);
  if (hits.size > 5000) hits.clear();
  return list.length > 12;
}

/** Part of a message: words, or a picture sent inline (base64, no data: prefix). */
export type GeminiPart = { text: string } | { inlineData: { mimeType: string; data: string } };
/** A turn of a conversation, oldest first; "model" turns are the AI's own earlier answers. */
export interface GeminiTurn {
  role: "user" | "model";
  parts: GeminiPart[];
}

/**
 * Models that read pictures well, best first. The full Flash models see shapes and proportions
 * better than the lite ones, so picture work (the sculptor) tries them first.
 */
export const VISION_MODELS = [process.env.GEMINI_VISION_MODEL, "gemini-flash-latest", "gemini-3.5-flash", "gemini-2.5-flash", "gemini-flash-lite-latest"].filter(Boolean) as string[];

/** A picture as an inline part, from a data: address. Null when it is not a picture. */
export function imagePart(dataUrl: string): GeminiPart | null {
  const m = /^data:(image\/(?:png|jpeg|webp));base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl);
  return m ? { inlineData: { mimeType: m[1], data: m[2] } } : null;
}

export async function callGemini(system: string, user: string | GeminiPart[] | GeminiTurn[], apiKey: string, opts: { temperature?: number; maxTokens?: number; timeout?: number; models?: string[]; json?: boolean; thinking?: number; deadline?: number } = {}): Promise<{ text: string; model: string; skipped: string[] }> {
  let last = "No model answered";
  // Why each earlier model was passed over (status codes only), for the logs.
  const skipped: string[] = [];
  const contents: GeminiTurn[] =
    typeof user === "string" ? [{ role: "user", parts: [{ text: user }] }] : user.length && "role" in user[0] ? (user as GeminiTurn[]) : [{ role: "user", parts: user as GeminiPart[] }];
  for (const model of opts.models ?? MODELS) {
    // The timeout is per model; a deadline (a time, in ms) caps the whole call, so a list of slow
    // models cannot run past the function's own limit.
    const left = opts.deadline ? opts.deadline - Date.now() : Infinity;
    if (left < 4_000) {
      last = `${model}: no time left`;
      break;
    }
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), Math.min(opts.timeout ?? 18_000, left));
    try {
      const res = await fetch(ENDPOINT + encodeURIComponent(model) + ":generateContent", {
        method: "POST",
        signal: ctl.signal,
        headers: { "content-type": "application/json", "x-goog-api-key": apiKey },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: system }] },
          contents,
          generationConfig: {
            ...(opts.json === false ? {} : { responseMimeType: "application/json" }),
            ...(opts.thinking !== undefined ? { thinkingConfig: { thinkingBudget: opts.thinking } } : {}),
            temperature: opts.temperature ?? 0.7,
            maxOutputTokens: opts.maxTokens ?? 4096,
          },
        }),
      });
      if (!res.ok) {
        last = `${model}: ${res.status}`;
        skipped.push(last);
        if (res.status === 401 || res.status === 403) break; // a key problem: other models will say the same
        continue; // 400 can mean this model does not exist or take pictures: try the next one
      }
      const data = (await res.json()) as { candidates?: { content?: { parts?: { text?: string }[] } }[] };
      const text = data.candidates?.[0]?.content?.parts?.map((p) => p.text ?? "").join("") ?? "";
      if (text) return { text, model, skipped };
      last = `${model}: empty answer`;
      skipped.push(last);
    } catch (e) {
      last = `${model}: ${(e as Error).name === "AbortError" ? "timed out" : "unreachable"}`;
      skipped.push(last);
    } finally {
      clearTimeout(timer);
    }
  }
  throw Object.assign(new Error(last), { skipped });
}

export function parseJson(text: string): unknown {
  const t = text.trim().replace(/^```(?:json)?\s*/i, "").replace(/```$/, "");
  return JSON.parse(t);
}

