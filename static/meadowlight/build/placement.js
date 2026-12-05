// MEADOWLIGHT — the placement editor logic (Tutorial Part 6.3 - 6.6). No UI here: the building-editor screen calls
// these functions from its buttons and gestures. It moves, turns, scales, recolours, adds and stores furniture inside
// one building, checks every placement with the same rules the automatic furnishing uses (build/building.js fits()),
// and keeps an undo history. The furnishing is plain data, so it saves as JSON.
//
// A placed object: { uid, id, x, y, z, ry, s, colors, material, on, room, floor, edge?, a?, yRel? } in the building's
// LOCAL frame (metres; origin at the plot centre on the ground; +z = the front). on: 'floor' | 'wall' | 'ceiling' |
// the uid of the piece it stands on. Wall pieces also carry edge ('n','s','e','w' of their room), a (position along that
// wall) and yRel (height above the floor).
//
// Editing works on separate meshes (one per piece, sharing cached geometry); commit() merges the room back into one
// draw call per floor.
import * as THREE from 'three';
import { BY_ID, furnitureGeometry, resolveColors } from './furniture.js';
import { roomInfo, fits, footprint } from './building.js';
import { mlMat } from '../core/materials.js';
import { UI } from '../core/palette.js';

const SCALE_MIN = 0.6, SCALE_MAX = 1.6;
const EDGE_RY = { n: 0, s: Math.PI, w: Math.PI / 2, e: -Math.PI / 2 };

