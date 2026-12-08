// Weapons (release 115): what a character holds. The 25 models were drawn by Codex and made in Blender (GPTcode/3d/out/weapons); Kaede's
// moves with them, her fingers round a handle and where a weapon sits in her hand come from GPTcode/3d/out/kaede_claude/attacks
// (attacks.py). A weapon is loaded only when somebody takes it. It is for show: nobody is hurt.
const GRIP = {"fingers_L":{"fi1_L":[-0.3804,-0.082,0.5633,0.7289],"fi2_L":[-0.3312,-0.1608,0.7588,0.5373],"fm1_L":[-0.4477,-0.0245,0.5789,0.6811],"fm2_L":[-0.4547,-0.033,0.7541,0.4728],"fr1_L":[-0.4962,0.0021,0.6047,0.623],"fr2_L":[-0.5218,0.0842,0.7449,0.4072],"fp1_L":[-0.5517,0.0354,0.6125,0.5649],"fp2_L":[-0.6053,0.2244,0.6876,0.3323],"ft1_L":[-0.3622,-0.3525,0.2441,0.8276],"ft2_L":[0.622,0.0297,-0.2916,0.7261]},"fingers_R":{"fi1_R":[-0.3804,0.082,-0.5633,0.7289],"fi2_R":[0.3312,-0.1608,0.7588,-0.5373],"fm1_R":[-0.4477,0.0245,-0.5789,0.6811],"fm2_R":[0.4547,-0.033,0.7541,-0.4728],"fr1_R":[-0.4962,-0.0021,-0.6047,0.623],"fr2_R":[0.5218,0.0842,0.7449,-0.4072],"fp1_R":[0.5517,0.0354,0.6125,-0.5649],"fp2_R":[0.6053,0.2244,0.6876,-0.3323],"ft1_R":[-0.3622,0.3525,-0.2441,0.8276],"ft2_R":[0.622,-0.0297,0.2916,0.7261]},"hold":{"shoulder":{"clav_R":[0.5813,-0.4489,-0.5138,-0.4434],"uarm_R":[-0.33,0.3169,-0.1357,0.8788],"farm_R":[0.7508,-0.0359,-0.3401,-0.5651],"hand_R":[-0.4773,0.3258,0.255,0.7752],"ehalf_R":[-0.2907,0.0246,0.1286,0.9478],"ehalg_R":[0.2939,-0.0161,-0.1215,0.9479]},"up":{"clav_R":[0.5813,-0.4489,-0.5138,-0.4434],"uarm_R":[-0.1335,0.2957,-0.1486,0.9342],"farm_R":[-0.6122,0.0353,0.1114,0.7821],"hand_R":[-0.3607,0.4557,0.2612,0.7707],"ehalf_R":[-0.2203,0.0208,0.0376,0.9745],"ehalg_R":[0.2212,-0.015,-0.0323,0.9746]},"bow":{"clav_L":[0.5813,0.4489,0.5138,-0.4434],"uarm_L":[-0.2265,-0.3337,0.06,0.9131],"farm_L":[-0.5273,-0.0355,-0.1825,0.8291],"hand_L":[0.0767,-0.5807,-0.1877,0.7884],"ehalf_L":[-0.187,-0.0202,-0.0618,0.9802],"ehalg_L":[0.1885,0.0149,0.0573,0.9803]},"long":{"clav_R":[0.5813,-0.4489,-0.5138,-0.4434],"uarm_R":[-0.4349,0.3072,-0.1728,0.8286],"farm_R":[-0.6086,0.0362,0.2408,0.7552],"hand_R":[0.0451,0.263,-0.353,0.8968],"ehalf_R":[-0.2207,0.0217,0.0844,0.9714],"ehalg_R":[0.2228,-0.0153,-0.0791,0.9715],"clav_L":[0.5813,0.4489,0.5138,-0.4434],"uarm_L":[-0.6113,-0.3535,-0.001,0.7081],"farm_L":[-0.0994,-0.0276,0.0097,0.9946],"hand_L":[-0.5229,-0.3829,0.118,0.7524],"ehalf_L":[-0.0355,-0.014,0.0067,0.9992],"ehalg_L":[0.0352,0.013,-0.0073,0.9993]}},"seat":{"blade":[0.12363,-0.78488,0.78601,0.0,0.89295,0.54062,0.39939,0.0,-0.66068,0.58381,0.68688,0.0,-0.45049,0.02558,-0.00809,1.0],"gun":[-0.76546,-0.81312,-0.04516,0.0,0.47613,-0.49713,0.88051,0.0,-0.66068,0.58381,0.68688,0.0,-0.45049,0.02558,-0.00809,1.0],"bow":[-0.76546,0.81312,0.04516,0.0,-0.47613,-0.49713,0.88051,0.0,0.66068,0.58381,0.68688,0.0,0.45969,0.02558,-0.00809,1.0]}};
const GRIPS = { reaper: {"fingers_L":{"fi1_L":[-0.0077,0.0036,-0.6004,0.7996],"fi2_L":[0.0105,-0.0132,-0.7974,0.6032],"fm1_L":[0.004,-0.0061,-0.6838,0.7296],"fm2_L":[0.0111,-0.0139,-0.8432,0.5373],"fr1_L":[0.0134,-0.0166,-0.7535,0.6571],"fr2_L":[0.0116,-0.0146,-0.8836,0.4679],"fp1_L":[0.0237,-0.0319,-0.8187,0.5728],"fp2_L":[0.0121,-0.0152,-0.9182,0.3955],"ft1_L":[-0.0405,-0.1468,-0.2897,0.9449],"ft2_L":[0.5181,0.19,0.2074,0.8077]},"fingers_R":{"fi1_R":[0.0,0.0,-0.0,1.0],"fi2_R":[0.0,0.0,-0.0,1.0],"fm1_R":[0.0,0.0,-0.0,1.0],"fm2_R":[0.0,0.0,-0.0,1.0],"fr1_R":[0.0,0.0,-0.0,1.0],"fr2_R":[0.0,0.0,-0.0,1.0],"fp1_R":[0.0,0.0,-0.0,1.0],"fp2_R":[0.0,0.0,-0.0,1.0],"ft1_R":[0.0,0.0,-0.0,1.0],"ft2_R":[0.0,0.0,-0.0,1.0]},"hold":{"shoulder":{"clav_R":[0.0,0.0,-0.0017,1.0],"shalf_R":[-0.0426,0.0269,-0.0113,0.9987],"uarm_R":[-0.0851,0.0538,-0.0225,0.9947],"farm_R":[0.6653,-0.4682,-0.1315,-0.5665],"hand_R":[-0.5578,0.0242,-0.0724,0.8265],"ehalf_R":[-0.2561,0.1802,0.0506,0.9483],"ehalg_R":[0.2561,-0.1802,-0.0506,0.9483]},"up":{"clav_R":[0.0,0.0,-0.0017,1.0],"shalf_R":[0.0255,-0.0206,-0.098,0.9946],"uarm_R":[0.0508,-0.0409,-0.195,0.9786],"farm_R":[-0.4937,0.3663,0.2829,0.7362],"hand_R":[-0.5272,-0.1125,-0.0986,0.8365],"ehalf_R":[-0.1789,0.1327,0.1025,0.9695],"ehalg_R":[0.1789,-0.1327,-0.1025,0.9695]},"bow":{"clav_L":[0.0,0.0,0.0035,1.0],"shalf_L":[-0.0247,-0.0124,0.0832,0.9962],"uarm_L":[-0.0491,-0.0246,0.1658,0.9846],"farm_L":[-0.4745,-0.3438,-0.1908,0.7875],"hand_L":[-0.2234,0.4433,0.2927,0.8172],"ehalf_L":[-0.169,-0.1225,-0.068,0.9756],"ehalg_L":[0.169,0.1225,0.068,0.9756]},"long":{"clav_R":[0.0,0.0,-0.0017,1.0],"shalf_R":[-0.0351,0.0244,0.0437,0.9981],"uarm_R":[-0.07,0.0487,0.0872,0.9925],"farm_R":[-0.5465,0.3892,0.1536,0.7254],"hand_R":[0.1091,-0.2897,0.2394,0.9203],"ehalf_R":[-0.1988,0.1416,0.0559,0.9681],"ehalg_R":[0.1988,-0.1416,-0.0559,0.9681],"clav_L":[0.0,0.0,0.0035,1.0],"shalf_L":[-0.1342,-0.0893,-0.0703,0.9844],"uarm_L":[-0.2642,-0.1758,-0.1385,0.9381],"farm_L":[-0.0395,-0.035,-0.0786,0.9955],"hand_L":[-0.502,0.0406,-0.3513,0.7893],"ehalf_L":[-0.0132,-0.0117,-0.0262,0.9995],"ehalg_L":[0.0132,0.0117,0.0262,0.9995]}},"seat":{"blade":[0.00908,-0.49205,1.00346,0.0,0.56116,0.86984,0.42145,0.0,-0.96651,0.50041,0.25412,0.0,-0.40467,0.06603,0.02826,1.0],"gun":[-0.50895,-0.99477,0.02313,0.0,0.23654,-0.09572,1.08813,0.0,-0.96651,0.50041,0.25412,0.0,-0.40467,0.06603,0.02826,1.0],"bow":[-0.50895,0.99477,-0.02313,0.0,-0.28286,-0.11973,1.07461,0.0,0.95399,0.49521,0.30628,0.0,0.40501,0.06617,0.02686,1.0]}} };      // (release 119) each character's own hands
const DIR = '/static/draft-weapons/', V = 1;
// id: [name, how it is held, the move that goes with it, what its own parts do in that move, the colour it leaves in the air]
// its parts: [seconds its own film is ahead of the move, from, to (seconds of the move), how fast]
const LIST = {
  katana: ['Katana', 'blade', 'slash', null, 0xaad7ff], longsword: ['Longsword', 'blade', 'slash', null, 0x96f0be], rapier: ['Rapier', 'blade', 'thrust', [-0.01, 0.38, 0.54], 0xbee6ff], dagger: ['Dagger', 'blade', 'thrust', [0.15, 0.4, 0.54], 0xff96a0],
  greatsword: ['Greatsword', 'blade', 'heavy', null, 0x96b4ff], spear: ['Spear', 'blade', 'thrust', [0.15, 0.4, 0.54], 0xffd9a0], scythe: ['Scythe', 'blade', 'heavy', null, 0xc896ff], battle_axe: ['Battle Axe', 'blade', 'heavy', [0.17, 0.6, 0.85], 0xffc878],
  war_hammer: ['War Hammer', 'blade', 'heavy', [0.257, 0.6, 0.85], 0xffcd6e], mace: ['Mace', 'blade', 'slash', [0.28, 0.44, 0.66], 0x96b9ff], flail: ['Flail', 'blade', 'slash', [0, 0, 0.6, 3.19], 0xd2d2dc], spiked_club: ['Spiked Club', 'blade', 'slash', [0.28, 0.44, 0.66], 0xe6b482],
  recurve_bow: ['Recurve Bow', 'bow', 'bow', [0, 0, 1.6], 0xffffff], magical_bow: ['Magical Bow', 'bow', 'bow', [0, 0, 1.6], 0xd9a8ff], light_crossbow: ['Light Crossbow', 'gun', 'long', [0, 0.1, 1.38], 0xffffff], heavy_crossbow: ['Heavy Crossbow', 'gun', 'long', [0, 0.1, 1.38], 0xffffff], repeating_crossbow: ['Repeating Crossbow', 'gun', 'long', [-0.167, 0.2, 0.95], 0xffffff],
  pistol: ['Pistol', 'gun', 'aim', [-0.2, 0.2, 0.8], 0xfff0a0], revolver: ['Revolver', 'gun', 'aim', [-0.158, 0.16, 0.9], 0xfff0a0], smg: ['Submachine Gun', 'gun', 'aim', [-0.2, 0.2, 1.2], 0xfff0a0], rifle: ['Rifle', 'gun', 'long', [-0.25, 0.25, 1.08], 0xfff0a0], shotgun: ['Shotgun', 'gun', 'long', [-0.167, 0.17, 1.4], 0xfff0a0], sniper: ['Sniper Rifle', 'gun', 'long', [-0.083, 0.1, 0.95], 0xfff0a0], flintlock: ['Flintlock', 'gun', 'aim', [-0.075, 0.1, 1.3], 0xfff0a0], blaster: ['Blaster', 'gun', 'aim', [-0.117, 0.12, 0.72], 0x7ff0ff] };
