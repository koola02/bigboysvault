// MEADOWLIGHT — the vegetation library (Tutorial Part 3). Trees, bushes, flowers and the near grass, all built by
// recipes from the shared shape language (core/geom.js), coloured only from the palette (core/palette.js) and drawn
// with the one toon material (core/materials.js), then planted over the whole map by rules (world/layout.js).
//
//   TREE_SPECIES / treeGeometry(species, { size, variant, lod, seed })     23 species x 2 sizes x 3 variations
//   BUSHES       / bushGeometry(kind, { variant, lod, seed })              flowering bushes, shrubs, hedges, ferns, pots...
//   FLOWERS      / flowerGeometry(kind, { color, stage, seed, size, lod }) 10 kinds, 4 growth stages each
//   populateVegetation(scene, world)                                       plants the map; culls and switches LOD per cell
//   showcase(scene, ctx)                                                   the line-up (and ?part=world: the planted map)
//
// Rules kept everywhere (the owner's plant standards): crowns are full, soft cloud-lobes (no countable leaves, no
// holes); no low drooping limbs; plants never sway; LOD1 keeps the same silhouette and colours; variation is designed,
// never noisy. Every builder is deterministic (same arguments -> same geometry) and needs no DOM.
import * as THREE from 'three';
import { mergeVertices } from '../../vendor/three/jsm/utils/BufferGeometryUtils.js';
import { rbox, lathe, blob, tube, finish, place, merge, tris, boxUV } from '../core/geom.js';
import { mlMat, TEX } from '../core/materials.js';
import { FOLIAGE, BARK, FLOWER, GRASS, GROUND, ROOF, WOOD, WALL, TRIM, CREAM, ROCK, hexToLin, mixHex, shadeHex } from '../core/palette.js';
import { rng, noise3, fbm, simplex2, clamp, smooth, lerp, hashStr } from '../core/noise.js';
import { PLANT_ZONES, AREAS, ROADS, PLOTS, LAKE, PLAZA } from './layout.js';

// ---------------------------------------------------------------- colours this module derives from the palette
// (named here so the asset library can list them; all come from palette colours through mixHex / shadeHex)
export const VEG_COLORS = {
  appleFruit: mixHex(FLOWER.rose[0], ROOF.red, 0.5),        // apple red
  lemonFruit: FLOWER.tulip[2],                              // lemon yellow
  coconut: shadeHex(BARK.palm, 0.62),                       // palm nuts
  barkShade: shadeHex(BARK.dark, 0.9),                      // birch marks, deep bark
  sakuraBark: mixHex(BARK.cherry, BARK.dark, 0.35),
  soil: GROUND.soil, soilDark: shadeHex(GROUND.soil, 0.78),
  potTerracotta: ROOF.terracotta, potGlazeBlue: ROOF.blue, potGlazeTeal: ROOF.teal, potCream: WALL.cream,
  bedStone: ROCK[2], bedWood: WOOD.oak, trellis: WOOD.white,
  plume: mixHex(CREAM, GRASS.dry, 0.35),                    // pampas / dune grass plumes
  stem: FLOWER.stem, stemDark: shadeHex(FLOWER.stem, 0.78), leafLight: mixHex(FLOWER.stem, GRASS.bladeTip, 0.4),
};
const C = VEG_COLORS;

// ---------------------------------------------------------------- small helpers
const lin = hexToLin;
const mixC = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const mulC = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
const TAU = Math.PI * 2;
// the three-tone foliage gradient: cool shade underneath and inside, the base colour in the middle, the light colour
// on top and on the outside. box: the crown's extent { y0, y1, R, cx, cz }. A soft, large-scale noise (+-5%) keeps big
// crowns from looking flat without any speckle.
function foliageTone(pal, box, { lift = 0, hi = 1 } = {}) {
  const B = lin(pal[0]), Lt = lin(pal[1]), S = lin(pal[2]);
  const { y0, y1, R, cx = 0, cz = 0 } = box, hh = Math.max(0.05, y1 - y0);
  return (x, y, z, nx, ny) => {
    const th = clamp((y - y0) / hh), dr = clamp(Math.hypot(x - cx, z - cz) / R);
    const t = clamp(0.44 * (ny * 0.5 + 0.5) + 0.38 * th + 0.18 * dr + lift);
    const c = t < 0.5 ? mixC(S, B, 0.2 + 0.8 * smooth(0.12, 0.5, t)) : mixC(B, Lt, hi * smooth(0.5, 0.95, t));
    return mulC(c, 1 + 0.05 * noise3(x * 0.45 + 3.1, y * 0.45, z * 0.45 - 1.7));
  };
}
// a vertical two-tone (bottom darker) for stems, blades, pots
function vTone(lo, hi, y0, y1) { const A = lin(lo), B = lin(hi); return (x, y) => mixC(A, B, smooth(y0, y1, y)); }
// keep only some triangles of a finished, non-indexed geometry
function keepTris(g, test) {
  const p = g.attributes.position, n = p.count / 3, keep = [];
  for (let t = 0; t < n; t++) if (test(p, t * 3)) keep.push(t);
  if (keep.length === n) return g;
  const out = new THREE.BufferGeometry();
  for (const k of Object.keys(g.attributes)) {
    const a = g.attributes[k], s = a.itemSize, arr = new a.array.constructor(keep.length * 3 * s);
    keep.forEach((t, i) => arr.set(a.array.subarray(t * 3 * s, t * 3 * s + 3 * s), i * 3 * s));
    out.setAttribute(k, new THREE.BufferAttribute(arr, s));
  }
  return out;
}
// box mapping per triangle (all three corners use the same projection): on round shapes a per-vertex box mapping
// makes triangles that straddle two projections smear the texture into streaks; per-face mapping never does
const UVS = { [TEX.leaf]: 0.45, [TEX.bark]: 1 };
function faceBoxUV(g) {
  const p = g.attributes.position, t = g.attributes.aTex, uv = new Float32Array(p.count * 2), A = new THREE.Vector3(), B = new THREE.Vector3(), Cc = new THREE.Vector3();
  for (let v = 0; v < p.count; v += 3) {
    A.fromBufferAttribute(p, v); B.fromBufferAttribute(p, v + 1); Cc.fromBufferAttribute(p, v + 2); B.sub(A); Cc.sub(A); B.cross(Cc);
    const ax = Math.abs(B.x), ay = Math.abs(B.y), az = Math.abs(B.z), sc = UVS[t.getX(v)] ?? 1;
    for (let q = 0; q < 3; q++) {
      const x = p.getX(v + q), y = p.getY(v + q), z = p.getZ(v + q); let u, w;
      if (ay >= ax && ay >= az) { u = x; w = z; } else if (ax >= az) { u = z; w = y; } else { u = x; w = y; }
      uv[(v + q) * 2] = u * sc; uv[(v + q) * 2 + 1] = w * sc;
    }
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); return g;
}
// merge finished parts and weld identical vertices (indexed: a fraction of the memory of a triangle soup)
function finalize(parts) {
  const m = merge(parts); if (!m) return null;
  const g = mergeVertices(faceBoxUV(m), 1e-4); g.computeBoundingBox(); g.computeBoundingSphere(); return g;
}
function softBall(r, detail = 0) {        // a small smooth ball (fruit, blossom, flower heads)
  let g = new THREE.IcosahedronGeometry(r, detail); g.deleteAttribute('normal'); g.deleteAttribute('uv'); g = mergeVertices(g); g.computeVertexNormals(); return g;
}
function octa(r) { let g = new THREE.OctahedronGeometry(r, 0); g.deleteAttribute('normal'); g.deleteAttribute('uv'); g = mergeVertices(g); g.computeVertexNormals(); return g; }

