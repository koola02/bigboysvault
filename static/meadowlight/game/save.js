// MEADOWLIGHT — the save system (Tutorial Part 16). One JSON document holds the whole game; it is versioned, migrated
// forward, and repaired on load (a bad save never crashes the game: what is valid is kept, the rest is reset and the
// repairs are listed). It is kept in two places: this browser (localStorage) and the server (per account); when both
// exist the newer one wins.
//
// The document (version 1):
// { v: 1, game: 'meadowlight', savedAt: <ms since 1970>,
//   profile:   { name, appearanceRef, level, xp, coins, energy, mood, buffs, tools, furniture, wardrobe, permits, books,
//                home, properties, achievements, records, settings, createdDay, lastPlayedDay, seq },
//   appearance: <character builder JSON>,  wardrobeOutfits: <saved outfits JSON>,
//   inventory: { slots: [{id, n, q}], bagSlots, storage: [{id, n, q}] },
//   garden:    { plots: { 'home:0': {crop, growth, ...} | null, ... } },
//   fishing:   { log: { species: {n, biggest, smallest, firstDay, spots} } },
//   cooking:   { known: [], heard: [], cooked: {} },
//   npcs:      { relations: { id: {points, met, request, ...} } },
//   quests:    { daily: {day, tasks, bonus}, story: {step, progress, done} },
//   achievements: { id: dayUnlocked },
//   home:      { building: <build customisation JSON>, placement: <build/placement.js serialize()> },
//   terrainPaint: <terrain paint edits JSON>,
//   world:     { day, minute, seed, dayLengthMin, weather } }

import { repairProfileData } from './profile.js';

export const CURRENT_VERSION = 1;
export const SAVE_KEY = 'meadowlight.save';
export const SERVER_URL = '/arcade/meadowlight/save';
const BLOB_LIMIT = 2 * 1024 * 1024;             // the largest a single external part may be (2 MB of JSON)

// ---------------------------------------------------------------- migrations: MIGRATIONS[n] turns version n into n+1
export const MIGRATIONS = {
  // version 0: the early prototype format { player: { name, coins, xp, items: {id: n} }, time: { day, hour } }
  0: (s) => {
    const p = s.player || {};
    const slots = Object.entries(p.items || {}).filter(([, n]) => Number.isFinite(n) && n > 0).map(([id, n]) => ({ id, n, q: 1 }));
    return {
      v: 1, game: 'meadowlight', savedAt: Number.isFinite(s.savedAt) ? s.savedAt : 0,
      profile: { name: p.name, xp: p.xp, coins: p.coins }, inventory: { slots, bagSlots: 0, storage: [] },
      world: { day: s.time && s.time.day, minute: s.time && Number.isFinite(s.time.hour) ? s.time.hour * 60 : 480 },
    };
  },
};
export function versionOf(raw) { return Number.isFinite(raw && raw.v) ? raw.v : (raw && raw.player ? 0 : CURRENT_VERSION); }
export function migrate(raw, report = []) {
  let s = raw, v = versionOf(raw);
  if (v > CURRENT_VERSION) { report.push(`save is from a newer version (${v}); loading what this version understands`); return { ...s, v: CURRENT_VERSION }; }
  while (v < CURRENT_VERSION) {
    const m = MIGRATIONS[v]; if (!m) { report.push(`no migration from version ${v}; starting the missing parts fresh`); break; }
    s = m(s); report.push(`migrated save from version ${v} to ${v + 1}`); v += 1;
  }
  return s;
}

