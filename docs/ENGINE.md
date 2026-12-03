# The engine (2026-12 revamp)

One line in, a finished, animated site out. It replaced the template, film and character engines, which were removed in December 2026 (they are in git history).

Why it exists: the audit of 2026-12-02 found that the builder poured every business into one formula (a low-poly 3D model in a gradient room) and that the AI only filled word slots. motionsites.ai pages are art-directed one by one, lead with real photography or film, and are written per page. The engine works the same way.

## Flow

```
one line
  -> engine/brief.ts       rules: a whole SiteSpec with no AI and no network (never invents facts)
  -> /api/brief            the AI director (Gemini, free tier) rewrites every word and picks the art direction
  -> engine/media.ts       a photo prompt per picture slot -> /api/image (Gemini image model, Pollinations fallback)
  -> engine/render.ts      SiteSpec -> one HTML page (the same in the preview and the download)
  -> engine/runtime        the motion runtime the page ships with (public/engine/runtime.js)
  -> engine/export.ts      zip: index.html, runtime.js, images/, site.json
```

## Pieces

| File | What it does |
| --- | --- |
| `engine/types.ts` | `SiteSpec`, the single data shape. |
| `engine/directions.ts` | Twenty hand-designed art directions: Nocturne, Aurora, Editorial, Studio, Atelier, Mono, Bloom, Pulse, Noir, Terra, Clear, Tide, Forge, Arcade, Botanic, Ledger, Playground, Gallery, Velvet and Dune. Each sets its type pairing, palette, opening (centre, split, kinetic or poster) and backdrop. `FITS` lists the directions that suit each business, best first; the site's seed turns through them, so two sites for the same trade need not look alike. |
| `engine/layouts.ts` | Sixteen layouts, the page's structure, separate from the look: fourteen built around footage (Cinema, Billboard, Window, Split, Masked, Letterbox, Portal, Columns, Cover, Reel, Horizon, Ticker, Mosaic and Chapters) and two built around one 3D model (Stage and Orbit, see below). Each has its own opening built around footage (`engine/openings.ts`) and its own order and kind of sections (`engine/sections.ts`). `FITS` lists the layouts that suit each business; the rules pick one from a hash of the owner's line, so two bakeries described differently get different structures, and any layout wears any of the twenty looks. The maker's **Layout** row switches it. |
| `engine/brief.ts` | Rules writer. Stats only count true things (services, steps); the quote is the brand's promise, never a fake review. |
| `engine/director.ts` | The AI director's prompt and `mergeDirector`, which lays the model's answer over the rules spec field by field and refuses invented numbers and markup. |
| `engine/media.ts` | Photo prompts per slot (hero, feature, detail) and the `/api/image` addresses. |
| `app/api/image` | Gemini image generation on the server (`GEMINI_API_KEY`, optional `GEMINI_IMAGE_MODEL`), Pollinations when Gemini is not available. Only the engine's own prompts are served, rate limited, and cached by the CDN for a year per address. |
| `engine/render.ts` | Puts the page together: tokens from the look, the layout's opening, then its sections, nav, footer. Nav links go to the first section of their kind the layout has. |
| `engine/openings.ts` | The fourteen openings. Pinned ones (`data-pinned`: Window, Masked, Letterbox, Portal, Chapters) hold the screen while the scroll plays them: the window opens to full screen, the clip plays inside the letters of the name and then fills the screen, the film bars part, the round window grows, three chapters follow one another. Words over footage use `.on-media` (light type on a dark scrim, whatever the look); a backdrop under them glows dark. A 3D object still uses the look's own opening (centre, split, kinetic or poster). Parts marked `data-late` (and their words) enter when the scroll reaches them. |
| `engine/sections.ts` + `engine/kit.ts` | Sections (marquee, scroll-lit statement, scroll film, bento, numbered rows whose picture follows the pointer, a sticky picture that each item takes over, pinned photo gallery, pinned process scene, counters, quote, FAQ, call to action) and the shared helpers (escaping, media slot, credits). |
| `engine/styles.ts` + `engine/layout-styles.ts` | The kit's styles and the layouts' styles. Scroll motion on an element that also has an entrance uses `translate`/`rotate`/`scale`, never `transform`, so the two never fight. |
| `engine/runtime/` | Lenis smooth scroll, word reveals, clip reveals, scroll-lit words, counters, magnetic buttons, card spotlights, pinned scenes, and WebGL backdrops (`shader.ts`: silk, aurora, mesh, rays, grid, liquid, dunes, topo) that play while photos load and replace any photo that fails. Reduced motion shows everything at once. One `requestAnimationFrame` loop drives Lenis (lerp 0.1), every scroll-linked value, the film, magnets, drift and marquees; section positions are measured once (and on resize, font load or a page-height change), so frames read no layout and a style is written only when its value changes. The opening settles with its own `opacity`/`scale` animation so the scroll's `transform` on the same element is never lagged. The nav hides after a deliberate scroll down and returns on a small scroll up; marquees speed up, lean and turn round with the scroll; magnetic buttons use the `translate` property (eased in the loop), so `scale` presses and arrow hovers still apply. Hover styles only apply to a mouse (`hover: hover`). Kinetic headlines shrink to fit once the real font is in. Pinned openings get `--hp` (and `--he`, eased) while they hold the screen; `data-fit` titles fit their width; the masked word is sized to span the screen; sticky features switch at the middle of the screen; the Ticker opening shows the visitor's time (`data-clock`). With reduced motion the page still follows the scroll, with no smoothing, zooms or parallax. |
| `components/engine/Maker.tsx` | `/create`: prompt, progress, then the preview with direction switcher, Layout (a row of small drawings of the sixteen openings; Rewrite keeps the one picked), 3D site and Next model, Remix, Photos or light only, Rewrite, phone view, Edit text (type over any words in the page; click a photo to use your own), Details (contact, colour) and Download. Text with `data-k` maps to a spec path; the runtime posts edits back. A change renders into a second, hidden frame, which restores the reader's place (`engine-scroll` with `instant`: nothing on screen replays) and fades in over the old frame once it posts `engine-painted`; only a new look at the top of the page replays the opening, and a new layout starts at the top and plays its opening. |
| `components/engine/Home.tsx` | The home page: the same opening, the twenty looks (stills in `public/home/looks`, 960x600 hero screenshots) and how it works. |

