// The battle map's border (14 Dec 2026, the owner, with a drawing: GPTcode/docs/ORDER-MAP-14DEC.md): "Cut the area outside the black marker. Not exactly as zigzaggy but perfect curve",
// "Add a bit tall walls 3d background drawing (with maybe a few trees drawing on the other side of the wall) around the map to signify map borders - and make sure that the far away back ground
// drawing is still visible", "Extend each base tiles to the ground but the extension isnt considered part of the base".
// The curve, the stone wall along it, the trees behind it and the paving round both bases. Made by GPTcode/3d/out/rocky_sides (curve.py, wall.py, tiles.py, trees.py).
const DIR = '/static/draft-border/', V = 3;
// The curve itself: static/draft-land.js (15 Dec 2026: the two-lane map).
export { edge, LAND as EDGE } from '/static/draft-land.js?v=202'; import { edge, LAND as EDGE, PAVED as ROUND, landPicture } from '/static/draft-land.js?v=202';
// e is brought back inside, at least `pad` squares from the wall's foot. Gives true if it had to be
export function keep(e, pad = 1.05) {
  let moved = false; for (let i = 0; i < 5; i++) { const d = edge(e.x, e.y) + pad; if (d <= 1e-4) break; moved = true; const h = 0.01, gx = edge(e.x + h, e.y) - edge(e.x - h, e.y), gy = edge(e.x, e.y + h) - edge(e.x, e.y - h), l = Math.hypot(gx, gy) || 1; e.x -= (gx / l) * d; e.y -= (gy / l) * d; } return moved;
}
// the wall's own height, for whatever flies or looks over it; beyond it too, so that nothing comes down out there
export const TALL = 2.55;
export const height = (x, y) => (edge(x, y) > 0 ? TALL : 0);
// the paving: a round place in front of each base and beside it. Only drawn: whoever stands on it is not in the base (static/draft-bases.js). [its middle, how far it goes, the base's middle]
const PAVED = ROUND.map((p) => ({ ...p, bx: p.x, by: p.y }));
export const paved = (x, y) => PAVED.some((p) => Math.hypot(x - p.x, y - p.y) < p.r);
const f1 = (v) => v.toFixed(2);
// on the grass floor's own ground (static/draft-grass.js): no grass stands there, and its colour
export const CLEAR = `float clearOf(vec2 p) { return min(${PAVED.map((q) => `distance(p, vec2(${f1(q.x)}, ${f1(q.y)})) - ${f1(q.r)}`).join(', ')}); }`;
export const PAVING = `uniform sampler2D uPave; ${EDGE}
  float pvn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); vec4 h = fract(sin(vec4(dot(i, vec2(12.99, 78.23)), dot(i + vec2(1.0, 0.0), vec2(12.99, 78.23)), dot(i + vec2(0.0, 1.0), vec2(12.99, 78.23)), dot(i + vec2(1.0, 1.0), vec2(12.99, 78.23)))) * 43758.55); return mix(mix(h.x, h.y, f.x), mix(h.z, h.w, f.x), f.y); }
  float pvl(float d, float w, float px) { return (1.0 - smoothstep(w - px * 0.5, w + px, d)) * min(1.0, 2.2 * w / px); }
  vec4 paving(vec2 p, vec3 under, float far) {      // rgb as shown on the screen, and how much of it
    bool dark = p.y < 28.0; vec2 c = dark ? vec2(${f1(PAVED[1].x)}, ${f1(PAVED[1].y)}) : vec2(${f1(PAVED[0].x)}, ${f1(PAVED[0].y)}), b = dark ? vec2(${f1(PAVED[1].bx)}, ${f1(PAVED[1].by)}) : vec2(${f1(PAVED[0].bx)}, ${f1(PAVED[0].by)}); float d = distance(p, c) - (dark ? ${f1(PAVED[1].r)} : ${f1(PAVED[0].r)});
    vec2 X = dFdx(p), Y = dFdy(p); if (d > 6.0 || edge(p) > 0.5) return vec4(0.0); float px = max(length(X), length(Y)) * 0.75 + 1e-4;
    vec3 halo = mix(under, vec3(0.80, 0.86, 0.62), 0.42); float n = pvn(p * 1.7) * 0.6 + pvn(p * 4.3) * 0.4, rim = 1.0 - smoothstep(4.2, 5.4, d + (n - 0.5) * 1.6); rim *= smoothstep(9.0, 19.0, abs(p.x - 28.0)); if (d > px) return vec4(halo, rim * 0.8);      // (none where the path of bare earth comes up to it)
    vec2 u = abs(p - b) / 50.0; vec3 t = textureGrad(uPave, u, X / 50.0, Y / 50.0).rgb, l = textureGrad(uPave, abs(p - b + vec2(0.085, 0.085)) / 50.0, X / 50.0, Y / 50.0).rgb;
    vec3 lo = dark ? vec3(0.335, 0.270, 0.385) : vec3(0.365, 0.455, 0.540), hi = dark ? vec3(0.760, 0.700, 0.775) : vec3(0.800, 0.865, 0.885), ink = dark ? vec3(0.200, 0.150, 0.240) : vec3(0.270, 0.350, 0.430), glow = dark ? vec3(0.960, 0.420, 0.760) : vec3(0.380, 0.890, 0.960);
    vec3 col = mix(lo, hi, clamp(t.g * 1.25 - 0.14, 0.0, 1.0)); col *= 0.955 + 0.09 * n; float bl = t.r * 0.9, fl = t.b * 0.9;
    col = mix(col, col * 1.14, pvl(l.r * 0.9, 0.055, px) * 0.8 * (1.0 - smoothstep(20.0, 60.0, far))); col = mix(col, ink, pvl(bl, 0.052, px) * 0.85); col = mix(col, mix(ink, col, 0.35), pvl(fl, 0.026, px) * 0.75);
    // lights: in the dark ring round the base, and down the slanting ways
    vec2 q = abs(p - b); float R = length(q), A = (q.x + q.y) * 0.70711, D = abs(q.x - q.y) * 0.70711, g = 0.0; if (R > 26.2) { float s = abs(fract((A - 26.2) / 5.0) - 0.5) * 5.0; g = step(D, 1.0) * pvl(D, 0.16, px) * (1.0 - smoothstep(1.3 - px, 1.3 + px, s)); } else { float a = atan(q.x, q.y) / 1.570796 * 6.0, s = abs(fract(a) - 0.5) * R * 0.2618; g = pvl(abs(R - 24.8), 0.16, px) * (1.0 - smoothstep(1.5 - px, 1.5 + px, s)); }
    col = mix(col, glow, g * 0.9);
    // its rim: a dark band, an edge of light stone
    if (d > -1.7) { vec2 o = p - c; float a = abs(fract(atan(o.y, o.x) / 6.283185 * 72.0) - 0.5) / 72.0 * 6.283185 * length(o); col = mix(dark ? vec3(0.430, 0.300, 0.500) : vec3(0.330, 0.520, 0.650), hi, step(-0.55, d)); col *= 0.96 + 0.08 * n; col = mix(col, ink, 0.85 * max(pvl(abs(d + 0.55), 0.05, px), max(pvl(abs(d + 1.7), 0.06, px), pvl(a, 0.05, px)))); col = mix(col, glow, pvl(abs(d + 1.12), 0.075, px) * 0.8); col = mix(col, ink, pvl(abs(d), 0.07, px)); }
    return vec4(mix(halo, col, 1.0 - smoothstep(-px, px, d)), 1.0);
  }`;
