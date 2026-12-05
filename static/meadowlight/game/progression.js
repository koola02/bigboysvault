// MEADOWLIGHT — progression: experience, levels 1-40, what each level opens, and the coin economy (Tutorial Part 11.9).
//
// Design: no grind. Every activity gives experience, first times give more (a new fish, a new recipe, a new place),
// repeats give a little, and nothing is capped by energy. Measured with the two-week play simulation in test.mjs:
// level 5 on the first day, level 10 around day 6, level 15 around day 14; late levels take several game days each,
// so the whole curve is roughly 45-55 hours of play. Each level opens something you can see or use at once.

import { ITEMS } from './items.js';

export const MAX_LEVEL = 40;
// experience needed to go from level L to L+1 (smooth: linear + a gentle square term)
export const xpToNext = (L) => (L >= MAX_LEVEL ? Infinity : Math.round(90 + 40 * (L - 1) + 2.5 * (L - 1) * (L - 1)));
const CUM = [0, 0];                                    // CUM[L] = total XP at the start of level L
for (let L = 1; L < MAX_LEVEL; L++) CUM[L + 1] = CUM[L] + xpToNext(L);
export const xpAtLevel = (L) => CUM[Math.max(1, Math.min(MAX_LEVEL, L))];
export function levelFromXp(xp) {
  let L = 1; while (L < MAX_LEVEL && xp >= CUM[L + 1]) L++;
  return L;
}
export const LEVEL_TABLE = Array.from({ length: MAX_LEVEL }, (_, i) => ({ level: i + 1, total: CUM[i + 1], toNext: xpToNext(i + 1) }));

// ---------------------------------------------------------------- where experience comes from
export const XP = {
  plant: 2, water: 1, fertilise: 1, harvestBase: 4, harvestPerDay: 3, harvestQuality: 2, firstCrop: 20,
  fishBonusFirst: 25, fishRecord: 5,                   // + RARITY[r].xp for each fish
  cookBase: 8, cookPerIngredient: 4, firstRecipe: 25, learnRecipe: 10,
  talk: 3, gift: 5, giftLoved: 10, request: 40, tierUp: 50,
  dailyTask: 30, dailyAll: 80, storyStep: 100,
  forage: 2, newCollectible: 10, newArea: 30, newPlace: 15,
  decorate: 3, decorateDailyCap: 10, outfit: 2, buy: 0, sell: 0,
};
export const START_COINS = 500;