## Checking it

`node scripts/build-engine.mjs` builds the runtime (it also runs in `predev` and `prebuild`). `tests/engine.test.ts` covers the spec, the director guard, escaping and the photo prompts. It also renders every layout with a clip, a photo and a backdrop opening and checks one headline, unique ids, links that land and the section order, and checks that a 3D layout has one stage canvas, a pose on every section, a model file that exists and its credit. For looks, render a spec to HTML (set `layout`) and scroll it in Playwright at 1440x900 and 390x844: the top, the middle and the end of the opening's scroll.

## Photos

`/api/image` finds real, freely licensed photographs on Openverse (Flickr, Wikimedia and other open collections) from short search words (`q`, from `searchWords` in `engine/media.ts`); each slot picks a different result. Credits come back in `x-credit` / `x-credit-url`, and the download puts them in the footer and the README. The Gemini key's free tier has no image quota, so Gemini images are off unless `GEMINI_IMAGES=on` (paid key). Pollinations is the last resort.

## 3D objects and video

`engine/objects.ts` lists hand-picked realistic models from the cleared library (`public/assets/3d`, licences in `docs/assets/3d-licences.json`) and which suit each business. Shops, products, car businesses, agencies, portfolios and general sites open on a turning 3D object; the toolbar has **3D** and **Next object**. The page gets `<canvas data-model>`; `runtime.js` then loads `public/engine/model.js` (three.js, built from `engine/runtime/model.ts`), so pages without an object never load three.js. The object sits in studio light, turns, leans toward the pointer and turns further on scroll. Downloads carry `model.js` and the GLB, with CC BY credits in the footer and README.

`/api/video` finds real stock footage for the opening on Pexels (`PEXELS_API_KEY`) or Pixabay (`PIXABAY_API_KEY`), both free keys set only in Vercel. It is off until one is set; then every site opens on video (video first; businesses that sell a thing fall back to a 3D object when no clip is found) and the toolbar shows **Video** / **Next video**. The layout decides how the footage opens (full screen, in a window, inside the letters, in a phone, under a curve and so on); words over it are always light on a dark scrim. Sites saved before footage was on get their clips once on load (`spec.footage`). The home page plays a real clip behind its opening too. Pexels clips play from Pexels' CDN; Pixabay clips (no hotlinking allowed) are passed through `/api/video?file=` once, in a rendition under 4.3 MB, and cached for a year. Every clip carries its credit, and downloads include Pixabay clips as `videos/hero.mp4`.

## 3D character sites (Stage and Orbit)

Two layouts build the whole page around one 3D model instead of footage. `engine/cast.ts` lists the cast: animated characters (robot, astronaut, bee robot, kid, fox, dragons, warrior, deer, macaw) and the realistic objects from `engine/objects.ts`, with the ones that suit each business first (`castFor`); `starOf` is the model a site uses (`spec.star`, else one of the first two that suit it).

- **Stage:** the giant brand name sits behind the model, the headline and buttons in front. As you scroll the model walks to the right of the words, then the left, steps aside for the scroll film and comes back to the middle under the call to action.
- **Orbit:** the model stands in a turning ring with the headline either side of it, then stays near the middle and turns a full circle over the page while each section's words take one side (`data-side`).

The page gets one fixed, full-screen `<canvas class="stage3d" data-stage>` between the background and the sections (z-index 1; sections are 2, the film 3, the footer is opaque). Each section carries `data-pose` (`hero`, `right`, `left`, `away`, `cta`, `orbit-hero`, `orbit-l`, `orbit-r`, `orbit-cta`); `engine/runtime/stage.ts` reads where each section is and eases the model between poses (position, size, turn, opacity) with the scroll. Models are sized by their longest side and centred on their own middle, so a car or a shoe fits as well as a standing character. Characters with animations play their idle loop, wave in the opening and cheer at the call to action (the robot has wave and thumbs-up clips); objects float and turn. The pointer leans the model. On a phone the model stands above the words in the opening and fades back behind them while you read. The maker's **3D site** switch moves a site to Stage (a character) or Orbit (an object) and back to a layout that suits the business (`flatLayoutFor`); **Next model** walks the cast. Stage and Orbit are also in `FITS` for agencies, consulting, car businesses, creators, schools, events, fitness, shops, products, pets and portfolios, so some new sites start as 3D sites. Downloads carry the model and its credit.

## Scroll film

When footage is on, each site also gets a second clip (`media.film`); eleven of the fourteen layouts show it in a pinned section (Window, Reel and Chapters already open on a film of their own) (`data-vfilm`, `engine/runtime/film.ts`). Its playhead follows the scroll, the camera pushes in on each of three beats (the first three features) and the beat's words come and go. The clip is fetched whole as a blob before it shows, so seeking stays smooth; seeks are only issued when the last one finished. Footage searches per business live in `FOOTAGE` (`engine/media.ts`); the toolbar has **Scroll film** / **Next scroll film**.
