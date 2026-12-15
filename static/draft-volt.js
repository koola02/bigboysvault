// Kairi's powers (id ray; the owner, 12 Dec 2026: a mage, all of it electricity in black and white, "electric bolts should be more realistic").
//   his basic attack: a spark between his hands becomes two balls of plasma; the right hand throws one, then the left, and they wind round one another on the way (5 each);
//   his second skill: a big ball grows on each open hand and by each foot. The basic button then sends them off one at a time: right hand, left hand, and a kick of
//   each foot (20 each, and whoever is hit is stunned for half a second);
//   his super: he draws the lightning in and lets it out: his hair grows and whips about (draft-kairi.js), arcs all over him, 1.8 times as fast for eight seconds, and
//   his basic button is a beam from his palm, for as long as it is held or in short bursts.
// How the lightning looks is taken from photographs of the real thing (a Tesla coil, a plasma globe, a storm, a Lichtenberg figure): a thin crooked channel with bends of
// every size, side branches that leave it, taper and die first, a white-hot core in a soft light, a strike, a second one down the same path and then gone, always
// somewhere else; a strong arc is several strands side by side, and it lights up what it touches. No outlines, no stars.
// His throws and kicks are recorded people's (a pitcher, a footballer: GPTcode/3d/out/kairi/anim/kcast.py), the rest of his moves and their times by katk.py; where a ball lies in his hand by consts.py and holdfit.py there (never in the skin).
const TAU = Math.PI * 2, RAD = Math.PI / 180, K = 1.85;      // (K: how tall his model is; its measures are metres)
export const VOLT = { attack_volt: { go: [0.257, 0.549], busy: 0.7 }, attack_orbs: { grow: [0.2, 0.8], busy: 1 }, attack_orb1: { go: 0.411, busy: 0.62 }, attack_orb2: { go: 0.411, busy: 0.62 }, attack_orb3: { go: 0.309, busy: 0.6 }, attack_orb4: { go: 0.309, busy: 0.6 }, attack_power: { busy: 1.5 }, attack_beam: { busy: 0.4 }, attack_zap: { busy: 0.4 } };
// the super: when the change comes, how long it lasts from then; the beam: on from, a burst over by, how often it burns; the big balls: how long he can hold them, how long they stun
import { tune } from '/static/draft-tune.js?v=201';
export const SUPER = { at: 0.78, get long() { return tune('c.ray.secs', 8); } }, BEAM = { on: 0.16, off: 0.46, tick: 0.25, far: 24 }, ORBS = { wait: 12, get stun() { return tune('c.ray.stun', 0.5); } };
const HOLD = { hand_L: { at: [0.03956, -0.08385, 0.01221], n: [-0.65091, -0.54513, -0.64128], palm: [0.02233, -0.06551, 0.00274] }, hand_R: { at: [-0.03956, -0.08385, 0.01221], n: [0.65091, -0.54513, -0.64128], palm: [-0.02233, -0.06551, 0.00274] }, toe_L: [0.0443, -0.025, 0.08016], toe_R: [-0.0443, -0.025, 0.08016] };
const SMALL = 0.05, LARGE = 0.16, SPOTS = ['hand_R', 'hand_L', 'toe_R', 'toe_L'], NUM = { attack_orb1: 0, attack_orb2: 1, attack_orb3: 2, attack_orb4: 3 };
const LIMBS = ['hand_L', 'hand_R', 'farm_L', 'farm_R', 'uarm_L', 'uarm_R', 'foot_L', 'foot_R', 'shin_L', 'shin_R', 'chest', 'hips', 'chest', 'hips', 'head'];      // (the last ones seldom: his face stays clear)
const TIPS = ['t2_tip', 'i2_tip', 'm2_tip', 'r2_tip', 'p2_tip'].map((n) => `f${n}`);
const NOISE = `float h1(float x) { return fract(sin(x * 91.345) * 47453.5453); } float h2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float n2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h2(i), h2(i + vec2(1.0, 0.0)), f.x), mix(h2(i + vec2(0.0, 1.0)), h2(i + vec2(1.0, 1.0)), f.x), f.y); }`;
// ------------------------------------------------------------------ the shapes of lightning: a channel halved again and again, each half pushed aside about half as far as
// the one before (that is what gives a real one its bends of every size), with six branches off it and a twig off each of those. Made once; the graphics card puts them
// where they are wanted. Along the channel 0 to 1; across it 1 is as far as it strays. The last 20 are the threads of a plasma ball: they only waver, and part near their end.
const SHAPES = 48, SOFT = 20, MAIN = 65, SIDE = 9, TWIG = 5, ARMS = 6, POINTS = MAIN + ARMS * (SIDE + TWIG);
function shapes() {
  let seed = 7; const R = (a, b) => { seed = (seed * 16807) % 2147483647; return a + (seed / 2147483647) * (b - a); }, out = new Float32Array((SHAPES + SOFT) * POINTS * 4);
  let fine = 0.6; const path = (n, amp) => { const p = Array.from({ length: n }, () => [0, 0]); for (let w = n - 1, a = amp; w > 1; w /= 2, a *= fine) for (let i = 0; i + w < n; i += w) for (let j = 0; j < 2; j++) p[i + w / 2][j] = (p[i][j] + p[i + w][j]) / 2 + R(-1, 1) * R(0.35, 1.5) * a; return p; };
  for (let s = 0; s < SHAPES + SOFT; s++) { const calm = s >= SHAPES; fine = calm ? 0.34 : 0.6;
    const set = (i, x, y, z, w) => out.set([x, y, z, w], (s * POINTS + i) * 4), at = (i) => [...out.slice((s * POINTS + i) * 4, (s * POINTS + i) * 4 + 4)], m = path(MAIN, 0.7);
    m.forEach(([y, z], i) => { const x = i / (MAIN - 1); set(i, x + (i && i < MAIN - 1 ? (calm ? 0 : R(-0.8, 0.8)) / MAIN : 0), y, z, (1 - (calm ? 0.75 * x * x : 0.35 * x)) * (calm ? 1 : R(0.75, 1.2))); });
    const limb = (from, first, n, dir, len, w0) => { const o = at(from), q = path(n, len * 1.5); for (let i = 0; i < n; i++) { const k = i / (n - 1); set(first + i, o[0] + dir[0] * len * k, o[1] + (dir[1] * len * k) / 0.15 + q[i][0], o[2] + (dir[2] * len * k) / 0.15 + q[i][1], w0 * o[3] * (1 - 0.92 * k) * (calm ? 1 : R(0.8, 1.2))); } };
    for (let b = 0; b < ARMS; b++) {
      const from = Math.round(calm ? R(MAIN * 0.5, MAIN * 0.8) : R(4, MAIN - 12)), x = from / MAIN, turn = R(0, TAU), lean = calm ? R(0.3, 0.7) : R(0.35, 1), first = MAIN + b * (SIDE + TWIG), go = [Math.cos(lean), Math.sin(lean) * Math.cos(turn), Math.sin(lean) * Math.sin(turn)], len = calm ? (1 - x) * R(0.8, 1.1) : R(0.1, 0.42) * (1.1 - 0.6 * x); limb(from, first, SIDE, go, len, 0.5);
      const t2 = turn + R(-1.4, 1.4), l2 = R(0.3, 1.1); limb(first + Math.round(R(2, 5)), first + SIDE, TWIG, [Math.cos(l2), Math.sin(l2) * Math.cos(t2), Math.sin(l2) * Math.sin(t2)], len * R(0.3, 0.6), 0.55);
    }
  }
  return out;
}

