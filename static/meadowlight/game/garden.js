// MEADOWLIGHT — gardening (Tutorial Part 11.5). Two beds from the world plan (GARDEN_BEDS): the player's own garden
// behind the house and the community garden in the Flower Meadow. Each bed is a grid of plots.
//
// The rules, in one paragraph: plant a seed (needs the hoe, which every player has), water it once each game day (rain
// does it for you), and it grows through four stages: 0 seed, 1 sprout, 2 growing, 3 ripe. Watering keeps the soil
// moist for 24 game hours and the plant grows while the soil is moist, so a crop of N days is ripe N days after
// planting if it is watered at about the same time each day. Two dry days in a row and the plant wilts: it stops growing until it is watered again (it never
// dies; it just loses a quality star). Harvest gives 1-3 star produce: good care, compost, the bed light the crop
// likes, its favourite weather and the "green thumb" dish buff all raise the stars. Some crops regrow after picking.
// Flowers can be cut for bouquets and gifts or left blooming as decoration, and they never fade.
//
// API: createGarden({ events, clock, profile, progression, rng })
//   .list(bedId?) -> plot views; .plot(id); .plant(id, seedId); .water(id); .fertilise(id, fertId); .harvest(id);
//   .setDecorative(id, on); .clear(id); .tick(gameMinutes); .newDay(day); .beauty(); .serialize(); .restore(state)
// Events: garden:planted, garden:watered, garden:fertilised, garden:ripe, garden:wilted, garden:harvested, garden:cleared

import { GARDEN_BEDS } from '../world/layout.js';
import { CROPS, ITEMS, getItem } from './items.js';
import { gardenPlotsOpen, XP } from './progression.js';
import { weatherOn, MIN_PER_DAY } from './clock.js';

// the light each bed gets (a crop that likes it grows better quality): home is open and sunny, the community garden
// sits between blossom trees and gets dappled shade
export const BED_LIGHT = { home: 'sun', community: 'shade' };
export const STAGES = ['Seed', 'Sprout', 'Growing', 'Ripe'];
const STAGE_AT = [0, 0.15, 0.5, 1];               // growth fraction where each stage starts

// plot positions inside a bed: a tidy grid of 4 columns with 0.5 m paths between plots
export function bedPlots(bed) {
  const cols = 4, rows = Math.ceil(bed.plots / cols);
  const cw = bed.w / cols, cd = bed.d / rows, out = [];
  for (let i = 0; i < bed.plots; i++) {
    const c = i % cols, r = Math.floor(i / cols);
    out.push({ id: `${bed.id}:${i}`, bed: bed.id, index: i, row: r, col: c, x: bed.x - bed.w / 2 + cw * (c + 0.5), z: bed.z - bed.d / 2 + cd * (r + 0.5), w: cw - 0.5, d: cd - 0.5 });
  }
  return out;
}
const PLOTS = GARDEN_BEDS.flatMap(bedPlots);
const PLOT_BY_ID = Object.fromEntries(PLOTS.map((p) => [p.id, p]));
export const starsFor = (qPts) => (qPts >= 4 ? 3 : qPts >= 2.5 ? 2 : 1);

