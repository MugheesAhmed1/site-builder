import JSZip from "jszip";
import { MADE, starMedia, starOf } from "./cast";
import { getModel } from "@/lib/model-store";
import { LAYOUTS } from "./layouts";
import { layoutOf, renderSite } from "./render";
import type { Media, SiteSpec } from "./types";

// The download: one index.html, the motion runtime and the photographs, ready for any static
// host (Netlify Drop, GitHub Pages, Vercel, cPanel). Pictures that cannot be fetched fall back to
// the light backdrop, so the zip never points at a missing file.

const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "site";

export async function buildZip(spec: SiteSpec): Promise<{ blob: Blob; name: string }> {
  const zip = new JSZip();
  const files = new Map<string, string>();
  const three = !!LAYOUTS[layoutOf(spec)].three;
  const slots: [keyof SiteSpec["media"] | number | "star", Media | undefined][] = [
    // A 3D layout opens on its own model, so a 3D object meant for another opening stays behind.
    ["hero", three && spec.media.hero.kind === "model" ? undefined : spec.media.hero],
    ["feature", spec.media.feature],
    ...spec.media.gallery.map((m, i) => [i, m] as [number, Media]),
    ["film", spec.media.film],
    // A 3D layout's model travels with the site too.
    ...(three ? [["star", starMedia(starOf(spec))] as ["star", Media]] : []),
  ];
  const media = { ...spec.media, gallery: [...spec.media.gallery] };
  const credits: string[] = [];
  let lostStar = false;
  await Promise.all(
    slots.map(async ([slot, m]) => {
      if (m?.kind === "model" && !m.src) {
        // An AI-sculpted mascot lives in the page itself; it only needs the player.
        zip.file("model.js", await (await fetch("/engine/model.js")).text());
        return;
      }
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
      if (m?.kind === "video" && m.src.startsWith("/")) {
        // A clip served by the builder (Pixabay) goes in the zip; Pexels clips stay on Pexels.
        const path = `videos/${slot === "film" ? "film" : "hero"}.mp4`;
        try {
          const res = await fetch(m.src);
          if (!res.ok) throw new Error(String(res.status));
          zip.file(path, await res.blob());
          files.set(m.src, "./" + path);
        } catch {
          if (slot === "film") media.film = undefined;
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
        const path = `images/${typeof slot === "number" ? "photo-" + (slot + 1) : slot}.${ext}`;
        zip.file(path, await res.blob());
        files.set(m.src, "./" + path);
        // Found photographs carry their licence credit; it goes on the page and in the README.
        const credit = res.headers.get("x-credit");
        if (credit && !m.credit) {
          const withCredit: Media = { ...m, credit, creditUrl: res.headers.get("x-credit-url") ?? undefined };
          if (typeof slot === "number") media.gallery[slot] = withCredit;
          else if (slot === "hero") media.hero = withCredit;
          else media.feature = withCredit;
          credits.push(`${path}: ${credit}${res.headers.get("x-credit-url") ? " " + res.headers.get("x-credit-url") : ""}`);
        }
      } catch {
        const fallback: Media = { kind: "shader", preset: "silk" };
        if (typeof slot === "number") media.gallery[slot] = fallback;
        else if (slot === "hero") media.hero = fallback;
        else media.feature = undefined;
      }
    }),
  );
  const runtime = await (await fetch("/engine/runtime.js")).text();
  zip.file("runtime.js", runtime);
  zip.file("index.html", renderSite({ ...spec, media, ...(lostStar ? { star: undefined, photo3d: undefined } : {}) }, { runtime: "./runtime.js", mapSrc: (s) => files.get(s) ?? s }));
  zip.file(
    "README.txt",
    `${spec.brand.name}\n\nThis folder is your whole website. To put it online for free, drag the folder onto https://app.netlify.com/drop, or upload it to any web host.\nTo change a word, open index.html in a text editor. The motion lives in runtime.js.\n${credits.length ? "\nPhoto credits (keep these with the site; the licences ask for it):\n" + credits.sort().join("\n") + "\n" : ""}`,
  );
  zip.file("site.json", JSON.stringify(spec, null, 2));
  return { blob: await zip.generateAsync({ type: "blob", compression: "DEFLATE" }), name: slug(spec.brand.name) + ".zip" };
}
