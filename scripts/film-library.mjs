// Makes the film library (lib/film-library.ts): for each of our subjects, three photoreal stills
// and the two moves between them, filmed on our own free GPU through the live site's free-AI routes
// (app/api/cloud/*, which call gpu/film_app.py on Modal). Files go to public/films/<id>/ and the
// list to lib/film-library.json; a subject already made with the same shot list is skipped.
//
//   node scripts/film-library.mjs                         every subject not made yet
//   node scripts/film-library.mjs --only coffee,tea       just these
//   node scripts/film-library.mjs --size 720p --force     sharper clips (about 3x the GPU time), all again
//   node scripts/film-library.mjs --base http://localhost:3000
//
// One subject takes about 6 to 10 minutes of GPU (a few cents of Modal's free monthly credit).

import { build } from "esbuild";
import { mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

const arg = (name, fallback) => {
  const i = process.argv.indexOf(`--${name}`);
  return i > 0 ? process.argv[i + 1] : fallback;
};
const BASE = (arg("base", "https://site-builder-xi-green.vercel.app") ?? "").replace(/\/+$/, "");
const ONLY = arg("only", "")?.split(",").filter(Boolean) ?? [];
const SIZE = arg("size", "480p") === "720p" ? "720p" : "480p";
const FORCE = process.argv.includes("--force");
const MANIFEST = "lib/film-library.json";
// The same words the maker adds to every move (lib/cloud-ai.ts makeCloudMedia).
const MOTION = "slow motion, locked-off camera, smooth continuous movement, photorealistic";

// The shot lists come from the site's own code, so the library always matches what a site asks for.
const out = join(tmpdir(), `film-library-${process.pid}.mjs`);
await build({ entryPoints: ["lib/film-library.ts"], outfile: out, bundle: true, platform: "node", format: "esm", logLevel: "warning" });
const { libraryJobs } = await import(pathToFileURL(out).href);
rmSync(out, { force: true });

const manifest = JSON.parse(readFileSync(MANIFEST, "utf8"));
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const jobs = libraryJobs().filter((j) => (!ONLY.length || ONLY.includes(j.id)) && (FORCE || !(manifest.films[j.id] && same(manifest.films[j.id].stills, j.stills) && same(manifest.films[j.id].moves, j.moves) && manifest.films[j.id].look === j.look)));
if (!jobs.length) {
  console.log("Every subject asked for is already in the library (use --force to make them again).");
  process.exit(0);
}
console.log(`Filming ${jobs.length} subject(s) on ${BASE} at ${SIZE}: ${jobs.map((j) => j.id).join(", ")}`);

const sleep = (ms) => new Promise((ok) => setTimeout(ok, ms));
const EXT = { "image/webp": "webp", "image/jpeg": "jpg", "image/png": "png", "video/mp4": "mp4" };
const seedOf = (id) => [...id].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 2 ** 31, 7);

/** A file from a route: at once, or by asking for its job until it is ready. */
async function fileFrom(res, what) {
  const type = (res.headers.get("content-type") ?? "").split(";")[0];
  if (res.ok && res.status !== 202 && EXT[type]) return { blob: await res.blob(), type };
  const j = await res.json().catch(() => ({}));
  if (res.status === 202 && j.job) {
    const t0 = Date.now();
    let misses = 0;
    while (Date.now() - t0 < 25 * 60_000) {
      const r = await fetch(`${BASE}/api/cloud/job?id=${encodeURIComponent(j.job)}`).catch(() => null);
      const rt = (r?.headers.get("content-type") ?? "").split(";")[0];
      if (r?.ok && r.status !== 202 && EXT[rt]) return { blob: await r.blob(), type: rt };
      if (r && r.status !== 202) {
        const e = await r.json().catch(() => ({}));
        if (e.kind && e.kind !== "limit") throw new Error(`${what}: ${e.error}`);
        if (++misses > 8) throw new Error(`${what}: the site answered ${r.status}`);
      }
      if (!r && ++misses > 8) throw new Error(`${what}: can't reach the site`);
      process.stdout.write(".");
      await sleep(r?.status === 429 ? 10_000 : 1000);
    }
    throw new Error(`${what}: took over 25 minutes`);
  }
  throw new Error(`${what}: ${j.error ?? `the site answered ${res.status}`}`);
}

/** Asks again after a rate limit or a busy moment, a few times. */
async function retrying(what, run) {
  for (let i = 0; ; i++) {
    try {
      return await run();
    } catch (e) {
      if (i >= 3 || /refused|Send /.test(e.message)) throw e;
      console.log(`\n  ${e.message}; trying again in ${30 * (i + 1)} s`);
      await sleep(30_000 * (i + 1));
    }
  }
}

let made = 0;
for (const j of jobs) {
  const t0 = Date.now();
  // Made beside the old files and swapped in only when the whole film is ready.
  const dir = join("public/films", `${j.id}.partial`);
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });
  const seed = seedOf(j.id);
  const files = { stills: [], moves: [] };
  const stills = [];
  try {
    for (let i = 0; i < 3; i++) {
      process.stdout.write(`${j.id}: still ${i + 1} `);
      const { blob, type } = await retrying(`${j.id} still ${i + 1}`, async () =>
        fileFrom(await fetch(`${BASE}/api/cloud/still`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ prompt: `${j.stills[i]}, ${j.look}`, seed: seed + i }) }), `${j.id} still ${i + 1}`),
      );
      const name = `still-${i + 1}.${EXT[type]}`;
      writeFileSync(join(dir, name), Buffer.from(await blob.arrayBuffer()));
      files.stills.push(`/films/${j.id}/${name}`);
      stills.push(blob);
      console.log(` ${Math.round(blob.size / 1024)} KB`);
    }
    for (let i = 0; i < 2; i++) {
      process.stdout.write(`${j.id}: move ${i + 1} `);
      const { blob } = await retrying(`${j.id} move ${i + 1}`, async () => {
        const form = new FormData();
        form.append("first", stills[i], "first");
        form.append("last", stills[i + 1], "last");
        form.append("prompt", `${j.moves[i]}, ${MOTION}`);
        form.append("seed", String(seed + 10 + i));
        form.append("size", SIZE);
        return fileFrom(await fetch(`${BASE}/api/cloud/clip`, { method: "POST", body: form }), `${j.id} move ${i + 1}`);
      });
      const name = `move-${i + 1}.mp4`;
      writeFileSync(join(dir, name), Buffer.from(await blob.arrayBuffer()));
      files.moves.push(`/films/${j.id}/${name}`);
      console.log(` ${Math.round(blob.size / 1024)} KB`);
    }
  } catch (e) {
    console.log(`\n${j.id}: not made (${e.message}). The library keeps what it had for it.`);
    rmSync(dir, { recursive: true, force: true });
    continue;
  }
  rmSync(join("public/films", j.id), { recursive: true, force: true });
  renameSync(dir, join("public/films", j.id));
  manifest.films[j.id] = { stills: j.stills, moves: j.moves, look: j.look, files, aspect: SIZE === "720p" ? 1280 / 720 : 832 / 480, made: new Date().toISOString().slice(0, 10) };
  manifest.films = Object.fromEntries(Object.entries(manifest.films).sort(([a], [b]) => a.localeCompare(b)));
  writeFileSync(MANIFEST, JSON.stringify(manifest, null, 2) + "\n");
  made++;
  console.log(`${j.id}: done in ${Math.round((Date.now() - t0) / 1000)} s`);
}
console.log(`${made} of ${jobs.length} made. Look at them in public/films/, then commit public/films and ${MANIFEST}.`);
