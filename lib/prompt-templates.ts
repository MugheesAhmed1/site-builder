import { DIRECTIONS } from "@/engine/directions";
import type { LayoutId } from "@/engine/layouts";
import type { DirectionId, SiteSpec } from "@/engine/types";
import INDEX from "./prompts.index.gen.json";

// The prompt library (prompts/<category>/*.txt, indexed in lib/prompts.index.gen.json; the texts
// are in lib/prompts.gen.json, for the server, see lib/prompt-writer.ts) and the template
// made from each prompt. A template is a ready-made site on the engine: the prompt's brand, its
// opening words, a look and a layout chosen to match the prompt's mood, and footage searches for
// the shot the prompt describes. The AI director (or the rules) writes the rest of the page from
// the template's line, then the template's own words are laid over it, so the person starts from
// a finished site they can change like any other (Edit text, Layout, Look, Details, Download).

export interface PromptEntry {
  id: string;
  folder: string;
  file: string;
  title: string;
  brand: string;
  category: string;
  type: string;
  tags: string[];
  mood: string;
  words: number;
}

/** The fifty library prompts, without their text (which loads from /prompts/<file>). */
export const PROMPTS = INDEX as PromptEntry[];

export interface PromptCategory {
  id: string;
  name: string;
}

export const PROMPT_CATEGORIES: PromptCategory[] = [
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

export interface PromptTemplate {
  /** The line the AI director writes the rest of the page from. */
  line: string;
  kind: "website" | "portfolio";
  /** A category id from lib/categories.ts. */
  business: string;
  direction: DirectionId;
  layout: LayoutId;
  /** Overrides the look's accent colour, from the prompt's own palette. */
  accent?: string;
  /** Footage searches for the shot the prompt describes, best first. */
  clips: string[];
  hero: { eyebrow: string; title: string; sub: string; cta: string };
}

const t = (line: string, business: string, direction: DirectionId, layout: LayoutId, accent: string | undefined, clips: string[], eyebrow: string, title: string, sub: string, cta: string, kind: "website" | "portfolio" = "website"): PromptTemplate => ({
  line,
  kind,
  business,
  direction,
  layout,
  accent,
  clips,
  hero: { eyebrow, title, sub, cta },
});

export const TEMPLATES: Record<string, PromptTemplate> = {
  // Portfolio
  "ines-kovac-product-designer": t("Portfolio for Ines Kovač, a product designer in Zagreb who designs banking and health apps", "general", "gallery", "columns", "#d9572b", ["designer working laptop studio", "sketching app design"], "Product designer · Zagreb / Remote", "I design calm software for *anxious* moments.", "Ten years making money, health and insurance apps feel less like paperwork and more like a conversation.", "See selected work", "portfolio"),
  "darius-okafor-creative-developer": t("Portfolio for Darius Okafor, a creative developer in Lagos who builds WebGL experiences for music and sport brands", "general", "arcade", "billboard", "#7cffb2", ["particles abstract dark", "code screen dark"], "Creative developer · Lagos", "I write code that *moves* people.", "WebGL sites, 3D configurators and music visualisers for labels and sports brands.", "See the work", "portfolio"),
  "mara-lind-photographer": t("Portfolio for Mara Lind, a landscape photographer in Tromsø who shoots Arctic light", "photo", "nocturne", "letterbox", "#b9cfd8", ["aurora borealis norway", "arctic coast snow"], "Photographs of northern light", "The light that lasts *four minutes.*", "Arctic light, coastlines and winter roads, shot for travel magazines since 2014.", "View the gallery", "portfolio"),
  "theo-vance-motion-artist": t("Portfolio for Theo Vance, a 3D motion artist in Berlin making CGI product films", "general", "noir", "masked", "#c9ced6", ["liquid chrome abstract", "abstract 3d render loop"], "3D motion artist · Berlin", "Product films that *shine.*", "CGI launch films and brand worlds for tech and sneaker brands.", "Play the reel", "portfolio"),
  "yusuf-arslan-architect": t("Portfolio for Yusuf Arslan Architects, a small studio in Istanbul designing houses and libraries in concrete and stone", "general", "mono", "cover", "#8a6f4e", ["concrete architecture light shadow", "modern architecture building"], "Architects · Istanbul, since 2011", "Buildings that *hold light.*", "Houses, libraries and quiet public buildings in concrete and stone.", "See the projects", "portfolio"),
  // SaaS and tech
  "ledgerline-finance-ops": t("Ledgerline, a finance operations software that closes the books for mid-size companies", "product", "clear", "split", "#3b5bfd", ["finance team office laptop", "accountant working computer"], "Finance operations platform", "Close the books in *three days,* not three weeks.", "Ledgerline matches every transaction, chases every receipt and drafts your month-end report, so your finance team can finally look forward.", "Book a demo"),
  "relaykit-developer-api": t("Relaykit, a developer API that sends SMS, email, push and WhatsApp from one endpoint", "product", "arcade", "ticker", "#22d3ee", ["data network technology abstract", "server room lights"], "Messaging API", "One endpoint. *Every* channel.", "Send SMS, email, push and WhatsApp from a single API call. Smart fallbacks, delivery receipts and templates included.", "Start free"),
  "tessellate-project-management": t("Tessellate, a project management app for creative teams that turns briefs into timelines", "product", "aurora", "mosaic", "#a78bfa", ["creative team planning office", "team meeting sticky notes"], "Project management for creative teams", "Turn messy briefs into *beautiful* timelines.", "Paste a brief, get a plan. Tessellate splits work into tasks, assigns owners and keeps every deadline honest.", "Try it free"),
  "quietbox-email-app": t("Quietbox, a calm email app that delivers your inbox twice a day", "product", "botanic", "horizon", "#4f6d5a", ["calm morning coffee window", "reading phone morning light"], "Two deliveries a day. That's it.", "Email that *waits* for you.", "Quietbox holds your mail and delivers it at 9:00 and 16:00, sorted, summarised and quiet.", "Join the waitlist"),
  "fieldnote-mobile-app": t("Fieldnote, a mobile app for solar, HVAC and inspection crews to log jobs offline", "trades", "forge", "reel", "#ff5b1f", ["solar panel installer roof", "technician working outdoors"], "The app for field teams", "Log the job. *Even* without signal.", "Photos, voice notes, checklists and signatures, synced the moment you're back online.", "Book a team demo"),
  // AI products
  "lumen-labs-research-assistant": t("Lumen, an AI research assistant that reads papers and answers with citations", "product", "nocturne", "portal", "#ffb86b", ["glowing light abstract dark", "library books dark"], "Lumen · research assistant", "Ask the *literature.*", "Lumen reads every paper so you can read the right ones. Every claim is cited.", "Ask a question"),
  "parley-contract-ai": t("Parley, an AI that reads contracts and flags risky clauses for small businesses", "law", "editorial", "split", "#1d3bff", ["signing contract document", "reading documents desk"], "Read in 40 seconds. Understood forever.", "Know what you're *signing.*", "Upload any contract. Parley finds the clauses that could cost you and explains them like a friend who happens to be a lawyer.", "Upload a contract"),
  "echoform-ai-voice": t("Echoform, an AI voice studio that clones your voice and narrates in 30 languages", "creator", "pulse", "reel", "#ff4fd8", ["microphone recording studio", "sound waves neon"], "AI voice studio", "Your voice. *Every* language.", "Clone your voice in 60 seconds. Narrate videos, podcasts and audiobooks in 30 languages, still sounding like you.", "Clone my voice"),
  "synthwork-ai-agents": t("Synthwork, AI agents that run back-office operations with human approval steps", "consulting", "aurora", "chapters", "#4ade80", ["automation technology abstract", "office team computers night"], "AI agents for operations", "AI agents that do the work. *Humans* who sign off.", "Synthwork agents read invoices, onboard customers and triage tickets around the clock. Anything important waits for a human click.", "Deploy an agent"),
  // Restaurant and food
  "ember-and-ash-woodfire": t("Ember & Ash, a wood-fire restaurant in Lahore", "food", "velvet", "cinema", "#e8742c", ["grill fire slow motion", "meat grilling flames"], "Gulberg, Lahore · Open fire since 2019", "Cooked by *fire.* Nothing else.", "Lamb shoulder, charred vegetables and flatbreads from a clay oven, all cooked over one open fire.", "Reserve a table"),
  "koji-omakase": t("Kōji, a ten-seat omakase sushi counter in Dubai", "food", "noir", "cover", "#b23a2e", ["sushi chef preparing", "nigiri sushi close up"], "Omakase · Dubai", "Eighteen courses. *Ten seats.*", "One counter, two seatings nightly, and seasonal fish flown in from Toyosu market.", "Reserve a seat"),
  "morrow-bakery": t("Morrow, a neighbourhood bakery in Manchester known for croissants and sourdough", "food", "terra", "portal", "#f0a03c", ["croissant bakery oven", "baker bread dough"], "Open 7am · Manchester", "Baked before *you wake.*", "Laminated pastries every morning, and a sourdough that usually sells out by ten.", "Order for pickup"),
  "citrine-juice-bar": t("Citrine, a cold-pressed juice and smoothie bar in Karachi", "food", "playground", "reel", "#ff8a1f", ["fresh juice pouring fruit", "smoothie blender fruit"], "Cold-pressed · Karachi", "Squeezed *this morning.*", "Cold-pressed juices and smoothies made fresh every day at three Karachi bars.", "Order now"),
  "nightjar-cocktail-bar": t("Nightjar, a hidden cocktail bar behind a bookshop in Istanbul", "food", "velvet", "letterbox", "#c8a25a", ["bartender cocktail dark bar", "cocktail pouring candle"], "Karaköy · from 8pm · no sign outside", "Find the shelf. *Pull the red book.*", "A hidden bar behind a bookshop, with cocktails named after the birds of the night.", "Reserve a booth"),
  // Real estate
  "halden-residences-tower": t("Halden Residences, a luxury residential tower on the waterfront in Dubai Creek Harbour", "property", "ledger", "window", "#c9a86a", ["dubai skyline aerial dusk", "luxury tower aerial"], "Dubai Creek Harbour · Completion 2028", "Residences *above the water.*", "52 floors, 180 residences and six sky penthouses with 270 degree views of the creek.", "Register interest"),
  "casa-solenne-villas": t("Casa Solenne, five restored villas for rent above Positano", "hotel", "dune", "horizon", "#c8673e", ["amalfi coast villa sea", "positano terrace view"], "Amalfi Coast · Five villas", "Long lunches. *Longer* afternoons.", "Five restored villas on the hills above Positano, with terraces, pools and the sea below.", "Check availability"),
  "keystone-homes-agency": t("Keystone Homes, an estate agency in Islamabad", "property", "clear", "mosaic", "#0f766e", ["modern house drone", "house exterior golden hour"], "Estate agents · Islamabad", "Find a home in Islamabad that *fits.*", "Houses and apartments to buy and rent in the F, E and DHA sectors, with agents who know every street.", "Search homes"),
  "atrium-workspace": t("Atrium, a flexible workspace with three buildings in Lisbon", "property", "botanic", "split", "#2f7d4f", ["coworking office plants daylight", "bright office people working"], "Flexible workspace · Lisbon", "Work where the *light* is.", "Desks, studios and whole floors in three sunlit buildings across Lisbon. Month to month.", "Book a tour"),
  // Ecommerce and fashion
  "sable-clothing-label": t("Sable, a minimal clothing label from Copenhagen making wool coats and knitwear", "shop", "atelier", "cover", undefined, ["fashion model coat walking", "wool knitwear fashion"], "Autumn / Winter 26", "The *quiet* season.", "Wool coats, knitwear and tailored trousers in neutral tones, made in small runs in Copenhagen.", "Shop the collection"),
  "orbit-audio-headphones": t("Orbit One, premium wireless headphones with adaptive noise cancelling", "product", "nocturne", "chapters", "#ff6a3d", ["headphones product studio", "person listening headphones city"], "Orbit One · wireless", "Silence, *tuned to you.*", "Adaptive noise cancelling and 60 hours of battery, in a headphone that folds flat.", "Buy Orbit One"),
  "petalwick-candles": t("Petalwick, a small-batch candle and home fragrance brand", "shop", "bloom", "portal", "#8e6bbf", ["candle flame smoke", "candle lighting cozy"], "Hand-poured home fragrance", "Light the *garden.*", "Hand-poured soy candles that smell like a place and a time of day.", "Shop scents"),
  "kinetic-run-shoes": t("Kinetic Run Co., an independent running shoe brand launching a carbon-plate racer", "shop", "pulse", "billboard", "#d7ff1f", ["running shoes sprint track", "marathon runners city"], "Vector 2 · carbon racer", "Built to *break* records.", "A carbon-plate racer with 38mm of nitro foam, already worn on the podium.", "Shop Vector 2"),
  // Agency and creative
  "field-office-branding": t("Field Office, an independent branding studio in London", "agency", "gallery", "billboard", "#2d4bff", ["design studio branding work", "designers working studio"], "Brand identity · Packaging · Motion", "Brands with *backbone.*", "Identities for restaurants, festivals and climate startups, from a small studio in London.", "See the work"),
  "afterglow-motion-studio": t("Afterglow, a motion design studio in Seoul making title sequences and music videos", "agency", "pulse", "masked", "#ff3d7f", ["neon light abstract", "music video neon"], "Motion design · Seoul / LA", "We make things *glow.*", "Title sequences, music videos and brand animation for people who want to be seen.", "Play the reel"),
  "northbound-films": t("Northbound Films, a documentary and commercial production company in Vancouver", "agency", "nocturne", "letterbox", "#d8b25a", ["mountain ridge hiker clouds aerial", "film crew camera outdoors"], "Production company · Vancouver", "Films from the *edge* of the map.", "Wilderness documentaries and outdoor brand campaigns, shot where the roads end.", "Watch our films"),
  "signal-noise-digital-agency": t("Signal & Noise, a digital agency in Berlin building websites, apps and data visualisation", "agency", "mono", "ticker", "#00c46a", ["digital glitch screen", "data visualization screen"], "Digital agency · Berlin", "We find the *signal* in your noise.", "Websites, apps and data visualisation for cultural institutions and tech companies.", "Start a project"),
  // Finance and crypto
  "meridian-wealth": t("Meridian Private Wealth, a wealth manager for founders and families in London and Dubai", "consulting", "ledger", "split", "#a88a4b", ["luxury library interior", "city skyline evening office"], "Private wealth · since 1998", "Wealth that *outlives* its makers.", "We manage, protect and pass on the wealth of founders and families, across generations and borders.", "Arrange a conversation"),
  "flux-pay-cards": t("Flux, a payments app and metal card for freelancers paid in many currencies", "product", "aurora", "reel", "#8b7cff", ["contactless card payment", "freelancer laptop cafe"], "Multi-currency card", "Get paid in *any* currency.", "Hold five currencies, convert at the real rate, and spend anywhere with one card.", "Get your card"),
  "tidepool-crypto-exchange": t("Tidepool, a low-fee crypto exchange with proof of reserves", "product", "arcade", "ticker", "#19f5aa", ["stock market trading screen", "crypto chart screen"], "Crypto exchange", "Trade the tide. *Keep* the change.", "0.05% fees, proof of reserves every 24 hours, and withdrawals in minutes.", "Create account"),
  "penny-jar-savings": t("Penny Jar, a savings app for students that rounds up purchases", "product", "playground", "mosaic", "#6c4cff", ["coins saving jar", "students friends phone"], "Savings, made fun", "Saving, but make it *fun.*", "Round up every purchase, set goals that level up, and watch your jar fill.", "Start your jar"),
  // Health and wellness
  "clearview-dental": t("Clearview Dental, a modern dental clinic in Islamabad", "dentist", "clear", "split", "#1ba39c", ["dentist clinic patient smile", "dental clinic modern"], "F-7 Markaz · Islamabad", "Dentistry that feels *gentle.*", "Check-ups, implants and invisible aligners in F-7, with sedation options for nervous patients.", "Book an appointment"),
  "still-water-yoga": t("Still Water, a yoga and breathwork studio in Canggu, Bali", "health", "tide", "horizon", "#7a8b6f", ["yoga studio morning light", "yoga bali jungle"], "Yoga · Breathwork · Sound", "Come back to your *breath.*", "Yoga, breathwork and sound in a garden shala in Canggu.", "See today's classes"),
  "haven-therapy-clinic": t("Haven, a therapy practice in Toronto for anxiety, burnout, relationships and grief", "health", "bloom", "window", "#c76e4e", ["calm window plant light", "cozy armchair living room"], "Therapy · Toronto and online", "You don't have to carry it *alone.*", "Warm, evidence-based therapy in Toronto and online. Book a free 15-minute call to see if we're the right fit.", "Book a free call"),
  "forma-physio": t("Forma, a physiotherapy and strength clinic in Melbourne", "fitness", "studio", "billboard", "#1e5b47", ["physiotherapy exercise gym", "athlete training gym"], "Physio · Rehab · Strength", "Move without *pain.* Train without fear.", "Physio, rehab and strength coaching under one roof. Most clients are back to training in six weeks.", "Book an assessment"),
  // Travel and hospitality
  "salt-and-cedar-hotel": t("Salt & Cedar, a 24-room boutique hotel on the cliffs of Big Sur", "hotel", "tide", "cinema", "#3e6a73", ["big sur cliffs waves aerial", "ocean cliffs sunset"], "Big Sur · California", "Twenty-four rooms at the *edge* of the Pacific.", "Ocean-view rooms, a cedar sauna and a farm-to-table restaurant on the cliffs.", "Check availability"),
  "atlas-trails-adventure": t("Atlas Trails, a small-group adventure travel company running treks in the Karakoram and Patagonia", "hotel", "terra", "chapters", "#d9632b", ["trekking mountains himalaya", "hikers mountain ridge"], "Small-group treks", "Walk to the *edge* of the map.", "Small groups. Local guides. Routes most people only see in photos.", "Find your trek"),
  "kumo-mountain-retreat": t("Kumo, a 12-room hot spring retreat in the mountains of Nagano", "hotel", "botanic", "portal", "#3d5a4c", ["hot spring steam snow", "japanese forest mist"], "Nagano · Japan", "Twelve rooms. *One mountain.*", "Twelve rooms, twelve private baths and kaiseki dinners in the cedar forest.", "Book your stay"),
  "driftwood-glamping": t("Driftwood, a lakeside glamping site in the Swat valley", "hotel", "nocturne", "window", "#ffb45c", ["campfire lake night stars", "glamping tent night"], "Lakeside glamping · Swat", "Sleep under *a lot* of stars.", "Canvas tents, a lake to yourself, and the best night sky in Swat.", "Book a tent"),
  // Automotive and industry
  "voltra-motors-ev": t("Voltra GT, a two-door electric grand tourer", "auto", "noir", "orbit", "#3df5ff", ["electric car night drive", "sports car tunnel lights"], "Electric. Grand. Touring.", "Voltra *GT.*", "620 km of range, 0 to 100 in 3.1 seconds, and 18 minutes from 10 to 80 percent.", "Reserve yours"),
  "ridgeback-construction": t("Ridgeback Construction, a commercial and civil construction company in Karachi", "trades", "forge", "cinema", "#ffb400", ["construction timelapse building", "crane construction site"], "Since 1994 · Sindh", "We build what *lasts.*", "Schools, hospitals, warehouses and bridges across Sindh since 1994.", "Request a quote"),
  "axial-robotics": t("Axial Robotics, collaborative robot arms for small factories", "trades", "forge", "chapters", "#ff7a1a", ["robot arm factory", "industrial automation"], "Collaborative robots", "A robot your team can *teach* in an afternoon.", "Axial cobots handle the repetitive work, so your people can do the skilled work.", "Book a demo"),
  // 3D and interactive
  "orrery-solar-system": t("Orrery, an interactive journey through the solar system for curious learners", "school", "nocturne", "portal", "#ffc46b", ["planets space", "sun solar flare"], "A scroll through our solar system", "From the Sun to *Neptune.*", "Eight planets, one scroll. Facts, scale and a little awe on the way.", "Begin the journey"),
  "terrarium-game-studio": t("Terrarium Games, an indie studio making cosy exploration games", "creator", "playground", "stage", "#6cc24a", ["fantasy forest magic", "nature moss forest"], "Mossling · out spring 2027", "Tiny worlds. *Big* feelings.", "A cosy exploration game about building a home and befriending forty tiny creatures.", "Wishlist now"),
  "glasswing-sculpture-configurator": t("Glasswing, a studio that hand-blows glass vases and lets you design your own", "shop", "gallery", "orbit", undefined, ["glass blowing furnace", "glass vase light"], "Hand-blown in Murano", "Designed by *you.*", "Hand-blown glass vases and sculptures, made to your shape, size and colour.", "Commission a piece"),
  "pulse-arena-esports": t("Pulse Arena 2027, an international esports tournament in Riyadh", "events", "pulse", "ticker", "#ff2e88", ["esports arena crowd lights", "gaming tournament stage"], "Riyadh · 16 teams · $2M prize pool", "Pulse *Arena* 2027.", "Sixteen teams, three days of finals and a two million dollar prize pool.", "Get tickets"),
};

export const templateOf = (id: string): PromptTemplate | undefined => TEMPLATES[id];
export const promptOf = (id: string): PromptEntry | undefined => PROMPTS.find((p) => p.id === id);

/**
 * Lays a template over a spec the AI director or the rules wrote from the template's line: the
 * prompt's brand and opening words, its look, layout and accent, and footage that fits its shot.
 */
export function applyTemplate(spec: SiteSpec, id: string): SiteSpec {
  const tpl = TEMPLATES[id];
  const entry = promptOf(id);
  if (!tpl || !entry) return spec;
  const name = entry.brand;
  const slug = name.toLowerCase().normalize("NFD").replace(/[^a-z0-9]+/g, "") || "studio";
  return {
    ...spec,
    kind: tpl.kind,
    business: tpl.business,
    direction: tpl.direction,
    layout: tpl.layout,
    accent: tpl.accent,
    template: id,
    clips: tpl.clips,
    brand: { ...spec.brand, name },
    nav: { ...spec.nav, cta: tpl.hero.cta },
    hero: { ...spec.hero, eyebrow: tpl.hero.eyebrow, title: tpl.hero.title, sub: tpl.hero.sub, cta: tpl.hero.cta },
    quote: { ...spec.quote, name },
    cta: { ...spec.cta, button: tpl.hero.cta },
    contact: { ...spec.contact, email: `hello@${slug}.com` },
    media: { ...spec.media, hero: { kind: "shader", preset: DIRECTIONS[tpl.direction].backdrop } },
  };
}
