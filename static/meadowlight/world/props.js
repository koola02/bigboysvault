// MEADOWLIGHT — environmental details and street furniture (Tutorial Part 3, second half). Rocks, logs, stumps,
// mushrooms, pebbles, fallen leaves, branches, garden decorations, fences and walls, street lamps, benches, signs,
// mailboxes, bins, planters and bollards — all recipes in the shared shape language, palette colours only, one
// material, merged per object and drawn as instances.
//
//   PROP_KINDS / propGeometry(kind, { variant, lod, seed })   the builders (finished, merged geometries)
//   populateProps(scene, world)                               places them over the map by rules
//   showcase(scene, ctx)                                      the line-up
import * as THREE from 'three';
import { rbox, lathe, blob, tube, finish, place, tris, softCyl } from '../core/geom.js';
import { mlMat, TEX } from '../core/materials.js';
import { ROCK, BARK, WOOD, METAL, FOLIAGE, FLOWER, GROUND, ROOF, DOOR, TRIM, WALL, WATER, LAMP, CREAM, GRASS, hexToLin, mixHex, shadeHex } from '../core/palette.js';
import { rng, noise3, fbm, clamp, smooth, lerp, hashStr } from '../core/noise.js';
import { PLOTS, PLAZA, ROADS, LAKE, AREAS } from './layout.js';
import { vegKit, bushGeometry, flowerGeometry, makeTestWorld } from './vegetation.js';

const { finalize, foliageTone, vTone, softBall, octa, starHead, moundGeo } = vegKit;
const TAU = Math.PI * 2, lin = hexToLin;
const mixC = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

// colours this module derives from the palette (named so the asset library can list them)
export const PROP_COLORS = {
  moss: GROUND.moss, mossLight: mixHex(GROUND.moss, GRASS.spring, 0.4),
  woodCut: WOOD.light, woodRing: shadeHex(WOOD.oak, 0.85),
  capRed: ROOF.red, capDot: CREAM, capBrown: WOOD.honey, stemCream: WALL.cream,
  leafA: FOLIAGE.autumnOak[0], leafB: FOLIAGE.maple[0], leafC: FOLIAGE.ginkgo[0], leafD: FOLIAGE.maple[1],
  lampGlass: LAMP.window, lampMetal: METAL.black, water: WATER.shallow, stoneLight: ROCK[2], stoneDark: ROCK[1],
};
const PC = PROP_COLORS;

// ---------------------------------------------------------------- shared pieces
// a stylized rock: a soft blob with a few broad planes (noise quantised a little) so it reads as stone, not as a ball;
// moss on the upward faces where asked
function rockGeo(r, { seed = 1, sy = 0.7, detail = 2, moss = 0, col = ROCK[0], flat = 0.3 } = {}) {
  let g = blob(r, detail, { amp: 0.22, freq: 1.25, seed, sy, flatBottom: flat, lumpy: 0.18 });
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {             // gentle faceting: pull each vertex toward a few planes
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), q = 0.18 * r, f = 0.35;
    p.setXYZ(i, lerp(x, Math.round(x / q) * q, f * 0.25), lerp(y, Math.round(y / q) * q, f * 0.2), lerp(z, Math.round(z / q) * q, f * 0.25));
  }
  g.computeVertexNormals(); g.translate(0, r * sy * flat * 0.9, 0);
  const A = lin(col), B = lin(shadeHex(col, 1.08)), M = lin(PC.moss), ML = lin(PC.mossLight);
  return finish(g, (x, y, z, nx, ny) => {
    let c = mixC(A, B, clamp(ny * 0.5 + 0.5 + 0.15 * noise3(x * 2 + seed, y * 2, z * 2)));
    if (moss) { const m = smooth(0.45, 0.8, ny + 0.25 * noise3(x * 3 - seed, y * 3, z * 3)) * moss; c = mixC(c, mixC(M, ML, clamp(ny)), m); }
    return c;
  }, { tex: TEX.stone, ao: { y0: 0, y1: r * 0.6, min: 0.8 } });
}
function woodTone(hex, y0 = 0, y1 = 1) { return vTone(shadeHex(hex, 0.86), hex, y0, y1); }
function box(w, h, d, x, y, z, col, { r = 0.02, seg = 0, tex = TEX.wood, ry = 0, rx = 0, rz = 0, emit = 0 } = {}) {
  return place(finish(rbox(w, h, d, Math.min(r, w * 0.45, h * 0.45, d * 0.45), seg), typeof col === 'function' ? col : woodTone(col, -h / 2, h / 2), { tex, emit }), { x, y, z, rx, ry, rz });
}
function post(x, z, h, r, col, { radial = 8, tex = TEX.metal, y = 0 } = {}) { return place(finish(softCyl(r, h, radial, 0.3), vTone(shadeHex(col, 0.85), col, 0, h), { tex }), { x, y, z }); }

