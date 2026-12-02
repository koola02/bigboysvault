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
  const BUILDINGS = thingsOf('building', null, 'Stand-In House', 5);   // (stand-ins are drawn as 3D shapes)
  const TREES = thingsOf('tree', null, 'Stand-In Tree', 3.2);
  const PROPS = thingsOf('prop', null, 'Stand-In Lamp', 2);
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
    GRD_Road_Concrete_Straight_8m: [7.4, 8, 0.0, 0, 0.1, 0],
    GRD_Sidewalk_Brick_Herringbone_8m: [2, 8, 0.085, 1, 0.1, 0], GRD_Sidewalk_Concrete_8m: [2, 8, 0.085, 1, 0.1, 0],
    GRD_Path_Brick_RunningBond_4m: [1.5, 4, 0.05, 0, 0, 0], GRD_Floor_Brick_Herringbone_4m: [4, 4, 0.05, 0, 0, 0],
    GRD_Street_Cobblestone_8m: [4, 8, 0.05, 0, 0, 0], GRD_Pavement_Stone_Sandstone_4m: [4, 4, 0.05, 0, 0, 0], GRD_Pavement_Stone_Granite_4m: [4, 4, 0.05, 0, 0, 0],
    GRD_Floor_Tile_Forecourt_4x3m: [4, 3, 0.05, 0, 0, 0], GRD_Floor_Tile_Victorian_4m: [4, 4, 0.05, 0, 0, 0], GRD_Floor_Tile_Terracotta_4m: [4, 4, 0.05, 0, 0, 0],
    GRD_Ground_Dirt_Patch_8m: [8, 8, 0.02, 0, 0, 0.9], GRD_Path_Dirt_8m: [2.5, 8, 0.01, 0, 0, 0.3], GRD_Ground_Mud_Tracks_8m: [8, 8, 0.06, 0, 0, 1.0],
    GRD_Path_Gravel_Granite_8m: [2.5, 8, 0.03, 0, 0, 0], GRD_Path_Gravel_River_8m: [2.5, 8, 0.03, 0, 0, 0],
    GRD_Ground_Sand_8m: [8, 8, 0.03, 0, 0, 0.9], GRD_Ground_Rocky_8m: [8, 8, 0.04, 0, 0, 0.9],
    GRD_Walkway_Boardwalk_4m: [2, 4, 0.3, 0, 0, 0], GRD_Walkway_Deck_4m: [1.2, 4, 0.08, 0, 0, 0],
    GRD_Plaza_Courtyard_12m: [12, 12, 0.05, 0, 0, 0],
    GRD_Rock_Boulder_A: [1.2, 1.0, 0, 0, 0, 0], GRD_Rock_Boulder_B: [0.8, 0.7, 0, 0, 0, 0], GRD_Rock_Slab_C: [1.5, 0.9, 0, 0, 0, 0], GRD_Rock_Small_D: [0.4, 0.35, 0, 0, 0, 0],
  };
  const WORLD = { w: 56, h: 56, floors: [], things: [], walls: [] };
  WORLD.liftOf = (f) => PIECE[f.id][4];
  // Release 69 (the owner: "Game draft world is currently a flat surface everywhere with no depth or height ... build
  // realistic, uneven 3D terrain ... deploy in game draft. Adjust the flooring type according to their terrain. Expand
  // the game draft map if necessary"): the town (still 56 squares, flat) sits in the middle of a 248 m landscape made in
  // Ground Tutorials 12-17: rolling hills and mountains to the north, a plateau with rocky ground, steep hills and a
  // canyon to the east, desert dunes and forest ground to the west, the beach and a cliff coast to the south, a river
  // bed and a pond basin (no water yet). Its ground blends soil, dirt, sand, rock and mud by terrain (draft-3d.js).
  // Heights come from terrain_heights.bin: 249 x 249 metres (row 0 = the south edge, column 0 = the west edge, 1 m
  // apart, the town's centre in the middle). The map now runs 80 squares (118 m) out from the town's centre each way.
  const TER = { n: 249, half: 124, h: null };
  WORLD.x0 = 28 - 80; WORLD.x1 = 28 + 80; WORLD.y0 = 28 - 80; WORLD.y1 = 28 + 80;
  const sqOf = (X, Y) => [28 + X * M, 28 - Y * M];                  // landscape metres (x east, y north) -> map squares
  WORLD.terrainAt = (x, y) => {                                       // the landscape's height under a point, in squares
    const h = TER.h; if (!h) return 0;
    const c = Math.max(0, Math.min(TER.n - 1.001, (x - 28) / M + TER.half)), r = Math.max(0, Math.min(TER.n - 1.001, TER.half - (y - 28) / M));
    const c0 = Math.floor(c), r0 = Math.floor(r), fc = c - c0, fr = r - r0, i = r0 * TER.n + c0;
    const a = h[i] + (h[i + 1] - h[i]) * fc, b = h[i + TER.n] + (h[i + TER.n + 1] - h[i + TER.n]) * fc;
    return (a + (b - a) * fr) * M;
  };
  // Release 70 (the owner: "Create a comprehensive, professional, step-by-step Blender tutorial on building realistic 3D
  // trees and vegetation ... Deploy and place them in our game terrains accordingly"): the Vegetation Library (Draft
  // Game Assets/Vegetation Library, Vegetation Tutorials V01-V30). Outside the town, every tree and bush stands where the
  // library's placement step put it (biomes, spacing, slopes; veg_placement.json); grass and flowers grow from its
  // density maps (veg_density.bin) round the player; the town gets gardens here (buildWorld). Drawn by draft-veg.js.
  const VEG = { man: null, place: null, dens: null, layers: [] };
  const vegReady = Promise.all(['veg_manifest.json', 'veg_placement.json', 'veg_density.json'].map((f) => fetch('/static/draft-veg/' + f + '?v=3').then((r) => (r.ok ? r.json() : null)).catch(() => null)))
    .then(async ([man, place, dj]) => {
      if (!man || !place) return;
      VEG.man = man; VEG.place = place;
      if (dj) { const b = await fetch('/static/draft-veg/veg_density.bin?v=3').then((r) => (r.ok ? r.arrayBuffer() : null)).catch(() => null); if (b) { VEG.dens = new Uint8Array(b); VEG.layers = dj.layers; } }
    });
  const terrainReady = fetch('/static/draft-ground/terrain_heights.bin?v=3').then((r) => (r.ok ? r.arrayBuffer() : null))
    .then((b) => { if (b && b.byteLength === TER.n * TER.n * 4) { TER.h = new Float32Array(b); WORLD.hasTerrain = true; } }).catch(() => {});
  const footprint = (f) => {           // a floor's walkable rectangle in map squares (rotation in quarter turns)
    const [w, d, , ox, , edge] = PIECE[f.id], c = Math.cos(f.rot), s = Math.sin(f.rot);
    const hw = Math.max(0, w / 2 - edge) * M, hd = Math.max(0, d / 2 - edge) * M, cx = f.x + ox * M * c, cy = f.y - ox * M * s;
    const ax = Math.abs(c) > 0.5 ? hw : hd, ay = Math.abs(c) > 0.5 ? hd : hw;
    return { x0: cx - ax, x1: cx + ax, y0: cy - ay, y1: cy + ay };
  };
  // how high the ground is under a point (map squares): the landscape, plus the highest piece there
  WORLD.heightAt = (x, y) => {
    let h = 0;
    for (const f of WORLD.floors) {
      if (f.id.startsWith('GRD_Rock')) continue;
      const r = f.rect; if (x < r.x0 || x > r.x1 || y < r.y0 || y > r.y1) continue;
      const [, , top, , lift] = PIECE[f.id]; h = Math.max(h, (top + lift) * M);
    }
    return WORLD.terrainAt(x, y) + h;
  };
  function layFloors() {
    const add = (id, x, y, deg = 0) => { const f = { id, x, y, rot: (deg * Math.PI) / 180 }; f.rect = footprint(f); WORLD.floors.push(f); return f; };
    const R = 28, S = 8 * M;                                         // the main street's centre line (y) and one 8 m piece
    // the main asphalt road (lesson 1) east-west, a zebra crossing in the middle, brick herringbone sidewalks both sides
    for (let i = 0; i < 11; i++) {
      const x = R + (i - 5) * S;
      add(i === 5 ? 'GRD_Road_Asphalt_Crossing_8m' : 'GRD_Road_Asphalt_Straight_8m', x, R, 90);
      add('GRD_Sidewalk_Brick_Herringbone_8m', x, R - 3.7 * M, 90);
      add('GRD_Sidewalk_Brick_Herringbone_8m', x, R + 3.7 * M, 270);
    }
    const north = R - 5.7 * M, south = R + 5.7 * M;                  // the sidewalks' outer edges
    // north of the crossing: the plaza, then a cobblestone lane up to the edge of town, with granite aprons
    const pz = north - 6 * M; add('GRD_Plaza_Courtyard_12m', R, pz);
    for (let k = 0; k < 3; k++) add('GRD_Street_Cobblestone_8m', R, pz - 6 * M - 4 * M - k * S);
    for (const dx of [-4 * M, 4 * M]) add('GRD_Pavement_Stone_Granite_4m', R + dx, pz - 6 * M - 2 * M);
    // around the plaza: a hall floor (Victorian tiles) and a brick courtyard to the west, cafe terraces (terracotta) east
    add('GRD_Floor_Tile_Victorian_4m', R - 8 * M, pz); add('GRD_Floor_Brick_Herringbone_4m', R - 12 * M, pz);
    add('GRD_Floor_Tile_Terracotta_4m', R + 8 * M, pz); add('GRD_Floor_Tile_Terracotta_4m', R + 8 * M, pz - 4 * M);
    // south: a sandstone promenade (the lamp showcase stands on it), a river-gravel path behind the south houses
    for (let k = 0; k < 9; k++) for (const row of [0, 1]) add('GRD_Pavement_Stone_Sandstone_4m', R + (k - 4) * 4 * M, south + 2 * M + row * 4 * M);
    for (let k = 0; k < 9; k++) add('GRD_Path_Gravel_River_8m', R + (k - 4) * S, 39.6, 90);
    // west: a muddy farm track and a dirt footpath to the promenade; east: a concrete service road with sidewalks
    add('GRD_Ground_Mud_Tracks_8m', 7, 34.6); add('GRD_Path_Dirt_8m', 12.6, 35, 90);
    const cy = south + 4 * M; add('GRD_Road_Concrete_Straight_8m', 50, cy, 0);
    add('GRD_Sidewalk_Concrete_8m', 50 - 3.7 * M, cy, 180); add('GRD_Sidewalk_Concrete_8m', 50 + 3.7 * M, cy, 0);
    for (const [x, y, d] of [[42.5, 19.5, 0], [51.5, 18.5, 90]]) add('GRD_Ground_Dirt_Patch_8m', x, y, d);
    // the beach along the south edge: sand dunes with a boardwalk on posts
    for (let k = 0; k < 14; k++) add('GRD_Ground_Sand_8m', 2 + k * 4, 52.6 + (k % 2) * 0.6, (k % 4) * 90);   // overlapping, so the beach reads as one
    for (let k = 0; k < 19; k++) add('GRD_Walkway_Boardwalk_4m', 2.36 + k * 4 * M, 52.6, 90);
    // the rocky edge along the north, with a grey-gravel lane behind the north houses
    for (const x of [4, 11, 18, 38, 45, 52]) add('GRD_Ground_Rocky_8m', x, 2.9, (x % 3) * 90);
    for (let k = 0; k < 9; k++) { const x = R + (k - 4) * S; if (Math.abs(x - R) > 4) add('GRD_Path_Gravel_Granite_8m', x, 6.8, 90); }
    // loose rocks from the kit
    for (const [id, x, y, d] of [['GRD_Rock_Boulder_A', 14.5, 31.6 + 9, 30], ['GRD_Rock_Boulder_B', 2.6, 38.5, 110], ['GRD_Rock_Slab_C', 54, 44.5, 200], ['GRD_Rock_Small_D', 41, 37.2, 60], ['GRD_Rock_Small_D', 3.5, 30.8, 10], ['GRD_Rock_Boulder_B', 54.5, 9.5, 300]]) {
      add(id, x, y, d); WORLD.walls.push({ cx: x, cy: y, r: PIECE[id][0] * M * 0.4 });
    }
  }
  const onFloor = (x, y, pad) => WORLD.floors.some((f) => !f.id.startsWith('GRD_Rock') && x > f.rect.x0 - pad && x < f.rect.x1 + pad && y > f.rect.y0 - pad && y < f.rect.y1 + pad);
  function buildWorld() {
    const r = rng(65);
    const aspect = (t) => (t.img && ready(t.img) ? wOf(t.img) / hOf(t.img) : 1);
    layFloors(); layRocks(rng(69));
    // houses: two rows facing south; none on the cobblestone lane (the old row beside the road is gone: the road needs it)
    let k = 0;
    for (const foot of [12, 46]) {
      for (let x = 3; x < WORLD.w - 3;) {
        const b = BUILDINGS[k++ % BUILDINGS.length], wsq = Math.max(1.5, Math.min(16, b.size * aspect(b)));
        if (x + wsq > WORLD.w - 2) break;
        const hx = x + wsq / 2;
        if (foot === 12 && Math.abs(hx - 28) < wsq / 2 + 1.36 + 0.6) { x = 28 + 1.36 + 0.6; continue; }
        WORLD.things.push({ t: b, x: hx, y: foot, wsq });
        x += wsq + 1.5 + r() * 2;
      }
    }
    // each house gets a tiled forecourt at its door; west houses on the north row a brick garden path to the sidewalk,
    // south houses a low deck down to the beach boardwalk
    for (const o of WORLD.things.filter((t) => t.wsq)) {
      WORLD.floors.push(Object.assign({ id: 'GRD_Floor_Tile_Forecourt_4x3m', x: o.x, y: o.y + 1.5 * M, rot: 0 }));
      if (o.y === 12 && o.x < 22) for (let j = 0; j < 4; j++) WORLD.floors.push({ id: 'GRD_Path_Brick_RunningBond_4m', x: o.x, y: o.y + 3 * M + (j + 0.5) * 4 * M, rot: 0 });
      if (o.y === 46 && o.x % 2 < 1) WORLD.floors.push({ id: 'GRD_Walkway_Deck_4m', x: o.x + 1.3, y: o.y + 3 * M + 2 * M, rot: 0 });
    }
    for (const f of WORLD.floors) f.rect = f.rect || footprint(f);
    // (release 67) every prop the library has, in a row on the promenade, to compare them side by side
    const shown = LIB.filter((x) => x.kind === 'prop'), pr = PROPS.filter((t) => shown.some((x) => x.id === t.id));
    pr.forEach((t, i) => {
      let x = 28.5 + (i - (pr.length - 1) / 2) * 2.4;
      if (x > 26.3 && x < 29.7) x += x < 28 ? -1.2 : 1.2;
      WORLD.things.push({ t, x, y: 36.5, showcase: true });
    });
    // trees only on bare soil, clear of every paved or laid piece and of the houses
    const free = (x, y, rad) => {
      if (onFloor(x, y, rad + 0.3)) return false;
      for (const o of WORLD.things) { const half = (o.wsq || 0.6) / 2 + rad; if (Math.abs(o.x - x) < half && y < o.y + rad + 0.6 && y > o.y - (o.wsq ? Math.min(4, o.wsq * 0.7) : 0.6) - rad) return false; }
      for (const w of WORLD.walls) if ('r' in w && Math.hypot(w.cx - x, w.cy - y) < w.r + rad) return false;
      return true;
    };
    for (let i = 0, n = 0; i < 1500 && n < 40; i++) {
      const x = 1 + r() * (WORLD.w - 2), y = 1 + r() * (WORLD.h - 2);
      if (free(x, y, 1.2)) { const o = { t: TREES[n % TREES.length], x, y }; if (VEG.man) o.veg = townTree(n); WORLD.things.push(o); n++; }
    }
    // (release 69) beyond the town: a forest on the forest ground (a clearing in the middle), a few trees on the hills
    const steepAt = (x, y) => Math.hypot(WORLD.terrainAt(x + 0.4, y) - WORLD.terrainAt(x - 0.4, y), WORLD.terrainAt(x, y + 0.4) - WORLD.terrainAt(x, y - 0.4)) / 0.8;
    const spaced = (x, y, d) => !WORLD.things.some((o) => !o.wsq && Math.hypot(o.x - x, o.y - y) < d);
    if (WORLD.hasTerrain && !VEG.man) {                               // (release 70: the Vegetation Library plants the land instead)
      const r = rng(691);                                             // its own random series: the town's lamps keep their places
      for (const [n0, X0, X1, Y0, Y1, gap, clear] of [[38, -112, -62, -44, -20, 2.6, [-88, -31, 8]], [9, -42, -8, 50, 72, 5, null]]) {
        for (let i = 0, n = 0; i < 3000 && n < n0; i++) {
          const X = X0 + r() * (X1 - X0), Y = Y0 + r() * (Y1 - Y0); if (clear && Math.hypot(X - clear[0], Y - clear[1]) < clear[2]) continue;
          const [x, y] = sqOf(X, Y); if (steepAt(x, y) > 0.45 || !spaced(x, y, gap)) continue;
          WORLD.things.push({ t: TREES[n % TREES.length], x, y }); n++;
        }
      }
    }
    // street lamps on both sidewalks, near the kerb, clear of the crossing
    for (let i = 0, n = 0; i < 400 && n < 18; i++) {
      const x = 2 + r() * (WORLD.w - 4), y = r() < 0.5 ? 28 - 3.7 * M - 0.35 : 28 + 3.7 * M + 0.35;
      if (Math.abs(x - 28) < 3.2 || WORLD.things.some((o) => !o.wsq && Math.hypot(o.x - x, o.y - y) < 2.4)) continue;
      WORLD.things.push({ t: PROPS[n % PROPS.length], x, y }); n++;
    }
    // what can't be walked through: a building's footprint, a trunk, a prop's base
    for (const o of WORLD.things) {
      if (o.t.kind === 'building') { const d = Math.min(4, o.wsq * 0.7); WORLD.walls.push({ x0: o.x - o.wsq * 0.46, x1: o.x + o.wsq * 0.46, y0: o.y - d, y1: o.y - 0.05 }); o.depth = d; }
      else WORLD.walls.push({ cx: o.x, cy: o.y, r: o.veg ? Math.max(0.15, ((VEG.man.trees[o.veg.id] || {}).trunk || 0.2) * M + 0.08) : o.t.kind === 'tree' ? 0.35 : 0.22 });
    }
    plantWorld();
  }
  // (release 70) the town's garden trees: small and ornamental species, in sizes that fit between the houses
  function townTree(n) {
    const sp = ['Sakura', 'Maple', 'Magnolia', 'Birch', 'Apple', 'Cypress', 'Sakura', 'Maple', 'Oak', 'Birch'][n % 10];
    const ok = { Oak: ['V01_Young', 'V04_TallSlender'], Maple: ['V01_Young', 'V02_Mature', 'V04_TallSlender'], Birch: ['V01_Young', 'V02_Mature', 'V04_TallSlender'], Cypress: ['V01_Young', 'V02_Mature', 'V04_TallSlender'] }[sp]
      || ['V02_Mature', 'V05_ShortWide', 'V06_Dense', 'V09_Irregular', 'V01_Young'];
    const id = `VEG_${sp}_${ok[(n * 7) % ok.length]}`;
    return VEG.man.trees[id] ? { id, sp } : null;
  }
  // (release 70) planting the world: the town's gardens (trees, boxwood at the doors, a flowering bush and a flower bed by
  // each house, lawns on the bare soil) and everything outside the town from the library's placement file
  function plantWorld() {
    WORLD.veg = []; WORLD.vegBeds = [];
    if (!VEG.man) return;
    const r = rng(70), T = VEG.man.trees, Bu = VEG.man.bushes;
    const solid = (id, x, y, rad) => WORLD.walls.push({ cx: x, cy: y, r: rad });
    for (const o of WORLD.things) if (o.veg) { const d = T[o.veg.id]; WORLD.veg.push({ k: 't', id: o.veg.id, x: o.x, y: o.y, r: r() * 6.283, sc: 0.9 + r() * 0.2, sink: 0.1 }); }
    const near = (x, y, d) => WORLD.veg.some((v) => Math.hypot(v.x - x, v.y - y) < d) || WORLD.walls.some((w) => ('r' in w && Math.hypot(w.cx - x, w.cy - y) < w.r + d * 0.5) || (!('r' in w) && x > w.x0 - 0.3 && x < w.x1 + 0.3 && y > w.y0 - 0.3 && y < w.y1 + 0.3));
    const okSpot = (x, y, pad) => !onFloor(x, y, pad) && !near(x, y, 0.9) && x > 0.5 && y > 0.5 && x < WORLD.w - 0.5 && y < WORLD.h - 0.5;
    const flowering = ['BSH_RoseBush_S', 'BSH_Hydrangea_M', 'BSH_Azalea_M', 'BSH_Hibiscus_S', 'BSH_RoseBush_M'];
    const beds = ['FLW_Rose', 'FLW_Tulip', 'FLW_Lavender', 'FLW_Hydrangea', 'FLW_Lily', 'FLW_Daisy', 'FLW_Tulip'];
    let hk = 0;
    for (const o of WORLD.things.filter((t) => t.wsq)) {
      const fy = o.y + 1.5 * M + 0.2;
      for (const sx of [-1, 1]) {           // boxwood balls either side of the forecourt
        const x = o.x + sx * (2 * M + 0.45), y = fy;
        if (Bu.BSH_Boxwood_Ball_S && okSpot(x, y, 0.2)) WORLD.veg.push({ k: 'b', id: hk % 3 ? 'BSH_Boxwood_Ball_S' : 'BSH_Boxwood_Standard', x, y, r: r() * 6.283, sc: 0.9 + r() * 0.2, sink: 0.03 });
      }
      const bx = o.x + o.wsq * 0.46 + 0.7, by = o.y + 0.5, id = flowering[hk % flowering.length];
      if (Bu[id] && okSpot(bx, by, 0.3)) WORLD.veg.push({ k: 'b', id, x: bx, y: by, r: r() * 6.283, sc: 0.9 + r() * 0.2, sink: 0.03 });
      const fx = o.x - o.wsq * 0.46 - 0.2, fyy = o.y + 0.9;
      if (!onFloor(fx, fyy, 0.4)) WORLD.vegBeds.push({ x: fx, y: fyy, r: 0.8, type: beds[hk % beds.length] });
      hk++;
    }
    // outside the town: the placement file (metres; x east, y north) -> map squares
    for (const p of VEG.place.items) {
      const [x, y] = sqOf(p.x, p.y), def = (p.k === 't' ? T : Bu)[p.id]; if (!def) continue;
      if (x < WORLD.x0 || x > WORLD.x1 || y < WORLD.y0 || y > WORLD.y1) continue;
      let rot = (p.r * Math.PI) / 180;
      if (p.layer === 'beach_palms' && def.lean != null) rot = -def.lean + (r() - 0.5) * 1.1;     // palms lean out over the beach (south)
      WORLD.veg.push({ k: p.k, id: p.id, x, y, r: rot, sc: p.sc, sink: p.sink });
    }
    // trunks and big bushes are solid
    for (const v of WORLD.veg) {
      if (v.k === 't' && !WORLD.things.some((o) => o.veg && o.x === v.x && o.y === v.y)) solid(v.id, v.x, v.y, Math.max(0.12, (T[v.id].trunk || 0.2) * M * v.sc + 0.08));
      else if (v.k === 'b' && Bu[v.id] && Bu[v.id].solid) solid(v.id, v.x, v.y, Math.min(0.9, Bu[v.id].w * M * 0.32));
    }
    // the town's ground plants: lawns on bare soil, flower beds by the houses (draft-veg.js asks for each spot)
    const boxes = WORLD.walls.filter((w) => !('r' in w));
    WORLD.vegTown = (name, x, y) => {
      for (const b of boxes) if (x > b.x0 - 0.1 && x < b.x1 + 0.1 && y > b.y0 - 0.1 && y < b.y1 + 0.1) return 0;
      for (const b of WORLD.vegBeds) if (Math.hypot(b.x - x, b.y - y) < b.r) return name === b.type ? 1.2 : 0;
      return name === 'GRS_Lawn' ? 0.32 : name === 'GRS_Medium' ? 0.1 : name === 'GRS_Ornamental' ? 0.012 : name === 'FLW_Meadow' ? 0.015 : 0;
    };
    WORLD.onFloor = onFloor; WORLD.vegManifest = VEG.man; WORLD.vegDensity = VEG.dens; WORLD.vegDensityLayers = VEG.layers;
    grassMap(boxes);
  }
  // Release 71 (the owner: "Fill ground with same height small grass not just patches. Moving forward grounds where
  // grasses usually grow will have 80% grass. Non grass area of the same ground should be just on the same area"):
  // one map, half a metre a cell, of where the short grass grows. Wherever grass grows (the density maps' grasses, the
  // town's soil) 80% of the ground is grass; the bare 20% lies in whole patches that never move. The landscape's ground
  // is painted grass from this map, and the grass blades stand on the same cells, so both agree everywhere.
  function grassMap(boxes) {
    const N = 498, H = 124.5, out = new Uint8Array(N * N * 4), L = VEG.layers, dens = VEG.dens;
    const gi = ['GRS_Lawn', 'GRS_Medium', 'GRS_TallWild', 'GRS_Meadow', 'GRS_Sparse', 'GRS_Dry', 'GRS_Tropical', 'GRS_Ornamental', 'GRS_Reeds'].map((n) => L.indexOf(n)).filter((i) => i >= 0);
    const di = L.indexOf('GRS_Dry'), NL = L.length, NP = 249;
    const h2 = (a, b) => { let h = (a * 374761393 + b * 668265263) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
    const vn = (x, y) => { const i = Math.floor(x), j = Math.floor(y); let fx = x - i, fy = y - j; fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy); const a = h2(i, j) + (h2(i + 1, j) - h2(i, j)) * fx, b = h2(i, j + 1) + (h2(i + 1, j + 1) - h2(i, j + 1)) * fx; return a + (b - a) * fy; };
    const sm = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
    const grow = new Float32Array(N * N), dry = new Float32Array(N * N), bare = new Float32Array(N * N);
    for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) {
      const X = -H + 0.25 + c * 0.5, Y = -H + 0.25 + r * 0.5, k = r * N + c;
      bare[k] = 0.62 * vn(X / 5.5 + 31, Y / 5.5 + 7) + 0.38 * vn(X / 2.1 + 3, Y / 2.1 + 51);        // patches about 3-6 m across
      if (Math.abs(X) < 43 && Math.abs(Y) < 43) {                                                         // the town: its soil is lawn
        const x = 28 + X * M, y = 28 - Y * M;
        if (x < 0.3 || y < 0.3 || x > WORLD.w - 0.3 || y > WORLD.h - 0.3) continue;
        if (boxes.some((b) => x > b.x0 - 0.1 && x < b.x1 + 0.1 && y > b.y0 - 0.1 && y < b.y1 + 0.1)) continue;
        if (WORLD.vegBeds.some((b) => Math.hypot(b.x - x, b.y - y) < b.r)) continue;
        if (onFloor(x, y, 0.12)) continue;
        grow[k] = 1;
      } else if (dens) {
        const pc = Math.max(0, Math.min(NP - 1, Math.round(X + 124))), pr = Math.max(0, Math.min(NP - 1, Math.round(Y + 124))), o = (pr * NP + pc) * NL;
        let s = 0; for (const i of gi) s += dens[o + i];
        grow[k] = sm(0.17, 0.3, s / 255); dry[k] = di >= 0 && s > 0 ? Math.min(1, dens[o + di] / s * 1.4) : 0;
      }
    }
    // the bare fifth: the lowest 20% of the patch noise over the growing ground
    const vals = []; for (let k = 0; k < N * N; k += 7) if (grow[k] > 0.5) vals.push(bare[k]);
    vals.sort((a, b) => a - b); const q = vals.length ? vals[Math.floor(vals.length * 0.2)] : 0;
    for (let k = 0; k < N * N; k++) { out[k * 4] = Math.round(255 * grow[k] * sm(q - 0.012, q + 0.012, bare[k])); out[k * 4 + 1] = Math.round(255 * dry[k]); out[k * 4 + 3] = 255; }
    WORLD.grassMap = { data: out, n: N, half: H };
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
  function collide(e) {
    for (const w of WORLD.walls) {
      if ('r' in w) {
        const dx = e.x - w.cx, dy = e.y - w.cy, d = Math.hypot(dx, dy), m = w.r + 0.28;
        if (d < m && d > 1e-6) { e.x = w.cx + (dx / d) * m; e.y = w.cy + (dy / d) * m; }
      } else if (e.x > w.x0 - 0.25 && e.x < w.x1 + 0.25 && e.y > w.y0 - 0.2 && e.y < w.y1 + 0.25) {
        const push = [[e.x - (w.x0 - 0.25), -1, 0], [w.x1 + 0.25 - e.x, 1, 0], [e.y - (w.y0 - 0.2), 0, -1], [w.y1 + 0.25 - e.y, 0, 1]].sort((p, q) => p[0] - q[0])[0];
        e.x += push[1] * push[0]; e.y += push[2] * push[0];
      }
    }
    e.x = Math.max(WORLD.x0, Math.min(WORLD.x1, e.x)); e.y = Math.max(WORLD.y0, Math.min(WORLD.y1, e.y));
  }
  // (release 69) slopes: steeper than 40 degrees can't be climbed (cliffs, canyon walls, peaks); the step slides along
  // the slope if it can; 30-40 degrees uphill is slow going. Going down is always allowed.
  const MAX_CLIMB = Math.tan((40 * Math.PI) / 180), SLOW_CLIMB = Math.tan((30 * Math.PI) / 180);
  function climb(e, ox, oy) {
    if (!WORLD.hasTerrain) return;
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
  const opt = { walkers: SAVED.walkers !== false, grid: !!SAVED.grid, tod: TOD[SAVED.tod] != null ? SAVED.tod : 'day',
    sky: { speed: [0, 48, 24, 6].includes(SAVED.daylen) ? SAVED.daylen : 24, weather: ['clear', 'fair', 'cloudy', 'overcast', 'hazy'].includes(SAVED.weather) ? SAVED.weather : 'fair', jump: TOD[SAVED.tod] ?? TOD.day }, view: ['level', 'raised', 'high'].includes(SAVED.view) ? SAVED.view : 'raised', zoom: 1 };
  let me = CHARS.find((c) => c.id === SAVED.char) || CHARS[0];
  const keep = () => { try { localStorage.setItem('draftGame', JSON.stringify({ walkers: opt.walkers, grid: opt.grid, tod: opt.tod, daylen: opt.sky.speed, weather: opt.sky.weather, char: me.id })); } catch (_) { /* private browsing */ } };

  // ------------------------------------------------------------------ people: the player and the walkers
  const P = { c: me, x: 28.5, y: 33, z: 0, vz: 0, face: Math.PI / 2, move: 'stand', t: 0 };
  const walkers = [];
  function makeWalkers() {
    walkers.length = 0;
    const r = rng(7), others = CHARS.filter((c) => c !== me);
    const list = others.length ? others : [me];
    for (let i = 0; i < Math.min(8, Math.max(3, list.length)); i++) {
      const c = list[i % list.length], hx = 6 + r() * 44, hy = r() < 0.5 ? 28 + (r() - 0.5) * 1.4 : 6 + r() * 44;
      const w = { c, x: hx, y: hy, z: 0, vz: 0, face: r() * Math.PI * 2, move: 'stand', t: r() * 5, home: [hx, hy], goal: null, wait: r() * 2 };
      collide(w); walkers.push(w);
    }
  }
  function stepWalker(w, dt) {
    w.t += dt;
    if (w.wait > 0) { w.wait -= dt; w.move = 'stand'; return; }
    if (!w.goal) { const r = Math.random; w.goal = [Math.max(1, Math.min(WORLD.w - 1, w.home[0] + (r() - 0.5) * 16)), Math.max(1, Math.min(WORLD.h - 1, w.home[1] + (r() - 0.5) * 16))]; }
    const dx = w.goal[0] - w.x, dy = w.goal[1] - w.y, d = Math.hypot(dx, dy);
    if (d < 0.3) { w.goal = null; w.wait = 1 + Math.random() * 3; return; }
    const sp = speedOf(w.c, false), px = w.x, py = w.y;
    w.x += (dx / d) * sp * dt; w.y += (dy / d) * sp * dt; w.face = Math.atan2(dy, dx); w.move = 'walk';
    collide(w); climb(w, px, py); stepCycle(w, Math.hypot(w.x - px, w.y - py), false, dt);
    if (Math.hypot(w.x - px, w.y - py) < sp * dt * 0.3) { w.goal = null; w.wait = 0.5; }
  }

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
    if (k === '+' || k === '=') opt.zoom = Math.min(2.5, opt.zoom * 1.15);
    if (k === '-' || k === '_') opt.zoom = Math.max(0.5, opt.zoom / 1.15);
    if (k.startsWith('Arrow')) e.preventDefault();
    keys.add(k);
  });
  addEventListener('keyup', (e) => { const k = e.key.length === 1 ? e.key.toLowerCase() : e.key; keys.delete(k); if (k === ' ') keys.delete(' '); });
  addEventListener('blur', () => { keys.clear(); pad.x = pad.y = 0; drawPad(); });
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
  function padAt(e) {
    const r = padEl.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    let x = (e.clientX - cx) / (r.width / 2), y = (e.clientY - cy) / (r.height / 2); const m = Math.hypot(x, y);
    if (m < 0.22) { x = y = 0; } else if (m > 1) { x /= m; y /= m; }
    // snapped to eight ways, full speed
    if (x || y) { const a = Math.round(Math.atan2(y, x) / (Math.PI / 4)) * (Math.PI / 4); x = Math.cos(a); y = Math.sin(a); if (Math.abs(x) < 1e-6) x = 0; if (Math.abs(y) < 1e-6) y = 0; }
    pad.x = x; pad.y = y; drawPad();
  }
  function drawPad() {
    const on = (cls, v) => padEl.querySelector(cls).classList.toggle('on', v);
    on('.dg-pad-u', pad.y < -0.3); on('.dg-pad-d', pad.y > 0.3); on('.dg-pad-l', pad.x < -0.3); on('.dg-pad-r', pad.x > 0.3);
  }
  padEl.addEventListener('pointerdown', (e) => { e.preventDefault(); padId = e.pointerId; padEl.setPointerCapture(e.pointerId); padAt(e); });
  padEl.addEventListener('pointermove', (e) => { if (e.pointerId === padId) padAt(e); });
  const padUp = (e) => { if (e.pointerId !== padId) return; padId = null; pad.x = pad.y = 0; drawPad(); };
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
    if (moving) { const ox = P.x, oy = P.y; P.x += ix * sp * dt; P.y += iy * sp * dt; P.face = Math.atan2(iy, ix); collide(P); climb(P, ox, oy); stepCycle(P, Math.hypot(P.x - ox, P.y - oy), runOn(), dt); }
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
    row('Walkers', seg([[true, 'On'], [false, 'Off']], () => opt.walkers, (v) => { opt.walkers = v; if (view3d) view3d.refresh(); }));
    row('Grid', seg([[true, 'On'], [false, 'Off']], () => opt.grid, (v) => { opt.grid = v; if (view3d) view3d.refresh(); }));
    row('Time Of Day', seg([['dawn', 'Dawn'], ['day', 'Day'], ['sunset', 'Sunset'], ['night', 'Night']], () => (view3d ? view3d.skyPeriod() : opt.tod), (v) => { opt.tod = v; opt.sky.jump = TOD[v]; if (view3d) view3d.refresh(); }));
    row('Day Length', seg([[0, 'Still'], [48, '48 Min'], [24, '24 Min'], [6, '6 Min']], () => opt.sky.speed, (v) => { opt.sky.speed = v; if (view3d) view3d.refresh(); }));
    row('Weather', seg([['clear', 'Clear'], ['fair', 'Fair'], ['cloudy', 'Cloudy'], ['overcast', 'Overcast'], ['hazy', 'Hazy']], () => opt.sky.weather, (v) => { opt.sky.weather = v; if (view3d) view3d.refresh(); }));
    const back = el('a', 'dg-back', 'Back To Arcade'); back.href = '/arcade'; op.append(back);
  }
  function openMenu() { buildMenu(); $('dgMenu').hidden = false; keys.clear(); pad.x = pad.y = 0; drawPad(); $('dgDone').focus(); }
  function closeMenu() { $('dgMenu').hidden = true; }
  $('dgDone').addEventListener('click', closeMenu);
  $('dgMenu').addEventListener('click', (e) => { if (e.target === $('dgMenu')) closeMenu(); });
  document.querySelectorAll('.dg-tabs [role="tab"]').forEach((t) => t.addEventListener('click', () => {
    document.querySelectorAll('.dg-tabs [role="tab"]').forEach((x) => x.setAttribute('aria-selected', String(x === t)));
    document.querySelectorAll('.dg-panel').forEach((p) => { p.hidden = p.dataset.panel !== t.dataset.tab; });
  }));

  function pickChar(c) {
    me = c; P.c = c; makeWalkers(); keep();
    $('dgWho').textContent = c.name;
    if (view3d) view3d.refresh();
  }
  // Release 67: the 3D World is the game (the 2D Map, Side View and Showroom were removed with their pictures)
  async function start3d() {
    const hint = $('dgHint');
    hint.hidden = false; hint.textContent = matchMedia('(pointer: coarse)').matches ? 'Drag To Turn The Camera · Pinch To Zoom' : 'Drag Or Q And E To Turn · Wheel To Zoom';
    try {
      const mod = await import('/static/draft-3d.js?v=10');
      view3d = mod.start({ host: $('dg3d'), world: WORLD, P, walkers, chars: CHARS, opt, frameOf, dirOfAngle, ready, things: { BUILDINGS, TREES, PROPS, GROUNDS } });
      view3d.resize(VW, VH);
    } catch (err) { hint.textContent = '3D Could Not Start On This Device'; console.error(err); return; }
    // (release 71) the world shows once every plant is loaded (none appear one by one while the owner looks)
    const host = $('dg3d'), tip = hint.textContent; host.style.visibility = 'hidden'; plantsLoading = true;
    hint.textContent = 'Growing The Plants';
    view3d.onPlants((done, all) => { hint.textContent = `Growing The Plants ${Math.round((100 * done) / all)}%`; });
    await view3d.plantsReady;
    host.style.visibility = ''; plantsLoading = false; hint.textContent = tip;
    setTimeout(() => { hint.hidden = true; }, 5000);
  }

  // ------------------------------------------------------------------ the loop
  let last = performance.now(), plantsLoading = false;
  function loop(now) {
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    if ($('dgMenu').hidden && !plantsLoading) { stepPlayer(dt); if (opt.walkers) for (const w of walkers) stepWalker(w, dt); } else jumpQueued = false;
    if (view3d) view3d.frame(dt);
    requestAnimationFrame(loop);
  }
  $('dgWho').textContent = me.name;
  const waits = [...pics.values()].map((im) => (im.complete ? Promise.resolve() : new Promise((ok) => { im.addEventListener('load', ok, { once: true }); im.addEventListener('error', ok, { once: true }); })));
  Promise.all([Promise.race([Promise.all(waits), new Promise((ok) => setTimeout(ok, 8000))]), terrainReady, vegReady]).then(() => {
    buildWorld(); makeWalkers();
    start3d();
    requestAnimationFrame((t) => { last = t; loop(t); });
  });
  window.__dg = { P, opt, pickChar, CHARS, WORLD, pad, step: stepPlayer, get view3d() { return view3d; } };
})();
