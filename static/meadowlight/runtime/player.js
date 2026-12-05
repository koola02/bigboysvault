// MEADOWLIGHT — the player's movement (Tutorial Parts 9.1, 10, 11): the joystick (or WASD/arrows) moves the character
// the way the camera looks; speeds walk 2.1 m/s, jog 3.6 m/s, run 5.6 m/s with smooth acceleration and turning (no
// snapping); the feet follow floors, stairs, roads, bridges and the terrain; deep water means swimming; doors open as
// you walk into them and close behind you; the animation system is told the true ground speed so feet never slide.
import * as THREE from 'three';

export function createPlayer({ physics, character, audio, events }) {
  const P = { x: 0, y: 0, z: 0, vy: 0, yaw: 0, speed: 0, h: 1.6, r: 0.32, grounded: true, swimming: false, onStairs: false, mode: 'walk', busy: null, room: null, building: null };
  const body = { x: 0, z: 0, y: 0, h: 1.6, r: 0.32, self: null, onDoor: null };
  let stepAcc = 0, lastDoor = null;
  const fwd = new THREE.Vector3(), right = new THREE.Vector3();
  P.place = (x, z, yaw = 0) => { P.x = x; P.z = z; P.yaw = yaw; P.y = physics.floorAt(x, z).y; P.vy = 0; };
  P.update = (dt, input, camRig) => {
    const SP = { walk: 2.1, jog: 3.6, run: 5.6 }, want = input.run ? 'run' : input.jog ? 'jog' : 'walk';
    let mx = input.x, mz = input.y, mag = Math.min(1, Math.hypot(mx, mz));
    if (P.busy) mag = 0;                                                     // in an activity (sitting, fishing, cooking...)
    camRig.forward(fwd); right.set(-fwd.z, 0, fwd.x);
    const dirX = fwd.x * mz + right.x * mx, dirZ = fwd.z * mz + right.z * mx, dl = Math.hypot(dirX, dirZ);   // input.y = +1 is forward
    const swimSpeed = 1.6, top = P.swimming ? swimSpeed : SP[want] * (mag > 0.85 ? 1 : 0.45 + mag * 0.55);
    const targetSpeed = mag > 0.08 ? top : 0;
    P.speed += (targetSpeed - P.speed) * Math.min(1, dt * (targetSpeed > P.speed ? 6 : 9));
    if (dl > 1e-4 && mag > 0.08) {
      const wantYaw = Math.atan2(dirX, dirZ); let d = wantYaw - P.yaw; d = Math.atan2(Math.sin(d), Math.cos(d));
      P.yaw += d * Math.min(1, dt * (P.swimming ? 5 : 10));
    }
    // move in small steps so thin walls can't be crossed in one frame
    const dist = P.speed * dt, n = Math.max(1, Math.ceil(dist / 0.12));
    for (let k = 0; k < n; k++) {
      const ox = P.x, oz = P.z, nx = P.x + Math.sin(P.yaw) * dist / n, nz = P.z + Math.cos(P.yaw) * dist / n;
      if (!physics.walkable(nx, nz, P.y)) { P.speed *= 0.6; break; }
      body.x = nx; body.z = nz; body.y = P.y; body.onDoor = (door) => { if (!door.open) { door.toggle(); lastDoor = door; audio?.play('door_open', { pos: door.pos }); events?.emit('door', door); } };
      physics.resolve(body);
      P.x = body.x; P.z = body.z;
      const f = physics.floorAt(P.x, P.z, P.y);
      if (P.grounded && f.y < P.y + 0.45) { if (f.y > P.y - 0.6) P.y = f.y; else P.grounded = false; }
      else if (!P.grounded) { /* falling */ }
      else { P.x = ox; P.z = oz; }
      P.onStairs = !!f.stair; P.building = f.building || null;
    }
    // doors open as you walk up to them (the closed ones within reach, ahead of you)
    for (const b of physics.buildings) {
      const f = b.footprint; if (!f || P.x < f.x0 - 3 || P.x > f.x1 + 3 || P.z < f.z0 - 3 || P.z > f.z1 + 3) continue;
      for (const d of b.doors || []) if (!d.open && Math.abs(d.pos.y - 1 - P.y) < 1.4 && Math.hypot(d.pos.x - P.x, d.pos.z - P.z) < 1.25 && P.speed > 0.3) { d.toggle(); lastDoor = d; audio?.play('door_open', { pos: d.pos }); events?.emit('door', d); character?.anim.play('openDoor'); }
    }
    // close the door behind you once you are clear of it
    if (lastDoor && lastDoor.open && Math.hypot(P.x - lastDoor.pos.x, P.z - lastDoor.pos.z) > 2.4) { lastDoor.toggle(); audio?.play('door_close', { pos: lastDoor.pos }); lastDoor = null; }
    // water: swimming where it is deeper than about 1 m
    const wl = physics.waterAt(P.x, P.z), ground = physics.floorAt(P.x, P.z, P.y);
    const depth = wl == null ? 0 : wl - ground.y;
    const swimming = depth > 1.05 && !ground.bridge && !ground.building;
    if (swimming !== P.swimming) { P.swimming = swimming; audio?.play('splash', { pos: P }); }
    // jumping and gravity
    if (input.jump && P.grounded && !P.swimming && !P.busy) { P.vy = 4.4; P.grounded = false; audio?.play('jump', { pos: P }); character?.anim.play('jump'); }
    if (P.swimming) { P.y = wl - 1.15; P.vy = 0; P.grounded = true; }
    else if (!P.grounded) {
      P.vy -= 13 * dt; P.y += P.vy * dt;
      if (P.y <= ground.y && P.vy <= 0) { P.y = ground.y; P.vy = 0; P.grounded = true; audio?.play('land', { pos: P }); }
    } else P.y += (ground.y - P.y) * Math.min(1, dt * 20);
    // footsteps from the real distance travelled (two per stride)
    if (P.grounded && !P.swimming && P.speed > 0.4) {
      stepAcc += P.speed * dt; const stride = P.speed > 4.5 ? 1.5 : P.speed > 3 ? 1.2 : 0.75;
      if (stepAcc > stride) { stepAcc = 0; audio?.step(physics.surfaceAt(P.x, P.z, P.y), P.speed > 4.5); }
    } else if (P.swimming && P.speed > 0.4) { stepAcc += dt; if (stepAcc > 0.9) { stepAcc = 0; audio?.play('swim_stroke', { pos: P }); } }
    if (character) {
      character.root.position.set(P.x, P.y, P.z); character.root.rotation.y = P.yaw;
      character.anim.setMove({ speed: P.speed, grounded: P.grounded, swimming: P.swimming, stairs: P.onStairs, vy: P.vy });
    }
  };
  return P;
}
