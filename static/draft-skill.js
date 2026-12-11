// The second skills (release 140, the owner: "a second skill ... weaker attack than the super and shorter cooldown 15 secs"). Kaede's gun
// becomes a laser for five seconds; Felis goes down like a cat, her legs swell, and she springs three times as high and far; the Reaper's bag
// turns into a scythe for five seconds. Each begins with its own move (attack_laser, attack_pounce, attack_reap1), so the other players see it.
import { PALM } from '/static/draft-basic.js?v=7';
const DIR = '/static/draft-skill/', V = 1;
// the laser: from when to when (its move's own seconds), how often it burns
// (release 168: 0.2 s more for it to gather)
export const LASER = { on: 0.62, off: 5.62 };
// the scythe: how long, how far round her it cuts (the bag: 1.4), when in its swing
// Felis's two scratches, in their move's own seconds
const SCRATCH = [0.22, 0.5];
export const REAP = { long: 5, round: 1.9, hit: 0.28 };
const GRIP = {"seat":[0.09362,-0.29351,0.93403,0.0,0.48493,0.82902,0.2119,0.0,-0.85053,0.44036,0.22363,0.0,-0.41442,0.05982,0.02983,1.0],"fingers":{"fi1_R":[0.1206,-0.011,0.4804,0.8686],"fi2_R":[-0.0865,0.0079,-0.3443,0.9348],"fm1_R":[0.1261,-0.0115,0.5023,0.8554],"fm2_R":[-0.0805,0.0073,-0.3205,0.9438],"fr1_R":[0.1315,-0.012,0.5238,0.8415],"fr2_R":[-0.0744,0.0068,-0.2964,0.9521],"fp1_R":[0.1369,-0.0124,0.545,0.8271],"fp2_R":[-0.0683,0.0062,-0.2721,0.9598],"ft1_R":[0.186,0.1236,0.4641,0.8572],"ft2_R":[0.3648,0.0223,0.2944,0.883]},"fingers_L":{"fi1_L":[0.1262,0.0083,-0.4066,0.9048],"fi2_L":[0.1536,0.0101,-0.4946,0.8554],"fm1_L":[0.1309,0.0135,-0.4296,0.8934],"fm2_L":[0.1574,0.0162,-0.5165,0.8415],"fr1_L":[0.1341,0.0216,-0.4526,0.8813],"fr2_L":[0.1595,0.0257,-0.5384,0.8271],"fp1_L":[0.1345,0.035,-0.4756,0.8686],"fp2_L":[0.1584,0.0412,-0.5601,0.8121],"ft1_L":[0.2056,-0.1124,-0.4586,0.8572],"ft2_L":[0.3769,-0.0149,-0.2788,0.8832]},"up":{"clav_R":[0.0,0.0,-0.0017,1.0],"shalf_R":[0.0255,-0.0206,-0.098,0.9946],"uarm_R":[0.0508,-0.0409,-0.195,0.9786],"farm_R":[-0.4937,0.3663,0.2829,0.7362],"hand_R":[-0.4638,-0.1626,-0.0858,0.8667],"ehalf_R":[-0.1789,0.1327,0.1025,0.9695],"ehalg_R":[0.1789,-0.1327,-0.1025,0.9695]}};
// Kaede's shot, held: up, five seconds, and down again
export function longAim(THREE, clips) {
  const a = clips.find((c) => c.name === 'attack_aim'); if (!a || clips.some((c) => c.name === 'attack_laser')) return;
  const at = [], from = []; for (let t = 0; t < 0.4; t += 1 / 30) { at.push(t); from.push(t); } at.push(0.4, LASER.off); from.push(0.4, 0.4); for (let t = 0.72; t < a.duration + 1e-3; t += 1 / 30) { at.push(LASER.off + 0.1 + t - 0.72); from.push(Math.min(t, a.duration)); }
  clips.push(new THREE.AnimationClip('attack_laser', at[at.length - 1], a.tracks.map((k) => { const n = k.getValueSize(), it = k.createInterpolant(new Float32Array(n)), out = new Float32Array(at.length * n); from.forEach((t, i) => out.set(it.evaluate(t), i * n)); return new k.constructor(k.name, Float32Array.from(at), out); })));
}

