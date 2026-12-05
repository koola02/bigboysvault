// MEADOWLIGHT — the character animation system (Tutorial Part 9). Procedural, so every action fits every body mold.
//
// Layers, evaluated every frame:
//   1. LOCOMOTION: idle / walk / jog / run / turn-in-place / swim / stairs / air, blended by ground speed. Legs use
//      two-bone IK: the stance foot moves back at exactly the ground speed, so feet never slide; the stride length and
//      cadence follow the speed and the leg length.
//   2. ACTIONS: one-shot or looping poses (wave, sit, cook, fishing ...) cross-faded over the locomotion with a body
//      mask (full, upper body, arms), with timed events (onEvent) and optional props in the hands.
//   3. LOOK-AT: neck and head turn towards a target within limits; the eyes (face.js) take the rest.
//   4. SECONDARY MOTION: spring bones for hair chains and the skirt (stable verlet, damped, with body colliders).
//   5. FACE: blinking, expressions, talk visemes (face.js), driven by the actions.
//
// Poses are Euler offsets (radians, order ZXY: twist innermost) on top of the rest pose, plus a hips offset. Authoring
// uses semantic helpers (arm raise / swing / elbow, leg swing / knee, spine bend ...) that handle left/right mirroring.
import * as THREE from 'three';
import { BONES, B, HAIR_CHAINS, SKIRT_BONES } from './mold.js';
import { softCyl, rbox, tube, lathe, sphere, finish, merge, place } from '../core/geom.js';
import { mlMat, TEX } from '../core/materials.js';
import { WOOD, METAL, CLOTH, FLOWER, CREAM, FABRIC, INK, mixHex } from '../core/palette.js';

const NB = BONES.length;
const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
const sm = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const D = Math.PI / 180, TAU = Math.PI * 2;
const ease = (t) => t * t * (3 - 2 * t);
const osc = (t, f = 1, ph = 0) => Math.sin((t * f + ph) * TAU);

// ------------------------------------------------------------------------------------------------ pose buffers
class Pose {
  constructor() { this.r = new Float32Array(NB * 3); this.hip = new Float32Array(3); this.feet = null; }
  clear() { this.r.fill(0); this.hip.fill(0); this.feet = null; return this; }
  rot(bone, x = 0, y = 0, z = 0) { const i = B[bone] * 3; this.r[i] += x; this.r[i + 1] += y; this.r[i + 2] += z; return this; }
  // semantic helpers (degrees). side: 'L' | 'R'
  arm(side, { raise = 0, swing = 0, twist = 0, elbow = 0, wrist = 0, wristSide = 0, curl = 0, shrug = 0, fore = 0 } = {}) {
    const m = side === 'L' ? 1 : -1;
    this.rot('shoulder' + side, 0, 0, m * shrug * D);
    this.rot('upperArm' + side, -swing * D, -m * twist * D, m * (raise - 17) * D);   // raise: degrees from hanging straight down (the rest pose is 17)
    this.rot('lowerArm' + side, -elbow * D, -m * fore * D, 0);
    this.rot('hand' + side, -wrist * D, 0, m * wristSide * D);
    this.rot('fingers' + side, 0, 0, -m * curl * D);
    this.rot('thumb' + side, -curl * 0.4 * D, 0, -m * curl * 0.3 * D);
    return this;
  }
  leg(side, { swing = 0, knee = 0, foot = 0, spread = 0, twist = 0, toes = 0 } = {}) {
    const m = side === 'L' ? 1 : -1;
    this.rot('upperLeg' + side, -swing * D, m * twist * D, m * spread * D);
    this.rot('lowerLeg' + side, knee * D, 0, 0);
    this.rot('foot' + side, -foot * D, 0, 0);
    this.rot('toes' + side, -toes * D, 0, 0);
    return this;
  }
  spine({ bend = 0, twist = 0, side = 0 } = {}) { return this.rot('spine', bend * D, twist * D, -side * D); }
  chest({ bend = 0, twist = 0, side = 0 } = {}) { return this.rot('chest', bend * D, twist * D, -side * D); }
  neck({ bend = 0, twist = 0, side = 0 } = {}) { return this.rot('neck', bend * D, twist * D, -side * D); }
  head({ bend = 0, twist = 0, side = 0 } = {}) { return this.rot('head', bend * D, twist * D, -side * D); }
  hips({ x = 0, y = 0, z = 0, pitch = 0, yaw = 0, roll = 0 } = {}) { this.hip[0] += x; this.hip[1] += y; this.hip[2] += z; return this.rot('hips', pitch * D, yaw * D, -roll * D); }
  // feet targets for IK (root space, ankle position); null = no IK this pose
  ik(side, x, y, z, footPitch = 0) { (this.feet ||= {})[side] = [x, y, z, footPitch]; return this; }
}
function blendInto(out, src, w, mask) {
  if (w <= 0) return;
  const r = out.r, s = src.r;
  for (let b = 0; b < NB; b++) { const k = w * (mask ? mask[b] : 1); if (k <= 0) continue; const i = b * 3; r[i] += (s[i] - r[i]) * k; r[i + 1] += (s[i + 1] - r[i + 1]) * k; r[i + 2] += (s[i + 2] - r[i + 2]) * k; }
  const kh = w * (mask ? mask[B.hips] : 1);
  for (let i = 0; i < 3; i++) out.hip[i] += (src.hip[i] - out.hip[i]) * kh;
  if (src.feet && kh > 0) { out.feet ||= {}; for (const sd of ['L', 'R']) if (src.feet[sd]) { const a = out.feet[sd], b2 = src.feet[sd]; out.feet[sd] = a ? a.map((v, i) => lerp(v, b2[i], kh)) : b2.slice(); } }
  else if (kh >= 0.999) out.feet = null;
}
// body masks
const MASKS = {};
{
  const mk = (pred) => { const m = new Float32Array(NB); BONES.forEach(([n], i) => { m[i] = pred(n) ? 1 : 0; }); return m; };
  const upper = (n) => /spine|chest|neck|head|shoulder|Arm|hand|fingers|thumb/.test(n);
  MASKS.full = mk((n) => !/^hair|^tail|^skirt/.test(n));
  MASKS.upper = mk(upper);
  MASKS.arms = mk((n) => /shoulder|Arm|hand|fingers|thumb/.test(n));
  MASKS.armR = mk((n) => /R$/.test(n) && /shoulder|Arm|hand|fingers|thumb/.test(n));
  MASKS.head = mk((n) => /neck|head/.test(n));
}

