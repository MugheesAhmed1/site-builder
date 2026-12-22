# The builder and the engine

One flow, and only one (since 2026-12-21): a few lines about a website in, a complete scroll-film build prompt out, **Build it free**, then an editor for the site it makes and a download. Everything else (seventeen layouts, 3D character sites, living photos, the look picker, the fifty-prompt library and its templates) was removed so this flow can be made perfect first; it is all in git history.

## Flow

```
a few lines (home page, components/prompts/Prompts.tsx)
  -> /api/prompt            filmPrompt(): the build prompt, by our own rules (docs/PROMPT-RULES.md)
  -> Build it free          /create?film=<idea>&turn=<n>
  -> lib/film-site.ts       filmSite(): the same plan (filmPlan()) as an editable SiteSpec
  -> Your media             the person's own video, photo or 3D scene per scene (nothing is fetched)
  -> engine/render.ts       SiteSpec -> one HTML page (the same in the preview and the download)
  -> engine/runtime         the motion runtime the page ships with (public/engine/runtime.js)
  -> engine/export.ts       zip: index.html, runtime.js, videos/, images/, scenes/, site.json
```

Beside **Build it free**: **Open in Claude** copies the prompt and opens claude.ai for the person's own Claude (free for us), and **Build with Claude** shows only when `ANTHROPIC_API_KEY` is set (`/api/build`, `lib/builder.ts`: streams one HTML file; `BUILDER_MODEL`, `BUILDER_DAILY_CAP`; refusal fallbacks on, `effort: high`).

## Pieces

