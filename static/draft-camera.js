// The Draft Game's cameras (the standard: Draft Game Assets/CAMERA-STANDARD.md; Indoor Camera Tutorials IC01-IC13).
//
// Release 89 (the owner: "Completely rebuild and correct the indoor camera system. Use the fixed, stable indoor camera
// behavior commonly found in high-quality apartment and city-life simulation games. The indoor camera must operate
// independently of the outdoor camera. This includes other enclosed spaces such as cave"):
//
// TWO CONTROLLERS, ONE AT A TIME. The rig owns the camera; exactly one controller runs each frame:
//   OUTDOOR  - the player's own view: it follows the player; its angle, height and distance change only by the user's
//              gestures (drag, pinch, wheel, Q/E, +/-). Its settings are kept untouched while the player is indoors.
//   INDOOR   - a fixed room camera, like an apartment-life game's: entering a room (a house's room, a stairwell, a cave's
//              chamber or tunnel) it takes one fixed place inside that room - high in the corner furthest from where the
//              player came in, just under the ceiling - and one fixed three-quarter view across the room with a fixed
//              field of view. It never moves from that place while the player is in the room: no zoom, no drift, no
//              following. Only if the player would leave the picture does it turn (never move) a little, smoothly, until
//              they are back inside its frame; then it holds still. Gestures do nothing indoors (the input is routed to
//              the active controller only: no pinch, no swipe-zoom, no rotation, no tilt).
//   Only the room is drawn (clipping planes round its walls, floor and ceiling: draft-3d.js), so nothing outside it -
//   no other room, storey, building or the sky - can ever be seen. Nothing is ever see-through (the owner's rule): furniture
//   or a wall really between the camera and the player hides them.
//   Going in, out, or from one room to the next, the view glides over half a second; nothing else ever moves it.
// Units are the map's squares (1 square = 1.47 m), as the rest of the 3D view.
export const CAMERA_PRESETS = {      // (release 82's room framing: data for the room tests and the tutorials only)
  outdoor:    { dist: 2.4, pitch: 0.36, fov: 52, side: 0.0, lift: 0.68 },
  bedroom:    { dist: 5.4, pitch: 0.86, fov: 50, side: 0.0, lift: 0.62 }, bathroom: { dist: 4.6, pitch: 0.98, fov: 48, side: 0.0, lift: 0.6 },
  kitchen:    { dist: 5.6, pitch: 0.88, fov: 50, side: 0.0, lift: 0.62 }, dining: { dist: 6.0, pitch: 0.86, fov: 50, side: 0.0, lift: 0.62 },
  living:     { dist: 6.6, pitch: 0.82, fov: 52, side: 0.0, lift: 0.64 }, office: { dist: 6.0, pitch: 0.84, fov: 50, side: 0.0, lift: 0.62 },
  shop:       { dist: 7.0, pitch: 0.72, fov: 52, side: 0.0, lift: 0.68 }, cafe: { dist: 6.8, pitch: 0.74, fov: 52, side: 0.0, lift: 0.68 },
  restaurant: { dist: 7.2, pitch: 0.74, fov: 52, side: 0.0, lift: 0.68 }, hall: { dist: 8.0, pitch: 0.78, fov: 54, side: 0.0, lift: 0.66 },
  hallway:    { dist: 4.4, pitch: 0.62, fov: 50, side: 0.32, lift: 0.72 }, stairs: { dist: 5.0, pitch: 0.80, fov: 50, side: 0.16, lift: 0.7 },
};
// Release 103 (the owner's framing, from their own three screenshots): nearly level with the shoulders, starting behind
// the character, 1.12 to 3.2 squares away (the owner's "2 to 7.5 units": a unit is about half a square), starting at 2.4.
// FRAME: at each distance, where the top of the head sits (1 the top of the screen, 0 the middle, -1 the bottom); in
// between, a smooth curve, so only the zoom ever moves it.
// Release 120 (the owner's screenshot): it starts higher up, looking down on the ground ahead
//   the nearest: from the knees to just over the head; the start: the head by the middle, the shoes at the bottom edge;
//   the furthest: the whole character in the lower half
const LIFT = 0.68, FOV_OUT = 52, LENS = Math.tan((FOV_OUT * Math.PI) / 360);
const FRAME = [{ d: 1.12, head: 0.79 }, { d: 2.4, head: 0.1 }, { d: 3.2, head: 0 }];
// (release 156, the owner: "Reduce the maximum up and down camera angle to prevent overshooting targets or swiping too far vertically (more on down)") up only as far as the
// mark still finds ground in range (0.32: 21 m off), down only to 1.5 m in front of the feet (0.9; it was 1.35, straight down)
// (release 161, the owner: "Increase the camera maximum up a bit. Decrease the maximum down some more") up to 0.24, down only to 0.78
const LIM = { dist: [FRAME[0].d, FRAME[2].d], pitch: [0.24, 0.78] };
// (release 162, the owner: "Only allow original max up when a enemy/teammate/npc is flying or hovering - attack requires higher camera up.
// Max down when the character itself is flying or hovering so he can look down on the map and other characters") the first limits
// (release 103: 0.08 up, 1.35 straight down) open only while somebody is higher off the ground than any plain jump goes; they ease shut after
const OPEN = { up: 0.08, down: 1.35, ease: 0.45 };
function headAt(dist) {
  const [a, b, c] = FRAME, x = Math.log(clampR(dist, LIM.dist)), xa = Math.log(a.d), xb = Math.log(b.d), xc = Math.log(c.d);
  const m1 = (b.head - a.head) / (xb - xa), m2 = (c.head - b.head) / (xc - xb);
  return a.head + m1 * (x - xa) + ((m2 - m1) / (xc - xa)) * (x - xa) * (x - xb);
}
const IN = {
  ceilGap: 0.2,          // squares under the ceiling
  inset: 0.32,           // squares in from the walls (the camera never touches a wall)
  fov: [64, 55],         // degrees: a phone held upright (narrow) / a wide screen
  hold: 0.3,             // seconds on the other side of a doorway before the view changes (no flicker)
  glide: 0.5,            // seconds to glide in, out, or to the next room
  frame: [0.1, 0.9, 0.1, 0.9],   // the safe frame (screen fractions): the player is kept inside it
};
const clampR = (v, [a, b]) => Math.max(a, Math.min(b, v));
const smooth = (t) => t * t * (3 - 2 * t);

