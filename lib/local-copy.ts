import type { Item, Scene, SiteSpec, Stat } from "@/engine/types";

// The local AI's part of "Build with my computer": a language model on the person's own machine
// (Ollama, LM Studio, llama.cpp) rewrites every word of the site our rules drafted, and sharpens
// the film's shot list, as one JSON object in a fixed shape. It never writes page code: our engine
// keeps the layout, motion and editing, so a small local model only has to write well.

/** The JSON the model must return (also sent as its output schema). */
export const COPY_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["brand", "nav", "hero", "scenes", "price", "stats", "marquee", "intro", "features", "process", "quote", "faq", "cta", "shoot"],
  properties: {
    brand: { type: "object", additionalProperties: false, required: ["name", "tagline"], properties: { name: { type: "string" }, tagline: { type: "string" } } },
    nav: { type: "object", additionalProperties: false, required: ["links", "cta"], properties: { links: { type: "array", items: { type: "string" }, minItems: 3, maxItems: 3 }, cta: { type: "string" } } },
    hero: { type: "object", additionalProperties: false, required: ["eyebrow", "cta", "cta2"], properties: { eyebrow: { type: "string" }, cta: { type: "string" }, cta2: { type: "string" } } },
    scenes: {
      type: "array",
      minItems: 3,
      maxItems: 3,
      items: { type: "object", additionalProperties: false, required: ["name", "title", "sub"], properties: { name: { type: "string" }, title: { type: "string" }, sub: { type: "string" } } },
    },
    price: { type: "string" },
    stats: { type: "array", minItems: 3, maxItems: 3, items: { type: "object", additionalProperties: false, required: ["value", "label"], properties: { value: { type: "string" }, label: { type: "string" } } } },
    marquee: { type: "array", items: { type: "string" }, minItems: 4, maxItems: 8 },
    intro: { type: "object", additionalProperties: false, required: ["kicker", "title", "body"], properties: { kicker: { type: "string" }, title: { type: "string" }, body: { type: "string" } } },
    features: { type: "object", additionalProperties: false, required: ["kicker", "title", "items"], properties: { kicker: { type: "string" }, title: { type: "string" }, items: { type: "array", minItems: 3, maxItems: 6, items: { type: "object", additionalProperties: false, required: ["title", "body"], properties: { title: { type: "string" }, body: { type: "string" } } } } } },
    process: { type: "object", additionalProperties: false, required: ["kicker", "title", "steps"], properties: { kicker: { type: "string" }, title: { type: "string" }, steps: { type: "array", minItems: 3, maxItems: 4, items: { type: "object", additionalProperties: false, required: ["title", "body"], properties: { title: { type: "string" }, body: { type: "string" } } } } } },
    quote: { type: "object", additionalProperties: false, required: ["text", "role"], properties: { text: { type: "string" }, role: { type: "string" } } },
    faq: { type: "array", minItems: 3, maxItems: 6, items: { type: "object", additionalProperties: false, required: ["q", "a"], properties: { q: { type: "string" }, a: { type: "string" } } } },
    cta: { type: "object", additionalProperties: false, required: ["title", "sub", "button"], properties: { title: { type: "string" }, sub: { type: "string" }, button: { type: "string" } } },
    shoot: { type: "object", additionalProperties: false, required: ["stills", "moves"], properties: { stills: { type: "array", items: { type: "string" }, minItems: 3, maxItems: 3 }, moves: { type: "array", items: { type: "string" }, minItems: 2, maxItems: 2 } } },
  },
} as const;

