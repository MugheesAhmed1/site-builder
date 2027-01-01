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
  /** A headline for each scene, the accent word in *stars*; {fruit} is the fruit the idea names. */
  say: [string, string, string];
  /** The sentence under the second scene's headline: how the work is done, in plain words. */
  how: string;
  /** Names for a business of this kind when the idea gives none (original, made up). */
  brands: string[];
  /** A typical starting price in US dollars and what it is for ("" for one item), when it sells something. */
  price?: [number, string];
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
  craft: "#E8C07A",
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
  craft: ["Made with *care*.", "Thought through. Done properly.", "Let's *begin*."],
};

const HOW: Record<string, string> = {
  coffee: "Beans roasted in small batches and ground fresh for every cup.",
  juice: "Pressed cold from ripe fruit, with nothing added and nothing taken out.",
  bakery: "Dough mixed by hand and given the whole night to rise.",
  pizza: "Dough stretched by hand and fired hot and fast.",
  burger: "Fresh patties, seared hard and stacked to order.",
  sushi: "Rice seasoned by hand and fish cut the moment you order.",
  dessert: "Real chocolate, real cream and small batches, every day.",
  cocktail: "Measured pours, clear ice and spirits we stand behind.",
  tea: "Whole leaves, steeped at the right heat for the right time.",
  honey: "Raw honey, spun from the comb and never heated.",
  hotel: "Quiet rooms, crisp linen and nowhere you need to be.",
  skincare: "Gentle formulas that work with your skin, not against it.",
  sneaker: "Every part chosen for grip, give and the long run.",
  fashion: "Good cloth, cut with care and stitched to last.",
  candle: "Poured by hand in small batches, for a clean, slow burn.",
  dental: "Gentle hands, clear advice and no surprises on the bill.",
  fitness: "Coaching that meets you where you are and moves you on.",
  health: "Time to listen, clear answers and care that follows through.",
  car: "Every detail checked by people who love the machine.",
  property: "Homes chosen for light, space and the life around them.",
  ai: "It reads what you give it, reasons it through and shows its sources.",
  tech: "Your work, your team and your tools in one calm place.",
  finance: "Clear numbers, honest fees and money that works for you.",
  pets: "Patient people, gentle hands and plenty of play.",
  education: "Patient teaching that turns questions into confidence.",
  music: "Written, played and mixed with an ear for every detail.",
  photo: "Real moments, honest light and pictures made to last.",
  construction: "Planned properly, built carefully and handed over clean.",
  flowers: "Fresh stems, arranged by hand every morning.",
  craft: "Clear thinking, careful work and someone who answers when you call.",
};

/** Original names, made up for this builder, for when the idea names no business. */
const BRANDS: Record<string, string[]> = {
  coffee: ["Kiln Coffee", "Copper Cup", "Slow Pour", "Daybreak Coffee", "Ember & Bean", "Night Roast"],
  juice: ["Peel & Press", "Cold Squeeze", "Orchard Pop", "Tidewater Juice", "Ripe Co.", "Green Hour"],
  bakery: ["Crumb House", "Rise & Crust", "Flour Hour", "Daily Loaf", "Morning Oven", "Proof Bakery"],
  pizza: ["Firebrick Pizza", "Crust & Coal", "Forno Nero", "Slice Theory", "Blister Pizza", "Dough Republic"],
  burger: ["Smash & Stack", "Char House", "Bun Republic", "Flame Grill Co.", "Double Down", "Patty Club"],
  sushi: ["Kaito Sushi", "One Knife", "Shari Counter", "Nori House", "Tide Sushi", "Ten Cuts"],
  dessert: ["Sugar Studio", "Swirl & Set", "Cocoa Room", "Little Sweet", "Velvet Spoon", "Sundae Club"],
  cocktail: ["The Clear Ice", "Amber Room", "Last Light Bar", "Copper & Rye", "Low Hour", "Nightcap"],
  tea: ["Still Leaf", "Steep House", "Jade Kettle", "Slow Leaf Tea", "Mist & Matcha", "Long Steep"],
  honey: ["Comb & Co.", "Golden Hive", "Wild Meadow Honey", "Bee Line", "Slow Drip", "Amber Field"],
  hotel: ["Saltwind House", "Stillwater Hotel", "Driftwood Rooms", "Lantern Bay", "Dune House", "Quiet Harbour"],
  skincare: ["Dew Lab", "Bare Botanics", "Petal & Drop", "Soft Theory", "Lumen Skin", "Calm Ritual"],
  sneaker: ["Stride Lab", "Kinetic Run", "Lace Theory", "Grip & Go", "Fastline", "Ground Up"],
  fashion: ["Thread & Form", "Common Cloth", "Sable Studio", "Loom House", "North Seam", "Plain Weave"],
  candle: ["Wick & Ware", "Slow Glow", "Ember Home", "Quiet Flame", "Hearth & Hue", "Low Light"],
  dental: ["Brightside Dental", "Pearl Dental", "Calm Dental", "Clearview Dental", "Gentle Smile", "Bright Bite"],
  fitness: ["Forge Club", "Iron Hour", "Stride Club", "Pulse Studio", "Grit House", "Kinetic Club"],
  health: ["Willow Clinic", "Haven Health", "Clearwater Care", "Still Point", "Evergreen Clinic", "Restore Clinic"],
  car: ["Apex Motors", "Torque & Co.", "Nightline Motors", "Volt Garage", "Redline Auto", "Gridline Motors"],
  property: ["Keystone Homes", "Northfield Estates", "Atrium Living", "Halden Homes", "Open Door Estates", "Cornerstone Realty"],
  ai: ["Vela", "Lumen AI", "Parley", "Echoform", "Signal AI", "Quill"],
  tech: ["Lumo", "Orbit", "Tessellate", "Relay", "Fieldnote", "Quietbox"],
  finance: ["Meridian", "Penny Jar", "Ledgerline", "Tidepool", "Northstar Money", "Flux"],
  pets: ["Happy Paws", "Good Boy Club", "Wag & Whisker", "Fetch House", "Kind Paws", "Tail End"],
  education: ["Northstar Academy", "Acorn Learning", "Bright Minds", "Open Book", "Lantern School", "Little Owls"],
  music: ["Low End Records", "Night Shift Sound", "Vinyl Hour", "Echo Room", "Groove Theory", "Side B"],
  photo: ["Silver Frame", "Golden Hour Pictures", "Still Light", "Darkroom Studio", "Northlight", "True Frame"],
  construction: ["Ridgeback Builders", "Keystone Works", "Solid Ground", "Plumb Line", "Brick & Beam", "Level Up Builds"],
  flowers: ["Petal Post", "Wild Stem", "Bloom Room", "Stem & Story", "Fern & Fig", "Morning Bouquet"],
  craft: ["Northfield", "Fieldwork", "Common Ground", "Brightwater", "True North", "Harbor"],
};

