import type { Scene, SiteSpec, Theme } from "@/engine/types";
import { pickLayout } from "@/engine/layouts";
import { exploreOf } from "@/engine/explore";
import { filmPlan, stillLook, type FilmPlan } from "./prompt-film-writer";
import { libraryMedia } from "./film-library";

// Our own builder (no AI service, no cost): the same plan that writes the build prompt
// (lib/prompt-film-writer.ts) becomes an editable site. It opens on a layout picked for its subject
// (engine/layouts.ts pickLayout: a panel, a portal, an arch, a horizon, widescreen...), three held
// scenes with the prompt's headlines, sentences, numbers and price, set in the prompt's fonts and
// colour tokens. A subject in our film library opens on its AI film (lib/film-library.ts); every
// scene also says what to film, and the person can make their own film ("Build with free AI") or
// add their own clip, photo or 3D scene to it in the maker.
// Every word, scene, photo, look and section stays editable in the maker, because the result is a
// site spec, not a page of code: a change edits the design's parts and the design stays whole.

const plain = (s: string) => s.replace(/\*/g, "").trim();
const sentence = (s: string) => {
  const t = plain(s);
  return /[.!?]$/.test(t) ? t : t + ".";
};

/** The prompt's fonts and colours as a theme the renderer can wear (engine/directions.ts themed()). */
export function themeOf(p: FilmPlan): Theme {
  const f = p.fonts;
  const set = f.set;
  const weights = f.display[1].split(";").map(Number).filter((n) => n <= 800);
  return {
    bg: p.bg,
    ink: p.ink,
    accent: p.accent,
    display: f.display[0],
    body: f.text[0],
    third: f.third?.[0],
    google: p.gf.replace(/^.*css2\?/, "").replace(/&display=swap$/, ""),
    weight: Math.max(...weights, 400),
    tracking: /letter-spacing (-?\.?\d*\.?\d+em)/.exec(set)?.[1]?.replace(/^(-?)\./, "$10.") ?? "-0.02em",
    leading: Number(/line-height ([\d.]+)/.exec(set)?.[1] ?? 1),
    case: /^uppercase/.test(set) ? "uppercase" : "none",
  };
}

/** The site our builder makes from an idea: the prompt's film, words and look, ready to edit. */
export function filmSite(idea: string, turn = 0): SiteSpec {
  const p = filmPlan(idea, turn);
  const s = p.spec;
  const said = p.film.say;
  const scenes: Scene[] = [
    { name: p.film.names[0], title: said[0], sub: sentence(s.hero.sub) },
    { name: p.film.names[1], title: said[1], sub: sentence(p.scene2Sub) },
    { name: p.film.names[2], title: said[2], sub: sentence(s.cta.sub), ...(p.price ? { price: p.price } : {}) },
  ];
  const site: SiteSpec = {
    ...s,
    scenes,
    // Until the person adds a film of their own, the subject is built and filmed in 3D.
    studio: p.film.id,
    theme: themeOf(p),
    // What to film for each scene, from the prompt's own shot list, for the maker's "copy prompt".
    shoot: { stills: p.film.scenes, moves: p.film.moves, look: stillLook(p.backdropWord, p.bg) },
    nav: { links: p.navLinks, cta: p.ctaNav },
    hero: { ...s.hero, title: said[0], sub: sentence(s.hero.sub), stats: p.stats.map(([value, label]) => ({ value, label })) },
  };
  // A subject with a film in our library opens on it (real AI footage, scrubbed by the scroll);
  // the 3D subject stays for the explorer and comes back if the person removes the film.
  const film = libraryMedia(p.film.id, site.shoot!);
  if (film) site.media = { ...site.media, hero: film.hero, scenes: film.scenes };
  // The 3D explorer's words: the subject's three numbered parts, ready to edit in place.
  site.explore = exploreOf(site);
  // The layout suits the subject (and later the person's own media): sites differ in structure,
  // not just in words and colours.
  return { ...site, layout: pickLayout(site) };
}
