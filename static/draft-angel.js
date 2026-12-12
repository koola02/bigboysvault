// Yuna's powers (the owner, 12 Dec 2026: "Skyblue and white perhaps, white feathers heavenly objects"; she is Support).
//   her basic attack: two scissors at once, thrown as boomerangs round the same long ring, one each way; they cross where she aims and come back to her hands, and
//   whoever they touch, going or coming, is hurt ("All path deals damage if they touch the enemy");
//   her second skill, Angel Wings: real wings (arm, forearm, hand; primaries, secondaries, tertials, three rows of coverts) snap open and carry her up for eight seconds;
//   her super, Halo Sanctuary: a circle of light round herself, or where she aims, five seconds: 12 health a second and 30% less damage for her and her own, and enemies in it
//   move at half their speed. While any of it goes on she wears a halo (and her hair flies: static/draft-yuna.js).
// Her moves are made by 3d/out/yuna/anim2/yattacks.py; the times below are theirs. How a wing is built and beats: the Feather Atlas (fws.gov/lab/featheratlas);
// Berg & Biewener 2010 (pigeons leaving the ground: the first downstrokes are the biggest and fastest); PMC10942624 (doves: wide open in the middle of the downstroke).
const WHO = 'yuna', TAU = Math.PI * 2, RAD = Math.PI / 180;
const K1 = { take: 0.07, fire: 0.3, busy: 0.5 };
export const SHEAR = { attack_shear1: K1, attack_shear2: K1 };
export const WINGS = { busy: 0.55, out: 0.13, off: 0.36, up: 1.3, land: 8.36 };
export const ZONE = { at: 1.12, secs: 5, round: 3.3, slow: 0.5 };

