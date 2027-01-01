import JSZip from "jszip";
import { readFile } from "@/lib/local-media";
import { renderSite } from "./render";
import { robotsTxt, sitemapXml } from "./seo-head";
import type { Media, SiteSpec } from "./types";

// The download: one index.html, the motion runtime and the person's own files (photos, videos, 3D
// scenes), ready for any static host (Netlify Drop, GitHub Pages, Vercel, cPanel). A file this
// browser no longer has falls back to the light backdrop, so the zip never points at a missing file.

const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "site";

const EXT: Record<string, string> = { "video/webm": "webm", "video/quicktime": "mov", "image/png": "png", "image/webp": "webp", "image/gif": "gif" };

/** A file on this site itself ("/films/coffee/move-1.mp4", our film library): it goes in the zip,
 * because the downloaded site lives somewhere else. */
const ours = (src: string) => src.startsWith("/") && !src.startsWith("//");

async function got(src: string): Promise<Blob> {
  const res = await fetch(src);
  if (!res.ok) throw new Error(`${src}: ${res.status}`);
  return res.blob();
}

/** Every filled slot of the site: its file name and how to put a changed value back. */
type Real = Exclude<Media, { kind: "shader" }>;

function slotsOf(media: SiteSpec["media"]): { name: string; m: Real; set: (m: Media | undefined) => void }[] {
  const out: { name: string; m: Media | undefined; set: (m: Media | undefined) => void }[] = [
    { name: "scene-1", m: media.hero, set: (m) => (media.hero = m ?? { kind: "shader", preset: "silk" }) },
    { name: "feature", m: media.feature, set: (m) => (media.feature = m) },
    { name: "scroll-clip", m: media.film, set: (m) => (media.film = m) },
    ...media.gallery.map((m, i) => ({ name: `photo-${i + 1}`, m, set: (x: Media | undefined) => (media.gallery[i] = x ?? { kind: "shader", preset: "silk" }) })),
    ...(media.scenes ?? []).map((m, i) => ({ name: `scene-${i + 1}`, m: i ? (m ?? undefined) : undefined, set: (x: Media | undefined) => (media.scenes![i] = x ?? null) })),
  ];
  return out.filter((x): x is { name: string; m: Real; set: (m: Media | undefined) => void } => !!x.m && x.m.kind !== "shader");
}

export async function buildZip(spec: SiteSpec): Promise<{ blob: Blob; name: string }> {
  const zip = new JSZip();
  const media: SiteSpec["media"] = { ...spec.media, gallery: [...spec.media.gallery], scenes: spec.media.scenes ? [...spec.media.scenes] : undefined };
  const files = new Map<string, string>();
  await Promise.all(
    slotsOf(media).map(async ({ name, m, set }) => {
      if (files.has(m.src)) return;
      try {
        const data = m.src.startsWith("local:") ? await readFile(m.src) : m.src.startsWith("data:") || ours(m.src) ? await got(m.src) : null;
        if (data === null) return; // an address on the web stays as it is
        if (data === undefined) throw new Error("gone");
        if (m.kind === "scene") {
          const path = `scenes/${name}.html`;
          zip.file(path, typeof data === "string" ? data : await data.text());
          files.set(m.src, "./" + path);
          return;
        }
        const blob = typeof data === "string" ? new Blob([data]) : data;
        const ext = EXT[blob.type] ?? (m.kind === "video" ? "mp4" : "jpg");
        const path = `${m.kind === "video" ? "videos" : "images"}/${name}.${ext}`;
        zip.file(path, blob);
        files.set(m.src, "./" + path);
      } catch {
        set(undefined);
      }
    }),
  );
  // A film from our library starts on its still until the clip plays: the still goes in too.
  await Promise.all(
    slotsOf(media).map(async ({ name, m }) => {
      const poster = m.kind === "video" ? m.poster : undefined;
      if (!poster || !ours(poster) || files.has(poster)) return;
      try {
        const blob = await got(poster);
        const path = `images/${name}-poster.${EXT[blob.type] ?? "jpg"}`;
        zip.file(path, blob);
        files.set(poster, "./" + path);
      } catch {
        // the clip still plays without it
      }
    }),
  );
  // A library film's upright phone version (runtime/upright.ts): its clips, stills and posters.
  await Promise.all(
    slotsOf(media).map(async ({ name, m, set }) => {
      const tall = m.kind === "video" || m.kind === "image" ? m.tall : undefined;
      if (!tall) return;
      try {
        for (const [src, suffix] of [[tall.src, "tall"], [tall.poster, "tall-poster"]] as const) {
          if (!src || files.has(src)) continue;
          if (!ours(src)) throw new Error("not ours");
          const blob = await got(src);
          const path = `${m.kind === "video" && suffix === "tall" ? "videos" : "images"}/${name}-${suffix}.${EXT[blob.type] ?? (m.kind === "video" && suffix === "tall" ? "mp4" : "jpg")}`;
          zip.file(path, blob);
          files.set(src, "./" + path);
        }
      } catch {
        // Without it the page plays the landscape film everywhere.
        const { tall: _, ...wide } = m as Extract<Media, { kind: "video" | "image" }>;
        set(wide);
      }
    }),
  );
  // The person's own 3D model, beside the page.
  let model = spec.model;
  if (model?.src) {
    try {
      const data = model.src.startsWith("local:") ? await readFile(model.src) : model.src.startsWith("data:") ? await (await fetch(model.src)).blob() : null;
      if (data === undefined) throw new Error("gone");
      if (data !== null) {
        zip.file("models/model.glb", data);
        files.set(model.src, "./models/model.glb");
      }
    } catch {
      model = undefined;
    }
  }
  const runtime = await (await fetch("/engine/runtime.js")).text();
  zip.file("runtime.js", runtime);
  const out: SiteSpec = { ...spec, media, model };
  const html = renderSite(out, { runtime: "./runtime.js", mapSrc: (s) => files.get(s) ?? s });
  // The 3D runtime, for a 3D opening or a 3D explorer section.
  if (/data-studio=|data-explore=/.test(html)) zip.file("studio.js", await (await fetch("/engine/studio.js")).text());
  // The scroll film's frame maker, for an opening that plays clips.
  if (/<video[\s>]/.test(html)) zip.file("clips.js", await (await fetch("/engine/clips.js")).text());
  zip.file("index.html", html);
  // For search engines: everything may be crawled; the sitemap once the site's address is set (SEO panel).
  zip.file("robots.txt", robotsTxt(spec));
  const sitemap = sitemapXml(spec);
  if (sitemap) zip.file("sitemap.xml", sitemap);
  zip.file(
    "README.txt",
    `${spec.brand.name}\n\nThis folder is your whole website. To put it online for free, drag the folder onto https://app.netlify.com/drop, or upload it to any web host.\nTo change a word, open index.html in a text editor. The motion lives in runtime.js (clips.js plays the opening's film) and the 3D in studio.js; your videos, photos, 3D scenes and 3D model are in their own folders.\n`,
  );
  zip.file("site.json", JSON.stringify(out, (k, v) => ((k === "src" || k === "poster") && typeof v === "string" ? (files.get(v) ?? v) : v), 2));
  return { blob: await zip.generateAsync({ type: "blob", compression: "DEFLATE" }), name: slug(spec.brand.name) + ".zip" };
}
