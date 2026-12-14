// The samurai's super power (release 134, the owner: "he's throwing his swords to the target, multiplies and goes back to him"):
// Oni's Earthbreaker. His blade gathers fire and is thrown at the mark; on the way one becomes three, six, twelve; over the target's head they
// hang in a crown, points down, in front of a ring of fire and ink painted round them in one stroke; they come down all round it and break the
// ground open, which hurts whoever is inside the ring and throws them back; then, called, they tear loose and stream home into one sword in his hand.
// (release 154, the owner did not like how it was done) The blade stands before his face and two fingers draw the fire up it; eleven more open behind him like a
// great fan; one throw with the whole of him sends them all; his fist closes and they come down; he turns his back on it, and the sword comes to his hand.
// Also here: what his own cuts leave in the air and on the ground, so that they weigh something.
// The moves are in his model (GPTcode/3d/out/russguy/strike); the blade and the pictures are made in GPTcode/3d/out/russguy/power.
const DIR = '/static/draft-swords/', V = 1, MOVE = 'attack_power', WHO = 'russguy', N = 12;
// (the owner: "it should be ranged not melee") his own sword goes first and stops the enemy where they stand; the eleven come after it, close in on every side, go through them one by one, and all burst.
// seconds into the move: the blade leaves his hand, and is back in it (the move waits while the swords are on their way: WAIT)
export const SEND = 0.66, CATCH = 143 / 60, WAIT = [0.9, 70 / 60];
// seconds after the first sword is there: the eleven are round them, they begin to go through, how long between one and the next, all burst, home
const GO = 0.36, NEXT = 0.034, BURST = 0.86, BACK = 1.46, SEEN = 2.65, RING = 1.5, AREA = 2.05;
// how long the swords fly, by how far
export const flight = (far) => 0.3 + Math.min(0.62, Math.max(0, far) * 0.026), lasts = (far) => SEND + flight(far) + BACK;
// the heavy attack, seconds after the button is let go: he goes, the cut is made, he is his own again (release 155); READY: how long into the waiting before it the handle glints
export const HEAVY = { go: 0.02, stop: 0.125, end: 0.36 }, READY = 0.2;
// his second skill (release 178): seconds into it that each of the six dashes begins, its cut is made, and the blade leaves its arc (from, to); what a cut takes, and how wide its way is
export const OMNI = { go: [0.33, 0.9, 1.45, 2, 2.56, 3.13], cut: [0.47, 1.05, 1.58, 2.22, 2.7, 3.3], arc: [[0.425, 0.54], [0.985, 1.12], [1.525, 1.65], [2.185, 2.29], [2.63, 2.78], [3.255, 3.37]], wide: 0.95, dash: 0.17, far: 5.41 };
// seconds into each cut that the blade leaves its arc in the air; the last: how big it is
const ARC = { attack_draw: [0.15, 0.27, 0.4], attack_cut1: [0.15, 0.25, 0.2], attack_cut2: [0.14, 0.25, 0.2], attack_cut3: [0.14, 0.27, 0.4], attack_cut5: [0.215, 0.32, 1], attack_dash1: [0.12, 0.25, 0.3], attack_dash2: [0.11, 0.22, 0.3], attack_dash3: [0.238, 0.34, 0.8], attack_leap1: [0.3, 0.42, 1], attack_leap2: [0.07, 0.52, 0.1, 1, 0.31, 0.383], attack_heavy: [0.02, 0.13, 1] };