// ---------------------------------------------------------------- cloud lobes (the crown language)
// a lobe: { x, y, z, r, sx, sy, sz, amp, freq, lumpy, fb (flat bottom), seed }. The blob surface is star-shaped about
// its centre, so we can evaluate it exactly for any direction: that lets us cull buried triangles, put fruit on the
// surface and build the LOD1 hull with the same outline.
function lobeK(l, vx, vy, vz) {
  const o = l.seed * 7.31, f = l.freq;
  return 1 + l.amp * noise3(vx * f + o, vy * f + o * 0.7, vz * f - o) + l.lumpy * noise3(vx * f * 2.7 - o, vy * f * 2.7, vz * f * 2.7 + o) * 0.5;
}
function lobePoint(l, vx, vy, vz, out = []) {
  const k = lobeK(l, vx, vy, vz); let y = vy * l.sy; if (l.fb > 0 && y < -l.fb) y = -l.fb + (y + l.fb) * 0.25;
  out[0] = l.x + vx * l.sx * k * l.r; out[1] = l.y + y * k * l.r; out[2] = l.z + vz * l.sz * k * l.r; return out;
}
const _p = [];
const lobeBound = (l) => l._b || (l._b = l.r * Math.max(l.sx, l.sy, l.sz) * (1 + l.amp + l.lumpy * 0.5) + 1e-3);
function insideLobe(l, px, py, pz, s = 1) {
  const bx = px - l.x, by = py - l.y, bz = pz - l.z, bb = lobeBound(l) * s; if (bx * bx + by * by + bz * bz > bb * bb) return false;
  let qx = (px - l.x) / l.sx, qy = (py - l.y) / l.sy, qz = (pz - l.z) / l.sz; const d = Math.hypot(qx, qy, qz) || 1e-6; qx /= d; qy /= d; qz /= d;
  lobePoint(l, qx, qy, qz, _p);
  return Math.hypot(px - l.x, py - l.y, pz - l.z) <= Math.hypot(_p[0] - l.x, _p[1] - l.y, _p[2] - l.z) * s;
}
function lobeGeo(l, detail) {
  return blob(l.r, detail, { amp: l.amp, freq: l.freq, seed: l.seed, sx: l.sx, sy: l.sy, sz: l.sz, flatBottom: l.fb, lumpy: l.lumpy }).translate(l.x, l.y, l.z);
}
// finished crown from lobes: each lobe at its detail, tinted by the shared gradient, buried triangles removed
export const CROWN_MODE = { lod0: 'lobes', bumps: true };   // 'hull' was tried for LOD0: its creases saw-tooth; kept for LOD1 only
function crownLobes(lobes, details, tone, tex = TEX.leaf, memo = null) {
  const parts = [];
  lobes.forEach((l, i) => {
    const mk = i * 8 + details[i]; if (memo && memo.has(mk)) { const m = memo.get(mk); if (m) parts.push(m); return; }
    const g = lobeGeo(l, details[i]), p = g.attributes.position, buried = new Uint8Array(p.count);
    const near = lobes.filter((o, j) => j !== i && Math.hypot(o.x - l.x, o.y - l.y, o.z - l.z) < lobeBound(o) + lobeBound(l));
    if (near.length) {
      for (let v = 0; v < p.count; v++) { const x = p.getX(v), y = p.getY(v), z = p.getZ(v); for (const o of near) if (insideLobe(o, x, y, z, 0.93)) { buried[v] = 1; break; } }
      const idx = g.index.array, keep = [];
      for (let t = 0; t < idx.length; t += 3) if (!(buried[idx[t]] && buried[idx[t + 1]] && buried[idx[t + 2]])) keep.push(idx[t], idx[t + 1], idx[t + 2]);
      if (!keep.length) { if (memo) memo.set(mk, null); return; }
      g.setIndex(keep);
    }
    const f = finish(g, tone, { tex }); if (memo) memo.set(mk, f); parts.push(f);
  });
  return parts;
}
// LOD1 crown: one shell over all lobes (each direction from the centre goes out to the farthest lobe surface), so
// the outline is the same as LOD0 at a fifth of the triangles and with no hidden faces
function rayLobeFar(l, cx, cy, cz, dx, dy, dz) {
  { const ox = cx - l.x, oy = cy - l.y, oz = cz - l.z, b = ox * dx + oy * dy + oz * dz, c = ox * ox + oy * oy + oz * oz - lobeBound(l) ** 2; if (b * b - c < 0) return -1; }
  let k = 1, best = -1;
  for (let it = 0; it < 3; it++) {
    const lowY = l.fb > 0 && l.sy > l.fb ? l.fb + (l.sy - l.fb) * 0.25 : l.sy;
    for (const sy of it === 0 ? [l.sy] : [best >= 0 && cy + dy * best < l.y ? lowY : l.sy]) {
      const rx = l.r * l.sx * k, ry = l.r * sy * k, rz = l.r * l.sz * k;
      const ox = (cx - l.x) / rx, oy = (cy - l.y) / ry, oz = (cz - l.z) / rz, ex = dx / rx, ey = dy / ry, ez = dz / rz;
      const a = ex * ex + ey * ey + ez * ez, b = 2 * (ox * ex + oy * ey + oz * ez), c = ox * ox + oy * oy + oz * oz - 1, disc = b * b - 4 * a * c;
      if (disc < 0) return -1;
      best = (-b + Math.sqrt(disc)) / (2 * a);
    }
    if (best < 0) return -1;
    let hx = (cx + dx * best - l.x) / l.sx, hy = (cy + dy * best - l.y) / l.sy, hz = (cz + dz * best - l.z) / l.sz; const d = Math.hypot(hx, hy, hz) || 1;
    k = lobeK(l, hx / d, hy / d, hz / d);
  }
  return best;
}
function hullGeo(lobes, detail, center, { lobeNormals = 0.75 } = {}) {
  let g = new THREE.IcosahedronGeometry(1, detail); g.deleteAttribute('normal'); g.deleteAttribute('uv'); g = mergeVertices(g);
  const p = g.attributes.position, [cx, cy, cz] = center, own = new Int16Array(p.count);
  for (let i = 0; i < p.count; i++) {
    const dx = p.getX(i), dy = p.getY(i), dz = p.getZ(i), d = Math.hypot(dx, dy, dz);
    let t = 0.05, o = -1; lobes.forEach((l, k) => { const v = rayLobeFar(l, cx, cy, cz, dx / d, dy / d, dz / d); if (v > t) { t = v; o = k; } });
    own[i] = o; p.setXYZ(i, cx + (dx / d) * t, cy + (dy / d) * t, cz + (dz / d) * t);
  }
  g.computeVertexNormals();
  // shade each region like the lobe it belongs to: the crease between two lobes stays crisp, as in the overlapping lobes
  if (lobeNormals > 0) {
    const n = g.attributes.normal;
    for (let i = 0; i < p.count; i++) {
      const l = lobes[own[i]]; if (!l) continue;
      const below = p.getY(i) < l.y, sy = below && l.fb > 0 && l.sy > l.fb ? l.fb + (l.sy - l.fb) * 0.25 : l.sy;
      let ex = (p.getX(i) - l.x) / (l.sx * l.sx), ey = (p.getY(i) - l.y) / (sy * sy), ez = (p.getZ(i) - l.z) / (l.sz * l.sz); const e = Math.hypot(ex, ey, ez) || 1;
      let nx = n.getX(i) * (1 - lobeNormals) + (ex / e) * lobeNormals, ny = n.getY(i) * (1 - lobeNormals) + (ey / e) * lobeNormals, nz = n.getZ(i) * (1 - lobeNormals) + (ez / e) * lobeNormals; const m = Math.hypot(nx, ny, nz) || 1;
      n.setXYZ(i, nx / m, ny / m, nz / m);
    }
  }
  return g;
}
// LOD1 of a flat cloud layer: a soft pad whose outline follows the layer's lobes (seen from above), so layered crowns
// keep their separate layers and their scalloped edges at a quarter of the triangles
function padGeo(group, seg = 12) {
  let cx = 0, cz = 0, cy = 0; for (const l of group) { cx += l.x; cz += l.z; cy += l.y; } cx /= group.length; cz /= group.length; cy /= group.length;
  const R = [];
  for (let j = 0; j < seg; j++) {
    const a = (j / seg) * TAU, ux = Math.cos(a), uz = Math.sin(a); let t = 0.2;
    for (const l of group) { const dx = l.x - cx, dz = l.z - cz, rr = l.r * Math.max(l.sx, l.sz) * (1 + l.amp * 0.6), b = dx * ux + dz * uz, c = dx * dx + dz * dz - rr * rr, disc = b * b - c; if (disc >= 0) t = Math.max(t, b + Math.sqrt(disc)); }
    R.push(t);
  }
  const Rs = R.map((v, j) => (R[(j + seg - 1) % seg] + 2 * v + R[(j + 1) % seg]) / 4);
  const top = group.reduce((s2, l) => s2 + l.r * l.sy, 0) / group.length * 1.25, bot = top * 0.55;
  const prof = [[0.001, -bot], [0.8, -bot * 0.75], [1, 0.05 * top], [0.78, top * 0.7], [0.001, top]];
  const pos = [], idx = [];
  for (const [f, y] of prof) for (let j = 0; j < seg; j++) { const a = (j / seg) * TAU; pos.push(cx + Math.cos(a) * Rs[j] * f, cy + y, cz + Math.sin(a) * Rs[j] * f); }
  for (let k = 0; k < prof.length - 1; k++) for (let j = 0; j < seg; j++) { const a = k * seg + j, b = k * seg + (j + 1) % seg, c = a + seg, d = b + seg; idx.push(a, c, b, b, c, d); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  // outward check: the side ring's normal must point away from the centre
  const n = g.attributes.normal, k2 = 2 * seg; if (n.getX(k2) * Math.cos(0) + n.getZ(k2) * Math.sin(0) < 0) { for (let i = 0; i < idx.length; i += 3) { const t = idx[i + 1]; idx[i + 1] = idx[i + 2]; idx[i + 2] = t; } g.setIndex(idx); g.computeVertexNormals(); }
  return g;
}
function lobesCenter(lobes) {
  let x = 0, y = 0, z = 0, w = 0; for (const l of lobes) { const v = l.r ** 3; x += l.x * v; y += l.y * v; z += l.z * v; w += v; }
  return [x / w, y / w, z / w];
}
// points on the outer crown surface (fruit, blossom, flowers): biased up and out, never buried in another lobe
function surfaceDots(lobes, count, r, { up = 0.25, minY = -1e9 } = {}) {
  const out = [], c = lobesCenter(lobes); let guard = 0;
  while (out.length < count && guard++ < count * 40) {
    const l = lobes[Math.floor(r() * lobes.length)];
    let vx = r() * 2 - 1, vy = r() * 2 - 1 + up, vz = r() * 2 - 1; const d = Math.hypot(vx, vy, vz) || 1; vx /= d; vy /= d; vz /= d;
    const [px, py, pz] = lobePoint(l, vx, vy, vz, []);
    if (py < minY) continue;
    if ((px - c[0]) * vx + (pz - c[2]) * vz < -0.2 * l.r) continue;                 // facing inwards
    if (lobes.some((o) => o !== l && insideLobe(o, px, py, pz, 1.0))) continue;    // hidden inside a neighbour
    out.push({ x: px, y: py, z: pz, nx: vx, ny: vy, nz: vz, k: r() });
  }
  return out;
}

// ---------------------------------------------------------------- trunks and branches
function limbGeo(points, r0, r1, radial, flare = 0) {
  return tube(points, (t) => lerp(r0, r1, t) * (1 + flare * (1 - smooth(0, 0.16, t)) ** 2), radial, { cap: true });
}
function barkTone(barkHex, y0crown, { birch = false, rings = 0 } = {}) {
  const B = lin(barkHex), D = lin(C.barkShade);
  return (x, y, z) => {
    let c = B;
    if (birch) { const m = noise3(x * 3.1 + 5, y * 4.2, z * 3.1); if (m > 0.32) c = mixC(B, D, smooth(0.32, 0.5, m) * 0.85); }
    if (rings) c = mulC(c, 0.9 + 0.1 * Math.cos(y * rings));
    return mulC(c, 1 - 0.16 * smooth(y0crown - 1.2, y0crown + 0.6, y));   // shadow under the crown
  };
}

// ---------------------------------------------------------------- crown layouts (designed arrangements, not random)
// each entry: [count, dist (of R), height (0 bottom .. 1 top of the crown box), radius (of R), sy (squash), phase]
const SHAPES = {
  round: (n) => [[n, 0.52, 0.36, 0.52, 0.8], [Math.max(3, n - 2), 0.26, 0.66, 0.5, 0.82, 0.5], [1, 0, 0.84, 0.44, 0.8]],
  oval: (n) => [[n - 1, 0.44, 0.26, 0.52, 0.88], [n - 1, 0.38, 0.55, 0.5, 0.88, 0.5], [1, 0, 0.84, 0.46, 0.9]],
  spread: (n) => [[n + 1, 0.62, 0.38, 0.45, 0.7], [Math.max(3, n - 2), 0.3, 0.62, 0.5, 0.72, 0.5], [1, 0, 0.74, 0.5, 0.65]],
  umbrella: (n) => [[n + 1, 0.64, 0.5, 0.38, 0.55], [n - 2, 0.3, 0.66, 0.42, 0.55, 0.5], [1, 0, 0.7, 0.45, 0.5]],
  vase: (n) => [[Math.max(3, n - 2), 0.28, 0.22, 0.38, 0.88], [n, 0.56, 0.56, 0.44, 0.84, 0.5], [3, 0.25, 0.8, 0.4, 0.8, 0.1], [1, 0, 0.88, 0.38, 0.8]],
  layered: (n) => [[n + 1, 0.68, 0.2, 0.36, 0.48], [n, 0.5, 0.5, 0.38, 0.5, 0.5], [Math.max(3, n - 2), 0.27, 0.76, 0.38, 0.55, 0.2], [1, 0, 0.9, 0.34, 0.58], [1, 0, 0.3, 0.45, 0.45]],
  open: (n) => [[n, 0.62, 0.5, 0.33, 0.72], [1, 0, 0.82, 0.38, 0.78]],
  column: () => [[1, 0, 0.1, 0.92, 1.5], [1, 0.05, 0.3, 1.0, 1.55], [1, 0.04, 0.5, 0.9, 1.6], [1, 0.03, 0.68, 0.72, 1.6], [1, 0, 0.84, 0.5, 1.7], [1, 0, 0.95, 0.3, 1.6], [3, 0.3, 0.26, 0.6, 1.5, 0.15], [3, 0.26, 0.5, 0.56, 1.5, 0.65]],
  weeping: (n) => [[1, 0, 0.86, 0.56, 0.66], [n, 0.6, 0.74, 0.42, 0.58, 0.5]],
};

// ---------------------------------------------------------------- the species
// sizes: medium / large { h: height (m), cr: crown radius (m) }; clear: crown base as a share of the height; tr: trunk
// radius as a share of the height; dens: lobes in the main ring; variants: three designed variations each
const BROAD = (o) => ({ type: 'broad', clear: 0.3, tr: 0.042, dens: 5, amp: 0.09, lumpy: 0.14, fb: 0.5, ...o });
export const TREE_SPECIES = {
  oak: BROAD({ name: 'Oak', pal: 'oak', bark: 'oak', sizes: { medium: { h: 7, cr: 3.0 }, large: { h: 10.5, cr: 4.5 } },
    variants: [{ name: 'round', shape: 'round' }, { name: 'spreading', shape: 'spread', h: 0.9, cr: 1.15, tr: 1.15 }, { name: 'tall', shape: 'oval', cr: 0.85, h: 1.08, clear: 1.2 }],
    desc: 'Broad, dense green crown; the backbone of forests and parks.' }),
  autumnOak: BROAD({ name: 'Autumn Oak', pal: 'autumnOak', bark: 'oak', sizes: { medium: { h: 7, cr: 3.0 }, large: { h: 10.5, cr: 4.5 } },
    variants: [{ name: 'round', shape: 'round' }, { name: 'spreading', shape: 'spread', h: 0.9, cr: 1.15, tr: 1.15 }, { name: 'tall', shape: 'oval', cr: 0.85, h: 1.08, clear: 1.2 }],
    desc: 'The oak in warm amber autumn leaf, for colour accents in the forest.' }),
  maple: BROAD({ name: 'Red Maple', pal: 'maple', bark: 'dark', tr: 0.036, sizes: { medium: { h: 6.2, cr: 2.9 }, large: { h: 9, cr: 4.2 } },
    variants: [{ name: 'round', shape: 'round' }, { name: 'parasol', shape: 'umbrella', cr: 1.12, clear: 1.25 }, { name: 'vase', shape: 'vase', cr: 0.95 }],
    desc: 'Glowing orange-red crown; village squares and forest highlights.' }),
  mapleGreen: BROAD({ name: 'Summer Maple', pal: 'mapleGreen', bark: 'dark', tr: 0.036, sizes: { medium: { h: 6.4, cr: 2.9 }, large: { h: 9.4, cr: 4.2 } },
    variants: [{ name: 'round', shape: 'round' }, { name: 'parasol', shape: 'umbrella', cr: 1.12, clear: 1.25 }, { name: 'vase', shape: 'vase', cr: 0.95 }],
    desc: 'The maple in fresh summer green.' }),
  linden: BROAD({ name: 'Linden', pal: 'linden', bark: 'light', tr: 0.038, clear: 0.26, sizes: { medium: { h: 8, cr: 2.8 }, large: { h: 12, cr: 4.0 } },
    variants: [{ name: 'heart', shape: 'oval' }, { name: 'round', shape: 'round', cr: 1.08, h: 0.92 }, { name: 'vase', shape: 'vase' }],
    desc: 'Tall heart-shaped crown in light green; the classic street tree.' }),
  birch: BROAD({ name: 'Birch', pal: 'birch', bark: 'birch', tr: 0.026, clear: 0.36, dens: 4, sizes: { medium: { h: 7.5, cr: 2.0 }, large: { h: 11, cr: 2.9 } },
    variants: [{ name: 'slender', shape: 'oval' }, { name: 'twin stem', shape: 'oval', stems: 2, cr: 1.15 }, { name: 'three stems', shape: 'vase', stems: 3, cr: 1.2, h: 0.95 }],
    desc: 'Slender white trunks with dark marks and a light, airy crown.' }),
  ginkgo: BROAD({ name: 'Ginkgo', pal: 'ginkgo', bark: 'light', tr: 0.034, sizes: { medium: { h: 7.5, cr: 2.4 }, large: { h: 11, cr: 3.4 } },
    variants: [{ name: 'upright', shape: 'oval', cr: 0.9 }, { name: 'vase', shape: 'vase' }, { name: 'open', shape: 'open', cr: 1.05 }],
    desc: 'Golden-yellow upright crown; forest glades and the town hall lawn.' }),
  pine: BROAD({ name: 'Pine', pal: 'pine', bark: 'pine', tr: 0.03, clear: 0.55, fb: 0.35, amp: 0.15, sizes: { medium: { h: 8.5, cr: 2.8 }, large: { h: 12.5, cr: 4.0 } },
    variants: [{ name: 'stone pine', shape: 'umbrella', cr: 1.1 }, { name: 'scots pine', shape: 'open', clear: 0.85, cr: 0.95 }, { name: 'young pine', type: 'conifer', tiers: 4, R: 0.72, clear: 0.42, droop: 0.12, gap: 1.25 }],
    desc: 'Tall red-brown trunk carrying soft flat needle pads; mountains and forest.' }),
  spruce: { type: 'conifer', name: 'Spruce', pal: 'spruce', bark: 'pine', tr: 0.03, clear: 0.12, sizes: { medium: { h: 8.5, cr: 2.0 }, large: { h: 12.5, cr: 2.9 } },
    variants: [{ name: 'dense', tiers: 7 }, { name: 'slim', tiers: 6, R: 0.82 }, { name: 'broad', tiers: 5, R: 1.15, droop: 0.24 }],
    desc: 'Narrow blue-green tiers stacked like soft skirts; mountain slopes.' },
  fir: { type: 'conifer', name: 'Fir', pal: 'fir', bark: 'pine', tr: 0.032, clear: 0.1, droop: 0.24, scallops: 7, sizes: { medium: { h: 7.5, cr: 2.4 }, large: { h: 11, cr: 3.3 } },
    variants: [{ name: 'classic', tiers: 6 }, { name: 'full', tiers: 7, R: 1.08 }, { name: 'airy', tiers: 5, gap: 1.18, R: 0.95 }],
    desc: 'Broad, soft, drooping tiers in deep green; the friendliest conifer.' },
  cypress: BROAD({ name: 'Cypress', pal: 'cypress', bark: 'dark', tr: 0.028, clear: 0.06, amp: 0.12, fb: 0, sizes: { medium: { h: 7.5, cr: 1.05 }, large: { h: 11, cr: 1.45 } },
    variants: [{ name: 'column', shape: 'column' }, { name: 'flame', shape: 'column', cr: 1.2, h: 0.92 }, { name: 'slim', shape: 'column', cr: 0.82, h: 1.06 }],
    desc: 'Tall dark-green column; lakeside paths and Mediterranean corners.' }),
  cherry: BROAD({ name: 'Cherry', pal: 'cherry', bark: 'cherry', tr: 0.04, sizes: { medium: { h: 6, cr: 3.0 }, large: { h: 8.5, cr: 4.3 } },
    dots: { colors: [CREAM, FOLIAGE.cherry[1]], n: [14, 22], size: 0.13, flat: 0.7 }, hi: 0.7,
    variants: [{ name: 'round', shape: 'round' }, { name: 'spreading', shape: 'spread', cr: 1.12 }, { name: 'vase', shape: 'vase' }],
    desc: 'Bright pink blossom crown on a dark trunk; village and avenues.' }),
  sakura: BROAD({ name: 'Sakura', pal: 'sakura', bark: 'sakura', tr: 0.045, clear: 0.28, dens: 4, fb: 0.32, amp: 0.12, sizes: { medium: { h: 6.2, cr: 3.6 }, large: { h: 8.8, cr: 5.2 } },
    dots: { colors: [CREAM, FOLIAGE.sakura[1]], n: [14, 20], size: 0.14, flat: 0.6 }, hi: 0.45, lift: 0.08, maxBumps: 5,
    variants: [{ name: 'cloud layers', shape: 'layered' }, { name: 'wide layers', shape: 'layered', cr: 1.12, h: 0.92 }, { name: 'parasol', shape: 'umbrella', cr: 1.05 }],
    desc: 'Full, pale-pink layered cloud crown, wider than tall; the meadow showpiece.' }),
  plum: BROAD({ name: 'Plum Blossom', pal: 'plum', bark: 'dark', tr: 0.04, clear: 0.34, dens: 5, sizes: { medium: { h: 5.2, cr: 2.6 }, large: { h: 7.2, cr: 3.6 } },
    dots: { colors: [FOLIAGE.plum[1], CREAM], n: [10, 16], size: 0.12, flat: 0.7 },
    variants: [{ name: 'open', shape: 'open' }, { name: 'wide open', shape: 'open', cr: 1.15, h: 0.92 }, { name: 'round', shape: 'round', cr: 0.95 }],
    desc: 'Small tree with separate violet-pink blossom puffs on dark, angular branches.' }),
  magnolia: BROAD({ name: 'Magnolia', pal: 'magnolia', bark: 'light', tr: 0.036, dens: 4, sizes: { medium: { h: 5.8, cr: 2.6 }, large: { h: 8, cr: 3.6 } },
    dots: { colors: [FLOWER.tulip[3], CREAM], n: [16, 24], size: 0.17, flat: 0.8 }, hi: 0.4,
    variants: [{ name: 'tulip cup', shape: 'vase' }, { name: 'oval', shape: 'oval' }, { name: 'round', shape: 'round', cr: 1.06 }],
    desc: 'Creamy pale-pink crown with deeper pink cup flowers.' }),
  jacaranda: BROAD({ name: 'Jacaranda', pal: 'jacaranda', bark: 'dark', tr: 0.036, clear: 0.42, fb: 0.35, sizes: { medium: { h: 6.5, cr: 3.4 }, large: { h: 9, cr: 4.8 } },
    variants: [{ name: 'parasol', shape: 'umbrella' }, { name: 'spreading', shape: 'spread', cr: 1.05 }, { name: 'vase', shape: 'vase', cr: 0.92 }],
    desc: 'Wide, flat-topped lavender-blue crown; meadow groves.' }),
  wisteria: BROAD({ name: 'Wisteria Tree', pal: 'wisteria', bark: 'dark', tr: 0.04, clear: 0.52, dens: 5, sizes: { medium: { h: 6.4, cr: 3.0 }, large: { h: 8.4, cr: 4.2 } },
    racemes: [10, 14], maxBumps: 4,
    variants: [{ name: 'spreading', shape: 'spread' }, { name: 'round', shape: 'round' }, { name: 'parasol', shape: 'umbrella', cr: 1.08 }],
    desc: 'Lilac crown with hanging flower trails held well above head height.' }),
  ornamental: BROAD({ name: 'Flowering Ornamental', pal: 'linden', bark: 'dark', tr: 0.036, dens: 4, sizes: { medium: { h: 5, cr: 2.3 }, large: { h: 7, cr: 3.2 } },
    dots: { colors: [FLOWER.blossom[0], CREAM, FLOWER.rose[1]], n: [26, 40], size: 0.12, flat: 0.7 },
    variants: [{ name: 'round', shape: 'round' }, { name: 'oval', shape: 'oval' }, { name: 'vase', shape: 'vase' }],
    desc: 'Compact green crown sprinkled with white and pink blossom (crabapple / dogwood style).' }),
  apple: BROAD({ name: 'Apple', pal: 'apple', bark: 'dark', tr: 0.045, clear: 0.28, dens: 5, sizes: { medium: { h: 4.8, cr: 2.5 }, large: { h: 6.5, cr: 3.4 } },
    dots: { colors: [C.appleFruit], n: [16, 22], size: 0.15, fruit: true },
    variants: [{ name: 'round', shape: 'round' }, { name: 'spreading', shape: 'spread', cr: 1.1 }, { name: 'open', shape: 'open', cr: 1.0 }],
    desc: 'Small orchard tree with red apples; gardens and the farm.' }),
  lemon: BROAD({ name: 'Lemon', pal: 'lemon', bark: 'light', tr: 0.04, clear: 0.24, dens: 4, sizes: { medium: { h: 4.2, cr: 2.0 }, large: { h: 5.8, cr: 2.8 } },
    dots: { colors: [C.lemonFruit], n: [14, 20], size: 0.135, fruit: true },
    variants: [{ name: 'round', shape: 'round' }, { name: 'oval', shape: 'oval' }, { name: 'dense', shape: 'round', dens: 1, cr: 1.06 }],
    desc: 'Dense glossy crown with bright lemons; gardens and the beach.' }),
  olive: BROAD({ name: 'Olive', pal: 'olive', bark: 'light', tr: 0.05, clear: 0.36, amp: 0.15, sizes: { medium: { h: 5, cr: 2.6 }, large: { h: 7, cr: 3.6 } },
    variants: [{ name: 'open', shape: 'open', stems: 2 }, { name: 'wide', shape: 'open', cr: 1.12, stems: 2 }, { name: 'round', shape: 'spread', cr: 0.95 }],
    desc: 'Silvery-green airy puffs on a twisted twin trunk; the beach and dry slopes.' }),
  palm: { type: 'palm', name: 'Palm', pal: 'palm', bark: 'palm', sizes: { medium: { h: 6.5, cr: 3.0 }, large: { h: 9.5, cr: 4.0 } },
    variants: [{ name: 'straight', lean: 0.06, fronds: 12 }, { name: 'leaning', lean: 0.22, fronds: 12 }, { name: 'twin', lean: 0.15, fronds: 9, twin: true }],
    desc: 'Ringed trunk and arching serrated fronds with nuts; along the beach.' },
  willow: BROAD({ name: 'Weeping Willow', pal: 'willow', bark: 'dark', tr: 0.048, clear: 0.34, fb: 0, amp: 0.12, dens: 5, sizes: { medium: { h: 7, cr: 3.4 }, large: { h: 10, cr: 4.8 } },
    variants: [{ name: 'curtain', shape: 'weeping' }, { name: 'wide curtain', shape: 'weeping', dens: 1, cr: 1.1 }, { name: 'tall curtain', shape: 'weeping', cr: 0.9, h: 1.08 }],
    desc: 'Rounded dome with soft hanging foliage curtains (no bare drooping limbs); by the lake.' }),
};
TREE_SPECIES.sakura.barkHex = C.sakuraBark;
const BUDGET = { medium: [1800, 450], large: [2800, 450] };

// plan a broadleaf tree (all random choices happen here, in a fixed order, so every LOD gets the same plan)
function planBroad(sp, S, V, size, r) {
  const H = S.h * (V.h ?? 1), R = S.cr * (V.cr ?? 1), y0 = H * Math.min(0.9, sp.clear * (V.clear ?? 1)), y1 = H;
  const n = sp.dens + (V.dens || 0) + (size === 'large' ? 1 : 0), rot0 = r() * TAU, shape = V.shape;
  const lobes = [];
  for (const [cnt, dist, h, rad, sy, phase = 0] of SHAPES[shape](n)) {
    for (let i = 0; i < cnt; i++) {
      const a = rot0 + ((i + phase) / cnt) * TAU + (r() - 0.5) * (0.5 * TAU / Math.max(cnt, 3));
      const dd = dist * R * (0.92 + r() * 0.16), hy = y0 + h * (y1 - y0) * (0.96 + r() * 0.08) + (shape === 'open' ? (r() - 0.5) * 0.3 * (y1 - y0) : 0);
      const rr = rad * R * (0.92 + r() * 0.16) * (shape === 'column' ? 1 : 1), sxz = 0.95 + r() * 0.1;
      lobes.push({ x: Math.cos(a) * dd, y: hy, z: Math.sin(a) * dd, r: rr, sx: sxz, sy: sy * (0.95 + r() * 0.1), sz: 2 - sxz, amp: sp.amp, freq: 1.25 + r() * 0.25, lumpy: sp.lumpy, fb: sp.fb, seed: Math.floor(r() * 997) + 1, dist: dist });
    }
  }
  // leaf clusters: smaller lobes half sunk into the outer main lobes (up and outwards), so the crown reads as clumps of
  // foliage rather than a pile of balls
  if (CROWN_MODE.bumps && shape !== 'column') {
    const hosts = lobes.map((l, i) => ({ l, i })).filter(({ l }) => l.dist > 0.2 || l.y > y0 + (y1 - y0) * 0.75).sort((a, b) => b.l.y - a.l.y).slice(0, sp.maxBumps ?? 6);
    const c = lobesCenter(lobes);
    for (const { l: h, i: hi } of hosts) for (let k = 0; k < (sp.bumps ?? 1); k++) {
      let vx = h.x - c[0] + (r() - 0.5) * h.r * 0.8, vy = h.r * (0.9 + r() * 0.6), vz = h.z - c[2] + (r() - 0.5) * h.r * 0.8; const d = Math.hypot(vx, vy, vz) || 1;
      vx /= d; vy /= d; vz /= d; const P = lobePoint(h, vx, vy, vz, []), rr = h.r * (0.56 + r() * 0.1);
      lobes.push({ x: P[0] - vx * rr * 0.62, y: P[1] - vy * rr * 0.62, z: P[2] - vz * rr * 0.62, r: rr, sx: 1, sy: h.sy, sz: 1, amp: sp.amp, freq: 1.4, lumpy: sp.lumpy, fb: sp.fb, seed: Math.floor(r() * 997) + 1, dist: h.dist, bump: true, host: hi });
    }
  }
  // keep the crown above head height (no low foliage): lift any lobe whose bottom dips under 2.3 m (willow curtains: 1.9 m)
  const minB = shape === 'weeping' ? 1.9 : Math.min(2.3, y0 * 0.95);
  for (const l of lobes) { const bottom = l.y - l.r * (l.fb > 0 ? Math.min(l.sy, l.fb + (l.sy - l.fb) * 0.25) : l.sy) * (1 + l.amp); if (bottom < minB) l.y += minB - bottom; }
  // trunk(s): base -> crown core, gently bent; extra stems lean out
  const stems = V.stems || 1, tr = H * sp.tr * (V.tr ?? 1), coreY = y0 + (y1 - y0) * (shape === 'column' ? 0.75 : 0.42), trunks = [];
  for (let s = 0; s < stems; s++) {
    const a = rot0 + (s / stems) * TAU + 0.4, off = stems > 1 ? tr * 1.3 : 0, lean = stems > 1 ? 0.09 + r() * 0.04 : 0.03 + r() * 0.04;
    const bx = Math.cos(a) * off, bz = Math.sin(a) * off, tx = Math.cos(a) * H * lean, tz = Math.sin(a) * H * lean;
    const bend = (r() - 0.5) * 0.25, ty = coreY * (stems > 1 ? 0.92 : 1);
    const pts = []; for (let i = 0; i <= 6; i++) { const t = i / 6, w = Math.sin(t * Math.PI) * bend; pts.push([bx + (tx - bx) * t * t * 0.7 + (tx - bx) * t * 0.3 + w * Math.cos(a + 1.6), -0.25 + (ty + 0.25) * t, bz + (tz - bz) * t * t * 0.7 + (tz - bz) * t * 0.3 + w * Math.sin(a + 1.6)]); }
    trunks.push({ pts, r0: tr * (stems > 1 ? 0.78 : 1), r1: tr * 0.45 });
  }
  // main branches from the top of the trunk to the outer lobes (they end inside the crown)
  const outer = lobes.filter((l) => l.dist > 0.3 && !l.bump).sort((a, b) => a.y - b.y).slice(0, Math.min(5, shape === 'open' ? 7 : 4));
  const branches = outer.map((l, i) => {
    const T = trunks[i % trunks.length].pts, f = 0.6 + r() * 0.25, p0 = T[Math.round(f * 6)];
    const ex = l.x * 0.72, ez = l.z * 0.72, ey = l.y - l.r * 0.15;
    const mid = [p0[0] + (ex - p0[0]) * 0.45, p0[1] + (ey - p0[1]) * 0.62, p0[2] + (ez - p0[2]) * 0.45];
    return { pts: [p0, mid, [ex, ey, ez]], r0: tr * 0.5, r1: tr * 0.2 };
  });
  // roots: short flares into the ground
  const roots = []; for (let i = 0; i < 4; i++) { const a = rot0 + i * TAU / 4 + (r() - 0.5) * 0.5, L = tr * (1.35 + r() * 0.3); roots.push({ pts: [[Math.cos(a) * tr * 0.4, tr * 1.3, Math.sin(a) * tr * 0.4], [Math.cos(a) * L * 0.7, tr * 0.3, Math.sin(a) * L * 0.7], [Math.cos(a) * L, -0.25, Math.sin(a) * L]], r0: tr * 0.62, r1: tr * 0.4 }); }
  const dots = sp.dots ? surfaceDots(lobes, sp.dots.n[size === 'large' ? 1 : 0], r, { up: sp.dots.fruit ? -0.1 : 0.45, minY: sp.dots.fruit ? 1.6 : 0 }) : [];
  const racemes = [];
  if (sp.racemes) {
    const ring = lobes.filter((l) => !l.bump && l.dist > 0.3), want = sp.racemes[size === 'large' ? 1 : 0];
    for (let i = 0; i < want; i++) {
      const l = ring[i % ring.length], a = Math.atan2(l.z, l.x) + (r() - 0.5) * 1.3, out = 0.55 + r() * 0.3;
      let vx = Math.cos(a) * out, vy = -0.75 - r() * 0.2, vz = Math.sin(a) * out; const d = Math.hypot(vx, vy, vz); vx /= d; vy /= d; vz /= d;
      const P = lobePoint(l, vx, vy, vz, []);
      if (lobes.some((o) => o !== l && insideLobe(o, P[0], P[1] - 0.15, P[2], 0.98))) continue;
      racemes.push({ x: P[0], y: P[1] + 0.12, z: P[2], k: r(), L: Math.min(P[1] - 2.2, 1.0 + r() * 0.6) });
    }
  }
  // weeping willow: a curtain of hanging foliage from the dome's rim, in soft vertical folds with a scalloped hem
  let skirt = null;
  if (shape === 'weeping') { const top = Math.min(...lobes.map((l) => l.y)) + R * 0.16; skirt = { R: R * 0.98, top, hem: Math.max(1.9, H * 0.27), folds: 17 + (size === 'large' ? 3 : 0) + (V.dens || 0) * 2, seed: Math.floor(r() * 997) + 1 }; }
  return { H, R, y0, y1, lobes, trunks, branches, roots, dots, racemes, tr, skirt };
}
function skirtGeo(plan, pal, lod) {
    const K = plan.skirt, Ls = K.top - K.hem, R0 = K.R, prof = lod === 0
      ? [[0.66, K.top + 0.35], [0.86, K.top - Ls * 0.15], [0.99, K.top - Ls * 0.52], [1.1, K.hem], [1.0, K.hem + 0.15], [0.86, K.top - Ls * 0.5], [0.62, K.top + 0.2]]
      : [[0.66, K.top + 0.35], [1.1, K.hem], [0.98, K.hem + 0.18], [0.6, K.top + 0.2]];
    let g = lathe(prof.map(([a, b]) => [a * R0, b]).reverse(), Math.round(K.folds * (lod === 0 ? 3.5 : 1.4))); g.deleteAttribute('normal'); g.deleteAttribute('uv'); g = mergeVertices(g, 1e-3);
    const p = g.attributes.position, ph = K.seed * 0.37;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(x, z), fold = Math.cos(a * K.folds + ph), f = smooth(K.top + 0.3, K.top - Ls * 0.4, y);
      const k = 1 + 0.15 * fold * f, hem = smooth(K.hem + Ls * 0.35, K.hem, y);
      p.setXYZ(i, x * k, y - hem * 0.55 * (0.5 + 0.5 * fold), z * k);
    }
    g.computeVertexNormals();
    return finish(g, foliageTone(pal, { y0: K.hem, y1: plan.y1, R: plan.R }, { lift: 0.24 }), { tex: TEX.leaf });
}
function buildBroad(sp, plan, lod, size) {
  const { lobes, y0, y1, R } = plan, pal = FOLIAGE[sp.pal], tone = foliageTone(pal, { y0: Math.min(...lobes.map((l) => l.y - l.r * l.sy)), y1: Math.max(...lobes.map((l) => l.y + l.r * l.sy)), R: R * 1.05 }, { hi: sp.hi ?? 1, lift: sp.lift ?? 0 });
  const barkHex = sp.barkHex || BARK[sp.bark], bt = barkTone(barkHex, y0, { birch: sp.bark === 'birch' });
  const parts = [], ao = { y0: -0.2, y1: 1.2, min: 0.88 };
  if (plan.skirt) parts.push(skirtGeo(plan, pal, lod));
  if (lod === 0) {
    for (const t of plan.trunks) parts.push(finish(limbGeo(t.pts, t.r0, t.r1, 10, 0.75), bt, { tex: TEX.bark, ao }));
    for (const b of plan.branches) parts.push(finish(limbGeo(b.pts, b.r0, b.r1, 7), bt, { tex: TEX.bark }));
    if (plan.trunks.length === 1) for (const ro of plan.roots) parts.push(finish(tube(ro.pts, (t) => lerp(ro.r0, ro.r1, t), 6, { cap: false }), bt, { tex: TEX.bark, ao }));
    // crown: big outer lobes at detail 3, the rest at 2; drop detail until the budget is met
    const budget = BUDGET[size][0];
    if (CROWN_MODE.lod0 === 'hull' && !plan.open) {
      const c = lobesCenter(lobes); c[1] = Math.max(c[1], y0 + (y1 - y0) * 0.35);
      parts.push(finish(hullGeo(lobes, size === 'large' ? 7 : 6, c), tone, { tex: TEX.leaf }));
    } else {
    let details = lobes.map((l) => (l.bump ? 2 : l.r > R * 0.4 && l.dist > 0.1 ? 3 : 2)), crown; const memo = new Map();
    for (let pass = 0; pass < 40; pass++) {
      crown = crownLobes(lobes, details, tone, TEX.leaf, memo);
      const total = parts.reduce((s, g) => s + tris(g), 0) + crown.reduce((s, g) => s + tris(g), 0) + plan.dots.length * 20 + plan.racemes.length * 60;
      if (total <= budget) break;
      let i = -1; details.forEach((d, k) => { if (d > (lobes[k].bump ? 0 : 1) && (i < 0 || d > details[i] || (d === details[i] && lobes[k].r < lobes[i].r))) i = k; });
      if (i < 0) break; details[i]--;
    }
    parts.push(...crown);
    }
  } else {
    for (const t of plan.trunks) parts.push(finish(limbGeo([t.pts[0], t.pts[3], t.pts[6]], t.r0 * 1.15, t.r1, 5, 0.4), bt, { tex: TEX.bark, ao }));
    for (const b of plan.branches.slice(0, plan.racemes.length ? 0 : 2)) parts.push(finish(limbGeo([b.pts[0], b.pts[2]], b.r0, b.r1, 4), bt, { tex: TEX.bark }));
    const shape = sp.variants.find((v) => v === plan.V)?.shape;
    if (plan.open) {
      // separate puffs: one small shell per puff (the puff and its leaf clusters), so the gaps between puffs stay open
      const groups = lobes.map((l, i) => (l.bump ? null : [l, ...lobes.filter((b) => b.bump && b.host === i)])).filter(Boolean);
      groups.sort((a, b) => b[0].r - a[0].r);
      groups.forEach((gr, k) => parts.push(finish(hullGeo(gr, k < 3 ? 1 : 0, [gr[0].x, gr[0].y, gr[0].z], { lobeNormals: 0.4 }), tone, { tex: TEX.leaf })));
    } else if (plan.V.shape === 'layered') {
      // cloud layers: one shell per layer, so the gaps between the layers stay (a single shell would fill them)
      const ys = lobes.map((l) => l.y), lo2 = Math.min(...ys), span = Math.max(0.01, Math.max(...ys) - lo2), groups = [[], [], []];
      for (const l of lobes) groups[Math.min(2, Math.floor(((l.y - lo2) / span) * 3))].push(l);
      groups.filter((g) => g.length).forEach((g) => parts.push(finish(padGeo(g, 12), tone, { tex: TEX.leaf })));
    } else {
      const c = lobesCenter(lobes); c[1] = Math.max(c[1], y0 + (y1 - y0) * 0.35);
      parts.push(finish(hullGeo(lobes, plan.skirt ? 2 : 3, c, { lobeNormals: 0.5 }), tone, { tex: TEX.leaf }));
    }
  }
  // fruit / blossom dots
  if (sp.dots) {
    const ds = lod === 0 ? plan.dots : plan.dots.filter((_, i) => i % 3 === 0).slice(0, 8);
    for (const d of ds) {
      const col = sp.dots.colors[Math.floor(d.k * sp.dots.colors.length)], s = sp.dots.size * (0.85 + d.k * 0.3) * (lod ? 1.5 : 1);
      const g = lod === 0 ? softBall(s, 0) : octa(s);
      if (sp.dots.flat) g.scale(1, sp.dots.flat, 1);
      const out = sp.dots.fruit ? 0.35 : 0.55;
      g.translate(d.x + d.nx * s * out, d.y + d.ny * s * out - (sp.dots.fruit ? s * 0.4 : 0), d.z + d.nz * s * out);
      parts.push(finish(g, vTone(shadeHex(col, 0.85), shadeHex(col, 1.06), d.y - s, d.y + s)));
    }
  }
  // wisteria flower trails: soft hanging teardrops, light at the top, deeper at the tip
  if (plan.racemes.length) {
    const pal2 = FOLIAGE.wisteria, rs = lod === 0 ? plan.racemes : plan.racemes.filter((_, i) => i % 3 === 0).slice(0, 4);
    for (const d of rs) {
      const L = d.L, w = 0.2 + d.k * 0.06, prof = lod === 0 ? [[0.01, -L], [w * 0.42, -L * 0.94], [w * 0.75, -L * 0.72], [w, -L * 0.35], [w * 0.8, -L * 0.06], [0.01, 0.08]] : [[0.01, -L], [w * 0.8, -L * 0.6], [w, -L * 0.2], [0.01, 0.08]];
      const g = lathe(prof, lod === 0 ? 6 : 3); g.translate(d.x, d.y - 0.05, d.z);
      parts.push(finish(g, vTone(pal2[2], pal2[1], d.y - L, d.y - L * 0.15), { tex: TEX.leaf }));
    }
  }
  return finalize(parts);
}

