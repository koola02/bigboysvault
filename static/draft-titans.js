// The jungle's three titans (the owner, 13 Dec 2026: "They will be the jungle monster character in the map - not one of the characters, they are twice the size of
// taurion"). Each has a den far out on the battle map and lives there: sways, wanders, eats. It sees you from far off, or feels a blow, and then it hunts: creeps at you with
// its eyes nailed on you, breaks into one of its runs or comes on all fours, hops over the last of the way or to one side, and fights with seven attacks, pulling another
// face each time; get far enough away and it goes home. Beaten, it falls, steams away, and is back a while later. Nobody can play them.
// (the owner, 13 Dec 2026, afternoon: "more realistic movements, crawls, run, hops, attacks, all with variations; bigger distance to trigger them; they will look at who
// they target and aggressively run or hunt; scarier expressions with variations; double their current speed and attack speed".)
// Their moves and their numbers (how long, how fast, when and where it hits) come with each model: /static/draft-titans/<name>.glb and .json (made in GPTcode 3d/out/titan_*).
const V = 2, AT = '/static/draft-titans/', METRE = 1.765 / 2.4, TALL = 4.8 * METRE;      // (METRE: how many squares; Taurion, 2.4 m, is 1.765 of them)
const KIND = [
  { id: 'bigeye', name: 'Big-Eyed Titan', den: [-4, -12], wide: 0.75, harm: { attack1: 22, attack2: 24, attack3: 20, attack4: 22, attack5: 18, attack6: 22, attack7: 27 } },
  { id: 'snout', name: 'Long-Snouted Titan', den: [6, 74], wide: 1.0, stop: 1.6, harm: { attack1: 18, attack2: 16, attack3: 24, attack4: 24, attack5: 22, attack6: 22, attack7: 18 } },
  { id: 'longhair', name: 'Long-Haired Titan', den: [60, 28], wide: 0.75, harm: { attack1: 18, attack2: 22, attack3: 20, attack4: 27, attack5: 18, attack6: 24, attack7: 18 } },
];      // (harm: the whole attack; one with two or three blows shares it among them; stop: so near its body comes to you, never through you)
// SEE: in plain sight from here it has seen you; NEAR: here it knows of you behind a tree too; LOSE, LEASH: so far from you, or from its den, it gives up.
const SEE = 26, NEAR = 11, LOSE = 46, LEASH = 55, STEP = 0.75, TOUGH = 0.34, BACK_IN = 45, HIGH = 1.1;      // (TOUGH: how much of a blow reaches its hundred of health; HIGH: jump this high and the ground blows miss)