export function createVolt({ THREE, scene, camera, aim, look, land, drop, feet, inside, foes = () => [], onTouch = () => {}, onBeam = () => {}, onNoise = () => {}, warm = () => {}, reach = () => 22 }) {
  const V = () => new THREE.Vector3(), v = V(), w = V(), u = V(), a0 = V(), b0 = V(), q = new THREE.Quaternion(), q2 = new THREE.Quaternion();
  const mid = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), soft = (a, b, x) => { x = mid((x - a) / (b - a)); return x * x * (3 - 2 * x); }, rnd = (a, b) => a + Math.random() * (b - a), MORE = matchMedia('(pointer: coarse)').matches ? 0.65 : 1;
  let T = 0;
  // ------------------------------------------------------------------ balls and bursts: flat pictures turned to the eye, all of a kind drawn at once
  function quad(more, cap, vs, fs, order) {
    const g = new THREE.InstancedBufferGeometry(), at = {}; g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    for (const [k, n] of Object.entries(more)) { at[k] = new THREE.InstancedBufferAttribute(new Float32Array(cap * n), n); at[k].setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, at[k]); } g.instanceCount = 0;
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uT: { value: 0 } }, vertexShader: vs, fragmentShader: NOISE + fs })); m.frustumCulled = false; m.renderOrder = order; m.visible = false; scene.add(m);
    let n = 0; const o = { m, last: 0, put(...l) { if (n >= cap) return; let i = 0; for (const [k, c] of Object.entries(more)) for (let j = 0; j < c; j++) at[k].array[n * c + j] = l[i++]; n++; }, done() { g.instanceCount = n; m.visible = n > 0; if (n) for (const k in at) at[k].needsUpdate = true; m.material.uniforms.uT.value = T; o.last = n; n = 0; } }; return o;
  }
  // a ball of plasma: dark inside, white hot in the middle, its threads (threads() below) and a soft light round it. c: the place and how big, s: its own number, how far it is lit
  const balls = quad({ c: 4, s: 2 }, 40, 'attribute vec4 c; attribute vec2 s; varying vec2 q; varying vec2 k; void main() { q = position.xy * 3.6; k = s; vec4 m = viewMatrix * vec4(c.xyz, 1.0); m.xy += q * c.w; gl_Position = projectionMatrix * m; }',
    `varying vec2 q; varying vec2 k; uniform float uT; void main() { float ft = floor(uT * 30.0 + k.x * 7.0), l = length(q), f = 0.8 + 0.2 * h1(mod(ft, 311.0)), n = n2(q * 2.3 + vec2(uT * 2.1 + k.x, -uT * 3.0)) - 0.5;
      float body = (1.0 - smoothstep(0.72, 1.06, l + n * 0.10)) * 0.72, core = exp(-pow((l + n * 0.10) / 0.36, 2.0)) * 1.8 * f + 0.42 * exp(-l * 2.0), skin = 0.42 * exp(-pow((l - 0.94) / 0.13, 2.0)) * (0.55 + n * 1.3), halo = 0.62 * f * exp(-max(0.0, l - 0.9) * 1.9) * smoothstep(0.75, 1.1, l) * (1.0 - smoothstep(2.4, 3.6, l));
      float w = clamp(1.0 - (1.0 - min(1.0, core)) * (1.0 - skin) * (1.0 - halo), 0.0, 1.0) * k.y; gl_FragColor = vec4(vec3(w), w + (1.0 - w) * body * k.y); }`, 12);
  // light with no shape of its own: round a strike (z 0, facing the eye) or on the ground under it (z 1). p: the place and how big, s: how strong, how much it darkens round itself, flat or not
  const glows = quad({ p: 4, s: 3 }, 60, 'attribute vec4 p; attribute vec3 s; varying vec2 q; varying vec3 k; void main() { q = position.xy; k = s; if (s.z > 0.5) gl_Position = projectionMatrix * viewMatrix * vec4(p.xyz + vec3(q.x, 0.0, q.y) * p.w, 1.0); else { vec4 m = viewMatrix * vec4(p.xyz, 1.0); m.xyz += normalize(-m.xyz) * min(0.6 * p.w, 0.25) * step(p.w, 1.2); m.xy += q * p.w; gl_Position = projectionMatrix * m; } }',
    `varying vec2 q; varying vec3 k; void main() { float l = length(q), e = 1.0 - smoothstep(0.55, 1.0, l), w = min(1.0, k.x * (k.z > 0.5 ? 0.62 * exp(-l * l * 5.5) : 1.15 * exp(-l * l * 26.0) + 0.42 * exp(-l * 4.2))) * e, d = k.y * e * exp(-l * l * 2.2); gl_FragColor = vec4(vec3(w), w + (1.0 - w) * d); }`, 11);
  // what stands behind him in his super: the air goes dark (as a camera sees it when lightning is in the picture) and his own light is in front of it
  const auras = quad({ p: 4, s: 2 }, 8, 'attribute vec4 p; attribute vec2 s; varying vec2 q; varying vec2 k; void main() { q = position.xy; k = s; vec3 c = p.xyz, e = normalize(vec3(cameraPosition.x - c.x, 0.0, cameraPosition.z - c.z)), r = vec3(e.z, 0.0, -e.x); vec3 P = c - e * 0.30 * p.w + r * q.x * p.w * 1.15 + vec3(0.0, 1.0, 0.0) * (q.y * 1.05 + 0.62) * p.w; gl_Position = projectionMatrix * viewMatrix * vec4(P, 1.0); }',
    `varying vec2 q; varying vec2 k; uniform float uT; void main() { float l = length(q), n = n2(q * 3.0 + vec2(0.0, -uT * 1.6)) - 0.5, e = 1.0 - smoothstep(0.35, 1.0, l + n * 0.25), h = q.y * 1.05 + 0.62, d = 0.40 * e * k.x * smoothstep(0.02, 0.42, h), w = 0.34 * k.y * exp(-pow(length(q * vec2(2.6, 1.35)), 2.0) * 1.6) * e * smoothstep(0.0, 0.3, h); gl_FragColor = vec4(vec3(w), w + (1.0 - w) * d); }`, 2);
  for (const l of [balls, glows, auras]) l.m.material.premultipliedAlpha = true;      // (white is light here, so it adds; only the dark covers)
  const pops = []; function boom(x, y, z, r, T1 = 0.3, flat = 0, who = null, dim = 0) { if (pops.length < 38) pops.push({ x, y, z, r, t: 0, T: T1, flat, dim, n: Math.floor(rnd(0, 99)), who, wx: who && who.e.x, wz: who && who.e.y }); }      // (`who`: it goes along with them, or a flash at a running hand would stay behind)
  // how bright a strike is, `k` of the way through it: at once, nearly out, again down the same path at `r`, and gone
  const strike = (k, r = 0.4) => (k < r * 0.55 ? 1 : k < r ? 0.28 : (1 - ((k - r) / (1 - r)) ** 1.6) * 0.92);
  // ------------------------------------------------------------------ the lightning itself: all of it in one go, one of the 48 shapes each
  const CAP = 420, I4 = (n) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(CAP * 4), 4); a.setUsage(THREE.DynamicDrawUsage); net.setAttribute(n, a); return a; }, net = new THREE.InstancedBufferGeometry(); let arcs = 0, arcsLast = 0;
  // drawn in pieces of 4 bends, one flat patch each; every dot of a patch is lit by how far it is from the nearest bit of the line, the 3 bends before and after the piece counted too
  // (so a bolt never tears or pinches where it turns, however near it is seen), and is drawn by the piece that bit belongs to, once
  { const K = [], J = [], E = [], ix = []; let v0 = 0; const strand = (first, n, arm, twig) => { for (let c = 0; c < n - 1; c += 4) { for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { K.push(first, n - 1, c); J.push(arm, twig); E.push(x, y); } ix.push(v0, v0 + 1, v0 + 2, v0, v0 + 2, v0 + 3); v0 += 4; } };
    strand(0, MAIN, -1, 0); for (let b = 0; b < ARMS; b++) { const f = MAIN + b * (SIDE + TWIG); strand(f, SIDE, (b + 0.5) / ARMS, 0); strand(f + SIDE, TWIG, (b + 0.5) / ARMS, 1); }
    net.setAttribute('position', new THREE.BufferAttribute(new Float32Array(v0 * 3), 3)); net.setAttribute('k', new THREE.BufferAttribute(new Float32Array(K), 3)); net.setAttribute('j', new THREE.BufferAttribute(new Float32Array(J), 2)); net.setAttribute('e', new THREE.BufferAttribute(new Float32Array(E), 2)); net.setIndex(ix); net.instanceCount = 0; }
  const iA = I4('a'), iB = I4('b'), iC = I4('c'), iD = I4('d'), FORM = new THREE.DataTexture(shapes(), POINTS, SHAPES + SOFT, THREE.RGBAFormat, THREE.FloatType); FORM.needsUpdate = true;
  const ribbon = new THREE.Mesh(net, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, premultipliedAlpha: true, uniforms: { uF: { value: FORM }, uPx: { value: 800 } },
    // a, b: from where to where, how thick the hot part is, how crooked; c: shape, how it is rolled about its line, how bright, black or not; d: how far it is bent out, how much of it branches (2 more: it lies flat, along the ground)
    vertexShader: `uniform sampler2D uF; uniform float uPx; attribute vec4 a, b, c, d; attribute vec3 k; attribute vec2 j, e; flat varying vec3 s[11]; flat varying vec4 z, m; varying vec3 at;
      vec3 X, E1, E2; float L, lie; vec4 form(float i) { return texelFetch(uF, ivec2(int(i + 0.5), int(c.x + 0.5)), 0); }
      vec3 put(vec4 t) { return mix(a.xyz, b.xyz, t.x) + (E1 * t.y + E2 * t.z) * b.w * L + d.xyz * 4.0 * clamp(t.x * (1.0 - t.x), 0.0, 0.25); }
      void main() { lie = step(1.5, d.w); float fork = d.w - lie * 2.0; gl_Position = vec4(0.0, 0.0, 2.0, 1.0); at = vec3(0.0, 0.0, 1.0); z = m = vec4(0.0); for (int i = 0; i < 11; i++) s[i] = vec3(0.0); if (j.x > 0.0 && fork < j.x + 0.22 * j.y) return;
        X = b.xyz - a.xyz; L = max(length(X), 1e-4); X /= L; vec3 up = abs(X.y) > 0.94 ? vec3(1.0, 0.0, 0.0) : vec3(0.0, 1.0, 0.0), s0 = normalize(cross(X, up)), t = cross(s0, X); float r = c.y * (1.0 - lie); E1 = s0 * cos(r) + t * sin(r); E2 = (t * cos(r) - s0 * sin(r)) * (1.0 - 0.93 * lie);
        mat4 M = projectionMatrix * viewMatrix; float wideOf = projectionMatrix[1][1] / projectionMatrix[0][0], px = 2.0 / uPx, R = 0.0; vec4 C0, C1;
        for (int i = 0; i < 11; i++) { vec4 f = form(k.x + clamp(k.z - 3.0 + float(i), 0.0, k.y)), C = M * vec4(put(f), 1.0); if (C.w < 0.03) return; s[i] = vec3(C.x / C.w * wideOf, C.y / C.w, a.w * f.w * projectionMatrix[1][1] / C.w); if (i == 3) C0 = C; if (i == 7) C1 = C; }
        vec2 u = s[7].xy - s[3].xy; float l = length(u); u = l > 1e-6 ? u / l : vec2(1.0, 0.0); vec2 v = vec2(-u.y, u.x), lo = vec2(1e6), hi = vec2(-1e6); for (int i = 3; i < 8; i++) { vec2 q = vec2(dot(s[i].xy, u), dot(s[i].xy, v)); lo = min(lo, q); hi = max(hi, q); R = max(R, max(s[i].z * 8.5, max(s[i].z, px * 0.62) + px * 1.7)); }
        vec2 q = mix(lo - R, hi + R, e * 0.5 + 0.5), p = u * q.x + v * q.y; vec4 C = e.x < 0.0 ? C0 : C1; gl_Position = vec4(p.x / wideOf * C.w, p.y * C.w, C.z, C.w); at = vec3(p * C.w, C.w);
        z = vec4((k.z - 3.0) / k.y, 1.0 / k.y, 3.0 - k.z, k.y - k.z + 3.0); m = vec4(c.z, c.w, j.x < 0.0 ? 1.0 : (0.62 - 0.14 * j.y) * c.z, j.x < 0.0 ? 0.0 : 0.75); }`,
    fragmentShader: `uniform float uPx; flat varying vec3 s[11]; flat varying vec4 z, m; varying vec3 at; vec2 p; float best = 1e6, who = -1.0, thin = 0.0;
      void near(float n, vec3 a, vec3 b) { if (n < z.z - 0.5 || n > z.w - 0.5) return; vec2 g = b.xy - a.xy, h = p - a.xy; float t = clamp(dot(h, g) / max(dot(g, g), 1e-12), 0.0, 1.0), far = length(h - g * t); if (far < best) { best = far; who = n + t * 0.999; thin = mix(a.z, b.z, t); } }
      void main() { p = at.xy / at.z; ${Array.from({ length: 10 }, (_, i) => `near(${i}.0, s[${i}], s[${i + 1}]);`).join(' ')}
      if (who < 3.0 || who >= 7.0) discard; float px = 2.0 / uPx, hot = max(thin, px * 0.62), wide = max(thin * 8.5, hot + px * 1.7), l = best / wide; if (l >= 1.0) discard;
      float along = z.x + z.y * who, B = m.x * min(1.0, pow(thin / hot, 0.6)) * m.z * (1.0 - m.w * along * along), y = hot / wide, core = 1.0 - smoothstep(y * 0.55, min(1.0, y * 1.45), l), e = 1.0 - l, glow = 0.55 * pow(e, 3.6) + 0.20 * e * e, dim = 0.16 * e;
      if (m.y > 0.5) { float w = glow * 0.5 * B * (1.0 - core), d = core * min(1.0, B * 1.5); gl_FragColor = vec4(vec3(w * (1.0 - d)), d + (1.0 - d) * w); } else { float w = min(1.0, 1.0 - (1.0 - core) * (1.0 - glow)) * min(1.0, B); gl_FragColor = vec4(vec3(w), w + (1.0 - w) * dim * B); } }` })); ribbon.frustumCulled = false; ribbon.renderOrder = 14; ribbon.visible = false; scene.add(ribbon);
  // his face stays clear to see: a channel that would cross it, seen from here, is left out (faces: where they are this moment, x y z and how big)
  const faces = [];
  function clears(ax, ay, az, bx, by, bz) {
    let k = 1; for (const f of faces) {
      let rx = f.x - camera.position.x, ry = f.y - camera.position.y, rz = f.z - camera.position.z; const l = Math.hypot(rx, ry, rz) || 1; rx /= l; ry /= l; rz /= l;
      const px = ax - f.x, py = ay - f.y, pz = az - f.z, dx = bx - ax, dy = by - ay, dz = bz - az, pr = px * rx + py * ry + pz * rz, dr = dx * rx + dy * ry + dz * rz, ux = px - pr * rx, uy = py - pr * ry, uz = pz - pr * rz, vx = dx - dr * rx, vy = dy - dr * ry, vz = dz - dr * rz;
      const t = mid(-(ux * vx + uy * vy + uz * vz) / (vx * vx + vy * vy + vz * vz || 1)); if (pr + t * dr > 0.04) continue; k = Math.min(k, soft(0.075, 0.12, Math.hypot(ux + t * vx, uy + t * vy, uz + t * vz) / f.s));
    } return k;
  }
  // one channel for this moment. hot: how thick its white part is; crook: how far it strays (a part of its length); fork: how much of it branches
  function arc(ax, ay, az, bx, by, bz, hot, crook, shape, roll, bright, dark, fork, dx = 0, dy = 0, dz = 0) { if (arcs >= CAP) return; if (faces.length) bright *= clears(ax, ay, az, bx, by, bz); if (bright < 0.02) return; const i = arcs++ * 4; let A = iA.array; A[i] = ax; A[i + 1] = ay; A[i + 2] = az; A[i + 3] = hot; A = iB.array; A[i] = bx; A[i + 1] = by; A[i + 2] = bz; A[i + 3] = crook; A = iC.array; A[i] = shape; A[i + 1] = roll; A[i + 2] = bright; A[i + 3] = dark; A = iD.array; A[i] = dx; A[i + 1] = dy; A[i + 2] = dz; A[i + 3] = fork; }
  const bolts = [], MANY = 300, kind = () => Math.floor(Math.random() * SHAPES), H = (x) => { const s = Math.sin(x * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
  // a strike from a to b. `by`: it goes along with him. wide: how thick; crook: how crooked; life: how long; dark: a black one; bend: how far it is bent out (a vector); fork: how much of it branches;
  // thick: so many strands side by side; lie: along the ground; land: a light where it ends
  function bolt(a, b, { wide = 0.006, crook = 0.15, life = 0.14, dark = Math.random() < 0.22, by = null, bend = null, fork = 0.4, thick = 1, weak = 1, lie = false, land: end = 0 } = {}) {
    if (dark) { thick = 1; wide *= 0.6; end = 0; } const at = { a: a.clone(), b: b.clone(), life, by, bx: by ? by.e.x : 0, by0: by ? feet(by) : 0, bz: by ? by.e.y : 0, bend: bend && bend.clone(), fork: fork + (lie ? 2 : 0), shape: kind(), roll: rnd(0, TAU), r: rnd(0.3, 0.55), dark: dark ? 1 : 0, weak, end };
    for (let i = 0; i < thick && bolts.length < MANY; i++) bolts.push({ ...at, t: 0, wide: i ? wide * rnd(0.3, 0.6) : wide, crook: i ? crook * rnd(0.75, 1.3) : crook, shape: i && i % 2 ? kind() : at.shape, roll: at.roll + (i ? rnd(-0.25, 0.25) : 0), end: i ? 0 : end });
  }
  function stepBolts(dt) {
    for (let m = bolts.length - 1; m >= 0; m--) {
      const b = bolts[m]; b.t += dt; if (b.t >= b.life) { bolts[m] = bolts[bolts.length - 1]; bolts.pop(); continue; } const e = strike(b.t / b.life, b.r), dx = b.by ? b.by.e.x - b.bx : 0, dy = b.by ? feet(b.by) - b.by0 : 0, dz = b.by ? b.by.e.y - b.bz : 0, n = b.bend;
      arc(b.a.x + dx, b.a.y + dy, b.a.z + dz, b.b.x + dx, b.b.y + dy, b.b.z + dz, b.wide * (0.55 + 0.45 * e), b.crook, b.shape, b.roll, e * b.weak, b.dark, b.fork, n ? n.x : 0, n ? n.y : 0, n ? n.z : 0); if (b.end) glows.put(b.b.x + dx, b.b.y + dy, b.b.z + dz, b.end, e, 0, 0);
    }
    arcsLast = arcs; net.instanceCount = arcs; ribbon.visible = arcs > 0; if (arcs) for (const x of [iA, iB, iC, iD]) { x.clearUpdateRanges(); x.addUpdateRange(0, arcs * 4); x.needsUpdate = true; } arcs = 0; ribbon.material.uniforms.uPx.value = Math.max(200, innerHeight * Math.min(2, devicePixelRatio || 1));
  }
  const any = (o) => o.set(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).normalize();
  // the threads of a ball: from its middle to its skin, wandering over it and climbing (they warm the air), each in another shape every few moments; some run over the skin, some leap off
  // it, and those that find a finger stay on it (`to`: the places they reach for)
  const G = V(), G2 = V(), face = (o, i, n, t) => o.set(Math.sin(i * 2.4 + n + Math.sin(t * 1.3 + i) * 0.8) * Math.sqrt(Math.max(0, 1 - (((i * 0.618 + n * 0.37 + t * 0.11) % 1) * 2 - 1) ** 2)), ((i * 0.618 + n * 0.37 + t * 0.11) % 1) * 2 - 1, Math.cos(i * 2.4 + n + Math.sin(t * 1.3 + i) * 0.8) * Math.sqrt(Math.max(0, 1 - (((i * 0.618 + n * 0.37 + t * 0.11) % 1) * 2 - 1) ** 2)));
  function threads(x, y, z, r, n, lit = 1, to = null) {
    if (r < 0.004) return; const N = Math.round(22 * MORE), hot = r * 0.013;
    for (let i = 0; i < N; i++) { const st = Math.floor(T * 13 + H(i + n) * 9), h = H(st * 1.7 + i * 5.3 + n), g = H(st + i * 3.1), b = lit * (0.45 + 0.55 * H(Math.floor(T * 34) + i * 7.7)); face(G, i, n, T); const R = r * (i % 5 === 4 ? 1.25 + 0.5 * g : 0.97); arc(x + G.x * r * 0.14, y + G.y * r * 0.14, z + G.z * r * 0.14, x + G.x * R, y + G.y * R, z + G.z * R, hot * (0.6 + 0.8 * g), 0.2, SHAPES + Math.floor(h * SOFT), h * 40, b, 0, 0.5); }
    for (let i = 0; i < 5 * MORE; i++) { const st = Math.floor(T * 17 + H(i * 3 + n) * 9), h = H(st * 2.3 + i * 9.1 + n), g = H(st * 0.7 + i + n); face(G, h * 40, n, T); face(G2, h * 40 + 0.45 + 0.3 * g, n, T); u.copy(G).add(G2).normalize().multiplyScalar(r * 0.28); arc(x + G.x * r, y + G.y * r, z + G.z * r, x + G2.x * r, y + G2.y * r, z + G2.z * r, hot * 0.9, i === 2 ? 0.2 : 0.16, i === 2 ? Math.floor(g * SHAPES) : SHAPES + Math.floor(g * SOFT), g * 40, lit * 0.9, i === 2 ? 1 : 0, i === 2 ? 0.6 : 0.3, u.x, u.y, u.z); }
    if (to) for (let i = 0; i < to.length; i++) { const st = Math.floor(T * 19 + i * 0.37), h = H(st * 1.9 + i * 4.7 + n); if (h < 0.3) continue; const p = to[i]; G.set(p.x - x, p.y - y, p.z - z); const l = G.length(); G.multiplyScalar(Math.min(0.98, r / Math.max(l, 1e-6))); arc(x + G.x, y + G.y, z + G.z, p.x, p.y, p.z, hot * 1.7, 0.16, Math.floor(H(h * 91) * SHAPES), h * 50, lit * (0.5 + 0.5 * h), 0, 0.3); }
  }
  function ball(x, y, z, r, n, lit = 1, to = null) { balls.put(x, y, z, r, n, lit); threads(x, y, z, r, n, lit, to); }
  // a few of them leap out of it
  const crackle = (c, r, n, by) => { for (let i = 0; i < n; i++) { any(a0); b0.copy(a0).applyAxisAngle(any(u), rnd(0.3, 1)).multiplyScalar(r * rnd(1.7, 3)).add(c); a0.multiplyScalar(r * 0.9).add(c); bolt(a0, b0, { wide: r * 0.034, life: rnd(0.07, 0.12), by, fork: 0.6 }); } };
  // over the ground: a fern of them creeping out from x, z (white, or black where it has burnt)
  function creep(x, z, R, n, { life = 0.2, dark = false, wide = 0.005, by = null } = {}) { if (dark) { wide *= 0.55; n = Math.ceil(n * 1.6); } const t0 = rnd(0, TAU); for (let i = 0; i < n; i++) { const A = t0 + ((i + rnd(-0.3, 0.3)) / n) * TAU, r = R * rnd(0.5, 1), X = x + Math.cos(A) * r, Z = z + Math.sin(A) * r; a0.set(x, land(x, z) - drop(x, z) + 0.035, z); b0.set(X, land(X, Z) - drop(X, Z) + 0.035, Z); bolt(a0, b0, { wide, weak: dark ? 0.5 : 1, crook: 0.14, life: life * rnd(0.7, 1.2), dark, by, fork: 1, lie: true }); } }
  // ------------------------------------------------------------------ the beam: one dense white stream, its edge never still; the arcs round it are drawn each moment (wrap)
  const tube = new THREE.BufferGeometry(); { const n = 72, k = new Float32Array(n * 4), ix = []; for (let i = 0; i < n; i++) { const x = (i / (n - 1)) ** 1.5; k.set([x, -1, x, 1], i * 4); if (i < n - 1) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); } tube.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 6), 3)); tube.setAttribute('k', new THREE.BufferAttribute(k, 2)); tube.setIndex(ix); }
  function ray() {
    const m = new THREE.Mesh(tube, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, premultipliedAlpha: true, uniforms: { uA: { value: V() }, uB: { value: V() }, uW: { value: 0 }, uT: { value: 0 } },
      vertexShader: `${NOISE} attribute vec2 k; uniform vec3 uA, uB; uniform float uW, uT; varying vec2 q; void main() { vec3 d = uB - uA; float L = max(length(d), 0.001); d /= L; float x = k.x * L; vec3 P = uA + d * x, s = normalize(cross(d, cameraPosition - P)); float w = uW * 1.9 * (0.40 + 0.60 * smoothstep(0.0, 0.6, x)); P += s * (k.y * w + (n2(vec2(x * 0.5 - uT * 19.0, 3.0)) - 0.5) * 0.12 * uW * smoothstep(0.2, 1.2, x)); q = vec2(x, k.y); gl_Position = projectionMatrix * viewMatrix * vec4(P, 1.0); }`,
      fragmentShader: `${NOISE} varying vec2 q; uniform float uT; void main() { float x = q.x - uT * 38.0, from = smoothstep(0.0, 0.35, q.x), f = 0.86 + 0.14 * h1(mod(floor(uT * 30.0), 211.0)), a = abs(q.y), e = 1.0 - a, rag = (n2(vec2(x * 0.8, q.y * 2.0 + 9.0)) - 0.5) * 0.14, body = 1.0 - smoothstep(0.12, 0.40, a + rag), thread = 0.35 * smoothstep(0.62, 0.9, n2(vec2(x * 0.9, q.y * 16.0 + uT * 3.0))) * (1.0 - smoothstep(0.1, 0.34, a));
        float glow = (0.75 * exp(-a * a * 9.0) + 0.22 * e) * e * f, w = min(1.0, 1.0 - (1.0 - body) * (1.0 - glow)) * (1.0 - thread * 0.6) * from; gl_FragColor = vec4(vec3(w), w + (1.0 - w) * 0.30 * e * from); }` })); m.frustumCulled = false; m.renderOrder = 11; m.visible = false; scene.add(m); return m;
  }
  // the fine arcs wound round it: five strands (one or two of them black) that go from place to place along it, other places every few moments
  function wrap(A, d, L, low1, r, lit) {
    u.set(-d.z, 0, d.x).normalize(); w.crossVectors(u, d); const st = Math.floor(T * 22);
    for (let k = 0; k < (MORE < 1 ? 4 : 6); k++) { const s1 = st + k * 17.3 + Math.floor((st + k) / 2) * 3.1, black = k === 2 ? 1 : 0, turn = H(s1) * TAU, way = k % 2 ? 1 : -1; let x = 0.02, th = turn, n = 0, R = r * 0.25; G.copy(A).addScaledVector(d, x).addScaledVector(u, Math.cos(th) * R).addScaledVector(w, Math.sin(th) * R); G.y -= low1 * x;
      while (x < Math.min(L, 15) && n < 12) { const y = Math.min(L, x + 0.45 + 1.1 * H(s1 + n * 2.7) + x * 0.08), t2 = th + way * (0.7 + 1.5 * H(s1 + n * 5.1)); R = r * (0.55 + 0.8 * H(s1 + n * 8.3)); G2.copy(A).addScaledVector(d, y).addScaledVector(u, Math.cos(t2) * R).addScaledVector(w, Math.sin(t2) * R); G2.y -= low1 * y; arc(G.x, G.y, G.z, G2.x, G2.y, G2.z, black ? 0.0026 : 0.0046, 0.11, Math.floor(H(s1 + n * 3.3) * SHAPES), th * 9, lit * (0.6 + 0.4 * H(st + k)), black, 0.35); G.copy(G2); x = y; th = t2; n++; } }
  }
  // ------------------------------------------------------------------ him
  const all = new Map(), flying = [], V4 = () => new THREE.Vector4(0, 0, 0, 0); let shown = false;
  // the light his electricity throws on himself (draft-kairi.js puts it on his clothes, skin and hair): the four strongest places, and how far each goes
  const shine = (s, x, y, z, much) => { if (much < 0.02) return; let o = s.L[s.li % 4]; if (s.li >= 4) { o = s.L.reduce((a, b) => (b.w < a.w ? b : a)); if (o.w > much) return; } o.set(x, y, z, much); s.li++; }, jitter = (n) => 0.65 + 0.35 * H(Math.floor(T * 27) + n * 3.7);
  // the tips of the fingers of a hand, for the threads of the ball that lies in it
  const FT = Array.from({ length: 10 }, V), tips = (p, s, n) => { if (!n.startsWith('hand')) return null; const sf = n.slice(4), o = []; TIPS.forEach((f, i) => { const v1 = FT[(sf === '_L' ? 5 : 0) + i]; if (spot(p, s, f + sf, v1)) o.push(v1); }); return o; };
  const of = (p) => { let s = all.get(p); if (!s || s.body !== p.body) { s = { body: p.body, was: -1, h: null, orbs: null, held: 0, grown: 0, hot: 0, up: -1, beam: null, mine: [], spit: 0, ring: 0, gust: 0, big: 0, flash: 0, L: [V4(), V4(), V4(), V4()], li: 0, B: {}, tilt: 0 }; all.set(p, s); } return s; };
  const bone = (p, s, n) => s.B[n] || (s.B[n] = p.body.getObjectByName(n));
  // where a ball of that size (the model's metres) lies: on his open palm, or on the ground at the tip of his shoe
  function seat(p, s, n, r, out) {
    const b = bone(p, s, n), k = p.size / K; if (!b) return false; b.updateWorldMatrix(true, false);
    if (n.startsWith('hand')) { const h = HOLD[n]; out.set(h.at[0] + h.n[0] * r, h.at[1] + h.n[1] * r, h.at[2] + h.n[2] * r).applyMatrix4(b.matrixWorld); return true; }
    const g = feet(p) - drop(p.e.x, p.e.y); out.fromArray(HOLD[n]).applyMatrix4(b.matrixWorld);
    if (out.y > g + 0.14 * p.size) { w.set(0, 0, 1).transformDirection(b.matrixWorld); out.addScaledVector(w, r * k); } else { const c = Math.cos(p.e.face) * r * k, z = Math.sin(p.e.face) * r * k, sd = n === 'toe_R' ? 0.55 : -0.55; out.x += c * 0.9 - z * sd; out.z += z * 0.9 + c * sd; out.y = Math.max(out.y, g + r * k); } return true;
  }
  // a ball that lies in his hand or by his foot: its threads, its light on him and on the ground (its place is in v)
  function held(p, s, n, r, id, lit) { const x = v.x, y = v.y, z = v.z; ball(x, y, z, r, id, lit, tips(p, s, n)); glows.put(x, y, z, r * 4.2, 0.28 * lit * jitter(id), 0.10, 0); shine(s, x, y, z, (r / 0.064) * lit * jitter(id)); if (n[0] === 't') glows.put(x, floorOf(p) + 0.04, z, 0.55, 0.75 * lit * jitter(id + 1), 0, 1); }
  const spot = (p, s, n, out) => { const b = bone(p, s, n); if (!b) return false; b.updateWorldMatrix(true, false); b.getWorldPosition(out); return true; };
  const limb = () => LIMBS[Math.floor(Math.random() * (LIMBS.length - 3))], floorOf = (p) => feet(p) - drop(p.e.x, p.e.y);
  // an arm that keeps its ball while the rest of him walks, runs and stands (from the end of attack_orbs)
  function arms(p) {
    if (p.over.hold_R) return; const c = p.acts.attack_orbs.getClip();
    for (const sf of ['_R', '_L']) { const tr = c.tracks.filter((t) => t.name.endsWith(`${sf}.quaternion`) && /^(clav|shalf|uarm|ehal|farm|hand|f[iprmt]\d)/.test(t.name)).map((t) => { const at = [...t.createInterpolant(new Float32Array(4)).evaluate(c.duration)]; return new THREE.QuaternionKeyframeTrack(t.name, [0, 1], [...at, ...at]); }); const act = p.mixer.clipAction(new THREE.AnimationClip(`hold${sf}`, 1, tr)); act.timeScale = 0; p.over[`hold${sf}`] = { act, k: 0, hips: null }; }
  }
  // each moment before he is moved: what was bent for the aim goes back
  function before(p) {
    const s = all.get(p); if (s) { for (const [b, r] of s.mine) b.quaternion.copy(r); s.mine.length = 0; } if (!p.over || !p.acts || !p.acts.attack_orbs) return; arms(p);
    const o = s && s.orbs, t = p.hit && p.hit.mv === 'attack_orbs' ? p.hit.t : 9; p.holds = o && t > 0.84 ? { hold_R: !!o[0], hold_L: !!o[1] } : null;
  }
  function throwBall(p, s, n, big, side) {
    if (!seat(p, s, n, big ? LARGE : SMALL, v)) return; const to = aim(p).clone(), f = aim(p).foot; if (f) to.y = Math.max(to.y, land(f.x, f.z) + 0.1); const d = V().copy(to).sub(v), L = mid(d.length(), 0.6, Math.max(24, reach(p, big ? 'second' : 'basic') + 2)); d.normalize(); to.copy(v).addScaledVector(d, L);
    flying.push({ p, mv: p.hit.mv, big, n: rnd(0, 50), from: v.clone(), to, d, L, t: 0, T: L / (big ? 15 : 18), pos: v.clone(), was: v.clone(), side, r0: ((big ? LARGE : SMALL) * p.size) / K, r: big ? 0.27 : 0.085, spit: 0 });
    boom(v.x, v.y, v.z, big ? 0.62 : 0.36, 0.14, 0, p, 0.1); s.flash = Math.max(s.flash, big ? 1 : 0.6); for (let i = 0; i < (big ? 9 : 5) * MORE; i++) { b0.copy(v).addScaledVector(d, -rnd(0.05, 0.5)); b0.x += rnd(-0.3, 0.3); b0.y += rnd(-0.3, 0.3); b0.z += rnd(-0.3, 0.3); bolt(v, b0, { wide: big ? 0.006 : 0.0045, fork: 0.7 }); } onNoise(big ? 'power_throw' : 'power_fly', v.x, v.z, big ? 0.55 : 0.3);
  }
  function burst(x, y, z, big) {
    boom(x, y, z, big ? 1.5 : 0.8, big ? 0.34 : 0.22, 0, null, 0.22); const g = land(x, z) - drop(x, z), low1 = y - g < 1.6; if (low1) { boom(x, g + 0.05, z, big ? 2 : 1, big ? 0.4 : 0.26, 1); if (big) { creep(x, z, 1.25, Math.round(9 * MORE), { wide: 0.008, life: 0.26 }); creep(x, z, 0.85, 4, { dark: true, life: 0.5, wide: 0.008 }); } }
    for (let i = 0; i < (big ? 22 : 9) * MORE; i++) { a0.set(x, y, z); any(b0).multiplyScalar(rnd(0.3, 1) * (big ? 1.1 : 0.55)).add(a0); const main = i < (big ? 4 : 2); b0.y = Math.max(b0.y, g + 0.03); bolt(a0, b0, { wide: main ? (big ? 0.013 : 0.008) : rnd(0.0025, 0.005), life: rnd(0.1, big ? 0.28 : 0.2), thick: main && big ? 2 : 1, fork: 0.75, land: low1 && b0.y < g + 0.05 ? 0.16 : 0 }); }
  }
  function stepFlying(dt) {
    for (let i = flying.length - 1; i >= 0; i--) {
      const a = flying[i]; a.t += dt; const k = mid(a.t / a.T); a.was.copy(a.pos); let end = k >= 1;
      // the two of them wind round one another and come together on the mark; a big one goes nearly straight
      const th = k * TAU * (a.big ? 0.5 : 1) * a.side, out = Math.sin(Math.PI * k) * Math.min(a.L * 0.07, a.big ? 0.22 : 0.42); u.set(-a.d.z, 0, a.d.x).normalize(); w.crossVectors(u, a.d); a.pos.lerpVectors(a.from, a.to, k).addScaledVector(u, Math.cos(th) * a.side * out).addScaledVector(w, Math.sin(th) * a.side * out);
      const m = Math.max(1, Math.ceil(a.pos.distanceTo(a.was) / 0.14)), at = V(); let hit = null;
      for (let j = 1; j <= m && !hit; j++) { at.lerpVectors(a.was, a.pos, j / m); for (const f of foes(a.p)) if (inside(f, at, a.big ? 0.34 : 0.18)) { hit = f; break; } if (!hit && a.t > 0.05 && land(at.x, at.z) > at.y) { end = true; a.pos.copy(at); break; } }
      if (hit) { a.pos.copy(at); end = true; } const X = a.pos.x, Y = a.pos.y - drop(a.pos.x, a.pos.z) * mid(a.t * 4), Z = a.pos.z;
      if (end) { burst(X, Y, Z, a.big); if (hit) onTouch(a.p, hit, a.mv, a.big); onNoise('power_burst', X, Z, a.big ? 0.5 : 0.22); flying.splice(i, 1); continue; }
      const r = a.r0 + (a.r - a.r0) * soft(0, 0.12, a.t); ball(X, Y, Z, r, a.n); glows.put(X, Y, Z, r * 5, 0.30 * jitter(a.n), 0.16, 0);
      // its tail: the air it came through still lit, a few strands back along its way; and near the ground or anything else it leaps over to it
      const back = Math.min(a.t * (a.big ? 15 : 18), a.big ? 1.5 : 1.05); for (let j = 0; j < 4; j++) { const st = Math.floor(T * 26 + j * 0.31), h = H(st * 1.3 + j * 7.1 + a.n), l = back * (0.45 + 0.55 * h); arc(X - a.d.x * r * 0.6, Y - a.d.y * r * 0.6, Z - a.d.z * r * 0.6, X - a.d.x * l + (h - 0.5) * 0.12, Y - a.d.y * l + (H(h * 77) - 0.5) * 0.14, Z - a.d.z * l + (H(h * 31) - 0.5) * 0.12, r * (j ? 0.035 : 0.06), 0.07, Math.floor(H(h * 57) * SHAPES), h * 60, 0.5 + 0.5 * h, j === 3 ? 1 : 0, 0.45); }
      const g = land(X, Z) - drop(X, Z); if (Y - g < 1.7) glows.put(X, g + 0.04, Z, a.big ? 1.3 : 0.8, (a.big ? 0.6 : 0.42) * jitter(a.n + 2) * (1 - (Y - g) / 1.7), 0, 1); a.spit += dt * 22 * MORE; v.set(X, Y, Z); while (a.spit > 1) { a.spit--; if (Math.random() < 0.45 && Y - g < 1.5) { b0.set(X + rnd(-0.5, 0.5), 0, Z + rnd(-0.5, 0.5)); b0.y = land(b0.x, b0.z) - drop(b0.x, b0.z) + 0.03; bolt(v, b0, { wide: 0.0045, life: 0.09, fork: 0.5, land: 0.14 }); } else crackle(v, r, 1, null); }
    }
  }
  // the beam, for whoever has it on
  function stepBeam(p, s, dt) {
    const h = p.hit, mv = h ? h.mv : '', on = (mv === 'attack_beam' && h.t >= BEAM.on) || (mv === 'attack_zap' && h.t >= BEAM.on && h.t < BEAM.off); if (!on && !s.beam) return;
    if (!s.beam) { s.beam = { m: ray(), w: 0, t: 0, since: 0, tick: 0, ring: 0, spit: 0, n: rnd(0, 9), d: V().set(Math.cos(p.e.face), 0, Math.sin(p.e.face)), end: V() }; }
    const B = s.beam, U = B.m.material.uniforms, b = bone(p, s, 'hand_R'); B.w += ((on ? 1 : 0) - B.w) * (1 - Math.exp(-dt * (on ? 26 : 22))); if (!b || (!on && B.w < 0.04)) { scene.remove(B.m); B.m.material.dispose(); s.beam = null; return; }
    b.updateWorldMatrix(true, false); const A = U.uA.value.fromArray(HOLD.hand_R.palm).applyMatrix4(b.matrixWorld);
    if (on) { const to = look(p); B.d.copy(to).sub(A); if (B.d.lengthSq() < 0.5) B.d.set(Math.cos(p.e.face), 0, Math.sin(p.e.face)); B.d.normalize(); }
    A.addScaledVector(B.d, (0.045 * p.size) / K); const most = reach(p, 'power'); let L = most; for (let x = 0.6; x < most; x += 0.16) if (land(A.x + B.d.x * x, A.z + B.d.z * x) > A.y + B.d.y * x) { L = x; break; }
    const E = U.uB.value.copy(A).addScaledVector(B.d, L), far = L > most - 0.3; B.end.copy(E); E.y -= drop(E.x, E.z);
    if (on) {
      if (!B.since) { boom(A.x, A.y, A.z, 1.1, 0.2, 0, p, 0.2); B.tick = 0; for (let i = 0; i < 14 * MORE; i++) { b0.copy(A).addScaledVector(B.d, rnd(0.1, 1)); b0.x += rnd(-0.55, 0.55); b0.y += rnd(-0.45, 0.55); b0.z += rnd(-0.55, 0.55); bolt(A, b0, { wide: i < 3 ? 0.009 : 0.004, fork: 0.8 }); } } B.since += dt;
      B.tick -= dt; const bite = B.tick <= 0; if (bite) { B.tick += BEAM.tick; onBeam(p, A, B.end, mv); }
      // where it strikes: a light too bright to look into, the ground lit round it, arcs running off over the ground and up into the air
      if (!far) { const gy = land(E.x, E.z) - drop(E.x, E.z); glows.put(E.x, E.y + 0.04, E.z, 0.9, 1.05 * jitter(5), 0.2, 0); glows.put(E.x, gy + 0.05, E.z, 2.3, 0.9 * jitter(6), 0, 1); if ((B.ring -= dt) <= 0) { B.ring = 0.10; creep(E.x, E.z, rnd(0.7, 1.3), 3, { wide: 0.006, life: 0.16 }); creep(E.x, E.z, rnd(0.5, 0.9), 1, { dark: true, life: 0.4 }); } }
      B.spit += dt * 34 * MORE; while (B.spit > 1) { B.spit--; if (!far && Math.random() < 0.6) { any(b0).multiplyScalar(rnd(0.25, 0.9)).add(E); b0.y = Math.max(b0.y, land(b0.x, b0.z) - drop(b0.x, b0.z) + 0.03); bolt(E, b0, { wide: 0.0045, life: 0.11, fork: 0.8 }); } else { const x = rnd(0.1, Math.min(L, 7)), y = drop(E.x, E.z) * (x / L); a0.copy(A).addScaledVector(B.d, x); a0.y -= y; any(b0).multiplyScalar(rnd(0.2, 0.55)).add(a0).addScaledVector(B.d, 0.3); bolt(a0, b0, { wide: 0.0035, life: 0.09, fork: 0.7 }); } }
    }
    // at his palm: white heat, and his fingers are in it; all along it arcs that wind round it
    glows.put(A.x, A.y, A.z, 0.34 * B.w * (1 + 0.8 * Math.exp(-B.since * 10)), 0.95 * jitter(1) * B.w, 0.12, 0); threads(A.x, A.y, A.z, 0.055 * B.w, B.n, B.w, tips(p, s, 'hand_R')); wrap(A, B.d, L, drop(E.x, E.z) / L, 0.15 * B.w, B.w); shine(s, A.x, A.y, A.z, 1.5 * B.w * jitter(1));
    { const n = 4; for (let i = 0; i < n; i++) { const x = 0.8 + i * 1.7; if (x > L) break; const gx = A.x + B.d.x * x, gz = A.z + B.d.z * x, gy = land(gx, gz) - drop(gx, gz), up = A.y + B.d.y * x - gy; if (up < 2.4) glows.put(gx, gy + 0.05, gz, 1.5, 0.42 * B.w * jitter(i + 9) * (1 - up / 2.4), 0, 1); } }
    B.t += dt; U.uT.value = B.t; U.uW.value = 0.21 * B.w * (1 + 0.7 * Math.exp(-B.since * 9)) * (mv === 'attack_zap' ? 0.85 : 1); B.m.visible = true;
  }
  const shaken = new Map();      // whoever is stunned: lightning over them
  function stun(who, secs) { shaken.set(who, Math.max(secs, shaken.get(who) || 0)); }
  function change(p, s) {
    s.up = 0; s.flash = 2; const x = p.e.x, z = p.e.y, y = floorOf(p), h = p.size, st = (f) => y + h * f; boom(x, st(0.55), z, h * 2.4, 0.42, 0, p, 0.5); boom(x, y + 0.05, z, h * 3, 0.6, 1);
    creep(x, z, h * 2, Math.round(16 * MORE), { wide: 0.008, life: 0.34 }); creep(x, z, h * 1.4, Math.round(9 * MORE), { wide: 0.008, life: 0.55, dark: true });
    for (let i = 0; i < 11 * MORE; i++) { const A = rnd(0, TAU), r = rnd(0.8, 1.9) * h, X = x + Math.cos(A) * r, Z = z + Math.sin(A) * r, sky = i % 3 === 2; a0.set(x + Math.cos(A) * 0.15 * h, st(rnd(0.35, 0.85)), z + Math.sin(A) * 0.15 * h); b0.set(X, sky ? st(rnd(1, 2)) : land(X, Z) - drop(X, Z) + 0.03, Z); bolt(a0, b0, { wide: rnd(0.007, 0.012), life: rnd(0.16, 0.36), crook: 0.16, fork: 0.9, thick: 3, dark: i % 6 === 5, land: sky ? 0 : 0.3 }); }
    for (let i = 0; i < 34 * MORE; i++) { any(b0); b0.y = b0.y * 0.8 + 0.3; a0.copy(b0).multiplyScalar(0.18 * h); b0.multiplyScalar(rnd(0.5, 1.3) * h); a0.x += x; a0.z += z; a0.y += st(0.6); b0.x += x; b0.z += z; b0.y = Math.max(y + 0.03, b0.y + st(0.6)); bolt(a0, b0, { wide: rnd(0.002, 0.0045), life: rnd(0.08, 0.26), crook: 0.13, fork: 1 }); } onNoise('power_burst', x, z, 0.8); onNoise('slam', x, z, 0.5);
  }
  // each moment, after he has been moved
  function update(p, dt) {
    const s = of(p), h = p.hit, mv = h ? h.mv : '', t = h ? h.t : -1; if (!shown) { shown = true; const m = ray(); warm([balls.m, glows.m, auras.m, ribbon, m]); scene.remove(m); }
    for (const o of s.L) o.w = 0; s.li = 0; if (h !== s.h) { s.h = h; s.was = -1; } const past = (x) => t >= x && s.was < x, k = p.size / K, X = p.e.x, Z = p.e.y, y = floorOf(p);
    // the two balls of his basic attack: the spark between his hands, then one on each palm
    if (mv === 'attack_volt') ['hand_R', 'hand_L'].forEach((n, i) => {
      const go = VOLT.attack_volt.go[i]; if (past(go)) { throwBall(p, s, n, false, i ? -1 : 1); return; } if (t >= go || t < 0.05) return;
      const r = SMALL * soft(0.05, 0.2, t); if (!seat(p, s, n, r, v)) return; held(p, s, n, r * k, i * 7 + 1, 1); if (Math.random() < dt * 14 * MORE) crackle(v, r * k, 1, p); if (i && t < 0.26) { const st = Math.floor(T * 24), h = H(st); if (seat(p, s, 'hand_R', r, a0)) for (let j = 0; j < 3; j++) arc(v.x, v.y, v.z, a0.x, a0.y, a0.z, j ? 0.0014 : 0.0034, 0.16, Math.floor(H(h * 31 + j) * SHAPES), h * 40 + j, 0.6 + 0.4 * H(st * 3 + j), j === 2 ? 1 : 0, 0.4); }
    });
    if (mv === 'attack_orbs' && past(0.12)) { s.orbs = [1, 1, 1, 1]; s.held = 0; s.grown = 0; }
    if (s.orbs) {
      s.held += dt; const growing = mv === 'attack_orbs', [g0, g1] = VOLT.attack_orbs.grow, now = NUM[mv]; s.grown = growing ? Math.max(s.grown, mid((t - g0) / (g1 - g0))) : Math.min(1, s.grown + dt * 3);
      if (growing && Math.random() < dt * 50 * MORE) { const A = rnd(0, TAU), f = rnd(0.5, 0.9); a0.set(X + Math.cos(A) * f, y + 0.03, Z + Math.sin(A) * f); if (seat(p, s, SPOTS[Math.floor(rnd(0, 4))], LARGE, v)) bolt(a0, v, { wide: 0.005, life: 0.11, by: p, fork: 0.5 }); }
      SPOTS.forEach((n, i) => { if (!s.orbs[i]) return; if (now === i && past(VOLT[mv].go)) { s.orbs[i] = 0; throwBall(p, s, n, true, i % 2 ? -1 : 1); return; } const r = LARGE * s.grown * (0.985 + 0.015 * Math.sin(T * 9 + i)); if (r > 0.002 && seat(p, s, n, r, v)) { held(p, s, n, r * k, i * 5 + 2, 1); if (Math.random() < dt * 9 * MORE) { if (n[0] === 't' && Math.random() < 0.6) { const A = rnd(0, TAU), f = rnd(0.25, 0.6); b0.set(v.x + Math.cos(A) * f, 0, v.z + Math.sin(A) * f); b0.y = land(b0.x, b0.z) - drop(b0.x, b0.z) + 0.03; bolt(v, b0, { wide: 0.004, life: 0.12, by: p, land: 0.1, fork: 0.5 }); } else crackle(v, r * k, 1, p); } } });
      // left alone too long they go out; his super takes them in
      const taken = mv === 'attack_power' && t > 0.6; if (s.held > ORBS.wait + 1 || taken) { SPOTS.forEach((n, i) => { if (s.orbs[i] && seat(p, s, n, LARGE, v)) { boom(v.x, v.y, v.z, 0.5, 0.2, 0, null, 0.1); if (taken && spot(p, s, 'chest', a0)) bolt(v, a0, { wide: 0.012, life: 0.24, by: p, thick: 3 }); } }); s.orbs = null; } else if (!s.orbs.some(Boolean)) s.orbs = null;
    }
    // the super: drawn in from all round, and out
    if (mv === 'attack_power') {
      if (t < SUPER.at && t > 0.08) { s.spit += dt * (20 + 70 * t) * MORE; while (s.spit > 1) { s.spit--; const A = rnd(0, TAU), r = rnd(0.7, 1.5) * p.size; a0.set(X + Math.cos(A) * r, y + (Math.random() < 0.6 ? 0.03 : rnd(0.3, 1.3) * p.size), Z + Math.sin(A) * r); if (spot(p, s, limb(), b0)) bolt(a0, b0, { wide: rnd(0.003, 0.008), life: rnd(0.08, 0.16), by: p, fork: 0.7 }); } const c = t / SUPER.at; glows.put(X, y + 0.05, Z, 1.2 + c, 0.55 * c * jitter(3), 0, 1); auras.put(X, y, Z, p.size, 0.8 * c, 0.6 * c * jitter(4)); if (spot(p, s, 'chest', a0)) shine(s, a0.x, a0.y, a0.z, c * jitter(4)); if ((s.ring -= dt) <= 0) { s.ring = 0.16; creep(X, Z, 0.6 + t, 3, { by: p }); } }
      if (past(SUPER.at)) change(p, s);
    }
    if (s.up >= 0) {
      s.up += dt; const over = s.up > SUPER.long; s.hot += ((over ? 0 : 1) - s.hot) * (1 - Math.exp(-dt * (over ? 7 : 22))); if (over && s.hot < 0.02) { s.up = -1; s.hot = 0; }
      // it comes in gusts: a crowd of strikes, then nearly none, then a big one down to the ground (about to be over, it stutters)
      const low1 = s.up > SUPER.long - 1.4 && Math.sin(T * 26) > 0.2 ? 0.35 : 1, g = 0.35 + 0.65 * soft(0.25, 0.75, H(Math.floor(T * 5)) * (1 - (T * 5) % 1) + H(Math.floor(T * 5) + 1) * ((T * 5) % 1)), lit = s.hot * low1; s.gust = g; s.big = Math.max(0, s.big - dt * 6);
      { const c = bone(p, s, 'head'); if (c) { c.updateWorldMatrix(true, false); v.set(0, 0.09, 0.07).applyMatrix4(c.matrixWorld); faces.push({ x: v.x, y: v.y, z: v.z, s: p.size }); } }
      auras.put(X, y, Z, p.size, 0.85 * s.hot, lit * (0.35 + 0.35 * g * jitter(1) + 0.5 * s.big)); glows.put(X, y + 0.05, Z, 1.5 * p.size, lit * (0.30 + 0.35 * g * jitter(2) + 0.6 * s.big), 0, 1);
      for (let i = 0; i < 3; i++) if (spot(p, s, LIMBS[Math.floor(H(Math.floor(T * 11) + i * 13.7) * LIMBS.length)], a0)) shine(s, a0.x, a0.y, a0.z, lit * (0.35 + 0.75 * g * H(Math.floor(T * 25) + i) + s.big * 0.8));
      for (let i = 0; i < 20 * MORE; i++) {      // a brush of them, thin as hair, always there: off his hands, shoulders, head and feet
        const st = Math.floor(T * 21 + i * 0.37), h1 = H(st * 1.7 + i * 5.9), h2 = H(st * 2.9 + i * 3.3), h3 = H(st * 4.1 + i * 8.7), n = LIMBS[Math.floor(h1 * LIMBS.length)]; if (!spot(p, s, n, a0)) continue; const A = h2 * TAU, l = (0.12 + 0.42 * h3 * h3 + 0.12 * g) * p.size, cx = Math.cos(A), cz = Math.sin(A), sk = (n === 'chest' || n === 'hips' || n === 'head' ? 0.11 : 0.045) * p.size, up = H(h3 * 91) * 1.5 - 0.4;
        a0.x += cx * sk; a0.z += cz * sk; arc(a0.x, a0.y, a0.z, a0.x + cx * l, Math.max(y + 0.03, a0.y + up * l), a0.z + cz * l, 0.0016 + 0.0016 * h2, 0.16, Math.floor(H(h2 * 57) * SHAPES), h1 * 50, lit * (0.35 + 0.6 * h3), i === 7 ? 1 : 0, 0.95);
      }
      s.spit += dt * 130 * MORE * lit * g; while (s.spit > 1) {
        s.spit--; const n = limb(), c = Math.random(); if (!spot(p, s, n, a0)) continue; const ox = a0.x - X, oz = a0.z - Z, ol = Math.hypot(ox, oz) || 1, sk = 0.085 * p.size; a0.x += (ox / ol) * sk * rnd(0.2, 1) + rnd(-0.04, 0.04); a0.z += (oz / ol) * sk * rnd(0.2, 1) + rnd(-0.04, 0.04); a0.y += rnd(-0.08, 0.08);
        // over his clothes, from one place to another; out into the air, thin as hair; down to the ground
        if (c < 0.42) { if (!spot(p, s, limb(), b0)) continue; if (a0.distanceTo(b0) < 0.15) continue; u.copy(a0).add(b0).multiplyScalar(0.5); u.x -= X; u.z -= Z; u.y = 0; u.multiplyScalar(rnd(0.06, 0.15) / (u.length() || 1)).setY(rnd(-0.06, 0.08)); bolt(a0, b0, { wide: rnd(0.0025, 0.0055), life: rnd(0.09, 0.17), by: p, bend: u, crook: 0.2, fork: 0.7 }); } else if (c < 0.86) { any(b0); b0.y = b0.y * 0.7 + 0.35; b0.x += ox / ol; b0.z += oz / ol; b0.normalize().multiplyScalar(rnd(0.25, 0.8) * p.size).add(a0); bolt(a0, b0, { wide: rnd(0.002, 0.0045), life: rnd(0.07, 0.15), by: p, fork: 0.95 }); } else { const A = rnd(0, TAU), r = rnd(0.45, 1.15); b0.set(X + Math.cos(A) * r, 0, Z + Math.sin(A) * r); b0.y = land(b0.x, b0.z) - drop(b0.x, b0.z) + 0.03; bolt(a0, b0, { wide: rnd(0.004, 0.007), life: rnd(0.1, 0.18), by: p, fork: 0.6, land: 0.2 }); }
      }
      if ((s.ring -= dt) <= 0) { s.ring = rnd(0.3, 0.75); const A = rnd(0, TAU), r = rnd(0.8, 1.6), bx = X + Math.cos(A) * r, bz = Z + Math.sin(A) * r; if (lit > 0.5 && spot(p, s, Math.random() < 0.5 ? 'hand_L' : 'chest', a0)) { s.big = 1; a0.x += Math.cos(A) * 0.12; a0.z += Math.sin(A) * 0.12; b0.set(bx, land(bx, bz) - drop(bx, bz) + 0.03, bz); bolt(a0, b0, { wide: 0.011, life: 0.26, by: p, fork: 0.9, thick: 3, dark: false, land: 0.42 }); creep(bx, bz, 0.7, 5, { life: 0.22 }); } creep(X, Z, rnd(0.8, 1.2), 4, { by: p, life: 0.2 }); }
    }
    if (s.flash > 0.01) { s.flash *= Math.exp(-dt * 11); if (spot(p, s, 'chest', a0)) shine(s, a0.x + Math.cos(p.e.face) * 0.3, a0.y, a0.z + Math.sin(p.e.face) * 0.3, s.flash); }
    s.was = t;
    // the beam: his chest tips to where it goes (both arms with it, so his grip stays), and he shakes against it
    const beams = mv === 'attack_beam' || (mv === 'attack_zap' && t < 0.5); let tip = 0; if (beams) { const to = look(p); tip = mid(Math.atan2(to.y - feet(p) - p.size * 0.72, Math.hypot(to.x - X, to.z - Z)), -0.75, 0.6); } s.tilt += (tip - s.tilt) * (1 - Math.exp(-dt * 20));
    if (Math.abs(s.tilt) > 0.003 || beams) { const c = bone(p, s, 'chest'), f = p.e.face, shake = beams && t > BEAM.on ? RAD * (0.5 * Math.sin(T * 61) + 0.4 * Math.sin(T * 47 + 1)) : 0; if (c) { s.mine.push([c, c.quaternion.clone()]); c.parent.updateWorldMatrix(true, false); c.parent.getWorldQuaternion(q); q2.setFromAxisAngle(u.set(-Math.sin(f), 0, Math.cos(f)), s.tilt + shake); c.quaternion.premultiply(q.clone().invert().multiply(q2).multiply(q)); } }
    // he looks where the beam goes, also when his sprint leans him forward under it
    s.gaze = (s.gaze || 0) + ((beams ? 1 : 0) - (s.gaze || 0)) * (1 - Math.exp(-dt * 14));
    if (s.gaze > 0.01) { const c = bone(p, s, 'head'), f = p.e.face; if (c) { c.updateWorldMatrix(true, false); c.getWorldQuaternion(q); v.set(0, 0, 1).applyQuaternion(q); const up = mid(s.tilt * 0.7 - Math.asin(mid(v.y, -1, 1)), 0, 0.6) * s.gaze; if (up > 0.002) { s.mine.push([c, c.quaternion.clone()]); c.parent.getWorldQuaternion(q); q2.setFromAxisAngle(u.set(-Math.sin(f), 0, Math.cos(f)), up); c.quaternion.premultiply(q.clone().invert().multiply(q2).multiply(q)); } } }
    stepBeam(p, s, dt);
  }
  // once a moment, after everybody has been moved
  function step(dt) {
    T += dt; stepFlying(dt);
    for (const [o, left] of shaken) { if (left <= 0 || !o.root.parent || o.gone) { shaken.delete(o); continue; } shaken.set(o, left - dt); if (Math.random() < dt * 45 * MORE) { const y = floorOf(o), A = rnd(0, TAU), r = 0.24 * o.size; a0.set(o.e.x + Math.cos(A) * r, y + rnd(0.05, 0.95) * o.size, o.e.y + Math.sin(A) * r); b0.set(o.e.x + Math.cos(A + 2) * r, y + rnd(0.05, 0.95) * o.size, o.e.y + Math.sin(A + 2) * r); u.set((a0.x + b0.x) / 2 - o.e.x, 0, (a0.z + b0.z) / 2 - o.e.y).multiplyScalar(0.8); bolt(a0, b0, { wide: 0.005, life: 0.12, by: o, bend: u, fork: 0.7 }); } }
    for (let i = pops.length - 1; i >= 0; i--) { const b = pops[i]; b.t += dt; if (b.t >= b.T) { pops.splice(i, 1); continue; } if (b.who) { b.x += b.who.e.x - b.wx; b.z += b.who.e.y - b.wz; b.wx = b.who.e.x; b.wz = b.who.e.y; } const k = b.t / b.T; glows.put(b.x, b.y, b.z, b.r * (0.75 + 0.25 * k), strike(k, 0.3) * 1.2, b.dim * (1 - k), b.flat); }
    stepBolts(dt); faces.length = 0; for (const l of [balls, glows, auras]) l.done();
  }
  // `all1`: everything stops (he is beaten, or goes somewhere else); otherwise only the big balls go out
  function calm(p, all1 = true) { const s = p && all.get(p); if (!s) return; s.orbs = null; if (all1 && s.up >= 0) s.up = Math.max(s.up, SUPER.long); }
  function put(p) { const s = all.get(p); if (!s) return; before(p); p.holds = null; all.delete(p); if (s.beam) { scene.remove(s.beam.m); s.beam.m.material.dispose(); } for (let i = flying.length - 1; i >= 0; i--) if (flying[i].p === p) flying.splice(i, 1); }
  return { away: () => flying, before, update, step, put, calm, stun, lit: (p) => { const s = all.get(p); return s ? s.L : null; }, hot: (p) => { const s = all.get(p); return s ? s.hot : 0; }, seat: (p, n, r) => { const o = V(); return seat(p, of(p), n, r, o) ? o.toArray() : null; }, count: () => ({ balls: balls.last, bolts: bolts.length, arcs: arcsLast, lights: glows.last, booms: pops.length, flying: flying.map((f) => ({ at: f.pos.toArray(), mv: f.mv })), orbs: [...all.values()].map((s) => (s.orbs ? s.orbs.join('') : '')), hot: [...all.values()].map((s) => s.hot), beam: [...all.values()].map((s) => (s.beam ? { a: s.beam.m.material.uniforms.uA.value.toArray(), b: s.beam.end.toArray(), w: s.beam.w } : null)) }) };
}
