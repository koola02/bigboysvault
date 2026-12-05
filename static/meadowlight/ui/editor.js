// MEADOWLIGHT — the building editor (Tutorial Parts 6.3, 6.4, 2.2). Four modes over the live 3D view:
//
//   Exterior  wall, accent wall, roof, trim, door and shutter colours; window and door styles (needs the Paint and
//             Window permits from the Town Hall); applied at once through building.setCustom()
//   Interior  wallpaper/paint and flooring per room, or for every room at once
//   Furniture tap a piece to select it; drag it to move it over the floor or onto a surface; buttons turn it 45°,
//             scale it, recolour each colour slot, change its wood finish, store it back in the furniture box, or place
//             a new piece from the box; a green or red outline/badge shows whether it fits; undo, redo, reset, save
//   Garden    paint the ground of your own plot: layer, brush size, strength, softness, rotation and variation
// A top bar holds the mode switch and Done / Cancel. Cancel puts everything back the way it was.
//
// Gestures: a pointer that starts on a selected (or any) furniture piece is taken by the editor (it moves the piece);
// a pointer that starts on empty floor or sky is left to the camera; in Garden mode one finger paints and two
// fingers are left to the camera. The editor listens in the capture phase on the page, so it decides before the
// camera sees anything, and marks every pointer it takes (e.mlUi = true).
//
//   openEditor(root, ctx, ui, building, { mode, place }) -> Promise<{ saved: boolean }>
import { h, btn, seg, range, swatches, clear, properCase, safe, markUi, confirmBox, empty, hint, fmt } from './dom.js';
import { icon } from './icons.js';
import { thumbImg } from './thumbs.js';
import { WALL, ROOF, TRIM, DOOR, IWALL, FLOOR, FABRIC, WOOD, METAL, GROUND, CLOTH } from '../core/palette.js';

export const WINDOW_STYLES = [['sash', 'Sash'], ['casement', 'Casement'], ['arched', 'Arched'], ['lattice', 'Lattice'], ['slim', 'Slim']];
export const DOOR_STYLES = [['panel', 'Panel'], ['glazed', 'Glazed'], ['plank', 'Cottage Plank'], ['double', 'Double']];
const LAYERS = [['grass', 'Grass'], ['soil', 'Soil'], ['sand', 'Sand'], ['stone', 'Stone'], ['pebbles', 'Pebbles'], ['moss', 'Moss'], ['rock', 'Rock']];
// which palette a furniture colour slot draws from
const SLOT_PALETTE = (slot) => (/wood|frame|leg/.test(slot) ? WOOD : /metal|brass|handle/.test(slot) ? METAL : /fabric|cushion|cover|shade|sheet|blanket|curtain|towel|rug/.test(slot) ? FABRIC : { ...FABRIC, ...WOOD });

