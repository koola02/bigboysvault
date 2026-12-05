// MEADOWLIGHT — the camera system (Tutorial Part 10): gesture input, the outdoor exploration camera, the indoor room
// camera and the transitions between them.
//
// GESTURES (both cameras use the same recogniser, with clear, separate gestures):
//   * one finger (or mouse drag) on open screen: the swipe's direction is locked after the first 12 px — within 30 deg of
//     level it only turns, within 30 deg of upright it only tilts; diagonals do nothing (no drift). Swipe left turns the
//     camera to the right, swipe right turns it to the left; swipe up raises the camera, swipe down lowers it.
//   * two fingers: pinch only. A pinch counts once the distance between the fingers has changed by more than 10% (so two
//     fingers resting or sliding together never zoom). Mouse wheel zooms on desktop. Q/E turn, R/F tilt on a keyboard.
//   * nothing moves after the finger lifts (no inertia). Touches that begin on the joystick or a button are ignored.
// OUTDOOR: a smooth third-person follow camera: critically damped follow, zoom 3.5–26 m, tilt limits, never under the
//   terrain, pulled in front of any wall between it and the character (character always visible), no sudden jumps.
// INDOOR (Sims/cozy-game rule): when the character is inside a room the camera works inside THAT room's box: it stays
//   between the room's walls and under its ceiling, looks down at a three-quarter angle wide enough to show the room,
//   never sees through walls, other rooms, other floors or outside; it turns with a one-finger horizontal swipe, tilts
//   within limits, zooms only by a deliberate pinch, and never zooms by itself.
// TRANSITIONS: entering or leaving a room eases the camera over 0.9 s along a path through the doorway, so it never
//   cuts through a wall and the character stays in view.
import * as THREE from 'three';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));

export function createGestures(el, { ignore = () => false } = {}) {
  const pts = new Map(); let lock = null, acc = [0, 0], pinch0 = 0, pinching = false;
  const out = { dx: 0, dy: 0, zoom: 1, active: false };
  const down = (e) => { if (ignore(e)) return; el.setPointerCapture?.(e.pointerId); pts.set(e.pointerId, [e.clientX, e.clientY]); if (pts.size === 1) { lock = null; acc = [0, 0]; } if (pts.size === 2) { const [a, b] = [...pts.values()]; pinch0 = Math.hypot(a[0] - b[0], a[1] - b[1]); pinching = false; lock = 'none'; } };
  const move = (e) => {
    if (!pts.has(e.pointerId)) return; const prev = pts.get(e.pointerId); pts.set(e.pointerId, [e.clientX, e.clientY]);
    if (pts.size === 1 && lock !== 'none') {
      const dx = e.clientX - prev[0], dy = e.clientY - prev[1]; acc[0] += dx; acc[1] += dy;
      if (!lock && Math.hypot(acc[0], acc[1]) > 12) { const a = Math.atan2(Math.abs(acc[1]), Math.abs(acc[0])) * 180 / Math.PI; lock = a < 30 ? 'h' : a > 60 ? 'v' : 'none'; }
      if (lock === 'h') out.dx += dx; else if (lock === 'v') out.dy += dy;
    } else if (pts.size === 2) {
      const [a, b] = [...pts.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]);
      if (!pinching && Math.abs(d - pinch0) / Math.max(1, pinch0) > 0.1) { pinching = true; pinch0 = d; }
      if (pinching) { out.zoom *= pinch0 / Math.max(1, d); pinch0 = d; }
    }
  };
  const up = (e) => { pts.delete(e.pointerId); if (pts.size === 0) { lock = null; pinching = false; } };
  const wheel = (e) => { e.preventDefault(); out.zoom *= e.deltaY > 0 ? 1.1 : 0.91; };
  const keys = new Set(); const kd = (e) => { if (/^[qerf]$/i.test(e.key) && !(e.target && /INPUT|TEXTAREA/.test(e.target.tagName))) keys.add(e.key.toLowerCase()); }; const ku = (e) => keys.delete(e.key.toLowerCase());
  el.addEventListener('pointerdown', down); el.addEventListener('pointermove', move); el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
  el.addEventListener('wheel', wheel, { passive: false }); addEventListener('keydown', kd); addEventListener('keyup', ku);
  el.style.touchAction = 'none';
  return {
    // read and clear what happened since the last frame
    take(dt) {
      const r = { dx: out.dx, dy: out.dy, zoom: out.zoom };
      if (keys.has('q')) r.dx -= 260 * dt; if (keys.has('e')) r.dx += 260 * dt; if (keys.has('r')) r.dy -= 200 * dt; if (keys.has('f')) r.dy += 200 * dt;
      out.dx = 0; out.dy = 0; out.zoom = 1; return r;
    },
    dispose() { el.removeEventListener('pointerdown', down); el.removeEventListener('pointermove', move); el.removeEventListener('pointerup', up); el.removeEventListener('pointercancel', up); el.removeEventListener('wheel', wheel); removeEventListener('keydown', kd); removeEventListener('keyup', ku); },
  };
}

