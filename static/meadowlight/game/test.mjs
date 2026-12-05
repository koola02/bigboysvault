// MEADOWLIGHT — gameplay tests (Tutorial Part 11, step "Test"). Run: node static/meadowlight/game/test.mjs
// Exercises every system with no browser: items and data integrity, garden, fishing, cooking, shops, progression,
// villagers, quests and achievements, the clock, saving/loading (with corrupt saves), and a simulated two weeks of
// play to check the balance. Exits with code 1 if anything fails.

import { createGame } from './index.js';
import { ITEMS, CROPS, FISH, GLYPHS, FORAGE, counts } from './items.js';
import { RECIPES } from './cooking.js';
import { VILLAGERS, POINTS, whereIs, tierOf, TIERS } from './npc.js';
import { DAILY, STORY, ACHIEVEMENTS } from './quests.js';
import { SHOPS } from './shop.js';
import { LEVEL_TABLE, xpAtLevel, levelFromXp, MAX_LEVEL, unlocksAt } from './progression.js';
import { startCast, hookCast, reelCast, fishTable, SPOTS } from './fishing.js';
import { weatherOn } from './clock.js';
import { repair, CURRENT_VERSION, SAVE_KEY, loadBest } from './save.js';
import { PLOTS } from '../world/layout.js';

let pass = 0, failN = 0; const fails = [];
const ok = (cond, msg) => { if (cond) pass++; else { failN++; fails.push(msg); console.log('  FAIL ' + msg); } };
const section = (t) => console.log('\n# ' + t);
const canon = (x) => (Array.isArray(x) ? x.map(canon) : x && typeof x === 'object' ? Object.fromEntries(Object.keys(x).sort().map((k) => [k, canon(x[k])])) : x);
const eq = (a, b) => JSON.stringify(canon(a)) === JSON.stringify(canon(b));   // JSON objects are unordered
const diffPaths = (a, b, path = '', out = []) => { if (eq(a, b)) return out; if (a && b && typeof a === 'object' && typeof b === 'object') { for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) diffPaths(a[k], b[k], path + '.' + k, out); } else out.push(`${path}: ${JSON.stringify(a)} vs ${JSON.stringify(b)}`.slice(0, 240)); return out; };

// catalogs: the real ones if the other builders have written them, else small stand-ins
async function loadCatalogs() {
  let furniture = null, wardrobe = null;
  try { furniture = (await import('../build/furniture.js')).FURNITURE; } catch { /* not built yet */ }
  try { wardrobe = (await import('../char/wardrobe.js')).WARDROBE; } catch { /* not built yet */ }
  const real = { furniture: !!furniture, wardrobe: !!wardrobe };
  furniture = Array.isArray(furniture) && furniture.length ? furniture : [
    { id: 'oak_chair', name: 'Oak Chair', category: 'chair', price: 120, unlockLevel: 1 }, { id: 'round_table', name: 'Round Table', category: 'table', price: 220, unlockLevel: 1 },
    { id: 'cosy_bed', name: 'Cosy Bed', category: 'bed', price: 600, unlockLevel: 2 }, { id: 'floor_lamp', name: 'Floor Lamp', category: 'lamp', price: 150, unlockLevel: 3 },
    { id: 'bookshelf', name: 'Bookshelf', category: 'shelf', price: 300, unlockLevel: 4 }, { id: 'kitchen_stove', name: 'Kitchen Stove', category: 'kitchen', price: 800, unlockLevel: 5 },
    { id: 'potted_fern', name: 'Potted Fern', category: 'plant', price: 90, unlockLevel: 1 }, { id: 'wall_art', name: 'Lake Painting', category: 'decor', price: 250, unlockLevel: 6 },
  ];
  wardrobe = Array.isArray(wardrobe) && wardrobe.length ? wardrobe : [
    { id: 'tee_cream', name: 'Cream Tee', slot: 'top', category: 'casual', price: 80, unlockLevel: 1 }, { id: 'denim_shorts', name: 'Denim Shorts', slot: 'bottom', category: 'casual', price: 90, unlockLevel: 1 },
    { id: 'sun_hat', name: 'Sun Hat', slot: 'hat', category: 'summer', price: 120, unlockLevel: 2 }, { id: 'pearl_clip', name: 'Pearl Clip', slot: 'accessory', category: 'elegant', price: 150, unlockLevel: 3 },
    { id: 'run_shoes', name: 'Running Shoes', slot: 'shoes', category: 'sport', price: 200, unlockLevel: 4 }, { id: 'tea_dress', name: 'Tea Dress', slot: 'top', category: 'dress', price: 300, unlockLevel: 5 },
  ];
  return { furniture, wardrobe, real };
}
const CAT = await loadCatalogs();
console.log(`catalogs: furniture ${CAT.furniture.length} (${CAT.real.furniture ? 'real' : 'stand-in'}), wardrobe ${CAT.wardrobe.length} (${CAT.real.wardrobe ? 'real' : 'stand-in'})`);
const newGame = (seed = 7) => createGame({ furniture: CAT.furniture, wardrobe: CAT.wardrobe, rngSeed: seed, name: 'Tester' });
// helpers
const setTime = (g, hour) => { const target = hour * 60; const d = target > g.clock.minute ? target - g.clock.minute : 1440 - g.clock.minute + target; g.clock.advance(d); };
const toNextDay = (g, hour = 8) => { g.clock.advance(1440 - g.clock.minute + hour * 60); };
const careful = (r) => r.tension < 0.6 && !(r.pulling && r.tension > 0.3);
function fishOnce(g, spot) {
  const c = g.fishing.cast(spot); if (!c) return null;
  g.fishing.hook(c, c.biteAt + 0.2);
  let r = { tension: 0, pulling: false }; let t = 0;
  while (true) { r = g.fishing.reel(c, { dt: 1 / 30, holding: careful(r) }); t += 1 / 30; if (r.state !== 'reeling' || t > 200) break; }
  return r.state === 'caught' ? g.fishing.land(c) : { ok: false, state: r.state };
}

