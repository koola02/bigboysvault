// MEADOWLIGHT — the item database (Tutorial Part 11.4). Every thing the player can hold, buy, sell, grow, catch, cook,
// gift or collect is one entry here. Furniture and clothing come from their own catalogs (build/furniture.js,
// char/wardrobe.js) and are registered at start-up with init({ furniture, wardrobe }).
//
// Item: { id, name, kind, glyph, color, price, sell, stack, desc, tags[], unlock, ...kind data }
//   kind    seed | crop | flower | fish | ingredient | forage | dish | tool | gift | collectible | fertiliser | book |
//           bag | permit | furniture | clothing
//   glyph   one of GLYPHS: the UI draws a small icon for it, tinted with `color` (a palette hex)
//   price   the shop price in coins (0 = not sold in shops); sell = what a shop pays for one (quality 1)
//   stack   the most of it one inventory slot holds (furniture and clothing never use slots: they go to the home
//           furniture box and the wardrobe)
//   unlock  the player level from which shops offer it

import { CLOTH, FLOWER, GRASS, WATER, WOOD, METAL, UI, ROOF, FOLIAGE, ROCK, CREAM, BARK, FABRIC, GROUND, LAMP, WALL } from '../core/palette.js';

export const GLYPHS = ['seed', 'sprout', 'root', 'fruit', 'leafy', 'gourd', 'grain', 'berry', 'flower', 'fish', 'shell',
  'leaf', 'mushroom', 'nut', 'egg', 'bottle', 'jar', 'cheese', 'bread', 'bowl', 'plate', 'cake', 'cup', 'can', 'hoe', 'rod',
  'basket', 'book', 'gift', 'gem', 'feather', 'cone', 'stone', 'star', 'chair', 'shirt', 'hat', 'shoe', 'bag', 'scroll',
  'sack', 'candle'];
export const KINDS = ['seed', 'crop', 'flower', 'fish', 'ingredient', 'forage', 'dish', 'tool', 'gift', 'collectible',
  'fertiliser', 'book', 'bag', 'permit', 'furniture', 'clothing'];
export const QUALITY = { 1: { name: 'Fresh', mult: 1 }, 2: { name: 'Fine', mult: 1.25 }, 3: { name: 'Perfect', mult: 1.6 } };

// ---------------------------------------------------------------- crops (vegetables) and flowers: the garden reads these
// days: game days to ripen (watered each day); regrow: days to ripen again after a harvest (0 = one harvest);
// yield: [min, max] per harvest; likes: 'sun' | 'shade' | 'any' (bed light) and weather it enjoys (better quality)
export const CROPS = {
  radish: { name: 'Radish', type: 'veg', days: 1, regrow: 0, yield: [1, 2], seed: 12, sell: 26, likes: 'any', weather: ['cloudy', 'rain'], glyph: 'root', color: CLOTH.berry, unlock: 1, desc: 'Crisp, peppery and ready in a single day.' },
  carrot: { name: 'Carrot', type: 'veg', days: 2, regrow: 0, yield: [1, 2], seed: 20, sell: 40, likes: 'sun', weather: [], glyph: 'root', color: CLOTH.coral, unlock: 1, desc: 'Sweet orange roots. A garden classic.' },
  lettuce: { name: 'Lettuce', type: 'veg', days: 2, regrow: 0, yield: [1, 2], seed: 15, sell: 32, likes: 'shade', weather: ['cloudy', 'rain'], glyph: 'leafy', color: GRASS.spring, unlock: 1, desc: 'Soft green leaves that love cool, cloudy days.' },
  potato: { name: 'Potato', type: 'veg', days: 2, regrow: 0, yield: [2, 3], seed: 25, sell: 24, likes: 'any', weather: [], glyph: 'root', color: CLOTH.camel, unlock: 2, desc: 'Humble and generous: every plant gives a handful.' },
  tomato: { name: 'Tomato', type: 'veg', days: 3, regrow: 2, yield: [2, 3], seed: 40, sell: 28, likes: 'sun', weather: ['sunny'], glyph: 'fruit', color: ROOF.red, unlock: 3, desc: 'Sun-warmed and juicy. Keeps fruiting after each picking.' },
  cabbage: { name: 'Cabbage', type: 'veg', days: 3, regrow: 0, yield: [1, 1], seed: 45, sell: 118, likes: 'shade', weather: ['cloudy'], glyph: 'leafy', color: GRASS.meadow, unlock: 4, desc: 'A round, heavy head of leaves.' },
  strawberry: { name: 'Strawberry', type: 'veg', days: 3, regrow: 2, yield: [2, 3], seed: 60, sell: 32, likes: 'sun', weather: ['sunny'], glyph: 'berry', color: FLOWER.rose[0], unlock: 5, desc: 'Little red treasures. The plant fruits again and again.' },
  corn: { name: 'Corn', type: 'veg', days: 4, regrow: 0, yield: [2, 3], seed: 55, sell: 56, likes: 'sun', weather: ['sunny'], glyph: 'grain', color: FLOWER.sunflower[0], unlock: 7, desc: 'Tall stalks with golden ears.' },
  eggplant: { name: 'Eggplant', type: 'veg', days: 3, regrow: 2, yield: [1, 2], seed: 50, sell: 44, likes: 'sun', weather: [], glyph: 'fruit', color: CLOTH.plum, unlock: 9, desc: 'Glossy purple fruit for bakes and stews.' },
  pepper: { name: 'Bell Pepper', type: 'veg', days: 3, regrow: 2, yield: [1, 2], seed: 50, sell: 46, likes: 'sun', weather: ['sunny'], glyph: 'fruit', color: CLOTH.mustard, unlock: 11, desc: 'Sweet and crunchy, sunny yellow.' },
  pumpkin: { name: 'Pumpkin', type: 'veg', days: 5, regrow: 0, yield: [1, 1], seed: 90, sell: 360, likes: 'any', weather: [], glyph: 'gourd', color: ROOF.terracotta, unlock: 13, desc: 'A proud, round pumpkin. Worth the wait.' },
  watermelon: { name: 'Watermelon', type: 'veg', days: 5, regrow: 0, yield: [1, 1], seed: 110, sell: 420, likes: 'sun', weather: ['sunny'], glyph: 'gourd', color: CLOTH.forest, unlock: 16, desc: 'Heavy, striped and sweet as summer.' },
  // flowers: harvest them for bouquets and gifts, or leave them blooming as decoration (they never fade)
  daisy: { name: 'Daisy', type: 'flower', days: 1, regrow: 0, yield: [1, 3], seed: 15, sell: 18, likes: 'any', weather: [], glyph: 'flower', color: FLOWER.daisy[0], variants: FLOWER.daisy, unlock: 1, desc: 'Cheerful little faces. Blooms in a day.' },
  tulip: { name: 'Tulip', type: 'flower', days: 2, regrow: 0, yield: [1, 2], seed: 25, sell: 40, likes: 'sun', weather: [], glyph: 'flower', color: FLOWER.tulip[0], variants: FLOWER.tulip, unlock: 1, desc: 'Cups of colour in six cheerful shades.' },
  sunflower: { name: 'Sunflower', type: 'flower', days: 3, regrow: 0, yield: [1, 1], seed: 40, sell: 110, likes: 'sun', weather: ['sunny'], glyph: 'flower', color: FLOWER.sunflower[0], variants: FLOWER.sunflower, unlock: 3, desc: 'Tall and golden, always facing the light.' },
  cosmos: { name: 'Cosmos', type: 'flower', days: 2, regrow: 0, yield: [1, 2], seed: 30, sell: 42, likes: 'any', weather: [], glyph: 'flower', color: FLOWER.wild[1], variants: FLOWER.wild, unlock: 4, desc: 'Airy petals that dance over the meadow.' },
  rose: { name: 'Rose', type: 'flower', days: 3, regrow: 3, yield: [1, 2], seed: 70, sell: 70, likes: 'sun', weather: ['sunny'], glyph: 'flower', color: FLOWER.rose[0], variants: FLOWER.rose, unlock: 6, desc: 'The classic gift. Blooms again after cutting.' },
  lavender: { name: 'Lavender', type: 'flower', days: 3, regrow: 3, yield: [1, 3], seed: 60, sell: 44, likes: 'sun', weather: ['sunny'], glyph: 'flower', color: FLOWER.lavender[0], variants: FLOWER.lavender, unlock: 8, desc: 'Calming scent; bakers love it in honey cake.' },
  lily: { name: 'Lily', type: 'flower', days: 3, regrow: 0, yield: [1, 2], seed: 65, sell: 82, likes: 'shade', weather: ['cloudy'], glyph: 'flower', color: FLOWER.lily[0], variants: FLOWER.lily, unlock: 10, desc: 'Graceful trumpets that prefer a little shade.' },
  hydrangea: { name: 'Hydrangea', type: 'flower', days: 4, regrow: 3, yield: [1, 1], seed: 95, sell: 150, likes: 'shade', weather: ['rain'], glyph: 'flower', color: FLOWER.hydrangea[0], variants: FLOWER.hydrangea, unlock: 12, desc: 'Big soft clouds of blossom. Loves a rainy day.' },
  peony: { name: 'Peony', type: 'flower', days: 4, regrow: 0, yield: [1, 1], seed: 120, sell: 260, likes: 'shade', weather: [], glyph: 'flower', color: FLOWER.tulip[3], variants: [FLOWER.tulip[3], FLOWER.rose[1], CREAM], unlock: 15, desc: 'Lush, ruffled and rare. The pride of any garden.' },
};