// ------------------------------------------------------------------------------------------------ props (held objects)
// Small models made with the core shape kit (one merged mesh, the shared material); attached to a hand bone.
function propGeo(name, k) {
  const W = (hex) => hex;
  switch (name) {
    case 'wateringCan': return merge([
      place(finish(softCyl(0.07, 0.13, 14, 0.2), CLOTH.teal, {}), { y: -0.065, rz: Math.PI / 2 }),
      place(finish(tube([[0, 0, 0], [0.06, 0.04, 0], [0.14, 0.09, 0]], 0.012, 6), CLOTH.teal), { x: 0.06, y: 0.0, rz: 0 }),
      place(finish(tube([[0, 0, -0.05], [0, 0.07, -0.02], [0, 0.07, 0.03], [0, 0, 0.05]], 0.01, 6), shadeHex2(CLOTH.teal)), { x: 0.0, y: 0.0, rz: Math.PI / 2 }),
    ]);
    case 'trowel': return merge([place(finish(softCyl(0.014, 0.1, 8), WOOD.oak, { tex: TEX.wood }), { y: -0.05 }), place(finish(rbox(0.05, 0.1, 0.008, 0.003), METAL.silver, { tex: TEX.metal }), { y: -0.14 })]);
    case 'spoon': return merge([place(finish(softCyl(0.007, 0.2, 6), WOOD.light, { tex: TEX.wood }), { y: -0.14 }), place(finish(sphere(0.022, 8), WOOD.light), { y: -0.16, sz: 0.4 })]);
    case 'cup': return merge([place(finish(lathe([[0.03, 0], [0.034, 0.02], [0.036, 0.08], [0.032, 0.08], [0.03, 0.01]], 14), CREAM), { y: -0.04 }), place(finish(tube([[0.035, 0.06, 0], [0.055, 0.045, 0], [0.035, 0.025, 0]], 0.006, 5), CREAM), { y: -0.04 })]);
    case 'book': return merge([place(finish(rbox(0.16, 0.22, 0.03, 0.005), FABRIC.teal, { tex: TEX.fabric }), {}), place(finish(rbox(0.15, 0.21, 0.026, 0.003), CREAM), { x: 0.006 })]);
    case 'fishingRod': return merge([place(finish(tube([[0, 0.05, 0], [0, -0.4, 0.02], [0, -1.1, 0.04], [0, -1.7, 0.02]], (t) => 0.012 * (1 - t * 0.7), 6), WOOD.walnut, { tex: TEX.wood }), {}), place(finish(softCyl(0.025, 0.03, 10), METAL.silver), { y: -0.1, rz: Math.PI / 2, x: 0.02 })]);
    case 'guitar': return merge([
      place(finish(lathe([[0, 0], [0.13, 0.02], [0.16, 0.1], [0.12, 0.2], [0.14, 0.3], [0.1, 0.38], [0, 0.4]], 16), WOOD.honey, { tex: TEX.wood }), { sz: 0.3 }),
      place(finish(rbox(0.05, 0.45, 0.025, 0.008), WOOD.walnut, { tex: TEX.wood }), { y: 0.6 }),
      place(finish(sphere(0.045, 10), WOOD.black), { y: 0.25, z: 0.045, sz: 0.2 }),
    ]);
    case 'flower': return merge([place(finish(tube([[0, 0, 0], [0, -0.12, 0.01], [0, -0.22, 0]], 0.004, 5), FLOWER.stem), {}), place(finish(sphere(0.03, 8), FLOWER.tulip[0]), { y: 0.02 })]);
    case 'bowl': return merge([place(finish(lathe([[0, 0], [0.06, 0.005], [0.075, 0.045], [0.068, 0.045], [0.05, 0.01]], 14), CREAM), {})]);
  }
  return null;
}
function shadeHex2(h) { return mixHex(h, INK, 0.15); }
const propCache = new Map();
function makeProp(name) {
  let g = propCache.get(name); if (g === undefined) { g = propGeo(name); propCache.set(name, g); }
  if (!g) return null;
  const m = new THREE.Mesh(g, mlMat()); m.name = 'prop:' + name; m.castShadow = true; return m;
}

