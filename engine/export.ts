import JSZip from "jszip";
import { MADE, starMedia, starOf } from "./cast";
import { getModel } from "@/lib/model-store";
import { LAYOUTS } from "./layouts";
import { heroOf } from "./living";
import { layoutOf, renderSite } from "./render";
import type { Media, SiteSpec } from "./types";

// The download: one index.html, the motion runtime and the photographs, ready for any static
// host (Netlify Drop, GitHub Pages, Vercel, cPanel). Pictures that cannot be fetched fall back to
// the light backdrop, so the zip never points at a missing file.

const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "site";

export async function buildZip(spec: SiteSpec): Promise<{ blob: Blob; name: string }> {
  const zip = new JSZip();
  const files = new Map<string, string>();
  const layout = layoutOf(spec);
  const three = !!LAYOUTS[layout].three;
  const slots: [keyof SiteSpec["media"] | number | "star" | `scene.${number}`, Media | undefined][] = [
    // A 3D layout opens on its own model, so a 3D object meant for another opening stays behind.
    // The Living layout opens on its living photo (a photo and its depth map).
    ["hero", three && spec.media.hero.kind === "model" ? undefined : heroOf(spec, layout)],
    ["feature", spec.media.feature],
    ...spec.media.gallery.map((m, i) => [i, m] as [number, Media]),
    ["film", spec.media.film],
    // The scroll film's own shots for its second and third scenes.
    ...(spec.media.scenes ?? []).map((m, i) => [`scene.${i}`, m ?? undefined] as [`scene.${number}`, Media | undefined]).filter(([, m], i) => i > 0 && m),
    // A 3D layout's model travels with the site too.
    ...(three ? [["star", starMedia(starOf(spec))] as ["star", Media]] : []),
  ];
  const media = { ...spec.media, gallery: [...spec.media.gallery], scenes: spec.media.scenes ? [...spec.media.scenes] : undefined };
  const sceneOf = (slot: unknown) => (typeof slot === "string" && slot.startsWith("scene.") ? Number(slot.slice(6)) : -1);
  const credits: string[] = [];
  let lostStar = false;
  let lostLiving = false;
  await Promise.all(
    slots.map(async ([slot, m]) => {
      if (m?.kind === "model") {
        // The 3D object travels with the site, with the player that draws it.
        try {
          const path = `models/${m.id}.glb`;
          if (m.src.startsWith(MADE)) {
            // Made from the owner's photo: the bytes are in this browser.
            const made = await getModel(m.src.slice(MADE.length));
            if (!made) throw new Error("model not in this browser");
            zip.file(path, made.bytes);
          } else {
            const res = await fetch(m.src);
            if (!res.ok) throw new Error(String(res.status));
            zip.file(path, await res.blob());
          }
          zip.file("model.js", await (await fetch("/engine/model.js")).text());
          files.set(m.src, "./" + path);
          if (m.credit) credits.push(`${path}: ${m.credit}${m.creditUrl ? " " + m.creditUrl : ""}`);
        } catch {
          if (slot === "hero") media.hero = { kind: "shader", preset: "silk" };
          // A model made in another browser is not here: the site takes the library's instead.
          if (slot === "star") lostStar = true;
        }
        return;
      }
      if (m?.kind === "living") {
        // A living photo travels as two pictures: the photo and its depth map.
        try {
          const [photo, depth] = await Promise.all([m.src, m.depth].map(async (src) => {
            // The owner's own (Your photo, living): the bytes are in this browser.
            if (src.startsWith(MADE)) {
              const made = await getModel(src.slice(MADE.length));
              if (!made) throw new Error("photo not in this browser");
              return new Blob([made.bytes], { type: src.endsWith("-depth") ? "image/png" : "image/webp" });
            }
            const res = await fetch(src);
            if (!res.ok) throw new Error(String(res.status));
            return res.blob();
          }));
          const ext = (b: Blob) => (b.type.includes("png") ? "png" : b.type.includes("jpeg") ? "jpg" : "webp");
          zip.file(`images/hero.${ext(photo)}`, photo);
          zip.file(`images/hero-depth.${ext(depth)}`, depth);
          files.set(m.src, `./images/hero.${ext(photo)}`);
          files.set(m.depth, `./images/hero-depth.${ext(depth)}`);
          media.hero = m;
          if (m.credit) credits.push(`images/hero.${ext(photo)}: ${m.credit}${m.creditUrl ? " " + m.creditUrl : ""}`);
        } catch {
          // Without its photo the opening plays the same three chapters over the light backdrop.
          lostLiving = true;
          media.hero = { kind: "shader", preset: "silk" };
        }
        return;
      }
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
  zip.file("index.html", renderSite({ ...spec, media, ...(lostStar ? { star: undefined } : {}), ...(lostLiving ? { layout: "chapters" as const } : {}) }, { runtime: "./runtime.js", mapSrc: (s) => files.get(s) ?? s }));
  zip.file(
    "README.txt",
    `${spec.brand.name}\n\nThis folder is your whole website. To put it online for free, drag the folder onto https://app.netlify.com/drop, or upload it to any web host.\nTo change a word, open index.html in a text editor. The motion lives in runtime.js.\n${credits.length ? "\nPhoto credits (keep these with the site; the licences ask for it):\n" + credits.sort().join("\n") + "\n" : ""}`,
  );
  zip.file("site.json", JSON.stringify(spec, null, 2));
  return { blob: await zip.generateAsync({ type: "blob", compression: "DEFLATE" }), name: slug(spec.brand.name) + ".zip" };
}
