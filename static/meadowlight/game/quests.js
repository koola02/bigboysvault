// MEADOWLIGHT — daily tasks, the starter story and achievements (Tutorial Part 11.10). Everything here is driven by
// events: the systems announce what happened ('garden:harvested', 'fish:caught', 'area:entered' ...) and this module
// counts. Rewards are given the moment a task is done (no claim buttons to forget).
//
// Daily tasks: 3-5 small invitations each game day, one per kind of activity (gardening, fishing, cooking, shopping,
//   decorating, exploring, socialising, visiting places), chosen to fit the player's level and today's weather. Doing
//   all of them gives a bonus. They are invitations, not chores: nothing is lost if they are skipped.
// Starter story: seven steps that teach the game by living it (move in, meet the mayor, plant, cook, decorate,
//   explore all eight areas, the welcome party).
// Achievements: 59 milestones across every activity.
//
// Events the world/UI code should emit (the gameplay systems emit the rest):
//   'home:entered' {}, 'home:placed' {item}, 'home:customised' {part}, 'outfit:changed' {}, and
//   profile.visitArea(areaId) / profile.visitPlace(pointId) when the player arrives somewhere.

import { AREAS, PLOTS } from '../world/layout.js';
import { CROPS, FISH, ITEMS } from './items.js';
import { XP } from './progression.js';
import { rng as makeRng, hashStr } from '../core/noise.js';
import { VILLAGERS } from './npc.js';

const SHOP_PLOTS = PLOTS.filter((p) => p.name && !['townhall', 'home', 'greenhouse'].includes(p.id));
const pick = (r, list) => list[Math.floor(r() * list.length) % list.length];
const first = (name) => name.split(' ')[0];

