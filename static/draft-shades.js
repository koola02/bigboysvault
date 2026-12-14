// The White Emissary's powers (the owner, 12 Dec 2026).
//   her basic attack: "her fan becomes big, and she throws it in a circular motion. Going to the aimed target and back to her. Enemy on each path receives 5 damage and 10 if on mark";
//   her second: one of her shadows, whichever is picked, called to where she aims: 80 health, 7 seconds, and only then do the 15 seconds run. It goes for the nearest enemy; the button once
//   more sends it somewhere else, where it goes for the nearest enemy there;
//   her super: all four at once, 90 health each, hitting a little harder, on their own for 10 seconds; meanwhile her fan is bigger, darker and hits harder.
// Each player's game moves its own shadows and says where they are (static/draft-net.js); the others' games show them, and say when they hit one.
const WHO = 'emissary', TAU = Math.PI * 2;
const FAR = 22;      // the furthest her fan goes, unless the admins set it (draft-stats.js FARS)
export const THROW = { attack_fan: { fire: 0.38, busy: 0.9, hits: 5, mark: 10 } };
import { tune, part } from '/static/draft-tune.js?v=201';
export const CALL = { at: 0.5, busy: 0.85, get secs() { return tune('c.emissary.secs', 7); }, hp: 80 }, ALL = { at: 0.75, busy: 1.35, get secs() { return tune('c.emissary.all', 10); }, hp: 90, get more() { return 1 + tune('c.emissary.more', 20) / 100; }, get fan() { return 1 + tune('c.emissary.fan', 60) / 100; } };
// (the owner, 14 Dec 2026: the shadows in the admins' menu too) what each is called there; how much harm it takes before it is gone (its health and what gets through to it in one number), how fast it goes, how fast it strikes
export const KEYS = ['spear', 'great', 'warlock', 'monk'], holds = (i) => (CALL.hp * (SHADES[i].hp || 1)) / (SHADES[i].takes || 1);
export const strikes = (i) => Math.max(0.1, part(`shade.${KEYS[i]}.fast`)); const goes = (i) => part(`shade.${KEYS[i]}.run`);
// her four shadows. run: map squares a second; reach: how near it must come; hits: [seconds into the move, damage, how far it reaches, how wide (radians, 7: all round)]; rest: between attacks.
// edge: the bone its weapon is on, and where on it the edge begins and ends (the model's own measure), for the trail
// size: how tall in the game; stride, walk: how far one run or walk cycle takes it, in its own heights (so its feet never slide); hits: when, how much, how far, how wide; fx: when, which picture, from where
// (the owner, 13 Dec 2026: "clicking 2nd attack has different effect/ability to each one shadow") each has its own specialty, in her second attack and in her super:
//   the Spearman runs faster, and the button once more sends him somewhere else; the Warlock: once more and she and her shadow change places (and the second attack is over; in the super it goes on);
//   the Monk needs nobody to tell him: faster, hits harder, holds less; the Greatswordsman guards her: holds more, stands by her, goes first for whoever comes into her circle (`zone`, map squares), else for
//   the nearest anywhere, and is back at her side in a moment when somebody comes into it. hp, takes, hard: how many times the plain health, what gets through, what they deal. can: what it says when picked
export const SHADES = [
  { id: 'shade_spearman', code: 's', name: 'Black-Clad Spearman', does: 'Long Reach, Quick Thrusts', can: 'Runs Fast · Tap Again To Redirect', sent: true, size: 1.4, stride: 2.2, walk: 0.76, run: 7.2, reach: 1.9, rest: 0.35, edge: ['spear', [0, 0.682, 0], [0, 1.132, 0]],
    // (the owner, 13 Dec 2026: "could you add variations on their attack movement") five blows in a row: a thrust, a flat sweep, the butt up under the chin, a low spin, a leap and the spear slapped down; from further off a
    // running lunge or a leaping stab. `end`: when the next blow of the chain begins; `step`: from when till when he closes in, and how near
    acts: [{ mv: 'attack_1', end: 0.417, step: [0.02, 0.19, 1.6], hits: [[0.2, 3, 2.1, 0.6]], fx: [[0.18, 'streak', 1.5, 2.1]] }, { mv: 'attack_2', end: 0.567, step: [0.05, 0.28, 1.5], hits: [[0.3, 5, 2, 2.2]] }, { mv: 'attack_3', end: 0.5, edge: ['spear', [0, -0.5, 0], [0, -0.94, 0]], step: [0.1, 0.24, 0.95], hits: [[0.25, 4, 1.4, 0.7]] },
      { mv: 'attack_4', end: 0.583, step: [0.02, 0.4, 1.45, true], hits: [[0.25, 5, 2, 2.3]] }, { mv: 'attack_5', step: [0.08, 0.38, 1.6, true], hits: [[0.43, 7, 2.2, 0.9]], fx: [[0.44, 'blow', 1.5, 1.1]] },
      { mv: 'attack_dash', far: [2.6, 4.8], end: 0.62, step: [0, 0.415, 1.6], hits: [[0.41, 6, 2.4, 0.7]], fx: [[0.39, 'streak', 1.6, 2.5]] }, { mv: 'attack_leap', far: [2.2, 3.8], air: true, step: [0.235, 0.64, 1.3], hits: [[0.65, 10, 2, 0.9]], fx: [[0.66, 'blow', 1.2, 1]] }] },
  { id: 'shade_greatsword', code: 'g', name: 'Shadowed Greatswordsman', does: 'Slow, Heavy, Wide Cuts', can: 'Very Tough · Guards You', zone: 3.6, hp: 1.25, takes: 0.6, size: 1.5, stride: 1.5, walk: 0.69, run: 4, reach: 1.4, rest: 0.05, edge: ['sword', [-0.264, -0.061, -0.403], [-0.67, -0.155, -1.023], 0.3],
    // old greatsword teaching (the owner: variations "like Taurion", but his own): a cut falling across, a flat one back, a rising one, once round with the whole body, and the sword into the ground; from further off a charge or a leap
    acts: [{ mv: 'attack_1', end: 0.917, step: [0.36, 0.6, 1.2], hits: [[0.62, 8, 1.75, 1.9]] }, { mv: 'attack_2', end: 0.95, step: [0.2, 0.42, 1.15], hits: [[0.5, 9, 1.7, 1.9]] }, { mv: 'attack_3', end: 1, step: [0.28, 0.54, 1.2], hits: [[0.55, 10, 1.75, 1.3]] },
      { mv: 'attack_4', end: 1.2, step: [0.4, 0.62, 1.2], hits: [[0.65, 11, 1.75, 6.3]] }, { mv: 'attack_5', step: [0.68, 0.84, 1.25, true], hits: [[0.87, 15, 1.9, 0.8]], fx: [[0.93, 'blow', 1.25, 1.4]] },
      { mv: 'attack_dash', far: [2.5, 4.2], end: 1, step: [0.14, 0.7, 1.2], hits: [[0.67, 14, 1.75, 1.8]] }, { mv: 'attack_leap', far: [2.3, 3.8], air: true, step: [0.4, 1, 1.25], hits: [[0.98, 16, 1.85, 0.8]], fx: [[1.03, 'blow', 1.25, 1.2]] }] },
  { id: 'shade_warlock', code: 'w', name: 'Veiled Warlock', does: 'Hovers Fast, Strikes From Afar', can: 'Tap Again To Switch Places', swap: true, size: 1.32, hover: true, stride: 9.7, walk: 1.2, run: 6.4, reach: 7, rest: 0.05, from: 'middle3_R', acts: [{ mv: 'attack_hex', hits: [[0.4, 6, 0, 0]], bolt: true }] },
  { id: 'shade_monk', code: 'm', name: 'Dark Monk', does: 'Fast Blows, Stays Close', can: 'Fast, Hits Hard · Less Health', hp: 0.65, takes: 1.25, hard: 1.35, size: 1.42, stride: 2.15, walk: 0.7, run: 6.2, reach: 1.3, rest: 0.05, edge: ['hand_R', [0, 0, 0], [-0.015, -0.095, 0.011], 2.4],
    // karate (the owner: "the one punching should have a kicking and other variation like karate movements"): palm and punch, front kick, roundhouse, turning back kick, stamp and hammer fist; from a few steps off a flying side
    // kick or a leaping front kick; now and then a turning back fist or a low sweep
    acts: [{ mv: 'attack_1', end: 0.667, step: [0.17, 0.335, 0.97], hits: [[0.335, 4, 1.2, 1], [0.555, 5, 1.3, 1]], fx: [[0.33, 'palm_ring', 0.55, 0.85], [0.55, 'streak', 0.6, 0.9]] }, { mv: 'attack_2', end: 0.633, edge: ['foot_R', [0, -0.075, -0.055], [-0.003, -0.07, 0.15], 1.2], step: [0.03, 0.22, 1.27, true], hits: [[0.3, 8, 1.5, 0.8]], fx: [[0.29, 'streak', 0.8, 1.1]] },
      { mv: 'attack_3', end: 0.6, edge: ['foot_L', [0, -0.075, -0.055], [0.003, -0.07, 0.15], 1.6], step: [0.03, 0.2, 1.19, true], hits: [[0.3, 8, 1.45, 1.6]] }, { mv: 'attack_4', end: 0.667, edge: ['foot_R', [0, -0.075, -0.055], [-0.003, -0.07, 0.15], 1.2], step: [0.03, 0.22, 1.23, true], hits: [[0.3, 9, 1.5, 0.9]], fx: [[0.29, 'streak', 0.8, 1.1]] },
      { mv: 'attack_5', end: 1, step: [0.4, 0.545, 1.12, true], hits: [[0.545, 10, 1.4, 1.1]], fx: [[0.55, 'blow', 0.9, 0.9]] },
      { mv: 'attack_dash', far: [1.9, 3.6], end: 0.74, edge: ['foot_L', [0, -0.075, -0.055], [0.003, -0.07, 0.15], 1.2], step: [0.17, 0.44, 1.16], hits: [[0.44, 10, 1.4, 0.8]], fx: [[0.42, 'streak', 0.8, 1.4]] }, { mv: 'attack_leap', far: [1.6, 2.8], air: true, end: 0.97, edge: ['foot_L', [0, -0.075, -0.055], [0.003, -0.07, 0.15], 1.2], step: [0.35, 0.6, 1.12], hits: [[0.6, 13, 1.4, 0.8]], fx: [[0.61, 'blow', 1, 1]] },
      { mv: 'attack_whip', far: [1, 1.7], end: 0.76, step: [0.3, 0.5, 1.08, true], hits: [[0.5, 10, 1.35, 2.4]] }, { mv: 'attack_sweep', far: [0.8, 1.5], end: 0.84, edge: ['foot_R', [0, -0.075, -0.055], [-0.003, -0.07, 0.15], 1.6], step: [0.05, 0.3, 0.86], hits: [[0.415, 11, 1.15, 6.3]] }] } ];

