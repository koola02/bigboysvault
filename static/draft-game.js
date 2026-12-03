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
  // (release 87, the owner: "Tutorial on how to make this bridge on the picture ... deploy it in the draft game on the right
  // side of the map where the plateau is located"): the Stone Bridge Library's canyon bridge (Stone Bridge Tutorials
  // SB01-SB09). Three stone arches over the canyon on the plateau's east edge, 60 m north of the town's line, the canyon
  // river under it. Its numbers come from the library (Models/SB_Bridge_Canyon/SB_Bridge_Canyon.json), in the widened
  // map's metres (x east, y north); the model stands at its real height (abs), not on the ground.
  const BRIDGE = { id: 'SB_Bridge_Canyon', X0: 126, Y0: 60, xW: 105, xE: 147, width: 5.2, parapet: 0.45, parapetH: 0.85, hump: 0.8, hW: 9.332, hE: 8.917,
    springing: 0.5, piers: [[116.7, 119.5], [132.5, 135.3]], cutwater: 1.7 };
  PIECE.SB_Bridge_Canyon = [42, 5.2, 0, 0, 0, 0];
  // (release 88, Waterfall Tutorials WF08) the floating island over the east massif's north flank: its spring pours off its
  // south edge as a waterfall that turns to mist (draft-falls.js); it stands at its own height like the bridge
  PIECE.WF_Floating_Island = [18, 18, 0, 0, 0, 0];
  WORLD.falls = [{ x: -78, y: 262, r: 8 }, { x: 80, y: 266, r: 10 }, { x: 142, y: 87, r: 4 }];     // the pools and the cascade's foot (metres)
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
  // Release 70 (the owner: "Create a comprehensive, professional, step-by-step Blender tutorial on building realistic 3D
  // trees and vegetation ... Deploy and place them in our game terrains accordingly"): the Vegetation Library (Draft
  // Game Assets/Vegetation Library, Vegetation Tutorials V01-V30). Outside the town, every tree and bush stands where the
  // library's placement step put it (biomes, spacing, slopes; veg_placement.json); grass and flowers grow from its
  // density maps (veg_density.bin) round the player; the town gets gardens here (buildWorld). Drawn by draft-veg.js.
  const VEG = { man: null, place: null, dens: null, layers: [], alps: null };
  // (release 86) the manifest's version follows draft-veg.js's VV (files are cached for a year: a new manifest needs a new address)
  const vegReady = Promise.all(['veg_manifest.json', 'veg_placement.json', 'veg_density.json'].map((f) => fetch('/static/draft-veg/' + f + (f === 'veg_manifest.json' ? '?v=8' : '?v=3')).then((r) => (r.ok ? r.json() : null)).catch(() => null)))
    .then(async ([man, place, dj]) => {
      if (!man || !place) return;
      VEG.man = man; VEG.place = place;
      if (dj) { const b = await fetch('/static/draft-veg/veg_density.bin?v=3').then((r) => (r.ok ? r.arrayBuffer() : null)).catch(() => null); if (b) { VEG.dens = new Uint8Array(b); VEG.layers = dj.layers; } }
      // (AM08) the Alpine slopes' plants (where the map's edge was reshaped into the Alps' foothills)
      VEG.alps = await fetch('/static/draft-alps/alps_veg.json?v=1').then((r) => (r.ok ? r.json() : null)).catch(() => null);
    });
  // (release 88, Cave Tutorials CV08/CV10) the cave in the east massif: its walk data (a 0.5 m grid of floor and ceiling
  // heights and what is walkable) and its rooms for the camera. Under the mountain the cave's floor is the ground: you
  // walk in through the mouth at the gorge, can't walk into its rock, its formations or its lake.
  const CAVE = { j: null, floor: null, ceil: null, walk: null };
  const caveReady = Promise.all([fetch('/static/draft-caves/CV_Massif_Cave.json?v=1').then((r) => (r.ok ? r.json() : null)).catch(() => null),
    fetch('/static/draft-caves/CV_Massif_Cave_walk.bin?v=1').then((r) => (r.ok ? r.arrayBuffer() : null)).catch(() => null)])
    .then(([j, b]) => { if (!j || !b) return; const n = j.grid.nx * j.grid.ny; CAVE.j = j; CAVE.floor = new Float32Array(b, 0, n); CAVE.ceil = new Float32Array(b, n * 4, n); CAVE.walk = new Uint8Array(b, n * 8, n); });
  const caveCell = (x, y) => {                                         // map squares -> the cave grid's cell (or -1)
    const g = CAVE.j && CAVE.j.grid; if (!g) return -1;
    const i = Math.round(((x - 28) / M - g.x0) / g.cell), j = Math.round(((28 - y) / M - g.y0) / g.cell);
    if (i < 0 || j < 0 || i >= g.nx || j >= g.ny) return -1;
    const k = j * g.nx + i; return CAVE.floor[k] > -50 ? k : -1;
  };
  // the cave's floor under (x, y) for someone at height zNow (squares), when they are in the cave's height (not walking on
  // the mountain over it); null otherwise
  WORLD.caveFloor = (x, y, zNow) => {
    const k = caveCell(x, y); if (k < 0 || zNow == null) return null;
    const f = CAVE.floor[k] * M, c = CAVE.ceil[k] * M;
    if (zNow >= c - 0.4 * M) return null;
    if (f <= zNow + 0.45 * M) return f;
    // a step up too high (a ledge, a formation's base): under the mountain you stay where you are, never on its top
    return WORLD.terrainAt(x, y) > zNow + 1.2 * M ? zNow : null;
  };
  WORLD.caveWalkable = (x, y) => { const k = caveCell(x, y); return k >= 0 && CAVE.walk[k] === 1; };
  // the cave as a "building" for the camera (draft-camera.js): its rooms (chambers and tunnels, in squares) and the ceiling
  WORLD.caveInside = () => {
    if (!CAVE.j || P.floor == null) return null;
    const k = caveCell(P.x, P.y); if (k < 0 || P.floor > CAVE.ceil[k] * M || P.floor < CAVE.floor[k] * M - 0.6 * M || WORLD.terrainAt(P.x, P.y) < P.floor + 1.2 * M) return null;
    if (!CAVE.obj) CAVE.obj = { id: 'cave', cave: true, base: 0, levels: [], hints: [], rooms: CAVE.j.rooms.map((r) => ({ x0: 28 + r.x0 * M, x1: 28 + r.x1 * M, y0: 28 - r.y1 * M, y1: 28 - r.y0 * M, z: r.floor * M, ceil: r.ceil * M, kind: 'cave', id: r.id })),
      ceilAt: (x, y) => { const q = caveCell(x, y); return q >= 0 ? CAVE.ceil[q] * M : null; },
      // (release 89) the room camera's place in a chamber or tunnel: walkable floor clear of the rock all round, with a
      // clear line to the player, as far from them as is useful (chosen once, on entering)
      camSpot: (r, px, py) => {
        const walk = (x, y) => { const q = caveCell(x, y); return q >= 0 && CAVE.walk[q] === 1; };
        const pq = caveCell(px, py), pf = pq >= 0 ? CAVE.floor[pq] * M : P.floor, pyH = pf + P.c.size * 0.8;
        let best = null, bs = -1;
        for (let x = r.x0 + 0.5; x < r.x1 - 0.5; x += 0.4) for (let y = r.y0 + 0.5; y < r.y1 - 0.5; y += 0.4) {
          const q = caveCell(x, y); if (q < 0 || CAVE.walk[q] !== 1) continue;
          const f = CAVE.floor[q] * M, c = CAVE.ceil[q] * M; if (c - f < 1.6 * M) continue;
          if (![[0.7, 0], [-0.7, 0], [0, 0.7], [0, -0.7], [0.5, 0.5], [-0.5, 0.5], [0.5, -0.5], [-0.5, -0.5]].every(([a, b]) => walk(x + a, y + b))) continue;
          const h = Math.min(c - 0.45, f + 3.4 * M), d = Math.hypot(x - px, y - py); if (d < 2.5) continue;
          let clear = true;
          for (let t = 1 / 14; t < 1 && clear; t += 1 / 14) {
            const sx = x + (px - x) * t, sy = y + (py - y) * t, sh = h + (pyH - h) * t, sq = caveCell(sx, sy);
            if (sq < 0 || sh < CAVE.floor[sq] * M + 0.15 || sh > CAVE.ceil[sq] * M - 0.15) clear = false;
          }
          if (!clear) continue;
          const sc = Math.min(d, 9) + 0.15 * (c - f);
          if (sc > bs) { bs = sc; best = { x, y, floor: f, ceil: c }; }
        }
        return best || { x: px, y: py, floor: pf, ceil: pq >= 0 ? CAVE.ceil[pq] * M : pf + 3 * M };
      } };
    return CAVE.obj;
  };
  const terrainReady = fetch('/static/draft-ground/terrain_heights.bin?v=7').then((r) => (r.ok ? r.arrayBuffer() : null))
    .then((b) => { if (b && b.byteLength === TER.nx * TER.ny * 4) { TER.h = new Float32Array(b); WORLD.hasTerrain = true; } }).catch(() => {});
  // Release 76 (the owner: "The waters are not yet live on game draft - please fix"): the sea, the river and the pond (Water
  // Library, Water Tutorials W01-W11; drawn by draft-water.js). The water's level map (249 x 249 metres like the heights,
  // -99 where there is none) says how deep the water is anywhere: wading is slow, deep water can't be entered, the camera
  // stays above it, no wild plant stands in it.
  const WAT = { nx: 481, ny: 449, hx: 165, half: 124 };                // (release 88: the extended map)
  const waterReady = Promise.all(['water_level.bin', 'water_kind.bin', 'water_bodies.json'].map((f) => fetch('/static/draft-water/' + f + '?v=6').then((r) => (r.ok ? (f.endsWith('.json') ? r.json() : r.arrayBuffer()) : null)).catch(() => null)))
    .then(([lv, kd, wb]) => {
      if (!lv || !kd || lv.byteLength !== WAT.nx * WAT.ny * 4) return;
      WORLD.riverRocks = ((wb && wb.bodies && wb.bodies.river && wb.bodies.river.rocks) || []).concat((wb && wb.bodies && wb.bodies.canyon && wb.bodies.canyon.rocks) || []);   // (release 87) and the canyon's
      WORLD.waterLevel = new Float32Array(lv); WORLD.waterKind = new Uint8Array(kd); WORLD.waterMaps = { nx: WAT.nx, ny: WAT.ny, hx: WAT.hx, half: WAT.half };
      WORLD.waterAt = (x, y) => {                                     // the water's surface under a point, in squares (null: no water near)
        const c = Math.round((x - 28) / M + WAT.hx), r = Math.round(WAT.half - (y - 28) / M);
        if (c < 0 || r < 0 || c >= WAT.nx || r >= WAT.ny) return null;
        const l = WORLD.waterLevel[r * WAT.nx + c]; return l > -50 ? l * M : null;
      };
    });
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
    const cv = WORLD.caveFloor(x, y, zNow); if (cv != null) return cv;     // (release 88) inside the cave: its own floor
    let h = 0;
    for (const f of WORLD.floors) {
      if (f.id.startsWith('GRD_Rock') || f.abs != null) continue;          // (release 87) the bridge: its road is decks
      const r = f.rect; if (x < r.x0 || x > r.x1 || y < r.y0 || y > r.y1) continue;
      const [, , top, , lift] = PIECE[f.id]; h = Math.max(h, (top + lift) * M);
    }
    let best = WORLD.terrainAt(x, y) + h;
    const lim = zNow == null ? 1e9 : zNow + 0.42 * M;
    for (const d of WORLD.decks) if (x > d.x0 && x < d.x1 && y > d.y0 && y < d.y1 && d.h > best && d.h <= lim) best = d.h;      // (release 75) house floors, porches, steps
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

  // ------------------------------------------------------------------ (release 75) the houses: the Bungalow Library
  // The owner: "create the actual bungalow house assets and implement them directly into the current game draft. Replace
  // the existing generic or placeholder houses ... Use the correct house styles for different environments, villages,
  // forests, and rural areas. Ensure that every house has proper scale, collision, placement, lighting, and interaction".
  // Each house's plan (from Blender, in metres) gives its walls (the player bumps into them; slim margins so doors are
  // easy to walk through), its floors, porches and steps (the player stands on them), its doors and its inside (the
  // roof lifts away there). The houses sit on the highest ground under them; their stone or concrete footings reach down
  // to meet lower ground. Gardens (fences, hedges, paths, flowers, garden pieces) settle each one into its place.
  const HOUSE = { man: null };
  const housesReady = fetch('/static/draft-houses/houses_manifest.json?v=6').then((r) => (r.ok ? r.json() : null)).then((m) => { HOUSE.man = m; }).catch(() => {});
  WORLD.houses = []; WORLD.houseProps = []; WORLD.decks = []; WORLD.clearRects = []; WORLD.noGrass = []; WORLD.doorways = []; WORLD.gardenVeg = []; WORLD.vegBeds = [];
  // a house's metres (x right, y back; its front faces -y) -> map squares, for a house at (h.x, h.y) turned h.rot
  // (radians about up, 0 = facing south, the map's +y; pi/2 = facing east)
  const toMap = (h, lx, ly) => { const X = lx * M, Z = -ly * M, c = Math.cos(h.rot), s = Math.sin(h.rot); return [h.x + X * c + Z * s, h.y - X * s + Z * c]; };
  const rectToMap = (h, x0, x1, y0, y1, pad = 0) => { const a = toMap(h, x0, y0), b = toMap(h, x1, y1); return { x0: Math.min(a[0], b[0]) - pad, x1: Math.max(a[0], b[0]) + pad, y0: Math.min(a[1], b[1]) - pad, y1: Math.max(a[1], b[1]) + pad }; };
  function placeHouse(id, x, y, rot) {
    const def = HOUSE.man && HOUSE.man.houses[id]; if (!def) return null;
    const plan = def.plan, h = { id, x, y, rot, plan };
    const fnd = plan.footprint || plan.floors[0], B = plan.bounds;          // (release 79: a building's footprint)
    // the highest ground under the footing (the footing reaches 1.5 m down to meet lower ground)
    let base = -1e9;
    for (let lx = fnd[0]; lx <= fnd[1] + 1e-6; lx += Math.max(0.5, (fnd[1] - fnd[0]) / 12)) for (let ly = fnd[2]; ly <= fnd[3] + 1e-6; ly += Math.max(0.5, (fnd[3] - fnd[2]) / 10)) { const [mx, my] = toMap(h, lx, ly); base = Math.max(base, WORLD.terrainAt(mx, my)); }
    h.base = base + 0.01;
    // (release 79) a wall of one storey: its height range (metres above the street) -> squares; it only stops a walker on that storey
    for (const w of plan.walls) { const r = rectToMap(h, w[0], w[1], w[2], w[3]); Object.assign(r, { thin: true, kind: w[4], house: h }); if (w.length > 6) { r.zmin = base + w[5] * M; r.zmax = base + w[6] * M; } WORLD.walls.push(r); }
    // (release 82, Indoor Camera Tutorials IC03) for the camera: the rooms and the furniture's room hints, the storey levels
    h.hints = (plan.info.hints || []).map(([x, y, F, k]) => { const [mx, my] = toMap(h, x, y); return [mx, my, h.base + F * M, k]; });
    h.rooms = (plan.info.rooms || []).map((r) => Object.assign(rectToMap(h, r[0], r[1], r[2], r[3]), { z: h.base + r[4] * M, kind: r[5] }));
    h.levels = (plan.info.levels || []).map((l) => h.base + l * M);
    // (release 83) the window panes, for the room camera only: it must not slip out through a window (a French window onto
    // a balcony has no wall piece - the player walks through it - but the camera stays in the room)
    h.glass = (plan.windows || []).map(([x, y, z0, z1, wd, nx]) => { const ax = Math.abs(nx) > 0.5, hw = wd / 2 + 0.05;
      return Object.assign(rectToMap(h, ax ? x - 0.12 : x - hw, ax ? x + 0.12 : x + hw, ax ? y - hw : y - 0.12, ax ? y + hw : y + 0.12), { thin: true, kind: 'glass', house: h, zmin: h.base + z0 * M, zmax: h.base + z1 * M }); });
    for (const f of plan.floors) { const r = rectToMap(h, f[0], f[1], f[2], f[3]); WORLD.decks.push(Object.assign(r, { h: h.base + f[4] * M, kind: f[5] })); }
    h.inside = plan.inside.map((r) => { const q = rectToMap(h, r[0], r[1], r[2], r[3]); return [q.x0, q.x1, q.y0, q.y1]; });
    // (release 79) a building in a row: its cut-away stops at its own side walls (padded, it would open the neighbours'
    // shared walls and show their rooms); front and back reach its awnings, balconies and cornices
    const bx = plan.footprint ? rectToMap(h, plan.footprint[0] + 0.02, plan.footprint[1] - 0.02, B[2] - 0.4, B[3] + 0.4) : rectToMap(h, B[0], B[1], B[2], B[3], 0.4); h.box = [bx.x0, bx.x1, bx.y0, bx.y1];
    h.cutY = h.base + ((plan.info.F || 0) + plan.cut) * M; h.r = Math.hypot(B[1] - B[0], B[3] - B[2]) * M / 2 + 1; h.hgt = (B[4] || 4) * M; h.storeys = plan.info.storeys || 1;
    WORLD.clearRects.push(rectToMap(h, B[0], B[1], B[2], B[3], 0.6));
    WORLD.noGrass.push(rectToMap(h, fnd[0], fnd[1], fnd[2], fnd[3], 0.1));
    for (const f of plan.floors) if (f[5] !== 'floor') WORLD.noGrass.push(rectToMap(h, f[0], f[1], f[2], f[3], 0.05));
    for (const d of plan.doors) {      // the doorway: the player is drawn to its middle as they walk through
      const cx = d.hinge[0] + d.along[0] * d.w / 2, cy = d.hinge[1] + d.along[1] * d.w / 2, [mx, my] = toMap(h, cx, cy), [ax, ay] = toMap(h, cx + d.along[0], cy + d.along[1]);
      WORLD.doorways.push({ x: mx, y: my, alongX: Math.abs(ax - mx) > Math.abs(ay - my), half: (d.w / 2) * M, house: h });
    }
    WORLD.houses.push(h); return h;
  }
  function placeProp(id, x, y, rot, base) {
    const def = HOUSE.man && HOUSE.man.props[id]; if (!def) return null;
    const p = { id, x, y, rot, base: base != null ? base : WORLD.terrainAt(x, y) + 0.01 };
    for (const w of def.walls) { const r = rectToMap(p, w[0], w[1], w[2], w[3]); WORLD.walls.push(Object.assign(r, { thin: true, kind: w[4] })); }
    for (const f of def.floors || []) { const r = rectToMap(p, f[0], f[1], f[2], f[3]); WORLD.decks.push(Object.assign(r, { h: p.base + f[4] * M, kind: f[5] })); }
    const B = def.bounds; p.r = Math.hypot(B[1] - B[0], B[3] - B[2]) * M / 2 + 0.5;
    if (/Pond|Kubo|Well|Firewood/.test(id)) { WORLD.clearRects.push(rectToMap(p, B[0], B[1], B[2], B[3], 0.3)); WORLD.noGrass.push(rectToMap(p, B[0], B[1], B[2], B[3], 0.05)); }
    WORLD.houseProps.push(p); return p;
  }
  // a row of fence (or wall, hedge) sections along a line in a house's metres, leaving gaps [[from, to], ...]
  function fenceLine(h, kind, a, b, gaps = []) {
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]), dx = (b[0] - a[0]) / L, dy = (b[1] - a[1]) / L;
    const seg = kind === 'log' ? 2.5 : 2.0, ang = Math.atan2(dy, dx);
    for (let t = 0; t + seg <= L + 0.01; t += seg) {
      const tm = t + seg / 2; if (gaps.some(([g0, g1]) => tm + seg / 2 > g0 && tm - seg / 2 < g1)) continue;
      const lx = a[0] + dx * tm, ly = a[1] + dy * tm, [mx, my] = toMap(h, lx, ly);
      if (kind === 'hedge') {
        // (2 m hedge pieces: half as many leaf cards as 1 m ones for the same hedge)
        WORLD.gardenVeg.push({ k: 'b', id: 'BSH_Hedge_Low_2m', x: mx, y: my, r: h.rot + ang, sc: 1, sink: 0.02, hedge: true });
        const ex = Math.abs(dx) * 1.0 + Math.abs(dy) * 0.3, ey = Math.abs(dy) * 1.0 + Math.abs(dx) * 0.3;
        WORLD.walls.push(Object.assign(rectToMap(h, lx - ex, lx + ex, ly - ey, ly + ey), { thin: true, kind: 'hedge' })); continue;
      }
      const id = { picket: 'BNP_Fence_Picket', stone: 'BNP_Wall_Stone', bamboo: 'BNP_Fence_Bamboo', log: 'BNP_Fence_Log' }[kind];
      placeProp(id, mx, my, h.rot + ang);          // (a section runs along its local x; turned to the line)
    }
  }
  const atLocal = (h, lx, ly) => toMap(h, lx, ly);
  // the gardens: each style its own fence, paths, plants and garden pieces (in the house's metres)
  function garden(h, o) {
    const B = h.plan.bounds, steps = h.plan.floors.filter((f) => f[5] === 'step'), door = h.plan.doors[0];
    const dx = door ? door.hinge[0] + door.along[0] * door.w / 2 : 0;
    const sy = steps.length ? Math.min(...steps.map((f) => f[2])) : B[2];            // the front of the lowest step
    const yard = o.yard != null ? o.yard : 5, fy = B[2] - yard, wx0 = B[0] - (o.sideL ?? o.side ?? 2.5), wx1 = B[1] + (o.sideR ?? o.side ?? 2.5), by = B[3] + (o.back ?? 2);
    WORLD.clearRects.push(rectToMap(h, wx0, wx1, fy, by));           // the garden plot: no wild trees or bushes in it
    // the path: from the steps straight out to the fence line (or a fixed length)
    const pathLen = sy - fy, pid = o.path || 'GRD_Path_Brick_RunningBond_4m', plen = pid === 'GRD_Path_Dirt_8m' ? 8 : 4;
    if (o.path !== null) for (let t = 0; t < pathLen - 0.5; t += plen) {
      const [mx, my] = atLocal(h, dx, sy - Math.min(t + plen / 2, pathLen - plen / 2 + 0.2));
      const f = { id: pid, x: mx, y: my, rot: h.rot }; WORLD.floors.push(f);
    }
    if (o.fence) {
      const gap = [[dx - wx0 - 0.9, dx - wx0 + 0.9]];
      fenceLine(h, o.fence, [wx0, fy], [wx1, fy], gap);
      if (o.fence === 'picket') { const [gx, gy] = atLocal(h, dx, fy); placeProp('BNP_Gate_Picket', gx, gy, h.rot); }
      if (o.sides !== false) { fenceLine(h, o.fence, [wx0, by], [wx0, fy]); fenceLine(h, o.fence, [wx1, fy], [wx1, by]); }
      if (o.backFence) fenceLine(h, o.fence, [wx1, by], [wx0, by]);
    }
    // plants: flowering bushes either side of the steps, boxwood along the path, a tree in a front corner
    const fl = o.flowers || ['BSH_Hydrangea_M', 'BSH_RoseBush_S'], bb = o.border || 'BSH_Boxwood_Ball_S';
    [-1, 1].forEach((sd, i) => { const [mx, my] = atLocal(h, dx + sd * 1.9, sy - 0.6); WORLD.gardenVeg.push({ k: 'b', id: fl[i % fl.length], x: mx, y: my, r: i * 2.1, sc: 1, sink: 0.03 }); });
    for (let t = 1.6; t < pathLen - 0.8; t += 2.4) [-1, 1].forEach((sd) => { const [mx, my] = atLocal(h, dx + sd * 1.25, sy - t); WORLD.gardenVeg.push({ k: 'b', id: bb, x: mx, y: my, r: t, sc: 0.9, sink: 0.03 }); });
    for (const [lx, ly, tid] of o.trees || []) { const [mx, my] = atLocal(h, lx, ly); WORLD.gardenVeg.push({ k: 't', id: tid, x: mx, y: my, r: lx, sc: 0.9, sink: 0.1, solid: true }); }
    for (const [lx, ly, r, type] of o.beds || []) { const [mx, my] = atLocal(h, lx, ly); WORLD.vegBeds.push({ x: mx, y: my, r: r * M, type }); }
    for (const [lx, ly, bid] of o.bushes || []) { const [mx, my] = atLocal(h, lx, ly); WORLD.gardenVeg.push({ k: 'b', id: bid, x: mx, y: my, r: lx * 1.7, sc: 1, sink: 0.03 }); }
    for (const [pid2, lx, ly, rr, onDeck] of o.props || []) {
      const [mx, my] = atLocal(h, lx, ly), deck = onDeck ? WORLD.decks.filter((d) => mx > d.x0 && mx < d.x1 && my > d.y0 && my < d.y1).reduce((a, d) => Math.max(a, d.h), -1e9) : null;
      placeProp(pid2, mx, my, h.rot + (rr || 0), deck != null && deck > -1e8 ? deck : null);
    }
    for (const [lx, ly] of o.lamps || []) {
      const t = PROPS.find((p) => /Path Glow/i.test(p.name || '')); if (!t || t.builtin) break;
      const [mx, my] = atLocal(h, lx, ly); WORLD.things.push({ t, x: mx, y: my });
    }
  }
  // the town: two rows facing south (the north row to the main road, the south row to the beach); the country round it:
  // a farmhouse west of the town, crofts on the west hill and in the northern hills, log cabins in the forest
  function placeHouses() {
    if (!HOUSE.man) return;
    // a town house by its front wall's map line (facing south): its middle is half its depth north of the front
    const T = (id, x, frontY) => { const p = HOUSE.man.houses[id]; if (!p) return null; return placeHouse(id, x, frontY + p.plan.floors[0][2] * M, 0); };
    const N = 13.0, S = 47.5;              // the north row's and south row's front walls (map y)
    const tree = (sp, v) => `VEG_${sp}_${v}`;
    // (release 78) all in the west half of the wider town, both rows, the road between them: the first layout, in the half
    const WH = (x) => -28 + x * 0.95;
    const linea = T('BNG_Modern_Linea', WH(8.6), N), home = T('BNG_Traditional_Homestead', WH(18.8), N), slope = T('BNG_Modern_Slope', WH(39.4), N), terra = T('BNG_Modern_Terra', WH(49.5), N);
    const lan1 = T('BNG_Tropical_Lanai', WH(10.0), S), lin2 = T('BNG_Modern_Linea', WH(23.5), S), lan2 = T('BNG_Tropical_Lanai', WH(44.5), S);
    // north row gardens: the fence line just before the sidewalk (map y 22.9); the homestead's ends before the plaza's west court
    const yd = (h, mapY) => (mapY - h.y) / M + h.plan.bounds[2];        // metres from the house's front bound to a map line south of it
    if (linea) garden(linea, { yard: yd(linea, 22.9), fence: 'hedge', side: 1.8, flowers: ['BSH_Azalea_M', 'BSH_Azalea_M'], border: 'BSH_Boxwood_Cone', lamps: [[-1.5, -6.5], [-1.5, -10.0], [0.5, -13.5], [-1.5, -17.0]], trees: [[5.5, -8.5, tree('Maple', 'V04_TallSlender')], [-5.6, -9.0, tree('Birch', 'V01_Young')]], props: [['BNP_Bench', 7.4, -1.5, Math.PI / 2]], beds: [[3.0, -6.2, 1.2, 'FLW_Lavender']] });
    if (home) garden(home, { yard: yd(home, 22.9), fence: 'picket', side: 1.6, flowers: ['BSH_Hydrangea_M', 'BSH_RoseBush_M'], trees: [[-5.4, -8.6, tree('Apple', 'V05_ShortWide')], [5.8, -8.9, tree('Sakura', 'V02_Mature')]], props: [['BNP_Mailbox', 1.4, -11.0, 0], ['BNP_Bench', 3.2, -5.0, 0, true]], beds: [[-3.0, -8.6, 1.2, 'FLW_Tulip'], [3.0, -8.8, 1.1, 'FLW_Rose']] });
    if (slope) garden(slope, { yard: yd(slope, 22.9), fence: 'hedge', side: 0.6, flowers: ['BSH_Croton_M', 'BSH_Croton_M'], border: 'BSH_Boxwood_Ball_S', lamps: [[-0.6, -7.0], [-0.6, -10.0]], trees: [[4.6, -8.0, tree('Birch', 'V04_TallSlender')]], props: [['BNP_PatioSet', -3.2, -5.4, 0, true]], beds: [[2.6, -7.0, 1.4, 'FLW_Lavender']] });
    if (terra) garden(terra, { yard: yd(terra, 22.9), fence: 'stone', side: 0.6, flowers: ['BSH_Hibiscus_S', 'BSH_Azalea_M'], border: 'BSH_Boxwood_Ball_S', trees: [[-5.2, -9.0, tree('Cypress', 'V02_Mature')], [-5.6, -12.5, tree('Cypress', 'V01_Young')]], props: [['BNP_PatioSet', 3.5, -6.0, 0, true]], beds: [[-2.6, -7.0, 1.3, 'FLW_Lavender']] });
    // south row: open to the beach at the front, bamboo or hedge on the sides; the tropical gardens have a nipa kubo and a pond
    const tropical = { fence: 'bamboo', yard: 1.2, side: 2.2, back: -3, path: null, flowers: ['BSH_Hibiscus_M', 'BSH_Hibiscus_S'], border: 'BSH_Croton_S', bushes: [[-8.2, -1.0, 'BSH_LargeLeaf_Banana_Mature'], [8.4, 2.5, 'BSH_LargeLeaf_ElephantEar_L'], [8.6, -2.6, 'BSH_Fern_L']] };
    if (lan1) garden(lan1, Object.assign({}, tropical, { sideL: 5.4, sideR: 3.2, trees: [[-9.0, 2.6, tree('Palm', 'V02_Mature')], [9.6, -4.6, tree('Palm', 'V04_TallSlender')]], props: [['BNP_Kubo', -10.4, -2.4, Math.PI / 2], ['BNP_Pond', 9.2, 1.0, 0], ['BNP_Lounger', -3.6, -6.0, 0, true], ['BNP_Lounger', -2.6, -6.0, 0, true]] }));
    if (lan2) garden(lan2, Object.assign({}, tropical, { sideL: 2.2, sideR: 5.4, trees: [[9.2, 2.8, tree('Palm', 'V05_ShortWide')], [-8.8, -4.8, tree('Palm', 'V06_Dense')]], props: [['BNP_Kubo', 10.4, -2.4, -Math.PI / 2], ['BNP_Lounger', 3.0, -6.0, 0, true], ['BNP_Lounger', 4.0, -6.0, 0, true], ['BNP_PatioSet', -4.0, -6.2, 0, true]] }));
    if (lin2) garden(lin2, { fence: 'hedge', yard: 1.5, side: 1.6, back: -3, path: null, flowers: ['BSH_Hydrangea_M', 'BSH_Azalea_Wide'], border: 'BSH_Boxwood_Cone', trees: [[-6.2, 3.0, tree('Magnolia', 'V05_ShortWide')]], props: [['BNP_Bench', 6.9, -2.0, Math.PI / 2]] });
    // the country
    const country = (id, X, Y, rot, o) => { const [x, y] = sqOf(X, Y); const h = placeHouse(id, x, y, rot); if (h) garden(h, o); return h; };
    // (the farmhouse sits clear of the main road's west end (release 78: 7 m further south, the road being longer); the croft is in the green northern hills, the west hill is desert)
    country('BNG_Traditional_Homestead', -49, -20, Math.PI / 2, { fence: 'picket', yard: 6, side: 3, back: 4, backFence: true, path: 'GRD_Path_Dirt_8m', flowers: ['BSH_Hydrangea_M', 'BSH_RoseBush_S'], trees: [[-6.5, -7.5, tree('Apple', 'V02_Mature')], [6.5, -6.5, tree('Apple', 'V09_Irregular')], [7.5, 5.5, tree('Oak', 'V02_Mature')]], props: [['BNP_Mailbox', 1.7, -9.5, 0], ['BNP_Well', -6.8, 3.0, 0]], beds: [[-3.0, -7.5, 1.4, 'FLW_Sunflower'], [3.0, -7.5, 1.2, 'FLW_Daisy']] });
    country('BNG_Rustic_Croft', -34, 77, 0, { fence: 'stone', yard: 5, side: 3, back: 4, backFence: true, path: 'GRD_Path_Dirt_8m', flowers: ['BSH_RoseBush_S', 'BSH_Hazel_M'], border: 'BSH_Boxwood_Natural', trees: [[-7.0, -6.0, tree('Apple', 'V05_ShortWide')], [7.2, 4.5, tree('Ash', 'V02_Mature')]], props: [['BNP_Well', 6.6, -4.4, 0], ['BNP_Firewood', -7.0, 2.4, Math.PI / 2], ['BNP_Bench', -3.2, -4.8, 0]], beds: [[2.4, -6.0, 1.3, 'FLW_Wildflowers']] });
    country('BNG_Rustic_Croft', -28, 50, 0, { fence: 'log', yard: 5, side: 3, back: 4, backFence: true, path: 'GRD_Path_Dirt_8m', flowers: ['BSH_Hazel_M', 'BSH_RoseBush_S'], trees: [[6.8, -6.0, tree('Maple', 'V02_Mature')]], props: [['BNP_Firewood', 7.0, 2.0, -Math.PI / 2], ['BNP_PatioSet', -6.0, -3.5, 0]], beds: [[-2.6, -6.0, 1.3, 'FLW_Meadow']] });
    country('BNG_Forest_Cabin', -88, -31, Math.PI / 2, { fence: 'log', yard: 4, side: 2.5, back: 3, sides: false, path: null, flowers: ['BSH_Fern_M', 'BSH_Fern_S'], border: 'BSH_Fern_S', props: [['BNP_Firewood', 5.0, 1.0, Math.PI / 2], ['BNP_Bench', -4.2, -3.6, 0]] });
    country('BNG_Forest_Cabin', -76, -37, Math.PI / 2, { fence: null, yard: 3, path: null, flowers: ['BSH_Fern_L', 'BSH_Juniper_S'], border: 'BSH_Fern_S', props: [['BNP_Firewood', -5.0, 1.0, Math.PI / 2]] });
  }
  // Release 79 (the owner: "Tutorial: Realistic European-Style Commercial Buildings (2-5 Floors) ... Place them
  // strategically around the square"): the European Commercial Library's five buildings (Draft Game Assets/European
  // Commercial Library, European Commercial Tutorials C01-C12) frame the square's north side as one street front: built
  // directly side by side (shared walls), fronts on one line facing the plaza across a terrace, heights stepping 3-2-5-3-4
  // floors (the hotel, the tallest, in the middle behind the plaza). On the terrace: café tables and parasols, menu
  // boards, planters, benches and bins; bollards along the square's road side.
  function placeBuildings() {
    if (!HOUSE.man || !HOUSE.man.houses.EUC_Hotel_du_Parc) return;
    const yF = 11.5;                                                  // the row's front line (map y), 6.6 m back from the plaza
    const row = ['EUC_Librairie', 'EUC_Boulangerie', 'EUC_Hotel_du_Parc', 'EUC_Paris_Cafe', 'EUC_Napoli_Pizzeria'];
    const wid = (id) => { const f = HOUSE.man.houses[id].plan.footprint; return f[1] - f[0]; }, dep = (id) => { const f = HOUSE.man.houses[id].plan.footprint; return f[3] - f[2]; };
    let x = 56 - (wid(row[0]) + wid(row[1]) + wid(row[2]) / 2) * M;    // the hotel's middle on the plaza's axis (x 56)
    for (const id of row) { placeHouse(id, x + wid(id) * M / 2, yF - dep(id) * M / 2, 0); x += wid(id) * M; }
    const P_ = (id, px, py, rot = 0) => placeProp(id, px, py, rot);
    for (const px of [62.4, 65.9]) P_('EUP_Cafe_Parasol', px, 13.9);           // the café's terrace
    for (const px of [70.6, 72.9]) P_('EUP_Cafe_Parasol', px, 13.9);           // the pizzeria's
    for (const px of [46.8, 50.4]) P_('EUP_Bistro_Set', px, 13.2);             // the bakery's
    P_('EUP_Bistro_Set', 52.7, 13.2);                                          // the gelateria's
    P_('EUP_Menu_Aframe', 65.4, 12.3, 0.3); P_('EUP_Menu_Aframe', 67.6, 12.3, -0.3);
    for (const [px, py] of [[39.6, 12.6], [74.5, 12.6], [55.75, 12.15], [57.95, 12.15]]) P_('EUP_Planter', px, py);
    for (const px of [52.0, 60.0]) P_('BNP_Bench', px, 15.4, 0);
    for (const px of [50.6, 61.4]) P_('EUP_Bin', px, 15.4);
    for (const px of [33, 36, 39, 42, 45, 48, 64, 67, 70, 73, 76, 79]) P_('EUP_Bollard', px, 23.6);
  }
  // Release 81 (the owner chose the beachfront for the European Residential Library's seven homes, then: "Fix the street on
  // the beachfront buildings. It should be granite and sandstone floors as well. Add lamps accordingly"): the homes side by
  // side on the town's south edge in the east half, fronts on map line y 50.5 facing the sea, from x 29: Paris, Amsterdam,
  // London, German, Alpine, Mediterranean, modern (Draft Game Assets/European Residential Library, Tutorials R01-R12).
  // In front of them: a sandstone sidewalk (the square's stone) to y 53.2, then a granite promenade to the beach (57.4),
  // painted in draft-3d.js; the Swan Arc lamps along the promenade's sea edge (buildWorld).
  function placeBeachfront() {
    if (!HOUSE.man || !HOUSE.man.houses.EUR_Paris_Haussmann) return;
    const yF = 50.5; let x = 29.0;
    for (const id of ['EUR_Paris_Haussmann', 'EUR_Canal_House', 'EUR_London_Terrace', 'EUR_Fachwerk_House', 'EUR_Alpine_Chalet', 'EUR_Med_House', 'EUR_Modern_Block']) {
      const f = HOUSE.man.houses[id].plan.footprint, w = (f[1] - f[0]) * M, d = (f[3] - f[2]) * M;
      placeHouse(id, x + w / 2, yF - d / 2, 0); x += w;
    }
  }
  function buildWorld() {
    const r = rng(65);
    const aspect = (t) => (t.img && ready(t.img) ? wOf(t.img) / hOf(t.img) : 1);
    layFloors(); layRocks(rng(69)); layRiverRocks(rng(76)); layNewRocks(rng(88)); layFallsRocks(rng(89));
    // (release 75) the bungalows and their gardens replace the stand-in rows (release 68) and their forecourts
    placeHouses(); placeBuildings(); placeBeachfront(); layBridge();
    for (const f of WORLD.floors) f.rect = f.rect || footprint(f);
    // trees only on bare soil, clear of every paved or laid piece and of the houses
    const free = (x, y, rad) => {
      if (onFloor(x, y, rad + 0.3)) return false;
      if (WORLD.clearRects.some((r) => x > r.x0 - rad && x < r.x1 + rad && y > r.y0 - rad && y < r.y1 + rad)) return false;
      for (const o of WORLD.things) { const half = (o.wsq || 0.6) / 2 + rad; if (Math.abs(o.x - x) < half && y < o.y + rad + 0.6 && y > o.y - (o.wsq ? Math.min(4, o.wsq * 0.7) : 0.6) - rad) return false; }
      for (const w of WORLD.walls) if ('r' in w && Math.hypot(w.cx - x, w.cy - y) < w.r + rad) return false;
      return true;
    };
    for (let i = 0, n = 0; i < 1500 && n < (WORLD.houses.length ? 0 : 40); i++) {        // (release 78: none: the town is paved; the owner, "The sakura trees and other trees on the pavement. Remove them")        // (release 75: 16; the gardens plant their own)
      const x = WORLD.tx0 + 1 + r() * (54 - 2), y = 1 + r() * (WORLD.h - 2);                // (release 78: the same number, in the west half with the houses; the square stays open)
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
    // (release 78, the owner: "Use just 1 type of lamp post along the road, 1 type on the plaza"): the road's lamps all
    // Crook & Lantern, the square's corners all Landmark Candelabra (the gardens' path lamps are all Path Glow already)
    const ROAD_LAMP = PROPS.find((t) => t.id === 'crooklamp') || PROPS[0], PLAZA_LAMP = PROPS.find((t) => t.id === 'lamplandmarkcand') || ROAD_LAMP;
    // street lamps on both sidewalks, near the kerb, clear of the crossing
    // (release 78) evenly spaced, 9 a side, every 12 squares (18 m), the two sides staggered by half that, clear of the crossing
    for (const [side, off] of [[-1, 0], [1, 6]]) for (let k = 0; k < 9; k++) {
      let x = WORLD.tx0 + 3 + off + k * 12; if (Math.abs(x - 28) < 3.2) x += x < 28 ? -3.2 : 3.2;
      WORLD.things.push({ t: ROAD_LAMP, x, y: 28 + side * (3.7 * M + 0.35) });
    }
    // (release 78) a lamppost at each corner of the granite square (the east half of the town)
    // (release 81: the south corners moved north, in front of the beachfront homes' backs: the homes stand where they were)
    for (const [x, y] of [[31, 1.4], [WORLD.tx1 - 1.6, 1.4], [31, 38.0], [WORLD.tx1 - 1.6, 38.0]]) WORLD.things.push({ t: PLAZA_LAMP, x, y, corner: true });
    // (release 81, the owner: "Fix the street on the beachfront buildings. It should be granite and sandstone floors as
    // well. Add lamps accordingly"): the seafront promenade's lamps, one type (Swan Arc), on its sea edge every 8 squares
    const SEA_LAMP = PROPS.find((t) => t.id === 'lampswanarclamp') || ROAD_LAMP;
    for (let x = 31.5; x < WORLD.tx1 - 1; x += 8) WORLD.things.push({ t: SEA_LAMP, x, y: 56.9, sea: true });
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
  // (release 85) the anime foliage: five species in three variations replace the old twenty species in nine. Every old tree
  // name is mapped to the nearest new one (with a size factor so a birch's spot doesn't get a full oak); young trees are
  // dropped (the owner: "only have 3 variations per tree specie. Drop the younger trees"); cacti and dead trees stay.
  const AF_SP = { Oak: ['Oak', 1], Ash: ['Oak', 0.85], Birch: ['Oak', 0.7, 'V04_TallSlender'], Willow: ['Oak', 0.8, 'V08_WideCanopy'], Apple: ['Oak', 0.55], Banyan: ['Oak', 1, 'V08_WideCanopy'],
    Magnolia: ['Oak', 0.6], Maple: ['Maple', 1], Sakura: ['Sakura', 1], Pine: ['Pine', 1], Spruce: ['Pine', 1], Fir: ['Pine', 0.95], Cedar: ['Pine', 0.9, 'V08_WideCanopy'],
    Cypress: ['Pine', 0.75, 'V04_TallSlender'], Redwood: ['Pine', 1.25, 'V04_TallSlender'], Sequoia: ['Pine', 1.2], Palm: ['Palm', 1], Coconut: ['Palm', 1],
    Cactus: ['Cactus', 1], Dead: ['Dead', 1] };          // (release 86) the cactus (now 3.4-4 m, was up to 15 m) and the dead trees are anime models too
  const AF_V = { V02_Mature: 'V02_Mature', V03_Old: 'V02_Mature', V06_Dense: 'V02_Mature', V09_Irregular: 'V02_Mature', V04_TallSlender: 'V04_TallSlender', V07_Sparse: 'V04_TallSlender', V05_ShortWide: 'V08_WideCanopy', V08_WideCanopy: 'V08_WideCanopy' };
  function afTree(id) {               // -> [new id, size factor] or null (dropped)
    const m = /^VEG_([A-Za-z]+)_(V\d\d_[A-Za-z]+)$/.exec(id || '');
    if (!m || !VEG.man || !VEG.man.af || VEG.man.trees[id] && !/^(Oak|Maple|Sakura|Pine|Palm)$/.test(m[1]) && VEG.man.trees[id].species) return [id, 1];
    if (m[2] === 'V01_Young') return null;
    const sp = AF_SP[m[1]]; if (!sp) return [id, 1];
    const v = sp[2] || AF_V[m[2]] || 'V02_Mature', nid = `VEG_${sp[0]}_${v}`;
    return VEG.man.trees[nid] ? [nid, sp[1]] : null;
  }
  function plantWorld() {
    WORLD.veg = []; WORLD.vegBeds = WORLD.vegBeds || [];       // (release 75: the gardens' flower beds are already in)
    if (!VEG.man) return;
    const r = rng(70), T = VEG.man.trees, Bu = VEG.man.bushes;
    const solid = (id, x, y, rad) => WORLD.walls.push({ cx: x, cy: y, r: rad });
    for (const o of WORLD.things) if (o.veg) { const d = T[o.veg.id]; WORLD.veg.push({ k: 't', id: o.veg.id, x: o.x, y: o.y, r: r() * 6.283, sc: 0.9 + r() * 0.2, sink: 0.1 }); }
    const near = (x, y, d) => WORLD.veg.some((v) => Math.hypot(v.x - x, v.y - y) < d) || WORLD.walls.some((w) => ('r' in w && Math.hypot(w.cx - x, w.cy - y) < w.r + d * 0.5) || (!('r' in w) && x > w.x0 - 0.3 && x < w.x1 + 0.3 && y > w.y0 - 0.3 && y < w.y1 + 0.3));
    const okSpot = (x, y, pad) => !onFloor(x, y, pad) && !near(x, y, 0.9) && x > WORLD.tx0 + 0.5 && y > 0.5 && x < WORLD.tx1 - 0.5 && y < WORLD.h - 0.5;
    const flowering = ['BSH_RoseBush_S', 'BSH_Hydrangea_M', 'BSH_Azalea_M', 'BSH_Hibiscus_S', 'BSH_RoseBush_M'];
    const beds = ['FLW_Rose', 'FLW_Tulip', 'FLW_Lavender', 'FLW_Hydrangea', 'FLW_Lily', 'FLW_Daisy', 'FLW_Tulip'];
    // outside the town: the placement file (metres; x east, y north) -> map squares
    for (const p of VEG.place.items) {
      const [x, y] = sqOf(p.x, p.y), def = (p.k === 't' ? T : Bu)[p.k === 't' ? ((afTree(p.id) || [])[0]) : p.id]; if (!def) continue;
      // (release 77, the owner: "Remove the young trees, non palm trees and bushes along the beach coastline"): on the
      // beach (south of y = -38 m, east of the cliff coast; the forest's and the cliff's own plants stay) only grown palms stand
      if (p.y < -38 && p.x > -58 && !/^(forest|cliff)_/.test(p.layer || '') && !(/^VEG_(Coconut|Palm)_/.test(p.id) && !/_Young$/.test(p.id))) continue;
      if (x < WORLD.x0 || x > WORLD.x1 || y < WORLD.y0 || y > WORLD.y1) continue;
      let pid = p.id, psc = p.sc;
      if (p.k === 't') { const a = afTree(p.id); if (!a) continue; pid = a[0]; psc = (p.sc || 1) * a[1]; }
      let rot = (p.r * Math.PI) / 180;
      if (p.layer === 'beach_palms' && def.lean != null) rot = -def.lean + (r() - 0.5) * 1.1;     // palms lean out over the beach (south)
      WORLD.veg.push({ k: p.k, id: pid, x, y, r: rot, sc: psc, sink: p.sink });
    }
    // (release 76) no wild plant stands in the water or at its very edge
    if (WORLD.waterAt) WORLD.veg = WORLD.veg.filter((v) => { const l = WORLD.waterAt(v.x, v.y); return l == null || WORLD.terrainAt(v.x, v.y) - l > 0.12 * M; });
    // (release 75) the houses' plots are cleared of wild plants; the gardens' own plants go in
    const inClear = (x, y, pad) => WORLD.clearRects.some((r) => x > r.x0 - pad && x < r.x1 + pad && y > r.y0 - pad && y < r.y1 + pad);
    WORLD.veg = WORLD.veg.filter((v) => !inClear(v.x, v.y, v.k === 't' ? 1.2 : 0.3));
    for (const g0 of WORLD.gardenVeg) {
      let g = g0;
      if (g.k === 't') { const a = afTree(g.id); if (!a) continue; g = { ...g0, id: a[0], sc: (g0.sc || 1) * a[1] }; }
      if ((g.k === 't' ? T : Bu)[g.id]) WORLD.veg.push(g);
    }
    // (release 78, the owner: "along the side of road where the house are sittings - add pine trees or that tall thin
    // trees"): a row of tall, slender cypresses with a few pines each side of the road in the west half, on the granite
    // between the sidewalk and the gardens, every 4 squares (6 m), leaving the garden paths open
    {
      const doors = WORLD.doorways.filter((d) => d.house && WORLD.houses.includes(d.house) && d.house.y > 0 && d.house.y < 56);
      const sp = ['VEG_Cypress_V04_TallSlender', 'VEG_Cypress_V04_TallSlender', 'VEG_Pine_V04_TallSlender', 'VEG_Cypress_V04_TallSlender', 'VEG_Cypress_V02_Mature'];
      let n = 0;
      for (const [y, northSide] of [[28 - 5.7 * M - 0.75, true], [28 + 5.7 * M + 0.75, false]]) {
        for (let x = WORLD.tx0 + 2; x < 25; x += 4) {
          if (doors.some((d) => (d.house.y < 28) === northSide && Math.abs(d.x - x) < 2.2)) continue;       // a garden's path to its gate
          const id0 = sp[n++ % sp.length], a = afTree(id0); if (!a || !T[a[0]]) continue;
          WORLD.veg.push({ k: 't', id: a[0], x, y, r: n * 2.39, sc: (id0.includes('Slender') ? 0.62 + (n % 3) * 0.05 : 0.8) * a[1], sink: 0.1, street: true });
        }
      }
    }
    // (release 78) no tree on the town's pavement (the gardens' too) but the roadside row
    WORLD.veg = WORLD.veg.filter((v) => v.k !== 't' || v.street || !(v.x > WORLD.tx0 - 0.5 && v.x < WORLD.tx1 + 0.5 && v.y > -0.5 && v.y < (v.x > 27.5 ? 58.2 : 56.5)));   // (release 81: and the seafront promenade)
    // (release 88) nothing stands on the new road or the new town's paving
    WORLD.veg = WORLD.veg.filter((v) => !(Math.abs(v.x - 28) < 4.5 && v.y < 21 && v.y > 28 - 270 * M) && !onFloor(v.x, v.y, v.k === 't' ? 1.0 : 0.3));
    // (release 88, the owner: "surround it with tall mountains ... Fill the area with trees and include some rocky mountain
    // terrain"): the new ground's plants, on a fixed lattice (the same every visit): forests in patches on the valley's
    // slopes and the mountains' lower flanks (pines higher up, oaks and maples lower), bushes between; never on the road,
    // the new town's paving, the cave's gorge, the stream or the water; not on slopes too steep or ground too high
    {
      const rf = rng(88), NTn = WORLD.newTown, T2 = VEG.man.trees, B2 = VEG.man.bushes;
      const pines = ['VEG_Pine_V02_Mature', 'VEG_Pine_V04_TallSlender', 'VEG_Pine_V08_WideCanopy', 'VEG_Pine_V04_TallSlender'];
      const broad = ['VEG_Oak_V02_Mature', 'VEG_Oak_V08_WideCanopy', 'VEG_Maple_V02_Mature', 'VEG_Oak_V04_TallSlender', 'VEG_Maple_V08_WideCanopy'];
      const shrubs = ['BSH_Hazel_M', 'BSH_Juniper_M', 'BSH_Fern_M', 'BSH_Privet_M', 'BSH_Juniper_S', 'BSH_Fern_L'];
      const patch = (X, Y) => 0.5 + 0.32 * Math.sin(X * 0.041 + 1.7) * Math.sin(Y * 0.047 + 0.3) + 0.22 * Math.sin(X * 0.097 + Y * 0.073 + 2.0);
      const STEP = 10;
      for (let X = -160; X < 312; X += STEP) for (let Y = -118; Y < 320; Y += STEP) {
        if (X <= 165 && Y <= 124) continue;                                    // the old map keeps its own placement
        const jx = X + (rf() - 0.5) * STEP * 0.85, jy = Y + (rf() - 0.5) * STEP * 0.85, [x, y] = sqN(jx, jy), roll = rf(), pick = rf(), size = rf(), turn = rf();
        if (x < WORLD.x0 + 1 || x > WORLD.x1 - 1 || y < WORLD.y0 + 1 || y > WORLD.y1 - 1) continue;
        const h = WORLD.terrainAt(x, y) / M, sl = Math.hypot(WORLD.terrainAt(x + M, y) / M - h, WORLD.terrainAt(x, y + M) / M - h);
        if (h > 68 || sl > 0.62) continue;
        if (Math.abs(jx) < 13 && jy > 41 && jy < NTn.Y0) continue;                // the road's valley
        if (jx > NTn.X0 - 10 && jx < NTn.X1 + 10 && jy > NTn.Y0 - 10 && jy < NTn.Y1 + 10) continue;   // the new town's ground
        if (jx > 172 && jx < 206 && Math.abs(jy - 52) < 16) continue;            // the cave's gorge and mouth
        if ((WORLD.falls || []).some((F) => Math.hypot(jx - F.x, jy - F.y) < F.r + 9 || (Math.abs(jx - F.x) < F.r + 6 && jy < F.y && jy > F.y - 34))) continue;   // a clearing in front of each waterfall
        if (WORLD.waterAt) { const l = WORLD.waterAt(x, y); if (l != null && WORLD.terrainAt(x, y) - l < 0.4 * M) continue; }
        if (onFloor(x, y, 1.5)) continue;
        const n = patch(jx, jy);
        if (n > 0.52 && roll < 0.8) {
          const id = h > 22 || (h > 10 && pick < 0.5) ? pines[Math.floor(pick * pines.length)] : broad[Math.floor(pick * broad.length)];
          if (T2[id]) WORLD.veg.push({ k: 't', id, x, y, r: turn * 6.283, sc: 0.8 + size * 0.35, sink: 0.1 });
        } else if (roll < 0.22 && h < 40) {
          const id = shrubs[Math.floor(pick * shrubs.length)];
          if (B2[id]) WORLD.veg.push({ k: 'b', id, x, y, r: turn * 6.283, sc: 0.8 + size * 0.4, sink: 0.05 });
        }
      }
    }
    // (AM08, Alpine Mountain Tutorials AM08.4) the Alpine slopes: where the map's edge was reshaped into the foothills of
    // the Alps, the old wild plants come off (they stood on the old ground) and the Alpine forest goes on - spruce, fir,
    // beech, larch on the gentler ground and the ledges, dwarf pine on the rock and scree (draft-alps/alps_veg.json)
    if (VEG.alps) {
      const A = VEG.alps, g = A.grid;
      if (!A.w) A.w = Uint8Array.from(atob(A.weight_b64), (c) => c.charCodeAt(0));
      WORLD.alpsWeight = alpsWm;                                        // (the ground's colour reads it too: draft-3d.js)
      const wAt = (x, y) => { const i = Math.round((x - 28) / M - g.x0), j = Math.round((28 - y) / M - g.y0); return i < 0 || j < 0 || i >= g.nx || j >= g.ny ? 0 : A.w[j * g.nx + i]; };
      WORLD.veg = WORLD.veg.filter((v) => v.street || wAt(v.x, v.y) < 128);
      for (const [k, id, x, y, rot, sc] of A.items) {
        if (!(k === 't' ? T : Bu)[id]) continue;
        if (WORLD.waterAt) { const l = WORLD.waterAt(x, y); if (l != null && WORLD.terrainAt(x, y) - l < 0.3 * M) continue; }
        if (onFloor(x, y, k === 't' ? 1.2 : 0.4)) continue;
        WORLD.veg.push({ k, id, x, y, r: rot, sc, sink: k === 't' ? 0.15 : 0.05 });
      }
    }
    // (release 88, WF07) ferns and moss-green shrubs round the waterfalls' pools (the spray keeps it lush)
    {
      const rw = rng(90), ferns = ['BSH_Fern_M', 'BSH_Fern_L', 'BSH_Fern_S', 'BSH_LargeLeaf_ElephantEar_S', 'BSH_Fern_M'];
      for (const F of WORLD.falls || []) for (let k = 0; k < 10; k++) {
        const a = rw() * Math.PI * 2, d = F.r + 1.5 + rw() * 4, [x, y] = sqN(F.x + Math.cos(a) * d, F.y + Math.sin(a) * d), id = ferns[Math.floor(rw() * ferns.length)], sc = 0.8 + rw() * 0.5, turn = rw();
        if (WORLD.waterAt) { const l = WORLD.waterAt(x, y); if (l != null && WORLD.terrainAt(x, y) - l < 0.15 * M) continue; }
        if (VEG.man.bushes[id] && !WORLD.veg.some((v) => Math.hypot(v.x - x, v.y - y) < 0.8)) WORLD.veg.push({ k: 'b', id, x, y, r: turn * 6.283, sc, sink: 0.05 });
      }
    }
    // (release 87, Stone Bridge Tutorials SB08) the bridge's surroundings, as in the reference: its approaches and the
    // ground under it cleared; pines along both rims (the approaches kept open); ferns, bushes and big-leaf plants on the
    // river's banks round the piers' feet. Spots are tried on a fixed lattice (same every visit), on ground the right height.
    for (const B of WORLD.bridges || []) {
      const [, by] = sqN(B.X0, B.Y0), hw = B.width / 2;
      const rx0 = 28 + (B.xW - 3) * M, rx1 = 28 + (B.xE + 3) * M, ry0 = by - (hw + 1.5) * M, ry1 = by + (hw + 1.5) * M;
      WORLD.veg = WORLD.veg.filter((v) => !(v.x > rx0 && v.x < rx1 && v.y > ry0 && v.y < ry1));
      const rb = rng(87), wl = (x, y) => (WORLD.waterAt ? WORLD.waterAt(x, y) : null);
      const free = (x, y, d) => !WORLD.veg.some((v) => Math.hypot(v.x - x, v.y - y) < d) && !(x > rx0 && x < rx1 && y > ry0 && y < ry1);
      const add = (k, id, X, Y, sc) => {
        const [x, y] = sqN(X, Y); if (!(k === 't' ? T : Bu)[id]) return false;
        const l = wl(x, y); if (l != null && WORLD.terrainAt(x, y) - l < 0.15 * M) return false;
        if (!free(x, y, k === 't' ? 2.2 : 1.1)) return false;
        WORLD.veg.push({ k, id, x, y, r: rb() * 6.283, sc, sink: 0.1 }); return true;
      };
      // pines on the rims: both sides of the bridge, 4.5 m and more off its line, 2-12 m back from the canyon's edge
      const pines = ['VEG_Pine_V02_Mature', 'VEG_Pine_V04_TallSlender', 'VEG_Pine_V04_TallSlender', 'VEG_Pine_V08_WideCanopy'];
      for (const [X0, X1] of [[93, 104], [148, 157]]) for (let Y = B.Y0 - 16; Y <= B.Y0 + 16; Y += 3.2) {
        if (Math.abs(Y - B.Y0) < 4.5) continue;
        const X = X0 + rb() * (X1 - X0), YY = Y + (rb() - 0.5) * 2;
        if (WORLD.terrainAt(28 + X * M, 28 - YY * M) / M < 5) continue;                      // on the rim, not down the canyon wall
        if (rb() < 0.75) add('t', pines[Math.floor(rb() * pines.length)], X, YY, 0.75 + rb() * 0.35);
      }
      // the banks: ferns, bushes and big leaves where the ground stands 0.2-2.5 m over the water, near the bridge
      const banks = ['BSH_Fern_M', 'BSH_Fern_L', 'BSH_Fern_S', 'BSH_Juniper_S', 'BSH_Hazel_M', 'BSH_LargeLeaf_ElephantEar_S', 'BSH_Fern_M', 'BSH_Privet_S'];
      let n = 0;
      for (let X = B.xW + 3; X < B.xE - 3 && n < 26; X += 1.7) for (let Y = B.Y0 - 14; Y <= B.Y0 + 14 && n < 26; Y += 1.9) {
        const x = 28 + X * M, y = 28 - Y * M, l = wl(x, y); if (l == null) continue;
        const above = (WORLD.terrainAt(x, y) - l) / M;
        if (above < 0.2 || above > 2.5 || rb() > 0.55) continue;
        if (add('b', banks[Math.floor(rb() * banks.length)], X + (rb() - 0.5), Y + (rb() - 0.5), 0.8 + rb() * 0.4)) n++;
      }
    }
    // trunks and big bushes are solid
    for (const v of WORLD.veg) {
      if (v.k === 't' && !WORLD.things.some((o) => o.veg && o.x === v.x && o.y === v.y)) solid(v.id, v.x, v.y, Math.max(0.12, (T[v.id].trunk || 0.2) * M * v.sc + 0.08));
      else if (v.k === 'b' && Bu[v.id] && Bu[v.id].solid) solid(v.id, v.x, v.y, Math.min(0.9, Bu[v.id].w * M * 0.32));
    }
    // the town's ground plants: lawns on bare soil, flower beds by the houses (draft-veg.js asks for each spot)
    const boxes = WORLD.walls.filter((w) => !('r' in w)).concat(WORLD.noGrass);
    WORLD.vegTown = (name, x, y) => {
      for (const b of boxes) if (x > b.x0 - 0.1 && x < b.x1 + 0.1 && y > b.y0 - 0.1 && y < b.y1 + 0.1) return 0;
      for (const b of WORLD.vegBeds) if (Math.hypot(b.x - x, b.y - y) < b.r) return name === b.type ? 1.2 : 0;
      return 0;                                                       // (release 78: the town is paved: only its flower beds grow)
    };
    WORLD.onFloor = onFloor; WORLD.vegManifest = VEG.man; WORLD.vegDensity = VEG.dens; WORLD.vegDensityLayers = VEG.layers;
    grassMap(boxes);
  }
  // Release 71 (the owner: "Fill ground with same height small grass not just patches. Moving forward grounds where
  // grasses usually grow will have 80% grass. Non grass area of the same ground should be just on the same area"):
  // one map, half a metre a cell, of where the short grass grows. Wherever grass grows (the density maps' grasses, the
  // town's soil) 80% of the ground is grass; the bare 20% lies in whole patches that never move. The landscape's ground
  // is painted grass from this map, and the grass blades stand on the same cells, so both agree everywhere.
  // (AM08) how much the ground changed here (0..255; the Alpine slopes), at map metres X east, Y north
  function alpsWm(X, Y) { const A = VEG.alps; if (!A || !A.w) return 0; const g = A.grid, i = Math.round(X - g.x0), j = Math.round(Y - g.y0); return i < 0 || j < 0 || i >= g.nx || j >= g.ny ? 0 : A.w[j * g.nx + i]; }
  function grassMap(boxes) {
    const N = 962, NY = 898, H = 165.5, HY = 124.5, out = new Uint8Array(N * NY * 4), L = VEG.layers, dens = VEG.dens;   // (release 88: 481 x 449 m)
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
      if (Math.abs(X0) < 43 && Math.abs(Y) < 43) {                                                         // (the town, in the lessons' metres: the wider town)                                                         // the town: its soil is lawn
        const x = 28 + X * M, y = 28 - Y * M;
        if (x < WORLD.tx0 + 0.3 || y < 0.3 || x > WORLD.tx1 - 0.3 || y > WORLD.h - 0.3) continue;
        if (boxes.some((b) => x > b.x0 - 0.1 && x < b.x1 + 0.1 && y > b.y0 - 0.1 && y < b.y1 + 0.1)) continue;
        if (WORLD.vegBeds.some((b) => Math.hypot(b.x - x, b.y - y) < b.r)) continue;
        if (onFloor(x, y, 0.12)) continue;
        grow[k] = 0;                                                    // (release 78: the town is paved with granite, gardens too: no lawn)
      } else if (X > 165 || Y > 124) {
        // (release 88) the new ground: grass wherever it is gentle enough and not too high (no density maps there); the
        // valley's new town ground, the road and the cave's gorge are cleared by their own pieces (onFloor below)
        const x = 28 + X * M, y = 28 - Y * M, h0 = WORLD.terrainAt(x, y) / M;
        const sl = Math.hypot(WORLD.terrainAt(x + 0.5 * M, y) / M - h0, WORLD.terrainAt(x, y + 0.5 * M) / M - h0) / 0.5;
        grow[k] = (1 - sm(0.45, 0.7, sl)) * (1 - sm(60, 80, h0)); dry[k] = 0.15 * vn(X / 30, Y / 30);
        if (laid[k]) grow[k] = 0;
        if (grow[k] > 0 && WORLD.waterAt) { const l = WORLD.waterAt(x, y); if (l != null) grow[k] *= sm(0.06, 0.2, (h0 * M - l) / M); }
      } else if (VEG.alps && VEG.alps.w && alpsWm(X, Y) > 128) {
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
        // (release 76) no grass under the water or on its wet edge (the river's banks, the pond's shallows)
        if (grow[k] > 0 && WORLD.waterAt) { const x = 28 + X * M, y = 28 - Y * M, l = WORLD.waterAt(x, y); if (l != null) grow[k] *= sm(0.06, 0.2, (WORLD.terrainAt(x, y) - l) / M); }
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
    const [ix, iy] = sqN(252, 129.3);
    const isl = { id: 'WF_Floating_Island', x: ix, y: iy, rot: 0, abs: 92.3 }; isl.rect = { x0: ix - 0.1, x1: ix + 0.1, y0: iy - 0.1, y1: iy + 0.1 }; WORLD.floors.push(isl);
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
  // (release 88, Waterfall Tutorials WF07) wet boulders round each waterfall's pool, on its edge, where spray keeps them dark
  function layFallsRocks(r) {
    const ids = ['GRD_Rock_Boulder_A', 'GRD_Rock_Boulder_B', 'GRD_Rock_Slab_C'];
    for (const F of WORLD.falls || []) for (let k = 0; k < 6; k++) {
      const a = (k / 6) * Math.PI * 2 + r() * 0.6, X = F.x + Math.cos(a) * (F.r + 0.6 + r() * 1.5), Y = F.y + Math.sin(a) * (F.r + 0.6 + r() * 1.5);
      if (Math.sin(a) > 0.55) continue;                                          // not in front of the falling water
      const [x, y] = sqN(X, Y), id = ids[Math.floor(r() * 3)], s = 1.2 + r() * 1.6;
      const f = { id, x, y, rot: r() * Math.PI * 2, s }; f.rect = footprint(f); WORLD.floors.push(f);
      WORLD.walls.push({ cx: x, cy: y, r: PIECE[id][0] * M * 0.4 * s });
    }
  }
  // (release 76) the rocks the river breaks round (the water's foam collars and wakes are drawn round these): small rocks
  // from the rock kit, sized to the water's numbers, half under the water
  function layRiverRocks(r) {
    for (const [X, Y, rad] of WORLD.riverRocks || []) {
      const [x, y] = sqN(X, Y), s = rad / 0.2;                                     // GRD_Rock_Small_D is 0.4 m across
      const f = { id: 'GRD_Rock_Small_D', x, y, rot: r() * Math.PI * 2, s }; f.rect = footprint(f); WORLD.floors.push(f);
      WORLD.walls.push({ cx: x, cy: y, r: rad * M * 0.9 });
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
    // (release 88) in the cave (or stepping into it from the gorge): its walk data decides, not the mountain's slope over it
    if (e.floor != null && (WORLD.caveFloor(ox, oy, e.floor) != null || WORLD.caveFloor(e.x, e.y, e.floor) != null)) {
      // a place you can step to: walkable, and its floor no more than a step above yours
      const can = (x, y) => { const q = caveCell(x, y); return q >= 0 && CAVE.walk[q] === 1 && CAVE.floor[q] * M <= e.floor + 0.45 * M; };
      if (!can(e.x, e.y) && WORLD.terrainAt(e.x, e.y) > e.floor + 1.2 * M) {
        if (can(e.x, oy)) e.y = oy; else if (can(ox, e.y)) e.x = ox; else { e.x = ox; e.y = oy; }
      }
      return;
    }
    // (release 87) on a deck well above the ground (the stone bridge over the canyon), the ground's slope and water below don't apply
    if (e.floor != null && e.floor > WORLD.terrainAt(ox, oy) + 0.5 * M) return;
    const h0 = WORLD.terrainAt(ox, oy), rise = (x, y) => { const d = Math.hypot(x - ox, y - oy); return d < 1e-6 ? 0 : (WORLD.terrainAt(x, y) - h0) / d; };
    if (rise(e.x, e.y) > MAX_CLIMB) {
      if (rise(e.x, oy) <= MAX_CLIMB && Math.abs(e.x - ox) > 1e-4) e.y = oy;
      else if (rise(ox, e.y) <= MAX_CLIMB && Math.abs(e.y - oy) > 1e-4) e.x = ox;
      else { e.x = ox; e.y = oy; }
    }
    if (rise(e.x, e.y) > SLOW_CLIMB) { e.x = ox + (e.x - ox) * 0.55; e.y = oy + (e.y - oy) * 0.55; }
    // (release 76) water: wading through shallow water is slow; deeper than 0.85 m can't be entered (Ground Tutorials 16.4)
    // (release 87) not when walking well above the water: on the stone bridge's deck the river is far below
    const wl0 = WORLD.waterAt ? WORLD.waterAt(ox, oy) : null, overWater = e.floor != null && wl0 != null && e.floor > wl0 + 0.5 * M;
    if (WORLD.waterAt && !overWater) {
      const deep = (x, y) => { const l = WORLD.waterAt(x, y); return l == null ? -1 : (l - WORLD.terrainAt(x, y)) / M; }, d0 = deep(ox, oy);
      if (deep(e.x, e.y) > 0.85 && deep(e.x, e.y) > d0) {
        if (deep(e.x, oy) <= Math.max(0.85, d0) && Math.abs(e.x - ox) > 1e-4) e.y = oy;
        else if (deep(ox, e.y) <= Math.max(0.85, d0) && Math.abs(e.y - oy) > 1e-4) e.x = ox;
        else { e.x = ox; e.y = oy; }
      }
      if (deep(e.x, e.y) > 0.25) { e.x = ox + (e.x - ox) * 0.6; e.y = oy + (e.y - oy) * 0.6; }
    }
  }

  // ------------------------------------------------------------------ what is kept between visits
  const SAVED = (() => { try { return JSON.parse(localStorage.getItem('draftGame') || '{}'); } catch (_) { return {}; } })();
  // (release 73) the sky: a clock (Time Of Day jumps it), how long a day lasts, the weather
  const TOD = { dawn: 5.6, day: 10.5, sunset: 18.9, night: 22.5 };
  const opt = { walkers: SAVED.walkers !== false, grid: !!SAVED.grid, tod: TOD[SAVED.tod] != null ? SAVED.tod : 'day',
    sky: { speed: [0, 48, 24, 6].includes(SAVED.daylen) ? SAVED.daylen : 24, weather: ['clear', 'fair', 'cloudy', 'overcast', 'hazy'].includes(SAVED.weather) ? SAVED.weather : 'fair', jump: TOD[SAVED.tod] ?? TOD.day }, view: ['level', 'raised', 'high'].includes(SAVED.view) ? SAVED.view : 'raised', zoom: 1, camSens: [0.6, 1, 1.5].includes(SAVED.camSens) ? SAVED.camSens : (matchMedia('(pointer: coarse)').matches ? 1.15 : 1),   // (release 82) camera speed
    indoorView: 'room' };   // (release 83) inside: the room camera under the ceiling, or the cut-away view
  let me = CHARS.find((c) => c.id === SAVED.char) || CHARS[0];
  const keep = () => { try { localStorage.setItem('draftGame', JSON.stringify({ walkers: opt.walkers, grid: opt.grid, tod: opt.tod, daylen: opt.sky.speed, weather: opt.sky.weather, char: me.id, camSens: opt.camSens, indoorView: opt.indoorView })); } catch (_) { /* private browsing */ } };

  // ------------------------------------------------------------------ people: the player and the walkers
  const P = { c: me, x: 28.5, y: 33, z: 0, vz: 0, face: Math.PI / 2, move: 'stand', t: 0 };
  const walkers = [];
  function makeWalkers() {
    walkers.length = 0;
    const r = rng(7), others = CHARS.filter((c) => c !== me);
    const list = others.length ? others : [me];
    for (let i = 0; i < Math.min(8, Math.max(3, list.length)); i++) {
      const c = list[i % list.length], hx = TX(6 + r() * 44), hy = r() < 0.5 ? 28 + (r() - 0.5) * 1.4 : 6 + r() * 44;
      const w = { c, x: hx, y: hy, z: 0, vz: 0, face: r() * Math.PI * 2, move: 'stand', t: r() * 5, home: [hx, hy], goal: null, wait: r() * 2 };
      collide(w); walkers.push(w);
    }
  }
  function stepWalker(w, dt) {
    w.t += dt;
    if (w.wait > 0) { w.wait -= dt; w.move = 'stand'; return; }
    if (!w.goal) { const r = Math.random; w.goal = [Math.max(WORLD.tx0 + 1, Math.min(WORLD.tx1 - 1, w.home[0] + (r() - 0.5) * 16)), Math.max(1, Math.min(WORLD.h - 1, w.home[1] + (r() - 0.5) * 16))]; }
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
        for (const d of WORLD.doorways) {         // (release 75) near a doorway, crossing it: drawn to its middle, so walking in is easy
          const across = d.alongX ? Math.abs(P.y - d.y) : Math.abs(P.x - d.x), side = d.alongX ? P.x - d.x : P.y - d.y;
          if (across < 0.9 && Math.abs(side) < d.half + 0.45) { const q = Math.min(1, sdt * 7); if (d.alongX) P.x -= side * q; else P.y -= side * q; }
        }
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
    row('Walkers', seg([[true, 'On'], [false, 'Off']], () => opt.walkers, (v) => { opt.walkers = v; if (view3d) view3d.refresh(); }));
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
    me = c; P.c = c; makeWalkers(); keep();
    $('dgWho').textContent = c.name;
    if (view3d) view3d.refresh();
  }
  // Release 67: the 3D World is the game (the 2D Map, Side View and Showroom were removed with their pictures)
  async function start3d() {
    const hint = $('dgHint');
    hint.hidden = false; hint.textContent = matchMedia('(pointer: coarse)').matches ? 'Drag To Turn The Camera · Pinch To Zoom' : 'Drag Or Q And E To Turn · Wheel To Zoom';
    try {
      const mod = await import('/static/draft-3d.js?v=30');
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
  Promise.all([Promise.race([Promise.all(waits), new Promise((ok) => setTimeout(ok, 8000))]), terrainReady, vegReady, housesReady, waterReady, caveReady]).then(() => {
    buildWorld(); makeWalkers();
    start3d();
    requestAnimationFrame((t) => { last = t; loop(t); });
  });
  window.__dg = { P, opt, pickChar, CHARS, WORLD, pad, step: stepPlayer, get view3d() { return view3d; } };
})();
