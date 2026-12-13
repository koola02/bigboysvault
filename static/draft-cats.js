// Felis's power (release 135, the owner, 9 Dec 2026): a spirit cat comes out of her hands and goes to whoever she aims at: a big cute white
// one to a teammate (60 % of full health back over five seconds), a big creepy black one to an opponent (slowed, hurt a little, for as long).
// Ten strings run from the tips of her fingers to it and follow her wherever she goes; out of range, they snap. (release 136, the owner: "cats ...
// 3d view", "the small cat 3d", "slightly ghostly ... transparent effect to their edges") Both are real shapes with bones (GPTcode/3d/out/cats:
// cats.bin holds one sitting and one running; the drawings lie on them), see-through towards their edges. Her move: 3d/out/felis/anim/power.py.
// (release 149, the owner: "stuns enemy for 1 sec if they stayed inside the range for atleast 4 seconds") `stun`: held that long by the black one, in reach of her strings
// (release 169, the owner, for Sora the assassin) no more white cat: one target only; it stays behind them, wherever they go, for five seconds: three of them slower and
// slower (`left`: how much of their speed is left, second by second), two of them held fast. `far`: so far from her, the strings snap
import { tune } from '/static/draft-tune.js?v=201';
export const CAT = { send: 0.74, get secs() { return tune('c.felis.drain', 5); }, stun: 3, get stunned() { return tune('c.felis.stun', 2); }, left: [0.5, 0.4, 0.3], miss: 0.8, range: 14, far: 26 };
const DIR = '/static/draft-cats/', V = 3, MOVE = 'attack_power', TALL = 1.9, FOOT = 0.95, FRONT = 0.93;
// where the strings are tied on it (its right side; mirrored for the left): the bone and the place, thumb to little finger
const TIE = { sit: [['fore', [0.09, -0.86, 0.5]], ['head', [0.4, 0.2, 0.42]], ['ear', [0.4, 0.82, 0.4]], ['chest', [0.22, -0.2, 0.42]], ['body', [0.38, -0.62, 0.1]]], run: [['fl2', [0.48, -0.5, 0.11]], ['head', [0.6, 0.1, 0.16]], ['ear', [0.5, 0.5, 0.2]], ['root', [0, 0.05, 0.14]], ['t4', [-0.8, 0.34, 0.02]]],
  // (release 169) the black beast's own places
  sitblack: [['paw', [0.42, -0.80, 0.44]], ['head', [0.36, 0.34, 0.52]], ['ear', [0.32, 0.78, 0.54]], ['chest', [0.30, -0.08, 0.44]], ['body', [0.42, -0.5, -0.05]]], runblack: [['paw', [0.32, -0.47, 0.16]], ['head', [0.72, 0.2, 0.15]], ['ear', [0.68, 0.45, 0.13]], ['root', [0, 0.22, 0.1]], ['t4', [-1.1, 0.28, 0.02]]] };
const LOOK = { white: { line: 0xffe3f0, rim: 0xff3f95, dot: 0x4dffd0 }, black: { line: 0xa50f28, rim: 0x1a0206, dot: 0xff4a38 } };

// its fur, the folds of it, the light round its edges, the tip of its tail, the inside of its ears; how much of it can be seen: in the middle, at the edge
const FUR = { white: { fur: 0xfff7fb, fold: 0xf3a6c6, glow: 0xffa6d0, tip: 0x8df0e4, ear: 0xff9db2, mid: 0.975, edge: 0.1 }, black: { fur: 0x0b090d, fold: 0x4a0612, glow: 0xb30d22, tip: 0x7a0817, ear: 0x7a0817, mid: 0.985, edge: 0.78 } };

// (release 169, the owner: "black cat overhauled ... less thin, less cartoonish, scarier; keep the face structure, more menacing, open eyes; deep crimson aura") the black one
// is a beast of its own now (GPTcode/3d/out/cats_black: cats_black.bin, its face drawing, its fur): the same wide eyes and grin, with a jaw that opens, a heavy body, paws that close.
// Where its eyes are (they glow), how close its fur lies
const EYES = { sit: [[-0.165, 0.43, 0.785], [0.165, 0.43, 0.785]], run: [[0.80, 0.264, 0.082], [0.80, 0.264, -0.082]] }, TILE = { sit: 2.1, run: 4.2 };
// A cat flat out (rotary gallop): near hind, off hind, [stretched out, off the ground], off fore, near fore, [gathered up under itself, off the ground]. The back straightens
// after the hind feet push off and rounds after the fore feet do. One leg's round from when its foot comes down (0.24 of it on the ground): shoulder, elbow, wrist; hip, knee, hock
const GAIT = { rate: 2.35, down: { hl: 0, hr: 0.09, fr: 0.43, fl: 0.53 }, at: { f: [0, 0.12, 0.24, 0.38, 0.55, 0.72, 0.88], h: [0, 0.12, 0.24, 0.36, 0.52, 0.72, 0.88] },
  f: [[0.62, 0, -0.7, -0.85, -0.3, 0.5, 0.82], [-0.45, -0.2, -0.5, 0.45, 1.25, 0.7, -0.25], [0.1, 0.3, -0.2, -1.1, -1.3, -0.8, 0]], h: [[0.6, 0.1, -0.85, -1.15, -0.65, 0.45, 0.8], [0.15, -0.1, 0.55, 0.35, -0.9, -0.9, -0.1], [0.1, 0.25, -0.6, -0.75, 0.4, 0.5, 0.1]] };
const round = (xs, ys) => { const n = xs.length, X = (i) => xs[(i + n) % n] + Math.floor(i / n), Y = (i) => ys[(i + n) % n], S = (i) => (Y(i + 1) - Y(i - 1)) / (X(i + 1) - X(i - 1)); return (p) => { p -= Math.floor(p); let i = n - 1; while (xs[i] > p) i--; const d = X(i + 1) - X(i), k = (p - X(i)) / d, k2 = k * k, k3 = k2 * k; return (2 * k3 - 3 * k2 + 1) * Y(i) + (k3 - 2 * k2 + k) * d * S(i) + (3 * k2 - 2 * k3) * Y(i + 1) + (k3 - k2) * d * S(i + 1); }; };
for (const l of ['f', 'h']) GAIT[l] = GAIT[l].map((y) => round(GAIT.at[l], y));