// ---------------------------------------------------------------- fish (33 species across the four waters)
// water: lake | river | sea | pond; spots: only these fishing spots (optional); times: parts of day ('morning' 5-10,
// 'day' 10-17, 'evening' 17-21, 'night' 21-5) or 'any'; weather: list or 'any'; size: [min, max] cm;
// diff: 1 calm .. 5 fierce (the reel minigame); style: calm | darter | sinker | jumper
const ANY = 'any';
export const FISH = {
  // Mirror Lake (Lake Dock)
  bluegill: { name: 'Sunny Bluegill', water: 'lake', rarity: 'common', times: ANY, weather: ANY, size: [10, 22], sell: 22, diff: 1, style: 'calm', color: WATER.lake, desc: 'A friendly little fish with a sunny belly.' },
  perch: { name: 'Golden Perch', water: 'lake', rarity: 'common', times: ['morning', 'day'], weather: ANY, size: [15, 30], sell: 28, diff: 1, style: 'darter', color: FLOWER.sunflower[0], desc: 'Striped gold; bites best in daylight.' },
  crucian: { name: 'Crucian Carp', water: 'lake', rarity: 'common', times: ANY, weather: ANY, size: [12, 28], sell: 24, diff: 1, style: 'sinker', color: WOOD.honey, desc: 'Round and bronze, never in a hurry.' },
  rainbow_trout: { name: 'Rainbow Trout', water: 'lake', rarity: 'uncommon', times: ['morning', 'evening'], weather: ANY, size: [25, 55], sell: 72, diff: 2, style: 'jumper', color: CLOTH.rose, desc: 'A shimmer of pink along its side. Loves the soft light.' },
  ribbon_pike: { name: 'Ribbon Pike', water: 'lake', rarity: 'uncommon', times: ['day', 'evening'], weather: ANY, size: [40, 90], sell: 96, diff: 3, style: 'darter', color: GRASS.deep, desc: 'Long and quick. Hold steady when it runs.' },
  mirror_carp: { name: 'Mirror Carp', water: 'lake', rarity: 'uncommon', times: ANY, weather: ['cloudy', 'rain'], size: [35, 70], sell: 88, diff: 2, style: 'sinker', color: METAL.silver, desc: 'Big mirror scales. Comes up when the sky is grey.' },
  moon_catfish: { name: 'Moonwhisker Catfish', water: 'lake', rarity: 'rare', times: ['night'], weather: ANY, size: [50, 110], sell: 230, diff: 3, style: 'sinker', color: ROCK[3], desc: 'Only stirs under the moon. Long, gentle whiskers.' },
  lantern_koi: { name: 'Lantern Koi', water: 'lake', rarity: 'legendary', times: ['evening', 'night'], weather: ['rain'], size: [60, 90], sell: 950, diff: 5, style: 'jumper', color: LAMP.warm, desc: 'The spirit of Mirror Lake. Glows like a paper lantern on rainy nights.' },
  // rivers (River Bend, Falls Pool)
  minnow: { name: 'Silver Minnow', water: 'river', rarity: 'common', times: ANY, weather: ANY, size: [4, 9], sell: 12, diff: 1, style: 'darter', color: METAL.silver, desc: 'Tiny, quick and everywhere.' },
  dace: { name: 'River Dace', water: 'river', rarity: 'common', times: ['morning', 'day'], weather: ANY, size: [12, 25], sell: 22, diff: 1, style: 'darter', color: WATER.river, desc: 'A slim silver swimmer of the current.' },
  chub: { name: 'Round Chub', water: 'river', rarity: 'common', times: ANY, weather: ANY, size: [20, 40], sell: 28, diff: 2, style: 'sinker', color: WOOD.oak, desc: 'Chunky and curious.' },
  brook_trout: { name: 'Brook Trout', water: 'river', rarity: 'uncommon', times: ['morning', 'evening'], weather: ANY, size: [20, 45], sell: 68, diff: 2, style: 'jumper', color: FOLIAGE.maple[0], desc: 'Speckled with orange, likes cool running water.' },
  grayling: { name: 'Sail Grayling', water: 'river', rarity: 'uncommon', times: ['day'], weather: ['sunny', 'cloudy'], size: [25, 45], sell: 78, diff: 2, style: 'darter', color: FABRIC.lilac, desc: 'A tall, sail-like fin that shines violet.' },
  velvet_eel: { name: 'Velvet Eel', water: 'river', rarity: 'rare', times: ['evening', 'night'], weather: ANY, size: [50, 100], sell: 185, diff: 4, style: 'sinker', color: BARK.dark, desc: 'Slips through the dark water like a ribbon.' },
  cascade_salmon: { name: 'Cascade Salmon', water: 'river', spots: ['falls'], rarity: 'rare', times: ['morning', 'day'], weather: ANY, size: [50, 90], sell: 270, diff: 4, style: 'jumper', color: CLOTH.coral, desc: 'Leaps the falls on strong silver fins. Only at the Falls Pool.' },
  rainbowfin: { name: 'Waterfall Rainbowfin', water: 'river', spots: ['falls'], rarity: 'legendary', times: ANY, weather: ['rain'], size: [40, 70], sell: 1000, diff: 5, style: 'jumper', color: FLOWER.hydrangea[1], desc: 'Seen only in the spray of the falls on a rainy day; its fins hold every colour.' },
  // the sea (Pier End)
  sardine: { name: 'Sea Sardine', water: 'sea', rarity: 'common', times: ANY, weather: ANY, size: [10, 20], sell: 14, diff: 1, style: 'darter', color: WATER.sea, desc: 'Silver flashes that swim in great shoals.' },
  beach_crab: { name: 'Beach Crab', water: 'sea', rarity: 'common', times: ['evening', 'night'], weather: ANY, size: [8, 15], sell: 20, diff: 1, style: 'sinker', color: CLOTH.red, desc: 'Grumbles sideways, but means well.' },
  mackerel: { name: 'Striped Mackerel', water: 'sea', rarity: 'common', times: ['morning', 'day'], weather: ANY, size: [25, 45], sell: 32, diff: 2, style: 'darter', color: CLOTH.teal, desc: 'Blue-green stripes, quick on the line.' },
  sea_bream: { name: 'Rosy Sea Bream', water: 'sea', rarity: 'uncommon', times: ANY, weather: ['sunny', 'cloudy'], size: [25, 50], sell: 82, diff: 2, style: 'calm', color: FLOWER.tulip[3], desc: 'A lucky pink fish, often served at celebrations.' },
  flounder: { name: 'Sand Flounder', water: 'sea', rarity: 'uncommon', times: ['day', 'evening'], weather: ANY, size: [25, 50], sell: 76, diff: 2, style: 'sinker', color: GROUND.sand, desc: 'Lies flat in the sand with both eyes on top.' },
  pearl_squid: { name: 'Pearl Squid', water: 'sea', rarity: 'uncommon', times: ['evening', 'night'], weather: ANY, size: [20, 40], sell: 72, diff: 3, style: 'darter', color: CREAM, desc: 'Shines softly in the evening water.' },
  puffer: { name: 'Puff Pufferfish', water: 'sea', rarity: 'uncommon', times: ['day'], weather: ['sunny'], size: [15, 30], sell: 92, diff: 2, style: 'calm', color: FLOWER.daisy[1], desc: 'Puffs up when surprised. Very round, very proud.' },
  coral_tang: { name: 'Coral Tang', water: 'sea', rarity: 'rare', times: ['day'], weather: ['sunny'], size: [15, 25], sell: 165, diff: 3, style: 'darter', color: CLOTH.sky, desc: 'A bright blue jewel from the warm shallows.' },
  octopus: { name: 'Little Octopus', water: 'sea', rarity: 'rare', times: ['night'], weather: ANY, size: [30, 60], sell: 205, diff: 4, style: 'sinker', color: CLOTH.peach, desc: 'Clever, shy and hugs the line with all eight arms.' },
  bluefin: { name: 'Bluefin Tuna', water: 'sea', rarity: 'rare', times: ['morning'], weather: ANY, size: [80, 180], sell: 340, diff: 4, style: 'darter', color: CLOTH.navy, desc: 'Powerful and fast. Comes close to the pier at dawn.' },
  sunfish: { name: 'Ocean Sunfish', water: 'sea', rarity: 'legendary', times: ['day'], weather: ['sunny'], size: [150, 300], sell: 1200, diff: 5, style: 'calm', color: WALL.slate, desc: 'A gentle giant that basks at the surface on the sunniest days.' },
  // Lily Pond (Flower Meadow)
  goldfish: { name: 'Garden Goldfish', water: 'pond', rarity: 'common', times: ANY, weather: ANY, size: [6, 14], sell: 18, diff: 1, style: 'calm', color: FLOWER.tulip[1], desc: 'Bright orange and very easy-going.' },
  loach: { name: 'Pond Loach', water: 'pond', rarity: 'common', times: ['morning', 'day'], weather: ANY, size: [8, 16], sell: 16, diff: 1, style: 'sinker', color: WOOD.light, desc: 'Wiggles about in the mud. Predicts rain, they say.' },
  lotus_koi: { name: 'Lotus Koi', water: 'pond', rarity: 'uncommon', times: ['day'], weather: ANY, size: [30, 60], sell: 115, diff: 2, style: 'calm', color: FLOWER.blossom[0], desc: 'White and blush pink, like a lotus petal.' },
  medaka: { name: 'Starlight Medaka', water: 'pond', rarity: 'uncommon', times: ['night'], weather: ANY, size: [3, 5], sell: 60, diff: 1, style: 'darter', color: LAMP.cool, desc: 'A tiny fish that sparkles under the stars.' },
  paradise_fish: { name: 'Paradise Fish', water: 'pond', rarity: 'rare', times: ['morning'], weather: ['sunny'], size: [6, 10], sell: 150, diff: 3, style: 'darter', color: CLOTH.berry, desc: 'Ribbon fins in red and blue. Shows off on sunny mornings.' },
  moonpetal_koi: { name: 'Moonpetal Koi', water: 'pond', rarity: 'legendary', times: ['night'], weather: ['sunny', 'cloudy'], size: [50, 80], sell: 980, diff: 5, style: 'calm', color: FLOWER.lily[0], desc: 'A silver-white koi said to rise only on clear nights.' },
};
export const RARITY = {
  common: { name: 'Common', weight: 62, stars: 1, xp: 8 },
  uncommon: { name: 'Uncommon', weight: 27, stars: 2, xp: 16 },
  rare: { name: 'Rare', weight: 9, stars: 3, xp: 35 },
  legendary: { name: 'Legendary', weight: 2, stars: 4, xp: 120 },
};

