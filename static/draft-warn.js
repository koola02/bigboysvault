// Where an enemy's big attack will come down (the owner, 18 Dec 2026, "Mechanics: 14"): a ring on the ground from the moment they begin it until it lands, as wide as it hits, and a second one in it that grows until it fills it: then it lands. Faint
// for whoever stands clear of it, bright for whoever it threatens. What is sent at this very player (Sora's cat, Yuna's thread and her angel's slow) has its ring round their own feet. Nothing about the attacks themselves is changed.
// How long each takes to leave the hand and to fly, and how wide it is: the same numbers as src/draft_bot.rs `burst_of`.
const lim = (v, a, b) => Math.max(a, Math.min(b, v)), FALLS = {
  kaede: { send: 1.3, fly: (d) => 0.95 * lim(d / 12.5, 0.5, 1.7), wide: (d) => 2.35 * lim(d / 6.5, 1.15, 1.6) + 0.25 }, russguy: { send: 0.66, fly: (d) => 0.6 + Math.min(0.62, d * 0.026), wide: () => 2.05 },
  taurion: { send: 1.3, fly: (d) => 0.38 + Math.min(0.8, d * 0.032), wide: () => 6.5 }, reaper: { send: 1.3, fly: (d) => 1.25 * lim(d / 13, 0.35, 1.7), wide: () => 2 } };
// `me()`: this player's own; `foe(p)`: on the other side; `aim(p)`: where their attack goes; `at(p)`: whom it is sent at, if at somebody; `high(x, y)`: how high the ground is
export function createWarn({ THREE, scene, me, foe, aim, at, high }) {
  const hoop = (() => { const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'), g = x.createRadialGradient(128, 128, 96, 128, 128, 128); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.72, 'rgba(255,255,255,.22)'); g.addColorStop(0.86, '#fff'); g.addColorStop(0.95, '#fff'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 256, 256); return new THREE.CanvasTexture(c); })();
  const flat = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), pool = [], on = new Map();
  const one = () => { const m = new THREE.Mesh(flat, new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, map: hoop, color: 0xff5a36, opacity: 0, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -12 })); m.renderOrder = 6; m.visible = false; scene.add(m); return m; };
  const take = () => pool.pop() || { a: one(), b: one() }, free = (q) => { q.s.a.visible = q.s.b.visible = false; pool.push(q.s); };
  for (let i = 0; i < 2; i++) pool.push({ a: one(), b: one() });      // (made before anybody needs them)
  function begins(p) {
    const mv = p.hit.mv, id = p.c.id, m = me(); if (mv === 'attack_power' && FALLS[id]) { const f = (aim(p) || {}).foot; if (!f) return null; const d = Math.hypot(f.x - p.e.x, f.z - p.e.y), F = FALLS[id]; return { x: f.x, y: f.z, r: F.wide(d), long: F.send + F.fly(d) }; }
    if (m && at(p) === m && ((id === 'felis' && mv === 'attack_power') || (id === 'yuna' && /^attack_(string|power)$/.test(mv)))) return { own: true, r: 0.85, long: mv === 'attack_string' ? 0.95 : id === 'felis' ? 1.1 : 1.52 + 0.025 * Math.hypot(m.e.x - p.e.x, m.e.y - p.e.y) };
    return null;
  }
  function step(dt, list) {
    const m = me(); for (const p of list) { if (!p.hit || !p.done || p.e.dead || on.has(p) && on.get(p).h === p.hit || !foe(p)) continue; const w = begins(p), was = on.get(p); if (was) { free(was); on.delete(p); } if (w) on.set(p, { ...w, h: p.hit, t: 0, k: 0, s: take() }); }
    for (const [p, q] of on) {
      q.t += dt; const u = q.t / q.long; if (u >= 1 || (p.e.dead && q.t < 0.5) || (q.own && (!m || m.e.dead || (m === me() && at(p) !== m)))) { free(q); on.delete(p); continue; } if (q.own) { q.x = m.e.x; q.y = m.e.y; }
      const z = high(q.x, q.y) + 0.07, near = q.own || (m && Math.hypot(m.e.x - q.x, m.e.y - q.y) < q.r + 0.35), k = (near ? 0.95 : 0.4) * Math.min(1, q.t / 0.12); q.k += (k - q.k) * Math.min(1, dt * 14);
      q.s.a.visible = q.s.b.visible = true; q.s.a.position.set(q.x, z, q.y); q.s.b.position.set(q.x, z + 0.01, q.y); q.s.a.scale.setScalar(q.r * 2.1); q.s.b.scale.setScalar(Math.max(0.1, q.r * 2.1 * u)); q.s.a.material.opacity = q.k; q.s.b.material.opacity = q.k * 0.7;
    }
  }
  return { step, count: () => on.size, info: () => [...on].map(([p, q]) => ({ who: p.c.id, x: q.x, y: q.y, r: q.r, left: q.long - q.t, own: !!q.own })) };
}
