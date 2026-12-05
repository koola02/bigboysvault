// MEADOWLIGHT — the gameplay core in one object (Tutorial Part 11). The UI and the world code create one game and
// talk only to it:
//
//   import { createGame } from './game/index.js';
//   const game = createGame({ furniture: FURNITURE, wardrobe: WARDROBE, rngSeed: 7 });
//   const r = await game.loadBest();               // newest of this browser and the server (or a new game)
//   function frame(dt) { game.tick(dt); ... }      // dt in real seconds
//   game.events.on('fish:caught', toast);
//   game.garden.plant('home:0', 'seed_carrot');    // etc.
//   await game.persist();                          // local + server
//
// Nothing in here draws anything; it all runs in node too (see test.mjs).

import * as itemsModule from './items.js';
import { init as initItems, rollForage, ITEMS } from './items.js';
import { createEvents } from './events.js';
import { createClock } from './clock.js';
import { createProfile, newProfileData, repairProfileData } from './profile.js';
import { createProgression, XP, hasUnlock } from './progression.js';
import * as progressionModule from './progression.js';
import { createGarden } from './garden.js';
import { createFishing } from './fishing.js';
import { createCooking } from './cooking.js';
import { createNpcs } from './npc.js';
import { createQuests } from './quests.js';
import { createShop } from './shop.js';
import * as saveModule from './save.js';
import { rng as makeRng, hashStr } from '../core/noise.js';

export const GAME_VERSION = '1.0.0';

