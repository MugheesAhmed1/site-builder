import { limited } from "@/lib/limit";

// GET /api/image?p=<prompt>&r=16:9&w=1600&h=900&s=<seed>
// A photograph for a generated site: a real photograph found from the search words in `q`, on
// Pixabay when PIXABAY_API_KEY is set (on-topic and professional), else a freely licensed one on
// Openverse (CC0, public domain or CC BY), with its credit in the x-credit headers.
// Pollinations is the last resort. Answers are cached by the CDN under their own address, so
// each picture is fetched once.

export const runtime = "nodejs";
export const maxDuration = 60;


const CACHE = "public, max-age=86400, s-maxage=31536000, stale-while-revalidate=31536000, immutable";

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

interface PixabayPhoto {
  id: number;
  pageURL: string;
  largeImageURL: string;
  imageWidth: number;
  user?: string;
}
const pixSearches = new Map<string, { at: number; hits: PixabayPhoto[] }>();

/** A real photograph from Pixabay (PIXABAY_API_KEY, free; the same key as the clips): on-topic,
 * professional and free to use on a website. Each slot takes its own place in the answer. */
async function pixabayPhoto(words: string, seed: number, pick: number, key: string): Promise<Found | null> {
  const tries = [words, words.split(" ").slice(0, 2).join(" ")].filter((w, i, a) => w && a.indexOf(w) === i);
  for (const q of tries) {
    try {
      const kept = pixSearches.get(q);
      let hits = kept && kept.at > Date.now() - 3_600_000 ? kept.hits : null;
      if (!hits) {
        const qs = new URLSearchParams({ key, q, image_type: "photo", orientation: "horizontal", safesearch: "true", per_page: "30", min_width: "1200", order: "popular" });
        const res = await fetch("https://pixabay.com/api/?" + qs, { signal: AbortSignal.timeout(10_000) });
        if (!res.ok) continue;
        hits = ((await res.json()) as { hits?: PixabayPhoto[] }).hits ?? [];
        if (pixSearches.size > 200) pixSearches.clear();
        pixSearches.set(q, { at: Date.now(), hits });
      }
      if (!hits.length) continue;
      for (let i = 0; i < Math.min(3, hits.length); i++) {
        const r = hits[(seed * 6 + pick + i * 6) % hits.length];
        try {
          const img = await fetch(r.largeImageURL, { signal: AbortSignal.timeout(12_000) });
          const type = img.headers.get("content-type") ?? "";
          if (!img.ok || !type.startsWith("image/")) continue;
          return { bytes: await img.arrayBuffer(), type, credit: `Photo: ${r.user?.trim() || "Pixabay"} on Pixabay`, creditUrl: r.pageURL };
        } catch {
          /* next */
        }
      }
    } catch {
      /* next */
    }
  }
  return null;
}

/** A real photograph from Openverse (Flickr, Wikimedia and other open collections). */
async function openverse(words: string, seed: number, pick: number): Promise<Found | null> {
  // One search per site (no shape filter), and each slot takes its own place in the answer, so no
  // photograph appears twice on a page. The frames crop to shape.
  const tries = [words, words.split(" ").slice(0, 2).join(" ")].filter((w, i, a) => w && a.indexOf(w) === i);
  for (const q of tries) {
    for (const a of [""]) {
      try {
        const id = q + "|" + a;
        const kept = searches.get(id);
        let hits = kept && kept.at > Date.now() - 3_600_000 ? kept.hits : null;
        if (!hits) {
          const qs = new URLSearchParams({
            q,
            // CC0, public domain and CC BY only: no share-alike (the owner's site could not stay theirs).
            license: "cc0,pdm,by",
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
          const r = good[(seed * 6 + pick + i * 6) % good.length];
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
  const w = Math.min(2048, Math.max(256, Number(u.searchParams.get("w")) || 1600));
  const h = Math.min(2048, Math.max(256, Number(u.searchParams.get("h")) || 900));
  const seed = Math.abs(Number(u.searchParams.get("s")) || 0) % 100000;

  const words = (u.searchParams.get("q") ?? "")
    .replace(/[^\p{L}\p{N} ]/gu, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 60);
  const pkey = process.env.PIXABAY_API_KEY?.trim() ?? "";
  if (words.length >= 3) {
    const pick = Number(u.searchParams.get("k") ?? 0);
    const o = (pkey ? await pixabayPhoto(words, seed, pick, pkey) : null) ?? (await openverse(words, seed, pick));
    if (o)
      return new Response(o.bytes, {
        headers: {
          "content-type": o.type,
          "cache-control": "public, max-age=86400, s-maxage=2592000, stale-while-revalidate=2592000",
          "x-image-source": o.credit.endsWith("on Pixabay") ? "pixabay" : "openverse",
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
      },
    });
  return new Response("No picture right now", {
    status: 503,
    headers: {
      "cache-control": "no-store",
    },
  });
}
