import { describe, expect, it } from "vitest";
import { existsSync, readdirSync } from "node:fs";
import { briefFromLine } from "@/engine/brief";
import { DIRECTIONS } from "@/engine/directions";
import { LAYOUTS } from "@/engine/layouts";
import { footageWords } from "@/engine/media";
import { renderSite } from "@/engine/render";
import { CATEGORIES } from "@/lib/categories";
import { PROMPTS, PROMPT_CATEGORIES, TEMPLATES, applyTemplate } from "@/lib/prompt-templates";
import { LIBRARY, cleanPrompt, folderFor, looksComplete, nearestPrompts, rulesPrompt, writerUser } from "@/lib/prompt-writer";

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

  it("shows the model one library prompt as the example and the idea as written", () => {
    const u = writerUser("A rooftop coffee bar in Lahore", nearestPrompts("A rooftop coffee bar in Lahore"));
    expect(u).toContain("A rooftop coffee bar in Lahore");
    expect(u).toContain("DESIGN TOKENS");
  });

  it("writes a complete prompt without AI for any idea", () => {
    for (const idea of ["A rooftop coffee bar in Lahore that turns into a jazz bar at night", "Portfolio for a wedding photographer in Istanbul", "An AI app that turns voice notes into meeting minutes", "something nice"]) {
      const p = rulesPrompt(idea);
      expect(looksComplete(p), idea).toBe(true);
      expect(p).toMatch(/^Title: /);
      expect(p).toContain("(signature)");
      expect(p).not.toMatch(/undefined|\[object/);
    }
  });

  it("tidies a model's answer", () => {
    const raw = "Here you go:\n```\nTitle: Brew — Cafe\n**DESIGN TOKENS**\n## HERO\n```";
    const t = cleanPrompt(raw);
    expect(t.startsWith("Title: Brew")).toBe(true);
    expect(t).not.toContain("```");
    expect(t).not.toContain("**");
    expect(t).toContain("\nHERO");
  });
});
