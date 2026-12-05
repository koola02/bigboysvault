// MEADOWLIGHT — the world map (Tutorial Part 12.8). An illustrated map drawn on a canvas from the world plan
// (world/layout.js): sea and beach, the eight areas, mountains and the plateau, the lake, pond, river and stream, every
// road (the same smooth curves the terrain uses), the building plots, and pins for shops, fishing spots, gardens,
// your home, the villagers and you. Drag to pan, pinch or wheel to zoom, tap a pin or an area to read about it.
//
//   const mv = createMapView(hostEl, { layout, game, playerPos, npcWhere, onSelect(info) })
//   mv.draw()  mv.center()  mv.zoomBy(f)  mv.setLayers({ shops, fishing, gardens, people })  mv.dispose()
import { GRASS, FOLIAGE, FLOWER, WATER, GROUND, ROAD, ROCK, WALL, ROOF, UI, INK, CREAM, mixHex, shadeHex } from '../core/palette.js';
import { ICONS } from './icons.js';

// map colours (all derived from the palette)
const MC = {
  sea: WATER.sea, seaDeep: shadeHex(WATER.deep, 0.95), shallow: WATER.shallow, foam: WATER.foam, sand: GROUND.sand,
  land: GRASS.meadow, landLight: GRASS.spring, forest: FOLIAGE.oak[0], forestDark: FOLIAGE.oak[2], pine: FOLIAGE.pine[0],
  mountain: mixHex(mixHex(ROCK[0], GRASS.deep, 0.3), CREAM, 0.12), mountainBack: mixHex(mixHex(ROCK[2], WATER.lake, 0.2), CREAM, 0.3), mountainLight: mixHex(ROCK[2], CREAM, 0.45), snow: GROUND.snow, plateau: mixHex(GRASS.dry, GRASS.meadow, 0.5),
  lake: WATER.lake, river: WATER.river, road: mixHex(ROAD.sidewalk, CREAM, 0.3), roadEdge: shadeHex(ROAD.sidewalk, 0.82),
  dirt: ROAD.dirt, wood: ROAD.wood, garden: ROAD.garden, plaza: ROAD.granite, meadow: mixHex(GRASS.spring, FLOWER.blossom[0], 0.18),
  house: WALL.cream, roof: ROOF.red, shopRoof: ROOF.teal, label: INK, labelBg: CREAM,
  pinShop: UI.accent, pinFish: UI.accent3, pinGarden: UI.good, pinHome: UI.coin, pinPeople: FLOWER.tulip[3], you: UI.bad,
};
const AREA_TINT = { village: mixHex(GRASS.meadow, WALL.butter, 0.3), commercial: mixHex(GRASS.meadow, WALL.peach, 0.28), residential: GRASS.lush,
  meadow: MC.meadow, forest: FOLIAGE.oak[0], mountain: MC.plateau, lakeside: mixHex(GRASS.lush, WATER.lake, 0.1), beach: GROUND.sand };

const iconImgs = new Map();
function iconImg(name, color) {
  const k = name + color; if (iconImgs.has(k)) return iconImgs.get(k);
  const img = new Image();
  img.src = 'data:image/svg+xml,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="48" height="48" fill="none" stroke="${color}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">${ICONS[name] || ICONS.pin}</svg>`);
  iconImgs.set(k, img); return img;
}

