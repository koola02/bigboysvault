// MEADOWLIGHT — body molds (Tutorial Part 7). One shared skeleton and one parametric body for every person in the game.
//
// How a body is made
//   * A body is a set of PARTS (torso, neck, arms, hands, legs, feet). Each part is a lofted surface: a centre line
//     (straight in the rest pose) with smooth cross-sections. A cross-section is a soft superellipse with its own side,
//     front and back radii, so a torso can be flatter at the back and fuller at the front. Station tables (designed by
//     hand, like a sculptor's base mesh) give the profile; a monotone cubic spline joins the stations, so profiles are
//     smooth and never overshoot (no bulges between stations).
//   * Every part is a pure function  point(u, angle, offset) -> position  plus  weights(u, angle) -> skin weights.
//     The body mesh samples it with offset 0; clothing samples the SAME function with a positive offset over a range of
//     u, so a garment fits every body type by construction and moves with exactly the same skin weights (no clipping).
//   * Limbs start inside the torso (a rounded cap), like a doll's joints: the join is hidden inside the surface and the
//     outer silhouette stays continuous. Skin weights blend over a zone at each joint (no candy-wrapper twisting: the
//     limb twist is carried by the whole forearm, see anim.js).
//   * Bodies are built in a relaxed A-pose (arms 17 degrees from the body), the pose they are seen in most.
//
// Units: metres. The character stands at the origin, facing +z, y up; the character's LEFT is +x.
import * as THREE from 'three';

// ------------------------------------------------------------------------------------------------ the skeleton
// [name, parent]. Fixed order: bone index = position in this list (skin indices refer to it).
export const BONES = [
  ['root', null], ['hips', 'root'], ['spine', 'hips'], ['chest', 'spine'], ['neck', 'chest'], ['head', 'neck'],
  ['shoulderL', 'chest'], ['upperArmL', 'shoulderL'], ['lowerArmL', 'upperArmL'], ['handL', 'lowerArmL'], ['fingersL', 'handL'], ['thumbL', 'handL'],
  ['shoulderR', 'chest'], ['upperArmR', 'shoulderR'], ['lowerArmR', 'upperArmR'], ['handR', 'lowerArmR'], ['fingersR', 'handR'], ['thumbR', 'handR'],
  ['upperLegL', 'hips'], ['lowerLegL', 'upperLegL'], ['footL', 'lowerLegL'], ['toesL', 'footL'],
  ['upperLegR', 'hips'], ['lowerLegR', 'upperLegR'], ['footR', 'lowerLegR'], ['toesR', 'footR'],
  // hair spring chains (placed by the hairstyle; unused chains stay at the head centre with no vertices)
  ['hairB1', 'head'], ['hairB2', 'hairB1'], ['hairB3', 'hairB2'],
  ['hairL1', 'head'], ['hairL2', 'hairL1'], ['hairR1', 'head'], ['hairR2', 'hairR1'],
  ['tailC1', 'head'], ['tailC2', 'tailC1'], ['tailC3', 'tailC2'],
  ['tailL1', 'head'], ['tailL2', 'tailL1'], ['tailL3', 'tailL2'],
  ['tailR1', 'head'], ['tailR2', 'tailR1'], ['tailR3', 'tailR2'],
  // skirt spring bones: 8 round the waist (0 = front, going towards the character's left)
  ['skirt0', 'hips'], ['skirt1', 'hips'], ['skirt2', 'hips'], ['skirt3', 'hips'], ['skirt4', 'hips'], ['skirt5', 'hips'], ['skirt6', 'hips'], ['skirt7', 'hips'],
];
export const B = Object.fromEntries(BONES.map(([n], i) => [n, i]));
export const HAIR_CHAINS = { back: ['hairB1', 'hairB2', 'hairB3'], sideL: ['hairL1', 'hairL2'], sideR: ['hairR1', 'hairR2'],
  tailC: ['tailC1', 'tailC2', 'tailC3'], tailL: ['tailL1', 'tailL2', 'tailL3'], tailR: ['tailR1', 'tailR2', 'tailR3'] };
export const SKIRT_BONES = 8;

// ------------------------------------------------------------------------------------------------ body types
// The six adult builds per sex, and two age stages per child type. Each build is a small set of multipliers on the base
// mold of its type; sliders then adjust on top (every slider is -1 .. 1, 0 = the build's own value).
export const BODY_TYPES = {
  female: ['slim', 'average', 'athletic', 'curvy', 'short', 'tall'],
  male: ['slim', 'average', 'muscular', 'heavyset', 'short', 'tall'],
  girl: ['young', 'older'],
  boy: ['young', 'older'],
};
export const SLIDERS = {
  height: { label: 'Height', range: 0.07 },        // +-7 %
  shoulders: { label: 'Shoulder width', range: 0.14 },
  chest: { label: 'Chest / bust', range: 0.5 },
  waist: { label: 'Waist', range: 0.16 },
  hips: { label: 'Hips', range: 0.14 },
  armLength: { label: 'Arm length', range: 0.06 },
  legLength: { label: 'Leg length', range: 0.06 },
  headSize: { label: 'Head size', range: 0.07 },
  neck: { label: 'Neck', range: 0.2 },
  hands: { label: 'Hand size', range: 0.12 },
  feet: { label: 'Foot size', range: 0.12 },
  weight: { label: 'Body weight', range: 0.22 },
};
const BUILD = {   // h: height, w: girth, sh: shoulders, ch: chest/bust, wa: waist, hp: hips, limb: limb girth, heads: heads tall
  female: {
    slim: { h: 1.0, w: 0.92, sh: 0.97, ch: 0.75, wa: 0.92, hp: 0.94, limb: 0.9 },
    average: {},
    athletic: { h: 1.01, w: 1.0, sh: 1.06, ch: 0.9, wa: 0.98, hp: 0.98, limb: 1.06 },
    curvy: { h: 0.99, w: 1.06, sh: 1.0, ch: 1.45, wa: 1.0, hp: 1.13, limb: 1.08 },
    short: { h: 0.93, heads: 5.8, w: 0.98 },
    tall: { h: 1.07, heads: 6.5, w: 0.98, limb: 0.97 },
  },
  male: {
    slim: { h: 1.0, w: 0.9, sh: 0.95, ch: 0.92, wa: 0.92, hp: 0.95, limb: 0.88 },
    average: {},
    muscular: { h: 1.02, w: 1.04, sh: 1.12, ch: 1.12, wa: 0.98, hp: 0.99, limb: 1.2 },
    heavyset: { h: 0.99, w: 1.22, sh: 1.06, ch: 1.12, wa: 1.32, hp: 1.18, limb: 1.22 },
    short: { h: 0.93, heads: 6.2, w: 0.98 },
    tall: { h: 1.06, heads: 6.9, w: 0.97, limb: 0.97 },
  },
  girl: { young: {}, older: { age: 1 } },
  boy: { young: {}, older: { age: 1 } },
};

