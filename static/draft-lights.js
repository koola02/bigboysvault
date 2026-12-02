// The Draft Game's local lights (release 83; Draft Game Assets/Street & Window Lighting Tutorials L01-L10, the standard
// for every light: Draft Game Assets/LIGHTING-STANDARD.md). The owner: "realistic lighting that actually illuminates the
// surrounding environment, not just glowing white or colored objects".
//
// Before this, the world had two lights - the sun or moon and the sky - and every lamp and window was a glowing surface
// that lit nothing. Now every lamp, door lantern, lit window and room light is a light that falls on the ground, the
// walls, the trees, the furniture and the people, without three.js's own point lights (each of those costs every pixel
// of every material, and hundreds of them would stop a phone):
//   - one list of lights (position, colour x intensity, radius, kind, direction, limits) in a float texture;
//   - a grid over the map (2-square cells), each cell listing the (up to 16) lights that reach it, in a second texture;
//   - every lit material (ground, buildings, plants, lamps, ground pieces) adds, per pixel, the lights of its cell: a
//     smooth windowed inverse-square falloff, the angle to the surface (softened), each kind's shape (a street lamp's
//     light mostly downwards, a window's out of the window, a room light only in its room and storey), a little sheen;
//   - lit windows' glass glows from the same window light, so a lit room, its glowing window and the light it throws
//     on the pavement always match; unlit rooms stay dark;
//   - the people (flat pictures, unlit) are tinted by the night and the lights they stand in.
// Lights are only on at dusk and night (no cost by day); room lights are only listed for buildings near the camera; the
// grid is rebuilt only when the camera has moved on (a few times a second at most).
import * as THREE from 'three';

// colour temperatures (linear-ish RGB): warm homes and old lamps, neutral shops, cool modern
export const KELVIN = { 2700: [1.0, 0.68, 0.40], 3000: [1.0, 0.75, 0.50], 3500: [1.0, 0.82, 0.62], 4000: [1.0, 0.88, 0.74], 5000: [0.96, 0.95, 0.92] };
// the lamp types (by the game library's id): the light's height on the lamp, reach (squares), strength, colour
export const LAMP_TYPES = {
  crooklamp:        { h: 0.93, r: 8.5, i: 2.4, k: 3000 },     // the road's Crook & Lantern
  lampswanarclamp:  { h: 0.95, r: 8.5, i: 2.4, k: 3000 },     // the seafront's Swan Arc
  lamplandmarkcand: { h: 0.92, r: 9.5, i: 2.8, k: 3000 },     // the square's Landmark Candelabra
  lamppathglowlamp: { h: 0.85, r: 3.2, i: 0.8, k: 2700 },     // garden path lamps
  lamptwincrownlam: { h: 0.93, r: 9.0, i: 1.6, k: 3000 }, lampvillagespire: { h: 0.93, r: 9.0, i: 1.6, k: 2700 },
  lampbrackethangl: { h: 0.9, r: 7.0, i: 1.2, k: 2700 }, lampgrandglobela: { h: 0.93, r: 9.0, i: 1.6, k: 3500 }, lampscrollbracke: { h: 0.9, r: 7.0, i: 1.2, k: 2700 },
};
// one texture for both (a phone has 16 texture units, and the ground's material already uses 15): the lights in the
// first DROWS rows (4 texels each), the grid in the rows after it (PER / 4 texels per cell)
const CAP = 8, ROOM_CAP = 4, MERGE = 2.2;          // (release 83 perf) lights kept a cell; of them room lights
const MAXL = 4096, TW = 1024, CELL = 2, PER = 12, DROWS = (MAXL * 4) / TW, GROWS = 160;

