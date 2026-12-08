// The samurai's super power (release 134, the owner: "he's throwing his swords to the target, multiplies and goes back to him"):
// Oni's Earthbreaker. His blade gathers fire and is thrown at the mark; on the way one becomes three, six, twelve; over the target's head they
// hang in a crown, points down, in front of a ring of fire and ink painted round them in one stroke; they come down all round it and break the
// ground open, which hurts whoever is inside the ring and throws them back; then, called, they tear loose and stream home into one sword in his hand.
// The move is in his model (attack_power, GPTcode/3d/out/russguy/samurai/attack.py); the blade and the pictures are made in GPTcode/3d/out/russguy/power.
const DIR = '/static/draft-swords/', V = 1, MOVE = 'attack_power', WHO = 'russguy', N = 12;
// seconds into the move: the blade leaves his hand, and is back in it
export const SEND = 0.68, CATCH = 2.9;
// seconds after it leaves: at the target, in the crown, coming down, the ground breaks, called home
const FLY = 0.5, CROWN = 0.86, FALL = 1.12, BREAK = 1.28, CALL = 1.62, HOME = CATCH - SEND, RING = 1.5, AREA = 2.05, LAST = 3.1;
const BORN = [0, 0.1, 0.1, 0.19, 0.19, 0.19, 0.28, 0.28, 0.28, 0.28, 0.28, 0.28];