// ------------------------------------------------------------------------------------------------ small maths
const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
const sm = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const lerp = (a, b, t) => a + (b - a) * t;
// monotone cubic (Fritsch-Carlson): smooth through the stations, never overshoots between them
export function mono(xs, ys) {
  const n = xs.length, d = [], m = new Array(n).fill(0);
  for (let i = 0; i < n - 1; i++) d.push((ys[i + 1] - ys[i]) / (xs[i + 1] - xs[i] || 1e-9));
  m[0] = d[0]; m[n - 1] = d[n - 2];
  for (let i = 1; i < n - 1; i++) m[i] = d[i - 1] * d[i] <= 0 ? 0 : (d[i - 1] + d[i]) / 2;
  for (let i = 0; i < n - 1; i++) {
    if (Math.abs(d[i]) < 1e-12) { m[i] = m[i + 1] = 0; continue; }
    const a = m[i] / d[i], b = m[i + 1] / d[i], s = a * a + b * b;
    if (s > 9) { const t = 3 / Math.sqrt(s); m[i] = t * a * d[i]; m[i + 1] = t * b * d[i]; }
  }
  return (x) => {
    if (x <= xs[0]) return ys[0]; if (x >= xs[n - 1]) return ys[n - 1];
    let i = 0; while (x > xs[i + 1]) i++;
    const h = xs[i + 1] - xs[i], t = (x - xs[i]) / h, t2 = t * t, t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * ys[i] + (t3 - 2 * t2 + t) * h * m[i] + (-2 * t3 + 3 * t2) * ys[i + 1] + (t3 - t2) * h * m[i + 1];
  };
}
// a station table -> { key: f(d) } ; rows: [d, ...values in the order of `keys`]
function table(keys, rows) {
  const xs = rows.map((r) => r[0]), out = { d0: xs[0], d1: xs[xs.length - 1], xs };
  keys.forEach((k, j) => { out[k] = mono(xs, rows.map((r) => r[j + 1])); });
  return out;
}
const sgnPow = (v, p) => Math.sign(v) * Math.pow(Math.abs(v), p);

// ------------------------------------------------------------------------------------------------ parameters
// bodyParams(body, sliders) -> P: every measurement the skeleton, the mold, clothes and animation need.
export function bodyParams(body = {}, sliders = {}) {
  const type = BODY_TYPES[body.type] ? body.type : 'female';
  const build = BODY_TYPES[type].includes(body.build) ? body.build : BODY_TYPES[type][type === 'girl' || type === 'boy' ? 0 : 1];
  const b = { h: 1, w: 1, sh: 1, ch: 1, wa: 1, hp: 1, limb: 1, age: 0, ...BUILD[type][build] };
  const s = (k) => clamp(+(sliders[k] || 0), -1, 1) * SLIDERS[k].range;
  const fem = type === 'female' || type === 'girl' ? 1 : 0, child = type === 'girl' || type === 'boy' ? 1 : 0, age = b.age;
  // overall height and head
  const baseH = child ? (age ? 1.34 : 1.12) : fem ? 1.62 : 1.75;
  const heads = child ? (age ? 5.0 : 4.5) : b.heads || (fem ? 6.2 : 6.6);
  const H = baseH * b.h * (1 + s('height'));
  const hu = (H / heads) * (1 + s('headSize'));               // head height, chin to crown
  const W = (H / 1.62) * b.w * (1 + s('weight') * 0.6);        // girth scale (relative to the female reference)
  const k = H / 1.62;                                          // length scale
  const legK = 1 + s('legLength');
  // vertical landmarks (fractions of the body below the chin, so a bigger head shortens the body, not the legs only)
  const chinY = H - hu;
  const crotchF = child ? (age ? 0.445 : 0.415) : fem ? 0.468 : 0.462;
  const crotchY = H * crotchF * legK;
  const hipJY = crotchY + (child ? 0.03 : 0.045) * k;
  const shoulderY = chinY - hu * (child ? 0.33 : 0.36);
  const neckBaseY = shoulderY + hu * 0.14;
  const torsoLen = shoulderY - crotchY;
  const waistY = crotchY + torsoLen * (fem ? 0.53 : 0.5);
  const bustY = crotchY + torsoLen * (child ? 0.8 : fem ? 0.79 : 0.78);
  const armpitY = crotchY + torsoLen * 0.86;
  const ankleY = H * (child ? 0.05 : 0.042);
  // widths
  const gW = W * (child ? 0.9 : 1);
  const sh = (fem ? 0.148 : 0.178) * (child ? 0.78 : 1) * k * b.sh * (1 + s('shoulders')) * Math.pow(b.w, 0.3);
  const chest = (fem ? 0.135 : 0.158) * (child ? 0.82 : 1) * gW * Math.pow(b.ch, fem ? 0.12 : 0.45) * (1 + s('chest') * (fem ? 0.12 : 0.25));
  const bust = fem && !child ? 0.032 * k * b.ch * (1 + s('chest')) : fem && age ? 0.006 * k : 0;
  const pec = !fem && !child ? 0.008 * k * (b.ch > 1.05 ? 1.6 : 1) * (1 + s('chest')) : 0;
  const waist = (fem ? 0.112 : 0.132) * (child ? 1.08 : 1) * gW * b.wa * (1 + s('waist'));
  const hips = (fem ? 0.168 : 0.152) * (child ? 0.85 : 1) * gW * b.hp * (1 + s('hips'));
  const butt = (fem ? 0.022 : 0.012) * k * b.hp * (1 + s('hips') * 2);
  const belly = type === 'male' && build === 'heavyset' ? 0.035 * k : child && !age ? 0.012 * k : 0;
  const limb = b.limb * W * (child ? 1.05 : 1) * (1 + s('weight') * 0.4);
  const neckR = (fem ? 0.032 : 0.044) * (child ? 0.85 : 1) * k * (1 + s('neck') * 0.6) * Math.pow(b.limb, 0.5);
  // limbs
  const armK = 1 + s('armLength');
  const upperArm = (child ? 0.175 : 0.168) * H * armK, foreArm = (child ? 0.15 : 0.142) * H * armK;
  const handLen = (child ? 0.1 : 0.088) * H * (1 + s('hands')), handW = (fem ? 0.068 : 0.08) * k * (child ? 0.9 : 1) * (1 + s('hands')) * Math.pow(b.limb, 0.3);
  const hipX = hips * 0.5;
  const thigh = (hipJY - ankleY) * 0.51, shin = (hipJY - ankleY) * 0.49;
  const footLen = (fem ? 0.21 : 0.24) * k * (child ? 0.9 : 1) * (1 + s('feet')), footW = (fem ? 0.072 : 0.084) * k * (child ? 0.92 : 1) * (1 + s('feet'));
  return {
    type, build, fem, child, age, H, hu, W, k, chinY, crotchY, hipJY, shoulderY, neckBaseY, waistY, bustY, armpitY, ankleY,
    sh, chest, bust, pec, waist, hips, butt, belly, limb, neckR, upperArm, foreArm, handLen, handW, hipX, thigh, shin,
    footLen, footW, armA: (17 * Math.PI) / 180, muscular: build === 'muscular' ? 1 : 0, heavy: build === 'heavyset' ? 1 : 0,
    headPivot: [0, chinY + hu * 0.2, -hu * 0.1],
  };
}

