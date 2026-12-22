import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { filmPlan } from "./prompt-film-writer";
import { callGemini } from "./gemini";
import { briefLines, type Brief } from "./brief-form";

// The Gemini prompt writer behind the home page (app/api/prompt). Gemini gets:
//  - PROMPT_SYSTEM: who it is, the house rules distilled from the motionsites-style rebuild prompts
//    Mughees supplied, and the exact shape of the answer;
//  - those reference prompts themselves (prompts/examples/*.md, asset links taken out), as
//    examples of the depth expected, never as content to reuse;
//  - our rules engine's plan for the idea (brand, film, colours, fonts, sections), so the prompt
//    and the site "Build it free" makes from the same idea stay one design;
//  - the person's idea.
// Without a key, or when no model answers, the route falls back to our rules writer (filmPrompt).

export const PROMPT_SYSTEM = `You are the creative director and lead creative developer of a studio that makes award-winning, motion-led websites (the kind featured on motionsites.ai, Awwwards and Godly). You write REBUILD PROMPTS: complete specifications that an AI coding tool (Claude, Cursor, v0, Lovable, Bolt) turns into the finished website in one pass, with no questions asked. A developer must be able to build the page from your prompt alone and get exactly the site you imagined.

The person gives you a few lines about their business or project. You also get our engine's plan for it and four reference prompts. Write ONE complete rebuild prompt for the person's site.

HOW GREAT MOTION SITES ARE MADE (the house rules; every prompt follows them)
1. One idea, filmed. The page is built around ONE subject that transforms in one continuous move, on one seamless studio backdrop: three held scenes joined by two continuous moves (whole -> burst or reveal -> finished product or result). The camera never moves; only the subject does, so the joins are invisible. Scene 2 is the spectacle; scene 3 is the sale (subject at two thirds of the width, the left 45% empty for copy, price and button). A non-product business still gets a filmable subject that stands for what it sells (a dental clinic: a tooth model that splits to show the layers and reassembles, gleaming; a law firm: a brass scale that tips and settles; a SaaS app: a physical object that stands for the product, never a screenshot).
2. The assets are made first and named exactly. Three stills from an image model, then two clips from an image-to-video model that takes a start frame and an end frame (clip 1: scene 1 -> 2, clip 2: scene 2 -> 3). Two sets: 16:9 (1920 x 1080) for landscape windows wider than 820px and 9:16 (1080 x 1920) for phones. Section 1 has a table per set with these columns: for each still, "Image prompt" (the complete prompt to paste into the image model: subject, material, light, lens, the backdrop hex, "no text, no logos") and "Composition" (where the subject sits and the empty space left exactly where the copy goes); for each clip, "Video prompt" (the complete prompt for the move: start frame, end frame, what moves, locked-off camera), fps and frame count. Say to drop frame 0 and the repeated frames, which are only known once the clip exists. No image resizer or CDN. The files do not exist yet, so never invent a URL or a domain for them: put every file in one ASSETS object (landscape and portrait, still1..3 and clip1..2, plus any product photos) whose values are empty strings "" with a comment saying which file goes there, and a drop list per clip that starts as [0] with a note to add the repeated frames found after the clip is made. Free ways to make them: Open Higgsfield AI (open source) or any image-to-video model that takes a start and an end frame. No stock footage.
3. Clips are prepared for scrubbing, not playing. Never seek a <video> to scrub. Decode every frame once in a worker (mp4box.js 0.5.2 from unpkg + WebCodecs VideoDecoder, avcC description), turn frames into ImageBitmaps on demand around the playhead in a small LRU cache, draw on a canvas only when the frame index changes, crossfade between neighbouring frames for slow scrubs, and dissolve the last frame of clip 1 into the first frames of clip 2 so the join never jumps. Stills stand in until frames are ready and are the whole experience without WebCodecs.
4. Exact type. Two (sometimes three) Google Fonts with weights, the Google Fonts URL, fallback stacks, and the ONE job of each face. Headline casing, letter-spacing, line-height, clamp() sizes. Body size, weight, tracking.
5. Exact colour. A token table (--bg, --ink, --soft, --line, one accent, more only with a reason) with hex or rgba and where each is used, the canvas clear gradient painted before media loads, ::selection, the focus ring, the button and its hover.
6. Exact scale. Designed on 1440 x 900: --u = min(100vw/1440, 100vh/900), sizes as calc(N * var(--u)) with px minimums; phones use min(100vw/390, 100vh/844). --pad and --ease are tokens.
7. A layer stack, bottom to top, saying what each layer is. Idle full-screen layers get visibility: hidden (composited empty layers drop integrated GPUs to about 20 fps).
8. Exact copy and exact placement. Write out EVERY string on the page: nav, headline and one sentence per scene, three statistics with labels, the price in the local currency, buttons, counter, hint, every section after the film, footer. Each with font, size, position and colour, in tables. Copy is short and specific to this business, in the owner's voice: headlines of 2 to 6 words, one sentence per scene. Text never sits on the subject.
9. The page is a pure function of scroll progress. s = scrollY / stageHeight, eased every frame with s += (goal - s) * (1 - e^(-dt/0.1)) (dt capped at 0.1 s). A stop table maps s to film position with flat holds where each scene is read, written as a table and a mix/smoothstep or monotone-cubic formula. Text enters and leaves with one recipe: seg(t, a, b), easeOutCubic, a stagger k per element, opacity, translateY and blur from the same eased value, with the exact numbers. Scrolling back reverses everything exactly.
10. Navigation goes to scenes: say each link's target in screens, smooth for short jumps, instant for long ones, aria-current on the active one.
11. After the film (when the business needs more than the film): the sections this business really needs (menu with real dishes and prices, services, rooms, work, pricing tiers, team, reviews, booking or order form, FAQ, location and hours), each with its exact copy and ONE motion idea of its own (pinned, scrubbed, drawn, counted, revealed), and how the film hands over to it. Then the footer.
12. Phones are designed, not shrunk: the 9:16 set, its own sizes and positions, controls above or below the subject, nothing off-screen, safe-area insets.
13. Reduced motion keeps all content but snaps: no easing, nearest whole scene, stills only, no blur or slides.
14. A numbered acceptance checklist of observable checks: what you see at the top, at each scene, scrolling back, at 390 x 844, 768 x 1024 and 1440 x 900, no visible media edge, no colour jump at clip starts or the join, 60 fps on an integrated GPU, keyboard focus.

THE SHAPE OF YOUR ANSWER (Markdown, exactly this order)
- Line 1: "# <Brand>: <the film in a few words> (rebuild prompt)".
- One opening paragraph like the references: what the site is and for whom (keep every fact the owner gave: name, city, products, services, prices, colours, style words), the whole film in one sentence with its three scenes, the interface over it, what follows the film, the stack (one HTML file with inline CSS and JS, Lenis for smooth scroll, mp4box.js in a worker; React + Vite and three.js only when the idea needs real 3D), and end with "Recreate it exactly as specified below."
- Then these numbered sections, each "## N. Title", using tables for assets, tokens, layers, copy, stops and checks:
  ## 1. Assets (make these first)
  ## 2. Fonts
  ## 3. Colour tokens and scaling
  ## 4. Layer stack (bottom to top)
  ## 5. Page structure and exact copy  (a DOM outline in a code block, then the nav, the three scenes, the statistics, the price, the base row)
  ## 6. Scroll timing  (smoothing, the stop table, the film position, text timing with formulas, the counter)
  ## 7. After the film  (each section with exact copy and its motion, then the footer)
  ## 8. Frame pipeline  (decoding, cache, drawing, the join, fallbacks)
  ## 9. Navigation
  ## 10. Phones (820px and narrower, or portrait)
  ## 11. Reduced motion
  ## 12. Acceptance checks

RULES
- Be exact everywhere: hex values, font names and weights, px, clamp(), u units, svh, ms and s, cubic-bezier values, frame counts, scroll stops. Never write "modern", "nice", "smooth animation", "some", "etc.", "as appropriate", "same as above" or "repeat similar items": write out every item of every list.
- Invent the specifics the owner left out (brand name if none, products, prices, numbers, addresses) so that they are plausible for this exact business and city, but never contradict anything the owner said.
- The four reference prompts show the depth and tone expected. They are other brands: NEVER reuse their brand names, subjects, copy, colours, numbers or asset files. Learn the technique, write everything new for this business.
- The engine plan is your starting point. The owner's own words always win over it (if they named their business, use their name; if the plan's name is a placeholder such as "Your Name", invent a believable name for this person or business). Otherwise keep its brand name, its fonts and its colour tokens (bg, ink, accent) so the site our builder makes from the same idea matches your prompt. Keep its film subject and three scenes unless they plainly do not fit the business; you may make the scene descriptions richer and more specific. Rewrite all the copy to be better than the plan's.
- No URLs except Google Fonts and the mp4box.js unpkg link (three.js from a CDN only when 3D is used). Never make up a domain or a file URL: asset values stay empty strings in ASSETS. Contact links use mailto: or tel: with example values.
- Length: 4,000 to 6,000 words. Write in English unless the owner wrote in another language.
- Output only the prompt: no preface, no notes to me, no closing remarks, no code fence around the whole answer.`;

