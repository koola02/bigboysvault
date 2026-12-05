// MEADOWLIGHT — the player profile and inventory (Tutorial Part 11.3).
//
// The profile is the player's story so far: name, look (a reference to the character builder's appearance), level,
// experience, coins, energy and mood, what they carry, what they own at home, their records and settings.
//
// Where things go when the player gets them:
//   ordinary items   -> the inventory (stacks of {id, n, q}; q = quality stars 1-3 for crops, flowers and fish)
//                       and, when the inventory is full, the home chest (`storage`). Nothing is ever lost.
//   tools            -> `tools` (no slots used; the best tier of each tool is used automatically)
//   furniture        -> `furniture` {catalogId: count}: the home furniture box the placement editor reads
//   clothing         -> `wardrobe` [catalogId]: owned garments for the character editor
//   bags             -> used at once: +6 inventory slots each
//   permits, books   -> `permits` / `books` (books teach recipes at once, see cooking.js)
//
// Events: 'inventory:changed' {id, n, q, reason}, 'item:got' {id, n, q, source, toStorage}, 'coins:changed'
// {delta, coins, reason}, 'item:eaten' {id, buff}, 'area:entered' {area, first}, 'place:visited' {place, first}.

import { ITEMS, getItem, sellPrice, KINDS } from './items.js';
import { slotsForLevel, START_COINS, levelFromXp } from './progression.js';

export const DEFAULT_SETTINGS = { music: 0.7, sfx: 0.8, quality: 'medium', dayLengthMin: 24, hints: true, reduceMotion: false, cameraSensitivity: 1, textSize: 1 };
const NO_SLOT_KINDS = ['tool', 'furniture', 'clothing', 'bag', 'permit', 'book'];
const QUALITY_KINDS = ['crop', 'flower', 'fish'];
export const SORTS = ['kind', 'name', 'value', 'recent', 'amount'];

export function newProfileData(name = 'Friend') {
  return {
    name: String(name).slice(0, 24) || 'Friend', appearanceRef: null, level: 1, xp: 0, coins: START_COINS, energy: 100, mood: 70,
    buffs: [], inventory: { slots: [], bagSlots: 0 }, storage: [],
    tools: ['can_1', 'hoe', 'rod_1'], furniture: {}, wardrobe: [], permits: [], books: [],
    home: { plot: 'home', customisations: {} }, properties: [{ plot: 'home', kind: 'home', since: 1 }],
    achievements: {}, records: { plantsGrown: {}, stats: {}, areasVisited: [], placesVisited: [], collection: {}, titles: [], activeTitle: null, cosmetics: [] },
    settings: { ...DEFAULT_SETTINGS }, createdDay: 1, lastPlayedDay: 1, seq: 0,
  };
}