// ---------------------------------------------------------------- parse, repair, validate
export function parse(input) {
  if (input == null) return null;
  if (typeof input === 'object') return input;
  if (typeof input !== 'string') return null;
  try { return JSON.parse(input); } catch { return null; }
}
const isObj = (x) => x && typeof x === 'object' && !Array.isArray(x);
function blob(x, what, report) {
  if (x == null) return null;
  if (typeof x !== 'object') { report.push(`${what}: not an object; dropped`); return null; }
  try { const n = JSON.stringify(x).length; if (n > BLOB_LIMIT) { report.push(`${what}: too large (${n} bytes); dropped`); return null; } } catch { report.push(`${what}: not serialisable; dropped`); return null; }
  return x;
}
// repair(raw) -> { save, report }: always returns a complete, valid version-1 document
export function repair(rawInput) {
  const report = [];
  let raw = parse(rawInput);
  if (!isObj(raw)) { report.push('save unreadable: starting fresh'); raw = {}; }
  try { raw = migrate(raw, report); } catch (e) { report.push('migration failed: ' + e.message); }
  const out = { v: CURRENT_VERSION, game: 'meadowlight', savedAt: Number.isFinite(raw.savedAt) ? raw.savedAt : 0 };
  // profile + inventory go through the profile repair together
  const inv = isObj(raw.inventory) ? raw.inventory : {};
  const pd = repairProfileData(isObj(raw.profile) ? { ...raw.profile, inventory: { slots: inv.slots, bagSlots: inv.bagSlots }, storage: inv.storage, achievements: isObj(raw.achievements) ? raw.achievements : raw.profile && raw.profile.achievements } : null, report);
  const { inventory, storage, achievements, ...profileRest } = pd;
  out.profile = profileRest;
  out.inventory = { slots: inventory.slots, bagSlots: inventory.bagSlots, storage };
  out.achievements = achievements;
  out.appearance = blob(raw.appearance, 'appearance', report);
  out.wardrobeOutfits = blob(raw.wardrobeOutfits, 'wardrobe outfits', report);
  out.home = isObj(raw.home) ? { building: blob(raw.home.building, 'home building', report), placement: blob(raw.home.placement, 'home placement', report) } : { building: null, placement: null };
  out.terrainPaint = blob(raw.terrainPaint, 'terrain paint', report);
  for (const k of ['garden', 'fishing', 'cooking', 'npcs', 'quests']) {
    if (raw[k] != null && !isObj(raw[k])) report.push(`${k}: not an object; reset`);
    out[k] = isObj(raw[k]) ? raw[k] : {};
  }
  const w = isObj(raw.world) ? raw.world : {};
  out.world = {
    day: Number.isFinite(w.day) && w.day >= 1 ? Math.floor(w.day) : 1,
    minute: Number.isFinite(w.minute) ? Math.max(0, Math.min(1439.99, w.minute)) : 480,
    seed: Number.isFinite(w.seed) ? w.seed : null,
    dayLengthMin: Number.isFinite(w.dayLengthMin) ? w.dayLengthMin : 24,
    weather: typeof w.weather === 'string' ? w.weather : null,
  };
  if (raw.world && (!Number.isFinite(raw.world.day) || raw.world.day < 1)) report.push('world day reset to 1');
  return { save: out, report };
}
// a quick check without repairing: is this a document we wrote?
export function looksValid(x) { const s = parse(x); return isObj(s) && s.game === 'meadowlight' && Number.isFinite(s.v) && isObj(s.profile); }

// ---------------------------------------------------------------- local storage
export function saveLocal(save, storage = globalThis.localStorage) {
  if (!storage) return { ok: false, reason: 'no-storage' };
  try { storage.setItem(SAVE_KEY, JSON.stringify(save)); return { ok: true }; } catch (e) { return { ok: false, reason: e && e.name === 'QuotaExceededError' ? 'quota' : 'error', error: String(e) }; }
}
export function loadLocal(storage = globalThis.localStorage) {
  if (!storage) return null;
  let txt = null; try { txt = storage.getItem(SAVE_KEY); } catch { return null; }
  if (!txt) return null;
  return repair(txt);
}
export function clearLocal(storage = globalThis.localStorage) { try { storage && storage.removeItem(SAVE_KEY); } catch { /* nothing to clear */ } }

// ---------------------------------------------------------------- the server (POST stores, GET returns { save })
export async function saveServer(save, fetchFn = globalThis.fetch) {
  if (!fetchFn) return { ok: false, reason: 'no-fetch' };
  try {
    const r = await fetchFn(SERVER_URL, { method: 'POST', headers: { 'Content-Type': 'application/json' }, credentials: 'same-origin', body: JSON.stringify(save) });
    return { ok: !!r.ok, status: r.status };
  } catch (e) { return { ok: false, reason: 'network', error: String(e) }; }
}
export async function loadServer(fetchFn = globalThis.fetch) {
  if (!fetchFn) return null;
  try {
    const r = await fetchFn(SERVER_URL, { method: 'GET', credentials: 'same-origin', headers: { Accept: 'application/json' } });
    if (!r.ok) return null;
    const body = await r.json();
    if (!body || body.save == null) return null;
    return repair(body.save);
  } catch { return null; }
}
// both places: the newer save wins (savedAt). Returns { save, report, source, other } (save null = no save anywhere)
export async function loadBest({ storage = globalThis.localStorage, fetchFn = globalThis.fetch } = {}) {
  const local = loadLocal(storage);
  const server = await loadServer(fetchFn);
  if (!local && !server) return { save: null, report: [], source: null };
  if (local && !server) return { ...local, source: 'local', other: null };
  if (server && !local) return { ...server, source: 'server', other: null };
  const useServer = (server.save.savedAt || 0) > (local.save.savedAt || 0);
  return useServer ? { ...server, source: 'server', other: 'local' } : { ...local, source: 'local', other: 'server' };
}
