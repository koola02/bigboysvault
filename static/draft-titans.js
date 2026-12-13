// The jungle's three titans (the owner, 13 Dec 2026: "They will be the jungle monster character in the map - not one of the characters, they are twice the size of
// taurion"). Each has a den far out on the battle map and lives there: sways, wanders, eats. Come near, or hit it, and it looks at you, roars, runs at you and fights,
// with three attacks it winds up for where you can see it; run far off and it goes home. Beaten, it falls, steams away, and is back a while later. Nobody can play them.
// Their moves and their numbers (how long, how fast, when and where it hits) come with each model: /static/draft-titans/<name>.glb and .json (made in GPTcode 3d/out/titan_*).
const V = 1, AT = '/static/draft-titans/', METRE = 1.765 / 2.4, TALL = 4.8 * METRE;      // (METRE: how many squares; Taurion, 2.4 m, is 1.765 of them)
const KIND = [
  { id: 'bigeye', name: 'Big-Eyed Titan', den: [-4, 2], wide: 0.75, harm: { attack1: 16, attack2: 24, attack3: 20 }, round: { attack1: 1.1, attack2: 2.2, attack3: 1.5 } },
  { id: 'snout', name: 'Long-Snouted Titan', den: [30, 68], wide: 1.0, harm: { attack1: 18, attack2: 16, attack3: 24 }, round: { attack1: 1.3, attack2: 1.8, attack3: 2.0 } },
  { id: 'longhair', name: 'Long-Haired Titan', den: [62, 6], wide: 0.75, harm: { attack1: 18, attack2: 22, attack3: 20 }, round: { attack1: 1.2, attack2: 1.6, attack3: 1.4 } },
];
const SEE = 11, LOSE = 24, LEASH = 30, STEP = 0.75, TOUGH = 0.34, BACK_IN = 45, HIGH = 1.1;      // (TOUGH: how much of a blow reaches its hundred of health; HIGH: jump this high and the ground blows miss)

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
    const q = { k: `t${n}`, c: e.c, e, size: TALL, wide: K.wide, root, body: s, done: true, titan: true, K, N, home: [x, y], u: { hp: 100, show: 0, hurtT: 99 }, mixer: new THREE.AnimationMixer(s), acts: {}, cur: null, mode: 'calm', t: 0, wait: rnd(1, 4), go: null, rest: 0, turn, mats: [...mats], sh, yaw: 0, took: 0, tookT: 0, flinch: 0, slow: 0, stun: 0, push: null, step: 0, was: 0, met: false };
    for (const c of clips) { const a = q.acts[c.name] = q.mixer.clipAction(c); if (!(N.clips[c.name] || {}).loop) { a.setLoop(THREE.LoopOnce, 1); a.clampWhenFinished = true; } }
    q.jaw = s.getObjectByName('jaw') || s.getObjectByName('head'); q.yaw = yawOf(e.face); play(q, 'idle', 0); q.mixer.update(Math.random() * 3); return q;
  }
  const yawOf = (f) => Math.atan2(Math.cos(f), Math.sin(f)), far = (q) => Math.hypot(P.x - q.e.x, P.y - q.e.y), len = (q, k) => q.N.clips[k].seconds, turnTo = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));
  function play(q, k, melt = 0.22) { const a = q.acts[k] || q.acts.idle; if (q.cur === a && q.now === k && q.N.clips[k].loop) return; if (q.cur === a) a.stop(); a.reset(); a.enabled = true; a.setEffectiveWeight(1); a.setEffectiveTimeScale(1); a.play(); if (q.cur && q.cur !== a && melt > 0) a.crossFadeFrom(q.cur, melt, false); else if (q.cur && q.cur !== a) q.cur.stop(); q.cur = a; q.now = k; }
  const set = (q, mode, k, melt) => { q.mode = mode; q.t = 0; q.did = 0; q.was = 0; if (k) play(q, k, melt); };
  const quiet = () => P.hp <= 0 || P.down;
  // how far ahead of itself an attack lands, and the ones that would reach somebody `d` away
  const lands = (q, k) => { const c = q.N.clips[k], i = Math.round((c.hit_s || [0.5])[0] * 30); return (((c.travel_by_frame_m || [])[i] || 0) + ((c.hit_place_m || [0, 1, 1.5])[2])) * METRE; };
  function pick(q, d) { const L = ['attack1', 'attack2', 'attack3'].map((k) => [k, Math.abs(d - lands(q, k)) / (q.K.round[k] * METRE)]).filter((a) => a[1] < 0.75 && a[0] !== q.lastAct); if (L.length) return L[Math.floor(Math.random() * L.length)][0]; const near = ['attack1', 'attack3'].map((k) => [k, Math.abs(d - lands(q, k))]).sort((a, b) => a[1] - b[1])[0]; return d < 2.0 ? near[0] : ''; }
  const clear = (q) => clearTo({ x: q.e.x, y: q.e.z + TALL * 0.8, z: q.e.y }, { x: P.x, y: (P.floor || 0) + (P.z || 0) + 0.8, z: P.y }) >= 1;
  // a step of `d` on its way at `a`, round whatever is too tall to step over
  function walk(q, a0, d) { const e = q.e, h = W.heightAt(e.x, e.y); for (const s of [0, 0.4, -0.4, 0.8, -0.8, 1.3, -1.3]) { const a = a0 + s, X = e.x + Math.cos(a) * d, Y = e.y + Math.sin(a) * d; if (W.heightAt(X + Math.cos(a) * 0.6, Y + Math.sin(a) * 0.6) > h + STEP || X < W.x0 + 2 || X > W.x1 - 2 || Y < W.y0 + 2 || Y > W.y1 - 2) continue; e.x = X; e.y = Y; return a; } return null; }
  function face(q, a, dt, quick) { const d = turnTo(q.e.face, a), m = quick * dt; q.e.face += Math.max(-m, Math.min(m, d)); return Math.abs(d); }
  function tread(q, dt, run) { q.step += dt / (len(q, run ? 'run' : 'walk') / 2); if (q.step >= 1) { q.step -= 1; if (run || Math.random() < 0.5) dust(q.e.x, q.e.y, run ? 3 : 1, 0.45); if (run && sound()) sound().at('bite_heavy', q.e.x, q.e.y, 0.16); } }
  // ---------------------------------------------------------------- its blow, at the moment and on the place the move itself has it
  function strike(q) {
    const c = q.N.clips[q.now], e = q.e, f = [Math.cos(e.face), Math.sin(e.face)], p = c.hit_place_m || [0, 1, 1.5], r = q.K.round[q.now] * METRE, x = e.x + (f[0] * p[2] + f[1] * p[0]) * METRE, y = e.y + (f[1] * p[2] - f[0] * p[0]) * METRE, ground = p[1] < 1.4;
    if (ground) { dust(x, y, 9, r * 0.8); if (sound()) sound().at('power_burst', x, y, 0.5); } else if (sound()) sound().at('bite_heavy', x, y, 0.8);
    const d = Math.hypot(P.x - x, P.y - y); if (quiet() || d > r + 0.3 || (P.z || 0) > (ground ? HIGH : HIGH * 1.9) || !clear(q)) return false;
    onHurt(q.K.harm[q.now]); const l = Math.hypot(P.x - e.x, P.y - e.y) || 1; onShove(((P.x - e.x) / l) * 1.7, ((P.y - e.y) / l) * 1.7); return true;
  }
  // ---------------------------------------------------------------- a blow of somebody's on it
  function hurt(k, d, slow, away) {
    const q = all.find((z) => z.k === k); if (!q || q.mode === 'dead' || q.mode === 'die') return;
    q.u.hp = Math.max(0, q.u.hp - d * TOUGH); q.u.show = 5; q.u.hurtT = 0; q.took += d; q.tookT = 3; if (slow) q.slow = Math.max(q.slow, slow); if (away) q.push = [away[0] * 0.25, away[1] * 0.25];
    if (q.u.hp <= 0) { set(q, 'die', 'die', 0.12); q.fell = false; q.steam = 0; return; }
    if (q.mode === 'calm' || q.mode === 'home') { alert(q, true); return; }
    if (q.took >= 60 && q.mode !== 'stagger') { q.took = 0; set(q, 'stagger', 'stagger', 0.1); } else if (q.flinch <= 0 && (q.mode === 'chase' || q.mode === 'watch')) { q.flinch = 3; set(q, 'hurt', 'hurt', 0.08); }
  }
  function alert(q, struck) { q.met = true; set(q, 'notice', struck ? 'roar' : 'notice', 0.16); q.rest = 0; }
  // ---------------------------------------------------------------- each moment
  function live(q, dt) {
    const e = q.e, u = q.u, d = far(q), home = Math.hypot(q.home[0] - e.x, q.home[1] - e.y), calm = quiet(); q.t += dt; u.hurtT += dt; q.flinch -= dt; q.slow = Math.max(0, q.slow - dt); if ((q.tookT -= dt) <= 0) q.took = 0;
    const pace = q.slow > 0 ? 0.55 : 1, to = Math.atan2(P.y - e.y, P.x - e.x); q.mixer.timeScale = q.stun > 0 ? 0.12 : q.mode === 'chase' || q.mode === 'home' ? pace : 1;
    if (q.stun > 0) { q.stun -= dt; return; }
    if (q.push) { const k = 1 - Math.exp(-7 * dt), X = e.x + q.push[0] * k, Y = e.y + q.push[1] * k; q.push[0] *= 1 - k; q.push[1] *= 1 - k; if (W.heightAt(X, Y) <= W.heightAt(e.x, e.y) + STEP) { e.x = X; e.y = Y; } if (Math.hypot(...q.push) < 0.03) q.push = null; }
    // a move that carries it along (a lunge, a leap, a stumble back): as far as the move itself has it, moment by moment
    const go = q.N.clips[q.now].travel_by_frame_m; if (go) { const i = Math.min(go.length - 1.001, q.t * 30), v = (go[Math.floor(i)] + (go[Math.floor(i) + 1] - go[Math.floor(i)]) * (i % 1)) * METRE, s = v - q.was; q.was = v; if (s) { const m = Math.sign(s) * 0.5, c = Math.cos(e.face), z = Math.sin(e.face), X = e.x + c * s, Y = e.y + z * s; if (W.heightAt(X + c * m, Y + z * m) < W.heightAt(e.x, e.y) + STEP) { e.x = X; e.y = Y; } } }
    const over = q.N.clips[q.now].loop ? false : q.t >= len(q, q.now) - 0.05;
    if (q.mode === 'calm') {
      if (u.hurtT > 6 && u.hp < 100) u.hp = Math.min(100, u.hp + 9 * dt);
      if (!calm && d < SEE && clear(q)) { alert(q, false); return; }
      if (q.go) { const a = Math.atan2(q.go[1] - e.y, q.go[0] - e.x); face(q, a, dt, 1.5); if (Math.hypot(q.go[0] - e.x, q.go[1] - e.y) < 0.5 || q.t > 9 || walk(q, e.face, q.N.clips.walk.speed_m_s * METRE * dt) == null) { q.go = null; q.t = 0; q.wait = rnd(4, 8); play(q, Math.random() < 0.35 ? 'idle2' : 'idle', 0.35); } else tread(q, dt, false); }
      else if (q.t > q.wait) { q.t = 0; const r = Math.random(); if (r < 0.5) { const a = Math.random() * 6.283, l = rnd(2, 6); q.go = [q.home[0] + Math.cos(a) * l, q.home[1] + Math.sin(a) * l]; play(q, 'walk', 0.35); } else { q.wait = rnd(5, 9); play(q, r < 0.72 ? 'idle2' : r < 0.86 ? 'eat' : 'idle', 0.4); } }
    } else if (q.mode === 'notice') {
      face(q, to, dt, 2.6); if (q.now === 'roar' && q.t > (q.N.clips.roar.shout_s || [0.85])[0] && q.t < (q.N.clips.roar.shout_s || [0, 2])[1] && Math.random() < dt * 22) breath(q);
      if (over) { if (q.now === 'notice' && !q.roared) { q.roared = true; set(q, 'notice', 'roar', 0.15); } else set(q, 'chase', 'run', 0.25); }
    } else if (q.mode === 'chase') {
      if (calm) { set(q, 'feast', 'eat', 0.4); return; } if (d > LOSE || home > LEASH) { set(q, 'home', 'walk', 0.4); q.roared = false; return; }
      q.rest -= dt; const off = face(q, to, dt, 3.2), act = q.rest <= 0 && off < 0.35 && clear(q) ? pick(q, d) : '';
      if (act) { q.lastAct = act; set(q, 'attack', act, 0.14); } else if (d > 1.7) { if (walk(q, Math.abs(turnTo(e.face, to)) < 1.2 ? e.face : to, q.N.clips.run.speed_m_s * METRE * pace * dt) == null && q.t > 3) set(q, 'home', 'walk', 0.4); else { play(q, 'run', 0.22); tread(q, dt, true); } } else play(q, 'idle', 0.25);
    } else if (q.mode === 'attack') {
      const hits = q.N.clips[q.now].hit_s || []; if (q.t < (hits[0] || 1) * 0.62) face(q, to, dt, 2.4);      // (it follows you while it winds up; then it is thrown, and you can be gone)
      if (q.did < hits.length && q.t >= hits[q.did]) { if (strike(q)) q.did = hits.length; else q.did++; }
      if (over) { q.rest = rnd(0.7, 1.5); set(q, 'watch', 'idle', 0.3); }
    } else if (q.mode === 'watch') { face(q, to, dt, 2.2); if (calm) { set(q, 'feast', 'eat', 0.4); return; } if (q.t > q.rest) { q.rest = 0; set(q, 'chase', d > 2 ? 'run' : 'idle', 0.25); }
    } else if (q.mode === 'hurt' || q.mode === 'stagger') { if (over) { q.rest = 0.3; set(q, 'watch', 'idle', 0.2); }
    } else if (q.mode === 'feast') { if (q.t > 5) { set(q, 'home', 'walk', 0.5); q.roared = false; }
    } else if (q.mode === 'home') {
      const a = Math.atan2(q.home[1] - e.y, q.home[0] - e.x); face(q, a, dt, 2); if (u.hurtT > 3) u.hp = Math.min(100, u.hp + 18 * dt); tread(q, dt, false);
      if (home < 1 || walk(q, e.face, q.N.clips.walk.speed_m_s * METRE * 1.0 * dt) == null || q.t > 40) { set(q, 'calm', 'idle', 0.4); q.go = null; q.wait = rnd(2, 5); } else if (!calm && d < SEE * 0.6 && home < LEASH * 0.6 && q.t > 4) set(q, 'chase', 'run', 0.3);
    } else if (q.mode === 'die') {
      const f = q.N.clips.die.falls_s || 1.2; if (!q.fell && q.t > f) { q.fell = true; dust(e.x + Math.cos(e.face), e.y + Math.sin(e.face), 12, 1.6); if (sound()) sound().at('power_burst', e.x, e.y, 0.6); }
      const s = q.t - len(q, 'die') - 0.8; if (s > -0.8 && (q.steam -= dt) <= 0) { q.steam = 0.07; const a = Math.random() * 6.283, r = Math.random() * 1.6; puff(e.x + Math.cos(a) * r, e.z + rnd(0.2, 0.9), e.y + Math.sin(a) * r, rnd(0.7, 1.3), 0.6, rnd(1, 1.8), rnd(0.7, 1.5), true); }
      if (s > 0) fade(q, 1 - s / 2.6); if (s > 2.6) { set(q, 'dead'); q.root.visible = false; }
    } else if (q.mode === 'dead' && q.t > BACK_IN && (d > 9 || calm)) { [e.x, e.y] = q.home; e.face = Math.random() * 6.283; q.yaw = yawOf(e.face); u.hp = 100; u.show = 0; q.roared = false; fade(q, 1); q.root.visible = true; set(q, 'calm', 'idle', 0); q.wait = rnd(2, 5); for (let i = 0; i < 10; i++) puff(e.x + rnd(-1, 1), W.heightAt(e.x, e.y) + rnd(0.3, 2.6), e.y + rnd(-1, 1), rnd(0.8, 1.4), 0.6, rnd(0.8, 1.5), 0.6, true); }
  }
  function fade(q, o) { for (const m of q.mats) { const t = o < 0.999; if (m.alphaHash !== t) { m.alphaHash = t; m.needsUpdate = true; } m.opacity = Math.max(0, o); }      // (grain by grain, so that nothing inside it shows through)
    q.sh.visible = o > 0.5; }
  const jv = V3(0, 0, 0); function breath(q) { if (!q.jaw) return; q.jaw.getWorldPosition(jv); puff(jv.x + Math.cos(q.e.face) * 0.7, jv.y, jv.z + Math.sin(q.e.face) * 0.7, rnd(0.3, 0.6), 0.5, 0.7, 0.5, true); }
  // ---------------------------------------------------------------- called by the game, every picture
  function update(dt, on, camera) {
    if (on !== shown) { shown = on; for (const q of all) if (on) scene.add(q.root); else q.root.removeFromParent(); }
    if (!on) { for (const z of puffs) z.s.visible = false; return; } t0 += dt;
    // they come one after another once everybody else is there; on a phone, when somebody goes out to them
    if (!busy && next < KIND.length && t0 > 2.5) { const n = next, K = KIND[n]; if (!phone || t0 > 12 || Math.hypot(P.x - K.den[0], P.y - K.den[1]) < 40) { busy = true; bring(K, n).then((q) => { all.push(q); if (shown) scene.add(q.root); busy = false; next++; lost = 0; }).catch((err) => { console.error(err); busy = false; t0 = -15; if (++lost >= 3) { lost = 0; next++; } }); } }
    for (const q of all) {
      q.u.show = Math.max(0, q.u.show); if (q.mode === 'dead') { q.t += dt; live(q, 0); continue; }
      live(q, dt); const e = q.e, d = camera ? Math.hypot(camera.position.x - e.x, camera.position.z - e.y) : 0; e.z += (W.heightAt(e.x, e.y) - e.z) * (1 - Math.exp(-dt * 10)); e.move = q.mode === 'chase' ? 'run' : 'stand';
      const want = yawOf(e.face); q.yaw += turnTo(q.yaw, want) * (1 - Math.exp(-dt * 12)); q.turn.rotation.y = q.yaw; q.root.position.set(e.x, e.z, e.y);
      q.owe = (q.owe || 0) + dt; if (q.owe > (d > 45 ? 0.12 : d > 24 ? 0.05 : phone && d > 12 ? 0.032 : 0)) { q.mixer.update(q.owe); q.owe = 0; }
    }
    for (const z of puffs) { if (!z.s.visible) continue; z.t += dt; const k = z.t / z.life; if (k >= 1) { z.s.visible = false; continue; } z.s.position.addScaledVector(z.v, dt); z.v.multiplyScalar(1 - 1.6 * dt); z.s.scale.setScalar(z.r * (0.6 + 1.5 * k)); z.s.material.opacity = z.o * Math.min(1, k * 8) * (1 - k); }
  }
  return { update, hurt, list: () => (shown ? all.filter((q) => q.mode !== 'dead' && q.mode !== 'die' && q.root.parent) : []), bodies: () => (shown ? all.filter((q) => q.mode !== 'dead') : []), slow: (q, s) => { q.slow = Math.max(q.slow, s); }, stun: (k, s) => { const q = all.find((z) => z.k === k); if (q) q.stun = Math.max(q.stun, s * 0.5); }, all: () => all };
}
