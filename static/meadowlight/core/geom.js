// MEADOWLIGHT — the shape language (Tutorial Part 1.1, 1.3). Every model in the game is made from these soft, rounded,
// bevelled shapes, so everything shares one look: no hard primitive boxes, no knife edges, no pointy cones.
// Every finished part carries the same vertex attributes, so parts merge into one mesh (one draw call per object):
//   position, normal, uv (in metres, for the detail atlas), color (the palette colour, with baked soft occlusion),
//   aTex (which detail texture of the atlas, -1 none), aEmit (glows at night: windows, lamp shades; 0..1).
import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from '../../vendor/three/jsm/utils/BufferGeometryUtils.js';
import { noise3, rng } from './noise.js';
import { hexToLin } from './palette.js';

const V = new THREE.Vector3(), N = new THREE.Vector3();

// ---------------------------------------------------------------- primitives (all soft)
export function rbox(w, h, d, r = 0.04, seg = 2) {
  r = Math.min(r, w / 2 - 1e-4, h / 2 - 1e-4, d / 2 - 1e-4);
  const g = new THREE.BoxGeometry(w, h, d, seg * 2 + 1, seg * 2 + 1, seg * 2 + 1), p = g.attributes.position, n = g.attributes.normal;
  const ix = w / 2 - r, iy = h / 2 - r, iz = d / 2 - r;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const cx = Math.max(-ix, Math.min(ix, x)), cy = Math.max(-iy, Math.min(iy, y)), cz = Math.max(-iz, Math.min(iz, z));
    N.set(x - cx, y - cy, z - cz); if (N.lengthSq() < 1e-12) N.set(0, 1, 0); N.normalize();
    p.setXYZ(i, cx + N.x * r, cy + N.y * r, cz + N.z * r); n.setXYZ(i, N.x, N.y, N.z);
  }
  return boxUV(g, 1);
}
export function lathe(profile, seg = 16, phi0 = 0, phiLen = Math.PI * 2) {      // profile: [[radius, y], ...] bottom to top
  const g = new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(Math.max(1e-4, r), y)), seg, phi0, phiLen);
  g.computeVertexNormals(); return g;
}
export function softCyl(r, h, seg = 14, bevel = 0.15) {   // a cylinder with rounded top and bottom edges
  const b = Math.min(bevel * r, h * 0.3), pts = [[0, 0]];
  for (let i = 0; i <= 4; i++) { const a = -Math.PI / 2 + (i / 4) * (Math.PI / 2); pts.push([r - b + Math.cos(a) * b, b + Math.sin(a) * b]); }
  for (let i = 0; i <= 4; i++) { const a = (i / 4) * (Math.PI / 2); pts.push([r - b + Math.cos(a) * b, h - b + Math.sin(a) * b]); }
  pts.push([0, h]);
  return lathe(pts, seg);
}
export function sphere(r, seg = 14) { return new THREE.SphereGeometry(r, seg, Math.max(6, Math.round(seg * 0.7))); }
// a soft organic blob (tree crowns, bushes, rocks, clouds): an icosphere moved by smooth noise, squashed, normals smoothed
export function blob(r, detail = 3, { amp = 0.18, freq = 1.6, seed = 1, sx = 1, sy = 1, sz = 1, flatBottom = 0, lumpy = 0 } = {}) {
  let g = new THREE.IcosahedronGeometry(1, detail); g.deleteAttribute('normal'); g.deleteAttribute('uv'); g = mergeVertices(g);
  const p = g.attributes.position, o = seed * 7.31;
  for (let i = 0; i < p.count; i++) {
    V.set(p.getX(i), p.getY(i), p.getZ(i)).normalize();
    let k = 1 + amp * noise3(V.x * freq + o, V.y * freq + o * 0.7, V.z * freq - o) + lumpy * noise3(V.x * freq * 2.7 - o, V.y * freq * 2.7, V.z * freq * 2.7 + o) * 0.5;
    let y = V.y * sy;
    if (flatBottom > 0 && y < -flatBottom) y = -flatBottom + (y + flatBottom) * 0.25;
    p.setXYZ(i, V.x * sx * k * r, y * k * r, V.z * sz * k * r);
  }
  g.computeVertexNormals(); return g;
}
// a tapered, smooth tube along a path (trunks, branches, limbs, hair locks, handles)
export function tube(points, radius, radial = 8, { cap = true, flat = 1 } = {}) {
  const P = points.map((q) => (q.isVector3 ? q.clone() : new THREE.Vector3(...q))), n = P.length, rad = typeof radius === 'function' ? radius : () => radius;
  const pos = [], idx = [], T = new THREE.Vector3(), A = new THREE.Vector3(), B = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  let prevA = null;
  for (let i = 0; i < n; i++) {
    T.subVectors(P[Math.min(n - 1, i + 1)], P[Math.max(0, i - 1)]).normalize();
    if (!prevA) { A.crossVectors(T, Math.abs(T.y) > 0.95 ? new THREE.Vector3(1, 0, 0) : up).normalize(); } else { A.copy(prevA).addScaledVector(T, -prevA.dot(T)).normalize(); }
    prevA = A.clone(); B.crossVectors(T, A).normalize();
    const r = rad(i / (n - 1));
    for (let k = 0; k < radial; k++) { const a = (k / radial) * Math.PI * 2; pos.push(P[i].x + r * (Math.cos(a) * A.x + flat * Math.sin(a) * B.x), P[i].y + r * (Math.cos(a) * A.y + flat * Math.sin(a) * B.y), P[i].z + r * (Math.cos(a) * A.z + flat * Math.sin(a) * B.z)); }
  }
  for (let i = 0; i < n - 1; i++) for (let k = 0; k < radial; k++) { const a = i * radial + k, b = i * radial + ((k + 1) % radial), c = a + radial, d = b + radial; idx.push(a, c, b, b, c, d); }
  if (cap) {
    for (const [end, dir] of [[0, -1], [n - 1, 1]]) {
      const c = pos.length / 3; T.subVectors(P[Math.min(n - 1, end + 1)], P[Math.max(0, end - 1)]).normalize();
      const tip = P[end].clone().addScaledVector(T, dir * rad(end / (n - 1)) * 0.6); pos.push(tip.x, tip.y, tip.z);
      for (let k = 0; k < radial; k++) { const a = end * radial + k, b = end * radial + ((k + 1) % radial); if (dir > 0) idx.push(a, b, c); else idx.push(b, a, c); }
    }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  return g;
}
// a flat shape (THREE.Shape, with holes) extruded with a soft bevel (walls with openings, signs, roof edges, panels)
export function slab(shape, depth, bevel = 0.02) {
  const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 2, curveSegments: 8 });
  g.translate(0, 0, -depth / 2); return boxUV(g, 1);
}
export function roundedRectShape(w, h, r) {
  const s = new THREE.Shape(), x = -w / 2, y = -h / 2; r = Math.min(r, w / 2, h / 2);
  s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r); s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r); s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y); return s;
}