export function createSwords({ THREE, scene, camera, maxAniso, land, drop, aim, clearTo, model, onBurst, onPass = () => {}, onCut = () => {}, onSlam = () => {}, onPin = () => {}, onThrough = () => {}, onCross = () => {}, onRift = () => {}, warm = () => {}, dash = () => OMNI.far }) {
  const tex = {}, load = (n) => new Promise((ok, no) => new THREE.TextureLoader().load(`${DIR}${n}.webp?v=${V}`, (t) => { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = maxAniso; tex[n] = t; ok(); }, undefined, no));
  let on = false, asked = null, blade = null, ink = null, embers = null, sparks = null, dusts = null, stones = null, kept = [];
  const start = () => asked || (asked = Promise.all([model(`${DIR}blade.glb?v=${V}`), ...['enso', 'cracks', 'slash', 'star'].map(load)]).then(([m]) => {
    m.scene.traverse((o) => { if (!o.isMesh) return; if (/ink/.test(o.name)) ink = o.geometry; else { blade = o.geometry; if (o.material.map) { o.material.map.anisotropy = maxAniso; tex.blade = o.material.map; } } });
    tex.dust = haze(); tex.ember = mote(); grey('cracks', 1); for (const n of ['enso', 'slash', 'star']) grey(n); embers = many('ember', 220, 13); sparks = glints(90); dusts = many('dust', 60, 9); dusts.m.material.opacity = 0.5; stones = rocks(46);
    // one of each kept by, out of sight, so that the first throw (and every one after) has nothing to make ready
    const s = arms(), spare = [s.steel, s.ink, ribbons().m, sprite('star', 13), stroke('enso', sheet(), 7, true), cloth('cracks', 6), cloth('slash', 6), sweep(), streak(), fissure(4), paths(), smear()]; kept = spare; warm([...spare, embers.m, sparks.m, dusts.m, stones.m, stones.o], Object.values(tex)); for (const o of spare) scene.remove(o); on = true;
  }).catch((err) => { setTimeout(() => { asked = null; }, 8000); console.error(err); }));
  const rnd = (a, b) => a + Math.random() * (b - a), mid = (x) => Math.min(1, Math.max(0, x)), out3 = (k) => 1 - (1 - k) ** 3, soft = (k) => k * k * (3 - 2 * k), TAU = Math.PI * 2;
  const v = new THREE.Vector3(), w = new THREE.Vector3(), u = new THREE.Vector3(), q = new THREE.Quaternion(), q2 = new THREE.Quaternion(), M = new THREE.Matrix4(), one = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1), E = new THREE.Euler();
  const clearOf = (o) => mid((camera.position.distanceTo(o) - 0.9) / 2.2);      // thin air right in front of the camera
  function many(n, most, order) {                       // many of one picture, drawn at once
    const m = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: tex[n], transparent: true, depthWrite: false, side: THREE.DoubleSide, alphaTest: 0.02 }), most);
    m.count = 0; m.frustumCulled = false; m.renderOrder = order; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); scene.add(m); return { m, most, list: [] };
  }
  function mote() { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.3, 'rgba(236,242,252,0.8)'); g.addColorStop(1, 'rgba(220,230,246,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; }
  // the pictures without their red: white; or (crack) only the dark of the split itself
  function grey(n, crack) { const t = tex[n], im = t && t.image; if (!im || !im.width) return; const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const x = c.getContext('2d'); x.drawImage(im, 0, 0); const d = x.getImageData(0, 0, c.width, c.height), a = d.data; for (let i = 0; i < a.length; i += 4) { if (crack) { a[i + 3] *= soft(mid((a[i] - 60) / 120)); a[i] = 50; a[i + 1] = 36; a[i + 2] = 26; continue; } a[i] = a[i + 1] = a[i + 2] = Math.min(255, 70 + 1.2 * (0.4 * a[i] + 0.5 * a[i + 1] + 0.1 * a[i + 2])); } x.putImageData(d, 0, 0); const o = new THREE.CanvasTexture(c); o.colorSpace = t.colorSpace; o.flipY = t.flipY; o.anisotropy = t.anisotropy; tex[n] = o; }
  function haze() { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'); for (let i = 0; i < 9; i++) { const a = (i / 8) * 6.283, d = i < 8 ? 22 : 0, cx = 64 + Math.cos(a) * d, cy = 64 + Math.sin(a) * d, r = i < 8 ? 36 : 50, g = x.createRadialGradient(cx, cy, 0, cx, cy, r); g.addColorStop(0, 'rgba(206,194,166,0.34)'); g.addColorStop(1, 'rgba(206,194,166,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; }
  // sparks off steel: thin, pale, gone at once
  function glints(most) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([0, -0.5, 0, 0.14, 0, 0, 0, 0.5, 0, -0.14, 0, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); const m = new THREE.InstancedMesh(g, new THREE.MeshBasicMaterial({ color: 0xfff3d6, transparent: true, opacity: 0.9, depthWrite: false, side: THREE.DoubleSide }), most); m.count = 0; m.frustumCulled = false; m.renderOrder = 13; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); scene.add(m); return { m, most, list: [] }; }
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
          gl_FragColor = vec4(mix(c.rgb, vec3(1.0), 0.45), c.a * show * gone * uOp * 0.6);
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
  const spark = (x, y, z, vx, vy, vz, life, size, more) => put(sparks, { x, y, z, vx, vy, vz, t: 0, life, size, drag: 3.5, fall: 7, ...more });
  const puff = (x, y, z, vx, vy, vz, life, size) => put(dusts, { x, y, z, vx, vy, vz, t: 0, life, size, a: rnd(0, TAU), s: rnd(-0.8, 0.8) });
  const stone = (x, y, z, vx, vy, vz, size, sit) => put(stones, { x, y, z, vx, vy, vz, t: 0, life: rnd(1.1, 1.7), size, a: rnd(0, TAU), s: rnd(-9, 9), sit });
  function bits(dt) {
    for (const f of [embers, sparks]) {
    f.list = f.list.filter((p) => (p.t += dt) < p.life);
    f.list.forEach((p, i) => {
      const k = p.t / p.life;
      if (p.to) { const e = soft(k), a = p.a0 + p.turn * e, r = p.r * (1 - e); w.set(p.to.x + Math.cos(a) * r, p.to.y + p.y0 * (1 - e), p.to.z + Math.sin(a) * r); if (p.seen) { p.vx = w.x - p.x; p.vy = w.y - p.y; p.vz = w.z - p.z; } p.seen = true; p.x = w.x; p.y = w.y; p.z = w.z; }
      else { const d = Math.exp(-p.drag * dt); p.vx *= d; p.vz *= d; p.vy = p.vy * d - p.fall * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; }
      v.set(p.x, p.y - drop(p.x, p.z), p.z); w.set(p.vx, p.vy, p.vz).transformDirection(camera.matrixWorldInverse); q2.setFromAxisAngle(Z, Math.atan2(w.y, w.x) - Math.PI / 2); q.copy(camera.quaternion).multiply(q2);
      const s = p.size * Math.min(1, k * 7) * Math.min(1, (1 - k) * 2.2) * (0.3 + 0.7 * clearOf(v)); M.compose(v, q, one.set(s * 0.6, s * 1.7, s)); f.m.setMatrixAt(i, M);
    });
    f.m.count = f.list.length; if (f.list.length) f.m.instanceMatrix.needsUpdate = true;
    }
    const D = dusts; D.list = D.list.filter((p) => (p.t += dt) < p.life);
    D.list.forEach((p, i) => {
      const k = p.t / p.life, d = Math.exp(-3.2 * dt); p.vx *= d; p.vy *= d; p.vz *= d; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      v.set(p.x, p.y - drop(p.x, p.z), p.z); q2.setFromAxisAngle(Z, p.a + p.s * p.t); q.copy(camera.quaternion).multiply(q2); M.compose(v, q, one.setScalar(p.size * 2.1 * (0.35 + 0.65 * out3(k)) * (1 - k ** 4) * (0.3 + 0.7 * clearOf(v)))); D.m.setMatrixAt(i, M);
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
      M.compose(v, q, one); R.m.setMatrixAt(i, M); one.multiplyScalar(1.07); M.compose(v, q, one); R.o.setMatrixAt(i, M);
    });
    R.m.count = R.o.count = R.list.length; if (R.list.length) { R.m.instanceMatrix.needsUpdate = true; R.o.instanceMatrix.needsUpdate = true; }
  }

  // ------------------------------------------------------------------ the swords: his blade, N times over; each has how hot it is (0: steel, 1: white fire)
  const hotMat = (mat, inky) => {
    mat.onBeforeCompile = (s) => {
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float hot; varying float vHot;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvHot = hot;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vHot;').replace('#include <map_fragment>', `#include <map_fragment>
        ${inky ? 'diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.06, 0.08, 0.13), smoothstep(0.0, 1.0, vHot));'
    : 'diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.96, 0.98, 1.0), 0.75 * smoothstep(0.5, 1.0, vHot));'}`);
    };
    mat.customProgramCacheKey = () => `swords${inky}`; return mat;
  };
  function arms() {
    const hot = new THREE.InstancedBufferAttribute(new Float32Array(N), 1); hot.setUsage(THREE.DynamicDrawUsage);
    const mk = (geo, mat) => { const g = new THREE.BufferGeometry(); for (const k of Object.keys(geo.attributes)) g.setAttribute(k, geo.attributes[k].clone()); g.setIndex(geo.index.clone()); g.setAttribute('hot', hot); const m = new THREE.InstancedMesh(g, mat, N); m.frustumCulled = false; m.count = 0; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); scene.add(m); return m; };
    return { hot, steel: mk(blade, hotMat(new THREE.MeshBasicMaterial({ map: tex.blade || null }), 0)), ink: mk(ink, hotMat(new THREE.MeshBasicMaterial({ color: 0x120a0c }), 1)) };
  }
  // what each leaves in the air: a thin ribbon of steel light, gone in a sixth of a second
  const L = 34, AGE = 0.17, FINE = 3;
  function ribbons() {
    const g = new THREE.BufferGeometry(), n = N * L * 2, idx = []; g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('k', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    for (let i = 0; i < N; i++) for (let j = 0; j < L - 1; j++) { const a = (i * L + j) * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } g.setIndex(idx);
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, vertexShader: 'attribute vec3 k; varying vec3 vK; void main() { vK = k; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }',
      fragmentShader: `varying vec3 vK;
        void main() {
          float a = 1.0 - vK.x, s = vK.y, sweep = step(0.5, vK.z) * step(vK.z, 1.5), pale = step(1.5, vK.z), e = mix(smoothstep(0.0, 0.45, 0.5 - abs(s - 0.5)), smoothstep(0.0, 0.08, s) * smoothstep(0.0, 0.9, 1.04 - s), sweep);
          float line = 0.72 + 0.28 * sin(s * 46.0 + 2.0 * sin(vK.x * 7.0)), f = a * mix(1.0 - abs(s - 0.5) * 1.6, 1.0 - 0.8 * s, sweep);
          vec3 c = mix(vec3(0.20, 0.24, 0.32), vec3(0.72, 0.79, 0.88), smoothstep(0.05, 0.35, f)); c = mix(c, vec3(1.0), smoothstep(0.4, 0.8, f));
          c = mix(c, mix(vec3(0.62, 0.70, 0.82), vec3(1.0), f), pale); gl_FragColor = vec4(c, e * smoothstep(0.0, 0.55, a) * mix(line, 1.0, a) * mix(0.85, 0.7, pale));
          #include <colorspace_fragment>
        }` }));
    m.frustumCulled = false; m.renderOrder = 12; scene.add(m); return { m, hist: Array.from({ length: N }, () => []) };
  }
  const right = new THREE.Vector3(), sd = new THREE.Vector3(), pa = new THREE.Vector3(), pb = new THREE.Vector3(), pc = new THREE.Vector3(), from = new THREE.Quaternion(), qa = new THREE.Quaternion(), point = new THREE.Vector3(), LEN = 0.99;
  function trail(R, i, x, t) {            // x: where the sword is now; x.wide: the blade's own sweep, otherwise a line behind it
    const h = R.hist[i], last = h[h.length - 1]; v.set(0, LEN * 0.4, 0).applyQuaternion(x.q).multiplyScalar(x.s).add(x.p);
    if (x.wide) { pa.set(0, LEN * 0.97, 0).applyQuaternion(x.q).multiplyScalar(x.s).add(x.p); pb.set(0, LEN * 0.8, 0).applyQuaternion(x.q).multiplyScalar(x.s).add(x.p); }
    else { if (last) w.copy(v).sub(last.c); else w.set(0, 1, 0); sd.copy(camera.position).sub(v); w.cross(sd); if (w.lengthSq() < 1e-9) w.copy(right); w.normalize().multiplyScalar(0.036 * x.s); pa.copy(v).add(w); pb.copy(v).sub(w); }
    h.push({ t, a: pa.clone(), b: pb.clone(), c: v.clone(), wide: x.wide, pale: x.pale }); while (h.length > L) h.shift();
  }
  function drawTrails(R, t) {
    const P = R.m.geometry.attributes.position, K = R.m.geometry.attributes.k;
    R.hist.forEach((h, i) => {
      while (h.length && t - h[0].t > AGE) h.shift();
      for (let j = 0; j < L; j++) {
        const o = (i * L + j) * 2, s = h.length > 1 ? h[Math.max(0, h.length - 1 - j)] : null; if (!s) { for (const n of [o, o + 1]) { P.setXYZ(n, 0, -99, 0); K.setXYZ(n, 1, 0, 0); } continue; }
        const was = h[Math.max(0, Math.min(h.length - 1, h.length - j))], k = j >= h.length || was.wide !== s.wide ? 1 : Math.min(1, (t - s.t) / (s.wide ? 0.1 : AGE));
        P.setXYZ(o, s.a.x, s.a.y - drop(s.a.x, s.a.z), s.a.z); P.setXYZ(o + 1, s.b.x, s.b.y - drop(s.b.x, s.b.z), s.b.z); const kind = s.pale ? 2 : s.wide ? 1 : 0; K.setXYZ(o, k, 0, kind); K.setXYZ(o + 1, k, 1, kind);
      }
    });
    P.needsUpdate = true; K.needsUpdate = true;
  }

  // ------------------------------------------------------------------ in his hand
  const hidden = new WeakSet(), bones = new WeakMap();
  const bone = (p) => { if (!bones.has(p.body)) bones.set(p.body, p.body.getObjectByName('sword')); return bones.get(p.body); };
  function hand(p) { const b = bone(p); if (!b) return null; b.updateWorldMatrix(true, false); const h = { p: new THREE.Vector3(), q: new THREE.Quaternion(), s: 1 }; b.matrixWorld.decompose(h.p, h.q, one); h.s = one.x; h.p.y += drop(h.p.x, h.p.z); return h; }
  function show(p, yes) { if (hidden.has(p) !== yes) return; if (yes) hidden.delete(p); else hidden.add(p); p.body.traverse((o) => { if (o.isMesh && /^(Russ|Outline)[ _]sword$/.test(o.name)) o.visible = yes; }); }
  const charges = new Map(), casts = [], fwd = new THREE.Vector3(), lft = new THREE.Vector3();
  // the eleven, opened like a fan behind him: where the i-th stands, t seconds in; they turn to the enemy as he draws back his arm
  function fan(p, h, i, t, o) {
    const e = p.e, a = Math.PI * (0.03 + (0.94 * (i - 1)) / (N - 2)), up = out3(mid((t - 0.17 - 0.02 * Math.abs(i - 6)) / 0.2)), z = p.size * 0.47; fwd.set(Math.cos(e.face), 0, Math.sin(e.face)); lft.set(fwd.z, 0, -fwd.x);
    u.copy(lft).multiplyScalar(-Math.cos(a)).addScaledVector(Y, Math.sin(a)); o.p.set(e.x, (e.other ? e.z || 0 : e.up || 0) + p.size * 0.6, e.y).addScaledVector(fwd, -0.3 * p.size).addScaledVector(u, z * (0.4 + 0.6 * up));
    w.crossVectors(u, fwd); M.makeBasis(w, u, fwd); o.q.setFromRotationMatrix(M); o.s = h.s * 0.96 * up; o.hot = Math.max(1 - mid((t - 0.3) / 0.2), 0.3); const k = soft(mid((t - 0.52) / 0.13));
    if (k > 0) { const to = aim(p); aimQ(to.x - o.p.x, to.y - o.p.y, to.z - o.p.z, i, qa); o.q.slerp(qa, k); o.p.addScaledVector(fwd, -0.12 * k); o.hot = Math.max(o.hot, k); }
    return o;
  }
  const at3 = (h, y, o) => o.set(0, y, 0).applyQuaternion(h.q).multiplyScalar(h.s).add(h.p);
  function charge(p, t, dt) {
    let c = charges.get(p);
    if (!c) { c = { fire: new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: tex.slash, transparent: true, depthWrite: false, opacity: 0, side: THREE.DoubleSide })), ring: stroke('enso', sheet(), 7, true), star: sprite('star', 13), dots: 0, k: 1, arms: arms(), x: Array.from({ length: N }, () => ({ p: new THREE.Vector3(), q: new THREE.Quaternion(), s: 0, hot: 0 })) }; c.fire.renderOrder = 11; c.fire.frustumCulled = false; scene.add(c.fire); charges.set(p, c); }
    const h = hand(p); if (!h) return; c.h = h; const e = p.e, g = land(e.x, e.y), len = LEN * h.s;
    // fire along the blade, always turned to whoever looks; and the ring of ink painted round his feet
    at3(h, 0.5, v); u.copy(Y).applyQuaternion(h.q); w.copy(camera.position).sub(v); sd.crossVectors(w, u).normalize(); w.crossVectors(u, sd).normalize(); M.makeBasis(u, sd, w); c.fire.quaternion.setFromRotationMatrix(M); v.y -= drop(v.x, v.z); c.fire.position.copy(v).addScaledVector(w, -0.03);
    const k = out3(mid((t - 0.17) / 0.28)), beat = 1 + 0.16 * Math.sin(t * 46); c.fire.scale.set(len * 1.34 * (0.4 + 0.6 * k), 0.24 * len * k * beat, 1); c.fire.material.opacity = 0.5 * k * clearOf(v);
    spread(c.ring, e.x, e.y, (1.5 + 0.35 * k) * (p.size / 1.5), -t * 3.4); c.ring.material.uniforms.uShow.value = out3(mid((t - 0.04) / 0.42)); c.ring.material.uniforms.uGone.value = mid((t - SEND + 0.06) / 0.4);
    { const A = c.arms; for (let i = 1; i < N; i++) { const x = fan(p, h, i, t, c.x[i]); v.copy(x.p); v.y -= drop(v.x, v.z); M.compose(v, x.q, one.setScalar(Math.max(1e-4, x.s))); A.steel.setMatrixAt(i - 1, M); A.ink.setMatrixAt(i - 1, M); A.hot.setX(i - 1, x.hot); } A.steel.count = A.ink.count = N - 1; A.steel.instanceMatrix.needsUpdate = A.ink.instanceMatrix.needsUpdate = A.hot.needsUpdate = true; }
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
    const g = land(foot.x, foot.z), s = { by: p, t: 0, h, to, foot, g, dir, side: new THREE.Vector3(-dir.z, 0, dir.x), a0: Math.atan2(dir.z, dir.x), F: flight(Math.hypot(foot.x - h.p.x, foot.z - h.p.z)), arms: c.arms, start: c.x, R: ribbons(), rnd: Array.from({ length: N }, () => Math.random()), x: Array.from({ length: N }, () => ({ p: new THREE.Vector3(), q: new THREE.Quaternion(), s: 0, hot: 0, wide: false, on: false })), made: new Set([0]), flash: sprite('star', 14), ring0: c.ring }; s.mid = new THREE.Vector3(foot.x, Math.max(to.y, g + 0.6), foot.z);
    s.grow = 1 + Math.min(0.6, Math.hypot(foot.x - h.p.x, foot.z - h.p.z) * 0.035); s.burst = s.F + BURST; s.home = s.F + BACK; s.last = s.F + SEEN; s.ways = Array.from({ length: N }, (_, i) => { const a = s.a0 + ((i * 5) % 11) * (TAU / 11) + 0.3, el = [0.2, 0.85, 0.5][i % 3], o = new THREE.Vector3(Math.cos(a) * Math.cos(el), Math.sin(el), Math.sin(a) * Math.cos(el)), D = s.mid.clone().addScaledVector(o, 1.95 * s.grow), T = s.mid.clone().addScaledVector(o, -1.6 * s.grow); T.y = Math.max(T.y, g + 0.5); return { D, T, gone: false }; });
    s.flash.position.copy(h.p); casts.push(s); show(p, false); charges.delete(p); away(c.fire, c.star);
    for (let i = 0; i < 10; i++) ember(h.p.x, h.p.y, h.p.z, dir.x * rnd(2, 9) + rnd(-1.6, 1.6), rnd(-1.5, 2.5), dir.z * rnd(2, 9) + rnd(-1.6, 1.6), rnd(0.25, 0.5), rnd(0.1, 0.2), { drag: 3 });
  }
  function aimQ(x, y, z, roll, o) { point.set(x, y, z).normalize(); o.setFromUnitVectors(Y, point); q2.setFromAxisAngle(Y, roll); return o.multiply(q2); }
  // on its way: his own turning over and over, straight at them; the others after it, points first, each along its own bow, to their places round the enemy
  const late = (s, i) => 0.05 + 0.014 * ((i * 5) % N), there = (s, i) => late(s, i) + s.F;
  function flying(s, i, t, size, po, qo) {
    if (!i) {
      const k = mid(t / s.F), go = 0.6 * k + 0.4 * k * k; pc.copy(s.mid); po.lerpVectors(s.h.p, pc, go); po.y += 0.35 * Math.sin(Math.PI * go);
      qo.setFromAxisAngle(Y, -s.a0); q2.setFromEuler(E.set(0.5, 0, 0)); qo.multiply(q2); q2.setFromAxisAngle(Y, -t * 24); qo.multiply(q2); q2.setFromAxisAngle(Z, -Math.PI / 2); qo.multiply(q2); v.set(0, 0.42 * size, 0).applyQuaternion(qo); po.sub(v); return;
    }
    const st = s.start[i], D = s.ways[i].D, k = mid((t - late(s, i)) / s.F), go = 0.5 * k + 0.5 * k * k * (2 - k), a = Math.PI * (0.03 + (0.94 * (i - 1)) / (N - 2)), out = 0.5 + 0.5 * s.rnd[i], bow = (j) => Math.sin(Math.PI * j) * out;
    const at = (j, o) => o.lerpVectors(st.p, D, j).addScaledVector(s.side, Math.cos(a) * bow(j)).addScaledVector(Y, Math.sin(a) * bow(j) * 0.7);
    at(Math.min(1, go + 0.03), u); at(go, po); if (go > 0.97) at(0.97, pa), u.sub(pa); else u.sub(po); aimQ(u.x, u.y, u.z, t * 14 + i, qo); if (k < 0.1) qo.slerp(st.q, 1 - k / 0.1);
    if (k > 0.8) { u.copy(s.mid).sub(D); aimQ(u.x, u.y, u.z, i, qa); qo.slerp(qa, soft(mid((k - 0.8) / 0.2))); }
  }
  // his own, standing in the ground at their feet
  function planted(s, size, po, qo) { pc.set(s.foot.x - s.dir.x * 0.42, 0, s.foot.z - s.dir.z * 0.42); pc.y = land(pc.x, pc.z); aimQ(s.dir.x * 0.42, -1, s.dir.z * 0.42, 0.6, qo); v.set(0, 0.8 * size, 0).applyQuaternion(qo); po.copy(pc).sub(v); }
  // where sword i is, t seconds after it was thrown
  function where(s, i, t, o) {
    const f = s.rnd[i], home = s.h.s, big = home * 1.6 * s.grow, way = s.ways[i], leave = s.burst + 0.06 + (N - 1 - i) * 0.008, back = s.home - i * 0.01 - (i ? 0.03 : 0); o.on = t >= 0; o.wide = o.hang = o.pale = false; if (!o.on) return o;
    o.hot = i ? 0.35 : 0.2; o.s = home + (big - home) * mid((t - (i ? late(s, i) : 0)) / 0.3);
    if (t < leave) {
      const glow = mid((t - s.burst + 0.16) / 0.16), shake = 0.05 * glow * Math.sin(t * 120 + i);
      if (!i) {
        if (t < s.F) { flying(s, 0, t, o.s, o.p, o.q); o.wide = true; o.hot = Math.max(0.4, 1 - t * 5); return o; }
        const k = mid((t - s.F) / 0.05); planted(s, big, o.p, o.q); o.s = big; const a = Math.exp(-(t - s.F) * 9) * 0.16 * Math.sin((t - s.F) * 90) + shake; q2.setFromEuler(E.set(a, 0, a * 0.7)); o.q.multiply(q2); o.hang = k >= 1; o.hot = Math.max(0.3, 1 - (t - s.F) * 4, glow); return o;
      }
      const T0 = Math.max(s.F + GO + ((i * 4) % 11) * NEXT, there(s, i) + 0.06);
      if (t < there(s, i)) { flying(s, i, t, o.s, o.p, o.q); o.hot = Math.max(o.hot, 0.45, 1 - t * 4); o.hang = t < late(s, i); return o; }
      o.pale = true; u.copy(way.T).sub(way.D); aimQ(u.x, u.y, u.z, i, o.q); const k = mid((t - T0) / 0.09); o.p.copy(way.D); if (t < T0) { o.p.addScaledVector(u.normalize(), -0.22 * soft(mid((t - T0 + 0.12) / 0.12))); o.hot = Math.max(o.hot, mid((t - T0 + 0.08) / 0.08)); o.hang = true; return o; }
      o.p.lerp(way.T, 1 - (1 - k) ** 2).addScaledVector(u.normalize(), 0.12 * (1 - Math.exp(-Math.max(0, t - T0 - 0.09) * 4))); o.s = big; q2.setFromEuler(E.set(shake, 0, shake)); o.q.multiply(q2); o.hot = k < 1 ? 1 : Math.max(0.4, 1 - (t - T0 - 0.09) * 4, glow); o.hang = k >= 1; return o;
    }
    // home: torn loose, up, round, and into his hand, hilt first
    if (i) { u.copy(way.T).sub(way.D); aimQ(u.x, u.y, u.z, i, qa); pc.copy(way.T); } else { planted(s, big, o.p, qa); pc.copy(o.p); }
    const k = mid((t - leave) / (back - leave)), e = k * k * (2.2 - 1.2 * k), H = s.now || s.h; if (k >= 1 && i) { o.on = false; return o; }
    const ix = pc.x - s.mid.x, iz = pc.z - s.mid.z, il = Math.hypot(ix, iz) || 1, sw = (i % 2 ? 1 : -1) * (0.8 + 1.5 * f), ux = pc.x + (ix / il) * 0.9, uy = pc.y + 1.5 + f, uz = pc.z + (iz / il) * 0.9, near = Math.min(3.4, 0.45 * Math.hypot(pc.x - H.p.x, pc.z - H.p.z)), bx = H.p.x + s.dir.x * near + s.side.x * sw, by = H.p.y + 0.7 + 1.1 * f, bz = H.p.z + s.dir.z * near + s.side.z * sw, x0 = pc.x, y0 = pc.y, z0 = pc.z;
    const at = (j, po) => { const m = 1 - j, a = m * m * m, b = 3 * m * m * j, c = 3 * m * j * j, d = j * j * j; return po.set(a * x0 + b * ux + c * bx + d * H.p.x, a * y0 + b * uy + c * by + d * H.p.y, a * z0 + b * uz + c * bz + d * H.p.z); };
    at(Math.min(1, e + 0.02), pb); at(e, o.p); v.copy(o.p).sub(pb); o.q.copy(qa); if (v.lengthSq() > 1e-8) { aimQ(v.x, v.y, v.z, t * 16 + i, q); o.q.slerp(q, soft(mid(k / 0.3))); }
    o.q.slerp(H.q, soft(mid((k - 0.74) / 0.26))); o.s = big + (home * (i ? 0.8 : 1) - big) * e * e; o.hot = Math.max(0.5, mid((k - 0.7) / 0.3)); return o;
  }
  function breakGround(s) {
    const { x, z } = s.foot, g = s.g; if (onBurst) onBurst(x, z, s.by, x, z, AREA);
    s.cracks = cloth('cracks', 6); s.cracks.material.color.set(EARTH); s.turn = rnd(0, TAU);
    for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU + rnd(-0.12, 0.12), el = rnd(0.05, 0.8), o = new THREE.Vector3(Math.cos(a) * Math.cos(el), Math.sin(el), Math.sin(a) * Math.cos(el)); line(s.mid.clone().addScaledVector(o, 0.5), s.mid.clone().addScaledVector(o, rnd(2.1, 2.9)), rnd(0.05, 0.1), rnd(0.2, 0.34), 0.01); }
    for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU + rnd(-0.2, 0.2), r = rnd(0.62, 1.02) * RING, A = rnd(0.35, 0.6); stone(x + Math.cos(a) * r, g, z + Math.sin(a) * r, 0, 0, 0, rnd(0.07, 0.14), [A * Math.sin(a), -A * Math.cos(a)]); }
    for (let i = 0; i < 18; i++) { const a = rnd(0, TAU), r = rnd(0.3, 1) * RING, f = rnd(1, 3.6); stone(x + Math.cos(a) * r, g + 0.1, z + Math.sin(a) * r, Math.cos(a) * f, rnd(3, 6.2), Math.sin(a) * f, rnd(0.03, 0.06)); }
    for (let i = 0; i < 20; i++) { const a = (i / 20) * TAU + rnd(-0.1, 0.1), f = rnd(3.4, 6.5); puff(x + Math.cos(a) * RING * 0.8, g + rnd(0.1, 0.35), z + Math.sin(a) * RING * 0.8, Math.cos(a) * f, rnd(0.2, 1.4), Math.sin(a) * f, rnd(0.55, 0.95), rnd(0.5, 0.95)); }
    for (let i = 0; i < 40; i++) { const a = rnd(0, TAU), n = rnd(-0.1, 1), q_ = Math.sqrt(1 - n * n), f = rnd(3, 9); spark(x, g + 0.6, z, Math.cos(a) * q_ * f, n * f, Math.sin(a) * q_ * f, rnd(0.3, 0.6), rnd(0.08, 0.16), { drag: 2.6 }); }
  }
  // the ground broken under them
  function broken(s, t) { const a = t - s.burst, r = out3(mid(a / 0.2)); if (a < 1.7) { spread(s.cracks, s.foot.x, s.foot.z, AREA * 1.7 * (0.35 + 0.65 * r), s.turn); s.cracks.material.opacity = 0.8 - 0.8 * mid((a - 1.15) / 0.5); } else s.cracks.visible = false; }
  function step(s, dt) {
    const was = s.t; s.t += dt; const t = s.t, p = s.by, here = !!(p.root && p.root.parent && p.body && bone(p)); if (here) s.now = hand(p);
    if (s.ring0) { const x = s.ring0.material.uniforms.uGone; x.value = Math.max(x.value, mid(t / 0.35)); if (t > 0.4) { away(s.ring0); s.ring0 = null; } }
    const A = s.arms; let n = 0;
    for (let i = 0; i < N; i++) {
      const x = s.x[i]; if (t < s.home) for (let j = FINE - 1; j > 0; j--) { const a = t - (j / FINE) * Math.min(dt, 0.05); if (where(s, i, a, x).on && !x.hang && a < s.home) trail(s.R, i, x, a); }      // (a smooth sweep, however few pictures a second)
      where(s, i, t, x); if (i === 0 && t >= s.home) x.on = false; if (!x.on) continue;
      if (!x.hang) trail(s.R, i, x, t);
      v.copy(x.p); v.y -= drop(v.x, v.z); M.compose(v, x.q, one.setScalar(x.s * (0.35 + 0.65 * Math.max(clearOf(v), t > s.home - 0.2 ? 1 : 0)))); A.steel.setMatrixAt(n, M); A.ink.setMatrixAt(n, M); A.hot.setX(n, x.hot); n++;
      if (!x.hang && t < s.home && Math.random() < dt * 14) ember(x.p.x, x.p.y, x.p.z, rnd(-0.7, 0.7), rnd(-0.4, 0.9), rnd(-0.7, 0.7), rnd(0.3, 0.6), rnd(0.08, 0.16));
      // through them: a white stroke, a spark
      if (i) { const W = s.ways[i], T0 = Math.max(s.F + GO + ((i * 4) % 11) * NEXT, there(s, i) + 0.06) + 0.04; if (!W.gone && t >= T0) { W.gone = true; line(W.D, W.T, 0.07, 0.24, 0.01); strike(s.mid.x, s.mid.y + rnd(-0.15, 0.2), s.mid.z, rnd(0, 3), 0); onThrough(s.by, s.mid); } }
    }
    A.steel.count = A.ink.count = n; A.steel.instanceMatrix.needsUpdate = A.ink.instanceMatrix.needsUpdate = A.hot.needsUpdate = true; drawTrails(s.R, t);
    // the first one is there
    if (was < s.F && t >= s.F) { strike(s.mid.x, s.mid.y, s.mid.z, 0.6, 1); slam(s.foot.x, s.foot.z, 0.5); onPin(s.by, s.foot.x, s.foot.z); }
    // the flash as it leaves his hand, and as it comes back into it
    { const back = t >= s.home - 0.02, k = mid((back ? t - s.home + 0.02 : t) / 0.24), at = back ? (s.now || s.h).p : s.h.p; s.flash.position.copy(at); s.flash.position.y -= drop(at.x, at.z); s.flash.scale.setScalar(0.2 + 0.45 * out3(k)); s.flash.material.rotation = 0.4 + t; s.flash.material.opacity = k < 1 ? (1 - k) * clearOf(s.flash.position) : 0; }
    if (was < s.home && t >= s.home && here) { show(p, true); const H = s.now; for (let i = 0; i < 12; i++) { const a = rnd(0, TAU), f = rnd(1, 3.4); spark(H.p.x, H.p.y, H.p.z, Math.cos(a) * f, rnd(-0.5, 2.4), Math.sin(a) * f, rnd(0.2, 0.4), rnd(0.06, 0.11)); } }
    if (was < s.burst && t >= s.burst) breakGround(s);
    if (s.cracks) broken(s, t);
    return t < s.last;
  }
  function end(s) { if (s.by.body) show(s.by, true); away(s.arms.steel, s.arms.ink, s.R.m, s.flash, s.ring0, s.cracks); }

  // ------------------------------------------------------------------ (release 154) the weight of his cuts
  // the arc the blade leaves: white steel with an ink edge, longer than the blade, drawn out to a point at both ends
  const MOST = 130, STAY = 0.19;
  function sweep() {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(MOST * 6), 3)); g.setAttribute('k', new THREE.BufferAttribute(new Float32Array(MOST * 6), 3)); g.setIndex(new THREE.BufferAttribute(new Uint16Array(MOST * 6), 1)); g.setDrawRange(0, 0);
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, vertexShader: 'attribute vec3 k; varying vec3 vK; void main() { vK = k; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }',
      fragmentShader: `varying vec3 vK;
        void main() {
          float a = 1.0 - vK.x, s = vK.y, thin = vK.z, lim = mix(0.1, 1.0, pow(a, 1.6)) * thin; if (s > lim || a <= 0.0) discard; float q = s / lim;
          float rim = (1.0 - smoothstep(0.025, 0.06, s)) * smoothstep(0.1, 0.5, thin), core = 1.0 - smoothstep(0.22, 0.5, q);
          vec3 c = mix(vec3(0.62, 0.72, 0.86), vec3(1.0), core); c = mix(c, vec3(0.10, 0.12, 0.17), rim);
          float o = mix(0.42 * (1.0 - q), 0.96, max(core, rim)) * smoothstep(0.0, 0.3, a) * smoothstep(0.0, 0.3, thin);
          gl_FragColor = vec4(c, o); if (o < 0.01) discard;
          #include <colorspace_fragment>
        }` }));
    m.frustumCulled = false; m.renderOrder = 12; scene.add(m); return m;
  }
  const sweeps = new Map(), wq = new THREE.Quaternion(), wp = new THREE.Vector3();
  function swing(p, dt) {
    let hit = p.hit, win = hit && ARC[hit.mv]; if (hit && hit.mv === 'attack_omni') { const n = OMNI.arc.findIndex((a) => hit.t >= a[0] && hit.t <= a[1]); if (n >= 0) { const t = hit.t; win = [...OMNI.arc[n], n === 5 ? 0.8 : 0.4]; hit = (hit.cuts || (hit.cuts = {}))[n] || (hit.cuts[n] = { mv: hit.mv, stay: 0.27 }); hit.t = t; } }
    const on = !!win && hit.t >= win[0] && hit.t <= win[1] && !(hit.t > win[4] && hit.t < win[5]); let x = sweeps.get(p); if (!x) { if (!on) return; x = { m: sweep(), m2: null, h: [], was: null, id: null }; sweeps.set(p, x); }
    const d = p.stop > 0 ? dt * 0.12 : dt; for (const o of x.h) o.t += d; while (x.h.length && x.h[0].t > x.h[0].stay) x.h.shift();
    let h = on ? hand(p) : null;
    if (h && x.id === hit && x.over) h = null;
    // only the cut itself: not the blade drawing back before it, nor settling after it
    if (h && !win[3] && x.id === hit && x.was && dt > 0) { w.set(0, LEN, 0).applyQuaternion(h.q).multiplyScalar(h.s).add(h.p); v.set(0, LEN, 0).applyQuaternion(x.was.q).multiplyScalar(x.was.s).add(x.was.p); w.sub(v); const fast = w.length() / dt; if (x.way && x.way.dot(w) < 0) { if (x.top < 14) { for (const o of x.h) if (o.id === hit) o.t = o.stay + 1; } else { x.over = true; h = null; } } if (x.top > 14 && !(p.stop > 0) && fast < x.top * 0.2) { x.over = true; h = null; } x.top = Math.max(x.top, fast); x.way = (x.way || new THREE.Vector3()).copy(w); }
    if (h) {
      const fresh = x.id !== hit || !x.was, was = fresh ? h : x.was, n = fresh ? 1 : 9, far = 1.1 + 0.25 * win[2]; if (x.id !== hit) { x.over = false; x.top = 0; x.way = null; } x.id = hit;
      for (let j = 1; j <= n; j++) { const k = j / n; wq.copy(was.q).slerp(h.q, k); wp.lerpVectors(was.p, h.p, k); x.h.push({ t: d * (1 - k), stay: hit.stay || STAY, id: hit, gap: fresh, a: new THREE.Vector3(0, LEN * far, 0).applyQuaternion(wq).multiplyScalar(h.s).add(wp), b: new THREE.Vector3(0, LEN * 0.3, 0).applyQuaternion(wq).multiplyScalar(h.s).add(wp) }); }
      while (x.h.length > MOST) x.h.shift(); x.was = h;
    } else x.was = null;
    x.free = h ? 0 : (x.free || 0) + d;
    // how far along its own cut each piece is: it starts from a point, and closes to one when the blade has left it
    for (let i = 0; i < x.h.length;) { let e = i + 1, l = 0; x.h[i].l = 0; while (e < x.h.length && !x.h[e].gap) { l += x.h[e].a.distanceTo(x.h[e - 1].a); x.h[e].l = l; e++; } const shut = e === x.h.length ? mid(x.free / 0.07) : 1; for (; i < e; i++) { const f = l > 0.3 ? x.h[i].l / l : 0; x.h[i].thin = soft(mid(f / 0.75)) * mid((l - 0.25) / 1.5) * (1 - shut * (1 - soft(mid((1 - f) / 0.4)))); } }
    if (!x.m2 && x.h.some((o) => o.stay > STAY)) { x.m2 = sweep(); x.m2.renderOrder = 11; }
    for (const m of x.m2 ? [x.m, x.m2] : [x.m]) arc(x, m, m === x.m2);
  }
  // the arc itself; echo: the second, thin one outside it, of his second skill
  function arc(x, mesh, echo) {
    const g = mesh.geometry, P = g.attributes.position, K = g.attributes.k, I = g.index; let c = 0;
    x.h.forEach((o, j) => { P.setXYZ(j * 2, o.a.x, o.a.y - drop(o.a.x, o.a.z), o.a.z); P.setXYZ(j * 2 + 1, o.b.x, o.b.y - drop(o.b.x, o.b.z), o.b.z); const k = mid(o.t / o.stay), th = echo ? 0.36 * o.thin : o.thin; if (echo) { v.copy(o.a).sub(o.b); w.copy(o.b).addScaledVector(v, 1.34); P.setXYZ(j * 2, w.x, w.y - drop(w.x, w.z), w.z); w.addScaledVector(v, -0.34); P.setXYZ(j * 2 + 1, w.x, w.y - drop(w.x, w.z), w.z); } K.setXYZ(j * 2, k, 0, th); K.setXYZ(j * 2 + 1, k, 1, th); if (j && !o.gap && !(echo && o.stay <= STAY)) { const i = j * 2; for (const y of [i - 2, i - 1, i, i - 1, i + 1, i]) I.array[c++] = y; } });
    g.setDrawRange(0, c); mesh.visible = c > 0; if (c) { P.needsUpdate = K.needsUpdate = I.needsUpdate = true; }
  }
  // one straight stroke through the air, from a to b, always turned to whoever looks
  function streak() { const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uOp: { value: 0 }, uBig: { value: 0 } }, vertexShader: VERT, fragmentShader: `varying vec2 vUv; uniform float uOp, uBig; void main() { float l = sin(3.14159 * vUv.x), y = abs(vUv.y - 0.5) * 2.0 / max(0.02, pow(l, 0.7)), o = 1.0 - smoothstep(0.75, 1.0, y); if (o * uOp < 0.01) discard; vec3 c = mix(vec3(1.0), mix(vec3(0.06, 0.07, 0.11), vec3(0.34, 0.40, 0.50), uBig), smoothstep(0.3, 0.62, y)); gl_FragColor = vec4(c, o * uOp);
    #include <colorspace_fragment>
    }` })); m.frustumCulled = false; m.renderOrder = 14; m.visible = false; scene.add(m); return m; }
  const lines = [], grounds = [], iai = new Map();
  function line(a, b, wide, life, big) { lines.push({ m: streak(), a: a.clone(), b: b.clone(), wide, life, big, t: 0 }); }
  function drawLine(o) {
    const k = mid(o.t / o.life), m = o.m; u.copy(o.b).sub(o.a); const l = u.length(); if (l < 0.01) return; u.divideScalar(l); v.copy(o.a).add(o.b).multiplyScalar(0.5); w.copy(camera.position).sub(v); sd.crossVectors(w, u).normalize(); w.crossVectors(u, sd).normalize(); M.makeBasis(u, sd, w); m.quaternion.setFromRotationMatrix(M); v.y -= drop(v.x, v.z); m.position.copy(v);
    m.visible = true; m.scale.set(l * (0.6 + 0.4 * out3(mid(o.t / 0.06))), o.wide * (1 - k) ** 1.5 + 0.004, 1); m.material.uniforms.uBig.value = o.big; m.material.uniforms.uOp.value = (1 - k * k) * (o.big ? 1 : mid((0.94 - Math.abs(w.copy(v).sub(camera.position).normalize().dot(u))) * 5)) * (0.4 + 0.6 * clearOf(v));
  }
  // where the blade meets somebody: one thin pale cut across them, and a few sparks off it
  const R3 = new THREE.Vector3(), U3 = new THREE.Vector3();
  function strike(x, y, z, turn, big) {
    if (!on) return; R3.set(1, 0, 0).applyQuaternion(camera.quaternion); U3.set(0, 1, 0).applyQuaternion(camera.quaternion); const c = Math.cos(turn), n = Math.sin(turn), half = 0.34 + 0.3 * big; R3.multiplyScalar(c * half).addScaledVector(U3, n * half);
    line(new THREE.Vector3(x, y, z).sub(R3), new THREE.Vector3(x, y, z).add(R3), 0.03 + 0.025 * big, 0.12 + 0.04 * big, 0);
    for (let i = 0; i < 5 + 8 * big; i++) { const a = rnd(0, TAU), m = rnd(-0.3, 1), f = rnd(1.6, 3.6 + 1.6 * big); spark(x, y, z, Math.cos(a) * f, m * f * 0.8, Math.sin(a) * f, rnd(0.14, 0.28), rnd(0.05, 0.1)); }
  }
  const EARTH = 0xffffff;
  // come down on the ground: cracks, a ring of dust, stones
  function slam(x, z, big) {
    if (!on) return; const g = land(x, z), s = { x, z, t: 0, big, turn: rnd(0, TAU), cracks: cloth('cracks', 6) }; s.cracks.material.color.set(EARTH); grounds.push(s);
    for (let i = 0; i < 14 * big; i++) { const a = (i / (14 * big)) * TAU + rnd(-0.15, 0.15), f = rnd(3, 5.5); puff(x + Math.cos(a) * 0.4, g + rnd(0.08, 0.25), z + Math.sin(a) * 0.4, Math.cos(a) * f, rnd(0.2, 1), Math.sin(a) * f, rnd(0.4, 0.7), rnd(0.2, 0.46) * big); }
    for (let i = 0; i < 8 * big; i++) { const a = rnd(0, TAU), f = rnd(0.8, 3); stone(x + Math.cos(a) * 0.4, g + 0.1, z + Math.sin(a) * 0.4, Math.cos(a) * f, rnd(2.2, 4.6), Math.sin(a) * f, rnd(0.02, 0.05) * big); }
    for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU + rnd(-0.3, 0.3), r = rnd(0.4, 0.65) * big, A = rnd(0.35, 0.6); stone(x + Math.cos(a) * r, g, z + Math.sin(a) * r, 0, 0, 0, rnd(0.05, 0.09) * big, [A * Math.sin(a), -A * Math.cos(a)]); }
  }
  function drawGround(s) {
    const r = out3(mid(s.t / 0.12)); spread(s.cracks, s.x, s.z, 2.1 * s.big * (0.4 + 0.6 * r), s.turn); s.cracks.material.opacity = 0.8 - 0.8 * mid((s.t - 0.9) / 0.5);
  }
  // the ground splits in a line away from him: a jagged crack, earth and stones thrown up as it runs
  const SPLIT = 26, RUN = 0.24, rifts = [];
  function fissure() {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(SPLIT * 9), 3)); g.setAttribute('k', new THREE.BufferAttribute(new Float32Array(SPLIT * 6), 2)); const I = []; for (let i = 0; i < SPLIT - 1; i++) for (let j = 0; j < 2; j++) { const a = i * 3 + j; I.push(a, a + 1, a + 3, a + 1, a + 4, a + 3); } g.setIndex(I);
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -8, polygonOffsetUnits: -30, uniforms: { uShow: { value: 0 }, uT: { value: 0 } }, vertexShader: 'attribute vec2 k; varying vec2 vK; void main() { vK = k; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }',
      fragmentShader: `varying vec2 vK; uniform float uShow, uT; void main() { if (vK.x > uShow) discard; float y = abs(vK.y), heat = clamp(1.25 - uT * 1.1 + 0.35 * smoothstep(uShow - 0.25, uShow, vK.x), 0.0, 1.0);
        vec3 hot = mix(vec3(0.045, 0.030, 0.020), vec3(0.16, 0.10, 0.06), 0.3 * heat);
        vec3 c = mix(hot, vec3(0.07, 0.025, 0.02), smoothstep(0.5, 0.62, y)); c = mix(c, vec3(0.16, 0.10, 0.06), smoothstep(0.74, 0.8, y)); float o = (1.0 - smoothstep(0.8, 1.0, y)) * 0.92 * (1.0 - smoothstep(1.0, 1.45, uT)); if (o < 0.01) discard; gl_FragColor = vec4(c, o);
        #include <colorspace_fragment>
      }` })); m.frustumCulled = false; m.renderOrder = 7; m.visible = false; scene.add(m); return m;
  }
  function rift(p, x, z, dx, dz, far) {
    if (!on) return; const m = fissure(), P = m.geometry.attributes.position, K = m.geometry.attributes.k, base = land(x, z), s = { m, t: 0, x, z, dx, dz, far, done: 0, p }; let off = 0; const f1 = rnd(0, TAU), f2 = rnd(0, TAU), w0 = 0.15 * Math.sin(f1) + 0.07 * Math.sin(f2);
    for (let i = 0; i < SPLIT; i++) { const j = i / (SPLIT - 1); off = i ? 0.15 * Math.sin(f1 + j * 6) + 0.07 * Math.sin(f2 + j * 15) - w0 * (1 - j) + rnd(-0.05, 0.05) : 0; const thick = 0.26 * (1 - j) ** 0.7 + 0.015, sides = [thick * rnd(0.55, 1.3), 0, thick * rnd(0.55, 1.3)]; for (let a = 0; a < 3; a++) { const sd2 = (a - 1) * sides[a] + off, px = x + dx * far * j - dz * sd2, pz = z + dz * far * j + dx * sd2, l = land(px, pz), n = i * 3 + a; P.setXYZ(n, px, (l > base + 0.4 ? base : l) + 0.11 - drop(px, pz), pz); K.setXY(n, j, a - 1); } }
    P.needsUpdate = K.needsUpdate = true; m.visible = true; rifts.push(s);
  }
  function drawRift(s) {
    const k = mid(s.t / RUN); s.m.material.uniforms.uShow.value = k * 1.02; s.m.material.uniforms.uT.value = s.t;
    while (s.done < 12 && k >= s.done / 12) {
      const j = (s.done + 0.5) / 12, x = s.x + s.dx * s.far * j, z = s.z + s.dz * s.far * j, g = land(x, z), small = 1 - 0.45 * j; s.done++;
      for (const side of [-1, 1]) { const w2 = side * rnd(0.22, 0.38) * small, px = x - s.dz * w2, pz = z + s.dx * w2, A = rnd(0.4, 0.7) * side; if (Math.random() < 0.4) stone(px, g, pz, 0, 0, 0, rnd(0.07, 0.15) * small, [A * s.dx, A * s.dz]); if (Math.random() < 0.6) stone(x, g + 0.1, z, -s.dz * side * rnd(0.8, 2.6), rnd(2.2, 4.8), s.dx * side * rnd(0.8, 2.6), rnd(0.025, 0.065)); puff(px, g + 0.12, pz, -s.dz * side * rnd(1, 2.4), rnd(0.4, 1.4), s.dx * side * rnd(1, 2.4), rnd(0.4, 0.7), rnd(0.2, 0.4) * small); }
      for (let i = 0; i < 2; i++) spark(x + rnd(-0.1, 0.1), g + 0.1, z + rnd(-0.1, 0.1), rnd(-0.8, 0.8), rnd(2.5, 5) * small, rnd(-0.8, 0.8), rnd(0.2, 0.36), rnd(0.06, 0.12));
      onRift(s.p, x, z, s);
    }
  }
  // waiting, his hand on the handle: one small glint there, when it is ready
  function poise(p) { const hit = p.hit; if (hit.glint || hit.t < READY) return; const h = hand(p); if (!h) return; hit.glint = true; at3(h, 0.12, v); R3.set(1, 0, 0).applyQuaternion(camera.quaternion); line(v.clone().addScaledVector(R3, -0.16), v.clone().addScaledVector(R3, 0.16), 0.022, 0.16, 0); line(v.clone().addScaledVector(Y, -0.12), v.clone().addScaledVector(Y, 0.12), 0.018, 0.16, 0); }
  // let go: a step in, one cut, done
  function heavy(p) {
    const hit = p.hit, t = hit.t, e = p.e, g = land(e.x, e.y); let x = iai.get(p); if (!x || x.hit !== hit) { x = { hit, n: 0 }; iai.set(p, x); }
    const y = (e.other ? e.z || 0 : e.up || 0), at = () => new THREE.Vector3(e.x, y + p.size * 0.5, e.y);
    if (!x.n && t >= HEAVY.go) { x.n = 1; x.from = at(); const c = Math.cos(e.face), s = Math.sin(e.face); for (let i = 0; i < 7; i++) puff(e.x + rnd(-0.15, 0.15), g + 0.08, e.y + rnd(-0.15, 0.15), -c * rnd(0.6, 2.2) + rnd(-0.5, 0.5), rnd(0.1, 0.5), -s * rnd(0.6, 2.2) + rnd(-0.5, 0.5), rnd(0.3, 0.5), rnd(0.14, 0.26)); }
    if (x.n === 1 && t >= HEAVY.stop) { x.n = 2; x.to = at(); u.set(Math.cos(e.face), 0, Math.sin(e.face)); if (x.to.distanceTo(x.from) > 5) x.from.copy(x.to); x.from.addScaledVector(u, -0.2); x.to.addScaledVector(u, 1.1); onPass(p, x.from, x.to); onCut(p, x.from, x.to); }
  }
  // his second skill. Where he is going to go, faint on the ground for everybody to see, from the moment he begins: a ring where he stands, and a way to the front, the right and the left, with
  // small points running along each the way he goes next; the one he is on is a little brighter, and those he is done with are gone
  const WAYS = [[1, 0], [0, 1], [0, -1]], LONG = 26, WIDE = 0.72;
  function paths(p) {
    const n = (LONG + 1) * 5 * 3 + 169, g = new THREE.BufferGeometry(), I = []; g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('k', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); const K = g.attributes.k, far = (p ? dash(p) : OMNI.far) + 0.9;
    for (let a = 0; a < 3; a++) for (let i = 0; i <= LONG; i++) for (let j = 0; j < 5; j++) { const o = (a * (LONG + 1) + i) * 5 + j; K.setXYZ(o, 0.62 + (far - 0.62) * (i / LONG), j / 2 - 1, a); if (i < LONG && j < 4) I.push(o, o + 1, o + 5, o + 1, o + 6, o + 5); }
    const at = (LONG + 1) * 15; for (let i = 0; i < 169; i++) { const x = i % 13, y = Math.floor(i / 13), o = at + i; K.setXYZ(o, (x / 12 - 0.5) * 1.3, (y / 12 - 0.5) * 1.3, 3); if (x < 12 && y < 12) I.push(o, o + 1, o + 13, o + 1, o + 14, o + 13); }
    g.setIndex(I); const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -20, uniforms: { uT: { value: 0 }, uShow: { value: 0 }, uOp: { value: 0 }, uArm: { value: new THREE.Vector3() }, uWay: { value: new THREE.Vector3(1, 1, 1) }, uFar: { value: far } }, vertexShader: 'attribute vec3 k; varying vec3 vK; void main() { vK = k; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }',
      fragmentShader: `varying vec3 vK; uniform float uT, uShow, uOp, uFar; uniform vec3 uArm, uWay;
        void main() {
          float o;
          if (vK.z > 2.5) { float r = length(vK.xy); o = 0.55 * smoothstep(0.035, 0.012, abs(r - 0.5)) + 0.10 * smoothstep(0.5, 0.0, r); o *= smoothstep(0.0, 0.3, uShow); }
          else {
            float on = vK.z < 0.5 ? uArm.x : vK.z < 1.5 ? uArm.y : uArm.z, way = vK.z < 0.5 ? uWay.x : vK.z < 1.5 ? uWay.y : uWay.z, e = abs(vK.y), l = vK.x, tip = clamp((uFar - l) / 0.55, 0.0, 1.0), lim = min(0.9, tip);
            float edge = smoothstep(0.055, 0.015, abs(e - lim)), wash = 0.13 * step(e, lim), c = fract((l + e * 0.42 * way) * 1.05 - uT * 1.5 * way), chev = smoothstep(0.0, 0.05, c) * (1.0 - smoothstep(0.12, 0.17, c)) * step(e, 0.5) * step(e, lim - 0.2);
            o = (0.5 * edge + wash + 0.55 * chev) * on * smoothstep(0.62, 1.0, l) * smoothstep(0.0, 0.12, uShow - (l - 0.5) / uFar);
          }
          o *= uOp; if (o < 0.01) discard; gl_FragColor = vec4(vec3(0.97, 0.985, 1.0), o);
          #include <colorspace_fragment>
        }` })); m.frustumCulled = false; m.renderOrder = 7; m.visible = false; scene.add(m); return m;
  }
  const crosses = [];
  function marked(p) {
    const m = paths(p), e = p.e, c = Math.cos(e.face), s = Math.sin(e.face), P = m.geometry.attributes.position, K = m.geometry.attributes.k, base = land(e.x, e.y);
    for (let i = 0; i < P.count; i++) { const k = K.getZ(i), l = K.getX(i), d = K.getY(i); let f = l, r = d; if (k < 2.5) { const w2 = WAYS[k]; f = w2[0] * l - w2[1] * d * WIDE; r = w2[1] * l + w2[0] * d * WIDE; } const x = e.x + f * c - r * s, z = e.y + f * s + r * c, h = land(x, z); P.setXYZ(i, x, (h > base + 0.4 ? base : h) + 0.07 - drop(x, z), z); }
    P.needsUpdate = true; m.visible = true; crosses.push({ m, p, hit: p.hit, t: 0, out: 0 });
  }
  function drawMarked(o, dt) {
    /* (cut down in the middle of it, his move stops where it was and never ends: the marks went on lying there until the battle was over, and into the lobby) */ o.still = o.hit.t === o.was ? (o.still || 0) + dt : 0; o.was = o.hit.t; const on = o.p.hit === o.hit && o.still < 0.3 && !!o.p.root.parent, u2 = o.m.material.uniforms; if (on) o.t = o.hit.t; else { o.t += dt; } if (!on || o.t > OMNI.cut[5]) o.out += dt; const t = o.t; u2.uT.value = t; u2.uShow.value = 1.25 * out3(mid(t / 0.3)); u2.uOp.value = 1 - soft(mid(o.out / 0.4));
    for (let a = 0; a < 3; a++) { const go = OMNI.go[a * 2] - 0.3, there = OMNI.cut[a * 2] + 0.14, back = OMNI.cut[a * 2 + 1]; u2.uArm.value.setComponent(a, t > back ? 0.55 * (1 - mid((t - back) / 0.3)) : 0.55 + 0.4 * soft(mid((t - go) / 0.2))); u2.uWay.value.setComponent(a, t > there ? -1 : 1); }
    return o.out < 0.4;
  }
  // what he leaves in the air as he goes: thin pale lines of speed behind him, and a faint smear of light, gone in a moment
  function smear() { const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uOp: { value: 0 }, uSeed: { value: 0 } }, vertexShader: VERT, fragmentShader: `varying vec2 vUv; uniform float uOp, uSeed; float h(float n) { return fract(sin(n * 91.7 + uSeed) * 4375.5); }
      void main() { float row = vUv.y * 22.0, i = floor(row), f = fract(row), n = mix(h(i), h(i + 1.0), f * f * (3.0 - 2.0 * f)), o = pow(vUv.x, 1.7) * smoothstep(1.0, 0.93, vUv.x) * pow(sin(3.14159 * vUv.y), 0.8) * (0.25 + 0.75 * n) * smoothstep(n * 0.55, n * 0.55 + 0.4, vUv.x) * uOp; if (o < 0.01) discard; gl_FragColor = vec4(mix(vec3(0.80, 0.88, 0.98), vec3(1.0), n), o);
      #include <colorspace_fragment>
      }` })); m.frustumCulled = false; m.renderOrder = 11; m.visible = false; scene.add(m); return m; }
  const trails = [];
  function dashTrail(p) {
    const e = p.e, l = []; for (let i = 0; i < 6; i++) l.push({ m: streak(), y: p.size * (0.16 + 0.135 * i + rnd(-0.03, 0.03)), s: (i % 2 ? 1 : -1) * rnd(0.1, 0.3), slow: rnd(0, 0.4), wide: rnd(0.014, 0.03) });
    const m = smear(); m.material.uniforms.uSeed.value = rnd(0, 40); trails.push({ p, l, m, t: 0, x: e.x, z: e.y, y: e.other ? e.z || 0 : e.up || 0, hx: e.x, hz: e.y, hy: 0 });
  }
  const tA = new THREE.Vector3(), tB = new THREE.Vector3();
  function between(m, a, b, wide) { u.copy(b).sub(a); const l = u.length(); if (l < 0.05) { m.visible = false; return 0; } u.divideScalar(l); v.copy(a).add(b).multiplyScalar(0.5); w.copy(camera.position).sub(v); sd.crossVectors(w, u).normalize(); w.crossVectors(u, sd).normalize(); M.makeBasis(u, sd, w); m.quaternion.setFromRotationMatrix(M); m.position.copy(v); m.scale.set(l, wide, 1); m.visible = true; return mid((0.97 - Math.abs(w.copy(v).sub(camera.position).normalize().dot(u))) * 4) * (0.25 + 0.75 * clearOf(v)); }
  function drawTrail(o, dt) {
    o.t += dt; const e = o.p.e, run = o.t < OMNI.dash + 0.02; if (run && o.p.body) { o.hx = e.x; o.hz = e.y; o.hy = e.other ? e.z || 0 : e.up || 0; }
    const dx = o.hx - o.x, dz = o.hz - o.z, far = Math.hypot(dx, dz); if (far > dash(o.p) + 2.1) return false; const ux = far ? dx / far : 0, uz = far ? dz / far : 0, gone = mid((o.t - OMNI.dash) / 0.26); if (gone >= 1) return false;
    const put2 = (to, k, y, s, back) => { const x = o.x + dx * k - uz * s - ux * back * k, z = o.z + dz * k + ux * s - uz * back * k; return to.set(x, o.y + (o.hy - o.y) * k + y - drop(x, z), z); };
    for (const q of o.l) { const tail = mid(q.slow * (far > 0.1 ? 1 : 0) + (1 - q.slow) * out3(gone)); const a = between(q.m, put2(tA, tail, q.y, q.s, 0.12), put2(tB, 1, q.y, q.s, 0.12), q.wide); q.m.material.uniforms.uBig.value = 1; q.m.material.uniforms.uOp.value = a * 0.7 * (1 - gone); }
    { const a = between(o.m, put2(tA, 0.7 * gone, o.p.size * 0.52, 0, 0), put2(tB, 1, o.p.size * 0.52, 0, 0), o.p.size * 0.86); o.m.material.uniforms.uOp.value = a * 0.42 * (1 - gone); }
    return true;
  }
  // six dashes, a cut at the end of each
  function omni(p) {
    const hit = p.hit, t = hit.t, e = p.e, g = land(e.x, e.y); let x = iai.get(p); if (!x || x.hit !== hit) { x = { hit, n: 0, c: 0 }; iai.set(p, x); if (t < 0.3) marked(p); }
    const y = (e.other ? e.z || 0 : e.up || 0), at = () => new THREE.Vector3(e.x, y + p.size * 0.5, e.y);
    if (x.n < 6 && t >= OMNI.go[x.n]) { x.n++; x.from = at(); dashTrail(p); const c = Math.cos(e.face), s = Math.sin(e.face); for (let i = 0; i < 6; i++) puff(e.x + rnd(-0.15, 0.15), g + 0.08, e.y + rnd(-0.15, 0.15), -c * rnd(0.6, 2) + rnd(-0.5, 0.5), rnd(0.1, 0.45), -s * rnd(0.6, 2) + rnd(-0.5, 0.5), rnd(0.28, 0.46), rnd(0.13, 0.24)); }
    if (x.c < x.n && t >= OMNI.cut[x.c]) { const to = at(); u.set(Math.cos(e.face), 0, Math.sin(e.face)); if (to.distanceTo(x.from) > dash(p) + 2.1) x.from.copy(to); to.addScaledVector(u, 1.1); onCross(p, x.from, to, x.c); x.c++; if (x.c === 6) for (let i = 0; i < 10; i++) { const a = (i / 10) * TAU, f = rnd(1.4, 2.6); puff(e.x + u.x * 0.7 + Math.cos(a) * 0.2, g + 0.08, e.y + u.z * 0.7 + Math.sin(a) * 0.2, Math.cos(a) * f, rnd(0.15, 0.5), Math.sin(a) * f, rnd(0.3, 0.5), rnd(0.14, 0.28)); } }
  }
  function weigh(mine, dt) {
    for (const p of mine) {
      const hit = p.body && p.hit; if (p.body) swing(p, dt); if (!hit) continue;
      if (hit.mv === 'attack_heavy') heavy(p); else if (hit.mv === 'attack_omni') omni(p); else if (hit.mv === 'attack_poise') poise(p);
      if (hit.mv === 'attack_cut4' && !hit.lance && hit.t >= 0.2) { const h = hand(p); hit.lance = true; if (h) { at3(h, 0.1, v); at3(h, 2.1, w); line(pa.copy(v), pb.copy(w), 0.12, 0.16, 0.01); } }
      if (hit.mv === 'attack_cut5' && !hit.slam && hit.t >= 0.29) { hit.slam = true; const h = hand(p); if (h) { at3(h, 0.9, v); slam(v.x, v.z, 0.55); } }
      if (hit.mv === 'attack_leap2' && !hit.slam && hit.t > 0.3 && p.e.move !== 'jump') { hit.slam = true; const c = Math.cos(p.e.face), n = Math.sin(p.e.face), x = p.e.x + c * 0.8, z = p.e.y + n * 0.8; slam(x, z, 1.25); rift(p, x + c * 0.3, z + n * 0.3, c, n, 4); onSlam(p, x, z, hit.mv); }
      if (hit.mv === 'attack_leap1' && !hit.slam && hit.t > 0.2 && p.e.move !== 'jump') { hit.slam = true; const x = p.e.x + Math.cos(p.e.face) * 0.75, z = p.e.y + Math.sin(p.e.face) * 0.75; slam(x, z, 1); onSlam(p, x, z, hit.mv); }
    }
    for (const [p, x] of sweeps) if (!mine.includes(p)) { away(x.m, x.m2); sweeps.delete(p); }
    for (let i = crosses.length - 1; i >= 0; i--) if (!drawMarked(crosses[i], dt)) { away(crosses[i].m); crosses.splice(i, 1); }
    for (let i = trails.length - 1; i >= 0; i--) if (!drawTrail(trails[i], dt)) { away(trails[i].m, ...trails[i].l.map((q) => q.m)); trails.splice(i, 1); }
    for (const [p, x] of iai) if (!mine.includes(p) || p.hit !== x.hit) iai.delete(p);
    for (const [list, draw, life, end] of [[lines, drawLine, (o) => o.life, (o) => away(o.m)], [grounds, drawGround, () => 1.45, (o) => away(o.cracks)], [rifts, drawRift, () => 1.45, (o) => away(o.m)]]) for (let i = list.length - 1; i >= 0; i--) { const o = list[i]; o.t += dt; if (o.t >= life(o)) { end(o); list.splice(i, 1); } else draw(o); }
  }
  function update(people, dt) {
    const mine = people.filter((p) => p.c.id === WHO && p.acts && p.acts[MOVE]); if (mine.length) start(); if (!on) return;
    right.set(1, 0, 0).applyQuaternion(camera.quaternion); camera.updateMatrixWorld();
    for (const p of mine) {
      const t = p.body && p.hit && p.hit.mv === MOVE ? p.hit.t : -1, c = charges.get(p); if (casts.some((s) => s.by === p && s.t < s.home)) continue;
      if (t >= 0 && t < SEND) charge(p, t, dt); else if (c && t >= SEND) cast(p, c);
    }
    for (const [p, c] of charges) if (!(p.hit && p.hit.mv === MOVE && people.includes(p))) { c.k -= dt * 5; c.fire.material.opacity *= Math.max(0, c.k); c.star.material.opacity = 0; c.ring.material.uniforms.uGone.value = 1 - Math.max(0, c.k); c.arms.steel.count = c.arms.ink.count = 0; if (c.k <= 0) { away(c.fire, c.ring, c.star, c.arms.steel, c.arms.ink); charges.delete(p); } }
    for (let i = casts.length - 1; i >= 0; i--) if (!step(casts[i], dt)) { end(casts[i]); casts.splice(i, 1); }
    weigh(mine, dt); bits(dt);
  }
  // how fast his move runs: it waits for the swords to get there
  function pace(p, t) { if (t < WAIT[0] || t >= WAIT[1]) return 1; const s = casts.find((c) => c.by === p && c.t < c.home); return s ? Math.min(1, (WAIT[1] - WAIT[0]) / Math.max(0.05, s.F + 0.25 - (WAIT[0] - SEND))) : 1; }
  return { update, strike, pace, count: () => ({ more: sweeps.size + crosses.length + trails.length + iai.size + lines.length + grounds.length + rifts.length, kept: kept.length, charges: charges.size, casts: casts.length, swords: casts.reduce((n, s) => n + s.arms.steel.count, 0), t: casts.length ? casts[casts.length - 1].t : -1 }) };
}