// ---------------------------------------------------------------- ingredients (bought, or foraged: see FORAGE)
const ING = {
  flour: ['Flour', 15, 'sack', CREAM, 'Fine wheat flour for breads and cakes.'],
  egg: ['Egg', 12, 'egg', WALL.cream, 'Fresh farm eggs from the meadow farm.'],
  milk: ['Milk', 14, 'bottle', CREAM, 'Creamy milk in a glass bottle.'],
  butter: ['Butter', 22, 'cheese', FLOWER.daisy[1], 'Golden salted butter.'],
  sugar: ['Sugar', 10, 'sack', WALL.white, 'Sweet white sugar.'],
  rice: ['Rice', 14, 'grain', WALL.cream, 'Short-grain rice that cooks up soft.'],
  honey: ['Honey', 30, 'jar', FLOWER.sunflower[0], 'Meadow honey, tasting of clover and lavender.'],
  cheese: ['Cheese', 35, 'cheese', FLOWER.lily[2], 'A wedge of mild mountain cheese.'],
  cream: ['Cream', 24, 'bottle', WALL.butter, 'Thick fresh cream.'],
  bread: ['Bread', 25, 'bread', WOOD.honey, 'A crusty loaf from Honeycrust Bakery.'],
  noodles: ['Noodles', 18, 'sack', WALL.butter, 'Dried egg noodles.'],
  olive_oil: ['Olive Oil', 28, 'bottle', FOLIAGE.olive[0], 'Golden-green olive oil.'],
  tea_leaves: ['Tea Leaves', 22, 'leaf', GRASS.deep, 'Rolled green tea leaves from the mountain.'],
  coffee_beans: ['Coffee Beans', 28, 'nut', WOOD.walnut, 'Roasted beans with a chocolatey smell.'],
  cocoa: ['Cocoa', 30, 'sack', BARK.dark, 'Dark cocoa powder.'],
  lemon: ['Lemon', 20, 'fruit', FLOWER.lily[2], 'Bright and sour.'],
  apple: ['Apple', 18, 'fruit', CLOTH.red, 'Crisp red apples from the residential orchards.'],
};
// foraged in the world (forest, meadow, beach, lakeside, mountain); some are also sold
const FORAGED = {
  mushroom: ['Forest Mushroom', 0, 22, 'mushroom', WOOD.honey, ['ingredient'], 'A plump brown-capped mushroom from Whisperwood.'],
  berries: ['Wild Berries', 20, 18, 'berry', FABRIC.navy, ['ingredient', 'fruit'], 'A handful of dark sweet berries.'],
  herbs: ['Fresh Herbs', 12, 10, 'leaf', GRASS.lush, ['ingredient'], 'Thyme, basil and mint, tied with string.'],
  chestnut: ['Chestnut', 0, 16, 'nut', WOOD.walnut, ['ingredient'], 'Glossy and brown, perfect roasted or baked.'],
  seaweed: ['Seaweed', 15, 10, 'leaf', FOLIAGE.spruce[0], ['ingredient'], 'Dried sheets of sea greens.'],
  honeycomb: ['Wild Honeycomb', 0, 45, 'jar', FLOWER.sunflower[0], ['ingredient'], 'A rare golden comb from the meadow hives. Cooks as honey.'],
  edelweiss: ['Edelweiss', 0, 60, 'flower', CREAM, ['flowerlike'], 'A soft white star from the high meadows.'],
};
// collectibles: kept for the collection book, displayed at home, gifted, or sold
const COLLECT = {
  scallop_shell: ['Scallop Shell', 14, 'shell', CLOTH.peach, 'beach', 'common', 'A fan-shaped shell in sunset colours.'],
  spiral_shell: ['Spiral Shell', 20, 'shell', WALL.terracotta, 'beach', 'common', 'Hold it to your ear to hear the sea.'],
  sea_glass: ['Sea Glass', 26, 'gem', WATER.shallow, 'beach', 'uncommon', 'Frosted green glass, smoothed by the waves.'],
  starfish: ['Starfish', 30, 'star', CLOTH.coral, 'beach', 'uncommon', 'A small dried starfish. Lucky, says Ren.'],
  sand_dollar: ['Sand Dollar', 40, 'shell', GROUND.sand, 'beach', 'rare', 'A perfect pale disc with a flower on its back.'],
  pearl: ['Pearl', 220, 'gem', CREAM, 'beach', 'rare', 'A real pearl, found in an oyster shell. Very rare.'],
  pinecone: ['Pinecone', 6, 'cone', BARK.pine, 'forest', 'common', 'Good for crafts and window sills.'],
  acorn: ['Acorn', 5, 'nut', WOOD.oak, 'forest', 'common', 'An acorn with a tiny hat.'],
  blue_feather: ['Blue Feather', 32, 'feather', CLOTH.sky, 'forest', 'uncommon', 'A jay feather in the softest blue.'],
  amber: ['Amber Drop', 180, 'gem', FLOWER.centre, 'forest', 'rare', 'Honey-coloured stone, warm to the touch.'],
  clover: ['Four-Leaf Clover', 90, 'leaf', GRASS.meadow, 'meadow', 'rare', 'Found only by the patient. Brings a little luck.'],
  butterfly_wing: ['Fallen Petal Charm', 24, 'flower', FLOWER.blossom[0], 'meadow', 'uncommon', 'A pressed blossom, kept as a charm.'],
  river_stone: ['River Stone', 8, 'stone', ROCK[0], 'lakeside', 'common', 'A smooth, flat stone. Perfect for skipping.'],
  heron_feather: ['Heron Feather', 28, 'feather', WALL.slate, 'lakeside', 'uncommon', 'Long and grey, left by the lake heron.'],
  crystal: ['Mountain Crystal', 150, 'gem', FABRIC.lilac, 'mountain', 'rare', 'A clear crystal from the plateau rocks.'],
  quartz: ['Rose Quartz', 45, 'gem', FLOWER.blossom[0], 'mountain', 'uncommon', 'Pale pink and gently glowing.'],
};
// where foraging finds come from (the world places glinting spots; this table says what a spot gives)
export const FORAGE = {
  beach: [['scallop_shell', 30], ['spiral_shell', 25], ['seaweed', 22], ['sea_glass', 10], ['starfish', 8], ['sand_dollar', 4], ['pearl', 1]],
  forest: [['mushroom', 30], ['chestnut', 18], ['berries', 16], ['pinecone', 16], ['acorn', 12], ['blue_feather', 6], ['amber', 2]],
  meadow: [['herbs', 32], ['berries', 24], ['butterfly_wing', 10], ['honeycomb', 6], ['clover', 3]],
  lakeside: [['river_stone', 34], ['mushroom', 18], ['herbs', 18], ['berries', 14], ['heron_feather', 10]],
  mountain: [['herbs', 30], ['edelweiss', 16], ['quartz', 12], ['mushroom', 18], ['crystal', 4]],
  residential: [['apple', 70], ['herbs', 30]],
};

