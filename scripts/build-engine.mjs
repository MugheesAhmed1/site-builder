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
console.log("engine runtime built");
