// Felis's power (release 135, the owner, 9 Dec 2026): a spirit cat comes out of her hands and goes to whoever she aims at: a big cute white
// one to a teammate (60 % of full health back over five seconds), a big creepy black one to an opponent (slowed, hurt a little, for as long).
// Ten strings run from the tips of her fingers to it and follow her wherever she goes; out of range, they snap. The cats are GPTcode/art/cat_fx
// (Codex's kitten; build/make.py cuts it into parts and makes the black one); the move is in her model (3d/out/felis/anim/power.py).
export const CAT = { send: 0.74, secs: 5, range: 14, part: 60, hurt: 2.4 };
const DIR = '/static/draft-cats/', V = 1, MOVE = 'attack_power', FOOT = 470, TALL = 430;
// every part: where it is in the picture (of 1024), and where on the cat (as drawn, of 512): its box, the point it turns on, how far in front
const PART = { body: { uv: [0, 0, 512, 516], box: [140, 190, 372, 424], at: [256, 424], z: -0.42, o: 9 }, head: { uv: [520, 0, 496, 460], box: [148, 28, 364, 228], at: [256, 222], z: -0.36, o: 10 }, armL: { uv: [620, 470, 175, 512], box: [206, 272, 260, 430], at: [232, 290], z: 0.34, o: 12 }, armR: { uv: [810, 470, 175, 512], box: [252, 272, 306, 430], at: [280, 290], z: 0.34, o: 12 }, tail: { uv: [0, 524, 600, 325], box: [134, 352, 378, 484], at: [256, 470], z: 0.5, o: 13 } };
// where the strings are tied on it: thumb to little finger of the hand on that side
const TIE = [[216, 296], [172, 178], [172, 66], [180, 330], [160, 420]];
const LOOK = { white: { line: 0xffe3f0, rim: 0xff3f95, dot: 0x4dffd0 }, black: { line: 0x8c1230, rim: 0x14061c, dot: 0xff3b5c } };

