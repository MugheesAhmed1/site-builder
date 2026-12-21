// The scroll films the prompt writer builds a page around (lib/prompt-writer.ts). A film is one
// subject on one studio backdrop, told in three held scenes joined by two continuous moves, the
// way the best scroll sites are made: three stills from an image model, two start-to-end clips
// from an image-to-video model, scrubbed by the scroll. Our own rules, no AI service: the idea's
// words pick a film, or its library folder's film when no subject is named.

export interface Film {
  id: string;
  /** Words in an idea that call for this film. */
  test: RegExp;
  /** The hero object, as it should be named in image prompts. */
  subject: string;
  /** The studio backdrop: a word for the image prompts, its hex for the page and an accent that reads on it. */
  backdrop: [string, string, string];
  /** Three held scenes: what the still shows. */
  scenes: [string, string, string];
  /** The two moves between them: what happens in each clip. */
  moves: [string, string];
  /** The headline word for each scene (the scene counter's names). */
  names: [string, string, string];
  /** Free stock searches when no clips are made. */
  stock: [string, string];
  /** A headline for each scene, the accent word in *stars*; {fruit} is the fruit the idea names. */
  say: [string, string, string];
}

const ACCENT: Record<string, string> = {
  coffee: "#D9A35B",
  juice: "#FFFFFF",
  bakery: "#B5651D",
  pizza: "#F2B544",
  burger: "#E8742C",
  sushi: "#E2492F",
  dessert: "#7A2E3A",
  cocktail: "#E8B04A",
  tea: "#E9E4C8",
  honey: "#5A3410",
  skincare: "#9C6B5A",
  sneaker: "#FFFFFF",
  fashion: "#A3392C",
  candle: "#F3D9A4",
  dental: "#FFB26B",
  fitness: "#D4FF3A",
  health: "#2F5D50",
  hotel: "#3E6A73",
  car: "#3DF5FF",
  property: "#C9A86A",
  ai: "#FFB86B",
  tech: "#8B7CFF",
  finance: "#C9A24A",
  pets: "#1D3557",
  education: "#F2C14E",
  music: "#FF6FB5",
  photo: "#F2C9A0",
  construction: "#1B1B1B",
  flowers: "#5B2C4F",
};

const SAY: Record<string, Film["say"]> = {
  coffee: ["Roasted for the *slow* sip.", "Ground fresh. Poured hot.", "Your cup is *ready*."],
  juice: ["Straight from the *{fruit}*.", "Cracked open. Nothing added.", "Cold, clean, *bottled*."],
  bakery: ["Baked before *sunrise*.", "Folded by hand. Proved overnight.", "Still *warm*. Come early."],
  pizza: ["Fired at *450 degrees*.", "Thrown by hand. Topped with care.", "Pull a *slice*."],
  burger: ["Built *layer* by layer.", "Seared hard. Stacked high.", "Hungry yet? *Order*."],
  sushi: ["One knife. One *cut*.", "Sliced to the grain.", "Served the moment it is *ready*."],
  dessert: ["Sweet, done *properly*.", "Melted, swirled, set.", "Save room for *this*."],
  cocktail: ["Poured with *patience*.", "Clear ice. Slow pour.", "Your glass is *waiting*."],
  tea: ["Grown slow. *Steeped* slower.", "Leaves that open up.", "A bowl of *calm*."],
  honey: ["Golden by *nature*.", "Raw, slow and unfiltered.", "Spread the *good* stuff."],
  skincare: ["One drop. *Real* results.", "Botanicals that bloom.", "Your skin, *restored*."],
  sneaker: ["Engineered to *move*.", "Every part, built to last.", "Lace up. *Go*."],
  fashion: ["Made to be *worn*.", "Thread by thread.", "Wear it *your* way."],
  candle: ["Light the *room*.", "Poured by hand, slowly.", "Glow all *evening*."],
  dental: ["Smile with *confidence*.", "Gentle care, every visit.", "Your best *smile* starts here."],
  fitness: ["Stronger *every* week.", "Lift. Breathe. Repeat.", "Your first session is *on us*."],
  health: ["Care that feels *calm*.", "Restore what matters.", "Feel like *yourself* again."],
  hotel: ["Arrive. *Exhale*.", "Linen, light and the sea.", "Your room is *ready*."],
  car: ["Built for the *open* road.", "Every panel, precise.", "Take it for a *drive*."],
  property: ["Homes with *room* to breathe.", "Floor by floor, built right.", "Find your *place*."],
  ai: ["Answers in *seconds*.", "It reads, it reasons, it shows its work.", "Ask it *anything*."],
  tech: ["Work that *flows*.", "Everything in one place.", "Start *free* today."],
  finance: ["Money, made *simple*.", "Save, grow and spend with clarity.", "Open an account in *minutes*."],
  pets: ["Happy pets, *happy* homes.", "Play, care and a lot of fetch.", "Bring them *home*."],
  education: ["Learning that *lifts* off.", "Open a book, open a door.", "Enrol *today*."],
  music: ["Sound you can *feel*.", "Pressed, played and played again.", "Press *play*."],
  photo: ["Moments, *kept*.", "Every frame, on purpose.", "Let us *frame* yours."],
  construction: ["Built *right* the first time.", "Plan, build, hand over.", "Get a *free* quote."],
  flowers: ["Fresh from the *bud*.", "Arranged by hand, every morning.", "Send a *bouquet* today."],
};

