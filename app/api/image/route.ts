import { geminiKey, limited } from "@/lib/gemini";

// GET /api/image?p=<prompt>&r=16:9&w=1600&h=900&s=<seed>
// A photograph for a generated site: a real, freely licensed photograph found on Openverse from
// the search words in `q`, with its credit in the x-credit headers. Gemini's image model can make
// pictures instead when GEMINI_IMAGES=on (its free tier has no image quota, so it is off).
// Pollinations is the last resort. Answers are cached by the CDN under their own address, so
// each picture is fetched once.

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
        headers: {
          "content-type": "application/json",
          "x-goog-api-key": key,
        },
        body: JSON.stringify({
          contents: [{ role: "user", parts: [{ text: prompt }] }],
          generationConfig: {
            responseModalities: ["IMAGE"],
            imageConfig: { aspectRatio: ratio },
          },
        }),
      });
      if (!res.ok) {
        // Keep the reason Google gives (quota, unknown model, no free tier), so a failure says why.
        const why = await res
          .text()
          .then((t) => /"message":\s*"([^"]{0,90})/.exec(t)?.[1] ?? "")
          .catch(() => "");
        errors.push(`${model}: ${res.status} ${why}`.trim());
        if (res.status === 401 || res.status === 403) break;
        continue;
      }
      const data = (await res.json()) as {
        candidates?: {
          content?: {
            parts?: { inlineData?: { mimeType?: string; data?: string } }[];
          };
        }[];
      };
      const part = data.candidates?.[0]?.content?.parts?.find((p) => p.inlineData?.data);
      if (part?.inlineData?.data) {
        const buf = Buffer.from(part.inlineData.data, "base64");
        return {
          bytes: buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength) as ArrayBuffer,
          type: part.inlineData.mimeType ?? "image/png",
          model,
        };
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
        headers: {
          "content-type": "application/json",
          "x-goog-api-key": key,
        },
        body: JSON.stringify({
          instances: [{ prompt }],
          parameters: { sampleCount: 1, aspectRatio: ratio },
        }),
      });
      if (!res.ok) {
        const why = await res
          .text()
          .then((t) => /"message":\s*"([^"]{0,90})/.exec(t)?.[1] ?? "")
          .catch(() => "");
        errors.push(`${model}: ${res.status} ${why}`.trim());
        continue;
      }
      const data = (await res.json()) as {
        predictions?: { bytesBase64Encoded?: string; mimeType?: string }[];
      };
      const b64 = data.predictions?.[0]?.bytesBase64Encoded;
      if (b64) {
        const buf = Buffer.from(b64, "base64");
        return {
          bytes: buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength) as ArrayBuffer,
          type: data.predictions?.[0]?.mimeType ?? "image/png",
          model,
        };
      }
      errors.push(`${model}: no picture in the answer`);
    } catch (e) {
      errors.push(`${model}: ${(e as Error).name === "TimeoutError" ? "timed out" : "unreachable"}`);
    }
  }
  return { error: errors.join(" | ") || "no model answered" };
}

// After Google says the key has no image quota, skip it for a while instead of asking per picture.
let geminiResting = 0;

const SLOT_OFFSET: Record<string, number> = {
  "16:9": 0,
  "1:1": 2,
  "4:5": 4,
  "3:4": 4,
  "9:16": 6,
  "4:3": 1,
};

interface Found {
  bytes: ArrayBuffer;
  type: string;
  credit: string;
  creditUrl: string;
}

// Search answers are kept for an hour per warm server, so the six photos of one site cost a few
// searches, not six (Openverse's anonymous allowance is small).
type Hit = {
  url: string;
  width?: number;
  creator?: string;
  license: string;
  foreign_landing_url?: string;
};
const searches = new Map<string, { at: number; hits: Hit[] }>();