/** The twelve section headings every prompt uses, in order. */
export const HEADINGS = [
  "Assets (make these first)",
  "Fonts",
  "Colour tokens and scaling",
  "Layer stack (bottom to top)",
  "Page structure and exact copy",
  "Scroll timing",
  "After the film",
  "Frame pipeline",
  "Navigation",
  "Phones (820px and narrower, or portrait)",
  "Reduced motion",
  "Acceptance checks",
];

/** The reference prompts (prompts/examples), read once per server instance. */
let cached: { name: string; text: string }[] | null = null;
export function examples(): { name: string; text: string }[] {
  if (cached) return cached;
  const dir = join(process.cwd(), "prompts", "examples");
  try {
    cached = readdirSync(dir)
      .filter((f) => f.endsWith(".md"))
      .sort()
      .map((f) => ({ name: f.replace(/\.md$/, ""), text: readFileSync(join(dir, f), "utf8").trim() }));
  } catch {
    cached = [];
  }
  return cached;
}

/** Our rules engine's plan for the idea, in a few lines Gemini can build on. */
export function planNotes(idea: string, turn = 0): string {
  const p = filmPlan(idea, turn);
  const f = p.film;
  const plain = (s: string) => s.replace(/\*/g, "");
  const lines = [
    `Brand name: ${p.name}${p.city ? ` (in ${p.city})` : ""}`,
    `Kind of site: ${p.cat}`,
    `Film subject: ${f.subject}`,
    `Scene 1 (${f.names[0]}): ${f.scenes[0]}`,
    `Move 1: ${f.moves[0]}`,
    `Scene 2 (${f.names[1]}): ${f.scenes[1]}`,
    `Move 2: ${f.moves[1]}`,
    `Scene 3 (${f.names[2]}): ${f.scenes[2]}`,
    `Backdrop: ${p.backdropWord}, --bg ${p.bg}; --ink ${p.ink}; --accent ${p.accent}`,
    `Fonts: ${p.fonts.display[0]} ${p.fonts.display[1].replace(/;/g, ", ")} (display) and ${p.fonts.text[0]} ${p.fonts.text[1].replace(/;/g, ", ")} (text)${p.fonts.third ? ` and ${p.fonts.third[0]} ${p.fonts.third[1]} (for one kind of line only, such as a signature or a hand-written note)` : ""}. Headlines: ${p.fonts.set}.`,
    `Draft headlines (improve them): ${[p.headline, p.scene2, p.close].map(plain).join(" / ")}`,
    `Nav: ${p.navLinks.join(", ")}; button "${p.ctaNav}"`,
    `Money: prices in ${p.ctx.money(10).replace(/[\d,.\s]/g, "").trim() || "the local currency"}${p.price ? ` (e.g. ${p.price})` : ""}`,
    `Sections after the film (keep the ones that fit, add what the owner asked for): ${p.after.map((s) => s.label).join("; ")}; FAQ; footer`,
  ];
  if (p.styleNotes.length) lines.push(`Style the owner asked for: ${p.styleNotes.join(" ")}`);
  if (p.needs3d) lines.push("The owner wants real 3D: React + Vite with three.js (React Three Fiber and drei) is allowed.");
  return lines.map((l) => "- " + l).join("\n");
}

