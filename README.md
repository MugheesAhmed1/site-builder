# Site Builder

Type one line, such as "a dentist clinic in Islamabad" or "portfolio for a motion designer", and get a finished, animated website you can download, unzip and host anywhere. No account, and no build step on the other side.

How it works is in [docs/ENGINE.md](docs/ENGINE.md): the rules brief, the AI director, eight art directions, real photographs, 3D objects, hero video and the scroll film, and the download.

## Pages

- `/`: the home page (`components/engine/Home.tsx`).
- `/create`: the maker (`components/engine/Maker.tsx`). One line in, the site on screen, then change the direction, the photos, the 3D object or the video, edit any text in place, and download.

## Run it

```bash
npm install
npm run dev        # http://localhost:3000
npm run build && npm start
```

It works with no environment variables: words come from rules and photos from the free Openverse library. Each optional key turns on more (set them in Vercel's environment variables or `.env.local`, never in the repository):

- `GEMINI_API_KEY`: the AI director rewrites every word and picks the art direction (`/api/brief`). `GEMINI_IMAGES=on` also lets it make photographs, which needs a paid Gemini plan.
- `PEXELS_API_KEY` and `PIXABAY_API_KEY`: hero video and the scroll film (`/api/video`).
- `HF_TOKEN` (a free Hugging Face token, read access): a fallback for **Photo to 3D** when the free Spaces are busy for a visitor (`/api/photo3d`). Photo to 3D works without it.

## Checks

```bash
npm run typecheck   # TypeScript
npm test            # unit tests (vitest)
npm run build       # also bundles the page runtime (public/engine)
```

GitHub Actions (`.github/workflows/ci.yml`) runs them on every pull request.

## Files

- `engine/`: the site spec, rules brief, AI director guard, art directions, media, 3D objects, the HTML renderer and the zip export. `engine/runtime/` is the script that runs inside every generated site (bundled to `public/engine/runtime.js`, with three.js split into `model.js`).
- `app/api/`: `brief` (AI words), `image` (photos), `video` (stock footage).
- `lib/`: reading the request (`categories.ts`, `fit.ts`, `text.ts`) and the Gemini helper.
- `public/assets/3d`: the cleared 3D model library, with licences in `docs/assets/3d-licences.json`.

The earlier builders (templates, the character journey, the studio and the PRD journey) were removed in December 2026 and are in git history.
