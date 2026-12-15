// The battle map's border (14 Dec 2026, the owner, with a drawing: GPTcode/docs/ORDER-MAP-14DEC.md): "Cut the area outside the black marker. Not exactly as zigzaggy but perfect curve",
// "Add a bit tall walls 3d background drawing (with maybe a few trees drawing on the other side of the wall) around the map to signify map borders - and make sure that the far away back ground
// drawing is still visible", "Extend each base tiles to the ground but the extension isnt considered part of the base".
// The curve, the low stone wall along it with the bases' diamonds on its pillars, the land's edge outside, and the paving round both bases. Made by GPTcode/3d/out/low_walls (low_wall.py) and small_map (tiles.py).
const DIR = '/static/draft-border/', V = 4;
// The curve itself: static/draft-land.js (15 Dec 2026: the two-lane map).
export { edge, LAND as EDGE } from '/static/draft-land.js?v=202'; import { edge, LAND as EDGE, PAVED as ROUND, landPicture } from '/static/draft-land.js?v=202';
// e is brought back inside, at least `pad` squares from the wall's foot. Gives true if it had to be
export function keep(e, pad = 1.05) {
  let moved = false; for (let i = 0; i < 5; i++) { const d = edge(e.x, e.y) + pad; if (d <= 1e-4) break; moved = true; const h = 0.01, gx = edge(e.x + h, e.y) - edge(e.x - h, e.y), gy = edge(e.x, e.y + h) - edge(e.x, e.y - h), l = Math.hypot(gx, gy) || 1; e.x -= (gx / l) * d; e.y -= (gy / l) * d; } return moved;
}
// how high the border keeps everything in, for whatever flies or jumps; beyond it too, so that nothing comes down out there. (The stone itself is lower since 16 Dec 2026, 0.8 squares: only the look changed, who can go where did not)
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
// (16 Dec 2026, the owner: "Also now that around the map is gorge, you can make the border walls shorter with diamonds on pillar that match each base diamonds. Do the same style for the inside
// walls. You may remove the trees outside") a few squares outside the wall the land ends in a rim of rock over the gorge (static/draft-backdrop.js): from there on no grass. The same sum as in low_wall.py.
// (GORGE false: the meadow runs on to the horizon, as before.)
export const GORGE = true;
export const LIP = GORGE ? 'float lip(vec2 p) { return land(p).r - 3.4 - 0.9 * sin(0.55 * p.x + 0.35 * p.y) * cos(0.31 * p.y - 0.2 * p.x) - 0.35 * sin(1.7 * p.x - 1.1 * p.y); }' : 'float lip(vec2 p) { return -9.0; }';      // under 0: land
export const pavePicture = (THREE, maxAniso) => new Promise((ok, no) => new THREE.TextureLoader().load(`${DIR}paving.webp?v=${V}`, (t) => { t.colorSpace = THREE.NoColorSpace; t.anisotropy = maxAniso; t.flipY = false; ok(t); }, undefined, no));

