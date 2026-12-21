import { briefFromLine } from "@/engine/brief";
import { PROMPT_CATEGORIES, TEMPLATES, type PromptEntry } from "./prompt-templates";
import FULL from "./prompts.gen.json";

// The prompt writer behind /prompts: a few lines about a website in, a complete build prompt out,
// in the same shape and at the same level of detail as the library in prompts/ (design tokens with
// exact colours and fonts, every section with its copy and layout, one signature interaction, the
// motion rules, responsive rules and the deliverable). Gemini writes it on the server
// (app/api/prompt); without a key, or when no model answers, rulesPrompt() builds one from the
// nearest library prompt's design system and the engine's own copy for the idea.

export const MAX_IDEA = 1200;

/** A library prompt with its text (server only: the pages get the index without the texts). */
export type LibraryPrompt = PromptEntry & { text: string };
export const LIBRARY = FULL as LibraryPrompt[];

/** The library folder an idea belongs to, from its words, then from the business it describes. */
export function folderFor(idea: string): string {
  const s = " " + idea.toLowerCase() + " ";
  if (/\b(portfolio|my work|freelance|i am a|i'm a|personal site|resume|cv)\b/.test(s)) return "portfolio";
  if (/\b(ai|a\.i\.|gpt|llm|agent|agents|machine learning|chatbot|copilot)\b/.test(s)) return "ai-products";
  if (/\b(crypto|bitcoin|exchange|fintech|bank|banking|payment|payments|wealth|invest|investment|savings|wallet|trading)\b/.test(s)) return "finance-crypto";
  if (/\b(3d|three\.js|webgl|game|games|gaming|esports|interactive|configurator|solar system|metaverse)\b/.test(s)) return "3d-interactive";
  if (/\b(saas|software|app|platform|api|developer|dashboard|startup|tool|crm|b2b)\b/.test(s)) return "saas-tech";
  if (/\b(car|cars|ev|electric vehicle|motors|garage|construction|builder|factory|robot|robotics|industrial|logistics|machinery)\b/.test(s)) return "automotive-industry";
  if (/\b(hotel|resort|villa|travel|tour|tours|trek|retreat|glamping|camping|hostel|airbnb|holiday)\b/.test(s)) return "travel-hospitality";
  if (/\b(restaurant|cafe|café|coffee|bakery|bar|cocktail|food|kitchen|juice|pizza|sushi|burger|catering|bistro)\b/.test(s)) return "restaurant-food";
  if (/\b(real estate|property|properties|apartment|apartments|homes|realtor|estate agent|tower|residences|coworking|workspace)\b/.test(s)) return "real-estate";
  if (/\b(shop|store|fashion|clothing|apparel|shoes|sneakers|jewelry|jewellery|candle|candles|ecommerce|e-commerce|brand|product|headphones|skincare|cosmetics)\b/.test(s)) return "ecommerce-fashion";
  if (/\b(agency|studio|branding|design studio|production|film|films|creative|marketing)\b/.test(s)) return "agency-creative";
  if (/\b(dentist|dental|clinic|doctor|health|yoga|gym|fitness|therapy|therapist|physio|spa|wellness|hospital|medical)\b/.test(s)) return "health-wellness";
  return "saas-tech";
}

const words = (s: string) => new Set(s.toLowerCase().match(/[a-z0-9]{3,}/g) ?? []);

/** Library prompts closest to an idea: its folder first, then the most words in common. */
export function nearestPrompts(idea: string, n = 2): LibraryPrompt[] {
  const folder = folderFor(idea);
  const mine = words(idea);
  const score = (p: LibraryPrompt) => {
    const theirs = words(`${p.title} ${p.type} ${p.tags.join(" ")} ${p.mood} ${TEMPLATES[p.id]?.line ?? ""}`);
    let k = p.folder === folder ? 10 : 0;
    for (const w of mine) if (theirs.has(w)) k += 1;
    return k;
  };
  return [...LIBRARY].sort((a, b) => score(b) - score(a) || a.id.localeCompare(b.id)).slice(0, n);
}

export const PROMPT_SYSTEM = `You are the creative director and lead front-end engineer of a studio known for award-winning, motion-rich websites. You write build prompts that an AI coding tool (Claude, Cursor, Bolt, Lovable, v0, Google AI Studio) turns into a finished website in one go. Your prompts are famous for being exact: a developer could build the page from them without asking a single question.

The user gives you a few lines about a website. Expand them into ONE complete build prompt.

FORMAT (plain text, no markdown fences, no ** bold, no # headings). Start with exactly these header lines, then one blank line, then the prompt body:
Title: <Brand> — <short descriptor>
Category: <one of: ${PROMPT_CATEGORIES.map((c) => c.name).join(", ")}>
Type: <e.g. Restaurant website, one page>
Tags: <4 to 6 comma-separated style tags>
Mood: <a short evocative line>

BODY, in this order, section labels in CAPITALS on their own line, details as "- " bullets:
1. One opening paragraph: what the site is for (brand, what it does, where, for whom) and the stack. Default stack: React + Vite, Tailwind CSS, Framer Motion (motion/react), lucide-react icons and Lenis smooth scroll; add three.js with @react-three/fiber and drei only when the idea needs 3D, GSAP ScrollTrigger only for heavy scroll pinning, matter-js only for physics. Say: write real copy everywhere, no lorem ipsum.
2. DESIGN TOKENS: exact hex colours (background, surface, ink, muted, lines, one accent and when to use it), two or three real Google Fonts with weights and what each is for, heading letter-spacing and line-height, radius, any texture (grain, grid, noise) with its opacity.
3. The opening section (name it, e.g. HERO or HERO: <IDEA>): the full-bleed media (describe the exact shot for a background video and give a free stock search, e.g. Pexels search: "..."; or a WebGL/three.js scene described precisely), overlay gradient, the eyebrow, the exact headline with clamp() size and ONE accent word marked with *asterisks* and how it is styled, the sub line, the buttons with their labels and styles, and the load sequence with durations, staggers and easing.
4. The navbar (position, contents, hover behaviour, what happens on scroll).
5. One SIGNATURE section marked "(signature)": the memorable scroll-driven or interactive moment that makes this site unlike any template (pinned scroll story, scrubbed video, 3D object, draggable gallery, physics, cursor-reactive effect, live demo). Describe every stage, what moves, how far, how fast, and what triggers it.
6. Four to seven further sections that this business really needs (services or menu, work, pricing, team, testimonials, booking or contact form, FAQ, location), each with real example content: names, prices in the local currency, numbers, quotes.
7. FOOTER: its content and one closing visual flourish.
8. MOTION RULES: the easing curves as cubic-bezier values, durations, reveal recipe (what animates from what to what, at what visibility), what pauses off-screen, and the prefers-reduced-motion behaviour.
9. RESPONSIVE: what changes under 768px.
10. DELIVERABLE: the production bar (accessibility, performance targets, fallbacks, data in JSON where useful).

RULES
- Be concrete: hex values, font names, px/vw/clamp sizes, ms/s durations, cubic-bezier easings, counts, labels. Never write "nice", "modern colours" or "some animation".
- Invent plausible specifics the user left out (a brand name if none is given, product names, prices, stats), but keep everything the user said exactly as they said it (names, city, services, colours, style words).
- Make it original: never copy the example prompt's brand, copy, palette or signature idea. The example only shows the level of detail expected.
- 650 to 950 words. Write in English unless the user wrote in another language.
- Only the prompt. No preface, no closing remarks.`;

export function writerUser(idea: string, examples: LibraryPrompt[]): string {
  const ex = examples[0];
  return `EXAMPLE OF THE EXPECTED SHAPE AND DETAIL (a different business; do not reuse its content):
-----
Title: ${ex.title}
Category: ${ex.category}
Type: ${ex.type}
Tags: ${ex.tags.join(", ")}
Mood: ${ex.mood}

${ex.text}
-----

THE USER'S IDEA:
"""${idea}"""

Write the complete build prompt for the user's idea now.`;
}

/** Tidies a model's answer: no fences or markdown emphasis, the header lines first. */
export function cleanPrompt(text: string): string {
  let t = text.replace(/\r\n/g, "\n").trim();
  t = t.replace(/^```[a-z]*\n?/i, "").replace(/\n?```$/, "");
  t = t.replace(/\*\*([^*\n]+)\*\*/g, "$1").replace(/^#{1,6}\s+/gm, "");
  const at = t.search(/^Title:/m);
  if (at > 0) t = t.slice(at);
  return t.trim().slice(0, 16000);
}

/** A prompt is usable when it has its header and the main sections. */
export function looksComplete(text: string): boolean {
  return /^Title:/m.test(text) && /DESIGN TOKENS/.test(text) && /MOTION/.test(text) && text.split(/\s+/).length > 300;
}

/** A section of a library prompt: the bullets under its label, up to the next blank line. */
function block(text: string, label: string): string {
  const para = text.split(/\n\s*\n/).find((p) => p.startsWith(label));
  return para ? para.split("\n").slice(1).join("\n").trim() : "";
}

const plain = (s: string) => s.replace(/\*/g, "");

/**
 * The prompt without AI: the idea's brand, headline, services, steps and questions from the
 * engine's rules writer, dressed in the design system and motion rules of the nearest library
 * prompt, with the opening shot and signature moment its category is known for.
 */
export function rulesPrompt(idea: string): string {
  const line = idea.trim().replace(/\s+/g, " ").slice(0, MAX_IDEA);
  const spec = briefFromLine(line.slice(0, 400));
  const near = nearestPrompts(line, 1)[0];
  const cat = PROMPT_CATEGORIES.find((c) => c.id === near.folder)?.name ?? near.category;
  const name = spec.brand.name;
  const tokens = block(near.text, "DESIGN TOKENS");
  const clip = spec.look.video || "cinematic b-roll";
  const where = spec.city ? ` in ${spec.city}` : "";
  const services = spec.features.items.map((i) => i.title);
  const steps = spec.process.steps.map((s) => s.title);
  return `Title: ${name} — ${cat} website
Category: ${cat}
Type: ${spec.kind === "portfolio" ? "Personal portfolio, one page" : `${cat} website, one page`}
Tags: full-bleed video, pinned services, horizontal process, counters, scroll-lit quote
Mood: ${spec.look.mood}

Build a one-page website for ${name}${where}. The owner's brief, to follow exactly: "${line.replace(/"/g, "'")}". Use React + Vite, Tailwind CSS, Framer Motion (motion/react), lucide-react icons and Lenis for smooth scrolling. Write real copy everywhere. No lorem ipsum.

DESIGN TOKENS
${tokens || "- Background #0B0B0D. Surface #141417. Ink #F3F1EC. Muted #9A988F. Accent #E4B363, used only on accent words, buttons and focus rings.\n- Fonts: \"Instrument Serif\" italic for accent words and \"Inter Tight\" 400/500/600 for everything else. Headings letter-spacing -0.04em, line-height 0.95."}

NAVBAR
- A floating glass pill, fixed at top-5 and centred, max-width 760px, background white/6 with backdrop-blur 14px and a 1px border at 10% ink.
- Left: "${name}". Centre: ${spec.nav.links.map((l) => `"${l}"`).join(", ")}, 14px muted, turning to ink on hover with an underline that grows from the left over 300ms.
- Right: a "${spec.nav.cta}" button in the accent colour.
- It hides on scroll down and slides back on scroll up (300ms).

HERO (100vh)
- A full-bleed background video: ${clip}, slow and cinematic, autoplay muted loop playsInline, object-cover. Free stock: Pexels search "${clip}". Show a poster first and fade the video in over 800ms when it can play.
- Overlay: linear-gradient(to bottom, rgba(0,0,0,0.15), rgba(0,0,0,0.75)) so the words stay readable.
- Eyebrow: "${plain(spec.hero.eyebrow)}" in 12px uppercase with 0.18em tracking.
- Headline at clamp(48px, 8vw, 128px): "${spec.hero.title}". The word between *asterisks* is set in the accent font and colour.
- Sub, max 52ch: "${plain(spec.hero.sub)}"
- Buttons: "${spec.hero.cta}" (accent fill) and "How it works" (ghost with a 1px border).
- Load sequence: the headline lines rise from a mask (y 110% to 0) with a 0.08s stagger over 1.1s, ease [0.22, 1, 0.36, 1]; the eyebrow, sub and buttons fade up 16px after them.

MARQUEE
- An infinite strip of ${[...services, plain(spec.brand.tagline)].map((s) => `"${s}"`).join(" ✳ ")} in 56px display type, moving at 40s per loop. It speeds up and leans with scroll velocity, with faded edges.

SERVICES (signature)
- A pinned section: the left column lists ${services.map((s) => `"${s}"`).join(", ")} as large rows (48px) with index numbers; the right column is a sticky picture that changes as each row reaches the middle of the screen, with a vertical clip-path wipe (inset 100% 0 0 0 to 0) over 0.7s.
- Each row expands to show two sentences about it and a "${spec.hero.cta}" link. Hovering a row slides it 16px right and turns its number to the accent colour.

HOW IT WORKS
- A horizontal pinned track of ${steps.length} steps (${steps.map((s) => `"${s}"`).join(" → ")}). Vertical scroll moves the track sideways; a progress line along the bottom fills with the accent colour, and each step's number counts in as it reaches the centre.

NUMBERS
- Three large counters that count up once when 40% visible (1.6s, ease-out): ${spec.stats.map((s) => `"${s.value} ${s.label}"`).join(", ")}.

TESTIMONIAL
- One large quote in the accent font at 40px: "${plain(spec.quote.text)}", with a name and role underneath. Words light up from 20% to 100% opacity one by one as the reader scrolls.

FAQ
${spec.faq.slice(0, 4).map((f) => `- "${f.q}" — ${f.a}`).join("\n")}
- An accordion: opening an item animates its height with a layout animation and turns the plus into a cross.

CONTACT AND FOOTER
- "${plain(spec.cta.title)}" at clamp(56px, 10vw, 160px), with a "${spec.cta.button}" button and a short form (name, email, message) with inline validation and a success state.
- Footer: ${[spec.contact.email, spec.contact.phone, spec.contact.address, spec.contact.hours].filter(Boolean).join(" · ")}. The brand name set enormous across the full width, cropped by the bottom of the page.

MOTION RULES
- One easing everywhere: cubic-bezier(0.22, 1, 0.36, 1). Reveals: opacity 0 to 1 and y 24px to 0 over 0.8s, once at 20% visibility, staggered 0.06s within a group.
- Images reveal with a clip-path wipe in the reading direction; nothing bounces.
- Animate only transform and opacity. Pause videos, marquees and loops off-screen.
- prefers-reduced-motion: fades only, with no parallax, pinning, marquees or counting.

RESPONSIVE
- Under 768px the headline drops to 48px, the navbar becomes the logo and a menu button that opens a full-screen sheet with links staggered in, pinned sections become stacked blocks, the process track becomes a swipe carousel with scroll-snap, and the marquee runs at half speed.

DELIVERABLE
- A production-ready page with semantic landmarks, alt text on every image, visible focus states, and Lighthouse 95+ for performance and accessibility. Copy and data in one content.ts file, so everything is easy to edit.`;
}
