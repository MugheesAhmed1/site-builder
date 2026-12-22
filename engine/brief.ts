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

/** One plain line per service, so each card says what you actually get. Lower case keys. */
const ITEM_BODY: Record<string, string> = {
  "dine in": "A table, a slow meal and someone who remembers how you like it.",
  takeaway: "Packed hot, ready when we say, and still good when you get home.",
  "catering for events": "The same food for twenty or two hundred, served on time.",
  "custom orders": "Tell us what you have in mind and we will make it for you.",
  "haircut and styling": "A cut that suits your face and still works on day five.",
  colour: "From a gloss to a full change, matched to your skin and your routine.",
  treatments: "Time out in a quiet room, with products chosen for you.",
  "bridal and events": "A trial first, then calm hands on the day itself.",
  "personal training": "One coach, one plan, built around how you move today.",
  "group classes": "Small groups, good music and a coach who knows your name.",
  "nutrition plans": "Simple meals you will actually cook, matched to your goal.",
  "online coaching": "Your plan on your phone, with a real coach checking in.",
  consultations: "Time to talk it through before anything is decided.",
  "check-ups": "A calm look at how you are doing, with nothing rushed.",
  "treatment plans": "Each step written down, with what it costs and why.",
  "follow-up care": "We check in afterwards, so you are never left guessing.",
  "brand identity": "A name, a look and a voice that sound like you on a good day.",
  websites: "Fast, clear sites that are easy for you to keep up to date.",
  "marketing campaigns": "One clear idea, carried properly across every place it runs.",
  content: "Photos, video and words made to be used, not just admired.",
  "one-off consultation": "One honest session to see where you stand and what to do next.",
  "ongoing support": "A steady hand each month, there when the questions come.",
  workshops: "Half a day with your team, and a plan you leave with.",
  "reviews and audits": "A clear look at what works, what does not and what to fix first.",
  weddings: "The whole day, told quietly, from the first look to the last dance.",
  portraits: "Relaxed sessions that look like you, not like a pose.",
  events: "The moments that matter, caught without getting in the way.",
  "brand shoots": "Pictures of your work and your people, ready for every page.",
  buying: "Honest advice on every home you see, even the ones to walk away from.",
  selling: "A fair price, good photos and buyers who are ready to move.",
  rentals: "Good homes, checked tenants and paperwork that is done right.",
  "property management": "Rent collected, repairs handled and owners kept in the loop.",
  "new arrivals": "Fresh in this week, in small runs that do not hang around.",
  "best sellers": "The pieces people come back for, again and again.",
  "gift cards": "Any amount, sent the same day, spent on whatever they like.",
  programs: "Practical help on the ground, where it makes a real difference.",
  volunteering: "Give an hour or a weekend. We will put it to good use.",
  donations: "Every gift is tracked, and we tell you where it went.",
  partnerships: "Work with us as a company, a school or a local group.",
  "full planning": "Every detail from the first idea to the last guest home.",
  "day coordination": "You plan it. We run it on the day so you can enjoy it.",
  decor: "Flowers, light and tables that make the room feel like yours.",
  "venue booking": "The right place for the date, the size and the budget.",
  "check-ups and cleaning": "A gentle clean and a clear look at what needs care.",
  "fillings and root canals": "Fixed properly and calmly, with the cost agreed first.",
  "teeth whitening": "A brighter smile, done safely and at a pace that suits you.",
  "braces and aligners": "Straighter teeth with a plan that shows every month ahead.",
  "emergency care": "A calm, skilled team, ready when it matters most.",
  "specialist clinics": "The right specialist, seen quickly and close to home.",
  "lab and imaging": "Tests and scans on site, with results explained clearly.",
  "surgery and recovery": "Skilled surgeons and a recovery plan built around you.",
  "brand partnerships": "Work with brands I already use and would recommend anyway.",
  "sponsored videos": "Honest videos that fit the channel and respect the audience.",
  "courses and guides": "What I have learned, laid out step by step.",
  "speaking and events": "Talks and workshops for teams, schools and festivals.",
  "business and contracts": "Contracts read, written and fixed before they cause trouble.",
  property: "Buying, selling and leasing, checked line by line.",
  "family matters": "Calm, private advice for the hardest conversations.",
  disputes: "A clear view of your odds, then a firm hand to settle it.",
  "early years": "Play, stories and kind routines for the youngest learners.",
  "primary and secondary": "Strong basics, curious minds and teachers who know every child.",
  "after-school clubs": "Sport, art and code after the bell, until pick-up time.",
  "exam preparation": "Past papers, clear feedback and a calm plan to the day.",
  "rooms and suites": "Quiet rooms, good beds and views worth waking up for.",
  "breakfast and dining": "Slow breakfasts and dinners made from what is local.",
  "airport pickup": "Met at arrivals and driven straight to your room.",
  "tours and trips": "Days out planned by people who live here.",
  repairs: "Small jobs done properly, by people who turn up on time.",
  renovations: "Kitchens, bathrooms and whole floors, quoted clearly up front.",
  "new builds": "From drawings to keys, one team and one clear schedule.",
  "maintenance plans": "Regular checks so small problems never become big ones.",
  "servicing and repairs": "Fixed right the first time, with every part explained.",
  diagnostics: "We find the fault before we change a thing.",
  "tyres and brakes": "Fitted while you wait, at a price we tell you first.",
  detailing: "Inside and out, cleaned by hand until it looks new.",
  "check-ups and vaccines": "Gentle visits that keep them healthy year round.",
  grooming: "A wash, a trim and a lot of patience for nervous pets.",
  boarding: "A safe, warm stay with walks, play and photos for you.",
  "pet food and supplies": "Food and kit we use ourselves, in stock and ready.",
  "set up in minutes": "Sign up, connect an account and see it working the same day.",
  "works with your tools": "Plugs into the apps your team already uses.",
  "private by design": "Your data stays yours. We never sell it or train on it.",
  "help from real people": "Ask a question and a person answers, not a script.",
  "clear advice": "Straight answers about what you need, and what you do not.",
  "careful work": "Done once, done properly, and checked before we call it finished.",
  "fair prices": "One clear price, agreed before we start.",
  "support afterwards": "We are still here when you have a question later.",
  serums: "Light, quick to sink in and made with a short list of ingredients.",
  cleansers: "Gentle on the skin, firm on the day's dirt.",
  moisturisers: "Soft, lasting moisture without the shine.",
  "gift sets": "Ready-wrapped sets for someone who deserves a slow evening.",
  facials: "An hour of quiet, careful hands and skin that feels new.",
  "skin consultations": "A close look at your skin and an honest plan for it.",
  "peels and treatments": "Targeted care, explained first and done gently.",
  "aftercare plans": "What to use at home so the results last.",
  "weekly bouquets": "Fresh stems each week, arranged by hand.",
  "wedding flowers": "From the bouquet to the last table, planned with you.",
  "event styling": "Flowers that make a room feel like the occasion.",
  delivery: "Wrapped with care and brought to the door.",
  "new cars": "The latest models, ready to see and drive.",
  "approved used": "Checked, prepared and backed by a written warranty.",
  "test drives": "Book a drive at a time that suits you.",
  "finance and part exchange": "Clear monthly figures and a fair price for your car.",
  "raw honey": "Straight from the hive, never heated or blended.",
  honeycomb: "Cut from the frame, just as the bees left it.",
  "gift boxes": "Wrapped and ready to give, with a note in your words.",
  wholesale: "For cafes, shops and kitchens that want the real thing.",
  "loose leaf tea": "Whole leaves from small gardens, packed fresh.",
  "tea sets": "Pots, cups and strainers chosen to last.",
  subscriptions: "A fresh delivery on your schedule, easy to pause.",
  "cold-pressed juices": "Pressed each morning from whole fruit and vegetables.",
  smoothies: "Blended to order, thick and cold.",
  cleanses: "A few calm days of juices, planned for you.",
  bowls: "Fruit, grains and seeds, made fresh while you wait.",
  candles: "Hand-poured in small batches with a clean, slow burn.",
  diffusers: "Quiet scent for the whole room, all day long.",
  "custom scents": "A fragrance made for your home, your shop or your day.",
  "new releases": "The latest records, out now on every platform.",
  "live shows": "Dates, venues and tickets in one place.",
  merch: "Shirts, prints and records, made in small runs.",
  "studio sessions": "Book the room, the gear and someone who knows both.",
  "signature spirits": "Distilled in small batches with nothing to hide.",
  "tasting sessions": "Taste the range with the people who make it.",
  "private events": "Your own room, a menu and a team that looks after it.",
  "single-origin beans": "Traceable coffee from named farms, roasted every week.",
  "brewing kit": "Grinders, kettles and filters we use ourselves.",
  strategy: "Finding the one idea that makes everything else easier.",
  design: "Clear, considered visuals with a point of view.",
  motion: "Movement that explains the idea, not just decorates it.",
  build: "Fast, accessible sites, made to last and easy to update.",
};

