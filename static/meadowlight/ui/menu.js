// MEADOWLIGHT — the main menu (Tutorial Part 12.5). One sheet with ten tabs:
//   Profile · Inventory · Wardrobe · Catalog · Build · Map · Quests · Friends · Settings · Arcade
// Desktop and tablets: a centred sheet with a tab rail on the left. Phone landscape: full screen with a slim icon
// rail. Phone portrait: full screen with a scrolling tab strip at the top and the details card under the list.
// Every tab redraws itself from the game's own state when it opens and after each action, so it never shows stale data.
//
// createMenu(root, ctx, ui) -> { open(tab?), close(), isOpen(), markNew(tab), update(dt), refresh(), dispose() }
import { h, H, btn, seg, range, toggle, swatches, clear, coinHTML, starsHTML, heartsHTML, fmt, properCase, safe, markUi, confirmBox, empty, hint, put } from './dom.js';
import { icon, itemIcon } from './icons.js';
import { createMapView } from './map.js';
import { createPreview } from './preview.js';
import { thumbImg } from './thumbs.js';
import { portraitHTML } from './dialog.js';
import { CLOTH, WOOD } from '../core/palette.js';
import { getItem, ITEMS, sellPrice } from '../game/items.js';
import { STORY } from '../game/quests.js';

export const TABS = [
  { id: 'profile', label: 'Profile', icon: 'user' }, { id: 'inventory', label: 'Inventory', icon: 'backpack' },
  { id: 'wardrobe', label: 'Wardrobe', icon: 'shirt' }, { id: 'catalog', label: 'Catalog', icon: 'sofa' },
  { id: 'build', label: 'Build', icon: 'hammer' }, { id: 'map', label: 'Map', icon: 'map' },
  { id: 'quests', label: 'Quests', icon: 'quest' }, { id: 'friends', label: 'Friends', icon: 'friends' },
  { id: 'settings', label: 'Settings', icon: 'gear' }, { id: 'arcade', label: 'Arcade', icon: 'gamepad' },
];
const QUALITY_KINDS = ['crop', 'flower', 'fish'];
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const KIND_NAME = { seed: 'Seeds', crop: 'Vegetable', flower: 'Flower', fish: 'Fish', ingredient: 'Ingredient', forage: 'Forage Find', dish: 'Dish', tool: 'Tool', gift: 'Gift', collectible: 'Collectible', fertiliser: 'Fertiliser', book: 'Cookbook', bag: 'Bag', permit: 'Permit', furniture: 'Furniture', clothing: 'Clothing' };
const INV_FILTERS = [
  { id: 'all', label: 'All' }, { id: 'garden', label: 'Garden', kinds: ['seed', 'crop', 'flower', 'fertiliser'] }, { id: 'fish', label: 'Fish', kinds: ['fish'] },
  { id: 'food', label: 'Food', kinds: ['dish', 'ingredient'] }, { id: 'gifts', label: 'Gifts', kinds: ['gift'] }, { id: 'finds', label: 'Finds', kinds: ['forage', 'collectible'] },
];
const SORTS = [{ id: 'kind', label: 'Type' }, { id: 'name', label: 'Name' }, { id: 'value', label: 'Value' }, { id: 'recent', label: 'Newest' }];
const SLOT_INFO = { top: ['Tops', 'shirt'], bottom: ['Bottoms', 'shirt'], dress: ['Dresses', 'shirt'], outer: ['Outerwear', 'shirt'], shoes: ['Shoes', 'walk'], hat: ['Hats', 'sun'], bag: ['Bags', 'bag'], glasses: ['Glasses', 'eye'], jewelry: ['Jewellery', 'sparkle'] };
const FURN_CAT = { sofa: 'Sofas', chair: 'Chairs', bed: 'Beds', table: 'Tables', cabinet: 'Cabinets', wardrobe: 'Wardrobes', shelf: 'Shelves', desk: 'Desks', lamp: 'Lamps', rug: 'Rugs', curtain: 'Curtains', mirror: 'Mirrors', painting: 'Paintings', plant: 'Plants', decor: 'Decor', kitchen: 'Kitchen', bath: 'Bathroom', appliance: 'Appliances', outdoor: 'Outdoor', shop: 'Shop' };