export function createGarden({ events = null, clock, profile, progression = null, rng = Math.random }) {
  const emit = (t, d) => events && events.emit(t, d);
  const state = {};                                  // plotId -> crop state or null
  for (const p of PLOTS) state[p.id] = null;

  const G = {
    beds: GARDEN_BEDS.map((b) => ({ ...b, light: BED_LIGHT[b.id] || 'sun' })),
    isOpen(id) { const p = PLOT_BY_ID[id]; return !!p && p.index < gardenPlotsOpen(p.bed, profile.level); },
    plot(id) { const p = PLOT_BY_ID[id]; return p ? view(p) : null; },
    list(bedId = null) { return PLOTS.filter((p) => !bedId || p.bed === bedId).map(view); },

    plant(id, seedId) {
      const p = PLOT_BY_ID[id]; const seed = getItem(seedId);
      if (!p) return fail('no-plot');
      if (!G.isOpen(id)) return fail('locked');
      if (state[id]) return fail('occupied');
      if (!seed || seed.kind !== 'seed') return fail('not-a-seed');
      if (!profile.tools.includes('hoe')) return fail('no-hoe');
      if (!profile.remove(seedId, 1, null, 'plant')) return fail('no-seed');
      const crop = CROPS[seed.crop], light = BED_LIGHT[p.bed] || 'sun';
      const base = 1 + (crop.likes === light ? 1 : 0);
      state[id] = { crop: seed.crop, planted: clock.total, growth: 0, stage: 0, wateredDay: clock.weather === 'rain' ? clock.day : 0, moistUntil: clock.weather === 'rain' ? clock.total + MIN_PER_DAY : 0, dryDays: 0, dryTotal: 0, wilted: false, fert: null, harvests: 0, qPts: base, qBase: base, wPts: 0, variant: Math.floor(rng() * (crop.variants ? crop.variants.length : 1)), decorative: false };
      profile.changeEnergy(-1); profile.stat('seeds_planted', 1);
      progression && progression.gain(XP.plant, 'plant');
      emit('garden:planted', { plot: id, bed: p.bed, crop: seed.crop, type: crop.type });
      return ok({ plot: G.plot(id) });
    },

    // water a plot; the best watering can owned also waters its row (copper) or the whole bed (golden)
    water(id) {
      const p = PLOT_BY_ID[id]; if (!p) return fail('no-plot');
      const reach = bestCanReach();
      const targets = PLOTS.filter((q) => q.bed === p.bed && (q.id === id || (reach >= 99) || (reach >= 4 && q.row === p.row)));
      const watered = [];
      for (const q of targets) {
        const s = state[q.id]; if (!s || s.wateredDay === clock.day) continue;
        s.wateredDay = clock.day; s.moistUntil = clock.total + MIN_PER_DAY;
        if (s.wilted) { s.wilted = false; s.qPts = Math.max(1, s.qPts - 1); }
        watered.push(q.id);
      }
      if (!watered.length) return fail(state[id] ? 'already-watered' : 'empty');
      profile.changeEnergy(-0.5); profile.stat('plots_watered', watered.length);
      progression && progression.gain(XP.water * watered.length, 'water');
      emit('garden:watered', { plot: id, bed: p.bed, plots: watered, n: watered.length });
      return ok({ plots: watered });
    },

    fertilise(id, fertId) {
      const s = state[id], f = getItem(fertId);
      if (!s) return fail('empty');
      if (!f || f.kind !== 'fertiliser') return fail('not-fertiliser');
      if (s.fert) return fail('already-fertilised');
      if (s.stage >= 3) return fail('ripe');
      if (!profile.remove(fertId, 1, null, 'fertilise')) return fail('no-fertiliser');
      s.fert = fertId; s.qPts += f.quality || 0;
      progression && progression.gain(XP.fertilise, 'fertilise');
      emit('garden:fertilised', { plot: id, fert: fertId });
      return ok({ plot: G.plot(id) });
    },

    harvest(id) {
      const p = PLOT_BY_ID[id], s = state[id];
      if (!s) return fail('empty');
      if (s.stage < 3) return fail('not-ripe');
      const crop = CROPS[s.crop];
      let q = s.qPts + (s.dryTotal === 0 && !s.wilted ? 1 : 0) + Math.min(1, s.wPts);
      if (profile.hasBuff('green', clock.total)) q += 1;
      const stars = s.wilted ? 1 : starsFor(q);
      const n = crop.yield[0] + Math.floor(rng() * (crop.yield[1] - crop.yield[0] + 1));
      const res = profile.add(s.crop, n, stars, 'harvest');
      const grown = profile.records.plantsGrown, first = !grown[s.crop];
      grown[s.crop] = (grown[s.crop] || 0) + n;
      profile.changeEnergy(-1);
      profile.stat(crop.type === 'flower' ? 'flowers_harvested' : 'crops_harvested', n);
      if (stars === 3) profile.stat('perfect_harvests', 1);
      progression && progression.gain(XP.harvestBase + crop.days * XP.harvestPerDay + (stars - 1) * XP.harvestQuality + (first ? XP.firstCrop : 0), 'harvest');
      const regrows = crop.regrow > 0;
      if (regrows) {
        s.growth = Math.max(0.5, 1 - crop.regrow / crop.days); s.stage = stageOf(s.growth); s.harvests++;
        s.qPts = s.qBase; s.wPts = 0; s.dryTotal = 0; s.fert = null; s.decorative = false;
      } else state[id] = null;
      emit('garden:harvested', { plot: id, bed: p.bed, crop: s.crop, type: crop.type, n, q: stars, first, regrows, toStorage: res.toStorage });
      return ok({ item: s.crop, n, q: stars, first, regrows });
    },

    // flowers in bloom can be kept as decoration (they never need harvesting and never fade)
    setDecorative(id, on = true) {
      const s = state[id]; if (!s) return fail('empty');
      if (CROPS[s.crop].type !== 'flower') return fail('not-a-flower');
      s.decorative = !!on; emit('garden:decorative', { plot: id, on: s.decorative });
      return ok({});
    },
    clear(id) { if (!state[id]) return fail('empty'); const c = state[id].crop; state[id] = null; emit('garden:cleared', { plot: id, crop: c }); return ok({}); },

    // growth: call with the game minutes passed (index.js feeds it from the clock, one day at a time)
    tick(minutes) {
      const rain = clock.weather === 'rain', end = clock.total, start = end - minutes;
      for (const p of PLOTS) {
        const s = state[p.id]; if (!s) continue;
        if (rain) { s.moistUntil = Math.max(s.moistUntil || 0, end + MIN_PER_DAY); if (s.wateredDay !== clock.day) { s.wateredDay = clock.day; if (s.wilted) { s.wilted = false; s.qPts = Math.max(1, s.qPts - 1); } } }
        if (s.stage >= 3 || s.wilted) continue;
        const wet = Math.max(0, Math.min(end, s.moistUntil || 0) - Math.max(start, s.planted));   // minutes of this tick the soil was moist
        if (wet <= 0) continue;
        const crop = CROPS[s.crop], f = s.fert ? ITEMS[s.fert] : null;
        s.growth = Math.min(1, s.growth + wet / (crop.days * MIN_PER_DAY) * (f ? f.grow : 1));
        const st = stageOf(s.growth);
        if (st !== s.stage) { s.stage = st; emit('garden:stage', { plot: p.id, stage: st, crop: s.crop }); if (st === 3) emit('garden:ripe', { plot: p.id, crop: s.crop }); }
      }
    },
    // the day turned: yesterday's care is judged (dry days, wilting, favourite weather)
    newDay(day) {
      const prev = day - 1, prevWeather = weatherOn(clock.seed, prev);
      for (const p of PLOTS) {
        const s = state[p.id]; if (!s || s.stage >= 3) continue;
        const wet = s.wateredDay === prev || prevWeather === 'rain';
        if (wet) { s.dryDays = 0; if (CROPS[s.crop].weather.includes(prevWeather)) s.wPts += 0.5; }
        else if (s.planted < (prev) * MIN_PER_DAY) {                 // planted before yesterday ended
          s.dryDays++; s.dryTotal++;
          if (s.dryDays >= 2 && !s.wilted) { s.wilted = true; s.qPts = Math.max(1, s.qPts - 1); emit('garden:wilted', { plot: p.id, crop: s.crop }); }
        }
      }
    },
    // how lovely the gardens look (neighbours comment on it; achievements read it)
    beauty() {
      let flowers = 0; const kinds = new Set();
      for (const p of PLOTS) { const s = state[p.id]; if (s && CROPS[s.crop].type === 'flower' && s.stage >= 2) { flowers++; kinds.add(s.crop); } }
      return { flowers, kinds: kinds.size, score: flowers * 10 + kinds.size * 15 };
    },
    needsWater() { return PLOTS.filter((p) => state[p.id] && state[p.id].stage < 3 && state[p.id].wateredDay !== clock.day).map((p) => p.id); },
    serialize() { return { plots: JSON.parse(JSON.stringify(state)) }; },
    restore(saved, report = []) {
      for (const p of PLOTS) state[p.id] = null;
      const plots = saved && saved.plots; if (!plots || typeof plots !== 'object') return;
      for (const [id, s] of Object.entries(plots)) {
        if (!(id in state) || s == null) continue;
        if (!s || !CROPS[s.crop] || !Number.isFinite(s.growth)) { report.push(`garden: plot ${id} had a broken plant; cleared`); continue; }
        const g = Math.max(0, Math.min(1, s.growth));
        state[id] = { crop: s.crop, planted: +s.planted || 0, growth: g, stage: stageOf(g), wateredDay: +s.wateredDay || 0, moistUntil: +s.moistUntil || 0, dryDays: +s.dryDays || 0, dryTotal: +s.dryTotal || 0, wilted: !!s.wilted, fert: ITEMS[s.fert] ? s.fert : null, harvests: +s.harvests || 0, qPts: Number.isFinite(s.qPts) ? s.qPts : 1, qBase: Number.isFinite(s.qBase) ? s.qBase : 1, wPts: +s.wPts || 0, variant: +s.variant || 0, decorative: !!s.decorative };
      }
    },
  };

  function view(p) {
    const s = state[p.id];
    return { ...p, open: G.isOpen(p.id), light: BED_LIGHT[p.bed], crop: s ? s.crop : null, type: s ? CROPS[s.crop].type : null, stage: s ? s.stage : -1, stageName: s ? STAGES[s.stage] : 'Empty', growth: s ? s.growth : 0, ripe: !!s && s.stage >= 3, wilted: !!s && s.wilted, watered: !!s && s.wateredDay === clock.day, fert: s ? s.fert : null, variant: s ? s.variant : 0, decorative: !!s && s.decorative, harvests: s ? s.harvests : 0, stars: s ? starsFor(s.qPts + (s.dryTotal === 0 ? 1 : 0) + Math.min(1, s.wPts)) : 0 };
  }
  function bestCanReach() { let r = 1; for (const t of profile.tools) { const it = ITEMS[t]; if (it && it.tool === 'can') r = Math.max(r, it.reach); } return r; }
  return G;
}
function stageOf(g) { let st = 0; for (let i = 0; i < STAGE_AT.length; i++) if (g >= STAGE_AT[i] - 1e-9) st = i; return st; }
const ok = (x) => ({ ok: true, ...x });
const fail = (reason) => ({ ok: false, reason });
