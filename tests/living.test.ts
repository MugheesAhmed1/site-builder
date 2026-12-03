import { readFileSync, statSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { briefFromLine } from "@/engine/brief";
import { LIVING, heroOf, livingFor, livingOf, namesLiving, nextLiving } from "@/engine/living";
import { layoutsFor } from "@/engine/layouts";
import { renderSite } from "@/engine/render";
import { esc } from "@/engine/kit";
import { mergeDirector } from "@/engine/director";

// Living photos: real photographs with depth maps, which the runtime moves a camera through.

describe("living photos", () => {
  const licences = JSON.parse(readFileSync("docs/assets/living-licences.json", "utf8")).assets as { id: string; license: string; source: string; credit: string }[];

  it("has a library of sharp photos, each with its depth map and an open licence", () => {
    expect(LIVING.length).toBeGreaterThanOrEqual(45);
    expect(new Set(LIVING.map((x) => x.id)).size).toBe(LIVING.length);
    for (const x of LIVING) {
      const photo = statSync("public" + x.src).size;
      const depth = statSync("public" + x.depth).size;
      expect(photo, x.src).toBeGreaterThan(25_000);
      expect(photo, x.src).toBeLessThan(700_000);
      expect(depth, x.depth).toBeLessThan(250_000);
      const webp = readFileSync("public" + x.src);
      expect(webp.toString("latin1", 8, 12)).toBe("WEBP");
      // No share-alike and no non-commercial licences: CC0, public domain or CC BY only.
      expect(x.credit).toMatch(/^Photo: .+ \((CC0|Public domain|CC BY)\)$/);
      expect(x.creditUrl).toMatch(/^https:\/\//);
      const lic = licences.find((l) => l.id === x.id);
      expect(lic, x.id).toBeTruthy();
      expect(["CC0", "Public domain", "CC BY"]).toContain(lic!.license);
      expect(lic!.source).toBe(x.creditUrl);
      for (const v of x.focus) expect(v).toBeGreaterThanOrEqual(0), expect(v).toBeLessThanOrEqual(1);
      expect(x.tint).toMatch(/^[01](\.\d+)?,[01](\.\d+)?,[01](\.\d+)?$/);
    }
  });

  it("opens a line that names an animal on a living photo of it", () => {
    const whale = briefFromLine("Whale watching tours in Gwadar");
    expect(whale.layout).toBe("living");
    expect(livingOf(whale).id).toBe("whale");
    const html = renderSite(whale, { runtime: "/r.js", origin: "https://site.test" });
    expect(html).toContain('data-layout="living"');
    expect(html).toContain("data-living");
    expect(html).toContain('src="https://site.test/assets/living/whale.webp"');
    expect(html).toContain('data-depth="https://site.test/assets/living/whale-depth.webp"');
    expect(html).toContain('crossorigin="anonymous"');
    // Three beats over the photo, and the photographer's credit.
    expect(html.match(/class="ch-beat( on)?"/g)?.length).toBe(3);
    expect(html).toContain(esc(livingOf(whale).credit));
    // The AI director may file the line under another business; the whale stays.
    expect(mergeDirector(whale, { business: "hotel" }).layout).toBe("living");
    expect(livingOf(briefFromLine("Tiger safari lodge")).id).toBe("tiger");
    expect(livingOf(briefFromLine("Honey from our own bees")).id).toBe("bee");
  });

  it("gives every other business a place or trade that suits it", () => {
    const cafe = { ...briefFromLine("A coffee roaster and café in Lahore"), layout: "living" as const };
    expect(livingOf(cafe).id).toBe("coffee");
    const dentist = { ...briefFromLine("Family dentist in Karachi"), layout: "living" as const };
    expect(livingOf(dentist).id).toBe("clinic");
    // Every business that offers the layout has photos of its own first.
    for (const b of ["food", "hotel", "property", "fitness", "beauty", "trades", "school", "events", "photo", "pets", "consulting"]) {
      expect(layoutsFor(b, "website")).toContain("living");
      expect(LIVING.some((x) => x.fits.includes(b)), b).toBe(true);
    }
    // "Next photo" turns through them.
    const next = nextLiving(cafe);
    expect(livingOf(next).id).not.toBe("coffee");
    expect(livingFor(cafe).length).toBeGreaterThan(3);
  });

  it("does not mistake everyday words for animals", () => {
    for (const line of ["Hot dog stand in Lahore", "Office space to rent in Islamabad", "Cricket bat shop in Sialkot", "A bakery in Karachi"]) {
      expect(namesLiving(line), line).toBe(false);
    }
  });

  it("only takes over the opening in the Living layout, and keeps the owner's own living photo", () => {
    const s = briefFromLine("A bakery in Karachi");
    expect(heroOf(s, "cinema")).toBe(s.media.hero);
    expect(heroOf(s, "living").kind).toBe("living");
    const own = { ...s, media: { ...s.media, hero: { kind: "living" as const, src: "/x.webp", depth: "/x-d.webp", alt: "Mine" } } };
    expect(heroOf(own, "living")).toBe(own.media.hero);
  });
});
