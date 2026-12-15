// Yuna's powers (the owner, 12 Dec 2026: "Skyblue and white perhaps, white feathers heavenly objects"; she is Support). She herself stands on the ground like everybody else.
//   her basic attack: two scissors at once, thrown as boomerangs round the same long ring, one each way; they cross where she aims and come back to her hands, and
//   whoever they touch, going or coming, is hurt ("All path deals damage if they touch the enemy");
//   her second skill, Angel's Thread ("a bright string (same as her halo) that wraps around an aimed enemy and pull them closer to a half distance between them"):
//   thrown from her hand, three times round them, pulled tight; they come all the way, to a step in front of her (13 Dec: "Pull all the way rather"), and it loosens and fades. Nobody aimed at: it misses;
//   her super, Guardian Angel ("herself - she casts her winged version to a target team mate to heal or target enemy to slow them down 80 percent. 5 seconds"): an angel of
//   light steps out of her and flies to whoever the mark is on (nobody: herself), and stays five seconds: 12 health a second, or a fifth of their speed.
// Her moves are made by 3d/out/yuna/anim2 and anim2_angel (yattacks.py, yangel.py); the times below are theirs. How a wing is built and beats: the Feather Atlas
// (fws.gov/lab/featheratlas); Berg & Biewener 2010; PMC10942624 (doves: wide open in the middle of the downstroke).
const WHO = 'yuna', TAU = Math.PI * 2, RAD = Math.PI / 180;
const K1 = { take: 0.07, fire: 0.3, busy: 0.5 };
export const SHEAR = { attack_shear1: K1, attack_shear2: K1 };
// the string, in seconds from the button: it leaves her hand, is round them, is tight, they come, they are there, it is gone; `miss`: how long she is busy when it has caught
// nobody; `range` in map squares (1.36 m)
export const STRING = { fire: 0.3, catch: 0.6, tight: 0.95, pull: 1, end: 1.85, gone: 2.2, busy: 2.05, miss: 0.85, range: 14, turns: 3 };
// her angel: when it leaves her, how long it stays, the health it gives a second, the speed it leaves
import { tune } from '/static/draft-tune.js?v=201';
export const SEND = { at: 0.72, busy: 1.35, get secs() { return tune('c.yuna.secs', 5); }, get heal() { return tune('c.yuna.heal', 12); }, get left() { return Math.max(0, 1 - tune('c.yuna.slow', 80) / 100); }, range: 22 };

