// Wild Adventures: the ground of the regions past Verdant Valley (release 12a; the owner, 21 Nov 2026).
// Region 2, Emberfall Highlands: 1 ash ground, 2 scorched grass, 3 lava, 4 basalt rock, 5 hot spring, 6 boardwalk,
// 7 obsidian floor, 8 crystals, 9 cracked-stone path. Each tile is 16 × 16 and drawn once per frame of its animation
// (lava and hot springs have four). Used by static/wild.js: `WARegion.tile(code, px, r, v, f)` returns true when it
// drew the tile.
(function (root) {
  function tile(code, px, r, v, f) {
    switch (code) {
      case '1': // ash ground: dark grey-brown, specks of cinder and pale ash
        px(0, 0, '#5b4f48', 16, 16);
        for (let i = 0; i < 16; i++) px((r() * 16) | 0, (r() * 16) | 0, r() < 0.5 ? '#4d423c' : '#6a5d54');
        for (let i = 0; i < 3; i++) px((r() * 16) | 0, (r() * 16) | 0, '#8a7c70');
        if (v % 5 === 0) px((r() * 14) | 0, (r() * 14) | 0, '#b0502a');
        return true;
      case '2': { // scorched grass: dry tufts on ash, where wild Pokémon hide
        px(0, 0, '#5b4f48', 16, 16);
        for (let i = 0; i < 8; i++) px((r() * 16) | 0, (r() * 16) | 0, '#4d423c');
        const sway = f ? 1 : 0;
        for (const [x, y] of [[1, 4], [6, 2], [11, 5], [3, 10], [9, 9], [13, 12], [6, 13]]) {
          px(x, y + 3, '#7a5a26', 3, 2); px(x + sway, y, '#c9953a', 1, 4); px(x + 1, y + 1, '#a8762c', 1, 3); px(x + 2 - sway, y, '#e0b050', 1, 4);
        }
        return true;
      }
      case '3': { // lava: molten orange with a dark crust that drifts, bright cracks that pulse
        const k = f % 4;
        px(0, 0, '#d4411a', 16, 16);
        for (let y = 0; y < 16; y += 4) for (let x = 0; x < 16; x += 4) if (((x + y * 3 + k * 4 + v * 5) % 11) < 3) px(x, y, '#ff8a2a', 4, 2);
        for (let i = 0; i < 4; i++) { const x = ((i * 5 + k * 3 + v) % 14), y = ((i * 7 + k) % 14); px(x, y, '#5a1a0c', 3, 2); px(x + 1, y, '#3a0e06', 1, 1); }
        px((k * 4 + v) % 15, (k * 3 + 2) % 15, '#ffd24a', 2, 1);
        px((k * 5 + 7) % 15, (k * 2 + 9) % 15, '#ffe58a', 1, 1);
        return true;
      }
      case '4': // basalt rock: dark, cracked, lit from the top left
        px(0, 0, '#3a3236', 16, 16);
        px(0, 0, '#4a4146', 16, 2); px(0, 0, '#4a4146', 2, 16);
        for (let i = 0; i < 10; i++) px((r() * 16) | 0, (r() * 16) | 0, r() < 0.5 ? '#2c2629' : '#55494f');
        px(3 + (v % 5), 5, '#24201f', 6, 1); px(8, 6 + (v % 4), '#24201f', 1, 5);
        if (v % 3 === 0) { px(10, 2, '#6a5d62', 3, 1); }
        return true;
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
      case '9': // a cracked-stone path
        px(0, 0, '#7a6f68', 16, 16);
        for (let i = 0; i < 10; i++) px((r() * 16) | 0, (r() * 16) | 0, r() < 0.5 ? '#6a605a' : '#8a7f78');
        px(0, 7, '#5a514c', 9, 1); px(8, 7, '#5a514c', 1, 9); px(9, 3, '#5a514c', 7, 1); px(3, 0, '#5a514c', 1, 7);
        return true;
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
  const ANIMATED = new Set(['3', '5', 'a', 'z', 'I']);
  root.WARegion = { tile, ANIMATED, palm };
})(typeof window !== 'undefined' ? window : globalThis);