export function createBorder({ THREE, scene, brush }) {
  const u = { uBrush: { value: null }, uOut: { value: 0 } }; let tris = 0, on = false; const root = new THREE.Group(); root.name = 'Border'; scene.add(root); const got = (r) => { if (!r.ok) throw new Error('border'); return r; };
  const stone = new THREE.ShaderMaterial({ uniforms: u, side: THREE.FrontSide,
    vertexShader: 'attribute vec3 aN; attribute vec4 aC; varying vec3 vP, vN; varying vec4 vC; varying float vD; void main() { vP = position; vN = aN; vC = aC; vec4 m = viewMatrix * vec4(position, 1.0); vD = -m.z; gl_Position = projectionMatrix * m; }',
    fragmentShader: `varying vec3 vP, vN; varying vec4 vC; varying float vD; uniform sampler2D uBrush; uniform float uOut;
      // (whoever stands with their back to the wall: the camera is behind it then, and the stone right before the camera melts away, so that it doesn't lie over their feet)
      void main() { if (uOut > 0.0 && uOut * (1.0 - smoothstep(2.6, 4.2, vD)) > fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))))) discard; vec3 c = vC.rgb, a = abs(vN); float gem = step(2.25, vC.a * 2.55), joint = step(1.5, vC.a * 2.55) * (1.0 - gem), along = a.x > a.z ? vP.z : vP.x; vec2 q = a.y > 0.6 ? vP.xz : vec2(along, vP.y); float l = dot(texture2D(uBrush, q / 3.6 + floor(vN.xz * 3.0) * 0.37).rgb, vec3(0.30, 0.59, 0.11)) / 0.60;
        c *= 0.56 + 0.44 * pow(clamp(l, 0.5, 1.3), 1.2); c = mix(c, vec3(0.70, 0.65, 0.60), joint * smoothstep(26.0, 90.0, vD) * 0.75);
        float g = dot(c, vec3(0.30, 0.59, 0.11)); c = mix(vec3(g), c, 0.88); if (gem > 0.5) { float f = pow(1.0 - abs(dot(vN, normalize(cameraPosition - vP))), 2.5); c = vC.rgb * (0.92 + 0.18 * l) + (vC.r > vC.b ? vec3(0.22, 0.05, 0.10) : vec3(0.08, 0.17, 0.18)) * f; }      // (the bases' crystal: bright at its rim)
         c = mix(c, vec3(0.80, 0.88, 0.94), (gem > 0.5 ? 0.12 : 0.30) * smoothstep(40.0, 190.0, vD) * smoothstep(-3.0, -0.5, vP.y)); gl_FragColor = vec4(c, 1.0); }` });
  const ready = Promise.all([fetch(`${DIR}wall.bin?v=${V}`).then(got).then((r) => r.arrayBuffer()), brush]).then(([bin, br]) => {
    u.uBrush.value = br; const [nv, ni, K] = new Uint32Array(bin, 0, 4), cuts = new Uint32Array(bin, 16, K); let o = 16 + K * 4; const s = new Uint16Array(bin, o, nv * 4), P = new Float32Array(nv * 3); o += nv * 8; for (let i = 0; i < nv; i++) { P[i * 3] = (s[i * 4] / 65535) * 104 - 24; P[i * 3 + 1] = (s[i * 4 + 1] / 65535) * 24 - 16; P[i * 3 + 2] = (s[i * 4 + 2] / 65535) * 232 - 88; }
    const n = new Int8Array(bin, o, nv * 4); o += nv * 4; const c = new Uint8Array(bin, o, nv * 4); o += nv * 4; const ix = new Uint32Array(bin, o, ni), at = { position: new THREE.BufferAttribute(P, 3), aN: new THREE.InterleavedBufferAttribute(new THREE.InterleavedBuffer(n, 4), 3, 0, true), aC: new THREE.BufferAttribute(c, 4, true) };
    let from = 0; for (let k = 0; k < K; k++) { const m = cuts[k]; if (!m) continue; const g = new THREE.BufferGeometry(), B = new THREE.Box3(), v = new THREE.Vector3(), part = ix.subarray(from, from + m); from += m; for (const a of Object.keys(at)) g.setAttribute(a, at[a]); g.setIndex(new THREE.BufferAttribute(part, 1)); for (let i = 0; i < m; i++) B.expandByPoint(v.fromArray(P, part[i] * 3)); g.boundingSphere = B.getBoundingSphere(new THREE.Sphere()); const m1 = new THREE.Mesh(g, stone); m1.onBeforeRender = (r, sc, cam) => { const o = Math.min(1, Math.max(0, (edge(cam.position.x, cam.position.z) + 0.6) / 0.9)); if (o !== u.uOut.value) { u.uOut.value = o; stone.uniformsNeedUpdate = true; } }; root.add(m1); }
    tris += ni / 3; on = true;
  });
  return { ready, get on() { return on; }, count: () => tris, root };
}
