import { describe, expect, it } from "vitest";
import { briefReady, briefToIdea } from "@/lib/brief-form";
import { filmSite } from "@/lib/film-site";
import { FILMED_EXAMPLES } from "@/lib/filmed-examples";
import LIBRARY from "@/lib/film-library.json";

describe("filmed examples on the home page", () => {
  it("has one ready brief for each re-filmed library film", () => {
    const ids = FILMED_EXAMPLES.map((x) => x.film);
    expect(new Set(ids).size).toBe(ids.length);
    for (const x of FILMED_EXAMPLES) {
      expect(briefReady(x.brief), x.film).toBe(true);
      expect((LIBRARY.films as Record<string, { files: unknown }>)[x.film], x.film).toBeTruthy();
      expect(x.line.length, x.line).toBeLessThan(70);
    }
  });

  it("builds every example on its own film", () => {
    for (const x of FILMED_EXAMPLES) {
      const site = filmSite(briefToIdea(x.brief));
      expect(site.studio, x.line).toBe(x.film);
      expect(JSON.stringify(site.media.hero), x.line).toContain(`/films/${x.film}/`);
    }
  });
});
