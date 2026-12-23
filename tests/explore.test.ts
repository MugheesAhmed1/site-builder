import { describe, expect, it, vi } from "vitest";
import { FORMS } from "@/engine/runtime/forms";
import { SPOTS, colorways, exploreOf } from "@/engine/explore";
import { renderSite } from "@/engine/render";
import { LAYOUT_IDS } from "@/engine/layouts";
import { filmSite } from "@/lib/film-site";
import { renamed } from "@/lib/rename";
import { FILMS } from "@/lib/prompt-films";
import type { SiteSpec } from "@/engine/types";

// These tests cover sites with no library film (the 3D opening, the person's own media); the
// filmed library has its own tests in film-library.test.ts.
vi.mock("@/lib/film-library.json", () => ({ default: { films: {} } }));

// The interactive 3D layer: every site's subject can be turned, opened up and explored in the 3D
// explorer section, its numbered parts named in words that match the pins on the 3D subject.

const html = (s: SiteSpec) => renderSite(s, { runtime: "/r.js" });
const count = (h: string, re: RegExp) => (h.match(re) ?? []).length;

describe("3D explorer", () => {
  it("names three parts for every subject we build, and each sits on its own part", () => {
    for (const id of Object.keys(FORMS).filter((x) => x !== "any")) {
      expect(SPOTS[id], id).toBeDefined();
      const spots = FORMS[id]().parts.map((p) => p.spot).filter((n): n is number => !!n);
      expect([...spots].sort(), id).toEqual([1, 2, 3]);
    }
    // Every film's subject has a form, and the words for its parts.
    for (const f of FILMS.filter((x) => x.id !== "craft")) expect(FORMS[f.id], f.id).toBeDefined();
  });

  it("is on every new site, in every layout, with its parts, pins and colourways", () => {
    for (const idea of ["A sneaker brand for runners", "A dental clinic in Karachi", "Ember Beans, a coffee roaster in Lahore", "A law firm in London"]) {
      const base = filmSite(idea);
      expect(base.explore?.spots).toHaveLength(3);
      for (const layout of LAYOUT_IDS) {
        const h = html({ ...base, layout });
        expect(h, `${idea} ${layout}`).toContain('id="explore"');
        expect(h).toContain(`data-explore="${base.studio}"`);
        expect(count(h, /class="ex-go"/g)).toBe(3);
        expect(count(h, /class="ex-pin"/g)).toBe(3);
        expect(count(h, /role="radio"/g)).toBe(4);
        expect(h).toMatch(/<h3><button type="button" class="ex-go"/);
        expect(h).not.toMatch(/undefined|NaN|\[object/);
      }
    }
  });

  it("gives sites saved before it their words, and keeps the person's own", () => {
    const base = filmSite("A candle shop in Lisbon");
    const old = { ...base, explore: undefined };
    expect(exploreOf(old).spots.map((x) => x.title)).toEqual(SPOTS.candle.map((x) => x[0]));
    const own = { ...base, explore: { ...base.explore!, spots: [{ title: "Our wick", body: "Cotton, trimmed by hand." }] } };
    expect(html(own)).toContain("Our wick");
    // A subject with no named parts uses the site's own services.
    const plain = { ...base, studio: "any", explore: undefined };
    expect(exploreOf(plain).spots[0].title).toBe(base.features.items[0].title);
  });

  it("needs a subject: ours or the person's own model", () => {
    const base = filmSite("A florist in Paris");
    expect(html({ ...base, studio: undefined })).not.toContain('id="explore"');
    const own = html({ ...base, studio: undefined, model: { src: "/models/vase.glb", name: "vase" } });
    expect(own).toContain('id="explore"');
    expect(own).toContain('data-model="/models/vase.glb"');
    // The opening plays the model too, and a file kept in the browser waits for the builder's hand-over.
    expect(own).toMatch(/data-studio="any" data-model="\/models\/vase\.glb"/);
    const local = html({ ...base, model: { src: "local:abc123", name: "vase" } });
    expect(local).toContain('data-model="" data-local="abc123"');
    // The person can take it off.
    expect(html({ ...base, sections: ["intro", "cta"] })).not.toContain('id="explore"');
  });

  it("offers colourways from the site's own accent", () => {
    for (const accent of ["#D9A35B", "#FFFFFF", "#1B1B1B", "#3DF5FF"]) {
      const c = colorways(accent);
      expect(c).toHaveLength(4);
      expect(c[0]).toBe(accent);
      for (const x of c) expect(x).toMatch(/^#[0-9a-f]{6}$/i);
      expect(new Set(c).size).toBe(4);
    }
    expect(colorways("tomato")).toEqual([]);
  });

  it("keeps the model when the business is renamed", () => {
    const base = { ...filmSite("Ember Beans, a coffee roaster"), model: { src: "local:x", name: "Ember Beans cup" } };
    const next = renamed(base, "Ember Beans", "Copper Kettle");
    expect(next.model).toEqual(base.model);
    expect(next.explore!.sub).toContain("Copper Kettle");
  });
});

describe("tilting cards", () => {
  it("lean in 3D on the services grid and the contact card", () => {
    const s = filmSite("A coffee roaster in Lahore");
    const h = html({ ...s, layout: "film" });
    expect(count(h, /class="card[^"]*"[^>]*data-tilt="\d+(\.\d+)?"/g)).toBe(s.features.items.length);
    expect(h).toMatch(/class="cta-card" data-clip data-tilt="2\.5"/);
  });
});