// ---------------------------------------------------------------- dishes (results of cooking.js recipes)
// buff: { energy, mood, effect?, mins? } effect: cozy (+15% XP) | luck (better fish) | green (better crops) |
// charm (+25% friendship) | swift (faster walking) | focus (steadier fishing line)
const DISH = {
  garden_salad: ['Garden Salad', 70, 'bowl', GRASS.spring, { energy: 15, mood: 5, effect: 'green', mins: 120 }],
  veg_soup: ['Vegetable Soup', 110, 'bowl', CLOTH.coral, { energy: 25, mood: 10 }],
  pumpkin_soup: ['Pumpkin Soup', 430, 'bowl', ROOF.terracotta, { energy: 35, mood: 20, effect: 'cozy', mins: 240 }],
  corn_chowder: ['Corn Chowder', 150, 'bowl', FLOWER.daisy[1], { energy: 30, mood: 12 }],
  roast_potatoes: ['Herb Roast Potatoes', 95, 'plate', WOOD.honey, { energy: 30, mood: 8 }],
  grilled_fish: ['Grilled Fish', 70, 'plate', WOOD.oak, { energy: 25, mood: 8, effect: 'focus', mins: 120 }],
  fish_rice_bowl: ['Fish and Egg Rice Bowl', 90, 'bowl', WALL.cream, { energy: 30, mood: 10 }],
  sushi: ['Sea Sushi Rolls', 120, 'plate', FOLIAGE.spruce[0], { energy: 25, mood: 15, effect: 'luck', mins: 180 }],
  fish_stew: ['Fisher\'s Tomato Stew', 130, 'bowl', ROOF.red, { energy: 35, mood: 12 }],
  fishermans_pie: ['Fisherman\'s Pie', 140, 'plate', FLOWER.daisy[1], { energy: 40, mood: 15, effect: 'focus', mins: 180 }],
  omelette: ['Cheese Omelette', 80, 'plate', FLOWER.daisy[1], { energy: 25, mood: 8 }],
  pancakes: ['Pancakes', 60, 'plate', WOOD.honey, { energy: 20, mood: 12 }],
  berry_pancakes: ['Berry Pancakes', 95, 'plate', FABRIC.navy, { energy: 25, mood: 18, effect: 'cozy', mins: 120 }],
  shortcake: ['Strawberry Shortcake', 170, 'cake', FLOWER.rose[1], { energy: 15, mood: 30, effect: 'charm', mins: 180 }],
  apple_pie: ['Apple Pie', 120, 'cake', WOOD.honey, { energy: 20, mood: 25, effect: 'charm', mins: 120 }],
  pumpkin_pie: ['Pumpkin Pie', 460, 'cake', ROOF.terracotta, { energy: 25, mood: 30, effect: 'cozy', mins: 240 }],
  honey_toast: ['Honey Toast', 85, 'bread', FLOWER.sunflower[0], { energy: 20, mood: 12 }],
  grilled_cheese: ['Grilled Cheese', 100, 'bread', FLOWER.lily[2], { energy: 25, mood: 10 }],
  tomato_pasta: ['Tomato Herb Pasta', 90, 'plate', ROOF.red, { energy: 30, mood: 10, effect: 'swift', mins: 120 }],
  risotto: ['Mushroom Risotto', 110, 'plate', WALL.sand, { energy: 30, mood: 15 }],
  mushroom_skewers: ['Mushroom Skewers', 105, 'plate', WOOD.oak, { energy: 25, mood: 10, effect: 'swift', mins: 120 }],
  stuffed_peppers: ['Stuffed Peppers', 140, 'plate', CLOTH.mustard, { energy: 30, mood: 14 }],
  eggplant_bake: ['Eggplant Bake', 140, 'plate', CLOTH.plum, { energy: 30, mood: 14 }],
  ratatouille: ['Ratatouille', 190, 'bowl', CLOTH.red, { energy: 35, mood: 20, effect: 'green', mins: 240 }],
  cabbage_rolls: ['Cabbage Rolls', 200, 'plate', GRASS.meadow, { energy: 35, mood: 12 }],
  corn_on_cob: ['Buttered Corn', 90, 'plate', FLOWER.sunflower[0], { energy: 20, mood: 10 }],
  carrot_cake: ['Carrot Cake', 115, 'cake', CLOTH.coral, { energy: 20, mood: 22, effect: 'charm', mins: 120 }],
  watermelon_cooler: ['Watermelon Cooler', 460, 'cup', CLOTH.rose, { energy: 20, mood: 25, effect: 'swift', mins: 240 }],
  lemonade: ['Lemonade', 60, 'cup', FLOWER.lily[2], { energy: 15, mood: 12, effect: 'swift', mins: 90 }],
  berry_smoothie: ['Berry Smoothie', 80, 'cup', FABRIC.lilac, { energy: 20, mood: 15 }],
  hot_cocoa: ['Hot Cocoa', 75, 'cup', BARK.dark, { energy: 15, mood: 20, effect: 'cozy', mins: 90 }],
  honey_lemon_tea: ['Honey Lemon Tea', 85, 'cup', FLOWER.daisy[1], { energy: 15, mood: 18, effect: 'focus', mins: 120 }],
  latte: ['Café Latte', 55, 'cup', WOOD.light, { energy: 25, mood: 8 }],
  chestnut_cookies: ['Chestnut Cookies', 95, 'cake', WOOD.walnut, { energy: 15, mood: 18, effect: 'charm', mins: 90 }],
  rice_balls: ['Rice Balls', 40, 'plate', CREAM, { energy: 20, mood: 6 }],
  pizza: ['Garden Pizza', 120, 'plate', ROOF.red, { energy: 35, mood: 18 }],
  lavender_cake: ['Lavender Honey Cake', 170, 'cake', FLOWER.lavender[0], { energy: 15, mood: 30, effect: 'cozy', mins: 180 }],
  rose_jelly: ['Rose Petal Jelly', 150, 'jar', FLOWER.rose[1], { energy: 10, mood: 28, effect: 'charm', mins: 240 }],
  sunflower_loaf: ['Sunflower Seed Loaf', 190, 'bread', FLOWER.sunflower[0], { energy: 30, mood: 12 }],
  radish_pickles: ['Quick Radish Pickles', 70, 'jar', CLOTH.berry, { energy: 10, mood: 8, effect: 'green', mins: 120 }],
  harvest_feast: ['Meadowlight Harvest Feast', 1400, 'plate', UI.coin, { energy: 100, mood: 50, effect: 'cozy', mins: 720 }],
};

