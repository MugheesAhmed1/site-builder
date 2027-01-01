import { EMPTY_BRIEF, type Brief } from "./brief-form";

/** How each industry reads in a one-line label (shorter than the form's own words). */
const INDUSTRY_WORDS: Record<string, string> = {
  cafe: "a specialty coffee roastery",
  hotel: "a hotel",
  bakery: "a bakery",
  bar: "a cocktail lounge",
  fitness: "a gym",
  construction: "a construction company",
  dental: "a dental clinic",
  education: "an academy",
  saas: "project software",
  fashion: "a clothing label",
  fintech: "a payments app",
  "real-estate": "a real estate agency",
  agency: "a design studio",
  clinic: "a wellness clinic",
  ai: "an AI assistant",
  photography: "a photographer",
};

/** One business for each film in our library that was re-filmed at 720p from edited keyframes
 * (December 2026 and January 2027): a click on the home page fills the form with it, so the site it builds opens on
 * that film. Each brief's words pick its own film (tests/filmed-examples.test.ts checks this);
 * keep fruit names out of the juice one, since a named fruit rewrites the shot list. */
export const FILMED_EXAMPLES: { film: string; line: string; brief: Brief }[] = [
  ex("coffee", "cafe", "Ember Roasters", "Lahore", "", "Single-origin coffee roasted in small batches, pour-overs and espresso."),
  ex("hotel", "hotel", "Saltwater House", "Gwadar", "boutique seaside hotel", "Twelve sea-view rooms, a rooftop pool and breakfast on the terrace."),
  ex("bakery", "bakery", "Crumb & Co", "Islamabad", "", "Sourdough loaves and croissants baked fresh every morning."),
  ex("burger", "restaurant", "Stack House", "Karachi", "smash burger joint", "Smash burgers on brioche buns with hand-cut fries."),
  ex("pizza", "restaurant", "Forno 450", "Lahore", "wood-fired pizzeria", "Neapolitan pizza from a 450°C oven, with burrata and fresh basil."),
  ex("skincare", "product", "Dew Lab", "", "skincare brand", "Clean serums and moisturisers with niacinamide and hyaluronic acid."),
  ex("cocktail", "bar", "Velvet Room", "Dubai", "", "Signature cocktails, mocktails and small plates until 2 am."),
  ex("juice", "food-brand", "Pressed", "Karachi", "cold-pressed juice bar", "Cold-pressed juices and smoothies made fresh to order."),
  ex("fitness", "fitness", "Iron Yard", "Lahore", "", "Strength training, HIIT classes and personal coaching, open 6 am to 11 pm."),
  ex("construction", "construction", "Solid Ground Builders", "Islamabad", "", "Turnkey building, renovation and finishing work, on time and on budget."),
  ex("dental", "dental", "Clearview Dental", "Lahore", "", "Check-ups, cleaning, fillings, braces and implants for the whole family."),
  ex("education", "education", "Northstar Academy", "Karachi", "", "Courses in maths, science and English for O and A levels, online and in person."),
  ex("tech", "saas", "Flowdesk", "", "", "A project dashboard that keeps tasks, docs and deadlines in one place for small teams."),
  ex("fashion", "fashion", "Threadline", "Lahore", "", "Handwoven kurtas and modern unstitched lawn, made in small runs."),
  ex("finance", "fintech", "Paylane", "", "", "A digital wallet for instant payments, savings goals and bill splitting."),
  ex("property", "real-estate", "Halden Residences", "Karachi", "", "Apartments and family homes for sale and rent in DHA and Clifton."),
  ex("pets", "other", "Good Boy Club", "Lahore", "pet grooming and daycare", "Grooming, daycare and vet check-ups for dogs and cats."),
  ex("sushi", "restaurant", "Kumo Omakase", "Karachi", "sushi bar", "Omakase sushi and hand rolls made at the counter, twelve seats."),
  ex("tea", "other", "Leaf & Whisk", "Lahore", "matcha tea house", "Ceremonial matcha, single-estate teas and chai, whisked to order."),
  ex("music", "other", "Groove Room", "Lahore", "vinyl record shop", "New and second-hand vinyl records and listening sessions on Fridays."),
  ex("craft", "agency", "Studio Halcyon", "Karachi", "", "Identity, packaging and art direction for small brands."),
  ex("flowers", "other", "Petal & Stem", "Islamabad", "florist", "Hand-tied bouquets and fresh flowers, delivered the same day."),
  ex("health", "clinic", "Greenleaf Wellness", "Lahore", "", "Physiotherapy, massage and nutrition advice for a calmer, healthier you."),
  ex("dessert", "other", "Cocoa Lane", "Karachi", "dessert bar", "Chocolate cakes, gelato and brownies made fresh every day."),
  ex("ai", "ai", "Minutely", "", "", "An AI assistant that turns calls into meeting notes and action items."),
  ex("photo", "photography", "Selin Aydın", "Istanbul", "", "Wedding and portrait photography on film and digital, albums printed by hand."),
  ex("honey", "food-brand", "Wild Comb", "Swat", "raw honey farm", "Raw sidr and wildflower honey from our own hives, and fresh honeycomb."),
];

function ex(film: string, industry: string, name: string, city: string, kind: string, offer: string) {
  const what = kind ? `${/^[aeiou]/i.test(kind) ? "an" : "a"} ${kind}` : INDUSTRY_WORDS[industry] ?? industry;
  const line = `${name}, ${what}${city ? ` in ${city}` : ""}`;
  return { film, line, brief: { ...EMPTY_BRIEF, name, industry, city, kind, offer } };
}
