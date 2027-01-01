import { existsSync, statSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { LAYOUTS, LAYOUT_IDS } from "@/engine/layouts";
import { renderSite } from "@/engine/render";
import { seoPass } from "@/engine/seo";
import { libraryJobs, libraryMedia, type LibraryFilm } from "@/lib/film-library";
import LIBRARY from "@/lib/film-library.json";
import { FILMS } from "@/lib/prompt-films";
import { filmPlan, stillLook } from "@/lib/prompt-film-writer";
import { filmSite } from "@/lib/film-site";
import type { Media } from "@/engine/types";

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

  it("hands over the upright phone version where there is one, and the page lists both shapes", () => {
    const tall = { files: { stills: ["/films/coffee/tall/still-1.webp", "/films/coffee/tall/still-2.webp", "/films/coffee/tall/still-3.webp"], moves: ["/films/coffee/tall/move-1.mp4", "/films/coffee/tall/move-2.mp4"] }, focus: [0.5, 0.52, 0.48], made: "2027-01-01" } as LibraryFilm["tall"];
    const m = libraryMedia("coffee", { stills: coffee.stills, moves: coffee.moves, look: coffee.look }, { coffee: { ...made.coffee, focus: [0.3, 0.4, 0.6], tall } })!;
    expect(m.hero).toMatchObject({ focus: [0.3, 0.4], tall: { src: "/films/coffee/tall/move-1.mp4", poster: "/films/coffee/tall/still-1.webp", focus: [0.5, 0.52] } });
    expect(m.scenes[1]).toMatchObject({ tall: { src: "/films/coffee/tall/move-2.mp4", poster: "/films/coffee/tall/still-2.webp", focus: [0.52, 0.48] } });
    expect(m.scenes[2]).toMatchObject({ kind: "image", tall: { src: "/films/coffee/tall/still-3.webp", focus: [0.48] } });
    // Without one, nothing changes.
    expect(libraryMedia("coffee", { stills: coffee.stills, moves: coffee.moves, look: coffee.look }, made)!.hero).not.toHaveProperty("tall");

    const site = filmSite("a specialty coffee shop in Lahore");
    const html = renderSite({ ...site, media: { ...site.media, hero: m.hero, scenes: m.scenes } }, { runtime: "/r.js" });
    // The clip picks its file by the screen's shape as it loads; the runtime can swap both ways.
    expect(html).toContain('<source media="(max-aspect-ratio: 4/5)" src="/films/coffee/tall/move-1.mp4"><source src="/films/coffee/move-1.mp4">');
    expect(html).toMatch(/<video data-wide="\/films\/coffee\/move-1.mp4" data-tall="\/films\/coffee\/tall\/move-1.mp4" poster="\/films\/coffee\/still-1.webp" data-poster-wide="[^"]+" data-poster-tall="\/films\/coffee\/tall\/still-1.webp"/);
    expect(html).toContain('data-fx="0.3,0.4" data-fx-tall="0.5,0.52"');
    expect(html).toMatch(/<img src="\/films\/coffee\/still-3.webp" data-wide="[^"]+" data-tall="\/films\/coffee\/tall\/still-3.webp"/);
    // A file of the person's own in that slot has no upright version.
    const own = renderSite({ ...site, media: { ...site.media, hero: { ...(m.hero as Extract<Media, { kind: "video" }>), src: "local:abc" }, scenes: m.scenes } }, { runtime: "/r.js" });
    expect(own).not.toContain('data-tall="/films/coffee/tall/move-1.mp4"');
  });

  it("keeps each upright phone version in step with its film: made from the film's own stills", () => {
    const films = (LIBRARY as unknown as { films: Record<string, LibraryFilm> }).films;
    for (const [id, f] of Object.entries(films)) {
      if (!f.tall) continue;
      // A film filmed again after its upright version was made needs a new one (gpu/refilm.py --tall).
      expect(f.tall.made >= f.made, id).toBe(true);
      expect(f.tall.focus, id).toHaveLength(3);
    }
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

  it("has every file it lists, small enough for a page", () => {
    const films = (LIBRARY as unknown as { films: Record<string, LibraryFilm> }).films;
    for (const [id, f] of Object.entries(films)) {
      for (const src of [...f.files.stills, ...f.files.moves, ...(f.tall ? [...f.tall.files.stills, ...f.tall.files.moves] : [])]) {
        expect(src.startsWith(`/films/${id}/`), src).toBe(true);
        expect(existsSync(`public${src}`), src).toBe(true);
        expect(statSync(`public${src}`).size, src).toBeLessThan(3_000_000);
      }
    }
  });

  it("opens a filmed subject's site on its film and keeps the 3D explorer", () => {
    const films = (LIBRARY as unknown as { films: Record<string, LibraryFilm> }).films;
    if (!films.coffee) return;
    const s = filmSite("A specialty coffee roaster in Karachi");
    expect(s.media.hero).toMatchObject({ kind: "video", src: films.coffee.files.moves[0], poster: films.coffee.files.stills[0] });
    const html = renderSite(s, { runtime: "/r.js" });
    expect(html).toContain(`src="${films.coffee.files.moves[0]}"`);
    expect(html).not.toContain("data-studio");
    expect(html).toContain('id="explore"');
    const { report } = seoPass(s);
    expect(["pass", "fixed"]).toContain(report.sections.find((x) => x.id === "top")!.checks.find((c) => c.id === "topic")!.status);
  });

  it("keeps every library film usable: its subject still asks for the shot list it was filmed with", () => {
    // A changed shot list turns its library film off (libraryMedia), so change the words only
    // together with a new film for them.
    const films = (LIBRARY as unknown as { films: Record<string, LibraryFilm> }).films;
    for (const j of libraryJobs().filter((x) => films[x.id])) expect(libraryMedia(j.id, j), j.id).not.toBeNull();
  });

  it("spreads filmed sites over every layout that takes a landscape film", () => {
    const ideas = [
      "Ember Roasters, specialty coffee in Lahore", "Kinetic running shoes", "Salt and Cedar boutique hotel", "Voltra electric car dealership",
      "Clearview Dental clinic", "Ironside boxing gym", "Morrow sourdough bakery", "Ledgerline finance software for startups",
      "Petalwick candles", "Mara Lind wedding photographer", "Nightjar cocktail bar", "Haven therapy clinic", "Koji omakase sushi", "Citrine juice bar",
      "Atlas pet grooming", "Bloom flower shop", "Signal AI agents for support", "Northbound architecture studio", "Halden residences real estate",
      "Ridgeback construction", "Sable clothing label", "Orbit headphones", "Still Water yoga", "Tidepool crypto exchange", "Morrow pizza",
      "Golden hive honey", "Verde tea house", "Lumen skincare", "Atelier pottery craft", "Brightpath tutoring school", "Echo recording studio music",
    ];
    const sites = ideas.flatMap((i) => [0, 1, 2].map((turn) => filmSite(i, turn))).filter((s) => s.media.hero.kind === "video");
    if (sites.length < 30) return;
    const used = new Set(sites.map((s) => s.layout));
    for (const id of LAYOUT_IDS.filter((x) => LAYOUTS[x].shapes.includes("landscape"))) expect(used.has(id), id).toBe(true);
  });
});
