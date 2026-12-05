// MEADOWLIGHT — the terrain system (Tutorial Part 2.1, 2.2). A height recipe shapes the whole world from the plan
// (world/layout.js): plains, rolling hills, gentle slopes, valleys, the mountain plateau and its cliffs, mountain
// ranges, the beach, the lake's shore, the river's banks, forest floors and meadows. Roads, the plaza and building
// plots flatten their own ground, with soft shoulders. Eight ground layers are painted per vertex by rules (and by the
// brush): grass, soil, sand, stone, rock, moss, snow, pebbles; the shader blends them with noise so no edge is straight
// and no pattern repeats.
import * as THREE from 'three';
import { fbm, ridged, simplex2, smooth, clamp, lerp } from '../core/noise.js';
import { GROUND, GRASS, hexToLin } from '../core/palette.js';
import { toonRamp } from '../core/materials.js';
import { WORLD, AREAS, PLATEAU, LAKE, POND, COAST, RIVER, STREAM, ROADS, PLAZA, PLOTS, WATERFALL } from './layout.js';
import { sampleCurve, CurveIndex } from './splines.js';

export const LAYERS = ['grass', 'soil', 'sand', 'stone', 'rock', 'moss', 'snow', 'pebbles'];
const GS = 2, HALF = WORLD.half, N = HALF * 2 / GS + 1;          // the inner grid: 2 m, 321 x 321
const CHUNK = 64;                                                  // cells per chunk side (128 m): 25 chunks, few draw calls

// ---------------------------------------------------------------- the curves (roads, river, stream)
export const curves = new CurveIndex(16);
const river = sampleCurve(RIVER), stream = sampleCurve(STREAM);
const riverLen = river[river.length - 1].s, streamLen = stream[stream.length - 1].s;
curves.add(river, { kind: 'river', reach: 26 }); curves.add(stream, { kind: 'stream', reach: 20 });
export const roadCurves = ROADS.map((r) => ({ road: r, pts: sampleCurve(r.pts, { loop: !!r.loop }) }));
for (const rc of roadCurves) rc.ci = curves.add(rc.pts, { kind: 'road', road: rc.road, rc, reach: rc.road.width / 2 + 9 });

// ---------------------------------------------------------------- the height recipe
function areaW(id, x, z) { const a = AREAS.find((q) => q.id === id); return 1 - smooth(0.55, 1.15, Math.hypot(x - a.x, z - a.z) / a.r); }
export function coastZ(x) { return COAST.z + Math.sin(x / 57) * COAST.amp * 0.6 + fbm(x / 90, 3.3, 3) * COAST.amp * 0.5; }
function lakeD(x, z, L = LAKE) {
  const dx = (x - L.x) / L.rx, dz = (z - L.z) / L.rz, a = Math.atan2(dz, dx);
  return Math.hypot(dx, dz) / (1 + 0.16 * simplex2(Math.cos(a) * 1.3 + L.seed, Math.sin(a) * 1.3));
}
export const riverLevel = (s) => lerp(WATERFALL.bottom, LAKE.level, clamp(s / riverLen));
export const streamLevel = (s) => lerp(LAKE.level - 0.05, 0.15, clamp(s / streamLen));

