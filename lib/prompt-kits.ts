// The parts the prompt writer (lib/prompt-film-writer.ts) builds the sections after the film from,
// per library folder: a choice of signature moments and the sections that kind of business needs. Our own rules, no AI service: the writer picks from these by the idea's words
// and a hash of the idea, and fills in the brand, city, services and copy from engine/brief.ts.
// Every entry is original and in the shape of the library prompts (prompts/).

/** What the writer knows when it fills a kit in. */
export interface KitCtx {
  name: string;
  city: string;
  services: string[];
  steps: string[];
  cta: string;
  money: (n: number) => string;
}

export interface Signature {
  label: string;
  tags: string;
  lines: (c: KitCtx) => string[];
}

export interface Section {
  label: string;
  lines: (c: KitCtx) => string[];
}

export interface Kit {
  signatures: Signature[];
  /** Sections this kind of business always has, after the signature. */
  sections: Section[];
}

const list = (xs: string[]) => xs.map((x) => `"${x}"`).join(", ");

const PINNED_ROWS: Signature = {
  label: "SERVICES (signature)",
  tags: "pinned rows, sticky picture",
  lines: (c) => [
    `A pinned section 300vh tall: the left column lists ${list(c.services)} as large rows (48px) with index numbers 01 to 0${c.services.length}; the right column is a sticky picture that changes as each row reaches the middle of the screen, with a vertical clip-path wipe (inset(100% 0 0 0) to inset(0)) over 0.7s.`,
    `The active row expands to show two sentences about it and a "${c.cta}" link; the others dim to 35% opacity. Hovering a row slides it 16px right and turns its number to the accent colour.`,
  ],
};

