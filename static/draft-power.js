// Kaede's super power (release 114): the light that goes with her attack_power move (made by Codex, GPTcode/3d/out/kaede_codex_attacks;
// the pictures too, GPTcode/art/power_fx). A lotus of light grows between her hands while petals gather, then it flies off the
// way she faces, climbing a little, and bursts into a great blossom: in the air, or on the first rock in its way. It only
// shows; nothing is hurt by it. Whoever is near sees it, and the camera is left alone.
const DIR = '/static/draft-power/', V = 1, BURST = 1.3, FLY = 0.95, FAR = 12.5, RISE = 3.4, MOVE = 'attack_power';
// where the lotus is between her hands, thirty a second (her model's own measure: x, y, z, half width, how bright)
const HANDS = [[0.005,-0.025,0.105,0.067,0],[0.005,-0.032,0.098,0.067,0],[0.005,-0.062,0.073,0.067,0],[0.006,-0.098,0.042,0.067,0],[0.008,-0.122,0.035,0.067,0],[0.009,-0.157,0.044,0.067,0],[0.01,-0.194,0.047,0.067,0.044],[0.012,-0.208,0.053,0.067,0.137],[0.014,-0.219,0.063,0.067,0.22],[0.015,-0.23,0.086,0.068,0.281],[0.017,-0.234,0.122,0.072,0.343],[0.015,-0.222,0.166,0.078,0.406],[0.011,-0.197,0.208,0.085,0.469],[0.006,-0.154,0.247,0.094,0.531],[-0,-0.1,0.282,0.104,0.593],[-0.006,-0.041,0.306,0.114,0.652],[-0.009,0.014,0.319,0.126,0.709],[-0.01,0.054,0.325,0.137,0.763],[-0.011,0.085,0.328,0.148,0.813],[-0.012,0.119,0.329,0.159,0.859],[-0.013,0.154,0.33,0.169,0.899],[-0.013,0.188,0.33,0.178,0.934],[-0.014,0.218,0.331,0.185,0.962],[-0.014,0.242,0.332,0.191,0.983],[-0.015,0.259,0.337,0.194,0.996],[-0.015,0.265,0.344,0.196,1],[-0.015,0.256,0.358,0.196,0.999],[-0.015,0.233,0.38,0.196,0.995],[-0.015,0.201,0.408,0.196,0.989],[-0.015,0.163,0.44,0.196,0.982],[-0.015,0.125,0.475,0.196,0.974],[-0.015,0.09,0.512,0.196,0.966],[-0.015,0.064,0.55,0.196,0.958],[-0.014,0.042,0.595,0.196,0.951],[-0.011,0.02,0.652,0.196,0.945],[-0.007,0.004,0.717,0.196,0.941],[-0.001,0,0.785,0.196,0.94],[0.009,0.092,0.912,0.196,0.956],[0.009,0.23,1.087,0.196,0.984],[0.005,0.281,1.183,0.196,1]];