// ------------------------------------------------------------------------------------------------ actions
// Each action: { loop, dur, mask, fade, props: { L|R: [name, x, y, z, rx, ry, rz] }, face, events: [[t01, name]], pose(p, t, u, ctx) }
//   t = seconds since start, u = 0..1 through the (first) cycle, ctx = { P, side helpers, seat, ... }
const A = {};
const relaxedArms = (p, k = 1) => { p.arm('L', { raise: 6 * k, elbow: 10 * k, curl: 20 }); p.arm('R', { raise: 6 * k, elbow: 10 * k, curl: 20 }); };
// --- social
A.wave = { loop: true, dur: 1.6, mask: 'upper', face: 'smile', pose(p, t) {
  const w = osc(t, 1.6);
  p.arm('R', { raise: 140, swing: 15, elbow: 35 + 8 * w, fore: 20, wristSide: 18 * w, curl: 5, twist: -50 });
  p.arm('L', { raise: 5, elbow: 12, curl: 20 }); p.head({ side: -4, bend: -2 }); p.chest({ side: 3 });
} };
A.greet = { loop: false, dur: 1.8, mask: 'full', face: 'smile', events: [[0.45, 'bow']], pose(p, t, u) {
  const k = sm(0.1, 0.4, u) * (1 - sm(0.7, 0.98, u));
  p.spine({ bend: 22 * k }); p.chest({ bend: 14 * k }); p.neck({ bend: 10 * k }); p.hips({ z: -0.03 * k, pitch: 6 * k });
  p.arm('L', { raise: 8, swing: 30 * k, elbow: 40 * k, twist: 40 * k, curl: 15 }); p.arm('R', { raise: 8, swing: 30 * k, elbow: 40 * k, twist: 40 * k, curl: 15 });
} };
A.talk = { loop: true, dur: 3.2, mask: 'upper', talk: true, pose(p, t) {
  const a = osc(t, 0.6), b = osc(t, 0.9, 0.3), c = Math.max(0, osc(t, 0.45, 0.6));
  p.arm('R', { raise: 12, swing: 25 + 18 * c, elbow: 55 + 20 * a, twist: 30, wristSide: 10 * b, curl: 10 });
  p.arm('L', { raise: 10, swing: 12 + 8 * b, elbow: 30 + 10 * b, curl: 20 });
  p.head({ bend: 4 * osc(t, 0.7), side: 3 * b, twist: 4 * a }); p.chest({ twist: 3 * a });
} };
A.hug = { loop: true, dur: 2, mask: 'upper', face: 'smile', pose(p, t) {
  const s = 1 + 0.03 * osc(t, 0.5);
  for (const sd of ['L', 'R']) p.arm(sd, { raise: 38, swing: 70 * s, elbow: 70, twist: 25, curl: 25 });
  p.spine({ bend: 4 }); p.head({ side: 8, bend: 6 });
} };
A.dance1 = { loop: true, dur: 1.0, mask: 'full', face: 'smile', pose(p, t, u, ctx) {   // side-step with bounces and arm pumps
  const s = osc(t, 1), b = Math.abs(osc(t, 1));
  p.hips({ x: 0.06 * s, y: -0.04 * b, roll: 6 * s, yaw: 8 * s });
  stand(p, ctx, { lx: 0.06 * s, rx: 0.06 * s, lift: 0.05 * Math.max(0, -s), liftR: 0.05 * Math.max(0, s) });
  p.arm('L', { raise: 50 + 30 * Math.max(0, s), elbow: 80, swing: 20, curl: 60, twist: -20 }); p.arm('R', { raise: 50 + 30 * Math.max(0, -s), elbow: 80, swing: 20, curl: 60, twist: -20 });
  p.head({ side: -8 * s, bend: 3 * b }); p.chest({ side: -4 * s });
} };
A.dance2 = { loop: true, dur: 2.0, mask: 'full', face: 'laugh', pose(p, t, u, ctx) {   // a cheerful twirl and reach
  const s = osc(t, 0.5), c = Math.cos(t * Math.PI), b = Math.abs(osc(t, 1));
  p.hips({ y: -0.03 * b, yaw: 25 * s, roll: 4 * c });
  stand(p, ctx, { lift: 0.06 * Math.max(0, s), liftR: 0.06 * Math.max(0, -s), lz: 0.06 * s, rz: -0.06 * s });
  p.chest({ twist: -12 * s, side: 6 * c });
  p.arm('L', { raise: 120 + 40 * s, swing: 20, elbow: 25, curl: 10, twist: -40 }); p.arm('R', { raise: 120 - 40 * s, swing: 20, elbow: 25, curl: 10, twist: -40 });
  p.head({ twist: 10 * s, side: 6 * c, bend: -6 });
} };
// --- posture
A.crouch = { loop: true, dur: 2, mask: 'full', pose(p, t, u, ctx) {
  p.hips({ y: -ctx.P.thigh * 0.85, z: -0.04, pitch: 18 }); stand(p, ctx, { lz: 0.06, rz: -0.02 });
  p.spine({ bend: 18 }); p.chest({ bend: 8 }); p.head({ bend: -18 });
  p.arm('L', { raise: 10, swing: 30, elbow: 40, curl: 30 }); p.arm('R', { raise: 10, swing: 30, elbow: 40, curl: 30 });
} };
A.sit = { loop: true, dur: 4, mask: 'full', fade: 0.45, pose(p, t, u, ctx) { sitPose(p, ctx); relaxedArms(p); p.arm('L', { swing: 25, elbow: 45, raise: 4 }); p.arm('R', { swing: 25, elbow: 45, raise: 4 }); p.chest({ bend: 2 * osc(t, 0.25) }); } };
A.standUp = { loop: false, dur: 0.9, mask: 'full', fade: 0.15, pose(p, t, u, ctx) {
  const k = ease(1 - u); sitPose(p, ctx, k); p.spine({ bend: 25 * Math.sin(u * Math.PI) }); p.chest({ bend: 10 * Math.sin(u * Math.PI) });
  p.arm('L', { swing: 25 * k + 20 * Math.sin(u * Math.PI), elbow: 40 * k }); p.arm('R', { swing: 25 * k + 20 * Math.sin(u * Math.PI), elbow: 40 * k });
} };
A.sitTable = { loop: true, dur: 4, mask: 'full', fade: 0.45, pose(p, t, u, ctx) { sitPose(p, ctx); p.spine({ bend: 8 }); for (const sd of ['L', 'R']) p.arm(sd, { raise: 22, swing: 48, elbow: 70, twist: 50, curl: 25 }); p.head({ bend: 6 + 3 * osc(t, 0.2) }); } };
// --- interactions
A.pickUp = { loop: false, dur: 1.4, mask: 'full', events: [[0.5, 'grab']], props: { R: ['flower'] }, propFrom: 0.5, pose(p, t, u, ctx) {
  const k = Math.sin(clamp(u / 0.95) * Math.PI);
  p.hips({ y: -ctx.P.thigh * 0.75 * k, z: -0.06 * k, pitch: 18 * k }); stand(p, ctx, { lz: 0.04 * k, rz: 0.1 * k });
  p.spine({ bend: 22 * k }); p.chest({ bend: 10 * k }); p.head({ bend: 8 * k });
  p.arm('R', { raise: 10, swing: 55 * k, elbow: 15 + 20 * (1 - k), curl: 30 + 30 * sm(0.45, 0.55, u) }); p.arm('L', { raise: 12, swing: 15 * k, elbow: 25, curl: 20 });
} };
A.place = { loop: false, dur: 1.3, mask: 'full', events: [[0.55, 'release']], props: { R: ['flower'] }, propUntil: 0.55, pose(p, t, u, ctx) {
  const k = Math.sin(clamp(u / 0.95) * Math.PI);
  p.hips({ z: -0.03 * k, pitch: 6 * k }); p.spine({ bend: 18 * k }); p.chest({ bend: 8 * k }); p.head({ bend: 12 * k });
  p.arm('R', { raise: 12, swing: 25 + 35 * k, elbow: 50 - 30 * k, curl: 35 * (1 - sm(0.5, 0.6, u)) }); p.arm('L', { raise: 8, swing: 10 * k, elbow: 20, curl: 20 });
} };
A.waterPlants = { loop: true, dur: 2.4, mask: 'upper', face: 'smile', props: { R: ['wateringCan', 0.0, 0.0, 0.08, 0, 0, Math.PI / 2] }, pose(p, t) {
  const pour = sm(0.15, 0.35, (t / 2.4) % 1) * (1 - sm(0.8, 0.95, (t / 2.4) % 1));
  p.arm('R', { raise: 18, swing: 45 + 6 * osc(t, 0.8), elbow: 30, wristSide: -25 * pour - 5, curl: 60, twist: 10 }); p.arm('L', { raise: 8, swing: 8, elbow: 20, curl: 20 });
  p.chest({ bend: 6, twist: 5 }); p.head({ bend: 14 });
} };
A.garden = { loop: true, dur: 1.6, mask: 'full', props: { R: ['trowel', 0, 0.01, 0.02, -1.35, 0, 0] }, pose(p, t, u, ctx) {   // kneel and dig
  kneel(p, ctx); const d = osc(t, 1 / 1.6);
  p.spine({ bend: 30 }); p.chest({ bend: 14 }); p.head({ bend: 18 });
  p.arm('R', { raise: 14, swing: 60 + 15 * d, elbow: 30 - 15 * d, curl: 65, wrist: 20 * d }); p.arm('L', { raise: 20, swing: 40, elbow: 50, curl: 30 });
} };
A.cook = { loop: true, dur: 1.2, mask: 'upper', props: { R: ['spoon', 0, 0.01, 0.02, -1.9, 0, 0] }, pose(p, t) {   // stir at a counter
  const a = (t / 1.2) * TAU;
  p.arm('R', { raise: 22 + 6 * Math.sin(a), swing: 48 + 8 * Math.cos(a), elbow: 75, twist: 30, curl: 65 });
  p.arm('L', { raise: 25, swing: 40, elbow: 80, twist: 40, curl: 50 });
  p.spine({ bend: 8 }); p.chest({ bend: 4, twist: 3 * Math.sin(a) }); p.head({ bend: 22 });
} };
A.eat = { loop: true, dur: 2.6, mask: 'upper', face: 'smile', props: { R: ['spoon', 0, 0.01, 0.02, -1.2, 0, 0], L: ['bowl', 0.03, 0.0, 0.0, 0, 0, Math.PI / 2] }, pose(p, t) {
  const c = (t / 2.6) % 1, up = sm(0.15, 0.4, c) * (1 - sm(0.6, 0.85, c));
  p.arm('R', { raise: 20 + 5 * up, swing: 45 + 30 * up, elbow: 70 + 55 * up, twist: 35, curl: 65 });
  p.arm('L', { raise: 18, swing: 40, elbow: 85, twist: 50, curl: 40 });
  p.head({ bend: 12 - 10 * up }); p.chest({ bend: 6 });
} };
A.drink = { loop: true, dur: 3, mask: 'upper', props: { R: ['cup', -0.01, 0.0, 0.03, 0, 0, Math.PI / 2] }, pose(p, t) {
  const c = (t / 3) % 1, up = sm(0.1, 0.35, c) * (1 - sm(0.65, 0.9, c));
  p.arm('R', { raise: 22, swing: 40 + 32 * up, elbow: 80 + 45 * up, twist: 40, curl: 55, wrist: -25 * up });
  p.arm('L', { raise: 6, elbow: 15, curl: 20 }); p.head({ bend: 6 - 18 * up });
} };
A.read = { loop: true, dur: 5, mask: 'upper', props: { R: ['book', -0.06, -0.02, 0.06, 0, -0.3, Math.PI / 2] }, pose(p, t) {
  for (const sd of ['L', 'R']) p.arm(sd, { raise: 22, swing: 42, elbow: 92, twist: 55, curl: 40 });
  p.head({ bend: 22 + 2 * osc(t, 0.2), twist: 5 * osc(t, 0.13) }); p.chest({ bend: 6 });
} };
A.computer = { loop: true, dur: 0.6, mask: 'full', fade: 0.4, pose(p, t, u, ctx) {
  sitPose(p, ctx); p.spine({ bend: 6 });
  for (const [sd, ph] of [['L', 0], ['R', 0.37]]) p.arm(sd, { raise: 20, swing: 50, elbow: 72, twist: 52, curl: 30 + 15 * Math.max(0, osc(t, 3.3, ph)), wrist: -8 + 6 * osc(t, 2.7, ph) });
  p.head({ bend: 4 });
} };
A.openDoor = { loop: false, dur: 1.4, mask: 'full', events: [[0.45, 'open']], pose(p, t, u, ctx) {
  const reach = sm(0.0, 0.35, u) * (1 - sm(0.75, 1, u)), push = sm(0.35, 0.65, u) * (1 - sm(0.8, 1, u));
  p.arm('R', { raise: 18, swing: 55 * reach + 10 * push, elbow: 35 - 25 * push, curl: 50 * reach, twist: 20 });
  p.arm('L', { raise: 6, elbow: 12, curl: 20 }); p.spine({ bend: 6 * push }); p.hips({ z: 0.05 * push });
  stand(p, ctx, { rz: 0.12 * push });
} };
A.fishCast = { loop: false, dur: 1.4, mask: 'upper', events: [[0.62, 'cast']], props: { R: ['fishingRod', 0, 0.02, 0.02, -1.45, 0, 0] }, pose(p, t, u) {
  const back = sm(0.0, 0.45, u) * (1 - sm(0.5, 0.65, u)), fwd = sm(0.5, 0.7, u);
  p.arm('R', { raise: 25, swing: 40 + 100 * back - 10 * fwd, elbow: 80 - 40 * fwd, twist: 30, curl: 70 }); p.arm('L', { raise: 20, swing: 35, elbow: 60, curl: 40 });
  p.chest({ twist: -15 * back + 10 * fwd, bend: -6 * back + 8 * fwd });
} };
A.fishWait = { loop: true, dur: 3, mask: 'upper', props: { R: ['fishingRod', 0, 0.02, 0.02, -1.45, 0, 0] }, pose(p, t) {
  p.arm('R', { raise: 22, swing: 40 + 2 * osc(t, 0.3), elbow: 60, twist: 30, curl: 70 }); p.arm('L', { raise: 10, swing: 10, elbow: 25, curl: 20 }); p.head({ bend: 8 });
} };
A.fishReel = { loop: true, dur: 0.7, mask: 'upper', props: { R: ['fishingRod', 0, 0.02, 0.02, -1.45, 0, 0] }, pose(p, t) {
  const a = (t / 0.7) * TAU;
  p.arm('R', { raise: 22, swing: 45, elbow: 70, twist: 30, curl: 70 }); p.arm('L', { raise: 22 + 6 * Math.sin(a), swing: 45 + 8 * Math.cos(a), elbow: 85, twist: 40, curl: 60 });
  p.chest({ bend: 4 }); p.head({ bend: 10 });
} };
A.fishCatch = { loop: false, dur: 1.6, mask: 'upper', face: 'laugh', events: [[0.35, 'catch']], props: { R: ['fishingRod', 0, 0.02, 0.02, -1.45, 0, 0] }, pose(p, t, u) {
  const up = sm(0.1, 0.35, u);
  p.arm('R', { raise: 25, swing: 45 + 70 * up, elbow: 70 - 30 * up, twist: 30, curl: 70 }); p.arm('L', { raise: 25 + 60 * sm(0.4, 0.6, u), swing: 30, elbow: 40, curl: 30 });
  p.chest({ bend: -10 * up }); p.head({ bend: -8 * up });
} };
A.fishing = { sequence: ['fishCast', 'fishWait'] };
A.guitar = { loop: true, dur: 0.5, mask: 'upper', face: 'smile', props: { L: ['guitar', -0.13, -0.24, 0.15, 0.15, 0, -1.15, 'chest'] }, pose(p, t) {
  const s = osc(t, 2);
  p.arm('R', { raise: 32, swing: 32, elbow: 75 + 8 * s, twist: 50, curl: 45, wrist: 12 * s });
  p.arm('L', { raise: 55, swing: 55, elbow: 90, twist: 70, curl: 50 }); p.head({ bend: 10, side: 6 + 2 * osc(t, 0.5) }); p.chest({ bend: 4 });
} };
// --- jump (one-shot; the controller can also drive grounded=false for longer air time)
A.jump = { loop: false, dur: 1.05, mask: 'full', fade: 0.06, events: [[0.2, 'takeoff'], [0.75, 'land']], pose(p, t, u, ctx) {
  const ant = sm(0.0, 0.18, u) * (1 - sm(0.18, 0.26, u)), air = sm(0.2, 0.3, u) * (1 - sm(0.68, 0.76, u)), land = sm(0.72, 0.8, u) * (1 - sm(0.85, 1.0, u));
  const crouch = Math.max(ant, land), Pp = ctx.P;
  p.hips({ y: -Pp.thigh * 0.4 * crouch + Pp.H * 0.14 * Math.sin(clamp((u - 0.22) / 0.52) * Math.PI) * (u > 0.22 && u < 0.74 ? 1 : 0), pitch: 12 * crouch });
  if (air > 0.01) airPose(p, ctx, air); else stand(p, ctx);
  p.spine({ bend: 14 * crouch }); p.head({ bend: -6 * crouch });
  for (const sd of ['L', 'R']) p.arm(sd, { raise: 20 + 50 * air, swing: -30 * ant + 30 * air, elbow: 30 + 20 * air, curl: 30 });
} };