// ---------------------------------------------------------------- the kinds
export const PROP_KINDS = {
  rock: { name: 'Rock', cat: 'nature', size: 'medium', desc: 'Soft faceted rock, 0.4-0.8 m (rounded, flat slab, upright).', variants: 3 },
  boulder: { name: 'Boulder', cat: 'nature', size: 'large', desc: 'Big mossy boulder, 1.4-2.4 m.', variants: 2 },
  pebbles: { name: 'Pebbles', cat: 'nature', size: 'small', desc: 'A scatter of smooth pebbles (river banks, paths).', variants: 2 },
  stones: { name: 'Small Stones', cat: 'nature', size: 'small', desc: 'Three or four small stones together.', variants: 2 },
  log: { name: 'Fallen Log', cat: 'nature', size: 'medium', desc: 'A mossy fallen trunk with cut ends showing the rings.', variants: 2 },
  stump: { name: 'Tree Stump', cat: 'nature', size: 'medium', desc: 'Cut stump with root flare and rings (one with a mushroom).', variants: 2 },
  mushroomRed: { name: 'Red Mushrooms', cat: 'nature', size: 'small', desc: 'Red caps with cream dots, one big and one small.', variants: 2 },
  mushroomBrown: { name: 'Brown Mushroom Cluster', cat: 'nature', size: 'small', desc: 'A cluster of small brown caps.', variants: 2 },
  grassClump: { name: 'Grass Clump', cat: 'nature', size: 'small', desc: 'A wild grass clump with a few seed heads.', variants: 2 },
  leaves: { name: 'Fallen Leaves', cat: 'nature', size: 'small', desc: 'A patch of autumn leaves lying on the ground.', variants: 2 },
  branch: { name: 'Fallen Branch', cat: 'nature', size: 'small', desc: 'A dry branch with twigs lying on the ground.', variants: 2 },
  birdbath: { name: 'Birdbath', cat: 'garden', size: 'medium', desc: 'Stone pedestal with a water basin.', variants: 1 },
  gardenLantern: { name: 'Garden Lantern', cat: 'garden', size: 'medium', desc: 'Stone garden lantern with a glowing window (night).', variants: 2 },
  birdhouse: { name: 'Birdhouse', cat: 'garden', size: 'medium', desc: 'Painted birdhouse on a post.', variants: 2 },
  sundial: { name: 'Sundial', cat: 'garden', size: 'medium', desc: 'Stone pedestal with a brass dial.', variants: 1 },
  steppingStones: { name: 'Stepping Stones', cat: 'garden', size: 'small', desc: 'Three flat path stones in a gentle curve.', variants: 2 },
  fencePicket: { name: 'Picket Fence (2 m)', cat: 'fence', size: 'medium', desc: 'White picket fence segment, rounded pickets; tiles end to end.', variants: 2 },
  fenceRail: { name: 'Rail Fence (2.5 m)', cat: 'fence', size: 'medium', desc: 'Country post-and-rail fence segment.', variants: 2 },
  stoneWall: { name: 'Dry-Stone Wall (2 m)', cat: 'fence', size: 'large', desc: 'Low wall of stacked rounded stones with a cap row.', variants: 2 },
  gate: { name: 'Garden Gate', cat: 'fence', size: 'medium', desc: 'Two short posts framing a gate gap with a small arch.', variants: 1 },
  lampClassic: { name: 'Street Lamp (Lantern)', cat: 'street', size: 'large', desc: 'Black post with a four-pane lantern head; the panes glow at night.', variants: 1, lamp: { h: 3.35, range: 11 } },
  lampGlobe: { name: 'Street Lamp (Globe Arm)', cat: 'street', size: 'large', desc: 'Tall post with a curved arm and a globe shade; glows at night.', variants: 1, lamp: { h: 4.35, range: 14, off: 0.75 } },
  bench: { name: 'Bench', cat: 'street', size: 'medium', desc: 'Wooden slat bench with black cast legs and armrests.', variants: 2 },
  signpost: { name: 'Signpost', cat: 'street', size: 'medium', desc: 'Wooden post with two arrow boards.', variants: 1 },
  mailbox: { name: 'Mailbox', cat: 'street', size: 'medium', desc: 'Rounded mailbox on a post (red, blue or green).', variants: 3 },
  bin: { name: 'Litter Bin', cat: 'street', size: 'medium', desc: 'Slatted wooden bin with a black lid.', variants: 1 },
  planter: { name: 'Planter Box', cat: 'street', size: 'medium', desc: 'Stone planter with a flowering shrub.', variants: 2 },
  bollard: { name: 'Bollard', cat: 'street', size: 'small', desc: 'Short rounded black bollard with a brass band.', variants: 1 },
};

