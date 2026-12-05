// MEADOWLIGHT — buildings (Tutorial Part 5.3 - 5.5, 6.1 - 6.4). createBuilding(plot) turns a catalog recipe into a
// finished building: a merged exterior (LOD0 / LOD1), real interiors (walls with thickness, floors, ceilings, a U stair
// core joining the floors, every room furnished), opening doors, collision walls, walkable floors, interaction points
// and light positions. Everything is generated from the plot's seed, so a plot always looks the same.
//
// Local frame: origin at the plot centre on the levelled ground, x right (seen from the street), z towards the street
// (the front door looks +z), y up. World: rotate by plot.facing about y, then move to (plot.x, T.plotH[plot.id], plot.z).
import * as THREE from 'three';
import { merge, place, tris } from '../core/geom.js';
import { mlMat, TEX, U } from '../core/materials.js';
import { WALL, ROOF, TRIM, DOOR, IWALL, FLOOR, LAMP, CREAM, INK, WOOD, FABRIC, METAL, SKY_KEYS, shadeHex, mixHex, hexToLin } from '../core/palette.js';
import { rng, hashStr } from '../core/noise.js';
import * as K from './kit.js';
import { DIM, P, bx, cbox, KC } from './kit.js';
import { TYPES, typeOf, ROOM_FINISH, ROOM_LIGHT, recipeFor, SHOP_OF } from './catalog.js';
import { BY_ID, furnitureGeometry, PAINTINGS } from './furniture.js';
import { T as TERRAIN } from '../world/terrain.js';

const EXT = DIM.ext, INT = DIM.int, LIN = DIM.lining, SLAB = DIM.slab, FIN = 0.03, EPS = 0.02;
const LOD_DIST = 70;
const MATTEX = { plaster: TEX.plaster, siding: TEX.planks, log: TEX.logs, brick: TEX.brick, stone: TEX.stone, glass: -1 };
const FLOORTEX = (key) => (key.startsWith('tile') ? TEX.tile : key.startsWith('carpet') ? TEX.carpet : key === 'stone' ? TEX.granite : TEX.planks);
const SIDE_RY = { s: 0, e: Math.PI / 2, n: Math.PI, w: -Math.PI / 2 };
const col = (v, table) => (!v ? null : v[0] === '#' ? v : table[v] || null);

// ================================================================ the plan: rooms, walls, openings, stairs
function resolvePlan(plot, custom) {
  const key = typeOf(plot), type = TYPES[key]; if (!type) throw new Error('unknown building type ' + plot.type);
  const seed = hashStr(plot.id || key), r = rng(seed);
  const { plan, style } = type.spec(r, plot);
  const mirror = r() < 0.5;
  const W = plan.w, D = plan.d, base = style.base ?? DIM.base;
  // floors
  const floors = []; let y = base;
  plan.floors.forEach((f, i) => { floors.push({ i, y, h: f.h, top: y + f.h, ceil: f.h - SLAB }); y += f.h; });
  const wallTop = y;
  // rooms (mirrored if chosen), with their clear (inside) rectangles
  const mx = (x) => (mirror ? -x : x);
  const rooms = [];
  plan.floors.forEach((f, fi) => f.rooms.forEach((q) => {
    const x0 = Math.min(mx(q.x0), mx(q.x1)), x1 = Math.max(mx(q.x0), mx(q.x1));
    const ext = { w: x0 <= -W / 2 + EPS, e: x1 >= W / 2 - EPS, n: q.z0 <= -D / 2 + EPS, s: q.z1 >= D / 2 - EPS };
    const inset = (isExt) => (isExt ? EXT + LIN : INT / 2);
    const c = { x0: x0 + inset(ext.w), x1: x1 - inset(ext.e), z0: q.z0 + inset(ext.n), z1: q.z1 - inset(ext.s) };
    rooms.push({ id: q.id, kind: q.kind, name: q.name, floor: fi, x0, x1, z0: q.z0, z1: q.z1, ext, c, y: floors[fi].y, h: floors[fi].ceil });
  }));
  const room = (id) => rooms.find((q) => q.id === id);
  // finishes per room (seeded, overridable)
  const fr = rng(seed + 11);
  for (const q of rooms) {
    const f = ROOM_FINISH[q.kind] || ROOM_FINISH.living;
    q.iwallKey = f.wall[Math.floor(fr() * f.wall.length)]; q.floorKey = f.floor[Math.floor(fr() * f.floor.length)];
  }
  if (custom) for (const q of rooms) {
    const iw = custom.iwall && (custom.iwall[q.id] || custom.iwall['*']); if (iw && (IWALL[iw] || iw[0] === '#')) q.iwallKey = iw;
    const fl = custom.floor && (custom.floor[q.id] || custom.floor['*']); if (fl && (FLOOR[fl] || fl[0] === '#')) q.floorKey = fl;
  }
  for (const q of rooms) { q.iwall = col(q.iwallKey, IWALL) || IWALL.cream; q.floorCol = col(q.floorKey, FLOOR) || FLOOR.oak; q.floorTex = q.floorKey[0] === '#' ? TEX.planks : FLOORTEX(q.floorKey); }

  // shared edges between rooms on the same floor
  const edges = [];
  for (let fi = 0; fi < floors.length; fi++) {
    const fr2 = rooms.filter((q) => q.floor === fi);
    for (let i = 0; i < fr2.length; i++) for (let j = 0; j < fr2.length; j++) {
      if (i === j) continue; const A = fr2[i], B = fr2[j];
      if (Math.abs(A.x1 - B.x0) < EPS) { const a0 = Math.max(A.z0, B.z0), a1 = Math.min(A.z1, B.z1); if (a1 - a0 > 0.05) edges.push({ floor: fi, axis: 'z', c: A.x1, a0, a1, A, B, ops: [], merge: false }); }
      if (Math.abs(A.z1 - B.z0) < EPS) { const a0 = Math.max(A.x0, B.x0), a1 = Math.min(A.x1, B.x1); if (a1 - a0 > 0.05) edges.push({ floor: fi, axis: 'x', c: A.z1, a0, a1, A, B, ops: [], merge: false }); }
    }
  }
  // links: doors, openings, entrances
  const idoors = [], entrances = [];
  for (const [a, b, kind, at0] of plan.links) {
    if (a === 'out') { const q = room(b); entrances.push({ room: q, x: mx(at0 ?? 0), w: style.door?.w ?? DIM.doorW, h: style.door?.style === 'double' ? 2.3 : DIM.doorH }); continue; }
    const A = room(a), B = room(b); if (!A || !B) throw new Error('bad link ' + a + '-' + b);
    const e = edges.find((q) => (q.A === A && q.B === B) || (q.A === B && q.B === A)); if (!e) throw new Error('rooms not adjacent ' + a + '-' + b);
    const at = at0 == null ? (e.a0 + e.a1) / 2 : e.axis === 'x' ? mx(at0) : at0;
    if (kind === 'merge') e.merge = true;
    else if (kind === 'open') { const m = A.kind === 'stair' || B.kind === 'stair' ? 0.12 : 0.3; e.ops.push({ s0: e.a0 + m, s1: e.a1 - m, h: Math.min(2.45, floors[e.floor].ceil - 0.25), open: true }); }
    else { const w = 0.9; e.ops.push({ s0: at - w / 2, s1: at + w / 2, h: DIM.doorH, door: true }); idoors.push({ floor: e.floor, axis: e.axis, c: e.c, a: at, w, edge: e, A, B }); }
  }
  // the stair core
  const cores = rooms.filter((q) => q.kind === 'stair');
  const stair = cores.length ? makeStairs(cores, floors, plan.stairs || { open: 's', up: 'r' }, mirror) : null;

  // ---------------------------------------------------------------- windows and outside doors (per floor, per side)
  const S = style, openings = [];                       // { floor, side, a, w, h, sill (above floor y), style, room, kind }
  const sideRooms = (fi, side) => rooms.filter((q) => q.floor === fi && q.ext[side]);
  const along = (q, side) => (side === 's' || side === 'n' ? [q.x0, q.x1] : [q.z0, q.z1]);
  const winOf = (fi) => ({ ...S.win, ...(fi > 0 && S.win.upper ? S.win.upper : {}) });
  const doorX = entrances.map((e) => e.x);
  const col0 = {};                                       // window columns of the ground floor, to align upper floors
  for (let fi = 0; fi < floors.length; fi++) for (const side of ['s', 'n', 'e', 'w']) {
    for (const q of sideRooms(fi, side)) {
      if (q.kind === 'stair' || S.walls[0].mat === 'glass') continue;
      const wv = winOf(fi);
      let [a0, a1] = along(q, side); const lim = side === 's' || side === 'n' ? W / 2 - EXT : D / 2 - EXT;
      a0 = Math.max(a0, -lim) + 0.35; a1 = Math.min(a1, lim) - 0.35;
      // shop windows: the front of a shop floor on the ground floor
      if (fi === 0 && side === 's' && q.kind === 'shop' && S.shopfront && !S.shopfront.noWindows) {
        const segs = []; let s0 = a0;
        for (const dx of doorX.filter((x) => x > a0 && x < a1).sort((p, z) => p - z)) { segs.push([s0, dx - 0.75]); s0 = dx + 0.75; }
        segs.push([s0, a1]);
        for (const [p0, p1] of segs) { const L = p1 - p0; if (L < 1.2) continue; const n = L > 5.2 ? 2 : 1, ww = Math.min(2.6, (L - (n - 1) * 0.5) / n - 0.2);
          for (let k = 0; k < n; k++) openings.push({ floor: fi, side, a: p0 + (L / n) * (k + 0.5), w: ww, h: 2.0, sill: 0.42, style: 'shop', room: q, kind: 'window' }); }
        continue;
      }
      const small = q.kind === 'bathroom' || q.kind === 'storage' || q.kind === 'backroom';
      let ww = small ? (wv.style === 'round' ? 0.8 : 0.65) : wv.w, hh = small ? (wv.style === 'round' ? 0.8 : 0.9) : wv.h, sill = small ? 1.3 : wv.sill;
      if ((q.kind === 'kitchen' || q.kind === 'ckitchen') && sill < 1.0) { hh -= 1.0 - sill; sill = 1.0; }
      const L = a1 - a0; if (L < ww + 0.1) continue;
      let n = Math.max(1, Math.min(small ? 1 : 3, Math.floor((L + 2.0) / (ww + 2.0))));
      if ((q.kind === 'shop' || q.kind === 'library') && (side === 'e' || side === 'w')) n = 1;
      let cs = []; for (let k = 0; k < n; k++) cs.push(a0 + (L / n) * (k + 0.5));
      const key = side;
      if (fi > 0 && col0[key]) cs = cs.map((c) => { const best = col0[key].reduce((b, x) => (Math.abs(x - c) < Math.abs(b - c) ? x : b), 1e9); return Math.abs(best - c) < 0.8 && best - ww / 2 >= a0 - 0.01 && best + ww / 2 <= a1 + 0.01 ? best : c; });
      for (const c of cs) {
        if (fi === 0 && side === 's' && doorX.some((x) => Math.abs(x - c) < (ww / 2 + 0.95))) continue;
        openings.push({ floor: fi, side, a: c, w: ww, h: hh, sill, style: small && wv.style === 'arched' ? 'casement' : wv.style, room: q, kind: 'window' });
      }
    }
    if (fi === 0) for (const side of ['s', 'n', 'e', 'w']) col0[side] = openings.filter((o) => o.floor === 0 && o.side === side && o.style !== 'shop').map((o) => o.a);
  }
  for (const e of entrances) openings.push({ floor: 0, side: 's', a: e.x, w: e.w, h: e.h, sill: 0, style: (custom && custom.doorStyle) || S.door.style, room: e.room, kind: 'door', entrance: true, transom: !!S.door?.transom });
  // balcony doors replace the nearest window of their room
  const extras = (S.extras || []).map((x) => (mirror && x.x != null ? { ...x, x: -x.x, ry: x.ry != null ? -x.ry : x.ry } : x));
  for (const x of extras.filter((q) => q.k === 'balcony')) {
    const q = room(x.room); if (!q) continue;
    let best = null; for (const o of openings) if (o.room === q && o.side === 's' && (!best || Math.abs(o.a - x.x) < Math.abs(best.a - x.x))) best = o;
    const a = best ? best.a : x.x; if (best) openings.splice(openings.indexOf(best), 1);
    openings.push({ floor: q.floor, side: 's', a, w: 0.95, h: DIM.doorH, sill: 0, style: 'glazed', room: q, kind: 'door', balcony: x });
    x.doorA = a;
  }
  return { key, type, seed, mirror, W, D, base, floors, wallTop, rooms, room, edges, idoors, entrances, stair, openings, style: S, extras, plot };
}

// U stair core: two flights and a half landing per storey (see Tutorial Part 5.5)
function makeStairs(cores, floors, spec, mirror) {
  const c0 = cores[0].c, open = spec.open || 's';
  let up = spec.up || 'r'; if (mirror) up = up === 'r' ? 'l' : 'r';
  // frame: u inward from the open end, v to the right when looking in
  const d = { s: [0, -1], n: [0, 1], e: [-1, 0], w: [1, 0] }[open], rt = [-d[1], d[0]];
  const len = open === 's' || open === 'n' ? c0.z1 - c0.z0 : c0.x1 - c0.x0, wid = open === 's' || open === 'n' ? c0.x1 - c0.x0 : c0.z1 - c0.z0;
  const o = { s: [(c0.x0 + c0.x1) / 2, c0.z1], n: [(c0.x0 + c0.x1) / 2, c0.z0], e: [c0.x1, (c0.z0 + c0.z1) / 2], w: [c0.x0, (c0.z0 + c0.z1) / 2] }[open];
  const toXZ = (u, v) => [o[0] + d[0] * u + rt[0] * v, o[1] + d[1] * u + rt[1] * v];
  const rect = (u0, u1, v0, v1) => { const [ax, az] = toXZ(u0, v0), [bx2, bz] = toXZ(u1, v1); return { x0: Math.min(ax, bx2), x1: Math.max(ax, bx2), z0: Math.min(az, bz), z1: Math.max(az, bz) }; };
  const sgn = up === 'r' ? 1 : -1, sp = 0.05, fw = wid / 2 - sp;
  const s1 = [sgn * sp, sgn * (wid / 2)].sort((a, b) => a - b), s2 = [-sgn * (wid / 2), -sgn * sp].sort((a, b) => a - b);
  const flights = [];
  for (let f = 0; f < floors.length - 1; f++) {
    const fh = floors[f].h, n = Math.round(fh / DIM.rise), rise = fh / n, n1 = Math.ceil(n / 2), n2 = n - n1;
    const run1 = (n1 - 1) * DIM.tread, run2 = (n2 - 1) * DIM.tread, land = len - run1;
    if (land < 0.9) throw new Error('stair core too short: ' + len.toFixed(2));
    flights.push({ floor: f, n, n1, n2, rise, run1, run2, land, y0: floors[f].y, y1: floors[f + 1].y, ext: run1 - run2 });
  }
  return { open, up, d, rt, len, wid, fw, s1, s2, toXZ, rect, flights, cores, ryIn: Math.atan2(d[0], d[1]) };
}