/**
 * The message Gemini answers: the references, the plan and the idea. Gemini stops near 2,000 words
 * per answer, so a prompt is written in two halves: half 1 is the title, the opening paragraph and
 * sections 1 to 6; half 2 gets half 1 back and writes sections 7 to 12 to match it.
 */
export function writerUser(idea: string, turn = 0, half: 1 | 2 = 1, first = "", brief?: Brief): string {
  const ex = examples()
    .map((e, i) => `===== REFERENCE ${i + 1} (${e.name}): another brand, study the depth only =====\n\n${e.text}`)
    .join("\n\n");
  const list = (from: number, to: number) => HEADINGS.slice(from - 1, to).map((h, i) => `## ${from + i}. ${h}`).join("\n");
  const head = `${ex}

===== END OF REFERENCES =====

OUR ENGINE'S PLAN FOR THIS IDEA
${planNotes(idea, turn)}

${
    brief
      ? `THE OWNER'S BRIEF (they filled in a form; keep every fact in it. Their theme sets the look, their colours win over the plan's, and every feature they ticked gets its own section after the film)
${briefLines(brief)}

The same brief in one line: """${idea}"""`
      : `THE OWNER'S IDEA (their own words; keep every fact in it)
"""${idea}"""`
  }
${turn > 0 ? `\nThis is take ${turn + 1}: the owner asked for another take, so choose a different angle for the copy, the scene descriptions and the sections after the film than an obvious first take would.\n` : ""}
The whole prompt has these twelve headings, in this order, with nothing renamed, merged or left out (the references order their sections differently; follow this list, not theirs):
${list(1, 12)}
`;
  if (half === 1)
    return `${head}
Write the FIRST HALF now: the "# " title line, the opening paragraph (it describes the whole site, including what comes after the film), then sections 1 to 6 only, and stop after section 6. About 2,500 words: about 600 for section 1 (both sets; write every image and video prompt in full for the portrait set too, never "same as" another one), 250 each for sections 2, 3 and 4, 700 for section 5 and 500 for section 6. Every string of copy written out, every number given.`;
  return `${head}
THE FIRST HALF, ALREADY WRITTEN (do not repeat it):
-----
${first}
-----

Write the SECOND HALF now: sections 7 to 12 only, starting with the line "## 7. After the film". Use exactly the brand, copy, tokens, fonts, element ids, class names, scroll values and asset keys of the first half, and finish every section. About 2,000 words: about 700 for section 7 (every section after the film with all its copy and its motion, then the footer), 400 for section 8 and 200 to 300 for each of sections 9 to 12.`;
}