export function propGeometry(kind, { variant = 0, lod = 0, seed = 1 } = {}) {
  const r = rng((hashStr(kind) ^ Math.imul(variant + 1, 7919) ^ Math.imul(seed, 104729)) >>> 0), P = [], v = variant, lo = lod > 0;
  switch (kind) {
    case 'rock': {
      const [rr, sy, fl] = [[0.42, 0.72, 0.3], [0.55, 0.38, 0.4], [0.36, 1.25, 0.2]][v % 3];
      P.push(rockGeo(rr, { seed: seed + v * 3, sy, flat: fl, detail: lo ? 1 : 2, col: ROCK[v % 4], moss: 0.25 }));
      if (!lo && v === 0) P.push(place(rockGeo(0.16, { seed: seed + 9, sy: 0.6, detail: 1, col: ROCK[2] }), { x: 0.45, z: 0.15 }));
      break;
    }
    case 'boulder': {
      const rr = v ? 1.15 : 0.8;
      P.push(rockGeo(rr, { seed: seed + 11 + v, sy: 0.75, flat: 0.35, detail: lo ? 1 : 3, col: ROCK[v ? 3 : 0], moss: 0.7 }));
      if (!lo) P.push(place(rockGeo(rr * 0.35, { seed: seed + 5, sy: 0.6, detail: 1, col: ROCK[2], moss: 0.3 }), { x: rr * 0.95, z: rr * 0.3 }));
      break;
    }
    case 'pebbles': {
      const n = v ? 9 : 6;
      for (let i = 0; i < n; i++) { const a = r() * TAU, d = Math.sqrt(r()) * 0.45, s = 0.05 + r() * 0.06; const g = blob(s, 0, { amp: 0.12, seed: i + seed, sy: 0.5, sx: 1.2 }); g.computeVertexNormals(); g.rotateY(r() * TAU); g.translate(Math.cos(a) * d, s * 0.3, Math.sin(a) * d); P.push(finish(g, ROCK[i % 4], {})); }
      break;
    }
    case 'stones': {
      for (let i = 0; i < 3 + v; i++) { const a = (i / (3 + v)) * TAU + r(), d = 0.12 + r() * 0.2, s = 0.1 + r() * 0.08; P.push(place(rockGeo(s, { seed: seed + i * 7, sy: 0.65, detail: 1, col: ROCK[(i + v) % 4] }), { x: Math.cos(a) * d, z: Math.sin(a) * d })); }
      break;
    }
    case 'log': {
      const L = v ? 3.2 : 2.4, R = v ? 0.3 : 0.24, rad = lo ? 6 : 10;
      const g = tube([[-L / 2, R * 0.85, 0], [0, R * 0.92, 0.05], [L / 2, R * 0.8, 0]], (t) => R * (1 - 0.12 * t), rad, { cap: false });
      P.push(finish(g, (x, y, z, nx, ny) => { const c = mixC(lin(BARK.oak), lin(shadeHex(BARK.oak, 1.1)), clamp(ny * 0.5 + 0.5)); return mixC(c, lin(PC.moss), smooth(0.55, 0.9, ny + 0.2 * noise3(x * 2, y, z * 2)) * 0.8); }, { tex: TEX.bark }));
      for (const [x, s, rr] of [[-L / 2, -1, R], [L / 2, 1, R * 0.88]]) {
        const d = lathe([[rr, 0], [rr * 0.5, 0.01], [0.001, 0.012]], rad); d.rotateZ(-s * Math.PI / 2); d.translate(x, R * (x < 0 ? 0.85 : 0.8), 0);
        P.push(finish(d, (px, py, pz) => { const q = Math.hypot(py - R * 0.85, pz) / rr; return mixC(lin(PC.woodCut), lin(PC.woodRing), (Math.sin(q * 18) * 0.5 + 0.5) * 0.45 + smooth(0.85, 1, q) * 0.5); }));
      }
      if (!lo) P.push(finish(tube([[0.3, R * 1.3, 0.05], [0.45, R * 1.9, 0.2], [0.5, R * 2.3, 0.15]], (t) => 0.05 * (1 - t * 0.6), 5), BARK.oak, { tex: TEX.bark }));
      break;
    }
    case 'stump': {
      const R = 0.32, H = 0.45, seg = lo ? 7 : 12;
      P.push(finish(lathe([[R * 1.6, -0.05], [R * 1.25, 0.06], [R * 1.05, 0.18], [R, H * 0.7], [R * 0.98, H]], seg), (x, y, z, nx, ny) => mixC(lin(shadeHex(BARK.oak, 0.85)), lin(BARK.oak), smooth(0, H, y)), { tex: TEX.bark }));
      P.push(finish(lathe([[R * 0.98, H], [R * 0.6, H + 0.015], [0.001, H + 0.02]], seg), (x, y, z) => { const q = Math.hypot(x, z) / R; return mixC(lin(PC.woodCut), lin(PC.woodRing), (Math.sin(q * 20) * 0.5 + 0.5) * 0.4 + smooth(0.85, 1, q) * 0.6); }));
      if (v === 1 && !lo) P.push(...mushroomRed(r, 0.6, R * 0.9, 0.06));
      break;
    }
    case 'mushroomRed': P.push(...mushroomRed(r, v ? 0.8 : 1, 0, 0, lo)); break;
    case 'mushroomBrown': {
      const n = v ? 5 : 4;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * TAU + r(), d = i ? 0.08 + r() * 0.06 : 0, h = (i ? 0.08 : 0.13) + r() * 0.04, cr = (i ? 0.045 : 0.07) * (0.9 + r() * 0.2), x = Math.cos(a) * d, z = Math.sin(a) * d;
        P.push(finish(lathe([[0.016, 0], [0.012, h * 0.6], [0.014, h]], lo ? 4 : 6).translate(x, 0, z), PC.stemCream));
        P.push(finish(lathe([[0.001, h - 0.005], [cr, h], [cr * 0.92, h + cr * 0.35], [cr * 0.45, h + cr * 0.7], [0.001, h + cr * 0.78]], lo ? 5 : 9).translate(x, 0, z), vTone(shadeHex(PC.capBrown, 0.8), PC.capBrown, h, h + cr * 0.7)));
      }
      break;
    }
    case 'grassClump': {
      const n = lo ? 5 : 9;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * TAU + r() * 0.4, out = 0.12 + r() * 0.15, h = 0.35 + r() * 0.25;
        P.push(finish(tube([[0, 0, 0], [Math.cos(a) * out * 0.4, h * 0.6, Math.sin(a) * out * 0.4], [Math.cos(a) * out, h, Math.sin(a) * out]], (t) => 0.03 * (1 - t) + 0.003, 3, { flat: 0.4, cap: false }), vTone(GRASS.shade, GRASS.bladeTip, 0, 0.5)));
      }
      if (!lo) for (let i = 0; i < (v ? 3 : 2); i++) { const a = i * 2.3, g = blob(0.03, 0, { sy: 3, seed: i }); g.translate(Math.cos(a) * 0.08, 0.62 + i * 0.04, Math.sin(a) * 0.08); P.push(finish(g, GRASS.dry)); P.push(finish(tube([[0, 0.1, 0], [Math.cos(a) * 0.08, 0.55 + i * 0.04, Math.sin(a) * 0.08]], 0.006, 3, { cap: false }), GRASS.dry)); }
      break;
    }
    case 'leaves': {
      const n = lo ? 10 : 26, cols = [PC.leafA, PC.leafB, PC.leafC, PC.leafD];
      for (let i = 0; i < n; i++) {
        const a = r() * TAU, d = Math.sqrt(r()) * (v ? 1.0 : 0.7), x = Math.cos(a) * d, z = Math.sin(a) * d, s = 0.06 + r() * 0.04, ro = r() * TAU, c = Math.cos(ro), sn = Math.sin(ro), y = 0.012 + r() * 0.01;
        const pts = [[-s, 0, 0], [0, s * 0.18, -s * 0.55], [s, 0, 0], [0, s * 0.18, s * 0.55]].map(([px, py, pz]) => [x + px * c - pz * sn, y + py, z + px * sn + pz * c]);
        const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pts.flat(), 3)); g.setIndex([0, 3, 1, 1, 3, 2]); g.computeVertexNormals();
        P.push(finish(g, cols[i % 4]));
      }
      break;
    }
    case 'branch': {
      const L = v ? 1.6 : 1.1, a0 = r() * 0.3;
      P.push(finish(tube([[-L / 2, 0.04, 0], [0, 0.06, 0.08], [L / 2, 0.035, -0.05]], (t) => 0.035 * (1 - t * 0.5), lo ? 4 : 6), BARK.light, { tex: TEX.bark }));
      if (!lo) for (let i = 0; i < 3 + v; i++) { const t = -0.3 + i * 0.25, sx = t * L, sd = i % 2 ? 1 : -1; P.push(finish(tube([[sx, 0.05, 0], [sx + 0.12, 0.07, sd * 0.15], [sx + 0.22, 0.06, sd * 0.24 + a0 * 0.1]], (tt) => 0.014 * (1 - tt * 0.6), 4), BARK.light, { tex: TEX.bark })); }
      break;
    }
    case 'birdbath': {
      const seg = lo ? 8 : 16, S = PC.stoneLight;
      P.push(finish(lathe([[0.3, 0], [0.28, 0.08], [0.12, 0.14], [0.09, 0.55], [0.12, 0.62], [0.42, 0.7], [0.46, 0.78], [0.4, 0.8], [0.34, 0.74]], seg), vTone(shadeHex(S, 0.82), S, 0, 0.8), { tex: TEX.stone }));
      P.push(finish(lathe([[0.36, 0.755], [0.001, 0.75]], seg), (x, y, z) => mixC(lin(PC.water), lin(CREAM), smooth(0.25, 0.36, Math.hypot(x, z)) * 0.5)));
      break;
    }
    case 'gardenLantern': {
      const S = v ? PC.stoneDark : PC.stoneLight, seg = lo ? 6 : 8;
      P.push(finish(lathe([[0.26, 0], [0.24, 0.1], [0.1, 0.16], [0.08, 0.7], [0.24, 0.74], [0.24, 0.8], [0.001, 0.8]], seg), vTone(shadeHex(S, 0.84), S, 0, 0.8), { tex: TEX.stone }));
      P.push(box(0.3, 0.3, 0.3, 0, 0.96, 0, S, { tex: TEX.stone, r: 0.03, seg: lo ? 0 : 1 }));
      for (const [x, z, ry] of [[0, 0.152, 0], [0, -0.152, 0], [0.152, 0, Math.PI / 2], [-0.152, 0, Math.PI / 2]]) P.push(box(0.16, 0.14, 0.012, x, 0.97, z, LAMP.window, { tex: -1, ry, emit: 1 }));
      P.push(finish(lathe([[0.001, 1.3], [0.12, 1.22], [0.36, 1.12], [0.32, 1.1], [0.001, 1.12]].reverse(), seg), vTone(shadeHex(S, 0.85), S, 1.1, 1.3), { tex: TEX.stone }));
      P.push(place(finish(softBall(0.05, lo ? 0 : 1), S), { y: 1.32 }));
      break;
    }
    case 'birdhouse': {
      const body = [DOOR.blue, DOOR.yellow][v], roof = [ROOF.red, ROOF.teal][v];
      P.push(post(0, 0, 1.45, 0.045, WOOD.oak, { radial: lo ? 5 : 8, tex: TEX.wood }));
      P.push(box(0.26, 0.28, 0.24, 0, 1.6, 0, body, { r: 0.025, seg: lo ? 0 : 1, tex: TEX.planks }));
      P.push(box(0.2, 0.025, 0.34, -0.09, 1.79, 0, roof, { rz: 0.62, r: 0.01, tex: TEX.shingle }), box(0.2, 0.025, 0.34, 0.09, 1.79, 0, roof, { rz: -0.62, r: 0.01, tex: TEX.shingle }));
      if (!lo) { P.push(place(finish(lathe([[0.04, 0], [0.04, 0.01], [0.001, 0.01]], 10), PC.lampMetal), { rx: Math.PI / 2, y: 1.63, z: 0.121 })); P.push(place(finish(softCyl(0.012, 0.06, 6), WOOD.walnut), { rx: Math.PI / 2, y: 1.55, z: 0.12 })); }
      break;
    }
    case 'sundial': {
      const S = PC.stoneLight, seg = lo ? 8 : 14;
      P.push(finish(lathe([[0.001, 0], [0.28, 0], [0.28, 0.08], [0.16, 0.12], [0.13, 0.7], [0.24, 0.76], [0.24, 0.82], [0.001, 0.82]], seg), vTone(shadeHex(S, 0.84), S, 0, 0.82), { tex: TEX.stone }));
      P.push(finish(lathe([[0.2, 0.825], [0.001, 0.835]], seg), METAL.brass));
      P.push(box(0.012, 0.12, 0.16, 0, 0.88, 0.02, METAL.brass, { tex: TEX.metal, rx: 0.5, r: 0.004 }));
      break;
    }
    case 'steppingStones': {
      for (let i = 0; i < 3; i++) { const g = rockGeo(0.26, { seed: seed + i * 5 + v, sy: 0.18, flat: 0.6, detail: lo ? 1 : 2, col: ROCK[(i + v) % 3] }); place(g, { x: i * 0.7 - 0.7, z: Math.sin(i * 1.3 + v) * 0.18, sx: 1.2, sy: 0.6 }); P.push(g); }
      break;
    }
    case 'fencePicket': {
      const W = 2, col = v ? TRIM.cream : TRIM.white;
      P.push(box(0.09, 1.0, 0.09, -W / 2, 0.5, 0, col, { seg: lo ? 0 : 1, r: 0.02 }));
      for (const y of [0.32, 0.72]) P.push(box(W, 0.06, 0.03, 0, y, -0.03, col, { r: 0.012 }));
      const n = lo ? 6 : 10;
      for (let i = 0; i < n; i++) {
        const x = -W / 2 + (i + 0.6) * (W / n);
        P.push(box(0.08, 0.82, 0.025, x, 0.43, 0.0, col, { r: 0.01 }));
        if (!lo) P.push(place(finish(lathe([[0.001, 0], [0.04, 0.0], [0.035, 0.05], [0.001, 0.09]], 4), woodTone(col, 0.8, 0.95)), { x, y: 0.84, sz: 0.3, ry: Math.PI / 4 }));
      }
      break;
    }
    case 'fenceRail': {
      const W = 2.5, col = v ? WOOD.walnut : WOOD.oak;
      P.push(box(0.14, 1.05, 0.14, -W / 2, 0.5, 0, col, { seg: lo ? 0 : 1, r: 0.03 }));
      for (const y of [0.42, 0.82]) P.push(place(finish(tube([[-W / 2, y, 0.05], [0, y + 0.02, 0.06], [W / 2, y, 0.05]], 0.045, lo ? 5 : 7), woodTone(col, y - 0.05, y + 0.05), { tex: TEX.wood }), {}));
      break;
    }
    case 'stoneWall': {
      const W = 2, rows = [[0.16, 0.2, 6], [0.42, 0.18, 7], [0.64, 0.14, 8]], c0 = v ? ROCK[1] : ROCK[0];
      if (lo) { P.push(box(W, 0.62, 0.48, 0, 0.31, 0, (x, y, z, nx, ny) => mixC(lin(shadeHex(c0, 0.88)), lin(c0), clamp(ny * 0.5 + 0.5)), { tex: TEX.stone, r: 0.12, seg: 1 })); P.push(box(W, 0.1, 0.52, 0, 0.67, 0, ROCK[2], { tex: TEX.stone, r: 0.04 })); break; }
      P.push(box(W - 0.06, 0.66, 0.34, 0, 0.33, 0, shadeHex(c0, 0.8), { tex: TEX.stone, r: 0.05 }));   // the hearting behind the face stones
      rows.forEach(([y, h, n], ri) => {
        for (let i = 0; i < n; i++) {
          const w = W / n, x = -W / 2 + (i + 0.5) * w + (ri % 2 ? w * 0.25 : 0);
          if (x > W / 2 - w * 0.2) continue;
          const g = blob(0.5, 0, { amp: 0.1, seed: seed + ri * 13 + i, sx: w * 1.28, sy: h * 1.3, sz: 0.46 - ri * 0.04, flatBottom: 0.2 }); g.computeVertexNormals(); g.translate(x, y, 0);
          P.push(finish(g, ROCK[(i + ri + v) % 4], { tex: TEX.stone }));
        }
      });
      P.push(box(W, 0.1, 0.42, 0, 0.76, 0, (x, y, z, nx, ny) => mixC(lin(ROCK[2]), lin(PC.moss), smooth(0.6, 1, ny) * 0.35), { tex: TEX.stone, r: 0.045, seg: 1 }));
      break;
    }
    case 'gate': {
      const col = TRIM.white;
      for (const x of [-0.75, 0.75]) { P.push(box(0.12, 1.25, 0.12, x, 0.62, 0, col, { seg: lo ? 0 : 1, r: 0.03 })); P.push(place(finish(softBall(0.07, lo ? 0 : 1), col), { x, y: 1.3 })); }
      P.push(finish(tube([[-0.75, 1.25, 0], [-0.4, 1.55, 0], [0, 1.65, 0], [0.4, 1.55, 0], [0.75, 1.25, 0]], 0.035, lo ? 5 : 7), woodTone(col, 1.2, 1.7), { tex: TEX.wood }));
      break;
    }
    case 'lampClassic': {
      const M = PC.lampMetal, seg = lo ? 6 : 12;
      P.push(finish(lathe([[0.001, 0.0], [0.17, 0.0], [0.17, 0.12], [0.1, 0.2], [0.07, 0.45], [0.055, 0.5], [0.05, 2.85], [0.075, 2.9], [0.075, 2.96], [0.001, 2.96]], seg), vTone(shadeHex(M, 0.9), shadeHex(M, 1.2), 0, 3), { tex: TEX.metal }));
      // lantern head: frame, four glowing panes, a roof and a finial
      P.push(finish(lathe([[0.001, 2.96], [0.14, 2.98], [0.15, 3.02], [0.001, 3.02]], seg), M, { tex: TEX.metal }));
      const g = new THREE.BoxGeometry(0.24, 0.36, 0.24); g.translate(0, 3.2, 0); P.push(finish(g, PC.lampGlass, { emit: 1 }));
      for (const [x, z] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) P.push(box(0.035, 0.4, 0.035, x * 0.125, 3.2, z * 0.125, M, { tex: TEX.metal, r: 0.008 }));
      P.push(finish(lathe([[0.001, 3.6], [0.06, 3.52], [0.21, 3.4], [0.2, 3.38], [0.001, 3.38]].reverse(), seg), vTone(M, shadeHex(M, 1.25), 3.38, 3.6), { tex: TEX.metal }));
      P.push(place(finish(softBall(0.035, lo ? 0 : 1), METAL.brass), { y: 3.64 }));
      break;
    }
    case 'lampGlobe': {
      const M = PC.lampMetal, seg = lo ? 6 : 10;
      P.push(finish(lathe([[0.001, 0], [0.15, 0], [0.14, 0.15], [0.07, 0.3], [0.06, 4.4], [0.001, 4.45]], seg), vTone(shadeHex(M, 0.9), shadeHex(M, 1.2), 0, 4.4), { tex: TEX.metal }));
      P.push(finish(tube([[0, 4.25, 0], [0.12, 4.62, 0], [0.45, 4.78, 0], [0.75, 4.7, 0]], 0.035, lo ? 4 : 6), M, { tex: TEX.metal }));
      P.push(finish(lathe([[0.001, 4.68], [0.1, 4.66], [0.12, 4.6], [0.001, 4.6]].reverse(), seg), M, { tex: TEX.metal }).translate(0.75, 0, 0));
      P.push(place(finish(softBall(0.19, lo ? 1 : 2), PC.lampGlass, { emit: 1 }), { x: 0.75, y: 4.4 }));
      break;
    }
    case 'bench': {
      const W = v ? 1.4 : 1.8, wood = v ? WOOD.oak : WOOD.honey, M = PC.lampMetal, seg = lo ? 0 : 1;
      for (let i = 0; i < 3; i++) P.push(box(W, 0.045, 0.11, 0, 0.45, -0.14 + i * 0.13, wood, { seg, r: 0.015, tex: TEX.wood }));
      for (let i = 0; i < 2; i++) P.push(box(W, 0.1, 0.035, 0, 0.66 + i * 0.16, -0.28 - i * 0.03, wood, { seg, r: 0.012, rx: -0.2, tex: TEX.wood }));
      for (const x of [-W / 2 + 0.1, W / 2 - 0.1]) {
        P.push(box(0.06, 0.45, 0.06, x, 0.22, 0.12, M, { tex: TEX.metal, r: 0.015 }), box(0.06, 0.88, 0.06, x, 0.44, -0.27, M, { tex: TEX.metal, r: 0.015, rx: -0.12 }));
        P.push(box(0.06, 0.05, 0.5, x, 0.64, -0.04, M, { tex: TEX.metal, r: 0.02 }));
      }
      break;
    }
    case 'signpost': {
      P.push(post(0, 0, 2.3, 0.06, WOOD.oak, { radial: lo ? 5 : 8, tex: TEX.wood }));
      for (const [y, ry, col] of [[1.95, 0.25, WOOD.light], [1.65, -0.9, WOOD.honey]]) {
        const s = new THREE.Shape(); s.moveTo(-0.05, -0.1); s.lineTo(0.55, -0.1); s.lineTo(0.68, 0); s.lineTo(0.55, 0.1); s.lineTo(-0.05, 0.1); s.lineTo(-0.05, -0.1);
        const g = new THREE.ExtrudeGeometry(s, { depth: 0.03, bevelEnabled: !lo, bevelThickness: 0.008, bevelSize: 0.008, bevelSegments: 1 }); g.translate(0, 0, -0.015);
        P.push(place(finish(g, woodTone(col, -0.1, 0.1), { tex: TEX.wood }), { y, ry }));
      }
      P.push(place(finish(softBall(0.07, lo ? 0 : 1), WOOD.oak), { y: 2.32 }));
      break;
    }
    case 'mailbox': {
      const col = [DOOR.red, DOOR.blue, DOOR.green][v % 3];
      P.push(post(0, 0, 1.0, 0.045, WOOD.walnut, { radial: lo ? 5 : 8, tex: TEX.wood }));
      P.push(box(0.24, 0.28, 0.42, 0, 1.12, 0, vTone(shadeHex(col, 0.85), shadeHex(col, 1.08), 0.98, 1.26), { r: 0.1, seg: lo ? 0 : 2, tex: -1 }));
      if (!lo) P.push(box(0.02, 0.14, 0.04, 0.13, 1.2, 0.1, DOOR.yellow, { tex: -1, r: 0.006 }), box(0.2, 0.2, 0.02, 0, 1.11, 0.215, shadeHex(col, 0.8), { tex: -1, r: 0.01 }));
      break;
    }
    case 'bin': {
      const seg = lo ? 6 : 10, n = lo ? 6 : 10;
      for (let i = 0; i < n; i++) { const a = (i / n) * TAU; P.push(box(0.1, 0.75, 0.03, Math.sin(a) * 0.22, 0.4, Math.cos(a) * 0.22, WOOD.honey, { ry: a, tex: TEX.wood, r: 0.01 })); }
      P.push(finish(lathe([[0.001, 0.02], [0.22, 0.02], [0.22, 0.06], [0.001, 0.06]], seg), PC.lampMetal, { tex: TEX.metal }));
      P.push(finish(lathe([[0.001, 0.86], [0.18, 0.84], [0.27, 0.79], [0.27, 0.76], [0.001, 0.76]].reverse(), seg), vTone(PC.lampMetal, shadeHex(PC.lampMetal, 1.25), 0.76, 0.86), { tex: TEX.metal }));
      for (const y of [0.18, 0.68]) P.push(finish(lathe([[0.235, y - 0.02], [0.235, y + 0.02]], seg), PC.lampMetal));
      break;
    }
    case 'planter': {
      const S = v ? PC.stoneDark : PC.stoneLight, W = v ? 1.2 : 0.8;
      P.push(box(W, 0.55, W * (v ? 0.55 : 1), 0, 0.275, 0, (x, y, z, nx, ny) => mixC(lin(shadeHex(S, 0.84)), lin(S), smooth(-0.27, 0.27, y)), { tex: TEX.stone, r: 0.05, seg: 1 }));
      P.push(box(W - 0.1, 0.04, W * (v ? 0.55 : 1) - 0.1, 0, 0.53, 0, GROUND.soil, { tex: -1, r: 0.01 }));
      const bush = bushGeometry(v ? 'azalea' : 'hydrangea', { variant: v ? 0 : 2, lod: lo ? 1 : 0, seed: 3 }).toNonIndexed(); bush.scale(0.55, 0.55, 0.55); bush.translate(0, 0.52, 0); P.push(bush);
      break;
    }
    case 'bollard': {
      const M = PC.lampMetal, seg = lo ? 6 : 12;
      P.push(finish(lathe([[0.001, 0], [0.12, 0], [0.11, 0.08], [0.09, 0.12], [0.09, 0.72], [0.1, 0.78], [0.06, 0.88], [0.001, 0.9]], seg), vTone(M, shadeHex(M, 1.25), 0, 0.9), { tex: TEX.metal }));
      P.push(finish(lathe([[0.095, 0.6], [0.095, 0.66]], seg), METAL.brass));
      break;
    }
    default: throw new Error('unknown prop ' + kind);
  }
  return finalize(P);
}
function mushroomRed(r, s = 1, ox = 0, oy = 0, lo = false) {
  const P = [];
  for (const [x, z, k] of [[0, 0, 1], [0.12, 0.06, 0.6]]) {
    const h = 0.16 * k * s, cr = 0.1 * k * s, X = ox + x * s, Z = z * s;
    P.push(finish(lathe([[0.03 * k * s, 0], [0.022 * k * s, h * 0.5], [0.026 * k * s, h]], lo ? 5 : 8).translate(X, oy, Z), PC.stemCream));
    P.push(finish(lathe([[0.001, h - 0.01], [cr, h], [cr * 0.95, h + cr * 0.3], [cr * 0.55, h + cr * 0.7], [0.001, h + cr * 0.8]], lo ? 6 : 12).translate(X, oy, Z), vTone(shadeHex(PC.capRed, 0.85), shadeHex(PC.capRed, 1.08), oy + h, oy + h + cr * 0.8)));
    if (!lo) for (let i = 0; i < (k === 1 ? 6 : 3); i++) { const a = i * 2.4 + r(), d = cr * (0.35 + r() * 0.35), g = octa(cr * 0.12); g.scale(1, 0.5, 1); const yy = h + cr * 0.8 * (1 - (d / cr) ** 2) * 0.95; g.translate(X + Math.cos(a) * d, oy + yy, Z + Math.sin(a) * d); P.push(finish(g, PC.capDot)); }
  }
  return P;
}