export function createMenu(root, ctx, ui) {
  const game = ctx.game || null;
  const P = game && game.profile;
  let sheet = null, scrim = null, body = null, tabsEl = null, title = null, cur = 'profile', dispose = null, mapView = null, mapT = 0;
  const marks = new Set();
  const st = { inv: { view: 'bag', filter: 'all', sort: 'kind', sel: null, text: '' }, cat: { cat: 'all', sel: null, text: '' }, ward: { slot: 'top', sel: null }, quests: 'today', friends: { sel: null }, map: { sel: null } };

  function build() {
    scrim = markUi(h('div', { class: 'ml-scrim' })); scrim.addEventListener('click', close);
    sheet = markUi(h('div', { class: 'ml-sheet', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Menu' }));
    title = h('h2', { class: 'ml-h2' }, 'Menu');
    const hi = h('div', { class: 'hi' });
    const head = h('div', { class: 'ml-sheet-head' }, hi, title, btn('', { icon: 'close', cls: 'round ghost', title: 'Close', on: close }));
    tabsEl = h('nav', { class: 'ml-tabs', role: 'tablist' });
    for (const t of TABS) {
      const b = h('button', { type: 'button', class: 'ml-tab', role: 'tab', 'data-tab': t.id, html: icon(t.icon) + `<span>${t.label}</span><i class="dot" hidden></i>` });
      b.addEventListener('click', () => show(t.id));
      tabsEl.append(b);
    }
    body = h('div', { class: 'ml-sheet-body' });
    sheet.append(head, h('div', { class: 'ml-sheet-main' }, tabsEl, body));
    sheet.head = hi;
    root.append(scrim, sheet);
    addEventListener('keydown', onKey, true);
  }
  function onKey(e) {
    if (!sheet || ui.hasOverlay('confirm')) return;
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); }
    else if ((e.key === 'ArrowRight' || e.key === 'ArrowLeft') && e.target && e.target.classList && e.target.classList.contains('ml-tab')) {
      const i = TABS.findIndex((t) => t.id === cur), n = (i + (e.key === 'ArrowRight' ? 1 : TABS.length - 1)) % TABS.length; show(TABS[n].id); tabsEl.children[n].focus();
    }
  }
  function open(tab) {
    if (!sheet) { build(); ui.pushOverlay('menu', close); }
    show(tab && TABS.some((t) => t.id === tab) ? tab : cur);
  }
  function close() {
    if (!sheet) return;
    teardown();
    const s = sheet, sc = scrim; sheet = null; scrim = null;
    s.classList.add('out'); sc.classList.add('out');
    setTimeout(() => { s.remove(); sc.remove(); }, 200);
    removeEventListener('keydown', onKey, true);
    ui.popOverlay('menu');
  }
  function teardown() { if (dispose) { safe(dispose); dispose = null; } if (mapView) { mapView.dispose(); mapView = null; } }
  function show(tab) {
    teardown(); cur = tab; marks.delete(tab); syncDots();
    const t = TABS.find((x) => x.id === tab);
    title.textContent = t.label; sheet.head.innerHTML = icon(t.icon);
    for (const b of tabsEl.children) { const on = b.dataset.tab === tab; b.classList.toggle('on', on); b.setAttribute('aria-selected', String(on)); }
    tabsEl.querySelector('.on')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    clear(body);
    const r = (RENDER[tab] || renderArcade)(body);
    if (typeof r === 'function') dispose = r;
  }
  const refresh = () => { if (sheet) { const sc = body.querySelector('.ml-scroll'); const top = sc ? sc.scrollTop : 0; show(cur); const s2 = body.querySelector('.ml-scroll'); if (s2) s2.scrollTop = top; } };
  function syncDots() { if (tabsEl) for (const b of tabsEl.children) b.querySelector('.dot').hidden = !marks.has(b.dataset.tab); ui.hud && ui.hud.setMenuDot(marks.size > 0); }

  // ======================================================================== Profile
  function renderProfile(el) {
    if (!P) return el.append(noGame());
    const pr = safe(() => game.progression.progress(), { level: P.level, into: 0, need: 1, frac: 0 });
    const avatar = h('div', { class: 'ml-avatar' });
    const pv = createPreview(avatar, { createCharacter: ctx.createCharacter, appearance: ctx.appearance, frame: 'body', spin: false });
    if (!pv.ok) avatar.append(h('div', { class: 'ph', html: icon('user') }));
    const titleId = P.records.activeTitle;
    const props = (P.data.properties || []).map((p) => (ctx.layout && ctx.layout.PLOTS.find((x) => x.id === p.plot)) || { name: properCase(p.plot) });
    const stat = (label, value, ic) => h('div', { class: 'ml-stat' }, h('small', null, label), h('b', { html: (ic ? icon(ic) : '') + `<span>${value}</span>` }));
    const S = (k) => P.statValue ? P.statValue(k) : 0;
    const achDone = Object.keys(P.achievements || {}).length, achTotal = safe(() => game.quests.achievements().length, 0);
    const fishDone = safe(() => game.fishing.completion(), null);
    const left = h('div', { class: 'ml-col' }, avatar,
      ctx.createCharacter || ui.openCreator ? btn('Edit Look', { icon: 'brush', cls: 'wide', on: () => editLook() }) : null);
    const right = h('div', { class: 'ml-col' },
      h('div', { class: 'ml-row between wrap' },
        h('div', null, h('div', { class: 'ml-h2', style: { fontSize: '1.6em' } }, P.name), h('div', { class: 'ml-sub' }, titleId ? properCase(titleId.replace(/^title_/, '')) : `Day ${safe(() => game.clock.day, 1)} in Meadowlight`)),
        btn('Rename', { icon: 'text', cls: 'small', on: () => rename() })),
      h('div', { class: 'ml-card' },
        h('div', { class: 'ml-row between' }, h('b', null, `Level ${pr.level}`), h('span', { class: 'ml-sub' }, pr.need === Infinity ? 'Highest Level' : `${fmt(pr.into)} / ${fmt(pr.need)} XP`)),
        h('div', { class: 'ml-meter xp', style: { marginTop: '8px' } }, h('i', { style: { width: (Math.min(1, pr.frac) * 100).toFixed(1) + '%' } }))),
      h('div', { class: 'ml-stats' },
        stat('Coins', fmt(P.coins), 'coin'), stat('Energy', Math.round(P.energy) + ' / 100', 'energy'), stat('Mood', Math.round(P.mood) + ' / 100', 'smile'),
        stat('Achievements', `${achDone} / ${achTotal}`, 'trophy'), stat('Fish Book', fishDone ? `${fishDone.caught} / ${fishDone.total}` : '0', 'fish'),
        stat('Recipes', safe(() => game.cooking.known().length, 0), 'pot')),
      h('div', { class: 'ml-label' }, 'Owned Properties'),
      h('div', { class: 'ml-list' }, props.map((p) => h('div', { class: 'ml-li' }, h('div', { class: 'lic', html: icon('home') }), h('div', { class: 'lt' }, h('b', null, p.name || 'Your Home'), h('small', null, 'Rose Avenue, Residential District'))))),
      h('div', { class: 'ml-label' }, 'Records'),
      h('div', { class: 'ml-stats' },
        stat('Days Played', S('days_played') + 1), stat('Fish Caught', S('fish_caught')), stat('Crops Harvested', S('crops_harvested')), stat('Flowers Picked', S('flowers_harvested')),
        stat('Dishes Cooked', S('dishes_cooked')), stat('Gifts Given', S('gifts_given')), stat('Coins Earned', fmt(S('coins_earned'))), stat('Areas Visited', `${(P.records.areasVisited || []).length} / 8`)),
      buffsCard());
    el.append(h('div', { class: 'ml-scroll', style: { height: '100%' } }, h('div', { class: 'ml-prof' }, left, right)));
    return () => pv.dispose();
  }
  function buffsCard() {
    const list = safe(() => P.activeBuffs(game.clock.total), []);
    if (!list.length) return null;
    const NAMES = { cozy: ['Cozy Glow', '+15% experience'], luck: ['Fishing Luck', 'Rarer fish bite'], green: ['Green Thumb', 'Better crops'], charm: ['Charm', '+25% friendship'], swift: ['Light Feet', 'Walk faster'], focus: ['Steady Hand', 'Calmer fishing line'] };
    return h('div', null, h('div', { class: 'ml-label', style: { marginBottom: '8px' } }, 'Active Effects'),
      h('div', { class: 'ml-list' }, list.map((b) => h('div', { class: 'ml-li' }, h('div', { class: 'lic', html: icon('sparkle') }), h('div', { class: 'lt' }, h('b', null, (NAMES[b.kind] || [properCase(b.kind)])[0]), h('small', null, `${(NAMES[b.kind] || [, ''])[1]} · ${Math.max(1, Math.round(b.minsLeft / 60 * 10) / 10)} h left`))))));
  }
  async function rename() {
    const inp = h('input', { class: 'ml-input', value: P.name, maxlength: 24, 'aria-label': 'Name' });
    const box = markUi(h('div', { class: 'ml-confirm' }, h('h2', { class: 'ml-h2' }, 'Your Name'), h('p', { class: 'ml-p' }, 'Up to 24 letters.'), inp));
    const sc = markUi(h('div', { class: 'ml-scrim', style: { zIndex: 39 } }));
    const done = (ok) => { if (ok) { const n = inp.value.trim().slice(0, 24); if (n) { P.name = n; ctx.setName && ctx.setName(n); } } box.remove(); sc.remove(); ui.popOverlay('confirm'); refresh(); };
    box.append(h('div', { class: 'ml-row', style: { marginTop: '14px' } }, btn('Cancel', { on: () => done(false) }), btn('Save', { cls: 'primary', on: () => done(true) })));
    inp.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter') done(true); if (e.key === 'Escape') done(false); });
    sc.addEventListener('click', () => done(false));
    ui.pushOverlay('confirm', () => done(false));
    root.append(sc, box); inp.focus(); inp.select();
  }
  async function editLook() {
    close();
    const r = await ui.openCreator({ title: 'Edit Your Look' });
    if (r && r.appearance) { if (ctx.setAppearance) ctx.setAppearance(r.appearance); else safe(() => { ctx.appearance = r.appearance; }); if (r.name && r.name !== P.name) { P.name = r.name; ctx.setName && ctx.setName(r.name); } }
  }

  // ======================================================================== Inventory
  function renderInventory(el) {
    if (!P) return el.append(noGame());
    const S = st.inv;
    const views = [{ id: 'bag', label: 'Bag', icon: 'backpack' }, { id: 'chest', label: 'Home Chest', icon: 'box' }, { id: 'furniture', label: 'Furniture', icon: 'sofa' }, { id: 'keys', label: 'Tools & Books', icon: 'book' }];
    const top = h('div', { class: 'ml-toolbar' }, h('div', { class: 'ml-hscroll fade', style: { maxWidth: '100%' } }, seg(views, S.view, (v) => { S.view = v; S.sel = null; refresh(); })));
    const grid = h('div', { class: 'ml-inv' });
    const list = h('div', { class: 'ml-scroll' });
    const detail = h('div', { class: 'ml-detail' });
    let entries = [];
    if (S.view === 'bag' || S.view === 'chest') {
      const f = INV_FILTERS.find((x) => x.id === S.filter) || INV_FILTERS[0];
      const si = SORTS.findIndex((x) => x.id === S.sort);
      top.append(btn('Sort: ' + SORTS[Math.max(0, si)].label, { icon: 'sort', cls: 'small ml-sortbtn', title: 'Sort: ' + SORTS[Math.max(0, si)].label, on: () => { S.sort = SORTS[(si + 1) % SORTS.length].id; refresh(); } }));
      const filt = h('div', { class: 'ml-toolbar' }, h('div', { class: 'ml-hscroll fade', style: { maxWidth: '100%' } }, seg(INV_FILTERS.map((x) => ({ id: x.id, label: x.label })), S.filter, (v) => { S.filter = v; S.sel = null; refresh(); })));
      entries = P.list({ kind: f.kinds || null, sort: S.sort, from: S.view === 'chest' ? 'storage' : 'inventory' }).map((x) => ({ key: x.id + '|' + x.q, id: x.id, n: x.n, q: x.q, item: x.item }));
      if (S.view === 'bag') {
        const used = P.usedSlots(), cap = P.capacity;
        filt.append(h('div', { class: 'ml-capacity', title: `${used} of ${cap} slots used` }, h('div', { class: 'ml-meter' }, h('i', { style: { width: Math.min(100, used / cap * 100) + '%', background: used >= cap ? 'var(--ml-warn)' : '' } })), h('span', null, `${used}/${cap}`)));
      }
      list.append(filt);
      for (const e of entries) grid.append(slotBtn(e, S));
      if (S.view === 'bag' && S.filter === 'all') for (let i = entries.length; i < P.capacity; i++) grid.append(h('div', { class: 'ml-slot empty', 'aria-hidden': 'true' }));
      if (!entries.length && (S.view === 'chest' || S.filter !== 'all')) list.append(empty(S.view === 'chest' ? 'box' : 'backpack', S.view === 'chest' ? 'Your home chest is empty. When your bag is full, extras come here.' : 'Nothing of this kind in your bag.'));
    } else if (S.view === 'furniture') {
      entries = Object.entries(P.furniture || {}).filter(([, n]) => n > 0).map(([id, n]) => { const def = (ctx.FURNITURE || []).find((f) => f.id === id); return { key: 'f|' + id, id, n, q: 1, furniture: def, item: { name: def ? def.name : properCase(id), kind: 'furniture', glyph: 'chair', color: WOOD.honey } }; });
      for (const e of entries) grid.append(slotBtn(e, S));
      if (!entries.length) list.append(empty('sofa', 'Your furniture box is empty. Buy pieces from the Catalog or at Cosy Corner Furnishings.'));
    } else {
      const ids = [...(P.tools || []), ...(P.data.permits || []), ...(P.data.books || [])];
      entries = ids.map((id) => ({ key: 'k|' + id, id, n: 1, q: 1, item: getItem(id) })).filter((e) => e.item);
      for (const e of entries) grid.append(slotBtn(e, S));
    }
    list.append(grid);
    const sel = entries.find((e) => e.key === S.sel) || null;
    drawInvDetail(detail, sel, S);
    el.append(top, h('div', { class: 'ml-split' }, list, detail));
  }
  function slotBtn(e, S) {
    const b = h('button', { type: 'button', class: 'ml-slot' + (S.sel === e.key ? ' on' : ''), 'aria-label': `${e.item.name}${e.n > 1 ? ', ' + e.n : ''}` });
    if (e.furniture) { const im = thumbImg(e.id, { size: 160 }); im.style.cssText = 'width:84%;height:84%;object-fit:contain'; b.append(im); }
    else b.insertAdjacentHTML('beforeend', itemIcon(e.item.glyph, e.item.color));
    if (e.n > 1) b.append(h('span', { class: 'n' }, fmt(e.n)));
    if (QUALITY_KINDS.includes(e.item.kind) && e.q > 1) b.append(h('span', { class: 'q', html: icon('star').repeat(e.q) }));
    b.addEventListener('click', () => { S.sel = S.sel === e.key ? null : e.key; refresh(); });
    return b;
  }
  function drawInvDetail(d, e, S) {
    clear(d);
    if (!e) { d.classList.add('is-empty'); d.append(empty('info', 'Tap an item to see what it is and what you can do with it.')); return; }
    d.classList.remove('is-empty');
    const it = e.item;
    const big = h('div', { class: 'big' });
    if (e.furniture) big.append(thumbImg(e.id, { size: 192 })); else big.innerHTML = itemIcon(it.glyph, it.color);
    d.append(h('div', { class: 'dhead' }, big, h('div', { class: 'dt' }, h('div', { class: 'ml-h3' }, it.name), h('div', { class: 'ml-row wrap dbadges' }, h('span', { class: 'ml-badge' }, KIND_NAME[it.kind] || properCase(it.kind)), QUALITY_KINDS.includes(it.kind) ? H(starsHTML(e.q)) : null))));
    if (it.desc || (e.furniture && e.furniture.desc)) d.append(h('p', { class: 'ml-p' }, it.desc || e.furniture.desc));
    if (it.kind === 'dish' && it.buff) d.append(h('div', { class: 'kv' }, h('span', null, 'Energy'), h('span', null, '+' + it.buff.energy)), h('div', { class: 'kv' }, h('span', null, 'Mood'), h('span', null, '+' + it.buff.mood)));
    d.append(h('div', { class: 'kv' }, h('span', null, S.view === 'furniture' ? 'In Your Box' : 'Amount'), h('span', null, fmt(e.n))));
    if (it.sell && S.view !== 'keys') d.append(h('div', { class: 'kv' }, h('span', null, 'Sells For'), h('span', { html: coinHTML(sellPrice(e.id, e.q)) + ' <span class="ml-sub">each</span>' })));
    if (e.furniture) d.append(h('div', { class: 'kv' }, h('span', null, 'Size'), h('span', null, e.furniture.size.map((v) => v.toFixed(1)).join(' × ') + ' m')));
    const acts = h('div', { class: 'acts' });
    const crateOpen = safe(() => game.shop.isOpen('crate'), false);
    if (S.view === 'bag') {
      if (it.kind === 'dish') acts.append(btn('Eat', { icon: 'eat', cls: 'mint', on: () => { const r = game.eat ? game.eat(e.id) : { ok: !!P.eat(e.id, game.clock.total) }; ui.toast(r.ok ? `You enjoyed the ${it.name}.` : 'You can\'t eat that now.', r.ok ? 'good' : 'warn', { glyph: it.glyph, color: it.color }); refresh(); } }));
      if (it.sell && crateOpen) {
        acts.append(btn('Sell 1', { icon: 'coin', on: () => sell(e, 1) }));
        if (e.n > 1) acts.append(btn('Sell All', { icon: 'sell', on: () => sell(e, e.n) }));
      }
      acts.append(btn('To Chest', { icon: 'box', on: () => { P.toStorage(e.id, e.n, e.q); S.sel = null; ui.toast(`${it.name} put in your home chest.`, 'info', { icon: 'box' }); refresh(); } }));
      if (it.kind === 'seed') d.append(hint('Plant it in a garden plot: walk to your garden and tap Plant.'));
      if (it.kind === 'fertiliser') d.append(hint('Use it on a planted garden plot before it ripens.'));
      if (it.kind === 'gift' || it.kind === 'flower' || it.kind === 'dish') d.append(hint('Talk to a villager and choose Gift to give it.'));
      if (it.sell && !crateOpen) d.append(hint('Sell it at a shop that buys this kind of thing. The shipping crate at home opens at level 3.'));
    } else if (S.view === 'chest') {
      acts.append(btn('Take 1', { icon: 'backpack', cls: 'mint', on: () => take(e, 1) }));
      if (e.n > 1) acts.append(btn('Take All', { icon: 'backpack', on: () => take(e, e.n) }));
    } else if (S.view === 'furniture') {
      acts.append(btn('Place at Home', { icon: 'hammer', cls: 'primary', on: () => { close(); ui.openEditor(ctx.homeBuilding, { mode: 'furniture', place: e.id }); } }));
    }
    if (acts.children.length) d.append(acts);
  }
  function sell(e, n) {
    const r = game.shop.sell(e.id, n, e.q, 'crate');
    if (r.ok) ui.toast(`Sold ${n} ${e.item.name} for ${fmt(r.earned)} coins.`, 'coin', { icon: 'coin' }); else ui.toast('That can\'t be sold here.', 'warn');
    if (P.count(e.id, e.q) === 0) st.inv.sel = null; refresh();
  }
  function take(e, n) {
    const ok = P.fromStorage(e.id, n, e.q);
    ui.toast(ok ? `${e.item.name} is in your bag.` : 'Your bag is full.', ok ? 'good' : 'warn', { glyph: e.item.glyph, color: e.item.color });
    refresh();
  }

  // ======================================================================== Wardrobe
  // appearance.outfit = { slot: wardrobe id | null }, appearance.outfitColors = { slot: hex | [hex, hex, hex] }
  // (char/character.js). Saved outfits live in game.external.wardrobeOutfits ([{ name, outfit, outfitColors }]).
  function renderWardrobe(el) {
    const W = ctx.WARDROBE || [];
    if (!P || !W.length) return el.append(empty('shirt', 'The wardrobe opens once the clothing catalog is loaded.'));
    const S = st.ward;
    const ORDER = Object.keys(SLOT_INFO);
    const slotIds = [...new Set(W.map((w) => w.slot))].sort((a, b) => ORDER.indexOf(a) - ORDER.indexOf(b));
    if (!slotIds.includes(S.slot)) S.slot = slotIds[0];
    const avatar = h('div', { class: 'ml-avatar ml-ward-av' });
    const pv = createPreview(avatar, { createCharacter: ctx.createCharacter, appearance: ctx.appearance, frame: 'body' });
    if (!pv.ok) avatar.append(h('div', { class: 'ph', html: icon('user') }));
    const listBox = h('div', { class: 'ml-scroll' }), detail = h('div', { class: 'ml-detail' });
    el.append(h('div', { class: 'ml-split ml-ward' }, avatar, listBox, detail));
    const draw = () => {
      const a = ctx.appearance || {}, outfit = a.outfit || {}, oc = a.outfitColors || {};
      const owned = ownedClothes();
      const top = listBox.scrollTop; clear(listBox); clear(detail);
      const slotSeg = seg(slotIds.map((s) => ({ id: s, label: (SLOT_INFO[s] || [properCase(s)])[0] })), S.slot, (v) => { S.slot = v; S.sel = null; draw(); }); slotSeg.classList.add('wrap');
      listBox.append(h('div', { style: { marginBottom: '10px' } }, slotSeg));
      const items = W.filter((w) => w.slot === S.slot).sort((x, y) => (owned.has(y.id) - owned.has(x.id)) || (x.unlockLevel || 1) - (y.unlockLevel || 1));
      const grid = h('div', { class: 'ml-inv', style: { gridTemplateColumns: 'repeat(auto-fill, minmax(92px, 1fr))' } });
      const wearing = outfit[S.slot] || null;
      if (!['top', 'bottom'].includes(S.slot)) grid.append(card({ id: null, name: 'None' }, !wearing, true));
      for (const w of items) grid.append(card(w, wearing === w.id, owned.has(w.id)));
      function card(w, on, have) {
        const b = h('button', { type: 'button', class: 'ml-slot ml-cloth' + (on ? ' on' : '') + (have ? '' : ' locked'), 'aria-label': w.name + (have ? '' : ', not owned') });
        b.innerHTML = (w.id ? itemIcon(glyphFor(w.slot), firstHex(on ? oc[w.slot] : null) || toHex((w.colors || [])[0]) || CLOTH.rose) : icon('close')) + `<span class="nm">${esc(w.name)}</span>`;
        if (on) b.append(h('span', { class: 'eq', html: icon('check') }));
        if (!have) b.append(h('span', { class: 'lk', html: icon('lock') }));
        b.addEventListener('click', () => { S.sel = w.id; if (have) equip(S.slot, w.id); else draw(); });
        return b;
      }
      listBox.append(grid); listBox.scrollTop = top;
      const selW = W.find((w) => w.id === (S.sel || wearing) && w.slot === S.slot);
      if (selW) {
        const have = owned.has(selW.id);
        detail.append(h('div', { class: 'ml-h3', style: { textAlign: 'left' } }, selW.name), h('div', { class: 'ml-row wrap', style: { gap: '6px' } }, h('span', { class: 'ml-badge' }, (SLOT_INFO[selW.slot] || [properCase(selW.slot)])[0]), h('span', { class: 'ml-badge mint' }, properCase(selW.category))));
        if (!have) detail.append(hint(`Buy it at Thread & Bloom${selW.unlockLevel > 1 ? ` (from level ${selW.unlockLevel})` : ''} for ${fmt(selW.price)} coins.`));
        else if (selW.colorable !== false && wearing === selW.id) {
          const cur = oc[selW.slot], cols = Array.isArray(cur) ? cur : cur ? [cur] : (selW.colors || []).map(toHex);
          const n = Math.max(1, (selW.colors || []).length);
          ['Main Colour', 'Second Colour', 'Accent'].slice(0, n).forEach((lab, i) => detail.append(h('div', { class: 'ml-label' }, lab), swatches(CLOTH, toHex(cols[i]) || toHex((selW.colors || [])[i]), (hex) => recolor(selW, i, hex))));
        }
      } else detail.append(h('div', { class: 'ml-sub' }, 'Tap a piece you own to wear it. Pieces you are wearing can be recoloured.'));
      detail.append(outfitsCard());
    };
    // (ctx.setAppearance announces 'outfit:changed' itself; without it the menu does)
    function setLook(next) { if (ctx.setAppearance) ctx.setAppearance(next); else { safe(() => { ctx.appearance = next; }); game && game.events && game.events.emit('outfit:changed', {}); } pv.setAppearance && pv.setAppearance(next); draw(); }
    function equip(slot, id) {
      const a = ctx.appearance || {}, outfit = { ...(a.outfit || {}) }, oc = { ...(a.outfitColors || {}) };
      if (outfit[slot] === id && id) { draw(); return; }
      outfit[slot] = id || null; delete oc[slot];
      const byId = Object.fromEntries(W.map((w) => [w.id, w]));
      if (slot === 'dress' && id) { const over = byId[id] && byId[id].spec && byId[id].spec.overTop; if (!over) outfit.top = null; outfit.bottom = null; }
      if ((slot === 'top' || slot === 'bottom') && id && outfit.dress) { const over = byId[outfit.dress] && byId[outfit.dress].spec && byId[outfit.dress].spec.overTop; if (!(over && slot === 'top')) outfit.dress = null; }
      completeOutfit(outfit, W, ownedClothes());
      setLook({ ...a, outfit, outfitColors: oc });
    }
    function recolor(w, i, hex) {
      const a = ctx.appearance || {}, oc = { ...(a.outfitColors || {}) }, cur = oc[w.slot];
      const cols = Array.isArray(cur) ? [...cur] : cur ? [cur] : (w.colors || []).map(toHex);
      cols[i] = hex; oc[w.slot] = cols.length === 1 ? cols[0] : cols;
      setLook({ ...a, outfitColors: oc });
    }
    function outfitsCard() {
      const saved = (game && game.external && game.external.wardrobeOutfits) || [];
      const box = h('div', { class: 'ml-col', style: { marginTop: 'auto', gap: '8px', paddingTop: '8px' } }, h('div', { class: 'ml-label' }, 'Saved Outfits'));
      if (!saved.length) box.append(h('div', { class: 'ml-sub' }, 'Save what you are wearing to switch back in one tap.'));
      saved.forEach((o, i) => box.append(h('div', { class: 'ml-row' }, btn(o.name, { cls: 'small wide', icon: 'shirt', on: () => { const a = ctx.appearance || {}; setLook({ ...a, outfit: { ...o.outfit }, outfitColors: { ...(o.outfitColors || {}) } }); ui.toast(`Wearing ${o.name}.`, 'good', { icon: 'shirt' }); } }),
        btn('', { icon: 'trash', cls: 'small round ghost', title: 'Delete', on: () => { saved.splice(i, 1); draw(); } }))));
      box.append(btn('Save This Outfit', { icon: 'save', cls: 'mint wide', on: () => {
        if (!game || !game.external) return;
        const list = Array.isArray(game.external.wardrobeOutfits) ? game.external.wardrobeOutfits : (game.external.wardrobeOutfits = []);
        if (list.length >= 8) { ui.toast('You can keep up to 8 outfits. Delete one first.', 'warn'); return; }
        const a = ctx.appearance || {};
        list.push({ name: `Outfit ${list.length + 1}`, outfit: { ...(a.outfit || {}) }, outfitColors: JSON.parse(JSON.stringify(a.outfitColors || {})) });
        ui.toast('Outfit saved.', 'good', { icon: 'save' }); draw();
      } }));
      return box;
    }
    draw();
    return () => pv.dispose();
  }
  // nobody walks out half dressed: without a dress, a missing top or bottom is filled from what the player owns
  function completeOutfit(outfit, W, owned) {
    if (outfit.dress) return outfit;
    for (const slot of ['top', 'bottom']) if (!outfit[slot]) { const w = W.find((x) => x.slot === slot && owned.has(x.id)) || W.find((x) => x.slot === slot && (x.unlockLevel || 1) <= 1); if (w) outfit[slot] = w.id; }
    return outfit;
  }
  // clothes the player can wear: bought ones, plus what they are wearing now (their starting clothes)
  function ownedClothes() { const s = new Set(P.wardrobe || []); const o = (ctx.appearance && ctx.appearance.outfit) || {}; for (const v of Object.values(o)) if (v) s.add(v); for (const w of ctx.WARDROBE || []) if (!w.price) s.add(w.id); return s; }
  const glyphFor = (slot) => ({ shoes: 'shoe', hat: 'hat', bag: 'bag', glasses: 'gem', jewelry: 'gem' })[slot] || 'shirt';
  const toHex = (c) => (!c ? null : c[0] === '#' ? c : CLOTH[c] || null);
  const firstHex = (c) => toHex(Array.isArray(c) ? c[0] : c);

  // ======================================================================== Catalog
  function renderCatalog(el) {
    const F = ctx.FURNITURE || [];
    if (!P || !F.length) return el.append(empty('sofa', 'The catalog opens once the furniture catalog is loaded.'));
    const S = st.cat;
    const cats = ['all', ...new Set(F.map((f) => f.category))];
    const bar = h('div', { class: 'ml-toolbar' }, h('div', { class: 'ml-hscroll fade', style: { maxWidth: '100%' } }, seg(cats.map((c) => ({ id: c, label: c === 'all' ? 'All' : FURN_CAT[c] || properCase(c) })), S.cat, (v) => { S.cat = v; S.sel = null; refresh(); })));
    const list = F.filter((f) => S.cat === 'all' || f.category === S.cat).sort((a, b) => (a.unlockLevel || 1) - (b.unlockLevel || 1) || a.price - b.price);
    const grid = h('div', { class: 'ml-inv', style: { gridTemplateColumns: 'repeat(auto-fill, minmax(112px, 1fr))' } });
    for (const f of list) {
      const locked = (f.unlockLevel || 1) > P.level, have = (P.furniture[f.id] || 0);
      const b = h('button', { type: 'button', class: 'ml-slot ml-card3' + (S.sel === f.id ? ' on' : '') + (locked ? ' locked' : ''), 'aria-label': `${f.name}, ${f.price} coins` });
      b.append(thumbImg(f.id, { size: 160 }), h('span', { class: 'nm' }, f.name));
      b.append(h('span', { class: 'pr', html: locked ? `${icon('lock')} Lv ${f.unlockLevel}` : coinHTML(f.price) }));
      if (have) b.append(h('span', { class: 'n', style: { top: '6px', bottom: 'auto' } }, '×' + have));
      b.addEventListener('click', () => { S.sel = S.sel === f.id ? null : f.id; refresh(); });
      grid.append(b);
    }
    const d = h('div', { class: 'ml-detail' });
    const f = F.find((x) => x.id === S.sel);
    if (!f) { d.classList.add('is-empty'); d.append(empty('sofa', 'Tap a piece to see it larger, then buy it for your furniture box.')); }
    else {
      const locked = (f.unlockLevel || 1) > P.level;
      const big = h('div', { class: 'big wide' }, thumbImg(f.id, { size: 320 }));
      d.append(h('div', { class: 'dhead' }, big, h('div', { class: 'dt' }, h('div', { class: 'ml-h3' }, f.name),
        h('div', { class: 'ml-row wrap dbadges' }, h('span', { class: 'ml-badge' }, FURN_CAT[f.category] || properCase(f.category)), f.interact ? h('span', { class: 'ml-badge mint' }, properCase(f.interact.label || f.interact.kind)) : null, f.light ? h('span', { class: 'ml-badge warn' }, 'Lights Up') : null))),
        h('div', { class: 'kv' }, h('span', null, 'Size'), h('span', null, f.size.map((v) => v.toFixed(1)).join(' × ') + ' m')),
        h('div', { class: 'kv' }, h('span', null, 'Colours'), h('span', null, (f.colorable || []).length ? (f.colorable || []).map(properCase).join(', ') : 'Fixed')),
        h('div', { class: 'kv' }, h('span', null, 'You Own'), h('span', null, String(P.furniture[f.id] || 0))),
        h('div', { class: 'kv' }, h('span', null, 'Price'), h('span', { html: coinHTML(f.price) })));
      if (locked) d.append(hint(`Opens at level ${f.unlockLevel}.`));
      d.append(h('div', { class: 'acts', style: { gridTemplateColumns: '1fr' } }, btn(locked ? `Level ${f.unlockLevel}` : `Buy for ${fmt(f.price)}`, { icon: locked ? 'lock' : 'coin', cls: 'primary', disabled: locked || P.coins < f.price, on: () => buyFurniture(f) })));
      if (!locked && P.coins < f.price) d.append(h('div', { class: 'ml-sub', style: { textAlign: 'center' } }, `You need ${fmt(f.price - P.coins)} more coins.`));
    }
    const listBox = h('div', { class: 'ml-scroll' }, grid);
    el.append(bar, h('div', { class: 'ml-split' }, listBox, d));
  }
  function buyFurniture(f) {
    if (!P.spend(f.price, 'catalog')) { ui.toast('Not enough coins.', 'warn', { icon: 'coin' }); return; }
    ui.sound && ui.sound('ui_buy');
    const r = ITEMS['furniture:' + f.id] ? P.add('furniture:' + f.id, 1, 1, 'shop') : null;
    if (!r || !r.added) P.furniture[f.id] = (P.furniture[f.id] || 0) + 1;
    game.events && game.events.emit('shop:bought', { shop: 'catalog', item: 'furniture:' + f.id, kind: 'furniture', n: 1, cost: f.price });
    ui.toast(`${f.name} is in your furniture box.`, 'good', { icon: 'sofa' });
    refresh();
  }

  // ======================================================================== Build
  function renderBuild(el) {
    const home = ctx.homeBuilding;
    const permits = (P && P.data.permits) || [];
    const card = (ic, name, text, mode, extra = null) => {
      const b = h('button', { type: 'button', class: 'ml-li tap', disabled: !home });
      b.append(h('div', { class: 'lic', html: icon(ic) }), h('div', { class: 'lt' }, h('b', null, name), h('small', null, text)), h('div', { class: 'lr', html: icon('chevR') }));
      b.addEventListener('click', () => { close(); ui.openEditor(home, { mode }); });
      return b;
    };
    el.append(h('div', { class: 'ml-scroll', style: { height: '100%' } },
      h('div', { class: 'ml-section' }, h('p', { class: 'ml-p' }, 'Make your home your own: paint it, change the windows and door, choose wallpaper and floors, arrange your furniture and design your garden.'),
        home ? null : hint('Your home is not ready yet.')),
      h('div', { class: 'ml-list' },
        card('roof', 'Exterior', 'Wall and roof colours, door and window styles.', 'exterior'),
        card('wall', 'Interior', 'Wallpaper, paint and flooring, room by room.', 'interior'),
        card('sofa', 'Furniture', 'Place, move, turn, resize and recolour your furniture.', 'furniture'),
        card('brush', 'Garden', 'Paint grass, paths, sand, moss and flowers on your plot.', 'garden')),
      h('div', { class: 'ml-section', style: { marginTop: '18px' } }, h('div', { class: 'ml-label' }, 'Permits'),
        h('div', { class: 'ml-list' }, Object.values(ITEMS).filter((i) => i.kind === 'permit').map((it) => {
          const have = permits.includes(it.id);
          return h('div', { class: 'ml-li' + (have ? '' : ' done'), style: have ? null : { opacity: 0.72 } }, h('div', { class: 'lic' + (have ? ' done' : ''), html: icon(have ? 'check' : 'scroll') }),
            h('div', { class: 'lt' }, h('b', { style: { textDecoration: 'none' } }, it.name), h('small', null, it.desc)), h('div', { class: 'lr' }, have ? h('span', { class: 'ml-badge good' }, 'Owned') : h('span', { class: 'ml-badge' }, `Lv ${it.unlock} · Town Hall`)));
        })))));
  }

  // ======================================================================== Map
  function renderMap(el) {
    if (!ctx.layout) return el.append(empty('map', 'The map needs the world plan.'));
    const box = h('div', { class: 'ml-mapbox' });
    const side = h('div', { class: 'ml-detail' });
    const zoom = h('div', { class: 'ml-mapzoom' }, btn('', { icon: 'plus', title: 'Zoom In', on: () => mapView.zoomBy(1.4) }), btn('', { icon: 'minus', title: 'Zoom Out', on: () => mapView.zoomBy(1 / 1.4) }), btn('', { icon: 'pin', title: 'Centre on Me', on: () => mapView.center() }));
    box.append(zoom);
    el.append(h('div', { class: 'ml-mapwrap' }, box, side));
    mapView = createMapView(box, { layout: ctx.layout, game, playerPos: ctx.playerPos ? () => { const p = ctx.playerPos(); if (p && p.yaw == null && ctx.player && Number.isFinite(ctx.player.yaw)) p.yaw = ctx.player.yaw; return p; } : null, npcWhere: ctx.npcWhere, onSelect: (i) => { st.map.sel = i; drawSide(); } });
    box.insertBefore(mapView.canvas, zoom);
    const drawSide = () => {
      clear(side);
      const s = st.map.sel;
      if (s) {
        side.append(h('div', { class: 'ml-row' }, h('div', { class: 'lic', style: { width: '44px', height: '44px', borderRadius: '14px', display: 'grid', placeItems: 'center', background: 'var(--ml-panel)', flex: 'none' }, html: icon({ shop: 'shop', fishing: 'fish', garden: 'sprout', home: 'home', person: 'user', area: 'map' }[s.kind] || 'pin') }), h('div', { class: 'ml-h3', style: { textAlign: 'left' } }, s.name)));
        const extra = mapInfo(s); if (extra) side.append(extra);
      } else side.append(h('div', { class: 'ml-sub' }, 'Tap a place or a pin to read about it. Drag to move, pinch or scroll to zoom.'));
      const lay = mapView.layers;
      const chips = h('div', { class: 'ml-maplayers' });
      for (const [k, label, color, ic] of [['shops', 'Shops', 'var(--ml-accent)', 'shop'], ['fishing', 'Fishing', 'var(--ml-accent3)', 'fish'], ['gardens', 'Gardens', 'var(--ml-good)', 'sprout'], ['people', 'Villagers', 'var(--ml-pin-people)', 'user']]) {
        const b = h('button', { type: 'button', class: 'ml-layer' + (lay[k] ? ' on' : ''), 'aria-pressed': String(!!lay[k]), '--c': color, html: `<i>${icon(ic)}</i><span>${label}</span>` });
        b.addEventListener('click', () => { const on = !mapView.layers[k]; mapView.setLayers({ [k]: on }); b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); });
        chips.append(b);
      }
      side.append(h('div', { class: 'ml-label', style: { marginTop: '6px' } }, 'Show on Map'), chips);
    };
    drawSide();
    if (st.map.sel) mapView.select(st.map.sel);
  }
  function mapInfo(s) {
    const box = h('div', { class: 'ml-col', style: { gap: '8px' } });
    if (s.desc) box.append(h('p', { class: 'ml-p' }, s.desc));
    if (s.kind === 'shop' && game && game.shop) {
      const sh = game.shop.shops[s.id];
      if (sh) {
        const open = game.shop.isOpen(s.id), hh = (v) => `${String(Math.floor(v)).padStart(2, '0')}:${String(Math.round((v % 1) * 60)).padStart(2, '0')}`;
        box.append(h('div', { class: 'ml-row wrap' }, h('span', { class: 'ml-badge ' + (open ? 'good' : 'bad') }, open ? 'Open Now' : 'Closed'), h('span', { class: 'ml-badge' }, sh.hours[1] - sh.hours[0] >= 24 ? 'Always Open' : `${hh(sh.hours[0])} – ${hh(sh.hours[1])}`)));
        const keeper = sh.keeper && safe(() => game.npcs.get(sh.keeper).name, null); if (keeper) box.append(h('div', { class: 'ml-sub' }, `Run by ${keeper}`));
      }
    }
    if (s.kind === 'fishing' && game && game.fishing) {
      const open = game.fishing.isOpen(s.id);
      box.append(h('div', { class: 'ml-row wrap' }, h('span', { class: 'ml-badge ' + (open ? 'good' : 'warn') }, open ? 'Open' : 'Opens Later'), h('span', { class: 'ml-badge blue' }, properCase(s.water))));
      const known = safe(() => game.fishing.preview(s.id).filter((x) => x.known).map((x) => x.name), []);
      if (known.length) box.append(h('div', { class: 'ml-sub' }, 'Biting now: ' + known.slice(0, 5).join(', ')));
    }
    if (s.kind === 'person') box.append(h('div', { class: 'ml-sub' }, `Now: ${s.place || 'out and about'}${s.act ? ' · ' + properCase(s.act) : ''}`));
    if (s.kind === 'area' && ctx.layout) {
      const here = ctx.layout.PLOTS.filter((p) => p.name && ctx.layout.areaAt(p.x, p.z).id === s.id).map((p) => p.name);
      if (here.length) box.append(h('div', { class: 'ml-label' }, 'Places Here'), h('div', { class: 'ml-row wrap', style: { gap: '6px' } }, here.map((n) => h('span', { class: 'ml-badge peach' }, n))));
      const visited = P && (P.records.areasVisited || []).includes(s.id);
      box.append(h('span', { class: 'ml-badge ' + (visited ? 'good' : '') }, visited ? 'Visited' : 'Not Visited Yet'));
    }
    return box;
  }

  // ======================================================================== Quests
  function renderQuests(el) {
    if (!game || !game.quests) return el.append(noGame());
    const Q = game.quests;
    const tabs = h('div', { class: 'ml-toolbar' }, seg([{ id: 'today', label: 'Today', icon: 'calendar' }, { id: 'story', label: 'Story', icon: 'scroll' }, { id: 'achievements', label: 'Achievements', icon: 'trophy' }], st.quests, (v) => { st.quests = v; refresh(); }));
    const sc = h('div', { class: 'ml-scroll', style: { flex: '1 1 auto', minHeight: 0 } });
    if (st.quests === 'today') {
      const list = safe(() => Q.daily(), []);
      const done = list.filter((t) => t.done).length;
      sc.append(h('div', { class: 'ml-card', style: { marginBottom: '12px' } }, h('div', { class: 'ml-row between' }, h('b', null, `${done} of ${list.length} Done Today`), h('span', { class: 'ml-sub' }, safe(() => Q.dailyBonusDone(), false) ? 'Bonus Collected' : 'All Done: +250 Coins and Seeds')),
        h('div', { class: 'ml-meter', style: { marginTop: '8px' } }, h('i', { style: { width: (list.length ? done / list.length * 100 : 0) + '%' } }))));
      const CAT_ICON = { gardening: 'sprout', fishing: 'fish', cooking: 'pot', shopping: 'shop', decorating: 'decorate', exploring: 'map', socialising: 'chat', visiting: 'pin' };
      sc.append(h('div', { class: 'ml-list' }, list.map((t) => h('div', { class: 'ml-li' + (t.done ? ' done' : '') },
        h('div', { class: 'lic' + (t.done ? ' done' : ''), html: icon(t.done ? 'check' : CAT_ICON[t.cat] || 'star') }),
        h('div', { class: 'lt' }, h('b', null, t.text), h('small', null, properCase(t.cat)), t.goal > 1 ? h('div', { class: 'ml-meter' }, h('i', { style: { width: (t.progress / t.goal * 100) + '%' } })) : null),
        h('div', { class: 'lr' }, h('span', { html: coinHTML(t.coins) }), t.goal > 1 ? h('span', { class: 'ml-sub' }, `${t.progress}/${t.goal}`) : null)))));
      if (!list.length) sc.append(empty('calendar', 'New tasks arrive each morning.'));
    } else if (st.quests === 'story') {
      const s = safe(() => Q.story(), null);
      if (s && !s.done) {
        sc.append(h('div', { class: 'ml-card white', style: { padding: '16px 18px', marginBottom: '14px' } },
          h('div', { class: 'ml-label' }, `Step ${s.step + 1} of ${s.total}`), h('div', { class: 'ml-h2', style: { margin: '4px 0 6px' } }, s.title), h('p', { class: 'ml-p' }, s.text),
          s.goal > 1 ? h('div', { style: { marginTop: '10px' } }, h('div', { class: 'ml-row between' }, h('span', { class: 'ml-sub' }, 'Progress'), h('b', null, `${s.progress} / ${s.goal}`)), h('div', { class: 'ml-meter', style: { marginTop: '6px' } }, h('i', { style: { width: (s.progress / s.goal * 100) + '%' } }))) : null));
      } else sc.append(h('div', { class: 'ml-card' }, h('b', null, 'The welcome story is complete. Meadowlight is your home now.')));
      const total = s ? s.total : STORY.length, at = s ? (s.done ? total : s.step) : 0;
      const STORY_TITLES = STORY;
      sc.append(h('div', { class: 'ml-label', style: { margin: '6px 0 8px' } }, 'Your Story So Far'),
        h('div', { class: 'ml-list' }, Array.from({ length: total }, (_, i) => h('div', { class: 'ml-li' + (i < at ? ' done' : '') }, h('div', { class: 'lic' + (i < at ? ' done' : ''), html: icon(i < at ? 'check' : i === at ? 'star' : 'lock') }),
          h('div', { class: 'lt' }, h('b', { style: i < at ? null : { textDecoration: 'none' } }, STORY_TITLES[i] ? STORY_TITLES[i].title : `Step ${i + 1}`), h('small', null, i < at ? 'Complete' : i === at ? 'In Progress' : 'Still to Come'))))));
    } else {
      const list = safe(() => Q.achievements(), []).slice().sort((a, b) => (!!b.unlocked - !!a.unlocked) || (b.value / b.goal - a.value / a.goal));
      const n = list.filter((a) => a.unlocked).length;
      sc.append(h('div', { class: 'ml-card', style: { marginBottom: '12px' } }, h('div', { class: 'ml-row between' }, h('b', null, `${n} of ${list.length} Achievements`), h('span', { html: icon('trophy') })), h('div', { class: 'ml-meter coin', style: { marginTop: '8px' } }, h('i', { style: { width: (list.length ? n / list.length * 100 : 0) + '%' } }))));
      sc.append(h('div', { class: 'ml-list' }, list.map((a) => h('div', { class: 'ml-li' },
        h('div', { class: 'lic' + (a.unlocked ? ' done' : ''), html: icon(a.unlocked ? 'achievement' : 'trophy') }),
        h('div', { class: 'lt' }, h('b', null, a.name), h('small', null, a.desc + (a.unlocked ? ` · Day ${a.unlocked}` : '')), !a.unlocked && a.goal > 1 ? h('div', { class: 'ml-meter coin' }, h('i', { style: { width: (a.value / a.goal * 100) + '%' } })) : null),
        h('div', { class: 'lr' }, h('span', { html: coinHTML(a.coins) }), a.goal > 1 && !a.unlocked ? h('span', { class: 'ml-sub' }, `${fmt(a.value)}/${fmt(a.goal)}`) : null)))));
    }
    el.append(tabs, sc);
  }

  // ======================================================================== Friends
  function renderFriends(el) {
    if (!game || !game.npcs) return el.append(noGame());
    const S = st.friends;
    const list = safe(() => game.npcs.list(), []);
    const box = h('div', { class: 'ml-list' });
    for (const v of list) {
      const where = safe(() => (ctx.npcWhere && ctx.npcWhere(v.id)) || game.npcs.whereIs(v.id), null);
      const b = h('button', { type: 'button', class: 'ml-li tap' + (S.sel === v.id ? ' on' : '') });
      b.append(h('div', { class: 'lic', style: { background: 'none', overflow: 'hidden' }, html: portraitHTML(v.look, 44) }),
        h('div', { class: 'lt' }, h('b', null, v.met ? v.name : v.name.split(' ')[0]), h('small', null, `${v.tierName} · ${where ? placeText(where) : ''}`)),
        h('div', { class: 'lr' }, H(heartsHTML(v.points / 200)), v.hasRequest ? h('span', { class: 'ml-badge peach', html: icon('gift') + 'Favour' }) : null));
      b.addEventListener('click', () => { S.sel = v.id; refresh(); });
      box.append(b);
    }
    const d = h('div', { class: 'ml-detail' });
    const v = S.sel && safe(() => game.npcs.get(S.sel), null);
    if (!v) { d.classList.add('is-empty'); put(d, empty('friends', 'Tap a neighbour to see what they love and where they are now.')); }
    else {
      const where = safe(() => (ctx.npcWhere && ctx.npcWhere(v.id)) || game.npcs.whereIs(v.id), null);
      const tag = (x) => { if (x[0] === '#') return h('span', { class: 'ml-badge' }, properCase(x.slice(1))); const it = getItem(x); return h('span', { class: 'ml-badge peach', html: (it ? itemIcon(it.glyph, it.color, { cls: 'sm' }) : '') + (it ? it.name : properCase(x)) }); };
      put(d, h('div', { class: 'dhead ml-row' }, h('div', { style: { width: '72px', height: '72px', borderRadius: '22px', overflow: 'hidden', flex: 'none', boxShadow: '0 3px 10px var(--ml-shadow2)' }, html: portraitHTML(v.look, 72) }),
        h('div', null, h('div', { class: 'ml-h3', style: { textAlign: 'left' } }, v.name), h('div', { class: 'ml-sub' }, properCase(v.jobTitle || v.personality)))),
        h('div', { class: 'ml-row between' }, h('b', null, v.tierName), H(heartsHTML(v.points / 200))),
        v.next ? h('div', { class: 'ml-meter', style: { height: '8px' } }, h('i', { style: { width: Math.min(100, (1 - v.toNext / (v.next - (game.npcs.tiers[v.tier] || { at: 0 }).at)) * 100) + '%', background: 'var(--ml-heart)' } })) : null,
        h('p', { class: 'ml-p' }, v.about),
        where ? h('div', { class: 'kv' }, h('span', null, 'Now'), h('span', { style: { textAlign: 'right' } }, placeText(where))) : null,
        h('div', { class: 'kv' }, h('span', null, 'Today'), h('span', null, [v.talkedToday ? 'Talked' : null, v.giftedToday ? 'Gift Given' : null].filter(Boolean).join(' · ') || 'Not Seen Yet')));
      const style = 'display:flex;flex-wrap:wrap;gap:6px';
      put(d, h('div', { class: 'ml-label' }, 'Loves'), v.tier >= 2 ? h('div', { style: style }, (v.loves || []).map(tag)) : h('div', { class: 'ml-sub' }, 'Become friends to find out.'));
      put(d, h('div', { class: 'ml-label' }, 'Likes'), v.met ? h('div', { style: style }, (v.likes || []).slice(0, 6).map(tag)) : h('div', { class: 'ml-sub' }, 'Say hello first.'));
      if (v.request) put(d, h('div', { class: 'ml-offer' }, h('div', { class: 'lic', html: icon('gift') }), h('div', null, h('b', null, v.request.what), h('div', { class: 'ml-sub' }, `Until day ${v.request.expires}`))));
      [...d.querySelectorAll('.sm')].forEach((s) => { s.style.width = '18px'; s.style.height = '18px'; });
    }
    el.append(h('div', { class: 'ml-split' }, h('div', { class: 'ml-scroll' }, box), d));
  }
  const placeText = (w) => `${w.indoor ? 'At ' : 'At '}${properCase(w.name || '').replace(/^The /, 'the ')}${w.act ? ' · ' + properCase(w.act) : ''}`.replace(/^At the/, 'At the');

  // ======================================================================== Settings
  function renderSettings(el) {
    const s = (P && P.settings) || {};
    const prefs = ui.prefs;
    const set = (k, v) => { if (P) P.settings[k] = v; };
    const q = (ctx.getQuality && ctx.getQuality()) || s.quality || 'medium';
    const card = (ic, name, ...kids) => h('div', { class: 'ml-card' }, h('div', { class: 'ml-h3', html: icon(ic) + `<span>${name}</span>` }), ...kids);
    const scale = (v) => { (root.closest('.ml') || root).style.setProperty('--ml-scale', v); set('textSize', v); };
    el.append(h('div', { class: 'ml-scroll', style: { height: '100%' } }, h('div', { class: 'ml-settings' },
      card('eye', 'Graphics',
        h('div', { class: 'ml-setrow' }, h('b', { style: { fontWeight: 800 } }, 'Quality'), seg([{ id: 'low', label: 'Low' }, { id: 'medium', label: 'Medium' }, { id: 'high', label: 'High' }], q, (v) => { set('quality', v); ctx.setQuality && ctx.setQuality(v); ui.toast(`Quality: ${properCase(v)}`, 'info', { icon: 'eye' }); })),
        toggle('Show Performance', !!prefs.perf, (on) => ui.setPerf(on), 'Frame rate, draw calls and triangles')),
      card('volume', 'Sound',
        range('Music', 0, 1, 0.05, s.music ?? 0.7, pct, (v) => { set('music', v); ctx.setVolumes && ctx.setVolumes({ music: v }); }),
        range('Ambience', 0, 1, 0.05, prefs.ambience ?? 0.8, pct, (v) => { prefs.ambience = v; ui.savePrefs(); ctx.setVolumes && ctx.setVolumes({ ambience: v }); }),
        range('Effects', 0, 1, 0.05, s.sfx ?? 0.8, pct, (v) => { set('sfx', v); ctx.setVolumes && ctx.setVolumes({ sfx: v, effects: v }); })),
      card('camera', 'Controls',
        range('Camera Speed', 0.4, 2, 0.05, s.cameraSensitivity ?? 1, (v) => v.toFixed(1) + '×', (v) => { set('cameraSensitivity', v); ctx.setCameraSensitivity && ctx.setCameraSensitivity(v); }),
        h('div', { class: 'ml-sub' }, 'Keyboard: WASD or arrows to move, Space to jump, Shift to run, C to change speed, Q/E to turn the camera, M for the map, I for your bag.')),
      card('clock', 'Time',
        range('Day Length', 12, 60, 2, s.dayLengthMin ?? 24, (v) => v + ' min', (v) => { set('dayLengthMin', v); if (ctx.setTimeSpeed) ctx.setTimeSpeed(v); else if (game && game.clock) game.clock.setDayLength(v); }),
        h('div', { class: 'ml-sub' }, 'How many real minutes one day in Meadowlight lasts.')),
      card('text', 'Comfort',
        h('div', { class: 'ml-setrow' }, h('b', { style: { fontWeight: 800 } }, 'Text Size'), seg([{ id: 0.92, label: 'Small' }, { id: 1, label: 'Normal' }, { id: 1.12, label: 'Large' }], s.textSize ?? 1, (v) => scale(v))),
        toggle('Reduce Motion', !!s.reduceMotion, (on) => { set('reduceMotion', on); root.classList.toggle('reduce-motion', on); }, 'Calmer animations in menus'),
        toggle('Helpful Hints', s.hints !== false, (on) => set('hints', on))),
      card('save', 'Your Save',
        h('div', { class: 'ml-sub' }, 'Meadowlight saves by itself as you play. You can also save now.'),
        h('div', { class: 'ml-row wrap', style: { marginTop: '6px' } },
          btn('Save Now', { icon: 'save', cls: 'mint', on: async () => { try { await (ctx.saveNow && ctx.saveNow()); ui.toast('Saved.', 'good', { icon: 'save' }); } catch { ui.toast('Saving failed. Try again in a moment.', 'bad'); } } }),
          btn('Start Over', { icon: 'reset', cls: 'danger', on: async () => {
            ui.pushOverlay('confirm', () => {});
            const ok = await confirmBox(root, { title: 'Start Over?', text: 'This deletes your save: your home, items, friendships and progress. It cannot be undone.', ok: 'Delete and Start Over', danger: true, icon: 'trash' });
            ui.popOverlay('confirm');
            if (ok) { close(); ctx.resetSave && ctx.resetSave(); }
          } }))))));
  }
  const pct = (v) => Math.round(v * 100) + '%';

  // ======================================================================== Arcade
  function renderArcade(el) {
    el.append(h('div', { class: 'ml-empty', style: { height: '100%' } },
      h('div', { style: { width: '84px', height: '84px', borderRadius: '26px', display: 'grid', placeItems: 'center', background: 'var(--ml-accent3-l)', color: 'var(--ml-accent3-t)' }, html: icon('gamepad', { size: 46 }) }),
      h('div', { class: 'ml-h2', style: { color: 'var(--ml-text)' } }, 'Back to the Vault Arcade'),
      h('p', { class: 'ml-p', style: { maxWidth: '380px' } }, 'Your game is saved first. Your home, garden and friends will be waiting when you come back.'),
      btn('Save and Leave', { icon: 'gamepad', cls: 'primary', on: async () => { try { await (ctx.saveNow && ctx.saveNow()); } catch { /* still leave */ } if (ctx.toArcade) ctx.toArcade(); else location.href = '/arcade'; } })));
  }

  const RENDER = { profile: renderProfile, inventory: renderInventory, wardrobe: renderWardrobe, catalog: renderCatalog, build: renderBuild, map: renderMap, quests: renderQuests, friends: renderFriends, settings: renderSettings, arcade: renderArcade };
  const noGame = () => empty('info', 'The game is still loading.');
  return {
    open, close, refresh, isOpen: () => !!sheet,
    get tab() { return cur; },
    markNew(tab) { if (sheet && cur === tab) return; marks.add(tab); syncDots(); },
    update(dt) { if (mapView) { mapT += dt; if (mapT > 0.5) { mapT = 0; mapView.draw(); } } },
    dispose() { close(); },
  };
}