/** A typical starting price (US dollars) and its unit, for the businesses that sell one thing. */
const PRICE: Record<string, [number, string]> = {
  coffee: [5, ""], juice: [7, ""], bakery: [6, ""], pizza: [16, ""], burger: [13, ""], sushi: [32, ""], dessert: [8, ""], cocktail: [14, ""],
  tea: [6, ""], honey: [14, ""], skincare: [38, ""], sneaker: [140, ""], fashion: [85, ""], candle: [32, ""], flowers: [55, ""], music: [28, ""],
  hotel: [220, "night"], ai: [20, "month"], tech: [19, "month"], fitness: [45, "month"], pets: [45, ""], education: [29, "month"],
};

const f = (id: string, test: RegExp, subject: string, backdrop: [string, string], scenes: Film["scenes"], moves: Film["moves"], names: Film["names"]): Film => ({
  id,
  test,
  subject,
  backdrop: [...backdrop, ACCENT[id]] as Film["backdrop"],
  scenes,
  moves,
  names,
  say: SAY[id],
  how: HOW[id],
  brands: BRANDS[id],
  ...(PRICE[id] ? { price: PRICE[id] } : {}),
});

export const FILMS: Film[] = [
  f("tea", /\b(tea|teas|matcha|chai|teahouse|bubble tea|boba)\b/i, "a tea bowl", ["matcha green", "#5E7A3A"],
    ["a few dried tea leaves floating in mid-air, centred, steam drifting past", "the leaves unfurling as hot water wraps around them in a slow spiral", "a plain ceramic bowl of frothy green tea with the unfurled leaves floating on top at two thirds of the width, steam rising, on the same seamless matcha green backdrop, the left 45% empty"],
    ["hot water spirals in and the leaves unfurl and turn", "a plain ceramic bowl glides up beneath the swirl and catches it, filling with frothy green tea as it moves to the right"],
    ["Leaf", "Steep", "Bowl"]),
  f("coffee", /\b(coffee|espresso|cafe|café|coffee shop|roaster|roastery|latte|barista)\b/i, "a ceramic coffee cup", ["deep espresso brown", "#2B1A12"],
    ["a handful of glossy roasted coffee beans floating in mid-air, centred, a soft oval shadow low in the frame", "the beans bursting into fine grounds and a frozen arc of dark coffee splashing upward, crema droplets suspended", "a ceramic cup full of coffee with a perfect crema, standing at two thirds of the width, a few beans resting beside it, the left 45% empty"],
    ["the beans tremble, crack and burst into grounds while a ribbon of coffee pours out of the burst", "the coffee arcs down and fills a cup that forms beneath it, the crema settling into a swirl"],
    ["Bean", "Brew", "Cup"]),
  f("juice", /\b(juice|juices|smoothie|smoothies|lemonade|drink|drinks|soda|beverage|beverages|coconut water|kombucha|energy drink)\b/i, "a glass bottle", ["saturated turquoise", "#0B8F8A"],
    ["one whole ripe fruit floating in mid-air, centred, a soft oval floor shadow low in the frame", "the fruit split into two halves flying apart with a frozen splash of juice, droplets and small fragments, the top third empty", "a clear glass bottle of juice with a white cap at two thirds of the width, a ring of juice around its base, one fruit half on each side, the left 45% empty"],
    ["the fruit trembles, a crack runs round its middle, and it splits while juice bursts out between the halves", "the splash gathers and spins up into a column that becomes the bottle, a cap drops onto it and the halves drift to rest beside it"],
    ["Fruit", "Burst", "Bottle"]),
  f("bakery", /\b(bakery|bakeries|bread|bakehouse|patisserie|pastry|pastries|croissant|croissants|bagel|bagels|sourdough|loaf)\b/i, "a golden loaf", ["warm flour cream", "#E9DCC6"],
    ["a mound of flour with a cracked egg and a pat of butter, centred, flour dust hanging in the light", "dough rising and folding in mid-air, flour bursting outward in a soft cloud", "a golden crusty loaf torn open to show its crumb, steam rising, at two thirds of the width, the left 45% empty"],
    ["the flour, egg and butter swirl together into a ball of dough that stretches and folds", "the dough rises, scores itself and bakes golden in one continuous turn, steam curling off it"],
    ["Flour", "Dough", "Loaf"]),
  f("pizza", /\b(pizza|pizzas|pizzeria|pasta|italian|trattoria)\b/i, "a wood-fired pizza", ["charred terracotta", "#7A2E1C"],
    ["a ball of dough with tomatoes, basil and mozzarella floating around it, centred", "the dough spinning flat in mid-air with sauce spiralling onto it and cheese falling like snow", "a blistered wood-fired pizza with one slice pulling away in a long cheese stretch, at two thirds of the width"],
    ["the dough spins open into a round base while the toppings orbit and drop onto it", "flames lick up from below, the crust blisters, and one slice lifts away with a long cheese pull"],
    ["Dough", "Spin", "Slice"]),
  f("burger", /\b(burger|burgers|grill|bbq|barbecue|steak|steaks|steakhouse|smash|fried chicken|wings|kebab|kebabs|shawarma|diner)\b/i, "a stacked burger", ["deep charcoal", "#141110"],
    ["every layer of a burger floating apart in a vertical stack, centred, bun on top", "the layers dropping together in slow motion, sauce and sesame seeds flying, a flash of flame underneath", "the finished burger, glossy and stacked high, at two thirds of the width, a few fries beside it"],
    ["the patty sears in a burst of flame while the cheese melts over its edge", "the layers fall into place one by one, the top bun lands and sesame seeds bounce"],
    ["Stack", "Sear", "Serve"]),
  f("sushi", /\b(sushi|japanese|ramen|izakaya|omakase|noodles|noodle bar|dumplings|poke)\b/i, "a piece of nigiri", ["ink black", "#0C0C0E"],
    ["a single slab of glistening fish and a mound of rice floating apart, centred", "a plain steel blade passing through the fish in slow motion, thin slices fanning out, grains of rice suspended", "three thin slices of the fish draped over three neat mounds of rice, floating in a row in mid-air at two thirds of the width, a few grains drifting, on the same seamless ink black backdrop, the left 45% empty"],
    ["the knife glides through the fish and slices fan out in the air", "the blade slides away as the slices drift down and drape over three mounds of rice gathering beneath them, the row floating to the right"],
    ["Cut", "Shape", "Serve"]),
  f("dessert", /\b(dessert|desserts|cake|cakes|cupcake|cupcakes|ice cream|gelato|chocolate|chocolatier|sweets|candy|confectionery|brownie|brownies|donut|donuts|doughnut|doughnuts|cookies|macarons)\b/i, "a dessert", ["soft blush pink", "#F2C6C2"],
    ["the raw ingredients of the dessert floating in mid-air: a cracked chocolate bar, berries and a swirl of cream, centred", "melted chocolate and cream twisting together in a frozen splash, berries tumbling through it", "the finished dessert, a glossy chocolate dome with berries on top and a drip of sauce down its side, floating at two thirds of the width, a soft shadow below, on the same seamless soft blush pink backdrop, the left 45% empty"],
    ["the chocolate melts and the cream spirals into it while the berries orbit", "the swirl tightens and sets into a glossy chocolate dome as it drifts to the right, the berries landing on top"],
    ["Melt", "Swirl", "Serve"]),
  f("cocktail", /\b(bar|bars|sports bar|wine bar|cocktail bar|cocktail|cocktails|wine|wines|winery|vineyard|brewery|beer|beers|spirits|gin|whisky|whiskey|rum|tequila|mezcal|sake|distillery|pub|tavern|taproom|speakeasy|lounge)\b/i, "a crystal glass", ["midnight blue", "#0E1424"],
    ["a single sphere of clear ice and a citrus twist floating in mid-air, centred, a faint glow behind", "liquor pouring in a glossy arc around the ice in slow motion, droplets frozen in the air", "a crystal glass with the drink and the ice sphere, at two thirds of the width, a twist of peel on the rim"],
    ["the ice turns slowly while an amber pour wraps around it", "the pour gathers into a glass that forms around the ice, the surface settling with a tiny ripple"],
    ["Ice", "Pour", "Glass"]),
  f("honey", /\b(honey|jam|jams|preserves|syrup|farm shop|deli|olive oil|maple)\b/i, "a glass jar", ["warm amber", "#C98A2B"],
    ["a honeycomb fragment floating in mid-air, centred, light glowing through its cells", "the same honeycomb piece at the same size and framing, honey pouring from a crack in it in a thick slow ribbon into a small plain glass jar below it, the whole jar in view", "the same honeycomb piece at the same size, now resting against a small plain glass jar full of honey at two thirds of the width, a wooden dipper across the jar's top, a slow drip down its side, on the same seamless warm amber backdrop, the left 45% empty"],
    ["honey begins to pour from the comb in a slow ribbon as a small plain glass jar glides up beneath it", "the ribbon thins and stops, the comb settles against the jar and a wooden dipper comes to rest across its top as everything glides to the right"],
    ["Comb", "Pour", "Jar"]),
  f("hotel", /\b(hotel|hotels|resort|resorts|villa|villas|travel|travel agent|travel agency|tour|tours|safari|safaris|retreat|glamping|camping|campsite|cabin|cabins|lodge|chalet|hostel|motel|holiday|holidays|airbnb|inn|guest ?house|b&b|bnb|cruise|cruises)\b/i, "a folded towel with a key", ["sun-bleached sand", "#E7DCC8"],
    ["a room key on a leather tag floating in mid-air, centred, sunlight across it", "linen sheets billowing in a slow wave as if caught by a sea breeze", "a neatly folded white towel with the room key on its leather tag resting on top, at two thirds of the width, on the same sand-coloured surface, warm sunlight raking across it, the left 45% empty"],
    ["the key turns and a breeze lifts white linen into a slow billowing wave", "the linen drifts down and folds itself into a neat towel, and the key drops softly onto it"],
    ["Arrive", "Unwind", "Stay"]),
  f("skincare", /\b(skincare|skin care|serum|serums|cosmetics|beauty|makeup|perfume|perfumes|fragrance|salon|spa|nails|nail salon|hair salon|barber|barbers|barbershop|lashes|brows|soap|soaps)\b/i, "a glass serum bottle", ["pale porcelain", "#EFE7E1"],
    ["a single drop of serum suspended in mid-air with a botanical sprig beside it, centred", "the drop bursting into a crown splash with petals and tiny bubbles suspended", "a frosted glass bottle with a dropper, at two thirds of the width, a petal resting at its base"],
    ["the drop falls and bursts into a slow crown splash among the petals", "the splash rises and gathers into the bottle, the dropper cap lowering onto it"],
    ["Drop", "Bloom", "Bottle"]),
  f("sneaker", /\b(sneaker|sneakers|shoe|shoes|footwear|trainers|running|boots)\b/i, "a sneaker", ["electric red", "#D7263D"],
    ["the parts of an unbranded sneaker floating apart in an exploded view: sole, an upper with blank smooth side panels, laces, centred", "the parts flying together in slow motion, the laces whipping through the air, the side panels plain and unmarked", "the finished unbranded sneaker with blank smooth side panels hovering at a three-quarter angle at two thirds of the width, a soft shadow below"],
    ["the sole, upper and laces fly together and lock into one shoe", "the shoe turns a half revolution and lands softly, the laces settling"],
    ["Parts", "Build", "Shoe"]),
  f("fashion", /\b(fashion|clothing|clothes|apparel|knitwear|denim|boutique|tailor|tailoring|label|garment|garments|jewelry|jewellery|rings|watch|watches|dress|dresses|bridal|streetwear|hoodies|t-shirts|accessories|handbags|bags|leather|eyewear|sunglasses)\b/i, "a folded garment", ["warm stone", "#D9D2C7"],
    ["a spool of thread and a swatch of fabric floating in mid-air, centred", "the fabric unfurling in a long slow wave, thread weaving through it", "the finished garment, plain with no label or lettering, hanging on an invisible line at two thirds of the width, moving gently, on the same seamless warm stone backdrop, the left 45% empty"],
    ["the thread unspools and weaves the swatch into a flowing sheet of fabric", "the sheet folds and shapes itself into the finished piece, which settles with a soft sway"],
    ["Thread", "Weave", "Wear"]),
  f("candle", /\b(candle|candles|home fragrance|homeware|homewares|interiors|interior design|furniture|lamp|lamps|lighting|decor|ceramic|ceramics|pottery|mug|mugs|vase|vases|rugs|bedding)\b/i, "a candle", ["dusky taupe", "#8C7B6B"],
    ["a block of wax and a curl of dried flowers floating in mid-air, centred", "the same wax block at the same size and framing, melting from below and pouring in a slow glossy ribbon into a plain tall ceramic vessel beneath it, petals drifting into it", "a plain tall white ceramic vessel with rounded shoulders, filled to the top with smooth wax, one lit wick with a steady flame, wax drips down its sides and a few dried petals around its base, at two thirds of the width, on the same seamless dusky taupe backdrop, the left 45% empty"],
    ["the wax softens and pours in a slow ribbon into a plain tall ceramic vessel that glides in beneath it, petals drifting down", "the pour slows and stops, the wax settles at the top of the vessel and the wick lights as it glides to the right"],
    ["Wax", "Pour", "Light"]),
  f("dental", /\b(dentist|dentists|dental|dentistry|orthodontist|orthodontics|teeth|smile|braces|implants)\b/i, "a bright white tooth model", ["calm teal", "#1BA39C"],
    ["a glossy white tooth model floating in mid-air, centred, a soft shadow below", "a gentle wave of clear water sweeping around the tooth with tiny bubbles", "the same white tooth model, now gleaming, moved to two thirds of the width, with a plain white toothbrush with a smooth handle and no lettering and a clear glass of water standing beside it, everything clean and bright, on the same seamless calm teal backdrop, the left 45% empty"],
    ["a ribbon of clear water sweeps around the tooth and it brightens", "the tooth glides to the right as the water gathers into a glass beside it and a plain white toothbrush lands next to it"],
    ["Check", "Clean", "Smile"]),
  f("fitness", /\b(gym|gyms|fitness|boxing|crossfit|yoga|pilates|training|trainer|personal trainer|athlete|athletes|sports|sport|martial|martial arts|marathon|golf|tennis|football|soccer|basketball|cricket|swimming|climbing|cycling|bootcamp|workout|workouts|kettlebell)\b/i, "a kettlebell", ["deep graphite", "#1A1B1E"],
    ["a kettlebell hanging in mid-air, chalk dust drifting around it, centred, a hard rim light", "a burst of chalk exploding outward as the kettlebell swings through the frame", "the kettlebell resting on the ground at two thirds of the width, its black finish clean, a little chalk settling around its base on the same seamless graphite backdrop, the left 45% empty"],
    ["chalk explodes as the weight swings in a heavy arc", "the swing slows and the weight lands on the floor, the chalk cloud drifting down"],
    ["Ready", "Lift", "Rest"]),
  f("health", /\b(clinic|clinics|doctor|doctors|health|healthcare|mental health|hospital|medical|therapy|therapist|physio|physiotherapy|chiropractor|osteopath|psychologist|counselling|counseling|nutritionist|dietitian|massage|acupuncture|wellness|care|home care|nursing|pharmacy)\b/i, "a leaf", ["soft sage", "#B9C9B4"],
    ["one fresh green leaf floating in mid-air, centred, a drop of water on it", "the water drop falling from the leaf in slow motion, fine droplets splashing out below it, the leaf floating above", "the same green leaf resting on a smooth grey stone floating in mid-air at two thirds of the width, a fresh drop of water on its tip, soft daylight, on the same seamless soft sage backdrop, the left 45% empty"],
    ["the drop slides off the leaf and falls, bursting into fine droplets", "a smooth grey stone glides up beneath the leaf, the leaf settles onto it and a new drop forms at its tip"],
    ["Breathe", "Restore", "Thrive"]),
  f("car", /\b(car|cars|sports cars?|ev|evs|electric vehicles?|motors|motor|garage|mechanic|dealership|dealer|auto|automotive|car wash|detailing|tyres|tires|bike|bikes|e-bike|e-bikes|bicycle|bicycles|motorcycle|motorcycles|scooter|scooters)\b/i, "a sports car", ["gunmetal studio", "#16181C"],
    ["a single alloy wheel spinning slowly in mid-air under a strip light, centred", "the body panels of a sleek original electric concept coupe flying together around the chassis in slow motion, sparks of light along the seams", "the finished car, a sleek original electric concept coupe with a seamless body and a thin light bar across its smooth nose, at a three-quarter front angle at two thirds of the width, light bars reflected along its body"],
    ["light sweeps across the wheel and the chassis assembles behind it", "the panels lock into place and the headlights flick on"],
    ["Wheel", "Build", "Drive"]),
  f("property", /\b(real estate|property|properties|apartment|apartments|homes|realtor|realty|estate agent|estate agents|residences|condo|condos|tower|architect|architects|architecture|interior)\b/i, "a scale model of a building", ["warm concrete", "#B9B2A6"],
    ["a single block of white architectural foam floating in mid-air, centred, hard sunlight raking across it", "the block splitting into floors that slide out and stack in slow motion", "the same white slabs pressed together into a finished white scale model of a modern building with windows and terraces, the same size as the stack, at two thirds of the width, a few tiny trees beside it, in the same soft light on the same seamless warm concrete backdrop, the left 45% empty"],
    ["the block slices into floors that slide apart and stack upward", "the slabs press together into the finished building as it glides to the right, windows and terraces pressing out of it"],
    ["Plan", "Build", "Live"]),
  f("ai", /\b(ai|a\.i\.|gpt|llm|agent|agents|ai agents?|machine learning|chatbot|chatbots|copilot|neural)\b/i, "a glowing orb", ["pure black", "#000000"],
    ["a small sphere of liquid light floating in mid-air, centred, a faint glow on the floor", "the sphere unfolding into thousands of fine light threads that weave into a lattice", "the lattice folded into a calm glowing orb at two thirds of the width, a soft halo, on the same seamless pure black backdrop, the left 45% empty"],
    ["the sphere pulses and unravels into flowing threads of light", "the threads weave into a lattice that folds into a calm, steady orb"],
    ["Signal", "Think", "Answer"]),
  f("tech", /\b(saas|software|app|apps|platform|api|developer|developers|dashboard|startup|tool|tools|crm|b2b|cloud|data|smartwatch|wearable|wearables|robot|robots|robotics|gadget|gadgets|electronics|hardware|iot)\b/i, "a glass device", ["deep indigo", "#14122B"],
    ["one glowing glass tile floating in mid-air, centred, its edges catching a violet rim light", "the tile multiplying into a cascade of glass panels that fan out and rotate", "a sleek unbranded laptop seen from the front at two thirds of the width, its screen glowing with soft abstract violet panels and no text, the glass panels settling behind it as a soft glow, on the same seamless deep indigo backdrop, the left 45% empty"],
    ["the tile splits into panels that fan out and turn in a slow cascade", "the panels fly into the laptop screen and become soft glowing panels on it"],
    ["Idea", "Flow", "Product"]),
  f("finance", /\b(crypto|bitcoin|exchange|fintech|bank|banking|payment|payments|wealth|invest|investing|investment|investments|savings|wallet|trading|insurance|accounting|accountant|accountants|bookkeeping|tax|taxes|mortgage|mortgages|loan|loans|lending|budget|budgeting)\b/i, "a metal card", ["deep navy", "#0E1B2C"],
    ["one gold coin standing on its edge in mid-air, centred, a hard rim light", "the coin spinning and splitting into a cascade of thin gold plates", "a blank brushed-metal card with no printing, numbers or logo, at a slight angle at two thirds of the width, the plates settling behind it as a soft gold glow, on the same seamless deep navy backdrop, the left 45% empty"],
    ["the coin spins faster and splits into a cascade of plates", "the plates press together into a single blank brushed-metal card that tilts towards us"],
    ["Save", "Grow", "Spend"]),
  f("pets", /\b(pet|pets|pet care|pet shop|pet store|dog|dogs|puppy|puppies|cat|cats|kitten|kittens|vet|vets|veterinary|grooming|groomer|kennel|kennels|cattery|animal|animals)\b/i, "a dog", ["sunny yellow", "#F4C542"],
    ["a tennis ball floating in mid-air, centred, a soft floor shadow", "the plain unbranded ball bouncing in slow motion while a happy dog leaps into frame to catch it", "the dog sitting proudly with the plain ball at its paws at two thirds of the width, tail mid-wag, on the same seamless sunny yellow backdrop, the left 45% empty"],
    ["the ball drops and bounces high while a dog leaps up after it", "the dog lands with the ball and sits, looking straight at us"],
    ["Play", "Fetch", "Home"]),
  f("education", /\b(school|schools|academy|course|courses|tutor|tutors|tutoring|tuition|university|college|learning|lessons|kids|nursery|daycare|preschool|kindergarten|montessori|language|languages|language school)\b/i, "an open book", ["chalkboard green", "#24443A"],
    ["a closed hardback book floating in mid-air, centred, a pencil beside it", "the plain clothbound book with a blank cover falling open, its blank cream pages fanning in a slow wave, small paper shapes lifting off them", "the open book with blank cream pages resting at two thirds of the width, a paper plane resting on it, on the same seamless chalkboard green backdrop, the left 45% empty"],
    ["the cover swings open and the pages fan out in a wave", "a page folds itself into a paper plane that glides down onto the book"],
    ["Open", "Learn", "Fly"]),
  f("music", /\b(music|musician|musicians|band|bands|dj|djs|record|records|record label|vinyl|podcast|podcasts|producer|label|guitar|piano|drums|singer|songwriter|jazz|concert|concerts|headphones|speakers|audio)\b/i, "a vinyl record", ["deep plum", "#2A1530"],
    ["a vinyl record standing on its edge in mid-air, centred, its grooves catching a rim light", "the record spinning and sound waves rippling out of it as rings of light", "the record lying flat and spinning on a plain matte black turntable with no markings, the tonearm down, faint rings of light fading around it, at two thirds of the width, on the same seamless deep plum backdrop, the left 45% empty"],
    ["the record spins and rings of light ripple outward from its grooves", "the spinning record tips down flat onto a plain turntable that glides in beneath it and the tonearm swings over"],
    ["Press", "Play", "Feel"]),
  f("photo", /\b(photographer|photographers|photography|photo studio|camera|cameras|film|filmmaker|filmmakers|videographer|videography|video production|wedding|weddings)\b/i, "a film camera", ["darkroom red", "#3A0F10"],
    ["an unbranded vintage film camera with a blank smooth top plate floating in mid-air, centred, a soft rim light", "the shutter firing in slow motion with prints flying out like cards", "the same silver and black vintage film camera with its blank smooth top plate, lens facing us, floating at two thirds of the width, a loose fan of white prints drifting beside it, on the same seamless darkroom red backdrop, the left 45% empty"],
    ["the shutter clicks open and photographs fly out like a deck of cards", "the prints slow and drift into a loose fan beside the camera as it glides to the right, its lens still facing us"],
    ["Frame", "Shoot", "Print"]),
  f("construction", /\b(construction|builder|builders|contractor|contractors|plumber|plumbers|plumbing|electrician|electricians|roofing|roofer|renovation|renovations|carpentry|carpenter|joinery|trades|handyman|cleaning|cleaners|landscaping|landscaper|solar|hvac|flooring|scaffolding|demolition)\b/i, "a hard hat", ["safety orange", "#E8651A"],
    ["a single steel bolt and a wrench floating in mid-air, centred, a hard work light", "beams and bricks flying together in slow motion, dust bursting off them", "a plain unmarked hard hat resting on a stack of timber at two thirds of the width, dust settling in a shaft of light, on the same seamless safety orange backdrop, the left 45% empty"],
    ["the wrench turns the bolt and beams swing in around it", "the beams and bricks lock together and a plain hard hat lands on top"],
    ["Plan", "Build", "Done"]),
  f("flowers", /\b(florist|florists|flowers|flower|plants|plant|garden|gardens|gardening|nursery|botanical|bouquet|bouquets)\b/i, "a bouquet", ["blush petal", "#E9B7B4"],
    ["a single closed bud floating in mid-air, centred, a dew drop on it", "the bud blooming in slow motion, petals unfurling and a few drifting away", "the same flower fully open, its stem tied with a thin silk ribbon, a few loose petals drifting below it, at two thirds of the width, on the same seamless blush petal backdrop, the left 45% empty"],
    ["the bud opens petal by petal in a slow bloom", "the open flower turns slowly and drifts to the right as a silk ribbon winds around its stem, petals drifting down"],
    ["Bud", "Bloom", "Bouquet"]),
  // For a business whose idea names no subject (a law firm, a consultancy, an agency): an abstract
  // glass sculpture that suits any kind of work. Never matched by words, only picked as a fallback.
  f("craft", /(?!)/, "a glass sculpture", ["soft graphite", "#1C1D21"],
    ["a smooth glass sculpture, a looping knot, floating in mid-air, centred, light bending through it", "the knot unwinding into ribbons of light that spiral outward, a few fine sparks suspended", "the glass knot whole again, floating at two thirds of the width, a faint glow reflected below it, a few sparks fading, on the same seamless soft graphite backdrop, the left 45% empty"],
    ["the knot turns and unwinds into ribbons of light that spiral out", "the ribbons wind back into the glass knot as it drifts to the right and settles, still floating"],
    ["Idea", "Craft", "Result"]),
];

