// The brief form on the home page: the fields a person fills in instead of a free prompt, the lists
// behind its dropdowns and chips, and how a filled form becomes (1) one idea line for our rules
// engine and builders (lib/prompt-film-writer.ts, lib/film-site.ts read words) and (2) a labelled
// brief that Gemini gets as it is (lib/prompt-gemini.ts). Safe for the browser: no server code.

export interface Brief {
  /** The business or person's name; empty lets the writer invent one. */
  name: string;
  /** An id from INDUSTRIES. */
  industry: string;
  /** The person's own words when the industry is "other", or a finer kind ("Neapolitan pizzeria"). */
  kind: string;
  city: string;
  /** What they sell or do: products, services, prices, what makes them different. */
  offer: string;
  audience: string;
  /** Ids from FEATURES: what visitors must be able to do. */
  features: string[];
  /** An id from THEMES. */
  theme: string;
  colours: string;
  notes: string;
}

export const EMPTY_BRIEF: Brief = { name: "", industry: "", kind: "", city: "", offer: "", audience: "", features: [], theme: "", colours: "", notes: "" };

/** Industries in the dropdown. `words` is how the idea line names it, so the rules engine files it right. */
export const INDUSTRIES: { id: string; label: string; words: string }[] = [
  { id: "restaurant", label: "Restaurant", words: "restaurant" },
  { id: "cafe", label: "Café or coffee shop", words: "coffee shop and café" },
  { id: "bakery", label: "Bakery or desserts", words: "bakery" },
  { id: "bar", label: "Bar or cocktail lounge", words: "cocktail bar" },
  { id: "food-brand", label: "Food or drink brand", words: "food and drink brand" },
  { id: "hotel", label: "Hotel, resort or stay", words: "hotel and resort" },
  { id: "travel", label: "Travel or tours", words: "travel and tours company" },
  { id: "real-estate", label: "Real estate", words: "real estate agency" },
  { id: "architecture", label: "Architecture or interiors", words: "architecture and interior design studio" },
  { id: "construction", label: "Construction or trades", words: "construction company" },
  { id: "automotive", label: "Cars or automotive", words: "car and automotive business" },
  { id: "dental", label: "Dental clinic", words: "dental clinic" },
  { id: "clinic", label: "Clinic or healthcare", words: "medical clinic" },
  { id: "fitness", label: "Gym, fitness or yoga", words: "fitness studio and gym" },
  { id: "beauty", label: "Salon, spa or beauty", words: "beauty salon and spa" },
  { id: "fashion", label: "Fashion or clothing", words: "fashion and clothing brand" },
  { id: "product", label: "Product brand or online shop", words: "product brand with an online store" },
  { id: "jewellery", label: "Jewellery or watches", words: "jewellery brand" },
  { id: "saas", label: "Software or SaaS", words: "software platform (SaaS)" },
  { id: "ai", label: "AI product", words: "AI product" },
  { id: "app", label: "Mobile app", words: "mobile app" },
  { id: "fintech", label: "Finance or fintech", words: "fintech and payments company" },
  { id: "crypto", label: "Crypto or web3", words: "crypto exchange" },
  { id: "agency", label: "Agency or studio", words: "creative agency and studio" },
  { id: "portfolio", label: "Personal portfolio", words: "personal portfolio" },
  { id: "photography", label: "Photography or film", words: "photographer portfolio" },
  { id: "education", label: "School, course or coaching", words: "school and online courses" },
  { id: "law", label: "Law or consulting", words: "law firm and consultancy" },
  { id: "events", label: "Events or weddings", words: "events and wedding planner" },
  { id: "game", label: "Game or 3D experience", words: "game studio with an interactive 3D experience" },
  { id: "nonprofit", label: "Non-profit or community", words: "non-profit organisation" },
  { id: "other", label: "Something else", words: "business" },
];

/** What visitors must be able to do. `words` trigger the matching sections in our engine. */
export const FEATURES: { id: string; label: string; words: string }[] = [
  { id: "booking", label: "Book or reserve", words: "online booking and reservations" },
  { id: "menu", label: "Menu", words: "a menu" },
  { id: "shop", label: "Online shop", words: "an online shop with checkout" },
  { id: "pricing", label: "Pricing or plans", words: "pricing plans" },
  { id: "gallery", label: "Gallery or work", words: "a gallery of work" },
  { id: "team", label: "Team", words: "the team" },
  { id: "map", label: "Location and hours", words: "location, map and hours" },
  { id: "blog", label: "Blog or news", words: "a blog with news" },
  { id: "contact", label: "Contact form", words: "a contact form" },
  { id: "reviews", label: "Reviews", words: "customer reviews" },
  { id: "faq", label: "FAQ", words: "an FAQ" },
];