/** A real photograph from Openverse (Flickr, Wikimedia and other open collections). */
async function openverse(words: string, ratio: string, seed: number, pick: number): Promise<Found | null> {
  const aspect = ratio === "16:9" || ratio === "4:3" ? "wide" : ratio === "1:1" ? "square" : "tall";
  const tries = [words, words.split(" ").slice(0, 2).join(" ")].filter((w, i, a) => w && a.indexOf(w) === i);
  for (const q of tries) {
    for (const a of [aspect, ""]) {
      try {
        const id = q + "|" + a;
        const kept = searches.get(id);
        let hits = kept && kept.at > Date.now() - 3_600_000 ? kept.hits : null;
        if (!hits) {
          const qs = new URLSearchParams({
            q,
            license: "cc0,pdm,by,by-sa",
            category: "photograph",
            mature: "false",
            page_size: "20",
            ...(a ? { aspect_ratio: a } : {}),
          });
          const res = await fetch("https://api.openverse.org/v1/images/?" + qs, {
            signal: AbortSignal.timeout(12_000),
            headers: {
              "user-agent": "site-builder (open-source website maker)",
            },
          });
          if (!res.ok) continue;
          hits = ((await res.json()) as { results?: Hit[] }).results ?? [];
          if (searches.size > 200) searches.clear();
          searches.set(id, { at: Date.now(), hits });
        }
        const good = hits.filter((r) => (r.width ?? 0) >= 900 && !/\.(gif|svg|tiff?)($|\?)/i.test(r.url));
        for (let i = 0; i < Math.min(4, good.length); i++) {
          const r = good[(seed * 3 + pick + i) % good.length];
          try {
            const img = await fetch(r.url, {
              signal: AbortSignal.timeout(15_000),
              headers: {
                "user-agent": "site-builder (open-source website maker)",
              },
            });
            const type = img.headers.get("content-type") ?? "";
            if (!img.ok || !type.startsWith("image/")) continue;
            const bytes = await img.arrayBuffer();
            if (bytes.byteLength < 20_000 || bytes.byteLength > 12_000_000) continue;
            const lic = r.license === "cc0" ? "CC0" : r.license === "pdm" ? "Public domain" : "CC " + r.license.toUpperCase();
            return {
              bytes,
              type,
              credit: `Photo: ${r.creator?.trim() || "unknown"} (${lic})`,
              creditUrl: r.foreign_landing_url ?? r.url,
            };
          } catch {
            /* next */
          }
        }
      } catch {
        /* next */
      }
    }
  }
  return null;
}

async function pollinations(prompt: string, w: number, h: number, seed: number): Promise<{ bytes: ArrayBuffer; type: string } | null> {
  try {
    const url = `https://image.pollinations.ai/prompt/${encodeURIComponent(prompt.slice(0, 900))}?width=${w}&height=${h}&seed=${seed}&nologo=true`;
    const res = await fetch(url, { signal: AbortSignal.timeout(50_000) });
    if (!res.ok) return null;
    return {
      bytes: await res.arrayBuffer(),
      type: res.headers.get("content-type") ?? "image/jpeg",
    };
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
  if (limited("img:" + ip))
    return new Response("Too many pictures at once", {
      status: 429,
      headers: { "retry-after": "30", "cache-control": "no-store" },
    });
  const ratio = RATIOS.has(u.searchParams.get("r") ?? "") ? u.searchParams.get("r")! : "16:9";
  const w = Math.min(2048, Math.max(256, Number(u.searchParams.get("w")) || 1600));
  const h = Math.min(2048, Math.max(256, Number(u.searchParams.get("h")) || 900));
  const seed = Math.abs(Number(u.searchParams.get("s")) || 0) % 100000;

  // Photos are found, not made, unless GEMINI_IMAGES=on (Gemini images need a paid key).
  const key = process.env.GEMINI_IMAGES === "on" ? geminiKey() : "";
  let note = key ? "" : "gemini images off";
  if (key && Date.now() < geminiResting) note = "resting after a quota answer";
  else if (key) {
    const g = await gemini(seed ? `${prompt} (Variation ${seed}.)` : prompt, ratio, key);
    if ("bytes" in g)
      return new Response(g.bytes, {
        headers: {
          "content-type": g.type,
          "cache-control": CACHE,
          "x-image-source": "gemini:" + g.model,
        },
      });
    note = g.error;
    if (/ 429 /.test(note) && !/: (200|5\d\d) /.test(note)) geminiResting = Date.now() + 15 * 60_000;
  }
  const words = (u.searchParams.get("q") ?? "")
    .replace(/[^\p{L}\p{N} ]/gu, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 60);
  if (words.length >= 3) {
    const o = await openverse(words, ratio, seed, (SLOT_OFFSET[ratio] ?? 0) + Number(u.searchParams.get("k") ?? 0));
    if (o)
      return new Response(o.bytes, {
        headers: {
          "content-type": o.type,
          // A month, not a year, so Gemini can take over these addresses if billing is turned on.
          "cache-control": "public, max-age=86400, s-maxage=2592000, stale-while-revalidate=2592000",
          "x-image-source": "openverse",
          "x-credit": o.credit.replace(/[^\x20-\x7e]/g, "").slice(0, 160),
          "x-credit-url": o.creditUrl.replace(/[^\x20-\x7e]/g, "").slice(0, 400),
          "access-control-expose-headers": "x-credit, x-credit-url, x-image-source",
        },
      });
  }
  const p = await pollinations(prompt, w, h, seed);
  if (p)
    return new Response(p.bytes, {
      headers: {
        "content-type": p.type,
        "cache-control": "public, max-age=3600, s-maxage=86400",
        "x-image-source": "pollinations",
        "x-gemini-note": note.replace(/[^\x20-\x7e]/g, "").slice(0, 600),
      },
    });
  return new Response("No picture right now", {
    status: 503,
    headers: {
      "cache-control": "no-store",
      "x-gemini-note": note.replace(/[^\x20-\x7e]/g, "").slice(0, 600),
    },
  });
}
