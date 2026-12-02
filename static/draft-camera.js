// The Draft Game's camera (release 82: Indoor Camera Tutorials IC01-IC11; the standard: Draft Game Assets/CAMERA-STANDARD.md).
//
// (release 83, the owner's rule: "The camera should not move, zoom, or rotate on its own. Make sure all camera movements
// are smooth, stable, and directly controlled by the user's finger commands" - swipe down / up / left / right: the camera
// moves down / up / left / right; pinch in: zoom out; pinch out: zoom in.)
//   - the camera follows the player and does nothing else by itself: no room presets, no pulling in at walls, no rising
//     over neighbours, no shoulder shift, no change of lens. Its angle, height and distance change only by the user's
//     gestures (drag, pinch, wheel, Q/E, +/-), eased so every move is smooth;
//   - whatever stands between the camera and the player (a wall, a house, a tree) turns see-through instead
//     (draft-lights.js: the see-through tube), so the camera never has to move for it;
//   - outdoors and indoors each remember their own zoom and height (the owner's choice): leave a house and the street
//     view is exactly as it was;
//   - indoors (the room view) the camera stays under the room's ceiling: a limit on how high the user can raise it, so
//     no roof or upper storey comes into view.
// Units are the map's squares (1 square = 1.47 m), as the rest of the 3D view.
// (the room presets: release 82's automatic framing, kept only as data for the room tests and the tutorials; the camera no
// longer uses them - release 83)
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
const CEIL_GAP = 0.2, LIFT = 0.66, FOV = 52;
const TAU = { dist: 0.12, pitch: 0.1 };          // (only the glide going in or out of a building)
const LIM = { out: { dist: [2.5, 30], pitch: [0.08, 1.35] }, in: { dist: [1.6, 9], pitch: [0.1, 1.25] } };
const clamp = (v, [a, b]) => Math.max(a, Math.min(b, v));

