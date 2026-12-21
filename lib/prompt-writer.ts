import { TEMPLATES, type PromptEntry } from "./prompt-templates";
import FULL from "./prompts.gen.json";

// The prompt writer behind /prompts: a few lines about a website in, a complete build prompt out.
// It is our own rules system, no AI service: filmPrompt() (lib/prompt-film-writer.ts) writes the
// prompt in the shape set out in docs/PROMPT-RULES.md. This file holds the library and the helpers
// it searches with.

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