const itemBody = (title: string, h: number, i: number) => ITEM_BODY[title.toLowerCase()] ?? pick(ITEM_LINES, h, i);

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
  // The closing stop stays outside the accent: "you can *understand*."
  const stop = /[.!?]+$/.exec(title)?.[0] ?? "";
  const body = title.slice(0, title.length - stop.length);
  const words = body.split(" ");
  if (words.length < 3) return `*${body}*${stop}`;
  // The last two words land the line: "Smile with *confidence in Lahore*" reads well in most heads.
  const n = words.length > 5 ? 2 : 1;
  return words.slice(0, -n).join(" ") + " *" + words.slice(-n).join(" ") + "*" + stop;
}

function fill(t: string, v: { name: string; city: string; what: string }): string {
  return t.replace(/\{name\}/g, v.name).replace(/\{city\}/g, v.city || "your city").replace(/\{what\}/g, v.what).replace(/\{audience\}/g, "people");
}

/** What the business is, in the owner's own words where they gave them: the noun that says what it
 * is ("bar", "clinic", "store") and the word before it when that word says more ("coffee bar",
 * "dental clinic", "online store"), so a rooftop coffee bar is never called "a kitchen". */
const OWN_NOUN = /\b(bar|cafe|café|coffee shop|tea room|tearoom|shop|store|boutique|studio|clinic|practice|bakery|brand|label|salon|spa|gym|restaurant|kitchen|bistro|diner|joint|truck|stand|stall|market|hotel|resort|retreat|lodge|hostel|agency|firm|school|academy|nursery|garage|dealership|brewery|distillery|winery|roastery|parlour|parlor|farm|club|app|platform|startup|company|service|charity|florist|pizzeria|taproom|lounge|house)\b/i;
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