// ---------------------------------------------------------------- tools, fertilisers, bags, gifts, books, permits
const TOOLS = {
  can_1: { name: 'Watering Can', price: 0, glyph: 'can', color: FABRIC.teal, tier: 1, tool: 'can', reach: 1, unlock: 1, desc: 'Waters one plot at a time.' },
  can_2: { name: 'Copper Watering Can', price: 1200, glyph: 'can', color: METAL.copper, tier: 2, tool: 'can', reach: 4, unlock: 8, desc: 'Waters a whole row of plots in one go.' },
  can_3: { name: 'Golden Watering Can', price: 6000, glyph: 'can', color: METAL.brass, tier: 3, tool: 'can', reach: 99, unlock: 20, desc: 'Waters every plot of a bed at once.' },
  hoe: { name: 'Garden Hoe', price: 0, glyph: 'hoe', color: WOOD.oak, tier: 1, tool: 'hoe', unlock: 1, desc: 'Turns the soil for planting.' },
  rod_1: { name: 'Willow Rod', price: 0, glyph: 'rod', color: WOOD.light, tier: 1, tool: 'rod', unlock: 1, desc: 'A light, friendly rod for everyday fishing.' },
  rod_2: { name: 'Bamboo Rod', price: 1500, glyph: 'rod', color: GRASS.dry, tier: 2, tool: 'rod', unlock: 6, desc: 'Springy bamboo: quicker bites, better catches, a sturdier line.' },
  rod_3: { name: 'Starlight Rod', price: 8000, glyph: 'rod', color: FABRIC.navy, tier: 3, tool: 'rod', unlock: 18, desc: 'Draws rare fish to the hook. The line almost never snaps.' },
  basket: { name: 'Foraging Basket', price: 400, glyph: 'basket', color: WOOD.honey, tier: 1, tool: 'basket', unlock: 2, desc: 'Sometimes finds a second treasure at a foraging spot.' },
};
const FERTS = {
  fert_basic: { name: 'Garden Compost', price: 20, glyph: 'sack', color: GROUND.soil, grow: 1.1, quality: 1, unlock: 1, desc: 'Rich compost: a little faster growth and better quality.' },
  fert_speed: { name: 'Quick-Grow Tonic', price: 60, glyph: 'bottle', color: GRASS.lush, grow: 1.4, quality: 0, unlock: 6, desc: 'Plants grow 40% faster.' },
  fert_bloom: { name: 'Bloom Tonic', price: 75, glyph: 'bottle', color: FLOWER.tulip[3], grow: 1.0, quality: 2, unlock: 9, desc: 'Better quality; flowers and fruit love it.' },
};
const BAGS = {
  bag_1: { name: 'Canvas Satchel', price: 800, slots: 6, glyph: 'bag', color: FABRIC.sage, unlock: 3, desc: 'Six more inventory slots.' },
  bag_2: { name: 'Explorer Backpack', price: 3000, slots: 6, glyph: 'bag', color: FABRIC.terracotta, unlock: 12, desc: 'Six more inventory slots.' },
  bag_3: { name: 'Wanderer\'s Pack', price: 9000, slots: 6, glyph: 'bag', color: FABRIC.navy, unlock: 24, desc: 'Six more inventory slots.' },
};
const GIFTS = {
  bouquet: ['Mixed Bouquet', 90, 'flower', FLOWER.tulip[3], 1, 'Flowers wrapped in paper. Almost everyone smiles at a bouquet.'],
  chocolates: ['Box of Chocolates', 120, 'gift', BARK.dark, 1, 'Twelve little chocolates in a ribboned box.'],
  scented_candle: ['Scented Candle', 80, 'candle', FABRIC.lilac, 2, 'Lavender and vanilla.'],
  knitted_scarf: ['Knitted Scarf', 150, 'gift', FABRIC.rose, 4, 'Soft wool, hand-knitted.'],
  music_box: ['Music Box', 320, 'gift', METAL.brass, 8, 'Plays a gentle waltz when opened.'],
  picture_book: ['Picture Book', 60, 'book', FABRIC.sky, 1, 'A story about a brave little cloud.'],
  sketchbook: ['Sketchbook', 70, 'book', FABRIC.cream, 2, 'Thick paper for drawing.'],
  perfume: ['Petal Perfume', 260, 'bottle', FLOWER.rose[1], 6, 'Rose and pear in a cut-glass bottle.'],
  sports_ball: ['Sports Ball', 55, 'gift', CLOTH.red, 1, 'Bouncy, bright and ready to play.'],
  plush_bear: ['Plush Bear', 110, 'gift', WOOD.honey, 3, 'A soft bear with a bow tie.'],
  star_map: ['Star Map', 140, 'scroll', FABRIC.navy, 5, 'The night sky over Meadowlight, hand-drawn.'],
  tea_tin: ['Tea Tin', 95, 'jar', FABRIC.sage, 2, 'Mountain green tea in a painted tin.'],
};
// cookbooks teach recipes (cooking.js reads `teaches`); they are sold at Inkwell Books
const BOOKS = {
  book_breakfast: ['Sunny Breakfasts', 250, FABRIC.mustard, 1, ['omelette', 'berry_pancakes', 'honey_toast', 'fish_rice_bowl'], 'Four bright starts to the day.'],
  book_garden: ['From the Garden', 300, FABRIC.sage, 3, ['garden_salad', 'veg_soup', 'roast_potatoes', 'cabbage_rolls', 'corn_on_cob'], 'Simple dishes that taste of the garden.'],
  book_sea: ['Tales of the Sea Kitchen', 400, FABRIC.sky, 5, ['grilled_fish', 'sushi', 'fish_stew', 'fishermans_pie', 'rice_balls'], 'Fish, rice and the sea breeze.'],
  book_sweets: ['Honeycrust Sweets', 450, FABRIC.rose, 7, ['apple_pie', 'carrot_cake', 'shortcake', 'chestnut_cookies', 'pumpkin_pie'], 'Juniper\'s favourite bakes.'],
  book_cafe: ['The Café Menu', 350, WOOD.light, 4, ['latte', 'hot_cocoa', 'lemonade', 'honey_lemon_tea', 'berry_smoothie', 'watermelon_cooler'], 'Every drink on the Meadow Café board.'],
  book_bistro: ['Lantern Bistro Classics', 600, FABRIC.terracotta, 10, ['risotto', 'ratatouille', 'eggplant_bake', 'stuffed_peppers', 'tomato_pasta', 'mushroom_skewers', 'pizza'], 'Teo\'s handwritten notes, bound in leather.'],
  book_meadow: ['Flowers in the Kitchen', 500, FABRIC.lilac, 12, ['lavender_cake', 'rose_jelly', 'sunflower_loaf', 'radish_pickles', 'pumpkin_soup', 'corn_chowder'], 'Cooking with petals, seeds and honey.'],
};
// permits: town-hall licences that open home customisation options in the building editor (build/ reads `opens`)
const PERMITS = {
  permit_paint: ['Paint Permit', 500, 2, 'paint', 'Repaint your walls, roof, trim and door in any palette colour.'],
  permit_windows: ['Window Permit', 900, 5, 'windows', 'Choose new window and shutter styles.'],
  permit_fence: ['Garden Fence Permit', 700, 7, 'fence', 'Build fences, gates and garden walls around your home.'],
  permit_porch: ['Porch Permit', 1500, 10, 'porch', 'Add a porch or veranda to your front door.'],
  permit_room: ['Extension Permit', 4000, 14, 'room', 'Add a new room to your home.'],
  permit_roof: ['Roof Style Permit', 2500, 18, 'roof', 'Change your roof shape: gable, hip, mansard or flat.'],
  permit_loft: ['Loft Permit', 9000, 26, 'loft', 'Open a loft upstairs with a skylight.'],
  permit_garden_room: ['Garden Room Permit', 14000, 32, 'gardenroom', 'Build a glass garden room at the back of your home.'],
};