function baseHeight(x, z) {
  let h = 2.6 + fbm(x / 230, z / 230, 4) * 6.5 + fbm(x / 70 + 11, z / 70 - 5, 3) * 2.0;
  const wm = areaW('meadow', x, z), wf = areaW('forest', x, z);
  h += wm * (fbm(x / 85 + 3, z / 85, 3) * 7 + 3.5) + wf * (fbm(x / 48, z / 48 + 9, 3) * 3 + 2.5);
  const flat = Math.max(areaW('village', x, z), areaW('commercial', x, z), areaW('residential', x, z) * 0.9);
  h = lerp(h, 3 + fbm(x / 140, z / 140, 2) * 1.0, flat * 0.82);
  // the mountain ranges: north and east beyond the play area, west forested hills
  const mN = smooth(-262, -430, z), mE = smooth(282, 460, x), mW = smooth(-286, -470, x);
  const m = Math.max(mN, mE);
  if (m > 0) h += m * (34 + ridged(x / 150 + 5, z / 150 - 2, 5) * 150 * smooth(0, 0.9, m));
  if (mW > 0) h += mW * (14 + fbm(x / 120, z / 120, 4) * 26 + 18);
  // the plateau (mountain village): a high table with cliffs to the west and south
  const pd = Math.hypot((x - PLATEAU.x) / PLATEAU.rx, (z - PLATEAU.z) / PLATEAU.rz) * (1 + 0.06 * simplex2(x / 40, z / 40));
  const pw = 1 - smooth(0.86, 1.08, pd);
  if (pw > 0) h = lerp(h, Math.max(h, PLATEAU.h + fbm(x / 60, z / 60, 3) * 1.6), pw);
  // the coast: beach down to the waterline, then the sea floor
  const cz = coastZ(x), bz = cz - COAST.beach;
  if (z > bz) {
    const t = smooth(bz, cz, z), beach = lerp(Math.min(h, 3.2), 0.0, t);
    h = lerp(h, beach, smooth(bz - 18, bz + 6, z));
    if (z > cz) h = Math.min(h, -(z - cz) * 0.18 - 0.2);
    h = Math.max(h, -9);
  }
  return h;
}
function waterShape(x, z, h) {
  // the lake
  const ld = lakeD(x, z);
  if (ld < 1.45) {
    if (ld < 1) h = Math.min(h, LAKE.level - 0.35 - LAKE.depth * smooth(1.0, 0.25, ld));
    else h = lerp(LAKE.level + 0.22, Math.max(h, LAKE.level + 0.6), smooth(1.0, 1.45, ld));
  }
  // the meadow pond
  const pd = Math.hypot(x - POND.x, z - POND.z) / POND.r;
  if (pd < 1.6) h = pd < 1 ? Math.min(h, POND.level - 0.25 - POND.depth * smooth(1, 0.2, pd)) : lerp(POND.level + 0.18, Math.max(h, POND.level + 0.5), smooth(1, 1.6, pd));
  // the river and the stream: a bed below the water, banks just above it
  for (const n of curves.near(x, z, 26)) {
    if (n.data.kind !== 'river' && n.data.kind !== 'stream') continue;
    const lvl = n.data.kind === 'river' ? riverLevel(n.s) : streamLevel(n.s), half = n.w / 2, bank = half + 12;
    if (n.d < half) h = Math.min(h, lvl - 0.25 - 1.3 * (1 - (n.d / half) ** 2));
    else if (n.d < bank) { const t = smooth(half, bank, n.d); h = lerp(lvl + 0.25, Math.max(h, lvl + 0.55), t); }
  }
  return h;
}
function plotRadius(p) { return p.small ? 10 : p.type === 'community' ? 19 : ['restaurant', 'multilevel', 'furniture', 'grocery'].includes(p.type) ? 15 : 13; }

// ---------------------------------------------------------------- build the grid
export const T = { h: new Float32Array(N * N), w: new Float32Array(N * N * 8), tint: new Float32Array(N * N * 3), road: new Uint8Array(N * N), ready: false };
const idx = (i, j) => j * N + i, gx = (i) => -HALF + i * GS;

