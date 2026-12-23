import { describe, expect, it, vi } from "vitest";
import { accentWords, briefFromLine, withDirection } from "@/engine/brief";
import { DIRECTION_IDS } from "@/engine/directions";
import { LAYOUTS, LAYOUT_IDS } from "@/engine/layouts";
import { renderSite, rich } from "@/engine/render";
import { filmSite } from "@/lib/film-site";

// These tests cover sites with no library film (the 3D opening, the person's own media); the
// filmed library has its own tests in film-library.test.ts.
vi.mock("@/lib/film-library.json", () => ({ default: { films: {} } }));

const LINES = ["A dentist clinic in Islamabad", "An AI startup that reads contracts", "A fire-cooked restaurant in Lahore", "Portfolio for a motion designer", "my bakery Crumb House in Lahore", "x"];

describe("engine", () => {
  it("writes a whole spec from one line, for any line", () => {
    for (const line of LINES) {
      const s = briefFromLine(line);
      expect(s.v).toBe(2);
      expect(s.brand.name.length).toBeGreaterThan(1);
      expect(s.hero.title).toMatch(/\*[^*]+\*/);
      expect(s.features.items.length).toBeGreaterThanOrEqual(3);
      expect(s.process.steps.length).toBeGreaterThanOrEqual(2);
      expect(s.stats).toHaveLength(3);
    }
  });

  it("reads the business, name and city", () => {
    expect(briefFromLine("A dentist clinic in Islamabad").business).toBe("dentist");
    expect(briefFromLine("A dentist clinic in Islamabad").city).toBe("Islamabad");
    expect(briefFromLine("my bakery Crumb House in Lahore").brand.name).toBe("Crumb House");
    expect(briefFromLine("Portfolio for a motion designer").kind).toBe("portfolio");
  });

  it("renders every direction without leaking markup from the words", () => {
    const s = briefFromLine("A dentist clinic in Islamabad");
    s.hero.sub = '<script>alert("x")</script>';
    for (const d of DIRECTION_IDS) {
      const html = renderSite(withDirection(s, d), { runtime: "/engine/runtime.js" });
      expect(html).toContain(`data-dir="${d}"`);
      expect(html).not.toContain('<script>alert("x")');
      expect(html).toContain("&lt;script&gt;");
      expect(html).toContain('<script src="/engine/runtime.js" defer></script>');
    }
  });

  it("turns *stars* into the accent face and nothing else", () => {
    expect(rich("Smile *with care*")).toBe('Smile <em class="acc">with care</em>');
    expect(rich("<b>*x*</b>")).toBe('&lt;b&gt;<em class="acc">x</em>&lt;/b&gt;');
    expect(accentWords("Gentle dentistry, clear prices")).toBe("Gentle dentistry, clear *prices*");
  });

  it("fetches nothing: a new site wears only light backdrops, a different one in each scene", () => {
    const s = filmSite("A cold-pressed juice brand in Lahore");
    expect(s.media.hero.kind).toBe("shader");
    expect(s.media.gallery).toHaveLength(0);
    expect(s.shoot?.stills).toHaveLength(3);
    const html = renderSite(s, { runtime: "/r.js" });
    expect(html).not.toMatch(/\/api\/(image|video)|pexels|pixabay|openverse/i);
    const shots = [...html.matchAll(/class="media fm-shot fm-s\d"[^>]*><canvas data-backdrop="(\w+)"/g)].map((m) => m[1]);
    expect(shots).toHaveLength(3);
    expect(new Set(shots).size).toBe(3);
  });

  it("films the subject in 3D until the person adds a film of their own", () => {
    const s = filmSite("A specialty coffee roaster in Karachi");
    expect(s.studio).toBe("coffee");
    expect(renderSite(s, { runtime: "/r.js" })).toContain('data-studio="coffee"');
    // Off when the person turns it off, or once scene 1 has their own media.
    expect(renderSite({ ...s, studioOff: true }, { runtime: "/r.js" })).not.toContain("data-studio");
    const own = { ...s, media: { ...s.media, hero: { kind: "video" as const, src: "local:a", alt: "cup" } } };
    expect(renderSite(own, { runtime: "/r.js" })).not.toContain("data-studio");
  });

  it("plays the person's own files: kept in the browser until the download names them", () => {
    const base = filmSite("A boutique hotel by the sea in Cape Town");
    const video = { kind: "video" as const, src: "local:v1", alt: "Sea" };
    const scene = { kind: "scene" as const, src: "local:s1", alt: "Sea in 3D" };
    const one = renderSite({ ...base, media: { ...base.media, hero: video } }, { runtime: "/r.js" });
    // One clip plays through the whole film: one shot, not three copies.
    expect(one.match(/class="media fm-shot/g)).toHaveLength(1);
    expect(one).toMatch(/<video data-local="v1" autoplay muted loop playsinline/);
    const three = renderSite({ ...base, media: { ...base.media, hero: video, scenes: [null, scene, null] } }, { runtime: "/r.js" });
    expect(three).toMatch(/<iframe class="scene3d" data-local="s1"[^>]*sandbox="allow-scripts"/);
    const shipped = renderSite({ ...base, media: { ...base.media, hero: video, scenes: [null, scene, null] } }, { runtime: "./runtime.js", mapSrc: (s) => ({ "local:v1": "./videos/scene-1.mp4", "local:s1": "./scenes/scene-2.html" })[s] ?? s });
    expect(shipped).toContain('<video src="./videos/scene-1.mp4"');
    expect(shipped).toContain('<iframe class="scene3d" src="./scenes/scene-2.html"');
    expect(shipped).not.toContain("data-local");
  });

  it("renders the scroll clip section only once the person adds its video", () => {
    const s = { ...briefFromLine("A restaurant in Lahore"), sections: ["intro" as const, "film" as const] };
    expect(renderSite(s, { runtime: "/r.js" })).not.toContain("data-vfilm");
    s.media.film = { kind: "video", src: "/clip.mp4", alt: "x" };
    const html = renderSite(s, { runtime: "/r.js", origin: "https://site.test" });
    expect(html).toContain('data-film="https://site.test/clip.mp4"');
    expect(html.match(/class="vf-beat"/g)).toHaveLength(3);
    s.media.film = { kind: "video", src: "local:f1", alt: "x" };
    expect(renderSite(s, { runtime: "/r.js" })).toContain('data-film="" data-local="f1"');
  });

  it("keeps every opening headline whole: no block element is left open inside it", () => {
    const s = briefFromLine("A startup that reads contracts");
    for (const d of DIRECTION_IDS)
      for (const hero of [{ kind: "shader" as const, preset: "rays" as const }, { kind: "image" as const, src: "/a.jpg", alt: "a" }]) {
        const html = renderSite({ ...withDirection(s, d), media: { ...withDirection(s, d).media, hero } }, { runtime: "/engine/runtime.js" });
        const h1 = html.slice(html.indexOf("<h1"), html.indexOf("</h1>"));
        // A <div> inside the headline's spans would swallow the rest of it (the HTML parser
        // ignores </span> while a div is open), as it once did in the kinetic opening.
        expect(h1).not.toContain("<div");
      }
  });

  it("renders the film opening whole with any media in every layout: one headline, every link lands, no id twice", () => {
    const img = (src: string) => ({ kind: "image" as const, src, alt: "a" });
    const clip = { kind: "video" as const, src: "/clip.mp4", alt: "a" };
    for (const base of [briefFromLine("A boutique hotel by the sea in Cape Town"), filmSite("A cold-pressed juice brand in Lahore")])
      for (const hero of [clip, img("/a.jpg"), { kind: "shader" as const, preset: "rays" as const }])
      for (const layout of LAYOUT_IDS) {
        const s = { ...base, layout, media: { hero, feature: img("/b.jpg"), gallery: [img("/c.jpg"), img("/d.jpg"), img("/e.jpg")], film: clip, scenes: [null, { ...clip }, img("/f.jpg")] } };
        const html = renderSite(s, { runtime: "/r.js" });
        expect(html).toContain(`data-layout="${layout}"`);
        expect(html).toContain(`data-frames="${LAYOUTS[layout].frames}"`);
        expect(html.match(/<h1[\s>]/g)).toHaveLength(1);
        expect(html.match(/class="media fm-shot/g)).toHaveLength(3);
        expect(html).not.toMatch(/undefined|NaN|\[object/);
        const ids = [...html.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]);
        expect(new Set(ids).size).toBe(ids.length);
        for (const [, href] of html.matchAll(/href="#([^"]*)"/g)) expect(href === "" || ids.includes(href)).toBe(true);
        // Each section is on the page, in its order.
        const order = LAYOUTS[layout].sections.filter((x) => x !== "explore" || !!base.studio).map((x) => ({ intro: 'id="intro"', explore: 'id="explore"', film: "data-vfilm", bento: 'class="bento"', rows: 'class="rows"', sticky: "data-sticky", gallery: "data-hscroll", process: 'id="process"', stats: 'id="numbers"', quote: 'id="voices"', faq: 'id="faq"', cta: 'id="contact"', marquee: 'class="marquee"', stack: 'class="stk"', panels: 'data-panels', menu: 'class="mn"', timeline: 'data-tl', band: 'class="band"' })[x]);
        const at = order.map((m) => html.indexOf(m, html.indexOf("</header>")));
        expect(at.every((x) => x > 0)).toBe(true);
        expect([...at].sort((a, b) => a - b)).toEqual(at);
      }
  });
});