// ---------------------------------------------------------------- build the table
export const ITEMS = Object.create(null);
const add = (it) => {
  const base = { price: 0, sell: 0, stack: 99, tags: [], unlock: 1, desc: '' };
  const item = Object.assign(base, it);
  if (!GLYPHS.includes(item.glyph)) throw new Error('items: unknown glyph ' + item.glyph + ' for ' + item.id);
  ITEMS[item.id] = item; return item;
};

for (const [id, c] of Object.entries(CROPS)) {
  const flower = c.type === 'flower';
  add({ id: 'seed_' + id, name: c.name + (flower ? ' Bulbs' : ' Seeds'), kind: 'seed', glyph: flower ? 'sprout' : 'seed', color: c.color, price: c.seed, sell: Math.round(c.seed / 2), stack: 99, crop: id, unlock: c.unlock, tags: ['seed', flower ? 'flower' : 'veg'], desc: `Plant in a garden plot. Ripe in ${c.days} day${c.days > 1 ? 's' : ''}${c.regrow ? `, then every ${c.regrow} day${c.regrow > 1 ? 's' : ''}` : ''}.` });
  add({ id, name: c.name, kind: flower ? 'flower' : 'crop', glyph: c.glyph, color: c.color, price: 0, sell: c.sell, stack: 99, crop: id, tags: flower ? ['flower', 'flowerlike'] : ['veg', 'produce', ...(c.glyph === 'berry' || c.glyph === 'fruit' || c.glyph === 'gourd' ? ['fruit'] : [])], unlock: c.unlock, desc: c.desc });
}
for (const [id, f] of Object.entries(FISH)) {
  add({ id, name: f.name, kind: 'fish', glyph: 'fish', color: f.color, price: 0, sell: f.sell, stack: 20, rarity: f.rarity, water: f.water, tags: ['fish', 'fish_' + f.water, 'fish_' + f.rarity], desc: f.desc });
}
for (const [id, [name, price, glyph, color, desc]] of Object.entries(ING)) {
  add({ id, name, kind: 'ingredient', glyph, color, price, sell: Math.round(price * 0.5), stack: 99, tags: ['ingredient', ...(id === 'apple' || id === 'lemon' ? ['fruit'] : [])], desc });
}
for (const [id, [name, price, sell, glyph, color, tags, desc]] of Object.entries(FORAGED)) {
  add({ id, name, kind: tags.includes('ingredient') ? 'ingredient' : 'forage', glyph, color, price, sell, stack: 99, foraged: true, tags: ['forage', ...tags], desc });
}
ITEMS.honeycomb.cooksAs = 'honey';
for (const [id, [name, sell, glyph, color, area, rarity, desc]] of Object.entries(COLLECT)) {
  add({ id, name, kind: 'collectible', glyph, color, price: 0, sell, stack: 99, area, rarity, tags: ['collectible', area, ...(glyph === 'shell' ? ['shell'] : [])], desc });
}
for (const [id, [name, sell, glyph, color, buff]] of Object.entries(DISH)) {
  add({ id, name, kind: 'dish', glyph, color, price: 0, sell, stack: 20, buff, tags: ['dish', ['cake', 'cup', 'jar'].includes(glyph) ? 'sweet' : 'meal'], desc: describeBuff(buff) });
}
for (const [id, t] of Object.entries(TOOLS)) add({ id, kind: 'tool', sell: Math.round(t.price * 0.3), stack: 1, tags: ['tool', t.tool], ...t });
for (const [id, f] of Object.entries(FERTS)) add({ id, kind: 'fertiliser', sell: Math.round(f.price / 2), stack: 99, tags: ['fertiliser'], ...f });
for (const [id, b] of Object.entries(BAGS)) add({ id, kind: 'bag', sell: 0, stack: 1, tags: ['bag'], ...b });
for (const [id, [name, price, glyph, color, unlock, desc]] of Object.entries(GIFTS)) add({ id, name, kind: 'gift', glyph, color, price, sell: Math.round(price * 0.4), stack: 20, unlock, tags: ['gift'], desc });
for (const [id, [name, price, color, unlock, teaches, desc]] of Object.entries(BOOKS)) add({ id, name, kind: 'book', glyph: 'book', color, price, sell: Math.round(price * 0.3), stack: 1, unlock, teaches, tags: ['book', 'cookbook'], desc: desc + ' Read it to learn ' + teaches.length + ' recipes.' });
for (const [id, [name, price, unlock, opens, desc]] of Object.entries(PERMITS)) add({ id, name, kind: 'permit', glyph: 'scroll', color: UI.accent3, price, sell: 0, stack: 1, unlock, opens, tags: ['permit'], desc });