export function createSwords({ THREE, scene, camera, maxAniso, land, drop, aim, clearTo, model, onBurst, warm = () => {} }) {
  const tex = {}, load = (n) => new Promise((ok, no) => new THREE.TextureLoader().load(`${DIR}${n}.webp?v=${V}`, (t) => { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = maxAniso; tex[n] = t; ok(); }, undefined, no));
  let on = false, asked = null, blade = null, ink = null, embers = null, dusts = null, stones = null, kept = [];
  const start = () => asked || (asked = Promise.all([model(`${DIR}blade.glb?v=${V}`), ...['enso', 'cracks', 'slash', 'star', 'dust', 'ember'].map(load)]).then(([m]) => {
    m.scene.traverse((o) => { if (!o.isMesh) return; if (/ink/.test(o.name)) ink = o.geometry; else { blade = o.geometry; if (o.material.map) { o.material.map.anisotropy = maxAniso; tex.blade = o.material.map; } } });
    embers = many('ember', 220, 13); dusts = many('dust', 40, 9); stones = rocks(46);
    // one of each kept by, out of sight, so that the first throw (and every one after) has nothing to make ready
    const s = arms(), spare = [s.steel, s.ink, ribbons().m, wall(), sprite('star', 13), stroke('enso', sheet(), 7, true), stroke('enso', sheet(), 7), cloth('cracks', 6), cloth('slash', 6)]; kept = spare; warm([...spare, embers.m, dusts.m, stones.m, stones.o], Object.values(tex)); for (const o of spare) scene.remove(o); on = true;
  }).catch((err) => { setTimeout(() => { asked = null; }, 8000); console.error(err); }));
  const rnd = (a, b) => a + Math.random() * (b - a), mid = (x) => Math.min(1, Math.max(0, x)), out3 = (k) => 1 - (1 - k) ** 3, soft = (k) => k * k * (3 - 2 * k), TAU = Math.PI * 2;
  const v = new THREE.Vector3(), w = new THREE.Vector3(), u = new THREE.Vector3(), q = new THREE.Quaternion(), q2 = new THREE.Quaternion(), M = new THREE.Matrix4(), one = new THREE.Vector3(), X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1), E = new THREE.Euler();
  const clearOf = (o) => mid((camera.position.distanceTo(o) - 0.9) / 2.2);      // thin air right in front of the camera
  function many(n, most, order) {                       // many of one picture, drawn at once
    const m = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: tex[n], transparent: true, depthWrite: false, side: THREE.DoubleSide, alphaTest: 0.02 }), most);
    m.count = 0; m.frustumCulled = false; m.renderOrder = order; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); scene.add(m); return { m, most, list: [] };
  }
  function sprite(n, order) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex[n], transparent: true, depthWrite: false, opacity: 0 })); s.renderOrder = order; scene.add(s); return s; }
  const away = (...l) => { for (const o of l) if (o) { scene.remove(o); o.material.dispose(); if (o.geometry && !o.isSprite) o.geometry.dispose(); if (o.isInstancedMesh) o.dispose(); } };

  // a picture whose stroke is painted round, from the top, clockwise: uShow is how much of it there is, uGone how much has burnt off again
  const VERT = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';
  function stroke(n, geo, order, decal) {
    const m = new THREE.Mesh(geo, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: !!decal, polygonOffsetFactor: -6, polygonOffsetUnits: -20,
      uniforms: { map: { value: tex[n] }, uShow: { value: 0 }, uGone: { value: 0 }, uOp: { value: 1 } }, vertexShader: VERT,
      fragmentShader: `varying vec2 vUv; uniform sampler2D map; uniform float uShow, uGone, uOp;
        void main() {
          vec4 c = texture2D(map, vUv); vec2 p = vUv - 0.5; float t = fract(atan(p.x, p.y) / 6.28318531 + 1.0);
          float n = fract(sin(dot(floor(vUv * 190.0), vec2(12.9898, 78.233))) * 43758.5453), lum = dot(c.rgb, vec3(0.4, 0.5, 0.1));
          float show = smoothstep(0.0, 0.05, uShow * 1.06 - t), gone = smoothstep(0.0, 0.18, n * 0.22 + 0.5 * (1.0 - lum) + 0.18 - uGone * 1.1);
          gl_FragColor = vec4(mix(c.rgb, vec3(1.0, 0.16, 0.05), (1.0 - gone) * 0.8), c.a * show * gone * uOp);
          if (gl_FragColor.a < 0.01) discard;
          #include <colorspace_fragment>
        }` }));
    m.renderOrder = order; m.frustumCulled = false; scene.add(m); return m;
  }
  // a picture spread over the ground, up and down its steps: how wide, how far turned
  const CUT = 32, sheet = () => new THREE.PlaneGeometry(1, 1, CUT, CUT);
  function cloth(n, order) { const m = new THREE.Mesh(sheet(), new THREE.MeshBasicMaterial({ map: tex[n], transparent: true, depthWrite: false, opacity: 0, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -20 })); m.renderOrder = order; m.frustumCulled = false; scene.add(m); return m; }
  function spread(m, x, z, wide, turn) {
    const P = m.geometry.attributes.position, c = Math.cos(turn) * wide, s = Math.sin(turn) * wide, n = CUT + 1, base = land(x, z);
    for (let i = 0; i < n * n; i++) { const a = (i % n) / CUT - 0.5, b = Math.floor(i / n) / CUT - 0.5, px = x + a * c - b * s, pz = z + a * s + b * c, l = land(px, pz); P.setXYZ(i, px, (l > base + 0.3 ? base : l) + 0.1 - drop(px, pz), pz); }
    P.needsUpdate = true;
  }
  // a wall of drawn fire standing round the ring
  function wall() {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 64, 1, true), new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uT: { value: 0 }, uOp: { value: 0 } }, vertexShader: VERT,
      fragmentShader: `varying vec2 vUv; uniform float uT, uOp; float h(float x) { return fract(sin(x * 127.1) * 43758.5453); }
        float tongue(float n, float s) { float x = vUv.x * n, i = mod(floor(x), n), f = abs(fract(x) - 0.5) * 2.0, up = (0.35 + 0.65 * h(i + s)) * (0.75 + 0.25 * sin(uT * (9.0 + 9.0 * h(i + s + 3.0)) + i)); return up * (1.0 - f * f) - vUv.y; }
        void main() {
          float a = max(tongue(21.0, 0.0), tongue(34.0, 7.0)), e = 0.03; if (a < 0.0) discard;
          vec3 c = mix(vec3(0.16, 0.0, 0.01), vec3(0.62, 0.0, 0.015), smoothstep(0.07, 0.07 + e, a)); c = mix(c, vec3(1.0, 0.07, 0.006), smoothstep(0.26, 0.26 + e, a)); c = mix(c, vec3(1.0, 0.45, 0.08), smoothstep(0.5, 0.5 + e, a)); c = mix(c, vec3(1.0, 0.85, 0.5), smoothstep(0.68, 0.68 + e, a));
          gl_FragColor = vec4(c, uOp * smoothstep(0.0, e, a) * (0.95 - 0.35 * vUv.y));
          #include <colorspace_fragment>
        }` }));
    m.renderOrder = 10; m.frustumCulled = false; scene.add(m); return m;
  }
  // stones thrown up, drawn: three flat tones, and ink round them
  function rocks(most) {
    const g = new THREE.IcosahedronGeometry(1, 0), P = g.attributes.position, seen = new Map(), col = new Float32Array(P.count * 3), tone = [[0.10, 0.065, 0.04], [0.24, 0.15, 0.08], [0.47, 0.32, 0.17]];
    for (let i = 0; i < P.count; i++) { const k = [P.getX(i), P.getY(i), P.getZ(i)].map((x) => x.toFixed(2)).join(); if (!seen.has(k)) seen.set(k, rnd(0.72, 1.15)); const s = seen.get(k); P.setXYZ(i, P.getX(i) * s, P.getY(i) * s, P.getZ(i) * s); }
    for (let i = 0; i < P.count; i += 3) { const y = P.getY(i) + P.getY(i + 1) + P.getY(i + 2), t = tone[y > 0.9 ? 2 : y > -0.7 ? 1 : 0]; for (let j = 0; j < 3; j++) col.set(t, (i + j) * 3); }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const mk = (mat) => { const m = new THREE.InstancedMesh(g, mat, most); m.count = 0; m.frustumCulled = false; scene.add(m); return m; };
    return { m: mk(new THREE.MeshBasicMaterial({ vertexColors: true })), o: mk(new THREE.MeshBasicMaterial({ color: 0x1a0d08, side: THREE.BackSide })), most, list: [] };
  }
  const put = (f, p) => { if (f.list.length >= f.most) f.list.shift(); f.list.push(p); };
  const ember = (x, y, z, vx, vy, vz, life, size, more) => put(embers, { x, y, z, vx, vy, vz, t: 0, life, size, drag: 1.6, fall: 0, ...more });
  const puff = (x, y, z, vx, vy, vz, life, size) => put(dusts, { x, y, z, vx, vy, vz, t: 0, life, size, a: rnd(0, TAU), s: rnd(-0.8, 0.8) });
  const stone = (x, y, z, vx, vy, vz, size, sit) => put(stones, { x, y, z, vx, vy, vz, t: 0, life: rnd(1.1, 1.7), size, a: rnd(0, TAU), s: rnd(-9, 9), sit });
  function bits(dt) {
    const f = embers; f.list = f.list.filter((p) => (p.t += dt) < p.life);
    f.list.forEach((p, i) => {
      const k = p.t / p.life;
      if (p.to) { const e = soft(k), a = p.a0 + p.turn * e, r = p.r * (1 - e); w.set(p.to.x + Math.cos(a) * r, p.to.y + p.y0 * (1 - e), p.to.z + Math.sin(a) * r); if (p.seen) { p.vx = w.x - p.x; p.vy = w.y - p.y; p.vz = w.z - p.z; } p.seen = true; p.x = w.x; p.y = w.y; p.z = w.z; }
      else { const d = Math.exp(-p.drag * dt); p.vx *= d; p.vz *= d; p.vy = p.vy * d - p.fall * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; }
      v.set(p.x, p.y - drop(p.x, p.z), p.z); w.set(p.vx, p.vy, p.vz).transformDirection(camera.matrixWorldInverse); q2.setFromAxisAngle(Z, Math.atan2(w.y, w.x) - Math.PI / 2); q.copy(camera.quaternion).multiply(q2);
      const s = p.size * Math.min(1, k * 7) * Math.min(1, (1 - k) * 2.2) * (0.3 + 0.7 * clearOf(v)); M.compose(v, q, one.set(s * 0.6, s * 1.7, s)); f.m.setMatrixAt(i, M);
    });
    f.m.count = f.list.length; if (f.list.length) f.m.instanceMatrix.needsUpdate = true;
    const D = dusts; D.list = D.list.filter((p) => (p.t += dt) < p.life);
    D.list.forEach((p, i) => {
      const k = p.t / p.life, d = Math.exp(-3.2 * dt); p.vx *= d; p.vy *= d; p.vz *= d; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      v.set(p.x, p.y - drop(p.x, p.z), p.z); q2.setFromAxisAngle(Z, p.a + p.s * p.t); q.copy(camera.quaternion).multiply(q2); M.compose(v, q, one.setScalar(p.size * out3(Math.min(1, k * 3)) * (1 - k * k * k) * (0.3 + 0.7 * clearOf(v)))); D.m.setMatrixAt(i, M);
    });
    D.m.count = D.list.length; if (D.list.length) D.m.instanceMatrix.needsUpdate = true;
    const R = stones; R.list = R.list.filter((p) => (p.t += dt) < p.life);
    R.list.forEach((p, i) => {
      const k = p.t / p.life, g = land(p.x, p.z), s = p.size * mid((1 - k) * 4);
      if (p.sit) { const r = out3(mid(p.t / 0.12)) * (1 - soft(mid((k - 0.55) / 0.45))); q.setFromEuler(E.set(p.sit[0], 0, p.sit[1])); v.set(p.x, g - p.size * 1.5 + p.size * 1.7 * r - drop(p.x, p.z), p.z); one.set(p.size * 0.55, p.size * 1.25, p.size * 0.5); }
      else {
        p.vy -= 13 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; if (p.y < g + s * 0.5) { p.y = g + s * 0.5; if (p.vy < 0) { p.vy *= -0.32; p.vx *= 0.5; p.vz *= 0.5; p.s *= 0.5; } }
        q.setFromEuler(E.set(p.a + p.s * p.t, p.a * 2, p.s * p.t * 0.7)); v.set(p.x, p.y - drop(p.x, p.z), p.z); one.setScalar(s);
      }
      M.compose(v, q, one); R.m.setMatrixAt(i, M); one.addScalar(0.02); M.compose(v, q, one); R.o.setMatrixAt(i, M);
    });
    R.m.count = R.o.count = R.list.length; if (R.list.length) { R.m.instanceMatrix.needsUpdate = true; R.o.instanceMatrix.needsUpdate = true; }
  }

  // ------------------------------------------------------------------ the swords: his blade, N times over; each has how hot it is (0: steel, 1: white fire)
  const hotMat = (mat, inky) => {
    mat.onBeforeCompile = (s) => {
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float hot; varying float vHot;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvHot = hot;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vHot;').replace('#include <map_fragment>', `#include <map_fragment>
        ${inky ? 'diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.60, 0.002, 0.012), smoothstep(0.0, 0.35, vHot)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.0, 0.12, 0.02), smoothstep(0.5, 1.0, vHot));'
    : 'diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.3, 0.75, 0.65) + vec3(0.06, 0.0, 0.0), smoothstep(0.0, 0.4, vHot)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.0, 0.55, 0.16), smoothstep(0.4, 0.75, vHot)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.0, 0.9, 0.7), smoothstep(0.75, 1.0, vHot));'}`);
    };
    mat.customProgramCacheKey = () => `swords${inky}`; return mat;
  };
  function arms() {
    const hot = new THREE.InstancedBufferAttribute(new Float32Array(N), 1); hot.setUsage(THREE.DynamicDrawUsage);
    const mk = (geo, mat) => { const g = new THREE.BufferGeometry(); for (const k of Object.keys(geo.attributes)) g.setAttribute(k, geo.attributes[k].clone()); g.setIndex(geo.index.clone()); g.setAttribute('hot', hot); const m = new THREE.InstancedMesh(g, mat, N); m.frustumCulled = false; m.count = 0; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); scene.add(m); return m; };
    return { hot, steel: mk(blade, hotMat(new THREE.MeshBasicMaterial({ map: tex.blade || null }), 0)), ink: mk(ink, hotMat(new THREE.MeshBasicMaterial({ color: 0x120a0c }), 1)) };
  }
  // what each leaves in the air: a ribbon, white at the sword, then fire, then blood red, gone in a sixth of a second
  const L = 34, AGE = 0.17, FINE = 3;
  function ribbons() {
    const g = new THREE.BufferGeometry(), n = N * L * 2, idx = []; g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('k', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    for (let i = 0; i < N; i++) for (let j = 0; j < L - 1; j++) { const a = (i * L + j) * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } g.setIndex(idx);
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, vertexShader: 'attribute vec3 k; varying vec3 vK; void main() { vK = k; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }',
      fragmentShader: `varying vec3 vK;
        void main() {
          float a = 1.0 - vK.x, s = vK.y, sweep = step(0.5, vK.z), e = mix(smoothstep(0.0, 0.45, 0.5 - abs(s - 0.5)), smoothstep(0.0, 0.08, s) * smoothstep(0.0, 0.9, 1.04 - s), sweep);
          float line = 0.72 + 0.28 * sin(s * 46.0 + 2.0 * sin(vK.x * 7.0)), f = a * mix(1.0 - abs(s - 0.5) * 1.6, 1.0 - 0.8 * s, sweep);
          vec3 c = mix(vec3(0.22, 0.0, 0.012), vec3(0.66, 0.0, 0.015), smoothstep(0.05, 0.3, f)); c = mix(c, vec3(1.0, 0.075, 0.008), smoothstep(0.45, 0.7, f)); c = mix(c, vec3(1.0, 0.62, 0.25), smoothstep(0.78, 0.97, f));
          gl_FragColor = vec4(c, e * smoothstep(0.0, 0.55, a) * mix(line, 1.0, a));
          #include <colorspace_fragment>
        }` }));
    m.frustumCulled = false; m.renderOrder = 12; scene.add(m); return { m, hist: Array.from({ length: N }, () => []) };
  }
  const right = new THREE.Vector3(), sd = new THREE.Vector3(), pa = new THREE.Vector3(), pb = new THREE.Vector3(), pc = new THREE.Vector3(), from = new THREE.Quaternion(), qa = new THREE.Quaternion(), point = new THREE.Vector3(), LEN = 0.99;
  function trail(R, i, x, t) {            // x: where the sword is now; x.wide: the blade's own sweep, otherwise a line behind it
    const h = R.hist[i], last = h[h.length - 1]; v.set(0, LEN * 0.4, 0).applyQuaternion(x.q).multiplyScalar(x.s).add(x.p);
    if (x.wide) { pa.set(0, LEN * 0.97, 0).applyQuaternion(x.q).multiplyScalar(x.s).add(x.p); pb.set(0, LEN * 0.8, 0).applyQuaternion(x.q).multiplyScalar(x.s).add(x.p); }
    else { if (last) w.copy(v).sub(last.c); else w.set(0, 1, 0); sd.copy(camera.position).sub(v); w.cross(sd); if (w.lengthSq() < 1e-9) w.copy(right); w.normalize().multiplyScalar(0.055 * x.s); pa.copy(v).add(w); pb.copy(v).sub(w); }
    h.push({ t, a: pa.clone(), b: pb.clone(), c: v.clone(), wide: x.wide }); while (h.length > L) h.shift();
  }
  function drawTrails(R, t) {
    const P = R.m.geometry.attributes.position, K = R.m.geometry.attributes.k;
    R.hist.forEach((h, i) => {
      while (h.length && t - h[0].t > AGE) h.shift();
      for (let j = 0; j < L; j++) {
        const o = (i * L + j) * 2, s = h.length > 1 ? h[Math.max(0, h.length - 1 - j)] : null; if (!s) { for (const n of [o, o + 1]) { P.setXYZ(n, 0, -99, 0); K.setXYZ(n, 1, 0, 0); } continue; }
        const was = h[Math.max(0, Math.min(h.length - 1, h.length - j))], k = j >= h.length || was.wide !== s.wide ? 1 : Math.min(1, (t - s.t) / (s.wide ? 0.1 : AGE));
        P.setXYZ(o, s.a.x, s.a.y - drop(s.a.x, s.a.z), s.a.z); P.setXYZ(o + 1, s.b.x, s.b.y - drop(s.b.x, s.b.z), s.b.z); K.setXYZ(o, k, 0, s.wide ? 1 : 0); K.setXYZ(o + 1, k, 1, s.wide ? 1 : 0);
      }
    });
    P.needsUpdate = true; K.needsUpdate = true;
  }

  // ------------------------------------------------------------------ in his hand
  const hidden = new WeakSet(), bones = new WeakMap();
  const bone = (p) => { if (!bones.has(p.body)) bones.set(p.body, p.body.getObjectByName('sword')); return bones.get(p.body); };
  function hand(p) { const b = bone(p); if (!b) return null; b.updateWorldMatrix(true, false); const h = { p: new THREE.Vector3(), q: new THREE.Quaternion(), s: 1 }; b.matrixWorld.decompose(h.p, h.q, one); h.s = one.x; h.p.y += drop(h.p.x, h.p.z); return h; }
  function show(p, yes) { if (hidden.has(p) !== yes) return; if (yes) hidden.delete(p); else hidden.add(p); p.body.traverse((o) => { if (o.isMesh && /^(Russ|Outline)[ _]sword$/.test(o.name)) o.visible = yes; }); }
  const charges = new Map(), casts = [], at3 = (h, y, o) => o.set(0, y, 0).applyQuaternion(h.q).multiplyScalar(h.s).add(h.p);
  function charge(p, t, dt) {
    let c = charges.get(p);
    if (!c) { c = { fire: new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: tex.slash, transparent: true, depthWrite: false, opacity: 0, side: THREE.DoubleSide })), ring: stroke('enso', sheet(), 7, true), star: sprite('star', 13), dots: 0, k: 1 }; c.fire.renderOrder = 11; c.fire.frustumCulled = false; scene.add(c.fire); charges.set(p, c); }
    const h = hand(p); if (!h) return; c.h = h; const e = p.e, g = land(e.x, e.y), len = LEN * h.s;
    // fire along the blade, always turned to whoever looks; and the ring of ink painted round his feet
    at3(h, 0.5, v); u.copy(Y).applyQuaternion(h.q); w.copy(camera.position).sub(v); sd.crossVectors(w, u).normalize(); w.crossVectors(u, sd).normalize(); M.makeBasis(u, sd, w); c.fire.quaternion.setFromRotationMatrix(M); v.y -= drop(v.x, v.z); c.fire.position.copy(v).addScaledVector(w, -0.03);
    const k = out3(mid((t - 0.08) / 0.3)), beat = 1 + 0.16 * Math.sin(t * 46); c.fire.scale.set(len * 1.34 * (0.4 + 0.6 * k), 0.24 * len * k * beat, 1); c.fire.material.opacity = 0.92 * k * clearOf(v);
    spread(c.ring, e.x, e.y, (1.5 + 0.35 * k) * (p.size / 1.5), -t * 3.4); c.ring.material.uniforms.uShow.value = out3(mid((t - 0.04) / 0.42)); c.ring.material.uniforms.uGone.value = mid((t - SEND + 0.06) / 0.4);
    const s = mid((t - SEND + 0.24) / 0.2); at3(h, LEN, v); c.star.position.copy(v); c.star.scale.setScalar(0.1 + 0.75 * Math.sin(Math.PI * s)); c.star.material.rotation = t * 5; c.star.material.opacity = s > 0 && s < 1 ? clearOf(v) : 0;
    c.dots += dt * 95 * mid(1.3 - t * 1.2);
    while (c.dots > 1) {
      c.dots--; const A = rnd(0, TAU), far = rnd(0.5, 0.95); at3(h, rnd(0.25, 0.95), v);
      if (Math.random() < 0.6) ember(v.x, v.y, v.z, 0, 0, 0, rnd(0.3, 0.5), rnd(0.1, 0.17), { to: v.clone(), r: rnd(0.7, 1.5), a0: A, turn: rnd(2.4, 4), y0: rnd(-1.3, 0.5) });
      else ember(e.x + Math.cos(A) * far, g + 0.1, e.y + Math.sin(A) * far, 0, rnd(1.6, 3.4), 0, rnd(0.35, 0.6), rnd(0.07, 0.14));
    }
  }

  // ------------------------------------------------------------------ thrown
  function cast(p, c) {
    const h = hand(p) || c.h, at = aim(p), to = new THREE.Vector3().copy(at), part = clearTo(h.p, to); if (part < 1) to.lerpVectors(h.p, to, Math.max(0.05, part - 0.03));
    const foot = part < 1 || !at.foot ? { x: to.x, z: to.z } : { ...at.foot }, dir = new THREE.Vector3(foot.x - h.p.x, 0, foot.z - h.p.z); if (dir.lengthSq() < 1e-4) dir.set(Math.cos(p.e.face), 0, Math.sin(p.e.face)); dir.normalize();
    const g = land(foot.x, foot.z), s = { by: p, t: 0, h, to, foot, g, dir, side: new THREE.Vector3(-dir.z, 0, dir.x), a0: Math.atan2(dir.z, dir.x), arms: arms(), R: ribbons(), rnd: Array.from({ length: N }, () => Math.random()), x: Array.from({ length: N }, () => ({ p: new THREE.Vector3(), q: new THREE.Quaternion(), s: 0, hot: 0, wide: false, on: false })), made: new Set([0]), flash: sprite('star', 14), ring0: c.ring, high: g + 2.1 };
    s.flash.position.copy(h.p); casts.push(s); show(p, false); charges.delete(p); away(c.fire, c.star);
    for (let i = 0; i < 22; i++) ember(h.p.x, h.p.y, h.p.z, dir.x * rnd(2, 9) + rnd(-1.6, 1.6), rnd(-1.5, 2.5), dir.z * rnd(2, 9) + rnd(-1.6, 1.6), rnd(0.25, 0.5), rnd(0.1, 0.2), { drag: 3 });
  }
  function aimQ(x, y, z, roll, o) { point.set(x, y, z).normalize(); o.setFromUnitVectors(Y, point); q2.setFromAxisAngle(Y, roll); return o.multiply(q2); }
  // on its way: turning over and over, the others swinging out round it as they come
  function flying(s, i, t, size, po, qo) {
    const f = s.rnd[i], k = mid(t / FLY), go = 0.7 * k + 0.3 * k * k, d = out3(mid((t - BORN[i]) / 0.26)), r = i ? (i < 3 ? 0.42 : i < 6 ? 0.7 : 0.95) * d : 0, a = i * 2.399 + t * 7;
    po.lerpVectors(s.h.p, s.to, go * 0.97); po.y += 0.55 * Math.sin(Math.PI * go) + Math.sin(a) * r * 0.75 + 0.25 * go; po.addScaledVector(s.side, Math.cos(a) * r); po.addScaledVector(s.dir, i ? -0.35 * d * f : 0);
    qo.setFromAxisAngle(Y, -s.a0); q2.setFromEuler(E.set(0.5 + (f - 0.5) * 0.9, 0, 0)); qo.multiply(q2); q2.setFromAxisAngle(Y, -t * 24 - f * 6 * d); qo.multiply(q2); q2.setFromAxisAngle(Z, -Math.PI / 2); qo.multiply(q2);
    v.set(0, 0.42 * size, 0).applyQuaternion(qo); po.sub(v);
  }
  // hung over the target, points down, in a ring that turns and draws itself up before it falls
  function crowned(s, i, t, big, po, qo) {
    const k = mid((t - FLY) / (CROWN - FLY)), up = soft(mid((t - CROWN) / (FALL - CROWN))), a = s.a0 + (i / N) * TAU - 3.2 * (1 - out3(k)) - 0.5 * up, r = RING * (0.82 + 0.75 * Math.sin(Math.PI * k) * (1 - k));
    po.set(s.foot.x + Math.cos(a) * r, s.high + 0.7 * big + 0.42 * up * up + 0.05 * Math.sin(t * 9 + i), s.foot.z + Math.sin(a) * r); aimQ(-Math.cos(a) * 0.22, -1, -Math.sin(a) * 0.22, i * 0.9, qo);
  }
  // where sword i is, t seconds after it was thrown
  function where(s, i, t, o) {
    const f = s.rnd[i], home = s.h.s, mid2 = home * 1.45, big = home * 2.05; o.on = t >= BORN[i]; o.wide = false; if (!o.on) return o;
    const young = mid((t - BORN[i]) / 0.14); o.hot = Math.max(1 - young, i ? 0.3 : 0.15); o.s = (home + (mid2 - home) * mid(t / 0.2)) * (0.45 + 0.55 * out3(young));
    if (t < FLY) { flying(s, i, t, o.s, o.p, o.q); o.wide = true; o.hot = Math.max(o.hot, 0.25); return o; }
    if (t < FALL) {
      const k = mid((t - FLY) / (CROWN - FLY)), e = soft(k); crowned(s, i, t, big, o.p, o.q); o.s = mid2 + (big - mid2) * e;
      if (k < 1) { flying(s, i, FLY, mid2, pa, from); q2.setFromAxisAngle(X, -9 * k * (1 - k)); from.multiply(q2); o.p.lerp(pa, 1 - e).addScaledVector(s.side, Math.sin(Math.PI * k) * (i % 2 ? 0.9 : -0.9)); o.q.slerp(from, 1 - out3(k)); o.hot = Math.max(o.hot, 0.5); }
      else o.hot = Math.max(o.hot, mid(1 - Math.abs(t - CROWN - 0.04 - i * 0.012) / 0.05), mid((t - FALL + 0.1) / 0.1));      // a glint goes round them
      return o;
    }
    // down, all round; and there they stand
    const al = s.a0 + (i / N) * TAU - 0.5, ix = Math.cos(al), iz = Math.sin(al), gx = s.foot.x + ix * RING, gz = s.foot.z + iz * RING, gy = Math.min(land(gx, gz), s.g + 0.3), T0 = FALL + i * 0.006, leave = CALL + (N - 1 - i) * 0.014, back = HOME - i * 0.018 - (i ? 0.05 : 0);
    pc.set(gx + ix * 0.2, gy + 0.7 * big, gz + iz * 0.2); aimQ(-ix * 0.3, -1, -iz * 0.3, i * 0.9, qa);
    if (t < leave) {
      const k = mid((t - T0) / 0.1), e = k * k; crowned(s, i, FALL, big, o.p, o.q); o.p.lerp(pc, e); o.q.slerp(qa, e); o.s = big;
      if (k >= 1) { const a = Math.exp(-(t - T0 - 0.1) * 11) * 0.1 * Math.sin((t - T0) * 95) + 0.05 * mid((t - leave + 0.14) / 0.14) * Math.sin(t * 120 + i); q2.setFromEuler(E.set(a, 0, a * 0.7)); o.q.multiply(q2); }
      o.hot = k < 1 ? 1 : Math.max(0.35, 1 - (t - T0 - 0.1) * 3, mid((t - leave + 0.16) / 0.16)); return o;
    }
    // home: torn loose, up, round, and into his hand, hilt first
    const k = mid((t - leave) / (back - leave)), e = k * k * (2.2 - 1.2 * k), H = s.now || s.h; if (k >= 1 && i) { o.on = false; return o; }
    const sw = (i % 2 ? 1 : -1) * (0.8 + 1.5 * f), ux = pc.x + ix * 0.9, uy = pc.y + 2.1 + f, uz = pc.z + iz * 0.9, near = Math.min(2.6, 0.45 * Math.hypot(pc.x - H.p.x, pc.z - H.p.z)), bx = H.p.x + s.dir.x * near + s.side.x * sw, by = H.p.y + 0.7 + 1.1 * f, bz = H.p.z + s.dir.z * near + s.side.z * sw;
    const at = (j, po) => { const m = 1 - j, a = m * m * m, b = 3 * m * m * j, c = 3 * m * j * j, d = j * j * j; return po.set(a * pc.x + b * ux + c * bx + d * H.p.x, a * pc.y + b * uy + c * by + d * H.p.y, a * pc.z + b * uz + c * bz + d * H.p.z); };
    at(Math.min(1, e + 0.02), pb); at(e, o.p); v.copy(o.p).sub(pb); o.q.copy(qa); if (v.lengthSq() > 1e-8) { aimQ(v.x, v.y, v.z, t * 16 + i, q); o.q.slerp(q, soft(mid(k / 0.3))); }
    o.q.slerp(H.q, soft(mid((k - 0.74) / 0.26))); o.s = big + (home * (i ? 0.8 : 1) - big) * e * e; o.hot = Math.max(0.5, mid((k - 0.7) / 0.3)); return o;
  }
  function breakGround(s) {
    const { x, z } = s.foot, g = s.g; if (onBurst) onBurst(x, z, s.by, x, z, AREA);
    s.fire = wall(); s.cracks = cloth('cracks', 6); s.edge = stroke('enso', sheet(), 7, true); s.wave = stroke('enso', sheet(), 8, true); s.hit = sprite('star', 14); s.cuts = [[sprite('slash', 14), 0.72, 0], [sprite('slash', 14), -0.62, 0.05]]; s.turn = rnd(0, TAU);
    for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU + rnd(-0.2, 0.2), r = rnd(0.62, 1.02) * RING, A = rnd(0.35, 0.6); stone(x + Math.cos(a) * r, g, z + Math.sin(a) * r, 0, 0, 0, rnd(0.22, 0.38), [A * Math.sin(a), -A * Math.cos(a)]); }
    for (let i = 0; i < 26; i++) { const a = rnd(0, TAU), r = rnd(0.3, 1) * RING, f = rnd(1, 3.6); stone(x + Math.cos(a) * r, g + 0.1, z + Math.sin(a) * r, Math.cos(a) * f, rnd(3.2, 7.2), Math.sin(a) * f, rnd(0.05, 0.16)); }
    for (let i = 0; i < 20; i++) { const a = (i / 20) * TAU + rnd(-0.1, 0.1), f = rnd(3.4, 6.5); puff(x + Math.cos(a) * RING * 0.8, g + rnd(0.1, 0.35), z + Math.sin(a) * RING * 0.8, Math.cos(a) * f, rnd(0.2, 1.4), Math.sin(a) * f, rnd(0.55, 0.95), rnd(0.5, 0.95)); }
    for (let i = 0; i < 70; i++) { const a = rnd(0, TAU), n = rnd(-0.1, 1), r = Math.sqrt(1 - n * n), f = rnd(3, 11); ember(x, g + 0.6, z, Math.cos(a) * r * f, n * f, Math.sin(a) * r * f, rnd(0.4, 0.95), rnd(0.12, 0.3), { drag: 2.6, fall: 4 }); }
  }
  // the ground broken: the cracks, the ring of fire and ink that shows how far it reaches, a wave of it, the fire standing up, the hit on whoever is there
  function broken(s, t) {
    const a = t - BREAK, { x, z } = s.foot, r = out3(mid(a / 0.2)), low = drop(x, z);
    if (a < 1.7) {
      spread(s.cracks, x, z, AREA * 2.3 * (0.35 + 0.65 * r), s.turn); s.cracks.material.opacity = 1 - mid((a - 1.15) / 0.5);
      spread(s.edge, x, z, (AREA / 0.8) * 2 * (0.3 + 0.7 * r), -a * 1.6); s.edge.material.uniforms.uShow.value = out3(mid(a / 0.24)); s.edge.material.uniforms.uGone.value = mid((a - 0.85) / 0.7);
    } else s.cracks.visible = s.edge.visible = false;
    { const k = mid(a / 0.42); s.wave.visible = k < 1; if (k < 1) { spread(s.wave, x, z, 1 + 6.2 * out3(k), 2 + a * 3); s.wave.material.uniforms.uShow.value = 1; s.wave.material.uniforms.uGone.value = k; } }
    { const k = mid(a / 0.6), m = s.fire, tall = 0.5 + 1.9 * Math.sin(Math.PI * Math.min(1, k * 0.9 + 0.12)) * (1 - 0.3 * k), R = RING * (0.7 + 0.42 * out3(k)); m.visible = k < 1; m.position.set(x, s.g + 0.05 - low + tall / 2, z); m.scale.set(R, tall, R); m.material.uniforms.uT.value = t; m.material.uniforms.uOp.value = (1 - k * k) * clearOf(m.position); }
    const k = mid(a / 0.34), m = s.hit; m.position.set(x, Math.max(s.to.y, s.g + 0.6) - low, z); w.copy(camera.position).sub(m.position).normalize(); m.position.addScaledVector(w, 0.35); const thin = clearOf(m.position);
    m.scale.setScalar(0.8 + 2.4 * out3(k)); m.material.rotation = 0.3; m.material.opacity = k < 1 ? (1 - k * k) * thin : 0;
    for (const [c, turn, late] of s.cuts) { const j = mid((a - late) / 0.26); c.position.copy(m.position); c.scale.set(3.6 * out3(mid(j * 2)) + 0.01, 0.5 * (1 - j) + 0.01, 1); c.material.rotation = turn; c.material.opacity = j > 0 && j < 1 ? thin : 0; }
  }
  function step(s, dt) {
    const was = s.t; s.t += dt; const t = s.t, p = s.by, here = !!(p.root && p.root.parent && p.body && bone(p)); if (here) s.now = hand(p);
    if (s.ring0) { const x = s.ring0.material.uniforms.uGone; x.value = Math.max(x.value, mid(t / 0.35)); if (t > 0.4) { away(s.ring0); s.ring0 = null; } }
    const A = s.arms, still = (t > CROWN && t < FALL) || (t > FALL + 0.2 && t < CALL); let n = 0;
    for (let i = 0; i < N; i++) {
      const x = s.x[i]; if (!still && t < HOME) for (let j = FINE - 1; j > 0; j--) { const a = t - (j / FINE) * Math.min(dt, 0.05); if (where(s, i, a, x).on && a < HOME) trail(s.R, i, x, a); }      // (a smooth sweep, however few pictures a second)
      where(s, i, t, x); if (i === 0 && t >= HOME) x.on = false; if (!x.on) continue;
      if (!still) trail(s.R, i, x, t);
      if (!s.made.has(i)) { s.made.add(i); for (let j = 0; j < 2; j++) ember(x.p.x, x.p.y, x.p.z, rnd(-3, 3), rnd(-2, 3), rnd(-3, 3), rnd(0.2, 0.4), rnd(0.12, 0.22), { drag: 3 }); }
      v.copy(x.p); v.y -= drop(v.x, v.z); M.compose(v, x.q, one.setScalar(x.s * (0.35 + 0.65 * Math.max(clearOf(v), t > HOME - 0.2 ? 1 : 0)))); A.steel.setMatrixAt(n, M); A.ink.setMatrixAt(n, M); A.hot.setX(n, x.hot); n++;
      if ((t < FLY || (t > CALL && t < HOME)) && Math.random() < dt * 14) ember(x.p.x, x.p.y, x.p.z, rnd(-0.7, 0.7), rnd(-0.4, 0.9), rnd(-0.7, 0.7), rnd(0.3, 0.6), rnd(0.08, 0.16));
    }
    A.steel.count = A.ink.count = n; A.steel.instanceMatrix.needsUpdate = A.ink.instanceMatrix.needsUpdate = A.hot.needsUpdate = true; drawTrails(s.R, t);
    // the flash as it leaves his hand, and as it comes back into it
    { const back = t >= HOME - 0.02, k = mid((back ? t - HOME + 0.02 : t) / 0.24), at = back ? (s.now || s.h).p : s.h.p; s.flash.position.copy(at); s.flash.position.y -= drop(at.x, at.z); s.flash.scale.setScalar(0.3 + 1.2 * out3(k)); s.flash.material.rotation = 0.4 + t; s.flash.material.opacity = k < 1 ? (1 - k) * clearOf(s.flash.position) : 0; }
    if (was < HOME && t >= HOME && here) { show(p, true); const H = s.now; for (let i = 0; i < 26; i++) { const a = rnd(0, TAU), f = rnd(1, 4.5); ember(H.p.x, H.p.y, H.p.z, Math.cos(a) * f, rnd(-0.5, 3), Math.sin(a) * f, rnd(0.3, 0.6), rnd(0.1, 0.2), { drag: 3 }); } }
    // the ring painted behind the crown, over the target's head
    if (t > FLY && t < BREAK + 0.4) {
      if (!s.enso) s.enso = stroke('enso', new THREE.PlaneGeometry(1, 1), 8); const m = s.enso, un = m.material.uniforms; un.uShow.value = out3(mid((t - FLY - 0.06) / 0.42)); un.uGone.value = mid((t - BREAK + 0.06) / 0.42);
      m.position.set(s.foot.x, s.high + 0.75 - drop(s.foot.x, s.foot.z), s.foot.z); m.quaternion.copy(camera.quaternion); m.rotateZ(-t * 0.5); w.copy(m.position).sub(camera.position).normalize(); m.position.addScaledVector(w, 0.2); un.uOp.value = clearOf(m.position); m.scale.setScalar(4.3 + 0.5 * mid((t - FALL) / 0.3));
    } else if (s.enso) { away(s.enso); s.enso = null; }
    if (was < BREAK && t >= BREAK) breakGround(s);
    if (s.cracks) broken(s, t);
    return t < LAST;
  }
  function end(s) { if (s.by.body) show(s.by, true); away(s.arms.steel, s.arms.ink, s.R.m, s.flash, s.ring0, s.enso, s.fire, s.cracks, s.edge, s.wave, s.hit, ...(s.cuts || []).map((c) => c[0])); }
  function update(people, dt) {
    const mine = people.filter((p) => p.c.id === WHO && p.acts && p.acts[MOVE]); if (mine.length) start(); if (!on) return;
    right.set(1, 0, 0).applyQuaternion(camera.quaternion); camera.updateMatrixWorld();
    for (const p of mine) {
      const t = p.body && p.hit && p.hit.mv === MOVE ? p.hit.t : -1, c = charges.get(p); if (casts.some((s) => s.by === p && s.t < HOME)) continue;
      if (t >= 0 && t < SEND) charge(p, t, dt); else if (c && t >= SEND) cast(p, c);
    }
    for (const [p, c] of charges) if (!(p.hit && p.hit.mv === MOVE && people.includes(p))) { c.k -= dt * 5; c.fire.material.opacity *= Math.max(0, c.k); c.star.material.opacity = 0; c.ring.material.uniforms.uGone.value = 1 - Math.max(0, c.k); if (c.k <= 0) { away(c.fire, c.ring, c.star); charges.delete(p); } }
    for (let i = casts.length - 1; i >= 0; i--) if (!step(casts[i], dt)) { end(casts[i]); casts.splice(i, 1); }
    bits(dt);
  }
  return { update, count: () => ({ kept: kept.length, charges: charges.size, casts: casts.length, swords: casts.reduce((n, s) => n + s.arms.steel.count, 0), t: casts.length ? casts[casts.length - 1].t : -1 }) };
}
