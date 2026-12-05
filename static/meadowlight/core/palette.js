// MEADOWLIGHT — the global colour system (Tutorial Part 1.2). Every colour in the game comes from here: terrain, plants,
// buildings, interiors, furniture, water, sky, characters and UI. Customisable objects pick from the swatch lists below,
// so a player's choice can never break the look. Colours are sRGB hex; materials convert them (three.js does).
//
// Rules: mid-value, warm-leaning hues; saturation 35-70% (never neon); shadows are cooler and slightly bluer, never
// black; whites are cream (#fbf6ec), never pure white; darkest value in the world is #2e2a33 (ink), used for lines.

export const INK = '#2e2a33';          // outlines, text on light panels
export const CREAM = '#fbf6ec';        // the game's white

// ---------------------------------------------------------------- nature
export const GRASS = {
  meadow: '#8fcf6a', lush: '#6fbf5c', deep: '#4f9e4f', dry: '#c8cf72', spring: '#a9dd7a', shade: '#5a9a62',
  blade: '#9ad872', bladeTip: '#c9eb8a',
};
export const FOLIAGE = {             // tree crowns and bushes: base, light side, shade side
  oak: ['#5fae4e', '#8acb5e', '#3f8a46'], maple: ['#e0743f', '#f3a25a', '#b8513a'], mapleGreen: ['#6cb453', '#98d066', '#4a9148'],
  birch: ['#9ccf5c', '#c4e47a', '#6fae4c'], pine: ['#3f8f62', '#5fae74', '#2c6f52'], spruce: ['#367f68', '#55a083', '#255f50'],
  fir: ['#3c8a6a', '#5aa780', '#2a6a55'], cherry: ['#f6b7c8', '#fdd6df', '#e08fa8'], sakura: ['#f9c6d6', '#fff0f4', '#eaa0bb'],
  apple: ['#6fb851', '#93d267', '#4d9446'], magnolia: ['#f4d8e6', '#fff4f8', '#d9aac4'], palm: ['#5fb35a', '#86cf6a', '#3f8f4a'],
  jacaranda: ['#a993e0', '#c9b8f2', '#8370c4'], willow: ['#8cc95c', '#b2de77', '#679f48'], linden: ['#7cc357', '#a5d96f', '#5a9b47'],
  lemon: ['#5fa94b', '#86c862', '#447f3e'], olive: ['#98b06a', '#bccb88', '#76905a'], ginkgo: ['#e8cf4a', '#f6e27a', '#c4a93c'],
  plum: ['#c98fd0', '#e3b6e8', '#a26cab'], wisteria: ['#b9a2ec', '#d8c9f7', '#957dd0'], cypress: ['#4c8f58', '#6aaa6c', '#376f46'],
  autumnOak: ['#d99a43', '#efbd64', '#b47634'],
  bush: ['#5fae54', '#86c965', '#3f8a48'], hedge: ['#4f9f50', '#74bd61', '#367d43'], fern: ['#66b85c', '#92d46f', '#478f48'],
};
export const BARK = { oak: '#7a5a43', birch: '#ece4d6', pine: '#6e4c3a', cherry: '#6c4a45', palm: '#a8875f', dark: '#5a4338', light: '#9a7b5e' };
export const FLOWER = {
  tulip: ['#f0596a', '#f6a03f', '#f4d64a', '#f59ac0', '#b17ce0', '#fbf6ec'], rose: ['#e2475c', '#f58aa0', '#fbe2c6', '#f2c14e'],
  sunflower: ['#f5c63a'], daisy: ['#fbf6ec', '#fbe7a1'], hydrangea: ['#8fb0ee', '#b79ae6', '#f4a6c8'], lavender: ['#a18ad8'],
  lily: ['#fbf6ec', '#f7b2a6', '#f5d36b'], blossom: ['#fbd3df'], wild: ['#f6e07a', '#f39bb3', '#9ec5f5', '#fbf6ec', '#c6a6ef'],
  centre: '#f3b63c', stem: '#5aa64e',
};
export const GROUND = {               // terrain painting layers (Part 2.2)
  grass: '#8fcf6a', soil: '#a27b5a', sand: '#f1dcaa', stone: '#a9a7a4', rock: '#8f8a86', moss: '#78a85a', snow: '#f4f6fb',
  pebbles: '#c2b6a2', forest: '#6d9b4f', path: '#d6bf95',
};
export const ROAD = {
  asphalt: '#6c6e78', asphaltLine: '#f6f0dd', cobble: '#b7aa98', cobbleDark: '#958877', brick: '#c47a5e', brickDark: '#a65f49',
  granite: '#b9b8bc', stoneWalk: '#cfc4b0', dirt: '#b99470', wood: '#b58a5f', woodDark: '#8f6a48', garden: '#e2d3b2',
  kerb: '#d8d3ca', sidewalk: '#dcd5c8',
};
export const WATER = { shallow: '#7fe0d8', deep: '#3a9fc6', lake: '#4fb5cf', sea: '#3aa7d0', foam: '#f2fbff', river: '#5cc2d2' };
export const ROCK = ['#a9a39c', '#958f88', '#bdb5aa', '#8c8a92'];