// ------------------------------------------------------------------ the shader parts (shared by every lit material)
export const LL_PARS = `
#define LL_ON 1
uniform highp sampler2D tLLData; uniform vec4 uLLGrid; uniform float uLLRows; uniform float uLLOn;
uniform vec4 uOccA, uOccB; uniform float uOccFloor, uOccFurn;          // (release 83) the see-through tube: camera (xyz, on), the player's chest (xyz, margin), their floor
varying vec3 vLLPos;
vec3 llWin = vec3(0.0);
vec4 llT(int i) { return texelFetch(tLLData, ivec2(i % ${TW}, i / ${TW}), 0); }
// the local lights at P (world), normal N, towards the eye V; spec: the sheen; llWin: the glow for a window's glass
vec3 llShade(vec3 P, vec3 N, vec3 V, float rough, inout vec3 spec) {
  vec3 dif = vec3(0.0);
  ivec2 c = ivec2(floor((P.xz - uLLGrid.xy) * uLLGrid.z));
  if (c.x < 0 || c.y < 0 || c.x >= int(uLLGrid.w) || c.y >= int(uLLRows)) return dif;
  float shin = mix(6.0, 90.0, clamp(1.0 - rough, 0.0, 1.0)), sk = (1.0 - rough) * 0.5;
  for (int k = 0; k < ${PER / 4}; k++) {
    vec4 ids = texelFetch(tLLData, ivec2(c.x * ${PER / 4} + k, ${DROWS} + c.y), 0);
    for (int j = 0; j < 4; j++) {
      float fi = j == 0 ? ids.x : j == 1 ? ids.y : j == 2 ? ids.z : ids.w; if (fi < 0.0) return dif;
      int i = int(fi) * 4;
      vec4 a = llT(i);
      vec3 L = a.xyz - P; float d = length(L); if (d >= a.w) continue;          // (out of reach: no more reads)
      vec4 b = llT(i + 1);
      vec3 l = L / max(d, 1e-4);
      float x = d / a.w, wnd = clamp(1.0 - x * x * x * x, 0.0, 1.0), att = wnd * wnd / (1.0 + d * d * 0.55);   // windowed inverse square
      if (b.w > 2.5) { vec4 bx = llT(i + 3); if (P.y < b.w - 1000.0 || P.y > a.y + 0.35 || P.x < bx.x || P.x > bx.y || P.z < bx.z || P.z > bx.w) continue; }   // a room light: its storey, its building
      else if (b.w > 0.5) {
        vec4 c2 = llT(i + 2);
        if (b.w < 1.5) att *= 0.4 + 0.6 * smoothstep(-0.25, 0.8, dot(-l, c2.xyz));                          // a lamp: mostly down, some to the sides (trees, walls)
        else if (b.w < 2.5) {                                                                                  // a window: light outwards; its own glass glows evenly
          att *= smoothstep(-0.2, 0.55, dot(-l, c2.xyz));
          // the glass in this window's own plane only (not a glass balcony in front of it); brighter towards the top (the room's
          // ceiling light), softer towards the edges: a lit room seen from outside, not a flat cream panel
          vec3 nh = normalize(vec3(c2.x, 0.0, c2.z) + 1e-5); float along = dot(P - a.xyz, nh);
          if (along > -0.55 && along < 0.05) {
            float up = clamp((P.y - a.y) / max(c2.w, 0.1) * 0.6 + 0.5, 0.0, 1.0);
            llWin = max(llWin, b.rgb / max(max(b.r, b.g), max(b.b, 1e-3)) * (1.0 - smoothstep(c2.w * 0.35, c2.w * 1.05, d)) * mix(0.5, 1.0, up));
          }
        }
      }
      float nl = dot(N, l), ndl = max(nl, 0.0) * 0.8 + 0.2 * clamp((nl + 0.6) / 1.6, 0.0, 1.0);                 // softened: no hard terminator
      dif += b.rgb * att * ndl;
      spec += b.rgb * att * pow(max(dot(N, normalize(l + V)), 0.0), shin) * sk;
    }
  }
  return dif;
}
`;
const LL_VERT = `
  { vec4 llw = vec4(transformed, 1.0);
    #ifdef USE_INSTANCING
      llw = instanceMatrix * llw;
    #endif
    #ifdef USE_BATCHING
      llw = batchingMatrix * llw;
    #endif
    vLLPos = (modelMatrix * llw).xyz; }`;
