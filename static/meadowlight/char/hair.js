// MEADOWLIGHT — hairstyles (Tutorial Part 7). Anime hair is built the way an anime modeller builds it: a smooth inner
// "cap" that hugs the skull (so the scalp never shows), covered by shaped LOCKS — flattened, tapering, gently curved
// ribbons with a crescent cross-section and pointed tips, layered so the silhouette reads as big, soft, stylish masses.
//
//   * Locks are draped, not placed: each lock starts on the cap and is stepped down under gravity; whenever it would sink
//     into the head (or the body below it) it is pushed back out to its offset. So every style fits every face shape.
//   * Colour is two-tone like anime key art: a darker underside / root, the hair colour, and a light sheen band (the
//     "angel ring") round the crown. An optional tip colour fades in towards the lock tips.
//   * Long locks, ponytails and braids are skinned to spring-bone chains (mold.js HAIR_CHAINS) and swing gently.
//
// Head units (h): y 0 chin .. 1 crown, z 0 on the skull axis, +z the face (see face.js). hairGeometry() returns the
// geometry in CHARACTER space (bind pose), skinned to the shared skeleton.
import * as THREE from 'three';
import { headPoint } from './face.js';
import { B, HAIR_CHAINS } from './mold.js';
import { hexToLin, mixHex, shadeHex, HAIR, CREAM, FLOWER } from '../core/palette.js';

const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
const sm = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const PI = Math.PI, FRONT = PI / 2, BACK = -PI / 2;

export const HAIRSTYLES = ['pixie', 'short', 'spiky', 'sideSwept', 'bob', 'layered', 'curtain', 'wavy', 'curly', 'long', 'longWavy',
  'ponytail', 'lowPonytail', 'twinTails', 'bun', 'twinBuns', 'braid', 'twinBraids'];
export const FRINGES = ['auto', 'blunt', 'side', 'parted', 'wispy', 'none'];
export const HAIR_INFO = {
  pixie: { name: 'Pixie', length: 'short' }, short: { name: 'Neat Short', length: 'short' }, spiky: { name: 'Soft Spikes', length: 'short' },
  sideSwept: { name: 'Side Swept', length: 'short' }, bob: { name: 'Bob', length: 'medium' }, layered: { name: 'Layered', length: 'medium' },
  curtain: { name: 'Curtain Bangs', length: 'medium' }, wavy: { name: 'Wavy', length: 'medium' }, curly: { name: 'Curly', length: 'medium' },
  long: { name: 'Long Straight', length: 'long' }, longWavy: { name: 'Long Wavy', length: 'long' }, ponytail: { name: 'High Ponytail', length: 'long' },
  lowPonytail: { name: 'Low Ponytail', length: 'long' }, twinTails: { name: 'Twin Tails', length: 'long' }, bun: { name: 'Top Bun', length: 'updo' },
  twinBuns: { name: 'Twin Buns', length: 'updo' }, braid: { name: 'Side Braid', length: 'long' }, twinBraids: { name: 'Twin Braids', length: 'long' },
};

// ------------------------------------------------------------------------------------------------ head-space helpers
// distance of the head surface from the skull axis in the direction of p (for collisions)
const _s = new THREE.Vector3();
function headClear(F, p, off) {
  const y = clamp(p.y, 0.0, 0.995);
  const cz = F.cz(y), th = Math.atan2(p.z - cz, p.x);
  headPoint(F, y, th, off, _s);
  const rS = Math.hypot(_s.x, _s.z - cz), rP = Math.hypot(p.x, p.z - cz);
  // above the crown use the crown dome; below the chin there is no head
  if (p.y < -0.02 || rP >= rS) return false;
  if (p.y > 0.995) return false;
  const k = rS / Math.max(1e-6, rP); p.x *= k; p.z = cz + (p.z - cz) * k; return true;
}