// ---------------------------------------------------------------- what levels open (besides items with an `unlock` level)
// type: garden | fishing | location | activity | slots | cosmetic | emote | title | feature
export const LEVEL_UNLOCKS = {
  1: [{ type: 'garden', id: 'home:4', name: 'Your home garden (4 plots)' }, { type: 'fishing', id: 'dock', name: 'Fishing at the Lake Dock' }, { type: 'fishing', id: 'river', name: 'Fishing at River Bend' }, { type: 'emote', id: 'wave', name: 'Wave' }],
  2: [{ type: 'activity', id: 'forage', name: 'Foraging (glinting spots in the forest, meadow, beach, lake and mountain)' }, { type: 'emote', id: 'cheer', name: 'Cheer' }],
  3: [{ type: 'fishing', id: 'pier', name: 'Fishing at Pier End' }, { type: 'feature', id: 'shipping_crate', name: 'Shipping crate at home (sell from your doorstep)' }, { type: 'activity', id: 'requests', name: 'Neighbours start asking you for help' }],
  4: [{ type: 'garden', id: 'community:6', name: 'Community garden plots (6) in the Flower Meadow' }, { type: 'emote', id: 'bow', name: 'Bow' }],
  5: [{ type: 'fishing', id: 'pond', name: 'Fishing at the Lily Pond' }, { type: 'slots', n: 4, name: '+4 inventory slots' }],
  6: [{ type: 'garden', id: 'home:8', name: 'Home garden grows to 8 plots' }],
  7: [{ type: 'activity', id: 'swim', name: 'Swimming in the cove at Sunny Beach' }, { type: 'emote', id: 'sit', name: 'Sit anywhere' }],
  8: [{ type: 'fishing', id: 'falls', name: 'Fishing at the Falls Pool' }, { type: 'cosmetic', id: 'frame_leaf', name: 'Leafy profile frame' }],
  9: [{ type: 'location', id: 'greenhouse', name: 'Meadow Greenhouse opens (rare seeds)' }],
  10: [{ type: 'garden', id: 'community:12', name: 'All 12 community garden plots' }, { type: 'slots', n: 4, name: '+4 inventory slots' }, { type: 'title', id: 'title_neighbour', name: 'Title: Good Neighbour' }],
  11: [{ type: 'location', id: 'mcafe', name: 'Summit Tea House menu (Mountain Village)' }, { type: 'emote', id: 'dance', name: 'Dance' }],
  12: [{ type: 'activity', id: 'picnic', name: 'Picnics (eat a dish on a blanket with a friend)' }],
  13: [{ type: 'cosmetic', id: 'umbrella_floral', name: 'Floral umbrella for rainy days' }],
  14: [{ type: 'activity', id: 'stargazing', name: 'Stargazing at the mountain lookout' }],
  15: [{ type: 'slots', n: 4, name: '+4 inventory slots' }, { type: 'title', id: 'title_gardener', name: 'Title: Green Thumb' }],
  16: [{ type: 'cosmetic', id: 'frame_wave', name: 'Seaside profile frame' }, { type: 'emote', id: 'heart', name: 'Heart hands' }],
  17: [{ type: 'activity', id: 'boat', name: 'Rowing boat on Mirror Lake' }],
  18: [{ type: 'cosmetic', id: 'lantern_garden', name: 'Garden lanterns that glow at night' }],
  19: [{ type: 'activity', id: 'kite', name: 'Kite flying at the beach and meadow' }],
  20: [{ type: 'slots', n: 4, name: '+4 inventory slots' }, { type: 'title', id: 'title_angler', name: 'Title: Patient Angler' }, { type: 'cosmetic', id: 'frame_gold', name: 'Golden profile frame' }],
  21: [{ type: 'emote', id: 'laugh', name: 'Laugh' }],
  22: [{ type: 'cosmetic', id: 'fireflies', name: 'Fireflies in your garden on summer nights' }],
  23: [{ type: 'activity', id: 'tea_party', name: 'Host a tea party at home' }],
  24: [{ type: 'cosmetic', id: 'mailbox_custom', name: 'Custom mailbox styles' }],
  25: [{ type: 'slots', n: 4, name: '+4 inventory slots' }, { type: 'title', id: 'title_chef', name: 'Title: Home Chef' }],
  26: [{ type: 'cosmetic', id: 'fountain_coin', name: 'Wishing coins in the plaza fountain' }],
  27: [{ type: 'emote', id: 'twirl', name: 'Twirl' }],
  28: [{ type: 'cosmetic', id: 'pet_cat', name: 'A friendly cat moves into your home' }],
  29: [{ type: 'cosmetic', id: 'weathervane', name: 'Weathervane for your roof' }],
  30: [{ type: 'slots', n: 4, name: '+4 inventory slots' }, { type: 'title', id: 'title_heart', name: 'Title: Heart of Meadowlight' }, { type: 'cosmetic', id: 'frame_blossom', name: 'Blossom profile frame' }],
  31: [{ type: 'cosmetic', id: 'garden_arch', name: 'Rose arch for your garden gate' }],
  32: [{ type: 'activity', id: 'concert', name: 'Evening concerts in the plaza' }],
  33: [{ type: 'cosmetic', id: 'pet_dog', name: 'A cheerful dog joins your walks' }],
  34: [{ type: 'emote', id: 'photo', name: 'Selfie pose' }],
  35: [{ type: 'cosmetic', id: 'lantern_float', name: 'Floating lanterns on Mirror Lake' }, { type: 'title', id: 'title_explorer', name: 'Title: Wayfarer' }],
  36: [{ type: 'cosmetic', id: 'rainbow_umbrella', name: 'Rainbow umbrella' }],
  37: [{ type: 'cosmetic', id: 'star_lights', name: 'Starlight string lights for your home' }],
  38: [{ type: 'cosmetic', id: 'frame_star', name: 'Starlit profile frame' }],
  39: [{ type: 'cosmetic', id: 'golden_tools', name: 'Golden sheen on all your tools' }],
  40: [{ type: 'title', id: 'title_meadowlight', name: 'Title: Light of the Meadow' }, { type: 'cosmetic', id: 'petal_trail', name: 'Petals drift where you walk' }, { type: 'cosmetic', id: 'aurora_sky', name: 'A soft aurora over Meadowlight at night' }],
};
// inventory slots by level (24 to start, +4 at 5, 10, 15, 20, 25, 30 => 48) plus bags (+6 each, up to 66)
export function slotsForLevel(level) {
  let n = 24; for (const [L, list] of Object.entries(LEVEL_UNLOCKS)) if (+L <= level) for (const u of list) if (u.type === 'slots') n += u.n;
  return n;
}
export const gardenPlotsOpen = (bedId, level) => {
  if (bedId === 'home') return level >= 6 ? 8 : 4;
  if (bedId === 'community') return level >= 10 ? 12 : level >= 4 ? 6 : 0;
  return 0;
};
export function spotOpen(spotId, level) {
  for (const [L, list] of Object.entries(LEVEL_UNLOCKS)) for (const u of list) if (u.type === 'fishing' && u.id === spotId) return level >= +L;
  return true;
}
export function hasUnlock(id, level) {
  for (const [L, list] of Object.entries(LEVEL_UNLOCKS)) for (const u of list) if (u.id === id) return level >= +L;
  return false;
}

