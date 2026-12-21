import { describe, expect, it } from "vitest";
import { existsSync, readdirSync } from "node:fs";
import { briefFromLine, withDirection } from "@/engine/brief";
import { DIRECTIONS } from "@/engine/directions";
import { LAYOUTS } from "@/engine/layouts";
import { footageWords } from "@/engine/media";
import { renderSite, sectionsOf } from "@/engine/render";
import { CATEGORIES } from "@/lib/categories";
import { PROMPTS, PROMPT_CATEGORIES, TEMPLATES, applyTemplate } from "@/lib/prompt-templates";
import { LIBRARY, folderFor, nearestPrompts } from "@/lib/prompt-writer";
import { filmPrompt, looksComplete, readIdea } from "@/lib/prompt-film-writer";
import { FILMS } from "@/lib/prompt-films";
import { filmSite } from "@/lib/film-site";
import { POST } from "@/app/api/prompt/route";
import { GET as buildStatus, POST as buildPost } from "@/app/api/build/route";
import { takeDailySlot } from "@/lib/builder";

describe("prompt library", () => {
  it("has fifty original prompts in twelve category folders, built from prompts/", () => {
    expect(PROMPTS).toHaveLength(50);
    const folders = readdirSync("prompts", { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name);
    expect(folders.sort()).toEqual(PROMPT_CATEGORIES.map((c) => c.id).sort());
    const files = folders.flatMap((f) => readdirSync(`prompts/${f}`).filter((x) => x.endsWith(".txt")));
    expect(files).toHaveLength(PROMPTS.length);
    expect(new Set(PROMPTS.map((p) => p.id)).size).toBe(PROMPTS.length);
    for (const c of PROMPT_CATEGORIES) expect(PROMPTS.filter((p) => p.folder === c.id).length).toBeGreaterThanOrEqual(3);
  });

  it("writes every prompt in the full shape", () => {
    expect(LIBRARY.map((p) => p.id)).toEqual(PROMPTS.map((p) => p.id));
    for (const p of LIBRARY) {
      expect(p.title, p.id).toContain(" — ");
      expect(p.type && p.mood && p.tags.length >= 3, p.id).toBeTruthy();
      for (const part of ["DESIGN TOKENS", "MOTION RULES", "RESPONSIVE", "DELIVERABLE", "(signature)", "prefers-reduced-motion"]) expect(p.text, `${p.id} ${part}`).toContain(part);
      expect(p.text, p.id).toMatch(/#[0-9A-Fa-f]{6}/);
      expect(p.words, p.id).toBeGreaterThan(420);
      expect(p.text, p.id).not.toMatch(/lorem ipsum dolor/i);
    }
  });

  it("gives every prompt a template on the engine, and every template a prompt", () => {
    expect(Object.keys(TEMPLATES).sort()).toEqual(PROMPTS.map((p) => p.id).sort());
    const business = new Set(CATEGORIES.map((c) => c.id));
    for (const [id, t] of Object.entries(TEMPLATES)) {
      expect(DIRECTIONS[t.direction], id).toBeTruthy();
      expect(LAYOUTS[t.layout], id).toBeTruthy();
      expect(business.has(t.business), `${id} business ${t.business}`).toBe(true);
      expect(t.hero.title, id).toMatch(/\*[^*]+\*/);
      expect(t.clips.length, id).toBeGreaterThan(0);
      if (t.accent) expect(t.accent, id).toMatch(/^#[0-9a-f]{6}$/);
    }
  });

  it("opens each template as a whole site with the prompt's brand, words, look and layout", () => {
    for (const p of PROMPTS) {
      const t = TEMPLATES[p.id];
      const s = applyTemplate(briefFromLine(t.line), p.id);
      expect(s.brand.name).toBe(p.brand);
      expect(s.direction).toBe(t.direction);
      expect(s.layout).toBe(t.layout);
      expect(s.template).toBe(p.id);
      expect(s.hero.title).toBe(t.hero.title);
      expect(footageWords(s, 0)).toBe(t.clips[0]);
      const html = renderSite(s, { runtime: "/engine/runtime.js" });
      expect(html).toContain("<h1");
      expect(html.match(/<h1\b/g)).toHaveLength(1);
    }
  });

  it("serves the files and one zip of them from public/prompts", () => {
    for (const p of PROMPTS) expect(existsSync(`public/prompts/${p.file}`), p.file).toBe(true);
    expect(existsSync("public/prompts/motion-prompts.zip")).toBe(true);
  });
});

describe("prompt writer", () => {
  it("files an idea under the right kind of site", () => {
    expect(folderFor("Portfolio for a wedding photographer in Istanbul")).toBe("portfolio");
    expect(folderFor("An AI app that turns voice notes into minutes")).toBe("ai-products");
    expect(folderFor("A rooftop coffee bar in Lahore")).toBe("restaurant-food");
    expect(folderFor("A luxury desert resort in Oman")).toBe("travel-hospitality");
    expect(folderFor("A dental clinic for kids")).toBe("health-wellness");
    expect(folderFor("A crypto wallet for students")).toBe("finance-crypto");
    expect(nearestPrompts("A sushi counter in Tokyo", 1)[0].folder).toBe("restaurant-food");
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
    const ideas = ["A rooftop coffee bar in Lahore that turns into a jazz bar at night", "Portfolio for a wedding photographer in Istanbul", "An AI app that turns voice notes into meeting minutes", "something nice", "A boxing gym in Karachi with class bookings", "A crypto exchange for beginners, dark", ...PROMPTS.slice(0, 12).map((p) => TEMPLATES[p.id].line)];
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

  it("answers from /api/prompt by rules, with no AI service", async () => {
    const res = await POST(new Request("http://x/api/prompt", { method: "POST", headers: { "content-type": "application/json", "x-forwarded-for": `t-${Math.random()}` }, body: JSON.stringify({ idea: "A matcha cafe in Seoul with a menu" }) }));
    const data = await res.json();
    expect(data.ok).toBe(true);
    expect(data.source).toBe("rules");
    expect(looksComplete(data.prompt)).toBe(true);
    expect(data.like.length).toBe(3);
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
      expect(site.layout).toBe("film");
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
    const base = { ...briefFromLine("A boutique hotel by the sea"), layout: "cinema" as const };
    expect(sectionsOf(base)).toEqual(LAYOUTS.cinema.sections);
    const own = { ...base, sections: ["faq", "quote", "faq", "nope", "finale"] as never };
    expect(sectionsOf(own)).toEqual(["faq", "quote"]);
    const html = renderSite(own, { runtime: "/engine/runtime.js" });
    expect(html.indexOf('id="faq"')).toBeLessThan(html.indexOf('id="voices"'));
    expect(html).not.toContain('id="process"');
  });
});
