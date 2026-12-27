import { briefFromLine } from "@/engine/brief";
import { COLOURS, DEFAULT_KIT, INTENTS, KITS, STYLES, moneyFor, type KitCtx, type Section } from "./prompt-kits";
import { FILM_HOME, FILM_SERVICES, SELLS, filmFor, matchFilm, type Film } from "./prompt-films";
import { MAX_IDEA, PROMPT_CATEGORIES, folderFor } from "./prompt-writer";

// Our own prompt writer (no AI service): a few lines about a website in, a complete build prompt
// out, in the shape of the best scroll-film prompts (docs/PROMPT-RULES.md). The page opens on a
// pinned, full-screen film scrubbed by the scroll: one subject on one studio backdrop, three held
// scenes joined by two continuous moves. The prompt names every asset to make and how, the fonts,
// the colour tokens, the layer stack, the exact copy, the scroll-to-time curve with its windows and
// easings, the frame pipeline, the phone layout, reduced motion and an acceptance checklist.
// Everything is picked by rules from the idea's words and a hash of the idea, and the words of the
// page come from the engine's own copywriter (engine/brief.ts).

const hash = (s: string) => {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
};
const pick = <T,>(list: T[], h: number, k = 0): T => list[(h + k * 7919) % list.length];
const plain = (s: string) => s.replace(/\*/g, "").trim();
const sentence = (s: string) => {
  const t = plain(s);
  return /[.!?]$/.test(t) ? t : t + ".";
};

/** The words every still and clip of the film ends with, so all its shots match. */
export const stillLook = (backdropWord: string, bg: string) =>
  `studio product photograph, seamless ${backdropWord} backdrop (${bg}), soft key light from the upper left, gentle rim light, 85mm lens, sharp focus, high detail, photorealistic, no text, no logos, no watermark`;

/** Font pairs: a display face, a text face and, for some, a script or mono third. */
interface Fonts {
  display: [string, string, string];
  text: [string, string, string];
  third?: [string, string, string];
  /** Headline casing and tracking. */
  set: string;
  styles: string[];
}
const FONTS: Fonts[] = [
  { display: ["Bebas Neue", "400", "'Bebas Neue','Arial Narrow',Impact,sans-serif"], text: ["Barlow Condensed", "400;500;600", "'Barlow Condensed','Arial Narrow',sans-serif"], set: "uppercase, letter-spacing .01em, line-height .9", styles: ["bold", "product", "playful", "brutalist", "fitness"] },
  { display: ["Cormorant Garamond", "500;600", "'Cormorant Garamond',Georgia,serif"], text: ["Figtree", "400;500;600", "Figtree,system-ui,sans-serif"], third: ["Parisienne", "400", "Parisienne,cursive"], set: "uppercase, letter-spacing .2em with padding-left .2em so it stays optically centred, line-height 1.05", styles: ["luxury", "artisan", "organic", "editorial"] },
  { display: ["Instrument Serif", "400", "'Instrument Serif',Georgia,serif"], text: ["Inter Tight", "400;500;600", "'Inter Tight',system-ui,sans-serif"], set: "sentence case, letter-spacing -.03em, line-height .95, the accent word in italic", styles: ["minimal", "editorial", "tech", "light"] },
  { display: ["Syne", "600;700;800", "Syne,system-ui,sans-serif"], text: ["Manrope", "400;500;600", "Manrope,system-ui,sans-serif"], set: "uppercase, letter-spacing -.02em, line-height .92", styles: ["agency", "bold", "neon"] },
  { display: ["Playfair Display", "500;600", "'Playfair Display',Georgia,serif"], text: ["DM Sans", "400;500;700", "'DM Sans',system-ui,sans-serif"], set: "sentence case, letter-spacing -.02em, line-height 1, the accent word in italic", styles: ["luxury", "hotel", "light"] },
  { display: ["Space Grotesk", "500;600;700", "'Space Grotesk',system-ui,sans-serif"], text: ["Inter", "400;500;600", "Inter,system-ui,sans-serif"], third: ["JetBrains Mono", "400;500", "'JetBrains Mono',ui-monospace,monospace"], set: "sentence case, letter-spacing -.04em, line-height .95", styles: ["tech", "ai", "neon", "finance"] },
  { display: ["Fraunces", "500;600;700", "Fraunces,Georgia,serif"], text: ["Work Sans", "400;500;600", "'Work Sans',system-ui,sans-serif"], set: "sentence case, letter-spacing -.02em, line-height 1, soft optical size 144", styles: ["organic", "food", "playful", "retro"] },
  { display: ["Unbounded", "500;700", "Unbounded,system-ui,sans-serif"], text: ["Onest", "400;500;600", "Onest,system-ui,sans-serif"], set: "uppercase, letter-spacing -.02em, line-height .95", styles: ["playful", "neon", "bold"] },
  { display: ["Archivo Black", "400", "'Archivo Black',Impact,sans-serif"], text: ["Archivo", "400;500;600", "Archivo,system-ui,sans-serif"], set: "uppercase, letter-spacing -.01em, line-height .9", styles: ["brutalist", "construction", "car"] },
];

