import type { Item, SiteSpec } from "./types";

// The 3D explorer section's words (engine/sections.ts "explore", runtime/explore.ts): a heading,
// a sentence and three named parts of the site's 3D subject, each with one line. The parts match
// the numbered pins on the subject (runtime/forms.ts `spot: 1 | 2 | 3`), in that order. The lines
// describe what each part is for, never facts about the business (materials, awards, prices) the
// person did not give: they are the person's to edit, in place, like every other word.

type Spot = [string, string];

/** Each film subject's three parts (lib/prompt-films.ts ids). */
export const SPOTS: Record<string, [Spot, Spot, Spot]> = {
  juice: [
    ["The juice", "Pressed from whole fruit, bottled the same day it is made."],
    ["The bottle", "Clear glass, so you see exactly what you are drinking."],
    ["The cap", "Sealed tight on the way to you, cracked open when you are ready."],
  ],
  coffee: [
    ["The pour", "Pulled to order: a short, dark shot with a crema on top."],
    ["The cup", "Thick ceramic that holds the heat for the whole cup."],
    ["The saucer", "Room for a spoon, a biscuit and a slow morning."],
  ],
  tea: [
    ["The cup of tea", "Whisked or steeped to order, the colour of the leaf it comes from."],
    ["The bowl", "Wide and warm in both hands, made for sipping slowly."],
    ["The tray", "Everything served together, the way tea should be."],
  ],
  cocktail: [
    ["The pour", "Built to order and stirred until it is just right."],
    ["The ice", "Big, clear cubes that keep it cold without watering it down."],
    ["The garnish", "A last twist on top, for the nose as much as the eye."],
  ],
  honey: [
    ["The honey", "Spun straight from the comb, thick and golden."],
    ["The jar", "Glass, so the colour of each batch shows through."],
    ["The dipper", "Made for a slow drizzle over toast, tea or yoghurt."],
  ],
  skincare: [
    ["The serum", "A few drops a day, pressed into clean skin."],
    ["The bottle", "Tinted glass keeps the light out and the formula fresh."],
    ["The dropper", "Just the right amount, every time, nothing wasted."],
  ],
  candle: [
    ["The flame", "A steady, even burn from the first light to the last."],
    ["The wax", "Poured by hand and left to set slowly."],
    ["The lid", "Keeps the scent in between evenings, and dust out."],
  ],
  dessert: [
    ["The glaze", "Poured warm and left to set to a mirror shine."],
    ["The cream", "Whipped light and spread between every layer."],
    ["The sponge", "Baked the same morning, soft all the way through."],
  ],
  bakery: [
    ["The crust", "Baked dark and crackling, with a soft crumb inside."],
    ["The score", "Cut by hand before the oven, so it opens up as it rises."],
    ["The rolls", "Small loaves from the same dough, for the table or the road."],
  ],
  pizza: [
    ["The crust", "Stretched by hand and blistered in a very hot oven."],
    ["The sauce", "Simple tomato, spread thin so the base stays crisp."],
    ["The cheese", "Torn over the top and melted in the last minute."],
  ],
  burger: [
    ["The patty", "Pressed fresh and seared hard on the grill."],
    ["The cheese", "Laid on while it is still hot, so it melts over the edge."],
    ["The bun", "Soft, toasted on the inside and strong enough to hold it all."],
  ],
  sushi: [
    ["The fish", "Sliced to order, laid over the rice by hand."],
    ["The rice", "Seasoned and shaped while still warm."],
    ["The nori", "A crisp band that holds every piece together."],
  ],
  hotel: [
    ["The linen", "Pressed, folded and waiting in the room."],
    ["The welcome", "A small touch on the pillow, the first night and every night."],
    ["The turn-down", "Made up fresh while you are out for dinner."],
  ],
  sneaker: [
    ["The outsole", "Where every step starts: grip under the ball and the heel."],
    ["The upper", "Shaped round the foot, soft where it bends."],
    ["The heel tab", "Pull it on in one move, and it holds the heel in place."],
  ],
  fashion: [
    ["The cut", "Drawn, cut and sewn to sit well and move with you."],
    ["The collar", "Shaped to keep its line, buttoned or open."],
    ["The hanger", "Every piece arrives ready to hang, never folded flat."],
  ],
  dental: [
    ["The crown", "The part you see: checked, cleaned and polished."],
    ["The roots", "The part you don't, looked after just as carefully."],
    ["The care", "Gentle hands and clear answers, from the first visit on."],
  ],
  fitness: [
    ["The grip", "Where the work starts: hold it firm and move with control."],
    ["The weight", "Heavy enough to count, the right size for you."],
    ["The rhythm", "Each session builds on the last, at a pace you can keep."],
  ],
  health: [
    ["The leaf", "Calm, natural care that starts with listening."],
    ["The drops", "Small, steady steps that add up over time."],
    ["The roots", "Care that treats the cause, not just how it shows."],
  ],
  car: [
    ["The tyre", "The only part that touches the road, so it gets the most care."],
    ["The hub", "Where the power meets the wheel."],
    ["The brakes", "Stopping matters as much as going: checked every time."],
  ],
  property: [
    ["The roof", "Open sky and views across the city, shared by every home."],
    ["The glass", "Floor-to-ceiling windows that let the day all the way in."],
    ["The ground floor", "A front door, a lobby and a welcome when you get home."],
  ],
  ai: [
    ["The core", "Where your question is understood and the answer is found."],
    ["The shell", "Your data stays inside it, private by default."],
    ["The orbits", "Everything it connects to, kept in one place."],
  ],
  tech: [
    ["The screen", "Everything you need on one clear view."],
    ["The insides", "Fast where it matters, quiet when it doesn't."],
    ["The body", "Built to be carried every day and last for years."],
  ],
  finance: [
    ["The top of the stack", "What you have today, in plain numbers."],
    ["The middle", "What it is doing for you while you get on with life."],
    ["The base", "A plan that starts from where you are now."],
  ],
  pets: [
    ["The food", "Measured portions for the pet you have."],
    ["The bowl", "Easy to clean, hard to tip over."],
    ["The ball", "Because every good day ends with a game."],
  ],
  education: [
    ["The pages", "Lessons written clearly, one idea at a time."],
    ["The cover", "Open it anywhere and pick up where you left off."],
    ["The spine", "A course that holds together from start to finish."],
  ],
  music: [
    ["The record", "Pressed to play loud, start to finish."],
    ["The label", "Every side marked, every track in its place."],
    ["The sleeve", "Art you want on the wall as much as on the shelf."],
  ],
  photo: [
    ["The lens", "Where every picture starts: sharp, honest light."],
    ["The body", "Steady in the hand on long days and late nights."],
    ["The controls", "Everything set by feel, so the moment is never missed."],
  ],
  construction: [
    ["The frame", "Steel and timber set true before anything else goes up."],
    ["The walls", "Laid course by course and checked as they rise."],
    ["The footings", "The part nobody sees and everything stands on."],
  ],
  flowers: [
    ["The blooms", "Picked at their best and arranged the same day."],
    ["The stems", "Cut long and clean, so they last in the vase."],
    ["The vase", "Clear glass that lets the whole stem show."],
  ],
};

