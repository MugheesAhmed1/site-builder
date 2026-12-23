# Our own free GPU for the AI film (Modal)

"Build with free AI" films each site the way motionsites pages are made: three photoreal stills,
then a real move from each still into the next, scrubbed by the scroll. Until now that ran on
shared Hugging Face Spaces, which give the site about five minutes of GPU a day and often queue.
`gpu/film_app.py` runs the same open models on our own GPU on [Modal](https://modal.com), inside
the free credit Modal's Starter plan gives every month ($30 at the time of writing).

| Part | Model | Output |
| --- | --- | --- |
| Stills | Z-Image Turbo (Tongyi-MAI, Apache 2.0), 8 steps | 1280 x 720 WebP |
| Moves | Wan 2.2 I2V A14B (Wan-AI, Apache 2.0) with the Lightx2v step-distill LoRA fused in, fp8 on one L40S, first and last frame, 6 steps | 832 x 480 (or 1280 x 720), 81 frames at 16 fps, H.264 |

## How it fits together

```
browser (lib/cloud-ai.ts)
  -> /api/cloud/still, /api/cloud/clip        Vercel routes; they hold the Modal key
       -> Modal web API (gpu/film_app.py api)  starts a job, answers { job } at once
  -> /api/cloud/job?id=...                    asked until the still or clip is ready
```

If Modal is not set up, is out of this month's budget, or fails, the routes fall back to the free
Hugging Face Spaces exactly as before (lib/cloud-spaces.ts), and after that the browser asks the
Spaces itself.

## Cost guard

`BUDGET_SECONDS` in `gpu/film_app.py` (12 GPU hours a month, about $24 at an L40S's ~$2 an hour)
counts every second the GPUs work, model loading included, in a Modal Dict. Once the month's budget
is used, new jobs are refused (the site falls back to the free Spaces) until the 1st. `JOBS_PER_DAY`
(400) is a second guard against a flood. `GET /health` on the Modal address shows what is used.
Each GPU class runs at most one container (`max_containers=1`) and shuts down after 90 to 120
seconds without work, so nothing runs while nobody is making a film.

Rough cost of one site's film (an estimate until the first real runs are measured): 3 stills of a
few seconds each, 2 moves of 1.5 to 3 minutes each at 480p, plus a cold start of 1 to 3 minutes
when the GPU has been idle. About 6 to 10 GPU minutes, $0.20 to $0.35, so the budget covers
roughly 70 to 120 films a month.

## Setting it up (once)

1. Sign up at [modal.com](https://modal.com) (a GitHub sign-in works). The Starter plan is free
   and includes the monthly credit. If it asks for a card, set the spend limit to $0 on
   **Settings -> Usage & Billing**: Modal then stops any work that would cost more than the credit.
2. In Modal, **Settings -> API Tokens -> New Token**. In GitHub, open this repository's
   **Settings -> Secrets and variables -> Actions** and add two repository secrets:
   `MODAL_TOKEN_ID` and `MODAL_TOKEN_SECRET`, with the two values Modal shows.
3. In GitHub, **Actions -> Deploy the film GPU -> Run workflow**, tick **prepare**, and run it.
   The first run downloads the models into a Modal Volume and fuses the video model (about 30 to
   45 minutes, on CPU, a few cents of credit). The last step prints the web address, like
   `https://<workspace>--site-builder-film.modal.run`.
4. In Modal, **Settings -> Proxy Auth Tokens** (modal.com/settings/proxy-auth-tokens), create a
   token. It shows a token ID and a secret.
   The web API refuses every call without them.
5. In Vercel, **Project -> Settings -> Environment Variables**, add `MODAL_FILM_URL` (the address
   from step 3), `MODAL_KEY` (the proxy token ID) and `MODAL_SECRET` (the proxy token secret), then
   redeploy.

Never paste these keys into a chat, an issue or the code; they live only in GitHub's and Vercel's
settings.

Without GitHub Actions, the same from any computer with Python:

```
pip install modal==1.7.1
modal setup                               # signs in through the browser
modal run --detach gpu/film_app.py::prepare
modal deploy gpu/film_app.py
```

## The film library

`scripts/film-library.mjs` films every subject in `lib/prompt-films.ts` once, through the live
site's routes, into `public/films/<id>/` and `lib/film-library.json`. A new site of that subject
(with the subject's own backdrop colour and shot list) then opens on that film straight away
(`lib/film-library.ts`, used by `lib/film-site.ts`), and the download zip carries the files.

```
node scripts/film-library.mjs                    # every subject not made yet
node scripts/film-library.mjs --only coffee,tea  # just these
node scripts/film-library.mjs --size 720p        # sharper, about 3x the GPU time
```

## Checks

`python -m pytest gpu -q` checks the web API, the budget, the picture checks and the MP4 encoding
without a GPU or a Modal account (the deploy workflow runs it first). The Vercel side is covered by
`tests/cloud-modal.test.ts` and `tests/film-library.test.ts`.
