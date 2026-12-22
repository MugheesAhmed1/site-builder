import { esc, plain } from "./kit";
import type { Media, SiteSpec } from "./types";

// What search engines and link previews read in a generated site's <head>: the title, the
// description, the canonical address, Open Graph and Twitter cards, and schema.org data (the
// business, the website and its questions). Written by rules from the site's own words, so a site
// is findable the moment it is built. The person can override the title, description, search
// phrase and address in the editor's SEO panel (spec.seo). engine/seo.ts checks and fixes the page.

/** What the person set in the SEO panel. Every field is optional: rules fill in the rest. */
export interface SeoSettings {
  /** The page title in search results. */
  title?: string;
  /** The snippet under it. */
  description?: string;
  /** The phrase people search for, e.g. "cold-pressed juice bar". */
  keyword?: string;
  /** Where the site will live, e.g. "https://citrine.pk". Needed for canonical, og:url and the sitemap. */
  url?: string;
  /** What the automatic pass fixed, for the SEO panel. */
  fixes?: { section: string; check: string; note: string }[];
}

/** Lengths search engines show in full (Google cuts titles near 600 px, about 60 characters). */
export const LIMITS = { title: [30, 60], description: [110, 160], heading: 70, alt: 125 } as const;
/** What the rules aim for when they write a title: long enough to say something (SEOrd asks for 40). */
const TITLE_AIM = 40;

/** What a person typed that says nothing about the business. */
const FILLER =
  /^(?:(?:please|pls|hey|hi|i|we|you|can|could|would|need|want|wanna|like|to|make|me|us|build|create|design|generate|do|get|run|own|have|a|an|the|my|our|your|new|small|little|simple|modern|beautiful|nice|cool|clean|minimal|stunning|awesome|animated|one|page|single|landing|web|website|site|webpage|homepage|home|for|of|about|portfolio|personal|online|presence)\b[\s,:-]*)+/i;

/** A business noun for each category, for when the line typed says nothing usable. */
const NOUN: Record<string, string> = {
  food: "restaurant", beauty: "salon", fitness: "fitness studio", health: "clinic", agency: "creative agency",
  consulting: "consultant", photo: "photographer", property: "real estate agency", product: "software", shop: "online shop",
  nonprofit: "nonprofit", events: "event planner", dentist: "dental clinic", hospital: "medical centre", creator: "creator",
  law: "law firm", school: "school", hotel: "hotel", trades: "home services", auto: "car service", pets: "pet care",
  portfolio: "portfolio", general: "",
};

const words = (s: string) => s.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];
const STOP = new Set(["a", "an", "the", "and", "or", "of", "in", "for", "to", "with", "at", "by", "on", "my", "our", "your"]);

/** The meaningful words of a phrase, lightly stemmed (plural s dropped), for matching. */
export function stems(s: string): string[] {
  return words(s)
    .filter((w) => !STOP.has(w) && w.length > 1)
    .map((w) => (w.length > 4 && w.endsWith("s") && !w.endsWith("ss") ? w.slice(0, -1) : w));
}

/** True when text carries the phrase: all its words, or for long phrases, most of them. */
export function mentions(text: string, phrase: string): boolean {
  const want = stems(phrase);
  if (!want.length) return true;
  const have = new Set(stems(text));
  const hit = want.filter((w) => have.has(w)).length;
  return want.length <= 2 ? hit === want.length : hit / want.length >= 0.6;
}

const upperFirst = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** The search phrase: the person's own, else what they typed about the business ("a cold-pressed
 * juice bar in Lahore called Citrine" -> "cold-pressed juice bar"), else the category's noun. */