// ---------------------------------------------------------------- sky and light (Part 4)
// Each key frame: hour, sky zenith, sky horizon, sun colour, sun strength, ambient (sky, ground), fog colour
export const SKY_KEYS = [
  { h: 0, zen: '#152044', hor: '#2c3b6e', sun: '#9fb4ff', sunI: 0.0, moonI: 0.55, amb: ['#4a5a96', '#2d2f4a'], ambI: 0.55, fog: '#2a3766' },
  { h: 5.0, zen: '#2a3a73', hor: '#e39a8a', sun: '#ffb38a', sunI: 0.25, moonI: 0.2, amb: ['#8a86b8', '#5a4f60'], ambI: 0.6, fog: '#c89aa0' },
  { h: 6.5, zen: '#6fa8e6', hor: '#ffd2a6', sun: '#ffd09a', sunI: 1.4, moonI: 0, amb: ['#bcd4f2', '#8f8a74'], ambI: 0.8, fog: '#f3d3b8' },
  { h: 9.0, zen: '#5fb2f0', hor: '#cfeaff', sun: '#fff1d6', sunI: 2.4, moonI: 0, amb: ['#cfe6ff', '#9aa880'], ambI: 0.9, fog: '#d6ecfb' },
  { h: 15.0, zen: '#58aef0', hor: '#d3ecff', sun: '#fff0d0', sunI: 2.4, moonI: 0, amb: ['#cfe6ff', '#9aa880'], ambI: 0.9, fog: '#d8edfb' },
  { h: 18.0, zen: '#6d8fd6', hor: '#ffbf8a', sun: '#ffb070', sunI: 1.5, moonI: 0, amb: ['#c4b8e0', '#9a8070'], ambI: 0.75, fog: '#f2c29e' },
  { h: 19.5, zen: '#3f4b8f', hor: '#f08c86', sun: '#ff8f70', sunI: 0.35, moonI: 0.2, amb: ['#8a7fb8', '#5a4a5a'], ambI: 0.62, fog: '#b98aa0' },
  { h: 21.0, zen: '#1b2652', hor: '#3a4a86', sun: '#9fb4ff', sunI: 0, moonI: 0.5, amb: ['#4f5f9c', '#2f3150'], ambI: 0.56, fog: '#2f3d70' },
  { h: 24, zen: '#152044', hor: '#2c3b6e', sun: '#9fb4ff', sunI: 0.0, moonI: 0.55, amb: ['#4a5a96', '#2d2f4a'], ambI: 0.55, fog: '#2a3766' },
];
export const LAMP = { warm: '#ffc47a', window: '#ffd08a', cool: '#cfe2ff' };