export const COPY_SYSTEM = `You are the copywriter and film director of a premium website studio whose sites open on a pinned, scroll-driven film of three scenes. You write in plain, confident English: short sentences, concrete nouns, no clichés ("elevate", "unleash", "seamless", "journey", "world-class"), no lorem ipsum, no emoji.

Rules:
- Write for the business the owner describes, in its city if one is given. Use the owner's own name for the business if they gave one; otherwise keep the draft's name or invent a short, credible one.
- Never invent facts: no years in business, awards, customer counts, ratings, reviews or named people. Numbers in "stats" must be true from the page itself (how many services you list, how many steps, how many cities) or plain facts the owner stated. The quote is the brand's own promise in its own voice, never a fake review; its "role" is a short label such as "Our promise".
- Headlines: 2 to 7 words. Wrap one or two words of each headline (scene titles, intro, features, process, cta) in *stars* to set them in the accent face.
- Scene 1 introduces the brand, scene 2 shows the craft or the moment of transformation, scene 3 closes with the product or the result and a reason to act now.
- "price": keep the draft's price if it fits, write one only if the owner gave one, else "".
- "shoot": three still photographs and the two moves between them for an image and video model. Same subject, same seamless studio backdrop, same light and lens in every still; the camera never moves. Each move starts exactly on one still and ends exactly on the next. Describe only what is seen, in one sentence each, no text or logos in frame.
- Return only the JSON object, nothing else.`;

/** What the model gets: the owner's words, the draft our rules wrote and the film's shot list. */
export function copyPrompt(spec: SiteSpec): string {
  const draft = {
    brand: spec.brand,
    nav: spec.nav,
    hero: { eyebrow: spec.hero.eyebrow, cta: spec.hero.cta, cta2: spec.hero.cta2 ?? "" },
    scenes: (spec.scenes ?? []).map(({ name, title, sub }) => ({ name, title, sub })),
    price: spec.scenes?.[2]?.price ?? "",
    stats: spec.hero.stats,
    marquee: spec.marquee,
    intro: spec.intro,
    features: spec.features,
    process: spec.process,
    quote: { text: spec.quote.text, role: spec.quote.role },
    faq: spec.faq,
    cta: spec.cta,
    shoot: { stills: spec.shoot?.stills ?? [], moves: spec.shoot?.moves ?? [] },
  };
  return `The owner's brief, in their words: "${spec.query.replace(/"/g, "'")}"${spec.city ? `\nCity: ${spec.city}` : ""}

Our first draft is below. Rewrite every word so it is specific to this business and reads like a top studio wrote it, keeping the same JSON shape. Improve the shot list so the three stills and two moves show this exact business's product or service.

${JSON.stringify(draft, null, 1)}`;
}

