// The prompt writer on the home page: a few lines about a website in, a complete build prompt out.
// Gemini writes it (lib/prompt-gemini.ts); our own rules system, filmPrompt() (lib/prompt-film-writer.ts),
// is the fallback and the plan Gemini builds on, in the shape set out in docs/PROMPT-RULES.md. This file holds the kinds of business the
// writer tells apart and how an idea is sorted into one.

export const MAX_IDEA = 1200;

/** The kinds of business the writer has sections for (lib/prompt-kits.ts). */
export const PROMPT_CATEGORIES: { id: string; name: string }[] = [
  { id: "portfolio", name: "Portfolio" },
  { id: "saas-tech", name: "SaaS & Tech" },
  { id: "ai-products", name: "AI Products" },
  { id: "restaurant-food", name: "Restaurant & Food" },
  { id: "real-estate", name: "Real Estate" },
  { id: "ecommerce-fashion", name: "Ecommerce & Fashion" },
  { id: "agency-creative", name: "Agency & Creative" },
  { id: "finance-crypto", name: "Finance & Crypto" },
  { id: "health-wellness", name: "Health & Wellness" },
  { id: "travel-hospitality", name: "Travel & Hospitality" },
  { id: "automotive-industry", name: "Automotive & Industry" },
  { id: "3d-interactive", name: "3D & Interactive" },
];

/** The kind of business an idea belongs to, from its words, then from the business it describes
 * ("general" when its words say nothing about it). */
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
  // Nothing to go on: no library folder; the writer uses its general sections and an abstract film.
  return "general";
}