// ------------------------------------------------------------------------------------------------ a lock
// A lock: path points (head space), a width profile, thickness, crescent curl, tip shape, chain binding.
class Lock {
  constructor(pts, o) { Object.assign(this, { pts, w: 0.06, t: 0.022, tip: 'point', crescent: 0.35, radial: 6, chain: null, root: 0, shade: 1, hold: 0.45 }, o); }
}
// drape a lock from a root on the cap: gravity pulls it down, the head (and body) push it out.
//   th, y: root angle/height on the head; len: length (head units); off: offset from the skull; sweep: sideways turn
//   (radians of theta per unit length); out: outward push (flare); fwd: initial forward bias (fringe); wave: [amp, freq]
function drape(ctx, { th, y, len, off = 0.06, sweep = 0, out = 0, fwd = 0, wave = null, curl = 0, steps = 12, grav = 1, startDir = null, offGrow = 0, emerge = false, back = 0 }) {
  const F = ctx.F, pts = [];
  // emerging locks start just under the cap surface and rise out of it over their first 0.2 units (no hard root edge)
  const off0 = emerge && ctx.capOff ? Math.min(off, ctx.capOff(y, th) - 0.01) : off;
  const p = headPoint(F, y, th, off0, new THREE.Vector3());
  // the initial direction: down the surface (towards smaller y along the same theta), turned by sweep
  const q = headPoint(F, Math.max(0, y - 0.04), th + sweep * 0.04, off, new THREE.Vector3());
  const dir = startDir ? startDir.clone().normalize() : q.sub(p).normalize();
  if (fwd) dir.z += fwd, dir.normalize();
  const step = len / steps, axisC = new THREE.Vector3();
  pts.push(p.clone());
  let o = off;
  for (let i = 1; i <= steps; i++) {
    const s = i / steps;
    // gravity + sweep + outward flare
    const cz = F.cz(clamp(p.y, 0, 1));
    axisC.set(p.x, 0, p.z - cz); if (axisC.lengthSq() > 1e-8) axisC.normalize();
    dir.y -= 0.18 * grav; dir.addScaledVector(axisC, out * 0.25);
    if (back && p.y < 0.3) { dir.z -= back * 0.12; dir.x *= 1 - back * 0.25; }        // long hair falls behind the shoulders
    if (p.y < 0.05) { dir.x *= 0.8; dir.z *= 0.8; dir.y -= 0.1; }                    // below the chin long hair hangs straight
    if (sweep) { const tang = new THREE.Vector3(-axisC.z, 0, axisC.x); dir.addScaledVector(tang, sweep * 0.12); }
    dir.normalize();
    p.addScaledVector(dir, step);
    o += offGrow * step;
    headClear(F, p, lerp(off0, o, sm(0, 0.22, i * step)));
    if (ctx.collide) ctx.collide(p, 0.035);
    pts.push(p.clone());
  }
  if (wave) applyWave(pts, wave[0], wave[1], wave[2] || 0);
  if (curl) applyCurl(pts, curl);
  return pts;
}
// sideways waves (perpendicular to the path, along the head's tangent), growing towards the tip
function applyWave(pts, amp, freq, phase) {
  const n = pts.length; if (n < 3) return;
  for (let i = 1; i < n; i++) {
    const s = i / (n - 1), T = pts[Math.min(n - 1, i + 1)].clone().sub(pts[i - 1]).normalize();
    const out = new THREE.Vector3(pts[i].x, 0, pts[i].z).normalize(), side = new THREE.Vector3().crossVectors(T, out).normalize();
    const a = amp * sm(0.05, 0.4, s) * Math.sin(s * freq * PI * 2 + phase);
    pts[i].addScaledVector(side, a).addScaledVector(out, Math.abs(a) * 0.3);
  }
}
// curl the last part of a lock towards (+) or away from (-) the head
function applyCurl(pts, k) {
  const n = pts.length, start = Math.floor(n * 0.6);
  for (let i = start; i < n; i++) {
    const s = (i - start) / (n - 1 - start), toAxis = new THREE.Vector3(-pts[i].x, 0, -pts[i].z).normalize();
    pts[i].addScaledVector(toAxis, k * s * s * 0.12); pts[i].y += Math.abs(k) * s * s * 0.03;
  }
}
// sweep a crescent cross-section along a smoothed path -> arrays
function lockMesh(lock, out) {
  const curve = new THREE.CatmullRomCurve3(lock.pts, false, 'centripetal');
  const segs = Math.max(4, Math.min(Math.round(12 * HQ.k), Math.round(curve.getLength() / (0.085 / HQ.k))));
  const P = curve.getSpacedPoints(segs), R = HQ.k < 0.9 ? Math.min(lock.radial, 5) : lock.radial, base = out.pos.length / 3;
  const T = new THREE.Vector3(), N = new THREE.Vector3(), Bn = new THREE.Vector3(), up = new THREE.Vector3();
  let prevN = null;
  for (let i = 0; i <= segs; i++) {
    const s = i / segs;
    T.subVectors(P[Math.min(segs, i + 1)], P[Math.max(0, i - 1)]).normalize();
    // outward: away from the skull axis (and a little from the head centre), perpendicular to the path
    up.set(P[i].x, (P[i].y - 0.55) * 0.6, P[i].z + 0.02);
    if (lock.outDir) up.copy(lock.outDir);
    N.copy(up).addScaledVector(T, -up.dot(T)); if (N.lengthSq() < 1e-6) N.copy(prevN || new THREE.Vector3(0, 0, 1)); N.normalize();
    if (prevN && N.dot(prevN) < 0) N.negate();
    prevN = N.clone();
    Bn.crossVectors(T, N).normalize();
    // width profile: full near the root, a long taper to a point (or a short rounded end for blunt cuts)
    let wk;
    if (lock.tip === 'blunt') wk = s < 0.85 ? 1 : Math.sqrt(Math.max(0, 1 - ((s - 0.85) / 0.15) ** 2)) * 0.8 + 0.2 * (1 - (s - 0.85) / 0.15);
    else if (lock.tip === 'round') wk = Math.sqrt(Math.max(0, 1 - Math.max(0, (s - 0.6) / 0.4) ** 2));
    else { const h = lock.hold; wk = s < 0.1 ? lerp(0.8, 1, s / 0.1) : s < h ? 1 : Math.pow(Math.max(0, 1 - (s - h) / (1 - h)), 0.85); }
    if (lock.bulge) wk *= 1 + lock.bulge * Math.sin(Math.min(1, s * 1.2) * PI);
    if (lock.spread) wk *= 1 + lock.spread * Math.min(1, s * 1.5);
    const w = lock.w * Math.max(0.02, wk), t = lock.t * Math.max(0.15, s < 0.9 ? 1 - s * 0.5 : (1 - s) * 5.5);
    const ring = i === segs && lock.tip !== 'blunt' ? 0 : 1;
    for (let k = 0; k < R; k++) {
      const a = (k / R) * PI * 2, ca = Math.cos(a), sa = Math.sin(a);
      // crescent: the edges bend in towards the head
      const bx = ca * w, nz = sa * t - lock.crescent * w * ca * ca * 0.5;
      const v = P[i].clone().addScaledVector(Bn, bx * ring + (1 - ring) * 0).addScaledVector(N, nz * ring);
      out.pos.push(v.x, v.y, v.z);
      out.s.push(s); out.lock.push(lock.id); out.side.push(sa);
      out.y.push(P[i].y);
    }
  }
  for (let i = 0; i < segs; i++) for (let k = 0; k < R; k++) {
    const a = base + i * R + k, b = base + i * R + ((k + 1) % R), c = a + R, d = b + R;
    out.idx.push(a, c, b, b, c, d);
  }
  // close the root with a small fan (it sits inside the cap anyway)
  const c0 = out.pos.length / 3; out.pos.push(P[0].x, P[0].y, P[0].z); out.s.push(0); out.lock.push(lock.id); out.side.push(0); out.y.push(P[0].y);
  for (let k = 0; k < R; k++) out.idx.push(base + ((k + 1) % R), base + k, c0);
  // blunt tips get a cap too
  if (lock.tip === 'blunt') { const e = out.pos.length / 3, last = base + segs * R; out.pos.push(P[segs].x, P[segs].y, P[segs].z); out.s.push(1); out.lock.push(lock.id); out.side.push(0); out.y.push(P[segs].y); for (let k = 0; k < R; k++) out.idx.push(last + ((k + 1) % R), last + k, e); }
  return segs;
}