// ------------------------------------------------------------------------------------------------ pose building blocks
// feet planted under the hips (IK targets in root space)
function stand(p, ctx, o = {}) {
  const P = ctx.P, x = P.hipX * 0.92, ay = P.ankleY;
  p.ik('L', x + (o.lx || 0), ay + (o.lift || 0), (o.lz || 0) + 0.01);
  p.ik('R', -x + (o.rx || 0), ay + (o.liftR || 0), (o.rz || 0) - 0.01);
}
function airPose(p, ctx, k) {
  const P = ctx.P, x = P.hipX * 0.95;
  p.ik('L', x, P.ankleY + P.thigh * 0.45 * k, 0.05 * k, -15 * k);
  p.ik('R', -x, P.ankleY + P.thigh * 0.3 * k, -0.06 * k, -10 * k);
}
function sitPose(p, ctx, k = 1) {
  const P = ctx.P, seat = ctx.seat ?? P.H * 0.27;
  const hipY = seat + P.thigh * 0.16 - P.hipJY;   // hips drop to the seat (thigh thickness above it)
  p.hips({ y: hipY * k, z: -0.06 * k, pitch: -4 * k });
  const fz = P.thigh * 0.86, x = P.hipX * 1.02;
  // feet on the floor in front of the seat
  p.ik('L', lerp(P.hipX * 0.92, x, k), P.ankleY, lerp(0.01, fz, k));
  p.ik('R', lerp(-P.hipX * 0.92, -x, k), P.ankleY, lerp(-0.01, fz, k));
  p.spine({ bend: -2 * k });
}
function kneel(p, ctx) {
  const P = ctx.P;
  p.hips({ y: -(P.thigh * 0.95), z: -0.02, pitch: 8 });
  p.ik('L', P.hipX, P.ankleY, P.thigh * 0.55, 0);           // front foot flat
  p.ik('R', -P.hipX, P.ankleY + 0.02, -P.shin * 0.55, 60);   // back knee on the ground, toes tucked
}

