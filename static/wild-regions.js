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
      case '4': { // a basalt cliff top (release 15b; the owner: the walls "look like a brick floor"): rough rock, cracks,
        // ash caught in the hollows; its faces are drawn by `wall` where it drops to the ground (3D)
        if (!g) break;
        px(0, 0, '#2c2629', 16, 16);
        const tones = ['#3a3236', '#433a3e', '#352e32', '#4a4044'];
        for (let i = 0; i < 6; i++) { const x = r() * 16, y = r() * 16, rx = 2.5 + r() * 3, ry = 1.8 + r() * 2.4; blob(x + 0.5, y + 0.8, rx, ry, '#1e1a1d'); blob(x, y, rx, ry, tones[(r() * 4) | 0]); blob(x - rx * 0.3, y - ry * 0.4, rx * 0.4, ry * 0.3, '#5a4f53'); }
        for (let i = 0; i < 2; i++) { const x = (r() * 12) | 0, y = (r() * 12) | 0; px(x, y, '#161315', 1, 3); px(x + 1, y + 2, '#161315', 2, 1); }
        for (let i = 0; i < 5; i++) px((r() * 16) | 0, (r() * 16) | 0, '#6a5f62');
        if (v % 5 === 0) px((r() * 14) | 0, (r() * 14) | 0, '#ff7a2a');
        return true;
      }
      case 'eM': { // the highlands' mountain rock: dark volcanic stone in layers, scree, the odd ember
        if (!g) break;
        px(0, 0, '#3a2f2c', 16, 16);
        for (let y = 0; y < 16; y += 4) { px(0, y + (v % 2), '#4a3d38', 16, 2); px(0, y + 2 + (v % 2), '#2e2522', 16, 1); }
        for (let i = 0; i < 5; i++) { const x = r() * 16, y = r() * 16; blob(x, y + 0.6, 2.2, 1.5, '#241d1b'); blob(x, y, 2.2, 1.5, ['#5a4a44', '#504239', '#62524a'][(r() * 3) | 0]); px(x - 1, y - 1, '#7a6a60'); }
        if (v % 4 === 0) px((r() * 14) | 0, (r() * 14) | 0, '#e0602a', 1, 1);
        return true;
      }
      case 'eF': { // the charred forest's floor: dark ash, fallen black twigs, a log, embers in the litter
        if (!g) break;
        px(0, 0, '#2e2826', 16, 16);
        for (let i = 0; i < 20; i++) px((r() * 16) | 0, (r() * 16) | 0, ['#3a3230', '#262120', '#433a37'][(r() * 3) | 0]);
        for (let i = 0; i < 3; i++) { const x = (r() * 12) | 0, y = (r() * 14) | 0; px(x, y, '#141110', 4, 1); px(x + 2, y - 1, '#141110', 1, 1); }
        if (v % 3 === 0) { px(3, 11, '#1c1614', 9, 2); px(3, 11, '#3a2c26', 9, 1); }
        if (v % 5 === 2) px((r() * 14) | 0, (r() * 14) | 0, '#d0602a');
        return true;
      }
      case 'eQ': { // a bridge of black magma rock (the owner: not wood): basalt slabs with glowing seams, stone curbs
        if (!g) break;
        px(0, 0, '#16121a', 16, 16);
        for (let y = 0; y < 16; y += 5) { px(1, y + 1, ['#2e282c', '#36303a', '#2a2428'][(y / 5 + v) % 3], 14, 4); px(1, y + 1, '#4a4248', 14, 1); px(1, y + 4, '#ff7a2a', 14, 1); }
        px(0, 0, '#0c0a0e', 1, 16); px(15, 0, '#0c0a0e', 1, 16); px(1, 0, '#3a3438', 1, 16); px(14, 0, '#3a3438', 1, 16);
        return true;
      }
      case 'eL': case 'ecL': { // Cinderpeak's square: big flagstones of warm tuff, ash in the joints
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
      // Release 20a: the Frostveil Tundra's ground (Region 4): the other regions' tiles, drawn in snow and ice.
      case 'fG': { // snow, softly drifted, a faint blue in its hollows
        px(0, 0, '#eef3f8', 16, 16);
        for (let i = 0; i < 10; i++) px((r() * 16) | 0, (r() * 16) | 0, r() < 0.5 ? '#dfe7f0' : '#ffffff', 2, 1);
        if (v % 3 === 0) { px(2 + v, 9, '#d5e0ec', 5, 1); px(3 + v, 10, '#d5e0ec', 3, 1); }
        return true;
      }
      case 'fF': { // snow with frost-blossoms and a sparkle
        px(0, 0, '#eef3f8', 16, 16);
        for (const [x, y] of [[3, 4], [11, 3], [6, 11], [13, 12]]) { px(x, y, '#9fd0f0'); px(x - 1, y + 1, '#c8e6fa'); px(x + 1, y + 1, '#c8e6fa'); px(x, y + 2, '#9fd0f0'); px(x, y + 1, '#ffffff'); }
        if (v % 2) px(8, 7, '#ffffff', 1, 1);
        return true;
      }
      case 'fT': { // frosted tall grass: blue-green blades tipped with snow (wild Pokémon hide here)
        px(0, 0, '#e3ebf3', 16, 16);
        for (let i = 0; i < 7; i++) { const x = 1 + ((i * 5 + v) % 14), h = 6 + ((i * 3 + v) % 5); px(x, 15 - h, '#3f6f6a', 1, h); px(x + 1, 15 - h + 2, '#4f8a80', 1, h - 2); px(x, 15 - h, '#ffffff', 1, 1); }
        px(0, 14, '#c9d6e3', 16, 2);
        return true;
      }
      case 'fS': { // sheet ice: pale blue, with cracks and a shine
        px(0, 0, '#bfe3f5', 16, 16);
        px(0, 0, '#cdebf9', 16, 1);
        g.strokeStyle = '#e8f7ff'; g.lineWidth = 1; g.beginPath(); g.moveTo(1, 4 + (v % 5)); g.lineTo(7, 7); g.lineTo(15, 3 + (v % 4)); g.moveTo(7, 7); g.lineTo(9, 15); g.stroke();
        px(11, 11, '#9fcbe3', 3, 1); if (v % 2) px(3, 12, '#9fcbe3', 2, 1);
        return true;
      }
      case 'fR': { // frozen reeds at the ice's edge
        px(0, 0, '#d6e9f4', 16, 16);
        for (let i = 0; i < 5; i++) { const x = 2 + i * 3, h = 7 + ((i + v) % 4); px(x, 15 - h, '#8a7a5a', 1, h); px(x, 15 - h, '#ffffff', 1, 2); }
        px(0, 14, '#bfe3f5', 16, 2);
        return true;
      }
      case 'fP': { // a trodden path through the snow, footprints in it
        px(0, 0, '#d4dce6', 16, 16); px(0, 0, '#dfe6ee', 16, 2);
        for (const [x, y] of [[4, 3], [10, 7], [5, 11], [11, 14]]) { px(x, y, '#bcc6d2', 2, 3); }
        return true;
      }
      case 'fL': { // the town's cobbles, snow in the joints
        px(0, 0, '#eef3f8', 16, 16);
        for (const [x, y, w] of [[1, 1, 6], [9, 1, 6], [4, 6, 7], [12, 6, 3], [1, 11, 5], [8, 11, 7]]) { px(x, y, '#9aa3ae', w, 4); px(x, y, '#b3bbc5', w, 1); }
        return true;
      }
      case 'fM': { // a cliff of blue glacier ice
        px(0, 0, '#7fb2d4', 16, 16);
        px(0, 0, '#bfe3f5', 16, 3); px(2, 5, '#a8d4ee', 5, 4); px(9, 7, '#a8d4ee', 6, 3); px(5, 11, '#4f86ad', 7, 2); px(0, 15, '#4f86ad', 16, 1);
        if (v % 2) px(12, 2, '#ffffff', 2, 1);
        return true;
      }
      case 'iC': { // Rimefang Cave's floor: grey rock under rime
        px(0, 0, '#5a6f80', 16, 16);
        for (let i = 0; i < 8; i++) px((r() * 15) | 0, (r() * 15) | 0, r() < 0.6 ? '#8fb5cc' : '#4a5c6b', 2, 1);
        return true;
      }
      case 'sZ': // a station's wall seen from above: dark timber (release 20e)
        px(0, 0, '#2a1a10', 16, 16); px(0, 0, '#3a2616', 16, 2); if (v % 2) px(3, 8, '#3a2616', 10, 1);
        return true;
      case 'sF': { // a station's wall: timber boards, now and then a window onto snowy peaks
        px(0, 0, '#6b4426', 16, 16); for (let x = 0; x < 16; x += 4) px(x, 0, '#5a3a20', 1, 16); px(0, 14, '#3a2616', 16, 2);
        if (v % 3 === 0) { px(3, 3, '#2a1a10', 10, 9); px(4, 4, '#9fd0f0', 8, 7); px(5, 8, '#f4f8ff', 3, 3); px(8, 6, '#e8f0f8', 3, 5); px(7, 8, '#bcd0e0', 1, 3); px(8, 4, '#2a1a10', 1, 7); }
        return true;
      }
      case 'sQ': // a cable car station's stair: wooden steps, a shadow under each nose (release 20e)
        px(0, 0, '#8a5a34', 16, 16);
        for (let y = 0; y < 16; y += 4) { px(0, y, '#b07a48', 16, 1); px(0, y + 3, '#5a3a20', 16, 1); }
        px(0, 0, '#4a2e18', 1, 16); px(15, 0, '#4a2e18', 1, 16);
        return true;
      case 'ic': // the cave's walls: dark ice
        px(0, 0, '#1e2a36', 16, 16); px(0, 0, '#2c3d4e', 16, 2); if (v % 3 === 0) px(4, 6, '#3d5a74', 3, 1);
        return true;
      // Release 21a: Duskmire Marsh's ground: dark olive grass, swamp reeds, black mud, rotting boardwalk paths, mossy
      // cobbles and rock, glowing mushrooms, murky water.
      // Release 22a: Voltaris City's paving and gravel.
      case 'cL': px(0, 0, '#c8ccd2', 16, 16); px(0, 0, '#d6dae0', 16, 1); px(0, 0, '#d6dae0', 1, 16); px(15, 0, '#aab0b8', 1, 16); px(0, 15, '#aab0b8', 16, 1); if (v % 3 === 0) px(5, 6, '#b8bcc4', 3, 1); return true;
      case 'cS': px(0, 0, '#6a625a', 16, 16); for (let i = 0; i < 14; i++) px((r() * 15) | 0, (r() * 15) | 0, r() < 0.5 ? '#7a7268' : '#58504a', 2, 1); return true;
      case 'mG': px(0, 0, '#3f4a2a', 16, 16); for (let i = 0; i < 12; i++) px((r() * 16) | 0, (r() * 16) | 0, r() < 0.5 ? '#4a5631' : '#353f24', 2, 1); return true;
      case 'mF': { px(0, 0, '#3f4a2a', 16, 16); for (const [x, y] of [[3, 9], [11, 5], [8, 12]]) { px(x, y, '#e8e0c8', 1, 3); px(x - 1, y - 2, '#7fffd4', 3, 2); px(x, y - 3, '#bfffea', 1, 1); } return true; }
      case 'mT': { px(0, 0, '#353f24', 16, 16); for (let i = 0; i < 8; i++) { const x = 1 + ((i * 5 + v) % 14), h = 7 + ((i * 3 + v) % 6); px(x, 15 - h, '#5a6a32', 1, h); px(x, 15 - h, '#8a7a3a', 1, 2); } return true; }
      case 'mS': px(0, 0, '#3a2e22', 16, 16); for (let i = 0; i < 9; i++) px((r() * 15) | 0, (r() * 15) | 0, r() < 0.5 ? '#4a3a2a' : '#2a2018', 2, 1); px(4 + (v % 6), 9, '#5a6a5a', 3, 1); return true;
      case 'mR': { px(0, 0, '#2e3a2a', 16, 16); for (let i = 0; i < 5; i++) { const x = 2 + i * 3, h = 8 + ((i + v) % 5); px(x, 15 - h, '#5a4a2a', 1, h); px(x - 1, 15 - h, '#6a3a1f', 2, 3); } px(0, 14, '#2a3a3a', 16, 2); return true; }
      case 'mP': px(0, 0, '#5a4630', 16, 16); for (let y = 0; y < 16; y += 4) { px(0, y, '#6b5438', 16, 3); px(0, y + 3, '#3a2a1a', 16, 1); } if (v % 3 === 0) px(6, 5, '#3a2a1a', 2, 2); return true;
      case 'mL': px(0, 0, '#3e4040', 16, 16); for (const [x, y, w] of [[1, 1, 6], [9, 1, 6], [4, 6, 7], [12, 6, 3], [1, 11, 5], [8, 11, 7]]) { px(x, y, '#5a5e58', w, 4); px(x, y, '#6a705e', w, 1); } if (v % 2) px(3, 4, '#4f6a3a', 2, 1); return true;
      case 'mM': px(0, 0, '#3a3e34', 16, 16); px(0, 0, '#4f5a3a', 16, 3); px(2, 5, '#4a4e44', 5, 4); px(9, 7, '#4a4e44', 6, 3); px(0, 15, '#24261f', 16, 1); return true;
      case 'mW': { const sh = (f || 0) % 4; px(0, 0, '#23302a', 16, 16); px((sh * 4) % 16, 4, '#2f4036', 5, 1); px((sh * 4 + 8) % 16, 11, '#2f4036', 4, 1); if (v % 3 === 0) { px(5, 7, '#3f5a3a', 3, 2); px(6, 6, '#4f6a3a', 1, 1); } return true; }
      case 'mX': px(0, 0, '#3f4a2a', 16, 16); for (const x of [1, 11]) px(x, 3, '#2a2018', 3, 12); for (const ry of [6, 11]) px(0, ry, '#3a2a1a', 16, 2); return true;
      // Release 26b: the Solstice Desert's ground: rippled dune sand, hard-packed sand, desert scrub (where wild Pokémon
      // hide), sandstone cliffs, packed paths and sandstone paving.
      case 'dS': { px(0, 0, '#e8c888', 16, 16); const o = (v * 5) % 16; for (let y = 2; y < 16; y += 5) { px(0, y + (o % 3) - 1, '#f4dca0', 16, 1); px(0, y + (o % 3), '#d4b070', 16, 1); } if (v % 4 === 0) px(6, 9, '#c8a060', 3, 1); return true; }
      case 'dG': px(0, 0, '#dcb878', 16, 16); for (let i = 0; i < 10; i++) px((r() * 15) | 0, (r() * 15) | 0, r() < 0.5 ? '#e8c890' : '#c8a464', 2, 1); if (v % 5 === 0) { px(4, 10, '#8a9a4a', 1, 3); px(6, 9, '#8a9a4a', 1, 4); } return true;
      case 'dT': { px(0, 0, '#d8b474', 16, 16); for (let i = 0; i < 6; i++) { const x = 1 + ((i * 5 + v) % 14), h = 5 + ((i * 3 + v) % 6); px(x, 15 - h, '#8a8a3a', 1, h); px(x - 1, 15 - h + 2, '#a0a04a', 1, 2); px(x + 1, 15 - h + 3, '#6a6a2a', 1, 2); } return true; }
      case 'dM': px(0, 0, '#b8643a', 16, 16); px(0, 0, '#d0804a', 16, 3); for (let y = 5; y < 16; y += 4) px(0, y, '#a0542e', 16, 1); px(3 + (v % 5), 7, '#c87448', 4, 2); px(0, 15, '#7a3a20', 16, 1); return true;
      case 'dP': px(0, 0, '#c8a068', 16, 16); for (let i = 0; i < 8; i++) px((r() * 15) | 0, (r() * 15) | 0, r() < 0.5 ? '#b8905a' : '#d8b07a', 2, 1); return true;
      case 'dL': px(0, 0, '#e0c08a', 16, 16); px(0, 0, '#ecd09c', 16, 1); px(0, 0, '#ecd09c', 1, 16); px(15, 0, '#c8a470', 1, 16); px(0, 15, '#c8a470', 16, 1); if (v % 3 === 0) px(5, 7, '#d0ac78', 4, 1); return true;
      // Release 26c: the Celestial Highlands: open sky with drifting cloud (never walked), a waterfall falling into it,
      // pale meadow, silver grass (where wild Pokémon hide), white stone peaks, cloud-white paths, marble paving, starry
      // sand and sky bridges of white planks.
      case '_': { const sg = G.createLinearGradient(0, 0, 0, 16); sg.addColorStop(0, '#8ec5f0'); sg.addColorStop(1, '#a6d3f4'); G.fillStyle = sg; G.fillRect(0, 0, 16, 16);
        if (v % 3 === 0) { blob(4 + (v % 7), 6 + (v % 5), 5, 2, 'rgba(255,255,255,.75)'); blob(8 + (v % 5), 5 + (v % 4), 4, 2.4, 'rgba(255,255,255,.85)'); }
        else if (v % 5 === 1) px(2 + (v % 9), 3 + (v % 9), 'rgba(255,255,255,.5)', 5, 1);
        return true; }
      case ';': { px(0, 0, '#9fd0f2', 16, 16); px(2, 0, '#e8f6ff', 12, 16); for (let i = 0; i < 6; i++) { const x = 2 + ((i * 5 + v) % 12), y = (f * 4 + i * 7) % 16; px(x, y, '#ffffff', 1, 5); px((x + 3) % 14 + 2, (y + 8) % 16, '#b8e0fa', 1, 4); } px(2, 0, '#c8e8fc', 1, 16); px(13, 0, '#c8e8fc', 1, 16); return true; }
      case 'cG': px(0, 0, '#a8d8a0', 16, 16); for (let i = 0; i < 10; i++) px((r() * 15) | 0, (r() * 15) | 0, r() < 0.5 ? '#bce6b4' : '#94c890', 2, 1); if (v % 6 === 0) { px(5, 8, '#f4e8ff', 2, 2); px(6, 7, '#ffd86a', 1, 1); } return true;
      case 'cT': { px(0, 0, '#9cccb0', 16, 16); for (let i = 0; i < 6; i++) { const x = 1 + ((i * 5 + v) % 14), h = 6 + ((i * 3 + v) % 6); px(x, 15 - h, '#d8eef0', 1, h); px(x - 1, 15 - h + 2, '#b8dce4', 1, 2); px(x + 1, 15 - h + 3, '#88b8c8', 1, 2); } if (v % 4 === 0) px(7, 3, '#ffffff', 1, 1); return true; }
      case 'cM': px(0, 0, '#c8ccd8', 16, 16); px(0, 0, '#e8ecf4', 16, 3); for (let y = 5; y < 16; y += 4) px(0, y, '#b0b6c6', 16, 1); px(3 + (v % 5), 7, '#a8e0f0', 3, 3); px(4 + (v % 5), 7, '#e8fcff', 1, 1); px(0, 15, '#8a90a4', 16, 1); return true;
      case 'cP': px(0, 0, '#eef0f6', 16, 16); for (let i = 0; i < 8; i++) px((r() * 15) | 0, (r() * 15) | 0, r() < 0.5 ? '#dfe4ee' : '#ffffff', 2, 1); return true;
      case 'cL': px(0, 0, '#f2f0ea', 16, 16); px(0, 0, '#ffffff', 16, 1); px(0, 0, '#ffffff', 1, 16); px(15, 0, '#d8d4ca', 1, 16); px(0, 15, '#d8d4ca', 16, 1); if (v % 3 === 0) px(5, 7, '#e4dccc', 5, 1); if (v % 7 === 0) px(2, 2, '#e8c860', 1, 1); return true;
      case 'cS': px(0, 0, '#e8e4f4', 16, 16); for (let i = 0; i < 6; i++) px((r() * 15) | 0, (r() * 15) | 0, r() < 0.3 ? '#ffe890' : '#d4cce8', 1, 1); return true;
      case 'cQ': { const sg = G.createLinearGradient(0, 0, 0, 16); sg.addColorStop(0, '#8ec5f0'); sg.addColorStop(1, '#a6d3f4'); G.fillStyle = sg; G.fillRect(0, 0, 16, 16);
        px(1, 0, '#f4f0e6', 14, 16); for (let y = 0; y < 16; y += 4) px(1, y, '#d8d0bc', 14, 1); px(1, 0, '#e0b84a', 1, 16); px(14, 0, '#e0b84a', 1, 16); return true; }
      // Release 19k: Team Rocket's keep (the Old Mill Hideout, inside).
      case 'kL': { // polished dark stone flags, a faint check
        px(0, 0, '#3b3640', 16, 16); px(0, 0, (v % 2) ? '#433d49' : '#38333d', 8, 8); px(8, 8, (v % 2) ? '#433d49' : '#38333d', 8, 8);
        px(0, 0, '#4d4754', 16, 1); px(0, 0, '#4d4754', 1, 16); px(15, 0, '#2a262e', 1, 16); px(0, 15, '#2a262e', 16, 1);
        if (v % 3 === 0) px(3 + v, 4, '#5a5362', 2, 1);
        return true;
      }
      case 'kD': { // cracked flags, rubble and shadows: where Pokémon lurk
        px(0, 0, '#35303a', 16, 16);
        g.strokeStyle = '#1c191f'; g.lineWidth = 1; g.beginPath(); g.moveTo(2, 3 + (v % 3)); g.lineTo(7, 8); g.lineTo(5, 14); g.moveTo(7, 8); g.lineTo(14, 6 + (v % 4)); g.stroke();
        for (let i = 0; i < 5; i++) { const x = (r() * 14) | 0, y = (r() * 14) | 0; px(x, y, '#5a5362', 2, 1); px(x, y + 1, '#1c191f', 2, 1); }
        px(9, 11, '#6a2a30', 2, 1);
        return true;
      }
      case 'kr': { // the royal carpet: deep red, gold edges, an R every few steps
        px(0, 0, '#5c0f16', 16, 16); px(1, 0, '#8e1a24', 14, 16); px(1, 0, '#d9a93a', 1, 16); px(14, 0, '#d9a93a', 1, 16);
        if (v === 0) { px(6, 5, '#d9a93a', 1, 6); px(7, 5, '#d9a93a', 2, 1); px(9, 6, '#d9a93a', 1, 2); px(7, 8, '#d9a93a', 2, 1); px(8, 9, '#d9a93a', 1, 1); px(9, 10, '#d9a93a', 1, 1); }
        return true;
      }
      case 'kZ': // the top of a thick stone wall
        px(0, 0, '#1d1a21', 16, 16); px(0, 0, '#26222b', 16, 2); if (v % 2) px(4, 7, '#26222b', 8, 1);
        return true;
      case 'kF': { // a wall's face: big blocks, now and then a Team Rocket banner or a torch
        px(0, 0, '#4a4452', 16, 16);
        for (let y = 0; y < 16; y += 5) { px(0, y, '#2e2a33', 16, 1); const off = (y / 5) % 2 ? 0 : 8; px(off, y, '#2e2a33', 1, 5); px((off + 8) % 16, y, '#5a5462', 1, 1); }
        px(0, 14, '#24202a', 16, 2);
        if (v === 2 || v === 6) { // a banner
          px(4, 0, '#5c0f16', 8, 13); px(5, 0, '#a3202b', 6, 12); px(4, 12, '#5c0f16', 2, 2); px(10, 12, '#5c0f16', 2, 2);
          px(6, 3, '#f2efe8', 1, 6); px(7, 3, '#f2efe8', 2, 1); px(9, 4, '#f2efe8', 1, 1); px(7, 6, '#f2efe8', 2, 1); px(8, 7, '#f2efe8', 1, 1); px(9, 8, '#f2efe8', 1, 1);
        } else if (v === 4) { // a torch in its bracket
          px(7, 7, '#3a2a1a', 2, 5); px(6, 6, '#6b6b6b', 4, 1); px(7, 3, '#ffb347', 2, 3); px(7, 4, '#fff2a8', 1, 1); px(6, 4, '#e0602a', 1, 2);
        }
        return true;
      }
      default:
        return false;
    }
  }
  // The Frostveil Tundra's trees (release 20a): a dark pine in tiers, snow lying on each tier.
  const pines = new Map();
  function snowPine(v) {
    if (pines.has(v)) return pines.get(v);
    const c = document.createElement('canvas'); c.width = 22; c.height = 30; const g = c.getContext('2d');
    const px = (x, y, col, w = 1, h = 1) => { g.fillStyle = col; g.fillRect(x, y, w, h); };
    const lean = (v % 3) - 1;
    px(9, 24, '#4a3324', 4, 6);
    for (const [y, half] of [[17, 10], [10, 8], [4, 6], [0, 3]]) {
      for (let k = 0; k < 8 && y + k < 26; k++) { const w = Math.round(half * (0.35 + k / 10)); px(11 - w + lean * (k < 2 ? 0 : 0), y + k, k % 2 ? '#1f4a3c' : '#2a5c4a', w * 2, 1); }
      px(11 - Math.round(half * 0.5), y + 1, '#f4f8ff', Math.round(half), 2); px(11 - Math.round(half * 0.9), y + 6, '#e8f0f8', Math.round(half * 0.6), 1); px(11 + Math.round(half * 0.3), y + 6, '#e8f0f8', Math.round(half * 0.6), 1);
    }
    px(10, 0, '#ffffff', 2, 2);
    pines.set(v, c); return c;
  }
  // Duskmire's trees (release 21a): dead and twisted, bare black branches, grey moss hanging from them.
  const deadTrees = new Map();
  function deadTree(v) {
    if (deadTrees.has(v)) return deadTrees.get(v);
    const c = document.createElement('canvas'); c.width = 24; c.height = 30; const g = c.getContext('2d');
    g.strokeStyle = '#1f1a18'; g.lineCap = 'round';
    const br = (x, y, a, l, w) => { if (l < 3) return; const x2 = x + Math.cos(a) * l, y2 = y + Math.sin(a) * l; g.lineWidth = w; g.beginPath(); g.moveTo(x, y); g.lineTo(x2, y2); g.stroke(); br(x2, y2, a - 0.5 - (v % 3) * 0.1, l * 0.68, Math.max(1, w * 0.65)); br(x2, y2, a + 0.45 + (v % 2) * 0.15, l * 0.62, Math.max(1, w * 0.65)); };
    br(12, 30, -Math.PI / 2 + ((v % 5) - 2) * 0.06, 11, 4);
    g.fillStyle = 'rgba(150,160,140,.75)'; for (let i = 0; i < 6; i++) { const x = 4 + ((i * 7 + v * 3) % 16), y = 6 + ((i * 5 + v) % 10); g.fillRect(x, y, 1, 4 + (i % 3) * 2); }
    deadTrees.set(v, c); return c;
  }
  // Snowcrest's fir in the square, lit with coloured lights that twinkle.
  function festiveFir(g, dx, dy, now) {
    const px = (x, y, col, w = 1, h = 1) => { g.fillStyle = col; g.fillRect(Math.round(x), Math.round(y), w, h); };
    const cx = dx + 8, base = dy + 16;
    px(cx - 2, base - 6, '#4a3324', 4, 6);
    for (let k = 0; k < 40; k++) { const w = Math.round(2 + k * 0.42); px(cx - w, base - 46 + k, k % 4 < 2 ? '#1f4a3c' : '#2a5c4a', w * 2, 1); if (k % 10 === 3) px(cx - w + 1, base - 46 + k, '#f4f8ff', w * 2 - 2, 1); }
    const cols = ['#ff4d4d', '#ffd34d', '#4dd2ff', '#7dff6a', '#ff7ad9'];
    for (let i = 0; i < 18; i++) { const k = 6 + ((i * 13) % 32), w = 2 + k * 0.42, x = cx + (((i * 7) % 10) / 10 * 2 - 1) * w * 0.8, on = Math.sin(now / 300 + i * 1.7) > -0.2; if (on) px(x, base - 46 + k, cols[i % 5], 2, 2); }
    g.fillStyle = '#ffd34d'; g.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5, rr = i % 2 ? 2 : 5; g.lineTo(cx + Math.cos(a) * rr, base - 48 + Math.sin(a) * rr); } g.fill();
  }
  // Snow lying along a building's roof (release 20a): found once from the picture's top edge, cached by picture.
  const caps = new WeakMap();
  function snowCap(art) {
    if (caps.has(art)) return caps.get(art);
    const W = art.width, H = art.height, d = art.getContext('2d').getImageData(0, 0, W, H).data;
    const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d');
    for (let x = 0; x < W; x++) {
      let y = 0; while (y < H && d[(y * W + x) * 4 + 3] < 40) y++;
      if (y >= H - 8) continue;
      const t = 2 + ((x * 7) % 3 === 0 ? 1 : 0);
      g.fillStyle = '#f4f8ff'; g.fillRect(x, y - 1, 1, t); g.fillStyle = '#cfe0f0'; g.fillRect(x, y - 1 + t, 1, 1);
      if (x % 9 === 4) { g.fillStyle = 'rgba(220,240,255,.9)'; g.fillRect(x, y + t, 1, 3); }
    }
    caps.set(art, c); return c;
  }
  // The keep's furniture (release 19k): a pillar, the throne, a Persian statue, a machine or a glowing tank.
  const keepArt = new Map();
  function keepProp(code, v) {
    const key = code + (v % 2); if (keepArt.has(key)) return keepArt.get(key);
    const c = document.createElement('canvas'), g = c.getContext('2d');
    const px = (x, y, col, w = 1, h = 1) => { g.fillStyle = col; g.fillRect(x, y, w, h); };
    if (code === '#') { // a tall stone pillar with gold bands
      c.width = 16; c.height = 40;
      px(2, 36, '#24202a', 12, 4); px(3, 4, '#6a6372', 10, 33); px(3, 4, '#837b8c', 3, 33); px(11, 4, '#4f4957', 2, 33);
      px(1, 0, '#4f4957', 14, 5); px(1, 0, '#837b8c', 14, 1); px(1, 34, '#4f4957', 14, 3);
      for (const y of [8, 30]) { px(3, y, '#d9a93a', 10, 2); px(3, y, '#f0cf6a', 10, 1); }
    } else if (code === '$') { // the throne: a high back with the R, red cushion, gold
      c.width = 32; c.height = 34;
      px(4, 0, '#7a5a1a', 24, 26); px(5, 1, '#d9a93a', 22, 24); px(7, 3, '#8e1a24', 18, 20);
      px(13, 6, '#f2efe8', 2, 10); px(15, 6, '#f2efe8', 4, 2); px(19, 8, '#f2efe8', 2, 2); px(15, 10, '#f2efe8', 4, 2); px(17, 12, '#f2efe8', 2, 2); px(19, 14, '#f2efe8', 2, 2);
      px(2, 20, '#7a5a1a', 28, 12); px(3, 21, '#d9a93a', 26, 10); px(5, 22, '#a3202b', 22, 6); px(5, 22, '#c8303c', 22, 2);
      px(0, 16, '#d9a93a', 4, 14); px(28, 16, '#d9a93a', 4, 14); px(4, 31, '#3a2a10', 4, 3); px(24, 31, '#3a2a10', 4, 3);
      for (const x of [5, 15, 25]) px(x, 0, '#f0cf6a', 2, 2);
    } else if (code === '&') { // a Persian statue on a plinth
      c.width = 16; c.height = 30;
      px(1, 22, '#4f4957', 14, 8); px(1, 22, '#6a6372', 14, 2);
      px(3, 12, '#9a93a2', 10, 10); px(4, 6, '#b3acb9', 8, 8); px(4, 4, '#b3acb9', 2, 3); px(10, 4, '#b3acb9', 2, 3);
      px(6, 9, '#d9a93a', 1, 1); px(9, 9, '#d9a93a', 1, 1); px(7, 7, '#e8466a', 2, 2); px(12, 14, '#9a93a2', 3, 2); px(14, 11, '#9a93a2', 1, 4);
    } else { // a machine or a tank of glowing liquid
      c.width = 16; c.height = 28;
      if (v % 2) { px(2, 2, '#3a4250', 12, 24); px(3, 3, '#5a6475', 10, 4); px(4, 9, '#1a2a1a', 8, 8); px(5, 10, '#4ade80', 6, 2); px(5, 13, '#4ade80', 3, 1); px(4, 20, '#e33', 2, 2); px(8, 20, '#ffd34d', 2, 2); px(2, 25, '#24202a', 12, 3); }
      else { px(3, 24, '#4f4957', 10, 4); px(4, 4, '#2a6a6a', 8, 20); px(4, 4, 'rgba(160,255,220,.55)', 8, 20); px(5, 6, '#c8fff0', 1, 14); px(3, 2, '#6a6372', 10, 3); px(7, 12, '#1d3a3a', 3, 3); }
    }
    keepArt.set(key, c); return c;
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
  // ---------------------------------------------------------------- release 15b: the highlands made clear
  // Charred trees of four kinds (the owner, 22 Nov 2026: "charred trees all over ... different species"): a burnt pine
  // (stacked black boughs), a scorched oak (a broad bare crown), an ash birch (pale trunk, black scars) and an emberleaf
  // (a living tree whose leaves still smoulder). The species follows the place; each tree has its own shape.
  const ctrees = new Map();
  function charredTree(v, kind) {
    const key = `${kind}|${v}`; if (ctrees.has(key)) return ctrees.get(key);
    const c = document.createElement('canvas'); c.width = 22; c.height = 32; const g = c.getContext('2d');
    const px = (x, y, col, w = 1, h = 1) => { g.fillStyle = col; g.fillRect(x, y, w, h); };
    const lean = (v % 3) - 1;
    g.fillStyle = 'rgba(0,0,0,.32)'; g.beginPath(); g.ellipse(11, 30, 8, 2.2, 0, 0, Math.PI * 2); g.fill();
    g.lineCap = 'round';
    const br = (x1, y1, x2, y2, w, col) => { g.strokeStyle = col; g.lineWidth = w; g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke(); };
    if (kind === 0) { // burnt pine
      px(10, 18, '#1a1412', 2, 12); px(10, 18, '#33251f', 1, 12);
      for (let i = 0; i < 4; i++) { const y = 6 + i * 4, w = 4 + i * 2; g.fillStyle = i % 2 ? '#1c1716' : '#231d1b'; g.beginPath(); g.moveTo(11 + lean, y - 4); g.lineTo(11 - w + lean * (1 - i / 4), y + 2); g.lineTo(11 + w + lean * (1 - i / 4), y + 2); g.fill(); px(11 - w + 2, y + 1, '#3a302c', w * 2 - 4, 1); }
      px(11 + lean, 2, '#2a2220', 1, 3); if (v % 2) { px(6, 15, '#ff7a2a'); px(15, 19, '#ffb347'); } else px(14, 11, '#ff7a2a');
    } else if (kind === 1) { // scorched oak
      br(11, 30, 11, 15, 4, '#1c1514'); br(11, 22, 4 + (v % 3), 12, 2.2, '#1c1514'); br(11, 19, 18 - (v % 2), 9, 2.2, '#1c1514'); br(11, 15, 9, 5, 1.6, '#1c1514'); br(11, 15, 15, 4, 1.4, '#1c1514');
      br(5, 12, 2, 8, 1, '#1c1514'); br(17, 9, 20, 6, 1, '#1c1514'); br(9, 5, 7, 2, 1, '#1c1514');
      g.fillStyle = 'rgba(120,108,100,.55)'; for (const [x, y] of [[4, 9], [8, 4], [15, 5], [19, 8], [12, 9]]) { g.beginPath(); g.ellipse(x, y, 2.4, 1.6, 0, 0, Math.PI * 2); g.fill(); }
      px(10, 17, '#3a2c28', 1, 12); px(12, 24 - (v % 4), '#ff7a2a', 1, 2);
    } else if (kind === 2) { // ash birch
      br(11, 30, 11 + lean, 6, 3, '#cfc8c0'); for (let y = 9; y < 29; y += 4) px(10 + (y % 8 ? 0 : 1) + Math.round(lean * (30 - y) / 24), y, '#1c1716', 2, 1);
      br(11, 14, 5, 7, 1.2, '#b8b0a8'); br(11, 11, 17, 4, 1.2, '#b8b0a8'); br(11, 18, 16, 13, 1, '#b8b0a8'); br(11, 9, 8, 2, 1, '#b8b0a8');
      for (const [x, y] of [[5, 7], [17, 4], [16, 13], [8, 2]]) px(x - 1, y, '#5a524c', 2, 1);
    } else { // emberleaf: a living tree whose leaves still smoulder orange and red
      px(10, 17, '#2a1a14', 3, 13); px(10, 17, '#4a2e22', 1, 13);
      const circ = (x, y, rr, col) => { g.fillStyle = col; g.beginPath(); g.arc(x, y, rr, 0, Math.PI * 2); g.fill(); };
      circ(11 + lean, 11, 8.5, '#5a1a0e'); circ(11 + lean, 10, 7.6, v % 2 ? '#b8401a' : '#a83a1a'); circ(8 + lean, 8, 4, '#e0602a'); circ(14 + lean, 12, 3.4, '#c84a1e');
      for (const [x, y] of [[6, 6], [12, 4], [16, 9], [9, 13], [14, 14]]) px(x + lean, y, '#ffb347', 1, 1);
      px(4, 19, '#ff9a3a'); px(17, 21, '#ff9a3a');
    }
    ctrees.set(key, c); return c;
  }
  // Trees of the coast (the owner: "more coconut trees and other type of trees"): a broadleaf (big glossy leaves) and a
  // flowering frangipani (pink and white).
  const ttrees = new Map();
  function tropicalTree(v) {
    if (ttrees.has(v)) return ttrees.get(v);
    const c = document.createElement('canvas'); c.width = 24; c.height = 32; const g = c.getContext('2d');
    const px = (x, y, col, w = 1, h = 1) => { g.fillStyle = col; g.fillRect(x, y, w, h); };
    const circ = (x, y, rr, col) => { g.fillStyle = col; g.beginPath(); g.arc(x, y, rr, 0, Math.PI * 2); g.fill(); };
    g.fillStyle = 'rgba(0,0,0,.25)'; g.beginPath(); g.ellipse(12, 30, 8, 2.2, 0, 0, Math.PI * 2); g.fill();
    px(11, 16, '#6b4424', 3, 14); px(11, 16, '#8a5d38', 1, 14);
    if (v % 2) { // broadleaf
      for (const [dx, dy, rr, col] of [[-6, 2, 6, '#1f6a34'], [6, 2, 6, '#1f6a34'], [0, -3, 7, '#2a8a44'], [-4, -1, 4, '#3aa858'], [5, 0, 4, '#3aa858']]) { g.fillStyle = col; g.beginPath(); g.ellipse(12 + dx, 12 + dy, rr, rr * 0.7, dx / 12, 0, Math.PI * 2); g.fill(); }
      for (const [x, y] of [[8, 9], [15, 8], [12, 5]]) px(x, y, '#7fd88a', 2, 1);
    } else { // frangipani
      circ(12, 11, 9, '#2f7a3a'); circ(12, 10, 8, '#3a9a4a'); circ(8, 8, 4, '#4ab05a');
      for (const [x, y, col] of [[7, 7, '#ffffff'], [14, 5, '#ffd0e0'], [17, 11, '#ffffff'], [10, 13, '#ff9ac0'], [12, 8, '#fff3a0']]) { px(x - 1, y, col, 3, 1); px(x, y - 1, col, 1, 3); px(x, y, '#f2c94c', 1, 1); }
    }
    ttrees.set(v, c); return c;
  }
  // A basalt wall in 3D: where the cliff top meets open ground its face drops in columns (lit edges, dark seams, darker
  // toward the foot), its open sides get an edge. Drawn over the cliff-top tile; `wallShadow` darkens the ground below.
  function wall(g, m, x, y, dx, dy, v) {
    const at = (a, b) => { const nx = x + a, ny = y + b; return nx < 0 || ny < 0 || nx >= m.w || ny >= m.h ? '4' : m.t[ny][nx]; };
    const solid = (c) => c === '4' || c === 'E' || c === 'M';
    const px = (x0, y0, col, w = 1, h = 1) => { g.fillStyle = col; g.fillRect(dx + x0, dy + y0, w, h); };
    if (!solid(at(0, 1))) {
      // The cliff face: uneven basalt columns (wide and narrow), each lit on its left with a pale cap, horizontal joints
      // at their own heights, darker toward the foot where ash gathers.
      px(0, 1, '#141113', 16, 15);
      const widths = [[5, 3, 4, 4], [4, 5, 3, 4], [3, 4, 5, 4], [4, 4, 4, 4]][v & 3];
      let cx = 0;
      widths.forEach((w, i) => {
        const top = 1 + ((i + v) % 2);
        px(cx, top, ['#4a4246', '#3e373b', '#463e42', '#3a3337'][(i + v) & 3], w - 1, 16 - top);
        px(cx, top, '#7a6d71', w - 1, 1); px(cx, top + 1, '#5e5357', 1, 15 - top);
        px(cx + w - 2, top + 1, '#2a2427', 1, 15 - top);
        px(cx, top + 4 + ((i * 3 + v) % 4), '#1e1a1d', w - 1, 1); px(cx, top + 9 + ((i + v) % 3), '#1e1a1d', w - 1, 1);
        cx += w;
      });
      px(0, 13, 'rgba(30,24,22,.55)', 16, 3); px(0, 15, '#5a4e49', 16, 1);
      if (v % 4 === 1) px(7, 9, '#ff7a2a', 1, 3);
    }
    if (!solid(at(0, -1))) px(0, 0, '#5e5357', 16, 1);
    if (!solid(at(-1, 0))) px(0, 0, '#5a4f53', 1, 16);
    if (!solid(at(1, 0))) px(15, 0, '#141113', 1, 16);
  }
  function wallShadow(g, m, x, y, dx, dy) {
    if (y > 0 && m.t[y - 1][x] === '4' && m.t[y][x] !== '4') { const gr = g.createLinearGradient(0, dy, 0, dy + 5); gr.addColorStop(0, 'rgba(0,0,0,.45)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(dx, dy, 16, 5); }
  }
  // Lights and shade for Cinderpeak (the owner: "lightings such as parasol etc that match the vibe of cinder peak"): an
  // ember lamp (a basalt post with an iron cage of glowing coals), a brazier on a stone pillar, an ember-orange parasol
  // over a basalt table, a basalt bench, a planter of fire flowers.
  const eprops = new Map();
  function prop(kind, v) {
    const key = kind + v; if (eprops.has(key)) return eprops.get(key);
    const c = document.createElement('canvas'); const g = c.getContext('2d');
    const px = (x, y, col, w = 1, h = 1) => { g.fillStyle = col; g.fillRect(x, y, w, h); };
    const shadow = (w) => { g.globalAlpha = 0.25; g.fillStyle = '#000'; g.beginPath(); g.ellipse(c.width / 2, c.height - 2, w, 2, 0, 0, 7); g.fill(); g.globalAlpha = 1; };
    if (kind === 'lantern') {
      c.width = 16; c.height = 34; shadow(4);
      px(6, 10, '#1e1a1d', 4, 23); px(6, 10, '#3a3337', 1, 23); px(5, 30, '#2a2426', 6, 3);
      px(4, 3, '#141113', 8, 8); px(5, 4, '#ff7a2a', 6, 6); px(6, 5, '#ffd27a', 4, 3); px(4, 6, '#141113', 8, 1); px(7, 3, '#141113', 2, 8); px(3, 2, '#2a2426', 10, 2);
    } else if (kind === 'streetlight') {
      c.width = 16; c.height = 36; shadow(5);
      px(4, 16, '#3a3236', 8, 18); px(4, 16, '#5a4f53', 2, 18); px(3, 32, '#2a2426', 10, 3); px(3, 15, '#2a2426', 10, 2);
      px(2, 10, '#141113', 12, 5); px(3, 9, '#2a2426', 10, 1);
      g.fillStyle = '#ff7a2a'; g.beginPath(); g.moveTo(3, 10); g.quadraticCurveTo(8, -2, 13, 10); g.fill();
      g.fillStyle = '#ffd27a'; g.beginPath(); g.moveTo(5, 10); g.quadraticCurveTo(8, 2, 11, 10); g.fill();
    } else if (kind === 'parasol') {
      c.width = 24; c.height = 30;
      px(11, 10, '#2a2426', 2, 16);
      g.fillStyle = v % 2 ? '#c8461a' : '#1e1a1d'; g.beginPath(); g.moveTo(1, 11); g.quadraticCurveTo(12, -3, 23, 11); g.fill();
      g.fillStyle = v % 2 ? '#ffb347' : '#ff7a2a'; for (let i = 0; i < 3; i++) { g.beginPath(); g.moveTo(5 + i * 7, 10); g.lineTo(8 + i * 7, 4); g.lineTo(11 + i * 7, 10); g.fill(); }
      px(4, 20, '#3a3337', 16, 3); px(4, 20, '#5a4f53', 16, 1); px(8, 23, '#2a2426', 1, 5); px(15, 23, '#2a2426', 1, 5); px(7, 19, '#ffd27a', 3, 1); px(14, 19, '#b07cff', 2, 1);
    } else if (kind === 'bench') {
      c.width = 16; c.height = 16;
      px(1, 6, '#3a3337', 14, 4); px(1, 6, '#5a4f53', 14, 1); px(2, 10, '#2a2426', 3, 5); px(11, 10, '#2a2426', 3, 5);
    } else if (kind === 'planter') {
      c.width = 16; c.height = 18;
      px(2, 9, '#2a2426', 12, 8); px(2, 9, '#4a4044', 12, 2);
      for (const [x, y, col] of [[4, 5, '#ff7a2a'], [8, 3, '#ffd27a'], [11, 6, '#c8461a'], [6, 7, '#ffb347']]) { px(x, y + 2, '#3a5a2a', 1, 3); px(x - 1, y, col, 3, 2); }
    } else return null;
    eprops.set(key, c); return c;
  }
  // A steam vent: a crack in the ground breathing puffs (drawn live).
  function vent(g, v, dx, dy, now) {
    g.fillStyle = '#141113'; g.fillRect(dx + 4, dy + 9, 8, 2); g.fillRect(dx + 6, dy + 8, 3, 4);
    g.fillStyle = `rgba(255,120,40,${0.5 + 0.3 * Math.sin(now / 300 + v)})`; g.fillRect(dx + 6, dy + 9, 3, 1);
    for (let i = 0; i < 3; i++) { const t = ((now / 1700) + i / 3 + v * 0.13) % 1; g.fillStyle = `rgba(230,230,235,${0.45 * (1 - t)})`; g.beginPath(); g.ellipse(dx + 8 + Math.sin(t * 6 + v) * 2, dy + 8 - t * 22, 2.5 + t * 4, 2 + t * 3, 0, 0, Math.PI * 2); g.fill(); }
  }
  // The mouth of Obsidian Cavern (the owner: "make the entrance match the magma pass"): a black glass arch in the rock,
  // lava glowing in its cracks, crystals at its feet.
  const archs = new Map();
  function caveMouth(two) {
    const key = two ? 2 : 1; if (archs.has(key)) return archs.get(key);
    const W = two ? 40 : 32, c = document.createElement('canvas'); c.width = W; c.height = 32; const g = c.getContext('2d');
    g.fillStyle = '#16121a'; g.beginPath(); g.moveTo(0, 32); g.lineTo(2, 10); g.quadraticCurveTo(W / 2, -6, W - 2, 10); g.lineTo(W, 32); g.fill();
    g.fillStyle = '#2c2433'; g.beginPath(); g.moveTo(3, 32); g.lineTo(5, 12); g.quadraticCurveTo(W / 2, -1, W - 5, 12); g.lineTo(W - 3, 32); g.fill();
    g.fillStyle = '#050307'; g.beginPath(); g.moveTo(8, 32); g.lineTo(9, 16); g.quadraticCurveTo(W / 2, 4, W - 9, 16); g.lineTo(W - 8, 32); g.fill();
    g.strokeStyle = '#ff7a2a'; g.lineWidth = 1; g.beginPath(); g.moveTo(5, 24); g.lineTo(7, 18); g.lineTo(6, 13); g.moveTo(W - 5, 26); g.lineTo(W - 7, 19); g.stroke();
    for (const [x, col] of [[2, '#b07cff'], [W - 6, '#7fd7ff']]) { g.fillStyle = col; g.fillRect(x, 26, 2, 6); g.fillRect(x + 2, 28, 2, 4); g.fillStyle = '#e2ccff'; g.fillRect(x, 26, 1, 2); }
    archs.set(key, c); return c;
  }
  const ANIMATED = new Set(['3', '5', 'a', 'z', 'I', 'mW', ';']);
  root.WARegion = { deadTree, snowPine, festiveFir, snowCap, keepProp, tile, ANIMATED, palm, crystal, charred, spire, magmaRock, house, isHouse: (k) => !!HOUSES[k], charredTree, tropicalTree, wall, wallShadow, prop, vent, caveMouth };
})(typeof window !== 'undefined' ? window : globalThis);