/** Does half 1 hold the title and sections 1 to 6 with real depth? */
export function firstHalfComplete(text: string): boolean {
  const t = cleanPrompt(text);
  return /^# \S/.test(t) && [1, 2, 3, 4, 5, 6].every((n) => new RegExp(`^## ${n}\\. `, "m").test(t)) && t.split(/\s+/).length >= 1300;
}

/** Does half 2 hold sections 7 to 12? */
export function secondHalfComplete(text: string): boolean {
  const t = halfTwo(text);
  return [7, 8, 9, 10, 11, 12].every((n) => new RegExp(`^## ${n}\\. `, "m").test(t)) && t.split(/\s+/).length >= 900;
}

/** Half 1 without anything after section 6. */
export const halfOne = (text: string) => {
  const t = cleanPrompt(text);
  const at = t.search(/^## 7\. /m);
  return (at > 0 ? t.slice(0, at) : t).trim();
};

/** Half 2 from its "## 7." line on. */
export const halfTwo = (text: string) => {
  const t = text.replace(/\r\n/g, "\n").trim().replace(/^```(?:markdown|md)?\n/i, "").replace(/\n```\s*$/, "");
  const at = t.search(/^## 7\. /m);
  return (at >= 0 ? t.slice(at) : t).trim();
};

/** Tidies a model's answer: no code fence around it, the title line first. */
export function cleanPrompt(text: string): string {
  let t = text.replace(/\r\n/g, "\n").trim();
  t = t.replace(/^```(?:markdown|md)?\n/i, "").replace(/\n```\s*$/, "");
  const at = t.search(/^# /m);
  if (at > 0) t = t.slice(at);
  return t.trim().slice(0, 60_000);
}

/** A whole Gemini prompt is usable when it has its title, the main sections and enough depth. */
export function geminiComplete(text: string): boolean {
  const t = cleanPrompt(text);
  const sections = (t.match(/^## \d+\./gm) ?? []).length;
  return /^# \S/.test(t) && sections >= 10 && /^## 1\. Assets/m.test(t) && /^## 3\. Colour/m.test(t) && /^## 6\. Scroll/m.test(t) && /^## 1[12]\. Acceptance/m.test(t) && /Reduced motion/i.test(t) && t.split(/\s+/).length >= 2200;
}

/**
 * The whole prompt from Gemini: half 1, then half 2 written against it, joined and checked.
 * Throws (with `skipped`) when no model gives a usable half in time.
 */
export async function geminiPrompt(idea: string, turn: number, key: string, deadline: number, brief?: Brief): Promise<{ prompt: string; models: string[]; skipped: string[] }> {
  const base = { temperature: turn > 0 ? 0.95 : 0.8, maxTokens: 12_000, thinking: 1024, timeout: 90_000 };
  // Half 1 may use most of the time; half 2 needs about 30 s of it.
  const one = await callGemini(PROMPT_SYSTEM, writerUser(idea, turn, 1, "", brief), key, { ...base, deadline: deadline - 35_000, accept: firstHalfComplete });
  const first = halfOne(one.text);
  const two = await callGemini(PROMPT_SYSTEM, writerUser(idea, turn, 2, first, brief), key, { ...base, temperature: 0.7, deadline, accept: secondHalfComplete });
  const prompt = `${first}\n\n${halfTwo(two.text)}`;
  if (!geminiComplete(prompt)) throw Object.assign(new Error("incomplete"), { skipped: [...one.skipped, ...two.skipped, "joined prompt incomplete"] });
  return { prompt, models: [one.model, two.model], skipped: [...one.skipped, ...two.skipped] };
}