// ================================================================ the builder
export function createBuilding(plot, opts = {}) {
  const b = { plot, opts, custom: opts.custom || null, doorsState: new Map() };
  b.id = plot.id; b.group = new THREE.Group(); b.group.name = 'building:' + plot.id;
  const gy = opts.y ?? (TERRAIN.plotH && TERRAIN.plotH[plot.id] != null ? TERRAIN.plotH[plot.id] : 0);
  b.groundY = gy;
  b.group.position.set(plot.x || 0, gy, plot.z || 0); b.group.rotation.y = plot.facing || 0;
  b.group.updateMatrixWorld(true);
  const cosF = Math.cos(plot.facing || 0), sinF = Math.sin(plot.facing || 0);
  b.toWorld = (x, y, z) => ({ x: (plot.x || 0) + x * cosF + z * sinF, y: gy + y, z: (plot.z || 0) - x * sinF + z * cosF });
  b.toLocal = (x, y, z) => { const dx = x - (plot.x || 0), dz = z - (plot.z || 0); return { x: dx * cosF - dz * sinF, y: y - gy, z: dx * sinF + dz * cosF }; };
  b.yawToWorld = (ry) => ry + (plot.facing || 0);
  rebuild(b, true);
  b.setCustom = (custom) => { b.custom = custom; rebuild(b, false); };
  b.setInteriorVisible = (v) => { if (v && !b.interiorBuilt) buildInterior(b); b.interior.visible = !!v; b.interiorVisible = !!v; };
  // free the interior's meshes (memory on phones); it is rebuilt the next time it is shown
  b.releaseInterior = () => { if (b.interiorBuilt && !b.editing && !b.interiorVisible) disposeInterior(b); };
  b.setFloorCutaway = (level) => setCutaway(b, level);
  b.update = (dt) => updateDoors(b, dt);
  b.dispose = () => disposeAll(b);
  b.setFurnishing = (list) => { b.furnishing = list.map((o) => ({ ...o })); afterFurnishing(b); if (b.interiorBuilt) buildInterior(b); };
  b.defaultFurnishing = () => autoFurnish(b);
  b.floorAt = (x, z, yHint = 1e9) => floorAt(b, x, z, yHint);
  b.roomAt = (x, y, z) => roomAt(b, x, y, z);
  b.layoutInfo = (roomId) => roomInfo(b, b.plan.room(roomId));
  b.setEditing = (on) => { b.editing = !!on; if (b.interiorBuilt || on) buildInterior(b); b.interior.visible = b.interiorVisible || !!on; };
  return b;
}

function rebuild(b, first) {
  const keepFurn = !first && b.furnishing, keepDoors = new Map((b.doors || []).map((d) => [d.id, d.open]));
  if (!first) disposeMeshes(b);
  const plan = resolvePlan(b.plot, b.custom); b.plan = plan;
  b.type = plan.key; b.name = b.plot.name || plan.type.name; b.category = plan.type.category;
  b.floors = plan.floors.map((f) => ({ level: f.i, y: f.y, h: f.ceil }));
  b.footprint = worldRect(b, { x0: -plan.W / 2, x1: plan.W / 2, z0: -plan.D / 2, z1: plan.D / 2 });
  b.size = { w: plan.W, d: plan.D, h: plan.wallTop };
  b.rooms = plan.rooms.map((q) => ({ id: q.id, name: q.name, kind: q.kind, floor: q.floor, box: worldRect(b, { ...q.c }, q.y, q.y + q.h), local: { ...q.c, y0: q.y, y1: q.y + q.h }, light: null }));
  // exterior + collision + walk
  const ex = buildExterior(b, plan);
  b.exterior = ex;
  b.lod = new THREE.LOD(); b.lod.name = 'exterior';
  b.lod0 = new THREE.Group(); b.lod0.add(ex.mesh0); for (const d of ex.doorObjs) b.lod0.add(d.pivot); for (const s of ex.signs) b.lod0.add(s); if (ex.glassMesh) b.lod0.add(ex.glassMesh);
  b.lod.addLevel(b.lod0, 0); b.lod.addLevel(ex.mesh1, LOD_DIST); b.lod.hysteresis = 0.1;
  b.group.add(b.lod);
  b.interior = new THREE.Group(); b.interior.name = 'interior'; b.interior.visible = false; b.group.add(b.interior); b.interiorBuilt = false;
  const lay = buildLayout(b, plan);
  b.local = lay; b.walls = lay.walls.flatMap((q) => worldBoxes(b, q, 0.3)); b.walk = lay.walk.flatMap((q) => worldWalk(b, q));
  // the entrance: a point on the doorstep outside the front door (its floor height), facing in; plus points just outside and inside
  b.entrance = (() => {
    const e = plan.entrances[0], p = b.toWorld(e.x, 0, plan.D / 2 + 0.9), y = floorAt(b, p.x, p.z, b.groundY + plan.base + 0.1);
    return { x: p.x, y: y ?? b.groundY, z: p.z, facing: b.yawToWorld(Math.PI), door: b.toWorld(e.x, plan.base, plan.D / 2 - EXT / 2), outside: b.toWorld(e.x, 0, plan.D / 2 + 2.2), inside: b.toWorld(e.x, plan.base, plan.D / 2 - 1.2) };
  })();
  b.doors = [];
  for (const d of [...ex.doorObjs]) b.doors.push(d.api);
  b.innerDoorSpecs = innerDoorSpecs(b, plan);
  for (const sp of b.innerDoorSpecs) b.doors.push(sp.api);
  for (const d of b.doors) if (keepDoors.has(d.id) && keepDoors.get(d.id) !== d.open) { d.setOpen(keepDoors.get(d.id)); if (d._st && d.pivot) { d._st.cur = d._st.target; d.pivot.rotation.y = d._ry0 + d._st.cur; } }
  b.furnishing = keepFurn || autoFurnish(b);
  afterFurnishing(b);
  if (plan.style.walls[0].mat === 'glass') b.interiorVisible = true;
  if (b.interiorVisible) { buildInterior(b); b.interior.visible = true; }
  if (b.cutaway != null) setCutaway(b, b.cutaway);
}
// lights, interactables, obstacles depend on the furnishing
function afterFurnishing(b) {
  const plan = b.plan, lights = [], inter = [];
  const roomsWithLamp = new Set();
  for (const o of b.furnishing) {
    const def = BY_ID[o.id]; if (!def) continue;
    const q = plan.room(o.room);
    if (def.light) {
      const ly = (def.light.y ?? 0) * (o.s || 1), p = b.toWorld(o.x, o.y + ly, o.z);
      lights.push({ ...p, color: def.light.color, range: def.light.range, kind: 'room', room: o.room, floor: q ? q.floor : 0, source: o.id });
      if (q && def.category === 'lamp' && def.placeOn === 'ceiling') roomsWithLamp.add(q.id);
    }
    if (def.interact) {
      const it = def.interact, s = o.s || 1, cs = Math.cos(o.ry), sn = Math.sin(o.ry);
      const lx = it.at[0] * s, lz = it.at[1] * s, px = o.x + lx * cs + lz * sn, pz = o.z - lx * sn + lz * cs;
      const seatY = def.seat ? def.seat.y * s : 0;
      const p = b.toWorld(px, o.y + (it.kind === 'sit' || it.kind === 'sleep' ? seatY : 0), pz);
      const face = b.yawToWorld(it.face === 'in' ? o.ry + Math.PI : o.ry);
      const e = { id: o.uid + ':' + it.kind, kind: it.kind, pos: p, facing: face, room: o.room, floor: q ? q.floor : 0, label: it.label, item: o.uid };
      if ((it.kind === 'shop' || it.kind === 'counter') && SHOP_OF[plan.key] && q && q.kind === 'shop') e.shop = SHOP_OF[plan.key];
      inter.push(e);
    }
  }
  for (const q of plan.rooms) if (!roomsWithLamp.has(q.id) && q.kind !== 'stair') {
    const p = b.toWorld((q.c.x0 + q.c.x1) / 2, q.y + q.h - 0.3, (q.c.z0 + q.c.z1) / 2);
    lights.push({ ...p, color: ROOM_LIGHT[q.kind] || LAMP.warm, range: Math.max(4, Math.hypot(q.c.x1 - q.c.x0, q.c.z1 - q.c.z0) * 0.8), kind: 'room', room: q.id, floor: q.floor });
  }
  for (const L of b.exterior.lights) lights.push(L);
  for (const r of b.rooms) { const l = lights.find((q) => q.room === r.id); r.light = l || null; }
  for (const d of b.doors) inter.push({ id: d.id, kind: 'door', pos: d.pos, facing: 0, room: d.room, floor: d.floor, label: 'Door' });
  for (const s of b.local.stairPoints) inter.push({ id: s.id, kind: 'stairs', pos: b.toWorld(s.x, s.y, s.z), facing: b.yawToWorld(s.ry), room: s.room, floor: s.floor, label: s.label, to: s.to });
  b.lights = lights; b.interactables = inter;
  // furniture that blocks walking (world boxes), for the character controller
  b.obstacles = [];
  for (const o of b.furnishing) {
    const def = BY_ID[o.id]; if (!def || def.placeOn !== 'floor' || def.layer === 'rug' || o.on !== 'floor') continue;
    const fp = footprint(def, o);
    b.obstacles.push(...worldBoxes(b, { ...fp, y0: o.y, y1: o.y + def.size[1] * (o.s || 1), uid: o.uid }, 0.4));
  }
}

// ---------------------------------------------------------------- world-space helpers
function worldRect(b, r, y0 = 0, y1 = 0) {
  const pts = [[r.x0, r.z0], [r.x1, r.z0], [r.x0, r.z1], [r.x1, r.z1]].map(([x, z]) => b.toWorld(x, 0, z));
  return { x0: Math.min(...pts.map((p) => p.x)), x1: Math.max(...pts.map((p) => p.x)), z0: Math.min(...pts.map((p) => p.z)), z1: Math.max(...pts.map((p) => p.z)), y0: b.groundY + y0, y1: b.groundY + y1 };
}
const rightAngle = (b) => { const f = ((b.plot.facing || 0) % (Math.PI / 2) + Math.PI / 2) % (Math.PI / 2); return f < 1e-3 || Math.PI / 2 - f < 1e-3; };
// a local box -> world AABBs (split into short pieces when the building is turned at an odd angle)
function worldBoxes(b, q, piece) {
  const out = [], extra = {}; for (const k of Object.keys(q)) if (!['x0', 'x1', 'z0', 'z1', 'y0', 'y1'].includes(k)) extra[k] = q[k];
  if (rightAngle(b)) { const r = worldRect(b, q, q.y0, q.y1); return [{ ...r, ...extra }]; }
  const lx = q.x1 - q.x0, lz = q.z1 - q.z0, nx = Math.max(1, Math.ceil(lx / piece)), nz = Math.max(1, Math.ceil(lz / piece));
  for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
    const r = worldRect(b, { x0: q.x0 + (lx * i) / nx, x1: q.x0 + (lx * (i + 1)) / nx, z0: q.z0 + (lz * j) / nz, z1: q.z0 + (lz * (j + 1)) / nz }, q.y0, q.y1);
    out.push({ ...r, ...extra, approx: true });
  }
  return out;
}
function worldWalk(b, q) {
  if (q.axis == null) return worldBoxes(b, { ...q, y0: q.y, y1: q.y }, 1.0).map((r) => ({ x0: r.x0, x1: r.x1, z0: r.z0, z1: r.z1, y: r.y0, floor: q.floor, room: q.room, ...(r.approx ? { approx: true } : {}) }));
  if (rightAngle(b)) {
    const r = worldRect(b, q);
    // the ramp's rising direction in world terms
    const dl = q.axis === 'x' ? [q.dir, 0] : [0, q.dir], wx = dl[0] * Math.cos(b.plot.facing || 0) + dl[1] * Math.sin(b.plot.facing || 0), wz = -dl[0] * Math.sin(b.plot.facing || 0) + dl[1] * Math.cos(b.plot.facing || 0);
    const axis = Math.abs(wx) > Math.abs(wz) ? 'x' : 'z', dir = Math.sign(axis === 'x' ? wx : wz);
    return [{ x0: r.x0, x1: r.x1, z0: r.z0, z1: r.z1, y0: b.groundY + q.y0, y1: b.groundY + q.y1, axis, dir, floor: q.floor, ramp: true }];
  }
  const out = [], n = 8;
  for (let i = 0; i < n; i++) {
    const t0 = i / n, t1 = (i + 1) / n, sub = q.axis === 'x' ? { x0: q.x0 + (q.x1 - q.x0) * t0, x1: q.x0 + (q.x1 - q.x0) * t1, z0: q.z0, z1: q.z1 } : { x0: q.x0, x1: q.x1, z0: q.z0 + (q.z1 - q.z0) * t0, z1: q.z0 + (q.z1 - q.z0) * t1 };
    const tm = (t0 + t1) / 2, y = q.y0 + (q.y1 - q.y0) * (q.dir > 0 ? tm : 1 - tm), r = worldRect(b, sub);
    out.push({ x0: r.x0, x1: r.x1, z0: r.z0, z1: r.z1, y: b.groundY + y, floor: q.floor, approx: true });
  }
  return out;
}
// the floor height under a world point (exact, using the local plan); yHint picks the storey (the highest at or below it)
function floorAt(b, x, z, yHint) {
  const p = b.toLocal(x, yHint, z); let best = null;
  for (const q of b.local.walk) {
    if (p.x < q.x0 - 1e-3 || p.x > q.x1 + 1e-3 || p.z < q.z0 - 1e-3 || p.z > q.z1 + 1e-3) continue;
    let y = q.y;
    if (q.axis) { const lo = q.axis === 'x' ? q.x0 : q.z0, hi = q.axis === 'x' ? q.x1 : q.z1, c = q.axis === 'x' ? p.x : p.z, t = (c - lo) / (hi - lo); y = q.y0 + (q.y1 - q.y0) * (q.dir > 0 ? t : 1 - t); }
    if (y <= p.y + 0.45 && (best == null || y > best)) best = y;
  }
  return best == null ? null : best + b.groundY;
}
function roomAt(b, x, y, z) {
  const p = b.toLocal(x, y, z);
  for (const q of b.plan.rooms) if (p.x >= q.x0 && p.x <= q.x1 && p.z >= q.z0 && p.z <= q.z1 && p.y >= q.y - 0.5 && p.y < q.y + q.h + SLAB) return q.id;
  return null;
}