// ------------------------------------------------------------------------------------------------ locomotion
function locomotion(p, ctx, L, t) {
  const P = ctx.P, v = L.speed, legLen = P.thigh + P.shin;
  const x = P.hipX * 0.92, ay = P.ankleY;
  if (L.swimming) return swim(p, ctx, L, t);
  // idle: breathing and a slow weight shift (blended out with speed)
  const idleK = 1 - sm(0.05, 0.6, v);
  const br = osc(t, 0.23), ws = osc(t, 0.08);
  const run = sm(2.2, 3.8, v), jog = sm(1.4, 2.4, v) * (1 - run);
  if (idleK > 0) {
    const pp = ctx.tmpIdle.clear();
    pp.hips({ x: 0.012 * ws, y: -0.004 - 0.002 * br, roll: 1.5 * ws });
    pp.chest({ bend: -1.2 * br }); pp.spine({ side: -1 * ws });
    pp.arm('L', { raise: 7 + 1.5 * br, elbow: 12, curl: 22, shrug: 1.5 * br, swing: 2 }); pp.arm('R', { raise: 7 + 1.5 * br, elbow: 12, curl: 22, shrug: 1.5 * br, swing: 2 });
    pp.head({ bend: 1 * br, side: 1.2 * ws });
    pp.ik('L', x + 0.008, ay, 0.015); pp.ik('R', -x - 0.008, ay, -0.015);
    // turning in place: little steps
    if (Math.abs(L.turnRate) > 0.25 && v < 0.3) {
      const ph = ctx.turnPhase, lift = 0.05 * Math.max(0, Math.sin(ph * TAU)), liftR = 0.05 * Math.max(0, -Math.sin(ph * TAU));
      pp.feet.L[1] += lift; pp.feet.R[1] += liftR; pp.feet.L[2] += 0.03 * Math.sin(ph * TAU); pp.feet.R[2] -= 0.03 * Math.sin(ph * TAU);
      pp.hips({ yaw: 6 * Math.sign(L.turnRate) * Math.sin(ph * TAU * 0.5) });
    }
    blendInto(p, pp, idleK, null);
  }
  if (v > 0.05) {
    // stride: longer and quicker with speed; duty factor: walking has double support, running has flight
    const stride = legLen * (1.15 + 0.42 * Math.min(v, 4.5)) * (L.stairs ? 0.8 : 1);
    const duty = lerp(0.62, 0.36, run), lift = lerp(0.07, 0.14, run) * (legLen / 0.8) + (L.stairs ? Math.abs(L.stairs) * 0.18 : 0);
    const ph = ctx.phase, mv = ctx.tmpMove.clear();
    const swingA = lerp(28, 70, run) * sm(0.05, 1, v) + 10 * jog, elbowA = lerp(18, 85, sm(1.2, 3.5, v));
    for (const [sd, off, sx] of [['L', 0, 1], ['R', 0.5, -1]]) {
      const f = (ph + off) % 1;
      let z, y, pitch = 0;
      if (f < duty) { const s = f / duty; z = stride * duty * (0.5 - s); y = 0; pitch = s > 0.75 ? -18 * sm(0.75, 1, s) * (0.5 + run) : 0; }
      else { const s = (f - duty) / (1 - duty); z = stride * duty * (-0.5 + s) ; y = lift * Math.sin(s * Math.PI) * (s < 0.5 ? 1 : 0.85); pitch = lerp(-20, 8, s) * (0.6 + run * 0.4); z += 0.04 * Math.sin(s * Math.PI) * run; }
      if (L.stairs) y += L.stairs * z;          // ramp approximation: the foot ahead is higher (stance feet stay put in world space)
      mv.ik(sd, sx * (x * lerp(1, 0.75, run)), ay + y, z, pitch);
      // arms swing opposite to the legs
      const as = Math.sin((f) * TAU + Math.PI / 2) * -1;
      mv.arm(sd, { raise: lerp(6, 12, run), swing: as * swingA * 0.5 + lerp(4, 14, run), elbow: elbowA + as * 8 * run, curl: lerp(25, 55, run), twist: 10 * run });
    }
    // hips: bob twice per cycle, small roll and counter-twist; the body leans into speed
    const c2 = Math.cos(ph * TAU * 2), sn = Math.sin(ph * TAU);
    const bob = lerp(0.012, 0.03, run) * (run > 0.5 ? -c2 : c2) * (legLen / 0.8);
    mv.hips({ y: -lerp(0.025, 0.06, run) + bob - (L.stairs ? 0.02 : 0), yaw: 6 * sn * (1 - run * 0.4), roll: 3 * Math.sin(ph * TAU) * (1 - run * 0.5), pitch: lerp(2, 9, run) + jog * 3 });
    mv.chest({ twist: -7 * sn * (1 - run * 0.3), bend: lerp(1, 6, run) }); mv.spine({ bend: lerp(1, 5, run) });
    mv.head({ twist: 4 * sn, bend: -lerp(2, 8, run) });
    blendInto(p, mv, 1 - idleK, null);
  }
  // in the air (controller says not grounded): tuck
  if (!L.grounded) { const air = ctx.tmpAir.clear(); airPose(air, ctx, 1); air.arm('L', { raise: 50, elbow: 40, swing: 10 }); air.arm('R', { raise: 50, elbow: 40, swing: 10 }); air.spine({ bend: 6 }); blendInto(p, air, ctx.airK, null); }
}
function swim(p, ctx, L, t) {
  const P = ctx.P, v = L.speed, k = sm(0.05, 0.8, v);
  // body horizontal (face forward, chest at the surface): the hips pivot forward about 80 degrees
  p.hips({ y: -P.hipJY + P.H * 0.05, z: -P.hipJY * 0.4, pitch: lerp(30, 78, k) });
  p.spine({ bend: -6 }); p.neck({ bend: -lerp(20, 45, k) }); p.head({ bend: -lerp(10, 25, k) });
  const a = t * lerp(0.8, 1.3, k) * TAU;
  // freestyle strokes when moving, a gentle tread when still
  for (const [sd, ph] of [['L', 0], ['R', Math.PI]]) {
    const s = Math.sin(a + ph), c = Math.cos(a + ph);
    p.arm(sd, { raise: lerp(60, 25, k) + 15 * s * (1 - k), swing: lerp(20 * s, 90 + 85 * c, k), elbow: lerp(40, 25 + 30 * Math.max(0, s), k), curl: 10, twist: -20 });
    p.leg(sd, { swing: lerp(8 * s, 10 * Math.sin(a * 2 + ph), k), knee: lerp(25 + 15 * c, 12 + 10 * Math.max(0, Math.sin(a * 2 + ph)), k), foot: -lerp(20, 45, k) });
  }
  p.chest({ twist: 12 * Math.sin(a) * k });
  p.feet = null;
}