// ------------------------------------------------------------------------------------------------ skeleton
// Rest pose: every bone has identity rotation except the upper arms (turned so their -y axis runs down the A-pose arm).
export function restPose(P) {
  const pos = {}, rot = {};
  const set = (n, x, y, z, rz = 0) => { pos[n] = [x, y, z]; rot[n] = rz; };
  set('root', 0, 0, 0);
  set('hips', 0, P.hipJY, 0);
  set('spine', 0, P.waistY - P.hipJY, -0.005 * P.k);
  set('chest', 0, P.bustY - P.waistY - 0.02 * P.k, -0.005 * P.k);
  const chestY = P.bustY - 0.02 * P.k;
  set('neck', 0, P.neckBaseY - chestY - 0.012 * P.k, -0.012 * P.k);
  const neckY = P.neckBaseY - 0.012 * P.k;
  set('head', 0, P.headPivot[1] - neckY, P.headPivot[2] + 0.022 * P.k);
  const shX = P.sh * 0.25;
  for (const [side, sx] of [['L', 1], ['R', -1]]) {
    set('shoulder' + side, sx * shX, P.shoulderY - chestY - 0.022 * P.k, -0.012 * P.k);
    set('upperArm' + side, sx * (P.sh - shX), 0, 0, sx * P.armA);
    set('lowerArm' + side, 0, -P.upperArm, 0);
    set('hand' + side, 0, -P.foreArm, 0);
    set('fingers' + side, 0, -P.handLen * 0.48, 0);
    set('thumb' + side, 0, -P.handLen * 0.12, P.handW * 0.32);
    set('upperLeg' + side, sx * P.hipX, 0, 0);
    set('lowerLeg' + side, 0, -P.thigh, 0.004 * P.k);
    set('foot' + side, 0, -P.shin, -0.004 * P.k);
    set('toes' + side, 0, -P.ankleY + 0.012 * P.k, P.footLen * 0.55);
  }
  for (const n of Object.keys(HAIR_CHAINS)) for (const b of HAIR_CHAINS[n]) set(b, 0, b.endsWith('1') ? P.hu * 0.5 : 0, 0);
  const wy = P.waistY - P.hipJY;
  for (let i = 0; i < SKIRT_BONES; i++) {
    const a = (i / SKIRT_BONES) * Math.PI * 2;
    set('skirt' + i, Math.sin(a) * P.waist * 0.95, wy, Math.cos(a) * P.waist * 0.7);
  }
  return { pos, rot };
}
// the rest-pose matrices of every bone relative to the character root
export function restMatrices(rest) {
  const M = {}, q = new THREE.Quaternion(), e = new THREE.Euler(), one = new THREE.Vector3(1, 1, 1);
  for (const [n, p] of BONES) {
    e.set(0, 0, rest.rot[n] || 0); q.setFromEuler(e);
    const local = new THREE.Matrix4().compose(new THREE.Vector3(...rest.pos[n]), q, one);
    M[n] = p ? new THREE.Matrix4().multiplyMatrices(M[p], local) : local;
  }
  return M;
}
export function createSkeleton(P) {
  const rest = restPose(P), bones = [], byName = {};
  for (const [n, p] of BONES) {
    const b = new THREE.Bone(); b.name = n; b.position.set(...rest.pos[n]); b.rotation.set(0, 0, rest.rot[n] || 0);
    bones.push(b); byName[n] = b; if (p) byName[p].add(b);
  }
  const M = restMatrices(rest), inv = BONES.map(([n]) => M[n].clone().invert());
  const skeleton = new THREE.Skeleton(bones, inv);
  return { skeleton, bones, byName, rest, restM: M };
}
// re-place bones (for example when the hairstyle moves the hair chains) and refresh their bind matrices
export function setRestBones(sk, changes) {
  for (const [n, p] of Object.entries(changes)) { sk.rest.pos[n] = p; sk.byName[n].position.set(...p); }
  const M = restMatrices(sk.rest); sk.restM = M;
  BONES.forEach(([n], i) => sk.skeleton.boneInverses[i].copy(M[n]).invert());
}

// ------------------------------------------------------------------------------------------------ the parts
// A part: { name, axis:{o, A, X, Z} (origin, down-the-part direction, outer side, front), prof: station table over d
// (distance along A from o), bumps(d, th, off, bridge), weights(d, th, pos) -> [[bone, w], ...], regions: [[name, d0, d1]] }
// Cross-section at angle th: th = 0 outer side (X), pi/2 front (Z), pi inner side, 3pi/2 back.
const PROF = ['ro', 'ri', 'zf', 'zb', 'cx', 'cz', 'n'];
// o origin, A down the part, X the outer side, Z the front (given explicitly so mirrored parts keep +z as front);
// hand = +1 when (X x Z) . A > 0 (right-handed like the torso), -1 for mirrored parts (their triangles are flipped)
function axisFrame(o, A, X, Z = new THREE.Vector3(0, 0, 1)) {
  const a = A.clone().normalize(), x = X.clone().normalize(), z = Z.clone().addScaledVector(a, -Z.dot(a)).addScaledVector(x, -Z.dot(x)).normalize();
  const hand = Math.sign(new THREE.Vector3().crossVectors(x, z).dot(a)) || 1;
  return { o: new THREE.Vector3(...o), A: a, X: x, Z: z, hand };
}