// ------------------------------------------------------------------------------------------------ the cap
// The cap covers the skull above a hairline. hl: { f: front y, s: side y, b: back y } ; vol: thickness
function capMesh(F, hl, vol, out, id = -1) {
  const R = HQ.k > 1 ? 28 : HQ.k < 0.9 ? 20 : 24, N = HQ.k < 0.9 ? 7 : 9, base = out.pos.length / 3, v = new THREE.Vector3();
  const hairline = (th) => {
    const s = Math.sin(th), c = Math.abs(Math.cos(th));
    return s >= 0 ? lerp(hl.s, hl.f, Math.pow(s, 1.5)) : lerp(hl.s, hl.b, Math.pow(-s, 0.8));
  };
  for (let i = 0; i <= N; i++) for (let j = 0; j < R; j++) {
    const th = BACK + (j / R) * PI * 2, y0 = hairline(th), t = i / N, y = lerp(y0, 1.0, 1 - Math.pow(1 - t, 1.6));
    const off = vol.base * sm(0, 0.25, t) + 0.006 + vol.top * sm(0.55, 1, y) + (Math.sin(th) < 0 ? vol.back * sm(0.2, 0.7, y) * (-Math.sin(th)) : 0);
    headPoint(F, Math.min(0.999, y), th, off, v);
    out.pos.push(v.x, v.y, v.z); out.s.push(0); out.lock.push(id); out.side.push(1); out.y.push(v.y);
  }
  // pole
  const pole = out.pos.length / 3; let ay = 0, ax = 0, az = 0; for (let j = 0; j < R; j++) { const q = (base + N * R + j) * 3; ax += out.pos[q]; ay += out.pos[q + 1]; az += out.pos[q + 2]; } const topY = ay / R + 0.004;
  out.pos.push(ax / R, topY, az / R); out.s.push(0); out.lock.push(id); out.side.push(1); out.y.push(topY);
  for (let i = 0; i < N; i++) for (let j = 0; j < R; j++) {
    const a = base + i * R + j, b = base + i * R + ((j + 1) % R), c = a + R, d = b + R;
    out.idx.push(a, c, b, b, c, d);
  }
  for (let j = 0; j < R; j++) out.idx.push(base + N * R + ((j + 1) % R), base + N * R + j, pole);
  return { hairline, topY };
}