export function createProfile({ events = null, data = null } = {}) {
  let d = data || newProfileData();
  const emit = (t, x) => events && events.emit(t, x);
  const P = {
    data: d,
    // simple fields (read/write through)
    get name() { return d.name; }, set name(v) { d.name = String(v || '').slice(0, 24) || d.name; },
    get level() { return d.level; }, set level(v) { d.level = v; },
    get xp() { return d.xp; }, set xp(v) { d.xp = v; },
    get coins() { return d.coins; },
    get energy() { return d.energy; }, get mood() { return d.mood; },
    get settings() { return d.settings; }, get records() { return d.records; }, get achievements() { return d.achievements; },
    get tools() { return d.tools; }, get furniture() { return d.furniture; }, get wardrobe() { return d.wardrobe; },
    get home() { return d.home; }, get storage() { return d.storage; },
    get capacity() { return slotsForLevel(d.level) + d.inventory.bagSlots; },

    // ------------------------------------------------------------ coins
    addCoins(n, reason = '') { n = Math.round(n); if (!n) return d.coins; d.coins = Math.max(0, d.coins + n); if (n > 0) stat('coins_earned', n); emit('coins:changed', { delta: n, coins: d.coins, reason }); return d.coins; },
    canAfford(n) { return d.coins >= n; },
    spend(n, reason = '') { n = Math.round(n); if (n < 0 || d.coins < n) return false; d.coins -= n; stat('coins_spent', n); emit('coins:changed', { delta: -n, coins: d.coins, reason }); return true; },

    // ------------------------------------------------------------ energy, mood, buffs
    changeEnergy(n) { d.energy = clamp(d.energy + n, 0, 100); return d.energy; },
    changeMood(n) { d.mood = clamp(d.mood + n, 0, 100); return d.mood; },
    addBuff(kind, mins, now) { d.buffs = d.buffs.filter((b) => b.kind !== kind); d.buffs.push({ kind, until: now + mins }); },
    hasBuff(kind, now) { return d.buffs.some((b) => b.kind === kind && b.until > now); },
    activeBuffs(now) { d.buffs = d.buffs.filter((b) => b.until > now); return d.buffs.map((b) => ({ ...b, minsLeft: Math.round(b.until - now) })); },
    eat(id, now = 0) {
      const it = getItem(id); if (!it || it.kind !== 'dish' || !P.remove(id, 1)) return null;
      const b = it.buff || {};
      P.changeEnergy(b.energy || 0); P.changeMood(b.mood || 0);
      if (b.effect) P.addBuff(b.effect, b.mins || 60, now);
      stat('dishes_eaten', 1);
      emit('item:eaten', { id, buff: b }); return b;
    },

    // ------------------------------------------------------------ inventory
    // add(id, n, q, source): returns { added, toStorage } (furniture/clothing/tools/... go to their own places)
    add(id, n = 1, q = 1, source = '') {
      const it = getItem(id); n = Math.floor(n); if (!it || n <= 0) return { added: 0, toStorage: 0 };
      q = QUALITY_KINDS.includes(it.kind) ? clamp(Math.round(q) || 1, 1, 3) : 1;
      let toStorage = 0;
      if (it.kind === 'furniture') d.furniture[it.ref] = (d.furniture[it.ref] || 0) + n;
      else if (it.kind === 'clothing') { if (!d.wardrobe.includes(it.ref)) d.wardrobe.push(it.ref); }
      else if (it.kind === 'tool') { if (!d.tools.includes(id)) d.tools.push(id); }
      else if (it.kind === 'bag') d.inventory.bagSlots += (it.slots || 6) * n;
      else if (it.kind === 'permit') { if (!d.permits.includes(id)) d.permits.push(id); }
      else if (it.kind === 'book') { if (!d.books.includes(id)) d.books.push(id); }
      else {
        let left = n;
        for (const s of d.inventory.slots) { if (!left) break; if (s.id === id && s.q === q && s.n < it.stack) { const k = Math.min(left, it.stack - s.n); s.n += k; left -= k; s.t = ++d.seq; } }
        while (left > 0 && d.inventory.slots.length < P.capacity) { const k = Math.min(left, it.stack); d.inventory.slots.push({ id, n: k, q, t: ++d.seq }); left -= k; }
        if (left > 0) { toStorage = left; addTo(d.storage, id, left, q); emit('storage:overflow', { id, n: left, q }); }
      }
      if (it.kind === 'collectible' || it.foraged) { const c = d.records.collection; const first = !c[id]; c[id] = (c[id] || 0) + n; if (first) emit('collection:new', { id }); }
      emit('item:got', { id, n, q, source, toStorage, kind: it.kind });
      emit('inventory:changed', { id, n, q, reason: source || 'add' });
      return { added: n, toStorage };
    },
    // count(id, q?) counts carried items (all qualities when q is null)
    count(id, q = null) { let c = 0; for (const s of d.inventory.slots) if (s.id === id && (q == null || s.q === q)) c += s.n; return c; },
    countTag(tag) { let c = 0; for (const s of d.inventory.slots) { const it = getItem(s.id); if (it && (s.id === tag || it.tags.includes(tag))) c += s.n; } return c; },
    has(id, n = 1, q = null) { return P.count(id, q) >= n; },
    owns(id) { const it = getItem(id); if (!it) return false; if (it.kind === 'tool') return d.tools.includes(id); if (it.kind === 'furniture') return (d.furniture[it.ref] || 0) > 0; if (it.kind === 'clothing') return d.wardrobe.includes(it.ref); if (it.kind === 'permit') return d.permits.includes(id); if (it.kind === 'book') return d.books.includes(id); return P.count(id) > 0; },
    // remove(id, n, q?): all or nothing; with q null the lowest quality goes first. Returns the qualities removed
    // as an array (truthy) or null when there are not enough.
    remove(id, n = 1, q = null, reason = 'remove') {
      if (P.count(id, q) < n) return null;
      const taken = []; let left = n;
      const order = d.inventory.slots.filter((s) => s.id === id && (q == null || s.q === q)).sort((a, b) => a.q - b.q);
      for (const s of order) { const k = Math.min(left, s.n); s.n -= k; left -= k; for (let i = 0; i < k; i++) taken.push(s.q); if (!left) break; }
      d.inventory.slots = d.inventory.slots.filter((s) => s.n > 0);
      emit('inventory:changed', { id, n: -n, q, reason });
      return taken;
    },
    // takeTag(tag, n): remove n items carrying a tag (cooking with "any fish"); prefers the least valuable
    takeTag(tag, n = 1) {
      const cands = d.inventory.slots.filter((s) => { const it = getItem(s.id); return it && (s.id === tag || it.tags.includes(tag)); })
        .sort((a, b) => sellPrice(a.id, a.q) - sellPrice(b.id, b.q));
      if (cands.reduce((s, x) => s + x.n, 0) < n) return null;
      const taken = []; let left = n;
      for (const s of cands) { const k = Math.min(left, s.n); s.n -= k; left -= k; for (let i = 0; i < k; i++) taken.push({ id: s.id, q: s.q }); if (!left) break; }
      d.inventory.slots = d.inventory.slots.filter((s) => s.n > 0);
      emit('inventory:changed', { id: tag, n: -n, reason: 'tag' });
      return taken;
    },
    usedSlots() { return d.inventory.slots.length; },
    freeSlots() { return Math.max(0, P.capacity - d.inventory.slots.length); },
    // list({ kind, tag, text, sort }) -> [{ id, n, q, item, value }] for the inventory screen
    list({ kind = null, tag = null, text = '', sort = null, from = 'inventory' } = {}) {
      const src = from === 'storage' ? d.storage : d.inventory.slots;
      const t = String(text || '').toLowerCase();
      let out = src.map((s) => ({ ...s, item: getItem(s.id), value: sellPrice(s.id, s.q) * s.n })).filter((x) => x.item &&
        (!kind || (Array.isArray(kind) ? kind.includes(x.item.kind) : x.item.kind === kind)) && (!tag || x.item.tags.includes(tag)) &&
        (!t || x.item.name.toLowerCase().includes(t)));
      if (sort) out = sortStacks(out, sort);
      return out;
    },
    sort(by = 'kind') { d.inventory.slots = sortStacks(d.inventory.slots.map((s) => ({ ...s, item: getItem(s.id) })), by).map(({ item, ...s }) => s); emit('inventory:changed', { reason: 'sort' }); },
    // tidy: merge partial stacks of the same item and quality
    tidy() {
      const merged = []; for (const s of d.inventory.slots) addTo(merged, s.id, s.n, s.q, getItem(s.id).stack);
      d.inventory.slots = merged.slice(0, P.capacity); for (const s of merged.slice(P.capacity)) addTo(d.storage, s.id, s.n, s.q);
    },
    // move between the inventory and the home chest
    toStorage(id, n = 1, q = null) { const qs = P.remove(id, n, q, 'store'); if (!qs) return false; for (const qq of qs) addTo(d.storage, id, 1, qq); return true; },
    fromStorage(id, n = 1, q = 1) {
      const s = d.storage.find((x) => x.id === id && x.q === q); if (!s || s.n < n) return false;
      s.n -= n; d.storage = d.storage.filter((x) => x.n > 0);
      const r = P.add(id, n, q, 'chest'); return r.added === n;
    },

    // ------------------------------------------------------------ places and records
    visitArea(areaId) { const v = d.records.areasVisited; const first = !v.includes(areaId); if (first) v.push(areaId); emit('area:entered', { area: areaId, first }); return first; },
    visitPlace(placeId, extra = {}) { const v = d.records.placesVisited; const first = !v.includes(placeId); if (first) v.push(placeId); emit('place:visited', { place: placeId, first, ...extra }); return first; },
    stat, statValue: (k) => d.records.stats[k] || 0,
    setTitle(id) { if (id == null || d.records.titles.includes(id)) d.records.activeTitle = id; },
    setAppearanceRef(ref) { d.appearanceRef = ref; },

    serialize() { return JSON.parse(JSON.stringify(d)); },
    // replace all data (load / new game); `nd` must already be repaired (repairProfileData)
    load(nd) { d = nd; P.data = nd; },
  };
  function stat(key, n = 1) { const s = d.records.stats; s[key] = (s[key] || 0) + n; return s[key]; }
  return P;
}

