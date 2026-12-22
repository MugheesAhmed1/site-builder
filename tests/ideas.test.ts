import { describe, expect, it } from "vitest";
import { extractHints } from "@/lib/categories";
import { filmSite } from "@/lib/film-site";
import { readIdea } from "@/lib/prompt-film-writer";
import { moneyFor } from "@/lib/prompt-kits";
import { renamed } from "@/lib/rename";
import { ownNoun } from "@/engine/brief";
import { renderSite } from "@/engine/render";

// Ideas as people type them, and the film each should get (lib/prompt-films.ts scoreFilms).
const CORPUS: [string, string][] = [
  ["electric sports cars", "car"],
  ["A dealership for electric sports cars in Dubai", "car"],
  ["sports car rental in Miami", "car"],
  ["A sports nutrition shop", "fitness"],
  ["Sports club for kids football", "fitness"],
  ["A rooftop coffee bar in Lahore that turns into a jazz bar at night. Warm, a bit moody.", "coffee"],
  ["Portfolio for a wedding photographer in Istanbul, film look, lots of white space.", "photo"],
  ["An AI app that turns voice notes into meeting minutes for small teams.", "ai"],
  ["A luxury desert resort in Oman with private pools and stargazing.", "hotel"],
  ["An online store for handmade ceramic mugs, playful and colourful.", "candle"],
  ["juice bar with fresh mango smoothies", "juice"],
  ["coconut water brand", "juice"],
  ["pet grooming salon in Leeds", "pets"],
  ["dog walking service", "pets"],
  ["a vegan bakery", "bakery"],
  ["wine bar and small plates", "cocktail"],
  ["craft brewery taproom", "cocktail"],
  ["running shoes brand", "sneaker"],
  ["running coach for marathon training", "fitness"],
  ["yoga studio in Bali", "fitness"],
  ["physiotherapy clinic", "health"],
  ["dental clinic in Karachi", "dental"],
  ["boutique hotel in Lisbon", "hotel"],
  ["car wash and detailing", "car"],
  ["motorcycle repair garage", "car"],
  ["real estate agency in London", "property"],
  ["interior design studio", "candle"],
  ["architect portfolio", "property"],
  ["SaaS for invoicing", "tech"],
  ["crypto exchange", "finance"],
  ["accounting firm for startups", "finance"],
  ["music producer and DJ", "music"],
  ["record label for indie bands", "music"],
  ["clothing label", "fashion"],
  ["jewellery brand handmade rings", "fashion"],
  ["watch brand swiss", "fashion"],
  ["smartwatch app for health tracking", "tech"],
  ["candle shop", "candle"],
  ["furniture store", "candle"],
  ["florist in Paris", "flowers"],
  ["plant nursery", "flowers"],
  ["kids nursery and daycare", "education"],
  ["online coding course", "education"],
  ["sushi restaurant", "sushi"],
  ["ramen bar", "sushi"],
  ["pizza place", "pizza"],
  ["burger joint", "burger"],
  ["steakhouse", "burger"],
  ["ice cream parlour", "dessert"],
  ["chocolate shop", "dessert"],
  ["tea house", "tea"],
  ["honey farm", "honey"],
  ["skincare serums", "skincare"],
  ["hair salon", "skincare"],
  ["nail salon", "skincare"],
  ["boxing gym", "fitness"],
  ["construction company", "construction"],
  ["plumber in Manchester", "construction"],
  ["roofing contractor", "construction"],
  ["film production company", "photo"],
  ["videographer for weddings", "photo"],
  ["podcast about history", "music"],
  ["AI agent for customer support", "ai"],
  ["data analytics dashboard", "tech"],
  ["cloud storage startup", "tech"],
  ["e-bike shop", "car"],
  ["bicycle repair shop", "car"],
  ["EV charging network", "car"],
  ["insurance broker", "finance"],
  ["wealth management for families", "finance"],
  ["veterinary clinic", "pets"],
  ["cat cafe", "pets"],
  ["coffee roastery", "coffee"],
  ["espresso machine store", "coffee"],
  ["mobile app for language learning", "education"],
  ["a smile design dental studio", "dental"],
  ["skin care clinic", "skincare"],
  ["home care for elderly", "health"],
  ["fitness app", "fitness"],
  ["tutoring for kids", "education"],
  ["photography studio", "photo"],
  ["wedding planner", "photo"],
  ["travel agency for safaris", "hotel"],
  ["camera shop", "photo"],
  ["sports bar", "cocktail"],
  ["sports apparel brand", "fashion"],
  ["tennis academy", "fitness"],
  ["golf club", "fitness"],
  ["luxury apartments tower", "property"],
  ["data centre construction", "construction"],
  ["lemonade stand", "juice"],
  ["kombucha brewery", "juice"],
  ["gin distillery", "cocktail"],
  ["handmade soap shop", "skincare"],
  ["perfume brand", "skincare"],
  ["guitar lessons", "music"],
  ["robotics startup", "tech"],
  ["electric scooter rental", "car"],
  ["chocolate cake bakery", "dessert"],
];