/** The effect layer over the film, per film (one is picked). */
const FX_ANY = [
  "a fine film grain at 5% opacity that shifts every frame, plus a soft vignette that darkens the corners by 20%",
  "a slow light sweep: a 30-degree band of white at 6% opacity that crosses the frame every 7s",
];
const FX: Record<string, string[]> = {
  burger: ["a canvas of 60 small ember dots drifting upward with a slight sideways wobble, flickering opacity and additive glow, respawning at the bottom"],
  pizza: ["a canvas of 60 small ember dots drifting upward with a slight sideways wobble, flickering opacity and additive glow, respawning at the bottom"],
  juice: ["a canvas of 40 tiny droplets drifting down slowly with a soft highlight on each, parallaxing 4% against the cursor"],
  coffee: ["a canvas of soft steam wisps rising and curling at 25% opacity, drawn as blurred noise ribbons"],
  tea: ["a canvas of soft steam wisps rising and curling at 25% opacity, drawn as blurred noise ribbons"],
  bakery: ["a canvas of 80 flour motes drifting through a shaft of light, catching it as they cross"],
  fitness: ["a canvas of 80 chalk motes drifting slowly downward through a hard rim light"],
  construction: ["a canvas of 80 dust motes drifting through a shaft of work light"],
  car: ["streaks of light that stretch horizontally with scroll velocity, like a long exposure, fading to nothing at rest"],
  ai: ["a field of 2,000 tiny points drifting in a slow curl-noise flow, brightening near the cursor"],
  tech: ["a fine 48px grid that fades out toward the edges, with a slow light sweep across it every 6s"],
  finance: ["a thin live-looking line chart in the accent colour, drawn across the lower third, ticking every 2s"],
  cocktail: ["a soft caustic shimmer (moving light pattern) at 8% across the backdrop, as if light passes through glass"],
  skincare: ["soft floating light circles drifting at 15% opacity, like bokeh"],
  hotel: ["a slow mist layer drifting across the lower third at 20% opacity"],
  flowers: ["a few petals drifting down slowly and turning as they fall, 12 at most"],
};

/** What the folder or film adds to the style words when picking fonts. */
const FOLDER_STYLE: Record<string, string> = {
  portfolio: "editorial", "saas-tech": "tech", "ai-products": "ai", "restaurant-food": "food", "real-estate": "luxury", "ecommerce-fashion": "product",
  "agency-creative": "agency", "finance-crypto": "finance", "health-wellness": "organic", "travel-hospitality": "hotel", "automotive-industry": "car", "3d-interactive": "neon",
};