// ------------------------------------------------------------------------------------------------ styles
// Each style returns { hl (hairline), vol, locks: [Lock], chains: { chainName: [points in head space] } }
function fringeLocks(ctx, kind, o = {}) {
  const L = [], base = o.y ?? 0.8, tipY = o.tipY ?? 0.5, n = o.n ?? 7, spread = o.spread ?? 1.05;
  const add = (th, yTip, ox = {}) => {
    const len = (base - yTip) * 1.25 + 0.05;
    const pts = drape(ctx, { th, y: base, len, off: 0.045, fwd: 0.35, steps: 8, sweep: ox.sweep || 0, grav: 1.2 });
    L.push(new Lock(pts, { w: ox.w ?? 0.075, t: 0.02, tip: ox.tip || 'point', crescent: 0.45, radial: 6, ...ox }));
  };
  if (kind === 'none') return L;
  for (let i = 0; i < n; i++) {
    const u = n === 1 ? 0.5 : i / (n - 1), th = FRONT + (u - 0.5) * spread;
    if (kind === 'blunt') add(th, tipY + 0.02, { tip: 'blunt', w: 0.085, sweep: (u - 0.5) * -0.2 });
    else if (kind === 'side') add(FRONT + (u - 0.5) * spread * 0.9 + 0.15, tipY + 0.06 - u * 0.1, { sweep: 1.6, w: 0.08 });
    else if (kind === 'parted') add(th + (u < 0.5 ? -0.12 : 0.12), tipY + 0.02 + Math.abs(u - 0.5) * 0.02 - 0.06 * (0.5 - Math.abs(u - 0.5)) * 0, { sweep: (u < 0.5 ? -1 : 1) * 1.4, w: 0.07 });
    else if (kind === 'wispy') add(th, tipY - 0.01 + ((i * 37) % 5) * 0.012, { w: 0.045, sweep: (u - 0.5) * 0.6 });
    else add(th, tipY + ((i * 53) % 3) * 0.02 - 0.015, { sweep: (u - 0.5) * 0.9, w: 0.075 });     // default: soft pointed bangs
  }
  return L;
}
function sideLocks(ctx, yTip, o = {}) {
  const L = [];
  for (const sx of [1, -1]) {
    const n = o.n ?? 2;
    for (let i = 0; i < n; i++) {
      const th = sx > 0 ? FRONT - 0.95 - i * 0.28 : FRONT + 0.95 + i * 0.28;
      const len = (0.7 - yTip) * 1.05 + (o.extra || 0);
      const pts = drape(ctx, { th, y: 0.74, len: len + 0.08, off: 0.05, steps: 12, out: o.out ?? 0.15, wave: o.wave, curl: o.curl || 0, emerge: true });
      L.push(new Lock(pts, { w: o.w ?? 0.08, t: 0.024, crescent: 0.4, chain: o.chain ? (sx > 0 ? 'sideL' : 'sideR') : null, tip: o.tip || 'point', hold: o.hold ?? 0.45, spread: o.spread ?? 0 }));
    }
  }
  return L;
}
// a fan of locks round the back/sides, from angle a0 to a1 (theta), root height y, falling to yTip
function backFan(ctx, a0, a1, n, y, yTip, o = {}) {
  const L = [];
  for (let i = 0; i < n; i++) {
    const u = n === 1 ? 0.5 : i / (n - 1), th = lerp(a0, a1, u);
    const len = (y - yTip) * (o.lenK ?? 1.1) * (1 + (((i * 31) % 7) / 7 - 0.5) * (o.jitter ?? 0.12));
    const wave = o.wave ? [o.wave[0], o.wave[1], i * 1.7] : null;
    const pts = drape(ctx, { th, y: y + 0.1, len: len + 0.12, off: o.off ?? 0.06, out: o.out ?? 0.12, steps: o.steps ?? 12, wave, curl: o.curl || 0, sweep: o.sweep ? o.sweep * (u - 0.5) : 0, offGrow: o.offGrow || 0, emerge: true, back: o.back ? o.back * Math.abs(Math.cos(th)) : 0 });
    const s = Math.sin(th), c = Math.cos(th);
    const chain = o.chain === 'auto' ? (s < -0.5 ? 'back' : c > 0 ? 'sideL' : 'sideR') : o.chain || null;
    L.push(new Lock(pts, { w: o.w ?? 0.1, t: o.t ?? 0.026, crescent: 0.4, chain, tip: o.tip || 'point', radial: o.radial ?? 6, hold: o.hold ?? 0.45, spread: o.spread ?? 0 }));
  }
  return L;
}
// short tufts that sit on the crown and sides (spiky / layered tops)
function crownTufts(ctx, n, o = {}) {
  const L = [];
  for (let i = 0; i < n; i++) {
    const u = i / n, th = BACK + u * PI * 2 + (o.twist || 0), y = o.y ?? 0.86;
    if (Math.sin(th) > 0.55 && !o.front) continue;
    const pts = drape(ctx, { th, y: y + 0.06, len: (o.len ?? 0.3) + 0.06, off: o.off ?? 0.075, out: o.out ?? 0.5, steps: 6, grav: o.grav ?? 0.6, sweep: o.sweep || 0, emerge: true });
    L.push(new Lock(pts, { w: o.w ?? 0.11, t: 0.03, crescent: 0.35, tip: 'point', radial: 6 }));
  }
  return L;
}
// soft short locks along the nape hairline (updos: the hair is pulled up, only the hairline shows)
function napeFringe(ctx) { return backFan(ctx, -PI * 0.96, -0.04, 10, 0.3, 0.1, { w: 0.1, out: -0.06, off: 0.03, lenK: 1.0, hold: 0.4 }); }
// a gathered tail (ponytail / twin tail): locks start at the tie and fall along a chain path
function tail(ctx, at, dir, len, o = {}) {
  const L = [], n = o.n ?? 6, chainPts = [];
  const tie = at.clone(), d = dir.clone().normalize();
  // the chain: from the tie, out along dir, then falling under gravity
  const P = [tie.clone()], step = len / 10, cur = tie.clone(), v = d.clone();
  for (let i = 0; i < 10; i++) { v.y -= o.grav ?? 0.16; v.normalize(); cur.addScaledVector(v, step); if (ctx.collide) ctx.collide(cur, 0.06); P.push(cur.clone()); }
  for (let i = 0; i < n; i++) {
    const a = (i / n) * PI * 2, r = (o.r ?? 0.06), spreadK = o.spread ?? 1;
    const off = new THREE.Vector3(Math.cos(a) * r, 0, Math.sin(a) * r * 0.7);
    const pts = P.map((p, k) => { const s = k / (P.length - 1); return p.clone().addScaledVector(off, (0.5 + 1.2 * Math.sin(Math.min(1, s * 1.6) * PI * 0.9)) * spreadK * (1 - s * 0.4)); });
    if (o.wave) applyWave(pts, o.wave[0], o.wave[1], i);
    L.push(new Lock(pts, { w: (o.w ?? 0.09), t: 0.035, crescent: 0.3, chain: o.chain, tip: 'point', bulge: 0.45, hold: 0.35, outDir: null }));
  }
  return { locks: L, chain: P };
}
// a braid: alternating plump segments along a path, a tie and a small tuft
function braid(ctx, P, o = {}) {
  const L = [], segs = o.segs ?? 7, curve = new THREE.CatmullRomCurve3(P), w = o.w ?? 0.075;
  for (let i = 0; i < segs; i++) {
    const s0 = i / segs, s1 = (i + 1.25) / segs, side = i % 2 ? 1 : -1;
    const a = curve.getPoint(Math.min(1, s0)), b = curve.getPoint(Math.min(1, s1)), m = a.clone().lerp(b, 0.5);
    const T = b.clone().sub(a).normalize(), out = new THREE.Vector3(m.x, 0, m.z).normalize(), sideV = new THREE.Vector3().crossVectors(T, out).normalize();
    const k = 1 - s0 * 0.35;
    const pts = [a.clone().addScaledVector(sideV, side * w * 0.45 * k), m.clone().addScaledVector(sideV, side * w * 0.2 * k), b.clone().addScaledVector(sideV, -side * w * 0.3 * k)];
    L.push(new Lock(pts, { w: w * 0.75 * k, t: w * 0.42 * k, crescent: 0.1, chain: o.chain, tip: 'round', radial: 6 }));
  }
  // the tuft below the tie
  const end = curve.getPoint(1), dir = curve.getTangent(1);
  for (let i = 0; i < 3; i++) {
    const pts = [end.clone(), end.clone().addScaledVector(dir, 0.07).add(new THREE.Vector3((i - 1) * 0.02, 0, 0)), end.clone().addScaledVector(dir, 0.15).add(new THREE.Vector3((i - 1) * 0.04, -0.02, 0))];
    L.push(new Lock(pts, { w: w * 0.4, t: w * 0.2, crescent: 0.2, chain: o.chain, tip: 'point', radial: 5 }));
  }
  return L;
}
function tieBand(ctx, at, dir, r, id) {
  const pts = []; const d = dir.clone().normalize(), a = new THREE.Vector3(0, 1, 0).cross(d).normalize(); if (a.lengthSq() < 0.1) a.set(1, 0, 0); const b = new THREE.Vector3().crossVectors(d, a).normalize();
  for (let i = 0; i <= 8; i++) { const t = (i / 8) * PI * 2; pts.push(at.clone().addScaledVector(a, Math.cos(t) * r).addScaledVector(b, Math.sin(t) * r)); }
  return new Lock(pts, { w: r * 0.45, t: r * 0.32, crescent: 0, tip: 'round', radial: 6, isTie: true, outDir: d });
}
function bunBlob(ctx, at, r, o = {}) {
  // a bun: a few coiled locks wound round a centre
  const L = [];
  for (let k = 0; k < 4; k++) {
    const pts = [], rr = r * (1 - k * 0.18), y = at.y + r * (0.45 - k * 0.3);
    for (let i = 0; i <= 10; i++) { const t = (i / 10) * PI * 1.7 + k * 1.3; pts.push(new THREE.Vector3(at.x + Math.cos(t) * rr * 0.75, y + Math.sin(t * 0.5) * r * 0.12, at.z + Math.sin(t) * rr * 0.75)); }
    L.push(new Lock(pts, { w: r * 0.62, t: r * 0.5, crescent: 0.1, tip: 'round', radial: 6, outDir: null, chain: o.chain, hold: 0.7 }));
  }
  return L;
}