export function createCats({ THREE, scene, camera, maxAniso, land, drop, fingers, choose, onHold, onEnd, onStun = () => {}, sound, warm = () => {}, reach = () => CAT.range }) {
  const tex = {}, load = (n, dir = DIR, v = V) => new Promise((ok, no) => new THREE.TextureLoader().load(`${dir}${n}.webp?v=${v}`, (t) => { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = Math.min(4, maxAniso); if (/^(sit|run)_/.test(n)) t.flipY = false; tex[n] = t; ok(); }, undefined, no));
  let on = false, asked = null, heart, paw, smoke;
  const start = () => asked || (asked = Promise.all([...['sit_black', 'run_black', 'ring_black', 'heart', 'paw', 'bloom', 'fur_black', 'smoke_black'].map((n) => load(n)), shapes()]).then(() => { heart = many('heart', 60, 14); paw = many('paw', 40, 14); smoke = many('smoke_black', 110, 11); tex.fur_black.wrapS = tex.fur_black.wrapT = THREE.RepeatWrapping; tex.fur_black.needsUpdate = true; on = true; const all = ['black'].flatMap((k) => ['sit', 'run'].map((w) => make(k, w))); warm(all.map((c) => c.g), ['black'].flatMap((k) => [tex['sit_' + k], tex['run_' + k]])); all.forEach(put); }).catch((err) => { asked = null; throw err; }));
  const rnd = (a, b) => a + Math.random() * (b - a), mid = (x) => Math.min(1, Math.max(0, x)), soft = (k) => k * k * (3 - 2 * k), ease = (k) => 1 - (1 - k) ** 3, back = (k) => 1 + 2.7 * (k - 1) ** 3 + 1.7 * (k - 1) ** 2;
  const v = new THREE.Vector3(), w = new THREE.Vector3(), right = new THREE.Vector3(), up = new THREE.Vector3(), q = new THREE.Quaternion(), q2 = new THREE.Quaternion(), M = new THREE.Matrix4(), one = new THREE.Vector3(), Z = new THREE.Vector3(0, 0, 1);
  const sprite = (n, order) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex[n], transparent: true, depthWrite: false, opacity: 0 })); s.renderOrder = order; scene.add(s); return s; };
  function many(n, most, order) { const m = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: tex[n], transparent: true, depthWrite: false, alphaTest: 0.02 }), most); m.count = 0; m.frustumCulled = false; m.renderOrder = order; scene.add(m); return { m, most, list: [] }; }
  function bit(f, x, y, z, vx, vy, vz, life, size, spin = 0) { if (f.list.length >= f.most) f.list.shift(); f.list.push({ x, y, z, vx, vy, vz, t: 0, life, size, a: rnd(-0.35, 0.35), s: spin }); }
  function bits(dt) {
    for (const f of [heart, paw, smoke]) {
      f.list = f.list.filter((p) => (p.t += dt) < p.life);
      f.list.forEach((p, i) => { const d = Math.exp(-1.6 * dt); p.vx *= d; p.vz *= d; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; const k = p.t / p.life; q2.setFromAxisAngle(Z, p.a + p.s * p.t + 0.2 * Math.sin(p.t * 4 + p.a * 9)); q.copy(camera.quaternion).multiply(q2); M.compose(v.set(p.x, p.y - drop(p.x, p.z), p.z), q, one.setScalar(p.size * Math.min(1, k * 6) * Math.min(1, (1 - k) * 2.5))); f.m.setMatrixAt(i, M); });
      f.m.count = f.list.length; if (f.list.length) f.m.instanceMatrix.needsUpdate = true;
    }
  }
  // the shapes: one sitting, one running; the white cat's and the black one's
  const geo = {}, defs = {};
  async function shapes() {
    await Promise.all([['black', 'cats_black']].map(async ([kind, file]) => {
    const b = await (await fetch(`${DIR}${file}.bin?v=${V}`)).arrayBuffer(), n = new DataView(b).getUint32(0, true), H = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))), at = 4 + n;
    for (const w in H) {
      const D = H[w], g = new THREE.BufferGeometry(), a = (T, [o, c], size, norm) => new THREE.BufferAttribute(new T(b, at + o, c), size, norm), P = new Float32Array(D.n * 3), q = new Int16Array(b, at + D.pos[0], D.pos[1]);
      for (let i = 0; i < D.n; i++) for (let j = 0; j < 3; j++) P[i * 3 + j] = (q[i * 4 + j] / 32767) * D.scale;
      g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', a(Int8Array, D.nor, 4, true)); g.setAttribute('soft', a(Int8Array, D.soft, 4, true)); g.setAttribute('uv', a(Uint16Array, D.uv, 2, true)); g.setAttribute('k4', a(Uint8Array, D.k, 4, true)); g.setAttribute('skinIndex', a(Uint8Array, D.j, 4)); g.setAttribute('skinWeight', a(Uint8Array, D.w, 4, true)); g.setIndex(a(Uint16Array, D.ix, 1)); geo[kind + w] = g; if (D.aura) { const o = new THREE.BufferGeometry(); for (const n in g.attributes) o.setAttribute(n, g.attributes[n]); o.setIndex(g.index); o.setDrawRange(0, D.aura); geo[kind + w + 'aura'] = o; } defs[kind + w] = D.bones;
    }
    }));
  }
  const vs = `#include <common>
#include <skinning_pars_vertex>
attribute vec3 soft; attribute vec4 k4; uniform float uPush, uT; varying vec3 vN, vS, vV, vP, vR; varying vec2 vU; varying vec4 vK;
void main() { vec3 transformed = position, objectNormal = normal, s = soft; vP = position; vR = soft; vU = uv; vK = k4;
#include <skinbase_vertex>
#include <skinnormal_vertex>
#include <skinning_vertex>
#ifdef USE_SKINNING
s = (skinMatrix * vec4(s, 0.0)).xyz;
#endif
#ifdef BEAST
if (uPush > 0.0) { float lick = 0.5 + 0.5 * sin(position.x * 12.0 + position.z * 10.0 + 2.2 * sin(position.y * 6.0 - uT * 2.4)); lick *= 0.55 + 0.45 * sin(position.y * 15.0 - position.x * 7.0 - uT * 3.6); transformed += normalize(s) * uPush * (0.45 + 0.9 * lick); transformed.y += uPush * 2.3 * lick * lick; vR = vec3(lick); }
#else
transformed += normalize(s) * uPush * (1.0 + 0.35 * sin(position.y * 13.0 + position.x * 9.0 - uT * 3.5));
#endif
vec4 mv = modelViewMatrix * vec4(transformed, 1.0); vV = -mv.xyz; vN = normalMatrix * objectNormal; vS = normalMatrix * s; gl_Position = projectionMatrix * mv; }`;
  // the cat itself: solid in the middle, less and less of it towards its edges, wisps running up it
  const fs = `uniform sampler2D map; uniform vec3 fur, fold, glow, tip; uniform float uO, uT, uMid, uEdge, uSit; varying vec3 vN, vS, vV, vP; varying vec2 vU; varying vec4 vK;
void main() { vec3 N = normalize(vN), S = normalize(vS), V = normalize(vV), L = normalize((viewMatrix * vec4(0.35, 0.8, 0.4, 0.0)).xyz); float n = dot(N, L), s = dot(S, L);
vec3 c = mix(mix(fur, tip, vK.z), mix(fold, tip * 0.62, vK.z), clamp(vK.y * 0.85 + 0.6 * smoothstep(0.08, 0.6, s - n) + 0.35 * smoothstep(0.1, -0.7, s), 0.0, 1.0)); c = mix(c, texture2D(map, vU).rgb, vK.x);
float f = max(0.0, 0.8 * dot(S, V) + 0.2 * dot(N, V)), e = 1.0 - f, wisp = 0.5 + 0.5 * sin(vP.y * 17.0 + 5.0 * sin(vP.x * 5.0 + vP.z * 4.0 + uT) - uT * 4.0);
c = mix(c, glow, 0.6 * smoothstep(0.5, 1.0, e) + 0.1 * wisp * smoothstep(0.2, 0.8, e));
float al = mix(uEdge, uMid, smoothstep(0.03, 0.46, f)); al *= 1.0 - 0.3 * wisp * smoothstep(0.35, 0.85, e); al *= mix(1.0, mix(0.55, 1.0, smoothstep(-0.97, -0.8, vP.y)), uSit); al = mix(al, 0.97, vK.w * smoothstep(0.0, 0.3, f));
gl_FragColor = vec4(c, al * uO);
#include <colorspace_fragment>
}`;
  // the black beast: the same, with fur all over it, the dark between lit by its own red
  const fb = `uniform sampler2D map, tile; uniform vec3 fur, fold, glow, tip; uniform float uO, uT, uMid, uEdge, uSit, uTile, uRun; varying vec3 vN, vS, vV, vP, vR; varying vec2 vU; varying vec4 vK;
void main() { vec3 N = normalize(vN), S = normalize(vS), V = normalize(vV), L = normalize((viewMatrix * vec4(0.35, 0.8, 0.4, 0.0)).xyz), R = abs(normalize(vR)); R = R * R * R; R /= R.x + R.y + R.z; vec3 p = vP * uTile;
vec2 a = uRun > 0.5 ? p.yx : p.xy, b = uRun > 0.5 ? vec2(p.z, p.y) : p.zy, d = uRun > 0.5 ? p.zx : p.xz; float h = texture2D(tile, a).g * R.z + texture2D(tile, b).g * R.x + texture2D(tile, d).g * R.y, n = dot(N, L), s = dot(S, L);
float f = max(0.0, 0.45 * dot(S, V) + 0.55 * dot(N, V)), e = 1.0 - f, wisp = 0.5 + 0.5 * sin(vP.y * 17.0 + 5.0 * sin(vP.x * 5.0 + vP.z * 4.0 + uT) - uT * 4.0);
vec3 c = mix(fur, tip, vK.z) * (0.35 + 1.5 * h) + vec3(0.030, 0.024, 0.034) * max(0.0, 0.6 * n + 0.4 * s) * (0.15 + 1.7 * h); c = mix(c, fold * (0.35 + 1.1 * h), clamp(vK.y * 0.95 + 0.35 * smoothstep(0.08, 0.6, s - n), 0.0, 1.0));
c += glow * 0.16 * smoothstep(0.0, 0.9, -s) * (0.5 + h);
c = mix(c, texture2D(map, vU).rgb, vK.x); float rim = smoothstep(0.55, 1.0, e) * (1.0 - vK.w); c = mix(c, glow * (0.45 + 0.9 * h), 0.8 * rim * (0.75 + 0.25 * wisp));
c *= 1.0 + 0.35 * vK.w * step(0.5, vU.x) * (1.0 - step(0.25, vU.y)) * (0.6 + 0.4 * sin(uT * 3.0));
float al = mix(uEdge, uMid, smoothstep(0.02, 0.34, f)); al *= 1.0 - 0.3 * wisp * smoothstep(0.45, 0.95, e); al = mix(al, 0.98, vK.w);
gl_FragColor = vec4(c, al * uO);
#include <colorspace_fragment>
}`;
  const faB = `uniform vec3 glow; uniform float uO, uT; varying vec3 vN, vS, vV, vP, vR; void main() { float f = abs(dot(normalize(vS), normalize(vV))), w = 0.5 + 0.5 * sin(vP.y * 9.0 + 2.5 * sin(vP.x * 6.0 + vP.z * 5.0 - uT) - uT * 4.4); w = 0.45 + 0.55 * w * w; gl_FragColor = vec4(glow * (0.22 + 0.7 * w * f), uO * 0.9 * smoothstep(0.0, 0.8, f) * w * (1.0 - smoothstep(0.05, 0.62, vR.x)));
#include <colorspace_fragment>
}`;
  let halo = null;
  function eyeGlow() { if (!halo) { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,60,24,.85)'); g.addColorStop(0.3, 'rgba(225,16,16,.45)'); g.addColorStop(0.65, 'rgba(150,0,10,.14)'); g.addColorStop(1, 'rgba(110,0,8,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); halo = new THREE.CanvasTexture(c); halo.colorSpace = THREE.SRGBColorSpace; } const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: halo, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); s.renderOrder = 11; return s; }
  // the light that lies round it, dying away outwards
  const fa = `uniform vec3 glow; uniform float uO, uT; varying vec3 vN, vS, vV, vP; varying vec2 vU; varying vec4 vK; void main() { float f = abs(dot(normalize(vS), normalize(vV))), w = 0.6 + 0.4 * sin(vP.y * 11.0 + vP.x * 7.0 - uT * 4.0); gl_FragColor = vec4(glow, uO * 0.42 * smoothstep(0.0, 0.85, f) * w);
#include <colorspace_fragment>
}`;
  const pool = {};
  function make(kind, w) {
    const id = kind + w, old = pool[id] && pool[id].pop(); if (old) { scene.add(old.g); return old; }
    const F = FUR[kind], col = (c) => ({ value: new THREE.Color(c) }), U = { map: { value: tex[w + '_' + kind] }, fur: col(F.fur), fold: col(F.fold), glow: col(F.glow), tip: col(w === 'sit' ? F.tip : F.ear), uO: { value: 1 }, uT: { value: rnd(0, 9) }, uMid: { value: F.mid }, uEdge: { value: F.edge }, uSit: { value: w === 'sit' ? 1 : 0 }, uPush: { value: 0 } }, bl = kind === 'black'; if (bl) Object.assign(U, { tile: { value: tex.fur_black }, uTile: { value: TILE[w] }, uRun: { value: w === 'run' ? 1 : 0 } });
    const g = new THREE.Group(), B = {}, D = defs[kind + w], list = D.map(([n, up, at]) => { const b = new THREE.Bone(); b.name = n; const o = up < 0 ? [0, 0, 0] : D[up][2]; b.position.set(at[0] - o[0], at[1] - o[1], at[2] - o[2]); b.at0 = b.position.clone(); B[n] = b; return b; });
    D.forEach(([, up], i) => (up < 0 ? g : list[up]).add(list[i])); g.updateMatrixWorld(true); const sk = new THREE.Skeleton(list), I = new THREE.Matrix4();
    const add = (o, order) => { const m = new THREE.SkinnedMesh((o.push && geo[kind + w + 'aura']) || geo[kind + w], new THREE.ShaderMaterial({ defines: bl ? { BEAST: 1 } : {}, uniforms: o.push ? { ...U, uPush: { value: o.push } } : U, vertexShader: vs, fragmentShader: o.f, transparent: true, depthWrite: !!o.deep, colorWrite: !o.deep, side: o.push ? THREE.BackSide : THREE.FrontSide })); m.bind(sk, I); m.frustumCulled = false; m.renderOrder = order; g.add(m); return m; };
    add({ f: 'void main() { gl_FragColor = vec4(0.0); }', deep: true }, 9); add({ f: bl ? fb : fs }, 10); add(bl ? { f: faB, push: w === 'sit' ? 0.085 : 0.055 } : { f: fa, push: 0.06 }, 9.5); g.visible = false; scene.add(g);
    const eyes = bl ? EYES[w].map((at) => { const s = eyeGlow(), o = D.find((x) => x[0] === 'head')[2]; s.position.set(at[0] - o[0], at[1] - o[1], at[2] - o[2]); s.scale.setScalar(w === 'sit' ? 0.40 : 0.21); B.head.add(s); return s; }) : []; if (bl && w === 'run') { B.pawL = B.fr2; B.pawR = B.fl2; }
    return { id, kind, w, g, B, U, sk, eyes };
  }
  function put(c) { scene.remove(c.g); c.g.visible = false; (pool[c.id] || (pool[c.id] = [])).push(c); }
  const turn = (b, x = 0, y = 0, z = 0) => { if (b) b.rotation.set(x, y, z); };
  const tv = new THREE.Vector3();
  // the black beast sits over them: slow and heavy, its head low and on its prey, its claws opening and closing over them; now and then it bares its fangs at them
  function looms(c, t, held) {
    const B = c.B, H = held, sn = Math.sin, br = sn(t * 1.9), w = sn(t * 0.95), up = (k) => Math.max(0, k), from = (b, x, y, z) => b.position.set(b.at0.x + x, b.at0.y + y, b.at0.z + z); c.U.uT.value = t;
    const n = (t - 0.75) % 2.3, j = t < 0.75 ? 0 : soft(mid(n / 0.13)) * (1 - soft(mid((n - 0.42) / 0.5))) * H, sh = j * sn(t * 46) * 0.03, flat = Math.min(1, 0.25 + 0.75 * up(sn(t * 0.8 - 0.6)) ** 2 * 0.6 + j);
    B.body.scale.set(1 + 0.014 * br, 1 + 0.010 * br, 1 + 0.024 * br); turn(B.body, 0.03 * H, 0, 0.02 * w); turn(B.chest, (0.17 + 0.02 * br) * H + 0.16 * j, 0.06 * w * H, 0.035 * w);
    from(B.head, 0, (-0.07 - 0.015 * br) * H - 0.03 * j, 0.05 * H + 0.11 * j); const gaze = Math.tanh(3 * sn(t * 0.85 + 0.6)); turn(B.head, 0.02 + (0.10 + 0.03 * br) * H - 0.13 * j, 0.15 * gaze + sh, 0.10 * sn(t * 0.62) * (1 - j) + sh);
    turn(B.jaw, 0.05 + 0.035 * br + 0.34 * j); turn(B.earL, -0.55 * flat, 0, 0.10 + 0.42 * flat + 0.25 * up(sn(t * 1.3)) ** 20 * sn(t * 30)); turn(B.earR, -0.55 * flat, 0, -0.10 - 0.42 * flat - 0.25 * up(sn(t * 1.1 + 2)) ** 20 * sn(t * 30));
    // shoulders rolling, one and then the other; a paw lifts, hangs, comes down with the claws spread
    for (const [l, sd, f] of [['L', -1, 0], ['R', 1, Math.PI]]) { const roll = sn(t * 1.25 + f), lift = soft(mid(0.5 + 0.9 * roll)); from(B['arm' + l], 0, 0.045 * roll * (0.4 + 0.6 * H), 0.03 * roll * H); turn(B['arm' + l], (-0.80 - 0.26 * lift - 0.10 * j) * H, 0, -sd * (0.13 + 0.10 * j - 0.10 * lift) * H); turn(B['fore' + l], (-0.30 - 0.22 * lift + 0.34 * j) * H, 0, 0); turn(B['paw' + l], (0.30 + 0.75 * lift - 0.65 * j + 0.10 * sn(t * 5 + f)) * H, 0, -sd * 0.16 * H); }
    const wh = sn(t * 1.35), lash = Math.sign(wh) * Math.abs(wh) ** 0.7; for (let i = 0; i < 9; i++) { const d = sn(t * 1.35 - i * 0.42), k = 0.03 + 0.017 * i; turn(B['tail' + i], (i > 3 ? 0.9 : 0.2) * k * sn(t * 2.1 - i * 0.6), (i < 4 ? 1.1 : 0.4) * k * d, (i > 2 ? 1.25 : 0) * k * d + (i > 6 ? 0.16 * lash * sn(t * 6) : 0)); }
    for (const e of c.eyes) e.material.opacity = c.U.uO.value * (0.62 + 0.14 * sn(t * 3) + 0.3 * j);
    // its red breath rises off its shoulders
    const tick = Math.floor(t * 11); if (H > 0.5 && tick !== c.tick) { c.tick = tick; const A = rnd(0, 6.28), g = c.g; tv.set(Math.cos(A) * 0.5, rnd(-0.4, 0.45), Math.sin(A) * 0.42 - 0.1).applyMatrix4(g.matrixWorld); const U = g.scale.x; bit(smoke, tv.x, tv.y + drop(tv.x, tv.z), tv.z, Math.cos(A) * 0.12, rnd(0.5, 1.1) * U, Math.sin(A) * 0.12, rnd(0.8, 1.4), rnd(0.35, 0.7) * U, rnd(-1, 1)); }
  }
  // ... and runs: the gallop above
  function gallops(c, t) {
    const B = c.B, a = t * GAIT.rate + 0.2, TAU = 6.2832, s = 0.18 + 0.82 * Math.cos((a - 0.93) * TAU), pitch = 0.09 * Math.sin((a - 0.06) * TAU), chest = -0.40 * s, hip = 0.46 * s; c.U.uT.value = t * 1.5;
    B.root.position.y = B.root.at0.y + 0.05 * Math.cos((a - 0.38) * 2 * TAU); turn(B.root, 0, 0, pitch); turn(B.hip, 0, 0, hip); turn(B.chest, 0, 0, chest); turn(B.head, 0.05 * Math.sin(t * 3), 0, -(pitch + chest) * 0.92 - 0.06); turn(B.jaw, 0, 0, -0.20 - 0.14 * Math.sin(a * TAU)); for (const l of ['L', 'R']) turn(B['ear' + l], 0, 0, 0.5 + 0.06 * s);
    for (const l in GAIT.down) { const f = GAIT[l[0]], p = a - GAIT.down[l]; for (let i = 0; i < 3; i++) turn(B[l + i], 0, 0, f[i](p) + (i || l[0] === 'h' ? 0 : 0.12 * s)); }
    for (let i = 0; i < 5; i++) turn(B['t' + i], 0, 0.10 * Math.sin(a * TAU * 0.5 - i * 0.6), (i ? 0 : -hip * 0.75 - 0.1) + 0.17 * Math.sin(a * TAU - 0.9 - i * 0.75));
    for (const e of c.eyes) e.material.opacity = c.U.uO.value * 0.75;
  }
  // sitting: breath, ears, tail; then what each of them does
  function sits(c, t, held = 1) {
    if (c.kind === 'black') { looms(c, t, held); return; }
    const B = c.B, flick = (f) => Math.max(0, Math.sin(t * 1.7 + f)) ** 14 * Math.sin(t * 32); c.U.uT.value = t;
    turn(B.earL, 0, 0, 0.1 * Math.sin(t * 2) + 0.22 * flick(0)); turn(B.earR, 0, 0, -0.1 * Math.sin(t * 2.1) - 0.22 * flick(2)); const br = 0.018 * Math.sin(t * 2.6); B.body.scale.set(1 - br, 1 + br, 1 - br);
    for (let i = 0; i < 9; i++) turn(B['tail' + i], 0, (0.02 + 0.018 * i) * Math.sin(t * 2.4 - i * 0.55), i > 6 ? 0.2 + 0.22 * Math.sin(t * 3 - i) : 0);
    {                      // it rubs its cheek on them, and pats them
      turn(B.head, 0.16 + 0.07 * Math.sin(t * 4.8), 0.12 * Math.sin(t * 1.3), 0.17 * Math.sin(t * 2.4)); turn(B.chest, 0.05 * held, 0, 0.03 * Math.sin(t * 2.4)); const pat = (f) => -1.12 - 0.3 * Math.max(0, Math.sin(t * 5 + f));
      turn(B.armL, pat(0) * held, 0, -0.3 * held); turn(B.armR, pat(Math.PI) * held, 0, 0.3 * held); turn(B.foreL, 0.1 * held, 0, 0.3 * held); turn(B.foreR, 0.1 * held, 0, -0.3 * held);
    }
  }
  // running flat out: hind legs together, then fore legs, the back bending between
  function runs(c, t) {
    if (c.kind === 'black') { gallops(c, t); return; }
    const B = c.B, a = t * 17, sw = (f) => Math.sin(a + f), leg = (n, rest, mid2, amp, f, kn) => { turn(B[n + 0], 0, 0, mid2 - rest + amp * sw(f)); turn(B[n + 1], 0, 0, kn * Math.max(0, sw(f + 1.4))); turn(B[n + 2], 0, 0, -0.6 * kn * Math.max(0, sw(f + 1.0))); }; c.U.uT.value = t * 1.5;
    turn(B.root, 0, 0, 0.16 * sw(0.6)); turn(B.chest, 0, 0, -0.26 * sw(0.9)); turn(B.head, 0, 0, 0.12 * sw(0.6) + 0.04); turn(B.earL, 0, 0, 0.2 + 0.08 * sw(2)); turn(B.earR, 0, 0, 0.2 + 0.08 * sw(2.3));
    leg('fl', 0.22, 0.2, 0.85, 0, -1.0); leg('fr', 0.55, 0.2, 0.85, 0.5, -1.0); leg('hl', 0.45, -0.15, 0.85, 2.7, 0.7); leg('hr', -0.32, -0.15, 0.85, 3.2, 0.5); for (let i = 0; i < 5; i++) turn(B['t' + i], 0, 0.1 * sw(-i * 0.5), 0.12 * sw(-i * 0.7) - 0.02);
  }
  // where the strings are tied just now
  function ties(c, left) { for (let i = 0; i < 10; i++) { const [n, at] = (TIE[c.w + c.kind] || TIE[c.w])[i % 5], run = c.w === 'run', sd = (i < 5) === left ? -1 : 1, b = c.B[n] || c.B[n + (sd < 0 ? 'L' : 'R')], d = defs[c.kind + c.w].find((x) => x[0] === b.name)[2]; tv.set(run ? at[0] : at[0] * sd, at[1], run ? at[2] * sd : at[2]); ends[i].set(tv.x - d[0], tv.y - d[1], tv.z - d[2]).applyMatrix4(b.matrixWorld); } }
  // (her left hand's strings go to whichever of its sides is on that hand's side)
  const leftIs = (c) => { const m = c.g.matrixWorld.elements, o = c.w === 'run' ? 8 : 0; return (tips[0].x - tips[5].x) * m[o] + (tips[0].y - tips[5].y) * m[o + 1] + (tips[0].z - tips[5].z) * m[o + 2] < 0; };
  // a ring spread over the ground
  const CUT = 20; function cloth(n) { const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1, CUT, CUT), new THREE.MeshBasicMaterial({ map: tex[n], transparent: true, depthWrite: false, opacity: 0, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -20 })); m.renderOrder = 7; m.frustumCulled = false; scene.add(m); return m; }
  function spread(m, x, z, wide, turn) { const P = m.geometry.attributes.position, c = Math.cos(turn) * wide, s = Math.sin(turn) * wide, n = CUT + 1, base = land(x, z); for (let i = 0; i < n * n; i++) { const a = (i % n) / CUT - 0.5, b = Math.floor(i / n) / CUT - 0.5, px = x + a * c - b * s, pz = z + a * s + b * c, l = land(px, pz); P.setXYZ(i, px, (l > base + 0.3 ? base : l) + 0.1 - drop(px, pz), pz); } P.needsUpdate = true; }
  // the strings: ten ribbons that always face the camera, a light running down each
  const SEG = 18;
  function strings(kind) {
    const n = 10 * (SEG + 1) * 2, g = new THREE.BufferGeometry(), ix = []; g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); const k = new THREE.BufferAttribute(new Float32Array(n * 3), 3); g.setAttribute('k', k);
    for (let i = 0; i < 10; i++) for (let j = 0; j <= SEG; j++) { const a = (i * (SEG + 1) + j) * 2; k.setXYZ(a, j / SEG, -1, i); k.setXYZ(a + 1, j / SEG, 1, i); if (j < SEG) ix.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } g.setIndex(ix);
    const L = LOOK[kind], col = (c) => ({ value: new THREE.Color(c).convertLinearToSRGB() }), m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uT: { value: 0 }, uO: { value: 1 }, uCut: { value: 2 }, a: col(L.line), b: col(L.rim), c: col(L.dot) }, vertexShader: 'attribute vec3 k; varying vec3 q; void main() { q = k; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }',
      fragmentShader: 'varying vec3 q; uniform float uT, uO, uCut; uniform vec3 a, b, c; void main() { if (q.x > uCut) discard; float e = abs(q.y), run = pow(max(0.0, 1.0 - abs(fract(q.x * 1.5 - uT * 1.1 + q.z * 0.31) - 0.5) * 5.0), 1.5); vec3 col = mix(a, b, smoothstep(0.32, 0.62, e)); col = mix(col, c, run * (1.0 - 0.35 * e)); float al = (1.0 - smoothstep(0.55, 1.0, e)) * (0.82 + 0.18 * run); gl_FragColor = vec4(col, al * uO); }' }));
    m.frustumCulled = false; m.renderOrder = 15; scene.add(m); return m;
  }
  const tips = Array.from({ length: 10 }, () => new THREE.Vector3()), ends = Array.from({ length: 10 }, () => new THREE.Vector3()), pt = new THREE.Vector3(), last = new THREE.Vector3(), side = new THREE.Vector3(), look = new THREE.Vector3();
  function draw(c, dt) {
    const m = c.lines, P = m.geometry.attributes.position, t = c.t; m.material.uniforms.uT.value = t;
    for (let i = 0; i < 10; i++) {
      const A = tips[i], B = ends[i], len = A.distanceTo(B), sag = Math.min(0.5, len * 0.035) * (1 + 0.4 * Math.sin(t * 2.2 + i)), shake = 0.012 + 0.01 * Math.sin(t * 3 + i * 1.7);
      for (let j = 0; j <= SEG; j++) {
        const k = j / SEG, e = 4 * k * (1 - k); pt.lerpVectors(A, B, k); pt.y -= sag * e * (i % 2 ? 1 : 0.55); pt.addScaledVector(right, e * shake * Math.sin(k * 9 - t * 16 + i * 2)); pt.y += e * shake * Math.sin(k * 11 - t * 13 + i);
        if (!j) side.subVectors(B, A); else side.subVectors(pt, last); look.subVectors(camera.position, pt); const far = look.length(); side.cross(look).normalize().multiplyScalar(Math.max(0.008, far * 0.0024)); last.copy(pt); const a = (i * (SEG + 1) + j) * 2; P.setXYZ(a, pt.x - side.x, pt.y - side.y, pt.z - side.z); P.setXYZ(a + 1, pt.x + side.x, pt.y + side.y, pt.z + side.z);
      }
    }
    P.needsUpdate = true;
  }
  const calls = new Map(), cats = new Map();           // between her hands; out
  const away = (...l) => { for (const o of l) if (o) { scene.remove(o); if (o.traverse) o.traverse((x) => { if (x.geometry) x.geometry.dispose(); if (x.material) x.material.dispose(); }); } };
  function hands(p) { if (!fingers(p, tips)) return false; w.set(0, 0, 0); for (const x of tips) w.add(x); w.multiplyScalar(0.1); return true; }
  // a little cat sits up between her hands, looks at her, and turns round to whoever it is for
  function call(p, t, dt) {
    if (!hands(p)) return; let c = calls.get(p); const kind = p.catKind || 'black';
    if (c && c.kind !== kind) { uncall(p); c = null; }
    if (!c) { c = { kind, cat: make(kind, 'sit'), ring: sprite('ring_' + kind, 8), dots: 0 }; calls.set(p, c); c.cat.g.visible = true; }
    const k = soft(mid((t - 0.2) / 0.3)), s = p.size / 1.25, to = p.catTo || { x: p.e.x, z: p.e.y + 1 }, face = Math.atan2(to.x - p.e.x, to.z - p.e.y), U = (0.31 * s * Math.max(0.02, back(k))) / TALL, g = c.cat.g;
    g.position.set(w.x + Math.sin(face) * 0.07 * s, w.y - 0.05 * s + FOOT * U, w.z + Math.cos(face) * 0.07 * s); g.rotation.set(0, face + Math.PI * (1 - soft(mid((t - 0.4) / 0.26))), 0); g.scale.setScalar(U); c.cat.U.uO.value = Math.min(1, k * 2); c.cat.U.uSit.value = 0; sits(c.cat, t * 2.2, 0); c.cat.B.tail0.scale.setScalar(0.62);
    c.ring.position.copy(w); c.ring.scale.setScalar(0.42 * s * k); c.ring.material.rotation = -t * 5; c.ring.material.opacity = k;
    c.dots += dt * 26; while (c.dots > 1) { c.dots--; const A = rnd(0, 6.28), f = kind === 'white' ? (Math.random() < 0.5 ? heart : paw) : smoke; bit(f, w.x, w.y, w.z, Math.cos(A) * 0.5, rnd(0.1, 0.7), Math.sin(A) * 0.5, rnd(0.35, 0.7), kind === 'white' ? rnd(0.04, 0.08) : rnd(0.1, 0.24), rnd(-2, 2)); }
  }
  const uncall = (p) => { const c = calls.get(p); if (c) { c.cat.B.tail0.scale.setScalar(1); c.cat.U.uSit.value = 1; put(c.cat); scene.remove(c.ring); c.ring.material.dispose(); calls.delete(p); } };
  function send(p, got) {
    if (!got || !hands(p)) return; if (cats.has(p)) end(p); const kind = got.kind, to = got.who, x = to ? to.e.x : got.at.x, z = to ? to.e.y : got.at.z, far = Math.hypot(x - p.e.x, z - p.e.y);
    cats.set(p, { by: p, who: to, at: got.at, kind, t: 0, fly: 0.35 + Math.min(0.75, far * 0.05), x0: w.x, y0: w.y, z0: w.z, far, limit: CAT.far + Math.max(0, reach() - CAT.range), run: make(kind, 'run'), cat: make(kind, 'sit'), face: Math.atan2(p.e.x - x, p.e.y - z), ring: cloth('ring_' + kind), bloom: sprite('bloom', 12), lines: strings(kind), in: -1, out: -1, dots: 0, own: got.own });
    p.tied = kind; if (sound) sound('cat_go', p.e.x, p.e.y);
  }
  function end(p) { const c = cats.get(p); if (!c) return; if (c.in >= 0 && !c.told) { c.told = true; onEnd(c); } cats.delete(p); p.tied = ''; put(c.run); put(c.cat); away(c.ring, c.lines); scene.remove(c.bloom); c.bloom.material.dispose(); }
  function snap(c) { if (c.out >= 0) return; c.out = 0; c.by.tied = ''; if (c.in >= 0 && !c.told) { c.told = true; onEnd(c); } }
  // (release 138, the owner: "the cats should be standing behind the target") behind their back, whichever way they turn
  const backOf = (q) => Math.PI / 2 - q.e.face;
  function step(c, dt) {
    const p = c.by, to = c.who; c.t += dt; const size = to ? to.size : 1.25, g0 = to ? (to.e.other ? to.e.z || 0 : to.e.up || 0) : 0, gx = to ? to.e.x : c.at.x, gz = to ? to.e.y : c.at.z, gy = to ? g0 : land(gx, gz), low = drop(gx, gz), has = hands(p), cat = c.cat, wh = c.kind === 'white';
    const U = (size * 2.55) / TALL, s = size / 1.25; if (to) { const f = backOf(to); if (c.in < 0) c.face = f; else { const d = Math.atan2(Math.sin(f - c.face), Math.cos(f - c.face)); c.face += d * (1 - Math.exp(-dt * 9)); } }
    if (c.in < 0) {           // on its way: out of her hands, growing, leaping
      const k = mid(c.t / c.fly), e = 0.35 * k + 0.65 * k * k, hop = Math.abs(Math.sin(e * Math.PI * Math.max(1, Math.round(c.far / 4)))) * Math.min(0.9, c.far * 0.12), tx = to ? gx - Math.sin(c.face) * FRONT * U : gx, tz = to ? gz - Math.cos(c.face) * FRONT * U : gz, x = c.x0 + (tx - c.x0) * e, y = c.y0 - drop(c.x0, c.z0) * 0 + (gy + size * 0.7 - low - c.y0) * e + hop, z = c.z0 + (tz - c.z0) * e, r = c.run, L = size * (0.3 + 1.75 * soft(mid(k * 1.25)));
      r.g.visible = true; v.set(x - (c.px ?? c.x0), 0, z - (c.pz ?? c.z0)); const gone = Math.hypot(v.x, v.z), rise = gone > 1e-4 ? Math.atan2(y - (c.py ?? c.y0), gone) : 0; if (Math.hypot(tx - x, tz - z) > 0.1) c.dir = -Math.atan2(tz - z, tx - x); c.px = x; c.py = y; c.pz = z;
      c.tilt = (c.tilt || 0) + (Math.max(-0.7, Math.min(0.7, rise)) - (c.tilt || 0)) * Math.min(1, dt * 14); r.g.position.set(x, y, z); r.g.rotation.set(0, c.dir || 0, c.tilt, 'YXZ'); r.g.scale.setScalar(L / 2); r.U.uO.value = Math.min(1, k * 9); runs(r, c.t);
      c.dots += dt * 46; while (c.dots > 1) { c.dots--; if (wh) bit(Math.random() < 0.5 ? heart : paw, x + rnd(-0.3, 0.3), y + rnd(-0.2, 0.3), z + rnd(-0.3, 0.3), rnd(-0.3, 0.3), rnd(0, 0.5), rnd(-0.3, 0.3), rnd(0.4, 0.9), rnd(0.07, 0.15), rnd(-2, 2)); else bit(smoke, x + rnd(-0.3, 0.3), y + rnd(-0.2, 0.2), z + rnd(-0.3, 0.3), rnd(-0.3, 0.3), rnd(0, 0.5), rnd(-0.3, 0.3), rnd(0.5, 1), rnd(0.35, 0.8), rnd(-2, 2)); }
      r.g.updateMatrixWorld(true); ties(r, leftIs(r));
      if (k >= 1) { c.run.g.visible = false; c.in = 0; cat.g.visible = true; if (!to) { c.told = true; c.face = Math.atan2(p.e.x - gx, p.e.y - gz); } else onHold(c); for (let i = 0; i < 18; i++) { const A = (i / 18) * 6.28; if (wh) bit(i % 2 ? heart : paw, gx, gy + size * 0.5, gz, Math.cos(A) * 2.4, rnd(0.2, 1.6), Math.sin(A) * 2.4, rnd(0.6, 1.1), rnd(0.12, 0.22), rnd(-2, 2)); else bit(smoke, gx, gy + size * 0.4, gz, Math.cos(A) * 2.2, rnd(0, 1.4), Math.sin(A) * 2.2, rnd(0.7, 1.3), rnd(0.6, 1.2), rnd(-2, 2)); } }
    } else {                  // round them, five seconds
      c.in += dt; if (!wh && to && !c.stun && c.out < 0 && c.in >= CAT.stun) { c.stun = true; stars.push({ q: to, t: 0, s: [0, 1, 2, 3].map(star) }); onStun(c); } const k = mid(c.in / 0.42), gone = c.out >= 0 ? mid(c.out / 0.5) : 0, pop = k < 1 ? Math.max(0.05, back(k)) : 1, o = Math.min(1, c.in * 8) * (1 - gone), t = c.in, sx = (2 - pop) * (1 - 0.25 * gone), sy = pop * (1 + (wh ? 0.25 : -0.5) * gone);
      cat.g.rotation.set(0, c.face, 0); cat.g.scale.set(U * sx, U * sy * (wh ? 1 : 1.06), U * sx); cat.g.position.set(gx - Math.sin(c.face) * FRONT * U, gy - low + FOOT * cat.g.scale.y, gz - Math.cos(c.face) * FRONT * U); cat.U.uO.value = o; sits(cat, t, to ? soft(mid(t / 0.5)) : 0);
      const r = soft(mid(t / 0.5)); spread(c.ring, gx, gz, 2.9 * s * (0.2 + 0.8 * r), t * (wh ? 0.9 : -0.9)); c.ring.material.opacity = 0.95 * r * (1 - gone);
      const b = mid(t / 0.55); c.bloom.position.set(gx, gy + size * 0.75 - low, gz); c.bloom.scale.setScalar((1 + 2.6 * ease(b)) * s); c.bloom.material.rotation = t * 0.4; c.bloom.material.opacity = wh ? (1 - b) * 0.95 : 0;
      c.dots += dt * (wh ? 13 : 15) * (1 - gone); while (c.dots > 1) { c.dots--; const A = rnd(0, 6.28), R = rnd(0.25, 0.75) * s; if (wh) bit(Math.random() < 0.65 ? heart : paw, gx + Math.cos(A) * R, gy + rnd(0.1, 0.9) * size, gz + Math.sin(A) * R, 0, rnd(0.45, 0.9), 0, rnd(0.9, 1.5), rnd(0.09, 0.17)); else bit(smoke, gx + Math.cos(A) * R * 1.3, gy + 0.1, gz + Math.sin(A) * R * 1.3, Math.cos(A) * 0.15, rnd(0.2, 0.7), Math.sin(A) * 0.15, rnd(1, 1.7), rnd(0.35, 0.75), rnd(-1, 1)); }
      cat.g.updateMatrixWorld(true); ties(cat, leftIs(cat));
      const d = Math.hypot(p.e.x - gx, p.e.y - gz); if (c.in >= (to ? CAT.secs : CAT.miss) || d > c.limit || (to && (to.gone || !to.root.parent)) || p.gone) snap(c);
    }
    if (c.out >= 0) c.out += dt;
    const cut = c.out < 0 ? 0 : mid(c.out / 0.3), shown = has && cut < 1; c.lines.visible = shown; c.lines.material.uniforms.uO.value = Math.min(1, c.t * 7) * (1 - cut); if (shown) draw(c, dt);
    if (c.out > 0.55) end(p);
  }
  // whoever is stunned: stars going round over their head
  const stars = []; let starTex = null;
  function star() {
    if (!starTex) { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'); x.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5, r = i % 2 ? 12 : 26; x.lineTo(32 + Math.cos(a) * r, 33 + Math.sin(a) * r); } x.closePath(); x.lineJoin = 'round'; x.lineWidth = 8; x.strokeStyle = '#5a2c00'; x.stroke(); x.fillStyle = '#ffd83d'; x.fill(); x.lineWidth = 2; x.strokeStyle = '#fff2b0'; x.stroke(); starTex = new THREE.CanvasTexture(c); starTex.colorSpace = THREE.SRGBColorSpace; }
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: starTex, transparent: true, depthWrite: false })); s.renderOrder = 16; scene.add(s); return s;
  }
  function stepStars(dt) {
    for (let i = stars.length - 1; i >= 0; i--) {
      const a = stars[i], e = a.q.e; a.t += dt; if (a.t > CAT.stunned || !a.q.root.parent) { for (const s of a.s) { scene.remove(s); s.material.dispose(); } stars.splice(i, 1); continue; }
      const k = Math.min(1, a.t * 8) * Math.min(1, (CAT.stunned - a.t) * 6), y = (e.other ? e.z || 0 : e.up || 0) - drop(e.x, e.y) + a.q.size * 1.04, r = a.q.size * 0.24;
      a.s.forEach((s, n) => { const A = a.t * 6.5 + (n * Math.PI) / 2; s.position.set(e.x + Math.cos(A) * r, y + 0.03 * Math.sin(A * 2), e.y + Math.sin(A) * r); s.scale.setScalar(Math.max(0.001, a.q.size * 0.15 * k)); s.material.rotation = a.t * 4 + n; });
    }
  }
  function update(people, dt) {
    stepStars(dt);
    const mine = people.filter((p) => p.c.id === 'felis'); if (mine.length) start().catch((err) => console.error(err)); if (!on) return;
    right.set(1, 0, 0).applyQuaternion(camera.quaternion); up.set(0, 1, 0).applyQuaternion(camera.quaternion);
    for (const p of mine) {
      const t = p.body && p.hit && p.hit.mv === MOVE ? p.hit.t : -1, a = p.castT === undefined ? -1 : p.castT; p.castT = t;
      if (t >= 0.2 && t < CAT.send) { if (a < 0.2) { const got = choose(p); p.catKind = 'black'; p.catTo = got ? (got.who ? { x: got.who.e.x, z: got.who.e.y } : got.at) : null; } call(p, t, dt); } else if (calls.has(p)) uncall(p);
      if (t >= CAT.send && a >= 0 && a < CAT.send) send(p, choose(p));
    }
    for (const p of [...calls.keys()]) if (!people.includes(p)) uncall(p);
    for (const [p, c] of [...cats]) { if (!people.includes(p)) end(p); else step(c, dt); }
    bits(dt);
  }
  return { update, start, snap: (p) => { const c = cats.get(p); if (c) snap(c); }, of: (p) => cats.get(p) || null, count: () => [...cats.values()].map((c) => ({ kind: c.kind, who: c.who && c.who.k, t: c.t, in: c.in, out: c.out })) };
}
