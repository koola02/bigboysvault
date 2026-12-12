// Kairi's powers (id ray; the owner, 12 Dec 2026: a mage, and all of it electricity, "black and white bolts").
//   his basic attack: a spark between his hands becomes two balls; the right hand throws one, then the left, and they wind round one another on the way (5 each);
//   his second skill: a big ball grows on each open hand and by each foot. The basic button then sends them off one at a time: right hand, left hand, and a kick of
//   each foot (20 each, and whoever is hit is stunned for half a second);
//   his super: he draws the lightning in and lets it out: his hair stands up, black and white bolts all round him, 1.8 times as fast for eight seconds, and his
//   basic button is a beam from his palm, for as long as it is held or in short bursts.
// His moves and their times are made by GPTcode/3d/out/kairi/anim/katk.py; where a ball lies in his hand by consts.py and holdfit.py there (never in the skin).
const TAU = Math.PI * 2, RAD = Math.PI / 180, K = 1.85;      // (K: how tall his model is; its measures are metres)
export const VOLT = { attack_volt: { go: [0.3, 0.45], busy: 0.62 }, attack_orbs: { grow: [0.2, 0.8], busy: 1 }, attack_orb1: { go: 0.24, busy: 0.46 }, attack_orb2: { go: 0.24, busy: 0.46 }, attack_orb3: { go: 0.25, busy: 0.5 }, attack_orb4: { go: 0.25, busy: 0.5 }, attack_power: { busy: 1.5 }, attack_beam: { busy: 0.4 }, attack_zap: { busy: 0.4 } };
// the super: when the change comes, how long it lasts from then; the beam: on from, a burst over by, how often it burns; the big balls: how long he can hold them, how long they stun
export const SUPER = { at: 0.78, long: 8 }, BEAM = { on: 0.16, off: 0.46, tick: 0.25, far: 24 }, ORBS = { wait: 12, stun: 0.5 };
const HOLD = { hand_L: { at: [0.03956, -0.08385, 0.01221], n: [-0.65091, -0.54513, -0.64128], palm: [0.02233, -0.06551, 0.00274] }, hand_R: { at: [-0.03956, -0.08385, 0.01221], n: [0.65091, -0.54513, -0.64128], palm: [-0.02233, -0.06551, 0.00274] }, toe_L: [0.0443, -0.025, 0.08016], toe_R: [-0.0443, -0.025, 0.08016] };
const SMALL = 0.05, LARGE = 0.095, SPOTS = ['hand_R', 'hand_L', 'toe_R', 'toe_L'], NUM = { attack_orb1: 0, attack_orb2: 1, attack_orb3: 2, attack_orb4: 3 };
const LIMBS = ['hand_L', 'hand_R', 'farm_L', 'farm_R', 'uarm_L', 'uarm_R', 'foot_L', 'foot_R', 'shin_L', 'shin_R', 'head', 'chest', 'hips'];
const NOISE = `float h1(float x) { return fract(sin(x * 91.345) * 47453.5453); } float h2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float n2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h2(i), h2(i + vec2(1.0, 0.0)), f.x), mix(h2(i + vec2(0.0, 1.0)), h2(i + vec2(1.0, 1.0)), f.x), f.y); }
  float saw(float x, float s) { float i = mod(floor(x), 997.0), f = fract(x); return mix(h1(i + s), h1(i + 1.0 + s), f); }`;

