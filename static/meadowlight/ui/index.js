// MEADOWLIGHT — the user interface (Tutorial Part 12). One call builds the whole interface over the 3D view:
//
//   import { createUI } from './ui/index.js';
//   const ui = createUI(document.getElementById('mlUi'), ctx);
//   // each frame:
//   ui.update(dt);  const move = ui.input();      // { x, y, jump, run, jog, speed, mag } (y: +1 = forward)
//   ui.prompt([{ id: 'sit', label: 'Sit', run: () => ... }]);   // context actions near the player ([] hides the bar)
//
// ctx (from main.js): { game, engine, player, playerCharacter, appearance, setAppearance(a), name, setName(n), buildings,
//   homeBuilding, createPlacement, FURNITURE, WARDROBE, createCharacter, DEFAULT_APPEARANCES, randomAppearance,
//   terrainPaint(layer, x, z, opts), audio, layout, playerPos() -> {x,z,area}, npcWhere(id) -> {x,z,area},
//   setQuality(key), getQuality(), setVolumes(obj), setCameraSensitivity(v), setTimeSpeed(v), saveNow(), resetSave(),
//   toArcade() }
//
// Returned API: { hud, menu, openMenu(tab), closeMenu(), prompt(actions), toast(text, kind, opts), showDialog(npc, opts),
//   openShop(shopId), openActivity(kind, opts), openEditor(building, opts), openCreator(opts), setInterior(on, name),
//   update(dt), input(), isBlocking(), ownsEvent(e), closeAll(), dispose() }
//
// Gesture rule for the lead's camera: ignore any pointer event with e.mlUi === true, or whose target is inside an
// element with [data-ml-ui] (ui.ownsEvent(e) does both). The UI layer has pointer-events: none except on controls.
import { UI as PAL, FLOWER, mixHex } from '../core/palette.js';
import { applyTokens } from './tokens.js';
import { createHud } from './hud.js';
import { createMenu } from './menu.js';
import { createDialogs } from './dialog.js';
import { createActivities } from './activities.js';
import { openEditor as openBuildEditor } from './editor.js';
import { openCreator as openCharCreator } from './creator.js';
import { safe, properCase } from './dom.js';
import { getItem } from '../game/items.js';

const PREFS_KEY = 'meadowlight:ui';
export function loadPrefs() { try { return JSON.parse(localStorage.getItem(PREFS_KEY)) || {}; } catch { return {}; } }
export function savePrefs(p) { try { localStorage.setItem(PREFS_KEY, JSON.stringify(p)); } catch { /* private mode */ } }

// the palette is the only colour source: write the interface tokens (ui/tokens.js, all derived from it) into CSS
export function applyPalette(el = document.documentElement) { applyTokens(el); }

