// Makes the living-photo library (engine/living.ts) from scripts/living.json:
//   node scripts/make-living.mjs <photos dir> [cache dir]
// Each photo is sharpened 2x by a free upscaler (Swin2SR lightweight x2, Apache-2.0) and given a
// depth map by a free depth model (Depth Anything V2 Small, Apache-2.0), both run on the CPU with
// transformers.js, which is not a dependency of the site:
//   npm i --no-save @huggingface/transformers@4.3.2
// Then it writes public/assets/living/<id>.webp (1920 wide) and <id>-depth.webp (960 wide, the
// near edges grown a little so an edge passing over the background stays clean), finds where
// each subject stands (its focus) and the colour of its distance (its haze), and writes
// engine/living-library.ts and docs/assets/living-licences.json.
//
// The photos come from Openverse through the live /api/image route (licences CC0, public domain
// or CC BY only; never CC BY-SA or NC). Their credits are in scripts/living.json.

import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import sharp from "sharp";

const [photos, cache = ".cache/living"] = process.argv.slice(2);
if (!photos) throw new Error("usage: node scripts/make-living.mjs <photos dir> [cache dir]");
// ONLY=whale,tiger makes just those (for a quick look); the library module then lists only them.
const only = process.env.ONLY?.split(",");
const shots = JSON.parse(readFileSync("scripts/living.json", "utf8")).shots.filter((s) => !only || only.includes(s.id));
mkdirSync(cache, { recursive: true });
mkdirSync("public/assets/living", { recursive: true });

// 1. Sharpen and measure depth (slow: about 45 s a photo on four CPU cores), once per photo.
const todo = shots.filter((s) => !existsSync(`${cache}/${s.id}.png`) || !existsSync(`${cache}/${s.id}-depth.png`));
if (todo.length) {
  const { pipeline, RawImage } = await import("@huggingface/transformers");
  const depth = await pipeline("depth-estimation", "onnx-community/depth-anything-v2-small", { dtype: "fp32" });
  const up = await pipeline("image-to-image", "Xenova/swin2SR-lightweight-x2-64", { dtype: "fp32" });
  const T = 256;
  const PAD = 16;
  for (const s of todo) {
    const img = (await RawImage.read(`${photos}/${s.photo}`)).rgb();
    await (await depth(img)).depth.save(`${cache}/${s.id}-depth.png`);
    // Tiles with a margin, so no seam shows where two tiles meet.
    const W = img.width;
    const H = img.height;
    const out = new Uint8ClampedArray(W * 2 * H * 2 * 3);
    for (let ty = 0; ty < H; ty += T)
      for (let tx = 0; tx < W; tx += T) {
        const tw = Math.min(T, W - tx);
        const th = Math.min(T, H - ty);
        const x0 = Math.max(0, tx - PAD);
        const y0 = Math.max(0, ty - PAD);
        const x1 = Math.min(W, tx + tw + PAD);
        const y1 = Math.min(H, ty + th + PAD);
        const r = (await up(await img.crop([x0, y0, x1 - 1, y1 - 1]))).rgb();
        const ox = (tx - x0) * 2;
        const oy = (ty - y0) * 2;
        for (let y = 0; y < th * 2; y++)
          for (let x = 0; x < tw * 2; x++) {
            const si = ((oy + y) * r.width + ox + x) * 3;
            const di = ((ty * 2 + y) * W * 2 + tx * 2 + x) * 3;
            out[di] = r.data[si];
            out[di + 1] = r.data[si + 1];
            out[di + 2] = r.data[si + 2];
          }
      }
    await new RawImage(out, W * 2, H * 2, 3).save(`${cache}/${s.id}.png`);
    console.log("made", s.id);
  }
}

/** Grows the near (bright) parts by r pixels: a max filter, rows then columns. */
function grow(px, w, h, r) {
  const tmp = new Uint8Array(px.length);
  const out = new Uint8Array(px.length);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      let m = 0;
      for (let k = Math.max(0, x - r); k <= Math.min(w - 1, x + r); k++) m = Math.max(m, px[y * w + k]);
      tmp[y * w + x] = m;
    }
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      let m = 0;
      for (let k = Math.max(0, y - r); k <= Math.min(h - 1, y + r); k++) m = Math.max(m, tmp[k * w + x]);
      out[y * w + x] = m;
    }
  return out;
}