export function createCameraRig({ W, P, M, camera, opt }) {
  // the two views the user sets: outdoors and indoors, each its own memory (only gestures change them)
  const user = { yaw: 0.0, pitch: CAMERA_PRESETS.outdoor.pitch, dist: CAMERA_PRESETS.outdoor.dist };
  const inner = { pitch: 0.62, dist: 4.2 };
  const cur = { dist: user.dist, pitch: user.pitch, yaw: 0 };
  const env = { preset: 'outdoor', house: null, room: null, area: 0, width: 0, t: 1, ceil: null };
  let yawTarget = 0, camY = null;

  // ------------------------------------------------------------------ input: the user's gestures, and nothing else
  const sens = () => (opt && opt.camSens) || 1;
  const view = () => (env.house ? inner : user), lim = () => (env.house ? LIM.in : LIM.out);
  // the room view: the highest angle the ceiling allows at a distance (the camera's height over the target)
  function ceilPitch(d) {
    if (!env.house || !roomMode() || env.ceil == null || camY == null) return 1.5;
    const ty = camY + P.c.size * LIFT;
    return Math.asin(Math.max(-0.2, Math.min(0.98, (env.ceil - CEIL_GAP - ty) / Math.max(0.3, d))));
  }
  // (the owner, 3 Dec 2026: "Swipe down: Move the camera up. Swipe up: Move the camera down. Swipe left: Move the camera
  // right. Swipe right: Move the camera left.")
  function rotate(dx, dy) {
    yawTarget -= dx * 0.008 * sens();
    const v = view(); v.pitch = clamp(v.pitch + dy * 0.006 * sens(), lim().pitch);
    v.pitch = Math.min(v.pitch, Math.max(lim().pitch[0], ceilPitch(v.dist)));        // (raising it past the ceiling does nothing)
  }
  // pinch inward (f > 1): zoom out; outward: zoom in
  function zoom(f) { const v = view(); v.dist = clamp(v.dist * f, lim().dist); }
  function turn(a) { yawTarget += a; }


  // ------------------------------------------------------------------ where am I: the room's kind and size (5 times a second)
  // the walls of the storey the player is on, in a grid (built once: the walls never move)
  let grid = null; const CELL = 3;
  function buildGrid() {
    grid = new Map();
    const glass = (W.houses || []).flatMap((h) => h.glass || []);
    for (const w of (W.walls || []).concat(glass)) {
      if (!('x0' in w) || !w.thin || (w.kind && w.kind !== 'wall' && w.kind !== 'stair' && w.kind !== 'glass')) continue;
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
  // the underside of the ceiling over the floor you stand on: the next storey level less its slab, or a bungalow's ceiling
  function ceilingOf(house, z) {
    // (the first level is the ground storey's own floor, never a ceiling - a player below a raised ground floor, on its
    // front steps, got a ceiling 0.3 squares over the street)
    const next = (house.levels || []).slice(1).find((l) => l > z + 0.5 * M);
    if (next != null) return next - 0.3 * M;
    const c = house.plan && house.plan.info && house.plan.info.ceiling;
    return c ? house.base + c * M : z + 2.5 * M;
  }
  function detect(house) {
    if (!house) return { preset: 'outdoor', room: null, area: 0, width: 0, ceil: null };
    if (!grid) buildGrid();
    const z = P.floor != null ? P.floor : house.base;
    env.ceil = ceilingOf(house, z);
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

  const roomMode = () => !(opt && opt.indoorView === 'cutaway');
  // ------------------------------------------------------------------ every frame
  let acc = 1, lastHouse = null, trans = 0;
  const ease = (a, b, dt, tau) => a + (b - a) * (1 - Math.exp(-dt / tau));
  function update(dt, house) {
    // where am I (a few times a second; at once when going in or out): the ceiling over the room
    acc += dt;
    if (house !== env.house || acc > 0.2) { acc = 0; env.house = house; Object.assign(env, detect(house)); }
    const room = !!house && roomMode(), v = house ? inner : user;
    // (the owner, 3 Dec 2026: "make sure the camera stops immediately when the user releases the touch, with no continued
    // movement, drifting, or momentum") the gestures move the camera directly - no easing that catches up after the
    // finger lifts. Only going in or out of a building (the other view's memory) is a short glide, as the player walks.
    if (house !== lastHouse) { lastHouse = house; trans = 0.35; }
    if (trans > 0) { trans -= dt; cur.dist = ease(cur.dist, v.dist, dt, TAU.dist); cur.pitch = ease(cur.pitch, v.pitch, dt, TAU.pitch); if (trans <= 0) { cur.dist = v.dist; cur.pitch = v.pitch; } }
    else { cur.dist = v.dist; cur.pitch = v.pitch; }
    cur.yaw = yawTarget;
    // the target: the player's chest (the floor under them eased, so stairs and jumps don't jolt)
    const floor = P.floor != null ? P.floor : W.heightAt(P.x, P.y);
    camY = camY == null ? floor : ease(camY, floor, dt, 0.12);
    const s = Math.sin(cur.yaw), c = Math.cos(cur.yaw);
    const tx = P.x, ty = camY + (P.z || 0) * 0.5 + P.c.size * LIFT, tz = P.y;
    // the room view: no higher than the ceiling (a limit, not a move: the angle the user set, as far as the room allows)
    const pitch = room ? Math.min(cur.pitch, ceilPitch(cur.dist)) : cur.pitch, d = cur.dist, cp = Math.cos(pitch);
    camera.position.set(tx + s * cp * d, ty + Math.sin(pitch) * d, tz + c * cp * d);
    // never inside a hill or under the water; in the room view never above the ceiling
    const gnd = W.terrainAt(camera.position.x, camera.position.z) + 0.6; if (camera.position.y < gnd) camera.position.y = gnd;
    if (W.waterAt) { const wl = W.waterAt(camera.position.x, camera.position.z); if (wl != null && camera.position.y < wl + 0.35) camera.position.y = wl + 0.35; }
    if (room && env.ceil != null && camera.position.y > env.ceil - CEIL_GAP) camera.position.y = env.ceil - CEIL_GAP;
    camera.lookAt(tx, ty, tz);
    if (Math.abs(camera.fov - FOV) > 0.01) { camera.fov = FOV; camera.updateProjectionMatrix(); }
    return { yaw: cur.yaw, pitch, dist: d, target: [tx, ty, tz] };
  }
  // set the view at once (scripts, tests, a restored game): no easing
  function snap(o) {
    if (o.yaw != null) { yawTarget = o.yaw; cur.yaw = o.yaw; }
    if (o.pitch != null) { user.pitch = o.pitch; if (!env.house) cur.pitch = o.pitch; }
    if (o.dist != null) { user.dist = o.dist; if (!env.house) cur.dist = o.dist; }
  }
  return { update, rotate, zoom, turn, snap, user, inner, cur, env, get yaw() { return cur.yaw; }, presets: CAMERA_PRESETS, _detect: detect };
}