/** A film for each library folder, when the idea names no subject. */
export const FOLDER_FILM: Record<string, string> = {
  portfolio: "craft", "saas-tech": "tech", "ai-products": "ai", "restaurant-food": "burger", "real-estate": "property", "ecommerce-fashion": "fashion",
  "agency-creative": "craft", "finance-crypto": "finance", "health-wellness": "health", "travel-hospitality": "hotel", "automotive-industry": "car", "3d-interactive": "ai",
  general: "craft",
};

/** Where each film's business belongs: the library folders whose sections suit it and the kinds of
 * business (lib/categories.ts) whose words suit it, best first. An idea that names its subject but
 * whose other words point elsewhere ("yoga studio" reads as a design studio) is set right by these. */
export const FILM_HOME: Record<string, { folders: string[]; kinds: string[] }> = {
  coffee: { folders: ["restaurant-food", "ecommerce-fashion"], kinds: ["food", "shop"] },
  juice: { folders: ["restaurant-food", "ecommerce-fashion"], kinds: ["food", "shop"] },
  bakery: { folders: ["restaurant-food", "ecommerce-fashion"], kinds: ["food", "shop"] },
  pizza: { folders: ["restaurant-food"], kinds: ["food"] },
  burger: { folders: ["restaurant-food"], kinds: ["food"] },
  sushi: { folders: ["restaurant-food"], kinds: ["food"] },
  dessert: { folders: ["restaurant-food", "ecommerce-fashion"], kinds: ["food", "shop"] },
  cocktail: { folders: ["restaurant-food", "ecommerce-fashion", "travel-hospitality"], kinds: ["food", "shop", "events", "hotel"] },
  tea: { folders: ["restaurant-food", "ecommerce-fashion"], kinds: ["food", "shop"] },
  honey: { folders: ["ecommerce-fashion", "restaurant-food"], kinds: ["shop", "food"] },
  hotel: { folders: ["travel-hospitality"], kinds: ["hotel", "events"] },
  skincare: { folders: ["ecommerce-fashion", "health-wellness"], kinds: ["beauty", "shop", "health"] },
  sneaker: { folders: ["ecommerce-fashion"], kinds: ["shop"] },
  fashion: { folders: ["ecommerce-fashion", "portfolio", "agency-creative"], kinds: ["shop", "events"] },
  candle: { folders: ["ecommerce-fashion", "agency-creative"], kinds: ["shop", "agency"] },
  dental: { folders: ["health-wellness"], kinds: ["dentist"] },
  fitness: { folders: ["health-wellness"], kinds: ["fitness", "health", "school"] },
  health: { folders: ["health-wellness"], kinds: ["health", "hospital", "consulting", "beauty"] },
  car: { folders: ["automotive-industry", "ecommerce-fashion"], kinds: ["auto", "shop", "product"] },
  property: { folders: ["real-estate"], kinds: ["property", "trades"] },
  ai: { folders: ["ai-products", "saas-tech"], kinds: ["product"] },
  tech: { folders: ["saas-tech", "ai-products", "3d-interactive"], kinds: ["product", "agency"] },
  finance: { folders: ["finance-crypto"], kinds: ["product", "consulting", "law"] },
  pets: { folders: ["health-wellness", "ecommerce-fashion"], kinds: ["pets", "shop"] },
  education: { folders: ["saas-tech", "agency-creative"], kinds: ["school", "consulting", "product"] },
  music: { folders: ["agency-creative", "portfolio", "ecommerce-fashion"], kinds: ["creator", "events", "agency", "shop"] },
  photo: { folders: ["agency-creative", "portfolio"], kinds: ["photo", "events", "agency", "creator"] },
  construction: { folders: ["automotive-industry", "real-estate"], kinds: ["trades", "property"] },
  flowers: { folders: ["ecommerce-fashion", "health-wellness"], kinds: ["shop", "events"] },
  craft: { folders: ["agency-creative", "portfolio"], kinds: [] },
};

