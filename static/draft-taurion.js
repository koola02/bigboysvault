// Taurion alone (release 180, the owner, 12 Dec 2026: "proceed with polishing the motions movement effects"): what his moves leave in the world, and what his body does on top of
// them. Flat, short, gold: a thick sweep behind the axe along the very way it went, dust and broken ground where it comes down, a flash where it meets somebody, dust when he lands
// or pulls up hard; for the sun, gold gathering into his hand, fire shed on its way, rays where it bursts. His own: nothing here is the samurai's.
// Each client does this for every Taurion it sees, off his bones and his move, so the others see it too. Everything is made once and used again; what nobody needs is not drawn.
const WHO = 'taurion';
// when the axe is really going by, seconds into each move (the moves: GPTcode/3d/out/taurion/anim3/moves.py); `butt`: it is the other end that strikes
const SWEEP = { attack_cut1: [[0.42, 0.62]], attack_cut2: [[0.3, 0.44]], attack_cut3: [[0.33, 0.54]], attack_cut4: [[0.33, 0.66]], attack_cut5: [[0.5, 0.63]], attack_dash1: [[0.23, 0.42]], attack_dash2: [[0.23, 0.42]], attack_dash3: [[0.35, 0.47]], attack_leap1: [[0.44, 0.555]], attack_leap2: [[0.08, 0.36], [0.54, 0.655]], attack_heavy: [[0.35, 0.49]] }, BUTT = { attack_cut2: 1 };
// when it hits the ground, and how hard (1: the hardest; 0: only a little dust); `air`: not before he is down himself
const SLAM = { attack_cut5: { at: 0.61, big: 0.95 }, attack_heavy: { at: 0.46, big: 1.1 }, attack_leap1: { at: 0.525, big: 1.05, air: 1 }, attack_leap2: { at: 0.625, big: 1.25, air: 1 }, attack_cut1: { at: 0.55, big: 0 }, attack_dash3: { at: 0.445, big: 0.6 } };

