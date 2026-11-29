// Wild Adventures: the living world of Region 1 (the owner, 21 Nov 2026: "make the world feel alive").
//
// Background characters only: familiar trainers walking with their Pokémon in their own areas, meeting and greeting
// each other, Pokémon that rest or play (a sleeping Snorlax, Lapras on the lake, a Skitty playing in Pinewood, and
// once a day a Mewtwo for a few seconds), and small idle movements for everyone standing still. The player can't talk
// to, battle or bump into any of them: they never block a tile and never answer the A button.
//
// Everything runs here in the browser, nothing is sent to the server. Each group walks tile by tile like the player
// (along walkable tiles only, inside its assigned areas), pauses, picks another place, and now and then the groups
// change: an area with two groups may show one, both or neither; an area with one shows it or nobody. Groups only
// appear and disappear out of sight. Used by static/wild.js: `WALife.create(hooks)`.
(function (root) {
  const T = 16;
  const DIRS = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
  const rnd = (a, b) => a + Math.random() * (b - a);
  const pick = (a) => a[Math.floor(Math.random() * a.length)];
  const dist = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
  const dirTo = (fx, fy, tx, ty) => (Math.abs(tx - fx) >= Math.abs(ty - fy) ? (tx > fx ? 'right' : tx < fx ? 'left' : ty > fy ? 'down' : 'up') : ty > fy ? 'down' : 'up');

  // How each Pokémon moves while it stands (by National Dex number).
  const MOTION = { 25: 'perky', 52: 'sway', 133: 'wag', 175: 'bounce', 58: 'wag', 255: 'hop', 183: 'bounce', 74: 'float', 95: 'sway', 143: 'sleep', 131: 'swim', 150: 'hover', 300: 'play', 242: 'bob', 66: 'hop', 107: 'sway', 296: 'hop' };

  // The roster (the owner's list): where each group lives and how its members move.
  //   zones '*': all over Verdant Valley's paths. role: beside (walks next to the leader when stopped), follow (a little
  //   behind), ahead (runs ahead now and then, comes back), circle (moves round the trainer when stopped), roam.
  const ROSTER = [
    { id: 'rocket', map: 'valley', zones: ['forest'], speed: 1.5, kind: 'rocket', members: [{ look: 'jessie' }, { look: 'james', role: 'beside' }, { mon: 52, role: 'roam' }] },
    { id: 'brock', map: 'valley', zones: ['forest'], speed: 1.1, members: [{ look: 'brock' }, { mon: 95, role: 'follow', scale: 1.35 }] },
    { id: 'tracey', map: 'valley', zones: ['meadow'], speed: 1.4, observe: true, members: [{ look: 'tracey' }, { mon: 183, role: 'follow' }] },
    { id: 'may', map: 'valley', zones: ['meadow'], speed: 1.5, members: [{ look: 'may' }, { mon: 255, role: 'circle' }] },
    { id: 'gary', map: 'valley', zones: ['meadow'], speed: 1.7, turns: true, members: [{ look: 'gary' }, { mon: 133, role: 'follow' }] },
    { id: 'misty', map: 'valley', zones: ['lake'], speed: 1.4, members: [{ look: 'misty' }, { mon: 175, role: 'circle', slow: true }] },
    { id: 'ash', map: 'valley', zones: '*', paths: true, speed: 1.8, observe: true, members: [{ look: 'ash' }, { mon: 25, role: 'ahead' }] },
    { id: 'butch', map: 'valley', zones: '*', paths: true, speed: 1.5, kind: 'duo', members: [{ look: 'butch' }, { look: 'cassidy', role: 'beside' }] },
    { id: 'jenny', map: 'valley', zones: '*', paths: true, patrol: true, speed: 1.6, members: [{ look: 'jenny' }, { mon: 58, role: 'follow' }] },
    // release 62: the five original trainers out walking with their partners
    { id: 'kaiarden', map: 'valley', zones: '*', paths: true, speed: 1.8, members: [{ look: 'kaiarden' }, { mon: 4, role: 'ahead' }] },
    { id: 'coral', map: 'valley', zones: ['lake'], speed: 1.5, members: [{ look: 'coral' }, { mon: 7, role: 'circle' }] },
    { id: 'tobin', map: 'valley', zones: ['meadow'], speed: 1.2, members: [{ look: 'tobin' }, { mon: 1, role: 'follow' }] },
    { id: 'wren', map: 'valley', zones: '*', paths: true, speed: 1.3, members: [{ look: 'wren' }, { mon: 113, role: 'beside' }] },
    { id: 'hale', map: 'valley', zones: ['meadow'], speed: 1.1, observe: true, members: [{ look: 'hale' }, { mon: 35, role: 'follow' }] },
    { id: 'hiker', map: 'cave', zones: ['cave'], speed: 1.1, members: [{ look: 'hiker' }, { mon: 74, role: 'follow' }] },
    // Pinewood's own people (release 10i): shoppers with bags, a kid and Pichu, trainers with their Pokémon, an old man.
    { id: 'shoppers', map: 'valley', zones: ['village'], speed: 1.2, screens: true, members: [{ look: 'shopper1' }, { look: 'shopper2', role: 'beside' }] },
    { id: 'kid', map: 'valley', zones: ['village'], speed: 1.7, members: [{ look: 'villager1' }, { mon: 172, role: 'ahead' }] },
    { id: 'trainerf', map: 'valley', zones: ['village'], speed: 1.5, screens: true, members: [{ look: 'trainerf' }, { mon: 39, role: 'follow' }] },
    { id: 'elder', map: 'valley', zones: ['village'], speed: 0.9, observe: true, members: [{ look: 'elder' }, { mon: 506, role: 'follow' }] },
    { id: 'trainerm', map: 'valley', zones: ['village'], speed: 1.6, members: [{ look: 'trainerm' }, { mon: 4, role: 'follow' }] },
    // Region 2, Emberfall Highlands (release 12a, the owner's list): each with their companion Pokémon.
    { id: 'flannery', map: 'emberfall', zones: ['emberfall', 'cinderpeak'], speed: 1.5, members: [{ look: 'flannery' }, { mon: 324, role: 'follow' }] },
    { id: 'blaine', map: 'emberfall', zones: ['solstice', 'magma_pass'], speed: 1.2, observe: true, members: [{ look: 'blaine' }, { mon: 126, role: 'beside' }] },
    { id: 'daisuke', map: 'emberfall', zones: ['magma_pass'], speed: 1.1, members: [{ look: 'daisuke' }, { mon: 111, role: 'follow' }] },
    { id: 'kento', map: 'obsidian', zones: ['obsidian'], speed: 1.1, members: [{ look: 'kento' }, { mon: 66, role: 'ahead' }] },
    { id: 'hana', map: 'emberfall', zones: ['emberfall'], speed: 1.2, observe: true, members: [{ look: 'hana' }, { mon: 37, role: 'circle' }] },
    // Region 3, Azure Coast (release 12b, the owner's list).
    { id: 'marina', map: 'azure', zones: ['crystal_reef', 'seabreeze'], speed: 1.2, observe: true, members: [{ look: 'marina' }, { mon: 131, role: 'follow', scale: 1.2 }] },
    { id: 'hiro', map: 'azure', zones: ['azureport', 'seabreeze'], speed: 1.2, members: [{ look: 'hiro' }, { mon: 320, role: 'follow' }] },
    { id: 'aiko', map: 'azure', zones: ['wailmer_bay'], speed: 1.6, members: [{ look: 'aiko' }, { mon: 418, role: 'ahead' }] },
    { id: 'kai', map: 'azure', zones: ['crystal_reef'], speed: 1.5, members: [{ look: 'kai' }, { mon: 458, role: 'circle' }] },
    { id: 'riku', map: 'azure', zones: ['moonlit'], speed: 1.0, observe: true, members: [{ look: 'riku' }, { mon: 279, role: 'beside' }] },
    // Region 4, the Frostveil Tundra (release 20c; the owner: "Make the town more livelier and add npcs that wear ski or
    // snow related clothes ... Add some moving pokemon npcs that also wear winter clothes"): skiers on the snowfield, a
    // snowboarder, an ice skater on the lake, a kid, a woodsman and carollers round Snowcrest, each with a Pokémon in a
    // beanie, a scarf or earmuffs.
    { id: 'skiers', map: 'frostveil', zones: ['whitepine', 'snowcrest'], speed: 2.3, members: [{ look: 'skier' }, { look: 'skierf', role: 'beside' }, { mon: 872, role: 'follow', wear: { scarf: '#e0393b' } }] },
    { id: 'boarder', map: 'frostveil', zones: ['whitepine'], speed: 2.1, turns: true, members: [{ look: 'boarder' }, { mon: 613, role: 'ahead', wear: { hat: '#ffd34d', band: '#6b4bb0' } }] },
    { id: 'skater', map: 'frostveil', zones: ['mirrorice'], speed: 1.9, members: [{ look: 'skater' }, { mon: 875, role: 'circle', wear: { scarf: '#a06bff' } }] },
    { id: 'snowkid', map: 'frostveil', zones: ['snowcrest'], speed: 1.7, members: [{ look: 'snowkid' }, { mon: 361, role: 'ahead', wear: { scarf: '#e0393b' } }] },
    { id: 'woodsman', map: 'frostveil', zones: ['snowcrest', 'shiverwood'], speed: 1.2, observe: true, members: [{ look: 'woodsman' }, { mon: 216, role: 'follow', wear: { hat: '#c0392b', band: '#2a2a33' } }] },
    { id: 'carolers', map: 'frostveil', zones: ['snowcrest'], speed: 0.9, kind: 'duo', screens: false, members: [{ look: 'caroler' }, { look: 'elder', role: 'beside' }, { mon: 225, role: 'follow', wear: { scarf: '#2f6a3a' } }] },
    // Release 23a (the owner: "continue with Regions 4–6 ... wandering trainers"): Hoshiyuki's shrine maiden on her
    // rounds; in Duskmire Marsh a medium and her Greavard, a marsh ranger and Toedscool, two lantern-carrying kids and
    // a Gastly; in Voltaris City commuters, a jogger and Electrike, a scientist and Porygon, an engineer and Magnemite.
    { id: 'mikowalk', map: 'frostveil', zones: ['hoshiyuki'], speed: 1.0, observe: true, members: [{ look: 'miko' }, { mon: 873, role: 'follow' }] },
    { id: 'medium', map: 'duskmire', zones: ['murkhollow', 'witherwood'], speed: 1.1, observe: true, members: [{ look: 'hexmaniac' }, { mon: 971, role: 'follow' }] },
    { id: 'ranger', map: 'duskmire', zones: ['fogmire', 'peatbog'], speed: 1.4, members: [{ look: 'marshranger' }, { mon: 948, role: 'ahead' }] },
    { id: 'lanternkids', map: 'duskmire', zones: ['murkhollow'], speed: 1.5, kind: 'duo', members: [{ look: 'villager1' }, { look: 'villager2', role: 'beside' }, { mon: 92, role: 'circle' }] },
    { id: 'commuters', map: 'voltaris', zones: ['voltaris'], sidewalk: true, speed: 1.6, kind: 'duo', members: [{ look: 'officeworker' }, { look: 'trainerf', role: 'beside' }] },
    // Release 25b (the owner: "Add pedestrians and NPCs walking around the city ... The city should feel populated and
    // active even when the player is standing still"): office workers, shoppers, tourists, families, beachgoers.
    { id: 'suits', map: 'voltaris', zones: ['voltaris'], sidewalk: true, speed: 1.8, members: [{ look: 'officeworker' }] },
    { id: 'suits2', map: 'voltaris', zones: ['voltaris'], sidewalk: true, speed: 1.7, kind: 'duo', members: [{ look: 'officeworker' }, { look: 'scientist', role: 'beside' }] },
    { id: 'shopping', map: 'voltaris', zones: ['voltaris'], sidewalk: true, speed: 1.3, kind: 'duo', screens: true, members: [{ look: 'shopper1' }, { look: 'shopper2', role: 'beside' }] },
    { id: 'shopper3', map: 'voltaris', zones: ['voltaris'], sidewalk: true, speed: 1.4, members: [{ look: 'shopper2' }, { mon: 52, role: 'follow' }] },
    { id: 'tourists', map: 'voltaris', zones: ['voltaris'], sidewalk: true, speed: 1.2, observe: true, kind: 'duo', members: [{ look: 'trainerm' }, { look: 'trainerf', role: 'beside' }, { mon: 25, role: 'circle' }] },
    { id: 'family', map: 'voltaris', zones: ['voltaris'], sidewalk: true, speed: 1.2, kind: 'duo', members: [{ look: 'villager2' }, { look: 'villager1', role: 'beside' }, { mon: 133, role: 'follow' }] },
    { id: 'courier2', map: 'voltaris', zones: ['voltaris'], sidewalk: true, speed: 2.2, members: [{ look: 'jogger' }] },
    { id: 'oldman_v', map: 'voltaris', zones: ['voltaris'], sidewalk: true, speed: 0.9, members: [{ look: 'elder' }, { mon: 108, role: 'follow' }] },
    { id: 'beach1', map: 'voltaris', zones: ['voltaris'], sidewalk: true, speed: 1.3, kind: 'duo', members: [{ look: 'kai' }, { look: 'marina', role: 'beside' }, { mon: 131, role: 'roam' }] },
    { id: 'beach2', map: 'voltaris', zones: ['voltaris'], sidewalk: true, speed: 1.6, members: [{ look: 'riku' }, { mon: 54, role: 'ahead' }] },
    { id: 'beach3', map: 'voltaris', zones: ['voltaris'], sidewalk: true, speed: 1.2, members: [{ look: 'aiko' }, { mon: 120, role: 'follow' }] },
    { id: 'jogger', map: 'voltaris', zones: ['circuit_park', 'voltaris'], sidewalk: true, speed: 2.2, members: [{ look: 'jogger' }, { mon: 309, role: 'ahead' }] },
    { id: 'labwalk', map: 'voltaris', zones: ['voltaris_labs'], speed: 1.1, observe: true, members: [{ look: 'scientist' }, { mon: 137, role: 'follow' }] },
    { id: 'engineer', map: 'voltaris', zones: ['gigawatt_plant', 'rustbelt'], speed: 1.2, members: [{ look: 'engineer' }, { mon: 81, role: 'follow' }] },
    // Region 7, the Solstice Desert (release 26b).
    { id: 'dtravel', map: 'solstice', zones: ['dune_sea', 'sunspire'], speed: 1.2, members: [{ look: 'hiker' }, { mon: 449, role: 'follow' }] },
    { id: 'digger', map: 'solstice', zones: ['pyramid_valley'], speed: 1.0, observe: true, members: [{ look: 'scientist' }, { mon: 561, role: 'ahead' }] },
    { id: 'caravan', map: 'solstice', zones: ['dune_sea', 'sunspire'], speed: 1.1, kind: 'duo', members: [{ look: 'vendor1' }, { look: 'vendor3', role: 'beside' }, { mon: 323, role: 'follow', scale: 1.3 }] },
    { id: 'oasiskids', map: 'solstice', zones: ['mirage_oasis'], speed: 1.6, kind: 'duo', members: [{ look: 'villager1' }, { look: 'villager2', role: 'beside' }, { mon: 194, role: 'circle' }] },
    // Release 29e: Sunspire City's people out in the streets and the square, with their Pokémon.
    { id: 'sun_market', map: 'solstice', zones: ['sunspire'], paths: true, speed: 1.0, members: [{ look: 'vendor3' }, { mon: 27, role: 'follow' }] },
    { id: 'sun_kids', map: 'solstice', zones: ['sunspire'], speed: 1.6, kind: 'duo', members: [{ look: 'villager1' }, { look: 'villager2', role: 'beside' }, { mon: 328, role: 'ahead' }] },
    { id: 'sun_trainer', map: 'solstice', zones: ['sunspire'], speed: 1.3, members: [{ look: 'trainerf' }, { mon: 449, role: 'follow' }] },
    { id: 'sun_elder', map: 'solstice', zones: ['sunspire'], speed: 0.8, observe: true, members: [{ look: 'elder' }, { mon: 331, role: 'follow' }] },
    { id: 'sun_ranger', map: 'solstice', zones: ['sunspire', 'mirage_oasis'], speed: 1.2, members: [{ look: 'hiker' }, { mon: 357, role: 'follow' }] },
    { id: 'sun_shoppers', map: 'solstice', zones: ['sunspire'], paths: true, speed: 1.1, kind: 'duo', members: [{ look: 'shopper1' }, { look: 'shopper2', role: 'beside' }, { mon: 551, role: 'follow' }] },
    { id: 'monk', map: 'solstice', zones: ['hidden_temple'], speed: 0.9, observe: true, members: [{ look: 'miko' }, { mon: 177, role: 'follow' }] },
    // Region 8, the Celestial Highlands (release 26c).
    { id: 'pilgrim', map: 'celestial', zones: ['haloreach', 'seraph_temples'], speed: 0.9, observe: true, members: [{ look: 'elder' }, { mon: 334, role: 'follow' }] },
    // (release 37a: majestic Pokémon only up here: Togetic, Gardevoir, Milotic)
    { id: 'skykids', map: 'celestial', zones: ['haloreach', 'skyreach_isles'], speed: 1.6, kind: 'duo', members: [{ look: 'villager1' }, { look: 'villager2', role: 'beside' }, { mon: 176, role: 'circle' }] },
    { id: 'stargazer', map: 'celestial', zones: ['celestial_ruins', 'starpeak_mountains'], speed: 1.0, observe: true, members: [{ look: 'scientist' }, { mon: 282, role: 'follow' }] },
    { id: 'falls', map: 'celestial', zones: ['cloudfall_cascades'], speed: 1.2, members: [{ look: 'trainerf' }, { mon: 350, role: 'follow' }] },
  ];
  // Who is out, chosen again every 30–90 seconds per place.
  const SLOTS = [['rocket', 'brock'], ['tracey', 'may', 'gary'], ['misty'], ['ash'], ['butch'], ['jenny'], ['hiker'], ['shoppers'], ['kid', 'trainerf'], ['elder', 'trainerm'],
    ['flannery', 'hana'], ['blaine'], ['daisuke'], ['kento'], ['marina', 'kai'], ['hiro'], ['aiko'], ['riku'],
    ['skiers', 'boarder'], ['skater'], ['snowkid', 'woodsman'], ['carolers'],
    ['mikowalk'], ['medium', 'lanternkids'], ['ranger'], ['commuters', 'jogger'], ['labwalk'], ['engineer'],
    ['suits', 'suits2'], ['shopping', 'shopper3'], ['tourists', 'family'], ['courier2', 'oldman_v'], ['beach1', 'beach2', 'beach3'],
    ['dtravel', 'caravan'], ['digger'], ['oasiskids'], ['monk'], ['pilgrim', 'skykids', 'stargazer', 'falls']]; // (release 37a: Region 8's four share one slot: far fewer at once) // (release 26b: the Solstice Desert's walkers) // (release 25b: Voltaris City's walkers)
  const MAX_GROUPS = 52;
  // The regions' ambient Pokémon (release 12a, the owner's rules): three kinds a region, roaming only their own
  // ground (`near`: beside one of these tiles, `on`: on one of these), coming and going at random, greeting each other
  // when they meet. Separate from wild Pokémon: never battled, never caught, never in the way.
  const AMBIENT = [
    { mon: 218, map: 'emberfall', zones: ['magma_pass', 'solstice'], near: '3', count: 3, motion: 'sway', speed: 0.8 }, // Slugma by the lava
    { mon: 322, map: 'emberfall', zones: ['magma_pass', 'cinderpeak', 'solstice'], on: '19', count: 3, motion: 'bob', speed: 1.0 }, // Numel on the paths
    { mon: 324, map: 'emberfall', zones: ['emberfall', 'magma_pass'], near: '54K', count: 2, motion: 'sleep', speed: 0.7 }, // Torkoal by the springs and rocks
    // Azure Coast (release 12b): Wailmer swim along the shore and leap now and then; Wingull fly over the beaches and
    // land on the docks by the boats; Tentacool drift in the shallows and round the reef.
    { mon: 320, map: 'azure', zones: ['wailmer_bay', 'azureport'], on: 'W', near: 'SR6', water: true, count: 4, motion: 'swim', speed: 0.8, jump: true },
    { mon: 278, map: 'azure', zones: ['wailmer_bay', 'azureport', 'seabreeze'], on: 'S6', count: 4, motion: 'float', speed: 1.6 },
    { mon: 72, map: 'azure', zones: ['crystal_reef', 'seabreeze'], on: 'aW', water: true, count: 4, motion: 'float', speed: 0.6 },
    // Release 23a. Frostveil Tundra: Snom inching over the snowfield, Wooloo rolling about the steppe, Eiscue by the
    // lake's edge. Duskmire Marsh: Bramblin tumbling through Witherwood, Toedscool by the bog's pools, Greavard sniffing
    // round the old houses. Voltaris City: Magnemite drifting round the plant's pylons, Plusle in the plant's grounds,
    // Grimer by the labs.
    { mon: 872, map: 'frostveil', zones: ['whitepine', 'pinehollow'], on: 'GT', count: 3, motion: 'bob', speed: 0.5 },
    { mon: 831, map: 'frostveil', zones: ['howling_steppe', 'whitepine'], on: 'GT', count: 3, motion: 'hop', speed: 1.2 },
    { mon: 875, map: 'frostveil', zones: ['mirrorice'], near: 'W', count: 2, motion: 'sway', speed: 0.7 },
    { mon: 946, map: 'duskmire', zones: ['witherwood'], on: 'GT', count: 3, motion: 'hop', speed: 1.8 },
    { mon: 948, map: 'duskmire', zones: ['peatbog', 'lanternfen'], near: 'WR', count: 3, motion: 'sway', speed: 0.6 },
    { mon: 971, map: 'duskmire', zones: ['witherwood', 'sunken_hamlet'], on: 'GTP', count: 2, motion: 'wag', speed: 1.0 },
    { mon: 81, map: 'voltaris', zones: ['gigawatt_plant'], near: '|', count: 3, motion: 'float', speed: 0.7 },
    { mon: 311, map: 'voltaris', zones: ['gigawatt_plant'], on: 'GT', count: 2, motion: 'hop', speed: 1.4 },
    { mon: 88, map: 'voltaris', zones: ['voltaris_labs'], on: 'G', count: 2, motion: 'sway', speed: 0.5 },
  ];
  // The regions' legendary sightings: very rare, a few seconds, never battled or caught.
  const LEGENDS = [
    { mon: 244, map: 'emberfall', zones: ['solstice'], on: '9', effect: 'fire', key: 'wa-entei', name: 'Entei', msg: "Entei appeared! It's watching you from the crater's rim..." },
    { mon: 382, map: 'azure', zones: ['moonlit'], on: 'W', water: true, far: true, effect: 'water', key: 'wa-kyogre', name: 'Kyogre', msg: 'Something huge is surfacing out at sea... Kyogre!', stays: true },
    // Release 23a: Glastrier on the glacier, Pecharunt in Witherwood, Zapdos over the Gigawatt Plant.
    { mon: 896, map: 'frostveil', zones: ['everfrost', 'aurora_ridge'], on: 'SG', effect: 'ice', key: 'wa-glastrier', name: 'Glastrier', msg: 'Glastrier appeared! Frost spreads from its hooves...' },
    { mon: 1025, map: 'duskmire', zones: ['witherwood'], on: 'GT', effect: 'ghost', key: 'wa-pecharunt', name: 'Pecharunt', msg: 'Pecharunt appeared! It\u2019s peeking out at you from its shell...' },
    { mon: 145, map: 'voltaris', zones: ['gigawatt_plant'], on: 'GT', effect: 'electric', key: 'wa-zapdos', name: 'Zapdos', msg: 'Zapdos appeared! Lightning crackles over the cooling towers...' },
  ];
  // Each legend's glow and sparks: the ground glow, then three colours for what rises round it.
  const GLOW = { fire: ['#ff8a2a', '#ffb347', '#ff5a1f', '#ffd27a'], ice: ['#9fdcff', '#e8f8ff', '#bfe9ff', '#ffffff'], ghost: ['#a06bff', '#c9a8ff', '#7a4ad1', '#e2ccff'], electric: ['#ffe14d', '#fff3a0', '#ffd000', '#ffffff'] };
  // Where people stop to watch Pinewood's screens (facing up).
  // Release 16e: Verdant Valley is 176 × 150 and Pinewood Village moved by (80, 74) (static/wild-map.js VALLEY_SHIFT).
  const SCREEN_SPOTS = [[153, 126], [155, 126], [154, 127], [135, 118], [146, 118]];
  // Officer Jenny's patrol, along the valley's paths (she turns back now and then).
  const PATROL = [[111, 121], [111, 112], [111, 100], [111, 86], [90, 86], [70, 86], [60, 86], [55, 86], [55, 70], [55, 50], [57, 44], [75, 44], [88, 44], [88, 50], [100, 50], [111, 50], [111, 64], [111, 76], [130, 76], [150, 76], [150, 62], [150, 76], [111, 76], [111, 100], [111, 114]];
  const HIDDEN = ['shore', 'glade', 'cave', 'depths'];

  function create(h) {
    // h: { maps, map(), player, buddy(), sheet(look), monIcon(dex), ctx() }
    const groups = new Map();
    const sights = []; // Pokémon that rest, swim, play or appear (not with a trainer)
    let lastRoll = 0, lastSocial = 0, cam = { ox: 0, oy: 0, bw: 320, bh: 240 };
    const pairs = new Map(); // "a|b" -> { rolled, last }
    let roam = null; // release 19j: the wild Pokémon living on the map (static/wild-roam.js)

    // ------------------------------------------------------------ where a group may walk
    const tileOk = (m, def, x, y) => {
      if (x < 0 || y < 0 || x >= m.w || y >= m.h || !m.walk(x, y)) return false;
      const t = m.t[y][x];
      if ('OgNUVe'.includes(t)) return false; // doors, hidden gaps, the cave mouth and ways out
      if (def.sidewalk && t === 'A') return false; // release 25b: city people keep to the pavements and the crossings
      const z = m.z[y][x];
      if (def.zones === '*' ? HIDDEN.includes(z) : !def.zones.includes(z)) return false;
      if (m.npcs.some((n) => (n.x === x && n.y === y) || (n.blocks && n.blocks[0] === x && n.blocks[1] === y))) return false;
      if (privateTiles(m).has(`${x},${y}`)) return false;
      return true;
    };
    // House yards and their paths: the owner's, not for passers-by.
    const priv = new Map();
    function privateTiles(m) {
      if (!priv.has(m.id)) {
        const s = new Set();
        for (const hs of m.houses || []) { hs.yard.forEach(([x, y]) => s.add(`${x},${y}`)); for (let y = hs.door[1] + 1; y <= hs.gate[1]; y++) s.add(`${hs.door[0]},${y}`); }
        priv.set(m.id, s);
      }
      return priv.get(m.id);
    }
    const cands = new Map();
    function candidates(m, def) {
      const k = `${m.id}|${def.id}`;
      if (!cands.has(k)) {
        const all = [], onPath = [];
        for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) if (tileOk(m, def, x, y)) { all.push([x, y]); if ('PLQ'.includes(m.t[y][x])) onPath.push([x, y]); }
        cands.set(k, { all, path: onPath.length ? onPath : all });
      }
      return cands.get(k);
    }
    function route(m, def, from, to, limit = 4000) {
      const key = (x, y) => y * m.w + x;
      const prev = new Map([[key(from[0], from[1]), -1]]);
      const q = [from]; let found = false;
      while (q.length && prev.size < limit) {
        const [x, y] = q.shift();
        if (x === to[0] && y === to[1]) { found = true; break; }
        for (const [dx, dy] of Object.values(DIRS)) {
          const nx = x + dx, ny = y + dy, k = key(nx, ny);
          if (prev.has(k) || !tileOk(m, def, nx, ny)) continue;
          prev.set(k, key(x, y)); q.push([nx, ny]);
        }
      }
      if (!found) return null;
      const out = []; let k = key(to[0], to[1]);
      while (k !== key(from[0], from[1])) { out.unshift([k % m.w, Math.floor(k / m.w)]); k = prev.get(k); }
      return out;
    }
    // Tiles taken: every NPC, the player and the Buddy (NPCs step round them; the player walks through NPCs).
    function taken(mapId, except) {
      const s = new Set();
      for (const g of groups.values()) if (g.present && g.def.map === mapId) for (const e of g.members) if (e !== except) { s.add(`${e.x},${e.y}`); }
      for (const e of sights) if (e.present && e.map === mapId && e !== except) s.add(`${e.x},${e.y}`);
      if (roam) for (const k of roam.occupied(mapId, except)) s.add(k);
      const P = h.player();
      if (P.map === mapId) { s.add(`${P.x},${P.y}`); const B = h.buddy(); if (B && B.map === mapId) s.add(`${B.x},${B.y}`); }
      return s;
    }
    const inView = (x, y, pad = 2) => x * T > cam.ox - pad * T && x * T < cam.ox + cam.bw + pad * T && y * T > cam.oy - pad * T && y * T < cam.oy + cam.bh + pad * T;

    // ------------------------------------------------------------ people and Pokémon
    function ent(spec) {
      return Object.assign({ x: 0, y: 0, px: 0, py: 0, fx: 0, fy: 0, t: 1, moving: false, speed: 1.5, dir: 'down', frame: 0, seed: Math.random() * 5000, emote: '', emoteUntil: 0, gestureUntil: 0, blinkAt: 0, blinkUntil: 0, hopUntil: 0, look: '', mon: 0 }, spec);
    }
    function place(e, x, y, dir) { Object.assign(e, { x, y, px: x * T, py: y * T, fx: x, fy: y, t: 1, moving: false }); if (dir) e.dir = dir; }
    // ------------------------------------------------------------ the trail spawn cooldown (release 19m)
    // The owner, 23 Nov 2026: "Add a Trail Spawn Cooldown System to prevent Pokémon from repeatedly spawning in the same
    // area or walking back and forth along the same trail."
    //   spawning   where a Pokémon has just come out, no other comes out within 8 tiles for 90 seconds, and the same
    //              kind not within 20 tiles for 3 minutes (`spawnCool`, `spawnMark`; ambient, wildlife).
    //   walking    each one remembers the tiles it walked; for 45 seconds it would rather go somewhere fresh, keeps on
    //              the way it was heading, and only turns straight back when there is nowhere else (`pickStep`).
    //   going to   a group or a wanderer doesn't head for a place it was at in the last minute (`freshDest`).
    const TRAIL_COOL = 45000, SPAWN_NEAR = 8, SPAWN_COOL = 90000, SAME_NEAR = 20, SAME_COOL = 180000, DEST_COOL = 60000;
    const spawnLog = [];
    function spawnCool(mapId, x, y, mon, now) {
      return spawnLog.some((s) => s.map === mapId && ((now - s.at < SPAWN_COOL && Math.abs(s.x - x) + Math.abs(s.y - y) < SPAWN_NEAR) || (mon && s.mon === mon && now - s.at < SAME_COOL && Math.abs(s.x - x) + Math.abs(s.y - y) < SAME_NEAR)));
    }
    function spawnMark(mapId, x, y, mon, now) {
      spawnLog.push({ map: mapId, x, y, mon, at: now });
      while (spawnLog.length > 60 || (spawnLog.length && now - spawnLog[0].at > SAME_COOL)) spawnLog.shift();
    }
    const walkedAt = (e, x, y, now) => { const t = e.walked && e.walked.get(`${x},${y}`); return t == null ? Infinity : now - t; };
    // The best next tile: fresh ground first, then onward the way it was going, never straight back if it can help it.
    function pickStep(e, opts, now) {
      if (!opts.length) return null;
      let best = null, bestS = -Infinity;
      for (const o of opts) {
        let s = Math.min(walkedAt(e, o[0], o[1], now), TRAIL_COOL) / TRAIL_COOL;
        if (e.prevTile && e.prevTile[0] === o[0] && e.prevTile[1] === o[1]) s -= 0.7;
        if (e.heading && o[0] - e.x === e.heading[0] && o[1] - e.y === e.heading[1]) s += 0.25;
        s += Math.random() * 0.3;
        if (s > bestS) { bestS = s; best = o; }
      }
      return best;
    }
    // A place to go: not one of its last few places, not on ground it walked a moment ago.
    function freshDest(e, cands, now) {
      const recent = (e.dests || []).filter((d) => now - d.at < DEST_COOL);
      const ok = cands.filter(([x, y]) => !recent.some((d) => Math.abs(d.x - x) + Math.abs(d.y - y) < 4) && walkedAt(e, x, y, now) > TRAIL_COOL);
      const to = (ok.length ? ok : cands)[Math.floor(Math.random() * (ok.length ? ok : cands).length)];
      if (to) { e.dests = recent.concat([{ x: to[0], y: to[1], at: now }]).slice(-6); }
      return to;
    }

    // Release 19j (the owner: "Movement should not start or stop abruptly"): a step from standing starts slowly and
    // picks up speed (heavy Pokémon take longer, small ones less), and the last step of a walk slows to a stop.
    function stepTo(e, x, y, speed, last) {
      e.dir = dirTo(e.x, e.y, x, y);
      if (e.mon && h.mons && !e.acc) { const g = h.mons.gait(e.mon); e.acc = g.heavy ? 800 : g.light ? 260 : 420; }
      // Its trail (release 19m): where it came from, which way it is heading, and when it walked each tile.
      const now = performance.now();
      e.prevTile = [e.x, e.y]; e.heading = [Math.sign(x - e.x), Math.sign(y - e.y)];
      if (!e.walked) e.walked = new Map();
      e.walked.set(`${e.x},${e.y}`, now); e.walked.set(`${x},${y}`, now);
      if (e.walked.size > 48) for (const [k, t] of e.walked) if (now - t > TRAIL_COOL || e.walked.size > 48) e.walked.delete(k); else break;
      Object.assign(e, { fx: e.x, fy: e.y, x, y, t: 0, moving: true, speed, last: !!last });
    }
    function advance(e, dt) {
      if (!e.moving) { if (e.pace) e.pace = Math.max(0, e.pace - dt / 260); return; }
      e.pace = Math.min(1, (e.pace || 0) + dt / (e.acc || 420));
      let rate = e.speed * (0.45 + 0.55 * e.pace);
      if (e.last) rate *= Math.max(0.45, 1.3 - e.t);
      e.t = Math.min(1, e.t + (dt / 1000) * rate);
      e.px = (e.fx + (e.x - e.fx) * e.t) * T; e.py = (e.fy + (e.y - e.fy) * e.t) * T;
      e.frame = window.WAPeople ? window.WAPeople.walkFrame(((e.x + e.y) % 2 ? 0 : 0.5) + e.t * 0.5) : e.t < 0.5 ? ((e.x + e.y) % 2 ? 1 : 2) : 0; // release 28c
      if (e.t >= 1) { e.moving = false; e.frame = 0; e.px = e.x * T; e.py = e.y * T; }
    }
    // One step toward a tile (the nearest free neighbour that gets closer), or a short way round.
    function chase(m, def, e, tx, ty, speed, busy) {
      if (e.moving || (e.x === tx && e.y === ty)) return;
      const opts = Object.values(DIRS).map(([dx, dy]) => [e.x + dx, e.y + dy]).filter(([x, y]) => tileOk(m, def, x, y) && !busy.has(`${x},${y}`));
      const d0 = Math.abs(tx - e.x) + Math.abs(ty - e.y);
      const best = opts.map((p) => [p, Math.abs(tx - p[0]) + Math.abs(ty - p[1])]).filter(([, d]) => d < d0).sort((a, b) => a[1] - b[1])[0];
      if (best) { stepTo(e, best[0][0], best[0][1], speed); busy.add(`${best[0][0]},${best[0][1]}`); }
    }

    function makeGroup(def) {
      const g = { def, present: false, leaving: false, show: 'people', members: def.members.map((s) => ent({ look: s.look || '', mon: s.mon || 0, role: s.role || 'lead', scale: s.scale || 1, slow: !!s.slow, wear: s.wear || null })), state: 'pause', until: 0, route: [], trail: [], ahead: false, aheadUntil: 0, lastTalk: 0, waited: 0, patrolI: 0, patrolStep: 1, next: 0 };
      g.lead = g.members[0];
      g.all = g.members;
      return g;
    }
    for (const def of ROSTER) groups.set(def.id, makeGroup(def));

    function spawn(g, now) {
      const m = h.maps[g.def.map];
      // Release 37a (the owner: "npc character in each region and their pokemon should NOT appear both at the same time"):
      // each time a group comes out it is its people or its Pokémon, never both together.
      const ppl = g.all.filter((e) => e.look), mons = g.all.filter((e) => e.mon);
      g.show = ppl.length && mons.length ? (Math.random() < 0.5 ? 'people' : 'mons') : ppl.length ? 'people' : 'mons';
      g.members = g.show === 'people' ? ppl : mons;
      g.lead = g.members[0];
      const c = candidates(m, g.def);
      const busy = taken(m.id);
      const P = h.player();
      const others = [...groups.values()].filter((o) => o !== g && o.present && o.def.map === m.id);
      let spot = null;
      for (let i = 0; i < 60 && !spot; i++) {
        const s = pick(c.path.length && g.def.paths ? c.path : c.all);
        if (busy.has(`${s[0]},${s[1]}`)) continue;
        if (P.map === m.id && inView(s[0], s[1], 1) && i < 50) continue; // out of sight if possible
        if (others.some((o) => Math.abs(o.lead.x - s[0]) + Math.abs(o.lead.y - s[1]) < 8) && i < 40) continue;
        spot = s;
      }
      if (!spot) return false;
      place(g.lead, spot[0], spot[1], pick(Object.keys(DIRS)));
      busy.add(`${spot[0]},${spot[1]}`);
      for (const e of g.members.slice(1)) {
        const near = Object.values(DIRS).map(([dx, dy]) => [spot[0] + dx, spot[1] + dy]).find(([x, y]) => tileOk(m, g.def, x, y) && !busy.has(`${x},${y}`)) || spot;
        place(e, near[0], near[1], g.lead.dir); busy.add(`${near[0]},${near[1]}`);
      }
      Object.assign(g, { present: true, leaving: false, state: 'pause', until: now + rnd(500, 2500), route: [], trail: [], waited: 0 });
      if (g.def.patrol) g.patrolI = Math.floor(Math.random() * PATROL.length);
      return true;
    }

    // Which groups are out: re-chosen every 30–90 s per place, never more than MAX_GROUPS at once.
    function rotate(now) {
      const want = new Set();
      for (const slot of SLOTS) {
        if (slot.length === 1) { if (Math.random() < 0.55) want.add(slot[0]); continue; }
        const n = Math.random() < 0.15 ? 0 : Math.random() < 0.6 ? 1 : 2;
        [...slot].sort(() => Math.random() - 0.5).slice(0, n).forEach((id) => want.add(id));
      }
      [...want].slice(MAX_GROUPS).forEach((id) => want.delete(id));
      for (const g of groups.values()) {
        if (want.has(g.def.id) && !g.present) spawn(g, now);
        else if (!want.has(g.def.id) && g.present) g.leaving = true;
        else if (want.has(g.def.id)) g.leaving = false;
      }
      // Resting Pokémon too.
      for (const s of sights) if (s.rotates) { s.want = Math.random() < s.chance; if (s.want && !s.present) showSight(s); else if (!s.want && s.present) s.leaving = true; }
    }

    // ------------------------------------------------------------ a group's walk
    function newDest(g, m, now) {
      const def = g.def;
      if (def.patrol) {
        if (Math.random() < 0.12) g.patrolStep *= -1; // she turns back now and then
        g.patrolI = (g.patrolI + g.patrolStep + PATROL.length) % PATROL.length;
        const [px, py] = PATROL[g.patrolI];
        const near = tileOk(m, def, px, py) ? [px, py] : candidates(m, def).path.reduce((b, p) => (Math.abs(p[0] - px) + Math.abs(p[1] - py) < Math.abs(b[0] - px) + Math.abs(b[1] - py) ? p : b));
        return near;
      }
      const c = candidates(m, def);
      const pool = def.paths ? c.path : c.all;
      const others = [...groups.values()].filter((o) => o !== g && o.present && o.def.map === m.id);
      // People who like screens stop in front of one now and then.
      g.watch = false;
      if (def.screens && m.id === 'valley' && Math.random() < 0.3) {
        const s = SCREEN_SPOTS.filter(([x, y]) => tileOk(m, def, x, y));
        if (s.length) { g.watch = true; return pick(s); }
      }
      // Now and then a group heads toward another one it could meet (they may stop to talk, or just pass).
      const reach = others.filter((o) => o.state !== 'talk' && (def.zones === '*' || o.def.zones === '*' || o.def.zones.some((z) => def.zones.includes(z))));
      if (reach.length && Math.random() < 0.3) {
        const o = pick(reach);
        const near = pool.filter((s) => Math.abs(s[0] - o.lead.x) + Math.abs(s[1] - o.lead.y) <= 3);
        if (near.length) return pick(near);
      }
      const fine = [];
      for (let i = 0; i < 40 && fine.length < 8; i++) {
        const s = pick(pool);
        const d = Math.abs(s[0] - g.lead.x) + Math.abs(s[1] - g.lead.y);
        const far = def.zones === '*' ? d >= 6 && d <= 22 : d >= 3 && d <= 12;
        if (!far) continue;
        if (others.some((o) => Math.abs(o.lead.x - s[0]) + Math.abs(o.lead.y - s[1]) < 5) && i < 30) continue; // keep groups apart
        fine.push(s);
      }
      return fine.length ? freshDest(g, fine, now) : pick(pool); // release 19m: not back where it just was
    }

    function groupUpdate(g, now, dt) {
      const m = h.maps[g.def.map];
      for (const e of g.members) advance(e, dt);
      const P = h.player();
      const here = P.map === m.id;
      // Leaving: once out of sight, gone.
      if (g.leaving && (!here || !g.members.some((e) => inView(e.x, e.y, 2)))) { g.present = false; g.leaving = false; return; }
      const L = g.lead;
      const busy = taken(m.id, null);
      const speed = g.def.speed;
      if (g.state === 'talk') {
        if (now >= g.until) { g.state = g.route.length ? 'walk' : 'pause'; g.until = now + rnd(800, 2000); g.lastTalk = now; }
      } else if (g.state === 'pause') {
        // Looking around while it stands (Tracey, Ash; Gary turns about).
        if (!g.watch && (g.def.observe || g.def.turns || g.def.kind === 'rocket') && Math.random() < dt / 1600) L.dir = pick(Object.keys(DIRS));
        if (g.def.kind === 'rocket' && Math.random() < dt / 2600) { const who = pick(g.members.slice(0, 2)); who.gestureUntil = now + 700; }
        if (g.def.kind === 'duo' && g.members.length > 1 && g.members[1].look && Math.random() < dt / 3000) { const [a, b] = g.members; a.dir = dirTo(a.x, a.y, b.x, b.y); b.dir = dirTo(b.x, b.y, a.x, a.y); }
        if (now >= g.until) {
          const d = newDest(g, m, now);
          const r = d && route(m, g.def, [L.x, L.y], d);
          if (r && r.length) { g.route = r; g.state = 'walk'; g.waited = 0; } else g.until = now + rnd(1000, 3000);
        }
      } else if (g.state === 'walk' && !L.moving) {
        if (!g.route.length) { g.state = 'pause'; g.until = now + rnd(2000, 8000) * (g.def.observe ? 1.2 : 1) * (g.watch ? 1.6 : 1); if (g.watch) g.members.forEach((e) => { if (e.look) e.dir = 'up'; }); }
        else {
          // Wait for anyone who fell behind (Misty waits for Togepi).
          const behind = g.members.slice(1).some((e) => dist(e, L) > 3);
          const [nx, ny] = g.route[0];
          if (behind && Math.random() < 0.85) { /* wait a moment */ }
          else if (g.members.some((e) => e !== L && e.x === nx && e.y === ny && !e.moving)) {
            // One of its own group is in the way: they swap places.
            const e = g.members.find((o) => o !== L && o.x === nx && o.y === ny);
            g.route.shift();
            g.trail.unshift([L.x, L.y]); g.trail.length = Math.min(g.trail.length, 8);
            const [ox2, oy2] = [L.x, L.y];
            stepTo(L, nx, ny, speed); stepTo(e, ox2, oy2, speed);
          } else if (busy.has(`${nx},${ny}`)) {
            g.waited += dt;
            if (g.waited > 1200) { g.route = []; g.state = 'pause'; g.until = now + rnd(300, 900); }
          } else {
            g.waited = 0;
            g.route.shift();
            g.trail.unshift([L.x, L.y]); g.trail.length = Math.min(g.trail.length, 8);
            stepTo(L, nx, ny, speed, !g.route.length); busy.add(`${nx},${ny}`);
          }
        }
      }
      // Pikachu runs ahead now and then, then comes back.
      if (now >= g.aheadUntil) { g.ahead = !g.ahead && Math.random() < 0.5; g.aheadUntil = now + (g.ahead ? rnd(2500, 4500) : rnd(4000, 9000)); }
      // The rest of the group.
      g.members.slice(1).forEach((e, i) => {
        if (e.moving) return;
        const d = dist(e, L);
        if (d > 8) { // too far: back beside the leader at once (never lost)
          const near = Object.values(DIRS).map(([dx, dy]) => [L.x + dx, L.y + dy]).find(([x, y]) => tileOk(m, g.def, x, y) && !busy.has(`${x},${y}`));
          if (near) place(e, near[0], near[1], L.dir);
          return;
        }
        let target = g.trail[i] || g.trail[0] || [L.x, L.y];
        const stopped = g.state !== 'walk';
        if (e.role === 'beside' && stopped) {
          const [dx, dy] = DIRS[L.dir];
          const sides = [[L.x - dy, L.y + dx], [L.x + dy, L.y - dx]].filter(([x, y]) => tileOk(m, g.def, x, y));
          if (sides.length) target = sides[0];
        } else if (e.role === 'ahead' && g.ahead && g.route.length > 1) {
          target = g.route[Math.min(2, g.route.length - 1)];
        } else if (e.role === 'ahead' && stopped && g.ahead) {
          const [dx, dy] = DIRS[L.dir]; target = [L.x + dx * 2, L.y + dy * 2];
        } else if ((e.role === 'circle' || e.role === 'roam') && stopped) {
          if (!e.spot || now > e.spotUntil) {
            const ring = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1], [2, 0], [0, 2], [-2, 0], [0, -2]].map(([dx, dy]) => [L.x + dx, L.y + dy]).filter(([x, y]) => tileOk(m, g.def, x, y));
            e.spot = ring.length ? pick(ring) : [L.x, L.y]; e.spotUntil = now + rnd(1500, 3200);
          }
          target = e.spot;
        } else if (e.role === 'roam' && !stopped && Math.random() < 0.002 * dt / 16) {
          e.dir = pick(Object.keys(DIRS));
        }
        const sp = speed * (d > 2 ? 1.45 : 1) * (e.slow ? 0.7 : 1) * (e.role === 'ahead' && g.ahead ? 1.6 : 1);
        chase(m, g.def, e, target[0], target[1], sp, busy);
        if (!e.moving && stopped && g.state !== 'talk' && Math.random() < dt / 4000) e.dir = Math.random() < 0.6 ? dirTo(e.x, e.y, L.x, L.y) : pick(Object.keys(DIRS));
      });
    }

    // ------------------------------------------------------------ meeting each other
    function social(now) {
      const list = [...groups.values()].filter((g) => g.present && !g.leaving);
      for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
        const a = list[i], b = list[j];
        if (a.def.map !== b.def.map) continue;
        const k = `${a.def.id}|${b.def.id}`;
        const p = pairs.get(k) || { rolled: false, last: 0 };
        const d = dist(a.lead, b.lead);
        if (d > 6) { p.rolled = false; pairs.set(k, p); continue; }
        if (d > 3 || p.rolled || a.state === 'talk' || b.state === 'talk') { pairs.set(k, p); continue; }
        p.rolled = true; pairs.set(k, p);
        if (now - p.last < 90000 || now - a.lastTalk < 25000 || now - b.lastTalk < 25000) continue;
        if (Math.random() >= 0.3) continue; // most of the time they just walk past
        p.last = now;
        startTalk(a, b, now);
      }
    }
    function startTalk(a, b, now) {
      {
        const until = now + rnd(3000, 7000);
        for (const [g, o] of [[a, b], [b, a]]) {
          g.state = 'talk'; g.until = until; g.route = [];
          for (const e of g.members) {
            if (!e.moving) e.dir = dirTo(e.x, e.y, o.lead.x, o.lead.y);
            e.talk = { start: now, until, rocket: g.def.kind === 'rocket', other: o.def.kind === 'rocket' };
          }
        }
      }
    }
    // A roaming group passing someone standing still: they look at it for a moment.
    function nod(now) {
      const m = h.map();
      for (const g of groups.values()) {
        if (!g.present || g.def.map !== m.id) continue;
        for (const n of m.npcs) {
          if (n.mon || dist(n, g.lead) > 2) continue;
          if (now < (n._nodAt || 0)) continue;
          n._nodAt = now + 30000;
          if (Math.random() < 0.3) { n._lookTo = [g.lead.x, g.lead.y]; n._lookUntil = now + rnd(1500, 3500); }
        }
      }
    }

    // ------------------------------------------------------------ Pokémon that rest, swim, play or appear
    function sight(spec) { const s = ent(Object.assign({ present: false, rotates: true, chance: 0.5 }, spec)); sights.push(s); return s; }
    const snorlax = sight({ mon: 143, map: 'valley', motion: 'sleep', scale: 1.55, chance: 0.4, spots: [[100, 96], [130, 70], [80, 80], [74, 119], [160, 100]] });
    const lapras = sight({ mon: 131, map: 'valley', motion: 'swim', scale: 1.2, chance: 0.55, water: true });
    const skitty = sight({ mon: 300, map: 'valley', motion: 'play', rotates: false, zone: 'village', speed: 2.2 });
    const mewtwo = sight({ mon: 150, map: 'valley', motion: 'hover', scale: 1.3, rotates: false });
    function showSight(s) {
      const m = h.maps[s.map];
      if (s === snorlax) {
        const ok = s.spots.filter(([x, y]) => m.walk(x, y) && !'PLQ'.includes(m.t[y][x]) && !m.npcs.some((n) => n.x === x && n.y === y));
        const P = h.player();
        const spot = ok.filter(([x, y]) => !(P.map === s.map && inView(x, y, 1)))[0] || null;
        if (!spot) return;
        place(s, spot[0], spot[1], 'down');
      } else if (s === lapras) {
        const water = [];
        for (let y = 55; y < 83; y++) for (let x = 12; x < 48; x++) if (m.t[y][x] === 'W' && m.z[y][x] === 'lake') water.push([x, y]);
        const c = water.filter(([x, y]) => Math.abs(x - 24) + Math.abs(y - 62) < 8);
        const sp = pick(c.length ? c : water); place(s, sp[0], sp[1], 'left'); s.water = water; s.next = 0;
      } else if (s === skitty) {
        const ok = []; for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) if (m.z[y][x] === 'village' && m.walk(x, y) && 'LG'.includes(m.t[y][x]) && !m.npcs.some((n) => n.x === x && n.y === y)) ok.push([x, y]);
        s.ok = ok; const sp = pick(ok.filter(([x, y]) => y >= 118 && y <= 123 && x >= 108 && x <= 116)) || pick(ok); place(s, sp[0], sp[1], 'left');
      }
      s.present = true; s.leaving = false; s.next = 0;
    }
    function sightUpdate(s, now, dt) {
      advance(s, dt);
      const P = h.player();
      if (s.leaving && !(P.map === s.map && inView(s.x, s.y, 2))) { s.present = false; s.leaving = false; return; }
      if (s === lapras && !s.moving && now >= s.next) {
        // Swims slowly round the lake, resting now and then.
        if (Math.random() < 0.4) { s.next = now + rnd(2500, 6000); return; }
        const opts = Object.values(DIRS).map(([dx, dy]) => [s.x + dx, s.y + dy]).filter(([x, y]) => s.water.some((w) => w[0] === x && w[1] === y) && Math.abs(x - 12) + Math.abs(y - 12) < 7);
        if (opts.length) stepTo(s, ...pickStep(s, opts, now), 0.6, true);
        s.next = now + rnd(400, 1400);
      }
      if (s === skitty && !s.moving && now >= s.next) {
        // Plays: dashes a few tiles, stops, spins round, dashes again.
        if (Math.random() < 0.35) { s.dir = s.dir === 'left' ? 'right' : 'left'; s.hopUntil = now + 300; s.next = now + rnd(600, 1600); return; }
        const busy = taken(s.map, s);
        const opts = Object.values(DIRS).map(([dx, dy]) => [s.x + dx, s.y + dy]).filter(([x, y]) => s.ok.some((o) => o[0] === x && o[1] === y) && !busy.has(`${x},${y}`));
        if (opts.length) stepTo(s, ...pickStep(s, opts, now), s.speed);
        s.next = now + (Math.random() < 0.7 ? 60 : rnd(800, 2500));
      }
      if (s === mewtwo && now >= s.until) { s.present = false; }
    }
    // Mewtwo: once a day for each player, for a few seconds, somewhere the trainer can see it.
    let outSince = 0, mewtwoCheck = 0;
    function mewtwoMaybe(now) {
      const P = h.player();
      if (P.map !== 'valley') { outSince = 0; return; }
      if (!outSince) outSince = now;
      if (mewtwo.present || now - outSince < 90000 || now < mewtwoCheck) return;
      mewtwoCheck = now + 30000;
      const day = new Date(Date.now() + 8 * 3600 * 1000).toISOString().slice(0, 10); // Manila
      let seen = ''; try { seen = localStorage.getItem('wa-mewtwo') || ''; } catch (_) { /* private window */ }
      if (seen === day || Math.random() > 0.05) return;
      const m = h.maps.valley;
      const spots = [];
      for (let y = P.y - 7; y <= P.y + 7; y++) for (let x = P.x - 9; x <= P.x + 9; x++) { const d = Math.abs(x - P.x) + Math.abs(y - P.y); if (d >= 5 && d <= 9 && m.walk(x, y) && inView(x, y, -1)) spots.push([x, y]); }
      if (!spots.length) return;
      const sp = pick(spots); place(mewtwo, sp[0], sp[1], P.x > sp[0] ? 'right' : 'left');
      mewtwo.present = true; mewtwo.start = now; mewtwo.until = now + rnd(4000, 6000);
      try { localStorage.setItem('wa-mewtwo', day); } catch (_) { /* fine */ }
    }

    // ------------------------------------------------------------ the regions' ambient Pokémon (release 12a)
    const ambient = []; const groundCache = new Map();
    function ground(def) {
      const key = `${def.map}|${def.mon}`; if (groundCache.has(key)) return groundCache.get(key);
      const m = h.maps[def.map]; const ok = [];
      if (m) for (let y = 1; y < m.h - 1; y++) for (let x = 1; x < m.w - 1; x++) {
        if (!def.zones.includes(m.z[y][x]) || (!def.water && !m.walk(x, y)) || m.npcs.some((n) => n.x === x && n.y === y)) continue;
        if (def.far && [-2, -1, 0, 1, 2].some((dy) => [-2, -1, 0, 1, 2].some((dx) => m.t[y + dy] && m.t[y + dy][x + dx] && m.t[y + dy][x + dx] !== 'W'))) continue;
        if (def.on && !def.on.includes(m.t[y][x])) continue;
        if (def.near && ![[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]].some(([dx, dy]) => def.near.includes(m.t[y + dy][x + dx]))) continue;
        ok.push([x, y]);
      }
      const set = new Set(ok.map(([x, y]) => `${x},${y}`));
      const g = { ok, set }; groundCache.set(key, g); return g;
    }
    for (const def of AMBIENT) for (let i = 0; i < def.count; i++) ambient.push(ent({ mon: def.mon, map: def.map, def, motion: def.motion, present: false, next: performance.now() + rnd(1000, 30000) }));
    function ambientUpdate(e, now, dt) {
      const P = h.player();
      if (!e.present) {
        // Comes out somewhere the trainer isn't looking, after a while.
        if (now < e.next) return;
        const g = ground(e.def); if (!g.ok.length) { e.next = now + 60000; return; }
        const busy = taken(e.map, e);
        const free = g.ok.filter(([x, y]) => !busy.has(`${x},${y}`) && !(P.map === e.map && inView(x, y, 1)));
        const cool = free.filter(([x, y]) => !spawnCool(e.map, x, y, e.mon, now)); // release 19m: not where one just came out
        if (!cool.length) { e.next = now + 5000; return; }
        const sp = pick(cool); place(e, sp[0], sp[1], pick(['left', 'right'])); spawnMark(e.map, sp[0], sp[1], e.mon, now); e.walked = null;
        e.present = true; e.leaving = false; e.stayUntil = now + rnd(60000, 180000); e.next = now + rnd(500, 2500);
        return;
      }
      advance(e, dt);
      if (!e.leaving && now >= e.stayUntil) e.leaving = true;
      if (e.leaving && !(P.map === e.map && inView(e.x, e.y, 2))) { e.present = false; e.next = now + rnd(20000, 90000); return; }
      if (e.moving || now < e.next) return;
      if (now < (e.greetUntil || 0)) return;
      if (e.def.jump && Math.random() < 0.08) { e.jumpAt = now; e.next = now + rnd(1500, 3000); return; }
      // Rests a while, or wanders a step or two on its own ground.
      if (Math.random() < 0.4) { e.next = now + rnd(1500, 5000); if (Math.random() < 0.3) e.dir = e.dir === 'left' ? 'right' : 'left'; return; }
      const g = ground(e.def), busy = taken(e.map, e);
      const opts = Object.values(DIRS).map(([dx, dy]) => [e.x + dx, e.y + dy]).filter(([x, y]) => g.set.has(`${x},${y}`) && !busy.has(`${x},${y}`));
      if (opts.length) stepTo(e, ...pickStep(e, opts, now), e.def.speed, true);
      e.next = now + rnd(300, 1400);
    }
    // Two ambient Pokémon side by side greet each other (a ♥ each, facing one another), now and then.
    function ambientSocial(now) {
      const here = ambient.filter((e) => e.present && !e.moving);
      for (let i = 0; i < here.length; i++) for (let j = i + 1; j < here.length; j++) {
        const a = here[i], b = here[j];
        if (a.map !== b.map || dist(a, b) > 1 || now < (a.greetNext || 0) || now < (b.greetNext || 0)) continue;
        const until = now + rnd(1800, 3200);
        for (const [x, o] of [[a, b], [b, a]]) { x.dir = o.x > x.x ? 'right' : 'left'; x.greetUntil = until; x.greetNext = now + rnd(25000, 60000); }
      }
    }
    // The legendary sighting: once in a long while, near its place, for a few seconds.
    const legends = LEGENDS.map((def) => ent({ mon: def.mon, map: def.map, def, present: false, motion: 'walk', scale: 1.35 }));
    let legendCheck = 0;
    function legendMaybe(now) {
      const P = h.player();
      if (now < legendCheck) return;
      legendCheck = now + 20000;
      for (const L of legends) {
        if (L.present || P.map !== L.map) continue;
        const m = h.maps[L.map];
        const zoneHere = m.z[P.y] && m.z[P.y][P.x];
        if (!L.def.zones.includes(zoneHere)) continue;
        let last = 0; try { last = Number(localStorage.getItem(L.def.key) || 0); } catch (_) { /* private window */ }
        if (Date.now() - last < 15 * 60 * 1000 || Math.random() > 0.04) continue;
        const g = ground(L.def);
        const spots = g.ok.filter(([x, y]) => { const d = Math.abs(x - P.x) + Math.abs(y - P.y); return d >= 4 && d <= 10 && inView(x, y, -1); });
        if (!spots.length) continue;
        const sp = pick(spots); place(L, sp[0], sp[1], P.x > sp[0] ? 'right' : 'left');
        // A walk along its ground: up to eight steps, each to a neighbouring tile it hasn't been on.
        const route = []; let cur = sp; const seen = new Set([`${cur[0]},${cur[1]}`]);
        for (let k = 0; k < 8; k++) { const nx = Object.values(DIRS).map(([dx, dy]) => [cur[0] + dx, cur[1] + dy]).filter(([x, y]) => g.set.has(`${x},${y}`) && !seen.has(`${x},${y}`)); if (!nx.length) break; cur = pick(nx); seen.add(`${cur[0]},${cur[1]}`); route.push(cur); }
        Object.assign(L, { present: true, start: now, until: now + rnd(8000, 11000), route, next: now + 1400 });
        try { localStorage.setItem(L.def.key, String(Date.now())); } catch (_) { /* fine */ }
        if (L.def.stays) L.route = [];
        if (h.toast) h.toast(L.def.msg, 3600);
      }
    }
    function legendUpdate(L, now, dt) {
      advance(L, dt);
      if (now >= L.until) { L.present = false; return; }
      if (!L.moving && now >= L.next && L.route.length && now < L.until - 1500) { const [x, y] = L.route.shift(); stepTo(L, x, y, 1.6); L.next = now + rnd(250, 700); }
    }

    // ------------------------------------------------------------ Pokémon living at a trainer's house (release 10i)
    // Each wanders its own yard (inside the fence), rests now and then, and moves its own way.
    const yards = new Map();
    const bigInYard = (dex) => !!(h.mons && h.mons.size(dex) > 24);
    function setYards(list) {
      const keep = new Set();
      for (const hs of list) {
        for (const mon of hs.mons) {
          const k = `${hs.house}:${mon.id}`; keep.add(k);
          if (yards.has(k)) continue;
          const e = ent({ mon: mon.dex, shiny: mon.shiny, map: hs.map || 'valley', yard: hs.yard, motion: (MOTION[mon.dex] !== 'swim' && MOTION[mon.dex]) || (['upright', 'quadruped', 'humanoid', 'armor', 'legs'].includes(mon.shape) ? 'hop' : 'float'), rest: false, next: 0, flipAt: 0 });
          // Release 17d: a big Pokémon keeps off the row by the house (it would stand against the wall and the door).
          const roomy = bigInYard(mon.dex) ? hs.yard.filter(([, y]) => y > Math.min(...hs.yard.map((t) => t[1]))) : hs.yard;
          e.yard = roomy.length ? roomy : hs.yard;
          const free = e.yard.filter(([x, y]) => ![...yards.values()].some((o) => o.x === x && o.y === y));
          const sp = pick(free.length ? free : e.yard); place(e, sp[0], sp[1], pick(['left', 'right']));
          yards.set(k, e);
        }
      }
      for (const k of [...yards.keys()]) if (!keep.has(k)) yards.delete(k);
    }
    function yardUpdate(e, now, dt) {
      advance(e, dt);
      if (e.moving || now < e.next) return;
      if (Math.random() < 0.25) { e.rest = !e.rest; e.next = now + rnd(5000, 14000); return; } // some rest, some wander
      if (e.rest) { e.next = now + rnd(3000, 7000); if (Math.random() < 0.3) e.dir = e.dir === 'left' ? 'right' : 'left'; return; }
      const others = new Set([...yards.values()].filter((o) => o !== e).map((o) => `${o.x},${o.y}`));
      const opts = Object.values(DIRS).map(([dx, dy]) => [e.x + dx, e.y + dy]).filter(([x, y]) => e.yard.some((t) => t[0] === x && t[1] === y) && !others.has(`${x},${y}`));
      if (opts.length) stepTo(e, ...pickStep(e, opts, now), rnd(1.1, 2), true);
      e.next = now + (Math.random() < 0.5 ? rnd(200, 700) : rnd(1500, 4500));
    }

    // ------------------------------------------------------------ the update, every frame
    function update(dt, now, view) {
      if (view) cam = view;
      if (now >= lastRoll) { rotate(now); lastRoll = now + rnd(30000, 90000); }
      const P = h.player();
      for (const g of groups.values()) if (g.present) groupUpdate(g, now, dt);
      for (const s of sights) if (s.present) sightUpdate(s, now, dt);
      for (const e of yards.values()) yardUpdate(e, now, dt);
      for (const e of ambient) if (e.present || P.map === e.map) ambientUpdate(e, now, dt);
      for (const L of legends) if (L.present) legendUpdate(L, now, dt);
      legendMaybe(now);
      if (!skitty.present) showSight(skitty);
      if (now >= lastSocial) { social(now); nod(now); ambientSocial(now); lastSocial = now + 400; }
      mewtwoMaybe(now);
      if (roam) roam.update(dt, now);
      void P;
    }

    // ------------------------------------------------------------ drawing
    // (release 41, the owner: "wipe out all the bugs happening on our pokemon npcs such as lapras swimming on a land"):
    // swimming only in water; on land the same Pokemon moves as it does on land
    function onLand(mapId, tx, ty, motion) {
      if (motion !== 'swim') return motion;
      const m = (mapId && h.maps ? h.maps[mapId] : null) || (h.map ? h.map() : null);
      const t = m && m.t[Math.round(ty)] && m.t[Math.round(ty)][Math.round(tx)];
      return t === 'W' || t === '5' || t === 'a' || t === 'I' ? 'swim' : '';
    }
    function shadow(c, x, y, r) { c.globalAlpha = 0.22; c.fillStyle = '#000'; c.beginPath(); c.ellipse(x + 8, y + 16, r, r * 0.34, 0, 0, Math.PI * 2); c.fill(); c.globalAlpha = 1; }
    // A Pokémon with its own little movements (bounce, sway, wag, hop, float, sleep, swim, hover, play).
    function drawPoke(c, im, x, y, o, now) {
      // Release 17d: by species (size, idle animation, walking, flying ...), see static/wild-mons.js.
      // Release 19j: with its `body`, so its legs keep time with its steps, it turns round naturally and so on.
      if (h.mons && im && im.dex && h.mons.draw(c, im.dex, !!im.shinyMon, x, y, { moving: o.moving, flip: o.flip, seed: o.seed, motion: ['sleep', 'swim', 'hover', 'soar'].includes(o.motion) ? o.motion : '', back: o.back, hop: o.hop, alpha: o.alpha, cap: o.cap, body: o.body, emerge: o.emerge, far: o.far, alt: o.alt, perch: o.perch, wear: o.wear, dir: o.dir }, now)) return;
      if (!im || !im.complete || !im.naturalWidth) return;
      const k = (now + (o.seed || 0)), kind = o.moving ? 'walk' : o.motion || 'bob';
      let lift = 0, rot = 0, sx = 1, sy = 1;
      switch (kind) {
        case 'walk': lift = Math.floor(now / 120) % 2; break;
        case 'perky': { const p = k % 2600; lift = p < 260 ? Math.round(Math.sin((p / 260) * Math.PI) * 3) : 0; if (p > 1300 && p < 1600) rot = Math.sin(p / 25) * 0.09; break; }
        case 'sway': rot = Math.sin(k / 650) * 0.06; break;
        case 'wag': { const p = k % 3200; rot = p < 700 ? Math.sin(p / 45) * 0.08 : 0; lift = p > 2000 && p < 2150 ? 1 : 0; break; }
        case 'bounce': lift = Math.round(Math.abs(Math.sin(k / 280)) * 2); sy = lift ? 1 : 0.94; sx = lift ? 1 : 1.04; break;
        case 'hop': { const p = k % 1900; lift = p < 300 ? Math.round(Math.sin((p / 300) * Math.PI) * 3) : 0; if (p > 900 && p < 1400) rot = (Math.floor(k / 3800) % 2 ? 1 : -1) * 0.13; break; }
        case 'float': lift = 3 + Math.round(Math.sin(k / 420) * 2); break;
        case 'sleep': sy = 1 + Math.sin(k / 950) * 0.035; sx = 1 + Math.sin(k / 950) * 0.02; break;
        case 'swim': lift = Math.round(Math.sin(k / 700) * 1.5) - 3; break;
        case 'hover': lift = 6 + Math.round(Math.sin(k / 300) * 3); break;
        case 'play': { const p = k % 900; lift = p < 200 ? Math.round(Math.sin((p / 200) * Math.PI) * 2) : 0; rot = Math.sin(k / 120) * 0.05; break; }
        default: lift = Math.floor(k / 500) % 2;
      }
      if (o.hop) lift += 2;
      const sc = o.scale || 1;
      const w = im.big ? 30 : im.naturalWidth, hh = im.big ? 30 : im.naturalHeight;
      if (kind !== 'swim' && kind !== 'hover') shadow(c, x, y, 5 * sc);
      c.save();
      if (o.alpha != null) c.globalAlpha = o.alpha;
      c.translate(Math.round(x + 8), Math.round(y + 17 - lift));
      c.rotate(rot);
      c.scale((o.flip ? -1 : 1) * sx * sc, sy * sc);
      c.imageSmoothingEnabled = !!im.big;
      if (kind === 'swim') { c.beginPath(); c.rect(-w, -hh, w * 2, hh - 4); c.clip(); }
      c.drawImage(im, -w / 2, -hh, w, hh);
      c.restore(); c.imageSmoothingEnabled = false;
      if (kind === 'swim') { c.strokeStyle = 'rgba(255,255,255,.55)'; c.lineWidth = 1; const r = 7 + (Math.floor(now / 300) % 3); c.beginPath(); c.ellipse(x + 8, y + 15, r, r * 0.3, 0, 0, Math.PI * 2); c.stroke(); }
      if (kind === 'hover') { c.globalAlpha = 0.35 + Math.sin(now / 200) * 0.15; c.fillStyle = '#c58aff'; c.beginPath(); c.ellipse(x + 8, y + 15, 9, 3, 0, 0, Math.PI * 2); c.fill(); c.globalAlpha = 1; }
    }
    // Little speech bubbles: "!" surprised, "…" talking, "♪" happy, "♥" (Pokémon), "z" asleep.
    function bubble(c, x, y, kind, now) {
      if (kind === 'z') {
        c.fillStyle = '#ffffff';
        for (let i = 0; i < 3; i++) { const p = ((now / 900) + i / 3) % 1; const zx = x + 12 + p * 8, zy = y - 4 - p * 14; const s = 2 + Math.round(p * 2); c.globalAlpha = 1 - p; c.fillRect(zx, zy, s + 1, 1); c.fillRect(zx + s, zy + 1, 1, 1); c.fillRect(zx, zy + s, s + 1, 1); c.fillRect(zx + Math.floor(s / 2), zy + Math.floor(s / 2), 1, 1); }
        c.globalAlpha = 1; return;
      }
      const bx = x + 3, by = y - 17;
      c.fillStyle = '#16131c'; c.fillRect(bx - 1, by - 1, 12, 9); c.fillStyle = '#ffffff'; c.fillRect(bx, by, 10, 7); c.fillRect(bx + 2, by + 7, 2, 1);
      if (kind === '!') { c.fillStyle = '#e33'; c.fillRect(bx + 4, by + 1, 2, 3); c.fillRect(bx + 4, by + 5, 2, 1); }
      else if (kind === '…') { c.fillStyle = '#3a3550'; const n = 1 + (Math.floor(now / 300) % 3); for (let i = 0; i < n; i++) c.fillRect(bx + 2 + i * 3, by + 3, 2, 2); }
      else if (kind === '♪') { c.fillStyle = '#3a6fd1'; c.fillRect(bx + 5, by + 1, 1, 4); c.fillRect(bx + 6, by + 1, 2, 1); c.fillRect(bx + 3, by + 4, 3, 2); }
      else if (kind === '♥') { c.fillStyle = '#e8467a'; c.fillRect(bx + 2, by + 2, 2, 2); c.fillRect(bx + 6, by + 2, 2, 2); c.fillRect(bx + 2, by + 3, 6, 2); c.fillRect(bx + 3, by + 5, 4, 1); c.fillRect(bx + 4, by + 6, 2, 1); }
      else if (kind === '?') { c.fillStyle = '#3a3550'; c.fillRect(bx + 3, by + 1, 4, 1); c.fillRect(bx + 6, by + 2, 1, 1); c.fillRect(bx + 4, by + 3, 2, 1); c.fillRect(bx + 4, by + 5, 2, 1); }
    }
    // A trainer's frame: 0 standing, 1–2 walking, 3 blinking, 4 a gesture.
    function trainerFrame(e, now) {
      if (e.moving) return e.frame;
      if (now >= e.blinkAt) { e.blinkUntil = now + 130; e.blinkAt = now + rnd(2200, 6500); }
      if (now < e.gestureUntil) return 4;
      if (now < e.blinkUntil) return 3;
      return 0;
    }
    // During a meeting: who says what.
    function talkState(e, now) {
      const t = e.talk; if (!t || now > t.until) { e.talk = null; return { emote: '', gesture: false, hop: false }; }
      const p = now - t.start;
      if (p < 800) {
        if (e.mon) return { emote: t.rocket || t.other ? '!' : '♥', gesture: false, hop: p < 300 };
        return { emote: (t.other || e.seed < 2500) && p < 450 ? '!' : '…', gesture: false, hop: false };
      }
      const slot = Math.floor((p + e.seed) / 1100) % 3;
      if (e.mon) return { emote: slot === 0 ? (t.rocket ? '!' : '♥') : '', gesture: false, hop: slot === 1 && (p % 1100) < 250 };
      return { emote: slot === 1 ? '…' : slot === 2 && t.rocket ? '♪' : '', gesture: t.rocket ? slot !== 1 : slot === 0 && (p % 1100) < 500, hop: false };
    }

    // Pushes everything to draw this frame into `things` (sorted by y with the rest of the world) and `over` (bubbles).
    function push(things, over, ox, oy, now) {
      const m = h.map();
      const c = h.ctx();
      // Release 19j: a Pokémon flying well up passes over roofs and trees, so it is drawn after them.
      const sortY = (e, base, cap) => (h.mons && e.mon && h.mons.aloft(e.mon, { cap }) ? 1e7 + e.py : base);
      const vis = (e) => { const x = e.px - ox, y = e.py - oy; return x > -40 && y > -48 && x < cam.bw + 40 && y < cam.bh + 40; };
      for (const g of groups.values()) {
        if (!g.present || g.def.map !== m.id) continue;
        for (const e of g.members) {
          if (!vis(e)) continue;
          const x = e.px - ox, y = e.py - oy;
          const ts = talkState(e, now);
          if (e.look) {
            const row = Math.max(0, ['down', 'up', 'left', 'right'].indexOf(e.dir));
            if (ts.gesture) e.gestureUntil = now + 120;
            const f = trainerFrame(e, now);
            const breathe = !e.moving && ((now + e.seed) % 3400) < 450 ? 1 : 0;
            things.push({ y: e.py + 15.3, draw: () => (h.person ? h.person(c, e.look, f * 16, row * 20, 16, 20, x, y - 6 + breathe, 16, 20) : c.drawImage(h.sheet(e.look), f * 16, row * 20, 16, 20, x, y - 6 + breathe, 16, 20)) }); // release 28c: the detailed sheet
          } else {
            const im = h.monIcon(e.mon);
            things.push({ y: sortY(e, e.py + 15), draw: () => drawPoke(c, im, x, y, { moving: e.moving, motion: onLand(e.map, e.x, e.y, MOTION[e.mon]), seed: e.seed, flip: e.dir === 'right', dir: e.dir, scale: e.scale, hop: ts.hop, body: e, wear: e.wear }, now) });
          }
          if (ts.emote) over.push(() => bubble(c, x, y - (e.mon ? 4 : 0), ts.emote, now));
        }
      }
      for (const s of sights) {
        if (!s.present || s.map !== m.id || !vis(s)) continue;
        const x = s.px - ox, y = s.py - oy;
        const im = h.monIcon(s.mon);
        let alpha = null;
        if (s === mewtwo) { const p = now - s.start, left = s.until - now; alpha = Math.max(0, Math.min(1, Math.min(p, left) / 500)); }
        things.push({ y: s.py + (s === lapras ? 8 : 15), draw: () => drawPoke(c, im, x, y, { moving: s.moving && s !== lapras, motion: s.motion, seed: s.seed, flip: s.dir === 'right', scale: s.scale, hop: now < s.hopUntil, alpha, body: s === mewtwo ? null : s }, now) });
        if (s === snorlax) over.push(() => bubble(c, x + 4, y - 6, 'z', now));
      }
      for (const e of ambient) {
        if (!e.present || e.map !== m.id || !vis(e)) continue;
        const x = e.px - ox, y = e.py - oy;
        const im = h.monIcon(e.mon);
        const greeting = now < (e.greetUntil || 0);
        const jp = e.jumpAt ? (now - e.jumpAt) / 900 : 2;
        if (jp < 1) {
          // A leap out of the water: up in an arc, a ring of splash where it left and where it lands.
          const lift = Math.sin(jp * Math.PI) * 14;
          things.push({ y: e.py + 15, draw: () => drawPoke(c, im, x, y - lift, { motion: 'bob', seed: e.seed, flip: e.dir === 'right', scale: 1 }, now) });
          over.push(() => { c.globalAlpha = 1 - jp; c.strokeStyle = '#ffffff'; c.lineWidth = 1.5; c.beginPath(); c.ellipse(x + 8, y + 15, 6 + jp * 10, 2 + jp * 3, 0, 0, Math.PI * 2); c.stroke();
            for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; c.fillStyle = '#e8f8ff'; c.fillRect(Math.round(x + 8 + Math.cos(a) * jp * 12), Math.round(y + 12 - Math.sin(jp * Math.PI) * 8 + Math.sin(a) * 3), 2, 2); } c.globalAlpha = 1; });
        } else things.push({ y: sortY(e, e.py + 15), draw: () => drawPoke(c, im, x, y, { moving: e.moving, motion: greeting ? 'hop' : e.def.water ? 'swim' : e.motion, seed: e.seed, flip: e.dir === 'right', dir: e.dir, scale: 1, body: e }, now) }); // release 20b: in the sea, swimming
        if (greeting) over.push(() => bubble(c, x, y - 4, '♥', now));
        else if (e.motion === 'sleep' && !e.moving) over.push(() => bubble(c, x + 2, y - 2, 'z', now));
      }
      for (const L of legends) {
        if (!L.present || L.map !== m.id || !vis(L)) continue;
        const x = L.px - ox, y = L.py - oy;
        const im = h.monIcon(L.mon);
        const p = now - L.start, left = L.until - now, alpha = Math.max(0, Math.min(1, Math.min(p, left) / 700));
        // A glow on the ground, the Pokémon, and embers rising behind it.
        things.push({ y: L.py + 15, draw: () => {
          c.globalAlpha = 0.35 * alpha + Math.sin(now / 160) * 0.08; c.fillStyle = (GLOW[L.def.effect] || ['#5fb6ff'])[0];
          c.beginPath(); c.ellipse(x + 8, y + 15, 14, 5, 0, 0, Math.PI * 2); c.fill(); c.globalAlpha = 1;
          if (L.def.effect === 'water') {
            // Kyogre rises out of the sea and sinks back: only its upper body shows above the water.
            const rise = Math.min(1, p / 1500, left / 1500);
            c.save(); c.beginPath(); c.rect(x - 30, y - 60, 76, 60 + 12); c.clip();
            drawPoke(c, im, x, y + 18 - rise * 18, { motion: 'swim', seed: L.seed, flip: L.dir === 'right', scale: 2.2, alpha }, now);
            c.restore();
          } else drawPoke(c, im, x, y, { moving: L.moving, motion: 'bob', seed: L.seed, flip: L.dir === 'right', scale: L.scale, alpha, body: L }, now);
        } });
        if (L.def.effect === 'water') {
          // Rings spreading on the water and spray falling round it.
          over.push(() => {
            for (let r2 = 0; r2 < 3; r2++) { const k = ((now / 1600) + r2 / 3) % 1; c.globalAlpha = alpha * (1 - k) * 0.8; c.strokeStyle = '#e8f8ff'; c.lineWidth = 1.5; c.beginPath(); c.ellipse(x + 8, y + 14, 14 + k * 26, 4 + k * 8, 0, 0, Math.PI * 2); c.stroke(); }
            for (let i = 0; i < 12; i++) { const k = ((now / 1100) + i / 12) % 1, a = i * 0.52; c.globalAlpha = alpha * (1 - k); c.fillStyle = i % 2 ? '#bfe9ff' : '#ffffff'; c.fillRect(Math.round(x + 8 + Math.cos(a) * (10 + k * 14)), Math.round(y - 14 + k * 26 - Math.sin(k * Math.PI) * 10), 2, 2); }
            c.globalAlpha = 1;
          });
          continue;
        }
        over.push(() => {
          for (let i = 0; i < 10; i++) {
            const k = ((now / 1400) + i / 10) % 1, ex = x + 8 + Math.sin(i * 2.1 + now / 300) * 10, ey = y + 10 - k * 34;
            const G = GLOW[L.def.effect] || GLOW.fire;
            c.globalAlpha = alpha * (1 - k); c.fillStyle = i % 3 ? G[1] : G[2]; c.fillRect(Math.round(ex), Math.round(ey), 2, 2);
          }
          if (p < 600) { c.globalAlpha = (1 - p / 600) * 0.7; c.strokeStyle = (GLOW[L.def.effect] || GLOW.fire)[3]; c.lineWidth = 2; c.beginPath(); c.ellipse(x + 8, y + 10, 8 + p / 25, 4 + p / 60, 0, 0, Math.PI * 2); c.stroke(); }
          c.globalAlpha = 1;
        });
      }
      for (const e of yards.values()) {
        if (e.map !== m.id || !vis(e)) continue;
        const x = e.px - ox, y = e.py - oy;
        const im = h.monIcon(e.mon, e.shiny);
        // Release 19i (the owner, 23 Nov 2026: "Why does the big pokemon appear smaller at the house?"): a yard is out of
        // doors, so its Pokémon are their full size, as on the rest of the map (only the rooms indoors keep a limit).
        things.push({ y: sortY(e, e.py + 15, 0), draw: () => drawPoke(c, im, x, y, { moving: e.moving, motion: e.rest ? 'sleep' : e.motion, seed: e.seed, flip: e.dir === 'right', dir: e.dir, scale: 1, cap: 0, body: e }, now) });
        if (e.rest && e.motion !== 'float') over.push(() => bubble(c, x + 2, y - 2, 'z', now));
      }
      if (roam) roam.push(things, over, ox, oy, now);
    }

    // Someone standing still (the people placed on the map): blinks, breathes, looks about, now and then a gesture.
    function idle(n, now) {
      const i = n._i || (n._i = { blinkAt: now + rnd(800, 4000), blinkUntil: 0, lookAt: now + rnd(5000, 15000), lookUntil: 0, lookDir: null, seed: Math.random() * 4000, gestureAt: now + rnd(12000, 40000), gestureUntil: 0 });
      if (n.face && now - (n.faceAt || 0) > 6000) { delete n.face; }
      if (now >= i.blinkAt) { i.blinkUntil = now + 130; i.blinkAt = now + rnd(2200, 6800); }
      if (now >= i.lookAt) { const opts = ['down', 'left', 'right', 'up'].filter((d) => d !== n.dir && (d !== 'up' || n.dir === 'up')); i.lookDir = pick(opts); i.lookUntil = now + rnd(1200, 2800); i.lookAt = now + rnd(7000, 18000); }
      if (now >= i.gestureAt) { i.gestureUntil = now + 650; i.gestureAt = now + rnd(15000, 45000); }
      let dir = n.face || n.dir;
      if (!n.face && n._lookTo && now < n._lookUntil) dir = dirTo(n.x, n.y, n._lookTo[0], n._lookTo[1]);
      else if (!n.face && now < i.lookUntil) dir = i.lookDir;
      const frame = now < i.blinkUntil ? 3 : now < i.gestureUntil && !n.face ? 4 : 0;
      const dy = ((now + i.seed) % 3400) < 450 ? 1 : 0;
      return { dir, frame, dy };
    }
    // A Pokémon placed on the map (Blissey, the Pokémon in the Training Center).
    function idlePoke(n, im, x, y, now) {
      const i = n._i || (n._i = { seed: Math.random() * 4000, flipAt: now + rnd(4000, 12000), flip: false });
      if (now >= i.flipAt) { i.flip = !i.flip; i.flipAt = now + (i.flip ? rnd(1500, 3000) : rnd(6000, 14000)); }
      drawPoke(h.ctx(), im, x, y, { motion: onLand(null, n.x, n.y, n.motion || MOTION[n.mon] || 'bob'), seed: i.seed, flip: i.flip, wear: n.wear, perch: n.perch }, now); // (release 29c: one resting or asleep where it is)
    }

    // For the page's own checks (`?lifetest`): put a group on a tile, start a meeting.
    function showAt(id, x, y, now) {
      const g = groups.get(id); if (!g.present) spawn(g, now);
      place(g.lead, x, y, 'down'); g.members.slice(1).forEach((e, i) => place(e, x + 1 + i, y, 'down'));
      Object.assign(g, { state: 'pause', until: now + 6000, route: [], trail: [], leaving: false });
    }
    if (root.WARoam && h.mons) roam = root.WARoam.create({ h, cam: () => cam, inView, taken, ent, place, stepTo, advance, drawPoke, privateTiles, spawnCool, spawnMark, pickStep, freshDest });
    return { update, push, idle, idlePoke, groups, sights, setYards, yards, ambient, legends, roam, _test: { trail: { pickStep, spawnCool, spawnMark, freshDest, spawnLog, stepTo }, rotate, spawn, showAt, startTalk: (a, b, now) => startTalk(groups.get(a), groups.get(b), now), showSight, mewtwo, snorlax, lapras, skitty } };
  }

  root.WALife = { create, ROSTER, SLOTS };
})(typeof window !== 'undefined' ? window : globalThis);