export function createCameraRig({ W, P, M, camera, opt, aloft }) {
  const THREE_V = camera.position.constructor, THREE_Q = camera.quaternion.constructor;
  const probe = camera.clone(), pv = new THREE_V();      // (the indoor camera's own measuring copy: it never touches the real camera)
  // ================================================================== OUTDOOR: the player's own view (gestures only)
  const user = { yaw: 0.0, pitch: CAMERA_PRESETS.outdoor.pitch, dist: CAMERA_PRESETS.outdoor.dist };
  const cur = { dist: user.dist, pitch: user.pitch, yaw: 0 };
  const tilt = [LIM.pitch[0], LIM.pitch[1]];      // (release 162) the tilt allowed right now
  let camY = null, big = 1, fallen = 0;
  const far = () => (opt && opt.lobby ? [LIM.dist[0], 4] : LIM.dist);      // (release 169, the owner: "Why does the character looks so big") in the lobby the view may stand further off
  const sens = () => (opt && opt.camSens) || 1;
  const outdoor = {
    // (the owner, 3 Dec 2026: swipe down: camera up; swipe up: down; swipe left: right; swipe right: left)
    rotate(dx, dy) { user.yaw -= dx * 0.008 * sens(); user.pitch = clampR(user.pitch + dy * 0.006 * sens(), tilt); },
    zoom(f) { user.dist = clampR(user.dist * f, far()); },        // pinch in (f > 1): zoom out; out: in
    turn(a) { user.yaw += a; },
    pose(dt, out) {                                                   // where the outdoor camera is this frame
      const air = aloft ? aloft() : null, e = 1 - Math.exp(-dt / OPEN.ease);
      fallen = P.down ? fallen + (1 - fallen) * (1 - Math.exp(-dt / 0.5)) : 0;      // (the owner, 13 Dec 2026) this player has fallen: the view stays where that was, a little further back, with the body in the lower part of the picture and the battle over it
      tilt[0] += (((air && air.them) || P.down ? OPEN.up : LIM.pitch[0]) - tilt[0]) * e; tilt[1] += ((air && air.me ? OPEN.down : LIM.pitch[1]) - tilt[1]) * e;
      user.pitch = clampR(user.pitch, tilt);      // once nobody is up there, the view glides back inside the usual limits
      cur.dist = user.dist; cur.pitch = user.pitch; cur.yaw = user.yaw;
      const floor = P.floor != null ? P.floor : W.heightAt(P.x, P.y);
      camY = camY == null ? floor : camY + (floor - camY) * (1 - Math.exp(-dt / 0.12));
      // (the owner, 12 Dec 2026: "Yes move the camera back for him") Taurion stands as tall in the picture as anybody else: the view is as much further off as he is taller, and further again while he is grown (less than he grows, so he does look bigger; his head then stands a little higher in the picture, and his feet stay in it)
      const want = P.c.id === 'taurion' && !(opt && opt.lobby) ? (P.c.size * (P.grow || 1) ** 0.7) / 1.25 : 1, up2 = 0.17 * clampR(((P.grow || 1) - 1) / 0.8, [0, 1.2]); big += (Math.max(1, want) - big) * (1 - Math.exp(-dt / 0.12));
      const s = Math.sin(cur.yaw), c = Math.cos(cur.yaw), cp = Math.cos(cur.pitch), d = cur.dist * big * (1 + 0.35 * fallen);
      // in the air the view rises half as far as the character; right up close, all the way, so the head stays in it
      const up = 1 - 0.5 * clampR((cur.dist - LIM.dist[0]) / (CAMERA_PRESETS.outdoor.dist - LIM.dist[0]), [0, 1]);
      const feet = P.up != null ? P.up : floor + (P.z || 0), tx = P.x + (P.ox || 0), rise = feet - camY, ty = camY + Math.min(rise, 1.15) * up + Math.max(0, rise - 1.15) + P.c.size * (P.grow || 1) * LIFT, tz = P.y + (P.oy || 0);   // (release 113) smooth on and off the rocks; (release 141) in a jump higher than anybody's own, all the way
      let ty0 = ty; out.pos.set(tx + s * cp * d, ty + Math.sin(cur.pitch) * d, tz + c * cp * d);
      const gnd = W.terrainAt(out.pos.x, out.pos.z) + 0.6; if (out.pos.y < gnd) out.pos.y = gnd;       // never in a hill
      if (W.waterAt) { const wl = W.waterAt(out.pos.x, out.pos.z); if (wl != null && out.pos.y < wl + 0.35) out.pos.y = wl + 0.35; }
      // the picture slides up or down (a shift of the lens, never a tilt), so the head sits where FRAME says
      const over = P.c.size * (P.grow || 1) * (1 - LIFT); out.fov = FOV_OUT;
      // turned to look down from high up, the character comes to the middle instead
      out.shift = (headAt(cur.dist) + up2 - (over * cp) / ((d - over * Math.sin(cur.pitch)) * LENS)) * (1 - smooth(clampR((cur.pitch - 0.5) / 0.6, [0, 1])));
      if (fallen) { out.shift += (-0.4 - out.shift) * fallen; ty0 = ty + (feet + 0.15 - ty) * fallen; }
      out.look.set(tx, ty0, tz); out.yaw = cur.yaw; out.pitch = cur.pitch; out.dist = d;
    },
  };

  // ================================================================== where am I: the building's rooms
  // the walls of every storey in a grid (built once: the walls never move), for measuring a room that has no plan rectangle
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
  function blocked(x, y, z, noStair) {
    const list = grid.get(Math.floor(x / CELL) * 4096 + Math.floor(y / CELL)); if (!list) return false;
    for (const w of list) {
      if (noStair && w.kind === 'stair') continue;
      if (w.zmin != null && (z < w.zmin - 0.14 || z > w.zmax)) continue;
      if (x > w.x0 && x < w.x1 && y > w.y0 && y < w.y1) return true;
    }
    return false;
  }
  function deckKind() {
    let kind = null, best = -1e9;
    for (const d of W.decks || []) if (P.x > d.x0 && P.x < d.x1 && P.y > d.y0 && P.y < d.y1 && Math.abs(d.h - P.floor) < 0.06 && d.h > best) { best = d.h; kind = d.kind; }
    return kind;
  }
  // the underside of the ceiling over a floor: the next storey's level less its slab, or a bungalow's ceiling, or a cave's rock
  function ceilingOf(house, z, x = P.x, y = P.y) {
    if (house.ceilAt) { const c = house.ceilAt(x, y); if (c != null) return c; }
    const next = (house.levels || []).slice(1).find((l) => l > z + 0.5 * M);
    if (next != null) return next - 0.3 * M;
    const c = house.plan && house.plan.info && house.plan.info.ceiling;
    return c ? house.base + c * M : z + 2.5 * M;
  }
  // The room the player is in, as one stable rectangle with its floor and ceiling (found once on entering; kept until
  // they leave it). Its id says which room it is: the camera keeps its place as long as the id stays the same.
  function findRoom(house) {
    if (!grid) buildGrid();
    const z = P.floor != null ? P.floor : house.base;
    // a cave: its chambers and tunnels (the smallest that holds the player)
    if (house.cave) {
      let best = null;
      for (const r of house.rooms) if (P.x > r.x0 && P.x < r.x1 && P.y > r.y0 && P.y < r.y1 && (!best || (r.x1 - r.x0) * (r.y1 - r.y0) < (best.x1 - best.x0) * (best.y1 - best.y0))) best = r;
      if (best) return { id: 'cave:' + best.id, box: [best.x0, best.x1, best.y0, best.y1], floor: best.z, ceil: best.ceil, cave: true, src: best };
      return null;
    }
    return roomAt(house, P.x, P.y, z);
  }
  // the room at a spot on a storey: the plan's room (the residential library records each room's rectangle, storey and
  // kind), else measured from the spot
  function roomAt(house, x, y, z) {
    for (const r of house.rooms || []) if (x > r.x0 && x < r.x1 && y > r.y0 && y < r.y1 && Math.abs(r.z - z) < 0.5 * M) {
      return { id: `room:${house.id}:${r.x0.toFixed(1)},${r.y0.toFixed(1)},${r.z.toFixed(1)}`, box: [r.x0, r.x1, r.y0, r.y1], floor: r.z, ceil: ceilingOf(house, r.z, (r.x0 + r.x1) / 2, (r.y0 + r.y1) / 2), kind: r.kind };
    }
    // measured from a spot inside the building (pulled in if it isn't), and never beyond the building's own outline
    const ins = house.inside || [];
    const inside = (qx, qy) => ins.some((r) => qx > r[0] && qx < r[1] && qy > r[2] && qy < r[3]);
    if (ins.length && !inside(x, y)) {
      const cx = ins.reduce((a, r) => a + (r[0] + r[1]) / 2, 0) / ins.length, cy = ins.reduce((a, r) => a + (r[2] + r[3]) / 2, 0) / ins.length;
      for (let k = 1; k <= 20 && !inside(x, y); k++) { x += (cx - x) * 0.1; y += (cy - y) * 0.1; }
    }
    const b = measure(x, y, z, false);
    if (ins.length) {
      b[0] = Math.max(b[0], Math.min(...ins.map((r) => r[0]))); b[1] = Math.min(b[1], Math.max(...ins.map((r) => r[1])));
      b[2] = Math.max(b[2], Math.min(...ins.map((r) => r[2]))); b[3] = Math.min(b[3], Math.max(...ins.map((r) => r[3])));
    }
    return { id: `measured:${house.id}:${b.map((v) => v.toFixed(0)).join()}:${z.toFixed(1)}`, box: b, floor: z, ceil: ceilingOf(house, z, x, y) };
  }
  // A flight of stairs (the steps and landings near the player): its box, the storeys it joins, and the room at each end
  // (just beyond its first and its last step, so outside a stair core). Kept per flight.
  const flights = new Map();
  function flightOf(house) {
    // only this flight: the steps between the storey under the player and the one over them (stacked flights apart)
    const lv = house.levels || [], z = P.floor != null ? P.floor : house.base;
    const below = lv.filter((l) => l <= z + 0.05).pop() ?? house.base, above = lv.find((l) => l > z + 0.05) ?? z + 4 * M;
    const steps = (W.decks || []).filter((d) => (d.kind === 'step' || d.kind === 'landing') && d.h >= below - 0.1 && d.h <= above + 0.1 && Math.hypot((d.x0 + d.x1) / 2 - P.x, (d.y0 + d.y1) / 2 - P.y) < 4.5).sort((a, b) => a.h - b.h);
    if (steps.length < 2) return null;
    const sb = [Math.min(...steps.map((d) => d.x0)), Math.max(...steps.map((d) => d.x1)), Math.min(...steps.map((d) => d.y0)), Math.max(...steps.map((d) => d.y1))];
    const id = `stairs:${house.id}:${sb.map((v) => v.toFixed(0)).join()}:${below.toFixed(1)}`;
    if (flights.has(id)) return flights.get(id);
    const c = (d) => [(d.x0 + d.x1) / 2, (d.y0 + d.y1) / 2], lo = steps[0], hi = steps[steps.length - 1];
    const out = (a, b, k) => { const [ax, ay] = c(a), [bx, by] = c(b), L = Math.hypot(ax - bx, ay - by) || 1; return [ax + (ax - bx) / L * k, ay + (ay - by) / L * k]; };
    const fl = lv.filter((l) => l <= lo.h + 0.3 * M).pop() ?? Math.min(lo.h, house.base), up = lv.find((l) => l >= hi.h - 0.3 * M) ?? hi.h;
    const [fx, fy] = out(lo, steps[1], 1.0), [tx, ty] = out(hi, steps[steps.length - 2], 1.0);
    const f = { id, sb: [sb[0] - 0.2, sb[1] + 0.2, sb[2] - 0.2, sb[3] + 0.2], fl, up, down: roomAt(house, fx, fy, fl), top: roomAt(house, tx, ty, up) };
    flights.set(id, f); return f;
  }
  const onStairs = () => { const k = deckKind(); return k === 'step' || k === 'landing'; };
  // the nearest wall in each of the four directions (the shortest of 9 rays round each, measured along it, so a doorway
  // can't let the box out)
  function measure(x, y, z, noStair) {
    if (!grid) buildGrid();
    const out = [];
    for (const [ax, ay] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
      let best = 12;
      for (let k = -4; k <= 4; k++) {
        const a = Math.atan2(ay, ax) + k * 0.09, dx = Math.cos(a), dy = Math.sin(a); let d = 0.1;
        while (d < 12 && !blocked(x + dx * d, y + dy * d, z + 0.6 * M, noStair)) d += 0.1;
        best = Math.min(best, d * Math.cos(k * 0.09));
      }
      out.push(best);
    }
    return [x - out[0], x + out[1], y - out[2], y + out[3]];
  }
  // another storey: a different room (the stairs are handled on their own, in update)
  const left = (r) => !r.cave && P.floor != null && Math.abs(P.floor - r.floor) > 0.5 * M;
  const inRoom = (r, x, y, pad) => x > r.box[0] - pad && x < r.box[1] + pad && y > r.box[2] - pad && y < r.box[3] + pad;

  // ================================================================== INDOOR: the fixed room camera
  const indoor = {
    room: null, base: { pos: new THREE_V(), look: new THREE_V(), yaw: 0, pitch: 0, fov: 60 },
    aim: { yaw: 0, pitch: 0 }, goal: { yaw: 0, pitch: 0 },      // the small turn that keeps the player in the frame (0 = none)
    count: 0, reason: '', near: 1,                                // (how often, and why, the camera was placed: for the tests)
    // the room's one camera: placed on entering (and only moved to the far side if the player walks into its own corner)
    place(room, reason) {
      const b = room.box, fl = room.floor, top = room.ceil - IN.ceilGap;
      let px, py, h;
      if (room.cave && room.house && room.house.camSpot) {
        // a cave: the walkable spot in this chamber furthest from the player, under its own rock
        const s = room.house.camSpot(room.src, P.x, P.y); px = s.x; py = s.y; h = Math.min(s.ceil - IN.ceilGap - 0.25, s.floor + 3.4 * M);
      } else {
        // a room: the corner furthest from the player, a little in from both walls, just under the ceiling
        const ins = (lo, hi) => Math.min(IN.inset, (hi - lo) * 0.18);
        const xs = [b[0] + ins(b[0], b[1]), b[1] - ins(b[0], b[1])], ys = [b[2] + ins(b[2], b[3]), b[3] - ins(b[2], b[3])];
        let far = -1;
        for (const x of xs) for (const y of ys) { const d = Math.hypot(x - P.x, y - P.y); if (d > far) { far = d; px = x; py = y; } }
        h = top;
      }
      h = Math.max(fl + 1.2 * M, Math.min(top, h));
      // the three-quarter view: towards the room's far side (60% of the way to the opposite corner), down to just over the floor
      const cx = (b[0] + b[1]) / 2, cy = (b[2] + b[3]) / 2;
      let lx = px + (2 * cx - px - px) * 0.6, ly = py + (2 * cy - py - py) * 0.6, lz = fl + 0.6 * M;
      this.base.pos.set(px, h, py); this.base.look.set(lx, lz, ly);
      const dx = lx - px, dz = ly - py, dy = lz - h;
      this.base.yaw = Math.atan2(-dx, -dz); this.base.pitch = Math.atan2(-dy, Math.hypot(dx, dz));
      this.base.fov = camera.aspect < 1 ? IN.fov[0] : IN.fov[1];
      this.aim.yaw = this.aim.pitch = this.goal.yaw = this.goal.pitch = 0;
      // under the camera the player can't be shown: this close to its spot, it goes to the far side (once)
      this.near = clampR(0.2 * Math.hypot(b[1] - b[0], b[3] - b[2]), [0.7, 1.1]);
      this.count++; this.reason = reason; this.roomId = room.id;
    },
    // how far (radians, across and up) the player's feet and head are outside the middle `lim` of the picture (-1..1),
    // seen from the fixed place with a given turn (measured with a copy of the camera; the real one is never touched)
    outside(ay, ap, lim) {
      const bp = this.base, yaw = bp.yaw + ay, pitch = clampR(bp.pitch - ap, [-0.9, 1.45]);
      probe.position.copy(bp.pos); probe.fov = bp.fov; probe.aspect = camera.aspect;
      probe.lookAt(bp.pos.x - Math.sin(yaw) * Math.cos(pitch), bp.pos.y - Math.sin(pitch), bp.pos.z - Math.cos(yaw) * Math.cos(pitch));
      probe.updateMatrixWorld();
      const tv = Math.tan((bp.fov * Math.PI) / 360), th = tv * camera.aspect, hL = Math.atan(lim * th), vL = Math.atan(lim * tv);
      const fl = P.floor != null ? P.floor : 0, feetY = fl + (P.z || 0) * 0.5 + 0.05;
      // the furthest out on each side (feet and head); out on both sides at once (the player close and tall in the
      // picture): centre them between the two edges
      let r = 0, l = 0, u = 0, d = 0;
      for (const hy of [feetY, feetY + P.c.size * 1.05]) {
        pv.set(P.x, hy, P.y).applyMatrix4(probe.matrixWorldInverse);
        // the angles as the picture shows them (the same projection as the screen's); behind the lens: as far out as can be
        const zf = -pv.z, ha = zf > 0.01 ? Math.atan(pv.x / zf) : Math.sign(pv.x || 1) * 1.5, va = zf > 0.01 ? Math.atan(pv.y / zf) : Math.sign(pv.y || 1) * 1.5;
        r = Math.max(r, ha - hL); l = Math.max(l, -hL - ha); u = Math.max(u, va - vL); d = Math.max(d, -vL - va);
      }
      const side = (p, n) => (p > 0 && n > 0 ? (p - n) / 2 : p > 0 ? p : n > 0 ? -n : 0);
      const ex = side(r, l), ey = side(u, d);
      if (!ex && (r > 0 || l > 0) && !ey && (u > 0 || d > 0)) return [1e-6, 1e-6];      // out, but centred already: keep it so
      return [ex, ey];
    },
    // every frame: the fixed place; the view turns only as far as needed to keep the player inside the safe frame, and
    // stops exactly when it gets there (a goal, reached and held: no endless easing, no drift)
    pose(dt, out) {
      const bp = this.base, A = this.aim, G = this.goal, lim = IN.frame[1] * 2 - 1;
      out.pos.copy(bp.pos); out.fov = bp.fov;
      const [ex, ey] = this.outside(A.yaw, A.pitch, lim);
      if (ex || ey) {
        // leaving the picture: a new goal that brings them well inside (right: the view turns right; up: it lifts)
        const [tx, ty] = this.outside(A.yaw, A.pitch, lim - 0.14);
        G.yaw = clampR(A.yaw - tx, [-1.2, 1.2]); G.pitch = clampR(A.pitch + ty, [-0.5, 1.7]);      // (up to looking up a stairwell at the player overhead)
      } else if (G.yaw || G.pitch) {
        // back to the room's own view (the whole room), but only while the player would stay well inside it there
        const [bx, by] = this.outside(0, 0, lim - 0.26);
        if (!bx && !by) G.yaw = G.pitch = 0;
      }
      const k = 1 - Math.exp(-dt / 0.3);
      for (const c of ['yaw', 'pitch']) { const d = G[c] - A[c]; A[c] = Math.abs(d) < 0.002 ? G[c] : A[c] + d * k; }
      const yaw = bp.yaw + A.yaw, pitch = clampR(bp.pitch - A.pitch, [-0.9, 1.45]);
      out.look.set(bp.pos.x - Math.sin(yaw) * Math.cos(pitch), bp.pos.y - Math.sin(pitch), bp.pos.z - Math.cos(yaw) * Math.cos(pitch));
      // (the D-pad keeps the room's own direction: rig.yaw; the picture and the people use the real one)
      out.yaw = yaw; out.pitch = pitch;
      out.dist = Math.hypot(P.x - bp.pos.x, P.y - bp.pos.z);
    },
  };

  // ================================================================== the rig: one controller at a time, glides between
  const env = { house: null, room: null, mode: 'outdoor', clip: null, ceil: null, box: null, floorY: null };
  let pend = null, pendT = 0, leaveT = 0, glideT = 0;
  const from = { pos: new THREE_V(), q: new THREE_Q(), fov: FOV_OUT }, view = { pos: new THREE_V(), look: new THREE_V(), fov: FOV_OUT, yaw: 0, pitch: 0, dist: 0, shift: 0 };
  const tmpQ = new THREE_Q();
  function startGlide() { from.pos.copy(camera.position); from.q.copy(camera.quaternion); from.fov = camera.fov; glideT = IN.glide; }
  function update(dt, house0) {
    // in or out only once it has held for a moment: a doorway's edge never flips the view
    let house = env.house;
    if (house0 !== env.house) { if (pend !== house0) { pend = house0; pendT = 0; } pendT += dt; if (pendT >= IN.hold) house = house0; }
    else { pend = null; pendT = 0; }
    if (house !== env.house) { env.house = house; env.room = null; startGlide(); }
    // indoors: the room (found once; a new room only once the player has left this one for a moment)
    const F = house && !house.cave && onStairs() ? flightOf(house) : null;
    if (F) {
      // on the stairs the camera belongs to the storey the player is on: the room at the foot of the flight on its lower
      // half, the room at its top on its upper half (or the room they came from, on that storey: then it doesn't move
      // at all). The drawn space is that room and the stairwell, reaching up or down only as far as the player.
      const isUp = (P.floor != null ? P.floor : F.fl) > (F.fl + F.up) / 2, key = F.id + (isUp ? ':up' : ':down');
      if (!env.room || env.room.key !== key) {
        const cur = env.room && (env.room.via || env.room), lvl = isUp ? F.up : F.fl;
        const T = cur && !cur.cave && Math.abs(cur.floor - lvl) < 0.5 * M ? cur : (isUp ? F.top : F.down);
        const had = !!env.room;
        env.room = { key, id: key + '|' + T.id, via: T, house, stairs: true, dyn: true, floor: T.floor, ceil: T.ceil,
          box: [Math.min(T.box[0], F.sb[0]), Math.max(T.box[1], F.sb[1]), Math.min(T.box[2], F.sb[2]), Math.max(T.box[3], F.sb[3])] };
        if (indoor.roomId !== T.id) { T.house = house; indoor.place(T, 'room'); if (had) startGlide(); }
      }
      leaveT = 0;
    } else if (house) {
      if (!env.room) { const r = findRoom(house); if (r) { r.house = house; env.room = r; indoor.place(r, 'enter'); } }
      else if (env.room.stairs || !inRoom(env.room, P.x, P.y, 0.25) || left(env.room)) {
        leaveT += dt;
        if (leaveT > 0.25) {
          const r = findRoom(house); leaveT = 0;
          if (r && env.room.via && r.id === env.room.via.id) env.room = env.room.via;          // off the stairs into the camera's own room: nothing moves
          else if (r && r.id !== env.room.id) { r.house = house; env.room = r; indoor.place(r, 'room'); startGlide(); }
        }
      } else {
        leaveT = 0;
        // the player has walked into the camera's own corner (under it they can't be shown): once, to the far side
        if (glideT <= 0 && Math.hypot(P.x - indoor.base.pos.x, P.y - indoor.base.pos.z) < indoor.near) { indoor.place(env.room, 'near'); startGlide(); }
      }
    }
    const room = env.room, indoorOn = !!(house && room);
    env.mode = indoorOn ? 'indoor' : 'outdoor';
    (indoorOn ? indoor : outdoor).pose(dt, view);
    // the camera: the active controller's pose (a glide from where it was, after a switch)
    camera.position.copy(view.pos); camera.lookAt(view.look);
    if (glideT > 0) {
      glideT -= dt; const t = smooth(1 - Math.max(0, glideT) / IN.glide);
      tmpQ.copy(camera.quaternion); camera.position.lerpVectors(from.pos, view.pos, t); camera.quaternion.slerpQuaternions(from.q, tmpQ, t);
      camera.fov = from.fov + (view.fov - from.fov) * t;
    } else camera.fov = view.fov;
    // indoors nothing right at the lens (a ceiling lamp hanging by the camera): the near cut a little further out
    // (0.28 squares: still nearer than the walls, 0.32 away, and the ceiling over it)
    camera.near = indoorOn ? 0.28 : opt && opt.lobby && view.dist > 2.2 ? 0.4 : 0.1;      // (13 Dec 2026) the game lobby too: no lamp, leaf or rail right against the view
    if (indoorOn) camera.clearViewOffset(); else camera.setViewOffset(camera.aspect, 1, 0, view.shift / 2, camera.aspect, 1);      // (in screen heights: it resets the aspect; also updates the lens)
    // the room's clip box: the room with its walls (a little past their faces), from just under its floor to its ceiling
    if (indoorOn) {
      const b = room.box, w = room.cave ? 2.2 : 0.32;
      env.box = b; env.floorY = room.floor; env.ceil = room.ceil;
      let top = room.ceil + (room.cave ? 0.6 * M : 0.08), bot = room.floor - (room.cave ? 1.2 * M : 0.12);
      if (room.dyn) {
        // on the stairs: above the ceiling or under the floor only as far as the player's own body
        const feet = (P.floor || 0) + (P.z || 0) * 0.5;
        top = Math.max(top, feet + P.c.size * 1.15 + 0.25); bot = Math.min(bot, feet - 0.15);
      }
      env.clip = [b[0] - w, b[1] + w, b[2] - w, b[3] + w, bot, top];
    } else { env.box = null; env.clip = null; env.ceil = null; env.floorY = null; }
    const ty = (P.floor != null ? P.floor : W.heightAt(P.x, P.y)) + (P.z || 0) * 0.5 + P.c.size * LIFT;
    return { yaw: view.yaw, pitch: view.pitch, dist: view.dist, target: [P.x, ty, P.y], indoor: indoorOn };
  }
  // the gestures reach only the active controller: indoors they do nothing (the room camera is fixed)
  const gate = (fn) => (...a) => { if (env.mode === 'outdoor') fn(...a); };
  // scripts and tests can set the OUTDOOR view only; nothing can move the room camera
  function snap(o) {
    if (o.yaw != null) user.yaw = o.yaw;
    if (o.pitch != null) user.pitch = o.pitch;
    if (o.dist != null) user.dist = clampR(o.dist, far());
  }
  return {
    update, rotate: gate(outdoor.rotate), zoom: gate(outdoor.zoom), turn: gate(outdoor.turn), snap, user, cur, env, clip: () => env.clip,
    get indoor() { return env.mode === 'indoor'; }, roomCam: () => (env.mode === 'indoor' ? { id: env.room.id, pos: indoor.base.pos.toArray(), fov: indoor.base.fov, yaw: indoor.base.yaw, count: indoor.count, reason: indoor.reason, near: indoor.near } : null),
    // the D-pad turns with the view: indoors with the room camera's fixed direction, outdoors with the player's view
    get yaw() { return env.mode === 'indoor' ? indoor.base.yaw : user.yaw; }, presets: CAMERA_PRESETS,
  };
}
