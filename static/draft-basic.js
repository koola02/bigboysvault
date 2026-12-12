// Basic attacks (release 137, the owner: "a basic attack that they can spam without cooldown ... located in the big button. will be
// replaced by super attack if super attack is active"). Kaede's gun hangs on her back and comes into her hand to shoot; Sora (felis)
// throws a blob of dark matter (release 169); the Reaper's bag flies out on its shadow and cuts round her. The samurai's is his own sword
// (static/draft-body.js, draft-swords.js). The 25 weapons are put by in GPTcode/art/weapons_saved_r136.
const DIR = '/static/draft-basic/', V = 1;
const GUN = {"fingers":{"fi1_R":[-0.3804,0.082,-0.5633,0.7289],"fi2_R":[0.3312,-0.1608,0.7588,-0.5373],"fm1_R":[-0.4477,0.0245,-0.5789,0.6811],"fm2_R":[0.4547,-0.033,0.7541,-0.4728],"fr1_R":[-0.4962,-0.0021,-0.6047,0.623],"fr2_R":[0.5218,0.0842,0.7449,-0.4072],"fp1_R":[0.5517,0.0354,0.6125,-0.5649],"fp2_R":[0.6053,0.2244,0.6876,-0.3323],"ft1_R":[-0.3622,0.3525,-0.2441,0.8276],"ft2_R":[0.622,-0.0297,0.2916,0.7261]},"seat":[-0.76546,-0.81312,-0.04516,0.0,0.47613,-0.49713,0.88051,0.0,-0.66068,0.58381,0.68688,0.0,-0.45049,0.02558,-0.00809,1.0]};
// where the gun hangs on Kaede's back: right, up, forward (the model's own), how it is turned, its size
const BACK = { at: [-0.19, 0.55, -0.167], lean: -1.222, size: 0.95 };
// how long each keeps its character busy (seconds): the next can begin then. And when something flies off, in the move's own seconds
export const MOVES = { attack_aim: { busy: 0.32, again: 0.2, fire: 0.45 }, attack_throw1: { busy: 0.45, take: 0.12, fire: 0.315 }, attack_throw2: { busy: 0.45, take: 0.12, fire: 0.315 }, attack_swing1: { busy: 0.62, hits: [0.2, 0.38] }, attack_swing2: { busy: 0.62, hits: [0.2, 0.42] }, attack_palm: { busy: 0.9 }, attack_laser: { busy: 5.8 }, attack_pounce: { busy: 1.2 }, attack_scratch: { busy: 1.05 }, attack_reap1: { busy: 0.5 }, attack_reap2: { busy: 0.5 } };
// (release 159) where Kurohime's knife sits in her fist: the scythe's seat (static/draft-skill.js GRIP), the blade along x, its edge down
const KNIFE = { seat: [0.09362,-0.29351,0.93403,0.0,0.48493,0.82902,0.2119,0.0,-0.85053,0.44036,0.22363,0.0,-0.41442,0.05982,0.02983,1.0] };
// how far round her the Reaper's bag cuts (the samurai's sword: 1.07)
export const ROUND = 1.4;      // (release 140, the owner: "Tone down the animation on reapers basic attack and range")