// conifers: stacked soft tiers (scalloped skirts), never cones
function tierGeo(R, h, { scallops = 6, sc = 0.09, droop = 0.18, lod = 0, seed = 1 } = {}) {
  const prof = lod === 0
    ? [[0.001, 1], [0.34, 0.82], [0.7, 0.46], [0.94, 0.12], [1, -0.02], [0.82, -0.08], [0.2, 0.14]]
    : [[0.001, 1], [1, 0], [0.2, 0.12]];
  let g = lathe(prof.map(([a, b]) => [a * R, b * h]).reverse(), lod === 0 ? Math.max(16, Math.round(2.6 * scallops)) : Math.max(10, Math.round(1.6 * scallops)));
  g.deleteAttribute('normal'); g.deleteAttribute('uv'); g = mergeVertices(g, 1e-3);
  const p = g.attributes.position, ph = seed * 1.7;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), rr = Math.hypot(x, z), f = rr / R, a = Math.atan2(x, z);
    const wav = Math.cos(a * scallops + ph), k = 1 + sc * wav * f * f;
    p.setXYZ(i, x * k, y - droop * h * f * f * (0.75 + 0.25 * wav), z * k);
  }
  g.computeVertexNormals(); return g;
}
function planConifer(sp, S, V, size, r) {
  const H = S.h * (V.h ?? 1), R = S.cr * (V.R ?? 1), n = (V.tiers ?? 6) + (size === 'large' ? 1 : 0), clear = H * (V.clear ?? sp.clear);
  const tiers = [], gap = V.gap ?? 1, tipH = H * 0.1;
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1), y = clear + (H - clear - tipH * 1.6) * Math.pow(t, 0.95), Ri = R * lerp(1, 0.3, Math.pow(t, 0.92)) * (0.96 + r() * 0.08);
    const hi = ((H - clear) / n) * 1.85 / gap * (1 - t * 0.25);
    tiers.push({ y, R: Ri, h: hi, seed: Math.floor(r() * 997) + 1, rot: r() * TAU });
  }
  const top = tiers[n - 1];
  return { H, R, tiers, tip: { y: top.y + top.h * 0.9, r: top.R * 0.45, seed: Math.floor(r() * 997) + 1 }, tr: H * sp.tr, clear, droop: V.droop ?? sp.droop ?? 0.16, scallops: sp.scallops ?? 6 };
}
function buildConifer(sp, plan, lod) {
  const pal = FOLIAGE[sp.pal], tone = foliageTone(pal, { y0: plan.clear - 0.3, y1: plan.H, R: plan.R }, { lift: 0.24 }), parts = [];
  const bt = barkTone(BARK[sp.bark], plan.clear + 0.5);
  parts.push(finish(limbGeo([[0, -0.25, 0], [0.02, plan.H * 0.4, 0], [0, plan.H * 0.8, 0]], plan.tr, plan.tr * 0.35, lod ? 5 : 9, lod ? 0.3 : 0.5), bt, { tex: TEX.bark, ao: { y0: -0.2, y1: 1.4, min: 0.82 } }));
  for (const t of plan.tiers) {
    const g = tierGeo(t.R, t.h, { lod, seed: t.seed, droop: plan.droop, scallops: plan.scallops }); g.rotateY(t.rot); g.translate(0, t.y, 0);
    parts.push(finish(g, tone, { tex: TEX.leaf }));
  }
  const tip = blob(plan.tip.r * 0.8, lod ? 0 : 1, { amp: 0.08, seed: plan.tip.seed, sy: 1.7 }).translate(0, plan.tip.y - plan.tip.r * 0.2, 0);
  parts.push(finish(tip, tone, { tex: TEX.leaf }));
  return finalize(parts);
}

