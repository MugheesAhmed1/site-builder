// Builds the motion runtime that every generated site ships with: engine/runtime -> public/engine/runtime.js
import { build } from "esbuild";
import { mkdirSync } from "node:fs";

mkdirSync("public/engine", { recursive: true });
await build({
  entryPoints: ["engine/runtime/index.ts"],
  outfile: "public/engine/runtime.js",
  bundle: true,
  minify: true,
  format: "iife",
  target: ["es2019"],
  legalComments: "none",
  logLevel: "warning",
});
// The 3D studio film (three.js), fetched by the runtime only for an opening that has one.
await build({
  entryPoints: ["engine/runtime/studio.ts"],
  outfile: "public/engine/studio.js",
  bundle: true,
  minify: true,
  format: "iife",
  target: ["es2020"],
  legalComments: "none",
  logLevel: "warning",
});
// The scroll film's frame maker (WebCodecs + mp4box), started as a worker by the runtime only for
// an opening with clips.
await build({
  entryPoints: ["engine/runtime/clip-worker.ts"],
  outfile: "public/engine/clips.js",
  bundle: true,
  minify: true,
  format: "iife",
  target: ["es2020"],
  legalComments: "none",
  logLevel: "warning",
});
console.log("engine runtime built");
