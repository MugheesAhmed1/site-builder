// Writes the two ready-made AI setups into public/kits from their sources and lib/ai-models.json:
// the Kaggle notebook (scripts/kaggle/site_builder_film.py, cells split at "# %%") and the Windows
// light setup for old graphics cards (scripts/local/setup-light.ps1). Run with `npm run kits`;
// tests/kits.test.ts fails when the files in public/kits are out of date.
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
export const COMFY_SHA = "dd235f0d0f3b43079258702d99e97f6ceba9f1d9"; // ComfyUI v0.49.0, the graphs were checked on it
export const GGUF_SHA = "6ea2651e7df66d7585f6ffee804b20e92fb38b8a"; // city96/ComfyUI-GGUF

const models = JSON.parse(readFileSync(join(root, "lib/ai-models.json"), "utf8"));

function pyModels(files) {
  const rows = files.map((f) => `    ${JSON.stringify(f.name)}: {"dir": ${JSON.stringify(f.dir)}, "name": ${JSON.stringify(f.name)}, "gb": ${f.gb}, "url": ${JSON.stringify(f.url)}},`);
  return `{\n${rows.join("\n")}\n}`;
}

export function notebook() {
  const src = readFileSync(join(root, "scripts/kaggle/site_builder_film.py"), "utf8")
    .replaceAll("{{COMFY_SHA}}", COMFY_SHA)
    .replaceAll("{{GGUF_SHA}}", GGUF_SHA)
    .replace("{{MODELS}}", pyModels(models.kaggle.files));
  const cells = src
    .split(/^# %%/m)
    .filter((c) => c.trim())
    .map((c) => {
      const md = c.startsWith(" [markdown]");
      const body = c.replace(/^ \[markdown\]/, "").replace(/^\n/, "").replace(/\n+$/, "");
      const lines = (md ? body.replace(/^# ?/gm, "") : body).split("\n").map((l, i, a) => (i < a.length - 1 ? l + "\n" : l));
      return md ? { cell_type: "markdown", metadata: {}, source: lines } : { cell_type: "code", execution_count: null, metadata: {}, outputs: [], source: lines };
    });
  return (
    JSON.stringify(
      {
        cells,
        metadata: {
          kernelspec: { display_name: "Python 3", language: "python", name: "python3" },
          language_info: { name: "python" },
          kaggle: { accelerator: "nvidiaTeslaT4", isInternetEnabled: true, isGpuEnabled: true, language: "python", sourceType: "notebook" },
        },
        nbformat: 4,
        nbformat_minor: 4,
      },
      null,
      1,
    ) + "\n"
  );
}

export function lightSetup() {
  const rows = models.light.files.map((f) => `  @{ Dir = "${f.dir}"; Name = "${f.name}"; GB = ${f.gb}; Url = "${f.url}" }`);
  return readFileSync(join(root, "scripts/local/setup-light.ps1"), "utf8")
    .replaceAll("{{COMFY_SHA}}", COMFY_SHA)
    .replaceAll("{{GGUF_SHA}}", GGUF_SHA)
    .replace("{{MODELS}}", rows.join(",\n"))
    .replace(/\r?\n/g, "\r\n");
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  mkdirSync(join(root, "public/kits"), { recursive: true });
  writeFileSync(join(root, "public/kits/site-builder-film.ipynb"), notebook());
  writeFileSync(join(root, "public/kits/setup-light.ps1"), lightSetup());
  console.log("public/kits: site-builder-film.ipynb, setup-light.ps1");
}
