// Wild Adventures, release 38: the map's new art (the owner's revamp, approved 25 Nov 2026: floors, water edges, roads
// and paths, walls and cliffs, trees and props). Pictures come from tools/map_art/export_game_art.py, at 64 px a map
// square, and are drawn at the map's 16 world px a square with smoothing, so they stay sharp at every zoom.
// Each ground square is composed once (its floor, soft edges where a softer ground meets it, shores, kerbs and lane
// lines, cliff faces) and kept; water squares have four frames for their ripples and foam. Trees and props are single
// pictures with their foot marked, drawn in the map's depth order so a trainer passes behind or in front of them.
// Anything not covered here is drawn as before.
(function (root) {
  const V = '48b', BASE = '/arcade/wild-adventures/art/';
  const imgs = new Map();
  let INDEX = null;
  function img(name) {
    let i = imgs.get(name);
    if (!i) { i = new Image(); i.decoding = 'async'; i.onload = () => { i._ok = true; }; i.src = `${BASE}${name}.webp?v=${V}`; imgs.set(name, i); }
    return i._ok ? i : null;
  }
  fetch(`${BASE}index.json?v=${V}`, { credentials: 'same-origin' }).then((r) => (r.ok ? r.json() : null)).then((j) => { INDEX = j; }).catch(() => {});
  const FLOORS = ['asphalt_road', 'basalt_flagstones', 'beach_sand', 'brick_basket_weave', 'brick_herringbone', 'brick_running_bond', 'cave_floor', 'ceramic_tiles', 'cobblestone', 'concrete_pavers', 'desert_sand', 'dirt_path', 'dry_grass', 'flagstone', 'ice', 'lawn', 'marble', 'marsh', 'meadow', 'mud', 'snow', 'soil', 'tall_grass', 'terracotta_tiles', 'volcanic_ash', 'wet_sand', 'wood_floor', 'wooden_deck'];
  FLOORS.concat(['reef_water']).forEach((f) => img('f_' + f)); img('w_ripple'); img('w_noise');

  // ---------------------------------------------------------------- what each ground code looks like now
  const FAM = { desert_sand: 'sand', beach_sand: 'sand', wet_sand: 'sand', lawn: 'grass', meadow: 'grass', dry_grass: 'grass' };
  const SOFT = { lawn: 6, meadow: 6, marsh: 6, dry_grass: 6, snow: 6, ice: 2, tall_grass: 7, desert_sand: 4, beach_sand: 4, wet_sand: 4, volcanic_ash: 5, cave_floor: 5, dirt_path: 3, mud: 3, soil: 3 };
  function waterType(m) { return m.dark ? 'cave' : m.marsh ? 'marsh' : (m.snowy || m.icy) ? 'icy' : (m.id === 'azure' || m.city) ? 'sea' : m.desert ? 'oasis' : 'lake'; }
  const GRAND = {   // [the Gym's way, the Arena's way]: texture, tint, how much tint
    valley: [['brick_herringbone'], ['brick_basket_weave']],
    emberfall: [['terracotta_tiles', '#b0462a', 0.3], ['brick_running_bond', '#8a3a28', 0.3]],
    azure: [['ceramic_tiles', '#5a9ad0', 0.45], ['brick_herringbone', '#f0c890', 0.3]],
    frostveil: [['brick_running_bond', '#c8dcf0', 0.45], ['ceramic_tiles', '#5a8ac8', 0.5]],
    duskmire: [['brick_running_bond', '#5a6a4a', 0.4], ['brick_basket_weave', '#4a5a48', 0.4]],
    solstice: [['terracotta_tiles'], ['ceramic_tiles', '#2a8aa8', 0.5]],
    celestial: [['ceramic_tiles', '#7ab0e8', 0.5], ['brick_herringbone', '#e8c860', 0.45]],
  };
  function look(m, g) {
    const F = (t, tint, a) => ({ t, tint, a: a || 0.4 });
    switch (g) {
      case 'G': case 'g': return m.indoor ? null : F('lawn');
      case 'F': return F('meadow');
      case 'T': return F('tall_grass');
      case 'R': return { ...(m.marsh ? F('marsh') : F('lawn')), reeds: 1 };
      case 'mR': return { ...F('marsh'), reeds: 1 };
      case 'fR': return { ...F('snow'), reeds: 2 };
      case 'P': return F('dirt_path');
      case 'L': return m.city ? F('concrete_pavers') : F('flagstone');
      case 'S': return F('beach_sand');
      case 'W': return { w: waterType(m) };
      case 'cw': return { w: 'cave' };
      case '5': return { w: 'spring' };
      case 'a': case 'I': return F('reef_water');
      case 'z': return { w: waterType(m) };
      case 'X': return m.city ? F('concrete_pavers') : m.desert ? F('desert_sand') : m.id === 'azure' ? F('beach_sand') : m.id === 'emberfall' ? F('volcanic_ash') : m.celestial ? F('meadow', '#f4fff8', 0.35) : F('lawn');
      case 'x': return F('lawn');
      case 'mX': return F('marsh');
      case 'fX': return F('snow');
      case '3': return { w: 'lava' };
      case 'M': case 'N': return { k: m.snowy ? 'snowrock' : 'rock' };
      case 'C': return F('cave_floor');
      case '7': return F('cave_floor', '#2a2036', 0.55);   // release 40: the Obsidian Cavern's dark glassy floor
      case 'U': return F('dirt_path', '#c8b48a', 0.3);     // release 40: the worn ground at a cave's way out
      case 'V': return F('cave_floor', '#4a3e36', 0.35);
      case 'D': return F('cave_floor', '#3a2420', 0.45);
      case 'c': return { k: 'cave' };
      case 'w': return F('wood_floor');
      case 'A': return { ...F('asphalt_road'), road: 1 };
      case 'J': return { ...F('asphalt_road'), road: 2 };
      case 'd': case '6': return m.id === 'azure' ? { ...F('flagstone', '#b5844f', 0.38), crisp: 1 } : F('wooden_deck');   // (release 48, the owner: "In region 3 - im not a fan of wooden floors across all the region, replace them with similar color solid flooring")
      case 'Q': return m.indoor ? null : { bridge: 1 };
      case 'cQ': return { bridge: 1, sky: 1 };   // release 40: a bridge between the islands, over open sky
      case 'eQ': return { bridge: 1, w: 'lava' };   // release 40: a bridge over the lava
      case '1': return F('volcanic_ash');
      case '2': return F('dry_grass', '#6a4a30', 0.35);
      case '4': return { k: 'basalt' };
      case 'eM': return { k: 'volcanic' };
      case 'eF': return F('volcanic_ash', '#2a2020', 0.35);
      case 'eL': return F('flagstone', '#c09070', 0.35);
      case 'ecL': return F('flagstone', '#5e463c', 0.55);   // release 39: Cinderpeak's square (the owner: the floor was brighter than its walks)
      case '9': return F('basalt_flagstones');
      // release 39: the way to the Gym ({) and the way to the Arena (}), each town's own
      case '{': case '}': { const W = GRAND[m.id] || GRAND.valley; const v = W[g === '{' ? 0 : 1]; return { ...F(v[0], v[1], v[2]), crisp: 1 }; }
      case 'fG': case 'fF': return F('snow');
      case 'fT': return F('tall_grass', '#eef4f8', 0.8);   // (release 40: frosted, not green squares on the snow)
      case 'fS': return F('ice');
      case 'fP': return F('snow', '#9ab0c8', 0.3);
      case 'fL': return F('cobblestone', '#eef4fa', 0.35);
      case 'fM': return { k: 'glacier' };
      case 'iC': return F('cave_floor', '#b8d8ec', 0.35);
      case 'ic': return { k: 'icecave' };
      case 'mG': case 'mF': return F('marsh');
      case 'mT': return F('tall_grass', '#4a5a30', 0.4);
      case 'mS': return F('mud');
      case 'mP': return F('dirt_path', '#4a4030', 0.3);
      case 'mL': return F('cobblestone', '#4a5040', 0.35);
      case 'mM': return { k: 'marshrock' };
      case 'mW': return { w: 'marsh' };
      case 'dS': return F('desert_sand');
      case 'dG': return F('desert_sand', '#b8885a', 0.3);
      case 'dT': return F('dry_grass', '#e8c890', 0.35);
      case 'dM': return { k: 'sandstone' };
      case 'dP': return F('dirt_path', '#e8c090', 0.35);
      case 'dL': return F('flagstone', '#f0c890', 0.4);
      case 'cG': return F('meadow', '#f4fff8', 0.35);
      case 'cT': return F('tall_grass', '#e8f4fa', 0.45);
      case 'cM': return { k: 'white' };
      case 'cP': return F('marble', '#8f887c', 0.4);   // (release 47, the owner: "Darken the tiles or flooring a bit so the buildings etc will be highlighted more")
      case 'cL': return m.city ? F('concrete_pavers') : F('marble', '#8f887c', 0.4);
      case 'vL': return F('marble', '#b4aea4', 0.32);   // release 45: Voltaris's square: large pale granite slabs
      case 'qL': return m.plazaLook ? F(m.plazaLook[0], m.plazaLook[1], m.plazaLook[2]) : F('flagstone');   // release 48: a region's square, its own floor in its region's colour
      case 'bL': return { ...F('brick_herringbone'), crisp: 1 };   // release 46: the pier's brick floor
      case 'sL': return { ...F('marble', '#3c4048', 0.62), crisp: 1 };   // release 46: the scramble plaza: large charcoal stone slabs
      case 'cS': return m.city ? F('beach_sand') : F('beach_sand', '#e8dcf8', 0.35);
      case 'kL': return F('basalt_flagstones', '#8a8098', 0.3);
      case 'kD': return F('basalt_flagstones', '#2a2430', 0.35);
      case 'kZ': return { k: 'castle', top: 1 };
      case 'kF': return { k: 'castle', face: 1 };
    }
    return null;
  }
  const famOf = (d) => !d ? '-' : d.w ? (d.w === 'lava' ? 'L' : 'w') : d.k ? 'k' + d.k : d.bridge ? 'w' : d.road ? 'r' : d.t;
  const WPAL = { lake: ['#6aa8b0', '#1e4f72', 3], sea: ['#7ad8d0', '#1a6aa0', 4], marsh: ['#5e7a62', '#1a2e2c', 2], cave: ['#2e4a52', '#081418', 2], icy: ['#3a6a8a', '#0c2440', 3],
    oasis: ['#8ae0d0', '#1e7a9a', 2.5], spring: ['#b0ece4', '#3aa8b8', 1.5], reef: ['#a8f4e4', '#3a9ec8', 3] };
  const FOAM = { lake: 0.35, sea: 0.85, marsh: 0.15, cave: 0.12, icy: 0.5, oasis: 0.4, spring: 0.25, reef: 0.7 };

  // ---------------------------------------------------------------- helpers
  const cnv = (w = 64, h = 64) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  let NZ = null;   // the seamless noise (0..1), 256 × 256, for soft and broken edges
  function noiseReady() {
    if (NZ) return true;
    const i = img('w_noise'); if (!i) return false;
    const c = cnv(256, 256), g = c.getContext('2d'); g.drawImage(i, 0, 0);
    const d = g.getImageData(0, 0, 256, 256).data; NZ = new Float32Array(65536);
    for (let k = 0; k < 65536; k++) NZ[k] = d[k * 4 + 3] / 255;
    return true;
  }
  const nz = (wx, wy) => NZ[((wy & 255) << 8) | (wx & 255)];
  let NZB = null;
  function smoothNoise() {
    if (NZB) return NZB;
    let a = Float32Array.from(NZ); const b = new Float32Array(65536), R = 7;
    for (let pass = 0; pass < 2; pass++) {
      for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) { let t = 0; for (let k = -R; k <= R; k++) t += a[(y << 8) | ((x + k) & 255)]; b[(y << 8) | x] = t / (2 * R + 1); }
      for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) { let t = 0; for (let k = -R; k <= R; k++) t += b[(((y + k) & 255) << 8) | x]; a[(y << 8) | x] = t / (2 * R + 1); }
    }
    let lo = 1, hi = 0; for (const v of a) { if (v < lo) lo = v; if (v > hi) hi = v; }
    for (let k = 0; k < 65536; k++) a[k] = (a[k] - lo) / (hi - lo + 1e-6);
    NZB = a; return a;
  }
  const nzb = (wx, wy) => smoothNoise()[((wy & 255) << 8) | (wx & 255)];
  const hex = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
  function texInto(g, d, sx, sy) {
    const t = img('f_' + d.t); if (!t) return false;
    g.drawImage(t, sx, sy, 64, 64, 0, 0, 64, 64);
    if (d.tint) { g.save(); g.globalCompositeOperation = 'source-atop'; g.globalAlpha = d.a; g.fillStyle = d.tint; g.fillRect(0, 0, 64, 64); g.restore(); }
    return true;
  }
  // A mask that is solid along one side (or round one corner) and breaks up into the noise `w` px in.
  const masks = new Map();
  function mask(side, w, sx, sy) {
    const key = `${side}${w}|${sx}|${sy}`; let c = masks.get(key); if (c) return c;
    c = cnv(); const g = c.getContext('2d'), im = g.createImageData(64, 64);
    for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) {
      let d;
      if (side === 'N') d = y; else if (side === 'S') d = 63 - y; else if (side === 'W') d = x; else if (side === 'E') d = 63 - x;
      else { const cx = side[1] === 'W' ? 0 : 63, cy = side[0] === 'N' ? 0 : 63; d = Math.hypot(x - cx, y - cy); }
      const a = Math.max(0, Math.min(1, (w - d + (nz(sx + x, sy + y) - 0.5) * w * 0.9) / 4));
      im.data[(y * 64 + x) * 4 + 3] = a * 255;
    }
    g.putImageData(im, 0, 0); masks.set(key, c); return c;
  }
  const tmp = cnv(), tg = tmp.getContext('2d');
  function overlay(g, d, sx, sy, side, w) {   // the neighbour's floor laid over this square's edge, broken up
    tg.globalCompositeOperation = 'source-over'; tg.clearRect(0, 0, 64, 64);
    if (!texInto(tg, d, sx, sy)) return;
    tg.globalCompositeOperation = 'destination-in'; tg.drawImage(mask(side, w, sx, sy), 0, 0); tg.globalCompositeOperation = 'source-over';
    g.drawImage(tmp, 0, 0);
  }
  function band(g, side, w, col, a0, a1) {   // a gradient band along one side
    const [x0, y0, x1, y1] = side === 'N' ? [0, 0, 0, w] : side === 'S' ? [0, 64, 0, 64 - w] : side === 'W' ? [0, 0, w, 0] : [64, 0, 64 - w, 0];
    const gr = g.createLinearGradient(x0, y0, x1, y1); gr.addColorStop(0, `rgba(${col},${a0})`); gr.addColorStop(1, `rgba(${col},${a1})`);
    g.fillStyle = gr; g.fillRect(side === 'E' ? 64 - w : 0, side === 'S' ? 64 - w : 0, side === 'N' || side === 'S' ? 64 : w, side === 'W' || side === 'E' ? 64 : w);
  }

  // ---------------------------------------------------------------- water depth (squares from the shore), per map
  function depth(m) {
    if (m._wd) return m._wd;
    const W = m.w, H = m.h, d = new Float32Array(W * H), q = [];
    const wet = (x, y) => 'W5a3QzI'.includes(m.t[y][x]);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { if (wet(x, y)) d[y * W + x] = 99; else { d[y * W + x] = 0; q.push(y * W + x); } }
    for (let h = 0; h < q.length; h++) {
      const i = q[h], x = i % W, y = (i / W) | 0;
      for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + a, ny = y + b; if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue; const j = ny * W + nx; if (d[j] > d[i] + 1) { d[j] = d[i] + 1; q.push(j); } }
    }
    m._wd = d; return d;
  }
  function waterInto(g, m, x, y, type, f, side) {
    const d = depth(m), W = m.w;
    const at = (a, b) => (a < 0 || b < 0 || a >= m.w || b >= m.h) ? 3 : Math.min(8, d[b * W + a]);
    const cn = (a, b) => (at(a - 1, b - 1) + at(a, b - 1) + at(a - 1, b) + at(a, b)) / 4;
    const c00 = cn(x, y), c10 = cn(x + 1, y), c01 = cn(x, y + 1), c11 = cn(x + 1, y + 1);
    if (type === 'lava') return lavaInto(g, x, y, f, [c00, c10, c01, c11]);
    const [sh, dp, D] = WPAL[type] || WPAL.lake, S = hex(sh), P = hex(dp);
    const im = g.createImageData(64, 64), sx = (x & 3) * 64, sy = (y & 3) * 64;
    for (let py = 0; py < 64; py++) for (let px = 0; px < 64; px++) {
      const u = px / 63, v = py / 63, dd = (c00 * (1 - u) + c10 * u) * (1 - v) + (c01 * (1 - u) + c11 * u) * v;
      const t = Math.min(1, Math.max(0, dd / D + (nz(sx + px, sy + py) - 0.5) * 0.12)) ** 0.75, k = (py * 64 + px) * 4;
      im.data[k] = S[0] + (P[0] - S[0]) * t; im.data[k + 1] = S[1] + (P[1] - S[1]) * t; im.data[k + 2] = S[2] + (P[2] - S[2]) * t; im.data[k + 3] = 255;
    }
    g.putImageData(im, 0, 0);
    const rip = img('w_ripple');
    if (rip) { g.save(); g.globalAlpha = type === 'marsh' || type === 'cave' ? 0.25 : 0.5; g.drawImage(rip, (sx + f * 16) % 256, sy, 64, 64, 0, 0, 64, 64); if ((sx + f * 16) % 256 > 192) g.drawImage(rip, 0, sy, 64, 64, 256 - (sx + f * 16) % 256, 0, 64, 64); g.restore(); }
    if (type === 'spring') { g.fillStyle = 'rgba(255,255,255,.16)'; g.fillRect(0, 0, 64, 64); }
    // foam where the water meets land, breaking up, coming and going with the frames
    const fa = FOAM[type] || 0.4;
    for (const s of side) {
      tg.globalCompositeOperation = 'source-over'; tg.clearRect(0, 0, 64, 64); tg.fillStyle = `rgba(250,252,255,${fa})`; tg.fillRect(0, 0, 64, 64);
      tg.globalCompositeOperation = 'destination-in'; tg.drawImage(mask(s, 6 + (f % 2) * 3, sx + f * 7, sy), 0, 0); tg.globalCompositeOperation = 'source-over';
      g.drawImage(tmp, 0, 0);
      if (type === 'sea' || type === 'reef') { g.save(); g.globalAlpha = 0.35; band(g, s, 18 + f * 2, '255,255,255', 0, 0.0); g.restore(); }
      band(g, s, 10, '0,0,0', 0.18, 0);
    }
  }
  function lavaInto(g, x, y, f, cs) {
    const im = g.createImageData(64, 64), sx = (x & 3) * 64, sy = (y & 3) * 64, ph = f * 9;
    for (let py = 0; py < 64; py++) for (let px = 0; px < 64; px++) {
      const u = px / 63, v = py / 63, dd = (cs[0] * (1 - u) + cs[1] * u) * (1 - v) + (cs[2] * (1 - u) + cs[3] * u) * v;
      const wx = x * 64 + px, wy = y * 64 + py, n = nzb(wx + ph, wy), n2 = nzb(wx + 97, wy + 131 + ph), k = (py * 64 + px) * 4;
      const vein = Math.max(0, 1 - Math.abs(n - 0.5) / 0.05), crust = dd < 0.4 + n2 * 0.5 || n2 > 0.8;
      let r, gg, b;
      if (crust) { const c = 28 + n2 * 30; r = c + 8; gg = c; b = c - 2; if (Math.abs(n2 - 0.5) < 0.02) { r = 255; gg = 120; b = 40; } }
      else { r = 216 + 39 * vein; gg = 72 + 136 * vein; b = 26 + 70 * vein; }
      im.data[k] = r; im.data[k + 1] = gg; im.data[k + 2] = b; im.data[k + 3] = 255;
    }
    g.putImageData(im, 0, 0);
  }

  // ---------------------------------------------------------------- cliffs
  // Release 38e (the owner, 26 Nov 2026: "no hard square cliffs, edges"): a natural cliff's outline is worked out over
  // the whole cliff, not square by square. Each corner where four squares meet takes the share of them that are cliff,
  // and the edge runs where that, blended across the square, is one half (broken up a little). A straight side stays on
  // its line, an outer corner rounds off, an inner corner fills in, a staircase of single squares becomes a slope. The
  // ground squares beside a cliff draw their share of it too. Castle walls stay square; caves come with their own set.
  const NATURAL = (k) => k !== 'castle';   // (26 Nov 2026: the caves' walls too, the owner asked for no square turns in them)
  const cliffTop = (k) => img(k === 'glacier' || k === 'snowrock' ? 'f_snow' : 't_' + k);
  const smasks = new Map();
  // sg: +1 when the shares are the leading side's, -1 when they are the other side's, so that both sides of a border
  // wander the same way and meet without a seam
  function smoothMask(c, sx, sy, sg = 1) {   // c: the four corners' shares, [NW, NE, SW, SE]
    const key = `${c.join(',')}|${sx}|${sy}|${sg}`; let cv = smasks.get(key); if (cv) return cv;
    cv = cnv(); const g = cv.getContext('2d'), im = g.createImageData(64, 64);
    for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) {
      const u = x / 64, w = y / 64, v = (c[0] * (1 - u) + c[1] * u) * (1 - w) + (c[2] * (1 - u) + c[3] * u) * w;
      const a = Math.max(0, Math.min(1, (v - 0.5 + sg * ((nzb(sx + x, sy + y) - 0.5) * 0.6 + (nz(sx + x, sy + y) - 0.5) * 0.14)) * 14));   // a slow wander and a fine breakup
      im.data[(y * 64 + x) * 4 + 3] = a * 255;
    }
    g.putImageData(im, 0, 0);
    if (smasks.size > 900) smasks.clear();
    smasks.set(key, cv); return cv;
  }
  // Release 45 (the owner: "Fill in the entire area where grass is supposed to grow and fill in those where bricks are
  // supposed to be, in a straight or maybe a bit curve line"): in the city, lawn and paving meet on one clean line (the
  // same field as the soft edges, without their wander), straight along a run and rounding off at corners, a kerb on it.
  const cmasks = new Map();
  function crispMask(c, kerb) {
    const key = `${c.join(',')}|${kerb ? 1 : 0}`; let cv = cmasks.get(key); if (cv) return cv;
    cv = cnv(); const g = cv.getContext('2d'), im = g.createImageData(64, 64);
    for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) {
      const u = (x + 0.5) / 64, w = (y + 0.5) / 64, v = (c[0] * (1 - u) + c[1] * u) * (1 - w) + (c[2] * (1 - u) + c[3] * u) * w;
      const du = (c[1] - c[0]) * (1 - w) + (c[3] - c[2]) * w, dw = (c[2] - c[0]) * (1 - u) + (c[3] - c[1]) * u, gp = Math.max(1e-4, Math.hypot(du, dw) / 64);
      const d = (v - 0.5) / gp;   // pixels from the line (+ inside)
      const a = kerb ? Math.max(0, Math.min(1, 3.2 - Math.abs(d))) : Math.max(0, Math.min(1, 0.5 + d));
      im.data[(y * 64 + x) * 4 + 3] = a * 255;
    }
    g.putImageData(im, 0, 0);
    if (cmasks.size > 900) cmasks.clear();
    cmasks.set(key, cv); return cv;
  }
  function shares(n, is, self) {
    const o = (s) => (n[s] === undefined ? self : is(n[s]) ? 1 : 0);
    return [(self + o('N') + o('W') + o('NW')) / 4, (self + o('N') + o('E') + o('NE')) / 4, (self + o('S') + o('W') + o('SW')) / 4, (self + o('S') + o('E') + o('SE')) / 4];
  }
  // The cliff's shares at this square's corners, the square itself counted as `self` (1 for a cliff square, 0 for ground).
  function corners(n, k, self) {
    const o = (s) => (n[s] === undefined ? self : n[s] && n[s].k === k && !n[s].top && !n[s].face ? 1 : 0);
    return [(self + o('N') + o('W') + o('NW')) / 4, (self + o('N') + o('E') + o('NE')) / 4, (self + o('S') + o('W') + o('SW')) / 4, (self + o('S') + o('E') + o('SE')) / 4];
  }
  const ctmp = cnv(), ctg = ctmp.getContext('2d');
  // The cliff as it looks in this square: its snow or rock top, and its face where it drops to the ground below.
  function cliffLayer(k, sx, y, layout) {
    const top = cliffTop(k), face = img('c_' + k); if (!top || !face) return false;
    ctg.globalCompositeOperation = 'source-over'; ctg.clearRect(0, 0, 64, 64);
    if (layout === 'face') ctg.drawImage(face, sx, 0, 64, 64, 0, 0, 64, 64);
    else {
      ctg.drawImage(top, sx, (y & 3) * 64, 64, 64, 0, 0, 64, 64);
      if (layout === 'drop') { ctg.drawImage(face, sx, 0, 64, 64, 0, 14, 64, 50); ctg.fillStyle = 'rgba(255,255,255,.35)'; ctg.fillRect(0, 12, 64, 3); }
    }
    return true;
  }
  function laySmooth(g, c, sx, y) {
    ctg.globalCompositeOperation = 'destination-in'; ctg.drawImage(smoothMask(c, sx, (y & 3) * 64), 0, 0); ctg.globalCompositeOperation = 'source-over';
    g.save(); g.shadowColor = 'rgba(0,0,0,.3)'; g.shadowBlur = 7; g.shadowOffsetX = 2; g.shadowOffsetY = 3; g.drawImage(ctmp, 0, 0); g.restore();
  }
  function cliffInto(g, m, d, sx, x, y, n, f) {
    const top = cliffTop(d.k), face = img('c_' + d.k);
    if (!top || !face) return false;
    const same = (e) => e && e.k === d.k, open = (s) => n[s] !== undefined && !same(n[s]);
    if (d.face) { g.drawImage(face, sx, 0, 64, 64, 0, 0, 64, 64); return true; }
    if (!NATURAL(d.k) || d.top) {   // castle walls: square, as designed
      g.drawImage(top, sx, (y & 3) * 64, 64, 64, 0, 0, 64, 64);
      if (!d.top && open('S')) { g.drawImage(face, sx, 0, 64, 64, 0, 14, 64, 50); g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(0, 12, 64, 3); }
      if (!same(n.N)) { g.fillStyle = 'rgba(255,255,255,.3)'; g.fillRect(0, 0, 64, 3); }
      if (!same(n.W)) { g.fillStyle = 'rgba(255,255,255,.22)'; g.fillRect(0, 0, 3, 64); }
      if (!same(n.E)) { g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(61, 0, 3, 64); }
      return true;
    }
    const c = corners(n, d.k, 1);
    if (Math.min(...c) < 1) {   // some ground shows: lay it first
      const under = ['S', 'W', 'E', 'N', 'SW', 'SE', 'NW', 'NE'].map((s) => n[s]).find((e) => e && !e.k && (e.t || e.w));
      if (under && under.w) waterInto(g, m, x, y, under.w, f, []);
      else if (!(under && texInto(g, under, sx, (y & 3) * 64))) g.drawImage(top, sx, (y & 3) * 64, 64, 64, 0, 0, 64, 64);
    }
    cliffLayer(d.k, sx, y, open('S') ? 'drop' : 'top');
    if (Math.min(...c) < 1) laySmooth(g, c, sx, y); else g.drawImage(ctmp, 0, 0);
    return true;
  }
  // A ground square beside a natural cliff: the cliff's rounded share of it.
  function cliffFillets(g, sx, y, n) {
    const ref = ['W', 'E', 'N', 'S', 'NW', 'NE', 'SW', 'SE'].find((s) => n[s] && n[s].k && NATURAL(n[s].k) && !n[s].top && !n[s].face); if (!ref) return;
    const k = n[ref].k, c = corners(n, k, 0); if (Math.max(...c) < 0.3) return;
    const north = ['N', 'NW', 'NE'].some((s) => n[s] && n[s].k === k) && !['W', 'E'].some((s) => n[s] && n[s].k === k);
    if (!cliffLayer(k, sx, y, north ? 'face' : (n.S && n.S.k === k) || (n.SW && n.SW.k === k && n.SE && n.SE.k === k) ? 'top' : 'drop')) return;
    laySmooth(g, c, sx, y);
  }

  // ---------------------------------------------------------------- one ground square
  const cache = new Map();
  const DIRS = { N: [0, -1], S: [0, 1], W: [-1, 0], E: [1, 0], NW: [-1, -1], NE: [1, -1], SW: [-1, 1], SE: [1, 1] };
  // Release 43 (the owner, 27 Nov 2026: the map lagged on phones while walking): what a square needs to find its picture
  // (its look, its neighbours, its key) is worked out once and remembered, not again every frame; water has its own
  // store, big enough for everything on the screen in all four of its frames, so it is never made again while in view.
  const wcache = new Map();
  function squareOf(m, x, y, gcode, groundOf) {
    const i = y * m.w + x;
    if (!m._gk) { m._gk = new Array(m.w * m.h); m._gkT = new Array(m.w * m.h); }
    if (m._gkT[i] === gcode && m._gk[i] !== undefined) return m._gk[i];
    let q = null;
    const d = look(m, gcode);
    if (d && !(m.z && m.z[y] && m.z[y][x] === 'hoshiyuki')) {   // Hoshiyuki Village stays as it is
      const n = {}; let sig = '';
      for (const k in DIRS) {
        const nx = x + DIRS[k][0], ny = y + DIRS[k][1];
        n[k] = nx < 0 || ny < 0 || nx >= m.w || ny >= m.h ? undefined : look(m, groundOf(m, nx, ny));
        sig += famOf(n[k]) + (n[k] && n[k].t && n[k].tint ? n[k].tint : '') + ',';
      }
      const anim = !!(d.w || d.bridge);
      const skyKey = m.celestial ? '|' + Object.values(DIRS).map(([a1, b1]) => { const c = m.t[y + b1] && m.t[y + b1][x + a1]; return c !== undefined && SKYC(c) ? 1 : 0; }).join('') : '';   // (release 40: which sides look into the sky, so an island's edge is never taken from another square's)
      const pre = `${gcode}|${m.id}|${x & 3}|${y & 3}|`, post = `|${sig}` + (d.road ? `|${roadSig(m, x, y, groundOf)}` : '') + (anim ? `|${x},${y}` : '') + skyKey;
      q = { d, n, anim, keys: anim ? [0, 1, 2, 3].map((f) => pre + f + post) : [pre + 0 + post] };
    }
    m._gk[i] = q; m._gkT[i] = gcode;
    return q;
  }
  function squarePic(m, x, y, q, f, groundOf) {
    const key = q.keys[q.anim ? f : 0], store = q.anim ? wcache : cache;
    let cv = store.get(key);
    if (!cv) {
      cv = cnv(); const g = cv.getContext('2d');
      if (!compose(g, m, x, y, q.d, q.n, q.anim ? f : 0, groundOf)) return null;
      store.set(key, cv);
      const cap = q.anim ? 2000 : 1600;
      if (store.size > cap) { for (const k of store.keys()) { store.delete(k); if (store.size <= cap - 300) break; } }
    }
    return cv;
  }
  function ground(bg, m, x, y, c, gcode, dx, dy, now, groundOf) {
    if (!noiseReady()) return false;
    const q = squareOf(m, x, y, gcode, groundOf); if (!q) return false;
    const f = Math.floor(now / 320) % 4;
    let cv = q.anim ? wcache.get(q.keys[f]) : null;
    if (q.anim && !cv) {   // (release 43: water: a frame already made stands in while the next is made in spare time)
      for (let k = 1; k < 4 && !cv; k++) cv = wcache.get(q.keys[(f + k) % 4]);
    }
    if (!cv) cv = squarePic(m, x, y, q, f, groundOf);
    if (!cv) return false;
    const was = bg.imageSmoothingEnabled; bg.imageSmoothingEnabled = true; bg.drawImage(cv, dx, dy, 16, 16); bg.imageSmoothingEnabled = was;
    return true;
  }
  // Release 43: the squares just beyond the screen made ready in the frame's spare time, so walking on never has to stop
  // to make a row of new ones. Returns false once `until` (a performance.now() time) has passed.
  function warm(m, x, y, gcode, groundOf, until) {
    if (!noiseReady() || performance.now() > until) return false;
    const q = squareOf(m, x, y, gcode, groundOf); if (!q) return true;
    for (let f = 0; f < (q.anim ? 4 : 1); f++) {
      if ((q.anim ? wcache : cache).has(q.keys[q.anim ? f : 0])) continue;
      if (performance.now() > until) return false;
      squarePic(m, x, y, q, f, groundOf);
    }
    return true;
  }
  function roadSig(m, x, y, groundOf) {
    const R = (a, b) => { const e = (a < 0 || b < 0 || a >= m.w || b >= m.h) ? null : look(m, groundOf(m, a, b)); return e && e.road ? 1 : 0; };
    return `${R(x - 2, y)}${R(x + 2, y)}${R(x, y - 2)}${R(x, y + 2)}`;
  }
  const over = (e, d, soft) => !!(e && e.t && (e.t !== d.t || e.tint !== d.tint) && (SOFT[e.t] > soft || (SOFT[e.t] === soft && (e.t + (e.tint || '')) > (d.t + (d.tint || '')))));
  function compose(g, m, x, y, d, n, f, groundOf) {
    const sx = (x & 3) * 64, sy = (y & 3) * 64;
    if (d.k) return cliffInto(g, m, d, sx, x, y, n, f);
    const isW = (e) => e && (e.w || e.bridge);
    if (d.bridge && (d.sky || m.city)) {   // (release 40b, the owner: "That bridge is terrible. Region 8 again is the grandest"): a marble bridge (release 45: the city's, pale stone with steel rails)
      const Bq = (e) => e && e.bridge, run = (dx, dy) => { let k = 0; while (k < 30 && m.t[y + dy * (k + 1)] && m.t[y + dy * (k + 1)][x + dx * (k + 1)] === 'Q') k++; return k; };
      const vert = run(0, -1) + run(0, 1) > run(-1, 0) + run(1, 0);   // the way it runs: along its longer side
      const a0 = vert ? (Bq(n.W) ? 0 : 5) : (Bq(n.N) ? 0 : 5), a1 = vert ? (Bq(n.E) ? 64 : 59) : (Bq(n.S) ? 64 : 59);
      const t = img(d.sky ? 'f_marble' : 'f_concrete_pavers'); if (!t) return false;
      g.save();
      if (vert) g.drawImage(t, (x & 3) * 64 + a0, (y & 3) * 64, a1 - a0, 64, a0, 0, a1 - a0, 64); else g.drawImage(t, (x & 3) * 64, (y & 3) * 64 + a0, 64, a1 - a0, 0, a0, 64, a1 - a0);
      g.fillStyle = 'rgba(244,240,230,.35)'; if (vert) g.fillRect(a0, 0, a1 - a0, 64); else g.fillRect(0, a0, 64, a1 - a0);
      const gold = g.createLinearGradient(0, 0, 64, 64); if (d.sky) { gold.addColorStop(0, '#f6dc8a'); gold.addColorStop(0.5, '#d8a840'); gold.addColorStop(1, '#f2cf6a'); } else { gold.addColorStop(0, '#9aa2aa'); gold.addColorStop(0.5, '#d4d9de'); gold.addColorStop(1, '#8a9299'); }
      g.fillStyle = gold; if (vert) { if (!Bq(n.W)) g.fillRect(a0, 0, 2, 64); if (!Bq(n.E)) g.fillRect(a1 - 2, 0, 2, 64); } else { if (!Bq(n.N)) g.fillRect(0, a0, 64, 2); if (!Bq(n.S)) g.fillRect(0, a1 - 2, 64, 2); }
      if (!vert && !Bq(n.S)) {   // its carved face on the open side below: marble, a gold band, a soft shadow under
        const fg = g.createLinearGradient(0, 52, 0, 64); fg.addColorStop(0, '#e8e2d4'); fg.addColorStop(1, '#bdb4a2'); g.fillStyle = fg; g.fillRect(0, 54, 64, 10);
        g.fillStyle = gold; g.fillRect(0, 57, 64, 2);
      }
      g.restore();
      return true;
    }
    if (d.w || d.bridge) {
      const natural = (e) => e && !isW(e) && (e.k ? NATURAL(e.k) : !!(e.t && SOFT[e.t]));
      const sides = ['N', 'S', 'W', 'E'].filter((s) => n[s] && !isW(n[s]) && !natural(n[s]) && !(d.w === 'lava'));
      waterInto(g, m, x, y, d.w || waterType(m), f, sides);
      if (d.w !== 'lava') for (const s of ['NW', 'NE', 'SW', 'SE']) {
        const a = n[s[0]], b = n[s[1]], c = n[s];
        if (natural(a) || natural(b) || natural(c)) continue;
        if (a && b && a.t && b.t && !isW(a) && !isW(b)) overlay(g, a, sx, sy, s, 26);
        else if (c && c.t && !isW(c) && isW(a) && isW(b)) overlay(g, c, sx, sy, s, 11);
      }
      if (d.w && d.w !== 'lava' && !d.bridge) {   // release 38e: natural shores, smooth
        const land = ['N', 'S', 'W', 'E', 'NW', 'NE', 'SW', 'SE'].map((s) => n[s]).find((e) => natural(e) && e.t);
        const c = shares(n, natural, 0);
        if (land && Math.max(...c) >= 0.3) {
          tg.globalCompositeOperation = 'source-over'; tg.clearRect(0, 0, 64, 64);
          if (texInto(tg, land, sx, sy)) {
            tg.globalCompositeOperation = 'destination-in'; tg.drawImage(smoothMask(c, sx, sy), 0, 0); tg.globalCompositeOperation = 'source-over';
            g.save(); g.shadowColor = `rgba(250,252,255,${Math.min(0.9, (FOAM[d.w] || 0.4) + 0.2)})`; g.shadowBlur = 6; g.drawImage(tmp, 0, 0); g.restore();
          }
        }
      }
      if (d.bridge) bridgeInto(g, x, y, n);
      return true;
    }
    if (!texInto(g, d, sx, sy)) return false;
    const soft = SOFT[d.t] || 0, hard = !soft;
    // softer ground running over this square's edges (grass over a path, sand over packed earth...)
    // (release 38e: by the shared corner field, so a patch's outline is smooth on both sides and its corners round off;
    // paving, roads and other built ground keep their straight edges)
    if (!d.road && !d.crisp) {   // (26 Nov 2026: paving too, the owner: no solid squares anywhere; only roads keep straight edges)
      const seen = new Set();
      for (const s of ['N', 'S', 'W', 'E', 'NW', 'NE', 'SW', 'SE']) {
        const e = n[s]; if (!e || !e.t || e.w || e.k || e.bridge || e.road || e.crisp || (e.t === d.t && e.tint === d.tint)) continue;
        // one family (the sands, the grasses) counts as one ground against another family, so three grounds at a
        // corner still meet without a seam
        const fam = (q) => FAM[q.t] || q.t, other = fam(e) !== fam(d);
        const id = other ? 'f|' + fam(e) : e.t + '|' + (e.tint || ''); if (seen.has(id)) continue; seen.add(id);
        const c = shares(n, (q) => q && q.t && !q.road && !q.w && !q.k && (other ? fam(q) === fam(e) : q.t === e.t && q.tint === e.tint), 0);
        if (Math.max(...c) < 0.3) continue;
        tg.globalCompositeOperation = 'source-over'; tg.clearRect(0, 0, 64, 64);
        if (!texInto(tg, e, sx, sy)) continue;
        const se = SOFT[e.t] || 0, lead = other ? (se > soft || (se === soft && fam(e) > fam(d))) : se > soft || (se === soft && (e.t + (e.tint || '')) > (d.t + (d.tint || '')));
        const crisp = !m.indoor && !m.hall && (!SOFT[d.t] !== !SOFT[e.t]);   // (release 48: every region now: paving meets grass, sand or snow on one clean line, rounded only at a corner)   // (release 48: Region 3's walks too: "fix the patchy appearance on the road or walk paths")   // (release 47: Region 8 too: no grass blending into its paving)   // (release 45: lawn against paving in the city: one clean line, a kerb on it)
        tg.globalCompositeOperation = 'destination-in'; tg.drawImage(crisp ? crispMask(c, false) : smoothMask(c, sx, sy, lead ? 1 : -1), 0, 0); tg.globalCompositeOperation = 'source-over';
        g.drawImage(tmp, 0, 0);
        if (crisp) { tg.globalCompositeOperation = 'source-over'; tg.clearRect(0, 0, 64, 64); tg.fillStyle = '#d4cfc6'; tg.fillRect(0, 0, 64, 64); tg.globalCompositeOperation = 'destination-in'; tg.drawImage(crispMask(c, true), 0, 0); tg.globalCompositeOperation = 'source-over'; g.drawImage(tmp, 0, 0); }
      }
    }
    // the shore on the land side: wet sand, an earth bank, a stone edge; heat beside lava
    const wet = (e) => !!(e && ((e.w && e.w !== 'lava') || e.bridge));
    for (const s of ['N', 'S', 'W', 'E']) {
      const e = n[s]; if (!e || !(e.w || e.bridge)) continue;
      if (e.w === 'lava') { band(g, s, 26, '255,110,30', 0.4, 0); continue; }
      if (!hard) continue;   // natural ground: see the smooth shore below
      if (d.t === 'beach_sand' || d.t === 'desert_sand') { const ws = { t: 'wet_sand', tint: d.tint, a: d.a }; overlay(g, ws, sx, sy, s, 20); band(g, s, 6, '255,255,255', 0.35, 0); }
      else if (hard) { band(g, s, 9, '235,232,226', 0.9, 0.9); band(g, s, 3, '90,86,80', 0.8, 0.8); }
      else if (d.t === 'snow' || d.t === 'ice') band(g, s, 8, '255,255,255', 0.6, 0);
      else { overlay(g, { t: 'soil', tint: '#3a2a1a', a: 0.35 }, sx, sy, s, 9); band(g, s, 4, '40,30,20', 0.4, 0); }
    }
    if (!hard) {
      const wn = ['N', 'S', 'W', 'E', 'NW', 'NE', 'SW', 'SE'].map((s) => n[s]).find((e) => e && e.w && e.w !== 'lava');
      const c = shares(n, wet, 0);
      if (wn && Math.max(...c) >= 0.3) {
        const wc = cnv(), wg = wc.getContext('2d'); waterInto(wg, m, x, y, wn.w, 0, []);
        wg.globalCompositeOperation = 'destination-in'; wg.drawImage(smoothMask(c, sx, sy, -1), 0, 0);
        const sandy = d.t === 'beach_sand' || d.t === 'desert_sand';
        g.save(); g.shadowColor = sandy ? 'rgba(120,96,60,.55)' : d.t === 'snow' || d.t === 'ice' ? 'rgba(255,255,255,.7)' : 'rgba(40,30,20,.5)'; g.shadowBlur = sandy ? 10 : 5; g.drawImage(wc, 0, 0); g.restore();
      }
    }
    for (const s of ['NW', 'NE', 'SW', 'SE']) {
      const a = n[s[0]], b = n[s[1]], c = n[s];
      if (!hard || !(a && b && c && a.w && b.w && c.w) || a.w === 'lava') continue;
      const wc = cnv(), wg = wc.getContext('2d'); waterInto(wg, m, x, y, a.w, 0, []);
      wg.globalCompositeOperation = 'destination-in'; wg.drawImage(mask(s, 30, sx, sy), 0, 0); g.drawImage(wc, 0, 0);
    }
    cliffFillets(g, sx, y, n);
    // the ground at a cliff's foot lies in its shadow
    if (n.N && n.N.k && !n.N.top && !NATURAL(n.N.k)) band(g, 'N', 16, '0,0,0', 0.45, 0);
    if (d.road) roadInto(g, m, x, y, d, n, groundOf);
    if (d.reeds) {   // (release 40: the reeds thin out towards ground without reeds, never a square patch of them)
      const c = shares(n, (q) => q && q.reeds, 1);
      if (Math.min(...c) >= 1) reedsInto(g, x, y, d.reeds === 2);
      else { const rc = cnv(), rg = rc.getContext('2d'); reedsInto(rg, x, y, d.reeds === 2); rg.globalCompositeOperation = 'destination-in'; rg.drawImage(smoothMask(c, sx, sy, 1), 0, 0); g.drawImage(rc, 0, 0); }
    }
    if (m.celestial) skyEdge(g, m, x, y, sx, sy, hard);
    return true;
  }
  // Release 40 (the owner, 26 Nov 2026: "Celestial highlands still have so many hard square edges, specially that this
  // place is on a floating island"): where an island meets the open sky its ground ends in a rounded, broken outline
  // (the same shared-corner field as every other edge), never a square; the rock under it hangs from that outline
  // (`islands` below).
  const SKYC = (c) => c === '_' || c === ';';
  // Release 47 (the owner, 27 Nov 2026: "Edges in the entire region 8 appear to have broken tiles. Apply the rule we set in
  // voltaris about solid flooring like brick, tiles, etc - that they shouldnt be unnaturally patchy looking. They can
  // appear straight but round at the very last tiles in the corner"): paving, bridges' ends and any built floor end on one
  // straight line, rounding off only at a corner, with a pale stone coping along it; grass keeps a natural edge, smoother.
  function skyEdge(g, m, x, y, sx, sy, hard) {
    const sk = (a, b) => { const c = m.t[y + b] && m.t[y + b][x + a]; return c === undefined ? false : SKYC(c); };
    if (![[0, -1], [0, 1], [-1, 0], [1, 0], [-1, -1], [1, -1], [-1, 1], [1, 1]].some(([a, b]) => sk(a, b))) return;
    const o = (a, b) => (sk(a, b) ? 0 : 1);
    const c = [(1 + o(0, -1) + o(-1, 0) + o(-1, -1)) / 4, (1 + o(0, -1) + o(1, 0) + o(1, -1)) / 4, (1 + o(0, 1) + o(-1, 0) + o(-1, 1)) / 4, (1 + o(0, 1) + o(1, 0) + o(1, 1)) / 4];
    // a soft light lip just inside the edge (grass catching the sky light), then the cut
    if (hard) {
      g.globalCompositeOperation = 'destination-in'; g.drawImage(crispMask(c, false), 0, 0); g.globalCompositeOperation = 'source-over';
      const cp = cnv(), cg = cp.getContext('2d'); cg.fillStyle = '#ece6d8'; cg.fillRect(0, 0, 64, 64);
      cg.globalCompositeOperation = 'destination-in'; cg.drawImage(crispMask(c, true), 0, 0);
      g.globalCompositeOperation = 'source-atop'; g.drawImage(cp, 0, 0); g.globalCompositeOperation = 'source-over';
      return;
    }
    const lip = cnv(), lg = lip.getContext('2d'); lg.fillStyle = 'rgba(255,255,250,.28)'; lg.fillRect(0, 0, 64, 64);
    lg.globalCompositeOperation = 'destination-out'; lg.drawImage(smoothMask(c.map((v) => Math.min(1, v + 0.16)), sx, sy, 0.7), 0, 0);
    g.drawImage(lip, 0, 0);
    g.globalCompositeOperation = 'destination-in'; g.drawImage(smoothMask(c, sx, sy, 0.7), 0, 0); g.globalCompositeOperation = 'source-over';
  }
  // The rock under the islands: from every edge that looks down into the sky it hangs in a deep, rounded keel, deepest
  // under the middle of the island and tapering to nothing at its ends: a lip of grass and roots, a band of earth, then
  // layered rock, lit from the left and darkening downwards, with hanging roots, vines and the odd glowing crystal.
  // Drawn behind the ground, a chunk of 16 × 16 squares at a time (twice the game's resolution), kept once made.
  const ICH = new Map(); let ICHq = 0;
  const ROCK = [[146, 132, 118], [122, 108, 98], [98, 86, 80], [72, 64, 62]];
  function islandChunk(m, cx, cy) {
    const S = 2, N = 16, P = N * 16 * S, c = cnv(P, P), g = c.getContext('2d'), im = g.createImageData(P, P), D = im.data;
    const isSky = (x, y) => { const r = m.t[y]; return !r || r[x] === undefined || SKYC(r[x]); };
    const land = (x, y) => !isSky(x, y) && m.t[y][x] !== 'Q';   // (no rock under the bridges)
    const X0 = cx * N, Y0 = cy * N;
    // each edge square (land above, sky below): where its run of edge starts and ends (following the outline up or down
    // a square where it steps), and the keel's foot at the square's middle; between square middles the foot is drawn
    // straight, so the keel is one smooth mass with no seams at the squares
    const at = (i, r) => (land(i, r - 1) && isSky(i, r) ? r : land(i, r - 2) && isSky(i, r - 1) ? r - 1 : land(i, r) && isSky(i, r + 1) ? r + 1 : null);
    const memo = new Map();
    function info(tx, ey) {
      const k = tx * 4096 + ey; if (memo.has(k)) return memo.get(k);
      const rows = new Map([[tx, ey]]);
      let L = tx, R = tx, r = ey; while (L > tx - 30) { const q = at(L - 1, r); if (q == null) break; L--; r = q; rows.set(L, q); }
      r = ey; while (R < tx + 30) { const q = at(R + 1, r); if (q == null) break; R++; r = q; rows.set(R, q); }
      let sum = 0, cnt = 0; for (let i = tx - 3; i <= tx + 3; i++) if (rows.has(i)) { sum += rows.get(i); cnt++; }
      let up = 0; while (up < 8 && land(tx, ey - 1 - up)) up++;
      const big = Math.min(1, (R - L + 1) / 10) * Math.min(1, 0.45 + up / 6);
      const o = { L, R, rows, big, mean: sum / cnt };
      memo.set(k, o); return o;
    }
    const foot = (tx, ey, wx) => {                 // the keel's foot (world px at the game's scale) under column wx of square tx
      const o = info(tx, ey), t = Math.min((wx - o.L * 16) / 16, ((o.R + 1) * 16 - wx) / 16);
      const n1 = nzb((wx * S) >> 1, Math.round(o.mean) * 7);
      const spike = Math.pow(Math.max(0, Math.sin(wx * 0.22 + o.mean * 1.7)), 8) * 14 * o.big;
      const d = (Math.min(1, t / 3.2) ** 0.7) * (16 + 70 * o.big) * (0.8 + 0.4 * n1) + spike * Math.min(1, t);
      return { y: o.mean * 16 + d, t, o };
    };
    for (let tx = X0 - 1; tx <= X0 + N; tx++) {
      for (let ey = Y0 - 9; ey <= Y0 + N; ey++) {
        if (!(land(tx, ey - 1) && isSky(tx, ey))) continue;
        const o = info(tx, ey);
        const mid = (i) => { const r = o.rows.get(i); return r == null ? null : foot(i, r, i * 16 + 8).y; };
        const here = mid(tx), lft = mid(tx - 1), rgt = mid(tx + 1);
        for (let px = 0; px < 16 * S; px++) {
          const wx = tx * 16 * S + px, gx = wx - X0 * 16 * S; if (gx < 0 || gx >= P) continue;
          const xg = wx / S, u = (xg - tx * 16) / 16;
          const f0 = foot(tx, ey, xg);
          let fy = f0.y;
          if (u < 0.5 && lft != null) fy = lft + (here - lft) * (u + 0.5); else if (u >= 0.5 && rgt != null) fy = here + (rgt - here) * (u - 0.5);
          if (f0.t < 1.2) fy = Math.min(fy, f0.y);                   // the ends still taper to nothing
          const n2 = nz(wx, 37);
          const bot = (fy + (n2 - 0.5) * 2.5) * S, top = (ey * 16 - 6) * S;
          if (bot <= ey * 16 * S + S) continue;
          const slope = (u < 0.5 ? (lft != null ? here - lft : 0) : (rgt != null ? rgt - here : 0)) / 16;   // > 0: the face turns to the left, to the light
          const depthPx = bot - top;
          for (let wy = top; wy < bot; wy++) {
            const gy = wy - Y0 * 16 * S; if (gy < 0 || gy >= P) continue;
            const k = (gy * P + gx) * 4; if (D[k + 3]) continue;
            const ref = (o.mean * 16 - 6) * S, dy = (wy - top) / S, f = Math.max(0, Math.min(1, (wy - ref) / Math.max(1, bot - ref)));   // (shaded from the run's mean line: no seam where it steps)
            const n1 = nzb(wx >> 2, wy >> 2);
            let col;
            if (dy < 7 + n2 * 2) col = [86 + n2 * 20, 120 + n2 * 22, 64];                  // the grass lip
            else if (dy < 13 + n1 * 3) col = [118 - n2 * 14, 88 - n2 * 10, 62];            // earth
            else { const band = Math.floor((wy / S + n1 * 8) / 7) % 4, r = ROCK[Math.min(3, Math.floor(f * 3.2))]; col = [r[0] - band * 5, r[1] - band * 5, r[2] - band * 3]; }
            const sh = (1 - f * 0.45) * (1 + Math.max(-0.25, Math.min(0.25, slope * 0.35))) * (0.92 + nz(wx * 3, wy) * 0.16) * (bot - wy < 2 * S ? 0.7 : 1);
            D[k] = Math.min(255, col[0] * sh); D[k + 1] = Math.min(255, col[1] * sh); D[k + 2] = Math.min(255, col[2] * sh); D[k + 3] = 255;
          }
          const hr = hsh(wx >> 2, ey) % 97;
          if (hr < 5) { const rl = (6 + hr * 3) * S; for (let wy = ey * 16 * S + 8 * S; wy < Math.min(bot, ey * 16 * S + 8 * S + rl); wy++) { const gy = wy - Y0 * 16 * S + Math.round(Math.sin(wy * 0.15) * S); if (gy >= 0 && gy < P) { const k = (gy * P + gx) * 4; D[k] = 58; D[k + 1] = hr < 2 ? 96 : 44; D[k + 2] = hr < 2 ? 52 : 32; D[k + 3] = 255; } } }
          if (hr === 50 && depthPx > 60 * S) { const cy0 = top + depthPx * 0.55 - Y0 * 16 * S; for (let a = -5 * S; a <= 5 * S; a++) for (let b = -2 * S; b <= 2 * S; b++) { const gy = Math.round(cy0 + a), gx2 = gx + b; if (gy < 0 || gy >= P || gx2 < 0 || gx2 >= P || Math.abs(b) > (5 * S - Math.abs(a)) * 0.45) continue; const k = (gy * P + gx2) * 4; D[k] = 168; D[k + 1] = 220; D[k + 2] = 250; D[k + 3] = 255; } }
        }
      }
    }
    g.putImageData(im, 0, 0);
    return c;
  }
  function islands(bg, m, ox, oy, vw, vh) {
    if (!noiseReady() || !m.celestial) return false;
    const N = 16 * 16, c0 = Math.floor(ox / N), c1 = Math.floor((ox + vw) / N), r0 = Math.floor(oy / N), r1 = Math.floor((oy + vh) / N);
    let made = 0;
    const was = bg.imageSmoothingEnabled; bg.imageSmoothingEnabled = true;
    for (let cy = r0; cy <= r1; cy++) for (let cx = c0; cx <= c1; cx++) {
      const key = `${m.id}|${cx}|${cy}`; let ch = ICH.get(key);
      if (!ch) { if (made++ > 1) continue; ch = islandChunk(m, cx, cy); ICH.set(key, ch); if (ICH.size > 60) ICH.delete(ICH.keys().next().value); }
      bg.drawImage(ch, cx * N - ox, cy * N - oy, N, N);
    }
    bg.imageSmoothingEnabled = was;
    return true;
  }
  function roadInto(g, m, x, y, d, n, groundOf) {
    const R = (e) => e && e.road;
    for (const s of ['N', 'S', 'W', 'E']) {     // kerbs where the road meets anything else
      const e = n[s]; if (!e || R(e) || e.w) continue;
      if (s === 'N') { g.fillStyle = '#d2cdc5'; g.fillRect(0, 0, 64, 7); g.fillStyle = '#8a867f'; g.fillRect(0, 7, 64, 4); g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(0, 11, 64, 4); }
      if (s === 'S') { g.fillStyle = 'rgba(0,0,0,.2)'; g.fillRect(0, 54, 64, 3); g.fillStyle = '#d2cdc5'; g.fillRect(0, 57, 64, 7); g.fillStyle = '#f0ede8'; g.fillRect(0, 57, 64, 1); }
      if (s === 'W') { g.fillStyle = '#d2cdc5'; g.fillRect(0, 0, 7, 64); g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(7, 0, 4, 64); }
      if (s === 'E') { g.fillStyle = 'rgba(0,0,0,.2)'; g.fillRect(54, 0, 3, 64); g.fillStyle = '#c2bdb5'; g.fillRect(57, 0, 7, 64); }
    }
    g.fillStyle = 'rgba(240,239,232,.9)';
    if (d.road === 2) {   // a pedestrian crossing: bars along the traffic, across the road
      const across = (n.W && n.W.road === 2) || (n.E && n.E.road === 2);
      for (let k = 0; k < 64; k++) { const w = across ? (x * 64 + k) % 52 : (y * 64 + k) % 52; if (w < 26) { if (across) g.fillRect(k, 4, 1, 56); else g.fillRect(4, k, 56, 1); } }
      return;
    }
    const vert = R(n.N) || R(n.S), horz = R(n.W) || R(n.E);
    if (vert && !horz) return;
    const [l2, r2, u2, d2] = roadSig(m, x, y, groundOf).split('').map(Number);
    const dash = (k, wy) => (wy + k) % 128 < 76;
    if (vert && !(R(n.W) && R(n.E))) { /* a one-lane-wide piece of a vertical road: unused */ }
    if (R(n.N) || R(n.S)) {
      if (R(n.E) && !R(n.W) && !r2) for (let k = 0; k < 64; k++) if (dash(k, y * 64)) g.fillRect(61, k, 3, 1);
      if (R(n.W) && !R(n.E) && !l2) for (let k = 0; k < 64; k++) if (dash(k, y * 64)) g.fillRect(0, k, 3, 1);
    }
    if (R(n.W) || R(n.E)) {
      if (R(n.S) && !R(n.N) && !d2) for (let k = 0; k < 64; k++) if (dash(k, x * 64)) g.fillRect(k, 61, 1, 3);
      if (R(n.N) && !R(n.S) && !u2) for (let k = 0; k < 64; k++) if (dash(k, x * 64)) g.fillRect(k, 0, 1, 3);
    }
  }
  function reedsInto(g, x, y, frozen) {   // a bed of reeds and cattails, where wild Pokemon hide by the water
    let r = (Math.imul(x, 374761393) + Math.imul(y, 668265263)) >>> 0; const rnd = () => { r ^= r << 13; r >>>= 0; r ^= r >> 17; r ^= r << 5; r >>>= 0; return r / 4294967296; };
    const cols = frozen ? ['#c8d8d8', '#a8bcbc', '#e4eeee'] : ['#4f7a2e', '#5f8a3a', '#6f9a44', '#3f6a26'];
    g.lineCap = 'round';
    for (let k = 0; k < 5; k++) {
      const bx = 6 + rnd() * 52, by = 14 + k * 11 + rnd() * 6;
      g.fillStyle = 'rgba(0,0,0,.18)'; g.beginPath(); g.ellipse(bx, by + 2, 11, 3, 0, 0, 7); g.fill();
      for (let i = 0; i < 9; i++) {
        const x0 = bx + (rnd() - 0.5) * 16, ln = 14 + rnd() * 22, lean = (rnd() - 0.5) * 12;
        g.strokeStyle = cols[(rnd() * cols.length) | 0]; g.lineWidth = 2; g.beginPath(); g.moveTo(x0, by); g.quadraticCurveTo(x0 + lean * 0.3, by - ln * 0.6, x0 + lean, by - ln); g.stroke();
        if (!frozen && i % 4 === 0) { g.fillStyle = '#6a4424'; g.beginPath(); g.ellipse(x0 + lean * 0.95, by - ln * 0.92, 2.3, 4.5, 0, 0, 7); g.fill(); }
      }
    }
  }
  function bridgeInto(g, x, y, n) {
    const Bq = (e) => e && e.bridge, L = (e) => e && !e.w && !e.k && !e.bridge;
    const vert = Bq(n.N) || Bq(n.S) ? true : Bq(n.W) || Bq(n.E) ? false : (L(n.N) || L(n.S));
    const t = img('f_wooden_deck'); if (!t) return;
    g.save();
    const a0 = vert ? (Bq(n.W) ? 0 : 6) : (Bq(n.N) ? 0 : 6), a1 = vert ? (Bq(n.E) ? 64 : 58) : (Bq(n.S) ? 64 : 58);
    if (vert) { g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(a0 + 8, 0, 64 - a0 - 8, 64); g.drawImage(t, (x & 3) * 64 + a0, (y & 3) * 64, a1 - a0, 64, a0, 0, a1 - a0, 64); }
    else { g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(0, a0 + 8, 64, 64 - a0 - 8); g.drawImage(t, (x & 3) * 64, (y & 3) * 64 + a0, 64, a1 - a0, 0, a0, 64, a1 - a0); }
    g.fillStyle = '#6a4a2c';
    const rail = (rx, ry, rw, rh, px, py) => { g.fillStyle = '#6a4a2c'; g.fillRect(rx, ry, rw, rh); g.fillStyle = '#a8805a'; g.fillRect(rx + (rw > rh ? 0 : 2), ry + (rw > rh ? 2 : 0), rw > rh ? rw : 2, rw > rh ? 2 : rh); g.fillStyle = '#4a3420'; g.fillRect(px, py, 12, 12); };
    if (vert) { if (!Bq(n.W)) rail(4, 0, 8, 64, 2, 26); if (!Bq(n.E)) rail(52, 0, 8, 64, 50, 26); }
    else { if (!Bq(n.N)) rail(0, 4, 64, 8, 26, 2); if (!Bq(n.S)) rail(0, 52, 64, 8, 26, 50); }
    g.restore();
  }

  // ---------------------------------------------------------------- trees and props
  const hsh = (x, y) => ((x * 73856093) ^ (y * 19349663)) >>> 0;
  function sprite(key, bg, fx, fy, scale = 1, fit = 0) {
    if (!INDEX || !INDEX[key]) return false;
    const im = img('s_' + key); if (!im) return false;
    const [w, h, ax, ay] = INDEX[key];
    let k = scale / 4; if (fit && w * k > fit * 16) k = (fit * 16) / w;
    const was = bg.imageSmoothingEnabled; bg.imageSmoothingEnabled = true;
    bg.drawImage(im, fx - ax * k, fy - ay * k, w * k, h * k); bg.imageSmoothingEnabled = was;
    return true;
  }
  // A tree of a kind: one of its four looks by place, nudged a little so a wood never looks planted in rows.
  function tree(bg, kind, x, y, dx, dy, opts = {}) {
    const h = hsh(x, y), v = opts.v != null ? opts.v : h % 4, jx = ((h >> 4) % 7) - 3, jy = ((h >> 8) % 3) - 1;
    return sprite(`t_${kind}_${v}`, bg, (opts.fx != null ? opts.fx : dx + 8 + jx), (opts.fy != null ? opts.fy : dy + 15 + jy), opts.scale || 1);
  }

  // ---------------------------------------------------------------- buildings (release 38b)
  // The approved buildings, one picture each, its foot at the front-left corner of the footprint, scaled to the
  // footprint's width. They stand still (the old turning with the camera is gone) and are drawn in the map's depth order:
  // the footprint blocks, everything rising above it can be walked behind (the owner's rule). Smoke and steam move.
  let BINDEX = null;
  // Release 40: the rock masses drawn as real mountains (tools/map_art/mountain.py): one picture per mass, over its
  // squares and the ground round its foot, the peaks rising over the squares behind it.
  let MTN = null;
  fetch(`${BASE}mt_index.json?v=${V}`, { credentials: 'same-origin' }).then((r) => (r.ok ? r.json() : null)).then((j) => { MTN = j; for (const mm of Object.values(root.WAMaps || {})) if (j && j[mm.id]) mm._gc = null; }).catch(() => {});   // (the ground under them looked up again)
  function mountains(bg, m, ox, oy, vw, vh) {
    const list = MTN && MTN[m.id]; if (!list) return;
    const was = bg.imageSmoothingEnabled; bg.imageSmoothingEnabled = true;
    for (const [name, tx, ty, tw, th] of list) {
      const x = tx * 16 - ox, y = ty * 16 - oy;
      if (x > vw || y > vh || x + tw * 16 < 0 || y + th * 16 < 0) continue;
      const im = img(name); if (im) bg.drawImage(im, x, y, tw * 16, th * 16);
    }
    bg.imageSmoothingEnabled = was;
  }
  const hasMountains = (m) => !!(MTN && MTN[m.id]);
  fetch(`${BASE}bindex.json?v=${V}`, { credentials: 'same-origin' }).then((r) => (r.ok ? r.json() : null)).then((j) => { BINDEX = j; }).catch(() => {});
  const CONDO = { CAFE: 'condo_cafe', BAKERY: 'condo_bakery', FLOWERS: 'condo_flowers' };
  function bdesign(m, b) {
    if (b.design) return b.design;   // (release 45: a dense city block's building, its design and colours chosen)
    const k = b.kind, n = b.name || '', h = hsh(b.x, b.y);
    if (m.snowy && /^house[234]?$/.test(k)) return { house: 'chalet1', house2: 'chalet2', house3: 'chalet3', house4: 'chalet4' }[k];
    if (k === 'store_cafe') return m.snowy ? 'store_cafe_snow' : 'cafe2';
    if (k === 'tower') return /hotel/i.test(n) ? 'hotel' : b.w >= 12 ? 'voltaris_tower' : 'office_tower';
    if (k === 'tower2') return 'office_green';
    if (k === 'turbine') return b.w >= 14 ? 'generator' : 'turbine';
    if (k === 'adobe') return b.w >= 8 ? 'oasis_inn' : b.w >= 6 ? 'adobe_long' : 'adobe';
    if (k === 'pyramid') return b.w >= 18 ? 'great_pyramid' : 'pyramid';
    if (k === 'ruin') return m.desert ? 'desert_ruin' : 'ruin';
    if (k === 'condo') return CONDO[b.shop] || ['condo_cafe', 'condo_bakery', 'condo_flowers'][h % 3];
    if (k === 'office') return 'office_glass';
    if (m.desert && /^(minerals|ores|fossils|charms|general)$/.test(k)) return `${k}_desert`;
    if (k === 'store_tea' && m.marsh) return 'store_tea_marsh';
    if (k === 'mallx') return 'mall';
    // release 39: each region's own Training Center and, in the desert and the sky, their own Tool Shops
    if (k === 'training') return { emberfall: 'training_ember', azure: 'training_coast', frostveil: 'training_snow', duskmire: 'training_marsh', solstice: 'training_dune', celestial: 'training_halo' }[m.id] || 'training';
    if (k === 'toolshop' && (m.id === 'solstice' || m.id === 'celestial')) return m.id === 'solstice' ? 'toolshop_dune' : 'toolshop_halo';
    return BINDEX && BINDEX[k] ? k : null;
  }
  function smoke(g, x, y, size, dark, drift, k, now) {   // puffs rising, spreading, thinning and leaning with the wind
    const N = 14, c = dark ? '150,152,158' : '246,248,250';
    for (let i = 0; i < N; i++) {
      const t = ((now / 5600) + i / N) % 1, sway = Math.sin(now / 1700 + i * 1.3) * 12 * t;
      const px = x + (drift * Math.pow(t, 1.6) * 260 * size + sway) * k, py = y - t * 330 * size * k, r = (16 + t * 70) * size * k;
      const a = (0.7 - t * 0.66) * Math.min(1, t / 0.08);
      const gr = g.createRadialGradient(px, py, 0, px, py, r); gr.addColorStop(0, `rgba(${c},${a.toFixed(3)})`); gr.addColorStop(1, `rgba(${c},0)`);
      g.fillStyle = gr; g.beginPath(); g.arc(px, py, r, 0, 7); g.fill();
    }
  }
  const BIG = /^(pyramid|great_pyramid|dtemple|cooling)/;                       // no door to measure against: the old scale
  const capOf = (key, big) => (big || BIG.test(key) ? 0.25 : 0.22);
  // Release 38d: a building drawn lower than its footprint is deep leaves bare rows at the back of it; those become the
  // ground beside them, open to walk on (the owner's rule: a building blocks only what it stands on).
  const WALKG = new Set(['G', 'L', 'P', 'S', 'F', '1', '6', 'd', '9', '{', '}']);
  function trim(m) {
    if (m._trim || !BINDEX || !m.buildings) return; m._trim = 1;
    for (const b of m.buildings) {
      if (m.z && m.z[b.y] && m.z[b.y][b.x] === 'hoshiyuki') continue;
      let key = bdesign(m, b); if (!key) continue;
      if (BINDEX[`${key}_${b.w}`]) key = `${key}_${b.w}`;
      const e = BINDEX[key]; if (!e) continue;
      const k = Math.min(b.w * 16 / ((e[7] || e[0]) - (e[6] || 0)), capOf(key)), bare = Math.floor(b.h - (e[3] * k) / 16 - 0.15);
      if (bare < 1 || bare >= b.h) continue;
      // (release 40, the owner: "the back of the shops in region 1 is uneven ... the back of some shops turn into square
      // grass like in region 8"): the whole strip takes the one ground most common round the building, so it is even
      const tally = {}, see = (c, w) => { if (c && WALKG.has(c)) tally[c] = (tally[c] || 0) + w; };
      for (let x = b.x - 1; x <= b.x + b.w; x++) { see(m.t[b.y - 1] && m.t[b.y - 1][x], 2); see(m.t[b.y + b.h] && m.t[b.y + b.h][x], 1); }
      for (let y = b.y; y < b.y + b.h; y++) { see(m.t[y][b.x - 1], 2); see(m.t[y][b.x + b.w], 2); }
      let fill = null; for (const [c, n] of Object.entries(tally)) if (!fill || n > tally[fill]) fill = c;
      fill = fill || (m.city ? 'L' : 'G');
      for (let y = b.y; y < b.y + bare; y++) for (let x = b.x; x < b.x + b.w; x++) if (m.t[y][x] === 'H') m.t[y][x] = fill;
    }
  }
  function placed(things, key, fx0, fy0, wTiles, ybase, vw, vh, now, g, big) {
    if (!BINDEX || !BINDEX[key]) return false;
    const im = img('b_' + key); if (!im) return false;
    // Release 38d (the owner, 26 Nov 2026: nothing may stand over the roads and walks): the whole picture, side and eaves
    // included, fits inside the footprint, never larger than 0.22 (a door about 1.2 times a person).
    const [w, h, ax, ay, wt, em, bl = 0, br = w, lights] = BINDEX[key], fw = wTiles * 16, k = Math.min(fw / (br - bl), capOf(key, big));   // the solid building fits; its soft shadow may fall outside
    const W = w * k, H = h * k, L = fx0 + (fw - (br - bl) * k) / 2 - bl * k, Tp = fy0 - ay * k, fx = L + ax * k;
    if (L > vw + 40 || L + W < -40 || Tp > vh + 40 || Tp + H < -40) return true;
    things.push({ y: ybase, draw: () => { const was = g.imageSmoothingEnabled; g.imageSmoothingEnabled = true; g.drawImage(im, L, Tp, W, H); g.imageSmoothingEnabled = was; } });
    if (NIGHT && lights && lights.length) things.push({ y: ybase + 0.45, draw: () => {   // its lights, shining at night (release 38i)
      g.save(); g.globalCompositeOperation = 'lighter';
      for (const [lx, ly, r] of lights) { const x = fx + lx * k, y = fy0 + ly * k, R = 7 * r * k * 4; const gr = g.createRadialGradient(x, y, 0, x, y, R); gr.addColorStop(0, 'rgba(255,248,210,.9)'); gr.addColorStop(0.3, 'rgba(255,232,170,.4)'); gr.addColorStop(1, 'rgba(255,220,140,0)'); g.fillStyle = gr; g.beginPath(); g.arc(x, y, R, 0, 7); g.fill(); }
      g.restore();
    } });
    if (em && em.length) things.push({ y: ybase + 0.4, draw: () => { for (const [ex, ey, sz, dk, dr] of em) smoke(g, fx + ex * k, fy0 + ey * k, sz, dk, dr, k, now); } });
    return true;
  }
  let NIGHT = false;
  function building(things, m, b, ox, oy, vw, vh, now, g, night) {
    if (!BINDEX) return false;
    NIGHT = !!night;
    if (!m._trim) trim(m);
    if (m.z && m.z[b.y] && (m.z[b.y][b.x] === 'hoshiyuki' || (m.z[b.y + b.h - 1] && m.z[b.y + b.h - 1][b.x] === 'hoshiyuki')) && !/^store_(ramen|dango)$/.test(b.kind)) return false;   // (the owner, 26 Nov 2026: only its ramen and dango shops are new)
    let key = bdesign(m, b); if (!key) return false;
    if (BINDEX[`${key}_${b.w}`]) key = `${key}_${b.w}`;                         // drawn for this footprint's own width (release 38d)
    return placed(things, key, b.x * 16 - ox, (b.y + b.h) * 16 - oy, b.w, (b.y + b.h) * 16 - 1, vw, vh, now, g);
  }
  const MONU = { cavemouth: 'stair_ruin', sinkhole: 'stair_ruin', palace: 'palace', parthenon: 'parthenon', steppyramid: 'steppyramid', ziggurat: 'ziggurat', pavilion: 'pavilion', arch: 'arch', obelisk: 'obelisk', rockarch: 'rockarch', spire: 'sunspire' };
  // Release 38f: the garden plots (Sunspire City, Skyreach), a raised bed the width of the plot with the largest of the
  // three approved trees that the open ground behind it has room for (the owner: "use the garden plot size that
  // matches their location").
  const OPEN = new Set(['G', 'L', 'P', 'S', 'F', 'T', 'g', 'd', '1', '6', 'W', 'R', 'A', 'J']);
  function gardenArt(things, m, o, ox, oy, vw, vh, g) {
    if (!INDEX) return false;
    const st = m.desert ? 'desert' : 'sky', w = o.w >= 4 ? 4 : 3;
    if (!o._gs) {
      let room = 0;
      for (let y = o.y - 1; y >= Math.max(0, o.y - 8); y--, room++) { let open = true; for (let x = o.x; x < o.x + o.w; x++) if (!OPEN.has(m.t[y] && m.t[y][x])) open = false; if (!open) break; }
      o._gs = ['l', 'm', 's'].find((sz) => { const e = INDEX[`g_${st}_${sz}_${w}`]; return e && Math.ceil(e[3] / 64 - o.h - 0.25) <= room; }) || 's';
    }
    const key = `g_${st}_${o._gs}_${w}`; if (!INDEX[key]) return false;
    const fx = o.x * 16 + o.w * 8 - ox, fy = (o.y + o.h) * 16 - oy;
    if (fx < -120 || fx > vw + 120 || fy < -20 || fy - 140 > vh) return true;
    things.push({ y: (o.y + o.h) * 16 - 0.5, draw: () => sprite(key, g, fx, fy, 1) });
    return true;
  }
  const greyBeds = new Map();
  function monument(things, m, o, ox, oy, vw, vh, now, g) {
    if (o.k === 'garden') return gardenArt(things, m, o, ox, oy, vw, vh, g);
    if (o.k === 'citybed') {   // release 40: a slim flower bed on the city's pavement, now and then with a small tree
      const k2 = `g_city_${o.tree ? 'tree' : 'bed'}_${o.w}`; if (!INDEX || !INDEX[k2]) return false;
      const fx = o.x * 16 + o.w * 8 - ox, fy = (o.y + o.h) * 16 - oy;
      if (fx < -80 || fx > vw + 80 || fy < -10 || fy - 60 > vh) return true;
      if (o.grey || m.city) {   // release 46: the park's beds on a grey concrete base (the picture's warm stone base turned grey); release 48 (the owner: "Change all city flower beds and plant beds from pure white to a more subtle grayish tone"): every bed in the city
        const key = k2 + '_grey2';
        if (!greyBeds.has(key)) { const im0 = img('s_' + k2); if (im0 && im0.width) { const c = document.createElement('canvas'); c.width = im0.width; c.height = im0.height; const cg = c.getContext('2d'); cg.drawImage(im0, 0, 0); const id = cg.getImageData(0, 0, c.width, c.height), d = id.data; for (let i = 0; i < d.length; i += 4) { const r = d[i], gg = d[i + 1], b = d[i + 2], mx = Math.max(r, gg, b), mn = Math.min(r, gg, b); if (d[i + 3] && mx - mn < 60 && mx > 90) { const l0 = r * 0.3 + gg * 0.59 + b * 0.11, l = l0 * (l0 > 190 ? 0.7 : 0.86); d[i] = l; d[i + 1] = l + 1; d[i + 2] = l + 4; } } cg.putImageData(id, 0, 0); greyBeds.set(key, c); } }
        const gc = greyBeds.get(key);
        if (gc) { const [w, h, ax, ay] = INDEX[k2]; things.push({ y: (o.y + o.h) * 16 - 0.5, draw: () => { const was = g.imageSmoothingEnabled; g.imageSmoothingEnabled = true; g.drawImage(gc, fx - ax / 4, fy - ay / 4, w / 4, h / 4); g.imageSmoothingEnabled = was; } }); return true; }
      }
      things.push({ y: (o.y + o.h) * 16 - 0.5, draw: () => sprite(k2, g, fx, fy, 1) });
      return true;
    }
    if (!BINDEX) return false;
    const key = o.k === 'rotunda' ? (o.w >= 12 ? 'rotunda' : 'rotunda_small') : MONU[o.k]; if (!key) return false;
    return placed(things, key, o.x * 16 - ox, (o.y + o.h) * 16 - oy, o.w, (o.y + o.h) * 16 - 0.5 - (o.front || 0), vw, vh, now, g, true);
  }

  // ---------------------------------------------------------------- release 38c: decorations, fences, boats, corals,
  // gates, the city's vehicles and street furniture, all from the approved designs
  const CAPTS = ['p_saguaro_cactus', 'p_young_saguaro', 'p_saguaro_one_arm', 'p_crooked_saguaro', 'p_giant_saguaro_in_bloom', 'p_barrel_cactus', 'p_prickly_pear', 'p_cactus_cluster', 'p_cholla'];
  const DEADS = ['p_dead_tree', 'p_dead_sapling', 'p_dead_snag', 'p_leaning_dead_tree', 'p_wide_dead_tree', 'p_twisted_dead_tree', 'p_dead_stump'];
  const CORALS = ['c_brain', 'c_staghorn', 'c_tubes', 'c_anemone', 'c_clam', 'c_urchins', 'c_seagrass', 'c_pinkstag', 'c_brain2'];
  const fstyle = (m) => m.snowy ? 'snowwood' : m.marsh ? 'marsh' : m.id === 'emberfall' ? 'iron' : m.id === 'azure' ? 'picket' : m.city ? 'city' : m.desert ? 'sandstone' : m.celestial ? 'marble' : 'wood';
  function put(things, ybase, key, bg, fx, fy, scale, fit) { things.push({ y: ybase, draw: () => sprite(key, bg, fx, fy, scale || 1, fit || 0) }); }
  // Returns true when it has drawn the square's decoration (the map then skips its old drawing).
  function deco(things, m, c, x, y, dx, dy, v, now, bg) {
    if (!INDEX) return false;
    const z = m.z && m.z[y] && m.z[y][x], yb = y * 16 + 14, h = hsh(x, y), T = (q) => m.t[y + q[1]] && m.t[y + q[1]][x + q[0]];
    if (z === 'hoshiyuki') return false;
    switch (c) {
      case '%': if (m.id !== 'emberfall') return false; things.push({ y: yb, draw: () => { sprite('p_r2_steam_vent', bg, dx + 8, dy + 15, 1, 1.4); smoke(bg, dx + 8, dy + 4, 0.35, 0, 0.5, 0.25, now + x * 700); } }); return true;
      case '&': if (!m.snowy) return false; put(things, yb, 'p_igloo', bg, dx + 8, dy + 15, 1, 2.6); return true;
      case '*': if (!m.snowy) return false; put(things, yb, 'p_r4_snowman', bg, dx + 8, dy + 15, 1, 1.4); return true;
      case ',': if (m.marsh) { put(things, yb, 'p_r5_marsh_lantern', bg, dx + 8, dy + 15, 1, 1.2); return true; } if (m.snowy) { put(things, yb, 'p_r4_frost_lantern', bg, dx + 8, dy + 15, 1, 1.2); return true; } return false;
      case '<': put(things, yb + 1, 'p_festive_fir', bg, dx + 8, dy + 15, 1, 3); return true;
      case '~': {
        if (m.dark && m.id === 'rimefang') { put(things, yb, h % 2 ? 'cd_crystal_blue' : 'cd_icecolumn', bg, dx + 8, dy + 15, 1, 1.5); return true; }
        const key = m.city ? 'p_fountain' : m.marsh ? 'p_stone_well' : m.id === 'emberfall' ? 'p_r2_ember_crystals' : m.celestial ? 'p_r8_floating_crystal' : 'p_sky_crystal';
        put(things, yb, key, bg, dx + 8, dy + 15, 1, m.city ? 2.4 : 1.4); return true;
      }
      case 'K':
        if (m.dark) {   // release 38g: the things in the caves (approved 26 Nov 2026), each cave its own
          const pick = { cave: ['cd_boulder', 'cd_stalagmites', 'cd_rubble', 'cd_ore', 'cd_boulder2', 'cd_minecart', 'cd_lantern', 'cd_mushrooms'], rimefang: ['cd_icecolumn', 'cd_crystal_blue', 'cd_boulder2'],
            mirebarrow: ['cd_roots', 'cd_mushrooms_teal', 'cd_boulder', 'cd_mushrooms', 'cd_rubble2'], underline: ['cd_rubble', 'cd_rubble2', 'cd_lantern'], solstice_ruins: ['cd_pillar', 'cd_rubble2', 'cd_crystal_amber', 'cd_rubble'] }[m.id] || ['cd_boulder', 'cd_rubble'];
          const key = pick[h % pick.length];
          put(things, yb, key, bg, dx + 8, dy + 15, 1, key === 'cd_minecart' || key === 'cd_pool' ? 2.2 : 1.5); return true;
        }
        if (m.city && z === 'circuit_park') {   // release 45 (the owner: "Use our approved designs of rock with different sizes"): the approved boulders and rocks, each its own size, set a little off the grid
          const kinds = ['p_granite_boulder', 'p_mossy_boulder', 'p_rocks', 'cd_boulder', 'p_mossy_boulder', 'cd_boulder2', 'p_granite_boulder', 'p_rocks'], key = kinds[h % kinds.length];
          const sc = [0.62, 0.8, 1.0, 1.18, 0.7, 0.9, 1.35, 0.85][(h >> 3) % 8] * (key === 'p_rocks' ? 0.9 : 1), jx = ((h >> 6) % 9) - 4, jy = ((h >> 10) % 5) - 2;
          put(things, yb + jy * 0.05, key, bg, dx + 8 + jx, dy + 15 + jy, sc * 0.52); return true;
        }
        if (m.city) { put(things, yb, z === 'rustbelt' ? 'p_scrap_heap' : 'p_shipping_container', bg, dx + 8, dy + 15, 1, 1.6); return true; }
        if (m.id === 'emberfall') { put(things, yb, 'p_magma_rock', bg, dx + 8, dy + 15, 1, 1.3); return true; }
        return false;
      case '^': put(things, yb + 1, 'p_rock_spire', bg, dx + 8, dy + 15, 1, 1.8); return true;
      case 'N': {   // release 38g: the cave's own mouth carved into the cliff (approved 26 Nov 2026)
        if (x > 0 && m.t[y][x - 1] === 'N') return true;
        const two = x + 1 < m.w && m.t[y][x + 1] === 'N', w = (m.warps || []).find((q) => (q.x === x || q.x === x + 1) && q.y === y);
        const key = { cave: 'cf_emberstone', obsidian: 'cf_obsidian', rimefang: 'cf_rimefang', mirebarrow: 'cf_mirebarrow' }[w && w.to] || (m.snowy ? 'cf_rimefang' : m.marsh ? 'cf_mirebarrow' : m.id === 'emberfall' ? 'cf_obsidian' : 'cf_emberstone');
        if (!INDEX[key]) { put(things, yb + 1, 'p_cave_mouth', bg, dx + (two ? 16 : 8), dy + 15, 1, two ? 2.6 : 1.6); return true; }
        put(things, yb + 1, key, bg, dx + (two ? 16 : 8), dy + 16, 0.92); return true;
      }
      case '8': {   // the Obsidian Cavern's crystals
        if (m.id !== 'obsidian') return false;
        put(things, yb, h % 4 ? 'cd_crystal_purple' : 'cd_crystal_amber', bg, dx + 8, dy + 15, 1, 1.5); return true;
      }
      case 'Q': {   // release 40b: the sky bridges' balustrades, the approved marble-and-gold railing on each open side
        if (!m.celestial || m.indoor) return false;
        const Bq = (q) => T(q) === 'Q', run = (ddx, ddy) => { let k = 0; while (k < 30 && T([ddx * (k + 1), ddy * (k + 1)]) === 'Q') k++; return k; };
        const vert = run(0, -1) + run(0, 1) > run(-1, 0) + run(1, 0);
        if (vert) {
          if (!Bq([-1, 0])) things.push({ y: yb, draw: () => { sprite('fence_marble_v', bg, dx + 2, dy + 15, 0.8); if (y % 2 === 0) sprite('fence_marble_post', bg, dx + 2, dy + 15, 0.8); } });
          if (!Bq([1, 0])) things.push({ y: yb, draw: () => { sprite('fence_marble_v', bg, dx + 14, dy + 15, 0.8); if (y % 2 === 0) sprite('fence_marble_post', bg, dx + 14, dy + 15, 0.8); } });
        } else {
          if (!Bq([0, -1])) things.push({ y: yb - 13, draw: () => { sprite('fence_marble_h', bg, dx, dy + 3, 0.8); if (x % 2 === 0) sprite('fence_marble_post', bg, dx, dy + 3, 0.8); } });
          if (!Bq([0, 1])) things.push({ y: yb, draw: () => { sprite('fence_marble_h', bg, dx, dy + 14, 0.8); if (x % 2 === 0) sprite('fence_marble_post', bg, dx, dy + 14, 0.8); } });
        }
        return true;
      }
      case '|': put(things, yb, 'x_pylon', bg, dx + 8, dy + 15, 1, 2.2); return true;
      case 'z': put(things, yb, h % 3 ? 'x_rowboat' : 'x_sailboat', bg, dx + 8, dy + 13, 1, 2.6); return true;
      case 'I': put(things, yb - 4, CORALS[h % CORALS.length], bg, dx + 6, dy + 13, 1, 1.2); if (h % 2) put(things, yb - 3, CORALS[(h >> 3) % CORALS.length], bg, dx + 12, dy + 9, 0.7, 0.8); return true;
      case 'j': if (!m.indoor) return false; put(things, yb, 'p_table_and_chairs', bg, dx + 8, dy + 15, 1, 1.6); return true;
      case 'q': if (!m.indoor || ![[1, 0], [-1, 0], [0, 1], [0, -1]].some((q) => T(q) === 'j')) return false; return true;   // chairs come with their table
      case 'x': case 'X': {   // fences: a post on every square, a rail to the next one; running up the screen they stand upright
        const st = c === 'x' ? 'bamboo' : (m.fenceStyle && m.fenceStyle(x, y)) || fstyle(m), F = (q) => T(q) === c;
        things.push({ y: yb, draw: () => {
          if (F([0, -1])) sprite(`fence_${st}_v`, bg, dx + 8, dy + 15);
          if (F([1, 0])) sprite(`fence_${st}_h`, bg, dx + 8, dy + 15);
          sprite(`fence_${st}_post`, bg, dx + 8, dy + 15);
        } });
        return true;
      }
    }
    return false;
  }
  // The city's vehicles: the same cars on the same lanes with the same size on the map, drawn from the approved designs.
  const VK = { hatch: 'hatchback', truck: 'boxtruck' };
  const VLEN = { jeepney: 330, sedan: 240, hatchback: 205, suv: 250, sports: 240, taxi: 240, police: 240, van: 270, pickup: 280, boxtruck: 380, flatbed: 400, bus: 620, garbage: 420 };
  function vehicle(g, c, x, y) {
    if (!INDEX) return false;
    // (release 48: in a turn, the picture it shows and its lean follow the curve: the old heading turning half way, then the new)
    let dir = c.dir, rot = 0; const ar = c.arc, u = c.arcU;
    if (ar && u != null && u < 1) {
      if (ar.mid) { dir = u < 0.33 ? ar.from : u < 0.67 ? ar.mid : ar.to; rot = ar.sgn * (u < 0.33 ? u : u < 0.67 ? u - 0.5 : u - 1) * Math.PI * 0.85; }
      else { dir = u < 0.5 ? ar.from : ar.to; rot = ar.sgn * (u < 0.5 ? u : u - 1) * Math.PI * 0.42; }
    }
    const kind = VK[c.kind] || c.kind, sideV = dir === 'left' || dir === 'right';
    const L = dir === 'left' && INDEX[`v_${kind}_sideL`];                       // its own left-facing picture, the writing reading right (release 38g)
    const key = `v_${kind}_${sideV ? (L ? 'sideL' : 'side') : dir === 'down' ? 'front' : 'back'}`;
    if (!INDEX[key] || !VLEN[kind]) return false;
    const im = img('s_' + key); if (!im) return false;
    const [w, h, ax, ay] = INDEX[key], k = ((c.len || 1) * 16 + 8) / VLEN[kind];
    g.save(); g.translate(Math.round(x + 8), Math.round(y + 12)); if (rot) g.rotate(rot); if (dir === 'left' && !L) g.scale(-1, 1);
    const was = g.imageSmoothingEnabled; g.imageSmoothingEnabled = true; g.drawImage(im, -ax * k, -ay * k, w * k, h * k); g.imageSmoothingEnabled = was;
    g.restore(); return true;
  }
  const CP = { lrtpier: ['x_lrt_pier', 0], lamp: ['p_street_lamp', 1.4], bench: ['p_park_bench', 2], busstop: ['p_bus_stop', 2.4], planter: ['p_flower_planter', 1.6], parasol: ['p_parasol_table', 2], umbrella: ['p_beach_umbrella_and_towel', 2.2],
    surfboard: ['p_surfboard', 1], container: ['p_shipping_container', 2], agave: ['p_agave', 1.5], bones: ['p_bones', 1.5], rocks: ['p_rocks', 1.6], shrub: ['p_shrub', 1.4], obelisk: ['p_obelisk', 1.2], pillar: ['p_marble_column', 1.2], statue: ['p_statue', 1.6] };
  function cityProp(g, p, x, y) {
    if (!INDEX) return false;
    const h = hsh(p.x | 0, p.y | 0);
    if (p.k === 'towel') return true;                                   // the towel comes with its umbrella now
    if (p.k === 'cactus') return sprite(CAPTS[h % CAPTS.length], g, x + 8, y + 15, 1, 1.6);
    if (p.k === 'deadtree') return sprite(DEADS[h % DEADS.length], g, x + 8, y + 15, 1, 2.4);
    if (p.k === 'tree') return sprite(`t_street_tree_${h % 4}`, g, x + 8, y + 15, 1);
    if (p.k === 'lrtpier') {   // (release 40b: one strong column from its bed right up under the deck, never apart from it)
      const top = y + (root.WA_LRT_UNDER || 1158) - p.y * 16, base = y + 14, cx = x + 8;
      if (base - top > 2) {
        g.save();
        // (release 46, the owner: "The pillars ... are too bright white and unrealistic. Maybe add shades at the top and on the
        // side for 3D effect. And details and change color to light grayish"): weathered light-grey concrete, lit on the
        // left, its right side in shade, darker under the deck, form joints and a few stains down it
        const cg = g.createLinearGradient(cx - 5, 0, cx + 5, 0); cg.addColorStop(0, '#b9bbbc'); cg.addColorStop(0.35, '#a8aaab'); cg.addColorStop(0.7, '#8e9091'); cg.addColorStop(1, '#6f7172');
        g.fillStyle = cg; g.fillRect(cx - 5, top + 4, 10, base - top - 4);
        g.fillStyle = 'rgba(255,255,255,.22)'; g.fillRect(cx - 5, top + 4, 1.2, base - top - 4);              // its lit edge
        g.fillStyle = 'rgba(0,0,0,.16)'; g.fillRect(cx + 2.5, top + 4, 2.5, base - top - 4);                  // its shaded side
        const ug = g.createLinearGradient(0, top + 4, 0, top + 22); ug.addColorStop(0, 'rgba(0,0,0,.38)'); ug.addColorStop(1, 'rgba(0,0,0,0)');
        g.fillStyle = ug; g.fillRect(cx - 5, top + 4, 10, 18);                                                   // the deck's shadow on its top
        g.fillStyle = 'rgba(0,0,0,.18)'; for (let yy = top + 30; yy < base - 6; yy += 26) g.fillRect(cx - 5, yy, 10, 0.7);   // form joints
        g.fillStyle = 'rgba(60,55,45,.10)'; g.fillRect(cx - 2, top + 8, 1.4, Math.min(40, base - top - 12)); g.fillRect(cx + 1, top + 14, 1, Math.min(24, base - top - 18));   // weather streaks
        const hg = g.createLinearGradient(0, top - 1, 0, top + 5); hg.addColorStop(0, '#a9abac'); hg.addColorStop(1, '#727475');
        g.fillStyle = hg; g.beginPath(); g.moveTo(cx - 11, top - 1); g.lineTo(cx + 11, top - 1); g.lineTo(cx + 7, top + 5); g.lineTo(cx - 7, top + 5); g.closePath(); g.fill();   // the hammerhead cap under the deck
        g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(cx - 7, top + 5, 14, 1.2);   // the cap's shadow
        g.fillStyle = '#9c9e9f'; g.fillRect(cx - 7, base - 2, 14, 3); g.fillStyle = 'rgba(0,0,0,.2)'; g.fillRect(cx - 7, base, 14, 1);   // the footing
        g.restore();
      }
      return sprite('g_city_bed_2', g, cx, y + 15.5, 0.9);                                                   // its slim bed of flowers
    }
    const d = CP[p.k]; if (!d) return false;
    return sprite(d[0], g, x + 8, y + 15, 1, d[1]);
  }
  // The gateways between regions: a stone arch with its keystone and lanterns, its region's name on a plaque.
  function gate(things, over, g, lx, rx, py, bg) {
    if (!INDEX || g.theme === 'torii') return false;
    // Release 46 (the owner: "All region arches are currently oversized ... redesign them ... The region name must use a
    // beautiful font ... An arch must display the name of the destination region"): each gate its own drawn arch, in its
    // region's style, its destination's name carved or lit on it (tools/map_art/arches.py)
    const own = g.map && `x_arch_${g.map}_${g.x0}`;
    if (own && INDEX[own]) { const sc = ((rx - lx) * 4) / INDEX[own][0], cx2 = (lx + rx) / 2; things.push({ y: g.y * 16 + 15, draw: () => sprite(own, bg, cx2, py + 15, sc) }); return true; }
    const key = g.theme === 'desert' ? 'x_gate_desert' : (g.theme === 'sky' || g.theme === 'celestial') ? 'x_gate_sky' : g.theme === 'frost' ? 'x_gate_snow' : 'x_gate_stone';
    if (!INDEX[key]) return false;
    const k = ((rx - lx) * 4) / 300, cx = (lx + rx) / 2;
    things.push({ y: g.y * 16 + 15, draw: () => sprite(key, bg, cx, py + 15, k) });
    over.push(() => { const ty = py + 15 - 300 * k / 4; bg.fillStyle = 'rgba(30,26,22,.85)'; const tw = String(g.label || '').length * 4 + 8; bg.fillRect(cx - tw / 2, ty - 5, tw, 10); if (window.WATown) window.WATown.text(bg, g.label, cx, ty, '#f4ead0'); });
    return true;
  }
  root.WAArt = { pic: img, mountains, hasMountains, islands, warm, ground, sprite, tree, look, building, monument, deco, vehicle, cityProp, gate, ready: () => !!INDEX && !!BINDEX && noiseReady() };
})(typeof window !== 'undefined' ? window : globalThis);
