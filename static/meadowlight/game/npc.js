// MEADOWLIGHT — the villagers (Tutorial Part 11.8). Twelve neighbours, each with a personality, a home, a job (or
// none), a daily routine, a voice, favourite gifts, little requests, and a friendship that grows into moments:
// at each new friendship level a villager has something to say and something to share (a recipe, a piece of
// furniture, an outfit). Nothing is birthday- or season-bound; everything can happen any day.
//
// API: createNpcs({ events, clock, profile, progression, cooking, rng, catalogs })
//   .list() .get(id) .friendship(id) .whereIs(id, hour?, weekday?, weather?) .whereAll()
//   .talk(id, { place }) -> { line, kind, tier, gained, event?, request? }
//   .giftReaction(id, itemId) -> 'love' | 'like' | 'neutral' | 'dislike'
//   .give(id, itemId, q?) -> { ok, reaction, line, gained }
//   .requestOf(id) .completeRequest(id) .dropRequest(id) .newDay(day) .setCatalogs({ furniture, wardrobe })
//   .serialize() .restore(state)
// Events: npc:talked {npc, first}, npc:gift {npc, item, reaction}, npc:tier {npc, tier}, npc:event {npc, tier, rewards},
//         npc:request {npc, request}, npc:request:done {npc, request}

import { PLOTS, FISHING, GARDEN_BEDS, SWIM, FOUNTAIN } from '../world/layout.js';
import { ITEMS, getItem, sellPrice } from './items.js';
import { XP, hasUnlock } from './progression.js';
import { partOfDay } from './clock.js';
import { HAIR, SKIN, EYES, CLOTH } from '../core/palette.js';

export const TIERS = [
  { tier: 0, name: 'Stranger', at: 0 }, { tier: 1, name: 'Acquaintance', at: 100 }, { tier: 2, name: 'Friend', at: 250 },
  { tier: 3, name: 'Good Friend', at: 450 }, { tier: 4, name: 'Best Friend', at: 700 },
];
export const MAX_POINTS = 1000;
export const GAIN = { talk: 8, love: 40, like: 20, neutral: 8, dislike: 0, request: 50, deliverTarget: 10 };
export const tierOf = (pts) => { let t = 0; for (const T of TIERS) if (pts >= T.at) t = T.tier; return t; };

// ---------------------------------------------------------------- points of interest (where villagers spend time)
const fish = (id) => FISHING.find((f) => f.id === id);
const bed = (id) => GARDEN_BEDS.find((b) => b.id === id);
export const POINTS = {
  fountain: { x: FOUNTAIN.x + 6, z: FOUNTAIN.z + 4, area: 'village', name: 'the plaza fountain' },
  plaza_bench: { x: -14, z: 10, area: 'village', name: 'a plaza bench' },
  market_lane: { x: 118, z: 46, area: 'commercial', name: 'Market Lane' },
  community_garden: { x: bed('community').x, z: bed('community').z + 7, area: 'meadow', name: 'the community garden' },
  blossom_walk: { x: -138, z: -165, area: 'meadow', name: 'Blossom Walk' },
  meadow_hill: { x: -190, z: -160, area: 'meadow', name: 'the meadow hill' },
  lily_pond: { x: fish('pond').x, z: fish('pond').z, area: 'meadow', name: 'the Lily Pond' },
  lake_dock: { x: fish('dock').x, z: fish('dock').z, area: 'lakeside', name: 'the lake dock' },
  lake_boardwalk: { x: -148, z: 40, area: 'lakeside', name: 'the lake boardwalk' },
  river_bend: { x: fish('river').x, z: fish('river').z, area: 'forest', name: 'River Bend' },
  forest_trail: { x: 60, z: -175, area: 'forest', name: 'the Mossy Trail' },
  forest_clearing: { x: 30, z: -210, area: 'forest', name: 'the forest clearing' },
  falls_pool: { x: fish('falls').x, z: fish('falls').z, area: 'forest', name: 'the Falls Pool' },
  mountain_lookout: { x: 280, z: -240, area: 'mountain', name: 'the mountain lookout' },
  beach: { x: 40, z: 212, area: 'beach', name: 'Sunny Beach' },
  beach_boardwalk: { x: -20, z: 194, area: 'beach', name: 'the beach boardwalk' },
  swim_cove: { x: SWIM.x, z: SWIM.z - 10, area: 'beach', name: 'the swimming cove' },
  pier: { x: 62, z: 230, area: 'beach', name: 'the pier' },
  pier_end: { x: fish('pier').x, z: fish('pier').z, area: 'beach', name: 'the end of the pier' },
};
const OUTDOOR_ACTS = ['walk', 'jog', 'garden', 'fish', 'sketch', 'play', 'swim', 'stroll', 'explore', 'forage', 'picnic', 'stargaze'];

