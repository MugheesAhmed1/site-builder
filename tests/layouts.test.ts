import { describe, expect, it } from "vitest";
import { LAYOUTS, LAYOUT_IDS, fitsFor, pickLayout, shapeOf } from "@/engine/layouts";
import { renderSite } from "@/engine/render";
import { filmSite } from "@/lib/film-site";
import { FILMS } from "@/lib/prompt-films";
import type { Media, SiteSpec } from "@/engine/types";

// Sites differ in structure: the layout is picked by the subject and by the shape of the person's
// own media, so the frame fits what fills it.

const withHero = (s: SiteSpec, hero: Media): SiteSpec => ({ ...s, media: { ...s.media, hero } });

describe("layouts", () => {
  it("gives every film subject at least two layouts to choose from", () => {
    for (const f of FILMS) expect(LAYOUT_IDS.filter((id) => LAYOUTS[id].subjects.includes(f.id)).length, f.id).toBeGreaterThanOrEqual(2);
  });

  it("builds different businesses on different layouts", () => {
    const ideas = [
      "Ember Roasters, specialty coffee in Lahore", "Kinetic running shoes", "Salt and Cedar boutique hotel", "Voltra electric car dealership",
      "Clearview Dental clinic", "Ironside boxing gym", "Morrow sourdough bakery", "Ledgerline finance software for startups",
      "Petalwick candles", "Mara Lind wedding photographer", "Nightjar cocktail bar", "Haven therapy clinic",
    ];
    const used = new Set(ideas.map((i) => filmSite(i).layout));
    expect(used.size).toBeGreaterThanOrEqual(6);
  });

  it("fits the frame to the person's own media", () => {
    const base = filmSite("Kinetic running shoes");
    const tall = withHero(base, { kind: "video", src: "local:a", alt: "a", aspect: 9 / 16 });
    expect(shapeOf(tall.media.hero)).toBe("tall");
    for (const seed of [0, 1, 2, 3]) expect(LAYOUTS[pickLayout({ ...tall, seed })].shapes).toContain("tall");
    const wide = withHero(filmSite("Voltra electric car dealership"), { kind: "video", src: "local:b", alt: "b", aspect: 2.39 });
    expect(fitsFor(wide)[0]).toBe("cinema");
    const scene = withHero(filmSite("Clearview Dental clinic"), { kind: "scene", src: "local:c", alt: "c" });
    for (const id of fitsFor(scene)) expect(LAYOUTS[id].shapes).toContain("scene");
  });

  it("moves on to another suitable layout on Rewrite", () => {
    const seen = new Set([0, 1, 2, 3, 4, 5].map((turn) => filmSite("A specialty coffee roaster in Karachi", turn).layout));
    expect(seen.size).toBeGreaterThan(1);
  });

  it("marks framed scenes and the frame box for the runtime", () => {
    for (const layout of LAYOUT_IDS) {
      const html = renderSite({ ...filmSite("Kinetic running shoes"), layout }, { runtime: "/r.js" });
      expect(html).toContain(`data-frames="${LAYOUTS[layout].frames}"`);
      expect(html).toContain('class="fm-box"');
      expect(html).toMatch(/data-place="[-\d.,]+"/);
    }
  });
});