// ================================================================ exterior
function colours(plan, custom) {
  const S = plan.style, c = {};
  c.roof = col(custom?.roof, ROOF) || S.roof.color || ROOF.red;
  c.trim = col(custom?.trim, TRIM) || S.trim || TRIM.white;
  c.frame = col(custom?.frame, TRIM) || S.frame || c.trim;
  c.door = col(custom?.door, DOOR) || S.door?.color || DOOR.wood;
  c.shutter = col(custom?.shutter, DOOR) || S.shutter || DOOR.green;
  c.walls = S.walls.map((w) => ({ ...w, color: (w.mat === 'plaster' || w.mat === 'siding') && col(custom?.wall, WALL) ? col(custom.wall, WALL) : (w.mat !== 'plaster' && w.mat !== 'siding' && col(custom?.wall2, WALL)) ? col(custom.wall2, WALL) : w.color }));
  c.plinth = S.plinth || KC.plinth;
  c.winStyle = custom?.window || null;
  return c;
}
function buildExterior(b, plan) {
  const C = colours(plan, b.custom), W = plan.W, D = plan.D, S = plan.style;
  const perFloor0 = plan.floors.map(() => []), perFloor1 = plan.floors.map(() => []), roof0 = [], roof1 = [];
  const doorObjs = [], signs = [], lights = [], walls = [], glass0 = [];
  const wallY0 = (fi) => (fi === 0 ? 0 : plan.floors[fi].y);
  const runOf = (side) => (side === 's' ? { axis: 'x', c: D / 2 - EXT / 2, a0: -W / 2, a1: W / 2 } : side === 'n' ? { axis: 'x', c: -D / 2 + EXT / 2, a0: -W / 2, a1: W / 2 }
    : side === 'e' ? { axis: 'z', c: W / 2 - EXT / 2, a0: -D / 2 + EXT, a1: D / 2 - EXT } : { axis: 'z', c: -W / 2 + EXT / 2, a0: -D / 2 + EXT, a1: D / 2 - EXT });
  // wall frame transform for an opening at position a on a side, height y
  const frameAt = (side, a, y) => { const r = runOf(side); return r.axis === 'x' ? { x: a, y, z: r.c, ry: SIDE_RY[side] } : { x: r.c, y, z: a, ry: SIDE_RY[side] }; };
  const glass = C.walls[0].mat === 'glass';
  for (let fi = 0; fi < plan.floors.length; fi++) {
    const F = plan.floors[fi], wc = C.walls[fi] || C.walls[C.walls.length - 1], tex = MATTEX[wc.mat] ?? TEX.plaster;
    const y0 = wallY0(fi), h = F.top - y0;
    if (glass) greenhouseWalls(plan, C, perFloor0[fi], perFloor1[fi], walls, y0, h, glass0);
    for (const side of ['s', 'n', 'e', 'w']) {
      const r = runOf(side), ops = plan.openings.filter((o) => o.floor === fi && o.side === side);
      const holes = ops.map((o) => ({ s0: o.a - o.w / 2 - r.a0, s1: o.a + o.w / 2 - r.a0, y0: F.y - y0 + o.sill - (o.kind === 'door' && fi === 0 ? F.y : 0), y1: F.y - y0 + o.sill + o.h + (o.transom ? 0.12 + o.w / 2 : 0) }));
      const ao = fi === 0 ? { y0: 0, y1: 1.6, min: 0.82 } : null;
      if (!glass) {
        const run0 = K.wallRun({ ...r, y0, h, t: EXT, openings: holes, color: wc.color, tex, ao });
        perFloor0[fi].push(...run0.parts); walls.push(...run0.boxes.map((q) => ({ ...q, ext: true })));
        perFloor1[fi].push(P(r.axis === 'x' ? bx(r.a1 - r.a0, h, EXT) : bx(EXT, h, r.a1 - r.a0), wc.color, { tex, ao }, r.axis === 'x' ? { x: (r.a0 + r.a1) / 2, y: y0 + h / 2, z: r.c } : { x: r.c, y: y0 + h / 2, z: (r.a0 + r.a1) / 2 }));   // LOD1: closed wall
      }
      for (const o of ops) {
        const fr = frameAt(side, o.a, F.y + o.sill);
        const colors = { frame: C.frame, sill: S.win?.sillColor || C.trim, shutter: C.shutter, box: C.shutter, wall: wc.color, head: C.trim, inner: CREAM };
        if (o.kind === 'window') {
          const st = C.winStyle && o.style !== 'shop' && !(o.style === 'round') ? C.winStyle : o.style;
          const wo = { t: EXT, colors, shutters: S.win?.shutters && o.style !== 'shop', flowerBox: S.win?.boxes && !(fi === 0 && plan.style.shopfront && o.room.kind === 'shop') && (!S.win.boxFloors || S.win.boxFloors.includes(fi)), seed: plan.seed + Math.round(o.a * 10) + fi, wallTex: tex };
          perFloor0[fi].push(...K.onWall(K.windowUnit(st, o.w, o.h, wo), fr));
          perFloor1[fi].push(...K.onWall(K.windowUnit(st, o.w, o.h, { ...wo, lod: 1 }), fr));
        } else {
          const du = K.doorUnit(o.style === 'arched' ? 'panel' : o.style, o.w, o.h, { t: EXT, colors: { frame: C.trim, door: C.door, threshold: C.plinth, wall: wc.color }, transom: o.transom, wallTex: tex });
          const fr0 = frameAt(side, o.a, F.y);
          perFloor0[fi].push(...K.onWall(du.frame, fr0));
          const lod1 = K.doorUnit(o.style, o.w, o.h, { t: EXT, colors: { frame: C.trim, door: C.door }, lod: 1 });
          perFloor1[fi].push(...K.onWall(lod1.frame, fr0)); for (const lf of lod1.leaves) perFloor1[fi].push(...K.onWall(lf.parts.map((g) => place(g, lf.dir < 0 ? { ry: Math.PI } : {})), { ...fr0, x: fr0.x + 0, ...shiftHinge(fr0, lf.hingeX) }));
          for (const [k, lf] of du.leaves.entries()) {
            const obj = makeDoor(b, { id: `${o.entrance ? 'entrance' : 'balcony'}${k}:${fi}:${o.a.toFixed(1)}`, frame: fr0, leaf: lf, swingIn: true, wallT: EXT, floor: fi, room: o.room.id, open: false, exterior: !!o.entrance });
            doorObjs.push(obj);
          }
          if (o.entrance && plan.base > 0.05) {                     // threshold step(s) up to the floor
            const nSteps = Math.max(1, Math.round(plan.base / 0.18)), sw = S.extras?.find((x) => x.k === 'steps')?.wide || o.w + 0.5;
            for (let k = 0; k < nSteps; k++) {
              const top = plan.base * (nSteps - k) / nSteps, dep = 0.34 * (k + 1) + 0.04;
              perFloor0[0].push(P(cbox(sw + k * 0.2, top, dep, 0.02), C.plinth, { tex: TEX.stone }, { x: o.a, y: top / 2, z: D / 2 + dep / 2 - 0.02 }));
              perFloor1[0].push(P(bx(sw + k * 0.2, top, dep), C.plinth, {}, { x: o.a, y: top / 2, z: D / 2 + dep / 2 - 0.02 }));
            }
          }
        }
      }
    }
  }
  // the plinth band and the trims
  const trimParts = (fi, parts, lod) => (lod ? perFloor1 : perFloor0)[fi].push(...parts);
  const doorCuts = plan.openings.filter((o) => o.kind === 'door' && o.floor === 0).map((o) => ({ side: 's', a0: o.a - o.w / 2 - 0.12, a1: o.a + o.w / 2 + 0.12 }));
  if (!glass) for (const lod of [0, 1]) {
    trimParts(0, perimeterBand(W, D, 0, S.plinthH ?? 0.35, 0.035, C.plinth, TEX.stone, doorCuts, lod), lod);
    for (const x of plan.extras) {
      if (x.k === 'band' && plan.floors[x.floor]) trimParts(x.floor, perimeterBand(W, D, plan.floors[x.floor].y - SLAB + 0.02, 0.17, 0.05, C.trim, -1, [], lod), lod);
      if (x.k === 'cornice') { const fi = plan.floors.length - 1, y = plan.wallTop - 0.3; trimParts(fi, perimeterBand(W, D, y, 0.14, 0.06, C.trim, -1, [], lod), lod); trimParts(fi, perimeterBand(W, D, y + 0.14, 0.14, 0.13, C.trim, -1, [], lod), lod); }
      if (x.k === 'quoins' && !lod) for (const [sx, sz] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) trimParts(0, K.quoins(sx * W / 2, sz * D / 2, sx, sz, (S.plinthH ?? 0.35) + 0.02, plan.wallTop - (S.extras.some((q) => q.k === 'cornice') ? 0.32 : 0.05), x.color || TRIM.cream), 0);
    }
  }
  // decorations
  for (const x of plan.extras) exteriorExtra(b, plan, C, x, { perFloor0, perFloor1, roof0, roof1, signs, lights, walls, frameAt, doorObjs });
  // the roof and the attic floor (the top storey's ceiling)
  const rf = buildRoof(plan, C, 0, glass0), rf1 = buildRoof(plan, C, 1);
  roof0.push(...rf.parts); roof1.push(...rf1.parts); plan.roofTop = plan.wallTop + rf.top;
  const top = plan.floors[plan.floors.length - 1];
  if (!glass) roof0.push(P(bx(W - 2 * EXT + 0.01, SLAB - 0.01, D - 2 * EXT + 0.01), KC.ceiling, { tex: TEX.plaster }, { y: top.top - SLAB / 2 }));
  for (const x of plan.extras.filter((q) => q.k === 'chimney')) {
    const h = (x.tall || 0) + (S.roof.type === 'flat' ? 1.3 : plan.roofTop - plan.wallTop + 0.7);
    roof0.push(...K.chimney(x.w || 0.7, 0.6, h, { color: x.color || WALL.brick, tex: x.tex ?? TEX.brick }).map((g) => place(g, { x: x.x, y: plan.wallTop - 0.2, z: x.z })));
    roof1.push(...K.chimney(x.w || 0.7, 0.6, h, { color: x.color || WALL.brick, tex: x.tex ?? TEX.brick, lod: 1 }).map((g) => place(g, { x: x.x, y: plan.wallTop - 0.2, z: x.z })));
  }
  // merge: floors in order, then the roof — the cutaway view draws only a prefix (one draw call either way)
  const order0 = [...perFloor0, roof0], counts = [];
  let acc = 0; const all0 = [];
  for (const list of order0) { for (const g of list) { all0.push(g); acc += g.attributes.position.count; } counts.push(acc); }
  const geo0 = merge(all0), geo1 = merge([...perFloor1.flat(), ...roof1]);
  const mat = mlMat();
  const mesh0 = new THREE.Mesh(geo0, mat); mesh0.castShadow = mesh0.receiveShadow = true; mesh0.name = 'exterior-lod0';
  const mesh1 = new THREE.Mesh(geo1, mat); mesh1.castShadow = mesh1.receiveShadow = true; mesh1.name = 'exterior-lod1';
  // see-through glass (the greenhouse): its own transparent mesh, drawn after the opaque ones
  let glassMesh = null;
  if (glass0.length) {
    const gm = mlMat({ transparent: true, opacity: 0.38, name: 'ml-glass' }); gm.depthWrite = false;
    glassMesh = new THREE.Mesh(merge(glass0), gm); glassMesh.renderOrder = 2; glassMesh.name = 'exterior-glass';
  }
  return { mesh0, mesh1, counts, doorObjs, signs, lights, walls, glassMesh, tris0: tris(geo0) + (glassMesh ? tris(glassMesh.geometry) : 0), tris1: tris(geo1) };
}
function shiftHinge(fr, hx) { const c = Math.cos(fr.ry), s = Math.sin(fr.ry); return { x: fr.x + hx * c, z: fr.z - hx * s }; }
// a band of trim around the outside of the walls (plinth, band course, cornice), cut at door openings
function perimeterBand(W, D, y, h, pr, color, tex, cuts, lod) {
  const out = [], emb = 0.05, mk = (w, dd, x, z) => out.push(P(lod ? bx(w, h, dd) : cbox(w, h, dd, Math.min(0.02, h * 0.25, pr * 0.4)), color, { tex, wuv: true }, { x, y: y + h / 2, z }));
  for (const side of ['s', 'n']) {
    const z = (side === 's' ? 1 : -1) * (D / 2 + (pr - emb) / 2), segs = [[-W / 2 - pr, W / 2 + pr]];
    for (const c of cuts.filter((q) => q.side === side)) for (let i = segs.length - 1; i >= 0; i--) { const [a, bb] = segs[i]; if (c.a1 <= a || c.a0 >= bb) continue; segs.splice(i, 1, ...[[a, c.a0], [c.a1, bb]].filter(([p, q]) => q - p > 0.05)); }
    for (const [a, bb] of segs) mk(bb - a, pr + emb, (a + bb) / 2, z);
  }
  for (const s of [-1, 1]) mk(pr + emb, D - 2 * emb, s * (W / 2 + (pr - emb) / 2), 0);
  return out;
}
// a door leaf on a hinge pivot (opens with toggle(); update() eases it)
function makeDoor(b, { id, frame, leaf, swingIn, wallT, floor, room, open, exterior, api: api0 }) {
  const pivot = new THREE.Object3D(); pivot.name = 'door:' + id;
  const zh = swingIn ? -(wallT / 2 - 0.04) : wallT / 2 - 0.04;
  const c = Math.cos(frame.ry), s = Math.sin(frame.ry);
  const lx = leaf.hingeX, lz = zh;
  pivot.position.set(frame.x + lx * c + lz * s, frame.y, frame.z - lx * s + lz * c);
  const geo = merge(leaf.parts.map((g) => (leaf.dir < 0 ? place(g.clone(), { ry: Math.PI }) : g.clone())));
  const mesh = new THREE.Mesh(geo, mlMat()); mesh.castShadow = true; mesh.receiveShadow = true; pivot.add(mesh);
  const openAng = (swingIn ? 1 : -1) * leaf.dir * Math.PI / 2 * 0.94;
  const st = { cur: open ? openAng : 0, target: open ? openAng : 0 };
  pivot.rotation.y = frame.ry + st.cur;
  const mid = b.toWorld(frame.x, frame.y + 1.0, frame.z);
  const api = api0 || { id, open: !!open, pos: mid, room, floor, exterior: !!exterior };
  api.pivot = pivot; api._st = st; api._ang = openAng; api._ry0 = frame.ry;
  api.toggle = () => { api.open = !api.open; st.target = api.open ? openAng : 0; return api.open; };
  api.setOpen = (v) => { api.open = !!v; st.target = api.open ? openAng : 0; };
  return { pivot, api, st, frame, mesh, floor };
}
function updateDoors(b, dt) {
  const k = 1 - Math.exp(-dt * 7);
  for (const list of [b.exterior.doorObjs, b.interiorDoors || []]) for (const d of list) {
    if (Math.abs(d.st.cur - d.st.target) < 1e-4) continue;
    d.st.cur += (d.st.target - d.st.cur) * k; if (Math.abs(d.st.cur - d.st.target) < 0.002) d.st.cur = d.st.target;
    d.pivot.rotation.y = d.frame.ry + d.st.cur;
  }
}