// ------------------------------------------------------------------------------------------------ leg IK
const _q = new THREE.Quaternion(), _e = new THREE.Euler(0, 0, 0, 'ZXY'), _v = new THREE.Vector3(), _hipQ = new THREE.Quaternion();
function solveLegs(pose, ctx) {
  if (!pose.feet) return;
  const P = ctx.P, L1 = P.thigh, L2 = P.shin, hipsI = B.hips * 3;
  _e.set(pose.r[hipsI], pose.r[hipsI + 1], pose.r[hipsI + 2], 'ZXY'); _hipQ.setFromEuler(_e).invert();
  for (const [sd, sx] of [['L', 1], ['R', -1]]) {
    const tgt = pose.feet[sd]; if (!tgt) continue;
    // hip joint (root space) = hips position + rotated offset; work in the hips frame
    const hx = 0 + pose.hip[0], hy = P.hipJY + pose.hip[1], hz = pose.hip[2];
    _v.set(tgt[0] - hx, tgt[1] - hy, tgt[2] - hz).applyQuaternion(_hipQ);
    _v.x -= sx * P.hipX;
    let dy = -_v.y, dz = _v.z, dx = _v.x;
    const spread = Math.atan2(dx, Math.max(0.05, dy));
    const Dl = clamp(Math.hypot(dy, dz, dx), Math.abs(L1 - L2) + 0.01, L1 + L2 - 0.002);
    const knee = Math.PI - Math.acos(clamp((L1 * L1 + L2 * L2 - Dl * Dl) / (2 * L1 * L2), -1, 1));
    const a0 = Math.atan2(dz, Math.hypot(dy, dx)), a1 = Math.acos(clamp((L1 * L1 + Dl * Dl - L2 * L2) / (2 * L1 * Dl), -1, 1));
    const swing = a0 + a1;
    const i = B['upperLeg' + sd] * 3, j = B['lowerLeg' + sd] * 3, f = B['foot' + sd] * 3;
    pose.r[i] = -swing; pose.r[i + 2] = spread;
    pose.r[j] = knee;
    // keep the foot level with the ground (plus the requested toe pitch), compensating the hips pitch
    pose.r[f] = swing - knee - pose.r[hipsI] - (tgt[3] || 0) * D;
  }
}

