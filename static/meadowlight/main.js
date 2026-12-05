// MEADOWLIGHT: COZY LIVING — the game's conductor (Tutorial Part 19, integration). Boots every system in order with a
// progress bar, loads the save (server and device, the newer wins), runs the character creator for a new player, then
// runs the world: the clock drives the sky and the lights, the player moves, villagers live their days, the camera
// follows (outdoor or indoor), interactions appear when relevant, the audio follows the place and the activity, and
// the game saves itself every minute and whenever the page is hidden.
import * as THREE from 'three';
import { createEngine, pickQuality, createLights, QUALITY } from './core/engine.js';
import { buildTerrain, buildTerrainMeshes, paint as terrainPaint, heightAt, waterLevelAt, slopeAt, groundAt, roadCurves, curves } from './world/terrain.js';
import { buildRoads } from './world/roads.js';
import { createWater, waterNear } from './world/water.js';
import { createSky } from './world/sky.js';
import * as layout from './world/layout.js';
import { createPhysics } from './runtime/physics.js';
import { createPlayer } from './runtime/player.js';
import { createNav } from './runtime/nav.js';
import { createVillagers } from './runtime/npcs.js';
import { createCamera, createGestures } from './cam/camera.js';

const $ = (id) => document.getElementById(id);
const boot = { bar: $('mlBootBar'), msg: $('mlBootMsg'), el: $('mlBoot') };
const step = async (pct, msg) => { if (boot.bar) boot.bar.style.width = pct + '%'; if (boot.msg) boot.msg.textContent = msg; await new Promise((r) => requestAnimationFrame(() => setTimeout(r, 0))); };
const fail = (where, e) => { console.error(where, e); if (boot.msg) boot.msg.textContent = `Something went wrong (${where}). Please reload.`; };