// ---------------------------------------------------------------- roofs per type
function buildRoof(plan, C, lod, glassOut = null) {
  const R = plan.style.roof, W = plan.W, D = plan.D, top = plan.floors[plan.floors.length - 1], wc = C.walls[C.walls.length - 1];
  const wtex = MATTEX[wc.mat] ?? TEX.plaster, parts = [];
  let res;
  const common = { color: C.roof, trim: C.trim, wallColor: wc.color, wallTex: wtex, lod, tex: R.tex ?? TEX.roofTile, caps: R.caps && !lod };
  if (R.type === 'gable') {
    if (R.axis === 'z') { res = K.gableRoof(D, W, { ...common, pitch: R.pitch, over: R.over, overG: R.overG }); res.parts.forEach((g) => place(g, { ry: Math.PI / 2 })); }
    else res = K.gableRoof(W, D, { ...common, pitch: R.pitch, over: R.over, overG: R.overG });
  } else if (R.type === 'hip') res = K.hipRoof(W, D, { ...common, pitch: R.pitch, over: R.over });
  else if (R.type === 'hipkick') res = K.hipRoof(W, D, { ...common, pitch: R.pitch, over: R.over, kick: 0.55 });
  else if (R.type === 'mansard') res = K.mansardRoof(W, D, { ...common, h1: R.h1 });
  else if (R.type === 'flat') res = K.flatRoof(W, D, { color: col(plan.style.roof.color, WALL) || wc.color, wallTex: R.wallTex ?? wtex, para: R.para, trim: C.trim, lod });
  else if (R.type === 'shed') res = K.shedRoof(W, D, { ...common, pitch: R.pitch, over: R.over, dir: -1, tex: R.tex ?? TEX.shingle });
  else if (R.type === 'round') res = K.roundRoof(W, D, { ...common, color: C.roof, over: R.over ?? 0.55, tex: TEX.shingle });
  else if (R.type === 'glass') { res = glassRoof(W, D, R.pitch, C, lod); if (glassOut) { glassOut.push(...res.glass.map((g) => place(g, { y: top.top }))); } else res.parts.push(...res.glass); }
  parts.push(...res.parts.map((g) => place(g, { y: top.top })));
  // dormers on the front slope
  for (const x of plan.extras.filter((q) => q.k === 'dormers')) {
    const n = x.n || 2;
    for (let i = 0; i < n; i++) {
      const dxp = -W / 2 + (W * (i + 0.5)) / n, inset = R.type === 'mansard' ? 0.35 : 1.0;
      const dp = K.dormer(1.3, 1.45, { wallColor: wc.color, wallTex: wtex, roofColor: C.roof, colors: { frame: C.frame, sill: C.trim }, lod, trim: C.trim, d: 1.4 });
      parts.push(...dp.map((g) => place(g, { x: dxp, y: top.top + 0.12, z: D / 2 - inset })));
    }
  }
  return { parts, top: res.top };
}
function glassRoof(W, D, pitch, C, lod) {
  const parts = [], glass = [], rise = (D / 2) * Math.tan(pitch), L = (D / 2 + 0.1) / Math.cos(pitch), fc = C.frame, gl = mixHex(KC.glassTop, CREAM, 0.3);
  for (const s of [-1, 1]) {
    (lod ? parts : glass).push(P(bx(W + 0.1, 0.03, L), gl, { emit: lod ? 0.15 : 0.05 }, { y: rise / 2 + 0.03, z: s * (D / 4 + 0.05), rx: s * pitch }));
    const n = Math.round(W / 0.9);
    for (let i = 0; i <= n; i++) parts.push(P(bx(0.06, 0.06, L), fc, {}, { x: -W / 2 + (W * i) / n, y: rise / 2 + 0.06, z: s * (D / 4 + 0.05), rx: s * pitch }));
    parts.push(P(bx(W + 0.1, 0.08, 0.08), fc, {}, { y: 0.02, z: s * (D / 2 + 0.04) }));
  }
  parts.push(P(lod ? bx(W + 0.2, 0.12, 0.14) : cbox(W + 0.2, 0.12, 0.14, 0.03), fc, {}, { y: rise + 0.06 }));
  for (const sx of [-1, 1]) {
    const tri = new THREE.Shape(); tri.moveTo(-D / 2, 0); tri.lineTo(D / 2, 0); tri.lineTo(0, rise); tri.closePath();
    const g = new THREE.ExtrudeGeometry(tri, { depth: 0.03, bevelEnabled: false }); g.translate(0, 0, -0.015);
    (lod ? parts : glass).push(P(g, gl, { emit: lod ? 0.15 : 0.05 }, { x: sx * W / 2, ry: Math.PI / 2 }));
    parts.push(P(bx(0.06, rise, 0.06), fc, {}, { x: sx * W / 2, y: rise / 2 }));
  }
  return { parts, glass, top: rise + 0.15 };
}
function greenhouseWalls(plan, C, out0, out1, walls, y0, h, glass0) {
  const W = plan.W, D = plan.D, fc = C.frame, gl = mixHex(KC.glassTop, CREAM, 0.3), ent = plan.openings.find((o) => o.entrance);
  const sill = 0.55;
  for (const side of ['s', 'n', 'e', 'w']) {
    const along = side === 's' || side === 'n', len = along ? W : D, c = side === 's' ? D / 2 : side === 'n' ? -D / 2 : side === 'e' ? W / 2 : -W / 2;
    const n = Math.round(len / 0.9), place2 = (g, a, y) => (along ? { x: a, y, z: c } : { x: c, y, z: a });
    const ext = along ? 0 : 0;
    // brick dwarf wall
    const dw = along ? bx(len, sill, 0.24) : bx(0.24, sill, len - 0.48);
    out0.push(P(dw.clone(), C.plinth, { tex: TEX.brick, wuv: true }, place2(null, 0, sill / 2))); out1.push(P(dw, C.plinth, {}, place2(null, 0, sill / 2)));
    walls.push(along ? { x0: -W / 2, x1: W / 2, z0: c - 0.12, z1: c + 0.12, y0: 0, y1: h, ext: true } : { x0: c - 0.12, x1: c + 0.12, z0: -D / 2, z1: D / 2, y0: 0, y1: h, ext: true });
    for (let i = 0; i <= n; i++) {
      const a = -len / 2 + (len * i) / n;
      out0.push(P(bx(0.07, h - sill, 0.07), fc, {}, place2(null, a, sill + (h - sill) / 2)));
      out1.push(P(bx(0.07, h - sill, 0.07), fc, {}, place2(null, a, sill + (h - sill) / 2)));
    }
    for (const y of [sill + 0.03, sill + (h - sill) * 0.55, h - 0.04]) out0.push(P(bx(along ? len : 0.07, 0.06, along ? 0.07 : len), fc, {}, place2(null, 0, y)));
    // glass panes (the entrance leaves a gap)
    const segs = [[-len / 2, len / 2]];
    if (side === 's' && ent) segs.splice(0, 1, [-len / 2, ent.a - ent.w / 2 - 0.06], [ent.a + ent.w / 2 + 0.06, len / 2]);
    for (const [a0, a1] of segs) {
      glass0.push(P(along ? bx(a1 - a0, h - sill - 0.06, 0.02) : bx(0.02, h - sill - 0.06, a1 - a0), gl, { emit: 0.05 }, place2(null, (a0 + a1) / 2, sill + (h - sill) / 2)));
      out1.push(P(along ? bx(a1 - a0, h - sill - 0.06, 0.02) : bx(0.02, h - sill - 0.06, a1 - a0), gl, { emit: 0.15 }, place2(null, (a0 + a1) / 2, sill + (h - sill) / 2)));
    }
  }
  if (ent) { // cut the dwarf wall at the door: a step-over sill is simpler — leave the brick low (0.12) at the door
    walls.splice(walls.findIndex((q) => q.z0 > 0 && q.ext), 1, { x0: -W / 2, x1: ent.a - ent.w / 2, z0: D / 2 - 0.12, z1: D / 2 + 0.12, y0: 0, y1: h, ext: true }, { x0: ent.a + ent.w / 2, x1: W / 2, z0: D / 2 - 0.12, z1: D / 2 + 0.12, y0: 0, y1: h, ext: true });
    out0.push(P(bx(ent.w + 0.1, 0.02, 0.3), C.plinth, {}, { x: ent.a, y: plan.base + 0.01, z: D / 2 }));
  }
}

// ---------------------------------------------------------------- decorations
function exteriorExtra(b, plan, C, x, ctx) {
  const W = plan.W, D = plan.D, S = plan.style, F0 = plan.floors[0], ent = plan.openings.find((o) => o.entrance);
  const { perFloor0, perFloor1, signs, lights, walls, frameAt } = ctx;
  const both = (fi, mk) => { perFloor0[fi].push(...mk(0)); perFloor1[fi].push(...mk(1)); };
  const lantern = (side, a, y) => {
    const fr = frameAt(side, a, y); fr.z += side === 's' ? EXT / 2 : side === 'n' ? -EXT / 2 : 0; fr.x += side === 'e' ? EXT / 2 : side === 'w' ? -EXT / 2 : 0;
    both(0, (lod) => K.onWall(K.wallLantern({ lod }), fr));
    const p = b.toWorld(fr.x + Math.sin(fr.ry) * 0.2, y, fr.z + Math.cos(fr.ry) * 0.2);
    lights.push({ ...p, color: LAMP.warm, range: 6, kind: 'exterior' });
  };
  switch (x.k) {
    case 'lantern': {
      if (!ent) break;
      const off = ent.w / 2 + 0.42, y = F0.y + 1.95;
      if (x.at === 'shop') { lantern('s', -W / 2 + 0.55, y + 0.5); lantern('s', W / 2 - 0.55, y + 0.5); break; }
      if (x.pair) { lantern('s', ent.a - off, y); lantern('s', ent.a + off, y); } else lantern('s', ent.a + off, y);
      break;
    }
    case 'chimney': case 'dormers': case 'band': case 'cornice': case 'quoins': case 'steps': break;   // handled elsewhere
    case 'item': {
      const gy = x.y ?? 0;
      perFloor0[0].push(place(furnitureGeometry(x.id).clone(), { x: x.x, y: gy, z: x.z, ry: x.ry || 0 }));
      if (BY_ID[x.id].size[1] > 1.5) perFloor1[0].push(place(furnitureGeometry(x.id, { lod: 1 }).clone(), { x: x.x, y: gy, z: x.z, ry: x.ry || 0 }));   // only tall pieces are seen far away
      break;
    }
    case 'porch': {
      const a = ent ? ent.a : 0, w = Math.min(x.w || 3.6, W - 0.4), dep = x.depth || 1.6;
      both(0, (lod) => K.porch(w, dep, x.h || 2.7, { deck: WOOD.oak, post: C.trim, roofColor: C.roof, wallColor: C.walls[0].color, lod, rail: x.rail, square: x.square, deckY: plan.base }).map((g) => place(g, { x: a, z: D / 2 })));
      for (const s of [-1, 1]) walls.push({ x0: a + s * (w / 2 - 0.15) - 0.1, x1: a + s * (w / 2 - 0.15) + 0.1, z0: D / 2 + dep - 0.25, z1: D / 2 + dep - 0.05, y0: 0, y1: x.h || 2.7, ext: true });
      plan.porchDeck = { x0: a - w / 2, x1: a + w / 2, z0: D / 2, z1: D / 2 + dep, y: plan.base };
      break;
    }
    case 'veranda': {
      const dep = x.depth || 1.6, deckY = plan.base, w = W + 0.2;
      both(0, (lod) => {
        const p = [P(lod ? bx(w, deckY, dep) : cbox(w, deckY, dep, 0.02), WOOD.oak, { tex: TEX.planks }, { y: deckY / 2, z: D / 2 + dep / 2 })];
        const n = Math.max(2, Math.round(W / 2.6));
        for (let i = 0; i <= n; i++) {
          const px = -W / 2 + 0.12 + ((W - 0.24) * i) / n;
          if (x.roof) p.push(...K.column(2.55, 0.08, { color: x.white ? TRIM.white : KC.timber, square: true, lod }).map((g) => place(g, { x: px, y: deckY, z: D / 2 + dep - 0.12 })));
          else p.push(P(cbox(0.16, 0.25, 0.16, 0.02), WALL.stone, {}, { x: px, y: 0.1, z: D / 2 + dep - 0.15 }));
        }
        if (x.rail && !lod) for (const [a0, a1] of [[-W / 2 + 0.2, (ent ? ent.a : 0) - 0.8], [(ent ? ent.a : 0) + 0.8, W / 2 - 0.2]]) if (a1 - a0 > 0.4) p.push(...K.railing(a1 - a0, 0.85, { color: x.white ? TRIM.white : C.trim }).map((g) => place(g, { x: (a0 + a1) / 2, y: deckY, z: D / 2 + dep - 0.08 })));
        if (x.roof) {
          const rf = K.shedRoof(w, dep, { pitch: 0.22, over: 0.25, dir: -1, color: C.roof, wallColor: C.walls[0].color, lod, tex: S.roof.tex ?? TEX.shingle });
          p.push(...[rf.parts[0], ...rf.parts.slice(-2)].map((g) => place(g, { y: deckY + 2.55, z: D / 2 + dep / 2 })));
          p.push(P(cbox(w, 0.16, 0.12, 0.02), x.white ? TRIM.white : C.trim, {}, { y: deckY + 2.5, z: D / 2 + dep - 0.12 }));
        }
        // steps down from the deck at the door
        if (ent) for (let k = 0; k < Math.round(deckY / 0.16); k++) { const hh = deckY - (k + 1) * (deckY / Math.round(deckY / 0.16)); if (hh > 0.02) p.push(P(cbox(1.4, hh, 0.32, 0.02), WOOD.oak, { tex: TEX.planks }, { x: ent.a, y: hh / 2, z: D / 2 + dep + 0.16 + k * 0.32 })); }
        return p;
      });
      plan.porchDeck = { x0: -w / 2, x1: w / 2, z0: D / 2, z1: D / 2 + dep, y: deckY };
      break;
    }
    case 'posts': {                                       // timber frame: posts at corners and beside every opening, top beam
      for (let fi = 0; fi < plan.floors.length; fi++) both(fi, (lod) => timberFrame(plan, fi, C, { braces: false, lod }));
      break;
    }
    case 'halftimber': both(x.floor, (lod) => timberFrame(plan, x.floor, C, { braces: true, lod })); break;
    case 'canopy': {
      if (!ent) break;
      const y = F0.y + ent.h + 0.35;
      both(0, (lod) => {
        const p = [];
        if (x.flat) p.push(P(lod ? bx(ent.w + 1.0, 0.12, 1.0) : cbox(ent.w + 1.0, 0.12, 1.0, 0.03), C.trim, {}, { x: ent.a, y, z: D / 2 + 0.5 }));
        else { const rf = K.shedRoof(ent.w + 0.8, 0.8, { pitch: 0.45, over: 0.15, dir: -1, color: C.roof, lod }); p.push(...[rf.parts[0], ...rf.parts.slice(-2)].map((g) => place(g, { x: ent.a, y: y - 0.1, z: D / 2 + 0.45 }))); }
        if (!lod) for (const s of [-1, 1]) p.push(P(K.arcTube(0.35, 0.03, 6, 1, 0, Math.PI / 2).rotateY(-Math.PI / 2), C.trim, {}, { x: ent.a + s * (ent.w / 2 + 0.3), y: y - 0.4, z: D / 2 }));
        return p;
      });
      break;
    }
    case 'balcony': {
      const F = plan.floors[x.floor];
      both(x.floor, (lod) => K.balcony(x.w, x.depth, { color: C.trim, slab: C.trim, rail: x.rail, railColor: x.rail === 'iron' ? KC.ironwork : C.trim, lod }).map((g) => place(g, { x: x.doorA ?? x.x, y: F.y, z: D / 2 })));
      const a = x.doorA ?? x.x;
      plan.balconies = plan.balconies || []; plan.balconies.push({ x0: a - x.w / 2 + 0.06, x1: a + x.w / 2 - 0.06, z0: D / 2, z1: D / 2 + x.depth - 0.08, y: F.y, floor: x.floor, room: x.room });
      walls.push({ x0: a - x.w / 2, x1: a + x.w / 2, z0: D / 2 + x.depth - 0.1, z1: D / 2 + x.depth, y0: F.y, y1: F.y + 1.0 });
      for (const s of [-1, 1]) walls.push({ x0: a + s * x.w / 2 - 0.05, x1: a + s * x.w / 2 + 0.05, z0: D / 2, z1: D / 2 + x.depth, y0: F.y, y1: F.y + 1.0 });
      break;
    }
    case 'sign': {
      const name = b.name, F = plan.floors[0], sf = S.shopfront;
      if (sf) {
        const fy = F.y + 2.5, x0 = -W / 2 + 0.3, x1 = W / 2 - 0.3;
        both(0, (lod) => K.shopfront(x0, x1, fy, { color: sf.color, lod }).map((g) => place(g, { z: D / 2 - EXT / 2 })));
        if (sf.awning) both(0, (lod) => K.awning(W - 1.2, 1.3, { c1: sf.awning[0], c2: sf.awning[1], lod }).map((g) => place(g, { y: fy - 0.08, z: D / 2 + 0.12 })));
        const sm = K.signMesh(name, Math.min(W - 2.0, 6.0), 0.42, { bg: mixHex(CREAM, sf.color, 0.08), fg: sf.color });
        if (sm) { sm.position.set(0, fy + 0.275, D / 2 + 0.125); signs.push(sm); }
      } else {
        const y = F.y + (ent ? ent.h : 2.1) + 0.75;
        both(0, (lod) => [P(lod ? bx(3.2, 0.5, 0.08) : cbox(3.2, 0.5, 0.08, 0.02), C.trim, {}, { y, z: D / 2 + 0.04 })]);
        const sm = K.signMesh(name, 3.0, 0.4, { fg: TRIM.navy }); if (sm) { sm.position.set(0, y, D / 2 + 0.082); signs.push(sm); }
      }
      break;
    }
    case 'hsign': {
      const fi = Math.min(1, plan.floors.length - 1), y = plan.floors[fi].y + 0.3, a = W / 2 - 0.45;
      both(fi, (lod) => K.hangingSignFrame({ board: CREAM, w: 0.8, h: 0.55 }).map((g) => place(g, { x: a, y, z: D / 2, ry: 0 })));
      for (const s of [-1, 1]) { const sm = K.signMesh(b.name, 0.74, 0.49, { fg: S.shopfront?.color || TRIM.navy }); if (sm) { sm.position.set(a + s * 0.027, y - 0.325, D / 2 + 0.575); sm.rotation.y = s * Math.PI / 2; signs.push(sm); } }
      break;
    }
    case 'portico': {
      const w = x.w || 6, dep = x.depth || 2.4, F = plan.floors[1] || plan.floors[0], h = F.y - plan.base - 0.05, cy = plan.base;
      both(0, (lod) => {
        const p = [P(lod ? bx(w + 0.6, plan.base, dep + 0.3) : cbox(w + 0.6, plan.base, dep + 0.3, 0.02), C.plinth, { tex: TEX.stone }, { y: plan.base / 2, z: D / 2 + dep / 2 })];
        for (let i = 0; i < 4; i++) p.push(...K.column(h, 0.2, { color: C.trim, lod }).map((g) => place(g, { x: -w / 2 + 0.3 + ((w - 0.6) * i) / 3, y: cy, z: D / 2 + dep - 0.3 })));
        p.push(P(lod ? bx(w + 0.4, 0.4, dep + 0.2) : cbox(w + 0.4, 0.4, dep + 0.2, 0.03), C.trim, {}, { y: cy + h + 0.2, z: D / 2 + dep / 2 - 0.05 }));
        const tri = new THREE.Shape(); tri.moveTo(-w / 2 - 0.2, 0); tri.lineTo(w / 2 + 0.2, 0); tri.lineTo(0, 1.2); tri.closePath();
        const g = new THREE.ExtrudeGeometry(tri, { depth: 0.3, bevelEnabled: false }); g.translate(0, 0, -0.15);
        p.push(P(g, C.trim, {}, { y: cy + h + 0.4, z: D / 2 + dep - 0.25 }));
        if (!lod) p.push(P(new THREE.CircleGeometry(0.32, 20), CREAM, {}, { y: cy + h + 0.82, z: D / 2 + dep - 0.095 }), P(new THREE.TorusGeometry(0.33, 0.04, 6, 20), METAL.brass, {}, { y: cy + h + 0.82, z: D / 2 + dep - 0.09 }));
        // the balcony rail on top
        if (!lod) p.push(...K.railing(w, 0.9, { color: C.trim }).map((g2) => place(g2, { y: cy + h + 0.4, z: D / 2 + dep - 0.1 })));
        return p;
      });
      for (let i = 0; i < 4; i++) { const px = -w / 2 + 0.3 + ((w - 0.6) * i) / 3; walls.push({ x0: px - 0.22, x1: px + 0.22, z0: D / 2 + dep - 0.52, z1: D / 2 + dep - 0.08, y0: 0, y1: h, ext: true }); }
      plan.porchDeck = { x0: -w / 2 - 0.3, x1: w / 2 + 0.3, z0: D / 2, z1: D / 2 + dep + 0.15, y: plan.base };
      break;
    }
    case 'tower': {
      const tw = 2.4, y0 = plan.wallTop, H = 2.4;
      ctx.roof0.push(...towerParts(C, tw, H, 0).map((g) => place(g, { y: y0, z: -0.6 })));
      ctx.roof1.push(...towerParts(C, tw, H, 1).map((g) => place(g, { y: y0, z: -0.6 })));
      break;
    }
    default: break;
  }
}
function towerParts(C, tw, H, lod) {
  const p = [], base = 2.0;
  p.push(P(lod ? bx(tw, base + H, tw) : cbox(tw, base + H, tw, 0.04), C.walls[C.walls.length - 1].color, { tex: TEX.plaster }, { y: (base + H) / 2 }));
  p.push(P(lod ? bx(tw + 0.3, 0.18, tw + 0.3) : cbox(tw + 0.3, 0.18, tw + 0.3, 0.04), C.trim, {}, { y: base + H }));
  for (const ry of [0, Math.PI, Math.PI / 2, -Math.PI / 2]) {
    // one clock face built facing +z, then turned onto its side of the tower
    const face = [P(new THREE.CircleGeometry(0.72, lod ? 12 : 28), CREAM, { emit: 0.35 }, { z: 0.004 })];
    if (!lod) {
      face.push(P(new THREE.TorusGeometry(0.74, 0.06, 6, 28), METAL.brass, {}, { z: 0.01 }));
      face.push(P(bx(0.05, 0.5, 0.02), INK, {}, { y: 0.22, z: 0.02 }), P(bx(0.06, 0.36, 0.02), INK, {}, { x: 0.13, y: -0.07, z: 0.025, rz: 2.2 }));
      for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; face.push(P(bx(0.04, 0.1, 0.02), INK, {}, { x: Math.sin(a) * 0.6, y: Math.cos(a) * 0.6, z: 0.015, rz: -a })); }
    }
    p.push(...face.map((g) => place(place(g, { y: base + H * 0.55, z: tw / 2 + 0.01 }), { ry })));
  }
  const cone = K.frustumRoof(tw + 0.5, tw + 0.5, 0, 0, 2.2, { color: C.roof, trim: C.trim, caps: !lod, tex: TEX.shingle, lod });
  p.push(...cone.parts.map((g) => place(g, { y: base + H + 0.09 })));
  if (!lod) { p.push(P(K.cbox(0.06, 0.9, 0.06, 0.01), METAL.brass, {}, { y: base + H + 2.6 })); p.push(P(new THREE.SphereGeometry(0.1, 8, 6), METAL.brass, {}, { y: base + H + 2.4 })); }
  return p;
}
// timber framing on every wall of one storey: posts at the corners and both sides of every opening, top and bottom
// rails, braces in the wider blank panels. Window-aware, so no timber ever crosses glass.
function timberFrame(plan, fi, C, { braces, lod }) {
  const out = [], F = plan.floors[fi], W = plan.W, D = plan.D, tc = KC.timber, y0 = fi === 0 ? (plan.style.plinthH ?? 0.35) : F.y - SLAB + 0.2, y1 = F.top - (fi === plan.floors.length - 1 ? 0.0 : SLAB) - 0.02, d = 0.035;
  for (const side of ['s', 'n', 'e', 'w']) {
    const along = side === 's' || side === 'n', len = along ? W : D, sgn = side === 's' || side === 'e' ? 1 : -1;
    const ops = plan.openings.filter((o) => o.floor === fi && o.side === side).map((o) => [o.a - o.w / 2 - 0.12, o.a + o.w / 2 + 0.12, F.y + o.sill + o.h]);
    const posts = new Set([-len / 2 + 0.07, len / 2 - 0.07]);
    for (const [a0, a1] of ops) { posts.add(a0 - 0.0); posts.add(a1 + 0.0); }
    const sorted = [...posts].sort((a, b) => a - b);
    for (let i = 0; i < sorted.length - 1; i++) { const a = sorted[i], c = sorted[i + 1]; if (c - a > 2.4 && !ops.some(([p, q]) => (a + c) / 2 > p && (a + c) / 2 < q)) posts.add((a + c) / 2); }
    const mk = (w, h, a, y, rz = 0) => { const tr = along ? { x: sgn > 0 ? a : -a, y, z: sgn * (D / 2 + d / 2 + 0.002), ry: sgn > 0 ? 0 : Math.PI, rz } : { x: sgn * (W / 2 + d / 2 + 0.002), y, z: sgn > 0 ? -a : a, ry: sgn * Math.PI / 2, rz }; return P(bx(w, h, d), tc, { tex: TEX.wood }, tr); };
    // (positions along the side are given in that side's wall frame: x to the right seen from outside)
    const toFrame = (a) => (side === 's' ? a : side === 'n' ? -a : side === 'e' ? -a : a);
    for (const a of posts) out.push(mk(0.14, y1 - y0, toFrame(a) * (side === 's' ? 1 : 1), (y0 + y1) / 2));
    out.push(mk(len + 0.04, 0.14, 0, y1 - 0.07), mk(len + 0.04, 0.14, 0, y0 + 0.07));
    if (!braces) continue;
    const sortedP = [...posts].sort((a, b) => a - b), mid = F.y + 0.85;
    for (let i = 0; i < sortedP.length - 1; i++) {
      const a = sortedP[i] + 0.07, c = sortedP[i + 1] - 0.07, m = (a + c) / 2; if (c - a < 0.5) continue;
      if (ops.some(([p, q]) => m > p && m < q)) continue;
      out.push(mk(c - a, 0.12, toFrame(m), mid));
      if (lod) continue;
      const hh = mid - 0.06 - (y0 + 0.14), L = Math.hypot(c - a, hh), ang = Math.atan2(hh, c - a) * (i % 2 ? 1 : -1);
      out.push(mk(0.11, L, toFrame(m), y0 + 0.14 + hh / 2, Math.PI / 2 + ang * (side === 's' || side === 'w' ? 1 : -1)));
    }
  }
  return out;
}