export function buildTerrain() {
  const H = T.h;
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const x = gx(i), z = gx(j); H[idx(i, j)] = waterShape(x, z, baseHeight(x, z)); }
  // the plaza and the plots: level ground, soft edges
  const flatten = (cx, cz, r, edge, target) => {
    const i0 = Math.max(0, Math.floor((cx - r - edge + HALF) / GS)), i1 = Math.min(N - 1, Math.ceil((cx + r + edge + HALF) / GS));
    const j0 = Math.max(0, Math.floor((cz - r - edge + HALF) / GS)), j1 = Math.min(N - 1, Math.ceil((cz + r + edge + HALF) / GS));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const d = Math.hypot(gx(i) - cx, gx(j) - cz), t = 1 - smooth(r, r + edge, d); if (t > 0) H[idx(i, j)] = lerp(H[idx(i, j)], target, t); }
  };
  const avgAt = (cx, cz, r) => { let s = 0, n = 0; for (let a = 0; a < 8; a++) { s += heightAt(cx + Math.cos(a) * r * 0.6, cz + Math.sin(a) * r * 0.6); n++; } return s / n; };
  T.plotH = {};
  flatten(PLAZA.x, PLAZA.z, PLAZA.r + 6, 12, (T.plotH.plaza = 3.1));
  for (const p of PLOTS) { const r = plotRadius(p), t = Math.max(avgAt(p.x, p.z, r), 1.8); T.plotH[p.id] = t; flatten(p.x, p.z, r, 9, t); }
  // the roads: heights along each road, smoothed (or graded end to end); bridges where a road crosses water
  for (const rc of roadCurves) {
    const P = rc.pts, raw = P.map((q) => heightAt(q.x, q.z)), wet = P.map((q) => waterLevelAt(q.x, q.z));
    let hs;
    if (rc.road.grade) { const a = raw[0], b = raw[raw.length - 1], L = P[P.length - 1].s; hs = P.map((q) => lerp(a, b, smooth(0, 1, q.s / L) * 0.5 + (q.s / L) * 0.5)); }
    else { const W = 14; hs = raw.map((_, i) => { let s = 0, n = 0; for (let k = -W; k <= W; k++) { const v = raw[Math.max(0, Math.min(raw.length - 1, i + k))]; s += v; n++; } return s / n; }); }
    rc.h = hs.map((v, i) => (wet[i] != null ? Math.max(v, wet[i] + 1.1) : v));
    rc.bridge = P.map((q, i) => rc.road.bridgeAll || (wet[i] != null && raw[i] < wet[i] + 0.3));
    // stretch bridge spans a few metres onto the banks
    const b = rc.bridge.slice(); for (let i = 0; i < b.length; i++) if (b[i]) for (let k = -4; k <= 4; k++) if (P[i + k]) rc.bridge[i + k] = true;
    if (rc.road.bridgeAll) continue;
    // ease the deck height into the road on both sides of a bridge
    for (let i = 0; i < P.length; i++) if (!rc.bridge[i]) { let near = 1e9, nh = 0; for (let k = -12; k <= 12; k++) if (rc.bridge[i + k] && Math.abs(k) < near) { near = Math.abs(k); nh = rc.h[i + k]; } if (near < 13) rc.h[i] = lerp(nh, rc.h[i], near / 13); }
  }
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const x = gx(i), z = gx(j); let h = H[idx(i, j)], best = 0;
    for (const n of curves.near(x, z, 16)) {
      if (n.data.kind !== 'road') continue;
      const rc = n.data.rc, road = rc.road; if (rc.bridge[n.i] && rc.bridge[n.i + 1]) continue;
      const half = road.width / 2 + (road.sidewalk === 'sidewalk' ? 2.2 : 0.3), edge = road.type === 'asphalt' ? 7 : 4.5;
      const t = 1 - smooth(half, half + edge, n.d); if (t <= best) continue;
      const rh = lerp(rc.h[n.i], rc.h[Math.min(rc.h.length - 1, n.i + 1)], n.t) - 0.03;
      h = lerp(H[idx(i, j)], rh, t); best = t; if (n.d < half) T.road[idx(i, j)] = 1;
    }
    H[idx(i, j)] = h;
  }
  paintRules();
  T.ready = true;
}