// palms: a ringed, gently curved trunk; arching serrated fronds with a folded midrib (thick, so no double-sided material)
function planPalm(sp, S, V, size, r) {
  const H = S.h, rot0 = r() * TAU, trunks = [];
  const nT = V.twin ? 2 : 1;
  for (let s = 0; s < nT; s++) {
    const a = rot0 + s * Math.PI, hh = H * (s ? 0.78 : 1), lean = V.lean * (s ? 1.3 : 1), pts = [];
    for (let i = 0; i <= 14; i++) { const t = i / 14; pts.push([Math.cos(a) * hh * lean * t * t + (V.twin ? Math.cos(a) * 0.25 : 0), -0.3 + (hh + 0.3) * t, Math.sin(a) * hh * lean * t * t + (V.twin ? Math.sin(a) * 0.25 : 0)]); }
    const top = pts[14], fronds = [], nf = Math.round((V.fronds + (size === 'large' ? 2 : 0)) * (s ? 0.7 : 1));
    for (let f = 0; f < nf; f++) {
      const fa = rot0 + (f / nf) * TAU + (r() - 0.5) * 0.3, layer = f % 2, L = S.cr * (layer ? 0.85 : 1.05) * (0.92 + r() * 0.16), lift = layer ? 0.7 : 0.45;
      fronds.push({ a: fa, L, lift, w: 0.42 * (S.cr / 3) + 0.05, droop: layer ? 0.7 : 0.95 });
    }
    const nuts = []; for (let k = 0; k < 4; k++) { const na = rot0 + k * 1.7; nuts.push([top[0] + Math.cos(na) * 0.2, top[1] - 0.28 - (k % 2) * 0.1, top[2] + Math.sin(na) * 0.2]); }
    trunks.push({ pts, top, fronds, nuts, r0: 0.2 * (H / 6.5) * (s ? 0.85 : 1) });
  }
  return { H, trunks };
}
function buildPalm(sp, plan, lod) {
  const parts = [], pal = FOLIAGE.palm, B = lin(BARK.palm), D = lin(shadeHex(BARK.palm, 0.78));
  for (const T of plan.trunks) {
    const pts = lod ? T.pts.filter((_, i) => i % 3 === 0 || i === 14) : T.pts, n = pts.length;
    const g = tube(pts, (t) => { const i = Math.round(t * (n - 1)); return T.r0 * (1.25 - 0.45 * t) * (1 + (lod ? 0 : 0.07 * (i % 2))) * (1 + 0.5 * (1 - smooth(0, 0.08, t))); }, lod ? 4 : 8);
    parts.push(finish(g, (x, y) => mixC(D, B, 0.5 + 0.5 * Math.cos(y * TAU / ((T.top[1] + 0.3) / (lod ? 4.7 : 14)))), { tex: TEX.bark, ao: { y0: -0.2, y1: 1.2, min: 0.85 } }));
    const top = T.top, box = { y0: top[1] - 2.5, y1: top[1] + 1.2, R: 3, cx: top[0], cz: top[2] };
    const tone = foliageTone(pal, box);
    // a crown knob hides where the fronds meet
    parts.push(finish(blob(T.r0 * 1.5, lod ? 0 : 1, { amp: 0.1, seed: 3, sy: 0.9 }).translate(top[0], top[1] + 0.05, top[2]), tone, { tex: TEX.leaf }));
    for (const f of (lod ? T.fronds.filter((_, i) => i < (plan.trunks.length > 1 ? (T === plan.trunks[0] ? 7 : 4) : 9)) : T.fronds)) {
      const m = lod ? 5 : 10, P = [];
      for (let i = 0; i < m; i++) {
        const s = i / (m - 1), hd = f.L * s, vy = f.L * (f.lift * s - f.droop * s * s * 0.9);
        P.push([top[0] + Math.cos(f.a) * hd, top[1] + 0.1 + vy, top[2] + Math.sin(f.a) * hd]);
      }
      const g = tube(P, (t) => { const i = Math.round(t * (m - 1)); return Math.max(0.012, f.w * Math.pow(Math.sin(Math.PI * Math.min(1, t * 1.08 + 0.04)), 0.75) * (lod || i % 2 === 0 || i === m - 1 ? 1 : 0.6)); }, lod ? 3 : 4, { flat: 0.16, cap: false });
      parts.push(finish(g, tone, { tex: TEX.leaf }));
    }
    for (const nut of (T !== plan.trunks[0] ? [] : lod ? T.nuts.slice(0, 2) : T.nuts)) parts.push(finish(softBall(0.15, 0).translate(...nut), C.coconut));
  }
  return finalize(parts);
}

// the public builder
const _treeCache = new Map();
export function treeGeometry(species, { size = 'medium', variant = 0, lod = 0, seed = 1 } = {}) {
  const sp = TREE_SPECIES[species]; if (!sp) throw new Error('unknown tree species ' + species);
  const V = sp.variants[((variant % sp.variants.length) + sp.variants.length) % sp.variants.length], S = sp.sizes[size] || sp.sizes.medium;
  const r = rng((hashStr(species) ^ Math.imul(variant + 1, 7919) ^ Math.imul(seed, 104729) ^ (size === 'large' ? 0x5bd1e995 : 0)) >>> 0);
  const type = V.type || sp.type;
  if (type === 'palm') return buildPalm(sp, planPalm(sp, S, V, size, r), lod);
  if (type === 'conifer') return buildConifer({ ...sp, droop: V.droop ?? sp.droop }, planConifer(sp, S, V, size, r), lod);
  const plan = planBroad(sp, S, V, size, r); plan.open = V.shape === 'open'; plan.V = V;
  return buildBroad(sp, plan, lod, size);
}
// cached (the world builds each species/size/variant/lod once and instances it)
export function treeGeometryCached(species, o = {}) {
  const k = `${species}|${o.size || 'medium'}|${o.variant || 0}|${o.lod || 0}|${o.seed || 1}`;
  let g = _treeCache.get(k); if (!g) { g = treeGeometry(species, o); _treeCache.set(k, g); } return g;
}