// ================================================================ layout: collision walls, walkable floors, stair data
function buildLayout(b, plan) {
  const walls = [...b.exterior.walls], walk = [], stairPoints = [];
  // partitions (the same geometry the interior draws)
  for (const ln of partitionLines(plan)) for (const pc of ln.pieces) walls.push(pc.box);
  // floors of rooms (minus stair holes)
  for (const q of plan.rooms) {
    const rects = roomFloorRects(plan, q);
    for (const r of rects) walk.push({ ...r, y: q.y, floor: q.floor, room: q.id });
  }
  // door thresholds (interior doors, open links, entrances)
  for (const ln of partitionLines(plan)) for (const o of ln.openings) {
    const rr = ln.axis === 'x' ? { x0: o.s0, x1: o.s1, z0: ln.c - INT / 2 - 0.01, z1: ln.c + INT / 2 + 0.01 } : { x0: ln.c - INT / 2 - 0.01, x1: ln.c + INT / 2 + 0.01, z0: o.s0, z1: o.s1 };
    walk.push({ ...rr, y: plan.floors[ln.floor].y, floor: ln.floor, threshold: true });
  }
  for (const o of plan.openings.filter((q) => q.kind === 'door')) {
    const F = plan.floors[o.floor];
    walk.push({ x0: o.a - o.w / 2, x1: o.a + o.w / 2, z0: plan.D / 2 - EXT - LIN - 0.01, z1: plan.D / 2 + (o.entrance ? Math.max(0.36, 0.34 * Math.round(plan.base / 0.18)) : 0.02), y: F.y, floor: o.floor, threshold: true });
  }
  if (plan.porchDeck) walk.push({ ...plan.porchDeck, floor: 0, outside: true });
  for (const bal of plan.balconies || []) walk.push({ ...bal, outside: true });
  // stairs
  const st = plan.stair;
  if (st) {
    for (const f of st.flights) {
      const core = st.cores.find((q) => q.floor === f.floor);
      const r1 = st.rect(0, f.run1, st.s1[0], st.s1[1]), landR = st.rect(f.run1, st.len, -st.wid / 2, st.wid / 2), r2 = st.rect(f.run1 - f.run2, f.run1, st.s2[0], st.s2[1]);
      const axis = st.d[0] !== 0 ? 'x' : 'z', dirIn = st.d[0] !== 0 ? st.d[0] : st.d[1];
      const yl = f.y0 + f.n1 * f.rise;
      // ramps: y0 at the foot, y1 at the head, dir = the way it rises along its axis (local frame)
      walk.push({ ...r1, axis, dir: dirIn, y0: f.y0, y1: yl, floor: f.floor, stair: true });
      walk.push({ ...landR, y: yl, floor: f.floor, stair: true, landing: true });
      walk.push({ ...r2, axis, dir: -dirIn, y0: yl, y1: f.y1, floor: f.floor, stair: true });
      if (f.floor === 0) {                                 // the closed space under the landing and the second flight
        walls.push({ ...landR, y0: f.y0, y1: yl - 0.02, stair: true });
        if (f.run1 - f.ext > 0.05) walls.push({ ...st.rect(f.ext, f.run1, st.s2[0], st.s2[1]), y0: f.y0, y1: yl - 0.3, stair: true });
      }
      // the spine wall between the flights, and the core's own railings on the top storey
      const sp = st.rect(0, f.run1, -0.05, 0.05);
      walls.push({ ...sp, y0: f.y0, y1: f.y1, stair: true });
      const [bx0, bz0] = st.toXZ(0.35, (st.s1[0] + st.s1[1]) / 2), [tx, tz] = st.toXZ(Math.max(0.3, f.run1 - f.run2 - 0.3), (st.s2[0] + st.s2[1]) / 2);
      stairPoints.push({ id: `stairs:${f.floor}:up`, x: bx0, y: f.y0, z: bz0, ry: st.ryIn, floor: f.floor, to: f.floor + 1, room: core.id, label: 'Go Upstairs' });
      stairPoints.push({ id: `stairs:${f.floor + 1}:down`, x: tx, y: f.y1, z: tz, ry: st.ryIn, floor: f.floor + 1, to: f.floor, room: st.cores.find((q) => q.floor === f.floor + 1).id, label: 'Go Downstairs' });
    }
    const topF = plan.floors.length - 1, f = st.flights[st.flights.length - 1];
    if (f) { const rr = st.rect(0, 0.06, st.s1[0], st.s1[1]); walls.push({ ...rr, y0: plan.floors[topF].y, y1: plan.floors[topF].y + 1.0, stair: true }); const sp = st.rect(0, f.run1, -0.05, 0.05); walls.push({ ...sp, y0: plan.floors[topF].y, y1: plan.floors[topF].y + 1.0, stair: true }); }
  }
  return { walls, walk, stairPoints };
}
// the floor of a room, minus the stair hole (upper floors of the core keep only the arrival strip)
function roomFloorRects(plan, q) {
  const c = q.c;
  if (q.kind !== 'stair' || !plan.stair) return [{ x0: c.x0, x1: c.x1, z0: c.z0, z1: c.z1 }];
  // the arrival strip: where the flight from the storey below ends short of the open end (n odd: one more riser below the landing)
  const st = plan.stair, f = st.flights[Math.max(0, q.floor - 1)]; const ext = f ? f.ext : 0;
  return ext > 0.05 ? [st.rect(0, ext, st.s2[0], st.s2[1])] : [];
}
// interior partitions: shared room edges merged into straight lines, with door and opening gaps
function partitionLines(plan) {
  if (plan._lines) return plan._lines;
  const lines = [];
  const groups = new Map();
  for (const e of plan.edges) { if (e.merge) continue; const k = e.floor + '|' + e.axis + '|' + e.c.toFixed(3); if (!groups.has(k)) groups.set(k, []); groups.get(k).push(e); }
  // dedupe (A-B and B-A both exist): keep edges whose A is on the low side
  for (const [k, list0] of groups) {
    const list = list0.filter((e) => (e.axis === 'z' ? Math.abs(e.A.x1 - e.c) < EPS : Math.abs(e.A.z1 - e.c) < EPS)).sort((p, q) => p.a0 - q.a0);
    const merged = [];
    for (const e of list) { const m = merged[merged.length - 1]; if (m && e.a0 <= m.a1 + 1e-3) { m.a1 = Math.max(m.a1, e.a1); m.edges.push(e); } else merged.push({ a0: e.a0, a1: e.a1, edges: [e] }); }
    for (const m of merged) {
      const e0 = m.edges[0], fi = e0.floor, F = plan.floors[fi], axis = e0.axis, c = e0.c;
      const lim = axis === 'x' ? plan.W / 2 - EXT : plan.D / 2 - EXT;
      let a0 = m.a0, a1 = m.a1;
      const atExt0 = a0 <= -lim - EXT + EPS + 1e-6 || a0 <= -lim + 1e-6, atExt1 = a1 >= lim + EXT - EPS - 1e-6 || a1 >= lim - 1e-6;
      a0 = atExt0 ? -lim : a0 - (axis === 'x' ? INT / 2 - 0.003 : 0); a1 = atExt1 ? lim : a1 + (axis === 'x' ? INT / 2 - 0.003 : 0);
      const h = F.ceil - (axis === 'z' ? 0.002 : 0);
      const openings = m.edges.flatMap((e) => e.ops.map((o) => ({ s0: o.s0, s1: o.s1, h: o.h, door: o.door, open: o.open, A: e.A, B: e.B })));
      // the pieces, split at room boundaries so each face takes its room's colour
      const cuts = new Set([a0, a1]); for (const e of m.edges) { cuts.add(Math.max(a0, e.a0)); cuts.add(Math.min(a1, e.a1)); }
      const holes = openings.map((o) => ({ s0: o.s0 - a0, s1: o.s1 - a0, y0: 0, y1: o.h }));
      const rects = K.wallRects(a1 - a0, h, holes);
      const pieces = [];
      const cutList = [...cuts].sort((p, q) => p - q);
      for (const [s0, s1, y0, y1] of rects) {
        // split at cuts
        const pts = [a0 + s0, ...cutList.filter((x) => x > a0 + s0 + 1e-3 && x < a0 + s1 - 1e-3), a0 + s1];
        for (let i = 0; i < pts.length - 1; i++) {
          const p0 = pts[i], p1 = pts[i + 1], mid = (p0 + p1) / 2;
          const e = m.edges.find((q) => mid >= q.a0 - 1e-3 && mid <= q.a1 + 1e-3) || m.edges[0];
          const box = axis === 'x' ? { x0: p0, x1: p1, z0: c - INT / 2, z1: c + INT / 2, y0: F.y + y0, y1: F.y + y1 } : { x0: c - INT / 2, x1: c + INT / 2, z0: p0, z1: p1, y0: F.y + y0, y1: F.y + y1 };
          pieces.push({ box, lo: e.A, hi: e.B });
        }
      }
      lines.push({ floor: fi, axis, c, a0, a1, pieces, openings, edges: m.edges });
    }
  }
  plan._lines = lines; return lines;
}

