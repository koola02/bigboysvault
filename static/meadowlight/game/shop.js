// MEADOWLIGHT — the shops (Tutorial Part 11.9). Every named shop plot in the world plan sells something of its own,
// keeps opening hours, and buys the things it cares about (the grocer buys vegetables, Bait & Tackle buys fish) for a
// little more than the shipping crate pays. Furniture, clothing and the salon show a rotating selection each day, so
// a visit is worth it. The shopkeeper's friendship gives a discount (5% for Good Friends, 10% for Best Friends).
// The Corner Mart never closes, so the player is never stuck.
//
// API: createShop({ events, clock, profile, progression, npcs })
//   .shops; .isOpen(shopId, hour?); .stock(shopId) -> [{ id, name, kind, price, locked, unlock }]
//   .buy(shopId, itemId, n) -> { ok, cost } | { ok:false, reason }
//   .sellQuote(itemId, q, shopId?) -> coins for one; .sell(itemId, n, q, shopId?) -> { ok, earned }
//   .services(shopId); .buyService(shopId, serviceId)
// Events: shop:bought {shop, item, kind, n, cost}, shop:sold {shop, item, kind, n, q, earned}, shop:service

import { PLOTS } from '../world/layout.js';
import { ITEMS, getItem, sellPrice } from './items.js';
import { hasUnlock } from './progression.js';
import { tierOf } from './npc.js';
import { rng as makeRng, hashStr } from '../core/noise.js';

const name = (id) => (PLOTS.find((p) => p.id === id) || {}).name || id;
const ids = (filter) => () => Object.values(ITEMS).filter(filter).map((i) => i.id);
const dishPrice = (id) => Math.round(ITEMS[id].sell * 1.4);
// sells: item ids (fixed stock); pool: a function giving candidate ids for the daily rotation (count = how many);
// buys: item kinds the shop buys for +bonus; early: offer items this many levels before their unlock (greenhouse)
export const SHOPS = {
  cafe: { keeper: 'mira', hours: [6.5, 18], sells: ['latte', 'hot_cocoa', 'lemonade', 'honey_lemon_tea', 'berry_smoothie', 'pancakes', 'carrot_cake', 'shortcake', 'coffee_beans', 'tea_leaves', 'cocoa', 'cream'], buys: ['dish'], bonus: 0.1 },
  bakery: { keeper: 'juniper', hours: [5, 14], sells: ['bread', 'flour', 'butter', 'sugar', 'egg', 'cream', 'honey_toast', 'apple_pie', 'chestnut_cookies', 'sunflower_loaf', 'lavender_cake'], buys: ['dish'], bonus: 0.1 },
  restaurant: { keeper: 'teo', hours: [11, 22], sells: ['tomato_pasta', 'risotto', 'grilled_fish', 'fish_stew', 'ratatouille', 'olive_oil', 'noodles', 'cheese', 'herbs'], buys: ['fish', 'crop'], bonus: 0.1 },
  pizza: { keeper: 'teo', hours: [11, 20], sells: ['pizza', 'garden_salad', 'lemonade', 'cheese', 'flour', 'olive_oil'], buys: ['crop'], bonus: 0.05 },
  clothes: { keeper: 'celeste', hours: [9, 18], pool: ids((i) => i.kind === 'clothing' && !['hair', 'accessory', 'glasses', 'jewelry'].includes(i.slot)), count: 10, basics: 4, buys: [] },
  flowers: { keeper: 'wren', hours: [8, 17.5], sells: ['bouquet', 'scented_candle', 'fert_basic', 'fert_bloom'], pool: ids((i) => i.kind === 'seed' && i.tags.includes('flower')), count: 99, buys: ['flower'], bonus: 0.1 },
  grocery: { keeper: 'jun', hours: [7.5, 15], sells: ['egg', 'milk', 'butter', 'sugar', 'flour', 'rice', 'cheese', 'cream', 'noodles', 'lemon', 'apple', 'herbs', 'berries', 'honey', 'fert_basic'], pool: ids((i) => i.kind === 'seed' && i.tags.includes('veg')), count: 99, buys: ['crop', 'ingredient'], bonus: 0.1 },
  furniture: { keeper: 'bram', hours: [7.5, 17.5], pool: ids((i) => i.kind === 'furniture'), count: 12, basics: 6, buys: [] },
  convenience: { keeper: 'jun', hours: [0, 24], sells: ['rice', 'noodles', 'sugar', 'egg', 'milk', 'bread', 'seaweed', 'fert_basic', 'fert_speed', 'chocolates', 'sports_ball', 'plush_bear', 'basket', 'can_2', 'can_3', 'bag_1', 'bag_2', 'bag_3'], buys: ['crop', 'flower', 'fish', 'ingredient', 'forage', 'collectible', 'dish', 'gift'], bonus: 0 },
  books: { keeper: 'odette', hours: [8.5, 18], sells: ['picture_book', 'sketchbook', 'star_map', 'knitted_scarf'], pool: ids((i) => i.kind === 'book'), count: 99, buys: [] },
  salon: { keeper: 'sora', hours: [9.5, 18], sells: ['perfume', 'scented_candle'], pool: ids((i) => i.kind === 'clothing' && ['hair', 'accessory', 'hat', 'head', 'glasses', 'jewelry'].includes(i.slot)), count: 6, buys: [], services: [{ id: 'restyle', name: 'New hairstyle', price: 150 }, { id: 'recolour', name: 'Hair colour', price: 100 }, { id: 'makeover', name: 'Full makeover (hair, colour and face)', price: 300 }] },
  bait: { keeper: 'ren', hours: [5, 21], sells: ['rod_2', 'rod_3', 'seaweed', 'rice_balls', 'grilled_fish'], buys: ['fish'], bonus: 0.15 },
  kiosk: { keeper: null, hours: [9, 19], sells: ['lemonade', 'watermelon_cooler', 'rice_balls', 'sushi', 'seaweed', 'lemon'], buys: ['collectible'], bonus: 0.1 },
  mcafe: { keeper: null, hours: [8, 21.5], needs: 'mcafe', sells: ['honey_lemon_tea', 'hot_cocoa', 'lavender_cake', 'tea_leaves', 'tea_tin', 'honey'], buys: ['flower', 'forage'], bonus: 0.1 },
  greenhouse: { keeper: 'wren', hours: [8, 18], needs: 'greenhouse', pool: ids((i) => i.kind === 'seed' && i.unlock >= 6), count: 99, early: 3, sells: ['fert_bloom', 'fert_speed'], buys: [] },
  townhall: { keeper: 'mabel', hours: [8.5, 17], pool: ids((i) => i.kind === 'permit'), count: 99, buys: [] },
};
for (const [id, s] of Object.entries(SHOPS)) { s.id = id; s.name = name(id); }
// the shipping crate at home (from level 3) buys everything at the base price, any time
export const CRATE = { id: 'crate', name: 'Shipping crate', buys: ['crop', 'flower', 'fish', 'ingredient', 'forage', 'collectible', 'dish', 'gift', 'seed', 'fertiliser'], bonus: 0 };