/** Services that suit a subject better than its kind of business's own list: `sell` when the idea
 * sells things (a brand, a shop, a dealership), `serve` when it is a place people visit. A film
 * with neither keeps its kind's list (lib/categories.ts). */
export const FILM_SERVICES: Record<string, { sell?: string[]; serve?: string[] }> = {
  skincare: { sell: ["Serums", "Cleansers", "Moisturisers", "Gift sets"], serve: ["Facials", "Skin consultations", "Peels and treatments", "Aftercare plans"] },
  flowers: { sell: ["Weekly bouquets", "Wedding flowers", "Event styling", "Delivery"], serve: ["Weekly bouquets", "Wedding flowers", "Event styling", "Delivery"] },
  car: { sell: ["New cars", "Approved used", "Test drives", "Finance and part exchange"] },
  honey: { sell: ["Raw honey", "Honeycomb", "Gift boxes", "Wholesale"] },
  tea: { sell: ["Loose leaf tea", "Tea sets", "Gift boxes", "Subscriptions"] },
  juice: { sell: ["Cold-pressed juices", "Smoothies", "Cleanses", "Subscriptions"], serve: ["Cold-pressed juices", "Smoothies", "Bowls", "Takeaway"] },
  candle: { sell: ["Candles", "Diffusers", "Gift sets", "Custom scents"] },
  music: { sell: ["New releases", "Live shows", "Merch", "Studio sessions"], serve: ["New releases", "Live shows", "Merch", "Studio sessions"] },
  cocktail: { sell: ["Signature spirits", "Gift sets", "Tasting sessions", "Private events"] },
  coffee: { sell: ["Single-origin beans", "Subscriptions", "Brewing kit", "Gift boxes"] },
};