function describeBuff(b) {
  const fx = { cozy: 'a cozy glow (+15% XP)', luck: 'fishing luck (rarer fish)', green: 'a green thumb (better crops)', charm: 'charm (+25% friendship)', swift: 'light feet (walk faster)', focus: 'a steady hand (calmer fishing line)' };
  let s = `Restores ${b.energy} energy and lifts your mood by ${b.mood}.`;
  if (b.effect) s += ` Gives ${fx[b.effect]} for ${Math.round(b.mins / 60 * 10) / 10} hours.`;
  return s;
}

// ---------------------------------------------------------------- catalogs from the other builders
// furniture: [{ id, name, category, price, unlockLevel, ... }]   wardrobe: [{ id, name, slot, category, price, unlockLevel }]
const SLOT_GLYPH = { hat: 'hat', head: 'hat', hair: 'hat', accessory: 'gem', jewelry: 'gem', glasses: 'gem', shoes: 'shoe', feet: 'shoe', bag: 'bag' };
export function init({ furniture = [], wardrobe = [] } = {}) {
  for (const k of Object.keys(ITEMS)) if (ITEMS[k].kind === 'furniture' || ITEMS[k].kind === 'clothing') delete ITEMS[k];
  let nf = 0, nw = 0;
  for (const f of Array.isArray(furniture) ? furniture : []) {
    if (!f || typeof f.id !== 'string') continue;
    const price = Math.max(0, Math.round(+f.price || 0));
    add({ id: 'furniture:' + f.id, ref: f.id, name: String(f.name || f.id), kind: 'furniture', glyph: 'chair', color: WOOD.honey, price, sell: Math.round(price * 0.4), stack: 99, unlock: Math.max(1, Math.round(+f.unlockLevel || 1)), category: f.category || 'misc', tags: ['furniture', String(f.category || 'misc')], desc: f.desc || f.description || '' });
    nf++;
  }
  for (const w of Array.isArray(wardrobe) ? wardrobe : []) {
    if (!w || typeof w.id !== 'string') continue;
    const price = Math.max(0, Math.round(+w.price || 0));
    add({ id: 'clothing:' + w.id, ref: w.id, name: String(w.name || w.id), kind: 'clothing', glyph: SLOT_GLYPH[w.slot] || 'shirt', color: CLOTH.rose, price, sell: Math.round(price * 0.4), stack: 99, unlock: Math.max(1, Math.round(+w.unlockLevel || 1)), slot: w.slot || 'top', category: w.category || 'casual', tags: ['clothing', String(w.slot || 'top'), String(w.category || 'casual')], desc: w.desc || w.description || '' });
    nw++;
  }
  return { furniture: nf, clothing: nw, total: Object.keys(ITEMS).length };
}

