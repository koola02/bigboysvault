// The White Emissary (the owner, 12 Dec 2026): what makes her more than a model that plays its moves.
// 1. She was drawn from eight sides and has a shape to go with each (3d/out/white_emissary); the side the camera is on says which, two at a time.
// 2. Her hair, veil, capes, long sleeves, skirt, cords and bow hang on chains of bones that nothing plays: what she does moves them, with weight and air.
//    Her legs push the skirt, and neighbouring folds go together. (GPTcode reports "Robed character cloth and hover animation": the body first, the cloth after it;
//    it goes on for a moment when she stops; a fixed step, so it moves the same on a slow phone.)
// 3. Her four shadows are made the same way: each file says which sides it was drawn from (VIEW_ANGLES), which bones are cloth (spring_layers) and where the last ones end (tips).
const RAD = Math.PI / 180, STEP = 1 / 90;
// K: how hard it comes back to where she carries it, In: how soon it rests, air: how the air holds it, soft: how much looser each next joint is,
// far: how far it may swing from its place (radians), wind: its breath (how far, how quick), near: what neighbours share, ring: the last is beside the first
const SWING = {
  hb: { K: 74, In: 6.5, air: 2.6, soft: 0.3, far: 0.7, wind: [0.5, 1.1], near: 0.18, back: 0.04 },
  lk: { K: 84, In: 7, air: 2.2, soft: 0.28, far: 0.42, wind: [0.45, 1.3], near: 0 },
  vl: { K: 70, In: 6, air: 2.6, soft: 0.28, far: 0.48, wind: [0.7, 1.0], near: 0.22, ring: true },
  sk: { K: 74, In: 7.0, air: 2.1, soft: 0.26, far: 0.5, wind: [0.45, 0.9], near: 0.25, ring: true, legs: true },
  sl: { K: 60, In: 6.0, air: 2.9, soft: 0.2, far: 0.9, wind: [0.4, 1.0], near: 1.3, back: 0.07 },
  cp: { K: 90, In: 7.5, air: 2.2, soft: 0.2, far: 0.7, wind: [0.35, 1.1], near: 0.25, arms: true },
  cd: { K: 66, In: 5.0, air: 2.6, soft: 0.2, far: 0.8, wind: [0.4, 1.2], near: 0.1, legs: true },
  bt: { K: 62, In: 5.0, air: 2.8, soft: 0.2, far: 0.8, wind: [0.5, 1.2], near: 0.1, back: 0.02 } };      // back: it hangs behind her, and swings forward of its place no further than this, or it would go into her back
// (a shadow's cloth is worked out in its moves already, legs and all: the swing only adds a little when it turns or stops)
// cloth of a kind not named above goes as a skirt does when it is closed all round, as a cape when it isn't; a file can say its own numbers (spring_layers: swing)
const swingOf = (n, l) => { const b = SWING[n] || SWING[n.slice(0, 2)] || (l && l.ring ? SWING.sk : SWING.cp); return l ? { ...b, K: b.K * 2.4, In: b.In * 1.8, far: b.far * 0.35, wind: [b.wind[0] * 0.5, b.wind[1]], ring: l.ring === undefined ? b.ring : !!l.ring, legs: l.legs === undefined ? b.legs || !!l.ring : !!l.legs, ...(l.swing || {}) } : b; };
// What the air does to it (the owner, 12 Dec 2026: "they look so flat and no real movement with volume"). Going steadily nothing pulls at a spring any more and all of it would settle into one
// still shape; real cloth never does: the air gets under it and waves run down it, from where it hangs to its edge, later and wider the further down, and no two folds together.
// A: how far the waves turn each joint (radians: the first joint, the last), k: how much later the last joint is than the first (radians), f: waves a second, step: how far apart two neighbours are,
// lift: up and back from where she carries it (first joint, last), fan: the middle ones higher than the outer ones (hair: a mane, not a strip), open: how far it stands out round (a pocket of air),
// puff: how much the pocket breathes, fall: how far it flies up as she comes down, still: how much of the waves is left when she stands
const AIR = {
  hb: { A: [0.14, 0.62], k: 2.5, f: 1.45, step: 0.8, lift: [0.42, 0.02], fan: 0.42, side: 0.5, open: 0, puff: 0, fall: 0.6, still: 0.06 },
  lk: { A: [0.05, 0.4], k: 2.2, f: 1.7, step: 2.1, lift: [0.05, 0.05], fan: 0, side: 0.35, open: 0, puff: 0, fall: 0.6, still: 0.05 },
  vl: { A: [0.1, 0.55], k: 2.2, f: 1.3, step: 0.95, lift: [0.6, -0.15], fan: 0, side: 0.25, open: 0.28, puff: 0.2, fall: 0.8, still: 0.05, rear: 0.85 },
  sk: { A: [0.05, 0.36], k: 2.3, f: 1.15, step: 1.0, lift: [0.2, 0.6], fan: 0, side: 0.3, open: 0.12, puff: 0.12, fall: 0.5, still: 0.05, rear: 0.8 },
  sl: { A: [0.1, 0.5], k: 2.3, f: 1.3, step: 0.55, lift: [0.2, 0.4], fan: 0, side: 0.35, open: 0.16, puff: 0.14, fall: 0.5, still: 0.05 },
  cp: { A: [0.05, 0.26], k: 1.4, f: 1.6, step: 0.9, lift: [0.12, 0.25], fan: 0, side: 0.2, open: 0.05, puff: 0.05, fall: 0.35, still: 0.04 },
  cd: { A: [0.12, 0.6], k: 2.4, f: 1.8, step: 1.9, lift: [0, 0.25], fan: 0, side: 0.5, open: 0, puff: 0, fall: 0.4, still: 0.06 },
  bt: { A: [0.14, 0.6], k: 2.0, f: 1.55, step: 2.3, lift: [0.35, 0.25], fan: 0.1, side: 0.5, open: 0, puff: 0, fall: 0.7, still: 0.06 } };
