import { geminiKey, limited } from "@/lib/gemini";

// GET /api/image?p=<prompt>&r=16:9&w=1600&h=900&s=<seed>
// A photograph for a generated site. Gemini's image model makes it on the server (the key never
// leaves it); when Gemini is not available the picture comes from Pollinations instead. The
// answer is cached by the CDN for a year under its own address, so each picture is made once.

export const runtime = "nodejs";
export const maxDuration = 60;

const MODELS = [process.env.GEMINI_IMAGE_MODEL, "gemini-2.5-flash-image", "gemini-3.1-flash-image-preview", "gemini-2.0-flash-preview-image-generation"].filter(Boolean) as string[];
const ENDPOINT = "https://generativelanguage.googleapis.com/v1beta/models/";
const RATIOS = new Set(["16:9", "1:1", "4:5", "3:4", "9:16", "4:3"]);

const CACHE = "public, max-age=86400, s-maxage=31536000, stale-while-revalidate=31536000, immutable";

async function gemini(prompt: string, ratio: string, key: string): Promise<{ bytes: ArrayBuffer; type: string; model: string } | { error: string }> {
  const errors: string[] = [];
  for (const model of MODELS) {
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), 45_000);
    try {
      const res = await fetch(ENDPOINT + encodeURIComponent(model) + ":generateContent", {
        method: "POST",
        signal: ctl.signal,
        headers: { "content-type": "application/json", "x-goog-api-key": key },
        body: JSON.stringify({
          contents: [{ role: "user", parts: [{ text: prompt }] }],
          generationConfig: { responseModalities: ["IMAGE"], imageConfig: { aspectRatio: ratio } },
        }),
      });
      if (!res.ok) {
        // Keep the reason Google gives (quota, unknown model, no free tier), so a failure says why.
        const why = await res.text().then((t) => /"message":\s*"([^"]{0,90})/.exec(t)?.[1] ?? "").catch(() => "");
        errors.push(`${model}: ${res.status} ${why}`.trim());
        if (res.status === 401 || res.status === 403) break;
        continue;
      }
      const data = (await res.json()) as { candidates?: { content?: { parts?: { inlineData?: { mimeType?: string; data?: string } }[] } }[] };
      const part = data.candidates?.[0]?.content?.parts?.find((p) => p.inlineData?.data);
      if (part?.inlineData?.data) {
        const buf = Buffer.from(part.inlineData.data, "base64");
        return { bytes: buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength) as ArrayBuffer, type: part.inlineData.mimeType ?? "image/png", model };
      }
      errors.push(`${model}: no picture in the answer`);
    } catch (e) {
      errors.push(`${model}: ${(e as Error).name === "AbortError" ? "timed out" : "unreachable"}`);
    } finally {
      clearTimeout(timer);
    }
  }
  // Imagen answers on its own endpoint; tried last.
  for (const model of [process.env.GEMINI_IMAGEN_MODEL, "imagen-4.0-fast-generate-001"].filter(Boolean) as string[]) {
    try {
      const res = await fetch(ENDPOINT + encodeURIComponent(model) + ":predict", {
        method: "POST",
        signal: AbortSignal.timeout(45_000),
        headers: { "content-type": "application/json", "x-goog-api-key": key },
        body: JSON.stringify({ instances: [{ prompt }], parameters: { sampleCount: 1, aspectRatio: ratio } }),
      });
      if (!res.ok) {
        const why = await res.text().then((t) => /"message":\s*"([^"]{0,90})/.exec(t)?.[1] ?? "").catch(() => "");
        errors.push(`${model}: ${res.status} ${why}`.trim());
        continue;
      }
      const data = (await res.json()) as { predictions?: { bytesBase64Encoded?: string; mimeType?: string }[] };
      const b64 = data.predictions?.[0]?.bytesBase64Encoded;
      if (b64) {
        const buf = Buffer.from(b64, "base64");
        return { bytes: buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength) as ArrayBuffer, type: data.predictions?.[0]?.mimeType ?? "image/png", model };
      }
      errors.push(`${model}: no picture in the answer`);
    } catch (e) {
      errors.push(`${model}: ${(e as Error).name === "TimeoutError" ? "timed out" : "unreachable"}`);
    }
  }
  return { error: errors.join(" | ") || "no model answered" };
}

async function pollinations(prompt: string, w: number, h: number, seed: number): Promise<{ bytes: ArrayBuffer; type: string } | null> {
  try {
    const url = `https://image.pollinations.ai/prompt/${encodeURIComponent(prompt.slice(0, 900))}?width=${w}&height=${h}&seed=${seed}&nologo=true`;
    const res = await fetch(url, { signal: AbortSignal.timeout(50_000) });
    if (!res.ok) return null;
    return { bytes: await res.arrayBuffer(), type: res.headers.get("content-type") ?? "image/jpeg" };
  } catch {
    return null;
  }
}

export async function GET(req: Request) {
  const u = new URL(req.url);
  const prompt = (u.searchParams.get("p") ?? "").trim().slice(0, 1600);
  // Only the builder's own photo prompts (engine/media.ts) are served, so the key cannot be used
  // as a general image generator, and each visitor gets a small number a minute.
  if (prompt.length < 8 || !prompt.endsWith("No text, no letters, no logos, no watermark.")) return new Response("A prompt is needed", { status: 400 });
  const ip = (req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim() || "local";
  if (limited("img:" + ip)) return new Response("Too many pictures at once", { status: 429, headers: { "retry-after": "30", "cache-control": "no-store" } });
  const ratio = RATIOS.has(u.searchParams.get("r") ?? "") ? u.searchParams.get("r")! : "16:9";
  const w = Math.min(2048, Math.max(256, Number(u.searchParams.get("w")) || 1600));
  const h = Math.min(2048, Math.max(256, Number(u.searchParams.get("h")) || 900));
  const seed = Math.abs(Number(u.searchParams.get("s")) || 0) % 100000;

  const key = geminiKey();
  let note = "no-key";
  if (key) {
    const g = await gemini(seed ? `${prompt} (Variation ${seed}.)` : prompt, ratio, key);
    if ("bytes" in g) return new Response(g.bytes, { headers: { "content-type": g.type, "cache-control": CACHE, "x-image-source": "gemini:" + g.model } });
    note = g.error;
  }
  const p = await pollinations(prompt, w, h, seed);
  if (p) return new Response(p.bytes, { headers: { "content-type": p.type, "cache-control": "public, max-age=3600, s-maxage=86400", "x-image-source": "pollinations", "x-gemini-note": note.replace(/[^\x20-\x7e]/g, "").slice(0, 600) } });
  return new Response("No picture right now", { status: 503, headers: { "cache-control": "no-store", "x-gemini-note": note.replace(/[^\x20-\x7e]/g, "").slice(0, 600) } });
}
