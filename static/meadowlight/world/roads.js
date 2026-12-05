// MEADOWLIGHT — roads, pathways, sidewalks, bridges and the plaza (Tutorial Part 2.3). Every road is a smooth curve
// (world/splines.js) that follows its own height profile (world/terrain.js flattens the ground under it), built as a
// ribbon with a proper cross-section: asphalt roads get kerbs, paved sidewalks and dashed centre lines; cobble, brick,
// granite and stone paths are paved; dirt and garden paths sink softly into the ground; wooden paths are planked.
// Where a road crosses water it becomes a bridge (stone piers or wooden posts, railings); the boardwalk and the pier are
// decks on posts all the way. Parts are merged per 64 m cell: few draw calls, culled with the camera.
import * as THREE from 'three';
import { ROAD, WOOD, WALL, GROUND, hexToLin, mixHex } from '../core/palette.js';
import { rbox, softCyl, tube, lathe, finish, merge, place } from '../core/geom.js';
import { mlMat, TEX } from '../core/materials.js';
import { simplex2, rng } from '../core/noise.js';
import { PLAZA } from './layout.js';
import { roadCurves, curves, heightAt, waterLevelAt, T } from './terrain.js';

const SURF = {
  asphalt: { col: ROAD.asphalt, tex: TEX.granite, lift: 0.04 }, cobble: { col: ROAD.cobble, tex: TEX.cobble, lift: 0.05 },
  brick: { col: ROAD.brick, tex: TEX.brick, lift: 0.05 }, granite: { col: ROAD.granite, tex: TEX.granite, lift: 0.05 },
  stone: { col: ROAD.stoneWalk, tex: TEX.stone, lift: 0.05 }, dirt: { col: ROAD.dirt, tex: -1, lift: 0.03, soft: true },
  wood: { col: ROAD.wood, tex: TEX.planks, lift: 0.08 }, garden: { col: ROAD.garden, tex: TEX.stone, lift: 0.04, soft: true },
};
const CELL = 64;