| File | What it does |
| --- | --- |
| `lib/prompt-film-writer.ts` | `filmPlan()` decides everything for an idea (film, words, fonts, colour tokens, sections after the film); `filmPrompt()` writes it as the prompt. `readIdea` reads the kind of business, the subject (and a named fruit), style and colour words and what the site must do. Films are in `lib/prompt-films.ts`, the sections after the film in `lib/prompt-kits.ts`. Same idea, same plan; `turn` (**Another take**, **Rewrite**) gives another. |
| `lib/film-site.ts` | Our own builder: the plan as a spec. `scenes` (the three held scenes: name, headline, sentence, price on the last), `theme` (the prompt's fonts and colour tokens), `shoot` (the prompt's shot list: three stills, two moves and the look every shot ends with, for the editor's video and 3D prompts), the prompt's nav and numbers. |
| `engine/types.ts` | `SiteSpec`, the single data shape. `sections` is the person's own section order; `media.scenes` the shots for scenes 2 and 3 (scene 1 is `media.hero`). |
| `engine/directions.ts` | The base looks the copywriter picks from; `themed()` lays the prompt's theme over one (page colour, ink, accent, faces, weight, tracking, case). |
| `engine/layouts.ts` | The one layout, `film`, its default sections and the names the editor shows for each section. |
| `engine/openings.ts` | The scroll film (`data-pinned`): three shots that cross-fade with the scroll, each scene's words (scene 1 is the hero's headline and sentence, so every editor of those edits it), the numbers on scene 2, price and buttons on scene 3, a counter with the scene's name, a progress line and the scroll cue. Words are set in the site's own ink over a wash of its own colour. `scenesOf` and `shotsOf` fill in anything a site lacks from its own words and media. |
| `engine/sections.ts` + `engine/kit.ts` | The sections after the film (word strip, statement, scroll clip, services grid, list or pinned, gallery, steps, numbers, quote, questions, contact) and the shared helpers (escaping, the media slot). |
| `engine/brief.ts` | Rules copywriter for the rest of the page. Stats only count true things (services, steps); the quote is the brand's promise, never a fake review. |
| `engine/render.ts` | Puts the page together: tokens from the themed look, the film, then `sectionsOf(spec)`, nav, footer. Nav links go to the first section of their kind. |
| `engine/styles.ts` + `engine/layout-styles.ts` | The kit's styles and the film's. Scroll motion on an element that also has an entrance uses `translate`/`rotate`/`scale`, never `transform`. |
| `engine/runtime/` | Lenis smooth scroll, reveals, counters, magnetic buttons, pinned scenes, the scroll clip (`film.ts`) and WebGL backdrops (`shader.ts`) that fill any scene with no media and play while the person's files load. 3D scenes hear the scroll (`{ type: "scroll", progress, page }`); files kept in the builder's browser arrive by `engine-files`. One `requestAnimationFrame` loop; positions are measured once (and on resize), so frames read no layout. The film gets `--hp` while it holds the screen. `reel.ts` runs it as a pure function of scroll, the way the Saffron Kitchen build does: progress is smoothed (`pd += (hp - pd)(1 - e^(-8dt))`), scene 1's clip is drawn frame by frame on a canvas over .10 to .45 and scene 2's over .55 to .90 (frames captured once by seeking the video, so MP4 and WebM both work; the nearest captured frame stands in while the rest load), words enter and leave with fade, lift and blur in set windows (scene 2 at .40 to .48, scene 3 at .85 to .93, a small lag per line), the numbers count up at .47, and the counter, clickable shot and progress line follow. With no clips the shots cross-fade over the same windows; with reduced motion the scenes switch at thirds. `studio.ts` (built to `public/engine/studio.js`, about 150 KB gzipped, loaded only when the opening has `data-studio`) is the 3D studio film for sites with no film of their own yet: the film's subject (one of 29, by the film id in `spec.studio`: a juice bottle, a cup and saucer, a burger, a phone, a camera, a wheel...) is built from lathe profiles and rounded boxes with physical materials (glass, ceramic, metal, liquid), lit by a warm key and an accent rim on a seamless backdrop in the site's own colour, and filmed over the same windows: it turns and comes apart into an exploded view with a burst of particles in the first move, holds, and goes back together in the second. The person's own video or photo for scene 1 replaces it, and the maker's Your media panel can turn it off (`spec.studioOff`). Reduced motion shows everything at once. |
| `components/engine/Maker.tsx` | `/create`, the editor: **Rewrite** (another take of the same prompt; your media stays), **Your media** (per scene: add a video, photo or 3D scene, remove it, copy its video prompt; one 3D prompt for the whole film), phone view, **Edit text** (type over any words in the page; click a picture or a film scene to use your own photo), **Sections & words** (add, remove and reorder sections, each scene's name, headline, sentence and price, contact, accent colour) and **Download**. Text with `data-k` maps to a spec path. A change renders into a second, hidden frame that takes the reader's place and fades in, so the preview never flashes. Sites are kept in this browser; opening `/create` with nothing saved goes to the home page. |

## Checking it

`node scripts/build-engine.mjs` builds the runtime (also in `predev` and `prebuild`). `tests/prompts.test.ts` checks the prompt's shape, that `filmSite` builds the prompt's scenes, fonts and colours, and the person's section order; `tests/engine.test.ts` renders the film with a clip, a photo and a backdrop and checks one headline, three shots, unique ids, links that land and the section order. For looks, render `filmSite(idea)` with no media and with a clip, a photo and a 3D scene of your own, and scroll it in Playwright at 1440x900 and 390x844 at the start, middle and end of the film.

## Media: always the person's own

Since 2026-12-21 the builder fetches no media at all (the stock video and photo APIs were removed). A new site opens on light backdrops in its own colours, a different one per scene, so it looks finished before anything is added. Then, under **Your media**:

- **Video** (MP4 or WebM, up to 200 MB): each scene has a video prompt from the build prompt's shot list (`videoPrompt` in Maker) to paste into Open Higgsfield AI (open source, on GitHub) or any image-to-video tool. One clip in scene 1 plays through the whole film (one shot, not three copies).
- **Photo**: made small (1600 px JPEG) and kept in the spec.
- **3D scene**: one HTML page, usually from Claude chat with the editor's **Copy 3D prompt** (`scenePrompt`): three.js from unpkg, full window, no UI, driven by `{ type: "scroll", progress, page }` messages. It plays in a sandboxed frame (`iframe.scene3d`, no pointer events, so the page still scrolls).

Videos and 3D scenes are too big for the saved spec, so they live in the browser's IndexedDB (`lib/local-media.ts`) under `local:<id>` addresses; the render marks them `data-local` and the preview's runtime fills them in when the editor sends the files. The download writes them to `videos/`, `images/` and `scenes/`. Sites saved before this keep only what the person added.

## Build with my computer (local AI)

**Build with my computer** on the home page (`/create?film=…&local=1`) and **Your media → On your computer** in the editor run free, private AI on the person's own machine, straight from the browser (nothing goes through our server). Setup and a live check are at `/local` (`components/local/LocalSetup.tsx`).

- **Words** (`lib/local-copy.ts`, `lib/local-ai.ts` `writeCopy`): a local model (Ollama `/api/chat` with the JSON schema as `format` and a 16k context, or any OpenAI-style `/v1/chat/completions` with `response_format`) rewrites every word of our rules draft and sharpens the shot list, as one JSON object. `applyCopy` keeps the draft wherever the reply is missing or malformed. It never writes page code: our engine keeps the layout, motion and editing. Picks the best model the server has (`PREFERRED`: Qwen3-Coder, Qwen 4/3.6+, Devstral, GLM-4, ...).
- **Stills and clips** (`lib/local-workflows.ts`, `makeMedia`): ComfyUI graphs in API format, from ComfyUI's own templates. Stills: Z-Image Turbo (8 steps, Apache 2.0) or FLUX.1 schnell fp8. Clips: Wan 2.2 14B `WanFirstLastFrameToVideo` from each scene's still to the next (high and low noise pair, with the lightx2v 4-step LoRAs when present), or Wan 2.2 5B `Wan22ImageToVideoLatent` forward from the still. Clips are saved as WebM (`SaveWEBM`). Model files are read from `/object_info`, so renamed copies work. Each still lands in its scene as it is painted; the two clips then replace scenes 1 and 2; scene 3 holds on its still (where clip 2 ends).
- The browser needs the servers to allow the site's origin: `OLLAMA_ORIGINS`, ComfyUI `--enable-cors-header <origin>`. Chrome and Edge ask once before a site may reach the local network. Nothing is probed until the person asks.

## SEO: every section checked and fixed before the person sees the site

`engine/seo.ts` is the SEO tool. `seoPass(spec)` runs when a site is built (and on a local-AI rewrite, and once for sites saved before it existed): `fixSite` fixes what rules can in the site's own words, then `auditHtml` checks the rendered page part by part (search listing, menu, opening film, every section, footer). The editor's **SEO** panel (`components/engine/SeoPanel.tsx`) shows the score, a search-result preview, each section's checks (passes, fixed for you, needs a fix, needs your details) and what the pass changed, with **Check and fix again** after edits. It never invents facts: questions it adds are answered from the page, and placeholder contact details stay out of search data until the person adds their own.

- **Head** (`engine/seo-head.ts`, used by `render.ts`): title (40-60 characters: brand, search phrase, city), description (110-160), robots, canonical and `og:url` once the person sets the site's address, Open Graph and Twitter cards, a favicon, and one JSON-LD graph (the business as its schema.org type, or a Person for portfolios; WebSite; FAQPage). The search phrase comes from the line typed ("a cold-pressed juice bar in Lahore called Citrine" -> "cold-pressed juice bar"); the person can override phrase, title, description and address (`spec.seo`).
- **Checks**: Lighthouse's SEO audits (title, description, crawlable, link text, image alt, canonical) plus one h1, heading order and length, a heading per section, repeated headings, picture and video names, valid email links, enough words, unique ids, the search phrase in the opening, statement and services, at least three questions, real contact details.
- **Fixes**: the line above the headline names what the business is and where; empty headings; vague buttons and menu links ("Learn more" -> the category's own action); every photo, clip and 3D scene described in its own words (`altFor`, also used when the person adds media); questions answered from the page; the statement and services labels name the business. The numbers section has a real heading and the footer's column labels are h2, so heading levels never skip.
- **Download**: `robots.txt` always, `sitemap.xml` once the address is set.
- **Second opinion**: `tests/seo.test.ts` runs SEOrd (github.com/Bishwas-py/seord, MIT, dev dependency only) on 60 generated sites; its title, description, keyword and heading rules must all say good.