// (release 83, the owner's rule: the camera never moves on its own, so whatever stands between it and the player - a
// wall, a house, a tree, a lamp - turns see-through instead): a tube from the camera to the player's chest, narrow at the
// camera and wide at the player; inside it, and in front of the player, surfaces dissolve (a dither, soft at the edge).
// The floor the player stands on and anything below it stay; the ground and the water never take part.
const OCC_FRAG = `
#ifdef LL_OCC
  float oFl = uOccFloor;
  #ifdef HS_PART
    if (vPart > 1.5) oFl += uOccFurn;          // a building's furniture: only above table height (no hole cut into a table)
  #endif
  if (uOccA.w > 0.5 && vLLPos.y > oFl) {
    vec3 oS = uOccB.xyz - uOccA.xyz; float oL2 = dot(oS, oS);
    if (oL2 > 0.01) {
      float oT = clamp(dot(vLLPos - uOccA.xyz, oS) / oL2, 0.0, 1.0);
      if (oT * sqrt(oL2) < sqrt(oL2) - uOccB.w) {
        // (the owner, 3 Dec 2026: "completely see through not just partially") a clean opening: nothing drawn inside it
        float oR = mix(0.42, 0.85, oT), oD = length(vLLPos - (uOccA.xyz + oS * oT));
        if (oD < oR) discard;
      }
    }
  }
#endif
`;
const LL_FRAG = `
  { vec3 llN = normalize(inverseTransformDirection(normal, viewMatrix)), llV = normalize(cameraPosition - vLLPos), llS = vec3(0.0);
    #ifdef STANDARD
      float llR = roughnessFactor;
    #else
      float llR = 0.92;
    #endif
    if (uLLOn > 0.005) { vec3 llD = llShade(vLLPos, llN, llV, llR, llS);
      reflectedLight.directDiffuse += llD * diffuseColor.rgb * uLLOn; reflectedLight.directSpecular += llS * uLLOn; llWin *= uLLOn; } }`;