export function createTaurion({ THREE, scene, camera, land, drop, warm = () => {} }) {
  const TAU = Math.PI * 2, rnd = (a, b) => a + Math.random() * (b - a), mid = (x) => Math.min(1, Math.max(0, x)), soft = (k) => k * k * (3 - 2 * k), out3 = (k) => 1 - (1 - k) ** 3;
  const GOLD = new THREE.Color(0xffc23a), HOT = new THREE.Color(0xfff4c8), AMBER = new THREE.Color(0xf08a1c), CREAM = new THREE.Color(0xf0e4c6), EARTH = new THREE.Color(0x4a3522);
  const v = new THREE.Vector3(), w = new THREE.Vector3(), q = new THREE.Quaternion(), q2 = new THREE.Quaternion(), q3 = new THREE.Quaternion(), M = new THREE.Matrix4(), S = new THREE.Vector3(), C = new THREE.Color(), UP = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1);
  const floor = (x, z) => land(x, z) - drop(x, z);
  // ---------------------------------------------------------------- small things, many at once: one picture each, cut out hard at the edge
  const draw = (n, f) => { const c = document.createElement('canvas'); c.width = c.height = n; f(c.getContext('2d'), n); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; };
  const puffPic = draw(128, (x) => {
    const blob = (d, col) => { x.fillStyle = col; for (const [a, b, r] of [[64, 60, 34], [36, 72, 24], [92, 72, 24], [50, 44, 22], [80, 46, 20]]) { x.beginPath(); x.arc(a, b + d, r, 0, TAU); x.fill(); } };
    blob(8, '#cfc3a4'); x.save(); x.globalCompositeOperation = 'source-atop'; blob(-4, '#ffffff'); x.restore();
  });
  const starPic = draw(128, (x) => {
    const star = (R, r, col) => { x.fillStyle = col; x.beginPath(); for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU, l = i % 2 ? r : i % 4 ? R * 0.55 : R; x.lineTo(64 + Math.cos(a) * l, 64 + Math.sin(a) * l); } x.fill(); };
    star(62, 15, '#f7a21b'); star(50, 12, '#ffd65c'); star(34, 11, '#fffbe6');
  });
  const chipPic = draw(32, (x) => { x.fillStyle = '#fff'; x.beginPath(); x.moveTo(16, 0); x.lineTo(22, 16); x.lineTo(16, 32); x.lineTo(10, 16); x.fill(); });
  const many = (map, most, order, over) => {
    const m = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map, alphaTest: 0.5, transparent: !!over, depthTest: !over, depthWrite: !over, side: THREE.DoubleSide }), most);
    m.setColorAt(0, CREAM); m.count = 0; m.visible = false; m.frustumCulled = false; m.renderOrder = order; scene.add(m); return { m, most, list: [] };
  };
  const puffs = many(puffPic, 72, 4), stars = many(starPic, 10, 12), chips = many(chipPic, 90, 12);
  const put = (f, o) => { if (f.list.length >= f.most) f.list.shift(); o.t = 0; f.list.push(o); };
  const puff = (x, y, z, vx, vy, vz, life, size, col = CREAM, rise = 0) => put(puffs, { x, y, z, vx, vy, vz, life, size, col, rise, a: rnd(0, TAU) });
  const chip = (x, y, z, vx, vy, vz, life, size, col = GOLD, more = null) => put(chips, { x, y, z, vx, vy, vz, life, size, col, ...more });
  const star = (x, y, z, size, life = 0.13) => put(stars, { x, y, z, size, life, a: rnd(0, TAU) });
  function ring(x, z, n, from, speed, size, life) {
    const g = floor(x, z); for (let i = 0; i < n; i++) { const a = (i / n) * TAU + rnd(-0.2, 0.2), f = speed * rnd(0.75, 1.15); puff(x + Math.cos(a) * from, g + size * 0.35, z + Math.sin(a) * from, Math.cos(a) * f, rnd(0.3, 0.9), Math.sin(a) * f, life * rnd(0.8, 1.15), size * rnd(0.75, 1.2)); }
  }
  function little(dt) {
    for (const f of [puffs, stars, chips]) if (f.list.length) f.list = f.list.filter((o) => (o.t += dt) < o.life);
    puffs.list.forEach((o, i) => {
      const k = o.t / o.life, d = Math.exp(-3.6 * dt); o.vx *= d; o.vz *= d; o.vy = o.vy * d + o.rise * dt; o.x += o.vx * dt; o.y += o.vy * dt; o.z += o.vz * dt; q2.setFromAxisAngle(Z, o.a + o.t * 0.8); q.copy(camera.quaternion).multiply(q2);
      const s = o.size * (0.4 + 0.6 * out3(mid(k * 4))) * (1 - soft(mid((k - 0.35) / 0.65))); M.compose(v.set(o.x, o.y, o.z), q, S.setScalar(Math.max(0.001, s))); puffs.m.setMatrixAt(i, M); puffs.m.setColorAt(i, o.col);
    });
    stars.list.forEach((o, i) => { const k = o.t / o.life; q2.setFromAxisAngle(Z, o.a); q.copy(camera.quaternion).multiply(q2); M.compose(v.set(o.x, o.y, o.z), q, S.setScalar(o.size * (k < 0.3 ? 0.5 + k / 0.6 : 1 - 0.85 * ((k - 0.3) / 0.7)))); stars.m.setMatrixAt(i, M); stars.m.setColorAt(i, C.set(0xffffff)); });
    chips.list.forEach((o, i) => {
      const k = o.t / o.life;
      if (o.to) { const e = k * k; w.set(o.to.x + o.x * (1 - e), o.to.y + o.y * (1 - e), o.to.z + o.z * (1 - e)); v.copy(o.to).sub(w); } else { o.vy -= 9 * dt; o.x += o.vx * dt; o.y += o.vy * dt; o.z += o.vz * dt; w.set(o.x, o.y, o.z); v.set(o.vx, o.vy, o.vz); }
      v.transformDirection(camera.matrixWorldInverse); q2.setFromAxisAngle(Z, Math.atan2(v.y, v.x) - Math.PI / 2); q.copy(camera.quaternion).multiply(q2); const s = Math.max(0.001, o.size * Math.min(1, (1 - k) * 3) * Math.min(1, k * 8)); M.compose(w, q, S.set(s, s * 1.9, s)); chips.m.setMatrixAt(i, M); chips.m.setColorAt(i, o.col);
    });
    for (const f of [puffs, stars, chips]) { const n = f.list.length; f.m.count = n; f.m.visible = n > 0; if (n) { f.m.instanceMatrix.needsUpdate = true; f.m.instanceColor.needsUpdate = true; } }
  }
  // ---------------------------------------------------------------- the sweep: a band of gold through every place the axe has just been, thick and white-hot at its head, gone behind it at once
  const LONG = 56, LIFE = 0.15;
  function band() {
    const g = new THREE.BufferGeometry(), n = LONG * 2; g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('k', new THREE.BufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage));
    const ix = []; for (let i = 0; i < LONG - 1; i++) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); g.setIndex(ix);
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide,
      vertexShader: 'attribute vec3 k; varying vec3 vK; void main() { vK = k; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      // k: across it (0 the inner edge, 1 the axe's point), how old (0 new, 1 gone), along it (0 its tail, 1 its head)
      fragmentShader: `varying vec3 vK; void main() {
        float thick = (0.12 + 0.88 * smoothstep(0.0, 0.8, vK.z)) * (1.0 - vK.y * vK.y), e = vK.x - (1.0 - thick), w = fwidth(vK.x) * 1.2 + 0.0001; float a = smoothstep(0.0, w, e); if (a < 0.01 || thick < 0.02) discard;
        float r = e / max(thick, 0.001); vec3 c = r > 0.74 ? vec3(1.0, 0.975, 0.84) : r > 0.3 ? vec3(1.0, 0.78, 0.24) : vec3(0.93, 0.5, 0.08);
        gl_FragColor = vec4(c, a * 0.95);
      }` }));
    m.frustumCulled = false; m.renderOrder = 11; m.visible = false; m.userData = { list: [], who: null, hit: null, span: -1 }; scene.add(m); return m;
  }
  const bands = [band(), band(), band(), band()];
  const axeOf = (p) => {
    if (p.axe !== undefined) return p.axe; let sw = null; if (p.body) p.body.traverse((o) => { if (o.isSkinnedMesh && /Taurion[ _]axe/.test(o.name)) sw = o; });
    const i = sw ? sw.skeleton.bones.findIndex((b) => b.name === 'sword') : -1; if (i < 0) return (p.axe = null);
    const at = sw.geometry.attributes.position, tip = new THREE.Vector3(), butt = new THREE.Vector3(), step = Math.max(1, Math.floor(at.count / 1500)); let far = -1, fb = -1; const get = (k) => v.fromBufferAttribute(at, k).applyMatrix4(sw.bindMatrix).applyMatrix4(sw.skeleton.boneInverses[i]);
    for (let k = 0; k < at.count; k += step) { get(k); if (v.lengthSq() > far) { far = v.lengthSq(); tip.copy(v); } }
    for (let k = 0; k < at.count; k += step) { get(k); if (v.distanceToSquared(tip) > fb) { fb = v.distanceToSquared(tip); butt.copy(v); } }
    return (p.axe = { bone: sw.skeleton.bones[i], tip, butt, p: new THREE.Vector3(), q: new THREE.Quaternion(), fresh: false });
  };
  const A = new THREE.Vector3(), B = new THREE.Vector3(), pq = new THREE.Quaternion(), pp = new THREE.Vector3(), ps = new THREE.Vector3();
  function sweep(p, dt) {
    const x = axeOf(p); if (!x) return; const h = p.hit, spans = h && SWEEP[h.mv]; let n = -1; if (spans) spans.forEach(([a, b], i) => { if (h.t >= a && h.t <= b + 0.02) n = i; });
    if (n < 0) { x.fresh = false; return; }
    x.bone.updateWorldMatrix(true, false); x.bone.matrixWorld.decompose(pp, pq, ps);
    let m = bands.find((b) => b.userData.who === p && b.userData.hit === h && b.userData.span === n);
    if (!m) { m = bands.find((b) => !b.userData.list.length) || bands.reduce((a, b) => (b.userData.list.length < a.userData.list.length ? b : a)); m.userData.list = []; m.userData.ex = null; m.userData.who = p; m.userData.hit = h; m.userData.span = n; }
    // it goes along with him, so that a blow made running doesn't leave it hanging behind his back
    { const u = m.userData, e = p.e; if (u.ex != null && u.list.length) { const ax = (e.x - u.ex) * 0.8, az = (e.y - u.ey) * 0.8; if (Math.abs(ax) + Math.abs(az) < 2) for (const s of u.list) { s.o.x += ax; s.o.z += az; s.i.x += ax; s.i.z += az; } } u.ex = e.x; u.ey = e.y; }
    if (!x.fresh || x.p.distanceTo(pp) > 4) { x.p.copy(pp); x.q.copy(pq); x.fresh = true; return; }
    // between one picture and the next the axe turns as one piece: the places in between too, so that the band is round however few pictures there are
    const turn = x.q.angleTo(pq);
    if (turn > 0.012 || x.p.distanceTo(pp) > 0.04) {
      const N = Math.min(14, Math.max(1, Math.ceil(turn / 0.11))), l = m.userData.list, butt = BUTT[h.mv], o = butt ? x.butt : x.tip; A.copy(x.butt).lerp(x.tip, butt ? 0.34 : 0.55);
      for (let i = 1; i <= N; i++) { const k = i / N; q.copy(x.q).slerp(pq, k); w.copy(x.p).lerp(pp, k); l.push({ t: dt * (1 - k), o: new THREE.Vector3().copy(o).multiply(ps).applyQuaternion(q).add(w), i: new THREE.Vector3().copy(A).multiply(ps).applyQuaternion(q).add(w) }); }
      while (l.length > LONG) l.shift();
    }
    x.p.copy(pp); x.q.copy(pq);
  }
  function bandsOn(dt) {
    for (const m of bands) {
      const u = m.userData; if (!u.list.length) { m.visible = false; continue; }
      for (const s of u.list) s.t += dt; u.list = u.list.filter((s) => s.t < LIFE); const n = u.list.length; m.visible = n > 1; if (n < 2) { if (!n) { u.who = u.hit = null; } continue; }
      // the band runs smooth through the places there really were (its head stays on the axe)
      for (let r = 0; r < 5; r++) for (let i = 1; i < n - 1; i++) { const a = u.list[i - 1], b = u.list[i], c = u.list[i + 1]; b.o.multiplyScalar(0.5).addScaledVector(a.o, 0.25).addScaledVector(c.o, 0.25); b.i.multiplyScalar(0.5).addScaledVector(a.i, 0.25).addScaledVector(c.i, 0.25); }
      const P = m.geometry.attributes.position, K = m.geometry.attributes.k; u.list.forEach((s, i) => { const al = i / (n - 1), old = s.t / LIFE; P.setXYZ(i * 2, s.i.x, s.i.y, s.i.z); P.setXYZ(i * 2 + 1, s.o.x, s.o.y, s.o.z); K.setXYZ(i * 2, 0, old, al); K.setXYZ(i * 2 + 1, 1, old, al); });
      P.needsUpdate = K.needsUpdate = true; m.geometry.setDrawRange(0, (n - 1) * 6);
    }
  }
  // ---------------------------------------------------------------- broken ground: jagged cracks out from where it came down, gold hot for a moment, then dark earth, then gone
  function crackGeo(arms) {
    const pos = [], tri = (a, b, c) => { for (const o of [a, b, c]) pos.push(o[0], 0, o[1]); };
    for (let i = 0; i < arms; i++) {
      const a = (i / arms) * TAU + rnd(-0.22, 0.22), L = rnd(0.62, 1), N = 4; let x = Math.cos(a) * 0.1, z = Math.sin(a) * 0.1, wd = rnd(0.07, 0.11);
      for (let k = 0; k < N; k++) {
        const b = a + rnd(-0.55, 0.55), l = (L / N) * rnd(0.8, 1.15), nx = x + Math.cos(b) * l, nz = z + Math.sin(b) * l, w2 = k === N - 1 ? 0 : wd * 0.66, px = -Math.sin(b), pz = Math.cos(b); tri([x + px * wd, z + pz * wd], [x - px * wd, z - pz * wd], [nx + px * w2, nz + pz * w2]);
        if (w2) { tri([x - px * wd, z - pz * wd], [nx - px * w2, nz - pz * w2], [nx + px * w2, nz + pz * w2]); if (k === 1) { const t = b + (Math.random() < 0.5 ? 0.9 : -0.9), bl = L * 0.3; tri([nx + px * w2, nz + pz * w2], [nx - px * w2, nz - pz * w2], [nx + Math.cos(t) * bl, nz + Math.sin(t) * bl]); } }
        x = nx; z = nz; wd = w2;
      }
    }
    const n = 9, rim = Array.from({ length: n }, (_, i) => { const a = (i / n) * TAU, r = rnd(0.13, 0.24); return [Math.cos(a) * r, Math.sin(a) * r]; }); for (let i = 0; i < n; i++) tri([0, 0], rim[i], rim[(i + 1) % n]);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3)); g.userData = { flat: pos.slice() }; return g;
  }
  const cracks = Array.from({ length: 4 }, (_, i) => {
    const m = new THREE.Mesh(crackGeo(7 + (i % 3)), new THREE.MeshBasicMaterial({ color: GOLD.clone(), side: THREE.DoubleSide, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -20 }));
    m.frustumCulled = false; m.visible = false; m.renderOrder = 6; m.userData = { t: 9, long: 1 }; scene.add(m); return m;
  });
  function crack(x, z, wide, long = 1.5) {
    const m = cracks.reduce((a, b) => (b.userData.t > a.userData.t ? b : a)), f = m.geometry.userData.flat, P = m.geometry.attributes.position, turn = rnd(0, TAU), c = Math.cos(turn) * wide, s = Math.sin(turn) * wide, base = land(x, z);
    for (let i = 0; i < P.count; i++) { const a = f[i * 3], b = f[i * 3 + 2], px = x + a * c - b * s, pz = z + a * s + b * c, l = land(px, pz); P.setXYZ(i, px, (Math.abs(l - base) > 0.4 ? base : l) + 0.05 - drop(px, pz), pz); }
    P.needsUpdate = true; m.userData = { t: 0, long }; m.visible = true;
  }
  // a flat hard-edged ring that runs out along the ground and thins to nothing
  const ringGeo = new THREE.PlaneGeometry(2, 2); ringGeo.rotateX(-Math.PI / 2);
  const rings = Array.from({ length: 3 }, () => {
    const m = new THREE.Mesh(ringGeo, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -8, polygonOffsetUnits: -30, uniforms: { uK: { value: 0 } },
      vertexShader: 'varying vec2 vU; void main() { vU = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `varying vec2 vU; uniform float uK; void main() { float r = length(vU), a = atan(vU.y, vU.x), jag = 0.02 * sin(a * 23.0) + 0.015 * sin(a * 41.0 + 2.0), o = 0.96 + jag, thick = 0.34 * (1.0 - uK) * (1.0 - uK); if (r > o || r < o - thick || thick < 0.004) discard; gl_FragColor = vec4(r > o - thick * 0.4 ? vec3(1.0, 0.97, 0.82) : vec3(1.0, 0.75, 0.2), 0.92); }` }));
    m.frustumCulled = false; m.visible = false; m.renderOrder = 7; m.userData = { t: 9, long: 1, wide: 1 }; scene.add(m); return m;
  });
  function wave(x, z, wide, long, wait = 0) { const m = rings.reduce((a, b) => (b.userData.t / b.userData.long > a.userData.t / a.userData.long ? b : a)); m.position.set(x, floor(x, z) + 0.07, z); m.userData = { t: -wait, long, wide }; m.visible = wait <= 0; m.userData.on = true; }
  // the sun's rays where it bursts: gold spikes standing out all round, gone in half a second
  const rays = (() => {
    const pos = [], n = 18; for (let i = 0; i < n; i++) { const a = (i / n) * TAU, up = i % 2 ? 0.55 : 0.16, l = i % 3 ? 0.86 : 1.08, c = Math.cos(a), s = Math.sin(a), b = 0.05; pos.push(-s * b + c * 0.2, 0.03, c * b + s * 0.2, s * b + c * 0.2, 0.03, -c * b + s * 0.2, c * l, up * l, s * l); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3)); const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: 0xffe08a, side: THREE.DoubleSide, transparent: true, depthWrite: false })); m.frustumCulled = false; m.visible = false; m.renderOrder = 16; m.userData = { t: 9, wide: 1 }; scene.add(m); return m;
  })();
  function ground(dt) {
    for (const m of cracks) if (m.visible) { const u = m.userData, k = (u.t += dt) / u.long; if (k >= 1) { m.visible = false; u.t = 99; continue; } m.material.color.copy(HOT).lerp(GOLD, mid(u.t / 0.08)).lerp(EARTH, soft(mid((u.t - 0.12) / 0.3))); m.material.opacity = 1 - soft(mid((k - 0.6) / 0.4)); }
    for (const m of rings) if (m.userData.on) { const u = m.userData, k = (u.t += dt) / u.long; if (k >= 1) { m.visible = u.on = false; u.t = 99; continue; } m.visible = k >= 0; if (k < 0) continue; m.scale.setScalar(u.wide * out3(k)); m.material.uniforms.uK.value = k; }
    if (rays.visible) { const u = rays.userData, k = (u.t += dt) / 0.55; if (k >= 1) rays.visible = false; else { const s = u.wide * out3(mid(k * 2.4)); rays.scale.set(s, s * (1 - 0.6 * soft(mid((k - 0.4) / 0.6))), s); rays.rotation.y += dt * 0.25; rays.material.opacity = k < 0.55 ? 1 : 1 - (k - 0.55) / 0.45; } }
  }
  // ---------------------------------------------------------------- what happens
  // where the axe meets somebody
  function hit(at, big = 0.3) {
    star(at.x, at.y, at.z, 0.95 + 0.85 * big, 0.12 + 0.05 * big); const n = 4 + Math.round(6 * big);
    for (let i = 0; i < n; i++) { const a = rnd(0, TAU), f = rnd(1.8, 3.4 + 2 * big); chip(at.x, at.y, at.z, Math.cos(a) * f, rnd(0.6, 3.2), Math.sin(a) * f, rnd(0.18, 0.32), rnd(0.07, 0.12), i % 3 ? GOLD : HOT); }
  }
  // where it comes down on the ground
  function slam(x, z, big, turn) {
    const g = floor(x, z);
    if (big <= 0) { for (let i = 0; i < 5; i++) { const a = turn + rnd(-1, 1), f = rnd(1, 2.4); puff(x, g + 0.1, z, Math.cos(a) * f, rnd(0.3, 0.8), Math.sin(a) * f, rnd(0.25, 0.38), rnd(0.2, 0.34)); } return; }
    crack(x, z, 1.5 * big, 1.3 + 0.4 * big); wave(x, z, 2.1 * big, 0.3); ring(x, z, Math.round(11 * big), 0.5 * big, 4.6 * big, 0.5 * big, 0.5);
    for (let i = 0; i < 10 * big; i++) { const a = rnd(0, TAU), f = rnd(0.6, 2.2); chip(x + Math.cos(a) * 0.3, g + 0.05, z + Math.sin(a) * 0.3, Math.cos(a) * f, rnd(2.6, 4.6), Math.sin(a) * f, rnd(0.4, 0.62), rnd(0.08, 0.15), i % 2 ? EARTH : GOLD); }
  }
  // ---------------------------------------------------------------- the sun's: gold drawn into his palm as it grows, fire it sheds on its way, and the burst
  const suns = new WeakMap();
  function gather(p, at, k, dt) {
    let s = suns.get(p); if (!s) { s = { acc: 0, at: new THREE.Vector3() }; suns.set(p, s); } s.at.copy(at); s.acc += dt * (26 + 34 * (1 - Math.abs(k * 2 - 1)));
    while (s.acc >= 1) { s.acc -= 1; const a = rnd(0, TAU), r = p.size * rnd(0.7, 1.25); chip(Math.cos(a) * r, p.size * rnd(-0.6, 0.5), Math.sin(a) * r, 0, 0, 0, rnd(0.3, 0.5), p.size * rnd(0.06, 0.11), Math.random() < 0.4 ? HOT : GOLD, { to: s.at }); }
  }
  function fly(s, at, size, dt) { if (s.dx == null) { const l = s.far || 1; s.dx = (s.to.x - s.from.x) / l; s.dz = (s.to.z - s.from.z) / l; } s.shed = (s.shed || 0) + dt * 34; while (s.shed >= 1) { s.shed -= 1; puff(at.x - s.dx * size * 1.1 + rnd(-0.5, 0.5) * size, at.y + rnd(-0.5, 0.5) * size, at.z - s.dz * size * 1.1 + rnd(-0.5, 0.5) * size, 0, 0.3, 0, rnd(0.22, 0.4), size * rnd(0.5, 0.85), Math.random() < 0.5 ? AMBER : GOLD, 0.8); } }
  function sunburst(x, z, wide) {
    const g = floor(x, z); crack(x, z, wide * 0.5, 2); wave(x, z, wide * 1.02, 0.5); wave(x, z, wide * 0.62, 0.4, 0.11); rays.position.set(x, g, z); rays.userData = { t: 0, wide: wide * 0.8 }; rays.visible = true; ring(x, z, 20, wide * 0.5, wide * 1.3, 0.85, 0.6);
    for (let i = 0; i < 26; i++) { const a = rnd(0, TAU), f = rnd(1.5, wide * 0.9); chip(x, g + 0.4, z, Math.cos(a) * f, rnd(3, 7), Math.sin(a) * f, rnd(0.5, 0.9), rnd(0.12, 0.24), i % 2 ? GOLD : HOT); }
  }
  // ---------------------------------------------------------------- his body, on top of his moves: he leans into a start, a stop and a turn, the arm with the axe swings wide of it, and a blow that lands on him shows
  const states = new WeakMap(), of = (p) => { let s = states.get(p); if (!s) { s = { x: p.e.x, y: p.e.y, v: 0, vs: 0, yaw: p.yaw || 0, dy: 0, lean: 0, bank: 0, hurt: 9, side: 1, move: 'stand', foot: 0, hit: null, done: 0, met: null, undo: [] }; states.set(p, s); } return s; };
  const BONES = ['spine', 'chest', 'head', 'uarm_R'];
  function before(p) { const s = states.get(p); if (!s || !s.undo.length) return; for (let i = s.undo.length - 1; i >= 0; i--) s.undo[i][0].quaternion.copy(s.undo[i][1]); s.undo.length = 0; }
  // a turn of one bone about a direction of the world
  const lean = (s, b, axis, a) => { if (!b || Math.abs(a) < 1e-4) return; s.undo.push([b, b.quaternion.clone()]); b.parent.getWorldQuaternion(q); q2.setFromAxisAngle(axis, a); q3.copy(q).invert().multiply(q2).multiply(q); b.quaternion.premultiply(q3); };
  const L = new THREE.Vector3(), F = new THREE.Vector3();
  function after(p, dt) {
    if (!p.model || !p.body || dt <= 0) return; const s = of(p), e = p.e, d = Math.hypot(e.x - s.x, e.y - s.y), jumped = d > 3;
    s.v += ((jumped ? 0 : d / dt) - s.v) * (1 - Math.exp(-dt * 24)); s.x = e.x; s.y = e.y; s.vs += (s.v - s.vs) * (1 - Math.exp(-dt * 5.5)); if (jumped) s.vs = s.v;
    const t = Math.atan2(Math.sin(p.yaw - s.yaw), Math.cos(p.yaw - s.yaw)) / dt; s.yaw = p.yaw; s.dy += (Math.max(-9, Math.min(9, t)) - s.dy) * (1 - Math.exp(-dt * 12)); s.hurt += dt;
    const up = e.move === 'jump', busy = p.hit && !p.hit.cut, run = e.move === 'run' && !busy, push = !up && !busy ? Math.max(-0.13, Math.min(0.17, (s.v - s.vs) * 0.026)) : 0;
    s.lean += (push - s.lean) * (1 - Math.exp(-dt * 16)); s.bank += ((run ? Math.max(-0.2, Math.min(0.2, -s.dy * 0.034)) : 0) - s.bank) * (1 - Math.exp(-dt * 11));
    const h = s.hurt < 0.6 ? Math.sin(Math.min(1, s.hurt / 0.05) * 1.571) * Math.exp(-Math.max(0, s.hurt - 0.07) * 7) : 0, yaw = p.model.rotation.y; F.set(Math.sin(yaw), 0, Math.cos(yaw)); L.set(Math.cos(yaw), 0, -Math.sin(yaw));
    p.model.rotation.order = 'YXZ'; p.model.rotation.x = s.lean - 0.07 * h; p.model.rotation.z = s.bank; p.model.position.x = -F.x * 0.12 * h; p.model.position.z = -F.z * 0.12 * h;
    const bones = s.bones || (s.bones = BONES.map((n) => p.body.getObjectByName(n))), swing = run && Math.abs(s.dy) > 0.3; if (h > 0.01 || swing) p.model.updateWorldMatrix(true, false);
    // knocked back at the waist and round at the shoulders; the head stays down, and on whoever did it
    if (h > 0.01) { lean(s, bones[0], L, -0.26 * h); lean(s, bones[1], UP, 0.5 * h * s.side); lean(s, bones[1], F, 0.22 * h * s.side); lean(s, bones[2], L, 0.36 * h); lean(s, bones[2], UP, -0.4 * h * s.side); }
    if (swing) lean(s, bones[3], UP, Math.max(-0.35, Math.min(0.35, -s.dy * 0.06)));
  }
  // a blow has landed on him
  function struck(p) {
    const s = of(p); if (s.hurt < 0.12) return; s.hurt = 0; s.side = -s.side; const y = (p.e.other ? p.e.z || 0 : p.e.up || 0) - drop(p.e.x, p.e.y) + p.size * 0.66, yaw = p.yaw || 0; w.copy(camera.position).sub(v.set(p.e.x, y, p.e.y)).normalize();
    const x = p.e.x + Math.sin(yaw) * 0.22 + w.x * 0.25, z = p.e.y + Math.cos(yaw) * 0.22 + w.z * 0.25; star(x, y + w.y * 0.2, z, 0.75, 0.14);
    for (let i = 0; i < 7; i++) { const a = rnd(0, TAU), f = rnd(1.4, 3); chip(x, y, z, Math.cos(a) * f, rnd(0.8, 2.8), Math.sin(a) * f, rnd(0.2, 0.34), rnd(0.06, 0.1), i % 2 ? GOLD : HOT); }
  }
  // he swells up: the ground gives under him, gold bursts out of him; or he sinks back to himself in a puff of it
  function swell(p, up) {
    const gx = p.e.x, gz = p.e.y, y = floor(gx, gz), n = up ? 26 : 12;
    if (up) { slam(gx, gz, true, 0); ring(gx, gz, 16, 0.5, 4.4, 0.6, 0.6); } else ring(gx, gz, 9, 0.35, 3, 0.4, 0.42);
    for (let i = 0; i < n; i++) { const a = (i / n) * TAU + rnd(-0.1, 0.1), f = up ? rnd(2, 4.6) : rnd(1, 2.2); chip(gx + Math.cos(a) * 0.4, y + p.size * rnd(0.2, up ? 1.2 : 1.6), gz + Math.sin(a) * 0.4, Math.cos(a) * f, rnd(1.2, up ? 4.5 : 2), Math.sin(a) * f, rnd(0.35, 0.6), p.size * rnd(0.05, 0.09), i % 2 ? GOLD : HOT); }
    if (up) star(gx, y + p.size * 0.9, gz, 2.6, 0.2);
  }
  // each moment, every Taurion there is
  function one(p, people, dt) {
    const s = of(p), e = p.e, gx = e.x, gz = e.y, sz = p.size, fx = Math.sin(p.yaw), fz = Math.cos(p.yaw); sweep(p, dt);
    const h = p.hit; if (h !== s.hit) { s.hit = h; s.done = 0; s.met = null; } const sl = h && SLAM[h.mv];
    if (sl && !s.done && h.t >= sl.at && !(sl.air && e.move === 'jump') && !(h.cut && sl.big)) {
      s.done = 1; const a = axeOf(p); let x = gx + fx * 0.9 * sz, z = gz + fz * 0.9 * sz; if (a) { a.bone.updateWorldMatrix(true, false); v.copy(a.tip).applyMatrix4(a.bone.matrixWorld); if (Math.hypot(v.x - gx, v.z - gz) < 3.2) { x = v.x; z = v.z; } } slam(x, z, sl.big, Math.PI / 2 - p.yaw);
    }
    // another player's: where his axe meets somebody, as far as can be seen from here
    const spans = p !== people[0] && h && SWEEP[h.mv], a = spans && spans.some(([b, c]) => h.t >= b && h.t <= c) ? axeOf(p) : null;
    if (a) {
      s.met = s.met || new Set();
      for (const o of people) if (o !== p && o.done && !s.met.has(o)) {
        A.copy(BUTT[h.mv] ? a.butt : a.tip).applyMatrix4(a.bone.matrixWorld); B.copy(a.butt).lerp(a.tip, 0.5).applyMatrix4(a.bone.matrixWorld); const y0 = (o.e.other ? o.e.z || 0 : o.e.up || 0) - drop(o.e.x, o.e.y);
        for (let i = 0; i < 4; i++) { w.lerpVectors(B, A, i / 3); if (Math.hypot(w.x - o.e.x, w.z - o.e.y) < 0.42 && w.y > y0 - 0.1 && w.y < y0 + o.size + 0.1) { s.met.add(o); hit(w, /cut5|heavy|leap/.test(h.mv) ? 1 : 0.3); break; } }
      }
    }
    const fy = floor(gx, gz), was = s.move; s.move = e.move;
    if (was === 'jump' && e.move !== 'jump' && !(sl && sl.air)) ring(gx, gz, 9, 0.35, 3, 0.4, 0.42);                                        // down from a jump
    if (was === 'run' && e.move === 'stand' && s.vs > 3.5 && !h) for (let i = 0; i < 6; i++) { const k = rnd(1.5, 3.4); puff(gx + fx * rnd(0.2, 0.6), fy + 0.12, gz + fz * rnd(0.2, 0.6), fx * k + rnd(-0.8, 0.8), rnd(0.3, 0.8), fz * k + rnd(-0.8, 0.8), rnd(0.3, 0.45), rnd(0.28, 0.46)); }      // pulled up hard
    if (e.move === 'run' && s.v > 3) { const n = Math.floor((e.cyc || 0) * 2); if (n !== s.foot) { const sd = (n % 2 ? -0.12 : 0.12) * sz; puff(gx + fz * sd - fx * 0.2, fy + 0.08, gz - fx * sd - fz * 0.2, -fx * 1.2, 0.5, -fz * 1.2, 0.3, 0.26); } s.foot = n; }
  }
  function update(people, dt, calm) {
    if (dt <= 0) return; if (!calm) for (const p of people) if (p.c.id === WHO && p.model && p.body && p.root.visible && p.yaw != null) one(p, people, dt);
    bandsOn(dt); ground(dt); little(dt);
  }
  // everything once, out of sight, so that the first blow has nothing to make ready
  warm([puffs.m, stars.m, chips.m, bands[0], cracks[0], rings[0], rays]);
  return { update, before, after, hit, struck, swell, gather, fly, sunburst, count: () => ({ puffs: puffs.list.length, stars: stars.list.length, chips: chips.list.length, bands: bands.filter((b) => b.visible).length, cracks: cracks.filter((c) => c.visible).length, rings: rings.filter((r) => r.visible).length }) };
}