// ---------------------------------------------------------------- bushes and garden plants
// a bush crown: designed lobes merged into one shell (no hidden faces). Flowering bushes carry their blossom twice:
// as soft colour patches painted into the shell (so the bush reads as "in bloom" from any distance) and as a few
// raised flowers for close-up depth.
function bushLobes(r, list) {
  return list.map(([x, y, z, rad, sy = 0.85, sx = 1, sz = 1]) => ({ x, y, z, r: rad, sx, sy, sz, amp: 0.12, freq: 2.0, lumpy: 0.3, fb: 0.45, seed: Math.floor(r() * 997) + 1, dist: 1 }));
}
function bloomTone(base, cols, cover, scale, seed) {   // the foliage tone with patches of flower colour on the upper surfaces
  const F = cols.map(lin);
  return (x, y, z, nx, ny, nz) => {
    const c = base(x, y, z, nx, ny, nz), n = noise3(x * scale + seed, y * scale, z * scale - seed) * 0.5 + 0.5;
    const t = smooth(1 - cover, 1 - cover + 0.12, n) * smooth(-0.35, 0.2, ny);
    if (t <= 0) return c;
    const f = F[Math.floor((noise3(x * scale * 0.7 - seed, y * 2, z * scale * 0.7) * 0.5 + 0.5) * F.length) % F.length];
    return mixC(c, mulC(f, 0.92 + 0.12 * (ny * 0.5 + 0.5)), t);
  };
}
function bushCrown(lobes, pal, lod, { detail = [3, 1], flowers = null, bloom = null, r, center = null, lift = 0, normals = 0.35 } = {}) {
  const parts = [], c = center || lobesCenter(lobes);
  const y0 = Math.min(...lobes.map((l) => l.y - l.r * l.sy)), y1 = Math.max(...lobes.map((l) => l.y + l.r * l.sy)), R = Math.max(...lobes.map((l) => Math.hypot(l.x, l.z) + l.r));
  let tone = foliageTone(pal, { y0, y1, R }, { lift });
  if (bloom) tone = bloomTone(tone, bloom.colors, bloom.cover, bloom.scale ?? 4.5, bloom.seed ?? 3.3);
  parts.push(finish(hullGeo(lobes, detail[lod ? 1 : 0], c, { lobeNormals: normals }), tone, { tex: TEX.leaf }));
  if (flowers) {
    const ds = surfaceDots(lobes, flowers.n, r, { up: flowers.up ?? 0.5 }), list = lod ? ds.slice(0, flowers.far ?? 3) : ds;
    for (const d of list) {
      const col = flowers.colors[Math.floor(d.k * flowers.colors.length)], s = flowers.size * (0.8 + d.k * 0.4) * (lod ? 1.25 : 1);
      let g;
      if (lod) g = octa(s);
      else if (flowers.shape === 'rose') g = lathe([[0.001, -s * 0.5], [s * 0.8, -s * 0.2], [s, s * 0.25], [s * 0.45, s * 0.45], [0.001, s * 0.3]], 5);
      else g = softBall(s, flowers.detail ?? 0);
      if (flowers.flat) g.scale(1, flowers.flat, 1);
      g.translate(d.x + d.nx * s * 0.35, d.y + d.ny * s * 0.35, d.z + d.nz * s * 0.35);
      parts.push(finish(g, flowers.shape === 'rose' ? (px, py, pz, nx, ny) => mixC(lin(shadeHex(col, 1.05)), lin(shadeHex(col, 0.72)), smooth(0.3, 0.95, ny) * smooth(d.y, d.y + s * 0.4, py)) : vTone(shadeHex(col, 0.86), shadeHex(col, 1.06), d.y - s, d.y + s)));
    }
  }
  return parts;
}
function potGeo(kind, lod) {   // pots and planters: soft lathe forms with a rim and a soil top (LOD1: fewer sides, same outline)
  const seg = lod ? 6 : 12, parts = [];
  const prof = {
    terracotta: [[[0.001, 0], [0.2, 0], [0.27, 0.36], [0.31, 0.4], [0.27, 0.45]], [[0.001, 0], [0.21, 0], [0.31, 0.42], [0.25, 0.44]], C.potTerracotta, 0.42, 0.26, 0.45],
    ceramic: [[[0.001, 0], [0.16, 0], [0.26, 0.1], [0.27, 0.28], [0.2, 0.46], [0.22, 0.5], [0.19, 0.49]], [[0.001, 0], [0.18, 0], [0.27, 0.24], [0.21, 0.5], [0.19, 0.49]], C.potGlazeBlue, 0.48, 0.2, 0.5],
    tall: [[[0.001, 0], [0.2, 0], [0.26, 0.78], [0.29, 0.8], [0.29, 0.86], [0.25, 0.85]], [[0.001, 0], [0.2, 0], [0.29, 0.84], [0.25, 0.85]], C.potCream, 0.84, 0.25, 0.86],
  }[kind];
  if (prof) {
    const [p0, p1, col, top, rr, H] = prof;
    parts.push(finish(lathe(lod ? p1 : p0, seg), vTone(shadeHex(col, 0.84), shadeHex(col, kind === 'ceramic' ? 1.08 : 1), 0, H), { tex: kind === 'terracotta' ? TEX.plaster : -1 }));
    parts.push(finish(lathe([[rr - 0.01, top - 0.02], [0.001, top - 0.01]], seg), C.soilDark));
    return { parts, top, r: rr };
  }
  // planter box (wood)
  parts.push(place(finish(rbox(1.1, 0.42, 0.42, 0.04, lod ? 0 : 1), vTone(shadeHex(WOOD.honey, 0.8), WOOD.honey, -0.2, 0.2), { tex: TEX.planks }), { y: 0.21 }));
  parts.push(place(finish(rbox(1.0, 0.04, 0.34, 0.015, 0), C.soilDark), { y: 0.4 })); return { parts, top: 0.42, r: 0.5, box: true };
}
// a low soft mound with a lobed outline (ground cover, bed cushions): a lathe dome whose radius ripples with the angle
function moundGeo(R, h, { lobes = 5, amp = 0.1, seed = 1, lod = 0, sx = 1, sz = 1, seg = 0 } = {}) {
  const prof = lod ? [[0.001, h], [0.7, 0.7 * h], [1, 0]] : [[0.001, h], [0.42, 0.93 * h], [0.75, 0.66 * h], [0.94, 0.26 * h], [1, 0]];
  let g = lathe(prof.map(([a, b]) => [a * R, b]).reverse(), seg || (lod ? Math.max(5, lobes) : Math.max(12, lobes * 3))); g.deleteAttribute('normal'); g.deleteAttribute('uv'); g = mergeVertices(g, 1e-3);
  const p = g.attributes.position, ph = seed * 2.3;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(x, z), k = 1 + amp * Math.cos(a * lobes + ph) + amp * 0.5 * Math.cos(a * (lobes + 2) - ph * 1.7);
    const bump = 1 + 0.18 * noise3(x * sx * 7 + seed, seed * 3.1, z * sz * 7 - seed) * smooth(0.02, 0.4, y / h);
    p.setXYZ(i, x * k * sx, y * (0.9 + 0.1 * k) * bump, z * k * sz);
  }
  g.computeVertexNormals(); return g;
}
function slatPart(w, h, d, x, y, z, col, ry = 0) { return place(finish(rbox(w, h, d, Math.min(w, h, d) * 0.3, 0), vTone(shadeHex(col, 0.86), col, -0.2, 2.2), { tex: TEX.wood }), { x, y, z, ry }); }
const BUSH = (o) => o;
export const BUSHES = {
  hydrangea: BUSH({ name: 'Hydrangea', cat: 'flowering bush', big: true, desc: 'Round bush carrying big blue, lilac or pink flower balls.', variants: ['blue', 'lilac', 'pink'] }),
  azalea: BUSH({ name: 'Azalea', cat: 'flowering bush', desc: 'Low mounded bush covered in pink, coral or white blossom.', variants: ['pink', 'coral', 'white'] }),
  roseBush: BUSH({ name: 'Rose Bush', cat: 'flowering bush', desc: 'Dark-green bush with red, pink or cream roses.', variants: ['red', 'pink', 'cream'] }),
  camellia: BUSH({ name: 'Camellia', cat: 'flowering bush', big: true, desc: 'Upright glossy dark-green shrub with pink, white or red flowers.', variants: ['pink', 'white', 'red'] }),
  boxwoodRound: BUSH({ name: 'Boxwood Ball', cat: 'decorative shrub', big: true, desc: 'Neatly clipped round shrub.', variants: ['small', 'medium', 'large'] }),
  boxwoodTopiary: BUSH({ name: 'Boxwood Topiary', cat: 'decorative shrub', desc: 'Clipped balls on a stem in a terracotta pot.', variants: ['double ball', 'triple ball', 'cone of balls'] }),
  hedge: BUSH({ name: 'Hedge Block', cat: 'decorative shrub', big: true, desc: 'A 2 m length of clipped hedge with soft rounded edges (tiles end to end).', variants: ['low', 'medium', 'tall'] }),
  hosta: BUSH({ name: 'Hosta', cat: 'small ornamental', desc: 'A rosette of broad leaves.', variants: ['green', 'blue-green', 'light'] }),
  fern: BUSH({ name: 'Fern', cat: 'fern', desc: 'Arching serrated fronds from a central crown.', variants: ['small', 'medium', 'large'] }),
  groundCover: BUSH({ name: 'Ground Cover', cat: 'ground cover', desc: 'Low creeping mat in flower (thyme, clover, creeping phlox).', variants: ['thyme', 'clover', 'phlox'] }),
  climber: BUSH({ name: 'Climbing Plant on Trellis', cat: 'climber', desc: 'A painted trellis panel with clematis, a climbing rose or ivy.', variants: ['clematis', 'climbing rose', 'green ivy'] }),
  flowerBed: BUSH({ name: 'Flower Bed', cat: 'flower bed', desc: 'A bordered bed of soil planted with flowers in colour rows.', variants: ['stone border', 'wood border', 'round stone'] }),
  tallGrass: BUSH({ name: 'Tall Grass', cat: 'grass', desc: 'Arching ornamental grass clump (pampas with plumes, dune grass, fountain grass).', variants: ['pampas', 'dune', 'fountain'] }),
  lavenderBush: BUSH({ name: 'Lavender Bush', cat: 'garden plant', desc: 'Soft grey-green mound with purple flower spikes.', variants: ['small', 'medium', 'wide'] }),
  pottedPlant: BUSH({ name: 'Potted Plant', cat: 'potted plant', desc: 'Terracotta, glazed, tall cream and wooden planters with a shrub, flowers or a fern.', variants: ['terracotta shrub', 'glazed flowering', 'tall cream fern', 'planter box flowers'] }),
};
function fronds(P, n, L, w, rise, droop, pal, lod, r, y0 = 0, wv = 0.55) {   // arching serrated fronds (ferns, potted fern)
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + r() * 0.3, LL = L * (0.85 + r() * 0.3), m = lod ? 3 : 8, pts = [], up = rise * (1 - (i % 3) * 0.12);
    for (let k = 0; k < m; k++) { const t = k / (m - 1); pts.push([Math.cos(a) * LL * t, y0 + LL * (up * t - droop * t * t) + 0.02, Math.sin(a) * LL * t]); }
    P.push(finish(tube(pts, (t) => { const k = Math.round(t * (m - 1)); return Math.max(0.006, w * Math.sin(Math.PI * Math.min(1, t * 1.02 + 0.06)) ** 0.7 * (lod || k % 2 === 0 ? 1 : wv)); }, 3, { flat: 0.2, cap: false }),
      foliageTone(pal, { y0, y1: y0 + LL * 0.5, R: LL }), { tex: TEX.leaf }));
  }
}
export function bushGeometry(kind, { variant = 0, lod = 0, seed = 1 } = {}) {
  const r = rng((hashStr(kind) ^ Math.imul(variant + 1, 7919) ^ Math.imul(seed, 104729)) >>> 0), v = variant % (BUSHES[kind]?.variants.length || 3);
  const P = [];
  switch (kind) {
    case 'hydrangea': {
      const L = bushLobes(r, [[0, 0.5, 0, 0.55], [0.38, 0.42, 0.1, 0.42], [-0.32, 0.44, 0.2, 0.42], [0.05, 0.42, -0.36, 0.42], [0, 0.78, 0, 0.42]]);
      const col = FLOWER.hydrangea[v];
      P.push(...bushCrown(L, FOLIAGE.bush, lod, { r, detail: [2, 1], bloom: { colors: [col], cover: 0.18, scale: 3 }, flowers: { n: 4, colors: [col, shadeHex(col, 1.08), mixHex(col, CREAM, 0.25)], size: 0.2, detail: 1, up: 0.9, far: 3 } }));
      break;
    }
    case 'azalea': {
      const L = bushLobes(r, [[0, 0.36, 0, 0.5, 0.72], [0.42, 0.3, 0.05, 0.38, 0.72], [-0.4, 0.3, 0.12, 0.38, 0.72], [0.06, 0.32, -0.38, 0.36, 0.72], [0.05, 0.56, 0.05, 0.34, 0.7]]);
      const col = [FLOWER.tulip[3], FLOWER.tulip[0], CREAM][v];
      P.push(...bushCrown(L, FOLIAGE.bush, lod, { r, detail: [3, 1], bloom: { colors: [col, mixHex(col, CREAM, 0.3)], cover: 0.52, scale: 5.5 }, flowers: { n: 8, colors: [col, shadeHex(col, 1.08)], size: 0.075, up: 0.8, far: 4, flat: 0.7 } }));
      break;
    }
    case 'roseBush': {
      const L = bushLobes(r, [[0, 0.45, 0, 0.42, 0.9], [0.3, 0.38, 0.12, 0.34, 0.95], [-0.26, 0.4, 0.15, 0.34, 0.95], [0.02, 0.4, -0.3, 0.33, 0.95], [0.05, 0.72, 0.02, 0.3, 0.9]]);
      const col = [FLOWER.rose[0], FLOWER.rose[1], FLOWER.rose[2]][v];
      P.push(...bushCrown(L, FOLIAGE.hedge, lod, { r, detail: [2, 1], bloom: { colors: [col], cover: 0.12, scale: 6 }, flowers: { n: 7, colors: [col, shadeHex(col, 1.06)], size: 0.09, shape: 'rose', up: 0.4, far: 4 } }));
      break;
    }
    case 'camellia': {
      const L = bushLobes(r, [[0, 0.55, 0, 0.45, 1.2], [0.2, 1.0, 0.05, 0.4, 1.1], [-0.18, 0.95, 0.12, 0.38, 1.1], [0.0, 1.35, -0.05, 0.32, 1.0]]);
      const col = [FLOWER.tulip[3], CREAM, FLOWER.rose[0]][v];
      P.push(...bushCrown(L, FOLIAGE.hedge, lod, { r, detail: [3, 1], bloom: { colors: [col], cover: 0.14, scale: 6 }, flowers: { n: 8, colors: [col, shadeHex(col, 1.06)], size: 0.09, up: 0.2, far: 4, flat: 0.75 } }));
      break;
    }
    case 'boxwoodRound': {
      const s = [0.32, 0.45, 0.6][v];
      const L = bushLobes(r, [[0, s * 0.95, 0, s, 0.95]]); L[0].amp = 0.05; L[0].lumpy = 0.12; L[0].fb = 0.6;
      P.push(...bushCrown(L, FOLIAGE.hedge, lod, { r, detail: [3, 1] }));
      break;
    }
    case 'boxwoodTopiary': {
      const pot = potGeo('terracotta', lod); P.push(...pot.parts);
      P.push(finish(tube([[0, pot.top - 0.05, 0], [0, 1.3, 0]], 0.025, lod ? 3 : 6, { cap: false }), BARK.dark, { tex: TEX.bark }));
      const balls = v === 0 ? [[0.66, 0.24], [1.2, 0.28]] : v === 1 ? [[0.62, 0.2], [1.0, 0.25], [1.42, 0.18]] : [[0.68, 0.3], [1.08, 0.23], [1.38, 0.15]];
      for (const [y, rad] of balls) {
        const g = lod ? new THREE.SphereGeometry(rad, 5, 3) : new THREE.SphereGeometry(rad, 10, 7); g.deleteAttribute('uv'); g.translate(0, y, 0);
        P.push(finish(g, foliageTone(FOLIAGE.hedge, { y0: y - rad, y1: y + rad, R: rad }), { tex: TEX.leaf }));
      }
      break;
    }
    case 'hedge': {
      const h = [0.75, 1.1, 1.6][v], w = 2.0, d = 0.8;
      let g = rbox(w, h, d, 0.28, lod ? 0 : 2);
      g.deleteAttribute('uv'); g.deleteAttribute('normal'); g = mergeVertices(g);
      const p = g.attributes.position, o = r() * 50;
      for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 + 0.035 * noise3(x * 2.2 + o, y * 2.2, z * 2.2); p.setXYZ(i, x * k, y * k, z * k); }
      g.computeVertexNormals(); g.translate(0, h / 2 - 0.02, 0);
      P.push(finish(g, foliageTone(FOLIAGE.hedge, { y0: 0, y1: h, R: 1.2 }), { tex: TEX.leaf }));
      break;
    }
    case 'hosta': {
      const pal = [FOLIAGE.bush, FOLIAGE.cypress, FOLIAGE.birch][v], n = lod ? 5 : 9;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * TAU + r() * 0.3, L = 0.38 + r() * 0.12, up = 0.55 + (i % 2) * 0.2;
        const pts = [[0, 0.02, 0], [Math.cos(a) * L * 0.4, L * up, Math.sin(a) * L * 0.4], [Math.cos(a) * L, L * up * 0.7, Math.sin(a) * L]];
        P.push(finish(tube(lod ? [pts[0], pts[2]] : pts, (t) => 0.02 + 0.11 * Math.sin(Math.PI * Math.min(1, t * 1.1)) ** 0.8, 4, { flat: 0.2, cap: false }), foliageTone(pal, { y0: 0, y1: 0.35, R: 0.5 }), { tex: TEX.leaf }));
      }
      break;
    }
    case 'fern': {
      const s = [0.75, 1, 1.3][v];
      fronds(P, lod ? 6 : 9, 0.62 * s, 0.11 * s, 1.5, 1.05, FOLIAGE.fern, lod, r);
      break;
    }
    case 'groundCover': {
      const pal = [FOLIAGE.fern, FOLIAGE.bush, FOLIAGE.linden][v], fc = [FLOWER.lavender[0], CREAM, FLOWER.tulip[3]][v], R = 0.75, h = 0.16;
      const g = moundGeo(R, h, { lobes: 5, amp: 0.12, seed: v + 1, lod, sx: 1.1 });
      P.push(finish(g, bloomTone(foliageTone(pal, { y0: 0, y1: h, R }), [fc, shadeHex(fc, 1.07)], 0.45, 7, 1.3), { tex: TEX.leaf }));
      if (lod === 0) for (let i = 0; i < 8; i++) { const a = r() * TAU, d = Math.sqrt(r()) * R * 0.8, x = Math.cos(a) * d * 1.1, z = Math.sin(a) * d, y = h * (1 - (d / R) ** 2) * 0.95; const s = starHead(0.05, 5, fc, 0.3); s.translate(x, y + 0.01, z); P.push(s); }
      break;
    }
    case 'climber': {
      const wc = C.trellis;
      P.push(slatPart(0.09, 2.2, 0.09, -0.62, 1.1, 0, wc), slatPart(0.09, 2.2, 0.09, 0.62, 1.1, 0, wc), slatPart(1.36, 0.06, 0.06, 0, 2.12, 0, wc));
      if (!lod) { for (const y of [0.5, 1.1, 1.65]) P.push(slatPart(1.26, 0.04, 0.04, 0, y, 0, wc)); for (const x of [-0.42, 0.42]) P.push(slatPart(0.04, 1.9, 0.04, x, 1.12, 0, wc)); }
      const pal = v === 2 ? FOLIAGE.hedge : FOLIAGE.bush, fc = [FLOWER.lavender[0], FLOWER.rose[1], null][v];
      const tone0 = foliageTone(pal, { y0: 0, y1: 2.1, R: 0.7 }), tone = fc ? bloomTone(tone0, [fc], 0.2, 5, 2.2) : tone0;
      // the vine: a lobed leafy panel standing against the trellis, with a few clumps for relief
      const panel = moundGeo(0.62, 0.26, { lobes: 7, amp: 0.13, seed: v + 4, lod, sz: 1.45, seg: lod ? 0 : 14 }); panel.rotateX(Math.PI / 2); panel.translate(0, 1.0, 0.04);
      P.push(finish(panel, (x, y, z, nx, ny, nz) => tone(x, y, z, nx, ny * 0.6 + nz * 0.4, nz), { tex: TEX.leaf }));
      if (!lod) {
        const L = bushLobes(r, [[0.12, 0.62, 0.2, 0.27, 1.1], [-0.16, 1.45, 0.2, 0.25, 1.0]]);
        for (const l of L) { l.fb = 0; l.amp = 0.14; }
        P.push(...crownLobes(L, [1, 1], tone));
        if (fc) for (let i = 0; i < 5; i++) { const g = softBall(0.075, 0); g.scale(1, 0.8, 0.7); g.translate((r() - 0.5) * 1.0, 0.35 + r() * 1.55, 0.24 + r() * 0.06); P.push(finish(g, vTone(shadeHex(fc, 0.86), shadeHex(fc, 1.06), 0, 2.2))); }
      }
      break;
    }
    case 'flowerBed': {
      const round = v === 2, W = round ? 1.6 : 1.8, D = round ? 1.6 : 0.9;
      if (v === 1) {   // wooden edging: four boards and corner posts
        const wcol = C.bedWood;
        P.push(slatPart(W, 0.16, 0.06, 0, 0.08, -D / 2, wcol), slatPart(W, 0.16, 0.06, 0, 0.08, D / 2, wcol), slatPart(0.06, 0.16, D, -W / 2, 0.08, 0, wcol), slatPart(0.06, 0.16, D, W / 2, 0.08, 0, wcol));
        if (!lod) for (const [x, z] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) P.push(slatPart(0.09, 0.22, 0.09, x * W / 2, 0.11, z * D / 2, shadeHex(wcol, 0.92)));
      } else {         // stone edging
        const n = lod ? 0 : round ? 8 : 10;
        if (lod) { if (round) P.push(finish(lathe([[W / 2 - 0.12, 0], [W / 2 + 0.04, 0.02], [W / 2, 0.14], [W / 2 - 0.12, 0.12]], 8), ROCK[2], { tex: TEX.stone })); else P.push(slatPart(W, 0.14, 0.12, 0, 0.07, -D / 2, ROCK[2]), slatPart(W, 0.14, 0.12, 0, 0.07, D / 2, ROCK[2]), slatPart(0.12, 0.14, D, -W / 2, 0.07, 0, ROCK[2]), slatPart(0.12, 0.14, D, W / 2, 0.07, 0, ROCK[2])); }
        for (let i = 0; i < n; i++) {
          const t = i / n; let x, z, ang;
          if (round) { ang = t * TAU; x = Math.cos(ang) * W / 2; z = Math.sin(ang) * D / 2; ang = -ang - Math.PI / 2; }
          else { const per = 2 * (W + D), s = t * per + 0.2; if (s < W) { x = -W / 2 + s; z = -D / 2; ang = 0; } else if (s < W + D) { x = W / 2; z = -D / 2 + (s - W); ang = Math.PI / 2; } else if (s < 2 * W + D) { x = W / 2 - (s - W - D); z = D / 2; ang = 0; } else { x = -W / 2; z = D / 2 - (s - 2 * W - D); ang = Math.PI / 2; } }
          const g = rbox(0.34, 0.15, 0.17, 0.06, 0); place(g, { x, y: 0.06, z, ry: ang + (r() - 0.5) * 0.2 });
          P.push(finish(g, ROCK[i % 3 === 0 ? 0 : 2], { tex: TEX.stone, ao: { y0: 0, y1: 0.15, min: 0.82 } }));
        }
      }
      const soil = round ? lathe([[W / 2 - 0.04, 0.0], [W / 2 - 0.1, 0.09], [0.001, 0.1]], lod ? 6 : 14) : place(rbox(W - 0.08, 0.12, D - 0.08, 0.04, 0), { y: 0.04 });
      P.push(finish(soil, C.soil));
      // rows of flowers: a low leafy cushion per row, painted with its flower colour, with raised flower heads
      const rows = round ? [[FLOWER.tulip[0], 0], [FLOWER.tulip[2], 0]] : [[FLOWER.tulip[3], -0.22], [FLOWER.daisy[0], 0], [FLOWER.lavender[0], 0.22]];
      rows.forEach(([col, zz], ri) => {
        // each row a low leafy cushion in bloom, with a few raised flower heads
        const RR = round ? (ri ? 0.32 : 0.62) : 0.12, sx = round ? 1 : (W - 0.34) / 2 / 0.12, hh = round ? (ri ? 0.3 : 0.22) : 0.22;
        const g = moundGeo(RR, hh, { lobes: round ? 6 : 4, amp: 0.08, seed: ri + 1, lod, sx }); g.translate(0, 0.08, zz);
        const leaf = foliageTone(FOLIAGE.bush, { y0: 0.08, y1: 0.08 + hh, R: RR }), F0 = lin(shadeHex(col, 0.9)), F1 = lin(shadeHex(col, 1.05));
        const tone = (x, y, z, nx, ny, nz) => mixC(leaf(x, y, z, nx, ny, nz), mixC(F0, F1, smooth(0.5, 1, ny)), smooth(0.25, 0.75, ny) * 0.85);
        P.push(finish(g, tone, { tex: TEX.leaf }));
        if (!lod) for (let k = 0; k < 2; k++) {
          const t = (k + 0.5) / 2, a = t * TAU + ri, x = round ? Math.cos(a) * RR * 0.55 : -W / 2 + 0.25 + t * (W - 0.5), z = round ? Math.sin(a) * RR * 0.55 : zz + (r() - 0.5) * 0.06;
          const s = starHead(0.065, 6, col, 0.3); s.translate(x, 0.08 + hh * 0.92, z); P.push(s);
        }
      });
      break;
    }
    case 'tallGrass': {
      const n = lod ? 6 : 12, H = [1.25, 0.85, 0.95][v], pal = v === 1 ? [GRASS.dry, mixHex(GRASS.dry, CREAM, 0.3), shadeHex(GRASS.dry, 0.8)] : v === 0 ? [GRASS.lush, GRASS.bladeTip, GRASS.deep] : [GRASS.meadow, GRASS.bladeTip, GRASS.shade];
      for (let i = 0; i < n; i++) {
        const a = (i / n) * TAU + r() * 0.4, out = (0.22 + r() * 0.3) * H, hh = H * (0.7 + r() * 0.3);
        const pts = lod ? [[0, 0, 0], [Math.cos(a) * out * 0.5, hh * 0.75, Math.sin(a) * out * 0.5], [Math.cos(a) * out, hh * 0.85, Math.sin(a) * out]]
          : [[0, 0, 0], [Math.cos(a) * out * 0.22, hh * 0.45, Math.sin(a) * out * 0.22], [Math.cos(a) * out * 0.6, hh * 0.85, Math.sin(a) * out * 0.6], [Math.cos(a) * out * 1.1, hh * 0.92, Math.sin(a) * out * 1.1]];
        P.push(finish(tube(pts, (t) => 0.04 * (1 - t) + 0.004, 3, { flat: 0.35, cap: false }), foliageTone(pal, { y0: 0, y1: H, R: H * 0.5 })));
      }
      if (v === 0) for (let i = 0; i < (lod ? 2 : 4); i++) {
        const a = i * 2.4 + r(), d = H * 0.16, g = blob(0.075, 0, { amp: 0.1, seed: i + 3, sy: 3.6 });
        g.rotateZ(Math.cos(a) * -0.25); g.rotateX(Math.sin(a) * 0.25); g.translate(Math.cos(a) * d * 1.35, H * (1.08 + 0.08 * (i % 2)), Math.sin(a) * d * 1.35); P.push(finish(g, vTone(shadeHex(C.plume, 0.9), C.plume, H * 0.8, H * 1.3)));
        if (!lod) P.push(finish(tube([[0, H * 0.3, 0], [Math.cos(a) * d, H * 0.86, Math.sin(a) * d]], 0.01, 3, { cap: false }), GRASS.dry));
      }
      break;
    }
    case 'lavenderBush': {
      const s = [0.8, 1, 1.25][v], wide = v === 2 ? 1.3 : 1, green = [mixHex(FOLIAGE.olive[0], FOLIAGE.bush[0], 0.45), mixHex(FOLIAGE.olive[1], FOLIAGE.bush[1], 0.45), mixHex(FOLIAGE.olive[2], FOLIAGE.bush[2], 0.45)];
      P.push(finish(moundGeo(0.42 * s, 0.34 * s, { lobes: 5, amp: 0.08, seed: v + 2, lod, sx: wide }), foliageTone(green, { y0: 0, y1: 0.34 * s, R: 0.42 * s }), { tex: TEX.leaf }));
      const n = lod ? 6 : 16, col = FLOWER.lavender[0];
      for (let i = 0; i < n; i++) {
        const a = r() * TAU, d = Math.sqrt(r()) * 0.34 * s * wide, x = Math.cos(a) * d, z = Math.sin(a) * d * 0.85, h0 = 0.26 * s, h1 = h0 + (0.26 + r() * 0.12) * s;
        const pts = lod ? [[x * 0.6, h0, z * 0.6], [x * 1.05, h1, z * 1.05]] : [[x * 0.6, h0 * 0.7, z * 0.6], [x, h1 - 0.16 * s, z], [x * 1.04, h1 - 0.04 * s, z * 1.04], [x * 1.06, h1, z * 1.06]];
        P.push(finish(tube(pts, lod ? () => 0.025 * s : (t) => (t < 0.3 ? 0.007 : t < 0.95 ? 0.026 : 0.012) * s, 3, { cap: false }), (px, py) => (py > h1 - 0.18 * s ? lin(mixHex(col, CREAM, clamp((py - h1 + 0.18 * s) * 0.6))) : lin(green[0]))));
      }
      break;
    }
    case 'pottedPlant': {
      const kinds = ['terracotta', 'ceramic', 'tall', 'box'], pot = potGeo(kinds[variant % 4], lod); P.push(...pot.parts);
      if (variant % 4 === 0) { const L = bushLobes(r, [[0, pot.top + 0.25, 0, 0.3, 0.9], [0.12, pot.top + 0.38, 0.05, 0.22, 0.9]]); P.push(...bushCrown(L, FOLIAGE.bush, lod, { r, detail: [2, 0] })); }
      else if (variant % 4 === 1) { const L = bushLobes(r, [[0, pot.top + 0.18, 0, 0.26, 0.75]]); P.push(...bushCrown(L, FOLIAGE.bush, lod, { r, detail: [2, 0], bloom: { colors: [FLOWER.rose[1], FLOWER.tulip[3]], cover: 0.4, scale: 9 }, flowers: { n: 6, colors: [FLOWER.rose[1], FLOWER.tulip[3]], size: 0.06, up: 0.9, far: 2 } })); }
      else if (variant % 4 === 2) fronds(P, lod ? 5 : 8, 0.5, 0.085, 1.1, 0.85, FOLIAGE.fern, lod, r, pot.top);
      else {
        const L = bushLobes(r, [[-0.3, pot.top + 0.1, 0, 0.2, 0.7], [0, pot.top + 0.12, 0, 0.22, 0.7], [0.3, pot.top + 0.1, 0, 0.2, 0.7]]);
        P.push(...bushCrown(L, FOLIAGE.bush, lod, { r, detail: [2, 0], bloom: { colors: [FLOWER.tulip[0], FLOWER.tulip[2], CREAM], cover: 0.5, scale: 8 }, flowers: { n: 6, colors: [FLOWER.tulip[0], FLOWER.tulip[2], CREAM], size: 0.055, up: 1.0, far: 2 } }));
      }
      break;
    }
    default: throw new Error('unknown bush ' + kind);
  }
  return finalize(P);
}