export function moldParts(P) {
  const k = P.k, L = P.limb, parts = {};
  const rest = restPose(P), M = restMatrices(rest), wp = (n) => new THREE.Vector3().setFromMatrixPosition(M[n]);
  const fem = P.fem, child = P.child;
  // ---------------- torso: d runs DOWN from the neck base (d = 0) to the crotch, so A = -y for every part
  const yTop = P.neckBaseY + 0.005 * k, Y = (y) => yTop - y;
  const ch = P.chest, wa = P.waist, hp = P.hips, sh = P.sh;
  const zc = (r, f) => r * f;
  const torsoRows = [
    // d,              ro/ri (sides),   zf,                   zb,                 cx, cz,               n
    [Y(yTop), P.neckR * 1.08, P.neckR * 1.08, P.neckR * 0.98, P.neckR * 1.05, 0, -0.01 * k, 2],
    [Y(P.shoulderY + 0.036 * k), sh * 0.5, sh * 0.5, zc(ch, 0.36), zc(ch, 0.42), 0, -0.012 * k, 2.1],
    [Y(P.shoulderY + 0.016 * k), sh * 0.86, sh * 0.86, zc(ch, 0.44), zc(ch, 0.48), 0, -0.012 * k, 2.4],
    [Y(P.shoulderY - 0.012 * k), sh * 1.0, sh * 1.0, zc(ch, 0.52), zc(ch, 0.54), 0, -0.01 * k, 2.6],
    [Y(P.armpitY), ch * 1.02, ch * 1.02, zc(ch, 0.6), zc(ch, 0.58), 0, -0.006 * k, 2.4],
    [Y(P.bustY), ch, ch, zc(ch, fem ? 0.6 : 0.62), zc(ch, 0.56), 0, 0, 2.3],
    [Y(lerp(P.bustY, P.waistY, 0.45)), lerp(ch, wa, 0.55), lerp(ch, wa, 0.55), zc(ch, 0.56) + P.belly * 0.4, zc(ch, 0.52), 0, 0.002 * k, 2.2],
    [Y(P.waistY), wa, wa, wa * (fem ? 0.68 : 0.62) + P.belly, wa * 0.62, 0, 0.004 * k, 2.15],
    [Y(lerp(P.waistY, P.hipJY, 0.55)), lerp(wa, hp, 0.72), lerp(wa, hp, 0.72), lerp(wa, hp, 0.6) * 0.55 + P.belly * 0.6, lerp(wa, hp, 0.6) * 0.6, 0, 0.002 * k, 2.25],
    [Y(P.hipJY), hp * 0.97, hp * 0.97, hp * 0.45, hp * 0.58, 0, -0.006 * k, 2.3],
    [Y(lerp(P.hipJY, P.crotchY, 0.55)), hp * 0.7, hp * 0.7, hp * 0.34, hp * 0.5, 0, -0.008 * k, 2.2],
    [Y(P.crotchY), hp * 0.34, hp * 0.34, hp * 0.2, hp * 0.3, 0, -0.01 * k, 2.1],
    [Y(P.crotchY - 0.02 * k), hp * 0.12, hp * 0.12, hp * 0.08, hp * 0.1, 0, -0.01 * k, 2],
  ];
  const torso = { name: 'torso', axis: axisFrame([0, yTop, 0], new THREE.Vector3(0, -1, 0), new THREE.Vector3(1, 0, 0)), prof: table(PROF, torsoRows), sym: true };
  const bustD = Y(P.bustY + 0.004 * k), buttD = Y(lerp(P.hipJY, P.crotchY, 0.2));
  torso.bumps = (d, th, off, bridge) => {
    let r = 0;
    const s = Math.sin(th), c = Math.cos(th);
    if (P.bust > 0) {         // two soft rounded forms on the front; clothing bridges the gap between them
      const gy = Math.exp(-(((d - bustD) / (0.05 * k + P.bust * 0.6)) ** 2));
      const a = Math.atan2(s, Math.abs(c)), da = a - 1.0;                       // 1.0 rad from the side: the bust centre
      let ga = Math.exp(-((da / 0.42) ** 2));
      if (bridge && Math.abs(c) < Math.cos(1.0) && s > 0) ga = 1;               // garments span the cleavage
      const under = d > bustD ? Math.exp(-(((d - bustD) / (0.035 * k + P.bust * 0.5)) ** 2)) : gy;   // rounder underside
      r += P.bust * ga * (d > bustD ? under : gy);
    }
    if (P.pec > 0) { const gy = Math.exp(-(((d - bustD + 0.012 * k) / (0.05 * k)) ** 2)); r += P.pec * gy * Math.max(0, s) ** 2 * (1 - 0.6 * Math.abs(c) ** 4); }
    if (P.butt > 0 && s < 0) {
      const gy = Math.exp(-(((d - buttD) / (0.07 * k)) ** 2)), a = Math.atan2(-s, Math.abs(c)), ga = Math.exp(-(((a - 1.05) / (bridge ? 0.9 : 0.55)) ** 2));
      r += P.butt * gy * ga;
    }
    // shoulder blades: a whisper of form on the back so the back is not a flat sheet
    if (s < 0) r += 0.004 * k * Math.exp(-(((d - Y(P.armpitY + 0.03 * k)) / (0.05 * k)) ** 2)) * Math.exp(-(((Math.abs(c) - 0.5) / 0.3) ** 2));
    return r;
  };
  const yW = P.waistY, yH = P.hipJY, yB = P.bustY, yS = P.shoulderY;
  const shJ = [wp('upperArmL'), wp('upperArmR')], hipJ = [wp('upperLegL'), wp('upperLegR')];
  torso.weights = (d, th, p) => {
    const y = p.y, w = [];
    const toSpine = sm(yH + 0.02 * k, yW, y), toChest = sm(yW + 0.02 * k, yB - 0.03 * k, y), toNeck = sm(P.neckBaseY - 0.02 * k, yTop + 0.01 * k, y) * 0.5;
    let wh = 1 - toSpine, ws = toSpine * (1 - toChest), wc = toSpine * toChest * (1 - toNeck), wn = toSpine * toChest * toNeck;
    // shoulders follow the shoulder bones near the arm joints
    const sideL = p.x > 0 ? 0 : 1, dj = p.distanceTo(shJ[sideL]), wsh = (1 - sm(0.03 * k, 0.1 * k, dj)) * sm(yB, yS, y) * 0.85;
    // the seat follows the thighs a little (sitting, climbing)
    const legI = p.x > 0 ? 0 : 1, below = sm(yH + 0.03 * k, yH - 0.06 * k, y), side = sm(0.0, hp * 0.6, Math.abs(p.x)), wl = below * (0.25 + 0.4 * side);
    const rest = 1 - wsh - wl;
    w.push([B.hips, wh * rest], [B.spine, ws * rest], [B.chest, wc * rest], [B.neck, wn * rest]);
    if (wsh > 0) w.push([sideL ? B.shoulderR : B.shoulderL, wsh]);
    if (wl > 0) w.push([legI ? B.upperLegR : B.upperLegL, wl]);
    return w;
  };
  torso.regions = [['collar', -1, Y(P.shoulderY + 0.004 * k)], ['chest', Y(P.shoulderY + 0.004 * k), Y(P.bustY - 0.04 * k)], ['waist', Y(P.bustY - 0.04 * k), Y(P.waistY - 0.05 * k)], ['pelvis', Y(P.waistY - 0.05 * k), 9]];
  torso.us = { top: 0, shoulder: Y(yS), armpit: Y(P.armpitY), bust: Y(yB), waist: Y(yW), hip: Y(yH), crotch: Y(P.crotchY), bottom: torso.prof.d1 };
  parts.torso = torso;

  // ---------------- neck
  const nb = new THREE.Vector3(0, P.neckBaseY - 0.03 * k, -0.012 * k), nt = new THREE.Vector3(0, P.chinY + P.hu * 0.12, P.headPivot[2] * 0.6);
  const nA = new THREE.Vector3().subVectors(nb, nt), nLen = nA.length();
  const neck = { name: 'neck', axis: axisFrame(nt.toArray(), nA, new THREE.Vector3(1, 0, 0)), sym: true, bumps: () => 0 };
  const nr = P.neckR;
  neck.prof = table(PROF, [[0, nr * 0.95, nr * 0.95, nr * 0.95, nr * 0.95, 0, 0, 2], [nLen * 0.5, nr, nr, nr * 0.98, nr, 0, 0, 2], [nLen * 0.8, nr * 1.1, nr * 1.1, nr * 1.0, nr * 1.15, 0, 0, 2], [nLen, nr * 1.4, nr * 1.4, nr * 1.15, nr * 1.4, 0, 0, 2]]);
  neck.weights = (d) => { const t = d / nLen; return [[B.head, 1 - sm(0.05, 0.45, t)], [B.neck, sm(0.05, 0.45, t) * (1 - sm(0.7, 1, t))], [B.chest, sm(0.7, 1, t)]]; };
  neck.regions = [['neck', -1, 9]];
  neck.open = [true, true];
  parts.neck = neck;

  // ---------------- arms (A-pose). d from the shoulder joint down the arm.
  const ua = P.upperArm, fa = P.foreArm, aR = (fem ? 0.04 : 0.047) * L * (child ? 0.9 : 1), mus = P.muscular;
  for (const [side, sx] of [['L', 1], ['R', -1]]) {
    const o = wp('upperArm' + side), A = new THREE.Vector3(sx * Math.sin(P.armA), -Math.cos(P.armA), 0), X = new THREE.Vector3(sx * Math.cos(P.armA), sx * 0 + Math.sin(P.armA) * 1, 0);
    X.set(sx * Math.cos(P.armA), Math.sin(P.armA), 0);
    const arm = { name: 'arm' + side, side: sx, axis: axisFrame(o.toArray(), A, X), bumps: () => 0 };
    const r = aR, wr = r * 0.54;
    arm.prof = table(PROF, [
      [-r * 0.9, r * 0.12, r * 0.12, r * 0.12, r * 0.12, 0, 0, 2],
      [-r * 0.8, r * 0.48, r * 0.45, r * 0.48, r * 0.48, 0, 0, 2],
      [-r * 0.55, r * 0.8, r * 0.72, r * 0.8, r * 0.8, 0, 0, 2],
      [-r * 0.2, r * 1.0, r * 0.88, r * 0.96, r * 0.96, 0, 0, 2],
      [r * 0.4, r * (1.03 + mus * 0.12), r * 0.95, r * 1.0, r * 1.0, 0.0, 0, 2],          // deltoid
      [ua * 0.45, r * (0.93 + mus * 0.08), r * 0.9, r * (0.96 + mus * 0.1), r * 0.92, 0, 0, 2],
      [ua * 0.85, r * 0.78, r * 0.78, r * 0.76, r * 0.8, 0, 0, 2],
      [ua, r * 0.72, r * 0.72, r * 0.72, r * 0.78, 0, -r * 0.03, 2],                     // elbow
      [ua + fa * 0.22, r * (0.8 + mus * 0.08), r * 0.78, r * 0.76, r * 0.76, 0, 0, 2],  // forearm fullness
      [ua + fa * 0.6, r * 0.64, r * 0.64, r * 0.56, r * 0.56, 0, 0, 2],
      [ua + fa * 0.96, wr * 1.12, wr * 1.12, wr * 0.82, wr * 0.82, 0, 0, 2],             // wrist: flatter
      [ua + fa + r * 0.25, wr * 1.05, wr * 1.05, wr * 0.75, wr * 0.75, 0, 0, 2],
    ]);
    const sb = B['shoulder' + side], ub = B['upperArm' + side], lb = B['lowerArm' + side], hb = B['hand' + side];
    arm.weights = (d) => {
      const s = sm(-r * 0.6, r * 0.6, d), e = sm(ua - r * 0.8, ua + r * 0.8, d), h = sm(ua + fa - r * 0.15, ua + fa + r * 0.25, d);
      return [[sb, (1 - s) * 0.6], [B.chest, (1 - s) * 0.4], [ub, s * (1 - e)], [lb, e * (1 - h)], [hb, h]];
    };
    arm.regions = [['upperArmA' + side, -1, ua * 0.5], ['upperArmB' + side, ua * 0.5, ua], ['forearmA' + side, ua, ua + fa * 0.5], ['forearmB' + side, ua + fa * 0.5, 9]];
    arm.us = { root: arm.prof.d0, shoulder: r * 0.4, elbow: ua, wrist: ua + fa };
    arm.open = [false, true];
    parts['arm' + side] = arm;

    // ---------------- hands: a mitten (palm + fingers as one soft form) and a thumb. Palm faces the thigh.
    const hO = wp('hand' + side), hA = A.clone();
    // hand frame: X = the palm normal (out of the back of the hand = outer side), Z = across the palm towards the thumb (front)
    const hand = { name: 'hand' + side, side: sx, axis: axisFrame(hO.toArray(), hA, X), bumps: () => 0 };
    const hl = P.handLen, hw = P.handW / 2, th = hw * 0.42;
    hand.prof = table(PROF, [
      [-wr * 0.4, wr * 0.85, wr * 0.85, wr * 1.05, wr * 1.05, 0, 0, 2],
      [hl * 0.08, th * 1.0, th * 1.05, hw * 0.82, hw * 0.82, 0, 0, 2.3],
      [hl * 0.3, th * 1.0, th * 1.1, hw * 0.97, hw * 0.95, 0, -hw * 0.02, 2.6],
      [hl * 0.47, th * 0.9, th * 0.95, hw * 1.0, hw * 0.98, 0, -hw * 0.04, 2.6],       // knuckles
      [hl * 0.7, th * 0.74, th * 0.78, hw * 0.88, hw * 0.88, -th * 0.15, -hw * 0.08, 2.4],
      [hl * 0.9, th * 0.6, th * 0.62, hw * 0.68, hw * 0.66, -th * 0.4, -hw * 0.1, 2.2],
      [hl * 0.98, th * 0.36, th * 0.36, hw * 0.38, hw * 0.36, -th * 0.55, -hw * 0.1, 2],
      [hl * 1.0, th * 0.1, th * 0.1, hw * 0.1, hw * 0.1, -th * 0.6, -hw * 0.1, 2],
    ]);
    const fb = B['fingers' + side];
    hand.weights = (d) => { const w0 = 1 - sm(-wr * 0.4, wr * 0.3, d), f = sm(hl * 0.4, hl * 0.56, d); return [[lb, w0], [hb, (1 - w0) * (1 - f)], [fb, f]]; };
    hand.regions = [['hand' + side, -1, 9]];
    hand.open = [true, false];
    parts['hand' + side] = hand;
    // thumb: a short tapered form from the palm's front edge, pointing forward-down
    const tO = hO.clone().addScaledVector(hA, hl * 0.12).addScaledVector(hand.axis.Z, hw * 0.55).addScaledVector(X, -th * 0.2);
    const tA = hA.clone().multiplyScalar(0.75).addScaledVector(hand.axis.Z, 0.55).addScaledVector(X, -0.3).normalize();
    const thumb = { name: 'thumb' + side, side: sx, axis: axisFrame(tO.toArray(), tA, X), bumps: () => 0 };
    const tr = hw * 0.36, tl = hl * 0.42;
    thumb.prof = table(PROF, [[-tr * 0.6, tr * 0.5, tr * 0.5, tr * 0.6, tr * 0.6, 0, 0, 2], [0, tr * 0.95, tr * 0.95, tr * 1.05, tr * 1.05, 0, 0, 2], [tl * 0.5, tr * 0.8, tr * 0.8, tr * 0.82, tr * 0.82, 0, 0, 2], [tl * 0.9, tr * 0.58, tr * 0.58, tr * 0.6, tr * 0.6, 0, 0, 2], [tl, tr * 0.12, tr * 0.12, tr * 0.12, tr * 0.12, 0, 0, 2]]);
    const tb = B['thumb' + side];
    thumb.weights = (d) => [[hb, 1 - sm(0, tl * 0.4, d)], [tb, sm(0, tl * 0.4, d)]];
    thumb.regions = [['hand' + side, -1, 9]];
    parts['thumb' + side] = thumb;

    // ---------------- legs: d from the hip joint down to below the ankle
    const lo = wp('upperLeg' + side), lA = new THREE.Vector3(0, -1, 0), lX = new THREE.Vector3(sx, 0, 0);
    const leg = { name: 'leg' + side, side: sx, axis: axisFrame(lo.toArray(), lA, lX), bumps: null };
    const tR = (fem ? 0.087 : 0.088) * L * (child ? 0.88 : 1) * Math.pow(P.hips / (fem ? 0.168 : 0.152) / P.W * (P.k), 0.6), tg = P.thigh, sn = P.shin;
    const kR = tR * 0.56, aRk = tR * 0.31;
    leg.prof = table(PROF, [
      [-tR * 0.85, tR * 0.3, tR * 0.3, tR * 0.3, tR * 0.3, 0, 0, 2],
      [-tR * 0.55, tR * 0.64, tR * 0.56, tR * 0.62, tR * 0.72, 0, -tR * 0.04, 2],
      [-tR * 0.1, tR * 0.98, tR * 0.82, tR * 0.9, tR * 0.98, 0, -tR * 0.05, 2],
      [tg * 0.18, tR * 1.02, tR * 0.86, tR * 0.94, tR * 0.94, 0, -tR * 0.02, 2],
      [tg * 0.5, tR * 0.84, tR * 0.76, tR * 0.82, tR * 0.8, 0, 0, 2],
      [tg * 0.86, kR * 1.05, kR * 1.0, kR * 1.0, kR * 0.96, 0, 0, 2],
      [tg * 1.0, kR, kR * 0.96, kR * 1.02, kR * 0.92, 0, -kR * 0.02, 2],             // knee
      [tg + sn * 0.12, kR * 0.95, kR * 0.92, kR * 0.86, kR * 0.98, 0, -kR * 0.08, 2],
      [tg + sn * 0.3, kR * 1.0, kR * 0.96, kR * 0.82, kR * 1.1, 0, -kR * 0.14, 2],    // calf
      [tg + sn * 0.62, kR * 0.76, kR * 0.72, kR * 0.66, kR * 0.78, 0, -kR * 0.05, 2],
      [tg + sn * 0.92, aRk * 1.08, aRk * 1.08, aRk * 1.0, aRk * 1.05, 0, -aRk * 0.1, 2], // ankle
      [tg + sn + P.ankleY * 0.2, aRk * 1.15, aRk * 1.15, aRk * 1.1, aRk * 1.15, 0, -aRk * 0.15, 2],
    ]);
    leg.bumps = (d, th) => 0;
    const ulb = B['upperLeg' + side], llb = B['lowerLeg' + side], ftb = B['foot' + side];
    leg.weights = (d) => {
      const s = sm(-tR * 0.6, tR * 0.5, d), kk = sm(tg - kR * 0.9, tg + kR * 0.9, d), a = sm(tg + sn - aRk * 1.0, tg + sn + aRk * 0.6, d);
      return [[B.hips, (1 - s)], [ulb, s * (1 - kk)], [llb, kk * (1 - a)], [ftb, a]];
    };
    leg.regions = [['thighA' + side, -1, tg * 0.5], ['thighB' + side, tg * 0.5, tg], ['shinA' + side, tg, tg + sn * 0.55], ['shinB' + side, tg + sn * 0.55, 9]];
    leg.us = { root: leg.prof.d0, top: 0, knee: tg, ankle: tg + sn, midThigh: tg * 0.5, midShin: tg + sn * 0.55 };
    leg.open = [false, true];
    leg.tR = tR;
    parts['leg' + side] = leg;

    // ---------------- feet: d from the heel forwards (A = +z); flat sole
    const fl = P.footLen, fw = P.footW / 2, ank = wp('foot' + side);
    const fo = [ank.x, 0, ank.z - fl * 0.24];
    const foot = { name: 'foot' + side, side: sx, axis: axisFrame(fo, new THREE.Vector3(0, 0, 1), new THREE.Vector3(sx, 0, 0), new THREE.Vector3(0, 1, 0)), bumps: () => 0, flatY: 0.004 * k };
    const fh = P.ankleY;
    // here 'zf' is the height above the sole centre line, 'zb' below it; the centre line sits at fh*0.5
    foot.prof = table(PROF, [
      [-fl * 0.02, fw * 0.3, fw * 0.3, fh * 0.32, fh * 0.35, 0, 0, 2],
      [fl * 0.05, fw * 0.68, fw * 0.68, fh * 0.68, fh * 0.6, 0, 0.0, 2.2],
      [fl * 0.24, fw * 0.74, fw * 0.74, fh * 1.02, fh * 0.6, 0, 0.0, 2.3],
      [fl * 0.5, fw * 0.88, fw * 0.88, fh * 0.66, fh * 0.6, 0, -fh * 0.05, 2.4],
      [fl * 0.74, fw * 0.95, fw * 0.95, fh * 0.44, fh * 0.6, 0, -fh * 0.1, 2.4],
      [fl * 0.9, fw * 0.86, fw * 0.9, fh * 0.36, fh * 0.6, -fw * 0.04, -fh * 0.12, 2.2],
      [fl * 0.99, fw * 0.45, fw * 0.5, fh * 0.2, fh * 0.45, -fw * 0.06, -fh * 0.12, 2],
      [fl * 1.0, fw * 0.15, fw * 0.15, fh * 0.08, fh * 0.15, -fw * 0.06, -fh * 0.12, 2],
    ]);
    foot.centreY = fh * 0.5;
    const tob = B['toes' + side];
    foot.weights = (d, th2, p) => { const up = sm(fh * 1.0, fh * 1.8, p.y) * (1 - sm(fl * 0.3, fl * 0.5, d)); const t = sm(fl * 0.6, fl * 0.72, d); return [[llb, up], [ftb, (1 - up) * (1 - t)], [tob, (1 - up) * t]]; };
    foot.regions = [['foot' + side, -1, 9]];
    foot.open = [false, false];
    parts['foot' + side] = foot;
  }
  return parts;
}

