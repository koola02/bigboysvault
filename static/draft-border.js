// The battle map's border (14 Dec 2026, the owner, with a drawing: GPTcode/docs/ORDER-MAP-14DEC.md): "Cut the area outside the black marker. Not exactly as zigzaggy but perfect curve",
// "Add a bit tall walls 3d background drawing (with maybe a few trees drawing on the other side of the wall) around the map to signify map borders - and make sure that the far away back ground
// drawing is still visible", "Extend each base tiles to the ground but the extension isnt considered part of the base".
// The curve, the stone wall along it, the trees behind it and the paving round both bases. Made by GPTcode/3d/out/small_map (wall.py, tiles.py, trees2.py).
const DIR = '/static/draft-border/', V = 4;
// The curve itself: static/draft-land.js (15 Dec 2026: the two-lane map).
export { edge, LAND as EDGE } from '/static/draft-land.js?v=202'; import { edge, LAND as EDGE, PAVED as ROUND, landPicture } from '/static/draft-land.js?v=202';
// e is brought back inside, at least `pad` squares from the wall's foot. Gives true if it had to be
export function keep(e, pad = 1.05) {
  let moved = false; for (let i = 0; i < 5; i++) { const d = edge(e.x, e.y) + pad; if (d <= 1e-4) break; moved = true; const h = 0.01, gx = edge(e.x + h, e.y) - edge(e.x - h, e.y), gy = edge(e.x, e.y + h) - edge(e.x, e.y - h), l = Math.hypot(gx, gy) || 1; e.x -= (gx / l) * d; e.y -= (gy / l) * d; } return moved;
}
// the wall's own height, for whatever flies or looks over it; beyond it too, so that nothing comes down out there
export const TALL = 2.55;
export const height = (x, y) => (edge(x, y) > 0 ? TALL : 0);
// the paving: a narrow way along the foot of each base (16 Dec 2026, the owner, on pictures with the wide ring crossed out). Only drawn: whoever stands on it is not in the base (static/draft-bases.js). [its middle, how far it goes, the base's middle]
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
    vec2 X = dFdx(p), Y = dFdy(p); if (d > 2.0 || edge(p) > 0.5) return vec4(0.0); float px = max(length(X), length(Y)) * 0.75 + 1e-4;
    if (d > px) return vec4(0.0); float n = pvn(p * 1.7) * 0.6 + pvn(p * 4.3) * 0.4;
    vec2 u = abs(p - b) / 22.0; vec3 t = textureGrad(uPave, u, X / 22.0, Y / 22.0).rgb, l = textureGrad(uPave, abs(p - b + vec2(0.085, 0.085)) / 22.0, X / 22.0, Y / 22.0).rgb;
    vec3 lo = dark ? vec3(0.335, 0.270, 0.385) : vec3(0.365, 0.455, 0.540), hi = dark ? vec3(0.760, 0.700, 0.775) : vec3(0.800, 0.865, 0.885), ink = dark ? vec3(0.200, 0.150, 0.240) : vec3(0.270, 0.350, 0.430);
    vec3 col = mix(lo, hi, clamp(t.g * 1.25 - 0.14, 0.0, 1.0)); col *= 0.955 + 0.09 * n; float bl = t.r * 0.9, fl = t.b * 0.9;
    col = mix(col, col * 1.14, pvl(l.r * 0.9, 0.055, px) * 0.8 * (1.0 - smoothstep(20.0, 60.0, far))); col = mix(col, ink, pvl(bl, 0.052, px) * 0.85); col = mix(col, mix(ink, col, 0.35), pvl(fl, 0.026, px) * 0.75);
    // its rim: an edge of light stone
    if (d > -0.55) { vec2 o = p - c; float a = abs(fract(atan(o.y, o.x) / 6.283185 * 44.0) - 0.5) / 44.0 * 6.283185 * length(o); col = hi * (0.96 + 0.08 * n); col = mix(col, ink, 0.85 * max(pvl(abs(d + 0.55), 0.05, px), pvl(a, 0.05, px))); col = mix(col, ink, pvl(abs(d), 0.07, px)); }
    return vec4(col, 1.0 - smoothstep(-px, px, d));
  }`;
// the trees: Codex's drawings (GPTcode/art/trees_wall), upright, always facing whoever looks; they never move. [x, y, which drawing, how big (under 0: the other way round)]
const KINDS = [[0.00391, 0.15527, 0.45605, 0.49219, 8.2, 11.0], [0.46387, 0.00781, 0.75293, 0.49219, 10.4, 6.21], [0.76074, 0.23438, 0.96387, 0.49219, 5.4, 4.25], [0.00391, 0.50781, 0.21973, 0.99219, 11.6, 5.17], [0.22754, 0.58984, 0.50879, 0.99219, 8.8, 6.15], [0.5166, 0.63477, 0.73633, 0.99219, 5.8, 3.57]];      // where each of the six drawings lies on trees.webp; how tall and how wide it is
const TREES = [[16.8, -84.5, 2, 0.87], [22.9, -87, 1, 1.03], [7.4, -90.1, 3, -0.96], [7.1, -79.7, 4, 1.04], [-5.2, -77.6, 0, -1.04], [-5.8, -60.2, 4, 0.9], [-18.4, -38.3, 1, 0.99], [-24.4, -0.9, 5, -0.96], [-25.2, 10.8, 3, 0.92], [-31.4, 10.4, 1, 1.07], [-25, 38.2, 4, -1.12], [-24.5, 52.4, 5, 0.98], [-25, 47.1, 5, -1.02], [-25.6, 61, 0, -0.97], [-26.4, 69.6, 3, -0.93], [-33.6, 60.9, 0, 0.98], [-21, 90.2, 3, -0.98], [-13.4, 101.9, 4, -0.99], [-17.5, 95.6, 1, 0.92], [-19.1, 104.1, 2, 0.95], [0.9, 125.6, 4, 0.95], [-4.3, 127.9, 1, 1], [-4.9, 117.5, 4, 0.98], [16.4, 140.9, 3, -1.01], [10, 143.6, 5, -0.91], [46.5, 135.7, 1, -0.86], [56.1, 122.3, 3, -1.04], [61.5, 121, 1, -1.1], [67, 103.5, 1, 0.95], [75.6, 91.1, 1, -1.09], [80.5, 58.5, 3, -0.94], [80.7, 46.7, 2, -1.11], [84.7, 50.9, 1, 0.88], [79.6, 38.1, 0, 1.1], [82.1, 31.5, 0, 1.07], [80.7, 13.3, 5, 1.09], [80.5, -6.6, 2, 1.06], [79.2, -28, 3, -1.02], [69.5, -45.3, 4, 0.9], [65.6, -52, 4, 0.95], [60.4, -61.8, 4, 1.11], [64.4, -58.3, 0, 0.87], [60.8, -77.3, 1, 1.1], [55.2, -74.5, 3, -0.96]];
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
    u.uBrush.value = br; const [nv, ni, K] = new Uint32Array(bin, 0, 4), cuts = new Uint32Array(bin, 16, K); let o = 16 + K * 4; const s = new Uint16Array(bin, o, nv * 4), P = new Float32Array(nv * 3); o += nv * 8; for (let i = 0; i < nv; i++) { P[i * 3] = (s[i * 4] / 65535) * 104 - 24; P[i * 3 + 1] = (s[i * 4 + 1] / 65535) * 24 - 1; P[i * 3 + 2] = (s[i * 4 + 2] / 65535) * 232 - 88; }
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
