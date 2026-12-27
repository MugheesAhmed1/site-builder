import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import KITS from "@/lib/ai-models.json";
import { lightSetup, notebook } from "../scripts/build-kits.mjs";

describe("Ready-made AI setups (public/kits)", () => {
  it("are up to date with their sources (run npm run kits)", () => {
    expect(readFileSync("public/kits/site-builder-film.ipynb", "utf8")).toBe(notebook());
    expect(readFileSync("public/kits/setup-light.ps1", "utf8")).toBe(lightSetup());
  });

  it("download every model file of their kit, from Hugging Face", () => {
    const nb = notebook() as string;
    for (const f of KITS.kaggle.files) expect(nb).toContain(JSON.stringify(f.url).slice(1, -1));
    const ps = lightSetup() as string;
    for (const f of KITS.light.files) expect(ps).toContain(f.url);
    for (const f of [...KITS.kaggle.files, ...KITS.light.files]) expect(f.url).toMatch(/^https:\/\/huggingface\.co\/[^/]+\/[^/]+\/resolve\/main\/.+/);
    expect(nb).not.toMatch(/\{\{|\}\}/);
    expect(ps).not.toMatch(/\{\{|\}\}/);
  });

  it("make a notebook Kaggle can open, with a cell for the film job", () => {
    const nb = JSON.parse(notebook() as string);
    expect(nb.nbformat).toBe(4);
    const code = nb.cells.filter((c: { cell_type: string }) => c.cell_type === "code").map((c: { source: string[] }) => c.source.join(""));
    expect(code[0]).toContain('JOBS = r"""');
    expect(code.join("\n")).toContain("/kaggle/working");
  });
});