export function createAngel({ THREE, scene, camera, renderer, aim, land, drop, feet, inside, foes = () => [], hers = () => [], warm = () => {}, onTouch = () => {}, onMend = () => {}, onHold = () => {}, onNoise = () => {} }) {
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
  const FEATHER = pic(96, 96, (x) => { x.translate(34, 88); x.rotate(0.42); feather(x, 84, 13, 17, { lw: 2.4, ink: '#1d2a4f', root: '#bccdf3' }); });
  const star = (x, r, r2) => { x.beginPath(); for (let i = 0; i < 8; i++) { const a = (i * Math.PI) / 4, R = i % 2 ? r2 : r; x.lineTo(Math.sin(a) * R, -Math.cos(a) * R); } x.closePath(); };
  const STAR = pic(64, 64, (x) => { x.translate(32, 32); const g = x.createRadialGradient(0, 0, 0, 0, 0, 30); g.addColorStop(0, 'rgba(150,220,255,.9)'); g.addColorStop(1, 'rgba(150,220,255,0)'); x.fillStyle = g; x.fillRect(-32, -32, 64, 64); star(x, 30, 6); x.fillStyle = '#fff'; x.fill(); });
  const PLUS = pic(64, 64, (x) => { x.translate(32, 32); x.lineCap = 'round'; for (const [c, l] of [['#3fa9f5', 17], ['#ffffff', 10]]) { x.strokeStyle = c; x.lineWidth = l; x.beginPath(); x.moveTo(0, -18); x.lineTo(0, 18); x.moveTo(-18, 0); x.lineTo(18, 0); x.stroke(); } });
  const GLOW = pic(64, 64, (x) => { const g = x.createRadialGradient(32, 32, 0, 32, 32, 31); g.addColorStop(0, '#fff'); g.addColorStop(0.3, 'rgba(214,240,255,.9)'); g.addColorStop(1, 'rgba(110,200,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); });
  const HOOP = pic(512, 512, (x) => { x.translate(256, 256); for (const [r, l, c] of [[236, 22, 'rgba(90,185,255,.95)'], [232, 11, '#fff']]) { x.strokeStyle = c; x.lineWidth = l; x.beginPath(); x.arc(0, 0, r, 0, 7); x.stroke(); } });
  const GUST = pic(128, 128, (x) => { x.translate(64, 64); x.fillStyle = 'rgba(255,255,255,.95)'; x.beginPath(); x.arc(0, 60, 100, -Math.PI * 0.72, -Math.PI * 0.28); x.arc(0, 78, 112, -Math.PI * 0.3, -Math.PI * 0.7, true); x.closePath(); x.fill(); });
  // the circle on the ground: its edge, which turns one way, and a wreath of feathers, which turns the other
  const SKY = '46,150,245', EDGE = pic(1024, 1024, (x, n) => {
    const R = n / 2; x.translate(R, R); const g = x.createRadialGradient(0, 0, 0, 0, 0, R); g.addColorStop(0, 'rgba(225,244,255,.42)'); g.addColorStop(0.6, 'rgba(150,212,255,.34)'); g.addColorStop(0.93, `rgba(${SKY},.46)`); g.addColorStop(0.975, `rgba(${SKY},.2)`); g.addColorStop(1, `rgba(${SKY},0)`); x.fillStyle = g; x.beginPath(); x.arc(0, 0, R * 0.995, 0, 7); x.fill();
    const ring = (r, l, c) => { x.strokeStyle = c; x.lineWidth = l; x.beginPath(); x.arc(0, 0, R * r, 0, 7); x.stroke(); };
    ring(0.962, 26, `rgba(${SKY},1)`); ring(0.962, 14, '#fff'); ring(0.89, 5, 'rgba(255,255,255,.95)'); ring(0.755, 4, 'rgba(255,255,255,.9)');
    for (let i = 0; i < 72; i++) { x.save(); x.rotate((i * TAU) / 72); x.fillStyle = i % 6 ? 'rgba(255,255,255,.85)' : '#fff'; x.fillRect(-2, -R * (i % 6 ? 0.925 : 0.94), 4, R * (i % 6 ? 0.03 : 0.05)); x.restore(); }
    for (let i = 0; i < 12; i++) { x.save(); x.rotate(((i + 0.5) * TAU) / 12); x.translate(0, -R * 0.823); if (i % 3 === 1) { x.lineCap = 'round'; for (const [c, l] of [[`rgba(${SKY},1)`, 20], ['#fff', 12]]) { x.strokeStyle = c; x.lineWidth = l; x.beginPath(); x.moveTo(0, -20); x.lineTo(0, 20); x.moveTo(-20, 0); x.lineTo(20, 0); x.stroke(); } } else { star(x, 17, 5); x.fillStyle = '#fff'; x.fill(); } x.restore(); } });
  const WREATH = pic(1024, 1024, (x, n) => {
    const R = n / 2; x.translate(R, R); const ring = (r, l, c) => { x.strokeStyle = c; x.lineWidth = l; x.beginPath(); x.arc(0, 0, R * r, 0, 7); x.stroke(); };
    for (let i = 0; i < 16; i++) { x.save(); x.rotate((i * TAU) / 16); x.translate(0, -R * 0.4); x.rotate(0.5); x.globalAlpha = 0.95; feather(x, R * 0.33, 20, 26, { lw: 4, root: '#8fcbfb', ink: `rgba(${SKY},.95)` }); x.restore(); }
    ring(0.385, 10, `rgba(${SKY},.9)`); ring(0.385, 5, '#fff'); for (let i = 0; i < 8; i++) { x.save(); x.rotate((i * TAU) / 8); x.beginPath(); x.moveTo(0, -R * (i % 2 ? 0.24 : 0.36)); x.lineTo(R * 0.035, 0); x.lineTo(-R * 0.035, 0); x.closePath(); x.fillStyle = 'rgba(255,255,255,.92)'; x.fill(); x.restore(); } ring(0.2, 4, 'rgba(255,255,255,.95)'); });
  // ------------------------------------------------------------------ little things that fly and fade
  const bits = [];
  function bit(t, x, y, z, vx, vy, vz, T, size, o = {}) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false, rotation: o.rot != null ? o.rot : rnd(0, 6.28) })); s.renderOrder = 11; s.position.set(x, y, z); s.scale.setScalar(size); scene.add(s); bits.push({ s, v: [vx, vy, vz], t: 0, T, size, pull: 0, drag: 0, spin: 0, to: 0, hold: 0.4, sway: 0, ...o }); }
  // a ring lying flat, opening out
  const flatRing = new THREE.PlaneGeometry(1, 1); flatRing.rotateX(-Math.PI / 2);
  function hoop(x, y, z, a, b, T, rise = 0) { const s = new THREE.Mesh(flatRing, new THREE.MeshBasicMaterial({ map: HOOP, transparent: true, depthWrite: false, side: THREE.DoubleSide })); s.renderOrder = 9; s.frustumCulled = false; s.position.set(x, y, z); s.scale.setScalar(a); scene.add(s); bits.push({ s, v: [0, rise, 0], t: 0, T, size: a, to: b, pull: 0, drag: 0, spin: 0, hold: 0.25, sway: 0, flat: true }); }
  function stepBits(dt) { for (let i = bits.length - 1; i >= 0; i--) { const b = bits[i], k = (b.t += dt) / b.T; if (k >= 1) { scene.remove(b.s); b.s.material.dispose(); bits.splice(i, 1); continue; } const d = Math.exp(-b.drag * dt); for (let j = 0; j < 3; j++) b.v[j] *= d; b.v[1] -= b.pull * dt; const sw = b.sway ? Math.sin(b.t * 3.1 + b.T * 9) * b.sway : 0; b.s.position.x += (b.v[0] + sw) * dt; b.s.position.y += b.v[1] * dt; b.s.position.z += (b.v[2] + sw * 0.6) * dt; if (!b.flat) b.s.material.rotation += (b.spin + sw) * dt; b.s.scale.setScalar(b.to ? b.size + (b.to - b.size) * (1 - (1 - k) ** 2) : b.size * mid(k * 10)); b.s.material.opacity = (1 - soft(b.hold, 1, k)) * soft(1.6, 3, b.s.position.distanceTo(camera.position)); } }      // (nothing flies into the eye)
  const puffs = (x, y, z, n, out, up0, size = 1) => { for (let i = 0; i < n; i++) { const A = rnd(0, TAU), f = rnd(0.4, 1) * out; bit(FEATHER, x + Math.cos(A) * 0.2, y + rnd(-0.2, 0.3), z + Math.sin(A) * 0.2, Math.cos(A) * f, rnd(0.3, 1) * up0, Math.sin(A) * f, rnd(1.2, 2.2), rnd(0.16, 0.28) * size, { drag: 1.9, pull: 0.75, spin: rnd(-2, 2), hold: 0.6, sway: 0.5 }); } };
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
  const of = (p) => { let a = state.get(p); if (!a) { a = { was: -1, h: null, hold: null, sky: null, halo: 0 }; state.set(p, a); } return a; };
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
    const wide = mid(l * 0.2, 0.75, 2.1), T = mid((l * 2 + wide * 2.6) / FAST, 0.55, 2.4);
    for (const s of [1, -1]) flying.push({ p, mv: p.hit.mv, g: scissors(), tr: trail(), s, from: from.clone(), to: to.clone(), dx: dx / L, dz: dz / L, wide, T, t: 0, pos: from.clone(), was: from.clone(), hits: new Map(), back: null, a: rnd(0, 6) });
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
      { const far = a.pos.distanceTo(a.was), m = Math.max(1, Math.ceil(far / 0.2)), at = V(); for (let j = 1; j <= m; j++) { at.lerpVectors(a.was, a.pos, j / m); for (const f of foes(a.p)) if (!(a.hits.get(f) > a.t - 0.4) && inside(f, at, 0.3)) { a.hits.set(f, a.t); const y = at.y - drop(at.x, at.z); bit(STAR, at.x, y, at.z, 0, 0, 0, 0.22, 0.2, { to: 0.7, spin: 4 }); bit(GLOW, at.x, y, at.z, 0, 0, 0, 0.16, 0.25, { to: 0.65 }); for (let c = 0; c < 3; c++) bit(FEATHER, at.x, y, at.z, rnd(-1.6, 1.6), rnd(0.4, 1.8), rnd(-1.6, 1.6), rnd(0.5, 0.9), rnd(0.12, 0.2), { pull: 2, drag: 1.6, spin: rnd(-4, 4) }); onTouch(a.p, f, a.mv); } } }
      if (done || a.t > 6) { scene.remove(a.g, a.tr.m); a.tr.m.geometry.dispose(); a.tr.m.material.dispose(); flying.splice(i, 1); bit(STAR, home.x, home.y, home.z, 0, 0, 0, 0.2, 0.15, { to: 0.5, spin: 3 }); continue; }
      a.a += dt * 23 * a.s; const o = a.g.position.copy(a.pos); o.y -= drop(o.x, o.z) * mid(a.t * 4); a.g.scale.setScalar(BIG); a.g.rotation.set(-Math.PI / 2 + 0.5, 0, 0); a.g.rotateZ(a.a); stepTrail(a.tr, o, 0.06);
      if (Math.random() < dt * 16) bit(STAR, o.x + rnd(-0.1, 0.1), o.y + rnd(-0.1, 0.1), o.z + rnd(-0.1, 0.1), 0, -0.2, 0, rnd(0.25, 0.45), rnd(0.06, 0.13), { spin: 2 });
    }
  }
  // ------------------------------------------------------------------ the circle of light, laid over every rise of the ground
  const RA = 72, RR = 10, fields = [];
  function ground(t, x, z, r, lift) {
    const g = new THREE.BufferGeometry(), n = (RA + 1) * (RR + 1), P = new Float32Array(n * 3), U = new Float32Array(n * 2), F = new Float32Array(n), ix = [], at0 = land(x, z);
    for (let j = 0; j <= RR; j++) for (let i = 0; i <= RA; i++) { const A = (i / RA) * TAU, e = j / RR, k = j * (RA + 1) + i, X = x + Math.cos(A) * e * r, Z = z + Math.sin(A) * e * r, h = land(X, Z), up = h - at0 - e * r * 0.05; F[k] = up > 0.16 || up < -1.2 ? 0 : 1;      /* not up the sides of rocks */ P[k * 3] = X; P[k * 3 + 1] = (F[k] ? h : at0) + 0.035 + lift - drop(X, Z); P[k * 3 + 2] = Z; U[k * 2] = 0.5 + Math.cos(A) * e * 0.5; U[k * 2 + 1] = 0.5 + Math.sin(A) * e * 0.5; if (j < RR && i < RA) ix.push(k, k + RA + 1, k + 1, k + 1, k + RA + 1, k + RA + 2); }
    g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.BufferAttribute(U, 2)); g.setAttribute('on', new THREE.BufferAttribute(F, 1)); g.setIndex(ix);
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -14, uniforms: { tx: { value: t }, uK: { value: 0 }, uO: { value: 0 }, uT: { value: 0 } }, vertexShader: 'attribute float on; varying vec2 q; varying float w; void main() { q = uv; w = on; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }',
      fragmentShader: 'uniform sampler2D tx; uniform float uK, uO, uT; varying vec2 q; varying float w; void main() { if (w < 0.6) discard; vec2 p = (q - 0.5) / max(uK, 0.001); if (dot(p, p) > 0.25) discard; float c = cos(uT), s = sin(uT); vec4 a = texture2D(tx, 0.5 + mat2(c, -s, s, c) * p); gl_FragColor = vec4(a.rgb, a.a * uO * smoothstep(0.6, 1.0, w));\n#include <colorspace_fragment>\n }' })); m.frustumCulled = false; m.renderOrder = 3; scene.add(m); return m;
  }
  // its edge, standing up: a low curtain of light, clear to see through
  function curtain(x, z, r) {
    const g = new THREE.BufferGeometry(), N = 96, P = new Float32Array((N + 1) * 6), U = new Float32Array((N + 1) * 4), ix = [], at0 = land(x, z); for (let i = 0; i <= N; i++) { const A = (i / N) * TAU, X = x + Math.cos(A) * r * 0.965, Z = z + Math.sin(A) * r * 0.965, h0 = land(X, Z), h = (h0 - at0 > 0.4 ? at0 : h0) - drop(X, Z) + 0.02; P.set([X, h, Z, X, h + 0.95, Z], i * 6); U.set([i / N, 0, i / N, 1], i * 4); if (i < N) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); }
    g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.BufferAttribute(U, 2)); g.setIndex(ix);
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uO: { value: 0 }, uT: { value: 0 } }, vertexShader: 'varying vec2 q; void main() { q = uv; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }',
      fragmentShader: 'varying vec2 q; uniform float uO, uT; void main() { float y = q.y, b = 0.5 + 0.5 * sin(q.x * 150.8 + uT * 1.5), up = fract(y - uT * 0.5); float a = pow(1.0 - y, 1.7) * (0.34 + 0.22 * b) + 0.5 * smoothstep(0.09, 0.0, y) + 0.16 * smoothstep(0.12, 0.0, abs(up - 0.5)) * (1.0 - y); vec3 c = mix(vec3(0.16, 0.55, 1.0), vec3(1.0), clamp(smoothstep(0.1, 0.0, y) + 0.35 * b, 0.0, 1.0)); gl_FragColor = vec4(c, a * uO);\n#include <colorspace_fragment>\n }' })); m.frustumCulled = false; m.renderOrder = 8; scene.add(m); return m;
  }
  // the beacon in the middle: a shaft of light from the sky
  const SHAFT = new THREE.CylinderGeometry(1, 1, 1, 24, 1, true).translate(0, 0.5, 0);
  function beam() { const m = new THREE.Mesh(SHAFT, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uO: { value: 0 }, uT: { value: 0 } }, vertexShader: 'varying vec2 q; varying vec3 n, e; void main() { q = uv; vec4 m = modelViewMatrix * vec4(position, 1.0); n = normalize(normalMatrix * normal); e = normalize(-m.xyz); gl_Position = projectionMatrix * m; }', fragmentShader: 'varying vec2 q; varying vec3 n, e; uniform float uO, uT; void main() { float f = abs(dot(normalize(n), normalize(e))), a = f * f * pow(1.0 - q.y, 1.4) * (0.75 + 0.25 * sin(q.x * 31.4 + uT * 2.0)); gl_FragColor = vec4(mix(vec3(0.45, 0.78, 1.0), vec3(1.0), f), a * uO);\n#include <colorspace_fragment>\n }' })); m.frustumCulled = false; m.renderOrder = 7; scene.add(m); return m; }
  // the shield round whoever is guarded: clear glass, brighter at its edge
  const BALL = new THREE.SphereGeometry(1, 32, 24), GLASS = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uO: { value: 0 }, uT: { value: 0 } }, vertexShader: 'varying vec3 n, e, o; void main() { o = position; vec4 m = modelViewMatrix * vec4(position, 1.0); n = normalize(normalMatrix * normal); e = normalize(-m.xyz); gl_Position = projectionMatrix * m; }', fragmentShader: 'varying vec3 n, e, o; uniform float uO, uT; void main() { float f = 1.0 - abs(dot(normalize(n), normalize(e))), rim = pow(f, 3.0), line = smoothstep(0.035, 0.0, abs(fract(o.y * 0.5 - uT * 0.45) - 0.5)) * 0.35; float a = 0.05 + 0.75 * rim + line * (0.3 + f); gl_FragColor = vec4(mix(vec3(0.25, 0.65, 1.0), vec3(1.0), clamp(rim * 1.3 + line, 0.0, 1.0)), a * uO);\n#include <colorspace_fragment>\n }' });
  const shields = new Map();
  function shield(p) { let s = shields.get(p); if (!s) { const m = new THREE.Mesh(BALL, GLASS.clone()); m.frustumCulled = false; m.renderOrder = 10; scene.add(m); s = { m, k: 0, t: 0, on: 0 }; shields.set(p, s); } s.on = 0.12; }
  function stepShields(dt) { for (const [p, s] of shields) { s.t += dt; s.on -= dt; s.k += ((s.on > 0 ? 1 : 0) - s.k) * (1 - Math.exp(-dt * 9)); if ((s.k < 0.02 && s.on <= 0) || p.gone) { scene.remove(s.m); s.m.material.dispose(); shields.delete(p); continue; } const e = p.e; s.m.position.set(e.x, feet(p) - drop(e.x, e.y) + p.size * 0.52, e.y); s.m.scale.set(p.size * 0.5 * s.k, p.size * 0.62 * s.k, p.size * 0.5 * s.k); s.m.material.uniforms.uO.value = s.k * (0.85 + 0.15 * Math.sin(s.t * 4)); s.m.material.uniforms.uT.value = s.t; } }
  const within = (f, e) => Math.hypot(e.x - f.x, e.y - f.y) < f.r + 0.1;
  function sanctuary(p) {
    const own = p.e.other ? p.e.spot : p.spot, x = own ? own.x : p.e.x, y = own ? own.y : p.e.y, g = land(x, y) - drop(x, y), r = ZONE.round;
    fields.push({ m: [ground(EDGE, x, y, r, 0), ground(WREATH, x, y, r, 0.012)], c: curtain(x, y, r), b: beam(), x, y, r, t: 0, by: p, spit: 0, ring: 0, held: new Set(), g });
    for (let n = 0; n < 26; n++) { const A = rnd(0, TAU), f = rnd(2, 5); bit(n % 4 ? FEATHER : STAR, x, g + rnd(0.4, 1.3), y, Math.cos(A) * f, rnd(0.8, 3.2), Math.sin(A) * f, rnd(1.1, 2), rnd(0.13, 0.23), { pull: 2, drag: 1.4, spin: rnd(-4, 4), hold: 0.6, sway: 0.4 }); }
    bit(GLOW, x, g + 0.3, y, 0, 0, 0, 0.35, 0.6, { to: 3 }); hoop(x, g + 0.1, y, 0.6, r * 2.2, 0.5); hoop(x, g + 0.5, y, 0.4, r * 1.5, 0.6); onNoise('power_ready', x, y, 0.9);
  }
  function stepFields(dt) {
    for (let i = fields.length - 1; i >= 0; i--) {
      const f = fields[i]; f.t += dt; if (f.t >= ZONE.secs + 0.45 || f.by.gone) { for (const m of [...f.m, f.c, f.b]) { scene.remove(m); if (m !== f.b) m.geometry.dispose(); m.material.dispose(); } fields.splice(i, 1); continue; }
      const o = mid(f.t / 0.15) * (1 - soft(ZONE.secs, ZONE.secs + 0.45, f.t)), k = 0.05 + 0.95 * (1 - (1 - mid(f.t / 0.45)) ** 3); f.m.forEach((m, j) => { const U = m.material.uniforms; U.uK.value = k; U.uO.value = o * (j ? 0.85 + 0.1 * Math.sin(f.t * 3) : 0.95); U.uT.value = f.t * (j ? -0.32 : 0.18); });
      f.c.material.uniforms.uO.value = o * soft(0.25, 0.5, f.t); f.c.material.uniforms.uT.value = f.t; f.b.position.set(f.x, f.g, f.y); f.b.scale.set(0.55 + 0.1 * Math.sin(f.t * 2.4), 7, 0.55 + 0.1 * Math.sin(f.t * 2.4)); f.b.material.uniforms.uO.value = o * mix(0.62, 0.34, soft(0.5, 1.4, f.t)); f.b.material.uniforms.uT.value = f.t;
      if (f.t > ZONE.secs) continue;
      f.spit += dt * 24; while (f.spit > 1) { f.spit--; const A = rnd(0, TAU), r = f.r * Math.sqrt(Math.random()) * 0.93, X = f.x + Math.cos(A) * r, Z = f.y + Math.sin(A) * r, G = land(X, Z) - drop(X, Z), n = Math.random();
        if (n < 0.34) bit(PLUS, X, G + 0.05, Z, 0, rnd(0.7, 1.2), 0, rnd(1, 1.5), rnd(0.09, 0.15), { rot: 0, hold: 0.5 }); else if (n < 0.58) bit(STAR, X, G + 0.05, Z, rnd(-0.1, 0.1), rnd(0.6, 1.4), rnd(-0.1, 0.1), rnd(0.9, 1.5), rnd(0.08, 0.17), { spin: 1, hold: 0.5 }); else if (n < 0.75) bit(GLOW, X, G + 0.05, Z, 0, rnd(0.5, 1), 0, rnd(1, 1.6), rnd(0.07, 0.13), { hold: 0.5 }); else bit(FEATHER, X, G + rnd(1.7, 2.8), Z, rnd(-0.2, 0.2), rnd(-0.75, -0.5), rnd(-0.2, 0.2), rnd(2, 2.8), rnd(0.17, 0.27), { spin: rnd(-1, 1), hold: 0.75, sway: 0.7 }); }
      if ((f.ring -= dt) <= 0) { f.ring = 0.85; hoop(f.x, f.g + 0.06, f.y, f.r * 1.84, f.r * 1.84, 1.1, 1.0); }
      for (const p of hers(f.by)) if (p && p.e && within(f, p.e)) { shield(p); onMend(f.by, p, dt); }
      for (const p of foes(f.by)) if (p && p.e && within(f, p.e)) { const first = !f.held.has(p); f.held.add(p); onHold(f.by, p, first ? Math.max(0.5, ZONE.secs - f.t) : 0); }
    }
  }
  // ------------------------------------------------------------------ the halo: a ring of light over and round her head
  const RING = new THREE.TorusGeometry(1, 0.075, 12, 64), RIM = new THREE.TorusGeometry(1, 0.115, 12, 64), ringM = flat(0xffffff), rimM = flat(0x58bcff, { side: THREE.BackSide }), AURA = pic(256, 256, (x) => { x.translate(128, 128); const g = x.createRadialGradient(0, 0, 60, 0, 0, 126); g.addColorStop(0, 'rgba(150,220,255,0)'); g.addColorStop(0.5, 'rgba(160,224,255,.75)'); g.addColorStop(0.62, 'rgba(160,224,255,.5)'); g.addColorStop(1, 'rgba(120,200,255,0)'); x.fillStyle = g; x.fillRect(-128, -128, 256, 256); });
  const HALO = { r: 0.142, up: 0.19, back: -0.03 }, tilt = new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI / 2 - 0.3, 0, 0));
  function stepHalo(p, a, on, dt) {
    const t = a.haloT = (a.haloT || 0) + dt; a.halo += ((on ? 1 : 0) - a.halo) * (1 - Math.exp(-dt * (on ? 8 : 6)));
    if (a.halo < 0.02 && !on) { if (a.ring) { scene.remove(a.ring); a.ring = null; } return; }
    if (!a.ring) { const g = new THREE.Group(), m = new THREE.Mesh(RING, ringM), r = new THREE.Mesh(RIM, rimM), s = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 3.2), new THREE.MeshBasicMaterial({ map: AURA, transparent: true, depthWrite: false, side: THREE.DoubleSide })); s.renderOrder = 4; for (const x of [m, r, s]) { x.frustumCulled = false; g.add(x); } scene.add(g); a.ring = g; a.headB = p.body.getObjectByName('head'); }
    const b = a.headB; if (!b) return; b.updateWorldMatrix(true, false); b.matrixWorld.decompose(v, q, w); const k = p.size * HALO.r * a.halo; a.ring.position.copy(v).add(u.set(0, HALO.up, HALO.back).multiplyScalar(p.size).applyQuaternion(q)); a.ring.quaternion.copy(q).multiply(tilt); a.ring.scale.set(k, k, p.size * HALO.r); a.ring.position.y += Math.sin(t * 2.2) * 0.012 * p.size;
    if (Math.random() < dt * 9) { const A = rnd(0, TAU); v.set(Math.cos(A), Math.sin(A), 0).applyMatrix4(a.ring.matrixWorld); bit(STAR, v.x, v.y, v.z, 0, rnd(0.05, 0.3), 0, rnd(0.4, 0.8), rnd(0.06, 0.12), { spin: 2 }); }
  }
  // ------------------------------------------------------------------ the wings
  // (the owner, 12 Dec 2026: "it looks cartoonish. I want anime style and realistic flapping. Add shades and crisper outlines and details. Also smaller
  // wings so it doesn't block the view.") How a real wing beats, and what was taken from where:
  //  - Baier, Gatesy & Dial 2013 (PLOS ONE 8: e63982; X-ray film of birds climbing in flight): the upper arm sweeps 102 degrees and is lowest at 92% of the
  //    downstroke, highest at 68% of the upstroke; the elbow opens from 35 to 127 degrees, fully open at 46% of the downstroke, most bent at 45% of the
  //    upstroke; the wrist opens in the downstroke and stays open into the upstroke, then bends; the upper arm turns on its own axis 36 degrees (leading
  //    edge down from early in the downstroke, up again from about 29% of it); the arm starts up first, then the wrist, then the fingertip; elbow and wrist
  //    turn 2-4% of a stroke before the arm.
  //  - Berg & Biewener 2010 (J Exp Biol 213: 1651; pigeons taking off and landing): the first beats are the widest and quickest and each next one less so;
  //    body and beat lean from level at take-off to upright at landing, where the stroke tips up and forward to brake. Dial 1992: take-off beats ~20% quicker.
  //  - Crandell & Tobalske 2015 (J Exp Biol 218: 2518): slow flight lifts the wing either bent (wrist first, hand trailing) or with the hand flicked back;
  //    the bent one is ours. Pennycuick 1990 (J Exp Biol 150: 171): beats a second for a large bird (swan 3.2, heron 2.7 from his formula); hers are a
  //    large bird's: 2.6 at take-off, 2.3 hovering, 2.1 going along (a chosen figure: his formula for a flyer of her weight gives about 4.7). The
  //    downstroke's share of each beat (44-50%) is also chosen; no measured figure for it was found.
  //  - Feathers (the Feather Atlas, fws.gov/lab/featheratlas): primaries on the hand (birds have nine to eleven; eight here, so each reads at her size), the outer ones narrow on their front side and notched; secondaries
  //    on the forearm; three rows of coverts over their roots. Under load (the downstroke) their tips bend up; in the upstroke the primaries twist and part.
  //    Each wing is one side of her own; nothing is copied from anybody's wings.
  // How it is drawn, as a picture is inked: first the whole wing a hair larger in dark ink, then its feathers laid over it in a fixed order (far side first,
  // roots under, the front edge last). So the dark line is one clean, unbroken line round the wing and between its parted fingers, and inside it there are only
  // soft blue lines and soft shade (the coordinator's review: "make every ink line solid and clean, the feathers soft and layered like anime angel wings").
  // Each feather's own shape (its vane, shaft and splits) is worked out on the screen, so a line keeps its width near or far.
  const SIZE = 0.54;      // of the wings as they were (measured from the player's camera, 12 Dec 2026: before, they hid half of what was ahead of her)
  const BONE = [0.16, 0.24, 0.17], OPEN_J = { hum: -16, elb: 138, wri: 160 }, SHUT_J = { hum: -62, elb: 36, wri: 28 }, LIST = [];
  {
    // the primaries on the hand, the secondaries on the forearm, tertials on the upper arm (fewer than a real bird's ten and twelve: at her size on the screen
    // every line keeps a few pixels from the next): `f` how far along the bone, `open`, `shut` the
    // way it points from its bone (degrees in the wing's plane, + towards the front edge)
    const REM = []; for (let j = 0; j < 8; j++) { const e = j / 7; REM.push({ bone: 2, f: 0.04 + 0.96 * e, open: mix(-80, 7, e ** 0.9), shut: -172 + 4 * e, l: [0.41, 0.44, 0.47, 0.5, 0.525, 0.53, 0.51, 0.46][j], wide: j > 4 ? 0.19 : 0.23, n: j, kind: 0, cut: j > 4 ? 1 : 0, deep: 0.36 }); }
    for (let j = 0; j < 9; j++) { const e = j / 8; REM.push({ bone: 1, f: 1 - 0.93 * e, open: mix(-104, -126, e), shut: mix(-160, -168, e), l: mix(0.39, 0.3, e), wide: 0.3, n: -j - 1, kind: 0, cut: 0, deep: 0.42 }); }
    for (let j = 0; j < 3; j++) { const e = j / 2; REM.push({ bone: 0, f: 0.95 - 0.7 * e, open: mix(-136, -152, e), shut: -158 - 6 * e, l: mix(0.28, 0.2, e), wide: 0.36, n: -10 - j, kind: 0, cut: 0, deep: 0.5 }); }
    for (const r of REM) LIST.push({ ...r, w: r.l * r.wide * 0.9, z: r.n * 0.0011, load: r.bone === 2 ? 1 : 0.55, seed: Math.abs(r.n) * 0.37 });
    // two rows of coverts over the roots, on both faces (the greater, one to each flight feather; the median, one to every other): shorter and nearer the
    // front edge; `deep` where the next row's tips lie on it
    for (const side of [1, -1]) for (const r of REM) [[0.56, 0.5, 0.0055, 0.6], [0.36, 0.8, 0.0105, 0]].forEach(([len, wd, z, deep], row) => (row && r.n % 2 ? 0 : LIST.push({ ...r, l: r.l * len + 0.02, w: r.l * len * wd + 0.028, z: side * (z + 0.008) * 0.45 + r.n * 0.0003, kind: 1, cut: 0, deep: row < 2 ? deep : 0, jut: 0.014 * row, load: 0.25, seed: Math.abs(r.n) * 0.53 + row })));
    // and the small round ones that hide the bones, down the front edge (drawn with a heavier line: the wing's leading edge)
    for (const side of [1, -1]) for (const [bone, n] of [[0, 4], [1, 6], [2, 5]]) for (let j = 0; j < n; j++) LIST.push({ bone, f: (j + 0.45) / n, open: -32, shut: -32, l: 0.12 - 0.01 * bone, w: 0.09, z: side * 0.014, kind: 2, cut: 0, deep: 0, jut: 0.028, load: 0.1, seed: j });
  }
  const COUNT = LIST.length * 4, TONE = { lit: '#ffffff', shade: '#c6d8f8', deep: '#9db3e6', ink: '#24315c', line: '#7f97d4' };      // (each feather twice: its ink, then itself)
  const WING_V = `attribute vec4 aInfo; attribute float aBend, aAsp, aInk; uniform float uPx, uDot; varying vec2 vP; varying vec3 vN, vV; varying vec4 vI; varying float vA, vE, vK;
    void main() { vec3 p = position; mat3 m = mat3(modelMatrix * instanceMatrix); vP = p.xy;
      // the ink underneath: the same feather, larger all round by the width of the line
      if (aInk > 0.5) { float e = 1.5 * uPx * uDot * distance(cameraPosition, (modelMatrix * instanceMatrix * vec4(0.0, 0.5, 0.0, 1.0)).xyz); p.x *= 1.0 + 2.0 * e / length(m[0]); p.y += (p.y * 2.0 - 1.0) * e / length(m[1]); }
      p.z += aBend * p.y * p.y; vec4 w = modelMatrix * instanceMatrix * vec4(p, 1.0);
      vec3 f = normalize(m[1]), n = normalize(m[2]); vN = normalize(n - 2.0 * aBend * p.y * f); vV = cameraPosition - w.xyz; vI = aInfo; vA = aAsp; vK = aInk;
      gl_Position = projectionMatrix * viewMatrix * w; vE = abs(dot(n, normalize(vV))); }`;
  // a feather's shape on its own card: across it x (-0.5 to 0.5, + towards the back edge), along it y (root 0, tip 1). Distances are turned into the
  // picture's own pixels, so every line is the width it should be on the screen
  const WING_F = `uniform vec3 uLit, uShade, uDeep, uInk, uLine, uL; uniform float uPx; varying vec2 vP; varying vec3 vN, vV; varying vec4 vI; varying float vA, vE, vK;
    float px(float f) { return f / max(length(vec2(dFdx(f), dFdy(f))), 1e-5); }
    void main() {
      float x = vP.x, y = vP.y, kind = vI.x, seed = vI.y, deep = vI.z, cut = vI.w;
      // the shaft bows a little towards the back; the front vane narrow, the back one wide; a quill at the root, a round tip
      float xs = -0.12 + 0.05 * y * y, root = smoothstep(0.0, kind > 0.5 ? 0.05 : 0.1, y), tip = sqrt(max(0.0, 1.0 - pow(max(0.0, (y - (kind > 0.5 ? 0.45 : 0.7)) / (kind > 0.5 ? 0.55 : 0.3)), 2.0)));
      float scale = kind > 0.5 ? 0.42 + 0.58 * smoothstep(0.0, 0.62, y) : 1.0;      // a covert: a round-ended scale, narrow at its root
      float back = (kind > 0.5 ? 0.46 - xs : 0.5 - xs * 0.2) * root * tip * scale, front = (kind > 0.5 ? 0.46 + xs : 0.26) * scale * root * tip * (1.0 - 0.4 * cut * smoothstep(0.5, 0.66, y));
      // a few splits running out along the barbs, towards the tip: two or three, a different place on each feather
      float sl = 1.6 * vA, s = abs(x - xs), q = 1.0, k0 = fract(seed * 7.13);
      for (int i = 0; i < 3; i++) { float at = 0.38 + 0.2 * float(i) + 0.1 * k0 - 0.07 * float(i) * fract(seed * 3.7); if (kind > 0.5 && i > 0) break; q = min(q, abs(y - at - (x - xs) * sl)); }
      float notch = kind > 0.5 ? 0.0 : 0.07 * max(0.0, 1.0 - q / 0.035) * smoothstep(0.04, 0.16, x - xs);
      float fb = px(back - (x - xs) - notch), ff = px(front - (xs - x));      // (each half measured for itself: across the shaft the two do not meet, and a line there came out dotted)
      float d = x > xs ? fb : ff, a = clamp(d + 0.5, 0.0, 1.0); if (a < 0.01) discard; if (vK > 0.5) { gl_FragColor = vec4(uInk, a);
        #include <colorspace_fragment>
        return; }
      // light from above: white where it falls, sky blue where it does not, running softly from one to the other; bluer towards the root, where the row above shades it
      vec3 n = normalize(vN); if (dot(n, vV) < 0.0) n = -n; float lit = smoothstep(-0.7, 0.25, dot(n, uL)); vec3 hi = mix(uShade, uLit, lit), lo = mix(uDeep, uShade, lit);
      vec3 c = mix(hi, lo, (1.0 - smoothstep(deep * 0.9, deep * 0.9 + 0.36, y)) * (kind > 1.5 ? 0.25 : 0.85)); if (kind < 0.5) c = mix(c, lo, 0.3 * (1.0 - smoothstep(xs - 0.1, xs + 0.02, x)));
      // its shaft and its splits, only where it is big enough on the screen to show them; a soft blue line round its free end, a whole pixel or more, fading out
      // where it goes in under the row above
      float big = smoothstep(14.0, 30.0, 1.0 / max(length(vec2(dFdx(x), dFdy(x))), 1e-5)) * smoothstep(0.2, 0.4, vE);
      float sh = kind > 0.5 ? 0.0 : (1.0 - clamp(abs(px(x - xs)) - 0.5 * uPx + 0.5, 0.0, 1.0)) * (1.0 - smoothstep(0.7, 0.93, y)) * big, split = kind > 0.5 ? 0.0 : (1.0 - clamp(abs(px(q)) - 0.5 * uPx + 0.5, 0.0, 1.0)) * step(xs, x) * smoothstep(0.35, 0.75, (x - xs) / max(back, 1e-3)) * big;
      c = mix(c, uLine, max(sh * 0.4, split * 0.5));
      float ink = 1.0 - clamp(d - 1.15 * uPx + 0.5, 0.0, 1.0), free = smoothstep(kind > 0.5 ? 0.35 : 0.4, kind > 0.5 ? 0.75 : 0.72, y); c = mix(c, uLine, ink * (kind > 1.5 ? 0.45 * free : kind > 0.5 ? 0.8 * free : 0.35 + 0.65 * free));
      gl_FragColor = vec4(c, a);
      #include <colorspace_fragment>
    }`;
  function makeWings() {
    const g = new THREE.PlaneGeometry(1, 1, 1, 8).translate(0, 0.5, 0), info = new Float32Array(COUNT * 4), asp = new Float32Array(COUNT), lay = new Float32Array(COUNT);
    for (const [n, a, k] of [['aInfo', info, 4], ['aAsp', asp, 1], ['aInk', lay, 1]]) { const t = new THREE.InstancedBufferAttribute(a, k); t.setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, t); }
    const bend = new THREE.InstancedBufferAttribute(new Float32Array(COUNT), 1); bend.setUsage(THREE.DynamicDrawUsage); g.setAttribute('aBend', bend);
    const C = (h) => new THREE.Color(h), L = new THREE.Vector3(0.3, 1, 0.35).normalize();
    const mt = new THREE.ShaderMaterial({ vertexShader: WING_V, fragmentShader: WING_F, side: THREE.DoubleSide, forceSinglePass: true, transparent: true, depthWrite: false,
      uniforms: { uLit: { value: C(TONE.lit) }, uShade: { value: C(TONE.shade) }, uDeep: { value: C(TONE.deep) }, uInk: { value: C(TONE.ink) }, uLine: { value: C(TONE.line) }, uDot: { value: 0.001 }, uL: { value: L }, uPx: { value: renderer && renderer.getPixelRatio ? renderer.getPixelRatio() : 1 } } });
    const m = new THREE.InstancedMesh(g, mt, COUNT); m.frustumCulled = false; m.renderOrder = 5; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); scene.add(m); return m;
  }
  // ---- one wingbeat, from the papers above. ph: 0 the top of the stroke, D where the downstroke ends. Each gives -1..1 or 0..1
  const ease = (x) => 0.5 - 0.5 * Math.cos(Math.PI * mid(x)), cyc = (x) => x - Math.floor(x);
  // between two moments of the beat (a to b, going round), from u0 to u1
  const between = (ph, a, b, u0, u1) => { const L = cyc(b - a) || 1, k = cyc(ph - a) / L; return k <= 1 ? mix(u0, u1, ease(k)) : null; };
  const beat = {
    arm: (ph, D) => { ph = cyc(ph); const U = 1 - D; return ph < D * 0.92 ? 1 - 2 * ease(ph / (D * 0.92)) : ph < D ? -1 : ph < D + 0.68 * U ? -1 + 2 * ease((ph - D) / (0.68 * U)) : 1; },      // the upper arm: 1 up, -1 down
    elbow: (ph, D) => { const U = 1 - D, hi = 0.46 * D, lo = D + 0.45 * U - 0.04 * D; let v = between(ph, lo, hi + 1, 0, 1); return v != null ? v : between(ph, hi, lo, 1, 0); },     // 1 open
    wrist: (ph, D) => { const U = 1 - D, a = 0.6 * D, b = D + 0.12 * U, c = D + 0.62 * U; ph = cyc(ph); if (ph >= a && ph < b) return 1; let v = between(ph, b, c, 1, 0); return v != null ? v : between(ph, c, a + 1, 0, 1); },
    turn: (ph, D) => { const U = 1 - D, a = 0.29 * D, b = D + 0.4 * U; let v = between(ph, a, b, 1, -1); return v != null ? v : between(ph, b, a + 1, -1, 1); },      // 1 leading edge down
  };
  const UP = V(), X = V(), Y = V(), Z = V(), S0 = V(), A1 = V(), A2 = V(), J = [V(), V(), V(), V()], AX = V(), BB = [V(), V(), V()], NN = [V(), V(), V()], PP = [V(), V(), V()], F = V(), N2 = V(), U2 = V(), T0 = V(), T1 = V(), Q1 = new THREE.Quaternion();
  // in her own space, as for her left wing: x out, y up, z forward; to the world, either side (the right wing is its mirror)
  const toW = (out, l, sd) => out.set(0, 0, 0).addScaledVector(X, sd * l.x).addScaledVector(Y, l.y).addScaledVector(Z, l.z);
  const turnAbout = (v, ax, a) => v.applyQuaternion(Q1.setFromAxisAngle(ax, a));
  // the pose of a wing this moment: K holds the beat (its phase, size, lean, how much it bends in the upstroke) and how far it is folded
  const CV = V(), CP = V(), CQ = V();
  function wingPose(K, sd, bank, face, dt) {
    const D = K.D, ph = K.ph, half = K.amp / 2, fold = mid(K.fold), lean = K.beta * RAD;
    AX.set(0, Math.sin(lean), Math.cos(lean));                                     // the axis it beats about: forward, tipped up by the lean (so the stroke sweeps down and forward)
    const th = (lag) => (K.mid + bank * sd + half * beat.arm(ph - lag, D)) * (1 - fold) + -8 * fold;
    const el = beat.elbow(ph, D), wr = beat.wrist(ph - 0.02, D), tw = beat.turn(ph, D);
    const elb = mix(mix(mix(OPEN_J.elb, 40, K.flex), OPEN_J.elb, el), SHUT_J.elb, fold), wri = mix(mix(mix(OPEN_J.wri, 60, K.flex), OPEN_J.wri, wr), SHUT_J.wri, fold);
    const hum = mix(OPEN_J.hum - 8 * K.flex * (1 - el), SHUT_J.hum, fold), A = [hum, hum + (180 - elb), hum + (180 - elb) - (180 - wri)], TH = [th(0), th(0.03), th(0.06)];
    for (let i = 0; i < 3; i++) {
      const b = BB[i].set(1, 0, 0).multiplyScalar(Math.cos(A[i] * RAD)).addScaledVector(AX, Math.sin(A[i] * RAD)), n = NN[i].set(1, 0, 0).cross(AX);      // n: the wing's underside, x out and AX in its plane
      turnAbout(b, AX, TH[i] * RAD); turnAbout(n, AX, TH[i] * RAD); b.normalize();
      const top = Math.max(0, 1 - (Math.min(cyc(ph), 1 - cyc(ph)) / 0.16) ** 2);      // near the top of the stroke the hand turns over, its back to the back (tip reversal: Crandell & Tobalske), never edge-on to her own camera
      const pr = (K.pron + (i === 0 ? 18 : i === 1 ? 22 : 26) * tw * (1 - fold) - (i === 0 ? 14 : i === 1 ? 26 : 38) * top * (1 - fold)) * RAD; turnAbout(n, b, pr); PP[i].crossVectors(n, b).normalize();      // its leading edge down (pronation) or up
    }
    if (K.sweep) { UP.set(0, 1, 0); const sw = K.sweep * RAD; for (let i = 0; i < 3; i++) { turnAbout(BB[i], UP, sw); turnAbout(NN[i], UP, sw); turnAbout(PP[i], UP, sw); } turnAbout(AX, UP, sw); }      // swept back (aiming down)
    // never edge on (as an animator turns a wing a little to the camera): seen too thin, each part of it turns about its own bone until some of its face shows
    CP.copy(camera.position).sub(S0); CV.set(sd * CP.dot(X), CP.dot(Y), CP.dot(Z)).normalize();
    for (let i = 0; i < 3; i++) {
      CP.copy(CV).addScaledVector(BB[i], -CV.dot(BB[i])); const l = CP.length(); let want = 0;
      if (l > 0.2) { CP.divideScalar(l); CQ.crossVectors(BB[i], CP); let f = Math.atan2(-NN[i].dot(CQ), -NN[i].dot(CP)); const side = Math.abs(f) > 1.95 ? Math.PI * Math.sign(f) : 0, g = f - side, m = 1.02; want = mid(g - m * Math.tanh(g / m), -0.9, 0.9) * soft(0.2, 0.5, l) * (1 - fold); }      // f: from its back square to the camera
      face[i] += (want - face[i]) * (1 - Math.exp(-(dt || 0) * 16)); turnAbout(NN[i], BB[i], -face[i]); turnAbout(PP[i], BB[i], -face[i]);
    }
    return { TH, thTip: th(0.1), elb, wri, fold, f1: mid((OPEN_J.elb - elb) / (OPEN_J.elb - SHUT_J.elb)), f2: mid((OPEN_J.wri - wri) / (OPEN_J.wri - SHUT_J.wri)), up: Math.max(0, -tw) * (1 - fold) };
  }
  const KEY = new Float32Array(LIST.length), SEE = [1, 1, 1], ORDERS = {};      // (the order of its feathers for each way its three parts can face: worked out once)
  const orderOf = (sig) => ORDERS[sig] || (ORDERS[sig] = (LIST.forEach((o, i) => { KEY[i] = o.z * SEE[o.bone]; }), LIST.map((o, i) => i).sort((x, y) => KEY[x] - KEY[y])));
  function layWings(p, a, K, bank, dt) {
    const L = a.bones || (a.bones = [p.body.getObjectByName('uarm_L'), p.body.getObjectByName('uarm_R'), p.body.getObjectByName('chest')]); if (L.some((b) => !b)) return;
    for (const b of L) b.updateWorldMatrix(true, false); L[0].getWorldPosition(A1); L[1].getWorldPosition(A2); L[2].getWorldQuaternion(q); X.copy(A1).sub(A2).normalize(); Y.set(0, 1, 0).applyQuaternion(q); Y.addScaledVector(X, -Y.dot(X)).normalize(); Z.crossVectors(X, Y); S0.copy(A1).add(A2).multiplyScalar(0.5);
    const h = p.size * K.scale * SIZE, half = A1.distanceTo(A2) * 0.5, G = a.wings.geometry.attributes, bend = G.aBend; let at = 0, told = false;
    a.wings.material.uniforms.uDot.value = (2 * Math.tan(((camera.fov || 50) * RAD) / 2)) / Math.max(1, renderer ? renderer.domElement.height : innerHeight);
    const far = (sd) => { v.copy(S0).addScaledVector(X, sd * h * 0.4); return v.distanceToSquared(camera.position); }, sides = far(1) > far(-1) ? [1, -1] : [-1, 1], one = LIST.length;
    for (const sd of sides) {
      const W = wingPose(K, sd, bank, (a.face || (a.face = { 1: [0, 0, 0], '-1': [0, 0, 0] }))[sd], dt), D = K.D, load = mid(((K.amp / 2) * (beat.arm(K.ph - 0.06, D) - beat.arm(K.ph - 0.08, D))) / 0.02 / K.per / 900, -1, 1) * (1 - W.fold);      // how fast the hand goes, the load on it
      J[0].copy(S0).addScaledVector(X, sd * half * 0.42).addScaledVector(Z, -0.075 * p.size).addScaledVector(Y, -0.005 * p.size);
      for (let i = 0; i < 3; i++) J[i + 1].copy(J[i]).add(toW(T0, BB[i], sd).multiplyScalar(BONE[i] * h));
      // which face of it is in view decides what lies over what: the rows on that face last, over the flight feathers, and those over the rows behind
      for (let i = 0; i < 3; i++) { v.copy(camera.position).sub(J[i]); SEE[i] = toW(T1, NN[i], sd).dot(v) < 0 ? -1 : 1; } const sig = (SEE[0] > 0 ? 1 : 0) + (SEE[1] > 0 ? 2 : 0) + (SEE[2] > 0 ? 4 : 0), ORDER = orderOf(sig), was = a.wings.userData.sig || (a.wings.userData.sig = [-1, -1]), slot = at ? 1 : 0, anew = was[slot] !== sig; was[slot] = sig; if (anew) told = true;
      for (let k = 0; k < one; k++, at++) {
        const o = LIST[ORDER[k]], b = o.bone, fb = b === 2 ? W.f2 : W.f1, hand = b === 2 && o.kind === 0;
        // in the upstroke the primaries part and twist; the hand's feathers come after it (the tip last)
        const ang = mix(o.open * (hand ? 1 + 0.08 * W.up : 1), o.shut, fb) * RAD;
        F.copy(BB[b]).multiplyScalar(Math.cos(ang)).addScaledVector(PP[b], Math.sin(ang)); if (hand) turnAbout(F, AX, (W.thTip - W.TH[2]) * RAD * o.f); F.normalize();
        N2.copy(NN[b]); if (hand) turnAbout(N2, F, -0.24 * W.up * o.f); N2.addScaledVector(F, -N2.dot(F)).normalize(); U2.crossVectors(F, N2);
        toW(T0, F, sd); toW(T1, N2, sd); toW(v, U2, sd);
        u.lerpVectors(J[b], J[b + 1], o.f).addScaledVector(T1, o.z * h * 2).addScaledVector(T0, -(o.jut || 0) * h); const l = o.l * h * K.grow, ww = o.w * h * 2 * K.grow;
        M.set(v.x * ww, T0.x * l, T1.x * l, u.x, v.y * ww, T0.y * l, T1.y * l, u.y, v.z * ww, T0.z * l, T1.z * l, u.z, 0, 0, 0, 1); const me = at + one; bend.array[at] = bend.array[me] = 0.03 + 0.13 * load * o.load; M.toArray(a.wings.instanceMatrix.array, at * 16); M.toArray(a.wings.instanceMatrix.array, me * 16); if (anew) for (const n of [at, me]) { G.aInfo.setXYZW(n, o.kind, o.seed, o.deep, o.cut); G.aAsp.setX(n, o.w / o.l); G.aInk.setX(n, n === at ? 1 : 0); }
      }
      at += one;
    }
    a.wings.instanceMatrix.needsUpdate = true; bend.needsUpdate = true; if (told) for (const n of ['aInfo', 'aAsp', 'aInk']) G[n].needsUpdate = true;
  }
  // what the wings do, moment by moment (seconds from the button: WINGS, and static/draft-game.js FLY: off the ground at 0.36, up 1.2 s, down at 8.36 for 1.2 s)
  //   take-off: four big quick beats, each a little smaller and slower (Berg & Biewener); hovering: steady deep beats, the hand bent on the way up;
  //   going along: a little quicker to settle into, shallower, the stroke more up and down; landing: a glide down, two braking beats leaning forward, and a
  //   flare (wings high and forward, primaries spread) as her feet come down; then they fold away.
  const HOVER = { per: 1 / 2.3, amp: 92, mid: 9, beta: 30, D: 0.46, flex: 0.42, pron: 0, bob: 0.02 }, ALONG = { per: 1 / 2.1, amp: 78, mid: 10, beta: 18, D: 0.5, flex: 0.4, pron: 0, bob: 0.012 };
  // aiming down (her camera looking down on her): the wings sweep back and beat small behind her, out of where she aims (as a falcon's in a stoop)
  const LOWER = { amp: 34, mid: -4, beta: 14, flex: 0.3, pron: 0 };
  function plan(s, t, jump, going) {
    if (s.shut) return { per: 0.5, amp: 0, mid: 0, beta: 50, D: 0.5, flex: 0, pron: 0, bob: 0 };
    if (t < WINGS.off) return { per: 1 / 2.6, amp: 118, mid: 14, beta: 26, D: 0.44, flex: 0.45, pron: 0, bob: 0 };
    if (t > WINGS.land && jump) { const k = (t - WINGS.land) / 1.2; return k < 0.28 ? { per: 0.45, amp: 0, mid: 14, beta: 30, D: 0.46, flex: 0.1, pron: -6, bob: 0 } : k < 0.72 ? { per: 1 / 2.3, amp: 100, mid: 20, beta: 44, D: 0.46, flex: 0.4, pron: 0, bob: 0.02 } : { per: 0.45, amp: 0, mid: 40, beta: 44, D: 0.46, flex: 0.15, pron: 16, bob: 0 }; }
    if (t < WINGS.off + 1.4) { const n = Math.max(0, Math.floor(s.K.ph)); return { per: 1 / Math.max(2.3, 2.6 * 0.95 ** n), amp: Math.max(96, 118 * 0.93 ** n), mid: 14, beta: 26, D: 0.44, flex: 0.45, pron: 0, bob: 0.035 }; }
    const o = {}; for (const k in HOVER) o[k] = mix(HOVER[k], ALONG[k], going); return o;
  }
  function stepWings(p, a, dt) {
    const s = a.sky; if (!s) return; s.t += dt; const e = p.e, t = s.t, jump = e.move === 'jump'; p.sky = jump || t < 1.2 ? s : null;
    if (t > 1.2 && !jump) s.down = (s.down || 0) + dt; else s.down = 0; if (s.down > 0.08 && !s.shut) { s.shut = t; puffs(e.x, feet(p) - drop(e.x, e.y) + 0.4, e.y, 9, 2.2, 1.2); hoop(e.x, feet(p) - drop(e.x, e.y) + 0.08, e.y, 0.5, 2.6, 0.4); }
    // how she goes: what the stick does, smoothed
    const vx = s.x == null ? 0 : (e.x - s.x) / Math.max(dt, 1e-3), vz = s.y == null ? 0 : (e.y - s.y) / Math.max(dt, 1e-3), kk = 1 - Math.exp(-dt * 5); s.x = e.x; s.y = e.y; s.sp = mix(s.sp || 0, mid(Math.hypot(vx, vz), 0, 12), kk); { const d = s.face == null ? 0 : Math.atan2(Math.sin(e.face - s.face), Math.cos(e.face - s.face)); s.face = e.face; s.bank = mix(s.bank || 0, mid((d / Math.max(dt, 1e-3)) * 7, -16, 16), 1 - Math.exp(-dt * 4)); }
    const going = mid((s.sp - 0.6) / 2.5), K = s.K || (s.K = { fold: 1, ph: 0, per: 1 / 2.6, amp: 118, mid: 14, beta: 26, D: 0.44, flex: 1, pron: 0, bob: 0, grow: 1, scale: 1 });
    const T = plan(s, t, jump, going), ek = 1 - Math.exp(-dt * (t < WINGS.off + 0.2 ? 30 : 6));
    camera.getWorldDirection(w); const near = camera.position.distanceTo(p.body.getWorldPosition(u)) < 9, low = near && jump && !s.shut && t > WINGS.off ? soft(0.55, 0.8, -w.y) : 0;
    if (low > 0) for (const n in LOWER) T[n] = mix(T[n], LOWER[n], low);
    for (const n in T) K[n] += (T[n] - K[n]) * ek; K.sweep = (K.sweep || 0) + (64 * low - (K.sweep || 0)) * (1 - Math.exp(-dt * 8));
    // folded up, it opens and rises to the top of a stroke just as she leaves the ground; then it beats; down again, it folds
    if (t < WINGS.off) { K.ph = -0.12 + 0.12 * soft(WINGS.out, WINGS.off, t); K.fold = 1 - soft(WINGS.out, WINGS.off - 0.02, t); } else if (s.shut) K.fold = soft(0, 0.3, t - s.shut); else { K.fold += (0 - K.fold) * ek; K.ph += dt / K.per; }
    K.grow = s.shut ? 1 : mix(0.6, 1, soft(WINGS.out, WINGS.out + 0.2, t)); K.scale = (t < WINGS.out ? 0.001 : mix(0.3, 1, soft(WINGS.out - 0.02, WINGS.out + 0.14, t))) * (s.shut ? 1 - soft(0.05, 0.36, t - s.shut) : 1) * (1 - 0.12 * mid(K.sweep / 64));      // folding, they also shrink away: never a heap of half-folded feathers
    if (s.shut && t - s.shut > 0.38) { const g = feet(p) - drop(e.x, e.y); puffs(e.x, g + p.size * 0.6, e.y, 10, 1.4, 1.1); dropWings(p, a); return; }
    // her body rises with each downstroke and sinks in the upstroke (lowest in the middle of the downstroke, as a weight on a spring)
    p.bob = (jump && !s.shut ? -K.bob * p.size * (K.amp / 100) * Math.cos(TAU * (K.ph - K.D / 2)) : 0) * (1 - mid(K.fold));
    p.wingBeat = { ph: K.ph, D: K.D, amp: (K.amp / 100) * (1 - mid(K.fold)) * (s.shut ? 0 : 1) };      // for her hair (static/draft-yuna.js): the air of each downstroke
    if (!a.wings) a.wings = makeWings(); layWings(p, a, K, (s.bank || 0) * (s.shut ? 0 : 1), dt);
    const g = feet(p) - drop(e.x, e.y), was = t - dt;
    if (t >= WINGS.out && was < WINGS.out) { puffs(e.x, g + p.size * 0.65, e.y, 10, 2.6, 1.6); bit(GLOW, e.x, g + p.size * 0.65, e.y, 0, 0, 0, 0.3, 0.5, { to: 2 }); }
    if (t >= WINGS.off && was < WINGS.off) { hoop(e.x, g + 0.08, e.y, 0.6, 4.2, 0.5); hoop(e.x, g + 0.25, e.y, 0.3, 2.6, 0.4); puffs(e.x, g + 0.2, e.y, 10, 3.4, 0.9); for (let n = 0; n < 10; n++) { const A = (n / 10) * TAU; bit(GUST, e.x + Math.cos(A) * 0.5, g + 0.15, e.y + Math.sin(A) * 0.5, Math.cos(A) * 3.2, 0.5, Math.sin(A) * 3.2, 0.5, 0.35, { to: 0.8, drag: 3, rot: rnd(0, 6) }); } }
    // a whoosh at the bottom of every big downstroke; now and then a feather comes loose
    if (!s.shut) { const n = Math.floor(K.ph + 1 - K.D); if (s.n !== n) { s.n = n; if (t > WINGS.off && K.amp > 40) onNoise('swing_heavy_1', e.x, e.y, 0.2); }
      if (Math.random() < dt * (t < 2 ? 6 : 1.4 + s.sp * 0.3)) bit(FEATHER, e.x + rnd(-0.6, 0.6), g + p.size * rnd(0.4, 0.8), e.y + rnd(-0.6, 0.6), -vx * 0.12, rnd(-0.6, -0.2), -vz * 0.12, rnd(1.4, 2.4), rnd(0.12, 0.2), { spin: rnd(-1.5, 1.5), hold: 0.6, sway: 0.8 }); }
  }
  function dropWings(p, a) { if (a.wings) { scene.remove(a.wings); a.wings.geometry.dispose(); a.wings.material.dispose(); a.wings.dispose(); a.wings = null; } a.sky = null; p.sky = null; p.bob = 0; p.wingBeat = null; }
  // ------------------------------------------------------------------ every picture
  function update(p, dt) {
    if (p.c.id !== WHO || !p.body || !p.acts || !p.acts.attack_shear1) return; const a = of(p); dt = Math.min(dt, 0.08);
    if (!shown) { shown = true; const g = scissors(), t = trail(), m = makeWings(); warm([g, t.m, m]); scene.remove(g, t.m, m); }
    if (a.h !== p.hit) { a.h = p.hit; a.was = -1; a.done = false; } const mv = p.hit ? p.hit.mv : '', t = p.hit ? p.hit.t : -1;
    stepShears(p, a);
    if (mv === 'attack_power') {
      if (t > 0.25 && t < ZONE.at) for (const sf of SF) if (Math.random() < dt * 34 && palm(p, sf, v)) bit([STAR, GLOW, FEATHER][Math.floor(rnd(0, 2.6))], v.x + rnd(-0.1, 0.1), v.y + rnd(-0.1, 0.1), v.z + rnd(-0.1, 0.1), rnd(-0.3, 0.3), rnd(0, 0.8), rnd(-0.3, 0.3), rnd(0.5, 0.9), rnd(0.09, 0.17), { spin: rnd(-4, 4) });
      if (t >= ZONE.at && !a.done) { a.done = true; sanctuary(p); }
    }
    if (mv === 'attack_wings' && !a.done) { a.done = true; dropWings(p, a); a.sky = { t }; }
    stepWings(p, a, dt);
    const mine = fields.some((f) => f.by === p && f.t < ZONE.secs); p.glory = mine || (a.sky && !a.sky.shut) || (mv === 'attack_power' && t > 0.15) ? 1 : 0; stepHalo(p, a, !!p.glory, dt); a.was = t;
  }
  function step(dt) { stepFlying(dt); stepFields(dt); stepShields(dt); stepBits(dt); }
  function put(p) { const a = state.get(p); if (!a) return; if (a.hold) for (const g of a.hold) scene.remove(g); dropWings(p, a); if (a.ring) scene.remove(a.ring); state.delete(p); }
  return { update, step, put, wings: () => [...state.values()].map((a) => a.wings).filter(Boolean), count: () => ({ flying: flying.length, fields: fields.length, bits: bits.length, shields: shields.size }) };
}
