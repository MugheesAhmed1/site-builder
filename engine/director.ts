import { CATEGORIES } from "@/lib/categories";
import { DIRECTION_IDS, DIRECTIONS } from "./directions";
import { layoutFor } from "./layouts";
import { namesLiving } from "./living";
import { namesReal } from "./cast";
import type { DirectionId, Item, SiteSpec, Stat } from "./types";

// The AI director's brief and the guard on its answer. The model writes words and makes choices;
// it never writes markup. Whatever it leaves out or gets wrong, the rules spec keeps.

export const DIRECTOR_SYSTEM = `You are the creative director and senior copywriter of a studio that makes award-winning, cinematic one-page websites (the standard of motionsites.ai and Awwwards). From one line written by a business owner you write the whole site and choose its art direction.

Rules for the words:
- Write like the best brand copywriters: short, concrete, confident, warm. No clichés ("unlock", "elevate", "seamless", "cutting-edge", "world-class", "solutions"), no emoji, no em dashes or en dashes.
- The hero title is 3 to 8 words. Put *stars* around the one to three words that land the line; they are set in an italic serif accent.
- Section titles also mark one accent phrase with *stars*.
- Never invent facts the owner did not give: no ratings, review counts, client numbers, years in business, awards or prices. Stats may only count things that are true by construction (number of services listed, steps in the process) or facts in the owner's line.
- The quote is the brand's own promise in its own voice, signed by the brand, never a made-up customer review.
- Use the business name the owner gave; if none, invent a short, ownable, real-sounding name that fits the place and trade.
- Plain English a 12-year-old can read, in the owner's language if the line is not in English.

Art direction, choose one:
${DIRECTION_IDS.map((id) => `- "${id}": ${DIRECTIONS[id].note}`).join("\n")}

Return only JSON in exactly this shape:
{"kind":"website|portfolio","business":"<one id>","direction":"<one direction id>","accent":"#rrggbb or empty","name":"","city":"","tagline":"<4 to 7 words>","navCta":"<2 to 3 words>",
"hero":{"eyebrow":"<2 to 5 words>","title":"","sub":"<1 to 2 sentences, under 32 words>","cta":"<2 to 4 words>","cta2":"<2 to 3 words>"},
"marquee":["<5 to 7 short phrases: services, places, promises>"],
"intro":{"kicker":"<1 to 3 words>","title":"<a statement of 8 to 16 words with one *accent*>","body":"<2 to 3 sentences>"},
"features":{"kicker":"","title":"","items":[{"title":"<2 to 4 words>","body":"<one sentence>"}]},
"process":{"kicker":"","title":"","steps":[{"title":"<1 to 3 words>","body":"<one sentence>"}]},
"stats":[{"value":"<digits only>","label":"<3 to 6 words>"}],
"quote":{"text":"<the promise, 12 to 22 words>","role":"<e.g. Our promise>"},
"faq":[{"q":"","a":""}],
"cta":{"title":"<3 to 6 words with one *accent*>","sub":"<one sentence>","button":"<2 to 4 words>"},
"look":{"photo":"<what a photographer should shoot for this business, 6 to 14 words, concrete: place, subject, materials>","mood":"<3 to 5 adjectives about light and feeling>"}}
features.items: exactly 4. process.steps: 3 or 4. stats: exactly 3. faq: 3 or 4.`;

export function directorUser(line: string, base: SiteSpec): string {
  return `Owner's line: ${JSON.stringify(line)}

What simple rules guessed (improve on it, do not copy it): ${JSON.stringify({ kind: base.kind, business: base.business, city: base.city, name: base.brand.name, direction: base.direction })}

Business ids: ${JSON.stringify(CATEGORIES.map((c) => c.id))}`;
}

const str = (v: unknown, max: number, fallback: string): string => {
  if (typeof v !== "string") return fallback;
  const t = v.replace(/[–—]/g, ",").replace(/<[^>]*>/g, "").replace(/\s+/g, " ").trim();
  return t ? t.slice(0, max) : fallback;
};
const arr = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const obj = (v: unknown): Record<string, unknown> => (v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {});