// a point on a part's surface: d along the part, th round it, off = extra thickness (clothes), bridge = fill hollows
const _p = new THREE.Vector3();
export function partPoint(part, d, th, off = 0, bridge = false, out = new THREE.Vector3()) {
  const pr = part.prof, c = Math.cos(th), s = Math.sin(th), n = pr.n(d);
  const e = 2 / n;
  const rx = (c >= 0 ? pr.ro(d) : pr.ri(d)), rz = s >= 0 ? pr.zf(d) : pr.zb(d);
  let x = sgnPow(c, e) * rx, z = sgnPow(s, e) * rz;
  // radial bumps + offset along the (approximate) outward direction of the section
  const nx = c / Math.max(1e-4, rx), nz = s / Math.max(1e-4, rz), nl = Math.hypot(nx, nz) || 1;
  const bump = part.bumps ? part.bumps(d, th, off, bridge) : 0;
  const o = off + bump;
  x += (nx / nl) * o; z += (nz / nl) * o;
  x += pr.cx(d); z += pr.cz(d);
  const a = part.axis;
  out.copy(a.o).addScaledVector(a.A, d).addScaledVector(a.X, x).addScaledVector(a.Z, z);
  if (part.centreY != null) out.y += part.centreY;
  if (part.flatY != null && out.y < part.flatY - off * 0.3) out.y = part.flatY - off * 0.3 + (out.y - part.flatY) * 0.05;
  return out;
}