export function createUI(root, ctx = {}) {
  root.classList.add('ml-ui');
  applyPalette(root.closest('.ml') || root);
  // shared SVG defs (the half-filled heart for friendship)
  root.insertAdjacentHTML('beforeend', `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs><linearGradient id="mlHalfHeart" x1="0" x2="1"><stop offset=".5" stop-color="${FLOWER.rose[1]}"/><stop offset=".5" stop-color="${mixHex(PAL.panel, PAL.panelEdge, 0.75)}"/></linearGradient></defs></svg>`);
  const prefs = { perf: false, ...loadPrefs() };
  const game = ctx.game || null;
  const overlays = [];               // open blocking layers, newest last: { name, close }
  let lastClick = 0;
  const offs = [];

  const ui = {
    ctx, prefs, savePrefs: () => savePrefs(prefs),
    isBlocking: () => overlays.length > 0,
    // true when a pointer event belongs to the interface (the camera must ignore it)
    ownsEvent: (e) => !!(e && (e.mlUi || (e.target && e.target.closest && e.target.closest('[data-ml-ui]')))),
    pushOverlay(name, close, { hideHud = false } = {}) {
      overlays.push({ name, close, hideHud }); syncHud();
      if (name !== 'confirm') ui.sound('ui_open');
    },
    popOverlay(name) { const i = overlays.findIndex((o) => o.name === name); if (i >= 0) { overlays.splice(i, 1); if (name !== 'confirm') ui.sound('ui_close'); } syncHud(); },
    hasOverlay: (name) => overlays.some((o) => o.name === name),
    closeAll() { for (const o of [...overlays].reverse()) safe(() => o.close()); },
    // interface sounds through the game's audio (audio/audio.js effect names: ui_click, ui_open, coin, levelup ...)
    sound(name) { const a = ctx.audio; if (!a || typeof a.play !== 'function') return; const now = performance.now(); if (name === 'ui_click' && now - lastClick < 70) return; if (name === 'ui_click') lastClick = now; safe(() => a.play(name)); },
    // today's daily tasks summary for the HUD chip: { done, total, next }
    dailyTasks() {
      const list = safe(() => game.quests.daily(), null); if (!list) return null;
      const next = list.find((t) => !t.done);
      return { done: list.filter((t) => t.done).length, total: list.length, next: next ? `${next.text}${next.goal > 1 ? ` (${next.progress}/${next.goal})` : ''}` : '' };
    },
  };
  function syncHud() {
    const busy = overlays.length > 0;
    hud.setBlocked(busy);
    hud.el.classList.toggle('is-busy', busy);
    hud.setVisible(!overlays.some((o) => o.hideHud));
  }

  const hud = createHud(root, ctx, ui);
  hud.setPerf(prefs.perf);
  const dialogs = createDialogs(root, ctx, ui);
  const activities = createActivities(root, ctx, ui);
  const menu = createMenu(root, ctx, ui);
  Object.assign(ui, {
    hud, menu,
    openMenu: (tab) => menu.open(tab), closeMenu: () => menu.close(),
    prompt: (actions) => hud.prompt(actions),
    toast: (text, kind, opts) => hud.toast(text, kind, opts),
    showDialog: (npc, opts) => dialogs.talk(npc, opts),
    openShop: (shopId, opts) => dialogs.shop(shopId, opts),
    openActivity: (kind, opts) => activities.open(kind, opts),
    openEditor: (building, opts) => openBuildEditor(root, ctx, ui, building || ctx.homeBuilding, opts),
    openCreator: (opts = {}) => openCharCreator(root, { createCharacter: ctx.createCharacter, WARDROBE: ctx.WARDROBE, appearance: ctx.appearance, name: ctx.name || (game && game.profile && game.profile.name), randomAppearance: ctx.randomAppearance, DEFAULT_APPEARANCES: ctx.DEFAULT_APPEARANCES, owned: (game && game.profile && game.profile.wardrobe) || [], ui, ...opts }),
    setInterior: (on, name) => hud.setInterior(on, name),
    setPerf(on) { prefs.perf = !!on; ui.savePrefs(); hud.setPerf(prefs.perf); },
    update(dt) { hud.update(dt); dialogs.update(dt); activities.update(dt); menu.update(dt); },
    input: () => hud.input(),
    dispose() { for (const f of offs) safe(f); ui.closeAll(); hud.dispose(); menu.dispose && menu.dispose(); root.querySelectorAll('svg[aria-hidden]').forEach((s) => s.remove()); },
  });

  // every tap on a control gives a soft click
  const clickSel = '.ml-btn, .ml-tab, .ml-slot, .ml-choice, .ml-swatch, .ml-seg > button, .ml-switch, .ml-li.tap, .ml-hbtn, .ml-lvl, .ml-coins, .ml-act, .ml-speed, .ml-tasks, .ml-layer, .ml-plot';
  root.addEventListener('click', (e) => { const t = e.target && e.target.closest && e.target.closest(clickSel); if (t && !t.disabled) ui.sound('ui_click'); }, true);
  const toast0 = hud.toast;
  hud.toast = (text, kind = 'info', opts = {}) => { const r = toast0(text, kind, opts); if (r && !opts.quiet) ui.sound(kind === 'level' ? (opts.icon === 'achievement' || opts.icon === 'trophy' ? 'achievement' : 'levelup') : kind === 'coin' ? 'coin' : 'notification'); return r; };

  // ---------------------------------------------------------------- what the game says, as toasts
  const ev = game && game.events;
  if (ev) {
    const on = (t, f) => offs.push(ev.on(t, (d) => { try { f(d || {}); } catch (e) { console.error('[meadowlight ui] toast for', t, e); } }));
    const itemName = (id) => { const it = getItem(id); return it ? it.name : properCase(id); };
    const villager = (id) => safe(() => game.npcs.get(id).name.split(' ')[0], properCase(id));
    on('level:up', (d) => { const u = (d.unlocks || [])[0]; hud.toast(`Level ${d.level}!${u ? ' New: ' + u.name : ''}`, 'level', { ms: 4600 }); menu.markNew('profile'); });
    const QUIET = new Set(['fishing', 'cook', 'shop', 'sell', 'chest', 'add', '']);
    on('item:got', (d) => {
      if (QUIET.has(d.source || '')) return;
      const it = getItem(d.id); if (!it) return;
      hud.toast(`+${d.n > 1 ? d.n + ' ' : ''}${it.name}${d.toStorage ? ' (sent to your chest)' : ''}`, 'good', { glyph: it.glyph, color: it.color });
      menu.markNew('inventory');
    });
    on('storage:overflow', () => hud.toast('Your bag is full: extras went to your home chest', 'warn', { icon: 'box' }));
    on('quest:daily:done', (d) => hud.toast(`Task done: ${d.text} (+${d.coins} coins)`, 'good', { icon: 'check' }));
    on('quest:daily:all', (d) => hud.toast(`All daily tasks done! +${d.coins} coins`, 'level', { icon: 'trophy', ms: 4200 }));
    on('quest:story:start', (d) => { hud.toast(`New story step: ${d.title}`, 'info', { icon: 'scroll', ms: 3800 }); menu.markNew('quests'); });
    on('achievement:unlocked', (d) => { hud.toast(`Achievement: ${d.name}`, 'level', { icon: 'achievement', ms: 4200 }); menu.markNew('quests'); });
    on('recipe:learned', (d) => { if (d.source !== 'experiment') hud.toast(`New recipe: ${d.name}`, 'good', { icon: 'pot' }); });
    on('npc:tier', (d) => hud.toast(`${villager(d.npc)} is now your ${d.name}`, 'good', { icon: 'heart', ms: 3800 }));
    on('npc:request', (d) => { hud.toast(`${villager(d.npc)} has asked you for a favour`, 'info', { icon: 'gift' }); menu.markNew('friends'); });
    on('collection:new', (d) => hud.toast(`New in your collection: ${itemName(d.id)}`, 'good', { icon: 'sparkle' }));
    on('clock:day', (d) => hud.toast(`Day ${d.day}: ${({ sunny: 'a sunny day', cloudy: 'a soft, cloudy day', rain: 'light rain today' })[d.weather] || 'a new day'}`, 'info', { icon: d.weather === 'rain' ? 'rain' : d.weather === 'cloudy' ? 'cloud' : 'sun' }));
  }
  if (game && game.profile && game.profile.settings) {
    const s = game.profile.settings;
    if (s.textSize && s.textSize !== 1) (root.closest('.ml') || root).style.setProperty('--ml-scale', s.textSize);
    if (s.reduceMotion) root.classList.add('reduce-motion');
  }
  return ui;
}