/** The look. `words` are style words our engine reads (lib/prompt-kits.ts STYLES); `note` is for Gemini. */
export const THEMES: { id: string; label: string; words: string; note: string }[] = [
  { id: "modern", label: "Modern and clean", words: "modern, clean", note: "contemporary, clean grotesk type, generous space, crisp motion" },
  { id: "techy", label: "Techy and futuristic", words: "techy, futuristic, glow", note: "dark, precise, monospace details, glowing accents, grid and data motifs" },
  { id: "luxury", label: "Luxury and elegant", words: "luxury, elegant, premium", note: "refined serif headlines, slow reveals, champagne or gold hairlines" },
  { id: "minimal", label: "Minimal and calm", words: "minimal, calm", note: "one accent, lots of white space, quiet motion" },
  { id: "playful", label: "Playful and colourful", words: "playful, colourful, fun", note: "bright colours, rounded shapes, springy motion" },
  { id: "bold", label: "Bold and loud", words: "bold, loud", note: "heavy condensed type, hard edges, snappy motion" },
  { id: "organic", label: "Natural and earthy", words: "organic, natural, earthy", note: "earthy colours, soft curves, slow drifting motion" },
  { id: "editorial", label: "Editorial, like a magazine", words: "editorial, magazine", note: "large serif, column grid, captions, print-like rhythm" },
  { id: "retro", label: "Retro or vintage", words: "retro, vintage", note: "period display face, warm faded colours, film grain" },
  { id: "dark", label: "Dark and moody", words: "dark, moody", note: "near-black, warm low light, glowing highlights" },
  { id: "light", label: "Light and airy", words: "light, airy, bright", note: "warm white, soft daylight, lots of air" },
  { id: "glass", label: "Glass and depth", words: "glass, frosted", note: "frosted panels over the moving film, layered depth" },
];

export const LIMITS = { name: 80, kind: 80, city: 60, offer: 700, audience: 160, colours: 80, notes: 500 } as const;

const clip = (v: unknown, n: number) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, n) : "");

/** A brief from untrusted JSON: known fields only, trimmed to their limits, unknown ids dropped. */
export function cleanBrief(raw: unknown): Brief {
  const b = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const industry = INDUSTRIES.some((i) => i.id === b.industry) ? (b.industry as string) : "";
  const theme = THEMES.some((t) => t.id === b.theme) ? (b.theme as string) : "";
  const features = Array.isArray(b.features) ? [...new Set(b.features.filter((f): f is string => typeof f === "string" && FEATURES.some((x) => x.id === f)))] : [];
  return {
    name: clip(b.name, LIMITS.name),
    industry,
    kind: clip(b.kind, LIMITS.kind),
    city: clip(b.city, LIMITS.city),
    offer: clip(b.offer, LIMITS.offer),
    audience: clip(b.audience, LIMITS.audience),
    features,
    theme,
    colours: clip(b.colours, LIMITS.colours),
    notes: clip(b.notes, LIMITS.notes),
  };
}

/** Enough to write from: an industry or kind, and a few words about what they do. */
export function briefReady(b: Brief): boolean {
  return !!(b.industry || b.kind) && (b.offer.length >= 8 || b.kind.length >= 8 || b.notes.length >= 8);
}

const end = (s: string) => (/[.!?]$/.test(s) ? s : s + ".");

/**
 * The brief as one idea line, the way a person would write it ("A dental clinic in Dubai Marina
 * called Brightside. ..."), so our rules engine and builders read the same facts from it.
 */
export function briefToIdea(b: Brief): string {
  const ind = INDUSTRIES.find((i) => i.id === b.industry);
  const what = b.kind || ind?.words || "business";
  const parts: string[] = [];
  const article = /^[aeiou]/i.test(what) ? "An" : "A";
  // A name that does not start with a capital ("kiln & co") is quoted, so it is still read as the name.
  const name = b.name && !/^\p{Lu}/u.test(b.name) ? `"${b.name}"` : b.name;
  parts.push(`${article} ${what}${b.city ? ` in ${b.city}` : ""}${name ? ` called ${name}` : ""}${b.kind && ind && ind.id !== "other" ? ` (${ind.words})` : ""}.`);
  if (b.offer) parts.push(end(b.offer));
  if (b.audience) parts.push(end(`For ${b.audience.replace(/^for\s+/i, "")}`));
  const feats = FEATURES.filter((f) => b.features.includes(f.id)).map((f) => f.words);
  if (feats.length) parts.push(`The site needs ${feats.length > 1 ? feats.slice(0, -1).join(", ") + " and " + feats.at(-1) : feats[0]}.`);
  const theme = THEMES.find((t) => t.id === b.theme);
  if (theme || b.colours) parts.push(`Look: ${[theme?.words, b.colours ? `colours ${b.colours}` : ""].filter(Boolean).join("; ")}.`);
  if (b.notes) parts.push(end(b.notes));
  return parts.join(" ").slice(0, 1200);
}

/** The brief as labelled lines for Gemini: every field the person filled, in their words. */
export function briefLines(b: Brief): string {
  const ind = INDUSTRIES.find((i) => i.id === b.industry);
  const theme = THEMES.find((t) => t.id === b.theme);
  const rows: [string, string][] = [
    ["Business name", b.name || "(not given: invent a believable one)"],
    ["Industry", [ind?.label, b.kind].filter(Boolean).join(": ")],
    ["City or area", b.city],
    ["What they offer", b.offer],
    ["Who it is for", b.audience],
    ["Visitors must be able to", FEATURES.filter((f) => b.features.includes(f.id)).map((f) => f.label).join(", ")],
    ["Theme", theme ? `${theme.label} (${theme.note})` : ""],
    ["Colours", b.colours],
    ["Notes", b.notes],
  ];
  return rows
    .filter(([, v]) => v)
    .map(([k, v]) => `- ${k}: ${v}`)
    .join("\n");
}