// ---------------------------------------------------------------- flowers (clumps, 4 growth stages)
export const FLOWERS = {
  tulip: { name: 'Tulip', colors: FLOWER.tulip, h: 0.42, desc: 'Three cupped tulips with strap leaves.' },
  rose: { name: 'Rose', colors: FLOWER.rose, h: 0.5, desc: 'Two layered rose heads over a rosette of leaves.' },
  sunflower: { name: 'Sunflower', colors: FLOWER.sunflower, h: 1.5, desc: 'One tall sunflower facing the sun, big leaves.' },
  daisy: { name: 'Daisy', colors: FLOWER.daisy, h: 0.3, desc: 'Three white or butter daisies.' },
  hydrangea: { name: 'Hydrangea', colors: FLOWER.hydrangea, h: 0.55, desc: 'Two round flower heads on short stems over broad leaves.' },
  lavender: { name: 'Lavender', colors: FLOWER.lavender, h: 0.5, desc: 'Purple spikes from a grey-green mound.' },
  lily: { name: 'Lily', colors: FLOWER.lily, h: 0.62, desc: 'Two trumpet lilies with strap leaves.' },
  blossom: { name: 'Fallen Blossom', colors: FLOWER.blossom, h: 0.03, desc: 'Cherry-blossom petals lying on the ground (under sakura and cherry).' },
  wild: { name: 'Wildflowers', colors: FLOWER.wild, h: 0.35, desc: 'A mixed tuft of small wildflowers.' },
  peony: { name: 'Peony', colors: [FLOWER.rose[1], FLOWER.tulip[3], FLOWER.rose[2]], h: 0.55, desc: 'Two big ruffled heads over broad leaves (decorative flowering plant).' },
};
const FLOWER_STAGES = ['sprout', 'young', 'bud', 'bloom'];
function leafMound(R, h, seed, pal = FOLIAGE.bush) { const g = moundGeo(R, h, { lobes: 5, amp: 0.14, seed, lod: 1, seg: 8 }); return finish(g, foliageTone(pal, { y0: 0, y1: h, R }), { tex: TEX.leaf }); }
function strapLeaf(x, z, len, ang, up, w, lod) {
  const ca = Math.cos(ang), sa = Math.sin(ang), pts = lod ? [[x, 0, z], [x + ca * len * 0.7, len * up, z + sa * len * 0.7]]
    : [[x, 0, z], [x + ca * len * 0.35, len * up * 0.85, z + sa * len * 0.35], [x + ca * len * 0.8, len * up * 0.95, z + sa * len * 0.8]];
  return finish(tube(pts, (t) => w * Math.sin(Math.PI * Math.min(1, 0.1 + t * 0.92)) ** 0.7 + 0.003, lod ? 3 : 4, { flat: 0.22, cap: false }), vTone(C.stemDark, C.leafLight, 0, len * up));
}
function stemPart(x, z, h, lx, lz, one = false) { return finish(tube(one ? [[x, -0.02, z], [x + lx, h, z + lz]] : [[x, -0.02, z], [x + lx * 0.3, h * 0.55, z + lz * 0.3], [x + lx, h, z + lz]], 0.011, 3, { cap: false }), vTone(C.stemDark, C.stem, 0, h)); }
// a rosette of broad leaves at the foot of a clump
function leafRosette(P, n, len, w, up, r) { for (let i = 0; i < n; i++) P.push(strapLeaf(0, 0, len * (0.85 + r() * 0.3), (i / n) * TAU + r() * 0.5, up, w, 0)); }
function starHead(R, petals, col, cup = 0.25) {   // a flat star of petals (daisy, sunflower, wildflowers), top side only
  const pos = [0, 0.02 * R, 0];
  for (let i = 0; i < petals * 2; i++) { const a = (i / (petals * 2)) * TAU, rr = i % 2 ? R * 0.45 : R; pos.push(Math.cos(a) * rr, (i % 2 ? 0 : cup * R), Math.sin(a) * rr); }
  const idx = []; for (let i = 0; i < petals * 2; i++) idx.push(0, 1 + ((i + 1) % (petals * 2)), 1 + i);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  return finish(g, (x, y, z) => mixC(lin(shadeHex(col, 0.9)), lin(col), smooth(0, R, Math.hypot(x, z))));
}
export function flowerGeometry(kind, { color = 0, stage = 3, seed = 1, size = 1, lod = 0 } = {}) {
  const F = FLOWERS[kind]; if (!F) throw new Error('unknown flower ' + kind);
  const col = typeof color === 'string' ? color : F.colors[((color % F.colors.length) + F.colors.length) % F.colors.length];
  const r = rng((hashStr(kind) ^ Math.imul(seed, 104729) ^ Math.imul(stage + 1, 31)) >>> 0), P = [];
  stage = Math.max(0, Math.min(3, stage | 0));
  const grow = [0.25, 0.6, 1, 1][stage], open = stage === 3, H = F.h * grow;
  const bud = (g) => finish(g, vTone(mixHex(col, FLOWER.stem, 0.55), mixHex(col, FLOWER.stem, 0.2), 0, H * 1.2));
  const heads = (n, spread, place) => { for (let i = 0; i < n; i++) { const a = (i / n) * TAU + r() * 0.6, d = n > 1 ? spread * (0.6 + r() * 0.4) : 0, hh = H * (0.82 + r() * 0.22); place(Math.cos(a) * d, Math.sin(a) * d, hh, i); } };
  if (lod === 1) {
    // far clump: a leaf tuft and the colour of the flowers, same footprint
    if (kind === 'blossom') return null;
    const g = octa(Math.max(0.08, F.h * 0.3)); g.scale(1.2, 0.6, 1.2); g.translate(0, F.h * 0.25 * grow, 0); P.push(finish(g, FOLIAGE.bush[0]));
    if (stage >= 2) { const nH = kind === 'sunflower' ? 1 : 2; for (let i = 0; i < nH; i++) { const h = octa(Math.max(0.06, F.h * (kind === 'sunflower' ? 0.12 : 0.17))); h.scale(1, 0.7, 1); h.translate((i - 0.5) * F.h * 0.25 * (nH > 1), F.h * 0.85 * grow, 0); P.push(finish(h, stage === 3 ? col : mixHex(col, FLOWER.stem, 0.4))); } }
    const g2 = finalize(P); g2.scale(size, size, size); return g2;
  }
  // stage 0: a sprout (two or three young leaves), the same for every kind except the petals
  if (kind === 'blossom') {
    const n = [10, 18, 28, 40][stage], cols = [col, CREAM, FOLIAGE.sakura[0], FOLIAGE.cherry[1]];
    for (let i = 0; i < n; i++) {
      const a = r() * TAU, d = Math.sqrt(r()) * 0.6, x = Math.cos(a) * d, z = Math.sin(a) * d, s = 0.035 + r() * 0.02, ro = r() * TAU;
      const g = new THREE.BufferGeometry(); const c = Math.cos(ro), sn = Math.sin(ro);
      const pts = [[-s, 0, 0], [0, 0, -s * 0.7], [s, 0, 0], [0, 0, s * 0.7]].map(([px, , pz]) => [x + px * c - pz * sn, 0.015 + r() * 0.008, z + px * sn + pz * c]);
      g.setAttribute('position', new THREE.Float32BufferAttribute(pts.flat(), 3)); g.setIndex([0, 3, 1, 1, 3, 2]); g.computeVertexNormals();
      P.push(finish(g, cols[i % cols.length]));
    }
    return finalize(P).scale(size, size, size);
  }
  if (stage === 0) {
    for (let i = 0; i < 3; i++) P.push(strapLeaf(0, 0, 0.09, i * 2.1 + r(), 0.9, 0.02, 0));
    return finalize(P).scale(size, size, size);
  }
  switch (kind) {
    case 'tulip': {
      heads(3, 0.07, (x, z, h, i) => {
        P.push(stemPart(x, z, h, (r() - 0.5) * 0.03, (r() - 0.5) * 0.03));
        if (stage >= 2) { const w = open ? 0.045 : 0.026, hh = open ? 0.085 : 0.06; const g = lathe([[0.001, 0], [w, hh * 0.45], [w * 0.86, hh], [0.001, hh * 0.78]], 5); g.translate(x, h - 0.01, z); P.push(open ? finish(g, vTone(shadeHex(col, 0.82), shadeHex(col, 1.05), h, h + hh)) : bud(g)); }
      });
      P.push(strapLeaf(0, 0, 0.24 * grow + 0.05, r() * TAU, 0.9, 0.028, 0), strapLeaf(0, 0, 0.22 * grow + 0.05, r() * TAU, 0.8, 0.026, 0));
      break;
    }
    case 'rose': {
      leafRosette(P, 3, 0.2 * grow + 0.06, 0.045, 0.7, r);
      heads(stage >= 2 ? 2 : 0, 0.06, (x, z, h) => {
        P.push(stemPart(x, z, h, 0, 0));
        const w = open ? 0.055 : 0.03, hh = open ? 0.07 : 0.05;
        const g = lathe(open ? [[0.001, 0], [w * 0.7, hh * 0.25], [w, hh * 0.65], [w * 0.62, hh], [0.001, hh * 0.84]] : [[0.001, 0], [w, hh * 0.5], [0.001, hh]], 5);
        g.translate(x, h, z); P.push(open ? finish(g, (px, py, pz, nx, ny) => mixC(lin(shadeHex(col, 1.05)), lin(shadeHex(col, 0.74)), smooth(0.2, 0.95, ny) * smooth(h + hh * 0.6, h + hh, py))) : bud(g));
      });
      break;
    }
    case 'sunflower': {
      const lean = 0.08;
      P.push(finish(tube([[0, -0.02, 0], [0.01, H * 0.5, 0], [lean, H, 0]], (t) => 0.022 - t * 0.008, 4, { cap: false }), vTone(C.stemDark, C.stem, 0, H)));
      for (let i = 0; i < 3; i++) P.push(strapLeaf(0, 0, 0.32 * grow, i * 2.2 + 0.4, 0.75, 0.07, 0));
      if (stage >= 2) {
        const R = open ? 0.19 : 0.07, head = [];
        if (open) { head.push(starHead(R, 12, col, 0.12)); const c = lathe([[R * 0.5, -0.01], [R * 0.45, 0.01], [0.001, 0.035]], 8); head.push(finish(c, mixHex(BARK.dark, col, 0.25))); }
        else head.push(bud(softBall(R, 0)));
        const back = lathe([[0.001, -0.06], [R * 0.5, -0.02], [R * 0.6, 0]], 7); head.push(finish(back, FLOWER.stem));
        for (const g of head) { g.rotateX(1.0); g.translate(lean, H + 0.02, 0.05); P.push(g); }
      }
      break;
    }
    case 'daisy': {
      heads(3, 0.08, (x, z, h) => {
        P.push(stemPart(x, z, h, 0, 0));
        if (stage >= 2) {
          if (open) { const s = starHead(0.045, 8, col, 0.22); s.translate(x, h, z); P.push(s); const c = octa(0.017); c.scale(1, 0.55, 1); c.translate(x, h + 0.008, z); P.push(finish(c, FLOWER.centre)); }
          else { const g = softBall(0.016, 0); g.translate(x, h, z); P.push(bud(g)); }
        }
      });
      P.push(strapLeaf(0, 0, 0.12, r() * TAU, 0.6, 0.02, 0), strapLeaf(0, 0, 0.11, r() * TAU, 0.6, 0.02, 0));
      break;
    }
    case 'hydrangea': {
      leafRosette(P, 3, 0.26 * grow + 0.06, 0.06, 0.8, r);
      if (stage >= 2) heads(2, 0.08, (x, z, h) => {
        P.push(stemPart(x * 0.5, z * 0.5, h - 0.05, x * 0.5, z * 0.5, true));
        const s = open ? 0.11 : 0.06, g = lathe([[0.001, -s * 0.6], [s * 0.85, -s * 0.35], [s, 0.05 * s], [s * 0.6, s * 0.7], [0.001, s * 0.85]], 6);
        g.translate(x, h, z); P.push(open ? finish(g, (px, py, pz, nx, ny) => mixC(lin(shadeHex(col, 0.85)), lin(shadeHex(col, 1.06)), ny * 0.5 + 0.5)) : bud(g));
      });
      break;
    }
    case 'lavender': {
      P.push(leafMound(0.1 * grow + 0.04, 0.08 * grow + 0.03, seed, FOLIAGE.olive));
      const n = 6, tip = stage >= 2 ? (open ? col : mixHex(col, FOLIAGE.olive[0], 0.5)) : FOLIAGE.olive[0];
      for (let i = 0; i < n; i++) {
        const a = (i / n) * TAU + r() * 0.4, d = 0.04 + r() * 0.04, h = H * (0.8 + r() * 0.3), x = Math.cos(a) * d, z = Math.sin(a) * d;
        P.push(finish(tube([[x * 0.4, 0.04, z * 0.4], [x, h * 0.6, z], [x * 1.5, h * 0.82, z * 1.5], [x * 1.6, h, z * 1.6]], (t) => (t > 0.97 ? 0.004 : t > 0.5 ? (stage >= 2 ? 0.017 : 0.009) : 0.006), 3, { cap: false }), (px, py) => (py > h * 0.62 ? lin(tip) : lin(FOLIAGE.olive[0]))));
      }
      break;
    }
    case 'lily': {
      heads(2, 0.07, (x, z, h) => {
        P.push(stemPart(x, z, h, 0.02, 0));
        if (stage >= 2) {
          const s = open ? 1 : 0.6, g = lathe(open ? [[0.004, -0.02], [0.02, 0.02], [0.065, 0.075], [0.05, 0.075], [0.012, 0.025]] : [[0.004, -0.02], [0.018 * s, 0.04], [0.004, 0.09 * s]], 5);
          g.rotateZ(open ? 0.7 : 0.2); g.translate(x + 0.02, h, z); P.push(open ? finish(g, (px, py, pz, nx, ny) => mixC(lin(shadeHex(col, 0.86)), lin(col), clamp(ny * 0.5 + 0.5))) : bud(g));
        }
      });
      P.push(strapLeaf(0, 0, 0.3 * grow + 0.05, r() * TAU, 0.85, 0.025, 0), strapLeaf(0, 0, 0.28 * grow + 0.05, r() * TAU, 0.75, 0.025, 0));
      break;
    }
    case 'wild': {
      const cols = typeof color === 'string' ? [color, FLOWER.wild[0], FLOWER.wild[3]] : [col, FLOWER.wild[(color + 1) % 5], FLOWER.wild[(color + 3) % 5]];
      heads(6, 0.1, (x, z, h, i) => {
        P.push(stemPart(x, z, h, (r() - 0.5) * 0.04, (r() - 0.5) * 0.04, true));
        if (stage >= 2) { const c = cols[i % 3]; if (open) { const s = starHead(0.028, 5, c, 0.25); s.translate(x, h, z); P.push(s); } else { const g = octa(0.012); g.translate(x, h, z); P.push(bud(g)); } }
      });
      for (let i = 0; i < 2; i++) P.push(strapLeaf(0, 0, 0.16, i * 3.1 + r(), 0.85, 0.016, 0));
      break;
    }
    case 'peony': {
      leafRosette(P, 3, 0.26 * grow + 0.06, 0.06, 0.8, r);
      if (stage >= 2) heads(2, 0.09, (x, z, h) => {
        const s = open ? 0.085 : 0.04, g = lathe(open ? [[0.001, -s * 0.4], [s * 0.9, -s * 0.1], [s, s * 0.35], [s * 0.55, s * 0.62], [0.001, s * 0.5]] : [[0.001, -s], [s, 0], [0.001, s]], 7);
        g.translate(x, h, z); P.push(open ? finish(g, (px, py, pz, nx, ny) => mixC(lin(shadeHex(col, 0.84)), lin(shadeHex(col, 1.06)), ny * 0.5 + 0.5)) : bud(g));
      });
      break;
    }
  }
  return finalize(P).scale(size, size, size);
}

// ---------------------------------------------------------------- flower drifts (the meadow's colour bands)
// A 3 x 3 m patch of one flower colour: low leafy cushions whose tops are the flower colour, with raised heads. LOD1 is
// the same cushions without the heads; LOD2 is four low cones, so a band of drifts keeps its colour out to the far distance.
export const DRIFT_KINDS = { tulip: 'star', daisy: 'star', wild: 'star', hydrangea: 'ball', lavender: 'spike', rose: 'ball', peony: 'ball', lily: 'star' };
export function driftGeometry(kind, color = 0, { lod = 0, seed = 1 } = {}) {
  const F = FLOWERS[kind], col = typeof color === 'string' ? color : F.colors[((color % F.colors.length) + F.colors.length) % F.colors.length];
  const r = rng((hashStr('drift' + kind) ^ Math.imul(seed, 7919) ^ Math.imul((typeof color === 'number' ? color : 9) + 1, 31)) >>> 0), P = [];
  const green = FOLIAGE.bush, cA = lin(shadeHex(col, 0.9)), cB = lin(shadeHex(col, 1.06));
  const cush = [];
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU + r() * 0.6, d = i ? 0.8 + r() * 0.3 : 0, R0 = 0.4 + r() * 0.14, h = 0.24 + r() * 0.08, x = Math.cos(a) * d, z = Math.sin(a) * d;
    cush.push([x, z, R0, h]);
    if (lod === 0 && i % 2 === 1) continue;     // near: two cushions make room for real flower clumps
    const g = lod === 2 ? lathe([[R0, 0], [R0 * 0.55, h * 0.75], [0.001, h]], 5) : moundGeo(R0, h, { lobes: 4, amp: 0.16, seed: seed * 7 + i, seg: 8 });
    g.translate(x, -0.03, z);
    const leaf = foliageTone(green, { y0: 0, y1: h, R: R0 });
    P.push(finish(g, (px, py, pz, nx, ny, nz) => mixC(leaf(px, py, pz, nx, ny, nz), mixC(cA, cB, smooth(0.6, 1, ny)), smooth(0.35, 0.9, ny) * (0.55 + 0.35 * (noise3(px * 5 + seed, py * 5, pz * 5) * 0.5 + 0.5))), { tex: TEX.leaf }));
    if (lod === 0) for (let j = 0; j < 3; j++) { const aa = r() * TAU, dd = r() * R0 * 0.5, s2 = starHead(0.055, 6, col, 0.3); s2.translate(x + Math.cos(aa) * dd, h * (1 - (dd / R0) ** 2) - 0.01, z + Math.sin(aa) * dd); P.push(s2); }
  }
  if (lod === 0) for (const k of [1, 3]) {          // near: two real clumps of the band's flower where the other cushions were
    const [x, z] = cush[k];
    const g = flowerGeometry(kind, { color: col, stage: 3, seed: seed * 5 + k, size: 1.15 }).clone(); g.rotateY(r() * TAU); g.translate(x, -0.02, z); P.push(g);
  }
  return finalize(P);
}

// ---------------------------------------------------------------- the near grass (a ring of tufts that follows the camera)
function tuftGeometry(lod = 0) {
  const P = [], n = lod ? 3 : 4, r = rng(77);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + r() * 0.5, out = 0.06 + r() * 0.06, h = 0.2 + r() * 0.12;
    P.push(finish(tube([[Math.cos(a) * 0.02, -0.02, Math.sin(a) * 0.02], [Math.cos(a) * out * 0.5, h * 0.55, Math.sin(a) * out * 0.5], [Math.cos(a) * out, h, Math.sin(a) * out]], (t) => 0.026 * (1 - t) + 0.002, 3, { flat: 0.4, cap: false }),
      vTone(GRASS.shade, GRASS.bladeTip, 0, 0.3)));
  }
  return finalize(P);
}