export function createPlacement({ building: b, scene = null, camera = null, inventory = null, floor = null, grid = 0 } = {}) {
  const plan = b.plan, ray = new THREE.Raycaster(), v2 = new THREE.Vector2(), mat = mlMat();
  const P = { building: b, objects: b.furnishing.map((o) => ({ ...o })), selected: null, floor: floor ?? (b.cutaway ?? 0), grid, history: [], future: [], meshes: new Map() };
  let lastOp = null, uidN = 1;
  for (const o of P.objects) { const n = +(String(o.uid).split('.').pop()) || 0; if (n >= uidN) uidN = n + 1; }

  // ------------------------------------------------ inventory (a { id: count } map, or an object with add/remove/count)
  const inv = {
    count: (id) => (!inventory ? Infinity : inventory.count ? inventory.count(id) : inventory[id] || 0),
    take: (id) => { if (!inventory) return true; if (inventory.remove) return inventory.remove(id, 1) !== false; if ((inventory[id] || 0) < 1) return false; inventory[id]--; return true; },
    give: (id) => { if (!inventory) return; if (inventory.add) inventory.add(id, 1); else inventory[id] = (inventory[id] || 0) + 1; },
  };

  // ------------------------------------------------ meshes (one per piece while editing)
  const sel = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(1, 1, 1)), new THREE.LineBasicMaterial({ color: UI.good, depthTest: false, transparent: true }));
  sel.renderOrder = 10; sel.visible = false; b.group.add(sel);
  function meshFor(o) {
    let m = P.meshes.get(o.uid);
    const g = furnitureGeometry(o.id, { colors: o.colors, material: o.material });
    if (!m) { m = new THREE.Mesh(g, mat); m.castShadow = m.receiveShadow = true; m.userData.uid = o.uid; b.group.add(m); P.meshes.set(o.uid, m); }
    else if (m.geometry !== g) m.geometry = g;               // cached geometry: never disposed here
    m.position.set(o.x, o.y, o.z); m.rotation.set(0, o.ry, 0); m.scale.setScalar(o.s || 1);
    m.visible = o.floor === P.floor;
    return m;
  }
  function syncAll() {
    for (const [uid, m] of P.meshes) if (!P.objects.find((o) => o.uid === uid)) { m.removeFromParent(); P.meshes.delete(uid); }
    for (const o of P.objects) meshFor(o);
    updateSel();
  }
  function updateSel() {
    const o = P.selected; if (!o) { sel.visible = false; return; }
    const d = BY_ID[o.id], s = o.s || 1;
    sel.visible = true; sel.position.set(o.x, o.y + (d.placeOn === 'ceiling' ? -d.size[1] * s / 2 : d.size[1] * s / 2), o.z); sel.rotation.set(0, o.ry, 0);
    sel.scale.set(d.size[0] * s + 0.04, d.size[1] * s + 0.04, d.size[2] * s + 0.04);
    if (d.placeOn === 'wall') sel.position.add(new THREE.Vector3(Math.sin(o.ry), 0, Math.cos(o.ry)).multiplyScalar(0));
    sel.material.color.set(P.valid() ? UI.good : UI.bad);
  }

  // ------------------------------------------------ history
  const snap = () => JSON.stringify(P.objects);
  function push(op) { if (op && lastOp === op) return; P.history.push(snap()); if (P.history.length > 80) P.history.shift(); P.future = []; lastOp = op; }
  P.undo = () => { if (!P.history.length) return false; P.future.push(snap()); restore(P.history.pop()); lastOp = null; return true; };
  P.redo = () => { if (!P.future.length) return false; P.history.push(snap()); restore(P.future.pop()); lastOp = null; return true; };
  function restore(json) { const uid = P.selected?.uid; P.objects = JSON.parse(json); P.selected = P.objects.find((o) => o.uid === uid) || null; syncAll(); }

  // ------------------------------------------------ queries
  const roomsOn = () => plan.rooms.filter((q) => q.floor === P.floor && q.kind !== 'stair');
  const roomAtLocal = (x, z) => roomsOn().find((q) => x >= q.c.x0 - 0.02 && x <= q.c.x1 + 0.02 && z >= q.c.z0 - 0.02 && z <= q.c.z1 + 0.02) || null;
  const childrenOf = (o) => P.objects.filter((p) => p.on === o.uid);
  P.setFloor = (level) => { P.floor = Math.max(0, Math.min(plan.floors.length - 1, level)); b.setFloorCutaway?.(P.floor); syncAll(); };
  P.select = (x) => { P.selected = x == null ? null : typeof x === 'string' ? P.objects.find((o) => o.uid === x) || null : x; lastOp = null; updateSel(); return P.selected; };
  // the piece under a screen point (ndc -1..1)
  P.pick = (nx, ny) => {
    if (!camera) return null;
    v2.set(nx, ny); ray.setFromCamera(v2, camera);
    const list = [...P.meshes.values()].filter((m) => m.visible), hit = ray.intersectObjects(list, false)[0];
    return hit ? P.objects.find((o) => o.uid === hit.object.userData.uid) || null : null;
  };
  // the floor point under a screen point (world x, z), on the storey being edited
  P.screenToFloor = (nx, ny) => {
    if (!camera) return null;
    v2.set(nx, ny); ray.setFromCamera(v2, camera);
    const y = b.groundY + plan.floors[P.floor].y, pl = new THREE.Plane(new THREE.Vector3(0, 1, 0), -y), out = new THREE.Vector3();
    return ray.ray.intersectPlane(pl, out) ? { x: out.x, z: out.z } : null;
  };

  // ------------------------------------------------ validity
  P.valid = (o = P.selected) => {
    if (!o) return false;
    const d = BY_ID[o.id], q = plan.room(o.room); if (!d || !q || q.kind === 'stair') return false;
    const info = roomInfo(b, q), others = P.objects.filter((p) => p !== o && p.room === o.room);
    if (d.placeOn === 'wall') return o.on === 'wall' && fits(info, d, o, others);
    if (d.placeOn === 'ceiling') return o.x >= q.c.x0 && o.x <= q.c.x1 && o.z >= q.c.z0 && o.z <= q.c.z1;
    if (o.on !== 'floor' && o.on !== 'ceiling' && o.on !== 'wall') {     // on a surface
      const host = P.objects.find((p) => p.uid === o.on); if (!host) return false;
      const hd = BY_ID[host.id], sf = hd.surfaces && hd.surfaces[0]; if (!sf) return false;
      const hs = host.s || 1, c = Math.cos(host.ry), sn = Math.sin(host.ry), dx = o.x - host.x, dz = o.z - host.z;
      const lx = dx * c - dz * sn, lz = dx * sn + dz * c, fp = footprint(d, { ...o, x: 0, z: 0, ry: o.ry - host.ry });
      if (Math.abs(lx) + (fp.x1 - fp.x0) / 2 > (sf.w * hs) / 2 + 0.02 || Math.abs(lz) + (fp.z1 - fp.z0) / 2 > (sf.d * hs) / 2 + 0.02) return false;
      for (const p of P.objects) if (p !== o && p.on === o.on) { const a = footprint(BY_ID[p.id], p), bb = footprint(d, o); if (a.x0 < bb.x1 && a.x1 > bb.x0 && a.z0 < bb.z1 && a.z1 > bb.z0) return false; }
      return true;
    }
    return fits(info, d, o, others.filter((p) => p.on === 'floor' || p.on === 'wall'), { ignore: childrenOf(o) });
  };

  // ------------------------------------------------ editing actions
  // move the selected piece so it sits at world (x, z): snaps to the wall for wall pieces, onto a surface under the
  // point for small pieces, otherwise to the floor; optional grid snap (P.grid metres, e.g. 0.25)
  P.moveTo = (wx, wz) => {
    const o = P.selected; if (!o) return false;
    push('move:' + o.uid);
    const p = b.toLocal(wx, 0, wz); let x = p.x, z = p.z;
    if (P.grid) { x = Math.round(x / P.grid) * P.grid; z = Math.round(z / P.grid) * P.grid; }
    const q = roomAtLocal(x, z) || plan.room(o.room); if (!q) return false;
    const d = BY_ID[o.id], ox = o.x, oz = o.z, ory = o.ry;
    o.room = q.id; o.floor = q.floor;
    if (d.placeOn === 'wall') {
      const c = q.c, dist = { n: Math.abs(z - c.z0), s: Math.abs(z - c.z1), w: Math.abs(x - c.x0), e: Math.abs(x - c.x1) };
      const e = Object.keys(dist).sort((m, n) => dist[m] - dist[n])[0], dd = d.size[2] * (o.s || 1);
      o.edge = e; o.a = e === 'n' || e === 's' ? x : z; o.yRel = o.yRel ?? d.mountY ?? 1.4; o.on = 'wall'; o.ry = EDGE_RY[e];
      o.x = e === 'w' ? c.x0 + dd / 2 + 0.005 : e === 'e' ? c.x1 - dd / 2 - 0.005 : o.a;
      o.z = e === 'n' ? c.z0 + dd / 2 + 0.005 : e === 's' ? c.z1 - dd / 2 - 0.005 : o.a;
      o.y = q.y + o.yRel;
    } else if (d.placeOn === 'ceiling') { o.x = x; o.z = z; o.y = q.y + q.h; o.on = 'ceiling'; }
    else {
      o.x = x; o.z = z; o.y = q.y; o.on = 'floor'; delete o.edge; delete o.a;
      // small pieces land on a table or shelf top under them
      if (d.placeOn === 'surface' || (d.size[1] < 0.6 && d.size[0] < 0.6 && d.category !== 'rug')) {
        const host = P.objects.find((h) => h !== o && h.floor === o.floor && h.on === 'floor' && BY_ID[h.id].surfaces?.length && inside(footprint(BY_ID[h.id], h), x, z));
        if (host) { const sf = BY_ID[host.id].surfaces[0]; o.on = host.uid; o.y = host.y + sf.y * (host.s || 1); }
      }
      // a piece that stands against a wall keeps its back to it when moved close to one
      const c = q.c, near = 0.25, dd = (d.size[2] * (o.s || 1)) / 2;
      if (o.on === 'floor' && d.layer !== 'rug') for (const [e, dist] of [['n', z - c.z0], ['s', c.z1 - z], ['w', x - c.x0], ['e', c.x1 - x]]) if (dist < dd + near && Math.abs(norm(o.ry - EDGE_RY[e])) < 0.01) {
        if (e === 'n') o.z = c.z0 + dd + 0.005; if (e === 's') o.z = c.z1 - dd - 0.005; if (e === 'w') o.x = c.x0 + dd + 0.005; if (e === 'e') o.x = c.x1 - dd - 0.005;
        o.edge = e; o.a = e === 'n' || e === 's' ? o.x : o.z;
      }
    }
    // things standing on it come along
    for (const ch of childrenOf(o)) { ch.x += o.x - ox; ch.z += o.z - oz; ch.y = o.y + BY_ID[o.id].surfaces[0].y * (o.s || 1); ch.room = o.room; ch.floor = o.floor; meshFor(ch); }
    if (o.ry !== ory) for (const ch of childrenOf(o)) meshFor(ch);
    meshFor(o); updateSel(); return P.valid();
  };
  P.moveBy = (dx, dz) => { const o = P.selected; if (!o) return false; const w = b.toWorld(o.x, 0, o.z), f = b.plot.facing || 0; return P.moveTo(w.x + dx * Math.cos(f) + dz * Math.sin(f), w.z - dx * Math.sin(f) + dz * Math.cos(f)); };
  // put the piece on the surface under it (a lamp onto the side table) — or back on the floor if there is none
  P.raiseToSurface = () => {
    const o = P.selected; if (!o) return false;
    const host = P.objects.find((h) => h !== o && h.floor === o.floor && h.on === 'floor' && BY_ID[h.id].surfaces?.length && inside(footprint(BY_ID[h.id], h), o.x, o.z));
    push('raise');
    if (host) { o.on = host.uid; o.y = host.y + BY_ID[host.id].surfaces[0].y * (host.s || 1); }
    else { o.on = 'floor'; o.y = plan.room(o.room).y; }
    meshFor(o); updateSel(); return P.valid();
  };
  P.rotate = (step = Math.PI / 2) => {
    const o = P.selected; if (!o || BY_ID[o.id].placeOn === 'wall') return false;
    push('rotate'); o.ry = norm(o.ry + step); delete o.edge;
    for (const ch of childrenOf(o)) { const dx = ch.x - o.x, dz = ch.z - o.z, c = Math.cos(step), s = Math.sin(step); ch.x = o.x + dx * c + dz * s; ch.z = o.z - dx * s + dz * c; ch.ry = norm(ch.ry + step); meshFor(ch); }
    meshFor(o); updateSel(); return P.valid();
  };
  P.scale = (f) => {
    const o = P.selected; if (!o || !BY_ID[o.id].scalable) return false;
    push('scale'); o.s = Math.max(SCALE_MIN, Math.min(SCALE_MAX, (o.s || 1) * f));
    meshFor(o); updateSel(); return P.valid();
  };
  P.setColor = (slot, hex) => {
    const o = P.selected; if (!o || !BY_ID[o.id].colorable.includes(slot)) return false;
    push(null); o.colors = { ...(o.colors || {}), [slot]: hex }; meshFor(o); return true;
  };
  P.setMaterial = (name) => {
    const o = P.selected; if (!o || !BY_ID[o.id].materials.includes(name)) return false;
    push(null); o.material = name; if (o.colors) delete o.colors.wood; meshFor(o); return true;
  };
  // add a piece from the inventory; at = world {x, z} (default: the middle of the first room on this floor)
  P.add = (id, at = null) => {
    const d = BY_ID[id]; if (!d) return null;
    if (inv.count(id) < 1 || !inv.take(id)) return null;
    push(null);
    const q = at ? roomAtLocal(b.toLocal(at.x, 0, at.z).x, b.toLocal(at.x, 0, at.z).z) || roomsOn()[0] : roomsOn()[0];
    const o = { uid: `p.${uidN++}`, id, x: (q.c.x0 + q.c.x1) / 2, y: q.y, z: (q.c.z0 + q.c.z1) / 2, ry: 0, s: 1, colors: {}, material: null, on: 'floor', room: q.id, floor: q.floor };
    P.objects.push(o); P.selected = o;
    const w = at || b.toWorld(o.x, 0, o.z); P.moveTo(w.x, w.z); lastOp = null;
    meshFor(o); updateSel(); return o;
  };
  // take the selected piece (and whatever stands on it) back to the inventory
  P.remove = () => {
    const o = P.selected; if (!o) return false;
    push(null);
    for (const x of [o, ...childrenOf(o)]) { inv.give(x.id); P.objects.splice(P.objects.indexOf(x), 1); }
    P.selected = null; syncAll(); return true;
  };
  // store everything in a room (default: the selected piece's room), or on this floor ('floor'), or all ('all')
  P.store = (scope = null) => {
    const roomId = scope && scope !== 'floor' && scope !== 'all' ? scope : P.selected?.room;
    const pick = (o) => (scope === 'all' ? true : scope === 'floor' ? o.floor === P.floor : o.room === roomId);
    const list = P.objects.filter(pick); if (!list.length) return 0;
    push(null); for (const o of list) { inv.give(o.id); P.objects.splice(P.objects.indexOf(o), 1); }
    P.selected = null; syncAll(); return list.length;
  };
  P.reset = () => { push(null); P.objects = b.defaultFurnishing().map((o) => ({ ...o })); P.selected = null; syncAll(); };
  P.serialize = () => ({ v: 1, building: b.id, type: b.type, custom: b.custom || null, objects: P.objects.map((o) => ({ ...o })) });
  P.load = (json) => {
    const data = typeof json === 'string' ? JSON.parse(json) : json; if (!data || !Array.isArray(data.objects)) return false;
    push(null);
    if (data.custom && JSON.stringify(data.custom) !== JSON.stringify(b.custom || null)) b.setCustom(data.custom);
    P.objects = data.objects.filter((o) => BY_ID[o.id] && plan.room(o.room)).map((o) => ({ ...o })); P.selected = null; syncAll(); return true;
  };
  // editing mode on/off: begin() shows the pieces as separate meshes; commit() merges them back into the room
  P.begin = () => { b.setEditing(true); b.setInteriorVisible(true); syncAll(); return P; };
  P.commit = () => {
    for (const m of P.meshes.values()) m.removeFromParent(); P.meshes.clear(); sel.visible = false;
    b.setFurnishing(P.objects); b.setEditing(false); b.setInteriorVisible(true); return P.serialize();
  };
  P.dispose = () => { for (const m of P.meshes.values()) m.removeFromParent(); P.meshes.clear(); sel.removeFromParent(); sel.geometry.dispose(); sel.material.dispose(); };
  P.info = (o = P.selected) => (o ? { ...o, name: BY_ID[o.id].name, colorable: BY_ID[o.id].colorable, materials: BY_ID[o.id].materials, scalable: BY_ID[o.id].scalable, colorsNow: resolveColors(BY_ID[o.id], o.colors, o.material), valid: P.valid(o) } : null);
  Object.defineProperty(P, 'objectsLive', { get: () => P.objects });
  return P;
}
const inside = (r, x, z) => x >= r.x0 && x <= r.x1 && z >= r.z0 && z <= r.z1;
const norm = (a) => { while (a > Math.PI) a -= Math.PI * 2; while (a <= -Math.PI) a += Math.PI * 2; return a; };
