// Weapons (release 115): what a character holds. The 25 models were drawn by Codex and made in Blender (GPTcode/3d/out/weapons); Kaede's
// moves with them, her fingers round a handle and where a weapon sits in her hand come from GPTcode/3d/out/kaede_claude/attacks
// (attacks.py). A weapon is loaded only when somebody takes it. It is for show: nobody is hurt.
const GRIP = {"fingers_L":{"fi1_L":[-0.3804,-0.082,0.5633,0.7289],"fi2_L":[-0.3312,-0.1608,0.7588,0.5373],"fm1_L":[-0.4477,-0.0245,0.5789,0.6811],"fm2_L":[-0.4547,-0.033,0.7541,0.4728],"fr1_L":[-0.4962,0.0021,0.6047,0.623],"fr2_L":[-0.5218,0.0842,0.7449,0.4072],"fp1_L":[-0.5517,0.0354,0.6125,0.5649],"fp2_L":[-0.6053,0.2244,0.6876,0.3323],"ft1_L":[-0.3622,-0.3525,0.2441,0.8276],"ft2_L":[0.622,0.0297,-0.2916,0.7261]},"fingers_R":{"fi1_R":[-0.3804,0.082,-0.5633,0.7289],"fi2_R":[0.3312,-0.1608,0.7588,-0.5373],"fm1_R":[-0.4477,0.0245,-0.5789,0.6811],"fm2_R":[0.4547,-0.033,0.7541,-0.4728],"fr1_R":[-0.4962,-0.0021,-0.6047,0.623],"fr2_R":[0.5218,0.0842,0.7449,-0.4072],"fp1_R":[0.5517,0.0354,0.6125,-0.5649],"fp2_R":[0.6053,0.2244,0.6876,-0.3323],"ft1_R":[-0.3622,0.3525,-0.2441,0.8276],"ft2_R":[0.622,-0.0297,0.2916,0.7261]},"hold":{"shoulder":{"clav_R":[0.5813,-0.4489,-0.5138,-0.4434],"uarm_R":[-0.33,0.3169,-0.1357,0.8788],"farm_R":[0.7508,-0.0359,-0.3401,-0.5651],"hand_R":[-0.4773,0.3258,0.255,0.7752],"ehalf_R":[-0.2907,0.0246,0.1286,0.9478],"ehalg_R":[0.2939,-0.0161,-0.1215,0.9479]},"up":{"clav_R":[0.5813,-0.4489,-0.5138,-0.4434],"uarm_R":[-0.1335,0.2957,-0.1486,0.9342],"farm_R":[-0.6122,0.0353,0.1114,0.7821],"hand_R":[-0.3607,0.4557,0.2612,0.7707],"ehalf_R":[-0.2203,0.0208,0.0376,0.9745],"ehalg_R":[0.2212,-0.015,-0.0323,0.9746]},"bow":{"clav_L":[0.5813,0.4489,0.5138,-0.4434],"uarm_L":[-0.2265,-0.3337,0.06,0.9131],"farm_L":[-0.5273,-0.0355,-0.1825,0.8291],"hand_L":[0.0767,-0.5807,-0.1877,0.7884],"ehalf_L":[-0.187,-0.0202,-0.0618,0.9802],"ehalg_L":[0.1885,0.0149,0.0573,0.9803]},"long":{"clav_R":[0.5813,-0.4489,-0.5138,-0.4434],"uarm_R":[-0.4349,0.3072,-0.1728,0.8286],"farm_R":[-0.6086,0.0362,0.2408,0.7552],"hand_R":[0.0451,0.263,-0.353,0.8968],"ehalf_R":[-0.2207,0.0217,0.0844,0.9714],"ehalg_R":[0.2228,-0.0153,-0.0791,0.9715],"clav_L":[0.5813,0.4489,0.5138,-0.4434],"uarm_L":[-0.6113,-0.3535,-0.001,0.7081],"farm_L":[-0.0994,-0.0276,0.0097,0.9946],"hand_L":[-0.5229,-0.3829,0.118,0.7524],"ehalf_L":[-0.0355,-0.014,0.0067,0.9992],"ehalg_L":[0.0352,0.013,-0.0073,0.9993]}},"seat":{"blade":[0.12363,-0.78488,0.78601,0.0,0.89295,0.54062,0.39939,0.0,-0.66068,0.58381,0.68688,0.0,-0.45049,0.02558,-0.00809,1.0],"gun":[-0.76546,-0.81312,-0.04516,0.0,0.47613,-0.49713,0.88051,0.0,-0.66068,0.58381,0.68688,0.0,-0.45049,0.02558,-0.00809,1.0],"bow":[-0.76546,0.81312,0.04516,0.0,-0.47613,-0.49713,0.88051,0.0,0.66068,0.58381,0.68688,0.0,0.45969,0.02558,-0.00809,1.0]}};
const GRIPS = { reaper: {"fingers_L":{"fi1_L":[-0.2807,-0.0973,0.6189,0.7271],"fi2_L":[-0.1813,-0.0672,0.8166,0.5439],"fm1_L":[-0.3505,-0.0384,0.6422,0.6807],"fm2_L":[-0.31,-0.023,0.8244,0.4731],"fr1_L":[-0.4002,-0.0091,0.6714,0.6237],"fr2_L":[-0.386,0.0204,0.8303,0.4014],"fp1_L":[-0.4666,0.0322,0.6775,0.5677],"fp2_L":[-0.5032,0.0736,0.8007,0.3167],"ft1_L":[-0.2993,-0.3762,0.2936,0.8262],"ft2_L":[0.5347,-0.0222,-0.4378,0.7225]},"fingers_R":{"fi1_R":[-0.2807,0.0973,-0.6189,0.7271],"fi2_R":[0.1813,-0.0672,0.8166,-0.5439],"fm1_R":[-0.3505,0.0384,-0.6422,0.6807],"fm2_R":[0.31,-0.023,0.8244,-0.4731],"fr1_R":[0.4002,-0.0091,0.6714,-0.6237],"fr2_R":[0.386,0.0204,0.8303,-0.4014],"fp1_R":[0.4666,0.0322,0.6775,-0.5677],"fp2_R":[0.5032,0.0736,0.8007,-0.3167],"ft1_R":[-0.2993,0.3762,-0.2936,0.8262],"ft2_R":[0.5347,0.0222,0.4378,0.7225]},"hold":{"shoulder":{"clav_R":[0.616,-0.409,-0.4845,-0.4674],"uarm_R":[-0.3249,0.2569,-0.0889,0.9059],"farm_R":[0.712,-0.0193,-0.4179,-0.564],"hand_R":[-0.5261,0.6177,0.1362,0.5685],"ehalf_R":[-0.2765,0.0136,0.161,0.9473],"ehalg_R":[0.2784,-0.009,-0.157,0.9475]},"up":{"clav_R":[0.616,-0.409,-0.4845,-0.4674],"uarm_R":[-0.1169,0.2543,-0.0939,0.9554],"farm_R":[-0.6322,0.018,0.1686,0.756],"hand_R":[-0.3958,0.7208,0.1421,0.551],"ehalf_R":[-0.23,0.0111,0.0609,0.9712],"ehalg_R":[0.2303,-0.0083,-0.0576,0.9714]},"bow":{"clav_L":[0.616,0.409,0.4845,-0.4674],"uarm_L":[-0.2149,-0.2828,0.0096,0.9347],"farm_L":[-0.5424,-0.0193,-0.234,0.8067],"hand_L":[-0.0443,0.83,0.2029,-0.5176],"ehalf_L":[-0.1944,-0.0114,-0.0828,0.9774],"ehalg_L":[0.195,0.0085,0.08,0.9775]},"long":{"clav_R":[0.616,-0.409,-0.4845,-0.4674],"uarm_R":[-0.4265,0.24,-0.1259,0.8629],"farm_R":[-0.6012,0.0197,0.3115,0.7356],"hand_R":[0.1519,0.5886,-0.3421,0.7165],"ehalf_R":[-0.2202,0.0122,0.1129,0.9688],"ehalg_R":[0.2213,-0.0087,-0.1097,0.969],"clav_L":[0.616,0.409,0.4845,-0.4674],"uarm_L":[-0.6014,-0.2826,-0.0723,0.7438],"farm_L":[-0.0999,-0.0161,-0.0032,0.9949],"hand_L":[0.4647,0.6494,-0.2801,-0.5328],"ehalf_L":[-0.0363,-0.0084,-0.0003,0.9993],"ehalg_L":[0.0356,0.0076,-0.0001,0.9993]}},"seat":{"blade":[0.53688,-0.8828,0.42611,0.0,0.92695,0.61524,0.10672,0.0,-0.31886,0.30214,1.0277,0.0,-0.47088,0.09416,0.02217,1.0],"gun":[-0.62844,-0.92111,0.07582,0.0,0.86748,-0.55623,0.43268,0.0,-0.31886,0.30214,1.0277,0.0,-0.47088,0.09416,0.02217,1.0],"bow":[-0.62844,0.92111,-0.07582,0.0,-0.86748,-0.55623,0.43268,0.0,0.31886,0.30214,1.0277,0.0,0.47088,0.09416,0.02217,1.0]}} };      // (release 119) each character's own hands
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
  return { update, before, step, put, held: (p) => { const a = held.get(p); return a ? { id: a.id, ready: !!a.g, long: a.long } : null; } };
}
