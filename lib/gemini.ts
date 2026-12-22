// Google Gemini on the server, for the prompt writer (app/api/prompt). The key lives in the
// GEMINI_API_KEY environment variable (set in Vercel) and never reaches the browser or the repo.
// Free-tier models are tried in order until one answers; a busy model (429, 503) passes to the next.

const ENDPOINT = "https://generativelanguage.googleapis.com/v1beta/models/";

/**
 * Tried in this order. On the free tier (checked 2026-12-22) Pro has no quota, and the newer Flash
 * models take over three minutes for a full prompt even with thinking off. Gemini 3 Flash with
 * thinking off writes one in about 20 s, and the Flash Lite models are the steady fallback.
 * GEMINI_MODEL puts another first.
 */
export const MODELS = [process.env.GEMINI_MODEL, "gemini-3-flash-preview", "gemini-3.5-flash-lite", "gemini-3.1-flash-lite", "gemini-flash-lite-latest"].filter(
  (m, i, all): m is string => !!m && all.indexOf(m) === i,
);

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

export const geminiKey = () => (process.env.GEMINI_API_KEY || process.env.GOOGLE_GENERATIVE_AI_API_KEY || "").trim();

export interface GeminiOptions {
  temperature?: number;
  maxTokens?: number;
  /** Per model, in ms. */
  timeout?: number;
  /** A time (Date.now() based) the whole call must finish by. */
  deadline?: number;
  models?: string[];
  /** Thinking tokens for models that think; 0 turns it off where allowed. */
  thinking?: number;
  /** How many times the model list is walked (default 3). */
  rounds?: number;
  /** Rejects an answer (and tries the next model) when this returns false. */
  accept?: (text: string) => boolean;
  /** Asks for a JSON object only. */
  json?: boolean;
}

export interface GeminiAnswer {
  text: string;
  model: string;
  /** Why earlier models were passed over (status codes only), for the logs. */
  skipped: string[];
}

export async function callGemini(system: string, user: string, apiKey: string, opts: GeminiOptions = {}): Promise<GeminiAnswer> {
  const skipped: string[] = [];
  const models = opts.models ?? MODELS;
  // Free models are often busy for a few seconds (503), so the list is walked up to three times,
  // with a short pause between rounds, while time is left.
  const rounds = opts.rounds ?? 3;
  const order = Array.from({ length: rounds }, (_, r) => models.map((m) => [m, r] as const)).flat();
  let round = 0;
  for (const [model, r] of order) {
    const left = opts.deadline ? opts.deadline - Date.now() : Infinity;
    if (left < 8_000) {
      skipped.push(`${model}: no time left`);
      break;
    }
    if (r !== round) {
      round = r;
      await wait(Math.min(2_500 * r, left - 8_000));
    }
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), Math.min(opts.timeout ?? 120_000, left));
    try {
      const res = await fetch(ENDPOINT + encodeURIComponent(model) + ":generateContent", {
        method: "POST",
        signal: ctl.signal,
        headers: { "content-type": "application/json", "x-goog-api-key": apiKey },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: system }] },
          contents: [{ role: "user", parts: [{ text: user }] }],
          generationConfig: {
            temperature: opts.temperature ?? 0.8,
            maxOutputTokens: opts.maxTokens ?? 16_000,
            ...(opts.json ? { responseMimeType: "application/json" } : {}),
            ...(opts.thinking !== undefined ? { thinkingConfig: { thinkingBudget: opts.thinking } } : {}),
          },
        }),
      });
      if (!res.ok) {
        skipped.push(`${model}: ${res.status}`);
        if (res.status === 401 || res.status === 403) break; // a key problem: every model will say the same
        continue; // 400/404 (no such model), 429 (no quota), 5xx (busy): try the next one, then again
      }
      const data = (await res.json()) as { candidates?: { content?: { parts?: { text?: string; thought?: boolean }[] }; finishReason?: string }[] };
      const c = data.candidates?.[0];
      const text = (c?.content?.parts ?? []).filter((p) => !p.thought).map((p) => p.text ?? "").join("");
      if (!text) {
        skipped.push(`${model}: empty (${c?.finishReason ?? "no candidate"})`);
        continue;
      }
      if (opts.accept && !opts.accept(text)) {
        skipped.push(`${model}: incomplete (${c?.finishReason ?? "?"}, ${text.split(/\s+/).length} words)`);
        continue;
      }
      return { text, model, skipped };
    } catch (e) {
      skipped.push(`${model}: ${(e as Error).name === "AbortError" ? "timed out" : "unreachable"}`);
    } finally {
      clearTimeout(timer);
    }
  }
  throw Object.assign(new Error(skipped.at(-1) ?? "No model answered"), { skipped });
}