// a ribbon over samples i0..i1 of a road: cross-section offsets `us` (metres from the centre, left to right) with
// heights `ys` (added to the road profile); u across, v along (metres) for the detail atlas
function ribbon(rc, i0, i1, us, ys, colorFn, tex) {
  const P = rc.pts, pos = [], uv = [], col = [], idx = [], n = us.length;
  for (let i = i0; i <= i1; i++) {
    const q = P[i], nx = -q.dz, nz = q.dx, h = rc.h[i];
    for (let k = 0; k < n; k++) {
      const x = q.x + nx * us[k], z = q.z + nz * us[k];
      const y = (rc.bridge[i] ? h : Math.max(h, 0)) + ys[k](x, z, i);
      pos.push(x, y, z); uv.push(us[k], q.s); const c = colorFn(us[k], q.s, x, z); col.push(c[0], c[1], c[2]);
    }
    if (i > i0) for (let k = 0; k < n - 1; k++) { const a = (i - i0 - 1) * n + k, b = a + 1, d = a + n, e = d + 1; idx.push(a, b, d, b, e, d); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx); g.computeVertexNormals();
  const gg = g.toNonIndexed(), cc = new Float32Array(gg.attributes.position.count * 3);
  // colours per vertex follow the index order
  const ci = g.index.array; for (let k = 0; k < ci.length; k++) { cc[k * 3] = col[ci[k] * 3]; cc[k * 3 + 1] = col[ci[k] * 3 + 1]; cc[k * 3 + 2] = col[ci[k] * 3 + 2]; }
  gg.setAttribute('color', new THREE.BufferAttribute(cc, 3));
  gg.setAttribute('aTex', new THREE.BufferAttribute(new Float32Array(gg.attributes.position.count).fill(tex), 1));
  gg.setAttribute('aEmit', new THREE.BufferAttribute(new Float32Array(gg.attributes.position.count), 1));
  return gg;
}
// is this point on another road's carriageway (so sidewalks and kerbs stop at junctions)?
function onOtherRoad(rc, x, z, pad = 0.6) {
  for (const n of curves.near(x, z, 12)) if (n.data.kind === 'road' && n.data.rc !== rc && n.d < n.data.road.width / 2 + pad) return true;
  return false;
}

export function buildRoads(scene) {
  const cells = new Map(), add = (x, z, g) => { if (!g) return; const k = `${Math.floor(x / CELL)}_${Math.floor(z / CELL)}`; let l = cells.get(k); if (!l) cells.set(k, (l = [])); l.push(g); };
  const lights = [];
  roadCurves.forEach((rc, ri) => {
    const road = rc.road, S = SURF[road.type], half = road.width / 2, P = rc.pts, prio = 0.004 * (roadCurves.length - ri) / roadCurves.length;
    const base = hexToLin(S.col), edgeCol = hexToLin(mixHex(S.col, GROUND.soil, 0.45));
    const step = 24;
    for (let i0 = 0; i0 < P.length - 1; i0 += step) {
      const i1 = Math.min(P.length - 1, i0 + step), mid = P[Math.floor((i0 + i1) / 2)];
      const bridgeSeg = rc.bridge.slice(i0, i1 + 1).some(Boolean);
      // the surface
      let us, ys;
      if (S.soft && !road.bridgeAll) {      // dirt / garden: soft edges that sink into the ground, wobbly outline
        us = [-half - 0.5, -half, -half * 0.5, 0, half * 0.5, half, half + 0.5];
        ys = us.map((u) => (x, z, i) => (Math.abs(u) > half ? -0.04 : S.lift + prio) + (rc.bridge[i] ? 0.3 : 0));
      } else {
        us = [-half, -half * 0.5, 0, half * 0.5, half]; ys = us.map(() => (x, z, i) => S.lift + prio + (rc.bridge[i] ? 0.3 : 0));
      }
      const colorFn = (u, s, x, z) => {
        const n = simplex2(x * 0.15, z * 0.15) * 0.05; let c = base;
        if (S.soft && Math.abs(u) > half - 0.01) c = edgeCol;
        return [c[0] * (1 + n), c[1] * (1 + n), c[2] * (1 + n)];
      };
      // the plaza is for people: roads stop at its edge
      const inPlaza = (i) => Math.hypot(P[i].x - PLAZA.x, P[i].z - PLAZA.z) < PLAZA.r - 0.4;
      for (let a = i0; a < i1;) { while (a < i1 && inPlaza(a)) a++; let b = a; while (b < i1 && !inPlaza(b + 1)) b++; if (b > a) add(mid.x, mid.z, ribbon(rc, a, b, us, ys, colorFn, S.tex)); a = b + 1; }
      // asphalt: kerbs, sidewalks, the dashed centre line
      if (road.type === 'asphalt' && road.sidewalk === 'sidewalk') {
        for (const side of [-1, 1]) {
          const kerbU = [half, half + 0.18].map((u) => u * side).sort((a, b) => a - b), walkU = [half + 0.18, half + 1.2, half + 2.2].map((u) => u * side).sort((a, b) => a - b);
          const skip = (i) => rc.bridge[i] || Math.hypot(P[i].x - PLAZA.x, P[i].z - PLAZA.z) < PLAZA.r + 1.5 || onOtherRoad(rc, P[i].x + -P[i].dz * side * (half + 1), P[i].z + P[i].dx * side * (half + 1));
          let a = i0;
          while (a < i1) {
            while (a < i1 && skip(a)) a++; let b = a; while (b < i1 && !skip(b + 1)) b++;
            if (b > a) {
              add(mid.x, mid.z, ribbon(rc, a, b, kerbU, kerbU.map(() => () => 0.15 + prio), () => hexToLin(ROAD.kerb), TEX.stone));
              add(mid.x, mid.z, ribbon(rc, a, b, [kerbU[0], kerbU[0]], [() => S.lift, () => 0.15], () => hexToLin(ROAD.kerb), TEX.stone));
              add(mid.x, mid.z, ribbon(rc, a, b, walkU, walkU.map(() => () => 0.15 + prio), (u, s, x, z) => { const c = hexToLin(ROAD.sidewalk), n = simplex2(x * 0.3, z * 0.3) * 0.04; return [c[0] * (1 + n), c[1] * (1 + n), c[2] * (1 + n)]; }, TEX.tile));
            }
            a = b + 1;
          }
        }
        if (road.width >= 6) {        // dashed centre line: 3 m dash, 3 m gap
          for (let i = i0; i < i1; i++) { const s = P[i].s % 6; if (s < 3 && Math.hypot(P[i].x - PLAZA.x, P[i].z - PLAZA.z) > PLAZA.r + 1 && !onOtherRoad(rc, P[i].x, P[i].z, 0.2)) add(mid.x, mid.z, ribbon(rc, i, i + 1, [-0.08, 0.08], [() => S.lift + prio + 0.006, () => S.lift + prio + 0.006], () => hexToLin(ROAD.asphaltLine), -1)); }
        }
      }
      // bridges: a deck, railings and supports where the road crosses water (and the whole length for decks)
      if (bridgeSeg) {
        const wood = road.type === 'wood' || road.type === 'dirt' || road.type === 'garden';
        const parts = [];
        for (let i = i0; i <= i1; i++) {
          if (!rc.bridge[i]) continue;
          const q = P[i], h = rc.h[i] + (road.bridgeAll ? 0 : 0.3), nx = -q.dz, nz = q.dx, yaw = Math.atan2(q.dx, q.dz);
          // railings: posts every 2 m, a rail between
          if (i % 2 === 0) for (const side of [-1, 1]) {
            const x = q.x + nx * (half + 0.15) * side, z = q.z + nz * (half + 0.15) * side;
            parts.push(place(finish(wood ? softCyl(0.07, 1.0, 8) : rbox(0.22, 0.95, 0.22, 0.04), wood ? WOOD.oak : WALL.stone, { tex: wood ? TEX.wood : TEX.stone }), { x, y: h + S.lift, z }));
          }
          if (i < i1 && rc.bridge[i + 1]) for (const side of [-1, 1]) {
            const a = P[i], b = P[i + 1], x0 = a.x + -a.dz * (half + 0.15) * side, z0 = a.z + a.dx * (half + 0.15) * side, x1 = b.x + -b.dz * (half + 0.15) * side, z1 = b.z + b.dx * (half + 0.15) * side;
            const y0 = rc.h[i] + (road.bridgeAll ? 0 : 0.3) + S.lift + 0.95, y1 = rc.h[i + 1] + (road.bridgeAll ? 0 : 0.3) + S.lift + 0.95;
            parts.push(finish(tube([[x0, y0, z0], [x1, y1, z1]], wood ? 0.05 : 0.09, 6, { cap: false }), wood ? WOOD.oak : WALL.stone, { tex: wood ? TEX.wood : TEX.stone }));
          }
          // supports: posts (wood) every 3 m or piers (stone) every 9 m, down to the ground or the bed
          const every = wood ? 3 : 9;
          if (Math.round(q.s) % every === 0 && (i === 0 || Math.round(P[i - 1].s) % every !== 0)) {
            const g = heightAt(q.x, q.z), len = h - g + 0.3;
            if (len > 0.4) for (const side of wood ? [-1, 1] : [0]) {
              const x = q.x + nx * (half - 0.3) * side, z = q.z + nz * (half - 0.3) * side;
              parts.push(place(finish(wood ? softCyl(0.12, len, 8) : rbox(1.4, len, road.width * 0.7, 0.12), wood ? WOOD.walnut : WALL.stone, { tex: wood ? TEX.wood : TEX.stone, ao: { y0: 0, y1: len, min: 0.65 } }), { x, y: g - 0.3, z, ry: yaw }));
            }
          }
        }
        // the deck's thickness (an underside band)
        const under = ribbon(rc, i0, i1, [-half - 0.2, half + 0.2], [(x, z, i) => (rc.bridge[i] ? -0.25 : -2), (x, z, i) => (rc.bridge[i] ? -0.25 : -2)], () => hexToLin(wood ? WOOD.walnut : WALL.stone), wood ? TEX.wood : TEX.stone);
        const flipped = under; { const p = flipped.attributes.position; for (let k = 0; k < p.count; k += 3) { const ax = p.getX(k + 1), ay = p.getY(k + 1), az = p.getZ(k + 1); p.setXYZ(k + 1, p.getX(k + 2), p.getY(k + 2), p.getZ(k + 2)); p.setXYZ(k + 2, ax, ay, az); } flipped.computeVertexNormals(); }
        parts.push(under);
        for (const side of [-1, 1]) parts.push(ribbon(rc, i0, i1, side < 0 ? [-half - 0.2, -half - 0.2] : [half + 0.2, half + 0.2], [(x, z, i) => (rc.bridge[i] ? -0.25 : -2), () => S.lift], () => hexToLin(wood ? WOOD.oak : WALL.stone), wood ? TEX.wood : TEX.stone));
        for (const p of parts) add(mid.x, mid.z, p);
      }
    }
  });
  // the plaza: granite rings round the fountain, a soft kerb at its edge
  {
    const y = T.plotH.plaza, rings = [], cols = [ROAD.granite, mixHex(ROAD.granite, ROAD.cobble, 0.5), ROAD.cobble, ROAD.granite];
    let r0 = 4.4;
    for (let k = 0; r0 < PLAZA.r; k++) {
      const r1 = Math.min(PLAZA.r, r0 + (k % 2 ? 1.2 : 4.5));
      const g = new THREE.RingGeometry(r0, r1, 72, 1); g.rotateX(-Math.PI / 2);
      rings.push(place(finish(g, cols[k % cols.length], { tex: k % 2 ? TEX.cobble : TEX.granite }), { x: PLAZA.x, y: y + 0.07, z: PLAZA.z }));
      r0 = r1;
    }
    rings.push(place(finish(lathe([[PLAZA.r + 0.35, 0.0], [PLAZA.r + 0.25, 0.09], [PLAZA.r, 0.09], [PLAZA.r - 0.05, 0.07]], 72), ROAD.kerb, { tex: TEX.stone }), { x: PLAZA.x, y: y + 0.0, z: PLAZA.z }));
    for (const g of rings) add(PLAZA.x, PLAZA.z, g);
  }
  const group = new THREE.Group(); group.name = 'roads';
  const mat = mlMat();
  for (const [, parts] of cells) { const g = merge(parts); if (!g) continue; const m = new THREE.Mesh(g, mat); m.receiveShadow = true; m.matrixAutoUpdate = false; group.add(m); }
  scene.add(group);
  return { group };
}
// the surface a point is on: the road's type and height (for walking and footsteps), or null
export function roadAt(x, z) {
  for (const n of curves.near(x, z, 8)) {
    if (n.data.kind !== 'road') continue;
    const rc = n.data.rc, road = rc.road, half = road.width / 2;
    const h = rc.h[n.i] + (rc.h[Math.min(rc.h.length - 1, n.i + 1)] - rc.h[n.i]) * n.t;
    const br = rc.bridge[n.i] && rc.bridge[Math.min(rc.bridge.length - 1, n.i + 1)];
    if (n.d < half + 0.15) return { type: road.type, y: h + (br && !road.bridgeAll ? 0.3 : 0) + SURF[road.type].lift, bridge: br, road };
    if (road.sidewalk === 'sidewalk' && n.d < half + 2.2 && !br) return { type: 'sidewalk', y: h + 0.15, bridge: false, road };
  }
  return null;
}