// ------------------------------------------------------------------------------------------------ springs (hair, skirt)
// VRM-style: each joint keeps a tail particle; stiffness pulls it to where the animated pose wants it, drag damps it,
// gravity pulls it down, colliders push it out; the bone is then turned to point at the particle.
class SpringChain {
  constructor(bones, { stiffness = 0.6, drag = 0.4, gravity = 0.3, radius = 0.02, colliders = [], tailLen = null, maxAngle = 0.9 } = {}) {
    this.joints = bones.map((b, i) => ({ bone: b, next: bones[i + 1] || null, tail: new THREE.Vector3(), prev: new THREE.Vector3(), restDir: new THREE.Vector3(), len: 0, init: false, tailLen }));
    Object.assign(this, { stiffness, drag, gravity, radius, colliders, maxAngle, cosMax: Math.cos(maxAngle) });
    for (const j of this.joints) {
      if (j.next) j.restDir.copy(j.next.position).normalize(), (j.len = j.next.position.length());
      else { j.restDir.set(0, -1, 0); j.len = tailLen || 0.1; }
    }
  }
}
const _wp = new THREE.Vector3(), _wq = new THREE.Quaternion(), _pq = new THREE.Quaternion(), _t = new THREE.Vector3(), _dir = new THREE.Vector3(), _nd = new THREE.Vector3(), _c = new THREE.Vector3(), _iq = new THREE.Quaternion();
function stepSprings(chains, dt, worldUp) {
  const k = Math.min(1, dt * 60);
  for (const ch of chains) for (const j of ch.joints) {
    const b = j.bone; b.quaternion.identity(); b.updateMatrixWorld(true);
    b.getWorldPosition(_wp); b.getWorldQuaternion(_wq);
    // where the animation wants the tail
    _t.copy(j.restDir).applyQuaternion(_wq).multiplyScalar(j.len).add(_wp);
    if (!j.init) { j.tail.copy(_t); j.prev.copy(_t); j.init = true; }
    // verlet
    _c.copy(j.tail).sub(j.prev).multiplyScalar(1 - ch.drag);
    j.prev.copy(j.tail);
    j.tail.add(_c).addScaledVector(_t.sub(j.tail), ch.stiffness * k).addScaledVector(worldUp, -ch.gravity * 0.01 * k);
    // keep the length; collide
    _dir.copy(j.tail).sub(_wp).normalize(); j.tail.copy(_wp).addScaledVector(_dir, j.len);
    for (const c of ch.colliders) {
      c.obj.getWorldPosition(_c); if (c.offset) _c.add(_t.copy(c.offset).applyQuaternion(c.obj.getWorldQuaternion(_pq)));
      const r = c.r + ch.radius, d = j.tail.distanceTo(_c);
      if (d < r) { j.tail.sub(_c).normalize().multiplyScalar(r).add(_c); _dir.copy(j.tail).sub(_wp).normalize(); j.tail.copy(_wp).addScaledVector(_dir, j.len); }
    }
    // point the bone at the tail: rotate restDir (bone local) to the new local direction, never further than maxAngle
    // from the animated direction (long locks would otherwise shear where they blend into the head)
    _nd.copy(j.tail).sub(_wp).applyQuaternion(_iq.copy(_wq).invert()).normalize();
    const cd = _nd.dot(j.restDir);
    if (cd < ch.cosMax) {
      _c.copy(_nd).addScaledVector(j.restDir, -cd).normalize();
      _nd.copy(j.restDir).multiplyScalar(ch.cosMax).addScaledVector(_c, Math.sin(ch.maxAngle)).normalize();
      j.tail.copy(_nd).applyQuaternion(_wq).multiplyScalar(j.len).add(_wp);
    }
    b.quaternion.setFromUnitVectors(j.restDir, _nd);
    b.updateMatrixWorld(true);
  }
}