// ---------------------------------------------------------------- the twelve
// schedule blocks: [from, to, where, activity, rainWhere?, rainActivity?] covering 0-24. where: 'home', a plot id or a
// POINTS id. `work` = weekdays; `rest` = the villager's rest days (restDays: weekday numbers, 0 = Monday).
const H = 'home';
export const VILLAGERS = [
  {
    id: 'mira', name: 'Mira Sunberry', personality: 'cheerful', age: 'adult', home: 'vhouse2', job: 'cafe', jobTitle: 'owner of the Meadow Café',
    look: { body: 'average', height: 0.5, hair: 'bouncy high ponytail', hairColor: HAIR[4], skin: SKIN[1], eyes: EYES[1], outfit: { top: 'puff-sleeve blouse', bottom: 'A-line skirt', extra: 'apron', colors: [CLOTH.butter, CLOTH.cream, CLOTH.coral] } },
    about: 'Opens the café before sunrise and knows everyone\'s order by heart. Laughs easily and means it.',
    restDays: [6], rainSpot: 'cafe',
    work: [[0, 5.5, H, 'sleep'], [5.5, 6.5, H, 'home'], [6.5, 12.5, 'cafe', 'work'], [12.5, 13.5, 'fountain', 'eat', 'cafe', 'eat'], [13.5, 18, 'cafe', 'work'], [18, 19.5, 'beach_boardwalk', 'walk'], [19.5, 22, H, 'home'], [22, 24, H, 'sleep']],
    rest: [[0, 7.5, H, 'sleep'], [7.5, 11, H, 'home'], [11, 14, 'blossom_walk', 'picnic'], [14, 17, 'beach', 'stroll'], [17, 20, 'restaurant', 'eat'], [20, 22.5, H, 'home'], [22.5, 24, H, 'sleep']],
    loves: ['sunflower', 'shortcake', 'honey'], likes: ['#flower', '#sweet', 'lemon', 'strawberry', 'bouquet', 'chocolates'], dislikes: ['seaweed', 'river_stone'],
    lines: {
      greet: { morning: 'Good morning, {player}! The first pot is always the best one.', day: 'Hi, {player}! Busy day? You look like you need a break.', evening: 'Evening, {player}! The sky is doing that pink thing again.', night: 'Oh! {player}, still up? Me too. Shh, don\'t tell anyone.' },
      weather: { sunny: 'Sunshine like this makes everyone order iced drinks!', cloudy: 'Cloudy days are cosy days. Everyone lingers over their cups.', rain: 'Rain on the café windows is my favourite sound in the world.' },
      tiers: [
        ['Welcome to Meadowlight! I\'m Mira. If you ever need coffee, or a chat, you know where I am.', 'Have you tried the honey latte yet? It\'s the town\'s favourite.'],
        ['You\'re becoming a regular! I\'ll remember your order soon.', 'Mabel says you\'re settling in well. I agree!'],
        ['Honestly, the mornings are brighter since you came.', 'I\'m trying a new cake this week. You\'re my official taster.'],
        ['Can I tell you a secret? I almost didn\'t open the café. I\'m so glad I did.', 'You always know when I need a smile. Thank you.'],
        ['My best friend in all of Meadowlight. There, I said it!', 'Whenever you walk in, the whole café feels warmer.'],
      ],
      work: 'One moment, the milk is steaming! ...There. What can I get you?', home: 'Welcome to my little home! Mind the cushions, there are too many.', out: 'Out here, I can finally hear the birds instead of the coffee grinder.',
      gift: { love: 'For me?! This is perfect. You really know me!', like: 'Oh, that\'s lovely! Thank you!', neutral: 'How kind of you. Thank you!', dislike: 'Oh... that\'s thoughtful. I\'ll find a good use for it!' },
      events: {
        1: 'Here, I wrote down how I make a proper latte. Don\'t tell the other cafés.',
        2: 'I found this in the storeroom and thought of you. It belongs in a real kitchen!',
        3: 'You helped me so much. Let me teach you my smoothie, the one that cheers up rainy days.',
        4: 'Best friends should match a little. I picked this out for you. And here, my shortcake secret!',
      },
    },
    rewards: { 1: [{ type: 'recipe', id: 'latte' }], 2: [{ type: 'furniture', want: ['kitchen', 'cafe', 'table'] }], 3: [{ type: 'recipe', id: 'berry_smoothie' }], 4: [{ type: 'clothing', want: ['cute', 'dress', 'casual'] }, { type: 'recipe', id: 'shortcake' }] },
    requests: [
      { type: 'fetch', item: 'strawberry', n: 3, ask: 'I want to try a new shortcake, but the grocer is out of strawberries. Could you grow me three?', thanks: 'They\'re perfect! The first slice is yours.' },
      { type: 'fetch', item: 'berries', n: 3, ask: 'Wild berries would make the muffins sing. Could you pick three for me?', thanks: 'Mmm, I can smell the forest on them. Thank you!' },
      { type: 'deliver', to: 'mabel', ask: 'Mabel forgot her coffee again! Could you run it up to her for me?', thanks: 'You\'re a lifesaver. Mabel is grumpy without her coffee. Well, Mabel-grumpy.' },
    ],
  },
  {
    id: 'wren', name: 'Wren Talloway', personality: 'shy', age: 'adult', home: 'mfarm', job: 'flowers', jobTitle: 'florist at Petal Post',
    look: { body: 'slim', height: 0.45, hair: 'long loose waves with a side braid', hairColor: HAIR[1], skin: SKIN[0], eyes: EYES[4], outfit: { top: 'soft knit cardigan', bottom: 'long linen skirt', extra: 'flower hairpin', colors: [CLOTH.sage, CLOTH.cream, CLOTH.rose] } },
    about: 'Grows half the town\'s flowers at the meadow farm. Speaks softly, notices everything, and blushes when thanked.',
    restDays: [2], rainSpot: 'greenhouse',
    work: [[0, 5, H, 'sleep'], [5, 7.5, 'community_garden', 'garden', 'greenhouse', 'garden'], [7.5, 8, H, 'home'], [8, 12, 'flowers', 'work'], [12, 13, 'greenhouse', 'eat'], [13, 17.5, 'flowers', 'work'], [17.5, 19.5, 'lily_pond', 'sketch', H, 'read'], [19.5, 21.5, H, 'home'], [21.5, 24, H, 'sleep']],
    rest: [[0, 6, H, 'sleep'], [6, 9, H, 'garden'], [9, 12, 'greenhouse', 'garden'], [12, 15, 'meadow_hill', 'picnic', 'greenhouse', 'read'], [15, 18, 'blossom_walk', 'stroll', H, 'read'], [18, 21.5, H, 'home'], [21.5, 24, H, 'sleep']],
    loves: ['lily', 'hydrangea', 'blue_feather'], likes: ['#flower', 'honey_lemon_tea', 'sketchbook', 'scented_candle', 'tea_tin', 'edelweiss'], dislikes: ['sports_ball', 'beach_crab'],
    lines: {
      greet: { morning: 'Oh... good morning, {player}. The dew is still on the petals.', day: 'Hello, {player}. I was just... watering things.', evening: 'Good evening... the meadow smells sweetest now.', night: 'Oh! You startled me. I was listening to the frogs.' },
      weather: { sunny: 'The sunflowers are so happy today.', cloudy: 'Soft light like this... the colours look truer, don\'t you think?', rain: 'The hydrangeas love the rain. So do I, a little.' },
      tiers: [
        ['I\'m Wren. I... run the flower shop. Welcome.', 'If you like flowers, the bulbs on the left shelf are easy ones.'],
        ['You came back. That\'s... nice.', 'Tulips are good for beginners. They forgive a dry day.'],
        ['I saved you the best lily this morning. It\'s silly, I know.', 'Talking to you is easier than talking to most people.'],
        ['I don\'t usually say this, but... I\'m glad you moved here.', 'Your garden is getting really lovely. I peeked.'],
        ['You\'re my dearest friend, {player}. I wanted you to know.', 'When I plant something new now, I think "{player} will like this."'],
      ],
      work: 'Welcome to Petal Post... take your time.', home: 'Sorry about the mess... it\'s mostly seed packets.', out: 'Shh... there\'s a butterfly on your shoulder.',
      gift: { love: 'Oh... oh, it\'s beautiful. Thank you so much.', like: 'That\'s really sweet of you.', neutral: 'Thank you... that\'s kind.', dislike: 'Oh. Um. Thank you anyway...' },
      events: {
        1: 'I put some lily bulbs aside for you. They like a bit of shade.',
        2: 'This is how I make rose petal jelly. I\'ve never shown anyone.',
        3: 'A plant for your home. It reminded me of you... steady and kind.',
        4: 'I sewed flowers onto this... for you. And these peony bulbs are the rarest I have.',
      },
    },
    rewards: { 1: [{ type: 'item', id: 'seed_lily', n: 3 }], 2: [{ type: 'recipe', id: 'rose_jelly' }], 3: [{ type: 'furniture', want: ['plant', 'flower', 'decor'] }], 4: [{ type: 'clothing', want: ['floral', 'dress', 'cute'] }, { type: 'item', id: 'seed_peony', n: 4 }] },
    requests: [
      { type: 'fetch', item: 'tulip', n: 3, q: 2, ask: 'Someone ordered a bouquet and I\'m short of good tulips... could you grow three nice ones?', thanks: 'They\'re lovely! The customer will be so happy.' },
      { type: 'fetch', item: 'blue_feather', n: 1, ask: 'I want to tuck a blue feather into a bouquet... have you seen any in the forest?', thanks: 'It\'s perfect. Like a piece of the sky.' },
      { type: 'deliver', to: 'odette', ask: 'Could you take this bouquet to Odette? I... get nervous at the bookshop.', thanks: 'She liked it? Really? Thank you...' },
    ],
  },
  {
    id: 'bram', name: 'Bram Oakhold', personality: 'grumpy-kind', age: 'adult', home: 'r2', job: 'furniture', jobTitle: 'carpenter at Cosy Corner Furnishings',
    look: { body: 'sturdy', height: 0.8, hair: 'short and tousled, full beard', hairColor: HAIR[2], skin: SKIN[3], eyes: EYES[0], outfit: { top: 'checked flannel shirt', bottom: 'canvas work trousers', extra: 'leather tool apron', colors: [CLOTH.red, CLOTH.brown, CLOTH.camel] } },
    about: 'Builds most of the furniture in town and grumbles the whole time. Looks after his nephew Pip and would do anything for him.',
    restDays: [6], rainSpot: 'furniture',
    work: [[0, 6, H, 'sleep'], [6, 7.5, H, 'home'], [7.5, 12, 'furniture', 'work'], [12, 13, 'pizza', 'eat'], [13, 17.5, 'furniture', 'work'], [17.5, 19, 'river_bend', 'fish', H, 'home'], [19, 22, H, 'home'], [22, 24, H, 'sleep']],
    rest: [[0, 7, H, 'sleep'], [7, 10, H, 'home'], [10, 13, 'forest_clearing', 'explore', 'furniture', 'work'], [13, 16, 'lily_pond', 'fish', H, 'home'], [16, 18, 'fountain', 'chat', 'cafe', 'eat'], [18, 22, H, 'home'], [22, 24, H, 'sleep']],
    loves: ['apple_pie', 'amber', 'latte'], likes: ['chestnut', 'acorn', 'pinecone', 'grilled_cheese', '#fish', 'coffee_beans'], dislikes: ['perfume', 'scented_candle', 'bouquet'],
    lines: {
      greet: { morning: 'Morning. Coffee first, talking later.', day: 'Hm. {player}. Need something?', evening: 'Evening. Pip\'s been looking for you, by the way.', night: 'Shouldn\'t you be asleep? ...Shouldn\'t I.' },
      weather: { sunny: 'Good drying weather for varnish. That\'s all I\'ll say about it.', cloudy: 'Grey sky. Wood doesn\'t mind. Neither do I.', rain: 'Rain. Fine. Gives me an excuse to stay in the workshop.' },
      tiers: [
        ['Bram. I make furniture. Don\'t sit on anything that\'s still drying.', 'You\'re the new one. Hm. Welcome, I suppose.'],
        ['You again. ...Good.', 'If a chair wobbles, bring it here. Don\'t try to fix it yourself.'],
        ['Pip talks about you all the time. Says you\'re "the coolest". Don\'t let it go to your head.', 'I made too much stew. Not that I\'m offering. ...Do you want some?'],
        ['You\'re all right, {player}. Don\'t tell anyone I said so.', 'My sister used to garden like you do. Brings back good memories.'],
        ['Family isn\'t only blood. You know that, right? ...Good.', 'If you ever need anything built, anything at all, you come to me first.'],
      ],
      work: 'Measure twice, cut once. What do you need?', home: 'Wipe your feet. Pip! We have a guest!', out: 'Quiet out here. That\'s the point.',
      gift: { love: '...You remembered. Hm. Thank you. Really.', like: 'Not bad. Not bad at all.', neutral: 'Hm. Thanks.', dislike: 'What am I supposed to do with this? ...Never mind. Thanks.' },
      events: {
        1: 'My grilled cheese. Only recipe I know. You\'ll thank me.',
        2: 'Had some spare oak. Made you a chair. It\'s nothing. Sit in it.',
        3: 'A table. For your place. Took me a week. Don\'t make a fuss.',
        4: 'Made you a proper bed, and signed you a porch permit at the town hall. You\'re family now. That\'s final.',
      },
    },
    rewards: { 1: [{ type: 'recipe', id: 'grilled_cheese' }], 2: [{ type: 'furniture', want: ['chair', 'seat', 'stool'] }], 3: [{ type: 'furniture', want: ['table', 'desk'] }], 4: [{ type: 'furniture', want: ['bed'] }, { type: 'item', id: 'permit_porch', n: 1 }] },
    requests: [
      { type: 'fetch', item: 'pinecone', n: 5, ask: 'Need pinecones. Five. For a wreath. For Pip. Don\'t ask.', thanks: 'Good ones. Pip will be pleased. So am I.' },
      { type: 'cook', item: 'apple_pie', n: 1, ask: 'Pip wants apple pie and my baking is... a crime. Could you make one?', thanks: '...That smells exactly like my sister\'s. Thank you.' },
      { type: 'catch', item: '#fish', n: 1, ask: 'Promised Pip fish for dinner and caught nothing. Could you bring me one? Any fish.', thanks: 'Saved my reputation. Pip will never know.' },
    ],
  },
  {
    id: 'juniper', name: 'Juniper Hollis', personality: 'dreamy', age: 'adult', home: 'vhouse1', job: 'bakery', jobTitle: 'baker at Honeycrust Bakery',
    look: { body: 'soft', height: 0.4, hair: 'messy bun with loose strands and a pencil in it', hairColor: HAIR[6], skin: SKIN[2], eyes: EYES[7], outfit: { top: 'flour-dusted smock', bottom: 'rolled-up wide trousers', extra: 'headscarf', colors: [CLOTH.lilac, CLOTH.cream, CLOTH.peach] } },
    about: 'Bakes before dawn and spends her afternoons watching clouds. Names her bread loaves. Always slightly covered in flour.',
    restDays: [0], rainSpot: 'books',
    work: [[0, 4.5, H, 'sleep'], [4.5, 13, 'bakery', 'work'], [13, 14, H, 'eat'], [14, 16, H, 'rest'], [16, 18, 'blossom_walk', 'stroll', 'books', 'read'], [18, 20, 'fountain', 'chat', 'cafe', 'eat'], [20, 21, H, 'home'], [21, 24, H, 'sleep']],
    rest: [[0, 8, H, 'sleep'], [8, 11, 'cafe', 'eat'], [11, 15, 'meadow_hill', 'picnic', 'books', 'read'], [15, 18, 'lily_pond', 'sketch', H, 'rest'], [18, 20.5, 'mountain_lookout', 'stargaze', H, 'home'], [20.5, 22, H, 'home'], [22, 24, H, 'sleep']],
    loves: ['lavender', 'star_map', 'honeycomb'], likes: ['#flower', 'honey', '#sweet', 'cream', 'apple', 'picture_book'], dislikes: ['#fish', 'seaweed'],
    lines: {
      greet: { morning: 'Mm? Oh, morning, {player}. I\'ve been up since the moon was out. The bread doesn\'t wait.', day: 'Hello, {player}! Did you see that cloud? It looked like a teapot.', evening: 'Evening already? Where does the day go... into the oven, probably.', night: 'Shh, the stars are out. I\'m counting them. I lost count.' },
      weather: { sunny: 'The dough rises faster on sunny days. Everything rises on sunny days.', cloudy: 'Clouds are just sky bread. ...Was that strange? It was strange.', rain: 'Rain makes everyone want something warm from the oven. I don\'t mind at all.' },
      tiers: [
        ['I\'m Juniper. I bake. Sometimes I forget things in the oven, but never the bread.', 'This loaf is called Gerald. Would you like Gerald?'],
        ['You smell like the garden. In a nice way!', 'I dreamed about a cake made of clouds. Maybe one day.'],
        ['Do you ever feel like the town is a story and we\'re all in it? I like our chapter.', 'Come by early one morning. The bakery smells like heaven at five.'],
        ['You listen to my strange thoughts. Not everyone does. Thank you.', 'I named a new loaf after you. It\'s very sturdy and sweet.'],
        ['You\'re the warm part of my day, {player}. Like bread straight from the oven.', 'Let\'s watch the clouds together sometime. I\'ll bring buns.'],
      ],
      work: 'Fresh from the oven! Careful, it bites. Not really. It\'s bread.', home: 'Excuse the flour. It gets everywhere. It\'s in my dreams.', out: 'I come here to think about nothing. It\'s harder than baking.',
      gift: { love: 'Oh my stars! This is the loveliest thing!', like: 'Ooh, thank you! I\'ll think of you when I use it.', neutral: 'For me? How nice.', dislike: 'Oh... um, the smell... Thank you, though!' },
      events: {
        1: 'My honey toast. It\'s simple, but simple things are the best things.',
        2: 'Lavender honey cake! It tastes like a sleepy summer afternoon.',
        3: 'I made this for your home. It\'s for putting dreams in. Or spoons.',
        4: 'An outfit as soft as fresh bread, and my own cookbook. You\'re my favourite person.',
      },
    },
    rewards: { 1: [{ type: 'recipe', id: 'honey_toast' }], 2: [{ type: 'recipe', id: 'lavender_cake' }], 3: [{ type: 'furniture', want: ['decor', 'shelf', 'kitchen'] }], 4: [{ type: 'clothing', want: ['pastel', 'cozy', 'casual'] }, { type: 'item', id: 'book_sweets', n: 1 }] },
    requests: [
      { type: 'fetch', item: 'lavender', n: 3, ask: 'I\'d love some lavender for a honey cake. Do you grow any? Three sprigs would do.', thanks: 'It smells like a nap in the sun. Thank you!' },
      { type: 'fetch', item: 'strawberry', n: 4, ask: 'Strawberry tarts tomorrow! If I remember. Could you bring four strawberries?', thanks: 'You remembered! I mean... I remembered too. Probably.' },
      { type: 'deliver', to: 'teo', ask: 'Teo ordered rolls for the bistro and I forgot to send them. Could you carry them over?', thanks: 'You\'re wonderful. I\'d forget my own head if it weren\'t stuck on.' },
    ],
  },
  {
    id: 'jun', name: 'Jun Carraway', personality: 'sporty', age: 'adult', home: 'b2', job: 'grocery', alsoRuns: ['convenience'], jobTitle: 'grocer at Green Basket (evenings at the Corner Mart)',
    look: { body: 'athletic', height: 0.65, hair: 'short spiky with a sweatband', hairColor: HAIR[0], skin: SKIN[5], eyes: EYES[2], outfit: { top: 'sleeveless sports top', bottom: 'running shorts', extra: 'wristbands', colors: [CLOTH.teal, CLOTH.navy, CLOTH.white] } },
    about: 'Runs the beach at sunrise, delivers groceries by bike, and turns everything into a friendly race.',
    restDays: [5], rainSpot: 'convenience',
    work: [[0, 5.5, H, 'sleep'], [5.5, 7, 'beach', 'jog', H, 'home'], [7, 7.5, H, 'eat'], [7.5, 15, 'grocery', 'work'], [15, 16, 'swim_cove', 'swim', H, 'home'], [16, 17, 'kiosk', 'eat'], [17, 21, 'convenience', 'work'], [21, 22.5, H, 'home'], [22.5, 24, H, 'sleep']],
    rest: [[0, 5, H, 'sleep'], [5, 9, 'forest_trail', 'jog', H, 'home'], [9, 12, 'falls_pool', 'explore', 'cafe', 'eat'], [12, 15, 'mountain_lookout', 'explore', H, 'home'], [15, 18, 'beach', 'play', 'convenience', 'chat'], [18, 22, H, 'home'], [22, 24, H, 'sleep']],
    loves: ['watermelon', 'berry_smoothie', 'sports_ball'], likes: ['#fruit', '#fish_sea', 'lemonade', 'rice_balls', 'egg', 'watermelon_cooler'], dislikes: ['chocolates', 'grilled_cheese'],
    lines: {
      greet: { morning: 'Morning, {player}! Already ran the whole beach. Twice! Join me tomorrow?', day: 'Hey hey! {player}! Need anything? Fresh stock just came in!', evening: 'Evening shift! The Corner Mart never sleeps. Well, I do. Eventually.', night: 'Late snack run? I won\'t judge. Much.' },
      weather: { sunny: 'Perfect running weather! Sun, sea breeze, go go go!', cloudy: 'Clouds keep it cool. Best day for a long run!', rain: 'Rain run! Builds character. And puddles. Mostly puddles.' },
      tiers: [
        ['Jun! Grocer, runner, champion of the Meadowlight bike lap. Unofficially.', 'Fresh veg in the front, seeds on the rack. Easy!'],
        ['You\'re getting fit walking all over town! I can tell!', 'Race you to the fountain! ...Next time.'],
        ['I beat my record today. You\'re the first person I\'ve told!', 'Eat your vegetables! I grow some of mine in the beach sand.'],
        ['Honestly? Running alone gets lonely. I\'m glad you\'re around.', 'Teammates for life, {player}. Fist bump!'],
        ['Best friend, best training partner, best customer! The triple crown!', 'Whatever you\'re chasing, I\'ve got your back.'],
      ],
      work: 'What\'ll it be? I can bag it faster than you can say "carrot"!', home: 'Excuse the shoes. All of them. I have a lot of shoes.', out: 'Stretch with me! Arms up! ...Okay, you don\'t have to.',
      gift: { love: 'NO WAY! This is the best! You\'re the best!', like: 'Nice! Thanks, {player}!', neutral: 'Ha, thanks!', dislike: 'Oh, uh... I\'ll share it with someone who\'ll love it!' },
      events: {
        1: 'My power smoothie recipe! Berries, milk, honey, and a ton of attitude.',
        2: 'Grow tonic! Your plants will sprint. Get it?',
        3: 'Matching sportswear! Now we\'re officially a team.',
        4: 'The best running shoes in town, and my watermelon cooler recipe. Let\'s go!',
      },
    },
    rewards: { 1: [{ type: 'recipe', id: 'berry_smoothie' }], 2: [{ type: 'item', id: 'fert_speed', n: 5 }], 3: [{ type: 'clothing', want: ['sport', 'active', 'casual'] }], 4: [{ type: 'clothing', want: ['shoes', 'sneaker', 'feet'] }, { type: 'recipe', id: 'watermelon_cooler' }] },
    requests: [
      { type: 'fetch', item: 'carrot', n: 5, ask: 'Carrot juice for the beach run club! Can you grow me five carrots?', thanks: 'Vitamins! Team spirit! Thank you!' },
      { type: 'catch', item: 'mackerel', n: 1, ask: 'I promised a customer a fresh mackerel. Could you catch one off the pier?', thanks: 'Fresh as it gets! You\'re fast!' },
      { type: 'fetch', item: 'watermelon', n: 1, ask: 'Beach party! We need the biggest watermelon in town. Up for it?', thanks: 'It\'s HUGE! Legendary! Party\'s on!' },
    ],
  },
  {
    id: 'odette', name: 'Odette Quill', personality: 'bookish', age: 'adult', home: 'r4', job: 'books', jobTitle: 'bookseller at Inkwell Books',
    look: { body: 'slim', height: 0.6, hair: 'neat bob with a fringe', hairColor: HAIR[9], skin: SKIN[0], eyes: EYES[3], outfit: { top: 'collared blouse under a knitted vest', bottom: 'pleated midi skirt', extra: 'round glasses', colors: [CLOTH.navy, CLOTH.mustard, CLOTH.cream] } },
    about: 'Has read every book in her shop at least twice. Quotes poems without meaning to. Secretly writes a novel about Meadowlight.',
    restDays: [3], rainSpot: 'books',
    work: [[0, 7, H, 'sleep'], [7, 8.5, 'cafe', 'eat'], [8.5, 12.5, 'books', 'work'], [12.5, 13.5, 'restaurant', 'eat'], [13.5, 18, 'books', 'work'], [18, 19.5, 'lake_boardwalk', 'read', 'books', 'read'], [19.5, 23, H, 'read'], [23, 24, H, 'sleep']],
    rest: [[0, 8, H, 'sleep'], [8, 12, H, 'read'], [12, 15, 'plaza_bench', 'read', 'cafe', 'read'], [15, 18, 'townhall', 'read'], [18, 20, 'pier', 'stroll', 'books', 'read'], [20, 23.5, H, 'read'], [23.5, 24, H, 'sleep']],
    loves: ['star_map', 'tea_tin', 'honey_lemon_tea'], likes: ['picture_book', 'sketchbook', 'latte', 'scented_candle', 'edelweiss', '#collectible'], dislikes: ['sports_ball', 'seaweed'],
    lines: {
      greet: { morning: 'Good morning, {player}. "Every morning is a blank page," as they say.', day: 'Ah, {player}. Looking for anything in particular? Or just looking? Both are good.', evening: 'Good evening. The best reading light is just before sunset.', night: 'You too? Some of us are night-time people. The best chapters happen late.' },
      weather: { sunny: 'Sunny days send everyone outdoors. More books for me.', cloudy: 'A perfectly grey day. Ideal for mysteries.', rain: 'Rain is the town\'s way of saying "stay in and read".' },
      tiers: [
        ['Odette Quill, Inkwell Books. Cookbooks are by the window, stories at the back.', 'Do you read? No pressure. Well, a little pressure.'],
        ['You came back! A returning reader is the highest compliment.', 'The Meadowlight town history is on the second shelf. It\'s charming.'],
        ['I\'m writing something. About the town. You might be in it.', 'I saved a book for you. I think you\'ll understand why when you read it.'],
        ['You\'ve become one of my favourite characters. In life, I mean.', 'Talking to you is like finding a good book by chance.'],
        ['My dearest friend. If my life were a novel, you\'d be the turning point.', 'I finished the first chapter of my book. You\'re the first to know.'],
      ],
      work: 'Welcome. Please browse slowly; books like to be noticed.', home: 'Mind the stacks. They have a system. I am the only one who knows it.', out: 'A bench, a breeze, and a chapter. Life is simple, really.',
      gift: { love: 'Oh! This is exquisite. I\'m quite speechless, which is rare.', like: 'How thoughtful! Thank you.', neutral: 'Thank you, that\'s kind of you.', dislike: 'Ah. Hm. It\'s the thought that counts, as the saying goes.' },
      events: {
        1: 'A cookbook from my shelf, with my notes in the margins. Breakfast is important.',
        2: 'My honey lemon tea. It has seen me through many long novels.',
        3: 'A shelf, for the books you\'ll collect. Everyone needs a place for stories.',
        4: 'These glasses suit you. And this star map, so you never lose your way home.',
      },
    },
    rewards: { 1: [{ type: 'item', id: 'book_breakfast', n: 1 }], 2: [{ type: 'recipe', id: 'honey_lemon_tea' }], 3: [{ type: 'furniture', want: ['shelf', 'book', 'storage'] }], 4: [{ type: 'clothing', want: ['glasses', 'accessory', 'smart'] }, { type: 'item', id: 'star_map', n: 1 }] },
    requests: [
      { type: 'fetch', item: 'edelweiss', n: 1, ask: 'I want to press an edelweiss for a bookmark. They grow up on the mountain. Could you find one?', thanks: 'Perfect. It will mark the happiest page.' },
      { type: 'cook', item: 'honey_lemon_tea', n: 1, ask: 'My throat is sore from reading aloud to the children. A honey lemon tea would be heavenly.', thanks: 'Ahh. Better already. You\'re a treasure.' },
      { type: 'deliver', to: 'pip', ask: 'Pip ordered a picture book about dragons. Would you take it to him?', thanks: 'He was happy? Then my day is complete.' },
    ],
  },
  {
    id: 'celeste', name: 'Celeste Vanteuil', personality: 'elegant', age: 'adult', home: 'r5', job: 'clothes', jobTitle: 'designer at Thread & Bloom',
    look: { body: 'tall', height: 0.85, hair: 'long sleek waves swept to one side', hairColor: HAIR[0], skin: SKIN[6], eyes: EYES[6], outfit: { top: 'tailored wrap blouse', bottom: 'wide-leg trousers', extra: 'silk scarf and pearl earrings', colors: [CLOTH.plum, CLOTH.cream, CLOTH.mustard] } },
    about: 'Designs every outfit in Thread & Bloom by hand. Always composed, secretly sentimental, keeps every thank-you note.',
    restDays: [0], rainSpot: 'clothes',
    work: [[0, 7.5, H, 'sleep'], [7.5, 9, 'cafe', 'eat'], [9, 13, 'clothes', 'work'], [13, 14, 'restaurant', 'eat'], [14, 18, 'clothes', 'work'], [18, 19, 'salon', 'chat'], [19, 21, 'restaurant', 'eat'], [21, 23, H, 'home'], [23, 24, H, 'sleep']],
    rest: [[0, 8.5, H, 'sleep'], [8.5, 11, H, 'home'], [11, 14, 'blossom_walk', 'sketch', 'clothes', 'work'], [14, 17, 'beach_boardwalk', 'stroll', 'salon', 'chat'], [17, 20, 'mcafe', 'tea'], [20, 23, H, 'home'], [23, 24, H, 'sleep']],
    loves: ['perfume', 'pearl', 'rose'], likes: ['knitted_scarf', 'rose_jelly', 'sea_glass', 'lily', 'chocolates', 'bouquet'], dislikes: ['mushroom', 'beach_crab', 'acorn'],
    lines: {
      greet: { morning: 'Good morning, {player}. You look rested. It suits you.', day: 'Ah, {player}. Do come in. The light is beautiful in here at this hour.', evening: 'Good evening, darling. Dinner at the bistro? It\'s tradition.', night: 'Still out? The night air does wonders for the complexion.' },
      weather: { sunny: 'Sunshine calls for linen and a wide-brimmed hat.', cloudy: 'Overcast light is the most flattering light. Remember that.', rain: 'Rain is simply an invitation to wear one\'s best coat.' },
      tiers: [
        ['Celeste Vanteuil. Welcome to Thread & Bloom. Take your time, nothing here is rushed.', 'Colour is a mood you can wear. Choose a happy one.'],
        ['Your style is developing. I notice these things.', 'A good scarf solves most problems.'],
        ['I\'ve started sketching a design with you in mind. Don\'t ask; it isn\'t ready.', 'You have a way of making people feel at ease. That is true elegance.'],
        ['I keep every thank-you note I\'m given. I have a few from you now.', 'Between us, I sew late at night with the window open. It\'s my favourite hour.'],
        ['You, my dear, are my muse. And my dearest friend.', 'Whatever you wear, wear it like you belong. You do.'],
      ],
      work: 'Welcome, welcome. Shall I find you something in your colours?', home: 'Please, sit. Tea? I insist.', out: 'Even a walk deserves a good pair of shoes.',
      gift: { love: 'Oh, how exquisite! You have impeccable taste.', like: 'Charming. Thank you, darling.', neutral: 'How kind. Thank you.', dislike: 'Ah... how... rustic. Thank you, all the same.' },
      events: {
        1: 'A little accessory. Every outfit needs one finishing touch.',
        2: 'I made this in your colours. Wear it and think of me.',
        3: 'For your home, darling. A room should be dressed as carefully as a person.',
        4: 'My finest piece, made for you. And my rose petal jelly recipe, which I tell no one.',
      },
    },
    rewards: { 1: [{ type: 'clothing', want: ['accessory', 'jewel', 'scarf'] }], 2: [{ type: 'clothing', want: ['elegant', 'smart', 'formal'] }], 3: [{ type: 'furniture', want: ['mirror', 'decor', 'lamp'] }], 4: [{ type: 'clothing', want: ['formal', 'dress', 'elegant'] }, { type: 'recipe', id: 'rose_jelly' }] },
    requests: [
      { type: 'fetch', item: 'rose', n: 2, q: 2, ask: 'I\'m designing a rose-print dress and need real roses to study. Two fine ones, if you can.', thanks: 'Exquisite. The dress will be breathtaking.' },
      { type: 'fetch', item: 'sea_glass', n: 2, ask: 'Sea glass buttons! Wouldn\'t that be divine? I need two pieces from the beach.', thanks: 'They catch the light perfectly. Thank you, darling.' },
      { type: 'deliver', to: 'sora', ask: 'Would you bring this fabric sample to Sora at the salon? We\'re collaborating.', thanks: 'Wonderful. Art and fashion, hand in hand.' },
    ],
  },
  {
    id: 'pip', name: 'Pip Oakhold', personality: 'energetic kid', age: 'child', home: 'r2', job: null, jobTitle: 'Bram\'s nephew, full-time adventurer',
    look: { body: 'child', height: 0.2, hair: 'messy short hair with a cowlick', hairColor: HAIR[9], skin: SKIN[3], eyes: EYES[8], outfit: { top: 'striped T-shirt', bottom: 'shorts with patched knees', extra: 'band-aid on the nose, sneakers', colors: [CLOTH.red, CLOTH.denim, CLOTH.butter] } },
    about: 'Eight years old, fast as a rabbit, collects anything shiny. Wants to be an explorer like Ren and a carpenter like his uncle.',
    restDays: [], rainSpot: 'books',
    work: [[0, 7, H, 'sleep'], [7, 8.5, H, 'eat'], [8.5, 12, 'fountain', 'play', 'books', 'read'], [12, 13, 'pizza', 'eat'], [13, 16, 'beach', 'play', 'books', 'read'], [16, 18, 'lily_pond', 'fish', 'furniture', 'play'], [18, 20, H, 'eat'], [20, 24, H, 'sleep']],
    rest: [],
    loves: ['sports_ball', 'plush_bear', 'starfish'], likes: ['picture_book', 'chocolates', 'pancakes', '#shell', 'blue_feather', 'hot_cocoa'], dislikes: ['cabbage', 'lettuce', 'eggplant'],
    lines: {
      greet: { morning: '{player}! {player}! Good morning! Guess what! ...I forgot. But it was good!', day: 'Hi hi hi! Wanna race? Wanna see a bug? Wanna see TWO bugs?', evening: 'Uncle Bram says I have to be home by dark. That\'s like, SOON.', night: 'I\'m not supposed to be up! Don\'t tell!' },
      weather: { sunny: 'It\'s SO sunny! Best day ever! Every day is best day ever!', cloudy: 'That cloud looks like a dragon. A nice dragon.', rain: 'PUDDLES! Uncle Bram says no jumping. I\'m gonna jump a little.' },
      tiers: [
        ['I\'m Pip! I\'m eight! I know where all the frogs live!', 'Are you new? You\'re new! Do you have a dog? I want a dog.'],
        ['You came back! Wanna see my shell collection? It\'s in my pocket. It\'s sandy.', 'Ren says explorers need a map. I\'m making one. You\'re on it!'],
        ['You\'re my second best friend! First is Uncle Bram. Don\'t tell him though.', 'I caught a goldfish! I let it go. It said thanks. Probably.'],
        ['You\'re like a big sister or big brother but cooler!', 'When I grow up I\'m gonna build you a treehouse. A huge one!'],
        ['You\'re my BEST friend! Uncle Bram said that\'s okay!', 'I saved my best shell for you. It\'s the shiniest one ever.'],
      ],
      work: 'I\'m on an adventure! Wanna come?', home: 'Uncle Bram! {player} is here! Can they stay for dinner?!', out: 'Look look look! A beetle! It\'s shiny!',
      gift: { love: 'WHOA! For REAL?! This is the BEST! THANK YOU!', like: 'Cool! Thanks!', neutral: 'Oh! Thanks!', dislike: 'Ewww... I mean, thank you. Uncle Bram says say thank you.' },
      events: {
        1: 'I found a four-leaf clover! It\'s lucky! You can have it!',
        2: 'Uncle Bram taught me hot cocoa! It\'s the only thing I can make! Here!',
        3: 'I built this! Well, Uncle Bram helped. A little. A lot. Here!',
        4: 'A hat, like a real explorer! And my best ball. Now we can play anytime!',
      },
    },
    rewards: { 1: [{ type: 'item', id: 'clover', n: 1 }], 2: [{ type: 'recipe', id: 'hot_cocoa' }], 3: [{ type: 'furniture', want: ['toy', 'kids', 'small', 'decor'] }], 4: [{ type: 'clothing', want: ['hat', 'cap', 'head'] }, { type: 'item', id: 'sports_ball', n: 1 }] },
    requests: [
      { type: 'fetch', item: 'starfish', n: 1, ask: 'I need a starfish for my collection! A real one! From the beach! Pleeease?', thanks: 'A STARFISH! It\'s perfect! It\'s going right next to my shells!' },
      { type: 'catch', item: 'goldfish', n: 1, ask: 'Can you catch a goldfish from the Lily Pond? I just wanna look at it! Then we let it go!', thanks: 'It\'s so ORANGE! Hi fishy! Okay, bye fishy! ...Can you keep it safe?' },
      { type: 'fetch', item: 'acorn', n: 5, ask: 'I\'m building a squirrel house! It needs five acorns! For the squirrels!', thanks: 'The squirrels are gonna be SO happy! Thanks!' },
    ],
  },
  {
    id: 'mabel', name: 'Mabel Thistlewood', personality: 'wise elder', age: 'elder', home: 'r7', job: 'townhall', jobTitle: 'Mayor of Meadowlight',
    look: { body: 'elder', height: 0.35, hair: 'silver hair in a soft low bun', hairColor: HAIR[8], skin: SKIN[1], eyes: EYES[3], outfit: { top: 'cardigan with a brooch', bottom: 'long tweed skirt', extra: 'reading glasses on a chain, walking cane', colors: [CLOTH.sage, CLOTH.brown, CLOTH.cream] } },
    about: 'Mayor for thirty years and gardener for longer. Remembers every family\'s story and every rose she ever planted.',
    restDays: [6], rainSpot: 'townhall',
    work: [[0, 6, H, 'sleep'], [6, 7.5, H, 'garden'], [7.5, 8.5, 'cafe', 'eat'], [8.5, 12, 'townhall', 'work'], [12, 13, 'fountain', 'walk', 'cafe', 'eat'], [13, 16, 'townhall', 'work'], [16, 17.5, 'plaza_bench', 'rest', 'cafe', 'tea'], [17.5, 19, 'fountain', 'chat', 'townhall', 'work'], [19, 21, H, 'home'], [21, 24, H, 'sleep']],
    rest: [[0, 6.5, H, 'sleep'], [6.5, 10, H, 'garden'], [10, 13, 'community_garden', 'garden', 'greenhouse', 'garden'], [13, 15, 'mcafe', 'tea'], [15, 18, 'mountain_lookout', 'rest', 'mcafe', 'tea'], [18, 21, H, 'home'], [21, 24, H, 'sleep']],
    loves: ['tea_tin', 'edelweiss', 'pumpkin_pie'], likes: ['#flower', 'honey_lemon_tea', 'knitted_scarf', '#dish', 'apple'], dislikes: ['beach_crab'],
    lines: {
      greet: { morning: 'Good morning, dear. I\'ve been in my roses since six. Old habits.', day: 'Ah, {player}. Come, walk with me a moment.', evening: 'Good evening. This is the hour when the town tells you its secrets.', night: 'Off to bed soon, dear. Tomorrow will want you rested.' },
      weather: { sunny: 'A good day for drying linen and for long walks.', cloudy: 'The clouds keep the garden cool. My roses thank them.', rain: 'Rain is the garden\'s way of saying thank you. Let it.' },
      tiers: [
        ['Welcome to Meadowlight, dear. I\'m Mabel, the mayor. Anything you need, the town hall door is open.', 'Have you met everyone yet? Take your time. Friendships are like gardens.'],
        ['You\'re settling in nicely. The town has noticed.', 'My late husband planted the cherry trees by the plaza. Forty years ago now.'],
        ['You remind me of myself when I first came here. Bright eyes, muddy boots.', 'A town is only as warm as the people who choose to care for it.'],
        ['I\'m old enough to know a good heart. Yours is one.', 'If I ever step down, I hope someone like you keeps an eye on things.'],
        ['You\'ve become part of Meadowlight\'s story, dear. And part of mine.', 'Thank you for loving this little town the way I do.'],
      ],
      work: 'Town business! Permits, plans and a great deal of tea. How can I help?', home: 'Come in, come in. The kettle\'s always on.', out: 'Walking is how a mayor listens to her town.',
      gift: { love: 'Oh, my dear. You\'ve made an old woman very happy.', like: 'How lovely. Thank you, dear.', neutral: 'Thank you, dear. You\'re very kind.', dislike: 'Ah. Well. I\'ll find it a good home, dear.' },
      events: {
        1: 'Take this paint permit, dear. A home should wear the colours of its owner.',
        2: 'My pumpkin soup. The recipe is older than the town hall.',
        3: 'This was in my family for years. I\'d like it to be in yours.',
        4: 'The Harvest Feast. Every mayor passes it on to someone special. Now it\'s yours.',
      },
    },
    rewards: { 1: [{ type: 'item', id: 'permit_paint', n: 1 }], 2: [{ type: 'recipe', id: 'pumpkin_soup' }], 3: [{ type: 'furniture', want: ['clock', 'decor', 'lamp'] }], 4: [{ type: 'recipe', id: 'harvest_feast' }, { type: 'title', id: 'title_mayors_friend' }] },
    requests: [
      { type: 'fetch', item: 'pumpkin', n: 1, q: 2, ask: 'The town hall needs a proud pumpkin for the window display. Could you grow a fine one?', thanks: 'Splendid! The whole town will stop to admire it.' },
      { type: 'fetch', item: '#flower', n: 6, ask: 'The plaza planters look a bit bare. Six flowers of any kind would brighten them.', thanks: 'Look at that colour! The plaza is smiling again.' },
      { type: 'deliver', to: 'ren', ask: 'Would you carry this letter to Ren at the lake? It\'s about the new boat dock.', thanks: 'Thank you, dear. Ren never answers letters, but he does answer you.' },
    ],
  },
  {
    id: 'sora', name: 'Sora Linden', personality: 'artistic', age: 'adult', home: 'm2', job: 'salon', jobTitle: 'stylist and painter at Glow Salon',
    look: { body: 'slim', height: 0.55, hair: 'asymmetric bob with a pastel streak', hairColor: HAIR[12], skin: SKIN[2], eyes: EYES[10], outfit: { top: 'oversized paint-splashed shirt', bottom: 'cropped trousers', extra: 'many rings, a pencil behind the ear', colors: [CLOTH.lilac, CLOTH.sky, CLOTH.white] } },
    about: 'Cuts hair by day and paints by sunrise and sunset. Sees colours other people miss. Lives up on the mountain for the light.',
    restDays: [1], rainSpot: 'mcafe',
    work: [[0, 5.5, H, 'sleep'], [5.5, 8, 'mountain_lookout', 'sketch', H, 'sketch'], [8, 9.5, 'mcafe', 'eat'], [9.5, 13, 'salon', 'work'], [13, 14, 'fountain', 'sketch', 'cafe', 'eat'], [14, 18, 'salon', 'work'], [18, 20, 'pier', 'sketch', 'books', 'read'], [20, 21.5, 'mcafe', 'tea'], [21.5, 23.5, H, 'home'], [23.5, 24, H, 'sleep']],
    rest: [[0, 5, H, 'sleep'], [5, 9, 'mountain_lookout', 'sketch', H, 'sketch'], [9, 13, 'falls_pool', 'sketch', 'mcafe', 'sketch'], [13, 17, 'blossom_walk', 'sketch', 'books', 'read'], [17, 20, 'beach', 'sketch', 'mcafe', 'tea'], [20, 24, H, 'home']],
    loves: ['crystal', 'sketchbook', 'quartz'], likes: ['#flower', 'sea_glass', 'blue_feather', 'latte', 'sunflower', 'heron_feather'], dislikes: ['potato', 'acorn'],
    lines: {
      greet: { morning: 'Morning, {player}. Did you see the sunrise? It was apricot and lilac today.', day: 'Hey, {player}. Hold still. The light on you right now... okay, done.', evening: 'Golden hour. Everyone looks like a painting.', night: 'The moon is my favourite white. It\'s not really white at all.' },
      weather: { sunny: 'Hard shadows today. Very dramatic. I approve.', cloudy: 'Soft light, no shadows. The colours glow from inside.', rain: 'Rain turns the whole town into a watercolour.' },
      tiers: [
        ['Sora. I do hair, and I paint. Mostly the second when I should be doing the first.', 'Your hair has potential. Everyone\'s does.'],
        ['You have an interesting face. In a good way. A paintable way.', 'Come up to the mountain at sunrise sometime. Worth the climb.'],
        ['I painted the lake yesterday and put a little you on the dock. You don\'t mind?', 'You notice things too. I can tell.'],
        ['You\'re one of the few people I\'d let watch me paint.', 'Some colours only show up when you\'re around. Strange, right?'],
        ['You\'re my favourite subject, {player}. And my favourite person.', 'I\'m painting Meadowlight for an exhibition. You\'re in the centre.'],
      ],
      work: 'Sit, sit. Let\'s find the version of you that\'s already in there.', home: 'Careful, the paint\'s still wet. Everywhere. Always.', out: 'Look at that. Look at that colour. Nobody else is looking.',
      gift: { love: 'This is... I need to paint this. Thank you.', like: 'Oh, nice colour. Thank you.', neutral: 'Thanks, {player}.', dislike: 'Hm. It\'s... very brown. Thank you, though.' },
      events: {
        1: 'A hair clip I made from sea glass. It catches the light when you move.',
        2: 'A painting for your wall. It\'s the lake at dawn. You\'re in it, tiny.',
        3: 'I designed this outfit with Celeste. The colours are yours.',
        4: 'My best painting, for your home. And a crystal from the mountain. It\'s you, in a stone.',
      },
    },
    rewards: { 1: [{ type: 'clothing', want: ['jewelry', 'hair', 'accessory', 'clip'] }], 2: [{ type: 'furniture', want: ['art', 'painting', 'wall', 'decor'] }], 3: [{ type: 'clothing', want: ['artsy', 'creative', 'casual'] }], 4: [{ type: 'furniture', want: ['painting', 'art', 'wall', 'decor'] }, { type: 'item', id: 'crystal', n: 1 }] },
    requests: [
      { type: 'fetch', item: 'quartz', n: 1, ask: 'I need a piece of rose quartz to grind for paint. They\'re up on the mountain rocks.', thanks: 'That pink! I\'ll make a whole sunset with it.' },
      { type: 'fetch', item: 'sunflower', n: 2, ask: 'Two sunflowers for a still life? The real ones, not from memory.', thanks: 'Perfect. They practically paint themselves.' },
      { type: 'fetch', item: 'heron_feather', n: 1, ask: 'A heron feather would make the most beautiful brush. They drop them by the lake.', thanks: 'Look how fine it is. Thank you, {player}.' },
    ],
  },
  {
    id: 'teo', name: 'Teo Saffron', personality: 'foodie', age: 'adult', home: 'r6', job: 'restaurant', alsoRuns: ['pizza'], jobTitle: 'chef at the Lantern Bistro (lunch at Sunny Slice)',
    look: { body: 'round', height: 0.6, hair: 'curly short hair, neat moustache', hairColor: HAIR[1], skin: SKIN[4], eyes: EYES[1], outfit: { top: 'chef\'s jacket with rolled sleeves', bottom: 'checked chef trousers', extra: 'neckerchief', colors: [CLOTH.white, CLOTH.charcoal, CLOTH.red] } },
    about: 'Cooks lunch at Sunny Slice and dinner at the Lantern Bistro. Believes every problem can be solved with the right soup.',
    restDays: [0], rainSpot: H,
    work: [[0, 7, H, 'sleep'], [7, 8.5, 'grocery', 'shop'], [8.5, 11, 'forest_clearing', 'forage', H, 'cook'], [11, 15, 'pizza', 'work'], [15, 16.5, H, 'rest'], [16.5, 22, 'restaurant', 'work'], [22, 23.5, H, 'home'], [23.5, 24, H, 'sleep']],
    rest: [[0, 8, H, 'sleep'], [8, 10, 'bakery', 'eat'], [10, 13, 'forest_trail', 'forage', H, 'cook'], [13, 16, 'community_garden', 'garden', 'greenhouse', 'garden'], [16, 19, H, 'cook'], [19, 21, 'cafe', 'eat'], [21, 24, H, 'sleep']],
    loves: ['mushroom', 'cheese', 'harvest_feast'], likes: ['#veg', '#dish', 'herbs', 'olive_oil', '#fish', 'tomato'], dislikes: ['pinecone', 'river_stone'],
    lines: {
      greet: { morning: 'Buongiorno! I mean, good morning! The market had the most beautiful tomatoes!', day: '{player}! Have you eaten? You look hungry. Everyone looks hungry to me.', evening: 'Evening service! The kitchen is singing tonight.', night: 'Late night? A bowl of soup fixes everything. Trust me.' },
      weather: { sunny: 'Sunny days are for salads and cold lemonade!', cloudy: 'Cloudy... a risotto kind of day.', rain: 'Rain means soup. Rain always means soup.' },
      tiers: [
        ['Teo! Chef! Eater! Lunch at Sunny Slice, dinner at the Lantern Bistro. Come hungry.', 'Do you cook? You should cook. Everyone should cook!'],
        ['You came back! You liked the food, yes? Of course you did.', 'The secret to good food? Good ingredients and a happy cook.'],
        ['I\'m saving you a table every night now. Don\'t tell the others.', 'Your vegetables are wonderful! You have the hands of a gardener.'],
        ['You know, cooking for a friend is the best kind of cooking.', 'I\'d trust you in my kitchen. That\'s the highest honour I give.'],
        ['My best friend! My best taster! My kitchen is your kitchen!', 'Whatever you\'re cooking, I\'m sure it\'s made with love.'],
      ],
      work: 'Busy, busy! But never too busy for you. Taste this!', home: 'Sit, eat, then we talk. That\'s the rule.', out: 'Mushrooms! Do you smell that? The forest is generous today.',
      gift: { love: 'Magnifico! This is a treasure! I could cry!', like: 'Ah, wonderful ingredients! Thank you!', neutral: 'Thank you, my friend!', dislike: 'Hmm... I cannot cook this. But thank you!' },
      events: {
        1: 'My tomato pasta. Simple, honest, perfect. Like you!',
        2: 'Pizza! The Sunny Slice classic. Now you can make it at home.',
        3: 'My notebook of bistro classics. Guard it with your life!',
        4: 'A stove fit for a chef, and my ratatouille. You\'re family at my table now.',
      },
    },
    rewards: { 1: [{ type: 'recipe', id: 'tomato_pasta' }], 2: [{ type: 'recipe', id: 'pizza' }], 3: [{ type: 'item', id: 'book_bistro', n: 1 }], 4: [{ type: 'furniture', want: ['stove', 'oven', 'kitchen'] }, { type: 'recipe', id: 'ratatouille' }] },
    requests: [
      { type: 'fetch', item: 'mushroom', n: 4, ask: 'I need four forest mushrooms for tonight\'s risotto special. Could you forage some?', thanks: 'Beautiful! The risotto will be legendary tonight!' },
      { type: 'fetch', item: 'tomato', n: 5, ask: 'Tomato sauce emergency! Five ripe tomatoes, please, my friend!', thanks: 'Saved! The sauce is saved! You\'re a hero!' },
      { type: 'catch', item: '#fish_river', n: 2, ask: 'Two river fish for the fish special? Fresh from River Bend would be perfect.', thanks: 'So fresh! These will be the star of the menu.' },
    ],
  },
  {
    id: 'ren', name: 'Ren Driftwood', personality: 'adventurous', age: 'adult', home: 'lake1', job: 'bait', jobTitle: 'keeper of Bait & Tackle, explorer',
    look: { body: 'lean', height: 0.7, hair: 'shaggy shoulder-length hair tied back', hairColor: HAIR[3], skin: SKIN[5], eyes: EYES[4], outfit: { top: 'rolled-sleeve explorer shirt', bottom: 'cargo shorts', extra: 'bucket hat with fishing flies, compass necklace', colors: [CLOTH.forest, CLOTH.camel, CLOTH.mustard] } },
    about: 'Sailed half the world and came home to Mirror Lake. Knows every fish in Meadowlight and has a story for each one.',
    restDays: [3], rainSpot: 'lake_dock', rainLover: true,
    work: [[0, 5, H, 'sleep'], [5, 7, 'lake_dock', 'fish'], [7, 7.5, H, 'eat'], [7.5, 12, 'bait', 'work'], [12, 13, H, 'eat'], [13, 16.5, 'bait', 'work'], [16.5, 19, 'falls_pool', 'explore'], [19, 21, 'pier_end', 'fish'], [21, 23, H, 'home'], [23, 24, H, 'sleep']],
    rest: [[0, 4.5, H, 'sleep'], [4.5, 9, 'mountain_lookout', 'explore'], [9, 13, 'forest_trail', 'explore'], [13, 17, 'river_bend', 'fish'], [17, 20, 'pier_end', 'fish'], [20, 24, H, 'home']],
    loves: ['#fish_rare', 'amber', 'star_map'], likes: ['#fish', '#collectible', 'sushi', 'grilled_fish', 'rice_balls'], dislikes: ['perfume', 'scented_candle'],
    lines: {
      greet: { morning: 'Morning! The lake was like glass at dawn. You should\'ve seen it.', day: 'Ahoy, {player}! Need bait? Advice? A wild story? I\'ve got all three.', evening: 'Evening bite is the best bite. Grab a rod!', night: 'Night fishing\'s where the legends are. The catfish, the koi... and the quiet.' },
      weather: { sunny: 'Sunny! The sea fish come up to bask. Good day for the pier.', cloudy: 'Clouds? The carp love it. So do I.', rain: 'Rain! Best fishing weather there is. Folks hide indoors; fish come out to play.' },
      tiers: [
        ['Ren Driftwood. Bait & Tackle. If it swims, I know about it.', 'First tip: the Lake Dock in the morning. You\'ll thank me.'],
        ['You\'ve got the patience of a real angler. That\'s rare.', 'Ever heard of the Lantern Koi? Glows on rainy nights. I\'ve seen it once.'],
        ['I\'ve been to the far seas and back, but this lake is where my heart is.', 'You and me should fish the falls sometime. There\'s a rainbow fish up there.'],
        ['You\'re a true friend, {player}. The kind you meet once in a long voyage.', 'I\'m drawing a map of every fishing spot. Want to add your secrets?'],
        ['Best friend and best fishing partner. The sea\'s been good to me.', 'Wherever the current takes you, you\'ve always got a dock here.'],
      ],
      work: 'Bait\'s fresh, rods are strung. What are we after today?', home: 'Welcome aboard! Well, it\'s a cabin. Feels like a boat.', out: 'Listen... that\'s a fish jumping. Big one, too.',
      gift: { love: 'Now THAT is a treasure! You\'ve got an explorer\'s eye!', like: 'Nice find! Thanks, friend!', neutral: 'Cheers, {player}!', dislike: 'Ha, smells like a fancy shop. Thanks, though!' },
      events: {
        1: 'My campfire grilled fish. Learned it on a beach far, far away.',
        2: 'A foraging basket. Every explorer needs one. Fill it with treasures.',
        3: 'Explorer\'s clothes, made for weather. Rain or shine.',
        4: 'My old bamboo rod. It\'s caught legends. Now it\'s yours. And my sushi trick, too.',
      },
    },
    rewards: { 1: [{ type: 'recipe', id: 'grilled_fish' }], 2: [{ type: 'item', id: 'basket', n: 1 }], 3: [{ type: 'clothing', want: ['outdoor', 'explorer', 'casual'] }], 4: [{ type: 'item', id: 'rod_2', n: 1 }, { type: 'recipe', id: 'sushi' }] },
    requests: [
      { type: 'catch', item: 'rainbow_trout', n: 1, ask: 'A customer wants to see a rainbow trout before buying a rod. Could you catch one? Mornings or evenings at the lake.', thanks: 'Look at those colours! Sold three rods already!' },
      { type: 'fetch', item: 'river_stone', n: 3, ask: 'I need three flat river stones. For skipping. It\'s research. Very serious research.', thanks: 'Perfect skippers! I\'ll get seven bounces with these.' },
      { type: 'catch', item: 'velvet_eel', n: 1, ask: 'I\'ve been hunting a Velvet Eel for my log. Evenings and nights in the river. Up for it?', thanks: 'Ha! A beauty! That one\'s going in the logbook with your name.' },
    ],
  },
];
export const VILLAGER = Object.fromEntries(VILLAGERS.map((v) => [v.id, v]));

