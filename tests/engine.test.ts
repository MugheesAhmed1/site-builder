import { describe, expect, it } from "vitest";
import { accentWords, briefFromLine, withDirection } from "@/engine/brief";
import { DIRECTION_IDS } from "@/engine/directions";
import { footageWords, searchWords, slotPrompt, withPhotos, withoutPhotos } from "@/engine/media";
import { LAYOUTS } from "@/engine/layouts";
import { renderSite, rich } from "@/engine/render";
import { filmSite } from "@/lib/film-site";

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

  it("asks for real photographs and can take them away", () => {
    const s = withPhotos(briefFromLine("A boutique hotel by the sea"));
    expect(s.media.hero.kind).toBe("image");
    expect(s.media.hero.kind === "image" && s.media.hero.src).toMatch(/^\/api\/image\?/);
    expect(slotPrompt(s, "hero")).toMatch(/No text, no letters, no logos, no watermark\.$/);
    expect(withoutPhotos(s).media.hero.kind).toBe("shader");
  });

  it("gives found photos short search words and credits them in the footer", () => {
    const s = withPhotos(briefFromLine("A dentist clinic in Islamabad"));
    expect(searchWords(s)).toBe("modern dental clinic");
    expect(s.media.hero.kind === "image" && new URL(s.media.hero.src, "http://x").searchParams.get("q")).toBe("modern dental clinic");
    const hero = { ...s.media.hero, credit: "Photo: Ana <b> (CC BY)", creditUrl: "https://example.org/p" } as typeof s.media.hero;
    const html = renderSite({ ...s, media: { ...s.media, hero } }, { runtime: "/engine/runtime.js" });
    expect(html).toContain('<span class="credits"><a href="https://example.org/p"');
    expect(html).toContain("Photo: Ana &lt;b&gt; (CC BY)");
  });

  it("renders the scroll clip section when the site has a second video, with footage words per business", () => {
    const s = { ...briefFromLine("A restaurant in Lahore"), sections: ["intro" as const, "film" as const] };
    expect(footageWords(s, 0)).toBe("chef cooking");
    expect(footageWords(s, 3)).toBe("chef cooking");
    expect(renderSite(s, { runtime: "/r.js" })).not.toContain("data-vfilm");
    s.media.film = { kind: "video", src: "/api/video?file=x", alt: "x", credit: "Video: Ana on Pixabay", creditUrl: "https://pixabay.com/v/1" };
    const html = renderSite(s, { runtime: "/r.js", origin: "https://site.test" });
    expect(html).toContain('data-film="https://site.test/api/video?file=x"');
    expect(html.match(/class="vf-beat"/g)).toHaveLength(3);
    expect(html).toContain("Video: Ana on Pixabay");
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

  it("renders the film opening whole with any media: one headline, every link lands, no id twice", () => {
    const img = (src: string) => ({ kind: "image" as const, src, alt: "a", credit: "Photo: A", creditUrl: "#" });
    const clip = { kind: "video" as const, src: "/clip.mp4", alt: "a", credit: "Video: A on Pixabay", creditUrl: "#" };
    for (const base of [briefFromLine("A boutique hotel by the sea in Cape Town"), filmSite("A cold-pressed juice brand in Lahore")])
      for (const hero of [clip, img("/a.jpg"), { kind: "shader" as const, preset: "rays" as const }]) {
        const s = { ...base, media: { hero, feature: img("/b.jpg"), gallery: [img("/c.jpg"), img("/d.jpg"), img("/e.jpg")], film: clip, scenes: [null, clip, img("/f.jpg")] } };
        const html = renderSite(s, { runtime: "/r.js" });
        expect(html).toContain('data-layout="film"');
        expect(html.match(/<h1[\s>]/g)).toHaveLength(1);
        expect(html.match(/class="media fm-shot/g)).toHaveLength(3);
        expect(html).not.toMatch(/undefined|NaN|\[object/);
        const ids = [...html.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]);
        expect(new Set(ids).size).toBe(ids.length);
        for (const [, href] of html.matchAll(/href="#([^"]*)"/g)) expect(href === "" || ids.includes(href)).toBe(true);
        // Each section is on the page, in its order.
        const order = LAYOUTS.film.sections.map((x) => ({ intro: 'id="intro"', film: "data-vfilm", bento: 'class="bento"', rows: 'class="rows"', sticky: "data-sticky", gallery: "data-hscroll", process: 'id="process"', stats: 'id="numbers"', quote: 'id="voices"', faq: 'id="faq"', cta: 'id="contact"', marquee: 'class="marquee"' })[x]);
        const at = order.map((m) => html.indexOf(m, html.indexOf("</header>")));
        expect(at.every((x) => x > 0)).toBe(true);
        expect([...at].sort((a, b) => a - b)).toEqual(at);
      }
  });
});