// a collision helper for hair and loose clothing: pushes a point (character space) out of the torso by at least r
export function torsoCollider(parts) {
  const T = parts.torso, v = new THREE.Vector3();
  return (p, r = 0.02) => {
    const d = T.axis.o.y - p.y; if (d < T.prof.d0 || d > T.prof.d1) return false;
    const cx = T.prof.cx(d), cz = T.prof.cz(d), th = Math.atan2(p.z - cz, p.x - cx);
    partPoint(T, d, th, r, true, v);
    const rs = Math.hypot(v.x - cx, v.z - cz), rp = Math.hypot(p.x - cx, p.z - cz);
    if (rp >= rs) return false;
    const k = rs / Math.max(1e-6, rp); p.x = cx + (p.x - cx) * k; p.z = cz + (p.z - cz) * k; return true;
  };
}

// ------------------------------------------------------------------------------------------------ loft meshing
// Samples a part into an indexed geometry. opts: { d0, d1 (or d0fn/d1fn: per-angle edges), rings, radial, off (number
// or fn(d,th)), bridge, flare: fn(d,th)->extra radius, capStart, capEnd, thStart (seam angle) }
// returns { pos, idx, skinI, skinW, uvs, dAt } plain arrays (merged by the caller)
export function sampleLoft(part, o) {
  const radial = o.radial || 12, rings = o.rings || 10;
  const pos = [], idx = [], skI = [], skW = [], uvs = [], ds = [], ths = [];
  const seam = o.seam ?? -Math.PI / 2;             // the duplicated seam column sits at the back / inner side
  const span = o.span ?? Math.PI * 2;               // a partial arc (open garments) when < 2 pi
  const dSpace = o.dSpace || ((t) => t);            // ring spacing (denser near joints)
  const v = new THREE.Vector3();
  for (let i = 0; i <= rings; i++) {
    const t = dSpace(i / rings);
    for (let j = 0; j <= radial; j++) {
      const th = seam + (j / radial) * span;
      const d0 = o.d0fn ? o.d0fn(th) : o.d0, d1 = o.d1fn ? o.d1fn(th) : o.d1, d = lerp(d0, d1, t);
      const off = typeof o.off === 'function' ? o.off(d, th, t) : o.off || 0;
      partPoint(part, d, th, off, o.bridge, v);
      if (o.warp) o.warp(v, d, th, t);
      pos.push(v.x, v.y, v.z); ds.push(d); ths.push(th);
      const w = normWeights(o.weights ? o.weights(d, th, v.clone(), t) : part.weights(d, th, v.clone()));
      skI.push(...w[0]); skW.push(...w[1]);
      uvs.push((j / radial) * span * 0.1, d);
    }
  }
  const row = radial + 1;
  for (let i = 0; i < rings; i++) for (let j = 0; j < radial; j++) {
    const a = i * row + j, b = a + 1, c = a + row, dd = c + 1;
    idx.push(a, b, c, b, dd, c);
  }
  // caps: a pole vertex fanned to the first / last ring
  const cap = (ringI, dirSign) => {
    const base = ringI * row, cx = [0, 0, 0];
    for (let j = 0; j < radial; j++) { cx[0] += pos[(base + j) * 3]; cx[1] += pos[(base + j) * 3 + 1]; cx[2] += pos[(base + j) * 3 + 2]; }
    for (let q = 0; q < 3; q++) cx[q] /= radial;
    const A = part.axis.A, push = dirSign * (o.capPush ?? 0.004);
    const pi = pos.length / 3; pos.push(cx[0] + A.x * push, cx[1] + A.y * push, cx[2] + A.z * push); ds.push(ds[base]); ths.push(0);
    skI.push(...skI.slice(base * 4, base * 4 + 4)); skW.push(...skW.slice(base * 4, base * 4 + 4)); uvs.push(0.3, ds[base]);
    for (let j = 0; j < radial; j++) { const a = base + j, b = base + j + 1; if (dirSign < 0) idx.push(b, a, pi); else idx.push(a, b, pi); }
  };
  if (o.capStart) cap(0, -1);
  if (o.capEnd) cap(rings, 1);
  let flip = part.axis.hand < 0; if (o.inner) flip = !flip;
  return { pos, idx, skI, skW, uvs, ds, ths, row, rings, radial, flip, closed: span >= Math.PI * 2 - 1e-6 };
}
function normWeights(list) {
  const m = new Map();
  for (const [b, w] of list) if (w > 1e-4) m.set(b, (m.get(b) || 0) + w);
  const arr = [...m.entries()].sort((a, b) => b[1] - a[1]).slice(0, 4);
  const sum = arr.reduce((s, a) => s + a[1], 0) || 1;
  const I = [0, 0, 0, 0], W = [0, 0, 0, 0];
  arr.forEach(([b, w], i) => { I[i] = b; W[i] = w / sum; });
  if (!arr.length) { I[0] = B.hips; W[0] = 1; }
  return [I, W];
}
// several sampled lofts -> one BufferGeometry with smooth normals (seam columns welded for the normal pass)
export function lofsToGeometry(list, { colors = null } = {}) {
  let n = 0; for (const s of list) n += s.pos.length / 3;
  const pos = new Float32Array(n * 3), skI = new Uint16Array(n * 4), skW = new Float32Array(n * 4), uv = new Float32Array(n * 2);
  const col = colors ? new Float32Array(n * 3) : null, idx = [];
  let o = 0;
  for (const s of list) {
    const c = s.pos.length / 3;
    pos.set(s.pos, o * 3); skI.set(s.skI, o * 4); skW.set(s.skW, o * 4); uv.set(s.uvs, o * 2);
    if (col) { if (s.col) col.set(s.col, o * 3); else for (let i = 0; i < c; i++) col.set(s.colOne || [1, 1, 1], (o + i) * 3); }
    // mirrored parts have the opposite handedness: flip their triangles so faces point out
    for (let i = 0; i < s.idx.length; i += 3) { if (s.flip) idx.push(s.idx[i] + o, s.idx[i + 2] + o, s.idx[i + 1] + o); else idx.push(s.idx[i] + o, s.idx[i + 1] + o, s.idx[i + 2] + o); }
    s.vStart = o; s.iEnd = idx.length;
    o += c;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.setAttribute('skinIndex', new THREE.BufferAttribute(skI, 4));
  g.setAttribute('skinWeight', new THREE.BufferAttribute(skW, 4));
  if (col) g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  // weld the seam column normals of every loft (the duplicated column at the seam angle)
  const nm = g.attributes.normal;
  for (const s of list) {
    if (!s.row || s.closed === false) continue;
    for (let i = 0; i <= s.rings; i++) {
      const a = s.vStart + i * s.row, b = a + s.radial;
      const x = nm.getX(a) + nm.getX(b), y = nm.getY(a) + nm.getY(b), z = nm.getZ(a) + nm.getZ(b), l = Math.hypot(x, y, z) || 1;
      nm.setXYZ(a, x / l, y / l, z / l); nm.setXYZ(b, x / l, y / l, z / l);
    }
  }
  return g;
}

// ------------------------------------------------------------------------------------------------ hip junction normals
// Where the thighs leave the pelvis two lofted surfaces intersect. Their silhouettes join smoothly, but the toon light
// would draw the intersection as a crease (a "brief line"). So near the junction the normals are taken from a smooth
// proxy instead: a signed-distance pelvis (an ellipsoid) united with two thigh capsules by a smooth minimum. The light
// then falls across the junction as one soft form. Applied to the body and to trousers (same positions + offset).
function sdEllipsoid(x, y, z, cx, cy, cz, rx, ry, rz) { const a = (x - cx) / rx, b = (y - cy) / ry, c = (z - cz) / rz, k0 = Math.hypot(a, b, c), k1 = Math.hypot(a / rx, b / ry, c / rz); return k1 > 1e-9 ? (k0 * (k0 - 1)) / k1 : -Math.min(rx, ry, rz); }
function sdCapsule(x, y, z, ax, ay, az, bx, by, bz, ra, rb) {
  const px = x - ax, py = y - ay, pz = z - az, dx = bx - ax, dy = by - ay, dz = bz - az, l2 = dx * dx + dy * dy + dz * dz;
  const t = Math.max(0, Math.min(1, (px * dx + py * dy + pz * dz) / l2));
  return Math.hypot(px - dx * t, py - dy * t, pz - dz * t) - (ra + (rb - ra) * t);
}
const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };
export function hipNormalSmoother(P, parts) {
  const k = P.k, T = parts.torso, hp = P.hips, cz = T.prof.cz(T.us.hip);
  const L = parts.legL, tR = L.tR, knee = L.us.knee;
  const yTop = P.waistY - 0.01 * k, yBot = P.crotchY - P.thigh * 0.32;
  const sdf = (x, y, z) => {
    let d = sdEllipsoid(x, y, z, 0, P.hipJY + 0.015 * k, cz, hp * 0.98, 0.11 * k, hp * 0.56);
    for (const sx of [1, -1]) d = smin(d, sdCapsule(x, y, z, sx * P.hipX, P.hipJY, 0, sx * P.hipX * 0.92, P.hipJY - knee, 0, tR * 0.98, tR * 0.58), 0.07 * k);
    return d;
  };
  const e = 0.004;
  return (geo) => {
    const p = geo.attributes.position, n = geo.attributes.normal;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      if (y > yTop || y < yBot) continue;
      const w = Math.min(1, (yTop - y) / (0.05 * k), (y - yBot) / (0.06 * k)) * 0.85;
      let gx = sdf(x + e, y, z) - sdf(x - e, y, z), gy = sdf(x, y + e, z) - sdf(x, y - e, z), gz = sdf(x, y, z + e) - sdf(x, y, z - e);
      const gl = Math.hypot(gx, gy, gz) || 1; gx /= gl; gy /= gl; gz /= gl;
      const nx = n.getX(i), ny = n.getY(i), nz = n.getZ(i);
      if (nx * gx + ny * gy + nz * gz < -0.2) continue;          // inner side of a thigh facing the other: keep
      const ox = nx + (gx - nx) * w, oy = ny + (gy - ny) * w, oz = nz + (gz - nz) * w, ol = Math.hypot(ox, oy, oz) || 1;
      n.setXYZ(i, ox / ol, oy / ol, oz / ol);
    }
    n.needsUpdate = true;
  };
}

