import { afterEach, describe, expect, it, vi } from "vitest";
import { EMPTY_BRIEF, FEATURES, INDUSTRIES, THEMES, briefLines, briefReady, briefToIdea, cleanBrief, type Brief } from "@/lib/brief-form";
import { folderFor } from "@/lib/prompt-writer";
import { readIdea } from "@/lib/prompt-film-writer";
import { writerUser } from "@/lib/prompt-gemini";
import { filmSite } from "@/lib/film-site";
import { seoPass } from "@/engine/seo";
import { POST } from "@/app/api/prompt/route";

const PIZZA: Brief = {
  ...EMPTY_BRIEF,
  name: "Ember & Ash",
  industry: "restaurant",
  kind: "wood-fired pizzeria",
  city: "Karachi",
  offer: "Neapolitan pizzas from a 450°C oven and natural wines",
  features: ["menu", "booking", "map"],
  theme: "dark",
  colours: "charcoal and ember orange",
  notes: "No stock photos",
};

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("brief form", () => {
  it("keeps only known fields and ids, trimmed to their limits", () => {
    const b = cleanBrief({ name: "  Ember   &  Ash ", industry: "nope", theme: "dark", features: ["menu", "menu", "hack", 3], offer: "x".repeat(5000), extra: "<script>" });
    expect(b.name).toBe("Ember & Ash");
    expect(b.industry).toBe("");
    expect(b.theme).toBe("dark");
    expect(b.features).toEqual(["menu"]);
    expect(b.offer.length).toBe(700);
    expect(Object.keys(b)).toEqual(Object.keys(EMPTY_BRIEF));
    expect(cleanBrief(null)).toEqual(EMPTY_BRIEF);
  });

  it("needs an industry and a few words before writing", () => {
    expect(briefReady(EMPTY_BRIEF)).toBe(false);
    expect(briefReady({ ...EMPTY_BRIEF, industry: "dental" })).toBe(false);
    expect(briefReady({ ...EMPTY_BRIEF, industry: "dental", offer: "Implants and whitening" })).toBe(true);
  });

  it("turns the brief into one idea line our engine reads right", () => {
    const idea = briefToIdea(PIZZA);
    expect(idea).toMatch(/^A wood-fired pizzeria in Karachi called Ember & Ash/);
    expect(folderFor(idea)).toBe("restaurant-food");
    const r = readIdea(idea);
    expect(r.intents).toEqual(expect.arrayContaining(["menu", "booking", "map"]));
    expect(r.styles).toContain("dark");
  });

  it("builds the site under the name the person typed, with no stray brackets", () => {
    const briefs: Brief[] = [
      { ...EMPTY_BRIEF, name: "Upstairs", industry: "cafe", kind: "rooftop coffee bar that turns into a jazz bar at night", city: "Lahore", offer: "Pour-overs by day, live jazz from 9 pm." },
      { ...EMPTY_BRIEF, name: "Selin Aydın", industry: "photography", city: "Istanbul", offer: "Wedding photography on 35mm film." },
      { ...EMPTY_BRIEF, name: "Minutely", industry: "ai", offer: "Turns calls into meeting minutes in 30 seconds." },
      { ...EMPTY_BRIEF, name: "Kiln & Co", industry: "product", kind: "handmade ceramic mugs", offer: "Small-batch stoneware mugs." },
      { ...EMPTY_BRIEF, name: "kiln studio", industry: "product", offer: "Small-batch stoneware mugs." },
      PIZZA,
    ];
    for (const b of briefs) {
      const site = seoPass(filmSite(briefToIdea(b))).spec;
      expect(site.brand.name).toBe(b.name);
      expect(site.hero.eyebrow).not.toMatch(/[()]/);
    }
  });

  it("files every industry under a kind of business the writer knows", () => {
    for (const ind of INDUSTRIES.filter((i) => i.id !== "other")) {
      const idea = briefToIdea({ ...EMPTY_BRIEF, industry: ind.id, offer: "We do good work" });
      expect(idea.length).toBeGreaterThan(10);
      expect(typeof folderFor(idea)).toBe("string");
    }
    expect(folderFor(briefToIdea({ ...EMPTY_BRIEF, industry: "dental", offer: "Implants" }))).toBe("health-wellness");
    expect(folderFor(briefToIdea({ ...EMPTY_BRIEF, industry: "saas", offer: "Invoicing for freelancers" }))).toBe("saas-tech");
    expect(folderFor(briefToIdea({ ...EMPTY_BRIEF, industry: "hotel", offer: "Villas by the sea" }))).toBe("travel-hospitality");
    expect(FEATURES.length).toBeGreaterThan(8);
    expect(THEMES.map((t) => t.id)).toContain("techy");
  });

  it("gives Gemini every field the person filled, labelled", () => {
    const lines = briefLines(PIZZA);
    expect(lines).toContain("- Business name: Ember & Ash");
    expect(lines).toContain("- Industry: Restaurant: wood-fired pizzeria");
    expect(lines).toContain("- Visitors must be able to: Book or reserve, Menu, Location and hours");
    expect(lines).toMatch(/- Theme: Dark and moody \(/);
    expect(briefLines({ ...PIZZA, name: "" })).toContain("invent a believable one");
    const u = writerUser(briefToIdea(PIZZA), 0, 1, "", PIZZA);
    expect(u).toContain("THE OWNER'S BRIEF");
    expect(u).toContain("- Colours: charcoal and ember orange");
    expect(u).not.toContain("THE OWNER'S IDEA");
  });

  it("the route writes from a brief and says which idea line it used", async () => {
    vi.stubEnv("GEMINI_API_KEY", "");
    vi.stubEnv("GOOGLE_GENERATIVE_AI_API_KEY", "");
    const send = (brief: unknown) => POST(new Request("http://x/api/prompt", { method: "POST", headers: { "content-type": "application/json", "x-forwarded-for": `b-${Math.random()}` }, body: JSON.stringify({ brief }) }));
    const ok = await (await send(PIZZA)).json();
    expect(ok).toMatchObject({ ok: true, source: "rules", idea: briefToIdea(PIZZA) });
    expect(ok.prompt).toContain("Ember & Ash");
    const bad = await send({ name: "Nothing else" });
    expect(bad.status).toBe(400);
  });
});