// ------------------------------------------------------------------------------------------------ the animator
// rig: { root (Group), bones (byName), rest, P, face?, skirt (bool), hairChains: [chain names] }
export const ACTIONS = Object.keys(A);
export function createAnimator(rig) {
  const P = rig.P, byName = rig.bones;
  const out = new Pose(), base = new Pose(), tmp = new Pose();
  const ctx = { P, phase: 0, turnPhase: 0, airK: 0, tmpIdle: new Pose(), tmpMove: new Pose(), tmpAir: new Pose(), seat: null };
  const move = { speed: 0, grounded: true, swimming: false, stairs: 0, turnRate: 0 };
  let time = 0;
  const layers = [];       // { name, def, t, w, target, opts, done }
  const props = { L: null, R: null };
  let lookTarget = null; const look = { yaw: 0, pitch: 0 };
  const restQ = BONES.map(([n]) => byName[n].quaternion.clone());
  const restP = BONES.map(([n]) => byName[n].position.clone());
  let springs = [];
  const colliders = () => {
    const c = [{ obj: byName.head, r: P.hu * 0.42, offset: new THREE.Vector3(0, P.hu * 0.3, 0.0) }, { obj: byName.chest, r: P.chest * 0.95, offset: new THREE.Vector3(0, 0.02, -0.01) },
      { obj: byName.spine, r: P.waist * 0.95 }, { obj: byName.hips, r: P.hips * 0.8, offset: new THREE.Vector3(0, -0.02, 0) }];
    for (const sd of ['L', 'R']) { for (const f of [0.25, 0.6, 0.95]) c.push({ obj: byName['upperLeg' + sd], r: P.thigh * 0.22 * (1.1 - f * 0.35), offset: new THREE.Vector3(0, -P.thigh * f, 0.01) }); c.push({ obj: byName['lowerLeg' + sd], r: P.thigh * 0.16, offset: new THREE.Vector3(0, -P.shin * 0.12, 0.01) }); }
    return c;
  };
  function setupSprings(o = {}) {
    springs = [];
    const col = colliders(), headOnly = col.slice(0, 2);
    for (const name of o.hairChains || []) {
      const bones = HAIR_CHAINS[name].map((n) => byName[n]);
      springs.push(new SpringChain(bones, { stiffness: name.startsWith('tail') ? 0.07 : 0.1, drag: 0.35, gravity: 0.4, radius: P.hu * 0.06, colliders: name === 'back' || name.startsWith('tail') ? col : headOnly, tailLen: P.hu * 0.6, maxAngle: name === 'back' || name.startsWith('tail') ? 1.3 : 0.8 }));
    }
    if (o.skirt) for (let i = 0; i < SKIRT_BONES; i++) springs.push(new SpringChain([byName['skirt' + i]], { stiffness: 0.22, drag: 0.42, gravity: 0.2, radius: 0.025, colliders: col.slice(3), tailLen: o.skirtLen || 0.3, maxAngle: 0.7 }));
  }
  setupSprings(rig);
  const findDef = (name) => A[name];
  function attachProps(def, active) {
    for (const sd of ['L', 'R']) {
      const want = active && def && def.props && def.props[sd] ? def.props[sd] : null;
      const name = want ? want[0] : null;
      if (props[sd] && (!name || props[sd].userData.prop !== name)) { props[sd].parent && props[sd].parent.remove(props[sd]); props[sd] = null; }
      if (name && !props[sd]) {
        const m = makeProp(name); if (!m) continue; m.userData.prop = name;
        const onBody = want[7];       // some props are held against the body (a guitar on the chest)
        m.position.set(want[1] || 0, (want[2] || 0) - (onBody ? 0 : P.handLen * 0.45), want[3] || 0); m.rotation.set(want[4] || 0, want[5] || 0, want[6] || 0);
        (onBody ? byName[onBody] : byName['hand' + sd]).add(m); props[sd] = m;
      }
    }
  }
  const api = {
    ctx, move, get layers() { return layers.map((l) => ({ name: l.name, w: +l.w.toFixed(2), t: +l.t.toFixed(2) })); },
    setMove(m = {}) { Object.assign(move, m); if (m.seat != null) ctx.seat = m.seat; },
    setSprings: setupSprings,
    play(name, opts = {}) {
      const def = findDef(name); if (!def) return false;
      if (def.sequence) { api.play(def.sequence[0], { ...opts, then: def.sequence[1] }); return true; }
      for (const l of layers) if (l.name !== name) l.target = 0;
      let l = layers.find((x) => x.name === name);
      if (!l) { l = { name, def, t: 0, w: 0 }; layers.push(l); }
      Object.assign(l, { target: 1, t: opts.restart === false ? l.t : 0, opts, firedT: -1, done: false, loop: opts.loop ?? def.loop, dur: opts.duration || def.dur });
      if (opts.seat != null) ctx.seat = opts.seat;
      if (def.face && rig.face) rig.face.setExpression(def.face, 1);
      if (def.talk && rig.face) rig.face.talk(true);
      return true;
    },
    stop(name) { for (const l of layers) if (!name || l.name === name) l.target = 0; },
    lookAt(v) { lookTarget = v ? v.clone() : null; },
    update(dt) {
      dt = Math.min(dt, 0.05); time += dt;
      // locomotion phase
      const legLen = P.thigh + P.shin, v = move.speed, run = sm(2.2, 3.8, v);
      const stride = legLen * (1.15 + 0.42 * Math.min(v, 4.5)) * (move.stairs ? 0.8 : 1);
      ctx.phase = (ctx.phase + (v > 0.05 ? (dt * v) / stride : 0)) % 1;
      ctx.turnPhase = (ctx.turnPhase + dt * Math.min(2.2, Math.abs(move.turnRate) * 0.9)) % 1;
      ctx.airK += ((move.grounded ? 0 : 1) - ctx.airK) * Math.min(1, dt * 10);
      base.clear(); locomotion(base, ctx, move, time);
      out.clear(); blendInto(out, base, 1, null);
      // action layers
      let faceExpr = null, talking = false, propDef = null;
      for (let i = layers.length - 1; i >= 0; i--) {
        const l = layers[i], def = l.def, fade = def.fade ?? 0.25;
        l.t += dt; l.w += Math.sign(l.target - l.w) * Math.min(Math.abs(l.target - l.w), dt / fade);
        const u = l.loop ? (l.t / l.dur) % 1 : clamp(l.t / l.dur);
        if (!l.loop && l.t >= l.dur && l.target > 0) { l.target = 0; l.done = true; if (l.opts.then) api.play(l.opts.then, { ...l.opts, then: null }); }
        if (def.events && l.opts.onEvent) for (const [et, en] of def.events) if (u >= et && l.firedT < et) l.opts.onEvent(en, l.name);
        l.firedT = u;
        if (l.w <= 0.001 && l.target === 0) { layers.splice(i, 1); continue; }
        tmp.clear(); def.pose(tmp, l.t, u, ctx);
        if (def.mask === 'full' && !tmp.feet) tmp.feet = null;
        // a full-body action without its own feet keeps the locomotion IK targets
        if (!tmp.feet && out.feet) tmp.feet = { L: out.feet.L && out.feet.L.slice(), R: out.feet.R && out.feet.R.slice() };
        blendInto(out, tmp, ease(l.w), MASKS[def.mask || 'full']);
        if (l.target > 0) { if (def.face) faceExpr = def.face; if (def.talk) talking = true; propDef = def; }
        if (l.target > 0 && def.props && (def.propFrom != null || def.propUntil != null)) { const on = (def.propFrom == null || u >= def.propFrom) && (def.propUntil == null || u < def.propUntil); if (!on) propDef = { props: {} }; }
      }
      attachProps(propDef, !!propDef);
      if (rig.face) {
        if (!faceExpr && rig.face.state.expr !== 'neutral' && !api.holdFace) rig.face.setExpression('neutral');
        if (!talking && !api.holdTalk) rig.face.talk(false);
      }
      solveLegs(out, ctx);
      // look-at: neck 40 %, head 60 %, within limits; the eyes take what is left
      if (lookTarget) {
        rig.root.updateMatrixWorld(true);
        const hw = byName.head.getWorldPosition(_wp), inv = rig.root.matrixWorld.clone().invert();
        const local = lookTarget.clone().applyMatrix4(inv), hl = hw.clone().applyMatrix4(inv), d = local.sub(hl);
        const yaw = Math.atan2(d.x, d.z), pitch = Math.atan2(d.y, Math.hypot(d.x, d.z));
        const cy = clamp(yaw, -70 * D, 70 * D), cp = clamp(pitch, -35 * D, 30 * D);
        look.yaw += (cy - look.yaw) * Math.min(1, dt * 6); look.pitch += (cp - look.pitch) * Math.min(1, dt * 6);
        if (rig.face) rig.face.setGaze(clamp((yaw - look.yaw) / (25 * D), -1, 1), clamp((pitch - look.pitch) / (20 * D), -1, 1));
      } else { look.yaw *= Math.max(0, 1 - dt * 4); look.pitch *= Math.max(0, 1 - dt * 4); if (rig.face) rig.face.setGaze(0, 0); }
      out.r[B.neck * 3 + 1] += look.yaw * 0.4; out.r[B.neck * 3] += -look.pitch * 0.4; out.r[B.head * 3 + 1] += look.yaw * 0.6; out.r[B.head * 3] += -look.pitch * 0.6;
      // apply
      for (let b = 0; b < NB; b++) {
        const n = BONES[b][0]; if (/^hair|^tail|^skirt/.test(n)) continue;
        const bone = byName[n], i = b * 3;
        _e.set(out.r[i], out.r[i + 1], out.r[i + 2], 'ZXY'); _q.setFromEuler(_e);
        bone.quaternion.copy(restQ[b]).multiply(_q);
      }
      byName.hips.position.set(restP[B.hips].x + out.hip[0], restP[B.hips].y + out.hip[1], restP[B.hips].z + out.hip[2]);
      rig.root.updateMatrixWorld(true);
      if (springs.length) stepSprings(springs, dt, _up);
      if (rig.face) rig.face.update(dt);
    },
    dispose() { attachProps(null, false); },
  };
  return api;
}
const _up = new THREE.Vector3(0, 1, 0);