// ---------------------------------------------------------------- where a villager is
const plotById = Object.fromEntries(PLOTS.map((p) => [p.id, p]));
function resolvePlace(v, at) {
  const id = at === H ? v.home : at;
  if (POINTS[id]) return { at: id, x: POINTS[id].x, z: POINTS[id].z, area: POINTS[id].area, name: POINTS[id].name, indoor: false };
  const p = plotById[id];
  if (p) return { at: id, x: p.x, z: p.z, area: null, name: p.name || (id === v.home ? `${v.name.split(' ')[0]}'s home` : 'a house'), indoor: true, plot: id };
  return { at: v.home, x: plotById[v.home].x, z: plotById[v.home].z, area: null, name: 'home', indoor: true, plot: v.home };
}
export function scheduleFor(v, weekday) {
  return v.restDays.includes(weekday) && v.rest.length ? v.rest : v.work;
}
export function whereIs(v, hour, weekday, weather = 'sunny') {
  const blocks = scheduleFor(v, weekday);
  let b = blocks.find((x) => hour >= x[0] && hour < x[1]) || blocks[blocks.length - 1];
  let at = b[2], act = b[3];
  const place = resolvePlace(v, at);
  if (weather === 'rain' && !place.indoor && !v.rainLover && OUTDOOR_ACTS.concat(['read', 'eat', 'chat', 'rest', 'tea']).includes(act)) {
    at = b[4] || v.rainSpot || H; act = b[5] || (at === H ? 'home' : 'chat');
  }
  const out = resolvePlace(v, at);
  if (at === H && act === 'garden') out.indoor = false;            // in their own garden
  return { ...out, act, from: b[0], to: b[1], working: act === 'work' };
}

