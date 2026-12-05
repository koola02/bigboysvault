// MEADOWLIGHT — fishing (Tutorial Part 11.6). Five spots from the world plan (FISHING), four kinds of water, 33 species.
// What bites depends on the water, the spot, the part of the day and the weather; the rod changes how quickly fish
// bite, how often rare ones come and how much strain the line takes.
//
// One catch, step by step (the UI drives it, this module keeps the rules):
//   1 cast      const c = fishing.cast('dock')               -> { biteAt, window, fish, size, tension params ... }
//   2 wait      the float bobs; at c.biteAt seconds it dips   (show the "!" for c.window seconds)
//   3 hook      fishing.hook(c, secondsSinceCast)            -> { ok, state: 'hooked' | 'missed' }
//   4 reel      each frame: fishing.reel(c, { dt, holding }) -> { state, progress, tension, pulling }
//               holding the button reels in and raises the line tension; when the fish pulls (bursts), tension
//               rises fast; let go to ease the line. Tension at the limit snaps the line; a slack line for too long
//               lets the fish swim away. Progress 1 = landed.
//   5 land      fishing.land(c) -> { item, size, q, first, record, xp }   (into the inventory and the fish log)
//
// startCast(spot, rod, rng, env) is also exported as a pure function (no profile) for tests and previews.

import { FISHING } from '../world/layout.js';
import { FISH, RARITY } from './items.js';
import { partOfDay } from './clock.js';
import { spotOpen, XP } from './progression.js';
import { rng as makeRng, hashStr } from '../core/noise.js';

export const SPOTS = FISHING.map((s) => ({ ...s }));
export const WATERS = ['lake', 'river', 'sea', 'pond'];
// rods: bite = multiplier on waiting time; rarity = multipliers on the chance of each rarity; tolerance = how much
// tension the line takes; reel = reel speed bonus; window = seconds to strike after the bite
export const RODS = {
  rod_1: { tier: 1, bite: 1.0, rarity: { common: 1, uncommon: 1, rare: 0.7, legendary: 0.35 }, tolerance: 1.0, reel: 0, window: 1.5 },
  rod_2: { tier: 2, bite: 0.8, rarity: { common: 1, uncommon: 1.2, rare: 1.2, legendary: 0.8 }, tolerance: 1.15, reel: 0.03, window: 1.8 },
  rod_3: { tier: 3, bite: 0.62, rarity: { common: 1, uncommon: 1.35, rare: 1.8, legendary: 1.6 }, tolerance: 1.3, reel: 0.06, window: 2.1 },
};

const timesOk = (f, part) => f.times === 'any' || f.times.includes(part);
const weatherOk = (f, w) => f.weather === 'any' || f.weather.includes(w);
const spotOk = (f, spot) => f.water === spot.water && (!f.spots || f.spots.includes(spot.id));
const getSpot = (spot) => (typeof spot === 'string' ? SPOTS.find((s) => s.id === spot) : spot);
const getRod = (rod) => (typeof rod === 'string' ? RODS[rod] : rod) || RODS.rod_1;

// the fish table of a spot right now: [{ id, weight, rarity }]; luck raises rare and legendary weights by 30%
export function fishTable(spot, rod = 'rod_1', { hour = 12, weather = 'sunny', luck = false } = {}) {
  const sp = getSpot(spot), r = getRod(rod), part = partOfDay(hour);
  if (!sp) return [];
  const avail = Object.entries(FISH).filter(([, f]) => spotOk(f, sp) && timesOk(f, part) && weatherOk(f, weather));
  const perRarity = {}; for (const [, f] of avail) perRarity[f.rarity] = (perRarity[f.rarity] || 0) + 1;
  return avail.map(([id, f]) => {
    let w = RARITY[f.rarity].weight / perRarity[f.rarity] * (r.rarity[f.rarity] || 1);
    if (luck && (f.rarity === 'rare' || f.rarity === 'legendary')) w *= 1.3;
    return { id, weight: w, rarity: f.rarity };
  });
}

