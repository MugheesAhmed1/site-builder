import type { Media } from "@/engine/types";
import LIBRARY from "./film-library.json";
import { FILMS, type Film } from "./prompt-films";
import { stillLook } from "./prompt-film-writer";

// The film library: for each of our subjects (lib/prompt-films.ts), one AI film made ahead of time
// on our own free GPU (scripts/film-library.mjs, gpu/film_app.py): three photoreal stills and the
// two moves between them. A site of that subject opens on it straight away, the way the
// motionsites pages do, instead of waiting minutes for its own film. Its words, colours and
// layout stay the site's own, and the person can still make a film of their own or use the 3D.
//
// A library film is only used where it fits exactly: the same shot list and the same backdrop
// colour as the site's (a "pale" or "very dark" site, or a site whose idea names a fruit, films its
// own). Change a film's scenes and its library film stops being used until it is made again.

export interface LibraryFilm {
  /** What was filmed: the stills' prompts, the moves' prompts and the look (backdrop and light). */
  stills: [string, string, string];
  moves: [string, string];
  look: string;
  /** The files, on this site: three stills, then the two moves (scene 1 into 2, 2 into 3). */
  files: { stills: [string, string, string]; moves: [string, string] };
  /** Width over height of the clips. */
  aspect: number;
  /** Where the subject sits across each still, 0 (left) to 1 (right): gpu/focus.py. */
  focus?: [number, number, number];
  /** Its upright phone version (720 x 1280, gpu/refilm.py --tall), made from these stills: the
   * same three scenes framed around the subject, which a screen held upright plays instead. */
  tall?: { files: { stills: [string, string, string]; moves: [string, string] }; focus?: [number, number, number]; made: string };
  made: string;
}

const FILMS_MADE = (LIBRARY as unknown as { films: Record<string, LibraryFilm> }).films;

/** What to film for each subject: its own shot list on its own backdrop, as a site with no
 * light or dark wish and no fruit named gets it (lib/prompt-film-writer.ts filmPlan). */
export function libraryJobs(films: Film[] = FILMS): { id: string; stills: [string, string, string]; moves: [string, string]; look: string }[] {
  const plain = (t: string) => t.replace(/\{fruit\}/g, "source");
  return films.map((f) => ({
    id: f.id,
    stills: f.scenes.map(plain) as [string, string, string],
    moves: f.moves.map(plain) as [string, string],
    look: stillLook(f.backdrop[0], f.backdrop[1].toUpperCase()),
  }));
}

/** The library's film for a site's subject and shot list, as the site's opening media: scene 1
 * plays the first move, scene 2 the second, scene 3 holds on the last still. Null when there is
 * none, or it was filmed for another shot list or backdrop. */
export function libraryMedia(id: string, shoot: { stills: string[]; moves: string[]; look: string }, made: Record<string, LibraryFilm> = FILMS_MADE): { hero: Media; scenes: (Media | null)[] } | null {
  const f = made[id];
  if (!f || f.look !== shoot.look || f.stills.join("\n") !== shoot.stills.join("\n") || f.moves.join("\n") !== shoot.moves.join("\n")) return null;
  const alt = (i: number) => f.stills[i].replace(/,.*$/, "");
  // A clip runs from one still's subject to the next one's.
  const fx = (...i: number[]) => (f.focus ? { focus: i.map((n) => f.focus![n]) } : {});
  // The upright version of a move or still, where there is one.
  const t = f.tall;
  const up = (file: string, poster: number | null, ...i: number[]) => ({
    tall: { src: file, ...(poster === null ? {} : { poster: t!.files.stills[poster] }), ...(t!.focus ? { focus: i.map((n) => t!.focus![n]) } : {}) },
  });
  return {
    hero: { kind: "video", src: f.files.moves[0], poster: f.files.stills[0], alt: alt(0), aspect: f.aspect, ...fx(0, 1), ...(t ? up(t.files.moves[0], 0, 0, 1) : {}) },
    scenes: [
      null,
      { kind: "video", src: f.files.moves[1], poster: f.files.stills[1], alt: alt(1), aspect: f.aspect, ...fx(1, 2), ...(t ? up(t.files.moves[1], 1, 1, 2) : {}) },
      { kind: "image", src: f.files.stills[2], alt: alt(2), aspect: f.aspect, ...fx(2), ...(t ? up(t.files.stills[2], null, 2) : {}) },
    ],
  };
}