// ================================================================ interior geometry (built when first shown)
function buildInterior(b) {
  disposeInterior(b);
  const plan = b.plan, st = plan.stair, mat = mlMat();
  const perFloor = plan.floors.map(() => []);
  // floors, ceilings (slab undersides), linings, skirting
  for (const q of plan.rooms) {
    const P0 = perFloor[q.floor], rects = q.kind === 'stair' && q.floor === 0 ? [{ ...q.c }] : roomFloorRects(plan, q);
    for (const r of rects) {
      const w = r.x1 - r.x0, d = r.z1 - r.z0, cx = (r.x0 + r.x1) / 2, cz = (r.z0 + r.z1) / 2;
      // extend the finish under the partitions (to the wall centre lines) so floors meet without gaps
      const ex = (side) => (q.kind === 'stair' ? 0 : q.ext[side] ? LIN : INT / 2);
      const fw = w + ex('w') + ex('e'), fd = d + ex('n') + ex('s'), fcx = cx + (ex('e') - ex('w')) / 2, fcz = cz + (ex('s') - ex('n')) / 2;
      P0.push(P(bx(fw, FIN, fd), q.floorCol, { tex: q.floorTex, wuv: true }, { x: fcx, y: q.y - FIN / 2, z: fcz }));
      if (q.floor > 0) P0.push(P(bx(fw, SLAB - FIN, fd), KC.ceiling, { tex: TEX.plaster }, { x: fcx, y: q.y - FIN - (SLAB - FIN) / 2, z: fcz }));
      else P0.push(P(bx(fw, q.y - FIN, fd), shadeHex(KC.plinth, 0.9), {}, { x: fcx, y: (q.y - FIN) / 2, z: fcz }));
    }
    if (q.kind === 'stair' || plan.style.walls[0].mat === 'glass') continue;
    // linings on the exterior sides (with the window and door holes) and skirting boards
    const F = plan.floors[q.floor];
    for (const side of ['s', 'n', 'e', 'w']) {
      if (!q.ext[side]) continue;
      const along = side === 's' || side === 'n';
      const a0 = along ? Math.max(q.x0, -plan.W / 2 + EXT) : Math.max(q.z0, -plan.D / 2 + EXT), a1 = along ? Math.min(q.x1, plan.W / 2 - EXT) : Math.min(q.z1, plan.D / 2 - EXT);
      const cpos = side === 's' ? plan.D / 2 - EXT - LIN / 2 : side === 'n' ? -plan.D / 2 + EXT + LIN / 2 : side === 'e' ? plan.W / 2 - EXT - LIN / 2 : -plan.W / 2 + EXT + LIN / 2;
      const ops = plan.openings.filter((o) => o.floor === q.floor && o.side === side && o.a + o.w / 2 > a0 && o.a - o.w / 2 < a1)
        .map((o) => ({ s0: o.a - o.w / 2 - a0, s1: o.a + o.w / 2 - a0, y0: o.sill, y1: o.sill + (o.style === 'arched' ? o.h - o.w / 2 : o.h) }));
      const lr = K.wallRun({ axis: along ? 'x' : 'z', c: cpos, a0, a1, y0: q.y, h: q.h, t: LIN, openings: ops, color: q.iwall, tex: TEX.plaster, collide: false });
      P0.push(...lr.parts);
      // window reveals (the inner part of the opening) take the room colour too
      const skC = WOOD.white, inward = side === 's' || side === 'e' ? -1 : 1;
      const sk = K.wallRun({ axis: along ? 'x' : 'z', c: cpos + inward * (LIN / 2 + 0.01), a0, a1, y0: q.y, h: 0.09, t: 0.02, openings: ops.filter((o) => o.y0 < 0.1), color: skC, collide: false });
      P0.push(...sk.parts);
    }
  }
  // partitions
  for (const ln of partitionLines(plan)) {
    const P0 = perFloor[ln.floor];
    for (const pc of ln.pieces) {
      const bb = pc.box, lo = lin3(pc.lo.iwall), hi = lin3(pc.hi.iwall), w = bb.x1 - bb.x0, h = bb.y1 - bb.y0, d = bb.z1 - bb.z0;
      const fn = ln.axis === 'x' ? (x, y, z, nx, ny, nz) => (nz > 0.5 ? hi : nz < -0.5 ? lo : mixLin(lo, hi)) : (x, y, z, nx) => (nx > 0.5 ? hi : nx < -0.5 ? lo : mixLin(lo, hi));
      P0.push(P(bx(w, h, d), fn, { tex: TEX.plaster, wuv: true }, { x: (bb.x0 + bb.x1) / 2, y: (bb.y0 + bb.y1) / 2, z: (bb.z0 + bb.z1) / 2 }));
      if (bb.y0 - plan.floors[ln.floor].y < 0.05) for (const s of [-1, 1]) {        // skirting on both faces
        if (ln.axis === 'x') P0.push(P(bx(w, 0.09, 0.02), WOOD.white, {}, { x: (bb.x0 + bb.x1) / 2, y: bb.y0 + 0.045, z: ln.c + s * (INT / 2 + 0.01) }));
        else P0.push(P(bx(0.02, 0.09, d), WOOD.white, {}, { x: ln.c + s * (INT / 2 + 0.01), y: bb.y0 + 0.045, z: (bb.z0 + bb.z1) / 2 }));
      }
    }
    for (const o of ln.openings) {
      const a = (o.s0 + o.s1) / 2, w = o.s1 - o.s0, y = plan.floors[ln.floor].y;
      const fr = ln.axis === 'x' ? { x: a, y, z: ln.c, ry: 0 } : { x: ln.c, y, z: a, ry: Math.PI / 2 };
      if (o.door) {
        const du = K.doorUnit('panel', w, DIM.doorH, { t: INT, colors: { frame: WOOD.white, innerFrame: WOOD.white, door: WOOD.white, threshold: WOOD.oak } });
        P0.push(...K.onWall(du.frame, fr));
      } else {                                            // a cased opening
        for (const s of [-1, 1]) {
          const z = s * (INT / 2 + 0.02);
          P0.push(...K.onWall([P(bx(w + 0.16, 0.1, 0.03), WOOD.white, {}, { y: o.h + 0.05, z }), P(bx(0.08, o.h, 0.03), WOOD.white, {}, { x: -w / 2 - 0.04, y: o.h / 2, z }), P(bx(0.08, o.h, 0.03), WOOD.white, {}, { x: w / 2 + 0.04, y: o.h / 2, z })], fr));
        }
        P0.push(...K.onWall([P(bx(w, 0.02, INT), WOOD.white, {}, { y: o.h - 0.01 }), P(bx(w, 0.012, INT + 0.02), WOOD.oak, { tex: TEX.planks }, { y: 0.006 })], fr));
      }
    }
  }
  // inside the outside doors: the leaf side casings are part of doorUnit; add the window boards (in windowUnit)
  // stairs
  if (st) for (const f of st.flights) {
    const P0 = perFloor[f.floor], tread = DIM.tread, closed = f.floor === 0;
    const place1 = (u, v) => { const [x, z] = st.toXZ(u, v); return { x, z }; };
    const v1 = (st.s1[0] + st.s1[1]) / 2, v2 = (st.s2[0] + st.s2[1]) / 2, fw = st.s1[1] - st.s1[0] - 0.02;
    const fl1 = K.stairFlight(f.n1, f.rise, tread, fw, { rail: 0, closed });
    const p1 = place1(0, v1); P0.push(...fl1.map((g) => place(g, { x: p1.x, y: f.y0, z: p1.z, ry: st.ryIn })));
    // half landing (a thick slab on posts) and the second flight
    const yl = f.y0 + f.n1 * f.rise, lr = st.rect(f.run1, st.len, -st.wid / 2, st.wid / 2);
    P0.push(P(cbox(lr.x1 - lr.x0, 0.12, lr.z1 - lr.z0, 0.015), KC.stairTread, { tex: TEX.wood }, { x: (lr.x0 + lr.x1) / 2, y: yl - 0.06, z: (lr.z0 + lr.z1) / 2 }));
    if (closed) P0.push(P(bx(lr.x1 - lr.x0 - 0.02, yl - 0.12, lr.z1 - lr.z0 - 0.02), WOOD.white, {}, { x: (lr.x0 + lr.x1) / 2, y: f.y0 + (yl - 0.12 - f.y0) / 2, z: (lr.z0 + lr.z1) / 2 }));
    else P0.push(P(bx(lr.x1 - lr.x0 - 0.02, 0.2, lr.z1 - lr.z0 - 0.02), WOOD.white, {}, { x: (lr.x0 + lr.x1) / 2, y: yl - 0.22, z: (lr.z0 + lr.z1) / 2 }));
    const fl2 = K.stairFlight(f.n2, f.rise, tread, fw, { rail: 0, closed: false });
    const p2 = place1(f.run1, v2);
    P0.push(...fl2.map((g) => place(g, { x: p2.x, y: yl, z: p2.z, ry: st.ryIn + Math.PI })));
    if (closed && f.run1 - f.ext > 0.05) {               // ground storey: close the space under the second flight
      const ur = st.rect(f.ext, f.run1, st.s2[0], st.s2[1]);
      P0.push(P(bx(ur.x1 - ur.x0 - 0.02, yl - 0.32 - f.y0, ur.z1 - ur.z0 - 0.02), WOOD.white, {}, { x: (ur.x0 + ur.x1) / 2, y: f.y0 + (yl - 0.32 - f.y0) / 2, z: (ur.z0 + ur.z1) / 2 }));
    }
    // spine wall between the flights, capped with a handrail
    const sp = st.rect(0, f.run1, -0.05, 0.05);
    P0.push(P(bx(sp.x1 - sp.x0, f.y1 - f.y0 + (f.floor === plan.floors.length - 2 ? 1.0 : 0), sp.z1 - sp.z0), WOOD.white, {}, { x: (sp.x0 + sp.x1) / 2, y: (f.y0 + f.y1 + (f.floor === plan.floors.length - 2 ? 1.0 : 0)) / 2, z: (sp.z0 + sp.z1) / 2 }));
  }
  if (st) {                                              // top storey: a rail across the open stairwell
    const topF = plan.floors[plan.floors.length - 1], f = st.flights[st.flights.length - 1];
    const r = st.rect(0, 0.06, st.s1[0], st.s1[1]), w = Math.max(r.x1 - r.x0, r.z1 - r.z0);
    const ry = st.ryIn;
    const [cx, cz] = st.toXZ(0.03, (st.s1[0] + st.s1[1]) / 2);
    perFloor[topF.i].push(...K.railing(w, 0.95, { color: WOOD.white, top: WOOD.walnut }).map((g) => place(g, { x: cx, y: topF.y, z: cz, ry })));
    const sp = st.rect(0, f.run1, -0.05, 0.05);
    perFloor[topF.i].push(P(cbox(Math.max(sp.x1 - sp.x0, 0.1) + 0.04, 0.06, Math.max(sp.z1 - sp.z0, 0.1) + 0.04, 0.015), WOOD.walnut, {}, { x: (sp.x0 + sp.x1) / 2, y: topF.y + 1.0, z: (sp.z0 + sp.z1) / 2 }));
  }
  // balcony thresholds and furniture
  // furniture; ceiling lamps go in a separate mesh per floor so the cut-away view can hide them with the ceiling
  const perCeil = plan.floors.map(() => []);
  for (const o of (b.editing ? [] : b.furnishing)) {
    const q = plan.room(o.room); if (!q) continue;
    const g = furnitureGeometry(o.id, { colors: o.colors, material: o.material }).clone();
    (BY_ID[o.id]?.placeOn === 'ceiling' ? perCeil : perFloor)[q.floor].push(place(g, { x: o.x, y: o.y, z: o.z, ry: o.ry, s: o.s || 1 }));
  }
  b.interiorMeshes = [];
  plan.floors.forEach((F, i) => {
    for (const [list, ceil] of [[perFloor[i], false], [perCeil[i], true]]) {
      if (!list.length) continue;
      const m = new THREE.Mesh(merge(list), mat); m.name = (ceil ? 'interior-ceiling' : 'interior-floor') + i; m.receiveShadow = true; m.castShadow = !ceil; m.userData.floor = i; m.userData.ceil = ceil;
      b.interior.add(m); b.interiorMeshes.push(m);
    }
  });
  // interior door leaves (separate meshes on hinges; their open/closed state lives in b.doors and survives rebuilds)
  b.interiorDoors = [];
  for (const sp of b.innerDoorSpecs) {
    const du = K.doorUnit('panel', sp.w, DIM.doorH, { t: INT, colors: { door: WOOD.white } });
    const d = makeDoor(b, { id: sp.id, frame: sp.frame, leaf: du.leaves[0], swingIn: sp.swingIn, wallT: INT, floor: sp.floor, room: sp.room, open: sp.api.open, api: sp.api });
    d.pivot.userData.floor = sp.floor; b.interior.add(d.pivot); b.interiorDoors.push(d);
  }
  b.interiorBuilt = true;
  b.interiorTris = b.interiorMeshes.reduce((a, m) => a + tris(m.geometry), 0);
  if (b.cutaway != null) setCutaway(b, b.cutaway);
}
const lin3 = (hex) => hexToLin(hex);
const mixLin = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2];

function setCutaway(b, level) {
  b.cutaway = level;
  const ex = b.exterior;
  if (level == null) {
    ex.mesh0.geometry.setDrawRange(0, Infinity); b.lod.autoUpdate = true; if (ex.glassMesh) ex.glassMesh.visible = true;
    for (const d of ex.doorObjs) d.pivot.visible = true; for (const s of ex.signs) s.visible = true;
    if (b.interiorBuilt) { for (const m of b.interiorMeshes) m.visible = true; for (const d of b.interiorDoors) d.pivot.visible = true; }
    return;
  }
  const L = Math.max(0, Math.min(level, b.plan.floors.length - 1));
  ex.mesh0.geometry.setDrawRange(0, ex.counts[L]);
  if (ex.glassMesh) ex.glassMesh.visible = false;
  b.lod.autoUpdate = false; b.lod.levels[0].object.visible = true; b.lod.levels[1].object.visible = false;
  for (const d of ex.doorObjs) d.pivot.visible = d.floor <= L;
  for (const s of ex.signs) s.visible = L >= 1;
  if (b.interiorBuilt) { for (const m of b.interiorMeshes) m.visible = m.userData.ceil ? m.userData.floor < L : m.userData.floor <= L; for (const d of b.interiorDoors) d.pivot.visible = d.floor <= L; }
}
function disposeInterior(b) {
  if (b.interiorMeshes) for (const m of b.interiorMeshes) { m.geometry.dispose(); m.removeFromParent(); }
  if (b.interiorDoors) for (const d of b.interiorDoors) { d.mesh.geometry.dispose(); d.pivot.removeFromParent(); d.api.pivot = null; }
  b.interiorMeshes = []; b.interiorDoors = []; b.interiorBuilt = false;
}
// interior doors: where they are and which way they swing (known from the plan, before any mesh exists)
function innerDoorSpecs(b, plan) {
  const out = [], priv = (q) => (['bedroom', 'bathroom', 'study', 'storage', 'office', 'backroom'].includes(q.kind) ? 1 : 0);
  for (const ln of partitionLines(plan)) for (const o of ln.openings) {
    if (!o.door) continue;
    const a = (o.s0 + o.s1) / 2, w = o.s1 - o.s0, y = plan.floors[ln.floor].y;
    const frame = ln.axis === 'x' ? { x: a, y, z: ln.c, ry: 0 } : { x: ln.c, y, z: a, ry: Math.PI / 2 };
    const intoHi = priv(o.B) >= priv(o.A), id = `door:${ln.floor}:${o.A.id}-${o.B.id}`, room = (intoHi ? o.B : o.A).id;
    out.push({ id, frame, w, floor: ln.floor, swingIn: !intoHi, room, api: { id, open: true, pos: b.toWorld(frame.x, y + 1.0, frame.z), room, floor: ln.floor, exterior: false, toggle() { this.open = !this.open; return this.open; }, setOpen(v) { this.open = !!v; } } });
  }
  return out;
}
function disposeMeshes(b) {
  disposeInterior(b);
  if (b.exterior) { if (b.exterior.glassMesh) b.exterior.glassMesh.geometry.dispose(); b.exterior.mesh0.geometry.dispose(); b.exterior.mesh1.geometry.dispose(); for (const d of b.exterior.doorObjs) d.mesh.geometry.dispose(); for (const s of b.exterior.signs) { s.geometry.dispose(); s.material.dispose(); } }
  if (b.lod) b.lod.removeFromParent(); if (b.interior) b.interior.removeFromParent();
}
function disposeAll(b) { disposeMeshes(b); b.group.removeFromParent(); }