// ======================================================================= data integrity
section('Items and data');
newGame();                                              // registers the catalogs as items
const C = counts();
console.log('  item counts', JSON.stringify(C));
ok(Object.keys(FISH).length >= 30, 'at least 30 fish species');
ok(Object.keys(RECIPES).length >= 30, 'at least 30 recipes');
ok(Object.keys(CROPS).filter((k) => CROPS[k].type === 'veg').length === 12, '12 vegetables');
ok(Object.keys(CROPS).filter((k) => CROPS[k].type === 'flower').length === 9, '9 flowers');
ok(C.furniture === CAT.furniture.length && C.clothing === CAT.wardrobe.length, 'catalog entries registered as items');
for (const it of Object.values(ITEMS)) {
  ok(GLYPHS.includes(it.glyph), `glyph of ${it.id}`);
  ok(typeof it.color === 'string' && /^#[0-9a-f]{6}$/i.test(it.color), `colour of ${it.id} is a hex`);
  ok(Number.isFinite(it.price) && Number.isFinite(it.sell) && it.stack >= 1, `prices/stack of ${it.id}`);
  ok(typeof it.name === 'string' && it.name.length > 1, `name of ${it.id}`);
}
for (const w of ['lake', 'river', 'sea', 'pond']) ok(Object.values(FISH).filter((f) => f.water === w).length >= 6, `six or more ${w} species`);
for (const r of Object.values(RECIPES)) for (const ing of r.ingredients) ok(ing.id ? !!ITEMS[ing.id] : Object.values(ITEMS).some((i) => i.tags.includes(ing.tag)), `recipe ${r.id} ingredient ${ing.id || '#' + ing.tag} exists`);
for (const [area, list] of Object.entries(FORAGE)) for (const [id] of list) ok(!!ITEMS[id], `forage ${area}/${id} exists`);
for (const s of Object.values(SHOPS)) { for (const id of s.sells || []) ok(!!ITEMS[id], `shop ${s.id} sells known ${id}`); ok(PLOTS.some((p) => p.id === s.id), `shop ${s.id} is a plot`); }
ok(VILLAGERS.length === 12, '12 villagers');
ok(new Set(VILLAGERS.map((v) => v.personality)).size === 12, '12 distinct personalities');
for (const v of VILLAGERS) {
  ok(PLOTS.some((p) => p.id === v.home), `${v.id} home plot exists`);
  ok(!v.job || PLOTS.some((p) => p.id === v.job), `${v.id} job plot exists`);
  for (const sched of [v.work, v.rest]) {
    if (!sched.length) continue;
    ok(sched[0][0] === 0 && sched[sched.length - 1][1] === 24 && sched.every((b, i) => i === 0 || b[0] === sched[i - 1][1]), `${v.id} schedule covers the day without gaps`);
    for (const b of sched) for (const at of [b[2], b[4]].filter(Boolean)) ok(at === 'home' || POINTS[at] || PLOTS.some((p) => p.id === at), `${v.id} place ${at} exists`);
  }
  for (let h = 0; h < 24; h += 0.5) for (const w of ['sunny', 'rain']) { const p = whereIs(v, h, h % 7 | 0, w); ok(Number.isFinite(p.x) && Number.isFinite(p.z) && p.act, `${v.id} whereIs ${h} ${w}`); }
  ok(v.lines.tiers.length === 5 && v.lines.tiers.every((t) => t.length >= 2), `${v.id} has lines for 5 tiers`);
  for (const k of ['morning', 'day', 'evening', 'night']) ok(!!v.lines.greet[k], `${v.id} greets in the ${k}`);
  for (const k of ['sunny', 'cloudy', 'rain']) ok(!!v.lines.weather[k], `${v.id} talks about ${k} weather`);
  for (const k of ['love', 'like', 'neutral', 'dislike']) ok(!!v.lines.gift[k], `${v.id} reacts to a ${k}d gift`);
  for (const t of [1, 2, 3, 4]) { ok(!!v.lines.events[t], `${v.id} event line ${t}`); for (const r of v.rewards[t] || []) ok(r.type !== 'recipe' || !!RECIPES[r.id], `${v.id} reward recipe ${r.id}`), ok(r.type !== 'item' || !!ITEMS[r.id], `${v.id} reward item ${r.id}`); }
  for (const g of [...v.loves, ...v.likes, ...v.dislikes]) ok(g[0] === '#' || !!ITEMS[g], `${v.id} gift pref ${g} exists`);
  for (const r of v.requests) ok(r.type === 'deliver' ? VILLAGERS.some((x) => x.id === r.to) : (r.item[0] === '#' || !!ITEMS[r.item]), `${v.id} request item ${r.item || r.to}`);
}
ok(ACHIEVEMENTS.length >= 40, `40+ achievements (${ACHIEVEMENTS.length})`);
ok(DAILY.length >= 20 && new Set(DAILY.map((d) => d.cat)).size === 8, 'daily templates cover 8 categories');

// ======================================================================= clock
section('Clock and weather');
{
  const g = newGame(11);
  ok(g.clock.day === 1 && Math.abs(g.clock.hour - 8) < 1e-9, 'starts on day 1 at 8:00');
  let mins = 0; for (let i = 0; i < 60 * 24; i++) mins += g.tick(1);               // 24 real minutes
  ok(Math.abs(mins - 1440) < 1e-6 && g.clock.day === 2, 'one game day = 24 real minutes by default');
  const w = {}; let rainRuns = 0;
  for (let d = 1; d <= 2000; d++) { const x = weatherOn(11, d); w[x] = (w[x] || 0) + 1; if (x === 'rain' && weatherOn(11, d - 1) === 'rain') rainRuns++; }
  console.log('  weather over 2000 days', JSON.stringify(w));
  ok(rainRuns === 0, 'never two rainy days in a row');
  ok(w.rain > 150 && w.sunny > 900, 'weather mix sensible');
  ok(weatherOn(11, 50) === weatherOn(11, 50), 'weather is deterministic');
  ok(g.clock.sleepUntil(6) > 0 && Math.abs(g.clock.hour - 6) < 1e-6, 'sleeping ends at 6:00');
}

// ======================================================================= progression
section('Progression');
{
  ok(LEVEL_TABLE.every((r, i) => i === 0 || r.total > LEVEL_TABLE[i - 1].total), 'level curve rises');
  ok(levelFromXp(xpAtLevel(10)) === 10 && levelFromXp(xpAtLevel(10) - 1) === 9, 'levelFromXp matches thresholds');
  console.log(`  XP to level 2: ${xpAtLevel(2)}, to 10: ${xpAtLevel(10)}, to 20: ${xpAtLevel(20)}, to 40: ${xpAtLevel(40)}`);
  let empty = 0; for (let L = 2; L <= MAX_LEVEL; L++) if (!unlocksAt(L).length) empty++;
  ok(empty === 0, 'every level opens something');
  const g = newGame(); const ups = []; g.events.on('level:up', (d) => ups.push(d));
  const cap0 = g.profile.capacity;
  g.progression.gain(xpAtLevel(5), 'test');
  ok(g.profile.level >= 5 && ups.length >= 4 && ups.every((u) => Array.isArray(u.unlocks)), 'XP raises levels with unlock lists');
  ok(g.profile.capacity === cap0 + 4, 'inventory grows at level 5');
}

// ======================================================================= garden
section('Garden');
{
  const g = newGame(3);
  const plots = g.garden.list('home');
  ok(plots.length === 8 && plots.filter((p) => p.open).length === 4, 'home bed: 8 plots, 4 open at level 1');
  ok(!g.garden.plant('home:5', 'seed_carrot').ok, 'locked plot refuses planting');
  g.profile.add('seed_carrot', 3); g.profile.add('seed_tomato', 1); g.profile.add('seed_tulip', 1);
  ok(g.garden.plant('home:0', 'seed_carrot').ok, 'plant carrot');
  ok(!g.garden.plant('home:0', 'seed_carrot').ok, 'occupied plot refuses');
  ok(g.garden.plant('home:1', 'seed_tomato').ok && g.garden.plant('home:2', 'seed_tulip').ok, 'plant tomato and tulip');
  ok(g.garden.plant('home:3', 'seed_carrot').ok, 'plant carrot for the dry test');
  ok(!g.garden.harvest('home:0').ok, 'cannot harvest a seed');
  ok(g.garden.fertilise('home:0', 'fert_basic').ok === false, 'no compost carried -> refused');
  g.profile.add('fert_basic', 1); ok(g.garden.fertilise('home:0', 'fert_basic').ok, 'compost applied');
  // care for plots 0-2 each day, leave plot 3 dry
  const care = () => { for (const id of ['home:0', 'home:1', 'home:2']) g.garden.water(id); };
  const stages = [];
  for (let d = 0; d < 4; d++) { care(); stages.push(g.garden.plot('home:0').stage); toNextDay(g, 8); }
  care();
  console.log('  carrot stages by morning:', stages.join(','), '-> now', g.garden.plot('home:0').stageName);
  const dry = g.garden.plot('home:3');
  ok(dry.wilted || g.clock.weather === 'rain', 'an unwatered plant wilts after 2 dry days (unless it rained)');
  ok(g.garden.plot('home:0').ripe, 'carrot (2 days) is ripe after care');
  const h = g.garden.harvest('home:0');
  ok(h.ok && h.n >= 1 && h.q >= 1 && g.profile.count('carrot') === h.n, `harvest carrot x${h.n} (${h.q} stars)`);
  ok(g.garden.plot('home:0').crop === null, 'carrot plot is empty again');
  const t = g.garden.plot('home:1');
  ok(t.ripe, 'tomato (3 days) ripe');
  const th = g.garden.harvest('home:1');
  ok(th.ok && th.regrows && g.garden.plot('home:1').crop === 'tomato' && g.garden.plot('home:1').stage === 2, 'tomato regrows after picking');
  ok(g.garden.setDecorative('home:2', true).ok && g.garden.plot('home:2').decorative, 'tulip kept as decoration');
  ok(g.garden.beauty().flowers >= 1, 'garden beauty counts flowers');
  // a revived plant
  const w = g.garden.water('home:3'); ok(w.ok && !g.garden.plot('home:3').wilted, 'watering revives a wilted plant');
  // rain waters automatically
  const g2 = newGame(3); let day = 3; while (weatherOn(3, day) !== 'rain') day++;
  g2.clock.restore({ day: day - 1, minute: 20 * 60 }); g2.profile.add('seed_radish', 1); g2.garden.plant('home:0', 'seed_radish');
  g2.clock.advance(8 * 60);
  ok(g2.garden.plot('home:0').watered, 'rain waters the garden');
  // golden can waters the whole bed
  const g3 = newGame(); g3.profile.add('seed_radish', 4); for (let i = 0; i < 4; i++) g3.garden.plant('home:' + i, 'seed_radish');
  g3.profile.add('can_3', 1); const r3 = g3.garden.water('home:0'); ok(r3.ok && r3.plots.length === 4, 'golden can waters every planted plot of the bed');
}

// ======================================================================= fishing
section('Fishing');
{
  const g = newGame(5);
  ok(g.fishing.cast('pier') === null, 'pier is locked at level 1');
  const c = g.fishing.cast('dock'); ok(!!c && c.biteAt > 0 && c.window > 0 && FISH[c.fish], `cast at the dock: ${c && c.fish}, bite in ${c && c.biteAt.toFixed(1)}s`);
  const early = g.fishing.hook(c, c.biteAt - 0.5); ok(!early.ok && early.reason === 'early', 'striking early misses');
  let caught = 0, escaped = 0;
  for (let i = 0; i < 20; i++) { const r = fishOnce(g, i % 2 ? 'dock' : 'river'); if (r && r.ok) caught++; else escaped++; }
  ok(caught >= 18, `careful reeling lands most fish (${caught}/20)`);
  const log = g.fishing.log; ok(Object.keys(log).length >= 2 && Object.values(log).every((e) => e.biggest > 0), 'fish log records species and sizes');
  ok(g.profile.countTag('fish') === caught, 'caught fish are in the inventory');
  // tables respect time and weather
  const night = fishTable('dock', 'rod_1', { hour: 23, weather: 'sunny' }).map((x) => x.id);
  const morning = fishTable('dock', 'rod_1', { hour: 7, weather: 'sunny' }).map((x) => x.id);
  ok(night.includes('moon_catfish') && !morning.includes('moon_catfish'), 'the catfish bites only at night');
  ok(!fishTable('river', 'rod_3', { hour: 12, weather: 'rain' }).some((x) => x.id === 'rainbowfin') && fishTable('falls', 'rod_3', { hour: 12, weather: 'rain' }).some((x) => x.id === 'rainbowfin'), 'the rainbowfin is a Falls Pool fish');
  // rods change rarity
  const share = (rod) => { const t = fishTable('pier', rod, { hour: 12, weather: 'sunny' }); const tot = t.reduce((s, x) => s + x.weight, 0); return t.filter((x) => x.rarity === 'rare' || x.rarity === 'legendary').reduce((s, x) => s + x.weight, 0) / tot; };
  ok(share('rod_3') > share('rod_1') * 1.8, `Starlight Rod draws rarer fish (${(share('rod_1') * 100).toFixed(1)}% -> ${(share('rod_3') * 100).toFixed(1)}%)`);
  // naive reeling snaps the line on hard fish
  const hard = startCast('falls', 'rod_1', () => 0.999, { hour: 12, weather: 'rain' });
  hookCast(hard, hard.biteAt + 0.1); let rs; for (let i = 0; i < 2000; i++) { rs = reelCast(hard, { dt: 1 / 30, holding: true }); if (rs.state !== 'reeling') break; }
  ok(rs.state === 'escaped' && rs.reason === 'snap', `holding the reel on a ${hard.rarity} fish snaps the line`);
}

// ======================================================================= cooking
section('Cooking');
{
  const g = newGame();
  g.profile.add('flour', 2); g.profile.add('egg', 2); g.profile.add('milk', 2); g.profile.add('herbs', 1); g.profile.add('sugar', 1);
  const fail = g.cooking.cook(g.profile, ['flour', 'sugar']);
  ok(!fail.ok && fail.reason === 'no-recipe' && g.profile.count('flour') === 2, `a wrong mix uses nothing up ("${fail.hint}")`);
  const near = g.cooking.cook(g.profile, ['flour', 'egg']);
  ok(!near.ok && /missing/.test(near.hint), 'a near-miss hints that one ingredient is missing');
  const pk = g.cooking.cook(g.profile, ['egg', 'milk', 'flour']);
  ok(pk.ok && pk.recipe === 'pancakes' && pk.discovered && g.cooking.isKnown('pancakes') && g.profile.count('pancakes') === 1, 'experimenting discovers pancakes');
  ok(g.profile.count('flour') === 1 && g.profile.count('egg') === 1, 'ingredients are used');
  const notCarried = g.cooking.cook(g.profile, ['cheese', 'egg', 'egg']); ok(!notCarried.ok && notCarried.reason === 'not-carried', 'cannot cook what you do not carry');
  // tag recipe with a fish
  g.profile.add('bluegill', 1, 2);
  const gf = g.cooking.cook(g.profile, ['bluegill', 'herbs']);
  ok(gf.ok && gf.recipe === 'grilled_fish', 'any fish + herbs = grilled fish');
  // cookbook teaches
  g.profile.add('book_sea', 1); ok(['sushi', 'fish_stew', 'fishermans_pie'].every((r) => g.cooking.isKnown(r)), 'a cookbook teaches its recipes');
  // cookRecipe picks items
  g.profile.add('rice', 1); g.profile.add('seaweed', 1); g.profile.add('sardine', 1, 1); g.profile.add('bluefin', 1, 3);
  const su = g.cooking.cookRecipe('sushi'); ok(su.ok && g.profile.count('bluefin') === 1 && g.profile.count('sardine') === 0, 'cookRecipe uses the least valuable fish');
  // eating gives a buff
  const before = g.profile.energy; g.profile.changeEnergy(-50); const e = g.eat('sushi');
  ok(e.ok && g.profile.energy > before - 50 && g.profile.hasBuff('luck', g.clock.total), 'eating sushi restores energy and gives fishing luck');
  // fine ingredients make two portions
  g.profile.add('lettuce', 1, 3); g.profile.add('tomato', 1, 3); g.profile.add('radish', 1, 3); g.cooking.learn('garden_salad', 'test');
  const sal = g.cooking.cookRecipe('garden_salad'); ok(sal.ok && sal.n === 2, 'perfect ingredients make two portions');
}

// ======================================================================= shops
section('Shops');
{
  const g = newGame();
  setTime(g, 9);
  const st = g.shop.stock('grocery'); ok(st.some((s) => s.id === 'seed_carrot' && !s.locked) && st.some((s) => s.locked), 'grocery stocks seeds, with a few shown locked');
  const coins0 = g.profile.coins; const b = g.shop.buy('grocery', 'seed_carrot', 5);
  ok(b.ok && g.profile.coins === coins0 - b.cost && g.profile.count('seed_carrot') === 5, `bought 5 carrot seeds for ${b.cost}`);
  ok(g.shop.buy('grocery', 'seed_tomato', 1).reason === 'locked', 'locked seeds are shown but cannot be bought yet');
  ok(g.shop.buy('grocery', 'seed_pumpkin', 1).reason === 'not-sold-here', 'seeds far above your level are not shown yet');
  ok(g.shop.buy('grocery', 'seed_carrot', 1000).reason === 'coins', 'cannot overspend');
  setTime(g, 22); ok(g.shop.buy('grocery', 'seed_carrot', 1).reason === 'closed', 'grocery is closed at night');
  ok(g.shop.buy('convenience', 'egg', 1).ok, 'Corner Mart is open at night');
  setTime(g, 10);
  g.profile.add('carrot', 4, 2);
  const quoteShop = g.shop.sellQuote('carrot', 2, 'grocery'), quoteCrate = g.shop.sellQuote('carrot', 2, 'crate');
  ok(quoteShop > quoteCrate && quoteCrate > ITEMS.carrot.sell, `grocer pays more than the crate; quality pays more (${quoteShop} > ${quoteCrate} > ${ITEMS.carrot.sell})`);
  const s = g.shop.sell('carrot', 4, null, 'grocery'); ok(s.ok && s.earned === quoteShop * 4, `sold 4 fine carrots for ${s.earned}`);
  ok(g.shop.sell('carrot', 1, null, 'books').ok === false, 'the bookshop does not buy carrots');
  const fs = g.shop.stock('furniture'); ok(fs.length > 0 && fs.every((x) => x.kind === 'furniture'), `furniture shop shows ${fs.length} catalog pieces today`);
  const cheap = fs.find((x) => !x.locked); const fb = g.shop.buy('furniture', cheap.id); ok(fb.ok && g.profile.furniture[ITEMS[cheap.id].ref] === 1, 'bought furniture goes to the home furniture box');
  ok(g.shop.buy('bait', 'rod_2').reason === 'locked', 'Bamboo Rod is locked at level 1');
}

// ======================================================================= villagers
section('Villagers');
{
  const g = newGame(9);
  const t1 = g.npcs.talk('mira'); ok(t1.kind === 'greet' && t1.gained > 0 && /Mira/.test(t1.line), 'first talk: introduction and friendship');
  const t2 = g.npcs.talk('mira'); ok(t2.kind !== 'greet' && t2.gained === 0, 'second talk the same day gives no points');
  g.profile.add('sunflower', 1); g.profile.add('seaweed', 1);
  ok(g.npcs.giftReaction('mira', 'sunflower') === 'love' && g.npcs.giftReaction('mira', 'seaweed') === 'dislike' && g.npcs.giftReaction('mira', 'tomato') === 'neutral', 'gift reactions: love / dislike / neutral');
  const gv = g.npcs.give('mira', 'sunflower'); ok(gv.ok && gv.reaction === 'love' && gv.gained >= 40, 'a loved gift gives a lot of friendship');
  ok(g.npcs.give('mira', 'seaweed').reason === 'already-today', 'one gift per villager per day');
  ok(g.npcs.giftReaction('bram', 'bouquet') === 'dislike' && g.npcs.giftReaction('wren', 'bouquet') === 'like', 'tags and personal tastes work');
  // reach tier 1 -> an event with a recipe
  const tiers = []; g.events.on('npc:tier', (d) => tiers.push(d));
  toNextDay(g); g.npcs.talk('mira'); g.profile.add('shortcake', 1); g.npcs.give('mira', 'shortcake');
  ok(tierOf(g.npcs.friendship('mira').points) >= 1 && tiers.length >= 1, 'Mira becomes an acquaintance');
  const ev = g.npcs.talk('mira'); ok(ev.kind === 'event' && ev.rewards.some((r) => r.type === 'recipe' && r.id === 'latte') && g.cooking.isKnown('latte'), 'the friendship moment teaches a recipe');
  // tier 2 reward: furniture from the catalog
  g.npcs.restore({ relations: { mira: { points: 260, met: true, pending: [2] } } });
  const ev2 = g.npcs.talk('mira'); ok(ev2.kind === 'event' && ev2.rewards[0] && (ev2.rewards[0].type === 'furniture' || ev2.rewards[0].type === 'coins'), `tier-2 gift: ${ev2.rewards[0] && (ev2.rewards[0].name || ev2.rewards[0].type)}`);
  // requests
  g.progression.gain(xpAtLevel(3), 'test');
  g.npcs.restore({ relations: { teo: { points: 120, met: true } } });
  let req = null; for (let d = 0; d < 10 && !req; d++) { toNextDay(g); const r = g.npcs.talk('teo'); req = r.request; }
  ok(!!req && req.from === 'teo', `Teo asks for help: "${req && req.what}"`);
  if (req && req.type !== 'deliver') {
    const id = req.item[0] === '#' ? (req.item === '#fish_river' ? 'dace' : 'mushroom') : req.item;
    g.profile.add(id, req.n, Math.max(1, req.q || 1));
    const coins0 = g.profile.coins; const done = g.npcs.completeRequest('teo');
    ok(done.ok && g.profile.coins > coins0 && done.gained > 0, `request done: +${done.coins} coins`);
  }
  // deliveries
  g.npcs.restore({ relations: { mira: { points: 200, met: true, request: { type: 'deliver', to: 'mabel', from: 'mira', ask: 'x', thanks: 'y', day: g.clock.day, expires: g.clock.day + 3 } } } });
  const dl = g.npcs.talk('mabel'); ok(dl.kind === 'delivery' && !g.npcs.requestOf('mira'), 'talking to the recipient completes a delivery');
  // schedules
  const at = g.npcs.whereIs('mira', 9, 0, 'sunny'); ok(at.at === 'cafe' && at.working, 'Mira works at the café at 9:00');
  const atRain = g.npcs.whereIs('mira', 12.7, 0, 'rain'); ok(atRain.indoor, 'in the rain Mira lunches indoors');
  ok(g.npcs.whereIs('ren', 6, 0, 'rain').at === 'lake_dock', 'Ren fishes even in the rain');
  const all = g.npcs.whereAll(3, 0, 'sunny'); ok(all.every((x) => x.act === 'sleep' || x.act === 'home'), 'everyone is at home at 3:00');
}

// ======================================================================= quests, story, achievements
section('Quests');
{
  const g = newGame(21);
  const daily = g.quests.daily(); ok(daily.length >= 3 && daily.length <= 5 && new Set(daily.map((d) => d.cat)).size === daily.length, `today: ${daily.length} tasks in different categories`);
  console.log('  ' + daily.map((d) => `[${d.cat}] ${d.text}`).join('\n  '));
  ok(g.quests.story().id === 'move_in', 'the story starts with moving in');
  const steps = []; g.events.on('quest:story:step', (d) => steps.push(d.step));
  g.events.emit('home:entered', {});
  ok(g.quests.story().id === 'meet_mayor' && g.profile.count('fert_basic') === 2, 'moving in done; reward given');
  g.npcs.talk('mabel'); ok(g.quests.story().id === 'first_seeds' && g.profile.count('seed_carrot') === 4, 'met the mayor; seeds given');
  for (let i = 0; i < 3; i++) g.garden.plant('home:' + i, 'seed_radish');
  ok(g.quests.story().id === 'first_meal' && g.cooking.isKnown('pancakes') && g.profile.count('flour') === 1, 'planted 3 seeds; pancake recipe and ingredients given');
  ok(g.cooking.cookRecipe('pancakes').ok && g.quests.story().id === 'decorate', 'first meal cooked');
  ok(Object.values(g.profile.furniture).reduce((s, n) => s + n, 0) === 1, 'Bram\'s welcome furniture is in the furniture box');
  g.events.emit('home:placed', { item: 'x' });
  ok(g.quests.story().id === 'explore', 'decorated');
  for (const a of ['village', 'commercial', 'residential', 'meadow', 'forest', 'mountain', 'lakeside', 'beach']) g.enterArea(a);
  ok(g.quests.story().id === 'party' && g.profile.tools.includes('basket'), 'all eight areas visited; basket given');
  setTime(g, 18); g.visitPlace('fountain');
  ok(g.quests.story().done && steps.length === STORY.length, 'the welcome party finishes the story');
  const ach = g.quests.achievements().filter((a) => a.unlocked).map((a) => a.id);
  ok(['first_sprout', 'first_dish', 'hello', 'wanderer', 'first_furniture'].every((a) => ach.includes(a)), `achievements unlocked: ${ach.join(', ')}`);
  // daily task completion
  const g2 = newGame(22); const t = g2.quests.daily(); let doneCount = 0; g2.events.on('quest:daily:done', () => doneCount++);
  const coins0 = g2.profile.coins;
  for (const task of t) {   // play each task through by emitting what the systems would
    const p = task.params, n = task.goal;
    const fire = { g_water: () => g2.events.emit('garden:watered', { n }), g_harvest: () => g2.events.emit('garden:harvested', { type: 'veg', n, q: 1 }), g_flowers: () => { for (let i = 0; i < n; i++) g2.events.emit('garden:planted', { type: 'flower' }); }, g_quality: () => g2.events.emit('garden:harvested', { type: 'veg', n: 1, q: 2 }),
      f_catch: () => { for (let i = 0; i < n; i++) g2.events.emit('fish:caught', { spot: 'dock' }); }, f_spot: () => g2.events.emit('fish:caught', { spot: p.spot }), f_rain: () => { for (let i = 0; i < n; i++) g2.events.emit('fish:caught', { weather: 'rain' }); }, f_uncommon: () => g2.events.emit('fish:caught', { rarity: 'rare' }), f_evening: () => g2.events.emit('fish:caught', { part: 'evening' }),
      c_cook: () => { for (let i = 0; i < n; i++) g2.events.emit('cook:done', {}); }, c_share: () => g2.events.emit('npc:gift', { kind: 'dish' }), c_new: () => g2.events.emit('cook:done', { firstCook: true }), c_eat: () => g2.events.emit('item:eaten', {}),
      s_buy: () => g2.events.emit('shop:bought', { shop: p.shop }), s_sell: () => g2.events.emit('shop:sold', { kind: 'crop', n }), s_seeds: () => g2.events.emit('shop:bought', { kind: 'seed' }),
      d_place: () => g2.events.emit('home:placed', {}), d_outfit: () => g2.events.emit('outfit:changed', {}), d_bloom: () => g2.events.emit('garden:decorative', { on: true }),
      e_area: () => g2.events.emit('area:entered', { area: p.area }), e_forage: () => g2.events.emit('item:got', { source: 'forage', n, id: 'herbs' }), e_shell: () => g2.events.emit('item:got', { source: 'forage', n: 1, id: 'scallop_shell' }),
      so_talk: () => { for (let i = 0; i < n; i++) g2.events.emit('npc:talked', { first: true }); }, so_gift: () => g2.events.emit('npc:gift', { npc: p.npc, reaction: 'like' }), so_help: () => g2.events.emit('npc:request:done', {}),
      v_place: () => g2.events.emit('place:visited', { place: p.place }), v_sunset: () => g2.events.emit('place:visited', { place: 'pier', hour: 18 }), v_greenhouse: () => g2.events.emit('place:visited', { place: 'greenhouse' }) }[task.id];
    ok(!!fire, `test driver for ${task.id}`); if (fire) fire();
  }
  ok(doneCount === t.length && g2.quests.dailyBonusDone() && g2.profile.coins > coins0, `all ${t.length} daily tasks done, bonus given (+${g2.profile.coins - coins0} coins)`);
  toNextDay(g2); ok(g2.quests.daily().every((d) => !d.done) && g2.quests.daily().length >= 3, 'a new day brings new tasks');
}

// ======================================================================= save and load
section('Save and load');
{
  const g = newGame(31);
  setTime(g, 10);
  g.profile.add('seed_carrot', 4); g.garden.plant('home:0', 'seed_carrot'); g.garden.water('home:0');
  fishOnce(g, 'dock'); g.npcs.talk('wren'); g.profile.add('flour', 1); g.profile.add('egg', 1); g.profile.add('milk', 1); g.cooking.cook(g.profile, ['flour', 'egg', 'milk']);
  g.shop.buy('grocery', 'seed_potato', 2);
  g.external.appearance = { body: 'average', hair: 3 }; g.external.home.placement = { items: [{ id: 'oak_chair', x: 1, z: 2 }] }; g.external.terrainPaint = { cells: [[1, 2, 'flower']] };
  const s1 = g.save();
  const json = JSON.stringify(s1);
  ok(s1.v === CURRENT_VERSION && json.length < 200000, `save is version ${s1.v}, ${json.length} bytes`);
  const g2 = newGame(99); const r = g2.load(json);
  ok(r.ok && r.report.length === 0, 'clean save loads with no repairs' + (r.report.length ? ': ' + r.report.join('; ') : ''));
  const s2 = g2.save(); s1.savedAt = s2.savedAt = 0;
  ok(eq(s1, s2), 'save -> load -> save is identical' + (eq(s1, s2) ? '' : ' ' + diffPaths(s1, s2).join(' / ')));
  ok(g2.profile.count('seed_carrot') === 3 && g2.garden.plot('home:0').crop === 'carrot' && g2.cooking.isKnown('pancakes') && g2.external.home.placement.items[0].id === 'oak_chair', 'loaded game has the same garden, inventory, recipes and home');
  // local storage round trip (a fake storage)
  const mem = { d: {}, getItem(k) { return this.d[k] ?? null; }, setItem(k, v) { this.d[k] = String(v); }, removeItem(k) { delete this.d[k]; } };
  ok(g.saveLocal(mem).ok && typeof mem.d[SAVE_KEY] === 'string', 'saved to localStorage key ' + SAVE_KEY);
  const g3 = newGame(1); ok(g3.loadLocal(mem).ok && g3.profile.name === 'Tester' && g3.fishing.completion().caught >= 1, 'loaded from localStorage');
  // server: newer wins
  const older = { ...g.save(), savedAt: 1000 }; const newer = { ...g.save(), savedAt: 2000 }; newer.profile = { ...newer.profile, coins: 4242 };
  mem.setItem(SAVE_KEY, JSON.stringify(older));
  let posted = null;
  const fakeFetch = async (url, opt) => { if (opt.method === 'POST') { posted = JSON.parse(opt.body); return { ok: true, status: 200 }; } return { ok: true, status: 200, json: async () => ({ save: newer }) }; };
  const best = await loadBest({ storage: mem, fetchFn: fakeFetch }); ok(best.source === 'server' && best.save.profile.coins === 4242, 'the newer (server) save wins');
  const g4 = newGame(1); const lb = await g4.loadBest({ storage: mem, fetchFn: fakeFetch });
  ok(lb.ok && g4.profile.coins === 4242 && JSON.parse(mem.getItem(SAVE_KEY)).profile.coins === 4242, 'loadBest loads the server save and refreshes the local copy');
  const pr = await g4.persist({ storage: mem, fetchFn: fakeFetch }); ok(pr.local.ok && pr.remote.ok && posted && posted.game === 'meadowlight', 'persist writes local and POSTs to the server');
  const noServer = async () => { throw new Error('offline'); };
  const off = await g4.persist({ storage: mem, fetchFn: noServer }); ok(off.local.ok && !off.remote.ok, 'offline: the local save still works');
  const emptyStore = { getItem: () => null, setItem() {}, removeItem() {} };
  const g5 = newGame(1); const fresh = await g5.loadBest({ storage: emptyStore, fetchFn: async () => ({ ok: true, json: async () => ({ save: null }) }) }); ok(fresh.isNew && g5.clock.day === 1, 'no save anywhere: a new game');

  section('Corrupt saves are repaired, never crash');
  const cases = {
    'garbage text': '{{{ not json',
    'null': null,
    'a number': 42,
    'an array': [1, 2, 3],
    'empty object': {},
    'wrong types': { v: 1, game: 'meadowlight', profile: { name: 7, coins: 'lots', xp: -5, level: 99 }, inventory: { slots: 'x' }, garden: 5, world: { day: -3, minute: 'noon' } },
    'unknown items and bad stacks': { ...s1, inventory: { slots: [{ id: 'dragon_egg', n: 3 }, { id: 'carrot', n: -2 }, { id: 'carrot', n: 2, q: 9 }, null], bagSlots: 99, storage: [{ id: 'tomato', n: 'x' }] } },
    'broken garden and relations': { ...s1, garden: { plots: { 'home:0': { crop: 'mystery', growth: 0.5 }, 'home:1': { crop: 'carrot', growth: 'half' }, 'nowhere:3': { crop: 'carrot', growth: 1 } } }, npcs: { relations: { mira: { points: 'many', request: { type: 'steal' } }, ghost: { points: 5 } } } },
    'broken quests and fish log': { ...s1, quests: { daily: { day: 1, tasks: [{ tpl: 'nope' }, 7] }, story: { step: 'two' } }, fishing: { log: { kraken: { n: 1 }, bluegill: { n: 'x' } } }, cooking: { known: ['pancakes', 'unicorn_pie'], cooked: { pancakes: 'x' } } },
    'a huge appearance blob': { ...s1, appearance: { data: 'x'.repeat(3 * 1024 * 1024) } },
    'version 0 prototype': { player: { name: 'Old Friend', coins: 900, xp: 250, items: { carrot: 3, flour: 2, fake_item: 1 } }, time: { day: 4, hour: 15 } },
    'from the future': { ...s1, v: 9 },
  };
  for (const [label, bad] of Object.entries(cases)) {
    let res, gm;
    try { gm = newGame(5); res = gm.load(bad); } catch (e) { res = { crashed: e }; }
    const sv = gm && gm.save();
    const valid = sv && Number.isFinite(sv.profile.coins) && sv.profile.coins >= 0 && sv.profile.level >= 1 && sv.profile.level <= 40 && Array.isArray(sv.inventory.slots) && sv.inventory.slots.every((x) => ITEMS[x.id] && x.n > 0 && x.q >= 1 && x.q <= 3) && sv.world.day >= 1;
    ok(!res.crashed && valid, `${label}: loads and stays valid (${res.crashed ? 'CRASH ' + res.crashed.message : (res.report || []).length + ' repairs'})`);
    if (label === 'version 0 prototype') ok(gm.profile.name === 'Old Friend' && gm.profile.count('carrot') === 3 && gm.clock.day === 4 && gm.profile.coins === 900, 'v0 save migrated: name, items, day and coins kept');
    if (label === 'unknown items and bad stacks') ok(gm.profile.count('carrot') === 2 && gm.profile.count('carrot', 3) === 2 && !gm.profile.has('dragon_egg'), 'valid stacks kept, broken ones dropped, quality clamped');
    if (label === 'broken garden and relations') ok(gm.garden.plot('home:0').crop === null && gm.garden.plot('home:1').crop === null && gm.npcs.friendship('mira').points === 0, 'broken plants and relations reset, the rest kept');
    if (label === 'broken quests and fish log') ok(gm.cooking.isKnown('pancakes') && !gm.fishing.log.kraken && gm.quests.daily().length >= 3, 'valid recipes kept; broken quests regenerated');
  }
  const rep = repair('{{{'); ok(rep.save.v === CURRENT_VERSION && rep.report.length > 0, 'repair() explains what it fixed');
}

// ======================================================================= balance: two weeks of relaxed play
section('Balance: a simulated two weeks of relaxed play (garden, fishing, cooking, neighbours)');
{
  const g = newGame(77);
  const sold = { garden: 0, fish: 0, dish: 0 };
  g.events.on('shop:sold', (d) => { const k = ['crop', 'flower'].includes(d.kind) ? 'garden' : d.kind === 'fish' ? 'fish' : 'dish'; sold[k] += d.earned; });
  g.events.emit('home:entered', {});
  const daysLog = [];
  for (let day = 1; day <= 14; day++) {
    setTime(g, 7);
    // garden: harvest ripe, replant with the best unlocked seed we can afford, water everything
    for (const p of g.garden.list()) {
      if (!p.open) continue;
      if (p.ripe) g.garden.harvest(p.id);
      if (!g.garden.plot(p.id).crop) {
        const seeds = g.shop.stock('grocery').filter((s) => s.kind === 'seed' && !s.locked).sort((a, b) => b.price - a.price);
        const pick = seeds.find((s) => s.price * 3 < g.profile.coins) || seeds[seeds.length - 1];
        setTime(g, Math.max(g.clock.hour, 8)); if (!g.profile.has(pick.id)) g.shop.buy('grocery', pick.id, 1);
        g.garden.plant(p.id, pick.id);
      }
      g.garden.water(p.id);
    }
    // say hello to everyone, a gift to two of them
    for (const v of VILLAGERS) g.npcs.talk(v.id);
    // fish for a while (about 8 casts) at the best open spot
    setTime(g, 17); const spot = ['falls', 'pier', 'dock'].find((s) => g.fishing.isOpen(s)) || 'dock';
    for (let i = 0; i < 8; i++) fishOnce(g, i % 2 ? spot : 'river');
    // cook what we can
    for (const id of g.cooking.known()) { let n = 0; while (n++ < 2 && g.cooking.cookRecipe(id).ok); }
    // finish open requests we can
    for (const v of VILLAGERS) if (g.npcs.canComplete(v.id)) g.npcs.completeRequest(v.id);
    // gifts: a dish if we have one
    const dish = g.profile.list({ kind: 'dish' })[0]; if (dish) g.npcs.give(VILLAGERS[day % 12].id, dish.id);
    // sell produce and fish (keep a few), at the right shops
    setTime(g, 19.5);
    for (const s of g.profile.list()) { const it = ITEMS[s.id]; if (['crop', 'flower', 'fish', 'collectible'].includes(it.kind)) g.shop.sell(s.id, s.n, s.q, 'convenience'); }
    daysLog.push(`d${day}: L${g.profile.level} ${g.profile.coins}c`);
    g.sleep();
  }
  console.log('  ' + daysLog.join('  '));
  console.log(`  earned by selling: garden ${sold.garden}, fish ${sold.fish}; level ${g.profile.level}, coins ${g.profile.coins}, recipes ${g.cooking.known().length}, species ${g.fishing.completion().caught}, achievements ${Object.keys(g.profile.achievements).length}`);
  const friends = g.npcs.list().map((n) => `${n.id}:${n.tierName}`).join(' ');
  console.log('  friendships: ' + friends);
  ok(g.profile.level >= 8 && g.profile.level <= 17, `two weeks of busy play reach level 8-17 (got ${g.profile.level})`);
  ok(g.profile.coins > 3000 && g.profile.coins < 40000, `two weeks earn a comfortable, not silly, sum (${g.profile.coins} coins)`);
}

console.log(`\n${pass} passed, ${failN} failed`);
if (failN) { console.log('FAILED:\n  ' + fails.join('\n  ')); process.exit(1); }