// ---------------------------------------------------------------- placing the props over the map
// world: as for populateVegetation, plus roads (terrain.js roadCurves, with h[] and bridge[]), and optionally trees
// [{x,z,r,species}] and colliders [{x,z,r}] from populateVegetation (props then avoid trunks and drop leaves under trees)
const CELL = 32, HALF = 320;
const DIST = { small: 0.22, medium: 0.5, large: 1 };    // share of vegFar each size class is drawn to
export function populateProps(scene, world) {
  const q = { vegDensity: 1, vegFar: 260, lod1At: 85, ...(world.quality || {}) }, D = q.vegDensity, T0 = performance.now();
  const items = [], colliders = [], lamps = [], R = rng(91827);
  const occ = new Map(), ok = (x, z) => Math.floor(x / 3) * 4096 + Math.floor(z / 3);
  const free = (x, z, r) => { for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const l = occ.get(ok(x + i * 3, z + j * 3)); if (l) for (const o of l) if (Math.hypot(o[0] - x, o[1] - z) < o[2] + r) return false; } return true; };
  const take = (x, z, r) => { const k = ok(x, z); let l = occ.get(k); if (!l) occ.set(k, (l = [])); l.push([x, z, r]); };
  for (const c of world.colliders || []) take(c.x, c.z, c.r);
  const add = (kind, x, z, { rot = R() * TAU, s = 1, variant = 0, y = null, r = 0.4, collide = 0, check = true } = {}) => {
    if (check && (!free(x, z, r) || world.waterLevelAt(x, z) != null)) return false;
    take(x, z, r); items.push({ kind, variant, x, z, y: y ?? world.heightAt(x, z) - 0.02, rot, s });
    if (collide) colliders.push({ x, z, r: collide * s });
    return true;
  };
  const roads = world.roads || [];
  // a coarse index of road samples, to keep props off the roads and to find the road nearest a plot
  const rIdx = new Map(), rk = (x, z) => Math.floor(x / 16) * 4096 + Math.floor(z / 16);
  for (const rc of roads) for (const p of rc.pts) { const k = rk(p.x, p.z); let l = rIdx.get(k); if (!l) rIdx.set(k, (l = [])); l.push({ p, road: rc.road }); }
  const roadClear = (x, z, m) => { for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const l = rIdx.get(rk(x + i * 16, z + j * 16)); if (l) for (const o of l) if (Math.hypot(o.p.x - x, o.p.z - z) < o.road.width / 2 + (o.road.sidewalk === 'sidewalk' ? 2.2 : 0.3) + m) return false; } return true; };
  const nearestRoad = (x, z) => { let best = null, bd = 1e9; for (const rc of roads) for (const p of rc.pts) { const d = Math.hypot(p.x - x, p.z - z); if (d < bd) { bd = d; best = p; } } return best; };

  // 1. street lamps along the paved roads: every ~22 m, alternating sides, on the verge; never on bridges
  for (const rc of roads) {
    const rd = rc.road; if (!['asphalt', 'cobble', 'brick'].includes(rd.type)) continue;
    const style = rd.type === 'asphalt' && ['main', 'south', 'mountain'].includes(rd.id) ? 'lampGlobe' : 'lampClassic', P = rc.pts, step = 22;
    const off = rd.width / 2 + (rd.sidewalk === 'sidewalk' ? 2.2 : 0.3) + 0.55;
    let k = 0;
    for (let s = step / 2; s < P[P.length - 1].s - 4; s += step, k++) {
      let i = 0; while (i < P.length - 1 && P[i].s < s) i++;
      if (rc.bridge && (rc.bridge[i] || rc.bridge[Math.max(0, i - 3)] || rc.bridge[Math.min(P.length - 1, i + 3)])) continue;
      const p = P[i], side = k % 2 ? 1 : -1, x = p.x - p.dz * off * side, z = p.z + p.dx * off * side;
      if (world.waterLevelAt(x, z) != null || !free(x, z, 0.5)) continue;
      // the globe lamp's arm (local +x) leans over the road: a turn of th about y maps +x to (cos th, -sin th)
      const ux = p.dz * side, uz = -p.dx * side, rot = Math.atan2(-uz, ux), y = world.heightAt(x, z) - 0.03;
      add(style, x, z, { rot, y, r: 0.6, collide: 0.16, check: false });
      const L = PROP_KINDS[style].lamp, arm = L.off || 0;
      lamps.push({ x: x + ux * arm, y: y + L.h, z: z + uz * arm, color: LAMP.warm, range: L.range });
    }
  }
  // 2. the plaza: benches facing the fountain between the spokes, planters and bins beside them, bollards at the entries
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU + TAU / 16, d = PLAZA.r - 4, x = Math.cos(a) * d, z = Math.sin(a) * d, face = Math.atan2(-x, -z);
    add('bench', x, z, { rot: face, y: world.heightAt(x, z), variant: i % 2, r: 1.1, collide: 0.6, check: false });
    const t = a + 0.14; add(i % 2 ? 'planter' : 'bin', Math.cos(t) * d, Math.sin(t) * d, { variant: i % 2 ? 0 : 0, r: 0.5, collide: 0.4, rot: face });
    const e = (i / 8) * TAU, bx = Math.cos(e) * (PLAZA.r - 0.5), bz = Math.sin(e) * (PLAZA.r - 0.5);
    for (const sd of [-1, 1]) add('bollard', bx + Math.cos(e + Math.PI / 2) * 2.2 * sd, bz + Math.sin(e + Math.PI / 2) * 2.2 * sd, { r: 0.2, collide: 0.12 });
  }
  // 3. the lake path: benches facing the water every ~20 m, with a bin now and then
  for (const rc of roads) {
    if (!['lake', 'boardwalk', 'lakewest'].includes(rc.road.id)) continue;
    const P = rc.pts; let k = 0;
    for (let s = 8; s < P[P.length - 1].s; s += 20, k++) {
      let i = 0; while (i < P.length - 1 && P[i].s < s) i++;
      const p = P[i], toLake = Math.sign((LAKE.x - p.x) * -p.dz + (LAKE.z - p.z) * p.dx) || 1, off = rc.road.width / 2 + 1.1;
      const x = p.x - p.dz * off * toLake, z = p.z + p.dx * off * toLake;
      if (rc.bridge && rc.bridge[i]) continue;
      if (world.waterLevelAt(x, z) != null) continue;
      add('bench', x, z, { rot: Math.atan2(-p.dz * toLake, p.dx * toLake), r: 1.0, collide: 0.6 });
      if (k % 2) add('bin', x + p.dx * 1.4, z + p.dz * 1.4, { r: 0.4, collide: 0.3 });
    }
  }
  // 4. fences round the homes, the gate gap facing the nearest road; a mailbox by the gate; garden decorations inside
  const HOMES = { modern: 'fencePicket', country: 'fenceRail', wooden: 'fenceRail', european: 'stoneWall', traditional: 'stoneWall', multilevel: 'fencePicket', lakeside: 'fenceRail', cottage: 'stoneWall', beach: 'fencePicket' };
  for (const p of PLOTS) {
    const fk = HOMES[p.type]; if (!fk) continue;
    const half = (world.plotRadius ? world.plotRadius(p) : 13) - 0.5, seg = fk === 'fenceRail' ? 2.5 : 2, nr = nearestRoad(p.x, p.z);
    const fa = nr ? Math.atan2(nr.x - p.x, nr.z - p.z) : p.facing;       // direction to the road
    const side = Math.round(fa / (Math.PI / 2)), gateSide = ((side % 4) + 4) % 4;   // 0 +z, 1 +x, 2 -z, 3 -x
    const pr = rng(hashStr(p.id));
    for (let sd = 0; sd < 4; sd++) {
      const ang = sd * Math.PI / 2, nx = Math.sin(ang), nz = Math.cos(ang), tx = Math.cos(ang), tz = -Math.sin(ang);
      const n = Math.round((half * 2) / seg);
      for (let i = 0; i < n; i++) {
        const t = -half + (i + 0.5) * seg; if (sd === gateSide && Math.abs(t) < seg * 0.9) { if (Math.abs(t) < seg * 0.5) { const gx = p.x + nx * half, gz = p.z + nz * half; add('gate', gx, gz, { rot: ang, r: 0.2, check: false }); if (fk === 'fencePicket' || fk === 'stoneWall') add('mailbox', gx + tx * 1.6 + nx * 0.6, gz + tz * 1.6 + nz * 0.6, { variant: Math.floor(pr() * 3), rot: ang, r: 0.3, collide: 0.12 }); } continue; }
        const x = p.x + nx * half + tx * t, z = p.z + nz * half + tz * t;
        if (!roadClear(x, z, 0.6) || world.waterLevelAt(x, z) != null) continue;
        add(fk, x, z, { rot: ang, variant: (i + sd) % 2, r: 0.05, check: false });
        for (let c = -0.5; c <= 0.5; c += 0.5) colliders.push({ x: x + tx * c * seg, z: z + tz * c * seg, r: 0.35 });
      }
    }
    // garden decorations: one or two inside the fence, away from the house (near the corners)
    const decor = ['birdbath', 'birdhouse', 'gardenLantern', 'sundial'];
    for (let k = 0; k < 2; k++) { const a = fa + Math.PI + (k ? 0.75 : -0.75), d = half - 1.6; add(decor[Math.floor(pr() * 4)], p.x + Math.sin(a) * d, p.z + Math.cos(a) * d, { r: 0.6, collide: 0.3, variant: k }); }
    if (fk !== 'fenceRail') { const a = fa + 0.35, d = half - 2.5; add('steppingStones', p.x + Math.sin(a) * d, p.z + Math.cos(a) * d, { rot: a, r: 0.6 }); }
  }
  // 5. signposts at the main junctions (where a road starts from another)
  for (const rc of roads) { const rd = rc.road; if (['ring', 'pier', 'boardwalk'].includes(rd.id)) continue; const p = rc.pts[Math.min(6, rc.pts.length - 1)], off = rd.width / 2 + (rd.sidewalk === 'sidewalk' ? 2.4 : 1.2); add('signpost', p.x - p.dz * off, p.z + p.dx * off, { rot: Math.atan2(p.dx, p.dz), r: 0.4, collide: 0.1 }); }
  // 6. nature: rocks on the mountain and in the forest, logs, stumps and mushrooms under the trees, pebbles on the banks,
  //    leaves under the autumn trees, grass clumps in the meadows
  const S = 7 / Math.sqrt(Math.max(0.3, D));
  for (let gz = -HALF + S / 2; gz < HALF; gz += S) for (let gx = -HALF + S / 2; gx < HALF; gx += S) {
    const x = gx + (R() - 0.5) * S * 0.9, z = gz + (R() - 0.5) * S * 0.9, ar = world.area(x, z), g = world.groundAt(x, z);
    if (g === 'road' || world.waterLevelAt(x, z) != null || world.blocked(x, z, 0.4)) continue;
    const sl = world.slopeAt(x, z), u = R(), cl = fbm(x / 40 + 3, z / 40, 2);
    if (g === 'pebbles') { if (u < 0.5) add('pebbles', x, z, { variant: u < 0.25 ? 1 : 0, r: 0.5 }); continue; }
    if (ar === 'mountain' || g === 'stone' || g === 'rock') {
      if (u < 0.18 + sl) add(u < 0.05 ? 'boulder' : 'rock', x, z, { variant: Math.floor(R() * 3), s: 0.8 + R() * 0.6, r: 1.2, collide: u < 0.05 ? 1.0 : 0.4 });
      else if (u < 0.3 + sl) add('stones', x, z, { variant: Math.floor(R() * 2), r: 0.4 });
      continue;
    }
    if (ar === 'forest') {
      if (u < 0.08) add('log', x, z, { variant: R() < 0.4 ? 1 : 0, r: 1.8, collide: 0 });
      else if (u < 0.15) add('stump', x, z, { variant: R() < 0.4 ? 1 : 0, r: 0.6, collide: 0.35 });
      else if (u < 0.27) add(R() < 0.5 ? 'mushroomRed' : 'mushroomBrown', x, z, { variant: Math.floor(R() * 2), r: 0.2 });
      else if (u < 0.36) add('rock', x, z, { variant: Math.floor(R() * 3), s: 0.7 + R() * 0.5, r: 0.8, collide: 0.35 });
      else if (u < 0.44) add('branch', x, z, { variant: Math.floor(R() * 2), r: 0.6 });
      else if (u < 0.48 && cl > 0.1) add('boulder', x, z, { variant: Math.floor(R() * 2), r: 1.6, collide: 1.0 });
      continue;
    }
    if (ar === 'meadow' || ar === 'lakeside') { if (u < 0.12) add('grassClump', x, z, { variant: Math.floor(R() * 2), r: 0.3 }); else if (u < 0.16) add('rock', x, z, { variant: Math.floor(R() * 3), s: 0.6 + R() * 0.4, r: 0.6, collide: 0.3 }); continue; }
    if (ar === 'beach' && g === 'sand' && u < 0.03) add('rock', x, z, { variant: 1, s: 0.7, r: 0.6 });
  }
  // leaves and branches under the trees the vegetation planted
  for (const t of world.trees || []) {
    const autumn = ['autumnOak', 'maple', 'ginkgo'].includes(t.species);
    if ((autumn && R() < 0.8) || (t.species === 'oak' && R() < 0.25)) { const a = R() * TAU, d = R() * t.r * 0.5; add('leaves', t.x + Math.cos(a) * d, t.z + Math.sin(a) * d, { variant: R() < 0.5 ? 1 : 0, r: 0.2, check: false }); }
  }
  const tPlace = performance.now() - T0;

  // ---- geometries and the batched mesh (one draw call for every prop)
  const geo = new Map(), key = (it, lod) => `${it.kind}|${it.variant}|${lod}`;
  for (const it of items) for (const lod of [0, 1]) { const k = key(it, lod); if (!geo.has(k)) geo.set(k, propGeometry(it.kind, { variant: it.variant, lod })); }
  let nv = 0, ni = 0; for (const g of geo.values()) { nv += g.attributes.position.count; ni += g.index.count; }
  const mat = mlMat(), bm = new THREE.BatchedMesh(Math.max(1, items.length * 2), Math.max(3, nv), Math.max(3, ni), mat);
  bm.name = 'props'; bm.sortObjects = false; bm.perObjectFrustumCulled = false; bm.frustumCulled = false; bm.castShadow = true; bm.receiveShadow = true;
  const gid = new Map(); for (const [k, g] of geo) gid.set(k, bm.addGeometry(g));
  const cells = new Map(), M = new THREE.Matrix4(), Qt = new THREE.Quaternion(), Vp = new THREE.Vector3(), Vs = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0);
  for (const it of items) {
    const ci = Math.floor((it.x + HALF) / CELL), cj = Math.floor((it.z + HALF) / CELL), ck = ci * 1000 + cj, cls = PROP_KINDS[it.kind].size;
    let c = cells.get(ck); if (!c) { c = { box: new THREE.Box3(new THREE.Vector3(ci * CELL - HALF, 1e9, cj * CELL - HALF), new THREE.Vector3((ci + 1) * CELL - HALF, -1e9, (cj + 1) * CELL - HALF)), lists: { small: [[], []], medium: [[], []], large: [[], []] }, st: { small: -1, medium: -1, large: -1 }, tri: { small: [0, 0], medium: [0, 0], large: [0, 0] } }; cells.set(ck, c); }
    c.box.min.y = Math.min(c.box.min.y, it.y); c.box.max.y = Math.max(c.box.max.y, it.y + 5);
    Qt.setFromAxisAngle(Y, it.rot); Vp.set(it.x, it.y, it.z); Vs.setScalar(it.s); M.compose(Vp, Qt, Vs);
    for (const lod of [0, 1]) { const id = bm.addInstance(gid.get(key(it, lod))); bm.setMatrixAt(id, M); bm.setVisibleAt(id, false); c.lists[cls][lod].push(id); c.tri[cls][lod] += tris(geo.get(key(it, lod))); }
  }
  scene.add(bm);
  const tBuild = performance.now() - T0;
  const frustum = new THREE.Frustum(), PM = new THREE.Matrix4();
  let vis = 0, visTris = 0;
  function update(camera) {
    camera.updateMatrixWorld(); PM.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse); frustum.setFromProjectionMatrix(PM);
    const cx = camera.position.x, cz = camera.position.z; vis = 0; visTris = 0;
    for (const c of cells.values()) {
      const b = c.box, d = Math.hypot(Math.max(b.min.x - cx, 0, cx - b.max.x), Math.max(b.min.z - cz, 0, cz - b.max.z)), inView = frustum.intersectsBox(b);
      for (const cls of ['small', 'medium', 'large']) {
        const L = c.lists[cls]; if (!L[0].length) continue;
        const st = !inView || d > q.vegFar * DIST[cls] ? 2 : d < q.lod1At * (cls === 'large' ? 0.6 : 0.4) ? 0 : 1;
        if (st !== c.st[cls]) { for (const id of L[0]) bm.setVisibleAt(id, st === 0); for (const id of L[1]) bm.setVisibleAt(id, st === 1); c.st[cls] = st; }
        if (st !== 2) { vis += L[0].length; visTris += c.tri[cls][st]; }
      }
    }
  }
  const counts = {}; for (const it of items) counts[it.kind] = (counts[it.kind] || 0) + 1;
  return {
    mesh: bm, colliders, lamps, update,
    stats: () => ({ items: items.length, kinds: counts, lamps: lamps.length, geometries: geo.size, cells: cells.size, visible: vis, visibleTris: visTris, placeMs: Math.round(tPlace), buildMs: Math.round(tBuild) }),
    dispose() { scene.remove(bm); bm.dispose(); for (const g of geo.values()) g.dispose(); },
  };
}