// ================================================================ furnishing (Part 6.1): the room layout solver
// Room info used by the auto-layout and by the placement editor: the clear rectangle, door gaps and windows on each
// edge, and zones kept free (in front of doors, the stair core).
export function roomInfo(b, q) {
  const plan = b.plan, c = q.c, doors = [], windows = [], blocked = [];
  const edgeOf = (axis, pos) => (axis === 'x' ? (Math.abs(pos - q.z0) < 0.2 ? 'n' : Math.abs(pos - q.z1) < 0.2 ? 's' : null) : (Math.abs(pos - q.x0) < 0.2 ? 'w' : Math.abs(pos - q.x1) < 0.2 ? 'e' : null));
  for (const ln of partitionLines(plan)) {
    if (ln.floor !== q.floor) continue;
    for (const o of ln.openings) {
      if (o.A !== q && o.B !== q) continue;
      const edge = edgeOf(ln.axis, ln.c); if (!edge) continue;
      doors.push({ edge, a0: o.s0, a1: o.s1, open: !!o.open });
      const dep = o.open ? 1.1 : 0.95;
      if (edge === 'n') blocked.push({ x0: o.s0 - 0.1, x1: o.s1 + 0.1, z0: c.z0, z1: c.z0 + dep, why: 'door' });
      if (edge === 's') blocked.push({ x0: o.s0 - 0.1, x1: o.s1 + 0.1, z0: c.z1 - dep, z1: c.z1, why: 'door' });
      if (edge === 'w') blocked.push({ x0: c.x0, x1: c.x0 + dep, z0: o.s0 - 0.1, z1: o.s1 + 0.1, why: 'door' });
      if (edge === 'e') blocked.push({ x0: c.x1 - dep, x1: c.x1, z0: o.s0 - 0.1, z1: o.s1 + 0.1, why: 'door' });
    }
  }
  for (const o of plan.openings) {
    if (o.room !== q || o.floor !== q.floor) continue;
    const edge = o.side;
    if (o.kind === 'door') {
      doors.push({ edge, a0: o.a - o.w / 2, a1: o.a + o.w / 2 });
      const dep = 1.2;
      if (edge === 's') blocked.push({ x0: o.a - o.w / 2 - 0.2, x1: o.a + o.w / 2 + 0.2, z0: c.z1 - dep, z1: c.z1, why: 'door' });
    } else windows.push({ edge, a0: o.a - o.w / 2, a1: o.a + o.w / 2, sill: o.sill, top: o.sill + o.h });
  }
  if (q.kind === 'stair') blocked.push({ ...c, why: 'stairs' });
  return { id: q.id, kind: q.kind, floor: q.floor, y: q.y, h: q.h, c, doors, windows, blocked };
}
export function footprint(def, o) {
  const s = o.s || 1, w = def.size[0] * s, d = def.size[2] * s, cs = Math.abs(Math.cos(o.ry)), sn = Math.abs(Math.sin(o.ry));
  const hx = (w * cs + d * sn) / 2, hz = (w * sn + d * cs) / 2;
  return { x0: o.x - hx, x1: o.x + hx, z0: o.z - hz, z1: o.z + hz };
}
const overlap = (a, b, m = 0) => a.x0 < b.x1 - m && a.x1 > b.x0 + m && a.z0 < b.z1 - m && a.z1 > b.z0 + m;
const EDGE_RY = { n: 0, s: Math.PI, w: Math.PI / 2, e: -Math.PI / 2 };
const edgeLen = (c, e) => (e === 'n' || e === 's' ? c.x1 - c.x0 : c.z1 - c.z0);
const edgeRange = (c, e) => (e === 'n' || e === 's' ? [c.x0, c.x1] : [c.z0, c.z1]);
function againstWall(info, e, a, def, s = 1) {
  const c = info.c, d = def.size[2] * s;
  if (e === 'n') return { x: a, z: c.z0 + d / 2 + 0.005, ry: 0 };
  if (e === 's') return { x: a, z: c.z1 - d / 2 - 0.005, ry: Math.PI };
  if (e === 'w') return { x: c.x0 + d / 2 + 0.005, z: a, ry: Math.PI / 2 };
  return { x: c.x1 - d / 2 - 0.005, z: a, ry: -Math.PI / 2 };
}
// can a piece stand here? (shared by the auto-layout and the placement editor)
export function fits(info, def, o, placed, { ignore = [] } = {}) {
  const c = info.c, s = o.s || 1, h = def.size[1] * s;
  if (def.placeOn === 'wall') {
    const e = o.edge; if (!e) return false;
    const [r0, r1] = edgeRange(c, e), w = def.size[0] * s, a0 = o.a - w / 2, a1 = o.a + w / 2;
    if (a0 < r0 + 0.03 || a1 > r1 - 0.03) return false;
    if (o.yRel + h > info.h - 0.04 || o.yRel < 0) return false;
    for (const dd of info.doors) if (dd.edge === e && a1 > dd.a0 - 0.08 && a0 < dd.a1 + 0.08 && o.yRel < 2.3) return false;
    if (!def.window) for (const wn of info.windows) if (wn.edge === e && a1 > wn.a0 - 0.12 && a0 < wn.a1 + 0.12 && o.yRel < wn.top + 0.1 && o.yRel + h > wn.sill - 0.15) return false;
    for (const p of placed) {
      if (ignore.includes(p) || p === o) continue;
      const pd = BY_ID[p.id];
      if (p.on === 'wall' && p.edge === e) { const pw = pd.size[0] * (p.s || 1); if (a1 > p.a - pw / 2 - 0.05 && a0 < p.a + pw / 2 + 0.05 && o.yRel < p.yRel + pd.size[1] * (p.s || 1) && o.yRel + h > p.yRel) return false; }
      if (p.on === 'floor' && pd.layer !== 'rug' && p.edge === e && !def.window) { const fp = footprint(pd, p), pa0 = e === 'n' || e === 's' ? fp.x0 : fp.z0, pa1 = e === 'n' || e === 's' ? fp.x1 : fp.z1; if (a1 > pa0 && a0 < pa1 && p.y - info.y + pd.size[1] * (p.s || 1) > o.yRel - 0.02) return false; }
      if (p.on === 'floor' && pd.layer !== 'rug' && def.window && p.edge === e) {   // curtains: the side panels must not be blocked by tall pieces
        const fp = footprint(pd, p), pa0 = e === 'n' || e === 's' ? fp.x0 : fp.z0, pa1 = e === 'n' || e === 's' ? fp.x1 : fp.z1;
        const panelHit = (pa0 < a0 + 0.35 && pa1 > a0) || (pa0 < a1 && pa1 > a1 - 0.35); if (panelHit && pd.size[1] * (p.s || 1) > 0.6) return false;
      }
    }
    return true;
  }
  if (def.placeOn === 'ceiling') return true;
  const fp = footprint(def, o);
  if (fp.x0 < c.x0 - 0.005 || fp.x1 > c.x1 + 0.005 || fp.z0 < c.z0 - 0.005 || fp.z1 > c.z1 + 0.005) return false;
  const rug = def.layer === 'rug';
  for (const bl of info.blocked) { if (rug && bl.why === 'door') continue; if (overlap(fp, bl, 0.0)) return false; }
  if (!rug) {
    // windows: a piece against a wall must stay under the sill
    for (const wn of info.windows) {
      const e = wn.edge, near = e === 'n' ? fp.z0 < c.z0 + 0.2 : e === 's' ? fp.z1 > c.z1 - 0.2 : e === 'w' ? fp.x0 < c.x0 + 0.2 : fp.x1 > c.x1 - 0.2;
      if (!near) continue;
      const a0 = e === 'n' || e === 's' ? fp.x0 : fp.z0, a1 = e === 'n' || e === 's' ? fp.x1 : fp.z1;
      if (a1 > wn.a0 - 0.05 && a0 < wn.a1 + 0.05 && (def.winH ?? h) > wn.sill - 0.02) return false;
    }
  }
  for (const p of placed) {
    if (ignore.includes(p) || p === o || p.on !== 'floor') continue;
    const pd = BY_ID[p.id]; if ((pd.layer === 'rug') !== rug) continue;
    if (overlap(fp, footprint(pd, p), rug ? 0.0 : -0.03)) return false;
  }
  return true;
}
function autoFurnish(b) {
  const plan = b.plan, out = [];
  let uid = 1;
  for (const q of plan.rooms) {
    if (q.kind === 'stair') continue;
    const info = roomInfo(b, q), r = rng(plan.seed + hashStr(q.id));
    const recipe = recipeFor(q, plan.key);
    const pal = roomPalette(q, r);
    const placed = [], tags = {};
    const mainDoorEdge = (info.doors.slice().sort((x, y) => (y.a1 - y.a0) - (x.a1 - x.a0))[0] || {}).edge || 's';
    const opp = { n: 's', s: 'n', e: 'w', w: 'e' };
    const edgesBy = (pref) => {
      const all = ['n', 's', 'w', 'e'];
      const byLen = all.slice().sort((x, y) => edgeLen(info.c, y) - edgeLen(info.c, x));
      if (pref === 'far') return [opp[mainDoorEdge], ...byLen.filter((e) => e !== opp[mainDoorEdge])];
      if (pref === 'near') return [mainDoorEdge, ...byLen.filter((e) => e !== mainDoorEdge)];
      if (pref === 'long') return byLen;
      if (pref === 'short') return byLen.slice().reverse();
      const free = (e) => edgeLen(info.c, e) - info.windows.filter((w) => w.edge === e).reduce((a, w) => a + w.a1 - w.a0, 0) - info.doors.filter((d) => d.edge === e).reduce((a, d) => a + d.a1 - d.a0, 0);
      return all.slice().sort((x, y) => free(y) - free(x));
    };
    const mk = (id, extra) => {
      const def = BY_ID[id]; if (!def) return null;
      const colors = {}; for (const k of def.colorable) if (pal[k]) colors[k] = pal[k];
      return { uid: `${q.id}.${uid++}`, id, x: 0, y: q.y, z: 0, ry: 0, s: extra.s || 1, colors, material: def.defaults.wood !== undefined ? pal.woodKey : null, on: 'floor', room: q.id, floor: q.floor, ...extra };
    };
    const tryWall = (id, ent) => {
      const def = BY_ID[id], s = ent.s || 1, w = def.size[0] * s;
      for (const e of edgesBy(ent.edge || 'any')) {
        const [r0, r1] = edgeRange(info.c, e); if (r1 - r0 < w + 0.04) continue;
        const cands = []; const mid = (r0 + r1) / 2;
        if (ent.pos === 'corner') { for (let a = r0 + w / 2 + 0.02; a <= r1 - w / 2 - 0.02; a += 0.1) cands.push(a); for (let a = r1 - w / 2 - 0.02; a >= r0 + w / 2 + 0.02; a -= 0.1) cands.push(a); }
        else { for (let k = 0; k < 60; k++) { const a = mid + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 0.1; if (a - w / 2 >= r0 + 0.02 && a + w / 2 <= r1 - 0.02) cands.push(a); } }
        for (const a of cands) {
          if (def.placeOn === 'wall') { const o = mk(id, { on: 'wall', edge: e, a, yRel: def.mountY ?? 1.4 }); if (fits(info, def, o, placed)) return finishWall(o, info, def); continue; }
          const pos = againstWall(info, e, a, def, s), o = mk(id, { ...pos, edge: e, a, s });
          if (fits(info, def, o, placed)) return o;
        }
      }
      return null;
    };
    const place1 = (ent) => {
      let id = ent.id; if (ent.pick) id = ent.pick[Math.floor(r() * ent.pick.length)];
      if (id === 'painting') id = PAINTINGS[Math.floor(r() * PAINTINGS.length)];
      if (ent.onlyShop && !ent.onlyShop.includes(plan.key)) return [];
      if (ent.unless && (tags[ent.unless] || []).length) return [];
      const def = BY_ID[id]; const res = [];
      const pool = ent.of ? (tags[ent.of] || []).filter((p) => !ent.only || ent.only.includes(p.id)) : null;
      const at = ent.at, of = ent.of ? (ent.each ? pool : pool.slice(0, 1)) : [null];
      if (ent.of && !of.length) return [];
      for (const X of of) {
        const Xs = X ? [X] : [null];
        for (const T of Xs) {
          if (at === 'run') { res.push(...placeRun(ent)); continue; }
          if (!def) continue;
          let o = null;
          if (at === 'wall') o = tryWall(id, ent) || (ent.fallback ? tryWall(ent.fallback, ent) : null);
          else if (at === 'facing' && T) o = facingPlace(id, T, ent);
          else if (at === 'front' && T) o = frontOf(id, T, ent);
          else if (at === 'beside' && T) { for (const sd of ent.side === 2 ? [-1, 1] : [ent.side || 1]) { const p = besideOf(id, T, sd, ent); if (p) { placed.push(p); res.push(p); } } continue; }
          else if (at === 'around' && T) { res.push(...around(id, T, ent)); continue; }
          else if (at === 'on' && T) o = onTop(id, T, ent);
          else if (at === 'above' && T) o = aboveOf(id, T, ent);
          else if (at === 'centre') o = centre(id, ent);
          else if (at === 'corner') o = corner(id, ent);
          else if (at === 'windows') { res.push(...curtains(id)); continue; }
          else if (at === 'ceiling') o = ceiling(id, T, ent);
          else if (at === 'grid') { res.push(...grid(id, ent)); continue; }
          if (o) { if (o.on !== 'surface') placed.push(o); res.push(o); }
        }
      }
      return res;
    };
    const finishWall = (o, info2, def) => { const pos = againstWall(info2, o.edge, o.a, { size: [0, 0, def.size[2] * (o.s || 1)] }); o.x = pos.x; o.z = pos.z; o.ry = pos.ry; o.y = q.y + o.yRel; return o; };
    const facingPlace = (id, T, ent) => {
      const def = BY_ID[id], e = opp[T.edge]; if (!e) return null; const [r0, r1] = edgeRange(info.c, e), w = def.size[0];
      for (let k = 0; k < 40; k++) { const a = T.a + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 0.1; if (a - w / 2 < r0 || a + w / 2 > r1) continue; const o = mk(id, { ...againstWall(info, e, a, def), edge: e, a }); if (fits(info, def, o, placed)) return o; }
      return null;
    };
    const frontOf = (id, T, ent) => {
      const def = BY_ID[id], Td = BY_ID[T.id], s = ent.s || 1, gap = ent.gap ?? 0.4, dist = (Td.size[2] * (T.s || 1)) / 2 + gap + (def.size[2] * s) / 2;
      const fx = Math.sin(T.ry), fz = Math.cos(T.ry);
      for (const sh of [0, 0.1, -0.1, 0.2, -0.2, 0.3, -0.3]) {
        const o = mk(id, { x: T.x + fx * dist + fz * sh, z: T.z + fz * dist - fx * sh, ry: ent.layer === 'rug' ? T.ry : gap < 0 ? T.ry + Math.PI : T.ry, s });
        if (def.layer === 'rug') o.ry = T.ry;
        if (fits(info, def, o, placed, { ignore: gap < 0 ? [T] : [] })) return o;
      }
      return null;
    };
    const besideOf = (id, T, sd, ent) => {
      const def = BY_ID[id], Td = BY_ID[T.id]; if (!T.edge) return null;
      const a = T.a + sd * ((Td.size[0] * (T.s || 1)) / 2 + def.size[0] / 2 + 0.05);
      const o = mk(id, { ...againstWall(info, T.edge, a, def), edge: T.edge, a });
      return fits(info, def, o, placed) ? o : null;
    };
    const around = (id, T, ent) => {
      const def = BY_ID[id], Td = BY_ID[T.id], s = T.s || 1, tw = Td.size[0] * s, td = Td.size[2] * s, res = [], n = ent.n || 4;
      const seats = [];
      if (Td.id === 'table_round' || Math.abs(tw - td) < 0.05) { const R = tw / 2 + def.size[2] / 2 - 0.1; for (let i = 0; i < n; i++) { const a = T.ry + (i / n) * Math.PI * 2 + (n === 2 ? Math.PI / 2 : Math.PI / 4); seats.push([Math.sin(a) * R, Math.cos(a) * R, a + Math.PI]); } }
      else {
        const per = Math.max(1, Math.min(Math.floor(n / 2), Math.floor(tw / 0.55))), off = td / 2 + def.size[2] / 2 - 0.12;
        for (const sd of [1, -1]) for (let i = 0; i < per; i++) { const lx = -tw / 2 + (tw * (i + 0.5)) / per; seats.push(rot(lx, sd * off, T.ry, sd > 0 ? Math.PI : 0)); }
        if (n > per * 2) for (const sd of [1, -1]) { const lx = sd * (tw / 2 + def.size[2] / 2 - 0.1); seats.push(rot(lx, 0, T.ry, sd > 0 ? -Math.PI / 2 : Math.PI / 2)); }
      }
      for (const [dx, dz, ry] of seats.slice(0, n)) {
        const o = mk(id, { x: T.x + dx, z: T.z + dz, ry, tagOf: T.uid });
        if (fits(info, def, o, placed, { ignore: [T] })) { placed.push(o); res.push(o); }
      }
      return res;
    };
    const rot = (lx, lz, ry, add) => [lx * Math.cos(ry) + lz * Math.sin(ry), -lx * Math.sin(ry) + lz * Math.cos(ry), ry + add];
    const onTop = (id, T, ent) => {
      const def = BY_ID[id], Td = BY_ID[T.id], sf = Td.surfaces && Td.surfaces[0]; if (!sf) return null;
      const used = out.concat(res0).filter((p) => p.on === T.uid);
      const s = T.s || 1, offs = [0, -0.3, 0.3, -0.15, 0.15, -0.4, 0.4];
      for (const k of offs) {
        const lx = k * sf.w * s; if (Math.abs(lx) + def.size[0] / 2 > (sf.w * s) / 2 + 0.01) continue;
        if (def.size[2] > sf.d * s + 0.05) continue;
        if (used.some((p) => Math.abs(p.lx - lx) < (BY_ID[p.id].size[0] + def.size[0]) / 2)) continue;
        const [dx, dz] = rot(lx, 0, T.ry, 0);
        return mk(id, { x: T.x + dx, y: T.y + sf.y * s, z: T.z + dz, ry: T.ry, on: T.uid, lx });
      }
      return null;
    };
    const aboveOf = (id, T, ent) => {
      const def = BY_ID[id], Td = BY_ID[T.id]; if (!T.edge) return null;
      const yRel = Math.max(def.mountY ?? 1.4, T.y - q.y + Td.size[1] * (T.s || 1) + 0.18);
      const o = mk(id, { on: 'wall', edge: T.edge, a: T.a, yRel });
      return fits(info, def, o, placed) ? finishWall(o, info, def) : null;
    };
    const centre = (id, ent) => {
      const def = BY_ID[id], c = info.c, cx = (c.x0 + c.x1) / 2, cz = (c.z0 + c.z1) / 2, s = ent.s || 1;
      if (ent.minFree && Math.min(c.x1 - c.x0, c.z1 - c.z0) < ent.minFree) return null;
      const longX = c.x1 - c.x0 >= c.z1 - c.z0;
      const ry = ent.axis === 'long' ? (longX ? Math.PI / 2 : 0) : longX ? 0 : Math.PI / 2;
      for (let k = 0; k < 49; k++) {
        const dx = ((k % 7) - 3) * 0.2, dz = (Math.floor(k / 7) - 3) * 0.2;
        const o = mk(id, { x: cx + dx, z: cz + dz, ry, s });
        if (fits(info, def, o, placed)) return o;
      }
      return null;
    };
    // a free corner — or, when windows or doors take the corners, the nearest free spot slid along either wall
    const corner = (id, ent) => {
      const def = BY_ID[id], c = info.c, s = ent.s || 1, hw = (def.size[0] * s) / 2 + 0.03, hd = (def.size[2] * s) / 2 + 0.03;
      const cs = [[c.x0, c.z0, 1, 1, 'n', 'w'], [c.x1, c.z0, -1, 1, 'n', 'e'], [c.x0, c.z1, 1, -1, 's', 'w'], [c.x1, c.z1, -1, -1, 's', 'e']];
      const order = cs.map((p, i) => [p, ((r() * 4) | 0) + i * 0.01]).sort((a2, b2) => a2[1] - b2[1]).map((p) => p[0]);
      for (const slide of [0, 0.3, 0.6, 0.9, 1.2, 1.5]) for (const [cx, cz, sx, sz, ez, ex] of order) for (const along of slide ? ['x', 'z'] : ['x']) {
        // back to the z-wall (sliding along x), or back to the x-wall (sliding along z)
        const toZ = along === 'x', e = toZ ? ez : ex, ry0 = EDGE_RY[e];
        const w2 = toZ ? hw : hd, d2 = toZ ? hd : hw;
        const x = cx + sx * ((toZ ? w2 : d2) + (toZ ? slide : 0)), z = cz + sz * ((toZ ? d2 : w2) + (toZ ? 0 : slide));
        const o = mk(id, { x, z, ry: ry0, s, ...(slide ? { edge: e, a: toZ ? x : z } : {}) });
        if (!toZ) { o.ry = EDGE_RY[ex]; const fp = { x: cx + sx * (hd), z: cz + sz * (hw + slide) }; o.x = fp.x; o.z = fp.z; }
        if (!fits(info, def, o, placed)) continue;
        if (ent.facing && tags[ent.facing] && tags[ent.facing].length) { const t = tags[ent.facing][0], ry = Math.atan2(t.x - o.x, t.z - o.z), r0 = o.ry; o.ry = ry; if (!fits(info, def, o, placed)) o.ry = r0; }
        return o;
      }
      return null;
    };
    const curtains = (id) => {
      const def = BY_ID[id], res = [];
      for (const wn of info.windows) {
        if (wn.top > info.h - 0.2 && id === 'curtain_long') continue;
        const a = (wn.a0 + wn.a1) / 2, yRel = id === 'curtain_cafe' ? wn.sill + 0.05 : Math.max(0.01, wn.top + 0.15 - def.size[1]);
        const o = mk(id, { on: 'wall', edge: wn.edge, a, yRel });
        if (fits(info, def, o, placed)) { finishWall(o, info, def); placed.push(o); res.push(o); }
      }
      return res;
    };
    const ceiling = (id, T, ent) => {
      const c = info.c; let x = (c.x0 + c.x1) / 2, z = (c.z0 + c.z1) / 2;
      if (T) { x = T.x; z = T.z; }
      return mk(id, { x, y: q.y + q.h, z, ry: 0, on: 'ceiling' });
    };
    const grid = (id, ent) => {
      const def = BY_ID[id], s = ent.s || 1, c = info.c, res = [], m = 1.0;
      const rotd = ent.rotate ? Math.PI / 2 : 0;
      const w = (rotd ? def.size[2] : def.size[0]) * s, d = (rotd ? def.size[0] : def.size[2]) * s, [gx, gz] = ent.gap || [1.0, 1.0];
      const x0 = c.x0 + m, x1 = c.x1 - m, z0 = c.z0 + m, z1 = c.z1 - m;
      let cols = ent.cols || 2, rows = ent.rows || 2;
      while (cols > 1 && cols * w + (cols - 1) * gx > x1 - x0) cols--;
      while (rows > 1 && rows * d + (rows - 1) * gz > z1 - z0) rows--;
      const tw = cols * w + (cols - 1) * gx, td = rows * d + (rows - 1) * gz, ox = (x0 + x1) / 2 - tw / 2 + w / 2, oz = (z0 + z1) / 2 - td / 2 + d / 2;
      let ry = rotd;
      if (ent.face === 'far') { const fe = opp[mainDoorEdge]; ry = EDGE_RY[opp[fe]] ?? 0; }
      for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
        const o = mk(id, { x: ox + i * (w + gx), z: oz + j * (d + gz), ry, s });
        if (fits(info, def, o, placed)) { placed.push(o); res.push(o); }
      }
      return res;
    };
    const placeRun = (ent) => {
      const res = [];
      for (const e of edgesBy(ent.edge || 'far')) {
        const [r0, r1] = edgeRange(info.c, e); let cur = r0 + 0.02; const got = [];
        for (const id of ent.ids) {
          const def = BY_ID[id]; let ok = null;
          while (cur + def.size[0] <= r1 - 0.02) {
            const a = cur + def.size[0] / 2, o = mk(id, { ...againstWall(info, e, a, def), edge: e, a });
            if (fits(info, def, o, placed.concat(got))) { ok = o; break; }
            cur += 0.1;
          }
          if (ok) { got.push(ok); cur += def.size[0]; }
        }
        if (got.length >= Math.min(3, ent.ids.length)) { placed.push(...got); res.push(...got); return res; }
      }
      return res;
    };
    let res0 = [];
    for (const ent of recipe) {
      const got = place1(ent);
      if (!got.length && !ent.opt && ent.at !== 'windows') { /* a required piece did not fit: noted for the tests */ (b.layoutMisses = b.layoutMisses || []).push(q.id + ':' + (ent.id || ent.pick || ent.ids)); }
      if (ent.tag) tags[ent.tag] = (tags[ent.tag] || []).concat(got);
      res0.push(...got);
    }
    out.push(...res0);
  }
  // clean up helper fields that are not part of the save format
  return out.map((o) => { const { lx, tagOf, ...rest } = o; return rest; });
}
// a harmonious set of colours per room (fabric, accent, wood) from the room's seed
function roomPalette(q, r) {
  const fab = ['sage', 'teal', 'mustard', 'rose', 'navy', 'sky', 'coral', 'lilac', 'mint', 'terracotta'], woods = ['oak', 'walnut', 'light', 'honey', 'white', 'cherry'];
  const f = fab[Math.floor(r() * fab.length)]; let a = fab[Math.floor(r() * fab.length)]; if (a === f) a = 'cream';
  const woodKey = woods[Math.floor(r() * woods.length)];
  const p = { fabric: FABRIC[f], cushion: FABRIC[a], accent: FABRIC[a], bedding: FABRIC[f], woodKey };
  if (q.kind === 'kitchen' || q.kind === 'ckitchen') { p.body = FABRIC[['sage', 'mint', 'sky', 'cream', 'butter'].map((k) => k)[Math.floor(r() * 4)]] || FABRIC.sage; p.fabric = FABRIC[a]; }
  return p;
}