export function createShop({ events = null, clock, profile, progression = null, npcs = null }) {
  const emit = (t, d) => events && events.emit(t, d);
  const priceOf = (shop, id) => {
    const it = ITEMS[id]; if (!it) return 0;
    let p = it.kind === 'dish' ? dishPrice(id) : it.price;
    if (shop.keeper && npcs) { const t = tierOf(npcs.friendship(shop.keeper).points); if (t >= 4) p *= 0.9; else if (t >= 3) p *= 0.95; }
    return Math.max(1, Math.round(p));
  };
  const unlockOf = (shop, it) => Math.max(1, (it.unlock || 1) - (shop.early || 0));

  const SH = {
    shops: SHOPS, crate: CRATE,
    isOpen(shopId, hour = clock.hour) {
      const s = SHOPS[shopId]; if (!s) return shopId === 'crate' && hasUnlock('shipping_crate', profile.level);
      if (s.needs && !hasUnlock(s.needs, profile.level)) return false;
      return hour >= s.hours[0] && hour < s.hours[1];
    },
    // today's shelf: fixed items + the day's rotation; items up to 3 levels ahead are shown locked (something to
    // look forward to); entries are sorted locked-last, then by price
    stock(shopId, day = clock.day) {
      const s = SHOPS[shopId]; if (!s) return [];
      const L = profile.level, out = new Map();
      const addId = (id, always = false) => { const it = getItem(id); if (!it || out.has(id)) return; const u = unlockOf(s, it); if (u > L + 3 && !always) return; out.set(id, { id, name: it.name, kind: it.kind, glyph: it.glyph, color: it.color, price: priceOf(s, id), unlock: u, locked: u > L, owned: it.stack === 1 && profile.owns(id), desc: it.desc }); };
      for (const id of s.sells || []) addId(id, true);                // the shop's own list: always shown (locked ones as goals)
      if (s.pool) {
        const pool = s.pool();
        if (s.count >= pool.length) pool.forEach((id) => addId(id));
        else {
          const r = makeRng(hashStr(`stock:${clock.seed}:${shopId}:${day}`));
          const open = pool.filter((id) => unlockOf(s, ITEMS[id]) <= L).sort((a, b) => ITEMS[a].price - ITEMS[b].price);
          open.slice(0, s.basics || 0).forEach((id) => addId(id));                                 // the cheapest few are always there
          const rest = open.slice(s.basics || 0); for (let i = rest.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [rest[i], rest[j]] = [rest[j], rest[i]]; }
          rest.slice(0, s.count - (s.basics || 0)).forEach((id) => addId(id));
          pool.filter((id) => { const u = unlockOf(s, ITEMS[id]); return u > L && u <= L + 3; }).slice(0, 3).forEach((id) => addId(id));
        }
      }
      return [...out.values()].sort((a, b) => a.locked - b.locked || a.price - b.price);
    },
    buy(shopId, itemId, n = 1, { ignoreHours = false } = {}) {
      const s = SHOPS[shopId]; n = Math.max(1, Math.floor(n));
      if (!s) return fail('no-shop');
      if (!ignoreHours && !SH.isOpen(shopId)) return fail('closed');
      const entry = SH.stock(shopId).find((e) => e.id === itemId);
      if (!entry) return fail('not-sold-here');
      if (entry.locked) return fail('locked', { unlock: entry.unlock });
      const it = ITEMS[itemId];
      if (it.stack === 1 && profile.owns(itemId)) return fail('owned');
      if (it.stack === 1) n = 1;
      const cost = entry.price * n;
      if (!profile.spend(cost, 'shop')) return fail('coins', { cost });
      profile.add(itemId, n, 1, 'shop');
      profile.stat('items_bought', n);
      emit('shop:bought', { shop: shopId, item: itemId, kind: it.kind, n, cost });
      return { ok: true, cost, n };
    },
    // what one item fetches; a shop that buys this kind pays its bonus, the crate pays the base price
    sellQuote(itemId, q = 1, shopId = 'crate') {
      const it = getItem(itemId); if (!it || !it.sell) return 0;
      const s = shopId === 'crate' ? CRATE : SHOPS[shopId]; if (!s || !s.buys.includes(it.kind)) return 0;
      return Math.round(sellPrice(itemId, q) * (1 + (s.bonus || 0)));
    },
    sell(itemId, n = 1, q = null, shopId = 'crate', { ignoreHours = false } = {}) {
      const it = getItem(itemId); n = Math.max(1, Math.floor(n));
      if (!it) return fail('unknown');
      if (!ignoreHours && !SH.isOpen(shopId)) return fail('closed');
      const s = shopId === 'crate' ? CRATE : SHOPS[shopId];
      if (!s || !s.buys.includes(it.kind) || !it.sell) return fail('not-bought-here');
      const qs = profile.remove(itemId, n, q, 'sell'); if (!qs) return fail('not-carried');
      const earned = qs.reduce((sum, qq) => sum + SH.sellQuote(itemId, qq, shopId), 0);
      profile.addCoins(earned, 'sell'); profile.stat('items_sold', n);
      emit('shop:sold', { shop: shopId, item: itemId, kind: it.kind, n, q: qs, earned });
      return { ok: true, earned, n };
    },
    services(shopId) { return (SHOPS[shopId] && SHOPS[shopId].services) || []; },
    buyService(shopId, serviceId) {
      const sv = SH.services(shopId).find((x) => x.id === serviceId); if (!sv) return fail('no-service');
      if (!SH.isOpen(shopId)) return fail('closed');
      if (!profile.spend(sv.price, 'service')) return fail('coins');
      emit('shop:service', { shop: shopId, service: serviceId, cost: sv.price });
      return { ok: true, cost: sv.price };
    },
  };
  return SH;
}
const fail = (reason, x = {}) => ({ ok: false, reason, ...x });
