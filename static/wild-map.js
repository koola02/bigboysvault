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
  const WALK = new Set(['G', 'T', 'F', 'P', 'L', 'S', 'R', 'Q', 'O', 'N', 'g', 'C', 'D', 'U', 'V', 'w', 'm', 'e', 'r', 'A', 'J', 'd']);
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
    m.gate = { x: 93, y1: 45, y2: 48, name: 'SAKURA TOWN' };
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
    npc('gateguard', 94, 46, 'jenny', 'left', ['Sakura Town is still being built.', 'The road will open soon. Come back later!']);
    npc('gateguard2', 94, 47, 'hiker', 'left', ['Hard hats only past this point! Sakura Town opens soon.']);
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
      // Plain grass outside Pinewood counts too (the owner, 21 Nov 2026), a third as often as tall grass (the game).
      m.wild = (x, y) => inb(m, x, y) && (WILD.has(m.t[y][x]) || (!m.dark && 'GF'.includes(m.t[y][x]) && m.z[y][x] && m.z[y][x] !== 'village')) && (!m.dark || patch(x, y)) ? m.z[y][x] : '';
      m.area = (x, y) => (inb(m, x, y) ? m.z[y][x] : '');
    }
    return maps;
  }

  root.WAMap = { build, WALK, WILD };
})(typeof window !== 'undefined' ? window : globalThis);