// ---------------------------------------------------------------- helpers
export const getItem = (id) => ITEMS[id] || null;
export const itemList = (filter = {}) => Object.values(ITEMS).filter((it) =>
  (!filter.kind || (Array.isArray(filter.kind) ? filter.kind.includes(it.kind) : it.kind === filter.kind)) &&
  (!filter.tag || it.tags.includes(filter.tag)) && (filter.maxUnlock == null || it.unlock <= filter.maxUnlock));
export const hasTag = (id, tag) => { const it = ITEMS[id]; return !!it && (it.id === tag || it.tags.includes(tag)); };
// what a shop pays for one: quality raises the value
export const sellPrice = (id, q = 1) => { const it = ITEMS[id]; if (!it) return 0; return Math.round(it.sell * (QUALITY[q] ? QUALITY[q].mult : 1)); };
// pick what a foraging spot gives in an area (weights from FORAGE); rng is a function () -> [0,1)
export function rollForage(area, rng) {
  const table = FORAGE[area]; if (!table) return null;
  const tot = table.reduce((s, [, w]) => s + w, 0); let r = rng() * tot;
  for (const [id, w] of table) { r -= w; if (r < 0) return id; }
  return table[table.length - 1][0];
}
export const counts = () => { const c = {}; for (const it of Object.values(ITEMS)) c[it.kind] = (c[it.kind] || 0) + 1; return c; };
