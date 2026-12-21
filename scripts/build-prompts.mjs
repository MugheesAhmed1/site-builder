// Builds the prompt library: prompts/<category>/<nn-slug>.txt -> lib/prompts.gen.json.
// Each file starts with "Key: value" lines (Title, Category, Type, Tags, Mood), then a blank line,
// then the prompt. lib/prompt-templates.ts turns each one into a ready-made site on the engine.
// The files are also served as they are from public/prompts/, with all of them in one zip.
import { mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import JSZip from "jszip";

const ROOT = "prompts";
const ORDER = ["portfolio", "saas-tech", "ai-products", "restaurant-food", "real-estate", "ecommerce-fashion", "agency-creative", "finance-crypto", "health-wellness", "travel-hospitality", "automotive-industry", "3d-interactive"];

const folders = readdirSync(ROOT, { withFileTypes: true })
  .filter((d) => d.isDirectory())
  .map((d) => d.name)
  .sort((a, b) => (ORDER.indexOf(a) + 1 || 99) - (ORDER.indexOf(b) + 1 || 99));

const out = [];
for (const folder of folders) {
  for (const file of readdirSync(join(ROOT, folder)).filter((f) => f.endsWith(".txt")).sort()) {
    const raw = readFileSync(join(ROOT, folder, file), "utf8").replace(/\r\n/g, "\n");
    const [head, ...rest] = raw.split("\n\n");
    const meta = Object.fromEntries(
      head
        .split("\n")
        .map((l) => /^(\w+):\s*(.*)$/.exec(l))
        .filter(Boolean)
        .map((m) => [m[1].toLowerCase(), m[2].trim()]),
    );
    const body = rest.join("\n\n").trim();
    if (!meta.title || !meta.category || body.length < 400) throw new Error(`${folder}/${file}: needs Title, Category and a prompt`);
    const id = file.replace(/^\d+-/, "").replace(/\.txt$/, "");
    out.push({
      id,
      folder,
      file: `${folder}/${file}`,
      title: meta.title,
      brand: meta.title.split(" — ")[0].trim(),
      category: meta.category,
      type: meta.type ?? "",
      tags: (meta.tags ?? "").split(",").map((t) => t.trim()).filter(Boolean),
      mood: meta.mood ?? "",
      words: body.split(/\s+/).length,
      text: body,
    });
  }
}
const ids = new Set(out.map((p) => p.id));
if (ids.size !== out.length) throw new Error("Two prompts share an id");
// The full library (with each prompt's text) is for the server; the index (no text) goes to pages.
writeFileSync("lib/prompts.gen.json", JSON.stringify(out, null, 1) + "\n");
writeFileSync("lib/prompts.index.gen.json", JSON.stringify(out.map(({ text, ...rest }) => rest), null, 1) + "\n");

const PUB = "public/prompts";
rmSync(PUB, { recursive: true, force: true });
const zip = new JSZip();
for (const p of out) {
  const raw = readFileSync(join(ROOT, p.file));
  mkdirSync(join(PUB, p.folder), { recursive: true });
  writeFileSync(join(PUB, p.file), raw);
  zip.file(`motion-prompts/${p.file}`, raw);
}
zip.file("motion-prompts/README.md", readFileSync(join(ROOT, "README.md")));
writeFileSync(join(PUB, "motion-prompts.zip"), await zip.generateAsync({ type: "nodebuffer", compression: "DEFLATE" }));
console.log(`prompt library built: ${out.length} prompts in ${folders.length} categories`);