// ================================================================ showcase
// ?type=european (one building) | ?interior=<type> (its floors cut away, side by side) | default: every type in a street
export async function showcase(scene, ctx = {}) {
  const q = ctx.q || new URLSearchParams();
  const types = Object.keys(TYPES);
  if (q.get('night')) {                                  // a quick night check: windows and lanterns glow (aEmit)
    U.uNight.value = 1; scene.background = new THREE.Color(SKY_KEYS[0].zen);
    if (ctx.sun) { ctx.sun.intensity = 0.12; ctx.sun.color.set(SKY_KEYS[0].sun); } if (ctx.hemi) { ctx.hemi.intensity = 0.45; ctx.hemi.color.set(SKY_KEYS[0].amb[0]); ctx.hemi.groundColor.set(SKY_KEYS[0].amb[1]); }
  }
  const make = (type, x, z, facing = 0, id) => createBuilding({ id: id || 'show-' + type, type: type === 'greenhouse' ? 'community' : type, small: type === 'greenhouse', x, z, facing, name: SHOW_NAMES[type] }, { y: 0 });
  const stats = [];
  if (q.get('inside')) {                                // one building with its interior shown and every ceiling in place
    const bld = make(q.get('inside'), 0, 0, 0); bld.setInteriorVisible(true); scene.add(bld.group);
    if (q.get('night')) for (const L of bld.lights) if (L.kind === 'room') { const pl = new THREE.PointLight(L.color, 2.2, L.range, 1.6); pl.position.set(L.x, L.y, L.z); scene.add(pl); }
    window.__mlTest = { rooms: bld.rooms.map((r) => [r.id, r.local]) };
    return { info: `${bld.type}: inside view` , update(dt) { bld.update(dt); } };
  }
  if (q.get('interior')) {
    const type = q.get('interior'), probe = make(type, 0, 0);
    const n = probe.plan.floors.length, gap = probe.plan.W + 4; probe.dispose();
    for (let i = 0; i < n; i++) {
      const bld = make(type, (i - (n - 1) / 2) * gap, 0, 0, q.get('id') || 'show-' + type);
      bld.setInteriorVisible(true); bld.setFloorCutaway(i); scene.add(bld.group);
      stats.push(`floor ${i}: interior ${bld.interiorTris} tris`);
      if (i === 0) window.__mlTest = { type, misses: bld.layoutMisses || [], rooms: bld.rooms.length, furn: bld.furnishing.length, interiorTris: bld.interiorTris, ext0: bld.exterior.tris0, ext1: bld.exterior.tris1 };
    }
    return { info: `${type}: ${n} floors cut away\n` + stats.join('\n') + (window.__mlTest.misses.length ? '\nmissing: ' + window.__mlTest.misses.join(', ') : '') };
  }
  const list = q.get('types') ? q.get('types').split(',') : types, cols = +(q.get('cols') || 6), gap = +(q.get('gap') || 18);
  const all = [];
  list.forEach((t, i) => {
    const x = ((i % cols) - (cols - 1) / 2) * gap, z = Math.floor(i / cols) * gap * 1.15;
    const bld = make(t, x, z, 0); scene.add(bld.group); all.push(bld);
    stats.push(`${t}: ${bld.exterior.tris0}/${bld.exterior.tris1}`);
  });
  if (q.get('lod') === '1' || q.get('lod') === '0') for (const bld of all) { const one = q.get('lod') === '1'; bld.lod.autoUpdate = false; bld.lod.levels[0].object.visible = !one; bld.lod.levels[1].object.visible = one; }
  window.__mlTest = { stats: all.map((bld) => ({ type: bld.type, lod0: bld.exterior.tris0, lod1: bld.exterior.tris1, misses: bld.layoutMisses || [] })) };
  let tAcc = 0;
  return { info: `buildings: ${list.length} types (LOD0/LOD1 tris)\n` + stats.join('  ') , update(dt) { tAcc += dt; for (const bld of all) bld.update(dt); } };
}
const SHOW_NAMES = { cafe: 'Meadow Café', bakery: 'Honeycrust Bakery', restaurant: 'Lantern Bistro', pizza: 'Sunny Slice', clothing: 'Thread & Bloom', grocery: 'Green Basket Grocer',
  flowershop: 'Petal Post', furniture: 'Cosy Corner', convenience: 'Corner Mart', bookshop: 'Inkwell Books', salon: 'Glow Salon', community: 'Town Hall', greenhouse: 'Meadow Greenhouse' };