// ---------------------------------------------------------------- queries
export function heightAt(x, z) {
  if (Math.abs(x) >= HALF - 0.01 || Math.abs(z) >= HALF - 0.01) return waterShape(x, z, baseHeight(x, z));
  const fi = (x + HALF) / GS, fj = (z + HALF) / GS, i = Math.floor(fi), j = Math.floor(fj), u = fi - i, v = fj - j, H = T.h;
  const a = H[idx(i, j)], b = H[idx(i + 1, j)], c = H[idx(i, j + 1)], d = H[idx(i + 1, j + 1)];
  return u + v < 1 ? a + (b - a) * u + (c - a) * v : d + (c - d) * (1 - u) + (b - d) * (1 - v);   // matches the mesh's triangles
}
export function normalAt(x, z, out = new THREE.Vector3()) { const e = 1; return out.set(heightAt(x - e, z) - heightAt(x + e, z), 2 * e, heightAt(x, z - e) - heightAt(x, z + e)).normalize(); }
export function slopeAt(x, z) { return 1 - normalAt(x, z).y; }
// the water surface's height here, or null when there is no water
export function waterLevelAt(x, z) {
  if (lakeD(x, z) < 1.02) return LAKE.level;
  if (Math.hypot(x - POND.x, z - POND.z) < POND.r * 1.02) return POND.level;
  if (z > coastZ(x) - 1) return WORLD.seaLevel;
  for (const n of curves.near(x, z, 12)) {
    if (n.data.kind === 'river' && n.d < n.w / 2 + 0.6) return riverLevel(n.s);
    if (n.data.kind === 'stream' && n.d < n.w / 2 + 0.6) return streamLevel(n.s);
  }
  return null;
}
export function waterDepthAt(x, z) { const l = waterLevelAt(x, z); return l == null ? 0 : Math.max(0, l - heightAt(x, z)); }
// what the ground is here (for footsteps and gardening): the strongest painted layer, or 'road'
export function groundAt(x, z) {
  const i = Math.round((x + HALF) / GS), j = Math.round((z + HALF) / GS);
  if (i < 0 || j < 0 || i >= N || j >= N) return 'grass';
  if (T.road[idx(i, j)]) return 'road';
  let b = 0, bi = 0; for (let k = 0; k < 8; k++) { const w = T.w[idx(i, j) * 8 + k]; if (w > b) { b = w; bi = k; } }
  return LAYERS[bi];
}

// ---------------------------------------------------------------- painting rules (the world's default look)
function paintRules() {
  const W = T.w, TT = T.tint, meadow = GRASS.spring, lush = GRASS.lush, base = GRASS.meadow, deep = GRASS.deep;
  const cg = (hex) => hexToLin(hex).slice();
  const cBase = cg(base), cMeadow = cg(meadow), cDeep = cg(deep), cLush = cg(lush), cDry = cg(GRASS.dry);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const x = gx(i), z = gx(j), k = idx(i, j), h = T.h[k], o = k * 8;
    const sl = 1 - normalFromGrid(i, j);
    const w = [1, 0, 0, 0, 0, 0, 0, 0];
    const n1 = simplex2(x / 23, z / 23), n2 = simplex2(x / 9 + 40, z / 9), n3 = fbm(x / 60, z / 60, 2);
    // bare soil patches in grass (few, soft)
    w[1] = Math.max(0, n2 * 0.9 - 0.55) * 1.6;
    // forest floor: moss and soil
    const wf = areaW('forest', x, z) + smooth(-200, -300, z) * 0.7;
    w[5] = wf * (0.45 + 0.35 * n1); w[1] += wf * Math.max(0, -n1) * 0.4;
    // pebbles on river banks, sand on the beach and the lake shore
    const wl = waterLevelAt(x, z), nearW = Math.min(lakeD(x, z) < 1.3 ? 1 : 0, 1);
    for (const nn of curves.near(x, z, 14)) if ((nn.data.kind === 'river' || nn.data.kind === 'stream') && nn.d < nn.w / 2 + 3.5) { const lvl = nn.data.kind === 'river' ? riverLevel(nn.s) : streamLevel(nn.s); if (h < lvl + 1.2) w[7] += 1.4 * (1 - smooth(nn.w / 2, nn.w / 2 + 3.5, nn.d)); }
    if (nearW && h < LAKE.level + 0.9) { w[2] += 0.9; w[7] += 0.5 * Math.max(0, n2); }
    if (Math.hypot(x - POND.x, z - POND.z) < POND.r * 1.35 && h < POND.level + 0.6) w[7] += 0.8;
    const cz = coastZ(x); if (z > cz - COAST.beach - 4 + n1 * 5) w[2] += 3 * smooth(cz - COAST.beach - 6, cz - COAST.beach + 6, z);
    if (wl != null && h < wl - 0.2) { w[1] += 0.6; w[2] += 0.6; w[7] += 0.3; }
    // slopes: stone, then rock; high ground: rock, then snow
    w[3] += smooth(0.16, 0.3, sl) * 1.4; w[4] += smooth(0.3, 0.5, sl) * 3;
    w[4] += smooth(60, 90, h + n1 * 8) * 2; w[6] += smooth(98, 118, h + n1 * 10 + sl * -20) * 6;
    // the mountain village: grass with stone outcrops
    if (h > 20 && h < 40) w[3] += Math.max(0, n1 - 0.3) * 1.2;
    let s = 0; for (let q = 0; q < 8; q++) s += w[q]; for (let q = 0; q < 8; q++) W[o + q] = w[q] / s;
    // grass tint: meadows bright spring green, the forest deeper, sunny dry tufts, lush near water
    let c = cBase.slice();
    const mix = (a, t) => { for (let q = 0; q < 3; q++) c[q] = c[q] + (a[q] - c[q]) * t; };
    mix(cMeadow, areaW('meadow', x, z) * 0.75); mix(cDeep, wf * 0.55); mix(cDry, Math.max(0, n3 - 0.25) * 0.5 + areaW('beach', x, z) * 0.3);
    if (wl == null && (nearW || h < 3)) mix(cLush, 0.25);
    mix(cLush, Math.max(0, n1) * 0.18);
    TT[k * 3] = c[0]; TT[k * 3 + 1] = c[1]; TT[k * 3 + 2] = c[2];
  }
}
function normalFromGrid(i, j) {
  const H = T.h, a = H[idx(Math.max(0, i - 1), j)], b = H[idx(Math.min(N - 1, i + 1), j)], c = H[idx(i, Math.max(0, j - 1))], d = H[idx(i, Math.min(N - 1, j + 1))];
  const nx = a - b, nz = c - d, ny = 2 * GS; return ny / Math.hypot(nx, ny, nz);
}

