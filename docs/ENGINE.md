# The builder and the engine

One flow, and only one (since 2026-12-21): a few lines about a website in, a complete scroll-film build prompt out, **Build it free**, then an editor for the site it makes and a download. Everything else (seventeen layouts, 3D character sites, living photos, the look picker, the fifty-prompt library and its templates) was removed so this flow can be made perfect first; it is all in git history.

## Flow

```
a few lines (home page, components/prompts/Prompts.tsx)
  -> /api/prompt            filmPrompt(): the build prompt, by our own rules (docs/PROMPT-RULES.md)
  -> Build it free          /create?film=<idea>&turn=<n>
  -> lib/film-site.ts       filmSite(): the same plan (filmPlan()) as an editable SiteSpec
  -> /api/video             footage for the three scenes, from the prompt's own stock searches (Pexels, Pixabay)
  -> engine/media.ts        photos for the other slots -> /api/image (Pixabay, Openverse, Pollinations last)
  -> engine/render.ts       SiteSpec -> one HTML page (the same in the preview and the download)
  -> engine/runtime         the motion runtime the page ships with (public/engine/runtime.js)
  -> engine/export.ts       zip: index.html, runtime.js, images/, videos/, site.json
```

Beside **Build it free**: **Open in Claude** copies the prompt and opens claude.ai for the person's own Claude (free for us), and **Build with Claude** shows only when `ANTHROPIC_API_KEY` is set (`/api/build`, `lib/builder.ts`: streams one HTML file; `BUILDER_MODEL`, `BUILDER_DAILY_CAP`; refusal fallbacks on, `effort: high`).

## Pieces

| File | What it does |
| --- | --- |
| `lib/prompt-film-writer.ts` | `filmPlan()` decides everything for an idea (film, words, fonts, colour tokens, sections after the film); `filmPrompt()` writes it as the prompt. `readIdea` reads the kind of business, the subject (and a named fruit), style and colour words and what the site must do. Films are in `lib/prompt-films.ts`, the sections after the film in `lib/prompt-kits.ts`. Same idea, same plan; `turn` (**Another take**, **Rewrite**) gives another. |
| `lib/film-site.ts` | Our own builder: the plan as a spec. `scenes` (the three held scenes: name, headline, sentence, price on the last), `theme` (the prompt's fonts and colour tokens), `clips` (the prompt's stock searches), the prompt's nav and numbers. |
| `engine/types.ts` | `SiteSpec`, the single data shape. `sections` is the person's own section order; `media.scenes` the shots for scenes 2 and 3 (scene 1 is `media.hero`). |
| `engine/directions.ts` | The base looks the copywriter picks from; `themed()` lays the prompt's theme over one (page colour, ink, accent, faces, weight, tracking, case). |
| `engine/layouts.ts` | The one layout, `film`, its default sections and the names the editor shows for each section. |
| `engine/openings.ts` | The scroll film (`data-pinned`): three shots that cross-fade with the scroll, each scene's words (scene 1 is the hero's headline and sentence, so every editor of those edits it), the numbers on scene 2, price and buttons on scene 3, a counter with the scene's name, a progress line and the scroll cue. Words are set in the site's own ink over a wash of its own colour. `scenesOf` and `shotsOf` fill in anything a site lacks from its own words and media. |
| `engine/sections.ts` + `engine/kit.ts` | The sections after the film (word strip, statement, scroll clip, services grid, list or pinned, gallery, steps, numbers, quote, questions, contact) and the shared helpers (escaping, media slot, credits). |
| `engine/brief.ts` | Rules copywriter for the rest of the page. Stats only count true things (services, steps); the quote is the brand's promise, never a fake review. |
| `engine/render.ts` | Puts the page together: tokens from the themed look, the film, then `sectionsOf(spec)`, nav, footer. Nav links go to the first section of their kind. |
| `engine/styles.ts` + `engine/layout-styles.ts` | The kit's styles and the film's. Scroll motion on an element that also has an entrance uses `translate`/`rotate`/`scale`, never `transform`. |
| `engine/runtime/` | Lenis smooth scroll, reveals, counters, magnetic buttons, pinned scenes, the scroll clip (`film.ts`) and WebGL backdrops (`shader.ts`) that play while photos load. One `requestAnimationFrame` loop; positions are measured once (and on resize), so frames read no layout. The film gets `--hp` while it holds the screen, and the runtime switches its scene, counter and clickable shot. Reduced motion shows everything at once. |
| `components/engine/Maker.tsx` | `/create`, the editor: **Next video** (scene 1's clip), **Rewrite** (another take of the same prompt), phone view, **Edit text** (type over any words in the page; click a picture or a film scene to use your own photo), **Sections & words** (add, remove and reorder sections, each scene's name, headline, sentence and price, contact, accent colour) and **Download**. Text with `data-k` maps to a spec path. A change renders into a second, hidden frame that takes the reader's place and fades in, so the preview never flashes. Sites are kept in this browser; opening `/create` with nothing saved goes to the home page. |

## Checking it

`node scripts/build-engine.mjs` builds the runtime (also in `predev` and `prebuild`). `tests/prompts.test.ts` checks the prompt's shape, that `filmSite` builds the prompt's scenes, fonts and colours, and the person's section order; `tests/engine.test.ts` renders the film with a clip, a photo and a backdrop and checks one headline, three shots, unique ids, links that land and the section order. For looks, render `filmSite(idea)` with real clips (the live `/api/video?json=1&q=…`) and scroll it in Playwright at 1440x900 and 390x844 at the start, middle and end of the film.

## Photos and footage

`/api/image` finds real, freely licensed photographs from short search words (`searchWords` in `engine/media.ts`); credits come back in `x-credit` / `x-credit-url` and go in the footer and the README of the download. `/api/video` finds stock clips from Pexels or Pixabay (free keys on the server); `footageWords` tries the prompt's own searches first, then the business's (`FOOTAGE`).