export const KITS: Record<string, Kit> = {
  portfolio: {
    signatures: [
      {
        label: "SELECTED WORK (signature)",
        tags: "cursor preview, case rows",
        lines: (c) => [
          `A list of four projects as full-width rows: client name at clamp(40px, 6vw, 88px), the year and the discipline (${list(c.services.slice(0, 3))}) in small caps on the right.`,
          "Hovering a row shows a 420x300 preview card that follows the cursor with lerp 0.12, tilting up to 6 degrees with the cursor's speed, and plays a muted loop of the project. The other rows fade to 30%.",
          "Clicking a row expands it in place (layout animation, 0.6s) into a short case study: the brief, three images in a 2:1:1 grid, and one number that mattered.",
        ],
      },
      {
        label: "WORK WALL (signature)",
        tags: "draggable canvas, inertia",
        lines: () => [
          "An infinite draggable canvas of 18 project tiles in a loose masonry grid that wraps in both directions. Drag with inertia (friction 0.92); the wheel also pans it.",
          "Tiles scale 0.94 to 1 as they near the centre of the screen and the one nearest the centre shows its title in a small label under it.",
          "Clicking a tile flies it to full screen with a shared-layout animation (0.7s) and opens its case study over the canvas.",
        ],
      },
      {
        label: "THE PROCESS (signature)",
        tags: "pinned story, scrubbed sketches",
        lines: (c) => [
          `A pinned section that tells one project in ${c.steps.length} stages (${list(c.steps)}). Each stage swaps the picture on the right (sketch, wireframe, prototype, final) with a crossfade while its caption rises on the left.`,
          "A thin progress line on the left edge fills as the stages pass, and the stage number counts up in the accent font.",
        ],
      },
    ],
    sections: [
      { label: "ABOUT", lines: (c) => [`A portrait on the left with a slow 8% parallax, and on the right a short first-person bio in 22px${c.city ? `, based in ${c.city}` : ""}, the tools and clients as a two-column list, and an availability line with a pulsing green dot ("Taking on two projects from next month").`] },
      { label: "RECOGNITION", lines: () => ["A table of awards and talks with the year, the name and the place, each row drawing its top border from left to right as it enters."] },
    ],
  },
  "saas-tech": {
    signatures: [
      {
        label: "PRODUCT TOUR (signature)",
        tags: "pinned product, feature callouts",
        lines: (c) => [
          `A pinned 400vh section with a large product window in the centre (rounded 16px, a soft shadow and a 1px border). As the reader scrolls, it walks through ${list(c.services)}: the window's contents crossfade to each screen, and a callout with a short line points at the part that matters.`,
          "A segmented control above the window shows where the tour is and jumps to a step when clicked (smooth-scrolling to its point in the pin).",
        ],
      },
      {
        label: "LIVE DEMO (signature)",
        tags: "interactive demo, typed input",
        lines: (c) => [
          `A working mini demo inside the page: a text field the visitor can type in (placeholder: "Try: ${c.services[0]?.toLowerCase() ?? "a quick test"}"), and an answer panel that fills in step by step with a typing effect, small status chips and a final result card that springs in.`,
          "Three suggestion chips under the field fill it in when clicked. Everything runs on canned data in a JSON file, no back end.",
        ],
      },
      {
        label: "BENTO FEATURES (signature)",
        tags: "bento grid, micro-animations",
        lines: (c) => [
          `A bento grid of six cards (two wide, four square) for ${list(c.services)} and more. Each card holds its own looping micro-animation: a chart drawing itself, toggles flipping, a list reordering, cursors moving, a notification stack.`,
          "The cards tilt toward the cursor up to 4 degrees and light their border where the cursor is (a radial gradient mask following the pointer).",
        ],
      },
    ],
    sections: [
      { label: "LOGOS", lines: () => ["A row of eight customer wordmarks in muted ink, scrolling slowly sideways with faded edges; hovering pauses it and brings the logo to full ink."] },
      {
        label: "PRICING",
        lines: (c) => [`Three tiers (Starter ${c.money(0)}, Team ${c.money(29)} per seat a month, Scale "Let's talk") with a monthly/yearly switch that slides a pill and counts the prices to their new value. The middle tier is lifted 12px with an accent border and a "Most teams pick this" tag.`],
      },
    ],
  },
  "ai-products": {
    signatures: [
      {
        label: "THE MODEL AT WORK (signature)",
        tags: "streaming answer, reasoning steps",
        lines: (c) => [
          `A chat window that plays a scripted session when it scrolls into view: a question about ${c.services[0]?.toLowerCase() ?? "the product"}, then the answer streaming in word by word, with collapsible "thinking" steps and source chips that pop in with a spring.`,
          "A replay button and three other example questions let the visitor run it again. All scripted in JSON.",
        ],
      },
      {
        label: "HOW IT THINKS (signature)",
        tags: "node graph, scroll-drawn",
        lines: (c) => [
          `A node graph that draws itself as the reader scrolls: the input on the left, ${list(c.steps)} as glowing nodes in the middle, the answer on the right. SVG paths stroke in with pathLength, and a small light pulse runs along each edge.`,
          "Hovering a node shows a card with one sentence about that step.",
        ],
      },
    ],
    sections: [
      { label: "USE CASES", lines: (c) => [`Tabs for ${list(c.services)}; each shows a short example prompt and its output in a card, with a crossfade between tabs.`] },
      { label: "TRUST", lines: () => ["Three columns: privacy, accuracy, control. Each has a small animated icon (a lock closing, a check drawing, a slider moving) and two sentences."] },
    ],
  },
  "restaurant-food": {
    signatures: [
      {
        label: "THE MENU (signature)",
        tags: "menu hover images, tabs",
        lines: (c) => [
          `Category tabs (${list(c.services.slice(0, 4))}). Under them the dishes as rows: the name in the display font at 32px, a one-line description and the price right-aligned, with a dotted leader between.`,
          `Hovering a dish shows its photo in a circle that follows the cursor (lerp 0.14), scaling from 0 with a spring. Example prices: ${c.money(12)}, ${c.money(18)}, ${c.money(9)}.`,
          "Switching tabs crossfades the list with a 0.04s stagger.",
        ],
      },
      {
        label: "FROM THE KITCHEN (signature)",
        tags: "scroll-scrubbed video, pinned",
        lines: () => [
          "A pinned section where scroll scrubs a short video of one dish being made, frame by frame (an image sequence of 120 frames drawn on a canvas).",
          "Three captions appear at set points (the raw ingredient, the fire, the plate), each rising from a mask, and the dish name lands at the end in the accent font.",
        ],
      },
    ],
    sections: [
      { label: "THE ROOM", lines: () => ["A horizontal strip of five photos of the room and the people in it, drifting left at a different speed from the scroll for depth."] },
      { label: "RESERVATIONS", lines: (c) => [`A booking card: a date picker, time chips (7:00 to 10:30, unavailable ones struck through), a guests stepper (1 to 12), name and phone. Submitting shows an animated check and "See you soon. Table for 4, Saturday 8:30pm${c.city ? `, ${c.city}` : ""}."`] },
    ],
  },
  "real-estate": {
    signatures: [
      {
        label: "THE RESIDENCES (signature)",
        tags: "interactive floor picker, pinned",
        lines: () => [
          "An SVG elevation of the building; hovering a floor band lights it in the accent colour and shows a card with its homes, sizes and starting price.",
          "Clicking opens a floor plan drawer with the rooms outlined; hovering a room shows its size, and a toggle switches between the plan and a photo of the finished room.",
        ],
      },
      {
        label: "A DAY HERE (signature)",
        tags: "time of day, scrubbed light",
        lines: () => [
          "A pinned section where scroll moves the time of day from 7am to 11pm over one photo of the main room: a canvas grades it from cool morning to warm evening to night, and the clock in the corner turns.",
          "Captions at four times say what the room is like then.",
        ],
      },
    ],
    sections: [
      { label: "LOCATION", lines: (c) => [`A stylised map${c.city ? ` of ${c.city}` : ""} with the building as a pulsing pin; lines draw out to five places nearby with walking or driving times.`] },
      { label: "ENQUIRE", lines: () => ["A form for a private viewing (name, phone, home type, preferred day) with a calm success state, and the sales gallery address and hours."] },
    ],
  },
  "ecommerce-fashion": {
    signatures: [
      {
        label: "THE COLLECTION (signature)",
        tags: "product grid, quick view",
        lines: (c) => [
          `A product grid of eight items (names from ${list(c.services.slice(0, 3))} and more, prices like ${c.money(45)} and ${c.money(120)}). Hovering a card swaps to a second photo with a 0.4s crossfade and shows size chips.`,
          "Quick add puts the item in a slide-out cart drawer with a fly-to-cart animation of its thumbnail; the cart count bumps with a spring.",
        ],
      },
      {
        label: "THE PRODUCT (signature)",
        tags: "pinned product, exploded view",
        lines: () => [
          "A pinned section with the hero product in the centre. Scroll turns it 360 degrees (an image sequence of 72 frames) and pauses at three angles where callouts about its materials and details draw in with leader lines.",
          "A colour picker under it swaps the sequence and tints the page background softly to match.",
        ],
      },
    ],
    sections: [
      { label: "LOOKBOOK", lines: () => ["A horizontal scrolling lookbook of six full-height photos, each with a small 'Shop the look' hotspot that opens the products in a popover."] },
      { label: "NEWSLETTER", lines: () => ["A full-width band with one line and an email field that turns into a check and 'You're in' on submit."] },
    ],
  },
  "agency-creative": {
    signatures: [
      {
        label: "THE WORK (signature)",
        tags: "full-screen case stack, sticky cards",
        lines: () => [
          "Case studies as full-screen cards that stack: each pins, then the next slides up over it while the one below scales to 0.92 and darkens.",
          "Each card has the client, the brief in one line, two results as large numbers and a 'See the case' button with a magnetic pull.",
        ],
      },
      {
        label: "WHAT WE DO (signature)",
        tags: "kinetic type, hover reveal",
        lines: (c) => [
          `${list(c.services)} set as giant words (clamp(64px, 11vw, 180px)) one per line. Hovering a word fills it from outline to solid left to right and opens a strip of three project thumbnails under it.`,
        ],
      },
    ],
    sections: [
      { label: "CLIENTS", lines: () => ["A grid of twelve client wordmarks that light up in turn, and a short line about who you work with."] },
      { label: "TEAM", lines: () => ["Portraits in a row that turn from black and white to colour on hover, with names and roles sliding up from the bottom."] },
    ],
  },
  "finance-crypto": {
    signatures: [
      {
        label: "SEE IT GROW (signature)",
        tags: "interactive calculator, animated chart",
        lines: (c) => [
          `A calculator: sliders for the monthly amount (${c.money(100)} to ${c.money(5000)}) and the years (1 to 30). A chart redraws with a spring as they move, and the final figure counts to its new value.`,
          "A note under it says the numbers are illustrative.",
        ],
      },
      {
        label: "HOW YOUR MONEY MOVES (signature)",
        tags: "pinned flow, scroll-drawn",
        lines: (c) => [`A pinned flow diagram: ${list(c.steps)} as cards along a path that draws as the reader scrolls, with a coin travelling along it and each card lighting as it passes.`],
      },
    ],
    sections: [
      { label: "SECURITY", lines: () => ["Four cards about how money is kept safe, each with an animated icon and one plain sentence, and a line of regulator and partner names."] },
      { label: "RATES", lines: () => ["A small table of current rates or fees, with each value counting up once when visible."] },
    ],
  },
  "health-wellness": {
    signatures: [
      {
        label: "YOUR VISIT (signature)",
        tags: "pinned steps, calm",
        lines: (c) => [
          `A pinned walkthrough of a first visit in ${c.steps.length} steps (${list(c.steps)}). Each step has a photo that crossfades in on the right and a short reassuring line on the left; a soft progress ring fills as they pass.`,
        ],
      },
      {
        label: "BOOK IN THREE TAPS (signature)",
        tags: "booking flow, animated states",
        lines: (c) => [
          `An inline booking widget: choose a treatment (${list(c.services.slice(0, 3))}), a day from a seven-day strip, then a time chip. Each step slides the next in from the right; the summary card fills as choices are made.`,
          "Confirming plays a gentle check and shows the booking in words.",
        ],
      },
    ],
    sections: [
      { label: "THE TEAM", lines: () => ["Cards for three practitioners with a portrait, their focus, and a 'Book with them' link; the portrait zooms 4% on hover."] },
      { label: "PRICES", lines: (c) => [`A clear price list for ${list(c.services)} with prices like ${c.money(40)} and ${c.money(85)}, and a note about payment and insurance.`] },
    ],
  },
  "travel-hospitality": {
    signatures: [
      {
        label: "THE ROOMS (signature)",
        tags: "horizontal gallery, drag",
        lines: (c) => [
          `A horizontal, draggable row of room cards, each a tall photo with the room's name, size and nightly price (from ${c.money(140)}). The card in the centre is full size; the others are 0.88 and dimmed.`,
          "Clicking a card opens a full-screen gallery with a shared-layout animation.",
        ],
      },
      {
        label: "A DAY HERE (signature)",
        tags: "pinned timeline, time of day",
        lines: () => [
          "A pinned day in five moments (sunrise, breakfast, the water, dinner, the stars): the background photo crossfades and the light grades from cool to warm to night as the reader scrolls, with a small sun or moon moving along an arc.",
        ],
      },
    ],
    sections: [
      { label: "GETTING HERE", lines: (c) => [`A map with a dotted route drawing from the nearest airport${c.city ? ` to ${c.city}` : ""}, and travel times by car and by train.`] },
      { label: "BOOK", lines: () => ["A date range picker with guests, showing nights and the total as dates are chosen, and a 'Check availability' button."] },
    ],
  },
  "automotive-industry": {
    signatures: [
      {
        label: "UNDER THE SKIN (signature)",
        tags: "exploded view, pinned",
        lines: () => [
          "A pinned section where the machine pulls apart into its main parts as the reader scrolls (an image sequence or a three.js model with parts moving along their axes), with labelled callouts for each part.",
          "Scrolling on puts it back together and the spec numbers count up beside it.",
        ],
      },
      {
        label: "BUILD YOURS (signature)",
        tags: "configurator, live price",
        lines: (c) => [
          `A configurator: colour swatches, three trims and two extras. The picture swaps with a crossfade, and the price counts to its new total (from ${c.money(38000)}).`,
          "A summary card follows the choices and offers a test drive or a quote.",
        ],
      },
    ],
    sections: [
      { label: "SPECS", lines: () => ["A spec table with large counting numbers (range, power, time, capacity), each with a thin bar that fills to its value."] },
      { label: "BOOK A VISIT", lines: (c) => [`A short form to book a visit, a demo or a quote, with the nearest location${c.city ? ` in ${c.city}` : ""} and its hours.`] },
    ],
  },
  "3d-interactive": {
    signatures: [
      {
        label: "THE SCENE (signature)",
        tags: "three.js, scroll camera",
        lines: (c) => [
          `A full-screen three.js scene (React Three Fiber, drei) pinned behind the page. Scroll moves the camera along a spline through ${c.steps.length} stops (${list(c.steps)}); at each stop a glass card with the step's words slides in.`,
          "Objects in the scene react to the cursor (they turn to face it, up to 12 degrees) and to scroll velocity (a slight stretch).",
        ],
      },
      {
        label: "PLAY WITH IT (signature)",
        tags: "physics, drag",
        lines: (c) => [
          `A playground: ${list(c.services)} as soft 3D tokens that fall into the frame with physics (rapier or cannon), which the visitor can drag and throw. Clicking one opens its card.`,
        ],
      },
    ],
    sections: [
      { label: "HOW IT'S MADE", lines: () => ["Three cards about the craft, each with a small looping 3D detail (a wireframe turning into a solid, a material swatch, a light rig)."] },
      { label: "FALLBACK", lines: () => ["Without WebGL or with reduced motion, show a still render with the same words."] },
    ],
  },
};

