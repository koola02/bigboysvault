// Wild Adventures (the owner, 21 Nov 2026): the maps of Verdant Valley, built from shapes so they stay easy to change.
// One connected valley (Pinewood Village, Whispering Meadow, Mosswood Forest, Crystal Lake and two hidden places) and
// Emberstone Cave. Every map is a grid of tiles; each walkable tile also says which area it belongs to, which is what
// the server is asked for a wild Pokémon from. Shared by the game (static/wild.js) and its checks (node).
//
// Tiles: G grass, T tall grass, F flowers, P path, L stone plaza, S sand, W water, R reeds (wild Pokémon by the water),
// Q bridge, E tree, B bush, M mountain rock, K boulder, X fence, H building, O door, N cave mouth, Y sign, g hidden gap,
// C cave floor, D deep cave floor, c cave wall, U way out of the cave, V ledge to the depths.
// Indoors: w wooden floor, Z wall, n counter, m training mat, e door mat (the way out), p potted plant, r rug,
// q chair, j table, v vending machine, t wall screen, b trophy shelf.
(function (root) {
  const WALK = new Set(['G', 'T', 'F', 'P', 'L', 'S', 'R', 'Q', 'O', 'N', 'g', 'C', 'D', 'U', 'V', 'w', 'm', 'e', 'r']);
  const WILD = new Set(['T', 'R', 'C', 'D']);

  function grid(w, h, fill) {
    const t = []; for (let y = 0; y < h; y++) t.push(new Array(w).fill(fill));
    const z = []; for (let y = 0; y < h; y++) z.push(new Array(w).fill(''));
    return { w, h, t, z, npcs: [], signs: [], warps: [], buildings: [], items: [] };
  }
  function rand(seed) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
  const inb = (m, x, y) => x >= 0 && y >= 0 && x < m.w && y < m.h;
  function set(m, x, y, c) { if (inb(m, x, y)) m.t[y][x] = c; }
  function rect(m, x, y, w, h, c, only) { for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) if (inb(m, i, j) && (!only || only.includes(m.t[j][i]))) m.t[j][i] = c; }
  function zone(m, x, y, w, h, id) { for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) if (inb(m, i, j)) m.z[j][i] = id; }
  function ellipse(m, cx, cy, rx, ry, c) { for (let j = cy - ry; j <= cy + ry; j++) for (let i = cx - rx; i <= cx + rx; i++) { const d = ((i - cx) / rx) ** 2 + ((j - cy) / ry) ** 2; if (d <= 1) set(m, i, j, c); } }
  // A path two tiles wide, going across then down (or down then across).
  function path(m, pts, c = 'P', wide = 2) {
    for (let k = 1; k < pts.length; k++) {
      const [x0, y0] = pts[k - 1], [x1, y1] = pts[k];
      const sx = Math.sign(x1 - x0), sy = Math.sign(y1 - y0);
      let x = x0, y = y0;
      while (true) {
        rect(m, x, y, wide, wide, c);
        if (x === x1 && y === y1) break;
        if (x !== x1) x += sx; else y += sy;
      }
    }
  }
  function scatter(m, x, y, w, h, c, p, seed, onto) { const r = rand(seed); for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) if (inb(m, i, j) && onto.includes(m.t[j][i]) && r() < p) m.t[j][i] = c; }

  // ------------------------------------------------------------------ Verdant Valley
  function valley() {
    const m = grid(64, 58, 'E');
    m.id = 'valley'; m.name = 'Verdant Valley';

    // Whispering Meadow: wide and open, with patches of tall grass.
    rect(m, 5, 22, 54, 15, 'G'); zone(m, 5, 22, 54, 15, 'meadow');
    for (const [x, y, w, h] of [[8, 24, 7, 4], [17, 30, 8, 4], [36, 24, 6, 5], [46, 30, 9, 4], [26, 23, 5, 3], [9, 31, 5, 4], [48, 23, 6, 3]]) rect(m, x, y, w, h, 'T', ['G']);
    scatter(m, 5, 22, 54, 15, 'F', 0.05, 11, ['G']);
    scatter(m, 5, 22, 54, 15, 'B', 0.018, 12, ['G']);

    // Pinewood Village, south: a fenced village with a stone plaza.
    rect(m, 18, 40, 28, 16, 'G'); zone(m, 18, 40, 28, 16, 'village');
    rect(m, 18, 40, 28, 1, 'X'); rect(m, 18, 55, 28, 1, 'X'); rect(m, 18, 40, 1, 16, 'X'); rect(m, 45, 40, 1, 16, 'X');
    rect(m, 22, 44, 20, 9, 'L');
    scatter(m, 19, 41, 26, 14, 'F', 0.08, 21, ['G']);
    // Buildings (drawn by the game; their tiles are solid, the door is not).
    const building = (x, y, w, h, kind, name) => { rect(m, x, y, w, h, 'H'); const dx = x + Math.floor(w / 2); set(m, dx, y + h - 1, 'O'); m.buildings.push({ x, y, w, h, kind, name, door: [dx, y + h - 1] }); };
    building(23, 41, 6, 3, 'center', 'Poké Center');
    building(35, 41, 5, 3, 'mart', 'Pokémart');
    // The Pokémon Training Center, the biggest building in the village (the owner, 21 Nov 2026: it moved into the
    // grey-roofed building's place "so it looks bigger than the rest"), and Professor Oak's Lab where it was.
    building(25, 50, 7, 4, 'training', 'Training Center');
    m.warps.push({ x: 28, y: 53, to: 'training', tx: 9, ty: 11, dir: 'up' });
    building(36, 50, 4, 3, 'house', 'Your House');
    building(40, 44, 5, 3, 'lab', "Professor Oak's Lab");
    // The gate north to the meadow.
    rect(m, 31, 37, 2, 4, 'P'); rect(m, 31, 40, 2, 1, 'P');
    path(m, [[31, 36], [31, 44]]);

    // Crystal Lake, west.
    rect(m, 1, 3, 24, 21, 'G'); zone(m, 1, 3, 24, 21, 'lake');
    ellipse(m, 12, 12, 9, 6, 'W');
    // Reeds all round the water, where water Pokémon wait.
    for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) {
      if (m.t[y][x] !== 'G' || m.z[y][x] !== 'lake') continue;
      const near = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]].some(([a, b]) => inb(m, x + a, y + b) && m.t[y + b][x + a] === 'W');
      if (near) m.t[y][x] = 'R';
    }
    rect(m, 2, 19, 7, 3, 'R', ['G']); rect(m, 18, 4, 5, 3, 'R', ['G']);
    scatter(m, 1, 3, 24, 21, 'F', 0.05, 31, ['G']);
    // A wooden dock into the lake.
    rect(m, 12, 18, 2, 1, 'Q'); rect(m, 12, 15, 2, 3, 'Q');

    // Moonlit Shore, hidden in the far north-west corner behind the trees, reached by a narrow gap.
    rect(m, 1, 0, 7, 3, 'S'); zone(m, 1, 0, 7, 3, 'shore');
    rect(m, 1, 0, 3, 1, 'W'); rect(m, 4, 1, 3, 1, 'R'); rect(m, 1, 1, 2, 2, 'R');
    set(m, 8, 3, 'g'); set(m, 8, 2, 'g'); set(m, 7, 2, 'S');
    rect(m, 8, 0, 4, 2, 'E');

    // Mosswood Forest, east: trees everywhere but its paths and clearings.
    rect(m, 40, 2, 22, 20, 'G'); zone(m, 40, 2, 22, 20, 'forest');
    scatter(m, 40, 2, 22, 20, 'E', 0.34, 41, ['G']);
    for (const [x, y, w, h] of [[41, 4, 8, 6], [51, 11, 7, 6], [40, 13, 6, 6], [52, 2, 5, 4], [57, 9, 4, 7]]) { rect(m, x, y, w, h, 'G'); rect(m, x + 1, y + 1, w - 2, h - 2, 'T'); }
    path(m, [[48, 22], [48, 17], [44, 17], [44, 10], [50, 10], [50, 6], [55, 6]]);
    path(m, [[50, 10], [55, 10], [55, 14]]);

    // Hidden Glade: a quiet clearing in the forest's north-east corner, past a gap between two trees.
    rect(m, 57, 1, 6, 6, 'E'); rect(m, 58, 2, 4, 4, 'G'); zone(m, 57, 1, 6, 6, 'glade');
    rect(m, 58, 3, 4, 2, 'T'); set(m, 59, 2, 'F'); set(m, 60, 5, 'F');
    set(m, 57, 4, 'g'); set(m, 56, 4, 'G'); set(m, 56, 5, 'G'); set(m, 56, 6, 'G');

    // The mountains, north, with Emberstone Cave's mouth.
    rect(m, 24, 0, 16, 9, 'M'); zone(m, 24, 0, 16, 9, 'meadow');
    rect(m, 30, 9, 4, 4, 'G'); zone(m, 30, 9, 4, 4, 'meadow');
    set(m, 32, 8, 'N'); set(m, 31, 8, 'M');
    m.warps.push({ x: 32, y: 8, to: 'cave', tx: 20, ty: 27, dir: 'up', area: 'cave' });
    scatter(m, 24, 0, 16, 9, 'K', 0.08, 51, ['M']);

    // Paths joining it all: the village to the meadow, the meadow to the cave, the lake and the forest.
    path(m, [[31, 37], [31, 30], [32, 30], [32, 9]]);
    path(m, [[31, 30], [14, 30], [14, 24], [10, 24], [10, 22], [6, 22]]);
    path(m, [[32, 28], [47, 28], [47, 23], [48, 23], [48, 21]]);
    rect(m, 6, 22, 2, 2, 'P'); rect(m, 4, 21, 6, 2, 'G'); zone(m, 4, 21, 6, 2, 'lake');
    rect(m, 46, 20, 4, 3, 'P'); zone(m, 46, 20, 4, 3, 'forest');
    // Lake and meadow meet on the west; the trees between them thin out.
    rect(m, 5, 23, 6, 1, 'G', ['E']);
    // Keep the outer border solid.
    for (let x = 0; x < m.w; x++) { if (m.t[m.h - 1][x] !== 'X') m.t[m.h - 1][x] = 'E'; }
    for (let y = 0; y < m.h; y++) { m.t[y][m.w - 1] = 'E'; }

    // Signs.
    const sign = (x, y, text) => { set(m, x, y, 'Y'); m.signs.push({ x, y, text }); };
    sign(30, 38, 'North: Whispering Meadow. South: Pinewood Village.');
    sign(33, 12, 'Emberstone Cave. Trainers of Level 5 and up only.');
    sign(10, 25, 'West: Crystal Lake.');
    sign(46, 25, 'North-east: Mosswood Forest.');
    sign(29, 47, 'Pinewood Village. Where every adventure begins.');

    // People.
    const npc = (id, x, y, look, dir, lines, opts = {}) => m.npcs.push(Object.assign({ id, x, y, look, dir, lines }, opts));
    npc('oak', 39, 46, 'oak', 'down', ['Ah, there you are! Remember: weaken a wild Pokémon before you throw a ball.', 'Tall grass, reeds and caves are where wild Pokémon hide.', 'Some Pokémon only come out at night. Try again after 6 PM!']);
    npc('joy', 26, 45, 'joy', 'down', ['Welcome to the Poké Center! Shall I heal your Pokémon?'], { action: 'heal' });
    // Blissey helps Nurse Joy (the owner, 21 Nov 2026).
    npc('blissey', 27, 45, null, 'down', ['Bliss! Blissey!', 'Blissey hums happily. It looks ready to help heal your Pokémon.'], { mon: 242, name: 'Blissey' });
    npc('clerk', 37, 45, 'clerk', 'down', ['Welcome to the Pokémart! Take a look around.'], { action: 'shop' });
    npc('girl', 40, 47, 'villager2', 'left', ['I saw a Pikachu deep in Mosswood Forest once!', 'They say a Pokémon that travels through time rests in a hidden glade...']);
    npc('boy', 21, 48, 'villager1', 'right', ['Did you know? Tall grass shakes when you walk in it. That means Pokémon!', 'There is a sandy shore hidden somewhere past Crystal Lake. I can never find the way in.']);
    npc('fisher', 14, 18, 'fisher', 'up', ['Magikarp is weak... but be patient with it!', 'At night, Clefairy dance by the water.']);
    npc('bug', 46, 16, 'bugcatcher', 'down', ['Bug Pokémon evolve fast. Caterpie becomes Metapod at Lv. 7!']);
    npc('guard', 33, 10, 'hiker', 'down', ['The cave is dangerous. Come back at Trainer Level 5!'], { gate: 'cave', blocks: [32, 9], unlock: 5 });
    npc('lass', 20, 33, 'villager2', 'up', ['Rarer Pokémon are harder to catch. Great Balls help!']);
    return m;
  }

  // ------------------------------------------------------------------ Emberstone Cave
  function cave() {
    const m = grid(42, 30, 'c');
    m.id = 'cave'; m.name = 'Emberstone Cave'; m.dark = true;
    // Winding tunnels.
    const dig = (x, y, w, h) => rect(m, x, y, w, h, 'C');
    dig(18, 22, 6, 6); dig(19, 16, 4, 7); dig(8, 15, 14, 4); dig(8, 6, 4, 10); dig(8, 5, 14, 3); dig(20, 5, 4, 9); dig(22, 10, 12, 3); dig(30, 12, 4, 8); dig(25, 18, 9, 3);
    dig(3, 10, 6, 4); dig(2, 13, 4, 6);
    zone(m, 0, 0, 42, 30, 'cave');
    set(m, 20, 28, 'U'); set(m, 21, 28, 'U');
    m.warps.push({ x: 20, y: 28, to: 'valley', tx: 32, ty: 10, dir: 'down' }, { x: 21, y: 28, to: 'valley', tx: 32, ty: 10, dir: 'down' });
    // Emberstone Depths, past a ledge in the east: hotter, darker, stronger.
    // The only way in is the ledge (V) at the end of the north tunnel, which the hiker beside it keeps shut until Level 10.
    dig(24, 5, 6, 2);
    rect(m, 31, 3, 10, 3, 'D'); rect(m, 34, 3, 7, 12, 'D'); zone(m, 30, 3, 11, 3, 'depths'); zone(m, 34, 3, 7, 12, 'depths');
    rect(m, 30, 6, 4, 1, 'c'); rect(m, 33, 6, 1, 10, 'c'); set(m, 30, 4, 'c');
    set(m, 30, 5, 'V'); set(m, 29, 7, 'C');
    scatter(m, 0, 0, 42, 30, 'K', 0.05, 61, ['C', 'D']);
    // Keep the ways through clear of boulders.
    for (const [x, y] of [[20, 27], [21, 27], [20, 23], [20, 17], [15, 16], [9, 10], [15, 6], [21, 8], [26, 11], [31, 14], [29, 5], [30, 5], [31, 4], [31, 5], [36, 8]]) if (m.t[y][x] === 'K') m.t[y][x] = 'C';
    const npc = (id, x, y, look, dir, lines, opts = {}) => m.npcs.push(Object.assign({ id, x, y, look, dir, lines }, opts));
    npc('hiker2', 29, 7, 'hiker', 'up', ['The depths are scorching. Only trainers of Level 10 and up may pass.'], { gate: 'depths', blocks: [30, 5], unlock: 10 });
    npc('camper', 10, 16, 'villager1', 'right', ['Zubat everywhere! A Repel would be nice... maybe in a later update.']);
    return m;
  }

  // ------------------------------------------------------------------ the Pokémon Training Center, inside
  // The owner (21 Nov 2026): "a Pokemon Training Center where trainer can freely walk inside", with "decors - plants,
  // pokemon people modern chairs". The attendant behind the counter looks after Pokémon; the ones training show on the mats.
  function training() {
    const m = grid(20, 14, 'Z');
    m.id = 'training'; m.name = 'Training Center'; m.indoor = true;
    rect(m, 1, 2, 18, 11, 'w');
    // The back wall: trophy shelves and a big screen.
    set(m, 3, 1, 'b'); set(m, 4, 1, 'b'); set(m, 15, 1, 'b'); set(m, 16, 1, 'b'); set(m, 9, 1, 't'); set(m, 10, 1, 't');
    // The counter, vending machines and the waiting area (modern chairs round a glass table).
    rect(m, 7, 3, 6, 1, 'n');
    set(m, 17, 2, 'v'); set(m, 18, 2, 'v');
    set(m, 1, 4, 'q'); set(m, 1, 5, 'q'); set(m, 3, 4, 'q'); set(m, 3, 5, 'q'); set(m, 2, 4, 'j'); set(m, 2, 5, 'j');
    // Training mats, and a rug to the door.
    rect(m, 2, 7, 4, 3, 'm'); rect(m, 14, 7, 4, 3, 'm'); rect(m, 8, 6, 4, 3, 'm');
    rect(m, 8, 10, 4, 2, 'r');
    for (const [x, y] of [[1, 2], [6, 2], [13, 2], [1, 12], [18, 12], [18, 6], [6, 11], [13, 11]]) set(m, x, y, 'p');
    set(m, 9, 12, 'e'); set(m, 10, 12, 'e');
    m.warps.push({ x: 9, y: 12, to: 'valley', tx: 28, ty: 54, dir: 'down' }, { x: 10, y: 12, to: 'valley', tx: 28, ty: 54, dir: 'down' });
    m.spots = [[3, 8], [15, 8], [9, 7]];
    const npc = (id, x, y, look, dir, lines, opts = {}) => m.npcs.push(Object.assign({ id, x, y, look, dir, lines }, opts));
    npc('attendant', 9, 2, 'attendant', 'down', ['Welcome to the Pokémon Training Center! I can train one of your Pokémon while you explore.'], { action: 'training' });
    npc('helper', 11, 2, 'villager2', 'down', ['Our coaches train Pokémon all day, even while you sleep!']);
    npc('coach', 17, 10, 'hiker', 'left', ['Attack training makes hits land harder. Speed training helps your Pokémon move first!', 'Balanced training gives the most experience.']);
    npc('trainee1', 5, 10, 'villager1', 'right', ['My Machop is getting so strong!']);
    npc('trainee2', 14, 10, 'gary', 'left', ['I come here every day before I head to the cave.']);
    npc('visitor', 2, 3, 'may', 'down', ['These chairs are so comfy. I could wait here all day.']);
    // Pokémon training with their trainers.
    npc('machop', 6, 10, null, 'left', ['Machop flexes its muscles proudly!'], { mon: 66, name: 'Machop' });
    npc('hitmonchan', 13, 10, null, 'right', ['Hitmonchan throws a flurry of punches at the air.'], { mon: 107, name: 'Hitmonchan' });
    npc('makuhita', 16, 5, null, 'down', ['Makuhita stomps the floor, ready to train.'], { mon: 296, name: 'Makuhita' });
    return m;
  }

  function build() {
    const maps = { valley: valley(), cave: cave(), training: training() };
    // Each map's tiles of wild Pokémon remember which area they belong to.
    for (const m of Object.values(maps)) {
      m.walk = (x, y) => inb(m, x, y) && WALK.has(m.t[y][x]);
      // In a cave, wild Pokémon hide only in gravel patches (a third of the floor, in 3×3 blocks; the owner, 21 Nov
      // 2026: the cave was "packed").
      const patch = (x, y) => { const h = Math.imul(Math.floor(x / 3) + 7, 73856093) ^ Math.imul(Math.floor(y / 3) + 3, 19349663); return ((h >>> 0) % 3) === 0; };
      m.wild = (x, y) => inb(m, x, y) && WILD.has(m.t[y][x]) && (!m.dark || patch(x, y)) ? m.z[y][x] : '';
      m.area = (x, y) => (inb(m, x, y) ? m.z[y][x] : '');
    }
    return maps;
  }

  root.WAMap = { build, WALK, WILD };
})(typeof window !== 'undefined' ? window : globalThis);