// a cast: everything about this catch is decided now (from the seeded rng), so it can be replayed exactly
export function startCast(spot, rod = 'rod_1', rng = Math.random, env = {}) {
  const sp = getSpot(spot), r = getRod(rod);
  if (!sp) return null;
  const table = fishTable(sp, r, env);
  if (!table.length) return null;
  const tot = table.reduce((s, x) => s + x.weight, 0); let pick = rng() * tot, fishId = table[table.length - 1].id;
  for (const x of table) { pick -= x.weight; if (pick < 0) { fishId = x.id; break; } }
  const f = FISH[fishId];
  const sizeFrac = Math.pow(rng(), 1.6);                                   // big ones are rarer
  const size = Math.round((f.size[0] + (f.size[1] - f.size[0]) * sizeFrac) * 10) / 10;
  const biteAt = (3 + rng() * 7) * r.bite * (env.weather === 'rain' ? 0.85 : 1) * (f.rarity === 'legendary' ? 1.3 : 1);
  const window = Math.max(0.9, r.window - f.diff * 0.1);
  // the fish's fight: bursts of pulling at seeded moments (style shapes their rhythm)
  const st = { calm: [3.2, 0.7, 0.8], darter: [1.6, 0.6, 1.0], sinker: [2.6, 1.4, 0.75], jumper: [2.2, 0.5, 1.3] }[f.style] || [2.5, 0.8, 1];
  const bursts = []; let t = 0.8 + rng() * 1.2;
  while (t < 90) { const dur = st[1] * (0.7 + rng() * 0.6) * (0.85 + f.diff * 0.1); bursts.push([t, t + dur]); t += dur + st[0] * (0.6 + rng() * 0.8) / (0.8 + f.diff * 0.1); }
  const tension = {
    pull: (0.5 + f.diff * 0.2) * st[2],                                  // tension rise per second while reeling into a burst
    strain: 0.08 + f.diff * 0.045,                                       // rise per second while reeling a calm fish
    ease: 0.9,                                                           // fall per second with the button released
    reelRate: 0.2 + r.reel - f.diff * 0.014,                             // progress per second while reeling
    slackLoss: 0.03 + f.diff * 0.014,                                    // progress lost per second of slack line
    max: r.tolerance * (env.focus ? 1.1 : 1),                            // the line snaps at this tension
    bursts,
  };
  return { spot: sp.id, water: sp.water, rod: Object.keys(RODS).find((k) => RODS[k] === r) || 'rod_1', fish: fishId, rarity: f.rarity, size, sizeFrac, diff: f.diff, style: f.style, biteAt, window, tension, state: 'waiting', t: 0, progress: 0.2, line: 0, pulling: false };
}

// strike: in time if within [biteAt, biteAt + window]
export function hookCast(cast, tSinceCast) {
  if (!cast || cast.state !== 'waiting') return { ok: false, state: cast ? cast.state : 'none' };
  if (tSinceCast < cast.biteAt) { cast.state = 'missed'; return { ok: false, state: 'missed', reason: 'early' }; }
  if (tSinceCast > cast.biteAt + cast.window) { cast.state = 'missed'; return { ok: false, state: 'missed', reason: 'late' }; }
  cast.state = 'hooked'; cast.t = 0; return { ok: true, state: 'hooked' };
}

// one step of the reeling minigame. input: { dt (seconds), holding (bool) }
export function reelCast(cast, { dt = 1 / 60, holding = false } = {}) {
  if (!cast || (cast.state !== 'hooked' && cast.state !== 'reeling')) return { state: cast ? cast.state : 'none', progress: cast ? cast.progress : 0, tension: cast ? cast.line : 0, pulling: false };
  cast.state = 'reeling';
  const T = cast.tension; dt = Math.min(0.1, Math.max(0, dt));
  cast.t += dt;
  cast.pulling = T.bursts.some(([a, b]) => cast.t >= a && cast.t < b);
  if (holding) {
    cast.progress += T.reelRate * dt * (cast.pulling ? 0.3 : 1);
    cast.line += (cast.pulling ? T.pull : T.strain) * dt;
    cast.slack = 0;
  } else {
    cast.line = Math.max(0, cast.line - T.ease * dt);
    cast.progress -= T.slackLoss * dt * (cast.pulling ? 2 : 1);
    cast.slack = (cast.slack || 0) + dt;
  }
  let reason = null;
  if (cast.line >= T.max) { cast.state = 'escaped'; reason = 'snap'; }
  else if (cast.progress <= 0) { cast.state = 'escaped'; reason = 'slack'; }
  else if (cast.progress >= 1) { cast.progress = 1; cast.state = 'caught'; }
  return { state: cast.state, progress: Math.max(0, cast.progress), tension: cast.line / T.max, pulling: cast.pulling, reason };
}

// size quality: the top fifth of a species' size range is 3 stars, the middle 2, the small end 1
export const fishStars = (sizeFrac) => (sizeFrac >= 0.8 ? 3 : sizeFrac >= 0.45 ? 2 : 1);