// 2. Encode, and read each photo's focus and haze.
const looks = {};
for (const s of shots) {
  await sharp(`${cache}/${s.id}.png`).resize({ width: 1920, withoutEnlargement: true }).webp({ quality: 80, effort: 6 }).toFile(`public/assets/living/${s.id}.webp`);
  const meta = await sharp(`${cache}/${s.id}.png`).metadata();
  const dw = 960;
  const dh = Math.round((dw * meta.height) / meta.width);
  const raw = await sharp(`${cache}/${s.id}-depth.png`).greyscale().resize(dw, dh, { fit: "fill" }).raw().toBuffer();
  const grown = grow(raw, dw, dh, 3);
  await sharp(Buffer.from(grown), { raw: { width: dw, height: dh, channels: 1 } }).blur(1.2).webp({ quality: 90, effort: 6 }).toFile(`public/assets/living/${s.id}-depth.webp`);

  // Focus: where the subject stands. The ground's nearness changes row by row (the bottom of a
  // photo is usually nearest), so each pixel counts by how far it stands out of its own row.
  let sx = 0;
  let sy = 0;
  let sw = 0;
  for (let y = 0; y < dh; y++) {
    const row = Array.from(raw.subarray(y * dw, (y + 1) * dw)).sort((a, b) => a - b);
    const mid = row[dw >> 1];
    for (let x = 0; x < dw; x++) {
      const v = Math.max(0, raw[y * dw + x] - mid) ** 2;
      sx += v * x;
      sy += v * y;
      sw += v;
    }
  }
  if (sw < 1) (sx = dw / 2), (sy = dh / 2), (sw = 1);
  // A little above the middle of it: faces and heads sit high on a subject.
  const focus = [+(sx / sw / dw).toFixed(3), +Math.max(0, sy / sw / dh - 0.05).toFixed(3)];
  // Haze: the average colour of the farthest part of the photo.
  const small = await sharp(`${cache}/${s.id}.png`).resize(dw, dh, { fit: "fill" }).removeAlpha().raw().toBuffer();
  const sum = [0, 0, 0];
  let n = 0;
  for (let i = 0; i < dw * dh; i++)
    if (raw[i] < 60) {
      sum[0] += small[i * 3];
      sum[1] += small[i * 3 + 1];
      sum[2] += small[i * 3 + 2];
      n++;
    }
  const tint = n > 200 ? sum.map((v) => +(v / n / 255).toFixed(3)).join(",") : "0.6,0.66,0.74";
  looks[s.id] = { focus, tint };
  console.log("encoded", s.id, focus.join(","), tint);
}

// 3. The library module and the licence file.
const re = (x) => (x ? `/${x.replace(/\//g, "\\/")}/i` : "undefined");
const q = JSON.stringify;
writeFileSync(
  "engine/living-library.ts",
  `// Generated by scripts/make-living.mjs from scripts/living.json. Do not edit by hand.

export interface Shot {
  id: string;
  name: string;
  /** Lines that name this subject ("whale-watching tours"). */
  named?: RegExp;
  /** Lines about the place or trade it shows. */
  about?: RegExp;
  /** Business categories (lib/categories.ts) it suits. */
  fits: string[];
  /** An animal: a line that names it opens on the Living layout. */
  star: boolean;
  src: string;
  depth: string;
  /** Where the subject stands, 0 to 1 across and down. */
  focus: [number, number];
  /** The colour of the distance, r,g,b from 0 to 1. */
  tint: string;
  credit: string;
  creditUrl: string;
}

const shot = (id: string, name: string, named: RegExp | undefined, about: RegExp | undefined, fits: string[], star: boolean, focus: [number, number], tint: string, credit: string, creditUrl: string): Shot => ({
  id, name, ...(named ? { named } : {}), ...(about ? { about } : {}), fits, star,
  src: \`/assets/living/\${id}.webp\`, depth: \`/assets/living/\${id}-depth.webp\`, focus, tint, credit, creditUrl,
});

export const LIBRARY: Shot[] = [
${shots.map((s) => `  shot(${q(s.id)}, ${q(s.name)}, ${re(s.named)}, ${re(s.about)}, ${q(s.fits)}, ${s.star}, ${q(looks[s.id].focus)}, ${q(looks[s.id].tint)}, ${q(s.credit)}, ${q(s.creditUrl)}),`).join("\n")}
];
`,
);
writeFileSync(
  "docs/assets/living-licences.json",
  JSON.stringify(
    {
      note: "Living photos (public/assets/living). Each photo was upscaled 2x (Swin2SR) and given a depth map (Depth Anything V2 Small); the credit stays the photographer's.",
      assets: shots.map((s) => ({ id: s.id, files: [`public/assets/living/${s.id}.webp`, `public/assets/living/${s.id}-depth.webp`], credit: s.credit, license: s.license, source: s.creditUrl, via: "Openverse" })),
    },
    null,
    2,
  ) + "\n",
);
console.log("wrote engine/living-library.ts and docs/assets/living-licences.json");
