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
  sl: { K: 60, In: 6.0, air: 2.9, soft: 0.2, far: 0.9, wind: [0.4, 1.0], near: 0.25 },
  cp: { K: 90, In: 7.5, air: 2.2, soft: 0.2, far: 0.7, wind: [0.35, 1.1], near: 0.25, arms: true },
  cd: { K: 66, In: 5.0, air: 2.6, soft: 0.2, far: 0.8, wind: [0.4, 1.2], near: 0.1, legs: true },
  bt: { K: 62, In: 5.0, air: 2.8, soft: 0.2, far: 0.8, wind: [0.5, 1.2], near: 0.1, back: 0.02 } };      // back: it hangs behind her, and swings forward of its place no further than this, or it would go into her back
// (a shadow's cloth is worked out in its moves already, legs and all: the swing only adds a little when it turns or stops)
// cloth of a kind not named above goes as a skirt does when it is closed all round, as a cape when it isn't; a file can say its own numbers (spring_layers: swing)
const swingOf = (n, l) => { const b = SWING[n] || SWING[n.slice(0, 2)] || (l && l.ring ? SWING.sk : SWING.cp); return l ? { ...b, K: b.K * 2.4, In: b.In * 1.8, far: b.far * 0.35, wind: [b.wind[0] * 0.5, b.wind[1]], ring: l.ring === undefined ? b.ring : !!l.ring, legs: l.legs === undefined ? b.legs || !!l.ring : !!l.legs, ...(l.swing || {}) } : b; };
// the sides she is drawn from (degrees round her, 0 in front), in order
const SIDES = [[-180, 'B'], [-130, 'K'], [-90, 'S'], [-20, 'Tm'], [0, ''], [20, 'T'], [90, 'Sm'], [130, 'Km'], [180, 'B']];