// ---------------------------------------------------------------- daily task templates
// params(r, ctx) -> params or null (not possible today); text(p); ev: the event; test(d, p) -> progress amount
const PLACES = [
  ['fountain', 'Sit by the plaza fountain for a moment'], ['mountain_lookout', 'Enjoy the view from the mountain lookout'],
  ['pier_end', 'Watch the sea from the end of the pier'], ['falls_pool', 'Feel the spray at the Falls Pool'],
  ['lily_pond', 'Visit the Lily Pond in the Flower Meadow'], ['lake_boardwalk', 'Stroll along the lake boardwalk'],
  ['blossom_walk', 'Walk under the blossoms on Blossom Walk'], ['forest_clearing', 'Find the quiet clearing in Whisperwood'],
];
export const DAILY = [
  // gardening
  { id: 'g_water', cat: 'gardening', lvl: 1, params: (r) => ({ n: 3 + Math.floor(r() * 3) }), text: (p) => `Water ${p.n} garden plots`, ev: 'garden:watered', test: (d) => d.n, coins: 80 },
  { id: 'g_harvest', cat: 'gardening', lvl: 1, params: (r) => ({ n: 3 + Math.floor(r() * 4) }), text: (p) => `Harvest ${p.n} vegetables`, ev: 'garden:harvested', test: (d) => (d.type === 'veg' ? d.n : 0), coins: 100 },
  { id: 'g_flowers', cat: 'gardening', lvl: 1, params: (r) => ({ n: 2 + Math.floor(r() * 2) }), text: (p) => `Plant ${p.n} flowers`, ev: 'garden:planted', test: (d) => (d.type === 'flower' ? 1 : 0), coins: 90 },
  { id: 'g_quality', cat: 'gardening', lvl: 3, params: () => ({ n: 1 }), text: () => 'Harvest a Fine (2-star) or better crop', ev: 'garden:harvested', test: (d) => (d.q >= 2 ? 1 : 0), coins: 140 },
  // fishing
  { id: 'f_catch', cat: 'fishing', lvl: 1, params: (r) => ({ n: 2 + Math.floor(r() * 3) }), text: (p) => `Catch ${p.n} fish`, ev: 'fish:caught', test: () => 1, coins: 100 },
  { id: 'f_spot', cat: 'fishing', lvl: 1, params: (r, c) => { const s = c.fishing.spots.filter((x) => c.fishing.isOpen(x.id)); return s.length ? { n: 1, spot: pick(r, s).id } : null; }, text: (p, c) => `Catch a fish at ${c.fishing.spots.find((s) => s.id === p.spot).name}`, ev: 'fish:caught', test: (d, p) => (d.spot === p.spot ? 1 : 0), coins: 110 },
  { id: 'f_rain', cat: 'fishing', lvl: 1, params: (r, c) => (c.clock.weather === 'rain' ? { n: 2 } : null), text: () => 'Catch 2 fish in the rain (the fish love it)', ev: 'fish:caught', test: (d) => (d.weather === 'rain' ? 1 : 0), coins: 120 },
  { id: 'f_uncommon', cat: 'fishing', lvl: 4, params: () => ({ n: 1 }), text: () => 'Catch an uncommon or rarer fish', ev: 'fish:caught', test: (d) => (d.rarity !== 'common' ? 1 : 0), coins: 150 },
  { id: 'f_evening', cat: 'fishing', lvl: 2, params: () => ({ n: 1 }), text: () => 'Catch a fish in the evening light', ev: 'fish:caught', test: (d) => (d.part === 'evening' ? 1 : 0), coins: 110 },
  // cooking
  { id: 'c_cook', cat: 'cooking', lvl: 1, params: (r) => ({ n: 1 + Math.floor(r() * 2) }), text: (p) => `Cook ${p.n} dish${p.n > 1 ? 'es' : ''}`, ev: 'cook:done', test: () => 1, coins: 100 },
  { id: 'c_share', cat: 'cooking', lvl: 2, params: () => ({ n: 1 }), text: () => 'Share a home-cooked dish with a neighbour', ev: 'npc:gift', test: (d) => (d.kind === 'dish' ? 1 : 0), coins: 130 },
  { id: 'c_new', cat: 'cooking', lvl: 3, params: () => ({ n: 1 }), text: () => 'Cook something you have never cooked before', ev: 'cook:done', test: (d) => (d.firstCook ? 1 : 0), coins: 150 },
  { id: 'c_eat', cat: 'cooking', lvl: 1, params: () => ({ n: 1 }), text: () => 'Sit down and enjoy a home-cooked meal', ev: 'item:eaten', test: () => 1, coins: 70 },
  // shopping
  { id: 's_buy', cat: 'shopping', lvl: 1, params: (r) => ({ n: 1, shop: pick(r, SHOP_PLOTS).id }), text: (p) => `Buy something at ${SHOP_PLOTS.find((s) => s.id === p.shop).name}`, ev: 'shop:bought', test: (d, p) => (d.shop === p.shop ? 1 : 0), coins: 80 },
  { id: 's_sell', cat: 'shopping', lvl: 1, params: (r) => ({ n: 5 + Math.floor(r() * 6) }), text: (p) => `Sell ${p.n} things you grew, caught or found`, ev: 'shop:sold', test: (d) => (['crop', 'flower', 'fish', 'collectible', 'forage', 'dish'].includes(d.kind) ? d.n : 0), coins: 90 },
  { id: 's_seeds', cat: 'shopping', lvl: 1, params: () => ({ n: 1 }), text: () => 'Buy a new packet of seeds', ev: 'shop:bought', test: (d) => (d.kind === 'seed' ? 1 : 0), coins: 70 },
  // decorating
  { id: 'd_place', cat: 'decorating', lvl: 1, params: () => ({ n: 1 }), text: () => 'Place or rearrange a piece of furniture at home', ev: 'home:placed', test: () => 1, coins: 90 },
  { id: 'd_outfit', cat: 'decorating', lvl: 1, params: () => ({ n: 1 }), text: () => 'Try on a new outfit', ev: 'outfit:changed', test: () => 1, coins: 70 },
  { id: 'd_bloom', cat: 'decorating', lvl: 2, params: () => ({ n: 1 }), text: () => 'Keep a flower blooming in your garden as decoration', ev: 'garden:decorative', test: (d) => (d.on ? 1 : 0), coins: 80 },
  // exploring
  { id: 'e_area', cat: 'exploring', lvl: 1, params: (r) => ({ n: 1, area: pick(r, AREAS.filter((a) => a.id !== 'village')).id }), text: (p) => `Spend some time in ${AREAS.find((a) => a.id === p.area).name}`, ev: 'area:entered', test: (d, p) => (d.area === p.area ? 1 : 0), coins: 90 },
  { id: 'e_forage', cat: 'exploring', lvl: 2, params: (r) => ({ n: 3 + Math.floor(r() * 3) }), text: (p) => `Find ${p.n} treasures at foraging spots`, ev: 'item:got', test: (d) => (d.source === 'forage' ? d.n : 0), coins: 110 },
  { id: 'e_shell', cat: 'exploring', lvl: 2, params: () => ({ n: 1 }), text: () => 'Find a shell on Sunny Beach', ev: 'item:got', test: (d) => (d.source === 'forage' && ITEMS[d.id] && ITEMS[d.id].tags.includes('shell') ? 1 : 0), coins: 90 },
  // socialising
  { id: 'so_talk', cat: 'socialising', lvl: 1, params: (r) => ({ n: 3 + Math.floor(r() * 3) }), text: (p) => `Say hello to ${p.n} neighbours`, ev: 'npc:talked', test: (d) => (d.first ? 1 : 0), coins: 90 },
  { id: 'so_gift', cat: 'socialising', lvl: 1, params: (r) => ({ n: 1, npc: pick(r, VILLAGERS).id }), text: (p) => `Give ${first(VILLAGERS.find((v) => v.id === p.npc).name)} a gift they like`, ev: 'npc:gift', test: (d, p) => (d.npc === p.npc && (d.reaction === 'like' || d.reaction === 'love') ? 1 : 0), coins: 120 },
  { id: 'so_help', cat: 'socialising', lvl: 3, params: () => ({ n: 1 }), text: () => 'Help a neighbour with a request', ev: 'npc:request:done', test: () => 1, coins: 120 },
  // visiting places
  { id: 'v_place', cat: 'visiting', lvl: 1, params: (r) => { const [place, text] = pick(r, PLACES); return { n: 1, place, text }; }, text: (p) => p.text, ev: 'place:visited', test: (d, p) => (d.place === p.place ? 1 : 0), coins: 80 },
  { id: 'v_sunset', cat: 'visiting', lvl: 2, params: (r, c) => (c.clock.weather !== 'rain' ? { n: 1 } : null), text: () => 'Watch the sunset from the pier (17:00-20:00)', ev: 'place:visited', test: (d) => ((d.place === 'pier' || d.place === 'pier_end') && d.hour >= 17 && d.hour < 20 ? 1 : 0), coins: 110 },
  { id: 'v_greenhouse', cat: 'visiting', lvl: 9, params: () => ({ n: 1 }), text: () => 'Visit the Meadow Greenhouse', ev: 'place:visited', test: (d) => (d.place === 'greenhouse' ? 1 : 0), coins: 80 },
];
const DAILY_BY_ID = Object.fromEntries(DAILY.map((t) => [t.id, t]));
export const DAILY_CATS = ['gardening', 'fishing', 'cooking', 'shopping', 'decorating', 'exploring', 'socialising', 'visiting'];