// ---------------------------------------------------------------- the brush (Part 2.2): paint and sculpt
// paint(layer, x, z, { size, strength, softness, rotation, stretch, variation }): adds the layer; returns touched chunks
export function paint(layer, x, z, o = {}) {
  const li = LAYERS.indexOf(layer); if (li < 0) return [];
  const size = o.size ?? 4, str = o.strength ?? 0.5, soft = o.softness ?? 0.6, rot = o.rotation ?? 0, stretch = o.stretch ?? 1, varr = o.variation ?? 0.3;
  const r = size * Math.max(1, stretch), cs = Math.cos(rot), sn = Math.sin(rot), out = new Set();
  forCells(x, z, r, (i, j) => {
    const dx = gx(i) - x, dz = gx(j) - z, u = (dx * cs + dz * sn) / stretch, v = -dx * sn + dz * cs, d = Math.hypot(u, v) / size; if (d > 1) return;
    const fall = 1 - smooth(1 - soft, 1, d), a = clamp(str * fall * (1 + varr * simplex2(gx(i) * 0.7, gx(j) * 0.7)));
    const o8 = idx(i, j) * 8; let s = 0;
    for (let q = 0; q < 8; q++) { T.w[o8 + q] *= 1 - a; if (q === li) T.w[o8 + q] += a; s += T.w[o8 + q]; }
    for (let q = 0; q < 8; q++) T.w[o8 + q] /= s || 1;
    out.add(chunkKey(i, j));
  });
  return [...out];
}
// sculpt(x, z, { size, strength (metres, + raise / - lower), softness, mode: 'raise' | 'smooth' | 'flatten', target })
export function sculpt(x, z, o = {}) {
  const size = o.size ?? 5, str = o.strength ?? 0.3, soft = o.softness ?? 0.7, out = new Set(), mode = o.mode || 'raise';
  const target = o.target ?? heightAt(x, z);
  forCells(x, z, size, (i, j) => {
    const d = Math.hypot(gx(i) - x, gx(j) - z) / size; if (d > 1) return;
    const f = 1 - smooth(1 - soft, 1, d), k = idx(i, j);
    if (mode === 'raise') T.h[k] += str * f;
    else if (mode === 'flatten') T.h[k] = lerp(T.h[k], target, clamp(Math.abs(str) * f));
    else { let s = 0, n = 0; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const ii = i + a, jj = j + b; if (ii >= 0 && jj >= 0 && ii < N && jj < N) { s += T.h[idx(ii, jj)]; n++; } } T.h[k] = lerp(T.h[k], s / n, clamp(Math.abs(str) * f)); }
    out.add(chunkKey(i, j));
  });
  return [...out];
}
function forCells(x, z, r, f) {
  const i0 = Math.max(0, Math.floor((x - r + HALF) / GS)), i1 = Math.min(N - 1, Math.ceil((x + r + HALF) / GS));
  const j0 = Math.max(0, Math.floor((z - r + HALF) / GS)), j1 = Math.min(N - 1, Math.ceil((z + r + HALF) / GS));
  for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) f(i, j);
}
const chunkKey = (i, j) => `${Math.min(Math.floor(i / CHUNK), (N - 2) / CHUNK | 0)}_${Math.min(Math.floor(j / CHUNK), (N - 2) / CHUNK | 0)}`;