export function topicOf(s: SiteSpec): string {
  const own = s.seo?.keyword?.trim();
  if (own) return own.slice(0, 60);
  // Stop at the first word that starts a new thought: a place, a purpose, a style.
  const clause = clauseOf(s);
  const [head, ...rest] = clause.split(/\s(?:in|at|near|from|based|on|that|which|who|with|where|so|to|for|using|like|and also)\s/i);
  const q = head.replace(FILLER, "").replace(/['’]s$/, "").trim();
  // "a shop for handmade candles": the thing sold says more than the word "shop".
  const what = /^(?:shop|store|brand|business|company|platform|service|app|marketplace)$/i.test(q) && /\s(?:for|of|selling)\s/i.test(clause) ? clause.split(/\s(?:for|of|selling)\s/i)[1].split(/\s(?:in|at|near|from|that|which|who|with)\s/i)[0].replace(FILLER, "").trim() : "";
  if (what && usable(what, 4)) return what;
  if (usable(q, 5)) return q;
  void rest;
  if (s.kind === "portfolio") return "portfolio";
  return NOUN[s.business] ?? "";
}

/** What the person typed about the business, as one clause: the name and filler words taken out
 * ("I need a site for my bakery Crumb House in Lahore, warm colours" -> "bakery in Lahore"). */
function clauseOf(s: SiteSpec): string {
  const name = plain(s.brand.name).trim();
  let q = (s.query || "").split(/[.!?\n]/)[0];
  if (name) q = q.replace(new RegExp(`\\b(?:called|named)?\\s*["“]?${name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}["”]?`, "ig"), " ");
  q = q.replace(/\b(?:called|named)\s+["“]?[\p{Lu}][\p{L}&' ]*/gu, " ");
  // The first clause that says something ("my startup Ledgerly, finance ops for small teams" -> the second).
  const parts = q.split(/[,;():]/).map((x) => x.replace(/\s+/g, " ").trim().replace(FILLER, "").trim());
  return parts.find((x) => usable(x, 10) && !/^(?:startup|business|company|shop|store|brand)$/i.test(x)) ?? parts[0] ?? "";
}

/** A phrase worth searching for: a few real words, not "something nice". */
function usable(q: string, most: number): boolean {
  const ws = words(q);
  if (!ws.length || ws.length > most || !ws.some((w) => w.length >= 3)) return false;
  return !ws.every((w) => /^(website|site|business|company|thing|things|stuff|startup|something|anything|nice|good|great|cool|idea|page|x+)$/.test(w));
}

/** The longer phrase for a title, when the short one leaves it thin ("AI app that turns voice notes into meeting minutes"). */
function longWhat(s: SiteSpec): string {
  if (s.seo?.keyword?.trim()) return "";
  const q = clauseOf(s);
  return usable(q, 10) ? q : "";
}

/** A phrase as it reads mid-sentence: "Luxury villas" -> "luxury villas", "AI tools" stays. */
const inSentence = (p: string) => (/^[A-Z][a-z]/.test(p) ? p.charAt(0).toLowerCase() + p.slice(1) : p);
/** A phrase naming many things ("luxury villas", "handmade candles"), not one business. */
const plural = (p: string) => {
  const last = (p.toLowerCase().match(/[a-z]+$/) ?? [""])[0];
  return (last.length > 3 && /s$/.test(last) && !/(ss|us|is|ics|ous|services|studios?|news|class|saas)$/.test(last)) || last === "ops";
};

/** "a, b and c"; with commas only when an item has its own "and" ("check-ups and cleaning, fillings"). */
export const listOf = (xs: string[]) =>
  xs.length < 2 ? (xs[0] ?? "") : xs.some((x) => / and /.test(x)) ? xs.join(", ") : `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}`;

/** "a" or "an" before a phrase. */
const article = (p: string) => (/^(?:[aeio]|u(?!ni|se|sa|ro)|hour|honest|[fhlmnrsx](?:[\s-]|$))/i.test(p) ? "an" : "a");

/** Cuts text to a length at a word boundary, without a dangling comma. */
export function clip(text: string, max: number): string {
  const t = text.replace(/\s+/g, " ").trim();
  if (t.length <= max) return t;
  const cut = t.slice(0, max + 1).replace(/\s+\S*$/, "");
  return cut.replace(/[\s,;:·|–—-]+$/, "");
}

const sentences = (t: string) => (plain(t).replace(/\s+/g, " ").trim().match(/[^.!?]+[.!?]+|[^.!?]+$/g) ?? []).map((x) => x.trim()).filter(Boolean);
const end = (t: string) => (/[.!?]$/.test(t) ? t : t + ".");

/** Taglines the copywriter uses when it knows nothing better: not worth a place in a title. */
const GENERIC_TAG = /^(welcome|hello|hi|home|fresh daily|by appointment|made with care|our promise|now available|coming soon)$/i;

/** The page title: the person's own, else "Brand | Search phrase in City", kept within 40-60 characters. */
export function seoTitle(s: SiteSpec): string {
  const own = s.seo?.title?.trim();
  if (own) return own;
  const name = plain(s.brand.name).trim() || "Home";
  const topic = topicOf(s);
  const what = topic && s.kind === "portfolio" && !/portfolio/i.test(topic) ? `${upperFirst(topic)} portfolio` : upperFirst(topic);
  const where = s.city && !mentions(what, s.city) ? ` in ${s.city}` : "";
  const tag = plain(s.brand.tagline).trim();
  const long = longWhat(s);
  const tries = [
    what && !mentions(name, topic) ? `${name} | ${what}${where}` : "",
    long && long.toLowerCase() !== topic.toLowerCase() ? `${name} | ${upperFirst(long)}${s.city && !mentions(long, s.city) ? ` in ${s.city}` : ""}` : "",
    // The same with a colon, a few characters shorter, for a long phrase that only just misses.
    long && long.toLowerCase() !== topic.toLowerCase() ? `${name}: ${upperFirst(long)}` : "",
    what && !mentions(name, topic) ? `${name} | ${what}` : "",
    where ? `${name} | ${upperFirst(topic || tag)}${where}` : "",
    tag && !GENERIC_TAG.test(tag) ? `${name} | ${tag}` : "",
    what ? `${name} | ${what}` : name,
  ].filter(Boolean);
  // Among those that carry the search phrase when any do: the first in the aimed length, else the longest that fits.
  const fitAll = tries.filter((t) => t.length <= LIMITS.title[1]);
  const withTopic = fitAll.filter((t) => !topic || mentions(t, topic));
  const fits = (withTopic.length ? withTopic : fitAll).find((t) => t.length >= TITLE_AIM);
  if (fits) return fits;
  const fitting = (withTopic.length ? withTopic : fitAll).sort((a, b) => b.length - a.length);
  const short = fitting[0] ?? clip(tries[0], LIMITS.title[1]);
  // Too short: add the tagline (when it says something), else the idea's own phrase cut where a
  // new clause starts ("AI app that turns voice notes | into meeting minutes"), else the services,
  // else the main action.
  if (short.length < TITLE_AIM) {
    if (tag && !GENERIC_TAG.test(tag) && !short.includes(tag) && `${short} | ${tag}`.length <= LIMITS.title[1]) return `${short} | ${tag}`;
    const ws = long.split(/\s+/);
    for (let n = ws.length - 1; n >= 2; n--) {
      if (!/^(?:into|in|for|to|with|from|and|on|at|by|of|so|while|across|through)$/i.test(ws[n])) continue;
      const t = `${name} | ${upperFirst(ws.slice(0, n).join(" "))}`;
      if (t.length <= LIMITS.title[1] && t.length >= TITLE_AIM && (!topic || mentions(t, topic))) return t;
    }
    const services = s.features.items.map((x) => plain(x.title).trim().toLowerCase()).filter((x) => x && !short.toLowerCase().includes(x));
    for (let n = Math.min(3, services.length); n >= 1; n--) {
      const list = services.slice(0, n);
      const t = `${short}: ${listOf(list)}`;
      if (t.length <= LIMITS.title[1] && t.length >= TITLE_AIM) return t;
    }
    const t = `${short} | ${plain(s.hero.cta)}`;
    return t.length <= LIMITS.title[1] ? t : short;
  }
  return short;
}

/** The description: the person's own, else who it is, what it does and where, then the site's own
 * opening sentences and its main action, kept within 110-160 characters. */
export function seoDescription(s: SiteSpec): string {
  const own = s.seo?.description?.trim();
  if (own) return own;
  const name = plain(s.brand.name).trim();
  const topic = topicOf(s);
  const where = s.city ? ` in ${s.city}` : "";
  const t = inSentence(topic);
  const lead = topic
    ? s.kind === "portfolio"
      ? `${name}, ${t}${where}.`
      : plural(topic)
        ? `${name} offers ${t}${where}.`
        : `${name} is ${article(t)} ${t}${where}.`
    : "";
  // What it offers, then the site's own sentences that do not just repeat the lead.
  const services = s.features.items.map((x) => plain(x.title).trim().toLowerCase()).filter(Boolean);
  const offer = services.length >= 2 ? [upperFirst(listOf(services.slice(0, 4))) + "."] : [];
  const pool = [...offer, ...sentences(s.hero.sub), ...sentences(s.intro.body), ...sentences(s.intro.title)].filter((x) => !/^(here is|explained)|explained plainly\.?$/i.test(x));
  const fresh = pool.filter((x) => !(x.toLowerCase().startsWith(name.toLowerCase() + " is") && topic));
  const cta = plain(s.hero.cta).trim();
  let out = lead;
  for (const x of fresh) {
    const next = `${out} ${end(x)}`.trim();
    if (next.length <= LIMITS.description[1]) out = next;
    if (out.length >= LIMITS.description[0]) break;
  }
  if (cta && out.length < LIMITS.description[0] + 10) {
    const next = `${out} ${end(cta)}`.trim();
    if (next.length <= LIMITS.description[1]) out = next;
  }
  return out.length > LIMITS.description[1] ? clip(out, LIMITS.description[1] - 1) + "…" : out;
}

/** The address with no slash at the end, or "" when unset or not a web address. */
export function siteUrl(s: SiteSpec): string {
  const u = s.seo?.url?.trim() ?? "";
  if (!u) return "";
  const full = /^https?:\/\//i.test(u) ? u : `https://${u}`;
  try {
    const x = new URL(full);
    if (!x.hostname.includes(".")) return "";
    return (x.origin + x.pathname).replace(/\/+$/, "");
  } catch {
    return "";
  }
}

/** Contact details the copywriter filled in as placeholders: never put in search data. */
export function placeholders(s: SiteSpec): { name: boolean; email: boolean; phone: boolean; address: boolean; hours: boolean } {
  const slug = plain(s.brand.name).toLowerCase().replace(/[^a-z0-9]+/g, "");
  const c = s.contact;
  return {
    name: /^(your name|your business|business name|my business|name)$/i.test(plain(s.brand.name).trim()),
    email: !c.email || c.email.toLowerCase() === `hello@${slug}.com`,
    phone: !c.phone || /^\+?[0\s().-]+$/.test(c.phone) || (c.phone.replace(/\D/g, "").match(/0/g)?.length ?? 0) >= c.phone.replace(/\D/g, "").length - 1,
    address: !c.address || /^main street\b/i.test(c.address.trim()),
    hours: !c.hours || c.hours.trim().toLowerCase() === "mon to sat, 9am to 7pm",
  };
}

const DAYS = ["mo", "tu", "we", "th", "fr", "sa", "su"];
/** "Mon to Sat, 9am to 7pm" -> "Mo-Sa 09:00-19:00" (schema.org openingHours), or "" when unclear. */
export function openingHours(text: string): string {
  const t = text.toLowerCase();
  const day = /(mon|tue|wed|thu|fri|sat|sun)[a-z]*/g;
  const ds = [...t.matchAll(day)].map((m) => DAYS[["mon", "tue", "wed", "thu", "fri", "sat", "sun"].indexOf(m[1])]);
  const time = /(\d{1,2})(?:[:.](\d{2}))?\s*(am|pm)?/g;
  const ts = [...t.replace(day, " ").matchAll(time)].map((m) => {
    let h = Number(m[1]) % 24;
    if (m[3] === "pm" && h < 12) h += 12;
    if (m[3] === "am" && h === 12) h = 0;
    return `${String(h).padStart(2, "0")}:${m[2] ?? "00"}`;
  });
  const days = /every ?day|daily|7 days/.test(t) ? "Mo-Su" : ds.length >= 2 ? `${ds[0][0].toUpperCase()}${ds[0][1]}-${ds[1][0].toUpperCase()}${ds[1][1]}` : ds.length === 1 ? ds[0][0].toUpperCase() + ds[0][1] : "";
  if (!days || ts.length < 2 || ts[0] === ts[1]) return "";
  return `${days} ${ts[0]}-${ts[1]}`;
}

/** The schema.org type for each kind of business. */
const TYPE: Record<string, string> = {
  food: "Restaurant", beauty: "BeautySalon", fitness: "ExerciseGym", health: "MedicalClinic", agency: "ProfessionalService",
  consulting: "ProfessionalService", photo: "ProfessionalService", property: "RealEstateAgent", product: "Organization", shop: "Store",
  nonprofit: "NGO", events: "LocalBusiness", dentist: "Dentist", hospital: "Hospital", creator: "Person", law: "LegalService",
  school: "EducationalOrganization", hotel: "Hotel", trades: "HomeAndConstructionBusiness", auto: "AutomotiveBusiness", pets: "VeterinaryCare",
  general: "LocalBusiness", portfolio: "Person",
};
/** Food that is not a sit-down restaurant. */
const FOOD_TYPE: [RegExp, string][] = [
  [/\b(juice|smoothie)\b/i, "FoodEstablishment"],
  [/\b(bakery|patisserie|cake|bread)\b/i, "Bakery"],
  [/\b(cafe|café|coffee|espresso|tea ?house)\b/i, "CafeOrCoffeeShop"],
  [/\b(bar|pub|cocktail|brewery|wine)\b/i, "BarOrPub"],
  [/\b(ice cream|gelato|dessert)\b/i, "IceCreamShop"],
];

/** The schema.org type a site's business data uses. */
export function schemaType(s: SiteSpec): string {
  if (s.kind === "portfolio") return "Person";
  if (s.business === "food") return FOOD_TYPE.find(([re]) => re.test(s.query))?.[1] ?? "Restaurant";
  return TYPE[s.business] ?? "LocalBusiness";
}

/** A media address a crawler can fetch: an absolute one, or a file of the download under the site's address. */
function absolute(src: string | undefined, url: string): string {
  if (!src || src.startsWith("data:") || src.startsWith("local:") || src.startsWith("blob:")) return "";
  if (/^https?:\/\//.test(src)) return src;
  return url ? `${url}/${src.replace(/^\.?\//, "")}` : "";
}

/** The first photo of the site, for link previews. */
function previewImage(s: SiteSpec, mapSrc?: (src: string) => string): string {
  const all: (Media | null | undefined)[] = [s.media.hero, ...(s.media.scenes ?? []), s.media.feature, ...s.media.gallery];
  const pic = all.find((m): m is Extract<Media, { kind: "image" }> => !!m && m.kind === "image");
  if (!pic) return "";
  return absolute(mapSrc ? mapSrc(pic.src) : pic.src, siteUrl(s));
}

/** The schema.org data for the page, as one JSON-LD graph. */
export function structuredData(s: SiteSpec, mapSrc?: (src: string) => string): Record<string, unknown> {
  const url = siteUrl(s);
  const name = plain(s.brand.name).trim();
  const type = schemaType(s);
  const ph = placeholders(s);
  const c = s.contact;
  const image = previewImage(s, mapSrc);
  const description = seoDescription(s);
  const id = (frag: string) => (url ? { "@id": `${url}/#${frag}` } : {});
  const tag = plain(s.brand.tagline).trim();
  const services = s.features.items.map((x) => plain(x.title).trim()).filter(Boolean);
  const hours = ph.hours ? "" : openingHours(c.hours);
  const place =
    s.city || !ph.address
      ? { address: { "@type": "PostalAddress", ...(ph.address ? {} : { streetAddress: c.address.trim() }), ...(s.city ? { addressLocality: s.city } : {}) } }
      : {};
  const reach = { ...(ph.email ? {} : { email: c.email.trim() }), ...(ph.phone ? {} : { telephone: c.phone.trim() }) };
  const who: Record<string, unknown> =
    type === "Person"
      ? { "@type": "Person", ...id("person"), name, ...(topicOf(s) && !/^portfolio$/i.test(topicOf(s)) ? { jobTitle: upperFirst(topicOf(s)) } : {}), description, ...(url ? { url } : {}), ...(image ? { image } : {}), ...reach, ...(services.length ? { knowsAbout: services } : {}), ...(s.city ? { homeLocation: { "@type": "Place", name: s.city } } : {}) }
      : {
          "@type": type,
          ...id("business"),
          name,
          description,
          ...(url ? { url } : {}),
          ...(image ? { image } : {}),
          ...(tag && !GENERIC_TAG.test(tag) ? { slogan: tag } : {}),
          ...reach,
          ...(type === "Organization" ? {} : place),
          ...(hours ? { openingHours: hours } : {}),
          ...(s.city && type !== "Organization" ? { areaServed: s.city } : {}),
          ...(services.length
            ? { hasOfferCatalog: { "@type": "OfferCatalog", name: `${name} services`, itemListElement: services.map((x) => ({ "@type": "Offer", itemOffered: { "@type": "Service", name: x } })) } }
            : {}),
        };
  const graph: Record<string, unknown>[] = [who, { "@type": "WebSite", ...id("website"), name, ...(url ? { url } : {}), description, inLanguage: "en", publisher: url ? { "@id": `${url}/#${type === "Person" ? "person" : "business"}` } : { "@type": type === "Person" ? "Person" : "Organization", name } }];
  const faq = s.faq.filter((f) => plain(f.q).trim() && plain(f.a).trim());
  if (faq.length) graph.push({ "@type": "FAQPage", ...id("faq"), mainEntity: faq.map((f) => ({ "@type": "Question", name: plain(f.q).trim(), acceptedAnswer: { "@type": "Answer", text: plain(f.a).trim() } })) });
  return { "@context": "https://schema.org", "@graph": graph };
}

/** A small icon with the brand's first letter in its accent colour (browsers and search results show it). */
export function favicon(letter: string, bg: string, ink: string): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="14" fill="${bg}"/><text x="32" y="44" font-family="system-ui,sans-serif" font-size="36" font-weight="700" text-anchor="middle" fill="${ink}">${esc(letter)}</text></svg>`;
  return "data:image/svg+xml," + encodeURIComponent(svg);
}

/** Everything the page's <head> says to search engines and link previews. */
export function seoHead(s: SiteSpec, o: { accent: string; onAccent: string; mapSrc?: (src: string) => string }): string {
  const title = seoTitle(s);
  const description = seoDescription(s);
  const url = siteUrl(s);
  const image = previewImage(s, o.mapSrc);
  const name = plain(s.brand.name).trim();
  const json = JSON.stringify(structuredData(s, o.mapSrc)).replace(/</g, "\\u003c");
  return [
    `<title>${esc(title)}</title>`,
    `<meta name="description" content="${esc(description)}">`,
    `<meta name="robots" content="index, follow, max-image-preview:large">`,
    url ? `<link rel="canonical" href="${esc(url)}/">` : "",
    `<link rel="icon" href="${favicon(name.charAt(0).toUpperCase() || "•", o.accent, o.onAccent)}">`,
    `<meta property="og:type" content="${s.kind === "portfolio" ? "profile" : "website"}">`,
    `<meta property="og:site_name" content="${esc(name)}">`,
    `<meta property="og:title" content="${esc(title)}">`,
    `<meta property="og:description" content="${esc(description)}">`,
    url ? `<meta property="og:url" content="${esc(url)}/">` : "",
    image ? `<meta property="og:image" content="${esc(image)}">` : "",
    `<meta name="twitter:card" content="${image ? "summary_large_image" : "summary"}">`,
    `<meta name="twitter:title" content="${esc(title)}">`,
    `<meta name="twitter:description" content="${esc(description)}">`,
    image ? `<meta name="twitter:image" content="${esc(image)}">` : "",
    `<script type="application/ld+json">${json}</script>`,
  ]
    .filter(Boolean)
    .join("\n");
}

/** robots.txt for the download: everything may be crawled; the sitemap when the address is known. */
export function robotsTxt(s: SiteSpec): string {
  const url = siteUrl(s);
  return `User-agent: *\nAllow: /\n${url ? `\nSitemap: ${url}/sitemap.xml\n` : ""}`;
}

/** sitemap.xml for the download, when the address is known. */
export function sitemapXml(s: SiteSpec, today = new Date()): string {
  const url = siteUrl(s);
  if (!url) return "";
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n  <url><loc>${esc(url)}/</loc><lastmod>${today.toISOString().slice(0, 10)}</lastmod></url>\n</urlset>\n`;
}