const hex2 = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const lum = (h: string) => {
  const [r, g, b] = hex2(h).map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const mix = (a: string, b: string, t: number) => "#" + hex2(a).map((v, i) => Math.round(v + (hex2(b)[i] - v) * t).toString(16).padStart(2, "0")).join("").toUpperCase();
const rgb = (h: string) => `rgb(${hex2(h).join(",")})`;
const contrast = (a: string, b: string) => {
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
};

/** The idea's parts: what the rules read from a few lines. */
export interface IdeaRead {
  line: string;
  folder: string;
  film: Film;
  /** The idea named the film's subject itself (not only its kind of business). */
  named: boolean;
  styles: string[];
  intents: string[];
  accent?: string;
}

export function readIdea(idea: string): IdeaRead {
  const line = idea.trim().replace(/\s+/g, " ").slice(0, MAX_IDEA);
  // The folder by its own words, set right by the subject the idea names: a "yoga studio" is
  // health and wellness, not a design studio; a "lemonade stand" is food, not software.
  const named = matchFilm(line);
  const said = folderFor(line);
  const home = named ? FILM_HOME[named.id]?.folders : undefined;
  const folder = home && said !== "portfolio" && !home.includes(said) ? home[0] : said;
  const styles = STYLES.filter((s) => s.test.test(line)).map((s) => s.tag);
  const intents = INTENTS.filter((s) => s.test.test(line)).map((s) => s.id);
  const hexIn = /#([0-9a-f]{6})\b/i.exec(line)?.[0];
  const word = Object.keys(COLOURS).find((c) => new RegExp(`\\b${c}\\b`, "i").test(line));
  return { line, folder, film: filmFor(line, folder), named: !!named, styles, intents, accent: hexIn?.toUpperCase() ?? (word ? COLOURS[word] : undefined) };
}

/** Everything the rules decide for an idea: the film, the words, the fonts, the colour tokens and
 * the sections after the film. The written prompt (filmPrompt) and our own builder (lib/film-site.ts)
 * both read it, so the site we build is the site the prompt describes. */
export type FilmPlan = ReturnType<typeof filmPlan>;

/** The plan for an idea. Same idea, same plan; `turn` gives another take. */
export function filmPlan(idea: string, turn = 0) {
  const r = readIdea(idea);
  const h = hash(r.line.toLowerCase()) + turn * 104729;
  // The copywriter is told the kinds of business the subject belongs to and the names that suit it.
  const offer = FILM_SERVICES[r.film.id];
  const offers = r.named && offer ? (SELLS.test(r.line) ? offer.sell : offer.serve) : undefined;
  const spec = briefFromLine(r.line.slice(0, 1200), turn, undefined, r.named ? { kinds: FILM_HOME[r.film.id]?.kinds, names: r.film.brands, services: offers } : {});
  // An idea that names no subject opens on the copywriter's own headline for its kind of business.
  const film: Film = r.named ? r.film : { ...r.film, say: [spec.hero.title, r.film.say[1], r.film.say[2]] };
  const cat = PROMPT_CATEGORIES.find((c) => c.id === r.folder)?.name ?? "Website";
  const name = plain(spec.brand.name);
  const city = spec.city;
  const money = moneyFor(r.line);
  const kit = KITS[r.folder] ?? DEFAULT_KIT;
  const services = spec.features.items.map((i) => plain(i.title));
  const steps = spec.process.steps.map((s) => plain(s.title));
  const ctx: KitCtx = { name, city, services, steps, cta: plain(spec.hero.cta), money };

  // Colours: the backdrop is the page; ink is whichever of white or near-black reads on it.
  const lightWanted = r.styles.includes("light") ? true : r.styles.includes("dark") || r.styles.includes("neon") ? false : undefined;
  let bg = film.backdrop[1].toUpperCase();
  if (lightWanted === true && lum(bg) < 0.25) bg = mix(bg, "#FFFFFF", 0.82);
  if (lightWanted === false && lum(bg) > 0.2) bg = mix(bg, "#000000", 0.8);
  const darkInk = contrast(bg, "#14110F") > contrast(bg, "#FFFFFF");
  const ink = darkInk ? "#14110F" : "#FFFFFF";
  const inkRgb = darkInk ? "20,17,15" : "255,255,255";
  // The owner's colour, else the film's own accent, else the backdrop's colour where it still reads.
  const own = film.backdrop[2].toUpperCase();
  const accent = r.accent ?? (contrast(own, bg) >= 3 ? own : contrast(film.backdrop[1], bg) >= 3 ? film.backdrop[1].toUpperCase() : darkInk ? mix(bg, "#000000", 0.6) : mix(bg, "#FFFFFF", 0.75));
  const top = mix(bg, "#000000", 0.08);
  const bottom = mix(bg, "#FFFFFF", 0.08);
  // The backdrop's name changes only with its colour: a light site on a backdrop that is already
  // light keeps its film's own words, so it still opens on the library's footage of it.
  const backdropWord = bg === film.backdrop[1].toUpperCase() ? film.backdrop[0] : lightWanted ? `pale ${film.backdrop[0]}` : `very dark ${film.backdrop[0]}`;

  // Fonts: the pair whose styles share most with the idea's style words, its folder and its film.
  const want = new Set([...r.styles, FOLDER_STYLE[r.folder], film.id]);
  const scored = FONTS.map((x, i) => ({ x, k: x.styles.filter((s) => want.has(s)).length * 10 + ((h >> i) & 3) }));
  const fonts = scored.sort((a, b) => b.k - a.k)[0].x;
  const fam = (f: [string, string, string]) => `family=${f[0].replace(/ /g, "+")}${f[1] === "400" ? "" : ":wght@" + f[1]}`;
  const gf = `https://fonts.googleapis.com/css2?${[fonts.display, fonts.text, ...(fonts.third ? [fonts.third] : [])].map(fam).join("&")}&display=swap`;

  // Copy: the film's three headlines (the accent word in *stars* is set in --accent), the engine's
  // own sentences for the business under them.
  const [headline, scene2, close] = film.say.map(plain);
  // A starting price only where the business sells one thing at a typical price (a coffee, a pair
  // of shoes, a night's stay, a monthly plan), in the local money; the owner edits it in the maker.
  const sells = /shop|product|food|beauty|pets|hotel|fitness|school/.test(spec.business) || ["restaurant-food", "ecommerce-fashion"].includes(r.folder);
  const price = sells && r.named && film.price ? `From ${money(film.price[0])}${film.price[1] ? ` a ${film.price[1]}` : ""}` : "";
  const scene2Sub = r.named ? film.how : sentence(spec.intro.title);
  const stats = spec.stats.slice(0, 3).map((s) => [plain(s.value), plain(s.label)]);
  while (stats.length < 3) stats.push([String(services.length), "Ways we can help"]);
  const navLinks = spec.nav.links.slice(0, 3).map(plain);
  const ctaNav = plain(spec.nav.cta);

  // After the film: the signature for the business, its sections, then what the idea asked for.
  const sig = pick(kit.signatures, h, 3);
  const asked: Section[] = INTENTS.filter((x) => r.intents.includes(x.id) && !kit.sections.some((s) => s.label === x.section.label) && !sig.label.startsWith(x.section.label)).map((x) => x.section);
  const after: Section[] = [{ label: sig.label, lines: sig.lines }, ...kit.sections, ...asked].slice(0, 6);
  const layer = pick(FX[film.id] ?? FX_ANY, h, 4);
  const styleNotes = STYLES.filter((s) => r.styles.includes(s.tag)).map((s) => s.note);
  const needs3d = r.folder === "3d-interactive" || r.styles.includes("3d");
  const where = city ? ` in ${city}` : "";
  const faqs = spec.faq.slice(0, 4);

  return { r, h, spec, film, cat, name, city, ctx, bg, ink, inkRgb, accent, top, bottom, backdropWord, fonts, gf, headline, scene2, scene2Sub, close, price, stats, navLinks, ctaNav, after, layer, styleNotes, needs3d, where, faqs };
}

/** The accent marker for a headline's table cell. */
const accentWord = (t: string) => {
  const m = /\*([^*]+)\*/.exec(t);
  return m ? `; the word "${m[1].replace(/[.,]$/, "")}" in \`--accent\`` : "";
};

/** The build prompt for an idea, written by rules. Same idea, same prompt; `turn` gives another take. */
export function filmPrompt(idea: string, turn = 0): string {
  const { r, h, spec, film, cat, name, city, ctx, bg, ink, inkRgb, accent, top, bottom, backdropWord, fonts, gf, headline, scene2, scene2Sub, close, price, stats, navLinks, ctaNav, after, layer, styleNotes, needs3d, where, faqs } = filmPlan(idea, turn);
  const P: string[] = [];
  const add = (...xs: string[]) => P.push(...xs);

  add(
    `# ${name}: scroll-film ${cat.toLowerCase()} site (build prompt)`,
    "",
    `Build a one-page website for **${name}**${where}. The owner's brief, to follow exactly: "${r.line.replace(/"/g, "'")}"${/[.!?]$/.test(r.line.trim()) ? "" : "."} The page opens on a single pinned, full-screen film that is scrubbed by scrolling, on one ${backdropWord} studio backdrop. It holds on three scenes joined by two continuous slow-motion moves: (1) ${film.scenes[0]}; (2) ${film.scenes[1]}; (3) ${film.scenes[2]}. Over the film sits a simple interface: a logo, three nav links, an outlined "${ctaNav}" button, one big headline and one sentence per scene, three statistics on the second scene, ${price ? `a price and a filled button` : "a filled button"} on the third, a scene counter and a thin progress line. The film always covers the entire window, so no edge of the media is ever visible, and there are two sets of footage: 16:9 for landscape windows and 9:16 for phones. After the film, the page continues with ${after.length} sections (section 7) and a footer. ${needs3d ? "Use React + Vite with three.js (React Three Fiber and drei) where section 7 asks for 3D, " : "Build it as one HTML file with inline CSS and JS (or React + Vite if preferred), "}with Lenis for smooth scrolling and no other runtime libraries except mp4box.js 0.5.2 inside a worker. Write real copy everywhere, no lorem ipsum. Recreate it exactly as specified below.`,
    "",
    "## 1. Assets (make these first)",
    "",
    "The film is made from three stills and two clips. Make the stills in an image model and the clips in an image-to-video model that takes a start frame and an end frame (each clip starts on one still and ends on the next). The camera never moves; only the subject does. Same backdrop, same light and the same lens in every shot, so the joins are invisible.",
    "",
    "**Every still prompt ends with:** `" + stillLook(backdropWord, bg) + "`.",
    "",
    "### 1.1 Landscape set (16:9, 1920 × 1080), used on windows wider than 820px that are not portrait",
    "",
    "| Scene | Still prompt (start of the shot) | Composition |",
    "|---|---|---|",
    `| 1 | ${film.scenes[0]} | Subject centred at about 30% of the frame width, the top third empty for the headline |`,
    `| 2 | ${film.scenes[1]} | Everything inside the middle 70% of the frame, the top third empty |`,
    `| 3 | ${film.scenes[2]} | Subject at about two thirds of the width; the left 45% is empty for the closing copy |`,
    "",
    "| Clip | From → to | Move (the video prompt) | Frames |",
    "|---|---|---|---|",
    `| 1 | Scene 1 → scene 2 | ${film.moves[0]}, slow motion, locked-off camera | 25 fps, 130 frames, no sound |`,
    `| 2 | Scene 2 → scene 3 | ${film.moves[1]}, slow motion, locked-off camera | 25 fps, 130 frames, no sound |`,
    "",
    "### 1.2 Portrait set (9:16, 1080 × 1920), used at 820px and narrower or in any portrait window",
    "",
    "The same three stills and two clips recomposed for a tall frame: the subject centred at about half the height and about 45% of the width wide, the action kept inside the middle 88% of the width, the top third empty for the copy.",
    "",
    "### 1.3 Preparing the clips",
    "",
    "- Encode each clip as H.264 MP4 with `+faststart`, a keyframe every 10 frames (`-g 10`), CRF 20, no audio.",
    "- Drop **frame 0** from each clip's frame list (its tint usually differs from the rest, which shows as a colour jump) and any **repeated frames** (generated clips repeat about one frame a second, which makes the scrub hitch). List the frames to leave out next to each clip URL.",
    "- Serve stills as WebP (1920 wide, 1280 for the portrait set) through any image resizer, and clips from a host that sends open CORS headers.",
    "- **Free ways to make them:** Open Higgsfield AI (open source, on GitHub) or any image-to-video model that takes a start and an end frame. No stock footage: every shot is made for this film.",
    "- Put every URL in one `ASSETS` object at the top of the script: `still1..3`, `clip1..2` for each set, with each clip's frames to leave out.",
    "",
    "## 2. Fonts",
    "",
    "| Family | Weights | Use |",
    "|---|---|---|",
    `| **${fonts.display[0]}** | ${fonts.display[1].replace(/;/g, ", ")} | Logo wordmark, headlines, statistic numbers${price ? ", price" : ""} |`,
    `| **${fonts.text[0]}** | ${fonts.text[1].replace(/;/g, ", ")} | Everything else: nav, buttons, sentences, labels, counter |`,
    ...(fonts.third ? [`| **${fonts.third[0]}** | ${fonts.third[1].replace(/;/g, ", ")} | ${/mono/i.test(fonts.third[0]) ? "Small technical labels, the scene counter and numbers in tables" : "One handwritten line per scene, under the headline"} |`] : []),
    "",
    `- Google Fonts: \`${gf}\``,
    `- Fallbacks: \`${fonts.display[2]}\` and \`${fonts.text[2]}\`.`,
    `- Headlines: ${fonts.set}. Weight as listed, never faux-bold.`,
    `- \`body\`: ${fonts.text[0]} 500, 15px/1.45, letter-spacing .02em, colour \`--ink\`, antialiased, \`overflow-x: clip\`.`,
    "",
    "## 3. Colour tokens and scaling",
    "",
    "| Token | Value | Use |",
    "|---|---|---|",
    `| \`--bg\` | \`${bg}\` | Page and stage background, \`theme-color\`, the text on filled buttons, the selection text colour |`,
    `| \`--ink\` | \`${ink}\` | Headlines, nav, buttons, numbers |`,
    `| \`--soft\` | \`rgba(${inkRgb},.82)\` | Sentences, statistic labels, counter and hint |`,
    `| \`--line\` | \`rgba(${inkRgb},.35)\` | The progress line's track and hairlines |`,
    `| \`--accent\` | \`${accent}\` | ${r.accent ? "The owner's colour: " : ""}focus rings, the active scene number, the price, one word per headline at most |`,
    `| canvas clear | vertical gradient \`${rgb(top)}\` (top) → \`${rgb(bg)}\` (middle) → \`${rgb(bottom)}\` (bottom) | Painted behind the film before any frame has loaded |`,
    "",
    "- `--pad: clamp(18px, 3.4vw, 56px)`. `--ease: cubic-bezier(.2,.7,.2,1)`.",
    "- Scaling: the design is drawn on a 1440 × 900 canvas. `--u = min(100vw/1440, 100vh/900)`, and every desktop size is written as `calc(N * var(--u))` with a px minimum where readability needs one. On phones use `--uM = min(100vw/390, 100vh/844)`.",
    `- \`::selection\`: \`--ink\` background, \`--bg\` text. Focus ring: 2px solid \`--accent\`, offset 4px.`,
    `- **Button** (\`.btn\`): inline-flex, centred, min-height 44px, padding 0 26px, 2px solid \`--ink\` border, ${fonts.text[0]} 600, 15px, letter-spacing .12em, uppercase, transparent. Hover: \`--ink\` fill, \`--bg\` text, lifted 2px (background and colour .25s, transform .35s \`--ease\`). **Filled** (\`.btn.fill\`): \`--ink\` fill and \`--bg\` text at rest, transparent on hover. The nav button is smaller: min-height 36px, padding 0 16px, 14px.`,
    ...(styleNotes.length ? ["", "**Style asked for by the owner:**", ...styleNotes.map((n) => `- ${n}`)] : []),
    "",
    "## 4. Layer stack (bottom to top)",
    "",
    "| # | Layer | What it is |",
    "|---|---|---|",
    "| 1 | `#stage` | `position: fixed; inset: 0` while the film is pinned; background `--bg`. |",
    "| 2 | `#still` | The current scene's still, `object-fit: cover`, shown only until the first clip frame is ready. |",
    "| 3 | `#film` | The canvas the decoded frames are drawn on (device pixel ratio up to 2). |",
    `| 4 | \`#fx\` | ${layer[0].toUpperCase() + layer.slice(1)}. It is drawn only while it is on screen and hidden (\`visibility: hidden\`) when its strength is 0. |`,
    "| 5 | `#copy` | The three scene blocks (headline, sentence, stats, price, buttons); only the active one takes pointer events. |",
    "| 6 | `#ui` | Scene counter and the progress line, bottom left and bottom right. |",
    "| 7 | `#nav` | Logo, three links and the outlined button. |",
    "| 8 | `#hint` | \"SCROLL\" with a 1px line that draws downward on a loop. |",
    "",
    "Empty full-screen layers must never stay composited: a layer with nothing to show gets `visibility: hidden`, or integrated GPUs drop to about 20 fps.",
    "",
    "## 5. Page structure and exact copy",
    "",
    "```",
    "header#nav (fixed, z 20)",
    "section#film (height 600vh)",
    "  div#stage (sticky, top 0, 100vh)  layers 1 to 8",
    ...after.map((s) => `section#${s.label.toLowerCase().replace(/\(signature\)/, "").trim().replace(/[^a-z0-9]+/g, "-").replace(/-$/, "")}`),
    "section#faq",
    "footer",
    "```",
    "",
    `**Nav** (height 84u, padding 0 \`--pad\`, \`mix-blend-mode: normal\`): left, the wordmark "${name.toUpperCase()}" in ${fonts.display[0]} at max(20px, 28u); centre, ${navLinks.map((l) => `"${l}"`).join(", ")} in ${fonts.text[0]} 500, 14px, uppercase, letter-spacing .14em, each with an underline that grows from the left over .3s on hover; right, the outlined nav button "${ctaNav}". On scroll down past the film the nav hides (translateY -100%, .35s); scrolling up brings it back.`,
    "",
    "| Scene | Headline (display face) | Sentence (`--soft`, max 34ch) | Extras |",
    "|---|---|---|---|",
    `| 1 · ${film.names[0]} | "${headline}" at clamp(56px, 9vw, 150px), left-aligned at \`--pad\`, top 22vh${accentWord(film.say[0])} | "${sentence(spec.hero.sub)}" | Eyebrow above the headline: "${plain(spec.hero.eyebrow)}" (12px, uppercase, letter-spacing .2em) |`,
    `| 2 · ${film.names[1]} | "${scene2}" at clamp(44px, 6.5vw, 110px), centred, top 12vh${accentWord(film.say[1])} | "${scene2Sub}" | Three statistics in a row at the bottom third: ${stats.map(([v, l]) => `"${v}" / "${l}"`).join(", ")}; numbers at 64u in the display face, labels 13px uppercase |`,
    `| 3 · ${film.names[2]} | "${close}" at clamp(48px, 7vw, 120px), left-aligned in the empty left 45%, vertically centred${accentWord(film.say[2])} | "${sentence(spec.cta.sub)}" | ${price ? `The price "${price}" at 40u in \`--accent\`, then ` : ""}a filled button "${plain(spec.cta.button)}" and an outlined "${plain(spec.hero.cta) === plain(spec.cta.button) ? "Learn more" : plain(spec.hero.cta)}" |`,
    "",
    `**Scene counter** (bottom left, \`--pad\` in): "01 / 03" in ${fonts.third && /mono/i.test(fonts.third[0]) ? fonts.third[0] : fonts.text[0]} 500, 13px, letter-spacing .2em, with the scene's name after it ("${film.names[0].toUpperCase()}", "${film.names[1].toUpperCase()}", "${film.names[2].toUpperCase()}"). The number rolls to the next one (translateY 100% → 0, .5s \`--ease\`) when the scene changes.`,
    "",
    "**Progress line** (bottom right, 160u wide, 2px): track `--line`, fill `--ink` with `transform: scaleX(p)` from the left.",
    "",
    "## 6. Scroll, timing and state",
    "",
    "- `p` is the film's scroll progress, 0 to 1, over the 600vh section (500vh of travel while `#stage` is sticky). The page is a pure function of `p`.",
    "- The displayed value eases toward the scroll value every frame: `pd += (p − pd) × (1 − e^(−8·dt))`, with dt capped at .1s, so trackpad and wheel both feel smooth.",
    "- `seg(t, a, b) = clamp((t − a)/(b − a), 0, 1)`. `easeOutCubic`, `easeInOutCubic` and `easeOutBack(t, s) = 1 + (s+1)(t−1)³ + s(t−1)²`.",
    "",
    "| `pd` window | What happens |",
    "|---|---|",
    "| 0 to .10 | Hold on scene 1. Scene 1 copy is fully in. |",
    "| .10 to .45 | Clip 1 scrubs: frame index = round(easeInOutCubic(seg(pd, .10, .45)) × (n1 − 1)) over the kept frames. |",
    "| .45 to .55 | Hold on scene 2. The statistics count up once (1.2s, easeOutCubic) when .47 is first passed. |",
    "| .55 to .90 | Clip 2 scrubs the same way over seg(pd, .55, .90). |",
    "| .90 to 1 | Hold on scene 3. The closing copy and buttons are in. |",
    "",
    "**Copy windows.** Each scene's block reveals with `reveal(el, q)`: opacity = easeOutCubic(q), translateY = (1 − q)·18u, blur = (1 − q)·8px. Scene 1 is in at load (q = 1) and leaves over seg(pd, .06, .14) in reverse. Scene 2 enters over seg(pd, .40, .48) and leaves over seg(pd, .52, .60). Scene 3 enters over seg(pd, .85, .93) and stays. Within a block, the headline lines lead and the sentence, stats and buttons follow, each .03 later in `pd`.",
    "",
    "**Load sequence** (before any scroll): the still fades in from `--bg` over .8s; the headline rises line by line from a mask (translateY 105% → 0, .9s, 80ms stagger, `--ease`); the eyebrow, sentence and nav fade in .3s after it; the hint appears last and fades out as 1 − seg(pd, 0, .04).",
    "",
    `**Fx layer.** ${layer[0].toUpperCase() + layer.slice(1)}: full strength on scene 1, fading to 0 over seg(pd, .10, .30) and back in over seg(pd, .85, 1).`,
    "",
    "## 7. After the film",
    "",
    "The film section ends, `#stage` unpins and the page scrolls normally into these sections, in this order. Each section's content reveals with the same `reveal()` as the film copy, once, when 20% of it is visible, staggered 60ms within a group.",
    "",
    ...after.flatMap((s) => [`**${s.label}**`, ...s.lines(ctx).map((l) => `- ${l}`), ""]),
    "**FAQ**",
    ...faqs.map((f) => `- "${plain(f.q)}" ${plain(f.a)}`),
    "- An accordion: opening an item animates its height (.45s `--ease`) and turns the plus into a cross.",
    "",
    "**FOOTER**",
    `- ${[spec.contact.email, spec.contact.phone, spec.contact.address, spec.contact.hours].filter(Boolean).map(plain).join(" · ")}.`,
    `- The wordmark "${name.toUpperCase()}" set across the full width at 22vw in the display face, cropped by the bottom edge of the page, rising 8% as the footer scrolls into view.`,
    "",
    "## 8. Frame pipeline",
    "",
    "Generated clips have few keyframes, so seeking a `<video>` cannot scrub smoothly. Instead:",
    "",
    "- A Web Worker fetches each MP4 (clip 1 first, then clip 2), demuxes it with mp4box.js 0.5.2 and decodes every sample with WebCodecs `VideoDecoder` (at most 12 frames in flight).",
    "- Each kept frame becomes `createImageBitmap(frame, { resizeWidth: 1440, resizeHeight: 810, resizeQuality: 'high' })` (810 × 1440 for the portrait set) and is transferred to the page. Keep every frame of both clips; about 260 bitmaps is fine.",
    "- Draw on `#film` only when the needed frame index changes. If that frame is not decoded yet, draw the nearest one that is. Hide `#still` once the first frame of clip 1 is drawn.",
    "- **Fit (cover):** s = max(VW/1920, VH/1080), centred; for the portrait set s = max(VW/1080, VH/1920). No edge of the film is ever visible.",
    "- **Fallback:** without WebCodecs, crossfade the three stills by `pd` (scene 1 → 2 over the clip 1 window, 2 → 3 over the clip 2 window) and keep everything else the same.",
    "- Pick the set once on load and again on resize when the orientation class changes (landscape > 820px and not portrait; otherwise portrait), reusing the frames already decoded for that set.",
    "",
    "## 9. Phones (portrait, 820px and narrower)",
    "",
    "- The portrait set plays. Headlines drop to clamp(40px, 12vw, 64px), centred, top 12vh; sentences centre under them at 88vw.",
    "- The statistics stack in a row of three at 34·uM, labels at 11px. Scene 3's copy moves above the subject, centred, with the buttons stacked full width at the bottom (bottom 7vh).",
    "- The nav becomes the wordmark and a 44px menu button that opens a full-screen sheet in `--bg` with the links at 40px, staggered in 50ms apart.",
    "- The film section is 500vh. Sections after the film stack to one column; horizontal tracks become swipe rows with scroll-snap.",
    "",
    "## 10. Reduced motion",
    "",
    "With `prefers-reduced-motion: reduce`: no scrub. The film section is 300vh and shows the three stills, crossfading at .33 and .66; copy fades only (no translate or blur); the statistics show their final values; marquees, loops and the fx layer are off. All content stays the same.",
    "",
    "## 11. Acceptance checklist",
    "",
    "1. On load, scene 1 shows edge to edge on any window size, with the headline rising line by line and no layout shift.",
    "2. Scrolling down scrubs smoothly forward and back through clip 1 and clip 2 with no hitch once frames are decoded, and the joins between clips are invisible.",
    "3. Scene 2 holds with the three statistics counting once; scene 3 holds with the closing copy" + (price ? ", the price" : "") + " and both buttons working.",
    "4. The counter, scene name and progress line always match the scene on screen.",
    "5. Scrolling up reverses everything exactly, back to scene 1.",
    "6. At 390 × 844 the portrait set plays and every element is on screen; at 768 × 1024 and 1440 × 900 the landscape set plays.",
    `7. After the film, ${after.map((s) => plain(s.label.replace(/\(signature\)/, "")).toLowerCase()).join(", ")}, the FAQ and the footer all appear in order with their exact copy.`,
    "8. 60 fps while scrubbing on an integrated-GPU laptop; no idle full-screen layer stays visible.",
    "9. Keyboard: every link and button is reachable, with the focus ring visible; Space and Page Down move through the film.",
    "10. Lighthouse 90+ for accessibility and best practices; every image has alt text; the page works (stills only) without JavaScript video support.",
  );
  return P.join("\n");
}

/** A prompt is usable when it has its title and the main sections. */
export function looksComplete(text: string): boolean {
  return /^# /.test(text) && /## 1\. Assets/.test(text) && /## 3\. Colour tokens/.test(text) && /## 6\. Scroll/.test(text) && /## 11\. Acceptance/.test(text) && text.split(/\s+/).length > 900;
}
