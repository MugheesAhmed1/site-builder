import { describe, expect, it } from "vitest";
import { accentWords, briefFromLine, withDirection } from "@/engine/brief";
import { mergeDirector } from "@/engine/director";
import { DIRECTION_IDS } from "@/engine/directions";
import { footageWords, searchWords, slotPrompt, withPhotos, withoutPhotos } from "@/engine/media";
import { LAYOUTS, LAYOUT_IDS, flatLayoutFor, layoutFor, layoutsFor } from "@/engine/layouts";
import { CHARACTERS, MASCOT, castFor, nextStar, starOf } from "@/engine/cast";
import { SAMPLE_SPEC, mascotPrompt, normalizeSpec } from "@/engine/sculpt";
import { buildSculpt } from "@/engine/runtime/sculpt";
import { Box3, Vector3 } from "three";
import type { SiteSpec } from "@/engine/types";
import { layoutOf, renderSite, rich } from "@/engine/render";
import { OBJECTS, nextObject, objectsFor, withObject } from "@/engine/objects";
import { existsSync } from "node:fs";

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

  it("keeps the rules where the AI answer is missing or wrong", () => {
    const base = briefFromLine("A dentist clinic in Islamabad");
    const merged = mergeDirector(base, {
      direction: "nope",
      business: "spaceship",
      name: "Pearl Dental — Studio",
      hero: { title: "Smiles, *without the fear*", sub: "<img src=x onerror=alert(1)>Calm care." },
      stats: [{ value: "4.9★", label: "Rating" }, { value: "12", label: "Treatments" }],
      features: { items: [{ title: "One" }] },
    });
    expect(merged.direction).toBe(base.direction);
    expect(merged.business).toBe("dentist");
    expect(merged.brand.name).toBe("Pearl Dental , Studio");
    expect(merged.hero.title).toBe("Smiles, *without the fear*");
    expect(merged.hero.sub).toBe("Calm care.");
    expect(merged.stats).toEqual(base.stats); // invented or partial stats are refused
    expect(merged.features.items).toEqual(base.features.items);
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

  it("opens on a 3D object that suits the business, and every object file exists", () => {
    for (const o of OBJECTS) expect(existsSync("public" + o.src), o.src).toBe(true);
    const shop = withObject(briefFromLine("A sneaker shop in Lahore"));
    expect(shop.media.hero.kind === "model" && shop.media.hero.id).toBe("shoe-sneaker-001");
    expect(nextObject(shop).media.hero).not.toEqual(shop.media.hero);
    expect(objectsFor(shop).length).toBeGreaterThan(3);
    const html = renderSite(withDirection(shop, "nocturne"), { runtime: "/engine/runtime.js" });
    expect(html).toContain('data-model="/assets/3d/product/shoe-sneaker-001.glb"');
    expect(html).toContain('data-frame="center"');
    expect(html).toContain("3D: Shopify (CC BY 4.0)");
  });

  it("renders a scroll film when the site has one, with footage words per business", () => {
    const s = { ...briefFromLine("A restaurant in Lahore"), layout: "cinema" as const };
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

  it("renders all 14 layouts whole: one headline, every link lands, no id twice", () => {
    expect(LAYOUT_IDS.length).toBeGreaterThanOrEqual(14);
    const base = briefFromLine("A boutique hotel by the sea in Cape Town");
    const img = (src: string) => ({ kind: "image" as const, src, alt: "a", credit: "Photo: A", creditUrl: "#" });
    const clip = { kind: "video" as const, src: "/clip.mp4", alt: "a", credit: "Video: A on Pixabay", creditUrl: "#" };
    for (const layout of LAYOUT_IDS)
      for (const hero of [clip, img("/a.jpg"), { kind: "shader" as const, preset: "rays" as const }]) {
        const s = { ...base, layout, media: { hero, feature: img("/b.jpg"), gallery: [img("/c.jpg"), img("/d.jpg"), img("/e.jpg")], film: clip } };
        const html = renderSite(s, { runtime: "/r.js" });
        expect(html).toContain(`data-layout="${layout}"`);
        expect(html.match(/<h1[\s>]/g)).toHaveLength(1);
        expect(html.slice(html.indexOf("<h1"), html.indexOf("</h1>"))).not.toContain("<div");
        expect(html).not.toMatch(/undefined|NaN|\[object/);
        const ids = [...html.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]);
        expect(new Set(ids).size).toBe(ids.length);
        for (const [, href] of html.matchAll(/href="#([^"]*)"/g)) expect(href === "" || ids.includes(href)).toBe(true);
        // Each section the layout lists is on the page, in its order.
        const order = LAYOUTS[layout].sections.map((x) => ({ intro: 'id="intro"', film: "data-vfilm", bento: 'class="bento"', rows: 'class="rows"', sticky: "data-sticky", gallery: "data-hscroll", process: 'id="process"', stats: 'id="numbers"', quote: 'id="voices"', faq: 'id="faq"', cta: 'id="contact"', finale: 'id="contact"', marquee: 'class="marquee"' })[x]);
        const at = order.map((m) => html.indexOf(m, html.indexOf("</header>")));
        expect(at.every((x) => x > 0)).toBe(true);
        expect([...at].sort((a, b) => a - b)).toEqual(at);
      }
  });

  it("gives two sites for the same trade different layouts, and keeps a chosen one", () => {
    const lines = ["Sweet bakery in Lahore", "A sourdough bakery in Karachi", "Family bakery and cafe", "Cupcake bakery for parties", "Bakery with vegan cakes", "Old town bakery in Multan"];
    const seen = new Set(lines.map((l) => briefFromLine(l).layout));
    expect(seen.size).toBeGreaterThanOrEqual(3);
    expect(layoutFor("food", "website", 0)).toBe("portal");
    const s = { ...briefFromLine("A dentist clinic in Islamabad"), layout: "ticker" as const };
    expect(layoutOf(withDirection(s, "studio"))).toBe("ticker");
    // A saved site from before layouts still opens on one that suits it.
    const { layout: _gone, ...old } = s;
    void _gone;
    expect(LAYOUT_IDS).toContain(layoutOf(old));
    // The AI moving the site to another business moves it to a layout that suits that business.
    const merged = mergeDirector(briefFromLine("A dentist clinic in Islamabad"), { business: "fitness" });
    expect(layoutsFor("fitness", "website")).toContain(merged.layout);
  });

  it("builds a 3D layout around one model that moves section by section", () => {
    for (const line of ["A robotics startup in Lahore", "Sneaker shop in Karachi", "Wedding planners in Dubai", "A school in Karachi"])
      for (const layout of ["stage", "orbit"] as const) {
        const s = { ...briefFromLine(line), layout };
        const star = starOf(s);
        const html = renderSite(s, { runtime: "/r.js" });
        // One model on one canvas, behind the words and in front of the background.
        expect(html.match(/<canvas class="stage3d"/g)).toHaveLength(1);
        expect(html).toContain(`data-stage="${layout}" data-model="${star.src}"`);
        // It waves in the opening, steps aside for the film, comes back for the call to action and
        // leaves before the footer.
        const poses = [...html.matchAll(/data-pose="([^"]+)"/g)].map((m) => m[1]);
        expect(poses[0]).toBe(layout === "orbit" ? "orbit-hero" : "hero");
        expect(poses).toContain(layout === "orbit" ? "orbit-cta" : "cta");
        expect(poses.at(-1)).toBe("away");
        expect(poses.length).toBe(LAYOUTS[layout].sections.filter((x) => x !== "film").length + 2); // no footage, no film
        if (layout === "orbit") expect(html).toContain('data-side="left"');
        // A download points the stage at its own copy of the model.
        const local = renderSite(s, { runtime: "./runtime.js", mapSrc: (x) => (x === star.src ? "./models/star.glb" : x) });
        expect(local).toContain('data-model="./models/star.glb"');
        expect(html).not.toMatch(/undefined|NaN|\[object/);
      }
    // Every model offered exists, and models that need credit get it on the page.
    for (const b of ["agency", "shop", "auto", "pets", "events", "food", "law", "nope"])
      for (const star of castFor({ business: b, kind: "website" })) expect(existsSync("public" + star.src), star.src).toBe(true);
    const fox = renderSite({ ...briefFromLine("Dog grooming in Lahore"), layout: "stage", star: "animal-fox-001" }, { runtime: "/r.js" });
    expect(fox).toContain("PixelMannen");
    // Next model walks the whole cast and comes back round.
    let s: SiteSpec = { ...briefFromLine("A robotics startup in Lahore"), layout: "stage" };
    const first = starOf(s).id;
    const seen = new Set<string>();
    for (let i = 0; i < castFor(s).length; i++) {
      seen.add(starOf(s).id);
      s = nextStar(s);
    }
    expect(seen.size).toBe(castFor(s).length);
    expect(starOf(s).id).toBe(first);
    expect(CHARACTERS.some((x) => x.id === starOf({ ...s, star: undefined }).id)).toBe(true);
    // Leaving a 3D layout lands on one without a model that suits the business.
    for (const b of ["shop", "agency", "fitness", "nope"]) expect(LAYOUTS[flatLayoutFor(b, "website", 3)].three).toBeUndefined();
  });

  it("puts an AI-sculpted mascot on stage, built and animated from its part tree", () => {
    // Whatever the AI answers is made safe: known shapes, colours, parents that exist, no loops.
    const raw = { subject: "x", parts: [{ id: "a", parent: "b", shape: "blob", size: [9, -1, "x"], material: "nope", color: "red" }, { id: "b", parent: "a", shape: "torus", arc: 180 }], materials: [{ id: "m", color: "#ABC" }] };
    const n = normalizeSpec(raw)!;
    expect(n.parts.map((p) => p.shape)).toEqual(["sphere", "torus"]);
    expect(n.parts[0].size.every((v) => v >= 0.01 && v <= 4)).toBe(true);
    expect(n.parts.filter((p) => p.parent).length).toBeLessThan(2);
    expect(n.parts[1].arc).toBe(180);
    expect(n.materials[0].color).toBe("#aabbcc");
    expect(normalizeSpec({ parts: [] })).toBeNull();
    // The slips a quick model makes are put right: a part left below the ground joins the body,
    // arms lean out and touch the body, and a mirrored arm whose twin was written out stops mirroring.
    const slips = normalizeSpec({
      materials: [{ id: "m", color: "#ffffff" }],
      parts: [
        { id: "body", shape: "capsule", size: [1, 1, 0.8], position: [0, 0.7, 0], role: "body" },
        { id: "belly", shape: "sphere", size: [0.6, 0.5, 0.5], position: [0, -0.1, 0.35] },
        { id: "arm", parent: "body", shape: "capsule", size: [0.2, 0.6, 0.2], position: [0.9, 0, 0], rotation: [0, 0, -25], role: "arm", mirror: true },
        { id: "arm2", parent: "body", shape: "capsule", size: [0.2, 0.6, 0.2], position: [-0.9, 0, 0], rotation: [0, 0, 20], role: "arm" },
      ],
    })!;
    const at = (id: string) => slips.parts.find((p) => p.id === id)!;
    expect(at("belly").parent).toBe("body");
    expect(at("arm").mirror).toBeUndefined();
    expect(at("arm").rotation![2]).toBe(25);
    expect(at("arm2").rotation![2]).toBe(-20);
    expect(at("arm").position[0]).toBeLessThan(0.6);
    expect(at("arm2").position[0]).toBeGreaterThan(-0.6);
    expect(mascotPrompt({ line: "A bakery", business: "food", name: "Bun", colors: { accent: "#ff0000", bg: "#000000", ink: "#ffffff" }, dark: true, turn: 1 })).toContain("animal");

    // Built in three.js: standing on the ground, about 2 tall, with idle, hello and yes, and every
    // track finds its part (arms turn at the shoulder, twins are named _m).
    const { scene, animations } = buildSculpt(SAMPLE_SPEC);
    scene.updateMatrixWorld(true);
    const box = new Box3().setFromObject(scene);
    expect(box.min.y).toBeCloseTo(0, 3);
    expect(box.getSize(new Vector3()).y).toBeGreaterThan(1.5);
    expect(animations.map((a) => a.name)).toEqual(["idle", "hello", "yes"]);
    for (const clip of animations) for (const t of clip.tracks) expect(scene.getObjectByName(t.name.split(".")[0]), t.name).toBeTruthy();
    expect(scene.getObjectByName("arm_m")).toBeTruthy();
    // A prop in one hand is not copied into the other.
    const held = buildSculpt({ ...SAMPLE_SPEC, parts: [...SAMPLE_SPEC.parts, { id: "cup", parent: "arm", shape: "cylinder", size: [0.1, 0.12, 0.1], position: [0, -0.3, 0.05], material: "accent", only: true }] }).scene;
    expect(held.getObjectByName("cup")).toBeTruthy();
    expect(held.getObjectByName("cup_m")).toBeUndefined();

    // On the page: the mascot leads the cast, its tree rides on the stage canvas, and a download
    // needs no model file for it.
    const s: SiteSpec = { ...briefFromLine("A robotics startup in Lahore"), layout: "stage", sculpt: SAMPLE_SPEC, star: MASCOT };
    expect(starOf(s).sculpt).toBe(SAMPLE_SPEC);
    expect(castFor(s)[0].id).toBe(MASCOT);
    expect(starOf(nextStar(s)).id).not.toBe(MASCOT);
    const html = renderSite(s, { runtime: "/r.js" });
    const attr = html.match(/data-sculpt="([^"]+)"/)![1].replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");
    expect(JSON.parse(attr)).toEqual(SAMPLE_SPEC);
    expect(html).toContain('data-anims="{&quot;idle&quot;:&quot;idle&quot;');
    // Without the mascot chosen, the library model stays.
    expect(starOf({ ...s, star: undefined }).id).not.toBe(MASCOT);
  });
});