export function createCats({ THREE, scene, camera, maxAniso, land, drop, fingers, choose, onHold, onEnd, sound }) {
  const tex = {}, load = (n, dir = DIR, v = V) => new Promise((ok, no) => new THREE.TextureLoader().load(`${dir}${n}.webp?v=${v}`, (t) => { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = Math.min(4, maxAniso); tex[n] = t; ok(); }, undefined, no));
  let on = false, asked = null, heart, paw, smoke;
  const start = () => asked || (asked = Promise.all([...['white', 'black', 'white_run', 'black_run', 'ring_white', 'ring_black', 'heart', 'paw', 'bloom'].map((n) => load(n)), load('mist', '/static/draft-crows/', 1)]).then(() => { heart = many('heart', 60, 14); paw = many('paw', 40, 14); smoke = many('mist', 70, 11); on = true; }).catch((err) => { asked = null; throw err; }));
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
  // one part of a cat: a sheet of picture that bends (a wagging tail, twitching ears, breath)
  const vs = 'varying vec2 vUv; uniform float uT, uBend; uniform vec2 uPix; attribute vec2 pix; void main() { vUv = uv; vec3 p = position; if (uBend > 1.5) { float k = smoothstep(250.0, 150.0, pix.x); p.y += uPix.x * k * k * (13.0 + 13.0 * sin(uT * 2.6)); p.x += uPix.x * k * k * 8.0 * sin(uT * 2.6 + 1.2); } else if (uBend > 0.5) { float s = sign(pix.x - 256.0), k = smoothstep(130.0, 60.0, pix.y) * smoothstep(30.0, 70.0, abs(pix.x - 256.0)); float f = pow(max(0.0, sin(uT * 1.7 + s)), 12.0) * sin(uT * 30.0); p.x += uPix.x * k * (4.0 * s * sin(uT * 2.0) + 5.0 * f); float t = smoothstep(90.0, 40.0, pix.y) * (1.0 - smoothstep(20.0, 45.0, abs(pix.x - 256.0))); p.x += uPix.x * t * 7.0 * sin(uT * 3.1); } gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }';
  const fs = 'varying vec2 vUv; uniform sampler2D map; uniform float uO; void main() { vec4 c = texture2D(map, vUv); c.a *= uO; if (c.a < 0.01) discard; gl_FragColor = c; #include <colorspace_fragment>\n}'.replace('; #include', ';\n#include');
  function part(name, n, U) {
    const D = PART[n], [x0, y0, x1, y1] = D.box, g = new THREE.PlaneGeometry(1, 1, 14, 14), P = g.attributes.position, uv = g.attributes.uv, pix = new THREE.BufferAttribute(new Float32Array(P.count * 2), 2), [ux, uy, uw, uh] = D.uv;
    for (let i = 0; i < P.count; i++) { const a = P.getX(i) + 0.5, b = 0.5 - P.getY(i), px = x0 + a * (x1 - x0), py = y0 + b * (y1 - y0); pix.setXY(i, px, py); P.setXYZ(i, (px - D.at[0]) * U, (D.at[1] - py) * U, 0); uv.setXY(i, (ux + 0.5 + a * (uw - 1)) / 1024, 1 - (uy + 0.5 + b * (uh - 1)) / 1024); }
    g.setAttribute('pix', pix);
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { map: { value: tex[name] }, uO: { value: 0 }, uT: { value: rnd(0, 9) }, uBend: { value: n === 'tail' ? 2 : n === 'head' ? 1 : 0 }, uPix: { value: new THREE.Vector2(U, U) } }, vertexShader: vs, fragmentShader: fs }));
    m.renderOrder = D.o; m.frustumCulled = false; m.position.set((D.at[0] - 256) * U, (FOOT - D.at[1]) * U, 0); return m;
  }
  function sit(kind, size) {           // the whole cat, round somebody of this height
    const U = (size * 2.55) / TALL, g = new THREE.Group(), P = {}; for (const n in PART) { P[n] = part(kind, n, U); P[n].position.z = PART[n].z * (size / 1.25); g.add(P[n]); } P.armL.position.x -= 37 * U; P.armR.position.x += 37 * U; P.armL.position.y -= 10 * U; P.armR.position.y -= 10 * U; g.visible = false; scene.add(g); return { g, P, U };
  }
  function runner(kind) { const t = tex[kind + '_run'], g = new THREE.PlaneGeometry(1, 319 / 512), m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { map: { value: t }, uO: { value: 1 }, uF: { value: 0 } }, vertexShader: 'varying vec2 vUv; uniform float uF; void main() { float c = mod(uF, 2.0), r = floor(uF / 2.0); vUv = vec2((c + uv.x * 0.998 + 0.001) * 0.5, 1.0 - (r + (1.0 - uv.y) * 0.994 + 0.002) * 0.5); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: fs })); m.renderOrder = 12; m.frustumCulled = false; scene.add(m); return m; }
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
  // a little cat's face looks out from between her hands
  function call(p, t, dt) {
    if (!hands(p)) return; let c = calls.get(p); const kind = p.catKind || 'white';
    if (c && c.kind !== kind) { away(c.head); c.ring.material.dispose(); scene.remove(c.ring); calls.delete(p); c = null; }
    if (!c) { c = { kind, head: part(kind, 'head', 1 / 200), ring: sprite('ring_' + kind, 12), glow: sprite('mist', 11), dots: 0 }; c.head.position.set(0, 0, 0); scene.add(c.head); c.head.renderOrder = 13; calls.set(p, c); }
    const k = soft(mid((t - 0.2) / 0.42)), s = p.size / 1.25; c.head.position.copy(w); c.head.position.y -= 0.06 * s * k; c.head.quaternion.copy(camera.quaternion); c.head.scale.setScalar(0.34 * s * k * (1 + 0.06 * Math.sin(t * 30))); c.head.material.uniforms.uO.value = Math.min(1, k * 2); c.head.material.uniforms.uT.value = t * 3;
    c.ring.position.copy(w); c.ring.scale.setScalar(0.6 * s * k); c.ring.material.rotation = -t * 5; c.ring.material.opacity = k;
    c.dots += dt * 26; while (c.dots > 1) { c.dots--; const A = rnd(0, 6.28), f = kind === 'white' ? (Math.random() < 0.5 ? heart : paw) : smoke; bit(f, w.x, w.y, w.z, Math.cos(A) * 0.5, rnd(0.1, 0.7), Math.sin(A) * 0.5, rnd(0.35, 0.7), kind === 'white' ? rnd(0.04, 0.08) : rnd(0.1, 0.24), rnd(-2, 2)); }
  }
  const uncall = (p) => { const c = calls.get(p); if (c) { away(c.head); for (const s of [c.ring, c.glow]) { scene.remove(s); s.material.dispose(); } calls.delete(p); } };
  function send(p, got) {
    if (!got || !hands(p)) return; if (cats.has(p)) end(p); const kind = got.kind, to = got.who, x = to ? to.e.x : got.at.x, z = to ? to.e.y : got.at.z, far = Math.hypot(x - p.e.x, z - p.e.y);
    cats.set(p, { by: p, who: to, at: got.at, kind, t: 0, fly: 0.35 + Math.min(0.75, far * 0.05), x0: w.x, y0: w.y, z0: w.z, far, limit: Math.max(CAT.range, far + 3), run: runner(kind), cat: sit(kind, to ? to.size : 1.25), ring: cloth('ring_' + kind), bloom: sprite('bloom', 12), lines: strings(kind), flip: 0, in: -1, out: -1, dots: 0, own: got.own });
    p.tied = kind; if (sound) sound('cat_go', p.e.x, p.e.y);
  }
  function end(p) { const c = cats.get(p); if (!c) return; if (c.in >= 0 && !c.told) { c.told = true; onEnd(c); } cats.delete(p); p.tied = ''; away(c.run, c.cat.g, c.ring, c.lines); scene.remove(c.bloom); c.bloom.material.dispose(); }
  function snap(c) { if (c.out >= 0) return; c.out = 0; c.by.tied = ''; if (c.in >= 0 && !c.told) { c.told = true; onEnd(c); } }
  function step(c, dt) {
    const p = c.by, to = c.who; c.t += dt; const size = to ? to.size : 1.25, g0 = to ? (to.e.other ? to.e.z || 0 : to.e.up || 0) : 0, gx = to ? to.e.x : c.at.x, gz = to ? to.e.y : c.at.z, gy = to ? g0 : land(gx, gz), low = drop(gx, gz), has = hands(p), cat = c.cat, wh = c.kind === 'white';
    const U = cat.U, s = size / 1.25;
    if (c.in < 0) {           // on its way: out of her hands, growing, leaping
      const k = mid(c.t / c.fly), e = 0.35 * k + 0.65 * k * k, hop = Math.abs(Math.sin(e * Math.PI * Math.max(1, Math.round(c.far / 4)))) * Math.min(0.9, c.far * 0.12), x = c.x0 + (gx - c.x0) * e, y = c.y0 - drop(c.x0, c.z0) * 0 + (gy + size * 0.7 - low - c.y0) * e + hop, z = c.z0 + (gz - c.z0) * e, r = c.run, L = size * (0.3 + 1.75 * soft(mid(k * 1.25)));
      v.set(gx - c.x0, 0, gz - c.z0); if (!c.flip) c.flip = v.dot(right) < 0 ? -1 : 1; r.position.set(x, y, z); r.quaternion.copy(camera.quaternion); q2.setFromAxisAngle(Z, (c.flip < 0 ? -1 : 1) * 0.35 * Math.cos(e * 6)); r.quaternion.multiply(q2); r.scale.set(c.flip * L, L, L); r.material.uniforms.uF.value = Math.floor(c.t * 15) % 4; r.material.uniforms.uO.value = Math.min(1, k * 9);
      c.dots += dt * 46; while (c.dots > 1) { c.dots--; if (wh) bit(Math.random() < 0.5 ? heart : paw, x + rnd(-0.3, 0.3), y + rnd(-0.2, 0.3), z + rnd(-0.3, 0.3), rnd(-0.3, 0.3), rnd(0, 0.5), rnd(-0.3, 0.3), rnd(0.4, 0.9), rnd(0.07, 0.15), rnd(-2, 2)); else bit(smoke, x + rnd(-0.3, 0.3), y + rnd(-0.2, 0.2), z + rnd(-0.3, 0.3), rnd(-0.3, 0.3), rnd(0, 0.5), rnd(-0.3, 0.3), rnd(0.5, 1), rnd(0.35, 0.8), rnd(-2, 2)); }
      for (let i = 0; i < 10; i++) { const a = i % 5; ends[i].copy(r.position).addScaledVector(right, L * c.flip * (0.28 - a * 0.14)).addScaledVector(up, L * (0.05 + 0.05 * Math.sin(a * 2 + (i > 4 ? 1 : 0)))); }
      if (k >= 1) { c.run.visible = false; if (!to) snap(c); else { c.in = 0; cat.g.visible = true; onHold(c); } for (let i = 0; i < 18; i++) { const A = (i / 18) * 6.28; if (wh) bit(i % 2 ? heart : paw, gx, gy + size * 0.5, gz, Math.cos(A) * 2.4, rnd(0.2, 1.6), Math.sin(A) * 2.4, rnd(0.6, 1.1), rnd(0.12, 0.22), rnd(-2, 2)); else bit(smoke, gx, gy + size * 0.4, gz, Math.cos(A) * 2.2, rnd(0, 1.4), Math.sin(A) * 2.2, rnd(0.7, 1.3), rnd(0.6, 1.2), rnd(-2, 2)); } }
    } else {                  // round them, five seconds
      c.in += dt; const k = mid(c.in / 0.42), gone = c.out >= 0 ? mid(c.out / 0.5) : 0, pop = k < 1 ? Math.max(0.05, back(k)) : 1, o = Math.min(1, c.in * 8) * (1 - gone), t = c.in, P = cat.P;
      cat.g.position.set(gx, gy - low, gz); cat.g.rotation.y = Math.atan2(camera.position.x - gx, camera.position.z - gz); cat.g.scale.set((2 - pop) * (1 - 0.25 * gone), pop * (1 + (wh ? 0.25 : -0.5) * gone), 1);
      for (const n in P) { const u = P[n].material.uniforms; u.uO.value = o; u.uT.value += dt * (wh ? 1 : 1.35); }
      const br = 0.012 * Math.sin(t * 2.6); P.body.scale.set(1 - br, 1 + br, 1);
      if (wh) {              // it rubs its cheek, and pats
        P.head.rotation.z = 0.13 * Math.sin(t * 2.4); P.head.position.y = (FOOT - 222 - 6 - 6 * Math.abs(Math.sin(t * 2.4))) * U; P.head.position.x = 7 * U * Math.sin(t * 2.4 + 0.6); const pat = (f) => 0.15 + 0.17 * Math.max(0, Math.sin(t * 5 + f)); P.armL.rotation.z = pat(0); P.armR.rotation.z = -pat(Math.PI);
      } else {               // it looms, its head twitching round, its claws closing
        const tw = Math.sin(t * 1.1) * 0.16 + (Math.sin(t * 2.3) > 0.86 ? 0.2 * Math.sin(t * 40) : 0); P.head.rotation.z = tw; P.head.position.y = (FOOT - 222 - 10 - 5 * Math.sin(t * 1.7)) * U; P.head.scale.setScalar(1.06 + 0.03 * Math.sin(t * 3.1)); const sq = 0.19 + 0.09 * Math.sin(t * 3.4); P.armL.rotation.z = sq; P.armR.rotation.z = -sq - 0.05 * Math.sin(t * 5);
      }
      const r = soft(mid(t / 0.5)); spread(c.ring, gx, gz, 2.9 * s * (0.2 + 0.8 * r), t * (wh ? 0.9 : -0.9)); c.ring.material.opacity = 0.95 * r * (1 - gone);
      const b = mid(t / 0.55); c.bloom.position.set(gx, gy + size * 0.75 - low, gz); c.bloom.scale.setScalar((1 + 2.6 * ease(b)) * s); c.bloom.material.rotation = t * 0.4; c.bloom.material.opacity = wh ? (1 - b) * 0.95 : 0;
      c.dots += dt * (wh ? 13 : 15) * (1 - gone); while (c.dots > 1) { c.dots--; const A = rnd(0, 6.28), R = rnd(0.25, 0.75) * s; if (wh) bit(Math.random() < 0.65 ? heart : paw, gx + Math.cos(A) * R, gy + rnd(0.1, 0.9) * size, gz + Math.sin(A) * R, 0, rnd(0.45, 0.9), 0, rnd(0.9, 1.5), rnd(0.09, 0.17)); else bit(smoke, gx + Math.cos(A) * R * 1.3, gy + 0.1, gz + Math.sin(A) * R * 1.3, Math.cos(A) * 0.15, rnd(0.2, 0.7), Math.sin(A) * 0.15, rnd(1, 1.7), rnd(0.35, 0.75), rnd(-1, 1)); }
      cat.g.updateMatrixWorld(true); const lf = (tips[0].x - tips[5].x) * right.x + (tips[0].z - tips[5].z) * right.z < 0;      // her left hand's strings go to whichever side it is on
      for (let i = 0; i < 10; i++) { const [px, py] = TIE[i % 5], l = (i < 5) === lf, x = (l ? px - 256 : 256 - px) * U, hd = py < 200, rz = hd ? P.head.rotation.z : 0, dy = hd ? (222 - py) * U : (FOOT - py) * U; if (hd) ends[i].set(P.head.position.x + x * Math.cos(rz) - dy * Math.sin(rz), P.head.position.y + x * Math.sin(rz) + dy * Math.cos(rz), P.head.position.z + 0.02); else ends[i].set(x, dy, i % 5 === 4 ? P.tail.position.z : P.body.position.z + 0.04); cat.g.localToWorld(ends[i]); }
      const d = Math.hypot(p.e.x - gx, p.e.y - gz); if (c.in >= CAT.secs || d > c.limit || (to && (to.gone || !to.root.parent)) || p.gone) snap(c);
    }
    if (c.out >= 0) c.out += dt;
    const cut = c.out < 0 ? 0 : mid(c.out / 0.3), shown = has && cut < 1; c.lines.visible = shown; c.lines.material.uniforms.uO.value = Math.min(1, c.t * 7) * (1 - cut); if (shown) draw(c, dt);
    if (c.out > 0.55) end(p);
  }
  function update(people, dt) {
    const mine = people.filter((p) => p.c.id === 'felis'); if (mine.length) start().catch((err) => console.error(err)); if (!on) return;
    right.set(1, 0, 0).applyQuaternion(camera.quaternion); up.set(0, 1, 0).applyQuaternion(camera.quaternion);
    for (const p of mine) {
      const t = p.body && p.hit && p.hit.mv === MOVE ? p.hit.t : -1, a = p.castT === undefined ? -1 : p.castT; p.castT = t;
      if (t >= 0.2 && t < CAT.send) { if (a < 0.2) { const got = choose(p); p.catKind = got ? got.kind : 'white'; } call(p, t, dt); } else if (calls.has(p)) uncall(p);
      if (t >= CAT.send && a >= 0 && a < CAT.send) send(p, choose(p));
    }
    for (const p of [...calls.keys()]) if (!people.includes(p)) uncall(p);
    for (const [p, c] of [...cats]) { if (!people.includes(p)) end(p); else step(c, dt); }
    bits(dt);
  }
  return { update, start, snap: (p) => { const c = cats.get(p); if (c) snap(c); }, of: (p) => cats.get(p) || null, count: () => [...cats.values()].map((c) => ({ kind: c.kind, who: c.who && c.who.k, t: c.t, in: c.in, out: c.out })) };
}
