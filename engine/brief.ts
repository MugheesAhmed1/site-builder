import { categoryById, classify, extractHints } from "@/lib/categories";
import { DIRECTIONS, directionFor } from "./directions";
import type { DirectionId, Item, SiteSpec, Stat } from "./types";

// The rules copywriter: one line in, a whole site spec out, with no AI and no network.
// It never invents facts about the business: no ratings, no reviews, no client counts.

/** What a photo or video search should look for, per kind of business. */
export const LOOK: Record<string, { photo: string; video: string; mood: string }> = {
  food: { photo: "restaurant table warm light food", video: "chef cooking flames kitchen", mood: "warm, close, golden" },
  beauty: { photo: "luxury salon interior soft light", video: "hair salon styling slow motion", mood: "soft, calm, glowing" },
  fitness: { photo: "athlete training gym dramatic light", video: "athlete training slow motion", mood: "bold, sweaty, high contrast" },
  health: { photo: "calm clinic interior natural light", video: "doctor patient consultation", mood: "calm, clean, reassuring" },
  agency: { photo: "creative studio team working", video: "abstract light motion", mood: "sharp, confident, modern" },
  consulting: { photo: "modern office city view", video: "city skyline time lapse", mood: "assured, quiet, premium" },
  photo: { photo: "photographer camera golden hour", video: "camera lens film", mood: "cinematic, honest, textured" },
  property: { photo: "modern house exterior dusk", video: "luxury home interior walkthrough", mood: "spacious, bright, aspirational" },
  product: { photo: "product on pedestal studio light", video: "abstract liquid motion", mood: "precise, glossy, futuristic" },
  shop: { photo: "boutique store interior", video: "fashion fabric slow motion", mood: "styled, tactile, fresh" },
  nonprofit: { photo: "volunteers community together", video: "community people together", mood: "human, hopeful, warm" },
  events: { photo: "wedding reception lights", video: "event lights crowd", mood: "festive, glowing, joyful" },
  dentist: { photo: "modern dental clinic interior", video: "dentist clinic", mood: "bright, calm, gentle" },
  hospital: { photo: "modern hospital corridor", video: "doctors hospital", mood: "clean, trusted, steady" },
  creator: { photo: "creator studio camera setup", video: "content creator filming", mood: "playful, bright, personal" },
  law: { photo: "law library books desk", video: "city office building", mood: "serious, quiet, trustworthy" },
  school: { photo: "students classroom light", video: "students learning", mood: "bright, curious, open" },
  hotel: { photo: "boutique hotel room view", video: "hotel pool resort", mood: "restful, airy, luxurious" },
  trades: { photo: "craftsman workshop tools", video: "carpenter working wood", mood: "honest, skilled, solid" },
  auto: { photo: "car detail studio light", video: "car driving night city", mood: "fast, glossy, dark" },
  portfolio: { photo: "designer desk workspace", video: "abstract ink motion", mood: "personal, crafted, confident" },
  pets: { photo: "dog grooming pet care", video: "dog playing", mood: "warm, playful, kind" },
  general: { photo: "modern workspace light", video: "abstract light motion", mood: "clean, modern, confident" },
};

/** The noun for the business in a sentence ("a dental clinic", "an app"). */
const WHAT: Record<string, string> = {
  food: "kitchen", beauty: "salon", fitness: "gym", health: "clinic", agency: "studio", consulting: "practice", photo: "studio",
  property: "agency", product: "product", shop: "shop", nonprofit: "charity", events: "events team", dentist: "dental clinic",
  hospital: "hospital", creator: "channel", law: "law firm", school: "school", hotel: "hotel", trades: "workshop", auto: "garage", pets: "pet care service",
};

/** Better defaults where the category's own list is only placeholders. */
const SERVICES: Record<string, string[]> = {
  product: ["Set up in minutes", "Works with your tools", "Private by design", "Help from real people"],
  general: ["Clear advice", "Careful work", "Fair prices", "Support afterwards"],
  portfolio: ["Strategy", "Design", "Motion", "Build"],
};

/** Headlines where the category's own lines read badly on their own. */
const HEADLINES: Record<string, string[]> = {
  product: ["Less busywork. *More done.*", "The boring part, *handled*", "Work that *runs itself*"],
  general: ["Good work, *done properly*", "Clear answers, *fair prices*", "Made with *real care*"],
  portfolio: ["Design with a *point of view*", "Careful work, *made to last*", "Ideas, made *visible*"],
};