// ---------------------------------------------------------------- the system
export function createNpcs({ events = null, clock, profile, progression = null, cooking = null, rng = Math.random, catalogs = {} }) {
  const emit = (t, d) => events && events.emit(t, d);
  let cat = { furniture: catalogs.furniture || [], wardrobe: catalogs.wardrobe || [] };
  const st = {};
  for (const v of VILLAGERS) st[v.id] = freshState();
  function freshState() { return { points: 0, met: false, talkedDay: 0, giftDay: 0, talks: 0, gifts: 0, pending: [], request: null, lastRequestDay: 0, requestsDone: 0, reqIndex: 0 }; }

  const fill = (s) => String(s).replace(/\{player\}/g, profile.name);
  const gainMult = () => (profile.hasBuff('charm', clock.total) ? 1.25 : 1) * (profile.mood >= 70 ? 1.2 : 1);

  function addPoints(id, n) {
    const s = st[id]; const before = tierOf(s.points);
    s.points = Math.min(MAX_POINTS, s.points + Math.round(n));
    const after = tierOf(s.points);
    for (let t = before + 1; t <= after; t++) {
      s.pending.push(t);
      progression && progression.gain(XP.tierUp, 'friendship');
      emit('npc:tier', { npc: id, tier: t, name: TIERS[t].name });
    }
    return Math.round(n);
  }
  function reaction(v, itemId) {
    const it = getItem(itemId); if (!it) return 'neutral';
    const m = (list) => list.some((x) => (x[0] === '#' ? it.tags.includes(x.slice(1)) || it.kind === x.slice(1) : x === itemId));
    if (m(v.loves)) return 'love';
    if (m(v.dislikes)) return 'dislike';
    if (m(v.likes)) return 'like';
    if (['bouquet', 'chocolates'].includes(itemId) && v.age !== 'child') return 'like';     // almost everyone likes these
    return 'neutral';
  }
  // turn a reward spec into something real (catalog items are picked by category words; coins if nothing fits)
  function grant(rew, tier) {
    if (rew.type === 'recipe') { const ok = cooking ? cooking.learn(rew.id, 'friendship') : false; return { type: 'recipe', id: rew.id, name: ITEMS[rew.id] ? ITEMS[rew.id].name : rew.id, new: ok }; }
    if (rew.type === 'item') {
      if (ITEMS[rew.id] && ITEMS[rew.id].stack === 1 && profile.owns(rew.id)) { profile.addCoins(Math.max(200, Math.round(ITEMS[rew.id].price * 0.5)), 'gift'); return { type: 'coins', n: Math.max(200, Math.round(ITEMS[rew.id].price * 0.5)), instead: rew.id }; }
      profile.add(rew.id, rew.n || 1, 1, 'friendship'); return { type: 'item', id: rew.id, n: rew.n || 1, name: ITEMS[rew.id] ? ITEMS[rew.id].name : rew.id };
    }
    if (rew.type === 'title') { if (!profile.records.titles.includes(rew.id)) profile.records.titles.push(rew.id); return { type: 'title', id: rew.id }; }
    if (rew.type === 'furniture' || rew.type === 'clothing') {
      const list = (rew.type === 'furniture' ? cat.furniture : cat.wardrobe).filter((x) => x && x.category !== 'shop');   // never a shop fixture
      const owned = (x) => (rew.type === 'furniture' ? (profile.furniture[x.id] || 0) > 0 : profile.wardrobe.includes(x.id));
      const hay = (x) => `${x.category || ''} ${x.slot || ''} ${x.name || ''} ${x.id}`.toLowerCase();
      const byCost = (a, b) => (a.unlockLevel || 1) - (b.unlockLevel || 1) || (a.price || 0) - (b.price || 0);
      let pick = null;
      for (const w of rew.want || []) { pick = list.filter((x) => !owned(x) && hay(x).includes(w)).sort(byCost)[0]; if (pick) break; }
      if (!pick) pick = list.filter((x) => !owned(x)).sort(byCost)[0];
      if (pick) { profile.add(`${rew.type}:${pick.id}`, 1, 1, 'friendship'); return { type: rew.type, id: pick.id, name: pick.name }; }
      const n = 150 * tier; profile.addCoins(n, 'gift'); return { type: 'coins', n };
    }
    if (rew.type === 'coins') { profile.addCoins(rew.n, 'gift'); return { type: 'coins', n: rew.n }; }
    return null;
  }
  function offerRequest(v) {
    const s = st[v.id];
    if (s.request || !hasUnlock('requests', profile.level) || tierOf(s.points) < 1 || clock.day - s.lastRequestDay < 2) return null;
    if (rng() > 0.6) return null;
    const tpl = v.requests[s.reqIndex % v.requests.length]; s.reqIndex++;
    if (tpl.type === 'deliver' && !VILLAGER[tpl.to]) return null;
    s.request = { ...tpl, from: v.id, day: clock.day, expires: clock.day + 3 };
    s.lastRequestDay = clock.day;
    emit('npc:request', { npc: v.id, request: requestView(s.request) });
    return s.request;
  }
  function requestView(r) {
    if (!r) return null;
    const what = r.type === 'deliver' ? `Bring the parcel to ${VILLAGER[r.to].name}` : `${r.type === 'cook' ? 'Cook' : r.type === 'catch' ? 'Catch' : 'Bring'} ${r.n} ${r.item[0] === '#' ? tagName(r.item.slice(1)) : (ITEMS[r.item] ? ITEMS[r.item].name : r.item)}${r.q ? ` (${r.q}+ stars)` : ''}`;
    return { type: r.type, item: r.item || null, n: r.n || 0, q: r.q || 0, to: r.to || null, from: r.from, text: fill(r.ask), what, expires: r.expires };
  }
  function haveFor(r) {
    if (r.type === 'deliver') return true;
    if (r.item[0] === '#') return profile.countTag(r.item.slice(1)) >= r.n;
    if (r.q) { let c = 0; for (let q = r.q; q <= 3; q++) c += profile.count(r.item, q); return c >= r.n; }
    return profile.count(r.item) >= r.n;
  }
  function payRequest(v, r) {
    let value = 0;
    if (r.type !== 'deliver') {
      if (r.item[0] === '#') { const taken = profile.takeTag(r.item.slice(1), r.n); value = taken.reduce((s, x) => s + ITEMS[x.id].sell, 0); }
      else if (r.q) { let left = r.n; for (let q = r.q; q <= 3 && left; q++) { const k = Math.min(left, profile.count(r.item, q)); if (k) { profile.remove(r.item, k, q, 'request'); left -= k; } } value = sellPrice(r.item, r.q) * r.n; }
      else { profile.remove(r.item, r.n, null, 'request'); value = ITEMS[r.item].sell * r.n; }
    }
    const coins = Math.round(60 + value * 1.5);
    profile.addCoins(coins, 'request');
    const gained = addPoints(v.id, GAIN.request * gainMult());
    st[v.id].request = null; st[v.id].requestsDone++;
    profile.stat('requests_done', 1);
    progression && progression.gain(XP.request, 'request');
    emit('npc:request:done', { npc: v.id, request: r.type, item: r.item || null, coins });
    return { coins, gained };
  }

  const N = {
    villagers: VILLAGERS, points: POINTS, tiers: TIERS,
    setCatalogs({ furniture, wardrobe } = {}) { if (Array.isArray(furniture)) cat.furniture = furniture; if (Array.isArray(wardrobe)) cat.wardrobe = wardrobe; },
    get(id) { const v = VILLAGER[id]; if (!v) return null; return { ...v, ...N.friendship(id), met: st[id].met, request: requestView(st[id].request) }; },
    list() { return VILLAGERS.map((v) => ({ id: v.id, name: v.name, personality: v.personality, age: v.age, home: v.home, job: v.job, jobTitle: v.jobTitle, look: v.look, about: v.about, met: st[v.id].met, ...N.friendship(v.id), hasRequest: !!st[v.id].request })); },
    friendship(id) {
      const s = st[id]; if (!s) return null; const t = tierOf(s.points), next = TIERS[t + 1];
      return { points: s.points, tier: t, tierName: TIERS[t].name, next: next ? next.at : null, toNext: next ? next.at - s.points : 0, talkedToday: s.talkedDay === clock.day, giftedToday: s.giftDay === clock.day };
    },
    whereIs(id, hour = clock.hour, weekday = clock.weekday, weather = clock.weather) { const v = VILLAGER[id]; return v ? whereIs(v, hour, weekday, weather) : null; },
    whereAll(hour = clock.hour, weekday = clock.weekday, weather = clock.weather) { return VILLAGERS.map((v) => ({ id: v.id, ...whereIs(v, hour, weekday, weather) })); },
    giftReaction(id, itemId) { const v = VILLAGER[id]; return v ? reaction(v, itemId) : 'neutral'; },

    talk(id, { place = null } = {}) {
      const v = VILLAGER[id], s = st[id]; if (!v) return null;
      const L = v.lines, tier = tierOf(s.points);
      s.talks++;
      const firstEver = !s.met; s.met = true;
      // 1) a friendship moment waiting to happen
      if (s.pending.length) {
        const t = s.pending.shift();
        const rewards = (v.rewards[t] || []).map((r) => grant(r, t)).filter(Boolean);
        emit('npc:event', { npc: id, tier: t, rewards });
        return { npc: id, kind: 'event', tier: tierOf(s.points), line: fill(L.events[t]), rewards, gained: 0 };
      }
      // 2) a delivery for this villager?
      for (const o of VILLAGERS) {
        const r = st[o.id].request;
        if (r && r.type === 'deliver' && r.to === id) {
          const pay = payRequest(o, r); addPoints(id, GAIN.deliverTarget);
          return { npc: id, kind: 'delivery', tier, line: fill(`Oh, this is from ${o.name.split(' ')[0]}? How lovely, thank you!`), from: o.id, thanks: fill(r.thanks), coins: pay.coins, gained: pay.gained };
        }
      }
      // 3) first talk of the day: a greeting (time of day, then the weather) and a little friendship
      if (s.talkedDay !== clock.day) {
        s.talkedDay = clock.day;
        const gained = addPoints(id, GAIN.talk * gainMult());
        profile.stat('talks', 1); profile.changeMood(2);
        progression && progression.gain(XP.talk, 'talk');
        emit('npc:talked', { npc: id, first: true, firstEver });
        const part = partOfDay(clock.hour);
        const line = firstEver ? L.tiers[0][0] : `${L.greet[part]} ${L.weather[clock.weather] || ''}`.trim();
        const req = offerRequest(v);
        return { npc: id, kind: 'greet', tier: tierOf(s.points), line: fill(line), gained, request: requestView(req) };
      }
      emit('npc:talked', { npc: id, first: false, firstEver: false });
      // 4) an open request: remind (or say it can be handed in)
      if (s.request && s.request.type !== 'deliver') return { npc: id, kind: 'request', tier, line: haveFor(s.request) ? fill('Oh! Is that what I asked for?') : fill(s.request.ask), request: requestView(s.request), ready: haveFor(s.request), gained: 0 };
      // 5) a line for where we are, or a line from the friendship level (rotating, never the same twice in a row)
      const where = place || N.whereIs(id).act;
      if (s.talks % 3 === 0 && (where === 'work' || where === 'home')) return { npc: id, kind: 'place', tier, line: fill(where === 'work' ? L.work : L.home), gained: 0 };
      if (s.talks % 3 === 0) return { npc: id, kind: 'place', tier, line: fill(L.out), gained: 0 };
      const pool = []; for (let t = Math.max(0, tier - 1); t <= tier; t++) pool.push(...L.tiers[t]);
      return { npc: id, kind: 'chat', tier, line: fill(pool[(s.talks + clock.day) % pool.length]), gained: 0 };
    },

    give(id, itemId, q = null) {
      const v = VILLAGER[id], s = st[id], it = getItem(itemId);
      if (!v || !it) return { ok: false, reason: 'unknown' };
      if (['tool', 'bag', 'permit', 'book', 'furniture', 'clothing'].includes(it.kind)) return { ok: false, reason: 'not-giftable' };
      if (s.giftDay === clock.day) return { ok: false, reason: 'already-today', line: fill('You already gave me something today! Save it for tomorrow.') };
      if (!profile.remove(itemId, 1, q, 'gift')) return { ok: false, reason: 'not-carried' };
      const r = reaction(v, itemId);
      s.giftDay = clock.day; s.gifts++; s.met = true;
      const gained = addPoints(id, GAIN[r] * gainMult());
      profile.stat('gifts_given', 1); if (r === 'love') profile.stat('gifts_loved', 1);
      if (r === 'love' || r === 'like') profile.changeMood(4);
      progression && progression.gain(r === 'love' ? XP.giftLoved : XP.gift, 'gift');
      emit('npc:gift', { npc: id, item: itemId, reaction: r, kind: it.kind });
      return { ok: true, reaction: r, line: fill(v.lines.gift[r]), gained };
    },

    requestOf(id) { return st[id] ? requestView(st[id].request) : null; },
    canComplete(id) { const r = st[id] && st[id].request; return !!r && r.type !== 'deliver' && haveFor(r); },
    completeRequest(id) {
      const v = VILLAGER[id], s = st[id]; if (!v || !s.request) return { ok: false, reason: 'no-request' };
      const r = s.request;
      if (r.type === 'deliver') return { ok: false, reason: 'deliver-to-' + r.to };
      if (!haveFor(r)) return { ok: false, reason: 'missing' };
      const pay = payRequest(v, r);
      return { ok: true, line: fill(r.thanks), coins: pay.coins, gained: pay.gained };
    },
    dropRequest(id) { const s = st[id]; if (!s || !s.request) return false; s.request = null; return true; },
    newDay(day) { for (const v of VILLAGERS) { const s = st[v.id]; if (s.request && day > s.request.expires) { s.request = null; emit('npc:request:expired', { npc: v.id }); } } },
    // counts for achievements
    countAtTier(t) { return VILLAGERS.filter((v) => tierOf(st[v.id].points) >= t).length; },
    serialize() { return { relations: JSON.parse(JSON.stringify(st)) }; },
    restore(saved, report = []) {
      for (const v of VILLAGERS) st[v.id] = freshState();
      const rel = saved && saved.relations; if (!rel || typeof rel !== 'object') return;
      for (const [id, s] of Object.entries(rel)) {
        if (!st[id]) { report.push(`villagers: unknown villager ${id} dropped`); continue; }
        if (!s || typeof s !== 'object') continue;
        const t = st[id];
        if (Number.isFinite(s.points)) t.points = Math.max(0, Math.min(MAX_POINTS, s.points));
        for (const k of ['talkedDay', 'giftDay', 'talks', 'gifts', 'lastRequestDay', 'requestsDone', 'reqIndex']) if (Number.isFinite(s[k])) t[k] = s[k];
        t.met = !!s.met;
        t.pending = Array.isArray(s.pending) ? s.pending.filter((x) => Number.isInteger(x) && x >= 1 && x <= 4) : [];
        if (s.request && typeof s.request === 'object' && ['fetch', 'cook', 'catch', 'deliver'].includes(s.request.type) && (s.request.type === 'deliver' ? VILLAGER[s.request.to] : (typeof s.request.item === 'string' && (s.request.item[0] === '#' || ITEMS[s.request.item])))) t.request = s.request;
        else if (s.request) report.push(`villagers: ${id}'s request was broken; dropped`);
      }
    },
  };
  return N;
}
const TAG_NAMES = { flower: 'flowers (any kind)', fish: 'fish (any kind)', fish_river: 'river fish', fish_lake: 'lake fish', fish_sea: 'sea fish', fish_pond: 'pond fish', fish_rare: 'rare fish', veg: 'vegetables', fruit: 'fruit', shell: 'shells' };
const tagName = (t) => TAG_NAMES[t] || t;
