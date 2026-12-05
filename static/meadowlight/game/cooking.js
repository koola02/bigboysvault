// MEADOWLIGHT — cooking (Tutorial Part 11.7). 41 recipes that turn garden produce, fish, foraged finds and shop
// ingredients into dishes. Dishes are eaten for energy, mood and a gentle buff, given as gifts, or sold.
//
// Learning recipes (three warm ways, no menus to grind):
//   experiment  put ingredients in the pot; if they make a real dish you learn it on the spot. If not, nothing is
//               used up and you get a hint ("almost: one thing is missing"), and the dish is "heard of".
//   friendship  villagers teach their favourite recipes as you become friends (npc.js rewards)
//   cookbooks   Inkwell Books sells cookbooks; each teaches a set of recipes at once
//
// Ingredient specs: an item id ('egg'), or a tag with '#' ('#fish' = any fish, '#fish_sea' = any sea fish).
// API: createCooking({ events, profile, progression })
//   .recipes, .known(), .isKnown(id), .learn(id, source), .canCook(id), .cookRecipe(id),
//   .cook(inventory, ingredientIds) -> { ok, recipe, dish, n, discovered, minutes } | { ok:false, reason, hint }
//   .serialize(), .restore()

import { ITEMS, getItem } from './items.js';
import { XP } from './progression.js';

// [id (= the dish item id), ingredients, minutes]
const R = [
  ['pancakes', ['flour', 'egg', 'milk'], 10],
  ['berry_pancakes', ['flour', 'egg', 'milk', 'berries'], 12],
  ['omelette', ['egg', 'egg', 'cheese'], 8],
  ['honey_toast', ['bread', 'honey', 'butter'], 5],
  ['grilled_cheese', ['bread', 'cheese', 'butter'], 6],
  ['rice_balls', ['rice', 'seaweed'], 6],
  ['fish_rice_bowl', ['#fish', 'rice', 'egg'], 15],
  ['garden_salad', ['lettuce', 'tomato', 'radish'], 5],
  ['veg_soup', ['carrot', 'potato', 'cabbage'], 25],
  ['pumpkin_soup', ['pumpkin', 'cream'], 30],
  ['corn_chowder', ['corn', 'potato', 'milk'], 25],
  ['roast_potatoes', ['potato', 'herbs', 'olive_oil'], 30],
  ['corn_on_cob', ['corn', 'butter'], 10],
  ['cabbage_rolls', ['cabbage', 'rice', 'tomato'], 35],
  ['grilled_fish', ['#fish', 'herbs'], 12],
  ['sushi', ['#fish_sea', 'rice', 'seaweed'], 15],
  ['fish_stew', ['#fish', 'tomato', 'potato'], 30],
  ['fishermans_pie', ['#fish', 'potato', 'milk', 'butter'], 40],
  ['tomato_pasta', ['noodles', 'tomato', 'herbs'], 15],
  ['risotto', ['rice', 'mushroom', 'cheese'], 30],
  ['mushroom_skewers', ['mushroom', 'pepper', 'olive_oil'], 12],
  ['stuffed_peppers', ['pepper', 'rice', 'cheese'], 30],
  ['eggplant_bake', ['eggplant', 'tomato', 'cheese'], 35],
  ['ratatouille', ['eggplant', 'pepper', 'tomato', 'herbs'], 40],
  ['pizza', ['flour', 'tomato', 'cheese', 'herbs'], 25],
  ['apple_pie', ['flour', 'apple', 'butter', 'sugar'], 45],
  ['pumpkin_pie', ['flour', 'pumpkin', 'butter', 'sugar'], 50],
  ['carrot_cake', ['flour', 'carrot', 'sugar', 'egg'], 45],
  ['shortcake', ['flour', 'strawberry', 'cream', 'sugar'], 40],
  ['chestnut_cookies', ['flour', 'chestnut', 'butter', 'sugar'], 25],
  ['lavender_cake', ['flour', 'lavender', 'honey', 'egg'], 45],
  ['sunflower_loaf', ['flour', 'sunflower', 'honey'], 40],
  ['rose_jelly', ['rose', 'sugar', 'lemon'], 30],
  ['radish_pickles', ['radish', 'radish', 'sugar', 'lemon'], 10],
  ['watermelon_cooler', ['watermelon', 'lemon'], 5],
  ['lemonade', ['lemon', 'lemon', 'sugar'], 5],
  ['berry_smoothie', ['berries', 'milk', 'honey'], 5],
  ['hot_cocoa', ['cocoa', 'milk', 'sugar'], 5],
  ['honey_lemon_tea', ['tea_leaves', 'lemon', 'honey'], 5],
  ['latte', ['coffee_beans', 'milk'], 4],
  ['harvest_feast', ['pumpkin', 'corn', '#fish_rare', 'apple_pie'], 60],
];
export const RECIPES = Object.fromEntries(R.map(([id, ing, minutes]) => {
  const dish = ITEMS[id]; if (!dish) throw new Error('cooking: no dish item for recipe ' + id);
  const need = {}; for (const x of ing) need[x] = (need[x] || 0) + 1;
  return [id, { id, name: dish.name, ingredients: Object.entries(need).map(([k, n]) => (k[0] === '#' ? { tag: k.slice(1), n } : { id: k, n })), count: ing.length, minutes, dish: id, sell: dish.sell, buff: dish.buff }];
}));
// recipes no cookbook teaches: found by experimenting or taught by friends
export const SECRET_RECIPES = Object.keys(RECIPES).filter((id) => !Object.values(ITEMS).some((it) => it.kind === 'book' && it.teaches.includes(id)));
const ORDER = Object.values(RECIPES).sort((a, b) => b.count - a.count || a.ingredients.filter((x) => x.tag).length - b.ingredients.filter((x) => x.tag).length);