const f = (id: string, test: RegExp, subject: string, backdrop: [string, string], scenes: Film["scenes"], moves: Film["moves"], names: Film["names"], stock: Film["stock"]): Film => ({
  id,
  test,
  subject,
  backdrop: [...backdrop, ACCENT[id]] as Film["backdrop"],
  scenes,
  moves,
  names,
  stock,
  say: SAY[id],
});

export const FILMS: Film[] = [
  f("tea", /\b(tea|matcha|chai|teahouse)\b/i, "a tea bowl", ["matcha green", "#5E7A3A"],
    ["a few dried tea leaves floating in mid-air, centred, steam drifting past", "the leaves unfurling as hot water wraps around them in a slow spiral", "a ceramic bowl of tea with a whisk beside it, at two thirds of the width, steam rising"],
    ["hot water spirals in and the leaves unfurl and turn", "the swirl settles into a bowl, a whisk passes through and foam forms"],
    ["Leaf", "Steep", "Bowl"], ["tea leaves water slow motion", "matcha whisk"]),
  f("coffee", /\b(coffee|espresso|cafe|café|roaster|roastery|latte)\b/i, "a ceramic coffee cup", ["deep espresso brown", "#2B1A12"],
    ["a handful of glossy roasted coffee beans floating in mid-air, centred, a soft oval shadow low in the frame", "the beans bursting into fine grounds and a frozen arc of dark coffee splashing upward, crema droplets suspended", "a ceramic cup full of coffee with a perfect crema, standing at two thirds of the width, a few beans resting beside it, the left 45% empty"],
    ["the beans tremble, crack and burst into grounds while a ribbon of coffee pours out of the burst", "the coffee arcs down and fills a cup that forms beneath it, the crema settling into a swirl"],
    ["Bean", "Brew", "Cup"], ["coffee beans slow motion", "pouring coffee slow motion"]),
  f("juice", /\b(juice|smoothie|lemonade|drink|drinks|soda|beverage|coconut water|kombucha)\b/i, "a glass bottle", ["saturated turquoise", "#0B8F8A"],
    ["one whole ripe fruit floating in mid-air, centred, a soft oval floor shadow low in the frame", "the fruit split into two halves flying apart with a frozen splash of juice, droplets and small fragments, the top third empty", "a clear glass bottle of juice with a white cap at two thirds of the width, a ring of juice around its base, one fruit half on each side, the left 45% empty"],
    ["the fruit trembles, a crack runs round its middle, and it splits while juice bursts out between the halves", "the splash gathers and spins up into a column that becomes the bottle, a cap drops onto it and the halves drift to rest beside it"],
    ["Fruit", "Burst", "Bottle"], ["fruit splash slow motion", "juice pouring bottle"]),
  f("bakery", /\b(bakery|bread|bakehouse|patisserie|pastry|croissant|bagel|sourdough)\b/i, "a golden loaf", ["warm flour cream", "#E9DCC6"],
    ["a mound of flour with a cracked egg and a pat of butter, centred, flour dust hanging in the light", "dough rising and folding in mid-air, flour bursting outward in a soft cloud", "a golden crusty loaf torn open to show its crumb, steam rising, at two thirds of the width, the left 45% empty"],
    ["the flour, egg and butter swirl together into a ball of dough that stretches and folds", "the dough rises, scores itself and bakes golden in one continuous turn, steam curling off it"],
    ["Flour", "Dough", "Loaf"], ["flour dust slow motion", "fresh bread steam"]),
  f("pizza", /\b(pizza|pizzeria|pasta|italian|trattoria)\b/i, "a wood-fired pizza", ["charred terracotta", "#7A2E1C"],
    ["a ball of dough with tomatoes, basil and mozzarella floating around it, centred", "the dough spinning flat in mid-air with sauce spiralling onto it and cheese falling like snow", "a blistered wood-fired pizza with one slice pulling away in a long cheese stretch, at two thirds of the width"],
    ["the dough spins open into a round base while the toppings orbit and drop onto it", "flames lick up from below, the crust blisters, and one slice lifts away with a long cheese pull"],
    ["Dough", "Spin", "Slice"], ["pizza dough toss slow motion", "cheese pull pizza"]),
  f("burger", /\b(burger|burgers|grill|bbq|barbecue|steak|steakhouse|smash)\b/i, "a stacked burger", ["deep charcoal", "#141110"],
    ["every layer of a burger floating apart in a vertical stack, centred, bun on top", "the layers dropping together in slow motion, sauce and sesame seeds flying, a flash of flame underneath", "the finished burger, glossy and stacked high, at two thirds of the width, a few fries beside it"],
    ["the patty sears in a burst of flame while the cheese melts over its edge", "the layers fall into place one by one, the top bun lands and sesame seeds bounce"],
    ["Stack", "Sear", "Serve"], ["burger slow motion ingredients", "grill flames slow motion"]),
  f("sushi", /\b(sushi|japanese|ramen|izakaya|omakase)\b/i, "a piece of nigiri", ["ink black", "#0C0C0E"],
    ["a single slab of glistening fish and a mound of rice floating apart, centred", "a blade passing through the fish in slow motion, thin slices fanning out, grains of rice suspended", "a row of three nigiri on a dark stone slab, at two thirds of the width, a drop of soy beside them"],
    ["the knife glides through the fish and slices fan out in the air", "the slices drape onto shaped rice and settle onto the slab in a row"],
    ["Cut", "Shape", "Serve"], ["sushi chef knife slow motion", "sushi plating"]),
  f("dessert", /\b(dessert|desserts|cake|cakes|ice cream|gelato|chocolate|chocolatier|sweets|brownie|donut|doughnut|cookies)\b/i, "a dessert", ["soft blush pink", "#F2C6C2"],
    ["the raw ingredients of the dessert floating in mid-air: a cracked chocolate bar, berries and a swirl of cream, centred", "melted chocolate and cream twisting together in a frozen splash, berries tumbling through it", "the finished dessert on a small plate at two thirds of the width, a drip of sauce running down its side"],
    ["the chocolate melts and the cream spirals into it while the berries orbit", "the swirl sets into the finished dessert that lands on a plate, one berry dropping on top"],
    ["Melt", "Swirl", "Serve"], ["chocolate splash slow motion", "dessert plating slow motion"]),
  f("cocktail", /\b(bar|cocktail|cocktails|wine|winery|vineyard|brewery|beer|spirits|gin|whisky|whiskey|lounge)\b/i, "a crystal glass", ["midnight blue", "#0E1424"],
    ["a single sphere of clear ice and a citrus twist floating in mid-air, centred, a faint glow behind", "liquor pouring in a glossy arc around the ice in slow motion, droplets frozen in the air", "a crystal glass with the drink and the ice sphere, at two thirds of the width, a twist of peel on the rim"],
    ["the ice turns slowly while an amber pour wraps around it", "the pour gathers into a glass that forms around the ice, the surface settling with a tiny ripple"],
    ["Ice", "Pour", "Glass"], ["cocktail pour slow motion", "ice cube splash"]),
  f("honey", /\b(honey|jam|preserves|syrup|farm shop|deli)\b/i, "a glass jar", ["warm amber", "#C98A2B"],
    ["a honeycomb fragment floating in mid-air, centred, light glowing through its cells", "a thick ribbon of honey folding over itself in slow motion, a dipper turning through it", "a glass jar of honey with a wooden dipper resting on it, at two thirds of the width, a drip on its side"],
    ["the comb cracks and honey begins to pour from it in a slow ribbon", "the ribbon folds down into a jar that forms around it, the dipper settling across the top"],
    ["Comb", "Pour", "Jar"], ["honey dripping slow motion", "honey jar"]),
  f("hotel", /\b(hotel|resort|villa|travel|tour|tours|retreat|glamping|hostel|holiday|airbnb|inn|guest ?house)\b/i, "a folded towel with a key", ["sun-bleached sand", "#E7DCC8"],
    ["a room key on a leather tag floating in mid-air, centred, sunlight across it", "linen sheets billowing in a slow wave as if caught by a sea breeze", "a crisp made bed with a folded towel and the key on it at two thirds of the width, sunlight and a sliver of sea through a window"],
    ["the key turns and a breeze lifts white linen into a slow billowing wave", "the linen settles onto the bed, folding itself, and the key lands on top"],
    ["Arrive", "Unwind", "Stay"], ["white curtains breeze slow motion", "luxury hotel room sea view"]),
  f("skincare", /\b(skincare|skin care|serum|cosmetics|beauty|makeup|perfume|fragrance|salon|spa|nails)\b/i, "a glass serum bottle", ["pale porcelain", "#EFE7E1"],
    ["a single drop of serum suspended in mid-air with a botanical sprig beside it, centred", "the drop bursting into a crown splash with petals and tiny bubbles suspended", "a frosted glass bottle with a dropper, at two thirds of the width, a petal resting at its base"],
    ["the drop falls and bursts into a slow crown splash among the petals", "the splash rises and gathers into the bottle, the dropper cap lowering onto it"],
    ["Drop", "Bloom", "Bottle"], ["serum drop slow motion", "cosmetic bottle water splash"]),
  f("sneaker", /\b(sneaker|sneakers|shoe|shoes|footwear|trainers|running)\b/i, "a sneaker", ["electric red", "#D7263D"],
    ["the parts of a sneaker floating apart in an exploded view: sole, upper, laces, centred", "the parts flying together in slow motion, the laces whipping through the air", "the finished sneaker hovering at a three-quarter angle at two thirds of the width, a soft shadow below"],
    ["the sole, upper and laces fly together and lock into one shoe", "the shoe turns a half revolution and lands softly, the laces settling"],
    ["Parts", "Build", "Shoe"], ["sneaker exploded slow motion", "sneaker rotating studio"]),
  f("fashion", /\b(fashion|clothing|apparel|knitwear|denim|boutique|tailor|label|garment|jewelry|jewellery|watch|watches)\b/i, "a folded garment", ["warm stone", "#D9D2C7"],
    ["a spool of thread and a swatch of fabric floating in mid-air, centred", "the fabric unfurling in a long slow wave, thread weaving through it", "the finished piece hanging on an invisible line at two thirds of the width, moving gently"],
    ["the thread unspools and weaves the swatch into a flowing sheet of fabric", "the sheet folds and shapes itself into the finished piece, which settles with a soft sway"],
    ["Thread", "Weave", "Wear"], ["fabric flowing slow motion", "fashion fabric studio"]),
  f("candle", /\b(candle|candles|home fragrance|homeware|interiors|furniture|lamp|lighting|decor)\b/i, "a candle", ["dusky taupe", "#8C7B6B"],
    ["a block of wax and a curl of dried flowers floating in mid-air, centred", "the wax melting into a slow glossy pour, petals sinking into it", "a lit candle in a ceramic vessel at two thirds of the width, its flame steady, a little smoke curling"],
    ["the wax softens and pours in a slow ribbon while the petals drift into it", "the pour fills a vessel, a wick rises through it and a flame lights"],
    ["Wax", "Pour", "Light"], ["candle wax pour", "candle flame close up"]),
  f("dental", /\b(dentist|dental|orthodontist|teeth|smile)\b/i, "a bright white tooth model", ["calm teal", "#1BA39C"],
    ["a glossy white tooth model floating in mid-air, centred, a soft shadow below", "a gentle wave of clear water sweeping around the tooth with tiny bubbles", "a toothbrush and a glass of water standing beside the tooth at two thirds of the width, everything clean and bright"],
    ["a ribbon of clear water sweeps around the tooth and it brightens", "the water settles into a glass, a toothbrush lands beside it and the tooth turns to face us"],
    ["Check", "Clean", "Smile"], ["water splash slow motion bright", "dental clinic modern"]),
  f("fitness", /\b(gym|fitness|boxing|crossfit|yoga|pilates|training|trainer|athlete|sports|martial)\b/i, "a kettlebell", ["deep graphite", "#1A1B1E"],
    ["a kettlebell hanging in mid-air, chalk dust drifting around it, centred, a hard rim light", "a burst of chalk exploding outward as the kettlebell swings through the frame", "the kettlebell resting on a rubber floor at two thirds of the width, chalk settling, sweat-like droplets on it"],
    ["chalk explodes as the weight swings in a heavy arc", "the swing slows and the weight lands on the floor, the chalk cloud drifting down"],
    ["Ready", "Lift", "Rest"], ["chalk explosion slow motion", "kettlebell gym dark"]),
  f("health", /\b(clinic|doctor|health|hospital|medical|therapy|therapist|physio|wellness|care|pharmacy)\b/i, "a leaf", ["soft sage", "#B9C9B4"],
    ["one fresh green leaf floating in mid-air, centred, a drop of water on it", "the water drop falling and rippling outward in slow motion across a still surface", "a calm still-life: a smooth stone, the leaf and a glass of water at two thirds of the width, soft daylight"],
    ["the drop slides off the leaf and falls into still water, rippling", "the ripples calm and the still-life rises from the water, the leaf settling on the stone"],
    ["Breathe", "Restore", "Thrive"], ["water drop ripple slow motion", "calm nature leaf"]),
  f("car", /\b(car|cars|ev|electric vehicle|motors|motor|garage|dealership|auto|automotive|bike|motorcycle)\b/i, "a sports car", ["gunmetal studio", "#16181C"],
    ["a single alloy wheel spinning slowly in mid-air under a strip light, centred", "the car's body panels flying together around the chassis in slow motion, sparks of light along the seams", "the finished car at a three-quarter front angle at two thirds of the width, light bars reflected along its body"],
    ["light sweeps across the wheel and the chassis assembles behind it", "the panels lock into place and the headlights flick on"],
    ["Wheel", "Build", "Drive"], ["car studio light reveal", "car wheel spinning slow motion"]),
  f("property", /\b(real estate|property|properties|apartment|apartments|homes|realtor|estate agent|residences|tower|architect|architecture|interior)\b/i, "a scale model of a building", ["warm concrete", "#B9B2A6"],
    ["a single block of white architectural foam floating in mid-air, centred, hard sunlight raking across it", "the block splitting into floors that slide out and stack in slow motion", "the finished scale model of the building with tiny trees beside it at two thirds of the width, golden-hour shadows"],
    ["the block slices into floors that slide apart and stack upward", "windows and terraces press out of the stack and the light turns golden"],
    ["Plan", "Build", "Live"], ["architecture model light", "modern building golden hour"]),
  f("ai", /\b(ai|a\.i\.|gpt|llm|agent|agents|machine learning|chatbot|copilot|neural)\b/i, "a glowing orb", ["pure black", "#000000"],
    ["a small sphere of liquid light floating in mid-air, centred, a faint glow on the floor", "the sphere unfolding into thousands of fine light threads that weave into a lattice", "the lattice folded into a calm glowing orb at two thirds of the width, a soft halo, the left 45% empty"],
    ["the sphere pulses and unravels into flowing threads of light", "the threads weave into a lattice that folds into a calm, steady orb"],
    ["Signal", "Think", "Answer"], ["abstract light particles", "glowing orb abstract"]),
  f("tech", /\b(saas|software|app|platform|api|developer|dashboard|startup|tool|crm|b2b|cloud|data)\b/i, "a glass device", ["deep indigo", "#14122B"],
    ["one glowing glass tile floating in mid-air, centred, its edges catching a violet rim light", "the tile multiplying into a cascade of glass panels that fan out and rotate", "a sleek laptop showing a clean dashboard at two thirds of the width, the glass panels settling behind it as a soft glow"],
    ["the tile splits into panels that fan out and turn in a slow cascade", "the panels fly into the laptop screen and become the interface"],
    ["Idea", "Flow", "Product"], ["abstract glass panels", "laptop dashboard dark"]),
  f("finance", /\b(crypto|bitcoin|exchange|fintech|bank|banking|payment|payments|wealth|invest|investment|savings|wallet|trading|insurance|accounting)\b/i, "a metal card", ["deep navy", "#0E1B2C"],
    ["one gold coin standing on its edge in mid-air, centred, a hard rim light", "the coin spinning and splitting into a cascade of thin gold plates", "a brushed-metal card at a slight angle at two thirds of the width, the plates settling behind it as a soft gold glow"],
    ["the coin spins faster and splits into a cascade of plates", "the plates press together into a single brushed-metal card that turns to face us"],
    ["Save", "Grow", "Spend"], ["gold coin spinning slow motion", "metal card studio"]),
  f("pets", /\b(pet|pets|dog|dogs|cat|cats|vet|veterinary|grooming)\b/i, "a dog", ["sunny yellow", "#F4C542"],
    ["a tennis ball floating in mid-air, centred, a soft floor shadow", "the ball bouncing in slow motion while a happy dog leaps into frame to catch it", "the dog sitting proudly with the ball at its paws at two thirds of the width, tail mid-wag"],
    ["the ball drops and bounces high while a dog leaps up after it", "the dog lands with the ball and sits, looking straight at us"],
    ["Play", "Fetch", "Home"], ["dog catching ball slow motion", "happy dog studio"]),
  f("education", /\b(school|academy|course|courses|tutor|tutoring|university|college|learning|kids|nursery)\b/i, "an open book", ["chalkboard green", "#24443A"],
    ["a closed hardback book floating in mid-air, centred, a pencil beside it", "the book falling open and its pages fanning in a slow wave, small paper shapes lifting off them", "the open book on a desk at two thirds of the width, a paper plane resting on it"],
    ["the cover swings open and the pages fan out in a wave", "a page folds itself into a paper plane that glides down onto the book"],
    ["Open", "Learn", "Fly"], ["book pages turning slow motion", "paper plane flying"]),
  f("music", /\b(music|musician|band|dj|record|vinyl|podcast|producer|label|guitar)\b/i, "a vinyl record", ["deep plum", "#2A1530"],
    ["a vinyl record standing on its edge in mid-air, centred, its grooves catching a rim light", "the record spinning and sound waves rippling out of it as rings of light", "a turntable with the record playing at two thirds of the width, the tonearm down"],
    ["the record spins and rings of light ripple outward from its grooves", "the record drops onto a turntable that forms beneath it and the needle lowers"],
    ["Press", "Play", "Feel"], ["vinyl record spinning", "sound waves abstract"]),
  f("photo", /\b(photographer|photography|camera|film|filmmaker|videographer|wedding)\b/i, "a film camera", ["darkroom red", "#3A0F10"],
    ["a vintage film camera floating in mid-air, centred, a soft rim light", "the shutter firing in slow motion with prints flying out like cards", "the prints laid out in a loose fan at two thirds of the width, the camera resting beside them"],
    ["the shutter clicks open and photographs fly out like a deck of cards", "the prints drift down and fan out on a surface beside the camera"],
    ["Frame", "Shoot", "Print"], ["camera shutter slow motion", "photographs falling"]),
  f("construction", /\b(construction|builder|builders|contractor|plumber|electrician|roofing|renovation|carpentry|joinery|trades)\b/i, "a hard hat", ["safety orange", "#E8651A"],
    ["a single steel bolt and a wrench floating in mid-air, centred, a hard work light", "beams and bricks flying together in slow motion, dust bursting off them", "a hard hat resting on a stack of timber at two thirds of the width, dust settling in a shaft of light"],
    ["the wrench turns the bolt and beams swing in around it", "the beams and bricks lock together and a hard hat lands on top"],
    ["Plan", "Build", "Done"], ["construction dust slow motion", "builder tools workshop"]),
  f("flowers", /\b(florist|flowers|flower|plants|plant|garden|gardening|nursery|botanical)\b/i, "a bouquet", ["blush petal", "#E9B7B4"],
    ["a single closed bud floating in mid-air, centred, a dew drop on it", "the bud blooming in slow motion, petals unfurling and a few drifting away", "a loose hand-tied bouquet at two thirds of the width, petals scattered at its base"],
    ["the bud opens petal by petal in a slow bloom", "more stems gather around it into a bouquet tied with a ribbon"],
    ["Bud", "Bloom", "Bouquet"], ["flower blooming time lapse", "bouquet studio"]),
];