// world: { heightAt(x,z), blockers(x0,z0,x1,z1) -> wall boxes [{x0,x1,z0,z1,y0,y1}] near a segment, waterLevelAt }
export function createCamera(camera, world, opts = {}) {
  const sens = () => opts.sensitivity?.() ?? 1;
  const out = { yaw: Math.PI, pitch: 0.36, dist: 9 };           // outdoor: the player's own choices (they persist)
  const ind = { yaw: 0, pitch: 0.62, dist: 5.5 };                 // indoor: separate choices
  const target = new THREE.Vector3(), smoothT = new THREE.Vector3(), pos = new THREE.Vector3(), look = new THREE.Vector3();
  let first = true, room = null, trans = null, mode = 'outdoor';
  const tmp = new THREE.Vector3(), tmp2 = new THREE.Vector3();
  const BASE_FOV = 50, INDOOR_FOV = 66;

  // the first wall box hit on the segment a -> b (slab test), as a fraction 0..1, or 1
  function hitWalls(a, b, list = null) {
    const boxes = list || (world.blockers ? world.blockers(Math.min(a.x, b.x), Math.min(a.z, b.z), Math.max(a.x, b.x), Math.max(a.z, b.z)) : []);
    let best = 1; const d = tmp2.subVectors(b, a);
    for (const w of boxes) {
      let t0 = 0, t1 = 1;
      for (const [o, dd, lo, hi] of [[a.x, d.x, w.x0, w.x1], [a.y, d.y, w.y0, w.y1], [a.z, d.z, w.z0, w.z1]]) {
        if (Math.abs(dd) < 1e-6) { if (o < lo || o > hi) { t0 = 2; break; } continue; }
        let u = (lo - o) / dd, v = (hi - o) / dd; if (u > v) [u, v] = [v, u]; t0 = Math.max(t0, u); t1 = Math.min(t1, v); if (t0 > t1) break;
      }
      if (t0 <= t1 && t0 < best && t0 > 0.02) best = t0;
    }
    return best;
  }
  function outdoorPose(dt, P, eye) {
    const r = out.dist, cp = Math.cos(out.pitch);
    pos.set(eye.x + Math.sin(out.yaw) * cp * r, eye.y + Math.sin(out.pitch) * r, eye.z + Math.cos(out.yaw) * cp * r);
    // walls between: pull the camera in front of them (character always visible)
    let f = hitWalls(eye, pos);
    // tree crowns are solid for the camera too (cozy-game rule: nothing leafy hides the character)
    if (world.spheres) for (const s of world.spheres(Math.min(eye.x, pos.x) - 8, Math.min(eye.z, pos.z) - 8, Math.max(eye.x, pos.x) + 8, Math.max(eye.z, pos.z) + 8)) {
      const dx = pos.x - eye.x, dy = pos.y - eye.y, dz = pos.z - eye.z, ox = eye.x - s.x, oy = eye.y - s.y, oz = eye.z - s.z;
      const a = dx * dx + dy * dy + dz * dz, bq = 2 * (ox * dx + oy * dy + oz * dz), c = ox * ox + oy * oy + oz * oz - s.r * s.r, disc = bq * bq - 4 * a * c;
      if (c < 0) continue;                                         // the character stands under this crown: no pull-in
      if (disc > 0) { const t = (-bq - Math.sqrt(disc)) / (2 * a); if (t > 0.05 && t < f) f = t; }
    }
    if (f < 1) pos.lerpVectors(eye, pos, Math.max(0.12, f - 0.06));
    // never under the ground or the water
    const g = Math.max(world.heightAt(pos.x, pos.z), world.waterLevelAt?.(pos.x, pos.z) ?? -1e9) + 0.6;
    if (pos.y < g) pos.y = g;
    look.copy(eye);
  }
  // the room pose, trying steeper views when furniture leaves less than 2.2 m of clear view (the player's own tilt is
  // kept; this only lifts the camera for as long as the furniture is in the way)
  function indoorPose(dt, P, eye, rm) {
    const own = ind.pitch; let bestP = own, bestD = -1;
    for (const p of [own, Math.max(own, 1.0), Math.max(own, 1.18), 1.32]) {
      ind.pitch = p; indoorPose1(dt, P, eye, rm); const d = pos.distanceTo(eye);
      if (d > bestD + 0.05) { bestD = d; bestP = p; } if (d >= 2.2) break;
    }
    ind.pitch = bestP; const r = indoorPose1(dt, P, eye, rm); ind.pitch = own; return r;
  }
  function indoorPose1(dt, P, eye, rm) {
    const b = rm.box, m = 0.42, x0 = b.x0 + m, x1 = b.x1 - m, z0 = b.z0 + m, z1 = b.z1 - m, ceil = b.y1 - 0.18, floor = b.y0 + 0.4;
    // the furthest distance that fits inside the room along this direction, then the player's zoom within it
    const dir = tmp.set(Math.sin(ind.yaw) * Math.cos(ind.pitch), Math.sin(ind.pitch), Math.cos(ind.yaw) * Math.cos(ind.pitch));
    let maxD = 30;
    for (const [o, dd, lo, hi] of [[eye.x, dir.x, x0, x1], [eye.y, dir.y, floor, ceil], [eye.z, dir.z, z0, z1]]) { if (dd > 1e-5) maxD = Math.min(maxD, (hi - o) / dd); else if (dd < -1e-5) maxD = Math.min(maxD, (lo - o) / dd); }
    maxD = Math.max(1.2, maxD);
    const d = Math.min(ind.dist, maxD);
    pos.copy(eye).addScaledVector(dir, d);
    pos.x = clamp(pos.x, x0, x1); pos.z = clamp(pos.z, z0, z1); pos.y = clamp(pos.y, floor, ceil);
    // furniture between the camera and the character: come forward of it (tall pieces: wardrobes, bed canopies, shelves)
    if (rm.obstacles?.length) { const f = hitWalls(eye, pos, rm.obstacles); if (f < 1) pos.lerpVectors(eye, pos, Math.max(0.2, f - 0.05)); }
    look.copy(eye);
    return maxD;
  }
  return {
    get mode() { return mode; }, get room() { return room; }, out, ind,
    snapBehind(yaw) { out.yaw = yaw; first = true; },
    // room: the room the character is in (from the building), or null outdoors
    update(dt, P, g, nextRoom) {
      const s = sens();
      const eye = target.set(P.x, P.y + (P.h || 1.6) * 0.82, P.z);
      if (first) { smoothT.copy(eye); first = false; }
      smoothT.x = damp(smoothT.x, eye.x, 12, dt); smoothT.y = damp(smoothT.y, eye.y, 8, dt); smoothT.z = damp(smoothT.z, eye.z, 12, dt);
      // room changes start a transition
      if ((nextRoom?.id || null) !== (room?.id || null)) {
        trans = { t: 0, fromPos: camera.position.clone(), fromLook: look.clone(), door: nextRoom?.door || room?.door || null, fov0: camera.fov };
        if (nextRoom) {
          // the room camera starts in the corner furthest from the character, high and looking down across the room
          // the corner with the longest clear view of the character (walls and furniture considered)
          const b = nextRoom.box; let bestYaw = ind.yaw, bd = -1; const e0 = tmp2.set(P.x, P.y + (P.h || 1.6) * 0.82, P.z).clone();
          ind.pitch = 0.8; ind.dist = 9;
          for (const [cx, cz] of [[b.x0, b.z0], [b.x1, b.z0], [b.x0, b.z1], [b.x1, b.z1]]) {
            ind.yaw = Math.atan2(cx - P.x, cz - P.z); indoorPose(0, P, e0, nextRoom); const d = pos.distanceTo(e0);
            if (d > bd) { bd = d; bestYaw = ind.yaw; }
          }
          ind.yaw = bestYaw;
        }
        if (!nextRoom && room) { out.yaw = ind.yaw; }
        room = nextRoom; mode = room ? 'indoor' : 'outdoor';
      }
      // the gestures move the active camera only
      const c = room ? ind : out;
      c.yaw += g.dx * 0.0062 * s;                                   // swipe left (dx < 0) turns the view to the right
      c.pitch = clamp(c.pitch - g.dy * 0.0045 * s,                      // swipe up (dy < 0) raises the camera
         room ? 0.28 : -0.05, room ? 1.15 : 1.22);
      if (g.zoom !== 1) c.dist = clamp(c.dist * g.zoom, room ? 1.6 : 3.5, room ? 9 : 26);
      if (room) indoorPose(dt, P, smoothT, room); else outdoorPose(dt, P, smoothT);
      const fov = room ? INDOOR_FOV : BASE_FOV;
      if (trans) {
        trans.t += dt / 0.9; const t = clamp(trans.t, 0, 1), e = t * t * (3 - 2 * t);
        // through the doorway: the path bends via a point just outside the door (when there is one)
        if (trans.door) {
          const dp = tmp.set(trans.door.x, trans.door.y + 1.7, trans.door.z);
          const a = trans.fromPos, b = pos, q = 1 - e;
          camera.position.set(q * q * a.x + 2 * q * e * dp.x + e * e * b.x, q * q * a.y + 2 * q * e * dp.y + e * e * b.y, q * q * a.z + 2 * q * e * dp.z + e * e * b.z);
        } else camera.position.lerpVectors(trans.fromPos, pos, e);
        camera.fov = trans.fov0 + (fov - trans.fov0) * e; camera.updateProjectionMatrix();
        camera.lookAt(tmp2.lerpVectors(trans.fromLook, look, e));
        if (trans.t >= 1) trans = null;
      } else {
        camera.position.copy(pos); camera.lookAt(look);
        if (camera.fov !== fov) { camera.fov = fov; camera.updateProjectionMatrix(); }
      }
    },
    // the direction "forward" for the joystick: away from the camera on the ground
    forward(out3 = new THREE.Vector3()) { const yaw = room ? ind.yaw : out.yaw; return out3.set(-Math.sin(yaw), 0, -Math.cos(yaw)); },
    get yaw() { return room ? ind.yaw : out.yaw; },
  };
}
