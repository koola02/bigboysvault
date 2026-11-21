// Wild Adventures: the ground of the regions past Verdant Valley (release 12a; the owner, 21 Nov 2026).
// Region 2, Emberfall Highlands: 1 ash ground, 2 scorched grass, 3 lava, 4 basalt rock, 5 hot spring, 6 boardwalk,
// 7 obsidian floor, 8 crystals, 9 cracked-stone path. Each tile is 16 × 16 and drawn once per frame of its animation
// (lava and hot springs have four). Used by static/wild.js: `WARegion.tile(code, px, r, v, f)` returns true when it
// drew the tile.
(function (root) {
  // Release 12f (the owner, 22 Nov 2026: Emberfall "doesn't match its description"): volcanic ground drawn with
  // rounded shapes instead of grids: soil of ash with pumice and cinders, basalt as the tops of hexagonal columns,
  // lava with black crust drifting on it, dry grass in loose clumps, flagstone roads and a tuff-stone town square.
  let G = null;
  const blob = (x, y, rx, ry, col) => { G.fillStyle = col; G.beginPath(); G.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); G.fill(); };
  const hex = (cx, cy, rr, col, rim, dark) => {
    const pts = []; for (let i = 0; i < 6; i++) { const a = Math.PI / 6 + (i * Math.PI) / 3; pts.push([cx + rr * Math.cos(a), cy + rr * Math.sin(a)]); }
    G.fillStyle = dark; G.beginPath(); pts.forEach(([x, y], i) => (i ? G.lineTo(x, y + 1) : G.moveTo(x, y + 1))); G.fill();
    G.fillStyle = col; G.beginPath(); pts.forEach(([x, y], i) => (i ? G.lineTo(x, y) : G.moveTo(x, y))); G.fill();
    G.strokeStyle = rim; G.lineWidth = 1; G.beginPath(); G.moveTo(pts[3][0], pts[3][1]); G.lineTo(pts[4][0], pts[4][1]); G.lineTo(pts[5][0], pts[5][1]); G.stroke();
  };
  function tile(code, px, r, v, f, g) {
    G = g;
    switch (code) {
      case '1': { // volcanic soil: ash with pumice stones, cinders and the odd glowing ember
        if (!g) break;
        px(0, 0, '#4e4440', 16, 16);
        for (let i = 0; i < 26; i++) px((r() * 16) | 0, (r() * 16) | 0, ['#443a37', '#5a4e49', '#3d3431', '#62554f'][(r() * 4) | 0]);
        for (let i = 0; i < 2; i++) { const x = 2 + r() * 12, y = 2 + r() * 12; blob(x + 0.6, y + 0.6, 1.6, 1.2, '#2e2725'); blob(x, y, 1.6, 1.2, '#8a807a'); px(x - 1, y - 1, '#a59c95'); }
        if (v % 3 === 0) { const x = (r() * 13) | 0, y = (r() * 13) | 0; px(x, y, '#2a1c18', 2, 1); px(x + 1, y + 1, '#2a1c18', 2, 1); }
        if (v % 7 === 0) px((r() * 14) | 0, (r() * 14) | 0, '#d0602a');
        return true;
      }
      case '2': { // dry, scorched grass in loose clumps: where wild Pokémon hide
        if (!g) break;
        tile('1', px, r, v, f, g);
        const sway = f ? 1 : 0;
        for (let k = 0; k < 4; k++) {
          const cx = 1 + ((r() * 12) | 0), cy = 6 + ((r() * 9) | 0), col = [['#c9953a', '#e2b45a'], ['#a8602c', '#cf8a44'], ['#8a8a3a', '#b0a850']][(r() * 3) | 0];
          px(cx, cy, '#3a2c1a', 4, 1);
          for (let i = 0; i < 4; i++) { const hh = 3 + ((r() * 4) | 0), s = i % 2 ? sway : 0; px(cx + i + s, cy - hh, i % 2 ? col[0] : col[1], 1, hh); }
        }
        return true;
      }
      case '3': { // lava: molten rock with black crust plates drifting on it and bright veins between
        if (!g) break;
        const k = f % 4;
        px(0, 0, '#d9461a', 16, 16);
        for (let i = 0; i < 3; i++) { const y = ((i * 6 + k * 2 + v) % 16); G.strokeStyle = i % 2 ? '#ff9a32' : '#ffc04a'; G.lineWidth = 1; G.beginPath(); G.moveTo(0, y); G.quadraticCurveTo(8, y + (i % 2 ? 3 : -3), 16, y); G.stroke(); }
        for (let i = 0; i < 3; i++) { const x = (i * 6 + k * 1.5 + v * 3) % 16, y = (i * 5 + v * 2 + k) % 16, rx = 2.2 + ((v + i) % 3), ry = 1.4 + ((v + i) % 2); blob(x, y, rx + 0.8, ry + 0.8, '#8a2a10'); blob(x, y, rx, ry, '#3a140c'); px(x - 1, y - 1, '#5a2414', 2, 1); }
        px((k * 4 + v) % 15, (k * 3 + 2) % 15, '#ffe58a', 2, 1);
        return true;
      }
      case '4': { // basalt: the tops of hexagonal columns, lit from the top left
        if (!g) break;
        px(0, 0, '#1e1a1d', 16, 16);
        const sh = ['#3a3337', '#342e32', '#40383d', '#2f292d'];
        for (const [cx, cy] of [[4, 4], [12, 4], [0, 11], [8, 11], [16, 11], [4, 18], [12, 18], [0, -3], [8, -3], [16, -3]]) hex(cx, cy, 4.4, sh[((cx * 3 + cy * 7 + v) & 3)], '#55494f', '#161315');
        return true;
      }
      case 'eL': { // Cinderpeak's square: big flagstones of warm tuff, ash in the joints
        if (!g) break;
        px(0, 0, '#3e3534', 16, 16);
        const tones = ['#8a7366', '#7e685c', '#94796a', '#806b60'];
        const slab = (x, y, w, h, i) => { px(x, y, tones[(i + v) & 3], w, h); px(x, y, 'rgba(255,240,220,.12)', w, 1); px(x, y + h - 1, 'rgba(0,0,0,.18)', w, 1); };
        if (v % 2) { slab(0, 0, 9, 7, 0); slab(10, 0, 6, 7, 1); slab(0, 8, 5, 8, 2); slab(6, 8, 10, 8, 3); }
        else { slab(0, 0, 6, 8, 1); slab(7, 0, 9, 8, 2); slab(0, 9, 11, 7, 3); slab(12, 9, 4, 7, 0); }
        for (let i = 0; i < 5; i++) px((r() * 16) | 0, (r() * 16) | 0, '#6e5a50');
        return true;
      }
      case '5': { // a hot spring: milky turquoise, ripples, puffs of steam
        const k = f % 4;
        px(0, 0, '#5fc8c0', 16, 16);
        for (let y = 2; y < 16; y += 5) px(((y * 3 + k * 2 + v) % 10), y, '#8fe0d8', 6, 1);
        px(((k * 4 + v) % 12), ((k * 3 + 5) % 12), '#c9f4ee', 3, 1);
        const s = (k + v) % 4;
        px(4 + s, 8 - s * 2, 'rgba(255,255,255,.55)', 3, 2); px(10 - s, 10 - s * 2, 'rgba(255,255,255,.4)', 2, 2);
        return true;
      }
      case '6': // a wooden boardwalk
        px(0, 0, '#9a6a3c', 16, 16);
        for (let y = 0; y < 16; y += 4) { px(0, y, '#6b4424', 16, 1); px(0, y + 1, '#b8844e', 16, 1); }
        px((v * 5) % 14, 6, '#5a3a20', 1, 1); px((v * 3 + 7) % 14, 10, '#5a3a20', 1, 1);
        return true;
      case '7': // obsidian floor: black glass with violet glints
        px(0, 0, '#211a26', 16, 16);
        for (let i = 0; i < 12; i++) px((r() * 16) | 0, (r() * 16) | 0, r() < 0.5 ? '#2c2333' : '#1a1420');
        for (let i = 0; i < 2; i++) px((r() * 15) | 0, (r() * 15) | 0, '#7a5aa8', 2, 1);
        return true;
      case '8': // crystals on the cave floor
        px(0, 0, '#211a26', 16, 16);
        for (const [x, h, c1, c2] of [[3, 9, '#7fd7ff', '#3a8ab8'], [7, 12, '#c8a2ff', '#6a4ab0'], [11, 8, '#9ff0e0', '#3a9a8a']]) {
          px(x, 15 - h, c2, 3, h); px(x, 15 - h, c1, 1, h - 1); px(x + 1, 14 - h, c1, 1, 1);
        }
        px(2, 14, '#3a2f44', 12, 2);
        return true;
      case '9': { // a road of basalt flagstones, worn pale on top, ash in the joints
        if (!g) break;
        px(0, 0, '#3a3232', 16, 16);
        const tones = ['#6a605e', '#625855', '#706563', '#5c5250'];
        const slab = (pts, i) => { G.fillStyle = tones[(i + v) & 3]; G.beginPath(); pts.forEach(([x, y], j) => (j ? G.lineTo(x, y) : G.moveTo(x, y))); G.fill(); };
        if (v % 2) { slab([[0, 0], [8, 0], [7, 7], [0, 6]], 0); slab([[9, 0], [16, 0], [16, 8], [8, 7]], 1); slab([[0, 7], [7, 8], [6, 16], [0, 16]], 2); slab([[8, 8], [16, 9], [16, 16], [7, 16]], 3); }
        else { slab([[0, 0], [6, 0], [6, 9], [0, 8]], 1); slab([[7, 0], [16, 0], [16, 6], [7, 7]], 2); slab([[0, 9], [6, 10], [7, 16], [0, 16]], 3); slab([[7, 8], [16, 7], [16, 16], [8, 16]], 0); }
        for (let i = 0; i < 6; i++) px((r() * 16) | 0, (r() * 16) | 0, 'rgba(255,240,220,.14)');
        return true;
      }
      // Region 3, Azure Coast (release 12b): a shallow reef, a moored boat, coral.
      case 'a': { // shallow reef water: sand showing through turquoise, ripples, bits of coral
        const k = f % 4;
        px(0, 0, '#5fd3d0', 16, 16);
        for (let i = 0; i < 6; i++) px((r() * 16) | 0, (r() * 16) | 0, '#e8d9a8', 2, 1);
        for (let y = 1; y < 16; y += 5) px(((y * 3 + k * 2 + v) % 11), y, '#a8f0ec', 5, 1);
        if (v % 4 === 1) { px(3, 11, '#f07a8a', 2, 2); px(4, 10, '#f07a8a', 1, 1); }
        if (v % 5 === 2) { px(11, 4, '#ffb347', 2, 2); }
        return true;
      }
      case 'z': { // a boat moored on the sea: a wooden hull, a white cabin
        const k = f % 4;
        px(0, 0, '#2f7fd0', 16, 16); px((k * 4) % 16, 2, '#5aa8f0', 6, 1); px((k * 3 + 8) % 16, 13, '#5aa8f0', 5, 1);
        px(2, 4, '#3a2616', 12, 9); px(3, 5, '#8a5d38', 10, 7); px(4, 3, '#3a2616', 8, 1); px(4, 13, '#3a2616', 8, 1);
        px(5, 6, '#f1ebdd', 6, 4); px(6, 7, '#6fb2e0', 4, 2); px(3, 8, '#c0393b', 1, 2); px(12, 8, '#c0393b', 1, 2);
        return true;
      }
      case 'I': // coral in the shallows
        px(0, 0, '#5fd3d0', 16, 16);
        for (const [x, h, c] of [[2, 9, '#f05a7a'], [6, 12, '#ffb347'], [10, 8, '#c86ae0'], [13, 10, '#f07a8a']]) { px(x, 15 - h, c, 2, h); px(x - 1, 15 - h + 2, c, 1, 2); px(x + 2, 15 - h + 4, c, 1, 2); px(x, 15 - h, '#ffffff', 1, 1); }
        px(1, 14, '#e8d9a8', 14, 2);
        return true;
      default:
        return false;
    }
  }
  // A palm tree (drawn standing, like the valley's trees).
  const palms = new Map();
  function palm(v) {
    if (palms.has(v)) return palms.get(v);
    const c = document.createElement('canvas'); c.width = 24; c.height = 32; const g = c.getContext('2d');
    const px = (x, y, col, w = 1, h = 1) => { g.fillStyle = col; g.fillRect(x, y, w, h); };
    g.globalAlpha = 0.25; g.fillStyle = '#000'; g.beginPath(); g.ellipse(12, 30, 7, 2.2, 0, 0, 7); g.fill(); g.globalAlpha = 1;
    const lean = v % 2 ? 1 : -1;
    for (let y = 10; y < 30; y++) { const x = 11 + Math.round(((30 - y) / 20) * 3 * lean); px(x, y, '#8a5d38', 3, 1); if (y % 3 === 0) px(x, y, '#6b4424', 3, 1); }
    const tx = 11 + 3 * lean + 1, ty = 10;
    g.fillStyle = '#1f6a34';
    for (const [dx, dy] of [[-10, 3], [10, 3], [-7, -5], [7, -5], [0, -8], [-11, -1], [11, -1]]) { g.beginPath(); g.moveTo(tx, ty); g.quadraticCurveTo(tx + dx * 0.6, ty + dy - 4, tx + dx, ty + dy + 2); g.lineTo(tx + dx * 0.8, ty + dy + 3); g.quadraticCurveTo(tx + dx * 0.4, ty + dy, tx, ty + 2); g.fill(); }
    g.fillStyle = '#3a9a4a'; for (const [dx, dy] of [[-7, 1], [7, 1], [0, -6]]) { g.beginPath(); g.moveTo(tx, ty); g.quadraticCurveTo(tx + dx * 0.6, ty + dy - 3, tx + dx, ty + dy + 1); g.lineTo(tx, ty + 1); g.fill(); }
    px(tx - 2, ty, '#6b4424', 2, 2); px(tx + 1, ty + 1, '#6b4424', 2, 2);
    palms.set(v, c); return c;
  }
  // Lava, hot springs, the reef and the sea round the boats move with the water's four frames.
  // Crystals that grow out of the ground (release 12f): violet, ember orange or teal, with a glint.
  const crystals = new Map();
  function crystal(v) {
    if (crystals.has(v)) return crystals.get(v);
    const c = document.createElement('canvas'); c.width = 16; c.height = 20;
    const g = c.getContext('2d');
    const sets = [['#b07cff', '#6a3ab8', '#e2ccff'], ['#ff9a3a', '#b8481a', '#ffe0a8'], ['#5ee0d0', '#1f8a80', '#c8fff6'], ['#ff6a8a', '#a82a4a', '#ffd0dc']];
    const [mid, dark, lite] = sets[v % 4];
    g.fillStyle = 'rgba(0,0,0,.3)'; g.beginPath(); g.ellipse(8, 18, 6, 1.6, 0, 0, Math.PI * 2); g.fill();
    const shard = (x, w, h, lean) => { g.fillStyle = dark; g.beginPath(); g.moveTo(x, 18); g.lineTo(x + lean, 18 - h); g.lineTo(x + w, 18); g.fill(); g.fillStyle = mid; g.beginPath(); g.moveTo(x + 1, 18); g.lineTo(x + lean, 18 - h + 1); g.lineTo(x + w / 2, 18); g.fill(); g.fillStyle = lite; g.fillRect(Math.round(x + lean - 0.5), 18 - h + 2, 1, 3); };
    shard(2, 5, 9 + (v % 3), 1.5); shard(9, 5, 8 + (v % 2), 3.5); shard(5, 6, 14 + (v % 4), 3);
    crystals.set(v, c); return c;
  }
  // A charred tree: a black trunk, bare branches, a few embers still glowing in the bark.
  const charreds = new Map();
  function charred(v) {
    if (charreds.has(v)) return charreds.get(v);
    const c = document.createElement('canvas'); c.width = 20; c.height = 28;
    const g = c.getContext('2d');
    g.fillStyle = 'rgba(0,0,0,.3)'; g.beginPath(); g.ellipse(10, 26, 6, 2, 0, 0, Math.PI * 2); g.fill();
    g.strokeStyle = '#1c1514'; g.lineCap = 'round';
    const br = (x1, y1, x2, y2, w) => { g.lineWidth = w; g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke(); };
    br(10, 26, 10, 9, 3); br(10, 16, 4 + (v % 3), 8, 1.6); br(10, 13, 16 - (v % 2), 5, 1.6); br(10, 10, 8, 2, 1.2); br(5, 10, 2, 6, 1); br(15, 7, 18, 4, 1);
    g.fillStyle = '#3a2c28'; g.fillRect(9, 12, 1, 12);
    g.fillStyle = '#ff7a2a'; g.fillRect(11, 19 - (v % 4), 1, 2); if (v % 2) g.fillRect(9, 22, 1, 1);
    charreds.set(v, c); return c;
  }
  // Homes built from what the highlands give (the owner, 22 Nov 2026): walls of stacked volcanic stone on a basalt
  // footing, charred timber, warm glowing windows, a stone chimney, crystals growing at the corner; roofs of obsidian
  // shingles, volcanic red clay tiles or basalt slabs. The inn and the bathhouse have their signs.
  const HOUSES = {
    eh_stone: { roof: 'obsidian', name: 'Stone House' }, eh_clay: { roof: 'clay' }, eh_lodge: { roof: 'slab' }, eh_farm: { roof: 'clay', wide: true },
    eh_inn: { roof: 'obsidian', sign: 'INN' }, eh_bath: { roof: 'slab', sign: 'BATH', steam: true },
  };
  const houseArt = new Map();
  function house(b) {
    const key = `${b.kind}|${b.w}|${b.h}`; if (houseArt.has(key)) return houseArt.get(key);
    const s = HOUSES[b.kind];
    const W = b.w * 16, H = b.h * 16 + 20, base = H - 3;
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    const g = c.getContext('2d'); G = g;
    const px = (x, y, col, w = 1, hh = 1) => { g.fillStyle = col; g.fillRect(Math.round(x), Math.round(y), w, hh); };
    let seed = W * 31 + b.h * 7 + b.kind.length * 13; const r = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    const wallTop = base - 30, doorX = b.door && b.door[0] >= 0 ? (b.door[0] - b.x) * 16 : Math.floor(W / 2) - 8;
    g.globalAlpha = 0.3; g.fillStyle = '#000'; g.fillRect(2, H - 3, W - 4, 3); g.globalAlpha = 1;
    // Walls: stacked rounded stones in greys and browns, ash mortar between.
    px(0, wallTop, '#2a2426', W, base - wallTop);
    for (let y = wallTop + 1; y < base - 5; y += 5) for (let x = (y % 2) * 3 - 3; x < W; x += 7) {
      const w = 6 + ((r() * 2) | 0), col = ['#5a4e52', '#4c4246', '#615457', '#544a4a', '#6a5a52'][(r() * 5) | 0];
      g.fillStyle = col; g.beginPath(); g.roundRect ? g.roundRect(x + 0.5, y, w - 1, 4, 1.6) : g.rect(x + 0.5, y, w - 1, 4); g.fill();
      px(x + 1, y, 'rgba(255,240,230,.16)', w - 3, 1);
    }
    // A basalt footing and corner stones.
    px(0, base - 5, '#1e1a1d', W, 5); for (let x = 0; x < W; x += 6) { px(x, base - 5, '#3a3337', 5, 4); px(x, base - 5, '#4a4247', 5, 1); }
    for (const x of [0, W - 4]) for (let y = wallTop; y < base - 5; y += 4) { px(x, y, (y / 4) % 2 ? '#7a6a62' : '#6a5a54', 4, 3); px(x, y, '#8a7a70', 4, 1); }
    // Charred timber: a beam under the eaves.
    px(0, wallTop, '#1a1210', W, 3); px(0, wallTop, '#3a2418', W, 1);
    // Windows with a warm glow, basalt lintels, a crystal on the sill.
    for (let x = 8; x < W - 10; x += 22) {
      if (Math.abs(x + 6 - (doorX + 8)) < 12) continue;
      px(x - 1, wallTop + 7, '#1e1a1d', 14, 2); px(x, wallTop + 9, '#1a1210', 12, 10);
      const gl = g.createLinearGradient(0, wallTop + 10, 0, wallTop + 18); gl.addColorStop(0, '#ffd27a'); gl.addColorStop(1, '#ff8a3a');
      g.fillStyle = gl; g.fillRect(x + 1, wallTop + 10, 10, 8); px(x + 5, wallTop + 10, '#1a1210', 2, 8); px(x + 1, wallTop + 13, '#1a1210', 10, 1);
      px(x - 1, wallTop + 19, '#3a3337', 14, 2);
      px(x + 9, wallTop + 16, '#b07cff', 2, 3); px(x + 10, wallTop + 15, '#e2ccff', 1, 1);
    }
    // The door: heavy charred planks with iron bands, a lantern beside it.
    px(doorX + 3, base - 22, '#1a1210', 10, 19); px(doorX + 4, base - 21, '#3a2418', 8, 18);
    for (const y of [base - 18, base - 10]) px(doorX + 4, y, '#4a4a52', 8, 1);
    px(doorX + 4, base - 21, '#4f3324', 1, 18); px(doorX + 10, base - 13, '#c9a46a', 1, 2);
    px(doorX + 14, base - 22, '#1a1210', 1, 4); px(doorX + 13, base - 18, '#1a1210', 3, 4); px(doorX + 14, base - 17, '#ffb347', 1, 2);
    // The roof.
    const top = wallTop - 18;
    if (s.roof === 'obsidian') { // black glass shingles with a violet sheen
      g.fillStyle = '#0e0b10'; g.beginPath(); g.moveTo(-3, wallTop + 1); g.lineTo(W / 2, top - 2); g.lineTo(W + 3, wallTop + 1); g.fill();
      g.fillStyle = '#211a26'; g.beginPath(); g.moveTo(-1, wallTop); g.lineTo(W / 2, top); g.lineTo(W + 1, wallTop); g.fill();
      for (let y = top + 4; y < wallTop; y += 3) { const half = ((y - top) / (wallTop - top)) * (W / 2 + 1); for (let x = W / 2 - half + 1; x < W / 2 + half - 3; x += 4) { px(x, y, (x + y) % 3 ? '#2c2333' : '#3a2f48', 3, 2); px(x, y, 'rgba(180,140,255,.25)', 1, 1); } }
      px(W / 2 - 1, top, '#7a5aa8', 2, 2);
    } else if (s.roof === 'clay') { // red tiles fired from the highlands' clay
      g.fillStyle = '#3a140c'; g.beginPath(); g.moveTo(-3, wallTop + 1); g.lineTo(6, top); g.lineTo(W - 6, top); g.lineTo(W + 3, wallTop + 1); g.fill();
      g.fillStyle = '#8a3a26'; g.beginPath(); g.moveTo(-1, wallTop); g.lineTo(7, top + 2); g.lineTo(W - 7, top + 2); g.lineTo(W + 1, wallTop); g.fill();
      for (let y = top + 4; y < wallTop; y += 3) { px(2, y, '#a84a30', W - 4, 1); for (let x = 2 + (y % 2) * 2; x < W - 2; x += 4) px(x, y + 1, '#6a2a1a', 1, 1); }
      px(6, top, '#5a2214', W - 12, 2);
    } else { // basalt slabs, grey and heavy, with ash in the gaps
      g.fillStyle = '#161315'; g.beginPath(); g.moveTo(-3, wallTop + 1); g.lineTo(4, top + 2); g.lineTo(W - 4, top + 2); g.lineTo(W + 3, wallTop + 1); g.fill();
      for (let y = top + 3; y < wallTop; y += 4) for (let x = 0; x < W; x += 9) px(x + (y % 8 ? 0 : 4), y, ['#3a3337', '#443c40', '#342e32'][((x + y) / 4 | 0) % 3], 8, 3);
      px(4, top + 2, '#55494f', W - 8, 1);
    }
    // A stone chimney with a wisp of smoke and an ember.
    const cx = W - 16; px(cx, top - 2, '#3a3337', 6, 12); px(cx, top - 3, '#55494f', 6, 2); px(cx + 2, top - 6, 'rgba(200,190,190,.45)', 2, 3); px(cx + 3, top - 9, 'rgba(200,190,190,.3)', 3, 3); px(cx + 1, top - 4, '#ff8a3a', 1, 1);
    if (s.sign) { px(W / 2 - 12, wallTop + 3, '#1a1210', 24, 7); px(W / 2 - 11, wallTop + 4, '#3a2418', 22, 5); if (root.WATown) root.WATown.text(g, s.sign, W / 2, wallTop + 6.5, '#ffd27a'); }
    if (s.steam) for (const [x, y] of [[6, top - 2], [W / 2, top - 6], [W - 26, top - 3]]) { g.fillStyle = 'rgba(255,255,255,.35)'; g.beginPath(); g.ellipse(x, y, 4, 2.5, 0, 0, Math.PI * 2); g.fill(); }
    // Crystals growing at the corner of the house.
    const cr = crystal((W + b.h) % 4); g.drawImage(cr, 0, 0, 16, 20, -3, base - 16, 12, 15);
    houseArt.set(key, c); return c;
  }
  // A tall rock of the highlands: a basalt spire, layered, lit from the left, ash at its foot.
  const spires = new Map();
  function spire(v) {
    if (spires.has(v)) return spires.get(v);
    const c = document.createElement('canvas'); c.width = 24; c.height = 42;
    const g = c.getContext('2d');
    g.fillStyle = 'rgba(0,0,0,.32)'; g.beginPath(); g.ellipse(12, 40, 10, 2.5, 0, 0, Math.PI * 2); g.fill();
    const h = 30 + (v % 3) * 4, lean = (v % 2 ? 1.5 : -1.5);
    g.fillStyle = '#1e1a1d'; g.beginPath(); g.moveTo(3, 41); g.lineTo(7 + lean, 41 - h * 0.6); g.lineTo(11 + lean, 41 - h); g.lineTo(15 + lean, 41 - h + 3); g.lineTo(18, 41 - h * 0.45); g.lineTo(21, 41); g.fill();
    g.fillStyle = '#3a3337'; g.beginPath(); g.moveTo(5, 41); g.lineTo(8 + lean, 41 - h * 0.6); g.lineTo(11 + lean, 40 - h); g.lineTo(12 + lean, 41); g.fill();
    g.fillStyle = '#4c4247'; g.beginPath(); g.moveTo(7, 41); g.lineTo(9 + lean, 41 - h * 0.55); g.lineTo(11 + lean, 39 - h); g.lineTo(10, 41); g.fill();
    g.save(); g.beginPath(); g.moveTo(3, 41); g.lineTo(7 + lean, 41 - h * 0.6); g.lineTo(11 + lean, 41 - h); g.lineTo(15 + lean, 41 - h + 3); g.lineTo(18, 41 - h * 0.45); g.lineTo(21, 41); g.clip();
    g.fillStyle = 'rgba(10,8,12,.55)'; for (let y = 41 - h + 7; y < 40; y += 6) g.fillRect(0, y + ((y >> 2) % 2), 24, 1);
    g.restore();
    if (v % 3 === 0) { g.fillStyle = '#ff7a2a'; g.fillRect(14, 30, 1, 4); g.fillStyle = '#ffb347'; g.fillRect(14, 31, 1, 2); }
    if (v % 4 === 1) { g.fillStyle = '#b07cff'; g.fillRect(17, 35, 2, 5); g.fillStyle = '#e2ccff'; g.fillRect(17, 35, 1, 2); }
    spires.set(v, c); return c;
  }
  // A magma rock: black and rough, cracks glowing and breathing.
  function magmaRock(g, v, dx, dy, now) {
    const glow = 0.55 + 0.35 * Math.sin(now / 600 + v);
    g.fillStyle = 'rgba(0,0,0,.3)'; g.beginPath(); g.ellipse(dx + 8, dy + 14, 7, 2, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#1a1416'; g.beginPath(); g.moveTo(dx + 1, dy + 14); g.lineTo(dx + 3, dy + 6); g.lineTo(dx + 8, dy + 3); g.lineTo(dx + 13, dy + 6); g.lineTo(dx + 15, dy + 14); g.fill();
    g.fillStyle = '#2e2629'; g.beginPath(); g.moveTo(dx + 3, dy + 13); g.lineTo(dx + 4, dy + 7); g.lineTo(dx + 8, dy + 4); g.lineTo(dx + 9, dy + 13); g.fill();
    g.fillStyle = `rgba(255,120,40,${glow})`; g.fillRect(dx + 7, dy + 6, 1, 3); g.fillRect(dx + 8, dy + 9, 2, 1); g.fillRect(dx + 10, dy + 10, 1, 3); if (v % 2) g.fillRect(dx + 4, dy + 10, 2, 1);
    g.fillStyle = `rgba(255,220,140,${glow * 0.8})`; g.fillRect(dx + 8, dy + 9, 1, 1);
  }
  const ANIMATED = new Set(['3', '5', 'a', 'z', 'I']);
  root.WARegion = { tile, ANIMATED, palm, crystal, charred, spire, magmaRock, house, isHouse: (k) => !!HOUSES[k] };
})(typeof window !== 'undefined' ? window : globalThis);
