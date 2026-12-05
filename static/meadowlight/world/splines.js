// MEADOWLIGHT — smooth curves for roads, paths, the river and the stream (Tutorial Part 2.3). A curve passes through
// its control points (centripetal Catmull-Rom), is sampled every metre, and answers "how far is this point from me,
// how far along am I, which side" quickly through a grid of its segments.

export function sampleCurve(pts, { loop = false, step = 1 } = {}) {
  const P = pts.map((p) => [p[0], p[1], p[2] ?? 0]);
  const n = P.length, out = [];
  const get = (i) => (loop ? P[(i + n) % n] : P[Math.max(0, Math.min(n - 1, i))]);
  const segs = loop ? n : n - 1;
  for (let s = 0; s < segs; s++) {
    const p0 = get(s - 1), p1 = get(s), p2 = get(s + 1), p3 = get(s + 2);
    const len = Math.hypot(p2[0] - p1[0], p2[1] - p1[1]), m = Math.max(2, Math.ceil(len / step));
    for (let k = 0; k < m; k++) {
      const t = k / m, t2 = t * t, t3 = t2 * t;
      const f = (a, b, c, d) => 0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
      out.push([f(p0[0], p1[0], p2[0], p3[0]), f(p0[1], p1[1], p2[1], p3[1]), p1[2] + (p2[2] - p1[2]) * t]);
    }
  }
  if (!loop) out.push([...P[n - 1]]); else out.push([...out[0]]);
  // chainage (distance along) and direction
  let L = 0;
  return out.map((p, i) => {
    if (i > 0) L += Math.hypot(p[0] - out[i - 1][0], p[1] - out[i - 1][1]);
    const a = out[Math.max(0, i - 1)], b = out[Math.min(out.length - 1, i + 1)], dx = b[0] - a[0], dz = b[1] - a[1], dl = Math.hypot(dx, dz) || 1;
    return { x: p[0], z: p[1], w: p[2], s: L, dx: dx / dl, dz: dz / dl };
  });
}

// a spatial index over many sampled curves: nearest(x, z, maxD) -> { curve, i, d, t, side, s }
export class CurveIndex {
  constructor(cell = 16) { this.cell = cell; this.map = new Map(); this.curves = []; }
  add(curve, data) {
    const ci = this.curves.push({ pts: curve, data }) - 1, c = this.cell;
    for (let i = 0; i < curve.length - 1; i++) {
      const a = curve[i], b = curve[i + 1], pad = (data.reach ?? 10);
      const x0 = Math.floor((Math.min(a.x, b.x) - pad) / c), x1 = Math.floor((Math.max(a.x, b.x) + pad) / c);
      const z0 = Math.floor((Math.min(a.z, b.z) - pad) / c), z1 = Math.floor((Math.max(a.z, b.z) + pad) / c);
      for (let gx = x0; gx <= x1; gx++) for (let gz = z0; gz <= z1; gz++) { const k = gx * 65536 + gz; let l = this.map.get(k); if (!l) this.map.set(k, (l = [])); l.push(ci, i); }
    }
    return ci;
  }
  // every curve within maxD: [{ ci, data, i, t, d, side, s, w }] nearest first per curve
  near(x, z, maxD = 20) {
    const l = this.map.get(Math.floor(x / this.cell) * 65536 + Math.floor(z / this.cell)); if (!l) return [];
    const best = new Map();
    for (let k = 0; k < l.length; k += 2) {
      const ci = l[k], i = l[k + 1], P = this.curves[ci].pts, a = P[i], b = P[i + 1];
      const ex = b.x - a.x, ez = b.z - a.z, ll = ex * ex + ez * ez || 1, t = Math.max(0, Math.min(1, ((x - a.x) * ex + (z - a.z) * ez) / ll));
      const px = a.x + ex * t, pz = a.z + ez * t, d = Math.hypot(x - px, z - pz);
      if (d > maxD) continue;
      const cur = best.get(ci);
      if (!cur || d < cur.d) best.set(ci, { ci, data: this.curves[ci].data, i, t, d, side: Math.sign(ex * (z - a.z) - ez * (x - a.x)) || 1, s: a.s + (b.s - a.s) * t, w: a.w + (b.w - a.w) * t, px, pz });
    }
    return [...best.values()].sort((p, q) => p.d - q.d);
  }
}
