// The Mourning Reaper's power (release 119): a mysterious flock of crows. The pictures are Codex's (GPTcode/art/crow_fx), the move is
// in her model (attack_power, GPTcode/3d/out/reaper2/anim/power.py). One hand out, the other holding her bag:
// crows come up out of the bag and circle her; she points, and the flock goes to the mark the view is on (release 120) and
// gathers into a dark moon that breaks into feathers. It only shows; nothing is hurt by it, and the camera is left alone.
const DIR = '/static/draft-crows/', V = 1, WAKE = 0.28, SEND = 1.3, FLY = 1.25, FAR = 13, ARC = 0.08, FLOCK = 20, MOVE = 'attack_power';

export function createCrows({ THREE, scene, camera, maxAniso, land, drop, aim, mouth, onBurst, onWarp }) {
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
  // a picture spread over the ground, up and down its steps: how wide, how far turned
  const CUT = 40;
  function cloth(t) { const g = new THREE.PlaneGeometry(1, 1, CUT, CUT), m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: tex[t], transparent: true, depthWrite: false, opacity: 0, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -20 })); m.renderOrder = 7; m.frustumCulled = false; scene.add(m); return m; }
  function spread(m, x, z, wide, turn) { const P = m.geometry.attributes.position, c = Math.cos(turn) * wide, s = Math.sin(turn) * wide, n = CUT + 1, base = land(x, z); for (let i = 0; i < n * n; i++) { const a = (i % n) / CUT - 0.5, b = Math.floor(i / n) / CUT - 0.5, px = x + a * c - b * s, pz = z + a * s + b * c, l = land(px, pz); P.setXYZ(i, px, (l > base + 0.3 ? base : l) + 0.1 - drop(px, pz), pz); } P.needsUpdate = true; }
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
  // (release 159, the owner: "add more dark aura") while her power is on, black-violet smoke climbs round her from her feet and a dark
  // ring turns on the ground under her; it goes with her when she comes out of her shadow, and thins away a second after
  const auras = new Map(), AURA = 18;
  function aura(p, dt, onNow) {
    let a = auras.get(p); if (!a && !onNow) return; if (!a) { a = { k: 0, t: 0, ring: cloth('circle'), ring2: cloth('circle'), wisps: Array.from({ length: AURA }, (_, i) => { const m = sprite('mist', 9); m.material.color.set(i % 3 ? 0x1b0d26 : 0x3a1c52); return { m, a: (i / AURA) * 6.283 + rnd(-0.2, 0.2), r: rnd(0.24, 0.42), ph: i / AURA + rnd(0, 0.05), sp: rnd(0.45, 0.7), s: rnd(0.8, 1.2) }; }) }; a.ring.material.color.set(0x2a1240); a.ring2.material.color.set(0x120818); auras.set(p, a); }
    a.k += ((onNow ? 1 : 0) - a.k) * (1 - Math.exp(-dt * (onNow ? 5 : 1.6))); a.t += dt; const e = p.e, g = e.other ? e.z || 0 : e.up || 0, S = p.size / 1.25, k = a.k;
    for (const w of a.wisps) { const h = (a.t * w.sp + w.ph) % 1, an = w.a + a.t * 0.9 + h * 1.6, r = w.r * S * (1.1 - 0.45 * h) * (0.8 + 0.2 * k), x = e.x + Math.cos(an) * r, z = e.y + Math.sin(an) * r; w.m.position.set(x, g + (0.05 + 1.25 * h) * p.size - drop(x, z), z); w.m.scale.setScalar((0.5 + 0.55 * Math.sin(Math.PI * h)) * w.s * S); w.m.material.rotation = w.a + a.t * 0.7; w.m.material.opacity = 0.8 * k * Math.sin(Math.PI * h) ** 0.8 * clearOf(w.m.position); }
    spread(a.ring, e.x, e.y, 1.9 * S * (0.7 + 0.3 * k), a.t * 1.1); spread(a.ring2, e.x, e.y, 1.25 * S, -a.t * 1.6); a.ring.material.opacity = 0.75 * k; a.ring2.material.opacity = 0.6 * k;
    if (k < 0.01 && !onNow) { for (const o of [a.ring, a.ring2]) o.geometry.dispose(); away(a.ring, a.ring2, ...a.wisps.map((w) => w.m)); auras.delete(p); }
  }
  // (release 131, the owner: "The crow power effect should come from inside the bag she's carrying") the bag's mouth opens dark, smoke wells
  // up out of it, and one crow after another comes out of it, rises over it and goes round her
  const mp = new THREE.Vector3();
  function call(p, t, dt) {
    let c = calls.get(p); if (!c) { c = { ring: ring(), mist: [sprite('mist', 10), sprite('mist', 10), sprite('mist', 10)], crows: Array.from({ length: FLOCK }, (_, i) => ({ i, a: rnd(-0.5, 0.5), r: rnd(0.7, 1.45), h: rnd(0.75, 1.75), up: rnd(0.35, 0.75), at: WAKE + (i / FLOCK) * (SEND - 0.15 - WAKE), beat: rnd(13, 18), flap: rnd(0, 4), size: rnd(0.34, 0.56), sx: 1, sy: 0 })), dots: 0, k: 1 }; c.ring.renderOrder = 12; c.ring.material.polygonOffset = false; calls.set(p, c); }
    const e = p.e, g = e.other ? e.z || 0 : e.up || 0, S = p.size / 1.25; c.g = g;
    if (mouth && mouth(p, mp)) mp.y += drop(mp.x, mp.z); else mp.set(e.x, g + p.size * 0.4, e.y);
    const open = ease(mid((t - 0.08) / 0.4)), shut = mid((SEND + 0.1 - t) * 5), low = drop(mp.x, mp.z), from = Math.atan2(mp.z - e.y, mp.x - e.x);
    c.ring.position.set(mp.x, mp.y - low, mp.z); c.ring.rotation.y = -t * 5; c.ring.scale.setScalar((0.08 + 0.32 * open + 0.02 * Math.sin(t * 17)) * S); c.ring.material.opacity = open * shut;
    c.mist.forEach((m, i) => { const k = (t * 1.5 + i / 3) % 1; m.position.set(mp.x + 0.07 * Math.sin(t * 5 + i * 2.1), mp.y + (0.02 + 0.5 * k) * S - low, mp.z + 0.07 * Math.cos(t * 4 + i * 2.1)); m.scale.setScalar((0.22 + 0.5 * k) * S); m.material.rotation = i * 2.1 + t * 0.8; m.material.opacity = 0.85 * open * shut * Math.min(1, k * 6) * (1 - k); });
    for (const b of c.crows) {
      if (t < b.at) continue; const k = t - b.at; if (b.mx === undefined) { b.mx = mp.x; b.my = mp.y; b.mz = mp.z; }
      // out of the bag, up over it, and into its round
      const s = soft(mid(k / 0.62)), n = 1 - s, a = from + b.a + s * (0.9 + k * 4.6), ox = e.x + Math.cos(a) * b.r, oz = e.y + Math.sin(a) * b.r, oy = g + b.h * 1.1 * S + 0.07 * Math.sin(k * 7 + b.i), tx = b.mx + Math.cos(from + b.a) * 0.22, ty = b.my + b.up * 1.3 * S, tz = b.mz + Math.sin(from + b.a) * 0.22;
      crow(b, dt, n * n * b.mx + 2 * n * s * tx + s * s * ox, n * n * b.my + 2 * n * s * ty + s * s * oy, n * n * b.mz + 2 * n * s * tz + s * s * oz, b.size * (0.16 + 0.84 * ease(mid(k / 0.4))));
    }
    c.dots += dt * 34 * open; while (c.dots > 1) { c.dots--; const A = rnd(0, 6.28), r = rnd(0, 0.08), f = rnd(0.2, 0.9); feather(mp.x + Math.cos(A) * r, mp.y, mp.z + Math.sin(A) * r, Math.cos(A) * f, rnd(1.2, 2.8), Math.sin(A) * f, rnd(0.8, 1.6), rnd(0.08, 0.16)); }
  }
  function send(p, c) {
    const e = p.e, to = aim(p).clone(), d = w.set(to.x - e.x, 0, to.z - e.y), far = d.length(); d.normalize(); away(c.ring, ...c.mist); calls.delete(p);
    flocks.push({ by: p, to, far, fly: FLY * Math.min(1.7, Math.max(0.35, far / FAR)), x0: e.x, z0: e.y, y0: c.g + p.size * 0.72, dx: d.x, dz: d.z, t: 0, dots: 0, crows: c.crows.filter((b) => b.x !== undefined).map((b) => ({ ...b, fx: b.x, fy: b.y, fz: b.z, late: rnd(0, 0.22), o: rnd(0, 6.283), w: rnd(0.35, 1.25) })) });
  }
  const DIRN = (s, k) => { const go = 0.3 * k + 0.7 * (k - (k * k) / 2) * 2; return [s.x0 + (s.to.x - s.x0) * go, s.y0 + (s.to.y - s.y0) * go + s.far * ARC * Math.sin(Math.PI * go), s.z0 + (s.to.z - s.z0) * go]; };
  function burst(s, x, y, z) {
    if (onBurst) onBurst(x, z, s.by, x, z, 1.75); if (onWarp) onWarp(s.by, x, z, s.dx, s.dz); const g = land(x, z);
    const size = Math.min(1, Math.max(0.45, Math.hypot(x - s.x0, z - s.z0) / FAR)), cx = x, cz = z, up = 2.7 * size;
    // (release 120, the owner's drawing) the hit in the middle, the dark moon above it, and under it the ring of feathers on the ground
    moons.push({ x, y, z, t: 0, moon: sprite('omen', 11), hit: sprite('mist', 13), ring: y - g < 3.4 ? cloth('circle') : null, ring2: y - g < 3.4 ? cloth('circle') : null, g, size, cx, cz, cg: land(cx, cz), up, r: 2.9 * size, dots: 0, crows: s.crows.map((b) => ({ ...b, u: rnd(-0.35, 0.9) })) });
    for (let i = 0; i < 64; i++) { const A = rnd(0, 6.28), u = rnd(-0.6, 1), r = Math.sqrt(1 - u * u), f = rnd(2, 7); feather(x, i % 4 ? y + up : y, z, Math.cos(A) * r * f, u * f, Math.sin(A) * r * f, rnd(1.5, 3), rnd(0.16, 0.32)); }
  }
  // (release 139, the owner: "miss or hit she teleports to that location") she goes into her shadow in one place and comes out of it in another
  const puffs = [];
  function puff(x, y, z, size) {
    if (!on) return; const r = cloth('circle'); puffs.push({ x, y, z, size, t: 0, r, m: Array.from({ length: 5 }, (_, i) => { const s = sprite('mist', 13); s.material.rotation = rnd(0, 6.28); return { s, a: i * 1.257 + rnd(-0.3, 0.3), h: 0.12 + 0.19 * i }; }) });
    for (let i = 0; i < 30; i++) { const A = rnd(0, 6.28), f = rnd(0.6, 2.4); feather(x + Math.cos(A) * 0.2, y + rnd(0.1, 1) * size, z + Math.sin(A) * 0.2, Math.cos(A) * f, rnd(0.6, 3), Math.sin(A) * f, rnd(0.8, 1.7), rnd(0.1, 0.24)); }
  }
  function puffing(dt) {
    for (let i = puffs.length - 1; i >= 0; i--) {
      const b = puffs[i], k = (b.t += dt) / 0.75; if (k >= 1) { away(b.r, ...b.m.map((x) => x.s)); b.r.geometry.dispose(); puffs.splice(i, 1); continue; }
      const o = Math.min(1, k * 14) * (1 - k * k); for (const x of b.m) { const r = (0.1 + 0.3 * ease(k)) * b.size; x.s.position.set(b.x + Math.cos(x.a + k * 2) * r, b.y + (x.h + 0.25 * k) * b.size - drop(b.x, b.z), b.z + Math.sin(x.a + k * 2) * r); x.s.scale.setScalar((0.85 + 0.5 * ease(k)) * b.size); x.s.material.rotation += dt * 1.5; x.s.material.opacity = o; }
      spread(b.r, b.x, b.z, (0.6 + 1.5 * ease(k)) * b.size, -k * 3); b.r.material.opacity = o;
    }
  }
  function update(people, dt) {
    const mine = people.filter((p) => p.c.id === 'reaper'); if (mine.length) start().catch(() => {}); if (!on) return;
    right.set(1, 0, 0).applyQuaternion(camera.quaternion); up.set(0, 1, 0).applyQuaternion(camera.quaternion);
    for (const p of mine) {
      const act = p.body && p.acts && p.acts[MOVE], t = act && p.hit && p.hit.mv === MOVE ? p.hit.t : -1, c = calls.get(p);
      if (t >= 0 && t < SEND) call(p, t, dt); else if (c && t >= SEND) send(p, c);
    }
    for (const p of mine) aura(p, dt, !!(p.hit && p.hit.mv === MOVE && p.model && p.model.visible !== false && !p.warp));
    for (const [p] of auras) if (!mine.includes(p)) aura(p, people.includes(p) ? dt : 10, false);
    for (const [p, c] of calls) if (!(p.hit && p.hit.mv === MOVE && people.includes(p))) { c.k -= dt * 4; for (const o of [c.ring, ...c.mist]) o.material.opacity *= Math.max(0, c.k); if (c.k <= 0) { away(c.ring, ...c.mist); calls.delete(p); } }
    for (let i = flocks.length - 1; i >= 0; i--) {
      const s = flocks[i]; s.t += dt; const lead = mid(s.t / s.fly), [lx, ly, lz] = DIRN(s, lead);
      for (const b of s.crows) { const k = mid((s.t - b.late) / s.fly), [x, y, z] = DIRN(s, k), j = soft(mid(s.t / 0.4)), a = b.o + s.t * 4.2, r = b.w * (1 - 0.55 * k); crow(b, dt, b.fx + (x - s.dz * Math.cos(a) * r - b.fx) * j, b.fy + (y + Math.sin(a) * r * 0.8 - b.fy) * j, b.fz + (z + s.dx * Math.cos(a) * r - b.fz) * j, b.size * (1 + 0.5 * k)); }
      s.dots += dt * 26; while (s.dots > 1) { s.dots--; feather(lx + rnd(-0.6, 0.6), ly + rnd(-0.5, 0.5), lz + rnd(-0.6, 0.6), rnd(-0.6, 0.6), rnd(-0.2, 0.8), rnd(-0.6, 0.6), rnd(1, 2), rnd(0.12, 0.2)); }
      if (s.t >= s.fly + 0.12 || (s.t > 0.1 && land(lx + s.dx * 0.3, lz + s.dz * 0.3) > ly + 0.1)) { burst(s, lx, ly, lz); flocks.splice(i, 1); }
    }
    for (let i = moons.length - 1; i >= 0; i--) {
      const b = moons[i]; b.t += dt; const k = ease(mid(b.t / 0.35)), out = mid((b.t - 0.75) / 0.6); const size = (0.6 + 3.7 * k) * (1 + 0.08 * b.t) * b.size; v.set(b.x, b.y + b.up * k - drop(b.x, b.z), b.z);
      b.moon.position.copy(v); b.moon.scale.setScalar(size); b.moon.material.rotation = -b.t * 0.9; b.moon.material.opacity = (1 - out) * clearOf(v);
      for (const c of b.crows) { const a = c.o + b.t * 2.2, r = (1 + 4 * ease(mid(b.t / 1.3))) * b.size; crow(c, dt, b.x + Math.cos(a) * r, b.y + b.up * k + c.u * r * 0.7 + b.t * 0.5, b.z + Math.sin(a) * r, c.size * 1.5 * (1 - out)); }
      const h = mid(b.t / 0.4); b.hit.position.set(b.x, b.y + 0.2 - drop(b.x, b.z), b.z); b.hit.scale.setScalar((0.6 + 2 * ease(h)) * b.size); b.hit.material.opacity = (1 - h) * clearOf(b.hit.position);
      if (b.ring) {
        const r = ease(mid(b.t / 0.45)), f = mid(b.t * 10) * (1 - mid((b.t - 0.9) / 0.5)); const wide = 2 * b.r * (0.25 + 0.75 * r); spread(b.ring, b.cx, b.cz, wide, -b.t * 1.3); spread(b.ring2, b.cx, b.cz, wide * 0.62, 1 + b.t * 1.1); b.ring.material.opacity = f; b.ring2.material.opacity = 0.8 * f;
        b.dots += dt * 34 * f; while (b.dots > 1) { b.dots--; const A = rnd(0, 6.28), R = b.r * Math.sqrt(Math.random()) * r; feather(b.cx + Math.cos(A) * R, b.cg + 0.1, b.cz + Math.sin(A) * R, -Math.sin(A) * 0.8, rnd(1.2, 3), Math.cos(A) * 0.8, rnd(0.8, 1.5), rnd(0.14, 0.24)); }
      }
      if (b.t > 1.4) { for (const o of [b.ring, b.ring2]) if (o) o.geometry.dispose(); away(b.moon, b.hit, b.ring, b.ring2); moons.splice(i, 1); }
    }
    puffing(dt); feathers(dt); fly();
  }
  return { update, puff, count: () => ({ calls: calls.size, flocks: flocks.length, moons: moons.length, feathers: plumes.reduce((n, f) => n + f.list.length, 0) }) };
}
