// What moves on Kaede as she fights (release 168, the owner: "higher-intensity character motion during execution - including flying hair,
// trailing cloth/effects, and stronger overall energy buildup and release"; "so it feels crisp and responsive"). Over whatever move she is in, also
// walking or running: as her laser or her super power gathers, her hair and skirt lift; as it goes off they are blown back, and stream and flutter
// for as long as the laser burns, and she shakes with it; each bubble kicks her arm and shoulders. Everything is put back before the next picture.
export function createKaede({ THREE }) {
  const all = new Map(), V = () => new THREE.Vector3(), Q = () => new THREE.Quaternion(), d = V(), wind = V(), ax = V(), a = V(), b = V(), q = Q(), q2 = Q(), UP = V().set(0, 1, 0);
  const soft = (x0, x1, x) => { x = Math.min(1, Math.max(0, (x - x0) / (x1 - x0))); return x * x * (3 - 2 * x); };
  // her chains: the bones in order, how far each gives (degrees), how quickly it flutters
  function chains(p) {
    const at = (n) => p.body.getObjectByName(n), list = [], chain = (names, give, at0, out = 0) => { const bs = names.map(at); if (bs.every(Boolean)) list.push({ bs, give, at: at0, out }); };
    for (let k = 0; k < 7; k++) chain(['a', 'b', 'c'].map((l) => `hb${k}${l}`), [22, 30, 36], k * 0.9, (k - 3) / 3);
    for (const s of ['_L', '_R']) chain(['hl_a' + s, 'hl_b' + s], [12, 20], s === '_L' ? 2 : 4.4, s === '_L' ? 1 : -1);
    chain(['rib'], [34], 1.2); chain(['cbow'], [20], 3.1);
    const skirt = []; for (let k = 0; k < 12; k++) { const x = at(`sk${k}a`), y = at(`sk${k}b`); if (x && y) skirt.push({ bs: [x, y], give: [15, 20], at: k * 0.8, out: 0 }); }
    return { list, skirt, hips: at('hips'), body: ['spine', 'chest', 'uarm_R', 'head'].map(at) };
  }
  function of(p) { let s = all.get(p); if (!s || s.body !== p.body) { s = { body: p.body, mine: [], lift: 0, blow: 0, kick: 0, was: -1, hit: null, t: 0, c: chains(p) }; all.set(p, s); } return s; }
  const keep = (s, o) => s.mine.push([o, o.quaternion.clone()]);
  // turns a bone, in the world, about an axis
  function turn(s, o, axis, ang) { if (!o || Math.abs(ang) < 1e-4) return; keep(s, o); o.parent.getWorldQuaternion(q); q2.setFromAxisAngle(axis, ang); o.quaternion.premultiply(q.clone().invert().multiply(q2).multiply(q)); o.updateWorldMatrix(false, true); }
  function before(p) { const s = all.get(p); if (!s) return; for (let i = s.mine.length - 1; i >= 0; i--) s.mine[i][0].quaternion.copy(s.mine[i][1]); s.mine.length = 0; }
  function update(p, dt, LASER) {
    const s = of(p), h = p.hit, t = h ? h.t : -1, mv = h ? h.mv : ''; if (s.hit !== h) { s.hit = h; s.was = -1; } s.t += dt;
    let lift = 0, blow = 0;
    if (mv === 'attack_laser') { lift = 1.15 * soft(0.12, LASER.on - 0.04, t) * (1 - soft(LASER.on, LASER.on + 0.12, t)); blow = t >= LASER.on && t < LASER.off ? 1 : 0; if (t >= LASER.on && s.was < LASER.on) { s.blow = 1.55; s.kick = 1.1; } }
    else if (mv === 'attack_power') { lift = 0.7 * soft(0.5, 1.2, t) * (1 - soft(1.28, 1.4, t)); blow = t >= 1.3 && t < 1.75 ? 0.9 * (1 - soft(1.45, 1.75, t)) : 0; if (t >= 1.3 && s.was < 1.3) { s.blow = 1.5; s.kick = 1; } }
    else if (mv === 'attack_aim') { if (t >= 0.45 && s.was < 0.45 && s.was >= 0) { s.kick = 0.8; s.blow = Math.max(s.blow, 0.35); } }
    s.was = t; s.lift += (lift - s.lift) * (1 - Math.exp(-dt * 9)); s.blow += (blow - s.blow) * (1 - Math.exp(-dt * (blow > s.blow ? 16 : 7))); s.kick *= Math.exp(-dt * 12);
    const hot = s.lift + s.blow; if (hot < 0.01 && s.kick < 0.01) return;
    p.body.updateWorldMatrix(true, true); const f = p.e.face, fx = Math.cos(f), fz = Math.sin(f), T = s.t; ax.set(fx, 0, fz).cross(UP);      // up over the front
    // the body: kicked back, then shaking against it
    const shake = s.blow * (0.5 * Math.sin(T * 61) + 0.5 * Math.sin(T * 47 + 1.3)), [spine, chest, arm, hd] = s.c.body, deg = Math.PI / 180;
    turn(s, spine, ax, (2.2 * s.kick + 0.35 * shake) * deg); turn(s, chest, ax, (2.4 * s.kick + 0.4 * shake) * deg); turn(s, arm, ax, (7.5 * s.kick + 0.8 * shake) * deg); turn(s, hd, ax, -(2.6 * s.kick + 0.5 * shake) * deg);
    if (hot < 0.01) return;
    // the wind of it: from the front, and up from under her as it gathers
    wind.set(-fx, 0.62, -fz).multiplyScalar(s.blow).addScaledVector(UP, s.lift * 1.1); const much = Math.min(1.5, wind.length()); if (much < 0.02) return; wind.normalize();
    // seen from behind it must show too: the outer locks fan out, and gusts throw it all from side to side
    const gust = 0.42 * Math.sin(T * 3.3) + 0.26 * Math.sin(T * 7.9 + 1), g = new THREE.Vector3();
    const flow = (c, k, tx = 0, tz = 0) => { g.copy(wind).addScaledVector(ax, -(c.out * 0.85 + gust) * Math.min(1, s.blow + 0.3 * s.lift)); g.x += tx; g.z += tz; g.normalize(); c.bs.forEach((o, i) => { const next = c.bs[i + 1]; o.getWorldPosition(a); if (next) { next.getWorldPosition(b); d.copy(b).sub(a); } else if (i) { c.bs[i - 1].getWorldPosition(b); d.copy(a).sub(b); } else d.set(0, -1, 0); d.normalize(); const x = b.crossVectors(d, g), l = x.length(); if (l < 0.05) return; x.multiplyScalar(1 / l); const w = 0.74 + 0.30 * Math.sin(T * 15 + c.at - i * 1.15) + 0.16 * Math.sin(T * 27 + c.at * 2.1 - i * 1.7); turn(s, o, x.clone(), c.give[i] * k * much * w * l * deg); }); };
    for (const c of s.c.list) flow(c, 1);
    if (s.c.hips) { const hp = s.c.hips.getWorldPosition(V()); for (const c of s.c.skirt) { c.bs[0].getWorldPosition(a); const ox = a.x - hp.x, oz = a.z - hp.z, l = Math.hypot(ox, oz) || 1, behind = -(ox * fx + oz * fz) / l; if (behind > -0.4) flow(c, 0.6 + 0.4 * behind, (ox / l) * 1.1, (oz / l) * 1.1); } }      // the back and the sides of the skirt; its front stays down
  }
  return { before, update, put: (p) => { before(p); all.delete(p); }, hot: (p) => { const s = all.get(p); return s ? s.blow + s.lift : 0; } };
}
