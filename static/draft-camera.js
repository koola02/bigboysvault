// The Draft Game's camera (release 82; Draft Game Assets/Indoor Camera Tutorials IC01-IC10, the standard for every
// building: Draft Game Assets/CAMERA-STANDARD.md). The owner: "Professional Indoor Camera System for Realistic Building
// Interiors ... indoor exploration feel natural, immersive, realistic, and comfortable".
//
//   - a third-person camera that picks its framing by where the player is: outdoors the player's own distance and height;
//     inside, a preset for the room the player stands in (bedroom, living room, kitchen, bathroom, shop, cafe,
//     restaurant, office, hallway, stairs, large hall), found from the plan's room hints and the space measured round
//     the player; every value eases to the next preset, so going in and out, room to room, is one smooth move;
//   - the player still steers it: turning (drag, touch, Q/E) everywhere; indoors, zoom and tilt are offsets from the
//     room's preset (so a small room stays close however far out you zoomed in the street);
//   - collision: never inside another building (an analytic ray against each building's box: cheap on a phone); it
//     comes in smoothly before an obstacle (a soft probe wider than the hard one) and eases back out; when pulled in it
//     looks down a little more, over what stopped it;
//   - inside the building you're in, the walls between you and the camera are lowered (draft-houses.js), so the camera
//     never needs to squeeze between walls: it keeps its preset and the room stays readable.
// Units are the map's squares (1 square = 1.47 m), as the rest of the 3D view.
export const CAMERA_PRESETS = {
  //            distance  pitch (rad)  fov (deg)  shoulder  target lift (x the player's height)
  outdoor:    { dist: 7.5, pitch: 0.42, fov: 55, side: 0.0, lift: 0.7 },
  bedroom:    { dist: 5.4, pitch: 0.86, fov: 50, side: 0.0, lift: 0.62 },
  bathroom:   { dist: 4.6, pitch: 0.98, fov: 48, side: 0.0, lift: 0.6 },
  kitchen:    { dist: 5.6, pitch: 0.88, fov: 50, side: 0.0, lift: 0.62 },
  dining:     { dist: 6.0, pitch: 0.86, fov: 50, side: 0.0, lift: 0.62 },
  living:     { dist: 6.6, pitch: 0.82, fov: 52, side: 0.0, lift: 0.64 },
  office:     { dist: 6.0, pitch: 0.84, fov: 50, side: 0.0, lift: 0.62 },
  shop:       { dist: 7.0, pitch: 0.72, fov: 52, side: 0.0, lift: 0.68 },
  cafe:       { dist: 6.8, pitch: 0.74, fov: 52, side: 0.0, lift: 0.68 },
  restaurant: { dist: 7.2, pitch: 0.74, fov: 52, side: 0.0, lift: 0.68 },
  hall:       { dist: 8.0, pitch: 0.78, fov: 54, side: 0.0, lift: 0.66 },
  hallway:    { dist: 4.4, pitch: 0.62, fov: 50, side: 0.32, lift: 0.72 },
  stairs:     { dist: 5.0, pitch: 0.80, fov: 50, side: 0.16, lift: 0.7 },
};
// which room kind wins when hints disagree (a hotel room has a bed and a desk: it is a bedroom)
const PRIORITY = ['bathroom', 'bedroom', 'kitchen', 'restaurant', 'cafe', 'shop', 'office', 'dining', 'living', 'hall'];
const TAU = { dist: 0.42, pitch: 0.36, fov: 0.6, side: 0.4, lift: 0.4, yaw: 0.07, collIn: 0.06, collOut: 0.55, hardIn: 0.09 };