/** Whether an idea sells things rather than receiving visitors. */
export const SELLS = /\b(brand|brands|products?|online|e-?commerce|webshop|sell|selling|sells|dealer|dealers|dealership|showroom|range|subscriptions?|delivery|delivers|roastery|roasters?|apiary|beekeepers?)\b/i;

/** Words that often describe some other subject ("sports cars", "coffee bar", "pet care", "kids
 * football"): they count for half as much as a word that names the subject itself. A phrase of two
 * words or more ("coconut water", "record label") counts for more than either. */
const WEAK = new Set([
  "sports", "sport", "running", "training", "trainer", "label", "film", "record", "records", "care", "data", "tool", "tools", "app", "apps", "platform", "cloud",
  "startup", "smile", "interior", "kids", "nursery", "bar", "bars", "exchange", "tower", "drink", "drinks", "clinic", "clinics", "agent", "agents", "tour", "tours",
  "garden", "gardens", "deli", "boutique", "decor", "lighting", "lounge", "health", "audio", "speakers", "lessons", "learning", "rings", "bags", "boots", "tax", "budget",
  "wellness", "animal", "animals", "garage", "wedding", "weddings", "camera", "cameras", "grill", "italian", "japanese", "producer", "band", "tools",
]);

const GLOBAL = new Map<Film, RegExp>();