export function createPower({ THREE, scene, camera, maxAniso, land, drop, onBurst }) {
  const tex = {}, load = (n) => new Promise((ok, no) => new THREE.TextureLoader().load(`${DIR}${n}.webp?v=${V}`, (t) => { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = maxAniso; tex[n] = t; ok(); }, undefined, no));
  // a soft round glow
  { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'), g = x.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, 'rgba(255,252,236,.95)'); g.addColorStop(0.25, 'rgba(255,226,150,.62)'); g.addColorStop(0.55, 'rgba(255,168,196,.26)'); g.addColorStop(1, 'rgba(255,168,196,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); tex.glow = new THREE.CanvasTexture(c); tex.glow.colorSpace = THREE.SRGBColorSpace; }
  let on = false, swarm = [];
  const ready = Promise.all(['lotus', 'blossom', 'ring', 'petal_a', 'petal_b', 'spark'].map(load)).then(() => { swarm = ['petal_a', 'petal_b', 'spark'].map(flock); on = true; });
  const rnd = (a, b) => a + Math.random() * (b - a), ease = (k) => 1 - (1 - k) ** 3, v = new THREE.Vector3(), w = new THREE.Vector3(), q = new THREE.Quaternion(), M = new THREE.Matrix4(), E = new THREE.Euler(), one = new THREE.Vector3();
  function sprite(t, order) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex[t], transparent: true, depthWrite: false, opacity: 0 })); s.renderOrder = order; scene.add(s); return s; }
  const flatGeo = new THREE.PlaneGeometry(1, 1); flatGeo.rotateX(-Math.PI / 2);
  function ring(lying) { const m = new THREE.Mesh(lying ? flatGeo : new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: tex.ring, transparent: true, depthWrite: false, opacity: 0, side: THREE.DoubleSide, polygonOffset: lying, polygonOffsetFactor: -4, polygonOffsetUnits: -8 })); m.renderOrder = 8; scene.add(m); return m; }
  const away = (...l) => { for (const o of l) if (o) { scene.remove(o); o.material.dispose(); } };
  // petals and twinkles: many of one picture, drawn at once
  function flock(t) {
    const n = 110, m = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: tex[t], transparent: true, depthWrite: false, side: THREE.DoubleSide, alphaTest: 0.02 }), n);
    m.count = 0; m.frustumCulled = false; m.renderOrder = 12; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); scene.add(m); return { m, n, list: [], flat: t === 'spark' };
  }
  // one bit: where, which way, how long, how big; pull: the place it gathers to; fall: how it drops
  function bit(kind, x, y, z, vx, vy, vz, life, size, more = {}) { const f = swarm[kind === 'spark' ? 2 : Math.random() < 0.5 ? 0 : 1]; if (f.list.length >= f.n) f.list.shift(); f.list.push({ x, y, z, vx, vy, vz, t: 0, life, size, a: rnd(0, 6.28), b: rnd(0, 6.28), s: rnd(2, 6) * (Math.random() < 0.5 ? -1 : 1), ...more }); }
  function bits(dt) {
    for (const f of swarm) {
      f.list = f.list.filter((p) => (p.t += dt) < p.life);
      f.list.forEach((p, i) => {
        if (p.to) { const k = p.t / p.life, r = p.r * (1 - ease(k)), a = p.a0 + p.turn * k; p.x = p.to.x + Math.cos(a) * r; p.z = p.to.z + Math.sin(a) * r; p.y = p.y0 + (p.to.y - p.y0) * k * k; }
        else { const d = Math.exp(-(p.drag || 0) * dt); p.vx *= d; p.vy = p.vy * d - (p.fall || 0) * dt; p.vz *= d; p.x += (p.vx + (p.fall ? Math.sin(p.t * 3 + p.b) * 0.35 : 0)) * dt; p.y += p.vy * dt; p.z += (p.vz + (p.fall ? Math.cos(p.t * 2.6 + p.a) * 0.35 : 0)) * dt; if (p.fall) { const g = land(p.x, p.z) + 0.03; if (p.y < g) { p.y = g; p.vx = p.vy = p.vz = 0; } } }
        const k = p.t / p.life, size = p.size * Math.min(1, k * 8) * Math.min(1, (1 - k) * 3.2);
        if (f.flat) { q.setFromAxisAngle(w.set(0, 0, 1), p.a + p.t * p.s * 0.4); q.premultiply(camera.quaternion); } else q.setFromEuler(E.set(p.a + p.t * p.s, p.b + p.t * p.s * 0.7, p.a * 2 + p.t * 1.5));
        M.compose(v.set(p.x, p.y - drop(p.x, p.z), p.z), q, one.setScalar(size)); f.m.setMatrixAt(i, M);
      });
      f.m.count = f.list.length; if (f.list.length) f.m.instanceMatrix.needsUpdate = true;
    }
  }
  const clearOf = (o) => { const d = camera.position.distanceTo(o); return Math.min(1, Math.max(0, (d - 0.9) / 2.2)); };      // thin air right in front of the camera
  const charges = new Map(), shots = [], blooms = [];
  // between her hands, while she gathers it
  function charge(p, t, dt) {
    let c = charges.get(p); if (!c) { c = { lotus: sprite('lotus', 11), glow: sprite('glow', 10), ring: ring(true), dots: 0, hands: new THREE.Vector3(), k: 1 }; charges.set(p, c); }
    const i = Math.min(HANDS.length - 1.001, t * 30), a = HANDS[Math.floor(i)], b = HANDS[Math.floor(i) + 1], k = i % 1, h = a.map((x, n) => x + (b[n] - x) * k);
    c.hands.set(h[0], h[1], h[2]); p.body.localToWorld(c.hands); c.unit = p.body.getWorldScale(v).x;
    const e = p.e, up = e.other ? e.z || 0 : e.up || 0, sink = drop(e.x, e.y), full = Math.min(1, t / 0.75), beat = 1 + 0.07 * Math.sin(t * 26);
    c.lotus.position.copy(c.hands); c.lotus.scale.setScalar(((2 * h[3]) / 0.64) * c.unit * beat); c.lotus.material.opacity = h[4];
    c.glow.position.copy(c.hands); c.glow.scale.setScalar((0.6 + 2.0 * full) * beat); c.glow.material.opacity = 0.8 * full;
    c.ring.position.set(e.x, up + 0.035 - sink, e.y); c.ring.rotation.y = -t * 5; c.ring.scale.setScalar(0.5 + 1.7 * ease(full)); c.ring.material.opacity = Math.min(1, full * 1.3) * Math.min(1, (BURST - t) * 8);
    c.dots += dt * 46;
    while (c.dots > 1) { c.dots--; const A = rnd(0, 6.28), to = { x: c.hands.x, y: c.hands.y + sink, z: c.hands.z };
      if (Math.random() < 0.62) bit('petal', 0, 0, 0, 0, 0, 0, rnd(0.45, 0.8), rnd(0.07, 0.13), { to, r: rnd(0.9, 1.7), a0: A, turn: rnd(2.2, 3.6), y0: up + rnd(0.1, 1.7) });
      else bit('spark', e.x + Math.cos(A) * rnd(0.35, 0.8), up + rnd(0, 0.3), e.y + Math.sin(A) * rnd(0.35, 0.8), 0, rnd(1.2, 2.6), 0, rnd(0.4, 0.75), rnd(0.07, 0.16)); }
  }
  function fire(p, c) {
    const d = w.set(0, 0, 1).transformDirection(p.body.matrixWorld); d.y = 0; d.normalize();
    const s = { x: c.hands.x, y: c.hands.y + drop(c.hands.x, c.hands.z), z: c.hands.z, dx: d.x, dz: d.z, t: 0, dots: 0, lotus: c.lotus, glow: c.glow, flash: sprite('spark', 13), hoop: ring(false), at: c.hands.clone() };
    s.x0 = s.x; s.y0 = s.y; s.z0 = s.z; s.hoop.position.copy(s.at); s.hoop.rotation.y = Math.atan2(d.x, d.z); s.flash.position.copy(s.at); away(c.ring); charges.delete(p); shots.push(s);
    for (let i = 0; i < 14; i++) { const A = rnd(0, 6.28), r = rnd(1, 3); bit('petal', s.x, s.y, s.z, d.x * rnd(1, 4) + Math.cos(A) * r * -d.z, Math.sin(A) * r, d.z * rnd(1, 4) + Math.cos(A) * r * d.x, rnd(0.5, 1), rnd(0.08, 0.14), { drag: 2.2, fall: 0.8 }); }
  }
  function burst(s) {
    away(s.lotus, s.glow); s.lotus = s.glow = null; if (onBurst) onBurst(s.x, s.z);
    const g = land(s.x, s.z), b = { x: s.x, y: s.y, z: s.z, t: 0, flower: sprite('blossom', 11), glow: sprite('glow', 10), ring: s.y - g < 3.2 ? ring(true) : null, g, turn: rnd(-0.3, 0.3), size: Math.min(1, Math.max(0.42, Math.hypot(s.x - s.x0, s.z - s.z0) / FAR)) }; blooms.push(b);
    for (let i = 0; i < 60; i++) { const A = rnd(0, 6.28), u = rnd(-0.6, 1), r = Math.sqrt(1 - u * u), f = rnd(3, 12) * b.size; bit('petal', b.x, b.y, b.z, Math.cos(A) * r * f, u * f, Math.sin(A) * r * f, rnd(1.4, 2.8), rnd(0.16, 0.34), { drag: 2.2, fall: 1.7 }); }
    for (let i = 0; i < 34; i++) { const A = rnd(0, 6.28), u = rnd(-0.7, 1), r = Math.sqrt(1 - u * u), f = rnd(4, 13) * b.size; bit('spark', b.x, b.y, b.z, Math.cos(A) * r * f, u * f, Math.sin(A) * r * f, rnd(0.5, 1.1), rnd(0.25, 0.6), { drag: 2.6 }); }
  }
  function update(people, dt) {
    if (!on) return;
    for (const p of people) {
      const act = p.body && p.acts && p.acts[MOVE], t = act && p.once === MOVE && p.cur === act ? act.time : -1, c = charges.get(p);
      if (t >= 0 && t < BURST && !(p.shot && t > p.shot)) { p.shot = 0; charge(p, t, dt); }
      else if (c && t >= BURST) { p.shot = t; fire(p, c); }
    }
    for (const [p, c] of charges) if (!(p.once === MOVE && people.includes(p) && p.cur === p.acts[MOVE])) { c.k -= dt * 5; for (const o of [c.lotus, c.glow, c.ring]) o.material.opacity *= Math.max(0, c.k); if (c.k <= 0) { away(c.lotus, c.glow, c.ring); charges.delete(p); } }
    for (let i = shots.length - 1; i >= 0; i--) {
      const s = shots[i]; s.t += dt;
      if (s.lotus) {
        const k = Math.min(1, s.t / FLY), far = FAR * (0.25 * k + 0.75 * (k - (k * k) / 2) * 2), size = 0.6 + 1.9 * k; s.x = s.x0 + s.dx * far; s.z = s.z0 + s.dz * far; s.y = s.y0 + RISE * k ** 0.85;
        const y = s.y - drop(s.x, s.z); s.lotus.position.set(s.x, y, s.z); s.lotus.scale.setScalar(size / 0.64); s.lotus.material.opacity = clearOf(s.lotus.position); s.lotus.material.rotation = Math.sin(s.t * 14) * 0.12; s.glow.position.copy(s.lotus.position); s.glow.scale.setScalar(size * 2.6); s.glow.material.opacity = 0.85 * s.lotus.material.opacity;
        s.dots += dt * 80; while (s.dots > 1) { s.dots--; const j = () => rnd(-0.25, 0.25) * size; if (Math.random() < 0.6) bit('petal', s.x + j(), s.y + j(), s.z + j(), rnd(-0.8, 0.8), rnd(-0.4, 1), rnd(-0.8, 0.8), rnd(0.7, 1.4), rnd(0.08, 0.16), { drag: 1, fall: 1.1 }); else bit('spark', s.x + j(), s.y + j(), s.z + j(), rnd(-1, 1), rnd(-1, 1), rnd(-1, 1), rnd(0.25, 0.55), rnd(0.1, 0.24), { drag: 2 }); }
        if (k >= 1 || (s.t > 0.06 && land(s.x + s.dx * 0.3, s.z + s.dz * 0.3) > s.y - 0.15)) burst(s);
      }
      const f = s.t / 0.22, h = s.t / 0.4; s.flash.scale.setScalar(0.4 + 2.4 * ease(Math.min(1, f))); s.flash.material.opacity = Math.max(0, 1 - f) * clearOf(s.flash.position); s.hoop.scale.setScalar(0.3 + 2.1 * ease(Math.min(1, h))); s.hoop.material.opacity = Math.max(0, 1 - h) * clearOf(s.hoop.position);
      if (!s.lotus && h > 1) { away(s.flash, s.hoop); s.hoop.geometry.dispose(); shots.splice(i, 1); }
    }
    for (let i = blooms.length - 1; i >= 0; i--) {
      const b = blooms[i]; b.t += dt; const k = ease(Math.min(1, b.t / 0.2)), out = Math.max(0, Math.min(1, (b.t - 0.55) / 0.5)), y = b.y - drop(b.x, b.z);
      b.flower.position.set(b.x, y, b.z); b.flower.scale.setScalar((1 + 7.4 * k) * (1 + 0.14 * b.t) * b.size); b.flower.material.rotation = b.turn + b.t * 0.18; b.flower.material.opacity = (1 - out) * clearOf(b.flower.position);
      b.glow.position.copy(b.flower.position); b.glow.scale.setScalar((4 + 9 * k) * b.size); b.glow.material.opacity = Math.max(0, 1 - b.t / 0.6) * clearOf(b.glow.position);
      if (b.ring) { const r = Math.min(1, b.t / 0.7); b.ring.position.set(b.x, b.g + 0.05 - drop(b.x, b.z), b.z); b.ring.rotation.y = -b.t * 2; b.ring.scale.setScalar(1 + 5.5 * ease(r)); b.ring.material.opacity = 1 - r; }
      if (b.t > 1.1) { away(b.flower, b.glow, b.ring); blooms.splice(i, 1); }
    }
    bits(dt);
  }
  return { ready, update, count: () => ({ charges: charges.size, shots: shots.length, blooms: blooms.length, bits: swarm.reduce((n, f) => n + f.list.length, 0) }) };
}
