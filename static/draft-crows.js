// The Mourning Reaper's power (release 119): a mysterious flock of crows. The pictures are Codex's (GPTcode/art/crow_fx), the move is
// in her model (attack_power, GPTcode/3d/out/reaper2/anim/power.py). A ring of feathers turns on the ground while she bows over her
// hands; crows rise out of it and circle her; she throws her arms wide, points, and the flock goes where she faces, climbing, and
// gathers into a dark moon that breaks into feathers. It only shows; nothing is hurt by it, and the camera is left alone.
const DIR = '/static/draft-crows/', V = 1, WAKE = 0.4, SEND = 1.3, FLY = 1.25, FAR = 13, RISE = 3.6, FLOCK = 16, MOVE = 'attack_power';

export function createCrows({ THREE, scene, camera, maxAniso, land, drop, onBurst }) {
  const tex = {}, load = (n) => new Promise((ok, no) => new THREE.TextureLoader().load(`${DIR}${n}.webp?v=${V}`, (t) => { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = maxAniso; tex[n] = t; ok(); }, undefined, no));
  let on = false, wings = [], plumes = [], asked = null;
  const start = () => asked || (asked = Promise.all(['crow_1', 'crow_2', 'crow_3', 'crow_4', 'feather_a', 'feather_b', 'circle', 'omen', 'mist'].map(load)).then(() => {
    wings = [1, 2, 3, 4].map((k) => many('crow_' + k, 56, 12)); plumes = ['feather_a', 'feather_b'].map((n) => many(n, 90, 11)); on = true;
  }).catch((err) => { asked = null; throw err; }));
  const rnd = (a, b) => a + Math.random() * (b - a), ease = (k) => 1 - (1 - k) ** 3, soft = (k) => k * k * (3 - 2 * k), mid = (x) => Math.min(1, Math.max(0, x));
  const v = new THREE.Vector3(), w = new THREE.Vector3(), q = new THREE.Quaternion(), q2 = new THREE.Quaternion(), M = new THREE.Matrix4(), E = new THREE.Euler(), one = new THREE.Vector3(), Z = new THREE.Vector3(0, 0, 1), right = new THREE.Vector3(), up = new THREE.Vector3();
  function many(n, most, order) {                       // many of one picture, drawn at once
    const m = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: tex[n], transparent: true, depthWrite: false, side: THREE.DoubleSide, alphaTest: 0.02 }), most);
    m.count = 0; m.frustumCulled = false; m.renderOrder = order; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); scene.add(m); return { m, most, list: [] };
  }
  function sprite(n, order) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex[n], transparent: true, depthWrite: false, opacity: 0 })); s.renderOrder = order; scene.add(s); return s; }
  const flat = new THREE.PlaneGeometry(1, 1); flat.rotateX(-Math.PI / 2);
  function ring() { const m = new THREE.Mesh(flat, new THREE.MeshBasicMaterial({ map: tex.circle, transparent: true, depthWrite: false, opacity: 0, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8 })); m.renderOrder = 8; scene.add(m); return m; }
  const away = (...l) => { for (const o of l) if (o) { scene.remove(o); o.material.dispose(); } };
  const clearOf = (o) => mid((camera.position.distanceTo(o) - 0.9) / 2.2);      // thin air right in front of the camera
  function feather(x, y, z, vx, vy, vz, life, size) { const f = plumes[Math.random() < 0.6 ? 0 : 1]; if (f.list.length >= f.most) f.list.shift(); f.list.push({ x, y, z, vx, vy, vz, t: 0, life, size, a: rnd(0, 6.28), b: rnd(0, 6.28), s: rnd(1, 3) * (Math.random() < 0.5 ? -1 : 1) }); }
  function feathers(dt) {
    for (const f of plumes) {
      f.list = f.list.filter((p) => (p.t += dt) < p.life);
      f.list.forEach((p, i) => {
        const d = Math.exp(-2.1 * dt); p.vx *= d; p.vz *= d; p.vy = p.vy * d - 1.1 * dt; p.x += (p.vx + Math.sin(p.t * 2.6 + p.b) * 0.4) * dt; p.y += p.vy * dt; p.z += (p.vz + Math.cos(p.t * 2.2 + p.a) * 0.4) * dt; const g = land(p.x, p.z) + 0.03; if (p.y < g) { p.y = g; p.vx = p.vy = p.vz = 0; }
        const k = p.t / p.life, size = p.size * Math.min(1, k * 8) * Math.min(1, (1 - k) * 3); q.setFromEuler(E.set(p.a + p.t * p.s, p.b + p.t * p.s * 0.6, p.a * 2 + p.t)); M.compose(v.set(p.x, p.y - drop(p.x, p.z), p.z), q, one.setScalar(size)); f.m.setMatrixAt(i, M);
      });
      f.m.count = f.list.length; if (f.list.length) f.m.instanceMatrix.needsUpdate = true;
    }
  }
  // the crows this moment: each turned to the camera, its beak the way it goes on the screen
  const now = [[], [], [], []];
  function crow(c, dt, x, y, z, size) {
    if (c.x === undefined) { c.x = x; c.y = y; c.z = z; }
    const dx = x - c.x, dy = y - c.y, dz = z - c.z, sx = dx * right.x + dy * right.y + dz * right.z, sy = dx * up.x + dy * up.y + dz * up.z, l = Math.hypot(sx, sy);
    if (l > 1e-5 && dt > 0) { const k = Math.min(1, dt * 9); c.sx += (sx / l - c.sx) * k; c.sy += (sy / l - c.sy) * k; }
    c.x = x; c.y = y; c.z = z; c.flap += dt * c.beat; now[Math.floor(c.flap) % 4].push([x, y - drop(x, z), z, size, c.sx, c.sy]);
  }
  function fly() {
    wings.forEach((f, k) => {
      let n = 0;
      for (const [x, y, z, size, sx, sy] of now[k]) { if (n >= f.most) break; v.set(x, y, z); const a = Math.atan2(sy, Math.abs(sx) + 1e-4) * 0.75, s = size * (0.35 + 0.65 * clearOf(v)); q2.setFromAxisAngle(Z, sx < 0 ? -a : a); q.copy(camera.quaternion).multiply(q2); M.compose(v, q, one.set(sx < 0 ? -s : s, s, s)); f.m.setMatrixAt(n++, M); }
      f.m.count = n; if (n) f.m.instanceMatrix.needsUpdate = true; now[k].length = 0;
    });
  }
  const calls = new Map(), flocks = [], moons = [];
  function call(p, t, dt) {
    let c = calls.get(p); if (!c) { c = { ring: ring(), mist: [sprite('mist', 10), sprite('mist', 10)], crows: Array.from({ length: FLOCK }, (_, i) => ({ i, a: (i / FLOCK) * 6.283 * 2.618, r: rnd(0.75, 1.5), h: rnd(0.45, 1.75), at: WAKE + (i / FLOCK) * 0.55, beat: rnd(13, 18), flap: rnd(0, 4), size: rnd(0.34, 0.56), sx: 1, sy: 0 })), dots: 0, k: 1 }; calls.set(p, c); }
    const e = p.e, g = e.other ? e.z || 0 : e.up || 0, sink = drop(e.x, e.y), full = mid(t / 0.8), fx = Math.cos(e.face), fz = Math.sin(e.face); c.g = g;
    c.ring.position.set(e.x, g + 0.035 - sink, e.y); c.ring.rotation.y = -t * 1.8; c.ring.scale.setScalar(0.6 + 2.0 * ease(full)); c.ring.material.opacity = mid(full * 1.4) * mid((SEND + 0.25 - t) * 4);
    c.mist.forEach((m, i) => { const a = t * 2.4 + i * 3.14; m.position.set(e.x + fx * 0.3 + Math.cos(a) * 0.22, g + p.size * (0.62 + 0.08 * Math.sin(t * 3 + i)) - sink, e.y + fz * 0.3 + Math.sin(a) * 0.22); m.scale.setScalar(0.5 + 0.5 * full); m.material.rotation = i ? 0.5 : -0.4; m.material.opacity = 0.75 * mid((t - 0.15) * 3) * mid((SEND - t) * 4); });
    for (const b of c.crows) { if (t < b.at) continue; const k = t - b.at, a = b.a + k * 4.4, s = soft(mid(k / 0.45)), r = b.r * (0.35 + 0.65 * s); crow(b, dt, e.x + Math.cos(a) * r, g + 0.1 + b.h * s * 1.1 + 0.07 * Math.sin(k * 7 + b.i), e.y + Math.sin(a) * r, b.size * s); }
    c.dots += dt * 16; while (c.dots > 1) { c.dots--; const A = rnd(0, 6.28), r = rnd(0.5, 1.2); feather(e.x + Math.cos(A) * r, g + rnd(0.05, 0.5), e.y + Math.sin(A) * r, -Math.sin(A) * 0.9, rnd(0.8, 2), Math.cos(A) * 0.9, rnd(0.8, 1.6), rnd(0.1, 0.18)); }
  }
  function send(p, c) {
    const d = w.set(0, 0, 1).transformDirection(p.body.matrixWorld); d.y = 0; d.normalize(); away(c.ring, ...c.mist); calls.delete(p);
    const e = p.e; flocks.push({ x0: e.x, z0: e.y, y0: c.g + p.size * 0.72, dx: d.x, dz: d.z, t: 0, dots: 0, crows: c.crows.filter((b) => b.x !== undefined).map((b) => ({ ...b, fx: b.x, fy: b.y, fz: b.z, late: rnd(0, 0.22), o: rnd(0, 6.283), w: rnd(0.35, 1.25) })) });
  }
  const DIRN = (s, k) => { const far = FAR * (0.3 * k + 0.7 * (k - (k * k) / 2) * 2); return [s.x0 + s.dx * far, s.y0 + RISE * k ** 0.9, s.z0 + s.dz * far]; };
  function burst(s, x, y, z) {
    if (onBurst) onBurst(x, z); const g = land(x, z);
    moons.push({ x, y, z, t: 0, moon: sprite('omen', 11), ring: y - g < 3.4 ? ring() : null, g, size: Math.min(1, Math.max(0.45, Math.hypot(x - s.x0, z - s.z0) / FAR)), crows: s.crows.map((b) => ({ ...b, u: rnd(-0.35, 0.9) })) });
    for (let i = 0; i < 64; i++) { const A = rnd(0, 6.28), u = rnd(-0.6, 1), r = Math.sqrt(1 - u * u), f = rnd(2.5, 9); feather(x, y, z, Math.cos(A) * r * f, u * f, Math.sin(A) * r * f, rnd(1.5, 3), rnd(0.16, 0.32)); }
  }
  function update(people, dt) {
    const mine = people.filter((p) => p.c.id === 'reaper'); if (mine.length) start().catch(() => {}); if (!on) return;
    right.set(1, 0, 0).applyQuaternion(camera.quaternion); up.set(0, 1, 0).applyQuaternion(camera.quaternion);
    for (const p of mine) {
      const act = p.body && p.acts && p.acts[MOVE], t = act && p.once === MOVE && p.cur === act ? act.time : -1, c = calls.get(p);
      if (t >= 0 && t < SEND && !(p.shot && t > p.shot)) { p.shot = 0; call(p, t, dt); } else if (c && t >= SEND) { p.shot = t; send(p, c); }
    }
    for (const [p, c] of calls) if (!(p.once === MOVE && people.includes(p) && p.cur === p.acts[MOVE])) { c.k -= dt * 4; for (const o of [c.ring, ...c.mist]) o.material.opacity *= Math.max(0, c.k); if (c.k <= 0) { away(c.ring, ...c.mist); calls.delete(p); } }
    for (let i = flocks.length - 1; i >= 0; i--) {
      const s = flocks[i]; s.t += dt; const lead = mid(s.t / FLY), [lx, ly, lz] = DIRN(s, lead);
      for (const b of s.crows) { const k = mid((s.t - b.late) / FLY), [x, y, z] = DIRN(s, k), j = soft(mid(s.t / 0.4)), a = b.o + s.t * 4.2, r = b.w * (1 - 0.55 * k); crow(b, dt, b.fx + (x - s.dz * Math.cos(a) * r - b.fx) * j, b.fy + (y + Math.sin(a) * r * 0.8 - b.fy) * j, b.fz + (z + s.dx * Math.cos(a) * r - b.fz) * j, b.size * (1 + 0.5 * k)); }
      s.dots += dt * 26; while (s.dots > 1) { s.dots--; feather(lx + rnd(-0.6, 0.6), ly + rnd(-0.5, 0.5), lz + rnd(-0.6, 0.6), rnd(-0.6, 0.6), rnd(-0.2, 0.8), rnd(-0.6, 0.6), rnd(1, 2), rnd(0.12, 0.2)); }
      if (s.t >= FLY + 0.12 || (s.t > 0.1 && land(lx + s.dx * 0.3, lz + s.dz * 0.3) > ly - 0.15)) { burst(s, lx, ly, lz); flocks.splice(i, 1); }
    }
    for (let i = moons.length - 1; i >= 0; i--) {
      const b = moons[i]; b.t += dt; const k = ease(mid(b.t / 0.35)), out = mid((b.t - 0.75) / 0.6); v.set(b.x, b.y - drop(b.x, b.z), b.z);
      b.moon.position.copy(v); b.moon.scale.setScalar((0.8 + 6.2 * k) * (1 + 0.08 * b.t) * b.size); b.moon.material.rotation = -b.t * 0.9; b.moon.material.opacity = (1 - out) * clearOf(v);
      for (const c of b.crows) { const a = c.o + b.t * 2.2, r = (1 + 7 * ease(mid(b.t / 1.3))) * b.size; crow(c, dt, b.x + Math.cos(a) * r, b.y + c.u * r * 0.7 + b.t * 0.8, b.z + Math.sin(a) * r, c.size * 1.5 * (1 - out)); }
      if (b.ring) { const r = mid(b.t / 0.9); b.ring.position.set(b.x, b.g + 0.05 - drop(b.x, b.z), b.z); b.ring.rotation.y = -b.t * 1.5; b.ring.scale.setScalar(1 + 5 * ease(r)); b.ring.material.opacity = 1 - r; }
      if (b.t > 1.4) { away(b.moon, b.ring); moons.splice(i, 1); }
    }
    feathers(dt); fly();
  }
  return { update, count: () => ({ calls: calls.size, flocks: flocks.length, moons: moons.length, feathers: plumes.reduce((n, f) => n + f.list.length, 0) }) };
}
