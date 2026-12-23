import { describe, expect, it, vi } from "vitest";
import { analyzeSeo } from "seord";
import { renderSite } from "@/engine/render";
import { auditHtml, fixSite, readPage, seoPass } from "@/engine/seo";
import { mentions, openingHours, robotsTxt, seoDescription, seoTitle, sitemapXml, structuredData, topicOf } from "@/engine/seo-head";
import type { SiteSpec } from "@/engine/types";
import { filmSite } from "@/lib/film-site";

// These tests cover sites with no library film (the 3D opening, the person's own media); the
// filmed library has its own tests in film-library.test.ts.
vi.mock("@/lib/film-library.json", () => ({ default: { films: {} } }));

// The SEO tool (engine/seo.ts, engine/seo-head.ts): every generated site leaves the pass with no
// section needing a fix, only the details the person alone knows (their address and real contact
// details). SEOrd (MIT, github.com/Bishwas-py/seord) checks the same pages as a second opinion.

const IDEAS = [
  "a cold-pressed juice bar in Lahore called Citrine",
  "portfolio for a product designer named Ines Kovac",
  "dental clinic in Austin",
  "website for my bakery",
  "an AI contract review SaaS",
  "I run a small family-owned pizza place in Brooklyn that does wood fired pies",
  "Luxury villas for rent on the Amalfi coast",
  "yoga studio",
  "A rooftop coffee bar in Lahore that turns into a jazz bar at night",
  "Portfolio for a wedding photographer in Istanbul",
  "An AI app that turns voice notes into meeting minutes",
  "something nice",
  "A boxing gym in Karachi with class bookings",
  "A crypto exchange for beginners, dark",
  "Luxury boutique hotel in Hunza, light and calm",
  "A specialty coffee roaster in Karachi",
  "hair salon called Velvet in Dubai",
  "law firm in Toronto for immigration",
  "vet clinic in Leeds",
  "plumber and electrician in Manchester",
  "real estate agency in Miami selling condos",
  "an online shop for handmade candles",
  "a nonprofit that plants trees in Kenya",
  "wedding planner in Lisbon",
  "a coding school for kids in Berlin",
  "car detailing service in Phoenix",
  "physiotherapy clinic in Sydney",
  "my startup Ledgerly, finance ops for small teams",
  "Electric sports cars",
  "x",
];

const sites = IDEAS.flatMap((idea) => [0, 1].map((turn) => ({ idea, turn, base: filmSite(idea, turn) })));
const html = (s: SiteSpec) => renderSite(s, { runtime: "/engine/runtime.js" });