// ---------------------------------------------------------------- architecture (Part 5)
export const WALL = {                 // exterior walls: plaster, wood, stone, brick
  cream: '#f6ecd7', butter: '#f7e3a8', peach: '#f6cdb0', blush: '#f2c6c6', mint: '#cfe8d0', sky: '#cfe2f0', lilac: '#ddd3ee',
  sage: '#c9d7b5', white: '#f8f4ec', terracotta: '#e3a98a', sand: '#e9d6b3', stone: '#cfc6b8', brick: '#c98468', wood: '#c99a6b',
  woodDark: '#9a7050', log: '#b4895f', slate: '#9aa3ad',
};
export const ROOF = {
  red: '#d4675a', terracotta: '#d98a5f', blue: '#6c8fc8', teal: '#4fa39a', green: '#6aa36a', slate: '#6e7686', brown: '#9a6a52',
  plum: '#9b6b9e', mustard: '#d8a94a', charcoal: '#555a66', thatch: '#cfae6e', cream: '#efe1c4',
};
export const TRIM = { white: '#fbf6ec', cream: '#f3e6cc', wood: '#a7774f', dark: '#5f4b44', sage: '#8fae8a', navy: '#4d5f8f', rose: '#c98a8a' };
export const DOOR = { wood: '#a7774f', red: '#c95a54', blue: '#5b7fb8', green: '#5f9a6a', yellow: '#e2b54a', white: '#f3ede2', navy: '#3f4f7a', plum: '#8a5a86' };
export const GLASS = { day: '#a9d6ec', frame: '#fbf6ec' };

// ---------------------------------------------------------------- interiors and furniture (Part 6)
export const IWALL = {
  cream: '#f5ecdb', blush: '#f3dcd6', mint: '#dcefe0', sky: '#dbe8f4', lilac: '#e7e0f2', butter: '#f7ecc4', sage: '#dfe6d0',
  peach: '#f6dcc8', white: '#faf6ee', grey: '#e3e1de',
};
export const FLOOR = {
  oak: '#d2a874', walnut: '#a2724f', ash: '#e3c9a0', cherry: '#b8714f', tileWhite: '#efebe4', tileTerracotta: '#d58e6b',
  tileBlue: '#bcd3e6', carpetCream: '#efe3cc', carpetSage: '#c6d4b4', carpetRose: '#ecc7c6', stone: '#c9c2b6',
};
export const FABRIC = {
  cream: '#f2e8d5', rose: '#e9a8a8', coral: '#f09a7f', mustard: '#e9be5c', sage: '#a9c49a', teal: '#6fb3ad', sky: '#9cc3e8',
  navy: '#5a6c9c', lilac: '#bba7de', charcoal: '#6a6870', terracotta: '#d6896a', mint: '#bfe3cf',
};
export const WOOD = { light: '#e0c194', oak: '#c9995f', honey: '#d8a35c', walnut: '#8f6446', cherry: '#a9634a', white: '#f3ede2', black: '#4a4246' };
export const METAL = { brass: '#d9b25f', silver: '#c9ccd2', black: '#45434a', copper: '#c98559' };

// ---------------------------------------------------------------- characters (Part 7, 8)
export const SKIN = ['#fde3d0', '#f9d2b8', '#f2c09e', '#e7ae86', '#d69a72', '#c0835d', '#a56c4a', '#8a5638', '#6d4329', '#f5d6c6'];
export const SKIN_SHADE = 0.86;        // the shaded side of skin: multiplied, then warmed (see core/materials.js skinShade)
export const HAIR = ['#2f2a2e', '#4a3529', '#6b4a32', '#8f6440', '#c08b53', '#e0b46c', '#f2d79a', '#f3eee6', '#b9b9c4',
  '#d9603d', '#b8423f', '#e58fae', '#a681d6', '#6f8fe0', '#5fb3a3', '#7fc26a'];