/** The promise in the quote section, per kind of business: one plain line a customer would repeat. */
const PROMISE: Record<string, string> = {
  food: "Everything is made fresh, the same day, by people who care how it tastes.",
  beauty: "You leave feeling like yourself, only a little more rested.",
  fitness: "Nobody gets left behind. Every plan starts where you are.",
  health: "We listen first, explain everything and never rush you.",
  agency: "Fewer, better ideas, made properly and delivered when we said.",
  consulting: "Straight answers, a clear plan and no surprises on the invoice.",
  photo: "Pictures that look like the day felt, not like a photo shoot.",
  property: "Honest advice on every home, even when the answer is keep looking.",
  product: "Software should save you time, not ask for it.",
  shop: "Made well, packed with care and worth keeping.",
  nonprofit: "Every hour and every gift goes where it does the most good.",
  events: "You enjoy the day. We worry about the details.",
  dentist: "Gentle care, clear prices and a smile you are happy to show.",
  hospital: "Care that treats the person, not just the problem.",
  creator: "Work I am proud of, made for people I like working with.",
  law: "Plain words, honest odds and someone who picks up the phone.",
  school: "Every child is known by name, and every lesson starts there.",
  hotel: "Slow mornings, quiet rooms and nowhere you need to be.",
  trades: "We turn up when we say, quote what it costs and leave it tidy.",
  auto: "We explain what it needs, fix only that and stand by the work.",
  pets: "We treat every pet the way we treat our own.",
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
  /** Services that suit the subject better than the kind of business's own list. */
  services?: string[];
}

export function briefFromLine(query: string, seed = 0, direction?: DirectionId, hints0: BriefHints = {}): SiteSpec {
  // Tags are never part of an idea; a line in capitals reads as ordinary words.
  const raw = query.replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, " ").replace(/<[^>]*>/g, " ").trim().replace(/\s+/g, " ");
  const line = /[a-z]/.test(raw) ? raw : raw.toLowerCase().replace(/(^|[.!?]\s+)([a-z])/g, (_, a: string, b: string) => a + b.toUpperCase());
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
  // Every headline ends like a sentence, the accent stars kept outside the stop ("*right*.").
  const headline = sentenceStart(fill(pick(fits.length ? fits : cat.headlines, h), v)).replace(/([^.!?*])(\**)$/, "$1$2.");
  const services = ((kind === "portfolio" ? undefined : hints0.services) ?? SERVICES[kind === "portfolio" ? "portfolio" : category] ?? cat.services).slice(0, 4);
  const items: Item[] = services.map((s, i) => ({ title: s, body: itemBody(s, h, i) }));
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
    quote: { text: portfolio ? "I would rather do a few things properly than many things quickly." : (PROMISE[category] ?? "Good work, done honestly, by people who remember your name."), name, role: "Our promise" },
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