// ---------------------------------------------------------------- the terrain material (toon light + layer blending)
let noiseTex = null;
function makeNoise() {
  const S = 128, d = new Uint8Array(S * S * 4);
  for (let c = 0; c < 4; c++) for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    // tileable: noise on a torus
    const a = (x / S) * Math.PI * 2, b = (y / S) * Math.PI * 2, f = [1, 2, 4, 8][c], R = 1.2;
    const v = simplex2(Math.cos(a) * R * f + c * 13 + Math.sin(b) * 0.7 * f, Math.sin(a) * R * f + Math.cos(b) * R * f - c * 7);
    d[(y * S + x) * 4 + c] = Math.round(clamp(v * 0.5 + 0.5) * 255);
  }
  const t = new THREE.DataTexture(d, S, S, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
}
export const TU = { uNoise: { value: null }, uLayer: { value: LAYERS.map((l) => new THREE.Color(GROUND[l])) } };
export function terrainMaterial() {
  if (!TU.uNoise.value) TU.uNoise.value = makeNoise();
  const m = new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: toonRamp() });
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, TU);
    sh.vertexShader = 'attribute vec4 w0;\nattribute vec4 w1;\nvarying vec4 vW0;\nvarying vec4 vW1;\nvarying vec3 vWP;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n  vW0 = w0; vW1 = w1; vWP = (modelMatrix * vec4(position, 1.0)).xyz;');
    sh.fragmentShader = `uniform sampler2D uNoise; uniform vec3 uLayer[8];
varying vec4 vW0; varying vec4 vW1; varying vec3 vWP;
vec4 nz(vec2 p) { return texture2D(uNoise, p); }
` + sh.fragmentShader.replace('#include <color_fragment>', `
  vec2 p = vWP.xz;
  vec4 nA = nz(p / 9.0), nB = nz(p / 2.3 + 0.37), nC = nz(p / 41.0 + 0.71), nD = nz(vec2(p.x + vWP.y, p.y - vWP.y) / 5.0);
  // break up every border with noise, then sharpen: natural, never straight transitions
  vec4 a = vW0 * (0.55 + 0.9 * vec4(nA.r, nA.g, nB.r, nB.g));
  vec4 b = vW1 * (0.55 + 0.9 * vec4(nA.b, nA.a, nB.b, nC.r));
  a = pow(max(a, vec4(1e-4)), vec4(1.6)); b = pow(max(b, vec4(1e-4)), vec4(1.6)); float s = dot(a, vec4(1.0)) + dot(b, vec4(1.0)) + 1e-4; a /= s; b /= s;
  float macro = 0.9 + 0.2 * nC.g;
  vec3 grass = vColor.rgb * (0.9 + 0.16 * nB.a + 0.06 * (nz(p * 1.3).r - 0.5)) * macro;
  vec3 soil = uLayer[1] * (0.86 + 0.22 * nB.g) * macro;
  vec3 sand = uLayer[2] * (0.94 + 0.08 * nz(p * 1.9).g + 0.05 * sin(p.x * 0.9 + p.y * 0.35 + nA.r * 6.0));
  float crack = smoothstep(0.02, 0.09, abs(nD.r - 0.5));
  vec3 stone = uLayer[3] * (0.82 + 0.2 * nD.g) * mix(0.8, 1.0, crack);
  vec3 rock = uLayer[4] * (0.78 + 0.28 * nD.b) * mix(0.72, 1.0, smoothstep(0.03, 0.1, abs(nD.a - 0.5)));
  vec3 moss = uLayer[5] * (0.85 + 0.25 * nB.r) * macro;
  vec3 snow = uLayer[6] * (0.95 + 0.05 * nB.g);
  float pb = smoothstep(0.52, 0.6, nz(p * 0.9).r);
  vec3 pebbles = mix(uLayer[7] * 0.82, uLayer[7] * 1.08, pb);
  diffuseColor.rgb = grass * a.x + soil * a.y + sand * a.z + stone * a.w + rock * b.x + moss * b.y + snow * b.z + pebbles * b.w;`);
  };
  m.customProgramCacheKey = () => 'ml-terrain';
  return m;
}