const baseId = (id) => (ITEMS[id] && ITEMS[id].cooksAs) || id;
const itemHasTag = (id, tag) => { const it = ITEMS[id]; return !!it && (it.tags.includes(tag) || id === tag); };

// does a list of item ids make this recipe? (exact ids first, then tags) -> true/false
export function matches(recipe, ids) {
  if (ids.length !== recipe.count) return false;
  const pool = ids.map(baseId);
  for (const ing of recipe.ingredients) if (ing.id) for (let k = 0; k < ing.n; k++) { const i = pool.indexOf(ing.id); if (i < 0) return false; pool.splice(i, 1); }
  for (const ing of recipe.ingredients) if (ing.tag) for (let k = 0; k < ing.n; k++) { const i = pool.findIndex((x) => itemHasTag(x, ing.tag)); if (i < 0) return false; pool.splice(i, 1); }
  return pool.length === 0;
}
export const findRecipe = (ids) => ORDER.find((r) => matches(r, ids)) || null;
// the closest recipe to a failed mix: how many of the pot's items it uses, and how many it still needs
function closest(ids) {
  let best = null;
  for (const r of ORDER) {
    const pool = ids.map(baseId); let used = 0;
    for (const ing of r.ingredients) for (let k = 0; k < ing.n; k++) {
      const i = ing.id ? pool.indexOf(ing.id) : pool.findIndex((x) => itemHasTag(x, ing.tag));
      if (i >= 0) { pool.splice(i, 1); used++; }
    }
    const extra = pool.length, missing = r.count - used;
    const score = used * 2 - extra - missing * 0.5;
    if (used > 0 && (!best || score > best.score)) best = { recipe: r.id, used, missing, extra, score };
  }
  return best;
}