// everything a level opens, including items from the item database (seeds, tools, books, gifts, permits, bags,
// fertilisers) and catalog items (furniture, clothing) whose unlock level is this level
const ITEM_UNLOCK_KINDS = ['seed', 'tool', 'fertiliser', 'bag', 'gift', 'book', 'permit', 'furniture', 'clothing'];
export function unlocksAt(level) {
  const out = (LEVEL_UNLOCKS[level] || []).map((u) => ({ ...u }));
  for (const it of Object.values(ITEMS)) {
    if (!ITEM_UNLOCK_KINDS.includes(it.kind) || it.unlock !== level) continue;
    if (it.price <= 0 && level === 1) continue;             // starter tools are given, not unlocked
    out.push({ type: it.kind, id: it.id, name: it.name });
  }
  return out;
}

// ---------------------------------------------------------------- the progression system bound to a profile
// gain(xp, reason) applies the bonuses (cozy buff +15%, well-rested +10%), adds the XP, raises levels and emits
// 'xp:gained' {xp, reason, total} and 'level:up' {level, unlocks}.
export function createProgression({ profile, events, clock }) {
  const p = {
    gain(amount, reason = '') {
      let xp = Math.max(0, +amount || 0); if (!xp) return 0;
      const now = clock ? clock.total : 0;
      if (profile.hasBuff && profile.hasBuff('cozy', now)) xp *= 1.15;
      if (profile.energy >= 60) xp *= 1.1;
      xp = Math.round(xp);
      const before = profile.level;
      profile.xp += xp;
      const after = levelFromXp(profile.xp);
      events && events.emit('xp:gained', { xp, reason, total: profile.xp });
      for (let L = before + 1; L <= after; L++) {
        profile.level = L;
        const unlocks = unlocksAt(L);
        events && events.emit('level:up', { level: L, unlocks });
      }
      profile.level = after;
      return xp;
    },
    progress() {
      const L = profile.level, start = xpAtLevel(L), need = xpToNext(L);
      return { level: L, xp: profile.xp, into: profile.xp - start, need, frac: need === Infinity ? 1 : (profile.xp - start) / need };
    },
    unlocksAt, xpToNext, levelFromXp, slotsForLevel, gardenPlotsOpen, spotOpen,
    hasUnlock: (id) => hasUnlock(id, profile.level),
  };
  return p;
}