// ---------------------------------------------------------------- the starter story
export const STORY = [
  { id: 'move_in', title: 'A New Home', text: 'Welcome to Meadowlight! Step inside your new home on Rose Avenue.', ev: 'home:entered', goal: 1, reward: { coins: 100, items: [['fert_basic', 2]] } },
  { id: 'meet_mayor', title: 'Hello, Mayor', text: 'Mayor Mabel is waiting at the Town Hall, north of the plaza. Go and say hello.', ev: 'npc:talked', test: (d) => (d.npc === 'mabel' ? 1 : 0), goal: 1, reward: { coins: 100, items: [['seed_radish', 4], ['seed_carrot', 4], ['seed_daisy', 3]] }, say: 'mabel' },
  { id: 'first_seeds', title: 'First Seeds', text: 'Plant three seeds in the garden behind your house, then water them.', ev: 'garden:planted', goal: 3, reward: { coins: 150, items: [['fert_basic', 3]] } },
  { id: 'first_meal', title: 'A First Meal', text: 'Mabel gave you her pancake recipe and the ingredients. Cook your first meal in your kitchen.', ev: 'cook:done', goal: 1, onStart: { recipes: ['pancakes'], items: [['flour', 1], ['egg', 1], ['milk', 1]] }, reward: { coins: 200, items: [['honey', 1]] } },
  { id: 'decorate', title: 'Make It Yours', text: 'Bram left a welcome gift at your door. Place it in your home to make it feel like yours.', ev: 'home:placed', goal: 1, onStart: { furniture: 'welcome' }, reward: { coins: 300 } },
  { id: 'explore', title: 'All of Meadowlight', text: 'Visit all eight areas: the village, the shops, the homes, the flower meadow, the forest, the mountain village, the lake and the beach.', ev: 'area:entered', goal: 8, progress: (c) => c.profile.records.areasVisited.filter((a) => AREAS.some((x) => x.id === a)).length, reward: { coins: 500, items: [['basket', 1]] } },
  { id: 'party', title: 'The Welcome Party', text: 'The town is throwing you a welcome party at the plaza fountain. Come along any evening (from 17:00).', ev: 'place:visited', test: (d) => (d.place === 'fountain' && d.hour >= 17 ? 1 : 0), goal: 1, reward: { coins: 500, items: [['bouquet', 1], ['chocolates', 1]], title: 'title_neighbour_new' } },
];