export function createTitans({ THREE, scene, W, P, model, flat, shadow, clearTo, sound, onHurt, onShove, phone }) {
  const all = [], V3 = (x, y, z) => new THREE.Vector3(x, y, z), rnd = (a, b) => a + Math.random() * (b - a); let t0 = 0, shown = false, busy = false, lost = 0, next = 0;
  // ---------------------------------------------------------------- dust and steam: soft puffs, a fixed few
  const puffs = [], puffPic = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 2, 32, 32, 31); g.addColorStop(0, 'rgba(255,255,255,.95)'); g.addColorStop(0.55, 'rgba(255,255,255,.5)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();
  for (let i = 0; i < (phone ? 26 : 48); i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: puffPic, transparent: true, depthWrite: false, opacity: 0 })); s.visible = false; scene.add(s); puffs.push({ s, t: 9, life: 1, v: V3(0, 0, 0), r: 1, o: 0.5 }); }
  let nextPuff = 0;
  function puff(x, y, z, r, o, life, up, white) { const q = puffs[nextPuff = (nextPuff + 1) % puffs.length]; q.s.position.set(x, y, z); q.t = 0; q.life = life; q.r = r; q.o = o; q.v.set(rnd(-0.5, 0.5), up, rnd(-0.5, 0.5)); q.s.material.color.set(white ? 0xf6f8fb : 0xcdbf9a); q.s.visible = true; }
  const dust = (x, z, n, r) => { const y = W.heightAt(x, z); for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, d = Math.random() * r; puff(x + Math.cos(a) * d, y + 0.12, z + Math.sin(a) * d, rnd(0.3, 0.55) * (0.6 + r * 0.5), 0.5, rnd(0.5, 0.9), rnd(0.3, 0.8), false); } };
  // ---------------------------------------------------------------- a flat, dry enough place by the den that is wanted
  function level(x, y) { const h = W.heightAt(x, y); let w = 0; for (const r of [0.8, 1.6, 2.6]) for (let k = 0; k < 8; k++) w = Math.max(w, Math.abs(W.heightAt(x + Math.cos(k * 0.785) * r, y + Math.sin(k * 0.785) * r) - h)); return w + h * 0.2; }
  function den(x, y) { let best = [x, y], at = level(x, y); for (let r = 2; r < 14 && at > 0.25; r += 1.5) for (let k = 0; k < 14; k++) { const a = k * 0.449 + r, X = x + Math.cos(a) * r, Y = y + Math.sin(a) * r, l = level(X, Y) + r * 0.01; if (l < at) { at = l; best = [X, Y]; } } return best; }
  // ---------------------------------------------------------------- one titan: `q` looks to the game like anybody else who can be hit
  async function bring(K, n) {
    const [{ scene: s, clips }, N] = await Promise.all([model(`${AT}${K.id}.glb?v=${V}`), fetch(`${AT}${K.id}.json?v=${V}`).then((r) => r.json())]);
    flat(s); s.scale.setScalar(METRE); const root = new THREE.Group(), turn = new THREE.Group(), mats = new Set(); turn.add(s); root.add(turn); const sh = shadow(TALL * 0.5 * (K.id === 'snout' ? 1.3 : 1), TALL * 0.42); root.add(sh);
    s.traverse((o) => { if (!o.isMesh) return; o.material = o.material.clone(); mats.add(o.material); o.frustumCulled = false; });      // (its own paint, so that it can steam away alone)
    const [x, y] = den(...K.den), e = { c: { id: 'titan', size: TALL, name: K.name }, x, y, z: W.heightAt(x, y), face: Math.random() * 6.283, move: 'stand', t: 0, cyc: 0, floor: 0, other: true };
    const q = { k: `t${n}`, c: e.c, e, size: TALL, wide: K.wide, root, body: s, done: true, titan: true, K, N, home: [x, y], u: { hp: 100, show: 0, hurtT: 99 }, mixer: new THREE.AnimationMixer(s), acts: {}, cur: null, mode: 'calm', t: 0, wait: rnd(1, 4), go: null, rest: 0, turn, mats: [...mats], sh, yaw: 0, took: 0, tookT: 0, flinch: 0, slow: 0, stun: 0, push: null, was: 0, met: false, last: [], stuck: 0, tried: -1, gait: 'run', gaitT: 0, hopT: 1, pv: [0, 0], pp: [P.x, P.y], lean: 0, pitch: 0 };
    for (const c of clips) { const a = q.acts[c.name] = q.mixer.clipAction(c); if (!(N.clips[c.name] || {}).loop) { a.setLoop(THREE.LoopOnce, 1); a.clampWhenFinished = true; } }
    q.jaw = s.getObjectByName('jaw') || s.getObjectByName('head'); q.yaw = yawOf(e.face); q.kit = Object.keys(N.clips); q.fights = q.kit.filter((k) => /^attack/.test(k)); face2(q, s); play(q, 'idle', 0); q.mixer.update(Math.random() * 3); return q;
  }
  const yawOf = (f) => Math.atan2(Math.cos(f), Math.sin(f)), far = (q) => Math.hypot(P.x - q.e.x, P.y - q.e.y), len = (q, k) => q.N.clips[k].seconds, turnTo = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));
  function play(q, k, melt = 0.22) { const a = q.acts[k] || q.acts.idle; if (q.cur === a && q.now === k && q.N.clips[k].loop) return; if (q.cur === a) a.stop(); a.reset(); a.enabled = true; a.setEffectiveWeight(1); a.setEffectiveTimeScale(1); a.play(); if (q.cur && q.cur !== a && melt > 0) a.crossFadeFrom(q.cur, melt, false); else if (q.cur && q.cur !== a) q.cur.stop(); q.cur = a; q.now = k; }
  const set = (q, mode, k, melt) => { q.mode = mode; q.t = 0; q.did = 0; q.was = 0; q.wasL = 0; if (k) play(q, k, melt); };
  const quiet = () => P.hp <= 0 || P.down, has = (q, k) => !!q.N.clips[k], any = (q, ...L) => { const a = L.filter((k) => has(q, k)); return a[Math.floor(Math.random() * a.length)] || L[0]; };
  const places = (c) => c.hit_places_m || (c.hit_s || [0]).map(() => c.hit_place_m || [0, 1, 1.5]), reach = (c) => (c.hit_radius_m || 1.3) * METRE;
  // how far ahead of itself an attack's first blow lands, and one that would reach somebody `d` away: never one of the last two, and only those that go with how it is coming (on its feet, on all fours)
  const lands = (q, k) => { const c = q.N.clips[k], i = Math.round((c.hit_s || [0.5])[0] * 30); return (((c.travel_by_frame_m || [])[i] || 0) + places(c)[0][2]) * METRE; };
  function pick(q, d) {
    const low = q.gait === 'crawl', L = q.fights.map((k) => [k, Math.abs(d - lands(q, k)) / reach(q.N.clips[k]), q.N.clips[k].from || ['run', 'crawl']]).filter((a) => !q.last.includes(a[0]) && (a[2].includes(low ? 'crawl' : 'run') || q.now === 'idle' || d < 2));
    const can = L.filter((a) => a[1] < 0.8); if (can.length) return can[Math.floor(Math.random() * can.length)][0]; return d < 2 && L.length ? L.sort((a, b) => a[1] - b[1])[0][0] : '';
  }
  // ---------------------------------------------------------------- its face: one of its masks laid over what the move does anyway, another every little while; and its eyes, head and neck on its prey
  function face2(q, s) {
    const G = q.N.gaze || {}, b = (k) => (k ? s.getObjectByName(k) : null), V = (a, o) => V3(...(a || o)); q.look = { w: 0, neck: b(G.neck || 'neck'), head: b(G.head || 'head'), eyes: ['eye_L', 'eye_R'].map((k) => G[k] && { o: b(G[k].bone), f: V(G[k].forward).normalize(), r: b(G[k].bone) && b(G[k].bone).quaternion.clone() }).filter((x) => x && x.o), jaw: b((G.jaw || {}).bone || 'jaw'), axis: V((G.jaw || {}).axis, [1, 0, 0]).normalize() };
    q.look.all = [...new Set([q.look.neck, q.look.head, q.look.jaw, ...q.look.eyes.map((x) => x.o)].filter(Boolean))]; q.look.keep = q.look.all.map((o) => o.quaternion.clone());
    q.skins = []; s.traverse((o) => { if (o.isMesh && o.morphTargetDictionary) q.skins.push({ o, keep: [...o.morphTargetInfluences] }); }); q.masks = Object.keys(q.N.faces || {}); q.mask = {}; q.want = {}; q.maskT = 0;
  }
  const bare = (q) => { q.look.all.forEach((o, i) => o.quaternion.copy(q.look.keep[i])); for (const m of q.skins) for (let i = 0; i < m.keep.length; i++) m.o.morphTargetInfluences[i] = m.keep[i]; };      // (what the moves wrote last, before the next step of them)
  const Q1 = new THREE.Quaternion(), Q2 = new THREE.Quaternion(), Q3 = new THREE.Quaternion(), QI = new THREE.Quaternion(), va = V3(0, 0, 0), vb = V3(0, 0, 0), vp = V3(0, 0, 0), vw = V3(0, 0, 0);
  const spin = (o, k) => { o.parent.getWorldQuaternion(Q2); Q3.copy(Q2).invert(); Q1.slerpQuaternions(QI, spin.by, k); o.quaternion.premultiply(Q2).premultiply(Q1).premultiply(Q3); o.updateWorldMatrix(false, false); }; spin.by = new THREE.Quaternion();
  const lookAt = (q) => { const c = q.N.clips[q.now], L = c.look_by_frame; if (q.mode === 'die' || q.mode === 'dead' || q.mode === 'feast' || q.mode === 'home' || quiet()) return 0; if (q.mode === 'calm') return 0; return L ? L[Math.min(L.length - 1, Math.round(q.t * 30))] : c.look != null ? c.look : /^(run|notice|idle)/.test(q.now) ? 1 : 0.4; };
  function mien(q, dt) {
    const K = q.look; K.all.forEach((o, i) => K.keep[i].copy(o.quaternion)); for (const m of q.skins) for (let i = 0; i < m.keep.length; i++) m.keep[i] = m.o.morphTargetInfluences[i];
    // the mask
    const hunting = !/^(calm|home|dead|die|hurt)$/.test(q.mode); if ((q.maskT -= dt) <= 0 && q.masks.length) { q.maskT = hunting ? rnd(0.7, 2.2) : rnd(2.5, 6); q.want = hunting || Math.random() < 0.35 ? q.N.faces[q.masks[Math.floor(Math.random() * q.masks.length)]] : {}; q.strong = hunting ? rnd(0.65, 1) : rnd(0.3, 0.6); } if (!hunting && q.mode !== 'calm') q.want = {};
    const k = 1 - Math.exp(-dt * 14); for (const n of new Set([...Object.keys(q.want), ...Object.keys(q.mask)])) { q.mask[n] = (q.mask[n] || 0) + ((q.want[n] || 0) * (q.strong || 0) - (q.mask[n] || 0)) * k; if (!q.want[n] && q.mask[n] < 0.01) delete q.mask[n]; }
    for (const m of q.skins) for (const n in q.mask) { const i = m.o.morphTargetDictionary[n]; if (i !== undefined) m.o.morphTargetInfluences[i] = Math.max(m.o.morphTargetInfluences[i], q.mask[n]); }
    const attack = q.mode === 'attack'; if (K.jaw && q.mask.jaw_deg && !attack) K.jaw.quaternion.multiply(Q1.setFromAxisAngle(K.axis, (q.mask.jaw_deg * Math.PI) / 180));
    // the eyes and the head: where the move has them looking (dead ahead), turned to where the prey really is
    K.w += (lookAt(q) - K.w) * (1 - Math.exp(-dt * 11)); if (K.w < 0.02 || !K.head) return; K.head.updateWorldMatrix(true, false); K.head.getWorldPosition(vp); vw.set(P.x, (P.floor || 0) + (P.z || 0) + 1.1, P.y);
    const e = q.e; va.set(e.x + Math.cos(e.face) * 4.5 - vp.x, e.z + 0.9 - vp.y, e.y + Math.sin(e.face) * 4.5 - vp.z).normalize(); vb.copy(vw).sub(vp); const near = Math.hypot(vb.x, vb.z); if (near < 1.2) vb.multiplyScalar(1).setY(vb.y * (near / 1.2)); vb.normalize();
    spin.by.setFromUnitVectors(va, vb); const a = 2 * Math.acos(Math.min(1, Math.abs(spin.by.w))), most = 1.15; if (a > most) spin.by.slerpQuaternions(QI, Q1.copy(spin.by), most / a);
    if (K.neck) spin(K.neck, 0.4 * K.w); spin(K.head, 0.6 * K.w);
    // (each eye turns inside its own lids, so far to the side and so far up or down, or its iris would go under)
    const [my, mp] = ((q.N.gaze || {}).eye_most_deg || [32, 20]).map((d) => (d * Math.PI) / 180); for (const E of K.eyes) {
      E.o.parent.updateWorldMatrix(true, false); E.o.getWorldPosition(vp); E.o.parent.getWorldQuaternion(Q2).invert(); va.copy(E.f).applyQuaternion(E.r); vb.copy(vw).sub(vp).normalize().applyQuaternion(Q2); const y0 = Math.atan2(va.x, va.z), p0 = Math.asin(va.y), y = y0 + Math.max(-my, Math.min(my, turnTo(y0, Math.atan2(vb.x, vb.z)))), t = p0 + Math.max(-mp, Math.min(mp, Math.asin(vb.y) - p0));
      vb.set(Math.sin(y) * Math.cos(t), Math.sin(t), Math.cos(y) * Math.cos(t)); Q1.setFromUnitVectors(va, vb).multiply(E.r); E.o.quaternion.slerp(Q1, K.w); }
  }
  const clear = (q) => clearTo({ x: q.e.x, y: q.e.z + TALL * 0.8, z: q.e.y }, { x: P.x, y: (P.floor || 0) + (P.z || 0) + 0.8, z: P.y }) >= 1;
  // a step of `d` on its way at `a`, round whatever is too tall to step over
  const climb = (q) => (q.mode === 'hop' ? 2.8 : q.mode === 'attack' ? 1.6 : q.mode === 'chase' ? 1.4 : STEP);      // (how high a step it takes: on the hunt it clambers, and leaps higher still)
  function walk(q, a0, d) { const e = q.e, h = W.heightAt(e.x, e.y), STEP = climb(q); for (const s of [0, 0.4, -0.4, 0.8, -0.8, 1.3, -1.3]) { const a = a0 + s, X = e.x + Math.cos(a) * d, Y = e.y + Math.sin(a) * d; if (W.heightAt(X + Math.cos(a) * 0.6, Y + Math.sin(a) * 0.6) > h + STEP || X < W.x0 + 2 || X > W.x1 - 2 || Y < W.y0 + 2 || Y > W.y1 - 2) continue; e.x = X; e.y = Y; return a; } return null; }
  function face(q, a, dt, quick) { const d = turnTo(q.e.face, a), m = quick * dt; q.e.face += Math.max(-m, Math.min(m, d)); return Math.abs(d); }
  function tread(q) {      // dust and a thud where and when a foot or a hand comes down
    const c = q.N.clips[q.now], S = c.steps || [[0.05, 0.3, 0.4, 'foot'], [c.seconds / 2 + 0.05, -0.3, 0.4, 'foot']], t = q.cur ? q.cur.time : 0, o = q.stepT == null || q.stepOf !== q.now ? t : q.stepT, f = [Math.cos(q.e.face), Math.sin(q.e.face)], fast = /^(run|crawl)/.test(q.now); q.stepT = t; q.stepOf = q.now;
    for (const [w, sx, sz] of S) if (t >= o ? w > o && w <= t : w > o || w <= t) { const x = q.e.x + (f[0] * sz + f[1] * sx) * METRE, y = q.e.y + (f[1] * sz - f[0] * sx) * METRE; if (fast || Math.random() < 0.5) dust(x, y, fast ? 2 : 1, 0.35); if (fast && sound()) sound().at('bite_heavy', x, y, 0.13); }
  }
  // ---------------------------------------------------------------- its blow, at the moment and on the place the move itself has it
  function strike(q, n) {
    const c = q.N.clips[q.now], e = q.e, f = [Math.cos(e.face), Math.sin(e.face)], P_ = places(c), p = P_[Math.min(n, P_.length - 1)], r = reach(c), x = e.x + (f[0] * p[2] + f[1] * p[0]) * METRE, y = e.y + (f[1] * p[2] - f[0] * p[0]) * METRE, ground = p[1] < 1.1;
    if (ground) { dust(x, y, 9, r * 0.8); if (sound()) sound().at('power_burst', x, y, 0.5); } else if (sound()) sound().at('bite_heavy', x, y, 0.8);
    const d = Math.hypot(P.x - x, P.y - y); if (quiet() || d > r + 0.3 || (P.z || 0) > (ground ? HIGH : HIGH * 1.9) || !clear(q)) return false;
    onHurt(Math.round((q.K.harm[q.now] || 18) / Math.max(1, (c.hit_s || []).length))); const l = Math.hypot(P.x - e.x, P.y - e.y) || 1, b = (c.hit_s || []).length > n + 1 ? 0.5 : 1.7; onShove(((P.x - e.x) / l) * b, ((P.y - e.y) / l) * b); return true;
  }
  // ---------------------------------------------------------------- a blow of somebody's on it
  function hurt(k, d, slow, away) {
    const q = all.find((z) => z.k === k); if (!q || q.mode === 'dead' || q.mode === 'die') return;
    q.u.hp = Math.max(0, q.u.hp - d * TOUGH); q.u.show = 5; q.u.hurtT = 0; q.took += d; q.tookT = 3; if (slow) q.slow = Math.max(q.slow, slow); if (away) q.push = [away[0] * 0.25, away[1] * 0.25];
    if (q.u.hp <= 0) { set(q, 'die', 'die', 0.12); q.fell = false; q.steam = 0; return; }
    if (q.mode === 'calm' || q.mode === 'home') { alert(q, true); return; }
    if (q.took >= 60 && q.mode !== 'stagger') { q.took = 0; set(q, 'stagger', 'stagger', 0.1); } else if (q.flinch <= 0 && (q.mode === 'chase' || q.mode === 'watch')) { q.flinch = 3; set(q, 'hurt', 'hurt', 0.08); }
  }
  function alert(q, struck) { q.met = true; q.maskT = 0; set(q, 'notice', struck ? any(q, 'roar', 'roar2') : any(q, 'notice', 'notice2'), 0.12); q.rest = 0; q.roared = !!struck; }
  // how it comes at you now: one of its runs, or all fours; from far off first a creep, sometimes
  function hunt(q, melt = 0.22, creep = false) { const was = q.gait; q.gait = creep && has(q, 'stalk') ? 'stalk' : Math.random() < 0.36 && has(q, 'crawl') && was !== 'crawl' ? 'crawl' : any(q, 'run', 'run2'); q.gaitT = q.gait === 'stalk' ? rnd(1, 2.2) : rnd(2.2, 4.6); q.hopT = rnd(0.35, 1.5); set(q, 'chase', q.gait, melt); }
  // ---------------------------------------------------------------- each moment
  function live(q, dt) {
    const e = q.e, u = q.u, d = far(q), home = Math.hypot(q.home[0] - e.x, q.home[1] - e.y), calm = quiet(); q.t += dt; u.hurtT += dt; q.flinch -= dt; q.slow = Math.max(0, q.slow - dt); if ((q.tookT -= dt) <= 0) q.took = 0;
    const pace = q.slow > 0 ? 0.55 : 1, to = Math.atan2(P.y - e.y, P.x - e.x); q.mixer.timeScale = q.stun > 0 ? 0.12 : q.mode === 'chase' || q.mode === 'home' ? pace : 1; { const k = dt > 0 ? 1 - Math.exp(-dt * 8) : 0, o = q.pp; if (dt > 0) { const vx = (P.x - o[0]) / dt, vy = (P.y - o[1]) / dt, v = Math.hypot(vx, vy); if (v < 14) { q.pv[0] += (vx - q.pv[0]) * k; q.pv[1] += (vy - q.pv[1]) * k; } o[0] = P.x; o[1] = P.y; } }
    if (q.stun > 0) { q.stun -= dt; return; }
    if (q.push) { const k = 1 - Math.exp(-7 * dt), X = e.x + q.push[0] * k, Y = e.y + q.push[1] * k; q.push[0] *= 1 - k; q.push[1] *= 1 - k; if (W.heightAt(X, Y) <= W.heightAt(e.x, e.y) + STEP) { e.x = X; e.y = Y; } if (Math.hypot(...q.push) < 0.03) q.push = null; }
    // a move that carries it along (a lunge, a leap, a hop to one side, a creep that stops and goes): as far as the move itself has it, moment by moment
    const C = q.N.clips[q.now], at = (go, t) => { const i = Math.min(go.length - 1.001, t * 30); return (go[Math.floor(i)] + (go[Math.floor(i) + 1] - go[Math.floor(i)]) * (i % 1)) * METRE; }, bar = (X, Y, a) => W.heightAt(X + Math.cos(a) * 0.5, Y + Math.sin(a) * 0.5) >= W.heightAt(e.x, e.y) + climb(q) || X < W.x0 + 2 || X > W.x1 - 2 || Y < W.y0 + 2 || Y > W.y1 - 2;
    if (C.travel_by_frame_m && !C.loop) { const v = at(C.travel_by_frame_m, q.t), l = C.travel_side_by_frame_m ? at(C.travel_side_by_frame_m, q.t) : 0, s = v - q.was, z = l - (q.wasL || 0), c = Math.cos(e.face), n = Math.sin(e.face), gap = (P.x - e.x) * c + (P.y - e.y) * n, side = Math.abs((P.y - e.y) * c - (P.x - e.x) * n), s1 = s > 0 && !calm && side < 1 && gap > -0.4 && (P.z || 0) < 2.5 ? Math.max(0, Math.min(s, gap - (q.K.stop || 0.95))) : s, X = e.x + c * s1 + n * z, Y = e.y + n * s1 - c * z; q.was = v; q.wasL = l; if ((s || z) && !bar(X, Y, Math.atan2(Y - e.y, X - e.x))) { e.x = X; e.y = Y; } }
    const stride = () => { if (!C.travel_by_frame_m) return (C.speed_m_s || 1) * METRE * dt * pace; const t = q.cur ? q.cur.time % C.seconds : 0, v = at(C.travel_by_frame_m, t), o = q.loopOf === q.now ? q.loopV : v, all = C.travel_by_frame_m[C.travel_by_frame_m.length - 1] * METRE; q.loopV = v; q.loopOf = q.now; return v >= o ? v - o : v - o + all; };
    const over = q.N.clips[q.now].loop ? false : q.t >= len(q, q.now) - 0.04;
    if (q.mode === 'calm') {
      if (u.hurtT > 6 && u.hp < 100) u.hp = Math.min(100, u.hp + 9 * dt);
      if (!calm && (d < NEAR || (d < SEE && clear(q)))) { alert(q, false); return; }
      if (q.go) { const a = Math.atan2(q.go[1] - e.y, q.go[0] - e.x); face(q, a, dt, 1.5); if (Math.hypot(q.go[0] - e.x, q.go[1] - e.y) < 0.5 || q.t > 9 || walk(q, e.face, stride()) == null) { q.go = null; q.t = 0; q.wait = rnd(3, 6); play(q, any(q, 'idle', 'idle2', 'idle3'), 0.35); } else tread(q); }
      else if (q.t > q.wait) { q.t = 0; const r = Math.random(); if (r < 0.55) { const a = Math.random() * 6.283, l = rnd(3, 7); q.go = [q.home[0] + Math.cos(a) * l, q.home[1] + Math.sin(a) * l]; play(q, 'walk', 0.35); } else { q.wait = rnd(5, 9); play(q, any(q, 'idle', 'idle2', 'idle3', 'eat'), 0.4); } }
    } else if (q.mode === 'notice') {
      face(q, to, dt, 4.5); const sh = C.shout_s || [0.4, 1.2]; if (/^roar/.test(q.now) && q.t > sh[0] && q.t < sh[1] && Math.random() < dt * 22) breath(q);
      if (/^roar/.test(q.now) && !q.did && q.t > sh[0]) { q.did = 1; if (sound()) sound().at('power_burst', e.x, e.y, 0.7); }
      if (over) { if (!q.roared && Math.random() < 0.75) { q.roared = true; set(q, 'notice', any(q, 'roar', 'roar2'), 0.12); } else { q.roared = true; hunt(q, 0.2, d > 14 && Math.random() < 0.55); } }
    } else if (q.mode === 'chase') {
      if (calm) { set(q, 'feast', 'eat', 0.4); return; } if (d > LOSE || home > LEASH) { set(q, 'home', 'walk', 0.4); q.roared = false; return; }
      // it runs at where you are going, not where you were
      const lead = Math.min(0.6, d / 14), aim = Math.atan2(P.y + q.pv[1] * lead - e.y, P.x + q.pv[0] * lead - e.x), off = face(q, aim, dt, q.gait === 'stalk' ? 2.5 : 5.5), sees = clear(q); q.rest -= dt; q.gaitT -= dt; q.hopT -= dt;
      // hops: over the last of the way, or to one side and back at you
      if (q.hopT <= 0 && /^run/.test(q.gait) && sees && off < 0.4 && q.slow <= 0) { const L = (q.N.clips.hop || {}).travel_m * METRE || 99, k = d > L + 1.2 ? any(q, 'hop', 'hop', 'hop2', 'hop3') : d > 4.5 ? any(q, 'hop2', 'hop3') : ''; q.hopT = rnd(1.4, 3.4); if (k && has(q, k)) { set(q, 'hop', k, 0.1); q.did = 0; return; } }
      const act = q.rest <= 0 && off < 0.45 && sees ? pick(q, d) : ''; if (act) { q.last = [act, q.last[0]]; q.maskT = 0; set(q, 'attack', act, 0.1); return; }
      if (q.gait === 'stalk' ? q.gaitT <= 0 || d < 9 || q.u.hurtT < 0.3 : q.gaitT <= 0 && d > 4) { hunt(q, 0.25); return; }
      if (d > (q.K.stop || 1.2) + 0.3) { if (q.now !== q.gait) play(q, q.gait, 0.2); const v = stride() * (off > 0.7 ? Math.max(0.35, Math.cos(off)) : 1); if (walk(q, Math.abs(turnTo(e.face, to)) < 1.2 ? e.face : to, Math.min(v, Math.max(0, d - Math.max(1.2, q.K.stop || 0)))) == null) { q.stuck += dt; if (q.stuck > 0.3 && has(q, 'hop') && Math.floor(q.stuck * 2) !== q.tried) { q.tried = Math.floor(q.stuck * 2); set(q, 'hop', any(q, 'hop', 'hop2', 'hop3'), 0.1); return; } if (q.stuck > 6) { q.stuck = 0; set(q, 'home', 'walk', 0.4); } } else { q.stuck = Math.max(0, q.stuck - dt * 0.5); tread(q); } } else play(q, 'idle', 0.2);
    } else if (q.mode === 'hop') {
      face(q, to, dt, 1.6); const l = (C.lands_s || [0.55])[0]; if (!q.did && q.t >= l) { q.did = 1; dust(e.x, e.y, 10, 0.9); if (sound()) sound().at('power_burst', e.x, e.y, 0.35); }
      if (over) { if (C.ends === 'crawl') q.gait = 'crawl'; else if (!/^run/.test(q.gait)) q.gait = 'run'; const p = C.end_phase_s; q.mode = 'chase'; q.t = 0; play(q, p != null && has(q, 'run') ? (q.gait = 'run') : q.gait, 0.12); if (p != null) q.cur.time = p; }
    } else if (q.mode === 'attack') {
      const hits = C.hit_s || []; if (q.did < hits.length && q.t < hits[q.did] - 0.12) face(q, to, dt, q.did ? 3 : 4.5);      // (it follows you while it winds up; then it is thrown, and you can be gone)
      if (q.did < hits.length && q.t >= hits[q.did]) { strike(q, q.did); q.did++; }
      // what comes after: at you again at once, another blow, or a face pulled at you
      if (over) { const r = Math.random(); q.rest = rnd(0.1, 0.45); if (C.ends === 'crawl') { q.gait = 'crawl'; q.gaitT = rnd(1.5, 3); set(q, 'chase', 'crawl', 0.12); } else if (r < 0.34 && has(q, 'taunt')) { q.maskT = 0; set(q, 'watch', any(q, 'taunt', 'taunt2'), 0.12); } else if (r < 0.46 && has(q, 'roar2') && d > 4) { set(q, 'notice', any(q, 'roar', 'roar2'), 0.14); } else { hunt(q, 0.16); if (r > 0.72 && d > 4.2 && d < 12 && q.slow <= 0 && has(q, 'hop2') && clear(q)) { q.gait = 'run'; set(q, 'hop', any(q, 'hop2', 'hop3'), 0.12); } } }
    } else if (q.mode === 'watch') { face(q, to, dt, 4); if (calm) { set(q, 'feast', 'eat', 0.4); return; } if (C.loop ? q.t > q.rest : over) { q.rest = 0; hunt(q, 0.16); }
    } else if (q.mode === 'hurt' || q.mode === 'stagger') { if (over) { q.rest = 0.1; if (q.mode === 'stagger' && Math.random() < 0.6) set(q, 'notice', any(q, 'roar', 'roar2'), 0.12); else hunt(q, 0.16); }
    } else if (q.mode === 'feast') { if (q.t > 5) { set(q, 'home', 'walk', 0.5); q.roared = false; }
    } else if (q.mode === 'home') {
      const a = Math.atan2(q.home[1] - e.y, q.home[0] - e.x); face(q, a, dt, 2.5); if (u.hurtT > 3) u.hp = Math.min(100, u.hp + 18 * dt); const k = home > 10 ? 'run' : 'walk'; if (q.now !== k) play(q, k, 0.35); tread(q);
      if (home < 1 || walk(q, e.face, (q.N.clips[q.now].speed_m_s || 1) * METRE * dt) == null || q.t > 40) { set(q, 'calm', 'idle', 0.4); q.go = null; q.wait = rnd(2, 5); } else if (!calm && d < SEE * 0.6 && home < LEASH * 0.6 && q.t > 4) hunt(q, 0.3);
    } else if (q.mode === 'die') {
      const f = q.N.clips.die.falls_s || 1.2; if (!q.fell && q.t > f) { q.fell = true; dust(e.x + Math.cos(e.face), e.y + Math.sin(e.face), 12, 1.6); if (sound()) sound().at('power_burst', e.x, e.y, 0.6); }
      const s = q.t - len(q, 'die') - 0.8; if (s > -0.8 && (q.steam -= dt) <= 0) { q.steam = 0.07; const a = Math.random() * 6.283, r = Math.random() * 1.6; puff(e.x + Math.cos(a) * r, e.z + rnd(0.2, 0.9), e.y + Math.sin(a) * r, rnd(0.7, 1.3), 0.6, rnd(1, 1.8), rnd(0.7, 1.5), true); }
      if (s > 0) fade(q, 1 - s / 2.6); if (s > 2.6) { set(q, 'dead'); q.root.visible = false; }
    } else if (q.mode === 'dead' && q.t > BACK_IN && (Math.hypot(P.x - q.home[0], P.y - q.home[1]) > 14 || calm)) { [e.x, e.y] = q.home; e.face = Math.random() * 6.283; q.yaw = yawOf(e.face); u.hp = 100; u.show = 0; q.roared = false; fade(q, 1); q.root.visible = true; set(q, 'calm', 'idle', 0); q.wait = rnd(2, 5); for (let i = 0; i < 10; i++) puff(e.x + rnd(-1, 1), W.heightAt(e.x, e.y) + rnd(0.3, 2.6), e.y + rnd(-1, 1), rnd(0.8, 1.4), 0.6, rnd(0.8, 1.5), 0.6, true); }
  }
  function fade(q, o) { for (const m of q.mats) { const t = o < 0.999; if (m.alphaHash !== t) { m.alphaHash = t; m.needsUpdate = true; } m.opacity = Math.max(0, o); }      // (grain by grain, so that nothing inside it shows through)
    q.sh.visible = o > 0.5; }
  const jv = V3(0, 0, 0); function breath(q) { if (!q.jaw) return; q.jaw.getWorldPosition(jv); puff(jv.x + Math.cos(q.e.face) * 0.7, jv.y, jv.z + Math.sin(q.e.face) * 0.7, rnd(0.3, 0.6), 0.5, 0.7, 0.5, true); }
  // ---------------------------------------------------------------- called by the game, every picture
  function update(dt, on, camera) {
    if (on !== shown) { shown = on; for (const q of all) if (on) scene.add(q.root); else q.root.removeFromParent(); }
    if (!on) { for (const z of puffs) z.s.visible = false; return; } t0 += dt;
    // they come one after another once everybody else is there; on a phone, when somebody goes out to them
    if (!busy && next < KIND.length && t0 > 2.5) { const n = next, K = KIND[n]; if (!phone || t0 > 8 || Math.hypot(P.x - K.den[0], P.y - K.den[1]) < 50) { busy = true; bring(K, n).then((q) => { all.push(q); if (shown) scene.add(q.root); busy = false; next++; lost = 0; }).catch((err) => { console.error(err); busy = false; t0 = -15; if (++lost >= 3) { lost = 0; next++; } }); } }
    for (const q of all) {
      q.u.show = Math.max(0, q.u.show); if (q.mode === 'dead') { q.t += dt; live(q, 0); continue; }
      live(q, dt); const e = q.e, d = camera ? Math.hypot(camera.position.x - e.x, camera.position.z - e.y) : 0; { const g = W.heightAt(e.x, e.y); e.z += (g - e.z) * (1 - Math.exp(-dt * (g > e.z ? 18 : 10))); e.z = Math.max(e.z, g - 0.35); }      /* (up a ledge quickly: never sunk in it) */ e.move = q.mode === 'chase' || q.mode === 'hop' ? 'run' : 'stand';
      const want = yawOf(e.face), turned = turnTo(q.yaw, want) * (1 - Math.exp(-dt * 14)); q.yaw += turned; q.turn.rotation.y = q.yaw; q.root.position.set(e.x, e.z, e.y);
      // it leans into its turns, and on all fours it lies along the slope
      if (dt > 0) { const go = q.mode === 'chase' ? 1 : 0, low = q.now === 'crawl' || q.K.id === 'snout' ? 0.9 : 0.25, c = Math.cos(e.face), n = Math.sin(e.face), up = (W.heightAt(e.x + c, e.y + n) - W.heightAt(e.x - c, e.y - n)) / 2, k = 1 - Math.exp(-dt * 7); q.lean += (Math.max(-0.3, Math.min(0.3, (-turned / dt) * 0.1 * go)) - q.lean) * k; q.pitch += (-Math.atan(Math.max(-0.7, Math.min(0.7, up))) * (go ? low : 0) - q.pitch) * k; q.body.rotation.set(q.pitch, 0, q.lean); }
      q.owe = (q.owe || 0) + dt; if (q.owe > (d > 45 ? 0.12 : d > 24 ? 0.05 : phone && d > 12 ? 0.032 : 0)) { bare(q); q.mixer.update(q.owe); mien(q, q.owe); q.owe = 0; }
    }
    for (const z of puffs) { if (!z.s.visible) continue; z.t += dt; const k = z.t / z.life; if (k >= 1) { z.s.visible = false; continue; } z.s.position.addScaledVector(z.v, dt); z.v.multiplyScalar(1 - 1.6 * dt); z.s.scale.setScalar(z.r * (0.6 + 1.5 * k)); z.s.material.opacity = z.o * Math.min(1, k * 8) * (1 - k); }
  }
  return { update, hurt, list: () => (shown ? all.filter((q) => q.mode !== 'dead' && q.mode !== 'die' && q.root.parent) : []), bodies: () => (shown ? all.filter((q) => q.mode !== 'dead') : []), slow: (q, s) => { q.slow = Math.max(q.slow, s); }, stun: (k, s) => { const q = all.find((z) => z.k === k); if (q) q.stun = Math.max(q.stun, s * 0.5); }, all: () => all };
}