// ---------------------------------------------------------------- planting the world
// world = { heightAt, slopeAt, waterLevelAt, groundAt, blocked(x,z,r), area(x,z) -> id, quality: { vegDensity, vegFar, lod1At }, roads? }
// Everything is drawn with three BatchedMeshes (trees near / trees far / small plants) and one InstancedMesh (grass),
// all with the single shared material: a handful of draw calls for the whole map. The map is split into 64 m cells;
// each frame only the cells change state (hidden / LOD0 / LOD1), and a cell's instances are switched together.
const CELL = 64, HALF = 320;
const ROAD_SPECIES = { main: 'linden', south: 'linden', ring: 'cherry', market: 'maple', shops2: 'ornamental', res1: 'cherry', res2: 'magnolia', res3: 'apple', mountain: 'spruce', meadow: 'cherry', meadow2: 'sakura' };
const FLOWER_BANDS = [['tulip', 0], ['tulip', 2], ['lavender', 0], ['tulip', 3], ['daisy', 0], ['tulip', 1], ['wild', 1], ['hydrangea', 0], ['tulip', 4], ['daisy', 1]];
export function populateVegetation(scene, world) {
  const q = { vegDensity: 1, vegFar: 260, lod1At: 85, ...(world.quality || {}) }, D = q.vegDensity;
  const T0 = performance.now();
  const trees = [], bushes = [], flowers = [], drifts = [], colliders = [];
  const R = rng(20261206);
  const zoneOf = (x, z) => { const id = world.area(x, z), a = AREAS.find((o) => o.id === id); const d = a ? Math.hypot(x - a.x, z - a.z) / a.r : 2; return { id, z: PLANT_ZONES[id], w: 1 - smooth(0.95, 1.6, d) }; };
  const dry = (x, z, r = 0.5) => { const g = world.groundAt(x, z); return g !== 'road' && world.waterLevelAt(x, z) == null && !world.blocked(x, z, r); };
  const occupied = new Map(); const okey = (x, z) => Math.floor(x / 4) * 4096 + Math.floor(z / 4);
  const free = (x, z, r) => { for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const l = occupied.get(okey(x + i * 4, z + j * 4)); if (l) for (const o of l) if (Math.hypot(o[0] - x, o[1] - z) < o[2] + r) return false; } return true; };
  const take = (x, z, r) => { const k = okey(x, z); let l = occupied.get(k); if (!l) occupied.set(k, (l = [])); l.push([x, z, r]); };
  const addTree = (species, x, z, size, variant, opts = {}) => {
    const sp = TREE_SPECIES[species]; if (!sp) return false;
    const gs = world.groundAt(x, z); if (gs === 'rock' || gs === 'snow' || gs === 'road' || (gs === 'sand' && species !== 'palm' && species !== 'olive')) return false;
    if (world.slopeAt(x, z) > 0.32) return false;
    const trunk = 0.6 * (size === 'large' ? 1.4 : 1);
    if (!dry(x, z, trunk + 0.6) || !free(x, z, opts.space ?? 2.2)) return false;
    take(x, z, opts.space ?? 2.2);
    trees.push({ species, size, variant, x, z, y: world.heightAt(x, z) - 0.05, rot: R() * TAU, s: (opts.s ?? 1) * (0.92 + R() * 0.16), tint: 0.95 + R() * 0.08 });
    colliders.push({ x, z, r: trunk * 0.55 });
    return true;
  };
  const addBush = (kind, x, z, variant, s = 1) => {
    if (!dry(x, z, 0.5) || !free(x, z, 0.6)) return false;
    const g = world.groundAt(x, z); if (g === 'rock' || g === 'snow' || (g === 'sand' && kind !== 'tallGrass')) return false;
    if (world.slopeAt(x, z) > 0.4) return false;
    take(x, z, 0.7); bushes.push({ kind, variant, x, z, y: world.heightAt(x, z) - 0.03, rot: R() * TAU, s: s * (0.9 + R() * 0.2), tint: 0.95 + R() * 0.08 });
    if (BUSHES[kind].big) colliders.push({ x, z, r: 0.55 * s });
    return true;
  };
  const addFlower = (kind, color, x, z, s = 1) => {
    if (!dry(x, z, 0.25)) return false;
    const g = world.groundAt(x, z); if (g === 'rock' || g === 'snow' || g === 'sand' || g === 'road' || g === 'pebbles') return false;
    if (world.slopeAt(x, z) > 0.45) return false;
    flowers.push({ kind, color, x, z, y: world.heightAt(x, z) - 0.01, rot: R() * TAU, s: s * (0.85 + R() * 0.3) });
    return true;
  };
  const pickBy = (list, v) => list[Math.floor(clamp(v, 0, 0.9999) * list.length)];

  // 1. street trees: rows on the verges of the village, shop and home streets (one species per street, alternating variants)
  for (const road of ROADS) {
    const spc = ROAD_SPECIES[road.id]; if (!spc || road.type === 'wood') continue;
    const P = (world.roads || []).find((rc) => rc.road.id === road.id)?.pts; if (!P) continue;
    const off = road.width / 2 + (road.sidewalk === 'sidewalk' ? 2.2 : 0.4) + 1.8, step = road.id === 'meadow2' || road.id === 'meadow' ? 13 : 17;
    let k = 0;
    for (let s = step / 2; s < P[P.length - 1].s; s += step, k++) {
      const p = P.reduce((b, q2) => (Math.abs(q2.s - s) < Math.abs(b.s - s) ? q2 : b), P[0]);
      for (const side of [1, -1]) {
        const x = p.x - p.dz * off * side, z = p.z + p.dx * off * side, zid = world.area(x, z);
        const zone = PLANT_ZONES[zid]; if (!zone) continue;
        let species = spc; if (!zone.species.includes(species) && !['meadow', 'meadow2', 'mountain'].includes(road.id)) species = zone.species[0];
        if (road.id === 'mountain' && world.heightAt(x, z) < 12) continue;
        addTree(species, x, z, 'medium', (k + (side > 0 ? 0 : 1)) % 3, { space: 3.5 });
      }
    }
  }
  // 2. gardens round the homes: a fruit or blossom tree at the back, shrubs and flowers along the edges
  for (const p of PLOTS) {
    const zid = world.area(p.x, p.z), zone = PLANT_ZONES[zid]; if (!zone || ['townhall', 'community'].includes(p.type) && !p.small) continue;
    const pr = p.type === 'community' ? 19 : 13, back = p.facing + Math.PI, homeish = ['modern', 'country', 'wooden', 'european', 'traditional', 'multilevel', 'lakeside', 'cottage', 'beach'].includes(p.type);
    const gardenTrees = homeish ? zone.species.filter((s) => ['apple', 'lemon', 'cherry', 'magnolia', 'plum', 'ornamental', 'birch', 'olive', 'palm', 'maple', 'fir', 'spruce', 'pine', 'willow'].includes(s)) : [];
    const rr = rng(hashStr(p.id));
    if (gardenTrees.length) for (const da of [-0.55, 0.6]) { const a = back + da, d = pr + 2.5; addTree(gardenTrees[Math.floor(rr() * gardenTrees.length)], p.x + Math.sin(a) * d, p.z + Math.cos(a) * d, rr() < 0.4 ? 'large' : 'medium', Math.floor(rr() * 3)); }
    const shrubs = zid === 'beach' ? ['tallGrass', 'lavenderBush'] : zid === 'mountain' ? ['boxwoodRound', 'fern', 'lavenderBush'] : ['hydrangea', 'roseBush', 'azalea', 'boxwoodRound', 'camellia', 'lavenderBush'];
    const nB = Math.round((homeish ? 9 : 6) * Math.min(1.2, D));
    for (let i = 0; i < nB; i++) {
      const a = (i / nB) * TAU + rr() * 0.3, d = pr + 1.2 + rr() * 1.2, x = p.x + Math.sin(a) * d, z = p.z + Math.cos(a) * d;
      if (addBush(shrubs[(i + Math.floor(rr() * 2)) % shrubs.length], x, z, Math.floor(rr() * 3)) && homeish && zid !== 'beach') {
        for (let f = 0; f < 3; f++) addFlower(['tulip', 'daisy', 'rose', 'peony', 'lily'][(i + f) % 5], Math.floor(rr() * 4), x + Math.sin(a + 0.25 + f * 0.12) * 1.2, z + Math.cos(a + 0.25 + f * 0.12) * 1.2);
      }
    }
  }
  // 3. the plaza: blossom trees and boxwood round the outer edge of the ring
  for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU + 0.26, d = PLAZA.r + 12.5; if (i % 2 === 0) addTree(['cherry', 'linden', 'magnolia'][i / 2 % 3], Math.cos(a) * d, Math.sin(a) * d, 'medium', i % 3, { space: 3 }); else addBush('boxwoodRound', Math.cos(a) * (d - 1), Math.sin(a) * (d - 1), 1); }
  // 4. the natural planting over the whole map, area by area (jittered grid; clusters and clearings from noise)
  const S = 4.5 / Math.sqrt(Math.max(0.3, D));
  for (let gz = -HALF + S / 2; gz < HALF; gz += S) for (let gx2 = -HALF + S / 2; gx2 < HALF; gx2 += S) {
    const x = gx2 + (R() - 0.5) * S * 0.9, z = gz + (R() - 0.5) * S * 0.9;
    const { id, z: zone, w } = zoneOf(x, z); if (!zone) continue;
    const cl = fbm(x / 70 + 13, z / 70 - 4, 3), stand = fbm(x / 95 - 7, z / 95 + 2, 2) * 0.5 + 0.5, u = R();
    // trees: forests are clustered with clearings; elsewhere small groves; the countryside between areas thinly
    let pT = zone.trees / 100 * S * S * Math.max(0.12, w);
    if (id === 'forest') pT *= smooth(-0.32, 0.2, cl) * 2.3;
    else if (id === 'meadow') pT *= smooth(0.12, 0.35, cl) * 2.6;
    else if (id === 'mountain') pT *= smooth(-0.2, 0.25, cl) * 1.6 * (world.heightAt(x, z) > 18 || Math.abs(x) > 250 || z < -250 ? 1 : 0.5);
    else if (id === 'lakeside') { const ld = Math.hypot((x - LAKE.x) / LAKE.rx, (z - LAKE.z) / LAKE.rz); pT *= ld < 1.45 ? 2.2 : 0.8; }
    else if (['village', 'commercial', 'residential'].includes(id)) pT *= 0.55 * smooth(0.1, 0.4, cl);
    if (u < pT) {
      let sp = pickBy(zone.species, stand * 1.15 - 0.07 + (R() - 0.5) * 0.18);
      if (id === 'lakeside') { const ld = Math.hypot((x - LAKE.x) / LAKE.rx, (z - LAKE.z) / LAKE.rz); if (ld < 1.4) sp = R() < 0.75 ? 'willow' : 'birch'; }
      if (id === 'beach') sp = world.groundAt(x, z) === 'sand' ? 'palm' : pickBy(zone.species, R());
      if (id === 'forest' && R() < 0.07) sp = 'autumnOak';
      if (id === 'forest' && R() < 0.05) sp = 'mapleGreen';
      if (id === 'mountain' && world.heightAt(x, z) < 15 && R() < 0.5) sp = 'birch';
      const big = (id === 'forest' && cl > 0.15) || R() < 0.3;
      addTree(sp, x, z, big ? 'large' : 'medium', Math.floor(R() * 3), { space: big ? 3.4 : 2.6 });
      continue;
    }
    // bushes: understorey near forest edges, scattered elsewhere
    let pB = zone.bushes / 100 * S * S * Math.max(0.15, w);
    if (id === 'forest') pB *= 0.8 + smooth(0.1, -0.2, cl) * 1.2;
    // in the settlements shrubs grow in small planted groups, never scattered one by one over the lawns
    if (['village', 'commercial', 'residential'].includes(id)) pB *= smooth(0.25, 0.45, fbm(x / 30 + 9, z / 30 - 3, 2)) * 3;
    if (R() < pB) {
      const kinds = id === 'forest' ? ['fern', 'fern', 'hydrangea', 'groundCover', 'camellia'] : id === 'mountain' ? ['fern', 'groundCover', 'tallGrass', 'boxwoodRound'] : id === 'beach' ? ['tallGrass', 'tallGrass', 'lavenderBush'] : id === 'lakeside' ? ['tallGrass', 'fern', 'hydrangea', 'azalea'] : id === 'meadow' ? ['azalea', 'hydrangea', 'lavenderBush', 'tallGrass', 'roseBush'] : ['hydrangea', 'azalea', 'roseBush', 'boxwoodRound', 'hosta', 'camellia'];
      const kind = pickBy(kinds, R());
      addBush(kind, x, z, kind === 'tallGrass' ? (id === 'beach' ? 1 : id === 'lakeside' ? 0 : 2) : Math.floor(R() * 3));
      continue;
    }
    // flowers: meadow drifts in colour bands; elsewhere little wildflower patches
    if (id === 'meadow' && w > 0.2) {
      const b = fbm(x / 90, z / 90, 2) * 0.55 + (x * 0.6 + z * 0.8) / 26, band = Math.floor(b), frac = b - band;
      if (frac < 0.12 || frac > 0.86) continue;
      const [kind, col] = FLOWER_BANDS[((band % FLOWER_BANDS.length) + FLOWER_BANDS.length) % FLOWER_BANDS.length];
      // a drift patch every ~3 m inside the band (the band edges stay grass, so the colours read as stripes)
      for (let i = 0; i < Math.round(S * S / 7 * Math.min(1, w * 1.5 + 0.2)); i++) {
        const dx = x + (R() - 0.5) * S, dz = z + (R() - 0.5) * S, g2 = world.groundAt(dx, dz);
        if (g2 === 'road' || g2 === 'sand' || g2 === 'rock' || g2 === 'pebbles' || world.slopeAt(dx, dz) > 0.35 || !dry(dx, dz, 1.4)) continue;
        drifts.push({ kind, color: col, seed: 1 + (i % 2), x: dx, z: dz, y: world.heightAt(dx, dz) - 0.03, rot: R() * TAU, s: 0.9 + R() * 0.25 });
      }
    } else if (R() < zone.flowers / 100 * S * S * Math.max(0.2, w) * 0.5) {
      const patch = smooth(0.0, 0.4, fbm(x / 25 + 40, z / 25, 2)); if (patch <= 0) continue;
      const kind = id === 'forest' ? (R() < 0.5 ? 'wild' : 'daisy') : R() < 0.65 ? 'wild' : 'daisy';
      for (let i = 0; i < 3; i++) addFlower(kind, Math.floor(R() * 5), x + (R() - 0.5) * 2.5, z + (R() - 0.5) * 2.5, 1);
    }
  }
  // 5. blossom on the ground under blossom trees
  for (const t of trees) if (t.species === 'sakura' || t.species === 'cherry') { const a = R() * TAU; addFlower('blossom', 0, t.x + Math.cos(a) * 1.2, t.z + Math.sin(a) * 1.2, t.size === 'large' ? 2.4 : 1.8); }

  const tPlace = performance.now() - T0;
  // ---- geometries (each species / size / variant / lod once)
  const geo = new Map(); const geoOf = (key, make) => { let g = geo.get(key); if (g === undefined) { g = make(); geo.set(key, g); } return g; };
  const tkey = (t, lod) => `t|${t.species}|${t.size}|${t.variant}|${lod}`, bkey = (b, lod) => `b|${b.kind}|${b.variant}|${lod}`, fkey = (f, lod) => `f|${f.kind}|${f.color}|${lod}`;
  for (const t of trees) for (const lod of [0, 1]) geoOf(tkey(t, lod), () => treeGeometry(t.species, { size: t.size, variant: t.variant, lod }));
  const tTrees = performance.now() - T0 - tPlace;
  for (const b of bushes) for (const lod of [0, 1]) geoOf(bkey(b, lod), () => bushGeometry(b.kind, { variant: b.variant, lod }));
  for (const f of flowers) for (const lod of [0, 1]) geoOf(fkey(f, lod), () => flowerGeometry(f.kind, { color: f.color, stage: 3, seed: 1, lod }));
  const dkey = (d, lod) => `d|${d.kind}|${d.color}|${d.seed}|${lod}`;
  for (const d of drifts) for (const lod of [0, 1, 2]) geoOf(dkey(d, lod), () => driftGeometry(d.kind, d.color, { lod, seed: d.seed }));
  const tBuild = performance.now() - T0;

  // ---- batched meshes
  const mat = mlMat();
  const makeBatch = (keys, count, name) => {
    let v = 0, ix = 0; const ks = [...new Set(keys)].filter((k) => geo.get(k));
    for (const k of ks) { const g = geo.get(k); v += g.attributes.position.count; ix += g.index.count; }
    const bm = new THREE.BatchedMesh(Math.max(1, count), Math.max(3, v), Math.max(3, ix), mat); bm.name = name;
    bm.sortObjects = false; bm.perObjectFrustumCulled = false; bm.frustumCulled = false;
    const ids = new Map(); for (const k of ks) ids.set(k, bm.addGeometry(geo.get(k)));
    return { bm, ids };
  };
  const near = makeBatch(trees.map((t) => tkey(t, 0)), trees.length, 'veg-trees-lod0');
  const far = makeBatch(trees.map((t) => tkey(t, 1)), trees.length, 'veg-trees-lod1');
  const smallKeys = [...bushes.flatMap((b) => [bkey(b, 0), bkey(b, 1)]), ...flowers.flatMap((f) => [fkey(f, 0), fkey(f, 1)]), ...drifts.flatMap((d) => [dkey(d, 0), dkey(d, 1), dkey(d, 2)])];
  const small = makeBatch(smallKeys, bushes.length * 2 + flowers.length * 2 + drifts.length * 3, 'veg-small');
  near.bm.castShadow = true; near.bm.receiveShadow = true; near.bm.perObjectFrustumCulled = true;
  far.bm.castShadow = false; far.bm.receiveShadow = true; small.bm.castShadow = false; small.bm.receiveShadow = true;
  const cells = new Map(), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), Vp = new THREE.Vector3(), Vs = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0), col = new THREE.Color();
  // trees are grouped in 64 m cells, bushes and flowers in 32 m cells, flower drifts in 16 m cells (each switches at
  // shorter distances, so its cells are smaller)
  const cellOf = (x, z, CS = CELL) => {
    const ci = Math.floor((x + HALF) / CS), cj = Math.floor((z + HALF) / CS), k = CS * 1e6 + ci * 1000 + cj; let c = cells.get(k);
    if (!c) { c = { ci, cj, box: new THREE.Box3(new THREE.Vector3(ci * CS - HALF, 1e9, cj * CS - HALF), new THREE.Vector3((ci + 1) * CS - HALF, -1e9, (cj + 1) * CS - HALF)), trees: [], bush0: [], bush1: [], fl0: [], fl1: [], dr0: [], dr1: [], dr2: [], st: [-1, -1, -1, -1], tri: new Float64Array(9) }; cells.set(k, c); }
    return c;
  };
  const inst = (B, key, o, scale = 1) => {
    const gid = B.ids.get(key); if (gid === undefined) return -1;
    const id = B.bm.addInstance(gid);
    Q.setFromAxisAngle(Y, o.rot); Vp.set(o.x, o.y, o.z); Vs.setScalar(o.s * scale); M.compose(Vp, Q, Vs); B.bm.setMatrixAt(id, M);
    if (o.tint) B.bm.setColorAt(id, col.setRGB(o.tint, o.tint, o.tint * 0.99)); else B.bm.setColorAt(id, col.setRGB(1, 1, 1));
    B.bm.setVisibleAt(id, false); return id;
  };
  for (const t of trees) {
    const c = cellOf(t.x, t.z), top = geo.get(tkey(t, 0)).boundingBox.max.y * t.s;
    c.box.min.y = Math.min(c.box.min.y, t.y); c.box.max.y = Math.max(c.box.max.y, t.y + top);
    c.trees.push(inst(near, tkey(t, 0), t), inst(far, tkey(t, 1), t)); c.tri[0] += tris(geo.get(tkey(t, 0))); c.tri[1] += tris(geo.get(tkey(t, 1)));
  }
  for (const b of bushes) { const c = cellOf(b.x, b.z, CELL / 2); c.box.min.y = Math.min(c.box.min.y, b.y); c.box.max.y = Math.max(c.box.max.y, b.y + 2.5); c.bush0.push(inst(small, bkey(b, 0), b)); c.bush1.push(inst(small, bkey(b, 1), b)); c.tri[2] += tris(geo.get(bkey(b, 0))); c.tri[3] += tris(geo.get(bkey(b, 1))); }
  for (const f of flowers) { const c = cellOf(f.x, f.z, CELL / 2); c.box.min.y = Math.min(c.box.min.y, f.y); c.box.max.y = Math.max(c.box.max.y, f.y + 1.6); c.fl0.push(inst(small, fkey(f, 0), f)); const i1 = inst(small, fkey(f, 1), f); if (i1 >= 0) c.fl1.push(i1); c.tri[4] += tris(geo.get(fkey(f, 0))); if (geo.get(fkey(f, 1))) c.tri[5] += tris(geo.get(fkey(f, 1))); }
  for (const d of drifts) { const c = cellOf(d.x, d.z, CELL / 4); c.box.min.y = Math.min(c.box.min.y, d.y); c.box.max.y = Math.max(c.box.max.y, d.y + 0.6); c.dr0.push(inst(small, dkey(d, 0), d)); c.dr1.push(inst(small, dkey(d, 1), d)); c.dr2.push(inst(small, dkey(d, 2), d)); c.tri[6] += tris(geo.get(dkey(d, 0))); c.tri[7] += tris(geo.get(dkey(d, 1))); c.tri[8] += tris(geo.get(dkey(d, 2))); }
  const group = new THREE.Group(); group.name = 'vegetation'; group.add(near.bm, far.bm, small.bm); scene.add(group);

  // ---- the grass ring
  const tuft = tuftGeometry(0), maxT = Math.round(2600 * clamp(D, 0.4, 1.2)), grass = new THREE.InstancedMesh(tuft, mat, maxT);
  grass.name = 'veg-grass'; grass.castShadow = false; grass.receiveShadow = true; grass.frustumCulled = false; grass.count = 0;
  grass.instanceMatrix.setUsage(THREE.DynamicDrawUsage); grass.setColorAt(0, col.setRGB(1, 1, 1)); group.add(grass);
  const GR = 24 * Math.sqrt(clamp(D, 0.4, 1.2)), GS = 0.95 / Math.sqrt(clamp(D, 0.4, 1.2)) * 1.0, tint = {};
  const tintFor = (id) => tint[id] || (tint[id] = (() => { const base = lin(GRASS.meadow), t2 = lin(id === 'meadow' ? GRASS.spring : id === 'forest' ? GRASS.deep : id === 'lakeside' ? GRASS.lush : id === 'beach' ? GRASS.dry : GRASS.meadow); return new THREE.Color(clamp(t2[0] / base[0], 0.6, 1.3), clamp(t2[1] / base[1], 0.6, 1.3), clamp(t2[2] / base[2], 0.6, 1.3)); })());
  let gTile = null;
  const rebuildGrass = (cx, cz) => {
    let n = 0; const i0 = Math.floor((cx - GR) / GS), i1 = Math.ceil((cx + GR) / GS), j0 = Math.floor((cz - GR) / GS), j1 = Math.ceil((cz + GR) / GS);
    for (let j = j0; j <= j1 && n < maxT; j++) for (let i = i0; i <= i1 && n < maxT; i++) {
      const h = (Math.imul(i, 73856093) ^ Math.imul(j, 19349663)) >>> 0, h1 = (h % 1000) / 1000, h2 = ((h >>> 10) % 1000) / 1000, h3 = ((h >>> 20) % 1000) / 1000;
      const x = (i + h1) * GS, z = (j + h2) * GS, d = Math.hypot(x - cx, z - cz); if (d > GR) continue;
      const g = world.groundAt(x, z); let dens = g === 'grass' ? 1 : g === 'moss' ? 0.35 : g === 'soil' ? 0.15 : 0; if (h3 > dens) continue;
      if (world.waterLevelAt(x, z) != null) continue;
      const s = (0.75 + h3 * 0.5) * (1 - smooth(GR * 0.7, GR, d)); if (s < 0.15) continue;
      Q.setFromAxisAngle(Y, h1 * TAU); Vp.set(x, world.heightAt(x, z) - 0.02, z); Vs.set(s, s * (0.85 + h2 * 0.35), s); M.compose(Vp, Q, Vs); grass.setMatrixAt(n, M);
      grass.setColorAt(n, tintFor(world.area(x, z))); n++;
    }
    grass.count = n; grass.instanceMatrix.needsUpdate = true; if (grass.instanceColor) grass.instanceColor.needsUpdate = true;
  };

  // ---- per-frame: cells change state only when they cross a distance or leave the view
  const frustum = new THREE.Frustum(), PM = new THREE.Matrix4(), HY = 6;
  const setVis = (bm, ids, v) => { for (const id of ids) if (id >= 0) bm.setVisibleAt(id, v); };
  let visTrees0 = 0, visTrees1 = 0, visSmall = 0, visCells = 0;
  function update(camera) {
    camera.updateMatrixWorld(); PM.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse); frustum.setFromProjectionMatrix(PM);
    const cx = camera.position.x, cz = camera.position.z; visTrees0 = visTrees1 = visSmall = visCells = 0;
    for (const c of cells.values()) {
      const b = c.box, dx = Math.max(b.min.x - cx, 0, cx - b.max.x), dz = Math.max(b.min.z - cz, 0, cz - b.max.z), d = Math.hypot(dx, dz);
      const inView = frustum.intersectsBox(b);
      const hyst = (cur, lim, state) => (cur === state ? d < lim + HY : d < lim - HY);
      // trees: 0 = LOD0, 1 = LOD1, 2 = hidden
      const tS = !inView || !hyst(c.st[0], q.vegFar, c.st[0] === 2 ? -1 : c.st[0]) ? 2 : hyst(c.st[0], q.lod1At, 0) ? 0 : 1;
      if (tS !== c.st[0]) { for (let i = 0; i < c.trees.length; i += 2) { if (c.trees[i] >= 0) near.bm.setVisibleAt(c.trees[i], tS === 0); if (c.trees[i + 1] >= 0) far.bm.setVisibleAt(c.trees[i + 1], tS === 1); } c.st[0] = tS; }
      const bS = !inView || d > q.vegFar * 0.62 ? 2 : d < q.lod1At * 0.45 ? 0 : 1;
      if (bS !== c.st[1]) { setVis(small.bm, c.bush0, bS === 0); setVis(small.bm, c.bush1, bS === 1); c.st[1] = bS; }
      const fS = !inView || d > q.vegFar * 0.4 ? 2 : d < q.lod1At * 0.25 ? 0 : 1;
      if (fS !== c.st[2]) { setVis(small.bm, c.fl0, fS === 0); setVis(small.bm, c.fl1, fS === 1); c.st[2] = fS; }
      const dS = !inView || d > q.vegFar * 0.75 ? 3 : d < q.lod1At * 0.22 ? 0 : d < q.lod1At * 0.7 ? 1 : 2;
      if (dS !== c.st[3]) { setVis(small.bm, c.dr0, dS === 0); setVis(small.bm, c.dr1, dS === 1); setVis(small.bm, c.dr2, dS === 2); c.st[3] = dS; }
      visSmall += dS === 3 ? 0 : c.dr0.length;
      if (c.trees.length && tS !== 2) { visCells++; if (tS === 0) visTrees0 += c.trees.length / 2; else visTrees1 += c.trees.length / 2; }
      visSmall += (bS === 2 ? 0 : c.bush0.length) + (fS === 2 ? 0 : fS === 0 ? c.fl0.length : c.fl1.length);
    }
    const tx = Math.floor(cx / 4), tz = Math.floor(cz / 4), key = tx * 100000 + tz;
    if (key !== gTile) { gTile = key; rebuildGrass(cx, cz); }
  }
  return {
    group, colliders, update,
    trees: trees.map((t) => ({ x: t.x, z: t.z, species: t.species, size: t.size, r: (TREE_SPECIES[t.species].sizes[t.size].cr) * t.s })),
    stats: () => { const T = { trees: 0, bushes: 0, flowers: 0, drifts: 0 }; for (const c of cells.values()) { const [a, b2, f, d2] = c.st; if (a === 0) T.trees += c.tri[0]; if (a === 1) T.trees += c.tri[1]; if (b2 === 0) T.bushes += c.tri[2]; if (b2 === 1) T.bushes += c.tri[3]; if (f === 0) T.flowers += c.tri[4]; if (f === 1) T.flowers += c.tri[5]; if (d2 === 0) T.drifts += c.tri[6]; if (d2 === 1) T.drifts += c.tri[7]; if (d2 === 2) T.drifts += c.tri[8]; } T.grass = grass.count * tris(tuft); return ({ visibleTris: T, trees: trees.length, bushes: bushes.length, flowers: flowers.length, drifts: drifts.length, geometries: geo.size, cells: cells.size, visibleCells: visCells, visibleTreesLod0: visTrees0, visibleTreesLod1: visTrees1, visibleSmall: visSmall, grassTufts: grass.count, buildMs: Math.round(tBuild), placeMs: Math.round(tPlace), treeGeoMs: Math.round(tTrees) }); },
    setNight() {},
    dispose() { scene.remove(group); near.bm.dispose(); far.bm.dispose(); small.bm.dispose(); grass.dispose(); tuft.dispose(); for (const g of geo.values()) g && g.dispose(); },
  };
}