/** How strongly an idea calls for each film, best first: the sum of its distinct matching words
 * (a phrase 3, a word 2, a weak word 1); a tie goes to the film named earliest in the idea. */
export function scoreFilms(idea: string): { film: Film; score: number; at: number }[] {
  const out: { film: Film; score: number; at: number }[] = [];
  for (const film of FILMS) {
    let rx = GLOBAL.get(film);
    if (!rx) GLOBAL.set(film, (rx = new RegExp(film.test.source, "gi")));
    const seen = new Set<string>();
    let score = 0;
    let at = Infinity;
    for (const m of idea.matchAll(rx)) {
      const w = m[0].toLowerCase();
      at = Math.min(at, m.index ?? 0);
      if (seen.has(w)) continue;
      seen.add(w);
      score += /\s/.test(w) ? 3 : WEAK.has(w) ? 1 : 2;
    }
    if (score) out.push({ film, score, at });
  }
  return out.sort((a, b) => b.score - a.score || a.at - b.at);
}

/** The film an idea names by its own words, if any. */
export function matchFilm(idea: string): Film | undefined {
  return scoreFilms(idea)[0]?.film;
}

/** Fruit an idea may name in another form ("lemonade" is lemons). */
const FRUIT_WORDS: Record<string, string> = { lemonade: "lemon", limeade: "lime", "orange juice": "orange", oj: "orange", berries: "berry" };