export function createFishing({ events = null, clock, profile, progression = null, rng = Math.random }) {
  const emit = (t, d) => events && events.emit(t, d);
  const log = {};                          // species -> { n, biggest, smallest, firstDay, spots: [] }
  const F = {
    spots: SPOTS, rods: RODS, log,
    isOpen: (spotId) => spotOpen(spotId, profile.level),
    bestRod() { let best = 'rod_1'; for (const t of profile.tools) if (RODS[t] && RODS[t].tier > RODS[best].tier) best = t; return best; },
    env() { return { hour: clock.hour, weather: clock.weather, luck: profile.hasBuff('luck', clock.total), focus: profile.hasBuff('focus', clock.total) }; },
    // what could bite here now (for the UI's "you might catch" card: only species already in the log are named)
    preview(spotId) {
      const t = fishTable(spotId, F.bestRod(), F.env()); const tot = t.reduce((s, x) => s + x.weight, 0);
      return t.map((x) => ({ id: x.id, rarity: x.rarity, chance: x.weight / tot, known: !!log[x.id], name: log[x.id] ? FISH[x.id].name : '???' }));
    },
    cast(spotId, rodId = null) {
      const sp = getSpot(spotId); if (!sp) return null;
      if (!F.isOpen(sp.id)) return null;
      const c = startCast(sp, rodId || F.bestRod(), rng, F.env());
      if (c) { profile.changeEnergy(-1); emit('fish:cast', { spot: sp.id }); }
      return c;
    },
    hook(cast, t) { const r = hookCast(cast, t); if (!r.ok) emit('fish:missed', { spot: cast && cast.spot, reason: r.reason }); return r; },
    reel(cast, input) {
      const r = reelCast(cast, input);
      if (r.state === 'escaped' && !cast.reported) { cast.reported = true; profile.stat('fish_escaped', 1); emit('fish:escaped', { spot: cast.spot, fish: cast.fish, reason: r.reason }); }
      return r;
    },
    land(cast) {
      if (!cast || cast.state !== 'caught' || cast.landed) return { ok: false, reason: 'not-caught' };
      cast.landed = true;
      const f = FISH[cast.fish], q = fishStars(cast.sizeFrac);
      const e = log[cast.fish], first = !e;
      const record = !!e && cast.size > e.biggest;
      if (!e) log[cast.fish] = { n: 0, biggest: 0, smallest: cast.size, firstDay: clock.day, spots: [] };
      const L = log[cast.fish]; L.n++; L.biggest = Math.max(L.biggest, cast.size); L.smallest = Math.min(L.smallest, cast.size);
      if (!L.spots.includes(cast.spot)) L.spots.push(cast.spot);
      const res = profile.add(cast.fish, 1, q, 'fishing');
      profile.stat('fish_caught', 1); if (first) profile.stat('fish_species', 1);
      profile.stat('fish_' + f.rarity, 1);
      if (clock.weather === 'rain') profile.stat('fish_in_rain', 1);
      if (partOfDay(clock.hour) === 'night') profile.stat('fish_at_night', 1);
      const xp = progression ? progression.gain(RARITY[f.rarity].xp + (first ? XP.fishBonusFirst : 0) + (record ? XP.fishRecord : 0), 'fish') : 0;
      const out = { ok: true, item: cast.fish, name: f.name, rarity: f.rarity, size: cast.size, q, first, record, xp, toStorage: res.toStorage, spot: cast.spot, water: cast.water };
      emit('fish:caught', { species: cast.fish, name: f.name, size: cast.size, q, spot: cast.spot, water: cast.water, rarity: f.rarity, first, record, weather: clock.weather, part: partOfDay(clock.hour) });
      return out;
    },
    // how complete the fish book is, per water and overall
    completion() {
      const out = { total: 0, caught: 0, waters: {} };
      for (const [id, f] of Object.entries(FISH)) {
        const w = out.waters[f.water] || (out.waters[f.water] = { total: 0, caught: 0 });
        w.total++; out.total++; if (log[id]) { w.caught++; out.caught++; }
      }
      return out;
    },
    serialize() { return { log: JSON.parse(JSON.stringify(log)) }; },
    restore(saved, report = []) {
      for (const k of Object.keys(log)) delete log[k];
      const l = saved && saved.log; if (!l || typeof l !== 'object') return;
      for (const [id, e] of Object.entries(l)) {
        if (!FISH[id] || !e || !Number.isFinite(e.n) || e.n < 1) { report.push(`fish log: dropped entry ${id}`); continue; }
        log[id] = { n: Math.floor(e.n), biggest: +e.biggest || 0, smallest: +e.smallest || +e.biggest || 0, firstDay: +e.firstDay || 1, spots: Array.isArray(e.spots) ? e.spots.filter((s) => typeof s === 'string') : [] };
      }
    },
  };
  return F;
}

// a deterministic rng for a cast, if the UI wants replays: castRng(seed, day, n)
export const castRng = (seed, day, n) => makeRng(hashStr(`cast:${seed}:${day}:${n}`));

