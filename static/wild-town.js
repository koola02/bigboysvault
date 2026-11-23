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
    '♥': '000101111111010', '>': '100010001010100', ':': '000010000010000', '/': '001001010100100', '&': '010101010101011',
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
      case 'x': { // a bamboo fence round a house's yard (on grass)
        px(0, 0, '#79c653', 16, 16); for (let i = 0; i < 12; i++) px((r() * 16) | 0, (r() * 16) | 0, r() < 0.5 ? '#68b447' : '#8fd768');
        for (const x of [1, 5, 9, 13]) { px(x, 2, '#c9b25a', 3, 13); px(x, 2, '#e6d384', 1, 13); px(x, 6, '#8f7a32', 3, 1); px(x, 11, '#8f7a32', 3, 1); px(x, 2, '#a8923f', 3, 1); }
        px(0, 7, '#5a4a22', 16, 1); px(0, 12, '#5a4a22', 16, 1);
        return true;
      }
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
    } else if (kind === 'sakura') {
      // A cherry tree in bloom: a dark trunk and a round pink crown.
      c.width = 24; c.height = 34; shadow(8);
      const circ = (x, y, rr, col) => { g.fillStyle = col; g.beginPath(); g.arc(x, y, rr, 0, Math.PI * 2); g.fill(); };
      px(10, 18, '#4a2e22', 4, 14); px(10, 18, '#6b4434', 1, 14); px(7, 20, '#4a2e22', 3, 2); px(14, 21, '#4a2e22', 3, 2);
      circ(12, 13, 11, '#d9789a'); circ(12, 12, 10.2, v % 2 ? '#f4a6c0' : '#f7b6cc'); circ(8, 9, 5, '#fbd0de'); circ(16, 15, 4.5, '#ef94b2');
      circ(7, 8, 1.8, '#ffe8f0'); circ(14, 6, 1.4, '#ffe8f0'); circ(18, 11, 1.2, '#ffffff');
      for (const [x, y] of [[4, 14], [19, 8], [11, 19], [6, 18], [20, 17]]) px(x, y, '#ffd6e4', 1, 1);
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
    // Cinderpeak's open market (release 15b; the owner: "open stores - such as minerals shops"): crystals, ores,
    // fossils and fire charms laid out on the counters.
    minerals: { roof: ['#3a2426', '#ff9a3a'], board: '#2a1a10', ink: '#ffd27a', food: ['#b07cff', '#5ee0d0'], flag: '#ff9a3a' },
    ores: { roof: ['#2a2426', '#8a8f9a'], board: '#e8e2d0', ink: '#3a2426', food: ['#8a8f9a', '#d0a040'], flag: '#8a8f9a' },
    fossils: { roof: ['#5a4a3a', '#e8d8b0'], board: '#f4e7c4', ink: '#5a3a22', food: ['#e8d8b0', '#a8906a'], flag: '#c9a46a' },
    charms: { roof: ['#7a1a1a', '#ff7a2a'], board: '#ffd27a', ink: '#7a1a1a', food: ['#ff7a2a', '#ffd27a'], flag: '#c8461a' },
  };
  // Pinewood's houses (the owner, 21 Nov 2026: "Make them all japanese inspired, align with the game designs"): one
  // family of Japanese homes in one palette (dark tiled roofs, cream plaster, dark timber, lattice windows, sliding
  // doors with a noren), each told apart by its roof, colours and garden.
  const HOUSE = {
    home1: { roof: '#3f4a63', roof2: '#56637f', wall: '#f1ebdd', timber: '#4a2e18', noren: '#1f2f6a', kind: 'hip', win: 'shoji' },
    home2: { roof: '#2f3b38', roof2: '#46554f', wall: '#efe6d2', timber: '#3a2616', noren: '#a8302a', kind: 'gable', win: 'koshi' },
    home3: { roof: '#6a5236', roof2: '#86683f', wall: '#d6b98a', timber: '#5a3a22', noren: '#2f6a3a', kind: 'thatch', win: 'koshi' },
    home4: { roof: '#3f4a63', roof2: '#56637f', wall: '#f1ebdd', timber: '#3a2616', noren: '#5a2a6a', kind: 'two', win: 'shoji' },
    home5: { roof: '#2a2e38', roof2: '#3d4350', wall: '#e9e3d5', timber: '#2f2a26', noren: '#3a3f4a', kind: 'modern', win: 'slat' },
    home6: { roof: '#2f3b38', roof2: '#46554f', wall: '#f1ebdd', timber: '#4a2e18', noren: '#2f6a3a', kind: 'hip', win: 'shoji', garden: true },
    home7: { roof: '#55404c', roof2: '#6e5462', wall: '#efe6d2', timber: '#3a2616', noren: '#c2577e', kind: 'gable', win: 'shoji' },
    home8: { roof: '#4a3a32', roof2: '#65503f', wall: '#e2c99c', timber: '#4a2e18', noren: '#a8302a', kind: 'hip', win: 'koshi', engawa: true },
  };
  const art = new Map();
  const CIVIC = {
    center: { roof: '#9e2f33', roof2: '#c8474a', sign: 'POKEMON CENTER', signCol: '#ffb3b3', door: '#9fdcff' },
    mart: { roof: '#2f4f9e', roof2: '#4a6fc8', sign: 'POKEMART', signCol: '#a9cbff', door: '#9fdcff' },
    training: { roof: '#2f6a3a', roof2: '#4a9a55', sign: 'TRAINING CENTER', signCol: '#a8f0a0', door: '#9fdcff', tall: true },
    house: { roof: '#5a4636', roof2: '#7a6048', sign: '', door: '#c9a46a', home: true },
    house2: { roof: '#3f4a63', roof2: '#56637f', sign: '', door: '#c9a46a', home: true },
    house3: { roof: '#2f5a4a', roof2: '#46806a', sign: '', door: '#c9a46a', home: true },
    house4: { roof: '#7a3a2a', roof2: '#a8503a', sign: '', door: '#c9a46a', home: true },
    // The Azure Coast's beach houses on Seaside Lane (release 17f): sea-bright roofs.
    beach1: { roof: '#1f7f8a', roof2: '#2fa6b3', sign: '', door: '#f4e3b0', home: true },
    beach2: { roof: '#c4583e', roof2: '#e8775a', sign: '', door: '#f4e3b0', home: true },
    beach3: { roof: '#3c8f7a', roof2: '#5fc0a5', sign: '', door: '#f4e3b0', home: true },
    beach4: { roof: '#b8913f', roof2: '#e0b75a', sign: '', door: '#f4e3b0', home: true },
    // The Frostveil Tundra's chalets on Chalet Row (release 20c): deep alpine roofs (the snow lies on them by itself).
    modern1: { roof: '#e8e8ec', roof2: '#ffffff', sign: '', door: '#3a3a44', home: true },
    modern2: { roof: '#2a2a33', roof2: '#3a3a44', sign: '', door: '#c0a070', home: true },
    modern3: { roof: '#5a6a7a', roof2: '#7a8a9a', sign: '', door: '#3a3a44', home: true },
    modern4: { roof: '#3a5a4a', roof2: '#4f7a6a', sign: '', door: '#3a3a44', home: true },
    swamp1: { roof: '#3a4a3a', roof2: '#4f6a4a', sign: '', door: '#8a6a4a', home: true },
    swamp2: { roof: '#4a3e34', roof2: '#6a5646', sign: '', door: '#8a6a4a', home: true },
    swamp3: { roof: '#2f3a44', roof2: '#46566a', sign: '', door: '#8a6a4a', home: true },
    swamp4: { roof: '#4a3a4a', roof2: '#6a506a', sign: '', door: '#8a6a4a', home: true },
    swamphome1: { roof: '#3a5a3a', roof2: '#4f7a4a', sign: '', door: '#c0a070', home: true },
    swamphome2: { roof: '#5a4a6a', roof2: '#7a6a8a', sign: '', door: '#c0a070', home: true },
    swamphome3: { roof: '#6a4a2a', roof2: '#8a6a3a', sign: '', door: '#c0a070', home: true },
    swamphome4: { roof: '#2f4a5a', roof2: '#46667a', sign: '', door: '#c0a070', home: true },
    chalet1: { roof: '#7a2a2a', roof2: '#a83a3a', sign: '', door: '#e0b77a', home: true },
    chalet2: { roof: '#2f4f6a', roof2: '#4f7a9e', sign: '', door: '#e0b77a', home: true },
    chalet3: { roof: '#3a5a2a', roof2: '#5a8a3e', sign: '', door: '#e0b77a', home: true },
    chalet4: { roof: '#5a3a6a', roof2: '#8a5aa0', sign: '', door: '#e0b77a', home: true },
  };
  // Stores in the Research Lab's look (the owner, 21 Nov 2026: "identifiable base on the store or shop offers like
  // icecream logo on the ice cream shop"): cream plaster and dark timber, a slate roof in the store's colour, its sign,
  // a big logo of what it sells on the roof, and its goods in the windows. Pinewood's shopping street and the stores of
  // Cinderpeak Town, Azureport City and Seabreeze Village.
  const STORE = {
    ramen: { roof: '#7a2a22', roof2: '#a8402f', sign: 'RAMEN', ink: '#ffd9a0', logo: 'ramen', goods: ['#f2c94c', '#c0392b'] },
    pokegoods: { roof: '#b8282c', roof2: '#e0393b', sign: 'POKE GOODS', ink: '#ffd34d', logo: 'ball', goods: ['#e0393b', '#ffffff', '#f2c94c'] },
    boutique: { roof: '#7a3f5e', roof2: '#a85a82', sign: 'BOUTIQUE', ink: '#ffc2e0', logo: 'dress', goods: ['#e86aa0', '#7fd1c7', '#ffffff'] },
    konbini: { roof: '#1f7a46', roof2: '#2f9e5a', sign: 'KONBINI 24', ink: '#b8f0c8', logo: 'onigiri', goods: ['#ffffff', '#2f9e5a', '#f2a93b'] },
    gear: { roof: '#2a3442', roof2: '#45566e', sign: 'GEAR', ink: '#ffc870', logo: 'bag', goods: ['#f2a93b', '#3a6fd1', '#c0392b'] },
    general: { roof: '#5a6b3a', roof2: '#7a8f4e', sign: 'GOODS', ink: '#e8f0b0', logo: 'basket', goods: ['#c9a46a', '#5fb35a', '#e0393b'] },
    souvenir: { roof: '#a83a2a', roof2: '#d0563f', sign: 'GIFTS', ink: '#ffe0b0', logo: 'gift', goods: ['#e0393b', '#f2c94c', '#3a6fd1'] },
    // Release 20f: more shops for the tundra (Snowcrest's square, Pinehollow, Hoshiyuki Village).
    store_knits: { roof: '#8a2a4a', roof2: '#b0406a', sign: 'KNITS', ink: '#ffe0ec', logo: 'dress', goods: ['#e0393b', '#ffffff', '#3a6fd1'] },
    store_gear: { roof: '#3a4a2a', roof2: '#5a7a3e', sign: 'GEAR', ink: '#e0ffd0', logo: 'bag', goods: ['#ffd34d', '#2f6fd1', '#e0393b'] },
    store_bakery: { roof: '#9a6a2e', roof2: '#c8903f', sign: 'BAKERY', ink: '#fff0c0', logo: 'basket', goods: ['#c8903f', '#f4e3b0', '#8a5a2a'] },
    store_ramen: { roof: '#2a2a33', roof2: '#4a3a3a', sign: 'RAMEN', ink: '#ffe08a', logo: 'ramen', goods: ['#f4e3b0', '#e0393b', '#3a2a20'] },
    store_dango: { roof: '#6a3a4a', roof2: '#8a5060', sign: 'DANGO', ink: '#ffd0e0', logo: 'skewer', goods: ['#f8c0d0', '#ffffff', '#8ac06a'] },
    store_tea: { roof: '#2f4a3a', roof2: '#46705a', sign: 'TEA', ink: '#e0ffe8', logo: 'leaf', goods: ['#5a8a3e', '#c8b080', '#2f4a3a'] },
    store_souvenir: { roof: '#7a2a2a', roof2: '#a83a3a', sign: 'GIFTS', ink: '#ffe0c0', logo: 'gift', goods: ['#e0393b', '#ffd34d', '#ffffff'] },
    // Release 21a: Duskmire's shops and houses (mossy roofs).
    // Release 22a: Voltaris City's shops.
    store_cafe: { roof: '#3a2a22', roof2: '#5a4032', sign: 'CAFE', ink: '#ffe0c0', logo: 'onigiri', goods: ['#8a5a3a', '#f4e3b0', '#ffffff'] },
    store_bubbletea: { roof: '#d86aa0', roof2: '#f29ac4', sign: 'BOBA', ink: '#ffe0f0', logo: 'icecream', goods: ['#c8a080', '#f4c0d0', '#2a2a2a'] },
    store_tech: { roof: '#1f2f4a', roof2: '#2f4f7a', sign: 'TECH', ink: '#9fe0ff', logo: 'tools', goods: ['#2a2a33', '#5fc8ff', '#e0e0e0'] },
    store_fashion: { roof: '#2a2a33', roof2: '#4a4a5a', sign: 'FASHION', ink: '#ffffff', logo: 'dress', goods: ['#e05a9a', '#ffffff', '#2a2a33'] },
    store_potions: { roof: '#3a2a4a', roof2: '#5a3a6a', sign: 'POTIONS', ink: '#e0c8ff', logo: 'gem', goods: ['#7fffd4', '#c86ae0', '#e0e080'] },
    store_candles: { roof: '#4a3a2a', roof2: '#6a503a', sign: 'CANDLES', ink: '#ffe0a0', logo: 'gift', goods: ['#f4e3b0', '#e0393b', '#ffd27a'] },
    store_bait: { roof: '#2a4a3a', roof2: '#3a6a50', sign: 'BAIT', ink: '#d0ffe0', logo: 'fish', goods: ['#8ac06a', '#c0c0a0', '#5a8aa0'] },
    store_antiques: { roof: '#3a3030', roof2: '#5a4848', sign: 'ANTIQUES', ink: '#f0d8c0', logo: 'gem', goods: ['#c0a060', '#8a6a4a', '#d0d0d0'] },
    store_ski: { roof: '#1f5a7a', roof2: '#2f7fa8', sign: 'SKI RENTAL', ink: '#e0f4ff', logo: 'tools', goods: ['#e0393b', '#ffd34d', '#3a6fd1'] }, // Snowcrest (release 20e)
    store_cocoa: { roof: '#6b3a1f', roof2: '#9a5a2e', sign: 'HOT COCOA', ink: '#ffe0c0', logo: 'ramen', goods: ['#6b3a1f', '#f4f4f4', '#e0393b'] }, // Snowcrest (release 20c)
    store_icecream: { roof: '#d86aa0', roof2: '#f29ac4', sign: 'ICE CREAM', ink: '#ffe0f0', logo: 'icecream', goods: ['#ffd9e8', '#f2e2c4', '#8a5d38'] },
    store_sushi: { roof: '#1f2f6a', roof2: '#3a4f9e', sign: 'SUSHI', ink: '#cfe0ff', logo: 'sushi', goods: ['#ff8a6a', '#ffffff'] },
    store_takoyaki: { roof: '#c0392b', roof2: '#e0573f', sign: 'TAKOYAKI', ink: '#ffe08a', logo: 'takoyaki', goods: ['#c98a4a', '#7a4a22'] },
    store_taiyaki: { roof: '#c87a1a', roof2: '#f2a93b', sign: 'TAIYAKI', ink: '#fff0c0', logo: 'taiyaki', goods: ['#d99a4a', '#a8682e'] },
    store_grill: { roof: '#3a2a22', roof2: '#5a4032', sign: 'GRILL', ink: '#ffb070', logo: 'skewer', goods: ['#8a4a22', '#e0a050'] },
    store_fish: { roof: '#1f5a7a', roof2: '#2f7fa8', sign: 'FRESH FISH', ink: '#bfe9ff', logo: 'fish', goods: ['#9fb8c8', '#ff8a6a'] },
    store_squid: { roof: '#6a3a6a', roof2: '#8a508a', sign: 'SQUID', ink: '#f0c8f0', logo: 'squid', goods: ['#f0d0b0', '#c06a3a'] },
    store_forge: { roof: '#2a2426', roof2: '#4a4044', sign: 'FORGE', ink: '#ffb070', logo: 'hammer', goods: ['#8a8f9a', '#ff7a2a', '#3a3337'] },
    store_gems: { roof: '#4a2a6a', roof2: '#6a3ab8', sign: 'GEMS', ink: '#e2ccff', logo: 'gem', goods: ['#b07cff', '#5ee0d0', '#ff6a8a'] },
    // Release 19b: the Poké Tool Shops (Pinewood's Victory Row, Cinderpeak, Azureport).
    // Release 19d: the gyms, each in its Hearth's colours.
    gym_root: { roof: '#2f5a2a', roof2: '#4a8a3a', sign: 'ROOTWOOD GYM', ink: '#d8f0a0', logo: 'leaf', goods: ['#5fb35a', '#c9a46a', '#e0393b'] },
    gym_forge: { roof: '#3a2426', roof2: '#7a3a22', sign: 'CINDERFORGE GYM', ink: '#ffb070', logo: 'hammer', goods: ['#ff7a2a', '#8a8f9a', '#f2c94c'] },
    gym_tide: { roof: '#1f5a7a', roof2: '#2fa6b3', sign: 'TIDECALL GYM', ink: '#bfe9ff', logo: 'wave', goods: ['#6cb8ff', '#ffffff', '#2fa6b3'] },
    // Release 19e: the battle arenas.
    arena_green: { roof: '#6a5a1a', roof2: '#c8a83a', sign: 'GREENFIRE ARENA', ink: '#fff3a0', logo: 'ball', goods: ['#e0393b', '#f2c94c', '#5fb35a'] },
    arena_cinder: { roof: '#4a1a12', roof2: '#a8402f', sign: 'CINDER RING', ink: '#ffd27a', logo: 'ball', goods: ['#ff7a2a', '#f2c94c', '#8a8f9a'] },
    arena_tide: { roof: '#1a3a6a', roof2: '#3a6fd1', sign: 'TIDEBREAK ARENA', ink: '#cfe0ff', logo: 'ball', goods: ['#6cb8ff', '#f2c94c', '#ffffff'] },
    toolshop: { roof: '#2f3f6e', roof2: '#4a62a8', sign: 'POKE TOOLS', ink: '#ffd86a', logo: 'tools', goods: ['#f2c94c', '#6cb8ff', '#e0393b'] },
    // Release 23a: the Far Hearths' gyms and Regions 4 to 6's arenas.
    gym_rime: { roof: '#2a4a7a', roof2: '#9fc8f0', sign: 'RIMEHOLD GYM', ink: '#e8f6ff', logo: 'flake', goods: ['#bfe9ff', '#ffffff', '#3a6fd1'] },
    gym_gloam: { roof: '#2a2433', roof2: '#5a4a7a', sign: 'GLOAMHALL GYM', ink: '#c9b8ff', logo: 'wisp', goods: ['#a8c8ff', '#6a5acd', '#3a2a4a'] },
    gym_spark: { roof: '#2a2f45', roof2: '#4a5470', sign: 'SPARKWORKS GYM', ink: '#ffe14d', logo: 'bolt', goods: ['#ffd34d', '#6cb8ff', '#ff7a2a'] },
    arena_frost: { roof: '#3a5a8a', roof2: '#c8e0f8', sign: 'FROSTSPIRE ARENA', ink: '#ffffff', logo: 'ball', goods: ['#bfe9ff', '#f2c94c', '#e0393b'] },
    arena_wisp: { roof: '#2a2a3a', roof2: '#4a4a6a', sign: 'WISPLIGHT ARENA', ink: '#a8c8ff', logo: 'ball', goods: ['#6a5acd', '#a8c8ff', '#f2c94c'] },
    arena_volt: { roof: '#1f2433', roof2: '#3a4a6a', sign: 'VOLTAGE DOME', ink: '#5ee0d0', logo: 'ball', goods: ['#ffe14d', '#5ee0d0', '#ff6a8a'] },
  };
  // The logos: about 14 × 12 pixels each, on a round plate.
  function logo(g, px, kind, cx, cy) {
    const disc = (x, y, r, col) => { g.fillStyle = col; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill(); };
    disc(cx, cy, 9, '#1c1f26'); disc(cx, cy, 8, '#f4f1ea');
    switch (kind) {
      case 'ramen': px(cx - 6, cy, '#c0392b', 12, 4); px(cx - 5, cy + 4, '#a8302a', 10, 1); px(cx - 5, cy - 1, '#f2c94c', 10, 2); for (let i = -4; i < 5; i += 2) px(cx + i, cy - 2, '#f2c94c', 1, 1); px(cx + 1, cy - 7, '#6b4424', 1, 7); px(cx + 3, cy - 6, '#6b4424', 1, 6); break;
      case 'ball': disc(cx, cy, 6, '#1c1f26'); g.fillStyle = '#e0393b'; g.beginPath(); g.arc(cx, cy, 5, Math.PI, 0); g.fill(); g.fillStyle = '#ffffff'; g.beginPath(); g.arc(cx, cy, 5, 0, Math.PI); g.fill(); px(cx - 5, cy - 1, '#1c1f26', 10, 1); disc(cx, cy, 1.8, '#1c1f26'); px(cx - 1, cy - 1, '#ffffff', 2, 2); break;
      case 'dress': px(cx - 1, cy - 7, '#6b4424', 2, 2); px(cx - 4, cy - 5, '#6b4424', 8, 1); px(cx - 2, cy - 4, '#e86aa0', 4, 3); g.fillStyle = '#e86aa0'; g.beginPath(); g.moveTo(cx - 2, cy - 1); g.lineTo(cx - 6, cy + 6); g.lineTo(cx + 6, cy + 6); g.lineTo(cx + 2, cy - 1); g.fill(); px(cx - 3, cy - 1, '#c2577e', 6, 1); break;
      case 'onigiri': g.fillStyle = '#ffffff'; g.beginPath(); g.moveTo(cx, cy - 6); g.lineTo(cx - 6, cy + 5); g.lineTo(cx + 6, cy + 5); g.fill(); g.strokeStyle = '#8a8f9a'; g.lineWidth = 1; g.stroke(); px(cx - 3, cy + 1, '#1f3a2a', 6, 4); break;
      case 'bag': px(cx - 4, cy - 4, '#c0392b', 8, 10); px(cx - 3, cy - 6, '#1c1f26', 6, 2); px(cx - 3, cy - 3, '#e05a4a', 6, 3); px(cx - 2, cy + 1, '#f2a93b', 4, 3); px(cx - 4, cy + 5, '#7a2a22', 8, 1); break;
      case 'basket': px(cx - 6, cy - 1, '#8a5d38', 12, 6); for (let x = -5; x < 6; x += 2) px(cx + x, cy, '#b07c45', 1, 4); px(cx - 4, cy - 4, '#5fb35a', 3, 3); px(cx, cy - 5, '#e0393b', 3, 3); px(cx + 3, cy - 3, '#f2c94c', 2, 2); g.strokeStyle = '#6b4424'; g.beginPath(); g.arc(cx, cy - 1, 5, Math.PI, 0); g.stroke(); break;
      case 'gift': px(cx - 5, cy - 2, '#e0393b', 10, 8); px(cx - 6, cy - 4, '#c0392b', 12, 3); px(cx - 1, cy - 4, '#f2c94c', 2, 10); px(cx - 6, cy - 3, '#f2c94c', 12, 1); px(cx - 3, cy - 7, '#f2c94c', 2, 3); px(cx + 1, cy - 7, '#f2c94c', 2, 3); break;
      case 'icecream': g.fillStyle = '#d8a060'; g.beginPath(); g.moveTo(cx - 4, cy); g.lineTo(cx + 4, cy); g.lineTo(cx, cy + 7); g.fill(); for (let i = -3; i < 4; i += 2) px(cx + i, cy + 1, '#b07c45', 1, 1); disc(cx - 2, cy - 2, 3, '#ffb3cf'); disc(cx + 2, cy - 2, 3, '#f2e2c4'); disc(cx, cy - 5, 3, '#8a5d38'); px(cx - 1, cy - 8, '#e0393b', 2, 2); break;
      case 'sushi': px(cx - 6, cy, '#ffffff', 12, 4); px(cx - 6, cy - 3, '#ff8a6a', 12, 3); px(cx - 6, cy - 2, '#ffb39a', 12, 1); px(cx - 1, cy - 3, '#1f3a2a', 2, 7); break;
      case 'takoyaki': px(cx - 7, cy + 2, '#8a5d38', 14, 3); for (const x of [-4, 0, 4]) { disc(cx + x, cy, 2.6, '#c98a4a'); px(cx + x - 1, cy - 1, '#7a4a22', 2, 1); px(cx + x, cy - 2, '#4a8a3a', 1, 1); } break;
      case 'taiyaki': g.fillStyle = '#d99a4a'; g.beginPath(); g.ellipse(cx - 1, cy, 5, 3.4, 0, 0, Math.PI * 2); g.fill(); g.beginPath(); g.moveTo(cx + 3, cy); g.lineTo(cx + 7, cy - 3); g.lineTo(cx + 7, cy + 3); g.fill(); px(cx - 4, cy - 1, '#1c1f26', 1, 1); for (let x = -2; x < 3; x += 2) px(cx + x, cy, '#a8682e', 1, 2); break;
      case 'skewer': px(cx - 7, cy, '#c9a46a', 14, 1); for (const x of [-5, -1, 3]) { px(cx + x, cy - 2, '#8a4a22', 3, 5); px(cx + x, cy - 2, '#b06a32', 3, 1); } break;
      case 'fish': g.fillStyle = '#6a9ab8'; g.beginPath(); g.ellipse(cx - 1, cy, 5, 3, 0, 0, Math.PI * 2); g.fill(); g.beginPath(); g.moveTo(cx + 3, cy); g.lineTo(cx + 7, cy - 3); g.lineTo(cx + 7, cy + 3); g.fill(); px(cx - 4, cy - 1, '#1c1f26', 1, 1); px(cx - 3, cy + 1, '#bfe0f0', 5, 1); break;
      case 'gem': g.fillStyle = '#6a3ab8'; g.beginPath(); g.moveTo(cx - 6, cy - 2); g.lineTo(cx - 3, cy - 6); g.lineTo(cx + 3, cy - 6); g.lineTo(cx + 6, cy - 2); g.lineTo(cx, cy + 6); g.fill(); g.fillStyle = '#b07cff'; g.beginPath(); g.moveTo(cx - 3, cy - 2); g.lineTo(cx, cy - 6); g.lineTo(cx + 3, cy - 2); g.lineTo(cx, cy + 5); g.fill(); px(cx - 6, cy - 2, '#e2ccff', 12, 1); px(cx - 1, cy - 5, '#ffffff', 1, 2); break;
      case 'leaf': g.fillStyle = '#3f8f3a'; g.beginPath(); g.ellipse(cx, cy, 6, 3.5, -0.7, 0, Math.PI * 2); g.fill(); g.strokeStyle = '#1f4a1c'; g.lineWidth = 1; g.beginPath(); g.moveTo(cx - 5, cy + 4); g.lineTo(cx + 4, cy - 3); g.stroke(); px(cx - 6, cy + 4, '#6b4424', 2, 2); break;
      case 'wave': g.strokeStyle = '#2f7fa8'; g.lineWidth = 2; for (const dy of [-3, 1, 5]) { g.beginPath(); g.moveTo(cx - 6, cy + dy); g.quadraticCurveTo(cx - 3, cy + dy - 3, cx, cy + dy); g.quadraticCurveTo(cx + 3, cy + dy + 3, cx + 6, cy + dy); g.stroke(); } break;
      case 'flake': g.strokeStyle = '#3a6fd1'; g.lineWidth = 1.6; g.lineCap = 'round'; for (let k = 0; k < 3; k++) { const a = (k * Math.PI) / 3; g.beginPath(); g.moveTo(cx - Math.cos(a) * 6, cy - Math.sin(a) * 6); g.lineTo(cx + Math.cos(a) * 6, cy + Math.sin(a) * 6); g.stroke(); } disc(cx, cy, 1.6, '#6cb8ff'); break;
      case 'wisp': g.fillStyle = '#6a5acd'; g.beginPath(); g.moveTo(cx, cy - 7); g.quadraticCurveTo(cx + 6, cy, cx, cy + 6); g.quadraticCurveTo(cx - 6, cy, cx, cy - 7); g.fill(); disc(cx, cy + 1, 3, '#a8c8ff'); disc(cx, cy + 1.5, 1.4, '#ffffff'); break;
      case 'bolt': g.fillStyle = '#f2c94c'; g.strokeStyle = '#8a6a10'; g.lineWidth = 1; g.beginPath(); g.moveTo(cx + 2, cy - 7); g.lineTo(cx - 4, cy + 1); g.lineTo(cx, cy + 1); g.lineTo(cx - 2, cy + 7); g.lineTo(cx + 4, cy - 1); g.lineTo(cx, cy - 1); g.closePath(); g.fill(); g.stroke(); break;
      case 'tools': g.strokeStyle = '#4a62a8'; g.lineWidth = 3; g.lineCap = 'round'; g.beginPath(); g.moveTo(cx - 5, cy + 5); g.lineTo(cx + 2, cy - 2); g.stroke(); disc(cx + 3, cy - 3, 3.6, '#4a62a8'); disc(cx + 4.2, cy - 4.2, 1.6, '#f4f1ea'); px(cx - 6, cy - 6, '#f2c94c', 4, 4); px(cx - 5, cy - 5, '#e0393b', 2, 2); break;
      case 'hammer': px(cx - 6, cy + 2, '#3a3337', 12, 3); px(cx - 4, cy + 1, '#5a4f53', 8, 1); px(cx - 2, cy + 5, '#3a3337', 4, 2); px(cx - 1, cy - 6, '#8a5d38', 2, 7); px(cx - 4, cy - 7, '#8a8f9a', 8, 3); px(cx - 4, cy - 7, '#c4ccdc', 8, 1); px(cx + 4, cy - 1, '#ff7a2a', 1, 1); px(cx + 5, cy - 3, '#ffd27a', 1, 1); break;
      case 'squid': g.fillStyle = '#f0d0b0'; g.beginPath(); g.moveTo(cx, cy - 7); g.lineTo(cx - 4, cy - 1); g.lineTo(cx + 4, cy - 1); g.fill(); px(cx - 4, cy - 1, '#f0d0b0', 8, 3); for (let x = -4; x < 5; x += 2) px(cx + x, cy + 2, '#e0a080', 1, 4); px(cx - 2, cy, '#1c1f26', 1, 1); px(cx + 1, cy, '#1c1f26', 1, 1); break;
      default: break;
    }
  }
  function storeArt(g, px, W, H, doorX, s) {
    const base = H - 3, dark = '#1c1f26', timber = '#3a2616';
    const wallTop = base - Math.max(28, H - 29);
    // The slate roof with its eave, and a parapet carrying the logo.
    px(-2, wallTop - 4, s.roof, W + 4, 5); px(-2, wallTop - 4, s.roof2, W + 4, 1);
    px(-3, wallTop, dark, W + 6, 2); px(-4, wallTop - 2, dark, 2, 3); px(W + 2, wallTop - 2, dark, 2, 3);
    logo(g, px, s.logo, W / 2, wallTop - 10);
    // Walls: cream plaster in a dark timber frame over a wooden skirt.
    px(0, wallTop + 2, '#f1ebdd', W, base - wallTop - 2);
    px(0, base - 7, timber, W, 7); for (let x = 0; x < W; x += 4) px(x, base - 7, '#00000022', 1, 7);
    px(0, wallTop + 2, timber, W, 2); px(0, base - 8, timber, W, 1); px(0, wallTop + 2, timber, 2, base - wallTop - 2); px(W - 2, wallTop + 2, timber, 2, base - wallTop - 2);
    // The sign.
    const sw = Math.min(W - 6, s.sign.length * 4 + 6);
    px(W / 2 - sw / 2 - 1, wallTop + 4, dark, sw + 2, 8); px(W / 2 - sw / 2, wallTop + 5, '#26303f', sw, 6); text(g, s.sign, W / 2, wallTop + 8, s.ink);
    // A striped awning in the store's colour, windows with its goods, a sliding door.
    const gy = wallTop + 15, gh = base - 8 - gy;
    for (let x = 1; x < W - 1; x += 4) { px(x, gy - 2, (x >> 2) % 2 ? '#ffffff' : s.roof2, 4, 2); }
    const glass = (x, w) => {
      if (w < 6) return;
      px(x, gy, dark, w, gh); px(x + 1, gy + 1, '#6fb2e0', w - 2, gh - 2); px(x + 1, gy + 1, '#a9dcff', w - 2, 2);
      for (let k = x + 2; k < x + w - 3; k += 3) px(k, gy + gh - 4, s.goods[(k >> 1) % s.goods.length], 2, 2);
      px(x + 1, gy + gh - 2, '#8a5d38', w - 2, 1);
    };
    const d = doorX >= 0 ? doorX : -100;
    if (d >= 0) { glass(3, d - 4); glass(d + 18, W - d - 21); px(d + 1, gy - 1, dark, 14, base - gy + 1); px(d + 2, gy, '#8fcbef', 12, base - gy); px(d + 7, gy, dark, 2, base - gy); px(d + 3, gy + 1, 'rgba(255,255,255,.6)', 1, 5); }
    else glass(3, W - 6);
  }
  function isTown(kind) { return !!(SHOP[kind] || STALL[kind] || HOUSE[kind] || CIVIC[kind] || STORE[kind] || kind === 'billboard' || kind === 'lab' || kind === 'lighthouse' || kind === 'rocketkeep' || kind === 'cablestation' || kind === 'shrine' || kind === 'ruin' || kind === 'clocktower' || CITY.includes(kind)); }
  function building(b) {
    const key = `${b.kind}|${b.w}|${b.h}|${b.house || ''}`; if (art.has(key)) return art.get(key);
    const W = b.w * 16, extra = STALL[b.kind] ? 10 : HOUSE[b.kind] ? (HOUSE[b.kind].kind === 'two' ? 30 : 20) : b.kind === 'rocketkeep' ? 44 : b.kind === 'cablestation' ? 30 : b.kind === 'shrine' ? 22 : b.kind === 'clocktower' ? 30 : b.kind === 'tower' || b.kind === 'tower2' ? 70 : b.kind === 'cooling' ? 20 : CITY.includes(b.kind) ? 16 : 16, H = b.h * 16 + extra;
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    const g = c.getContext('2d');
    const px = (x, y, col, w = 1, hh = 1) => { g.fillStyle = col; g.fillRect(Math.round(x), Math.round(y), w, hh); };
    const doorX = b.door && b.door[0] >= 0 ? (b.door[0] - b.x) * 16 : -1;
    g.globalAlpha = 0.25; g.fillStyle = '#000'; g.fillRect(2, H - 3, W - 4, 3); g.globalAlpha = 1;
    if (STORE[b.kind]) storeArt(g, px, W, H, doorX, STORE[b.kind]);
    else if (SHOP[b.kind]) shopArt(g, px, b, SHOP[b.kind], W, H, doorX);
    else if (STALL[b.kind]) stallArt(g, px, b, STALL[b.kind], W, H);
    else if (HOUSE[b.kind]) houseArt(g, px, b, HOUSE[b.kind], W, H, doorX);
    else if (b.kind === 'lab') labArt(g, px, W, H, doorX);
    else if (CIVIC[b.kind]) civicArt(g, px, W, H, doorX, b.kind, CIVIC[b.kind]);
    else if (b.kind === 'lighthouse') {
      // Moonlit Island's lighthouse (release 12b): a white tower with red bands, a glass lamp room and a red dome.
      const cx = W / 2, base = H - 3;
      px(cx - 9, base - 6, '#6b707a', 18, 6); px(cx - 9, base - 6, '#8a8f9a', 18, 1);
      for (let y = 14; y < base - 6; y++) { const half = 5 + Math.round(((y - 14) / (base - 20)) * 3); px(cx - half, y, Math.floor((y - 14) / 7) % 2 ? '#c0393b' : '#f4f1ea', half * 2, 1); px(cx - half, y, '#00000022', 1, 1); }
      px(cx - 2, base - 13, '#3a2616', 4, 7);
      px(cx - 7, 13, '#1c1f26', 14, 2); px(cx - 5, 6, '#1c1f26', 10, 7); px(cx - 4, 7, '#ffe58a', 8, 5); px(cx - 1, 7, '#fff6c8', 2, 5);
      g.fillStyle = '#c0393b'; g.beginPath(); g.arc(cx, 6, 5, Math.PI, 0); g.fill(); px(cx - 1, 0, '#1c1f26', 2, 2);
    }
    else if (b.kind === 'rocketkeep') keepArt(g, px, W, H, doorX);
    else if (b.kind === 'cablestation') cableArt(g, px, W, H, doorX);
    else if (b.kind === 'shrine') shrineArt(g, px, W, H);
    else if (b.kind === 'ruin') ruinArt(g, px, W, H, b.x * 7 + b.y);
    else if (CITY.includes(b.kind)) cityArt(g, px, W, H, b.kind, doorX, b.sign || b.name);
    else if (b.kind === 'clocktower') clockArt(g, px, W, H);
    else if (b.kind === 'billboard') {
      px(4, 6, '#2a2e38', 3, H - 8); px(W - 7, 6, '#2a2e38', 3, H - 8); // legs
      px(0, 0, '#1c1f2b', W, 34); px(1, 1, '#3a3f4a', W - 2, 32);
      b.screenRect = [3, 3, W - 6, 28];
      px(W / 2 - 14, H - 12, '#7a4f2e', 28, 4); text(g, 'PINEWOOD', W / 2, H - 10, '#f4e7c4');
    }
    art.set(key, c); return c;
  }
  // The Old Mill Hideout (release 19k): Team Rocket's keep. A stone castle: two round towers with dark red cones, a
  // battlemented keep between them with a great red R banner, an arched iron-bound gate with torches, lit windows, and
  // the old mill's waterwheel still turning slowly on its west wall.
  function keepArt(g, px, W, H, doorX) {
    const base = H - 3, stone = '#6d6775', lite = '#8b8494', dark = '#4b4652', mort = '#57525e';
    const blocks = (x0, y0, w, h) => { px(x0, y0, stone, w, h); for (let y = y0; y < y0 + h; y += 5) { px(x0, y, mort, w, 1); const off = ((y - y0) / 5) % 2 ? 0 : 4; for (let x = x0 + off; x < x0 + w; x += 8) px(x, y, mort, 1, 5); } px(x0, y0, lite, w, 1); px(x0 + w - 2, y0, dark, 2, h); };
    const merlons = (x0, y0, w) => { for (let x = x0; x < x0 + w - 2; x += 5) { px(x, y0 - 4, stone, 3, 4); px(x, y0 - 4, lite, 3, 1); } };
    // The keep between the towers.
    blocks(14, 30, W - 28, base - 30); merlons(14, 30, W - 28);
    // The towers, with cones.
    for (const tx of [0, W - 18]) {
      blocks(tx, 18, 18, base - 18); merlons(tx, 18, 18);
      g.fillStyle = '#5c0f16'; g.beginPath(); g.moveTo(tx - 1, 15); g.lineTo(tx + 9, -1); g.lineTo(tx + 19, 15); g.fill();
      g.fillStyle = '#8e1a24'; g.beginPath(); g.moveTo(tx + 9, -1); g.lineTo(tx + 19, 15); g.lineTo(tx + 12, 15); g.fill();
      px(tx + 8, -1, '#2a262e', 1, 2);
      px(tx + 7, 26, '#ffd27a', 4, 6); px(tx + 7, 26, '#2a262e', 4, 1); px(tx + 9, 26, '#2a262e', 1, 6); // a lit window
    }
    // The banner with the R, hung from the battlements.
    const bx = W / 2 - 9;
    px(bx, 28, '#5c0f16', 18, 26); px(bx + 1, 28, '#b0222e', 16, 25); px(bx, 53, '#5c0f16', 4, 3); px(bx + 14, 53, '#5c0f16', 4, 3); px(bx + 7, 54, '#5c0f16', 4, 2);
    px(bx + 5, 32, '#f2efe8', 2, 16); px(bx + 7, 32, '#f2efe8', 5, 2); px(bx + 12, 34, '#f2efe8', 2, 4); px(bx + 7, 38, '#f2efe8', 5, 2); px(bx + 9, 40, '#f2efe8', 2, 3); px(bx + 11, 43, '#f2efe8', 2, 3); px(bx + 12, 46, '#f2efe8', 2, 2);
    // Lit windows along the keep.
    for (const wx of [20, W - 26]) { px(wx, 40, '#2a262e', 6, 9); px(wx + 1, 41, '#ffd27a', 4, 7); px(wx + 3, 41, '#2a262e', 1, 7); }
    // The gate: an arch of dark wood with iron bands, torches either side.
    const gx = doorX >= 0 ? doorX : W / 2 - 8;
    g.fillStyle = '#2a262e'; g.beginPath(); g.moveTo(gx - 1, base); g.lineTo(gx - 1, base - 14); g.arc(gx + 8, base - 14, 9, Math.PI, 0); g.lineTo(gx + 17, base); g.fill();
    g.fillStyle = '#4a2e18'; g.beginPath(); g.moveTo(gx + 1, base); g.lineTo(gx + 1, base - 14); g.arc(gx + 8, base - 14, 7, Math.PI, 0); g.lineTo(gx + 15, base); g.fill();
    for (const y of [base - 16, base - 9, base - 3]) px(gx + 1, y, '#6b6b6b', 14, 1);
    px(gx + 8, base - 20, '#2a262e', 1, 20);
    for (const tx of [gx - 6, gx + 19]) { px(tx, base - 18, '#3a2a1a', 2, 6); px(tx - 1, base - 23, '#ffb347', 4, 5); px(tx, base - 22, '#fff2a8', 2, 2); }
    // The old mill's waterwheel on the west tower.
    const cx = 4, cy = base - 14;
    g.strokeStyle = '#5a3a1e'; g.lineWidth = 2; g.beginPath(); g.arc(cx, cy, 11, 0, Math.PI * 2); g.stroke();
    g.lineWidth = 1; for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.cos(a) * 11, cy + Math.sin(a) * 11); g.stroke(); px(Math.round(cx + Math.cos(a) * 11) - 1, Math.round(cy + Math.sin(a) * 11) - 1, '#7a5230', 3, 3); }
    px(cx - 1, cy - 1, '#3a2616', 3, 3);
    // Ivy creeping up the keep.
    for (const [x, y] of [[16, 58], [17, 54], [15, 50], [W - 17, 60], [W - 16, 55]]) { px(x, y, '#3f7a3a', 2, 2); px(x + 1, y - 2, '#4f9a46', 1, 2); }
  }
  // Voltaris City's buildings (release 22a): glass and steel. Towers rise far above their ground; the Poké Center and
  // Pokémart in glass with their colours; the mall's long glass front; the subway's canopy over stairs going down;
  // apartments in rows of windows; cooling towers steaming; turbine halls in steel.
  const CITY = ['centermodern', 'martmodern', 'mall', 'tower', 'tower2', 'subway', 'apartment', 'cooling', 'turbine', 'trainmodern'];
  function cityArt(g, px, W, H, kind, doorX, label) {
    const base = H - 3;
    const glass = (x, y, w, h, tint) => { px(x, y, tint, w, h); for (let xx = x; xx < x + w; xx += 6) px(xx, y, 'rgba(255,255,255,.18)', 1, h); for (let yy = y; yy < y + h; yy += 7) px(x, yy, 'rgba(0,0,0,.25)', w, 1); px(x + 2, y + 2, 'rgba(255,255,255,.35)', 3, Math.min(h - 4, 14)); };
    const door = () => { const dx = doorX >= 0 ? doorX : W / 2 - 8; px(dx + 2, base - 14, '#2a2a33', 12, 14); px(dx + 3, base - 13, '#9fdcff', 10, 13); px(dx + 8, base - 13, '#2a2a33', 1, 13); };
    if (kind === 'tower' || kind === 'tower2') {
      const top = 4; px(2, top, kind === 'tower' ? '#2f4f6a' : '#3a3a44', W - 4, base - top); glass(4, top + 4, W - 8, base - top - 10, kind === 'tower' ? '#4f86ad' : '#5a6a7a');
      px(2, top, '#8a9aa8', W - 4, 3); px(W / 2 - 1, top - 4, '#8a9aa8', 2, 4); px(W / 2 - 1, top - 6, '#ff4d4d', 2, 2); px(0, base - 4, '#6a6a74', W, 4);
    } else if (kind === 'cooling') {
      g.fillStyle = '#c8ccd2'; g.beginPath(); g.moveTo(6, base); g.quadraticCurveTo(W / 2 - 6, base / 2, 10, 8); g.lineTo(W - 10, 8); g.quadraticCurveTo(W / 2 + 6, base / 2, W - 6, base); g.fill();
      g.fillStyle = '#a8acb2'; g.fillRect(W / 2 + 4, 10, 6, base - 12); px(8, 8, '#8a8e94', W - 16, 3);
      for (let i = 0; i < 3; i++) { g.fillStyle = 'rgba(240,244,248,.7)'; g.beginPath(); g.arc(W / 2 - 8 + i * 8, 4 - i * 2, 6 + i, 0, Math.PI * 2); g.fill(); }
    } else if (kind === 'turbine') {
      px(0, 10, '#6a7a8a', W, base - 10); for (let x = 0; x < W; x += 8) px(x, 10, '#5a6a7a', 4, base - 10); px(0, 6, '#3a4a5a', W, 5);
      for (let x = 6; x < W - 6; x += 14) { px(x, 16, '#ffd34d', 6, 6); px(x + 1, 17, '#2a2a33', 4, 4); }
    } else {
      const tint = kind === 'centermodern' ? '#c0392b' : kind === 'martmodern' ? '#2f6fd1' : kind === 'mall' ? '#7a5aa0' : kind === 'subway' ? '#2f9e5a' : kind === 'trainmodern' ? '#19c27a' : '#8a8a94';
      const wallTop = kind === 'apartment' ? 2 : 14;
      px(0, wallTop, kind === 'apartment' ? '#c8c0b0' : '#e8ecf0', W, base - wallTop); px(0, wallTop, tint, W, 5);
      if (kind === 'apartment') { for (let y = wallTop + 8; y < base - 12; y += 12) for (let x = 6; x < W - 8; x += 12) { px(x, y, '#2a3a4a', 8, 8); px(x + 1, y + 1, '#9fd0f0', 6, 6); px(x, y + 8, '#8a8a94', 8, 1); } }
      else glass(4, wallTop + 8, W - 8, base - wallTop - 22, '#7fb2d4');
      if (kind === 'subway') { px(W / 2 - 10, wallTop - 4, '#2f9e5a', 20, 6); px(2, base - 8, '#3a3a44', W - 4, 8); px(W / 2 - 6, base - 8, '#1a1a22', 12, 8); for (let i = 0; i < 4; i++) px(W / 2 - 6, base - 8 + i * 2, '#5a5a64', 12, 1); }
      if (kind === 'centermodern') { g.fillStyle = '#ffffff'; g.beginPath(); g.arc(W / 2, wallTop + 2, 5, 0, Math.PI * 2); g.fill(); g.fillStyle = '#e0393b'; g.beginPath(); g.arc(W / 2, wallTop + 2, 5, Math.PI, 0); g.fill(); px(W / 2 - 5, wallTop + 2, '#16131c', 10, 1); }
      if (kind === 'trainmodern') {
        // Release 24c: the Voltaris Training Center: a green light stripe round the roof, a lit gym floor behind the
        // glass with a dumbbell on the sign, a rooftop screen.
        px(0, wallTop - 6, '#2a2f3a', W, 6); px(2, wallTop - 4, '#19c27a', W - 4, 2);
        px(W / 2 - 14, wallTop - 14, '#1a1f2a', 28, 9); px(W / 2 - 13, wallTop - 13, '#3fe0a0', 26, 7);
        for (let x = 8; x < W - 8; x += 10) { px(x, base - 26, '#ffe08a', 6, 2); }
        px(W / 2 - 6, wallTop - 11, '#1a1f2a', 3, 3); px(W / 2 + 3, wallTop - 11, '#1a1f2a', 3, 3); px(W / 2 - 3, wallTop - 10, '#1a1f2a', 6, 1);
      }
      const sg = kind === 'centermodern' ? 'POKEMON CENTER' : kind === 'martmodern' ? 'POKEMART' : kind === 'mall' ? (label || 'MALL') : kind === 'subway' ? 'SUBWAY' : kind === 'trainmodern' ? 'TRAINING' : '';
      if (sg) { const sw = Math.min(W - 6, sg.length * 4 + 8); px(W / 2 - sw / 2, wallTop + 6, '#1a1a22', sw, 8); text(g, sg, W / 2, wallTop + 10, '#ffffff'); }
      if (kind !== 'apartment' && kind !== 'subway') door();
    }
  }
  // Sunken Hamlet's houses (release 21a): abandoned: grey boards, a roof fallen in, boarded windows, moss and a lean.
  function ruinArt(g, px, W, H, v) {
    const base = H - 3, wallTop = base - 26;
    px(0, wallTop, '#4a4a44', W, base - wallTop); for (let x = 0; x < W; x += 4) px(x, wallTop, '#3a3a34', 1, base - wallTop);
    for (const wx of [6, W - 16]) { px(wx, wallTop + 6, '#1a1a18', 10, 9); px(wx - 1, wallTop + 8, '#6a5a44', 12, 2); px(wx - 1, wallTop + 12, '#6a5a44', 12, 2); }
    g.fillStyle = '#2a2a26'; g.beginPath(); g.moveTo(-2, wallTop + 2); g.lineTo(W * 0.35, wallTop - 14); g.lineTo(W * 0.55, wallTop - 6); g.lineTo(W * 0.7, wallTop - 12); g.lineTo(W + 2, wallTop + 2); g.fill();
    px(W * 0.45, wallTop - 4, '#1a1a18', 8, 6);
    px(W / 2 - 5, base - 14, '#1a1a18', 10, 14); px(W / 2 - 6, base - 10, '#6a5a44', 12, 2);
    for (let i = 0; i < 8; i++) px(((i * 11 + v) % (W - 4)) + 2, wallTop + ((i * 7 + v) % 20), '#4f6a3a', 3, 2);
  }
  // Murkhollow's clock tower (release 21a): grey stone, a tall slate spire, the clock face stopped at midnight.
  function clockArt(g, px, W, H) {
    const base = H - 3;
    px(2, 12, '#5a5e58', W - 4, base - 12); for (let y = 14; y < base; y += 5) px(2, y, '#4a4e48', W - 4, 1);
    g.fillStyle = '#2a2e36'; g.beginPath(); g.moveTo(0, 14); g.lineTo(W / 2, -2); g.lineTo(W, 14); g.fill();
    g.fillStyle = '#e8e0c8'; g.beginPath(); g.arc(W / 2, 26, 9, 0, Math.PI * 2); g.fill(); g.strokeStyle = '#2a2420'; g.lineWidth = 1.5; g.stroke();
    g.beginPath(); g.moveTo(W / 2, 26); g.lineTo(W / 2, 19); g.moveTo(W / 2, 26); g.lineTo(W / 2 + 0.5, 20); g.stroke();
    px(W / 2 - 4, base - 12, '#2a2420', 8, 12); for (let i = 0; i < 5; i++) px(4 + i * 12 % (W - 8), 40 + (i * 9) % 20, '#4f6a3a', 3, 2);
  }
  // Hoshiyuki Shrine (release 20f): vermilion pillars on a stone base, a deep curved roof of dark tiles, the bell rope
  // and shimenawa with its paper streamers, an offering box, a gold crest under the gable.
  function shrineArt(g, px, W, H) {
    const base = H - 3, top = base - 32;
    px(2, base - 6, '#8b8494', W - 4, 6); px(2, base - 6, '#a8a2b0', W - 4, 1);
    px(8, top + 6, '#e8dcc4', W - 16, base - 6 - top - 6);
    for (const x of [6, W / 2 - 2, W - 10]) { px(x, top + 4, '#b0222e', 4, base - 6 - top - 4); px(x, top + 4, '#d84a3a', 1, base - 6 - top - 4); }
    g.fillStyle = '#2a2430'; g.beginPath(); g.moveTo(-4, top + 6); g.quadraticCurveTo(W / 2, top - 10, W + 4, top + 6); g.lineTo(W - 2, top - 2); g.quadraticCurveTo(W / 2, top - 22, 2, top - 2); g.fill();
    g.fillStyle = '#3a3440'; g.beginPath(); g.moveTo(4, top - 2); g.quadraticCurveTo(W / 2, top - 20, W - 4, top - 2); g.lineTo(W - 8, top - 6); g.quadraticCurveTo(W / 2, top - 22, 8, top - 6); g.fill();
    g.fillStyle = '#d9a93a'; g.beginPath(); g.arc(W / 2, top - 4, 3, 0, Math.PI * 2); g.fill();
    g.strokeStyle = '#d9c79a'; g.lineWidth = 2; g.beginPath(); g.moveTo(10, top + 8); g.quadraticCurveTo(W / 2, top + 14, W - 10, top + 8); g.stroke();
    for (let i = 0; i < 4; i++) { const x = 16 + i * ((W - 32) / 3); px(x, top + 10, '#ffffff', 2, 5); px(x + 1, top + 14, '#ffffff', 2, 2); }
    px(W / 2 - 1, top + 10, '#c0392b', 2, 14); px(W / 2 - 3, top + 8, '#d9a93a', 6, 3);
    px(W / 2 - 8, base - 12, '#5a3a20', 16, 6); for (let x = W / 2 - 7; x < W / 2 + 8; x += 2) px(x, base - 12, '#3a2616', 1, 6);
  }
  // A cable car station (release 20e): a stone base, a timber hall, a steep roof, the drive wheel turning in its open
  // tower on top, CABLE CAR on the sign, warm windows.
  function cableArt(g, px, W, H, doorX) {
    const base = H - 3, wallTop = base - 34;
    px(0, base - 10, '#6d6775', W, 10); for (let x = 0; x < W; x += 6) px(x, base - 10, '#57525e', 1, 10); px(0, base - 10, '#8b8494', W, 1);
    px(0, wallTop, '#8a5a34', W, base - 10 - wallTop); for (let x = 3; x < W; x += 8) px(x, wallTop, '#6b4426', 2, base - 10 - wallTop);
    for (const wx of [6, W - 16]) { px(wx, wallTop + 6, '#2a2026', 10, 8); px(wx + 1, wallTop + 7, '#ffd27a', 8, 6); px(wx + 5, wallTop + 7, '#2a2026', 1, 6); }
    // Roof.
    g.fillStyle = '#3a2a22'; g.beginPath(); g.moveTo(-2, wallTop + 1); g.lineTo(W / 2, wallTop - 16); g.lineTo(W + 2, wallTop + 1); g.fill();
    g.fillStyle = '#5a3a2a'; g.beginPath(); g.moveTo(2, wallTop); g.lineTo(W / 2, wallTop - 13); g.lineTo(W - 2, wallTop); g.fill();
    // The wheel tower.
    const cx = W / 2, cy = wallTop - 22;
    px(cx - 12, cy - 2, '#4a4f5e', 2, 20); px(cx + 10, cy - 2, '#4a4f5e', 2, 20); px(cx - 12, cy - 4, '#4a4f5e', 24, 2);
    g.strokeStyle = '#c0c6d0'; g.lineWidth = 2; g.beginPath(); g.arc(cx, cy + 4, 8, 0, Math.PI * 2); g.stroke();
    g.lineWidth = 1; for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; g.beginPath(); g.moveTo(cx, cy + 4); g.lineTo(cx + Math.cos(a) * 8, cy + 4 + Math.sin(a) * 8); g.stroke(); }
    px(cx - 1, cy + 3, '#e0393b', 3, 3);
    // Sign and door.
    px(W / 2 - 22, wallTop + 16, '#2a1a10', 44, 10); px(W / 2 - 21, wallTop + 17, '#3a6fd1', 42, 8); text(g, 'CABLE CAR', W / 2, wallTop + 21, '#ffffff');
    const dx = doorX >= 0 ? doorX : W / 2 - 8;
    px(dx + 2, base - 14, '#2a2026', 12, 14); px(dx + 3, base - 13, '#9fdcff', 10, 13); px(dx + 8, base - 13, '#2a2026', 1, 13);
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
  // The village's public buildings in the Research Lab's look (the owner, 21 Nov 2026): cream plaster and dark timber
  // over a wooden skirt, a slate roof in the building's colour, a lit sign, glass walls and doors, plants by the door.
  function civicArt(g, px, W, H, doorX, kind, s) {
    const base = H - 3, dark = '#1c1f26', timber = '#3a2616';
    const wallTop = base - (s.tall ? 46 : 32);
    // The roof: slate in the building's colour, its eave, and what stands on it.
    if (s.home) {
      // The display house: a low hipped roof with a dormer.
      g.fillStyle = dark; g.beginPath(); g.moveTo(-3, wallTop + 1); g.lineTo(8, wallTop - 13); g.lineTo(W - 8, wallTop - 13); g.lineTo(W + 3, wallTop + 1); g.fill();
      g.fillStyle = s.roof; g.beginPath(); g.moveTo(-1, wallTop); g.lineTo(9, wallTop - 11); g.lineTo(W - 9, wallTop - 11); g.lineTo(W + 1, wallTop); g.fill();
      for (let y = wallTop - 9; y < wallTop; y += 3) px(4, y, s.roof2, W - 8, 1);
      px(W / 2 - 7, wallTop - 12, dark, 14, 9); px(W / 2 - 6, wallTop - 11, '#f1ebdd', 12, 8); px(W / 2 - 4, wallTop - 9, '#6fb2e0', 8, 5); px(W / 2 - 1, wallTop - 9, dark, 1, 5);
      px(W / 2 - 8, wallTop - 14, dark, 16, 2);
    } else {
      px(-2, wallTop - 4, s.roof, W + 4, 5); px(-2, wallTop - 4, s.roof2, W + 4, 1);
      if (kind === 'center') {
        // A raised front with a big Poké Ball.
        px(W / 2 - 14, wallTop - 12, dark, 28, 9); px(W / 2 - 13, wallTop - 11, s.roof2, 26, 8);
        g.fillStyle = dark; g.beginPath(); g.arc(W / 2, wallTop - 7, 6, 0, 7); g.fill();
        g.fillStyle = '#e04848'; g.beginPath(); g.arc(W / 2, wallTop - 7, 5, Math.PI, 0); g.fill();
        g.fillStyle = '#ffffff'; g.beginPath(); g.arc(W / 2, wallTop - 7, 5, 0, Math.PI); g.fill();
        px(W / 2 - 5, wallTop - 8, dark, 10, 1); g.fillStyle = dark; g.beginPath(); g.arc(W / 2, wallTop - 7, 1.8, 0, 7); g.fill(); px(W / 2 - 1, wallTop - 8, '#ffffff', 2, 2);
      } else if (kind === 'mart') {
        // Roof boxes and a vent.
        px(8, wallTop - 9, '#6b7280', 10, 5); px(8, wallTop - 9, '#9aa3b0', 10, 1); px(W - 20, wallTop - 8, '#6b7280', 6, 4); px(W - 19, wallTop - 10, '#2f3640', 4, 2);
      } else if (kind === 'training') {
        // A clerestory of glass and a pennant.
        px(W / 2 - 24, wallTop - 10, dark, 48, 7); px(W / 2 - 23, wallTop - 9, '#6fb2e0', 46, 5); for (let x = W / 2 - 17; x < W / 2 + 22; x += 7) px(x, wallTop - 9, dark, 1, 5);
        px(W - 12, wallTop - 20, '#2f3640', 1, 16); px(W - 11, wallTop - 20, '#e04848', 7, 3); px(W - 11, wallTop - 17, '#c23a3a', 4, 2);
      }
      px(-3, wallTop, dark, W + 6, 2); px(-4, wallTop - 2, dark, 2, 3); px(W + 2, wallTop - 2, dark, 2, 3);
    }
    // Walls: cream plaster in a dark timber frame over a wooden skirt.
    px(0, wallTop + 2, '#f1ebdd', W, base - wallTop - 2);
    px(0, base - 8, timber, W, 8); for (let x = 0; x < W; x += 4) px(x, base - 8, '#00000022', 1, 8);
    px(0, wallTop + 2, timber, W, 2); px(0, base - 9, timber, W, 1); px(0, wallTop + 2, timber, 2, base - wallTop - 2); px(W - 2, wallTop + 2, timber, 2, base - wallTop - 2);
    const sw = s.sign ? s.sign.length * 4 + 8 : 0;
    // A tall building: the sign across its upper floor, windows either side of it.
    if (s.tall) {
      px(0, wallTop + 22, timber, W, 2);
      for (let x = 6; x < W - 8; x += 12) { if (x + 9 > W / 2 - sw / 2 - 3 && x < W / 2 + sw / 2 + 3) continue; px(x, wallTop + 7, dark, 9, 11); px(x + 1, wallTop + 8, '#6fb2e0', 7, 9); px(x + 1, wallTop + 8, '#a9dcff', 7, 2); }
    }
    const top = s.tall ? wallTop + 24 : wallTop;
    // The sign.
    const signY = s.tall ? wallTop + 8 : top + 4;
    if (s.sign) { px(W / 2 - sw / 2 - 1, signY, dark, sw + 2, 8); px(W / 2 - sw / 2, signY + 1, '#26303f', sw, 6); text(g, s.sign, W / 2, signY + 4, s.signCol); }
    const gy = s.tall ? top + 2 : top + 14;
    const d = doorX >= 0 ? doorX : W / 2 - 8;
    // Glass walls either side of the door (a red cross on the Center's; goods on the Mart's shelves).
    const glass = (x, w) => {
      if (w < 8) return;
      px(x, gy, dark, w, 12); px(x + 1, gy + 1, '#6fb2e0', w - 2, 10); px(x + 1, gy + 1, '#a9dcff', w - 2, 3);
      for (let k = x + 6; k < x + w - 2; k += 6) px(k, gy + 1, dark, 1, 10);
      if (kind === 'mart') for (let k = x + 2; k < x + w - 3; k += 3) { px(k, gy + 7, ['#e04848', '#f2c94c', '#5fb35a', '#4a7cc8'][(k >> 1) % 4], 2, 2); px(k, gy + 5, '#2f3640', 2, 1); }
      if (kind === 'center') { px(x + w / 2 - 1, gy + 3, '#e04848', 3, 7); px(x + w / 2 - 3, gy + 5, '#e04848', 7, 3); }
      if (s.home) { px(x + 1, gy + 1, '#f2e2c4', 2, 10); px(x + w - 3, gy + 1, '#f2e2c4', 2, 10); }
    };
    glass(4, d - 8);
    glass(d + 20, W - d - 24);
    // The Mart's striped awning.
    if (kind === 'mart') for (let x = 2; x < W - 2; x += 4) { px(x, gy - 2, x % 8 ? '#ffffff' : '#3a5fd0', 4, 3); px(x, gy + 1, 'rgba(0,0,0,.15)', 4, 1); }
    // The door: sliding glass, or a wooden one with a noren for the house.
    if (s.home) {
      px(d + 2, base - 18, dark, 12, 18); px(d + 3, base - 17, s.door, 10, 17); for (let k = d + 4; k < d + 13; k += 2) px(k, base - 17, '#8a5d38', 1, 17);
      px(d + 1, base - 19, '#2f6a3a', 14, 6); px(d + 6, base - 19, '#00000033', 1, 6); px(d + 10, base - 19, '#00000033', 1, 6);
    } else {
      px(d + 1, base - 17, dark, 14, 17); px(d + 2, base - 16, s.door, 12, 16); px(d + 7, base - 16, dark, 2, 16); px(d + 3, base - 15, 'rgba(255,255,255,.6)', 1, 7);
    }
    // Plants by the door.
    for (const x of [d - 7, d + 17]) { if (x < 2 || x > W - 8) continue; px(x, base - 6, '#6b4424', 6, 4); px(x - 1, base - 11, '#2f6a3a', 8, 5); px(x + 1, base - 13, '#3a8a3f', 4, 2); }
  }

  function labArt(g, px, W, H, doorX) {
    const base = H - 3, wallTop = base - 32, dark = '#1c1f26', timber = '#3a2616';
    // The observatory dome and the antenna.
    const cx = W - 18;
    g.fillStyle = '#c3cad4'; g.beginPath(); g.arc(cx, wallTop - 4, 11, Math.PI, 0); g.fill();
    g.fillStyle = '#eef2f6'; g.beginPath(); g.arc(cx, wallTop - 4, 10, Math.PI, 0); g.fill();
    px(cx + 2, wallTop - 14, '#2f3640', 2, 10); px(cx - 11, wallTop - 5, '#9aa3b0', 22, 2);
    px(8, wallTop - 16, '#2f3640', 1, 12); px(6, wallTop - 12, '#2f3640', 5, 1); px(7, wallTop - 18, '#e04848', 3, 2);
    // The slate roof, solar panels on it, and the eave.
    px(-2, wallTop - 4, '#3a4150', W + 4, 5); px(-2, wallTop - 4, '#56637f', W + 4, 1);
    for (let i = 0; i < 3; i++) { px(14 + i * 10, wallTop - 9, '#1d3c6e', 9, 5); px(14 + i * 10, wallTop - 9, '#4a7cc8', 9, 1); px(18 + i * 10, wallTop - 9, '#14294d', 1, 5); }
    px(-3, wallTop, dark, W + 6, 2); px(-4, wallTop - 2, dark, 2, 3); px(W + 2, wallTop - 2, dark, 2, 3);
    // Walls: cream plaster in a dark timber frame over a wooden skirt, like the houses.
    px(0, wallTop + 2, '#f1ebdd', W, base - wallTop - 2);
    px(0, base - 8, timber, W, 8); for (let x = 0; x < W; x += 4) px(x, base - 8, '#00000022', 1, 8);
    px(0, wallTop + 2, timber, W, 2); px(0, base - 9, timber, W, 1); px(0, wallTop + 2, timber, 2, base - wallTop - 2); px(W - 2, wallTop + 2, timber, 2, base - wallTop - 2);
    // The sign.
    px(W / 2 - 27, wallTop + 5, dark, 54, 8); px(W / 2 - 26, wallTop + 6, '#26303f', 52, 6); text(g, 'RESEARCH LAB', W / 2, wallTop + 9, '#9fd8ff');
    // Glass walls either side of the door.
    const glass = (x, w) => {
      px(x, wallTop + 15, dark, w, 12); px(x + 1, wallTop + 16, '#6fb2e0', w - 2, 10); px(x + 1, wallTop + 16, '#a9dcff', w - 2, 3);
      for (let k = x + 6; k < x + w - 2; k += 6) px(k, wallTop + 16, dark, 1, 10);
      px(x + 3, wallTop + 19, 'rgba(255,255,255,.55)', 1, 5); px(x + 4, wallTop + 18, 'rgba(255,255,255,.55)', 1, 3);
    };
    const d = doorX >= 0 ? doorX : W / 2 - 8;
    if (d - 4 > 6) glass(4, d - 8);
    if (W - (d + 20) > 6) glass(d + 20, W - d - 24);
    // Sliding glass doors under the sign, and a Poké Ball on the dome.
    px(d + 1, base - 17, dark, 14, 17); px(d + 2, base - 16, '#8fcbef', 12, 16); px(d + 7, base - 16, dark, 2, 16); px(d + 3, base - 15, 'rgba(255,255,255,.6)', 1, 7);
    const by = wallTop - 8;
    g.fillStyle = dark; g.beginPath(); g.arc(cx - 5, by, 3.5, 0, 7); g.fill();
    g.fillStyle = '#e04848'; g.beginPath(); g.arc(cx - 5, by, 2.6, Math.PI, 0); g.fill();
    g.fillStyle = '#ffffff'; g.beginPath(); g.arc(cx - 5, by, 2.6, 0, Math.PI); g.fill(); px(cx - 6, by - 1, '#ffffff', 2, 2);
    // Two potted bonsai by the door.
    for (const x of [d - 7, d + 17]) { if (x < 2 || x > W - 8) continue; px(x, base - 6, '#6b4424', 6, 4); px(x - 1, base - 11, '#2f6a3a', 8, 5); px(x + 1, base - 13, '#3a8a3f', 4, 2); }
  }

  function houseArt(g, px, b, s, W, H, doorX) {
    const base = H - 3;                       // the ground line
    const wallTop = base - (s.kind === 'two' ? 46 : 30);
    // Walls: cream plaster in a dark timber frame over a wooden skirt (koshi-ita).
    px(0, wallTop, s.wall, W, base - wallTop);
    px(0, base - 9, s.timber, W, 9); for (let x = 0; x < W; x += 4) px(x, base - 9, '#00000022', 1, 9);
    px(0, wallTop, s.timber, W, 2); px(0, base - 10, s.timber, W, 1);
    for (let x = 0; x < W; x += 16) px(x, wallTop, s.timber, 2, base - wallTop);
    px(W - 2, wallTop, s.timber, 2, base - wallTop);
    if (s.kind === 'two') { px(0, wallTop + 16, s.timber, W, 2); }
    // Roofs: dark kawara tiles with upturned eaves and a ridge cap.
    const tiles = (x0, y0, w, h) => {
      px(x0, y0, s.roof, w, h);
      for (let x = x0 + 1; x < x0 + w; x += 3) px(x, y0, s.roof2, 1, h);
      for (let y = y0 + 3; y < y0 + h; y += 3) px(x0, y, '#00000026', w, 1);
    };
    const eave = (y, w0 = -3, w1 = W + 3) => { px(w0, y, '#1c1f26', w1 - w0, 2); px(w0 - 1, y - 2, '#1c1f26', 2, 3); px(w1 - 1, y - 2, '#1c1f26', 2, 3); };
    const ridge = (x0, x1, y) => { px(x0, y, '#1c1f26', x1 - x0, 3); px(x0 - 2, y - 2, '#1c1f26', 4, 5); px(x1 - 2, y - 2, '#1c1f26', 4, 5); };
    if (s.kind === 'hip') {
      g.fillStyle = s.roof; g.beginPath(); g.moveTo(-3, wallTop + 1); g.lineTo(8, wallTop - 14); g.lineTo(W - 8, wallTop - 14); g.lineTo(W + 3, wallTop + 1); g.fill();
      g.save(); g.clip(); tiles(-3, wallTop - 14, W + 6, 15); g.restore();
      ridge(8, W - 8, wallTop - 16); eave(wallTop);
    } else if (s.kind === 'gable') {
      tiles(-3, wallTop - 12, W + 6, 13); ridge(6, W - 6, wallTop - 14); eave(wallTop);
      // A plaster gable in the middle (irimoya) with its timber.
      const cx = W / 2;
      g.fillStyle = s.wall; g.beginPath(); g.moveTo(cx - 13, wallTop - 12); g.lineTo(cx, wallTop - 22); g.lineTo(cx + 13, wallTop - 12); g.fill();
      g.strokeStyle = '#1c1f26'; g.lineWidth = 2; g.beginPath(); g.moveTo(cx - 15, wallTop - 11); g.lineTo(cx, wallTop - 23); g.lineTo(cx + 15, wallTop - 11); g.stroke();
      px(cx - 1, wallTop - 19, s.timber, 2, 7);
    } else if (s.kind === 'thatch') {
      // A farmhouse (minka): a thick straw roof with a tiled ridge.
      g.fillStyle = s.roof; g.beginPath(); g.moveTo(-4, wallTop + 2); g.quadraticCurveTo(W / 2, wallTop - 30, W + 4, wallTop + 2); g.fill();
      for (let y = wallTop - 18; y < wallTop + 2; y += 3) for (let x = 0; x < W; x += 5) px(x + ((y / 3) % 2) * 2, y, s.roof2, 2, 1);
      ridge(W / 2 - 12, W / 2 + 12, wallTop - 17); px(-4, wallTop, '#3a2a1a', W + 8, 2);
    } else if (s.kind === 'two') {
      tiles(-3, wallTop - 12, W + 6, 13); ridge(6, W - 6, wallTop - 14); eave(wallTop);
      tiles(-4, wallTop + 18, W + 8, 5); eave(wallTop + 23, -4, W + 4);           // the lower eave between the floors
      for (let x = 6; x < W - 10; x += 14) { px(x, wallTop + 4, s.timber, 10, 10); px(x + 1, wallTop + 5, '#f6f1e6', 8, 8); px(x + 5, wallTop + 5, s.timber, 1, 8); px(x + 1, wallTop + 9, s.timber, 8, 1); }
    } else if (s.kind === 'modern') {
      px(-3, wallTop - 6, s.roof, W + 6, 6); px(-3, wallTop - 6, s.roof2, W + 6, 1); px(-3, wallTop - 1, '#1c1f26', W + 6, 2);
      for (let x = W - 26; x < W - 4; x += 3) px(x, wallTop + 2, '#8a5d38', 2, base - wallTop - 12);      // wooden slats
    }
    // Windows.
    const wy = base - 24;
    for (let x = 5; x < W - 10; x += 15) {
      if (doorX >= 0 && x + 12 > doorX && x < doorX + 16) continue;
      if (s.kind === 'modern' && x > W - 30) continue;
      if (s.win === 'koshi') { px(x, wy, s.timber, 11, 11); for (let k = 1; k < 11; k += 2) px(x + k, wy + 1, '#f2d9a6', 1, 9); }
      else if (s.win === 'slat') { px(x, wy - 2, '#1c1f26', 12, 13); px(x + 1, wy - 1, '#cfe6f2', 10, 11); px(x + 1, wy - 1, 'rgba(255,255,255,.6)', 3, 1); }
      else { px(x, wy, s.timber, 11, 11); px(x + 1, wy + 1, '#f6f1e6', 9, 9); px(x + 5, wy + 1, s.timber, 1, 9); px(x + 1, wy + 5, s.timber, 9, 1); px(x + 3, wy + 1, s.timber, 1, 9); px(x + 7, wy + 1, s.timber, 1, 9); }
    }
    // The sliding door with its noren, and a paper lantern beside it.
    if (doorX >= 0) {
      px(doorX + 2, base - 21, '#1c1f26', 12, 21); px(doorX + 3, base - 20, '#c9a46a', 10, 20);
      for (let k = 4; k < 13; k += 2) px(doorX + k, base - 20, '#8a5d38', 1, 20); px(doorX + 3, base - 12, '#8a5d38', 10, 1);
      px(doorX + 1, base - 22, s.noren, 14, 8); px(doorX + 6, base - 22, '#00000033', 1, 8); px(doorX + 10, base - 22, '#00000033', 1, 8);
      g.fillStyle = '#ffffff'; g.beginPath(); g.arc(doorX + 8, base - 19, 1.6, 0, 7); g.fill();
      const lx = doorX + 16; px(lx + 1, base - 24, '#2a1a10', 2, 1); px(lx, base - 23, '#e04848', 4, 6); px(lx, base - 21, '#f07a6a', 4, 1); px(lx, base - 17, '#2a1a10', 4, 1);
    }
    // A wooden veranda (engawa), a stone lantern and a bonsai in the garden house.
    if (s.engawa) { px(-2, base - 3, '#8a5d38', W + 4, 3); for (let x = 0; x < W; x += 4) px(x, base - 3, '#6b4424', 1, 3); }
    if (s.garden) {
      px(3, base - 12, '#8a8f9a', 6, 3); px(4, base - 9, '#a8adb8', 4, 3); px(2, base - 14, '#6b707a', 8, 2); px(5, base - 6, '#8a8f9a', 2, 6);
      px(W - 12, base - 6, '#6b4424', 8, 4); px(W - 13, base - 12, '#2f6a3a', 10, 5); px(W - 10, base - 15, '#3a8a3f', 6, 3);
    }
    // The house number on a wooden plate.
    if (b.house) { const nx = doorX >= 0 ? doorX - 10 : 4; px(nx, base - 26, '#3a2616', 9, 10); px(nx + 1, base - 25, '#f4e7c4', 7, 8); text(g, String(b.house), nx + 4.5, base - 21, '#3a2616'); }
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
    // Petals falling from the sakura trees.
    if (!m._sakura) { m._sakura = []; for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) if (m.t[y][x] === 'y') m._sakura.push([x, y]); }
    for (const [sx, sy] of m._sakura) {
      const x0 = sx * T - ox, y0 = sy * T - oy;
      if (x0 < -30 || y0 < -40 || x0 > vw + 30 || y0 > vh + 30) continue;
      for (let k = 0; k < 4; k++) {
        const life = ((now / 2600 + k * 0.27 + sx * 0.13 + sy * 0.07) % 1);
        const px2 = x0 + 8 + Math.sin(now / 500 + k * 2 + sx) * 6 + (k - 1.5) * 5, py2 = y0 - 14 + life * 30;
        g.globalAlpha = life < 0.85 ? 0.9 : (1 - life) * 6; g.fillStyle = k % 2 ? '#ffc4d8' : '#ffe0ea'; g.fillRect(Math.round(px2), Math.round(py2), 2, 1);
      }
      g.globalAlpha = 1;
    }
    // Each house's mailbox (beside its gate).
    for (const hs of m.houses || []) {
      const x = hs.mailbox[0] * T - ox, y = hs.mailbox[1] * T - oy;
      if (x < -20 || y < -30 || x > vw + 20 || y > vh + 20) continue;
      g.fillStyle = '#5a3a22'; g.fillRect(x + 7, y - 2, 2, 14);
      g.fillStyle = '#2a1a10'; g.fillRect(x + 3, y - 9, 10, 8); g.fillStyle = '#8a5d38'; g.fillRect(x + 4, y - 8, 8, 6); g.fillStyle = '#2a1a10'; g.fillRect(x + 5, y - 6, 6, 1); g.fillStyle = '#c62f2f'; g.fillRect(x + 2, y - 10, 12, 2);
    }
    // The gate to Sakura Town: two posts (their tiles), a beam and a plaque between them.
    if (m.gate) {
      const gx = m.gate.x * T - ox, y1 = m.gate.y1 * T - oy - 18, y2 = (m.gate.y2 + 1) * T - oy;
      if (gx > -40 && gx < vw + 40) {
        g.fillStyle = '#a8302a'; g.fillRect(gx + 5, y1 - 6, 6, y2 - y1 + 6); // the beam across the road, seen from above
        g.fillStyle = '#c94a3a'; g.fillRect(gx + 6, y1 - 6, 2, y2 - y1 + 6);
        g.fillStyle = '#2a1a10'; g.fillRect(gx + 2, y1 - 9, 12, 4); g.fillRect(gx + 2, y2 - 4, 12, 4);
        const my = y1 - 24;
        g.fillStyle = '#2a1a10'; g.fillRect(gx - 14, my - 3, 44, 16); g.fillStyle = '#f4e7c4'; g.fillRect(gx - 13, my - 2, 42, 14);
        text(g, 'VOLTARIS', gx + 8, my + 2.5, '#a8302a'); text(g, 'CITY >', gx + 8, my + 9, '#a8302a');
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
