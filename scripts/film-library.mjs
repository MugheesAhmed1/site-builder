// Makes the film library (lib/film-library.ts): for each of our subjects, three photoreal stills
// and the two moves between them, filmed on our own free GPU (gpu/film_app.py on Modal). Files go
// to public/films/<id>/ and the list to lib/film-library.json; a subject already made with the same
// shot list is skipped.
//
// Two ways to reach the GPU:
// - through the live site's free-AI routes (app/api/cloud/*), the default;
// - straight to the Modal app with --direct, using MODAL_FILM_URL, MODAL_KEY and MODAL_SECRET from
//   the environment (a Modal proxy-auth token), before the site has them.
//
//   node scripts/film-library.mjs                         every subject not made yet
//   node scripts/film-library.mjs --only coffee,tea       just these
//   node scripts/film-library.mjs --size 720p --force     sharper clips (about 3x the GPU time), all again
//   node scripts/film-library.mjs --base http://localhost:3000
//   node scripts/film-library.mjs --direct
//
// All the stills are painted first and then all the moves, so each GPU starts once.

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
const DIRECT = process.argv.includes("--direct");
const MANIFEST = "lib/film-library.json";
const FILMS_DIR = "public/films";
// The same words the maker adds to every move (lib/cloud-ai.ts makeCloudMedia).
const MOTION = "slow motion, locked-off camera, smooth continuous movement, photorealistic";

const MODAL = DIRECT
  ? (() => {
      const url = (process.env.MODAL_FILM_URL ?? "").replace(/\/+$/, "");
      const key = process.env.MODAL_KEY ?? "";
      const secret = process.env.MODAL_SECRET ?? "";
      if (!/^https:\/\/[a-z0-9-]+(\.[a-z0-9-]+)?\.modal\.run$/i.test(url) || !key || !secret) {
        console.error("--direct needs MODAL_FILM_URL (https://...modal.run), MODAL_KEY and MODAL_SECRET in the environment.");
        process.exit(1);
      }
      return { url, headers: { "Modal-Key": key, "Modal-Secret": secret } };
    })()
  : null;

// The shot lists come from the site's own code, so the library always matches what a site asks for.
const out = join(tmpdir(), `film-library-${process.pid}.mjs`);
await build({ entryPoints: ["lib/film-library.ts"], outfile: out, bundle: true, platform: "node", format: "esm", logLevel: "warning" });
const { libraryJobs } = await import(pathToFileURL(out).href);
rmSync(out, { force: true });

const manifest = JSON.parse(readFileSync(MANIFEST, "utf8"));
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const isMade = (j) => manifest.films[j.id] && same(manifest.films[j.id].stills, j.stills) && same(manifest.films[j.id].moves, j.moves) && manifest.films[j.id].look === j.look;
const jobs = libraryJobs().filter((j) => (!ONLY.length || ONLY.includes(j.id)) && (FORCE || !isMade(j)));
if (!jobs.length) {
  console.log("Every subject asked for is already in the library (use --force to make them again).");
  process.exit(0);
}
console.log(`Filming ${jobs.length} subject(s) ${DIRECT ? "straight on our Modal app" : `through ${BASE}`} at ${SIZE}: ${jobs.map((j) => j.id).join(", ")}`);

const sleep = (ms) => new Promise((ok) => setTimeout(ok, ms));
const EXT = { "image/webp": "webp", "image/jpeg": "jpg", "image/png": "png", "video/mp4": "mp4" };
const seedOf = (id) => [...id].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 2 ** 31, 7);
const typeOf = (res) => (res?.headers.get("content-type") ?? "").split(";")[0];

/** Asks for a job's file until it is ready. */
async function follow(job, what) {
  const t0 = Date.now();
  let misses = 0;
  while (Date.now() - t0 < 30 * 60_000) {
    const r = DIRECT
      ? await fetch(`${MODAL.url}/jobs/${encodeURIComponent(job)}`, { headers: MODAL.headers }).catch(() => null)
      : await fetch(`${BASE}/api/cloud/job?id=${encodeURIComponent(job)}`).catch(() => null);
    if (r?.ok && r.status !== 202 && EXT[typeOf(r)]) return { blob: await r.blob(), type: typeOf(r) };
    if (r && r.status !== 202) {
      const e = await r.json().catch(() => ({}));
      if (e.kind && e.kind !== "limit") throw new Error(`${what}: ${e.error}`);
      if (++misses > 8) throw new Error(`${what}: answered ${r.status}`);
    }
    if (!r && ++misses > 8) throw new Error(`${what}: can't reach the GPU`);
    process.stdout.write(".");
    await sleep(r?.status === 429 ? 10_000 : 2000);
  }
  throw new Error(`${what}: took over 30 minutes`);
}