/** The JSON object in a model's reply: thinking and code fences removed. */
export function parseCopy(text: string): unknown {
  const t = text.replace(/<think>[\s\S]*?<\/think>/gi, "").replace(/```(?:json)?/gi, "");
  const a = t.indexOf("{");
  const b = t.lastIndexOf("}");
  if (a < 0 || b <= a) throw new Error("The local model did not return JSON.");
  return JSON.parse(t.slice(a, b + 1));
}

const str = (v: unknown, max: number, fall: string) => {
  const s = typeof v === "string" ? v.replace(/\s+/g, " ").trim() : "";
  return s ? s.slice(0, max) : fall;
};
const list = <T,>(v: unknown, min: number, max: number, each: (x: Record<string, unknown>, i: number) => T, fall: T[]): T[] => {
  const xs = Array.isArray(v) ? v.filter((x) => x && typeof x === "object").slice(0, max) : [];
  return xs.length >= min ? xs.map((x, i) => each(x as Record<string, unknown>, i)) : fall;
};
const obj = (v: unknown) => (v && typeof v === "object" ? (v as Record<string, unknown>) : {});

/** The draft with the model's words laid over it. Anything missing, empty or the wrong shape keeps
 * the draft's own, so a weak or cut-off reply never breaks the page. */
export function applyCopy(spec: SiteSpec, raw: unknown): SiteSpec {
  const o = obj(raw);
  const brand = obj(o.brand);
  const nav = obj(o.nav);
  const hero = obj(o.hero);
  const name = str(brand.name, 40, spec.brand.name);
  const draftScenes = spec.scenes ?? [];
  const scenes: Scene[] = list(o.scenes, 3, 3, (x, i) => ({ name: str(x.name, 18, draftScenes[i]?.name ?? ""), title: str(x.title, 70, draftScenes[i]?.title ?? ""), sub: str(x.sub, 220, draftScenes[i]?.sub ?? "") }), draftScenes.map((x) => ({ ...x })));
  const price = typeof o.price === "string" ? o.price.trim().slice(0, 24) : (draftScenes[2]?.price ?? "");
  if (scenes[2]) {
    if (price) scenes[2].price = price;
    else delete scenes[2].price;
  }
  const stats: Stat[] = list(o.stats, 3, 3, (x, i) => ({ value: str(x.value, 8, spec.hero.stats[i]?.value ?? ""), label: str(x.label, 40, spec.hero.stats[i]?.label ?? "") }), spec.hero.stats);
  const items = (v: unknown, min: number, max: number, fall: Item[]) => list(v, min, max, (x, i) => ({ title: str(x.title, 48, fall[i]?.title ?? ""), body: str(x.body, 220, fall[i]?.body ?? "") }), fall);
  const intro = obj(o.intro);
  const features = obj(o.features);
  const process = obj(o.process);
  const quote = obj(o.quote);
  const cta = obj(o.cta);
  const shoot = obj(o.shoot);
  const stills = Array.isArray(shoot.stills) && shoot.stills.length === 3 && shoot.stills.every((x) => typeof x === "string" && x.trim()) ? (shoot.stills.map((x) => str(x, 400, "")) as [string, string, string]) : spec.shoot?.stills;
  const moves = Array.isArray(shoot.moves) && shoot.moves.length === 2 && shoot.moves.every((x) => typeof x === "string" && x.trim()) ? (shoot.moves.map((x) => str(x, 400, "")) as [string, string]) : spec.shoot?.moves;
  const links = Array.isArray(nav.links) && nav.links.length === 3 ? nav.links.map((x, i) => str(x, 18, spec.nav.links[i] ?? "")) : spec.nav.links;
  const heroCta = str(hero.cta, 28, spec.hero.cta);
  return {
    ...spec,
    brand: { name, tagline: str(brand.tagline, 60, spec.brand.tagline) },
    nav: { links, cta: str(nav.cta, 24, spec.nav.cta) },
    scenes,
    hero: { ...spec.hero, eyebrow: str(hero.eyebrow, 60, spec.hero.eyebrow), title: scenes[0]?.title ?? spec.hero.title, sub: scenes[0]?.sub ?? spec.hero.sub, cta: heroCta, cta2: str(hero.cta2, 28, spec.hero.cta2 ?? ""), stats },
    stats,
    marquee: Array.isArray(o.marquee) && o.marquee.length >= 4 ? o.marquee.slice(0, 8).map((x, i) => str(x, 32, spec.marquee[i] ?? "")).filter(Boolean) : spec.marquee,
    intro: { kicker: str(intro.kicker, 32, spec.intro.kicker), title: str(intro.title, 90, spec.intro.title), body: str(intro.body, 400, spec.intro.body) },
    features: { kicker: str(features.kicker, 32, spec.features.kicker), title: str(features.title, 90, spec.features.title), items: items(features.items, 3, 6, spec.features.items) },
    process: { kicker: str(process.kicker, 32, spec.process.kicker), title: str(process.title, 90, spec.process.title), steps: items(process.steps, 3, 4, spec.process.steps) },
    quote: { text: str(quote.text, 260, spec.quote.text), name, role: str(quote.role, 40, spec.quote.role) },
    faq: list(o.faq, 3, 6, (x, i) => ({ q: str(x.q, 120, spec.faq[i]?.q ?? ""), a: str(x.a, 320, spec.faq[i]?.a ?? "") }), spec.faq),
    cta: { title: str(cta.title, 80, spec.cta.title), sub: str(cta.sub, 200, spec.cta.sub), button: str(cta.button, 28, spec.cta.button) },
    shoot: spec.shoot && stills && moves ? { ...spec.shoot, stills, moves } : spec.shoot,
  };
}