function items(v: unknown, fallback: Item[], min: number, max: number, titleKey = "title", bodyKey = "body"): Item[] {
  const list = arr(v)
    .map((x) => obj(x))
    .map((x) => ({ title: str(x[titleKey], 60, ""), body: str(x[bodyKey], 220, "") }))
    .filter((x) => x.title && x.body)
    .slice(0, max);
  return list.length >= min ? list : fallback;
}

const hashLine = (s: string) => {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
  return h;
};

/** Lays the model's answer over the rules spec, field by field. */
export function mergeDirector(base: SiteSpec, raw: unknown): SiteSpec {
  const r = obj(raw);
  const hero = obj(r.hero), intro = obj(r.intro), features = obj(r.features), process = obj(r.process), quote = obj(r.quote), cta = obj(r.cta), look = obj(r.look);
  const business = CATEGORIES.some((c) => c.id === r.business) ? (r.business as string) : base.business;
  const direction = (DIRECTION_IDS as string[]).includes(r.direction as string) ? (r.direction as DirectionId) : base.direction;
  const name = str(r.name, 40, base.brand.name);
  const stats: Stat[] = arr(r.stats)
    .map((x) => obj(x))
    .map((x) => ({ value: str(x.value, 8, ""), label: str(x.label, 48, "") }))
    .filter((x) => /^\d+(\.\d+)?$/.test(x.value) && x.label)
    .slice(0, 3);
  const faq = arr(r.faq)
    .map((x) => obj(x))
    .map((x) => ({ q: str(x.q, 140, ""), a: str(x.a, 360, "") }))
    .filter((x) => x.q && x.a)
    .slice(0, 4);
  const marquee = arr(r.marquee).map((x) => str(x, 40, "")).filter(Boolean).slice(0, 8);
  const accent = typeof r.accent === "string" && /^#[0-9a-f]{6}$/i.test(r.accent) ? r.accent : undefined;
  const finalStats = stats.length === 3 ? stats : base.stats;

  return {
    ...base,
    kind: r.kind === "portfolio" ? "portfolio" : r.kind === "website" ? "website" : base.kind,
    business,
    city: str(r.city, 40, base.city),
    direction,
    // A different business than the rules guessed takes a layout that suits it.
    // A line that names an animal keeps the opening built around it (Living photo or Stage).
    layout: business === base.business || namesLiving(base.query) || namesReal(base.query) ? base.layout : layoutFor(business, r.kind === "portfolio" ? "portfolio" : base.kind, hashLine(base.query) + base.seed),
    accent: accent ?? base.accent,
    brand: { name, tagline: str(r.tagline, 60, base.brand.tagline) },
    nav: { ...base.nav, cta: str(r.navCta, 24, base.nav.cta) },
    hero: {
      eyebrow: str(hero.eyebrow, 48, base.hero.eyebrow),
      title: str(hero.title, 90, base.hero.title),
      sub: str(hero.sub, 240, base.hero.sub),
      cta: str(hero.cta, 28, base.hero.cta),
      cta2: str(hero.cta2, 24, base.hero.cta2 ?? "How it works"),
      stats: finalStats,
    },
    marquee: marquee.length >= 4 ? marquee : base.marquee,
    intro: { kicker: str(intro.kicker, 30, base.intro.kicker), title: str(intro.title, 160, base.intro.title), body: str(intro.body, 420, base.intro.body) },
    features: { kicker: str(features.kicker, 30, base.features.kicker), title: str(features.title, 90, base.features.title), items: items(features.items, base.features.items, 3, 4) },
    process: { kicker: str(process.kicker, 30, base.process.kicker), title: str(process.title, 90, base.process.title), steps: items(process.steps, base.process.steps, 3, 4) },
    stats: finalStats,
    quote: { text: str(quote.text, 200, base.quote.text), name, role: str(quote.role, 40, base.quote.role) },
    faq: faq.length >= 2 ? faq : base.faq,
    cta: { title: str(cta.title, 80, base.cta.title), sub: str(cta.sub, 160, base.cta.sub), button: str(cta.button, 28, base.cta.button) },
    contact: base.contact.email.startsWith("hello@") ? { ...base.contact, email: `hello@${name.toLowerCase().replace(/[^a-z0-9]+/g, "") || "studio"}.com` } : base.contact,
    look: { ...base.look, photo: str(look.photo, 140, base.look.photo), mood: str(look.mood, 80, base.look.mood) },
  };
}
