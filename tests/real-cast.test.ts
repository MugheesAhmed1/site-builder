import { readFileSync, statSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { briefFromLine } from "@/engine/brief";
import { REAL, castFor, isCharacter, namesReal, starOf } from "@/engine/cast";
import { footageWords } from "@/engine/media";
import { renderSite } from "@/engine/render";

// The realistic cast: lifelike animals and people from Objaverse (Hugging Face), each CC BY 4.0.

/** The JSON chunk of a GLB file. */
const gltfJson = (path: string) => {
  const b = readFileSync(path);
  expect(b.toString("latin1", 0, 4)).toBe("glTF");
  const len = b.readUInt32LE(12);
  return JSON.parse(b.toString("utf8", 20, 20 + len));
};

describe("realistic cast", () => {
  const licences = JSON.parse(readFileSync("docs/assets/3d-real-licences.json", "utf8")).assets as { id: string; license: { type: string }; source: string; creator: string }[];

  it("has about fifty models, each a small GLB that the stage can open, credited to its creator", () => {
    expect(REAL.length).toBeGreaterThanOrEqual(50);
    expect(new Set(REAL.map((x) => x.id)).size).toBe(REAL.length);
    for (const m of REAL) {
      const file = "public" + m.src;
      expect(statSync(file).size, file).toBeLessThan(6_000_000);
      // No decoder the stage does not load (Draco, Meshopt), and no old spec-gloss materials (they render white).
      const json = gltfJson(file);
      for (const ext of json.extensionsRequired ?? []) expect(["EXT_texture_webp", "KHR_mesh_quantization"], `${file} needs ${ext}`).toContain(ext);
      expect(json.extensionsUsed ?? [], file).not.toContain("KHR_materials_pbrSpecularGlossiness");
      // Attribution: CC BY 4.0 needs the creator and a link, on the page and in the licence file.
      expect(m.credit).toMatch(/^3D: ".+" by .+ \(CC BY 4\.0\)$/);
      expect(m.creditUrl).toMatch(/^https:\/\/sketchfab\.com\/3d-models\/[0-9a-f]{32}$/);
      const lic = licences.find((x) => x.id === m.id);
      expect(lic, m.id).toBeTruthy();
      expect(lic!.license.type).toBe("CC-BY-4.0");
      expect(lic!.source).toBe(m.creditUrl);
      expect(isCharacter(m)).toBe(true);
    }
  });

  it("builds the page around the animal the owner names", () => {
    // A named animal opens on its living photo (tests/living.test.ts); its 3D model is one click away.
    const line = briefFromLine("Whale watching tours in Gwadar");
    expect(line.layout).toBe("living");
    const whale = { ...line, layout: "stage" as const };
    expect(starOf(whale).id).toBe("real-whale-humpback");
    const html = renderSite(whale, { runtime: "/r.js", origin: "https://site.test" });
    expect(html).toContain('data-model="https://site.test/assets/3d/real/real-whale-humpback.glb"');
    expect(html).toContain('data-turn="side"');
    expect(html).toContain("pepetrincado");
    // The model moves with the page: the look's tempo and each section's beat ride on the page.
    expect(html).toMatch(/data-tempo="(calm|lively|bold)"/);
    expect(html).toContain('data-beat="stats"');
    expect(html).toContain('data-beat="quote"');

    // Its film is real footage of the animal first, then of the business.
    expect(footageWords(whale, 0)).toBe("humpback whale");
    expect(footageWords(whale, 1)).not.toBe("humpback whale");
    expect(starOf(briefFromLine("A parrot and bird shop in Karachi")).id).toBe("real-macaw");
    expect(starOf(briefFromLine("Scuba diving school with shark dives")).id).toBe("real-shark-white");
    expect(starOf(briefFromLine("Honey from our own bees")).id).toBe("real-bee");
    // The world it belongs to brings its animals into the cast, after the ones it names.
    expect(castFor(briefFromLine("A reef snorkel trip")).map((x) => x.id)).toContain("real-turtle-green");
  });

  it("does not mistake everyday words for animals", () => {
    for (const line of ["Hot dog stand in Lahore", "Office space to rent in Islamabad", "Cricket bat shop in Sialkot", "A bakery in Karachi"]) {
      expect(namesReal(line), line).toBe(false);
    }
  });

  it("gives pet shops real dogs and birds before anything else", () => {
    const ids = castFor({ business: "pets", kind: "website" }).map((x) => x.id);
    expect(ids.slice(0, 4)).toEqual(["real-dog-shiba", "real-dog-shepherd", "real-macaw", "real-cockatoo"]);
  });
});