// ---------------------------------------------------------------- the showcase (viewer: ?mod=../world/vegetation.js)
// ?part=trees (default) | bushes | flowers | world   &only=<species>   (world: the real map, planted; &props=1 adds props)
export async function showcase(scene, ctx) {
  const q = ctx.q || new URLSearchParams(); if (q.get('crown')) CROWN_MODE.lod0 = q.get('crown'); if (q.get('bumps')) CROWN_MODE.bumps = q.get('bumps') === '1'; const part = q.get('part') || 'trees', mat = mlMat(), add = (g, x, z, ry = 0) => { if (!g) return null; if (q.get('notex')) g.attributes.aTex.array.fill(-1); const m = new THREE.Mesh(g, mat); m.position.set(x, 0, z); m.rotation.y = ry; m.castShadow = m.receiveShadow = true; scene.add(m); return m; };
  const T = ctx.camera ? new THREE.Vector3(+(q.get('tx') || 0), 0, +(q.get('tz') || 0)) : new THREE.Vector3();
  if (ctx.sun) { const S = +(q.get('shadow') || 70); Object.assign(ctx.sun.shadow.camera, { left: -S, right: S, top: S, bottom: -S, far: 400 }); ctx.sun.shadow.camera.updateProjectionMatrix(); ctx.sun.position.set(T.x + 60, 100, T.z + 44); ctx.sun.target.position.copy(T); ctx.sun.target.updateMatrixWorld(); }
  let info = '', tri = 0, count = 0;
  const report = {};
  if (part === 'trees') {
    const only = q.get('only'), lodQ = +(q.get('lod') || 0), list = Object.keys(TREE_SPECIES).filter((k) => !only || only.split(',').includes(k));
    list.forEach((sp, i) => {
      ['medium', 'large'].forEach((size, si) => [0, 1, 2].forEach((v) => {
        const g = treeGeometry(sp, { size, variant: v, lod: lodQ }); const g1 = treeGeometry(sp, { size, variant: v, lod: 1 }), g0 = lodQ ? treeGeometry(sp, { size, variant: v, lod: 0 }) : g;
        g.computeBoundingBox(); const b = g.boundingBox;
        report[`${sp}|${size}|${v}`] = { lod0: tris(g0), lod1: tris(g1), w: +(b.max.x - b.min.x).toFixed(1), h: +b.max.y.toFixed(1), d: +(b.max.z - b.min.z).toFixed(1) };
        add(g, i * 12 - (list.length - 1) * 6, (si * 3 + v) * 11 - 27); tri += tris(g); count++;
      }));
    });
  } else if (part === 'bushes') {
    Object.keys(BUSHES).forEach((k, i) => { const nv = BUSHES[k].variants.length; for (let v = 0; v < nv; v++) for (const lod of [0, 1]) { const g = bushGeometry(k, { variant: v, lod }); g.computeBoundingBox(); const b = g.boundingBox; if (!lod) report[`${k}|${v}`] = { lod0: tris(g), lod1: tris(bushGeometry(k, { variant: v, lod: 1 })), w: +(b.max.x - b.min.x).toFixed(2), h: +b.max.y.toFixed(2), d: +(b.max.z - b.min.z).toFixed(2) }; add(g, (i % 8) * 3.2 - 11, Math.floor(i / 8) * 9 + v * 2.2 + lod * (+(q.get('lodgap') || 0)) - 8 + (lod && !q.get('lodgap') ? 1e4 : 0)); tri += tris(g); count++; } });
  } else if (part === 'flowers') {
    Object.keys(FLOWERS).forEach((k, i) => { for (let s = 0; s < 4; s++) { const nc = FLOWERS[k].colors.length; for (let c = 0; c < Math.min(nc, 3); c++) { const g = flowerGeometry(k, { color: c, stage: s }); g.computeBoundingBox(); if (s === 3 && c === 0) report[`${k}`] = { stages: [0, 1, 2, 3].map((st) => tris(flowerGeometry(k, { stage: st }))), lod1: k === 'blossom' ? 0 : tris(flowerGeometry(k, { stage: 3, lod: 1 })), h: +g.boundingBox.max.y.toFixed(2), w: +(g.boundingBox.max.x - g.boundingBox.min.x).toFixed(2) }; add(g, s * 1.1 + c * 0.3 - 2.2, (k === 'sunflower' ? 9 : i - (i > 2 ? 1 : 0)) * 0.95 - 4.5); tri += tris(g); count++; } } });
    report.drift = { lod0: tris(driftGeometry('tulip', 0, { lod: 0 })), lod1: tris(driftGeometry('tulip', 0, { lod: 1 })), lod2: tris(driftGeometry('tulip', 0, { lod: 2 })), lod0daisy: tris(driftGeometry('daisy', 0, { lod: 0 })), lod0lavender: tris(driftGeometry('lavender', 0, { lod: 0 })) };
  } else if (part === 'world') {
    const Tm = await import('./terrain.js'), L = await import('./layout.js');
    const t0 = performance.now(); Tm.buildTerrain(); const tTerrain = performance.now() - t0;
    const quality = { vegDensity: +(q.get('dens') || 1), vegFar: +(q.get('far') || 260), lod1At: +(q.get('lod1') || 85), terrainFar: 220 };
    const terr = Tm.buildTerrainMeshes(scene, quality); if (q.get('noterrain')) terr.group.visible = false;
    const world = makeTestWorld(Tm, L, quality);
    const veg = populateVegetation(scene, world);
    let props = null;
    if (q.get('props')) { const Pm = await import('./props.js'); props = Pm.populateProps(scene, { ...world, trees: veg.trees, colliders: veg.colliders }); }
    if (ctx.camera) { const y = Tm.heightAt(T.x, T.z); ctx.camera.position.y += y; ctx.camera.lookAt(T.x, y + (+(q.get('ty') || 1.5)), T.z); ctx.camera.far = 2000; ctx.camera.updateProjectionMatrix(); veg.update(ctx.camera); props && props.update(ctx.camera); }
    if (ctx.sun) { const y = Tm.heightAt(T.x, T.z); ctx.sun.position.y += y; ctx.sun.target.position.y = y; ctx.sun.target.updateMatrixWorld(); }
    const st = veg.stats(); window.__mlTest = { veg: st, props: props && props.stats(), terrainMs: Math.round(tTerrain) };
    return { info: `world: ${st.trees} trees, ${st.bushes} bushes, ${st.flowers} flowers, ${st.drifts} drifts; ${st.geometries} geometries; build ${st.buildMs} ms`, update: () => { veg.update(ctx.camera); props && props.update(ctx.camera); window.__mlTest.veg = veg.stats(); if (props) window.__mlTest.props = props.stats(); } };
  }
  window.__mlTest = report;
  return { info: `${part}: ${count} pieces, ${tri} triangles` };
}
// a world object for tests, from terrain.js and layout.js (the game's integrator builds the real one the same way)
export function makeTestWorld(Tm, L, quality) {
  const plotR = (p) => (p.small ? 10 : p.type === 'community' ? 19 : ['restaurant', 'multilevel', 'furniture', 'grocery'].includes(p.type) ? 15 : 13);
  const blocked = (x, z, r = 0.5) => {
    if (Math.abs(x) > 318 || Math.abs(z) > 318) return true;
    if (Math.hypot(x - L.PLAZA.x, z - L.PLAZA.z) < L.PLAZA.r + 2 + r) return true;
    for (const c of L.CLEAR) if (Math.hypot(x - c.x, z - c.z) < c.r + r) return true;
    for (const p of L.PLOTS) if (Math.hypot(x - p.x, z - p.z) < plotR(p) - 1 + r) return true;
    for (const n of Tm.curves.near(x, z, 14)) {
      if (n.data.kind === 'road') { const rd = n.data.road; if (n.d < rd.width / 2 + (rd.sidewalk === 'sidewalk' ? 2.2 : 0.3) + r) return true; }
      else if (n.d < n.w / 2 + 1.2 + r) return true;
    }
    for (const [dx, dz] of [[0, 0], [r, 0], [-r, 0], [0, r], [0, -r]]) if (Tm.waterLevelAt(x + dx, z + dz) != null) return true;
    return false;
  };
  return { heightAt: Tm.heightAt, slopeAt: Tm.slopeAt, waterLevelAt: Tm.waterLevelAt, groundAt: Tm.groundAt, blocked, area: (x, z) => L.areaAt(x, z).id, quality, roads: Tm.roadCurves, plotRadius: plotR };
}
// shared helpers for the other environment modules (props.js uses them so details match the plants exactly)
export const vegKit = { finalize, foliageTone, vTone, moundGeo, softBall, octa, starHead, bloomTone, blobAt: lobeGeo };