export function createVolt({ THREE, scene, camera, aim, look, land, drop, feet, inside, foes = () => [], onTouch = () => {}, onBeam = () => {}, onNoise = () => {}, warm = () => {} }) {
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
  // a ball: black, white hot in the middle, white lightning from there to its white edge, and spikes of white and black round it. c: the place and how big, s: its own number, how far it is lit
  const balls = quad({ c: 4, s: 2 }, 40, 'attribute vec4 c; attribute vec2 s; varying vec2 q; varying vec2 k; void main() { q = position.xy * 3.0; k = s; vec4 m = viewMatrix * vec4(c.xyz, 1.0); m.xy += q * c.w; gl_Position = projectionMatrix * m; }',
    `varying vec2 q; varying vec2 k; uniform float uT; void main() { float ft = mod(floor(uT * 22.0 + k.x * 7.0), 211.0), l = length(q), a = atan(q.y, q.x) / 6.28318 + 0.5, px = fwidth(l) * 1.2;
      float n = saw(a * 13.0, ft * 3.1 + k.x), R = 1.0 + 0.10 * (n - 0.5), body = 1.0 - smoothstep(R - px, R, l), rim = smoothstep(R - 0.17 - px, R - 0.17, l), core = 1.0 - smoothstep(0.26, 0.40, l + 0.16 * (n - 0.5));
      // lightning from the middle of it to its edge: six arms and a thinner set between them, crooked, somewhere else every moment
      float tw = (h1(ft + k.x) - 0.5) * 0.5 * l, w1 = a * 5.0 + ft * 0.37 + tw + 0.95 * (saw(l * 4.0, ft + k.x) - 0.5) + 0.35 * (saw(l * 11.0, ft * 2.0 + k.x) - 0.5), i1 = mod(floor(w1), 5.0), c1 = abs(fract(w1) - 0.5 + 0.5 * (h1(i1 + ft * 3.0) - 0.5)) * l * 1.26; float thick = 0.035 + 0.05 * h1(i1 + ft * 5.0 + 2.0);
      float w2 = a * 8.0 - ft * 0.61 - tw + 1.1 * (saw(l * 6.0, ft * 1.3 + k.x + 9.0) - 0.5), c2 = abs(fract(w2) - 0.5) * l * 0.78, arm = max(1.0 - smoothstep(thick, thick + px * 1.4, c1), (1.0 - smoothstep(0.018, 0.018 + px * 1.4, c2)) * step(0.5, h1(mod(floor(w2), 8.0) + ft)) * smoothstep(0.4, 0.5, l));
      float sa = a * 15.0, id = mod(floor(sa), 15.0), sp = h1(id + ft * 5.3 + k.x * 3.0), reach = 1.15 + 1.7 * sp * sp * sp, so = abs((fract(sa) - 0.5) * 0.4189 * l + 0.16 * (saw(l * 6.0, id + ft) - 0.5) * smoothstep(1.0, 1.4, l)), e = 0.17 * (1.0 - (l - 1.0) / (reach - 1.0)) - so, pe = fwidth(e) * 1.2 + 0.001, spike = smoothstep(-pe, 0.0, e) * step(l, reach), line = max(1.0 - smoothstep(0.035, 0.035 + pe, e), 1.0 - smoothstep(1.06, 1.06 + px, l)); spike = max(spike, 1.0 - smoothstep(1.07 - px, 1.07, l));
      float glow = 0.6 * exp(-max(0.0, l - 1.0) * 2.2) * (1.0 - smoothstep(2.4, 3.0, l)); vec3 col = vec3(max(rim, max(core, arm))); float al = body;
      if (body < 0.5) { if (spike > glow) { col = vec3(1.0 - line); al = spike; } else { col = vec3(1.0); al = glow; } }
      gl_FragColor = vec4(col, al * k.y); }`, 12);
  // a burst (z 0: facing the eye) or a ring of cracks over the ground (z 1). p: the place and how big, s: how far through, its number, flat or not
  const booms = quad({ p: 4, s: 3 }, 40, 'attribute vec4 p; attribute vec3 s; varying vec2 q; varying vec3 k; void main() { q = position.xy; k = s; if (s.z > 0.5) gl_Position = projectionMatrix * viewMatrix * vec4(p.xyz + vec3(q.x, 0.0, q.y) * p.w, 1.0); else { vec4 m = viewMatrix * vec4(p.xyz, 1.0); m.xyz += normalize(-m.xyz) * 0.15; m.xy += q * p.w; gl_Position = projectionMatrix * m; } }',
    `varying vec2 q; varying vec3 k; void main() { float t = k.x, l = length(q), a = atan(q.y, q.x) / 6.28318 + 0.5, px = fwidth(l) * 1.2, out1 = 1.0 - pow(1.0 - t, 3.0), ft = floor(t * 7.0); vec3 col = vec3(1.0); float al = 0.0;
      if (k.z > 0.5) { float n = h1(floor(a * 23.0) + k.y), m = saw(a * 47.0, k.y + 5.0 + ft), R = out1 * 0.86 + 0.07 * (m - 0.5), wide = 0.055 * (1.0 - t) + 0.012, d = abs(l - R), ring = 1.0 - smoothstep(wide - px, wide, d), ink = smoothstep(wide * 0.55, wide * 0.7, d);
        float c = fract(a * 23.0) - 0.5 + 0.5 * (n2(vec2(l * 11.0, n * 40.0)) - 0.5), crack = step(0.6, n) * (1.0 - smoothstep(0.02, 0.035, abs(c) * l * 0.5)) * step(l, R) * smoothstep(0.2, 0.3, l); col = vec3(1.0 - ink); al = ring; if (crack > ring) { col = vec3(0.0); al = crack * 0.9; } al *= 1.0 - smoothstep(0.55, 1.0, t); }
      else { float at = a * 17.0, id = mod(floor(at), 17.0), n = h1(id + k.y + ft * 2.0), Rn = out1 * (0.30 + 0.68 * n * n), off = abs((fract(at) - 0.5) * 0.3696 * l + 0.05 * (saw(l * 9.0, id + k.y) - 0.5) * smoothstep(0.1, 0.4, l)), wide = 0.085 * out1 * (1.0 - t * 0.45) * (1.0 - l / Rn), e = max(wide - off, (0.17 * out1 - l) * 0.8), pe = fwidth(e) * 1.2 + 0.001, hole = smoothstep(0.3, 1.0, t) * out1 * (0.45 + 0.9 * saw(a * 29.0, k.y + 3.0));
        float body = smoothstep(-pe, 0.0, e) * smoothstep(hole - px, hole, l), thin = 0.016 * (1.0 - t * 0.4), glow = 0.6 * (1.0 - t) * (1.0 - smoothstep(0.0, 0.8, l)); col = vec3(smoothstep(thin - pe, thin, e)); al = body; if (al < glow) { col = vec3(1.0); al = glow; } }
      if (al < 0.01) discard; gl_FragColor = vec4(col, al); }`, 13);
  // what stands round him in his super: strands of lightning climbing past him, each somewhere else every moment, and a soft light behind
  const auras = quad({ p: 4, s: 2 }, 8, 'attribute vec4 p; attribute vec2 s; varying vec2 q; varying vec2 k; void main() { q = vec2(position.x, position.y * 0.5 + 0.5); k = s; vec3 c = p.xyz, e = normalize(vec3(cameraPosition.x - c.x, 0.0, cameraPosition.z - c.z)), r = vec3(e.z, 0.0, -e.x); vec3 P = c - e * 0.16 * p.w + r * position.x * p.w * 0.8 + vec3(0.0, 1.0, 0.0) * (q.y * 1.75 - 0.08) * p.w; gl_Position = projectionMatrix * viewMatrix * vec4(P, 1.0); }',
    `varying vec2 q; varying vec2 k; uniform float uT; void main() { vec3 c = vec3(1.0); float y = q.y, px = fwidth(q.x) * 1.3, al = 0.42 * exp(-pow(abs(q.x) * 2.3, 2.0)) * smoothstep(0.0, 0.12, y) * (1.0 - smoothstep(0.35, 0.95, y));
      for (int i = 0; i < 11; i++) { float f = float(i), life = 0.16 + 0.12 * h1(f + 0.3), at = uT / life + h1(f + 5.0) * 9.0, n = mod(floor(at), 173.0) + f * 7.0 + k.x, t = fract(at), side = mod(f, 2.0) < 0.5 ? -1.0 : 1.0, x0 = side * (0.20 + 0.36 * h1(n)), y0 = 0.62 * h1(n + 3.0) + 0.30 * t - 0.08, len = 0.26 + 0.34 * h1(n + 8.0), v = (y - y0) / len; if (v < 0.0 || v > 1.0) continue;
        float x = x0 * (1.0 + 0.25 * sin(3.14 * v) - 0.55 * v * v) + 0.16 * (saw(v * 7.0, n) - 0.5) + 0.05 * (saw(v * 17.0, n + 4.0) - 0.5), wide = (0.009 + 0.014 * h1(n + 12.0)) * (1.0 - 0.8 * v) * (1.0 - t * 0.5), d = abs(q.x - x), dark = step(0.62, h1(n + 17.0)), in1 = 1.0 - smoothstep(wide + 0.009, wide + 0.009 + px, d), core = 1.0 - smoothstep(wide, wide + px, d); if (in1 > 0.01) { c = mix(c, vec3(mix(core, 1.0 - core, dark)), in1); al = max(al, in1 * (1.0 - smoothstep(0.75, 1.0, t))); } }
      gl_FragColor = vec4(c, al * k.y); }`, 2);
  const pops = []; function boom(x, y, z, r, T1 = 0.3, flat = 0, who = null) { if (pops.length < 38) pops.push({ x, y, z, r, t: 0, T: T1, flat, n: Math.floor(rnd(0, 99)), who, wx: who && who.e.x, wz: who && who.e.y }); }      // (`who`: it goes along with them, or a flash at a running hand would stay behind)
  // ------------------------------------------------------------------ bolts: jagged ribbons, white with a black edge or black with a white one; they jump to a new shape every few moments
  const CAP = 200, SEG = 14, PT = SEG + 1, bolts = [], strip = new THREE.BufferGeometry(), POS = new THREE.BufferAttribute(new Float32Array(CAP * PT * 6), 3), KIND = new THREE.BufferAttribute(new Float32Array(CAP * PT * 6), 3); POS.setUsage(THREE.DynamicDrawUsage); KIND.setUsage(THREE.DynamicDrawUsage);
  { const ix = new Uint16Array(CAP * SEG * 6); let n = 0; for (let b = 0; b < CAP; b++) for (let i = 0; i < SEG; i++) { const o = (b * PT + i) * 2; ix.set([o, o + 1, o + 2, o + 1, o + 3, o + 2], n); n += 6; } strip.setAttribute('position', POS); strip.setAttribute('k', KIND); strip.setIndex(new THREE.BufferAttribute(ix, 1)); strip.setDrawRange(0, 0); }
  const ribbon = new THREE.Mesh(strip, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, vertexShader: 'attribute vec3 k; varying vec3 q; void main() { q = k; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }', fragmentShader: 'varying vec3 q; void main() { float a = abs(q.x), f = fwidth(a), core = 1.0 - smoothstep(0.5 - f, 0.5 + f, a), c = q.y > 0.5 ? 1.0 - core : core; gl_FragColor = vec4(vec3(c), q.z * (1.0 - smoothstep(1.0 - f * 1.5, 1.0, a))); }' })); ribbon.frustumCulled = false; ribbon.renderOrder = 14; ribbon.visible = false; scene.add(ribbon);
  const jag = (b) => { b.j = performance.now(); for (let j = 0; j < 2; j++) { let g = 0, h = rnd(-1, 1), m = 0; for (let i = 1; i < SEG; i++) { if (i > m + 3) { g = h; h = rnd(-1, 1); m += 4; } b.o[i * 2 + j] = (g + ((h - g) * (i - m)) / 4) * 0.8 + rnd(-0.42, 0.42); } } };      // (a wide swing and a fine one over it)
  // from a to b; `by`: it goes along with him. wide; crook: how crooked (a part of its length); life: how long; dark: a black one; bend: how far it is bent out (a vector); fork: how often it splits
  function bolt(a, b, { wide = 0.02, crook = 0.13, life = 0.1, dark = Math.random() < 0.4, by = null, bend = null, fork = 0.25 } = {}) {
    if (bolts.length >= CAP) return; const s = { a: a.clone(), b: b.clone(), wide, crook, life, t: 0, dark: dark ? 1 : 0, by, bx: by ? by.e.x : 0, by0: by ? feet(by) : 0, bz: by ? by.e.y : 0, bend: bend && bend.clone(), o: new Float32Array(PT * 2), j: 0 }; jag(s); bolts.push(s);
    if (Math.random() < fork) { const c = V().lerpVectors(a, b, rnd(0.3, 0.6)), l = a.distanceTo(b) * 0.4, d = V().set(c.x + rnd(-l, l), c.y + rnd(-l, l), c.z + rnd(-l, l)); bolt(c, d, { wide: wide * 0.6, crook: 0.2, life: life * 0.8, dark, by, fork: 0 }); }
  }
  const D = V(), E1 = V(), E2 = V(), S = V(), EYE = V(), LINE = Array.from({ length: PT }, V);
  function stepBolts(dt) {
    let n = 0; const A = POS.array, B = KIND.array, now = performance.now();
    for (let m = bolts.length - 1; m >= 0; m--) {
      const b = bolts[m]; b.t += dt; if (b.t >= b.life) { bolts[m] = bolts[bolts.length - 1]; bolts.pop(); continue; } if (now - b.j > 42) jag(b);
      const dx = b.by ? b.by.e.x - b.bx : 0, dy = b.by ? feet(b.by) - b.by0 : 0, dz = b.by ? b.by.e.y - b.bz : 0; D.copy(b.b).sub(b.a); const L = D.length() || 1e-4; D.multiplyScalar(1 / L); E1.set(-D.z, 0, D.x); if (E1.lengthSq() < 0.01) E1.set(1, 0, 0); E1.normalize(); E2.crossVectors(D, E1); const c = b.crook * L;
      for (let i = 0; i < PT; i++) { const k = i / SEG, P = LINE[i]; P.lerpVectors(b.a, b.b, k).addScaledVector(E1, b.o[i * 2] * c).addScaledVector(E2, b.o[i * 2 + 1] * c); if (b.bend) P.addScaledVector(b.bend, 4 * k * (1 - k)); P.x += dx; P.y += dy; P.z += dz; }
      const fade = 1 - soft(0.6, 1, b.t / b.life);
      for (let i = 0; i < PT; i++) {
        S.copy(LINE[Math.min(i + 1, SEG)]).sub(LINE[Math.max(i - 1, 0)]); S.cross(EYE.copy(camera.position).sub(LINE[i])); const l = S.length(), k = i / SEG, W = b.wide * (1 - 0.75 * k) * (i === 0 ? 0.5 : i === SEG ? 0.05 : 1) * (0.5 + 0.5 * fade); if (l > 1e-6) S.multiplyScalar(W / l);
        const o = (n * PT + i) * 6, P = LINE[i]; A[o] = P.x + S.x; A[o + 1] = P.y + S.y; A[o + 2] = P.z + S.z; A[o + 3] = P.x - S.x; A[o + 4] = P.y - S.y; A[o + 5] = P.z - S.z; B[o] = 1; B[o + 1] = B[o + 4] = b.dark; B[o + 2] = B[o + 5] = fade; B[o + 3] = -1;
      }
      n++;
    }
    ribbon.visible = n > 0; strip.setDrawRange(0, n * SEG * 6); if (n) for (const x of [POS, KIND]) { x.clearUpdateRanges(); x.addUpdateRange(0, n * PT * 6); x.needsUpdate = true; }
  }
  // lightning round a ball
  const any = (o) => o.set(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).normalize();
  const crackle = (c, r, n, by) => { for (let i = 0; i < n; i++) { any(a0); b0.copy(a0).applyAxisAngle(any(u), rnd(0.5, 1.3)).multiplyScalar(r * rnd(1.4, 2.1)).add(c); a0.multiplyScalar(r * 0.9).add(c); bolt(a0, b0, { wide: r * 0.16, crook: 0.2, life: rnd(0.05, 0.09), by, fork: 0.1 }); } };
  // ------------------------------------------------------------------ the beam: white, with black lightning wound through it and a torn black edge
  const tube = new THREE.BufferGeometry(); { const n = 72, k = new Float32Array(n * 4), ix = []; for (let i = 0; i < n; i++) { const x = (i / (n - 1)) ** 1.5; k.set([x, -1, x, 1], i * 4); if (i < n - 1) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); } tube.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 6), 3)); tube.setAttribute('k', new THREE.BufferAttribute(k, 2)); tube.setIndex(ix); }
  function ray() {
    const m = new THREE.Mesh(tube, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uA: { value: V() }, uB: { value: V() }, uW: { value: 0 }, uT: { value: 0 } },
      vertexShader: `${NOISE} attribute vec2 k; uniform vec3 uA, uB; uniform float uW, uT; varying vec2 q; void main() { vec3 d = uB - uA; float L = max(length(d), 0.001); d /= L; float x = k.x * L, ft = floor(uT * 26.0); vec3 P = uA + d * x, s = normalize(cross(d, cameraPosition - P)); float w = uW * (0.45 + 0.55 * smoothstep(0.0, 0.5, x)) * (1.0 + 0.28 * (saw(x * 1.7 - uT * 31.0, 3.0) - 0.4)); P += s * (k.y * w + (saw(x * 2.3, mod(ft, 60.0)) - 0.5) * 0.22 * uW * smoothstep(0.2, 1.2, x)); q = vec2(x, k.y); gl_Position = projectionMatrix * viewMatrix * vec4(P, 1.0); }`,
      fragmentShader: `${NOISE} varying vec2 q; uniform float uT; void main() { float ft = mod(floor(uT * 26.0), 60.0), x = q.x - uT * 34.0, side = q.y < 0.0 ? 7.0 : 0.0, a = abs(q.y), px = fwidth(a) * 1.2, edge = 0.50 + 0.20 * (saw(x * 4.0, side) - 0.5) + 0.10 * (saw(x * 11.0, side + ft) - 0.5), body = 1.0 - smoothstep(edge - px, edge, a), ink = smoothstep(edge - 0.13 - px, edge - 0.13, a);
        float y1 = 0.62 * (saw(x * 1.6, 11.0) - 0.5), y2 = 0.7 * (saw(x * 2.7, 23.0) - 0.5), v1 = 1.0 - smoothstep(0.05, 0.05 + px, abs(q.y - y1)), v2 = 1.0 - smoothstep(0.028, 0.028 + px, abs(q.y - y2)), spike = edge + 0.5 * pow(saw(x * 5.0, side + 31.0 + ft), 4.0), sp = 1.0 - smoothstep(spike - px, spike, a); vec3 c = vec3(1.0 - max(ink, max(v1, v2 * 0.9))); float al = body; if (body < 0.5) { c = vec3(1.0); al = max(sp * 0.95, 0.42 * pow(max(0.0, 1.0 - a), 1.4)); } gl_FragColor = vec4(c, al); }` })); m.frustumCulled = false; m.renderOrder = 11; m.visible = false; scene.add(m); return m;
  }
  // ------------------------------------------------------------------ him
  const all = new Map(), flying = []; let shown = false;
  const of = (p) => { let s = all.get(p); if (!s || s.body !== p.body) { s = { body: p.body, was: -1, h: null, orbs: null, held: 0, grown: 0, hot: 0, up: -1, beam: null, mine: [], spit: 0, ring: 0, B: {}, tilt: 0 }; all.set(p, s); } return s; };
  const bone = (p, s, n) => s.B[n] || (s.B[n] = p.body.getObjectByName(n));
  // where a ball of that size (the model's metres) lies: on his open palm, or on the ground at the tip of his shoe
  function seat(p, s, n, r, out) {
    const b = bone(p, s, n), k = p.size / K; if (!b) return false; b.updateWorldMatrix(true, false);
    if (n.startsWith('hand')) { const h = HOLD[n]; out.set(h.at[0] + h.n[0] * r, h.at[1] + h.n[1] * r, h.at[2] + h.n[2] * r).applyMatrix4(b.matrixWorld); return true; }
    const g = feet(p) - drop(p.e.x, p.e.y); out.fromArray(HOLD[n]).applyMatrix4(b.matrixWorld);
    if (out.y > g + 0.14 * p.size) { w.set(0, 0, 1).transformDirection(b.matrixWorld); out.addScaledVector(w, r * k); } else { out.x += Math.cos(p.e.face) * r * k * 0.9; out.z += Math.sin(p.e.face) * r * k * 0.9; out.y = Math.max(out.y, g + r * k); } return true;
  }
  const spot = (p, s, n, out) => { const b = bone(p, s, n); if (!b) return false; b.updateWorldMatrix(true, false); b.getWorldPosition(out); return true; };
  const limb = () => LIMBS[Math.floor(Math.random() * LIMBS.length)], floorOf = (p) => feet(p) - drop(p.e.x, p.e.y);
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
    if (!seat(p, s, n, big ? LARGE : SMALL, v)) return; const to = aim(p).clone(), f = aim(p).foot; if (f) to.y = Math.max(to.y, land(f.x, f.z) + 0.1); const d = V().copy(to).sub(v), L = mid(d.length(), 0.6, 24); d.normalize(); to.copy(v).addScaledVector(d, L);
    flying.push({ p, mv: p.hit.mv, big, n: rnd(0, 50), from: v.clone(), to, d, L, t: 0, T: L / (big ? 15 : 18), pos: v.clone(), was: v.clone(), side, r0: ((big ? LARGE : SMALL) * p.size) / K, r: big ? 0.16 : 0.085, spit: 0 });
    boom(v.x, v.y, v.z, big ? 0.42 : 0.24, 0.16, 0, p); for (let i = 0; i < (big ? 6 : 3); i++) { b0.copy(v).addScaledVector(d, -rnd(0.1, 0.45)); b0.x += rnd(-0.25, 0.25); b0.y += rnd(-0.25, 0.25); b0.z += rnd(-0.25, 0.25); bolt(v, b0, { wide: big ? 0.022 : 0.014 }); } onNoise(big ? 'power_throw' : 'power_fly', v.x, v.z, big ? 0.55 : 0.3);
  }
  function burst(x, y, z, big) { boom(x, y, z, big ? 0.95 : 0.46, big ? 0.36 : 0.24); const g = land(x, z) - drop(x, z); if (big && y - g < 1.6) boom(x, g + 0.05, z, 1.25, 0.45, 1); for (let i = 0; i < (big ? 12 : 5) * MORE; i++) { a0.set(x, y, z); any(b0).multiplyScalar(rnd(0.3, 1) * (big ? 1 : 0.5)).add(a0); b0.y = Math.max(b0.y, g + 0.03); bolt(a0, b0, { wide: big ? 0.034 : 0.02, life: rnd(0.08, 0.2) }); } }
  function stepFlying(dt) {
    for (let i = flying.length - 1; i >= 0; i--) {
      const a = flying[i]; a.t += dt; const k = mid(a.t / a.T); a.was.copy(a.pos); let end = k >= 1;
      // the two of them wind round one another and come together on the mark; a big one goes nearly straight
      const th = k * TAU * (a.big ? 0.5 : 1) * a.side, out = Math.sin(Math.PI * k) * Math.min(a.L * 0.07, a.big ? 0.22 : 0.42); u.set(-a.d.z, 0, a.d.x).normalize(); w.crossVectors(u, a.d); a.pos.lerpVectors(a.from, a.to, k).addScaledVector(u, Math.cos(th) * a.side * out).addScaledVector(w, Math.sin(th) * a.side * out);
      const m = Math.max(1, Math.ceil(a.pos.distanceTo(a.was) / 0.14)), at = V(); let hit = null;
      for (let j = 1; j <= m && !hit; j++) { at.lerpVectors(a.was, a.pos, j / m); for (const f of foes(a.p)) if (inside(f, at, a.big ? 0.26 : 0.18)) { hit = f; break; } if (!hit && a.t > 0.05 && land(at.x, at.z) > at.y) { end = true; a.pos.copy(at); break; } }
      if (hit) { a.pos.copy(at); end = true; } const X = a.pos.x, Y = a.pos.y - drop(a.pos.x, a.pos.z) * mid(a.t * 4), Z = a.pos.z;
      if (end) { burst(X, Y, Z, a.big); if (hit) onTouch(a.p, hit, a.mv, a.big); onNoise('power_burst', X, Z, a.big ? 0.5 : 0.22); flying.splice(i, 1); continue; }
      const r = a.r0 + (a.r - a.r0) * soft(0, 0.12, a.t); balls.put(X, Y, Z, r, a.n, 1);
      // its tail: lightning back along the way it came
      a.spit += dt * 60 * MORE; v.set(X, Y, Z); while (a.spit > 1) { a.spit--; b0.copy(v).addScaledVector(a.d, -Math.min(a.L * k, rnd(0.35, a.big ? 1.3 : 0.9))); b0.x += rnd(-0.05, 0.05); b0.y += rnd(-0.05, 0.05); bolt(v, b0, { wide: r * 0.5, crook: 0.07, life: 0.06, fork: 0.12 }); if (Math.random() < 0.5) crackle(v, r, 1, null); }
    }
  }
  // the beam, for whoever has it on
  function stepBeam(p, s, dt) {
    const h = p.hit, mv = h ? h.mv : '', on = (mv === 'attack_beam' && h.t >= BEAM.on) || (mv === 'attack_zap' && h.t >= BEAM.on && h.t < BEAM.off); if (!on && !s.beam) return;
    if (!s.beam) { s.beam = { m: ray(), w: 0, t: 0, since: 0, tick: 0, ring: 0, spit: 0, n: rnd(0, 9), d: V().set(Math.cos(p.e.face), 0, Math.sin(p.e.face)), end: V() }; }
    const B = s.beam, U = B.m.material.uniforms, b = bone(p, s, 'hand_R'); B.w += ((on ? 1 : 0) - B.w) * (1 - Math.exp(-dt * (on ? 26 : 22))); if (!b || (!on && B.w < 0.04)) { scene.remove(B.m); B.m.material.dispose(); s.beam = null; return; }
    b.updateWorldMatrix(true, false); const A = U.uA.value.fromArray(HOLD.hand_R.palm).applyMatrix4(b.matrixWorld);
    if (on) { const to = look(p); B.d.copy(to).sub(A); if (B.d.lengthSq() < 0.5) B.d.set(Math.cos(p.e.face), 0, Math.sin(p.e.face)); B.d.normalize(); }
    A.addScaledVector(B.d, (0.045 * p.size) / K); let L = BEAM.far; for (let x = 0.6; x < BEAM.far; x += 0.16) if (land(A.x + B.d.x * x, A.z + B.d.z * x) > A.y + B.d.y * x) { L = x; break; }
    const E = U.uB.value.copy(A).addScaledVector(B.d, L), far = L > BEAM.far - 0.3; B.end.copy(E); E.y -= drop(E.x, E.z);
    if (on) {
      if (!B.since) { boom(A.x, A.y, A.z, 0.75, 0.2, 0, p); B.tick = 0; for (let i = 0; i < 8; i++) { b0.copy(A).addScaledVector(B.d, rnd(0.2, 1)); b0.x += rnd(-0.5, 0.5); b0.y += rnd(-0.4, 0.5); b0.z += rnd(-0.5, 0.5); bolt(A, b0, { wide: 0.03 }); } } B.since += dt;
      B.tick -= dt; const bite = B.tick <= 0; if (bite) { B.tick += BEAM.tick; onBeam(p, A, B.end, mv); }
      if ((B.ring -= dt) <= 0) { B.ring = 0.09; if (!far) { boom(E.x, E.y + 0.05, E.z, rnd(0.5, 0.75), 0.2); boom(E.x, land(E.x, E.z) - drop(E.x, E.z) + 0.05, E.z, rnd(0.8, 1.2), 0.32, 1); } boom(A.x + B.d.x * 0.1, A.y + B.d.y * 0.1, A.z + B.d.z * 0.1, rnd(0.17, 0.24), 0.12, 0, p); }
      // lightning wound round it, out of his palm and where it strikes
      B.spit += dt * 60 * MORE; u.set(-B.d.z, 0, B.d.x).normalize(); w.crossVectors(u, B.d);
      while (B.spit > 1) {
        B.spit--; const x = rnd(0, Math.min(L, 9)), th = rnd(0, TAU), y = Math.min(L, x + rnd(0.5, 1.4)), low1 = drop(E.x, E.z) / L; a0.copy(A).addScaledVector(B.d, x).addScaledVector(u, Math.cos(th) * 0.11).addScaledVector(w, Math.sin(th) * 0.11); b0.copy(A).addScaledVector(B.d, y).addScaledVector(u, Math.cos(th + 2) * 0.14).addScaledVector(w, Math.sin(th + 2) * 0.14); a0.y -= low1 * x; b0.y -= low1 * y; bolt(a0, b0, { wide: 0.02, crook: 0.13, life: 0.07 });
        if (!far && Math.random() < 0.6) { const c = rnd(0, TAU), f = rnd(0.4, 1.1), X = E.x + Math.cos(c) * f, Z = E.z + Math.sin(c) * f; b0.set(X, land(X, Z) - drop(X, Z) + rnd(0.03, 0.5), Z); bolt(E, b0, { wide: 0.026, life: 0.12 }); }
      }
    }
    balls.put(A.x, A.y, A.z, 0.07 * B.w * (1 + 0.6 * Math.exp(-B.since * 10)), B.n, 1);
    B.t += dt; U.uT.value = B.t; U.uW.value = 0.21 * B.w * (1 + 0.7 * Math.exp(-B.since * 9)) * (mv === 'attack_zap' ? 0.85 : 1); B.m.visible = true;
  }
  const shaken = new Map();      // whoever is stunned: lightning over them
  function stun(who, secs) { shaken.set(who, Math.max(secs, shaken.get(who) || 0)); }
  function change(p, s) {
    s.up = 0; const x = p.e.x, z = p.e.y, y = floorOf(p), h = p.size; boom(x, y + h * 0.55, z, h * 1.35, 0.36); boom(x, y + 0.05, z, h * 2, 0.6, 1); boom(x, y + 0.06, z, h * 1.2, 0.4, 1);
    for (let i = 0; i < 20 * MORE; i++) { const A = rnd(0, TAU), r = rnd(0.6, 1.5) * h; a0.set(x, y + h * rnd(0.3, 0.8), z); b0.set(x + Math.cos(A) * r, y + rnd(0.02, 1.5) * h, z + Math.sin(A) * r); bolt(a0, b0, { wide: rnd(0.012, 0.03), life: rnd(0.1, 0.24), crook: 0.1, fork: 0.6 }); } onNoise('power_burst', x, z, 0.8); onNoise('slam', x, z, 0.5);
  }
  // each moment, after he has been moved
  function update(p, dt) {
    const s = of(p), h = p.hit, mv = h ? h.mv : '', t = h ? h.t : -1; if (!shown) { shown = true; const m = ray(); warm([balls.m, booms.m, auras.m, ribbon, m]); scene.remove(m); }
    if (h !== s.h) { s.h = h; s.was = -1; } const past = (x) => t >= x && s.was < x, k = p.size / K, X = p.e.x, Z = p.e.y, y = floorOf(p);
    // the two balls of his basic attack: the spark between his hands, then one on each palm
    if (mv === 'attack_volt') ['hand_R', 'hand_L'].forEach((n, i) => {
      const go = VOLT.attack_volt.go[i]; if (past(go)) { throwBall(p, s, n, false, i ? -1 : 1); return; } if (t >= go || t < 0.05) return;
      const r = SMALL * soft(0.05, 0.2, t); if (!seat(p, s, n, r, v)) return; balls.put(v.x, v.y, v.z, r * k, i * 7 + 1, 1); if (Math.random() < dt * 40 * MORE) crackle(v, r * k, 1, p); if (i && t < 0.24 && Math.random() < dt * 50 && spot(p, s, 'fm1_R', a0)) bolt(v, a0, { wide: 0.012, crook: 0.2, life: 0.05, by: p });
    });
    if (mv === 'attack_orbs' && past(0.12)) { s.orbs = [1, 1, 1, 1]; s.held = 0; s.grown = 0; }
    if (s.orbs) {
      s.held += dt; const growing = mv === 'attack_orbs', [g0, g1] = VOLT.attack_orbs.grow, now = NUM[mv]; s.grown = growing ? Math.max(s.grown, mid((t - g0) / (g1 - g0))) : Math.min(1, s.grown + dt * 3);
      if (growing && Math.random() < dt * 50 * MORE) { const A = rnd(0, TAU), f = rnd(0.5, 0.9); a0.set(X + Math.cos(A) * f, y + 0.03, Z + Math.sin(A) * f); if (seat(p, s, SPOTS[Math.floor(rnd(0, 4))], LARGE, v)) bolt(a0, v, { wide: 0.016, life: 0.09, by: p }); }
      SPOTS.forEach((n, i) => { if (!s.orbs[i]) return; if (now === i && past(VOLT[mv].go)) { s.orbs[i] = 0; throwBall(p, s, n, true, i % 2 ? -1 : 1); return; } const r = LARGE * s.grown * (0.985 + 0.015 * Math.sin(T * 9 + i)); if (r > 0.002 && seat(p, s, n, r, v)) { balls.put(v.x, v.y, v.z, r * k, i * 5 + 2, 1); if (Math.random() < dt * 16 * MORE) crackle(v, r * k, 1, p); } });
      // left alone too long they go out; his super takes them in
      const taken = mv === 'attack_power' && t > 0.6; if (s.held > ORBS.wait + 1 || taken) { SPOTS.forEach((n, i) => { if (s.orbs[i] && seat(p, s, n, LARGE, v)) { boom(v.x, v.y, v.z, 0.3, 0.2); if (taken && spot(p, s, 'chest', a0)) bolt(v, a0, { wide: 0.04, life: 0.2, by: p }); } }); s.orbs = null; } else if (!s.orbs.some(Boolean)) s.orbs = null;
    }
    // the super: drawn in from all round, and out
    if (mv === 'attack_power') {
      if (t < SUPER.at && t > 0.08) { s.spit += dt * (20 + 70 * t) * MORE; while (s.spit > 1) { s.spit--; const A = rnd(0, TAU), r = rnd(0.7, 1.5) * p.size; a0.set(X + Math.cos(A) * r, y + (Math.random() < 0.6 ? 0.03 : rnd(0.3, 1.3) * p.size), Z + Math.sin(A) * r); if (spot(p, s, limb(), b0)) bolt(a0, b0, { wide: rnd(0.014, 0.03), life: rnd(0.06, 0.12), by: p }); } if ((s.ring -= dt) <= 0) { s.ring = 0.2; boom(X, y + 0.05, Z, 0.5 + t * 0.8, 0.3, 1); } }
      if (past(SUPER.at)) change(p, s);
    }
    if (s.up >= 0) {
      s.up += dt; const over = s.up > SUPER.long; s.hot += ((over ? 0 : 1) - s.hot) * (1 - Math.exp(-dt * (over ? 7 : 22))); if (over && s.hot < 0.02) { s.up = -1; s.hot = 0; }
      auras.put(X, y, Z, p.size * (0.94 + 0.04 * Math.sin(T * 11)), 3.3, s.hot * (s.up > SUPER.long - 1.4 && Math.sin(T * 26) > 0.2 ? 0.45 : 1));      // (about to be over, it flickers)
      s.spit += dt * 60 * MORE * s.hot; while (s.spit > 1) {
        s.spit--; const n = limb(), c = Math.random(); if (!spot(p, s, n, a0)) continue;
        if (c < 0.55) { spot(p, s, limb(), b0); if (a0.distanceTo(b0) < 0.15) continue; u.copy(a0).add(b0).multiplyScalar(0.5); u.x -= X; u.z -= Z; u.y = 0; u.multiplyScalar(0.24 / (u.length() || 1)).setY(rnd(-0.1, 0.2)); bolt(a0, b0, { wide: rnd(0.014, 0.026), life: rnd(0.07, 0.13), by: p, bend: u }); } else if (c < 0.82) { b0.copy(a0); b0.x += rnd(-0.6, 0.6); b0.y += rnd(-0.2, 0.8); b0.z += rnd(-0.6, 0.6); bolt(a0, b0, { wide: rnd(0.016, 0.03), life: rnd(0.06, 0.12), by: p }); } else { const A = rnd(0, TAU), r = rnd(0.4, 1.0); spot(p, s, n.endsWith('L') ? 'foot_L' : 'foot_R', a0); b0.set(X + Math.cos(A) * r, y + 0.03, Z + Math.sin(A) * r); bolt(a0, b0, { wide: 0.022, life: 0.12, by: p }); }
      }
      if ((s.ring -= dt) <= 0) { s.ring = 0.55; boom(X, y + 0.05, Z, rnd(0.8, 1.1), 0.4, 1); }
    }
    s.was = t;
    // the beam: his chest tips to where it goes (both arms with it, so his grip stays), and he shakes against it
    const beams = mv === 'attack_beam' || (mv === 'attack_zap' && t < 0.5); let tip = 0; if (beams) { const to = look(p); tip = mid(Math.atan2(to.y - feet(p) - p.size * 0.72, Math.hypot(to.x - X, to.z - Z)), -0.75, 0.6); } s.tilt += (tip - s.tilt) * (1 - Math.exp(-dt * 20));
    if (Math.abs(s.tilt) > 0.003 || beams) { const c = bone(p, s, 'chest'), f = p.e.face, shake = beams && t > BEAM.on ? RAD * (0.5 * Math.sin(T * 61) + 0.4 * Math.sin(T * 47 + 1)) : 0; if (c) { s.mine.push([c, c.quaternion.clone()]); c.parent.updateWorldMatrix(true, false); c.parent.getWorldQuaternion(q); q2.setFromAxisAngle(u.set(-Math.sin(f), 0, Math.cos(f)), s.tilt + shake); c.quaternion.premultiply(q.clone().invert().multiply(q2).multiply(q)); } }
    stepBeam(p, s, dt);
  }
  // once a moment, after everybody has been moved
  function step(dt) {
    T += dt; stepFlying(dt);
    for (const [o, left] of shaken) { if (left <= 0 || !o.root.parent || o.gone) { shaken.delete(o); continue; } shaken.set(o, left - dt); if (Math.random() < dt * 45 * MORE) { const y = floorOf(o), A = rnd(0, TAU), r = 0.24 * o.size; a0.set(o.e.x + Math.cos(A) * r, y + rnd(0.05, 0.95) * o.size, o.e.y + Math.sin(A) * r); b0.set(o.e.x + Math.cos(A + 2) * r, y + rnd(0.05, 0.95) * o.size, o.e.y + Math.sin(A + 2) * r); bolt(a0, b0, { wide: 0.022, life: 0.1, by: o }); } }
    for (let i = pops.length - 1; i >= 0; i--) { const b = pops[i]; b.t += dt; if (b.t >= b.T) { pops.splice(i, 1); continue; } if (b.who) { b.x += b.who.e.x - b.wx; b.z += b.who.e.y - b.wz; b.wx = b.who.e.x; b.wz = b.who.e.y; } booms.put(b.x, b.y, b.z, b.r, b.t / b.T, b.n, b.flat); }
    for (const l of [balls, booms, auras]) l.done(); stepBolts(dt);
  }
  // `all1`: everything stops (he is beaten, or goes somewhere else); otherwise only the big balls go out
  function calm(p, all1 = true) { const s = p && all.get(p); if (!s) return; s.orbs = null; if (all1 && s.up >= 0) s.up = Math.max(s.up, SUPER.long); }
  function put(p) { const s = all.get(p); if (!s) return; before(p); p.holds = null; all.delete(p); if (s.beam) { scene.remove(s.beam.m); s.beam.m.material.dispose(); } for (let i = flying.length - 1; i >= 0; i--) if (flying[i].p === p) flying.splice(i, 1); }
  return { before, update, step, put, calm, stun, hot: (p) => { const s = all.get(p); return s ? s.hot : 0; }, seat: (p, n, r) => { const o = V(); return seat(p, of(p), n, r, o) ? o.toArray() : null; }, count: () => ({ balls: balls.last, bolts: bolts.length, booms: pops.length, flying: flying.map((f) => ({ at: f.pos.toArray(), mv: f.mv })), orbs: [...all.values()].map((s) => (s.orbs ? s.orbs.join('') : '')), hot: [...all.values()].map((s) => s.hot), beam: [...all.values()].map((s) => (s.beam ? { a: s.beam.m.material.uniforms.uA.value.toArray(), b: s.beam.end.toArray(), w: s.beam.w } : null)) }) };
}
