import { fitsFor } from "@/engine/layouts";
import { describe, expect, it, vi } from "vitest";
import { existsSync, readdirSync } from "node:fs";
import { briefFromLine, withDirection } from "@/engine/brief";
import { DIRECTIONS } from "@/engine/directions";
import { LAYOUTS } from "@/engine/layouts";
import { renderSite, sectionsOf } from "@/engine/render";
import { CATEGORIES } from "@/lib/categories";
import { PROMPT_CATEGORIES, folderFor } from "@/lib/prompt-writer";
import { filmPrompt, looksComplete, readIdea } from "@/lib/prompt-film-writer";
import { FILMS } from "@/lib/prompt-films";
import { filmSite } from "@/lib/film-site";
import { POST } from "@/app/api/prompt/route";
import { GET as buildStatus, POST as buildPost } from "@/app/api/build/route";
import { takeDailySlot } from "@/lib/builder";

describe("prompt writer", () => {
  it("files an idea under the right kind of site", () => {
    expect(folderFor("Portfolio for a wedding photographer in Istanbul")).toBe("portfolio");
    expect(folderFor("An AI app that turns voice notes into minutes")).toBe("ai-products");
    expect(folderFor("A rooftop coffee bar in Lahore")).toBe("restaurant-food");
    expect(folderFor("A luxury desert resort in Oman")).toBe("travel-hospitality");
    expect(folderFor("A dental clinic for kids")).toBe("health-wellness");
    expect(folderFor("A crypto wallet for students")).toBe("finance-crypto");
    expect(PROMPT_CATEGORIES.map((c) => c.id)).toContain(folderFor("A sushi counter in Tokyo"));
  });

  it("reads an idea: its subject, fruit, style, colour and what the site must do", () => {
    const r = readIdea("A coconut water brand called Koko, bright and playful, in teal, with a shop and pricing");
    expect(r.film.id).toBe("juice");
    expect(r.film.scenes.join(" ")).toContain("coconut");
    expect(r.film.scenes.join(" ")).not.toMatch(/\bfruit\b|\{/);
    expect(r.styles).toEqual(expect.arrayContaining(["light", "playful"]));
    expect(r.accent).toBe("#14B8A6");
    expect(r.intents).toEqual(expect.arrayContaining(["shop", "pricing"]));
    expect(readIdea("A luxury boutique hotel by the sea").film.id).toBe("hotel");
    expect(readIdea("A dental clinic for kids").film.id).toBe("dental");
    expect(readIdea("something nice").film.id).toBeTruthy();
    // Every film is whole: three scenes, two moves, three names and headlines, a backdrop and accent.
    for (const f of FILMS) {
      expect(f.scenes.every(Boolean) && f.moves.every(Boolean) && f.names.every(Boolean) && f.say.every(Boolean), f.id).toBe(true);
      expect(f.backdrop[1], f.id).toMatch(/^#[0-9A-F]{6}$/i);
      expect(f.backdrop[2], f.id).toMatch(/^#[0-9A-F]{6}$/i);
    }
  });

  it("writes a complete scroll-film prompt by rules for any idea, in the reference shape", () => {
    const ideas = ["A rooftop coffee bar in Lahore that turns into a jazz bar at night", "Portfolio for a wedding photographer in Istanbul", "An AI app that turns voice notes into meeting minutes", "something nice", "A boxing gym in Karachi with class bookings", "A crypto exchange for beginners, dark"];
    for (const idea of ideas) {
      const p = filmPrompt(idea);
      expect(looksComplete(p), idea).toBe(true);
      for (const part of ["## 1. Assets", "## 2. Fonts", "## 3. Colour tokens and scaling", "## 4. Layer stack", "## 5. Page structure and exact copy", "## 6. Scroll, timing and state", "## 7. After the film", "## 8. Frame pipeline", "## 9. Phones", "## 10. Reduced motion", "## 11. Acceptance checklist", "(signature)", "fonts.googleapis.com/css2?", "--u = min(100vw/1440, 100vh/900)", "seg(t, a, b)"]) expect(p, `${idea}: ${part}`).toContain(part);
      expect(p, idea).not.toMatch(/undefined|\[object|NaN|\{fruit\}/);
      expect(p.match(/`--bg` \| `#[0-9A-F]{6}`/), idea).toBeTruthy();
      // The same idea gives the same prompt; another turn gives another take.
      expect(filmPrompt(idea)).toBe(p);
    }
    expect(filmPrompt("A boxing gym in Karachi with class bookings", 3)).not.toBe(filmPrompt("A boxing gym in Karachi with class bookings"));
    // Prices follow the city.
    expect(filmPrompt("A fire-cooked restaurant in Lahore with a menu")).toContain("Rs ");
    // Text on the film reads on its backdrop: dark ink on light backdrops, white on dark.
    expect(filmPrompt("A bakery, light and airy")).toContain("| `--ink` | `#14110F`");
    expect(filmPrompt("An AI startup that reads contracts")).toContain("| `--ink` | `#FFFFFF`");
  });

  it("answers from /api/prompt by rules when there is no Gemini key", async () => {
    vi.stubEnv("GEMINI_API_KEY", "");
    vi.stubEnv("GOOGLE_GENERATIVE_AI_API_KEY", "");
    const res = await POST(new Request("http://x/api/prompt", { method: "POST", headers: { "content-type": "application/json", "x-forwarded-for": `t-${Math.random()}` }, body: JSON.stringify({ idea: "A matcha cafe in Seoul with a menu" }) }));
    const data = await res.json();
    expect(data.ok).toBe(true);
    expect(data.source).toBe("rules");
    expect(looksComplete(data.prompt)).toBe(true);
    vi.unstubAllEnvs();
  });

  it("keeps the Claude builder off without a key, and caps the sites a day", async () => {
    const key = process.env.ANTHROPIC_API_KEY;
    delete process.env.ANTHROPIC_API_KEY;
    expect(await (await buildStatus()).json()).toEqual({ on: false, model: null });
    const res = await buildPost(new Request("http://x/api/build", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ idea: "A matcha cafe in Seoul" }) }));
    expect(res.status).toBe(503);
    if (key) process.env.ANTHROPIC_API_KEY = key;
    process.env.BUILDER_DAILY_CAP = "2";
    const day = new Date("2030-01-01T10:00:00Z");
    expect([takeDailySlot(day), takeDailySlot(day), takeDailySlot(day)]).toEqual([true, true, false]);
    expect(takeDailySlot(new Date("2030-01-02T10:00:00Z"))).toBe(true);
    delete process.env.BUILDER_DAILY_CAP;
  });
});

describe("our own builder (lib/film-site.ts)", () => {
  const ideas = ["A cold-pressed juice brand in Lahore", "Luxury boutique hotel in Hunza, light and calm", "An AI startup that writes contracts", "A specialty coffee roaster in Karachi"];
  it("builds the site the prompt describes: its scenes, words, fonts and colours", () => {
    for (const idea of ideas) {
      const site = filmSite(idea);
      const prompt = filmPrompt(idea);
      expect(fitsFor(site)).toContain(site.layout);
      expect(site.scenes).toHaveLength(3);
      for (const sc of site.scenes!) expect(prompt).toContain(sc.title.replace(/\*/g, ""));
      expect(prompt).toContain(`| \`--bg\` | \`${site.theme!.bg}\``);
      expect(prompt).toContain(`**${site.theme!.display}**`);
      const html = renderSite(site, { runtime: "/engine/runtime.js" });
      expect(html).toContain("hero-film");
      expect(html).toContain(`--bg:${site.theme!.bg}`);
      expect(html).toContain(site.theme!.display.replace(/ /g, "+"));
      expect(html).toContain('data-k="scenes.2.title"');
    }
  });
  it("gives another take for another turn, and a chosen look replaces the prompt's", () => {
    expect(filmSite(ideas[0], 1).seed).toBe(1);
    expect(withDirection(filmSite(ideas[1]), "noir").theme).toBeUndefined();
  });
  it("opens any site on the film, made from its own words when it has no scenes", () => {
    const s = { ...briefFromLine("A dentist clinic in Islamabad"), layout: "film" as const };
    const html = renderSite(s, { runtime: "/engine/runtime.js" });
    expect(html).toContain("hero-film");
    expect(html.match(/class="ch-beat /g)).toHaveLength(3);
  });
});

describe("sections the person chooses", () => {
  it("renders the person's own order, ignores unknown and repeated ones, and falls back to the layout's", () => {
    const base = briefFromLine("A boutique hotel by the sea");
    expect(sectionsOf(base)).toEqual(LAYOUTS.film.sections);
    const own = { ...base, sections: ["faq", "quote", "faq", "nope"] as never };
    expect(sectionsOf(own)).toEqual(["faq", "quote"]);
    const html = renderSite(own, { runtime: "/engine/runtime.js" });
    expect(html.indexOf('id="faq"')).toBeLessThan(html.indexOf('id="voices"'));
    expect(html).not.toContain('id="process"');
  });
});