const V = (x, y, z) => new THREE.Vector3(x, y, z);
export const CAP = {   // hairline + cap volume per style (head units)
  pixie: [{ f: 0.74, s: 0.5, b: 0.16 }, { base: 0.03, top: 0.035, back: 0.02 }], short: [{ f: 0.75, s: 0.52, b: 0.16 }, { base: 0.034, top: 0.045, back: 0.025 }],
  spiky: [{ f: 0.75, s: 0.52, b: 0.16 }, { base: 0.045, top: 0.05, back: 0.03 }], sideSwept: [{ f: 0.75, s: 0.52, b: 0.16 }, { base: 0.036, top: 0.045, back: 0.025 }],
  bob: [{ f: 0.74, s: 0.52, b: 0.16 }, { base: 0.042, top: 0.035, back: 0.045 }], layered: [{ f: 0.74, s: 0.52, b: 0.14 }, { base: 0.042, top: 0.04, back: 0.045 }],
  curtain: [{ f: 0.74, s: 0.52, b: 0.14 }, { base: 0.042, top: 0.035, back: 0.045 }], wavy: [{ f: 0.74, s: 0.52, b: 0.14 }, { base: 0.048, top: 0.04, back: 0.055 }],
  curly: [{ f: 0.74, s: 0.52, b: 0.14 }, { base: 0.08, top: 0.075, back: 0.08 }], long: [{ f: 0.74, s: 0.52, b: 0.14 }, { base: 0.045, top: 0.035, back: 0.055 }],
  longWavy: [{ f: 0.74, s: 0.52, b: 0.14 }, { base: 0.045, top: 0.035, back: 0.055 }], ponytail: [{ f: 0.74, s: 0.52, b: 0.16 }, { base: 0.03, top: 0.02, back: 0.025 }],
  lowPonytail: [{ f: 0.74, s: 0.52, b: 0.16 }, { base: 0.03, top: 0.02, back: 0.025 }], twinTails: [{ f: 0.74, s: 0.52, b: 0.16 }, { base: 0.032, top: 0.025, back: 0.025 }],
  bun: [{ f: 0.74, s: 0.52, b: 0.16 }, { base: 0.03, top: 0.02, back: 0.02 }], twinBuns: [{ f: 0.74, s: 0.52, b: 0.16 }, { base: 0.03, top: 0.02, back: 0.02 }],
  braid: [{ f: 0.74, s: 0.52, b: 0.16 }, { base: 0.032, top: 0.025, back: 0.03 }], twinBraids: [{ f: 0.74, s: 0.52, b: 0.16 }, { base: 0.032, top: 0.025, back: 0.03 }],
};
export function capOffset(hl, vol) {
  const hairline = (th) => { const s = Math.sin(th); return s >= 0 ? lerp(hl.s, hl.f, Math.pow(s, 1.5)) : lerp(hl.s, hl.b, Math.pow(-s, 0.8)); };
  return (y, th) => { const y0 = hairline(th), t = clamp((y - y0) / Math.max(1e-3, 1 - y0)); const tt = 1 - Math.pow(1 - t, 1 / 1.6);
    return vol.base * sm(0, 0.25, tt) + 0.006 + vol.top * sm(0.55, 1, y) + (Math.sin(th) < 0 ? vol.back * sm(0.2, 0.7, y) * (-Math.sin(th)) : 0); };
}
export function styleDef(style, ctx, fringe = 'auto') {
  const F = ctx.F, fr = (def) => (fringe && fringe !== 'auto' ? fringe : def);
  if (!CAP[style]) style = 'short';
  let locks = [], chains = {}, hl = CAP[style][0], vol = CAP[style][1], ties = [];
  ctx.capOff = capOffset(hl, vol);
  switch (style) {
    case 'pixie':
      locks = [...fringeLocks(ctx, fr('side'), { tipY: 0.56, n: 6 }), ...crownTufts(ctx, 9, { len: 0.24, out: 0.25, y: 0.84, w: 0.13 }),
        ...backFan(ctx, -PI * 1.02, 0.1, 11, 0.62, 0.14, { w: 0.12, out: -0.05, off: 0.035, lenK: 1.05, hold: 0.5 })];
      break;
    case 'short':
      locks = [...fringeLocks(ctx, fr('auto'), { tipY: 0.58, n: 6, spread: 1.15 }), ...crownTufts(ctx, 10, { len: 0.24, out: 0.3, y: 0.86, w: 0.14 }),
        ...backFan(ctx, -PI * 1.02, 0.1, 11, 0.64, 0.15, { w: 0.13, out: -0.04, off: 0.04, lenK: 1.05, hold: 0.5 })];
      break;
    case 'spiky':
      locks = [...fringeLocks(ctx, fr('auto'), { tipY: 0.52, n: 7, spread: 1.25 }), ...crownTufts(ctx, 10, { len: 0.32, out: 0.8, grav: 0.35, y: 0.9, w: 0.14 }),
        ...crownTufts(ctx, 8, { len: 0.26, out: 0.6, grav: 0.5, y: 0.74, w: 0.13, twist: 0.35 }),
        ...backFan(ctx, -PI * 1.02, 0.1, 10, 0.6, 0.14, { w: 0.13, out: 0.05, off: 0.05, hold: 0.4 })];
      break;
    case 'sideSwept':
      locks = [...fringeLocks(ctx, fr('side'), { tipY: 0.48, n: 7, spread: 1.2 }), ...crownTufts(ctx, 8, { len: 0.26, out: 0.3, y: 0.86, w: 0.14, sweep: 0.8 }),
        ...sideLocks(ctx, 0.36, { n: 1, w: 0.075 }), ...backFan(ctx, -PI * 1.02, 0.1, 11, 0.64, 0.14, { w: 0.13, out: -0.03, off: 0.045, hold: 0.5 })];
      break;
    case 'bob':
      locks = [...fringeLocks(ctx, fr('blunt'), { tipY: 0.53, n: 7, spread: 1.15 }), ...sideLocks(ctx, 0.12, { n: 2, w: 0.11, out: 0.2, chain: true, curl: 0.35, hold: 0.65 }),
        ...backFan(ctx, -PI * 1.0, 0.0, 13, 0.74, 0.08, { w: 0.13, out: 0.22, off: 0.05, curl: 0.4, chain: 'auto', jitter: 0.04, hold: 0.65 })];
      chains = { sideL: [V(0.32, 0.45, 0.12), V(0.36, 0.15, 0.1)], sideR: [V(-0.32, 0.45, 0.12), V(-0.36, 0.15, 0.1)], back: [V(0, 0.4, -0.45), V(0, 0.2, -0.5), V(0, 0.05, -0.5)] };
      break;
    case 'layered':
      locks = [...fringeLocks(ctx, fr('auto'), { tipY: 0.5, n: 7 }), ...sideLocks(ctx, -0.1, { n: 2, w: 0.1, out: 0.18, chain: true, curl: -0.25, hold: 0.55 }),
        ...backFan(ctx, -PI * 1.0, 0.0, 13, 0.72, -0.2, { w: 0.13, out: 0.16, off: 0.05, curl: -0.3, chain: 'auto', hold: 0.55, spread: 0.15, back: 0.8 }),
        ...backFan(ctx, -PI * 0.9, -0.1, 9, 0.86, 0.22, { w: 0.13, out: 0.22, off: 0.07, curl: -0.2, hold: 0.5 })];
      chains = { sideL: [V(0.3, 0.42, 0.12), V(0.38, 0.0, 0.12)], sideR: [V(-0.3, 0.42, 0.12), V(-0.38, 0.0, 0.12)], back: [V(0, 0.35, -0.45), V(0, 0.1, -0.5), V(0, -0.1, -0.48)] };
      break;
    case 'curtain':
      locks = [...fringeLocks(ctx, fr('parted'), { tipY: 0.4, n: 6, spread: 1.1 }), ...sideLocks(ctx, -0.3, { n: 2, w: 0.1, out: 0.12, chain: true, hold: 0.6 }),
        ...backFan(ctx, -PI * 1.0, 0.0, 13, 0.74, -0.38, { w: 0.13, out: 0.1, off: 0.05, chain: 'auto', hold: 0.6, spread: 0.2, back: 0.8 })];
      chains = { sideL: [V(0.3, 0.42, 0.12), V(0.38, -0.05, 0.14)], sideR: [V(-0.3, 0.42, 0.12), V(-0.38, -0.05, 0.14)], back: [V(0, 0.35, -0.45), V(0, 0.05, -0.5), V(0, -0.25, -0.5)] };
      break;
    case 'wavy':
      locks = [...fringeLocks(ctx, fr('auto'), { tipY: 0.5, n: 7 }), ...sideLocks(ctx, -0.22, { n: 2, w: 0.11, out: 0.25, wave: [0.035, 1.4], chain: true, hold: 0.55, spread: 0.2 }),
        ...backFan(ctx, -PI * 1.0, 0.0, 13, 0.72, -0.3, { w: 0.14, out: 0.25, off: 0.055, wave: [0.04, 1.4], chain: 'auto', hold: 0.55, spread: 0.25, back: 0.8 })];
      chains = { sideL: [V(0.32, 0.42, 0.12), V(0.42, 0.0, 0.12)], sideR: [V(-0.32, 0.42, 0.12), V(-0.42, 0.0, 0.12)], back: [V(0, 0.35, -0.47), V(0, 0.05, -0.52), V(0, -0.2, -0.5)] };
      break;
    case 'curly': {
      // big soft curls: short wide locks with rounded, inward-curling ends, in two layers, lots of volume
      const curlL = (l) => { l.tip = 'round'; l.hold = 0.3; l.bulge = 0.35; return l; };
      locks = [...fringeLocks(ctx, fr('wispy'), { tipY: 0.56, n: 7 }).map((l) => { applyWave(l.pts, 0.02, 1.2, 0); l.w = 0.07; return l; }),
        ...sideLocks(ctx, 0.05, { n: 3, w: 0.1, out: 0.5, wave: [0.04, 1.3], chain: true, curl: 0.6 }).map(curlL),
        ...backFan(ctx, -PI * 1.0, 0.0, 12, 0.82, 0.0, { w: 0.12, out: 0.5, off: 0.08, wave: [0.045, 1.3], curl: 0.7, chain: 'auto', jitter: 0.25 }).map(curlL),
        ...backFan(ctx, -PI * 0.95, -0.05, 10, 0.95, 0.42, { w: 0.13, out: 0.7, off: 0.1, curl: 0.6, jitter: 0.3 }).map(curlL),
        ...crownTufts(ctx, 8, { len: 0.2, out: 0.7, y: 0.9, w: 0.13, off: 0.11, front: true }).map(curlL)];
      chains = { sideL: [V(0.36, 0.42, 0.1), V(0.48, 0.1, 0.1)], sideR: [V(-0.36, 0.42, 0.1), V(-0.48, 0.1, 0.1)], back: [V(0, 0.4, -0.5), V(0, 0.2, -0.58), V(0, 0.05, -0.56)] };
      break;
    }
    case 'long': case 'longWavy': {
      const wv = style === 'longWavy' ? [0.05, 1.8] : null;
      locks = [...fringeLocks(ctx, fr('auto'), { tipY: 0.48, n: 7 }), ...sideLocks(ctx, -1.0, { n: 2, w: 0.11, out: -0.06, wave: wv, chain: true, extra: 0.1, hold: 0.7, spread: 0.1 }),
        ...backFan(ctx, -PI * 1.0, 0.0, 13, 0.76, -1.45, { w: 0.14, out: 0.0, off: 0.05, wave: wv, chain: 'auto', steps: 16, jitter: 0.05, hold: 0.72, spread: 0.3, back: 1.0 }),
        ...backFan(ctx, -PI * 0.85, -PI * 0.15, 7, 0.9, -1.1, { w: 0.16, out: 0.08, off: 0.075, wave: wv, chain: 'back', steps: 16, jitter: 0.08, hold: 0.7, spread: 0.2 })];
      chains = { sideL: [V(0.34, 0.4, 0.14), V(0.44, -0.3, 0.3)], sideR: [V(-0.34, 0.4, 0.14), V(-0.44, -0.3, 0.3)], back: [V(0, 0.3, -0.48), V(0, -0.3, -0.52), V(0, -0.9, -0.48)] };
      break;
    }
    case 'ponytail': case 'lowPonytail': {
      const high = style === 'ponytail';
      const at = high ? V(0, 0.9, -0.36) : V(0, 0.36, -0.47), dir = high ? V(0, 0.15, -1) : V(0, -0.8, -1);
      const t = tail(ctx, at, dir, high ? 1.15 : 1.0, { n: 8, r: 0.055, chain: 'tailC', w: 0.1, grav: 0.22 });
      locks = [...fringeLocks(ctx, fr('auto'), { tipY: 0.5, n: 7 }), ...sideLocks(ctx, 0.12, { n: 1, w: 0.07 }), ...t.locks,
        ...napeFringe(ctx)];
      ties.push([at, dir, 0.06]);
      chains = { tailC: [t.chain[1], t.chain[4], t.chain[7]] };
      break;
    }
    case 'twinTails': {
      locks = [...fringeLocks(ctx, fr('auto'), { tipY: 0.5, n: 7 }), ...sideLocks(ctx, 0.15, { n: 1, w: 0.07 }),
        ...napeFringe(ctx)];
      for (const sx of [1, -1]) {
        const at = V(sx * 0.36, 0.74, -0.2), dir = V(sx * 0.7, 0.0, -0.4);
        const t = tail(ctx, at, dir, 1.15, { n: 7, r: 0.05, chain: sx > 0 ? 'tailL' : 'tailR', w: 0.095, grav: 0.3 });
        locks.push(...t.locks); ties.push([at, dir, 0.05]);
        chains[sx > 0 ? 'tailL' : 'tailR'] = [t.chain[1], t.chain[4], t.chain[7]];
      }
      break;
    }
    case 'bun': case 'twinBuns': {
      locks = [...fringeLocks(ctx, fr('auto'), { tipY: 0.52, n: 7 }), ...sideLocks(ctx, 0.2, { n: 1, w: 0.065 }),
        ...napeFringe(ctx)];
      const spots = style === 'bun' ? [V(0, 1.02, -0.18)] : [V(0.3, 0.95, -0.12), V(-0.3, 0.95, -0.12)];
      for (const at of spots) locks.push(...bunBlob(ctx, at, style === 'bun' ? 0.25 : 0.18));
      break;
    }
    case 'braid': case 'twinBraids': {
      locks = [...fringeLocks(ctx, fr('auto'), { tipY: 0.5, n: 7 }), ...napeFringe(ctx)];
      const sides = style === 'braid' ? [1] : [1, -1];
      for (const sx of sides) {
        const a = V(sx * 0.34, 0.3, -0.12), P = [a, V(sx * 0.42, 0.0, 0.02), V(sx * 0.44, -0.35, 0.16), V(sx * 0.42, -0.75, 0.24)];
        if (ctx.collide) for (const p of P) ctx.collide(p, 0.07);
        const ch = style === 'braid' ? 'tailC' : sx > 0 ? 'tailL' : 'tailR';
        locks.push(...braid(ctx, P, { chain: ch, w: 0.12, segs: 9 }));
        locks.push(...sideLocks(ctx, 0.25, { n: 1, w: 0.065 }).filter((l) => Math.sign(l.pts[0].x) === sx));
        ties.push([P[3], P[3].clone().sub(P[2]), 0.04]);
        chains[ch] = [P[1], P[2], P[3]];
        // the hair gathered into the braid from the back of the head
        locks.push(...backFan(ctx, sx > 0 ? -0.55 : -PI + 0.55, sx > 0 ? -0.05 : -PI + 0.05, 3, 0.6, 0.25, { w: 0.12, out: 0.05, off: 0.045, sweep: sx * 1.5 }));
      }
      break;
    }
    default: return styleDef('short', ctx, fringe);
  }
  return { hl, vol, locks, chains, ties };
}