// figure: another of her, for the angel; move: plays its one move and lets its hair fly; prey: whom the string goes for; goal: whom the angel goes to; me: this game's own player
export function createAngel({ THREE, scene, camera, renderer, aim, land, drop, feet, inside, figure, move, prey = () => null, goal = () => null, me = () => null, foes = () => [], warm = () => {}, onTouch = () => {}, onCatch = () => {}, onMend = () => {}, onSlow = () => {}, onNoise = () => {}, reach = () => STRING.range }) {
  const V = () => new THREE.Vector3(), v = V(), u = V(), w = V(), q = new THREE.Quaternion(), M = new THREE.Matrix4();
  const mid = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), soft = (a, b, x) => { x = mid((x - a) / (b - a)); return x * x * (3 - 2 * x); }, mix = (a, b, k) => a + (b - a) * k, rnd = (a, b) => a + Math.random() * (b - a);
  // ------------------------------------------------------------------ the pictures
  const pic = (wd, hg, draw) => { const c = document.createElement('canvas'); c.width = wd; c.height = hg; draw(c.getContext('2d'), wd, hg); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
  const INK = '#4f86bd';
  // a feather, its root at (0, 0), its tip up at (0, -l): the narrow side of it (the front one) on the left
  function feather(x, l, a, b, o = {}) {
    const g = x.createLinearGradient(0, 0, 0, -l); g.addColorStop(0, o.root || '#b9dcfa'); g.addColorStop(0.4, '#eef7ff'); g.addColorStop(1, o.tip || '#ffffff');
    x.beginPath(); x.moveTo(0, 0); x.bezierCurveTo(-a * 0.7, -l * 0.1, -a * 1.1, -l * 0.45, -a * 0.9, -l * 0.75); x.bezierCurveTo(-a * 0.8, -l * 0.92, -a * 0.2, -l, a * 0.25, -l); x.bezierCurveTo(b * 0.75, -l * 0.97, b * 1.12, -l * 0.8, b * 1.08, -l * 0.55); x.bezierCurveTo(b * 1.04, -l * 0.3, b * 0.6, -l * 0.08, 0, 0); x.closePath();
    x.fillStyle = g; x.fill(); x.strokeStyle = o.ink || INK; x.lineWidth = o.lw; x.lineJoin = 'round'; x.stroke(); x.save(); x.clip(); x.strokeStyle = 'rgba(160,205,240,.5)'; x.lineWidth = o.lw * 0.4; for (let i = 2; i < 9; i += 2) { const y = -l * (0.1 + i * 0.1); x.beginPath(); x.moveTo(0, y); x.quadraticCurveTo(-a * 0.6, y - l * 0.05, -a * 1.2, y - l * 0.12); x.moveTo(0, y); x.quadraticCurveTo(b * 0.6, y - l * 0.05, b * 1.3, y - l * 0.14); x.stroke(); } x.restore();
    x.strokeStyle = o.ink || INK; x.lineWidth = o.lw * 0.8; x.beginPath(); x.moveTo(0, -l * 0.01); x.quadraticCurveTo(-a * 0.12, -l * 0.5, a * 0.08, -l * 0.9); x.stroke();
  }
  const FEATHER = pic(96, 96, (x) => { x.translate(34, 88); x.rotate(0.42); feather(x, 84, 13, 17, { lw: 2.4, ink: '#3f7fc4', root: '#bcdcf8' }); });
  const star = (x, r, r2) => { x.beginPath(); for (let i = 0; i < 8; i++) { const a = (i * Math.PI) / 4, R = i % 2 ? r2 : r; x.lineTo(Math.sin(a) * R, -Math.cos(a) * R); } x.closePath(); };
  const STAR = pic(64, 64, (x) => { x.translate(32, 32); const g = x.createRadialGradient(0, 0, 0, 0, 0, 30); g.addColorStop(0, 'rgba(150,220,255,.9)'); g.addColorStop(1, 'rgba(150,220,255,0)'); x.fillStyle = g; x.fillRect(-32, -32, 64, 64); star(x, 30, 6); x.fillStyle = '#fff'; x.fill(); });
  const PLUS = pic(64, 64, (x) => { x.translate(32, 32); x.lineCap = 'round'; for (const [c, l] of [['#3fa9f5', 17], ['#ffffff', 10]]) { x.strokeStyle = c; x.lineWidth = l; x.beginPath(); x.moveTo(0, -18); x.lineTo(0, 18); x.moveTo(-18, 0); x.lineTo(18, 0); x.stroke(); } });
  const GLOW = pic(64, 64, (x) => { const g = x.createRadialGradient(32, 32, 0, 32, 32, 31); g.addColorStop(0, '#fff'); g.addColorStop(0.3, 'rgba(214,240,255,.9)'); g.addColorStop(1, 'rgba(110,200,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); });
  const HOOP = pic(512, 512, (x) => { x.translate(256, 256); for (const [r, l, c] of [[236, 22, 'rgba(90,185,255,.95)'], [232, 11, '#fff']]) { x.strokeStyle = c; x.lineWidth = l; x.beginPath(); x.arc(0, 0, r, 0, 7); x.stroke(); } });
  // ------------------------------------------------------------------ little things that fly and fade
  const bits = [];
  function bit(t, x, y, z, vx, vy, vz, T, size, o = {}) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false, rotation: o.rot != null ? o.rot : rnd(0, 6.28) })); s.renderOrder = 11; s.position.set(x, y, z); s.scale.setScalar(size); scene.add(s); bits.push({ s, v: [vx, vy, vz], t: 0, T, size, pull: 0, drag: 0, spin: 0, to: 0, hold: 0.4, sway: 0, ...o }); }
  // a ring lying flat, opening out
  const flatRing = new THREE.PlaneGeometry(1, 1); flatRing.rotateX(-Math.PI / 2);
  function hoop(x, y, z, a, b, T, rise = 0) { const s = new THREE.Mesh(flatRing, new THREE.MeshBasicMaterial({ map: HOOP, transparent: true, depthWrite: false, side: THREE.DoubleSide })); s.renderOrder = 9; s.frustumCulled = false; s.position.set(x, y, z); s.scale.setScalar(a); scene.add(s); bits.push({ s, v: [0, rise, 0], t: 0, T, size: a, to: b, pull: 0, drag: 0, spin: 0, hold: 0.25, sway: 0, flat: true }); }
  function stepBits(dt) { for (let i = bits.length - 1; i >= 0; i--) { const b = bits[i], k = (b.t += dt) / b.T; if (k >= 1) { scene.remove(b.s); b.s.material.dispose(); bits.splice(i, 1); continue; } const d = Math.exp(-b.drag * dt); for (let j = 0; j < 3; j++) b.v[j] *= d; b.v[1] -= b.pull * dt; const sw = b.sway ? Math.sin(b.t * 3.1 + b.T * 9) * b.sway : 0; b.s.position.x += (b.v[0] + sw) * dt; b.s.position.y += b.v[1] * dt; b.s.position.z += (b.v[2] + sw * 0.6) * dt; if (!b.flat) b.s.material.rotation += (b.spin + sw) * dt; b.s.scale.setScalar(b.to ? b.size + (b.to - b.size) * (1 - (1 - k) ** 2) : b.size * mid(k * 10)); b.s.material.opacity = (1 - soft(b.hold, 1, k)) * soft(1.6, 3, b.s.position.distanceTo(camera.position)); } }      // (nothing flies into the eye)
  // where in her hand: between her fingers
  function palm(p, sf, out) { const b = p.handsY || (p.handsY = { _R: [p.body.getObjectByName('fm1_R'), p.body.getObjectByName('hand_R')], _L: [p.body.getObjectByName('fm1_L'), p.body.getObjectByName('hand_L')] }), [f, h] = b[sf]; if (!f || !h) return false; f.updateWorldMatrix(true, false); f.getWorldPosition(out); h.getWorldPosition(u); out.lerp(u, 0.15); return true; }
  // ------------------------------------------------------------------ the scissors: two blades open on a pin, a ring for each finger; silver and sky blue, a drawn line round them
  const flat = (c, o = {}) => new THREE.MeshBasicMaterial({ color: c, ...o });
  const MT = { blade: flat(0xeef6ff), edge: flat(0xa9cdf0), grip: flat(0x55b8ff), pin: flat(0xffffff), line: flat(0x1f4f86, { side: THREE.BackSide }) };
  const PARTS = (() => {
    const sh = (pts) => { const s = new THREE.Shape(); pts.forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y))); s.closePath(); return s; }, ex = (s, d) => new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false, curveSegments: 16 }).translate(0, 0, -d / 2);
    // one half of it: the blade points up, its ring is below
    const blade = [[-0.035, -0.06], [0.05, -0.06], [0.062, 0.1], [0.05, 0.42], [0.006, 0.62], [-0.02, 0.3]], edge = [[-0.035, -0.04], [0.004, -0.02], [0.02, 0.3], [0.006, 0.62], [-0.02, 0.3]], shank = [[-0.03, -0.02], [0.04, -0.02], [0.012, -0.2], [-0.05, -0.2]];
    const loop = (r, hole) => { const s = new THREE.Shape(), h = new THREE.Path(); s.absellipse(-0.045, -0.31, r, r + 0.03, 0, TAU); h.absellipse(-0.045, -0.31, hole, hole + 0.027, 0, TAU); s.holes.push(h); return s; };
    const fat = (pts, m) => { const cx = pts.reduce((a, b) => a + b[0], 0) / pts.length, cy = pts.reduce((a, b) => a + b[1], 0) / pts.length; return pts.map(([x, y]) => { const l = Math.hypot(x - cx, y - cy) || 1; return [x + ((x - cx) / l) * m, y + ((y - cy) / l) * m]; }); };
    return [[ex(sh(blade), 0.018), MT.blade], [ex(sh(edge), 0.022), MT.edge], [ex(sh(shank), 0.022), MT.grip], [ex(loop(0.11, 0.07), 0.028), MT.grip], [ex(sh(fat(blade, 0.026)), 0.045), MT.line], [ex(sh(fat(shank, 0.024)), 0.047), MT.line], [ex(loop(0.132, 0.052), 0.052), MT.line]];
  })(), PIN = new THREE.CylinderGeometry(0.032, 0.032, 0.11, 12).rotateX(Math.PI / 2);
  function scissors() {
    const g = new THREE.Group(); for (const s of [1, -1]) { const half = new THREE.Group(); for (const [geo, m] of PARTS) { const x = new THREE.Mesh(geo, m); x.frustumCulled = false; half.add(x); } half.scale.x = s; half.rotation.z = -s * 0.42; half.position.z = s * 0.016; g.add(half); }
    const pin = new THREE.Mesh(PIN, MT.pin); pin.frustumCulled = false; g.add(pin); scene.add(g); return g;
  }
  // the thin trail of light each leaves
  const TN = 16;
  function trail() {
    const g = new THREE.BufferGeometry(), c = new Float32Array(TN * 8), ix = []; for (let i = 0; i < TN; i++) { const k = 1 - i / (TN - 1); for (let j = 0; j < 2; j++) c.set([mix(0.1, 0.9, k * k), mix(0.42, 0.97, k * k), 1, 0.85 * k], (i * 2 + j) * 4); if (i < TN - 1) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); }
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(TN * 6), 3)); g.setAttribute('color', new THREE.BufferAttribute(c, 4)); g.setIndex(ix); const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide })); m.frustumCulled = false; m.renderOrder = 6; scene.add(m); return { m, at: [] };
  }
  function stepTrail(t, pos, wide) {
    t.at.unshift(pos.clone()); if (t.at.length > TN) t.at.pop(); const P = t.m.geometry.attributes.position;
    for (let i = 0; i < TN; i++) { const n = t.at.length - 1, a = t.at[Math.min(i, n)], b = t.at[Math.min(i + 1, n)], c = t.at[Math.max(0, Math.min(i, n) - 1)]; v.copy(c).sub(b); w.copy(camera.position).sub(a); v.cross(w); const l = v.length(); if (l > 1e-6) v.multiplyScalar((wide * (1 - i / TN)) / l); else v.set(0, 0, 0); P.setXYZ(i * 2, a.x + v.x, a.y + v.y, a.z + v.z); P.setXYZ(i * 2 + 1, a.x - v.x, a.y - v.y, a.z - v.z); } P.needsUpdate = true;
  }
  const state = new Map(), flying = []; let shown = false; const FAST = 19, BIG = 0.36, SF = ['_L', '_R'];
  const of = (p) => { let a = state.get(p); if (!a) { a = { was: -1, h: null, hold: null, str: null }; state.set(p, a); } return a; };
  function stepShears(p, a) {
    const t = p.hit ? p.hit.t : -1, K = p.hit && SHEAR[p.hit.mv];
    if (K && t >= K.take && t < K.fire) {
      if (!a.hold) a.hold = [scissors(), scissors()]; const k = p.size / 1.25;
      a.hold.forEach((g, i) => { if (!palm(p, SF[i], v)) return; g.position.copy(v); g.position.y += 0.06 * k; g.scale.setScalar(BIG * 0.8 * k * soft(K.take, K.take + 0.08, t)); g.rotation.set(-0.5, -p.e.face + Math.PI / 2, (i ? -1 : 1) * (0.5 + t * 2)); });
    } else if (a.hold) { for (const g of a.hold) scene.remove(g); a.hold = null; }
    if (K && t >= K.fire && a.was < K.fire) toss(p);
  }
  function toss(p) {
    const from = V(), to = aim(p).clone(), f = aim(p).foot; palm(p, '_R', from); palm(p, '_L', w); from.lerp(w, 0.5); to.y = Math.max(to.y, (f ? land(f.x, f.z) : -1e9) + 0.45);
    const dx = to.x - from.x, dz = to.z - from.z, L = Math.hypot(dx, dz) || 0.01, l = Math.max(L, 2.2); if (L < l) { to.x = from.x + (dx / L) * l; to.z = from.z + (dz / L) * l; }
    // (15 Dec 2026) whoever stands right before her was inside the ring the scissors flew, and they never touched him: for him they go out narrow, one at each side
    let near = 9; for (const q of foes(p)) { const x = q.e.x - from.x, z = q.e.y - from.z, d = (x * dx + z * dz) / L; if (d > -0.3 && d < 2 && Math.abs(x * dz - z * dx) / L < 0.6) near = Math.min(near, Math.max(0, d)); }
    const wide = near < 2 ? 0.3 + 0.2 * near : mid(l * 0.2, 0.75, 2.1), T = mid((l * 2 + wide * 2.6) / FAST, 0.55, 2.4);
    for (const s of [1, -1]) flying.push({ p, mv: p.hit.mv, g: scissors(), tr: trail(), s, from: from.clone(), to: to.clone(), dx: dx / L, dz: dz / L, wide, T, t: 0, wait: near < 2 ? 9 : 0.4, pos: from.clone(), was: from.clone(), hits: new Map(), back: null, a: rnd(0, 6) });
    bit(GLOW, from.x, from.y, from.z, 0, 0, 0, 0.14, 0.2, { to: 0.5 }); bit(STAR, from.x, from.y, from.z, 0, 0, 0, 0.2, 0.12, { to: 0.4, spin: 3 });
  }
  const home = V();
  function stepFlying(dt) {
    for (let i = flying.length - 1; i >= 0; i--) {
      const a = flying[i]; a.t += dt; const alive = !a.p.gone && a.p.body; if (!alive || !palm(a.p, a.s > 0 ? '_L' : '_R', home)) home.copy(a.from);
      a.was.copy(a.pos); let done = false;
      if (a.back) { v.copy(home).sub(a.pos); const l = v.length(), m = FAST * dt; if (l <= m + 0.15) done = true; else a.pos.addScaledVector(v, m / l); }
      else {
        // out along one side of a long ring and back along the other; the way back is to wherever she is by then
        const k = mid(a.t / a.T), e = k + 0.045 * Math.sin(k * TAU), th = e * TAU, n = (1 - Math.cos(th)) / 2, side = Math.sin(th) * a.wide * a.s, b = soft(0.5, 1, e);
        v.copy(a.from).lerp(home, b); a.pos.set(mix(v.x, a.to.x, n) - a.dz * side, mix(v.y, a.to.y, n), mix(v.z, a.to.z, n) + a.dx * side); if (k >= 1) done = true;
        // a rock in the way: it springs back to her
        const g = land(a.pos.x, a.pos.z); if (a.t > 0.08 && k < 0.9) { if (g > a.pos.y + 0.2) { a.back = true; a.pos.copy(a.was); bit(STAR, a.pos.x, a.pos.y - drop(a.pos.x, a.pos.z), a.pos.z, 0, 0, 0, 0.22, 0.2, { to: 0.9, spin: 5 }); onNoise('steel', a.pos.x, a.pos.z, 0.4); } else a.pos.y = Math.max(a.pos.y, g + 0.3); }
      }
      // whoever it touches on the way
      { const far = a.pos.distanceTo(a.was), m = Math.max(1, Math.ceil(far / 0.2)), at = V(); for (let j = 1; j <= m; j++) { at.lerpVectors(a.was, a.pos, j / m); for (const f of foes(a.p)) if (!(a.hits.get(f.whole || f) > a.t - a.wait) && inside(f, at, 0.3)) { a.hits.set(f.whole || f, a.t); const y = at.y - drop(at.x, at.z); bit(STAR, at.x, y, at.z, 0, 0, 0, 0.22, 0.2, { to: 0.7, spin: 4 }); bit(GLOW, at.x, y, at.z, 0, 0, 0, 0.16, 0.25, { to: 0.65 }); for (let c = 0; c < 3; c++) bit(FEATHER, at.x, y, at.z, rnd(-1.6, 1.6), rnd(0.4, 1.8), rnd(-1.6, 1.6), rnd(0.5, 0.9), rnd(0.12, 0.2), { pull: 2, drag: 1.6, spin: rnd(-4, 4) }); onTouch(a.p, f, a.mv); } } }
      if (done || a.t > 6) { scene.remove(a.g, a.tr.m); a.tr.m.geometry.dispose(); a.tr.m.material.dispose(); flying.splice(i, 1); bit(STAR, home.x, home.y, home.z, 0, 0, 0, 0.2, 0.15, { to: 0.5, spin: 3 }); continue; }
      a.a += dt * 23 * a.s; const o = a.g.position.copy(a.pos); o.y -= drop(o.x, o.z) * mid(a.t * 4); a.g.scale.setScalar(BIG); a.g.rotation.set(-Math.PI / 2 + 0.5, 0, 0); a.g.rotateZ(a.a); stepTrail(a.tr, o, 0.06);
      if (Math.random() < dt * 16) bit(STAR, o.x + rnd(-0.1, 0.1), o.y + rnd(-0.1, 0.1), o.z + rnd(-0.1, 0.1), 0, -0.2, 0, rnd(0.25, 0.45), rnd(0.06, 0.13), { spin: 2 });
    }
  }
  // ------------------------------------------------------------------ the halo: a ring of light over and round the angel's head; the string is made of the same light
  const RING = new THREE.TorusGeometry(1, 0.075, 12, 64), RIM = new THREE.TorusGeometry(1, 0.115, 12, 64), ringM = flat(0xffffff), rimM = flat(0x58bcff, { side: THREE.BackSide }), AURA = pic(256, 256, (x) => { x.translate(128, 128); const g = x.createRadialGradient(0, 0, 60, 0, 0, 126); g.addColorStop(0, 'rgba(150,220,255,0)'); g.addColorStop(0.5, 'rgba(160,224,255,.75)'); g.addColorStop(0.62, 'rgba(160,224,255,.5)'); g.addColorStop(1, 'rgba(120,200,255,0)'); x.fillStyle = g; x.fillRect(-128, -128, 256, 256); });
  const HALO = { r: 0.142, up: 0.19, back: -0.03 }, tilt = new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI / 2 - 0.3, 0, 0)), CARD = new THREE.PlaneGeometry(3.2, 3.2);
  function ringOf(thin = 1) {
    const g = new THREE.Group(), s = new THREE.Mesh(CARD, new THREE.MeshBasicMaterial({ map: AURA, transparent: true, depthWrite: false, side: THREE.DoubleSide })), geo = (t, old) => (thin === 1 ? old : new THREE.TorusGeometry(1, t * thin, 10, 72)); s.renderOrder = 4;
    for (const x of [new THREE.Mesh(geo(0.075, RING), ringM), new THREE.Mesh(geo(0.115, RIM), rimM), s]) { x.frustumCulled = false; g.add(x); } scene.add(g); return g;
  }
  const dropRing = (g) => { if (!g) return; scene.remove(g); g.children[2].material.dispose(); if (g.children[0].geometry !== RING) { g.children[0].geometry.dispose(); g.children[1].geometry.dispose(); } };
  function layHalo(f, s, on, dt) {
    if (!s.ring) { s.ring = ringOf(); s.headB = f.body.getObjectByName('head'); } const b = s.headB; s.ring.visible = on > 0.02; if (!b) return;
    b.updateWorldMatrix(true, false); b.matrixWorld.decompose(v, q, w); const size = f.size * s.scale, k = size * HALO.r * on; s.ring.position.copy(v).add(u.set(0, HALO.up, HALO.back).multiplyScalar(size).applyQuaternion(q)); s.ring.quaternion.copy(q).multiply(tilt); s.ring.scale.set(k, k, size * HALO.r); s.ring.position.y += Math.sin(s.t * 2.2) * 0.012 * size;
    if (Math.random() < dt * 9 * on) { const A = rnd(0, TAU); s.ring.updateMatrixWorld(); v.set(Math.cos(A), Math.sin(A), 0).applyMatrix4(s.ring.matrixWorld); bit(STAR, v.x, v.y, v.z, 0, rnd(0.05, 0.3), 0, rnd(0.4, 0.8), rnd(0.06, 0.12), { spin: 2 }); }
  }
  // ------------------------------------------------------------------ a cord of light: a white core, a thin sky blue edge, a soft glow round it; as thick as the halo's ring
  const THICK = 0.0125, EDGE = 1.53, NS = 7, dotOf = () => (2 * Math.tan(((camera.fov || 50) * RAD) / 2)) / Math.max(1, renderer.domElement.height), ratio = () => Math.min(2, renderer.getPixelRatio());
  const STRIP = pic(4, 64, (x) => { const g = x.createLinearGradient(0, 0, 0, 64); for (const [at, a] of [[0, 0], [0.2, 0.1], [0.36, 0.38], [0.5, 0.8], [0.64, 0.38], [0.8, 0.1], [1, 0]]) g.addColorStop(at, `rgba(160,224,255,${a})`); x.fillStyle = g; x.fillRect(0, 0, 4, 64); });
  const ribbonIx = (n) => { const ix = []; for (let i = 0; i < n - 1; i++) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); return ix; }, dyn = (n, k) => { const a = new THREE.BufferAttribute(new Float32Array(n * k), k); a.setUsage(THREE.DynamicDrawUsage); return a; }, sides = (n) => { const a = dyn(n * 2, 2); for (let i = 0; i < n; i++) a.array.set([i / (n - 1), 0, i / (n - 1), 1], i * 4); return a; };
  const SN = Array.from({ length: NS }, (_, i) => [Math.cos((i / NS) * TAU), Math.sin((i / NS) * TAU)]);
  function cord(n) {
    const ix = []; for (let i = 0; i < n - 1; i++) for (let j = 0; j < NS; j++) { const a = i * NS + j, b = i * NS + ((j + 1) % NS); ix.push(a, b, a + NS, b, b + NS, a + NS); }
    const tube = (m) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', dyn(n * NS, 3)); g.setIndex(ix); const x = new THREE.Mesh(g, m); x.frustumCulled = false; scene.add(x); return x; }, g = new THREE.BufferGeometry(); g.setAttribute('position', dyn(n * 2, 3)); g.setAttribute('uv', sides(n)); g.setIndex(ribbonIx(n));
    const glow = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: STRIP, transparent: true, depthWrite: false, side: THREE.DoubleSide })); glow.frustumCulled = false; glow.renderOrder = 6; scene.add(glow);
    return { n, at: Array.from({ length: n }, V), r: new Float32Array(n), m: 0, core: tube(ringM), rim: tube(rimM), glow };
  }
  const dropCord = (c) => { for (const m of [c.core, c.rim, c.glow]) { scene.remove(m); m.geometry.dispose(); } c.glow.material.dispose(); };
  const cT = V(), cN = V(), cB = V(), cS = V();
  // laid along its first c.m places (c.at, and how thick there: c.r); never thinner than the picture can show
  function layCord(c, shine = 1) {
    const n = Math.min(c.n, c.m), on = n > 1; c.core.visible = c.rim.visible = c.glow.visible = on; if (!on) return; const P = c.core.geometry.attributes.position, Q = c.rim.geometry.attributes.position, G = c.glow.geometry.attributes.position, dot = dotOf() * ratio();
    cN.set(0.31, 0.12, 0.94);
    for (let i = 0; i < n; i++) {
      const a = c.at[i]; cT.copy(c.at[Math.min(n - 1, i + 1)]).sub(c.at[Math.max(0, i - 1)]); if (cT.lengthSq() < 1e-12) cT.set(0, 1, 0); cT.normalize(); cN.addScaledVector(cT, -cN.dot(cT)); if (cN.lengthSq() < 1e-6) cN.set(cT.y, -cT.x, 0.01); cN.normalize(); cB.crossVectors(cT, cN);
      cS.copy(camera.position).sub(a); const far = cS.length(), r0 = c.r[i], r = r0 <= 0 ? 0 : Math.max(r0, 0.75 * dot * far), e = r0 <= 0 ? 0 : Math.max(r * EDGE, r + 0.8 * dot * far);
      for (let j = 0; j < NS; j++) { const [x, y] = SN[j], k = (i * NS + j) * 3, dx = cN.x * x + cB.x * y, dy = cN.y * x + cB.y * y, dz = cN.z * x + cB.z * y; P.array[k] = a.x + dx * r; P.array[k + 1] = a.y + dy * r; P.array[k + 2] = a.z + dz * r; Q.array[k] = a.x + dx * e; Q.array[k + 1] = a.y + dy * e; Q.array[k + 2] = a.z + dz * e; }
      cS.cross(cT); const l = cS.length(), g = l > 1e-6 ? (Math.max(r * 6.5, 4 * dot * far) * (r0 > 0 ? 1 : 0)) / l : 0; G.setXYZ(i * 2, a.x + cS.x * g, a.y + cS.y * g, a.z + cS.z * g); G.setXYZ(i * 2 + 1, a.x - cS.x * g, a.y - cS.y * g, a.z - cS.z * g);
    }
    for (const g of [c.core.geometry, c.rim.geometry]) g.setDrawRange(0, (n - 1) * NS * 6); c.glow.geometry.setDrawRange(0, (n - 1) * 6); P.needsUpdate = Q.needsUpdate = G.needsUpdate = true; c.glow.material.opacity = shine;
  }
  const put1 = (c, x, y, z, r) => { if (c.m < c.n) { c.at[c.m].set(x, y, z); c.r[c.m++] = r; } };
  // ------------------------------------------------------------------ the string
  // the middle of the hollow her fingers close round (the same sums as 3d/out/yuna/anim2_angel/rope.py): the joints of the middle and ring fingers, and their tips
  const TIP = { fm3: [-0.0031, -0.0138, -0.0068], fr3: [-0.003, -0.012, -0.0074] }, GRIP = ['fm1', 'fr1', 'fm2', 'fr2', 'fm3', 'fr3'];
  function grip(p, sf, out) {
    const all = p.gripY || (p.gripY = { _L: GRIP.map((n) => p.body.getObjectByName(`${n}_L`)), _R: GRIP.map((n) => p.body.getObjectByName(`${n}_R`)) }), b = all[sf]; out.set(0, 0, 0); if (b.some((x) => !x)) return false; b[0].updateWorldMatrix(true, false); for (let i = 1; i < 6; i++) b[i].updateWorldMatrix(false, false);
    b.forEach((x, i) => { out.add(u.setFromMatrixPosition(x.matrixWorld)); const t = TIP[GRIP[i]]; if (t) out.add(u.set(sf === '_L' ? t[0] : -t[0], t[1], t[2]).applyMatrix4(x.matrixWorld)); }); out.multiplyScalar(1 / 8); return true;
  }
  const gR = V(), gL = V(), sC = V(), sT = V(), sD = V(), sS = V(), HAND = 0.0062;
  const dropString = (a) => { if (a.str) { dropCord(a.str.c); a.str = null; } };
  const waistOf = (p, out, up = 0.56) => out.set(p.e.x, feet(p) - drop(p.e.x, p.e.y) + p.size * up, p.e.y);
  // the line up the middle of whoever it holds, from their hips to their ribs, leaning as they lean; how far round them it goes (half their shoulders and a little more)
  const aLo = V(), aHi = V(), aUp = V(), e1 = V(), e2 = V(), sB = V();
  function axisOf(q1) {
    const b = q1.model && (q1.cordB && q1.cordB.of === q1.model ? q1.cordB : (q1.cordB = { of: q1.model, at: ['hips', 'neck', 'uarm_L', 'uarm_R'].map((n) => q1.model.getObjectByName(n)) })), n = q1.size / 1.25;
    if (!b || b.at.some((x) => !x)) { waistOf(q1, aLo, 0.49); waistOf(q1, aHi, 0.66); return (q1.titan ? 0.28 : 0.2) * n; }
    for (const x of b.at) x.updateWorldMatrix(true, false); aLo.setFromMatrixPosition(b.at[0].matrixWorld); aHi.setFromMatrixPosition(b.at[1].matrixWorld); u.copy(aHi).sub(aLo); aHi.copy(aLo).addScaledVector(u, 0.66); aLo.addScaledVector(u, 0.12);
    return mid(u.setFromMatrixPosition(b.at[2].matrixWorld).distanceTo(v.setFromMatrixPosition(b.at[3].matrixWorld)) * 0.5 + 0.05 * n, 0.15 * n, 0.34 * n);
  }
  function stepString(p, a, dt) {
    const hit = p.hit && p.hit.mv === 'attack_string' ? p.hit : null, T = STRING; let s = a.str;
    if (hit && (!s || s.h !== hit) && hit.t < T.catch) { dropString(a); s = a.str = { h: hit, t: hit.t, was: -1, q: prey(p), c: cord(200), to: null }; }
    if (!s) return; s.was = s.t; s.t = hit && s.h === hit ? hit.t : s.t + dt; const t = s.t, c = s.c, size = p.size, q1 = s.q; c.m = 0;
    if (q1 && (!q1.root.parent || q1.gone) && s.off == null) s.off = t; if (!q1 && t > 0.7 && hit) { p.hit = null; if (p.once === 'attack_string') p.once = ''; }      // it has caught nobody: she lets it go
    const f = Math.max(q1 ? soft(T.end + 0.04, T.gone, t) : soft(T.catch + 0.05, T.miss + 0.1, t), s.off != null ? soft(s.off, s.off + 0.3, t) : 0);
    if (f >= 1 || !grip(p, '_R', gR) || !grip(p, '_L', gL)) { dropString(a); return; }
    const r1 = 1 - f, dx = Math.sin(p.yaw || 0), dz = Math.cos(p.yaw || 0);
    if (t < T.fire) {      // held ready: three loops of it in her hand, and its end hanging
      const k = soft(0.07, 0.22, t); if (k <= 0) { layCord(c); return; } const R = 0.085 * size * k;
      for (let i = 0; i <= 72; i++) { const A = (i / 72) * TAU * 3, sd = 0.036 * (i / 72 - 0.5); put1(c, gR.x + dx * Math.sin(A) * R * 0.8 + dz * sd, gR.y - R + Math.cos(A) * R, gR.z + dz * Math.sin(A) * R * 0.8 - dx * sd, HAND); }
      for (let i = 1; i <= 14; i++) { const y = i / 14; put1(c, gR.x - dx * 0.05 * y + dz * (0.018 + 0.02 * Math.sin(y * 5 + t * 14) * y), gR.y - 0.3 * size * y * k, gR.z - dz * 0.05 * y - dx * 0.018, HAND * (1 - 0.9 * y)); }
      layCord(c, 0.9); if (Math.random() < dt * 26) bit(STAR, gR.x + rnd(-0.1, 0.1), gR.y + rnd(-0.18, 0.04), gR.z + rnd(-0.1, 0.1), 0, 0.15, 0, rnd(0.25, 0.45), rnd(0.05, 0.1), { spin: 3 }); return;
    }
    if (!s.to) { s.to = V(); if (!q1) { sD.copy(aim(p)).sub(gR); const l = sD.length() || 1; s.to.copy(gR).addScaledVector(sD, Math.min(l, reach(p)) / l); } bit(GLOW, gR.x, gR.y, gR.z, 0, 0, 0, 0.16, 0.2, { to: 0.6 }); bit(STAR, gR.x, gR.y, gR.z, 0, 0, 0, 0.24, 0.15, { to: 0.5, spin: 4 }); }
    const k = mid((t - T.fire) / (T.catch - T.fire)), held = soft(0.5, 0.68, t) * (1 - soft(T.end, T.end + 0.08, t)), tight = soft(T.catch, T.tight, t), round = mid((t - T.catch) / (T.tight - 0.08 - T.catch));
    // where it meets them: the side of them it goes past, then round and round, up from their hips to their ribs, over their arms
    let R = 0.3, th0 = 0; if (q1) {
      R = mix(0.5, axisOf(q1), tight) + 0.34 * f; aLo.y -= 0.25 * f * q1.size; aHi.y -= 0.22 * f * q1.size; aUp.copy(aHi).sub(aLo).normalize(); e1.copy(gR).sub(aLo).addScaledVector(aUp, -u.copy(gR).sub(aLo).dot(aUp)); const D = e1.length() || 1; e1.divideScalar(D); e2.crossVectors(e1, aUp);
      th0 = Math.acos(Math.min(0.98, R / Math.max(D, 0.01))); s.to.copy(sT.copy(aLo).addScaledVector(e1, Math.cos(th0) * R).addScaledVector(e2, Math.sin(th0) * R));
    } else { sT.copy(s.to); sT.y -= f * 0.5; }
    sD.copy(sT).sub(gR); const far = sD.length() || 0.01; sD.divideScalar(far); sS.crossVectors(sD, u.set(0, 1, 0)).normalize();
    // its free end behind her: from her left hand (before she has it there, from her right)
    sC.copy(gR).lerp(gL, held); for (let i = 16; i >= 1; i--) { const y = i / 16, sw = Math.sin(t * 7 - y * 4) * 0.05 * y, b = 0.16 * Math.sin(y * 1.6) * size; put1(c, sC.x - sD.x * b + sS.x * sw, sC.y - 0.3 * size * y * y - 0.05 * size * y, sC.z - sD.z * b + sS.z * sw, HAND * r1 * (1 - 0.95 * y * y)); }
    if (Math.random() < dt * 30) { const e = c.at[0]; bit(STAR, e.x, e.y, e.z, rnd(-0.2, 0.2), rnd(-0.3, 0.1), rnd(-0.2, 0.2), rnd(0.3, 0.6), rnd(0.05, 0.11), { spin: 3 }); }
    if (held > 0.02) for (let i = 0; i < 5; i++) put1(c, mix(sC.x, gR.x, i / 5), mix(sC.y, gR.y, i / 5), mix(sC.z, gR.z, i / 5), HAND * r1);
    // from her hand to them: alive as it flies, a curl running along it to its end; then straight as a rope under load; loose again as it goes
    const e = 1 - (1 - k) ** 1.6, away = far * e, taut = soft(T.catch, 0.86, t), wild = (0.15 * (1 - k) + 0.07) * (1 - taut) + 0.1 * f, sag = (0.16 * (1 - taut) * k + 0.5 * f) * Math.min(1, far / 4), N = 64;
    for (let i = 0; i <= N; i++) {
      const y = i / N, d = away * y, env = Math.sin(Math.PI * Math.min(1, y * 0.97)) * k + y * (1 - k) * 0.9, a1 = y * 15 - t * 34, curl = k < 1 ? soft(0.72, 1, y) * 0.11 * (1 - k * k) : 0, hum = taut * r1 * 0.006 * Math.sin(Math.PI * y) * Math.sin(t * 70), near = mid(d * 4);
      const os = (wild * env * Math.sin(a1) + curl * Math.sin(y * 42 - t * 20)) * near + hum, ou = (wild * 0.55 * env * Math.cos(a1 * 0.9) + curl * Math.cos(y * 42 - t * 20)) * near - sag * 4 * y * (1 - y);
      put1(c, gR.x + sD.x * d + sS.x * os, gR.y + sD.y * d + ou, gR.z + sD.z * d + sS.z * os, mix(HAND, THICK, soft(0.12, 0.5, d)) * r1 * (k < 1 && i === N ? 0.3 : 1));
    }
    if (q1 && round > 0) { const n = Math.round(102 * round); for (let i = 1; i <= n; i++) { const y = i / 102, A = th0 + y * T.turns * TAU, b = R * (1 + 0.02 * Math.sin(A * 2)); sB.copy(aLo).lerp(aHi, y).addScaledVector(e1, Math.cos(A) * b).addScaledVector(e2, Math.sin(A) * b).addScaledVector(aUp, 0.015 * Math.sin(A + 1)); put1(c, sB.x, sB.y, sB.z, THICK * r1 * (i > n - 4 ? (n - i) / 4 : 1)); } }
    layCord(c, (0.85 + 0.15 * Math.sin(t * 24)) * r1);
    const h = c.at[c.m - 1]; if ((k < 1 || (round > 0 && round < 1 && q1)) && Math.random() < dt * 60) bit(STAR, h.x + rnd(-0.06, 0.06), h.y + rnd(-0.06, 0.06), h.z + rnd(-0.06, 0.06), 0, rnd(-0.2, 0.2), 0, rnd(0.25, 0.5), rnd(0.08, 0.16), { spin: 4 });
    if (q1 && s.was < T.catch && t >= T.catch) { onCatch(p, q1, t - T.catch); onNoise('steel', q1.e.x, q1.e.y, 0.3); }
    if (q1 && s.was < T.tight && t >= T.tight && s.off == null) { waistOf(q1, u, 0.58); bit(GLOW, u.x, u.y, u.z, 0, 0, 0, 0.2, 0.5, { to: 1.5 }); for (let i = 0; i < 12; i++) { const A = rnd(0, TAU); bit(i % 3 ? STAR : FEATHER, u.x + Math.cos(A) * 0.25, u.y + rnd(-0.15, 0.2), u.z + Math.sin(A) * 0.25, Math.cos(A) * rnd(0.7, 1.8), rnd(0, 1), Math.sin(A) * rnd(0.7, 1.8), rnd(0.35, 0.8), rnd(0.09, 0.17), { spin: 4, drag: 2.5 }); } onNoise('swing_light_1', q1.e.x, q1.e.y, 0.8); }
    // as they come, beads of light run along it to her
    if (q1 && t > T.pull && t < T.end && Math.random() < dt * 34) { const y = rnd(0.05, 0.95); bit(GLOW, gR.x + sD.x * far * y, gR.y + sD.y * far * y, gR.z + sD.z * far * y, -sD.x * 5, -sD.y * 5, -sD.z * 5, 0.22, 0.12); }
    if (f > 0 && q1 && Math.random() < dt * 60) { const b = c.at[Math.floor(rnd(0, c.m - 1))]; bit(STAR, b.x, b.y, b.z, rnd(-0.3, 0.3), rnd(0, 0.5), rnd(-0.3, 0.3), rnd(0.4, 0.8), rnd(0.06, 0.13), { spin: 3 }); }
  }
  // ------------------------------------------------------------------ the angel's wings: the big ones she had at first, their shape, size and beat (release 181); only how they are drawn is new
  // (the owner: "Bring back the old big wings just make the outlines more crisper")
  // a wing: shoulder to elbow, elbow to wrist, wrist to the tip of the hand (of her height), and where each feather grows on it
  const BONE = [0.15, 0.25, 0.17], OPEN = [42, 26, 8], SHUT = [-58, 74, -80], EDGE_R = 0.062, LIST = [];
  {
    // the ten primaries on the hand, the twelve secondaries on the forearm, four tertials on the upper arm: `f` how far along the bone, `open`, `shut` the way it points (beside its bone)
    const REM = []; for (let j = 0; j < 10; j++) { const e = j / 9; REM.push({ bone: 2, f: 0.02 + 0.98 * e, open: mix(-80, 7, e ** 0.9), shut: -90 + 4 * e, l: [0.4, 0.425, 0.45, 0.475, 0.5, 0.52, 0.53, 0.525, 0.5, 0.45][j], wide: 0.2, n: j, deep: 0.5 }); }
    for (let j = 0; j < 12; j++) { const e = j / 11; REM.push({ bone: 1, f: 1 - 0.95 * e, open: mix(-104, -126, e), shut: -165 - 6 * e, l: mix(0.39, 0.3, e), wide: 0.25, n: -j - 1, deep: 0.5 }); }
    for (let j = 0; j < 4; j++) { const e = j / 3; REM.push({ bone: 0, f: 0.95 - 0.7 * e, open: mix(-136, -152, e), shut: -38 - 8 * e, l: mix(0.28, 0.2, e), wide: 0.3, n: -13 - j, deep: 0.5 }); }
    for (const r of REM) LIST.push({ ...r, w: r.l * r.wide * 0.9, kind: 0, z: r.n * 0.0011, bend: r.bone === 2 ? -0.1 : -0.06 });
    // the three rows of coverts over the roots, on both faces: each shorter, whiter and nearer the front edge (`deep`: where the next row's tips lie on it)
    for (const side of [1, -1]) for (const r of REM) [[0.58, 0.34, 0.0055, 0.62], [0.4, 0.42, 0.0095, 0.5], [0.25, 0.6, 0.013, 0.2]].forEach(([len, wd, z, deep], row) => LIST.push({ ...r, l: r.l * len + 0.02, w: r.l * len * wd + 0.028, kind: 1, z: side * (z + 0.008) + r.n * 0.0004, bend: -0.04, jut: 0.012 * row, deep }));
    // and the small round ones that hide the bones, down the front edge
    for (const side of [1, -1]) for (const [bone, n] of [[0, 6], [1, 9], [2, 7]]) for (let j = 0; j < n; j++) LIST.push({ bone, f: (j + 0.4) / n, open: -32, shut: -32, l: 0.1 - 0.008 * bone, w: 0.066, kind: 2, z: side * 0.024, bend: -0.1, jut: 0.028, deep: 0 });
    // and a smooth band along each bone over the ends of those, so that the line of the front edge is one clean curve
    for (const side of [1, -1]) for (const bone of [0, 1, 2]) LIST.push({ bone, f: 0, open: -32, shut: -32, l: BONE[bone] + 2 * EDGE_R, w: EDGE_R, kind: 3, z: side * 0.027, bend: 0, jut: EDGE_R, deep: 0 });
  }
  // How they are drawn, as a picture is inked: first the whole wing a hair larger in ink, then its feathers laid over it in a fixed order (roots under, the front edge last), so the
  // dark line is one clean, unbroken line round the wing and between its parted fingers. Each feather's own shape is worked out on the screen, so every line keeps its width near or
  // far. `uGo`: coming and going, the light takes her from below upwards (the same for her body, `lighten` below).
  const COUNT = LIST.length * 4, TONE = { lit: '#ffffff', shade: '#d9ebfd', deep: '#a8cdf3', ink: '#1f5fae', line: '#5d9bdc' };
  const GOING = `uniform float uGo, uBase, uTall; float hash(vec3 p) { p = fract(p * 0.3183 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
    float cloud(vec3 x) { vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f); return mix(mix(mix(hash(i), hash(i + vec3(1, 0, 0)), f.x), mix(hash(i + vec3(0, 1, 0)), hash(i + vec3(1, 1, 0)), f.x), f.y), mix(mix(hash(i + vec3(0, 0, 1)), hash(i + vec3(1, 0, 1)), f.x), mix(hash(i + vec3(0, 1, 1)), hash(i + vec3(1, 1, 1)), f.x), f.y), f.z); }
    float left(vec3 w) { return uGo < 0.001 ? 1.0 : clamp((w.y - uBase) / uTall, 0.0, 1.0) * 0.62 + cloud(w * 8.0) * 0.2 + cloud(w * 27.0) * 0.18 - uGo * 1.2 + 0.02; }`;
  const WING_V = `attribute vec4 aInfo; attribute float aBend, aInk; uniform float uPx, uDot; varying vec2 vP; varying vec3 vN, vV, vW; varying vec4 vI; varying float vK;
    void main() { vec3 p = position; mat3 m = mat3(modelMatrix * instanceMatrix); vP = p.xy;
      if (aInk > 0.5) { float e = 1.7 * uPx * uDot * distance(cameraPosition, (modelMatrix * instanceMatrix * vec4(0.0, 0.5, 0.0, 1.0)).xyz); p.x *= 1.0 + 2.0 * e / length(m[0]); p.y += (p.y * 2.0 - 1.0) * e / length(m[1]); }
      p.z += aBend * p.y * p.y; vec4 w = modelMatrix * instanceMatrix * vec4(p, 1.0); vW = w.xyz;
      vec3 f = normalize(m[1]), n = normalize(m[2]); vN = normalize(n - 2.0 * aBend * p.y * f); vV = cameraPosition - w.xyz; vI = aInfo; vK = aInk;
      gl_Position = projectionMatrix * viewMatrix * w; }`;
  // a feather's shape on its own card: across it x (-0.5 to 0.5, + towards the back edge), along it y (root 0, tip 1). Distances are turned into the picture's own pixels
  const WING_F = `uniform vec3 uLit, uShade, uDeep, uInk, uLine, uL; uniform float uPx; varying vec2 vP; varying vec3 vN, vV, vW; varying vec4 vI; varying float vK; ${GOING}
    float px(float f) { return f / max(length(vec2(dFdx(f), dFdy(f))), 1e-5); }
    void main() {
      float x = vP.x, y = vP.y, kind = vI.x, deep = vI.z, on = left(vW); if (on < 0.0) discard;
      // the shaft a little towards the front; the front vane narrow, the back one wide, a round tip; a covert: a round-ended scale
      float xs = -0.06 + 0.04 * y * y, root = smoothstep(-0.12, 0.2, y), tip = sqrt(max(0.0, 1.0 - pow(max(0.0, (y - (kind > 0.5 ? 0.55 : 0.74)) / (kind > 0.5 ? 0.45 : 0.26)), 2.0)));
      float back = (kind > 0.5 ? 0.46 - xs : 0.47 - xs) * root * tip, front = (kind > 0.5 ? 0.46 + xs : 0.31) * root * tip;
      float fb = px(back - (x - xs)), ff = px(front - (xs - x)), d = x > xs ? fb : ff, a = clamp(d + 0.5, 0.0, 1.0); if (kind > 2.5) { vec2 p = vec2(x * vI.y, y); d = px(0.5 * vI.y - length(p - vec2(0.0, clamp(y, 0.5 * vI.y, 1.0 - 0.5 * vI.y)))); a = clamp(d + 0.5, 0.0, 1.0); } a *= smoothstep(0.0, 0.14, on); if (a < 0.01) discard;      // (each half measured for itself: across the shaft the two do not meet)
      vec3 glow = vec3(0.75, 0.93, 1.0) * smoothstep(0.16, 0.04, on) * 1.2 * step(0.001, uGo);
      if (vK > 0.5) { gl_FragColor = vec4(uInk + glow, a);
        #include <colorspace_fragment>
        return; }
      // light from above: white where it falls, sky blue where it does not; bluer towards the root, where the row above shades it
      vec3 n = normalize(vN); float seen = abs(dot(n, normalize(vV))); if (dot(n, vV) < 0.0) n = -n; float lit = smoothstep(-0.75, 0.15, dot(n, uL)); vec3 hi = mix(uShade, uLit, lit), lo = mix(uDeep, uShade, lit);
      vec3 c = mix(hi, lo, (1.0 - smoothstep(deep * 0.85, deep * 0.85 + 0.3, y)) * (kind > 1.5 ? 0.2 : kind > 0.5 ? 0.55 : 0.8)); if (kind < 0.5) c = mix(c, lo, 0.3 * (1.0 - smoothstep(xs - 0.1, xs + 0.02, x)));
      // its shaft, where it is big enough on the screen to show it; a clean blue line round its free end, fading out where it goes in under the row above
      float big = smoothstep(9.0, 20.0, 1.0 / max(length(vec2(dFdx(x), dFdy(x))), 1e-5)) * smoothstep(0.2, 0.4, seen), sh = kind > 0.5 ? 0.0 : (1.0 - clamp(abs(px(x - xs)) - 0.5 * uPx + 0.5, 0.0, 1.0)) * smoothstep(0.35, 0.5, y) * (1.0 - smoothstep(0.8, 0.95, y)) * big; c = mix(c, uLine, sh * 0.55);
      float ink = 1.0 - clamp(d - 1.2 * uPx + 0.5, 0.0, 1.0), free = kind > 0.5 ? smoothstep(0.4, 0.75, y) : smoothstep(0.25, 0.5, y); c = mix(c, uLine, ink * smoothstep(0.1, 0.28, seen) * (kind > 2.5 ? 0.0 : kind > 1.5 ? 0.7 * free : kind > 0.5 ? 0.85 * free : 0.4 + 0.6 * free));
      gl_FragColor = vec4(c + glow, a);
      #include <colorspace_fragment>
    }`;
  function makeWings(U) {
    const g = new THREE.PlaneGeometry(1, 1, 1, 6).translate(0, 0.5, 0); for (const [n, k] of [['aInfo', 4], ['aInk', 1], ['aBend', 1]]) { const t = new THREE.InstancedBufferAttribute(new Float32Array(COUNT * k), k); t.setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, t); }
    const C = (h) => new THREE.Color(h), mt = new THREE.ShaderMaterial({ vertexShader: WING_V, fragmentShader: WING_F, side: THREE.DoubleSide, forceSinglePass: true, transparent: true, depthWrite: false,
      uniforms: { uLit: { value: C(TONE.lit) }, uShade: { value: C(TONE.shade) }, uDeep: { value: C(TONE.deep) }, uInk: { value: C(TONE.ink) }, uLine: { value: C(TONE.line) }, uDot: { value: 0.001 }, uL: { value: new THREE.Vector3(0.3, 1, 0.35).normalize() }, uPx: { value: ratio() }, uGo: U.uGo, uBase: U.uBase, uTall: U.uTall } });
    const m = new THREE.InstancedMesh(g, mt, COUNT); m.frustumCulled = false; m.renderOrder = 5; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.userData.sig = [-1, -1]; return m;
  }
  // how a stroke goes (1 at the top, -1 at the bottom): down quicker than up, softly turned at both ends
  const DOWN = 0.42, stroke = (ph) => { ph -= Math.floor(ph); return ph < DOWN ? Math.cos((ph / DOWN) * Math.PI) : -Math.cos(((ph - DOWN) / (1 - DOWN)) * Math.PI); }, upward = (ph) => { ph -= Math.floor(ph); return ph < DOWN ? 0 : Math.sin(((ph - DOWN) / (1 - DOWN)) * Math.PI); };
  const X = V(), Y = V(), Z = V(), S0 = V(), F = V(), N = V(), B = V(), A1 = V(), A2 = V(), J = [V(), V(), V(), V()];
  const dirOf = (out, a, sw, sd) => { const c = Math.cos(a * RAD), s = Math.sin(a * RAD), cw = Math.cos(sw), sn = Math.sin(sw); return out.set(0, 0, 0).addScaledVector(X, sd * c * cw).addScaledVector(Y, s).addScaledVector(Z, c * sn); };
  const KEY = new Float32Array(LIST.length), SEE = [1, 1, 1], ORDERS = {}, MIDS = [23, 15, 5].map((i, b) => [b, LIST[i]]);      // (the order of its feathers for each way its three parts can face: worked out once)
  const orderOf = (sig) => ORDERS[sig] || (ORDERS[sig] = (LIST.forEach((o, i) => { KEY[i] = o.z * SEE[o.bone]; }), LIST.map((o, i) => i).sort((x, y) => KEY[x] - KEY[y])));
  function layWings(p, s, K) {
    const L = s.bones || (s.bones = [p.body.getObjectByName('uarm_L'), p.body.getObjectByName('uarm_R'), p.body.getObjectByName('chest')]); if (L.some((b) => !b)) return;
    for (const b of L) b.updateWorldMatrix(true, false); L[0].getWorldPosition(A1); L[1].getWorldPosition(A2); L[2].getWorldQuaternion(q); X.copy(A1).sub(A2).normalize(); Y.set(0, 1, 0).applyQuaternion(q); Y.addScaledVector(X, -Y.dot(X)).normalize(); Z.crossVectors(X, Y); S0.copy(A1).add(A2).multiplyScalar(0.5);
    const size = p.size * s.scale, h = size * K.scale, half = A1.distanceTo(A2) * 0.5, m = s.wings, G = m.geometry.attributes, one = LIST.length; let at = 0, told = false; m.material.uniforms.uDot.value = dotOf(); s.tips = s.tips || { 1: [V(), V()], '-1': [V(), V()] };
    const far = (sd) => v.copy(S0).addScaledVector(X, sd * h * 0.4).distanceToSquared(camera.position);
    for (const sd of far(1) > far(-1) ? [1, -1] : [-1, 1]) {
      const fold = mid(K.fold, -0.1, 1), ph = K.ph, A = (lag) => K.mean + K.amp * stroke(ph - lag), flex = K.flex * upward(ph - 0.04), f1 = mid(fold + flex * 0.5, -0.1, 1), f2 = mid(fold + flex, -0.1, 1), sw = K.sweep + K.swing * -stroke(ph - 0.06);
      const ang = [mix(OPEN[0], SHUT[0], f1) + A(0) * 0.7 * (1 - fold), mix(OPEN[1], SHUT[1], f1 * (fold > 0.5 ? 1 : 0.8)) + A(0.035) * (1 - fold), mix(OPEN[2], SHUT[2], f2) + A(0.085) * (1 - fold)], sweep = [sw * 0.5 - 0.5 * (1 - fold * 0.7), sw - 0.22 * (1 - fold), sw + 0.02];
      J[0].copy(S0).addScaledVector(X, sd * half * 0.42).addScaledVector(Z, -0.075 * size).addScaledVector(Y, -0.005 * size); for (let i = 0; i < 3; i++) J[i + 1].copy(J[i]).addScaledVector(dirOf(B, ang[i], sweep[i], sd), BONE[i] * h);
      // the long feathers of the hand come after it: they bend up on the way down, and down on the way up
      const tip = A(0.16) * (1 - fold) + mix(OPEN[2], SHUT[2], f2), late = A(0.12) * (1 - fold) + mix(OPEN[1], SHUT[1], f1);
      const plane = (o) => { const b = o.bone, ref = b === 2 ? mix(ang[2], tip, 0.35 + 0.5 * o.f) : b === 1 ? mix(ang[1], late, 0.6) : ang[0], a0 = ref + mix(o.open, o.shut, mid(b === 2 ? f2 : f1)), k = b === 2 ? 0.02 * o.f : 0; dirOf(F, a0, sweep[b] - 0.1 - k, sd); F.addScaledVector(Z, -0.16 * (1 - Math.abs(Math.cos(a0 * RAD)))).normalize(); dirOf(B, ang[b], sweep[b], sd); N.crossVectors(B, F); if (N.lengthSq() < 1e-5) N.copy(Z); N.normalize(); if (N.dot(Z) < 0) N.negate(); if (o.kind === 3) F.copy(B); };
      // which face of it is in view decides what lies over what: the rows on that face last, over the flight feathers, and those over the rows behind
      for (const [b, o] of MIDS) { plane(o); SEE[b] = N.dot(v.copy(camera.position).sub(J[b])) < 0 ? -1 : 1; } const sig = (SEE[0] > 0 ? 1 : 0) + (SEE[1] > 0 ? 2 : 0) + (SEE[2] > 0 ? 4 : 0), ORDER = orderOf(sig), slot = at ? 1 : 0, anew = m.userData.sig[slot] !== sig; m.userData.sig[slot] = sig; if (anew) told = true;
      for (let k = 0; k < one; k++, at++) {
        const o = LIST[ORDER[k]], b = o.bone; plane(o); u.crossVectors(F, N);
        v.lerpVectors(J[b], J[b + 1], o.f).addScaledVector(N, o.z * h * 2).addScaledVector(F, -(o.jut || 0) * h); const l = o.l * h * K.grow, ww = o.w * h * 2 * K.grow * sd; if (o.kind === 0 && (o.n === 8 || o.n === 1)) s.tips[sd][o.n === 8 ? 0 : 1].copy(v).addScaledVector(F, l * 0.97);
        M.set(u.x * ww, F.x * l, N.x * l, v.x, u.y * ww, F.y * l, N.y * l, v.y, u.z * ww, F.z * l, N.z * l, v.z, 0, 0, 0, 1); const twin = at + one; M.toArray(m.instanceMatrix.array, at * 16); M.toArray(m.instanceMatrix.array, twin * 16); if (anew) for (const n of [at, twin]) { G.aInfo.setXYZW(n, o.kind, (2 * o.w) / o.l, o.deep, 0); G.aBend.setX(n, o.bend); G.aInk.setX(n, n === at ? 1 : 0); }
      }
      at += one;
    }
    m.instanceMatrix.needsUpdate = true; if (told) for (const n of ['aInfo', 'aBend', 'aInk']) G[n].needsUpdate = true;
  }
  // ------------------------------------------------------------------ the angel herself: Yuna's own figure, made of light
  // her drawing paled towards white and sky blue, her dark lines blue; below her knees she is only light, running out to nothing. First the whole of her is laid down unseen (so that
  // nothing of her shows through the rest of her), then drawn over it
  function lighten(f) {
    const U = { uGo: { value: 1 }, uBase: { value: 0 }, uTall: { value: 2 }, uTint: { value: new THREE.Color('#7fc0ff') }, uWarm: { value: 1 } }, list = [], pairs = []; f.body.traverse((o) => { if (o.isMesh) list.push(o); });
    for (const o of list) {
      const m0 = o.material, sk = !!o.isSkinnedMesh, made = (unseen) => {
        const m = m0.clone(), key = m0.customProgramCacheKey ? m0.customProgramCacheKey() : ''; m.transparent = true; m.depthWrite = unseen; m.colorWrite = !unseen;
        m.onBeforeCompile = (x, r) => {
          if (m0.onBeforeCompile) m0.onBeforeCompile(x, r); Object.assign(x.uniforms, U);
          x.vertexShader = x.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vAng; varying float vLow;').replace('#include <project_vertex>', `#include <project_vertex>\n vAng = (modelMatrix * vec4(transformed, 1.0)).xyz; vLow = ${sk ? 'position.y' : '1.0'};`);
          x.fragmentShader = x.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vAng; varying float vLow; uniform vec3 uTint; uniform float uWarm; ${GOING}`).replace('#include <opaque_fragment>', `#include <opaque_fragment>
            { float on = left(vAng), low = smoothstep(-0.96, -0.5, vLow); if (on < 0.0 ${unseen ? '|| low < 0.35' : ''}) discard; vec3 c = gl_FragColor.rgb; float l = dot(c, vec3(0.3, 0.55, 0.15)); c = mix(c, vec3(l) * mix(vec3(0.82, 0.95, 1.1), vec3(1.04, 1.0, 0.97), uWarm), 0.5);
              c = 1.0 - (1.0 - clamp(c, 0.0, 1.0)) * (1.0 - uTint * (0.62 + 0.25 * (1.0 - low))); c += vec3(0.7, 0.92, 1.0) * smoothstep(0.16, 0.04, on) * step(0.001, uGo); gl_FragColor = vec4(c, low * smoothstep(0.0, 0.14, on)); }`);
        };
        m.customProgramCacheKey = () => `${key}-angel${unseen ? 0 : 1}${sk ? 's' : ''}`; return m;
      };
      const first = sk ? new THREE.SkinnedMesh(o.geometry, made(true)) : new THREE.Mesh(o.geometry, made(true)); if (sk) first.bind(o.skeleton, o.bindMatrix); first.position.copy(o.position); first.quaternion.copy(o.quaternion); first.scale.copy(o.scale); first.frustumCulled = o.frustumCulled = false; first.renderOrder = 4.2; o.material = made(false); o.renderOrder = 4.4; o.parent.add(first); pairs.push([o, first]);
    }
    return { U, pairs };
  }
  // ------------------------------------------------------------------ the light that streams behind her: from the tips of her wings, her hair and her feet. It keeps its own time, and drifts as it fades
  const STREAM = 30, SILK = pic(4, 64, (x) => { const g = x.createLinearGradient(0, 0, 0, 64); for (const [at, a] of [[0, 0], [0.3, 0.3], [0.45, 0.95], [0.55, 0.95], [0.7, 0.3], [1, 0]]) g.addColorStop(at, `rgba(255,255,255,${a})`); x.fillStyle = g; x.fillRect(0, 0, 4, 64); });
  function stream(life, wide) {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', dyn(STREAM * 2, 3)); g.setAttribute('color', dyn(STREAM * 2, 4)); g.setAttribute('uv', sides(STREAM)); g.setIndex(ribbonIx(STREAM));
    const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: SILK, vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide })); m.frustumCulled = false; m.renderOrder = 3.5; scene.add(m); return { m, life, wide, at: [], next: 0, seed: rnd(0, 9) };
  }
  function stepStream(s, pos, dt, k, cool) {
    for (const a of s.at) { a.t += dt; const y = a.t / s.life; a.p.x += Math.sin(a.t * 3 + s.seed) * 0.1 * y * dt; a.p.y += (cool ? -0.3 : 0.06) * y * dt; a.p.z += Math.cos(a.t * 2.6 + s.seed) * 0.1 * y * dt; } while (s.at.length && s.at[s.at.length - 1].t > s.life) s.at.pop();
    if (pos) { if ((s.next -= dt) <= 0 || !s.at.length) { s.next = s.life / (STREAM - 2); s.at.unshift({ p: pos.clone(), t: 0 }); if (s.at.length > STREAM) s.at.pop(); } else { s.at[0].p.copy(pos); s.at[0].t = 0; } }
    const n = s.at.length; s.m.visible = n > 1 && k > 0.01; if (!s.m.visible) return; const P = s.m.geometry.attributes.position, C = s.m.geometry.attributes.color;
    for (let i = 0; i < STREAM; i++) {
      const a = s.at[Math.min(i, n - 1)], b = s.at[Math.min(i + 1, n - 1)].p, c = s.at[Math.max(0, Math.min(i, n - 1) - 1)].p, y = mid(a.t / s.life); v.copy(c).sub(b); w.copy(camera.position).sub(a.p); v.cross(w); const l = v.length(), r = s.wide * (0.35 + 0.65 * Math.sin(Math.PI * Math.min(1, y * 1.5 + 0.12))) * (1 - y * y); if (l > 1e-6) v.multiplyScalar(r / l); else v.set(0, 0, 0);
      P.setXYZ(i * 2, a.p.x + v.x, a.p.y + v.y, a.p.z + v.z); P.setXYZ(i * 2 + 1, a.p.x - v.x, a.p.y - v.y, a.p.z - v.z); const al = k * (1 - y) ** 1.4 * 0.8; for (const j of [0, 1]) C.setXYZW(i * 2 + j, mix(0.9, cool ? 0.1 : 0.3, y), mix(0.97, cool ? 0.4 : 0.66, y), 1, al);
    }
    P.needsUpdate = C.needsUpdate = true;
  }
  const dropStream = (s) => { scene.remove(s.m); s.m.geometry.dispose(); s.m.material.dispose(); };
  // ------------------------------------------------------------------ her angel, sent
  const spirits = [], spare = [];
  // a figure of light, ready or getting ready: f (static/draft-3d.js person), how it stands, its light, its wings
  function makeSpirit() { const s = { f: figure(), tilt: new THREE.Group(), ready: false, scale: 1, t: 0 }; s.tilt.visible = false; s.tilt.rotation.order = 'YXZ'; scene.add(s.tilt); return s; }
  function readySpirit(s) {
    const f = s.f; if (s.ready) return true; if (!f.done || !f.model || !f.acts || !f.acts.angel) return false;
    s.tilt.add(f.model); f.model.position.y = -0.55 * f.size; f.glory = 1; f.acts.angel.play(); move(f, 1 / 60); s.light = lighten(f); s.wings = makeWings(s.light.U); scene.add(s.wings); s.wings.visible = false; s.K = { fold: 1, ph: 0, amp: 20, mean: 10, flex: 0.45, sweep: 0, swing: 0.2, grow: 1, scale: 1, per: 1 };
    const hair = []; f.body.traverse((o) => { if (/^hb\d+d$/.test(o.name)) hair.push(o); }); s.ends = [hair[Math.floor(hair.length * 0.2)], hair[Math.floor(hair.length * 0.5)], hair[Math.floor(hair.length * 0.8)], f.body.getObjectByName('foot_L'), f.body.getObjectByName('foot_R')].filter(Boolean); s.ready = true; s.tilt.updateMatrixWorld(true); layWings(f, s, s.K); warm([s.tilt, s.wings]); return true;
  }
  // the first one is got ready as soon as Yuna is there, long before it is wanted: its drawing programs are made, and a little later each of its parts is drawn once, one a picture,
  // still unseen (`uGo` 1), so that nothing stops when she first sends it
  function rehearse(dt) {
    const s = spare[0]; if (!s || s.shown) return; if (!readySpirit(s)) return; if (!s.parts) { s.soon = 2; s.parts = [s.wings]; s.tilt.traverse((o) => { if (o.isMesh) s.parts.push(o); }); s.was = s.parts.map((o) => o.visible); return; }      // (13 Dec 2026: also when she was made ready by something else first)
    if ((s.soon -= dt) > 0) return;
    const n = (s.part = (s.part ?? -1) + 1); s.parts.forEach((o, i) => { o.visible = i === n; }); s.light.U.uGo.value = 1; s.light.U.uBase.value = 99; s.tilt.visible = true; s.tilt.position.copy(camera.position).y -= 6; s.tilt.updateMatrixWorld(true); if (!n) layWings(s.f, s, s.K);
    if (n >= s.parts.length) rehearsed(s);
  }
  const rehearsed = (s) => { if (s.shown || !s.parts) return; s.parts.forEach((o, i) => { o.visible = s.was[i]; }); s.tilt.visible = s.wings.visible = false; s.shown = true; s.parts = s.was = null; };
  function send(p) {
    const to = goal(p) || { q: p, heal: true }, s = spare.pop() || makeSpirit(); rehearsed(s); waistOf(p, sC, 0.66); const x = sC.x, y = sC.y, z = sC.z, dx = to.q.e.x - p.e.x, dz = to.q.e.y - p.e.y, L = Math.hypot(dx, dz), self = to.q === p || L < 0.3;
    Object.assign(s, { t: 0, hold: 0, go: 0, by: p, q: to.q, heal: to.heal, from: sC.clone(), dir: self ? [-Math.cos(p.e.face), -Math.sin(p.e.face)] : [dx / L, dz / L], fly: 0.8 + 0.025 * L, streams: [], round: null, bands: null, spit: 0, last: null, at: sC.clone(), yaw0: p.e.face, over: false, fresh: true, own: false }); spirits.push(s);
    bit(GLOW, x, y, z, 0, 0, 0, 0.4, 0.7, { to: 2.4 }); hoop(x, feet(p) - drop(x, z) + 0.1, z, 0.4, 2.6, 0.5); for (let n = 0; n < 16; n++) { const A = rnd(0, TAU), f = rnd(1, 2.8); bit(n % 3 ? FEATHER : STAR, x, y + rnd(-0.3, 0.3), z, Math.cos(A) * f, rnd(0.2, 1.8), Math.sin(A) * f, rnd(0.8, 1.6), rnd(0.12, 0.2), { pull: 1, drag: 1.6, spin: rnd(-3, 3), hold: 0.5, sway: 0.4 }); } onNoise('power_ready', x, z, 0.8);
  }
  const sP = V(), sQ = V(), sR = V();
  // where she stays by them: behind them as whoever sent her sees it, a little above, bent over them, her wings round them. Over this game's own player she keeps smaller, to one
  // side and higher, so that the way ahead and the mark are clear
  function perch(s, out) {
    const q1 = s.q, e = q1.e, y = feet(q1) - drop(e.x, e.y); s.own = q1 === me(); out.set(e.x + s.dir[0] * 0.44, y + q1.size * 0.5 + 0.56, e.y + s.dir[1] * 0.44); s.face = Math.atan2(-s.dir[1], -s.dir[0]);
    if (s.own) { camera.getWorldDirection(w); w.y = 0; w.normalize(); sR.set(-w.z, 0, w.x); const L = camera.aspect < 1 ? 0.85 : 1.6; out.set(e.x - sR.x * L + w.x * 1.3, y + q1.size * 0.78 + (L < 1 ? 0.5 : 0.2), e.y - sR.z * L + w.z * 1.3); s.face = Math.atan2(e.y + w.z * 0.2 - out.z, e.x + w.x * 0.2 - out.x); }
  }
  function endSpirit(s) { for (const x of s.streams) dropStream(x); dropRing(s.round); if (s.bands) s.bands.forEach(dropCord); for (const x of [s.ring, s.back, s.tilt, s.wings]) if (x) x.visible = false; s.streams = []; s.round = s.bands = null; if (spare.length < 3) spare.push(s); }
  const FLYING = { amp: 30, mean: 8, per: 0.6, sweep: -0.12, swing: 0.24, flex: 0.45 }, HOLDING = { amp: 12, mean: 4, per: 2.1, sweep: 0.34, swing: 0.1, flex: 0.22 }, WEIGHING = { amp: 9, mean: -9, per: 2.7, sweep: 0.46, swing: 0.08, flex: 0.2 }, LEAVING = { amp: 24, mean: 20, per: 1.1, sweep: 0.05, swing: 0.16, flex: 0.35 };
  function stepSpirits(dt) {
    for (let i = spirits.length - 1; i >= 0; i--) {
      const s = spirits[i], f = s.f, ok = readySpirit(s), q1 = s.q, lost = !q1.root.parent || q1.gone, was = s.t; s.t += dt;
      if (!s.over && (lost || s.hold >= SEND.secs - 1e-6)) { s.over = true; if (!lost) { waistOf(q1, u, 0.7); const x = u.x, y = u.y, z = u.z; for (let n = 0; n < 14; n++) { const A = rnd(0, TAU); bit(n % 3 ? FEATHER : STAR, x + Math.cos(A) * 0.4, y + rnd(0, 0.9), z + Math.sin(A) * 0.4, Math.cos(A) * 0.5, rnd(0.6, 1.6), Math.sin(A) * 0.5, rnd(1, 1.9), rnd(0.12, 0.22), { drag: 0.8, spin: rnd(-2, 2), hold: 0.4, sway: 0.5 }); } } }
      if (s.over) s.go += dt; const k = mid(s.t / s.fly), e = k * k * (3 - 2 * k), here = k >= 1, cool = !s.heal;
      if (!lost) { perch(s, sP); (s.last || (s.last = V())).copy(sP); } else sP.copy(s.last || s.from);
      // what it does, for exactly five seconds: the health a little each moment, the slowness once
      if (here && !s.over) { const d = Math.min(was >= s.fly ? dt : s.t - s.fly, SEND.secs - s.hold); if (!s.hold) arrive(s); s.hold += d; if (s.heal) onMend(s.by, q1, d); }
      if (s.go > 1.5) { spirits.splice(i, 1); endSpirit(s); continue; } if (!ok) continue;
      // her way there: up out of Yuna, over in a bow, round behind them; leaning into it, upright as she slows, then bent over them
      sQ.copy(s.from).add(sP).multiplyScalar(0.5); sQ.y = Math.max(s.from.y, sP.y) + 0.55 + 0.05 * s.from.distanceTo(sP); const a = 1 - e; sR.copy(s.from).multiplyScalar(a * a).addScaledVector(sQ, 2 * a * e).addScaledVector(sP, e * e); sR.y += (here ? 0.045 * Math.sin(s.t * 1.7) : 0) + (s.go > 0 ? 0.95 * mid(s.go) ** 1.4 : 0);
      if (s.fresh || !here) s.at.copy(sR); else s.at.lerp(sR, 1 - Math.exp(-dt * 9));
      const way = Math.atan2(sP.z - s.from.z, sP.x - s.from.x), long = Math.hypot(sP.x - s.from.x, sP.z - s.from.z) > 1.4, y0 = long ? way : s.yaw0, yaw = y0 + Math.atan2(Math.sin(s.face - y0), Math.cos(s.face - y0)) * soft(0.5, 1, k), bell = Math.max(0, Math.sin(Math.PI * Math.min(1, k * 1.05))) * (long ? 1 : 0.35);
      s.scale = (s.own ? 0.66 : 1) * mix(0.35, 1, soft(0, 0.4, k)); s.tilt.position.copy(s.at); s.tilt.scale.setScalar(s.scale); s.tilt.rotation.set((mix(8, s.own ? 14 : 24, e) + 46 * bell - 22 * soft(0, 0.8, s.go)) * RAD, Math.PI / 2 - yaw, 0);
      const U = s.light.U, goes = s.go > 0 ? mid(s.go / 1.15) : 1 - soft(0, 0.3, s.t); U.uGo.value = goes; U.uBase.value = s.at.y - 0.62 * f.size * s.scale; U.uTall.value = f.size * s.scale * 1.75; U.uTint.value.set(cool ? '#4f9cf0' : '#86c6ff'); U.uWarm.value = cool ? 0 : 1;
      // her wings: they open as she leaves, beat as she flies, then go slowly, held round whoever it is; heavy and low over an enemy; wide and up as she goes
      const K = s.K, T = s.go > 0 ? LEAVING : !here ? FLYING : s.heal ? HOLDING : WEIGHING; if (s.fresh) { K.fold = 0.75; K.ph = 0.9; } const ek = 1 - Math.exp(-dt * (here ? 2.6 : 9)); for (const n in T) K[n] += (T[n] - K[n]) * ek; K.fold += (-0.04 - K.fold) * (1 - Math.exp(-dt * 9)); K.ph += dt / K.per;
      f.wingBeat = { ph: K.ph, D: DOWN, amp: mid(K.amp / 40) }; s.tilt.visible = s.wings.visible = true; s.tilt.updateMatrixWorld(true); move(f, dt); for (const [o, x] of s.light.pairs) x.visible = o.visible; s.tilt.updateMatrixWorld(true); layWings(f, s, K); layHalo(f, s, 1 - goes, dt);
      // a soft light behind her
      if (!s.back) { s.back = new THREE.Sprite(new THREE.SpriteMaterial({ map: GLOW, transparent: true, depthWrite: false })); s.back.renderOrder = 3; scene.add(s.back); } camera.getWorldDirection(w); s.back.visible = true; s.back.position.copy(s.at).addScaledVector(w, 0.35); s.back.scale.setScalar(f.size * s.scale * (2.5 + 0.1 * Math.sin(s.t * 2))); s.back.material.opacity = (cool ? 0.3 : 0.42) * (1 - goes) * (s.own ? 0.6 : 1); s.back.material.color.set(cool ? '#8cc4ff' : '#fff6e2');
      // streams of light
      if (!s.streams.length) s.streams = [0.1, 0.1, 0.06, 0.06, 0.055, 0.055, 0.055, 0.05, 0.05].map((x, n) => stream(n < 4 ? 0.85 : 0.65, x)); const ends = [s.tips[1][0], s.tips[-1][0], s.tips[1][1], s.tips[-1][1], ...s.ends], bright = s.go > 0 ? 1 - mid(s.go / 1.4) : (1 - goes) * (here ? (s.own ? 0.4 : 0.6) : 1); s.streams.forEach((x, n) => { const o = ends[n]; if (o) stepStream(x, s.go > 0.7 ? null : o.isVector3 ? o : o.getWorldPosition(u), dt, bright, cool); });
      // feathers and motes coming off her
      s.spit += dt * (here ? (s.over ? 34 : 9) : 46) * (s.own ? 0.6 : 1);
      while (s.spit > 1) { s.spit--; sQ.copy(ends[Math.floor(rnd(0, 4))]).lerp(s.at, rnd(0, 1)); const n = Math.random(); if (s.go > 0) bit(n < 0.35 ? FEATHER : STAR, sQ.x, sQ.y, sQ.z, rnd(-0.3, 0.3), rnd(0.5, 1.5), rnd(-0.3, 0.3), rnd(0.8, 1.5), rnd(0.09, 0.18), { spin: rnd(-2, 2), hold: 0.4, sway: 0.5 }); else bit(n < (here ? 0.5 : 0.35) ? FEATHER : n < 0.75 ? STAR : GLOW, sQ.x, sQ.y, sQ.z, rnd(-0.15, 0.15), cool ? rnd(-0.7, -0.25) : rnd(-0.4, 0.1), rnd(-0.15, 0.15), rnd(1.1, 2.1), rnd(0.08, 0.17), { spin: rnd(-1.5, 1.5), hold: 0.5, sway: 0.6 }); }
      if (!lost) (s.heal ? warmth : weight)(s, q1, dt, here, s.over ? mid(s.go / 0.5) : 0); s.fresh = false;
    }
  }
  function arrive(s) { const q1 = s.q, e = q1.e, y = feet(q1) - drop(e.x, e.y); if (!s.heal) onSlow(s.by, q1, SEND.secs); bit(GLOW, e.x, y + q1.size * 0.55, e.y, 0, 0, 0, 0.35, 0.6, { to: 2 }); hoop(e.x, y + 0.08, e.y, s.heal ? 0.4 : 2.4, s.heal ? 2.4 : 0.6, 0.5); onNoise(s.heal ? 'power_ready' : 'swing_heavy_1', e.x, e.y, s.heal ? 0.45 : 0.6); }
  // healing: a ring of light that goes softly up and down round them, small crosses and stars rising
  function warmth(s, q1, dt, here, out) {
    const e = q1.e, y = feet(q1) - drop(e.x, e.y), k = here ? soft(0, 0.4, s.hold) * (1 - out) : 0; if (!s.round) s.round = ringOf(0.36); const g = s.round, r = 0.4 * (q1.size / 1.25) * (0.6 + 0.4 * k) * (1 + 0.02 * Math.sin(s.t * 5)); g.visible = k > 0.02; g.position.set(e.x, y + q1.size * (0.46 + 0.24 * Math.sin(s.t * 1.5)), e.y); g.rotation.set(Math.PI / 2 + 0.08 * Math.sin(s.t * 1.1), 0.08 * Math.cos(s.t * 1.3), 0); g.scale.set(r, r, k * 0.4); g.children[2].material.opacity = k * 0.8;
    if (k > 0.5) { s.rise = (s.rise || 0) + dt * 13; while (s.rise > 1) { s.rise--; const A = rnd(0, TAU), R = rnd(0.2, 0.5), n = Math.random(); bit(n < 0.45 ? PLUS : n < 0.8 ? STAR : GLOW, e.x + Math.cos(A) * R, y + rnd(0.05, 0.6), e.y + Math.sin(A) * R, 0, rnd(0.5, 1), 0, rnd(0.9, 1.4), rnd(0.08, 0.14), { ...(n < 0.45 ? { rot: 0 } : {}), hold: 0.5 }); } }
  }
  // slowing: three bands of the same light close round their legs, turning slowly and heavily, and light sinking to the ground
  function weight(s, q1, dt, here, out) {
    const e = q1.e, y = feet(q1) - drop(e.x, e.y), k = here ? soft(0, 0.45, s.hold) * (1 - out) : 0; if (!s.bands) s.bands = [0, 1, 2].map(() => cord(50));
    s.bands.forEach((c, n) => { c.m = 0; if (k > 0.02) for (let i = 0; i < 50; i++) { const a = i / 49, A = a * TAU * 1.15 + n * 2.1 + s.t * (n % 2 ? -0.9 : 1.1), R = (0.25 + 0.05 * n + 0.4 * (1 - k) + 0.015 * Math.sin(A * 3 + s.t * 2)) * (q1.size / 1.25); put1(c, e.x + Math.cos(A) * R, y + q1.size * (0.07 + 0.115 * n + 0.05 * Math.sin(A + n * 2 + s.t * 0.8)) + 0.02, e.y + Math.sin(A) * R, THICK * 1.15 * k * Math.max(0, Math.sin(Math.PI * a)) ** 0.4); } layCord(c, k * 0.9); });
    if (k > 0.5) { s.rise = (s.rise || 0) + dt * 11; while (s.rise > 1) { s.rise--; const A = rnd(0, TAU), R = rnd(0.3, 0.75); bit(Math.random() < 0.6 ? GLOW : STAR, e.x + Math.cos(A) * R, y + rnd(0.5, 1.2), e.y + Math.sin(A) * R, -Math.cos(A) * 0.25, rnd(-0.9, -0.5), -Math.sin(A) * 0.25, rnd(0.6, 1), rnd(0.07, 0.13), { hold: 0.5 }); } if ((s.beat = (s.beat || 0) - dt) <= 0) { s.beat = 1.1; hoop(e.x, y + 0.06, e.y, 1.7, 0.5, 0.9); } }
  }
  // ------------------------------------------------------------------ every picture
  function update(p, dt) {
    if (p.c.id !== WHO || !p.body || !p.acts || !p.acts.attack_shear1) return; const a = of(p); dt = Math.min(dt, 0.08);
    if (!shown) { shown = true; const g = scissors(), t = trail(), c = cord(8), k = stream(1, 0.1); c.at.forEach((x, i) => x.set(i, 0, 0)); c.m = 8; layCord(c); warm([g, t.m, c.core, c.rim, c.glow, k.m]); scene.remove(g, t.m); dropCord(c); dropStream(k); spare.push(makeSpirit()); }
    rehearse(dt);
    if (a.h !== p.hit) { a.h = p.hit; a.was = -1; a.done = false; } const mv = p.hit ? p.hit.mv : '', t = p.hit ? p.hit.t : -1;
    stepShears(p, a); stepString(p, a, dt);
    if (mv === 'attack_power') {      // the light gathers to her heart, and goes from her hands
      if (t > 0.12 && t < SEND.at) { waistOf(p, sC, 0.68); for (let n = dt * 46; n > 0; n--) if (Math.random() < n) { const A = rnd(0, TAU), h = rnd(-0.6, 0.8), r = rnd(0.5, 0.95), T = rnd(0.28, 0.45); bit(Math.random() < 0.3 ? FEATHER : STAR, sC.x + Math.cos(A) * r, sC.y + h, sC.z + Math.sin(A) * r, (-Math.cos(A) * r) / T, -h / T, (-Math.sin(A) * r) / T, T, rnd(0.08, 0.15), { spin: rnd(-4, 4), hold: 0.7 }); } }
      if (t >= SEND.at && !a.done) { a.done = true; send(p); }
    }
    a.was = t;
  }
  function step(dt) { for (const s of spare) readySpirit(s); stepFlying(dt); stepSpirits(Math.min(dt, 0.08)); stepBits(dt); }
  function put(p) { const a = state.get(p); if (!a) return; if (a.hold) for (const g of a.hold) scene.remove(g); dropString(a); state.delete(p); }
  return { update, step, put, grip, strings: () => [...state.values()].map((a) => a.str).filter(Boolean), spirits: () => spirits, away: () => flying, count: () => ({ flying: flying.length, strings: [...state.values()].filter((a) => a.str).length, spirits: spirits.length, spare: spare.length, bits: bits.length }) };
}