describe("reading ideas", () => {
  it.each(CORPUS)("%s", (idea, film) => {
    expect(readIdea(idea).film.id).toBe(film);
  });

  it.each([
    ["Bluebird Florist in Brighton, wedding flowers and weekly bouquets", "Bluebird Florist"],
    ["A family-run Italian restaurant in Toronto. Our name is Casa Lucia.", "Casa Lucia"],
    ["Ember & Bean, a coffee bar in Lahore", "Ember & Bean"],
    ["Northwind Studio - a design agency in Berlin", "Northwind Studio"],
    ["Italian Restaurant in Toronto with pasta", ""],
    ["Portfolio for a wedding photographer in Istanbul", ""],
    ["Luxury Desert Resort in Oman with pools", ""],
  ])("names: %s", (idea, name) => {
    expect(extractHints(idea).name).toBe(name);
  });

  it("uses the owner's own name even late in a long idea", () => {
    const long = `A family-run Italian restaurant in Toronto that has been serving handmade pasta since 1987, with a wood-fired oven, a long wine list from small producers, a garden patio for summer evenings, private dining for up to forty guests, catering for weddings and corporate events, cooking classes on Sunday mornings and gift cards. Our name is Casa Lucia.`;
    expect(filmSite(long).brand.name).toBe("Casa Lucia");
  });

  it("reads the owner's word for the business", () => {
    expect(ownNoun("a quiet tea room in York")).toBe("quiet tea room");
    expect(ownNoun("An AI app for teams")).toBe("AI app");
    expect(ownNoun("running shoes brand")).toBe("brand");
  });

  it("never lets tags or shouting into the words", () => {
    const s = filmSite("<script>alert(1)</script> bakery in Lahore");
    expect(JSON.stringify(s)).not.toMatch(/script|alert/i);
    expect(filmSite("LAW FIRM IN LONDON").hero.sub).not.toMatch(/LAW/);
  });
});

describe("words that suit the subject", () => {
  const titles = (idea: string) => filmSite(idea).features.items.map((i) => i.title);
  it("sells or serves by what the idea says", () => {
    expect(titles("skincare serums brand")).toEqual(["Serums", "Cleansers", "Moisturisers", "Gift sets"]);
    expect(titles("a facial spa in Dubai")).toEqual(["Facials", "Skin consultations", "Peels and treatments", "Aftercare plans"]);
    expect(titles("luxury car dealership in Riyadh")[0]).toBe("New cars");
    expect(titles("a cosy coffee shop in Leeds")[0]).toBe("Dine in");
  });

  it("gives every service its own line, not a stock one", () => {
    for (const idea of ["skincare serums brand", "raw honey brand", "hand-poured candle brand", "record label in Lagos", "dental clinic in Karachi", "yoga studio in Bali"]) {
      const bodies = filmSite(idea).features.items.map((i) => i.body);
      expect(new Set(bodies).size).toBe(bodies.length);
      expect(bodies.join(" ")).not.toMatch(/Booked in minutes, with a reminder/);
    }
  });

  it("keeps the accent stars inside the stop", () => {
    for (const idea of ["LAW FIRM IN LONDON", "accounting firm for startups", "a florist"]) {
      const t = filmSite(idea).hero.title;
      expect(t).toMatch(/[.!?]$/);
      expect(t).not.toMatch(/[.!?]\*/);
    }
  });

  it("prints prices a shop would print, in the local money", () => {
    expect(moneyFor("hotel in Dubai")(38)).toBe("140 AED");
    expect(moneyFor("tea room in York")(5)).toBe("£4");
    expect(moneyFor("pizza in New York")(16)).toBe("$16");
    expect(moneyFor("cafe in Toronto")(5)).toBe("C$7");
  });
});

describe("renaming", () => {
  it("carries a new name through the copy and the email, whole words only", () => {
    const s = filmSite("Ember & Bean, a coffee bar in Lahore");
    const r = renamed(s, "Ember & Bean", "Night Owl");
    const text = JSON.stringify({ ...r, media: undefined, query: undefined });
    expect(text).not.toMatch(/Ember & Bean/);
    expect(r.brand.name).toBe("Night Owl");
    expect(r.contact.email).toBe("hello@nightowl.com");
    expect(renamed({ ...s, hero: { ...s.hero, sub: "Bean and Beans" } }, "Bean", "Leaf").hero.sub).toBe("Leaf and Beans");
  });
});

describe("readable on every page colour", () => {
  const hex = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  const lum = (h: string) => { const [r, g, b] = hex(h); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
  const ratio = (a: string, b: string) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
  it.each(["running shoes brand", "juice bar near the beach", "hand-poured candle brand", "raw honey brand", "a vegan bakery in Berlin", "AI app for teams"])("%s", (idea) => {
    const html = renderSite(filmSite(idea), { runtime: "/engine/runtime.js" });
    const v = (n: string) => new RegExp(`--${n}:(#[0-9a-fA-F]{6})`).exec(html)?.[1] ?? "";
    expect(ratio(v("muted"), v("bg"))).toBeGreaterThanOrEqual(4.5);
    expect(ratio(v("ink"), v("bg"))).toBeGreaterThanOrEqual(4.5);
    const acc = v("acc-ink");
    if (acc) expect(ratio(acc, v("bg"))).toBeGreaterThanOrEqual(3);
  });

  it("has a way past the film for keyboards", () => {
    const html = renderSite(filmSite("a vegan bakery"), { runtime: "/engine/runtime.js" });
    expect(html).toMatch(/class="skip" href="#content"/);
    expect(html).toMatch(/id="content"/);
  });
});
