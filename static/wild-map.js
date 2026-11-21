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
  const WALK = new Set(['G', 'T', 'F', 'P', 'L', 'S', 'R', 'Q', 'O', 'N', 'g', 'C', 'D', 'U', 'V', 'w', 'm', 'e', 'r', 'A', 'J', 'd', '1', '2', '6', '7', '9', 'a']);
  const WILD = new Set(['T', 'R', 'C', 'D', '2', '7', 'a']);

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
    m.warps.push({ x: 5, y: 0, to: 'azure', tx: 19, ty: 2, dir: 'down' }, { x: 6, y: 0, to: 'azure', tx: 20, ty: 2, dir: 'down' });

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
    npc('gateguard', 94, 46, 'jenny', 'left', ['This is the Sakura Town gate. The road leads on to Voltaris City.', 'Voltaris City is still being built. Come back later!']);
    npc('gateguard2', 94, 47, 'hiker', 'left', ['Hard hats only past this point! Voltaris City opens soon.']);
    return m;
  }

  // ------------------------------------------------------------------ Region 2: Emberfall Highlands (release 12a)
  // The owner (21 Nov 2026): volcanoes, lava streams, rocky mountains, hot springs and caves; Fire, Rock, Ground and
  // Fighting Pokémon. Five places: Cinderpeak Town (the main town: Poké Center, Pokémart, a market, homes), Emberfall
  // Village (a mountain village with hot springs and wooden houses), Magma Pass (lava streams and rock), Obsidian
  // Cavern (its own map, crystals) and Solstice Crater (the volcano, where Entei is sometimes seen).
  // Tiles: 1 ash ground, 2 scorched grass (wild), 3 lava, 4 basalt rock, 5 hot spring, 6 boardwalk, 9 cracked-stone path.
  function emberfall() {
    const m = grid(80, 64, '4');
    m.id = 'emberfall'; m.name = 'Emberfall Highlands';
    const building = (x, y, w, h, kind, name) => { rect(m, x, y, w, h, 'H'); const dx = x + Math.floor(w / 2); set(m, dx, y + h - 1, 'O'); m.buildings.push({ x, y, w, h, kind, name, door: [dx, y + h - 1] }); };
    const npc = (id, x, y, look, dir, lines, opts = {}) => m.npcs.push(Object.assign({ id, x, y, look, dir, lines }, opts));
    const sign = (x, y, text) => { set(m, x, y, 'Y'); m.signs.push({ x, y, text }); };
    // Cinderpeak Town, west: a stone plaza, the Poké Center and Pokémart, market stalls, homes.
    rect(m, 2, 21, 32, 25, '1'); zone(m, 2, 21, 32, 25, 'cinderpeak');
    rect(m, 4, 26, 28, 10, 'L'); rect(m, 4, 40, 28, 2, 'L');
    building(5, 23, 6, 3, 'center', 'Poké Center');
    building(13, 23, 5, 3, 'mart', 'Pokémart');
    const stall = (x, kind, name, sgn) => { building(x, 23, 3, 3, kind, name); const b = m.buildings[m.buildings.length - 1]; b.sign = sgn; set(m, b.door[0], b.door[1], 'H'); b.door = [-1, -1]; };
    stall(21, 'store_grill', 'Grill House', 'GRILL'); stall(25, 'store_taiyaki', 'Taiyaki Shop', 'TAIYAKI');
    for (const x of [22, 26]) { set(m, x, 28, 'u'); set(m, x - 1, 28, 'q'); set(m, x + 1, 28, 'q'); }
    set(m, 29, 27, 'o'); set(m, 20, 31, 'h'); set(m, 12, 33, 'h'); set(m, 6, 33, 'o'); set(m, 30, 34, 'o');
    // Homes along the street.
    rect(m, 4, 36, 28, 4, '1');
    building(5, 37, 4, 3, 'eh_stone', 'Stone House'); building(12, 37, 4, 3, 'eh_clay', 'Red Roof House'); building(21, 37, 4, 3, 'eh_lodge', 'Mountain Lodge'); building(27, 37, 4, 3, 'eh_farm', 'Old Farmhouse');
    sign(19, 29, 'Cinderpeak Town. Welcome to the Emberfall Highlands!');
    // The road in from Pinewood Village (west) and on to the coast (south).
    rect(m, 0, 31, 4, 2, '9');
    // The tunnel down to Emberstone Cave, Pinewood (release 12f): a cave mouth in a rock face beside the town.
    rect(m, 0, 26, 4, 5, 'M'); set(m, 1, 30, 'N'); set(m, 2, 30, 'N'); zone(m, 0, 26, 2, 8, 'cinderpeak');
    m.warps.push({ x: 1, y: 30, to: 'cave', tx: 37, ty: 14, dir: 'up' }, { x: 2, y: 30, to: 'cave', tx: 38, ty: 14, dir: 'up' });
    sign(4, 30, 'Tunnel to Emberstone Cave and Pinewood Village.');
    // The old road south ends at a lookout over the valley now (release 12f: the Azure Coast is reached from the top
    // of Moonlit Shore in Pinewood).
    rect(m, 15, 42, 2, 8, '9'); rect(m, 13, 50, 6, 3, '9'); sign(12, 51, 'Lookout. The Azure Coast is reached from Moonlit Shore, by Pinewood Village.');
    // Tall rocks along the pass and round the crater.
    for (const [x, y] of [[35, 22], [38, 30], [56, 20], [58, 36], [36, 50], [53, 52], [61, 8], [78, 14], [64, 32], [76, 32], [60, 26], [33, 14], [57, 46]]) if (m.t[y][x] === '1') set(m, x, y, '^');
    // Crystals of the highlands (the owner, 22 Nov 2026): round the town, by the springs, along the pass and the crater.
    for (const [x, y] of [[3, 22], [32, 22], [3, 44], [32, 44], [9, 46], [26, 46], [4, 4], [29, 4], [14, 12], [20, 12], [36, 9], [38, 20], [44, 9], [56, 10], [57, 26], [36, 46], [43, 52], [55, 50], [58, 40], [62, 4], [77, 8], [66, 30], [77, 28], [62, 20], [68, 4], [72, 27]]) {
      if ('12'.includes(m.t[y][x])) set(m, x, y, '~');
    }
    // Emberfall Village, north: hot springs on boardwalks and wooden houses.
    rect(m, 3, 3, 28, 16, '1'); zone(m, 3, 3, 28, 16, 'emberfall');
    rect(m, 15, 18, 2, 3, '9');
    // Two hot springs (release 12g): natural pools ringed with stones, each with a short wooden pier.
    ellipse(m, 10, 8, 4, 3, '5'); ellipse(m, 7, 7, 2, 2, '5'); ellipse(m, 12, 9, 3, 2, '5');
    ellipse(m, 22, 6, 3, 2, '5'); ellipse(m, 25, 7, 2, 1, '5');
    for (let pass = 0; pass < 2; pass++) for (let y = 3; y < 13; y++) for (let x = 3; x < 30; x++) {
      const wet = [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([a, b]) => m.t[y + b] && m.t[y + b][x + a] === '5').length;
      if (m.t[y][x] === '5' && wet <= 1) m.t[y][x] = '1'; else if (m.t[y][x] === '1' && wet >= 3) m.t[y][x] = '5';
    }
    rect(m, 9, 11, 2, 2, '6'); rect(m, 21, 8, 2, 1, '6');
    building(4, 14, 4, 3, 'eh_inn', 'Mountain Inn'); building(24, 14, 4, 3, 'eh_bath', 'Bathhouse');
    rect(m, 11, 14, 8, 4, '2', ['1']);
    // No trees in the highlands (the owner, 22 Nov 2026): tall rocks, crystals and magma rocks instead.
    for (const [x, y, k] of [[3, 3, '^'], [30, 3, '^'], [3, 11, '~'], [30, 12, 'K'], [29, 17, '^'], [4, 8, 'K'], [17, 4, '^'], [28, 9, '~']]) if (m.t[y][x] === '1' || m.t[y][x] === '4') set(m, x, y, k);
    sign(17, 11, 'Emberfall Village Hot Springs. Rest your feet!');
    // Magma Pass, east: ash and rock, lava streams, scorched grass, one bridge.
    rect(m, 34, 8, 26, 46, '1'); zone(m, 34, 8, 26, 46, 'magma_pass');
    rect(m, 40, 8, 2, 20, '3'); rect(m, 40, 28, 12, 2, '3'); rect(m, 50, 30, 2, 24, '3');
    path(m, [[32, 31], [45, 31], [45, 14], [58, 14]], '9');
    rect(m, 45, 28, 2, 2, 'Q');
    path(m, [[45, 31], [45, 48], [47, 48]], '9');
    rect(m, 35, 10, 4, 9, '2', ['1']); rect(m, 43, 18, 1, 8, '2', ['1']); rect(m, 47, 17, 8, 8, '2', ['1']); rect(m, 52, 33, 6, 12, '2', ['1']); rect(m, 36, 34, 7, 10, '2', ['1']);
    scatter(m, 34, 8, 26, 46, 'K', 0.04, 121, ['1']);
    // The way down to Obsidian Cavern.
    rect(m, 46, 49, 3, 3, '1'); set(m, 47, 51, 'N');
    m.warps.push({ x: 47, y: 51, to: 'obsidian', tx: 19, ty: 26, dir: 'up' });
    npc('cavernguard', 48, 50, 'hiker', 'left', ['Obsidian Cavern is deep. Trainers of Level 12 and up only!'], { gate: 'obsidian', blocks: [47, 51], unlock: 12 });
    // Solstice Crater, north-east: a ring of cracked stone round a lake of lava.
    rect(m, 60, 2, 19, 32, '1'); zone(m, 60, 2, 19, 32, 'solstice');
    rect(m, 58, 14, 4, 2, '9');
    ellipse(m, 70, 15, 8, 10, '9'); ellipse(m, 70, 15, 7, 9, '4'); ellipse(m, 70, 15, 5, 7, '3');
    rect(m, 61, 25, 8, 6, '2', ['1']); rect(m, 74, 3, 4, 6, '2', ['1']); rect(m, 75, 24, 3, 7, '2', ['1']);
    npc('crater_guard', 59, 13, 'hiker', 'down', ['Solstice Crater is blazing hot. Only trainers of Level 15 and up may climb it.'], { gate: 'solstice', blocks: [60, 14], unlock: 15 });
    sign(57, 16, 'Solstice Crater. A legendary Pokémon is said to roam its rim.');
    // People of the town.
    npc('joy', 8, 27, 'joy', 'down', ['Welcome to the Cinderpeak Poké Center! Shall I heal your Pokémon?'], { action: 'heal' });
    npc('clerk', 15, 27, 'clerk', 'down', ['Welcome! Fire Stones are popular around here.'], { action: 'shop' });
    npc('vendor', 23, 26, 'villager1', 'down', ['Grilled corn, fresh off the lava rocks!']);
    return m;
  }

  // Obsidian Cavern (release 12a): a dark cave of black glass and crystals under Magma Pass.
  // Tiles: 7 obsidian floor (wild in patches), 8 crystals, 4 rock.
  function obsidian() {
    const m = grid(40, 30, '4');
    m.id = 'obsidian'; m.name = 'Obsidian Cavern'; m.dark = true;
    const dig = (x, y, w, h) => rect(m, x, y, w, h, '7');
    dig(17, 22, 6, 6); dig(18, 14, 4, 8); dig(6, 12, 16, 4); dig(6, 4, 4, 9); dig(6, 3, 18, 3); dig(22, 3, 4, 12); dig(22, 12, 12, 3); dig(30, 12, 4, 10); dig(24, 19, 10, 3); dig(2, 16, 6, 6);
    zone(m, 0, 0, 40, 30, 'obsidian');
    scatter(m, 0, 0, 40, 30, '8', 0.05, 131, ['7']);
    for (const [x, y] of [[19, 26], [20, 26], [19, 25], [20, 20], [19, 15], [12, 13], [8, 8], [12, 4], [23, 7], [26, 13], [31, 15], [31, 19], [28, 20], [4, 18]]) set(m, x, y, '7');
    set(m, 19, 28, 'U'); set(m, 20, 28, 'U'); rect(m, 19, 27, 2, 1, '7');
    m.warps.push({ x: 19, y: 28, to: 'emberfall', tx: 47, ty: 50, dir: 'down' }, { x: 20, y: 28, to: 'emberfall', tx: 47, ty: 50, dir: 'down' });
    return m;
  }

  // ------------------------------------------------------------------ Region 3: Azure Coast (release 12b)
  // The owner (21 Nov 2026): beaches, tropical islands, coral reefs, fishing docks, sea caves and turquoise sea; Water,
  // Flying, Ice and Poison Pokémon. Five places: Azureport City (Poké Center, shops, restaurants, a big harbor),
  // Wailmer Bay (a long beach), Seabreeze Village (fishing houses, seafood stalls, docks), Crystal Reef (shallow coral
  // water you can wade) and Moonlit Island (sea-cave rocks, hidden beaches, a lighthouse; Kyogre is seen out at sea).
  // Tiles: S sand, W sea, R reeds, 6 boardwalk / dock, a shallow reef water (wild), f palm tree, z a moored boat,
  // I coral, M sea-cave rock, T tall grass.
  function azure() {
    const m = grid(92, 72, 'W');
    m.id = 'azure'; m.name = 'Azure Coast';
    const building = (x, y, w, h, kind, name) => { rect(m, x, y, w, h, 'H'); const dx = x + Math.floor(w / 2); set(m, dx, y + h - 1, 'O'); m.buildings.push({ x, y, w, h, kind, name, door: [dx, y + h - 1] }); };
    const solidFront = (b) => { set(m, b.door[0], b.door[1], 'H'); b.door = [-1, -1]; };
    const npc = (id, x, y, look, dir, lines, opts = {}) => m.npcs.push(Object.assign({ id, x, y, look, dir, lines }, opts));
    const sign = (x, y, text) => { set(m, x, y, 'Y'); m.signs.push({ x, y, text }); };
    // The coast road in from Cinderpeak (north).
    rect(m, 18, 0, 4, 4, '9');
    m.warps.push({ x: 19, y: 0, to: 'valley', tx: 5, ty: 1, dir: 'down' }, { x: 20, y: 0, to: 'valley', tx: 6, ty: 1, dir: 'down' });
    // Azureport City, north-west: a plaza, the Poké Center and Pokémart, restaurants, and a harbor of docks and boats.
    rect(m, 1, 3, 38, 24, 'S'); zone(m, 1, 3, 38, 26, 'azureport');
    rect(m, 3, 4, 34, 16, 'L');
    building(4, 5, 6, 3, 'center', 'Poké Center'); building(12, 5, 5, 3, 'mart', 'Pokémart');
    const stall = (x, y, kind, name, sgn) => { building(x, y - 1, 3, 3, kind, name); const b = m.buildings[m.buildings.length - 1]; b.sign = sgn; solidFront(b); };
    stall(22, 6, 'store_sushi', 'Sushi Restaurant', 'SUSHI'); stall(26, 6, 'store_icecream', 'Ice Cream Parlor', 'ICE CREAM'); stall(30, 6, 'store_takoyaki', 'Takoyaki Bar', 'TAKOYAKI');
    for (const x of [23, 27, 31]) { set(m, x, 10, 'u'); set(m, x - 1, 10, 'q'); set(m, x + 1, 10, 'q'); }
    building(4, 12, 4, 3, 'house2', 'Harbor House'); building(10, 12, 4, 3, 'house3', 'Sailor House'); building(30, 13, 4, 3, 'house4', 'Garden Villa');
    for (const [x, y] of [[2, 4], [37, 4], [2, 19], [37, 19], [20, 14], [17, 18]]) set(m, x, y, 'f');
    set(m, 20, 9, 'o'); set(m, 16, 11, 'h'); set(m, 26, 15, 'h'); set(m, 36, 9, 'o');
    sign(19, 11, 'Azureport City. The harbor is south. Wailmer Bay is east.');
    // The harbor: piers into the sea, boats moored beside them.
    rect(m, 6, 20, 30, 2, '6'); for (const x of [8, 16, 24, 32]) { rect(m, x, 22, 2, 7, '6'); set(m, x - 1, 24, 'z'); set(m, x + 2, 26, 'z'); }
    // Wailmer Bay, north-east: a long beach with reeds and palms.
    rect(m, 39, 3, 50, 13, 'S'); zone(m, 39, 3, 52, 16, 'wailmer_bay');
    rect(m, 36, 9, 4, 2, '9');
    rect(m, 42, 4, 44, 3, 'G'); scatter(m, 42, 4, 44, 3, 'F', 0.1, 141, ['G']);
    for (const [x, y, w, h] of [[45, 8, 6, 3], [58, 9, 7, 3], [72, 8, 6, 3], [82, 10, 5, 3]]) rect(m, x, y, w, h, 'R', ['S']);
    for (const [x, y] of [[41, 7], [53, 6], [66, 7], [79, 6], [88, 8], [50, 13], [76, 13]]) set(m, x, y, 'f');
    sign(44, 12, 'Wailmer Bay. Watch for Wailmer leaping offshore!');
    // Seabreeze Village, south-west: fishing houses, seafood stalls and its own docks.
    rect(m, 1, 30, 28, 18, 'S'); zone(m, 1, 29, 30, 20, 'seabreeze');
    rect(m, 13, 27, 2, 4, '6');
    building(3, 31, 4, 3, 'house', 'Fisher House'); building(9, 31, 4, 3, 'house2', 'Net House'); building(3, 37, 4, 3, 'house3', 'Old Boathouse');
    stall(16, 32, 'store_fish', 'Fish Market', 'FRESH FISH'); stall(20, 32, 'store_squid', 'Grilled Squid', 'SQUID');
    rect(m, 10, 38, 8, 4, 'R', ['S']);
    rect(m, 20, 40, 9, 2, '6'); rect(m, 27, 42, 2, 5, '6'); set(m, 26, 45, 'z'); set(m, 29, 44, 'z');
    for (const [x, y] of [[2, 30], [27, 31], [2, 46], [15, 45]]) set(m, x, y, 'f');
    // Crystal Reef, south: shallow water you can wade, coral all over, reached from the village's dock.
    rect(m, 29, 34, 28, 16, 'a'); zone(m, 29, 32, 30, 20, 'crystal_reef');
    rect(m, 28, 40, 2, 2, '6');
    scatter(m, 29, 34, 28, 16, 'I', 0.09, 151, ['a']);
    rect(m, 29, 40, 28, 2, 'a');
    // Moonlit Island, south-east: sand, sea-cave rocks, tall grass, a lighthouse; a long pier from the bay.
    ellipse(m, 74, 52, 14, 12, 'S'); zone(m, 56, 36, 36, 36, 'moonlit');
    ellipse(m, 78, 57, 6, 5, 'M'); ellipse(m, 66, 46, 3, 2, 'M');
    rect(m, 68, 49, 6, 4, 'T', ['S']); rect(m, 80, 46, 5, 4, 'T', ['S']); rect(m, 70, 58, 4, 4, 'T', ['S']);
    rect(m, 70, 16, 2, 26, 'Q');
    building(84, 50, 2, 3, 'lighthouse', 'Moonlit Lighthouse'); solidFront(m.buildings[m.buildings.length - 1]);
    for (const [x, y] of [[62, 54], [86, 56], [74, 42]]) set(m, x, y, 'f');
    sign(72, 43, 'Moonlit Island. On calm nights, something huge stirs out at sea.');
    // People of the town.
    npc('joy', 7, 9, 'joy', 'down', ['Welcome to the Azureport Poké Center! Shall I heal your Pokémon?'], { action: 'heal' });
    npc('clerk', 14, 9, 'clerk', 'down', ['Welcome! Net Balls and Dive Balls sell fast by the sea.'], { action: 'shop' });
    npc('chef', 24, 9, 'villager1', 'down', ['Fresh sushi, caught this morning in Wailmer Bay!']);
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
    m.warps.push({ x: 20, y: 28, to: 'valley', tx: 32, ty: 10, dir: 'down' }, { x: 21, y: 28, to: 'valley', tx: 32, ty: 10, dir: 'down' });
    // Emberstone Depths, past a ledge in the east: hotter, darker, stronger.
    // The only way in is the ledge (V) at the end of the north tunnel, which the hiker beside it keeps shut until Level 10.
    dig(24, 5, 6, 2);
    rect(m, 31, 3, 10, 3, 'D'); rect(m, 34, 3, 7, 12, 'D'); zone(m, 30, 3, 11, 3, 'depths'); zone(m, 34, 3, 7, 12, 'depths');
    rect(m, 30, 6, 4, 1, 'c'); rect(m, 33, 6, 1, 10, 'c'); set(m, 30, 4, 'c');
    set(m, 30, 5, 'V'); set(m, 29, 7, 'C');
    // At the far end of the depths, a tunnel climbs to the Emberfall Highlands (the owner, 22 Nov 2026: Emberfall's
    // gate is inside the cave). The hiker at the ledge keeps both shut until Trainer Level 10.
    set(m, 37, 15, 'U'); set(m, 38, 15, 'U');
    m.warps.push({ x: 37, y: 15, to: 'emberfall', tx: 1, ty: 31, dir: 'down' }, { x: 38, y: 15, to: 'emberfall', tx: 2, ty: 31, dir: 'down' });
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
    const maps = { valley: valley(), cave: cave(), training: training(), emberfall: emberfall(), obsidian: obsidian(), azure: azure() };
    // Each map's tiles of wild Pokémon remember which area they belong to.
    for (const m of Object.values(maps)) {
      m.walk = (x, y) => inb(m, x, y) && WALK.has(m.t[y][x]);
      // In a cave, wild Pokémon hide only in gravel patches (a third of the floor, in 3×3 blocks; the owner, 21 Nov
      // 2026: the cave was "packed").
      const patch = (x, y) => { const h = Math.imul(Math.floor(x / 3) + 7, 73856093) ^ Math.imul(Math.floor(y / 3) + 3, 19349663); return ((h >>> 0) % 3) === 0; };
      // Plain grass outside Pinewood counts too (the owner, 21 Nov 2026), a third as often as tall grass (the game).
      const towns = new Set(['village', 'cinderpeak', 'azureport']);
      m.wild = (x, y) => inb(m, x, y) && (WILD.has(m.t[y][x]) || (!m.dark && (m.id === 'emberfall' ? '1' : 'GF').includes(m.t[y][x]) && m.z[y][x] && !towns.has(m.z[y][x]))) && (!m.dark || patch(x, y)) ? m.z[y][x] : '';
      m.area = (x, y) => (inb(m, x, y) ? m.z[y][x] : '');
    }
    return maps;
  }

  root.WAMap = { build, WALK, WILD };
})(typeof window !== 'undefined' ? window : globalThis);