// the trees: Codex's drawings (GPTcode/art/trees_wall), upright, always facing whoever looks; they never move. [x, y, which drawing, how big (under 0: the other way round)]
const KINDS = [[0.00391, 0.15527, 0.45605, 0.49219, 8.2, 11.0], [0.46387, 0.00781, 0.75293, 0.49219, 10.4, 6.21], [0.76074, 0.23438, 0.96387, 0.49219, 5.4, 4.25], [0.00391, 0.50781, 0.21973, 0.99219, 11.6, 5.17], [0.22754, 0.58984, 0.50879, 0.99219, 8.8, 6.15], [0.5166, 0.63477, 0.73633, 0.99219, 5.8, 3.57]];      // where each of the six drawings lies on trees.webp; how tall and how wide it is
const TREES = [[18.6, -120.4, 2, 0.87], [23.2, -121.5, 1, 1.03], [9.9, -127.6, 3, -0.96], [7.7, -117.4, 4, 1.04], [-6.9, -115, 0, -1.04], [-6, -98.8, 4, 0.9], [-25, -89.6, 1, 0.99], [-47.5, -56.4, 5, -0.96], [-49.6, -43.7, 3, 0.92], [-55.7, -44.5, 1, 1.07], [-50.3, -15.7, 4, -1.12], [-49.9, -1.5, 5, 0.98], [-50.4, -6.7, 5, -1.02], [-50.9, 7.2, 0, -0.97], [-51.8, 15.8, 3, -0.93], [-59, 7.1, 0, 0.98], [-51.1, 32.3, 3, -0.98], [-50.4, 46.2, 4, -0.99], [-50.8, 38.8, 1, 0.92], [-56.4, 45.3, 2, 0.95], [-49.7, 74.1, 4, 0.95], [-55.3, 73.5, 1, 1], [-50.8, 64.1, 4, 0.98], [-50.2, 90.6, 3, -1.01], [-55.5, 88, 5, -0.91], [-47, 114, 1, -0.86], [-40.7, 129.8, 3, -1.04], [-41.3, 136, 1, -1.1], [-21.1, 145.6, 1, 0.95], [-7.3, 151.8, 1, -1.09], [10.1, 173.3, 3, -0.94], [25.6, 176.8, 2, -1.11], [20.9, 180.6, 1, 0.88], [35.9, 175.4, 0, 1.1], [45.5, 175.2, 0, 1.07], [59.2, 157.4, 5, 1.09], [69.6, 148.8, 2, 1.06], [88.9, 139.9, 3, -1.02], [101.9, 120.8, 4, 0.9], [104, 111.2, 4, 0.95], [105.6, 99.9, 4, 1.11], [106.9, 105.1, 0, 0.87], [106.3, 95.3, 0, -0.88], [106.3, 83.8, 1, -0.92], [115.5, 93.9, 3, 1.01], [105.1, 63.3, 3, -1.03], [109.3, 68.5, 3, 0.88], [115.3, 68.2, 4, -0.92], [106.4, 41.7, 4, -0.88], [113.8, 42.9, 5, 0.92], [106.9, 24.2, 2, 1.1], [106.7, 5.3, 3, 1.09], [115.2, 3.7, 3, -0.91], [105.8, -18.1, 3, -1.06], [106.7, -36.6, 2, 0.89], [102.4, -62.8, 4, -0.92], [87.5, -84, 4, 1.08], [68.8, -92.1, 1, -1.03], [56.2, -108, 3, 0.92], [66.4, -104.7, 1, -0.95]];
export const pavePicture = (THREE, maxAniso) => new Promise((ok, no) => new THREE.TextureLoader().load(`${DIR}paving.webp?v=${V}`, (t) => { t.colorSpace = THREE.NoColorSpace; t.anisotropy = maxAniso; t.flipY = false; ok(t); }, undefined, no));