export function createGame({ furniture = [], wardrobe = [], rngSeed = 1, dayLengthMin = 24, name = 'Friend' } = {}) {
  const catalogs = { furniture: Array.isArray(furniture) ? furniture : [], wardrobe: Array.isArray(wardrobe) ? wardrobe : [] };
  initItems(catalogs);
  const events = createEvents();
  const clock = createClock({ events, seed: rngSeed, dayLengthMin });
  const rand = makeRng(hashStr('meadowlight:' + rngSeed));
  const profile = createProfile({ events, data: newProfileData(name) });
  const progression = createProgression({ profile, events, clock });
  const garden = createGarden({ events, clock, profile, progression, rng: rand });
  const fishing = createFishing({ events, clock, profile, progression, rng: rand });
  const cooking = createCooking({ events, profile, progression });
  const npcs = createNpcs({ events, clock, profile, progression, cooking, rng: rand, catalogs });
  const shop = createShop({ events, clock, profile, progression, npcs });
  const ctx = { events, clock, profile, progression, garden, fishing, cooking, npcs, shop, catalogs };
  const quests = createQuests(ctx);
  // parts other modules own; save() stores them as they are, load() hands them back
  const external = { appearance: null, wardrobeOutfits: null, home: { building: null, placement: null }, terrainPaint: null };

  // the clock drives growth and the daily rhythm
  events.on('clock:tick', (d) => garden.tick(d.minutes));
  events.on('clock:day', (d) => {
    garden.newDay(d.day); npcs.newDay(d.day);
    profile.data.lastPlayedDay = d.day;
    profile.changeMood(profile.mood > 60 ? -5 : 5);                 // moods drift gently back towards content
  });
  let dirty = false;
  events.on('*', (d, t) => { if (t !== 'clock:tick' && t !== 'clock:hour') dirty = true; });

  const game = {
    version: GAME_VERSION,
    events, clock, profile, progression, garden, fishing, cooking, npcs, quests, shop, catalogs, external,
    items: { ...itemsModule },
    progressionData: progressionModule,
    rng: rand,

    // advance real time (seconds); returns the game minutes that passed
    tick(realDt) { return clock.advanceReal(realDt); },

    // ---------------------------------------------------------- little actions that belong to no single system
    // forage at a glinting spot in an area (the world decides where spots are and when they refresh)
    forage(areaId) {
      if (!hasUnlock('forage', profile.level)) return { ok: false, reason: 'locked' };
      const id = rollForage(areaId, rand); if (!id) return { ok: false, reason: 'nothing-here' };
      let n = 1; if (profile.tools.includes('basket') && rand() < 0.25) n = 2;
      const first = !profile.records.collection[id];
      profile.add(id, n, 1, 'forage');
      progression.gain(XP.forage + (first && ITEMS[id].kind === 'collectible' ? XP.newCollectible : 0), 'forage');
      return { ok: true, item: id, n, first, name: ITEMS[id].name };
    },
    eat(itemId) { const b = profile.eat(itemId, clock.total); return b ? { ok: true, buff: b } : { ok: false, reason: 'cannot-eat' }; },
    // sleep in your bed: to 6:00 the next morning, fully rested
    sleep() { const mins = clock.sleepUntil(6); profile.changeEnergy(100); profile.changeMood(5); events.emit('player:slept', { minutes: mins, day: clock.day }); return { minutes: mins, day: clock.day }; },
    enterArea(areaId) { const first = profile.visitArea(areaId); if (first) progression.gain(XP.newArea, 'area'); return first; },
    visitPlace(placeId) { const first = profile.visitPlace(placeId, { hour: clock.hour }); if (first) progression.gain(XP.newPlace, 'place'); return first; },
    // a compact status for the HUD
    summary() {
      const p = progression.progress();
      return { name: profile.name, level: p.level, xp: p.xp, xpInto: p.into, xpNeed: p.need, coins: profile.coins, energy: Math.round(profile.energy), mood: Math.round(profile.mood), time: clock.format(), hour: clock.hour, day: clock.day, weekday: clock.weekdayName, weather: clock.weather, part: clock.timeOfDay(), buffs: profile.activeBuffs(clock.total), slots: `${profile.usedSlots()}/${profile.capacity}`, story: quests.story(), daily: quests.daily() };
    },

    // ---------------------------------------------------------- saving
    save() {
      const pd = profile.serialize();
      const { inventory, storage, achievements, ...prof } = pd;
      dirty = false;
      return {
        v: saveModule.CURRENT_VERSION, game: 'meadowlight', savedAt: Date.now(),
        profile: prof, appearance: external.appearance, wardrobeOutfits: external.wardrobeOutfits,
        inventory: { slots: inventory.slots, bagSlots: inventory.bagSlots, storage },
        garden: garden.serialize(), fishing: fishing.serialize(), cooking: cooking.serialize(), npcs: npcs.serialize(), quests: quests.serialize(),
        achievements, home: { building: external.home.building, placement: external.home.placement }, terrainPaint: external.terrainPaint,
        world: { ...clock.serialize(), weather: clock.weather },
      };
    },
    // load a save (object or JSON text). Never throws: returns { ok, report } with every repair made.
    load(json) {
      const { save, report } = saveModule.repair(json);
      try {
        const pd = repairProfileData({ ...save.profile, inventory: { slots: save.inventory.slots, bagSlots: save.inventory.bagSlots }, storage: save.inventory.storage, achievements: save.achievements }, []);
        profile.load(pd);
        clock.restore({ ...save.world, seed: save.world.seed ?? clock.seed });
        garden.restore(save.garden, report);
        fishing.restore(save.fishing, report);
        cooking.restore(save.cooking, report);
        npcs.restore(save.npcs, report);
        quests.restore(save.quests, report);
        external.appearance = save.appearance; external.wardrobeOutfits = save.wardrobeOutfits;
        external.home = { building: save.home.building, placement: save.home.placement }; external.terrainPaint = save.terrainPaint;
        quests.start();
        dirty = false;
        events.emit('game:loaded', { report });
        return { ok: true, report };
      } catch (e) {
        report.push('load failed, new game started: ' + (e && e.message));
        game.newGame(profile.name);
        return { ok: false, report };
      }
    },
    newGame(playerName = 'Friend') {
      profile.load(newProfileData(playerName));
      clock.restore({ day: 1, minute: 8 * 60 });
      garden.restore(null); fishing.restore(null); cooking.restore(null); npcs.restore(null); quests.restore(null);
      external.appearance = null; external.wardrobeOutfits = null; external.home = { building: null, placement: null }; external.terrainPaint = null;
      quests.start();
      events.emit('game:new', { name: profile.name });
      return game;
    },
    isDirty: () => dirty,
    saveLocal(storage) { return saveModule.saveLocal(game.save(), storage); },
    loadLocal(storage) { const r = saveModule.loadLocal(storage); return r ? game.load(r.save) : { ok: false, report: ['no local save'] }; },
    // write to this browser and the server
    async persist({ server = true, storage, fetchFn } = {}) {
      const s = game.save();
      const local = saveModule.saveLocal(s, storage);
      const remote = server ? await saveModule.saveServer(s, fetchFn) : { ok: false, reason: 'skipped' };
      return { local, remote, savedAt: s.savedAt };
    },
    // load the newest save of local and server; with none, start a new game
    async loadBest({ storage, fetchFn, name: newName } = {}) {
      const r = await saveModule.loadBest({ storage, fetchFn });
      if (!r.save) { game.newGame(newName || profile.name); return { ok: true, source: null, report: [], isNew: true }; }
      const res = game.load(r.save);
      if (r.other) await game.persist({ storage, fetchFn, server: r.source === 'local' });   // bring the older copy up to date
      return { ...res, source: r.source, isNew: false };
    },
  };
  quests.start();
  return game;
}

export { saveModule as save };