const TITLES = ["Every part, *up close*.", "Take a *closer look*.", "Turn it round. *Open it up.*"];

/** The explorer's words for a site: its own when it has them, else made from its subject (or,
 * for a subject with no named parts, its first three services), so sites saved before the explorer
 * existed get one too. */
export function exploreOf(s: SiteSpec): NonNullable<SiteSpec["explore"]> {
  if (s.explore?.spots?.length) return s.explore;
  const named = s.studio ? SPOTS[s.studio] : undefined;
  const spots: Item[] = named
    ? named.map(([title, body]) => ({ title, body }))
    : s.features.items.slice(0, 3).map((x) => ({ title: x.title, body: x.body }));
  const brand = s.brand.name.replace(/\*/g, "");
  return {
    kicker: "In 3D",
    title: TITLES[Math.abs(s.seed) % TITLES.length],
    sub: s.model ? `${brand}, in 3D. Turn it round, look closer and open it up.` : `${brand}, in 3D. Turn it round, look closer and see what each part does.`,
    spots,
    colors: s.explore?.colors ?? [],
  };
}

const hexOk = (h: string) => /^#[0-9a-f]{6}$/i.test(h);

function hsl(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16);
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => v / 255);
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  const h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h * 60, s, l];
}

function hex([h, s, l]: [number, number, number]): string {
  const f = (n: number) => {
    const k = (n + h / 30) % 12;
    const a = s * Math.min(l, 1 - l);
    return Math.round((l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1))) * 255)
      .toString(16)
      .padStart(2, "0");
  };
  return "#" + f(0) + f(8) + f(4);
}

/** Colourways for the painted parts: the site's own first, then a deep shade, a pale one and a
 * contrasting hue, all from the site's accent so they sit with the page. */
export function colorways(accent: string): string[] {
  if (!hexOk(accent)) return [];
  const [h, s, l] = hsl(accent);
  const sat = Math.max(0.35, Math.min(0.75, s));
  return [accent, hex([h, Math.min(0.5, sat), 0.16]), hex([(h + 25) % 360, 0.25, 0.88]), hex([(h + 165) % 360, sat, Math.max(0.38, Math.min(0.58, l))])];
}