/** A file from a route or the Modal app: at once, or by asking for its job until it is ready. */
async function fileFrom(res, what) {
  if (res.ok && res.status !== 202 && EXT[typeOf(res)]) return { blob: await res.blob(), type: typeOf(res) };
  const j = await res.json().catch(() => ({}));
  if (res.status === 202 && j.job) return follow(j.job, what);
  throw new Error(`${what}: ${j.error ?? `answered ${res.status}`}`);
}

const b64 = async (blob) => Buffer.from(await blob.arrayBuffer()).toString("base64");
const json = (body) => ({ method: "POST", headers: { ...(MODAL?.headers ?? {}), "content-type": "application/json" }, body: JSON.stringify(body) });

async function paint(prompt, seed, what) {
  const res = DIRECT ? await fetch(`${MODAL.url}/still`, json({ prompt, seed })) : await fetch(`${BASE}/api/cloud/still`, json({ prompt, seed }));
  return fileFrom(res, what);
}

async function film(first, last, prompt, seed, what) {
  if (DIRECT) return fileFrom(await fetch(`${MODAL.url}/clip`, json({ first: await b64(first), last: await b64(last), prompt, seed, size: SIZE })), what);
  const form = new FormData();
  form.append("first", first, "first");
  form.append("last", last, "last");
  form.append("prompt", prompt);
  form.append("seed", String(seed));
  form.append("size", SIZE);
  return fileFrom(await fetch(`${BASE}/api/cloud/clip`, { method: "POST", body: form }), what);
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

// Made beside the old files and swapped in only when a whole film is ready.
const partial = (id) => join(FILMS_DIR, `${id}.partial`);
const state = new Map(jobs.map((j) => [j.id, { stills: [], files: { stills: [], moves: [] }, failed: "" }]));
const t0 = Date.now();

for (const j of jobs) {
  rmSync(partial(j.id), { recursive: true, force: true });
  mkdirSync(partial(j.id), { recursive: true });
  const s = state.get(j.id);
  try {
    for (let i = 0; i < 3; i++) {
      process.stdout.write(`${j.id}: still ${i + 1} `);
      const { blob, type } = await retrying(`${j.id} still ${i + 1}`, () => paint(`${j.stills[i]}, ${j.look}`, seedOf(j.id) + i, `${j.id} still ${i + 1}`));
      const name = `still-${i + 1}.${EXT[type]}`;
      writeFileSync(join(partial(j.id), name), Buffer.from(await blob.arrayBuffer()));
      s.files.stills.push(`/films/${j.id}/${name}`);
      s.stills.push(blob);
      console.log(` ${Math.round(blob.size / 1024)} KB`);
    }
  } catch (e) {
    s.failed = e.message;
    console.log(`\n${j.id}: stills not made (${e.message})`);
  }
}

let made = 0;
for (const j of jobs) {
  const s = state.get(j.id);
  if (s.failed) {
    rmSync(partial(j.id), { recursive: true, force: true });
    continue;
  }
  try {
    for (let i = 0; i < 2; i++) {
      process.stdout.write(`${j.id}: move ${i + 1} `);
      const { blob } = await retrying(`${j.id} move ${i + 1}`, () => film(s.stills[i], s.stills[i + 1], `${j.moves[i]}, ${MOTION}`, seedOf(j.id) + 10 + i, `${j.id} move ${i + 1}`));
      const name = `move-${i + 1}.mp4`;
      writeFileSync(join(partial(j.id), name), Buffer.from(await blob.arrayBuffer()));
      s.files.moves.push(`/films/${j.id}/${name}`);
      console.log(` ${Math.round(blob.size / 1024)} KB`);
    }
  } catch (e) {
    console.log(`\n${j.id}: not made (${e.message}). The library keeps what it had for it.`);
    rmSync(partial(j.id), { recursive: true, force: true });
    continue;
  }
  rmSync(join(FILMS_DIR, j.id), { recursive: true, force: true });
  renameSync(partial(j.id), join(FILMS_DIR, j.id));
  manifest.films[j.id] = { stills: j.stills, moves: j.moves, look: j.look, files: s.files, aspect: SIZE === "720p" ? 1280 / 720 : 832 / 480, made: new Date().toISOString().slice(0, 10) };
  manifest.films = Object.fromEntries(Object.entries(manifest.films).sort(([a], [b]) => a.localeCompare(b)));
  writeFileSync(MANIFEST, JSON.stringify(manifest, null, 2) + "\n");
  made++;
  console.log(`${j.id}: done (${Math.round((Date.now() - t0) / 60_000)} min so far)`);
}
console.log(`${made} of ${jobs.length} made. Look at them in ${FILMS_DIR}/, then commit ${FILMS_DIR} and ${MANIFEST}.`);