// what she does raises a wind of its own: [from, till (seconds into the move), how strong, how much of it blows up from the ground]
const GUST = { attack_fan: [0.12, 0.75, 0.55, 0.05], attack_catch: [0.05, 0.4, 0.3, 0], attack_call: [0.15, 0.85, 0.75, 0.45], attack_power: [0.2, 1.45, 1.1, 0.8] };
// the sides she is drawn from (degrees round her, 0 in front), in order
const SIDES = [[-180, 'B'], [-130, 'K'], [-90, 'S'], [-20, 'Tm'], [0, ''], [20, 'T'], [90, 'Sm'], [130, 'Km'], [180, 'B']];

export function createEmissary({ THREE }) {
  const V = () => new THREE.Vector3(), Q = () => new THREE.Quaternion(), all = new WeakMap(), v = V(), w = V(), u = V(), d0 = V(), d1 = V(), q = Q(), q2 = Q(), qp = Q(), sc = V();
  function build(p) {
    const by = {}; let ex = {}; p.body.traverse((o) => { if (o.isBone) by[o.name] = o; if (o.userData && (o.userData.VIEW_ANGLES || o.userData.head_views || o.userData.tips)) ex = o.userData; });
    if (!ex.VIEW_ANGLES && ex.head_views) ex = { ...ex, VIEW_ANGLES: ex.head_views }; const table = (T) => { const l = Object.entries(T).map(([k, a]) => [a, k]); if (!l.some(([a]) => Math.abs(a) < 3)) l.push([0, '']); l.sort((a, b) => a[0] - b[0]); const A = l[0], Z = l[l.length - 1]; if (Z[0] - 360 < A[0] - 1) l.unshift([Z[0] - 360, Z[1]]); if (A[0] + 360 > Z[0] + 1) l.push([A[0] + 360, A[1]]); return l; }, sides = ex.VIEW_ANGLES ? table(ex.VIEW_ANGLES) : SIDES, robe = ex.body_views ? table(ex.body_views) : null;      // (the Veiled Warlock's robe was drawn from other angles than her head)
    const L = ex.spring_layers || null, names = L ? Object.keys(L).sort((a, b) => b.length - a.length) : ['hb', 'lk', 'vl', 'sk', 'slL', 'slR', 'cpL', 'cpR', 'cd', 'bt'], first = new RegExp(`^(${names.join('|')})_?(\\d+)_?(a|0)$`), tips = ex.tips || {};
    const s = { by, sides, robe, chains: [], morphs: [], last: V(), first: true, left: 0, t: Math.random() * 60, k: 1, soft: L ? 0.4 : 1 };
    for (const n of Object.keys(by)) { const m = first.exec(n); if (!m) continue;
      const bones = []; for (let b = by[n]; b; b = b.children.find((o) => o.isBone && o.name.startsWith(m[1]))) bones.push(b);
      s.chains.push({ group: m[1], i: +m[2], o: swingOf(m[1], L && L[m[1]]), air: AIR[m[1]] || AIR[m[1].slice(0, 2)] || null, td: bones.map(V), bones, q0: bones.map((b) => b.quaternion.clone()), end: bones.map((b, j) => (bones[j + 1] ? bones[j + 1].position.clone() : tips[b.name] ? new THREE.Vector3().fromArray(tips[b.name]) : b.position.clone())), x: bones.map(V), v: bones.map(V), t: bones.map(V), was: bones.map(V), tv: bones.map(V), o0: bones.map(V), root: V() }); }
    for (const c of s.chains) { c.p = []; c.len = c.end.map((e) => e.length()); c.dir = c.end.map((e) => e.clone().normalize()); }
    s.chains.sort((a, b) => (a.group === b.group ? a.i - b.i : a.group < b.group ? -1 : 1));
    for (const c of s.chains) { const g = s.chains.filter((x) => x.group === c.group), j = g.indexOf(c); c.l = g[j - 1] || (c.o.ring ? g[g.length - 1] : null); c.r = g[j + 1] || (c.o.ring ? g[0] : null); c.n = g.length; c.j = j; c.mates = g; c.out = V(); c.turn = Math.random() * 6; }
    s.walls = []; for (const g of ['slL', 'slR']) { const l = s.chains.filter((c) => c.group === g); if (l.length === 5) s.walls.push([l[0], l[4]], [l[1], l[3]]); }
    p.body.traverse((o) => { if (o.morphTargetDictionary && o.morphTargetInfluences) s.morphs.push(o); });
    p.body.traverse((o) => { if (/^HandOpen/.test(o.name)) o.visible = false; });      // (the hand without her fan: draft-shades.js shows it while the fan is away)
    // what is under her clothes is drawn as if it lay a little deeper than it does: no knee or elbow ever shows as a patch on the cloth over it
    if (!L) p.body.traverse((o) => { const m = o.isMesh && o.material; if (m && m.name === 'Body' && !m.polygonOffset) { m.polygonOffset = true; m.polygonOffsetFactor = 0; m.polygonOffsetUnits = 9000; m.needsUpdate = true; } });
    s.legs = [['thigh_L', 'shin_L', 0.085], ['thigh_R', 'shin_R', 0.085], ['shin_L', 'foot_L', 0.09], ['shin_R', 'foot_R', 0.09]].filter(([a, b]) => by[a] && by[b]).map(([a, b, r]) => ({ a: by[a], b: by[b], r, p: V(), q: V() }));
    s.thighs = s.chains.some((c) => c.o.legs && c.group === 'sk') && !L ? ['thigh_L', 'thigh_R'].filter((n) => by[n]).map((n) => ({ b: by[n], q0: by[n].quaternion.clone(), q1: by[n.replace('thigh', 'shin')].quaternion.clone(), h: V(), kn: V(), an: V(), a: 0, c: 0, F: [0, 1, 2, 3].map(() => [0, 0]), B: [0, 1, 2, 3].map(() => [0, 0]), shin: by[n.replace('thigh', 'shin')], foot: by[n.replace('thigh', 'foot')] })) : []; s.trail = 0;
    // where the hem really is below the last joint of each fold: read off the skirt itself
    if (s.thighs.length) { const low = new Map(s.chains.filter((c) => c.group === 'sk').map((c) => [c.bones[c.bones.length - 1], { c, y: Infinity, l: [] }])), B = new THREE.Matrix4();
      p.body.traverse((o) => { if (!o.isSkinnedMesh || !o.geometry.attributes.skinIndex || (o.material && o.material.name !== 'LowNew')) return; const G = o.geometry.attributes, N = o.skeleton.bones.map((b) => low.get(b)); for (let i = 0; i < G.position.count; i++) for (let j = 0; j < 4; j++) { const e = N[G.skinIndex.getComponent(i, j)]; if (!e || G.skinWeight.getComponent(i, j) < 0.4) continue; const P = new THREE.Vector3().fromBufferAttribute(G.position, i).applyMatrix4(o.bindMatrix), y = P.y; B.copy(o.skeleton.boneInverses[o.skeleton.bones.indexOf(e.c.bones[e.c.bones.length - 1])]); P.applyMatrix4(B); e.l.push([y, P]); e.y = Math.min(e.y, y); } });
      for (const e of low.values()) { const l = e.l.filter(([y]) => y < e.y + 0.04); if (l.length) { e.c.hem = V(); for (const [, P] of l) e.c.hem.add(P); e.c.hem.multiplyScalar(1 / l.length); e.c.hp = V(); } } }
    s.arms = [['uarm_L', 'farm_L', 0.066], ['uarm_R', 'farm_R', 0.066]].filter(([a, b]) => by[a] && by[b]).map(([a, b, r]) => ({ a: by[a], b: by[b], r, p: V(), q: V() }));      // what lifts the capes
    return s;
  }
  // how fast she goes, up or down, and what wind that makes; the waves' own clock runs with it, so nothing jumps as she speeds up
  function wind(s, p, dt, jumped) {
    const r = s.last; if (!s.rp) { s.rp = V().copy(r); s.go = s.down = s.rise = s.gust = s.lifts = 0; s.ph = Math.random() * 50; } const d = jumped || dt < 1e-4 ? 0 : 1 / dt, vx = (r.x - s.rp.x) * d, vz = (r.z - s.rp.z) * d, y1 = (r.y - s.rp.y) * d, vy = Math.abs(y1) > 8 ? 0 : y1; s.rp.copy(r);
    const to = (a, b, q) => a + (b - a) * (1 - Math.exp(-dt * q)); s.go = to(s.go, Math.min(1.1, Math.max(0, Math.hypot(vx, vz) - 0.5) / 4.2), 5); s.down = to(s.down, Math.min(1, Math.max(0, (-vy - 0.3) / 3)), vy < -0.5 ? 12 : 4.5); s.rise = to(s.rise, Math.min(1, Math.max(0, vy / 4)), 9);
    const g = p.hit && GUST[p.hit.mv]; let x = 0, y = 0; if (g) { const t = p.hit.t; x = Math.min(1, Math.max(0, (t - g[0]) / 0.16)) * Math.min(1, Math.max(0, (g[1] - t) / 0.3 + 1)) * g[2]; y = x * g[3]; } s.gust = to(s.gust, x, x > s.gust ? 14 : 3.2); s.lifts = to(s.lifts, y, y > s.lifts ? 9 : 2.6);
    s.ph += dt * (0.55 + 0.45 * Math.min(1, s.go + s.gust) + 0.25 * s.down);
  }
  // where the air would have each joint, from where her body carries it
  function blow(s, c, fx, fz) {
    const a = c.air; if (!a || s.calmAir) return; const N = c.bones.length, much = Math.min(1.25, s.go + s.gust * 0.8 + s.down * 0.6), amp = (a.still + (1 - a.still) * much) * s.soft, T = s.ph * 6.283, ph = c.i * a.step + (c.group.endsWith('R') ? 1.7 : 0);
    // gusts: the wind itself is never even, and comes to one side before the other
    const gu = 0.78 + 0.3 * Math.sin(T * 0.23 + c.i * 0.5) * Math.sin(T * 0.11 + 1.3), mid = c.n > 1 ? 1 - Math.abs((2 * c.j) / (c.n - 1) - 1) : 0.5;
    c.out.set(0, 0, 0); if (a.open || s.down || s.lifts) { for (const m of c.mates) c.out.add(m.root); c.out.multiplyScalar(-1 / c.n).add(c.root); if (c.n < 3) c.out.set(0, 0, 0); } const rear = a.rear ? Math.max(0, Math.min(1, 0.5 - ((c.out.x * fx + c.out.z * fz) / (c.out.length() || 1)) * 0.62)) : 1, keep = a.rear ? 1 - a.rear + a.rear * rear : 1;
    let px = c.root.x, py = c.root.y, pz = c.root.z, ox = px, oy = py, oz = pz;
    for (let j = 0; j < N; j++) { const X = c.t[j], tx = X.x, ty = X.y, tz = X.z; let dx = tx - ox, dy = ty - oy, dz = tz - oz; ox = tx; oy = ty; oz = tz; const L = Math.hypot(dx, dy, dz) || 1e-6; dx /= L; dy /= L; dz /= L;
      const e = N > 1 ? j / (N - 1) : 1, A = (a.A[0] + (a.A[1] - a.A[0]) * e) * amp * gu * keep, q = T * a.f - a.k * e + ph, w1 = Math.sin(q) + 0.42 * Math.sin(q * 1.73 - a.k * e * 0.8 + c.i * 2.1), w2 = Math.cos(q * 0.81 + c.i * 1.1);
      const up = (w1 * A + ((a.lift[0] * (0.5 + 0.5 * keep) * (1 - e) + a.lift[1] * e * keep) * s.go + a.fan * (mid - 0.45) * s.go * (1 - 0.5 * e)) * s.soft * s.soft), sw = w2 * A * a.side;
      // up and back: the turn about the axis across her (hanging cloth goes back, streaming cloth goes up)
      const nx = -fx * -dy * 1 + 0, ny = -(dx * fx + dz * fz), nz = -fz * -dy;
      let ex = nx * up + fz * sw, ey = ny * up, ez = nz * up - fx * sw;
      // open: it stands out from the middle of its ring and breathes; coming down the air is caught under it
      if (c.n > 2) { const O = c.out, l = O.x * dx + O.y * dy + O.z * dz, rx = O.x - l * dx, ry = O.y - l * dy, rz = O.z - l * dz, R = Math.hypot(rx, ry, rz) || 1, b = (a.open + a.puff * Math.sin(T * a.f * 0.5 + c.i * 0.35 - e * 1.2)) * much * s.soft * keep * (1 - 0.35 * e) + (s.down * a.fall * 0.55 + s.lifts * 0.3) * (0.5 + 0.5 * e); ex += (rx / R) * b; ey += (ry / R) * b; ez += (rz / R) * b; }
      ey += (s.down * a.fall + s.lifts * a.fall * 0.7) * (0.45 + 0.55 * e) * s.soft * keep - s.rise * 0.12 * e * s.go;
      dx += ex; dy += ey; dz += ez; const M = Math.hypot(dx, dy, dz) || 1; dx /= M; dy /= M; dz /= M; c.td[j].set(dx, dy, dz); px += dx * L; py += dy * L; pz += dz * L; if (c.o.legs && s.turn > 0.01) X.set(px + (tx - px) * s.turn, py + (ty - py) * s.turn, pz + (tz - pz) * s.turn); else X.set(px, py, pz); }
  }
  // the swing is laid over what her moves do with those bones; before the next moment of the move it is taken off again
  function before(p) { const s = all.get(p); if (s) for (const c of s.chains) for (let j = 0; j < c.bones.length; j++) c.bones[j].quaternion.copy(c.q0[j]); if (s && s.trail) for (const t of s.thighs) { t.b.quaternion.copy(t.q0); t.shin.quaternion.copy(t.q1); } }
  function sides(s, p, camera) {
    v.copy(camera.position); p.body.worldToLocal(v); const a = Math.atan2(v.x, v.z) / RAD; for (const S of s.robe ? [s.sides, s.robe] : [s.sides]) { let i = 0; while (i < S.length - 2 && a > S[i + 1][0]) i++;
    const [a0, k0] = S[i], [a1, k1] = S[i + 1]; let t = Math.min(1, Math.max(0, (a - a0) / (a1 - a0))); t = t * t * (3 - 2 * t);
    for (const o of s.morphs) { const D = o.morphTargetDictionary, I = o.morphTargetInfluences; for (const [, n] of S) if (D[n] !== undefined) I[D[n]] = 0; if (D[k0] !== undefined) I[D[k0]] += 1 - t; if (D[k1] !== undefined) I[D[k1]] += t; } }
  }
  const seg = (P, a, b, out) => { out.subVectors(b, a); const L = out.lengthSq(), t = L > 1e-9 ? Math.min(1, Math.max(0, ((P.x - a.x) * out.x + (P.y - a.y) * out.y + (P.z - a.z) * out.z) / L)) : 0; return out.multiplyScalar(t).add(a); };
  function update(p, dt, camera) {
    if (!p.body) return; let s = all.get(p); if (!s || s.of !== p.body) { s = build(p); s.of = p.body; all.set(p, s); }
    if (camera) sides(s, p, camera);
    dt = Math.min(dt, 0.1); s.t += dt; p.body.updateMatrixWorld(true); p.body.getWorldScale(sc); const k = s.k = sc.x;
    // her left sleeve has two shapes: drawn on a bent arm, and hanging from an arm that hangs (HL); how far the forearm points down her body says which
    const by = s.by; if (s.hang === undefined) { s.hang = s.morphs.filter((o) => o.morphTargetDictionary.HL !== undefined); if (!(by.farm_L && by.hand_L && by.chest && by.neck)) s.hang = []; }
    if (s.hang.length) { const at = (b, o) => o.setFromMatrixPosition(b.matrixWorld); at(by.hand_L, d0).sub(at(by.farm_L, v)).normalize(); at(by.chest, d1).sub(at(by.neck, v)).normalize(); let h = Math.min(1, Math.max(0, (d0.dot(d1) - 0.45) / 0.33)); h = h * h * (3 - 2 * h); for (const o of s.hang) o.morphTargetInfluences[o.morphTargetDictionary.HL] = h; }
    const at = v.setFromMatrixPosition(s.by.hips.matrixWorld), jumped = s.first || at.distanceTo(s.last) > 1.4 * Math.max(1, dt * 20), dy = s.first ? 0 : at.y - s.last.y, top = 2.6 * k * dt, hop = dy - Math.max(-top, Math.min(top, dy)); s.last.copy(at); s.first = false;
    // up or down a step in one go: the cloth goes with her, it isn't left behind at the old height (her legs never show through the skirt on stairs and stones)
    wind(s, p, dt, jumped); if (hop && !jumped) for (const c of s.chains) for (let j = 0; j < c.bones.length; j++) { c.x[j].y += hop; c.t[j].y += hop; }
    u.setFromMatrixColumn(p.body.matrixWorld, 2); const fl = Math.hypot(u.x, u.z) || 1, fx = u.x / fl, fz = u.z / fl;      // the way she faces
    { const w = Math.atan2(fx, fz), r = s.yaw === undefined || jumped || dt < 1e-4 ? 0 : Math.abs(Math.atan2(Math.sin(w - s.yaw), Math.cos(w - s.yaw))) / dt; s.yaw = w; const g = Math.min(1, Math.max(0, (r - 1.5) / 4)); s.turn = g > (s.turn || 0) ? g : (s.turn || 0) + (g - (s.turn || 0)) * (1 - Math.exp(-dt * 4)); }
    // where her body carries each joint now
    for (const c of s.chains) { c.root.setFromMatrixPosition(c.bones[0].matrixWorld); c.bones.forEach((b, j) => { c.q0[j].copy(b.quaternion); c.was[j].copy(c.t[j]); c.t[j].copy(c.end[j]).applyMatrix4(b.matrixWorld); }); blow(s, c, fx, fz); c.bones.forEach((b, j) => { if (jumped) { c.was[j].copy(c.t[j]); c.x[j].copy(c.t[j]); c.v[j].set(0, 0, 0); } c.tv[j].subVectors(c.t[j], c.was[j]).multiplyScalar(dt > 1e-4 ? 1 / dt : 0); }); }
    for (const l of [...s.legs, ...s.arms]) { l.p.setFromMatrixPosition(l.a.matrixWorld); l.q.setFromMatrixPosition(l.b.matrixWorld); }
    s.left = Math.min(s.left + dt, 0.1); const n = Math.floor(s.left / STEP); s.left -= n * STEP;
    for (let i = 0; i < n; i++) {
      const tt = s.t - (n - i) * STEP, f = (i + 1) / n;
      for (const c of s.chains) { const o = c.o, N = c.bones.length;
        for (let j = 0; j < N; j++) {
          const K = o.K * (1 - o.soft * j), X = c.x[j], U = c.v[j], T = w.lerpVectors(c.was[j], c.t[j], f), e = (j + 1) / N, A = tt * o.wind[1] * 2.1 + c.i * 1.7 + j * 0.6, g = o.wind[0] * k * e * (0.6 + 0.4 * Math.sin(tt * 0.7 + c.i));
          // back to its place; resting with her; held by the air; a breath of wind
          U.x += STEP * (K * (T.x - X.x) + o.In * (c.tv[j].x - U.x) + o.air * (g * Math.sin(A) - U.x)); U.y += STEP * (K * (T.y - X.y) + o.In * (c.tv[j].y - U.y) + o.air * (g * 0.3 * Math.sin(A * 1.3) + c.tv[j].y * 0.6 - U.y)); U.z += STEP * (K * (T.z - X.z) + o.In * (c.tv[j].z - U.z) + o.air * (g * Math.cos(A * 0.8) - U.z));
          X.addScaledVector(U, STEP);
        } }
      // neighbours go together: what one is off its place, the next is a little too
      for (const c of s.chains) if (c.o.near && (c.l || c.r)) for (let j = 0; j < c.bones.length; j++) { u.set(0, 0, 0); let m = 0; for (const b of [c.l, c.r]) if (b && b.x[j]) { u.add(b.x[j]).sub(b.t[j]); m++; } if (!m) continue; u.multiplyScalar(1 / m).sub(c.x[j]).add(c.t[j]); c.x[j].addScaledVector(u, c.o.near * 0.12); }
      // a sleeve is a bag with two walls: the back one stays behind the front one
      for (const [a, b] of s.walls) for (let j = 0; j < a.bones.length; j++) { u.subVectors(b.t[j], a.t[j]); const L = u.length(); if (L < 1e-5) continue; u.multiplyScalar(1 / L); const g = 0.95 * L - (b.x[j].x - a.x[j].x) * u.x - (b.x[j].y - a.x[j].y) * u.y - (b.x[j].z - a.x[j].z) * u.z; if (g > 0) { a.x[j].addScaledVector(u, -g * 0.5); b.x[j].addScaledVector(u, g * 0.5); } }
      for (const c of s.chains) { const o = c.o; let a = c.root; for (let j = 0; j < c.bones.length; j++) { const X = c.x[j];
        if (o.legs || o.arms) for (const l of o.arms ? s.arms : s.legs) { seg(X, l.p, l.q, u); d0.subVectors(X, u); const r = l.r * k, L = d0.length(); if (L < r && L > 1e-6) { X.addScaledVector(d0, (r - L) / L); c.v[j].multiplyScalar(0.9); } }
        // she stops dead and her skirt swings on, but not out past her own legs: ahead of its place it goes a hand's breadth at most (behind her it trails as it likes)
        if (o.legs || o.back) { const T = c.t[j], a1 = (X.x - T.x) * fx + (X.z - T.z) * fz, m = (o.back || 0.06) * k; if (a1 > m) { X.x -= (a1 - m) * fx; X.z -= (a1 - m) * fz; const b = (c.v[j].x - c.tv[j].x) * fx + (c.v[j].z - c.tv[j].z) * fz; if (b > 0) { c.v[j].x -= b * fx; c.v[j].z -= b * fz; } } }
        // she turns on the spot: the skirt swings round after her, sideways no further than her legs leave it room
        if (o.legs && s.thighs.length) { const T = c.t[j], b1 = (X.x - T.x) * fz - (X.z - T.z) * fx, m = 0.035 * (j + 1) * k; if (Math.abs(b1) > m) { const g = b1 - Math.sign(b1) * m; X.x -= g * fz; X.z += g * fx; const b = (c.v[j].x - c.tv[j].x) * fz - (c.v[j].z - c.tv[j].z) * fx; if (b * b1 > 0) { c.v[j].x -= b * fz; c.v[j].z += b * fx; } } }
        // as long as it is
        d0.subVectors(X, a); const L = d0.length() || 1e-6; X.copy(a).addScaledVector(d0, (c.len[j] * k) / L); a = X; } }
    }
    // the bones follow
    for (const c of s.chains) { let a = c.root; const par = c.bones[0].parent; par.getWorldQuaternion(qp);
      for (let j = 0; j < c.bones.length; j++) { const b = c.bones[j]; q.copy(qp).multiply(b.quaternion); d0.copy(c.dir[j]).applyQuaternion(q); d1.subVectors(c.x[j], a).normalize(); const bl = c.air && !s.calmAir; if (bl) { q2.setFromUnitVectors(d0, c.td[j]); q.premultiply(q2); d0.copy(c.td[j]); } const ang = d0.angleTo(d1), far = c.o.far * (j ? 0.8 : 1);
        q2.setFromUnitVectors(d0, d1); if (ang > 1e-4) q2.slerp(qI, 1 - far * Math.tanh(ang / far) / ang);   /* the further it swings the harder it is held: never a hard stop */ q.premultiply(q2); b.quaternion.copy(qp).invert().multiply(q); qp.copy(q); u.copy(c.dir[j]).applyQuaternion(q); a = v1.copy(a).addScaledVector(u, c.len[j] * k); (c.p[j] = c.p[j] || V()).copy(a); }
    }
    // her legs stay inside her skirt. Seen from her side, the front and the back of the skirt are two lines where each leg is; the smallest turn of thigh and knee is looked for
    // that keeps knee, calf and boot between them, starting from the turn it had the moment before: nothing jumps, and a knee never bends the wrong way
    if (s.thighs.length) {
      s.trail = 1; const sk = s.sk || (s.sk = s.chains.filter((c) => c.group === 'sk')), M = sk.length, ex = fz, ez = -fx, FR = [9, 10, 11, 0, 1, 2, 3], BK = [9, 8, 7, 6, 5, 4, 3];
      for (const c of sk) if (c.hem) { const b = c.bones[c.bones.length - 1]; b.updateWorldMatrix(true, false); c.hp.copy(c.hem).applyMatrix4(b.matrixWorld); }
      const pt = (c, j) => (j ? (j === 3 && c.hp ? c.hp : c.p[j - 1]) : c.root), O = s.last, side = (P) => (P.x - O.x) * ex + (P.z - O.z) * ez, fwd = (P) => (P.x - O.x) * fx + (P.z - O.z) * fz;
      const line = (L, j, X, out) => { let A = null, sa = 0; for (let i = 0; i < L.length; i++) { const B = pt(sk[L[i]], j), sb = side(B); if (A && (X <= sb || i === L.length - 1)) { const t = Math.min(1, Math.max(0, (X - sa) / Math.max(1e-5, sb - sa))); out[0] = fwd(A) + (fwd(B) - fwd(A)) * t; out[1] = A.y + (B.y - A.y) * t; return; } A = B; sa = sb; } };
      // how far inside a line (F: 1 the front, -1 the back) a point is; past the hem it is free
      const inside = (L, x, y, F) => { let best = 1e9, r = 1; for (let j = 0; j < 3; j++) { const A = L[j], B = L[j + 1], ux = B[0] - A[0], uy = B[1] - A[1], l = ux * ux + uy * uy || 1e-9; let t = ((x - A[0]) * ux + (y - A[1]) * uy) / l; if (j === 2 && t > 1.12) { if (best > 1e8) return 1; t = 1.12; } else t = Math.min(j === 2 ? 1.12 : 1, Math.max(0, t)); const dx = x - A[0] - ux * t, dy = y - A[1] - uy * t, d = dx * dx + dy * dy; if (d < best) { best = d; r = Math.sign(F * (uy * dx - ux * dy)) || 1; r *= Math.sqrt(d); } } return r; };
      for (const t of s.thighs) { t.q0.copy(t.b.quaternion); t.q1.copy(t.shin.quaternion); t.b.updateWorldMatrix(false, true); const H = t.h.setFromMatrixPosition(t.b.matrixWorld), K = t.kn.setFromMatrixPosition(t.shin.matrixWorld), A = t.an.setFromMatrixPosition(t.foot.matrixWorld), X0 = side(H), X1 = side(A); if (M === 12) for (let j = 0; j < 4; j++) { const X = X0 + ((X1 - X0) * j) / 3; line(FR, j, X, t.F[j]); line(BK, j, X, t.B[j]); }
        const hx = fwd(H), hy = H.y, kx = fwd(K) - hx, ky = K.y - hy, ax = fwd(A) - hx - kx, ay = A.y - hy - ky, flex = Math.atan2(kx * ay - ky * ax, kx * ax + ky * ay);
        const cost = (a, b) => { const c = Math.cos(a), n = Math.sin(a), c2 = Math.cos(a + b), n2 = Math.sin(a + b), x1 = hx + kx * c - ky * n, y1 = hy + kx * n + ky * c, x2 = ax * c2 - ay * n2, y2 = ax * n2 + ay * c2; let v = 0.0022 * a * a + 0.0011 * b * b; const w = flex + b; if (w > 0.04) v += 0.2 * (w - 0.04) ** 2; if (w < -2) v += 0.2 * (w + 2) ** 2;
          for (const e of LEG) { const x = e[0] ? x1 + x2 * e[0] : hx + (x1 - hx) * e[1], y = e[0] ? y1 + y2 * e[0] : hy + (y1 - hy) * e[1], R = e[2] * k; let d = R - inside(t.F, x, y, 1); if (d > 0) v += d * d * 0.12; d = R - inside(t.B, x, y, -1); if (d > 0) v += d * d; } return v; };
        if (jumped) t.a = t.c = 0; let a = t.a, b = t.c, best = cost(a, b); for (let st = 0.2; st > 0.006; st *= 0.55) for (let n = 0; n < 2; n++) { let A0 = a, B0 = b; for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) if (i || j) { const v = cost(a + i * st, b + j * st); if (v < best) { best = v; A0 = a + i * st; B0 = b + j * st; } } if (A0 === a && B0 === b) break; a = A0; b = B0; }
        const m = 1 - Math.exp(-dt * 40); t.a += (a - t.a) * m; t.c += (b - t.c) * m;
        for (const [o, g] of [[t.b, -t.a], [t.shin, -t.c]]) { q.setFromAxisAngle(u.set(ex, 0, ez), g); o.parent.getWorldQuaternion(qp); q2.copy(qp).invert().multiply(q).multiply(qp); o.quaternion.premultiply(q2); o.updateWorldMatrix(false, false); }
        t.foot.updateWorldMatrix(false, false); t.kn.setFromMatrixPosition(t.shin.matrixWorld); t.an.setFromMatrixPosition(t.foot.matrixWorld); t.L = [[fwd(t.h), t.h.y, side(t.h)], [fwd(t.kn), t.kn.y, side(t.kn)], [fwd(t.an), t.an.y, side(t.an)]]; }
      // and the wind lays the front of the skirt against her legs, not through them: where a leg is, the cloth goes over it
      if (M === 12) for (const i of [9, 10, 11, 0, 1, 2, 3]) { const c = sk[i], wide = i === 9 || i === 3 ? 0.5 : 1; let moved = false; c.bones.forEach((b, j) => { c.o0[j].copy(j === c.bones.length - 1 && c.hem ? c.hem : c.end[j]).applyMatrix4(b.matrixWorld); });
        for (let j = 0; j < c.bones.length; j++) { const b = c.bones[j]; b.updateWorldMatrix(false, false); const a = v1.setFromMatrixPosition(b.matrixWorld), last = j === c.bones.length - 1, P = v.copy(c.o0[j]), X = fwd(P), S = side(P); let go = 0, gx = 0, gy = 0;
          for (const t of s.thighs) for (let m = 0; m < 2; m++) { const A = t.L[m], B = t.L[m + 1], ux = B[0] - A[0], uy = B[1] - A[1], l = ux * ux + uy * uy || 1e-9, f = Math.min(m ? 1.15 : 1, Math.max(0, ((X - A[0]) * ux + (P.y - A[1]) * uy) / l)), L = Math.sqrt(l), nx = -uy / L, ny = ux / L, dx = Math.abs(S - A[2] - (B[2] - A[2]) * f), R = k * wide * (0.07 + 0.012 * m) * Math.min(1, Math.max(0, (0.2 - dx / k) / 0.1)), gap = (X - A[0] - ux * f) * nx + (P.y - A[1] - uy * f) * ny; if (R > 0 && R - gap > go && gap > -0.3 * k) { go = R - gap; gx = nx; gy = ny; } }
          if (go > 5e-4 || moved) { moved = true; d0.copy(last && c.hem ? c.hem : c.end[j]).applyMatrix4(b.matrixWorld).sub(a).normalize(); P.x += fx * gx * go; P.z += fz * gx * go; P.y += gy * go; d1.subVectors(P, a).normalize(); q.setFromUnitVectors(d0, d1); b.parent.getWorldQuaternion(qp); q2.copy(qp).invert().multiply(q).multiply(qp); b.quaternion.premultiply(q2); b.updateWorldMatrix(false, false); } } }
    }
  }
  const qI = new THREE.Quaternion(), v1 = V(), LEG = [[0, 0.7, 0.05], [0, 1, 0.065], [0.15, 0, 0.07], [0.3, 0, 0.075], [0.45, 0, 0.075], [0.6, 0, 0.075], [0.75, 0, 0.075], [0.9, 0, 0.08], [1.05, 0, 0.085]];
  return { before, update, calm: (p) => { const s = all.get(p); if (s) s.first = true; } };
}