// ---------------------------------------------------------------- achievements
// [id, name, description, value(ctx) or stat key, goal, coins]
const S = (k) => (c) => c.profile.statValue(k);
const lvl = (c) => c.profile.level;
const fishOf = (water) => Object.keys(FISH).filter((id) => FISH[id].water === water);
const caughtAll = (ids) => (c) => ids.filter((id) => c.fishing.log[id]).length;
const SHELLS = Object.values(ITEMS).filter((i) => i.kind === 'collectible' && i.tags.includes('shell')).map((i) => i.id);
const COLLECTIBLES = Object.values(ITEMS).filter((i) => i.kind === 'collectible').map((i) => i.id);
const LEGENDS = Object.keys(FISH).filter((id) => FISH[id].rarity === 'legendary');
const RECIPE_TOTAL = Object.values(ITEMS).filter((i) => i.kind === 'dish').length;
export const ACHIEVEMENTS = [
  // garden
  ['first_sprout', 'First Sprout', 'Plant your first seed.', S('seeds_planted'), 1, 50],
  ['green_beginner', 'Green Beginner', 'Harvest 10 vegetables.', S('crops_harvested'), 10, 100],
  ['market_gardener', 'Market Gardener', 'Harvest 100 vegetables.', S('crops_harvested'), 100, 300],
  ['bumper_crop', 'Bumper Crop', 'Harvest 500 vegetables.', S('crops_harvested'), 500, 800],
  ['flower_friend', 'Flower Friend', 'Cut 20 flowers.', S('flowers_harvested'), 20, 150],
  ['bloom_keeper', 'Bloom Keeper', 'Cut 100 flowers.', S('flowers_harvested'), 100, 400],
  ['perfect_harvest', 'Perfect!', 'Harvest a Perfect (3-star) crop.', S('perfect_harvests'), 1, 150],
  ['golden_touch', 'Golden Touch', 'Harvest 25 Perfect crops.', S('perfect_harvests'), 25, 600],
  ['every_seed', 'Every Seed', 'Grow every vegetable and flower at least once.', (c) => Object.keys(CROPS).filter((k) => c.profile.records.plantsGrown[k]).length, Object.keys(CROPS).length, 1000],
  ['rain_or_shine', 'Rain or Shine', 'Water 200 garden plots.', S('plots_watered'), 200, 300],
  ['garden_beauty', 'Garden of Delights', 'Have 8 flowers of 4 kinds blooming at once.', (c) => { const b = c.garden.beauty(); return b.flowers >= 8 && b.kinds >= 4 ? 1 : 0; }, 1, 400],
  // fishing
  ['first_catch', 'First Catch', 'Catch your first fish.', S('fish_caught'), 1, 50],
  ['angler', 'Angler', 'Catch 25 fish.', S('fish_caught'), 25, 200],
  ['master_angler', 'Master Angler', 'Catch 200 fish.', S('fish_caught'), 200, 800],
  ['lake_book', 'Mirror Lake Complete', 'Catch every lake fish.', caughtAll(fishOf('lake')), fishOf('lake').length, 600],
  ['river_book', 'River Complete', 'Catch every river fish.', caughtAll(fishOf('river')), fishOf('river').length, 600],
  ['sea_book', 'Sea Complete', 'Catch every sea creature.', caughtAll(fishOf('sea')), fishOf('sea').length, 600],
  ['pond_book', 'Pond Complete', 'Catch every pond fish.', caughtAll(fishOf('pond')), fishOf('pond').length, 500],
  ['fish_book', 'The Whole Fish Book', 'Catch all 33 species.', caughtAll(Object.keys(FISH)), Object.keys(FISH).length, 2500],
  ['legend', 'A Legend!', 'Catch a legendary fish.', S('fish_legendary'), 1, 500],
  ['all_legends', 'Keeper of Legends', 'Catch all four legendary fish.', caughtAll(LEGENDS), LEGENDS.length, 2000],
  ['rain_angler', 'Singing in the Rain', 'Catch 10 fish in the rain.', S('fish_in_rain'), 10, 250],
  ['night_angler', 'Moonlight Angler', 'Catch 10 fish at night.', S('fish_at_night'), 10, 250],
  ['got_away', 'The One That Got Away', 'Let 10 fish escape. It happens to everyone.', S('fish_escaped'), 10, 100],
  // cooking
  ['first_dish', 'First Dish', 'Cook your first dish.', S('dishes_cooked'), 1, 50],
  ['home_cook', 'Home Cook', 'Cook 25 dishes.', S('dishes_cooked'), 25, 250],
  ['town_chef', 'Town Chef', 'Cook 150 dishes.', S('dishes_cooked'), 150, 800],
  ['recipes_10', 'Recipe Box', 'Know 10 recipes.', (c) => c.cooking.known().length, 10, 200],
  ['recipes_25', 'Recipe Binder', 'Know 25 recipes.', (c) => c.cooking.known().length, 25, 500],
  ['recipes_all', 'The Complete Cookbook', `Know all ${RECIPE_TOTAL} recipes.`, (c) => c.cooking.known().length, RECIPE_TOTAL, 2000],
  ['feast', 'A Feast for Everyone', 'Cook the Meadowlight Harvest Feast.', (c) => c.cooking.cookedCount('harvest_feast'), 1, 1000],
  // neighbours
  ['hello', 'Hello, Neighbour', 'Talk to a villager.', S('talks'), 1, 30],
  ['friendly', 'Friendly Face', 'Become acquainted with 6 villagers.', (c) => c.npcs.countAtTier(1), 6, 200],
  ['friend_of_all', 'Friend to All', 'Become friends with all 12 villagers.', (c) => c.npcs.countAtTier(2), 12, 1000],
  ['best_friend', 'Best Friends', 'Become best friends with a villager.', (c) => c.npcs.countAtTier(4), 1, 500],
  ['heart_of_town', 'Heart of the Town', 'Become best friends with every villager.', (c) => c.npcs.countAtTier(4), 12, 5000],
  ['gift_giver', 'Generous Heart', 'Give 50 gifts.', S('gifts_given'), 50, 300],
  ['loved_gifts', 'Perfect Present', 'Give 10 gifts that are loved.', S('gifts_loved'), 10, 300],
  ['helper', 'Helping Hand', 'Complete 10 requests.', S('requests_done'), 10, 300],
  ['good_neighbour', 'The Good Neighbour', 'Complete 50 requests.', S('requests_done'), 50, 1000],
  // exploring
  ['wanderer', 'Wanderer', 'Visit all eight areas.', (c) => c.profile.records.areasVisited.length, 8, 300],
  ['sightseer', 'Sightseer', 'Visit 15 special places.', (c) => c.profile.records.placesVisited.length, 15, 300],
  ['treasure_hunter', 'Treasure Hunter', 'Find 50 foraging treasures.', S('forage_finds'), 50, 300],
  ['shell_seeker', 'Shell Seeker', 'Find every kind of shell.', (c) => SHELLS.filter((id) => c.profile.records.collection[id]).length, SHELLS.length, 300],
  ['curator', 'Curator', 'Find every collectible.', (c) => COLLECTIBLES.filter((id) => c.profile.records.collection[id]).length, COLLECTIBLES.length, 1500],
  // home and style
  ['first_furniture', 'Home Sweet Home', 'Place your first piece of furniture.', S('furniture_placed'), 1, 50],
  ['interior_designer', 'Interior Designer', 'Place 50 pieces of furniture.', S('furniture_placed'), 50, 400],
  ['fashionista', 'Fashion Sense', 'Change your outfit 20 times.', S('outfits_changed'), 20, 200],
  // coins, levels, days
  ['first_thousand', 'Pocket Money', 'Earn 1,000 coins.', S('coins_earned'), 1000, 100],
  ['nest_egg', 'Nest Egg', 'Have 10,000 coins at once.', (c) => c.profile.coins, 10000, 500],
  ['prosperous', 'Prosperous', 'Earn 100,000 coins in total.', S('coins_earned'), 100000, 1500],
  ['level_10', 'Settled In', 'Reach level 10.', lvl, 10, 300],
  ['level_20', 'Part of the Town', 'Reach level 20.', lvl, 20, 600],
  ['level_30', 'Pillar of the Community', 'Reach level 30.', lvl, 30, 1000],
  ['level_40', 'Light of the Meadow', 'Reach level 40.', lvl, 40, 3000],
  ['daily_10', 'Busy Bee', 'Finish 10 daily tasks.', S('daily_done'), 10, 150],
  ['daily_100', 'Every Day a Little', 'Finish 100 daily tasks.', S('daily_done'), 100, 800],
  ['full_days', 'Full Days', 'Finish all daily tasks on 7 days.', S('daily_all'), 7, 400],
  ['month', 'A Month in Meadowlight', 'Live in Meadowlight for 30 days.', S('days_played'), 30, 600],
].map(([id, name, desc, value, goal, coins]) => ({ id, name, desc, value, goal, coins, xp: Math.round(40 + Math.sqrt(coins) * 4) }));