// ------------------------------------------------------------------------------------------------ build
// buildHair({ style, fringe }, F, { hu, pivot, headRest (Matrix4: head bone rest matrix in character space), color,
// tip, collide(p, r) (head-space body collision) }) -> { geometry (skinned, character space), chainRest: { bone: [x,y,z] local },
// hatFit: { top (head units), radius }, info }
const HQ = { k: 1 };   // mesh density for the current build (quality)
export function buildHair(hair = {}, F, o) {
  HQ.k = o.quality === 'high' ? 1.15 : o.quality === 'low' ? 0.75 : 1;
  const style = HAIRSTYLES.includes(hair.style) ? hair.style : 'bob';
  const ctx = { F, collide: o.collide };
  const def = styleDef(style, ctx, hair.fringe || 'auto');
  const out = { pos: [], idx: [], s: [], lock: [], side: [], y: [] };
  const cap = capMesh(F, def.hl, def.vol, out, -1);
  def.locks.forEach((l, i) => { l.id = i; lockMesh(l, out); });
  def.ties.forEach(([at, dir, r], i) => { const t = tieBand(ctx, at, dir, r); t.id = 1000 + i; lockMesh(t, out); });
  // ---- colours: two-tone anime shading + sheen band + optional tip colour (all linear for the vertex colour)
  const base = o.color || HAIR[2], dark = shadeHex(base, 0.62), light = mixHex(base, CREAM, 0.38), tipC = o.tip || null, tie = o.tieColor || FLOWER.rose[0];
  const n = out.pos.length / 3, col = new Float32Array(n * 3);
  const geo0 = new THREE.BufferGeometry(); geo0.setAttribute('position', new THREE.Float32BufferAttribute(out.pos, 3)); geo0.setIndex(out.idx); geo0.computeVertexNormals();
  const nm = geo0.attributes.normal;
  const cB = hexToLin(base), cD = hexToLin(dark), cL = hexToLin(light), cT = tipC ? hexToLin(tipC) : null, cTie = hexToLin(tie);
  for (let i = 0; i < n; i++) {
    const x = out.pos[i * 3], y = out.pos[i * 3 + 1], z = out.pos[i * 3 + 2], ny = nm.getY(i), s = out.s[i], lk = out.lock[i];
    if (lk >= 1000) { col.set(cTie, i * 3); continue; }
    // underside and roots darker; the side facing the head (inner side of the crescent) darker
    let dk = clamp(0.5 - ny * 0.9) * 0.55 + (out.side[i] < -0.3 ? 0.35 : 0) + (lk === -1 ? 0.15 * (1 - sm(0.6, 0.85, y)) : 0) + sm(0.3, -0.6, y) * 0.0;
    dk = clamp(dk, 0, 0.85);
    let c = [lerp(cB[0], cD[0], dk), lerp(cB[1], cD[1], dk), lerp(cB[2], cD[2], dk)];
    // sheen band round the crown (angel ring): on outward-facing hair between y 0.7 and 0.82
    const band = sm(0.68, 0.73, y) * (1 - sm(0.79, 0.84, y)) * clamp(0.3 + ny * 1.2) * (out.side[i] > -0.2 ? 1 : 0);
    if (band > 0) c = [lerp(c[0], cL[0], band * 0.75), lerp(c[1], cL[1], band * 0.75), lerp(c[2], cL[2], band * 0.75)];
    if (cT && lk >= 0) { const t = sm(0.45, 1.0, s); c = [lerp(c[0], cT[0], t), lerp(c[1], cT[1], t), lerp(c[2], cT[2], t)]; }
    col.set(c, i * 3);
  }
  // ---- chains: rest positions of the chain bones (head space -> head bone local, metres)
  const toBone = (p) => [(p.x - o.pivot[0]) * o.hu, (p.y - o.pivot[1]) * o.hu, (p.z - o.pivot[2]) * o.hu];
  const chainRest = {}, used = {};
  for (const [name, bones] of Object.entries(HAIR_CHAINS)) {
    const pts = def.chains[name];
    if (!pts) { bones.forEach((b, i) => { chainRest[b] = i === 0 ? [0, o.hu * 0.4, 0] : [0, 0, 0]; }); continue; }
    used[name] = pts;
    // bone 1 is a child of the head: absolute; later bones are children of the previous: relative
    bones.forEach((b, i) => {
      const p = pts[Math.min(i, pts.length - 1)];
      if (i === 0) chainRest[b] = toBone(p);
      else { const q = pts[Math.min(i - 1, pts.length - 1)]; chainRest[b] = [(p.x - q.x) * o.hu, (p.y - q.y) * o.hu, (p.z - q.z) * o.hu]; }
    });
  }
  // ---- skin weights: head, blended down each lock's chain by distance along the chain
  const skI = new Uint16Array(n * 4), skW = new Float32Array(n * 4);
  const lockChain = def.locks.map((l) => l.chain);
  for (let i = 0; i < n; i++) {
    const lk = out.lock[i];
    const ch = lk >= 0 && lk < 1000 ? lockChain[lk] : null;
    skI[i * 4] = B.head; skW[i * 4] = 1;
    if (!ch || !used[ch]) continue;
    const pts = used[ch], bones = HAIR_CHAINS[ch];
    const p = new THREE.Vector3(out.pos[i * 3], out.pos[i * 3 + 1], out.pos[i * 3 + 2]);
    // parameter along the chain polyline (with an extension beyond the last point)
    let best = 1e9, u = 0;
    const ext = pts.length > 1 ? pts[pts.length - 1].clone().multiplyScalar(2).sub(pts[pts.length - 2]) : pts[0].clone().add(new THREE.Vector3(0, -0.4, 0));
    const poly = [...pts, ext];
    for (let k = 0; k < poly.length - 1; k++) {
      const a = poly[k], b = poly[k + 1], ab = b.clone().sub(a), t = clamp(p.clone().sub(a).dot(ab) / Math.max(1e-6, ab.lengthSq()), k === 0 ? -1 : 0, 1);
      const d = a.clone().addScaledVector(ab, t).distanceTo(p);
      if (d < best) { best = d; u = k + t; }
    }
    // u < 0: above the first chain bone -> head ; u in [k, k+1): bone k (blending to k+1 near the joint)
    const W = new Map(); const add = (b, w) => W.set(b, (W.get(b) || 0) + w);
    if (u < 0) { const t = sm(-0.6, 0, u); add(B.head, 1 - t); add(B[bones[0]], t); }
    else {
      const k = Math.min(bones.length - 1, Math.floor(u)), f = u - k;
      const nb = Math.min(bones.length - 1, k + 1);
      const blend = nb !== k ? sm(0.6, 1.0, f) : 0;
      add(B[bones[k]], 1 - blend); if (blend > 0) add(B[bones[nb]], blend);
      if (k === 0 && f < 0.25) { const h = (1 - f / 0.25) * 0.4; W.forEach((w, b2) => W.set(b2, w * (1 - h))); add(B.head, h); }
    }
    const arr = [...W.entries()].sort((a, b) => b[1] - a[1]).slice(0, 4), sum = arr.reduce((s, a) => s + a[1], 0);
    for (let j = 0; j < 4; j++) { skI[i * 4 + j] = arr[j] ? arr[j][0] : 0; skW[i * 4 + j] = arr[j] ? arr[j][1] / sum : 0; }
  }
  // ---- to character space (bind pose): head space -> head bone local (metres) -> character via the head rest matrix
  const P = new Float32Array(n * 3), v = new THREE.Vector3();
  for (let i = 0; i < n; i++) {
    v.set((out.pos[i * 3] - o.pivot[0]) * o.hu, (out.pos[i * 3 + 1] - o.pivot[1]) * o.hu, (out.pos[i * 3 + 2] - o.pivot[2]) * o.hu).applyMatrix4(o.headRest);
    P.set([v.x, v.y, v.z], i * 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(P, 3));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.setAttribute('skinIndex', new THREE.BufferAttribute(skI, 4));
  g.setAttribute('skinWeight', new THREE.BufferAttribute(skW, 4));
  const uv = new Float32Array(n * 2); for (let i = 0; i < n; i++) { uv[i * 2] = out.s[i]; uv[i * 2 + 1] = out.y[i]; }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.setAttribute('aTex', new THREE.BufferAttribute(new Float32Array(n).fill(-1), 1));
  g.setAttribute('aEmit', new THREE.BufferAttribute(new Float32Array(n).fill(0), 1));
  g.setIndex(out.idx); g.computeVertexNormals(); g.computeBoundingSphere();
  // hats: the top of the hair and its radius at the hat band (head units)
  let top = 0, rad = 0; for (let i = 0; i < out.pos.length; i += 3) { const y = out.pos[i + 1]; if (out.lock[i / 3] < 1000) { if (y > top) top = y; if (y > 0.6 && y < 0.8) rad = Math.max(rad, Math.hypot(out.pos[i], out.pos[i + 2] - F.cz(0.7))); } }
  return { geometry: g, chainRest, usedChains: Object.keys(used), hatFit: { top, radius: rad, capTop: cap.topY }, info: { style, locks: def.locks.length, tris: out.idx.length / 3 } };
}