export function createSkill({ THREE, scene, camera, model, basic, look, land, drop, puff, onBurn, onReap, onScratch, warm }) {
  const M3 = new THREE.Matrix4(), G = new THREE.Vector3(), Qt = new THREE.Quaternion(); const all = new Map(), v = new THREE.Vector3(), w = new THREE.Vector3(), u = new THREE.Vector3(), q = new THREE.Quaternion(), q2 = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0), M = new THREE.Matrix4(), M2 = new THREE.Matrix4(), fx = basic.fx;
  const PAW = 1; const mid = (x) => Math.min(1, Math.max(0, x)), soft = (a, b, x) => { x = mid((x - a) / (b - a)); return x * x * (3 - 2 * x); }, rnd = (a, b) => a + Math.random() * (b - a), wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
  const of = (p) => { let s = all.get(p); if (!s) { s = { mine: [], k: 0, h: 0, left: 0, off: 0, was: -1 }; all.set(p, s); } return s; };
  const boneOf = (p, name) => { let r = null; p.body.traverse((o) => { if (!r && o.isSkinnedMesh) { const i = o.skeleton.bones.findIndex((b) => b.name === name); if (i >= 0) r = [o.skeleton.bones[i], o.skeleton.boneInverses[i]]; } }); return r; };
  const bend = (s, b, to, k) => { if (!b || k <= 0.01) return; const was = b.quaternion.clone(); s.mine.push([b, was]); b.quaternion.slerp(to, Math.min(1, k)); };
  // ------------------------------------------------------------------ Kaede: the laser
  const strip = new THREE.BufferGeometry(); { const n = 40, k = new Float32Array(n * 4), ix = []; for (let i = 0; i < n; i++) { k.set([i / (n - 1), -1, i / (n - 1), 1], i * 4); if (i < n - 1) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); } strip.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 6), 3)); strip.setAttribute('k', new THREE.BufferAttribute(k, 2)); strip.setIndex(ix); }
  function beam() {
    const m = new THREE.Mesh(strip, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uA: { value: new THREE.Vector3() }, uB: { value: new THREE.Vector3() }, uW: { value: 0 }, uT: { value: 0 } },
      vertexShader: 'attribute vec2 k; uniform vec3 uA, uB; uniform float uW, uT; varying vec2 q; void main() { vec3 d = uB - uA; float L = max(length(d), 0.001); d /= L; float x = k.x * L; vec3 P = uA + d * x; float beat = fract(x * 0.16 - uT * 2.6) - 0.5; float w = uW * (0.35 + 0.65 * smoothstep(0.0, 0.9, x)) * (1.0 + 0.05 * sin(x * 0.9 - uT * 30.0) + 0.03 * sin(uT * 70.0) + 0.30 * exp(-beat * beat * 60.0)); P += normalize(cross(d, cameraPosition - P)) * k.y * w; q = vec2(x, k.y); gl_Position = projectionMatrix * viewMatrix * vec4(P, 1.0); }',
      fragmentShader: 'varying vec2 q; uniform float uT; void main() { float a = abs(q.y), n = 0.5 * sin(q.x * 1.3 - uT * 40.0) + 0.5 * sin(q.x * 4.7 - uT * 66.0); float core = 1.0 - smoothstep(0.15, 0.20, a + 0.03 * n), mid = 1.0 - smoothstep(0.27, 0.32, a - 0.03 * n), edge = 1.0 - smoothstep(0.38, 0.43, a + 0.03 * n); float th = q.x * 1.7 - uT * 21.0, s1 = 1.0 - smoothstep(0.035, 0.075, abs(q.y - 0.66 * sin(th))), s2 = 1.0 - smoothstep(0.035, 0.075, abs(q.y + 0.66 * sin(th))); float grown = smoothstep(0.2, 1.4, q.x); float wind_ = max(s1 * (0.55 + 0.45 * cos(th)), s2 * (0.55 - 0.45 * cos(th))) * grown * (1.0 - edge); vec3 c = mix(vec3(0.91, 0.07, 0.30), vec3(1.0, 0.40, 0.60), mid); c = mix(c, vec3(1.0, 0.97, 0.98), core); c = mix(c, vec3(1.0, 0.80, 0.58), wind_); float glow = 0.46 * pow(1.0 - a, 2.0); gl_FragColor = vec4(c, max(max(0.97 * edge, 0.92 * wind_), glow)); }' }));
    m.frustumCulled = false; m.renderOrder = 10; m.visible = false; scene.add(m); return m;
  }
  const shine = () => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: fx.tex.spark, transparent: true, depthWrite: false })); s.renderOrder = 12; s.visible = false; scene.add(s); return s; };
  // where it ends: the first rock or the ground, or far off
  function reach(a, d, far) { for (let s = 0.6; s < far; s += 0.16) { const x = a.x + d.x * s, z = a.z + d.z * s; if (land(x, z) > a.y + d.y * s) return s; } return far; }
  function stepLaser(p, s, dt) {
    const h = p.hit && p.hit.mv === 'attack_laser' ? p.hit : null, on = !!h && h.t >= LASER.on && h.t < LASER.off; if (!on && !s.beam) return;
    if (!s.beam) { s.beam = { m: beam(), a: shine(), b: shine(), w: 0, t: 0, spit: 0, since: 0, went: false, ring: 0 }; if (warm) warm([s.beam.m]); }
    const B = s.beam; if (on) B.since += dt; const U = B.m.material.uniforms, ok = on && basic.muzzle(p, v); B.w += ((ok ? 1 : 0) - B.w) * (1 - Math.exp(-dt * (ok ? 16 : 20))); if (!on && B.went && !B.over && B.end) { B.over = true; const A0 = U.uA.value, Z = U.uB.value; for (let n = 0; n < 26; n++) { const k = Math.random(); fx.bit(n % 3 ? fx.tex.bubble : fx.tex.spark, A0.x + (Z.x - A0.x) * k, A0.y + (Z.y - A0.y) * k, A0.z + (Z.z - A0.z) * k, rnd(-0.5, 0.5), rnd(0.1, 0.9), rnd(-0.5, 0.5), rnd(0.35, 0.7), rnd(0.06, 0.14)); } }
    if (B.w < 0.03) { B.m.visible = B.a.visible = B.b.visible = false; if (!on) { drop1(B); s.beam = null; } return; }
    if (ok) {
      const tip = U.uA.value.copy(v); B.tip = B.tip || new THREE.Vector3(); B.tip.copy(tip); const to = look(p), d = w.copy(to).sub(tip); if (d.lengthSq() < 0.5) d.set(Math.cos(p.e.face), 0, Math.sin(p.e.face)); d.normalize(); const L = reach(tip, d, 24); U.uB.value.copy(tip).addScaledVector(d, L); B.end = U.uB.value.clone(); U.uB.value.y -= drop(U.uB.value.x, U.uB.value.z);
      // it goes off: rings thrown out of the gun's mouth, light and bubbles thrown forward
      if (!B.went) { B.went = true; for (const [z, T] of [[1.5, 0.3], [0.9, 0.2]]) fx.grow(fx.tex.hoop, tip.x, tip.y, tip.z, 0.12, z, T); fx.grow(fx.tex.spark, tip.x, tip.y, tip.z, 0.5, 1.7, 0.16); for (let n = 0; n < 18; n++) { const f = rnd(2, 7); fx.bit(n % 3 ? fx.tex.bubble : fx.tex.spark, tip.x, tip.y, tip.z, d.x * f + rnd(-1.6, 1.6), d.y * f + rnd(-0.8, 1.8), d.z * f + rnd(-1.6, 1.6), rnd(0.25, 0.5), rnd(0.06, 0.16), 1); } }
      if ((B.ring -= dt) <= 0) { B.ring = 0.16; fx.grow(fx.tex.hoop, tip.x + d.x * 0.25, tip.y + d.y * 0.25, tip.z + d.z * 0.25, 0.1, rnd(0.42, 0.56), 0.18); const e = U.uB.value; if (L < 23.5) fx.grow(fx.tex.ring, e.x, e.y + 0.05, e.z, 0.3, rnd(1.5, 1.9), 0.34); }
      // the wind of it, streaming back past her, and over the ground round her feet
      B.gust = (B.gust || 0) + dt * 34; while (B.gust > 1) { B.gust--; const A = rnd(0, 6.283), r = rnd(0.25, 0.85), f = rnd(4, 7), sx = -d.z, sz = d.x; fx.bit(Math.random() < 0.5 ? fx.tex.spark : fx.tex.bubble, tip.x + sx * Math.cos(A) * r, tip.y + Math.sin(A) * r * 0.8, tip.z + sz * Math.cos(A) * r, -d.x * f, rnd(-0.3, 0.6), -d.z * f, rnd(0.22, 0.36), rnd(0.05, 0.12)); }
      if ((B.dust = (B.dust || 0) - dt) <= 0) { B.dust = 0.3; const gy = (p.e.other ? p.e.z || 0 : p.e.up || 0) - drop(p.e.x, p.e.y); fx.grow(fx.tex.ring, p.e.x, gy + 0.08, p.e.y, 0.4, 1.35, 0.36); for (let n = 0; n < 5; n++) { const A = rnd(0, 6.283); fx.bit(fx.tex.puff, p.e.x + Math.cos(A) * 0.3, gy + 0.06, p.e.y + Math.sin(A) * 0.3, Math.cos(A) * 0.9 - d.x * 1.4, rnd(0.2, 0.6), Math.sin(A) * 0.9 - d.z * 1.4, rnd(0.3, 0.5), rnd(0.12, 0.24)); } }
      onBurn(p, tip, B.end, dt);           // every moment: whoever is in it is hurt for as long as they are
      B.spit -= dt; if (B.spit <= 0) { B.spit += 0.07; const e = U.uB.value, far = L > 23.5; if (!far) { fx.grow(fx.tex.hoop, e.x, e.y, e.z, 0.12, rnd(0.5, 0.8), 0.2); for (let n = 0; n < 2; n++) fx.bit(fx.tex.bubble, e.x, e.y, e.z, rnd(-1.8, 1.8), rnd(0.3, 2.2), rnd(-1.8, 1.8), rnd(0.25, 0.45), rnd(0.06, 0.13), 2); if (Math.random() < 0.3) fx.bit(fx.tex.love, e.x, e.y + 0.1, e.z, rnd(-0.5, 0.5), rnd(0.8, 1.4), rnd(-0.5, 0.5), 0.55, rnd(0.13, 0.2)); } const g = rnd(0.3, Math.min(6, L)); fx.bit(fx.tex.bubble, tip.x + d.x * g, tip.y + d.y * g, tip.z + d.z * g, d.x * 3 + rnd(-0.9, 0.9), rnd(-0.3, 0.8), d.z * 3 + rnd(-0.9, 0.9), rnd(0.2, 0.4), rnd(0.04, 0.09)); }
    }
    B.t += dt; U.uT.value = B.t; U.uW.value = 0.30 * B.w * (1 + 0.55 * Math.exp(-B.since * 9)); B.m.visible = B.a.visible = B.b.visible = true; B.a.position.copy(U.uA.value); B.a.scale.setScalar(B.w * rnd(0.6, 0.78) * (1 + 1.2 * Math.exp(-B.since * 9))); B.a.material.rotation = B.t * 7; B.b.position.copy(U.uB.value).add(w.copy(camera.position).sub(U.uB.value).setLength(0.35)); B.b.scale.setScalar(B.w * rnd(1.15, 1.5)); B.b.material.rotation = -B.t * 5;
  }
  // (release 168) it gathers at the gun's mouth: light and bubbles drawn in from all round, rings closing on it, a ball of light growing
  const gather = () => { const s = shine(); s.material.map = fx.tex.spark; return s; };
  function stepGather(p, s, dt) {
    const h = p.hit && p.hit.mv === 'attack_laser' ? p.hit : null, t = h ? h.t : -1, on = h && t > 0.16 && t < LASER.on; if (!on) { if (s.ball) { scene.remove(s.ball); s.ball.material.dispose(); s.ball = null; } return; }
    if (!basic.muzzle(p, v)) return; if (!s.ball) { s.ball = gather(); s.pull = 0; s.close = 0; } const k = soft(0.16, LASER.on, t); s.ball.visible = true; s.ball.position.copy(v); s.ball.scale.setScalar((0.15 + 0.75 * k) * rnd(0.88, 1.12)); s.ball.material.rotation = t * 14;
    s.pull += dt * (50 + 70 * k); while (s.pull > 1) { s.pull--; const A = rnd(0, 6.283), E = rnd(-0.7, 1.2), r = rnd(0.7, 1.25), T = rnd(0.16, 0.28), c = Math.cos(E); u.set(Math.cos(A) * c, Math.sin(E), Math.sin(A) * c).multiplyScalar(r); fx.bit(Math.random() < 0.6 ? fx.tex.bubble : fx.tex.spark, v.x + u.x, v.y + u.y, v.z + u.z, -u.x / T, -u.y / T, -u.z / T, T, rnd(0.07, 0.15)); }
    if ((s.close -= dt) <= 0) { s.close = 0.13; fx.grow(fx.tex.hoop, v.x, v.y, v.z, 0.9 + 0.3 * k, 0.12, 0.2); }
  }
  function drop1(B) { scene.remove(B.m); B.m.material.dispose(); for (const o of [B.a, B.b]) { scene.remove(o); o.material.dispose(); } }
  const lasing = (p) => !!(p.hit && p.hit.mv === 'attack_laser' && p.hit.t < LASER.off);
  // before a character is turned and moved: with the laser she faces where it goes; going any other way, her legs turn part of the way and the
  // rest of her stays on the mark. Gives how far her legs turn from it
  function face(p, dt, own) {
    const s = all.get(p), las = p.c.id === 'kaede' && lasing(p); if (!las && !(s && Math.abs(s.off) > 0.002)) { p.back = false; return 0; }
    const S = of(p), e = p.e; let off = 0; if (las && own) { const to = look(p); e.face = Math.atan2(to.z - e.y, to.x - e.x); }
    const mx = e.x - (S.px ?? e.x), my = e.y - (S.py ?? e.y); S.px = e.x; S.py = e.y;
    if (las && (e.move === 'walk' || e.move === 'run')) { if (Math.hypot(mx, my) > 0.002) { let a = wrap(Math.atan2(my, mx) - e.face); const back = Math.abs(a) > (p.back ? 1.45 : 1.75); if (back) a = wrap(a - Math.PI); p.back = back; S.to = Math.max(-0.95, Math.min(0.95, a)); } off = S.to || 0; } else p.back = false;
    S.off += (off - S.off) * (1 - Math.exp(-dt * 10)); return S.off;
  }
  // ------------------------------------------------------------------ the Reaper: the scythe
  let file = null;
  const needScythe = () => (file = file || model(`${DIR}scythe.glb?v=${V}`).then(({ scene: s }) => { basic.paint(s); if (warm) warm([s]); return s; }).catch((err) => { file = null; console.error(err); return null; }));
  function takeScythe(p, s) {
    if (s.taking) return; s.taking = true; needScythe().then((m) => {
      if (!m || all.get(p) !== s || !p.body) { s.taking = false; return; } const b = boneOf(p, 'hand_R'); if (!b) return; s.seat = new THREE.Matrix4().multiplyMatrices(b[1], new THREE.Matrix4().fromArray(GRIP.seat)); const g = new THREE.Group(); const o = m.clone(true); o.traverse((x) => { x.frustumCulled = false; }); g.add(o); g.matrixAutoUpdate = false; g.matrix.copy(s.seat); g.visible = false; b[0].add(g); s.g = g;
      const bones = (l) => Object.entries(l).map(([n, r]) => [p.body.getObjectByName(n), new THREE.Quaternion(...r)]).filter((x) => x[0]); s.fingers = bones(GRIP.fingers); s.arm = bones(GRIP.up); s.left2 = bones(GRIP.fingers_L);
    });
  }
  const O = new THREE.Vector3(), D = new THREE.Vector3(), Tp = new THREE.Vector3(), X = new THREE.Vector3();
  function stepScythe(p, s, dt) {
    if (!s.g) { takeScythe(p, s); }
    if (!s.trail) { s.trail = { air: basic.fx.makeAir(1), floor: basic.fx.makeFloor(), pts: [], o: 0, spin: 0, dir: 1 }; if (warm) warm([s.trail.air, s.trail.floor]); }
    const K = p.hit && /^attack_reap/.test(p.hit.mv), t = K ? p.hit.t : -1, dir = K && p.hit.mv === 'attack_reap2' ? -1 : 1, T = s.trail;
    if (s.hit !== p.hit) { s.hit = p.hit; s.was = -1; if (K) { if (s.left <= 0 && s.k < 0.5) { s.left = REAP.long; puff(p); } T.o = 1; T.dir = dir; T.spin = wrap(p.yaw) / 6.2831853; T.fx = p.e.x; T.fz = p.e.y; fx.layFloor(T.floor, T.fx, T.fz, REAP.round); } }
    const was = s.left > 0; s.left = Math.max(0, s.left - dt); const held = s.left > 0 || K; if (was && !held) puff(p); if (s.held && !held && !was) puff(p); s.held = held;
    const away = p.hit ? !K : p.tied || (p.once && p.once !== 'land' && p.once !== 'look' && !/^attack_reap/.test(p.once)), on = held && !away && s.g;
    s.k += ((on ? 1 : 0) - s.k) * (1 - Math.exp(-dt * (on ? 13 : 20))); const k = s.k < 0.02 ? 0 : s.k > 0.985 ? 1 : s.k;
    if (s.g) {
      s.g.visible = k > 0.03; const big = K ? soft(0.08, 0.24, t) * (1 - soft(0.5, 0.7, t)) : 0; s.h += ((on && !K ? 1 : 0) - s.h) * (1 - Math.exp(-dt * 11));
      if (s.g.visible) {
        for (const [b, r] of s.arm) bend(s, b, r, s.h * k * (p.e.move === 'run' ? 0.9 : 0.96)); for (const [b, r] of s.fingers) bend(s, b, r, k * 1.4); if (K && dir > 0) for (const [b, r] of s.left2) bend(s, b, r, soft(0.06, 0.16, t) * (1 - soft(0.3, 0.4, t)));
        // turned in her hand so that its blade goes first
        const hand = s.g.parent; hand.updateWorldMatrix(true, false); M.multiplyMatrices(hand.matrixWorld, s.seat); X.setFromMatrixColumn(M, 0).normalize(); let roll = 1.35;
        // its head never goes into the ground: it tips up in her hand as much as that takes
        s.seat2 = s.seat2 || new THREE.Matrix4(); s.seat2.copy(s.seat); G.setFromMatrixPosition(M); const y0 = Math.max(land(G.x, G.z), land(G.x + X.x * 1.5, G.z + X.z * 1.5)), need = (y0 + 0.5 - G.y) / 1.55;
        if (big > 0 && X.y < need) { const y = Math.min(0.9, X.y + (need - X.y) * big), h = Math.sqrt(1 - y * y) / (Math.hypot(X.x, X.z) || 1); v.set(X.x * h, y, X.z * h); M2.makeRotationFromQuaternion(Qt.setFromUnitVectors(X, v)); M2.multiply(M3.makeTranslation(-G.x, -G.y, -G.z)).premultiply(M3.makeTranslation(G.x, G.y, G.z)); M.premultiply(M2); X.copy(v); s.seat2.copy(hand.matrixWorld).invert().multiply(M); }
        if (big > 0) { v.setFromMatrixColumn(M, 1).normalize().negate(); w.crossVectors(Y, X).multiplyScalar(dir).addScaledVector(Y, -0.15); w.addScaledVector(X, -w.dot(X)).normalize(); u.crossVectors(v, w); roll = Math.atan2(u.dot(X), v.dot(w)); }
        s.roll = (s.roll || 0); s.roll += wrap(1.35 + wrap(roll - 1.35) * big - s.roll) * (1 - Math.exp(-dt * 30)); const z = Math.max(0.01, k) * (1 + 0.16 * big); s.g.matrix.copy(s.seat2).multiply(M2.makeRotationX(s.roll)).scale(v.setScalar(z)); s.g.matrixWorldNeedsUpdate = true;
        if (big > 0.2 && t < 0.52) {
          s.g.updateWorldMatrix(true, true); Tp.set(1.35, 0, 0).applyMatrix4(s.g.matrixWorld); p.root.getWorldPosition(O); O.y = Tp.y; D.copy(Tp).sub(O); D.y = 0; D.normalize(); const far = new THREE.Vector3().copy(O).addScaledVector(D, REAP.round - 0.08), near = new THREE.Vector3().copy(O).lerp(far, 0.6); for (const z of [far, near]) z.y = Math.max(z.y, land(z.x, z.z) + 0.2); T.pts.push([far, near, 0]); if (T.pts.length > fx.N) T.pts.shift();
          for (let n = 0, m = Math.floor(dt * 130 + Math.random()); n < m; n++) { const f = rnd(0.55, 1); fx.bit(fx.tex.wisp, near.x + (far.x - near.x) * f, far.y + rnd(-0.2, 0.2), near.z + (far.z - near.z) * f, rnd(-0.4, 0.4), rnd(0, 0.6), rnd(-0.4, 0.4), rnd(0.35, 0.75), rnd(0.22, 0.5)); }      // (release 159) more dark smoke off the blade
        }
        if (!K && Math.random() < dt * 14) { v.set(rnd(0.3, 1.3), rnd(-1.2, 0.1), 0).applyMatrix4(s.g.matrixWorld); fx.bit(fx.tex.wisp, v.x, v.y, v.z, rnd(-0.15, 0.15), rnd(0.1, 0.4), rnd(-0.15, 0.15), rnd(0.4, 0.7), rnd(0.1, 0.24)); }
      }
    }
    if (K && t >= REAP.hit && s.was < REAP.hit) onReap(p); s.was = t; fx.drawAir(T, dt, 0.42);      // (release 159) its shadow in the air stays longer
    T.o = K && t < 0.36 ? 1 : Math.max(0, T.o - dt / 0.36); if (T.o > 0 && Math.hypot(p.e.x - T.fx, p.e.y - T.fz) > 0.05) { T.fx = p.e.x; T.fz = p.e.y; fx.layFloor(T.floor, T.fx, T.fz, REAP.round); } const U = T.floor.material.uniforms; U.uO.value = 0.55 * T.o * (K ? soft(0.02, 0.16, t) : 1); U.uA.value = T.spin + T.dir * Math.max(0, t) * 1.4; U.uT.value += dt; T.floor.visible = U.uO.value > 0.01;
  }
  // ------------------------------------------------------------------ Felis: her legs
  const LEGS = { thigh: ['thigh', 'shin', 0.3], shin: ['shin', 'foot', 0.62], khalf: ['shin', 'foot', 0.45], khalg: ['shin', 'foot', 0.45] };
  function legs(p, s) {
    s.legs = true; const seen = new Set(); p.body.traverse((o) => {
      if (!o.isSkinnedMesh || seen.has(o.skeleton)) return; const sk = o.skeleton; seen.add(sk); const list = [], at = (n) => { const i = sk.bones.findIndex((b) => b.name === n); return i < 0 ? null : new THREE.Vector3().setFromMatrixPosition(sk.boneInverses[i].clone().invert()); };
      for (const sf of ['_L', '_R']) for (const [n, [a, b, much]] of Object.entries(LEGS)) { const i = sk.bones.findIndex((x) => x.name === n + sf), A = at(a + sf), B = at(b + sf); if (i >= 0 && A && B) list.push({ i, A, d: B.clone().sub(A).normalize(), much }); }
      const was = sk.update.bind(sk), S = new THREE.Matrix4(), T = new THREE.Matrix4(); sk.update = () => {
        was(); const g = p.swell || 0; if (g < 0.004) return;
        for (const l of list) { const f = l.much * g, d = l.d; S.set(1 + f * (1 - d.x * d.x), -f * d.x * d.y, -f * d.x * d.z, 0, -f * d.x * d.y, 1 + f * (1 - d.y * d.y), -f * d.y * d.z, 0, -f * d.x * d.z, -f * d.y * d.z, 1 + f * (1 - d.z * d.z), 0, 0, 0, 0, 1); v.copy(l.A).applyMatrix4(S); S.setPosition(l.A.x - v.x, l.A.y - v.y, l.A.z - v.z); T.fromArray(sk.boneMatrices, l.i * 16).multiply(S).toArray(sk.boneMatrices, l.i * 16); }
      };
    });
  }
  // (release 148, the owner: "Felis hand becomes cat paws") from the crouch to the last scratch; her fingers are drawn in meanwhile
  let pawFile = null;
  const needPaw = () => (pawFile = pawFile || model(`${DIR}paw.glb?v=${V}`).then(({ scene: m }) => { basic.paint(m); if (warm) warm([m]); return m; }).catch((err) => { pawFile = null; console.error(err); return null; }));
  function takePaws(p, s) {
    if (s.taking) return; s.taking = true; needPaw().then((m) => {
      if (!m || all.get(p) !== s || !p.body) { s.taking = false; return; } s.paws = [];
      for (const sf of ['_R', '_L']) { const b = boneOf(p, 'hand' + sf); if (!b) continue; const [X, Y0, at] = PALM[sf], x = new THREE.Vector3(...X).normalize(), y = new THREE.Vector3(...Y0).normalize(); if (sf === '_L') y.negate(); const z = new THREE.Vector3().crossVectors(x, y), seat = new THREE.Matrix4().multiplyMatrices(b[1], new THREE.Matrix4().makeBasis(x, y, z).setPosition(...at)), g = new THREE.Group(), o = m.clone(true); o.traverse((q) => { q.frustumCulled = false; }); g.add(o); g.matrixAutoUpdate = false; g.visible = false; b[0].add(g); s.paws.push({ g, seat, fingers: ['fi1', 'fm1', 'fr1', 'fp1', 'ft1'].map((n) => p.body.getObjectByName(n + sf)).filter(Boolean) }); }
    });
  }
  function stepPaws(p, s, dt) {
    takePaws(p, s); if (!s.paws) return; dt = Math.min(dt, 0.033); const h = p.hit, mv = h ? h.mv : '', on = (mv === 'attack_pounce' && h.t > 0.06) || (mv === 'attack_scratch' && h.t < 0.74); s.late = on ? 0.12 : Math.max(0, (s.late || 0) - dt); const up = on || s.late > 0, f = up ? 300 : 420; s.pv = (s.pv || 0) + ((up ? 1 : 0) - s.pk0) * f * dt - (s.pv || 0) * (up ? 17 : 40) * dt; s.pk0 = Math.max(0, s.pk0 + s.pv * dt); if (!up && s.pk0 < 0.04) { s.pk0 = 0; s.pv = 0; }
    const k = s.pk0; if (k > 0.5 !== !!s.had) { s.had = k > 0.5; for (const w0 of s.paws) { w0.g.parent.getWorldPosition(v); for (let n = 0; n < 5; n++) fx.bit(fx.tex.puff, v.x, v.y, v.z, rnd(-0.6, 0.6), rnd(-0.2, 0.6), rnd(-0.6, 0.6), rnd(0.2, 0.35), rnd(0.12, 0.2)); } }
    for (const w0 of s.paws) { w0.g.visible = k > 0.03; w0.g.matrix.copy(w0.seat).scale(v.setScalar(Math.max(0.01, k * PAW))); w0.g.matrixWorldNeedsUpdate = true; for (const b of w0.fingers) b.scale.setScalar(1 - 0.96 * mid(k * 1.4)); }
  }
  // the marks of her claws on whoever is scratched: three, torn across them
  const slashGeo = new THREE.PlaneGeometry(1, 1), slashes = [];
  function slash(q, dir, p) {
    const m = new THREE.Mesh(slashGeo, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uT: { value: 0 }, uD: { value: dir } }, vertexShader: 'varying vec2 q; void main() { q = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: 'varying vec2 q; uniform float uT, uD; void main() { vec2 p = vec2(q.x * uD, q.y); p = vec2(p.x * 0.80 + p.y * 0.60, -p.x * 0.60 + p.y * 0.80); float go = smoothstep(0.0, 0.10, uT), fade = 1.0 - smoothstep(0.20, 0.42, uT); vec4 o = vec4(0.0); for (int i = 0; i < 3; i++) { float n = float(i) - 1.0, len = 0.92 - 0.14 * abs(n), y = (p.y * 1.0 + 0.04 * n) / len, w = 1.0 - y * y; if (w <= 0.0) continue; float x = p.x - n * 0.27 - 0.16 * (1.0 - y * y) + 0.08, half_ = 0.085 * w * (0.55 + 0.45 * fade); float tip = 1.0 - smoothstep(go * 2.1 - 1.05, go * 2.1 - 0.95, -y); float d = abs(x) / max(half_, 0.001); float ink = (1.0 - smoothstep(0.92, 1.0, d)) * tip, red = (1.0 - smoothstep(0.66, 0.74, d)) * tip, wh = (1.0 - smoothstep(0.34, 0.42, d)) * tip; vec3 c = mix(vec3(0.30, 0.02, 0.10), vec3(0.98, 0.16, 0.32), red); c = mix(c, vec3(1.0, 0.97, 0.98), wh); o = mix(o, vec4(c, 1.0), ink); } gl_FragColor = vec4(o.rgb, o.a * fade); }' }));
    m.renderOrder = 13; m.frustumCulled = false; scene.add(m); slashes.push({ m, q, t: 0, p, dir }); const y = q.root.position.y + (q.e.other ? q.e.z || 0 : 0) + q.size * 0.6; for (let n = 0; n < 7; n++) fx.bit(n % 2 ? fx.tex.spark : fx.tex.puff, q.e.x, y + rnd(-0.2, 0.2), q.e.y, rnd(-1.6, 1.6), rnd(-0.2, 1.4), rnd(-1.6, 1.6), rnd(0.2, 0.4), rnd(0.1, 0.22), 1);
  }
  function stepSlashes(dt) { for (let i = slashes.length - 1; i >= 0; i--) { const a = slashes[i], e = a.q.e; a.t += dt; if (a.t > 0.44 || !a.q.root.parent) { scene.remove(a.m); a.m.material.dispose(); slashes.splice(i, 1); continue; } a.m.position.set(e.x, (e.other ? e.z || 0 : e.up || 0) - drop(e.x, e.y) + a.q.size * 0.6, e.y); a.m.position.add(v.copy(camera.position).sub(a.m.position).setLength(0.4)); a.m.quaternion.copy(camera.quaternion); a.m.scale.setScalar(a.q.size * 0.74 * (1 + 0.12 * a.t)); a.m.material.uniforms.uT.value = a.t; } }
  function stepScratch(p, s) { const h = p.hit && p.hit.mv === 'attack_scratch' ? p.hit : null, t = h ? h.t : -1; if (s.claw !== h) { s.claw = h; s.clawAt = -1; } if (h) SCRATCH.forEach((x, i) => { if (t >= x && s.clawAt < x) { const q = onScratch(p); if (q) slash(q, i ? -1 : 1, p); } }); s.clawAt = t; }
  // (release 148) where she will come down: a ring on the ground with a paw in it
  let ringMesh = null, ringO = 0, ringT = 0; const ringAt = new THREE.Vector3(1e9, 0, 0);
  function spot(f, dt, going) {
    stepSlashes(dt);
    if (!f && ringO <= 0.01) { if (ringMesh) ringMesh.visible = false; return; }
    if (!ringMesh) { ringMesh = fx.makeFloor(); ringMesh.material.dispose(); ringMesh.material = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6, uniforms: { uO: { value: 0 }, uT: { value: 0 }, uA: { value: 0 } }, vertexShader: 'attribute vec2 k; varying vec2 q; void main() { q = k; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }',
      fragmentShader: 'varying vec2 q; uniform float uO, uT, uA; float el(vec2 p, vec2 c, vec2 r, float a) { p -= c; p = vec2(p.x * cos(a) + p.y * sin(a), -p.x * sin(a) + p.y * cos(a)); return length(p / r); } float on(float d, float w) { return 1.0 - smoothstep(1.0 - w, 1.0 + w, d); } void main() { float r = q.y, a = q.x * 6.2831853 - uA; vec2 p = vec2(sin(a), cos(a)) * r; float R = 0.86 + 0.02 * sin(uT * 5.0); float line = smoothstep(R - 0.09, R - 0.06, r) * (1.0 - smoothstep(R, R + 0.03, r)), glow = (1.0 - smoothstep(R, R + 0.1, r)) * (0.10 + 0.16 * smoothstep(0.3, R, r)); p /= 0.98 + 0.04 * sin(uT * 5.0); float paw = on(el(p, vec2(0.0, -0.17), vec2(0.27, 0.22), 0.0), 0.06); for (int s = -1; s <= 1; s += 2) { float f = float(s); paw = max(paw, on(el(p, vec2(0.14 * f, 0.25), vec2(0.105, 0.145), 0.0), 0.1)); paw = max(paw, on(el(p, vec2(0.36 * f, 0.06), vec2(0.095, 0.13), -0.35 * f), 0.1)); } float o = max(max(line, paw), glow); vec3 c = mix(vec3(1.0, 0.30, 0.50), vec3(1.0, 0.95, 0.97), max(line, paw)); float edge = smoothstep(R - 0.13, R - 0.10, r) * (1.0 - smoothstep(R + 0.02, R + 0.06, r)) * (1.0 - line); c = mix(c, vec3(0.93, 0.16, 0.36), edge); o = max(o, edge * 0.9); gl_FragColor = vec4(c, uO * o); }' }); ringMesh.renderOrder = 7; if (warm) warm([ringMesh]); }
    ringO += ((f ? 1 : 0) - ringO) * (1 - Math.exp(-dt * 16)); ringT += dt; if (f && Math.hypot(f.x - ringAt.x, f.z - ringAt.z) > 0.004) { ringAt.set(f.x, 0, f.z); fx.layFloor(ringMesh, f.x, f.z, 0.85); } const U = ringMesh.material.uniforms; U.uO.value = ringO * 0.95; U.uT.value = ringT * (going ? 2 : 1); camera.getWorldDirection(v); U.uA.value = Math.atan2(v.x, v.z); ringMesh.visible = true;
  }
  function stepPounce(p, s, dt) {
    if (s.pk0 === undefined) s.pk0 = 0; stepPaws(p, s, dt); stepScratch(p, s);
    if (!s.legs) legs(p, s); const h = p.hit && p.hit.mv === 'attack_pounce' ? p.hit : null, t = h ? h.t : -1, to = h ? soft(0.08, 0.42, t) * (1 - soft(0.6, 0.85, t)) * (1 + 0.13 * Math.sin(t * 44) * soft(0.2, 0.3, t)) : 0; p.swell = p.swell > 0.002 || to > 0 ? (p.swell || 0) + (to - (p.swell || 0)) * (1 - Math.exp(-dt * 40)) : 0;
    const y = (p.e.other ? p.e.z || 0 : p.e.up || 0) - drop(p.e.x, p.e.y), air = p.e.move === 'jump';
    if (h && t > 0.2 && t < 0.58 && Math.random() < dt * 34) { const a = rnd(0, 6.28), r = rnd(0.25, 0.5); fx.bit(fx.tex.puff, p.e.x + Math.cos(a) * r, y + 0.04, p.e.y + Math.sin(a) * r, -Math.cos(a) * 0.5, rnd(0.2, 0.7), -Math.sin(a) * 0.5, rnd(0.25, 0.45), rnd(0.08, 0.16)); }
    if (h && s.sprung !== h && t >= 0.6) { s.sprung = h; fx.grow(fx.tex.ring, p.e.x, y + 0.12, p.e.y, 0.3, 2.0, 0.3); for (let n = 0; n < 16; n++) { const a = (n / 16) * 6.283, f = rnd(1.2, 2.6); fx.bit(fx.tex.puff, p.e.x, y + 0.08, p.e.y, Math.cos(a) * f, rnd(0.2, 0.9), Math.sin(a) * f, rnd(0.35, 0.6), rnd(0.22, 0.42), 0.6); } }
    if (h && air && t < 1.1 && Math.random() < dt * 30) fx.bit(fx.tex.puff, p.e.x + rnd(-0.12, 0.12), y + rnd(0.05, 0.4), p.e.y + rnd(-0.12, 0.12), 0, -0.3, 0, rnd(0.25, 0.4), rnd(0.08, 0.17));
  }
  // ------------------------------------------------------------------
  function before(p) { const s = all.get(p); if (!s) return; for (let i = s.mine.length - 1; i >= 0; i--) s.mine[i][0].quaternion.copy(s.mine[i][1]); s.mine.length = 0; }
  function update(p, dt) {
    if (!p.body || !p.acts) return; const id = p.c.id;
    if (id === 'kaede' && p.acts.attack_laser) {
      const s = of(p), las = lasing(p), tw = las ? wrap(Math.PI / 2 - p.e.face - p.yaw) : 0; s.tw = (s.tw || 0) + (tw - (s.tw || 0)) * (1 - Math.exp(-dt * 26));
      if (Math.abs(s.tw) > 0.004) { const b = p.body.getObjectByName('spine'); if (b) { s.mine.push([b, b.quaternion.clone()]); b.parent.updateWorldMatrix(true, false); b.parent.getWorldQuaternion(q); q2.setFromAxisAngle(Y, Math.max(-1.4, Math.min(1.4, s.tw))); b.quaternion.premultiply(q.clone().invert().multiply(q2).multiply(q)); } }
    } else if (id === 'reaper' && p.acts.attack_reap1) stepScythe(p, of(p), dt);
    else if (id === 'felis' && p.acts.attack_pounce) stepPounce(p, of(p), dt);
  }
  // after what is in her hand has been placed
  function after(p, dt) { if (p.c.id === 'kaede' && p.acts && p.acts.attack_laser) { const s = all.get(p); if (s) { stepGather(p, s, dt); stepLaser(p, s, dt); } } }
  function put(p) { const s = all.get(p); if (!s) return; before(p); all.delete(p); if (s.beam) drop1(s.beam); if (s.ball) { scene.remove(s.ball); s.ball.material.dispose(); } if (s.g && s.g.parent) s.g.parent.remove(s.g); if (s.paws) for (const w0 of s.paws) { for (const b of w0.fingers) b.scale.setScalar(1); if (w0.g.parent) w0.g.parent.remove(w0.g); } if (s.trail) for (const m of [s.trail.air, s.trail.floor]) { scene.remove(m); m.geometry.dispose(); m.material.dispose(); } }
  return { face, before, update, after, put, spot, reaping: (p) => { const s = p && all.get(p); return s ? s.left : 0; }, scythe: (p) => { const s = all.get(p); return s ? s.k : 0; }, beam: (p) => { const s = all.get(p); return !!(s && s.beam && s.beam.w > 0.3); } };
}