export const EYES = ['#5a3b2a', '#7a5332', '#3f6fb8', '#5fa0d8', '#3f8f6a', '#7fc29a', '#8a5fbf', '#c25a6a', '#d9a23f', '#4a4a5a', '#2f8f9a'];
export const CLOTH = {                 // clothing swatches (any garment may use any of these)
  cream: '#f4ead6', white: '#fbf8f2', rose: '#ef9fa8', coral: '#f39377', peach: '#f7c1a0', butter: '#f6dc8a', mustard: '#e3b14f',
  mint: '#a8dcc0', sage: '#a7c28e', forest: '#5f9a6a', sky: '#9cc8ee', denim: '#6585b8', navy: '#4d5b8c', lilac: '#bba6e6',
  plum: '#8f6aa8', berry: '#c25b7d', brown: '#9a6e52', camel: '#d1a16e', grey: '#a9a8ad', charcoal: '#55545c', black: '#3a3840',
  red: '#d9584f', teal: '#4fa8a3',
};
export const LIP = ['#e8908c', '#d97a7a', '#c96a6e', '#f0a39a', '#b85c62'];
export const BLUSH = '#f49a9a';

// ---------------------------------------------------------------- UI (Part 12)
export const UI = {
  panel: '#fffaf1', panelEdge: '#efe2c8', text: '#4a3f45', textSoft: '#8a7d82', accent: '#f39a6b', accent2: '#6fbfa8',
  accent3: '#8fa8e8', good: '#6fbf6a', warn: '#f0b44a', bad: '#e46a64', coin: '#f2c14e', star: '#f7d25a', shadow: 'rgba(74,63,69,.18)',
};

// ---------------------------------------------------------------- material presets (the same name always looks the same)
// rough: 0 glossy .. 1 matte (the toon shader keeps highlights small and soft); tex: the procedural texture to use
export const MATS = {
  plaster: { rough: 0.95, tex: 'plaster' }, wood: { rough: 0.8, tex: 'wood' }, planks: { rough: 0.85, tex: 'planks' },
  logs: { rough: 0.9, tex: 'logs' }, brick: { rough: 0.95, tex: 'brick' }, stone: { rough: 0.95, tex: 'stone' },
  tile: { rough: 0.6, tex: 'tile' }, roofTile: { rough: 0.85, tex: 'roofTile' }, shingle: { rough: 0.9, tex: 'shingle' },
  metal: { rough: 0.4, tex: null }, glass: { rough: 0.1, tex: null }, fabric: { rough: 1, tex: 'fabric' }, leaf: { rough: 1, tex: null },
  bark: { rough: 1, tex: 'bark' }, painted: { rough: 0.7, tex: null }, ceramic: { rough: 0.45, tex: null },
};

// helpers ------------------------------------------------------------
const pool = new Map();
export function hexToRgb(hex) {
  let c = pool.get(hex); if (c) return c;
  const n = parseInt(hex.slice(1), 16); c = [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]; pool.set(hex, c); return c;
}
// the renderer works in linear light: vertex colours and shader colours must be linear (three.js Color does this itself)
const lpool = new Map();
const s2l = (c) => (c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
export function hexToLin(hex) { let c = lpool.get(hex); if (c) return c; const s = hexToRgb(hex); c = [s2l(s[0]), s2l(s[1]), s2l(s[2])]; lpool.set(hex, c); return c; }
export function mixHex(a, b, t) {
  const A = hexToRgb(a), B = hexToRgb(b), f = (i) => Math.round((A[i] + (B[i] - A[i]) * t) * 255).toString(16).padStart(2, '0');
  return '#' + f(0) + f(1) + f(2);
}
export function shadeHex(a, k) {          // k < 1 darker (cooler), k > 1 lighter (warmer)
  const A = hexToRgb(a);
  const c = k < 1 ? [A[0] * k * 0.96, A[1] * k * 0.98, Math.min(1, A[2] * k * 1.05)] : [Math.min(1, A[0] * k * 1.02), Math.min(1, A[1] * k), Math.min(1, A[2] * k * 0.97)];
  return '#' + c.map((v) => Math.round(Math.max(0, Math.min(1, v)) * 255).toString(16).padStart(2, '0')).join('');
}
export const pick = (list, r) => list[Math.floor(r * list.length) % list.length];
