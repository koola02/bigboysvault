// The Draft Game (release 65): the test bed for the Draft Game Library on Game Access. Every uploaded character walks,
// runs and jumps; every building, tree, prop and ground stands in a small world. Four modes: 2D Map (from above, as
// Wild Adventures was), 3D World (the camera turns round the character; static/draft-3d.js), Side View (a jump and
// run) and Showroom (every direction and move of one character side by side, and its size beside the rest).
// One map square is the unit everywhere; a person is about 1.25 squares tall.
(() => {
  const root = document.getElementById('dg');
  const $ = (id) => document.getElementById(id);
  let LIB = [];
  try { LIB = (JSON.parse(root.dataset.lib || '{}').assets || []); } catch (_) { LIB = []; }

  // ------------------------------------------------------------------ pictures
  const pics = new Map();
  function pic(url) {
    if (!pics.has(url)) { const im = new Image(); im.decoding = 'async'; im.src = url; pics.set(url, im); }
    return pics.get(url);
  }
  const ready = (im) => im && (im instanceof HTMLCanvasElement || (im.complete && im.naturalWidth > 0));
  const wOf = (im) => im.naturalWidth || im.width, hOf = (im) => im.naturalHeight || im.height;
  const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };

  // ------------------------------------------------------------------ built-in stand-ins (only for a kind the library has none of)
  function standInSheet() {
    const FW = 64, FH = 80, c = canvas(FW * 9, FH * 4), g = c.getContext('2d');
    const rows = ['down', 'up', 'left', 'right'];
    rows.forEach((dir, r) => {
      for (let f = 0; f < 9; f++) {
        const ph = f < 8 ? (f / 8) * Math.PI * 2 : 0, sw = f < 8 ? Math.sin(ph) : 0, ox = f * FW, oy = r * FH, cx = ox + 32;
        const side = dir === 'left' || dir === 'right', s = dir === 'left' ? -1 : 1;
        g.lineCap = 'round';
        // legs
        g.strokeStyle = '#2c3550'; g.lineWidth = 7;
        const lx = side ? 3 : 6, ls = side ? 9 : 3;
        g.beginPath(); g.moveTo(cx - (side ? 0 : lx), oy + 50); g.lineTo(cx - (side ? 0 : lx) + sw * ls * s, oy + 74 - Math.max(0, -sw) * 3); g.stroke();
        g.beginPath(); g.moveTo(cx + (side ? 0 : lx), oy + 50); g.lineTo(cx + (side ? 0 : lx) - sw * ls * s, oy + 74 - Math.max(0, sw) * 3); g.stroke();
        // body and arms
        g.strokeStyle = '#d8573f'; g.lineWidth = 6;
        g.beginPath(); g.moveTo(cx + (side ? 0 : -13), oy + 32); g.lineTo(cx + (side ? 0 : -15) - sw * 8 * s, oy + 50); g.stroke();
        g.beginPath(); g.moveTo(cx + (side ? 0 : 13), oy + 32); g.lineTo(cx + (side ? 0 : 15) + sw * 8 * s, oy + 50); g.stroke();
        g.fillStyle = '#e0634a'; g.beginPath(); g.roundRect(cx - (side ? 8 : 13), oy + 28, side ? 16 : 26, 25, 7); g.fill();
        // head
        g.fillStyle = '#f2c9a0'; g.beginPath(); g.arc(cx, oy + 19, 11, 0, Math.PI * 2); g.fill();
        g.fillStyle = '#3a2a22';
        if (dir === 'up') { g.beginPath(); g.arc(cx, oy + 18, 11.5, 0, Math.PI * 2); g.fill(); }
        else if (side) { g.beginPath(); g.arc(cx - 3 * s, oy + 15, 10, Math.PI, Math.PI * 2); g.fill(); g.fillRect(cx - 11 * s - (s < 0 ? 0 : 0), oy + 12, 8 * -s, 10); g.fillStyle = '#1b1b24'; g.fillRect(cx + 5 * s - 1, oy + 19, 2.5, 3); }
        else { g.beginPath(); g.arc(cx, oy + 15, 11.5, Math.PI, Math.PI * 2); g.fill(); g.fillStyle = '#1b1b24'; g.fillRect(cx - 5, oy + 19, 2.5, 3); g.fillRect(cx + 3, oy + 19, 2.5, 3); }
      }
    });
    return c;
  }
  function standInGround() {
    const c = canvas(256, 256), g = c.getContext('2d');
    g.fillStyle = '#5c9a43'; g.fillRect(0, 0, 256, 256);
    let s = 7; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 1600; i++) { g.fillStyle = r() < 0.5 ? '#538d3b' : '#6aab4e'; g.fillRect(r() * 256, r() * 256, 2, 3 + r() * 4); }
    for (let i = 0; i < 40; i++) { g.fillStyle = r() < 0.5 ? '#f3e37a' : '#ffffff'; g.fillRect(r() * 256, r() * 256, 2, 2); }
    return c;
  }

  // ------------------------------------------------------------------ the library, read for the game
  const NAMES8 = ['right', 'down-right', 'down', 'down-left', 'left', 'up-left', 'up', 'up-right'];
  function charOf(a) {
    const img = a.builtin || pic(a.url);
    // its rows by camera height (release 66: "down@25" is down seen from 25 degrees up) and direction
    const byElev = {};
    (a.dirs || ['down']).forEach((d, i) => {
      if (!d || d.startsWith('none')) return;
      const [base, up] = d.split('@'), e = Number(up) || 0;
      byElev[e] = byElev[e] || {};
      if (!(base in byElev[e])) byElev[e][base] = i;
    });
    if (!Object.keys(byElev).length) byElev[0] = { down: 0 };
    const elevs = Object.keys(byElev).map(Number).sort((x, y) => x - y);
    return { id: a.id, name: a.name || 'Character', img, model: a.model || '', cols: a.cols || 1, rows: a.rows || 1, byElev, elevs, dirs: byElev[elevs[0]], walk: (a.walk && a.walk.length ? a.walk : null), run: (a.run && a.run.length ? a.run : null), idle: a.idle || 0, fps: a.fps || 10, size: a.size || 1.25, stride: a.stride || 0, runStride: a.runStride || 0, asset: a };
  }
  const CHARS = LIB.filter((a) => a.kind === 'character').map(charOf);
  if (!CHARS.length) CHARS.push(charOf({ id: 'standin', name: 'Stand-In', builtin: standInSheet(), cols: 9, rows: 4, dirs: ['down', 'up', 'left', 'right'], walk: [0, 1, 2, 3, 4, 5, 6, 7], run: [0, 1, 2, 3, 4, 5, 6, 7], idle: 8, fps: 10, size: 1.25 }));
  function thingsOf(kind, make, name, size) {
    const list = LIB.filter((a) => a.kind === kind).map((a) => ({ id: a.id, kind, name: a.name, img: a.url ? pic(a.url) : null, model: a.model || '', size: a.size }));
    return list.length ? list : [{ id: `builtin-${kind}`, kind, name, img: make ? make() : null, model: '', size, builtin: true }];
  }
  const GROUNDS = thingsOf('ground', standInGround, 'Grass', 4);

  // Which row and frame of a character's sheet: `dir` one of eight, `move` stand, walk, run or jump, `elev` the camera's
  // height in degrees (the nearest the sheet has), `cyc` how far through its stride cycle it is (from the ground covered).
  const elevOf = (c, elev) => c.elevs.reduce((best, e) => (Math.abs(e - elev) < Math.abs(best - elev) ? e : best), c.elevs[0]);
  function rowFor(c, dir, elev = 0) {
    const dirs = c.byElev ? c.byElev[elevOf(c, elev)] : c.dirs;
    if (dir in dirs) return { row: dirs[dir], flip: false };
    const mirror = { left: 'right', right: 'left', 'down-left': 'down-right', 'down-right': 'down-left', 'up-left': 'up-right', 'up-right': 'up-left' };
    const side = dir.includes('left') ? 'left' : dir.includes('right') ? 'right' : '';
    const vert = dir.startsWith('down') ? 'down' : dir.startsWith('up') ? 'up' : '';
    if (mirror[dir] && mirror[dir] in dirs) return { row: dirs[mirror[dir]], flip: true };
    if (side && side in dirs) return { row: dirs[side], flip: false };
    if (side && mirror[side] in dirs) return { row: dirs[mirror[side]], flip: true };
    if (vert && vert in dirs) return { row: dirs[vert], flip: false };
    const any = dirs.down ?? Object.values(dirs)[0];
    return { row: any, flip: side === 'left' };
  }
  function frameOf(c, dir, move, t, elev = 0, cyc = null) {
    const { row, flip } = rowFor(c, dir, elev);
    let f = c.idle;
    const list = move === 'run' ? (c.run || c.walk) : c.walk;
    if ((move === 'walk' || move === 'run') && list) f = list[(cyc != null ? Math.floor((((cyc % 1) + 1) % 1) * list.length) : Math.floor(t * c.fps * (move === 'run' ? 1.6 : 1))) % list.length];
    else if (move === 'jump' && list) f = list[Math.floor(list.length / 4) % list.length];
    const iw = wOf(c.img), ih = hOf(c.img), sw = iw / c.cols, sh = ih / c.rows;
    return { sx: Math.min(f, c.cols - 1) * sw, sy: row * sh, sw, sh, flip };
  }
  const dirOfAngle = (a) => NAMES8[((Math.round(a / (Math.PI / 4)) % 8) + 8) % 8];

  // ------------------------------------------------------------------ the world
  function rng(seed) { let s = seed >>> 0; return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  // Release 68 (the owner: "New road replacing the old road. Add new brick flooring on the side. New ground to the old
  // ground ... remove the houses in game draft that block the road", and "The game needs to adjust not the asset"):
  // the town is laid with the Ground Library's pieces (Draft Game Assets/Ground Library, static/draft-ground/*.glb), at
  // their real sizes (metres x M squares). Every piece knows its footprint and walking height, so people and things
  // stand on kerbs, sidewalks, the plaza and the boardwalk.
  const M = 0.68;                                         // map squares per metre
  // id: [width (local X), length (local Z), walking top, centre offset along local X, lift, edge allowance] in metres
  const PIECE = {
    GRD_Road_Asphalt_Straight_8m: [7.4, 8, 0.0, 0, 0.1, 0], GRD_Road_Asphalt_Crossing_8m: [7.4, 8, 0.0, 0, 0.1, 0],
    GRD_Road_Concrete_Straight_8m: [7.4, 8, 0.0, 0, 0.1, 0], GRD_Sidewalk_Brick_Herringbone_8m: [2, 8, 0.085, 1, 0.1, 0],
    GRD_Sidewalk_Concrete_8m: [2, 8, 0.085, 1, 0.1, 0], GRD_Pavement_Stone_Granite_4m: [4, 4, 0.05, 0, 0, 0],
    GRD_Path_Gravel_Granite_8m: [2.5, 8, 0.03, 0, 0, 0], GRD_Path_Gravel_River_8m: [2.5, 8, 0.03, 0, 0, 0],
    GRD_Ground_Sand_8m: [8, 8, 0.03, 0, 0, 0.9], GRD_Walkway_Boardwalk_4m: [2, 4, 0.3, 0, 0, 0], GRD_Plaza_Courtyard_12m: [12, 12, 0.05, 0, 0, 0],
    GRD_Rock_Boulder_A: [1.2, 1.0, 0, 0, 0, 0], GRD_Rock_Boulder_B: [0.8, 0.7, 0, 0, 0, 0], GRD_Rock_Slab_C: [1.5, 0.9, 0, 0, 0, 0],
  };
  const WORLD = { w: 56, h: 56, floors: [], walls: [] };
  // (release 87, the owner: "Tutorial on how to make this bridge on the picture ... deploy it in the draft game on the right
  // side of the map where the plateau is located"): the Stone Bridge Library's canyon bridge (Stone Bridge Tutorials
  // SB01-SB09). Three stone arches over the canyon on the plateau's east edge, 60 m north of the town's line, the canyon
  // river under it. Its numbers come from the library (Models/SB_Bridge_Canyon/SB_Bridge_Canyon.json), in the widened
  // map's metres (x east, y north); the model stands at its real height (abs), not on the ground.
  const BRIDGE = { id: 'SB_Bridge_Canyon', X0: 126, Y0: 60, xW: 105, xE: 147, width: 5.2, parapet: 0.45, parapetH: 0.85, hump: 0.8, hW: 9.332, hE: 8.917,
    springing: 0.5, piers: [[116.7, 119.5], [132.5, 135.3]], cutwater: 1.7 };
  PIECE.SB_Bridge_Canyon = [42, 5.2, 0, 0, 0, 0];
  WORLD.bridges = [BRIDGE];
  WORLD.liftOf = (f) => PIECE[f.id][4];
  // Release 69 (the owner: "Game draft world is currently a flat surface everywhere with no depth or height ... build
  // realistic, uneven 3D terrain ... deploy in game draft. Adjust the flooring type according to their terrain. Expand
  // the game draft map if necessary"): the town (still 56 squares, flat) sits in the middle of a 248 m landscape made in
  // Ground Tutorials 12-17: rolling hills and mountains to the north, a plateau with rocky ground, steep hills and a
  // canyon to the east, desert dunes and forest ground to the west, the beach and a cliff coast to the south, a river
  // bed and a pond basin (water since release 76). Its ground blends soil, dirt, sand, rock and mud by terrain (draft-3d.js).
  // Heights come from terrain_heights.bin: 249 x 249 metres (row 0 = the south edge, column 0 = the west edge, 1 m
  // apart, the town's centre in the middle). The map now runs 80 squares (118 m) out from the town's centre each way.
  // Release 78 (the owner: "Expand the map horizontally - stretch the flat surface in the middle twice its size. Dont add
  // other trees or houses. Keep it as grassy land around it and outside tile floor ... on the side of the road"): the
  // landscape is 41 m wider each way (331 x 249 metres): its middle stretched twice (the flat town 82 -> about 162 m wide),
  // the rest moved out (Ground Library build_12_terrain.py, widen.py). The lessons' and the libraries' own positions
  // (plants, rocks, country houses) are in the old metres: unwarpX turns a map metre back into them, warpX the other way.
  // The town spreads with it: the houses and the town's own pieces twice as far from the middle (TX), the road, its brick
  // sidewalks and the town's edge strips run the new width, the new ground is lawn. The map runs 108 squares each way east-west.
  // Release 88 (the owner: "Extend the map there eastward ... add another mountain ... that fits the cave" and "Extend the
  // northern side of the map as well ... surround it with tall mountains"): the landscape grew 150 m east and 200 m north
  // (Ground Library extend_map.py, Ground Tutorials 18): 481 x 449 metres, x -165..315, y -124..324; its south-west corner,
  // and so every old position, is where it was. The map runs to 7 m inside the new east and north edges.
  const TER = { nx: 481, ny: 449, hx: 165, half: 124, h: null };
  WORLD.x0 = 28 - 108; WORLD.x1 = 28 + 308 * M; WORLD.y0 = 28 - 317 * M; WORLD.y1 = 28 + 80;
  WORLD.ext = { x0: -165, x1: 315, y0: -124, y1: 324 };                   // the landscape's extent (metres)
  WORLD.tx0 = -28; WORLD.tx1 = 84;                                    // the town's ground east-west (map squares; it was 0..56)
  const TX = (x) => 28 + (x - 28) * 2;                               // a town position spread with the wider town
  const unwarpX = (X) => { const a = Math.abs(X), u = Math.min(1, Math.max(0, (a - 72) / 20)); return X - Math.sign(X) * (Math.min(a, 72) / 2 + 10 * (u - u ** 3 + u ** 4 / 2)); };
  const warpX = (X0) => { let lo = -500, hi = 500; for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; if (unwarpX(m) < X0) lo = m; else hi = m; } return (lo + hi) / 2; };
  WORLD.unwarpX = unwarpX; WORLD.warpX = warpX;
  const sqOf = (X, Y) => [28 + warpX(X) * M, 28 - Y * M];           // the lessons' landscape metres (x east, y north) -> map squares
  const sqN = (X, Y) => [28 + X * M, 28 - Y * M];                    // the widened map's own metres -> map squares
  WORLD.terrainAt = (x, y) => {                                       // the landscape's height under a point, in squares
    const h = TER.h; if (!h) return 0;
    const c = Math.max(0, Math.min(TER.nx - 1.001, (x - 28) / M + TER.hx)), r = Math.max(0, Math.min(TER.ny - 1.001, TER.half - (y - 28) / M));
    const c0 = Math.floor(c), r0 = Math.floor(r), fc = c - c0, fr = r - r0, i = r0 * TER.nx + c0;
    const a = h[i] + (h[i + 1] - h[i]) * fc, b = h[i + TER.nx] + (h[i + TER.nx + 1] - h[i + TER.nx]) * fc;
    return (a + (b - a) * fr) * M;
  };
  // Release 97 (5 Dec 2026, the owner: "Delete ... all vegetation except the one in the far background", "Only keep in
  // the game: terrain, floors, the character, all sky"): no plants, houses, buildings, lamps, water, waterfalls or cave;
  // the stone bridge stays. The ground keeps its look: where it is painted grass (grass_density, the grass layers of the
  // old plant density map) and where the map's edge takes the Alps' colour (alps_slopes: how much the ground was reshaped)
  const GRASS = { dens: null, layers: [] }, ALPS = { w: null, grid: null };
  const groundPaintReady = Promise.all([
    fetch('/static/draft-ground/grass_density.json?v=1').then((r) => (r.ok ? r.json() : null)),
    fetch('/static/draft-ground/grass_density.bin?v=1').then((r) => (r.ok ? r.arrayBuffer() : null)),
    fetch('/static/draft-ground/alps_slopes.json?v=1').then((r) => (r.ok ? r.json() : null)),
  ]).then(([dj, b, a]) => {
    if (dj && b) { GRASS.dens = new Uint8Array(b); GRASS.layers = dj.layers; }
    if (a) { ALPS.grid = a.grid; ALPS.w = Uint8Array.from(atob(a.weight_b64), (c) => c.charCodeAt(0)); }
  }).catch(() => {});
  const terrainReady = fetch('/static/draft-ground/terrain_heights.bin?v=7').then((r) => (r.ok ? r.arrayBuffer() : null))
    .then((b) => { if (b && b.byteLength === TER.nx * TER.ny * 4) { TER.h = new Float32Array(b); WORLD.hasTerrain = true; } }).catch(() => {});
  const footprint = (f) => {           // a floor's walkable rectangle in map squares (rotation in quarter turns)
    const [w, d, , ox, , edge] = PIECE[f.id], c = Math.cos(f.rot), s = Math.sin(f.rot);
    const hw = Math.max(0, w / 2 - edge) * M, hd = Math.max(0, d / 2 - edge) * M, cx = f.x + ox * M * c, cy = f.y - ox * M * s;
    const ax = Math.abs(c) > 0.5 ? hw : hd, ay = Math.abs(c) > 0.5 ? hd : hw;
    return { x0: cx - ax, x1: cx + ax, y0: cy - ay, y1: cy + ay };
  };
  // how high the ground is under a point (map squares): the landscape, plus the highest piece there
  // (release 79) zNow: the height the walker is at now; then only floors up to a step above it count (a building's upper
  // floors and stairs are above the shop: the shop's floor is the one under you, until you climb the stairs)
  WORLD.heightAt = (x, y, zNow) => {
    let h = 0;
    for (const f of WORLD.floors) {
      if (f.id.startsWith('GRD_Rock') || f.abs != null) continue;          // (release 87) the bridge: its road is decks
      const r = f.rect; if (x < r.x0 || x > r.x1 || y < r.y0 || y > r.y1) continue;
      const [, , top, , lift] = PIECE[f.id]; h = Math.max(h, (top + lift) * M);
    }
    let best = WORLD.terrainAt(x, y) + h;
    const lim = zNow == null ? 1e9 : zNow + 0.42 * M;
    for (const d of WORLD.decks) if (x > d.x0 && x < d.x1 && y > d.y0 && y < d.y1 && d.h > best && d.h <= lim) best = d.h;      // (release 87) the stone bridge's road
    return best;
  };
  function layFloors() {
    const add = (id, x, y, deg = 0) => { const f = { id, x, y, rot: (deg * Math.PI) / 180 }; f.rect = footprint(f); WORLD.floors.push(f); return f; };
    const R = 28, S = 8 * M;                                         // the main street's centre line (y) and one 8 m piece
    // the main asphalt road (lesson 1) east-west, a zebra crossing in the middle, brick herringbone sidewalks both sides
    for (let i = -10; i <= 10; i++) {                              // (release 78: 21 pieces, the town's new width; was 11)
      const x = R + i * S;
      add(i === 0 ? 'GRD_Road_Asphalt_Crossing_8m' : 'GRD_Road_Asphalt_Straight_8m', x, R, 90);
      add('GRD_Sidewalk_Brick_Herringbone_8m', x, R - 3.7 * M, 90);
      add('GRD_Sidewalk_Brick_Herringbone_8m', x, R + 3.7 * M, 270);
    }
    const north = R - 5.7 * M, south = R + 5.7 * M;                  // the sidewalks' outer edges
    // north of the crossing: the plaza, then a cobblestone lane up to the edge of town, with granite aprons
    // (release 78, the owner: "Move the house on the same side of the town and fill the other area with pavement stone
    // granite - plaza courtyard in the middle. With lampost on each corner"): the houses in the west half; the east half a
    // granite square (the town's ground, draft-3d.js) with the plaza in its middle (PX), a lamppost at each of its corners
    const pz = north - 6 * M, PX = 56; add('GRD_Plaza_Courtyard_12m', PX, pz);
    // (release 88, the owner: "Between the town's commercial building and a residential house, add a connecting road that
    // runs adjacent to the existing road heading north toward the next town"): from the main road's crossing, between the
    // houses (west) and the square's commercial buildings (east), an asphalt road runs north up the valley (graded to the
    // town's level) to the new town's ground; it replaces the cobblestone lane that ran a short way north from the crossing
    const NT = { Y: 232, X0: -64, X1: 64, Y0: 204, Y1: 260 };            // the new town (metres): its crossing and its paved ground
    WORLD.newTown = NT;
    for (let y = north - S / 2; y > 28 - (NT.Y1 + 4) / M * M * 1 - 0.01 && y > 28 - (NT.Y1 + 4) * M; y -= S) {
      const Y = (28 - y) / M;
      if (Math.abs(Y - NT.Y) < 4) continue;                              // the new town's crossing goes there
      add('GRD_Road_Asphalt_Straight_8m', R, y, 0);
    }
    // the new town (release 88: "add another adjacent road and a granite-paved ground surface around it. Do not add any
    // houses or buildings yet"): an east-west road across the north road, a zebra crossing where they meet, and granite
    // paving all round them; nothing built yet
    const [, ny] = [0, 28 - NT.Y * M];
    add('GRD_Road_Asphalt_Crossing_8m', R, ny, 0);
    for (let X = NT.X0 + 4; X <= NT.X1 - 4; X += 8) if (Math.abs(X) > 5) add('GRD_Road_Asphalt_Straight_8m', 28 + X * M, ny, 90);
    for (let X = NT.X0 + 2; X < NT.X1; X += 4) for (let Y = NT.Y0 + 2; Y < NT.Y1; Y += 4) {
      if (Math.abs(X) < 4.2 || Math.abs(Y - NT.Y) < 4.2) continue;        // the roads (7.4 m wide)
      add('GRD_Pavement_Stone_Granite_4m', 28 + X * M, 28 - Y * M);
    }
    // (release 78, the owner: "Why are there random floors around plaza courtyard? ... the pavement stone sandstone with many
    // lampost? Remove them too"): the plaza's tile surrounds and the sandstone promenade with the lamp showcase removed
    // south: a river-gravel path behind the south houses
    for (let k = -10; k <= 10; k++) add('GRD_Path_Gravel_River_8m', R + k * S, 39.6, 90);   // (release 78: the new width)
    // west: a muddy farm track and a dirt footpath to the promenade; east: a concrete service road with sidewalks
    // (release 78: the muddy farm track, the dirt footpath, the dirt patches and the rocky patches removed: the owner, "Remove the unnecessary flooring")
    const cy = south + 4 * M; add('GRD_Road_Concrete_Straight_8m', TX(50), cy, 0);
    add('GRD_Sidewalk_Concrete_8m', TX(50) - 3.7 * M, cy, 180); add('GRD_Sidewalk_Concrete_8m', TX(50) + 3.7 * M, cy, 0);
    // the beach along the south edge: sand dunes with a boardwalk on posts
    // (release 81) not in the east half: the seafront promenade in front of the beachfront homes is paved (draft-3d.js)
    for (let k = -7; k < 21; k++) if (2 + k * 4 < 26) add('GRD_Ground_Sand_8m', 2 + k * 4, 52.6 + ((k + 14) % 2) * 0.6, ((k + 28) % 4) * 90);   // (release 78: the new width)   // overlapping, so the beach reads as one
    for (let k = -10; k < 30; k++) if (2.36 + k * 4 * M < 27.0) add('GRD_Walkway_Boardwalk_4m', 2.36 + k * 4 * M, 52.6, 90);
    // the rocky edge along the north, with a grey-gravel lane behind the north houses
    for (let k = -10; k <= 10; k++) { const x = R + k * S; if (Math.abs(x - R) > 4 && !(x > 37.5 && x < 76.5)) add('GRD_Path_Gravel_Granite_8m', x, 5.0, 90); }   // (release 79: not behind the square's buildings)   // (release 75: north of the bungalows)
    // (release 78: the loose rocks that lay on the town's soil removed: the town is paved)
  }
  const onFloor = (x, y, pad) => WORLD.floors.some((f) => !f.id.startsWith('GRD_Rock') && x > f.rect.x0 - pad && x < f.rect.x1 + pad && y > f.rect.y0 - pad && y < f.rect.y1 + pad);

  WORLD.decks = [];                                                    // (release 87) the stone bridge's road, in thin steps
  function buildWorld() {
    layFloors(); layRocks(rng(69)); layNewRocks(rng(88)); layBridge();
    for (const f of WORLD.floors) f.rect = f.rect || footprint(f);
    if (ALPS.w) WORLD.alpsWeight = alpsWm;                              // (the ground's colour reads it: draft-3d.js)
    WORLD.onFloor = onFloor;
    grassMap();
  }
  // (release 97: the grass blades are gone; the ground is still painted grass by this map)
  // Release 71 (the owner: "Fill ground with same height small grass not just patches. Moving forward grounds where
  // grasses usually grow will have 80% grass. Non grass area of the same ground should be just on the same area"):
  // one map, half a metre a cell, of where the short grass grows. Wherever grass grows (the density maps' grasses, the
  // town's soil) 80% of the ground is grass; the bare 20% lies in whole patches that never move. The landscape's ground
  // is painted grass from this map, and the grass blades stand on the same cells, so both agree everywhere.
  // (AM08) how much the ground changed here (0..255; the Alpine slopes), at map metres X east, Y north
  function alpsWm(X, Y) { const A = ALPS; if (!A.w) return 0; const g = A.grid, i = Math.round(X - g.x0), j = Math.round(Y - g.y0); return i < 0 || j < 0 || i >= g.nx || j >= g.ny ? 0 : A.w[j * g.nx + i]; }
  function grassMap() {
    const N = 962, NY = 898, H = 165.5, HY = 124.5, out = new Uint8Array(N * NY * 4), L = GRASS.layers, dens = GRASS.dens;   // (release 88: 481 x 449 m)
    const gi = ['GRS_Lawn', 'GRS_Medium', 'GRS_TallWild', 'GRS_Meadow', 'GRS_Sparse', 'GRS_Dry', 'GRS_Tropical', 'GRS_Ornamental', 'GRS_Reeds'].map((n) => L.indexOf(n)).filter((i) => i >= 0);
    const di = L.indexOf('GRS_Dry'), NL = L.length, NP = 249;
    const h2 = (a, b) => { let h = (a * 374761393 + b * 668265263) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
    const vn = (x, y) => { const i = Math.floor(x), j = Math.floor(y); let fx = x - i, fy = y - j; fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy); const a = h2(i, j) + (h2(i + 1, j) - h2(i, j)) * fx, b = h2(i, j + 1) + (h2(i + 1, j + 1) - h2(i, j + 1)) * fx; return a + (b - a) * fy; };
    const sm = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
    const grow = new Float32Array(N * NY), dry = new Float32Array(N * NY), bare = new Float32Array(N * NY);
    // (release 88) where the laid pieces are (roads, paving), on the same half-metre cells, built once: a lookup instead of
    // asking every piece for every cell (the map is 2.6 times bigger)
    const laid = new Uint8Array(N * NY);
    for (const f of WORLD.floors) {
      if (f.id.startsWith('GRD_Rock') || !f.rect) continue;
      const c0 = Math.max(0, Math.floor(((f.rect.x0 - 28) / M + H) * 2) - 1), c1 = Math.min(N - 1, Math.ceil(((f.rect.x1 - 28) / M + H) * 2) + 1);
      const r0 = Math.max(0, Math.floor((HY - (f.rect.y1 - 28) / M) * 2) - 1), r1 = Math.min(NY - 1, Math.ceil((HY - (f.rect.y0 - 28) / M) * 2) + 1);
      for (let r = r0; r <= r1; r++) laid.fill(1, r * N + c0, r * N + c1 + 1);
    }
    for (let r = 0; r < NY; r++) for (let c = 0; c < N; c++) {
      const X = -H + 0.25 + c * 0.5, Y = -HY + 0.25 + r * 0.5, k = r * N + c, X0 = unwarpX(X);
      if (X > -1 && X * M + 28 < WORLD.tx1 + 0.6 && 28 - Y * M > 49 && 28 - Y * M < 57.45) continue;           // (release 81) the seafront promenade: paved, no grass
      bare[k] = 0.62 * vn(X / 5.5 + 31, Y / 5.5 + 7) + 0.38 * vn(X / 2.1 + 3, Y / 2.1 + 51);        // patches about 3-6 m across
      if (Math.abs(X0) < 43 && Math.abs(Y) < 43) continue;                 // the town (in the lessons' metres): paved, no grass
      if (X > 165 || Y > 124) {      } else if (X > 165 || Y > 124) {
        // (release 88) the new ground: grass wherever it is gentle enough and not too high (no density maps there); the
        // valley's new town ground, the road and the cave's gorge are cleared by their own pieces (onFloor below)
        const x = 28 + X * M, y = 28 - Y * M, h0 = WORLD.terrainAt(x, y) / M;
        const sl = Math.hypot(WORLD.terrainAt(x + 0.5 * M, y) / M - h0, WORLD.terrainAt(x, y + 0.5 * M) / M - h0) / 0.5;
        grow[k] = (1 - sm(0.45, 0.7, sl)) * (1 - sm(60, 80, h0)); dry[k] = 0.15 * vn(X / 30, Y / 30);
        if (laid[k]) grow[k] = 0;
      } else if (ALPS.w && alpsWm(X, Y) > 128) {
        // (AM08) the Alpine slopes (the reshaped edge): grass only where it is gentle enough (the rest is rock and forest)
        const x = 28 + X * M, y = 28 - Y * M, h0 = WORLD.terrainAt(x, y) / M;
        const sl = Math.hypot(WORLD.terrainAt(x + 0.5 * M, y) / M - h0, WORLD.terrainAt(x, y + 0.5 * M) / M - h0) / 0.5;
        grow[k] = (1 - sm(0.45, 0.7, sl)) * (laid[k] ? 0 : 1); dry[k] = 0.15 * vn(X / 30, Y / 30);
      } else if (dens) {
        const pc = Math.max(0, Math.min(NP - 1, Math.round(X0 + 124))), pr = Math.max(0, Math.min(NP - 1, Math.round(Y + 124))), o = (pr * NP + pc) * NL;
        let s = 0; for (const i of gi) s += dens[o + i];
        grow[k] = laid[k] ? 0 : sm(0.17, 0.3, s / 255); dry[k] = di >= 0 && s > 0 ? Math.min(1, dens[o + di] / s * 1.4) : 0;   // (release 88: not under the new road)
        // (release 92, the owner: "Grass strips more") the road north's corridor, levelled in release 88 (|X| < 22 m, its
        // banks easing out over 14 m more, Y 41-124 m), kept the old ground's plan, which had no grass there: bare brown
        // strips along the road. There, as on the new ground: grass wherever the ground is gentle and nothing is laid.
        if (!laid[k] && Math.abs(X) < 36 && Y > 41) {
          const x = 28 + X * M, y = 28 - Y * M, h0 = WORLD.terrainAt(x, y) / M;
          const sl = Math.hypot(WORLD.terrainAt(x + 0.5 * M, y) / M - h0, WORLD.terrainAt(x, y + 0.5 * M) / M - h0) / 0.5;
          grow[k] = Math.max(grow[k], (1 - sm(0.45, 0.7, sl)) * (1 - sm(60, 80, h0)));
        }
      }
    }
    // the bare fifth: the lowest 20% of the patch noise over the growing ground
    const vals = []; for (let k = 0; k < N * NY; k += 7) if (grow[k] > 0.5) vals.push(bare[k]);
    vals.sort((a, b) => a - b); const q = vals.length ? vals[Math.floor(vals.length * 0.2)] : 0;
    for (let k = 0; k < N * NY; k++) { out[k * 4] = Math.round(255 * grow[k] * sm(q - 0.012, q + 0.012, bare[k])); out[k * 4 + 1] = Math.round(255 * dry[k]); out[k * 4 + 3] = 255; }
    WORLD.grassMap = { data: out, n: N, ny: NY, half: H, halfY: HY };
  }
  // (release 69) boulders from the rock kit, scaled up (the game adjusts, not the asset): on the rocky ground, along the
  // canyon floor, at the mountains' feet
  function layRocks(r) {
    if (!WORLD.hasTerrain) return;
    const CANYON = [[88, 130], [92, 90], [84, 60], [90, 30], [86, 0], [92, -30], [86, -60], [90, -90], [88, -130]];
    const canyonX = (Y) => { for (let i = 0; i < CANYON.length - 1; i++) { const [xa, ya] = CANYON[i], [xb, yb] = CANYON[i + 1]; if (Y <= ya && Y >= yb) return xa + (xb - xa) * (ya - Y) / (ya - yb); } return 88; };
    const ids = ['GRD_Rock_Boulder_A', 'GRD_Rock_Boulder_B', 'GRD_Rock_Slab_C'];
    const put = (X, Y, s) => {
      const [x, y] = sqOf(X, Y), id = ids[Math.floor(r() * 3)];
      const f = { id, x, y, rot: r() * Math.PI * 2, s }; f.rect = footprint(f); WORLD.floors.push(f);
      WORLD.walls.push({ cx: x, cy: y, r: PIECE[id][0] * M * 0.4 * s });
    };
    for (let k = 0; k < 16; k++) put(62 + r() * 22, 6 + r() * 26, 1.6 + r() * 2.2);
    for (let k = 0; k < 14; k++) { const Y = -100 + k * 15 + r() * 6; put(canyonX(Y) + (r() - 0.5) * 7, Y, 1.4 + r() * 2); }
    for (let k = 0; k < 10; k++) { let X = -60 + r() * 120; if (Math.abs(X) < 12) X += X < 0 ? -12 : 12; put(X, 80 + r() * 8, 2 + r() * 2.5); }
  }
  // (release 87) the stone bridge: the model at its own height; its road as thin decks that follow the hump (0.4 m
  // apart: each a step of a few millimetres); the parapets and the piers as walls, each only for the height it stands at
  // (under the bridge, on the canyon's floor, you walk between the piers and under the arches; on it, you can't fall off)
  function layBridge() {
    const B = BRIDGE, [bx, by] = sqN(B.X0, B.Y0), hw = B.width / 2, inner = hw - B.parapet;
    const deckZ = (X) => { const t = Math.max(0, Math.min(1, (X - B.xW) / (B.xE - B.xW))); return B.hW + (B.hE - B.hW) * t + B.hump * Math.sin(Math.PI * t); };
    const f = { id: B.id, x: bx, y: by, rot: 0, abs: 0 };
    f.rect = { x0: sqN(B.xW, 0)[0], x1: sqN(B.xE, 0)[0], y0: by - hw * M, y1: by + hw * M }; WORLD.floors.push(f);
    let lo = 1e9, hi = -1e9;
    for (let X = B.xW - 0.4; X < B.xE + 0.4; X += 0.4) {
      const z = (deckZ(X + 0.2) + 0.015) * M; lo = Math.min(lo, z); hi = Math.max(hi, z);
      WORLD.decks.push({ x0: 28 + X * M, x1: 28 + (X + 0.4) * M + 0.002, y0: by - inner * M, y1: by + inner * M, h: z, kind: 'bridge' });
    }
    for (const s of [-1, 1]) {
      const ya = by + s * inner * M, yb = by + s * hw * M;
      WORLD.walls.push({ x0: 28 + B.xW * M, x1: 28 + B.xE * M, y0: Math.min(ya, yb), y1: Math.max(ya, yb), thin: true, kind: 'bridge', zmin: lo - 0.6 * M, zmax: hi + 1.5 * M });
    }
    for (const [p0, p1] of B.piers) WORLD.walls.push({ x0: 28 + p0 * M, x1: 28 + p1 * M, y0: by - (hw + B.cutwater * 0.6) * M, y1: by + (hw + B.cutwater * 0.6) * M, kind: 'bridge', zmin: -9 * M, zmax: B.springing * M });
    WORLD.bridgeDeck = deckZ;
  }
  // (release 88) boulders on the new ground's rocky slopes: the mountains' flanks round the north valley and the east
  // massif, a few on the valley's knolls; scaled up from the rock kit like the others
  function layNewRocks(r) {
    if (!WORLD.hasTerrain) return;
    const ids = ['GRD_Rock_Boulder_A', 'GRD_Rock_Boulder_B', 'GRD_Rock_Slab_C'];
    let n = 0;
    for (let k = 0; k < 900 && n < 70; k++) {
      const X = -160 + r() * 470, Y = -100 + r() * 418, id = ids[Math.floor(r() * 3)], s = 1.6 + r() * 2.6, turn = r();
      if (X <= 165 && Y <= 124) continue;
      const [x, y] = sqN(X, Y); if (x < WORLD.x0 + 1 || x > WORLD.x1 - 1 || y < WORLD.y0 + 1 || y > WORLD.y1 - 1) continue;
      const h = WORLD.terrainAt(x, y) / M, sl = Math.hypot(WORLD.terrainAt(x + M, y) / M - h, WORLD.terrainAt(x, y + M) / M - h);
      if (sl < 0.35 || sl > 0.9 || h < 3 || h > 75) continue;                    // on the rocky slopes
      if (Math.abs(X) < 14 && Y < 280) continue;                                 // never on the road's valley
      const f = { id, x, y, rot: turn * Math.PI * 2, s }; f.rect = footprint(f); WORLD.floors.push(f);
      WORLD.walls.push({ cx: x, cy: y, r: PIECE[id][0] * M * 0.4 * s }); n++;
    }
  }
  // (release 82) the walls in a grid of 4-square cells, built once the world is: each step looks only at its own cell's
  // walls (a few dozen instead of all four thousand: the phone's frame time)
  let wallGrid = null, wallGridN = -1;
  const WG = 4;
  function wallsNear(x, y) {
    if (!wallGrid || wallGridN !== WORLD.walls.length) {
      wallGrid = new Map(); wallGridN = WORLD.walls.length;
      for (const w of WORLD.walls) {
        const pad = 0.5, x0 = ('r' in w ? w.cx - w.r : w.x0) - pad, x1 = ('r' in w ? w.cx + w.r : w.x1) + pad, y0 = ('r' in w ? w.cy - w.r : w.y0) - pad, y1 = ('r' in w ? w.cy + w.r : w.y1) + pad;
        for (let cx = Math.floor(x0 / WG); cx <= Math.floor(x1 / WG); cx++) for (let cy = Math.floor(y0 / WG); cy <= Math.floor(y1 / WG); cy++) {
          const k = cx * 4096 + cy; if (!wallGrid.has(k)) wallGrid.set(k, []); wallGrid.get(k).push(w);
        }
      }
    }
    return wallGrid.get(Math.floor(x / WG) * 4096 + Math.floor(y / WG)) || [];
  }
  function collide(e) {
    for (const w of wallsNear(e.x, e.y)) {
      if ('r' in w) {
        const dx = e.x - w.cx, dy = e.y - w.cy, d = Math.hypot(dx, dy), m = w.r + 0.28;
        if (d < m && d > 1e-6) { e.x = w.cx + (dx / d) * m; e.y = w.cy + (dy / d) * m; }
      } else {
        if (w.zmin != null) { const ef = e.floor != null ? e.floor : WORLD.terrainAt(e.x, e.y); if (ef < w.zmin - 0.2 * M || ef > w.zmax) continue; }   // (release 79) another storey's wall
        const m = w.thin ? 0.16 : 0.25, mf = w.thin ? 0.16 : 0.2;          // (release 75) house walls: slim margins; (release 82) 0.16, so the character's body never overlaps a wall
        if (e.x > w.x0 - m && e.x < w.x1 + m && e.y > w.y0 - mf && e.y < w.y1 + m) {
          const push = [[e.x - (w.x0 - m), -1, 0], [w.x1 + m - e.x, 1, 0], [e.y - (w.y0 - mf), 0, -1], [w.y1 + m - e.y, 0, 1]].sort((p, q) => p[0] - q[0])[0];
          e.x += push[1] * push[0]; e.y += push[2] * push[0];
        }
      }
    }
    e.x = Math.max(WORLD.x0, Math.min(WORLD.x1, e.x)); e.y = Math.max(WORLD.y0, Math.min(WORLD.y1, e.y));
  }
  // (release 69) slopes: steeper than 40 degrees can't be climbed (cliffs, canyon walls, peaks); the step slides along
  // the slope if it can; 30-40 degrees uphill is slow going. Going down is always allowed.
  const MAX_CLIMB = Math.tan((40 * Math.PI) / 180), SLOW_CLIMB = Math.tan((30 * Math.PI) / 180);
  function climb(e, ox, oy) {
    if (!WORLD.hasTerrain) return;
    // (release 87) on a deck well above the ground (the stone bridge over the canyon), the ground's slope and water below don't apply
    if (e.floor != null && e.floor > WORLD.terrainAt(ox, oy) + 0.5 * M) return;
    const h0 = WORLD.terrainAt(ox, oy), rise = (x, y) => { const d = Math.hypot(x - ox, y - oy); return d < 1e-6 ? 0 : (WORLD.terrainAt(x, y) - h0) / d; };
    if (rise(e.x, e.y) > MAX_CLIMB) {
      if (rise(e.x, oy) <= MAX_CLIMB && Math.abs(e.x - ox) > 1e-4) e.y = oy;
      else if (rise(ox, e.y) <= MAX_CLIMB && Math.abs(e.y - oy) > 1e-4) e.x = ox;
      else { e.x = ox; e.y = oy; }
    }
    if (rise(e.x, e.y) > SLOW_CLIMB) { e.x = ox + (e.x - ox) * 0.55; e.y = oy + (e.y - oy) * 0.55; }
  }

  // ------------------------------------------------------------------ what is kept between visits
  const SAVED = (() => { try { return JSON.parse(localStorage.getItem('draftGame') || '{}'); } catch (_) { return {}; } })();
  // (release 73) the sky: a clock (Time Of Day jumps it), how long a day lasts, the weather
  const TOD = { dawn: 5.6, day: 10.5, sunset: 18.9, night: 22.5 };
  const opt = { grid: !!SAVED.grid, tod: TOD[SAVED.tod] != null ? SAVED.tod : 'day',
    sky: { speed: [0, 48, 24, 6].includes(SAVED.daylen) ? SAVED.daylen : 24, weather: ['clear', 'fair', 'cloudy', 'overcast', 'hazy'].includes(SAVED.weather) ? SAVED.weather : 'fair', jump: TOD[SAVED.tod] ?? TOD.day }, view: ['level', 'raised', 'high'].includes(SAVED.view) ? SAVED.view : 'raised', zoom: 1, camSens: [0.6, 1, 1.5].includes(SAVED.camSens) ? SAVED.camSens : (matchMedia('(pointer: coarse)').matches ? 1.15 : 1),   // (release 82) camera speed
    indoorView: 'room' };   // (release 83) inside: the room camera under the ceiling, or the cut-away view
  let me = CHARS.find((c) => c.id === SAVED.char) || CHARS[0];
  const keep = () => { try { localStorage.setItem('draftGame', JSON.stringify({ grid: opt.grid, tod: opt.tod, daylen: opt.sky.speed, weather: opt.sky.weather, char: me.id, camSens: opt.camSens, indoorView: opt.indoorView })); } catch (_) { /* private browsing */ } };

  // ------------------------------------------------------------------ people: the player (release 97: no walkers)
  const P = { c: me, x: 28.5, y: 33, z: 0, vz: 0, face: Math.PI / 2, move: 'stand', t: 0 };

  // ------------------------------------------------------------------ input: keys, the D-pad, Jump, Run, Select
  const keys = new Set();
  const pad = { x: 0, y: 0 };
  let runToggle = false, jumpQueued = false;
  const runOn = () => runToggle || keys.has('Shift');
  addEventListener('keydown', (e) => {
    if ($('dgMenu').hidden === false) { if (e.key === 'Escape' || e.key === 'Enter' || e.key === 'Tab') { e.preventDefault(); closeMenu(); } return; }
    const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    if (k === ' ' || k === 'Spacebar') { e.preventDefault(); if (!keys.has(' ')) jumpQueued = true; keys.add(' '); return; }
    if (k === 'Enter' || k === 'Tab' || k === 'Escape') { e.preventDefault(); openMenu(); return; }
    if (k === 'r') { setRun(!runToggle); return; }
    if (k === '+' || k === '=') { opt.zoom = Math.min(2.5, opt.zoom * 1.15); if (view3d && view3d.rig) view3d.rig.zoom(0.87); }     // (release 82) the camera comes closer
    if (k === '-' || k === '_') { opt.zoom = Math.max(0.5, opt.zoom / 1.15); if (view3d && view3d.rig) view3d.rig.zoom(1.15); }
    if (k.startsWith('Arrow')) e.preventDefault();
    keys.add(k);
  });
  addEventListener('keyup', (e) => { const k = e.key.length === 1 ? e.key.toLowerCase() : e.key; keys.delete(k); if (k === ' ') keys.delete(' '); });
  addEventListener('blur', () => { keys.clear(); pad.x = pad.y = 0; padId = null; knob = [0, 0]; drawPad(); });
  function inputVec() {
    let x = pad.x, y = pad.y;
    if (keys.has('ArrowLeft') || keys.has('a')) x -= 1;
    if (keys.has('ArrowRight') || keys.has('d')) x += 1;
    if (keys.has('ArrowUp') || keys.has('w')) y -= 1;
    if (keys.has('ArrowDown') || keys.has('s')) y += 1;
    const m = Math.hypot(x, y); return m > 1 ? [x / m, y / m] : [x, y];
  }
  const padEl = $('dgPad');
  let padId = null;
  // (release 84, the owner: "Replace the current on-screen D-pad with a modern, mobile-friendly virtual joystick") the
  // thumbstick follows the finger inside its base (360 degrees); past a small dead zone the player walks that way at one
  // even speed in every direction (the direction only, never a half speed: diagonals as fast as straight); let go and
  // the stick springs back and the player stops at once. Its own touches never reach the camera.
  const knobEl = $('dgKnob');
  let knob = [0, 0];
  function padAt(e) {
    const r = padEl.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2, R = r.width / 2;
    const reach = R * 0.62;                                                  // how far the thumbstick travels
    let kx = e.clientX - cx, ky = e.clientY - cy; const km = Math.hypot(kx, ky);
    if (km > reach) { kx *= reach / km; ky *= reach / km; }
    knob = [kx, ky];
    const m = km / reach;
    if (m < 0.18) { pad.x = pad.y = 0; } else { pad.x = kx / Math.hypot(kx, ky); pad.y = ky / Math.hypot(kx, ky); }
    drawPad();
  }
  function drawPad() {
    knobEl.style.transform = `translate(${knob[0].toFixed(1)}px, ${knob[1].toFixed(1)}px)`;
    padEl.classList.toggle('on', padId != null);
  }
  padEl.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); padId = e.pointerId; padEl.setPointerCapture(e.pointerId); padAt(e); });
  padEl.addEventListener('pointermove', (e) => { if (e.pointerId === padId) { e.stopPropagation(); padAt(e); } });
  const padUp = (e) => { if (e.pointerId !== padId) return; padId = null; pad.x = pad.y = 0; knob = [0, 0]; drawPad(); };
  padEl.addEventListener('pointerup', padUp); padEl.addEventListener('pointercancel', padUp);
  const jumpEl = $('dgJump'), runEl = $('dgRun');
  jumpEl.addEventListener('pointerdown', (e) => { e.preventDefault(); jumpQueued = true; jumpEl.classList.add('on'); });
  for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) jumpEl.addEventListener(ev, () => jumpEl.classList.remove('on'));
  function setRun(v) { runToggle = v; runEl.setAttribute('aria-pressed', String(v)); }
  runEl.addEventListener('click', () => setRun(!runToggle));
  $('dgSelect').addEventListener('click', openMenu);
  for (const b of [jumpEl, runEl, $('dgSelect')]) b.addEventListener('contextmenu', (e) => e.preventDefault());

  // ------------------------------------------------------------------ the player moves (map squares; 3D World turns the D-pad by its camera)
  const WALK = 3.2, RUN = 6.2, JUMP = 7.4, GRAV = 24;
  // Release 66 (the owner: "Change the speed for walking that matches their actual steps - theyre currently looking
  // like gliding"): a character with known strides walks at 1.1 stride cycles a second and runs at 1.6, and its
  // animation goes by the ground it covers, so the feet never slide. Without strides, the old speeds and its own fps.
  // Release 68 (the owner: "Double the walking and running speed of characters"): twice as fast, for the player and
  // the walkers. The steps still come from the ground covered, so the legs move twice as fast too (no gliding).
  const WALK_CAD = 1.1, RUN_CAD = 1.6, SPEED_X = 2;
  const speedOf = (c, run) => SPEED_X * (run ? (c.runStride ? c.runStride * RUN_CAD : RUN) : (c.stride ? c.stride * WALK_CAD : WALK));
  function stepCycle(e, dist, run, dt) {
    const c = e.c, st = run ? c.runStride || c.stride : c.stride, list = (run ? c.run || c.walk : c.walk) || [0];
    e.cyc = (e.cyc || 0) + (st ? dist / st : (dt * c.fps * (run ? 1.6 : 1)) / list.length);
  }
  let view3d = null;
  function stepPlayer(dt) {
    let [ix, iy] = inputVec();
    if (view3d) [ix, iy] = view3d.toWorld(ix, iy);
    const moving = ix || iy, sp = speedOf(P.c, runOn());
    if (moving) {
      const ox = P.x, oy = P.y; P.face = Math.atan2(iy, ix);
      // (release 82: the fix for passing through walls) the move in small steps, each one checked: a long step (running,
      // a slow frame) could cross a thin wall in one go and come out on its far side
      const n = Math.max(1, Math.ceil((sp * dt) / 0.08)), sdt = dt / n;
      for (let k = 0; k < n; k++) {
        const sx = P.x, sy = P.y; P.x += ix * sp * sdt; P.y += iy * sp * sdt;
        collide(P); climb(P, sx, sy);
        const f0 = P.floor;
        P.floor = WORLD.heightAt(P.x, P.y, P.floor != null ? P.floor : WORLD.heightAt(P.x, P.y, WORLD.terrainAt(P.x, P.y)));   // (each step: the walls of the storey you're on)
        if (P.floor !== f0) collide(P);         // (a new storey's walls, checked at once: up a stair, its walls start here)
      }
      stepCycle(P, Math.hypot(P.x - ox, P.y - oy), runOn(), dt);
    }
    P.floor = WORLD.heightAt(P.x, P.y, P.floor != null ? P.floor : WORLD.heightAt(P.x, P.y, WORLD.terrainAt(P.x, P.y)));   // (release 79) the floor under you: the stairs take you up
    if (jumpQueued && P.z <= 0) P.vz = JUMP;
    jumpQueued = false;
    if (P.z > 0 || P.vz > 0) { P.vz -= GRAV * dt; P.z = Math.max(0, P.z + P.vz * dt); if (P.z === 0) P.vz = 0; }
    P.move = P.z > 0 ? 'jump' : moving ? (runOn() ? 'run' : 'walk') : 'stand';
    P.t += dt;
  }

  // ------------------------------------------------------------------ the screen
  let VW = 0, VH = 0;
  function resize() { VW = innerWidth; VH = innerHeight; if (view3d) view3d.resize(VW, VH); }
  addEventListener('resize', resize); resize();

  // ------------------------------------------------------------------ the selection menu
  function el(tag, cls, text) { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function seg(opts, get, set) {
    const s = el('div', 'dg-seg');
    for (const [v, label] of opts) {
      const b = el('button', null, label); b.type = 'button'; b.dataset.v = String(v); b.setAttribute('aria-pressed', String(get() === v));
      b.addEventListener('click', () => { set(v); s.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b))); keep(); });
      s.append(b);
    }
    return s;
  }
  function charCard(c) {
    const b = el('button', 'dg-card'); b.type = 'button'; b.setAttribute('aria-pressed', String(c === me));
    const cvs = canvas(176, 220); b.append(cvs, el('span', null, c.name));
    const paint = () => { if (!ready(c.img)) return setTimeout(paint, 200); const x = cvs.getContext('2d'), fr = frameOf(c, 'down', 'stand', 0), s = Math.min(176 / fr.sw, 220 / fr.sh), w = fr.sw * s, h = fr.sh * s; x.clearRect(0, 0, 176, 220); x.imageSmoothingQuality = 'high'; x.drawImage(c.img, fr.sx, fr.sy, fr.sw, fr.sh, (176 - w) / 2, 220 - h, w, h); };
    paint();
    b.addEventListener('click', () => { pickChar(c); $('dgChars').querySelectorAll('.dg-card').forEach((x) => x.setAttribute('aria-pressed', String(x === b))); });
    return b;
  }
  function buildMenu() {
    const ch = $('dgChars'); ch.textContent = '';
    const grid = el('div', 'dg-grid'); CHARS.forEach((c) => grid.append(charCard(c))); ch.append(grid);
    if (!LIB.some((a) => a.kind === 'character')) ch.append(el('p', 'dg-empty', 'Upload characters on Game Access to play as them.'));
    const op = $('dgOpts'); op.textContent = '';
    const row = (label, s) => { const r = el('div', 'dg-opt'); r.append(el('b', null, label), s); op.append(r); };
    row('Grid', seg([[true, 'On'], [false, 'Off']], () => opt.grid, (v) => { opt.grid = v; if (view3d) view3d.refresh(); }));
    row('Time Of Day', seg([['dawn', 'Dawn'], ['day', 'Day'], ['sunset', 'Sunset'], ['night', 'Night']], () => (view3d ? view3d.skyPeriod() : opt.tod), (v) => { opt.tod = v; opt.sky.jump = TOD[v]; if (view3d) view3d.refresh(); }));
    row('Day Length', seg([[0, 'Still'], [48, '48 Min'], [24, '24 Min'], [6, '6 Min']], () => opt.sky.speed, (v) => { opt.sky.speed = v; if (view3d) view3d.refresh(); }));
    // (release 89) no "Indoor View" choice any more: indoors there is one fixed room camera (the cut-away showed the outside)
    row('Camera Speed', seg([[0.6, 'Slow'], [1, 'Normal'], [1.5, 'Fast']], () => (opt.camSens > 1.3 ? 1.5 : opt.camSens < 0.8 ? 0.6 : 1), (v) => { opt.camSens = v; }));        // (release 82) turning speed, drag and Q/E
    row('Weather', seg([['clear', 'Clear'], ['fair', 'Fair'], ['cloudy', 'Cloudy'], ['overcast', 'Overcast'], ['hazy', 'Hazy']], () => opt.sky.weather, (v) => { opt.sky.weather = v; if (view3d) view3d.refresh(); }));
    const back = el('a', 'dg-back', 'Back To Arcade'); back.href = '/arcade'; op.append(back);
  }
  function openMenu() { buildMenu(); $('dgMenu').hidden = false; keys.clear(); pad.x = pad.y = 0; padId = null; knob = [0, 0]; drawPad(); $('dgDone').focus(); }
  function closeMenu() { $('dgMenu').hidden = true; }
  $('dgDone').addEventListener('click', closeMenu);
  $('dgMenu').addEventListener('click', (e) => { if (e.target === $('dgMenu')) closeMenu(); });
  document.querySelectorAll('.dg-tabs [role="tab"]').forEach((t) => t.addEventListener('click', () => {
    document.querySelectorAll('.dg-tabs [role="tab"]').forEach((x) => x.setAttribute('aria-selected', String(x === t)));
    document.querySelectorAll('.dg-panel').forEach((p) => { p.hidden = p.dataset.panel !== t.dataset.tab; });
  }));

  function pickChar(c) {
    me = c; P.c = c; keep();
    $('dgWho').textContent = c.name;
    if (view3d) view3d.refresh();
  }
  // Release 67: the 3D World is the game (the 2D Map, Side View and Showroom were removed with their pictures)
  async function start3d() {
    const hint = $('dgHint');
    hint.hidden = false; hint.textContent = matchMedia('(pointer: coarse)').matches ? 'Drag To Turn The Camera · Pinch To Zoom' : 'Drag Or Q And E To Turn · Wheel To Zoom';
    try {
      const mod = await import('/static/draft-3d.js?v=35');
      view3d = mod.start({ host: $('dg3d'), world: WORLD, P, chars: CHARS, opt, frameOf, dirOfAngle, ready, things: { GROUNDS } });
      view3d.resize(VW, VH);
    } catch (err) { hint.textContent = '3D Could Not Start On This Device'; console.error(err); return; }
    // (release 71) the world shows once it is all loaded (the sky and the mountains), nothing appearing bit by bit
    const host = $('dg3d'), tip = hint.textContent; host.style.visibility = 'hidden'; worldLoading = true;
    hint.textContent = 'Loading The World';
    await view3d.worldReady;
    host.style.visibility = ''; worldLoading = false; hint.textContent = tip;
    setTimeout(() => { hint.hidden = true; }, 5000);
  }

  // ------------------------------------------------------------------ the loop
  let last = performance.now(), worldLoading = false;
  function loop(now) {
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    if ($('dgMenu').hidden && !worldLoading) stepPlayer(dt); else jumpQueued = false;
    if (view3d) view3d.frame(dt);
    requestAnimationFrame(loop);
  }
  $('dgWho').textContent = me.name;
  const waits = [...pics.values()].map((im) => (im.complete ? Promise.resolve() : new Promise((ok) => { im.addEventListener('load', ok, { once: true }); im.addEventListener('error', ok, { once: true }); })));
  Promise.all([Promise.race([Promise.all(waits), new Promise((ok) => setTimeout(ok, 8000))]), terrainReady, groundPaintReady]).then(() => {
    buildWorld();
    start3d();
    requestAnimationFrame((t) => { last = t; loop(t); });
  });
  window.__dg = { P, opt, pickChar, CHARS, WORLD, pad, step: stepPlayer, get view3d() { return view3d; } };
})();