// ---------------------------------------------------------------- the showcase (viewer: ?mod=../world/props.js)
// default: every prop kind and variation in rows; ?part=world plants the real map with vegetation and props
export async function showcase(scene, ctx) {
  const q = ctx.q || new URLSearchParams();
  if (q.get('part') === 'world') { const V = await import('./vegetation.js'); q.set('props', '1'); return V.showcase(scene, ctx); }
  const mat = mlMat(), report = {}; let tri = 0, n = 0;
  if (ctx.sun) { Object.assign(ctx.sun.shadow.camera, { left: -25, right: 25, top: 25, bottom: -25 }); ctx.sun.shadow.camera.updateProjectionMatrix(); }
  const kinds = Object.keys(PROP_KINDS), per = 7;
  kinds.forEach((k, i) => {
    const nv = PROP_KINDS[k].variants;
    for (let v = 0; v < nv; v++) {
      const g = propGeometry(k, { variant: v }), g1 = propGeometry(k, { variant: v, lod: 1 }); g.computeBoundingBox(); const b = g.boundingBox;
      report[`${k}|${v}`] = { lod0: tris(g), lod1: tris(g1), w: +(b.max.x - b.min.x).toFixed(2), h: +b.max.y.toFixed(2), d: +(b.max.z - b.min.z).toFixed(2) };
      const m = new THREE.Mesh(q.get('lod') === '1' ? g1 : g, mat); m.position.set((i % per) * 4.2 - 12.6 + v * 1.3, 0, Math.floor(i / per) * 4.5 - 9); m.castShadow = m.receiveShadow = true; scene.add(m); tri += tris(g); n++;
    }
  });
  window.__mlTest = report;
  return { info: `props: ${n} pieces, ${tri} triangles` };
}
export { makeTestWorld };
