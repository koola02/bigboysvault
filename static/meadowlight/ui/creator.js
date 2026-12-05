// MEADOWLIGHT — the character creator (Tutorial Part 7.4). A full-screen editor: a live 3D preview on the left (drag to
// turn, pinch or wheel to zoom; it frames the face on the Face and Colours tabs) and the controls on the right
// (below the preview on a phone held upright).
//
//   openCreator(root, { appearance, name, createCharacter, WARDROBE, randomAppearance, ui, title, tab, only, owned,
//                       firstTime }) -> Promise<{ appearance, name } | null>      (null = cancelled)
//   Tabs: Body (type, build, sliders) · Face (shape, jaw, cheeks, chin, forehead, eyes, eye size, brows, nose, mouth,
//   ears) · Colours (skin, eyes, hair, hair tips, lips) · Hair (style, fringe) · Outfit (by slot, with colours) · Name.
//   Randomise (keeps the body type) and Done. `only: ['hair']` limits the tabs (the salon uses it).
// The appearance is the JSON described in char/character.js; every option list comes from the character modules, so
// a new hairstyle or face shape appears here by itself.
import { h, btn, seg, range, swatches, clear, properCase, safe, markUi, confirmBox } from './dom.js';
import { icon, itemIcon } from './icons.js';
import { createPreview } from './preview.js';
import { SKIN, EYES, HAIR, LIP, CLOTH } from '../core/palette.js';

const TABS = [
  { id: 'body', label: 'Body', icon: 'body', frame: 'body' }, { id: 'face', label: 'Face', icon: 'face', frame: 'face' },
  { id: 'colors', label: 'Colours', icon: 'palette', frame: 'face' }, { id: 'hair', label: 'Hair', icon: 'hair', frame: 'upper' },
  { id: 'outfit', label: 'Outfit', icon: 'shirt', frame: 'body' }, { id: 'name', label: 'Name', icon: 'text', frame: 'upper' },
];
const TYPE_NAMES = { female: 'Woman', male: 'Man', girl: 'Girl', boy: 'Boy' };
const NICE = { squareSoft: 'Soft Square', sideSwept: 'Side Swept', longWavy: 'Long Wavy', lowPonytail: 'Low Ponytail', twinTails: 'Twin Tails', twinBuns: 'Twin Buns', twinBraids: 'Twin Braids' };
const nice = (s) => NICE[s] || properCase(s);
const SLOT_NAMES = { top: 'Top', bottom: 'Bottom', dress: 'Dress', outer: 'Outerwear', shoes: 'Shoes', hat: 'Hat', bag: 'Bag', glasses: 'Glasses', jewelry: 'Jewellery' };
const NAME_IDEAS = ['Hana', 'Theo', 'Mei', 'Rowan', 'Nina', 'Kai', 'Luna', 'Ezra', 'Sakura', 'Milo', 'Aria', 'Jules'];