// ---------------------------------------------------------------- mapping and finishing
// box-projected UVs in metres (times scale): the detail atlas tiles at a real-world size on every surface
export function boxUV(g, scale = 1) {
  const p = g.attributes.position, n = g.attributes.normal; if (!n) g.computeVertexNormals();
  const nn = g.attributes.normal, uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) {
    const ax = Math.abs(nn.getX(i)), ay = Math.abs(nn.getY(i)), az = Math.abs(nn.getZ(i));
    let u, v; if (ay >= ax && ay >= az) { u = p.getX(i); v = p.getZ(i); } else if (ax >= az) { u = p.getZ(i); v = p.getY(i); } else { u = p.getX(i); v = p.getY(i); }
    uv[i * 2] = u * scale; uv[i * 2 + 1] = v * scale;
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); return g;
}
// colour a part: a palette colour (hex) or a function (x, y, z, nx, ny, nz) -> [r, g, b] in LINEAR light (use hexToLin); soft occlusion darkens
// towards `ao.y0` (the ground or a crevice); tex = detail atlas cell (core/materials.js TEX), emit = night glow
export function finish(g, color, { tex = -1, emit = 0, ao = null, vary = 0, seed = 1 } = {}) {
  if (g.index) g = g.toNonIndexed();
  if (!g.attributes.normal) g.computeVertexNormals();
  if (!g.attributes.uv) boxUV(g, 1);
  const p = g.attributes.position, nm = g.attributes.normal, c = new Float32Array(p.count * 3);
  const base = typeof color === 'string' ? hexToLin(color) : null, r = rng(seed);
  const jitter = vary ? [(r() - 0.5) * vary, (r() - 0.5) * vary, (r() - 0.5) * vary] : [0, 0, 0];
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    let col = base || color(x, y, z, nm.getX(i), nm.getY(i), nm.getZ(i));
    let k = 1; if (ao) { const t = Math.max(0, Math.min(1, (y - ao.y0) / ((ao.y1 ?? ao.y0 + 1) - ao.y0))); k = (ao.min ?? 0.7) + (1 - (ao.min ?? 0.7)) * t; }
    c[i * 3] = Math.min(1, col[0] * k + jitter[0]); c[i * 3 + 1] = Math.min(1, col[1] * k + jitter[1]); c[i * 3 + 2] = Math.min(1, col[2] * k + jitter[2]);
  }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3));
  g.setAttribute('aTex', new THREE.BufferAttribute(new Float32Array(p.count).fill(tex), 1));
  g.setAttribute('aEmit', new THREE.BufferAttribute(new Float32Array(p.count).fill(emit), 1));
  return g;
}
// move / turn / scale a part (in place) and return it
export function place(g, { x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s = 1, sx = s, sy = s, sz = s } = {}) {
  const m = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(sx, sy, sz));
  g.applyMatrix4(m); return g;
}
// one mesh from many finished parts (they must all have been through finish())
export function merge(parts) {
  const list = parts.filter(Boolean).map((g) => (g.index ? g.toNonIndexed() : g));
  if (!list.length) return null;
  for (const g of list) for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv', 'color', 'aTex', 'aEmit'].includes(k)) g.deleteAttribute(k);
  const m = mergeGeometries(list, false); m.computeBoundingBox(); m.computeBoundingSphere(); return m;
}
export const tris = (g) => (g.index ? g.index.count : g.attributes.position.count) / 3;
export function size(g) { g.computeBoundingBox(); const b = g.boundingBox; return [+(b.max.x - b.min.x).toFixed(2), +(b.max.y - b.min.y).toFixed(2), +(b.max.z - b.min.z).toFixed(2)]; }
