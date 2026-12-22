import { describe, expect, it } from "vitest";
import { libraryJobs, libraryMedia, type LibraryFilm } from "@/lib/film-library";
import { FILMS } from "@/lib/prompt-films";
import { filmPlan, stillLook } from "@/lib/prompt-film-writer";
import { filmSite } from "@/lib/film-site";

const coffee = libraryJobs().find((j) => j.id === "coffee")!;
const made: Record<string, LibraryFilm> = {
  coffee: {
    stills: coffee.stills,
    moves: coffee.moves,
    look: coffee.look,
    files: { stills: ["/films/coffee/still-1.webp", "/films/coffee/still-2.webp", "/films/coffee/still-3.webp"], moves: ["/films/coffee/move-1.mp4", "/films/coffee/move-2.mp4"] },
    aspect: 832 / 480,
    made: "2026-12-23",
  },
};

describe("film library", () => {
  it("has a job for every subject, with the shot list a plain site of it asks for", () => {
    const jobs = libraryJobs();
    expect(jobs.map((j) => j.id)).toEqual(FILMS.map((f) => f.id));
    for (const j of jobs) {
      expect(j.stills).toHaveLength(3);
      expect(j.moves).toHaveLength(2);
      expect(j.look).not.toMatch(/\{|\}/);
    }
    // The same words filmPlan gives a site of that subject.
    const p = filmPlan("a specialty coffee shop in Lahore");
    expect(p.film.id).toBe("coffee");
    expect(stillLook(p.backdropWord, p.bg)).toBe(coffee.look);
    expect([...p.film.scenes]).toEqual(coffee.stills);
    expect([...p.film.moves]).toEqual(coffee.moves);
  });

  it("gives a site its subject's film: scene 1 and 2 play the moves, scene 3 holds on the last still", () => {
    const m = libraryMedia("coffee", { stills: coffee.stills, moves: coffee.moves, look: coffee.look }, made)!;
    expect(m.hero).toMatchObject({ kind: "video", src: "/films/coffee/move-1.mp4", poster: "/films/coffee/still-1.webp" });
    expect(m.scenes[0]).toBeNull();
    expect(m.scenes[1]).toMatchObject({ kind: "video", src: "/films/coffee/move-2.mp4" });
    expect(m.scenes[2]).toMatchObject({ kind: "image", src: "/films/coffee/still-3.webp" });
    expect(m.hero.kind === "video" && m.hero.alt).toBe("a handful of glossy roasted coffee beans floating in mid-air");
  });

  it("is not used for another backdrop or a changed shot list", () => {
    expect(libraryMedia("coffee", { stills: coffee.stills, moves: coffee.moves, look: stillLook("pale deep espresso brown", "#E0DAD6") }, made)).toBeNull();
    expect(libraryMedia("coffee", { stills: [...coffee.stills.slice(0, 2), "a paper cup"], moves: coffee.moves, look: coffee.look }, made)).toBeNull();
    expect(libraryMedia("tea", { stills: coffee.stills, moves: coffee.moves, look: coffee.look }, made)).toBeNull();
  });

  it("a site with no library film keeps its 3D opening", () => {
    const s = filmSite("a specialty coffee shop in Lahore");
    // The library in the repo may hold this film or not; either way the site is whole.
    if (s.media.hero.kind === "video") expect(s.media.hero.src).toMatch(/^\/films\/coffee\//);
    else expect(s.media.hero.kind).toBe("shader");
    expect(s.studio).toBe("coffee");
  });
});