export function createMapView(host, { layout, game = null, playerPos = null, npcWhere = null, onSelect = null, terrain = null } = {}) {
  const L = layout;
  const cv = document.createElement('canvas'); host.append(cv);
  const g = cv.getContext('2d');
  const half = (L.WORLD && L.WORLD.half) || 320;
  const view = { cx: 0, cz: 0, s: 1, base: 1 };        // s: zoom factor on top of the fit scale
  const layers = { shops: true, fishing: true, gardens: true, people: true };
  let W = 0, Hh = 0, dpr = 1, sel = null, roadCurves = null, coastZ = (x) => (L.COAST ? L.COAST.z + Math.sin(x / 57) * L.COAST.amp * 0.6 : 228);
  // the smooth road curves and the coast line from world/terrain.js when it is loaded (falls back to the control points)
  (terrain ? Promise.resolve(terrain) : import('../world/terrain.js')).then((T) => { if (T.roadCurves) roadCurves = T.roadCurves; if (T.coastZ) coastZ = T.coastZ; draw(); }).catch(() => {});

  const toX = (x) => (x - view.cx) * view.base * view.s + W / 2;
  const toY = (z) => (z - view.cz) * view.base * view.s + Hh / 2;
  const fromXY = (px, py) => [(px - W / 2) / (view.base * view.s) + view.cx, (py - Hh / 2) / (view.base * view.s) + view.cz];
  const k = () => view.base * view.s;                   // pixels per metre

  function resize() {
    const r = host.getBoundingClientRect(); dpr = Math.min(2, devicePixelRatio || 1);
    W = Math.max(1, r.width); Hh = Math.max(1, r.height);
    cv.width = Math.round(W * dpr); cv.height = Math.round(Hh * dpr);
    view.base = Math.min(W, Hh) / (half * 2 * 1.04);
    clampView(); draw();
  }
  function clampView() {
    view.s = Math.max(1, Math.min(6, view.s));
    const lim = half * (1 - 1 / view.s) + 30;
    view.cx = Math.max(-lim, Math.min(lim, view.cx)); view.cz = Math.max(-lim, Math.min(lim, view.cz));
  }

  // ---------------------------------------------------------------- drawing
  function blob(x, z, r, fill, alpha = 1) { g.globalAlpha = alpha; g.fillStyle = fill; g.beginPath(); g.arc(toX(x), toY(z), r * k(), 0, Math.PI * 2); g.fill(); g.globalAlpha = 1; }
  function ellipse(x, z, rx, rz, fill, stroke = null, lw = 0) { g.fillStyle = fill; g.beginPath(); g.ellipse(toX(x), toY(z), rx * k(), rz * k(), 0, 0, Math.PI * 2); g.fill(); if (stroke) { g.strokeStyle = stroke; g.lineWidth = lw; g.stroke(); } }
  function poly(pts, width, color, cap = 'round') {
    if (!pts || pts.length < 2) return;
    g.strokeStyle = color; g.lineWidth = Math.max(1, width * k()); g.lineCap = cap; g.lineJoin = 'round';
    g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(toX(p[0] ?? p.x), toY(p[1] ?? p.z)) : g.moveTo(toX(p[0] ?? p.x), toY(p[1] ?? p.z)))); g.stroke();
  }
  // a gentle hand-drawn look: deterministic small dots (trees, flowers) inside a circle
  function dots(x, z, r, n, colors, size, seed) {
    let s = seed;
    const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < n; i++) {
      const a = rnd() * Math.PI * 2, d = Math.sqrt(rnd()) * r;
      const px = toX(x + Math.cos(a) * d), py = toY(z + Math.sin(a) * d);
      g.fillStyle = colors[i % colors.length]; g.beginPath(); g.arc(px, py, Math.max(1.2, size * k()), 0, Math.PI * 2); g.fill();
    }
  }
  const placed = [];          // label boxes drawn this frame (later labels step aside so none overlap)
  function label(text, x, z, { size = 13, weight = 900, color = MC.label, bg = 'rgba(251,246,236,.86)' } = {}) {
    let px = toX(x), py = toY(z);
    g.font = `${weight} ${size}px Nunito, Quicksand, "Segoe UI", system-ui, sans-serif`;
    const w = g.measureText(text).width + 14, hgt = size + 9;
    for (let tries = 0; tries < 6; tries++) {
      const hit = placed.find((b) => Math.abs(b.x - px) < (b.w + w) / 2 + 2 && Math.abs(b.y - py) < (b.h + hgt) / 2 + 1);
      if (!hit) break; py = hit.y + (py >= hit.y ? 1 : -1) * ((hit.h + hgt) / 2 + 2);
    }
    px = Math.max(w / 2 + 4, Math.min(W - w / 2 - 4, px));
    placed.push({ x: px, y: py, w, h: hgt });
    g.fillStyle = bg; roundRect(px - w / 2, py - hgt / 2, w, hgt, hgt / 2); g.fill();
    g.fillStyle = color; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, px, py + 0.5);
  }
  function roundRect(x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
  function pin(px, py, color, iconName, r = 13, ring = false) {
    g.fillStyle = 'rgba(46,42,51,.18)'; g.beginPath(); g.ellipse(px, py + r * 0.9, r * 0.7, r * 0.25, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = color; g.beginPath(); g.arc(px, py, r, 0, Math.PI * 2); g.fill();
    g.lineWidth = ring ? 3.5 : 2.5; g.strokeStyle = ring ? INK : CREAM; g.stroke();
    const img = iconImg(iconName, INK);
    if (img.complete && img.naturalWidth) g.drawImage(img, px - r * 0.66, py - r * 0.66, r * 1.32, r * 1.32); else img.onload = () => draw();
  }

  function draw() {
    if (!W) return;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    // sea everywhere, then land above the coast
    g.fillStyle = MC.sea; g.fillRect(0, 0, W, Hh);
    const x0 = -half * 1.6, x1 = half * 1.6, step = 8;
    g.beginPath(); g.moveTo(toX(x0), toY(-half * 1.6));
    for (let x = x0; x <= x1; x += step) g.lineTo(toX(x), toY(coastZ(x)));
    g.lineTo(toX(x1), toY(-half * 1.6)); g.closePath();
    g.fillStyle = MC.sand; g.fill();
    g.beginPath(); g.moveTo(toX(x0), toY(-half * 1.6));
    for (let x = x0; x <= x1; x += step) g.lineTo(toX(x), toY(coastZ(x) - ((L.COAST && L.COAST.beach) || 40)));
    g.lineTo(toX(x1), toY(-half * 1.6)); g.closePath(); g.fillStyle = MC.land; g.fill();
    // surf line
    g.strokeStyle = MC.foam; g.globalAlpha = 0.7; g.lineWidth = Math.max(1.5, 2.5 * k()); g.beginPath();
    for (let x = x0; x <= x1; x += step) { const p = [toX(x), toY(coastZ(x) + 2)]; x === x0 ? g.moveTo(...p) : g.lineTo(...p); } g.stroke(); g.globalAlpha = 1;
    // area tints and textures
    for (const a of L.AREAS) if (a.id !== 'beach') blob(a.x, a.z, a.r * 1.05, AREA_TINT[a.id] || MC.landLight, 0.55);
    const forest = L.AREAS.find((a) => a.id === 'forest'); if (forest) { blob(forest.x, forest.z, forest.r * 0.98, MC.forest, 0.55); dots(forest.x, forest.z, forest.r * 0.95, 160, [MC.forestDark, MC.pine, FOLIAGE.oak[1]], 3.2, 7); }
    const meadow = L.AREAS.find((a) => a.id === 'meadow'); if (meadow) dots(meadow.x, meadow.z, meadow.r * 0.9, 140, [FLOWER.tulip[3], FLOWER.daisy[0], FLOWER.lavender[0], FLOWER.tulip[2]], 1.6, 11);
    const lakeside = L.AREAS.find((a) => a.id === 'lakeside'); if (lakeside) dots(lakeside.x - 20, lakeside.z, lakeside.r * 0.9, 40, [FOLIAGE.willow[0], FOLIAGE.willow[2]], 3, 5);
    // mountains: the northern and eastern rim, then the plateau
    for (let i = 0; i < 22; i++) { const t = i / 21; peak(-half * 1.3 + t * half * 2.6 + 30, -half - 40 - (i % 2) * 10, 58 + (i % 3) * 12, MC.mountainBack); }
    for (let i = 0; i < 12; i++) { const t = i / 11; peak(half + 44 + (i % 2) * 8, -half * 1.2 + t * half * 1.7 + 20, 54 + (i % 3) * 10, MC.mountainBack); }
    for (let i = 0; i < 26; i++) { const t = i / 25; const mx = -half * 1.3 + t * half * 2.6; peak(mx, -half - 14 - (i % 3) * 10, 46 + (i % 4) * 9, MC.mountain, true); }
    for (let i = 0; i < 14; i++) { const t = i / 13; const mz = -half * 1.2 + t * half * 1.7; peak(half + 20 + (i % 3) * 9, mz, 42 + (i % 3) * 10, MC.mountain, true); }
    if (L.PLATEAU) { const P = L.PLATEAU; ellipse(P.x, P.z, P.rx * 1.08, P.rz * 1.08, shadeHex(MC.plateau, 0.82)); ellipse(P.x, P.z, P.rx, P.rz, MC.plateau); dots(P.x, P.z, P.rx * 0.85, 40, [FOLIAGE.pine[0], FOLIAGE.spruce[2]], 2.6, 3); }
    // water
    if (L.LAKE) { ellipse(L.LAKE.x, L.LAKE.z, L.LAKE.rx + 3, L.LAKE.rz + 3, MC.shallow); ellipse(L.LAKE.x, L.LAKE.z, L.LAKE.rx, L.LAKE.rz, MC.lake); }
    if (L.POND) { blob(L.POND.x, L.POND.z, L.POND.r + 2, MC.shallow); blob(L.POND.x, L.POND.z, L.POND.r, MC.lake); }
    for (const R of [L.RIVER, L.STREAM]) if (R) { poly(R.map((p) => [p[0], p[1]]), (R[3] ? R[3][2] : 9) + 3, MC.shallow); poly(R.map((p) => [p[0], p[1]]), R[3] ? R[3][2] : 9, MC.river); }
    if (L.WATERFALL) blob(L.WATERFALL.x, L.WATERFALL.z, 6, MC.foam, 0.9);
    // roads
    const curveOf = (r) => { const c = roadCurves && roadCurves.find((x) => x.road.id === r.id); return c ? c.pts.map((p) => [p.x ?? p[0], p.z ?? p[1]]) : r.pts; };
    for (const r of L.ROADS) { const pts = curveOf(r); poly(r.loop ? [...pts, pts[0]] : pts, r.width + 2.4, MC.roadEdge); }
    for (const r of L.ROADS) {
      const pts = curveOf(r), col = r.type === 'dirt' ? MC.dirt : r.type === 'wood' ? MC.wood : r.type === 'garden' ? MC.garden : MC.road;
      poly(r.loop ? [...pts, pts[0]] : pts, r.width, col);
    }
    if (L.PLAZA) { blob(L.PLAZA.x, L.PLAZA.z, L.PLAZA.r, MC.plaza); blob(L.PLAZA.x, L.PLAZA.z, L.PLAZA.r * 0.82, mixHex(MC.plaza, CREAM, 0.35)); }
    if (L.FOUNTAIN) { blob(L.FOUNTAIN.x, L.FOUNTAIN.z, L.FOUNTAIN.r + 1.2, MC.plaza); blob(L.FOUNTAIN.x, L.FOUNTAIN.z, L.FOUNTAIN.r, MC.lake); }
    // gardens and buildings
    for (const b of L.GARDEN_BEDS || []) { g.fillStyle = GROUND.soil; const w = b.w * k(), d = b.d * k(); roundRect(toX(b.x) - w / 2, toY(b.z) - d / 2, w, d, 3); g.fill(); }
    for (const p of L.PLOTS) {
      const sz = (p.name && p.id !== 'home' ? 15 : 11) * k(), px = toX(p.x), py = toY(p.z);
      g.save(); g.translate(px, py); g.rotate(-(p.facing || 0));
      g.fillStyle = 'rgba(46,42,51,.16)'; roundRect(-sz / 2 + 1.5, -sz / 2 + 2, sz, sz, Math.min(4, sz / 4)); g.fill();
      g.fillStyle = p.name && p.id !== 'home' ? MC.shopRoof : p.home ? UI.coin : MC.roof; roundRect(-sz / 2, -sz / 2, sz, sz, Math.min(4, sz / 4)); g.fill();
      g.fillStyle = 'rgba(251,246,236,.35)'; g.fillRect(-sz / 2 + sz * 0.15, -1, sz * 0.7, 2); g.restore();
    }
    // pins (zoomed out: shops and villagers are small dots so the area names stay readable)
    hits.length = 0;
    const far = view.s < 1.7;
    const addPin = (x, zz, color, ic, info, r = 13, ring = false) => {
      const px = toX(x), py = toY(zz); if (px < -30 || py < -30 || px > W + 30 || py > Hh + 30) return;
      if (far && (info.kind === 'shop' || info.kind === 'person') && !ring) { g.fillStyle = color; g.strokeStyle = CREAM; g.lineWidth = 2; g.beginPath(); g.arc(px, py, info.kind === 'person' ? 4.5 : 5.5, 0, Math.PI * 2); g.fill(); g.stroke(); hits.push({ px, py, r: 12, info }); return; }
      pin(px, py, color, ic, far ? Math.min(r, 11) : r, ring); hits.push({ px, py, r: r + 8, info });
    };
    const shopIds = game && game.shop ? Object.keys(game.shop.shops) : [];
    if (layers.gardens) for (const b of L.GARDEN_BEDS || []) addPin(b.x, b.z, MC.pinGarden, 'sprout', { kind: 'garden', id: b.id, name: b.owner === 'player' ? 'Your Garden' : 'Community Garden', x: b.x, z: b.z, desc: b.owner === 'player' ? `${b.plots} plots behind your house. Plant, water each day and harvest.` : `${b.plots} shared plots between the blossom trees. They open as you level up.` }, sel && sel.id === b.id ? 15 : 12, sel && sel.id === b.id);
    if (layers.fishing) for (const f of L.FISHING || []) addPin(f.x, f.z, MC.pinFish, 'fish', { kind: 'fishing', id: f.id, name: f.name, x: f.x, z: f.z, water: f.water, desc: `A fishing spot on the ${f.water}.` }, sel && sel.id === f.id ? 15 : 12, sel && sel.id === f.id);
    if (layers.shops) for (const p of L.PLOTS) if (p.name && (shopIds.includes(p.id) || p.id === 'townhall')) addPin(p.x, p.z - 10, MC.pinShop, p.id === 'townhall' ? 'scroll' : 'shop', { kind: 'shop', id: p.id, name: p.name, x: p.x, z: p.z }, sel && sel.id === p.id ? 15 : 12, sel && sel.id === p.id);
    const home = L.PLOTS.find((p) => p.home); if (home) addPin(home.x, home.z - 10, MC.pinHome, 'home', { kind: 'home', id: 'home', name: 'Your Home', x: home.x, z: home.z, desc: 'Your house on Rose Avenue, with your garden behind it.' }, 14, sel && sel.id === 'home');
    if (layers.people && game && game.npcs) {
      let all = []; try { all = game.npcs.whereAll(); } catch { /* no villagers yet */ }
      for (const w of all) {
        const live = npcWhere ? safeCall(() => npcWhere(w.id)) : null, at = live && Number.isFinite(live.x) ? live : w;
        if (w.indoor && !live) continue;
        const v = safeCall(() => game.npcs.get(w.id)); if (!v) continue;
        addPin(at.x, at.z, MC.pinPeople, 'user', { kind: 'person', id: w.id, name: v.name, x: at.x, z: at.z, desc: v.jobTitle ? cap(v.jobTitle) : '', place: w.name, act: w.act }, 10, sel && sel.id === w.id);
      }
    }
    placed.length = 0;
    for (const a of L.AREAS) label(a.name, a.x, a.z - a.r * 0.55, { size: view.s > 2.2 ? 12 : 13 });
    // you: an arrow in a ring, always on top
    const pp = playerPos ? safeCall(playerPos) : null;
    if (pp && Number.isFinite(pp.x)) {
      const px = toX(pp.x), py = toY(pp.z), yaw = Number.isFinite(pp.yaw) ? pp.yaw : Math.PI;
      g.fillStyle = 'rgba(228,106,100,.22)'; g.beginPath(); g.arc(px, py, 20, 0, Math.PI * 2); g.fill();
      g.save(); g.translate(px, py); g.rotate(-yaw + Math.PI);
      g.fillStyle = MC.you; g.strokeStyle = CREAM; g.lineWidth = 3; g.beginPath(); g.moveTo(0, -12); g.lineTo(9, 9); g.lineTo(0, 4.5); g.lineTo(-9, 9); g.closePath(); g.stroke(); g.fill(); g.restore();
    }
    // a compass rose (north is up)
    g.save(); g.translate(W - 30, 30); g.fillStyle = 'rgba(251,246,236,.9)'; g.beginPath(); g.arc(0, 0, 19, 0, Math.PI * 2); g.fill();
    g.fillStyle = MC.you; g.beginPath(); g.moveTo(0, -13); g.lineTo(5, 0); g.lineTo(-5, 0); g.fill(); g.fillStyle = MC.roadEdge; g.beginPath(); g.moveTo(0, 13); g.lineTo(5, 0); g.lineTo(-5, 0); g.fill();
    g.fillStyle = INK; g.font = '900 9px Nunito, system-ui, sans-serif'; g.textAlign = 'center'; g.fillText('N', 0, -14 + 22 + 6 - 22); g.restore();
  }
  function peak(x, z, r, color = MC.mountain, cap = false) {
    const px = toX(x), py = toY(z), w = r * k(), hgt = r * 1.1 * k();
    g.fillStyle = color; g.beginPath(); g.moveTo(px - w, py + hgt * 0.4); g.quadraticCurveTo(px - w * 0.2, py - hgt * 0.75, px, py - hgt * 0.8); g.quadraticCurveTo(px + w * 0.25, py - hgt * 0.7, px + w, py + hgt * 0.4); g.closePath(); g.fill();
    if (!cap) return;
    g.fillStyle = MC.mountainLight; g.beginPath(); g.moveTo(px - w * 0.15, py - hgt * 0.6); g.quadraticCurveTo(px - w * 0.05, py - hgt * 0.76, px, py - hgt * 0.8); g.quadraticCurveTo(px + w * 0.12, py - hgt * 0.74, px + w * 0.3, py - hgt * 0.5); g.lineTo(px, py - hgt * 0.45); g.closePath(); g.fill();
  }
  const hits = [];

  // ---------------------------------------------------------------- gestures (its own: never the game camera)
  const pts = new Map(); let pinch0 = 0, moved = 0;
  cv.style.touchAction = 'none';
  cv.addEventListener('pointerdown', (e) => { e.stopPropagation(); e.mlUi = true; cv.setPointerCapture?.(e.pointerId); pts.set(e.pointerId, [e.clientX, e.clientY]); moved = 0; if (pts.size === 2) { const [a, b] = [...pts.values()]; pinch0 = Math.hypot(a[0] - b[0], a[1] - b[1]); } });
  cv.addEventListener('pointermove', (e) => {
    if (!pts.has(e.pointerId)) return; const p0 = pts.get(e.pointerId); pts.set(e.pointerId, [e.clientX, e.clientY]);
    if (pts.size === 1) { const dx = e.clientX - p0[0], dy = e.clientY - p0[1]; moved += Math.abs(dx) + Math.abs(dy); view.cx -= dx / k(); view.cz -= dy / k(); clampView(); draw(); }
    else if (pts.size === 2) { const [a, b] = [...pts.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch0) { view.s *= d / pinch0; clampView(); draw(); } pinch0 = d; moved += 10; }
  });
  cv.addEventListener('pointerup', (e) => {
    if (!pts.has(e.pointerId)) return; pts.delete(e.pointerId); if (pts.size < 2) pinch0 = 0;
    if (moved > 8) return;
    const r = cv.getBoundingClientRect(), px = e.clientX - r.left, py = e.clientY - r.top;
    let best = null, bd = 1e9; for (const h of hits) { const d = Math.hypot(h.px - px, h.py - py); if (d < h.r && d < bd) { bd = d; best = h.info; } }
    if (!best) { const [x, z] = fromXY(px, py); const a = L.areaAt ? L.areaAt(x, z) : null; if (a) best = { kind: 'area', id: a.id, name: a.name, desc: a.desc, x: a.x, z: a.z }; }
    sel = best; draw(); onSelect && onSelect(best);
  });
  cv.addEventListener('pointercancel', (e) => pts.delete(e.pointerId));
  cv.addEventListener('wheel', (e) => {
    e.preventDefault(); e.stopPropagation();
    const r = cv.getBoundingClientRect(), [wx, wz] = fromXY(e.clientX - r.left, e.clientY - r.top);
    view.s *= e.deltaY > 0 ? 0.88 : 1.14; clampView();
    const [nx, nz] = fromXY(e.clientX - r.left, e.clientY - r.top); view.cx += wx - nx; view.cz += wz - nz; clampView(); draw();
  }, { passive: false });

  const ro = new ResizeObserver(resize); ro.observe(host); resize();
  return {
    canvas: cv, draw,
    center() { const pp = playerPos ? safeCall(playerPos) : null; if (pp && Number.isFinite(pp.x)) { view.cx = pp.x; view.cz = pp.z; view.s = Math.max(view.s, 2); clampView(); draw(); } },
    zoomBy(f) { view.s *= f; clampView(); draw(); },
    setLayers(o) { Object.assign(layers, o); draw(); },
    select(info) { sel = info; draw(); },
    get layers() { return { ...layers }; },
    dispose() { ro.disconnect(); cv.remove(); },
  };
}
const safeCall = (f) => { try { return f(); } catch { return null; } };
const cap = (s) => String(s || '').charAt(0).toUpperCase() + String(s || '').slice(1);