const an = (w: string) => (/^[aeiou]/i.test(w) ? "an " : "a ") + w;

const ITEM_LINES = [
  "Done properly, with time set aside so nothing is rushed.",
  "Clear prices up front and no surprises on the day.",
  "Booked in minutes, with a reminder before you come.",
  "Looked after by people who know this work well.",
  "Explained in plain words before anything starts.",
  "Planned around your week, not ours.",
];

const NAME_WORDS: Record<string, string[]> = {
  food: ["Ember", "Saffron", "Hearth"],
  beauty: ["Lumen", "Velvet", "Bloom"],
  fitness: ["Forge", "Stride", "Pulse"],
  dentist: ["Brightside", "Pearl", "Calm"],
  health: ["Willow", "Haven", "Clearwater"],
  hospital: ["Meridian", "Crescent", "Haven"],
  hotel: ["Driftwood", "Lantern", "Stillwater"],
  law: ["Ashford", "Kingsley", "Marlow"],
  school: ["Northstar", "Acorn", "Bright"],
  agency: ["Northbound", "Signal", "Fieldwork"],
  product: ["Lumo", "Orbit", "Vela"],
  auto: ["Apex", "Nightline", "Torque"],
};

const SUFFIX: Record<string, string> = {
  food: "Kitchen", beauty: "Studio", fitness: "Club", dentist: "Dental", health: "Clinic", hospital: "Medical", hotel: "House",
  law: "Law", school: "Academy", agency: "Studio", product: "", auto: "Motors", property: "Homes", trades: "Works", events: "Events",
  shop: "Store", consulting: "Partners", photo: "Pictures", creator: "", nonprofit: "Foundation",
};

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

const pick = <T,>(list: T[], seed: number, offset = 0): T => list[(seed + offset) % list.length];

function sentenceStart(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

function sentence(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1).toLowerCase();
}

/** Marks the strongest word or two of a headline for the accent face. */
export function accentWords(title: string): string {
  if (title.includes("*")) return title;
  const words = title.split(" ");
  if (words.length < 3) return `*${title}*`;
  // The last two words land the line: "Smile with *confidence in Lahore*" reads well in most heads.
  const n = words.length > 5 ? 2 : 1;
  return words.slice(0, -n).join(" ") + " *" + words.slice(-n).join(" ") + "*";
}

function fill(t: string, v: { name: string; city: string; what: string }): string {
  return t.replace(/\{name\}/g, v.name).replace(/\{city\}/g, v.city || "your city").replace(/\{what\}/g, v.what).replace(/\{audience\}/g, "people");
}

/** What the business is, in the owner's own words where they gave them: the noun that says what it
 * is ("bar", "clinic", "store") and the word before it when that word says more ("coffee bar",
 * "dental clinic", "online store"), so a rooftop coffee bar is never called "a kitchen". */
const OWN_NOUN = /\b(bar|cafe|café|coffee shop|shop|store|boutique|studio|clinic|practice|bakery|brand|label|salon|spa|gym|restaurant|kitchen|bistro|diner|joint|truck|stand|stall|market|hotel|resort|retreat|lodge|hostel|agency|firm|school|academy|nursery|garage|dealership|brewery|distillery|winery|roastery|parlour|parlor|farm|club|app|platform|startup|company|service|charity|florist|pizzeria|taproom|lounge|house)\b/i;
const NOT_BEFORE = /^(a|an|the|my|our|your|for|of|in|at|on|and|with|new|small|little|local|best|good|great|nice|cool|modern|simple|one|this|that|is|to|from|by|website|site|page|care|online-only)$/i;
export function ownNoun(line: string): string | undefined {
  const m = OWN_NOUN.exec(line);
  if (!m) return undefined;
  const before = line.slice(0, m.index).trim().split(/\s+/).pop() ?? "";
  const word = before.replace(/[^\p{L}-]/gu, "");
  const noun = m[0].toLowerCase();
  // A lower-case word or a short acronym ("AI app"); a capitalised word is likely a name, and a
  // plural ("shoes brand", "kids nursery") reads badly in front of the noun.
  const fits = word && !NOT_BEFORE.test(word) && (/^\p{Ll}/u.test(word) || /^[A-Z]{2,4}$/.test(word)) && !/[^s]s$/i.test(word);
  return fits ? `${/^[A-Z]{2,4}$/.test(word) ? word : word.toLowerCase()} ${noun}` : noun;
}

