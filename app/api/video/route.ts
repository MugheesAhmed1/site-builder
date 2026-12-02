import { limited } from "@/lib/gemini";

// GET /api/video?q=<search words>&s=<seed>[&json=1]   or   /api/video?status=1   or   /api/video?file=<clip>
// A looping hero video for a generated site: real stock footage found from the site's search
// words (engine/media.ts), from Pexels (PEXELS_API_KEY) or Pixabay (PIXABAY_API_KEY), both free
// keys kept on the server. Without either, the builder simply does not offer video.
// Pexels clips play from Pexels' CDN. Pixabay asks that its files are not hotlinked, so its clips
// are served from here (?file=), in a rendition small enough for one response, and cached by our
// CDN for a year so each clip is fetched from Pixabay once.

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

interface PixabayRendition {
  url: string;
  width: number;
  height: number;
  size: number;
  thumbnail?: string;
}
interface PixabayHit {
  id: number;
  pageURL: string;
  duration: number;
  user?: string;
  videos: Record<string, PixabayRendition>;
}

/** Largest Pixabay rendition that fits in one response (Vercel caps a response near 4.5 MB). */
function pixabayFile(h: PixabayHit): PixabayRendition | undefined {
  return ["large", "medium", "small", "tiny"]
    .map((k) => h.videos?.[k])
    .filter((r): r is PixabayRendition => !!r?.url && r.size > 0 && r.size < 4_300_000 && r.width >= 640)
    .sort((a, b) => b.width - a.width)[0];
}

async function pixabay(words: string, key: string): Promise<PixabayHit[]> {
  const id = "px:" + words;
  const kept = searches.get(id) as unknown as { at: number; hits: PixabayHit[] } | undefined;
  if (kept && kept.at > Date.now() - 3_600_000) return kept.hits;
  const qs = new URLSearchParams({ key, q: words, video_type: "film", safesearch: "true", per_page: "20" });
  const res = await fetch("https://pixabay.com/api/videos/?" + qs, { signal: AbortSignal.timeout(12_000) });
  if (!res.ok) return [];
  // Sharpest first: clips with a 1280-wide rendition that fits one response, then 960, then the
  // rest; short clips (they loop and scrub better) before long ones.
  const score = (h: PixabayHit) => (pixabayFile(h)?.width ?? 0) - (h.duration > 25 ? 400 : 0);
  const hits = (((await res.json()) as { hits?: PixabayHit[] }).hits ?? [])
    .filter((h) => h.duration >= 4 && h.duration <= 60 && pixabayFile(h))
    .sort((a, b) => score(b) - score(a));
  if (searches.size > 200) searches.clear();
  searches.set(id, { at: Date.now(), hits } as unknown as { at: number; hits: PexelsVideo[] });
  return hits;
}

const YEAR = "public, max-age=86400, s-maxage=31536000, stale-while-revalidate=31536000, immutable";

export async function GET(req: Request) {
  const u = new URL(req.url);
  const key = process.env.PEXELS_API_KEY?.trim() ?? "";
  const pkey = process.env.PIXABAY_API_KEY?.trim() ?? "";
  if (u.searchParams.get("status")) return Response.json({ on: !!(key || pkey) }, { headers: { "cache-control": "public, max-age=60, s-maxage=300" } });

  // A Pixabay clip, passed through once and then served by the CDN. Only Pixabay's own CDN.
  const file = u.searchParams.get("file");
  if (file) {
    if (!/^https:\/\/cdn\.pixabay\.com\/video\/[\w./-]+\.mp4(\?[\w=&.-]*)?$/.test(file)) return new Response("Not a clip", { status: 400 });
    const res = await fetch(file, { signal: AbortSignal.timeout(25_000) }).catch(() => null);
    if (!res?.ok) return new Response("Clip not available", { status: 502, headers: { "cache-control": "no-store" } });
    return new Response(await res.arrayBuffer(), { headers: { "content-type": "video/mp4", "cache-control": YEAR, "accept-ranges": "none", "access-control-allow-origin": "*" } });
  }
  if (!key && !pkey) return Response.json({ error: "Video is not switched on" }, { status: 404, headers: { "cache-control": "no-store" } });

  const words = (u.searchParams.get("q") ?? "").replace(/[^\p{L}\p{N} ]/gu, " ").replace(/\s+/g, " ").trim().slice(0, 60);
  if (words.length < 3) return Response.json({ error: "Search words are needed" }, { status: 400 });
  const ip = (req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim() || "local";
  if (limited("vid:" + ip)) return Response.json({ error: "Too many at once" }, { status: 429, headers: { "retry-after": "30", "cache-control": "no-store" } });
  const seed = Math.abs(Number(u.searchParams.get("s")) || 0);

  const short = words.split(" ").slice(0, 2).join(" ");
  let hits: PexelsVideo[] = [];
  if (key) {
    hits = await find(words, key).catch(() => []);
    if (!hits.length) hits = await find(short, key).catch(() => []);
  }
  const v = hits.length ? hits[seed % hits.length] : undefined;
  const clip = v && bestFile(v);
  if (!v || !clip) {
    // Pixabay, served through ?file= (see the top of this file).
    let ph: PixabayHit[] = [];
    if (pkey) {
      ph = await pixabay(words, pkey).catch(() => []);
      if (!ph.length) ph = await pixabay(short, pkey).catch(() => []);
    }
    const h = ph.length ? ph[seed % ph.length] : undefined;
    const r = h && pixabayFile(h);
    if (!h || !r) return Response.json({ error: "No video found" }, { status: 404, headers: { "cache-control": "public, max-age=600, s-maxage=3600" } });
    const src = "/api/video?file=" + encodeURIComponent(r.url);
    const poster = undefined; // its thumbnails live on Pixabay too, so the backdrop shows while the clip loads
    const credit = `Video: ${h.user?.trim() || "Pixabay"} on Pixabay`;
    if (u.searchParams.get("json")) return Response.json({ src, poster, credit, creditUrl: h.pageURL }, { headers: { "cache-control": "public, max-age=86400, s-maxage=604800" } });
    return new Response(null, { status: 302, headers: { location: src, "cache-control": "public, max-age=86400, s-maxage=604800" } });
  }
  const credit = `Video: ${v.user?.name?.trim() || "Pexels"} on Pexels`;
  const cache = "public, max-age=86400, s-maxage=604800, stale-while-revalidate=604800";
  if (u.searchParams.get("json")) return Response.json({ src: clip.link, poster: v.image, credit, creditUrl: v.url }, { headers: { "cache-control": cache } });
  return new Response(null, {
    status: 302,
    headers: { location: clip.link, "cache-control": cache, "x-credit": credit.replace(/[^\x20-\x7e]/g, ""), "x-credit-url": v.url },
  });
}
