# Prompt rules: what makes a motionsites-grade build prompt

Distilled from the two reference prompts Mughees shared on 2026-12-21 (a coconut-water scroll film and a coconut-jam 3D carousel). We study them for technique only: our prompts use our own subjects, copy and assets. `lib/prompt-film-writer.ts` follows every rule below, and `tests/prompts.test.ts` checks the shape.

## The fundamentals

1. **One idea, filmed.** The page is built around one subject on one seamless studio backdrop, told in **three held scenes joined by two continuous moves** (whole, burst, finished product). The camera never moves; only the subject does. That is what makes the joins invisible and the scrub feel like one shot.
2. **The assets are made first, and named exactly.** Three stills from an image model, then two clips from an image-to-video model with a start frame and an end frame (clip 1: scene 1 → 2, clip 2: scene 2 → 3). Two sets: 16:9 for landscape windows over 820px and 9:16 for phones. Each still has a composition note that leaves empty space where the copy goes (top third, or the left 45%).
3. **Clips are prepared for scrubbing, not playing.** Drop frame 0 (its tint differs) and the repeated frames (about one a second, they make the scrub hitch). Never seek a `<video>` to scrub: decode every frame in a worker (mp4box + WebCodecs), turn each into an ImageBitmap, draw the nearest ready frame on a canvas only when the index changes. Stills stand in until the first frame is ready, and are the whole experience when WebCodecs is missing.
4. **Exact type.** Two or three Google Fonts, each with its weights and its one job (display: wordmark, headlines, numbers; text: everything else; optional script or mono for one kind of line). Fallback stacks. Casing, tracking and line-height for headlines. Body size, weight, tracking.
5. **Exact colour.** A small token table (`--bg`, `--ink`, `--soft`, `--line`, one accent) with hex or rgba and where each is used, plus the canvas clear gradient painted before media loads, `::selection` and the focus ring. Text on the film is one colour that reads on the backdrop.
6. **Exact scale.** The design is drawn on 1440 × 900: `--u = min(100vw/1440, 100vh/900)` and every size is `calc(N * var(--u))` with px minimums; phones use `uM = min(VW/390, VH/844)`. `--pad` and `--ease` are tokens too.
7. **A layer stack, bottom to top,** with what each layer is. Idle full-screen layers get `visibility: hidden`: composited empty layers drop integrated GPUs to about 20 fps.
8. **Exact copy and exact placement.** Every string on the page is written out (headline per scene, one sentence per scene, stats, price, buttons, counter names), with its font, size, position and colour. Copy is short: one headline and one sentence per scene.
9. **The page is a pure function of progress.** A single value (`p`, or `T` for stepped states) drives everything. The displayed value eases toward the input (`x += (target − x)(1 − e^(−k·dt))`, dt capped at .1s). Windows are written with `seg(t, a, b)` and named easings (easeOutCubic, easeInOutCubic, easeOutBack with its overshoot). A table maps progress windows to what happens.
10. **Reveals are one recipe.** `reveal(el, q)`: opacity, a small translateY and a blur, all from the same eased q, staggered within a block. Scenes hold long enough to read before the next move starts.
11. **Input never locks.** Wheel, trackpad momentum, touch and keys all move the same value; a gesture during a transition is queued, not dropped. Scrolling back reverses everything exactly.
12. **Phones are designed, not shrunk.** A separate 9:16 asset set, its own sizes and positions, controls that move above or below the subject, and nothing off-screen.
13. **Reduced motion keeps everything, but snaps.** Same content and states, short or no transitions, no scrub, loops off.
14. **An acceptance checklist** closes the prompt: numbered, observable checks (what you see at each step, that scrolling up reverses, 60 fps on an integrated GPU, layouts at 390 × 844, 768 × 1024 and 1440 × 900).

## Notes

- The film carries the brand. The interface over it stays minimal: logo, three links, one outlined button, counter, progress line.
- Scene 2 is the spectacle (the burst); scene 3 is the sale (product at two thirds, copy and price in the empty left).
- Shared elements never swap: when 3D takes over from video (the jar example), the model is placed exactly over the last video frame, then moves.
- Transitions between sections can be designed moments too (square-pixel dissolves spreading from the subject).
- Free path for assets (Mughees wants free only): generate stills and clips with any free tier, or cut free stock (Pexels, Pixabay) to the same three scenes. The prompt names the stock searches for each film.

## How our writer applies them

`filmPrompt(idea, turn)` reads the idea (`readIdea`: library folder, a named subject or fruit, style words, colour words, what the site must do: booking, menu, shop, pricing, gallery, team, map, blog, events), then:

- picks a film from `lib/prompt-films.ts` (29 subjects, each with backdrop, accent, three scenes, two moves, scene names, scene headlines and stock searches),
- picks fonts by style overlap, derives the colour tokens from the backdrop (ink by contrast, the owner's colour as accent when named),
- writes the copy with the engine's copywriter (`engine/brief.ts`) for brand, sentences, stats, buttons, FAQ and contact,
- adds the sections after the film from `lib/prompt-kits.ts` (a signature moment for the business, its standard sections, and the sections the idea asked for),
- and writes the eleven numbered sections: assets, fonts, colour and scaling, layer stack, structure and copy, scroll timing, after the film, frame pipeline, phones, reduced motion, acceptance checklist.

No AI service is called. The same idea gives the same prompt; `turn` gives another take.