async function start() {
  await step(3, 'Waking Up The Meadow');
  const [veg, props, buildingMod, furnMod, placeMod, charMod, wardMod, gameMod, npcMod, audioMod, uiMod] = await Promise.all([
    import('./world/vegetation.js'), import('./world/props.js'), import('./build/building.js'), import('./build/furniture.js'), import('./build/placement.js'),
    import('./char/character.js'), import('./char/wardrobe.js'), import('./game/index.js'), import('./game/npc.js'), import('./audio/audio.js'), import('./ui/index.js'),
  ]);
  // ---------------------------------------------------------------- the game and its save (server or this device: the newer wins)
  await step(8, 'Finding Your Save');
  const game = gameMod.createGame({ furniture: furnMod.FURNITURE, wardrobe: wardMod.WARDROBE, rngSeed: 1 });
  let loaded = { isNew: true };
  try { loaded = await game.loadBest(); } catch (e) { console.warn('save', e); }
  const X = game.external, settings = game.profile?.settings || {};
  const qKey = pickQuality(settings.quality);
  // ---------------------------------------------------------------- engine
  const engine = createEngine($('mlView'), qKey), { scene, camera, renderer, Q } = engine;
  // ---------------------------------------------------------------- the world
  await step(14, 'Shaping The Land'); buildTerrain();
  const terrain = buildTerrainMeshes(scene, Q);
  await step(22, 'Laying The Roads'); buildRoads(scene);
  await step(28, 'Filling The Lake'); const sky = createSky(scene, renderer, { quality: Q }); const water = createWater(scene, { quality: Q });
  const lights = createLights(scene, Q);
  const physics = createPhysics();
  await step(34, 'Raising The Houses');
  const buildings = [];
  const homeCustom = X.home?.building || null;
  for (const plot of layout.PLOTS) {
    try {
      const b = buildingMod.createBuilding(plot, { quality: qKey, custom: plot.home ? homeCustom : null });
      scene.add(b.group); physics.addBuilding(b); buildings.push(b);
      for (const l of b.lights || []) lights.add({ ...l, kind: l.kind || 'room', building: b, on: l.kind === 'exterior' ? (n) => (n > 0.3 ? 1 : 0) : (n, ctx) => (ctx.inside === b ? 1 : n > 0.35 ? 0.85 : 0) });
    } catch (e) { console.warn('building', plot.id, e); }
    if (buildings.length % 6 === 0) await step(34 + Math.round((buildings.length / layout.PLOTS.length) * 16), 'Raising The Houses');
  }
  const home = buildings.find((b) => b.plot?.home);
  const blocked = (x, z, r = 0) => {
    if (Math.abs(x) > 316 || Math.abs(z) > 316) return true;
    if (waterLevelAt(x, z) != null) return true;
    for (const b of buildings) { const f = b.footprint; if (f && x > f.x0 - r - 1.5 && x < f.x1 + r + 1.5 && z > f.z0 - r - 1.5 && z < f.z1 + r + 1.5) return true; }
    for (const c of layout.CLEAR) if (Math.hypot(x - c.x, z - c.z) < c.r + r) return true;
    for (const n of curves.near(x, z, 14)) if (n.data.kind === 'road' && n.d < n.data.road.width / 2 + (n.data.road.sidewalk === 'sidewalk' ? 2.4 : 0.8) + r) return true;
    if (Math.hypot(x - layout.PLAZA.x, z - layout.PLAZA.z) < layout.PLAZA.r + 1 + r) return true;
    for (const bed of layout.GARDEN_BEDS) if (Math.abs(x - bed.x) < bed.w / 2 + 1.5 + r && Math.abs(z - bed.z) < bed.d / 2 + 1.5 + r) return true;
    return false;
  };
  // inside (and under) a building there is floor, not ground: no grass, flowers or footsteps on grass there
  const groundOrFloor = (x, z) => { for (const b of buildings) { const f = b.footprint; if (f && x > f.x0 - 0.3 && x < f.x1 + 0.3 && z > f.z0 - 0.3 && z < f.z1 + 0.3) return 'road'; } return groundAt(x, z); };
  const worldApi = { heightAt, slopeAt, waterLevelAt, groundAt: groundOrFloor, blocked, area: (x, z) => layout.areaAt(x, z).id, quality: Q, roads: roadCurves, buildings };
  await step(52, 'Planting The Trees');
  let vegetation = null; try { vegetation = veg.populateVegetation(scene, worldApi); for (const c of vegetation.colliders || []) physics.addCircle(c); } catch (e) { console.warn('vegetation', e); }
  await step(64, 'Placing Lamps And Benches');
  let propsSys = null; try { propsSys = props.populateProps(scene, { ...worldApi, trees: vegetation?.trees || [], colliders: vegetation?.colliders || [] }); for (const c of propsSys.colliders || []) physics.addCircle(c); for (const l of propsSys.lamps || []) lights.add({ ...l, kind: 'street', on: (n) => (n > 0.3 ? 1 : 0) }); } catch (e) { console.warn('props', e); }
  // ---------------------------------------------------------------- the game
  await step(70, 'Opening The Shops');
  const audio = audioMod.createAudio({ quality: qKey });
  // the player's look: from the save, or made in the creator
  let appearance = loaded.isNew ? null : X.appearance, name = loaded.isNew ? '' : (game.profile?.name || '');
  // ---------------------------------------------------------------- the interface
  await step(76, 'Brightening The Interface');
  let saveTimer = null, saveGame = async () => {};
  function saveSoon() { clearTimeout(saveTimer); saveTimer = setTimeout(() => saveGame(false), 4000); }
  const nav = createNav(buildings);
  const shopIds = new Set(Object.keys((await import('./game/shop.js')).SHOPS || {}));
  let player = null, playerChar = null, villagers = null, camRig = null;
  const ctx = {
    game, engine, layout, audio, buildings, homeBuilding: home,
    createPlacement: placeMod.createPlacement, FURNITURE: furnMod.FURNITURE, WARDROBE: wardMod.WARDROBE,
    createCharacter: charMod.createCharacter, DEFAULT_APPEARANCES: charMod.DEFAULT_APPEARANCES, randomAppearance: charMod.randomAppearance,
    get player() { return player; }, get playerCharacter() { return playerChar; }, get appearance() { return appearance; },
    setAppearance(a) { appearance = a; X.appearance = a; if (playerChar) playerChar.setAppearance(a); game.events?.emit?.('outfit:changed', {}); saveSoon(); },
    get name() { return name; }, setName(n) { name = n; if (game.profile) game.profile.name = n; saveSoon(); },
    terrainPaint(layer, x, z, o) { const keys = terrainPaint(layer, x, z, o); terrain.refresh(keys); paintLog.push([layer, +x.toFixed(2), +z.toFixed(2), o]); if (paintLog.length > 4000) paintLog.shift(); saveSoon(); return keys; },
    playerPos() { return player ? { x: player.x, z: player.z, area: layout.areaAt(player.x, player.z) } : null; },
    npcWhere(id) { return villagers?.where(id) || null; },
    setQuality(k) { settingsSet({ quality: k }); location.reload(); }, getQuality: () => qKey,
    setVolumes(v) { audio.setVolumes(v); settingsSet({ volumes: v }); },
    setCameraSensitivity(v) { camSens = v; settingsSet({ cameraSensitivity: v }); },
    setTimeSpeed(v) { game.clock?.setDayLength?.(v); settingsSet({ dayLengthMin: v }); },
    saveNow: () => saveGame(true), resetSave: async () => { game.newGame('Friend'); X.appearance = null; await game.persist({ server: true }); location.reload(); }, toArcade: () => { saveGame(true); location.href = '/arcade'; },
  };
  const paintLog = Array.isArray(X.terrainPaint) ? X.terrainPaint : [];
  if (paintLog.length) { const keys = new Set(); for (const [layer, x, z, o] of paintLog) for (const k of terrainPaint(layer, x, z, o)) keys.add(k); terrain.refresh([...keys]); }
  const ui = uiMod.createUI($('mlUi'), ctx);
  let camSens = settings.cameraSensitivity ?? 1;
  function settingsSet(o) { try { if (game.profile?.settings) Object.assign(game.profile.settings, o); } catch (e) { /* ignore */ } saveSoon(); }
  if (settings.volumes) audio.setVolumes(settings.volumes);

  await step(84, 'Getting Dressed');
  if (!appearance) {
    boot.el.classList.add('ml-boot-done');
    const r = await ui.openCreator({ appearance: charMod.DEFAULT_APPEARANCES?.female || charMod.DEFAULT_APPEARANCES?.[0], name: name || '', firstTime: true });
    appearance = r.appearance; name = r.name || 'Friend'; game.newGame?.(name); X.appearance = appearance;
    for (const id of Object.values(appearance.outfit || {})) if (id && !game.profile.wardrobe.includes(id)) game.profile.wardrobe.push(id);   // the clothes you chose are yours
    saveSoon();
    boot.el.classList.remove('ml-boot-done');
  }
  playerChar = charMod.createCharacter(appearance); scene.add(playerChar.root);
  player = createPlayer({ physics, character: playerChar, audio, events: game.events });
  // returning players start on their own doorstep, looking out at the street; new players at the plaza
  const sp = (!loaded.isNew && home?.entrance?.outside) ? { x: home.entrance.outside.x, z: home.entrance.outside.z, yaw: (home.entrance.facing ?? 0) + Math.PI } : { x: layout.SPAWN.x, z: layout.SPAWN.z, yaw: layout.SPAWN.facing };
  player.place(sp.x, sp.z, sp.yaw);
  await step(90, 'Saying Hello To The Neighbours');
  // each villager's written look (game/npc.js) turned into a character: body type and hairstyle chosen to match the
  // description, colours taken from it, the rest from a seeded tasteful look
  const VILLAGER_LOOK = { mira: ['female', 'ponytail'], wren: ['female', 'braid'], bram: ['male', 'short'], juniper: ['female', 'bun'], jun: ['male', 'spiky'],
    odette: ['female', 'bob'], celeste: ['female', 'longWavy'], pip: ['boy', 'short'], mabel: ['female', 'bun'], sora: ['female', 'bob'], teo: ['male', 'curly'], ren: ['male', 'layered'] };
  const BUILD_OF = { female: { slim: 'slim', average: 'average', soft: 'curvy', tall: 'tall', athletic: 'athletic', elder: 'short' }, male: { sturdy: 'heavyset', athletic: 'muscular', round: 'heavyset', lean: 'slim', average: 'average', tall: 'tall' } };
  const appearanceFor = (def) => {
    const [type, style] = VILLAGER_LOOK[def.id] || [def.age === 'child' ? 'girl' : 'female', null];
    const a = charMod.randomAppearance(def.id, { type });
    const L = def.look || {};
    if (BUILD_OF[type]?.[L.body]) a.body.build = BUILD_OF[type][L.body];
    if (style) a.hair = { ...(a.hair || {}), style };
    a.colors = { ...(a.colors || {}), ...(L.skin ? { skin: L.skin } : {}), ...(L.eyes ? { eyes: L.eyes } : {}), ...(L.hairColor ? { hair: L.hairColor } : {}) };
    if (L.outfit?.colors && a.outfitColors) { const cs = L.outfit.colors; let k = 0; for (const slot of Object.keys(a.outfitColors)) a.outfitColors[slot] = cs[k++ % cs.length]; }
    if (def.age === 'elder') a.sliders = { ...(a.sliders || {}), height: -0.5 };
    return a;
  };
  villagers = createVillagers({ scene, game, nav, physics, createCharacter: charMod.createCharacter, appearanceFor, buildings, Q, audio, whereIs: npcMod.whereIs, VILLAGERS: npcMod.VILLAGERS,
    clockInfo: () => ({ weekday: game.clock?.weekday ?? 0, weather: game.clock?.weather ?? 'sunny' }) });
  // ---------------------------------------------------------------- camera
  const gest = createGestures(renderer.domElement, { ignore: (e) => !!(e.target && e.target.closest && e.target.closest('[data-ml-ui]')) });
  // what the outdoor camera may not pass through: walls, whole buildings you are not inside, and tree crowns
  const crowns = new Map();
  for (const t of vegetation?.trees || []) { const sp = veg.TREE_SPECIES?.[t.species], sz = sp?.sizes?.[t.size]; if (!sz) continue; const s = t.s || 1, clear = sp.clear ?? 0.35;
    const c = { x: t.x, z: t.z, y: t.y + (clear + (1 - clear) * 0.5) * sz.h * s, r: sz.cr * s * 0.92 }, k = Math.floor(t.x / 16) * 1000 + Math.floor(t.z / 16); if (!crowns.has(k)) crowns.set(k, []); crowns.get(k).push(c); }
  const camWorld = { heightAt, waterLevelAt,
    blockers: (x0, z0, x1, z1) => { const out = physics.boxesNear(x0 - 1, z0 - 1, x1 + 1, z1 + 1); for (const bb of buildings) { const f = bb.footprint; if (f && bb !== player.building && f.x1 > x0 - 2 && f.x0 < x1 + 2 && f.z1 > z0 - 2 && f.z0 < z1 + 2) out.push({ x0: f.x0, x1: f.x1, z0: f.z0, z1: f.z1, y0: (bb.groundY ?? 0) - 1, y1: (bb.groundY ?? 0) + 14 }); } return out; },
    spheres: (x0, z0, x1, z1) => { const out = []; for (let i = Math.floor(x0 / 16); i <= Math.floor(x1 / 16); i++) for (let j = Math.floor(z0 / 16); j <= Math.floor(z1 / 16); j++) { const l = crowns.get(i * 1000 + j); if (l) out.push(...l); } return out; } };
  camRig = createCamera(camera, camWorld, { sensitivity: () => camSens });
  // at home the camera starts in front of you (your house behind you in view); elsewhere behind you
  camRig.snapBehind(!loaded.isNew && home?.entrance?.outside ? player.yaw : player.yaw + Math.PI);
  // ---------------------------------------------------------------- saving
  saveGame = async function (now) {
    if (!player) return;
    try {
      X.appearance = appearance; X.terrainPaint = paintLog;
      X.home = { building: home?.custom || homeCustom || null, placement: homePlacement?.serialize?.() || X.home?.placement || null };
      await game.persist({ server: true });
    } catch (e) { console.warn('save failed', e); }
  };
  setInterval(() => saveGame(false), 60000);
  document.addEventListener('visibilitychange', () => { if (document.hidden) saveGame(true); });
  addEventListener('pagehide', () => saveGame(true));
  // the home's furniture: one placement editor for the whole game (the Build screen uses the same one)
  let homePlacement = null;
  if (home) { try { homePlacement = placeMod.createPlacement({ building: home, scene, camera, inventory: game.profile.furniture }); if (X.home?.placement) homePlacement.load(X.home.placement); } catch (e) { console.warn('home furniture', e); } }
  ctx.homePlacement = homePlacement;

  // ---------------------------------------------------------------- interactions (Part 12: only when relevant)
  let busy = null, promptKey = '';
  function endBusy() { if (!busy) return; playerChar.anim.stop?.(busy.anim); busy.end?.(); busy = null; player.busy = null; }
  function startBusy(kind, anim, o = {}) { endBusy(); busy = { kind, anim, ...o }; player.busy = kind; if (o.pos) { player.x = o.pos.x; player.z = o.pos.z; player.y = o.pos.y ?? player.y; } if (o.facing != null) player.yaw = o.facing; playerChar.anim.play?.(anim, { loop: o.loop !== false }); }
  function actionsHere() {
    const A = [], P = player;
    if (busy) { A.push({ id: 'stop', label: busy.kind === 'sit' ? 'Stand Up' : 'Stop', icon: 'close', run: () => { endBusy(); audio.play('stand', { pos: P }); } }); return A; }
    const v = villagers.near(P.x, P.z, 2.4);
    if (v) A.push({ id: 'talk:' + v.id, label: 'Talk', icon: 'talk', run: () => { villagers.talk(v, true); playerChar.anim.play?.('talk', { loop: true }); playerChar.lookAt?.(v.ch.root.position.clone().setY(v.y + 1.5)); ui.showDialog(v.def, { onClose: () => { villagers.talk(v, false); playerChar.anim.stop?.('talk'); playerChar.lookAt?.(null); }, shopId: v.def.job }); } });
    for (const b of buildings) {
      const f = b.footprint; if (!f || P.x < f.x0 - 4 || P.x > f.x1 + 4 || P.z < f.z0 - 4 || P.z > f.z1 + 4) continue;
      const near = (b.interactables || []).map((it) => [Math.hypot(it.pos.x - P.x, it.pos.z - P.z), it]).filter(([d, it]) => d <= 1.7 && Math.abs((it.pos.y ?? P.y) - P.y) <= 1.4).sort((p, q) => p[0] - q[0]).map(([, it]) => it);
      for (const it of near) {
        const k = it.kind;
        if (k === 'sit') A.push({ id: it.id, label: 'Sit', icon: 'sit', run: () => { startBusy('sit', 'sit', { pos: it.pos, facing: it.facing }); audio.play('sit', { pos: P }); } });
        else if (k === 'sleep') A.push({ id: it.id, label: 'Sleep', icon: 'sleep', run: () => { startBusy('sleep', 'sit', { pos: it.pos, facing: it.facing, loop: true }); ui.toast('Sweet Dreams…'); setTimeout(() => { (game.sleep ? game.sleep() : game.clock?.sleepUntil?.(6)); endBusy(); saveGame(true); ui.toast('Good Morning!'); }, 1800); } });
        else if (k === 'cook') A.push({ id: it.id, label: 'Cook', icon: 'cook', run: () => { startBusy('cook', 'cook', { pos: it.pos, facing: it.facing }); ui.openActivity('cooking', { onClose: endBusy }); } });
        else if (k === 'shop' || k === 'counter') { if (it.shop && shopIds.has(b.plot?.id)) A.push({ id: it.id, label: 'Shop', icon: 'shop', run: () => ui.openShop(b.plot.id) }); }
        else if (k === 'read') A.push({ id: it.id, label: 'Read', icon: 'read', run: () => { startBusy('read', 'read', { pos: it.pos, facing: it.facing }); ui.openActivity('read', { onClose: endBusy }); } });
        else if (k === 'computer') A.push({ id: it.id, label: 'Use', icon: 'computer', run: () => { startBusy('computer', 'computer', { pos: it.pos, facing: it.facing }); ui.openActivity('computer', { onClose: endBusy }); } });
        else if (k === 'instrument') A.push({ id: it.id, label: 'Play', icon: 'music', run: () => { startBusy('instrument', 'guitar', { pos: it.pos, facing: it.facing }); ui.openActivity('instrument', { onClose: endBusy }); } });
        else if (k === 'eat') A.push({ id: it.id, label: 'Eat', icon: 'eat', run: () => { startBusy('eat', 'eat', { pos: it.pos, facing: it.facing }); ui.openActivity('eat', { onClose: endBusy }); } });
        else if (k === 'play') A.push({ id: it.id, label: 'Play', icon: 'play', run: () => { startBusy('play', 'computer', { pos: it.pos, facing: it.facing }); ui.openActivity('instrument', { title: it.label, onClose: endBusy }); } });
        else if (k === 'wash') A.push({ id: it.id, label: 'Wash', icon: 'water', run: () => { audio.play('splash', { pos: P }); ui.toast('All Fresh!'); } });
        else if (k === 'inspect') A.push({ id: it.id, label: 'Inspect', icon: 'info', run: () => ui.toast(it.label || 'A Nice Touch') });
      }
      for (const d of b.doors || []) { const dd = Math.hypot(d.pos.x - P.x, d.pos.z - P.z); if (dd < 1.6 && Math.abs(d.pos.y - P.y) < 1.5) A.push({ id: d.id, label: d.open ? 'Close' : 'Open', icon: 'door', run: () => { d.toggle(); audio.play(d.open ? 'door_open' : 'door_close', { pos: d.pos }); playerChar.anim.play?.('openDoor'); } }); }
      if (b === home && P.building === home) A.push({ id: 'decorate', label: 'Decorate', icon: 'decorate', run: () => ui.openEditor(home) });
    }
    for (const bed of layout.GARDEN_BEDS) if (Math.abs(P.x - bed.x) < bed.w / 2 + 1.6 && Math.abs(P.z - bed.z) < bed.d / 2 + 1.6) A.push({ id: 'garden:' + bed.id, label: 'Garden', icon: 'garden', run: () => { startBusy('garden', 'garden'); ui.openActivity('garden', { bed, onClose: endBusy }); } });
    for (const s of layout.FISHING) if (Math.hypot(P.x - s.x, P.z - s.z) < 5) A.push({ id: 'fish:' + s.id, label: 'Fish', icon: 'fish', run: () => { const w = Math.atan2(s.x - P.x, s.z - P.z); startBusy('fish', 'fishing', { facing: Math.abs(Math.hypot(P.x - s.x, P.z - s.z)) > 0.5 ? w : P.yaw }); ui.openActivity('fishing', { spot: s, onClose: endBusy }); } });
    if (P.swimming) A.push({ id: 'swim', label: 'Swimming', icon: 'swim', run: () => {} });
    // one button per kind of action: when several spots offer the same thing (counter ends, hob rings), keep the first
    // (furniture interactions are gathered nearest-first below)
    const seen = new Set(); return A.filter((a) => { const k = a.label; if (seen.has(k)) return false; seen.add(k); return true; });
  }
  let promptAcc = 0;

  // ---------------------------------------------------------------- the loop
  await step(96, 'Ready');
  boot.el.classList.add('ml-boot-done'); setTimeout(() => boot.el.remove(), 900);
  const focus = new THREE.Vector3(); let last = performance.now(), roomNow = null, areaNow = null, placeAcc = 0, lastBuilding = null;
  audio.unlock && addEventListener('pointerdown', () => audio.unlock(), { once: true });
  window.__ml = { engine, game, player: () => player, camRig: () => camRig, villagers: () => villagers, buildings, ui, saveGame, scene };
  renderer.setAnimationLoop((now) => {
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    game.tick?.(dt);
    const hour = game.clock?.hour ?? 10; sky.setHour(hour); if (game.clock?.weather) sky.setWeather(game.clock.weather);
    const inp = ui.input();
    player.update(dt, inp, camRig);
    // which room is the player in (for the indoor camera, lights and audio)
    roomNow = null; const b = player.building;
    if (b) { const rid = b.roomAt(player.x, player.y + 0.1, player.z), r = rid && (b.rooms || []).find((q) => q.id === rid); if (r && r.box) roomNow = { ...r, id: b.plot.id + ':' + r.id, door: b.entrance?.door || b.entrance, obstacles: (b.obstacles || []).filter((o) => o.y1 - (r.box.y0 ?? 0) > 1.2) }; }
    for (const bb of buildings) {
      const d = Math.hypot(bb.plot.x - player.x, bb.plot.z - player.z);
      bb.setInteriorVisible?.(bb === b || d < 25);
      if (d > 60 && bb !== home) bb.releaseInterior?.();          // far interiors are freed (rebuilt on return)
    }
    sky.state.indoor = !!roomNow;
    camRig.update(dt, player, gest.take(dt), roomNow);
    playerChar.update?.(dt);
    villagers.update(dt, hour, player, camera.position);
    focus.set(player.x, player.y, player.z);
    sky.update(dt, camera, focus); water.update(dt, sky);
    lights.update(dt, focus, sky.night, { inside: b });
    vegetation?.update?.(camera, dt); propsSys?.update?.(camera, dt);
    for (const bb of buildings) bb.update?.(dt, camera);
    promptAcc += dt; if (promptAcc > 0.2) { promptAcc = 0; const A = actionsHere(), key = A.map((a) => a.id + a.label).join('|'); if (key !== promptKey) { promptKey = key; ui.prompt(A); } }
    const area = layout.areaAt(player.x, player.z); if (area !== areaNow) { areaNow = area; game.enterArea?.(area.id); }
    placeAcc += dt; if (placeAcc > 1) { placeAcc = 0; for (const [pid, pt] of Object.entries(npcMod.POINTS || {})) if (Math.hypot(pt.x - player.x, pt.z - player.z) < 9) game.visitPlace?.(pid); for (const bb of buildings) if (player.building === bb && bb.plot) game.visitPlace?.(bb.plot.id); }
    if (player.building !== lastBuilding) { lastBuilding = player.building; if (lastBuilding && lastBuilding === home) game.events?.emit?.('home:entered', {}); }
    ui.setInterior?.(!!roomNow);
    audio.setListener?.({ x: camera.position.x, y: camera.position.y, z: camera.position.z }, camRig.yaw);
    audio.setScene?.({ area: area.music || area.id, indoor: !!roomNow, hour, weather: game.clock?.weather || 'sunny', nearWater: waterNear(player.x, player.z) });
    audio.update?.(dt);
    ui.update(dt);
    engine.tick(dt); engine.render();
  });
}
start().catch((e) => fail('start', e));