export function createShades({ THREE, scene, renderer, aim, land, drop, feet, inside, low, sees, foes, person, away, draw, stepCycle, bounds, onTouch = () => {}, onNoise = () => {}, version = 1, reach = () => FAR, might = () => ({ hit: 1, far: 1 }), fan = () => 1, pass = () => true, open = () => true }) {
  const V = () => new THREE.Vector3(), v = V(), u = V(), mid = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), soft = (a, b, x) => { x = mid((x - a) / (b - a)); return x * x * (3 - 2 * x); }, mix = (a, b, k) => a + (b - a) * k, rnd = (a, b) => a + Math.random() * (b - a);
  const pic = (n, f) => { const c = document.createElement('canvas'); c.width = c.height = n; f(c.getContext('2d'), n); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; };
  // ------------------------------------------------------------------ smoke: all of it one drawing, however many puffs there are
  // four wisps in one picture: strands that curl round one another and thin out at both ends, over a faint haze
  const PUFF = pic(512, (x) => {
    let sd = 7; const R = () => (sd = (sd * 16807) % 2147483647) / 2147483647, dot = (X, Y, r, al) => { const g = x.createRadialGradient(X, Y, 0, X, Y, r); g.addColorStop(0, `rgba(255,255,255,${al})`); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.beginPath(); x.arc(X, Y, r, 0, 7); x.fill(); };
    for (let q = 0; q < 4; q++) {
      x.save(); x.beginPath(); x.rect((q % 2) * 256, (q >> 1) * 256, 256, 256); x.clip(); x.translate((q % 2) * 256 + 128, (q >> 1) * 256 + 128); const way = q % 2 ? 1 : -1; for (let i = 0; i < 9; i++) dot((R() - 0.5) * 90, (R() - 0.5) * 70, 50 + R() * 24, 0.10);
      for (let n = 0; n < 18; n++) { const h0 = q * 1.5, o = (R() - 0.5) * 92, b0 = 46 + R() * 34; let h = h0 - way * (0.35 + R() * 0.5), X = -Math.cos(h0) * b0 - Math.sin(h0) * o, Y = -Math.sin(h0) * b0 + Math.cos(h0) * o, bend = way * (0.006 + R() * 0.016), len = 60 + R() * 60, w = 4 + R() * 13, al = 0.035 + R() * 0.07; for (let i = 0; i < len; i++) { const k = i / len, f = Math.sin(k * Math.PI) ** 0.8; h += bend * (1 + k * 2.4) + Math.sin(i * 0.13 + n) * 0.012; X += Math.cos(h) * 1.9; Y += Math.sin(h) * 1.9; if (X * X + Y * Y > 13200) break; dot(X, Y, 1.5 + w * f, al * f); } }
      x.restore();
    }
  });
  const MAX = 420, puffs = [], cloud = (() => {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(MAX * 3), 3)); g.setAttribute('a', new THREE.BufferAttribute(new Float32Array(MAX * 3), 3)); g.setAttribute('c', new THREE.BufferAttribute(new Float32Array(MAX * 3), 3)); g.setDrawRange(0, 0);
    const m = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { tx: { value: PUFF }, uH: { value: 800 } },
      vertexShader: 'attribute vec3 a, c; uniform float uH; varying vec3 vC; varying vec2 vA; void main() { vC = c; vA = a.yz; vec4 q = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * q; vec4 w = q; w.z += a.x * 0.22; w = projectionMatrix * w; gl_Position.z = w.z / w.w * gl_Position.w; gl_PointSize = min(512.0, a.x * uH * projectionMatrix[1][1] * 0.5 / max(0.2, -q.z)); vA.x *= smoothstep(0.5, 1.6, -q.z); }',
      fragmentShader: 'uniform sampler2D tx; varying vec3 vC; varying vec2 vA; void main() { vec2 p = gl_PointCoord - 0.5; float q = floor(vA.y / 8.0 + 0.5), t = vA.y - q * 8.0, s = sin(t), k = cos(t); p = mat2(k, -s, s, k) * p; if (dot(p, p) > 0.24) discard; gl_FragColor = vec4(vC, texture2D(tx, (p + 0.5 + vec2(mod(q, 2.0), floor(q / 2.0))) * 0.5).a * vA.x);\n#include <colorspace_fragment>\n }' })); m.frustumCulled = false; m.renderOrder = 5; scene.add(m); return m; })();
  const INK = new THREE.Color(0x0d0a14), PLUM = new THREE.Color(0x2a1640), ASH = new THREE.Color(0x3a3746), GLARE = new THREE.Color(0x9a5cff), tint = new THREE.Color();
  function puff(x, y, z, vx, vy, vz, T, size, o = {}) { if (puffs.length >= MAX) puffs.shift(); puffs.push({ x, y, z, vx, vy, vz, T, t: 0, size, to: size * 2.2, a: 0.75, c: INK, drag: 1.6, turn: rnd(-1, 1), r: rnd(0, 6.28), q: Math.floor(Math.random() * 4), ...o }); }
  function stepPuffs(dt) {
    const g = cloud.geometry, P = g.attributes.position.array, A = g.attributes.a.array, C = g.attributes.c.array; let n = 0;
    for (let i = puffs.length - 1; i >= 0; i--) if ((puffs[i].t += dt) >= puffs[i].T) puffs.splice(i, 1);
    for (const b of puffs) { const d = Math.exp(-b.drag * dt), k = b.t / b.T, i = n++ * 3; b.vx *= d; b.vy *= d; b.vz *= d; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; b.r += b.turn * dt; P[i] = b.x; P[i + 1] = b.y; P[i + 2] = b.z; A[i] = mix(b.size, b.to, 1 - (1 - k) ** 2); A[i + 1] = b.a * mid(k * 7) * (1 - k) ** 1.3; A[i + 2] = b.q * 8 + Math.atan2(Math.sin(b.r), Math.cos(b.r)); C[i] = b.c.r; C[i + 1] = b.c.g; C[i + 2] = b.c.b; }
    g.setDrawRange(0, n); for (const q of ['position', 'a', 'c']) g.attributes[q].needsUpdate = true; cloud.material.uniforms.uH.value = renderer.domElement.height; cloud.visible = n > 0;
  }
  const ring = (x, y, z, n, out, up, size, o) => { for (let i = 0; i < n; i++) { const A = (i / n) * TAU + rnd(-0.2, 0.2), f = out * rnd(0.6, 1); puff(x + Math.cos(A) * 0.15, y + rnd(0, 0.2), z + Math.sin(A) * 0.15, Math.cos(A) * f, rnd(0.2, 1) * up, Math.sin(A) * f, rnd(0.7, 1.4), size * rnd(0.7, 1.2), o); } };
  const floor = (x, y) => land(x, y) - drop(x, y);
  // a dark pool on the ground that turns slowly, where a shadow stands
  const POOL = pic(256, (x, n) => { x.translate(n / 2, n / 2); const g = x.createRadialGradient(0, 0, 0, 0, 0, n / 2); g.addColorStop(0, 'rgba(10,6,18,.85)'); g.addColorStop(0.55, 'rgba(18,10,32,.6)'); g.addColorStop(1, 'rgba(24,12,44,0)'); x.fillStyle = g; x.fillRect(-n / 2, -n / 2, n, n); x.strokeStyle = 'rgba(150,96,255,.5)'; x.lineCap = 'round'; x.lineWidth = 5; for (let i = 0; i < 5; i++) { x.rotate(TAU / 5); x.beginPath(); for (let j = 0; j < 22; j++) { const a = j * 0.16, r = 18 + j * 4; x.lineTo(Math.cos(a) * r, Math.sin(a) * r); } x.stroke(); } });
  const flat = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  function pool() { const m = new THREE.Mesh(flat, new THREE.MeshBasicMaterial({ map: POOL, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -10 })); m.frustumCulled = false; m.renderOrder = 2; scene.add(m); return m; }
  // ------------------------------------------------------------------ ribbons: what a blade, or the fan, leaves in the air
  const TN = 40;
  function ribbon(c0, c1, a = 0.8) {
    const g = new THREE.BufferGeometry(), c = new Float32Array(TN * 8), ix = []; for (let i = 0; i < TN; i++) { const k = 1 - i / (TN - 1); tint.copy(c1).lerp(c0, k); for (let j = 0; j < 2; j++) c.set([tint.r, tint.g, tint.b, a * k * k * (j ? 1 : 0.25)], (i * 2 + j) * 4); if (i < TN - 1) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); }
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(TN * 6), 3)); g.setAttribute('color', new THREE.BufferAttribute(c, 4)); g.setIndex(ix); const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide })); m.frustumCulled = false; m.renderOrder = 6; scene.add(m); return { m, at: [] };
  }
  // it is as long as the last quarter of a second, and bends smoothly through the places the blade was in (a phone shows few of them: joined with straight lines they made corners)
  const LIFE = 260, bend = (a, b, c, d, f, o) => { const f2 = f * f, f3 = f2 * f; for (const k of ['x', 'y', 'z']) o[k] = 0.5 * (2 * b[k] + (c[k] - a[k]) * f + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * f2 + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * f3); return o; }, l1 = V(), l2 = V();
  function lay(r, a, b) {
    const now = performance.now(), L = r.at; L.unshift([a.clone(), b.clone(), now]); while (L.length > 2 && now - L[L.length - 2][2] > LIFE) L.pop(); const P = r.m.geometry.attributes.position, n = L.length - 1, long = Math.min(LIFE, now - L[n][2]); let j = 0;
    for (let i = 0; i < TN; i++) { const t = now - (long * i) / (TN - 1); while (j < n - 1 && L[j + 1][2] > t) j++; if (!n) { l1.copy(a); l2.copy(b); } else { const A = L[j], B = L[j + 1], f = Math.min(1, Math.max(0, (A[2] - t) / Math.max(1e-3, A[2] - B[2]))), O = L[Math.max(0, j - 1)], E = L[Math.min(n, j + 2)]; bend(O[0], A[0], B[0], E[0], f, l1); bend(O[1], A[1], B[1], E[1], f, l2); }
      P.setXYZ(i * 2, l1.x, l1.y, l1.z); P.setXYZ(i * 2 + 1, l2.x, l2.y, l2.z); } P.needsUpdate = true;
  }
  // (the owner, 13 Dec 2026: "add slashes effect on swords spears attack etc") what a blade, a fist or a foot leaves in the air: a crescent, white hot at its outer edge behind a thin line of ink, violet and streaked with ink
  // inside, thinner towards its end; the blow over, it hangs there a moment and breaks up. `k`: how far it has broken up (0 to 1)
  const SLASH = 0.24; function slash() {
    const g = new THREE.BufferGeometry(), uv = new Float32Array(TN * 4), ix = []; for (let i = 0; i < TN; i++) { const u = i / (TN - 1); uv.set([u, 0, u, 1], i * 4); if (i < TN - 1) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); }
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(TN * 6), 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(ix);
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { k: { value: 0 }, on: { value: 0 }, seed: { value: Math.random() * 40 } },
      vertexShader: 'varying vec2 q; void main(){ q = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `varying vec2 q; uniform float k, on, seed; float h(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); } float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
        void main(){ float w = mix(1.0, 0.16, pow(q.x, 0.75)) * mix(1.0, smoothstep(-0.02, 0.28, q.x), min(1.0, k * 3.0)), d = (1.0 - q.y) / w; if (d > 1.0) discard;
          float s = n(vec2(d * 11.0 + seed, q.x * 2.2 + seed)), core = smoothstep(0.035, 0.07, d) * (1.0 - smoothstep(0.12, 0.34, d)), rim = 1.0 - smoothstep(0.03, 0.06, d);
          vec3 c = mix(vec3(0.52, 0.24, 0.98), vec3(0.16, 0.06, 0.32), smoothstep(0.3, 0.95, d + (s - 0.5) * 0.7)); c = mix(c, vec3(0.97, 0.93, 1.0), core); c = mix(c, vec3(0.05, 0.02, 0.10), rim * 0.85);
          float a = max(max(core, rim * 0.8), (1.0 - smoothstep(0.35, 1.0, d)) * 0.82 * (0.45 + 0.75 * s)) * pow(1.0 - q.x, 0.55) * on;
          a *= smoothstep(k * 1.3 - 0.3, k * 1.3, n(vec2(q.x * 9.0, d * 5.0) + seed) * 0.75 + (1.0 - q.x) * 0.25); if (a < 0.01) discard; gl_FragColor = vec4(c, min(a, 1.0)); }` }));
    m.frustumCulled = false; m.renderOrder = 10; scene.add(m); return { m, at: [] };
  }
  /* (one of each kind of paint stays, so that its drawing program need not be made again for the next blow) */ const paints = new Map(); const unlay = (r) => { scene.remove(r.m); r.m.geometry.dispose(); const m = r.m.material, k = m.fragmentShader || m.type; if (!paints.has(k) || paints.get(k) === m) paints.set(k, m); else m.dispose(); };
  // ------------------------------------------------------------------ her fan
  // the one in her hand is part of her model; thrown, a copy of it flies, big. In her super it is a dark one with blades for points
  const DARK = pic(512, (x, n) => {
    const A = (i) => -Math.PI + ((11 + i * 5) * Math.PI) / 180, at = (a, r) => [Math.cos(a) * n * r, Math.sin(a) * n * r]; x.translate(n / 2, n * 0.94);
    for (let i = 0; i < 30; i++) { const g = x.createRadialGradient(0, 0, n * 0.2, 0, 0, n * 0.5); g.addColorStop(0, i % 2 ? '#1a0f2b' : '#2c1746'); g.addColorStop(0.8, i % 2 ? '#0b0712' : '#1d0f30'); g.addColorStop(1, '#7b3fe0'); x.fillStyle = g; x.beginPath(); x.moveTo(0, 0); x.lineTo(...at(A(i), 0.46)); x.lineTo(...at(A(i + 0.5), 0.5)); x.lineTo(...at(A(i + 1), 0.46)); x.closePath(); x.fill(); }
    x.strokeStyle = '#c9a2ff'; x.lineWidth = 3; for (let i = 0; i <= 30; i += 2) { x.beginPath(); x.moveTo(0, 0); x.lineTo(...at(A(i), 0.46)); x.stroke(); } });
  const darkM = new THREE.MeshBasicMaterial({ map: DARK, alphaTest: 0.4, side: THREE.DoubleSide }), darkG = new THREE.PlaneGeometry(1, 1).translate(0, 0.44, 0), spike = new THREE.ConeGeometry(0.02, 0.17, 4).translate(0, 0.53, 0), spikeM = new THREE.MeshBasicMaterial({ color: 0xb48cff });
  function bigFan(p, dark) {      // (one map square across; scaled by whoever throws it)
    const g = new THREE.Group(), put = (o) => { o.frustumCulled = false; g.add(o); }; if (dark) { put(new THREE.Mesh(darkG, darkM)); for (let i = 0; i <= 10; i++) { const s = new THREE.Mesh(spike, spikeM); s.rotation.z = ((-75 + i * 15) * Math.PI) / 180; put(s); } }
    else if (p.fanM) { const c = p.fanM.clone(); c.position.set(0, 0, 0); c.quaternion.identity(); c.scale.setScalar(1 / 0.452); c.traverse((o) => { o.visible = true; o.frustumCulled = false; const j = o.morphTargetDictionary && o.morphTargetDictionary.big; if (j !== undefined) o.morphTargetInfluences[j] = 0; }); g.add(c); }
    scene.add(g); return g;
  }
  const state = new Map(), flying = [], troops = new Map();      // troops: whose (the player's person) -> [shadow or nothing, four]
  const of = (p) => { let a = state.get(p); if (!a) { a = { h: null, was: -1, out: 0, grow: 1 }; state.set(p, a); } return a; }, squad = (p) => { let l = troops.get(p); if (!l) { l = [null, null, null, null]; troops.set(p, l); } return l; };
  const strong = (p) => { const l = troops.get(p); return !!l && l.some((s) => s && s.more > 1); };
  const waist = (p, out) => out.set(p.e.x, low(p) + p.size * 0.6, p.e.y);
  function palm(p, out) { const b = p.fanM || p.body.getObjectByName('hand_R'); if (!b) return waist(p, out); b.updateWorldMatrix(true, false); return b.getWorldPosition(out); }
  function toss(p) {
    const K = THROW[p.hit.mv], from = V(), m = aim(p), to = V().copy(m), f = m.foot, dark = strong(p); palm(p, from); to.y = Math.max(to.y, (f ? land(f.x, f.z) : -1e9) + 0.6);
    const dx = to.x - from.x, dz = to.z - from.z, L = Math.hypot(dx, dz) || 0.01, l = mid(L, 2.4, Math.max(2.4, reach(p))); if (L !== l) { if (L > l) to.y = from.y; to.x = from.x + (dx / L) * l; to.z = from.z + (dz / L) * l; }
    const wide = mid(l * 0.2, 0.7, 1.7), T = mid((l * 2 + wide * 2.6) / 18, 0.7, 2.2); of(p).out++;
    flying.push({ p, g: bigFan(p, dark), r: ribbon(dark ? GLARE : new THREE.Color(0xf4f6ff), dark ? INK : new THREE.Color(0x8d93a8), dark ? 0.9 : 0.6), dark, size: p.size * (dark ? 1.35 : 0.85), from, to, dx: dx / L, dz: dz / L, wide, T, t: 0, pos: from.clone(), was: from.clone(), hits: new Map(), marked: new Set(), back: null, a: 0, lift: 0, K }); onNoise(dark ? 'swing_heavy_1' : 'swing_light_2', from.x, from.z, 0.9);
  }
  const home = V(), side = V(), e1 = V(), e2 = V();
  const onRing = (a, k, out) => { const e = k + 0.04 * Math.sin(k * TAU), th = e * TAU, s = Math.sin(th) * a.wide, n = (1 - Math.cos(th)) / 2; v.copy(a.from).lerp(home, soft(0.5, 1, e)); return out.set(mix(v.x, a.to.x, n) - a.dz * s, mix(v.y, a.to.y, n), mix(v.z, a.to.z, n) + a.dx * s); };
  function stepFans(dt) {
    for (let i = flying.length - 1; i >= 0; i--) {
      const a = flying[i]; a.t += dt; if (!a.p.gone && a.p.body && a.p.root.parent) palm(a.p, home); else home.copy(a.from); a.was.copy(a.pos); let done = false;
      if (a.back) { v.copy(home).sub(a.pos); const l = v.length(), m = 17 * dt; if (l <= m + 0.2) done = true; else a.pos.addScaledVector(v, m / l); }
      else {
        // round a long ring: out on one side of her, through the mark, and home on the other, to wherever she is by then
        const k = mid(a.t / a.T); onRing(a, k, a.pos); if (k >= 1) done = true;
        // low stones on its way (up to 1.7 over it): it rises over them in good time, and comes down again behind them
        let need = 0; if (k < 0.9) for (let j = 0; j < 5; j++) { const b = onRing(a, Math.min(0.92, k + (j * 0.07) / a.T), e2); need = Math.max(need, land(b.x, b.z) + 0.35 - b.y); } if (need > 1.7) need = 0; a.lift += (need - a.lift) * (1 - Math.exp(-dt * 16)); a.pos.y += a.lift;
        const g = land(a.pos.x, a.pos.z); if (a.t > 0.1 && k < 0.9) { if (g > a.pos.y + 0.25) { a.back = true; a.pos.copy(a.was); onNoise('steel', a.pos.x, a.pos.z, 0.3); } else a.pos.y = Math.max(a.pos.y, g + 0.35); }      // a rock in the way: back to her
      }
      // nearly home: her hand goes out for it
      if (!a.due && !done && (a.back ? a.pos.distanceTo(home) < 17 * 0.2 : a.T - a.t < 0.2)) { a.due = true; if (!a.p.hit && a.p.acts && a.p.acts.attack_catch) a.p.greet = 'attack_catch'; }
      // whoever it passes: 5, going and coming; whoever stands at the mark: 10, as it turns there
      { const m = Math.max(1, Math.ceil(a.pos.distanceTo(a.was) / 0.25)), r = a.size * 0.42, more = a.dark ? ALL.fan : 1; for (let j = 1; j <= m; j++) { e1.lerpVectors(a.was, a.pos, j / m); for (const q of foes(a.p)) {
        const one = q.whole || q; if (a.hits.get(one) > a.t - 0.35 || !inside(q, e1, r)) continue; const ten = Math.hypot(q.e.x - a.to.x, q.e.y - a.to.z) < 0.9 && !a.marked.has(one); if (ten && !a.back && a.t < a.T * 0.5 && Math.hypot(e1.x - a.to.x, e1.z - a.to.z) > 0.8) continue;
        a.hits.set(one, a.t); if (ten) a.marked.add(one); const y = e1.y - drop(e1.x, e1.z); if (a.dark) for (let c = 0; c < (ten ? 9 : 5); c++) puff(e1.x, y, e1.z, rnd(-2, 2), rnd(-0.5, 2), rnd(-2, 2), rnd(0.35, 0.7), rnd(0.16, 0.3), { c: a.dark ? PLUM : ASH, a: 0.8, drag: 3 }); onTouch(a.p, q, (ten ? a.K.mark : a.K.hits) * more * fan(), null); } } }
      if (done || a.t > 7) { scene.remove(a.g); unlay(a.r); flying.splice(i, 1); const s = state.get(a.p); if (s) { s.out--; s.grow = 1.9; } continue; }
      // it lies nearly flat and spins; small as it leaves her hand and as it comes back to it
      const o = a.g.position.copy(a.pos), near = a.back ? mid(a.pos.distanceTo(home) / 1.5) : 1 - soft(a.T - 0.16, a.T, a.t); o.y -= drop(o.x, o.z) * mid(a.t * 4); const big = a.size * mix(0.4, 1, Math.min(soft(0, 0.16, a.t), near)); a.a += dt * (a.dark ? 21 : 17); a.g.scale.setScalar(big); a.g.rotation.set(-Math.PI / 2 + 0.32, 0, 0); a.g.rotateZ(-a.a);
      side.set(0, 0.92 * big, 0).applyQuaternion(a.g.quaternion); e1.copy(o).addScaledVector(side, 0.45); e2.copy(o).add(side); lay(a.r, e1, e2);
      if (a.dark && Math.random() < dt * 46) puff(o.x + rnd(-0.3, 0.3), o.y + rnd(-0.1, 0.1), o.z + rnd(-0.3, 0.3), 0, rnd(0, 0.4), 0, rnd(0.5, 0.9), rnd(0.2, 0.34), { c: a.dark ? (Math.random() < 0.25 ? GLARE : INK) : ASH, a: a.dark ? 0.8 : 0.4 });
    }
  }
  // ------------------------------------------------------------------ the shadows
  const chars = SHADES.map((s) => ({ id: s.id, name: s.name, size: s.size, model: `/static/draft-people/${s.id}.glb?v=${version}`, stride: s.walk * s.size, runStride: s.stride * s.size, asset: { face: '1' } }));
  function rise(by, kind, x, y, o) {
    const l = squad(by), S = SHADES[kind]; if (l[kind]) vanish(l[kind]); const e = { c: chars[kind], x, y, z: land(x, y), face: o.face || 0, move: 'stand', t: 0, cyc: 0, floor: 0, other: true }, p = person(e);
    const s = { S, kind, by, p, e, hp: o.hp, left: o.secs, more: o.more || 1, t: 0, rest: 0.1, n: 0, act: 0, last: 0, go: null, mine: !!o.mine, pool: pool(), show: 9 }, g = floor(x, y); p.k = s.k = `s${o.k || by.no || 0}_${kind}`; p.ally = s; l[kind] = s;
    ring(x, g, y, 16, 2.2, 1.6, 0.5, { a: 0.95 }); for (let i = 0; i < 10; i++) puff(x + rnd(-0.3, 0.3), g + rnd(0, 1.4), y + rnd(-0.3, 0.3), rnd(-0.3, 0.3), rnd(0.8, 2), rnd(-0.3, 0.3), rnd(0.6, 1.1), rnd(0.35, 0.6), { c: i % 3 ? INK : PLUM, a: 0.95 }); onNoise('power_ready', x, y, 0.5); return s;
  }
  function vanish(s) {
    if (s.over) return; s.over = true; const e = s.e, g = floor(e.x, e.y); ring(e.x, g, e.y, 12, 1.4, 1.8, 0.45, { a: 0.9 }); for (let i = 0; i < 14; i++) puff(e.x + rnd(-0.25, 0.25), g + rnd(0.1, s.p.size), e.y + rnd(-0.25, 0.25), rnd(-0.6, 0.6), rnd(0.3, 1.4), rnd(-0.6, 0.6), rnd(0.6, 1.2), rnd(0.3, 0.55), { c: i % 4 ? INK : PLUM, a: 0.95 });
    scene.remove(s.pool); s.pool.material.dispose(); if (s.zoneM) { scene.remove(s.zoneM); s.zoneM.geometry.dispose(); s.zoneM.material.dispose(); s.zoneM = null; } if (s.r) unlay(s.r); for (const r of s.old || []) unlay(r); away(s.p); const l = troops.get(s.by); if (l && l[s.kind] === s) l[s.kind] = null; if (s.onGone) s.onGone();
  }
  // a step towards (x, y), round whatever is too tall
  function walk(s, x, y, dt) {
    const e = s.e, a0 = Math.atan2(y - e.y, x - e.x), d = s.S.run * goes(s.kind) * dt * mid((s.t - 0.45) * 4, 0.2, 1), B = bounds;
    for (const t of [0, 0.5, -0.5, 1, -1, 1.5, -1.5]) { const a = a0 + t, nx = e.x + Math.cos(a) * d, ny = e.y + Math.sin(a) * d; if (land(nx + Math.cos(a) * 0.3, ny + Math.sin(a) * 0.3) > land(e.x, e.y) + (s.S.hover ? 0.7 : 0.36) || nx < B.x0 + 1 || nx > B.x1 - 1 || ny < B.y0 + 1 || ny > B.y1 - 1 || !pass(s.by, e.x, e.y, nx, ny)) continue; e.x = nx; e.y = ny; e.face = a; e.move = 'run'; stepCycle(e, d, true, dt); return true; } return false;
  }
  // which blow is next: its chain in order, from the first again after a pause; from a few steps off a running or a leaping one (`far`: [from, till] squares), not twice within `SPARE` seconds
  const SPARE = 4.5, has = (s, a) => !s.p.acts || !!s.p.acts[a.mv];
  function next(s, d) {
    const A = s.S.acts; if (s.calm > 1.6 && !s.hit) s.act = 0; if (A[s.act].far) s.act = 0;
    if (s.t > (s.spare || 0)) { const l = A.filter((a) => a.far && d >= a.far[0] && d <= a.far[1] && has(s, a)); if (l.length) return A.indexOf(l[s.n % l.length]); } return s.act;
  }
  // in a blow with a step in it (`step`: from, till, how near it ends, and whether he also backs off when he stands nearer than that) it goes there itself, over the ground it could walk on
  function stride(s, dt) { const h = s.hit, st = h.a.step, e = s.e; if (!st || h.t < st[0] || h.t > st[1]) return; const g = gap(s, h.q) - st[2] * might(s.kind).far; if (st[3] ? Math.abs(g) < 0.03 : g < 0.03) return; const d = Math.max(-5 * dt, Math.min(g, (g * dt) / Math.max(dt, st[1] - h.t), 11 * dt)), x = e.x + Math.cos(e.face) * d, y = e.y + Math.sin(e.face) * d, B = bounds; if (land(x, y) > land(e.x, e.y) + (h.a.air ? 0.9 : 0.36) || x < B.x0 + 1 || x > B.x1 - 1 || y < B.y0 + 1 || y > B.y1 - 1 || !pass(s.by, e.x, e.y, x, y)) return; e.x = x; e.y = y; }
  // (the owner, 14 Dec 2026) whoever is behind the shields of their own base is let be; the shields themselves (b0 to b2) can be struck
  const aims = (by) => foes(by).filter((q) => /^b\d$/.test(q.k) || open(by, q.e.x, q.e.y));
  const gap = (s, q) => Math.hypot(q.e.x - s.e.x, q.e.y - s.e.y), turnTo = (s, q) => { s.e.face = Math.atan2(q.e.y - s.e.y, q.e.x - s.e.x); };
  // somewhere else in a moment, in smoke at both ends
  function smoke(x, y, tall = 1.5) { const g = floor(x, y); ring(x, g, y, 10, 1.6, 1.4, 0.45, { a: 0.9 }); for (let i = 0; i < 12; i++) puff(x + rnd(-0.25, 0.25), g + rnd(0.1, tall), y + rnd(-0.25, 0.25), rnd(-0.5, 0.5), rnd(0.3, 1.5), rnd(-0.5, 0.5), rnd(0.5, 1), rnd(0.32, 0.55), { c: i % 3 ? INK : PLUM, a: 0.95 }); }
  function blink(s, x, y) { const e = s.e; smoke(e.x, e.y, s.p.size); e.x = x; e.y = y; e.z = land(x, y); s.blinked = s.t; s.hit = null; s.go = null; s.p.hit = null; s.p.once = s.p.greet = ''; s.p.smokeAt = null; if (s.r) { (s.old || (s.old = [])).push(s.r); s.r = null; } smoke(x, y, s.p.size); onNoise('power_ready', x, y, 0.4); }
  // the guard: whoever is in her circle, the nearest to her first. Far from her then, he is back at once, between the two
  function guards(s, all) {
    const m = s.by.e, d = (q) => Math.hypot(q.e.x - m.x, q.e.y - m.y), q = all.filter((f) => d(f) < s.S.zone).sort((a, b) => d(a) - d(b))[0] || null; s.alarm = !!q; if (!q) return null;
    if (Math.hypot(s.e.x - m.x, s.e.y - m.y) > s.S.zone + 0.6 && s.t - (s.blinked || -9) > 0.8) { const A = Math.atan2(q.e.y - m.y, q.e.x - m.x), r = Math.max(0.75, Math.min(1.2, d(q) - 0.9)); blink(s, ...clear(s.by, m.x + Math.cos(A) * r, m.y + Math.sin(A) * r)); turnTo(s, q); } return q;
  }
  // my own shadow: whom it goes for, and how it strikes
  function think(s, dt) {
    const e = s.e, S = s.S, M = might(s.kind), near0 = S.reach * M.far, long = (r) => (r + 0.25) * M.far - 0.25; e.move = 'stand';      // (the admins set how hard and how far, draft-stats.js SHADOWS)
    if (!open(s.by, e.x, e.y) && open(s.by, s.by.e.x, s.by.e.y)) { blink(s, s.by.e.x, s.by.e.y); return; }      // (the shields are up again: back to her)
    s.near = false; if (s.t < 0.45 || !s.p.done) return; const beat = dt * strikes(s.kind); s.rest -= beat; const ward = S.zone ? guards(s, aims(s.by)) : null;
    if (s.hit) {
      const h = s.hit; h.t += beat; if (h.t < h.a.hits[0][0]) turnTo(s, h.q); stride(s, beat);
      h.a.hits.forEach(([at, d, far, wide], i) => { if (h.t < at || h.did[i]) return; h.did[i] = true; if (h.a.bolt) { shoot(s, h.q, d * s.more * (S.hard || 1) * M.hit); return; } const had = new Set(); for (const q of aims(s.by)) { if (had.has(q.whole || q)) continue; const g = gap(s, q), a = Math.atan2(q.e.y - e.y, q.e.x - e.x) - e.face; if (g < long(far) + 0.25 && Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) < Math.max(wide / 2, 0.35 / Math.max(g, 0.3)) && Math.abs(low(q) - e.z) < 1.4 && had.add(q.whole || q)) strike(s, q, d * s.more * (S.hard || 1) * M.hit); } });
      if (h.t > h.long) { s.hit = null; s.rest = h.a.end ? 0 : S.rest; } return;
    }
    const all = aims(s.by); let q = ward;
    if (s.go) { const d = (f) => Math.hypot(f.e.x - s.go.x, f.e.y - s.go.y), far = Math.hypot(s.go.x - e.x, s.go.y - e.y); q = all.filter((f) => d(f) < 4.5).sort((a, b) => d(a) - d(b))[0] || null; if (!q) { if (far > 0.7 && walk(s, s.go.x, s.go.y, dt)) return; s.go = null; } }
    if (!q) q = all.sort((a, b) => gap(s, a) - gap(s, b))[0]; if (!q) return; const which = next(s, gap(s, q)), act = S.acts[which]; s.near = gap(s, q) < near0 + 2;
    // each comes at whoever it is from its own side, so the four stand round them and not in one another
    const pals = list(s.by).filter((o) => o !== s && !o.over), away2 = Math.atan2(e.y - q.e.y, e.x - q.e.x); let side = 0; for (const o of pals) { const b = Math.atan2(o.e.y - q.e.y, o.e.x - q.e.x), g = Math.atan2(Math.sin(away2 - b), Math.cos(away2 - b)); if (gap(o, q) < 3.4 && Math.abs(g) < 1.15) side += (g || (s.kind - o.kind) * 0.2) > 0 ? 1 : -1; }
    if ((gap(s, q) > near0 + 0.1 * Math.min(1, M.far) && !(act.far && sees(s.p, q))) || (act.bolt && !sees(s.p, q))) { const far = gap(s, q), A = away2 + mid(side, -1, 1) * 0.9, r = act.bolt ? 0 : near0 * 0.9, near = far < 5 + near0 && r; if (!walk(s, q.e.x + (near ? Math.cos(A) * r : 0), q.e.y + (near ? Math.sin(A) * r : 0), dt) && !walk(s, q.e.x, q.e.y, dt)) turnTo(s, q); return; }
    if (!act.bolt && pals.some((o) => Math.hypot(o.e.x - e.x, o.e.y - e.y) < 0.8 && (o.kind < s.kind || o.hit)) && side && s.n < 40 && !(s.round > 1.2)) { s.round = (s.round || 0) + dt; const A = away2 + mid(side, -1, 1) * 0.55, r = Math.max(Math.min(0.8, near0), gap(s, q)); if (walk(s, q.e.x + Math.cos(A) * r, q.e.y + Math.sin(A) * r, dt)) return; } else if (s.round) s.round = Math.max(0, s.round - dt * 0.5);
    turnTo(s, q); if (s.rest > 0) return; const c = s.p.acts && s.p.acts[act.mv]; s.hit = { a: act, q, t: 0, did: [], long: act.end || (c ? c.getClip().duration - 0.1 : 1) }; s.last = which; if (act.far) { s.spare = s.t + SPARE; s.act = 0; } else s.act = (which + 1) % S.acts.length; s.n++; s.p.greet = act.mv; onNoise(s.kind === 1 ? 'swing_heavy_1' : 'swing_light_1', e.x, e.y, 0.5);
  }
  function strike(s, q, d) { const g = low(q) - drop(q.e.x, q.e.y) + q.size * 0.55; for (let i = 0; i < 7; i++) puff(q.e.x, g, q.e.y, rnd(-2, 2), rnd(-0.4, 1.8), rnd(-2, 2), rnd(0.35, 0.7), rnd(0.18, 0.32), { c: i % 3 ? INK : GLARE, a: 0.85, drag: 3 }); onTouch(s.by, q, d, s); }
  // a blow's own picture: drawn once, where it lands, gone in a moment
  const shots = {}, flashes = [], shot = (n) => shots[n] || (shots[n] = (() => { const t = new THREE.TextureLoader().load(`/static/draft-shades/${n}.webp?v=${version}`); t.colorSpace = THREE.SRGBColorSpace; return t; })()), SQ = new THREE.PlaneGeometry(1, 1);
  function flash(n, x, y, z, face, wide, secs) {
    const burst = n === 'burst', t = burst ? shot(n).clone() : shot(n), m = new THREE.Mesh(SQ, new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, side: THREE.DoubleSide, opacity: 0.95 })); if (burst) { t.repeat.set(0.25, 1); t.needsUpdate = true; }
    const g = new THREE.Group(); g.add(m); g.position.set(x, y, z); g.rotation.y = -face; m.renderOrder = 11; scene.add(g);      // along x of the group: the way he faces
    if (n === 'blow') m.rotation.x = -Math.PI / 2; else if (n === 'streak') { m.rotation.x = -Math.PI / 3; } else if (n === 'palm_ring') m.rotation.y = Math.PI / 2; flashes.push({ g, m, n, wide, secs, t: 0 });
  }
  function stepFlashes(dt, eye) {
    for (let i = flashes.length - 1; i >= 0; i--) { const f = flashes[i], k = (f.t += dt) / f.secs; if (k >= 1) { scene.remove(f.g); if (f.n === 'burst') f.m.material.map.dispose(); f.m.material.dispose(); flashes.splice(i, 1); continue; }
      const w = f.wide * (f.n === 'palm_ring' ? mix(0.3, 1, soft(0, 0.7, k)) : f.n === 'blow' ? mix(0.8, 1.05, soft(0, 0.5, k)) : 1); f.m.scale.set(w, f.n === 'streak' ? w * 0.34 : w, 1); f.m.material.opacity = 0.95 * (1 - soft(0.45, 1, k)); if (f.n === 'burst') { f.m.material.map.offset.x = Math.min(3, Math.floor(k * 4)) * 0.25; if (eye) f.m.lookAt(eye); } }
  }
  function blows(s) {      // what its move shows at this moment
    const p = s.p, h = p.hit; if (!h) { s.fxOf = null; return; } if (s.fxOf !== h) { s.fxOf = h; s.fxN = 0; } const a = s.S.acts.find((x) => x.mv === h.mv), l = a && a.fx; if (!l) return;
    while (s.fxN < l.length && h.t >= l[s.fxN][0]) { const [, n, ahead0, wide0] = l[s.fxN++], K = mid(might(s.kind).far, 0.6, 4), ahead = ahead0 * K, wide = wide0 * (n === 'palm_ring' ? 1 : K), f = s.e.face, x = s.e.x + Math.cos(f) * ahead, z = s.e.y + Math.sin(f) * ahead; flash(n, x, n === 'blow' ? floor(x, z) + 0.05 : floor(s.e.x, s.e.y) + p.size * (n === 'palm_ring' ? 0.68 : 0.62), z, f, wide, n === 'blow' ? 0.5 : n === 'palm_ring' ? 0.3 : 0.2); }
  }
  // the Warlock's: a crescent of shadow that follows whoever it is for
  const bolts = [], ORB = pic(64, (x) => { const g = x.createRadialGradient(32, 32, 2, 32, 32, 31); g.addColorStop(0, '#f0e2ff'); g.addColorStop(0.22, '#a45cff'); g.addColorStop(0.5, 'rgba(38,14,70,.95)'); g.addColorStop(1, 'rgba(10,4,20,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); });
  function shoot(s, q, d) { if (!q) return; const m = new THREE.Group(), c = new THREE.Mesh(SQ, new THREE.MeshBasicMaterial({ map: shot('crescent'), transparent: true, depthWrite: false, side: THREE.DoubleSide })), o = new THREE.Sprite(new THREE.SpriteMaterial({ map: ORB, transparent: true, depthWrite: false, opacity: 0.75 })); c.rotation.set(-Math.PI / 2 + 0.35, 0, 0); c.scale.setScalar(1.9); c.position.z = 0.35; o.scale.setScalar(0.5); m.add(c, o); m.renderOrder = c.renderOrder = 10; m.bits = [c, o]; const h = s.p.body && (s.p.body.getObjectByName(s.S.from || 'hand_R') || s.p.body.getObjectByName('hand_L')); if (h) { h.updateWorldMatrix(true, false); h.getWorldPosition(m.position); } else waist(s.p, m.position); scene.add(m); bolts.push({ m, s, q, d, t: 0 }); onNoise('power_fly', s.e.x, s.e.y, 0.4); }
  function stepBolts(dt) {
    for (let i = bolts.length - 1; i >= 0; i--) {
      const b = bolts[i], S2 = b.s.S, o = b.m.position; b.t += dt; waist(b.q, v); v.y -= drop(v.x, v.z); v.sub(o); const l = v.length(), m = 11 * dt, there = l < m + 0.2;
      if (there || b.t > Math.max(2, (S2.reach * might(b.s.kind).far) / 11 + 1.5) || b.q.gone || floor(o.x, o.z) > o.y + 0.1) { if (there) { if (b.d) strike(b.s, b.q, b.d); flash('burst', o.x, o.y, o.z, 0, 1.5, 0.32); } for (let c = 0; c < 6; c++) puff(o.x, o.y, o.z, rnd(-1.5, 1.5), rnd(-1, 1.5), rnd(-1.5, 1.5), 0.5, 0.25, { c: c % 2 ? INK : GLARE, drag: 3 }); scene.remove(b.m); for (const c of b.m.bits) c.material.dispose(); bolts.splice(i, 1); continue; }
      o.addScaledVector(v, m / l); b.m.rotation.y = Math.atan2(-v.x, -v.z); b.m.bits[0].scale.setScalar(1.9 * soft(0, 0.15, b.t)); b.m.bits[1].material.rotation += dt * 5; if (Math.random() < dt * 40) puff(o.x, o.y, o.z, 0, 0.2, 0, rnd(0.4, 0.7), 0.22, { c: Math.random() < 0.3 ? PLUM : INK });
    }
  }
  // the smoke each one wears: from its feet, its back and its hands, more when it moves
  const BONES = ['chest', 'spine', 'hips', 'hand_L', 'hand_R', 'foot_L', 'foot_R'];
  function wear(p, dt, much) {
    const b = p.smokeB || (p.smokeB = BONES.map((n) => p.body.getObjectByName(n)).filter(Boolean)); if (!b.length) return; const a = p.smokeAt || (p.smokeAt = { x: p.e.x, y: p.e.y, owe: 0 }), vx = mid((p.e.x - a.x) / Math.max(dt, 1e-3), -9, 9), vz = mid((p.e.y - a.y) / Math.max(dt, 1e-3), -9, 9); a.x = p.e.x; a.y = p.e.y; a.owe = Math.min(6, a.owe + dt * much * (1 + Math.hypot(vx, vz) * 0.2));
    while (a.owe > 1) { a.owe--; b[Math.floor(Math.random() * b.length)].getWorldPosition(v); puff(v.x + rnd(-0.12, 0.12), v.y + rnd(-0.06, 0.1), v.z + rnd(-0.12, 0.12), vx * 0.16 + rnd(-0.15, 0.15), rnd(0.05, 0.4), vz * 0.16 + rnd(-0.15, 0.15), rnd(0.8, 1.5), rnd(0.16, 0.3) * p.size, { c: Math.random() < 0.22 ? PLUM : INK, a: 0.6 }); }
  }
  // where its edge is now (a blow may have one of its own: the butt of the spear, a fist, a foot), the trail as wide again as that
  function edge(s, A) { const x = (A && A.edge) || s.S.edge; if (!x) return false; const l = s.p.edgeB || (s.p.edgeB = {}), b = l[x[0]] || (l[x[0]] = s.p.body.getObjectByName(x[0])); if (!b) return false; b.updateWorldMatrix(true, false); e1.fromArray(x[1]).applyMatrix4(b.matrixWorld); e2.fromArray(x[2]).applyMatrix4(b.matrixWorld); side.subVectors(e2, e1); e1.addScaledVector(side, -(x[3] === undefined ? 1.5 : x[3])); e2.addScaledVector(side, 0.14); const l2 = e1.distanceTo(e2); e1.y -= l2 * 0.3; e2.y += l2 * 0.06; return true; }      // (leaning a little: a flat sweep seen from the side would be a thin line)
  function stepShade(s, dt) {
    const p = s.p, e = s.e; s.t += dt; if (p.failed) { vanish(s); return; } if (p.done && !p.root.parent) scene.add(p.root);
    if (s.mine && e.seized) { s.hit = null; s.go = null; } /* (in a titan's fist: draft-titans.js) */ else if (s.mine) { s.left -= dt; if (s.left <= 0 || s.hp <= 0) { vanish(s); return; } think(s, dt); e.z += (land(e.x, e.y) - e.z) * (1 - Math.exp(-dt * 14)); } else follow1(s, dt);
    if (s.S.zone) {      // the circle he guards, round her: brighter while somebody is in it
      const m = s.by.e, z = s.zoneM || (s.zoneM = (() => { const o = new THREE.Mesh(new THREE.RingGeometry(0.95, 1, 96), new THREE.MeshBasicMaterial({ color: 0x8a4dff, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide })); o.rotation.x = -Math.PI / 2; o.renderOrder = 4; scene.add(o); return o; })());
      z.position.set(m.x, floor(m.x, m.y) + 0.06, m.y); z.scale.setScalar(s.S.zone * soft(0, 0.5, s.t)); z.material.opacity += ((s.alarm ? 0.75 : 0.3) - z.material.opacity) * (1 - Math.exp(-dt * 8));
    }
    s.pool.position.set(e.x, floor(e.x, e.y) + 0.03, e.y); s.pool.rotation.y += dt * 0.9; s.pool.scale.setScalar(p.size * 1.15 * soft(0, 0.4, s.t)); if (!p.done) return;
    e.t += dt; draw(p, dt); const k = soft(0.05, 0.42, s.t); p.model.scale.set(mix(0.75, 1, k), mix(0.05, 1, k), mix(0.75, 1, k)); wear(p, dt, 9); blows(s);      // up out of the ground
    s.calm = p.hit ? 0 : (s.calm === undefined ? 9 : s.calm + dt);
    // the blade leaves its mark in the air only while it cuts, not while it is lifted or brought back
    const A = p.hit && s.S.acts.find((x) => x.mv === p.hit.mv), cuts = A && A.hits.some(([at]) => p.hit.t > at - 0.2 && p.hit.t < at + 0.12);
    if (cuts && s.cutOf !== p.hit) { s.cutOf = p.hit; if (s.r) { (s.old || (s.old = [])).push(s.r); s.r = null; } }
    if (cuts && edge(s, A)) { if (!s.r) s.r = slash(); s.r.k = 0; const U = s.r.m.material.uniforms; U.on.value = Math.min(1, U.on.value + dt * 16); lay(s.r, e1, e2); } else if (s.r) { (s.old || (s.old = [])).push(s.r); s.r = null; }
    if (s.old) for (let i = s.old.length - 1; i >= 0; i--) { const r = s.old[i]; r.k = (r.k || 0) + dt / SLASH; if (r.k >= 1) { unlay(r); s.old.splice(i, 1); } else r.m.material.uniforms.k.value = r.k; }
  }
  // another player's, as their game says it is
  function follow1(s, dt) { const e = s.e, [x, y, z, f] = s.net, d = Math.hypot(x - e.x, y - e.y), k = 1 - Math.exp(-dt * 9); if (d > 2.6) { smoke(e.x, e.y, s.p.size); smoke(x, y, s.p.size); s.p.smokeAt = null; } const far = d > 2.6 ? 1 : k, mx = (x - e.x) * far, my = (y - e.y) * far; e.x += mx; e.y += my; e.z += (z - e.z) * k; e.face += Math.atan2(Math.sin(f - e.face), Math.cos(f - e.face)) * k; e.move = s.mv || d > 0.12 ? 'run' : 'stand'; if (e.move === 'run') stepCycle(e, Math.hypot(mx, my), true, dt); }
  function follow(by, k, sh) {
    if (!sh.length && !troops.has(by)) return; const l = squad(by), here = new Set();
    for (const [kind, x, y, z, f, m, hp, n, act] of sh) {
      here.add(kind); let s = l[kind]; if (hp <= 0) { if (s) fell(s); continue; } if (!s) { s = rise(by, kind, x, y, { hp, secs: 99, face: f, k, more: sh.length > 1 ? ALL.more : 1 }); s.n = n; } if (hp < s.hp - 0.5) s.show = 4; s.hp = hp; s.net = [x, y, z, f]; s.mv = m;
      if (n !== s.n) { s.n = n; const a = s.S.acts[act] || s.S.acts[0]; s.p.greet = a.mv; if (a.bolt) { const q = foes(by).sort((p1, p2) => gap(s, p1) - gap(s, p2))[0]; for (const [at] of a.hits) setTimeout(() => { if (!s.over) shoot(s, q, 0); }, (at * 1000) / strikes(kind)); } }
    }
    for (const s of l) if (s && !here.has(s.kind)) vanish(s);
  }
  // ------------------------------------------------------------------ every picture
  function update(p, dt) {
    if (p.c.id !== WHO || !p.body || !p.acts) return; const a = of(p); if (p.fanM === undefined) { p.fanM = p.body.getObjectByName('Fan') || null; p.fanBig = []; p.hold = []; p.open = []; p.body.traverse((o) => { if (/^HandHold/.test(o.name)) p.hold.push(o); if (/^HandOpen/.test(o.name)) p.open.push(o); }); if (p.fanM) p.fanM.traverse((o) => { const j = o.morphTargetDictionary && o.morphTargetDictionary.big; if (j !== undefined) p.fanBig.push([o, j]); }); }
    if (a.h !== p.hit) { a.h = p.hit; a.was = -1; } const mv = p.hit ? p.hit.mv : '', t = p.hit ? p.hit.t : -1, K = THROW[mv], dark = strong(p);
    if (K && t >= K.fire && a.was < K.fire) toss(p);
    if (p.fanM) { a.grow += ((dark ? 1.75 : 1) - a.grow) * (1 - Math.exp(-dt * 9)); const here = a.out <= 0, big = K && t < K.fire ? mix(a.grow, 2.2, soft(0.08, 0.34, t)) : a.grow;      // (the part she holds never changes size: only what is above her hand grows)
      p.fanM.visible = here; const let1 = p.down && p.acts.fall && p.down.t >= 0.8; /* (fallen: her fan has left her hand) */ for (const o of p.hold) o.visible = here && !let1; for (const o of p.open) o.visible = !here || !!let1; for (const [o, j] of p.fanBig) o.morphTargetInfluences[j] = big - 1; if (dark && Math.random() < dt * 13) { palm(p, v); puff(v.x + rnd(-0.25, 0.25), v.y + rnd(0, 0.35), v.z + rnd(-0.25, 0.25), 0, rnd(0.2, 0.6), 0, rnd(0.5, 0.9), 0.28, { c: Math.random() < 0.3 ? GLARE : INK, a: 0.75 }); } }
    if ((mv === 'attack_call' || mv === 'attack_power') && t < 0.9 && Math.random() < dt * 40) { const A = rnd(0, TAU), r = rnd(0.3, 0.9) * p.size; puff(p.e.x + Math.cos(A) * r, floor(p.e.x, p.e.y) + 0.05, p.e.y + Math.sin(A) * r, -Math.cos(A) * 0.4, rnd(0.5, 1.4), -Math.sin(A) * 0.4, rnd(0.7, 1.2), rnd(0.3, 0.5), { c: Math.random() < 0.3 ? PLUM : INK }); }
    // her own game calls them, as her hand makes the sign; the others' games are told of them (follow)
    if (p.want && p.hit) { const w = p.want, at = mv === 'attack_call' ? CALL.at : mv === 'attack_power' ? ALL.at : -1; if (at > 0 && t >= at) { p.want = null; if (mv === 'attack_call') api.call(p, w.kind, w.spot); else api.callAll(p); } }
    if (a.flit) {      // changing places with her shadow: she is not seen until she is there
      const w = a.flit, gone = Math.hypot(p.e.x - w.x, p.e.y - w.y), step = Math.hypot(p.e.x - w.px, p.e.y - w.py); w.t += dt; w.px = p.e.x; w.py = p.e.y; const there = w.t > 0.8 || (w.t > 0.14 && gone > 0.4 && step < 0.08); p.model.visible = there;
      if (there) { a.flit = null; smoke(p.e.x, p.e.y, p.size); }
    }
    if (dark) wear(p, dt, 6); a.was = t;      // (the owner, 12 Dec 2026: no dark smoke on her or her fan but while she calls a shadow, and in her super)
  }
  const clear = (p, x, y) => { for (const k of [Math.abs(land(x, y) - land(p.e.x, p.e.y)) < 0.8 ? 1 : 0.35, 0.35]) { const X = p.e.x + (x - p.e.x) * k, Y = p.e.y + (y - p.e.y) * k; if (open(p, X, Y)) return [X, Y]; } return [p.e.x, p.e.y]; };      // (nor behind a shield: by her then)
  // called onto an enemy, it comes out in front of them, on her side, never inside them
  const beside = (p, spot) => { let { x, y } = spot; for (let n = 0; n < 4; n++) { const q = foes(p).find((f) => Math.hypot(f.e.x - x, f.e.y - y) < 1); if (!q) break; const A = Math.atan2(p.e.y - q.e.y, p.e.x - q.e.x) + (n ? (n % 2 ? 0.8 : -0.8) * n : 0); x = q.e.x + Math.cos(A) * 1.15; y = q.e.y + Math.sin(A) * 1.15; } return clear(p, x, y); };
  const list = (p) => (troops.get(p) || []).filter(Boolean), all = () => [...troops.values()].flat().filter(Boolean);
  // (the owner, 13 Dec 2026) beaten, a shadow falls and lies there (static/draft-falls.js), as long as anybody does; then it is gone in smoke. `told`: for a moment its player's game goes on saying it is there with nothing left, so that the others' games see it fall
  const bodies = [], LIES = 10;
  function fell(s) { if (s.over || s.e.dead) return; s.hp = 0; s.e.dead = true; s.t = 0; s.hit = s.go = null; s.p.hit = null; s.e.move = 'stand'; s.show = 0; if (s.zoneM) { scene.remove(s.zoneM); s.zoneM.geometry.dispose(); s.zoneM.material.dispose(); s.zoneM = null; } if (s.r) { (s.old || (s.old = [])).push(s.r); s.r = null; } bodies.push(s); const l = troops.get(s.by); if (l && l[s.kind] === s) l[s.kind] = null; if (s.onGone) { const f = s.onGone; s.onGone = null; f(); } }
  function stepBody(s, dt) {
    const e = s.e, p = s.p; s.t += dt; if (s.t > LIES || s.by.gone || !p.done) { bodies.splice(bodies.indexOf(s), 1); vanish(s); return; } e.t += dt; e.z = land(e.x, e.y); draw(p, dt); p.model.scale.setScalar(1);
    const k = 1 - soft(0.2, 1.4, s.t); s.pool.scale.setScalar(p.size * 1.15 * Math.max(0.001, k)); if (s.t > LIES - 0.9) wear(p, dt, 12);
    if (s.old) for (let i = s.old.length - 1; i >= 0; i--) { const r = s.old[i]; r.k = (r.k || 0) + dt / SLASH; if (r.k >= 1) { unlay(r); s.old.splice(i, 1); } else r.m.material.uniforms.k.value = r.k; }
  }
  const api = { update, list, all, follow,
    chars, called: (p) => list(p).some((s) => s.mine && s.more === 1), strong, out: (p) => of(p).out > 0,
    step: (dt, eye) => { for (const s of all()) if (s.by.gone) vanish(s); else if (s.hp <= 0) fell(s); else stepShade(s, dt); for (const s of [...bodies]) stepBody(s, dt); stepFans(dt); stepBolts(dt); stepFlashes(dt, eye); stepPuffs(dt); },
    put: (p) => { for (const s of [...list(p), ...bodies.filter((b) => b.by === p && p.gone)]) { s.onGone = null; const i = bodies.indexOf(s); if (i >= 0) bodies.splice(i, 1); vanish(s); } troops.delete(p); state.delete(p); },
    call: (p, kind, spot, done) => { const S = SHADES[kind], s = rise(p, kind, ...(S.zone ? beside(p, { x: p.e.x + Math.cos(p.e.face + 0.7) * 1.15, y: p.e.y + Math.sin(p.e.face + 0.7) * 1.15 }) : beside(p, spot)), { hp: CALL.hp * (S.hp || 1), secs: CALL.secs, mine: true, face: p.e.face }); s.onGone = done; },
    // which one her second attack called (-1: none); whether the one who changes places with her is there
    kind: (p) => { const s = list(p).find((q) => q.mine && q.more === 1); return s ? s.kind : -1; }, canSwap: (p) => list(p).some((s) => s.mine && s.S.swap && s.p.done && s.t > 0.4), canSend: (p) => list(p).some((s) => s.mine && s.S.sent),
    // she and her shadow change places: where she comes out (nothing: there is none). Out of her second attack it is gone then, out of her super it goes on from where she stood
    swap: (p) => { const s = list(p).find((q) => q.mine && q.S.swap && q.p.done && q.t > 0.4); if (!s) return null; const to = { x: s.e.x, y: s.e.y, face: s.e.face }, x = p.e.x, y = p.e.y; api.flit(p); blink(s, x, y); if (s.more === 1) vanish(s); return to; },
    flit: (p) => { smoke(p.e.x, p.e.y, p.size); of(p).flit = { t: 0, x: p.e.x, y: p.e.y, px: p.e.x, py: p.e.y }; if (p.model) p.model.visible = false; },
    // sent somewhere else
    send: (p, spot) => { const s = list(p).find((q) => q.S.sent); if (!s) return false; s.go = { ...spot }; s.hit = null; ring(spot.x, floor(spot.x, spot.y), spot.y, 8, 1, 0.8, 0.3, {}); return true; },
    callAll: (p, done) => { let n = SHADES.length; SHADES.forEach((S, i) => { const A = p.e.face + (i - 1.5) * 0.75, s = rise(p, i, ...clear(p, p.e.x + Math.cos(A) * 1.7, p.e.y + Math.sin(A) * 1.7), { hp: Math.min(100, ALL.hp * (S.hp || 1)), secs: ALL.secs, more: ALL.more, mine: true, face: p.e.face }); s.onGone = () => { if (--n <= 0 && done) done(); }; }); },
    hurt: (p, kind, d) => { const s = squad(p)[kind]; if (s) { s.hp = Math.max(0, s.hp - d * (s.S.takes || 1) * (holds(kind) / Math.max(1, tune(`shade.${KEYS[kind]}.health`, holds(kind))))); s.show = 4; } },
    bodies: () => bodies.map((s) => s.p), wire: (p) => [...list(p), ...bodies.filter((b) => b.by === p && b.t < 1.2 && !(troops.get(p) || [])[b.kind])].filter((s) => s.mine).map((s) => [s.kind, +s.e.x.toFixed(2), +s.e.y.toFixed(2), +Math.max(0, s.e.z).toFixed(2), +Math.atan2(Math.sin(s.e.face), Math.cos(s.e.face)).toFixed(2), s.e.move === 'stand' ? 0 : 1, Math.round(s.hp), s.n, s.last]),
    count: () => ({ puffs: puffs.length, flying: flying.length, shades: all().length, bolts: bolts.length }) };
  return api;
}