describe("SEO pass", () => {
  it("leaves no section needing a fix, on every generated site", () => {
    for (const { idea, turn, base } of sites) {
      const { report } = seoPass(base);
      const warns = report.sections.flatMap((s) => s.checks.filter((c) => c.status === "warn").map((c) => `${idea} (${turn}) ${s.name}: ${c.label} — ${c.note}`));
      expect(warns).toEqual([]);
      expect(report.score).toBeGreaterThanOrEqual(95);
    }
  });

  it("writes a title and description in the lengths search results show, with the search phrase", () => {
    for (const { base } of sites) {
      const s = seoPass(base).spec;
      const t = seoTitle(s);
      const d = seoDescription(s);
      expect(t.length).toBeGreaterThanOrEqual(30);
      expect(t.length).toBeLessThanOrEqual(60);
      expect(d.length).toBeGreaterThanOrEqual(110);
      expect(d.length).toBeLessThanOrEqual(160);
      const topic = topicOf(s);
      if (topic) {
        expect(mentions(t, topic), `${t} / ${topic}`).toBe(true);
        expect(mentions(d, topic), `${d} / ${topic}`).toBe(true);
      }
      expect(d).not.toMatch(/\b(a|an) [A-Z][a-z]+ [a-z]+s\.|\s{2}|\.\./);
    }
  });

  it("reads what the business is from the line typed", () => {
    const topic = (q: string) => topicOf(filmSite(q));
    expect(topic("a cold-pressed juice bar in Lahore called Citrine")).toBe("cold-pressed juice bar");
    expect(topic("portfolio for a product designer named Ines Kovac")).toBe("product designer");
    expect(topic("dental clinic in Austin")).toBe("dental clinic");
    expect(topic("website for my bakery")).toBe("bakery");
    expect(topic("x")).not.toBe("x");
  });

  it("is idempotent and keeps the person's own words where they pass", () => {
    for (const { base } of sites.slice(0, 20)) {
      const once = fixSite(base).spec;
      expect(fixSite(once).fixes).toEqual([]);
      expect(once.hero.title).toBe(base.hero.title);
      expect(once.intro.title).toBe(base.intro.title);
    }
  });

  it("checks every section of the page and says what it fixed", () => {
    const { spec, report } = seoPass(filmSite("a cold-pressed juice bar in Lahore called Citrine"));
    const ids = report.sections.map((s) => s.id);
    for (const id of ["page", "nav", "top", "intro", "features", "process", "faq", "contact", "footer"]) expect(ids).toContain(id);
    // The opening names the business: its own sentence already does, or the line above the headline is fixed to.
    expect([spec.hero.eyebrow, spec.hero.sub].join(" ")).toMatch(/juice bar/i);
    expect(["pass", "fixed"]).toContain(report.sections.find((s) => s.id === "top")!.checks.find((c) => c.id === "topic")!.status);
    expect(spec.faq.length).toBeGreaterThanOrEqual(3);
    expect(spec.seo?.fixes?.length).toBeGreaterThan(0);
  });

  it("fixes empty headings, vague buttons and missing picture descriptions", () => {
    const s = filmSite("dental clinic in Austin");
    s.intro.title = "";
    s.hero.cta = "Click here";
    s.cta.button = "Learn more";
    s.nav.links[1] = "More";
    let n = 0;
    const photo = (alt: string) => ({ kind: "image" as const, src: `data:image/jpeg;base64,AAA${n++}`, alt });
    s.media.hero = photo(s.brand.name);
    s.media.gallery = [photo(s.brand.name), photo("IMG_2041.jpg"), photo(""), photo(s.brand.name)];
    const before = auditHtml(html(s), s);
    expect(before.counts.warn).toBeGreaterThan(0);
    const { spec, report } = seoPass(s);
    expect(report.counts.warn).toBe(0);
    expect(spec.intro.title).toBe(`About ${spec.brand.name}`);
    expect(spec.hero.cta).toBe("Book a check-up");
    expect(spec.cta.button).toBe("Book a check-up");
    expect(spec.nav.links[1]).toBe("Services");
    // One description per picture (a picture shown twice keeps its words).
    const bySrc = new Map(readPage(html(spec)).parts.flatMap((p) => p.images.map((i) => [i.src, i.alt ?? ""] as const)));
    const alts = [...bySrc.values()];
    expect(alts.length).toBeGreaterThanOrEqual(3);
    for (const a of alts) expect(a.length).toBeGreaterThan(10);
    expect(new Set(alts.map((a) => a.toLowerCase())).size).toBe(alts.length);
  });

  it("gives the page one h1, headings in order, and a heading for the numbers", () => {
    for (const { base } of sites.slice(0, 12)) {
      const page = readPage(html(seoPass({ ...base, sections: ["marquee", "intro", "bento", "stats", "process", "quote", "faq", "cta"] }).spec));
      const heads = page.parts.flatMap((p) => p.headings);
      expect(heads.filter((h) => h.level === 1)).toHaveLength(1);
      heads.reduce((prev, h) => (expect(h.level).toBeLessThanOrEqual(prev + 1), h.level), 1);
      expect(page.parts.find((p) => p.id === "numbers")!.headings[0].level).toBe(2);
    }
  });

  it("writes valid business data, with no placeholder contact details", () => {
    for (const { base } of sites) {
      const s = seoPass(base).spec;
      const page = readPage(html(s));
      expect(page.head.jsonld).toHaveLength(1);
      const data = JSON.parse(page.head.jsonld[0]);
      const json = JSON.stringify(data);
      expect(json).not.toMatch(/\+00 000|Main Street|hello@/);
      const types = data["@graph"].map((x: { "@type": string }) => x["@type"]);
      expect(types).toContain("WebSite");
      expect(types).toContain("FAQPage");
    }
    const juice = structuredData(filmSite("a cold-pressed juice bar in Lahore called Citrine"));
    expect((juice["@graph"] as { "@type": string }[])[0]["@type"]).toBe("FoodEstablishment");
    expect((structuredData(filmSite("portfolio for a product designer named Ines Kovac"))["@graph"] as { "@type": string }[])[0]["@type"]).toBe("Person");
  });

  it("uses the person's own contact details, address and settings once they add them", () => {
    const s = filmSite("hair salon called Velvet in Dubai");
    s.contact = { email: "book@velvet.ae", phone: "+971 4 555 0142", address: "12 Al Wasl Road, Dubai", hours: "Tue to Sun, 10am to 9pm" };
    s.seo = { url: "velvet.ae", title: "Velvet Hair Salon Dubai | Cuts, Colour and Bridal" };
    const { spec, report } = seoPass(s);
    const page = readPage(html(spec));
    expect(page.head.title).toBe("Velvet Hair Salon Dubai | Cuts, Colour and Bridal");
    expect(page.head.links.find((l) => l.rel === "canonical")?.href).toBe("https://velvet.ae/");
    expect(page.head.metas["og:url"]).toBe("https://velvet.ae/");
    const biz = JSON.parse(page.head.jsonld[0])["@graph"][0];
    expect(biz).toMatchObject({ "@type": "BeautySalon", telephone: "+971 4 555 0142", email: "book@velvet.ae", openingHours: "Tu-Su 10:00-21:00", url: "https://velvet.ae" });
    expect(biz.address).toMatchObject({ streetAddress: "12 Al Wasl Road, Dubai", addressLocality: "Dubai" });
    expect(report.counts.you).toBe(0);
    expect(report.counts.warn).toBe(0);
    expect(robotsTxt(spec)).toContain("Sitemap: https://velvet.ae/sitemap.xml");
    expect(sitemapXml(spec)).toContain("<loc>https://velvet.ae/</loc>");
  });

  it("reads opening hours as people write them", () => {
    expect(openingHours("Mon to Sat, 9am to 7pm")).toBe("Mo-Sa 09:00-19:00");
    expect(openingHours("Daily 8:30am - 11pm")).toBe("Mo-Su 08:30-23:00");
    expect(openingHours("Monday–Friday 09:00–17:30")).toBe("Mo-Fr 09:00-17:30");
    expect(openingHours("By appointment")).toBe("");
    expect(robotsTxt(filmSite("yoga studio"))).toBe("User-agent: *\nAllow: /\n");
    expect(sitemapXml(filmSite("yoga studio"))).toBe("");
  });
});

describe("SEOrd's second opinion", () => {
  // SEOrd is built for articles; these are its rules that apply to a one-page site.
  const RULES = ["title-length", "title-keyword", "meta-description-length", "headings-presence", "heading-single-h1", "heading-h2-presence", "heading-h3-presence", "keyword-presence"];
  it("finds the title, description and headings of every site good", () => {
    for (const { idea, base } of sites) {
      const s = seoPass(base).spec;
      const page = html(s);
      const topic = topicOf(s);
      if (!topic) continue;
      const body = /<main>([\s\S]*)<\/main>/.exec(page)![1];
      const r = analyzeSeo({ title: seoTitle(s), htmlText: body, keyword: topic.toLowerCase(), subKeywords: [], metaDescription: seoDescription(s) });
      const bad = r.rules.filter((x) => RULES.includes(x.id) && x.status !== "good").map((x) => `${idea}: ${x.id} — ${x.message}`);
      expect(bad).toEqual([]);
    }
  });
});