export function createBorder({ THREE, scene, maxAniso, brush, small = false }) {
  const u = { uBrush: { value: null } }; let tris = 0, on = false; const root = new THREE.Group(); root.name = 'Border'; scene.add(root); const got = (r) => { if (!r.ok) throw new Error('border'); return r; };
  const stone = new THREE.ShaderMaterial({ uniforms: u, side: THREE.FrontSide,
    vertexShader: 'attribute vec3 aN; attribute vec4 aC; varying vec3 vP, vN; varying vec4 vC; varying float vD; void main() { vP = position; vN = aN; vC = aC; vec4 m = viewMatrix * vec4(position, 1.0); vD = -m.z; gl_Position = projectionMatrix * m; }',
    fragmentShader: `varying vec3 vP, vN; varying vec4 vC; varying float vD; uniform sampler2D uBrush;
      void main() { vec3 c = vC.rgb, a = abs(vN); float joint = step(1.5, vC.a * 2.55), along = a.x > a.z ? vP.z : vP.x; vec2 q = a.y > 0.6 ? vP.xz : vec2(along, vP.y); float l = dot(texture2D(uBrush, q / 3.6 + floor(vN.xz * 3.0) * 0.37).rgb, vec3(0.30, 0.59, 0.11)) / 0.60;
        c *= 0.56 + 0.44 * pow(clamp(l, 0.5, 1.3), 1.2); c = mix(c, vec3(0.70, 0.65, 0.60), joint * smoothstep(26.0, 90.0, vD) * 0.75);
        float g = dot(c, vec3(0.30, 0.59, 0.11)); c = mix(vec3(g), c, 0.88); c = mix(c, vec3(0.80, 0.88, 0.94), 0.30 * smoothstep(40.0, 190.0, vD)); gl_FragColor = vec4(c, 1.0); }` });
  const ready = Promise.all([fetch(`${DIR}wall.bin?v=${V}`).then(got).then((r) => r.arrayBuffer()), brush]).then(([bin, br]) => {
    u.uBrush.value = br; const [nv, ni, K] = new Uint32Array(bin, 0, 4), cuts = new Uint32Array(bin, 16, K); let o = 16 + K * 4; const s = new Uint16Array(bin, o, nv * 4), P = new Float32Array(nv * 3); o += nv * 8; for (let i = 0; i < nv; i++) { P[i * 3] = (s[i * 4] / 65535) * 200 - 70.5; P[i * 3 + 1] = (s[i * 4 + 1] / 65535) * 24 - 1; P[i * 3 + 2] = (s[i * 4 + 2] / 65535) * 340 - 140.5; }
    const n = new Int8Array(bin, o, nv * 4); o += nv * 4; const c = new Uint8Array(bin, o, nv * 4); o += nv * 4; const ix = new Uint32Array(bin, o, ni), at = { position: new THREE.BufferAttribute(P, 3), aN: new THREE.InterleavedBufferAttribute(new THREE.InterleavedBuffer(n, 4), 3, 0, true), aC: new THREE.BufferAttribute(c, 4, true) };
    let from = 0; for (let k = 0; k < K; k++) { const m = cuts[k]; if (!m) continue; const g = new THREE.BufferGeometry(), B = new THREE.Box3(), v = new THREE.Vector3(), part = ix.subarray(from, from + m); from += m; for (const a of Object.keys(at)) g.setAttribute(a, at[a]); g.setIndex(new THREE.BufferAttribute(part, 1)); for (let i = 0; i < m; i++) B.expandByPoint(v.fromArray(P, part[i] * 3)); g.boundingSphere = B.getBoundingSphere(new THREE.Sphere()); root.add(new THREE.Mesh(g, stone)); }
    tris += ni / 3; on = true;
  });
  const leaves = new THREE.ShaderMaterial({ uniforms: { uT: { value: null } }, side: THREE.DoubleSide, alphaToCoverage: true,
    vertexShader: 'attribute vec4 aAt, aUv; attribute vec2 aBig; varying vec2 vU; varying float vD, vN; void main() { vec2 to = cameraPosition.xz - aAt.xy; float l = max(0.01, length(to)); vec2 side = vec2(to.y, -to.x) / l; vec3 p = vec3(aAt.x + side.x * position.x * aBig.x, position.y * aBig.y, aAt.y + side.y * position.x * aBig.x); vU = vec2(mix(aUv.x, aUv.z, 0.5 + position.x * aAt.z), mix(aUv.w, aUv.y, position.y)); vec4 m = viewMatrix * vec4(p, 1.0); vD = -m.z; vN = l; gl_Position = projectionMatrix * m; }',
    fragmentShader: `varying vec2 vU; varying float vD, vN; uniform sampler2D uT; void main() { vec4 c = texture2D(uT, vU); vec2 t = vU * 1024.0; float l = max(0.0, 0.5 * log2(max(dot(dFdx(t), dFdx(t)), dot(dFdy(t), dFdy(t))))), a = c.a * (1.0 + 0.25 * l) * smoothstep(1.8, 4.5, vN); a = clamp((a - 0.5) / max(fwidth(a), 0.001) + 0.5, 0.0, 1.0); if (a < 0.02) discard; vec3 k = mix(c.rgb, vec3(0.80, 0.88, 0.94), 0.34 * smoothstep(40.0, 190.0, vD)); gl_FragColor = vec4(k, a); }` });
  const trees = new Promise((ok, no) => new THREE.TextureLoader().load(`${DIR}trees.webp?v=${V}`, (t) => { if (small) { const i = t.image, c = document.createElement('canvas'); c.width = c.height = 768; const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(i, 0, 0, 768, 768); c.way = { src: i.src, most: 768 }; c.once = true; t.image = c; } t.colorSpace = THREE.NoColorSpace; t.flipY = false; t.anisotropy = maxAniso; ok(t); }, undefined, no)).then((t) => {
    leaves.uniforms.uT.value = t; const g = new THREE.InstancedBufferGeometry(), n = TREES.length, A = new Float32Array(n * 4), U = new Float32Array(n * 4), B = new Float32Array(n * 2); TREES.forEach(([x, y, k, s], i) => { const q = KINDS[k], z = Math.abs(s); A.set([x, y, Math.sign(s), 0], i * 4); U.set(q.slice(0, 4), i * 4); B.set([q[5] * z, q[4] * z], i * 2); });
    g.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, 0, 0, 0.5, 0, 0, 0.5, 1, 0, -0.5, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.setAttribute('aAt', new THREE.InstancedBufferAttribute(A, 4)); g.setAttribute('aUv', new THREE.InstancedBufferAttribute(U, 4)); g.setAttribute('aBig', new THREE.InstancedBufferAttribute(B, 2)); g.instanceCount = n;
    const m = new THREE.Mesh(g, leaves); m.frustumCulled = false; root.add(m); tris += n * 2;
  });
  return { ready: Promise.all([ready, trees.catch((err) => console.error(err))]), get on() { return on; }, count: () => tris, root };
}