// ---------------------------------------------------------------- the system
export function createQuests(ctx) {
  const { events, clock, profile, progression } = ctx;
  const emit = (t, d) => events && events.emit(t, d);
  const state = { daily: { day: 0, tasks: [], bonus: false }, story: { step: 0, progress: 0, done: false, started: -1 } };

  function generate(day) {
    const r = makeRng(hashStr(`daily:${clock.seed}:${day}`));
    const want = 3 + (r() < 0.5 ? 1 : 0) + (r() < 0.2 ? 1 : 0);
    const cats = [...DAILY_CATS]; for (let i = cats.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [cats[i], cats[j]] = [cats[j], cats[i]]; }
    const tasks = [];
    for (const cat of cats) {
      if (tasks.length >= want) break;
      const opts = DAILY.filter((t) => t.cat === cat && t.lvl <= profile.level);
      for (let tries = 0; tries < 4 && opts.length; tries++) {
        const t = pick(r, opts); const p = t.params(r, ctx);
        if (p) { tasks.push({ tpl: t.id, p, progress: 0, done: false }); break; }
      }
    }
    state.daily = { day, tasks, bonus: false };
    emit('quest:daily:new', { day, tasks: Q.daily() });
  }
  const goalOf = (task) => task.p.n || 1;

  function startStep() {
    const s = STORY[state.story.step]; if (!s || state.story.started === state.story.step) return;
    state.story.started = state.story.step;
    const o = s.onStart || {};
    for (const rec of o.recipes || []) ctx.cooking && ctx.cooking.learn(rec, 'story');
    for (const [id, n] of o.items || []) profile.add(id, n, 1, 'story');
    if (o.furniture && ctx.catalogs && ctx.catalogs.furniture && ctx.catalogs.furniture.length) {
      // a small, homely piece: a plant or decoration if the catalog has one (never a shop fixture)
      const list = ctx.catalogs.furniture.filter((f) => f.category !== 'shop' && (f.unlockLevel || 1) <= 1);
      const pref = ['plant', 'decor', 'lamp', 'chair'];
      const rank = (f) => { const i = pref.indexOf(f.category); return i < 0 ? 9 : i; };
      const f = list.sort((a, b) => rank(a) - rank(b) || (a.price || 0) - (b.price || 0))[0];
      if (f) profile.add('furniture:' + f.id, 1, 1, 'story');
    }
    state.story.progress = s.progress ? Math.min(s.goal, s.progress(ctx)) : 0;
    emit('quest:story:start', { step: s.id, index: state.story.step, title: s.title, text: s.text });
    if (state.story.progress >= s.goal) finishStep();
  }
  function finishStep() {
    const s = STORY[state.story.step];
    giveReward(s.reward, 'story');
    progression && progression.gain(XP.storyStep, 'story');
    emit('quest:story:step', { step: s.id, index: state.story.step, title: s.title });
    state.story.step++; state.story.progress = 0;
    if (state.story.step >= STORY.length) { state.story.done = true; emit('quest:story:done', {}); }
    else startStep();
  }
  function giveReward(rw, source) {
    if (!rw) return;
    if (rw.coins) profile.addCoins(rw.coins, source);
    for (const [id, n] of rw.items || []) { if (ITEMS[id] && ITEMS[id].stack === 1 && profile.owns(id)) profile.addCoins(Math.round(ITEMS[id].price * 0.5) || 100, source); else profile.add(id, n, 1, source); }
    if (rw.title && !profile.records.titles.includes(rw.title)) profile.records.titles.push(rw.title);
  }
  function checkAchievements() {
    for (const a of ACHIEVEMENTS) {
      if (profile.achievements[a.id]) continue;
      const v = typeof a.value === 'function' ? a.value(ctx) : 0;
      if (v >= a.goal) {
        profile.achievements[a.id] = clock.day;
        profile.addCoins(a.coins, 'achievement');
        progression && progression.gain(a.xp, 'achievement');
        emit('achievement:unlocked', { id: a.id, name: a.name, desc: a.desc, coins: a.coins, xp: a.xp });
      }
    }
  }

  // every event: stats that only quests count, daily tasks, the story step, then achievements
  function onEvent(d, type) {
    if (type.startsWith('quest:') || type === 'achievement:unlocked' || type === 'xp:gained' || type === 'clock:tick' || type === 'clock:hour' || type === 'inventory:changed') return;
    if (type === 'home:placed') profile.stat('furniture_placed', 1);
    if (type === 'outfit:changed') profile.stat('outfits_changed', 1);
    if (type === 'item:got' && d.source === 'forage') profile.stat('forage_finds', d.n || 1);
    if (type === 'clock:day') { profile.stat('days_played', 1); generate(d.day); }
    if (type === 'place:visited' && d.hour == null) d = { ...d, hour: clock.hour };
    // daily
    if (state.daily.day === clock.day) {
      for (const task of state.daily.tasks) {
        if (task.done) continue; const t = DAILY_BY_ID[task.tpl];
        if (!t || t.ev !== type) continue;
        const amt = t.test(d, task.p) || 0; if (amt <= 0) continue;
        task.progress = Math.min(goalOf(task), task.progress + amt);
        if (task.progress >= goalOf(task)) {
          task.done = true;
          profile.addCoins(t.coins, 'daily'); profile.stat('daily_done', 1);
          progression && progression.gain(XP.dailyTask, 'daily');
          emit('quest:daily:done', { tpl: t.id, text: t.text(task.p, ctx), coins: t.coins });
        } else emit('quest:daily:progress', { tpl: t.id, progress: task.progress, goal: goalOf(task) });
      }
      if (!state.daily.bonus && state.daily.tasks.length && state.daily.tasks.every((x) => x.done)) {
        state.daily.bonus = true; profile.stat('daily_all', 1);
        const r = makeRng(hashStr(`bonus:${clock.seed}:${clock.day}`));
        const seeds = Object.values(ITEMS).filter((i) => i.kind === 'seed' && i.unlock <= profile.level);
        const gift = pick(r, seeds).id;
        giveReward({ coins: 250, items: [[gift, 3]] }, 'daily-bonus');
        progression && progression.gain(XP.dailyAll, 'daily-bonus');
        emit('quest:daily:all', { coins: 250, item: gift, n: 3 });
      }
    }
    // story
    if (!state.story.done) {
      const s = STORY[state.story.step];
      if (s && s.ev === type) {
        if (s.progress) state.story.progress = Math.min(s.goal, s.progress(ctx));
        else state.story.progress = Math.min(s.goal, state.story.progress + (s.test ? s.test(d) : 1));
        if (state.story.progress >= s.goal) finishStep();
        else emit('quest:story:progress', { step: s.id, progress: state.story.progress, goal: s.goal });
      }
    }
    checkAchievements();
  }
  if (events) events.on('*', onEvent);

  const Q = {
    daily() { return state.daily.tasks.map((t) => { const T = DAILY_BY_ID[t.tpl]; return { id: t.tpl, cat: T.cat, text: T.text(t.p, ctx), progress: t.progress, goal: goalOf(t), done: t.done, coins: T.coins, params: t.p }; }); },
    dailyBonusDone: () => state.daily.bonus,
    story() {
      if (state.story.done) return { done: true, step: STORY.length, total: STORY.length };
      const s = STORY[state.story.step];
      return { done: false, step: state.story.step, total: STORY.length, id: s.id, title: s.title, text: s.text, progress: state.story.progress, goal: s.goal, say: s.say || null };
    },
    achievements() { return ACHIEVEMENTS.map((a) => { const v = Math.min(a.goal, typeof a.value === 'function' ? a.value(ctx) : 0); return { id: a.id, name: a.name, desc: a.desc, goal: a.goal, value: v, unlocked: profile.achievements[a.id] || null, coins: a.coins, xp: a.xp }; }); },
    // start: call once after load (generates today's tasks if needed and starts the story)
    start() { if (state.daily.day !== clock.day || !state.daily.tasks.length) generate(clock.day); if (!state.story.done) startStep(); checkAchievements(); },
    check: checkAchievements,
    serialize() { return JSON.parse(JSON.stringify(state)); },
    restore(saved, report = []) {
      state.daily = { day: 0, tasks: [], bonus: false }; state.story = { step: 0, progress: 0, done: false, started: -1 };
      if (!saved || typeof saved !== 'object') return;
      const d = saved.daily;
      if (d && Number.isFinite(d.day) && Array.isArray(d.tasks)) {
        state.daily = { day: d.day, bonus: !!d.bonus, tasks: d.tasks.filter((t) => { const ok = t && DAILY_BY_ID[t.tpl] && t.p && typeof t.p === 'object'; if (!ok) report.push('quests: a broken daily task was dropped'); return ok; }).map((t) => ({ tpl: t.tpl, p: t.p, progress: +t.progress || 0, done: !!t.done })) };
      }
      const s = saved.story;
      if (s && Number.isFinite(s.step)) state.story = { step: Math.max(0, Math.min(STORY.length, Math.floor(s.step))), progress: +s.progress || 0, done: !!s.done || s.step >= STORY.length, started: Number.isFinite(s.started) ? s.started : -1 };
    },
  };
  return Q;
}
