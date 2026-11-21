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
      default:
        return false;
    }
  }
  // Lava and hot springs move with the water's four frames.
  const ANIMATED = new Set(['3', '5']);
  root.WARegion = { tile, ANIMATED };
})(typeof window !== 'undefined' ? window : globalThis);