/** The closing line of the film's last scene, per kind of business: what happens when you get in touch. */
const CLOSE: Record<string, string> = {
  food: "Come hungry. We will keep a seat for you.",
  beauty: "Pick a time that suits you and leave the rest to us.",
  fitness: "The first session is the hardest. We make it easy.",
  health: "Book a visit. We listen first.",
  agency: "Tell us what you are making. We reply within a day.",
  consulting: "A short call is the best place to start.",
  photo: "Send the date and the idea. We reply within a day.",
  property: "Tell us what you are looking for. We will find it with you.",
  product: "Try it on your own work today.",
  shop: "Order today. We pack every one with care.",
  nonprofit: "Give an hour or give a little. Both help.",
  events: "Tell us the date. We will handle the rest.",
  dentist: "Book a check-up. We make it easy.",
  hospital: "Book an appointment. We will see you soon.",
  creator: "Say hello. I read every message.",
  law: "Tell us what happened. We will explain your options.",
  school: "Visit us and see the classes for yourself.",
  hotel: "Pick your dates. We will have the room ready.",
  trades: "Tell us about the job. We send a clear quote.",
  auto: "Book a slot. We will have you back on the road.",
  pets: "Book a visit. They will be in gentle hands.",
};

/** What the services count as, per kind of business, for the numbers in the film. */
const COUNTS: Record<string, string> = {
  food: "Ways to eat with us", beauty: "Treatments", fitness: "Ways to train", health: "Kinds of care", agency: "Things we make",
  consulting: "Ways to work together", photo: "Kinds of shoot", property: "Ways we help you move", product: "Jobs it does for you",
  shop: "Ways to shop", nonprofit: "Ways to help", events: "Kinds of event", dentist: "Treatments", hospital: "Kinds of care",
  creator: "Ways to work together", law: "Areas of law", school: "Ways to learn", hotel: "Ways to stay", trades: "Trades, one team",
  auto: "Services", pets: "Ways we care",
};

export interface BriefHints {
  /** The kinds of business the idea's subject belongs to, best first (lib/prompt-films.ts FILM_HOME). */
  kinds?: string[];
  /** Names that suit the subject, for when the idea names no business. */
  names?: string[];
}

