// Wild Adventures: Pinewood's town art (the owner, 21 Nov 2026: "a lively, detailed, Japanese-inspired Pokémon RPG
// village"). Everything is drawn here in code, like the rest of the world: the road and its crossings, lanterns and
// street lights, benches, bicycles, planters, parasol tables, the shops and food stalls (each its own look, with its
// sign, noren curtains, posters and goods), the big screen, the eight houses, and what moves on top: the LED screens,
// the bunting over the sidewalk, the gate to Sakura Town and the lights at night. Used by static/wild.js.
(function (root) {
  // A 3×5 pixel font with the whole alphabet, digits and a few signs.
  const F = {
    A: '010101111101101', B: '110101110101110', C: '011100100100011', D: '110101101101110', E: '111100110100111', F: '111100110100100',
    G: '011100101101011', H: '101101111101101', I: '111010010010111', J: '001001001101010', K: '101101110101101', L: '100100100100111',
    M: '101111111101101', N: '110101101101101', O: '010101101101010', P: '110101110100100', Q: '010101101110011', R: '110101110101101',
    S: '011100010001110', T: '111010010010010', U: '101101101101111', V: '101101101101010', W: '101101111111101', X: '101101010101101',
    Y: '101101010010010', Z: '111001010100111', 0: '111101101101111', 1: '010110010010111', 2: '110001010100111', 3: '110001010001110',
    4: '101101111001001', 5: '111100110001110', 6: '011100110101010', 7: '111001010010010', 8: '010101010101010', 9: '010101011001110',
    ' ': '000000000000000', '.': '000000000000010', '!': '010010010000010', '-': '000000111000000', "'": '010010000000000', '¥': '101010111010010',
    '♥': '000101111111010', '>': '100010001010100', ':': '000010000010000',
  };
  F['É'] = F.E;
  function text(g, s, x, y, col, scale = 1) {
    const str = String(s).toUpperCase();
    const w = str.length * 4 - 1;
    let cx = Math.round(x - (w * scale) / 2);
    const top = Math.round(y - (5 * scale) / 2);
    g.fillStyle = col;
    for (const ch of str) {
      const bits = F[ch] || F[' '];
      for (let i = 0; i < 15; i++) if (bits[i] === '1') g.fillRect(cx + (i % 3) * scale, top + Math.floor(i / 3) * scale, scale, scale);
      if (ch === 'É') g.fillRect(cx + scale, top - 2 * scale, scale, scale);
      cx += 4 * scale;
    }
  }
  const textW = (s) => String(s).length * 4 - 1;

  // ------------------------------------------------------------ ground tiles
  function tile(code, px, r, v) {
    switch (code) {
      case 'A': // the road: dark asphalt, a few specks, a dashed line where its two lanes meet
        px(0, 0, '#5a5d66', 16, 16);
        for (let i = 0; i < 14; i++) px((r() * 16) | 0, (r() * 16) | 0, r() < 0.5 ? '#4e5159' : '#686b74');
        return true;
      case 'J': // a pedestrian crossing
        px(0, 0, '#5a5d66', 16, 16);
        for (let x = 1; x < 16; x += 5) px(x, 0, '#eef0f4', 3, 16);
        return true;
      case 'd': // a wooden patio deck
        px(0, 0, '#a8754a', 16, 16);
        for (let y = 0; y < 16; y += 4) { px(0, y, '#8a5d38', 16, 1); px(0, y + 1, '#b9875a', 16, 1); }
        px(v % 2 ? 5 : 11, 0, '#7a4f2e', 1, 16);
        return true;
    }
    return false;
  }
  // What lies under a prop (stone in the streets, grass in the park).
  function ground(m, x, y) {
    const seen = {};
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const c = m.t[y + dy] && m.t[y + dy][x + dx]; if ('GLPd'.includes(c)) seen[c] = (seen[c] || 0) + 1; }
    const best = Object.entries(seen).sort((a, b) => b[1] - a[1])[0];
    return best ? best[0] : 'L';
  }

  // ------------------------------------------------------------ props (things that stand)
  const PROP_OF = { l: 'lantern', i: 'streetlight', h: 'bench', k: 'bikes', o: 'planter', u: 'parasol' };
  const props = new Map();
  function prop(kind, v) {
    const key = kind + v; if (props.has(key)) return props.get(key);
    const c = document.createElement('canvas'); const g = c.getContext('2d');
    const px = (x, y, col, w = 1, hh = 1) => { g.fillStyle = col; g.fillRect(x, y, w, hh); };
    const shadow = (w) => { g.globalAlpha = 0.22; g.fillStyle = '#000'; g.beginPath(); g.ellipse(c.width / 2, c.height - 2, w, 2, 0, 0, 7); g.fill(); g.globalAlpha = 1; };
    if (kind === 'lantern') { // a wooden post with two red paper lanterns
      c.width = 16; c.height = 34; shadow(4);
      px(7, 6, '#5a3a22', 2, 27); px(7, 6, '#7a5232', 1, 27); px(3, 5, '#4a2e18', 10, 2);
      for (const lx of [2, 10]) { px(lx + 1, 7, '#2a1a10', 2, 1); px(lx, 8, '#c62f2f', 4, 7); px(lx, 9, '#e04848', 4, 1); px(lx, 12, '#e04848', 4, 1); px(lx + 1, 8, '#f07a6a', 1, 6); px(lx, 15, '#2a1a10', 4, 1); }
    } else if (kind === 'streetlight') {
      c.width = 16; c.height = 36; shadow(3);
      px(7, 4, '#3a3f4a', 2, 31); px(7, 4, '#5a606c', 1, 31); px(4, 2, '#2a2e38', 8, 3); px(5, 5, '#fff3c4', 6, 2); px(6, 33, '#2a2e38', 4, 2);
    } else if (kind === 'bench') {
      c.width = 16; c.height = 16;
      px(1, 4, '#7a4f2e', 14, 3); px(1, 4, '#9a6a40', 14, 1); px(1, 9, '#8a5d38', 14, 3); px(1, 9, '#b07c45', 14, 1); px(2, 12, '#3a3f4a', 2, 4); px(12, 12, '#3a3f4a', 2, 4);
    } else if (kind === 'bikes') {
      c.width = 16; c.height = 16;
      px(0, 13, '#8a8f9a', 16, 1);
      for (const [bx, col] of [[1, '#2f6fd1'], [8, '#e0393b']]) {
        g.strokeStyle = '#1c1f2b'; g.lineWidth = 1; g.beginPath(); g.arc(bx + 2, 11, 2.5, 0, 7); g.stroke(); g.beginPath(); g.arc(bx + 6, 11, 2.5, 0, 7); g.stroke();
        px(bx + 2, 8, col, 4, 1); px(bx + 3, 7, col, 1, 4); px(bx + 5, 6, '#1c1f2b', 2, 1);
      }
    } else if (kind === 'planter') {
      c.width = 16; c.height = 18;
      px(2, 9, '#7a4f2e', 12, 8); px(2, 9, '#9a6a40', 12, 2);
      const cols = [['#ff6b8a', '#ffd34d'], ['#c79cff', '#ffffff'], ['#ff8a3a', '#ffe08a']][v % 3];
      for (const [x, y, k] of [[4, 5, 0], [8, 3, 1], [11, 6, 0], [6, 7, 1], [10, 8, 0]]) { px(x - 1, y, '#3a8a3f', 3, 3); px(x, y, cols[k], 2, 2); }
    } else if (kind === 'parasol') {
      c.width = 24; c.height = 30;
      px(11, 10, '#e8e8f0', 2, 16); // pole
      g.fillStyle = v % 2 ? '#e0393b' : '#2f8a8a'; g.beginPath(); g.moveTo(1, 11); g.quadraticCurveTo(12, -3, 23, 11); g.fill();
      g.fillStyle = '#ffffff'; for (let i = 0; i < 3; i++) { g.beginPath(); g.moveTo(5 + i * 7, 10); g.lineTo(8 + i * 7, 4); g.lineTo(11 + i * 7, 10); g.fill(); }
      px(4, 20, '#cfc8ba', 16, 3); px(4, 20, '#efe9dc', 16, 1); px(8, 23, '#9aa3b5', 1, 5); px(15, 23, '#9aa3b5', 1, 5); px(7, 19, '#f2c94c', 3, 1); px(14, 19, '#e05a5c', 2, 1);
    }
    props.set(key, c); return c;
  }

  // ------------------------------------------------------------ shops, stalls, the big screen, houses
  const SHOP = {
    ramen: { wall: '#7a3a22', trim: '#4a2414', roof: '#3a3f55', roof2: '#555c7a', noren: '#1f2f6a', sign: '#f4e7c4', ink: '#b02a2a', style: 'trad' },
    pokegoods: { wall: '#f6f2ea', trim: '#e0393b', roof: '#e0393b', roof2: '#ff6a6a', noren: null, sign: '#ffd34d', ink: '#1c1f2b', style: 'modern', screen: true },
    boutique: { wall: '#f5d6e3', trim: '#c2577e', roof: '#7a3f5e', roof2: '#a85a82', noren: null, sign: '#ffffff', ink: '#c2577e', style: 'awning', awning: ['#c2577e', '#ffffff'] },
    konbini: { wall: '#ffffff', trim: '#2f9e5a', roof: '#dfe4ea', roof2: '#ffffff', noren: null, sign: '#2f9e5a', ink: '#ffffff', style: 'konbini', screen: true },
    gear: { wall: '#3a4a5e', trim: '#f2a93b', roof: '#2a3442', roof2: '#45566e', noren: null, sign: '#f2a93b', ink: '#1c1f2b', style: 'modern' },
    general: { wall: '#d9b98a', trim: '#6b4424', roof: '#5a6b3a', roof2: '#7a8f4e', noren: '#6b4424', sign: '#f4e7c4', ink: '#4a2e18', style: 'trad' },
    souvenir: { wall: '#e8d4a8', trim: '#a83a2a', roof: '#a83a2a', roof2: '#d0563f', noren: '#e0393b', sign: '#ffffff', ink: '#a83a2a', style: 'awning', awning: ['#e0393b', '#ffffff'] },
  };
  const STALL = {
    takoyaki: { roof: ['#e0393b', '#ffffff'], board: '#ffd34d', ink: '#1c1f2b', food: ['#c98a4a', '#7a4a22'], flag: '#e0393b' },
    sushi: { roof: ['#1f2f6a', '#ffffff'], board: '#ffffff', ink: '#1f2f6a', food: ['#ff8a6a', '#ffffff'], flag: '#1f2f6a' },
    taiyaki: { roof: ['#f2a93b', '#ffffff'], board: '#fff3c4', ink: '#7a4a22', food: ['#d99a4a', '#a8682e'], flag: '#f2a93b' },
    yakitori: { roof: ['#3a2a22', '#a83a2a'], board: '#f4e7c4', ink: '#a83a2a', food: ['#8a4a22', '#e0a050'], flag: '#a83a2a' },
    boba: { roof: ['#7fd1c7', '#ffffff'], board: '#ffffff', ink: '#2f8a8a', food: ['#c9a27a', '#3a2a22'], flag: '#7fd1c7' },
  };
  const HOUSE = {
    home1: { wall: '#8a5a32', wall2: '#a8743f', roof: '#3f4a63', roof2: '#5a6888', door: '#4a2e18', win: 'shoji', style: 'trad', fence: '#8a5d30' },
    home2: { wall: '#efe2c4', wall2: '#ffffff', roof: '#8a4a32', roof2: '#a85e40', door: '#5a3a22', win: 'glass', style: 'gable', garage: true },
    home3: { wall: '#b8a890', wall2: '#cfc2aa', roof: '#d0743f', roof2: '#e89a5a', door: '#6b4424', win: 'round', style: 'cottage' },
    home4: { wall: '#f2d27a', wall2: '#ffe7a8', roof: '#3a6fd1', roof2: '#5a8be0', door: '#7a3a22', win: 'glass', style: 'two' },
    home5: { wall: '#f4f4f4', wall2: '#ffffff', roof: '#cfd3da', roof2: '#e8ebf0', door: '#2a2e38', win: 'wide', style: 'flat' },
    home6: { wall: '#e8dcc4', wall2: '#f6efe0', roof: '#2f3a2f', roof2: '#4a5a4a', door: '#6b4424', win: 'shoji', style: 'trad', garden: true },
    home7: { wall: '#bfe0f0', wall2: '#e0f2fa', roof: '#c2577e', roof2: '#e07aa0', door: '#ffffff', win: 'glass', style: 'gable', picket: true },
    home8: { wall: '#9ad0a0', wall2: '#bfe8c4', roof: '#6b4424', roof2: '#8a5d38', door: '#3a2a22', win: 'glass', style: 'gable' },
  };
  const art = new Map();
  function isTown(kind) { return !!(SHOP[kind] || STALL[kind] || HOUSE[kind] || kind === 'billboard'); }
  function building(b) {
    const key = `${b.kind}|${b.w}|${b.h}|${b.house || ''}`; if (art.has(key)) return art.get(key);
    const W = b.w * 16, extra = STALL[b.kind] ? 10 : HOUSE[b.kind] && HOUSE[b.kind].style === 'two' ? 22 : 16, H = b.h * 16 + extra;
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    const g = c.getContext('2d');
    const px = (x, y, col, w = 1, hh = 1) => { g.fillStyle = col; g.fillRect(Math.round(x), Math.round(y), w, hh); };
    const doorX = b.door && b.door[0] >= 0 ? (b.door[0] - b.x) * 16 : -1;
    g.globalAlpha = 0.25; g.fillStyle = '#000'; g.fillRect(2, H - 3, W - 4, 3); g.globalAlpha = 1;
    if (SHOP[b.kind]) shopArt(g, px, b, SHOP[b.kind], W, H, doorX);
    else if (STALL[b.kind]) stallArt(g, px, b, STALL[b.kind], W, H);
    else if (HOUSE[b.kind]) houseArt(g, px, b, HOUSE[b.kind], W, H, doorX);
    else if (b.kind === 'billboard') {
      px(4, 6, '#2a2e38', 3, H - 8); px(W - 7, 6, '#2a2e38', 3, H - 8); // legs
      px(0, 0, '#1c1f2b', W, 34); px(1, 1, '#3a3f4a', W - 2, 32);
      b.screenRect = [3, 3, W - 6, 28];
      px(W / 2 - 14, H - 12, '#7a4f2e', 28, 4); text(g, 'PINEWOOD', W / 2, H - 10, '#f4e7c4');
    }
    art.set(key, c); return c;
  }
  function shopArt(g, px, b, s, W, H, doorX) {
    const top = 16; // the roof rises above the first row
    // Walls.
    px(0, top, s.wall, W, H - top - 3); px(0, H - 5, s.trim, W, 2);
    // Roof by style.
    if (s.style === 'trad') { // a tiled Japanese roof with a curved edge
      px(-2, top - 10, s.roof, W + 4, 12); for (let x = 0; x < W; x += 4) px(x, top - 10, s.roof2, 2, 12); px(-2, top + 1, '#2a2e38', W + 4, 2);
      px(0, top - 12, s.roof2, W, 2); px(0, top - 12, s.roof, 2, 4); px(W - 2, top - 12, s.roof, 2, 4);
    } else if (s.style === 'awning') {
      px(0, top - 6, s.roof, W, 6); for (let x = 0; x < W; x += 8) px(x, top + 6, s.awning[0], 4, 6), px(x + 4, top + 6, s.awning[1], 4, 6);
      px(0, top + 12, s.awning[0], W, 1);
    } else if (s.style === 'konbini') {
      px(0, top - 6, s.roof, W, 6); px(0, top - 1, s.trim, W, 3); px(0, top + 2, '#f2a93b', W, 1); px(0, top + 3, '#3a6fd1', W, 1);
    } else { px(0, top - 6, s.roof, W, 7); px(0, top - 6, s.roof2, W, 2); }
    // The sign board.
    const sw = Math.min(W - 6, textW(b.sign || '') + 8);
    px(W / 2 - sw / 2 - 1, top + 1, '#2a1a10', sw + 2, 11); px(W / 2 - sw / 2, top + 2, s.sign, sw, 9);
    text(g, b.sign || '', W / 2, top + 6.5, s.ink);
    // Shop windows with goods, posters, the door.
    const wy = top + (s.screen ? 26 : 16);
    for (let x = 4; x < W - 4; x += 16) {
      if (doorX >= 0 && x + 12 > doorX && x < doorX + 16) continue;
      px(x, wy, '#2a2e38', 12, 14); px(x + 1, wy + 1, '#9fd8ff', 10, 12); px(x + 2, wy + 2, 'rgba(255,255,255,.6)', 3, 1);
      const goods = ['#e0393b', '#ffd34d', '#2f6fd1', '#2f9e5a', '#f07aa8', '#ffffff'];
      for (let i = 0; i < 3; i++) px(x + 2 + i * 3, wy + 8, goods[(x / 16 + i + b.x) % goods.length], 2, 3);
      px(x + 1, wy + 11, '#7a4f2e', 10, 2);
    }
    if ((b.x + b.w) % 2 === 0) { // a poster on the wall
      const pxx = W - 12; px(pxx, wy - 1, '#ffffff', 8, 10); px(pxx + 1, wy, '#3a6fd1', 6, 4); px(pxx + 2, wy + 5, '#e0393b', 4, 1); px(pxx + 2, wy + 7, '#2a2e38', 4, 1);
    }
    if (doorX >= 0) {
      px(doorX + 1, H - 21, '#2a1a10', 14, 18); px(doorX + 2, H - 20, s.style === 'konbini' ? '#9fd8ff' : '#6b4424', 12, 17);
      if (s.style === 'konbini') px(doorX + 7, H - 20, '#2a2e38', 1, 17);
      if (s.noren) { // noren curtains over the door
        px(doorX, H - 22, s.noren, 16, 7); px(doorX + 5, H - 22, '#00000033', 1, 7); px(doorX + 10, H - 22, '#00000033', 1, 7);
        g.fillStyle = '#ffffff'; g.beginPath(); g.arc(doorX + 8, H - 19, 2, 0, 7); g.fill();
      }
    }
    // Where the LED screen sits (drawn live by `overlay`).
    if (s.screen) b.screenRect = [4, top + 14, W - 8, 9];
  }
  function stallArt(g, px, b, s, W, H) {
    // The awning on four posts, the vendor visible between it and the counter, the counter with food on it.
    const top = 0;
    px(1, top + 6, '#6b4424', 2, H - 8); px(W - 3, top + 6, '#6b4424', 2, H - 8);
    for (let x = 0; x < W; x += 6) { px(x, top, s.roof[0], 3, 7); px(x + 3, top, s.roof[1], 3, 7); }
    px(0, top + 7, s.roof[0], W, 1);
    // Its sign on the awning.
    const sw = Math.min(W - 2, textW(b.sign || '') + 4);
    px(W / 2 - sw / 2, top + 1, s.board, sw, 6); text(g, b.sign || '', W / 2, top + 4, s.ink);
    // The counter (front), with the food.
    const cy = H - 15;
    px(0, cy, '#7a4f2e', W, 12); px(0, cy, '#b07c45', W, 2); px(0, cy + 10, '#4a2e18', W, 2);
    for (let x = 4; x < W - 4; x += 5) { px(x, cy - 2, s.food[0], 3, 2); px(x + 1, cy - 3, s.food[1], 1, 1); }
    // A nobori flag at the side.
    px(1, top + 8, s.flag, 2, 8); px(1, top + 8, '#ffffff55', 2, 1);
  }
  function houseArt(g, px, b, s, W, H, doorX) {
    const top = H - 48 - 3; // walls take the bottom 48 px (3 tiles)
    const wallTop = s.style === 'two' ? top - 6 : top + 6;
    px(0, wallTop, s.wall, W, H - wallTop - 3); px(0, wallTop, s.wall2, W, 2);
    // Roofs.
    if (s.style === 'trad') {
      px(-2, wallTop - 14, s.roof, W + 4, 15); for (let x = 0; x < W; x += 4) px(x, wallTop - 14, s.roof2, 2, 15);
      px(-2, wallTop - 16, s.roof2, W + 4, 2); px(-2, wallTop, '#2a2e38', W + 4, 2);
      for (let x = 2; x < W; x += 10) px(x, wallTop + 2, '#5a3a22', 2, H - wallTop - 6); // wooden pillars
    } else if (s.style === 'gable' || s.style === 'two') {
      g.fillStyle = s.roof; g.beginPath(); g.moveTo(-3, wallTop + 2); g.lineTo(W / 2, wallTop - 18); g.lineTo(W + 3, wallTop + 2); g.fill();
      g.fillStyle = s.roof2; g.beginPath(); g.moveTo(W / 2, wallTop - 18); g.lineTo(W + 3, wallTop + 2); g.lineTo(W / 2 + 4, wallTop + 2); g.fill();
      px(W - 10, wallTop - 14, '#8a8f9a', 4, 8); // chimney
    } else if (s.style === 'cottage') {
      g.fillStyle = s.roof; g.beginPath(); g.moveTo(-2, wallTop + 3); g.quadraticCurveTo(W / 2, wallTop - 26, W + 2, wallTop + 3); g.fill();
      for (let i = 0; i < 6; i++) px(4 + i * (W - 8) / 6, wallTop - 6 + Math.abs(i - 2.5) * 2, s.roof2, 4, 2);
      for (let i = 0; i < 6; i++) px((i * 13) % (W - 4), wallTop + 8 + (i % 3) * 10, '#9a8c74', 4, 2); // stones
    } else if (s.style === 'flat') {
      px(-1, wallTop - 4, s.roof, W + 2, 5); px(-1, wallTop - 4, s.roof2, W + 2, 1); px(W - 16, wallTop - 8, '#9aa3b5', 12, 4); // solar
    }
    if (s.style === 'two') { // second floor windows and a balcony line
      for (let x = 6; x < W - 10; x += 14) { px(x, wallTop + 4, '#2a2e38', 9, 8); px(x + 1, wallTop + 5, '#9fd8ff', 7, 6); }
      px(0, wallTop + 15, s.wall2, W, 2);
    }
    // Windows by kind.
    const wy = H - 32;
    for (let x = 4; x < W - 8; x += 14) {
      if (doorX >= 0 && x + 12 > doorX && x < doorX + 16) continue;
      if (s.win === 'shoji') { px(x, wy, '#4a2e18', 11, 11); px(x + 1, wy + 1, '#f6efe0', 9, 9); px(x + 5, wy + 1, '#4a2e18', 1, 9); px(x + 1, wy + 5, '#4a2e18', 9, 1); }
      else if (s.win === 'round') { g.fillStyle = '#4a2e18'; g.beginPath(); g.arc(x + 6, wy + 6, 5, 0, 7); g.fill(); g.fillStyle = '#9fd8ff'; g.beginPath(); g.arc(x + 6, wy + 6, 4, 0, 7); g.fill(); px(x + 6, wy + 2, '#4a2e18', 1, 8); }
      else if (s.win === 'wide') { px(x - 2, wy - 2, '#2a2e38', 14, 14); px(x - 1, wy - 1, '#bfe4ff', 12, 12); px(x, wy, 'rgba(255,255,255,.7)', 4, 1); }
      else { px(x, wy, '#ffffff', 11, 11); px(x + 1, wy + 1, '#9fd8ff', 9, 9); px(x + 5, wy + 1, '#ffffff', 1, 9); px(x + 1, wy + 5, '#ffffff', 9, 1); px(x - 1, wy + 11, '#7a4f2e', 13, 2); px(x, wy + 9, '#ff6b8a', 2, 2); px(x + 7, wy + 9, '#ffd34d', 2, 2); }
    }
    if (s.garage) { const gx = W - 22; px(gx, H - 25, '#8a8f9a', 18, 22); for (let y = H - 23; y < H - 4; y += 3) px(gx + 1, y, '#a8adb8', 16, 1); }
    if (doorX >= 0) { px(doorX + 3, H - 22, '#2a1a10', 10, 19); px(doorX + 4, H - 21, s.door, 8, 18); px(doorX + 10, H - 12, '#f2c94c', 1, 2); px(doorX + 2, H - 4, '#9aa3b5', 12, 2); }
    if (s.garden) { px(1, H - 8, '#3a8a3f', 8, 5); px(3, H - 10, '#4ea34e', 4, 3); px(W - 9, H - 8, '#3a8a3f', 8, 5); px(W - 7, H - 11, '#e8467a', 2, 2); }
    // The house number.
    if (b.house) { px(doorX >= 0 ? doorX - 9 : 4, H - 24, '#2a2e38', 9, 9); px(doorX >= 0 ? doorX - 8 : 5, H - 23, '#ffffff', 7, 7); text(g, String(b.house), (doorX >= 0 ? doorX - 8 : 5) + 3.5, H - 19.5, '#1c1f2b'); }
  }

  // ------------------------------------------------------------ what moves: screens, bunting, the gate, lights
  const ADS = [
    { bg: '#1c3a8a', fg: '#ffd34d', text: 'WILD ADVENTURES' },
    { bg: '#e0393b', fg: '#ffffff', text: 'RAMEN 300¥' },
    { bg: '#2f9e5a', fg: '#ffffff', text: 'OPEN 24 HOURS' },
    { bg: '#1c1f2b', fg: '#7fd1c7', text: 'WELCOME TO PINEWOOD' },
    { bg: '#f2a93b', fg: '#1c1f2b', text: 'TAKOYAKI ♥' },
    { bg: '#ffffff', fg: '#e0393b', mon: true },
    { bg: '#3a1f6a', fg: '#ffd34d', text: 'CATCH THEM ALL' },
  ];
  const STARS = [25, 133, 39, 52, 1, 4, 7, 172, 175, 300];
  function screen(g, x, y, w, h, now, seed, monIcon) {
    const i = Math.floor((now / 4000 + seed) % ADS.length), ad = ADS[i];
    g.fillStyle = '#0c0e14'; g.fillRect(x - 1, y - 1, w + 2, h + 2);
    g.fillStyle = ad.bg; g.fillRect(x, y, w, h);
    g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip();
    if (ad.mon && monIcon) {
      const im = monIcon(STARS[Math.floor(now / 4000 + seed) % STARS.length]);
      if (im.complete && im.naturalWidth) g.drawImage(im, Math.round(x + w / 2 - im.naturalWidth / 2), Math.round(y + h - im.naturalHeight + 4));
    } else {
      const tw = textW(ad.text);
      if (tw > w - 4) { const off = (now / 40) % (tw + w); text(g, ad.text, x + w - off + tw / 2, y + h / 2, ad.fg); }
      else text(g, ad.text, x + w / 2, y + h / 2, ad.fg);
    }
    // Scan lines and a flicker of light.
    g.fillStyle = 'rgba(0,0,0,.18)'; for (let yy = y; yy < y + h; yy += 2) g.fillRect(x, yy, w, 1);
    if (Math.floor(now / 90) % 37 === 0) { g.fillStyle = 'rgba(255,255,255,.18)'; g.fillRect(x, y, w, h); }
    g.restore();
  }
  // Draws the moving parts. `m` the map, the camera offset, the time; hooks for Pokémon icons.
  function overlay(g, m, ox, oy, now, vw, vh, hooks) {
    const T = 16;
    for (const b of m.buildings) {
      if (!b.screenRect) { if (isTown(b.kind)) building(b); if (!b.screenRect) continue; }
      const a = building(b);
      const bx = b.x * T - ox, by = (b.y + b.h) * T - oy - a.height;
      if (bx > vw || by > vh || bx + a.width < 0 || by + a.height < 0) continue;
      const [sx, sy, sw, sh] = b.screenRect;
      screen(g, bx + sx, by + sy, sw, sh, now, b.x, hooks.monIcon);
    }
    // Bunting along the north sidewalk, from lantern to lantern.
    const posts = [];
    for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) if (m.t[y][x] === 'l' && m.z[y][x] === 'village' && y < 46) posts.push([x, y]);
    posts.sort((a, b) => a[1] - b[1] || a[0] - b[0]);
    const cols = ['#e0393b', '#ffd34d', '#2f6fd1', '#2f9e5a', '#f07aa8'];
    for (let k = 1; k < posts.length; k++) {
      const [x0, y0] = posts[k - 1], [x1, y1] = posts[k];
      if (y0 !== y1 || x1 - x0 > 8) continue;
      const ax = x0 * T + 8 - ox, bx2 = x1 * T + 8 - ox, yy = y0 * T - 20 - oy;
      if (bx2 < -20 || ax > vw + 20 || yy < -30 || yy > vh) continue;
      g.strokeStyle = '#2a1a10'; g.lineWidth = 1; g.beginPath(); g.moveTo(ax, yy); g.quadraticCurveTo((ax + bx2) / 2, yy + 8, bx2, yy); g.stroke();
      const n = Math.max(2, Math.floor((bx2 - ax) / 6));
      for (let i = 1; i < n; i++) {
        const t = i / n, fx = ax + (bx2 - ax) * t, fy = yy + 2 * t * (1 - t) * 8;
        const sway = Math.sin(now / 400 + i) * 0.8;
        g.fillStyle = cols[(i + x0) % cols.length]; g.beginPath(); g.moveTo(fx - 2, fy); g.lineTo(fx + 2, fy); g.lineTo(fx + sway, fy + 5); g.fill();
      }
    }
    // Each house's mailbox (beside its gate).
    for (const hs of m.houses || []) {
      const x = hs.mailbox[0] * T - ox, y = hs.mailbox[1] * T - oy;
      if (x < -20 || y < -30 || x > vw + 20 || y > vh + 20) continue;
      g.fillStyle = '#5a3a22'; g.fillRect(x + 7, y - 2, 2, 14);
      g.fillStyle = '#2a2e38'; g.fillRect(x + 3, y - 8, 10, 7); g.fillStyle = '#3a6fd1'; g.fillRect(x + 4, y - 7, 8, 5); g.fillStyle = '#e0393b'; g.fillRect(x + 12, y - 10, 1, 4); g.fillRect(x + 12, y - 10, 2, 2);
    }
    // The gate to Sakura Town: two posts (their tiles), a beam and a plaque between them.
    if (m.gate) {
      const gx = m.gate.x * T - ox, y1 = m.gate.y1 * T - oy - 18, y2 = (m.gate.y2 + 1) * T - oy;
      if (gx > -40 && gx < vw + 40) {
        g.fillStyle = '#a8302a'; g.fillRect(gx + 5, y1 - 6, 6, y2 - y1 + 6); // the beam across the road, seen from above
        g.fillStyle = '#c94a3a'; g.fillRect(gx + 6, y1 - 6, 2, y2 - y1 + 6);
        g.fillStyle = '#2a1a10'; g.fillRect(gx + 2, y1 - 9, 12, 4); g.fillRect(gx + 2, y2 - 4, 12, 4);
        const my = y1 - 24;
        g.fillStyle = '#2a1a10'; g.fillRect(gx - 14, my - 1, 44, 13); g.fillStyle = '#f4e7c4'; g.fillRect(gx - 13, my, 42, 11);
        text(g, 'SAKURA', gx + 8, my + 3, '#a8302a'); text(g, 'TOWN >', gx + 8, my + 8.5, '#a8302a');
      }
    }
  }
  // Points of light at night (street lights and lanterns), in map pixels.
  function lights(m) {
    if (m._lights) return m._lights;
    const out = [];
    for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) { const c = m.t[y][x]; if (c === 'i') out.push([x * 16 + 8, y * 16 - 14, '255,236,170', 46]); else if (c === 'l') out.push([x * 16 + 8, y * 16 - 4, '255,120,90', 26]); }
    m._lights = out; return out;
  }

  root.WATown = { tile, ground, prop, PROP_OF, isTown, building, overlay, lights, text };
})(typeof window !== 'undefined' ? window : globalThis);