/** The fallback kit for a folder with no kit. */
export const DEFAULT_KIT: Kit = { ...KITS["saas-tech"], signatures: [PINNED_ROWS, ...KITS["saas-tech"].signatures] };

/** Sections the idea asks for by its words, with what to look for. */
export const INTENTS: { id: string; test: RegExp; section: Section }[] = [
  {
    id: "booking",
    test: /\b(book|booking|bookings|reserve|reservation|reservations|appointment|appointments|schedule)\b/i,
    section: { label: "BOOKING", lines: (c) => [`An inline booking card: a seven-day strip, time chips, a guests or service picker (${list(c.services.slice(0, 3))}), name and phone. Each choice slides the next step in; confirming shows a check and the booking in words.`] },
  },
  {
    id: "menu",
    test: /\b(menu|dishes|drinks|coffee|cocktails)\b/i,
    section: { label: "MENU", lines: (c) => [`The menu as rows with a dotted leader to the price (${c.money(6)} to ${c.money(24)}), grouped under small tabs, with a photo that follows the cursor on hover.`] },
  },
  {
    id: "shop",
    test: /\b(shop|store|buy|sell|cart|checkout|products|ecommerce|e-commerce)\b/i,
    section: { label: "SHOP", lines: (c) => [`A grid of six products with prices (${c.money(25)} to ${c.money(140)}), a hover photo swap, quick add, and a slide-out cart drawer with quantities and a total that counts.`] },
  },
  {
    id: "pricing",
    test: /\b(pricing|price|prices|plans|subscription|membership|packages)\b/i,
    section: { label: "PRICING", lines: (c) => [`Three plans (${c.money(19)}, ${c.money(49)}, ${c.money(99)} a month) with a monthly/yearly switch that counts the prices to their new value; the middle plan is lifted with an accent border.`] },
  },
  {
    id: "gallery",
    test: /\b(gallery|photos|photography|portfolio|work|projects|lookbook)\b/i,
    section: { label: "GALLERY", lines: () => ["A masonry gallery of nine photos that reveal with a clip-path wipe as they enter, and a full-screen lightbox with swipe and arrow keys."] },
  },
  {
    id: "team",
    test: /\b(team|staff|doctors|chefs|teachers|coaches|people|founders)\b/i,
    section: { label: "TEAM", lines: () => ["Portrait cards for four people with their names and roles; the portrait shifts from black and white to colour on hover and a short line slides up."] },
  },
  {
    id: "map",
    test: /\b(location|locations|map|visit us|find us|branches|address)\b/i,
    section: { label: "LOCATION", lines: (c) => [`A stylised map${c.city ? ` of ${c.city}` : ""} with a pulsing pin, the address, opening hours and a "Get directions" link.`] },
  },
  {
    id: "blog",
    test: /\b(blog|journal|news|articles|stories|insights)\b/i,
    section: { label: "JOURNAL", lines: () => ["Three latest articles as cards with an image that zooms 4% on hover, the date, the read time and the title."] },
  },
  {
    id: "events",
    test: /\b(events|event|tickets|workshop|workshops|classes|courses)\b/i,
    section: { label: "WHAT'S ON", lines: () => ["A list of upcoming dates as rows (day, title, time, seats left) with a countdown to the next one, flipping its digits."] },
  },
];