export async function openCreator(root, opts = {}) {
  let C = null;
  try { C = await import('../char/character.js'); } catch (e) { console.warn('[meadowlight ui] creator: character module missing', e); }
  let HAIR_INFO = {};
  try { HAIR_INFO = (await import('../char/hair.js')).HAIR_INFO || {}; } catch { /* names fall back to Proper Case */ }
  const ui = opts.ui;
  const createCharacter = opts.createCharacter || (C && C.createCharacter);
  const norm = (a) => (C && C.normalizeAppearance ? C.normalizeAppearance(a || {}) : JSON.parse(JSON.stringify(a || {})));
  const W = opts.WARDROBE || (C && C.WARDROBE) || [];
  const BODY_TYPES = (C && C.BODY_TYPES) || { female: ['average'], male: ['average'] };
  const SLIDERS = (C && C.SLIDERS) || {};
  const L = {
    shapes: (C && C.FACE_SHAPES) || [], eyes: (C && C.EYE_SHAPES) || [], brows: (C && C.BROW_SHAPES) || [], noses: (C && C.NOSE_SHAPES) || [],
    mouths: (C && C.MOUTH_SHAPES) || [], ears: (C && C.EAR_SHAPES) || [], hair: (C && C.HAIRSTYLES) || [], fringes: (C && C.FRINGES) || [],
  };
  const start = norm(opts.appearance || (C && C.DEFAULT_APPEARANCES && C.DEFAULT_APPEARANCES.female) || {});
  let A = JSON.parse(JSON.stringify(start)), name = String(opts.name || '').slice(0, 24);
  const tabs = TABS.filter((t) => !opts.only || opts.only.includes(t.id));
  let tab = tabs.find((t) => t.id === opts.tab) ? opts.tab : tabs[0].id;
  let outfitSlot = 'top';
  const ownedSet = new Set([...(opts.owned || []), ...Object.values(start.outfit || {}).filter(Boolean)]);
  const canWear = (w) => ownedSet.has(w.id) || (w.unlockLevel || 1) <= 1;

  return new Promise((resolve) => {
    const el = markUi(h('div', { class: 'ml-creator', role: 'dialog', 'aria-label': opts.title || 'Create Your Character' }));
    const stage = h('div', { class: 'ml-cr-stage' });
    const side = h('div', { class: 'ml-cr-side' });
    el.append(stage, side);
    root.append(el);
    ui && ui.pushOverlay('creator', () => cancel(), { hideHud: true });

    // ---------------------------------------------------------------- the preview
    const pv = createPreview(stage, { createCharacter, appearance: A, frame: TABS.find((t) => t.id === tab).frame, interactive: true });
    const padFor = () => (matchMedia('(orientation: portrait) and (max-width: 760px)').matches ? 66 : 0);
    pv.padTop = padFor(); addEventListener('resize', () => { pv.padTop = padFor(); });
    if (!pv.ok) stage.append(h('div', { class: 'ml-empty', style: { position: 'absolute', inset: 0 } }, h('div', { html: icon('user', { size: 64 }) }), h('div', null, 'The 3D preview could not start on this device. Your choices are still saved.')));
    let pending = false, lastSend = 0;
    const refreshPreview = () => {
      if (pending) return; pending = true;
      const go = () => { pending = false; lastSend = performance.now(); pv.setAppearance(JSON.parse(JSON.stringify(A))); };
      const wait = Math.max(0, 110 - (performance.now() - lastSend));
      setTimeout(() => requestAnimationFrame(go), wait);
    };
    const topBar = h('div', { class: 'ml-cr-top' }, opts.firstTime ? null : btn('', { icon: 'close', cls: 'round', title: 'Cancel', on: () => cancel() }), h('div', { class: 'ml-cr-title' }, opts.title || (opts.firstTime ? 'Create Your Character' : 'Edit Your Look')));
    if (!opts.firstTime) topBar.firstChild.style.background = 'rgba(255,250,241,.95)';
    const zoom = h('div', { class: 'ml-cr-zoom' }, btn('', { icon: 'plus', cls: 'round', title: 'Zoom In', on: () => pv.zoom(0.85) }), btn('', { icon: 'minus', cls: 'round', title: 'Zoom Out', on: () => pv.zoom(1.18) }));
    const hintEl = h('div', { class: 'ml-cr-hint', html: icon('rotate') + '<span>Drag to turn · Pinch or scroll to zoom</span>' });
    stage.append(topBar, zoom, hintEl);

    // ---------------------------------------------------------------- the controls
    const tabBar = h('div', { class: 'ml-cr-tabs', role: 'tablist' });
    const body = h('div', { class: 'ml-cr-body ml-scroll' });
    const foot = h('div', { class: 'ml-cr-foot' },
      opts.only ? null : btn('Randomise', { icon: 'dice', on: () => randomise() }),
      btn(opts.firstTime ? 'Start Playing' : 'Done', { icon: 'check', cls: 'primary', on: () => done() }));
    side.append(tabBar, body, foot);
    for (const t of tabs) {
      const b = h('button', { type: 'button', class: 'ml-tab', role: 'tab', html: icon(t.icon) + `<span>${t.label}</span>` });
      b.addEventListener('click', () => { tab = t.id; pv.setFrame(t.frame); draw(); });
      t.btn = b; tabBar.append(b);
    }
    if (tabs.length < 2) tabBar.remove();

    const set = (path, v, rebuild = true) => { const ks = path.split('.'); let o = A; for (const k of ks.slice(0, -1)) o = o[k] || (o[k] = {}); o[ks.at(-1)] = v; if (rebuild) refreshPreview(); };
    const section = (title, ...kids) => h('div', { class: 'ml-section' }, h('div', { class: 'ml-label' }, title), ...kids);
    const choices = (list, cur, onPick, { label = nice, ic = null } = {}) => {
      const g = h('div', { class: 'ml-choicegrid' });
      for (const id of list) {
        const b = h('button', { type: 'button', class: 'ml-choice' + (cur === id ? ' on' : ''), html: (ic ? icon(ic) : '') + `<span>${label(id)}</span>` });
        b.addEventListener('click', () => { onPick(id); draw(); });
        g.append(b);
      }
      return g;
    };
    const slider = (label, path, cur) => range(label, -1, 1, 0.05, cur || 0, (v) => (v > 0 ? '+' : '') + Math.round(v * 100), (v) => set(path, +v.toFixed(2)));

    function draw() {
      for (const t of tabs) { const on = t.id === tab; t.btn.classList.toggle('on', on); t.btn.setAttribute('aria-selected', String(on)); }
      const top = body.scrollTop; clear(body);
      if (tab === 'body') {
        body.append(section('Body Type', choices(Object.keys(BODY_TYPES), A.body.type, (t) => {
          const keep = { colors: A.colors, face: A.face, hair: A.hair };
          const d = C && C.DEFAULT_APPEARANCES && C.DEFAULT_APPEARANCES[t];
          A = norm({ ...(d ? JSON.parse(JSON.stringify(d)) : A), ...keep, body: { type: t, build: BODY_TYPES[t].includes('average') ? 'average' : BODY_TYPES[t][0] }, sliders: {} });
          refreshPreview();
        }, { label: (t) => TYPE_NAMES[t] || nice(t), ic: 'person' })));
        body.append(section('Build', choices(BODY_TYPES[A.body.type] || [], A.body.build, (b) => set('body.build', b))));
        const sl = h('div', null);
        for (const [k, s] of Object.entries(SLIDERS)) sl.append(slider(properCase(s.label || k).replace(' / ', ' / '), 'sliders.' + k, A.sliders[k]));
        body.append(section('Shape', sl, btn('Reset Sliders', { icon: 'reset', cls: 'small', on: () => { A.sliders = {}; refreshPreview(); draw(); } })));
      } else if (tab === 'face') {
        body.append(section('Face Shape', choices(L.shapes, A.face.shape, (v) => set('face.shape', v))),
          section('Proportions', slider('Jaw', 'face.jaw', A.face.jaw), slider('Cheeks', 'face.cheeks', A.face.cheeks), slider('Chin', 'face.chin', A.face.chin), slider('Forehead', 'face.forehead', A.face.forehead)),
          section('Eyes', choices(L.eyes, A.face.eyes, (v) => set('face.eyes', v)), slider('Eye Size', 'face.eyeSize', A.face.eyeSize)),
          section('Eyebrows', choices(L.brows, A.face.brows, (v) => set('face.brows', v))),
          section('Nose', choices(L.noses, A.face.nose, (v) => set('face.nose', v))),
          section('Mouth', choices(L.mouths, A.face.mouth, (v) => set('face.mouth', v))),
          section('Ears', choices(L.ears, A.face.ears, (v) => set('face.ears', v))));
      } else if (tab === 'colors') {
        body.append(section('Skin', swatches(SKIN, A.colors.skin, (hex) => set('colors.skin', hex))),
          section('Eyes', swatches(EYES, A.colors.eyes, (hex) => set('colors.eyes', hex))),
          section('Hair', swatches(HAIR, A.colors.hair, (hex) => set('colors.hair', hex))),
          section('Hair Tips', h('div', { class: 'ml-row wrap', style: { gap: '8px' } }, btn('None', { cls: 'small' + (A.colors.hairTip ? '' : ' mint'), on: () => { set('colors.hairTip', undefined); draw(); } }), swatches(HAIR, A.colors.hairTip || null, (hex) => { set('colors.hairTip', hex); draw(); }))),
          section('Lips', swatches(LIP, A.colors.lips, (hex) => set('colors.lips', hex))));
      } else if (tab === 'hair') {
        const groups = { short: [], medium: [], long: [] };
        for (const s of L.hair) (groups[(HAIR_INFO[s] && HAIR_INFO[s].length) || 'medium'] || groups.medium).push(s);
        const lab = (s) => (HAIR_INFO[s] && HAIR_INFO[s].name) || nice(s);
        for (const [g, list] of Object.entries(groups)) if (list.length) body.append(section(properCase(g) + ' Hair', choices(list, A.hair.style, (v) => set('hair.style', v), { label: lab, ic: 'hair' })));
        if (L.fringes.length) body.append(section('Fringe', choices(L.fringes, A.hair.fringe || 'auto', (v) => set('hair.fringe', v), { label: (f) => (f === 'auto' ? 'Matching' : f === 'none' ? 'No Fringe' : nice(f)) })));
        body.append(section('Colour', swatches(HAIR, A.colors.hair, (hex) => set('colors.hair', hex))));
      } else if (tab === 'outfit') {
        const slots = [...new Set(W.map((w) => w.slot))].sort((a, b) => Object.keys(SLOT_NAMES).indexOf(a) - Object.keys(SLOT_NAMES).indexOf(b));
        if (!slots.includes(outfitSlot)) outfitSlot = slots[0];
        const sg = seg(slots.map((s) => ({ id: s, label: SLOT_NAMES[s] || nice(s) })), outfitSlot, (v) => { outfitSlot = v; draw(); }); sg.classList.add('wrap');
        body.append(h('div', { style: { marginBottom: '12px' } }, sg));
        const cur = (A.outfit || {})[outfitSlot] || null;
        const list = W.filter((w) => w.slot === outfitSlot && canWear(w));
        const g = h('div', { class: 'ml-choicegrid' });
        if (!['top', 'bottom'].includes(outfitSlot)) { const b = h('button', { type: 'button', class: 'ml-choice' + (!cur ? ' on' : ''), html: icon('close') + '<span>None</span>' }); b.addEventListener('click', () => { wear(outfitSlot, null); }); g.append(b); }
        for (const w of list) {
          const b = h('button', { type: 'button', class: 'ml-choice' + (cur === w.id ? ' on' : ''), html: itemIcon(({ shoes: 'shoe', hat: 'hat', bag: 'bag', glasses: 'gem', jewelry: 'gem' })[w.slot] || 'shirt', hexOf((A.outfitColors || {})[w.slot], w, cur === w.id)) + `<span>${w.name}</span>` });
          b.querySelector('svg').style.cssText = 'width:30px;height:30px';
          b.addEventListener('click', () => wear(outfitSlot, w.id));
          g.append(b);
        }
        body.append(g);
        const more = W.filter((w) => w.slot === outfitSlot && !canWear(w)).length;
        if (more) body.append(h('div', { class: 'ml-sub', style: { margin: '8px 0 12px' } }, `${more} more in the shops as you play.`));
        const w = W.find((x) => x.id === cur);
        if (w && w.colorable !== false) {
          const c = (A.outfitColors || {})[outfitSlot], cols = Array.isArray(c) ? c : c ? [c] : (w.colors || []).map((k) => CLOTH[k] || k);
          ['Main Colour', 'Second Colour', 'Accent'].slice(0, Math.max(1, (w.colors || []).length)).forEach((lab, i) => body.append(section(lab, swatches(CLOTH, cols[i], (hex) => { const arr = [...cols]; arr[i] = hex; A.outfitColors = { ...(A.outfitColors || {}), [outfitSlot]: arr.length === 1 ? arr[0] : arr }; refreshPreview(); }))));
        }
      } else if (tab === 'name') {
        const inp = h('input', { class: 'ml-input', value: name, maxlength: 24, placeholder: 'Your Name', 'aria-label': 'Your Name', style: { fontSize: '1.2em', minHeight: '56px' } });
        inp.addEventListener('input', () => { name = inp.value.slice(0, 24); });
        inp.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter') inp.blur(); });
        const ideas = h('div', { class: 'ml-row wrap', style: { gap: '8px' } });
        for (const n of NAME_IDEAS) ideas.append(btn(n, { cls: 'small', on: () => { name = n; inp.value = n; } }));
        body.append(section('What Should the Village Call You?', inp, h('div', { class: 'ml-sub' }, 'Up to 24 letters. You can change it later in your profile.')), section('Ideas', ideas));
      }
      body.scrollTop = top;
    }
    const hexOf = (c, w, on) => { const v = on ? (Array.isArray(c) ? c[0] : c) : null; return v || CLOTH[(w.colors || [])[0]] || CLOTH.rose; };
    function wear(slot, id) {
      const o = { ...(A.outfit || {}) }, oc = { ...(A.outfitColors || {}) };
      o[slot] = id; delete oc[slot];
      const byId = Object.fromEntries(W.map((w) => [w.id, w]));
      if (slot === 'dress' && id) { if (!(byId[id].spec && byId[id].spec.overTop)) o.top = null; o.bottom = null; }
      if ((slot === 'top' || slot === 'bottom') && id && o.dress) { const over = byId[o.dress] && byId[o.dress].spec && byId[o.dress].spec.overTop; if (!(over && slot === 'top')) o.dress = null; }
      if (!o.dress) for (const sl of ['top', 'bottom']) if (!o[sl]) { const w = W.find((x) => x.slot === sl && canWear(x)); if (w) o[sl] = w.id; }
      A.outfit = o; A.outfitColors = oc; refreshPreview(); draw();
    }
    function randomise() {
      if (!C || !C.randomAppearance) return;
      const r = C.randomAppearance(Math.floor(Math.random() * 1e9), { type: A.body.type });
      // only clothes the player can wear
      for (const [slot, id] of Object.entries(r.outfit || {})) if (id && !canWear(W.find((w) => w.id === id) || { id, unlockLevel: 99 })) { r.outfit[slot] = (A.outfit || {})[slot] || null; if (r.outfitColors) delete r.outfitColors[slot]; }
      A = norm(r); refreshPreview(); draw();
    }

    // ---------------------------------------------------------------- finish
    const key = (e) => { if (e.key === 'Escape' && !(e.target && e.target.tagName === 'INPUT')) { e.stopPropagation(); cancel(); } };
    addEventListener('keydown', key, true);
    function close() { removeEventListener('keydown', key, true); pv.dispose(); el.classList.add('out'); setTimeout(() => el.remove(), 250); ui && ui.popOverlay('creator'); }
    async function cancel() {
      if (opts.firstTime) { tab = tabs.at(-1).id; draw(); return; }
      if (JSON.stringify(A) !== JSON.stringify(start) && root) {
        ui && ui.pushOverlay('confirm', () => {});
        const ok = await confirmBox(root, { title: 'Leave Without Saving?', text: 'Your changes to your look will be lost.', ok: 'Leave', danger: true, icon: 'undo' });
        ui && ui.popOverlay('confirm');
        if (!ok) return;
      }
      close(); resolve(null);
    }
    function done() {
      if (!name.trim()) { if (tabs.some((t) => t.id === 'name')) { tab = 'name'; pv.setFrame('upper'); draw(); body.querySelector('input')?.focus(); ui && ui.toast('Choose a name first.', 'info', { icon: 'text' }); return; } }
      close(); resolve({ appearance: norm(A), name: name.trim() || opts.name || 'Friend' });
    }
    draw();
  });
}