function addTo(list, id, n, q, stack = Infinity) {
  let left = n;
  for (const s of list) { if (!left) break; if (s.id === id && s.q === q && s.n < stack) { const k = Math.min(left, stack - s.n); s.n += k; left -= k; } }
  while (left > 0) { const k = Math.min(left, stack); list.push({ id, n: k, q }); left -= k; }
}
function sortStacks(list, by) {
  const ko = (k) => KINDS.indexOf(k);
  const cmp = {
    kind: (a, b) => ko(a.item.kind) - ko(b.item.kind) || a.item.name.localeCompare(b.item.name) || b.q - a.q,
    name: (a, b) => a.item.name.localeCompare(b.item.name) || b.q - a.q,
    value: (a, b) => sellPrice(b.id, b.q) - sellPrice(a.id, a.q),
    recent: (a, b) => (b.t || 0) - (a.t || 0),
    amount: (a, b) => b.n - a.n,
  }[by] || (() => 0);
  return [...list].sort(cmp);
}
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

// ---------------------------------------------------------------- repair (used by save.js): keep what is valid
export function repairProfileData(raw, report = []) {
  const base = newProfileData();
  if (!raw || typeof raw !== 'object') { report.push('profile missing: new profile'); return base; }
  const out = base;
  const num = (v, def, lo, hi) => (Number.isFinite(v) ? clamp(v, lo, hi) : (report.push(`profile value reset (${def})`), def));
  if (typeof raw.name === 'string' && raw.name.trim()) out.name = raw.name.slice(0, 24);
  out.appearanceRef = raw.appearanceRef ?? null;
  out.xp = num(raw.xp, 0, 0, 1e9); out.level = levelFromXp(out.xp);
  if (raw.level !== out.level) report.push('profile level re-derived from experience');
  out.coins = Math.round(num(raw.coins, START_COINS, 0, 1e10));
  out.energy = num(raw.energy, 100, 0, 100); out.mood = num(raw.mood, 70, 0, 100);
  if (Array.isArray(raw.buffs)) out.buffs = raw.buffs.filter((b) => b && typeof b.kind === 'string' && Number.isFinite(b.until));
  const fixStacks = (arr, where) => (Array.isArray(arr) ? arr : []).filter((s) => {
    const ok = s && ITEMS[s.id] && Number.isFinite(s.n) && s.n > 0;
    if (!ok) report.push(`${where}: dropped an unknown or broken stack (${s && s.id})`);
    return ok;
  }).map((s) => ({ id: s.id, n: Math.floor(s.n), q: clamp(Math.round(s.q) || 1, 1, 3), t: s.t || 0 }));
  const inv = raw.inventory || {};
  out.inventory = { slots: fixStacks(inv.slots, 'inventory'), bagSlots: Number.isFinite(inv.bagSlots) ? clamp(inv.bagSlots, 0, 18) : 0 };
  out.storage = fixStacks(raw.storage, 'storage');
  const strList = (a) => (Array.isArray(a) ? a.filter((x) => typeof x === 'string') : []);
  out.tools = [...new Set(['can_1', 'hoe', 'rod_1', ...strList(raw.tools).filter((t) => ITEMS[t] && ITEMS[t].kind === 'tool')])];
  out.furniture = {}; if (raw.furniture && typeof raw.furniture === 'object') for (const [k, v] of Object.entries(raw.furniture)) if (Number.isFinite(v) && v > 0) out.furniture[k] = Math.floor(v);
  out.wardrobe = strList(raw.wardrobe); out.permits = strList(raw.permits); out.books = strList(raw.books);
  if (raw.home && typeof raw.home === 'object') out.home = { plot: typeof raw.home.plot === 'string' ? raw.home.plot : 'home', customisations: raw.home.customisations && typeof raw.home.customisations === 'object' ? raw.home.customisations : {} };
  if (Array.isArray(raw.properties)) out.properties = raw.properties.filter((p) => p && typeof p.plot === 'string');
  if (!out.properties.length) out.properties = [{ plot: 'home', kind: 'home', since: 1 }];
  if (raw.achievements && typeof raw.achievements === 'object') for (const [k, v] of Object.entries(raw.achievements)) if (Number.isFinite(v)) out.achievements[k] = v;
  const r = raw.records || {};
  const numMap = (m) => { const o = {}; if (m && typeof m === 'object') for (const [k, v] of Object.entries(m)) if (Number.isFinite(v)) o[k] = v; return o; };
  out.records = { plantsGrown: numMap(r.plantsGrown), stats: numMap(r.stats), areasVisited: strList(r.areasVisited), placesVisited: strList(r.placesVisited), collection: numMap(r.collection), titles: strList(r.titles), activeTitle: typeof r.activeTitle === 'string' ? r.activeTitle : null, cosmetics: strList(r.cosmetics) };
  out.settings = { ...DEFAULT_SETTINGS };
  if (raw.settings && typeof raw.settings === 'object') for (const k of Object.keys(DEFAULT_SETTINGS)) if (typeof raw.settings[k] === typeof DEFAULT_SETTINGS[k]) out.settings[k] = raw.settings[k];
  // volumes per channel (music, ambience, sfx, ui: 0..1) are kept too
  if (raw.settings && raw.settings.volumes && typeof raw.settings.volumes === 'object') { const v = {}; for (const k of ['music', 'ambience', 'sfx', 'ui']) if (Number.isFinite(raw.settings.volumes[k])) v[k] = Math.max(0, Math.min(1, raw.settings.volumes[k])); out.settings.volumes = v; }
  out.createdDay = Number.isFinite(raw.createdDay) ? raw.createdDay : 1; out.lastPlayedDay = Number.isFinite(raw.lastPlayedDay) ? raw.lastPlayedDay : 1;
  out.seq = Number.isFinite(raw.seq) ? raw.seq : 0;
  return out;
}