/** Style words in an idea, and what each asks of the design. */
export const STYLES: { test: RegExp; tag: string; light?: boolean; note: string }[] = [
  { test: /\b(dark|night|moody|black|noir)\b/i, tag: "dark", light: false, note: "Keep it dark: near-black background, light ink." },
  { test: /\b(light|bright|white|airy|clean)\b/i, tag: "light", light: true, note: "Keep it light: warm white background, dark ink, lots of air." },
  { test: /\b(minimal|minimalist|simple|quiet|calm)\b/i, tag: "minimal", note: "Minimal: one accent, generous white space, no decoration that does not carry meaning." },
  { test: /\b(luxury|luxurious|premium|elegant|high-end|exclusive)\b/i, tag: "luxury", note: "Luxury: a refined serif for headings, slow motion (1.2s reveals), thin gold or champagne lines." },
  { test: /\b(playful|fun|colorful|colourful|friendly|kids|bubbly)\b/i, tag: "playful", light: true, note: "Playful: rounded shapes (24px radius), bright colours, springy motion (stiffness 260, damping 18)." },
  { test: /\b(brutal|brutalist|raw|bold|loud)\b/i, tag: "brutalist", note: "Bold: heavy grotesk type, hard 2px borders, no shadows, snappy motion (0.3s)." },
  { test: /\b(retro|vintage|nostalgic|70s|80s|90s|y2k)\b/i, tag: "retro", note: "Retro: a period display face, warm faded colours, grain at 8% and slightly rounded corners." },
  { test: /\b(neon|cyber|cyberpunk|futuristic|sci-fi|glow)\b/i, tag: "neon", light: false, note: "Neon: a black background, one or two glowing accents with soft text-shadow glow, scanline texture at 4%." },
  { test: /\b(organic|natural|earthy|botanical|green|eco)\b/i, tag: "organic", note: "Organic: earthy colours, soft curved section edges, slow drifting motion." },
  { test: /\b(editorial|magazine|typographic)\b/i, tag: "editorial", note: "Editorial: a large serif, column grids, drop caps and small captions, like a printed magazine." },
  { test: /\b(glass|glassmorphism|frosted)\b/i, tag: "glass", note: "Glass: frosted panels (backdrop-blur 16px, white at 8%) over the moving background." },
  { test: /\b(3d|three\.js|webgl)\b/i, tag: "3d", note: "3D: add three.js with React Three Fiber and drei for the hero and the signature." },
];