export function createBasic({ THREE, scene, model, aim, clearTo, drop, land, near, bag, round = () => ROUND, onShot, onSwing, onPop, warm, whom = () => null }) {
  const v = new THREE.Vector3(), w = new THREE.Vector3(), u = new THREE.Vector3(), M = new THREE.Matrix4(), q = new THREE.Quaternion(), flats = new Map(), held = new Map(), streaks = [], bits = [], cuts = [];
  const mid = (x) => Math.min(1, Math.max(0, x)), soft = (a, b, x) => { x = mid((x - a) / (b - a)); return x * x * (3 - 2 * x); }, rnd = (a, b) => a + Math.random() * (b - a);
  // painted, like the people: its picture, or its own colours, and no light on it
  function paint(s) { s.traverse((o) => { if (!o.isMesh) return; const m = o.material, key = m.uuid + (o.geometry.attributes.color ? 'c' : ''); if (!flats.has(key)) { const t = m.emissiveMap, fx = /^FX/.test(m.name); flats.set(key, new THREE.MeshBasicMaterial({ map: t || null, color: t || fx ? 0xffffff : m.emissive, vertexColors: !!o.geometry.attributes.color, side: fx ? THREE.DoubleSide : THREE.FrontSide })); } o.material = flats.get(key); o.frustumCulled = false; if (/_fx_trail/.test(o.name)) o.visible = false; }); return s; }
  // the bone of this name, and where it stood when the model was made
  function boneOf(p, name) { let r = null; p.body.traverse((o) => { if (!r && o.isSkinnedMesh) { const i = o.skeleton.bones.findIndex((b) => b.name === name); if (i >= 0) r = [o.skeleton.bones[i], o.skeleton.boneInverses[i]]; } }); return r; }
  const fixed = (bone, matrix, what) => { const g = new THREE.Group(); g.add(what); g.matrixAutoUpdate = false; g.matrix.copy(matrix); g.matrixWorldNeedsUpdate = true; bone.add(g); return g; };
  // ------------------------------------------------------------------ bits of light and shadow
  const dot = (draw) => { const c = document.createElement('canvas'); c.width = c.height = 64; draw(c.getContext('2d')); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; };
  const spark = dot((x) => { const g = x.createRadialGradient(32, 32, 0, 32, 32, 30); g.addColorStop(0, '#fff'); g.addColorStop(0.35, 'rgba(255,190,205,.95)'); g.addColorStop(1, 'rgba(255,60,90,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); });
  const wisp = dot((x) => { const g = x.createRadialGradient(32, 32, 2, 32, 32, 30); g.addColorStop(0, 'rgba(18,4,34,.95)'); g.addColorStop(0.55, 'rgba(52,14,92,.6)'); g.addColorStop(1, 'rgba(110,40,190,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); });
  function bit(t, x, y, z, vx, vy, vz, T, size, pull = 0) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false })); s.renderOrder = 11; s.position.set(x, y, z); s.scale.setScalar(size); scene.add(s); bits.push({ s, v: [vx, vy, vz], t: 0, T, size, pull }); }
  function stepBits(dt) { for (let i = bits.length - 1; i >= 0; i--) { const b = bits[i], k = (b.t += dt) / b.T; if (k >= 1) { scene.remove(b.s); b.s.material.dispose(); bits.splice(i, 1); continue; } b.v[1] -= b.pull * dt; b.s.position.x += b.v[0] * dt; b.s.position.y += b.v[1] * dt; b.s.position.z += b.v[2] * dt; b.s.scale.setScalar(b.to ? b.size + (b.to - b.size) * (1 - (1 - k) ** 2) : b.size * (0.5 + 0.5 * mid(k * 8)) * (1 - 0.4 * k)); b.s.material.opacity = 1 - k * k; } }
  // ------------------------------------------------------------------ Kaede: the gun
  let gunFile = null;
  async function takeGun(p) {
    const a = { g: null, back: null, k: 0, was: -1, mine: [] }; held.set(p, a);
    try {
      const { scene: s, clips } = await model(`${DIR}gun.glb?v=${V}`), { scene: s2 } = await model(`${DIR}gun.glb?v=${V}`); if (held.get(p) !== a) return;
      const hand = boneOf(p, 'hand_R'), chest = boneOf(p, 'chest'); if (!hand || !chest) return; paint(s); paint(s2); s2.traverse((o) => { if (/_fx_/.test(o.name)) o.visible = false; });
      s.traverse((o) => { if (/_fx_/.test(o.name)) o.visible = false; }); a.seat = new THREE.Matrix4().multiplyMatrices(hand[1], new THREE.Matrix4().fromArray(GUN.seat)); a.g = fixed(hand[0], a.seat, s); a.long = 0.371; a.s = s;
      const k = BACK.size * 1.1176; a.hung = new THREE.Matrix4().copy(chest[1]).multiply(M.makeTranslation(...BACK.at)).multiply(new THREE.Matrix4().makeRotationZ(BACK.lean)).multiply(new THREE.Matrix4().makeScale(k, k, k)); a.back = fixed(chest[0], a.hung, s2);
      a.fingers = Object.entries(GUN.fingers).map(([n, r]) => [p.body.getObjectByName(n), new THREE.Quaternion(...r), new THREE.Quaternion()]).filter((x) => x[0]);
      const c = clips[0] && new THREE.AnimationClip('use', 2, clips[0].tracks.filter((t) => !/_move\./.test(t.name))); a.mix = new THREE.AnimationMixer(s); if (c) { a.act = a.mix.clipAction(c); a.act.setLoop(THREE.LoopOnce, 1); a.act.clampWhenFinished = true; a.act.play(); a.act.paused = true; a.mix.update(0); }
    } catch (err) { console.error(err); }
  }
  function putGun(p) { const a = held.get(p); if (!a) return; before(p); held.delete(p); for (const o of [a.g, a.back]) if (o && o.parent) o.parent.remove(o); if (a.mix) a.mix.stopAllAction(); }
  // (the owner: "like bigger bubbles but fast") a big bubble and little ones round it, off to the mark; a rock in the way pops them
  const bubble = dot((x) => { const g = x.createRadialGradient(32, 32, 8, 32, 32, 29); g.addColorStop(0, 'rgba(255,214,228,.16)'); g.addColorStop(0.62, 'rgba(255,150,186,.34)'); g.addColorStop(0.86, 'rgba(255,96,146,.82)'); g.addColorStop(0.96, 'rgba(226,44,92,.95)'); g.addColorStop(1, 'rgba(226,44,92,0)'); x.fillStyle = g; x.beginPath(); x.arc(32, 32, 29, 0, 7); x.fill(); x.lineCap = 'round'; x.strokeStyle = '#fff'; x.lineWidth = 5; x.beginPath(); x.arc(32, 32, 20, 3.5, 4.5); x.stroke(); x.fillStyle = '#fff'; x.beginPath(); x.arc(26, 13.5, 0, 0, 7); x.arc(41, 15, 2.6, 0, 7); x.fill(); x.strokeStyle = 'rgba(255,244,196,.8)'; x.lineWidth = 3; x.beginPath(); x.arc(32, 32, 21, 0.5, 1.25); x.stroke(); });
  const hoop = dot((x) => { x.strokeStyle = '#fff'; x.lineWidth = 5; x.beginPath(); x.arc(32, 32, 27, 0, 7); x.stroke(); x.strokeStyle = '#ff6c98'; x.lineWidth = 2.5; x.beginPath(); x.arc(32, 32, 29, 0, 7); x.stroke(); });
  const love = dot((x) => { const P = () => { x.beginPath(); x.moveTo(32, 54); x.bezierCurveTo(4, 34, 8, 10, 24, 11); x.bezierCurveTo(29, 11, 32, 16, 32, 19); x.bezierCurveTo(32, 16, 35, 11, 40, 11); x.bezierCurveTo(56, 10, 60, 34, 32, 54); }; x.strokeStyle = '#fff'; x.lineWidth = 7; x.lineJoin = 'round'; P(); x.stroke(); x.fillStyle = '#ef3f68'; P(); x.fill(); });
  const puffy = dot((x) => { const g = x.createRadialGradient(32, 32, 3, 32, 32, 30); g.addColorStop(0, 'rgba(255,252,246,.95)'); g.addColorStop(0.6, 'rgba(240,232,222,.7)'); g.addColorStop(1, 'rgba(226,214,204,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); });
  const ring = dot((x) => { x.strokeStyle = 'rgba(255,255,255,.9)'; x.lineWidth = 4; x.beginPath(); x.ellipse(32, 32, 28, 9, 0, 0, 7); x.stroke(); });
  // (release 168) a clean white star for the shot and the hit; the streak behind a bubble
  const star = dot((x) => { x.translate(32, 32); x.fillStyle = '#ff5f92'; const P = (r0, r1) => { x.beginPath(); for (let i = 0; i < 16; i++) { const a = (i * Math.PI) / 8, r = i % 2 ? r1 : i % 4 ? r0 * 0.62 : r0; x.lineTo(Math.cos(a) * r, Math.sin(a) * r); } x.closePath(); x.fill(); }; P(31, 9); x.fillStyle = '#fff'; P(25, 6.5); });
  const tailGeo = new THREE.CylinderGeometry(0.115, 0.012, 1, 10, 1, true), UP1 = new THREE.Vector3(0, 1, 0);
  const FLY = 30, BIG = 0.46, sprite = (t, order) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false })); s.renderOrder = order; scene.add(s); return s; };
  function grow(t, x, y, z, from, to, T) { const s = sprite(t, 12); s.position.set(x, y, z); s.scale.setScalar(from); bits.push({ s, v: [0, 0, 0], t: 0, T, size: from, pull: 0, to }); }
  function flash(p, a) {
    const tip = v.set(a.long, 0.106, 0).applyMatrix4(a.g.matrixWorld), d = w.copy(aim(p)), free = clearTo(tip, d), L = d.sub(tip).length() * free; d.normalize();
    const T = Math.max(0.06, L / FLY), side = new THREE.Vector3(-d.z, 0, d.x).normalize(), up = new THREE.Vector3().crossVectors(side, d), set = [{ s: sprite(bubble, 10), size: BIG, r: 0, a: 0, lag: 0 }];
    for (let n = 0; n < 5; n++) set.push({ s: sprite(bubble, 10), size: rnd(0.09, 0.17), r: rnd(0.12, 0.2), a: (n * Math.PI * 2) / 5 + rnd(-0.4, 0.4), lag: 0.1 + n * 0.09 });
    for (const b of set) { b.s.position.copy(tip); b.s.scale.setScalar(0.01); }
    const tail = new THREE.Mesh(tailGeo, new THREE.MeshBasicMaterial({ color: 0xff6f9f, transparent: true, opacity: 0.5, depthWrite: false })); tail.renderOrder = 9; tail.frustumCulled = false; tail.visible = false; tail.quaternion.setFromUnitVectors(UP1, d); scene.add(tail);
    streaks.push({ tail, set, p: tip.clone(), d: d.clone(), side, up, t: 0, L, T, turn: Math.random() < 0.5 ? 11 : -11 }); if (onShot && free >= 1) onShot(p, T, 1);
    const y = tip.y; grow(hoop, tip.x, y, tip.z, 0.08, 0.62, 0.15); grow(star, tip.x, y, tip.z, 0.75, 0.3, 0.09); bit(spark, tip.x, y, tip.z, 0, 0, 0, 0.09, 0.55); for (let n = 0; n < 5; n++) bit(bubble, tip.x, y, tip.z, d.x * rnd(0.6, 2) + rnd(-0.7, 0.7), rnd(-0.2, 0.9), d.z * rnd(0.6, 2) + rnd(-0.7, 0.7), rnd(0.25, 0.45), rnd(0.05, 0.09), -0.8);
  }
  function stepGun(p, dt) {
    let a = held.get(p); if (!a) { takeGun(p); return; } if (!a.g) return;
    const mv = p.hit ? p.hit.mv : '', sup = mv === 'attack_power', las = mv === 'attack_laser', t = sup || las || mv === 'attack_aim' ? p.hit.t : -1, on = las ? t >= 0.05 && t < 6.06 : sup ? t >= 0.23 && t < 1.93 : t >= 0.05 && t < 1.02, shot = las ? -9 : sup ? 1.3 : 0.45;
    a.k += ((on ? 1 : 0) - a.k) * (1 - Math.exp(-dt * 24)); const k = a.k < 0.02 ? 0 : a.k > 0.98 ? 1 : a.k;
    a.g.visible = k > 0.03; a.g.matrix.copy(a.seat); if (k < 1) a.g.matrix.scale(v.setScalar(Math.max(0.01, k))); a.g.matrixWorldNeedsUpdate = true; a.back.visible = k < 0.97; a.back.matrix.copy(a.hung); if (k > 0) a.back.matrix.scale(v.setScalar(Math.max(0.01, 1 - k))); a.back.matrixWorldNeedsUpdate = true;
    if (k > 0.2) for (const x of a.fingers) { x[2].copy(x[0].quaternion); a.mine.push(x); x[0].quaternion.slerp(x[1], Math.min(1, k * 1.3)); }
    if (a.act) { a.act.time = t >= shot - 0.33 && t <= shot + 0.27 ? Math.max(0, t - shot + 0.333) : 0; a.mix.update(0); }
    if (!sup && !las && t >= 0.45 && a.was >= 0 && a.was < 0.45) { a.g.updateWorldMatrix(true, false); flash(p, a); } a.was = t;
  }
  // ------------------------------------------------------------------ Sora: dark matter (release 169, the owner: "like Kaede's pink bubbles but a black blob with a dark matter look"):
  // it gathers in her hand out of nothing, flies to the mark, wobbling, a dark wake behind it, and falls in upon itself where it lands before it bursts
  const orb = new THREE.IcosahedronGeometry(1, 4), DARK = 25, WIDE = 0.3;
  const darkV = 'uniform float uT, uW; varying vec3 vN, vV, vP; void main() { vec3 n = normalize(position); float d = 0.5 * sin(n.x * 5.0 + uT * 7.0) * sin(n.y * 6.0 - uT * 5.3) + 0.5 * sin(n.z * 6.0 + uT * 6.1 + n.x * 3.0); vP = n; vec4 mv = modelViewMatrix * vec4(n * (1.0 + uW * d), 1.0); vN = normalMatrix * n; vV = -mv.xyz; gl_Position = projectionMatrix * mv; }';
  const darkF = 'uniform float uT, uO; varying vec3 vN, vV, vP; float h(vec3 p) { return fract(sin(dot(p, vec3(12.9, 78.2, 37.7))) * 43758.5); } void main() { float e = 1.0 - clamp(dot(normalize(vN), normalize(vV)), 0.0, 1.0); float sw = 0.5 + 0.5 * sin(vP.y * 7.0 + 3.0 * sin(vP.x * 5.0 + uT * 3.0) - uT * 8.0); vec3 c = mix(vec3(0.012, 0.004, 0.022), vec3(0.17, 0.03, 0.30), sw * sw * 0.6); vec3 k = vP * 9.0 + vec3(uT * 0.8, -uT * 1.3, 0.0), g = fract(k) - 0.5; float s = h(floor(k)); c += vec3(0.95, 0.75, 1.0) * step(0.86, s) * (1.0 - smoothstep(0.05, 0.22, length(g))) * (0.4 + 0.6 * sin(uT * 9.0 + s * 60.0)); c = mix(c, vec3(0.46, 0.05, 0.62), smoothstep(0.42, 0.7, e)); c = mix(c, vec3(0.92, 0.22, 0.48), smoothstep(0.68, 0.86, e)); c = mix(c, vec3(1.0, 0.80, 0.90), smoothstep(0.88, 0.99, e)); gl_FragColor = vec4(c, uO); }';
  const ink = (w = 0.12) => { const m = new THREE.Mesh(orb, new THREE.ShaderMaterial({ transparent: true, uniforms: { uT: { value: rnd(0, 9) }, uW: { value: w }, uO: { value: 1 } }, vertexShader: darkV, fragmentShader: darkF })); m.renderOrder = 10; m.frustumCulled = false; scene.add(m); return m; };
  const unink = (m) => { scene.remove(m); m.material.dispose(); };
  const halo = dot((x) => { const g = x.createRadialGradient(32, 32, 4, 32, 32, 31); g.addColorStop(0, 'rgba(30,4,52,.95)'); g.addColorStop(0.5, 'rgba(64,10,96,.62)'); g.addColorStop(0.78, 'rgba(168,30,96,.28)'); g.addColorStop(1, 'rgba(200,40,110,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); });
  const loop = dot((x) => { x.strokeStyle = 'rgba(20,2,34,.95)'; x.lineWidth = 6; x.beginPath(); x.arc(32, 32, 25, 0, 7); x.stroke(); x.strokeStyle = '#d4356f'; x.lineWidth = 2; x.beginPath(); x.arc(32, 32, 28.5, 0, 7); x.stroke(); });
  const blobs = [], bursts = []; let shown = false;
  // where in her hand it gathers: off the palm, between her fingers
  function palmOf(p, sf, out) { const b = p.hands || (p.hands = { _R: [p.body.getObjectByName('fm1_R'), p.body.getObjectByName('hand_R')], _L: [p.body.getObjectByName('fm1_L'), p.body.getObjectByName('hand_L')] }), [f, h] = b[sf]; if (!f || !h) return false; f.updateWorldMatrix(true, false); f.getWorldPosition(out); h.getWorldPosition(u); out.lerp(u, 0.25); return true; }
  function stepFelis(p, dt) {
    if (!shown) { shown = true; if (warm) { const m = ink(); warm([m]); unink(m); } }
    let a = held.get(p); if (!a) { a = { was: -1, ball: null }; held.set(p, a); } const mv = p.hit ? p.hit.mv : '', K = /^attack_throw/.test(mv) ? MOVES[mv] : null, t = K ? p.hit.t : -1, sf = mv === 'attack_throw2' ? '_L' : '_R';
    if (a.h !== p.hit) { a.h = p.hit; a.was = -1; a.who = K ? whom(p) : null; }
    const on = K && t >= K.take && t < K.fire;
    if (on && palmOf(p, sf, v)) {
      if (!a.ball) { a.ball = ink(0.16); a.pull = 0; } const k = soft(K.take, K.fire, t); a.ball.position.copy(v); a.ball.scale.setScalar(p.size * (0.015 + 0.085 * k)); a.ball.material.uniforms.uT.value += dt;
      a.pull += dt * 70; while (a.pull > 1) { a.pull--; const A = rnd(0, 6.283), B = rnd(-1, 1), r = rnd(0.28, 0.5), c = Math.sqrt(1 - B * B), x = Math.cos(A) * c * r, y = B * r, z = Math.sin(A) * c * r; bit(wisp, v.x + x, v.y + y, v.z + z, -x * 5, -y * 5, -z * 5, 0.18, rnd(0.06, 0.13)); }
    } else if (a.ball) { unink(a.ball); a.ball = null; }
    if (K && t >= K.fire && a.was < K.fire && palmOf(p, sf, v)) fling(p, v.clone(), a.who); a.was = t;
  }
  // (12 Dec 2026) it goes for whoever the mark was on as she began, where they are now, and bends after them on its way as fast as somebody runs (CHASE, metres a second): it went
  // to the spot where they had stood, and missed everybody who was walking. A leap or a dash still gets away from it
  const CHASE = 5.5, AWAY = 2.2, up1 = (who, y) => { const l = who.e.other ? who.e.z || 0 : who.e.up || 0, h = who.size * (who.e.grow || 1); return Math.max(l + h * 0.35, Math.min(l + h * 0.8, y)); }, there = (who) => !!(who && who.done && who.root.parent);
  function fling(p, from, who = null) {
    const to = aim(p).clone(); if (there(who) && (aim(p).who !== who || Math.hypot(who.e.x - to.x, who.e.y - to.z) < AWAY)) to.set(who.e.x, up1(who, to.y), who.e.y); else who = null; const free = clearTo(from, to); if (free < 1) { to.lerpVectors(from, to, free); who = null; } const d = to.clone().sub(from), L = Math.max(0.01, d.length()); d.multiplyScalar(1 / L); const T = Math.max(0.07, L / DARK), side = new THREE.Vector3(-d.z, 0, d.x).normalize(), up = new THREE.Vector3().crossVectors(side, d);
    const tail = new THREE.Mesh(tailGeo, new THREE.MeshBasicMaterial({ color: 0x1a0430, transparent: true, opacity: 0.62, depthWrite: false })); tail.renderOrder = 8; tail.frustumCulled = false; tail.visible = false; tail.quaternion.setFromUnitVectors(UP1, d); scene.add(tail);
    blobs.push({ m: ink(0.13), glow: sprite(halo, 9), little: [0, 1, 2, 3].map((n) => ({ m: ink(0.2), a: n * 1.571 + rnd(-0.4, 0.4), r: rnd(0.2, 0.32), s: rnd(0.035, 0.075), lag: 0.12 + n * 0.11 })), tail, from, to, who, d, side, up, L, T, t: 0, spit: 0, turn: Math.random() < 0.5 ? 10 : -10 }); if (onShot && free >= 1) onShot(p, T, 1, to, who);
    grow(loop, from.x, from.y, from.z, 0.1, 0.62, 0.15); for (let n = 0; n < 7; n++) bit(wisp, from.x, from.y, from.z, d.x * rnd(0.5, 2.4) + rnd(-0.8, 0.8), rnd(-0.3, 0.9), d.z * rnd(0.5, 2.4) + rnd(-0.8, 0.8), rnd(0.2, 0.36), rnd(0.12, 0.24));
  }
  function stepBlobs(dt) {
    for (let i = blobs.length - 1; i >= 0; i--) {
      const a = blobs[i]; a.t += dt;
      if (a.who && there(a.who)) { const e = a.who.e, x = e.x - a.to.x, z = e.y - a.to.z, l = Math.hypot(x, z), k = l > 1e-4 ? Math.min(1, (CHASE * dt) / l) : 0; a.to.x += x * k; a.to.z += z * k; a.to.y += (up1(a.who, a.to.y) - a.to.y) * Math.min(1, dt * 12); a.d.copy(a.to).sub(a.from); a.L = Math.max(0.01, a.d.length()); a.d.multiplyScalar(1 / a.L); a.tail.quaternion.setFromUnitVectors(UP1, a.d); }
      const far = Math.min(a.L, a.t * a.L / a.T), k = mid(far / 1.1), down = (o) => drop(o.x, o.z) * k; a.m.material.uniforms.uT.value += dt;
      if (a.t >= a.T) {
        const x = a.to.x, z = a.to.z, y = a.to.y - drop(x, z), who = near(a.to); bursts.push({ m: a.m, x, y, z, t: 0, who }); unink2(a); blobs.splice(i, 1); if (who && onPop) onPop(who);
        for (let n = 0; n < 12; n++) { const A = (n / 12) * 6.283, r = who ? 0.7 : 0.5; bit(wisp, x + a.side.x * Math.cos(A) * r, y + Math.sin(A) * r, z + a.side.z * Math.cos(A) * r, -a.side.x * Math.cos(A) * r * 7, -Math.sin(A) * r * 7, -a.side.z * Math.cos(A) * r * 7, 0.13, rnd(0.16, 0.28)); } grow(loop, x, y, z, 1.1, 0.1, 0.13); continue;
      }
      const o = a.m.position.copy(a.from).addScaledVector(a.d, far); o.y -= down(o); const beat = 1 + 0.08 * Math.sin(a.t * 40), w = WIDE * 0.5 * (0.45 + 0.55 * k); a.m.scale.set(w / beat, w / beat, w * beat); a.glow.position.copy(o); a.glow.scale.setScalar(w * 4.4); a.glow.material.rotation = a.t * 5;
      for (const b of a.little) { const g = Math.max(0, far - b.lag * 3), A = b.a + a.t * a.turn, r = b.r * (0.2 + 0.8 * k); b.m.position.copy(a.from).addScaledVector(a.d, g).addScaledVector(a.side, Math.cos(A) * r).addScaledVector(a.up, Math.sin(A) * r); b.m.position.y -= down(b.m.position); b.m.scale.setScalar(b.s * (0.4 + 0.6 * k)); b.m.material.uniforms.uT.value += dt; }
      const l = Math.min(1.35, far); a.tail.visible = l > 0.15; a.tail.scale.set(1.15, l, 1.15); a.tail.position.copy(a.from).addScaledVector(a.d, far - l / 2); a.tail.position.y -= down(a.tail.position);
      a.spit += dt * 60; while (a.spit > 1) { a.spit--; const r = rnd(0.02, 0.12), A = rnd(0, 6.283); bit(Math.random() < 0.8 ? wisp : halo, o.x + a.side.x * Math.cos(A) * r, o.y + Math.sin(A) * r, o.z + a.side.z * Math.cos(A) * r, -a.d.x * rnd(0.4, 1.6), rnd(-0.2, 0.35), -a.d.z * rnd(0.4, 1.6), rnd(0.25, 0.45), rnd(0.12, 0.26)); }
    }
    // it falls in upon itself, and bursts
    for (let i = bursts.length - 1; i >= 0; i--) {
      const a = bursts[i]; a.t += dt; const k = a.t / 0.11; a.m.position.set(a.x, a.y, a.z); a.m.material.uniforms.uT.value += dt * 3; a.m.material.uniforms.uW.value = 0.3; a.m.scale.setScalar(Math.max(0.005, WIDE * (k < 0.45 ? 0.5 + 0.75 * k : 0.84 * (1 - (k - 0.45) / 0.55) ** 2)));
      if (k < 1) continue; unink(a.m); bursts.splice(i, 1); grow(loop, a.x, a.y, a.z, 0.1, a.who ? 1.5 : 0.95, 0.26); grow(halo, a.x, a.y, a.z, 0.3, a.who ? 1.7 : 1.1, 0.24); if (a.who) grow(star, a.x, a.y, a.z, 0.3, 0.9, 0.1);
      for (let n = 0, N0 = a.who ? 14 : 9; n < N0; n++) { const A = (n / N0) * 6.283 + rnd(-0.2, 0.2), f = rnd(1.2, 3.2); bit(n % 4 ? wisp : halo, a.x, a.y, a.z, Math.cos(A) * f, rnd(-0.4, 1.7), Math.sin(A) * f, rnd(0.3, 0.55), rnd(0.16, 0.34), 1.2); }
    }
  }
  function unink2(a) { for (const b of a.little) unink(b.m); scene.remove(a.tail); a.tail.material.dispose(); scene.remove(a.glow); a.glow.material.dispose(); }
  // ------------------------------------------------------------------ the Reaper: her bag and its shadow
  const vertex = 'attribute vec2 k; varying vec2 q; varying vec3 w; void main() { q = k; w = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }';
  // the shadow it leaves in the air: nearly black, violet along its outer edge, torn at the end of it
  const airFrag = 'uniform float uO; varying vec2 q; varying vec3 w; float n(vec2 p) { return sin(p.x * 3.1 + sin(p.y * 2.3)) * 0.5 + sin(p.x * 7.3 - p.y * 5.1) * 0.5; } void main() { float tear = 0.5 + 0.5 * n(vec2(q.y * 9.0, q.x * 5.0)); float a = smoothstep(0.0, 0.5, q.x * 1.25 - 0.42 * tear) * smoothstep(0.0, 0.22, q.y); float edge = smoothstep(0.70, 0.96, q.y); vec3 c = mix(vec3(0.030, 0.006, 0.062), vec3(0.34, 0.075, 0.70), edge); c = mix(c, vec3(0.80, 0.60, 1.0), smoothstep(0.945, 0.985, q.y) * q.x); gl_FragColor = vec4(c, uO * a * (0.60 + 0.34 * edge)); }';
  const N = 34, SUB = 3;
  function makeAir(o = 1) { const g = new THREE.BufferGeometry(), n = N * SUB; g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 6), 3)); g.setAttribute('k', new THREE.BufferAttribute(new Float32Array(n * 4), 2)); const ix = []; for (let i = 0; i < n - 1; i++) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); g.setIndex(ix); g.setDrawRange(0, 0); const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uO: { value: o } }, vertexShader: vertex, fragmentShader: airFrag })); m.frustumCulled = false; m.renderOrder = 9; m.visible = false; scene.add(m); return m; }
  // the shadow on the ground, as far round her as the bag reaches
  const RA = 56, RR = 7;
  function makeFloor() { const g = new THREE.BufferGeometry(), n = (RA + 1) * (RR + 1), k = new Float32Array(n * 2), ix = []; for (let r = 0; r <= RR; r++) for (let a = 0; a <= RA; a++) { const i = r * (RA + 1) + a; k[i * 2] = a / RA; k[i * 2 + 1] = r / RR; if (r < RR && a < RA) ix.push(i, i + 1, i + RA + 2, i, i + RA + 2, i + RA + 1); } g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('k', new THREE.BufferAttribute(k, 2)); g.setIndex(ix);
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6, uniforms: { uO: { value: 0 }, uA: { value: 0 }, uT: { value: 0 } }, vertexShader: vertex, fragmentShader: 'varying vec2 q; uniform float uO, uA, uT; float h(float x) { return sin(x * 6.2831853 * 5.0 + uT * 6.0) * 0.5 + sin(x * 6.2831853 * 11.0 - uT * 9.0) * 0.5; } void main() { float lap = fract(q.x - uA), sweep = 0.45 + 0.55 * lap; float rim = 0.93 + 0.035 * h(q.x); float body = smoothstep(0.12, 0.8, q.y) * (1.0 - smoothstep(rim - 0.05, rim + 0.02, q.y)); float line = smoothstep(rim - 0.10, rim - 0.035, q.y) * (1.0 - smoothstep(rim - 0.02, rim + 0.03, q.y)); vec3 c = mix(vec3(0.018, 0.004, 0.04), vec3(0.30, 0.07, 0.62), line); gl_FragColor = vec4(c, uO * (body * 0.50 * sweep + line * 0.55)); }' })); m.frustumCulled = false; m.renderOrder = 6; m.visible = false; scene.add(m); return m; }
  function layFloor(m, x, z, far = ROUND) { const P = m.geometry.attributes.position; for (let r = 0; r <= RR; r++) for (let a = 0; a <= RA; a++) { const A = (a / RA) * 6.2831853, R = ((r / RR) * far) / 0.93, X = x + Math.sin(A) * R, Z = z + Math.cos(A) * R; P.setXYZ(r * (RA + 1) + a, X, land(X, Z) + 0.03 - drop(X, Z), Z); } P.needsUpdate = true; }
  // the two straps of shadow from her hand to the bag
  function makeStrap() { const g = new THREE.BufferGeometry(), n = 12; g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 6), 3)); g.setAttribute('k', new THREE.BufferAttribute(new Float32Array(n * 4), 2)); const ix = []; for (let i = 0; i < n - 1; i++) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); g.setIndex(ix); for (let i = 0; i < n; i++) { g.attributes.k.setXY(i * 2, i / (n - 1), 0); g.attributes.k.setXY(i * 2 + 1, i / (n - 1), 1); } const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, vertexShader: vertex, fragmentShader: 'varying vec2 q; void main() { float e = abs(q.y - 0.5) * 2.0; gl_FragColor = vec4(mix(vec3(0.02, 0.004, 0.05), vec3(0.34, 0.08, 0.68), smoothstep(0.5, 0.9, e)), 0.92 * (1.0 - smoothstep(0.86, 1.0, e))); }' })); m.frustumCulled = false; m.renderOrder = 8; m.visible = false; scene.add(m); return m; }
  function drawAir(a, dt, life = 0.26) {
    for (const z of a.pts) z[2] += dt; a.pts = a.pts.filter((z) => z[2] < life); const g = a.air.geometry, P = g.attributes.position, kk = g.attributes.k;
    if (a.pts.length > 2) {
      const at = (j, e) => a.pts[Math.max(0, Math.min(a.pts.length - 1, j))][e]; let n = 0;
      for (let i = 0; i < a.pts.length - 1; i++) for (let s = 0; s < SUB; s++) { const x = s / SUB; for (let e = 0; e < 2; e++) { const p0 = at(i - 1, e), p1 = at(i, e), p2 = at(i + 1, e), p3 = at(i + 2, e), f = (c) => 0.5 * (2 * p1[c] + (p2[c] - p0[c]) * x + (2 * p0[c] - 5 * p1[c] + 4 * p2[c] - p3[c]) * x * x + (3 * p1[c] - p0[c] - 3 * p2[c] + p3[c]) * x ** 3); P.setXYZ(n * 2 + e, f('x'), f('y'), f('z')); kk.setXY(n * 2 + e, (i + x) / (a.pts.length - 1), e ? 0 : 1); } n++; }
      P.needsUpdate = kk.needsUpdate = true; g.setDrawRange(0, Math.max(0, n - 1) * 6); a.air.visible = true;
    } else a.air.visible = false;
  }
  // (release 159, the owner: "Rather than her bag swinging around - it transforms into a heavy industrial black butcher knife when casting
  // the basic attack. 2 swings per basic attack cast") the bag sinks into its shadow and the knife comes out of it in her hand; two cuts,
  // each one hitting whoever is round her, its edge always leading, a dark shadow left in the air behind it
  let knifeFile = null;
  const needKnife = () => (knifeFile = knifeFile || model(`${DIR}knife.glb?v=${V}`).then(({ scene: s }) => { paint(s); if (warm) warm([s]); return s; }).catch((err) => { knifeFile = null; console.error(err); return null; }));
  function takeKnife(p, a) {
    if (a.taking) return; a.taking = true;
    needKnife().then((m) => { if (!m || held.get(p) !== a || !p.body) { a.taking = false; return; } const b = boneOf(p, 'hand_R'); if (!b) return; const o = m.clone(true); o.traverse((x) => { x.frustumCulled = false; }); a.seat = new THREE.Matrix4().multiplyMatrices(b[1], new THREE.Matrix4().fromArray(KNIFE.seat)); a.knife = fixed(b[0], a.seat, o); a.knife.visible = false; a.roll = 0; });
  }
  const O = new THREE.Vector3(), Tp = new THREE.Vector3(), Tw = new THREE.Vector3(), Xk = new THREE.Vector3(), Vk = new THREE.Vector3(), Mk = new THREE.Matrix4(), Mr = new THREE.Matrix4();
  function stepReaper(p, dt, camera) {
    let a = held.get(p); if (!a) { a = { air: makeAir(1), floor: makeFloor(), pts: [], was: -1, o: 0, h: null }; held.set(p, a); if (warm) warm([a.air, a.floor]); }
    if (!a.knife) takeKnife(p, a);
    const b = bag(p), mv = p.hit ? p.hit.mv : '', K = /^attack_swing/.test(mv) ? MOVES[mv] : null, t = K ? p.hit.t : -1; if (!b) return;
    if (a.h !== p.hit) { a.h = p.hit; a.was = -1; a.tip = null; if (K) { a.o = 1; a.spin = Math.atan2(Math.sin(p.yaw), Math.cos(p.yaw)) / 6.2831853; a.dir = mv === 'attack_swing1' ? 1 : -1; layFloor(a.floor, p.e.x, p.e.y, round(p)); a.fx = p.e.x; a.fz = p.e.y; } }
    const k = K ? soft(0.03, 0.1, t) * (1 - soft(0.7, 0.82, t)) : 0, was = a.k || 0; a.k = k;
    if (k > 0.001) { b.scale.multiplyScalar(Math.max(0.001, 1 - soft(0, 0.5, k))); b.updateMatrixWorld(true); }
    if ((was < 0.5) !== (k < 0.5) && b.parent) { b.updateWorldMatrix(true, false); Tp.setFromMatrixPosition(b.matrixWorld); for (let n = 0; n < 9; n++) bit(wisp, Tp.x + rnd(-0.06, 0.06), Tp.y + rnd(-0.1, 0.05), Tp.z + rnd(-0.06, 0.06), rnd(-0.4, 0.4), rnd(0.1, 0.7), rnd(-0.4, 0.4), rnd(0.3, 0.55), rnd(0.12, 0.26)); }      // it changes in a puff of its shadow
    if (a.knife) {
      a.knife.visible = k > 0.02;
      if (a.knife.visible) {
        // turned in her hand so that its edge (-y) goes first, the way the tip is moving
        const hand = a.knife.parent; hand.updateWorldMatrix(true, false); Mk.multiplyMatrices(hand.matrixWorld, a.seat); Xk.setFromMatrixColumn(Mk, 0).normalize(); Tw.set(0.75, 0, 0).applyMatrix4(Mk);
        if (a.tip && dt > 0) { Vk.copy(Tw).sub(a.tip).multiplyScalar(1 / dt); Vk.addScaledVector(Xk, -Vk.dot(Xk)); const sp = Vk.length(); if (sp > 1.2) { Vk.multiplyScalar(1 / sp); v.setFromMatrixColumn(Mk, 1).normalize().negate(); w.setFromMatrixColumn(Mk, 2).normalize(); const want = Math.atan2(-Vk.dot(w), Vk.dot(v)); a.roll += Math.atan2(Math.sin(want - a.roll), Math.cos(want - a.roll)) * (1 - Math.exp(-dt * 26)); } }
        a.tip = (a.tip || new THREE.Vector3()).copy(Tw);
        const z = Math.max(0.01, soft(0, 0.7, k)); a.knife.matrix.copy(a.seat).multiply(Mr.makeRotationX(a.roll)).scale(v.setScalar(z)); a.knife.matrixWorldNeedsUpdate = true;
        // the shadow it leaves in the air, from its tip back along the blade
        if (K && t > 0.1 && t < 0.52) { a.knife.updateWorldMatrix(true, false); const far = new THREE.Vector3(0.82, -0.1, 0).applyMatrix4(a.knife.matrixWorld), near = new THREE.Vector3(0.2, -0.1, 0).applyMatrix4(a.knife.matrixWorld); p.root.getWorldPosition(O); const out = far.clone().sub(O); out.y = 0; const l = out.length(); if (l > 1e-3) far.addScaledVector(out, Math.max(0, round(p) - 0.25 - l) * 0.55 / l); a.pts.push([far, near, 0]); if (a.pts.length > N) a.pts.shift(); if (Math.random() < dt * 40) bit(wisp, far.x, far.y + rnd(-0.06, 0.06), far.z, rnd(-0.2, 0.2), rnd(0, 0.3), rnd(-0.2, 0.2), rnd(0.25, 0.45), rnd(0.12, 0.24)); }
      }
    }
    if (K) for (const h of K.hits || [K.hit]) if (t >= h && a.was < h) onSwing(p);
    a.was = t; drawAir(a, dt, 0.3);
    a.o = K && t < 0.55 ? 1 : Math.max(0, a.o - dt / 0.34); if (a.o > 0 && Math.hypot(p.e.x - a.fx, p.e.y - a.fz) > 0.05) { a.fx = p.e.x; a.fz = p.e.y; layFloor(a.floor, a.fx, a.fz, round(p)); } const U = a.floor.material.uniforms; U.uO.value = 0.4 * a.o * (K ? soft(0.02, 0.14, t) : 1); U.uA.value = a.spin + a.dir * Math.max(0, t) * 1.6; U.uT.value += dt; a.floor.visible = U.uO.value > 0.01;
  }
  // whoever the bag hits: a burst of its shadow
  function struck(r) { const x = r.position.x, y = r.position.y + 0.7, z = r.position.z; for (let i = 0; i < 5; i++) bit(wisp, x + rnd(-0.15, 0.15), y + rnd(-0.3, 0.3), z + rnd(-0.15, 0.15), rnd(-1.2, 1.2), rnd(-0.2, 1), rnd(-1.2, 1.2), rnd(0.3, 0.55), rnd(0.16, 0.36)); }
  // ------------------------------------------------------------------
  function put(p) {
    const a = held.get(p); if (!a) return; if (a.g || a.back || p.c.id === 'kaede') { putGun(p); return; }
    held.delete(p); for (const m of [a.air, a.floor, a.strap]) if (m) { scene.remove(m); m.geometry.dispose(); m.material.dispose(); }
    if (a.knife && a.knife.parent) a.knife.parent.remove(a.knife);
    if (a.ball) { unink(a.ball); a.ball = null; }
  }
  // before a character's own move is worked out: its fingers as that move last left them
  function before(p) { const a = held.get(p); if (a && a.mine) { for (let i = a.mine.length - 1; i >= 0; i--) a.mine[i][0].quaternion.copy(a.mine[i][2]); a.mine.length = 0; } }
  // after it: what is in its hand
  function update(p, dt) { if (!p.body || !p.acts) return; if (p.c.id === 'kaede' && p.acts.attack_aim) stepGun(p, dt); else if (p.c.id === 'felis' && p.acts.attack_throw1) stepFelis(p, dt); }
  function step(dt) {
    stepBlobs(dt); stepBits(dt);
    for (let i = streaks.length - 1; i >= 0; i--) {
      const s = streaks[i]; s.t += dt;
      if (s.t >= s.T) {                                  // it pops
        const e = v.copy(s.p).addScaledVector(s.d, s.L); e.y -= drop(e.x, e.z); const who = near(u.copy(s.p).addScaledVector(s.d, s.L)); grow(bubble, e.x, e.y, e.z, BIG, 0.7, 0.1);
        // on somebody: a star, two rings, light thrown out all round, and they start; on the ground or a rock a smaller one
        if (who) { grow(star, e.x, e.y, e.z, 0.5, 1.35, 0.14); grow(hoop, e.x, e.y, e.z, 0.25, 1.35, 0.22); grow(hoop, e.x, e.y, e.z, 0.1, 0.8, 0.3); for (let n = 0; n < 9; n++) { const A = (n / 9) * 6.283 + rnd(-0.2, 0.2), f = rnd(2.6, 4); bit(spark, e.x, e.y, e.z, s.side.x * Math.cos(A) * f, Math.sin(A) * f, s.side.z * Math.cos(A) * f, rnd(0.14, 0.22), rnd(0.12, 0.2)); } if (onPop) onPop(who); } else { grow(star, e.x, e.y, e.z, 0.35, 0.8, 0.1); grow(hoop, e.x, e.y, e.z, 0.15, 0.75, 0.2); }
        scene.remove(s.tail); s.tail.material.dispose();
        for (let n = 0; n < (who ? 8 : 5); n++) { const A = rnd(0, 6.28), f = rnd(0.9, 2.2); bit(bubble, e.x, e.y, e.z, Math.cos(A) * f, rnd(-0.3, 1.8), Math.sin(A) * f, rnd(0.25, 0.5), rnd(0.05, 0.12), 1.5); } bit(love, e.x, e.y + 0.1, e.z, rnd(-0.3, 0.3), rnd(0.8, 1.2), rnd(-0.3, 0.3), 0.5, 0.17);
        for (const b of s.set) { scene.remove(b.s); b.s.material.dispose(); } streaks.splice(i, 1); continue;
      }
      const far = s.t * FLY; { const l = Math.min(1.5, far); s.tail.visible = l > 0.15; s.tail.scale.set(1, l, 1); s.tail.position.copy(s.p).addScaledVector(s.d, far - l / 2); s.tail.position.y -= drop(s.tail.position.x, s.tail.position.z) * mid(far / 1.2); }
      for (const b of s.set) { const g = Math.max(0, far - b.lag * 3.2), k = mid(g / 1.2), A = b.a + s.t * s.turn, r = b.r * (0.3 + 0.7 * k), beat = 1 + 0.05 * Math.sin(s.t * 44 + b.a); b.s.position.copy(s.p).addScaledVector(s.d, g).addScaledVector(s.side, Math.cos(A) * r).addScaledVector(s.up, Math.sin(A) * r); b.s.position.y -= drop(b.s.position.x, b.s.position.z) * k; b.s.scale.set(b.size * (0.6 + 0.4 * k) * beat, b.size * (0.6 + 0.4 * k) / beat, 1); }
    }
  }
  // where the gun's mouth is, when it is in her hand (her super power comes out of it)
  function muzzle(p, out) { const a = held.get(p); if (!a || !a.g || a.k < 0.5) return false; a.g.updateWorldMatrix(true, false); out.set(a.long, 0.106, 0).applyMatrix4(a.g.matrixWorld); return true; }
  // how much of the gun is in her hand just now
  return { paint, fx: { bit, grow, makeAir, makeFloor, layFloor, drawAir, N, tex: { bubble, hoop, love, spark, wisp, puff: puffy, ring } }, update, before, step, put, struck, muzzle, bag: (p, dt, camera) => { if (p.acts && p.acts.attack_swing1) stepReaper(p, dt, camera); }, held: (p) => { const a = held.get(p); return a && a.g && a.k > 0.05 ? { k: a.k } : null; }, count: () => ({ blobs: blobs.length, streaks: streaks.length, bits: bits.length }) };
}