export function openEditor(root, ctx, ui, building, opts = {}) {
  const game = ctx.game || null, P = game && game.profile;
  return new Promise((resolve) => {
    if (!building) { ui.toast('Your home is not ready yet.', 'warn'); resolve({ saved: false }); return; }
    const S = { mode: opts.mode || 'furniture', room: null, brush: { layer: 'grass', size: 1.5, strength: 0.6, softness: 0.6, rotation: 0, stretch: 1, variation: 0.3 }, collapsed: false };
    const original = JSON.parse(JSON.stringify(building.custom || {}));
    let custom = JSON.parse(JSON.stringify(original));
    const changed = new Set();
    const permits = (P && P.data.permits) || [];
    const can = (p) => permits.includes(p) || opts.allPermits;

    // ---------------------------------------------------------------- placement (furniture): build/placement.js
    // The home's own placement editor when the game made one (ctx.homePlacement), else one made here with the furniture
    // box ({ id: count }) as its inventory. begin() shows the pieces as separate meshes; commit() merges them back.
    let PL = opts.placement || (building === ctx.homeBuilding && ctx.homePlacement) || building.placement || null, ownPL = false;
    if (!PL && typeof ctx.createPlacement === 'function') {
      PL = safe(() => ctx.createPlacement({ building, scene: ctx.engine && ctx.engine.scene, camera: ctx.engine && ctx.engine.camera, inventory: P ? P.furniture : null }), null);
      ownPL = !!PL;
    }
    const plSnapshot = PL && PL.serialize ? safe(() => JSON.stringify(PL.serialize()), null) : null;
    if (PL && PL.begin) safe(() => PL.begin());

    // ---------------------------------------------------------------- layout
    const el = markUi(h('div', { class: 'ml-editor' }));
    const modeSeg = seg([{ id: 'exterior', label: 'Exterior', icon: 'roof' }, { id: 'interior', label: 'Interior', icon: 'wall' }, { id: 'furniture', label: 'Furniture', icon: 'sofa' }, { id: 'garden', label: 'Garden', icon: 'brush' }], S.mode, (m) => { S.mode = m; draw(); });
    const top = h('div', { class: 'ml-ed-top' },
      btn('Cancel', { icon: 'close', cls: 'ml-ed-x', title: 'Cancel', on: () => cancel() }),
      h('div', { class: 'ml-ed-title' }, h('div', { class: 'ml-hscroll', style: { minWidth: 0 } }, modeSeg), h('b', { class: 'ml-ed-name' }, building.name || 'Your Home')),
      btn('Done', { icon: 'check', cls: 'primary ml-ed-x', title: 'Done', on: () => done() }));
    top.firstChild.style.cssText = 'background:rgba(255,250,241,.96);box-shadow:0 4px 12px var(--ml-shadow), inset 0 -3px 0 var(--ml-edge)';
    const panel = h('div', { class: 'ml-ed-panel' });
    const tools = h('div', { class: 'ml-ed-tools' });
    const hintEl = h('div', { class: 'ml-ed-hint' });
    el.append(top, panel, tools, hintEl);
    root.append(el);
    ui.pushOverlay('editor', () => cancel(), { hideHud: true });
    building.setInteriorVisible && safe(() => building.setInteriorVisible(S.mode === 'interior' || S.mode === 'furniture'));

    function draw() {
      modeSeg.set(S.mode);
      clear(panel); clear(tools);
      panel.classList.toggle('collapsed', S.collapsed);
      const sc = h('div', { class: 'ml-scroll' }), foot = h('div', { class: 'ml-sheet-foot' });
      panel.append(h('div', { class: 'ml-sheet-head', style: { padding: '10px 10px 8px 16px' } }, h('div', { class: 'ml-h3', style: { flex: 1 } }, { exterior: 'Outside Your Home', interior: 'Rooms', furniture: 'Furniture', garden: 'Garden Brush' }[S.mode]),
        btn('', { icon: S.collapsed ? 'chevU' : 'chevD', cls: 'round ghost small', title: S.collapsed ? 'Show Panel' : 'Hide Panel', on: () => { S.collapsed = !S.collapsed; draw(); } })), sc, foot);
      building.setInteriorVisible && safe(() => building.setInteriorVisible(S.mode === 'interior' || S.mode === 'furniture'));
      hintEl.textContent = { exterior: 'Pick colours and styles: your home changes as you tap.', interior: 'Choose a room, then its walls and floor.', furniture: 'Tap a piece to select it. Drag it to move it.', garden: 'Drag on your plot with one finger to paint. Two fingers move the camera.' }[S.mode];
      if (S.mode === 'exterior') drawExterior(sc);
      else if (S.mode === 'interior') drawInterior(sc);
      else if (S.mode === 'furniture') drawFurniture(sc, foot);
      else drawGarden(sc);
      if (!foot.children.length) foot.remove();
    }

    // ---------------------------------------------------------------- exterior
    function setC(key, value) { custom = { ...custom, [key]: value }; changed.add(key); safe(() => building.setCustom(custom)); }
    function section(sc, title, locked, lockText, ...kids) {
      sc.append(h('div', { class: 'ml-section' }, h('div', { class: 'ml-label' }, title), locked ? hint(lockText) : kids));
    }
    function drawExterior(sc) {
      const paint = !can('permit_paint'), win = !can('permit_windows');
      const lockP = 'Buy the Paint Permit at the Town Hall to repaint your home.', lockW = 'Buy the Window Permit at the Town Hall to change window and door styles.';
      section(sc, 'Walls', paint, lockP, swatches(WALL, custom.wall || null, (hex, name) => setC('wall', name), { names: null }));
      section(sc, 'Accent Walls (Wood, Stone, Brick)', paint, lockP, swatches(WALL, custom.wall2 || null, (hex, name) => setC('wall2', name)));
      section(sc, 'Roof', paint, lockP, swatches(ROOF, custom.roof || null, (hex, name) => setC('roof', name)));
      section(sc, 'Trim and Frames', paint, lockP, swatches(TRIM, custom.trim || null, (hex, name) => setC('trim', name)));
      section(sc, 'Front Door', paint, lockP, swatches(DOOR, custom.door || null, (hex, name) => setC('door', name)));
      section(sc, 'Shutters', paint, lockP, swatches(DOOR, custom.shutter || null, (hex, name) => setC('shutter', name)));
      section(sc, 'Window Style', win, lockW, choiceRow(WINDOW_STYLES, custom.window || null, (v) => setC('window', v), 'window'));
      section(sc, 'Door Style', win, lockW, choiceRow(DOOR_STYLES, custom.doorStyle || null, (v) => setC('doorStyle', v), 'door'));
      if (Object.keys(custom).some((k) => ['wall', 'wall2', 'roof', 'trim', 'door', 'shutter', 'window', 'doorStyle'].includes(k)))
        sc.append(btn('Back to the Original Look', { icon: 'reset', cls: 'wide', on: () => { for (const k of ['wall', 'wall2', 'roof', 'trim', 'door', 'shutter', 'window', 'doorStyle']) delete custom[k]; custom = { ...custom }; safe(() => building.setCustom(custom)); changed.add('exterior'); draw(); } }));
    }
    function choiceRow(list, cur, onPick, ic) {
      const box = h('div', { class: 'ml-ed-grid3' });
      for (const [id, label] of list) {
        const b = h('button', { type: 'button', class: 'ml-choice' + (cur === id ? ' on' : ''), html: icon(ic) + `<span>${label}</span>` });
        b.addEventListener('click', () => { onPick(id); draw(); });
        box.append(b);
      }
      return box;
    }

    // ---------------------------------------------------------------- interior
    function drawInterior(sc) {
      const rooms = (building.rooms || []).filter((r) => r.kind !== 'stair');
      if (!rooms.length) { sc.append(empty('wall', 'This building has no rooms to decorate.')); return; }
      if (!S.room || !rooms.some((r) => r.id === S.room)) S.room = rooms[0].id;
      const roomBox = h('div', { class: 'ml-ed-grid2' });
      for (const r of rooms) {
        const b = h('button', { type: 'button', class: 'ml-choice' + (S.room === r.id ? ' on' : ''), html: icon(r.floor > 0 ? 'layers' : 'home') + `<span>${esc(properCase(r.name || r.kind))}${rooms.filter((x) => x.floor > 0).length ? `<br><small style="opacity:.7">${r.floor === 0 ? 'Ground Floor' : 'Upstairs'}</small>` : ''}</span>` });
        b.addEventListener('click', () => { S.room = r.id; draw(); });
        roomBox.append(b);
      }
      sc.append(h('div', { class: 'ml-section' }, h('div', { class: 'ml-label' }, 'Room'), roomBox));
      const iw = custom.iwall || {}, fl = custom.floor || {};
      const setR = (key, map, value, all) => { const m = all ? { '*': value } : { ...map, [S.room]: value }; custom = { ...custom, [key]: m }; changed.add(key); safe(() => building.setCustom(custom)); draw(); };
      sc.append(h('div', { class: 'ml-section' }, h('div', { class: 'ml-label' }, 'Walls'), swatches(IWALL, iw[S.room] || iw['*'] || null, (hex, name) => setR('iwall', iw, name, false), { square: true }),
        btn('Use on Every Room', { cls: 'small', icon: 'grid', on: () => setR('iwall', iw, iw[S.room] || iw['*'] || 'cream', true) })));
      const floors = h('div', { class: 'ml-ed-layer' });
      for (const [name, hex] of Object.entries(FLOOR)) {
        const b = h('button', { type: 'button', class: (fl[S.room] || fl['*']) === name ? 'on' : '', '--c': hex }, h('i', { style: { background: hex } }), properCase(name.replace(/^tile/, 'tile ').replace(/^carpet/, 'carpet ')));
        b.addEventListener('click', () => setR('floor', fl, name, false));
        floors.append(b);
      }
      sc.append(h('div', { class: 'ml-section' }, h('div', { class: 'ml-label' }, 'Floor'), floors, btn('Use on Every Room', { cls: 'small', icon: 'grid', on: () => setR('floor', fl, fl[S.room] || fl['*'] || 'oak', true) })));
    }

    // ---------------------------------------------------------------- furniture
    const selInfo = () => (PL ? safe(() => (PL.selected ? (typeof PL.selected === 'function' ? PL.selected() : PL.selected) : PL.getSelected && PL.getSelected()), null) : null);
    function drawFurniture(sc, foot) {
      if (!PL) { sc.append(empty('sofa', 'Furniture placement is not connected yet.')); return; }
      const floors = building.floors || [];
      if (floors.length > 1 && PL.setFloor) sc.append(h('div', { style: { marginBottom: '12px' } }, seg(floors.map((f, i) => ({ id: i, label: i === 0 ? 'Ground Floor' : floors.length > 2 ? `Floor ${i + 1}` : 'Upstairs', icon: i === 0 ? 'home' : 'layers' })), PL.floor ?? 0, (v) => { safe(() => PL.setFloor(v)); draw(); })));
      const s = selInfo();
      const def = s && (ctx.FURNITURE || []).find((f) => f.id === (s.id || s.def && s.def.id));
      if (s && def) {
        const ok = safe(() => (typeof PL.valid === 'function' ? PL.valid() : true), true);
        sc.append(h('div', { class: 'ml-ed-sel' }, h('div', { class: 'lic' }, thumbSm(def.id)), h('div', { class: 'ml-grow' }, h('b', null, def.name), h('div', null, h('span', { class: 'ml-ed-valid ' + (ok ? 'ok' : 'bad'), html: icon(ok ? 'check' : 'close') + (ok ? 'Fits Here' : 'Doesn\'t Fit') })))),
        h('div', { class: 'ml-section', style: { marginTop: '12px' } }, h('div', { class: 'ml-label' }, 'Turn and Size'),
          h('div', { class: 'ml-ed-grid2' }, btn('Turn Left', { icon: 'rotateL', on: () => doPL('rotate', Math.PI / 4) }), btn('Turn Right', { icon: 'rotate', on: () => doPL('rotate', -Math.PI / 4) }),
            def.scalable !== false ? btn('Smaller', { icon: 'scaleDown', on: () => doPL('scale', 1 / 1.1) }) : null, def.scalable !== false ? btn('Bigger', { icon: 'scaleUp', on: () => doPL('scale', 1.1) }) : null)));
        const colors = (s.colors) || {};
        for (const slot of def.colorable || []) {
          if (slot === 'wood' && (def.materials || []).length) continue;
          sc.append(h('div', { class: 'ml-section' }, h('div', { class: 'ml-label' }, properCase(slot)), swatches(SLOT_PALETTE(slot), colors[slot] || def.defaults[slot], (hex) => doPL('setColor', slot, hex))));
        }
        if ((def.materials || []).length) {
          sc.append(h('div', { class: 'ml-section' }, h('div', { class: 'ml-label' }, 'Wood Finish'), swatches(Object.fromEntries(def.materials.map((m) => [m, WOOD[m]])), s.material ? WOOD[s.material] : def.defaults.wood, (hex, name) => doPL('setMaterial', name))));
        }
        sc.append(h('div', { class: 'ml-ed-grid2' }, btn('Put Away', { icon: 'box', on: () => { doPL(PL.remove ? 'remove' : 'store'); ui.toast(`${def.name} is back in your furniture box.`, 'info', { icon: 'box' }); } }), btn('Done', { icon: 'check', cls: 'mint', on: () => doPL('select', null) })));
      } else {
        sc.append(h('div', { class: 'ml-sub', style: { marginBottom: '10px' } }, 'Tap a piece in your home to move it, or place a new one from your furniture box.'));
        const box = Object.entries((P && P.furniture) || {}).filter(([, n]) => n > 0);
        if (!box.length) sc.append(hint('Your furniture box is empty. Buy furniture in the Catalog or at Cosy Corner Furnishings.'));
        const grid = h('div', { class: 'ml-inv', style: { gridTemplateColumns: 'repeat(auto-fill, minmax(84px, 1fr))' } });
        for (const [id, n] of box) {
          const f = (ctx.FURNITURE || []).find((x) => x.id === id); if (!f) continue;
          const b = h('button', { type: 'button', class: 'ml-slot', 'aria-label': `Place ${f.name}`, title: f.name }, thumbSm(id, '82%'), h('span', { class: 'n' }, '×' + n));
          b.addEventListener('click', () => placeNew(id));
          grid.append(b);
        }
        sc.append(grid);
      }
      foot.append(h('div', { class: 'ml-row' }, btn('', { icon: 'undo', title: 'Undo', cls: 'round', on: () => doPL('undo') }), btn('', { icon: 'redo', title: 'Redo', cls: 'round', on: () => doPL('redo') })),
        btn('Reset Room', { icon: 'reset', cls: 'small danger', on: async () => { ui.pushOverlay('confirm', () => {}); const ok = await confirmBox(root, { title: 'Reset the Furniture?', text: 'Everything goes back to how it was when you opened the editor.', ok: 'Reset', danger: true, icon: 'reset' }); ui.popOverlay('confirm'); if (ok) { if (plSnapshot && PL.load) safe(() => PL.load(JSON.parse(plSnapshot))); else doPL('reset'); draw(); } } }));
    }
    function thumbSm(id, size = '100%') { const im = thumbImg(id, { size: 128 }); im.style.cssText = `width:${size};height:${size};object-fit:contain`; return im; }
    function doPL(fn, ...args) {
      if (!PL || typeof PL[fn] !== 'function') return;
      const r = safe(() => PL[fn](...args));
      if (fn !== 'select') changed.add('furniture');
      if (fn === 'rotate') ui.sound && ui.sound('rotate'); else if (fn === 'setColor' || fn === 'setMaterial') ui.sound && ui.sound('paint_brush'); else if (fn === 'remove' || fn === 'store') ui.sound && ui.sound('pickup');
      if (r && r.ok === false && r.reason) ui.toast(properCase(r.reason), 'warn');
      draw();
      return r;
    }
    function placeNew(id) {
      const r = doPL('add', id);                         // build/placement.js add(): the new piece, or null
      if (!r || r.ok === false) { ui.toast('That piece could not be placed here. Try another room or floor.', 'warn', { icon: 'info' }); return; }
      ui.sound && ui.sound('build_place');
      game && game.events && game.events.emit('home:placed', { item: id });
      ui.toast('Drag it where you want it.', 'info', { icon: 'move', quiet: true });
    }

    // ---------------------------------------------------------------- garden paint
    function drawGarden(sc) {
      if (typeof ctx.terrainPaint !== 'function') { sc.append(empty('brush', 'Garden painting is not connected yet.')); return; }
      const B = S.brush;
      const layers = h('div', { class: 'ml-ed-layer' });
      for (const [id, label] of LAYERS) {
        const b = h('button', { type: 'button', class: B.layer === id ? 'on' : '' }, h('i', { style: { background: GROUND[id] } }), label);
        b.addEventListener('click', () => { B.layer = id; draw(); });
        layers.append(b);
      }
      sc.append(h('div', { class: 'ml-section' }, h('div', { class: 'ml-label' }, 'Paint With'), layers),
        h('div', { class: 'ml-section' },
          range('Size', 0.4, 4, 0.1, B.size, (v) => v.toFixed(1) + ' m', (v) => (B.size = v)),
          range('Strength', 0.05, 1, 0.05, B.strength, pct, (v) => (B.strength = v)),
          range('Softness', 0, 1, 0.05, B.softness, pct, (v) => (B.softness = v)),
          range('Stretch', 1, 3, 0.1, B.stretch, (v) => v.toFixed(1) + '×', (v) => (B.stretch = v)),
          range('Rotation', 0, 180, 5, B.rotation, (v) => v + '°', (v) => (B.rotation = v)),
          range('Variation', 0, 1, 0.05, B.variation, pct, (v) => (B.variation = v))),
        hint('You can paint on your own plot and garden only.'));
    }
    const pct = (v) => Math.round(v * 100) + '%';
    // the home plot's paintable rectangle (the house plot plus the garden bed behind it), in world metres
    const plot = building.plot || {};
    const bed = ctx.layout && (ctx.layout.GARDEN_BEDS || []).find((b) => b.id === 'home');
    const AREA = { x0: Math.min(plot.x - 14, bed ? bed.x - bed.w / 2 - 3 : 1e9), x1: Math.max(plot.x + 14, bed ? bed.x + bed.w / 2 + 3 : -1e9), z0: Math.min(plot.z - 14, bed ? bed.z - bed.d / 2 - 3 : 1e9), z1: Math.max(plot.z + 14, bed ? bed.z + bed.d / 2 + 3 : -1e9) };
    const inArea = (p) => p && p.x >= AREA.x0 && p.x <= AREA.x1 && p.z >= AREA.z0 && p.z <= AREA.z1;

    // ---------------------------------------------------------------- pointer routing (capture phase)
    const view = (ctx.engine && ctx.engine.renderer && ctx.engine.renderer.domElement) || null;
    const onView = (e) => view ? e.target === view : !(e.target && e.target.closest && e.target.closest('[data-ml-ui]'));
    let drag = null, lastPaint = null, touches = 0, lastSound = 0;
    let groundMod = null;
    import('../world/terrain.js').then((m) => (groundMod = m)).catch(() => {});
    function down(e) {
      if (!onView(e)) return;
      touches++;
      if (touches > 1) { if (drag && drag.kind === 'paint') drag = null; return; }      // two fingers: the camera's
      if (S.mode === 'furniture' && PL) {
        const n = ndc(e.clientX, e.clientY);
        const hit = n ? safe(() => PL.pick(n[0], n[1]), null) : null;
        if (hit != null && hit !== false) {
          e.stopPropagation(); e.preventDefault(); e.mlUi = true;
          if (typeof PL.select === 'function') safe(() => PL.select(hit));
          drag = { kind: 'move', id: e.pointerId, moved: false }; draw(); return;
        }
      } else if (S.mode === 'garden' && typeof ctx.terrainPaint === 'function') {
        const p = groundAt(e.clientX, e.clientY);
        if (inArea(p)) { e.stopPropagation(); e.preventDefault(); e.mlUi = true; drag = { kind: 'paint', id: e.pointerId }; lastPaint = null; paintAt(p); }
      }
    }
    function move(e) {
      if (!drag || e.pointerId !== drag.id) return;
      e.stopPropagation(); e.mlUi = true;
      if (drag.kind === 'move') {
        drag.moved = true; const n = ndc(e.clientX, e.clientY);
        const w = n && PL.screenToFloor ? safe(() => PL.screenToFloor(n[0], n[1]), null) : null;
        if (w) safe(() => PL.moveTo(w.x, w.z)); validBadge();
      }
      else { const p = groundAt(e.clientX, e.clientY); if (inArea(p)) paintAt(p); }
    }
    function up(e) {
      touches = Math.max(0, touches - 1);
      if (!drag || e.pointerId !== drag.id) return;
      e.stopPropagation(); e.mlUi = true;
      if (drag.kind === 'move' && drag.moved) { safe(() => PL.drop && PL.drop()); changed.add('furniture'); ui.sound && ui.sound('place'); game && game.events && game.events.emit('home:placed', { item: (selInfo() || {}).id }); draw(); }
      if (drag.kind === 'paint') changed.add('garden');
      drag = null;
    }
    function validBadge() { const b = panel.querySelector('.ml-ed-valid'); if (!b) return; const ok = safe(() => PL.valid(), true); b.className = 'ml-ed-valid ' + (ok ? 'ok' : 'bad'); b.innerHTML = icon(ok ? 'check' : 'close') + (ok ? 'Fits Here' : 'Doesn\'t Fit'); }
    function paintAt(p) {
      const B = S.brush, step = Math.max(0.15, B.size * 0.35);
      if (lastPaint && Math.hypot(p.x - lastPaint.x, p.z - lastPaint.z) < step) return;
      lastPaint = p;
      safe(() => ctx.terrainPaint(B.layer, p.x, p.z, { size: B.size, strength: B.strength, softness: B.softness, rotation: +(B.rotation * Math.PI / 180).toFixed(3), stretch: B.stretch, variation: B.variation }));
      if (!lastSound || performance.now() - lastSound > 260) { lastSound = performance.now(); ui.sound && ui.sound('paint_brush'); }
    }
    // screen point -> normalised device coordinates of the 3D view (-1..1, y up), as build/placement.js expects
    function ndc(cx, cy) { const cv = view; if (!cv) return null; const r = cv.getBoundingClientRect(); return [((cx - r.left) / r.width) * 2 - 1, -((cy - r.top) / r.height) * 2 + 1]; }
    // screen -> ground: the lead's picker when given, else a ray marched against the terrain height
    function groundAt(cx, cy) {
      if (ctx.pickGround) return safe(() => ctx.pickGround(cx, cy), null);
      const cam = ctx.engine && ctx.engine.camera, cv = view; if (!cam || !cv || !groundMod) return null;
      const r = cv.getBoundingClientRect(), nx = ((cx - r.left) / r.width) * 2 - 1, ny = -((cy - r.top) / r.height) * 2 + 1;
      const o = cam.position.clone(), d = cam.position.clone().set(nx, ny, 0.5).unproject(cam).sub(o).normalize();
      let t = 0, prev = null;
      for (let i = 0; i < 400; i++) {
        t += 0.25 + t * 0.01; const x = o.x + d.x * t, y = o.y + d.y * t, z = o.z + d.z * t;
        const gy = groundMod.heightAt(x, z);
        if (y <= gy) { return prev ? { x: (x + prev.x) / 2, z: (z + prev.z) / 2 } : { x, z }; }
        prev = { x, z }; if (t > 160) break;
      }
      return null;
    }
    document.addEventListener('pointerdown', down, true); document.addEventListener('pointermove', move, true);
    document.addEventListener('pointerup', up, true); document.addEventListener('pointercancel', up, true);
    const key = (e) => {
      if (e.target && /INPUT|TEXTAREA/.test(e.target.tagName)) return;
      if (e.key === 'Escape') { e.stopPropagation(); cancel(); }
      else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); doPL(e.shiftKey ? 'redo' : 'undo'); }
      else if (S.mode === 'furniture' && selInfo()) {
        if (e.key === 'r' || e.key === 'R') { e.stopPropagation(); doPL('rotate', e.shiftKey ? Math.PI / 4 : -Math.PI / 4); }
        if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); doPL('store'); }
      }
    };
    addEventListener('keydown', key, true);

    // ---------------------------------------------------------------- finish
    function cleanup() {
      document.removeEventListener('pointerdown', down, true); document.removeEventListener('pointermove', move, true);
      document.removeEventListener('pointerup', up, true); document.removeEventListener('pointercancel', up, true);
      removeEventListener('keydown', key, true);
      if (PL) safe(() => PL.select && PL.select(null));
      el.remove(); ui.popOverlay('editor');
      building.setInteriorVisible && safe(() => building.setInteriorVisible(true));
    }
    async function cancel() {
      if (changed.size) {
        ui.pushOverlay('confirm', () => {});
        const ok = await confirmBox(root, { title: 'Discard Your Changes?', text: 'Everything goes back to how it was when you opened the editor.', ok: 'Discard', danger: true, icon: 'undo' });
        ui.popOverlay('confirm');
        if (!ok) return;
      }
      safe(() => building.setCustom(original));
      if (PL && plSnapshot && PL.load) safe(() => PL.load(JSON.parse(plSnapshot)));
      if (PL && PL.commit) safe(() => PL.commit());
      if (ownPL && PL.dispose) safe(() => PL.dispose());
      cleanup(); resolve({ saved: false });
    }
    function done() {
      if (PL && typeof PL.valid === 'function' && selInfo() && !safe(() => PL.valid(), true)) { ui.toast('That piece doesn\'t fit there. Move it, or put it away.', 'warn', { icon: 'info' }); return; }
      building.custom = custom;
      if (game && game.external) {
        game.external.home = game.external.home || {};
        game.external.home.building = custom;
        if (PL) game.external.home.placement = safe(() => (PL.commit ? PL.commit() : PL.serialize()), game.external.home.placement);
      } else if (PL && PL.commit) safe(() => PL.commit());
      if (ownPL && PL.dispose) safe(() => PL.dispose());
      for (const part of changed) game && game.events && game.events.emit('home:customised', { part });
      if (changed.size) ui.toast('Your home is saved.', 'good', { icon: 'home' });
      if (ctx.saveNow && changed.size) safe(() => ctx.saveNow());
      cleanup(); resolve({ saved: true, custom });
    }
    draw();
    if (opts.place && S.mode === 'furniture') placeNew(opts.place);
  });
}
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
void CLOTH; void fmt;
