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
// Pinewood's streets (release 10i): A road, J pedestrian crossing, l lantern post, i street light, h bench, k bicycle
// rack, o flower planter, u parasol table, d wooden patio deck (walkable), x bamboo fence, y sakura tree.
(function (root) {
  const WALK = new Set(['{', '}', 'G', 'T', 'F', 'P', 'L', 'S', 'R', 'Q', 'O', 'N', 'g', 'C', 'D', 'U', 'V', 'w', 'm', 'e', 'r', 'A', 'J', 'd', '1', '2', '6', '7', '9', 'a']);
  const WILD = new Set(['T', 'R', 'C', 'D', '2', '7', 'a']);
  // Roads and walkways (release 16a): paths, flagstones, boardwalks, decks, crossings, bridges.
  const ROAD = new Set(['P', '9', '6', 'A', 'J', 'Q', 'd', 'L']);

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
  // Pinewood Village and the valley as they were up to release 16d; release 16e keeps the village from it (`valley`).
  function pinewood() {
    // 96 × 76 since release 10i: Pinewood grew east (a shopping street, a food square, houses) and a road leads on.
    const m = grid(96, 76, 'E');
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
    // On the grass beside the Poké Center (the owner, 21 Nov 2026: off the plaza in front of the Lab).
    building(19, 41, 4, 3, 'house', 'Your House');
    // The Lab stood where the new street now comes in (the owner, 21 Nov 2026): it moved beside the Pokémart.
    building(40, 41, 5, 3, 'lab', "Professor Oak's Lab");
    // The gate north to the meadow.
    rect(m, 31, 37, 2, 4, 'P'); rect(m, 31, 40, 2, 1, 'P');
    path(m, [[31, 36], [31, 44]]);

    // Crystal Lake, west.
    rect(m, 1, 3, 24, 21, 'G'); zone(m, 1, 3, 24, 21, 'lake');
    // Release 12f (the owner: "more realistic"): a natural shape with bays and a point, not an oval.
    ellipse(m, 12, 12, 8, 5, 'W'); ellipse(m, 7, 10, 4, 4, 'W'); ellipse(m, 17, 13, 5, 4, 'W'); ellipse(m, 11, 16, 4, 2, 'W'); ellipse(m, 15, 8, 4, 2, 'W');
    rect(m, 19, 7, 2, 2, 'G'); set(m, 4, 15, 'G'); set(m, 3, 9, 'G');
    // Smooth the shore: no one-tile fingers of water or land.
    for (let pass = 0; pass < 3; pass++) for (let y = 3; y < 24; y++) for (let x = 1; x < 25; x++) {
      const wet = [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([a, b]) => m.t[y + b] && m.t[y + b][x + a] === 'W').length;
      if (m.t[y][x] === 'W' && wet <= 1) m.t[y][x] = 'G';
      else if (m.t[y][x] === 'G' && m.z[y][x] === 'lake' && wet >= 3) m.t[y][x] = 'W';
    }
    // Reeds in patches round the water, where water Pokémon wait; a sandy bank where the path comes down.
    for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) {
      if (m.t[y][x] !== 'G' || m.z[y][x] !== 'lake') continue;
      const near = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]].some(([a, b]) => inb(m, x + a, y + b) && m.t[y + b][x + a] === 'W');
      if (!near) continue;
      const bank = y >= 16 && x >= 9 && x <= 16;
      m.t[y][x] = bank ? 'S' : ((x * 7 + y * 11) % 9 < 6 ? 'R' : 'G');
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
    // The way on to Region 3, the Azure Coast (the owner, 22 Nov 2026: "at the top of the shore"), from Level 20.
    m.warps.push({ x: 5, y: 0, to: 'azure', tx: 18, ty: 69, dir: 'up' }, { x: 6, y: 0, to: 'azure', tx: 19, ty: 69, dir: 'up' }); // in from the coast's south edge (release 15b)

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
    const early = (x, y, text) => { set(m, x, y, 'Y'); m.signs.push({ x, y, text }); };
    // ---------------------------------------------------------------- Pinewood, east (the owner, 21 Nov 2026)
    // "Transform Pinewood into a lively, detailed, Japanese-inspired Pokémon RPG village": a shopping street with
    // shops on its north side, a food square with stalls, a small park with a big screen, a residential quarter of
    // eight houses that trainers can own, and a road on to the next town. The old village is left as it was.
    rect(m, 46, 38, 39, 38, 'G'); zone(m, 46, 38, 39, 38, 'village');
    rect(m, 46, 38, 39, 1, 'X'); rect(m, 84, 38, 1, 7, 'X'); rect(m, 84, 49, 1, 27, 'X');
    rect(m, 45, 45, 1, 4, 'L');                                   // the old fence opens onto the street
    rect(m, 46, 44, 39, 2, 'L'); rect(m, 46, 46, 39, 2, 'A'); rect(m, 46, 48, 39, 1, 'L'); // sidewalks and the road
    rect(m, 55, 46, 2, 2, 'J'); rect(m, 65, 46, 2, 2, 'J'); rect(m, 77, 46, 2, 2, 'J');    // pedestrian crossings
    const shop = (x, w, kind, name, sign) => { building(x, 40, w, 4, kind, name); m.buildings[m.buildings.length - 1].sign = sign; };
    shop(47, 5, 'ramen', 'Ramen Ichiban', 'RAMEN');
    shop(53, 5, 'pokegoods', 'Poké Goods', 'POKé GOODS');
    shop(59, 4, 'boutique', 'Boutique Hana', 'BOUTIQUE');
    shop(64, 5, 'konbini', 'Konbini 24', 'KONBINI 24');
    shop(70, 4, 'gear', 'Trainer Gear', 'GEAR');
    shop(75, 4, 'general', 'General Store', 'GOODS');
    shop(80, 4, 'souvenir', 'Souvenirs', 'GIFTS');
    // Between the shops: a vending machine, bicycles, flowers.
    set(m, 52, 43, 'v'); set(m, 58, 43, 'k'); set(m, 63, 43, 'o'); set(m, 69, 43, 'v'); set(m, 74, 43, 'k'); set(m, 79, 43, 'o');
    for (const x of [52, 58, 63, 69, 74, 79]) rect(m, x, 40, 1, 3, 'G');
    // Lanterns on the north sidewalk, street lights on the south one (never in front of a door or a crossing).
    for (const x of [52, 58, 63, 69, 74, 79]) set(m, x, 44, 'l');
    for (const x of [48, 53, 60, 70, 75, 81]) set(m, x, 48, 'i');
    // The food square: four stalls facing the square, a bubble tea kiosk, parasol tables.
    rect(m, 46, 49, 19, 8, 'L');
    // Stalls and the big screen aren't entered: no door.
    const solidFront = (b) => { set(m, b.door[0], b.door[1], 'H'); b.door = [-1, -1]; };
    const stall = (x, kind, name, sign, w = 3) => { building(x, 49, w, 2, kind, name); const b = m.buildings[m.buildings.length - 1]; b.sign = sign; b.stall = true; solidFront(b); };
    stall(47, 'takoyaki', 'Takoyaki Stand', 'TAKOYAKI'); stall(51, 'sushi', 'Sushi Stall', 'SUSHI'); stall(55, 'taiyaki', 'Taiyaki Stand', 'TAIYAKI'); stall(59, 'yakitori', 'Yakitori Stall', 'YAKITORI');
    stall(62, 'boba', 'Bubble Tea', 'BOBA', 2);
    for (const x of [48, 53, 58]) { set(m, x, 54, 'u'); set(m, x - 1, 54, 'q'); set(m, x + 1, 54, 'q'); }
    set(m, 63, 54, 'u'); set(m, 62, 54, 'q');
    set(m, 51, 56, 'h'); set(m, 56, 56, 'h'); set(m, 61, 56, 'o'); set(m, 46, 56, 'o');
    // A small park east of the square, with a big screen.
    rect(m, 67, 49, 17, 8, 'G'); scatter(m, 67, 50, 17, 7, 'F', 0.12, 91, ['G']);
    building(72, 49, 5, 3, 'billboard', 'Pinewood Screen'); solidFront(m.buildings[m.buildings.length - 1]);
    rect(m, 67, 52, 17, 1, 'P'); set(m, 70, 53, 'h'); set(m, 78, 53, 'h'); set(m, 74, 54, 'o'); set(m, 82, 50, 'o');
    // The residential quarter: two rows of four plots, each a house with a fenced yard and a lane below.
    rect(m, 65, 49, 2, 26, 'P');                                   // the lane down from the street
    rect(m, 46, 64, 38, 2, 'P'); rect(m, 46, 73, 38, 2, 'P');      // the two residential lanes
    m.houses = [];
    const plot = (id, x0, y0, w, kind, name) => {
      const hx = x0 + 1, hw = w - 2, door = hx + Math.floor(hw / 2);
      building(hx, y0, hw, 3, kind, name);
      const b = m.buildings[m.buildings.length - 1]; b.house = id;
      set(m, x0, y0 + 1, id % 2 ? 'y' : 'E'); set(m, x0 + w - 1, y0 + 1, id % 2 ? 'E' : 'y');
      rect(m, x0, y0 + 3, 1, 4, 'x'); rect(m, x0 + w - 1, y0 + 3, 1, 4, 'x'); rect(m, x0, y0 + 6, w, 1, 'x'); // bamboo
      rect(m, x0 + 1, y0 + 3, w - 2, 3, kind === 'home8' ? 'd' : 'G');
      rect(m, door, y0 + 3, 1, 4, 'P');                            // door → gate → lane
      const yard = [];
      for (let y = y0 + 3; y < y0 + 6; y++) for (let x = x0 + 1; x < x0 + w - 1; x++) if (x !== door) yard.push([x, y]);
      m.houses.push({ id, name, kind, x: hx, y: y0, w: hw, door: [door, y0 + 2], gate: [door, y0 + 6], yard, mailbox: [door + 1, y0 + 6] });
    };
    plot(1, 46, 57, 9, 'home1', 'Wooden House'); plot(2, 55, 57, 9, 'home2', 'Suburban Home');
    plot(3, 67, 57, 8, 'home3', 'Countryside Cottage'); plot(4, 75, 57, 9, 'home4', 'Family House');
    plot(5, 46, 66, 9, 'home5', 'Minimalist House'); plot(6, 55, 66, 9, 'home6', 'Garden House');
    plot(7, 67, 66, 8, 'home7', 'Picket Fence House'); plot(8, 75, 66, 9, 'home8', 'Patio House');
    // The road east to the next town, with trees, lights and flowers, and its gate.
    rect(m, 85, 43, 10, 7, 'G'); zone(m, 85, 43, 10, 7, 'village');
    rect(m, 85, 45, 10, 1, 'L'); rect(m, 85, 46, 10, 2, 'A'); rect(m, 85, 48, 10, 1, 'L');
    for (const x of [86, 90]) { set(m, x, 44, 'i'); set(m, x, 49, 'o'); }
    for (const x of [88, 92]) { set(m, x, 43, 'E'); set(m, x, 49, 'E'); }
    set(m, 87, 43, 'F'); set(m, 89, 49, 'F'); set(m, 91, 43, 'F');
    set(m, 93, 45, 'l'); set(m, 93, 48, 'l');                     // the gate posts
    // The Sakura Town gate: the road to Region 6, Voltaris City (the owner, 21 Nov 2026); still being built.
    m.gate = { x: 93, y1: 45, y2: 48, name: 'VOLTARIS CITY' };
    early(84, 44, 'Pinewood Shopping Street. Ramen, sweets, Poké Goods and more!');
    // Sakura trees (the owner, 21 Nov 2026): the park, the road east, the old village's lawns.
    for (const [x, y] of [[69, 50], [78, 50], [82, 53], [70, 56], [80, 56], [86, 49], [91, 43], [89, 49], [19, 42], [20, 47], [44, 52], [47, 57]]) {
      if ('GF'.includes(m.t[y][x])) set(m, x, y, 'y');
    }
    // The road runs on into the old village, over where the Lab stood.
    rect(m, 42, 44, 4, 2, 'L'); rect(m, 42, 46, 4, 2, 'A'); rect(m, 42, 48, 4, 1, 'L');
    // Pinewood's tall grass (the owner, 21 Nov 2026): Starly, Rattata, Pidgey and Caterpie, all as likely.
    rect(m, 19, 49, 3, 5, 'T', ['G', 'F']); rect(m, 42, 50, 3, 4, 'T', ['G', 'F']);
    rect(m, 68, 54, 5, 2, 'T', ['G', 'F']); rect(m, 79, 54, 4, 2, 'T', ['G', 'F']);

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
    npc('oak', 39, 46, 'oak', 'down', ['Ah, there you are! Remember: weaken a wild Pokémon before you throw a ball.', 'Tall grass, reeds and caves are where wild Pokémon hide.', 'Some Pokémon only come out at night. Night falls for 15 minutes every hour!']);
    npc('joy', 26, 45, 'joy', 'down', ['Welcome to the Poké Center! Shall I heal your Pokémon?'], { action: 'heal' });
    // Blissey helps Nurse Joy (the owner, 21 Nov 2026).
    npc('blissey', 27, 45, null, 'down', ['Bliss! Blissey!', 'Blissey hums happily. It looks ready to help heal your Pokémon.'], { mon: 242, name: 'Blissey' });
    npc('clerk', 37, 45, 'clerk', 'down', ['Welcome to the Pokémart! Take a look around.'], { action: 'shop' });
    npc('girl', 40, 47, 'villager2', 'left', ['I saw a Pikachu deep in Mosswood Forest once!', 'They say a Pokémon that travels through time rests in a hidden glade...']);
    npc('shoreguard', 4, 0, 'hiker', 'right', ['The beach path north runs on to the Azure Coast. Trainers of Level 20 and up may go on.'], { gate: 'coast', blocks: [5, 0], unlock: 20 });
    npc('shoreguard2', 7, 0, 'jenny', 'left', ['Sea air ahead! The coast is open to trainers of Level 20 and up.'], { gate: 'coast', blocks: [6, 0], unlock: 20 });
    npc('boy', 21, 48, 'villager1', 'right', ['Did you know? Tall grass shakes when you walk in it. That means Pokémon!', 'There is a sandy shore hidden somewhere past Crystal Lake. I can never find the way in.']);
    npc('fisher', 14, 18, 'fisher', 'up', ['Magikarp is weak... but be patient with it!', 'At night, Clefairy dance by the water.']);
    npc('bug', 46, 16, 'bugcatcher', 'down', ['Bug Pokémon evolve fast. Caterpie becomes Metapod at Lv. 7!']);
    npc('guard', 33, 10, 'hiker', 'down', ['The cave is dangerous. Come back at Trainer Level 5!'], { gate: 'cave', blocks: [32, 9], unlock: 5 });
    npc('lass', 20, 33, 'villager2', 'up', ['Rarer Pokémon are harder to catch. Great Balls help!']);
    // Pinewood's street people (background: no talking, `bg`): vendors behind their stalls, customers, people at
    // the tables (sitting), people on the benches, a guard at the road to Sakura Town (he does talk).
    const bg = (id, x, y, look, dir, opts = {}) => npc(id, x, y, look, dir, [], Object.assign({ bg: true }, opts));
    bg('v-tako', 48, 49, 'vendor1', 'down'); bg('v-sushi', 52, 49, 'vendor2', 'down'); bg('v-taiyaki', 56, 49, 'vendor3', 'down'); bg('v-yaki', 60, 49, 'vendor1', 'down'); bg('v-boba', 62, 49, 'vendor3', 'down');
    bg('c1', 48, 51, 'villager1', 'up'); bg('c2', 48, 52, 'shopper1', 'up'); bg('c3', 60, 51, 'shopper2', 'up');
    bg('s1', 47, 54, 'villager2', 'right', { sit: true }); bg('s2', 54, 54, 'shopper1', 'left', { sit: true }); bg('s3', 57, 54, 'trainerm', 'right', { sit: true });
    bg('b1', 70, 53, 'elder', 'down', { sit: true }); bg('b2', 51, 56, 'shopper2', 'down', { sit: true });
    bg('w1', 74, 52, 'trainerf', 'up'); // watching the big screen
    // Release 25d (the owner: "Reroute the entrance of voltaris city to the voltaris city gate located in region 1"): the
    // gate is the way into Voltaris City; its guards keep it until Trainer Level 60 (`gate: 'city'`).
    npc('gateguard', 94, 45, 'jenny', 'down', ['This is the Voltaris City gate. Only trainers of Level 60 and up may go on.'], { gate: 'city', blocks: [94, 46], unlock: 60 });
    npc('gateguard2', 94, 48, 'hiker', 'up', ['Bright lights ahead! Voltaris City is open to trainers of Level 60 and up.'], { gate: 'city', blocks: [94, 47], unlock: 60 });
    return m;
  }

  // ------------------------------------------------------------------ Region 1, six times bigger (release 16e)
  // The owner (22 Nov 2026): "increase each region 6x its current size, each area of each region should be extended
  // (except the town) and the places where wild pokemons appear should extend a lot more ... you can add areas as you
  // see fit". Pinewood Village is kept exactly as it was (built by `pinewood` above) and set into the south-east corner
  // of a valley of 176 × 150 tiles (was 96 × 76): every tile of it moves by VALLEY_SHIFT, and saved positions in the
  // village move with it (src/wild.rs `move_to_big_valley`). Around it: Whispering Meadow north of the village gate,
  // Mosswood Forest across the north-east with Hidden Glade in its far corner, the mountains and Emberstone Cave's mouth
  // inside Pebble Ridge (new), Crystal Lake in the west with Moonlit Shore hidden behind the trees to its north, Willow
  // Creek (new) running south from the lake, and the Old Orchard (new) west of the village through a gate in its fence.
  // Three corners are kept as thick woods for the secret places still to come (release 16i).
  const VALLEY_SHIFT = [80, 74];
  // A rough, natural blob: an ellipse whose edge wanders (three waves round it), filled with `c` where `only` allows.
  function blob(m, cx, cy, rx, ry, c, seed, only, rough = 0.22) {
    const r = rand(seed), a1 = r() * 6.3, a2 = r() * 6.3, a3 = r() * 6.3;
    for (let y = Math.floor(cy - ry * 1.4); y <= cy + ry * 1.4; y++) for (let x = Math.floor(cx - rx * 1.4); x <= cx + rx * 1.4; x++) {
      if (!inb(m, x, y) || (only && !only.includes(m.t[y][x]))) continue;
      const dx = (x - cx) / rx, dy = (y - cy) / ry, th = Math.atan2(dy, dx);
      const edge = 1 + rough * (0.5 * Math.sin(3 * th + a1) + 0.3 * Math.sin(5 * th + a2) + 0.2 * Math.sin(7 * th + a3));
      if (dx * dx + dy * dy <= edge * edge) m.t[y][x] = c;
    }
  }
  // Trees creep in along a place's edges, so no place ends in a ruler-straight line.
  function ragged(m, x0, y0, w, h, seed, depth = 3) {
    const r = rand(seed);
    for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) {
      const d = Math.min(x - x0, y - y0, x0 + w - 1 - x, y0 + h - 1 - y);
      if (d < depth && m.t[y][x] === 'G' && r() < (depth - d) / (depth + 1.5)) m.t[y][x] = 'E';
    }
  }
  // A path that crosses water on a bridge.
  function trail(m, pts, wide = 2) {
    const wet = new Set();
    for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) if ('WR'.includes(m.t[y][x])) wet.add(y * m.w + x);
    path(m, pts, 'P', wide);
    for (const i of wet) { const x = i % m.w, y = (i / m.w) | 0; if (m.t[y][x] === 'P') m.t[y][x] = 'Q'; }
  }
  // Wild patches: `n` blobs of tall grass (or another tile) scattered over a place's open ground.
  function patches(m, x0, y0, w, h, n, seed, c = 'T', size = [3, 7, 2, 4]) {
    const r = rand(seed);
    for (let i = 0; i < n; i++) blob(m, x0 + 3 + r() * (w - 6), y0 + 3 + r() * (h - 6), size[0] + r() * (size[1] - size[0]), size[2] + r() * (size[3] - size[2]), c, seed * 31 + i, ['G', 'F'], 0.3);
  }

  function valley() {
    const old = pinewood();
    const m = grid(176, 150, 'E');
    m.id = 'valley'; m.name = 'Verdant Valley';
    const [DX, DY] = VALLEY_SHIFT, X0 = 18, Y0 = 37;
    // ---------------------------------------------------------------- Pinewood Village, moved as it was
    for (let y = Y0; y < old.h; y++) for (let x = X0; x < old.w; x++) { m.t[y + DY][x + DX] = old.t[y][x]; m.z[y + DY][x + DX] = old.z[y][x]; }
    const inBlock = (x, y) => x >= X0 && y >= Y0;
    const mv = (p) => [p[0] + DX, p[1] + DY];
    for (const b of old.buildings) { if (!inBlock(b.x, b.y)) continue; m.buildings.push(Object.assign({}, b, { x: b.x + DX, y: b.y + DY, door: b.door[0] < 0 ? b.door : mv(b.door) })); }
    for (const w of old.warps) if (inBlock(w.x, w.y)) m.warps.push(Object.assign({}, w, { x: w.x + DX, y: w.y + DY }));
    m.houses = (old.houses || []).map((h) => Object.assign({}, h, { x: h.x + DX, y: h.y + DY, door: mv(h.door), gate: mv(h.gate), mailbox: mv(h.mailbox), yard: h.yard.map(mv) }));
    for (const n of old.npcs) if (inBlock(n.x, n.y)) m.npcs.push(Object.assign({}, n, { x: n.x + DX, y: n.y + DY }, n.blocks ? { blocks: mv(n.blocks) } : {}));
    for (const s of old.signs) if (inBlock(s.x, s.y)) m.signs.push(Object.assign({}, s, { x: s.x + DX, y: s.y + DY }));
    m.gate = Object.assign({}, old.gate, { x: old.gate.x + DX, y1: old.gate.y1 + DY, y2: old.gate.y2 + DY });
    const sign = (x, y, text) => { set(m, x, y, 'Y'); m.signs.push({ x, y, text }); };
    const npc = (id, x, y, look, dir, lines, opts = {}) => m.npcs.push(Object.assign({ id, x, y, look, dir, lines }, opts));

    // ---------------------------------------------------------------- Whispering Meadow (6×): north of the village
    rect(m, 60, 62, 115, 48, 'G'); zone(m, 60, 62, 115, 48, 'meadow');
    ragged(m, 60, 62, 115, 48, 101);
    patches(m, 60, 62, 115, 48, 30, 102);
    for (let i = 0, r = rand(103); i < 7; i++) blob(m, 66 + r() * 100, 66 + r() * 38, 1.6 + r() * 2, 1.4 + r() * 1.5, 'E', 1030 + i, ['G', 'T'], 0.4); // copses
    blob(m, 142, 92, 6, 3.5, 'W', 104, ['G', 'T', 'F', 'E']); // a pond
    for (let y = 86; y < 100; y++) for (let x = 133; x < 152; x++) if (m.t[y][x] === 'G' && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => m.t[y + b][x + a] === 'W')) m.t[y][x] = (x + y) % 3 ? 'R' : 'G';
    scatter(m, 60, 62, 115, 48, 'F', 0.05, 105, ['G']);
    scatter(m, 60, 62, 115, 48, 'B', 0.012, 106, ['G']);

    // ---------------------------------------------------------------- Mosswood Forest (6×): the north-east
    rect(m, 118, 4, 56, 56, 'G'); zone(m, 118, 4, 56, 56, 'forest');
    scatter(m, 118, 4, 56, 56, 'E', 0.32, 111, ['G']);
    for (let i = 0, r = rand(112); i < 12; i++) { const x = 120 + Math.floor(r() * 48), y = 6 + Math.floor(r() * 48), w = 5 + Math.floor(r() * 4), h = 4 + Math.floor(r() * 4); rect(m, x, y, w, h, 'G'); blob(m, x + w / 2, y + h / 2, w / 2 - 0.5, h / 2 - 0.5, 'T', 1120 + i, ['G'], 0.3); }
    trail(m, [[150, 62], [150, 40], [130, 40], [130, 14], [158, 14]]);
    trail(m, [[150, 40], [167, 40], [167, 22]]);
    trail(m, [[130, 30], [121, 30]]);
    trail(m, [[150, 52], [164, 52], [164, 46]]);
    rect(m, 119, 4, 13, 9, 'E'); // the woods kept for a secret place (release 16i)
    // Hidden Glade, the far north-east corner, past a gap between two trees.
    rect(m, 161, 0, 15, 12, 'E'); rect(m, 163, 1, 11, 9, 'G'); zone(m, 161, 0, 15, 12, ''); zone(m, 163, 1, 11, 9, 'glade');
    blob(m, 168, 5, 3.5, 2.2, 'T', 113, ['G']); scatter(m, 163, 1, 11, 9, 'F', 0.12, 114, ['G']);
    rect(m, 159, 12, 2, 3, 'G'); set(m, 162, 9, 'g'); set(m, 162, 10, 'G'); set(m, 161, 10, 'G'); set(m, 160, 10, 'G'); set(m, 160, 11, 'G'); set(m, 160, 12, 'G');
    rect(m, 158, 13, 3, 2, 'G'); zone(m, 158, 10, 5, 5, 'forest');

    // ---------------------------------------------------------------- Pebble Ridge (new) and the mountains with the cave
    rect(m, 62, 4, 54, 55, 'G'); zone(m, 62, 4, 54, 55, 'ridge');
    ragged(m, 62, 4, 54, 55, 121);
    blob(m, 88, 20, 13, 10, 'M', 122, null, 0.18);                     // the mountain with Emberstone Cave
    for (const [x, y, rx, ry, s] of [[70, 34, 4, 3, 123], [106, 12, 5, 4, 124], [104, 44, 4, 3, 125], [74, 50, 3, 2.5, 126], [97, 33, 3, 2, 127]]) blob(m, x, y, rx, ry, 'M', s, ['G', 'E'], 0.3);
    patches(m, 62, 4, 54, 55, 14, 128);
    scatter(m, 62, 4, 54, 55, 'K', 0.05, 129, ['G']);
    scatter(m, 62, 4, 54, 55, 'F', 0.02, 130, ['G']);
    rect(m, 63, 4, 13, 10, 'E');                                        // kept for a secret place (release 16i)
    rect(m, 86, 30, 5, 1, 'M'); set(m, 88, 30, 'N');                    // the cave mouth
    m.warps.push({ x: 88, y: 30, to: 'cave', tx: 20, ty: 27, dir: 'up', area: 'cave' });
    trail(m, [[111, 108], [111, 50], [88, 50], [88, 31]]);              // the village gate, north through the meadow, up to the cave
    rect(m, 87, 31, 3, 1, 'P'); rect(m, 111, 107, 2, 4, 'P');            // joined to the village's north gate
    trail(m, [[88, 44], [57, 44]]);                                     // across the ridge to the lake
    trail(m, [[111, 76], [150, 76], [150, 62]]);                        // the meadow to the forest

    // ---------------------------------------------------------------- Crystal Lake (6×): the west
    rect(m, 2, 38, 57, 67, 'G'); zone(m, 2, 38, 57, 67, 'lake');
    ragged(m, 2, 38, 57, 67, 141);
    blob(m, 29, 68, 18, 14, 'W', 142, ['G'], 0.2); blob(m, 17, 55, 8, 6, 'W', 143, ['G']); blob(m, 41, 82, 9, 6, 'W', 144, ['G']); blob(m, 24, 84, 6, 4, 'W', 145, ['G']);
    for (let pass = 0; pass < 3; pass++) for (let y = 39; y < 104; y++) for (let x = 3; x < 58; x++) {
      const wet = [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([a, b]) => m.t[y + b][x + a] === 'W').length;
      if (m.t[y][x] === 'W' && wet <= 1) m.t[y][x] = 'G'; else if (m.t[y][x] === 'G' && wet >= 3) m.t[y][x] = 'W';
    }
    blob(m, 31, 69, 3.5, 2.5, 'G', 146, ['W'], 0.2); set(m, 31, 69, 'E'); set(m, 32, 70, 'B'); // an island
    for (let y = 38; y < 105; y++) for (let x = 2; x < 59; x++) {
      if (m.t[y][x] !== 'G' || m.z[y][x] !== 'lake') continue;
      if (![[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]].some(([a, b]) => m.t[y + b][x + a] === 'W')) continue;
      m.t[y][x] = y > 88 && x > 30 && x < 44 ? 'S' : ((x * 7 + y * 11) % 9 < 6 ? 'R' : 'G');
    }
    patches(m, 2, 38, 57, 67, 8, 147, 'R', [2, 4, 1.5, 3]);
    scatter(m, 2, 38, 57, 67, 'F', 0.05, 148, ['G']);
    trail(m, [[59, 86], [55, 86], [55, 96], [40, 96]]);                 // from the meadow round the south shore
    trail(m, [[111, 86], [60, 86]]);
    trail(m, [[57, 44], [55, 44], [55, 86]]);                           // up the east shore to the ridge, off the water's edge
    rect(m, 46, 62, 4, 2, 'Q'); rect(m, 44, 62, 2, 2, 'Q');             // a dock
    for (let x = 44; x < 55; x++) for (const y of [62, 63]) if ('GRSF'.includes(m.t[y][x])) m.t[y][x] = 'Q';

    // ---------------------------------------------------------------- Moonlit Shore (6×, hidden): behind the lake's trees
    rect(m, 1, 0, 32, 32, 'S'); zone(m, 1, 0, 32, 32, 'shore');
    blob(m, 6, 3, 9, 5, 'W', 151, ['S'], 0.25); blob(m, 26, 2, 7, 3, 'W', 152, ['S'], 0.25); blob(m, 3, 16, 3, 6, 'W', 153, ['S'], 0.3);
    for (let y = 0; y < 32; y++) for (let x = 1; x < 33; x++) if (m.t[y][x] === 'S' && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => inb(m, x + a, y + b) && m.t[y + b][x + a] === 'W')) m.t[y][x] = (x * 5 + y * 3) % 4 ? 'R' : 'S';
    blob(m, 18, 20, 10, 6, 'G', 154, ['S'], 0.3); patches(m, 8, 14, 22, 14, 5, 155, 'T', [2, 4, 1.5, 2.5]);
    scatter(m, 1, 0, 32, 32, 'E', 0.025, 156, ['G']); ragged(m, 1, 0, 32, 32, 157, 2);
    rect(m, 13, 0, 4, 3, 'S');                                          // the beach path north to the Azure Coast
    m.warps.push({ x: 14, y: 0, to: 'azure', tx: 18, ty: 147, dir: 'up' }, { x: 15, y: 0, to: 'azure', tx: 19, ty: 147, dir: 'up' }); // the coast's south edge (release 16g)
    for (let y = 32; y <= 37; y++) set(m, 20, y, 'g');                  // the hidden way in from the lake: through the trees
    rect(m, 19, 30, 3, 2, 'S'); set(m, 20, 38, 'G'); set(m, 20, 39, 'G');

    // ---------------------------------------------------------------- Willow Creek (new): a river south from the lake
    rect(m, 2, 105, 39, 44, 'G'); zone(m, 2, 105, 39, 44, 'creek');
    ragged(m, 2, 105, 39, 44, 161);
    for (let y = 80; y < 149; y++) { const cx = Math.round(22 + 7 * Math.sin(y / 7) + (y < 105 ? (105 - y) * 0.25 : 0)); for (let x = cx - 1; x <= cx + 1; x++) if (inb(m, x, y) && m.t[y][x] !== 'E' || (y >= 105 && inb(m, x, y))) m.t[y][x] = 'W'; }
    for (let y = 105; y < 149; y++) for (let x = 2; x < 41; x++) if (m.t[y][x] === 'G' && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => inb(m, x + a, y + b) && m.t[y + b][x + a] === 'W')) m.t[y][x] = (x + y * 2) % 3 ? 'R' : 'G';
    patches(m, 2, 105, 39, 44, 6, 162);
    scatter(m, 2, 105, 39, 44, 'F', 0.05, 163, ['G']); scatter(m, 2, 105, 39, 44, 'E', 0.04, 164, ['G']);
    rect(m, 2, 136, 13, 13, 'E');                                       // kept for a secret place (release 16i)
    trail(m, [[40, 96], [40, 126]]);                                    // down the east bank
    trail(m, [[40, 116], [8, 116]]);                                    // over the river
    rect(m, 2, 147, 39, 2, 'E');

    // ---------------------------------------------------------------- The Old Orchard (new): west of the village
    rect(m, 42, 113, 55, 36, 'G'); zone(m, 42, 113, 55, 36, 'orchard');
    for (let y = 116; y < 146; y += 4) for (let x = 45; x < 95; x += 3) if (x !== 69 && x !== 72) set(m, x, y, 'E');
    patches(m, 42, 113, 55, 36, 10, 171, 'T', [2, 5, 1, 1.5]);
    scatter(m, 42, 113, 55, 36, 'F', 0.04, 172, ['G']);
    ragged(m, 42, 113, 55, 36, 173, 2);
    trail(m, [[40, 126], [97, 126]]);                                   // the orchard lane, from the creek to the village's west gate
    rect(m, 97, 126, 2, 2, 'P');
    trail(m, [[70, 104], [70, 126]]);                                   // up to the meadow
    rect(m, 42, 147, 56, 2, 'E');

    // ---------------------------------------------------------------- the edges stay wooded
    for (let x = 0; x < m.w; x++) { if (m.t[m.h - 1][x] !== 'X') m.t[m.h - 1][x] = 'E'; }
    for (let y = 0; y < m.h; y++) { m.t[y][m.w - 1] = 'E'; if (!'WSR'.includes(m.t[y][0])) m.t[y][0] = 'E'; }
    for (let x = 33; x < m.w; x++) m.t[0][x] = 'E';
    set(m, 14, 0, 'S'); set(m, 15, 0, 'S'); set(m, 13, 0, 'S'); set(m, 16, 0, 'S');

    // ---------------------------------------------------------------- signs and people out in the valley
    sign(113, 85, 'West: Crystal Lake. East: Mosswood Forest.');
    sign(87, 34, 'Emberstone Cave. Trainers of Level 5 and up only.');
    sign(69, 104, 'South: the Old Orchard.');
    sign(42, 98, 'South: Willow Creek.');
    sign(149, 63, 'Mosswood Forest.');
    npc('guard', 89, 31, 'hiker', 'down', ['The cave is dangerous. Come back at Trainer Level 5!'], { gate: 'cave', blocks: [88, 31], unlock: 5 });
    npc('shoreguard', 13, 0, 'hiker', 'right', ['The beach path north runs on to the Azure Coast. Trainers of Level 20 and up may go on.'], { gate: 'coast', blocks: [14, 0], unlock: 20 });
    npc('shoreguard2', 16, 0, 'jenny', 'left', ['Sea air ahead! The coast is open to trainers of Level 20 and up.'], { gate: 'coast', blocks: [15, 0], unlock: 20 });
    npc('fisher', 46, 61, 'fisher', 'down', ['Magikarp is weak... but be patient with it!', 'At night, Clefairy dance by the water.']);
    npc('bug', 151, 44, 'bugcatcher', 'down', ['Bug Pokémon evolve fast. Caterpie becomes Metapod at Lv. 7!', 'The forest goes on and on. I heard a time-travelling Pokémon rests somewhere in the far corner.']);
    npc('lass', 100, 95, 'villager2', 'up', ['Rarer Pokémon are harder to catch. Great Balls help!', 'The meadow is so big now. I keep finding new patches of tall grass!']);
    npc('hiker2', 99, 48, 'hiker', 'left', ['Pebble Ridge! Rock and Ground Pokémon love it up here.', 'Watch the boulders: Geodude look just like them.']);
    npc('farmer', 74, 124, 'elder', 'down', ['Welcome to the Old Orchard. The trees are older than the village!', 'Bug and Grass Pokémon come for the fallen fruit.']);
    npc('angler', 36, 117, 'fisher', 'left', ['Willow Creek runs all the way from Crystal Lake.', 'Water Pokémon follow the current. Look in the reeds!']);
    npc('hint', 22, 40, 'villager1', 'up', ['There is a sandy shore hidden somewhere north of this lake.', 'The trees here grow close together... but not everywhere.']);
    return m;
  }

  // ------------------------------------------------------------------ Region 2: Emberfall Highlands (release 12a)
  // The owner (21 Nov 2026): volcanoes, lava streams, rocky mountains, hot springs and caves; Fire, Rock, Ground and
  // Fighting Pokémon. Five places: Cinderpeak Town (the main town: Poké Center, Pokémart, a market, homes), Emberfall
  // Village (a mountain village with hot springs and wooden houses), Magma Pass (lava streams and rock), Obsidian
  // Cavern (its own map, crystals) and Solstice Crater (the volcano, where Entei is sometimes seen).
  // Tiles: 1 ash ground, 2 scorched grass (wild), 3 lava, 4 basalt rock, 5 hot spring, 6 boardwalk, 9 cracked-stone path.
  // The highlands as they were up to release 16e; release 16f keeps Cinderpeak and Emberfall Village from it.
  function highlandsOld() {
    // Release 15b (the owner, 22 Nov 2026: Region 2 "looks messy", "no clear boundaries"): rebuilt the way the valley is.
    // A charred forest fills everything between the places (four kinds of charred tree), basalt walls drawn as 3D cliffs
    // ring each place, and only roads lead between them. Cinderpeak Town (centre-west) is walled with three gates (the
    // tunnel west, Emberfall Village north, Magma Pass east); Emberfall Village (north) sits under a mountain of rock with
    // trees below it, its hot springs, inn and bathhouse, and the four houses (claimable, with yards) moved up from
    // Cinderpeak; Magma Pass (east) is reached only by its road, walled and wooded all round, a winding magma river
    // crossed by bridges of black magma rock, and Obsidian Cavern's mouth at its very top; Solstice Crater (north-east)
    // is past the village, behind its guard.
    const m = grid(96, 72, 'E');
    m.id = 'emberfall'; m.name = 'Emberfall Highlands';
    const building = (x, y, w, h, kind, name) => { rect(m, x, y, w, h, 'H'); const dx = x + Math.floor(w / 2); set(m, dx, y + h - 1, 'O'); m.buildings.push({ x, y, w, h, kind, name, door: [dx, y + h - 1] }); return m.buildings[m.buildings.length - 1]; };
    const stall = (x, y, kind, name, sgn) => { const b = building(x, y, 3, 3, kind, name); b.sign = sgn; set(m, b.door[0], b.door[1], 'H'); b.door = [-1, -1]; return b; };
    const npc = (id, x, y, look, dir, lines, opts = {}) => m.npcs.push(Object.assign({ id, x, y, look, dir, lines }, opts));
    const bg = (id, x, y, look, dir, opts = {}) => npc(id, x, y, look, dir, [], Object.assign({ bg: true }, opts));
    const sign = (x, y, text) => { set(m, x, y, 'Y'); m.signs.push({ x, y, text }); };
    const at = (x, y) => (inb(m, x, y) ? m.t[y][x] : '');
    // A road of flagstones; where it crosses lava it becomes a bridge of black magma rock.
    const road = (pts) => {
      for (let k = 1; k < pts.length; k++) {
        const [x0, y0] = pts[k - 1], [x1, y1] = pts[k]; let x = x0, y = y0;
        const sx = Math.sign(x1 - x0), sy = Math.sign(y1 - y0);
        while (true) {
          for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) { const c = at(x + i, y + j); if (c) set(m, x + i, y + j, c === '3' || c === 'Q' ? 'Q' : '9'); }
          if (x === x1 && y === y1) break;
          if (x !== x1) x += sx; else y += sy;
        }
      }
    };
    const wallRing = (x, y, w, h) => { rect(m, x, y, w, 2, '4'); rect(m, x, y + h - 2, w, 2, '4'); rect(m, x, y, 2, h, '4'); rect(m, x + w - 2, y, 2, h, '4'); };
    const put = (list, c, onto = '1E') => { for (const [x, y] of list) if (onto.includes(at(x, y))) set(m, x, y, c); };

    // ------------------------------------------------ the tunnel from Emberstone Cave (west)
    rect(m, 0, 28, 4, 6, 'M'); set(m, 1, 33, 'N'); set(m, 2, 33, 'N'); zone(m, 0, 28, 4, 8, 'cinderpeak');
    m.warps.push({ x: 1, y: 33, to: 'cave', tx: 37, ty: 14, dir: 'up' }, { x: 2, y: 33, to: 'cave', tx: 38, ty: 14, dir: 'up' });
    rect(m, 0, 34, 6, 2, '9');

    // ------------------------------------------------ Cinderpeak Town (walled; the liveliest place in the region)
    zone(m, 4, 27, 44, 31, 'cinderpeak');
    rect(m, 6, 29, 40, 27, '1');
    wallRing(4, 27, 44, 31);
    rect(m, 4, 34, 2, 2, '9');                 // west gate (the tunnel)
    rect(m, 24, 27, 2, 2, '9');                // north gate (Emberfall Village)
    rect(m, 46, 43, 2, 2, '9');                // east gate (Magma Pass)
    // The square: warm tuff flagstones, a hot-spring fountain in the middle ringed with braziers.
    rect(m, 6, 34, 40, 11, 'L');
    rect(m, 24, 38, 3, 3, '5');
    put([[22, 38], [28, 38], [22, 40], [28, 40]], 'i', 'L');
    put([[8, 36], [16, 36], [34, 36], [43, 36], [8, 43], [16, 43], [34, 43], [43, 42]], 'l', 'L');
    put([[19, 41], [31, 41], [12, 41]], 'h', 'L'); put([[12, 37], [38, 37], [38, 41]], 'o', 'L');
    rect(m, 24, 29, 2, 5, '9');                // the road from the north gate down to the square
    // North row: Poké Center, Pokémart, the Forge, the Gem shop, Hiker Supply.
    building(7, 30, 6, 3, 'center', 'Poké Center');
    building(14, 30, 5, 3, 'mart', 'Pokémart');
    building(28, 30, 5, 3, 'store_forge', 'Cinderpeak Forge');
    building(34, 30, 5, 3, 'store_gems', 'Ember Gems');
    building(40, 30, 5, 3, 'gear', 'Hiker Supply');
    // The open market: crystals, ores, fossils, fire charms; the grill and the taiyaki stand.
    stall(7, 45, 'minerals', 'Mineral Stall', 'MINERALS'); stall(11, 45, 'ores', 'Ore Stall', 'ORES');
    stall(15, 45, 'fossils', 'Fossil Stall', 'FOSSILS'); stall(19, 45, 'charms', 'Charm Stall', 'CHARMS');
    stall(29, 45, 'store_grill', 'Grill House', 'GRILL'); stall(33, 45, 'store_taiyaki', 'Taiyaki Shop', 'TAIYAKI');
    // Tables under ember parasols, a foot bath, the gift shop, emberleaf trees and crystals in the garden.
    for (const x of [25, 30, 35]) { set(m, x, 51, 'u'); set(m, x - 1, 51, 'q'); set(m, x + 1, 51, 'q'); }
    rect(m, 10, 52, 5, 2, '5'); rect(m, 11, 50, 2, 2, '6');
    building(40, 51, 5, 3, 'souvenir', 'Cinderpeak Gifts');
    put([[7, 54], [20, 54], [44, 49], [44, 54], [21, 50], [7, 49]], 'E');
    put([[6, 29], [45, 29], [6, 55], [45, 55], [21, 29], [27, 29]], '~');
    put([[10, 55], [17, 55], [33, 55], [38, 55]], 'l');
    // Rocks you can tell apart round the town: tall spires and glowing magma rocks at the forest's edge.
    put([[3, 40], [3, 47], [3, 53], [49, 30], [49, 37], [49, 52], [12, 59], [22, 59], [34, 59], [44, 59], [16, 25], [32, 25], [40, 25]], '^', 'E');
    put([[2, 44], [2, 50], [50, 34], [50, 48], [8, 59], [28, 59], [39, 59], [10, 25], [36, 25]], 'K', 'E');
    for (const [x, y] of [[3, 40], [3, 47], [3, 53], [49, 30], [49, 37], [49, 52], [12, 59], [22, 59], [34, 59], [44, 59], [16, 25], [32, 25], [40, 25], [2, 44], [2, 50], [50, 34], [50, 48], [8, 59], [28, 59], [39, 59], [10, 25], [36, 25]]) zone(m, x, y, 1, 1, '');
    sign(22, 34, 'Cinderpeak Town. Welcome to the Emberfall Highlands!');
    sign(26, 29, 'North: Emberfall Village.'); sign(44, 44, 'East: Magma Pass.'); sign(6, 33, 'West: the tunnel to Emberstone Cave and Pinewood Village.');
    // The people of the town.
    npc('joy', 12, 34, 'joy', 'down', ['Welcome to the Cinderpeak Poké Center! Shall I heal your Pokémon?'], { action: 'heal' });
    npc('clerk', 18, 34, 'clerk', 'down', ['Welcome! Fire Stones are popular around here.'], { action: 'shop' });
    npc('smith', 32, 34, 'blaine', 'down', ['The Forge never goes cold. The volcano keeps it burning day and night!', 'A Fire Stone shaped here is said to burn brighter.']);
    npc('gemmer', 37, 34, 'flannery', 'down', ['These crystals come from deep in Obsidian Cavern. Pretty, right?', 'Trainers of Level 12 may go down into the cavern from the top of Magma Pass.']);
    npc('miner', 10, 49, 'kento', 'up', ['I dig ores in Magma Pass. Stay on the road: the lava does not forgive!']);
    npc('passguide', 43, 44, 'daisuke', 'left', ['Magma Pass is through the east gate. Its road is the only way in.', 'Obsidian Cavern opens at the very top of the pass.']);
    bg('v-min', 8, 48, 'vendor1', 'down'); bg('v-ore', 12, 48, 'vendor2', 'down'); bg('v-fos', 16, 48, 'vendor3', 'down'); bg('v-cha', 20, 48, 'vendor1', 'down');
    bg('v-gri', 30, 48, 'vendor2', 'down'); bg('v-tai', 34, 48, 'vendor3', 'down');
    bg('c1', 17, 49, 'shopper1', 'up'); bg('c2', 31, 49, 'trainerf', 'up'); bg('c3', 21, 49, 'villager1', 'up');
    bg('s1', 24, 51, 'shopper2', 'right', { sit: true }); bg('s2', 36, 51, 'trainerm', 'left', { sit: true }); bg('s3', 29, 51, 'villager2', 'right', { sit: true });
    bg('b1', 19, 42, 'elder', 'down', { sit: true }); bg('f1', 14, 52, 'hiker', 'up', { sit: true });
    bg('w1', 26, 42, 'trainerm', 'up');

    // ------------------------------------------------ the road north to Emberfall Village
    rect(m, 24, 23, 2, 5, '9');

    // ------------------------------------------------ Emberfall Village (north): a mountain of rock, trees below it
    zone(m, 4, 1, 60, 25, 'emberfall');
    rect(m, 4, 1, 60, 5, 'M'); ellipse(m, 14, 5, 5, 1, 'M'); ellipse(m, 34, 6, 6, 1, 'M'); ellipse(m, 52, 5, 5, 1, 'M');
    put([[9, 2], [30, 2], [46, 3], [58, 2]], '^', 'M');
    rect(m, 6, 8, 56, 14, '1', ['E']);
    for (let x = 4; x < 64; x++) for (const y of [6, 7]) if (at(x, y) !== 'M') set(m, x, y, 'E'); // trees below the rock
    rect(m, 4, 22, 60, 1, '1', ['E']); rect(m, 4, 23, 60, 2, '4'); rect(m, 24, 23, 2, 2, '9');    // the village wall and its gate
    // Hot springs ringed with stones, with short piers.
    ellipse(m, 13, 12, 4, 3, '5'); ellipse(m, 9, 11, 2, 2, '5'); ellipse(m, 23, 10, 3, 2, '5');
    for (let pass = 0; pass < 2; pass++) for (let y = 8; y < 16; y++) for (let x = 6; x < 30; x++) {
      const wet = [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([a, b]) => at(x + a, y + b) === '5').length;
      if (at(x, y) === '5' && wet <= 1) set(m, x, y, '1'); else if (at(x, y) === '1' && wet >= 3) set(m, x, y, '5');
    }
    rect(m, 12, 15, 2, 2, '6'); rect(m, 22, 12, 2, 1, '6');
    building(6, 17, 4, 3, 'eh_inn', 'Mountain Inn'); building(15, 17, 4, 3, 'eh_bath', 'Bathhouse');
    road([[24, 22], [24, 14], [20, 14]]);
    // The houses (claimable; the owner: moved up from Cinderpeak): each with a deck yard inside a low basalt wall.
    m.houses = [];
    const plot = (id, x0, y0, w, kind, name) => {
      const hx = x0 + 1, hw = w - 2, door = hx + Math.floor(hw / 2);
      const b = building(hx, y0, hw, 3, kind, name); b.house = id;
      set(m, x0, y0 + 1, 'E'); set(m, x0 + w - 1, y0 + 1, 'E');
      rect(m, x0, y0 + 3, 1, 4, '4'); rect(m, x0 + w - 1, y0 + 3, 1, 4, '4'); rect(m, x0, y0 + 6, w, 1, '4');
      rect(m, x0 + 1, y0 + 3, w - 2, 3, 'd');
      rect(m, door, y0 + 3, 1, 4, '9');
      const yard = [];
      for (let y = y0 + 3; y < y0 + 6; y++) for (let x = x0 + 1; x < x0 + w - 1; x++) if (x !== door) yard.push([x, y]);
      m.houses.push({ id, name, kind, x: hx, y: y0, w: hw, door: [door, y0 + 2], gate: [door, y0 + 6], yard, mailbox: [door + 1, y0 + 6] });
    };
    plot(9, 27, 13, 9, 'eh_stone', 'Stone House'); plot(10, 36, 13, 9, 'eh_clay', 'Red Roof House');
    plot(11, 45, 13, 9, 'eh_lodge', 'Mountain Lodge'); plot(12, 54, 13, 8, 'eh_farm', 'Old Farmhouse');
    rect(m, 26, 20, 36, 2, '9');                                    // the lane under the yards
    put([[32, 9], [41, 9], [50, 9], [58, 9], [7, 9], [28, 9]], 'E', '1');
    put([[30, 10], [44, 10], [60, 11]], '~', '1');
    sign(18, 14, 'Emberfall Village Hot Springs. Rest your feet!'); sign(26, 22, 'Emberfall Village. Houses for sale up the lane.');
    npc('innkeeper', 8, 21, 'hana', 'up', ['Welcome to the Mountain Inn! The springs are warm all year round.']);
    npc('elderE', 20, 16, 'elder', 'down', ['The mountain above us keeps the cold winds away.', 'Charred forest grows back slowly. The emberleaf trees were the first to return.']);
    bg('soak1', 13, 13, 'villager2', 'down', { sit: true }); bg('soak2', 23, 10, 'trainerm', 'left', { sit: true });
    // The road east to Solstice Crater.
    road([[60, 11], [66, 11]]);

    // ------------------------------------------------ Solstice Crater (north-east, Level 15)
    zone(m, 64, 1, 32, 23, 'solstice');
    rect(m, 66, 2, 28, 20, '1', ['E']);
    ellipse(m, 81, 12, 9, 9, '9'); ellipse(m, 81, 12, 8, 8, '4'); ellipse(m, 81, 12, 6, 7, '3');
    road([[66, 11], [72, 11]]); rect(m, 72, 11, 2, 2, '9');
    rect(m, 67, 15, 5, 5, '2', ['1']); rect(m, 88, 3, 4, 6, '2', ['1']); rect(m, 89, 16, 3, 5, '2', ['1']);
    put([[68, 4], [92, 12], [86, 21], [70, 20]], '^', '1'); put([[67, 8], [92, 19], [75, 3]], '~', '1');
    rect(m, 62, 10, 5, 5, '1', ['E']);                                     // a clearing at the crater's gate
    npc('crater_guard', 65, 13, 'hiker', 'up', ['Solstice Crater is blazing hot. Only trainers of Level 15 and up may climb it.'], { gate: 'solstice', blocks: [66, 11], unlock: 15 });
    sign(63, 13, 'Solstice Crater. A legendary Pokémon is said to roam its rim.');

    // ------------------------------------------------ Magma Pass (east): only its road leads in
    rect(m, 48, 26, 48, 3, 'M'); ellipse(m, 72, 28, 6, 1, 'M');              // the rock face at its top
    zone(m, 50, 29, 46, 43, 'magma_pass');
    rect(m, 52, 29, 42, 40, '1');
    rect(m, 50, 29, 2, 42, '4'); rect(m, 92, 29, 2, 42, '4'); rect(m, 50, 69, 44, 2, '4');
    rect(m, 48, 43, 4, 2, '9');                                             // its road in from Cinderpeak's east gate
    // A winding magma river with pools and a branch.
    // Each row joins the one above, so the river never breaks however sharply it bends.
    let prev = null;
    for (let y = 29; y < 69; y++) {
      const cx = Math.round(75 + 5 * Math.sin(y / 4.2) + 1.6 * Math.sin(y / 2.3)), w = 3 + (y % 7 === 0 ? 1 : 0);
      const lo = prev == null ? cx - 1 : Math.min(cx - 1, prev - 1), hi = prev == null ? cx - 2 + w : Math.max(cx - 2 + w, prev + 1);
      rect(m, lo, y, hi - lo + 1, 1, '3'); prev = cx;
    }
    let prevY = null;
    for (let x = 60; x < 75; x++) { const cy = Math.round(57 + 2 * Math.sin(x / 2.5)); const lo = prevY == null ? cy : Math.min(cy, prevY), hi = prevY == null ? cy + 1 : Math.max(cy + 1, prevY + 1); rect(m, x, lo, 1, hi - lo + 1, '3'); prevY = cy; }
    ellipse(m, 62, 57, 3, 2, '3'); ellipse(m, 88, 44, 2, 3, '3');
    // Its road: in from the west, over the river on magma-rock bridges, up to Obsidian Cavern at the top; a loop south.
    road([[50, 43], [58, 43], [58, 36], [82, 36], [82, 31], [72, 31], [72, 29]]);
    road([[58, 43], [58, 64], [86, 64], [86, 52]]);
    // Scorched grass where wild Pokémon hide, charred trees, rocks, crystals and steam vents.
    for (const [x, y, w, h] of [[53, 30, 4, 5], [61, 38, 7, 4], [53, 47, 4, 9], [61, 45, 6, 8], [79, 39, 8, 6], [84, 30, 6, 5], [80, 48, 5, 8], [66, 60, 6, 3], [88, 58, 4, 9], [53, 60, 4, 6]]) rect(m, x, y, w, h, '2', ['1']);
    scatter(m, 52, 29, 40, 40, 'E', 0.035, 151, ['1']);
    scatter(m, 52, 29, 40, 40, 'K', 0.03, 152, ['1']);
    put([[55, 39], [68, 33], [86, 41], [63, 66], [90, 50], [54, 57], [78, 60]], '^', '1');
    put([[60, 31], [89, 35], [70, 47], [56, 67], [84, 67]], '~', '1');
    put([[65, 41], [69, 52], [83, 46], [61, 62], [90, 63], [55, 44]], '%', '12');
    sign(56, 42, 'Magma Pass. Stay on the road: the river is molten rock.'); sign(70, 31, 'Obsidian Cavern. Trainers of Level 12 and up.');
    // Obsidian Cavern's mouth in the rock face at the very top.
    set(m, 72, 28, 'N'); set(m, 73, 28, 'M');
    m.warps.push({ x: 72, y: 28, to: 'obsidian', tx: 19, ty: 26, dir: 'up' });
    npc('cavernguard', 74, 29, 'hiker', 'left', ['Obsidian Cavern is deep. Trainers of Level 12 and up only!'], { gate: 'obsidian', blocks: [72, 28], unlock: 12 });
    npc('vulcan', 60, 46, 'daisuke', 'right', ['The magma river twists all the way down the pass. The bridges are black magma rock: they never burn.']);
    return m;
  }


  // ------------------------------------------------------------------ Region 2, six times bigger (release 16f)
  // The owner's plan (22 Nov 2026): every place six times bigger except the towns, new places where they fit. Cinderpeak
  // Town and Emberfall Village (built by `highlandsOld` above) stay exactly where they were, tile for tile, so nobody
  // standing in them moves; the highlands now run on east and south to 200 × 150 (was 96 × 72). Magma Pass is six times
  // bigger and still reached only by its road from Cinderpeak's east gate; Solstice Crater is a whole volcano past the
  // village; Obsidian Cavern (its own map) is six times bigger. New: the Ashen Steppe (ash plains, north-east), the
  // Charred Woods (south of Cinderpeak, through a new south gate) and Ember Springs (hot-spring pools, south-east).
  // Kept as thick woods for the secret places still to come (release 16i): south of the pass and the far south-east.
  function emberfall() {
    const old = highlandsOld();
    const m = grid(200, 150, 'E');
    m.id = 'emberfall'; m.name = 'Emberfall Highlands';
    const kept = (x, y) => x < 50 || (x <= 66 && y <= 25);
    for (let y = 0; y < old.h; y++) for (let x = 0; x < old.w; x++) if (kept(x, y)) { m.t[y][x] = old.t[y][x]; m.z[y][x] = old.z[y][x]; }
    for (const b of old.buildings) if (kept(b.x, b.y)) m.buildings.push(b);
    for (const w of old.warps) if (kept(w.x, w.y)) m.warps.push(w);
    m.houses = old.houses;
    for (const n of old.npcs) if (kept(n.x, n.y)) m.npcs.push(n);
    for (const s of old.signs) if (kept(s.x, s.y)) m.signs.push(s);
    const at = (x, y) => (inb(m, x, y) ? m.t[y][x] : '');
    const npc = (id, x, y, look, dir, lines, opts = {}) => m.npcs.push(Object.assign({ id, x, y, look, dir, lines }, opts));
    const sign = (x, y, text) => { set(m, x, y, 'Y'); m.signs.push({ x, y, text }); };
    // A road of flagstones; over lava it is a bridge of black magma rock, over a spring a boardwalk.
    const road = (pts) => {
      for (let k = 1; k < pts.length; k++) {
        const [x0, y0] = pts[k - 1], [x1, y1] = pts[k]; let x = x0, y = y0;
        const sx = Math.sign(x1 - x0), sy = Math.sign(y1 - y0);
        while (true) {
          for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) { const c = at(x + i, y + j); if (c) set(m, x + i, y + j, c === '3' || c === 'Q' ? 'Q' : c === '5' || c === '6' ? '6' : '9'); }
          if (x === x1 && y === y1) break;
          if (x !== x1) x += sx; else y += sy;
        }
      }
    };
    // Basalt walls left, right and below (the rock face is the top).
    const wall = (x, y, w, h) => { rect(m, x, y + h - 2, w, 2, '4'); rect(m, x, y, 2, h, '4'); rect(m, x + w - 2, y, 2, h, '4'); };
    // Charred trees creep in along an ash place's edges.
    const ash = (x0, y0, w, h, id, seed) => { rect(m, x0, y0, w, h, '1'); zone(m, x0, y0, w, h, id); const r = rand(seed); for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) { const d = Math.min(x - x0, y - y0, x0 + w - 1 - x, y0 + h - 1 - y); if (d < 3 && r() < (3 - d) / 4.5) m.t[y][x] = 'E'; } };
    const scorch = (x0, y0, w, h, n, seed) => { const r = rand(seed); for (let i = 0; i < n; i++) blob(m, x0 + 3 + r() * (w - 6), y0 + 3 + r() * (h - 6), 2 + r() * 4, 1.5 + r() * 3, '2', seed * 17 + i, ['1'], 0.35); };

    // ---------------------------------------------------------------- Solstice Crater (6×): a whole volcano
    ash(67, 1, 72, 38, 'solstice', 201);
    rect(m, 62, 10, 5, 5, '1'); road([[60, 11], [72, 11]]);              // the clearing at its gate, as before
    blob(m, 102, 18, 15, 11, '9', 202, ['1', 'E'], 0.15);                  // the rim path
    blob(m, 102, 18, 13.5, 9, '4', 203, ['9'], 0.15);                       // the crater wall
    blob(m, 102, 18, 10, 6, '3', 204, ['4'], 0.2);                         // the lava lake
    blob(m, 102, 18, 3, 2, '^', 205, ['3'], 0.2);                          // a spire in the middle
    scorch(67, 1, 72, 38, 16, 206);
    scatter(m, 67, 1, 72, 38, '^', 0.005, 207, ['1']); scatter(m, 67, 1, 72, 38, '~', 0.005, 208, ['1']); scatter(m, 67, 1, 72, 38, '%', 0.006, 209, ['1', '2']);
    road([[72, 11], [80, 11], [80, 35], [126, 35], [126, 16], [139, 16]]);   // round the south of the volcano and out east
    sign(70, 13, 'Solstice Crater. A legendary Pokémon is said to roam its rim.');

    // ---------------------------------------------------------------- the Ashen Steppe (new): ash plains, north-east
    ash(139, 1, 60, 62, 'ash_steppe', 211);
    scorch(139, 1, 60, 62, 22, 212);
    for (let i = 0, r = rand(213); i < 6; i++) blob(m, 145 + r() * 48, 6 + r() * 50, 2 + r() * 3, 1.5 + r() * 2, 'M', 2130 + i, ['1', '2'], 0.35); // rock outcrops
    scatter(m, 139, 1, 60, 62, 'K', 0.03, 214, ['1']); scatter(m, 139, 1, 60, 62, '^', 0.01, 215, ['1']); scatter(m, 139, 1, 60, 62, 'E', 0.015, 216, ['1']);
    road([[139, 16], [160, 16], [160, 40], [178, 40], [178, 64]]);
    sign(141, 14, 'The Ashen Steppe.');

    // ---------------------------------------------------------------- Magma Pass (6×): walled, its road the only way in
    rect(m, 48, 39, 92, 3, 'M');                                           // the rock face at its top
    rect(m, 50, 42, 88, 102, '1'); zone(m, 50, 42, 88, 102, 'magma_pass'); wall(50, 42, 88, 102);
    // The magma river winds down the pass; every row joins the one above, so it never breaks however sharply it bends.
    let prev = null;
    for (let y = 44; y < 142; y++) {
      const cx = Math.round(94 + 14 * Math.sin(y / 9) + 3 * Math.sin(y / 3.1)), w = 3 + (y % 9 === 0 ? 1 : 0);
      const lo = prev == null ? cx - 1 : Math.min(cx - 1, prev - 1), hi = prev == null ? cx - 2 + w : Math.max(cx - 2 + w, prev + 1);
      rect(m, lo, y, hi - lo + 1, 1, '3'); prev = cx;
    }
    for (const [y0, x0, x1, s] of [[62, 54, 94, 2.6], [100, 96, 134, 3.1]]) { let py = null; for (let x = x0; x < x1; x++) { const cy = Math.round(y0 + 3 * Math.sin(x / s)); const lo = py == null ? cy : Math.min(cy, py), hi = py == null ? cy + 1 : Math.max(cy + 1, py + 1); rect(m, x, lo, 1, hi - lo + 1, '3'); py = cy; } }
    for (const [x, y, rx, ry, s] of [[62, 62, 4, 3, 221], [126, 100, 4, 3, 222], [74, 112, 3, 2, 223], [118, 52, 3, 4, 224]]) blob(m, x, y, rx, ry, '3', s, ['1'], 0.25);
    scorch(52, 44, 84, 98, 46, 225);
    scatter(m, 52, 44, 84, 93, 'E', 0.015, 226, ['1']); scatter(m, 52, 44, 84, 93, 'K', 0.015, 227, ['1']);
    scatter(m, 52, 44, 84, 93, '^', 0.004, 228, ['1']); scatter(m, 52, 44, 84, 93, '~', 0.004, 229, ['1']); scatter(m, 52, 44, 84, 93, '%', 0.005, 230, ['1', '2']);
    // Its roads: in from Cinderpeak's east gate, over the river on magma-rock bridges, up to Obsidian Cavern at the top;
    // a long loop south; gates out east to the steppe and to the springs.
    rect(m, 46, 43, 6, 2, '9');
    road([[50, 43], [95, 43], [95, 42]]);
    road([[60, 43], [60, 134], [120, 134], [120, 70], [134, 70]]);
    road([[95, 43], [130, 43], [130, 50], [136, 50]]);
    road([[120, 90], [136, 90]]);
    rect(m, 136, 50, 4, 2, '9'); rect(m, 136, 70, 4, 2, '9'); rect(m, 136, 90, 4, 2, '9');   // the east gates
    road([[139, 50], [160, 50], [160, 40]]);
    road([[139, 70], [150, 70], [150, 78]]); road([[139, 90], [150, 90], [150, 78]]);
    set(m, 95, 41, 'N'); set(m, 96, 41, 'M');                              // Obsidian Cavern's mouth at the very top
    m.warps.push({ x: 95, y: 41, to: 'obsidian', tx: 49, ty: 68, dir: 'up' });
    sign(56, 42, 'Magma Pass. Stay on the road: the river is molten rock.'); sign(92, 45, 'Obsidian Cavern. Trainers of Level 12 and up.');
    npc('cavernguard', 97, 42, 'hiker', 'left', ['Obsidian Cavern is deep. Trainers of Level 12 and up only!'], { gate: 'obsidian', blocks: [95, 41], unlock: 12 });
    npc('vulcan', 62, 47, 'daisuke', 'right', ['The magma river twists all the way down the pass. The bridges are black magma rock: they never burn.', 'The pass goes on for miles now. Gates east lead to the steppe and the springs.']);
    npc('miner2', 122, 130, 'kento', 'up', ['The deeper you go, the hotter it gets. Fire Pokémon love it down here.']);

    // ---------------------------------------------------------------- the Charred Woods (new): south of Cinderpeak
    rect(m, 24, 56, 2, 6, '9');                                            // a new south gate in the town wall
    ash(2, 61, 47, 87, 'charred_woods', 241);
    scatter(m, 2, 61, 47, 87, 'E', 0.3, 242, ['1']);
    for (let i = 0, r = rand(243); i < 12; i++) { const x = 5 + Math.floor(r() * 36), y = 64 + Math.floor(r() * 76), w = 4 + Math.floor(r() * 4), h = 3 + Math.floor(r() * 4); rect(m, x, y, w, h, '1'); blob(m, x + w / 2, y + h / 2, w / 2 - 0.4, h / 2 - 0.4, '2', 2430 + i, ['1'], 0.3); }
    scatter(m, 2, 61, 47, 87, '%', 0.004, 244, ['1']); scatter(m, 2, 61, 47, 87, '~', 0.003, 245, ['1']);
    road([[24, 60], [24, 92], [10, 92], [10, 128], [36, 128], [36, 104]]);
    road([[24, 80], [40, 80], [40, 70]]);
    sign(26, 61, 'The Charred Woods. The trees are growing back.');
    npc('ranger', 22, 88, 'brock', 'right', ['These woods burned long ago. Ghost and Bug Pokémon live in the black trees now.', 'Keep to the path when the smoke is thick.']);

    // ---------------------------------------------------------------- Ember Springs (new): hot-spring pools, south-east
    ash(142, 66, 57, 83, 'ember_springs', 251);
    for (let i = 0, r = rand(252); i < 14; i++) blob(m, 148 + r() * 44, 72 + r() * 60, 2.5 + r() * 4, 2 + r() * 3, '5', 2520 + i, ['1', 'E'], 0.3);
    for (let y = 66; y < 149; y++) for (let x = 142; x < 199; x++) if (at(x, y) === '1' && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => at(x + a, y + b) === '5') && (x * 3 + y) % 4 === 0) set(m, x, y, '2');
    scorch(142, 66, 57, 83, 10, 253);
    scatter(m, 142, 66, 57, 83, '%', 0.012, 254, ['1']); scatter(m, 142, 66, 57, 83, 'E', 0.03, 255, ['1']); scatter(m, 142, 66, 57, 83, '~', 0.006, 256, ['1']);
    road([[150, 78], [170, 78], [170, 64], [178, 64]]);
    road([[170, 78], [170, 120], [190, 120]]);
    road([[170, 100], [150, 100], [150, 132]]);
    rect(m, 184, 134, 15, 15, 'E'); zone(m, 184, 134, 15, 15, '');        // kept for a secret place (release 16i)
    sign(152, 77, 'Ember Springs. Mind the steam!');
    rect(m, 172, 95, 2, 3, '6');                                          // a boardwalk by the pools
    npc('bather', 172, 96, 'hana', 'left', ['The water here is warm enough to soak in. Water Pokémon love it, strangely.', 'Some say a spring somewhere grants wishes.']);

    // ---------------------------------------------------------------- south of the pass: thick charred woods
    rect(m, 50, 144, 90, 6, 'E'); zone(m, 50, 144, 90, 6, '');          // kept for a secret place (release 16i)

    // ---------------------------------------------------------------- the edges
    for (let x = 0; x < m.w; x++) { m.t[m.h - 1][x] = 'E'; if (x >= 67) m.t[0][x] = 'E'; }
    for (let y = 0; y < m.h; y++) m.t[y][m.w - 1] = 'E';
    return m;
  }

  // Obsidian Cavern, six times bigger (release 16f): 100 × 72 (was 40 × 30), black glass halls joined by tunnels, crystals
  // everywhere, wild Pokémon in its gravel patches; the way out at the bottom, back to the top of Magma Pass.
  function obsidian() {
    const m = grid(100, 72, '4');
    m.id = 'obsidian'; m.name = 'Obsidian Cavern'; m.dark = true;
    const dig = (x, y, w, h) => rect(m, x, y, w, h, '7');
    const halls = [[44, 58, 12, 10], [20, 48, 16, 10], [64, 46, 18, 12], [8, 30, 14, 12], [36, 30, 22, 12], [74, 26, 16, 12], [16, 8, 18, 12], [46, 6, 20, 12], [80, 6, 14, 10], [4, 54, 10, 12], [86, 52, 10, 12]];
    for (const [x, y, w, h] of halls) { dig(x, y, w, h); blob(m, x + w / 2, y + h / 2, w / 2 + 1, h / 2 + 1, '7', x * 7 + y, ['4'], 0.3); }
    const tunnel = (a, b) => { const [x0, y0] = [a[0] + (a[2] >> 1), a[1] + (a[3] >> 1)], [x1, y1] = [b[0] + (b[2] >> 1), b[1] + (b[3] >> 1)]; path(m, [[x0, y0], [x1, y0], [x1, y1]], '7', 3); };
    for (const [i, j] of [[0, 1], [0, 2], [1, 3], [1, 4], [2, 4], [2, 5], [3, 6], [4, 6], [4, 7], [5, 8], [7, 8], [1, 9], [2, 10], [5, 10]]) tunnel(halls[i], halls[j]);
    zone(m, 0, 0, 100, 72, 'obsidian');
    scatter(m, 0, 0, 100, 72, '8', 0.05, 261, ['7']);
    for (let x = 0; x < m.w; x++) { m.t[0][x] = '4'; m.t[m.h - 1][x] = '4'; }
    for (let y = 0; y < m.h; y++) { m.t[y][0] = '4'; m.t[y][m.w - 1] = '4'; }
    rect(m, 49, 66, 2, 5, '7'); set(m, 49, 71, 'U'); set(m, 50, 71, 'U');
    for (const [x, y] of [[49, 68], [50, 68], [49, 69], [50, 69], [49, 70], [50, 70]]) set(m, x, y, '7');
    m.warps.push({ x: 49, y: 71, to: 'emberfall', tx: 95, ty: 42, dir: 'down' }, { x: 50, y: 71, to: 'emberfall', tx: 95, ty: 42, dir: 'down' });
    return m;
  }

  // ------------------------------------------------------------------ Region 3: Azure Coast (release 12b)
  // The owner (21 Nov 2026): beaches, tropical islands, coral reefs, fishing docks, sea caves and turquoise sea; Water,
  // Flying, Ice and Poison Pokémon. Five places: Azureport City (Poké Center, shops, restaurants, a big harbor),
  // Wailmer Bay (a long beach), Seabreeze Village (fishing houses, seafood stalls, docks), Crystal Reef (shallow coral
  // water you can wade) and Moonlit Island (sea-cave rocks, hidden beaches, a lighthouse; Kyogre is seen out at sea).
  // Tiles: S sand, W sea, R reeds, 6 boardwalk / dock, a shallow reef water (wild), f palm tree, z a moored boat,
  // I coral, M sea-cave rock, T tall grass.
  // The coast as it was up to release 16f; release 16g keeps Azureport and Seabreeze from it (`azure`).
  function coastOld() {
    // Release 15b (the owner, 22 Nov 2026): the way in from Moonlit Shore goes north, so the coast is entered from its
    // south edge, by Seabreeze Village; a boardwalk runs up the coast to Azureport City. Crystal Reef's shallows now
    // wrap Moonlit Island (the long pier from Wailmer Bay lands on them). More coconut palms and tropical trees
    // (broadleaf and frangipani) along every beach; sand outside Azureport is where wild Pokémon are met too.
    const m = grid(92, 72, 'W');
    m.id = 'azure'; m.name = 'Azure Coast';
    const building = (x, y, w, h, kind, name) => { rect(m, x, y, w, h, 'H'); const dx = x + Math.floor(w / 2); set(m, dx, y + h - 1, 'O'); m.buildings.push({ x, y, w, h, kind, name, door: [dx, y + h - 1] }); };
    const solidFront = (b) => { set(m, b.door[0], b.door[1], 'H'); b.door = [-1, -1]; };
    const npc = (id, x, y, look, dir, lines, opts = {}) => m.npcs.push(Object.assign({ id, x, y, look, dir, lines }, opts));
    const sign = (x, y, text) => { set(m, x, y, 'Y'); m.signs.push({ x, y, text }); };
    const at = (x, y) => (inb(m, x, y) ? m.t[y][x] : '');
    const put = (list, c, onto = 'S') => { for (const [x, y] of list) if (onto.includes(at(x, y))) set(m, x, y, c); };
    const stall = (x, y, kind, name, sgn) => { building(x, y - 1, 3, 3, kind, name); const b = m.buildings[m.buildings.length - 1]; b.sign = sgn; solidFront(b); };

    // ------------------------------------------------ Azureport City, north-west (as before)
    rect(m, 1, 3, 38, 24, 'S'); zone(m, 1, 0, 38, 27, 'azureport');
    rect(m, 3, 4, 34, 16, 'L');
    building(4, 5, 6, 3, 'center', 'Poké Center'); building(12, 5, 5, 3, 'mart', 'Pokémart');
    stall(22, 6, 'store_sushi', 'Sushi Restaurant', 'SUSHI'); stall(26, 6, 'store_icecream', 'Ice Cream Parlor', 'ICE CREAM'); stall(30, 6, 'store_takoyaki', 'Takoyaki Bar', 'TAKOYAKI');
    for (const x of [23, 27, 31]) { set(m, x, 10, 'u'); set(m, x - 1, 10, 'q'); set(m, x + 1, 10, 'q'); }
    building(4, 12, 4, 3, 'house2', 'Harbor House'); building(10, 12, 4, 3, 'house3', 'Sailor House'); building(30, 13, 4, 3, 'house4', 'Garden Villa');
    put([[2, 4], [37, 4], [2, 19], [37, 19], [20, 14], [17, 18], [2, 24], [37, 24], [20, 24]], 'f', 'SL');
    set(m, 20, 9, 'o'); set(m, 16, 11, 'h'); set(m, 26, 15, 'h'); set(m, 36, 9, 'o');
    sign(19, 11, 'Azureport City. The harbor is south. Wailmer Bay is east. Seabreeze Village is down the coast.');
    // The harbor: piers out over the water below the city, boats moored beside them.
    rect(m, 1, 27, 38, 3, 'W');
    rect(m, 6, 20, 30, 2, '6'); for (const x of [8, 16, 24, 32]) rect(m, x, 22, 2, 7, '6');
    for (const x of [16, 24, 32]) { set(m, x - 1, 28, 'z'); set(m, x + 2, 28, 'z'); }

    // ------------------------------------------------ Wailmer Bay, north-east (as before, more palms)
    rect(m, 39, 3, 50, 13, 'S'); zone(m, 39, 0, 53, 16, 'wailmer_bay');
    rect(m, 36, 9, 4, 2, '6');
    rect(m, 42, 4, 44, 3, 'G'); scatter(m, 42, 4, 44, 3, 'F', 0.1, 141, ['G']);
    for (const [x, y, w, h] of [[45, 8, 6, 3], [58, 9, 7, 3], [72, 8, 6, 3], [82, 10, 5, 3]]) rect(m, x, y, w, h, 'R', ['S']);
    put([[41, 7], [53, 6], [66, 7], [79, 6], [88, 8], [50, 13], [76, 13], [44, 13], [62, 13], [84, 13], [57, 12], [69, 12]], 'f');
    put([[47, 4], [60, 4], [73, 4], [86, 4]], 'E', 'GF');
    sign(44, 12, 'Wailmer Bay. Watch for Wailmer leaping offshore!');

    // ------------------------------------------------ the coast down the west side: Azureport to Seabreeze
    rect(m, 1, 30, 16, 19, 'S'); zone(m, 1, 27, 17, 22, 'seabreeze');
    rect(m, 8, 27, 2, 22, '6');                                      // the boardwalk along the coast
    put([[2, 31], [14, 30], [3, 34], [13, 36], [2, 40], [14, 42], [4, 45], [12, 47], [15, 33], [2, 46]], 'f');
    put([[5, 31], [12, 39], [4, 43], [15, 45]], 'E');
    rect(m, 11, 31, 4, 3, 'R', ['S']); rect(m, 2, 37, 4, 3, 'R', ['S']);

    // ------------------------------------------------ Seabreeze Village, south-west: the way in from the south
    rect(m, 1, 49, 30, 23, 'S'); zone(m, 1, 49, 31, 23, 'seabreeze');
    rect(m, 18, 64, 2, 8, '6'); rect(m, 8, 49, 2, 4, '6'); rect(m, 8, 53, 12, 2, '6'); rect(m, 18, 53, 2, 11, '6');
    // The entrance from Moonlit Shore (Verdant Valley) at the bottom.
    m.warps.push({ x: 18, y: 71, to: 'valley', tx: 14, ty: 1, dir: 'down' }, { x: 19, y: 71, to: 'valley', tx: 15, ty: 1, dir: 'down' });
    building(3, 50, 4, 3, 'house', 'Fisher House'); building(11, 56, 4, 3, 'house2', 'Net House'); building(3, 60, 4, 3, 'house3', 'Old Boathouse');
    stall(22, 51, 'store_fish', 'Fish Market', 'FRESH FISH'); stall(26, 51, 'store_squid', 'Grilled Squid', 'SQUID');
    for (const x of [23, 27]) { set(m, x, 55, 'u'); set(m, x - 1, 55, 'q'); set(m, x + 1, 55, 'q'); }
    rect(m, 6, 65, 9, 4, 'R', ['S']);
    // Its docks out to the sea (east), boats beside them.
    rect(m, 31, 58, 10, 2, '6'); rect(m, 39, 54, 2, 4, '6'); set(m, 38, 55, 'z'); set(m, 41, 56, 'z'); set(m, 35, 61, 'z');
    put([[2, 55], [28, 49], [2, 68], [29, 66], [15, 69], [24, 69], [9, 63], [29, 58], [13, 50], [22, 66]], 'f');
    put([[6, 57], [27, 62], [14, 60], [3, 66]], 'E');
    sign(20, 67, 'Seabreeze Village. Azureport City is up the boardwalk to the north.');
    sign(10, 49, 'North: the coast boardwalk to Azureport City.');

    // ------------------------------------------------ Moonlit Island with Crystal Reef round it (south-east)
    ellipse(m, 76, 56, 13, 12, 'S'); zone(m, 56, 36, 36, 36, 'moonlit');
    // Crystal Reef: shallow water you can wade, coral all over, wrapping the island's west and north shores.
    for (let y = 38; y < 70; y++) for (let x = 50; x < 92; x++) {
      if (at(x, y) !== 'W') continue;
      const dx = (x - 76) / 19, dy = (y - 56) / 17;
      if (dx * dx + dy * dy <= 1 && (x < 72 || y < 50)) { set(m, x, y, 'a'); m.z[y][x] = 'crystal_reef'; }
    }
    scatter(m, 50, 38, 42, 34, 'I', 0.08, 151, ['a']);
    rect(m, 66, 39, 8, 7, 'a', ['I']);                              // a clear way from the pier to the island
    set(m, 72, 42, 'a');
    ellipse(m, 80, 61, 6, 5, 'M'); ellipse(m, 68, 50, 3, 2, 'M');
    rect(m, 70, 53, 6, 4, 'T', ['S']); rect(m, 82, 50, 5, 4, 'T', ['S']); rect(m, 72, 62, 4, 4, 'T', ['S']);
    rect(m, 70, 16, 2, 24, 'Q');                                    // the long pier from Wailmer Bay
    building(86, 54, 2, 3, 'lighthouse', 'Moonlit Lighthouse'); solidFront(m.buildings[m.buildings.length - 1]);
    put([[64, 56], [87, 61], [76, 45], [66, 60], [84, 47], [70, 66], [80, 67], [63, 52], [74, 48]], 'f');
    put([[78, 52], [68, 58], [84, 57]], 'E');
    sign(74, 46, 'Moonlit Island. On calm nights, something huge stirs out at sea.');
    sign(69, 44, 'Crystal Reef. Shallow water: wade in, mind the coral.');

    // People of the coast.
    npc('joy', 7, 9, 'joy', 'down', ['Welcome to the Azureport Poké Center! Shall I heal your Pokémon?'], { action: 'heal' });
    npc('clerk', 14, 9, 'clerk', 'down', ['Welcome! Net Balls and Dive Balls sell fast by the sea.'], { action: 'shop' });
    npc('chef', 24, 9, 'villager1', 'down', ['Fresh sushi, caught this morning in Wailmer Bay!']);
    npc('seafisher', 21, 58, 'fisher', 'right', ['Welcome to Seabreeze! Up the boardwalk is Azureport City.', 'The reef round Moonlit Island glows at night.']);
    npc('diver', 72, 42, 'marina', 'down', ['The reef moved? No, silly: it has always hugged the island!', 'Wild Pokémon hide in the sand and the shallows all along this coast.']);
    return m;
  }


  // ------------------------------------------------------------------ Region 3, six times bigger (release 16g)
  // The owner's plan (22 Nov 2026). The coast is entered from its south edge, so it grows north and east: Azureport City
  // and Seabreeze Village with the boardwalk between them (everything west of x 42, built by `coastOld` above) move as a
  // block down by COAST_SHIFT into a coast of 210 × 150 (was 92 × 72), and saved positions there move with them
  // (src/wild.rs `move_to_big_coast`). Wailmer Bay is a long beach east of Azureport; Moonlit Island, with Crystal Reef
  // wrapped round it, sits out in the south-east sea at the end of a long pier. New: Sunset Dunes (north of the city),
  // the Palm Jungle (north-east) and the Tide Pools (rocky shore at the bay's east end). Kept for the secret places still
  // to come (release 16i): the dunes' north-west corner, the jungle's north-east corner.
  const COAST_SHIFT = 78;
  function azure() {
    const old = coastOld();
    const m = grid(210, 150, 'W');
    m.id = 'azure'; m.name = 'Azure Coast';
    const DY = COAST_SHIFT, keptX = 42;
    for (let y = 0; y < old.h; y++) for (let x = 0; x < keptX; x++) { m.t[y + DY][x] = old.t[y][x]; m.z[y + DY][x] = old.z[y][x]; }
    const mv = (p) => [p[0], p[1] + DY];
    for (const b of old.buildings) if (b.x < keptX) m.buildings.push(Object.assign({}, b, { y: b.y + DY, door: b.door[0] < 0 ? b.door : mv(b.door) }));
    for (const w of old.warps) if (w.x < keptX) m.warps.push(Object.assign({}, w, { y: w.y + DY }));
    for (const n of old.npcs) if (n.x < keptX) m.npcs.push(Object.assign({}, n, { y: n.y + DY }));
    for (const s of old.signs) if (s.x < keptX) m.signs.push(Object.assign({}, s, { y: s.y + DY }));
    const at = (x, y) => (inb(m, x, y) ? m.t[y][x] : '');
    const npc = (id, x, y, look, dir, lines, opts = {}) => m.npcs.push(Object.assign({ id, x, y, look, dir, lines }, opts));
    const sign = (x, y, text) => { set(m, x, y, 'Y'); m.signs.push({ x, y, text }); };
    const building = (x, y, w, h, kind, name) => { rect(m, x, y, w, h, 'H'); const dx = x + Math.floor(w / 2); set(m, dx, y + h - 1, 'O'); m.buildings.push({ x, y, w, h, kind, name, door: [dx, y + h - 1] }); return m.buildings[m.buildings.length - 1]; };
    // A boardwalk: over water and reef it is a pier, on land planks.
    const walk = (pts) => { for (let k = 1; k < pts.length; k++) { const [x0, y0] = pts[k - 1], [x1, y1] = pts[k]; let x = x0, y = y0; const sx = Math.sign(x1 - x0), sy = Math.sign(y1 - y0); for (;;) { for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) if (inb(m, x + i, y + j)) set(m, x + i, y + j, 'WaIR'.includes(at(x + i, y + j)) ? 'Q' : '6'); if (x === x1 && y === y1) break; if (x !== x1) x += sx; else y += sy; } } };
    const land = (x0, y0, w, h, id, c, seed, edge = 'f') => { rect(m, x0, y0, w, h, c); zone(m, x0, y0, w, h, id); const r = rand(seed); for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) { const d = Math.min(x - x0, y - y0, x0 + w - 1 - x, y0 + h - 1 - y); if (d < 2 && r() < (2 - d) / 3.5) m.t[y][x] = edge; } };

    // ---------------------------------------------------------------- the land north of the sea: a belt of trees
    rect(m, 0, 0, 210, 76, 'E');
    // ---------------------------------------------------------------- Sunset Dunes (new): north of Azureport
    land(2, 2, 88, 72, 'dunes', 'S', 301, 'E');
    for (let i = 0, r = rand(302); i < 16; i++) blob(m, 6 + r() * 80, 6 + r() * 64, 3 + r() * 6, 2 + r() * 3, 'G', 3020 + i, ['S'], 0.35);   // grassy hollows
    patches(m, 2, 2, 88, 72, 14, 303);
    for (let i = 0, r = rand(304); i < 8; i++) blob(m, 8 + r() * 76, 8 + r() * 60, 2 + r() * 3, 1.5 + r() * 2, 'M', 3040 + i, ['S', 'G'], 0.35); // rock outcrops
    scatter(m, 2, 2, 88, 72, 'K', 0.015, 305, ['S']); scatter(m, 2, 2, 88, 72, 'f', 0.012, 306, ['S']);
    blob(m, 46, 36, 4, 3, 'W', 307, ['S', 'G', 'T'], 0.2);                 // an oasis
    for (let y = 30; y < 43; y++) for (let x = 38; x < 56; x++) if (at(x, y) === 'S' && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => at(x + a, y + b) === 'W')) set(m, x, y, (x + y) % 3 ? 'R' : 'f');
    rect(m, 2, 2, 14, 13, 'E'); zone(m, 2, 2, 14, 13, '');                  // kept for a secret place (release 16i)
    walk([[20, 81], [20, 60], [46, 60], [46, 44]]);                         // from Azureport's north side up through the dunes
    walk([[46, 60], [80, 60], [80, 40], [92, 40]]);
    rect(m, 18, 76, 4, 5, '6');                                             // out of the city's north edge
    sign(22, 74, 'Sunset Dunes.');

    // ---------------------------------------------------------------- the Palm Jungle (new): north-east
    land(94, 2, 114, 72, 'palm_jungle', 'G', 311, 'E');
    scatter(m, 94, 2, 114, 72, 'E', 0.3, 312, ['G']); scatter(m, 94, 2, 114, 72, 'f', 0.06, 313, ['G']);
    for (let i = 0, r = rand(314); i < 14; i++) { const x = 98 + Math.floor(r() * 100), y = 6 + Math.floor(r() * 60), w = 5 + Math.floor(r() * 5), h = 4 + Math.floor(r() * 4); rect(m, x, y, w, h, 'G'); blob(m, x + w / 2, y + h / 2, w / 2 - 0.4, h / 2 - 0.4, 'T', 3140 + i, ['G'], 0.3); }
    blob(m, 150, 30, 6, 4, 'W', 315, ['G', 'E', 'f', 'T'], 0.25);          // a jungle pool
    rect(m, 190, 2, 17, 16, 'E'); zone(m, 190, 2, 17, 16, '');              // kept for a secret place (release 16i)
    walk([[92, 40], [120, 40], [120, 14], [170, 14], [170, 50], [140, 50], [140, 66]]);
    walk([[120, 40], [120, 66]]);
    sign(96, 39, 'The Palm Jungle.');

    // ---------------------------------------------------------------- Wailmer Bay (6×): the long beach east of Azureport
    land(40, 76, 112, 36, 'wailmer_bay', 'S', 321, 'f');
    rect(m, 42, 77, 106, 4, 'G'); scatter(m, 42, 77, 106, 4, 'F', 0.08, 322, ['G']);
    for (let i = 0, r = rand(323); i < 18; i++) blob(m, 46 + r() * 100, 85 + r() * 20, 3 + r() * 4, 1.2 + r() * 1.5, 'R', 3230 + i, ['S'], 0.3);
    scatter(m, 40, 76, 112, 34, 'f', 0.025, 324, ['S']);
    for (let x = 40; x < 152; x++) { const edge = Math.round(107.5 + 2 * Math.sin(x / 7) + Math.sin(x / 3.3)); for (let y = edge; y < 112; y++) if ('SRf'.includes(at(x, y))) set(m, x, y, 'W'); } // a shoreline that wanders
    walk([[38, 87], [140, 87]]);                                            // the beach boardwalk, on from Azureport's
    walk([[120, 66], [120, 87]]); walk([[140, 66], [140, 87]]);
    rect(m, 36, 87, 6, 2, '6');
    sign(44, 86, 'Wailmer Bay. Watch for Wailmer leaping offshore!');

    // ---------------------------------------------------------------- Seaside Lane (release 17f): four beach houses for sale
    // The owner (22 Nov 2026): "region 3 and up should have house for sale as well". On the bay's grass above the beach
    // boardwalk, east of Azureport: each a house, a deck yard inside a low wooden fence, a path down to the sand.
    m.houses = [];
    const plot = (id, x0, y0, w, kind, name) => {
      const hx = x0 + 1, hw = w - 2, door = hx + Math.floor(hw / 2);
      const b = building(hx, y0, hw, 3, kind, name); b.house = id;
      set(m, x0, y0 + 1, 'f'); set(m, x0 + w - 1, y0 + 1, 'f');
      rect(m, x0, y0 + 3, 1, 4, 'X'); rect(m, x0 + w - 1, y0 + 3, 1, 4, 'X'); rect(m, x0, y0 + 6, w, 1, 'X');
      rect(m, x0 + 1, y0 + 3, w - 2, 3, 'd');
      rect(m, door, y0 + 3, 1, 4, '6');
      const yard = [];
      for (let y = y0 + 3; y < y0 + 6; y++) for (let x = x0 + 1; x < x0 + w - 1; x++) if (x !== door) yard.push([x, y]);
      m.houses.push({ id, name, kind, x: hx, y: y0, w: hw, door: [door, y0 + 2], gate: [door, y0 + 6], yard, mailbox: [door + 1, y0 + 6] });
    };
    rect(m, 46, 77, 40, 8, 'S');
    plot(13, 46, 77, 9, 'beach1', 'Beach Cottage'); plot(14, 56, 77, 9, 'beach2', "Surfer's Shack");
    plot(15, 66, 77, 9, 'beach3', 'Coral House'); plot(16, 76, 77, 9, 'beach4', 'Lighthouse View');
    sign(87, 84, 'Seaside Lane. Beach houses for sale.');

    // ---------------------------------------------------------------- the Tide Pools (new): rocky shore at the bay's end
    land(154, 76, 54, 34, 'tide_pools', 'S', 331, 'M');
    for (let i = 0, r = rand(332); i < 12; i++) blob(m, 156 + r() * 48, 80 + r() * 26, 2 + r() * 3, 1.5 + r() * 2, 'M', 3320 + i, ['S'], 0.35);
    for (let i = 0, r = rand(333); i < 18; i++) blob(m, 156 + r() * 48, 80 + r() * 26, 1.2 + r() * 2.2, 1 + r() * 1.5, 'W', 3330 + i, ['S'], 0.3);
    for (let y = 76; y < 110; y++) for (let x = 152; x < 208; x++) if (at(x, y) === 'S' && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => at(x + a, y + b) === 'W') && (x + y) % 3 === 0) set(m, x, y, 'R');
    scatter(m, 152, 76, 56, 34, 'f', 0.02, 334, ['S']);
    walk([[140, 87], [160, 87], [160, 100], [190, 100]]);
    sign(154, 86, 'The Tide Pools. Look under the rocks!');

    // ---------------------------------------------------------------- Moonlit Island with Crystal Reef round it (6×)
    blob(m, 170, 131, 38, 20, 'S', 341, ['W'], 0.15); zone(m, 132, 111, 78, 39, 'moonlit');
    for (let y = 104; y < 150; y++) for (let x = 100; x < 210; x++) {
      if (at(x, y) !== 'W') continue;
      const dx = (x - 170) / 66, dy = (y - 131) / 40;
      if (dx * dx + dy * dy <= 1 && !(x > 196 && y > 128)) { set(m, x, y, 'a'); m.z[y][x] = 'crystal_reef'; }
    }
    scatter(m, 100, 104, 110, 46, 'I', 0.05, 342, ['a']);
    for (let i = 0, r = rand(343); i < 6; i++) blob(m, 146 + r() * 52, 120 + r() * 22, 2 + r() * 4, 1.5 + r() * 2, 'M', 3430 + i, ['S'], 0.3);
    for (let i = 0, r = rand(344); i < 14; i++) blob(m, 146 + r() * 52, 120 + r() * 24, 2 + r() * 3, 1.5 + r() * 1.5, 'T', 3440 + i, ['S'], 0.3); // tall grass on the island
    for (let y = 111; y < 150; y++) for (let x = 132; x < 210; x++) if ('SGTM'.includes(at(x, y))) m.z[y][x] = 'moonlit';
    scatter(m, 140, 114, 66, 34, 'f', 0.025, 345, ['S']); scatter(m, 140, 114, 66, 34, 'E', 0.015, 346, ['S']);
    walk([[128, 87], [128, 128], [140, 128]]);                              // the long pier from the bay, over the reef
    for (let y = 104; y < 132; y++) for (let x = 126; x < 146; x++) if (at(x, y) === 'I' && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => at(x + a, y + b) === 'Q')) set(m, x, y, 'a');
    const lh = building(196, 128, 2, 3, 'lighthouse', 'Moonlit Lighthouse'); set(m, lh.door[0], lh.door[1], 'H'); lh.door = [-1, -1];
    sign(142, 127, 'Moonlit Island. On calm nights, something huge stirs out at sea.');
    sign(130, 112, 'Crystal Reef. Shallow water: wade in, mind the coral.');
    npc('diver', 130, 116, 'marina', 'down', ['The reef hugs the whole island. Wade in, but mind the coral!', 'Wild Pokémon hide in the sand and the shallows all along this coast.']);
    npc('keeper', 194, 132, 'elder', 'left', ['The lighthouse has been dark for years. Nobody remembers why.']);

    // ---------------------------------------------------------------- people of the new places
    npc('sandwalker', 44, 58, 'hiker', 'right', ['Sunset Dunes stretch all the way to the jungle. Ground Pokémon dig in the sand.', 'There is an oasis in the middle. Water Pokémon find it, somehow.']);
    set(m, 122, 38, 'G'); npc('explorer', 122, 38, 'brock', 'down', ['The Palm Jungle is thick. Stay on the boardwalk if you lose your way.']);
    set(m, 162, 99, 'S'); npc('poolkid', 162, 99, 'villager1', 'up', ['I found a Binacle under that rock! The tide pools are full of them.']);

    // ---------------------------------------------------------------- the edges
    for (let x = 0; x < m.w; x++) { if (at(x, 0) !== 'W') m.t[0][x] = 'E'; }
    for (let y = 0; y < 76; y++) { m.t[y][0] = 'E'; m.t[y][m.w - 1] = 'E'; }
    return m;
  }


  // ------------------------------------------------------------------ Region 4: the Frostveil Tundra (release 20a)
  // The owner, 23 Nov 2026: "begin creating the Region 4 - Frostveil Tundra. Environment: Snowy villages, frozen lakes,
  // ice caves and glaciers. It is as big as the first 3 regions with equivalent locations." 180 × 150, entered from the
  // south through Frostbite Pass, which climbs out of the Emberfall Highlands' Ash Steppe (Trainer Level 30).
  //   Snowcrest Town         the town: Poké Center, Pokémart, log cabins, a lit fir in the square (south middle)
  //   Whitepine Snowfield    open snow, frosted grass and lone pines round the town (south-west)
  //   Pinehollow Village     a village of cabins round a frozen pond, four tied Pokémon (west)
  //   Shiverwood Taiga       thick snowy forest (north-west)
  //   Mirrorice Lake         a great frozen lake: ice you walk on, holes of open water, frozen reeds (middle)
  //   Howling Steppe         windswept tundra, rocks and frosted grass (south-east)
  //   Everfrost Glacier      ice floor between ice cliffs, crevasses and ice crystals; Rimefang Cave's mouth (north-east)
  //   Aurora Ridge           the high ridge under the northern lights (north middle)
  //   Rimefang Cave          an ice cave (map `rimefang`)
  // Kept for the region's secret places still to come: the taiga's north-west corner, the glacier's north-east corner,
  // the steppe's south-east corner. The ground is the other regions' tiles, drawn snowy on this map (static/wild.js,
  // static/wild-regions.js): G snow, F snow with frost, T frosted tall grass, S ice, R frozen reeds, P a trodden path,
  // L town cobbles, M ice cliffs, K snowy boulders, E snowy pines, '<' the town's fir with lights.
  function frostveil() {
    const m = grid(180, 150, 'E');
    m.id = 'frostveil'; m.name = 'Frostveil Tundra'; m.snowy = true;
    const at = (x, y) => (inb(m, x, y) ? m.t[y][x] : '');
    const npc = (id, x, y, look, dir, lines, opts = {}) => { if (!WALK.has(at(x, y))) set(m, x, y, 'G'); m.npcs.push(Object.assign({ id, x, y, look, dir, lines }, opts)); };
    const sign = (x, y, text) => { set(m, x, y, 'Y'); m.signs.push({ x, y, text }); };
    const building = (x, y, w, h, kind, name) => { rect(m, x, y, w, h, 'H'); const dx = x + Math.floor(w / 2); set(m, dx, y + h - 1, 'O'); const b = { x, y, w, h, kind, name, door: [dx, y + h - 1] }; m.buildings.push(b); return b; };
    const shut = (b) => { set(m, b.door[0], b.door[1], 'H'); b.door = [-1, -1]; };
    // Snowcrest Town (release 20e; the owner: "Improve Snowcrest town. It isnt as neatly arranged as region 1"): laid out
    // like Pinewood: a low fence all round with a gate where each road comes in, a strip of garden inside it, the town
    // cobbled within. The top row faces south onto its pavement: Poké Center, Pokémart, the Inn and the Cable Car
    // Station; the bottom row: Lumber Lodge, the Hot Cocoa stall, Ski Rental, the Ice Carver's and the Furrier. In the
    // middle the square: the lit fir, benches, lamps and snowmen set out evenly; west of it a skating rink, east a
    // garden of little pines.
    const snowcrestTown = () => {
      const X0 = 70, Y0 = 108, W0 = 44, H0 = 32;
      for (let y = Y0; y < Y0 + H0; y++) for (let x = X0; x < X0 + W0; x++) { m.t[y][x] = 'G'; m.z[y][x] = 'snowcrest'; }
      m.buildings = m.buildings.filter((bd) => bd.x + bd.w <= X0 || bd.x >= X0 + W0 || bd.y + bd.h <= Y0 || bd.y >= Y0 + H0 || bd.house);
      m.npcs = m.npcs.filter((n) => n.x < X0 || n.x >= X0 + W0 || n.y < Y0 || n.y >= Y0 + H0);
      m.signs = m.signs.filter((n) => n.x < X0 || n.x >= X0 + W0 || n.y < Y0 || n.y >= Y0 + H0);
      rect(m, X0, Y0, W0, 1, 'X'); rect(m, X0, Y0 + H0 - 1, W0, 1, 'X'); rect(m, X0, Y0, 1, H0, 'X'); rect(m, X0 + W0 - 1, Y0, 1, H0, 'X');
      rect(m, 72, 110, 40, 28, 'L');
      rect(m, 88, Y0, 4, 2, 'L'); rect(m, 88, Y0 + H0 - 2, 4, 2, 'L'); rect(m, X0, 122, 2, 4, 'L'); rect(m, X0 + W0 - 2, 122, 2, 4, 'L'); // the four gates
      for (let y = 111; y <= 136; y += 3) if (y < 121 || y > 126) { set(m, 71, y, 'E'); set(m, 112, y, 'E'); }
      for (let x = 74; x <= 110; x += 4) if (x < 86 || x > 93) { set(m, x, 109, 'E'); set(m, x, 138, 'E'); }
      // The top row.
      building(73, 111, 6, 3, 'center', 'Poké Center'); building(80, 111, 5, 3, 'mart', 'Pokémart');
      building(95, 111, 5, 3, 'house2', 'Snowcrest Inn'); shut(m.buildings[m.buildings.length - 1]);
      const st = building(102, 110, 8, 4, 'cablestation', 'Cable Car Station');
      m.warps.push({ x: st.door[0], y: st.door[1], to: 'cable_snowcrest', tx: 6, ty: 17, dir: 'up' });
      // The bottom row.
      building(73, 131, 5, 3, 'house3', 'Lumber Lodge'); shut(m.buildings[m.buildings.length - 1]);
      const cocoa = building(80, 131, 3, 3, 'store_cocoa', 'Hot Cocoa'); cocoa.sign = 'HOT COCOA'; shut(cocoa);
      const ski = building(95, 131, 5, 3, 'store_ski', 'Ski Rental'); ski.sign = 'SKI RENTAL'; shut(ski);
      building(101, 131, 5, 3, 'house4', 'Ice Carver House'); shut(m.buildings[m.buildings.length - 1]);
      building(107, 131, 4, 3, 'house', 'Furrier'); shut(m.buildings[m.buildings.length - 1]);
      set(m, 80, 135, 'q'); set(m, 81, 135, 'j'); set(m, 82, 135, 'q');
      // The square.
      set(m, 89, 122, '<');
      for (const [x, y] of [[86, 119], [93, 119], [86, 125], [93, 125]]) set(m, x, y, 'q');
      for (const [x, y] of [[84, 117], [95, 117], [84, 128], [95, 128], [78, 115], [101, 115], [78, 129], [101, 129]]) set(m, x, y, 'l');
      for (const [x, y] of [[85, 120], [94, 120], [85, 124], [94, 124]]) set(m, x, y, '*');
      // West: the skating rink, fenced, open on its east side.
      rect(m, 74, 117, 8, 10, 'X'); rect(m, 75, 118, 6, 8, 'S'); rect(m, 81, 120, 1, 4, 'S');
      // East (release 20f, the owner: "Add more shops matching the region vibe"): a knitwear shop and an outdoor-gear shop
      // facing the square, a little garden of pines below them.
      const knit = building(98, 117, 5, 3, 'store_knits', 'Knit And Knot'); knit.sign = 'KNITS'; shut(knit);
      const gear = building(104, 117, 5, 3, 'store_gear', 'Outdoor Gear'); gear.sign = 'GEAR'; shut(gear);
      rect(m, 98, 121, 11, 6, 'G'); for (const x of [99, 103, 107]) { set(m, x, 122, 'E'); set(m, x, 125, 'E'); }
      for (const [x, y] of [[101, 123], [105, 124], [101, 126]]) set(m, x, y, 'F');
      // Its people and their Pokémon, dressed for the cold (release 20c).
      npc('joy', 76, 115, 'joywinter', 'down', ['Welcome to the Snowcrest Poké Center! Shall I heal your Pokémon?', 'Blissey knitted our scarves this winter. Isn\u2019t she clever?'], { action: 'heal' });
      m.npcs.push({ id: 'snowblissey', x: 77, y: 115, mon: 242, dir: 'down', lines: ['Blissey hums a happy tune. Its scarf is a little lopsided.'], wear: { scarf: '#f07aa8', muffs: '#ffffff' } });
      npc('clerk', 82, 115, 'clerkwinter', 'down', ['Welcome! Warm up a little before you go back out there.'], { action: 'shop' });
      m.npcs.push({ id: 'snowdelibird', x: 83, y: 115, mon: 225, dir: 'down', lines: ['Delibird is guarding the shop\u2019s delivery sack.'], wear: { hat: '#e0393b', band: '#ffffff' } });
      npc('innkeeper', 97, 115, 'caroler', 'down', ['The Snowcrest Inn has the warmest fire in the north. Travellers come all the way from the Emberfall Highlands.']);
      npc('cableboy', 104, 115, 'skier', 'down', ['The cable car goes all the way up to Aurora Summit! Climb the stairs inside to the platform.']);
      npc('cocoavendor', 81, 134, 'clerkwinter', 'down', ['Hot cocoa! Marshmallows on top, for you and your Pokémon!']);
      npc('skirental', 97, 134, 'boarder', 'down', ['Skis, boards, poles, goggles. Everything for the snowfield!']);
      npc('skiinstructor', 99, 128, 'skier', 'left', ['First time on skis? Bend your knees and lean forward!', 'The best snow is on Whitepine Snowfield, west of town.']);
      npc('skaterf', 77, 121, 'skater', 'right', ['Round and round the rink! The lake is bigger, but the rink is smoother.']);
      npc('snowkid2', 87, 128, 'snowkid', 'up', ['I helped build all four snowmen! Well, Snorunt helped.']);
      m.npcs.push({ id: 'snowsnorunt', x: 88, y: 128, mon: 361, dir: 'left', lines: ['Snorunt is very proud of the snowmen.'], wear: { scarf: '#3a6fd1' } });
      m.npcs.push({ id: 'snowcubchoo', x: 103, y: 124, mon: 613, dir: 'left', lines: ['Cubchoo sniffles happily in its little beanie.'], wear: { hat: '#3fa05a', band: '#ffffff' } });
      m.npcs.push({ id: 'snowsnom', x: 91, y: 128, mon: 872, dir: 'right', lines: ['Snom nibbles at the frost on the lamppost.'], wear: { scarf: '#ffd34d' } });
      sign(87, 114, 'Snowcrest Town. North: Mirrorice Lake. West: Whitepine Snowfield. East: Howling Steppe. South: Frostbite Pass. The cable car goes up to Aurora Summit.');
    };
    // Hoshiyuki Village (release 20f; the owner: "The other end of the cable car is also a town but smaller and more
    // cultural. Japanese winter theme there"): on Aurora Summit round the cable car's top station. A red torii at the
    // way in, a stone lane with lanterns, the shrine with its offering box and rope, an onsen steaming among rocks behind
    // a bamboo fence, a red bridge over a frozen pond, snow-laden plum trees, old houses, and small shops: ramen, dango,
    // a tea house and souvenirs; a small Poké Center.
    const hoshiyukiVillage = () => {
      const X0 = 78, Y0 = 5, W0 = 36, H0 = 24;
      for (let y = Y0; y < Y0 + H0; y++) for (let x = X0; x < X0 + W0; x++) { m.t[y][x] = 'G'; m.z[y][x] = 'hoshiyuki'; }
      for (let x = X0; x < X0 + W0; x++) { set(m, x, Y0, 'E'); if (x % 3) set(m, x, Y0 + 1, 'E'); }
      for (let y = Y0; y < Y0 + H0; y++) { set(m, X0, y, 'E'); set(m, X0 + W0 - 1, y, 'E'); }
      rect(m, 80, 24, 32, 2, 'L');                                                             // the lane
      rect(m, 98, 26, 2, 3, 'L'); rect(m, 87, 10, 2, 14, 'L'); rect(m, 106, 15, 2, 9, 'L');
      for (const x of [81, 86, 91, 95, 102, 106, 111]) set(m, x, 26, ',');                     // stone lanterns along the lane
      const shrine = building(82, 6, 9, 4, 'shrine', 'Hoshiyuki Shrine'); shut(shrine);
      for (const [x, y] of [[84, 10], [89, 10]]) set(m, x, y, ',');
      // The onsen.
      rect(m, 102, 7, 9, 7, 'X'); rect(m, 103, 8, 7, 5, 'K'); blob(m, 106, 10, 3, 2, '5', 591, ['K']); set(m, 106, 13, 'L'); set(m, 106, 14, 'L');
      // A frozen pond with a red bridge.
      blob(m, 93, 16, 4, 2.5, 'S', 592, ['G']); rect(m, 91, 16, 5, 1, 'Q');
      for (const [x, y] of [[90, 13], [97, 14], [81, 18], [110, 19]]) set(m, x, y, 'y');      // plum trees under snow
      // Houses and shops along the lane.
      building(80, 20, 3, 3, 'home2', 'Old House'); shut(m.buildings[m.buildings.length - 1]);
      const shops = [[83, 'store_ramen', 'Ramen Shop', 'RAMEN'], [89, 'store_dango', 'Dango Stand', 'DANGO'], [102, 'store_tea', 'Tea House', 'TEA'], [108, 'store_souvenir', 'Souvenirs', 'GIFTS']];
      for (const [x, kind, name, sg] of shops) { const b2 = building(x, 20, 4, 3, kind, name); b2.sign = sg; shut(b2); }
      building(80, 13, 5, 3, 'center', 'Poké Center');
      npc('joy', 83, 16, 'joywinter', 'down', ['Welcome to the Hoshiyuki Poké Center! It\u2019s small, but the tea is warm.'], { action: 'heal' });
      npc('miko', 88, 11, 'miko', 'down', ['Welcome to Hoshiyuki Shrine. People climb all this way to ring the bell for a lucky year.', 'The stars fall here first, they say. That\u2019s where the village got its name.']);
      m.npcs.push({ id: 'shrineninetales', x: 85, y: 11, mon: 38, dir: 'right', lines: ['Ninetales sits by the shrine, still as a statue.'], wear: { scarf: '#c0392b' } });
      npc('onsenkeeper', 107, 15, 'elder', 'down', ['The onsen is fed by the mountain itself. Hot all winter long!']);
      npc('ramenchef', 84, 23, 'vendor2', 'down', ['Miso ramen, best on the mountain! The broth simmers all night.']);
      npc('teaservant', 103, 23, 'miko', 'down', ['Hojicha or matcha? Both warm you right through.']);
      m.npcs.push({ id: 'summitfroslass', x: 96, y: 13, mon: 478, dir: 'left', lines: ['Froslass glides over the frozen pond without a sound.'], wear: { scarf: '#ffffff' } });
      npc('villagekid', 93, 26, 'snowkid', 'right', ['Did you ride up on the cable car? I go up and down all day!']);
      sign(97, 27, 'Hoshiyuki Village, on Aurora Summit. Shrine, onsen and tea above the clouds.');
    };
    // The cable car's line (release 20e): from the station in Snowcrest up to the station on Aurora Summit, the cable on
    // pylons across the tundra (`m.cable`; static/wild.js draws it and the gondola).
    const cableLine = () => {
      const sm = building(95, 19, 7, 4, 'cablestation', 'Aurora Summit Station');
      set(m, sm.door[0], sm.door[1], 'O');
      path(m, [[98, 23], [98, 30]], 'P', 2);
      m.warps.push({ x: sm.door[0], y: sm.door[1], to: 'cable_summit', tx: 6, ty: 17, dir: 'up' });
      const A = [106, 109.5], B = [98.5, 18.5], pylons = [];
      const n = Math.round(Math.hypot(B[0] - A[0], B[1] - A[1]) / 15);
      for (let i = 1; i < n; i++) {
        const x = Math.round(A[0] + (B[0] - A[0]) * (i / n)), y = Math.round(A[1] + (B[1] - A[1]) * (i / n));
        if ('GTFSRK'.includes(m.t[y][x]) && !m.z[y][x].startsWith('snowcrest')) set(m, x, y, '|');
        pylons.push([x, y]);
      }
      m.cable = { a: A, b: B, pylons, stations: ['cable_snowcrest', 'cable_summit'] };
    };
    const land = (x0, y0, w, h, id, c, seed, depth = 3) => { rect(m, x0, y0, w, h, c); zone(m, x0, y0, w, h, id); const r = rand(seed); for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) { const d = Math.min(x - x0, y - y0, x0 + w - 1 - x, y0 + h - 1 - y); if (d < depth && r() < (depth - d) / (depth + 1.5)) m.t[y][x] = 'E'; } };

    // ---------------------------------------------------------------- Shiverwood Taiga (north-west): thick snowy forest
    land(4, 4, 56, 56, 'shiverwood', 'G', 501);
    scatter(m, 4, 4, 56, 56, 'E', 0.32, 502, ['G']);
    for (let i = 0, r = rand(503); i < 12; i++) { const x = 8 + Math.floor(r() * 46), y = 8 + Math.floor(r() * 46), w = 4 + Math.floor(r() * 5), h = 3 + Math.floor(r() * 4); rect(m, x, y, w, h, 'G'); blob(m, x + w / 2, y + h / 2, w / 2, h / 2, 'T', 5030 + i, ['G'], 0.3); }
    scatter(m, 4, 4, 56, 56, 'F', 0.03, 504, ['G']);
    rect(m, 4, 4, 13, 11, 'E'); zone(m, 4, 4, 13, 11, '');                 // kept for a secret place
    sign(34, 57, 'Shiverwood Taiga. Stay on the trail: the snow hides the way.');

    // ---------------------------------------------------------------- Aurora Ridge (north middle): the high ridge
    land(62, 4, 54, 46, 'aurora_ridge', 'G', 511);
    for (let i = 0, r = rand(512); i < 9; i++) blob(m, 66 + r() * 46, 8 + r() * 36, 2 + r() * 4, 1.5 + r() * 2.5, 'M', 5120 + i, ['G'], 0.35);
    patches(m, 62, 4, 54, 46, 12, 513);
    scatter(m, 62, 4, 54, 46, 'E', 0.04, 514, ['G']); scatter(m, 62, 4, 54, 46, 'K', 0.02, 515, ['G']);
    sign(90, 47, 'Aurora Ridge. On clear nights the sky dances green and violet.');

    // ---------------------------------------------------------------- Everfrost Glacier (north-east): ice and cliffs
    land(120, 4, 56, 84, 'everfrost', 'S', 521, 2);
    for (let i = 0, r = rand(522); i < 14; i++) blob(m, 124 + r() * 48, 8 + r() * 76, 2 + r() * 5, 1.5 + r() * 3, 'M', 5220 + i, ['S'], 0.4);       // ice cliffs
    for (let i = 0, r = rand(523); i < 8; i++) blob(m, 126 + r() * 44, 10 + r() * 72, 1.5 + r() * 3, 0.8 + r() * 1.2, 'W', 5230 + i, ['S'], 0.4); // crevasses
    for (let i = 0, r = rand(524); i < 10; i++) blob(m, 124 + r() * 48, 8 + r() * 76, 2 + r() * 3, 1.5 + r() * 2, 'T', 5240 + i, ['S'], 0.3);
    scatter(m, 120, 4, 56, 84, '~', 0.03, 525, ['S']); scatter(m, 120, 4, 56, 84, 'K', 0.015, 526, ['S']);
    rect(m, 162, 4, 14, 12, 'E'); zone(m, 162, 4, 14, 12, '');              // kept for a secret place
    // Rimefang Cave's mouth, in a cliff of blue ice.
    rect(m, 144, 26, 9, 4, 'M'); set(m, 148, 29, 'N'); rect(m, 147, 30, 3, 2, 'S');
    m.warps.push({ x: 148, y: 29, to: 'rimefang', tx: 20, ty: 27, dir: 'up', area: 'rimefang' });
    sign(146, 31, 'Rimefang Cave. Its walls are ice older than the town.');
    sign(124, 86, 'Everfrost Glacier. Mind the crevasses!');

    // ---------------------------------------------------------------- Mirrorice Lake (middle): the great frozen lake
    land(62, 52, 54, 52, 'mirrorice', 'G', 531);
    blob(m, 89, 77, 21, 19, 'S', 532, ['G', 'E'], 0.18);                   // the ice
    for (let i = 0, r = rand(533); i < 7; i++) blob(m, 74 + r() * 30, 64 + r() * 26, 1.5 + r() * 2.5, 1 + r() * 2, 'W', 5330 + i, ['S'], 0.35); // holes of open water
    for (let y = 52; y < 104; y++) for (let x = 62; x < 116; x++) if (at(x, y) === 'G' && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => at(x + a, y + b) === 'S') && (x * 3 + y) % 3) set(m, x, y, 'R');
    patches(m, 62, 52, 54, 52, 6, 534);
    sign(88, 101, 'Mirrorice Lake. The ice holds, mostly. Keep away from the dark water.');

    // ---------------------------------------------------------------- Pinehollow Village (west): cabins round a frozen pond
    land(8, 62, 44, 30, 'pinehollow', 'G', 541, 2);
    blob(m, 28, 76, 5, 3, 'S', 542, ['G']);                                // the frozen pond
    building(12, 65, 5, 3, 'house', 'Woodcutter Cabin'); building(19, 65, 5, 3, 'house2', 'Hunter Lodge');
    const bakery = building(20, 84, 4, 3, 'store_bakery', 'Bakery'); bakery.sign = 'BAKERY'; shut(bakery); // release 20f
    building(36, 66, 5, 3, 'house3', 'Old Cabin'); building(13, 83, 5, 3, 'house4', 'Snowbound House'); building(38, 82, 5, 3, 'house2', 'Tea House');
    for (const [x, y] of [[23, 72], [33, 72], [23, 81], [33, 81]]) set(m, x, y, 'l');
    scatter(m, 8, 62, 44, 30, 'F', 0.05, 543, ['G']);
    sign(27, 89, 'Pinehollow Village. Warm cocoa at the Tea House!');

    // ---------------------------------------------------------------- Whitepine Snowfield (south-west): open snow
    land(6, 94, 62, 52, 'whitepine', 'G', 551);
    patches(m, 6, 94, 62, 52, 14, 552);
    scatter(m, 6, 94, 62, 52, 'E', 0.05, 553, ['G']); scatter(m, 6, 94, 62, 52, 'K', 0.02, 554, ['G']); scatter(m, 6, 94, 62, 52, 'F', 0.04, 555, ['G']);
    sign(66, 122, 'Whitepine Snowfield.');

    // ---------------------------------------------------------------- Howling Steppe (south-east): windswept tundra
    land(118, 92, 58, 54, 'howling_steppe', 'G', 561);
    patches(m, 118, 92, 58, 54, 13, 562, 'T', [3, 8, 2, 4]);
    for (let i = 0, r = rand(563); i < 8; i++) blob(m, 122 + r() * 50, 96 + r() * 46, 2 + r() * 3, 1.5 + r() * 2, 'M', 5630 + i, ['G', 'T'], 0.35);
    scatter(m, 118, 92, 58, 54, 'K', 0.04, 564, ['G']);
    rect(m, 163, 133, 13, 13, 'E'); zone(m, 163, 133, 13, 13, '');           // kept for a secret place
    sign(120, 120, 'Howling Steppe. The wind never stops here.');

    // ---------------------------------------------------------------- Snowcrest Town (south middle): see `snowcrestTown`
    rect(m, 70, 108, 44, 32, 'G'); zone(m, 70, 108, 44, 32, 'snowcrest');

    // ---------------------------------------------------------------- Chalet Row (release 20c): four chalets for sale
    // The owner, 23 Nov 2026: "Make sure region 4 has house that can be bought as well." West of Snowcrest, above the
    // trail to the snowfield: each a chalet, a snowy yard in a low fence, a path down to the trail.
    m.houses = [];
    const plot = (id, x0, y0, w, kind, name) => {
      rect(m, x0, y0 - 1, w, 11, 'G');
      const hx = x0 + 1, hw = w - 2, door = hx + Math.floor(hw / 2);
      const b = building(hx, y0, hw, 3, kind, name); b.house = id;
      set(m, x0, y0 + 1, 'E'); set(m, x0 + w - 1, y0 + 1, 'E');
      rect(m, x0, y0 + 3, 1, 4, 'X'); rect(m, x0 + w - 1, y0 + 3, 1, 4, 'X'); rect(m, x0, y0 + 6, w, 1, 'X');
      rect(m, door, y0 + 3, 1, 7, 'P');
      const yard = [];
      for (let y = y0 + 3; y < y0 + 6; y++) for (let x = x0 + 1; x < x0 + w - 1; x++) if (x !== door) yard.push([x, y]);
      m.houses.push({ id, name, kind, x: hx, y: y0, w: hw, door: [door, y0 + 2], gate: [door, y0 + 6], yard, mailbox: [door + 1, y0 + 6] });
    };
    plot(17, 20, 113, 9, 'chalet1', 'Snowdrift Chalet'); plot(18, 30, 113, 9, 'chalet2', 'Ski Lodge');
    plot(19, 44, 113, 9, 'chalet3', 'Frostpine Cabin'); plot(20, 54, 113, 9, 'chalet4', 'Aurora Chalet');
    sign(64, 121, 'Chalet Row. Chalets for sale.');

    // ---------------------------------------------------------------- Frostbite Pass (south): the way in
    rect(m, 86, 140, 8, 10, 'M'); rect(m, 88, 139, 4, 11, 'P');
    m.warps.push({ x: 89, y: 149, to: 'emberfall', tx: 169, ty: 1, dir: 'down' }, { x: 90, y: 149, to: 'emberfall', tx: 170, ty: 1, dir: 'down' });
    sign(92, 141, 'Frostbite Pass. North: Snowcrest Town. South: the Emberfall Highlands.');

    // ---------------------------------------------------------------- a wilder tundra (release 20f)
    // The owner: "the map isnt as complicated as the other regions. Fix it." Two frozen rivers (open water down the
    // middle, the trails cross them on bridges), ice cliffs across the taiga and the snowfield with passes through,
    // frozen ponds with reeds, an igloo camp on the steppe, rock spires and a crevasse field on the glacier, and a
    // hidden clearing in the taiga behind a gap in the trees.
    const river = (pts) => { path(m, pts, 'W', 2); for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) if (m.t[y][x] === 'W' && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => at(x + a, y + b) === 'G' || at(x + a, y + b) === 'T')) { for (const [a, b] of [[1, 0], [-1, 0]]) if ((x + y) % 3 === 0 && at(x + a, y + b) === 'G') set(m, x + a, y + b, 'R'); } };
    river([[160, 60], [146, 70], [134, 82], [124, 92], [113, 96], [108, 92]]);            // from the glacier to the lake
    river([[68, 94], [58, 99], [46, 102], [32, 104], [18, 104], [5, 106]]);              // from the lake west to the edge
    for (const [x0, y0, x1, gaps] of [[5, 30, 57, [[18, 20], [42, 44]]], [8, 140, 66, [[24, 26], [50, 52]]]]) {
      for (let x = x0; x <= x1; x++) if (!gaps.some(([a, b]) => x >= a && x <= b) && 'GTFE'.includes(at(x, y0))) { set(m, x, y0, 'M'); if ((x * 3) % 5 === 0) set(m, x, y0 - 1, 'M'); }
    }
    for (const [cx, cy, rx, ry, seed] of [[22, 46, 4, 2.5, 581], [48, 14, 3, 2, 582], [140, 104, 5, 3, 583], [160, 125, 3.5, 2, 584], [36, 128, 3, 2, 585]]) {
      blob(m, cx, cy, rx, ry, 'S', seed, ['G', 'T', 'F', 'E']);
      for (let y = Math.floor(cy - ry - 1); y <= cy + ry + 1; y++) for (let x = Math.floor(cx - rx - 1); x <= cx + rx + 1; x++) if (at(x, y) === 'G' && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => at(x + a, y + b) === 'S') && (x + y) % 2) set(m, x, y, 'R');
    }
    for (const [x, y] of [[142, 128], [146, 130], [139, 132], [145, 134]]) { set(m, x, y, '&'); }        // the igloo camp
    set(m, 143, 131, 'K'); npc('iglooelder', 141, 130, 'woodsman', 'right', ['Our igloos keep warmer than any cabin. The steppe wind can\u2019t get in!']);
    scatter(m, 124, 40, 46, 40, '^', 0.012, 586, ['S']);                                   // ice spires
    for (let i = 0; i < 6; i++) rect(m, 150 + i * 3, 50 + (i % 2) * 3, 1, 4, 'W', ['S']);   // a crevasse field
    rect(m, 40, 6, 9, 7, 'E'); rect(m, 41, 7, 7, 5, 'G'); blob(m, 44, 9, 2.5, 1.5, 'T', 587, ['G']); set(m, 44, 13, 'g'); set(m, 44, 14, 'G'); zone(m, 40, 6, 9, 7, 'shiverwood'); // a hidden clearing

    // ---------------------------------------------------------------- the trails between the places
    trail(m, [[89, 139], [89, 108], [89, 104], [89, 96]]);                   // the pass, through the town, onto the lake
    trail(m, [[89, 60], [89, 50], [89, 30]]);                                // across the lake's north shore, up the ridge
    path(m, [[89, 96], [89, 60]], 'P', 2);                                   // across the ice
    trail(m, [[70, 123], [40, 123], [40, 100], [30, 100], [30, 92]]);        // west: the snowfield, up to Pinehollow
    trail(m, [[30, 62], [30, 40], [50, 40], [60, 40]]);                      // Pinehollow, north into the taiga
    trail(m, [[60, 40], [89, 40]]);                                          // the taiga to the ridge
    trail(m, [[113, 123], [150, 123], [150, 100]]);                          // east: the steppe
    trail(m, [[150, 100], [150, 88], [148, 60], [148, 32]]);                 // the steppe, up the glacier to Rimefang Cave
    trail(m, [[116, 40], [148, 40]]);                                        // the ridge to the glacier
    trail(m, [[89, 30], [116, 30], [116, 40]]);
    for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) if (m.t[y][x] === 'P' && !m.z[y][x]) m.z[y][x] = y > 104 ? 'whitepine' : y > 50 ? 'mirrorice' : 'aurora_ridge';
    // Keep the trails clear of cliffs and rocks.
    for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) if (m.t[y][x] === 'P') for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if ('MK~'.includes(at(x + a, y + b)) && !(y > 138 && x > 85 && x < 94)) set(m, x + a, y + b, m.z[y + b] && m.z[y + b][x + a] === 'everfrost' ? 'S' : 'G');

    // ---------------------------------------------------------------- the people out in the tundra
    npc('icefisher', 91, 72, 'fisher', 'left', ['Ice fishing on Mirrorice Lake! Water Pokémon bite at the holes.', 'Never step on the dark ice. That is where it is thin.']);
    npc('woodcutter', 26, 70, 'hiker', 'down', ['Pinehollow keeps its Pokémon close in winter. Wooloo make the best scarves.']);
    npc('glaciologist', 146, 46, 'elder', 'left', ['The glacier moves a step every year. Rimefang Cave was made by it, long ago.', 'Steel and Ice Pokémon live in the cave. Bring something warm!']);
    npc('steppewalker', 152, 118, 'hiker', 'down', ['The wind on the steppe can knock over a Wooloo!']);
    npc('stargazer2', 92, 34, 'elder', 'down', ['Come back at night. The lights over the ridge are worth the cold.']);
    snowcrestTown();
    hoshiyukiVillage();
    cableLine();
    // The edges: snowy pines all round.
    for (let x = 0; x < m.w; x++) { if (m.t[0][x] !== 'E') m.t[0][x] = 'E'; if (x < 86 || x > 93) m.t[m.h - 1][x] = 'E'; }
    for (let y = 0; y < m.h; y++) { m.t[y][0] = 'E'; m.t[y][m.w - 1] = 'E'; }
    return m;
  }
  // Rimefang Cave (release 20a): an ice cave under Everfrost Glacier, dark, its floor of rime and frozen gravel.
  // A cable car station (release 20e; the owner: "Trainers have to climb the cable car build first before riding"): the
  // hall on the ground with its attendant, a long stair up the middle, and the platform at the top where the gondola
  // docks (`m.dock`; the gondola is boarded there: src/wild/cable.rs).
  function cableStation(id, name, back, dest) {
    const m = grid(14, 19, 'Z');
    m.id = id; m.name = name; m.indoor = true; m.station = true;
    rect(m, 1, 13, 12, 5, 'w');                                   // the hall
    rect(m, 6, 4, 2, 9, 'Q');                                     // the stair, up the middle
    rect(m, 1, 1, 12, 3, 'L');                                    // the platform
    for (const [x, y] of [[1, 13], [12, 13], [1, 17], [12, 17]]) set(m, x, y, 'p');
    set(m, 2, 15, 'q'); set(m, 3, 15, 'q'); set(m, 10, 15, 'q'); set(m, 11, 15, 'q');
    set(m, 6, 18, 'e'); set(m, 7, 18, 'e');
    m.warps.push({ x: 6, y: 18, to: back[0], tx: back[1], ty: back[2], dir: 'down' }, { x: 7, y: 18, to: back[0], tx: back[1], ty: back[2], dir: 'down' });
    m.dock = [6.5, 1];
    m.npcs.push({ id: `${id}_attendant`, x: 4, y: 14, look: 'clerkwinter', dir: 'right', lines: [`The cable car to ${dest} leaves from the platform at the top of the stairs. Two trainers a ride. No wild Pokémon up there, just the view!`, 'The gondola waits a few seconds for a second rider, then off it goes.'] });
    m.npcs.push({ id: `${id}_gondola`, x: 7, y: 1, look: '', dir: 'down', lines: [], cable: true, hidden: true });
    m.npcs.push({ id: `${id}_guide`, x: 10, y: 2, look: 'skier', dir: 'left', lines: [`Ready? Step up to the gondola and press A to ride to ${dest}.`] });
    return m;
  }
  function rimefang() {
    const m = grid(40, 30, 'c');
    m.id = 'rimefang'; m.name = 'Rimefang Cave'; m.dark = true; m.icy = true;
    const dig = (x, y, w, h) => rect(m, x, y, w, h, 'C');
    dig(18, 22, 5, 6); dig(18, 15, 4, 8); dig(6, 15, 14, 4); dig(6, 4, 4, 12); dig(6, 3, 26, 3); dig(28, 3, 5, 14); dig(22, 11, 10, 3); dig(30, 16, 7, 8); dig(10, 8, 9, 3);
    rect(m, 11, 9, 3, 1, 'W'); rect(m, 31, 19, 3, 2, 'W');                     // frozen pools
    zone(m, 0, 0, 40, 30, 'rimefang');
    scatter(m, 0, 0, 40, 30, '~', 0.04, 571, ['C']); scatter(m, 0, 0, 40, 30, 'K', 0.04, 572, ['C']);
    for (const [x, y] of [[20, 27], [21, 27], [20, 23], [20, 17], [12, 16], [7, 10], [15, 4], [29, 6], [26, 12], [31, 14], [33, 18]]) if ('K~'.includes(m.t[y][x])) m.t[y][x] = 'C';
    set(m, 20, 28, 'U'); set(m, 21, 28, 'U');
    m.warps.push({ x: 20, y: 28, to: 'frostveil', tx: 148, ty: 30, dir: 'down' }, { x: 21, y: 28, to: 'frostveil', tx: 148, ty: 30, dir: 'down' });
    m.npcs.push({ id: 'icecaver', x: 8, y: 16, look: 'hiker', dir: 'right', lines: ['The deeper you go, the older the ice. Some say a Pokémon sleeps frozen at the bottom.'] });
    return m;
  }


  // ------------------------------------------------------------------ Region 5: Duskmire Marsh (release 21a)
  // The owner, 23 Nov 2026: "proceed with region 5 applying the previous info i provided with region 1 as always the
  // perfect model for everything. Region 5 - Duskmire Marsh. Environment: Swamps, abandoned houses, haunted forests,
  // foggy wetlands." 180 × 150, entered from its west edge by the road east out of the Frostveil Tundra's Howling Steppe
  // (Trainer Level 45).
  //   Murkhollow Town      the town, fenced like Pinewood: Poké Center, Pokémart, an apothecary, a candle maker, bait
  //                        and tackle, a tea room, antiques, the old clock tower in the square; houses for sale south
  //   Bogwater Village     stilt houses on boardwalks over the water, four tied Pokémon (north-west)
  //   Fogmire Wetlands     pools, reeds and mud under the fog (south-west)
  //   Witherwood           the haunted forest: dead trees close together, clearings, will-o'-wisps (north)
  //   Sunken Hamlet        an abandoned village half under water, its houses falling in (middle east)
  //   Peat Bog             mud flats, peat stacks, black pools (south)
  //   Lantern Fen          reeds and water lit by old lanterns on poles (south-east)
  //   Drowned Grove        a flooded forest, trees standing in the water (north-east)
  //   Mire Barrow          a crypt under a mound, dark (map `mirebarrow`)
  // Kept for the region's secret places: Witherwood's north-west corner, the grove's north-east corner, the fen's
  // south-east corner. The ground is the other regions' tiles drawn as marsh on this map (static/wild.js `MARSH`).
  function duskmire() {
    const m = grid(180, 150, 'E');
    m.id = 'duskmire'; m.name = 'Duskmire Marsh'; m.marsh = true;
    const at = (x, y) => (inb(m, x, y) ? m.t[y][x] : '');
    const npc = (id, x, y, look, dir, lines, opts = {}) => { if (!WALK.has(at(x, y))) set(m, x, y, 'G'); m.npcs.push(Object.assign({ id, x, y, look, dir, lines }, opts)); };
    const sign = (x, y, text) => { set(m, x, y, 'Y'); m.signs.push({ x, y, text }); };
    const building = (x, y, w, h, kind, name) => { rect(m, x, y, w, h, 'H'); const dx = x + Math.floor(w / 2); set(m, dx, y + h - 1, 'O'); const b = { x, y, w, h, kind, name, door: [dx, y + h - 1] }; m.buildings.push(b); return b; };
    const shut = (b) => { set(m, b.door[0], b.door[1], 'H'); b.door = [-1, -1]; return b; };
    const land = (x0, y0, w, h, id, c, seed, depth = 3) => { rect(m, x0, y0, w, h, c); zone(m, x0, y0, w, h, id); const r = rand(seed); for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) { const d = Math.min(x - x0, y - y0, x0 + w - 1 - x, y0 + h - 1 - y); if (d < depth && r() < (depth - d) / (depth + 1.5)) m.t[y][x] = 'E'; } };
    const pools = (x0, y0, w, h, n, seed, onto = ['G', 'T', 'S']) => { const r = rand(seed); for (let i = 0; i < n; i++) blob(m, x0 + 3 + r() * (w - 6), y0 + 3 + r() * (h - 6), 1.5 + r() * 4, 1 + r() * 2.5, 'W', seed * 13 + i, onto, 0.4); };
    const reeds = (x0, y0, w, h) => { for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) if (at(x, y) === 'G' && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => at(x + a, y + b) === 'W') && (x * 3 + y) % 3) set(m, x, y, 'R'); };

    // ---------------------------------------------------------------- Witherwood (north): the haunted forest
    land(40, 4, 62, 48, 'witherwood', 'G', 601);
    scatter(m, 40, 4, 62, 48, 'E', 0.3, 602, ['G']);
    for (let i = 0, r = rand(603); i < 12; i++) { const x = 44 + Math.floor(r() * 52), y = 8 + Math.floor(r() * 38), w = 4 + Math.floor(r() * 5), h = 3 + Math.floor(r() * 4); rect(m, x, y, w, h, 'G'); blob(m, x + w / 2, y + h / 2, w / 2, h / 2, 'T', 6030 + i, ['G'], 0.3); }
    scatter(m, 40, 4, 62, 48, 'F', 0.03, 604, ['G']);
    rect(m, 40, 4, 13, 11, 'E'); zone(m, 40, 4, 13, 11, '');                // kept for a secret place
    sign(70, 50, 'Witherwood. Stay on the path. Whatever whispers your name, do not answer.');

    // ---------------------------------------------------------------- Bogwater Village (north-west): stilts over water
    land(4, 4, 34, 38, 'bogwater', 'W', 611, 1);
    for (let i = 0, r = rand(612); i < 6; i++) blob(m, 8 + r() * 26, 8 + r() * 30, 2 + r() * 3, 1.5 + r() * 2, 'G', 6120 + i, ['W'], 0.35);
    rect(m, 8, 10, 26, 2, 'Q'); rect(m, 8, 24, 26, 2, 'Q'); rect(m, 20, 6, 2, 34, 'Q'); rect(m, 8, 10, 2, 16, 'Q'); rect(m, 32, 10, 2, 16, 'Q');
    for (const [x, y, kind, name] of [[10, 6, 'swamp1', 'Stilt House'], [24, 6, 'swamp2', 'Fisher Hut'], [10, 20, 'swamp3', 'Old Lodge'], [24, 20, 'swamp4', 'Net Mender'], [12, 27, 'swamp2', 'Reed Cottage'], [24, 27, 'swamp1', 'Boat House']]) shut(building(x, y, 5, 3, kind, name));
    reeds(4, 4, 34, 38);
    sign(22, 40, 'Bogwater Village. Mind the boardwalks: the water is deeper than it looks.');

    // ---------------------------------------------------------------- Fogmire Wetlands (south-west)
    land(2, 96, 60, 52, 'fogmire', 'G', 621);
    pools(2, 96, 60, 52, 22, 622);
    for (let i = 0, r = rand(623); i < 10; i++) blob(m, 6 + r() * 52, 100 + r() * 44, 2 + r() * 4, 1.5 + r() * 2, 'S', 6230 + i, ['G'], 0.35);
    patches(m, 2, 96, 60, 52, 10, 624);
    reeds(2, 96, 60, 52);
    scatter(m, 2, 96, 60, 52, 'E', 0.04, 625, ['G']);
    sign(40, 98, 'Fogmire Wetlands. On foggy mornings you can’t see your own feet.');

    // ---------------------------------------------------------------- Sunken Hamlet (middle east): abandoned, half drowned
    land(92, 56, 46, 40, 'sunken_hamlet', 'G', 631, 2);
    for (const [x, y] of [[96, 60], [104, 60], [112, 61], [122, 60], [97, 72], [116, 70], [126, 72], [101, 84], [112, 86], [124, 84]]) shut(building(x, y, 5, 3, 'ruin', 'Abandoned House'));
    pools(92, 56, 46, 40, 8, 632, ['G']); reeds(92, 56, 46, 40);
    patches(m, 92, 56, 46, 40, 7, 633);
    sign(98, 94, 'Sunken Hamlet. The river rose one spring and never went down. Nobody lives here now. Nobody living.');

    // ---------------------------------------------------------------- Peat Bog (south)
    land(64, 100, 58, 48, 'peatbog', 'S', 641);
    for (let i = 0, r = rand(642); i < 12; i++) blob(m, 68 + r() * 50, 104 + r() * 40, 2 + r() * 4, 1.5 + r() * 2.5, 'G', 6420 + i, ['S'], 0.35);
    pools(64, 100, 58, 48, 10, 643, ['S', 'G']);
    scatter(m, 64, 100, 58, 48, 'K', 0.03, 644, ['S', 'G']);
    patches(m, 64, 100, 58, 48, 8, 645);
    sign(92, 102, 'Peat Bog. The peat cutters left long ago. Their stacks are still drying.');

    // ---------------------------------------------------------------- Lantern Fen (south-east)
    land(124, 100, 54, 48, 'lanternfen', 'G', 651);
    pools(124, 100, 54, 48, 16, 652); reeds(124, 100, 54, 48);
    patches(m, 124, 100, 54, 48, 10, 653);
    for (let i = 0, r = rand(654); i < 26; i++) { const x = 126 + Math.floor(r() * 50), y = 102 + Math.floor(r() * 44); if (at(x, y) === 'G') set(m, x, y, ','); } // lanterns on poles
    rect(m, 165, 135, 13, 13, 'E'); zone(m, 165, 135, 13, 13, '');           // kept for a secret place
    sign(130, 102, 'Lantern Fen. Nobody remembers who lights the lanterns.');

    // ---------------------------------------------------------------- Drowned Grove (north-east): a flooded forest
    land(104, 4, 74, 50, 'drowned_grove', 'W', 661, 2);
    for (let i = 0, r = rand(662); i < 16; i++) blob(m, 108 + r() * 66, 8 + r() * 42, 2 + r() * 4, 1.5 + r() * 3, 'G', 6620 + i, ['W'], 0.35);
    scatter(m, 104, 4, 74, 50, 'E', 0.12, 663, ['G']); scatter(m, 104, 4, 74, 50, 'E', 0.05, 664, ['W']); // trees standing in the water
    reeds(104, 4, 74, 50); patches(m, 104, 4, 74, 50, 6, 665);
    rect(m, 165, 4, 13, 12, 'E'); zone(m, 165, 4, 13, 12, '');               // kept for a secret place
    sign(110, 52, 'Drowned Grove. The trees still stand, though the ground is long gone.');

    // ---------------------------------------------------------------- Mire Barrow's mound (east of the hamlet)
    rect(m, 142, 66, 12, 9, 'M'); blob(m, 148, 70, 6, 4, 'M', 671, null, 0.2); set(m, 148, 74, 'N'); rect(m, 147, 75, 3, 2, 'G');
    m.warps.push({ x: 148, y: 74, to: 'mirebarrow', tx: 20, ty: 27, dir: 'up', area: 'mirebarrow' });
    sign(150, 76, 'Mire Barrow. Something old is buried here.');

    // ---------------------------------------------------------------- the trails
    rect(m, 0, 73, 8, 2, 'P');
    trail(m, [[2, 73], [40, 73]]);                                           // the way in, to the town's west gate
    trail(m, [[62, 55], [62, 40], [70, 40], [70, 20]]);                       // north into Witherwood
    trail(m, [[70, 30], [36, 30], [21, 30]]);                                 // west to Bogwater's boardwalks
    trail(m, [[84, 70], [100, 70], [100, 78], [134, 78], [148, 78], [148, 76]]); // east through the hamlet to the barrow
    trail(m, [[118, 78], [118, 54], [118, 30]]);                              // north into the grove
    trail(m, [[118, 30], [150, 30], [150, 12], [170, 12]]); trail(m, [[118, 42], [140, 42], [160, 46], [172, 46]]); trail(m, [[118, 20], [106, 20]]); trail(m, [[150, 30], [150, 46]]); // boardwalks across the flooded grove
    trail(m, [[62, 86], [62, 100], [92, 100], [92, 124]]);                    // south to the peat bog
    trail(m, [[92, 124], [140, 124], [140, 110]]);                            // east to the fen
    trail(m, [[50, 86], [50, 96], [30, 110]]);                                // south-west into the wetlands
    for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) if (m.t[y][x] === 'P' && !m.z[y][x]) m.z[y][x] = y > 96 ? 'fogmire' : x > 88 ? 'sunken_hamlet' : 'witherwood';
    m.warps.push({ x: 0, y: 73, to: 'frostveil', tx: 178, ty: 115, dir: 'left' }, { x: 0, y: 74, to: 'frostveil', tx: 178, ty: 116, dir: 'left' });

    // ---------------------------------------------------------------- Murkhollow Town (laid out like Pinewood)
    const X0 = 40, Y0 = 55, W0 = 45, H0 = 32;
    for (let y = Y0; y < Y0 + H0; y++) for (let x = X0; x < X0 + W0; x++) { m.t[y][x] = 'G'; m.z[y][x] = 'murkhollow'; }
    rect(m, X0, Y0, W0, 1, 'X'); rect(m, X0, Y0 + H0 - 1, W0, 1, 'X'); rect(m, X0, Y0, 1, H0, 'X'); rect(m, X0 + W0 - 1, Y0, 1, H0, 'X');
    rect(m, 42, 57, 41, 28, 'L');
    rect(m, 61, Y0, 3, 2, 'L'); rect(m, 61, Y0 + H0 - 2, 3, 2, 'L'); rect(m, X0, 72, 2, 3, 'L'); rect(m, X0 + W0 - 2, 69, 2, 3, 'L'); rect(m, 49, Y0 + H0 - 2, 3, 2, 'L');
    for (let y = 58; y <= 84; y += 3) if (y < 70 || y > 75) { set(m, 41, y, 'E'); set(m, 83, y, 'E'); }
    building(43, 58, 6, 3, 'center', 'Poké Center'); building(50, 58, 5, 3, 'mart', 'Pokémart');
    const shops = [[56, 'store_potions', 'Apothecary', 'POTIONS'], [66, 'store_candles', 'Candle Maker', 'CANDLES'], [72, 'store_bait', 'Bait And Tackle', 'BAIT']];
    for (const [x, kind, name, sg] of shops) { const b = building(x, 58, 5, 3, kind, name); b.sign = sg; shut(b); }
    const tower = building(78, 56, 4, 5, 'clocktower', 'Clock Tower'); shut(tower);
    for (const [x, kind, name, sg] of [[44, 'store_tea', 'Tea Room', 'TEA'], [56, 'store_antiques', 'Antiques', 'ANTIQUES']]) { const b = building(x, 80, 5, 3, kind, name); b.sign = sg; shut(b); }
    for (const [x, kind, name] of [[67, 'swamp3', 'Old Manor'], [74, 'swamp1', 'Mayor’s House']]) shut(building(x, 80, 5, 3, kind, name));
    // The square: an old stone well, benches, lamps.
    set(m, 62, 70, '~'); for (const [x, y] of [[59, 68], [65, 68], [59, 72], [65, 72]]) set(m, x, y, 'q');
    for (const [x, y] of [[57, 66], [67, 66], [57, 74], [67, 74], [48, 63], [76, 63], [48, 77], [76, 77]]) set(m, x, y, 'l');
    npc('joy', 46, 62, 'joy', 'down', ['Welcome to the Murkhollow Poké Center! The fog never lifts, but the lights stay on in here.'], { action: 'heal' });
    m.npcs.push({ id: 'murkchansey', x: 47, y: 62, mon: 113, dir: 'down', lines: ['Chansey offers you a warm egg-shaped smile.'] });
    npc('clerk', 52, 62, 'clerk', 'down', ['Welcome! Repels sell fast here. Very fast.'], { action: 'shop' });
    npc('apothecary', 58, 62, 'elder', 'down', ['Antidotes, Full Heals, and a tea for bad dreams. The marsh gives both.']);
    npc('candlemaker', 68, 62, 'villager2', 'down', ['Every house keeps a candle in the window. For the travellers. And for the others.']);
    npc('angler', 74, 62, 'fisher', 'down', ['Bait and tackle! The fish in the fen glow at night. Don’t eat those.']);
    npc('clockkeeper', 79, 62, 'hiker', 'left', ['The clock stopped at midnight a hundred years ago. Some nights you can still hear it chime.']);
    npc('teaservant', 46, 78, 'villager1', 'down', ['Swamp-mint tea! Settles the nerves.']);
    m.npcs.push({ id: 'murkgengar', x: 64, y: 76, mon: 94, dir: 'left', lines: ['Gengar grins at you from the shadow of the well.'] });
    sign(60, 64, 'Murkhollow Town. North: Witherwood. East: Sunken Hamlet. South: Peat Bog. South-west: Fogmire Wetlands.');

    // ---------------------------------------------------------------- Willow Row: four houses for sale, south of town
    m.houses = [];
    const plot = (id, x0, y0, w, kind, name) => {
      rect(m, x0, y0 - 1, w, 11, 'G');
      const hx = x0 + 1, hw = w - 2, door = hx + Math.floor(hw / 2);
      const b = building(hx, y0, hw, 3, kind, name); b.house = id;
      set(m, x0, y0 + 1, 'E'); set(m, x0 + w - 1, y0 + 1, 'E');
      rect(m, x0, y0 + 3, 1, 4, 'X'); rect(m, x0 + w - 1, y0 + 3, 1, 4, 'X'); rect(m, x0, y0 + 6, w, 1, 'X');
      rect(m, door, y0 + 3, 1, 4, 'P');
      const yard = [];
      for (let y = y0 + 3; y < y0 + 6; y++) for (let x = x0 + 1; x < x0 + w - 1; x++) if (x !== door) yard.push([x, y]);
      m.houses.push({ id, name, kind, x: hx, y: y0, w: hw, door: [door, y0 + 2], gate: [door, y0 + 6], yard, mailbox: [door + 1, y0 + 6] });
    };
    rect(m, 40, 87, 45, 1, 'P');
    plot(21, 52, 89, 9, 'swamphome1', 'Willow House'); plot(22, 62, 89, 9, 'swamphome2', 'Moss Cottage');
    plot(23, 72, 89, 9, 'swamphome3', 'Lantern House'); plot(24, 30, 89, 9, 'swamphome4', 'Heron Hall');
    rect(m, 30, 86, 22, 2, 'P');
    rect(m, 28, 99, 57, 2, 'P');                                            // the lane below the houses
    sign(45, 88, 'Willow Row. Houses for sale.');

    // ---------------------------------------------------------------- the people out in the marsh
    npc('bogfisher', 22, 12, 'fisher', 'down', ['I fish from the boardwalk. Anything that bites, I let go. Anything that bites back, I run from.']);
    npc('ghosthunter', 70, 36, 'hiker', 'down', ['I came to Witherwood to find ghosts. I’ve heard plenty. Haven’t seen one. Yet.']);
    npc('peatcutter', 94, 112, 'woodsman', 'right', ['Peat burns slow and warm. Good for the long foggy nights.']);
    npc('fenwalker', 138, 120, 'elder', 'left', ['Follow the lanterns, they say. But nobody says where they lead.']);
    npc('hamletghost', 110, 76, 'villager2', 'down', ['This was my house... I think. I can’t quite remember leaving.']);
    // The edges: dead trees all round.
    for (let x = 0; x < m.w; x++) { m.t[0][x] = 'E'; m.t[m.h - 1][x] = 'E'; }
    for (let y = 0; y < m.h; y++) { if (y < 72 || y > 75) m.t[y][0] = 'E'; m.t[y][m.w - 1] = 'E'; }
    return m;
  }
  // Mire Barrow (release 21a): a crypt under a mound in the marsh, dark; stone passages, coffin niches, still water.
  function mirebarrow() {
    const m = grid(40, 30, 'c');
    m.id = 'mirebarrow'; m.name = 'Mire Barrow'; m.dark = true;
    const dig = (x, y, w, h) => rect(m, x, y, w, h, 'C');
    dig(18, 22, 5, 6); dig(18, 14, 4, 9); dig(8, 14, 12, 4); dig(8, 4, 4, 11); dig(8, 3, 22, 3); dig(26, 3, 5, 13); dig(20, 10, 9, 3); dig(29, 15, 7, 9); dig(12, 8, 6, 3);
    rect(m, 31, 19, 3, 2, 'W'); rect(m, 13, 9, 2, 1, 'W');
    zone(m, 0, 0, 40, 30, 'mirebarrow');
    scatter(m, 0, 0, 40, 30, 'K', 0.05, 681, ['C']);
    for (const [x, y] of [[20, 27], [21, 27], [20, 22], [20, 16], [12, 15], [9, 9], [15, 4], [27, 6], [24, 11], [30, 14], [32, 18]]) if (m.t[y][x] === 'K') m.t[y][x] = 'C';
    set(m, 20, 28, 'U'); set(m, 21, 28, 'U');
    m.warps.push({ x: 20, y: 28, to: 'duskmire', tx: 148, ty: 75, dir: 'down' }, { x: 21, y: 28, to: 'duskmire', tx: 148, ty: 75, dir: 'down' });
    m.npcs.push({ id: 'barrowscholar', x: 9, y: 15, look: 'elder', dir: 'right', lines: ['The barrow is older than the marsh. Whoever was laid here was laid with their Pokémon.'] });
    return m;
  }


  // ------------------------------------------------------------------ Region 6: Voltaris City (release 22a)
  // The owner, 23 Nov 2026: "Region 6 - Voltaris City. Environment: Modern city, laboratories, power plants, underground
  // subway. Modern city part - make sure that there are variety of moving cars showing up in random and appears from a
  // logical starting point and ends at a certain point. Modern cafes shops malls modern versions of pokemon center, mart
  // etc. house for sale appears to be modern as well." 180 × 150, entered from its west edge by the road east out of
  // Duskmire Marsh (Trainer Level 60). Avenues run north-south and streets east-west, two lanes each with pavements;
  // cars come in at the city's edges, keep to their lane and leave at the far edge (static/wild.js `traffic`).
  //   Downtown (town)       a glass Poké Center and Pokémart, cafés, bubble tea, electronics, a boutique, the mall,
  //                         office towers, a hotel, the subway's entrance, a plaza with a fountain
  //   Voltaris Heights      modern houses for sale, south-west of downtown
  //   Circuit Park          the city park: lawns, trees, a pond, long grass (south middle)
  //   Voltaris Labs         a campus of laboratories (north-west)
  //   Skyline Rooftops      roof gardens above the north quarter, up an escalator (north middle)
  //   Gigawatt Plant        cooling towers, turbine halls, pylons (north-east)
  //   Ironport Docks        piers, cranes and containers on the bay (south-east)
  //   Rustbelt Yard         the scrapyard (south-west)
  //   Underline Subway      the tunnels under the city (map `underline`)
  function voltaris() {
    const m = grid(180, 150, 'G');
    m.id = 'voltaris'; m.name = 'Voltaris City'; m.city = true;
    const at = (x, y) => (inb(m, x, y) ? m.t[y][x] : '');
    const npc = (id, x, y, look, dir, lines, opts = {}) => { if (!WALK.has(at(x, y))) set(m, x, y, 'L'); m.npcs.push(Object.assign({ id, x, y, look, dir, lines }, opts)); };
    const sign = (x, y, text) => { set(m, x, y, 'Y'); m.signs.push({ x, y, text }); };
    const building = (x, y, w, h, kind, name) => { rect(m, x, y, w, h, 'H'); const dx = x + Math.floor(w / 2); set(m, dx, y + h - 1, 'O'); const b = { x, y, w, h, kind, name, door: [dx, y + h - 1] }; m.buildings.push(b); return b; };
    const shut = (b) => { set(m, b.door[0], b.door[1], 'H'); b.door = [-1, -1]; return b; };
    // A building that only shows (the city's offices, shops and homes: release 25a), with its sign and what it's like.
    const block = (x, y, w, h, kind, name, opts = {}) => Object.assign(shut(building(x, y, w, h, kind, name)), opts);
    const area = (x0, y0, w, h, id, c = 'G') => { rect(m, x0, y0, w, h, c); zone(m, x0, y0, w, h, id); };
    // Release 25a (the owner, 23 Nov 2026: "Completely improve the overall visual design, building structures, road
    // traffic, and environment of Voltaris City ... a dense and bustling urban core occupying approximately 50% of the
    // map and a beautiful California-inspired beachfront occupying the entire eastern edge"): three avenues and Beach
    // Boulevard run north-south, three streets east-west; the streets end at the boulevard (the beach is beyond it).
    const AV = [34, 74, 114], BLVD = 156, ST = [32, 76, 120];
    m.roadGrid = { av: [...AV, BLVD], st: ST, blvd: BLVD };
    // ---------------------------------------------------------------- districts
    area(0, 0, 180, 150, 'voltaris', 'L');
    area(2, 2, 32, 30, 'voltaris_labs'); area(2, 34, 32, 42, 'voltaris_labs');
    area(76, 2, 38, 13, 'skyline', 'L');   // (release 45: the roof garden is the top of A3; downtown below it)
    area(116, 2, 37, 30, 'gigawatt_plant'); area(116, 34, 19, 14, 'gigawatt_plant');
    area(76, 78, 38, 42, 'circuit_park');
    area(116, 122, 34, 16, 'ironport');
    area(2, 122, 32, 26, 'rustbelt', 'S');   // (release 45: D1 only; D2 is the park's)
    area(76, 122, 38, 26, 'circuit_park');
    // ---------------------------------------------------------------- roads and pavements
    for (const x of [...AV, BLVD]) rect(m, x, 0, 2, 150, 'A');
    for (const y of ST) rect(m, 0, y, BLVD + 2, 2, 'A');
    rect(m, 36, 54, 78, 2, 'A'); rect(m, 74, 54, 2, 2, 'A');   // release 45: the secondary road through B2 and B3
    rect(m, 36, 24, 38, 2, 'A');                                // release 45: A2's side street, in front of its hotel row
    for (let y = 0; y < 150; y++) for (let x = 0; x < 180; x++) if (at(x, y) !== 'A' && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => at(x + a, y + b) === 'A')) { set(m, x, y, 'L'); }
    for (const [x, y] of [[36, 54], [72, 54], [76, 54], [112, 54], [36, 24], [72, 24]]) rect(m, x, y, 2, 2, 'J');   // release 45: the side streets' crossings (their turns in, plain to see)
    for (const x of [...AV, BLVD]) for (const y of ST) { rect(m, x, y - 1, 2, 1, 'J'); rect(m, x, y + 2, 2, 1, 'J'); rect(m, x - 1, y, 1, 2, 'J'); if (x !== BLVD) rect(m, x + 2, y, 1, 2, 'J'); }
    for (const x of [...AV, BLVD]) for (let y = 0; y < 150; y++) for (const xx of [x, x + 1]) if (!ST.some((s2) => y >= s2 && y <= s2 + 1)) m.z[y][xx] = 'voltaris';
    for (const y of ST) for (let x = 0; x <= BLVD + 1; x++) for (const yy of [y, y + 1]) m.z[yy][x] = 'voltaris';
    // The roads' lanes, as a network for the traffic (static/wild.js `traffic`): each avenue down its west lane and up
    // its east one; each street east on its south lane and west on its north one. Cars turn at the junctions and leave
    // only where a road leaves the map (never onto sand or water).
    m.junctions = [...AV, BLVD].flatMap((x) => ST.map((y) => [x, y]));
    m.lanes = [];
    for (const x of [...AV, BLVD]) { m.lanes.push({ dir: 'down', x, from: [x, -1], to: [x, 150] }); m.lanes.push({ dir: 'up', x: x + 1, from: [x + 1, 150], to: [x + 1, -1] }); }
    for (const y of ST) { m.lanes.push({ dir: 'right', y: y + 1, from: [-1, y + 1], to: [BLVD, y + 1], end: true }); m.lanes.push({ dir: 'left', y, from: [BLVD + 1, y], to: [-1, y], start: true }); }
    // ---------------------------------------------------------------- downtown (as before: the plaza, the mall)
    // Release 45 (the owner, 27 Nov 2026: "A1 and B1: the square, houses for sale"): the Poké Center, the Pokémart and the
    // rest of the square are made in B1, where the town plan lays them out round its park (TOWN_PLANS).
    building(4, 36, 7, 4, 'centermodern', 'Poké Center'); building(13, 36, 6, 4, 'martmodern', 'Pokémart');
    for (const [x, kind, name, sg] of [[52, 'store_cafe', 'Volt Café', 'CAFE'], [57, 'store_bubbletea', 'Bubble Tea', 'BOBA'], [62, 'store_tech', 'Gadget Hub', 'TECH'], [67, 'store_fashion', 'Boutique', 'FASHION']]) { const b = building(x, 37, 5, 3, kind, name); b.sign = sg; shut(b); }
    shut(building(37, 64, 22, 7, 'mall', 'Voltaris Mall')).sign = 'VOLTARIS MALL';
    shut(building(61, 62, 6, 9, 'tower', 'Office Tower')); shut(building(68, 62, 5, 9, 'tower2', 'Office Tower'));
    // Release 25a: the plaza's corners: a condo with a café downstairs, a bank tower.
    block(37, 44, 5, 9, 'condo', 'Plaza Condominium', { shop: 'CAFE', tint: '#c98b5a', floors: 12 });
    block(67, 40, 5, 10, 'sky', 'First Voltaris Bank', { sign: 'BANK', tint: '#3a5a7a', floors: 16 });
    shut(building(77, 36, 6, 9, 'tower', 'Hotel Voltaris')); shut(building(84, 36, 5, 9, 'tower2', 'Office Tower'));
    shut(building(90, 36, 6, 9, 'tower', 'Office Tower')); shut(building(97, 37, 5, 3, 'store_cafe', 'Espresso Bar')).sign = 'CAFE';
    // (release 46, the owner: "there is a very small establishment there that reads voltaris central ... Remove it and fill the
    // gap with grasses": the second subway entrance gone; the Underline is entered from the one by the harbour)
    const sub2 = building(138, 108, 5, 3, 'subway', 'Subway Station'); m.warps.push({ x: sub2.door[0], y: sub2.door[1], to: 'underline', tx: 55, ty: 4, dir: 'down' });
    shut(building(77, 62, 12, 9, 'tower', 'Voltaris Tower'));
    // Release 24c: the city's own Training Center.
    const gym2 = building(26, 46, 6, 7, 'trainmodern', 'Voltaris Training Center');   // (release 45: in the square, B1)
    m.warps.push({ x: gym2.door[0], y: gym2.door[1], to: 'training_volt', tx: 10, ty: 13, dir: 'up' });
    for (const [x, kind, name, sg] of [[99, 'store_tech', 'Pokégear Store', 'TECH'], [105, 'store_bubbletea', 'Smoothie Bar', 'JUICE']]) shut(building(x, 68, 5, 3, kind, name)).sign = sg;
    // Release 25a: the east blocks of downtown filled in: a hotel tower over the subway, fast food and a 24-hour store
    // beside a condo, offices behind the gym.
    block(109, 35, 4, 10, 'sky', 'Meridian Tower', { tint: '#4a6a8a', floors: 18 });
    block(99, 58, 5, 3, 'fastfood', 'Pikaburger', { sign: 'BURGER' });
    block(105, 58, 5, 3, 'conv', 'Volt Mart 24', { sign: '24/7' });   // (release 45: off the side street)
    block(100, 60, 6, 6, 'condo', 'Riverside Condominium', { shop: 'BAKERY', tint: '#9a7ab0', floors: 9 });
    block(108, 59, 4, 7, 'office', 'Circuit Offices', { tint: '#6a7a8a', floors: 10 });
    npc('joy', 7, 42, 'joy', 'down', ['Welcome to the Voltaris Pokémon Center! Our machines heal a whole team in seconds.'], { action: 'heal' });
    npc('clerk', 16, 42, 'clerk', 'down', ['Welcome to Pokémart Voltaris! Twenty-four hours, seven days.'], { action: 'shop' });
    npc('barista', 54, 45, 'vendor1', 'down', ['Oran-berry latte? It’s the city’s favourite.']);
    npc('commuter', 80, 58, 'trainerm', 'left', ['Watch the traffic! Cross at the stripes.', 'The subway gets you under the whole city. Mind the Pokémon in the tunnels.']);
    npc('shopper', 50, 60, 'shopper1', 'up', ['The mall has everything. I came for one thing and left with nine.']);
    npc('burgerfan', 101, 59, 'villager1', 'up', ['Pikaburger’s lightning fries! They actually tingle.']);
    sign(56, 58, 'Voltaris City. Downtown. North: Skyline Rooftops. South: Circuit Park. East: the Business District and Beach Boulevard. West: the city square.');
    // ---------------------------------------------------------------- Northside (north of downtown, release 25a)
    // Condos and towers along the top, a row of shops facing the street, a little park between them.
    block(37, 3, 6, 9, 'condo', 'Northside Lofts', { shop: 'CAFE', tint: '#c8906a', floors: 10 });
    block(45, 3, 6, 9, 'condo', 'Maple Court', { shop: 'BAKERY', tint: '#8aa0c0', floors: 9 });
    block(53, 3, 5, 10, 'office', 'Northside Clinic', { sign: 'CLINIC', tint: '#e8e8ec', floors: 6 });
    block(60, 3, 6, 9, 'condo', 'Willow Residences', { shop: 'FLOWERS', tint: '#a08ab0', floors: 11 });
    block(67, 3, 6, 11, 'sky', 'Northgate Tower', { tint: '#5a7a9a', floors: 18 });
    for (const [x, w, kind, name, sg, tint] of [[37, 5, 'cafe2', 'Corner Café', 'CAFE', '#e0a040'], [43, 5, 'conv', 'Volt Mart 24', '24/7', ''], [49, 6, 'shop2', 'Page Turner Books', 'BOOKS', '#7a5aa0'], [56, 5, 'fastfood', 'Pizza Spark', 'PIZZA', '#e0393b'], [62, 5, 'cafe2', 'Tea Leaf', 'TEA', '#3f9e5a'], [68, 5, 'shop2', 'Toy Box', 'TOYS', '#2f6fd1']]) block(x, 26, w, 4, kind, name, Object.assign({ sign: sg }, tint ? { tint } : {}));
    npc('northsider', 52, 24, 'villager2', 'down', ['Northside’s quieter than downtown. Still five cafés on one street, though.']);
    // ---------------------------------------------------------------- the Business District (east of downtown)
    // The plant's Generator Hall and the fenced Reactor Core stay; towers, a hotel and a shopping centre round them.
    shut(building(120, 40, 14, 7, 'turbine', 'Generator Hall'));
    block(117, 50, 6, 10, 'sky', 'Sparkline Tower', { tint: '#2f5f7f', floors: 20, spire: true });
    block(125, 51, 5, 8, 'office', 'Ampere House', { tint: '#7a6a5a', floors: 11 });
    block(132, 51, 6, 8, 'condo', 'Bayview Residences', { shop: 'DELI', tint: '#5a8a7a', floors: 12 });
    block(117, 63, 7, 9, 'hotel', 'Grand Voltaris Hotel', { sign: 'HOTEL', tint: '#8a5a3a', floors: 13 });
    block(126, 64, 12, 7, 'mallx', 'Galvani Shopping Centre', { sign: 'GALVANI', tint: '#5a4a8a' });
    block(146, 58, 4, 4, 'fastfood', 'Taco Volt', { sign: 'TACOS' });
    npc('banker', 129, 61, 'officeworker', 'down', ['The Business District never sleeps. Neither do I, apparently.']);
    // ---------------------------------------------------------------- Voltaris Heights: modern houses for sale
    m.houses = [];
    const plot = (id, x0, y0, w, kind, name) => {
      rect(m, x0, y0 - 1, w, 11, 'G');
      const hx = x0 + 1, hw = w - 2, door = hx + Math.floor(hw / 2);
      const b = building(hx, y0, hw, 3, kind, name); b.house = id;
      set(m, x0, y0 + 1, 'p'); set(m, x0 + w - 1, y0 + 1, 'p');
      rect(m, x0, y0 + 3, 1, 4, 'X'); rect(m, x0 + w - 1, y0 + 3, 1, 4, 'X'); rect(m, x0, y0 + 6, w, 1, 'X');
      rect(m, door, y0 + 3, 1, 6, 'L');
      const yard = [];
      for (let y = y0 + 3; y < y0 + 6; y++) for (let x = x0 + 1; x < x0 + w - 1; x++) if (x !== door) yard.push([x, y]);
      m.houses.push({ id, name, kind, x: hx, y: y0, w: hw, door: [door, y0 + 2], gate: [door, y0 + 6], yard, mailbox: [door + 1, y0 + 6] });
    };
    // (release 45: the houses for sale moved to A1, beside the Genetics Lab: made with the labs, below)
    for (const [x, y] of [[48, 100], [58, 100]]) shut(building(x, y, 8, 6, 'apartment', 'Apartments'));
    // Release 25a: the neighbourhood round them: condos along the avenue, a row of shops and cafés, a school.
    block(67, 79, 6, 9, 'condo', 'Heights Tower', { shop: 'PHARMACY', tint: '#b07a5a', floors: 11 });
    block(67, 95, 6, 8, 'condo', 'Linden Condominium', { shop: 'CAFE', tint: '#6a8ab0', floors: 9 });
    block(37, 110, 6, 4, 'shop2', 'Heights Grocer', { sign: 'GROCER', tint: '#3f9e5a' });
    block(44, 110, 5, 4, 'cafe2', 'Sunny Side Café', { sign: 'CAFE', tint: '#e0a040' });
    block(50, 110, 5, 4, 'conv', 'Volt Mart 24', { sign: '24/7' });
    block(56, 109, 9, 5, 'office', 'Heights School', { sign: 'SCHOOL', tint: '#c06040', floors: 3 });
    block(67, 108, 6, 9, 'condo', 'Parkside Lofts', { shop: 'FLOWERS', tint: '#8a6aa0', floors: 10 });
    npc('neighbour', 46, 116, 'villager2', 'up', ['The café does the best berry pancakes in the city.']);
    // ---------------------------------------------------------------- Circuit Park
    // ---------------------------------------------------------------- Voltaris Labs (north-west)
    shut(building(19, 6, 10, 5, 'lab', 'Genetics Lab'));
    scatter(m, 2, 2, 32, 30, 'E', 0.03, 713, ['G']);
    // Release 45: Voltaris Heights, the houses for sale, now in A1 (their yards no wild ground, as before)
    plot(28, 3, 5, 9, 'modern4', 'Garden Penthouse');
    plot(25, 3, 19, 9, 'modern1', 'Glass House'); plot(26, 13, 19, 9, 'modern2', 'Sky Loft'); plot(27, 23, 19, 9, 'modern3', 'Solar Villa');
    for (const [x0, y0] of [[3, 5], [3, 19], [13, 19], [23, 19]]) zone(m, x0, y0 - 1, 9, 11, 'voltaris');
    // (the owner, 27 Nov 2026: "The pathway should be a consistent path not broken patches"): one paved walk network,
    // the rest lawn: a walk along the front of the top house and the lab, one along the three houses below, each house's
    // own path from its gate, all joining the avenue's pavement
    m.walkways = [[2, 14, 33, 15], [2, 28, 33, 29], [7, 8, 7, 13], [7, 22, 7, 27], [17, 22, 17, 27], [27, 22, 27, 27], [24, 11, 24, 13], [32, 14, 33, 29]];
    sign(13, 16, 'Voltaris Heights. Modern homes for sale.');
    npc('scientist', 12, 14, 'elder', 'down', ['We study how Pokémon make electricity. Some of them make more than the whole plant!']);
    // ---------------------------------------------------------------- Skyline Rooftops (up the escalator)
    for (let x = 76; x < 114; x++) { set(m, x, 15, 'M'); set(m, x, 16, 'M'); }
    rect(m, 94, 15, 2, 2, 'Q'); m.z[15][94] = 'skyline'; m.z[15][95] = 'skyline'; m.z[16][94] = 'skyline'; m.z[16][95] = 'skyline';
    m.denseKeep = [[92, 15, 97, 31]];   // (release 45: the way from the street up to the escalator stays open)
    for (const [x, y, w, h] of [[80, 6, 8, 5], [92, 4, 10, 6], [104, 8, 7, 5]]) { rect(m, x, y, w, h, 'G'); blob(m, x + w / 2, y + h / 2, w / 2 - 1, h / 2 - 1, 'T', 720 + x, ['G']); }
    for (const [x, y] of [[90, 13]]) set(m, x, y, '|');
    sign(97, 29, 'Skyline Rooftops. Roof gardens above the city: the escalator is straight ahead.');
    // ---------------------------------------------------------------- Gigawatt Plant (north-east, behind the beach shops)
    // (release 48, the owner: "Compress the factory related buildings at the top and add tall walls around them as they are
    // not intended to be passable or entry"): the three cooling towers side by side, the Turbine Hall below them, a
    // transformer yard beside it, all inside one compound of tall concrete walls with no way in (static/wild.js draws them)
    for (const [x, y] of [[118, 3], [128, 3], [138, 3]]) shut(building(x, y, 9, 9, 'cooling', 'Cooling Tower'));
    shut(building(119, 12, 11, 6, 'turbine', 'Turbine Hall'));
    for (let x = 118; x < 152; x += 8) if (at(x, 26) === 'G') set(m, x, 26, '|');
    patches(m, 133, 21, 18, 9, 4, 731); patches(m, 116, 25, 34, 6, 3, 732); patches(m, 116, 34, 19, 5, 2, 733);
    m.compound = [[117, 2, 148, 19]];
    for (let y = 2; y <= 19; y++) for (let x = 117; x <= 148; x++) if (at(x, y) !== 'H') set(m, x, y, 'L');
    m._plantYard = [[133, 16], [139, 16], [145, 16]];
    npc('engineer', 138, 26, 'hiker', 'left', ['The plant powers the whole city. The Pokémon round here are full of static. Careful.']);
    // ---------------------------------------------------------------- Ironport: the waterfront district (south-east)
    // Warehouses and offices on the north side, a market and fast food in the middle, the dock grounds (long grass,
    // cranes, containers) by the bay, and piers out into it.
    // (release 46: the two Ironport warehouses moved down to the pier, D4)
    block(142, 80, 6, 7, 'office', 'Harbour Authority', { sign: 'HARBOUR', tint: '#5a6a7a', floors: 8 });
    block(118, 92, 6, 9, 'sky', 'Seaport Tower', { tint: '#3f6f8f', floors: 15 });
    block(126, 93, 6, 8, 'condo', 'Wharf Lofts', { shop: 'CAFE', tint: '#a0705a', floors: 9 });
    block(118, 105, 9, 6, 'mallx', 'Bayside Market', { sign: 'MARKET', tint: '#c07a3a' });
    block(129, 106, 5, 4, 'fastfood', 'Fish ’n’ Volts', { sign: 'FISH', tint: '#2f6fd1' });
    block(145, 92, 4, 6, 'office', 'Customs House', { tint: '#6a6a7a', floors: 5 });
    // ---------------------------------------------------------------- D4: Ironport Pier (release 46)
    // The owner, 27 Nov 2026: "update D4 into a modern, busy San Francisco-inspired waterfront pier and cargo dock ... extend
    // the water ... a straight-edged pier with brick flooring and a brick-lined edge ... elevation and depth between the
    // pier floor and the water ... bollards, cleats, fenders, walkways ... 2 warehouses ... stacks of shipping containers ...
    // a smaller grassy park along the transition ... trees, streetlights and benches along the waterfront walkway ... busy
    // NPCs ... a cargo ship that periodically sails in and out" (static/wild.js draws the edges, the containers, the ship).
    {
      for (let y = 122; y <= 149; y++) for (let x = 116; x <= 153; x++) { m.t[y][x] = 'L'; m.z[y][x] = 'ironport'; }
      for (let y = 122; y <= 133; y++) for (let x = 116; x <= 124; x++) m.t[y][x] = 'G';                 // the park strip
      for (let y = 134; y <= 149; y++) for (let x = 116; x <= 153; x++) m.t[y][x] = 'W';                 // the harbour
      for (let y = 134; y <= 146; y++) for (let x = 126; x <= 133; x++) m.t[y][x] = 'L';                 // the jetty
      for (let y = 122; y <= 133; y++) m.t[y][124] = 'L';                                                  // the walk between the park and the pier
      for (let x = 116; x <= 124; x++) m.t[133][x] = 'L';                                                  // the waterfront walk
      for (const [x, y] of [[117, 124], [119, 128], [122, 125], [117, 131], [121, 131]]) m.t[y][x] = 'E';
      m.brick = [[125, 122, 153, 133], [126, 134, 133, 146]];
      for (const [x, name, tint, d] of [[126, 'Ironport Warehouse 1', '#7a5a3a', 'warehouse_open1'], [137, 'Ironport Warehouse 2', '#3a5a7a', 'warehouse_open2']]) shut(Object.assign(building(x, 125, 10, 3, 'warehouse', name), { sign: name.toUpperCase(), tint, design: d }));   // (release 46: doors open, the stock inside; release 48, the owner: "Half of the back of the warehouse should be passable": it stands on its front half, one walks behind it)
      m.containers = [];   // [x, y, colour index, stacked high]
      for (let y = 123; y <= 131; y += 2) for (let x = 148; x <= 152; x += 4) m.containers.push([x, y, (x + y) % 6, y % 4 === 1 ? 3 : 2]);
      for (let x = 126; x <= 146; x += 4) m.containers.push([x, 130, (x * 3) % 6, x % 8 === 2 ? 2 : 1]);
      m.containers.push([129, 140, 2, 2], [129, 143, 4, 1]);
      m.shipBerth = [136.5, 134];   // the ship's bow when berthed (x its middle), east of the jetty
      const dock = (id, x, y, look, dir, line) => { m.t[y][x] = 'L'; npc(id, x, y, look, dir, [line]); };
      dock('docker', 130, 137, 'fisher', 'right', 'Ships from every region unload here. Some Pokémon stow away.');
      dock('docker2', 134, 129, 'engineer', 'down', 'Next ship in a few minutes. Containers off, containers on.');
      dock('docker3', 146, 129, 'woodsman', 'left', 'Mind the forklifts! Well, there are no forklifts. Mind the containers.');
      dock('captain', 132, 145, 'captain', 'down', 'I have sailed every sea in this world. Voltaris has the best harbour.');
      dock('visitor1', 120, 133, 'shopper2', 'down', 'The sea air! And you can watch the ships come in from the benches.');
      dock('visitor2', 123, 129, 'villager1', 'left', 'Best view in the city, right here by the water.');
      dock('photog', 127, 133, 'scientist', 'down', 'I photograph every ship that docks. That is 412 so far.');
      m._dockDecor = [['p_bollard', 126, 133, 1], ['p_bollard', 130, 133, 1], ['p_bollard', 140, 133, 1], ['p_bollard', 144, 133, 1], ['p_bollard', 150, 133, 1], ['p_r3_mooring_post', 133, 136, 0.9], ['p_r3_mooring_post', 133, 140, 0.9], ['p_r3_mooring_post', 133, 144, 0.9], ['p_r3_mooring_post', 126, 139, 0.9], ['p_r3_mooring_post', 126, 143, 0.9],
        ['p_park_bench', 118, 133, 1], ['p_park_bench', 122, 133, 1], ['p_street_lamp', 116, 133, 1], ['p_street_lamp', 124, 128, 1], ['p_street_lamp', 136, 133, 1], ['p_street_lamp', 147, 133, 1], ['p_crates_and_barrel', 136, 129, 0.9], ['p_r3_net_rack', 127, 145, 0.9], ['p_r3_anchor', 120, 126, 0.9]];
    }
    // ---------------------------------------------------------------- Beach Boulevard: the shops across from the beach
    // A row of cafés, restaurants, surf and beach shops and a resort hotel on the inland side, the whole length.
    const strip = [
      [3, 5, 'resort', 'Surfside Resort', { sign: 'RESORT', tint: '#e8a070', floors: 6 }], [10, 4, 'cafe2', 'Sunset Café', { sign: 'CAFE', tint: '#f0a040' }],
      [16, 4, 'seafood', 'Pier 7 Seafood', { sign: 'SEAFOOD', tint: '#2f8fb0' }], [22, 6, 'condo', 'Ocean Drive Lofts', { shop: 'SURF', tint: '#e0c090', floors: 7 }],
      [36, 4, 'cafe2', 'Palm Tree Café', { sign: 'CAFE', tint: '#3fb07a' }], [42, 5, 'conv', 'Beach Mart', { sign: '24/7' }],
      [49, 4, 'seafood', 'Crab Shack', { sign: 'CRABS', tint: '#d04030' }], [55, 6, 'condo', 'Coral Apartments', { shop: 'TACOS', tint: '#f0b0a0', floors: 8 }],
      [63, 4, 'beachshop', 'Wave Rider Surf', { sign: 'SURF', tint: '#2fb0c0' }], [69, 4, 'icecream', 'Sea Breeze Ice Cream', { sign: 'ICE CREAM', tint: '#f080b0' }],
      [80, 5, 'resort', 'Bayshore Hotel', { sign: 'HOTEL', tint: '#f0d0a0', floors: 8 }], [87, 4, 'cafe2', 'Driftwood Café', { sign: 'CAFE', tint: '#b08050' }],
      [93, 6, 'condo', 'Malibu Heights', { shop: 'JUICE', tint: '#a0d0e0', floors: 9 }], [101, 4, 'seafood', 'Lobster Lounge', { sign: 'LOBSTER', tint: '#c03040' }],
      [107, 4, 'beachshop', 'Sun & Sand', { sign: 'BEACH', tint: '#f0c040' }], [113, 5, 'conv', 'Boardwalk Mart', { sign: '24/7' }],
      [124, 4, 'icecream', 'Scoops', { sign: 'GELATO', tint: '#f0a0c0' }], [130, 5, 'cafe2', 'Pacific Coffee', { sign: 'COFFEE', tint: '#6a4a3a' }],
      [137, 3, 'beachshop', 'Bait & Boards', { sign: 'SURF', tint: '#3f8fd0' }],
    ];
    for (const [y, h, kind, name, opts] of strip) block(150, y, 5, h, kind, name, opts);
    // ---------------------------------------------------------------- the beach (the whole east edge)
    // A promenade with palm trees beside the boulevard, then sand, then the sea; the shore wanders a little.
    rect(m, BLVD + 2, 0, 2, 150, 'L');
    for (let y = 0; y < 150; y++) {
      const shore = 169 + Math.round(Math.sin(y / 9) * 1.5 + Math.sin(y / 3.7) * 0.8);
      for (let x = BLVD + 4; x < 180; x++) set(m, x, y, x < shore ? 'S' : 'W');
      if (y % 4 === 1 && !ST.some((s2) => y >= s2 - 1 && y <= s2 + 2)) set(m, BLVD + 3, y, 'f');
    }
    for (const y of [18, 58, 98, 134]) { rect(m, 164, y, 2, 2, 'H'); m.buildings.push({ x: 164, y, w: 2, h: 2, kind: 'lifeguard', name: 'Lifeguard Tower', door: [-1, -1] }); }
    zone(m, BLVD + 2, 0, 180 - BLVD - 2, 150, 'voltaris');
    sign(BLVD + 2, 78, 'Voltaris Beach. Lifeguards on duty, sunrise to sunset. No Gyarados beyond the buoys.');
    npc('surfer', 166, 40, 'kai', 'right', ['The waves on Voltaris Beach are the best on the whole coast.']);
    npc('sunbather', 162, 72, 'marina', 'down', ['Sun, sand and a smoothie. Who needs a Gym Badge?']);
    npc('beachkid', 161, 110, 'villager1', 'right', ['I built a sandcastle shaped like Voltaris Tower!']);
    npc('lifeguard', 166, 100, 'riku', 'left', ['Swim between the flags, and keep an eye out for Tentacool.']);
    npc('volleyball', 163, 125, 'aiko', 'left', ['Beach volleyball at sunset! Want to play next round?']);
    npc('icecreamfan', 158, 71, 'shopper2', 'left', ['Sea Breeze does a Vanillite flavour. Don’t ask.']);
    // ---------------------------------------------------------------- D1: Rustbelt Sands, an open desert park (release 46)
    // The owner, 27 Nov 2026: "Remove those black rocks. Fill the entire block with sand including the left and bottom part.
    // Add walls connected to the arch all the way to the left side ... Fill the outside walls (solstice desert) side with
    // palm trees ... an open sandy city park ... low, weathered sandstone curb ... wooden boardwalks and stone-paved
    // walkways ... a wooden signpost near the entrance ... the center a wide, open, flat sandy area ... cacti, desert shrubs,
    // half-buried boulders and ancient stone fragments ... crates, desert streetlamps, a small dried-up stone well ...
    // palm trees and desert plants ... 2-3 desert but modern-style shops along the top corner edge". All from the approved
    // pictures.
    {
      for (let y = 122; y <= 149; y++) for (let x = 0; x <= 32; x++) if (at(x, y) !== '=') { set(m, x, y, 'S'); m.z[y][x] = 'rustbelt'; }
      for (let y = 123; y <= 149; y++) set(m, 33, y, 'L');
      for (let x = 0; x <= 30; x++) set(m, x, 144, 'X');                                         // the wall from the arch to the left edge
      m.fenceStyle = (x, y) => (m.z[y] && m.z[y][x] === 'rustbelt' ? 'sandstone' : null);
      for (let x = 0; x <= 32; x++) if (!(x >= 13 && x <= 16)) set(m, x, 123, 'X');                // the low sandstone curb along the street
      for (let y = 124; y <= 143; y++) if (!(y >= 131 && y <= 133)) set(m, 32, y, 'X');             // ... and along the avenue
      // the shops in the top corner, screening the park from the city
      for (const [x, w, d, name] of [[18, 6, 'adobe_long', 'Dune Café'], [24, 4, 'adobe', 'Oasis Goods'], [28, 3, 'general_desert', 'Sand & Sun']]) {
        const b = shut(building(x, 124, w, 3, 'adobe', name)); b.design = d;
        for (let xx = x; xx < x + w; xx++) set(m, xx, 123, 'X');
      }
      // the walks: a wooden boardwalk curving down the west side, a stone walk in from each entrance
      const walkLine = (pts, c, wide) => { for (let i = 0; i < pts.length - 1; i++) { const [ax, ay] = pts[i], [bx, by] = pts[i + 1], n = Math.ceil(Math.hypot(bx - ax, by - ay) * 2); for (let k = 0; k <= n; k++) { const xx = Math.round(ax + (bx - ax) * k / n), yy = Math.round(ay + (by - ay) * k / n); for (let j = 0; j < wide; j++) if (at(xx + j, yy) === 'S') set(m, xx + j, yy, c); } } };
      walkLine([[14, 124], [9, 126], [5, 130], [4, 136], [6, 142]], 'd', 2);
      walkLine([[15, 124], [18, 128], [24, 130], [31, 132]], 'L', 2);
      sign(12, 125, 'Rustbelt Sands. An open desert park on the city’s edge. The Solstice Desert begins beyond the wall.');
      // what stands round the edges (sprite, x, y, scale): the middle stays open sand
      m._decor = [
        ['p_cactus_cluster', 2, 127, 1], ['p_saguaro_cactus', 3, 125, 1], ['p_prickly_pear', 7, 125, 1], ['p_agave', 2, 133, 1],
        ['p_giant_saguaro_in_bloom', 2, 139, 1], ['p_prickly_pear', 8, 141, 0.9], ['p_barrel_cactus', 10, 142, 1], ['p_cholla', 13, 142, 1],
        ['p_sandstone_rock', 17, 142, 0.7], ['p_ruined_column', 20, 141, 1], ['p_sandstone_rock', 22, 142, 0.55], ['p_r7_sandstone_statue', 25, 141, 0.9],
        ['p_young_saguaro', 28, 142, 1], ['p_cactus_cluster', 30, 139, 1], ['p_agave', 30, 136, 1], ['p_crates_and_barrel', 30, 128, 0.9],
        ['p_stone_well', 26, 135, 1], ['p_sandstone_rock', 8, 133, 0.5], ['p_ruined_column', 6, 128, 0.8], ['p_dead_sapling', 11, 137, 1],
        ['p_desert_lantern', 7, 131, 1], ['p_desert_lantern', 5, 139, 1], ['p_desert_lantern', 20, 129, 1], ['p_desert_lantern', 27, 131, 1],
        ['t_date_palm_0', 4, 124, 0.9], ['t_date_palm_2', 31, 125, 0.9], ['t_date_palm_1', 15, 141, 1], ['t_date_palm_3', 1, 142, 0.9],
        ['p_r7_clay_pots', 23, 127, 0.9],
      ];
      // (release 46, the owner: "The stacked palm trees dont look stacked enough. There are gaps. And its ok to show just the
      // leaves"): the desert side of the wall packed with the approved palms, three rows deep, crowns overlapping
      for (const [y, off] of [[145, 0], [146, 1], [147, 0], [148, 1], [149, 0]]) for (let x = off; x <= 31; x += 2) m._decor.push([['t_coconut_palm_0', 't_date_palm_1', 't_coconut_palm_2', 't_date_palm_3', 't_coconut_palm_1', 't_date_palm_0'][(x * 7 + y * 3) % 6], x, y, 1.05 + ((x * 13 + y) % 5) * 0.06]);
    }
    npc('scrapper', 30, 130, 'woodsman', 'down', ['One trainer’s junk is a Magnemite’s castle.']);
    // ---------------------------------------------------------------- Circuit Park (release 45)
    // The owner, 27 Nov 2026 ("New York City-Inspired Metropolitan Park in the Circuit Park ... C3 d3 d2 park ... Remove
    // the road in between them ... Use our approved trees, stack and place them accordingly"): one great park over C3, D3
    // and D2, the roads between them gone: a large natural lake with a stone walk round it and a footbridge over it, a
    // pond, the Great Lawn ringed by trees, woodland with trails, a rock and nature area, botanical gardens, a fountain
    // plaza; wide walks and winding trails joining every part and every entrance; benches and lamps along them; people
    // at their leisure. Its wild Pokémon are Circuit Park's own (the region's rules, rarities and levels as they are).
    {
      const r = rand(4590), inP = (x, y) => (x >= 76 && x <= 113 && y >= 78 && y <= 149) || (x >= 38 && x <= 113 && y >= 120 && y <= 149) || (x >= 74 && x <= 75 && y >= 120 && y <= 149);
      for (let y = 78; y <= 149; y++) for (let x = 38; x <= 113; x++) if (inP(x, y)) { m.t[y][x] = 'G'; m.z[y][x] = 'circuit_park'; }
      const nz = (x, y) => { const h = Math.imul(x * 374761393 + y * 668265263, 1274126177) >>> 0; return (h % 1000) / 1000; };
      const blobAt = (cx, cy, rx, ry, c, wob = 0.18, ok = () => true) => { for (let y = Math.floor(cy - ry - 2); y <= cy + ry + 2; y++) for (let x = Math.floor(cx - rx - 2); x <= cx + rx + 2; x++) { if (!inP(x, y) || !ok(x, y)) continue; const d = ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 + (nz(Math.floor(x / 2), Math.floor(y / 2)) - 0.5) * wob * 2; if (d < 1) m.t[y][x] = c; } };
      // water: the lake (C3) and a pond in the gardens (D2)
      blobAt(96, 102, 11.5, 8, 'W', 0.22); blobAt(89, 108, 5, 3.5, 'W', 0.2); blobAt(56, 135, 6, 4, 'W', 0.15);
      // woodland: dense, layered (the approved trees), with bushes and flowers under them
      const wood = (x0, y0, x1, y1, p) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (inP(x, y) && m.t[y][x] === 'G') { const v = r(); m.t[y][x] = v < p ? 'E' : v < p + 0.07 ? 'B' : v < p + 0.12 ? 'F' : 'G'; } };
      wood(100, 123, 113, 149, 0.48); wood(106, 79, 113, 92, 0.42); wood(68, 141, 83, 149, 0.4); wood(76, 112, 82, 125, 0.32);
      // the rock and nature area: outcrops, boulders, trees growing round them
      blobAt(90, 141, 3, 2, 'K', 0.25); blobAt(95, 144, 2.5, 2, 'K', 0.25); blobAt(86, 145, 2, 1.5, 'K', 0.2);   // (release 45: outcrops of the approved boulders)
      for (let y = 136; y <= 149; y++) for (let x = 83; x <= 99; x++) if (inP(x, y) && m.t[y][x] === 'G') { const v = r(); if (v < 0.09) m.t[y][x] = 'K'; else if (v < 0.24) m.t[y][x] = 'E'; }
      // the Great Lawn (C3, north-west): open grass, trees round its edge
      for (let y = 79; y <= 93; y++) for (let x = 77; x <= 100; x++) { const edge = y <= 80 || y >= 92 || x <= 78 || x >= 99; if (edge && inP(x, y) && m.t[y][x] === 'G' && r() < 0.4) m.t[y][x] = 'E'; }
      // the gardens (D2), release 45 (the owner, 27 Nov 2026: "I was referring to d2 block ... the walk paths around it and
      // trees pattern look the same. Add maybe different rock formation which serves as a wall to some part of the street"):
      // open lawn; flower beds of every size and shape; groves of different trees; rock outcrops along its street edges
      for (let y = 120; y <= 149; y++) for (let x = 38; x <= 73; x++) if (inP(x, y) && m.t[y][x] !== 'W') m.t[y][x] = 'G';
      // flower beds (the approved beds) in curving clusters of different sizes, a shrub or two beside them
      m._gardenBeds = [];
      blobAt(56, 135, 6, 4, 'W', 0.15);
      wood(38, 120, 43, 124, 0.5); wood(66, 120, 73, 126, 0.45); wood(38, 144, 45, 149, 0.45); wood(68, 132, 73, 139, 0.4);
      // walks: stone (wide, the main ones) and trails (gravel, winding); over water they are bridges
      const walk = (pts, c, wide) => {
        for (let i = 0; i < pts.length - 1; i++) {
          const [ax, ay] = pts[i], [bx, by] = pts[i + 1], n = Math.ceil(Math.hypot(bx - ax, by - ay) * 2);
          for (let k = 0; k <= n; k++) { const t = k / n, x = ax + (bx - ax) * t, y = ay + (by - ay) * t;
            for (let j = -Math.floor((wide - 1) / 2); j <= Math.floor(wide / 2); j++) for (let ii = -Math.floor((wide - 1) / 2); ii <= Math.floor(wide / 2); ii++) {
              const xx = Math.round(x) + ii, yy = Math.round(y) + j; if (!inP(xx, yy)) continue;
              m.t[yy][xx] = m.t[yy][xx] === 'W' || m.t[yy][xx] === 'Q' ? 'Q' : c;
            } }
        }
      };
      const ringPts = (cx, cy, rx, ry, n) => [...Array(n + 1).keys()].map((k) => [cx + Math.cos(k / n * Math.PI * 2) * rx, cy + Math.sin(k / n * Math.PI * 2) * ry]);
      // the walk round the lake: stone on its north side, a wooden boardwalk along its south shore
      walk(ringPts(96, 103, 15, 11, 40), 'L', 2);   // (stone all round: the owner, 27 Nov 2026, "I dont like the wooden path")
      walk([[84, 103], [108, 103]], 'L', 2);                                           // the footbridge over it
      walk([[95, 78], [93, 82], [97, 87], [95, 92]], 'L', 3);                            // in from the north (the main street): a curving promenade
      walk([[76, 86], [86, 87], [95, 90]], 'P', 2);                                     // in from the west avenue, across the lawn (gravel)
      walk([[86, 87], [82, 95], [84, 101], [81, 108], [78, 114]], 'P', 1);               // a winding trail down the west side
      walk([[100, 89], [106, 84], [110, 88], [108, 94]], 'P', 1);                        // a loop through the east woods
      walk([[113, 100], [110, 101]], 'L', 2);                                          // in from the east avenue
      walk([[96, 114], [93, 120], [88, 126]], 'L', 3);                                  // down to the fountain plaza
      walk([[88, 126], [76, 129], [66, 131], [62, 134]], 'L', 2);                       // west to the gardens and the pond
      walk(ringPts(56, 135, 8.5, 6, 28), 'L', 2);                                       // the stone walk round the pond
      walk([[50, 135], [62, 135]], 'L', 1);                                             // the pond's little bridge
      walk([[52, 120], [50, 124], [53, 129]], 'L', 2);                                  // in from the street above the gardens, curving
      walk([[38, 131], [42, 131], [47, 133]], 'L', 2);                                  // in from the west avenue
      walk([[60, 141], [56, 145], [50, 148], [44, 149]], 'P', 1);                       // a gravel trail through the south beds
      walk([[64, 131], [68, 127], [70, 122]], 'P', 1);                                  // ... and one up through the east grove
      walk([[88, 126], [96, 131], [104, 129], [110, 134], [113, 135]], 'P', 1);          // the woodland trail, out to the east avenue
      walk([[104, 129], [106, 140], [102, 147], [96, 148]], 'P', 1);                    // ... deep into the woods
      walk([[88, 130], [90, 137], [93, 140], [96, 148]], 'P', 1);                       // up through the rocks
      walk([[74, 129], [74, 145], [68, 148]], 'P', 1);                                  // where the avenue was: a trail
      for (let y = 92; y <= 112; y++) for (let x = 82; x <= 110; x++) { const c = m.t[y][x]; if ((c === 'L' || c === 'G') && [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([a, b]) => m.t[y + b][x + a] === 'W').length >= 3) m.t[y][x] = 'W'; }   // (release 46: no lone squares standing in the lake)
      // (release 46, the owner: "The flower beds dont match the parks color and theyre disorganized. Put them side by side on a
      // strategic location and replace the color of their base to something gray concrete ... grasses around them too and 1
      // tree"): two rows of beds side by side on the lawn beside the pond walk, ornamental grass round them, a tree at each row's end
      // (release 48, the owner: "A flower bed is blocking the walk path in D2 block and another one in the entrance going to
      // the c2. Remove it and reconnect the path. Keep the empty space grass land for now with trees on the edge of the
      // road"): no beds; open lawn; the walks run through again; trees along the park's edges by the roads
      for (const [a0, a1, b0, b1] of [[38, 73, 120, 121], [38, 39, 120, 149]]) for (let y = b0; y <= b1; y++) for (let x = a0; x <= a1; x++) {
        if (!inP(x, y) || !'GRFBK'.includes(m.t[y][x])) continue;
        const onWalk = [[1, 0], [-1, 0], [0, 1], [0, -1], [0, 0]].some(([a2, b2]) => m.t[y + b2] && 'LPQ'.includes(m.t[y + b2][x + a2]));
        m.t[y][x] = !onWalk && (x + y) % 2 === 0 ? 'E' : 'G';
      }
      // rock outcrops as a wall along parts of the park's edges to the street: not every edge can be walked into; the
      // entrances (where the walks meet the street) stay open, with room either side
      {
        const gate = [[52, 120], [38, 131], [95, 81], [76, 86], [113, 100], [76, 129], [113, 135], [52, 120]], nearGate = (x, y) => gate.some(([gx, gy]) => Math.abs(gx - x) + Math.abs(gy - y) <= 4);
        const edge = [];
        for (let x = 77; x <= 112; x++) edge.push([x, 81, 0, 1]);
        for (let y = 122; y <= 148; y++) edge.push([38, y, 1, 0]);   // the gardens' west edge
        for (let x = 39; x <= 73; x++) edge.push([x, 120, 0, 1]);   // the gardens' north edge
        for (let y = 79; y <= 118; y++) { edge.push([76, y, 1, 0]); edge.push([113, y, -1, 0]); }
        for (const [x, y, dx, dy] of edge) {
          if (nearGate(x, y) || m.t[y][x] === 'L' || m.t[y][x] === 'P' || m.t[y][x] === 'd' || m.t[y][x] === 'W') continue;
          const run = nz(Math.floor((x + y) / 7), 31);            // in stretches: some walled, some open lawn edge
          if (run < 0.35) continue;
          const deep = 1 + (nz(x, y) < 0.45 ? 1 : 0);
          for (let k = 0; k < deep; k++) { const xx = x + dx * k, yy = y + dy * k; if (inP(xx, yy) && 'GFEB'.includes(m.t[yy][xx])) { const v = nz(xx * 7, yy * 3); m.t[yy][xx] = v < 0.62 ? 'K' : v < 0.82 ? 'B' : 'E'; } }   // boulders of every size, shrubs and a tree between them
          const fx = x + dx * deep, fy = y + dy * deep;          // boulders and shrubs at its foot, inside the park
          if (inP(fx, fy) && m.t[fy][fx] === 'G') { const v = nz(fx * 3, fy); if (v < 0.25) m.t[fy][fx] = 'K'; else if (v < 0.5) m.t[fy][fx] = 'B'; }
        }
      }
      for (let y = 78; y <= 80; y++) for (let x = 76; x <= 113; x++) if (m.t[y][x] !== 'L') { m.t[y][x] = 'L'; m.z[y][x] = 'voltaris'; }   // the main street's pavement, up on the terrace
      // groves: the park's trees by kind in clusters (oaks here, maples there, birches by the water, pines on the rocks),
      // each a little larger or smaller, never one repeating pattern
      m.treeKind = m.treeKind || new Map();
      for (let y = 78; y <= 149; y++) for (let x = 38; x <= 113; x++) {
        if (!inP(x, y) || m.t[y][x] !== 'E') continue;
        const gx = Math.floor((x + nz(y, 7) * 4) / 7), gy = Math.floor((y + nz(x, 9) * 4) / 6), g = nz(gx * 13, gy * 7);
        const water = [[0, 1], [0, -1], [1, 0], [-1, 0], [2, 0], [-2, 0], [0, 2], [0, -2]].some(([a, b]) => m.t[y + b] && m.t[y + b][x + a] === 'W');
        const rocky = [[0, 1], [0, -1], [1, 0], [-1, 0]].some(([a, b]) => m.t[y + b] && (m.t[y + b][x + a] === 'M' || m.t[y + b][x + a] === 'K'));
        const kind = rocky ? (g < 0.5 ? 'pine' : 'cypress') : water ? (g < 0.5 ? 'birch' : 'broadleaf') : ['oak', 'autumn_maple', 'oak', 'broadleaf', 'birch', 'pine', 'autumn_maple', 'cypress'][Math.floor(g * 8)];
        m.treeKind.set(y * m.w + x, { kind, scale: 0.82 + nz(x * 5, y * 11) * 0.42 });
      }
      // the fountain plaza: stone, a great fountain, a ring of trees
      for (let y = 122; y <= 131; y++) for (let x = 82; x <= 94; x++) if (((x - 88) / 6) ** 2 + ((y - 126.5) / 4.5) ** 2 <= 1) m.t[y][x] = 'L';
      m.bigFountain = [88, 126];   // release 46: one great fountain (drawn in static/wild.js), its basin's squares closed
      for (let y = 125; y <= 127; y++) for (let x = 86; x <= 90; x++) m.t[y][x] = 'L';
      for (let k = 0; k < 14; k++) { const a = k / 14 * Math.PI * 2, x = Math.round(88 + Math.cos(a) * 7.5), y = Math.round(126.5 + Math.sin(a) * 5.5); if (inP(x, y) && m.t[y][x] === 'G') m.t[y][x] = 'E'; }
      // small fountains in the gardens
      m.t[128][45] = '~';
      sign(96, 80, 'Circuit Park. The city’s green heart: the Great Lawn, the Lake, the Gardens, the Woods and the Rocks.');
      sign(53, 123, 'Circuit Park Botanical Gardens.');
      // people at their leisure
      const P2 = [['parkjog1', 104, 94, 'jogger', 'left', ['Three laps of the lake every morning. Want to race?']], ['parkjog2', 104, 112, 'jogger', 'up', ['The woods trail is the best run in the city.']],
        ['picnic1', 84, 84, 'villager1', 'down', ['A picnic on the Great Lawn. Sandwiches for me, berries for my Pokémon.']], ['picnic2', 86, 85, 'marina', 'left', ['Pass the lemonade? It’s a perfect day for this.']],
        ['reader', 90, 89, 'elder', 'down', ['A good book, a bench in the sun. The city can wait.']], ['ducks', 84, 100, 'snowkid', 'right', ['The Ducklett come right up if you sit still!']],
        ['musician', 85, 127, 'vendor2', 'down', ['♪ A song for the fountain! Tips welcome, applause even more. ♪']], ['photo', 92, 122, 'scientist', 'up', ['The skyline over the trees, from right here: the best photo in Voltaris.']],
        ['gardener', 47, 131, 'woodsman', 'left', ['Every bed in these gardens is planted by hand. The Combee love it.']], ['hiker', 91, 138, 'hiker', 'up', ['Climb the rocks and look back: the whole city in one view.']],
        ['walker', 62, 132, 'shopper1', 'left', ['I walk my Growlithe round the pond every evening.']], ['cyclist', 76, 90, 'skater', 'right', ['Cycling through the park beats the traffic any day.']]];
      for (const [id, x, y, look, dir, lines] of P2) { if (at(x, y) === 'W') continue; if (!WALK.has(at(x, y))) set(m, x, y, 'L'); npc(id, x, y, look, dir, lines); }   // (release 46: never on the water)
      // benches and lamps along the walks (placed with the street furniture, below)
      m._parkFurniture = [];
      for (let y = 79; y <= 148; y++) for (let x = 39; x <= 112; x++) {
        if (!inP(x, y) || m.t[y][x] !== 'G') continue;
        const byWalk = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => m.t[y + b] && m.t[y + b][x + a] === 'L');
        if (!byWalk) continue;
        const h = nz(x * 3, y * 5);
        if (h < 0.06) m._parkFurniture.push([x, y, 'bench']); else if (h < 0.1) m._parkFurniture.push([x, y, 'lamp']);
      }
    }
    // ---------------------------------------------------------------- the way in from Duskmire Marsh (west edge, the middle street)
    m.warps.push({ x: 0, y: 76, to: 'valley', tx: 172, ty: 120, dir: 'left' }, { x: 0, y: 77, to: 'valley', tx: 172, ty: 121, dir: 'left' }); // to the gate in Pinewood Village (release 25d)
    // Release 26b: south down the west avenue to Region 7, the Solstice Desert; two guards until Trainer Level 75.
    m.warps.push({ x: 34, y: 149, to: 'solstice', tx: 89, ty: 1, dir: 'down' }, { x: 35, y: 149, to: 'solstice', tx: 90, ty: 1, dir: 'down' });
    npc('desertguard', 33, 146, 'jenny', 'right', ['The road south leads to the Solstice Desert. Only trainers of Level 75 and up may go on.'], { gate: 'desert', blocks: [34, 147], unlock: 75 });
    npc('desertguard2', 36, 146, 'hiker', 'left', ['Sand ahead! The desert is open to trainers of Level 75 and up.'], { gate: 'desert', blocks: [35, 147], unlock: 75 });
    set(m, 0, 0, 'E');
    // ---------------------------------------------------------------- street furniture (release 25b)
    // Drawn by static/wild-city.js; each stands on its tile and blocks it (`m.block`), except towels. Never in front of a
    // door, on a crossing, beside a person, a sign or a way in, nor where it would close a pavement.
    m.props = []; m.block = new Set();
    const used = new Set();
    for (const [x, y, k] of m._parkFurniture || []) { m.props.push({ x, y, k }); m.block.add(y * 180 + x); used.add(y * 180 + x); }   // release 45: the park's benches and lamps
    m.decor = [...(m._decor || []), ...(m._dockDecor || [])].map(([key, x, y, s]) => { m.block.add(y * 180 + x); used.add(y * 180 + x); return { key, x, y, s }; });   // release 46: placed approved pictures
    for (const [x, y, , hi] of m.containers || []) for (let k = 0; k < 3; k++) { m.block.add(y * 180 + x + k); used.add(y * 180 + x + k); }   // the containers are solid
    for (const [x0, y0, x1, y1] of m.compound || []) for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { m.block.add(y * 180 + x); used.add(y * 180 + x); }   // release 48: the plant's walled compound: no way in
    for (const [x, y] of m._plantYard || []) m.decor.push({ key: 'p_r6_power_pylon', x, y, s: 0.9 });
    m.monuments = m.monuments || [];
    for (const [x, y, tree] of m._gardenBeds || []) { for (let k = 0; k < 3; k++) if (m.t[y] && 'GRFB'.includes(m.t[y][x + k])) m.t[y][x + k] = 'G'; if (![0, 1, 2].every((k) => m.t[y] && m.t[y][x + k] === 'G')) continue; m.monuments.push({ k: 'citybed', x, y, w: 3, h: 1, tree, grey: true }); for (let k = 0; k < 3; k++) { m.block.add(y * 180 + x + k); used.add(y * 180 + x + k); } }   // release 45: the gardens' flower beds
    const isRoad = (x, y) => at(x, y) === 'A' || at(x, y) === 'J';
    const near = (x, y, r) => m.npcs.some((n) => Math.abs(n.x - x) + Math.abs(n.y - y) <= r)
      || m.signs.some((s) => Math.abs(s.x - x) + Math.abs(s.y - y) <= r)
      || m.warps.some((w) => Math.abs(w.x - x) + Math.abs(w.y - y) <= r + 1)
      || m.buildings.some((b) => b.door[0] >= 0 && Math.abs(b.door[0] - x) + Math.abs(b.door[1] + 1 - y) <= r + 1)
      || (m.houses || []).some((hs) => Math.abs(hs.gate[0] - x) + Math.abs(hs.gate[1] - y) <= r + 1 || Math.abs(hs.mailbox[0] - x) + Math.abs(hs.mailbox[1] - y) <= 1);
    const free = (x, y) => !used.has(y * 180 + x) && ![[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => used.has((y + b) * 180 + x + a) && !m.props.find((p) => p.x === x + a && p.y === y + b && p.pass));
    const prop = (x, y, k, o = {}) => {
      const ground = o.on || 'L';
      if (!ground.includes(at(x, y)) || !free(x, y) || near(x, y, o.r == null ? 1 : o.r)) return false;
      m.props.push(Object.assign({ x, y, k }, o)); used.add(y * 180 + x); if (!o.pass) m.block.add(y * 180 + x);
      return true;
    };
    const rp = rand(2525);
    // Trees and street lamps along the kerbs, away from the junctions, only where the pavement goes on behind them.
    for (let y = 1; y < 149; y++) for (let x = 1; x < 179; x++) {
      if (at(x, y) !== 'L') continue;
      const rd = [[1, 0], [-1, 0], [0, 1], [0, -1]].find(([a, b]) => at(x + a, y + b) === 'A');
      if (!rd) continue;
      let crossing = false; for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) if (at(x + i, y + j) === 'J') crossing = true;
      if (crossing) continue;
      const back = at(x - rd[0], y - rd[1]);
      if (!WALK.has(back) || back === 'A') continue;
      const along = rd[0] ? y : x;
      if (along % 9 === 0) prop(x, y, m.z[y][x] === 'voltaris' && x > BLVD ? 'lamp' : 'tree');
      else if (along % 9 === 4 || along % 9 === 5 && x > BLVD) prop(x, y, 'lamp');
    }
    // Traffic lights on the four corners of every junction (their lights follow the junction's own timing).
    m.junctions.forEach(([jx, jy], j) => { for (const [x, y, axis] of [[jx - 1, jy - 1, 'ns'], [jx + 2, jy - 1, 'ew'], [jx - 1, jy + 2, 'ew'], [jx + 2, jy + 2, 'ns']]) if (at(x, y) === 'L') { m.props.push({ x, y, k: 'tlight', j, axis }); used.add(y * 180 + x); m.block.add(y * 180 + x); } });
    // Bus stops on the avenues and Beach Boulevard.
    for (const x of [...AV, BLVD]) for (const y of [52, 98, 138]) { if (WALK.has(at(x - 2, y)) && WALK.has(at(x - 1, y))) prop(x - 2, y, 'busstop'); }   // (release 48, the owner: "The bus waiting sheds are touching the road": a step back from the kerb, the kerb side left to walk)
    // Café tables in front of the places that eat and drink.
    for (const b of m.buildings) if (['cafe2', 'seafood', 'icecream', 'fastfood'].includes(b.kind) || /CAFE|BAKERY|DELI|JUICE|TACOS/.test(b.shop || '')) for (const x of [b.x, b.x + b.w - 1]) if (WALK.has(at(x, b.y + b.h + 1))) prop(x, b.y + b.h, 'parasol', { r: 0, c: Math.floor(rp() * 5) });
    // Open pavement in the middle of the blocks: lawns with trees and benches; in the docks, a car park and containers.
    const open = (x, y) => { for (let j = -3; j <= 3; j++) for (let i = -3; i <= 3; i++) if (at(x + i, y + j) !== 'L') return false; return !near(x, y, 3); };
    const fill = [];
    for (let y = 3; y < 147; y++) for (let x = 3; x < BLVD - 1; x++) if (m.z[y][x] === 'voltaris' && !(x >= 36 && x <= 73 && y >= 40 && y <= 63) && open(x, y)) fill.push([x, y]); // (the downtown plaza stays paved)
    for (const [x, y] of fill) {
      if (x >= 116 && y >= 86) {
        if (y % 6 === 2 && x % 2 === 0) prop(x, y, 'parked', { r: 0, dir: x % 4 ? 'up' : 'down', c: Math.floor(rp() * 8) });
        else if (y % 6 === 5 && x % 4 === 1) prop(x, y, 'container', { r: 0, c: Math.floor(rp() * 5) });
      } else {
        set(m, x, y, 'G');
        const rr = rp();
        if (rr < 0.075) prop(x, y, 'tree', { on: 'G', r: 0 });
        else if (rr < 0.09) prop(x, y, 'bench', { on: 'G', r: 0 });
      }
    }
    // The plaza: planters and trees round the fountains.
    for (const [x, y] of [[43, 46], [51, 46], [59, 46], [65, 46], [43, 55], [51, 55], [59, 55], [65, 55]]) prop(x, y, rp() < 0.5 ? 'planter' : 'tree', { r: 0 });
    // The beach: umbrellas and towels, surfboards, now and then.
    for (let y = 2; y < 148; y += 3) {
      const x = 161 + Math.floor(rp() * 6);
      if (rp() < 0.55 && prop(x, y, 'umbrella', { on: 'S', r: 1, c: Math.floor(rp() * 5) })) { if (at(x + 1, y) === 'S' && !near(x + 1, y, 0)) { m.props.push({ x: x + 1, y, k: 'towel', pass: true, c: Math.floor(rp() * 5) }); used.add(y * 180 + x + 1); } }
      else if (rp() < 0.25) prop(x, y, 'surfboard', { on: 'S', r: 1, c: Math.floor(rp() * 4) });
    }
    // Benches along the promenade, between the palms.
    for (let y = 3; y < 148; y += 8) prop(BLVD + 3, y, 'bench', { r: 0 });
    return m;
  }
  // The Underline Subway (release 22a): tunnels under the city, dark: tracks along the floor, a platform at the
  // downtown end and one at the docks end (`underline`).
  function underline() {
    const m = grid(60, 26, 'c');
    m.id = 'underline'; m.name = 'Underline Subway'; m.dark = true; m.subway = true;
    rect(m, 2, 10, 56, 6, 'C'); rect(m, 2, 3, 6, 13, 'C'); rect(m, 52, 3, 6, 13, 'C'); rect(m, 20, 16, 4, 8, 'C'); rect(m, 36, 4, 4, 6, 'C');
    for (let x = 2; x < 58; x++) { m.t[12][x] = 'D'; m.t[13][x] = 'D'; }
    zone(m, 0, 0, 60, 26, 'underline');
    scatter(m, 0, 0, 60, 26, 'K', 0.03, 761, ['C']);
    for (const [x, y] of [[5, 14], [6, 14], [55, 14], [56, 14], [5, 4], [55, 4], [22, 18], [38, 6]]) if (m.t[y][x] === 'K') m.t[y][x] = 'C';
    set(m, 5, 2, 'U'); set(m, 6, 2, 'U'); set(m, 55, 2, 'U'); set(m, 56, 2, 'U');
    m.warps.push({ x: 5, y: 2, to: 'voltaris', tx: 140, ty: 111, dir: 'down' }, { x: 6, y: 2, to: 'voltaris', tx: 140, ty: 111, dir: 'down' });   // (release 46: both ways out to the harbour entrance)
    m.warps.push({ x: 55, y: 2, to: 'voltaris', tx: 140, ty: 111, dir: 'down' }, { x: 56, y: 2, to: 'voltaris', tx: 140, ty: 111, dir: 'down' });
    m.npcs.push({ id: 'subwayworker', x: 8, y: 11, look: 'clerk', dir: 'right', lines: ['The trains stopped running at night years ago. The Pokémon moved in.'] });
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
    // An alcove with a still underground pool (release 12f).
    dig(12, 19, 5, 4); rect(m, 13, 20, 3, 1, 'W'); rect(m, 13, 21, 4, 1, 'W'); rect(m, 14, 22, 2, 1, 'W');
    zone(m, 0, 0, 42, 30, 'cave');
    set(m, 20, 28, 'U'); set(m, 21, 28, 'U');
    m.warps.push({ x: 20, y: 28, to: 'valley', tx: 88, ty: 32, dir: 'down' }, { x: 21, y: 28, to: 'valley', tx: 88, ty: 32, dir: 'down' });
    // Emberstone Depths, past a ledge in the east: hotter, darker, stronger.
    // The only way in is the ledge (V) at the end of the north tunnel, which the hiker beside it keeps shut until Level 10.
    dig(24, 5, 6, 2);
    rect(m, 31, 3, 10, 3, 'D'); rect(m, 34, 3, 7, 12, 'D'); zone(m, 30, 3, 11, 3, 'depths'); zone(m, 34, 3, 7, 12, 'depths');
    rect(m, 30, 6, 4, 1, 'c'); rect(m, 33, 6, 1, 10, 'c'); set(m, 30, 4, 'c');
    set(m, 30, 5, 'V'); set(m, 29, 7, 'C');
    // At the far end of the depths, a tunnel climbs to the Emberfall Highlands (the owner, 22 Nov 2026: Emberfall's
    // gate is inside the cave). The hiker at the ledge keeps both shut until Trainer Level 10.
    set(m, 37, 15, 'U'); set(m, 38, 15, 'U');
    m.warps.push({ x: 37, y: 15, to: 'emberfall', tx: 1, ty: 34, dir: 'down' }, { x: 38, y: 15, to: 'emberfall', tx: 2, ty: 34, dir: 'down' });
    scatter(m, 0, 0, 42, 30, 'K', 0.05, 61, ['C', 'D']);
    // Keep the ways through clear of boulders.
    for (const [x, y] of [[20, 27], [21, 27], [20, 23], [20, 17], [15, 16], [9, 10], [15, 6], [21, 8], [26, 11], [31, 14], [29, 5], [30, 5], [31, 4], [31, 5], [36, 8]]) if (m.t[y][x] === 'K') m.t[y][x] = 'C';
    const npc = (id, x, y, look, dir, lines, opts = {}) => m.npcs.push(Object.assign({ id, x, y, look, dir, lines }, opts));
    npc('hiker2', 29, 7, 'hiker', 'up', ['The depths are scorching, and past them a tunnel climbs to the Emberfall Highlands. Only trainers of Level 10 and up may pass.'], { gate: 'depths', blocks: [30, 5], unlock: 10 });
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
    m.warps.push({ x: 9, y: 12, to: 'valley', tx: 108, ty: 128, dir: 'down' }, { x: 10, y: 12, to: 'valley', tx: 108, ty: 128, dir: 'down' });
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

  // ------------------------------------------------------------------ the Voltaris Training Center, inside (release 24c)
  // Modern: the lab's clean floor, a wall of screens showing each Pokémon's numbers, machines along the sides (treadmills,
  // weights, a pool tank), four training mats under lights, a lounge with a smoothie bar, glass partitions of potted
  // plants. The coach at the front desk takes Pokémon in; the Pokémon training show on the mats.
  function trainingVolt(back) {
    const m = grid(22, 16, 'Z');
    m.id = 'training_volt'; m.name = 'Voltaris Training Center'; m.indoor = true; m.lab = true; m.trainSite = 'volt';
    rect(m, 1, 2, 20, 13, 'L');
    for (let x = 2; x < 20; x += 2) set(m, x, 1, 't');                       // the wall of screens
    rect(m, 8, 3, 6, 1, 'n');                                                // the front desk
    for (const [x, y] of [[1, 3], [1, 5], [1, 7], [20, 3], [20, 5], [20, 7]]) set(m, x, y, '*'); // machines
    set(m, 18, 2, 'v'); set(m, 19, 2, 'v'); set(m, 2, 2, 'v');             // the smoothie bar and drinks
    rect(m, 3, 6, 4, 3, 'm'); rect(m, 15, 6, 4, 3, 'm'); rect(m, 3, 10, 4, 2, 'm'); rect(m, 15, 10, 4, 2, 'm');
    for (const [x, y] of [[9, 11], [12, 11]]) set(m, x, y, 'j');            // the lounge
    for (const [x, y] of [[8, 11], [10, 11], [11, 11], [13, 11]]) set(m, x, y, 'q');
    for (const [x, y] of [[7, 6], [14, 6], [7, 9], [14, 9], [1, 14], [20, 14]]) set(m, x, y, 'p');
    set(m, 9, 2, 'b'); set(m, 12, 2, 'b');                                  // trophies
    rect(m, 9, 13, 4, 1, 'r');
    set(m, 10, 15, 'e'); set(m, 11, 15, 'e'); rect(m, 10, 14, 2, 1, 'L');
    m.warps.push({ x: 10, y: 15, to: back[0], tx: back[1], ty: back[2], dir: 'down' }, { x: 11, y: 15, to: back[0], tx: back[1], ty: back[2], dir: 'down' });
    m.spots = [[4, 7], [16, 7], [4, 10], [16, 10]];
    const npc = (id, x, y, look, dir, lines, opts = {}) => m.npcs.push(Object.assign({ id, x, y, look, dir, lines }, opts));
    npc('voltcoach', 10, 2, 'engineer', 'down', ['Welcome to the Voltaris Training Center! Our machines train Pokémon faster and better than anywhere. It costs a little more, mind.'], { action: 'training', site: 'volt' });
    npc('voltdesk', 12, 2, 'scientist', 'down', ['Every rep is measured. The screens show each Pokémon’s numbers live.']);
    npc('voltrunner', 18, 12, 'jogger', 'left', ['The treadmills here go faster than my Rapidash!']);
    npc('voltlifter', 2, 12, 'trainerm', 'right', ['Seven stat points an hour. Pinewood only does four!']);
    npc('voltfan', 9, 12, 'officeworker', 'up', ['I bring my Pokémon here on my lunch break.']);
    npc('electabuzz', 6, 4, null, 'down', ['Electabuzz sparks as it shadow-boxes.'], { mon: 125, name: 'Electabuzz' });
    npc('machoke', 15, 4, null, 'down', ['Machoke counts its reps out loud.'], { mon: 67, name: 'Machoke' });
    npc('porygon2', 19, 9, null, 'left', ['Porygon2 is checking everyone’s numbers.'], { mon: 233, name: 'Porygon2' });
    return m;
  }

  // ------------------------------------------------------------------ the secret places (releases 16i-16k)
  // Three in every region, in the corners kept for them (src/wild.rs `SECRETS` says how each opens and what it
  // features). People and signs here carry what the game needs: `trainer` (a blockade trainer: blocks a tile until
  // beaten), `gateKind` night / tide / flag (blocks a tile until night, low tide, or a puzzle is solved), `secret` (the
  // place's heart: its story and its featured Pokémon), `mirror` (a mirror of the Mirror Halls puzzle), `song` (the
  // lighthouse keeper's song puzzle).
  function secretPlaces(maps) {
    const npc = (m, id, x, y, look, dir, lines, opts = {}) => m.npcs.push(Object.assign({ id, x, y, look, dir, lines }, opts));
    const mark = (m, x, y, text, opts = {}) => { m.signs.push(Object.assign({ x, y, text }, opts)); };
    // A trainer stands on plain ground of their region (never on a rock, a tree or water).
    const trainer = (m, id, x, y, look, dir, blocks) => { if (!WALK.has(m.t[y][x])) set(m, x, y, m.id === 'emberfall' ? '9' : m.id === 'azure' ? 'S' : 'G'); npc(m, id, x, y, look, dir, [], { trainer: id, blocks }); };

    // ---------------------------------------------------------------- Region 1: Verdant Valley
    const v = maps.valley;
    // Old Mill Hideout (Team Rocket): the creek's south-west woods; three of them hold the narrow way in.
    rect(v, 3, 137, 11, 10, 'G'); zone(v, 3, 137, 11, 10, 'old_mill');
    // Release 19k (the owner, 23 Nov 2026: "Old mill hideout house and environment should be more grander and castle like
    // ... you can enter inside"): the mill is now Team Rocket's keep, a stone castle with towers, the old waterwheel
    // still on its side, its millpond for a moat; through its gate, four grand halls (`rocketKeep`).
    rect(v, 3, 137, 2, 4, 'W'); rect(v, 5, 137, 8, 2, 'W');              // the millpond, round the keep's back
    const mill = { x: 5, y: 140, w: 8, h: 5, kind: 'rocketkeep', name: 'Old Mill Hideout', door: [9, 144] }; rect(v, 5, 140, 8, 5, 'H'); set(v, 9, 144, 'O'); v.buildings.push(mill);
    v.warps.push({ x: 9, y: 144, to: 'rocket_keep', tx: 19, ty: 31, dir: 'up' });
    rect(v, 3, 145, 3, 2, 'T', ['G']); rect(v, 3, 141, 2, 3, 'T', ['G']); rect(v, 11, 146, 3, 1, 'T', ['G']); // overgrown corners
    path(v, [[13, 141], [13, 145], [9, 145]], 'P', 1);                     // up to the gate
    for (const [x, y] of [[8, 145], [10, 145]]) set(v, x, y, 'l');        // torches by the gate
    rect(v, 14, 141, 6, 1, 'P');                                          // the narrow way in from the creek's bank
    for (let x = 14; x < 18; x++) { set(v, x, 140, 'E'); set(v, x, 142, 'E'); }
    trainer(v, 'rocket_mill_1', 17, 140, 'grunt', 'down', [17, 141]);
    trainer(v, 'rocket_mill_2', 15, 142, 'gruntf', 'up', [15, 141]);
    trainer(v, 'rocket_mill_3', 13, 140, 'rocketadmin', 'down', [13, 141]);
    set(v, 13, 141, 'P');
    // Clockwork Grove (a story): the forest's north-west woods, through a gap in the trees above the trail's end.
    rect(v, 120, 5, 11, 7, 'G'); zone(v, 120, 5, 11, 7, 'clockwork_grove');
    blob(v, 124, 8, 3, 2, 'T', 402, ['G']); scatter(v, 120, 5, 11, 7, 'F', 0.1, 403, ['G']);
    set(v, 130, 12, 'g'); set(v, 130, 13, 'g');
    mark(v, 126, 7, 'An old clock among the trees, its hands stopped at a minute to midnight.', { secret: 'clockwork_grove' }); set(v, 126, 7, 'Y');
    // Starfall Meadow (only at night): the ridge's north-west hill; the stargazer lets you up after dark.
    rect(v, 64, 5, 11, 8, 'G'); zone(v, 64, 5, 11, 8, 'starfall_meadow');
    scatter(v, 64, 5, 11, 8, 'F', 0.18, 404, ['G']); blob(v, 69, 10, 3, 1.5, 'T', 405, ['G']);
    rect(v, 75, 9, 8, 1, 'P');
    for (let x = 75; x < 80; x++) { if (v.t[8][x] !== 'M') set(v, x, 8, 'E'); if (v.t[10][x] !== 'M') set(v, x, 10, 'E'); }
    set(v, 77, 8, 'G'); npc(v, 'stargazer', 77, 8, 'elder', 'down', ['The path up Starfall Hill only shows itself under the stars. Come back at night!'], { gateKind: 'night', blocks: [76, 9] });
    mark(v, 68, 7, 'Starfall Hill. On clear nights, the stars feel close enough to touch.', { secret: 'starfall_meadow' }); set(v, 68, 7, 'Y');

    // ---------------------------------------------------------------- Region 2: Emberfall Highlands
    const e = maps.emberfall;
    // Ember Sanctum (Team Rocket): a long hall below Magma Pass, through its south wall.
    rect(e, 52, 144, 86, 4, '9'); zone(e, 52, 144, 86, 4, 'ember_sanctum');
    for (let x = 56; x < 136; x += 8) { set(e, x, 144, 'i'); set(e, x, 147, 'i'); }
    for (let x = 60; x < 134; x += 12) rect(e, x, 145, 3, 2, '2');
    rect(e, 95, 138, 1, 6, '9');                                          // the way down through the wall
    for (let y = 138; y < 142; y++) { set(e, 94, y, 'K'); set(e, 96, y, 'K'); }
    trainer(e, 'rocket_sanctum_1', 96, 138, 'grunt', 'left', [95, 138]);
    trainer(e, 'rocket_sanctum_2', 94, 140, 'gruntf', 'right', [95, 140]);
    trainer(e, 'rocket_sanctum_3', 96, 144, 'rocketadmin', 'left', [95, 144]);
    set(e, 95, 146, 'Y'); mark(e, 95, 146, 'The sanctum\'s flame, burning as it has for a thousand years.', { secret: 'ember_sanctum' });
    // Wishing Spring (a story): Ember Springs' far corner, down a path from the springs' road.
    rect(e, 185, 135, 13, 13, '1'); zone(e, 185, 135, 13, 13, 'wishing_spring');
    blob(e, 191, 142, 3.5, 2.5, '5', 406, ['1']); scatter(e, 185, 135, 13, 13, '2', 0.12, 407, ['1']);
    rect(e, 190, 122, 2, 13, '9');
    set(e, 191, 139, 'Y'); mark(e, 191, 139, 'A spring of perfectly still water, its floor glittering with old coins.', { secret: 'wishing_spring' });
    // Mirror Halls (a puzzle): a sealed hall in Obsidian Cavern's far north-west, behind a door of glass.
    const o = maps.obsidian;
    rect(o, 2, 2, 5, 10, '7'); rect(o, 8, 2, 7, 10, '7'); rect(o, 7, 6, 1, 1, '7'); rect(o, 15, 6, 2, 2, '7');
    zone(o, 2, 2, 5, 10, 'mirror_halls');
    for (const [i, x, y, c] of [[0, 9, 2, 'red'], [1, 13, 2, 'gold'], [2, 9, 11, 'white'], [3, 13, 11, 'blue']]) { set(o, x, y, '8'); mark(o, x, y, `A tall mirror with a ${c} frame.`, { mirror: i, colour: c }); }
    set(o, 11, 3, 'Y'); mark(o, 11, 3, 'Carved in the glass: "Dawn breaks red, the sun climbs gold, noon burns white, the night falls blue."');
    set(o, 7, 5, '7'); npc(o, 'glasssage', 7, 5, 'elder', 'down', ['The door of glass opens only for one who touches the mirrors in the order of the day.'], { gateKind: 'flag', flag: 'mirror_halls', blocks: [7, 6] });
    set(o, 3, 6, 'Y'); mark(o, 3, 6, 'The heart of the Mirror Halls. Every reflection here faces you.', { secret: 'mirror_halls' });
    for (const [x, y] of [[16, 6], [16, 7]]) set(o, x, y, '7');
    path(o, [[16, 7], [24, 7], [24, 14]], '7', 2);                         // joined to the halls

    // ---------------------------------------------------------------- Region 3: Azure Coast
    const a = maps.azure;
    // Blacktide Cove (the Blacktide Crew): the jungle's far north-east, along a narrow track.
    rect(a, 191, 3, 15, 14, 'S'); zone(a, 191, 3, 15, 14, 'blacktide_cove');
    blob(a, 202, 9, 4, 5, 'W', 408, ['S']); scatter(a, 191, 3, 15, 14, 'f', 0.06, 409, ['S']); blob(a, 195, 13, 2.5, 1.5, 'T', 410, ['S']);
    rect(a, 172, 14, 19, 1, '6');
    for (let x = 180; x < 191; x++) { set(a, x, 13, 'E'); set(a, x, 15, 'E'); }
    trainer(a, 'pirate_deckhand', 182, 13, 'pirate', 'down', [182, 14]);
    trainer(a, 'pirate_gunner', 185, 15, 'pirate2', 'up', [185, 14]);
    trainer(a, 'pirate_captain', 188, 13, 'captain', 'down', [188, 14]);
    set(a, 199, 9, 'Y'); mark(a, 199, 9, 'The cove\'s deepest pool, marked on the Blacktide Crew\'s chart.', { secret: 'blacktide_cove' });
    // Silent Lighthouse (a puzzle): the keeper remembers the lighthouse's song; play it to light the lamp.
    for (let y = 120; y < 140; y++) for (let x = 186; x < 210; x++) if (inb(a, x, y) && 'STGM'.includes(a.t[y][x]) && Math.abs(x - 196) + Math.abs(y - 130) < 10) a.z[y][x] = 'silent_lighthouse';
    const keeper = a.npcs.find((n) => n.id === 'keeper'); if (keeper) Object.assign(keeper, { song: 'silent_lighthouse', lines: ['The lighthouse has been dark for years. It only shines for its old song.', 'The song is carved by the door: Mi, Re, Do, Re, Mi, Mi, Mi.'] });
    set(a, 196, 131, 'Y'); mark(a, 196, 131, 'Carved by the lighthouse door: "Mi, Re, Do, Re, Mi, Mi, Mi."', { secret: 'silent_lighthouse' });
    // Diamond Grotto (low tide): a rocky islet west of the island, reached by a sandbar from Seabreeze's dock.
    blob(a, 62, 136, 6, 4, 'S', 411, ['W']); blob(a, 62, 136, 7.5, 5.5, 'M', 412, ['W'], 0.25); zone(a, 55, 130, 15, 12, 'diamond_grotto');
    for (let y = 130; y < 142; y++) for (let x = 55; x < 70; x++) if (a.t[y][x] === 'W') a.z[y][x] = '';
    rect(a, 41, 136, 18, 1, 'S'); for (let x = 41; x < 56; x++) a.z[136][x] = '';
    set(a, 41, 137, '6'); npc(a, 'boatman', 41, 137, 'fisher', 'up', ['The sandbar to the grotto only shows at low tide. The sea covers it again soon after!'], { gateKind: 'tide', blocks: [41, 136] });
    set(a, 63, 134, 'Y'); mark(a, 63, 134, 'A grotto whose walls glitter like a night sky.', { secret: 'diamond_grotto' });
    // ================================================================ Regions 4 to 6 (release 23a)
    // The owner, 23 Nov 2026: "continue with Regions 4–6: each region's gym, arena, Poké Tool Shop, wandering trainers,
    // Pokémon sightings, three secret places and lore." Each in the corners kept for them.

    // ---------------------------------------------------------------- Region 4: Frostveil Tundra
    const f = maps.frostveil;
    // Frostfang Camp (the Frostfang Poachers): the taiga's far north-west corner, down the trappers' narrow track.
    rect(f, 4, 4, 13, 11, 'G'); zone(f, 4, 4, 13, 11, 'frostfang_camp');
    scatter(f, 4, 4, 13, 11, 'T', 0.16, 801, ['G']);
    rect(f, 17, 3, 1, 13, 'E');                                            // trees close the camp's open side
    for (const [x, y] of [[6, 6], [13, 6], [6, 12], [13, 12]]) set(f, x, y, '&'); // the poachers' tents
    for (const [x, y] of [[9, 6], [11, 6]]) set(f, x, y, 'K');               // their crates
    rect(f, 16, 9, 8, 1, 'P');                                             // the trappers' track in from the taiga
    for (let x = 17; x < 24; x++) { set(f, x, 8, 'E'); set(f, x, 10, 'E'); }
    trainer(f, 'poacher_trapper', 22, 8, 'poacher', 'down', [22, 9]);
    trainer(f, 'poacher_hunter', 20, 10, 'poacher2', 'up', [20, 9]);
    trainer(f, 'poacher_boss', 18, 8, 'poacherboss', 'down', [18, 9]);
    set(f, 10, 9, 'Y'); mark(f, 10, 9, 'The poachers’ cages, empty and open. Something stirs under the snow beside them.', { secret: 'frostfang_camp' });
    // Aurora Shrine (a story): out on the Everfrost Glacier's far north-east, through a gap in the trees.
    rect(f, 163, 5, 12, 10, 'S'); zone(f, 162, 4, 14, 12, 'aurora_shrine');
    set(f, 162, 9, 'S'); set(f, 162, 10, 'S');
    const shrine = { x: 166, y: 5, w: 7, h: 3, kind: 'shrine', name: 'Aurora Shrine', door: [-1, -1] }; rect(f, 166, 5, 7, 3, 'H'); f.buildings.push(shrine);
    for (const [x, y] of [[165, 9], [173, 9], [165, 13], [173, 13]]) set(f, x, y, ',');  // stone lanterns
    for (const [x, y] of [[163, 5], [174, 5], [163, 14], [174, 14]]) set(f, x, y, '~');  // ice crystals
    set(f, 169, 9, 'Y'); mark(f, 169, 9, 'Aurora Shrine. The shrine maidens say the aurora itself built it.', { secret: 'aurora_shrine' });
    // Moonfrost Hollow (only at night): the steppe's far south-east corner; the watcher lets people in after dark.
    rect(f, 164, 134, 11, 11, 'G'); zone(f, 163, 133, 13, 13, 'moonfrost_hollow');
    scatter(f, 164, 134, 11, 11, 'T', 0.14, 802, ['G']);
    blob(f, 168, 137, 2.5, 1.5, 'W', 803, ['G', 'T']);
    for (const [x, y] of [[165, 135], [173, 135], [165, 143], [173, 143]]) set(f, x, y, '~');
    set(f, 163, 139, 'G');
    set(f, 162, 138, 'G'); npc(f, 'moonwatcher', 162, 138, 'woodsman', 'down', ['The hollow past these trees only opens on frozen nights, when the ice glows. Come back after dark!'], { gateKind: 'night', blocks: [163, 139], opened: 'The ice is glowing. The hollow is open: go on in!' });
    set(f, 170, 141, 'Y'); mark(f, 170, 141, 'Moonfrost Hollow. On frozen nights the ice here glows like the moon.', { secret: 'moonfrost_hollow' });

    // ---------------------------------------------------------------- Region 5: Duskmire Marsh
    const d = maps.duskmire;
    // Hollowgrave Manor (the Mirewraith Gang): Witherwood's far north-west corner, up an old carriage track.
    rect(d, 40, 4, 13, 11, 'G'); zone(d, 40, 4, 13, 11, 'hollowgrave_manor');
    scatter(d, 40, 4, 13, 11, 'T', 0.16, 811, ['G']);
    rect(d, 53, 3, 1, 13, 'E');
    const manor = { x: 42, y: 5, w: 7, h: 4, kind: 'ruin', name: 'Hollowgrave Manor', door: [-1, -1] }; rect(d, 42, 5, 7, 4, 'H'); d.buildings.push(manor);
    for (const [x, y] of [[41, 11], [44, 13], [47, 11], [50, 13]]) set(d, x, y, 'K'); // old gravestones
    for (const [x, y] of [[50, 6], [50, 9]]) set(d, x, y, ',');
    rect(d, 52, 9, 8, 1, 'P');
    for (let x = 53; x < 60; x++) { set(d, x, 8, 'E'); set(d, x, 10, 'E'); }
    trainer(d, 'wraith_lookout', 58, 8, 'wraith', 'down', [58, 9]);
    trainer(d, 'wraith_smuggler', 56, 10, 'wraith2', 'up', [56, 9]);
    trainer(d, 'wraith_boss', 54, 8, 'wraithboss', 'down', [54, 9]);
    set(d, 45, 10, 'Y'); mark(d, 45, 10, 'The manor’s cellar door, hanging off one hinge. Something moves down there.', { secret: 'hollowgrave_manor' });
    // Lantern Isle (a puzzle): east of the Sunken Hamlet's track, an isle in a still pond; four lanterns on the shore.
    rect(d, 165, 4, 13, 8, 'W'); zone(d, 165, 4, 13, 8, 'lantern_isle');
    rect(d, 168, 5, 7, 5, 'G'); scatter(d, 168, 5, 7, 5, 'T', 0.25, 812, ['G']);
    rect(d, 172, 12, 4, 2, 'P'); for (let y = 12; y < 14; y++) for (let x = 172; x < 176; x++) d.z[y][x] = 'sunken_hamlet';
    set(d, 171, 11, 'Q'); set(d, 172, 11, 'Q'); set(d, 171, 10, 'Q'); d.z[11][171] = 'lantern_isle'; d.z[11][172] = 'lantern_isle';
    for (const [i, x, c] of [[1, 165, 'blue'], [3, 167, 'gold'], [0, 169, 'violet'], [2, 171, 'green']]) { set(d, x, 14, ','); mark(d, x, 14, `An old lantern with ${c === 'gold' ? 'a gold' : `a ${c}`} glass.`, { mirror: i, colour: c, puzzle: 'lantern_isle', what: 'lantern' }); }
    set(d, 174, 14, 'Y'); mark(d, 174, 14, 'Carved on a post: "Light us as the night goes by: violet at dusk, blue at midnight, green in the small hours, gold at dawn."');
    npc(d, 'fogkeeper', 172, 11, 'elder', 'left', ['Fog hides the isle until its lanterns are lit, in the order the post tells.'], { gateKind: 'flag', flag: 'lantern_isle', blocks: [171, 11], opened: 'The fog has lifted. Go on across to the isle.' });
    set(d, 171, 6, 'Y'); mark(d, 171, 6, 'A little stone shrine on the isle. Its lamp has been dark for a hundred years.', { secret: 'lantern_isle' });
    // The Drowned Bell (only at night): Lantern Fen's far south-east corner, a sunken bell tower in a black pool.
    rect(d, 166, 136, 11, 11, 'G'); zone(d, 165, 135, 13, 13, 'drowned_bell');
    blob(d, 172, 141, 4, 4, 'W', 813, ['G']);
    for (let y = 136; y < 147; y++) for (let x = 166; x < 177; x++) if (d.t[y][x] === 'G' && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => d.t[y + b] && d.t[y + b][x + a] === 'W') && (x + y) % 3) set(d, x, y, 'R');
    const tower = { x: 173, y: 136, w: 4, h: 5, kind: 'clocktower', name: 'Drowned Bell Tower', door: [-1, -1] }; rect(d, 173, 136, 4, 5, 'H'); d.buildings.push(tower);
    rect(d, 165, 140, 6, 1, 'Q');
    set(d, 164, 139, 'G'); npc(d, 'bellringer', 164, 139, 'elder', 'down', ['I rang the chapel bell for fifty years before the marsh took it. It still rings, you know. Only at night.'], { gateKind: 'night', blocks: [165, 140], opened: 'Listen... the bell! It’s night. Go on, the boardwalk is safe.' });
    set(d, 171, 140, 'Y'); mark(d, 171, 140, 'The drowned bell, just under the black water. Its rope still floats on top.', { secret: 'drowned_bell' });

    // ---------------------------------------------------------------- Region 6: Voltaris City
    const vc = maps.voltaris;
    // Reactor Core (Team Rocket): fenced off at the east end of the Gigawatt Plant's grounds, up a single walkway.
    rect(vc, 136, 36, 13, 11, 'X'); rect(vc, 137, 37, 11, 9, 'L'); zone(vc, 137, 37, 11, 9, 'reactor_core');
    for (const [x, y] of [[138, 38], [146, 38], [138, 44], [146, 44]]) set(vc, x, y, '|');
    for (const [x, y] of [[140, 38], [144, 38]]) set(vc, x, y, 'i');
    set(vc, 142, 46, 'L'); vc.z[46][142] = 'reactor_core';
    rect(vc, 142, 47, 1, 8, 'P'); for (let y = 47; y < 55; y++) { set(vc, 141, y, 'X'); set(vc, 143, y, 'X'); }
    trainer(vc, 'rocket_core_1', 141, 53, 'grunt', 'right', [142, 53]);
    trainer(vc, 'rocket_core_2', 143, 51, 'gruntf', 'left', [142, 51]);
    trainer(vc, 'rocket_core_3', 141, 49, 'rocketadmin', 'right', [142, 49]);
    set(vc, 142, 40, 'Y'); mark(vc, 142, 40, 'The reactor core, humming behind thick glass. Something inside is glowing.', { secret: 'reactor_core' });
    // The Genesis Vault (a puzzle): inside the Genetics Lab, closed for years (`genesisLab`).
    const glab = vc.buildings.find((b) => b.name === 'Genetics Lab');
    if (glab) { glab.door = [24, 10]; set(vc, 24, 10, 'O'); vc.warps.push({ x: 24, y: 10, to: 'genesis_lab', tx: 9, ty: 13, dir: 'up' }); }
    // Platform Zero (a story): off the subway's short north tunnel, a platform on no map.
    const u = maps.underline;
    rect(u, 40, 3, 12, 5, 'C'); zone(u, 40, 3, 12, 5, 'platform_zero');
    rect(u, 41, 4, 10, 2, 'L');
    rect(u, 40, 6, 12, 2, 'D');
    set(u, 50, 4, 'Y'); mark(u, 50, 4, 'Platform Zero. The clock above it stopped at 0:00 fifty years ago.', { secret: 'platform_zero' });
    set(u, 37, 9, 'C'); u.npcs.push({ id: 'oldcrew', x: 37, y: 9, look: 'clerk', dir: 'up', lines: ['Up this tunnel is a platform that isn’t on any map. Platform Zero, the old crews called it.', 'The last train never came. Some nights you can still hear it.'] });
  }

  // ------------------------------------------------------------------ the gateways to other regions (release 19l)
  // The owner, 23 Nov 2026: "Make the entrance going towards the region 2 and 3 recognizable. New player will never guess
  // they are entrances." Each way to another region gets a great arch over it with the region's name (themed: basalt and
  // braziers for the highlands, driftwood, rope and sailcloth for the coast), light shimmering in the passage, a mark on
  // the minimap and a word the first time a trainer comes near. The arch's two posts stand on (x0, y) and (x1, y).
  function gateway(m, g) {
    m.gates = m.gates || []; m.under = m.under || {}; g.map = m.id;
    for (const x of [g.x0, g.x1]) { m.under[`${x},${g.y}`] = m.t[g.y][x]; set(m, x, g.y, '='); }
    m.gates.push(g);
  }
  // Frostbite Pass (release 20a): up out of the Ash Steppe's north edge to Region 4; two guards keep it until Trainer
  // Level 30.
  function frostbitePass(e) {
    rect(e, 168, 0, 4, 12, '9');
    for (let y = 0; y < 10; y++) { if (e.t[y][167] !== '9') e.t[y][167] = 'M'; if (e.t[y][172] !== '9') e.t[y][172] = 'M'; }
    e.warps.push({ x: 169, y: 0, to: 'frostveil', tx: 89, ty: 148, dir: 'up' }, { x: 170, y: 0, to: 'frostveil', tx: 90, ty: 148, dir: 'up' });
    e.npcs.push({ id: 'frostguard', x: 168, y: 1, look: 'hiker', dir: 'right', lines: ['Frostbite Pass climbs to the Frostveil Tundra. Only trainers of Level 30 and up may go on.'], gate: 'frost', blocks: [169, 1], unlock: 30 });
    e.npcs.push({ id: 'frostguard2', x: 171, y: 1, look: 'jenny', dir: 'left', lines: ['Snow ahead! The tundra opens to trainers of Level 30 and up.'], gate: 'frost', blocks: [170, 1], unlock: 30 });
    e.signs.push({ x: 173, y: 11, text: 'North: Frostbite Pass to the Frostveil Tundra (Region 4). Trainers of Level 30 and up.' }); set(e, 173, 11, 'Y');
  }
  // The road east to Region 5 (release 21a): out of the Howling Steppe's east edge, two guards until Trainer Level 45.
  function marshRoad(f) {
    rect(f, 151, 115, 29, 2, 'P'); for (let x = 151; x < 180; x++) { if (f.t[114][x] === 'E' || f.t[114][x] === 'M') f.t[114][x] = 'G'; if (f.t[117][x] === 'E') f.t[117][x] = 'G'; }
    for (let y = 115; y <= 116; y++) for (let x = 151; x < 180; x++) f.z[y][x] = 'howling_steppe';
    f.warps.push({ x: 179, y: 115, to: 'duskmire', tx: 1, ty: 73, dir: 'right' }, { x: 179, y: 116, to: 'duskmire', tx: 1, ty: 74, dir: 'right' });
    f.npcs.push({ id: 'marshguard', x: 177, y: 114, look: 'hiker', dir: 'down', lines: ['The road east goes down into Duskmire Marsh. Only trainers of Level 45 and up may go on.'], gate: 'marsh', blocks: [177, 115], unlock: 45 });
    f.npcs.push({ id: 'marshguard2', x: 177, y: 117, look: 'jenny', dir: 'up', lines: ['Fog ahead! The marsh is open to trainers of Level 45 and up.'], gate: 'marsh', blocks: [177, 116], unlock: 45 });
  }
  // The road east to Region 6 (release 22a): out of Duskmire's east edge past Mire Barrow, two guards until Level 60.
  function cityRoad(d) {
    rect(d, 149, 77, 31, 2, 'P'); for (let x = 149; x < 180; x++) { for (const y of [76, 79]) if (d.t[y][x] === 'E' || d.t[y][x] === 'W') d.t[y][x] = 'G'; d.z[77][x] = 'sunken_hamlet'; d.z[78][x] = 'sunken_hamlet'; }
    // Release 25d: Voltaris City is entered through its gate in Pinewood Village now; this road ends at a barrier.
    for (const y of [76, 77, 78, 79]) d.t[y][179] = 'X';
    d.t[76][177] = 'Y'; d.signs.push({ x: 177, y: 76, text: 'Road closed. Voltaris City is reached through the Voltaris City gate in Pinewood Village.' });
  }
  function gateways(maps) {
    const v = maps.valley, c = maps.cave;
    // Release 26b: Region 7.
    gateway(maps.voltaris, { x0: 31, x1: 38, y: 144, label: 'SOLSTICE DESERT', sub: 'REGION 7', theme: 'city', glow: [[34, 149], [35, 149]], region: 'Solstice Desert', level: 75,
      hint: 'The road south leads to Region 7, the Solstice Desert.' });
    gateway(maps.solstice, { x0: 86, x1: 93, y: 3, label: 'VOLTARIS CITY', sub: 'REGION 6', theme: 'ember', glow: [[89, 0], [90, 0]], region: 'Solstice Desert', level: 75,
      hint: 'Welcome to the Solstice Desert, Region 7! Sunspire Town is just ahead: water, shade and a Poké Center.' });
    // Release 26c: Region 8, at the top of the Temple Of The Sun's stair.
    gateway(maps.celestial, { x0: 77, x1: 82, y: 134, label: 'SOLSTICE DESERT', sub: 'REGION 7', theme: 'frost', glow: [[79, 139], [80, 139]], region: 'Celestial Highlands', level: 90,
      hint: 'Welcome to the Celestial Highlands, Region 8! Haloreach is just ahead. Watch for Dynamax Pokémon.' });
    // Release 25d: through the Voltaris City gate, the road runs off Pinewood's east edge into the city.
    for (const y of [120, 121]) v.t[y][175] = 'A';
    v.warps.push({ x: 175, y: 120, to: 'voltaris', tx: 1, ty: 76, dir: 'right' }, { x: 175, y: 121, to: 'voltaris', tx: 1, ty: 77, dir: 'right' });
    gateway(maps.voltaris, { x0: 5, x1: 9, y: 74, label: 'VERDANT VALLEY', sub: 'REGION 1', theme: 'city', glow: [[0, 76], [0, 77]], region: 'Voltaris City', level: 60,
      hint: 'Welcome to Voltaris City, Region 6! Mind the traffic: cross at the stripes.' });
    gateway(maps.frostveil, { x0: 168, x1: 172, y: 114, label: 'DUSKMIRE MARSH', sub: 'REGION 5', theme: 'marsh', glow: [[179, 115], [179, 116]], region: 'Duskmire Marsh', level: 45,
      hint: 'The road east goes down to Region 5, Duskmire Marsh.' });
    gateway(maps.duskmire, { x0: 8, x1: 13, y: 72, label: 'FROSTVEIL TUNDRA', sub: 'REGION 4', theme: 'marsh', glow: [[0, 73], [0, 74]], region: 'Duskmire Marsh', level: 45,
      hint: 'Welcome to Duskmire Marsh, Region 5. Murkhollow Town is east along the road.' });
    gateway(maps.emberfall, { x0: 167, x1: 172, y: 9, label: 'FROSTVEIL TUNDRA', sub: 'REGION 4', theme: 'frost', glow: [[169, 0], [170, 0], [169, 9], [170, 9]], region: 'Frostveil Tundra', level: 30,
      hint: 'Frostbite Pass climbs north to Region 4, the Frostveil Tundra.' });
    gateway(maps.frostveil, { x0: 97, x1: 100, y: 28, label: 'HOSHIYUKI', sub: 'VILLAGE', theme: 'torii', glow: [], region: 'Frostveil Tundra', level: 30,
      hint: 'Hoshiyuki Village, on Aurora Summit: a shrine, an onsen and tea above the clouds.' });
    gateway(maps.frostveil, { x0: 87, x1: 92, y: 138, label: 'EMBERFALL HIGHLANDS', sub: 'REGION 2', theme: 'frost', glow: [[89, 139], [90, 139]], region: 'Frostveil Tundra', level: 30,
      hint: 'Welcome to the Frostveil Tundra, Region 4! Snowcrest Town is just ahead.' });
    gateway(v, { x0: 86, x1: 90, y: 31, label: 'EMBERFALL HIGHLANDS', sub: 'VIA EMBERSTONE CAVE', theme: 'ember', glow: [[88, 30]], region: 'Emberfall Highlands', level: 10,
      hint: 'Through Emberstone Cave lies the road to Region 2, the Emberfall Highlands.' });
    gateway(c, { x0: 36, x1: 39, y: 14, label: 'EMBERFALL HIGHLANDS', sub: 'REGION 2', theme: 'ember', glow: [[37, 15], [38, 15]], region: 'Emberfall Highlands', level: 10,
      hint: 'The tunnel ahead climbs to Region 2, the Emberfall Highlands.' });
    gateway(v, { x0: 15, x1: 21, y: 8, label: 'AZURE COAST', sub: 'REGION 3', theme: 'coast', glow: [[14, 0], [15, 0], [17, 8], [18, 8], [19, 8]], region: 'Azure Coast', level: 20,
      hint: 'The beach path north is the way to Region 3, the Azure Coast.' });
    const board = v.signs.find((s) => s.x === 87 && s.y === 34);
    if (board) board.text = 'Emberstone Cave: the way to Region 2, the Emberfall Highlands. The cave opens at Trainer Level 5, the highlands at Level 10.';
    const fork = v.signs.find((s) => s.x === 113 && s.y === 85);
    if (fork) fork.text = 'North: Emberstone Cave and the road to the Emberfall Highlands (Region 2). West: Crystal Lake and the beach path to the Azure Coast (Region 3). East: Mosswood Forest.';
  }

  // ------------------------------------------------------------------ the Old Mill Hideout, inside (release 19k)
  // Team Rocket's keep: the Entrance Hall (a red carpet between pillars and banners), the Great Hall to the west (long
  // tables for the grunts' feasts), the Laboratory to the east (their machines and tanks), and up the stair the Throne
  // Room (pillars, Persian statues, the throne where the Old Mill's secret waits). Wild Pokémon left behind by Team
  // Rocket lurk on the cracked floor of the three outer halls, Lv. 30 to 50 (data/wild_regions.json keep_*).
  function rocketKeep(back) {
    const m = grid(40, 34, 'Z');
    m.id = 'rocket_keep'; m.name = 'Old Mill Hideout'; m.indoor = true; m.keep = true;
    const room = (x, y, w, h, zid) => { rect(m, x, y, w, h, 'L'); if (zid) zone(m, x, y, w, h, zid); };
    room(14, 22, 12, 10, 'keep_entry');   // the Entrance Hall
    room(2, 20, 11, 12, 'keep_hall');     // the Great Hall
    room(27, 20, 11, 12, 'keep_lab');     // the Laboratory
    room(11, 2, 18, 16, 'keep_throne');   // the Throne Room
    rect(m, 19, 18, 2, 4, 'L'); zone(m, 19, 18, 2, 4, 'keep_entry');       // the stair up to the throne
    for (const y of [26, 27]) { set(m, 13, y, 'L'); set(m, 26, y, 'L'); m.z[y][13] = 'keep_entry'; m.z[y][26] = 'keep_entry'; } // doorways west and east
    rect(m, 19, 18, 2, 14, 'r'); rect(m, 19, 4, 2, 14, 'r');               // the red carpet, door to throne
    rect(m, 16, 3, 8, 1, 'r');                                             // the dais
    set(m, 19, 3, '$'); set(m, 20, 3, '$');                                // the throne
    for (const [x, y] of [[13, 4], [26, 4], [13, 9], [26, 9], [13, 14], [26, 14], [15, 23], [24, 23], [15, 29], [24, 29]]) set(m, x, y, '#'); // pillars
    for (const [x, y] of [[16, 7], [23, 7], [16, 12], [23, 12], [3, 21], [11, 21]]) set(m, x, y, '&');       // Persian statues
    for (let x = 4; x <= 10; x += 3) for (const y of [24, 28]) { set(m, x, y, 'j'); set(m, x, y - 1, 'q'); set(m, x, y + 1, 'q'); } // the feast tables
    for (const [x, y] of [[28, 20], [30, 20], [32, 20], [34, 20], [36, 20], [37, 24], [37, 27], [28, 31], [36, 31]]) set(m, x, y, '*'); // machines and tanks
    // Cracked floor where wild Pokémon lurk (never on the carpet or by the door).
    const cracks = [[12, 5, 3, 3], [25, 5, 3, 3], [12, 15, 4, 2], [24, 15, 4, 2], [22, 9, 2, 2], [2, 29, 4, 2], [8, 21, 3, 2], [11, 30, 2, 1], [28, 22, 4, 2], [33, 28, 4, 2], [29, 26, 2, 2]];
    for (const [x, y, w, h] of cracks) rect(m, x, y, w, h, 'D', ['L']);
    set(m, 19, 32, 'e'); set(m, 20, 32, 'e');
    m.warps.push({ x: 19, y: 32, to: back[0], tx: back[1], ty: back[2], dir: 'down' }, { x: 20, y: 32, to: back[0], tx: back[1], ty: back[2], dir: 'down' });
    // Chandeliers (drawn over the halls).
    m.chandeliers = [[19.5, 7], [19.5, 13], [7, 25], [32, 25], [19.5, 26]];
    const npc = (id, x, y, look, dir, lines) => m.npcs.push({ id, x, y, look, dir, lines });
    npc('keep_grunt', 17, 25, 'grunt', 'right', ['You got past the guards at the gate? The boss will hear about this!', 'We left a lot of our Pokémon behind when we moved out. They don’t take kindly to visitors.']);
    npc('keep_cook', 7, 30, 'gruntf', 'up', ['The Great Hall was for our victory feasts. We never did have one.', 'Mind the cracks in the floor. Things live down there now.']);
    npc('keep_scientist', 34, 23, 'elder', 'left', ['These machines were meant to make Pokémon stronger. All they did was make them angrier.', 'Koffing and Magnemite still drift between the tanks. Careful!']);
    m.signs.push({ x: 19, y: 3, text: 'The keep’s throne, carved with a great red R.', secret: 'old_mill' }, { x: 20, y: 3, text: 'The keep’s throne, carved with a great red R.', secret: 'old_mill' });
    return m;
  }

  // ------------------------------------------------------------------ the towns' new buildings (release 19b)
  // The owner, 23 Nov 2026: a Poké Tool Shop (then a gym and a battle arena) in every region, "inside a town". Pinewood
  // had no room left, so Victory Row, a walled quarter, is cleared from the forest just south of the village, through a
  // gate in its south fence; Cinderpeak Town and Azureport City build on free ground inside the town.
  const townBuilding = (m, x, y, w, h, kind, name) => { rect(m, x, y, w, h, 'H'); const dx = x + Math.floor(w / 2); set(m, dx, y + h - 1, 'O'); const b = { x, y, w, h, kind, name, door: [dx, y + h - 1] }; m.buildings.push(b); return b; };
  // A Poké Tool Shop, inside: shelves of tools, the counter and its clerk, a bench, the way out at the bottom.
  function toolShop(id, name, back, clerk, chat) {
    const m = grid(14, 10, 'Z');
    m.id = id; m.name = name; m.indoor = true;
    rect(m, 1, 2, 12, 7, 'w');
    for (const x of [2, 3, 10, 11]) set(m, x, 1, 'b');
    set(m, 6, 1, 't'); set(m, 7, 1, 't');
    rect(m, 4, 3, 6, 1, 'n');
    for (const [x, y] of [[1, 2], [12, 2], [1, 8], [12, 8]]) set(m, x, y, 'p');
    set(m, 1, 5, 'q'); set(m, 1, 6, 'q'); set(m, 12, 5, 'v');
    rect(m, 6, 6, 2, 2, 'r');
    set(m, 6, 8, 'e'); set(m, 7, 8, 'e');
    m.warps.push({ x: 6, y: 8, to: back[0], tx: back[1], ty: back[2], dir: 'down' }, { x: 7, y: 8, to: back[0], tx: back[1], ty: back[2], dir: 'down' });
    const npc = (nid, x, y, look, dir, lines, opts = {}) => m.npcs.push(Object.assign({ id: nid, x, y, look, dir, lines }, opts));
    npc('toolclerk', 7, 2, clerk, 'down', ['Welcome to the Poké Tool Shop! Tools for your Pokémon to wear: three each, and three alike make one of the next tier.'], { action: 'tools' });
    npc('toolfan', 10, 6, 'villager1', 'left', chat);
    return m;
  }
  // A gym (release 19d): a climb from the door to the Hearthwarden through four walls, each with one way through, kept
  // by a thing to break (src/wild/field.rs) or a gym trainer who stands aside once beaten (src/wild/gyms.rs).
  function gymHall(id, name, back, g) {
    const m = grid(15, 22, 'Z');
    m.id = id; m.name = name; m.indoor = true;
    rect(m, 1, 2, 13, 19, g.floor);
    for (const [y, gap] of [[17, 7], [13, 11], [9, 3], [5, 7]]) { rect(m, 1, y, 13, 1, g.wall); set(m, gap, y, g.floor); }
    for (const [x, y] of [[1, 2], [13, 2], [1, 18], [13, 18], [13, 10], [1, 14], [13, 6]]) set(m, x, y, g.deco);
    set(m, 3, 1, 'b'); set(m, 11, 1, 'b'); set(m, 6, 1, 't'); set(m, 8, 1, 't');
    set(m, 7, 20, 'e'); set(m, 8, 20, 'e');
    m.warps.push({ x: 7, y: 20, to: back[0], tx: back[1], ty: back[2], dir: 'down' }, { x: 8, y: 20, to: back[0], tx: back[1], ty: back[2], dir: 'down' });
    const npc = (nid, x, y, look, dir, lines, opts = {}) => m.npcs.push(Object.assign({ id: nid, x, y, look, dir, lines }, opts));
    npc(`${id}_guide`, 5, 19, 'attendant', 'right', g.guide, { action: 'gymguide', gym: g.gym });
    npc(g.t1[0], 12, 14, g.t1[1], 'left', [], { trainer: g.t1[0], blocks: [11, 13] });
    npc(g.t2[0], 8, 6, g.t2[1], 'left', [], { trainer: g.t2[0], blocks: [7, 5] });
    npc(g.warden[0], 7, 2, g.warden[1], 'down', [], { trainer: g.warden[0] });
    return m;
  }
  // A battle arena (release 19e): the ring in the middle with its five Ladder challengers round it, the Daily Cup's
  // steward and the AP Exchange at the counters, the champions' board, seats along the walls.
  function arenaHall(id, name, back, a) {
    const m = grid(21, 17, 'Z');
    m.id = id; m.name = name; m.indoor = true;
    rect(m, 1, 2, 19, 14, 'L');
    rect(m, 6, 6, 9, 5, 'r');
    for (let x = 1; x < 20; x += 1) if (x < 3 || x > 17) { set(m, x, 6, 'q'); set(m, x, 9, 'q'); }
    for (const x of [8, 9, 11, 12]) set(m, x, 1, 't');
    set(m, 1, 1, 'b'); set(m, 19, 1, 'b');
    rect(m, 2, 3, 5, 1, 'n'); rect(m, 14, 3, 5, 1, 'n');
    for (const [x, y] of [[1, 2], [19, 2], [1, 14], [19, 14]]) set(m, x, y, 'p');
    set(m, 10, 15, 'e'); set(m, 11, 15, 'e');
    m.warps.push({ x: 10, y: 15, to: back[0], tx: back[1], ty: back[2], dir: 'down' }, { x: 11, y: 15, to: back[0], tx: back[1], ty: back[2], dir: 'down' });
    const npc = (nid, x, y, look, dir, lines, opts = {}) => m.npcs.push(Object.assign({ id: nid, x, y, look, dir, lines }, opts));
    npc(`${id}_steward`, 4, 2, 'attendant', 'down', [`Welcome to the ${name}! The Daily Cup: eight trainers, three rounds, a new field every day. One run a day. Lose and you're out until tomorrow.`], { action: 'cup', arena: a.arena });
    npc(`${id}_exchange`, 16, 2, 'clerk', 'down', ['The AP Exchange! Arena Points for Poké Tools you can\u2019t buy with coins.'], { action: 'apshop' });
    npc(`${id}_board`, 14, 13, 'villager1', 'down', [], { action: 'board', arena: a.arena });
    const spots = [[5, 7, 'right'], [5, 10, 'right'], [15, 7, 'left'], [15, 10, 'left'], [10, 5, 'down']];
    a.ladder.forEach((t, i) => npc(t[0], spots[i][0], spots[i][1], t[1], spots[i][2], [], { trainer: t[0] }));
    npc(`${id}_fan`, 18, 11, 'villager2', 'left', a.fan);
    npc(`${id}_herald`, 17, 13, 'elder', 'left', [], { action: 'grand' });
    return m;
  }
  function districts(maps) {
    // ---------------------------------------------------------------- Pinewood Village: Victory Row
    const v = maps.valley;
    rect(v, 99, 130, 26, 17, 'L'); zone(v, 98, 129, 28, 19, 'village');
    rect(v, 98, 130, 1, 18, 'X'); rect(v, 125, 130, 1, 18, 'X'); rect(v, 98, 147, 28, 1, 'X');
    rect(v, 111, 129, 2, 1, 'P');
    path(v, [[111, 130], [111, 145]], 'P');
    for (const [x, y] of [[100, 130], [123, 130], [100, 145], [123, 145]]) set(v, x, y, 'y');
    for (const [x, y] of [[109, 131], [114, 131], [109, 137], [114, 137]]) set(v, x, y, 'l');
    for (const [x, y] of [[104, 140], [119, 140]]) set(v, x, y, 'o');
    set(v, 110, 130, 'Y'); v.signs.push({ x: 110, y: 130, text: 'Victory Row. Left: Rootwood Gym, the hall of the Rootfire. Ahead: Greenfire Arena. The Poké Tool Shop is by the Pokémart.' });
    const vg = townBuilding(v, 100, 132, 7, 5, 'gym_root', 'Rootwood Gym');
    v.warps.push({ x: vg.door[0], y: vg.door[1], to: 'gym_valley', tx: 7, ty: 19, dir: 'up' });
    // Release 31d (the owner: "move the tool shop buildings beside the pokemarts in each town"): across the little street
    // from the Pokémart, the two doors facing each other (the Poké Center and the Lab stand on either side of it).
    const vt = townBuilding(v, 113, 120, 6, 3, 'toolshop', 'Poké Tool Shop');
    v.warps.push({ x: vt.door[0], y: vt.door[1], to: 'tools_valley', tx: 6, ty: 7, dir: 'up' });
    const va = townBuilding(v, 106, 139, 11, 5, 'arena_green', 'Greenfire Arena');
    v.warps.push({ x: va.door[0], y: va.door[1], to: 'arena_valley', tx: 10, ty: 14, dir: 'up' });
    v.npcs.push({ id: 'rowkid', x: 102, y: 141, look: 'villager2', dir: 'right', lines: ['They cleared the old trees for Victory Row. Grandpa says the Wardens used to train here, long ago.'] });
    // ---------------------------------------------------------------- Cinderpeak Town
    const e = maps.emberfall;
    const et = townBuilding(e, 19, 30, 5, 3, 'toolshop', 'Poké Tool Shop'); // (release 31d: beside the Pokémart)
    const eg = townBuilding(e, 37, 45, 7, 4, 'gym_forge', 'Cinderforge Gym');
    const ea = townBuilding(e, 22, 45, 7, 3, 'arena_cinder', 'Cinder Ring');
    e.warps.push({ x: ea.door[0], y: ea.door[1], to: 'arena_ember', tx: 10, ty: 14, dir: 'up' });
    e.warps.push({ x: eg.door[0], y: eg.door[1], to: 'gym_ember', tx: 7, ty: 19, dir: 'up' });
    e.warps.push({ x: et.door[0], y: et.door[1], to: 'tools_ember', tx: 6, ty: 7, dir: 'up' });
    // ---------------------------------------------------------------- Azureport City
    const a = maps.azure;
    const at = townBuilding(a, 16, 86, 5, 3, 'toolshop', 'Poké Tool Shop'); // (release 31d: beside the Pokémart's clerk, across from the Pokémart)
    const ag = townBuilding(a, 15, 90, 7, 4, 'gym_tide', 'Tidecall Gym');
    const aa = townBuilding(a, 23, 90, 7, 4, 'arena_tide', 'Tidebreak Arena');
    a.warps.push({ x: aa.door[0], y: aa.door[1], to: 'arena_azure', tx: 10, ty: 14, dir: 'up' });
    a.warps.push({ x: ag.door[0], y: ag.door[1], to: 'gym_azure', tx: 7, ty: 19, dir: 'up' });
    a.warps.push({ x: at.door[0], y: at.door[1], to: 'tools_azure', tx: 6, ty: 7, dir: 'up' });
    // ---------------------------------------------------------------- the gyms inside
    maps.gym_valley = gymHall('gym_valley', 'Rootwood Gym', ['valley', vg.door[0], vg.door[1] + 1], { gym: 'rootwood', floor: 'G', wall: 'B', deco: 'p',
      guide: ['Welcome to Rootwood Gym, the hall of the Rootfire! Brambles grow across the way. Cut them with a Grass, Bug, Steel, Fire or Dark move, or with Bramble Shears.', 'Hearthwarden Maren waits at the top. Beat her two trainers first.'],
      t1: ['rootwood_1', 'villager2'], t2: ['rootwood_2', 'bugcatcher'], warden: ['warden_maren', 'hana'] });
    maps.gym_ember = gymHall('gym_ember', 'Cinderforge Gym', ['emberfall', eg.door[0], eg.door[1] + 1], { gym: 'cinderforge', floor: 'L', wall: 'Z', deco: 'l',
      guide: ['Welcome to Cinderforge Gym, the hall of the Forgefire! Cracked boulders bar the way. A Fighting, Rock, Ground or Steel move breaks them, or a Rock Hammer.', 'Hearthwarden Idris waits at the top. Beat his two trainers first.'],
      t1: ['cinderforge_1', 'hiker'], t2: ['cinderforge_2', 'brock'], warden: ['warden_idris', 'kento'] });
    maps.gym_azure = gymHall('gym_azure', 'Tidecall Gym', ['azure', ag.door[0], ag.door[1] + 1], { gym: 'tidecall', floor: 'w', wall: 'Z', deco: 'p',
      guide: ['Welcome to Tidecall Gym, the hall of the Tidefire! Ice and driftwood block the way. Fire, Fighting, Rock or Steel moves break the ice; Fighting, Normal, Water or Rock moves the crates. An Ice Pick or a Pry Bar work too.', 'Hearthwarden Coralie waits at the top. Beat her two trainers first.'],
      t1: ['tidecall_1', 'fisher'], t2: ['tidecall_2', 'misty'], warden: ['warden_coralie', 'marina'] });
    // ---------------------------------------------------------------- the arenas inside
    maps.arena_valley = arenaHall('arena_valley', 'Greenfire Arena', ['valley', va.door[0], va.door[1] + 1], { arena: 'greenfire',
      ladder: [['gf_novice', 'villager1'], ['gf_adept', 'may'], ['gf_veteran', 'hiker'], ['gf_master', 'dawn'], ['gf_paragon', 'gary']],
      fan: ['They say the arenas stand where the old Concord Games were held, when the three Hearths’ champions met once a year.', 'Climb the Ladder in order: Novice, Adept, Veteran, Master, then the Paragon.'] });
    maps.arena_ember = arenaHall('arena_ember', 'Cinder Ring', ['emberfall', ea.door[0], ea.door[1] + 1], { arena: 'cinderring',
      ladder: [['cr_novice', 'villager1'], ['cr_adept', 'brock'], ['cr_veteran', 'hana'], ['cr_master', 'hiker'], ['cr_paragon', 'kento']],
      fan: ['The Cinder Ring was cut into the mountain so the Forgefire could watch every battle.', 'Win the Daily Cup and your name goes on the board for everyone to see!'] });
    maps.arena_azure = arenaHall('arena_azure', 'Tidebreak Arena', ['azure', aa.door[0], aa.door[1] + 1], { arena: 'tidebreak',
      ladder: [['tb_novice', 'fisher'], ['tb_adept', 'misty'], ['tb_veteran', 'elder'], ['tb_master', 'captain'], ['tb_paragon', 'marina']],
      fan: ['Sailors bet their supper on the Daily Cup here. Don’t tell the harbourmaster.', 'Arena Points buy tools rarer than any shop sells. Ask at the AP Exchange.'] });
    // ---------------------------------------------------------------- the shops inside
    maps.tools_valley = toolShop('tools_valley', 'Pinewood Poké Tools', ['valley', vt.door[0], vt.door[1] + 1], 'clerk', ['A Power Band on my Pikachu and it hits like a Raichu!', 'They sell Grass, Bug and Flying Emblems here. For Fire ones you go to Cinderpeak.']);
    maps.tools_ember = toolShop('tools_ember', 'Cinderpeak Poké Tools', ['emberfall', et.door[0], et.door[1] + 1], 'clerk', ['Cinderpeak smiths forge the best Fire and Steel Emblems in the land.', 'Mend Moss grows on the cooled lava. Pokémon wearing it heal a little every turn.']);
    maps.tools_azure = toolShop('tools_azure', 'Azureport Poké Tools', ['azure', at.door[0], at.door[1] + 1], 'clerk', ['Sailors swear by the Ward Charm. Nothing like a storm to teach you about bad luck!', 'Three tools alike make one of the next tier. The fee goes up as you climb.']);
    // ================================================================ Regions 4 to 6 (release 23a)
    // ---------------------------------------------------------------- Snowcrest: Hearth Row
    // Snowcrest's rows were full, so Hearth Row, a walled quarter like Pinewood's Victory Row, is laid out on the steppe
    // just east of town, its gate on the road east: Rimehold Gym, Frostspire Arena and the Poké Tool Shop.
    const f = maps.frostveil;
    rect(f, 124, 105, 24, 16, 'L'); zone(f, 123, 104, 26, 18, 'snowcrest');
    rect(f, 123, 104, 26, 1, 'X'); rect(f, 123, 104, 1, 18, 'X'); rect(f, 148, 104, 1, 18, 'X'); rect(f, 123, 121, 26, 1, 'X');
    rect(f, 135, 121, 2, 1, 'L');
    for (const [x, y] of [[125, 105], [146, 105]]) set(f, x, y, '<');            // festive firs at the back corners
    for (const [x, y] of [[133, 113], [138, 113], [133, 118], [138, 118]]) set(f, x, y, ',');
    set(f, 125, 118, '*'); set(f, 146, 112, '*');
    set(f, 134, 120, 'Y'); f.signs.push({ x: 134, y: 120, text: 'Hearth Row. Left: Rimehold Gym, the hall of the Rimefire. Right: Frostspire Arena. The Poké Tool Shop is by the Pokémart in town.' });
    const fg = townBuilding(f, 125, 106, 7, 5, 'gym_rime', 'Rimehold Gym');
    f.warps.push({ x: fg.door[0], y: fg.door[1], to: 'gym_frost', tx: 7, ty: 19, dir: 'up' });
    const fa = townBuilding(f, 134, 106, 11, 5, 'arena_frost', 'Frostspire Arena');
    f.warps.push({ x: fa.door[0], y: fa.door[1], to: 'arena_frost', tx: 10, ty: 14, dir: 'up' });
    const ft = townBuilding(f, 86, 111, 6, 3, 'toolshop', 'Poké Tool Shop'); // (release 31d: beside the Pokémart)
    f.warps.push({ x: ft.door[0], y: ft.door[1], to: 'tools_frost', tx: 6, ty: 7, dir: 'up' });
    f.npcs.push({ id: 'rowskier', x: 128, y: 114, look: 'skierf', dir: 'right', lines: ['They built Hearth Row on the old Warden grounds. The Rimefire is right under our boots, they say.'] });
    // ---------------------------------------------------------------- Murkhollow Town
    const dm = maps.duskmire;
    const dg = townBuilding(dm, 43, 65, 7, 5, 'gym_gloam', 'Gloamhall Gym');
    dm.warps.push({ x: dg.door[0], y: dg.door[1], to: 'gym_mire', tx: 7, ty: 19, dir: 'up' });
    const da = townBuilding(dm, 70, 64, 11, 5, 'arena_wisp', 'Wisplight Arena');
    dm.warps.push({ x: da.door[0], y: da.door[1], to: 'arena_mire', tx: 10, ty: 14, dir: 'up' });
    const dt = townBuilding(dm, 50, 63, 6, 3, 'toolshop', 'Poké Tool Shop'); // (release 31d: across from the Pokémart, behind its clerk)
    dm.warps.push({ x: dt.door[0], y: dt.door[1], to: 'tools_mire', tx: 6, ty: 7, dir: 'up' });
    // ---------------------------------------------------------------- downtown Voltaris
    const vc = maps.voltaris;
    const va2 = townBuilding(vc, 4, 56, 11, 5, 'arena_volt', 'Voltage Dome');   // (release 45: in the square)
    vc.warps.push({ x: va2.door[0], y: va2.door[1], to: 'arena_volt', tx: 10, ty: 14, dir: 'up' });
    const vg2 = townBuilding(vc, 17, 56, 7, 5, 'gym_spark', 'Sparkworks Gym');   // (release 45: in the square)
    vc.warps.push({ x: vg2.door[0], y: vg2.door[1], to: 'gym_volt', tx: 7, ty: 19, dir: 'up' });
    const vt2 = townBuilding(vc, 21, 36, 6, 3, 'toolshop', 'Poké Tool Shop'); // (release 31d: across the street from the Pokémart; release 45: in the square)
    vc.warps.push({ x: vt2.door[0], y: vt2.door[1], to: 'tools_volt', tx: 6, ty: 7, dir: 'up' });
    // ---------------------------------------------------------------- inside
    maps.gym_frost = gymHall('gym_frost', 'Rimehold Gym', ['frostveil', fg.door[0], fg.door[1] + 1], { gym: 'rimehold', floor: 'L', wall: 'Z', deco: 'p',
      guide: ['Welcome to Rimehold Gym, the hall of the Rimefire! Blocks of ice bar the way. A Fire, Fighting, Rock or Steel move breaks them, or an Ice Pick.', 'Hearthwarden Sigrun waits at the top. Beat her two trainers first.'],
      t1: ['rimehold_1', 'skierf'], t2: ['rimehold_2', 'woodsman'], warden: ['warden_sigrun', 'sigrun'] });
    maps.gym_mire = gymHall('gym_mire', 'Gloamhall Gym', ['duskmire', dg.door[0], dg.door[1] + 1], { gym: 'gloamhall', floor: 'w', wall: 'Z', deco: 'p',
      guide: ['Welcome to Gloamhall Gym, the hall of the Gloamfire! Thorny brambles and old crates block the way. Grass, Bug, Steel, Fire or Dark moves cut brambles; Fighting, Normal, Water or Rock moves break crates. Bramble Shears or a Pry Bar work too.', 'Hearthwarden Morrow waits at the top. Beat his two trainers first.'],
      t1: ['gloamhall_1', 'hexmaniac'], t2: ['gloamhall_2', 'marshranger'], warden: ['warden_morrow', 'morrow'] });
    maps.gym_volt = gymHall('gym_volt', 'Sparkworks Gym', ['voltaris', vg2.door[0], vg2.door[1] + 1], { gym: 'sparkworks', floor: 'L', wall: 'Z', deco: 'p',
      guide: ['Welcome to Sparkworks Gym, the hall of the Sparkfire! Crates and cracked boulders block the way. Fighting, Normal, Water or Rock moves break crates; Fighting, Rock, Ground or Steel moves break boulders. A Pry Bar or a Rock Hammer work too.', 'Hearthwarden Vesna waits at the top. Beat her two trainers first.'],
      t1: ['sparkworks_1', 'engineer'], t2: ['sparkworks_2', 'scientist'], warden: ['warden_vesna', 'vesna'] });
    maps.arena_frost = arenaHall('arena_frost', 'Frostspire Arena', ['frostveil', fa.door[0], fa.door[1] + 1], { arena: 'frostspire',
      ladder: [['fs_novice', 'snowkid'], ['fs_adept', 'skier'], ['fs_veteran', 'skierf'], ['fs_master', 'woodsman'], ['fs_paragon', 'skater']],
      fan: ['They say the north once held a Concord of its own, for the Far Hearths. Nobody remembers who won.', 'Win the Daily Cup and your name goes on the board for everyone to see!'] });
    maps.arena_mire = arenaHall('arena_mire', 'Wisplight Arena', ['duskmire', da.door[0], da.door[1] + 1], { arena: 'wisplight',
      ladder: [['wl_novice', 'villager1'], ['wl_adept', 'hexmaniac'], ['wl_veteran', 'fisher'], ['wl_master', 'marshranger'], ['wl_paragon', 'elder']],
      fan: ['The will-o’-wisps float in from the fen to watch the battles. Nobody minds. Nobody dares.', 'Arena Points buy tools rarer than any shop sells. Ask at the AP Exchange.'] });
    maps.arena_volt = arenaHall('arena_volt', 'Voltage Dome', ['voltaris', va2.door[0], va2.door[1] + 1], { arena: 'voltdome',
      ladder: [['vd_novice', 'jogger'], ['vd_adept', 'officeworker'], ['vd_veteran', 'engineer'], ['vd_master', 'scientist'], ['vd_paragon', 'gary']],
      fan: ['The Voltage Dome runs on the Sparkfire. On cup days the whole block flickers.', 'Climb the Ladder in order: Novice, Adept, Veteran, Master, then the Paragon.'] });
    maps.tools_frost = toolShop('tools_frost', 'Snowcrest Poké Tools', ['frostveil', ft.door[0], ft.door[1] + 1], 'clerkwinter', ['An Ice Emblem and a Swift Anklet, and my Eiscue skates rings round anyone.', 'They sell Ice, Steel and Fairy Emblems up here. For Ghost ones you go down to Murkhollow.']);
    maps.tools_mire = toolShop('tools_mire', 'Murkhollow Poké Tools', ['duskmire', dt.door[0], dt.door[1] + 1], 'clerk', ['A Ward Charm keeps the bad dreams off. Every house in Murkhollow keeps one.', 'Ghost, Poison and Dark Emblems are sold here. The marsh is good for them.']);
    maps.tools_volt = toolShop('tools_volt', 'Voltaris Poké Tools', ['voltaris', vt2.door[0], vt2.door[1] + 1], 'clerk', ['Electric Emblems, made with real Sparkfire. Well, that’s what the box says.', 'Three tools alike make one of the next tier. The fee goes up as you climb.']);
  }

  // ------------------------------------------------------------------ the Genetics Lab, inside (release 23a)
  // Closed for years. The lab floor at the front (benches, plants, the staff's note), four terminals in the wall at
  // the back, and behind the wall the Genesis Vault: its machines, and the capsule where the vault's secret waits
  // (src/wild/secrets.rs `genesis_vault`: the terminals woken in order open it).
  function genesisLab(back) {
    const m = grid(20, 16, 'Z');
    m.id = 'genesis_lab'; m.name = 'Genetics Lab'; m.indoor = true; m.lab = true;
    rect(m, 1, 8, 18, 7, 'L');                                             // the lab floor
    rect(m, 1, 2, 18, 5, 'L'); zone(m, 1, 2, 18, 5, 'genesis_vault');      // the vault
    set(m, 10, 7, 'L'); m.z[7][10] = 'genesis_vault';                      // its door
    for (const [x, y] of [[2, 2], [3, 2], [5, 2], [14, 2], [16, 2], [17, 2]]) set(m, x, y, '*'); // the vault's machines and tanks
    for (const [x, y] of [[1, 6], [18, 6], [1, 9], [18, 9], [1, 13], [18, 13]]) set(m, x, y, 'p');
    for (const x of [4, 5, 14, 15]) set(m, x, 11, 'j');
    for (const x of [4, 5, 14, 15]) set(m, x, 12, 'q');
    for (const [i, x, c] of [[1, 3, 'yellow'], [3, 6, 'blue'], [2, 13, 'green'], [0, 16, 'red']]) { set(m, x, 7, 't'); m.signs.push({ x, y: 7, text: `A terminal with a ${c} screen, dark and dusty.`, mirror: i, colour: c, puzzle: 'genesis_vault', what: 'terminal' }); }
    set(m, 9, 8, 'b'); m.signs.push({ x: 9, y: 8, text: 'A note pinned to the shelf: "To open the vault, wake the terminals in the order the warning lights went out: red, yellow, green, blue."' });
    set(m, 10, 3, '*'); m.signs.push({ x: 10, y: 3, text: 'A capsule of green glass, cracked from the inside.', secret: 'genesis_vault' });
    set(m, 9, 15, 'e'); set(m, 10, 15, 'e'); rect(m, 9, 14, 2, 1, 'L');
    m.warps.push({ x: 9, y: 15, to: back[0], tx: back[1], ty: back[2], dir: 'down' }, { x: 10, y: 15, to: back[0], tx: back[1], ty: back[2], dir: 'down' });
    m.npcs.push({ id: 'labguard', x: 11, y: 8, look: 'scientist', dir: 'left', lines: ['The vault has been sealed since the staff left. The terminals know the way in.'], gateKind: 'flag', flag: 'genesis_vault', blocks: [10, 7], opened: 'The vault door is open. I never thought I’d see it.' });
    m.npcs.push({ id: 'labintern', x: 16, y: 11, look: 'officeworker', dir: 'left', lines: ['Project Genesis. That’s all anyone will say about this place.', 'The staff left in such a hurry. Their coffee cups are still on the desks.'] });
    return m;
  }

  // ------------------------------------------------------------------ Region 7: the Solstice Desert (release 26b)
  // The owner, 23 Nov 2026: "REGION 7 — SOLSTICE DESERT. Environment: Vast sand dunes, ancient pyramids, underground
  // ruins, hidden temples, desert canyons, and beautiful oases." Release 29e (the owner, 24 Nov 2026: "Region 7 still
  // looks too flat ... Completely remove the current massive maze-like structure ... a lush Oasis Forest ... elevation
  // and depth ... distinct environmental zones ... a fully developed desert town"): redrawn as a natural desert of six
  // landscapes, the doors, stairs and the Temple Of The Sun where they were. 180 × 150, entered at its north edge from
  // the south end of Voltaris City's west avenue (Trainer Level 75). Drawn in the desert's own ground (static/wild.js
  // `DESERT`), its dunes, sand and storms by static/wild-desert.js, its monuments by static/wild-monuments.js.
  //   Sunspire City          (north middle) a planned desert city: an avenue and a cross street with four gates, a
  //                          square with an oasis pool, the Poké Center and Pokémart, the Oasis Inn, a market lane of
  //                          stalls, homes in rows, palms along the streets, gardens, seats, flags
  //   Golden Dune Sea        (west and the south middle) great rolling dunes, rock pillars, a natural arch, buried
  //                          heads (one the way down to the Buried City), sinkholes, the Colossus Of Groudon
  //   Emerald Oasis          (south-west) a lake fed by a waterfall and a stream, a small forest round it, palms, reeds
  //                          and flowers, greener the nearer the water
  //   Ancient Sunken Ruins   (middle) the Great Pyramid, the Pyramids Of The Moon and the Stars, the Pyramid Of The
  //                          Sun Kings, temples half under the sand, broken statues, obelisks, the avenue of guardians
  //   Crimson Canyon         (east) a winding gorge through red rock, ravines, rock arches and hoodoos, a hidden green
  //                          valley, a lookout, a cave into the underground
  //   Sunstone Highlands     (south-east) rocky plateaus round the Temple Of The Sun, whose stair climbs to Region 8
  //   Forgotten Underground  (map `solstice_ruins`) caves and tunnels under it all, from the Great Pyramid, a sinkhole,
  //                          the canyon and the highlands
  function solstice() {
    const m = grid(180, 150, 'S');
    m.id = 'solstice'; m.name = 'Solstice Desert'; m.desert = true;
    const W7 = 180;
    const at = (x, y) => (inb(m, x, y) ? m.t[y][x] : '');
    const npc = (id, x, y, look, dir, lines, opts = {}) => { if (!WALK.has(at(x, y))) set(m, x, y, 'G'); m.npcs.push(Object.assign({ id, x, y, look, dir, lines }, opts)); };
    const mon = (id, x, y, dex, dir, lines, opts = {}) => { if (!WALK.has(at(x, y))) set(m, x, y, 'S'); m.npcs.push(Object.assign({ id, x, y, mon: dex, dir, lines }, opts)); };
    const sign = (x, y, text) => { set(m, x, y, 'Y'); m.signs.push({ x, y, text }); };
    const building = (x, y, w, h, kind, name) => { rect(m, x, y, w, h, 'H'); const dx = x + Math.floor(w / 2); set(m, dx, y + h - 1, 'O'); const b = { x, y, w, h, kind, name, door: [dx, y + h - 1] }; m.buildings.push(b); return b; };
    const shut = (b) => { set(m, b.door[0], b.door[1], 'H'); b.door = [-1, -1]; return b; };
    const scrub = (x0, y0, w, h, n, seed, onto) => { const r = rand(seed); for (let i = 0; i < n; i++) blob(m, x0 + 3 + r() * (w - 6), y0 + 3 + r() * (h - 6), 2 + r() * 4, 1.5 + r() * 2.5, 'T', seed * 17 + i, onto, 0.35); };
    m.props = []; m.block = new Set(); m.monuments = []; m.green = new Set(); m.circles = []; m.redFloor = true;
    const prop = (x, y, k, o = {}) => { if (!inb(m, x, y) || !WALK.has(at(x, y)) || m.block.has(y * W7 + x)) return; m.props.push(Object.assign({ x, y, k }, o)); if (!o.pass) m.block.add(y * W7 + x); };
    const clear = (x, y, w, h) => { m.props = m.props.filter((p) => !(p.x >= x && p.x < x + w && p.y >= y && p.y < y + h)); for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) m.block.delete(j * W7 + i); };
    const monument = (k, x, y, w, h, o = {}) => {
      clear(x, y, w, h + (o.door ? 3 : 0));
      const v = Object.assign({ k, x, y, w, h, stone: 'sand', base: 'sand' }, o);
      for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) {
        if (!inb(m, i, j)) continue;
        if (o.posts && (i === x || i === x + w - 1) && !WALK.has(at(i, j))) continue;
        if (!WALK.has(at(i, j)) && at(i, j) !== 'M') set(m, i, j, o.floor || 'S');
        if (o.pass) continue;
        if (!(o.posts && i > x && i < x + w - 1)) m.block.add(j * W7 + i);
      }
      if (o.door) { const dx = x + Math.floor(w / 2), dy = y + h - 1; m.block.delete(dy * W7 + dx); set(m, dx, dy, 'O'); v.doorAt = [dx, dy]; for (let j = dy + 1; j <= dy + 2; j++) { if (!WALK.has(at(dx, j))) set(m, dx, j, o.floor || 'S'); m.block.delete(j * W7 + dx); } }
      m.monuments.push(v);
      return v;
    };
    // A winding trail through points (a smooth curve, two wide), laid only on open ground.
    const trail = (pts, c = 'P', wide = 2, onto = ['S', 'G', 'T', 'F']) => {
      for (let i = 0; i < pts.length - 1; i++) {
        const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(pts.length - 1, i + 2)];
        const n = Math.ceil(Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) * 3);
        for (let k = 0; k <= n; k++) {
          const t = k / n, t2 = t * t, t3 = t2 * t;
          const x = 0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3);
          const y = 0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3);
          rect(m, Math.round(x - wide / 2), Math.round(y - wide / 2), wide, wide, c, onto);
        }
      }
    };
    // A gorge or a stream carved along a curve, its width changing as it goes.
    const carve = (pts, c, r0, r1, seed, onto) => {
      const r = rand(seed);
      for (let i = 0; i < pts.length - 1; i++) {
        const [x0, y0] = pts[i], [x1, y1] = pts[i + 1], n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 1.5);
        for (let k = 0; k <= n; k++) { const q = k / n, rad = r0 + (r1 - r0) * (0.5 + 0.5 * Math.sin((i + q) * 1.7 + r() * 0.6)); blob(m, x0 + (x1 - x0) * q, y0 + (y1 - y0) * q, rad, rad * 0.9, c, seed + i * 31 + k, onto, 0.25); }
      }
    };
    zone(m, 0, 0, 180, 150, 'dune_sea');

    // ---------------------------------------------------------------- Crimson Canyon (east): a gorge through red rock
    rect(m, 128, 0, 52, 106, 'M'); zone(m, 128, 0, 52, 106, 'sunscar_canyon');
    const gorge = [[124, 21], [133, 22], [141, 18], [151, 21], [157, 30], [153, 42], [146, 52], [148, 64], [158, 71], [164, 82], [158, 93], [151, 101], [150, 108]];
    carve(gorge, 'P', 2.2, 3.8, 931, ['M']);
    carve([[151, 21], [161, 13], [168, 8], [172, 7]], 'P', 1.4, 2.0, 932, ['M']);       // a ravine to the cave
    carve([[146, 52], [138, 58], [135, 68], [137, 78]], 'P', 1.6, 2.4, 933, ['M']);     // a ravine west
    carve([[141, 18], [144, 11], [148, 8]], 'P', 1.6, 1.8, 934, ['M']);                 // the climb to the lookout
    blob(m, 149, 7, 5, 2.6, 'P', 935, ['M'], 0.2);
    // the hidden valley: a green basin through a narrow pass
    carve([[156, 32], [159, 38], [162, 43], [165, 49]], 'P', 1.5, 1.7, 936, ['M']);
    blob(m, 166, 54, 8, 6, 'G', 937, ['M', 'P'], 0.3);
    for (let y = 46; y < 62; y++) for (let x = 156; x < 176; x++) if (at(x, y) === 'G') { m.green.add(y * W7 + x); if ((x * 7 + y * 3) % 11 === 0) set(m, x, y, 'T'); }
    blob(m, 168, 56, 2.4, 1.6, 'W', 938, ['G', 'T'], 0.2);
    for (const [x, y] of [[162, 52], [171, 51], [163, 58], [172, 58]]) if (at(x, y) === 'G') set(m, x, y, 'f');
    for (let y = 0; y < 106; y++) for (let x = 128; x < 180; x++) if (at(x, y) !== 'M') m.z[y][x] = 'sunscar_canyon';
    // rock arches over the gorge, hoodoos in its wide places, a lookout over it all, a cave in the ravine's end
    monument('rockarch', 151, 25, 6, 1, { posts: true, stone: 'red', floor: 'P' });
    monument('rockarch', 145, 58, 6, 1, { posts: true, stone: 'red', floor: 'P' });
    for (const [x, y, t, s] of [[155, 37, 96, 41], [149, 47, 78, 42], [160, 77, 104, 43], [154, 96, 86, 44], [138, 64, 70, 45]]) if (WALK.has(at(x, y)) && WALK.has(at(x + 1, y))) monument('hoodoo', x, y, 2, 1, { stone: 'red', tall: t, seed: s, floor: 'P' });
    monument('deck', 146, 6, 7, 3, { pass: true, stone: 'sand', name: 'Crimson Lookout', floor: 'P' });
    for (let i = 146; i < 153; i++) m.block.add(6 * W7 + i); for (const j of [7, 8]) { m.block.add(j * W7 + 146); m.block.add(j * W7 + 152); }
    sign(150, 10, 'Crimson Lookout. The whole desert, and on a clear day the clouds of Region 8.');
    const canyonCave = monument('cavemouth', 171, 4, 3, 2, { door: true, stone: 'red', floor: 'P', name: 'A Cave In The Rock' });
    sign(170, 8, 'A cave runs down into the dark. The air coming up from it is cool.');
    npc('climber', 153, 44, 'hiker', 'left', ['The canyon walls were carved by water, once. Imagine a river here!', 'There is a valley hidden in the rock to the east. Follow the narrow way.']);
    mon('valley_tropius', 164, 53, 357, 'left', ['Tropius rests under the palms of the hidden valley. Fruit hangs from its neck.'], { perch: true });
    sign(126, 18, 'Crimson Canyon. Keep to the floor of the gorge.');
    m.circles.push({ x: 150 * 16, y: 30 * 16, r: 120, h: 110, dex: [630, 628, 142, 18, 227] }, { x: 156 * 16, y: 80 * 16, r: 110, h: 100, dex: [630, 629, 142, 18] });

    // ---------------------------------------------------------------- Sunstone Highlands (south-east)
    rect(m, 128, 106, 52, 44, 'G'); zone(m, 128, 106, 52, 44, 'hidden_temple');
    for (const [cx, cy, rx, ry, s] of [[136, 113, 4, 3, 951], [172, 117, 6, 3, 952], [138, 141, 7, 4, 953], [171, 140, 7, 5, 954], [160, 146, 5, 2.5, 955], [131, 128, 3, 4, 956]]) blob(m, cx, cy, rx, ry, 'M', s, ['G'], 0.35);
    const temple = building(146, 112, 14, 9, 'dtemple', 'Temple Of The Sun'); // release 26c: open, its stair up to Region 8
    for (const [x, y] of [[144, 124], [161, 124], [144, 130], [161, 130], [150, 134], [156, 134], [140, 118], [166, 118]]) prop(x, y, 'pillar', { c: (x + y) % 3 });
    scrub(132, 108, 44, 38, 8, 957, ['G']);
    trail([[150, 106], [150, 112], [148, 122], [152, 124]], 'P', 2, ['G', 'T', 'S']);
    sign(152, 122, 'The Temple Of The Sun. Its stair climbs to the Celestial Highlands, Region 8.');
    npc('priestess', 154, 121, 'miko', 'left', ['The stair beyond this door climbs to the Celestial Highlands. Only trainers of Level 90 and up may go on.'], { gate: 'sky', blocks: [153, 121], unlock: 90 });
    monument('statue', 137, 121, 4, 2, { dex: 59, stone: 'sand', tall: 58 }); monument('statue', 163, 121, 4, 2, { dex: 59, stone: 'sand', tall: 58, flip: true });
    monument('statue', 147, 126, 4, 2, { dex: 791, stone: 'gold', tall: 80, name: 'Statue Of Solgaleo' });
    monument('deck', 163, 127, 6, 3, { pass: true, stone: 'sand', name: 'Sunstone Lookout', floor: 'G' });
    for (let i = 163; i < 169; i++) m.block.add(127 * W7 + i); for (const j of [128, 129]) { m.block.add(j * W7 + 163); m.block.add(j * W7 + 168); }
    for (const [x, y, t, s] of [[141, 134, 66, 61], [168, 122, 74, 62], [133, 120, 60, 63]]) monument('hoodoo', x, y, 2, 1, { stone: 'sand', tall: t, seed: s, floor: 'G' });
    const highCave = monument('cavemouth', 169, 106, 3, 2, { door: true, stone: 'sand', floor: 'G', name: 'A Cave In The Highlands' });
    npc('monkguide', 158, 128, 'elder', 'left', ['From the Sunstone Lookout you can see the canyon, the dunes and the city all at once.']);
    m.circles.push({ x: 153 * 16, y: 116 * 16, r: 100, h: 120, dex: [561, 630, 18] });

    // ---------------------------------------------------------------- the Emerald Oasis (south-west)
    const OX = 30, OY = 128;
    zone(m, 0, 104, 68, 46, 'mirage_oasis');
    rect(m, 0, 104, 68, 46, 'S');
    const r9 = rand(841);
    for (let y = 104; y < 150; y++) for (let x = 0; x < 68; x++) {
      const d = Math.hypot((x - OX) / 1.35, y - OY) + (r9() - 0.5) * 3;
      if (d < 15) { set(m, x, y, 'G'); m.green.add(y * W7 + x); }
      else if (d < 19 && r9() < (19 - d) / 4) { set(m, x, y, 'G'); if (d < 17) m.green.add(y * W7 + x); }
    }
    blob(m, OX, OY, 12, 7, 'W', 842, ['G', 'S'], 0.25);                               // the lake
    blob(m, 52, 112, 6, 4, 'M', 843, ['G', 'S'], 0.3);                                 // the spring rock
    const fallAt = monument('cascade', 50, 115, 4, 2, { stone: 'sand', floor: 'G', name: 'The Oasis Falls' });
    void fallAt;
    carve([[52, 118], [48, 121], [44, 122], [40, 124]], 'W', 0.9, 1.2, 844, ['G', 'S']); // the stream
    for (let y = 104; y < 150; y++) for (let x = 0; x < 68; x++) {
      if (at(x, y) !== 'G') continue;
      const nearW = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => at(x + a, y + b) === 'W');
      const d = Math.hypot((x - OX) / 1.35, y - OY), h = (x * 73 + y * 37) % 13;
      if (nearW && h % 3) set(m, x, y, 'R');
      else if (d > 9.5 && d < 14 && h < 5) set(m, x, y, 'E');                         // the small forest round it
      else if (d > 7.5 && d < 10.5 && h === 7) set(m, x, y, 'f');                       // palms by the water
      else if (d < 13 && h === 9) set(m, x, y, 'F');                                    // flowers
      else if (d < 14 && h === 11) set(m, x, y, 'T');                                   // bushes and long grass
    }
    for (let y = 104; y < 150; y++) for (let x = 0; x < 68; x++) if ('ERfFT'.includes(at(x, y)) || at(x, y) === 'W') m.green.add(y * W7 + x);
    // the ways in: from the dunes to the north and from the south middle to the east; the shore path round the lake
    trail([[34, 98], [33, 106], [30, 112], [24, 116]], 'P', 2, ['S', 'G', 'T', 'F', 'E', 'f']);
    trail([[70, 126], [56, 127], [46, 132], [36, 137]], 'P', 2, ['S', 'G', 'T', 'F', 'E', 'f']);
    trail([[24, 116], [15, 121], [14, 130], [20, 137], [30, 138], [36, 137]], 'P', 2, ['G', 'T', 'F', 'E', 'f', 'S']);
    monument('pavilion', 18, 117, 4, 2, { floor: 'G' }); monument('pavilion', 41, 138, 4, 2, { floor: 'G' });
    sign(33, 104, 'The Emerald Oasis. Water, shade and green, in the middle of the sand.');
    npc('fisherman', 25, 137, 'fisher', 'up', ['Barboach in a desert! And Lotad, and Ludicolo dancing on the shore.']);
    mon('oasis_tropius', 15, 125, 357, 'right', ['Tropius naps in the shade of the palms, its leaves rustling.'], { perch: true });
    mon('oasis_ludicolo', 44, 125, 272, 'left', ['Ludicolo dances by the stream to a rhythm only it can hear.']);
    mon('oasis_maractus', 47, 135, 556, 'left', ['Maractus sways by the water, humming to itself.']);
    mon('oasis_hippopotas', 13, 135, 449, 'right', ['Hippopotas is asleep in the cool mud by the pool.'], { motion: 'sleep' });
    mon('oasis_psyduck', 29, 117, 54, 'down', ['Psyduck stares into the lake. It has a headache. It always has.']);
    m.circles.push({ x: OX * 16, y: OY * 16, r: 150, h: 70, dex: [357, 357, 333, 278] });

    // ---------------------------------------------------------------- Sunspire City (north middle)
    // Streets first (an avenue north to south, a cross street west to east, a street round each side), then the square,
    // then each block's buildings facing a street.
    rect(m, 62, 1, 56, 37, 'L'); zone(m, 58, 0, 64, 40, 'sunspire');
    rect(m, 89, 0, 2, 40, 'P'); rect(m, 56, 20, 68, 2, 'P');
    rect(m, 64, 9, 52, 2, 'P'); rect(m, 64, 31, 52, 2, 'P'); rect(m, 64, 9, 2, 24, 'P'); rect(m, 114, 9, 2, 24, 'P');
    rect(m, 82, 14, 16, 14, 'L');
    monument('oasispool', 86, 17, 8, 5, { floor: 'L', name: 'The Sunspire Oasis' });
    const center = building(69, 12, 6, 4, 'center', 'Poké Center'); const mart = building(76, 12, 5, 4, 'mart', 'Pokémart');
    void center; void mart;
    Object.assign(shut(building(100, 12, 8, 4, 'adobe', 'Oasis Inn')), { sign: 'INN', tint: '#d89a5a', floors: 2 });
    Object.assign(shut(building(109, 12, 4, 4, 'adobe', 'Water Seller')), { sign: 'WATER', tint: '#e8b878', floors: 1 });
    for (const [x, kind, name, sg] of [[69, 'fossils', 'Fossil Stall', 'FOSSILS'], [73, 'minerals', 'Mineral Stall', 'MINERALS'], [77, 'charms', 'Charm Stall', 'CHARMS']]) Object.assign(shut(building(x, 23, 3, 3, kind, name)), { sign: sg });
    for (const [x, kind, name, sg] of [[69, 'ores', 'Relic Stall', 'RELICS'], [73, 'general', 'Spice Stall', 'SPICES'], [77, 'minerals', 'Rug Stall', 'RUGS']]) Object.assign(shut(building(x, 27, 3, 3, kind, name)), { sign: sg });
    const homes = [[69, 3, 'Sandstone House', '#e0b070'], [76, 3, 'Sunset House', '#d8a060'], [82, 3, 'Dune House', '#c89058'], [93, 3, 'Palm House', '#e8c088'], [100, 3, 'Mirage House', '#dcae6e'], [107, 3, 'Ember House', '#d0945a'],
      [100, 23, 'Saffron House', '#e4b47a'], [107, 23, 'Amber House', '#d49a60'], [100, 27, 'Cactus House', '#dcb07a'], [107, 27, 'Lantern House', '#cc9058'],
      [69, 33, 'Ochre House', '#d8a468'], [76, 33, 'Copper House', '#c8885a'], [93, 33, 'Honey House', '#e8bc80'], [100, 33, 'Jasper House', '#d09460'], [107, 33, 'Shade House', '#dcaa72']];
    for (const [x, y, name, tint] of homes) Object.assign(shut(building(x, y, 6, 3, 'adobe', name)), { tint, floors: (x + y) % 3 ? 1 : 2 });
    // palms along the avenue and the cross street (shade over the walkways), seats in the square, gardens, flags
    for (const y of [2, 5, 8, 29, 34, 37]) { set(m, 88, y, 'f'); set(m, 91, y, 'f'); }
    for (const x of [60, 63, 84, 95, 117, 120]) { if (at(x, 19) === 'L' || at(x, 19) === 'S') set(m, x, 19, 'f'); if (at(x, 22) === 'L' || at(x, 22) === 'S') set(m, x, 22, 'f'); }
    for (const [x, y] of [[82, 14], [97, 14], [82, 27], [97, 27]]) set(m, x, y, 'f');
    for (const [x, y] of [[84, 15], [95, 15], [84, 25], [95, 25]]) prop(x, y, 'umbrella', { c: (x + y) % 5 });
    monument('garden', 104, 17, 4, 2, { floor: 'L', seed: 71 }); monument('garden', 84, 28, 4, 2, { floor: 'L', seed: 72 }); monument('garden', 93, 28, 4, 2, { floor: 'L', seed: 73 });
    for (const [x, y, c1] of [[86, 23, '#d8402a'], [93, 23, '#2f6fd1'], [88, 38, '#f2c94c'], [91, 38, '#d8402a']]) monument('flag', x, y, 1, 1, { floor: 'L', col: c1 });
    for (const [x, y] of [[60, 4], [60, 33], [118, 5], [118, 33]]) blob(m, x, y, 2, 3, 'M', x * 3 + y, ['S', 'L'], 0.35); // rocks at the city's corners
    npc('joy', 73, 17, 'joy', 'down', ['Welcome to the Sunspire Poké Center! Drink some water before you go back out there.'], { action: 'heal' });
    mon('sunchansey', 74, 17, 113, 'down', ['Chansey fans you with a palm leaf.']);
    npc('clerk', 79, 17, 'clerk', 'down', ['Welcome! We sell more Potions here than anywhere. Something about the sun.'], { action: 'shop' });
    npc('innkeeper', 102, 17, 'vendor2', 'down', ['The Oasis Inn has the only shade for a hundred miles. Rooms are always full.']);
    npc('archaeologist', 96, 18, 'hiker', 'left', ['The pyramids are older than the Hearths, some say. Older than the Unbound, say others.', 'There are rooms under the Great Pyramid. Bring a light, and don’t follow the whispering.']);
    npc('merchant', 81, 25, 'vendor1', 'left', ['Fossils, crystals, charms! Everything here was dug from the sand this week.']);
    npc('watergirl', 85, 22, 'villager2', 'right', ['Every Pokémon in the desert comes to drink at the oasis at dusk. Every single one.']);
    mon('hippowdon', 116, 25, 450, 'left', ['Hippowdon yawns, and sand pours from its back.']);
    mon('town_sandshrew', 74, 7, 27, 'down', ['Sandshrew is curled up in the shade of the doorway.'], { motion: 'sleep' });
    mon('town_cacnea', 111, 18, 331, 'left', ['Cacnea stands very still among the garden pots. It might be a cactus.']);
    mon('town_maractus', 94, 19, 556, 'left', ['Maractus dances by the oasis pool.']);
    mon('town_trapinch', 81, 30, 328, 'right', ['Trapinch has dug a little pit in the sand of the street.']);
    sign(92, 1, 'Sunspire City. The last water before the Golden Dune Sea.');
    sign(88, 12, 'The Sunspire Oasis: the square at the heart of the city. Shops west, the inn east, homes all round.');

    // ---------------------------------------------------------------- the Ancient Sunken Ruins (middle)
    zone(m, 66, 40, 62, 64, 'pyramid_valley');
    scrub(68, 42, 58, 60, 10, 821, ['S']);
    const great = building(91, 42, 18, 13, 'pyramid', 'Great Pyramid');
    const moonP = building(72, 64, 12, 9, 'pyramid', 'Pyramid Of The Moon'), starP = building(116, 64, 12, 9, 'pyramid', 'Pyramid Of The Stars');
    rect(m, 99, 55, 2, 45, 'L'); trail([[89, 39], [93, 46], [99, 54]], 'P', 2);
    for (let y = 60; y <= 96; y += 6) { prop(97, y, 'statue'); prop(102, y, 'statue'); }
    monument('steppyramid', 106, 82, 12, 7, { name: 'Pyramid Of The Sun Kings' });
    monument('statue', 92, 96, 4, 2, { dex: 561, stone: 'sand', tall: 70 }); monument('statue', 104, 96, 4, 2, { dex: 561, stone: 'sand', tall: 70, flip: true });
    monument('obelisk', 87, 48, 2, 1); monument('obelisk', 111, 48, 2, 1);
    for (const [x, y, s] of [[70, 46, 31], [118, 46, 32], [72, 90, 33], [119, 92, 34]]) monument('buried', x, y, 6, 2, { seed: s });
    for (const [x, y, w, s] of [[80, 56, 6, 35], [112, 56, 6, 36], [84, 80, 5, 37], [123, 84, 5, 38]]) monument('ruin', x, y, w, 2, { stone: 'sand', seed: s });
    for (const [x, y] of [[87, 58], [113, 58], [80, 80], [120, 80]]) prop(x, y, 'obelisk');
    sign(98, 57, 'The Great Pyramid. Its door is open. It has always been open.');
    npc('guardian', 103, 57, 'elder', 'left', ['I keep watch over the Great Pyramid, as my mother did, and hers.', 'The rooms below go deeper every year. I don’t know how.']);
    mon('ruins_sigilyph', 95, 62, 561, 'right', ['Sigilyph hangs in the air beside the guardians, as still as they are.']);
    mon('ruins_sigilyph2', 105, 70, 561, 'left', ['Sigilyph turns slowly, watching the avenue. It has watched it for a thousand years.']);
    npc('digger_sign', 74, 75, 'scientist', 'up', ['These temples were swallowed by the sand in a single night. We dig a little more every day.']);
    m.circles.push({ x: 100 * 16, y: 48 * 16, r: 140, h: 150, dex: [561, 630, 629, 561] }, { x: 112 * 16, y: 85 * 16, r: 100, h: 110, dex: [561, 630] });

    // ---------------------------------------------------------------- the Golden Dune Sea (west and the south middle)
    scrub(4, 4, 56, 96, 14, 811, ['S']); scrub(70, 106, 56, 40, 6, 812, ['S']);
    for (const [cx, cy, rx, ry, s] of [[15, 51, 4, 2.5, 871], [53, 25, 3.5, 2, 872], [118, 133, 4, 2, 874], [8, 18, 3, 2, 875], [60, 72, 3, 2, 876]]) blob(m, cx, cy, rx, ry, 'M', s, ['S', 'T'], 0.3);
    for (const [x, y, w, h, name] of [[44, 60, 8, 6, 'Lesser Pyramid'], [8, 86, 7, 5, 'Pyramid Of The Sands'], [96, 124, 10, 7, 'Sunken Pyramid'], [30, 6, 6, 4, 'Little Pyramid']]) { clear(x, y, w, h + 1); shut(building(x, y, w, h, 'pyramid', name)); }
    monument('statue', 22, 16, 6, 3, { dex: 383, stone: 'sand', tall: 132, name: 'Colossus Of Groudon' });
    sign(25, 20, 'The Colossus Of Groudon. The old ones say it was carved to hold the sun in the sky.');
    for (const [x, y, s] of [[50, 44, 11], [12, 68, 12], [76, 112, 14], [112, 140, 15]]) monument('buried', x, y, 6, 2, { seed: s });
    const head = monument('buried', 34, 80, 6, 2, { seed: 13, door: true, name: 'A Buried Head' });
    sign(31, 82, 'Sand pours into a dark opening under the stone head.');
    for (const [x, y, t, s] of [[40, 30, 82, 71], [8, 40, 64, 72], [56, 92, 74, 73], [100, 142, 90, 74], [24, 96, 60, 75], [122, 112, 70, 76]]) monument('hoodoo', x, y, 2, 1, { stone: 'sand', tall: t, seed: s });
    monument('rockarch', 24, 58, 6, 1, { posts: true, stone: 'sand' });
    const sink = monument('sinkhole', 45, 34, 4, 2, { door: true, name: 'A Sinkhole' });
    sign(43, 37, 'A sinkhole. The sand runs down into a cave far below.');
    npc('nomad', 20, 30, 'hiker', 'down', ['I’ve crossed the Dune Sea forty times. The forty-first, I’ll find the city under it.', 'Watch the sand ripple. That’s Sandaconda, swimming under it.']);
    sign(40, 40, 'The Golden Dune Sea. The dunes move a little every night. Mark your way.');
    // the trails: from the city's west gate across the dunes, down to the oasis; from the south gate to the ruins
    trail([[56, 21], [46, 24], [36, 22], [28, 21]]); trail([[46, 24], [46, 33]]); trail([[36, 22], [34, 40], [38, 60], [36, 78]]);
    trail([[37, 83], [36, 92], [34, 98]]); trail([[89, 40], [80, 98], [74, 110], [70, 126]]); trail([[100, 100], [112, 108], [130, 124], [150, 108]], 'P', 2, ['S', 'G', 'T']);
    trail([[119, 21], [124, 21]]);
    for (let i = 0, r = rand(813); i < 90; i++) { const x = 2 + Math.floor(r() * 176), y = 2 + Math.floor(r() * 146); const z = m.z[y][x]; if (at(x, y) !== 'S' || z === 'sunspire' || m.green.has(y * W7 + x)) continue; prop(x, y, r() < 0.62 ? 'cactus' : 'bones', { c: Math.floor(r() * 3) }); }
    for (let i = 0, r = rand(877); i < 170; i++) { const x = 2 + Math.floor(r() * 176), y = 2 + Math.floor(r() * 146); const z = m.z[y][x]; if (at(x, y) !== 'S' && at(x, y) !== 'G') continue; if (z === 'sunspire' || m.block.has(y * W7 + x) || m.green.has(y * W7 + x)) continue; prop(x, y, ['shrub', 'shrub', 'agave', 'deadtree', 'rocks', 'rocks'][Math.floor(r() * 6)], { c: Math.floor(r() * 3) }); }
    m.circles.push({ x: 25 * 16, y: 17 * 16, r: 110, h: 160, dex: [330, 330, 630] }, { x: 40 * 16, y: 60 * 16, r: 130, h: 120, dex: [630, 629, 330] });

    // ---------------------------------------------------------------- the ways in and out
    m.warps.push({ x: 89, y: 0, to: 'voltaris', tx: 34, ty: 147, dir: 'up' }, { x: 90, y: 0, to: 'voltaris', tx: 35, ty: 147, dir: 'up' });
    m.warps.push({ x: moonP.door[0], y: moonP.door[1], to: 'moon_pyramid', tx: 15, ty: 26, dir: 'up' }, { x: starP.door[0], y: starP.door[1], to: 'star_pyramid', tx: 14, ty: 24, dir: 'up' });
    m.warps.push({ x: head.doorAt[0], y: head.doorAt[1], to: 'buried_city', tx: 21, ty: 30, dir: 'up' });
    m.warps.push({ x: great.door[0], y: great.door[1], to: 'solstice_ruins', tx: 30, ty: 37, dir: 'up' });
    m.warps.push({ x: sink.doorAt[0], y: sink.doorAt[1], to: 'solstice_ruins', tx: 9, ty: 10, dir: 'down' });
    m.warps.push({ x: canyonCave.doorAt[0], y: canyonCave.doorAt[1], to: 'solstice_ruins', tx: 72, ty: 9, dir: 'down' });
    m.warps.push({ x: highCave.doorAt[0], y: highCave.doorAt[1], to: 'solstice_ruins', tx: 70, ty: 47, dir: 'down' });
    m.warps.push({ x: temple.door[0], y: temple.door[1], to: 'celestial', tx: 79, ty: 137, dir: 'up' }); // release 26c
    return m;
  }
  // ------------------------------------------------------------------ Region 8: the Celestial Highlands (release 26c)
  // The owner, 23 Nov 2026: "REGION 8 — CELESTIAL HIGHLANDS. Environment: Floating islands, sky temples, waterfalls,
  // mountains, and celestial ruins. Theme: Sky, heavens, ancient guardians, and endgame exploration." 160 × 140 of open
  // sky (`_`, never walked) with islands floating in it, joined by sky bridges; reached up the stair inside the Temple
  // Of The Sun in the Solstice Desert (Trainer Level 90). Drawn in its own ground (static/wild.js `CELESTIAL`).
  //   Haloreach            the town on the southern island: Poké Center, Pokémart, the Halo Shrine, white houses
  //   Skyreach Isles       small islands strung on bridges (west)
  //   Cloudfall Cascades   a high island of lakes whose rivers pour off its edge as waterfalls (north-west)
  //   Celestial Ruins      broken colonnades, statues and the Celestial Sanctum (north middle), the highest levels
  //   Starpeak Mountains   pale peaks with passes through them (north-east)
  //   The Seraph Temples   three temples among pillars (east)
  function celestial() {
    const m = grid(160, 140, '_');
    m.id = 'celestial'; m.name = 'Celestial Highlands'; m.celestial = true;
    const at = (x, y) => (inb(m, x, y) ? m.t[y][x] : '');
    const npc = (id, x, y, look, dir, lines, opts = {}) => { if (!WALK.has(at(x, y))) set(m, x, y, 'G'); m.npcs.push(Object.assign({ id, x, y, look, dir, lines }, opts)); };
    const sign = (x, y, text) => { set(m, x, y, 'Y'); m.signs.push({ x, y, text }); };
    const building = (x, y, w, h, kind, name) => { rect(m, x, y, w, h, 'H'); const dx = x + Math.floor(w / 2); set(m, dx, y + h - 1, 'O'); const b = { x, y, w, h, kind, name, door: [dx, y + h - 1] }; m.buildings.push(b); return b; };
    const shut = (b) => { set(m, b.door[0], b.door[1], 'H'); b.door = [-1, -1]; return b; };
    const scrub = (x0, y0, w, h, n, seed) => { const r = rand(seed); for (let i = 0; i < n; i++) blob(m, x0 + 3 + r() * (w - 6), y0 + 3 + r() * (h - 6), 2 + r() * 4, 1.5 + r() * 3, 'T', seed * 17 + i, ['G'], 0.35); };
    m.props = []; m.block = new Set();
    const prop = (x, y, k, o = {}) => { if (!inb(m, x, y) || !WALK.has(at(x, y)) || m.block.has(y * 160 + x)) return; m.props.push(Object.assign({ x, y, k }, o)); if (!o.pass) m.block.add(y * 160 + x); };
    const island = (cx, cy, rx, ry, seed) => blob(m, cx, cy, rx, ry, 'G', seed, ['_', 'Q'], 0.28);
    const zoneLand = (x0, y0, w, h, id) => { for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) if (inb(m, x, y) && at(x, y) !== '_' && at(x, y) !== ';') m.z[y][x] = id; };
    // A river from (x, y) down to its island's edge, then a waterfall into the sky below.
    const fall = (x, y) => { let j = y; while (inb(m, x, j) && at(x, j) !== '_') { if (at(x, j) !== 'W') set(m, x, j, 'W'); j++; } for (let k = 0; k < 6 && at(x, j + k) === '_'; k++) set(m, x, j + k, ';'); };
    // ---------------------------------------------------------------- the sky bridges (drawn first: islands cover their ends)
    const bridge = (pts) => path(m, pts, 'Q', 2);
    bridge([[79, 112], [79, 30]]);                              // Haloreach up to the Celestial Ruins
    bridge([[60, 118], [40, 118]]); bridge([[40, 118], [40, 92]]); bridge([[40, 104], [22, 104]]); bridge([[40, 118], [40, 128], [22, 128]]);
    bridge([[40, 92], [40, 70], [44, 70]]); bridge([[44, 70], [18, 70], [18, 80]]); bridge([[44, 72], [44, 30]]);
    bridge([[46, 24], [80, 24]]); bridge([[80, 24], [118, 24]]); bridge([[128, 30], [128, 82]]); bridge([[96, 118], [126, 118]]);
    // ---------------------------------------------------------------- Haloreach (the southern island)
    island(80, 118, 22, 15, 901);
    rect(m, 62, 104, 36, 24, 'L'); rect(m, 77, 126, 6, 14, 'L');
    zoneLand(56, 98, 48, 42, 'haloreach');
    building(64, 106, 6, 3, 'center', 'Poké Center'); building(72, 106, 5, 3, 'mart', 'Pokémart');
    // (release 47, the owner: "There are buildings in the entire region that dont match this region like the sandy looking
    // buildings"): the four homes in the approved white modern townhouse designs, not the desert's adobe
    for (const [x, y, name, kind] of [[63, 116, 'Cloud House', 'modern1'], [63, 122, 'Feather House', 'modern2'], [91, 116, 'Starlight House', 'modern3'], [91, 122, 'Dawn House', 'modern4']]) shut(building(x, y, 4, 3, kind, name));
    for (const [x, y] of [[70, 114], [89, 114], [70, 124], [89, 124]]) prop(x, y, 'pillar', { c: 1 });
    npc('joy', 67, 110, 'joy', 'down', ['Welcome to the Haloreach Poké Center, the highest in the world! Let me heal your team.'], { action: 'heal' });
    m.npcs.push({ id: 'halochansey', x: 68, y: 110, mon: 242, dir: 'down', lines: ['Blissey hums a soft tune.'] });
    npc('clerk', 74, 110, 'clerk', 'down', ['Welcome! Everything up here came up the Temple stair on someone’s back.'], { action: 'shop' });
    npc('skysage', 86, 112, 'elder', 'left', ['The guardians of the sky sleep in the ruins to the north. Some wake grown huge, glowing red.', 'We call them Dynamax Pokémon. Catch one, and you’ll have caught a piece of the sky.']);
    npc('cloudgirl', 76, 120, 'villager2', 'down', ['Don’t look down! Well, look down once. It’s beautiful.']);
    npc('bridgekeeper', 61, 118, 'hiker', 'right', ['The bridges west lead to the Skyreach Isles. Hold the rail when the wind blows.']);
    m.npcs.push({ id: 'togekiss', x: 82, y: 122, mon: 468, dir: 'left', lines: ['Togekiss glides a little circle and lands again.'] });
    sign(78, 100, 'Haloreach. The town above the clouds.');
    // ---------------------------------------------------------------- the Skyreach Isles (west)
    for (const [cx, cy, rx, ry, s] of [[40, 118, 7, 5, 911], [22, 104, 6, 4, 912], [40, 92, 6, 4, 913], [18, 80, 6, 5, 914], [44, 70, 7, 4, 915], [22, 128, 5, 3, 916]]) island(cx, cy, rx, ry, s);
    zoneLand(2, 60, 54, 78, 'skyreach_isles');
    scrub(4, 62, 52, 74, 14, 917);
    scatter(m, 4, 62, 52, 74, 'E', 0.03, 918, ['G']);
    sign(38, 116, 'The Skyreach Isles. Every island a different wind.');
    npc('kiteflyer', 22, 106, 'trainerm', 'left', ['My Swablu flies higher than any kite. It just won’t come down when I ask.']);
    // ---------------------------------------------------------------- Cloudfall Cascades (north-west)
    island(32, 28, 26, 19, 921);
    blob(m, 24, 22, 7, 4.5, 'W', 922, ['G'], 0.25); blob(m, 46, 32, 6, 4, 'W', 923, ['G'], 0.25);
    fall(20, 22); fall(21, 22); fall(48, 32); fall(49, 32);
    fall(19, 22); fall(22, 22); fall(47, 32); // (release 29c: the great falls, wider)
    zoneLand(2, 2, 64, 52, 'cloudfall_cascades');
    scrub(4, 4, 58, 46, 14, 924);
    scatter(m, 4, 4, 58, 46, 'E', 0.04, 925, ['G']);
    for (let y = 2; y < 54; y++) for (let x = 2; x < 66; x++) if (at(x, y) === 'G' && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => at(x + a, y + b) === 'W') && (x + y) % 2) set(m, x, y, 'R');
    sign(40, 40, 'Cloudfall Cascades. The rivers here fall forever.');
    npc('painter', 34, 18, 'trainerf', 'down', ['I’ve painted the falls a hundred times. They never come out the same.']);
    m.npcs.push({ id: 'milotic', x: 30, y: 30, mon: 350, dir: 'left', lines: ['Milotic rests by the lake, shining.'] });
    // ---------------------------------------------------------------- the Celestial Ruins (north middle)
    island(80, 26, 14, 19, 931);
    rect(m, 72, 10, 16, 34, 'L', ['G']);
    for (let y = 16; y <= 40; y += 6) { prop(73, y, 'pillar', { c: y % 3 }); prop(86, y, 'pillar', { c: (y + 1) % 3 }); }
    for (const [x, y] of [[76, 30], [83, 30]]) prop(x, y, 'statue');
    for (const [x, y] of [[69, 20], [91, 34]]) prop(x, y, 'obelisk');
    zoneLand(62, 2, 36, 46, 'celestial_ruins');
    scrub(64, 6, 32, 40, 8, 932);
    sign(78, 44, 'The Celestial Ruins. Who built a city in the sky?');
    npc('starscholar', 82, 36, 'scientist', 'left', ['The carvings here show eight Hearths, not seven. The eighth burns in the sky.', 'The guardians grow huge when the stars are right. I’ve seen them glow red from here.']);
    // ---------------------------------------------------------------- Starpeak Mountains (north-east)
    island(128, 26, 26, 19, 941);
    blob(m, 130, 20, 14, 9, 'M', 942, ['G'], 0.3); blob(m, 146, 34, 8, 6, 'M', 943, ['G'], 0.3); blob(m, 112, 36, 6, 5, 'M', 944, ['G'], 0.3);
    // (release 47, the owner: "not clear where is the walk path"): one clear route: from the bridge in the west along the
    // pass to the crossing, north up between the peaks to the lookout, south down to the bridge to the Seraph Temples
    path(m, [[104, 24], [130, 24]], 'P', 2); path(m, [[130, 24], [130, 8]], 'P', 2); path(m, [[128, 24], [128, 46]], 'P', 2);
    zoneLand(98, 2, 60, 46, 'starpeak_mountains');
    scrub(100, 6, 56, 40, 12, 945);
    sign(108, 22, 'Starpeak Mountains. On a clear night you can touch the stars.');
    npc('climber2', 131, 12, 'hiker', 'down', ['Top of the world! Well, top of the sky. Same thing up here.']);
    // ---------------------------------------------------------------- the Seraph Temples (east)
    island(132, 96, 22, 24, 951);
    rect(m, 116, 88, 34, 3, 'L', ['G']); rect(m, 131, 91, 2, 13, 'L', ['G']); rect(m, 112, 117, 20, 2, 'L', ['G']);
    for (const [x, y] of [[116, 94], [146, 94], [116, 100], [146, 100], [122, 114], [142, 114]]) prop(x, y, 'pillar', { c: (x + y) % 3 });
    zoneLand(104, 66, 54, 60, 'seraph_temples');
    scrub(108, 70, 46, 52, 10, 952);
    sign(130, 91, 'The Seraph Temples. Speak softly. The guardians listen.');
    npc('acolyte', 134, 92, 'miko', 'down', ['Three temples, three guardians. The fourth temple is the sky itself.']);
    // ---------------------------------------------------------------- release 29c: the city above the clouds
    // The owner, 24 Nov 2026: "Completely redesign the map with elaborate architectural structures ... Temples should
    // have different architectural designs ... Temples must be physically enterable". Each monument stands on its
    // footprint (blocked, its ground kept) and is drawn in 2.5D (static/wild-monuments.js); one with a door opens into
    // its halls.
    m.monuments = []; m.cloudBanks = [];
    const W8 = m.w;
    const monument = (k, x, y, w, h, o = {}) => {
      const v = Object.assign({ k, x, y, w, h }, o);
      for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) {
        if (!inb(m, i, j)) continue;
        if (at(i, j) === '_' || at(i, j) === ';' || at(i, j) === 'W' || at(i, j) === 'T' || at(i, j) === 'E') set(m, i, j, o.floor || 'L');
        if (!(o.posts && i > x && i < x + w - 1)) m.block.add(j * W8 + i);
      }
      if (o.door) { const dx = x + Math.floor(w / 2), dy = y + h - 1; m.block.delete(dy * W8 + dx); set(m, dx, dy, 'O'); v.doorAt = [dx, dy]; for (let j = dy + 1; j <= dy + 2; j++) { if (at(dx, j) === '_' || at(dx, j) === 'T') set(m, dx, j, 'L'); m.block.delete(j * W8 + dx); } }
      m.monuments.push(v);
      return v;
    };
    const land = (x, y, w, h, c = 'L') => rect(m, x, y, w, h, c);
    // Haloreach: the Halo Shrine in rose marble, Arceus in gold over the plaza, a fountain, gardens, a terrace over the
    // sky, an arch at the north gate.
    monument('parthenon', 84, 104, 12, 5, { stone: 'rose', name: 'Halo Shrine' });
    monument('statue', 77, 113, 4, 2, { dex: 493, stone: 'gold', tall: 92, name: 'Statue Of Arceus' });
    monument('fountain', 71, 118, 3, 2);
    monument('garden', 85, 118, 4, 2, { seed: 41 }); monument('garden', 85, 124, 4, 2, { seed: 42 });
    land(62, 129, 8, 4); monument('deck', 62, 129, 8, 4, { pass: true, name: 'Haloreach Terrace' });
    for (const [x, y] of [[62, 129], [63, 129], [64, 129], [65, 129], [66, 129], [67, 129], [68, 129], [69, 129], [62, 130], [62, 131], [62, 132], [69, 130], [69, 131], [69, 132], [63, 132], [64, 132], [65, 132], [66, 132], [67, 132], [68, 132]]) m.block.delete(y * W8 + x);
    land(64, 127, 4, 2);
    for (const x of [78, 81]) { set(m, x, 101, 'G'); set(m, x, 102, 'G'); }
    monument('arch', 78, 101, 4, 1, { posts: true, name: 'The North Gate' });
    // The Sky Palace: a new island in the middle of the sky, the palace on it, a courtyard with a fountain, crystals and
    // a waterfall off its southern edge; bridges west to the great bridge and east to the Seraph Temples.
    island(104, 60, 16, 12, 961);
    land(92, 56, 24, 12);
    rect(m, 110, 64, 4, 3, 'W'); fall(111, 67); fall(112, 67);   // (release 47: a clean rectangular pool, its edges straight, not a jagged pond in the paving)
    bridge([[80, 62], [90, 62]]); bridge([[118, 62], [128, 62]]);
    const palace = monument('palace', 96, 50, 16, 6, { door: true, name: 'Sky Palace' });
    monument('fountain', 102, 60, 3, 2);
    for (const [x, y, h] of [[93, 57, [130, 210, 255]], [114, 57, [200, 160, 255]], [93, 65, [200, 160, 255]], [96, 65, [130, 210, 255]]]) monument('crystal', x, y, 2, 1, { hue: h, seed: x + y });
    for (const [x, y] of [[97, 58], [110, 58], [97, 63], [110, 63]]) prop(x, y, 'pillar', { c: 1 });
    zoneLand(88, 44, 34, 30, 'seraph_temples');
    m.cloudBanks.push({ x: 92 * 16, y: 68 * 16, w: 90, h: 22 }, { x: 118 * 16, y: 54 * 16, w: 80, h: 20 });
    // The Celestial Gardens: a floating garden island west of the great bridge: flower beds, fountains, a blossom tree,
    // Pokémon resting and playing.
    island(58, 52, 11, 8, 962);
    bridge([[66, 52], [79, 52]]); bridge([[48, 56], [48, 66]]);
    land(52, 48, 13, 9, 'G');
    monument('fountain', 57, 51, 3, 2, { floor: 'G' });
    for (const [x, y, s] of [[52, 48, 51], [61, 48, 52], [52, 55, 53], [61, 55, 54]]) monument('garden', x, y, 3, 2, { seed: s, floor: 'G' });
    m.npcs.push({ id: 'garden_altaria', x: 56, y: 54, mon: 334, dir: 'right', perch: true, lines: ['Altaria hums a soft song among the flowers.'] });
    m.npcs.push({ id: 'garden_comfey', x: 60, y: 50, mon: 764, dir: 'left', lines: ['Comfey is weaving a garland.'] });
    m.npcs.push({ id: 'garden_swablu', x: 63, y: 53, mon: 333, dir: 'left', motion: 'sleep', perch: true, lines: ['Swablu naps on a cloud of its own fluff.'] });
    sign(58, 57, 'The Celestial Gardens. Tended by the Pokémon themselves.');
    zoneLand(46, 42, 22, 20, 'skyreach_isles');
    // The Great Nest: an island south-east where the great flyers gather.
    island(140, 130, 10, 6, 963);
    bridge([[140, 118], [140, 127]]);
    monument('nest', 131, 128, 6, 3, { name: 'The Great Nest' });
    sign(139, 133, 'The Great Nest. Look up. Something is always coming home.');
    zoneLand(128, 122, 26, 18, 'seraph_temples');
    // Statues of the sky's guardians: Lugia by the falls, Rayquaza in gold among the ruins, Ho-Oh in gold before the
    // Seraph Temple, Dragonite on the Skyreach Isles.
    monument('statue', 36, 35, 4, 2, { dex: 249, stone: 'marble', tall: 88, name: 'Statue Of Lugia' });
    monument('statue', 78, 20, 4, 2, { dex: 384, stone: 'gold', tall: 104, name: 'Statue Of Rayquaza' });
    monument('statue', 138, 94, 4, 2, { dex: 250, stone: 'gold', tall: 90, name: 'Statue Of Ho-Oh' });
    monument('statue', 15, 77, 4, 2, { dex: 149, stone: 'marble', tall: 70, name: 'Statue Of Dragonite' });
    // The Celestial Ruins: the Celestial Sanctum, columns standing and fallen, half lost in cloud.
    monument('parthenon', 74, 6, 12, 5, { name: 'Celestial Sanctum' });
    for (const [x, y, w, s] of [[64, 12, 6, 61], [88, 14, 6, 62], [65, 38, 5, 63], [90, 30, 5, 64]]) monument('ruin', x, y, w, 2, { seed: s });
    monument('crystal', 70, 28, 2, 1, { hue: [196, 150, 255], seed: 71 });
    for (const [x, y] of [[64, 14], [90, 16], [66, 40], [92, 32], [80, 12]]) m.cloudBanks.push({ x: x * 16, y: y * 16, w: 70, h: 20 });
    // The Seraph Temples: three temples, each its own: the Temple Of The Moon a round colonnade under a dome, the
    // Temple Of The Stars a slender spire ringed with gold, the Seraph Temple a stepped temple you can enter.
    monument('rotunda', 118, 80, 12, 6, { name: 'Temple Of The Moon' });
    monument('spire', 139, 80, 6, 5, { name: 'Temple Of The Stars' });
    const seraph = monument('ziggurat', 125, 104, 14, 7, { door: true, name: 'Seraph Temple' });
    monument('crystal', 148, 104, 2, 1, { hue: [130, 210, 255], seed: 81 });
    monument('crystal', 114, 104, 2, 1, { hue: [255, 210, 140], seed: 82 });
    // Starpeak: crystals in the passes, a lookout over the whole region at the top.
    for (const [x, y, s] of [[118, 14, 91], [144, 22, 92], [136, 44, 93]]) monument('crystal', x, y, 2, 1, { hue: [150, 220, 255], seed: s });
    land(127, 4, 8, 4); monument('deck', 127, 4, 8, 4, { pass: true, name: 'Starpeak Lookout' });
    for (let j = 4; j < 8; j++) for (let i = 127; i < 135; i++) if (!(j === 4 || i === 127 || i === 134)) m.block.delete(j * W8 + i);
    sign(131, 9, 'Starpeak Lookout. On a clear day you can see all eight regions.');
    // Cloudfall: a lookout over the falls, a ruin in the mist.
    land(6, 24, 6, 4); monument('deck', 6, 24, 6, 4, { pass: true, name: 'Cloudfall Lookout' });
    for (let j = 24; j < 28; j++) for (let i = 6; i < 12; i++) if (!(j === 24 || i === 6 || i === 11)) m.block.delete(j * W8 + i);
    monument('ruin', 48, 18, 6, 2, { seed: 65 });
    m.cloudBanks.push({ x: 50 * 16, y: 19 * 16, w: 80, h: 22 }, { x: 22 * 16, y: 42 * 16, w: 90, h: 22 });
    // Skyreach: a little shrine on its island, crystals.
    monument('rotunda', 36, 88, 8, 4, { name: 'Wind Shrine' });
    monument('crystal', 25, 126, 2, 1, { hue: [255, 190, 230], seed: 95 });
    // The ways into the halls.
    m.warps.push({ x: palace.doorAt[0], y: palace.doorAt[1], to: 'sky_palace', tx: 19, ty: 27, dir: 'up' });
    m.warps.push({ x: seraph.doorAt[0], y: seraph.doorAt[1], to: 'seraph_halls', tx: 14, ty: 23, dir: 'up' });
    // ---------------------------------------------------------------- the ways in and out
    set(m, 79, 139, 'U'); set(m, 80, 139, 'U');
    m.warps.push({ x: 79, y: 139, to: 'solstice', tx: 153, ty: 121, dir: 'down' }, { x: 80, y: 139, to: 'solstice', tx: 153, ty: 121, dir: 'down' });
    return m;
  }
  // ------------------------------------------------------------------ Region 8's halls (release 29c)
  // The owner, 24 Nov 2026: "Inside, add: Extravagant grand halls with high ceilings. Massive pillars and elaborate
  // decorations. Beautiful floors, glowing patterns, and celestial lighting. Large chambers and interconnected rooms.
  // Hidden passages and smaller chambers. Pokémon naturally wandering and spawning inside." Drawn in their own marble and
  // gold (static/wild.js `hallTile`): `L` the floor, `r` the carpet, `D` the glowing star mosaic where wild Pokémon are
  // met, `#` a great column, `Z` the walls with their arched windows of light, `m` a wall that is only a curtain of light
  // (a hidden way).
  function grandHall(id, name, w, h, zid, back, plan) {
    const m = grid(w, h, 'Z');
    m.id = id; m.name = name; m.indoor = true; m.hall = plan.hall || 'sky';
    m.props = []; m.block = new Set(); m.monuments = [];
    plan.rooms.forEach(([x, y, rw, rh]) => rect(m, x, y, rw, rh, 'L'));
    zone(m, 0, 0, w, h, zid);
    (plan.carpets || []).forEach(([x, y, rw, rh]) => rect(m, x, y, rw, rh, 'r'));
    (plan.mosaic || []).forEach(([x, y, rw, rh]) => rect(m, x, y, rw, rh, 'D', ['L']));
    (plan.columns || []).forEach(([x, y]) => set(m, x, y, '#'));
    (plan.hidden || []).forEach(([x, y, rw, rh]) => rect(m, x, y, rw, rh, 'm'));
    const [ex, ey] = plan.exit;
    set(m, ex, ey, 'e'); set(m, ex + 1, ey, 'e');
    m.warps.push({ x: ex, y: ey, to: back[0], tx: back[1], ty: back[2], dir: 'down' }, { x: ex + 1, y: ey, to: back[0], tx: back[1], ty: back[2], dir: 'down' });
    for (const s of plan.statues || []) { m.monuments.push(Object.assign({ k: 'statue', h: 2, w: 3 }, s)); for (let j = s.y; j < s.y + 2; j++) for (let i = s.x; i < s.x + 3; i++) m.block.add(j * w + i); }
    for (const s of plan.crystals || []) { m.monuments.push(Object.assign({ k: 'crystal', w: 2, h: 1 }, s)); m.block.add(s.y * w + s.x); m.block.add(s.y * w + s.x + 1); }
    for (const s of plan.fountains || []) { m.monuments.push(Object.assign({ k: 'fountain', w: 3, h: 2 }, s)); for (let j = s.y; j < s.y + 2; j++) for (let i = s.x; i < s.x + 3; i++) m.block.add(j * w + i); }
    (plan.npcs || []).forEach((n) => m.npcs.push(n));
    (plan.signs || []).forEach((s) => { m.signs.push(s); });
    return m;
  }
  // The Sky Palace: the grand hall of columns on its carpet, the throne room above it with Arceus in gold, a gallery
  // each side, and behind a curtain of light in the west gallery, the Hall Of Wings where Lugia sleeps.
  function skyPalace(back) {
    return grandHall('sky_palace', 'Sky Palace', 40, 30, 'palace_halls', back, {
      rooms: [[8, 12, 24, 17], [14, 2, 12, 9], [18, 10, 4, 3], [1, 13, 6, 11], [33, 13, 6, 11], [7, 17, 2, 3], [31, 17, 2, 3], [1, 2, 6, 8], [33, 2, 6, 8]],
      carpets: [[19, 3, 2, 26]],
      mosaic: [[9, 13, 4, 4], [27, 13, 4, 4], [9, 23, 4, 4], [27, 23, 4, 4], [2, 14, 4, 4], [34, 14, 4, 4], [2, 20, 4, 3], [34, 20, 4, 3], [15, 3, 3, 3], [22, 3, 3, 3], [2, 3, 4, 5], [34, 3, 4, 5]],
      columns: [[11, 18], [11, 21], [28, 18], [28, 21], [15, 14], [24, 14], [15, 26], [24, 26], [15, 7], [24, 7]],
      hidden: [[3, 10, 2, 3], [35, 10, 2, 3]],
      exit: [19, 29],
      statues: [{ x: 18, y: 3, dex: 493, stone: 'gold', tall: 70 }],
      crystals: [{ x: 2, y: 2, hue: [196, 150, 255] }, { x: 36, y: 2, hue: [130, 210, 255] }],
      fountains: [{ x: 18, y: 19 }],
      npcs: [
        { id: 'palace_steward', x: 22, y: 27, look: 'elder', dir: 'left', lines: ['Welcome to the Sky Palace. No one has ruled here for a thousand years, and still the floors shine.', 'The galleries east and west have more rooms than anyone has counted. Some say a few of the walls are only light.'] },
        { id: 'palace_scholar', x: 17, y: 9, look: 'scientist', dir: 'down', lines: ['The mosaic stars glow where the old Pokémon of the palace still sleep. Step on them and they wake.'] },
        { id: 'palace_lugia', x: 3, y: 6, mon: 249, dir: 'down', motion: 'sleep', perch: true, lines: ['Lugia is sleeping, wings folded. Its breath stirs the air of the whole hall.', 'It opens one eye, looks at you, and closes it again.'] },
        { id: 'palace_hooh', x: 36, y: 6, mon: 250, dir: 'down', perch: true, lines: ['Ho-Oh rests on a perch of gold. Its feathers light the room like a sunrise.'] },
      ],
      signs: [{ x: 18, y: 5, text: 'Arceus, who shaped the sky, carved in gold.' }],
    });
  }
  // The Seraph Temple's halls: a hall of the stars on its carpet, two galleries, the inner sanctum, and behind a curtain
  // of light the Star Chamber where Jirachi sleeps.
  function seraphHalls(back) {
    return grandHall('seraph_halls', 'Seraph Temple', 30, 26, 'seraph_halls', back, {
      rooms: [[6, 10, 18, 14], [10, 2, 10, 7], [13, 9, 4, 2], [1, 11, 4, 10], [25, 11, 4, 10], [5, 14, 1, 3], [24, 14, 1, 3], [23, 2, 6, 6]],
      carpets: [[14, 3, 2, 22]],
      mosaic: [[7, 11, 4, 4], [19, 11, 4, 4], [7, 19, 4, 4], [19, 19, 4, 4], [2, 12, 2, 8], [26, 12, 2, 8], [11, 3, 2, 4], [17, 3, 2, 4], [24, 3, 4, 4]],
      columns: [[9, 16], [20, 16], [11, 12], [18, 12], [11, 21], [18, 21]],
      hidden: [[25, 8, 2, 3]],
      exit: [14, 25],
      statues: [{ x: 13, y: 2, dex: 250, stone: 'gold', tall: 56 }],
      crystals: [{ x: 6, y: 10, hue: [130, 210, 255] }, { x: 22, y: 10, hue: [196, 150, 255] }, { x: 24, y: 2, hue: [255, 230, 150] }],
      npcs: [
        { id: 'seraph_priest', x: 16, y: 22, look: 'miko', dir: 'left', lines: ['The Seraph Temple was built for the guardians of the sky. Speak softly here.', 'One room is hidden behind a wall of light. Only the patient find it.'] },
        { id: 'seraph_jirachi', x: 26, y: 4, mon: 385, dir: 'down', motion: 'sleep', perch: true, lines: ['Jirachi is fast asleep, curled in a nest of starlight.', 'It mumbles in its sleep. It sounds like a wish.'] },
      ],
      signs: [{ x: 12, y: 8, text: 'Ho-Oh, the rainbow guardian, carved in gold.' }],
    });
  }

  // ------------------------------------------------------------------ Region 7's halls (release 29c)
  // The owner: "Enormous ancient pyramids that players can enter ... Ancient underground chambers. Grand halls with
  // enormous stone pillars. Hidden tombs and mysterious chambers ... Underground sanctuaries and treasure rooms." In
  // sandstone (static/wild.js `hallTile`, 'sand'): drifts of sand (`D`) where wild Pokémon are met, carved walls with
  // glowing inscriptions and torches, great columns, a wall that is only a curtain of light (`m`) to a hidden room.
  // The Pyramid Of The Moon: the entrance passage, the antechamber, galleries each side, the burial chamber with
  // Cofagrigus's sarcophagus, and behind a curtain of light the treasure room.
  function moonPyramid(back) {
    return grandHall('moon_pyramid', 'Pyramid Of The Moon', 32, 28, 'moon_pyramid', back, {
      hall: 'sand',
      rooms: [[14, 18, 4, 9], [8, 12, 16, 7], [11, 2, 10, 8], [15, 10, 2, 2], [1, 10, 6, 12], [7, 14, 1, 2], [25, 10, 6, 12], [24, 14, 1, 2], [1, 1, 8, 6]],
      carpets: [[15, 5, 2, 22]],
      mosaic: [[9, 13, 4, 4], [19, 13, 4, 4], [2, 11, 4, 4], [26, 11, 4, 4], [2, 17, 4, 4], [26, 17, 4, 4], [12, 3, 3, 3], [17, 3, 3, 3], [2, 2, 5, 3]],
      columns: [[10, 16], [21, 16], [14, 21], [17, 21], [12, 7], [19, 7]],
      hidden: [[3, 7, 2, 3]],
      exit: [15, 27],
      statues: [{ x: 14, y: 2, dex: 563, stone: 'sand', tall: 40 }],
      crystals: [{ x: 2, y: 1, hue: [255, 210, 90] }, { x: 6, y: 1, hue: [255, 200, 80] }],
      npcs: [
        { id: 'moon_explorer', x: 17, y: 24, look: 'hiker', dir: 'left', lines: ['The Pyramid Of The Moon. Its builders slept by moonlight and worked by it too.', 'The inscriptions glow when no one is looking at them. Try it.'] },
        { id: 'moon_sigilyph', x: 27, y: 13, mon: 561, dir: 'left', perch: true, lines: ['Sigilyph hangs in the air, still as a carving, watching the door.'] },
      ],
      signs: [{ x: 13, y: 9, text: 'Carved over the tomb: "Here sleeps the keeper of the moon. Wake it gently."' }],
    });
  }
  // The Pyramid Of The Stars: the passage, the great star chamber, its shrine above with Sigilyph in gold, side rooms,
  // and behind a curtain of light the star vault.
  function starPyramid(back) {
    return grandHall('star_pyramid', 'Pyramid Of The Stars', 30, 26, 'star_pyramid', back, {
      hall: 'sand',
      rooms: [[13, 17, 4, 8], [6, 8, 18, 10], [10, 1, 10, 6], [14, 7, 2, 1], [1, 9, 4, 7], [5, 12, 1, 2], [25, 9, 4, 7], [24, 12, 1, 2], [24, 1, 5, 5]],
      carpets: [[14, 3, 2, 22]],
      mosaic: [[7, 9, 4, 4], [19, 9, 4, 4], [7, 14, 4, 3], [19, 14, 4, 3], [2, 10, 2, 5], [26, 10, 2, 5], [11, 2, 3, 3], [16, 2, 3, 3]],
      columns: [[10, 12], [19, 12], [13, 20], [16, 20]],
      hidden: [[26, 6, 2, 3]],
      exit: [14, 25],
      statues: [{ x: 13, y: 1, dex: 561, stone: 'gold', tall: 44 }],
      crystals: [{ x: 24, y: 1, hue: [120, 230, 255] }, { x: 27, y: 3, hue: [196, 150, 255] }],
      npcs: [
        { id: 'star_scholar', x: 16, y: 22, look: 'scientist', dir: 'left', lines: ['The ceiling once showed every star. The sand has eaten most of them.', 'There is a room no map shows. The light gives it away.'] },
        { id: 'star_claydol', x: 25, y: 3, mon: 344, dir: 'down', lines: ['Claydol turns slowly in the dark, its eyes glowing one by one.'] },
      ],
      signs: [{ x: 12, y: 7, text: 'Sigilyph, the star guardian, cast in gold.' }],
    });
  }
  // The Buried City: under the stone head in the Dune Sea, a city the sand swallowed: its sunken plaza of columns, the
  // sanctuary with Regirock carved in stone, houses, a tunnel east, and behind a curtain of light the treasure room
  // where Regirock itself stands.
  function buriedCity(back) {
    return grandHall('buried_city', 'The Buried City', 44, 32, 'buried_city', back, {
      hall: 'sand',
      rooms: [[20, 24, 4, 7], [6, 12, 32, 13], [16, 2, 12, 8], [21, 10, 2, 2], [1, 14, 4, 8], [5, 17, 1, 2], [39, 14, 4, 8], [38, 17, 1, 2], [36, 2, 7, 6]],
      mosaic: [[7, 13, 6, 4], [30, 13, 6, 4], [7, 20, 6, 4], [30, 20, 6, 4], [16, 16, 4, 3], [24, 16, 4, 3], [2, 15, 2, 6], [40, 15, 2, 6], [17, 3, 3, 4], [24, 3, 3, 4], [37, 4, 2, 3]],
      columns: [[10, 15], [14, 15], [29, 15], [33, 15], [10, 22], [14, 22], [29, 22], [33, 22]],
      hidden: [[39, 8, 2, 6]],
      exit: [21, 31],
      statues: [{ x: 20, y: 2, dex: 377, stone: 'sand', tall: 56 }],
      crystals: [{ x: 37, y: 2, hue: [255, 210, 90] }, { x: 40, y: 2, hue: [255, 190, 80] }],
      npcs: [
        { id: 'buried_archaeologist', x: 23, y: 27, look: 'hiker', dir: 'left', lines: ['A whole city, under the dunes! The stone head above was its gate.', 'The people who lived here carved Regirock everywhere. I wonder why.'] },
        { id: 'buried_regirock', x: 40, y: 5, mon: 377, dir: 'down', lines: ['Regirock stands motionless among the treasure. Its lights blink, slowly, as if it is dreaming.'] },
      ],
      signs: [{ x: 19, y: 9, text: 'Carved on the wall: a figure of seven stones, guarding a city of gold.' }],
    });
  }

  // The Forgotten Underground (release 26b, the Ancient Ruins: halls under the Great Pyramid; release 29e: grown into the
  // caves and tunnels under the whole desert): the old sand-drifted corridors and sunken court under the pyramid, a cave
  // under the sinkhole in the dunes, a long tunnel east to the canyon's cave, another south-east past an underground lake
  // to the highlands' cave. Dark; wild Pokémon in the gravel.
  function solsticeRuins() {
    const m = grid(80, 56, 'c');
    m.id = 'solstice_ruins'; m.name = 'Forgotten Underground'; m.dark = true;
    const dig = (x, y, w, h) => rect(m, x, y, w, h, 'C');
    dig(28, 30, 5, 9); dig(10, 28, 40, 3); dig(10, 8, 4, 22); dig(46, 8, 4, 22); dig(10, 5, 40, 4); dig(22, 12, 16, 12); dig(26, 24, 3, 5); dig(4, 16, 7, 4); dig(49, 16, 7, 4);
    // the cave under the sinkhole, joined to the old halls
    blob(m, 8, 10, 4.5, 3.5, 'C', 862, ['c'], 0.3); path(m, [[8, 12], [8, 17]], 'C', 2);
    // the tunnel east to the canyon's cave
    path(m, [[55, 17], [61, 17], [61, 12], [70, 12]], 'C', 2); blob(m, 72, 10, 5, 3.5, 'C', 863, ['c'], 0.3);
    // the tunnel south-east past the underground lake to the highlands' cave
    path(m, [[48, 30], [56, 30], [56, 38], [64, 38], [64, 46], [68, 46]], 'C', 2);
    blob(m, 59, 41, 5, 3, 'C', 864, ['c'], 0.3); blob(m, 59, 42, 3, 1.6, 'W', 865, ['C'], 0.2);
    blob(m, 70, 47, 5, 4, 'C', 866, ['c'], 0.3);
    zone(m, 0, 0, 80, 56, 'ancient_ruins');
    scatter(m, 0, 0, 80, 56, 'K', 0.04, 861, ['C']);
    for (const [x, y] of [[30, 37], [31, 37], [30, 38], [31, 38], [30, 32], [30, 29], [12, 20], [47, 20], [30, 6], [24, 18], [9, 10], [9, 9], [10, 9], [72, 9], [72, 8], [73, 8], [70, 47], [70, 45], [71, 45], [8, 12], [8, 15]]) if (m.t[y][x] === 'K') m.t[y][x] = 'C';
    set(m, 30, 39, 'U'); set(m, 31, 39, 'U');
    set(m, 9, 7, 'U'); set(m, 10, 7, 'U'); set(m, 72, 7, 'U'); set(m, 73, 7, 'U'); set(m, 70, 44, 'U'); set(m, 71, 44, 'U');
    m.warps.push({ x: 30, y: 39, to: 'solstice', tx: 100, ty: 55, dir: 'down' }, { x: 31, y: 39, to: 'solstice', tx: 100, ty: 55, dir: 'down' });
    m.warps.push({ x: 9, y: 7, to: 'solstice', tx: 47, ty: 37, dir: 'down' }, { x: 10, y: 7, to: 'solstice', tx: 47, ty: 37, dir: 'down' });
    m.warps.push({ x: 72, y: 7, to: 'solstice', tx: 172, ty: 7, dir: 'down' }, { x: 73, y: 7, to: 'solstice', tx: 172, ty: 7, dir: 'down' });
    m.warps.push({ x: 70, y: 44, to: 'solstice', tx: 170, ty: 109, dir: 'down' }, { x: 71, y: 44, to: 'solstice', tx: 170, ty: 109, dir: 'down' });
    m.npcs.push({ id: 'ruinscholar', x: 24, y: 14, look: 'scientist', dir: 'right', lines: ['These walls are carved with six fires. And a seventh, scratched out.', 'Whoever built this knew the Hearths. Maybe they built the first ones.'] });
    m.npcs.push({ id: 'cavehiker', x: 61, y: 15, look: 'hiker', dir: 'down', lines: ['These tunnels join the whole desert together. The sinkhole, the canyon, the highlands, all of it.'] });
    return m;
  }

  // ------------------------------------------------------------------ the town squares, organized (release 39)
  // The owner, 26 Nov 2026: "Propose a template for organizing towns in each region. Right now they are all over the
  // place ... a small park or garden in the middle and pathwalk for the human on the side; parks have unique designs per
  // region; the arenas and gym should be at the top part ... arena on the right most top part and gym is the left most.
  // Add cute trees on their sides. Make sure that no roads going to another area is blocked. Pokemon center and mart are
  // on the right side edge with their own small pathway; training center and tools shop on the left side edge; other
  // buildings not needed at the bottom; for vacant slots around the circle, relocate small shops there, except near
  // arena; keep the other buildings outside the big plot of square ... around the square, fill with trees or walls or
  // something so the square is defined, leaving the visible roads open"; "make sure that there is dedicate space to walk
  // into those shops". Each town names its square (the inner area; its border drawn round it unless it has its own
  // wall); the square is cleared and laid out again; every door that moved takes its warps with it (and the halls' ways
  // back out); new buildings come with their insides; houses and the like move just outside, each with a path to the
  // nearest way; the people and signs move to stand where they still can.
  const SMALL = /^(store_|gear$|souvenir$|pokegoods$|boutique$|konbini$|general$|ramen$|takoyaki$|sushi$|taiyaki$|yakitori$|boba$|minerals$|ores$|fossils$|charms$|shop2$|cafe2$|seafood$|icecream$|beachshop$|fastfood$|conv$)/;
  const TEMPLATE = /^(gym_|arena_|center|mart|training$|trainmodern$|toolshop$)/;
  function organize(maps, spec) {
    const m = maps[spec.map];
    if (spec.prep) spec.prep(m, maps);
    // Release 48 (the owner, 28 Nov 2026: "Volcaris city is the pilot / ideal layout and size. Apply the same layout to all other
    // regions ... Same size and buildings center gym arena etc placements. Keep each regions buildings ... designs. Each the
    // square must have a different flooring style than the rest of their region - but somehow same color ... The entire square
    // should be filled with one flooring type instead of the middle part - retain each region the square's middle park
    // designs and decors. Highlight the borders of each the square by placing stack of trees on a certain side and walls on
    // the rest. Entrance or exit going towards other places should [stay open]"; "fits all, adjust the nearby accordingly"):
    // a square laid out on the Voltaris template (spec.tpl: [frame x, frame y, width, height], Voltaris's own 33 x 42 where
    // the land allows, shorter where it does not): its wall round it with gates where the ways in arrive, trees in a band
    // along its west and south insides, the Gym top left, the Arena top right, the Training Center over the Tool Shop down
    // the left, the Poké Center over the Pokémart down the right, the region's own park in the middle, one floor elsewhere.
    const TPL = spec.tpl ? { fx: spec.tpl[0], fy: spec.tpl[1], FW: spec.tpl[2], FH: spec.tpl[3] } : null;
    if (TPL) spec.box = [TPL.fx + 1, TPL.fy + 1, TPL.fx + TPL.FW - 2, TPL.fy + TPL.FH - 2];
    if (TPL && spec.oldBox) {   // the old square's land outside the new frame: the region's ground first (so it is not taken for a way in), then its paths
      const [a0, b0, a1, b1] = spec.oldBox, { fx, fy, FW, FH } = TPL, KEEP = 'PAJQd69UWHOY';
      for (let y = b0; y <= b1; y++) for (let x = a0; x <= a1; x++) {
        if (x >= fx && x <= fx + FW - 1 && y >= fy && y <= fy + FH - 1) continue;
        const c = m.t[y] && m.t[y][x]; if (!c || KEEP.includes(c)) continue;
        m.t[y][x] = spec.outGround || 'G'; if (m.block) m.block.delete(y * m.w + x);
      }
      for (const [x0p, y0p, x1p, y1p, ch] of spec.paths || []) for (let y = y0p; y <= y1p; y++) for (let x = x0p; x <= x1p; x++) if (m.t[y] && !'HO'.includes(m.t[y][x])) m.t[y][x] = ch;
    }
    const [x0, y0, x1, y1] = spec.box;
    const inBox = (x, y) => x >= x0 && x <= x1 && y >= y0 && y <= y1;
    const at = (x, y) => (inb(m, x, y) ? m.t[y][x] : '');
    const key = (x, y) => `${x},${y}`;
    // the ways in and out: walkable squares on the edge with walkable ground just outside
    const exits = [];
    for (let x = x0; x <= x1; x++) { if (WALK.has(at(x, y0 - 1)) && WALK.has(at(x, y0))) exits.push([x, y0, 'N']); if (WALK.has(at(x, y1 + 1)) && WALK.has(at(x, y1))) exits.push([x, y1, 'S']); }
    for (let y = y0; y <= y1; y++) { if (WALK.has(at(x0 - 1, y)) && WALK.has(at(x0, y))) exits.push([x0, y, 'W']); if (WALK.has(at(x1 + 1, y)) && WALK.has(at(x1, y))) exits.push([x1, y, 'E']); }
    {   // a way in is a short opening; along a long open edge (sand, lawn, a ring of path) only its middle is kept
      const runs = [];
      for (const e of exits) { const r = runs.find((q) => q.d === e[2] && q.items.some(([x, y]) => Math.abs(x - e[0]) + Math.abs(y - e[1]) === 1)); if (r) r.items.push(e); else runs.push({ d: e[2], items: [e] }); }
      exits.length = 0;
      for (const r of runs) { r.items.sort((p, q) => p[0] - q[0] || p[1] - q[1]); if (r.items.length <= 2) exits.push(...r.items); else { const mid = Math.floor(r.items.length / 2); exits.push(r.items[mid - 1], r.items[mid]); } }   // each opening: its middle two squares
    }
    if (TPL) {   // (release 48: the template's gates: where a road, a path or a bridge comes up to its wall, never on open grass)
      const { fx, fy, FW, FH } = TPL, X1 = fx + FW - 1, Y1 = fy + FH - 1, RD = (c) => !!c && 'PLAJQd69{}U'.includes(c), g = [];
      for (let x = fx + 1; x < X1; x++) { if (RD(at(x, fy - 1)) && RD(at(x, fy - 2))) g.push([x, fy + 1, 'N']); if (RD(at(x, Y1 + 1)) && RD(at(x, Y1 + 2))) g.push([x, Y1 - 1, 'S']); }
      for (let y = fy + 1; y < Y1; y++) { if (RD(at(fx - 1, y)) && RD(at(fx - 2, y))) g.push([fx + 1, y, 'W']); if (RD(at(X1 + 1, y)) && RD(at(X1 + 2, y))) g.push([X1 - 1, y, 'E']); }
      for (const e of spec.gatesAt || []) g.push(e);
      const runs = [];   // (a long open side, a dock or a promenade, keeps its middle four)
      for (const e of g) { const r = runs.find((q) => q.d === e[2] && q.items.some(([x, y]) => Math.abs(x - e[0]) + Math.abs(y - e[1]) === 1)); if (r) r.items.push(e); else runs.push({ d: e[2], items: [e] }); }
      exits.length = 0;
      for (const r of runs) { r.items.sort((p, q) => p[0] - q[0] || p[1] - q[1]); if (r.items.length <= 4) exits.push(...r.items); else { const mid = Math.floor(r.items.length / 2); exits.push(...r.items.slice(mid - 2, mid + 2)); } }
      TPL.gates = exits.map((e) => [...e]);
    }
    const fixedRe = spec.fixed ? new RegExp(spec.fixed) : null;
    const isFixed = (b) => fixedRe && fixedRe.test(b.kind);
    // the buildings to lay out: those in the square, those pulled in from outside it, the new ones
    const inside = (b) => TPL ? (b.x <= TPL.fx + TPL.FW - 1 && b.x + b.w - 1 >= TPL.fx && b.y <= TPL.fy + TPL.FH - 1 && b.y + b.h - 1 >= TPL.fy) : inBox(b.x, b.y) && inBox(b.x + b.w - 1, b.y + b.h - 1);
    const inOld = (b) => spec.oldBox && b.x >= spec.oldBox[0] - 2 && b.x + b.w - 1 <= spec.oldBox[2] + 2 && b.y >= spec.oldBox[1] - 2 && b.y + b.h - 1 <= spec.oldBox[3] + 2;
    const pulled = spec.pull ? m.buildings.filter((b) => !inside(b) && new RegExp(spec.pull).test(b.name)) : TPL ? m.buildings.filter((b) => !inside(b) && inOld(b) && TEMPLATE.test(b.kind)) : [];   // (release 48: the main buildings left outside a new frame come into it)
    for (const b of pulled) { for (let j = b.y; j < b.y + b.h; j++) for (let i = b.x; i < b.x + b.w; i++) m.t[j][i] = spec.pullFloor || (TPL ? spec.outGround || 'G' : 'L'); }
    const old = m.buildings.filter((b) => (inside(b) && !isFixed(b)) || pulled.includes(b));
    const fixed = m.buildings.filter((b) => inside(b) && isFixed(b));
    m.buildings = m.buildings.filter((b) => !old.includes(b));
    for (const a of spec.add || []) old.push({ x: -1, y: -1, w: a.w, h: a.h, kind: a.kind, name: a.name, door: a.noDoor ? [-1, -1] : [0, 0], add: a });
    const oldMon = (m.monuments || []).filter((o) => inBox(o.x, o.y));
    m.monuments = (m.monuments || []).filter((o) => !oldMon.includes(o));
    const one = (re) => old.find((b) => re.test(b.kind));
    const gym = one(/^gym_/), arena = one(/^arena_/), center = one(/^center/), mart = one(/^mart/), training = one(/^(training|trainmodern)$/), tools = one(/^toolshop$/);
    const shops = old.filter((b) => SMALL.test(b.kind));
    const away = old.filter((b) => !TEMPLATE.test(b.kind) && !SMALL.test(b.kind));   // houses and the like: outside the square
    const placed = [...fixed], reserve = new Set();
    // clear the square (what stays put keeps its ground)
    const fixedAt = (x, y) => fixed.some((b) => x >= b.x - 1 && x < b.x + b.w + 1 && y >= b.y - 1 && y < b.y + b.h + 2);
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (!fixedAt(x, y)) m.t[y][x] = spec.floor;
    for (const b of fixed) for (let i = b.x - 1; i <= b.x + b.w; i++) for (let j = b.y - 1; j <= b.y + b.h + 1; j++) reserve.add(key(i, j));
    if (m.block) for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (!fixedAt(x, y)) m.block.delete(y * m.w + x);
    const free = (x, y, w, h, pad = 1) => {
      for (let j = y - pad; j < y + h + pad; j++) for (let i = x - pad; i < x + w + pad; i++) {
        if (!inBox(i, j) && (j >= y && j < y + h && i >= x && i < x + w)) return false;
        if (reserve.has(key(i, j)) && j >= y && j < y + h && i >= x && i < x + w) return false;
        if (placed.some((b) => i >= b.x && i < b.x + b.w && j >= b.y && j < b.y + b.h)) return false;
      }
      return true;
    };
    const place = (b, x, y) => {
      const nb = Object.assign({}, b, { x, y, door: b.door[0] < 0 ? b.door : [x + Math.floor(b.w / 2), y + b.h - 1] });
      delete nb.add;
      for (let j = y; j < y + b.h; j++) for (let i = x; i < x + b.w; i++) m.t[j][i] = 'H';
      if (nb.door[0] >= 0) m.t[nb.door[1]][nb.door[0]] = 'O';
      reserve.add(key(nb.door[0] >= 0 ? nb.door[0] : x + Math.floor(b.w / 2), y + b.h));
      placed.push(nb); m.buildings.push(nb); b.placedAs = nb; return nb;
    };
    // the ways through: from each way in, straight to the middle, kept clear
    const cx = Math.round((x0 + x1) / 2), cy = Math.round((y0 + y1) / 2);
    const walkway = spec.floor;   // release 40: one floor all over the square, the park in the middle its only other ground
    const stubs = [];
    const lane = (x, y, dir) => {
      let i = x, j = y, li = x, lj = y; const stub = [];
      for (let n = 0; n < 2; n++) {
        li = i; lj = j;
        for (const [a, b] of [[0, 0], [dir === 'N' || dir === 'S' ? 1 : 0, dir === 'W' || dir === 'E' ? 1 : 0]]) if (inBox(i + a, j + b) && !fixedAt(i + a, j + b)) { reserve.add(key(i + a, j + b)); m.t[j + b][i + a] = walkway; stub.push(key(i + a, j + b)); }
        if ((dir === 'N' && j >= cy) || (dir === 'S' && j <= cy) || (dir === 'W' && i >= cx) || (dir === 'E' && i <= cx)) break;
        if (dir === 'N') j++; else if (dir === 'S') j--; else if (dir === 'W') i++; else i--;
      }
      for (const [a, b] of [[0, 0], [dir === 'N' || dir === 'S' ? 1 : 0, dir === 'W' || dir === 'E' ? 1 : 0]]) if (inBox(i + a, j + b)) reserve.add(key(i + a, j + b));   // and the square after it stays free of buildings
      for (let k = 0; k < (dir === 'W' || dir === 'E' ? 3 : 6); k++) for (let sd = 0; sd <= (dir === 'W' || dir === 'E' ? 2 : 0); sd++) {   // (release 40: the road out never hidden)
        const ii = dir === 'W' ? x + k : dir === 'E' ? x - k : x + sd, jj = dir === 'N' ? y + k : dir === 'S' ? y - k : y + sd;
        if (inBox(ii, jj)) reserve.add(key(ii, jj));
      }
      stubs.push({ end: [li, lj], cells: new Set(stub) });
    };
    for (const [x, y, d] of exits) lane(x, y, d);
    // the shortest way from a square to where goalOk says, through what passOk allows; lay() each square on it
    const pathTo = (sx, sy, goalOk, passOk, lay) => {
      const prev = new Map([[key(sx, sy), null]]), q = [[sx, sy]]; let goal = null;
      for (let h = 0; h < q.length && h < 6000; h++) {
        const [x, y] = q[h];
        if ((x !== sx || y !== sy) && goalOk(x, y)) { goal = [x, y]; break; }
        for (const [dx, dy] of [[0, 1], [-1, 0], [1, 0], [0, -1]]) { const nx = x + dx, ny = y + dy, k = key(nx, ny); if (!inb(m, nx, ny) || prev.has(k) || !passOk(nx, ny)) continue; prev.set(k, [x, y]); q.push([nx, ny]); }
      }
      if (!goal) return false;
      for (let c = prev.get(key(goal[0], goal[1])); c; c = prev.get(key(c[0], c[1]))) if (m.t[c[1]][c[0]] !== 'H' && m.t[c[1]][c[0]] !== 'O') lay(c[0], c[1]);   // never over a building or its door
      return true;
    };
    if (TPL) {
      const { fx, fy, FW, FH } = TPL, X1 = fx + FW - 1, Y1 = fy + FH - 1;
      const topH = Math.max(gym ? gym.h : 0, arena ? arena.h : 0), trH = training ? training.h : 0, toH = tools ? tools.h : 0, ceH = center ? center.h : 0, maH = mart ? mart.h : 0;
      const colH = Math.max(trH + (toH ? toH + 1 : 0), ceH + (maH ? maH + 1 : 0));
      const ty = Math.max(fy + topH + 2, Math.min(fy + Math.round(FH * 0.5), Y1 - 1 - colH - (FH >= 36 ? 6 : 0)));
      TPL.pcx = fx + 17; TPL.pcy = fy + Math.round((topH + 1 + FH - 2) / 2); TPL.prx = 6; TPL.pry = Math.max(2, Math.min(8, Math.floor((FH - 2 - topH - 2) / 2) - 1));
      const lane = new Set();
      for (const [gx, gy, d] of TPL.gates) {
        if (d === 'N') for (let y = gy; y <= TPL.pcy - TPL.pry; y++) lane.add(key(gx, y));
        if (d === 'S') for (let y = TPL.pcy + TPL.pry; y <= gy; y++) lane.add(key(gx, y));
        if ((d === 'W' || d === 'E') && gy <= fy + topH + 1) { lane.add(key(gx, gy)); continue; }   // (beside the Gym or the Arena: it opens onto the free strip along the wall)
        if (d === 'W') for (let x = gx; x <= TPL.pcx - TPL.prx; x++) lane.add(key(x, gy));
        if (d === 'E') for (let x = TPL.pcx + TPL.prx; x <= gx; x++) lane.add(key(x, gy));
      }
      TPL.lane = lane;
      const fixedR = fixed.map((b) => [b.x - 1, b.y - 1, b.x + b.w, b.y + b.h + 1]);
      const ok = (x, y, w, h, taken) => {
        if (x < fx + 1 || y < fy + 1 || x + w - 1 > X1 - 1 || y + h > Y1 - 1) return false;
        for (let j = y; j <= y + h; j++) for (let i = x; i < x + w; i++) if (lane.has(key(i, j))) return false;   // (and its doorstep)
        if (fixedR.some(([a, b, c, d]) => x <= c && x + w - 1 >= a && y <= d && y + h - 1 >= b)) return false;
        return !taken.some(([a, b, c, d]) => x <= c && x + w - 1 >= a && y <= d + 1 && y + h - 1 >= b - 1);
      };
      const at0 = {}, taken = [];
      const putA = (role, b, x, y) => { at0[role] = [x, y]; taken.push([x, y, x + b.w - 1, y + b.h - 1]); };
      for (const [role, b, xx] of [['gym', gym, fx + 3], ['arena', arena, arena ? fx + FW - 2 - arena.w : 0]]) {   // along the top, sliding sideways out of a lane
        if (!b) continue; let done = false;
        for (let k = 0; k < 24 && !done; k++) for (const dx of [k, -k]) if (!done && ok(xx + dx, fy + 1, b.w, b.h, taken)) { putA(role, b, xx + dx, fy + 1); done = true; }
      }
      for (const [r1, b1, r2, b2, xa, xb] of [['training', training, 'tools', tools, fx + 2, fx + 2], ['center', center, 'mart', mart, center ? fx + FW - 1 - center.w : 0, mart ? fx + FW - 1 - mart.w : 0]]) {   // a column pair, moving up or down together
        if (!b1) continue; let done = false;
        for (let k = 0; k < 20 && !done; k++) for (const dy of [k, -k]) {
          if (done) continue; const y1 = ty + dy, y2 = y1 + b1.h + 1;
          if (!ok(xa, y1, b1.w, b1.h, taken)) continue; if (b2 && !ok(xb, y2, b2.w, b2.h, [...taken, [xa, y1, xa + b1.w - 1, y1 + b1.h - 1]])) continue;
          putA(r1, b1, xa, y1); if (b2) putA(r2, b2, xb, y2); done = true;
        }
        // (a short square: the pair side by side along their edge instead, the second just inside the first)
        const left = r1 === 'training', xs2 = b2 ? (left ? xa + b1.w + 1 : xa - b2.w - 1) : 0;
        for (let k = 0; k < 20 && !done; k++) for (const dy of [k, -k]) {
          if (done) continue; const yy = ty + dy;
          if (!ok(xa, yy, b1.w, b1.h, taken)) continue; if (b2 && !ok(xs2, yy, b2.w, b2.h, [...taken, [xa, yy, xa + b1.w - 1, yy + b1.h - 1]])) continue;
          putA(r1, b1, xa, yy); if (b2) putA(r2, b2, xs2, yy); done = true;
        }
      }
      for (const [role, b] of [['gym', gym], ['arena', arena], ['training', training], ['tools', tools], ['center', center], ['mart', mart]]) if (b && !at0[role]) away.push(b);   // (never lost: if there is truly no room, just outside)
      spec.at = at0; m._tpl = { frame: [TPL.fx, TPL.fy, TPL.FW, TPL.FH], gates: TPL.gates };
    }
    if (!spec.at) {
    // the top: the gym on the left, the arena on the right, a tree either side of each
    const tree = spec.tree || 'E';
    // (its door just past the side column below it, so the way from the door runs straight down beside that column)
    const corner = (b, side) => {
      const roomy = x1 - x0 >= (gym ? gym.w : 0) + (arena ? arena.w : 0) + 20;   // a narrow square (Pinewood's): both in their corners
      const want = !roomy ? (side === 'L' ? x0 + 2 : x1 - 1 - b.w) : side === 'L' ? x0 + 10 - Math.floor(b.w / 2) : x1 - 9 - Math.floor(b.w / 2);
      const xs = [...Array(x1 - x0).keys()].map((k) => x0 + 1 + k).filter((x) => x + b.w - 1 <= x1).sort((p, q) => Math.abs(p - want) - Math.abs(q - want));
      for (let y = y0 + 1; y < y1 - b.h; y++) for (const x of xs) if (free(x, y, b.w, b.h)) return [x, y];
      return null;
    };
    const withTrees = (b, side) => {
      const s = corner(b, side); if (!s) { spec.lost = (spec.lost || []).concat(b.name); return null; }
      const nb = place(b, s[0], s[1]);
      for (let j = nb.y + b.h; j <= Math.min(y1 - 2, cy); j++) for (let i = nb.door[0] - 1; i <= nb.door[0] + 1; i++) if (inBox(i, j)) reserve.add(key(i, j));   // its way down kept clear
      for (const tx of [nb.x - 1, nb.x + b.w]) if (inBox(tx, nb.y + b.h - 1) && !reserve.has(key(tx, nb.y + b.h - 1)) && m.t[nb.y + b.h - 1][tx] === spec.floor) m.t[nb.y + b.h - 1][tx] = tree;
      return nb;
    };
    let leftTop = y0 + 1, rightTop = y0 + 1, arenaAt = null;
    if (gym) { const g = withTrees(gym, 'L'); if (g) leftTop = g.y + g.h + 2; }
    if (arena) { const a = withTrees(arena, 'R'); if (a) { rightTop = a.y + a.h + 2; arenaAt = a; } }
    // the left edge: the Training Center and the Tool Shop; the right edge: the Poké Center and the Pokémart, each side
    // with its own little walkway in front of the doors
    const column = (list, x, yStart, side, wide) => {
      let y = yStart; const out = [];
      for (const b of list) {
        if (!b) continue;
        while (y + b.h < y1 - 1 && !free(side === 'L' ? x : x - b.w + 1, y, b.w, b.h)) y++;
        const low = b.small ? y1 - 2 : y1 - 1;   // (release 40d: the main buildings may stand right on the bottom edge, their doors facing in)
        let spot = y + b.h - 1 <= low && free(side === 'L' ? x : x - b.w + 1, y, b.w, b.h) ? [side === 'L' ? x : x - b.w + 1, y] : null;   // (its door never on the square's bottom edge)
        // (release 40, the owner: "Push all the buildings and shops all the way to the edge as organize and neat as
        // possible"): on its own edge, or, if the edge is full, as near to it as it fits
        const rows = [...Array(Math.max(0, y1 - b.h - y0)).keys()].map((k) => y0 + 1 + k); rows.sort((p, q) => Math.abs(p - y) - Math.abs(q - y) || q - p);
        const reach = wide ? (x1 - x0) / 3 : 2;   // (the Center, Mart, Training Center and Tool Shop may stand a little further in if the edge is full)
        for (let k = 0; !spot && k < reach; k++) for (const yy of rows) { const xx = side === 'L' ? x0 + 1 + k : x1 - b.w - k; if (!spot && yy + b.h - 1 <= low && free(xx, yy, b.w, b.h)) spot = [xx, yy]; }
        if (!spot) { if (b.small || !wide) { b.unplaced = true; continue; } spec.lost = (spec.lost || []).concat(b.name); continue; }
        if (!b.small && low - (spot[1] + b.h - 1) <= 2) for (let yy = low - b.h + 1; yy > spot[1]; yy--) if (free(spot[0], yy, b.w, b.h)) { spot = [spot[0], yy]; break; }   // (near the bottom: right down on its edge)
        b.unplaced = false;
        out.push(place(b, spot[0], spot[1])); y = spot[1] + b.h + 1;
      }
      if (out.length) { const px = side === 'L' ? x + Math.max(...out.map((b) => b.w)) : x - Math.max(...out.map((b) => b.w)); for (let j = out[0].y; j <= out[out.length - 1].y + out[out.length - 1].h; j++) if (inBox(px, j) && m.t[j][px] !== 'H') { m.t[j][px] = walkway; reserve.add(key(px, j)); } }
      return out;
    };
    for (const b of shops) b.small = true;
    const sL = shops.filter((_, i) => i % 2 === 0), sR = shops.filter((_, i) => i % 2 === 1);
    const leftCol = column([training, tools], x0 + 1, leftTop, 'L'), rightCol = column([center, mart], x1 - 1, rightTop, 'R');
    const lastY = (col, t) => (col.length ? Math.max(...col.map((b) => b.y + b.h + 1)) : t);
    leftCol.push(...column(sL, x0 + 1, lastY(leftCol, leftTop), 'L')); rightCol.push(...column(sR, x1 - 1, lastY(rightCol, rightTop), 'R'));
    {   // the shops that found no room down the sides: side by side along the top, between the Gym and the Arena
      const gx = gym && gym.placedAs ? gym.placedAs.x + gym.w + 2 : x0 + 2, ax = arena && arena.placedAs ? arena.placedAs.x - 4 : x1 - 2;
      let x = gx;
      const keyB = [training, tools, center, mart].filter((q) => q && q.unplaced);
      for (const b of [...keyB, ...shops.filter((q) => q.unplaced)]) {
        let ok = false;
        for (let xx = x; xx + b.w - 1 <= ax && !ok; xx++) if (free(xx, y0 + 1, b.w, b.h)) { place(b, xx, y0 + 1); x = xx + b.w + 1; ok = true; b.unplaced = false; }
      }
      // a main building with still no place: as near its own side as it fits
      for (const [b, side] of [[training, 'L'], [tools, 'L'], [center, 'R'], [mart, 'R']]) {   // then along the bottom edge from its own corner
        if (!b || !b.unplaced) continue;
        const yy = y1 - b.h, xs = [...Array(Math.max(0, x1 - x0 - b.w)).keys()].map((k) => (side === 'L' ? x0 + 1 + k : x1 - b.w - k)).filter((xx) => Math.abs(xx + b.w / 2 - (x0 + x1) / 2) > 4);
        for (const xx of xs) if (b.unplaced && free(xx, yy, b.w, b.h)) { (side === 'L' ? leftCol : rightCol).push(place(b, xx, yy)); b.unplaced = false; }
      }
      for (const [b, side] of [[training, 'L'], [tools, 'L'], [center, 'R'], [mart, 'R']]) if (b && b.unplaced) (side === 'L' ? leftCol : rightCol).push(...column([b], side === 'L' ? x0 + 1 : x1 - 1, y0 + 1, side, true));
    }
    // the park in the middle, its walkway round it
    const lw = Math.max(x0 + 1, ...leftCol.map((b) => b.x + b.w)), rw = Math.min(x1, ...rightCol.map((b) => b.x));
    const topBand = Math.max(gym && gym.placedAs ? gym.h : 0, arena && arena.placedAs ? arena.h : 0) + 3;
    const pcx = Math.round((lw + rw) / 2), pcy = Math.round((y0 + topBand + y1 - 4) / 2);
    const prx = Math.max(4, Math.floor((rw - lw) / 2) - (spec.parkPad != null ? spec.parkPad : 6)), pry = Math.max(3, Math.floor((y1 - 4 - y0 - topBand) / 2) - 2);
    const inPark = (x, y) => ((x - pcx) / prx) ** 2 + ((y - pcy) / pry) ** 2 <= 1;
    for (let y = pcy - pry; y <= pcy + pry; y++) for (let x = pcx - prx; x <= pcx + prx; x++) if (inPark(x, y) && inBox(x, y) && !reserve.has(key(x, y)) && !fixedAt(x, y) && !'HO'.includes(m.t[y][x])) m.t[y][x] = spec.lawn || 'G';
    const ringAt = new Set();
    for (let y = pcy - pry - 2; y <= pcy + pry + 2; y++) for (let x = pcx - prx - 3; x <= pcx + prx + 3; x++) if (inBox(x, y) && !fixedAt(x, y) && !inPark(x, y) && !'HO'.includes(m.t[y][x]) && ((x - pcx) / (prx + 3)) ** 2 + ((y - pcy) / (pry + 2)) ** 2 <= 1) { m.t[y][x] = walkway; reserve.add(key(x, y)); ringAt.add(key(x, y)); }
    if (spec.park) spec.park(m, pcx, pcy, prx, pry, inPark, oldMon);
    for (const o of m.monuments || []) if (inBox(o.x, o.y)) for (let j = o.y - 1; j <= o.y + o.h; j++) for (let i = o.x - 1; i <= o.x + o.w; i++) reserve.add(key(i, j));   // the park's pieces keep their ground
    for (let y = pcy - pry - 3; y <= pcy + pry + 3; y++) for (let x = pcx - prx - 4; x <= pcx + prx + 4; x++) if (((x - pcx) / (prx + 4)) ** 2 + ((y - pcy) / (pry + 3)) ** 2 <= 1) reserve.add(key(x, y));
    // the way to the Gym and the way to the Arena (the owner, 26 Nov 2026: "a clear and unique pathway going towards the
    // entrance of gyms and arenas"): three squares wide, paved in the town's own stone, from the door to the park's walkway
    const grandWay = (b, ch) => {   // (release 40b: a neat apron three squares wide and three deep before the door, the rest of the square one floor)
      if (!b || !b.placedAs || b.placedAs.door[0] < 0) return;
      const d = b.placedAs.door;
      const clear = (x, y) => inBox(x, y) && !'HO'.includes(m.t[y][x]) && !fixedAt(x, y) && !ringAt.has(key(x, y)) && !(m.monuments || []).some((o) => x >= o.x && x < o.x + o.w && y >= o.y && y < o.y + o.h);
      for (let y = d[1] + 1; y <= d[1] + 3; y++) {
        if (![d[0] - 1, d[0], d[0] + 1].every((x) => clear(x, y))) break;
        for (let x = d[0] - 1; x <= d[0] + 1; x++) { m.t[y][x] = ch; reserve.add(key(x, y)); }
      }
      b.placedAs.grand = true;
    };
    void grandWay;   // (release 46, the owner: "Remove the different walkway going to the entrances of gym and arena - do the same to all other gyms and arenas")
    // the small shops in a ring round the park, facing it: none by the arena, the middle of the bottom kept open
    const near = (b, x, y, w, h, r) => b && x < b.x + b.w + r && x + w > b.x - r && y < b.y + b.h + r && y + h > b.y - r;
    const pa = arenaAt, bottom = pcy + pry + 2;
    const order = [];
    for (let a = 0; a < 360; a += 5) { const d = (a + 180) % 360; if (d > 55 && d < 125) continue; order.push(d); }
    order.sort((p, q) => Math.abs(((p - 180 + 540) % 360) - 180) - Math.abs(((q - 180 + 540) % 360) - 180)).reverse();
    for (const b of shops) {
      if (b.placedAs) continue;
      if (b.small) { away.push(b); continue; }   // (release 40: never round the park; outside the square instead)
      let spot = null;
      for (let ring = 0; ring < 10 && !spot; ring++) for (const d of order) {
        const r = d * Math.PI / 180, x = Math.round(pcx + Math.cos(r) * (prx + 4 + ring * 2 + b.w / 2) - b.w / 2), y = Math.round(pcy + Math.sin(r) * (pry + 3 + ring) - b.h / 2);
        if (y + b.h > (ring < 4 ? bottom : y1 - 1) || !free(x, y, b.w, b.h) || near(pa, x, y, b.w, b.h, 6)) continue;
        spot = [x, y]; break;
      }
      if (!spot) for (let y = y0 + 1; y <= y1 - b.h && !spot; y++) for (let x = x0 + 1; x <= x1 - b.w && !spot; x++) if (free(x, y, b.w, b.h) && !near(pa, x, y, b.w, b.h, 6) && Math.abs(x + b.w / 2 - cx) > 6) spot = [x, y];
      if (spot) place(b, spot[0], spot[1]); else away.push(b);
    }
    // lamps round the walkway, benches facing the park
    for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4 + 0.39, x = Math.round(pcx + Math.cos(a) * (prx + 2)), y = Math.round(pcy + Math.sin(a) * (pry + 1)); if (inBox(x, y) && at(x, y) === walkway && !exits.some(([ex, ey]) => Math.abs(ex - x) + Math.abs(ey - y) < 2)) m.t[y][x] = k % 2 ? 'l' : 'h'; }
    } else {   // (release 47) a town laid out by hand: each building where its spec says, the park and the decor its own
      for (const [role, b] of [['gym', gym], ['arena', arena], ['training', training], ['tools', tools], ['center', center], ['mart', mart]]) if (b && spec.at[role]) place(b, spec.at[role][0], spec.at[role][1]);
      for (const b of shops) away.push(b);
      if (TPL) {
        const { fx, fy, FW, FH, pcx, pcy, prx, pry } = TPL, X1 = fx + FW - 1, Y1 = fy + FH - 1, W2 = m.w;
        const hz = (x, y) => (((Math.imul(x + 7, 73856093) ^ Math.imul(y + 3, 19349663)) >>> 0) % 1000) / 1000;
        const gateAt = new Set(TPL.gates.map(([x, y, d]) => key(d === 'W' ? x - 1 : d === 'E' ? x + 1 : x, d === 'N' ? y - 1 : d === 'S' ? y + 1 : y)));
        if (m.block) for (let y = fy; y <= Y1; y++) for (let x = fx; x <= X1; x++) m.block.delete(y * W2 + x);
        for (let y = fy; y <= Y1; y++) for (let x = fx; x <= X1; x++) {   // the wall round it, open at its gates
          if (!(x === fx || x === X1 || y === fy || y === Y1)) continue;
          m.t[y][x] = gateAt.has(key(x, y)) ? spec.floor : (spec.wall || 'X');
        }
        if (spec.wall && spec.wall !== 'X' && m.block) for (let y = fy; y <= Y1; y++) for (let x = fx; x <= X1; x++) if (m.t[y][x] === spec.wall) m.block.add(y * W2 + x);
        const onRing = (x, y) => x >= fx && x <= X1 && y >= fy && y <= Y1 && (x === fx || x === X1 || y === fy || y === Y1);
        if (m.props) m.props = m.props.filter((pp) => !onRing(pp.x, pp.y));
        m.monuments = (m.monuments || []).filter((o) => !onRing(o.x, o.y));
        for (const n of m.npcs) if (onRing(n.x, n.y) || (n.x > fx && n.x < X1 && n.y > fy && n.y < Y1 && !WALK.has(at(n.x, n.y)))) { n.y = Math.min(Y1 - 1, Math.max(fy + 1, n.y)); n.x = Math.min(X1 - 1, Math.max(fx + 1, n.x)); }
        // the park in the middle: its lawn, the region's own garden in it; a ring of lamps round it
        const inPark = (x, y) => ((x - pcx) / prx) ** 2 + ((y - pcy) / pry) ** 2 <= 1;
        for (let y = pcy - pry; y <= pcy + pry; y++) for (let x = pcx - prx; x <= pcx + prx; x++) if (inPark(x, y) && inBox(x, y) && !'HO'.includes(m.t[y][x])) m.t[y][x] = spec.lawn || 'G';
        const monBefore = new Set(m.monuments || []);
        if (spec.park) spec.park(m, pcx, pcy, prx, pry, inPark, oldMon);
        {
          const busy = (x, y, w, h, self) => { for (let j = y - 1; j <= y + h; j++) for (let i = x - 1; i <= x + w; i++) { if (!inBox(i, j) || 'HO'.includes(at(i, j)) || TPL.lane.has(key(i, j))) return true; if ((m.monuments || []).some((o) => o !== self && i >= o.x && i < o.x + o.w && j >= o.y && j < o.y + o.h)) return true; } return false; };
          for (const o of m.monuments || []) {
            if ((monBefore.has(o) && !oldMon.includes(o)) || (o.x >= fx + 1 && o.y >= fy + 1 && o.x + o.w - 1 <= X1 - 1 && o.y + o.h - 1 <= Y1 - 1 && !busy(o.x, o.y, o.w, o.h, o))) continue;
            if (m.block) for (let j = o.y; j < o.y + o.h; j++) for (let i = o.x; i < o.x + o.w; i++) m.block.delete(j * W2 + i);
            let best = null;
            for (let r2 = 0; r2 < 14 && !best; r2++) for (let dy = -r2; dy <= r2 && !best; dy++) for (let dx = -r2 * 2; dx <= r2 * 2 && !best; dx++) { const x = pcx - Math.floor(o.w / 2) + dx, y = pcy + dy; if (!busy(x, y, o.w, o.h, o)) best = [x, y]; }
            if (best) { o.x = best[0]; o.y = best[1]; if (m.block) for (let j = o.y; j < o.y + o.h; j++) for (let i = o.x; i < o.x + o.w; i++) m.block.add(j * W2 + i); }
            else m.monuments.splice(m.monuments.indexOf(o), 1);
          }
        }
        m.monuments = (m.monuments || []).filter((o) => { const mine = !monBefore.has(o) || oldMon.includes(o); const out = o.x < fx + 1 || o.y < fy + 1 || o.x + o.w - 1 > X1 - 1 || o.y + o.h - 1 > Y1 - 1; if (mine && out && m.block) for (let j = o.y; j < o.y + o.h; j++) for (let i = o.x; i < o.x + o.w; i++) m.block.delete(j * W2 + i); return !(mine && out); });
        for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4 + 0.39, x = Math.round(pcx + Math.cos(a) * (prx + 2)), y = Math.round(pcy + Math.sin(a) * (pry + 1)); if (inBox(x, y) && at(x, y) === spec.floor && !TPL.lane.has(key(x, y))) m.t[y][x] = k % 2 ? 'l' : 'h'; }
        // the tree bands: down the west side and across the south, never in a lane, a doorway or the park
        const doorway = new Set(); for (const b of placed) if (b.door[0] >= 0) for (let j = 1; j <= 3; j++) for (let i = -1; i <= 1; i++) doorway.add(key(b.door[0] + i, b.door[1] + j));
        const bandS = FH >= 36 ? 6 : FH >= 24 ? 3 : -99, tree = spec.tree || 'E';   // (a short square keeps its bottom row open, before the doors)
        for (let y = fy + 1; y < Y1; y++) for (let x = fx + 1; x < X1; x++) {
          if (!(x <= fx + 3 || y >= Y1 - bandS)) continue;
          if (at(x, y) !== spec.floor || TPL.lane.has(key(x, y)) || doorway.has(key(x, y)) || inPark(x, y)) continue;
          if ([...gateAt].some((k2) => { const [gx, gy] = k2.split(',').map(Number); return Math.abs(gx - x) + Math.abs(gy - y) <= 2; })) continue;
          if (hz(x, y) < 0.62) m.t[y][x] = tree; else if (spec.lawn) m.t[y][x] = spec.lawn;
        }
        // its own floor, in its region's colour (static/wild.js, `qL`), and its ground the town's (no wild Pokémon on it)
        m.plazaQ = [fx + 1, fy + 1, X1 - 1, Y1 - 1]; m.plazaLook = spec.look || null;
        for (let y = fy; y <= Y1; y++) for (let x = fx; x <= X1; x++) if (m.z[y]) m.z[y][x] = spec.zone;
        // the land round it that the old square left: the region's ground, its trees, the ways through it kept
        if (spec.oldBox) {
          const [a0, b0, a1, b1] = spec.oldBox, KEEP = 'PAJQd69UWHOY';
          for (let y = b0; y <= b1; y++) for (let x = a0; x <= a1; x++) {
            if (x >= fx && x <= X1 && y >= fy && y <= Y1) continue;
            const c = at(x, y); if (c !== (spec.outGround || 'G')) continue;
            if (spec.outTree && hz(x, y) < (spec.outDensity || 0.3) && ![[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => 'PAJQd69UOY'.includes(at(x + a, y + b) || '-'))) m.t[y][x] = spec.outTree;
          }
          if (m.props) m.props = m.props.filter((pp) => !(pp.x >= a0 && pp.x <= a1 && pp.y >= b0 && pp.y <= b1 && !(pp.x >= fx && pp.x <= X1 && pp.y >= fy && pp.y <= Y1)));
          m.monuments = (m.monuments || []).filter((o) => !(o.x >= a0 && o.x <= a1 && o.y >= b0 && o.y <= b1 && !(o.x >= fx && o.x <= X1 && o.y >= fy && o.y <= Y1)));
        }
      }
      if (spec.hand) spec.hand(m, { inBox, reserve, key, oldMon, placed });
    }
    // every door its own walkway: from in front of the door (a stall: its counter), the shortest way to the walkways
    for (const b of placed) {
      if (fixed.includes(b) || b.grand) continue;
      const sx = b.door[0] >= 0 ? b.door[0] : b.x + Math.floor(b.w / 2), sy = (b.door[0] >= 0 ? b.door[1] : b.y + b.h - 1) + 1; if (!inBox(sx, sy)) continue;
      if (m.t[sy][sx] === spec.floor) m.t[sy][sx] = walkway;
      pathTo(sx, sy, (x, y) => m.t[y][x] === walkway && reserve.has(key(x, y)), (x, y) => inBox(x, y) && (m.t[y][x] === spec.floor || m.t[y][x] === walkway), (x, y) => { m.t[y][x] = walkway; reserve.add(key(x, y)); });
    }
    for (const st of stubs) pathTo(st.end[0], st.end[1], (x, y) => m.t[y][x] === walkway && reserve.has(key(x, y)) && !st.cells.has(key(x, y)), (x, y) => inBox(x, y) && (m.t[y][x] === spec.floor || m.t[y][x] === walkway), (x, y) => { m.t[y][x] = walkway; reserve.add(key(x, y)); });
    // houses and the like: just outside the square, near it, each with a path to the nearest way
    const OVER = new Set(spec.outsideOver || ['G', 'T', 'F', 'E', 'B', 'S', '1', 'y', 'K']);
    const taken = (x, y) => m.buildings.some((b) => x >= b.x - 1 && x < b.x + b.w + 1 && y >= b.y - 1 && y < b.y + b.h + 1) || (m.monuments || []).some((o) => x >= o.x - 1 && x < o.x + o.w + 1 && y >= o.y - 1 && y < o.y + o.h + 1)
      || m.npcs.some((n) => n.x === x && n.y === y) || m.signs.some((s) => s.x === x && s.y === y) || m.warps.some((w) => w.x === x && w.y === y) || (m.houses || []).some((hs) => hs.yard.some(([a, b]) => a === x && b === y));
    const roadish = new Set(['P', 'L', 'A', 'J', '9', 'd', 'Q', '6']);
    away.forEach((b, i) => {   // (release 47: a town laid out by hand gives each its place)
      const at0 = spec.awayAt && spec.awayAt[i]; if (!at0) return;
      const [x, y] = at0, nb = Object.assign({}, b, { x, y, door: b.door[0] < 0 ? b.door : [x + Math.floor(b.w / 2), y + b.h - 1] }); delete nb.add;
      for (let j = y; j < y + b.h; j++) for (let k = x; k < x + b.w; k++) m.t[j][k] = 'H';
      if (nb.door[0] >= 0) m.t[nb.door[1]][nb.door[0]] = 'O';
      m.buildings.push(nb); b.placedAs = nb;
    });
    for (const b of away) {
      if (b.placedAs) continue;
      let done = false;
      const cand = [];
      for (let y = y0 - 40; y <= y1 + 40; y++) for (let x = x0 - 40; x <= x1 + 40; x++) {
        if (x + b.w + 1 > x0 - 1 && x - 1 < x1 + 1 && y + b.h + 2 > y0 - 1 && y - 1 < y1 + 1) continue;   // not in or on the square
        if (spec.awayBox && !(x >= spec.awayBox[0] && y >= spec.awayBox[1] && x + b.w - 1 <= spec.awayBox[2] && y + b.h - 1 <= spec.awayBox[3])) continue;
        cand.push([x, y, Math.hypot(x + b.w / 2 - cx, y + b.h / 2 - cy)]);
      }
      cand.sort((p, q) => p[2] - q[2]);
      for (const [x, y] of cand) {
        let ok = true;
        for (let j = y - 1; j <= y + b.h + 1 && ok; j++) for (let i = x - 1; i <= x + b.w && ok; i++) if (!inb(m, i, j) || !OVER.has(m.t[j][i]) || taken(i, j)) ok = false;
        if (!ok) continue;
        const nb = Object.assign({}, b, { x, y, door: b.door[0] < 0 ? b.door : [x + Math.floor(b.w / 2), y + b.h - 1] }); delete nb.add;
        const fx = nb.door[0] >= 0 ? nb.door[0] : x + Math.floor(b.w / 2), fy = y + b.h;
        const route = [];
        const reach = pathTo(fx, fy, (i, j) => roadish.has(m.t[j][i]) && !inBox(i, j) || (inBox(i, j) && WALK.has(m.t[j][i])), (i, j) => !(i >= x && i < x + b.w && j >= y && j < y + b.h) && (OVER.has(m.t[j][i]) || WALK.has(m.t[j][i])) && !taken(i, j), (i, j) => route.push([i, j]));
        if (!reach || route.length > 40) continue;
        for (let j = y; j < y + b.h; j++) for (let i = x; i < x + b.w; i++) m.t[j][i] = 'H';
        if (nb.door[0] >= 0) m.t[nb.door[1]][nb.door[0]] = 'O';
        for (const [i, j] of [[fx, fy], ...route]) if (!WALK.has(m.t[j][i]) || 'GTF1S'.includes(m.t[j][i])) m.t[j][i] = spec.outPath || 'P';
        m.buildings.push(nb); b.placedAs = nb; done = true; break;
      }
      if (!done) spec.lost = (spec.lost || []).concat(b.name);
    }
    // the border round the square (towns with their own wall keep it), the ways in left open
    if (spec.border) {
      const gaps = new Set();
      for (const [x, y, d] of exits) for (const k of [0, 1]) gaps.add(key(d === 'W' ? x - 1 - k : d === 'E' ? x + 1 + k : x, d === 'N' ? y - 1 - k : d === 'S' ? y + 1 + k : y));
      const edge = (x, y) => { if (!inb(m, x, y) || gaps.has(key(x, y)) || taken(x, y)) return; if (!WALK.has(at(x, y)) || (spec.borderOver || '').includes(at(x, y))) m.t[y][x] = spec.border; };
      for (let x = x0 - 1; x <= x1 + 1; x++) { edge(x, y0 - 1); edge(x, y1 + 1); }
      for (let y = y0; y <= y1; y++) { edge(x0 - 1, y); edge(x1 + 1, y); }
    }
    // the old square's street furniture: the old plaza pillars go, and anything now on a building, a door or a walkway
    if (m.props) m.props = m.props.filter((p) => {
      if (!inBox(p.x, p.y)) return true;
      const t = at(p.x, p.y), drop = p.k === 'pillar' || t === 'H' || t === 'O' || t === walkway || reserve.has(key(p.x, p.y));
      if (drop && m.block) m.block.delete(p.y * m.w + p.x);
      return !drop;
    });
    // the doors that moved take their warps with them, and every hall's way back out; the new buildings their insides
    const moved = new Map();
    for (const b of old) if (!b.add && b.placedAs && b.door[0] >= 0) moved.set(key(b.door[0], b.door[1]), b.placedAs.door);
    for (const w of m.warps) { const d = moved.get(key(w.x, w.y)); if (d) { w.x = d[0]; w.y = d[1]; } }
    for (const mm of Object.values(maps)) for (const w of mm.warps || []) if (w.to === m.id) { const d = moved.get(key(w.tx, w.ty - 1)); if (d) { w.tx = d[0]; w.ty = d[1] + 1; } }
    for (const b of old) if (b.add && b.add.inside && b.placedAs) {
      const nb = b.placedAs, a = b.add, back = [m.id, nb.door[0], nb.door[1] + 1];
      const hall = a.inside.make(back);
      maps[a.inside.id] = hall;
      m.warps.push({ x: nb.door[0], y: nb.door[1], to: a.inside.id, tx: a.inside.tx, ty: a.inside.ty, dir: 'up' });
    }
    // people and signs: beside the door they kept, else where they stood if they still can, else the nearest open square
    const blocked = (x, y) => !!(m.block && m.block.has(y * m.w + x)) || (m.monuments || []).some((o) => x >= o.x && x < o.x + o.w && y >= o.y && y < o.y + o.h);
    const open = (x, y) => inBox(x, y) && WALK.has(at(x, y)) && at(x, y) !== 'O' && !blocked(x, y) && !m.npcs.some((n) => n.x === x && n.y === y);
    const nearest = (x, y) => { for (let r = 1; r < 30; r++) for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) if (Math.max(Math.abs(i), Math.abs(j)) === r && open(x + i, y + j)) return [x + i, y + j]; return [x, y]; };
    for (const n of m.npcs) {
      if (!inBox(n.x, n.y)) continue;
      const by = old.find((b) => !b.add && b.door[0] >= 0 && Math.abs(n.x - b.door[0]) <= 3 && n.y - b.door[1] >= 0 && n.y - b.door[1] <= 3);
      const d = by && moved.get(key(by.door[0], by.door[1]));
      if (d) { n.x = d[0] + (n.x - by.door[0]); n.y = d[1] + (n.y - by.door[1]); }
      else {   // (release 48: a stall's keeper goes with the stall, standing where they stood before its counter)
        const st = old.find((b) => b.placedAs && Math.abs(n.x - (b.x + Math.floor(b.w / 2))) <= Math.floor(b.w / 2) + 1 && n.y - (b.y + b.h - 1) >= 0 && n.y - (b.y + b.h - 1) <= 3);
        if (st) { const nb = st.placedAs; n.x = nb.x + Math.floor(nb.w / 2) + (n.x - (st.x + Math.floor(st.w / 2))); n.y = nb.y + nb.h - 1 + (n.y - (st.y + st.h - 1)); }
      }
      if (!(WALK.has(at(n.x, n.y)) && at(n.x, n.y) !== 'O') || blocked(n.x, n.y)) [n.x, n.y] = nearest(n.x, n.y);
    }
    for (const s of m.signs) if (inBox(s.x, s.y)) { if (at(s.x, s.y) !== spec.floor && at(s.x, s.y) !== walkway) [s.x, s.y] = nearest(s.x, s.y); m.t[s.y][s.x] = 'Y'; }
    m.organized = m.organized || {}; m.organized[spec.zone] = { center: center && center.placedAs ? center.placedAs.door : null, lost: spec.lost || [] };
  }
  // The parks, each region its own.
  const ell = (m, cx, cy, rx, ry, c, ok) => { for (let y = cy - ry; y <= cy + ry; y++) for (let x = cx - rx; x <= cx + rx; x++) if (((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1 && (!ok || ok(x, y))) m.t[y][x] = c; };
  const ring = (cx, cy, rx, ry, n, off = 0) => [...Array(n).keys()].map((k) => { const a = off + k * Math.PI * 2 / n; return [Math.round(cx + Math.cos(a) * rx), Math.round(cy + Math.sin(a) * ry)]; });
  const putMon = (m, o, x, y) => { const v = Object.assign({}, o, { x, y }); m.monuments.push(v); for (let j = y; j < y + o.h; j++) for (let i = x; i < x + o.w; i++) { if (m.block) m.block.add(j * m.w + i); } return v; };
  const PARKS = {
    voltaris: (m, cx, cy, rx, ry, inPark) => {   // release 45: one clean lawn in straight lines, two stone walks across it, a
      // fountain plaza where they meet, trees along its edge, flower beds by the fountain
      const x0 = cx - rx, x1 = cx + rx, y0 = cy - ry, y1 = cy + ry;
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (inPark(x, y)) m.t[y][x] = 'G';
      // (release 46: no walks across the lawn now: the lake in its middle, paving round the lawn)
      // (release 46: "Instead of fountain, create a mini lake there"): a small natural lake where the walks met
      for (let y = cy - 3; y <= cy + 4; y++) for (let x = cx - 4; x <= cx + 5; x++) if (inPark(x, y) && ((x - cx - 0.5) / 4.6) ** 2 + ((y - cy - 0.5) / 3.4) ** 2 <= 1) m.t[y][x] = 'W';
      for (let k = 0; k < 18; k++) { const a = k / 18 * Math.PI * 2, x = Math.round(cx + Math.cos(a) * (rx - 1)), y = Math.round(cy + Math.sin(a) * (ry - 1)); if (inPark(x, y) && m.t[y][x] === 'G') m.t[y][x] = 'E'; }   // trees round its curved edge
      for (const [dx, dy] of [[-6, -3], [7, -3], [-6, 4], [7, 4]]) if (inPark(cx + dx, cy + dy) && m.t[cy + dy][cx + dx] === 'G') m.t[cy + dy][cx + dx] = 'R';   // reeds by the water
    },
    village: (m, cx, cy, rx, ry, inPark) => {   // a sakura garden round a koi pond, stone lanterns, flowers
      ell(m, cx, cy, Math.max(2, Math.round(rx / 2.6)), Math.max(1, Math.round(ry / 2.4)), 'W');
      for (const [x, y] of ring(cx, cy, rx - 2, ry - 1, 6, 0.5)) if (inPark(x, y)) m.t[y][x] = 'y';
      for (const [x, y] of ring(cx, cy, rx - 1, ry, 12, 0.2)) if (inPark(x, y) && m.t[y][x] === 'G') m.t[y][x] = 'F';
      for (const [x, y] of ring(cx, cy, Math.round(rx / 2.6) + 2, Math.round(ry / 2.4) + 1, 2, 0)) if (inPark(x, y)) m.t[y][x] = 'l';
    },
    cinderpeak: (m, cx, cy, rx, ry, inPark) => {   // a hot-spring garden: the steaming pool, ember trees, glowing crystals
      for (let y = cy - 1; y <= cy + 1; y++) for (let x = cx - 2; x <= cx + 2; x++) m.t[y][x] = '5';
      for (const [dx, dy] of [[-rx + 2, 0], [rx - 2, 0], [-Math.round(rx / 2), -ry + 1], [Math.round(rx / 2), ry - 1], [Math.round(rx / 2), -ry + 1], [-Math.round(rx / 2), ry - 1]]) if (inPark(cx + dx, cy + dy)) m.t[cy + dy][cx + dx] = 'E';
      for (const [dx, dy] of [[-4, 0], [4, 0], [0, -2], [0, 2]]) if (inPark(cx + dx, cy + dy)) m.t[cy + dy][cx + dx] = '~';
    },
    azureport: (m, cx, cy, rx, ry, inPark) => {   // a seaside garden: a lagoon pool in white sand, palms, flowers
      ell(m, cx, cy, Math.max(2, Math.round(rx / 2.4)), Math.max(1, Math.round(ry / 2.2)), 'W');   // (a lawn round it: lone squares of sand showed as squares)
      for (const [x, y] of ring(cx, cy, rx - 1, ry - 1, 6, 0.4)) if (inPark(x, y)) m.t[y][x] = 'E';
      for (const [x, y] of ring(cx, cy, rx - 2, ry - 2, 8, 0.1)) if (inPark(x, y) && m.t[y][x] === 'G') m.t[y][x] = 'F';
    },
    snowcrest: (m, cx, cy, rx, ry, inPark) => {   // a frozen pond for skating, firs hung with lights, two snowmen, lanterns
      ell(m, cx, cy, Math.max(3, Math.round(rx / 1.8)), Math.max(2, Math.round(ry / 1.7)), 'W');
      for (const [x, y] of ring(cx, cy, rx - 1, ry - 1, 6, 0.5)) if (inPark(x, y)) m.t[y][x] = '<';
      for (const [x, y] of [[cx - rx + 2, cy], [cx + rx - 2, cy]]) if (inPark(x, y)) m.t[y][x] = '*';
      for (const [x, y] of ring(cx, cy, rx, ry + 1, 4, Math.PI / 4)) if (m.t[y] && m.t[y][x] === 'P') m.t[y][x] = ',';
    },
    murkhollow: (m, cx, cy, rx, ry, inPark) => {   // a misty pond with reeds, willows, lanterns
      ell(m, cx, cy, Math.max(2, Math.round(rx / 2.2)), Math.max(1, Math.round(ry / 2)), 'W');
      for (const [x, y] of ring(cx, cy, Math.round(rx / 2.2) + 1, Math.round(ry / 2) + 1, 8, 0.2)) if (inPark(x, y) && m.t[y][x] !== 'W') m.t[y][x] = 'R';
      for (const [x, y] of ring(cx, cy, rx - 1, ry - 1, 5, 0.6)) if (inPark(x, y)) m.t[y][x] = 'E';
      for (const [x, y] of ring(cx, cy, rx - 2, ry - 2, 3, 0)) if (inPark(x, y) && m.t[y][x] === 'G') m.t[y][x] = ',';
    },
    sunspire: (m, cx, cy, rx, ry, inPark, mons) => {   // the oasis: its pool in the middle, palms, the gardens round it, flags
      const pool = mons.find((o) => o.k === 'oasispool'); if (pool) putMon(m, pool, cx - Math.floor(pool.w / 2), cy - Math.floor(pool.h / 2));
      for (const [x, y] of ring(cx, cy, rx - 1, ry - 1, 8, 0.3)) if (inPark(x, y) && !(pool && x >= cx - pool.w / 2 - 1 && x <= cx + pool.w / 2 && y >= cy - pool.h / 2 - 1 && y <= cy + pool.h / 2)) m.t[y][x] = 'E';
      const gardens = mons.filter((o) => o.k === 'garden');
      [[cx - rx - 2, cy + ry + 3], [cx + rx - 2, cy + ry + 3], [cx - 2, cy - ry - 4]].forEach(([x, y], i) => { if (gardens[i]) putMon(m, gardens[i], x, y); });
      const flags = mons.filter((o) => o.k === 'flag');
      [[cx - rx - 3, cy], [cx + rx + 3, cy]].forEach(([x, y], i) => { if (flags[i]) putMon(m, flags[i], x, y); });
    },
    haloreach: (m, cx, cy, rx, ry, inPark, mons) => {   // a sky garden: Arceus in gold in the middle, the fountain, the gardens, crystals
      const statue = mons.find((o) => o.k === 'statue'); if (statue) putMon(m, statue, cx - Math.floor(statue.w / 2), cy - 2);
      const fountain = mons.find((o) => o.k === 'fountain'); if (fountain) putMon(m, fountain, cx - Math.floor(fountain.w / 2), cy + 2);
      const gardens = mons.filter((o) => o.k === 'garden');
      [[cx - 8, cy + 5], [cx + 2, cy + 5]].forEach(([x, y], i) => { if (gardens[i]) putMon(m, gardens[i], x, y); });   // below the park, either side of the way in, clear of the walkways
      for (const [x, y] of ring(cx, cy, rx - 1, ry - 1, 6, 0.9)) if (inPark(x, y) && m.t[y][x] === 'G') m.t[y][x] = '~';
    },
  };
  // The insides of the new buildings: a Training Center like Pinewood's (the same service), the Tool Shops.
  const trainingHall = (id, name) => (back) => { const h = training(); h.id = id; h.name = name; h.warps = h.warps.map((w) => Object.assign({}, w, { to: back[0], tx: back[1], ty: back[2] })); return h; };
  const TRAIN = (id, name) => ({ kind: 'training', name: 'Training Center', w: 7, h: 4, inside: { id, tx: 9, ty: 11, make: trainingHall(id, name) } });
  const TOOLS = (id, name, chat) => ({ kind: 'toolshop', name: 'Poké Tool Shop', w: 6, h: 3, inside: { id, tx: 6, ty: 7, make: (back) => toolShop(id, name, back, 'clerk', chat) } });
  // Release 40 (the owner, 26 Nov 2026: "Group all the modern and high rise buildings together. There are lots of empty
  // spaces in between them ... put them side by side on busy streets. Break some buildings row with a small shop so that
  // it has variation ... a lot of space of the buildings entrance to the road. Looks empty. Maybe put flat bed plants on
  // side of the roads and other decors like in the real city"). In each city block with towers: the towers and the
  // small shops stand shoulder to shoulder along the street below the block (their doors two steps from the kerb) and,
  // if they don't all fit, along the street above it; a shop after every two towers. What has its own way in (the Poké
  // Center, the Mart, the Gym, the Arena, the stations, the labs, the homes) stays where it is. The pavement along the
  // kerb gets slim flower beds, street trees, benches and lamps between the doors.
  function cityRows(m) {
    if (!m) return;
    const TALL = /^(condo|office|sky|tower2?|hotel|apartment|mall|mallx|resort)$/, SHOP = /^(cafe2|conv|shop2|fastfood|seafood|beachshop|icecream|store_\w+)$/;
    const BLOCKS = [[36, 0, 73, 23], [36, 25, 73, 31], [36, 34, 73, 53], [36, 56, 73, 75], [36, 78, 73, 119], [76, 34, 113, 53], [76, 56, 113, 75], [116, 34, 155, 75], [116, 78, 155, 119]];   // (release 45: B2 and B3 split by the secondary road)
    m.monuments = m.monuments || [];
    const key = (x, y) => y * m.w + x;
    const warped = (b) => m.warps.some((w) => w.x === b.door[0] && w.y === b.door[1]);
    for (const [x0, y0, x1, y1] of BLOCKS) {
      const inB = (b) => b.x >= x0 && b.x + b.w - 1 <= x1 && b.y >= y0 && b.y + b.h - 1 <= y1;
      const all = m.buildings.filter(inB);
      const move = all.filter((b) => !b.house && !warped(b) && (TALL.test(b.kind) || SHOP.test(b.kind)));
      if (move.filter((b) => TALL.test(b.kind)).length < 2) continue;
      const stay = all.filter((b) => !move.includes(b));
      for (const b of move) { b._ox = b.x; b._oy = b.y; b._od = b.door; }
      // clear what moves: paving where it stood, its street things gone with it
      for (const b of move) for (let y = b.y; y < b.y + b.h; y++) for (let x = b.x; x < b.x + b.w; x++) m.t[y][x] = 'L';
      for (const b of stay) { for (let y = b.y; y < b.y + b.h; y++) for (let x = b.x; x < b.x + b.w; x++) m.t[y][x] = 'H'; if (b.door[0] >= 0) m.t[b.door[1]][b.door[0]] = 'O'; }
      m.buildings = m.buildings.filter((b) => !move.includes(b));
      const taken = (x, y, w, h, pad) => stay.some((b) => x < b.x + b.w + pad && x + w + pad > b.x && y < b.y + b.h + pad && y + h + pad > b.y)
        || m.warps.some((wp) => wp.x >= x - 1 && wp.x < x + w + 1 && wp.y >= y && wp.y <= y + h + 2)
        || m.signs.some((sg) => sg.x >= x && sg.x < x + w && sg.y >= y && sg.y < y + h + 1)
        || (m.lrtStations || []).some((q) => x <= q.x1 + 1 && x + w > q.x0 - 1 && y <= 90 && y + h > 78);   // (release 44: a station's plaza stays open)
      const tall = move.filter((b) => TALL.test(b.kind)).sort((p, q) => q.h - p.h), shops = move.filter((b) => SHOP.test(b.kind));
      const order = []; let ti = 0, si = 0;
      while (ti < tall.length || si < shops.length) { for (let k = 0; k < 2 && ti < tall.length; k++) order.push(tall[ti++]); if (si < shops.length) order.push(shops[si++]); }
      const placed = [];
      const row = (yFor, list) => {
        let x = x0 + 1; const left = [];
        for (const b of list) {
          const y = yFor(b); let ok = false;
          for (let xx = x; xx + b.w - 1 <= x1 - 1; xx++) {
            if (y < y0 || y + b.h - 1 > y1 || taken(xx, y, b.w, b.h, 1) || placed.some((p) => xx < p.x + p.w && xx + b.w > p.x && y < p.y + p.h && y + b.h > p.y)) continue;
            b.x = xx; b.y = y; b.door = b._od[0] < 0 ? [-1, -1] : [xx + Math.floor(b.w / 2), y + b.h - 1]; placed.push(b); x = xx + b.w; ok = true; break;
          }
          if (!ok) left.push(b);
        }
        return left;
      };
      let rest = row((b) => y1 - 2 - b.h + 1, order);                          // along the street below: doors two steps from the kerb
      const southTop = Math.min(...placed.map((p) => p.y), y1);
      rest = row((b) => (y0 + 2 + b.h - 1 < southTop - 4 ? y0 + 2 : -999), rest);   // along the street above, if there is room
      // anything that found no place goes back where it was (if that spot is still clear)
      for (const b of rest) { b.x = b._ox; b.y = b._oy; b.door = b._od; if (!placed.some((p) => b.x < p.x + p.w && b.x + b.w > p.x && b.y < p.y + p.h && b.y + b.h > p.y)) placed.push(b); }
      for (const b of [...placed]) {
        for (let y = b.y; y < b.y + b.h; y++) for (let x = b.x; x < b.x + b.w; x++) m.t[y][x] = 'H';
        if (b.door[0] >= 0) m.t[b.door[1]][b.door[0]] = 'O';
        m.buildings.push(b);
      }
      // street things standing where a building now stands go; the pavement in front of the rows is clear paving
      if (m.props) m.props = m.props.filter((p) => { const hit = placed.some((b) => p.x >= b.x - 1 && p.x < b.x + b.w + 1 && p.y >= b.y && p.y <= b.y + b.h + 1); if (hit && m.block) m.block.delete(key(p.x, p.y)); return !hit; });
      for (const n of m.npcs) if (placed.some((b) => n.x >= b.x && n.x < b.x + b.w && n.y >= b.y && n.y < b.y + b.h)) { for (let r = 1; r < 8; r++) { const ny = Math.min(y1, n.y + r); if (m.t[ny][n.x] === 'L') { n.y = ny; break; } } }
      // the kerb rows: beds, trees, benches and lamps between the doors
      const kerb = (yk, list, faceDoors) => {
        // the old street things on this pavement go (the traffic lights stay); one even pattern instead: a lamp, a bed,
        // a tree, a bed with a small tree, a bench, a bed ... with the doors' fronts and the train's piers kept clear
        m.props = m.props.filter((p) => { const go = p.y === yk && p.x >= x0 && p.x <= x1 && /^(lamp|tree|bench|planter)$/.test(p.k); if (go && m.block) m.block.delete(key(p.x, p.y)); return !go; });
        const doors = new Set(); if (faceDoors) for (const b of list) if (b.door[0] >= 0) for (let d = -1; d <= 1; d++) doors.add(b.door[0] + d);
        if (m.lrtRows && m.lrtRows.includes(yk)) for (const px of m.lrtPiers || []) for (let d = -2; d <= 2; d++) doors.add(px + d);
        const PAT = ['lamp', 'bed', 'tree', 'bedt', 'bench', 'bed'];
        let x = x0 + 1, i = 0;
        while (x <= x1 - 1) {
          const free = (w) => { if (x + w - 1 > x1) return false; for (let k = 0; k < w; k++) { const xx = x + k; if (doors.has(xx) || m.t[yk][xx] !== 'L' || m.warps.some((wp) => wp.x === xx && Math.abs(wp.y - yk) < 2) || m.npcs.some((n) => n.x === xx && n.y === yk) || (m.props || []).some((p) => p.x === xx && p.y === yk) || m.monuments.some((o) => xx >= o.x && xx < o.x + o.w && yk >= o.y && yk < o.y + o.h)) return false; } return true; };
          const what = PAT[i % PAT.length];
          if (what === 'bed' || what === 'bedt') { if (free(3)) { m.monuments.push({ k: 'citybed', x, y: yk, w: 3, h: 1, tree: what === 'bedt' }); if (m.block) for (let k = 0; k < 3; k++) m.block.add(key(x + k, yk)); x += 4; i++; continue; } }
          else if (free(1)) { m.props.push({ x, y: yk, k: what }); if (m.block) m.block.add(key(x, yk)); x += 2; i++; continue; }
          x++;
        }
      };
      const south = placed.filter((b) => b.y + b.h - 1 === y1 - 2), north = placed.filter((b) => b.y === y0 + 2);
      if (south.length) kerb(y1, south, true);
      if (north.length) kerb(y0, north, false);
    }
  }
  // Release 45 (the owner, 27 Nov 2026: "Major City Layout Revamp - Voltaris City Building Placement & Urban Density":
  // "Buildings should form continuous rows and clusters ... organize them into realistic city blocks ... reuse our
  // building designs and replace them with other colors ... stack them together so they dont take so much space behind
  // ... copy this layout to the next nearby street line"). Voltaris's downtown blocks are filled as real city blocks:
  // rows of buildings wall to wall, one behind another (shops and mixed condos on the streets, offices and towers
  // behind them, the tallest in the middle so the skyline layers), each design in its own colours or one of three new
  // ones (tools/map_art/city_variants.py). The streets stay as they are: a two-square pavement round every block is
  // kept, and so is everything one can use or walk to (every door's way to the street, three wide; the stations; the
  // houses and their yards; signs and people). A building may rise over the row behind it (it stands in front of it),
  // never over a pavement or a way to a door. Now and then a small courtyard with a tree breaks a row.
  // [design, width in squares, drawn height in squares] (only designs drawn to the full width of their plot)
  const DENSE = {
    tower: [['office_glass', 4, 9], ['office_glass', 5, 10], ['office_glass', 6, 10], ['office_glass', 9, 10], ['office_green', 5, 12], ['office_tower', 6, 12], ['sky', 4, 11], ['sky', 5, 12], ['sky', 6, 12], ['hotel', 6, 10], ['hotel', 7, 9]],
    mid: [['condo_cafe', 5, 10], ['condo_cafe', 6, 10], ['condo_bakery', 5, 10], ['condo_bakery', 6, 10], ['condo_flowers', 5, 10], ['condo_flowers', 6, 10], ['apartment', 8, 8]],
    shop: [['conv', 5, 3], ['store_fashion', 5, 3], ['fastfood', 4, 3], ['fastfood', 5, 3], ['gear', 4, 3], ['gear', 5, 3], ['store_tech', 5, 3], ['store_bubbletea', 5, 3], ['konbini', 5, 3], ['icecream', 5, 3], ['pokegoods', 5, 3], ['boutique', 4, 3], ['store_bakery', 4, 3], ['seafood', 5, 3], ['store_grill', 3, 4]],   // (release 48: the grills are replaced after the layout is made, below, so the layout itself stays as it is)
  };
  // Release 45 (the owner, 27 Nov 2026: "the patches of grass and bricks do not make sense as grass doesnt grow on bricks.
  // Fill in the entire area where grass is supposed to grow and fill in those where bricks are supposed to be, in a
  // straight or maybe a bit curve line"): each block inside its pavements is either green (all its open ground lawn) or
  // paved (all its open ground paving); planned gardens keep their shapes (the park, the square's lawn, the roof
  // gardens, the houses' yards).
  function cleanGround(m) {
    if (!m || m.id !== 'voltaris') return;
    const W = m.w, key = (x, y) => y * W + x, keep = new Set();
    for (const h of m.houses || []) for (const [x, y] of h.yard || []) keep.add(key(x, y));
    for (const [a0, b0, a1, b1] of m.walkways || []) for (let y = b0; y <= b1; y++) for (let x = a0; x <= a1; x++) {
      if (m.t[y][x] === 'H' || m.t[y][x] === 'O' || m.t[y][x] === 'Y') continue;
      m.t[y][x] = 'L'; keep.add(key(x, y));
      if (m.props) m.props = m.props.filter((pp) => { const hit = pp.x === x && pp.y === y; if (hit && m.block) m.block.delete(key(x, y)); return !hit; });
    }
    const GREEN = new Set(['G', 'F', 'T', 'g']), xs = [0, 36, 76, 116, 158], ys = [0, 34, 57, 78, 122, 150];
    for (let i = 0; i < xs.length - 1; i++) for (let j = 0; j < ys.length - 1; j++) {
      const x0 = xs[i] + 2, x1 = xs[i + 1] - 5, y0 = ys[j] + 2, y1 = ys[j + 1] - 5;
      const z = m.z[Math.floor((y0 + y1) / 2)][Math.floor((x0 + x1) / 2)];
      if (z === 'circuit_park' || z === 'ironport' || z === 'rustbelt' || (m.organized && x0 <= 33 && y0 >= 34 && y1 <= 75)) continue;   // the park; the pier; the desert park; the square
      if (x0 <= 33 && y1 <= 31) { for (let y = y0 - 2; y <= y1 + 3; y++) for (let x = Math.max(2, x0); x <= 31; x++) { const c = m.t[y] && m.t[y][x]; if (!keep.has(key(x, y)) && (c === 'L' || c === 'F' || c === 'T' || c === 'g')) m.t[y][x] = 'G'; } continue; }   // the houses' block: lawn, its walks only
      let g = 0, l = 0;
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const c = m.t[y] && m.t[y][x]; if (GREEN.has(c)) g++; else if (c === 'L') l++; }
      if (!g || !l) continue;
      const green = g > l;
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
        const c = m.t[y][x]; if (keep.has(key(x, y)) || m.z[y][x] === 'skyline') continue;
        if (green && c === 'L' && !m.warps.some((w) => Math.abs(w.x - x) <= 1 && y - w.y >= 0 && y - w.y <= 2) && !m.buildings.some((b) => b.door[0] >= 0 && Math.abs(b.door[0] - x) <= 1 && y - b.door[1] >= 0 && y - b.door[1] <= 2)) m.t[y][x] = 'G';
        else if (!green && GREEN.has(c)) m.t[y][x] = 'L';
      }
    }
  }
  // Release 45 (the owner, 27 Nov 2026: "add elevation effect to some part of the city: A and B blocks are elevated. Add
  // railings to the side of the road where the elevation splits ... cemented steps for the humans and elevated road for
  // the cars"): the north half of the city (rows A and B) stands a storey above the main street. Its edge is a retaining
  // wall along the north pavement (row 74) with railings on top; cement steps lead down to the main street's pavement,
  // and each avenue slopes down as a ramp. The wall itself cannot be walked over; the steps and the ramps can.
  function cityTerrace(m) {
    if (!m || m.id !== 'voltaris') return;
    const Y = 80, W = m.w, ramps = [], stairs = new Set();   // (the main street and the stations on the upper level; the wall south of them, in view)
    const road = (x) => m.t[Y][x] === 'A' || m.t[Y][x] === 'J';
    for (let x = 0; x <= 157; x++) if (road(x) && !road(x - 1)) ramps.push(x);
    const need = new Set();   // where a door, a way in or a person needs a way down
    for (const b of m.buildings) if (b.door[0] >= 0 && b.door[1] === Y - 1) need.add(b.door[0]);
    for (const w of m.warps) if (w.y === Y - 1 || w.y === Y) need.add(w.x);
    for (const q of m.lrtStations || []) for (let x = q.x0 + 1; x <= q.x1 - 1; x++) need.add(x);   // a wide flight down from each station's plaza
    for (const x of [95, 52]) need.add(x);   // the park's north gate; the gardens' gate
    for (const sg of m.signs) if (sg.y === Y) need.add(sg.x);
    const piers = new Set();
    const ok = (x) => x >= 1 && x + 1 <= 155 && [x - 1, x, x + 1].every((xx) => !road(xx) && m.t[Y][xx] !== 'H' && m.t[Y][xx] !== 'O' && m.t[Y + 1] && WALK.has(m.t[Y + 1][xx]) && !(m.block && m.block.has((Y + 1) * W + xx)) && WALK.has(m.t[Y - 1][xx]));
    const put = (x) => { for (const xx of [x - 1, x, x + 1]) stairs.add(xx); };
    for (const x of need) { for (let d = 0; d < 6; d++) { if (ok(x + d)) { put(x + d); break; } if (ok(x - d)) { put(x - d); break; } } }
    for (const x of need) if (ok(x)) put(x);
    // (release 48, the owner: "Make sure all road sides have enough small walkable space and theres no blockage - including
    // elevated roads (stairs)"): the pavements alongside every ramp go on up and down the wall by their own steps
    for (const r of ramps) for (const x of [r - 2, r - 1, r + 2, r + 3]) if (x >= 0 && x <= 157 && m.t[Y][x] === 'L' && m.t[Y + 1] && WALK.has(m.t[Y + 1][x]) && WALK.has(m.t[Y - 1][x])) stairs.add(x);
    // and a flight every block or so, between the avenues
    for (const [a, b] of [[2, 33], [36, 73], [76, 113], [116, 155]]) for (const f of [0.3, 0.7]) { const x0 = Math.round(a + (b - a) * f); for (let d = 0; d < 6; d++) { if (ok(x0 + d)) { put(x0 + d); break; } if (ok(x0 - d)) { put(x0 - d); break; } } }
    m.block = m.block || new Set();
    for (let x = 0; x <= 157; x++) {
      if (road(x) || stairs.has(x) || m.t[Y][x] === 'H' || m.t[Y][x] === 'O') continue;
      m.block.add(Y * W + x);
    }
    if (m.props) m.props = m.props.filter((pp) => !(pp.y === Y && pp.x <= 157));
    m.monuments = (m.monuments || []).filter((mo) => !(mo.y === Y && mo.x <= 157));
    for (const n of m.npcs) if (n.y === Y && n.x <= 157) n.y = Y - 1;
    m.terrace = { y: Y, x0: 0, x1: 157, ramps, stairs: [...stairs].sort((a, b) => a - b) };
    // (release 48, the owner: "The fences and wall of the elevated road ... You can pass through them. They should be solid
    // ... The elevated road sides should be passable as well"): each ramp's barriers are walls between the road and the
    // pavement beside it: nobody crosses them, and the pavements alongside stay open to walk
    m.edgeBlock = m.edgeBlock || new Set();
    const wall = (a, b, c, d) => { m.edgeBlock.add(`${a},${b}|${c},${d}`); m.edgeBlock.add(`${c},${d}|${a},${b}`); };
    for (const r of ramps) for (let y = Y; y <= Y + 5; y++) { wall(r - 1, y, r, y); wall(r + 1, y, r + 2, y); }
  }
  // Release 46 (the owner's approved C1 design, tools/map_art/hill_c1.py, round 4): C1 as a Hong Kong-style terraced
  // hillside forest. Stone-walled terraces stepping up to a ridge; a sunken stream falling terrace to terrace into a pool;
  // paved paths and stone stairs climbing between them, footbridges over the stream; a pavilion and a viewing deck on the
  // ridge; our approved trees in rows along the terraces, avenues along the paths and groves; palms and sakura the whole
  // length of the left side; and at the bottom, the street to D1 gone, a band of ordinary trees, one fringe of palms, and
  // the lawn fading to the desert park's sand. The design's squares are the map's (its top row the map's row 78).
  // static/wild.js draws the terraces, stream, paths, stairs, bridges, wall, fade and deck (hillDraw).
  function cityHill(m) {
    if (!m || m.id !== 'voltaris') return;
    // Release 48 (the owner, 28 Nov 2026, on the hill as built: "no passable entrance ... aside from the stairs ... allocate
    // a new clear entrance on the right side ... Fix the double number of street lights and the benches should be facing
    // east ... Just completely close the stairs entrance ... Extend the top hill a bit more ... Edges of each cliffs level
    // should not be passable ... Stairs doesnt align with the direction of the walk path ... Remove a few trees ... darken the
    // lower levels on the back of the hills ... Little bridges over the little river looks off ... Dont extend the river on
    // the top hill - also it looks like a canal, not a river"): the ways onto the hill are the lawn at its foot and a wide
    // way in from the avenue on the east; the steps down from the street above are gone; every terrace's edge is solid
    // except where a trail climbs it by a flight of steps laid along the trail; the top is larger; the stream rises from a
    // spring halfway up, a natural brook with rocky banks, falling twice, crossed by one stone bridge on the low walk.
    const W = m.w, key = (x, y) => y * W + x, r = rand(4646), at = (x, y) => (m.t[y] ? m.t[y][x] : undefined);
    const BX0 = 0.4, BY0 = 80.6, BX1 = 31.4, BY1 = 117.4, CX = 13, CY = 90;
    m.block = m.block || new Set();
    // the old lawn's benches and planter trees go, and the sidewalk's benches that faced into the walk
    if (m.props) m.props = m.props.filter((pp) => { const inC1 = (pp.x <= 31 && pp.y >= 81 && pp.y <= 125 && !(pp.y >= 123 && pp.x >= 17)) || (pp.k === 'bench' && pp.x >= 32 && pp.x <= 33 && pp.y >= 81 && pp.y <= 119); if (inC1) m.block.delete(key(pp.x, pp.y)); return !inC1; });
    m.monuments = (m.monuments || []).filter((mo) => !(mo.x <= 31 && mo.y >= 81 && mo.y <= 122));
    if (m.terrace) { const gone = m.terrace.stairs.filter((x) => x <= 31); m.terrace.stairs = m.terrace.stairs.filter((x) => x > 31); for (const x of gone) m.block.add(key(x, 80)); }   // the steps down from the street above: closed
    const rings = [[0.86, 34], [0.70, 38], [0.55, 40], [0.40, 42]].map(([f, face], k) => {
      const rx = (BX1 - BX0) * f * 0.62, ry = (BY1 - BY0) * f * 0.52, pts = [];
      for (let a = 0; a < 360; a += 15) { const rr = a * Math.PI / 180, wob = 1 + 0.07 * Math.sin(3 * rr + k) + 0.04 * Math.cos(5 * rr); pts.push([CX + Math.cos(rr) * rx * wob, CY + Math.sin(rr) * ry * wob + (1 - f) * 1.25]); }
      return { pts, lower: pts.slice(0, 13), face: face / 32 };
    });
    const segDist = (px, py, pts) => { let best = 1e9; for (let i = 0; i < pts.length - 1; i++) { const [ax, ay] = pts[i], [bx, by] = pts[i + 1], dx = bx - ax, dy = by - ay, L2 = dx * dx + dy * dy || 1, t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / L2)); best = Math.min(best, Math.hypot(px - ax - t * dx, py - ay - t * dy)); } return best; };
    const unit = (a, b) => { const L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[0] - a[0]) / L, (b[1] - a[1]) / L]; };
    const cross = (a, b, c, d) => { const r1 = [b[0] - a[0], b[1] - a[1]], r2 = [d[0] - c[0], d[1] - c[1]], den = r1[0] * r2[1] - r1[1] * r2[0]; if (Math.abs(den) < 1e-9) return null; const t = ((c[0] - a[0]) * r2[1] - (c[1] - a[1]) * r2[0]) / den, u = ((c[0] - a[0]) * r1[1] - (c[1] - a[1]) * r1[0]) / den; return t >= 0 && t <= 1 && u >= 0 && u <= 1 ? [a[0] + r1[0] * t, a[1] + r1[1] * t, unit(a, b)] : null; };
    // the trails (squares; the design's frame): the west trail from the lawn at the foot to the top, the east trail in from
    // the avenue to the top, the low walk across the foot of the hill and over the brook
    const paths = [
      [[4, 118], [5, 114], [7, 110], [7.4, 106], [8.8, 102], [10, 98.5], [11, 95.5]],
      [[33.5, 100], [28, 100], [25.5, 98.6], [22.6, 96.6], [20, 94.6], [17.6, 92.4]],
      [[7, 110], [12, 110.6], [17, 110.6], [22, 110.2], [26.4, 109], [28.4, 104], [28, 100]],
    ];
    const ENTRY = [31, 99, 101];   // the way in through the east wall: x, from row, to row
    // the brook: a spring halfway up (never on the top), winding down to the pool, sampled smooth, its width varying
    const ctrl = [[13.6, 101.4], [14.3, 103.6], [15.6, 106], [17.8, 108], [20.4, 110.4], [22.6, 112.6], [24.4, 114.3], [25.3, 115.2]];
    const brook = [];
    for (let i = 0; i < ctrl.length - 1; i++) {
      const p0 = ctrl[Math.max(0, i - 1)], p1 = ctrl[i], p2 = ctrl[i + 1], p3 = ctrl[Math.min(ctrl.length - 1, i + 2)];
      for (let k = 0; k < 8; k++) { const t = k / 8, t2 = t * t, t3 = t2 * t, f = (a, b, c, d) => 0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3); const n = brook.length; brook.push([f(p0[0], p1[0], p2[0], p3[0]), f(p0[1], p1[1], p2[1], p3[1]), 0.5 + 0.18 * Math.min(1, n / 10) + 0.1 * Math.sin(n * 0.55)]); }
    }
    brook.push([...ctrl[ctrl.length - 1], 0.75]);
    const bline = brook.map(([x, y]) => [x, y]), pool = [25.6, 115.5, 2.7, 1.45];
    const hits = (A, B) => { const out = []; for (let i = 0; i < A.length - 1; i++) for (let j = 0; j < B.length - 1; j++) { const p = cross(A[i], A[i + 1], B[j], B[j + 1]); if (p) out.push(p); } return out; };
    // the flights: wherever a trail meets a terrace's edge, laid along the trail; the falls where the brook drops over one
    const flights = [], falls = [];
    rings.forEach((rg) => {
      const loop = [...rg.pts, rg.pts[0]], onLower = (pt) => segDist(pt[0], pt[1], rg.lower) < 0.05;
      for (const pp of paths) for (const [x, y, d] of hits(pp, loop)) flights.push({ x, y, dx: d[0], dy: d[1], face: onLower([x, y]) ? rg.face : 0 });
      for (const [x, y] of hits(bline, rg.lower)) falls.push([x, y, rg.face]);
    });
    const bridges = hits(paths[2], bline).map(([x, y]) => [x, y]);
    // what is solid: each terrace's edge all round (its wall face on the lower side), the brook and the pool, the east
    // wall; never where a trail, a flight or the bridge goes
    const onWalk = (x, y) => paths.some((pp) => segDist(x + 0.5, y + 0.5, pp) < 0.8) || (x >= 31 && y >= ENTRY[1] && y <= ENTRY[2]);
    const onBridge = (x, y) => bridges.some(([bx, by]) => Math.abs(x + 0.5 - bx) < 1.8 && Math.abs(y + 0.5 - by) < 0.9);
    const solid = new Set();
    for (let y = 81; y <= 117; y++) for (let x = 1; x <= 31; x++) {
      const cx = x + 0.5, cy = y + 0.5;
      if (onBridge(x, y)) continue;
      const wet = segDist(cx, cy, bline) < 0.55 || ((cx - pool[0]) / (pool[2] + 0.3)) ** 2 + ((cy - pool[1]) / (pool[3] + 0.3)) ** 2 < 1;
      if (wet) { solid.add(key(x, y)); continue; }
      if (onWalk(x, y)) continue;
      if (x === 31) { solid.add(key(x, y)); continue; }
      for (const rg of rings) {
        if (segDist(cx, cy, [...rg.pts, rg.pts[0]]) < 0.55) { solid.add(key(x, y)); break; }
        let face = false;
        for (let i = 0; i < rg.lower.length - 1 && !face; i++) { const [ax, ay] = rg.lower[i], [bx, by] = rg.lower[i + 1], lo = Math.min(ax, bx), hi = Math.max(ax, bx); if (cx < lo || cx > hi || hi - lo < 1e-6) continue; const ey = ay + (by - ay) * (cx - ax) / (bx - ax); if (cy >= ey && cy < ey + rg.face) face = true; }
        if (face) { solid.add(key(x, y)); break; }
      }
    }
    for (const k of solid) m.block.add(k);
    for (let y = ENTRY[1]; y <= ENTRY[2]; y++) { m.block.delete(key(31, y)); for (const x of [31, 32, 33]) if (at(x, y) !== 'L' && at(x, y) !== 'A') m.t[y][x] = x === 31 ? 'G' : 'L'; }
    // the street between C1 and D1 gone: lawn running on, fading to the sand; the curb along D1 only behind its shops
    const hz = (x, y) => { const h = Math.imul(x + 31, 73856093) ^ Math.imul(y + 17, 19349663); return ((h >>> 0) % 1000) / 1000; };
    for (let x = 0; x <= 33; x++) for (const y of [118, 119, 120, 121]) { if (x >= 32) { m.t[y][x] = 'L'; continue; } m.t[y][x] = 'G'; }
    for (const y of [120, 121]) for (const x of [36, 37]) m.t[y][x] = 'L';
    for (let x = 0; x <= 16; x++) if (at(x, 123) === 'X') m.t[123][x] = 'S';
    for (const [y, p] of [[122, 0.55], [123, 0.3], [124, 0.12], [125, 0.05]]) for (let x = 0; x <= 31; x++) if (at(x, y) === 'S' && hz(x, y) < p) m.t[y][x] = 'G';
    for (let y = 80; y <= 117; y++) for (const x of [0, 1]) if (at(x, y) === 'L') m.t[y][x] = 'G';
    // the trees: only our approved ones; fewer than before, so there is room to walk
    const FOREST = ['t_broadleaf_0', 't_broadleaf_1', 't_oak_2', 't_cypress_0', 't_broadleaf_3', 't_oak_1', 't_birch_1', 't_broadleaf_2', 't_oak_3', 't_cypress_2', 't_sakura_0'];
    const PALMS = ['t_coconut_palm_0', 't_coconut_palm_1', 't_coconut_palm_2', 't_date_palm_0', 't_date_palm_1', 't_date_palm_2'];
    const pick = (a) => a[Math.floor(r() * a.length)], planted = new Map();
    const DECK = [6, 88.6];   // the viewing deck's top-left, on the top
    const free = (x, y) => { const c = at(x, y); return c !== undefined && 'GLS'.includes(c) && !m.block.has(key(x, y)) && !solid.has(key(x, y)) && !planted.has(key(x, y)) && !m.npcs.some((n) => n.x === x && n.y === y) && !m.warps.some((w) => w.x === x && w.y === y); };
    const clear = (x, y) => {
      const cx = x + 0.5, cy = y + 0.5;
      if (!(cx > BX0 + 3.6 && cx < BX1 - 0.6 && cy > BY0 + 0.6 && cy < BY1 - 0.3)) return false;
      if (segDist(cx, cy, bline) < 1.4 || paths.some((pp) => segDist(cx, cy, pp) < 1.1)) return false;
      if (cx > 6 && cx < 14.5 && cy > 87.4 && cy < 92.6) return false;      // (the top's open lawn, where the deck stood)
      if (cx > 13 && cx < 21 && cy > 83 && cy < 91.5) return false;         // the pavilion's lawn
      if (cx > 25 && cy > 97 && cy < 103) return false;                     // the way in from the east
      if (Math.hypot(cx - pool[0], cy - pool[1]) < 3.4) return false;
      if (bridges.some(([bx, by]) => Math.abs(cx - bx) < 2.4 && Math.abs(cy - by) < 1.6)) return false;
      return free(x, y);
    };
    const plant = (x, y, k, s) => { x = Math.floor(x); y = Math.floor(y); if (!free(x, y)) return; planted.set(key(x, y), [k, x, y, s]); };
    for (const rg of rings) {   // a row along each terrace, just inside its edge
      const loop = [...rg.pts, rg.pts[0]];
      for (let i = 0; i < loop.length - 1; i++) { const [ax, ay] = loop[i], [bx, by] = loop[i + 1], n = Math.max(1, Math.floor(Math.hypot(bx - ax, by - ay) / 1.9)); for (let k = 0; k < n; k++) { const t = (k + 0.5) / n, x = ax + (bx - ax) * t, y = ay + (by - ay) * t - 0.95; if (clear(Math.floor(x), Math.floor(y))) plant(x, y, pick(FOREST), 0.92 + r() * 0.2); } }
    }
    for (const pp of paths) for (let i = 0; i < pp.length - 1; i++) {   // an avenue along each trail
      const [ax, ay] = pp[i], [bx, by] = pp[i + 1], L = Math.hypot(bx - ax, by - ay), nx = -(by - ay) / L, ny = (bx - ax) / L;
      for (let k = 0; (k + 0.5) * 3 < L; k++) { const t = (k + 0.5) * 3 / L; for (const sd of [1, -1]) { const x = ax + (bx - ax) * t + nx * 1.5 * sd, y = ay + (by - ay) * t + ny * 1.5 * sd; if (clear(Math.floor(x), Math.floor(y))) plant(x, y, pick(FOREST), 0.92 + r() * 0.2); } }
    }
    for (const [gx, gy] of [[27, 85], [24.5, 89.5], [5, 97], [5.5, 104], [14, 114]]) for (let k = 0; k < 6; k++) {   // groves
      const a = k * 2.4, rr = 1.0 * Math.sqrt(k + 0.5), x = gx + Math.cos(a) * rr, y = gy + Math.sin(a) * rr * 0.8;
      if (clear(Math.floor(x), Math.floor(y))) plant(x, y, pick(FOREST), 0.92 + r() * 0.2);
    }
    const LEFT = ['t_coconut_palm_0', 't_sakura_1', 't_date_palm_2', 't_sakura_3', 't_coconut_palm_2', 't_sakura_0'];
    for (let y = 78; y <= 123; y++) for (let x = 0; x <= 2; x++) plant(x, y, LEFT[(y + x) % 6], LEFT[(y + x) % 6].includes('palm') ? 1.05 + r() * 0.15 : 0.95 + r() * 0.15);   // the left side, the whole length
    for (const [row, yy] of [[0, 118], [1, 120]]) for (let x = 3.6 + row * 0.8; x < 31.2; x += 1.7 + r() * 0.3) if (Math.hypot(x - pool[0], yy + 0.6 - pool[1]) > 3.6 && Math.abs(x - 4.5) > 1.2) plant(x, yy, pick(FOREST), 0.92 + r() * 0.2);   // ordinary trees before the palms
    for (let x = 3.2; x < 31.4; x += 1.9 + r() * 0.5) plant(x, 122, pick(PALMS), 1.0 + r() * 0.2);   // one fringe of palms where the grass meets the sand
    m.decor = m.decor || [];
    for (const [k, x, y, s] of planted.values()) { m.decor.push({ key: k, x, y, s }); m.block.add(key(x, y)); }
    // the top: the pavilion (its plinth solid, its steps open) and the viewing deck (its rail, furniture and edge solid; walked onto from the east)
    m.decor.push({ key: 'x_c1_pavilion', x: 17, y: 89, s: 1 });
    for (const [x, y] of [[16, 88], [17, 88], [18, 88], [16, 89], [18, 89]]) m.block.add(key(x, y));
    // (release 48, the owner: "remove the brown thing at the top of the hillside": no viewing deck; the top is open lawn)
    // the back of the hill: the narrow strips behind each terrace that no trail reaches are forest, not lawn one cannot reach
    {
      const seen = new Set(), q = [[4, 118], [33, 100]], ok = (x, y) => x >= 0 && y >= 78 && x <= 33 && y <= 121 && WALK.has(at(x, y)) && !m.block.has(key(x, y));
      for (const [x, y] of q) seen.add(key(x, y));
      for (let h = 0; h < q.length; h++) { const [x, y] = q[h]; for (const [a2, b2] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + a2, ny = y + b2; if (ok(nx, ny) && !seen.has(key(nx, ny))) { seen.add(key(nx, ny)); q.push([nx, ny]); } } }
      for (let y = 81; y <= 117; y++) for (let x = 1; x <= 30; x++) {
        if (!ok(x, y) || seen.has(key(x, y))) continue;
        if ((x + y) % 2 === 0) m.decor.push({ key: pick(FOREST), x, y, s: 0.9 + r() * 0.2 });
        m.block.add(key(x, y));
      }
    }
    // the sidewalk on the avenue: benches against the wall, facing the street (east), clear of the street's own lamps
    for (const y of [87, 94, 106, 113]) {
      if (at(32, y) !== 'L' || m.block.has(key(32, y)) || (m.props || []).some((pp) => Math.abs(pp.y - y) <= 1 && pp.x >= 32 && pp.x <= 33)) continue;
      m.decor.push({ key: 'p_park_bench_east', x: 32, y, s: 0.5 }); m.block.add(key(32, y));
    }
    // visitors, on the trails, the top and the deck
    const T = [['hiker', 7, 108, 'up', 'The trail climbs all the way to the pavilion. Worth every step!'], ['scientist', 8, 89, 'up', 'From up here you can see the whole of Voltaris.'],
      ['trainerf', 10, 90, 'up', 'What a view of the harbour!'], ['shopper2', 15, 90, 'right', 'They say the pavilion is older than the city itself.'],
      ['villager1', 19, 90, 'left', 'I come up here every morning for the quiet.'], ['jogger', 24, 98, 'left', 'Stairs, stairs and more stairs. Great for the legs!'],
      ['marina', 15, 111, 'right', 'Listen to the brook. The spring is just up there.'], ['elder', 4, 119, 'down', 'The forest meets the desert right here. Beautiful, isn’t it?'],
      ['trainerm', 22, 111, 'down', 'Wild Pokémon love the cool water of the pool.']];
    T.forEach(([look, x, y, dir, line], i) => { if (at(x, y) && 'GLS'.includes(at(x, y)) && !m.block.has(key(x, y)) && !m.npcs.some((n) => n.x === x && n.y === y)) m.npcs.push({ id: `c1tour${i}`, x, y, look, dir, lines: [line] }); });
    // the brook's stones along its banks; the fade's wandering edge and tufts on the sand (drawn by static/wild.js)
    const stones = [];
    for (let i = 2; i < brook.length - 1; i += 2) { const [x, y, w] = brook[i], [x2, y2] = brook[i + 1], L = Math.hypot(x2 - x, y2 - y) || 1, nx = -(y2 - y) / L, ny = (x2 - x) / L; for (const sd of [1, -1]) if (r() < 0.75) stones.push([x + nx * sd * (w / 2 + 0.12 + r() * 0.12), y + ny * sd * (w / 2 + 0.12 + r() * 0.12), 0.1 + r() * 0.13]); }
    const patches = [], tufts = [];
    for (let k = 0; k < 70; k++) { const x = r() * 32, y = 120 + r() * 6.5, t = (y - 120) / 6.5; patches.push([x, y, 0.6 + r() * 1.2, 0.3 + r() * 0.4, r() > t ? 1 : 0]); }
    for (let k = 0; k < 90; k++) tufts.push([0.3 + r() * 31.3, 122.5 + r() * 6.5]);
    m.hill = { box: [BX0, BY0, BX1, BY1], rings, brook, stones, pool, paths, flights, falls, bridges, patches, tufts, deck: DECK, entry: ENTRY };
  }
  function denseCity(m) {
    if (!m || m.id !== 'voltaris') return;
    const r = rand(4545), W = m.w, key = (x, y) => y * W + x;
    // the blocks: the three on the main street (the train's avenue) and, across the next avenue up, the one opposite
    // (and the homes south of the main street - condos and apartments round the houses for sale - and the harbour's)
    // (release 45, the owner: "A2 a3 b2 b3: city busy street where tall modern buildings and small shops"; B2 and B3 split
    // by their secondary road; C2 (the houses gone to A1) and the harbour mixed; B4 as before)
    const BLOCKS = [[36, 0, 73, 24, 'tall'], [36, 25, 73, 31, 'down'],   // (release 46: upper A2 all towers)
      [76, 15, 113, 31, 'down'], [36, 34, 73, 53, 'down'], [36, 56, 73, 75, 'down'], [76, 34, 113, 53, 'down'], [76, 56, 113, 75, 'down'], [116, 34, 155, 75, 'down'], [36, 78, 73, 119, 'mixed'], [116, 78, 155, 119, 'mixed']];
    const GROUND = new Set(['L', 'G', 'T', 'F', 'g', 'E', 'P', 'K', 'B', 'R', '1', 'Y']);
    const res = new Set();
    for (const b of m.buildings) for (let y = b.y; y < b.y + b.h; y++) for (let x = b.x; x < b.x + b.w; x++) res.add(key(x, y));
    for (const h of m.houses || []) { for (const [x, y] of h.yard || []) res.add(key(x, y)); for (const q of [h.gate, h.mailbox, h.door]) if (q) res.add(key(q[0], q[1])); }
    for (const sg of m.signs) { res.add(key(sg.x, sg.y)); res.add(key(sg.x, sg.y + 1)); }
    for (const n of m.npcs) res.add(key(n.x, n.y));
    for (const it of m.items || []) res.add(key(it.x, it.y));
    for (const [a0, b0, a1, b1] of m.denseKeep || []) for (let y = b0; y <= b1; y++) for (let x = a0; x <= a1; x++) res.add(key(x, y));
    for (let x = 0; x <= 157; x++) res.add(key(x, 80));   // (release 45: the retaining wall's row)
    for (const q of m.lrtStations || []) for (let y = 78; y <= 85; y++) for (let x = q.x0 - 1; x <= q.x1 + 1; x++) res.add(key(x, y));   // (release 44: an open plaza in front of each station)
    for (const mo of m.monuments || []) if (mo.k !== 'citybed') for (let y = mo.y; y < mo.y + (mo.h || 1); y++) for (let x = mo.x; x < mo.x + (mo.w || 1); x++) res.add(key(x, y));
    const walkable = (x, y) => x >= 0 && y >= 0 && x < W && y < m.h && WALK.has(m.t[y][x]);
    for (const [x0, y0, x1, y1, role] of BLOCKS) {
      if (role === 'tall') {   // (release 46: no small shops left in a block of towers: they come down, towers take their place)
        m.buildings = m.buildings.filter((b) => {
          const inB = b.x >= x0 && b.x + b.w - 1 <= x1 && b.y >= y0 && b.y + b.h - 1 <= y1, small = b.h <= 4 || /^(shop2|cafe2|conv|fastfood|store_|beachshop|icecream|seafood)/.test(b.kind);
          if (!inB || !small || b.house || m.warps.some((w) => w.x === b.door[0] && w.y === b.door[1])) return true;
          for (let y = b.y; y < b.y + b.h; y++) for (let x = b.x; x < b.x + b.w; x++) { m.t[y][x] = 'L'; res.delete(key(x, y)); }
          return false;
        });
      }
      const inside = (x, y) => x >= x0 + 2 && x <= x1 - 2 && y >= y0 + 2 && y <= y1 - 2;
      // every door and way in this block keeps its way to the pavement, three squares wide
      const doors = [...m.buildings.filter((b) => b.door && b.door[0] >= 0).map((b) => [b.door[0], b.door[1] + 1]), ...m.warps.map((w) => [w.x, w.y + 1])].filter(([x, y]) => x >= x0 && x <= x1 && y >= y0 && y <= y1);
      for (const [dx, dy] of doors) {
        if (!inside(dx, dy)) continue;
        const prev = new Map([[key(dx, dy), -1]]); const q = [[dx, dy]]; let end = null;
        while (q.length && !end) {
          const [x, y] = q.shift();
          for (const [ax, ay] of [[0, 1], [1, 0], [-1, 0], [0, -1]]) {
            const nx = x + ax, ny = y + ay, k = key(nx, ny);
            if (prev.has(k) || !walkable(nx, ny) || nx < x0 || nx > x1 || ny < y0 || ny > y1) continue;
            prev.set(k, key(x, y)); if (!inside(nx, ny)) { end = k; break; } q.push([nx, ny]);
          }
        }
        for (let k = end; k != null && k !== -1; k = prev.get(k)) { const x = k % W, y = Math.floor(k / W); for (const [ax, ay] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) res.add(key(x + ax, y + ay)); }
      }
      const free = (x, y) => inside(x, y) && !res.has(key(x, y)) && GROUND.has(m.t[y][x]);
      const built = (x, y) => m.t[y] && m.t[y][x] === 'H';
      // the rows: the street front (three deep: shops and mixed condos), then rows four deep behind it (offices, towers,
      // condos), filled from the back (north) forward so each rises over the row already behind it
      const bases = [y1 - 2];
      for (let yb = y1 - 5; yb - 3 >= y0 + 2; yb -= 4) bases.push(yb);
      const widths = { tower: [4, 5, 6, 9], mid: [5, 6, 8], shop: [3, 4, 5] };
      let widthsNow = widths;
      const split = (run, kind) => {   // widths that add up to the run exactly (any run of three or more can be made)
        const out = []; let rem = run;
        while (rem > 0) {
          const ok = [...new Set([...widthsNow[kind], ...widthsNow.shop])].filter((w) => w === rem || rem - w >= 3);
          const pref = ok.filter((w) => widthsNow[kind].includes(w));
          const pick = (pref.length && r() < 0.85 ? pref : ok); const w = pick[Math.floor(r() * pick.length)];
          if (!w) break; out.push(w); rem -= w;
        }
        return out;
      };
      [...bases].reverse().forEach((yb) => {
        const front = yb === y1 - 2, back = yb === bases[bases.length - 1], deep = front ? 3 : 4;
        const hMax = yb - (y0 + 2) + 1;   // (a building may rise only over its own block)
        const fits = (k2) => DENSE[k2].filter(([, , hT]) => hT <= hMax);
        const widthsOf = (k2) => [...new Set(fits(k2).map(([, ww]) => ww))];
        let x = x0 + 2, prevD = '';
        while (x <= x1 - 2) {
          let run = 0; while (x + run <= x1 - 2 && run < 16) { let ok = true; for (let y = yb - deep + 1; y <= yb; y++) if (!free(x + run, y)) ok = false; if (!ok) break; run++; }
          if (run < 3) { x += Math.max(1, run); continue; }
          if (front && run >= 8 && r() < 0.12) {   // now and then a small plaza on the street: a tree
            m.props = m.props || []; m.props.push({ x: x + 1, y: yb - 1, k: 'tree' }); if (m.block) m.block.add(key(x + 1, yb - 1)); x += 3; continue;
          }
          widthsNow = { tower: widthsOf('tower'), mid: widthsOf('mid'), shop: widthsOf('shop') };
          let kind = role === 'tall' ? (r() < 0.7 ? 'tower' : 'mid') : role === 'home' ? (front && r() < 0.4 ? 'shop' : 'mid') : role === 'mixed' ? (front ? (r() < 0.6 ? 'shop' : 'mid') : r() < 0.5 ? 'mid' : 'tower')
            : front ? (r() < 0.7 ? 'shop' : 'mid') : back ? (r() < 0.5 ? 'mid' : 'tower') : (r() < 0.75 ? 'tower' : 'mid');
          if (!widthsNow[kind].length) kind = widthsNow.mid.length ? 'mid' : 'shop';
          for (const w of split(run, kind)) {
            const opts = (k2) => fits(k2).filter(([, ww]) => ww === w);
            let cands = opts(kind); if (!cands.length) cands = opts('mid'); if (!cands.length) cands = opts('tower'); if (!cands.length) cands = opts('shop');
            let placedOne = false;
            for (const [d, , hT] of [...cands].sort(() => r() - 0.5).concat(opts('shop'))) {
              const h = Math.min(hT, deep);
              // it may rise over what is behind it, inside the block and clear of every way to a door, sign or person
              let ok = true;
              for (let y = yb - hT + 1; y <= yb && ok; y++) for (let xx = x; xx < x + w; xx++) {
                if (y > yb - h) { if (!free(xx, y)) { ok = false; break; } }
                else if (!inside(xx, y) || (!built(xx, y) && (res.has(key(xx, y)) || !GROUND.has(m.t[y][xx])))) { ok = false; break; }
              }
              if (!ok) continue;
              const v = ['', '_v1', '_v2', '_v3'][Math.floor(r() * 4)]; let design = d + v; if (design === prevD) design = d + (v === '' ? '_v1' : '');
              const b = { kind: hT <= 4 ? 'shop2' : d === 'apartment' || d.startsWith('condo') ? 'condo' : 'office', name: '', x, y: yb - h + 1, w, h, door: [-1, -1], design, dense: true };
              for (let y = yb - hT + 1; y <= yb; y++) for (let xx = x; xx < x + w; xx++) { if (!built(xx, y)) m.t[y][xx] = 'H'; res.add(key(xx, y)); }   // (behind it, hidden: closed)
              if (m.props) m.props = m.props.filter((pp) => { const hit = pp.x >= x && pp.x < x + w && pp.y >= yb - hT + 1 && pp.y <= yb; if (hit && m.block) m.block.delete(key(pp.x, pp.y)); return !hit; });
              m.monuments = (m.monuments || []).filter((mo) => !(mo.k === 'citybed' && mo.x < x + w && mo.x + (mo.w || 1) > x && mo.y >= yb - hT + 1 && mo.y <= yb));
              b.hT = hT; if (hT >= 9 && w >= 5 && role === 'down' && r() < 0.4) b.screen = 1 + Math.floor(r() * 6);   // (release 45: a big working screen on some towers)
              m.buildings.push(b); prevD = design; placedOne = true; break;
            }
            x += w; void placedOne;
          }
        }
      });
      // (the owner: "B2 and B3 fill the gaps with more buildings stacked together"): what open ground is left inside the
      // block, two rows deep or more, is filled with shops and small offices wall to wall
      if (role === 'down' || role === 'tall') for (let yb = y1 - 2; yb >= y0 + 3; yb--) {
        let x = x0 + 2, prevD = '';
        while (x <= x1 - 2) {
          let run = 0; while (x + run <= x1 - 2 && free(x + run, yb) && free(x + run, yb - 1)) run++;
          if (run < 3) { x += Math.max(1, run); continue; }
          let rem = run;
          while (rem >= 3) {
            // (release 46, the owner: "remove small shops behind and replace with stack of tall buildings effect"): a tower or
            // a condo that rises over what stands behind it; a shop only where it faces a street
            const deep = free(x, yb - 2) && free(x + 2, yb - 2) ? 3 : 2, faces = yb === y1 - 2;
            const rises = (w, hT) => { for (let y = yb - hT + 1; y <= yb - deep; y++) for (let xx = x; xx < x + w; xx++) if (y < y0 + 2 || !(built(xx, y) || free(xx, y))) return false; return true; };
            let opts = [...DENSE.tower, ...DENSE.mid].filter(([, ww, hT]) => ww <= rem && (rem - ww === 0 || rem - ww >= 3) && rises(ww, hT));
            if (!opts.length && role === 'tall') opts = [...DENSE.tower, ...DENSE.mid].filter(([, ww]) => ww <= rem && (rem - ww === 0 || rem - ww >= 3));   // (a block of towers: never a shop, even at the map's top edge)
            if (!opts.length || (faces && role === 'down' && r() < 0.5)) opts = DENSE.shop.filter(([, ww]) => ww <= rem && (rem - ww === 0 || rem - ww >= 3));
            if (!opts.length) break;
            const [d, w, hT] = opts[Math.floor(r() * opts.length)];
            let ok = true; for (let y = yb - deep + 1; y <= yb && ok; y++) for (let xx = x; xx < x + w; xx++) if (!free(xx, y)) { ok = false; break; }
            if (!ok) { x++; rem--; continue; }
            const v = ['', '_v1', '_v2', '_v3'][Math.floor(r() * 4)]; let design = d + v; if (design === prevD) design = d + (v === '' ? '_v2' : '');
            const b = { kind: hT <= 4 ? 'shop2' : 'office', name: '', x, y: yb - deep + 1, w, h: deep, door: [-1, -1], design, dense: true, hT };
            for (let y = b.y; y <= yb; y++) for (let xx = x; xx < x + w; xx++) { m.t[y][xx] = 'H'; res.add(key(xx, y)); }
            if (m.props) m.props = m.props.filter((pp) => { const hit = pp.x >= x && pp.x < x + w && pp.y >= b.y && pp.y <= yb; if (hit && m.block) m.block.delete(key(pp.x, pp.y)); return !hit; });
            m.buildings.push(b); prevD = design; x += w; rem -= w;
          }
          x += Math.max(0, rem);
        }
      }
    }
    // (release 48: of the modern food stalls, a few, spread across the city; every other three-wide plot an open corner on
    // the street: paving and a street tree)
    {
      const stalls = m.buildings.filter((b) => /^store_grill/.test(b.design || '')), keep = [];
      for (const b of [...stalls].sort((p, q) => (p.x * 7 + p.y * 13) % 17 - (q.x * 7 + q.y * 13) % 17)) if (keep.length < 10 && keep.every((k) => Math.abs(k.x - b.x) + Math.abs(k.y - b.y) > 16)) keep.push(b);
      keep.forEach((b, i) => { b.design = i % 2 ? 'stall_taco' : 'stall_burger'; });
      // (release 48, the owner: "Buildings on each block should have a matching colors ... subtle calm neutral pastel palette"):
      // the homes-over-shops and apartment blocks of one block all in that block's one pastel (tools/map_art/pastel_city.py)
      const XS = [0, 36, 76, 116, 158], YS = [0, 34, 57, 78, 122, 150];
      for (const b of m.buildings) {
        const mm = /^(condo_cafe|condo_bakery|condo_flowers|apartment)(_v[123])?$/.exec(b.design || ''); if (!mm) continue;
        const bi = XS.findIndex((x0, i) => b.x >= x0 && b.x < XS[i + 1]), bj = YS.findIndex((y0, j) => b.y >= y0 && b.y < YS[j + 1]);
        b.design = mm[1] + ['', '_v1', '_v2', '_v3'][(bi * 2 + bj * 3) % 4];
      }
      m.props = m.props || [];
      for (const b of stalls) if (!keep.includes(b)) {
        m.buildings.splice(m.buildings.indexOf(b), 1);
        for (let y = b.y + b.h - (b.hT || b.h); y < b.y + b.h; y++) for (let x = b.x; x < b.x + b.w; x++) if (m.t[y] && m.t[y][x] === 'H') m.t[y][x] = 'L';
        const tx = b.x + 1, ty = b.y + b.h - 1; m.props.push({ x: tx, y: ty, k: 'tree' }); if (m.block) m.block.add(key(tx, ty));
      }
    }
  }
  // Release 40: the Voltaris LRT (the approved second-round design; the owner, 26 Nov 2026: "deploy that together with the
  // train"). One solid line on strong piers over the middle avenue from the west edge of the city to the beach, the piers
  // on the pavements in slim beds; three stations on the street (West Gate, Central, Bayfront), each with its own inside
  // (the approved rooms); the escalator up to the platform; the train's inside, which takes the trainer to the station
  // they chose. Trains run both ways all the time, stopping at each station (static/wild.js `lrtDraw`).
  const LRT_STATIONS = [{ id: 'lrt_west', name: 'West Gate', x: 19 }, { id: 'lrt_central', name: 'Central', x: 55 }, { id: 'lrt_bay', name: 'Bayfront', x: 138 }];   // (release 44: each station eleven squares wide, its middle here, at least three squares clear of the roads at its sides)   // (release 40c, the owner: "relocate the two to both ends")
  function lrtRoom(id, name, pic, back, train) {
    const m = grid(22, 11, 'Z');
    m.id = id; m.name = name; m.indoor = true; m.backdrop = pic;
    if (train) {   // the car: its aisle between the seats; the doors (the pale floor) open at the stop chosen
      rect(m, 0, 5, 22, 4, 'w');
      for (const x of [7, 8, 15, 16]) { set(m, x, 9, 'w'); m.warps.push({ x, y: 9, to: 'lrt_central', tx: 16, ty: 9, dir: 'down', lrt: true }); }
      m.npcs.push({ id: 'lrt_rider1', x: 3, y: 6, look: 'villager1', dir: 'right', lines: ['Fastest way across the city. And no traffic up here!'] });
      m.npcs.push({ id: 'lrt_rider2', x: 19, y: 7, look: 'villager2', dir: 'left', lines: ['When the doors open, step out. Mind the gap!'] });
      return m;
    }
    rect(m, 0, 3, 22, 7, 'w');
    for (const [x, y] of [[1, 4], [2, 4], [3, 4], [1, 5], [2, 5], [3, 5], [3, 7], [9, 7], [13, 7], [18, 7], [6, 6], [8, 6], [9, 6], [11, 6], [12, 6], [4, 9], [5, 9], [9, 9], [10, 9], [0, 9], [15, 6]]) set(m, x, y, 'Z');
    for (let x = 17; x <= 20; x++) for (let y = 7; y <= 9; y++) set(m, x, y, 'Z');   // the escalator up to the platform
    set(m, 11, 10, 'w'); set(m, 10, 10, 'w');
    m.warps.push({ x: 11, y: 10, to: back[0], tx: back[1], ty: back[2], dir: 'down' }, { x: 10, y: 10, to: back[0], tx: back[1], ty: back[2], dir: 'down' });
    m.signs.push({ x: 17, y: 8, text: 'To the platform.', lrt: true });
    m.npcs.push({ id: `${id}_staff`, x: 4, y: 6, look: 'clerk', dir: 'down', lines: [`Welcome to ${name} Station. Ride the LRT across Voltaris City: walk up to the escalator and press A.`] });
    return m;
  }
  // Release 44 (the owner, 27 Nov 2026: the stations' inside approved): the station's inside, 24 x 12 squares, the
  // approved picture (tools/map_art/lrt7.py). Its solid squares are exactly what is drawn there: the wall, the benches,
  // planters, counters, vending machines, ticket machines, bins, the gates' scanners (their lanes open) and the track.
  // The way in and out is in the top wall; the platform runs north to south beside the track (static/wild.js runs the
  // trains: ten seconds empty, in, five seconds with the doors open, out).
  const LRT_ROOM = ['########################', '#....###################', '#.....###.#.#.....#.####', '.....#.....#........####', '.####........####...####', '...........#........####', '.####.#.....#.....#.####', '...........#........####', '.####........####...####', '.....#.....#........####', '#.#...##............####', '#####.....###.....#.####'];
  function lrtRoom2(id, name, pic, back, which) {
    const m = grid(24, 12, 'Z');
    m.id = id; m.name = name; m.indoor = true; m.backdrop = pic; m.lrtRoom = which;
    LRT_ROOM.forEach((row, y) => [...row].forEach((c, x) => { m.t[y][x] = c === '#' ? 'Z' : 'w'; }));
    for (const x of [1, 2, 3, 4]) m.warps.push({ x, y: 1, to: back[0], tx: back[1], ty: back[2], dir: 'down' });
    const n = (k, x, y, look, dir, lines) => m.npcs.push({ id: `${id}_${k}`, x, y, look, dir, lines });
    n('info', 7, 9, 'attendant', 'down', [`Welcome to ${name}. Walk through the gates to the platform; when the train's doors open, step up to them and press A.`]);
    n('snack', 1, 10, 'vendor1', 'down', ['Coffee, rice balls, sandwiches. Something for the ride?']);
    n('queue', 7, 3, 'shopper1', 'up', ['One ticket to Bayfront, please... come on, machine.']);
    n('wait1', 17, 3, 'villager2', 'right', ['The next one should be here any second.']);
    n('wait2', 19, 9, 'officeworker', 'right', ['Stand behind the yellow line until the doors open.']);
    n('bench', 2, 7, 'elder', 'down', ['I like to watch the trains come and go.']);
    return m;
  }
  function lrtLine(maps) {
    const m = maps.voltaris; if (!m) return;
    const ends = LRT_STATIONS.map((st) => st.x);
    m.lrt = { y: 76, x0: Math.max(0, Math.min(...ends) - 4), x1: Math.min(m.w - 1, Math.max(...ends) + 3), stations: LRT_STATIONS.map((st) => ({ id: st.id, name: st.name, x: st.x })) };   // (release 40c: it ends in its terminals)
    m.lrtRows = [75, 78];
    const doors = [];
    // Release 44 (the owner: "its base should appear on the same line as the base of the rail pillars"): each station
    // stands on the pavement south of the avenue, on the line of the tall pillars, eleven squares wide, the line running
    // into its upper floor (its picture rises over the avenue to the line: static/wild.js draws it); the way in is its
    // two doors (in and out) on that pavement. The line ends inside the two end stations.
    m.lrtStations = [];
    for (const st of LRT_STATIONS) {
      const which = st.id.slice(4), sx0 = st.x - 5, sx1 = st.x + 5, sy = 78;
      if (m.props) m.props = m.props.filter((pp) => { const hit = pp.x >= sx0 - 1 && pp.x <= sx1 + 1 && pp.y >= sy && pp.y <= sy + 1; if (hit && m.block) m.block.delete(pp.y * m.w + pp.x); return !hit; });
      m.monuments = (m.monuments || []).filter((mo) => !(mo.x <= sx1 + 1 && mo.x + (mo.w || 1) >= sx0 - 1 && mo.y >= sy && mo.y <= sy + 1));
      for (const nn of m.npcs) if (nn.x >= sx0 && nn.x <= sx1 && nn.y === sy) nn.y = sy + 1;
      // its plaza (the pavement and seven squares in front of it): any show-only building standing there moves out of the way
      m.buildings = m.buildings.filter((b) => {
        const hit = b.x <= sx1 + 1 && b.x + b.w > sx0 - 1 && b.y <= sy + 12 && b.y + b.h > sy && !m.warps.some((w) => w.x === b.door[0] && w.y === b.door[1]) && !b.house;
        if (hit) for (let y = b.y; y < b.y + b.h; y++) for (let x = b.x; x < b.x + b.w; x++) if (m.t[y][x] === 'H' || m.t[y][x] === 'O') m.t[y][x] = 'L';
        return !hit;
      });
      for (let x = sx0; x <= sx1; x++) m.t[sy][x] = 'H';
      const inX = sx0 + 4, outX = sx0 + 6;
      for (const dx of [inX, outX]) { m.t[sy][dx] = 'O'; m.warps.push({ x: dx, y: sy, to: st.id, tx: 2, ty: 2, dir: 'down' }); }
      m.lrtStations.push({ id: st.id, which, x0: sx0, x1: sx1 });
      doors.push(st.x);
      maps[st.id] = lrtRoom2(st.id, `${st.name} Station`, `r_lrt2_${which}`, ['voltaris', inX, sy + 1], which);
    }
    m.lrt.x0 = m.lrtStations[0].x0 + 1; m.lrt.x1 = m.lrtStations[m.lrtStations.length - 1].x1 - 1;
    maps.lrt_train = lrtRoom('lrt_train', 'Voltaris LRT', 'r_lrt_train', null, true);
    // the piers: every twelve squares on both pavements, clear of the stations' doors and the crossings
    m.lrtPiers = [];
    const pierAt = [];
    for (let x = m.lrt.x0 + 1; x <= m.lrt.x1 - 1; x += 12) pierAt.push(x);
    if (m.lrt.x1 - 1 - pierAt[pierAt.length - 1] > 4) pierAt.push(m.lrt.x1 - 1);   // (a pier under each end, too)
    for (const x of pierAt) {
      if (m.lrtStations.some((q) => x >= q.x0 - 1 && x <= q.x1 + 1)) continue;   // (none under a station)
      if (!m.lrtRows.every((y) => m.t[y][x] === 'L')) continue;
      m.lrtPiers.push(x);
      for (const y of m.lrtRows) { m.props = (m.props || []).filter((p) => !(p.x === x && p.y === y)); m.props.push({ x, y, k: 'lrtpier' }); if (m.block) m.block.add(y * m.w + x); }
    }
  }
  const TOWN_PLANS = [
    // Release 45: Voltaris's square (B1): the Poké Center, Pokémart, Tool Shop, the Voltage Dome, Sparkworks Gym and the
    // Training Center round a modern civic park; its lawns keep the Voltaris Labs' wild Pokémon
    { map: 'voltaris', zone: 'voltaris_labs', box: [2, 34, 33, 69], parkPad: 2, floor: 'L', path: 'L', lawn: 'G', tree: 'E', park: (m, cx, cy, rx, ry, inPark) => PARKS.voltaris(m, cx, cy, rx, ry, inPark) },
    // (release 48: on the Voltaris template, stretched west and north into the woods; Your House and the Lab move just west)
    { map: 'valley', zone: 'village', tpl: [93, 106, 33, 42], oldBox: [98, 112, 125, 147], floor: 'L', path: 'P', lawn: 'G', tree: 'E', park: PARKS.village,
      look: ['cobblestone', '#b3a892', 0.5], outGround: 'G', outTree: 'E', outDensity: 0.25 },
    // (release 48: the Voltaris template, narrowed and run south into the woods; its basalt wall; the road east kept)
    { map: 'emberfall', zone: 'cinderpeak', tpl: [4, 27, 33, 42], oldBox: [4, 27, 47, 57], wall: '4', floor: 'L', path: '9', lawn: '1', tree: 'E', park: PARKS.cinderpeak,
      look: ['brick_running_bond', '#5e463c', 0.55], outGround: '1', outTree: 'E', outDensity: 0.35, paths: [[37, 43, 47, 44, '9']],
      add: [TRAIN('training_ember', 'Cinderpeak Training Center')] },
    // (release 48: the Voltaris template as tall as the land between the sea and the docks allows)
    { map: 'azure', zone: 'azureport', tpl: [2, 81, 33, 17], oldBox: [2, 81, 37, 97], floor: 'L', path: 'd', lawn: 'G', tree: 'E', park: PARKS.azureport,
      look: ['ceramic_tiles', '#d9c9a6', 0.45], outGround: 'S', outTree: 'f', outDensity: 0.2, paths: [[35, 87, 37, 88, '6']],
      add: [TRAIN('training_azure', 'Azureport Training Center')], outsideOver: ['S', 'G', 'f'] },
    // (release 48: the Voltaris template, run north into the firs; the cable car station stays where it is)
    { map: 'frostveil', zone: 'snowcrest', tpl: [77, 98, 33, 42], oldBox: [70, 108, 113, 139], floor: 'L', path: 'P', lawn: 'G', tree: 'E', park: PARKS.snowcrest,
      look: ['marble', '#dfe7ef', 0.42], outGround: 'G', outTree: 'E', outDensity: 0.3, paths: [[70, 123, 76, 124, 'P'], [110, 123, 113, 124, 'P']],
      fixed: '^cablestation$', pull: '^(Rimehold Gym|Frostspire Arena)$', pullFloor: 'L', outsideOver: ['L', 'G', 'T', 'E', 'K'], awayBox: [118, 104, 150, 122],
      add: [TRAIN('training_frost', 'Snowcrest Training Center')] },
    // (release 48: the Voltaris template, narrowed and run north; the clock tower and the old houses there move close by)
    { map: 'duskmire', zone: 'murkhollow', tpl: [46, 45, 33, 42], oldBox: [40, 55, 84, 86], floor: 'L', path: 'P', lawn: 'G', tree: 'E', park: PARKS.murkhollow,
      look: ['basalt_flagstones', '#4a5040', 0.45], outGround: 'G', outTree: 'E', outDensity: 0.35, paths: [[40, 73, 45, 74, 'P'], [79, 70, 84, 71, 'P']],
      add: [TRAIN('training_mire', 'Murkhollow Training Center')] },
    // (release 48: the Voltaris template inside the city's ring road, as tall as the ring allows)
    { map: 'solstice', zone: 'sunspire', tpl: [72, 11, 33, 20], oldBox: [66, 11, 113, 30], floor: 'L', path: 'P', lawn: 'G', tree: 'E', park: PARKS.sunspire,
      look: ['terracotta_tiles', '#e6bd84', 0.35], outGround: 'S', outTree: 'f', outDensity: 0.18, paths: [[66, 20, 71, 21, 'P'], [105, 20, 113, 21, 'P']],
      add: [{ kind: 'gym_dune', name: 'Dunespire Gym', w: 9, h: 5, closed: true }, { kind: 'arena_dune', name: 'Mirage Arena', w: 13, h: 6, closed: true },
        TOOLS('tools_sun', 'Sunspire Poké Tools', ['Sand gets into everything. A Soft Sand Emblem keeps it working for you.', 'Ground and Rock Emblems sell best out here.']), TRAIN('training_sun', 'Sunspire Training Center')],
      outsideOver: ['S', 'G'] },
    // Release 47 (the owner, 27 Nov 2026: "The region 8 looks so messy right now. Its the square wasnt strategically planned
    // ... Move all the shop at the very edge and make sure there is a space to go into their front doors ... not clear
    // where is the walk path ... ONLY USE MODERN SOLID REALISTIC 3D DESIGNS AND PLACE THEM STRATEGICALLY"): Haloreach
    // laid out by hand, symmetrical about its north-south axis (the North Gate to the stair down to Region 7). The Gym and
    // the Arena in the top corners; the Training Center and the Tool Shop on the west edge, the Poké Center and the Mart on
    // the east edge, each door with open paving before it; four straight ways in (north, south, west and east, each
    // lined with star lamps) meeting round a lawn in the middle, the Statue Of Arceus at its heart, gardens either side,
    // benches facing it. East over the little bridge, the Halo Shrine's terrace: a clean paved court, the shrine at its
    // head, an avenue down from its steps, the four homes (now the approved white townhouses) in pairs either side.
    // (release 48, the owner: "fits all": Haloreach on the Voltaris template too, as tall as its island allows)
    { map: 'celestial', zone: 'haloreach', tpl: [64, 104, 33, 24], oldBox: [62, 104, 97, 127], floor: 'L', path: 'P', lawn: 'G', tree: 'E', park: PARKS.haloreach,
      look: ['ceramic_tiles', '#8f887c', 0.4], outGround: 'G', paths: [[62, 118, 63, 119, 'L'], [97, 118, 99, 119, 'L'], [97, 106, 97, 107, 'L']],
      prep: (m) => {
        for (let y = 95; y <= 117; y++) for (let x = 100; x <= 121; x++) if (m.t[y][x] !== 'Q') m.t[y][x] = 'L';   // the terrace: one clean paved court
        for (let x = 98; x <= 99; x++) for (const y of [106, 107]) m.t[y][x] = 'Q';
        for (const y of [118, 119]) { for (let x = 56; x <= 61; x++) m.t[y][x] = 'L'; for (let x = 98; x <= 99; x++) m.t[y][x] = 'L'; }   // the west and east ways in, paved to their bridges
        if (m.props) m.props = m.props.filter((pp) => { const on = pp.x >= 100 && pp.x <= 122 && pp.y >= 95 && pp.y <= 117; if (on && m.block) m.block.delete(pp.y * m.w + pp.x); return !on; });
        const sh = m.monuments.find((o) => o.k === 'parthenon' && o.x === 84 && o.y === 104);
        if (sh) { if (m.block) for (let j = sh.y; j < sh.y + sh.h; j++) for (let i = sh.x; i < sh.x + sh.w; i++) m.block.delete(j * m.w + i); sh.x = 105; sh.y = 96; if (m.block) for (let j = sh.y; j < sh.y + sh.h; j++) for (let i = sh.x; i < sh.x + sh.w; i++) m.block.add(j * m.w + i); }
      },
      add: [{ kind: 'gym_halo', name: 'Skyhalo Gym', w: 9, h: 5, closed: true }, { kind: 'arena_halo', name: 'Cloudtop Arena', w: 13, h: 6, closed: true },
        TOOLS('tools_halo', 'Haloreach Poké Tools', ['Up here the wind takes everything. A Feather Emblem rides it instead.', 'Fairy and Flying Emblems sell best in the Highlands.']), TRAIN('training_halo', 'Haloreach Training Center')],
      awayAt: [[102, 109], [106, 109], [112, 109], [116, 109]],
    },

  ];

  function build() {
    const maps = { valley: valley(), cave: cave(), training: training(), emberfall: emberfall(), obsidian: obsidian(), azure: azure(), frostveil: frostveil(), rimefang: rimefang(), duskmire: duskmire(), mirebarrow: mirebarrow(), voltaris: voltaris(), underline: underline() };
    cityRoad(maps.duskmire);
    marshRoad(maps.frostveil);
    frostbitePass(maps.emberfall);
    secretPlaces(maps);
    districts(maps);
    maps.rocket_keep = rocketKeep(['valley', 9, 145]);
    maps.genesis_lab = genesisLab(['voltaris', 24, 11]); // release 23a
    maps.training_volt = trainingVolt(['voltaris', 29, 53]); // release 24c (release 45: in the square)
    maps.solstice = solstice(); maps.solstice_ruins = solsticeRuins(); // release 26b: Region 7
    maps.moon_pyramid = moonPyramid(['solstice', 78, 73]); maps.star_pyramid = starPyramid(['solstice', 122, 73]); maps.buried_city = buriedCity(['solstice', 37, 82]); // release 29c
    maps.celestial = celestial(); // release 26c: Region 8
    maps.sky_palace = skyPalace(['celestial', 104, 57]); maps.seraph_halls = seraphHalls(['celestial', 132, 111]); // release 29c
    // Release 20e: the cable car's two stations, inside.
    maps.cable_snowcrest = cableStation('cable_snowcrest', 'Snowcrest Cable Car Station', ['frostveil', 105, 114], 'Aurora Summit');
    maps.cable_summit = cableStation('cable_summit', 'Aurora Summit Station', ['frostveil', 98, 24], 'Snowcrest Town');
    gateways(maps);
    for (const spec of TOWN_PLANS) organize(maps, spec);   // release 39: the town squares, organized
    lrtLine(maps);             // release 40: the Voltaris LRT, its three stations and the train
    cityRows(maps.voltaris);   // release 40: Voltaris City's towers side by side along its streets
    denseCity(maps.voltaris);
    cleanGround(maps.voltaris);   // release 45: grass and paving in clean lines
    // Release 46 (the owner: "The square / B1: add realistic walls around it except the entrances; add stacks of trees
    // around the edges that look empty; remove the brick walkway on the left side"): the square walled in a low city wall
    // with its four ways in (from the north street, the east avenue, and two from the main street's side) left open; a
    // band of trees inside its west and south edges; the strip of paving down its west side lawn instead
    if (maps.voltaris) {   // release 46: the pier (D4) is the pier's alone: the beach strip's shops there come down
      const v = maps.voltaris;
      v.buildings = v.buildings.filter((b) => { const inD4 = b.x >= 116 && b.x <= 155 && b.y >= 122 && !/^warehouse$/.test(b.kind); if (inD4) for (let y = b.y; y < b.y + b.h; y++) for (let x = b.x; x < b.x + b.w; x++) v.t[y][x] = y >= 134 && x >= 134 ? 'W' : 'L'; return !inD4; });
    }
    if (maps.voltaris) {   // release 46 (the owner: "Shibuya Crossing: make the B2 and B3 secondary crossing a Shibuya-inspired area.
      // Remove some buildings near that crossing to give more space ... buildings around and stacks of buildings in the
      // background, with lots of different working screens"): where the side street meets the middle avenue, the buildings
      // round it come down to a wide plaza; the junction is widened into a scramble crossing (static/wild.js draws its
      // stripes, straight across and both ways diagonally); every building facing it carries big screens; crowds wait.
      const v = maps.voltaris, X0 = 66, X1 = 83, Y0 = 47, Y1 = 62, CX0 = 71, CX1 = 78, CY0 = 51, CY1 = 58;
      v.buildings = v.buildings.filter((b) => {
        const hit = b.x <= X1 && b.x + b.w - 1 >= X0 && b.y <= Y1 && b.y + b.h - 1 >= Y0 && !b.house && !v.warps.some((w) => w.x === b.door[0] && w.y === b.door[1]);
        if (hit) for (let y = b.y; y < b.y + b.h; y++) for (let x = b.x; x < b.x + b.w; x++) v.t[y][x] = 'L';
        return !hit;
      });
      for (let y = Y0; y <= Y1; y++) for (let x = X0; x <= X1; x++) if (!'AJ'.includes(v.t[y][x])) v.t[y][x] = 'L';
      if (v.props) v.props = v.props.filter((pp) => { const hit = pp.x >= X0 && pp.x <= X1 && pp.y >= Y0 && pp.y <= Y1 && pp.k !== 'lrtpier'; if (hit && v.block) v.block.delete(pp.y * v.w + pp.x); return !hit; });
      v.monuments = (v.monuments || []).filter((mo) => !(mo.x <= X1 && mo.x + (mo.w || 1) - 1 >= X0 && mo.y >= Y0 && mo.y <= Y1));
      for (let y = CY0; y <= CY1; y++) for (let x = CX0; x <= CX1; x++) v.t[y][x] = 'A';   // the scramble: the junction widened
      v.scramble = [CX0, CY0, CX1, CY1]; v.shibPlaza = [X0, Y0, X1, Y1];   // (its own paving: static/wild.js)
      for (const b of v.buildings) {   // the screens on everything round it
        const near = b.x <= X1 + 6 && b.x + b.w - 1 >= X0 - 6 && b.y <= Y1 + 6 && b.y + b.h - 1 >= Y0 - 8;
        const tall = (b.hT || b.h) >= 8 && !/^(mall|mallx|turbine|warehouse|apartment)/.test(b.kind || '');
        if (near && tall && b.w >= 4 && !b.house && !(b.kind || '').startsWith('lrt')) { b.screen = b.screen || 1 + ((b.x * 7 + b.y) % 6); b.shib = true; b.hT = b.hT || b.h; }
      }
      const crowd = [['villager1', 'down'], ['shopper2', 'right'], ['officeworker', 'down'], ['trainerf', 'left'], ['skater', 'down'], ['marina', 'right'], ['jogger', 'up'], ['hiker', 'left'], ['villager2', 'down'], ['elder', 'right'], ['shopper1', 'up'], ['trainerm', 'left']];
      let ci = 0;
      for (const [cx, cy] of [[CX0 - 2, CY0 - 2], [CX1 + 1, CY0 - 2], [CX0 - 2, CY1 + 1], [CX1 + 1, CY1 + 1]]) for (let k = 0; k < 3; k++) {
        const x = cx + (k % 2), y = cy + Math.floor(k / 2); if (v.t[y][x] !== 'L' || v.npcs.some((n) => n.x === x && n.y === y)) continue;
        const [look, dir] = crowd[ci % crowd.length]; v.npcs.push({ id: `shib${ci++}`, x, y, look, dir, lines: [['Waiting for the lights. Then everyone goes at once!', 'The busiest crossing in Voltaris.', 'I always get lost here. Which way is the station?', 'Look at all the screens!'][ci % 4]] });
      }
      v.decor = v.decor || [];
      for (const [key, x, y] of [['p_statue', CX0 - 3, CY1 + 3], ['p_traffic_light', CX0 - 1, CY0 - 1], ['p_traffic_light', CX1 + 1, CY0 - 1], ['p_traffic_light', CX0 - 1, CY1 + 1], ['p_traffic_light', CX1 + 1, CY1 + 1]]) if (v.t[y][x] === 'L') { v.decor.push({ key, x, y, s: 1 }); v.block.add(y * v.w + x); }
    }
    if (maps.voltaris) {   // release 46 (the owner: "Lower A2 ... looks empty and quiet. Specially behind those small shops. Add groups
      // of people in the area and something else that could make this area look interesting and lively")
      const v = maps.voltaris, open = (x, y) => v.t[y] && v.t[y][x] === 'L' && !(v.block && v.block.has(y * v.w + x)) && !v.npcs.some((n) => n.x === x && n.y === y) && !v.warps.some((w) => w.x === x && w.y === y);
      const groups = [
        [40, 30, [['villager1', 'right', 'Lunch break! The cafés on this street are the best in town.'], ['shopper2', 'left', 'Did you see the new screen on the hotel? Huge!']]],
        [49, 22, [['officeworker', 'right', 'Five minutes and then back to the office...'], ['trainerf', 'left', 'My Pikachu loves the smell of the bakery.'], ['skater', 'up', 'Race you to the corner!']]],
        [58, 30, [['marina', 'right', 'Shopping day! Three bags already.'], ['villager2', 'left', 'Tell me where you got those shoes.']]],
        [66, 22, [['hiker', 'down', 'First time in the big city. So many people!'], ['jogger', 'left', 'Morning run along the side streets.']]],
        [70, 30, [['elder', 'right', 'I have walked this street for forty years. Never this busy.'], ['snowkid', 'left', 'Grandpa, can we get ice cream?']]],
      ];
      let gi = 0;
      for (const [x0, y, members] of groups) members.forEach(([look, dir, line], k) => { const x = x0 + k; if (open(x, y)) v.npcs.push({ id: `a2crowd${gi++}`, x, y, look, dir, lines: [line] }); });
      if (open(54, 30)) v.npcs.push({ id: 'a2busker', x: 54, y: 30, look: 'vendor2', dir: 'down', lines: ['♪ Spare a coin for a song? This one is about the Voltaris LRT. ♪'] });
      v.decor = v.decor || [];
      for (const [key, x, y, sc] of [['p_parasol_table', 44, 30, 0.9], ['p_parasol_table', 46, 22, 0.9], ['p_parasol_table', 62, 30, 0.9], ['p_bicycle_rack', 52, 22, 0.9], ['p_bicycle_rack', 68, 30, 0.9], ['p_r6_ev_charger', 72, 22, 0.9], ['p_vending_machine', 39, 22, 0.8], ['p_r6_neon_totem', 60, 22, 0.8]]) {
        if (!open(x, y)) continue; v.decor.push({ key, x, y, s: sc }); v.block.add(y * v.w + x);
      }
    }
    if (maps.voltaris) {   // release 46 (the owner: "A1 ... replace the brick pathway on the left side with lush stack of trees mixed
      // with sakura trees. Do the same on the topmost part which stretches to the A2 block")
      const v = maps.voltaris, r3 = rand(4633);
      v.treeKind = v.treeKind || new Map();
      const lush = (x, y) => { if (!v.t[y] || !'LG'.includes(v.t[y][x])) return; if (v.warps.some((w) => w.x === x && w.y === y)) return; const k = r3(); v.t[y][x] = k < 0.35 ? 'y' : 'E'; if (v.t[y][x] === 'E') v.treeKind.set(y * v.w + x, { kind: ['oak', 'broadleaf', 'cypress', 'oak', 'birch'][Math.floor(r3() * 5)], scale: 0.85 + r3() * 0.35 }); };
      for (let y = 0; y <= 31; y++) for (const x of [0, 1]) lush(x, y);
      for (let x = 0; x <= 73; x++) for (const y of [0, 1]) lush(x, y);
    }
    if (maps.voltaris) {
      const v = maps.voltaris, W2 = (x, y) => { if (v.t[y] && !'HOW'.includes(v.t[y][x])) v.t[y][x] = 'X'; };
      for (let y = 69; y <= 74; y++) for (let x = 2; x <= 32; x++) if ('LHOG='.includes(v.t[y][x])) v.t[y][x] = 'G';   // grass where the subway stood, along the bottom
      for (let y = 35; y <= 68; y++) for (const x of [2, 3]) if (v.t[y][x] === 'L') v.t[y][x] = 'G';                       // the west strip: lawn
      const gates = { n: [15, 18], e: [50, 53], s: [12, 15] };
      for (let x = 2; x <= 32; x++) if (!(x >= gates.n[0] && x <= gates.n[1])) W2(x, 34);                                  // north wall
      for (let y = 35; y <= 74; y++) if (!(y >= gates.e[0] && y <= gates.e[1])) W2(33, y);                                 // east wall (the avenue)
      for (let y = 35; y <= 74; y++) W2(1, y);                                                                             // west wall
      for (let x = 2; x <= 32; x++) if (!(x >= gates.s[0] && x <= gates.s[1]) && !(x >= 22 && x <= 25)) W2(x, 75);        // south wall, two ways out
      v.fenceStyle = ((old) => (x, y) => (x <= 33 && y >= 34 && y <= 75 ? 'marble' : old ? old(x, y) : null))(v.fenceStyle);
      const r2 = rand(4612);
      for (let y = 35; y <= 74; y++) for (let x = 2; x <= 32; x++) {   // trees in a thick band along the empty edges (west and south)
        const c = v.t[y][x]; if (c !== 'G' && c !== 'L') continue;
        const edge = x <= 4 || y >= 70; if (!edge) continue;
        const nearDoor = v.buildings.some((b) => b.door[0] >= 0 && Math.abs(b.door[0] - x) <= 2 && y - b.door[1] >= 0 && y - b.door[1] <= 3);
        if (nearDoor || (x >= 11 && x <= 16 && y >= 70) || (x >= 21 && x <= 26 && y >= 70)) continue;   // the ways to the south gates stay open
        if (r2() < 0.62) v.t[y][x] = 'E'; else if (c === 'L') v.t[y][x] = 'G';
      }
      for (let x = 12; x <= 15; x++) for (let y = 70; y <= 74; y++) v.t[y][x] = 'L';   // the walks out through the south gates
      for (let x = 22; x <= 25; x++) for (let y = 70; y <= 74; y++) v.t[y][x] = 'L';
    }
    cityTerrace(maps.voltaris);   // release 45: the north half a storey up, its wall, steps and ramps
    cityHill(maps.voltaris);      // release 46: C1, the terraced hillside forest, running on into D1
    if (maps.voltaris) {   // release 48: every pavement beside a road keeps a free lane: where both its rows are taken, the kerbside thing goes
      const v = maps.voltaris, W = v.w, K = (x, y) => y * W + x, at = (x, y) => (v.t[y] ? v.t[y][x] : undefined), road = (x, y) => 'AJ'.includes(at(x, y) || '-');
      const taken = (x, y) => v.block.has(K(x, y)), pave = (x, y) => at(x, y) === 'L';
      const free = (x, y) => {
        v.props = (v.props || []).filter((pp) => { const hit = pp.x === x && pp.y === y && pp.k !== 'tlight' && pp.k !== 'lrtpier' && pp.k !== 'busstop'; if (hit) v.block.delete(K(x, y)); return !hit; });
        v.decor = (v.decor || []).filter((d) => { const hit = d.x === x && d.y === y && !/^x_/.test(d.key); if (hit) v.block.delete(K(x, y)); return !hit; });
        v.monuments = (v.monuments || []).filter((mo) => { const hit = mo.k === 'citybed' && mo.y === y && x >= mo.x && x < mo.x + (mo.w || 1); if (hit) for (let k = 0; k < (mo.w || 1); k++) v.block.delete(K(mo.x + k, mo.y)); return !hit; });
      };
      const Y = v.terrace ? v.terrace.y : -1;
      for (let y = 0; y < v.h; y++) for (let x = 0; x < W; x++) {
        if (!road(x, y)) continue;
        for (const [nx, ny] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const x1 = x + nx, y1 = y + ny, x2 = x + 2 * nx, y2 = y + 2 * ny;
          if (!pave(x1, y1) || y1 === Y || y2 === Y) continue;
          if (taken(x1, y1) && (!pave(x2, y2) || taken(x2, y2))) free(x1, y1);
        }
      }
    }
    if (maps.voltaris) {   // release 48: the owner's city list of 28 Nov 2026 (Shibuya, C4's promenade, the subway, the beachfront, people)
      const v = maps.voltaris, W = v.w, K = (x, y) => y * W + x, at = (x, y) => (v.t[y] ? v.t[y][x] : undefined);
      const take = (x, y) => { const i = v.buildings.findIndex((b) => b.x === x && b.y === y); if (i < 0) return null; const b = v.buildings.splice(i, 1)[0]; for (let yy = b.y; yy < b.y + b.h; yy++) for (let xx = b.x; xx < b.x + b.w; xx++) if ('HO'.includes(at(xx, yy))) v.t[yy][xx] = 'L'; return b; };
      const clearAt = (x0, y0, x1, y1) => {
        v.props = (v.props || []).filter((pp) => { const hit = pp.x >= x0 && pp.x <= x1 && pp.y >= y0 && pp.y <= y1 && pp.k !== 'tlight'; if (hit) v.block.delete(K(pp.x, pp.y)); return !hit; });
        v.monuments = (v.monuments || []).filter((mo) => { const hit = mo.k === 'citybed' && mo.x <= x1 && mo.x + (mo.w || 1) - 1 >= x0 && mo.y >= y0 && mo.y <= y1; if (hit) for (let k = 0; k < (mo.w || 1); k++) v.block.delete(K(mo.x + k, mo.y)); return !hit; });
        v.decor = (v.decor || []).filter((d) => { const hit = d.x >= x0 && d.x <= x1 && d.y >= y0 && d.y <= y1; if (hit) v.block.delete(K(d.x, d.y)); return !hit; });
      };
      const put = (b) => { for (let yy = b.y; yy < b.y + b.h; yy++) for (let xx = b.x; xx < b.x + b.w; xx++) { v.t[yy][xx] = 'H'; v.block.delete(K(xx, yy)); } if (b.door[0] >= 0) v.t[b.door[1]][b.door[0]] = 'O'; v.buildings.push(b); return b; };
      v.decor = v.decor || []; v.strollers = v.strollers || [];
      const deco = (key, x, y, s = 1) => { if (!at(x, y) || !'LSG'.includes(at(x, y)) || v.block.has(K(x, y))) return; v.decor.push({ key, x, y, s }); v.block.add(K(x, y)); };
      const prop = (k, x, y, o = {}) => { if (!at(x, y) || !'LSG'.includes(at(x, y)) || v.block.has(K(x, y))) return; v.props.push(Object.assign({ x, y, k }, o)); v.block.add(K(x, y)); };
      // ---- Shibuya (the owner: "Add a subway entrance to where one of the grill shop is located - remove the other one. The burger
      // behind them - replace them with taller modern establishment with working japanese screens as well. The gear shop - replace
      // it with similar tall building as next to it. This building shows the biggest screen showing pokemon anime characters")
      for (const [x, y] of [[46, 58], [46, 60], [50, 58], [51, 60], [53, 58]]) take(x, y);
      clearAt(46, 58, 56, 62);
      put({ kind: 'office', name: '', x: 46, y: 58, w: 4, h: 5, door: [-1, -1], design: 'office_glass_v3', dense: true, hT: 9, screen: 4, shib: true, jp: true });
      put({ kind: 'subway', name: 'Subway Station', x: 50, y: 58, w: 3, h: 2, door: [51, 59], design: 'subway' });
      v.warps.push({ x: 51, y: 59, to: 'underline', tx: 5, ty: 4, dir: 'down' });
      const gear = v.buildings.find((b) => b.x === 53 && b.y === 64);
      if (gear) Object.assign(gear, { kind: 'office', design: 'office_glass_v1', hT: 9, screen: 2, shib: true, anime: true });
      // ---- C4 (the owner: "Remove the building block obstructing the long passable area in C4 and transform it into a pedestrian-
      // friendly walkway inspired by California streets. Add modern buildings with integrated cafés and storefronts facing the
      // walkway ... do not add separate small shops or standalone kiosks ... Flooring would the be the similar to the pier/port
      // bricks"): the band across the block's middle (rows 107-111) opened from the avenue to the beach; on its north side the
      // approved homes-over-shops (café, bakery, florist on the ground floor), facing it; palms in planters, café tables,
      // lamps and benches along its edges, the middle kept clear
      const PY0 = 107, PY1 = 111;
      const subOld = v.buildings.find((b) => b.kind === 'subway' && b.x === 138 && b.y === 108);
      if (subOld) { v.warps = v.warps.filter((w) => !(w.x === subOld.door[0] && w.y === subOld.door[1])); take(138, 108); }
      for (const b of [...v.buildings]) {
        if (b.x > 155 || b.x + b.w - 1 < 116 || b.y > PY1 || b.y + b.h - 1 < PY0) continue;
        if (b.y + b.h - 1 > PY1 && b.h > 5) { for (let yy = b.y; yy <= PY1; yy++) for (let xx = b.x; xx < b.x + b.w; xx++) v.t[yy][xx] = 'L'; const nh = b.y + b.h - (PY1 + 1); b.y = PY1 + 1; b.h = nh; continue; }   // (the Seaport Tower, the Wharf Lofts: on their front rows now)
        take(b.x, b.y);
      }
      for (let y = PY0; y <= PY1; y++) for (let x = 116; x <= 155; x++) if (!'AJ'.includes(at(x, y))) v.t[y][x] = 'L';
      clearAt(116, PY0, 155, PY1);
      const north = v.buildings.filter((b) => b.y + b.h - 1 === PY0 - 1 && b.x >= 116 && b.x + b.w - 1 <= 149);
      for (const b of north) take(b.x, b.y);
      let x = 118; const SF = [['condo_cafe', 6], ['condo_bakery', 5], ['condo_flowers', 6], ['condo_cafe', 5], ['condo_bakery', 5], ['condo_flowers', 5]];
      SF.forEach(([d, w]) => { put({ kind: 'condo', name: '', x, y: PY0 - 4, w, h: 4, door: [-1, -1], design: d + '_v3', dense: true, hT: 10 }); x += w; });   // (the block's one pastel)
      for (let i = 0, xx = 119; xx <= 148; i++, xx += 3) if (i % 3 !== 2) prop('parasol', xx, PY0, { c: (i * 2) % 5 });   // café tables before the storefronts, now and then a gap
      for (let xx = 119; xx <= 153; xx += 5) { deco(['t_coconut_palm_0', 't_date_palm_1', 't_coconut_palm_2'][xx % 3], xx, PY1, 0.95); deco('p_classic_lamp_post', xx + 2, PY1, 0.9); }   // palms in planters and lamps along its south edge
      for (const xx of [124, 136, 146]) deco('p_park_bench', xx, PY1, 0.9);
      // ---- the Underline's entrance, now in the elevated road's wall beside the Bayfront station stairs, on the beach side (the
      // owner: "The subwaye entrace there - relocate on the elevated road in front of the beach. Stick it on the elevated wall
      // itself beside the stairs")
      const ss = v.buildings.find((b) => b.x === 145 && b.y === 80); if (ss) take(145, 80);
      for (let xx = 145; xx <= 149; xx++) v.block.add(K(xx, 80));
      const PX = 145; v.block.delete(K(PX, 80)); v.t[80][PX] = 'L';
      v.warps.push({ x: PX, y: 80, to: 'underline', tx: 55, ty: 4, dir: 'up' });
      if (v.terrace) v.terrace.portal = PX;
      const u = maps.underline;
      if (u) for (const w of u.warps) { if (w.x === 5 || w.x === 6) { w.tx = 51; w.ty = 60; } else if (w.x === 55 || w.x === 56) { w.tx = PX; w.ty = 81; } }
      // ---- the beachfront (the owner: "Strategically rearrange beachfront buildings into organized, vertical formations ...
      // buildings at the back should barely visible so it wont look like theres still a gap. Add dedicated walking spaces
      // along the sides of building areas. Decorate the front of beachfront buildings with tables, umbrellas, beachside
      // storefront details, and NPCs naturally walking around - dont touch the beach area"): in each block the beach
      // buildings stand in one column, wall to wall from the block's top to its foot (x 150-153), the ones behind showing
      // only above the ones in front; a walk on each side of them (x 149, x 154-155); café tables, umbrellas and boards on
      // the beach side
      const BEACH = ['resort', 'cafe2', 'seafood', 'beachshop', 'icecream', 'conv', 'condo'];
      for (const [y0, y1] of [[2, 30], [43, 73], [80, 106], [112, 117]]) {
        const old = v.buildings.filter((b) => b.x + b.w - 1 >= 149 && b.x <= 155 && b.y >= y0 && b.y + b.h - 1 <= y1 && b.kind !== 'lifeguard' && b.w <= 6);
        for (const b of old) take(b.x, b.y);
        clearAt(149, y0, 155, y1);
        for (let y = y0; y <= y1; y++) for (let xx = 149; xx <= 155; xx++) if (!'AJ'.includes(at(xx, y))) v.t[y][xx] = 'L';
        let y = y0, i = 0; const rows = y1 - y0 + 1;
        const list = old.length ? old : [];
        while (y <= y1 - 1) {
          const src = list[i] || { kind: BEACH[(i + y0) % BEACH.length], name: '' }, kind = src.kind === 'office' || src.kind === 'shop2' ? BEACH[(i + 2) % BEACH.length] : src.kind;
          // (each one as deep as its picture is tall, so the one behind shows just above it and no gap shows between them)
          let h = /^(cafe2|seafood|beachshop|icecream|conv)$/.test(kind) ? 2 : kind === 'resort' || kind === 'condo' ? 4 : 3;
          if (y + h - 1 > y1) h = y1 - y + 1;
          if (h < 2) break;
          put({ kind, name: src.name || '', x: 150, y, w: 4, h, door: [-1, -1], design: src.design && !/^(office|sky|store_grill|stall)/.test(src.design) ? src.design : undefined, tint: src.tint, shop: src.shop });
          y += h; i++;
        }
        void rows;
        for (let yy = y0 + 1; yy <= y1; yy += 3) { if (yy % 2) prop('parasol', 154, yy, { c: yy % 5 }); else prop('umbrella', 154, yy, { c: (yy + 1) % 5 }); }
        prop('surfboard', 154, y0 + 2, { c: y0 % 4 });
      }
      // ---- people (the owner: "Add more npcs in the beach and in other places that are expected to have more npcs"): people
      // strolling to and fro along the promenade, the beachfront walk, the beach and the Shibuya plaza; more on the sand
      const LOOKS = ['villager1', 'shopper2', 'officeworker', 'trainerf', 'skater', 'marina', 'jogger', 'hiker', 'villager2', 'elder', 'shopper1', 'trainerm', 'scientist'];
      const stroll = (look, pts, speed, off) => v.strollers.push({ look, pts, speed, off });
      [[PY0 + 1, 118, 153], [PY0 + 2, 153, 118], [PY0 + 3, 120, 150]].forEach(([yy, a, b], i) => { for (let k = 0; k < 3; k++) stroll(LOOKS[(i * 3 + k) % LOOKS.length], [[a, yy], [b, yy]], 1.1 + k * 0.25, k * 7000 + i * 2500); });
      [[3, 29], [36, 73], [79, 117], [123, 147]].forEach(([a, b], k) => { stroll(LOOKS[(k + 4) % LOOKS.length], [[155, a], [155, b]], 1.0 + (k % 3) * 0.3, k * 3100); stroll(LOOKS[(k + 9) % LOOKS.length], [[155, b], [155, a]], 1.25, k * 5300); });
      [[4, 28], [45, 72], [82, 105]].forEach(([a, b], k) => stroll(LOOKS[(k + 7) % LOOKS.length], [[149, a], [149, b]], 0.9 + (k % 2) * 0.4, k * 4100));
      for (let k = 0; k < 8; k++) { const sx = 161 + (k % 4) * 2; stroll(LOOKS[(k + 1) % LOOKS.length], [[sx, 6 + k * 17], [sx, 16 + k * 17]], 0.8 + (k % 3) * 0.2, k * 2700); }
      for (const [a, b, yy] of [[66, 83, 47], [83, 66, 62], [66, 66, 50]]) stroll(LOOKS[(a + yy) % LOOKS.length], a === b ? [[a, 47], [a, 62]] : [[a, yy], [b, yy]], 1.2, a * 311);
      const BEACHERS = [['marina', 163, 12, 'down', 'The water is perfect today!'], ['skater', 165, 30, 'left', 'Waiting for the next big wave.'], ['trainerf', 162, 47, 'right', 'My Wingull keeps stealing my snacks.'], ['villager2', 166, 64, 'down', 'Best beach in all eight regions.'],
        ['jogger', 163, 82, 'up', 'Ten laps of the beach every morning.'], ['elder', 165, 101, 'left', 'I have watched this tide for sixty years.'], ['shopper2', 162, 118, 'down', 'Sunscreen first, then ice cream.'], ['trainerm', 166, 136, 'left', 'Water Pokémon love the shallows here.']];
      BEACHERS.forEach(([look, bx, by, dir, line], i) => { for (let d = 0; d < 4; d++) { const xx = bx + d; if (at(xx, by) === 'S' && !v.block.has(K(xx, by)) && !v.npcs.some((n) => n.x === xx && n.y === by)) { v.npcs.push({ id: `beach48_${i}`, x: xx, y: by, look, dir, lines: [line] }); break; } } });
    }
    if (maps.voltaris) {   // release 48: nothing standing where a park walk meets the street (the bed at the gardens' way in from C2)
      const v = maps.voltaris, ends = [];
      for (let x = 36; x <= 113; x++) for (const y of [120, 121, 122]) if (v.t[y] && 'LP'.includes(v.t[y][x]) && v.z[y] && /circuit_park/.test(v.z[y][x] || '')) ends.push([x, y]);
      const near = (x, y) => ends.some(([ex, ey]) => Math.abs(ex - x) <= 1 && ey - y >= 0 && ey - y <= 4);
      if (v.props) v.props = v.props.filter((pp) => { const drop = pp.k !== 'tlight' && pp.k !== 'lamp' && near(pp.x, pp.y); if (drop) v.block.delete(pp.y * v.w + pp.x); return !drop; });
      v.monuments = (v.monuments || []).filter((mo) => { const drop = mo.k === 'citybed' && [...Array(mo.w || 1).keys()].some((k) => near(mo.x + k, mo.y)); if (drop) for (let k = 0; k < (mo.w || 1); k++) v.block.delete(mo.y * v.w + mo.x + k); return !drop; });
    }
    if (maps.voltaris) maps.voltaris.plaza = [2, 34, 33, 75];   // release 45: the square's own paving  // release 45: and its downtown blocks filled wall to wall, as a real city (not yet approved: off)
    // Each map's tiles of wild Pokémon remember which area they belong to.
    for (const m of Object.values(maps)) {
      m.walk = m.block ? (x, y) => inb(m, x, y) && WALK.has(m.t[y][x]) && !m.block.has(y * m.w + x) : (x, y) => inb(m, x, y) && WALK.has(m.t[y][x]); // release 25b: street furniture blocks its tile
      // In a cave, wild Pokémon hide only in gravel patches (a third of the floor, in 3×3 blocks; the owner, 21 Nov
      // 2026: the cave was "packed").
      const patch = (x, y) => { const h = Math.imul(Math.floor(x / 3) + 7, 73856093) ^ Math.imul(Math.floor(y / 3) + 3, 19349663); return ((h >>> 0) % 3) === 0; };
      // Plain grass outside Pinewood counts too (the owner, 21 Nov 2026), a third as often as tall grass (the game).
      const towns = new Set(['village', 'cinderpeak', 'azureport', 'snowcrest', 'hoshiyuki', 'murkhollow', 'voltaris', 'sunspire', 'haloreach']);
      // Sand on the Azure Coast counts too (the owner, 22 Nov 2026: "Sand and near water should also be a spawn point").
      const plainGround = m.id === 'emberfall' ? '1' : m.id === 'azure' || m.id === 'frostveil' || m.id === 'duskmire' || m.id === 'voltaris' || m.id === 'solstice' || m.id === 'celestial' ? 'GFS' : 'GF'; // the tundra's ice too (release 20a)
      // Roads and walkways too, rarely (release 16a: "make them spawnable as well but lower chance"), outside towns and
      // never in a house's yard or its path.
      const yards = new Set();
      for (const hs of m.houses || []) { hs.yard.forEach(([x, y]) => yards.add(`${x},${y}`)); for (let y = hs.door[1] + 1; y <= hs.gate[1]; y++) yards.add(`${hs.door[0]},${y}`); }
      m.wild = (x, y) => inb(m, x, y) && !yards.has(`${x},${y}`) && (WILD.has(m.t[y][x]) || (!m.dark && !m.hall && (plainGround.includes(m.t[y][x]) || ROAD.has(m.t[y][x])) && m.z[y][x] && !towns.has(m.z[y][x]))) && (!m.dark || patch(x, y)) ? m.z[y][x] : '';
      // Which kind of ground a tile is (release 16a; the owner's biomes): water's edge (water, reeds, the reef, hot
      // springs within a step), cave and fire and rock (inside caves; beside lava, spires, boulders, rock faces), forest
      // (the forest places; beside trees and palms), roads and walkways, and grass for the rest (tall grass, short grass,
      // scorched grass, sand dunes, ash). Each brings only its own types.
      const near = (x, y, set, r = 1) => { for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) { if (!i && !j) continue; const c = inb(m, x + i, y + j) && m.t[y + j][x + i]; if (c && set.includes(c)) return true; } return false; };
      const FOREST_ZONES = new Set(['forest', 'glade', 'orchard', 'charred_woods', 'palm_jungle', 'shiverwood', 'witherwood', 'drowned_grove']);
      m.biome = (x, y) => {
        if (!inb(m, x, y) || m.keep || m.hall) return ''; // the keep's Pokémon are its own (release 19k), the halls' too (release 29c)
        const c = m.t[y][x];
        if (m.dark) return 'cave';
        if ('Ra5I'.includes(c) || near(x, y, 'Wa5I')) return 'water';
        if (near(x, y, m.id === 'emberfall' ? '3^K~M4%' : '^KM')) return 'cave';
        if (FOREST_ZONES.has(m.z[y][x]) || near(x, y, 'Ef')) return 'forest';
        if (ROAD.has(c)) return 'road';
        return 'grass';
      };
      m.area = (x, y) => (inb(m, x, y) ? m.z[y][x] : '');
    }
    return maps;
  }

  // Release 23e: the story's pieces placed in the world (data/wild_story.json, placed by tools/story_build.mjs): an Echo
  // Stone stands as a rock, an inscription as a sign.
  function applyStory(maps, story) {
    if (!story || !story.fragments) return;
    for (const [id, f] of Object.entries(story.fragments)) {
      const m = f.map && maps[f.map];
      if (!m || !inb(m, f.x, f.y) || m.signs.some((s) => s.lore === id)) continue;
      m.t[f.y][f.x] = f.kind === 'echo' ? 'K' : 'Y';
      m.signs.push({ x: f.x, y: f.y, text: f.title, lore: id, echo: f.kind === 'echo' });
    }
  }

  root.WAMap = { build, applyStory, WALK, WILD, ROAD, VALLEY_SHIFT, COAST_SHIFT };
})(typeof window !== 'undefined' ? window : globalThis);
