# Site Builder

One flow: describe your website in a few lines, get a complete scroll-film build prompt, press **Build it free**, and edit the site it makes, then download it to host anywhere. No account. You can also take the prompt to Claude.

How the prompt writer works is in [docs/PROMPT-RULES.md](docs/PROMPT-RULES.md); how the builder, the editor and the page engine work is in [docs/ENGINE.md](docs/ENGINE.md).

## Pages

- `/`: the prompt writer (`components/prompts/Prompts.tsx`): a few lines in, a full build prompt out, written by our own rules. **Build it free**, **Open in Claude**, and **Build with Claude** when a key is set.
- `/create`: the editor (`components/engine/Maker.tsx`) for the site our builder made from the prompt (`/create?film=<idea>&turn=<n>`): words in place, each film scene, sections added, removed and reordered, your own video, photo or 3D scene for each scene (with prompts to make them in Open Higgsfield AI or Claude chat), phone view, download.
- `/local`: setup and a live check for **Build with my computer**: a local model (Ollama, LM Studio) writes the words, ComfyUI (Z-Image Turbo, Wan 2.2) paints each scene and films the moves between them, all on your own machine. Two free routes for people without a big graphics card: our Kaggle notebook (two free T4 cards, Wan 2.2 14B 4-step and Z-Image Turbo; a film job copied from the editor comes back as a zip, or a live link with both cards filming at once), and a light Windows setup for 2 to 6 GB cards such as a GTX 960M (Z-Image Turbo 4-bit and LTX-Video 2B). Both are in `public/kits`, made by `npm run kits` from `scripts/kaggle`, `scripts/local` and `lib/ai-models.json`.
- `/prompts`: sends you to `/`.

## Run it

```bash
npm install
npm run dev        # http://localhost:3000
npm run build && npm start
```

It works with no environment variables: every word and every prompt comes from our own rules (no AI service), and nothing is fetched for the site: every video, photo and 3D scene is the person's own. An optional key turns on more (set it in Vercel's environment variables or `.env.local`, never in the repository):

- `ANTHROPIC_API_KEY`: switches on the Claude builder (`/api/build`): on the home page, **Build with Claude** (shown only with the key, beside our free **Build it free**) sends the written prompt to Claude, which writes the whole site as one HTML file, streamed into a preview with a download. `BUILDER_MODEL` picks the model (default `claude-opus-5-5`) and `BUILDER_DAILY_CAP` the sites a day per server instance (default 50). Each site is one paid API call. Without the key the button is hidden; **Build it free** and **Open in Claude** cost nothing.

## Checks

```bash
npm run typecheck   # TypeScript
npm test            # unit tests (vitest)
npm run build       # also bundles the page runtime (public/engine)
npm run kits        # rewrites public/kits (Kaggle notebook, light setup) after a change to their sources
```

GitHub Actions (`.github/workflows/ci.yml`) runs them on every pull request.

## Files

- `engine/`: the site spec, rules copywriter, looks and the prompt's theme, the scroll-film opening and the sections, media, the HTML renderer and the zip export. `engine/runtime/` is the script that runs inside every generated site (bundled to `public/engine/runtime.js`).
- `app/api/`: `prompt` (the prompt writer), `build` (the Claude builder, off without a key).
- `lib/`: reading the request (`categories.ts`, `fit.ts`, `text.ts`), the rate limit (`limit.ts`), the prompt writer (`prompt-film-writer.ts`, `prompt-films.ts`, `prompt-kits.ts`) and our own builder (`film-site.ts`) and the person's files kept in the browser (`local-media.ts`).

The earlier builders (templates, the character journey, the studio and the PRD journey) were removed in December 2026; Gemini, AI-sculpted mascots and Photo to 3D on 2026-12-21; and the other layouts, 3D sites, living photos, the look picker and the fifty-prompt library on 2026-12-21, when the prompt-to-site flow became the only one; the stock video and photo APIs the same evening, when media became the person's own. All are in git history.
