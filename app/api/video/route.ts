import { limited } from "@/lib/gemini";

// GET /api/video?q=<search words>&s=<seed>[&json=1]   or   /api/video?status=1
// A looping hero video for a generated site: real stock footage from Pexels, found from the
// site's search words (engine/media.ts). Needs a free PEXELS_API_KEY on the server; without one
// the builder simply does not offer video. The answer is a redirect to the clip on Pexels' own
// CDN (videos are too large to pass through here), cached per address for a week.

export const runtime = "nodejs";

interface PexelsFile {
  link: string;
  width?: number;
  height?: number;
  file_type?: string;
  quality?: string;
}
interface PexelsVideo {
  id: number;
  url: string;
  duration: number;
  width: number;
  height: number;
  image?: string;
  user?: { name?: string; url?: string };
  video_files: PexelsFile[];
}

const searches = new Map<string, { at: number; hits: PexelsVideo[] }>();

async function find(words: string, key: string): Promise<PexelsVideo[]> {
  const kept = searches.get(words);
  if (kept && kept.at > Date.now() - 3_600_000) return kept.hits;
  const qs = new URLSearchParams({ query: words, orientation: "landscape", size: "medium", per_page: "15" });
  const res = await fetch("https://api.pexels.com/videos/search?" + qs, { headers: { authorization: key }, signal: AbortSignal.timeout(12_000) });
  if (!res.ok) return [];
  const hits = (((await res.json()) as { videos?: PexelsVideo[] }).videos ?? []).filter((v) => v.duration >= 5 && v.duration <= 40 && v.width >= 1280);
  if (searches.size > 200) searches.clear();
  searches.set(words, { at: Date.now(), hits });
  return hits;
}

/** The best file for a background: an mp4 near 1920 wide, never a 4K one. */
function bestFile(v: PexelsVideo): PexelsFile | undefined {
  const mp4 = v.video_files.filter((f) => (f.file_type ?? "").includes("mp4") && (f.width ?? 0) >= 960 && (f.width ?? 0) <= 2048);
  return mp4.sort((a, b) => Math.abs((a.width ?? 0) - 1920) - Math.abs((b.width ?? 0) - 1920))[0];
}

export async function GET(req: Request) {
  const u = new URL(req.url);
  const key = process.env.PEXELS_API_KEY?.trim() ?? "";
  if (u.searchParams.get("status")) return Response.json({ on: !!key }, { headers: { "cache-control": "public, max-age=60, s-maxage=300" } });
  if (!key) return Response.json({ error: "Video is not switched on" }, { status: 404, headers: { "cache-control": "no-store" } });

  const words = (u.searchParams.get("q") ?? "").replace(/[^\p{L}\p{N} ]/gu, " ").replace(/\s+/g, " ").trim().slice(0, 60);
  if (words.length < 3) return Response.json({ error: "Search words are needed" }, { status: 400 });
  const ip = (req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim() || "local";
  if (limited("vid:" + ip)) return Response.json({ error: "Too many at once" }, { status: 429, headers: { "retry-after": "30", "cache-control": "no-store" } });
  const seed = Math.abs(Number(u.searchParams.get("s")) || 0);

  let hits = await find(words, key).catch(() => []);
  if (!hits.length) hits = await find(words.split(" ").slice(0, 2).join(" "), key).catch(() => []);
  const v = hits.length ? hits[seed % hits.length] : undefined;
  const file = v && bestFile(v);
  if (!v || !file) return Response.json({ error: "No video found" }, { status: 404, headers: { "cache-control": "public, max-age=600, s-maxage=3600" } });

  const credit = `Video: ${v.user?.name?.trim() || "Pexels"} on Pexels`;
  const cache = "public, max-age=86400, s-maxage=604800, stale-while-revalidate=604800";
  if (u.searchParams.get("json")) return Response.json({ src: file.link, poster: v.image, credit, creditUrl: v.url }, { headers: { "cache-control": cache } });
  return new Response(null, {
    status: 302,
    headers: { location: file.link, "cache-control": cache, "x-credit": credit.replace(/[^\x20-\x7e]/g, ""), "x-credit-url": v.url },
  });
}