export function createCameraRig({ W, P, M, camera, opt }) {
  const user = { yaw: 0.0, pitch: CAMERA_PRESETS.outdoor.pitch, dist: CAMERA_PRESETS.outdoor.dist };   // the player's own outdoor view
  const off = { zoom: 1, pitch: 0 };                                                                   // indoor offsets from the preset
  const cur = { ...CAMERA_PRESETS.outdoor, yaw: 0, coll: 99, hard: 99 };
  const env = { preset: 'outdoor', house: null, room: null, area: 0, width: 0, t: 1 };
  let yawTarget = 0, camY = null;

  // ------------------------------------------------------------------ input (drag / touch / wheel / pinch / Q E)
  const sens = () => (opt && opt.camSens) || 1;
  function rotate(dx, dy) {
    yawTarget -= dx * 0.008 * sens();
    if (env.house) off.pitch = Math.max(-0.32, Math.min(0.3, off.pitch + dy * 0.005 * sens()));
    else user.pitch = Math.max(0.08, Math.min(1.35, user.pitch + dy * 0.006 * sens()));
  }
  function zoom(f) {
    if (env.house) off.zoom = Math.max(0.72, Math.min(1.45, off.zoom * f));
    else user.dist = Math.max(2.5, Math.min(30, user.dist * f));
  }
  function turn(a) { yawTarget += a; }

  // ------------------------------------------------------------------ where am I: the room's kind and size (5 times a second)
  // the walls of the storey the player is on, in a grid (built once: the walls never move)
  let grid = null; const CELL = 3;
  function buildGrid() {
    grid = new Map();
    for (const w of W.walls || []) {
      if (!('x0' in w) || !w.thin || (w.kind && w.kind !== 'wall' && w.kind !== 'stair')) continue;
      for (let cx = Math.floor(w.x0 / CELL); cx <= Math.floor(w.x1 / CELL); cx++) for (let cz = Math.floor(w.y0 / CELL); cz <= Math.floor(w.y1 / CELL); cz++) {
        const k = cx * 4096 + cz; if (!grid.has(k)) grid.set(k, []); grid.get(k).push(w);
      }
    }
  }
  function blocked(x, y, z) {
    const list = grid.get(Math.floor(x / CELL) * 4096 + Math.floor(y / CELL)); if (!list) return false;
    for (const w of list) {
      if (w.zmin != null && (z < w.zmin - 0.14 || z > w.zmax)) continue;
      if (x > w.x0 && x < w.x1 && y > w.y0 && y < w.y1) return true;
    }
    return false;
  }
  // 16 rays across the floor from the player: the room's outline (its area and its narrowest width)
  const RAYS = 16, dists = new Float32Array(RAYS);
  function measure(z) {
    for (let i = 0; i < RAYS; i++) {
      const a = (i / RAYS) * Math.PI * 2, dx = Math.cos(a), dy = Math.sin(a); let d = 0.15;
      while (d < 12 && !blocked(P.x + dx * d, P.y + dy * d, z)) d += 0.15;
      dists[i] = d;
    }
    let area = 0;
    for (let i = 0; i < RAYS; i++) { const a = (i / RAYS) * Math.PI * 2, b = ((i + 1) / RAYS) * Math.PI * 2; area += 0.5 * dists[i] * dists[(i + 1) % RAYS] * Math.sin(b - a); }
    let width = 1e9; for (let i = 0; i < RAYS / 2; i++) width = Math.min(width, dists[i] + dists[i + RAYS / 2]);
    return { area: area / (M * M), width: width / M };            // m^2, m
  }
  function inOutline(x, y) {
    const a = Math.atan2(y - P.y, x - P.x), i = Math.round(((a < 0 ? a + Math.PI * 2 : a) / (Math.PI * 2)) * RAYS) % RAYS;
    return Math.hypot(x - P.x, y - P.y) < dists[i] + 0.2;
  }
  function seen2(x, y, z) {
    const L = Math.hypot(x - P.x, y - P.y), n = Math.ceil(L / 0.15);
    for (let i = 1; i < n - 1; i++) if (blocked(P.x + (x - P.x) * i / n, P.y + (y - P.y) * i / n, z)) return false;
    return true;
  }
  function deckKind() {
    let kind = null, best = -1e9;
    for (const d of W.decks || []) if (P.x > d.x0 && P.x < d.x1 && P.y > d.y0 && P.y < d.y1 && Math.abs(d.h - P.floor) < 0.06 && d.h > best) { best = d.h; kind = d.kind; }
    return kind;
  }
  function detect(house) {
    if (!house) return { preset: 'outdoor', room: null, area: 0, width: 0 };
    if (!grid) buildGrid();
    const z = P.floor != null ? P.floor : house.base;
    const { area, width } = measure(z);
    const dk = deckKind();
    if (dk === 'step' || dk === 'landing') return { preset: 'stairs', room: 'stairs', area, width };
    // 1. the plan's rooms (the residential library records each room's rectangle and kind)
    for (const r of house.rooms || []) if (P.x > r.x0 && P.x < r.x1 && P.y > r.y0 && P.y < r.y1 && Math.abs(r.z - z) < 0.5 * M) return { preset: presetOf(r.kind, area, width), room: r.kind, area, width };
    // 2. a narrow space is a hallway, whatever is in it
    if (width < 1.75 && area < 16) return { preset: 'hallway', room: 'hallway', area, width };
    // 3. the furniture's hints inside the measured outline, on this storey
    // (the nearest piece decides: in an open-plan room with a bed, a sofa and a kitchen, the corner you stand in; pieces
    // within a square of the nearest count too, and then the priority order settles it)
    const near = [];
    // (only pieces in plain sight: a straight line from the player to the piece crosses no wall - the bath behind the
    // kitchen wall doesn't count, even where a ray slipped through a doorway)
    for (const h of house.hints || []) if (h[2] > z - 0.3 * M && h[2] < z + 1.6 * M && inOutline(h[0], h[1]) && seen2(h[0], h[1], z)) near.push([Math.hypot(h[0] - P.x, h[1] - P.y), h[3]]);
    near.sort((a, b) => a[0] - b[0]);
    const seen = new Set(near.filter((n) => n[0] < near[0][0] + 1.0).map((n) => n[1]));
    const kind = near.length ? PRIORITY.find((k) => seen.has(k)) : null;
    if (kind) return { preset: presetOf(kind, area, width), room: kind, area, width };
    // 4. by size alone
    const k2 = area < 7 ? 'bathroom' : area < 14 ? 'bedroom' : area < 32 ? 'living' : 'hall';
    return { preset: k2, room: null, area, width };
  }
  function presetOf(kind, area, width) {
    if (kind === 'hallway' || (width < 1.6 && area < 12)) return 'hallway';
    if (kind === 'living' && area > 45) return 'hall';
    return CAMERA_PRESETS[kind] ? kind : 'living';
  }

  // ------------------------------------------------------------------ collision: never inside another building
  // a ray from the target out to the camera against each building's box (its footprint and height); r: the camera's
  // radius. The building you're in is left out: its walls on the camera's side are lowered instead (draft-houses.js).
  function clearance(tx, ty, tz, dx, dy, dz, want, r) {
    let t = want;
    for (const h of W.houses || []) {
      if (h === env.house || !h.box) continue;
      const top = h.base + ((h.plan.bounds[4] || 4) + 0.3) * M;
      const lo = [h.box[0] - r, h.base - 1, h.box[2] - r], hi = [h.box[1] + r, top + r, h.box[3] + r];
      // the player within a building's box (its porch, its doorway, just come out of it): the box would stop the ray where
      // it starts and pull the camera in at once; so its own walls and roof are followed along the ray instead
      // (within the probe's radius of the box counts: a ray starting inside the grown box would be stopped where it starts -
      // the camera swooped in at every door and next to every party wall until this was found by the tests)
      if (tx > h.box[0] - r && tx < h.box[1] + r && tz > h.box[2] - r && tz < h.box[3] + r) {
        for (let s = 0.4; s < t; s += 0.2) if (inBuilding(h, tx + dx * s, ty + dy * s, tz + dz * s)) { t = Math.max(0.6, s - 0.3); break; }
        continue;
      }
      let t0 = 0, t1 = t; const o = [tx, ty, tz], d = [dx, dy, dz]; let hit = true;
      for (let a = 0; a < 3 && hit; a++) {
        if (Math.abs(d[a]) < 1e-9) { if (o[a] < lo[a] || o[a] > hi[a]) hit = false; continue; }
        let ta = (lo[a] - o[a]) / d[a], tb = (hi[a] - o[a]) / d[a]; if (ta > tb) [ta, tb] = [tb, ta];
        t0 = Math.max(t0, ta); t1 = Math.min(t1, tb); if (t0 > t1) hit = false;
      }
      if (hit && t0 < t) t = Math.max(0.6, t0 - 0.05);
    }
    return t;
  }

  // a point inside a building's solid parts: a wall of its plan at that height, or its roof over the footprint
  function inBuilding(h, x, y, z) {
    if (!grid) buildGrid();
    const top = h.base + ((h.plan.bounds[4] || 4) + 0.3) * M; if (y > top || y < h.base) return false;
    const wallTop = h.levels && h.levels.length ? h.levels[h.levels.length - 1] : h.base + 2.8 * M;
    if (y > wallTop && x > h.box[0] && x < h.box[1] && z > h.box[2] && z < h.box[3]) return true;
    const list = grid.get(Math.floor(x / CELL) * 4096 + Math.floor(z / CELL)); if (!list) return false;
    for (const w of list) if (w.house === h && x > w.x0 && x < w.x1 && z > w.y0 && z < w.y1 && (w.zmin == null ? y < wallTop : y > w.zmin - 0.1 && y < w.zmax + 0.1)) return true;
    return false;
  }
  // ------------------------------------------------------------------ every frame
  let acc = 1;
  const ease = (a, b, dt, tau) => a + (b - a) * (1 - Math.exp(-dt / tau));
  function update(dt, house) {
    // where am I (a few times a second; at once when going in or out)
    acc += dt;
    if (house !== env.house || acc > 0.2) { acc = 0; env.house = house; Object.assign(env, detect(house)); }
    if (!house) { off.zoom = 1; off.pitch = 0; }
    // the preset's values, eased
    const p = CAMERA_PRESETS[env.preset] || CAMERA_PRESETS.living;
    const want = house ? { dist: p.dist * off.zoom, pitch: Math.max(0.35, Math.min(1.25, p.pitch + off.pitch)), fov: p.fov, side: p.side, lift: p.lift }
      : { dist: user.dist, pitch: user.pitch, fov: CAMERA_PRESETS.outdoor.fov, side: 0, lift: CAMERA_PRESETS.outdoor.lift };
    for (const k of ['dist', 'pitch', 'fov', 'side', 'lift']) cur[k] = ease(cur[k], want[k], dt, TAU[k]);
    cur.yaw = ease(cur.yaw, yawTarget, dt, TAU.yaw);
    // the target: the player's chest (the floor under them eased, so stairs and jumps don't jolt), and the shoulder offset
    const floor = P.floor != null ? P.floor : W.heightAt(P.x, P.y);
    camY = camY == null ? floor : ease(camY, floor, dt, 0.12);
    const s = Math.sin(cur.yaw), c = Math.cos(cur.yaw);
    const tx = P.x + c * cur.side, ty = camY + (P.z || 0) * 0.5 + P.c.size * cur.lift, tz = P.y - s * cur.side;
    // over, before in: when a building stands in the way (a neighbour in a row of shops), first look for a higher angle
    // that clears it - rising over the neighbour, as a good RPG camera does - and only then come in closer
    const clr = (pp, r) => { const q = Math.cos(pp); return clearance(tx, ty, tz, s * q, Math.sin(pp), c * q, cur.dist, r); };
    let riseTo = 0;
    if (clr(cur.pitch, 0.9) < 0.8 * cur.dist) {
      // (up to 1.15 rad, 66 degrees: higher looks straight down and the room turns flat, so beyond it the camera comes in)
      for (let pp = cur.pitch + 0.08; pp <= 1.15; pp += 0.08) { riseTo = pp - cur.pitch; if (clr(pp, 0.9) >= 0.85 * cur.dist) break; }
    }
    cur.rise = ease(cur.rise || 0, riseTo, dt, riseTo > (cur.rise || 0) ? 0.18 : 0.6);
    const pitch0 = Math.min(1.18, Math.max(cur.pitch, cur.pitch + cur.rise));
    // collision: a soft probe (wider) brings the camera in gently before the hard one would have to
    const cp = Math.cos(pitch0), dx = s * cp, dy = Math.sin(pitch0), dz = c * cp;
    const hard = clearance(tx, ty, tz, dx, dy, dz, cur.dist, 0.25), soft = clearance(tx, ty, tz, dx, dy, dz, cur.dist, 0.9);
    const target = Math.min(cur.dist, soft);
    // (coming in: eased, and never faster than 14 squares a second - a roof or neighbour appearing at once along the line
    // must not jerk the camera in a single frame; going out: slowly)
    cur.coll = target < cur.coll ? Math.max(ease(cur.coll, target, dt, TAU.collIn), cur.coll - 14 * dt) : ease(cur.coll, target, dt, TAU.collOut);
    // the hard limit eases too, but fast (a few frames): stepping out of a building, its walls rise again round the
    // camera over half a second (IC05), and the camera is out of them before they are up
    cur.hard = hard < cur.hard ? Math.max(ease(cur.hard, hard, dt, TAU.hardIn), cur.hard - 24 * dt) : ease(cur.hard, hard, dt, TAU.collOut);
    const d = Math.min(cur.coll, cur.hard, cur.dist);
    // still pulled in: look down a little more, over what stopped it
    const lift = 0.25 * Math.max(0, 1 - d / Math.max(0.01, cur.dist)), pitch = Math.min(1.22, pitch0 + lift);
    const cp2 = Math.cos(pitch);
    camera.position.set(tx + s * cp2 * d, ty + Math.sin(pitch) * d, tz + c * cp2 * d);
    // never inside a hill or under the water
    const gnd = W.terrainAt(camera.position.x, camera.position.z) + 0.6; if (camera.position.y < gnd) camera.position.y = gnd;
    if (W.waterAt) { const wl = W.waterAt(camera.position.x, camera.position.z); if (wl != null && camera.position.y < wl + 0.35) camera.position.y = wl + 0.35; }
    camera.lookAt(tx, ty, tz);
    if (Math.abs(camera.fov - cur.fov) > 0.01) { camera.fov = cur.fov; camera.updateProjectionMatrix(); }
    return { yaw: cur.yaw, pitch, dist: d, target: [tx, ty, tz] };
  }
  // set the view at once (scripts, tests, a restored game): no easing
  function snap(o) {
    if (o.yaw != null) { yawTarget = o.yaw; cur.yaw = o.yaw; }
    if (o.pitch != null) { user.pitch = o.pitch; if (!env.house) cur.pitch = o.pitch; }
    if (o.dist != null) { user.dist = o.dist; if (!env.house) { cur.dist = o.dist; cur.coll = o.dist; cur.hard = o.dist; } }
  }
  return { update, rotate, zoom, turn, snap, user, off, cur, env, get yaw() { return cur.yaw; }, presets: CAMERA_PRESETS, _detect: detect };
}