// ------------------------------------------------------------------------------------------------ the body mesh
// quality: { radial (torso), rings } multipliers. Returns { geometry, regions: { name: [start, count] } } ; the index
// buffer is ordered by region so per-region visibility only rebuilds the index list.
export const BODY_QUALITY = { low: 0.7, medium: 1, high: 1.25 };
function ringSpace(stations) {   // stations: [[t, density], ...] -> a mapping that puts more rings where density is high
  return (t) => t;
}
export function buildBody(P, parts, q = 1) {
  const R = (n) => Math.max(6, Math.round(n * q));
  const T = parts.torso, lofts = [];
  const regionOf = [];
  // torso, neck
  const tor = sampleLoft(T, { d0: T.prof.d0, d1: T.prof.d1, rings: R(22), radial: R(22) & ~1, capEnd: true, dSpace: (t) => t });
  lofts.push(tor);
  lofts.push(sampleLoft(parts.neck, { d0: parts.neck.prof.d0, d1: parts.neck.prof.d1, rings: 4, radial: R(14) & ~1 }));
  for (const s of ['L', 'R']) {
    const arm = parts['arm' + s];
    lofts.push(sampleLoft(arm, { d0: arm.prof.d0, d1: arm.prof.d1, rings: R(16), radial: R(12), capStart: true, capPush: 0.0005, seam: Math.PI, dSpace: (t) => t }));
    const hd = parts['hand' + s];
    lofts.push(sampleLoft(hd, { d0: hd.prof.d0, d1: hd.prof.d1, rings: R(9), radial: R(12), capEnd: true, capPush: 0.001, seam: Math.PI }));
    const tb = parts['thumb' + s];
    lofts.push(sampleLoft(tb, { d0: tb.prof.d0, d1: tb.prof.d1, rings: 4, radial: 8, capStart: true, capEnd: true, capPush: 0.001, seam: Math.PI }));
    const lg = parts['leg' + s];
    lofts.push(sampleLoft(lg, { d0: lg.prof.d0, d1: lg.prof.d1, rings: R(18), radial: R(14), capStart: true, capPush: 0.0005, seam: Math.PI }));
    const ft = parts['foot' + s];
    lofts.push(sampleLoft(ft, { d0: ft.prof.d0, d1: ft.prof.d1, rings: R(9), radial: R(12), capStart: true, capEnd: true, capPush: 0.002, seam: -Math.PI / 2 }));
  }
  lofts.forEach((l, i) => { l.part = [T, parts.neck, ...['L', 'R'].flatMap((s) => [parts['arm' + s], parts['hand' + s], parts['thumb' + s], parts['leg' + s], parts['foot' + s]])][i]; });
  const geo = lofsToGeometry(lofts);
  hipNormalSmoother(P, parts)(geo);
  // sort triangles into regions
  const idx = geo.index.array, regions = {}, buckets = {};
  let start = 0;
  for (const l of lofts) {
    const end = l.iEnd;
    for (let t = start; t < end; t += 3) {
      const d = (l.ds[idx[t] - l.vStart] + l.ds[idx[t + 1] - l.vStart] + l.ds[idx[t + 2] - l.vStart]) / 3;
      const r = l.part.regions.find((rr) => d >= rr[1] && d < rr[2]) || l.part.regions[l.part.regions.length - 1];
      (buckets[r[0]] ||= []).push(idx[t], idx[t + 1], idx[t + 2]);
    }
    start = end;
  }
  const all = [];
  for (const [name, list] of Object.entries(buckets)) { regions[name] = [all.length, list.length]; for (const v of list) all.push(v); }
  geo.setIndex(all);
  geo.userData.fullIndex = Uint32Array.from(all);
  geo.userData.regions = regions;
  geo.computeBoundingSphere();
  return geo;
}
// show only the regions not in `hidden` (a Set of region names)
export function setBodyRegions(geo, hidden) {
  const full = geo.userData.fullIndex, regs = geo.userData.regions, out = [];
  for (const [name, [s, c]] of Object.entries(regs)) if (!hidden.has(name)) for (let i = s; i < s + c; i++) out.push(full[i]);
  geo.setIndex(out);
}
export const REGION_NAMES = ['collar', 'chest', 'waist', 'pelvis', 'neck', ...['L', 'R'].flatMap((s) => ['upperArmA', 'upperArmB', 'forearmA', 'forearmB', 'hand', 'thighA', 'thighB', 'shinA', 'shinB', 'foot'].map((r) => r + s))];