export const WEAPONS = Object.fromEntries(Object.entries(LIST).map(([id, [name, held, move, parts, colour]], k) => [id, { id, name, held, move: 'attack_' + move, parts, colour, pic: k }]));
// how it is carried, standing and going about (the rest hang from the hand)
const CARRY = { war_hammer: 'shoulder', battle_axe: 'shoulder', spear: 'up', scythe: 'up', recurve_bow: 'bow', magical_bow: 'bow', light_crossbow: 'long', heavy_crossbow: 'long', repeating_crossbow: 'long', rifle: 'long', shotgun: 'long', sniper: 'long' };
// and with these, arrows on the back: the quiver's place on the standing model (right, up, forward), how far it leans, its size
const BACK = { spear: 1, recurve_bow: 1, magical_bow: 1, light_crossbow: 1, heavy_crossbow: 1, repeating_crossbow: 1 }, QUIVER = { at: [0.025, 0.31, -0.182], lean: 0.5, back: 0.13, size: 0.74 };
export const PICS = { url: `${DIR}icons.webp?v=${V}`, cols: 5, rows: 5 };
// how long a move keeps its character busy (seconds), and when something flies off (the move's own seconds)
export const MOVES = { attack_slash: { busy: 0.98, air: [0.33, 0.55] }, attack_heavy: { busy: 1.3, air: [0.53, 0.74] }, attack_thrust: { busy: 0.95, air: [0.34, 0.47] }, attack_aim: { busy: 1.1, fire: 0.45 }, attack_long: { busy: 1.2, fire: 0.5 }, attack_bow: { busy: 1.55, fire: 1.2 }, attack_palm: { busy: 0.9 } };

