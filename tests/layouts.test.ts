import { describe, expect, it, vi } from "vitest";
import { LAYOUTS, LAYOUT_IDS, fitsFor, pickLayout, shapeOf } from "@/engine/layouts";
import { renderSite } from "@/engine/render";
import { filmSite } from "@/lib/film-site";
import { FILMS } from "@/lib/prompt-films";
import type { Media, SiteSpec } from "@/engine/types";
import { SECTION_NAMES } from "@/engine/layouts";
import { art, ART_KINDS } from "@/engine/art";

// These tests cover sites with no library film (the 3D opening, the person's own media); the
// filmed library has its own tests in film-library.test.ts.
vi.mock("@/lib/film-library.json", () => ({ default: { films: {} } }));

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
  it("offers at least fifteen layouts, each its own page: opening, frame, chrome and sections", () => {
    expect(LAYOUT_IDS.length).toBeGreaterThanOrEqual(15);
    expect(new Set(LAYOUT_IDS.map((id) => LAYOUTS[id].name)).size).toBe(LAYOUT_IDS.length);
    const base = filmSite("Kinetic running shoes");
    const signature = (id: string) => {
      const html = renderSite({ ...base, layout: id as SiteSpec["layout"] }, { runtime: "/r.js" });
      const hero = html.slice(html.indexOf('<section class="hero'), html.indexOf("</section>", html.indexOf('<section class="hero')));
      // What the opening adds round the film (its own elements), and the sections after it.
      const chrome = [...hero.matchAll(/class="((?:sp|lt|fd|bt|sl|sb|gd|cn|cs|pt|hz|ar|ed)-[a-z-]+)/g)].map((m) => m[1]).join(" ");
      return `${LAYOUTS[id as keyof typeof LAYOUTS].frames}|${chrome}|${LAYOUTS[id as keyof typeof LAYOUTS].sections.join(",")}`;
    };
    const all = LAYOUT_IDS.map(signature);
    expect(new Set(all).size).toBe(LAYOUT_IDS.length);
    // Every layout but the plain film brings something of its own round the film, or a frame.
    for (const [i, id] of LAYOUT_IDS.entries()) if (id !== "film" && id !== "rail") expect(all[i].split("|")[1] + LAYOUTS[id].frames, id).toMatch(/-|F/);
  });

  it("spreads businesses over every layout", () => {
    const ideas = [
      "Ember Roasters, specialty coffee in Lahore", "Kinetic running shoes", "Salt and Cedar boutique hotel", "Voltra electric car dealership",
      "Clearview Dental clinic", "Ironside boxing gym", "Morrow sourdough bakery", "Ledgerline finance software for startups",
      "Petalwick candles", "Mara Lind wedding photographer", "Nightjar cocktail bar", "Haven therapy clinic", "Koji omakase sushi", "Citrine juice bar",
      "Atlas pet grooming", "Bloom flower shop", "Signal AI agents for support", "Northbound architecture studio", "Halden residences real estate",
      "Ridgeback construction", "Sable clothing label", "Orbit headphones", "Still Water yoga", "Tidepool crypto exchange", "Morrow pizza",
      "Golden hive honey", "Verde tea house", "Lumen skincare", "Atelier pottery craft", "Brightpath tutoring school", "Echo recording studio music",
    ];
    const used = new Set(ideas.flatMap((i) => [0, 1, 2].map((turn) => filmSite(i, turn).layout)));
    expect(used.size).toBeGreaterThanOrEqual(15);
  });

  it("gives every subject at least four layouts", () => {
    for (const f of FILMS) expect(LAYOUT_IDS.filter((id) => LAYOUTS[id].subjects.includes(f.id)).length, f.id).toBeGreaterThanOrEqual(4);
  });

  it("names every section the maker can add", () => {
    for (const id of LAYOUT_IDS) for (const x of LAYOUTS[id].sections) expect(SECTION_NAMES[x], `${id} ${x}`).toBeTruthy();
  });

  it("gives phones a menu with every link of the nav", () => {
    const s = filmSite("Morrow sourdough bakery in Leeds");
    for (const layout of LAYOUT_IDS) {
      const html = renderSite({ ...s, layout }, { runtime: "/r.js" });
      expect(html).toContain('aria-controls="nav-sheet"');
      const sheet = html.slice(html.indexOf('id="nav-sheet"'), html.indexOf("</div>", html.indexOf('id="nav-sheet"')));
      for (const l of s.nav.links) expect(sheet).toContain(l);
      expect(sheet).toContain('href="#contact"');
    }
  });

  it("draws generative art the same way every time, different for each card", () => {
    expect(art(42, "rings")).toBe(art(42, "rings"));
    expect(art(42, "rings")).not.toBe(art(43, "rings"));
    for (const k of ART_KINDS) {
      const a = art(7, k);
      expect(a).toContain(`art-${k}`);
      expect(a).not.toMatch(/NaN|undefined/);
    }
  });
});
