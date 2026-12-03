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
// (release 86, the owner: "The indoor camera should behave like a ceiling-mounted camera confined to the current room,
// with a fixed maximum height and no unintended zooming or visibility beyond the room's boundaries")
//   - indoors the camera is a ceiling camera: its height runs from about 1 m over the floor up to just under the
//     ceiling and never higher (swipe down: up, swipe up: down); swiping sideways turns it round the player; its
//     distance changes only by pinching (or the wheel / +-), never by a swipe;
//   - it stays inside the room the player is in (it slides along a wall rather than passing it), and only that room is
//     drawn: everything beyond its walls, under its floor and over its ceiling is cut away (the renderer's clipping
//     planes, set from env.clip in draft-3d.js); the sky is hidden and the openings show the outside light's colour;
//   - the see-through tube is gone (release 83's walls-turn-see-through; the owner asked for it removed);
//   - going in and out of a building changes view only once the player has been on the other side for a moment (a
//     doorway no longer flips between the street view and the room view, which drew as a zoom in and out).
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
const LIM = { out: { dist: [2.5, 30], pitch: [0.08, 1.35] }, in: { dist: [1.2, 9], pitch: [0.1, 1.25] } };
const clamp = (v, [a, b]) => Math.max(a, Math.min(b, v));

export function createCameraRig({ W, P, M, camera, opt }) {
  // the two views the user sets: outdoors and indoors, each its own memory (only gestures change them)
  const user = { yaw: 0.0, pitch: CAMERA_PRESETS.outdoor.pitch, dist: CAMERA_PRESETS.outdoor.dist };
  // indoors: the distance (pinch only) and the height, 0 = low (about 1 m over the floor) to 1 = just under the ceiling
  const inner = { pitch: 0.62, dist: 3.6, h: 0.85 };
  const cur = { dist: user.dist, pitch: user.pitch, yaw: 0 };
  const env = { preset: 'outdoor', house: null, room: null, area: 0, width: 0, t: 1, ceil: null, box: null, floorY: null, clip: null };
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
    if (env.house && roomMode()) { inner.h = Math.max(0, Math.min(1, inner.h + dy * 0.004 * sens())); return; }     // (release 86) up and down, under the ceiling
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
  // (release 86) the room's rectangle: the plan's room where the library recorded one, else the nearest wall in each of the
  // four directions (the shortest of 9 rays round each direction, measured along it: a doorway can't let the box out)
  function roomRect(house, z) {
    // (release 88) a cave's rooms (chambers and tunnels) slope: any room round the player, the smallest (the most fitting)
    if (house.cave) {
      let best = null;
      for (const r of house.rooms) if (P.x > r.x0 && P.x < r.x1 && P.y > r.y0 && P.y < r.y1 && (!best || (r.x1 - r.x0) * (r.y1 - r.y0) < (best.x1 - best.x0) * (best.y1 - best.y0))) best = r;
      if (best) { env.roomCeil = best.ceil; return [best.x0, best.x1, best.y0, best.y1]; }
    }
    for (const r of house.rooms || []) if (P.x > r.x0 && P.x < r.x1 && P.y > r.y0 && P.y < r.y1 && Math.abs(r.z - z) < 0.5 * M) return [r.x0, r.x1, r.y0, r.y1];
    const out = [];
    for (const [ax, ay] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
      let best = 12;
      for (let k = -4; k <= 4; k++) {
        const a = Math.atan2(ay, ax) + k * 0.09, dx = Math.cos(a), dy = Math.sin(a); let d = 0.1;
        while (d < 12 && !blocked(P.x + dx * d, P.y + dy * d, z + 0.6 * M)) d += 0.1;
        best = Math.min(best, d * Math.cos(k * 0.09));
      }
      out.push(best);
    }
    return [P.x - out[0], P.x + out[1], P.y - out[2], P.y + out[3]];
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
    // (release 88) a cave: the rock over the player (its ceiling varies from place to place)
    if (house.ceilAt) { const c = house.ceilAt(P.x, P.y); if (c != null) return c; }
    // (the first level is the ground storey's own floor, never a ceiling - a player below a raised ground floor, on its
    // front steps, got a ceiling 0.3 squares over the street)
    const next = (house.levels || []).slice(1).find((l) => l > z + 0.5 * M);
    if (next != null) return next - 0.3 * M;
    const c = house.plan && house.plan.info && house.plan.info.ceiling;
    return c ? house.base + c * M : z + 2.5 * M;
  }
  function detect(house) {
    if (!house) { env.box = null; env.floorY = null; return { preset: 'outdoor', room: null, area: 0, width: 0, ceil: null }; }
    if (!grid) buildGrid();
    const z = P.floor != null ? P.floor : house.base;
    env.ceil = ceilingOf(house, z); env.floorY = z;
    const { area, width } = measure(z);
    const dk = deckKind();
    // (release 86) on the stairs the "room" is the stairwell between two storeys: no box (nothing is cut away there)
    env.box = dk === 'step' || dk === 'landing' ? null : roomRect(house, z);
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
  let acc = 1, lastHouse = null, trans = 0, pend = null, pendT = 0, boxKey = '', glide = 0;
  const camP = { x: 0, y: 0, z: 0 };
  const ease = (a, b, dt, tau) => a + (b - a) * (1 - Math.exp(-dt / tau));
  const IN_HOLD = 0.3;          // seconds on the other side of a doorway before the view changes (no flicker)
  function update(dt, house0) {
    // (release 86) in or out only once it has held for a moment: a doorway's edge no longer flips the view
    let house = env.house;
    if (house0 !== env.house) { if (pend !== house0) { pend = house0; pendT = 0; } pendT += dt; if (pendT >= IN_HOLD || env.house === undefined) house = house0; }
    else { pend = null; pendT = 0; }
    // where am I (a few times a second; at once when going in or out): the ceiling over the room, the room's box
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
    let pitch = cur.pitch, d = cur.dist;
    if (room && env.ceil != null) {
      // (release 86) the ceiling camera: the height the user set between ~1 m over the floor and just under the ceiling;
      // round the player at the distance they pinched; inside the room's box (it slides along a wall, never through it)
      const fl = env.floorY != null ? env.floorY : floor, top = env.ceil - CEIL_GAP, low = Math.min(top, fl + 1.0 * M + 0.3);
      let x = tx + s * d, y = low + (top - low) * inner.h, z = tz + c * d;
      if (env.box) {
        const b = env.box, m = 0.28;
        x = Math.max(b[0] + m, Math.min(b[1] - m, x)); z = Math.max(b[2] + m, Math.min(b[3] - m, z));
        const key = b.map((v) => v.toFixed(1)).join();
        if (key !== boxKey) { if (boxKey) glide = 0.35; boxKey = key; }
        // the clip box: the room with its walls (a little over their thickness), from just under its floor to just over its ceiling
        const w = house && house.cave ? 2.2 : 0.32; env.clip = [b[0] - w, b[1] + w, b[2] - w, b[3] + w, fl - (house && house.cave ? 1.2 * M : 0.12), house && house.cave && env.roomCeil ? env.roomCeil + 0.6 * M : env.ceil + 0.08];
      } else env.clip = null;
      // only moving from one room into the next (the box changes) glides the camera over; otherwise it is exactly where set
      if (glide > 0 || trans > 0) { glide -= dt; camP.x = ease(camP.x, x, dt, 0.08); camP.y = ease(camP.y, y, dt, 0.08); camP.z = ease(camP.z, z, dt, 0.08); }
      else { camP.x = x; camP.y = y; camP.z = z; }
      camera.position.set(camP.x, Math.min(camP.y, top), camP.z);
      pitch = Math.atan2(camera.position.y - ty, Math.hypot(camera.position.x - tx, camera.position.z - tz));
      d = Math.hypot(camera.position.x - tx, camera.position.y - ty, camera.position.z - tz);
    } else {
      env.clip = null; boxKey = '';
      const cp = Math.cos(pitch);
      camera.position.set(tx + s * cp * d, ty + Math.sin(pitch) * d, tz + c * cp * d);
      camP.x = camera.position.x; camP.y = camera.position.y; camP.z = camera.position.z;
    }
    // never inside a hill or under the water
    if (!room) {
      const gnd = W.terrainAt(camera.position.x, camera.position.z) + 0.6; if (camera.position.y < gnd) camera.position.y = gnd;
      if (W.waterAt) { const wl = W.waterAt(camera.position.x, camera.position.z); if (wl != null && camera.position.y < wl + 0.35) camera.position.y = wl + 0.35; }
    }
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
  return { update, rotate, zoom, turn, snap, user, inner, cur, env, clip: () => env.clip, get yaw() { return cur.yaw; }, presets: CAMERA_PRESETS, _detect: detect };
}