const FRUITS = ["coconut", "orange", "lemon", "lime", "mango", "strawberry", "apple", "watermelon", "pineapple", "peach", "pomegranate", "grapefruit", "passion fruit", "cherry", "raspberry", "blueberry", "kiwi", "guava", "banana", "cocoa", "vanilla"];

/** The film for an idea: the subject it names, else its folder's. A fruit the idea names takes the
 * place of "fruit" everywhere in the film. */
export function filmFor(idea: string, folder: string): Film {
  const film = matchFilm(idea) ?? FILMS.find((x) => x.id === FOLDER_FILM[folder]) ?? FILMS.find((x) => x.id === "craft")!;
  const alias = Object.keys(FRUIT_WORDS).find((w) => new RegExp(`\\b${w}\\b`, "i").test(idea));
  const fruit = film.id === "juice" || film.id === "dessert" || film.id === "honey" ? (FRUITS.find((x) => new RegExp(`\\b${x.endsWith("y") ? x.slice(0, -1) + "(y|ies)" : x + "(e?s)?"}\\b`, "i").test(idea)) ?? (alias ? FRUIT_WORDS[alias] : undefined)) : undefined;
  const cap = (w: string) => w[0].toUpperCase() + w.slice(1);
  const put = (t: string) =>
    ((t2) => (fruit ? t2.replace(/\bfruit\b/g, fruit).replace(/\bFruit\b/g, cap(fruit)).replace(/\bjuice\b/g, fruit === "coconut" ? "coconut water" : `${fruit} juice`) : t2))(t.replace(/\{fruit\}/g, fruit ?? "source"));
  const map = <T extends string[]>(xs: T) => xs.map(put) as T;
  return { ...film, scenes: map(film.scenes), moves: map(film.moves), names: map(film.names), say: map(film.say), how: put(film.how) };
}