export function createWeapons({ THREE, scene, model, drop, aim, clearTo, onShot, onTouch }) {
  const flats = new Map(), held = new Map(), streaks = [], v = new THREE.Vector3(), w = new THREE.Vector3(), M = new THREE.Matrix4();
  // painted, like the people: its picture, or its own colours, and no light on it
  function paint(o) {
    const m = o.material, key = m.uuid + (o.geometry.attributes.color ? 'c' : ''); if (!flats.has(key)) { const t = m.emissiveMap, fx = /^FX/.test(m.name); flats.set(key, new THREE.MeshBasicMaterial({ map: t || null, color: t || fx ? 0xffffff : m.emissive, vertexColors: !!o.geometry.attributes.color, side: fx ? THREE.DoubleSide : THREE.FrontSide })); }
    o.material = flats.get(key); o.frustumCulled = false;
  }
  function put(p) { const a = held.get(p); if (!a) return; before(p); held.delete(p); for (const o of [a.g, a.back]) if (o && o.parent) o.parent.remove(o); if (a.mix) a.mix.stopAllAction(); scene.remove(a.air); a.air.geometry.dispose(); a.air.material.dispose(); }
  const AIR = 26;
  function air(colour) {                                  // the sweep a blade leaves behind it
    const g = new THREE.BufferGeometry(), n = AIR * 4; g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 6), 3)); g.setAttribute('k', new THREE.BufferAttribute(new Float32Array(n * 4), 2)); const ix = []; for (let i = 0; i < n - 1; i++) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); g.setIndex(ix); g.setDrawRange(0, 0);
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { c: { value: new THREE.Color(colour).convertLinearToSRGB() } }, vertexShader: 'attribute vec2 k; varying vec2 q; void main() { q = k; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }', fragmentShader: 'varying vec2 q; uniform vec3 c; void main() { float inner = 1.0 - q.y, edge = step(inner, 0.92 * q.x); if (edge < 0.5) discard; gl_FragColor = vec4(mix(c, vec3(1.0), smoothstep(0.62, 0.64, q.y)), 0.9 * smoothstep(0.0, 0.25, q.x)); }' }));
    m.frustumCulled = false; m.renderOrder = 9; scene.add(m); return m;
  }
  // the bone of this name, and where it stood when the model was made
  function boneOf(p, name) { let r = null; p.body.traverse((o) => { if (!r && o.isSkinnedMesh) { const i = o.skeleton.bones.findIndex((b) => b.name === name); if (i >= 0) r = [o.skeleton.bones[i], o.skeleton.boneInverses[i]]; } }); return r; }
  async function quiver(p, a) {
    const { scene: s } = await model(`${DIR}quiver.glb?v=${V}`), b = boneOf(p, 'chest'); if (held.get(p) !== a || !b) return;
    s.traverse((o) => { if (o.isMesh) paint(o); }); const g = new THREE.Group(), k = QUIVER.size * 1.1176; g.add(s); g.matrixAutoUpdate = false;
    g.matrix.copy(b[1]).multiply(new THREE.Matrix4().makeTranslation(...QUIVER.at)).multiply(new THREE.Matrix4().makeRotationX(-QUIVER.back)).multiply(new THREE.Matrix4().makeRotationZ(QUIVER.lean)).multiply(new THREE.Matrix4().makeRotationY(Math.PI)).scale(new THREE.Vector3(k, k, k)); b[0].add(g); a.back = g; g.matrixWorldNeedsUpdate = true;
  }
  async function take(p, id) {
    const G = GRIPS[p.c.id] || GRIP, D = WEAPONS[id], a = { id, D, g: null, pts: [], air: air(D.colour), k: 0, h: 0, was: -1, mine: [] }; held.set(p, a);
    if (BACK[id]) quiver(p, a).catch((err) => console.error(err));
    try {
      const { scene: s, clips } = await model(`${DIR}${id}.glb?v=${V}`); if (held.get(p) !== a) return;
      const sf = D.held === 'bow' ? '_L' : '_R'; let bone = null, inv = null; p.body.traverse((o) => { if (!bone && o.isSkinnedMesh) { const i = o.skeleton.bones.findIndex((b) => b.name === 'hand' + sf); if (i >= 0) { bone = o.skeleton.bones[i]; inv = o.skeleton.boneInverses[i]; } } }); if (!bone) return;
      s.traverse((o) => { if (o.isMesh) paint(o); if (/_fx_trail/.test(o.name)) o.visible = false; });
      const box = new THREE.Box3().setFromObject(s); a.long = box.max.x;
      const g = new THREE.Group(); g.add(s); g.matrixAutoUpdate = false; a.seat = new THREE.Matrix4().multiplyMatrices(inv, new THREE.Matrix4().fromArray(G.seat[D.held])); g.matrix.copy(a.seat); bone.add(g); a.g = g; a.s = s;
      const bones = (o) => Object.entries(o).map(([n, q]) => [p.body.getObjectByName(n), new THREE.Quaternion(...q), new THREE.Quaternion()]).filter((x) => x[0]); a.fingers = bones(G['fingers' + sf]); a.arms = CARRY[id] ? bones(G.hold[CARRY[id]]) : []; a.other = CARRY[id] === 'long' ? bones(G.fingers_L) : [];
      const c = clips[0] && new THREE.AnimationClip('use', 2, clips[0].tracks.filter((t) => !/_move\./.test(t.name))); a.mix = new THREE.AnimationMixer(s); if (c) { a.act = a.mix.clipAction(c); a.act.setLoop(THREE.LoopOnce, 1); a.act.clampWhenFinished = true; a.act.play(); a.act.paused = true; a.mix.update(0); }
    } catch (err) { console.error(err); }
  }
  function flash(p, a, D) {                                // a line of light where it went: to the mark the view is on (release 120)
    const tip = v.set(D.held === 'bow' ? 0 : a.long, 0, 0).applyMatrix4(a.g.matrixWorld), d = w.copy(aim(p)), free = clearTo(tip, d), L = d.sub(tip).length() * free; d.normalize();      // (release 122) a rock in the way stops it
    const m = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.016, 1, 5, 1, true), new THREE.MeshBasicMaterial({ color: D.colour, transparent: true, depthWrite: false })); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d); m.renderOrder = 9; m.frustumCulled = false; scene.add(m); streaks.push({ m, p: tip.clone(), d: d.clone(), t: 0, L, T: L / (/bow/.test(D.id) ? 32 : 73) }); if (onShot && free >= 1) onShot(p, L / (/bow/.test(D.id) ? 32 : 73));
  }
  // before a character's own move is worked out: its arms and fingers as that move last left them
  function before(p) { const a = held.get(p); if (a) { for (let i = a.mine.length - 1; i >= 0; i--) a.mine[i][0].quaternion.copy(a.mine[i][2]); a.mine.length = 0; } }
  // after a character's own move has been worked out: what is in its hand
  function update(p, dt) {
    const id = p.body && p.acts && p.acts.attack_slash && WEAPONS[p.e.weapon] ? p.e.weapon : ''; let a = held.get(p);
    if (a && a.id !== id) { put(p); a = null; }
    if (!a) { if (id) take(p, id); return; }
    if (!a.g) return;
    const mv = a.D.move, t = p.hit && p.hit.mv === mv ? p.hit.t : -1, away = p.hit ? p.hit.mv !== mv : p.once && p.once !== mv && p.once !== 'land' && p.once !== 'look';
    // put away for a moment to wave, cry or throw the light; out again after
    a.k += ((away ? 0 : 1) - a.k) * (1 - Math.exp(-dt * 18)); a.g.visible = a.k > 0.03; a.g.matrix.copy(a.seat); if (a.k < 0.98) a.g.matrix.scale(v.setScalar(a.k)); a.g.matrixWorldNeedsUpdate = true;
    const bend = (l, k) => { if (k > 0.01) for (const x of l) { x[2].copy(x[0].quaternion); a.mine.push(x); x[0].quaternion.slerp(x[1], Math.min(1, k)); } };
    a.h += ((!away && t < 0 ? 1 : 0) - a.h) * (1 - Math.exp(-dt * 11)); bend(a.arms, a.h * (p.e.move === 'run' ? 0.9 : 0.96)); bend(a.fingers, a.k > 0.4 ? a.k * 1.4 : 0); bend(a.other, a.h * 0.6);
    const R = a.D.parts; if (a.act) { const on = t >= 0 && R && t >= R[1] && t <= R[2]; a.act.time = on ? Math.max(0, Math.min(1.99, (t + R[0]) * (R[3] || 1))) : 0; a.mix.update(0); }
    const K = MOVES[mv], g = a.air.geometry;
    if (K.air && t >= K.air[0] - 0.03 && t <= K.air[1] && a.g.visible) {
      a.g.updateWorldMatrix(true, false); const tip = v.set(a.long * 0.99, 0, 0).applyMatrix4(a.g.matrixWorld).clone(), low = v.set(a.long * 0.35, 0, 0).applyMatrix4(a.g.matrixWorld).clone(); a.pts.push([tip, low, 0]); if (a.pts.length > AIR) a.pts.shift();
    }
    for (const q of a.pts) q[2] += dt; a.pts = a.pts.filter((q) => q[2] < 0.17);
    if (!a.pts.length) a.touched = null; else if (onTouch) onTouch(p, a.pts, a.touched || (a.touched = new Set()), mv);      // (release 121) the blade, and the sweep it leaves
    if (a.pts.length > 2) {
      const P = g.attributes.position, kk = g.attributes.k; let n = 0; const at = (j, e) => a.pts[Math.max(0, Math.min(a.pts.length - 1, j))][e];
      for (let i = 0; i < a.pts.length - 1; i++) for (let s = 0; s < 4; s++) { const u = s / 4; for (let e = 0; e < 2; e++) { const p0 = at(i - 1, e), p1 = at(i, e), p2 = at(i + 1, e), p3 = at(i + 2, e), f = (c) => 0.5 * (2 * p1[c] + (p2[c] - p0[c]) * u + (2 * p0[c] - 5 * p1[c] + 4 * p2[c] - p3[c]) * u * u + (3 * p1[c] - p0[c] - 3 * p2[c] + p3[c]) * u ** 3); P.setXYZ(n * 2 + e, f('x'), f('y'), f('z')); kk.setXY(n * 2 + e, (i + u) / (a.pts.length - 1), e ? 0 : 1); } n++; }
      P.needsUpdate = kk.needsUpdate = true; g.setDrawRange(0, Math.max(0, n - 1) * 6); a.air.visible = true;
    } else a.air.visible = false;
    if (K.fire && t >= K.fire && a.was >= 0 && a.was < K.fire) { a.g.updateWorldMatrix(true, false); flash(p, a, a.D); }
    a.was = t;
  }
  function step(dt) {
    for (let i = streaks.length - 1; i >= 0; i--) { const s = streaks[i]; s.t += dt; const k = s.t / s.T; if (k >= 1) { scene.remove(s.m); s.m.geometry.dispose(); s.m.material.dispose(); streaks.splice(i, 1); continue; } const head = s.L * Math.min(1, k * 1.15), tail = s.L * Math.max(0, k * 1.3 - 0.3), l = Math.max(0.05, head - tail); s.m.scale.set(1, l, 1); s.m.position.copy(s.p).addScaledVector(s.d, (head + tail) / 2); s.m.position.y -= drop(s.m.position.x, s.m.position.z); s.m.material.opacity = 1 - k * k; }
  }
  return { update, before, step, put, held: (p) => { const a = held.get(p); return a ? { id: a.id, ready: !!a.g, long: a.long, k: a.k } : null; } };
}