/** A film for each library folder, when the idea names no subject. */
export const FOLDER_FILM: Record<string, string> = {
  portfolio: "photo", "saas-tech": "tech", "ai-products": "ai", "restaurant-food": "burger", "real-estate": "property", "ecommerce-fashion": "fashion",
  "agency-creative": "photo", "finance-crypto": "finance", "health-wellness": "health", "travel-hospitality": "hotel", "automotive-industry": "car", "3d-interactive": "ai",
};

const FRUITS = ["coconut", "orange", "lemon", "lime", "mango", "strawberry", "apple", "watermelon", "pineapple", "peach", "pomegranate", "grapefruit", "passion fruit", "cherry", "raspberry", "blueberry", "kiwi", "guava", "banana", "cocoa", "vanilla"];

/** The film for an idea: the subject it names, else its folder's. A fruit the idea names takes the
 * place of "fruit" everywhere in the film. */
export function filmFor(idea: string, folder: string): Film {
  const film = FILMS.find((x) => x.test.test(idea)) ?? FILMS.find((x) => x.id === FOLDER_FILM[folder]) ?? FILMS.find((x) => x.id === "tech")!;
  const fruit = FRUITS.find((x) => new RegExp(`\\b${x}s?\\b`, "i").test(idea));
  const cap = (w: string) => w[0].toUpperCase() + w.slice(1);
  const put = (t: string) =>
    ((t2) => (fruit ? t2.replace(/\bfruit\b/g, fruit).replace(/\bFruit\b/g, cap(fruit)).replace(/\bjuice\b/g, fruit === "coconut" ? "coconut water" : `${fruit} juice`) : t2))(t.replace(/\{fruit\}/g, fruit ?? "source"));
  const map = <T extends string[]>(xs: T) => xs.map(put) as T;
  return { ...film, scenes: map(film.scenes), moves: map(film.moves), names: map(film.names), stock: map(film.stock), say: map(film.say) };
}