export function createEmissary({ THREE }) {
  const V = () => new THREE.Vector3(), Q = () => new THREE.Quaternion(), all = new WeakMap(), v = V(), w = V(), u = V(), d0 = V(), d1 = V(), q = Q(), q2 = Q(), qp = Q(), sc = V();
  function build(p) {
    const by = {}; let ex = {}; p.body.traverse((o) => { if (o.isBone) by[o.name] = o; if (o.userData && (o.userData.VIEW_ANGLES || o.userData.head_views || o.userData.tips)) ex = o.userData; });
    if (!ex.VIEW_ANGLES && ex.head_views) ex = { ...ex, VIEW_ANGLES: ex.head_views }; const table = (T) => { const l = Object.entries(T).map(([k, a]) => [a, k]); if (!l.some(([a]) => Math.abs(a) < 3)) l.push([0, '']); l.sort((a, b) => a[0] - b[0]); const A = l[0], Z = l[l.length - 1]; if (Z[0] - 360 < A[0] - 1) l.unshift([Z[0] - 360, Z[1]]); if (A[0] + 360 > Z[0] + 1) l.push([A[0] + 360, A[1]]); return l; }, sides = ex.VIEW_ANGLES ? table(ex.VIEW_ANGLES) : SIDES, robe = ex.body_views ? table(ex.body_views) : null;      // (the Veiled Warlock's robe was drawn from other angles than her head)
    const L = ex.spring_layers || null, names = L ? Object.keys(L).sort((a, b) => b.length - a.length) : ['hb', 'lk', 'vl', 'sk', 'slL', 'slR', 'cpL', 'cpR', 'cd', 'bt'], first = new RegExp(`^(${names.join('|')})_?(\\d+)_?(a|0)$`), tips = ex.tips || {};
    const s = { by, sides, robe, chains: [], morphs: [], last: V(), first: true, left: 0, t: Math.random() * 60, k: 1 };
    for (const n of Object.keys(by)) { const m = first.exec(n); if (!m) continue;
      const bones = []; for (let b = by[n]; b; b = b.children.find((o) => o.isBone && o.name.startsWith(m[1]))) bones.push(b);
      s.chains.push({ group: m[1], i: +m[2], o: swingOf(m[1], L && L[m[1]]), bones, q0: bones.map((b) => b.quaternion.clone()), end: bones.map((b, j) => (bones[j + 1] ? bones[j + 1].position.clone() : tips[b.name] ? new THREE.Vector3().fromArray(tips[b.name]) : b.position.clone())), x: bones.map(V), v: bones.map(V), t: bones.map(V), was: bones.map(V), tv: bones.map(V), root: V() }); }
    for (const c of s.chains) { c.p = []; c.len = c.end.map((e) => e.length()); c.dir = c.end.map((e) => e.clone().normalize()); }
    s.chains.sort((a, b) => (a.group === b.group ? a.i - b.i : a.group < b.group ? -1 : 1));
    for (const c of s.chains) { const g = s.chains.filter((x) => x.group === c.group), j = g.indexOf(c); c.l = g[j - 1] || (c.o.ring ? g[g.length - 1] : null); c.r = g[j + 1] || (c.o.ring ? g[0] : null); }
    p.body.traverse((o) => { if (o.morphTargetDictionary && o.morphTargetInfluences) s.morphs.push(o); });
    p.body.traverse((o) => { if (/^HandOpen/.test(o.name)) o.visible = false; });      // (the hand without her fan: draft-shades.js shows it while the fan is away)
    // what is under her clothes is drawn as if it lay a little deeper than it does: no knee or elbow ever shows as a patch on the cloth over it
    if (!L) p.body.traverse((o) => { const m = o.isMesh && o.material; if (m && m.name === 'Body' && !m.polygonOffset) { m.polygonOffset = true; m.polygonOffsetFactor = 0; m.polygonOffsetUnits = 9000; m.needsUpdate = true; } });
    s.legs = [['thigh_L', 'shin_L', 0.085], ['thigh_R', 'shin_R', 0.085], ['shin_L', 'foot_L', 0.09], ['shin_R', 'foot_R', 0.09]].filter(([a, b]) => by[a] && by[b]).map(([a, b, r]) => ({ a: by[a], b: by[b], r, p: V(), q: V() }));
    s.thighs = s.chains.some((c) => c.o.legs && c.group === 'sk') && !L ? ['thigh_L', 'thigh_R'].filter((n) => by[n]).map((n) => ({ b: by[n], q0: by[n].quaternion.clone(), h: V(), shin: by[n.replace('thigh', 'shin')], foot: by[n.replace('thigh', 'foot')] })) : []; s.trail = 0;
    s.arms = [['uarm_L', 'farm_L', 0.066], ['uarm_R', 'farm_R', 0.066]].filter(([a, b]) => by[a] && by[b]).map(([a, b, r]) => ({ a: by[a], b: by[b], r, p: V(), q: V() }));      // what lifts the capes
    return s;
  }
  // the swing is laid over what her moves do with those bones; before the next moment of the move it is taken off again
  function before(p) { const s = all.get(p); if (s) for (const c of s.chains) for (let j = 0; j < c.bones.length; j++) c.bones[j].quaternion.copy(c.q0[j]); if (s && s.trail) for (const t of s.thighs) t.b.quaternion.copy(t.q0); }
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
    const at = v.setFromMatrixPosition(s.by.hips.matrixWorld), jumped = s.first || at.distanceTo(s.last) > 1.4 * Math.max(1, dt * 20), dy = s.first ? 0 : at.y - s.last.y, top = 2.6 * k * dt, hop = dy - Math.max(-top, Math.min(top, dy)); s.last.copy(at); s.first = false;
    // up or down a step in one go: the cloth goes with her, it isn't left behind at the old height (her legs never show through the skirt on stairs and stones)
    if (hop && !jumped) for (const c of s.chains) for (let j = 0; j < c.bones.length; j++) { c.x[j].y += hop; c.t[j].y += hop; }
    u.setFromMatrixColumn(p.body.matrixWorld, 2); const fl = Math.hypot(u.x, u.z) || 1, fx = u.x / fl, fz = u.z / fl;      // the way she faces
    // where her body carries each joint now
    for (const c of s.chains) { c.root.setFromMatrixPosition(c.bones[0].matrixWorld); c.bones.forEach((b, j) => { c.q0[j].copy(b.quaternion); c.was[j].copy(c.t[j]); c.t[j].copy(c.end[j]).applyMatrix4(b.matrixWorld); if (jumped) { c.was[j].copy(c.t[j]); c.x[j].copy(c.t[j]); c.v[j].set(0, 0, 0); } c.tv[j].subVectors(c.t[j], c.was[j]).multiplyScalar(dt > 1e-4 ? 1 / dt : 0); }); }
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
      for (const c of s.chains) { const o = c.o; let a = c.root; for (let j = 0; j < c.bones.length; j++) { const X = c.x[j];
        if (o.legs || o.arms) for (const l of o.arms ? s.arms : s.legs) { seg(X, l.p, l.q, u); d0.subVectors(X, u); const r = l.r * k, L = d0.length(); if (L < r && L > 1e-6) { X.addScaledVector(d0, (r - L) / L); c.v[j].multiplyScalar(0.9); } }
        // she stops dead and her skirt swings on, but not out past her own legs: ahead of its place it goes a hand's breadth at most (behind her it trails as it likes)
        if (o.legs || o.back) { const T = c.t[j], a1 = (X.x - T.x) * fx + (X.z - T.z) * fz, m = (o.back || 0.06) * k; if (a1 > m) { X.x -= (a1 - m) * fx; X.z -= (a1 - m) * fz; const b = (c.v[j].x - c.tv[j].x) * fx + (c.v[j].z - c.tv[j].z) * fz; if (b > 0) { c.v[j].x -= b * fx; c.v[j].z -= b * fz; } } }
        // as long as it is
        d0.subVectors(X, a); const L = d0.length() || 1e-6; X.copy(a).addScaledVector(d0, (c.len[j] * k) / L); a = X; } }
    }
    // the bones follow
    for (const c of s.chains) { let a = c.root; const par = c.bones[0].parent; par.getWorldQuaternion(qp);
      for (let j = 0; j < c.bones.length; j++) { const b = c.bones[j]; q.copy(qp).multiply(b.quaternion); d0.copy(c.dir[j]).applyQuaternion(q); d1.subVectors(c.x[j], a).normalize(); const ang = d0.angleTo(d1), far = c.o.far * (j ? 0.8 : 1);
        q2.setFromUnitVectors(d0, d1); if (ang > 1e-4) q2.slerp(qI, 1 - far * Math.tanh(ang / far) / ang);   /* the further it swings the harder it is held: never a hard stop */ q.premultiply(q2); b.quaternion.copy(qp).invert().multiply(q); qp.copy(q); u.copy(c.dir[j]).applyQuaternion(q); a = v1.copy(a).addScaledVector(u, c.len[j] * k); (c.p[j] = c.p[j] || V()).copy(a); }
    }
    // her legs stay inside her skirt: wherever it trails or swings on, a leg that would come out through the front or the back of it goes with it instead
    if (s.thighs.length) {
      s.trail = 1; for (const t of s.thighs) {
        t.b.updateWorldMatrix(false, false); const H = t.h.setFromMatrixPosition(t.b.matrixWorld), lean = (P) => Math.atan2((P.x - H.x) * fx + (P.z - H.z) * fz, Math.max(0.02, H.y - P.y)); let turn = 0;
        // at the knee and at the ankle: how far forward the front of the skirt lets it be there, and how far back the back
        for (const [g, j, pad, rear] of [[t.shin, 1, 0.3, 0.34], [t.foot, 9, 0.16, 0.34]]) { let a = 0, n = 0, b = 0, m = 0; for (const c of s.chains) if (c.group === 'sk') { const e = c.p[Math.min(j, c.p.length - 1)], l = lean(e), side = (c.root.x - at.x) * fx + (c.root.z - at.z) * fz; if (side > 0.03 * k) { a += l; n++; } else if (side < -0.03 * k) { b += l; m++; } }
          if (!n || !m) continue; a = a / n - pad; b = b / m + rear; if (a < b) a = b = (a + b) / 2; const l = lean(v1.setFromMatrixPosition(g.matrixWorld)); if (l > a) turn = Math.max(turn, l - a); else if (l < b && turn <= 0) turn = Math.min(turn, l - b); }
        t.q0.copy(t.b.quaternion); q.setFromAxisAngle(u.set(fz, 0, -fx), Math.max(-0.7, Math.min(0.9, turn))); t.b.parent.getWorldQuaternion(qp); q2.copy(qp).invert().multiply(q).multiply(qp); t.b.quaternion.premultiply(q2); }
    }
  }
  const qI = new THREE.Quaternion(), v1 = V();
  return { before, update, calm: (p) => { const s = all.get(p); if (s) s.first = true; } };
}