// ---------------------------------------------------------------- the meshes: 5 x 5 chunks, two detail levels each
export function buildTerrainMeshes(scene, quality) {
  const mat = terrainMaterial(), group = new THREE.Group(); group.name = 'terrain';
  const chunks = new Map(), nC = Math.ceil((N - 1) / CHUNK);
  for (let cj = 0; cj < nC; cj++) for (let ci = 0; ci < nC; ci++) {
    const lod = new THREE.LOD(), key = `${ci}_${cj}`, levels = [];
    for (const [step, dist] of [[1, 0], [2, quality.terrainFar]]) {
      const g = chunkGeometry(ci * CHUNK, cj * CHUNK, Math.min(CHUNK, N - 1 - ci * CHUNK), Math.min(CHUNK, N - 1 - cj * CHUNK), step);
      const m = new THREE.Mesh(g, mat); m.receiveShadow = true; m.castShadow = false;
      lod.addLevel(m, dist); levels.push({ m, step });
    }
    // the LOD measures distance from its own position: put it at the chunk's centre, the meshes back by as much
    const cxm = gx(Math.min(N - 1, ci * CHUNK + CHUNK / 2)), czm = gx(Math.min(N - 1, cj * CHUNK + CHUNK / 2));
    lod.position.set(cxm, 0, czm); for (const l of levels) { l.m.position.set(-cxm, 0, -czm); l.m.matrixAutoUpdate = false; l.m.updateMatrix(); }
    lod.autoUpdate = true; group.add(lod); chunks.set(key, { lod, levels, ci, cj });
  }
  // the far ring: the mountains and coast beyond the play area, coarse
  group.add(outerRing(mat));
  scene.add(group);
  return { group, chunks, mat, refresh: (keys) => { for (const k of keys) { const c = chunks.get(k); if (c) for (const l of c.levels) updateChunk(l.m.geometry, c.ci * CHUNK, c.cj * CHUNK, l.step); } } };
}
function chunkGeometry(i0, j0, ni, nj, step) {
  const cols = Math.floor(ni / step) + 1, rows = Math.floor(nj / step) + 1, nv = cols * rows + (cols + rows) * 2 * 2;
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(nv * 3), 3));
  g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(nv * 3), 3));
  g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(nv * 3), 3));
  g.setAttribute('w0', new THREE.BufferAttribute(new Float32Array(nv * 4), 4));
  g.setAttribute('w1', new THREE.BufferAttribute(new Float32Array(nv * 4), 4));
  const index = [];
  for (let r = 0; r < rows - 1; r++) for (let c = 0; c < cols - 1; c++) { const a = r * cols + c, b = a + 1, d = a + cols, e = d + 1; index.push(a, d, b, b, d, e); }
  // skirts: a strip hanging down along each edge, so no crack shows between detail levels
  let v = cols * rows; g.userData.skirt = [];
  const edges = [[...Array(cols).keys()].map((c) => c), [...Array(cols).keys()].map((c) => (rows - 1) * cols + c), [...Array(rows).keys()].map((r) => r * cols), [...Array(rows).keys()].map((r) => r * cols + cols - 1)];
  for (const [e, flip] of edges.map((e, k) => [e, k % 3 === 0])) {
    const start = v; for (const src of e) { g.userData.skirt.push([v, src]); v++; }
    for (let k = 0; k < e.length - 1; k++) { const a = e[k], b = e[k + 1], c2 = start + k, d2 = start + k + 1; if (flip) index.push(a, b, c2, b, d2, c2); else index.push(a, c2, b, b, c2, d2); }
  }
  g.setIndex(index); g.setDrawRange(0, index.length);
  g.userData.grid = { i0, j0, cols, rows, step };
  updateChunk(g, i0, j0, step);
  return g;
}
function updateChunk(g, i0, j0, step) {
  const { cols, rows } = g.userData.grid, P = g.attributes.position.array, Nn = g.attributes.normal.array, C = g.attributes.color.array, A = g.attributes.w0.array, B = g.attributes.w1.array;
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const i = Math.min(N - 1, i0 + c * step), j = Math.min(N - 1, j0 + r * step), k = idx(i, j), v = r * cols + c;
    P[v * 3] = gx(i); P[v * 3 + 1] = T.h[k]; P[v * 3 + 2] = gx(j);
    const a = T.h[idx(Math.max(0, i - 1), j)], b = T.h[idx(Math.min(N - 1, i + 1), j)], cc = T.h[idx(i, Math.max(0, j - 1))], d = T.h[idx(i, Math.min(N - 1, j + 1))];
    const nx = a - b, nz = cc - d, ny = 2 * GS, l = Math.hypot(nx, ny, nz); Nn[v * 3] = nx / l; Nn[v * 3 + 1] = ny / l; Nn[v * 3 + 2] = nz / l;
    C[v * 3] = T.tint[k * 3]; C[v * 3 + 1] = T.tint[k * 3 + 1]; C[v * 3 + 2] = T.tint[k * 3 + 2];
    for (let q = 0; q < 4; q++) { A[v * 4 + q] = T.w[k * 8 + q]; B[v * 4 + q] = T.w[k * 8 + 4 + q]; }
  }
  for (const [s, src] of g.userData.skirt) {
    P[s * 3] = P[src * 3]; P[s * 3 + 1] = P[src * 3 + 1] - 2.5; P[s * 3 + 2] = P[src * 3 + 2];
    for (let q = 0; q < 3; q++) { Nn[s * 3 + q] = Nn[src * 3 + q]; C[s * 3 + q] = C[src * 3 + q]; }
    for (let q = 0; q < 4; q++) { A[s * 4 + q] = A[src * 4 + q]; B[s * 4 + q] = B[src * 4 + q]; }
  }
  for (const k of ['position', 'normal', 'color', 'w0', 'w1']) g.attributes[k].needsUpdate = true;
  g.computeBoundingSphere(); g.computeBoundingBox();
}
function outerRing(mat) {
  const S = 20, R = WORLD.outer, n = Math.round((R * 2) / S) + 1, pos = [], nor = [], col = [], w0 = [], w1 = [], index = [];
  const at = (x, z) => waterShape(x, z, baseHeight(x, z));
  const inside = (x, z) => Math.abs(x) < HALF - 0.5 && Math.abs(z) < HALF - 0.5;
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const x = -R + i * S, z = -R + j * S, h = at(x, z), e = 4;
    const nx = at(x - e, z) - at(x + e, z), nz = at(x, z - e) - at(x, z + e), ny = 2 * e, l = Math.hypot(nx, ny, nz);
    pos.push(x, h - (Math.abs(x) <= HALF && Math.abs(z) <= HALF ? 0.4 : 0), z); nor.push(nx / l, ny / l, nz / l);
    const sl = 1 - ny / l, snow = smooth(95, 125, h), rockW = Math.max(smooth(0.3, 0.5, sl), smooth(55, 85, h)) * (1 - snow), sand = z > coastZ(x) - 30 ? 1 : 0;
    const g = (1 - rockW - snow) * (1 - sand);
    col.push(0.15, 0.4, 0.11); w0.push(g, 0, sand, 0); w1.push(rockW, 0, snow, 0);
  }
  for (let j = 0; j < n - 1; j++) for (let i = 0; i < n - 1; i++) {
    const x0 = -R + i * S, z0 = -R + j * S;
    if (inside(x0 + S / 2, z0 + S / 2) && inside(x0, z0) && inside(x0 + S, z0 + S) && inside(x0 + S, z0) && inside(x0, z0 + S)) continue;
    const a = j * n + i, b = a + 1, c = a + n, d = c + 1; index.push(a, c, b, b, c, d);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setAttribute('w0', new THREE.Float32BufferAttribute(w0, 4)); g.setAttribute('w1', new THREE.Float32BufferAttribute(w1, 4));
  g.setIndex(index); g.computeBoundingSphere();
  const m = new THREE.Mesh(g, mat); m.name = 'terrain-far'; m.receiveShadow = false; m.matrixAutoUpdate = false; return m;
}
