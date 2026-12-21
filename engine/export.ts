import JSZip from "jszip";
import { renderSite } from "./render";
import type { Media, SiteSpec } from "./types";

// The download: one index.html, the motion runtime and the photographs, ready for any static
// host (Netlify Drop, GitHub Pages, Vercel, cPanel). Pictures that cannot be fetched fall back to
// the light backdrop, so the zip never points at a missing file.

const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "site";

export async function buildZip(spec: SiteSpec): Promise<{ blob: Blob; name: string }> {
  const zip = new JSZip();
  const files = new Map<string, string>();
  const slots: [keyof SiteSpec["media"] | number | `scene.${number}`, Media | undefined][] = [
    ["hero", spec.media.hero],
    ["feature", spec.media.feature],
    ...spec.media.gallery.map((m, i) => [i, m] as [number, Media]),
    ["film", spec.media.film],
    // The scroll film's own shots for its second and third scenes.
    ...(spec.media.scenes ?? []).map((m, i) => [`scene.${i}`, m ?? undefined] as [`scene.${number}`, Media | undefined]).filter(([, m], i) => i > 0 && m),
  ];
  const media = { ...spec.media, gallery: [...spec.media.gallery], scenes: spec.media.scenes ? [...spec.media.scenes] : undefined };
  const sceneOf = (slot: unknown) => (typeof slot === "string" && slot.startsWith("scene.") ? Number(slot.slice(6)) : -1);
  const credits: string[] = [];
  await Promise.all(
    slots.map(async ([slot, m]) => {
      if (m?.kind === "video" && m.src.startsWith("/")) {
        // A clip served by the builder (Pixabay) goes in the zip; Pexels clips stay on Pexels.
        const path = `videos/${slot === "film" ? "film" : sceneOf(slot) > 0 ? `scene-${sceneOf(slot) + 1}` : "hero"}.mp4`;
        try {
          const res = await fetch(m.src);
          if (!res.ok) throw new Error(String(res.status));
          zip.file(path, await res.blob());
          files.set(m.src, "./" + path);
        } catch {
          if (slot === "film") media.film = undefined;
          else if (sceneOf(slot) > 0 && media.scenes) media.scenes[sceneOf(slot)] = null;
          else media.hero = { kind: "shader", preset: "silk" };
        }
        if (m.credit) credits.push(`${path}: ${m.credit}${m.creditUrl ? " " + m.creditUrl : ""}`);
        return;
      }
      if (m?.kind === "video" && m.credit) credits.push(`${slot} video: ${m.credit}${m.creditUrl ? " " + m.creditUrl : ""}`);
      if (!m || m.kind !== "image") return;
      try {
        const res = await fetch(m.src);
        if (!res.ok) throw new Error(String(res.status));
        const type = res.headers.get("content-type") ?? "image/jpeg";
        const ext = type.includes("png") ? "png" : type.includes("webp") ? "webp" : "jpg";
        const path = `images/${typeof slot === "number" ? "photo-" + (slot + 1) : slot.replace(".", "-")}.${ext}`;
        zip.file(path, await res.blob());
        files.set(m.src, "./" + path);
        // Found photographs carry their licence credit; it goes on the page and in the README.
        const credit = res.headers.get("x-credit");
        if (credit && !m.credit) {
          const withCredit: Media = { ...m, credit, creditUrl: res.headers.get("x-credit-url") ?? undefined };
          if (typeof slot === "number") media.gallery[slot] = withCredit;
          else if (sceneOf(slot) > 0 && media.scenes) media.scenes[sceneOf(slot)] = withCredit;
          else if (slot === "hero") media.hero = withCredit;
          else media.feature = withCredit;
          credits.push(`${path}: ${credit}${res.headers.get("x-credit-url") ? " " + res.headers.get("x-credit-url") : ""}`);
        }
      } catch {
        const fallback: Media = { kind: "shader", preset: "silk" };
        if (typeof slot === "number") media.gallery[slot] = fallback;
        else if (sceneOf(slot) > 0 && media.scenes) media.scenes[sceneOf(slot)] = null;
        else if (slot === "hero") media.hero = fallback;
        else media.feature = undefined;
      }
    }),
  );
  const runtime = await (await fetch("/engine/runtime.js")).text();
  zip.file("runtime.js", runtime);
  zip.file("index.html", renderSite({ ...spec, media }, { runtime: "./runtime.js", mapSrc: (s) => files.get(s) ?? s }));
  zip.file(
    "README.txt",
    `${spec.brand.name}\n\nThis folder is your whole website. To put it online for free, drag the folder onto https://app.netlify.com/drop, or upload it to any web host.\nTo change a word, open index.html in a text editor. The motion lives in runtime.js.\n${credits.length ? "\nPhoto credits (keep these with the site; the licences ask for it):\n" + credits.sort().join("\n") + "\n" : ""}`,
  );
  zip.file("site.json", JSON.stringify(spec, null, 2));
  return { blob: await zip.generateAsync({ type: "blob", compression: "DEFLATE" }), name: slug(spec.brand.name) + ".zip" };
}