export function briefFromLine(query: string, seed = 0, direction?: DirectionId, hints0: BriefHints = {}): SiteSpec {
  const line = query.trim().replace(/\s+/g, " ");
  const guess = classify(line);
  // "boutique hotel" is a hotel, whatever the longer keyword says.
  const fixed = guess.kind === "website" && /\b(hotel|resort|guest ?house|inn)\b/i.test(line) ? { ...guess, category: "hotel" } : guess;
  // The subject the idea names wins over a stray word: a "yoga studio" is a gym, not a design studio.
  const kinds = hints0.kinds ?? [];
  const { kind, category } = fixed.kind === "website" && kinds.length && !kinds.includes(fixed.category) ? { ...fixed, category: kinds[0] } : fixed;
  const cat = categoryById(category);
  const hints = extractHints(line);
  const h = hash(line.toLowerCase()) + seed;
  const city = hints.city;
  // The owner's own word for the business when they used one ("bakery", "dentist"), else ours.
  const lower = " " + line.toLowerCase() + " ";
  const said = kind === "portfolio" ? undefined : [...cat.keywords].sort((a, b) => b.length - a.length).find((k) => lower.includes(" " + k + " ") || lower.includes(" " + k + ","));
  const NOUNS = /^(bakery|cafe|café|restaurant|bistro|pizzeria|dentist|salon|spa|barber|gym|studio|clinic|hotel|school|academy|agency|garage|bookshop|boutique|florist|law firm|charity|startup|app)$/;
  const what = (kind === "portfolio" ? undefined : ownNoun(line)) ?? (said && NOUNS.test(said) ? said : WHAT[category] ?? (kind === "portfolio" ? "studio" : "business"));
  const name =
    hints.name ||
    (kind === "portfolio"
      ? "Your Name"
      : hints0.names?.length
        ? pick(hints0.names, h)
        : `${pick(NAME_WORDS[category] ?? ["Northfield", "Brightwater", "Harbor"], h)}${SUFFIX[category] ? " " + SUFFIX[category] : ""}`);
  const v = { name, city, what };
  const dir = direction ?? directionFor(category, kind, seed);
  // Lines that need a city only when there is one; lines that open with the name only when nothing better fits.
  const own = HEADLINES[kind === "portfolio" ? "portfolio" : category];
  const fits = own ?? cat.headlines.filter((x) => (city || !x.includes("{city}")) && !x.includes("{name}"));
  const headline = sentenceStart(fill(pick(fits.length ? fits : cat.headlines, h), v));
  const services = (SERVICES[kind === "portfolio" ? "portfolio" : category] ?? cat.services).slice(0, 4);
  const items: Item[] = services.map((s, i) => ({ title: s, body: pick(ITEM_LINES, h, i) }));
  const steps: Item[] = cat.process.map((p) => ({ title: p.title, body: p.description }));
  // Numbers that only count what the page itself says: its services, its steps, and the days in
  // its opening hours (or the day it takes to answer, for a business with no door).
  const stats: Stat[] = [
    { value: String(services.length), label: kind === "portfolio" ? "Things I do well" : (COUNTS[category] ?? "Ways we can help") },
    { value: String(steps.length), label: "Steps from hello to done" },
    cat.physical && kind !== "portfolio" ? { value: "6", label: "Days a week, open" } : { value: "1", label: "Day to hear back" },
  ];
  const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, "") || "studio";
  const portfolio = kind === "portfolio";

  return {
    v: 2,
    query: line,
    kind,
    business: category,
    city,
    direction: dir,
    layout: "film",
    seed,
    brand: { name, tagline: cat.kicker },
    nav: { links: portfolio ? ["Work", "About", "Process", "Contact"] : ["About", "Services", "Process", "Contact"], cta: cat.primaryCta },
    hero: {
      eyebrow: city ? `${cat.kicker} · ${city}` : cat.kicker,
      title: accentWords(headline),
      sub: portfolio
        ? "I make careful, useful work for people who care about the details. Here is what I do and how to reach me."
        : `${name} is ${an(what)} ${city ? "in " + city + " " : ""}for people who care how it is done. ${sentence(services[0] ?? "Good work")}, ${(services[1] ?? "honest advice").toLowerCase()} and more.`,
      cta: cat.primaryCta,
      cta2: "How it works",
      stats,
    },
    marquee: [...services, cat.kicker, city ? `Proudly in ${city}` : "Made with care"],
    intro: {
      kicker: portfolio ? "About" : "Who we are",
      title: portfolio ? "Work that is *considered*, not rushed." : `${sentenceStart(an(what))} that takes the *time to do it right*.`,
      body: portfolio
        ? "Every project starts with listening. I work closely with a small number of people at a time so each piece gets the attention it deserves."
        : `We started ${name} because people deserve ${an(what)} they can trust. You get a clear answer, a fair price and a team that remembers your name.`,
    },
    features: { kicker: portfolio ? "What I do" : "Services", title: portfolio ? "Where I can *help*." : "Everything you need, *under one roof*.", items },
    process: { kicker: "How it works", title: "From first hello to *done*.", steps },
    stats,
    quote: { text: `${cat.kicker}. That is the promise behind everything we do, and the reason people come back.`, name, role: "Our promise" },
    faq: cat.faq.map((f) => ({ q: f.question, a: f.answer })),
    cta: { title: portfolio ? "Let's make *something good*." : `Ready when *you are*.`, sub: portfolio ? "Tell me about your project and I will reply within a day." : (CLOSE[category] ?? "Get in touch. We reply within a day."), button: cat.primaryCta },
    contact: {
      email: `hello@${slug}.com`,
      phone: cat.physical ? "+00 000 000 0000" : "",
      address: cat.physical ? (city ? `Main Street, ${city}` : "Main Street") : "",
      hours: cat.physical ? "Mon to Sat, 9am to 7pm" : "",
    },
    media: { hero: { kind: "shader", preset: DIRECTIONS[dir].backdrop }, gallery: [] },
    look: LOOK[portfolio ? "portfolio" : category] ?? LOOK.general,
  };
}

/** Keeps the person's words and media but moves the site to another direction. */
export function withDirection(spec: SiteSpec, direction: DirectionId): SiteSpec {
  const hero = spec.media.hero.kind === "shader" ? { kind: "shader" as const, preset: DIRECTIONS[direction].backdrop } : spec.media.hero;
  // A look picked by the person replaces a build prompt's own theme.
  return { ...spec, direction, theme: undefined, media: { ...spec.media, hero } };
}