export function createCooking({ events = null, profile, progression = null }) {
  const emit = (t, d) => events && events.emit(t, d);
  const known = new Set(), heard = new Set(), cooked = {};
  const C = {
    recipes: RECIPES,
    known: () => [...known],
    isKnown: (id) => known.has(id),
    heard: () => [...heard].filter((id) => !known.has(id)),
    cookedCount: (id) => cooked[id] || 0,
    learn(id, source = 'gift') {
      if (!RECIPES[id] || known.has(id)) return false;
      known.add(id); heard.delete(id);
      profile.stat('recipes_known', 1);
      if (source !== 'experiment' && progression) progression.gain(XP.learnRecipe, 'recipe');
      emit('recipe:learned', { recipe: id, name: RECIPES[id].name, source });
      return true;
    },
    // what is missing to cook a known recipe from the inventory
    canCook(id) {
      const r = RECIPES[id]; if (!r) return { ok: false, reason: 'no-recipe', missing: [] };
      const missing = [];
      for (const ing of r.ingredients) {
        const have = ing.id ? profile.count(ing.id) + (ing.id === 'honey' ? profile.count('honeycomb') : 0) : profile.countTag(ing.tag);
        if (have < ing.n) missing.push({ ...ing, have });
      }
      return { ok: missing.length === 0 && known.has(id), known: known.has(id), missing };
    },
    // cook a known recipe, picking the ingredients from the inventory (the least valuable fish for "#fish")
    cookRecipe(id) {
      const chk = C.canCook(id); if (!chk.ok) return { ok: false, reason: chk.known ? 'missing' : 'unknown', missing: chk.missing };
      const r = RECIPES[id], ids = [];
      for (const ing of r.ingredients) {
        if (ing.id) { for (let k = 0; k < ing.n; k++) ids.push(ing.id === 'honey' && profile.count('honey') <= ids.filter((x) => x === 'honey').length ? 'honeycomb' : ing.id); }
        else {
          const avail = {}; for (const c of profile.list({ tag: ing.tag, sort: 'value' }).reverse()) avail[c.id] = (avail[c.id] || 0) + c.n;
          let left = ing.n;
          for (const [cid, cn] of Object.entries(avail)) { let k = cn - ids.filter((x) => x === cid).length; while (left > 0 && k-- > 0) { ids.push(cid); left--; } if (!left) break; }
        }
      }
      return C.cook(profile, ids);
    },
    // cook from a pot of items (ids may repeat). `inventory` is the profile (anything with count/remove/add).
    cook(inventory, ingredientIds) {
      const ids = (ingredientIds || []).filter((x) => typeof x === 'string');
      if (!ids.length) return { ok: false, reason: 'empty' };
      const need = {}; for (const x of ids) need[x] = (need[x] || 0) + 1;
      for (const [x, n] of Object.entries(need)) if (!getItem(x) || inventory.count(x) < n) return { ok: false, reason: 'not-carried', item: x };
      const r = findRecipe(ids);
      if (!r) {
        const c = closest(ids);
        let hint = 'These don\'t seem to go together. Nothing was used up.';
        if (c) {
          heard.add(c.recipe);
          const name = known.has(c.recipe) ? RECIPES[c.recipe].name : 'something good';
          if (c.extra === 0 && c.missing === 1) hint = `So close! This smells like ${name}; one more ingredient is missing.`;
          else if (c.extra === 0 && c.missing > 1) hint = `A good start towards ${name}. It needs ${c.missing} more ingredients.`;
          else if (c.missing === 0 && c.extra > 0) hint = `Almost ${name}, but something in the pot doesn't belong.`;
          else hint = `Part of this could become ${name}. Try changing an ingredient or two.`;
        }
        emit('cook:failed', { ids, hint });
        return { ok: false, reason: 'no-recipe', hint, closest: c ? { recipe: known.has(c.recipe) ? c.recipe : null, missing: c.missing, extra: c.extra } : null };
      }
      // use the ingredients (the lowest quality of each first) and serve the dish
      let qSum = 0;
      for (const [x, n] of Object.entries(need)) { const qs = inventory.remove(x, n, null, 'cook'); qSum += qs.reduce((s, q) => s + q, 0); }
      const avgQ = qSum / ids.length;
      const n = avgQ >= 2.5 ? 2 : 1;                         // fine ingredients make a second portion
      inventory.add(r.dish, n, 1, 'cook');
      const discovered = !known.has(r.id);
      if (discovered) C.learn(r.id, 'experiment');
      const firstCook = !cooked[r.id]; cooked[r.id] = (cooked[r.id] || 0) + 1;
      profile.stat('dishes_cooked', 1);
      const xp = progression ? progression.gain(XP.cookBase + XP.cookPerIngredient * r.count + (firstCook ? XP.firstRecipe : 0), 'cook') : 0;
      emit('cook:done', { recipe: r.id, dish: r.dish, n, discovered, firstCook, ingredients: ids, avgQ });
      return { ok: true, recipe: r.id, dish: r.dish, n, discovered, firstCook, minutes: r.minutes, xp };
    },
    serialize() { return { known: [...known], heard: [...heard], cooked: { ...cooked } }; },
    restore(saved, report = []) {
      known.clear(); heard.clear(); for (const k of Object.keys(cooked)) delete cooked[k];
      if (!saved || typeof saved !== 'object') return;
      for (const id of Array.isArray(saved.known) ? saved.known : []) { if (RECIPES[id]) known.add(id); else report.push(`cooking: unknown recipe ${id} dropped`); }
      for (const id of Array.isArray(saved.heard) ? saved.heard : []) if (RECIPES[id]) heard.add(id);
      if (saved.cooked && typeof saved.cooked === 'object') for (const [k, v] of Object.entries(saved.cooked)) if (RECIPES[k] && Number.isFinite(v)) cooked[k] = v;
    },
  };
  // books teach their recipes the moment they are bought
  if (events) events.on('item:got', (d) => { const it = ITEMS[d.id]; if (it && it.kind === 'book') for (const r of it.teaches) C.learn(r, 'cookbook'); });
  return C;
}
