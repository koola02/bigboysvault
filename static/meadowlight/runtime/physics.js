// MEADOWLIGHT — the world's solid shapes and the walking rules (Tutorial Parts 5.4, 10.1, 11). One spatial grid holds
// every collider: building wall boxes (with their height range, so a wall upstairs never blocks you downstairs), closed
// doors, tree trunks, big bushes, props and people (circles). Walkable surfaces: the terrain, roads and bridges, and
// inside buildings their floor rectangles and stair ramps. Deep water means swimming.
import { heightAt, waterLevelAt, slopeAt, groundAt } from '../world/terrain.js';
import { roadAt } from '../world/roads.js';

const CELL = 8;
export function createPhysics() {
  const boxes = new Map(), circles = new Map(), walks = [], buildings = [];
  const key = (i, j) => i * 100003 + j;
  const addTo = (map, x0, z0, x1, z1, v) => { for (let i = Math.floor(x0 / CELL); i <= Math.floor(x1 / CELL); i++) for (let j = Math.floor(z0 / CELL); j <= Math.floor(z1 / CELL); j++) { const k = key(i, j); let l = map.get(k); if (!l) map.set(k, (l = [])); l.push(v); } };
  const api = {
    addBox(b) { addTo(boxes, b.x0, b.z0, b.x1, b.z1, b); return b; },          // { x0,x1,z0,z1,y0,y1, door? }
    addCircle(c) { addTo(circles, c.x - c.r, c.z - c.r, c.x + c.r, c.z + c.r, c); return c; },   // { x, z, r, y0?, y1? }
    addBuilding(b) { buildings.push(b); for (const w of b.walls) api.addBox(w); for (const r of b.walk) walks.push({ ...r, b }); },
    get buildings() { return buildings; },
    boxesNear(x0, z0, x1, z1) {
      const out = new Set();
      for (let i = Math.floor(x0 / CELL); i <= Math.floor(x1 / CELL); i++) for (let j = Math.floor(z0 / CELL); j <= Math.floor(z1 / CELL); j++) { const l = boxes.get(key(i, j)); if (l) for (const b of l) if (!b.door || !b.door.open) out.add(b); }
      return [...out];
    },
    // the floor under a point for someone whose feet are at `yNow`: a building floor or stair (up to a step above), else
    // the ground (road surfaces and bridge decks included)
    floorAt(x, z, yNow = null) {
      // inside a building: its own floors and stair ramps (exact, also for turned buildings)
      for (const bd of buildings) {
        const f = bd.footprint; if (!f || x < f.x0 - 0.2 || x > f.x1 + 0.2 || z < f.z0 - 0.2 || z > f.z1 + 0.2) continue;
        const y = bd.floorAt(x, z, yNow == null ? 1e9 : yNow);
        if (y != null) return { y, stair: false, building: bd };
      }
      const rd = roadAt(x, z);
      if (rd && (rd.bridge || yNow == null || rd.y <= yNow + 0.6)) return { y: rd.y, road: rd.type, bridge: rd.bridge };
      return { y: heightAt(x, z), ground: true };
    },
    surfaceAt(x, z, y) {                                                 // for footsteps
      for (const bd of buildings) { const f = bd.footprint; if (f && x > f.x0 && x < f.x1 && z > f.z0 && z < f.z1 && bd.floorAt(x, z, y + 0.3) != null) return 'indoor'; }
      const rd = roadAt(x, z); if (rd) return rd.type === 'wood' ? 'wood' : rd.type === 'dirt' ? 'soil' : rd.type === 'garden' ? 'stone' : 'road';
      const g = groundAt(x, z); return g === 'pebbles' || g === 'rock' ? 'stone' : g === 'moss' ? 'grass' : g;
    },
    waterAt(x, z) { return waterLevelAt(x, z); },
    // push a moving body (x, z, radius r, feet y, height h) out of everything solid; returns true when it hit something
    resolve(e) {
      let hit = false;
      for (let pass = 0; pass < 2; pass++) {
        const i0 = Math.floor((e.x - 1) / CELL), i1 = Math.floor((e.x + 1) / CELL), j0 = Math.floor((e.z - 1) / CELL), j1 = Math.floor((e.z + 1) / CELL);
        for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) {
          const bl = boxes.get(key(i, j));
          if (bl) for (const b of bl) {
            if (b.door && b.door.open) continue;
            if (e.y + e.h < b.y0 + 0.05 || e.y > b.y1 - 0.25) continue;             // another storey's wall
            const cx = Math.max(b.x0, Math.min(b.x1, e.x)), cz = Math.max(b.z0, Math.min(b.z1, e.z)), dx = e.x - cx, dz = e.z - cz, d2 = dx * dx + dz * dz;
            if (d2 < e.r * e.r) {
              hit = true; if (b.door && e.onDoor) e.onDoor(b.door);
              if (d2 > 1e-8) { const d = Math.sqrt(d2), p = (e.r - d) / d; e.x += dx * p; e.z += dz * p; }
              else { const pushes = [[b.x0 - e.r - e.x, 0], [b.x1 + e.r - e.x, 0], [0, b.z0 - e.r - e.z], [0, b.z1 + e.r - e.z]].sort((a, c) => Math.abs(a[0] + a[1]) - Math.abs(c[0] + c[1]))[0]; e.x += pushes[0]; e.z += pushes[1]; }
            }
          }
          const cl = circles.get(key(i, j));
          if (cl) for (const c of cl) {
            if (c === e.self) continue; if (c.y0 != null && (e.y + e.h < c.y0 || e.y > c.y1)) continue;
            const dx = e.x - c.x, dz = e.z - c.z, d2 = dx * dx + dz * dz, m = e.r + c.r;
            if (d2 < m * m && d2 > 1e-8) { const d = Math.sqrt(d2), p = (m - d) / d; e.x += dx * p; e.z += dz * p; hit = true; }
          }
        }
      }
      // furniture inside buildings (the building keeps this list current when the home is redecorated)
      for (const b of buildings) {
        const f = b.footprint; if (!f || e.x < f.x0 - 1 || e.x > f.x1 + 1 || e.z < f.z0 - 1 || e.z > f.z1 + 1) continue;
        for (const o of b.obstacles || []) {
          if (e.y + e.h < o.y0 + 0.05 || e.y > o.y1 - 0.2) continue;
          const cx = Math.max(o.x0, Math.min(o.x1, e.x)), cz = Math.max(o.z0, Math.min(o.z1, e.z)), dx = e.x - cx, dz = e.z - cz, d2 = dx * dx + dz * dz;
          if (d2 < e.r * e.r && d2 > 1e-8) { const d = Math.sqrt(d2), p = (e.r - d) / d; e.x += dx * p; e.z += dz * p; hit = true; }
        }
      }
      return hit;
    },
    // can the ground at (x, z) be walked onto from height yNow? (cliffs, steep rock and the world's edge stop you)
    walkable(x, z, yNow) {
      if (Math.abs(x) > 312 || Math.abs(z) > 312) return false;
      const f = api.floorAt(x, z, yNow); if (!f.ground) return true;
      return slopeAt(x, z) < 0.42 || f.y < yNow + 0.15;
    },
  };
  return api;
}
