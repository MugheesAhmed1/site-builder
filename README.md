# Site Builder

Type one line, such as "a dentist clinic in Islamabad" or "portfolio for a motion designer", and get a finished, animated website you can download, unzip and host anywhere. No account, and no build step on the other side.

How it works is in [docs/ENGINE.md](docs/ENGINE.md): the rules copywriter, twenty art directions, seventeen layouts, real photographs and footage, living photos, 3D character sites, the scroll film and the download. How the prompt writer at `/prompts` works is in [docs/PROMPT-RULES.md](docs/PROMPT-RULES.md).

## Pages

- `/`: the home page (`components/engine/Home.tsx`).
- `/create`: the maker (`components/engine/Maker.tsx`). One line in, the site on screen, then change the direction, the layout, the photos or the video, edit any text in place, and download.
- `/prompts`: the prompt writer (a few lines in, a full scroll-film build prompt out, written by our own rules) and the library of fifty prompts, each also a template.

## Run it

```bash
npm install
npm run dev        # http://localhost:3000
npm run build && npm start
```

It works with no environment variables: every word and every prompt comes from our own rules (no AI service), and photos come from the free Openverse library. Optional keys turn on more (set them in Vercel's environment variables or `.env.local`, never in the repository):

- `PEXELS_API_KEY` and `PIXABAY_API_KEY`: hero video, the scroll film and Pixabay photos (`/api/video`, `/api/image`).
- `ANTHROPIC_API_KEY`: switches on the Claude builder (`/api/build`): on `/prompts`, **Build with Claude** (shown only with the key, beside our free **Build it free**) sends the written prompt to Claude, which writes the whole site as one HTML file, streamed into a preview with a download. `BUILDER_MODEL` picks the model (default `claude-opus-5-5`) and `BUILDER_DAILY_CAP` the sites a day per server instance (default 50). Each site is one paid API call. Without the key the button is hidden; **Build it free** and **Open in Claude** cost nothing.

## Checks

```bash
npm run typecheck   # TypeScript
npm test            # unit tests (vitest)
npm run build       # also bundles the page runtime (public/engine)
```

GitHub Actions (`.github/workflows/ci.yml`) runs them on every pull request.

## Files

- `engine/`: the site spec, rules copywriter, art directions, layouts, media, the 3D cast, living photos, the HTML renderer and the zip export. `engine/runtime/` is the script that runs inside every generated site (bundled to `public/engine/runtime.js`, with three.js split into `model.js`).
- `app/api/`: `image` (photos), `video` (stock footage), `prompt` (the prompt writer), `build` (the Claude builder, off without a key).
- `lib/`: reading the request (`categories.ts`, `fit.ts`, `text.ts`), the rate limit (`limit.ts`), the prompt library and the prompt writer (`prompt-film-writer.ts`, `prompt-films.ts`, `prompt-kits.ts`).
- `public/assets/3d`: the cleared 3D model library, with licences in `docs/assets/3d-licences.json`.

The earlier builders (templates, the character journey, the studio and the PRD journey) were removed in December 2026, and Gemini, AI-sculpted mascots and Photo to 3D on 2026-12-21; all are in git history.