// ------------------------------------------------------------------------------------------------ skin material
// A toon material for skin: two soft tones (lit, and a warm rosy shade — never grey), a gentle rim of light. The face
// uses the same shader with the face canvas as its map (face.js).
let skinRamp = null;
function rampTex() {
  if (skinRamp) return skinRamp;
  const N = 32, d = new Uint8Array(N * 4);
  for (let i = 0; i < N; i++) { const t = i / (N - 1); const v = Math.round(255 * sm(0.4, 0.56, t)); d.set([v, v, v, 255], i * 4); }
  skinRamp = new THREE.DataTexture(d, N, 1, THREE.RGBAFormat); skinRamp.minFilter = skinRamp.magFilter = THREE.LinearFilter; skinRamp.needsUpdate = true; return skinRamp;
}
export const SKIN_SHADE_TINT = [0.84, 0.7, 0.72];   // multiplies the skin colour on the shaded side (warm, rosy)
export function toonCharMat({ color = '#ffffff', map = null, shade = SKIN_SHADE_TINT, rim = 0.28, name = 'skin', vertexColors = false, flatFace = 0 } = {}) {
  const m = new THREE.MeshToonMaterial({ color: new THREE.Color(color), map, gradientMap: rampTex(), vertexColors });
  m.name = name;
  m.userData.uShade = { value: new THREE.Vector3(...shade) };
  m.userData.uRim = { value: rim };
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uShade = m.userData.uShade; sh.uniforms.uRimK = m.userData.uRim;
    sh.fragmentShader = 'uniform vec3 uShade;\nuniform float uRimK;\n' + sh.fragmentShader
      .replace('#include <lights_toon_pars_fragment>', `#include <lights_toon_pars_fragment>`)
      .replace('#include <opaque_fragment>', `{ vec3 vd = normalize(vViewPosition); float fr = pow(1.0 - clamp(dot(normal, vd), 0.0, 1.0), 3.0);
  outgoingLight += vec3(1.0, 0.96, 0.9) * fr * uRimK * diffuseColor.rgb; }
#include <opaque_fragment>`);
    // two-tone: the gradient value picks between the warm shade tint and full light
    sh.fragmentShader = sh.fragmentShader.replace('vec3 irradiance = getGradientIrradiance( geometryNormal, directLight.direction ) * directLight.color;',
      'float gTone = getGradientIrradiance( geometryNormal, directLight.direction ).r; vec3 irradiance = mix( uShade, vec3( 1.0 ), gTone ) * directLight.color;');
  };
  m.customProgramCacheKey = () => 'mlskin' + (map ? 'm' : '') + (vertexColors ? 'v' : '');
  return m;
}