/** Colour words in an idea, as the accent they ask for. */
export const COLOURS: Record<string, string> = {
  red: "#E5484D", crimson: "#C21F3A", orange: "#F2711C", amber: "#F5A524", gold: "#C9A24A", yellow: "#F5C518", lime: "#9BE15D", green: "#2E9E6A",
  emerald: "#10B981", teal: "#14B8A6", turquoise: "#2EC4B6", cyan: "#22D3EE", blue: "#2D6BFF", navy: "#1E3A8A", indigo: "#5B5BF7", violet: "#7C5CFF",
  purple: "#8B5CF6", lilac: "#B79CED", pink: "#EC4899", rose: "#F43F5E", coral: "#FF6B5B", peach: "#FFB38A", brown: "#8A5A3B", copper: "#B8733C",
  silver: "#B8BCC4", sage: "#8FA98A", olive: "#7A8B3A", burgundy: "#7A1F3D", mint: "#7FE0C0",
};

/** The currency for a city or country named in the idea. */
export function moneyFor(idea: string): (n: number) => string {
  const s = idea.toLowerCase();
  const fmt = (sym: string, rate: number, after = false) => (n: number) => {
    if (n === 0) return "Free";
    // A price a shop would print: whole units, then 5s, 10s, 50s and 100s as it grows.
    const raw = n * rate;
    const step = raw < 20 ? 1 : raw < 100 ? 5 : raw < 1000 ? 10 : raw < 10000 ? 50 : 100;
    const v = Math.max(step, Math.round(raw / step) * step);
    const t = v.toLocaleString("en-US");
    return after ? `${t} ${sym}` : `${sym}${t}`;
  };
  if (/\b(lahore|karachi|islamabad|pakistan|rawalpindi|faisalabad|multan|peshawar)\b/.test(s)) return fmt("Rs ", 280);
  if (/\b(dubai|abu dhabi|sharjah|uae)\b/.test(s)) return fmt("AED", 3.7, true);
  if (/\b(riyadh|jeddah|saudi)\b/.test(s)) return fmt("SAR", 3.75, true);
  if (/\b(doha|qatar)\b/.test(s)) return fmt("QAR", 3.64, true);
  if (/\b(mumbai|delhi|bangalore|bengaluru|india|chennai|hyderabad|kolkata|pune|goa)\b/.test(s)) return fmt("₹", 84);
  if (/\b(london|manchester|uk|england|scotland|wales|britain|edinburgh|glasgow|bristol|leeds|(?<!new )york|brighton|liverpool|birmingham|oxford|cambridge|cardiff|belfast|newcastle|nottingham|sheffield)\b/.test(s)) return fmt("£", 0.8);
  if (/\b(paris|lyon|marseille|berlin|hamburg|munich|frankfurt|cologne|madrid|barcelona|seville|valencia|rome|milan|florence|venice|naples|lisbon|porto|amsterdam|rotterdam|brussels|vienna|dublin|athens|helsinki|europe|france|germany|italy|spain|portugal|netherlands|belgium|austria|ireland|greece|finland)\b/.test(s)) return fmt("€", 0.92);
  if (/\b(toronto|vancouver|montreal|calgary|ottawa|canada)\b/.test(s)) return fmt("C$", 1.37);
  if (/\b(sydney|melbourne|brisbane|perth|adelaide|australia)\b/.test(s)) return fmt("A$", 1.5);
  if (/\b(singapore)\b/.test(s)) return fmt("S$", 1.35);
  if (/\b(istanbul|ankara|izmir|turkey|türkiye)\b/.test(s)) return fmt("₺", 34);
  if (/\b(lagos|abuja|nigeria)\b/.test(s)) return fmt("₦", 1500);
  if (/\b(nairobi|kenya)\b/.test(s)) return fmt("KSh ", 130);
  if (/\b(cape town|johannesburg|durban|south africa)\b/.test(s)) return fmt("R", 18);
  if (/\b(tokyo|osaka|kyoto|japan)\b/.test(s)) return fmt("¥", 150);
  return fmt("$", 1);
}