export function createLights({ W, M }) {
  const data = new Float32Array(TW * (DROWS + GROWS) * 4);
  const tData = new THREE.DataTexture(data, TW, DROWS + GROWS, THREE.RGBAFormat, THREE.FloatType);
  tData.minFilter = tData.magFilter = THREE.NearestFilter; tData.needsUpdate = true;
  const U = { tLLData: { value: tData }, uLLGrid: { value: new THREE.Vector4(0, 0, 1 / CELL, 1) }, uLLRows: { value: 1 }, uLLOn: { value: 0 },
    uOccA: { value: new THREE.Vector4(0, 0, 0, 0) }, uOccB: { value: new THREE.Vector4(0, 0, 0, 0.4) }, uOccFloor: { value: -1e9 }, uOccFurn: { value: 0.58 } };

  // ---------------------------------------------------------------- the lights of the world
  const toMap = (h, lx, ly) => { const X = lx * M, Z = -ly * M, c = Math.cos(h.rot), s = Math.sin(h.rot); return [h.x + X * c + Z * s, h.y - X * s + Z * c]; };
  const hash = (n) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
  const col = (k, i, v = 1) => KELVIN[k].map((c) => c * i * v);
  const fixed = [], rooms = [];          // always listed; listed for buildings near the camera
  function build() {
    fixed.length = 0; rooms.length = 0;
    // street, square, seafront and garden lamps
    for (const o of W.things || []) {
      const T = o.t && LAMP_TYPES[o.t.id]; if (!T || o.t.kind !== 'prop') continue;
      const g = W.terrainAt(o.x, o.y), size = o.t.size || 2;
      fixed.push({ x: o.x, y: g + size * T.h, z: o.y, r: T.r, c: col(T.k, T.i), kind: 1, d: [0, -1, 0], lamp: true });
    }
    let n = 0;
    for (const h of W.houses || []) {
      const plan = h.plan, info = plan.info || {}, shop = !!info.shop, modern = /Modern|Hotel/.test(h.id);
      const bx = h.box || [h.x - 6, h.x + 6, h.y - 6, h.y + 6], levels = (info.levels || []).map((l) => h.base + l * M);
      const storeyOf = (z) => { let s = 0; for (let k = 0; k < levels.length; k++) if (z >= levels[k] - 0.05) s = k; return s; };
      // the lanterns by the doors (outside) and the room lights (inside: their storey, their building)
      for (const [lx, ly, lz, kind] of plan.lights || []) {
        const [x, z] = toMap(h, lx, ly), y = h.base + lz * M;
        if (kind === 'lantern') { fixed.push({ x, y, z, r: 3.6, c: col(2700, 0.75), kind: 0 }); continue; }
        const c = col(shop ? 3500 : modern ? 4000 : 2700, shop ? 1.15 : 0.95, 0.85 + 0.3 * hash(++n));
        // (release 83 perf) lamps of one room within MERGE squares of each other become one light: their summed strength
        // at their middle (a row of three pendants over a counter costs one light, not three)
        // (the full strength is kept - the first try kept 80% and capped the reach, and a café of pendants went dim - and
        // the reach grows with the group's spread, so the far lamp's corner is still lit)
        const m = rooms.find((q) => q.h === h && Math.abs(q.y - y) < 0.6 && Math.hypot(q.x - x, q.z - z) < MERGE);
        if (m) { const w = m.n / (m.n + 1); m.x = m.x * w + x * (1 - w); m.z = m.z * w + z * (1 - w); m.c = m.c.map((v, k) => v + c[k]); m.spread = Math.max(m.spread, Math.hypot(m.x - x, m.z - z)); m.r = Math.min(6.5, 4.4 + m.spread); m.n++; continue; }
        rooms.push({ h, x, y, z, r: 4.4, c, kind: 3, d: [0, 0, 0, y - 2.75 * M], box: bx, n: 1, spread: 0 });
      }
      // the windows: lit or not by the room behind (shops always; homes most; a hotel's rooms often dark), their spill
      // light just outside, its strength and reach by the window's size, warm homes and neutral shops and modern blocks
      for (const [lx, ly, z0, z1, w, nx, ny, wk] of plan.windows || []) {
        n++;
        const ground = storeyOf(h.base + z0 * M) === 0, storefront = shop && ground;
        const pLit = storefront ? 1.0 : wk === 'door' ? 0.9 : /Hotel/.test(h.id) ? 0.55 : 0.72;
        if (hash(n * 3.1 + h.x) > pLit) continue;
        const area = Math.max(0.3, w * (z1 - z0)), [cx, cz] = toMap(h, lx, ly), [ox, oz] = toMap(h, lx + nx * 0.3, ly + ny * 0.3);
        const dx = ox - cx, dz = oz - cz, dl = Math.hypot(dx, dz) || 1;
        const k = storefront ? (modern ? 4000 : 3500) : modern ? 4000 : 2700;
        const inten = (storefront ? 0.55 : 0.32) * Math.sqrt(area) * (0.75 + 0.5 * hash(n * 7.7));
        fixed.push({ x: cx + (dx / dl) * 0.22, y: h.base + ((z0 + z1) / 2) * M, z: cz + (dz / dl) * 0.22, r: Math.min(7.5, 1.6 + 1.25 * Math.sqrt(area)), c: col(k, inten), kind: 2, d: [dx / dl, -0.45, dz / dl], e: 0.5 * Math.hypot(w, z1 - z0) * M + 0.24, win: true });
      }
    }
  }
  // ---------------------------------------------------------------- the grid: the lights that reach each 2-square cell
  let listed = [], gx0 = 0, gz0 = 0, cols = 1, rows = 1, lastKey = '';
  function upload(cam, near) {
    listed = fixed.concat(rooms.filter((l) => near.has(l.h)));
    if (listed.length > MAXL) listed.length = MAXL;
    let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
    listed.forEach((l, i) => {
      const o = i * 16; data[o] = l.x; data[o + 1] = l.y; data[o + 2] = l.z; data[o + 3] = l.r;
      data[o + 4] = l.c[0]; data[o + 5] = l.c[1]; data[o + 6] = l.c[2]; data[o + 7] = l.kind === 3 ? 1000 + l.d[3] : l.kind;
      const d = l.d || [0, -1, 0]; const dn = Math.hypot(d[0], d[1], d[2]) || 1;
      data[o + 8] = d[0] / dn; data[o + 9] = d[1] / dn; data[o + 10] = d[2] / dn; data[o + 11] = l.kind === 3 ? l.d[3] : l.e || 0;      // (a room light: its storey's floor; a window: its glass's reach)
      if (l.box) { data[o + 12] = l.box[0]; data[o + 13] = l.box[1]; data[o + 14] = l.box[2]; data[o + 15] = l.box[3]; }
      x0 = Math.min(x0, l.x - l.r); x1 = Math.max(x1, l.x + l.r); z0 = Math.min(z0, l.z - l.r); z1 = Math.max(z1, l.z + l.r);
    });
    gx0 = Math.floor(x0 / CELL) * CELL; gz0 = Math.floor(z0 / CELL) * CELL;
    cols = Math.max(1, Math.min(TW / (PER / 4), Math.ceil((x1 - gx0) / CELL))); rows = Math.max(1, Math.min(GROWS, Math.ceil((z1 - gz0) / CELL)));
    const cells = Array.from({ length: cols * rows }, () => []);
    // (release 83 perf, and right besides) a cell wholly inside a building gets only that building's own room lights: a
    // street lamp, a lantern or a neighbour's window doesn't light a room through its walls (no shadows: they would have)
    const owner = new Array(cols * rows).fill(null);
    for (const h of W.houses || []) {
      if (!h.box) continue; const b0 = h.box[0] + 0.5, b1 = h.box[1] - 0.5, b2 = h.box[2] + 0.5, b3 = h.box[3] - 0.5;
      for (let cx = Math.max(0, Math.ceil((b0 - gx0) / CELL)); cx < Math.min(cols, Math.floor((b1 - gx0) / CELL)); cx++)
        for (let cz = Math.max(0, Math.ceil((b2 - gz0) / CELL)); cz < Math.min(rows, Math.floor((b3 - gz0) / CELL)); cz++) owner[cz * cols + cx] = h;
    }
    listed.forEach((l, i) => {
      const peak = Math.max(...l.c);
      for (let cx = Math.floor((l.x - l.r - gx0) / CELL); cx <= Math.floor((l.x + l.r - gx0) / CELL); cx++) for (let cz = Math.floor((l.z - l.r - gz0) / CELL); cz <= Math.floor((l.z + l.r - gz0) / CELL); cz++) {
        if (cx < 0 || cz < 0 || cx >= cols || cz >= rows) continue;
        const own = owner[cz * cols + cx]; if (own && !(l.kind === 3 && l.h === own)) continue;
        const px = Math.max(gx0 + cx * CELL, Math.min(l.x, gx0 + (cx + 1) * CELL)), pz = Math.max(gz0 + cz * CELL, Math.min(l.z, gz0 + (cz + 1) * CELL));
        const dd = Math.hypot(px - l.x, pz - l.z); if (dd > l.r) continue;
        // (release 83 perf) a room light only in the cells over its own building (elsewhere the shader rejects it anyway);
        // a window's light only in the cells in front of the window
        if (l.kind === 3 && (gx0 + (cx + 1) * CELL < l.box[0] || gx0 + cx * CELL > l.box[1] || gz0 + (cz + 1) * CELL < l.box[2] || gz0 + cz * CELL > l.box[3])) continue;
        if (l.kind === 2 && ((gx0 + (cx + 0.5) * CELL - l.x) * l.d[0] + (gz0 + (cz + 0.5) * CELL - l.z) * l.d[2]) < -CELL * 0.75) continue;
        cells[cz * cols + cx].push([peak * (1 - dd / l.r) * (l.kind === 3 ? 1.3 : 1), i, l.kind === 3]);      // the strongest win a full cell
      }
    });
    data.fill(-1, TW * DROWS * 4);
    cells.forEach((list, ci) => {
      list.sort((a, b) => b[0] - a[0]); const cx = ci % cols, cz = Math.floor(ci / cols);
      // (release 83 perf) at most CAP lights a cell, of them at most ROOM_CAP room lights (a room's own lamps are the
      // nearest; the next rooms' are behind walls)
      let nr = 0; const keep = [];
      for (const e of list) { if (keep.length >= CAP) break; if (e[2] && ++nr > ROOM_CAP) continue; keep.push(e); }
      cells[ci] = keep;
      for (let k = 0; k < keep.length; k++) data[((DROWS + cz) * TW + cx * (PER / 4)) * 4 + k] = keep[k][1];
    });
    tData.needsUpdate = true;
    U.uLLGrid.value.set(gx0, gz0, 1 / CELL, cols); U.uLLRows.value = rows;
    gridCells = { cells, cols, rows };
  }
  let gridCells = null, acc = 1;
  // ---------------------------------------------------------------- every frame
  // (release 86) the see-through tube is removed: uOccA.w stays 0, so the shader code never cuts anything
  function occlude() { U.uOccA.value.w = 0; }
  function update(dt, camPos, P, night) {
    U.uLLOn.value = Math.max(0, Math.min(1, night / 0.35));          // on from early dusk (as real street lamps switch on), full by night
    acc += dt; if (acc < 0.25) return; acc = 0;
    if (!fixed.length && !rooms.length) build();
    // room lights only for buildings near the camera or the player (they're drawn only near; the grid stays light)
    const near = new Set((W.houses || []).filter((h) => Math.hypot(h.x - camPos.x, h.y - camPos.z) < 26 || Math.hypot(h.x - P.x, h.y - P.y) < 20));
    const key = [...near].map((h) => h.id + h.x).join('|');
    if (key !== lastKey) { lastKey = key; upload(camPos, near); }
  }
  // the light at a point, on the CPU (for the people's tint)
  function sample(x, y, z) {
    if (!gridCells || U.uLLOn.value < 0.005) return 0;
    const cx = Math.floor((x - gx0) / CELL), cz = Math.floor((z - gz0) / CELL); if (cx < 0 || cz < 0 || cx >= gridCells.cols || cz >= gridCells.rows) return 0;
    let s = 0;
    for (const [, i] of gridCells.cells[cz * gridCells.cols + cx].slice(0, PER)) {
      const l = listed[i], d = Math.hypot(l.x - x, l.y - y, l.z - z); if (d >= l.r) continue;
      if (l.kind === 3 && (y < l.d[3] || y > l.y + 0.35 || x < l.box[0] || x > l.box[1] || z < l.box[2] || z > l.box[3])) continue;
      const q = d / l.r, w = Math.max(0, 1 - q * q * q * q); s += (l.c[0] + l.c[1] + l.c[2]) / 3 * w * w / (1 + d * d * 0.55);
    }
    return s * U.uLLOn.value;
  }
  // ---------------------------------------------------------------- a material made to receive the lights
  function patch(m, glass) {
    if (!m || m.userData.ll || !(m.isMeshStandardMaterial || m.isMeshLambertMaterial)) return false;
    m.userData.ll = true;
    const prev = m.onBeforeCompile, key = m.customProgramCacheKey;
    m.onBeforeCompile = (sh, r) => {
      if (prev) prev.call(m, sh, r);
      Object.assign(sh.uniforms, U);
      sh.vertexShader = 'varying vec3 vLLPos;\n' + sh.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n' + LL_VERT);
      sh.fragmentShader = (m.userData.noOcc ? '' : '#define LL_OCC 1\n') + LL_PARS + sh.fragmentShader.replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\n' + OCC_FRAG).replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n' + LL_FRAG + (glass || m.userData.llGlass ? '\n  totalEmissiveRadiance += llWin * mix(0.38, 0.72, smoothstep(8.0, 20.0, length(cameraPosition - vLLPos)));' : ''));   // (near: a soft glow and the lit room seen through; far: the full glow)
    };
    m.customProgramCacheKey = () => (key ? key.call(m) : '') + '|ll' + (glass || m.userData.llGlass ? 'g' : '') + (m.userData.noOcc ? 'n' : 'o');
    m.needsUpdate = true; return true;
  }
  function patchScene(root) {
    let n = 0;
    root.traverse((o) => { if (o.material) for (const m of [].concat(o.material)) if (patch(m)) n++; });
    return n;
  }
  return { U, update, occlude, sample, patch, patchScene, stats: () => ({ lights: fixed.length + rooms.length, listed: listed.length, lamps: fixed.filter((l) => l.lamp).length, windows: fixed.filter((l) => l.win).length, rooms: rooms.length, grid: [cols, rows], on: +U.uLLOn.value.toFixed(2) }), rebuild: () => { fixed.length = 0; rooms.length = 0; lastKey = ''; acc = 1; } };
}
