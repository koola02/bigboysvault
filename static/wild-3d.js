// Wild Adventures: the Pokémon in 3D (release 31a). The owner, 24 Nov 2026: "pokemon backs still look very ugly and
// blurred like for squirtle and wartortle ... everything must be crisp and sharp and with responsive locomotion ...
// there must always be a female and male version for all pokemon ... EVERY POKEMON ANIMATION EVERYWHERE MUST BE CRISP
// AND PERFECT NO BLURRY OR BLOCKY"; and: "each individual must be unique and so each pokemon and each attack of each
// pokemon must obviously be unique according to their gender, height, weight, dna, traits, nature, mint ... a slowpoke
// that is adamant is standing and looks very agressive, slowpoke that is lax looks even more lazy ... slaking that is
// adamant is very muscular and stands on two feet and very agressive, same for snorlax".
//
// Each Pokémon is its 3D model (the Pokemon 3D API's models, MIT licence, served by the game: /model/{num}.glb), drawn
// by the player's own screen at its full sharpness, from in front or from behind, and moved by its own skeleton (its
// bones are named as in the games: Waist, Spine, Neck, Head, Jaw, arms, thighs, legs, Tail1, Tail2 ...):
//   - it breathes, looks about, sways its tail, flaps its wings, twitches its ears and feelers;
//   - its nature (or its mint's) sets its posture: a fierce one leans in with its jaw open, and one that goes on all
//     fours rears up on its hind legs; a lazy one slumps with its head down and yawns; a timid one hunches and turns its
//     head away; a proud one lifts its chest and chin; a lively one bounces; a calm one sways;
//   - the stat its nature raises shapes its body: Attack, thick long limbs; Defense, a broad heavy body; Speed, long
//     lean legs and a slimmer body; Special Attack, a larger head; Special Defense, a deeper chest;
//   - its weight its build, a male broader shoulders, a female slimmer and with a bow on her head;
//   - its attacks, hits and habits are its own: a fierce one winds up and charges, jaws wide; a timid one hops in and
//     backs away; a lazy one half-heartedly swipes; a lively one spins; a proud one rises and slams; all varied by its
//     DNA, so no two are the same.
// One shared drawing surface draws every Pokémon on the screen, each into its own picture.
import * as THREE from 'three';
import { GLTFLoader } from '/static/vendor/three/jsm/loaders/GLTFLoader.js';
import { DRACOLoader } from '/static/vendor/three/jsm/loaders/DRACOLoader.js';
import * as SkeletonUtils from '/static/vendor/three/jsm/utils/SkeletonUtils.js';

const draco = new DRACOLoader();
draco.setDecoderPath('/static/vendor/three/draco/');
draco.setDecoderConfig({ type: 'wasm' });
const loader = new GLTFLoader();
loader.setDRACOLoader(draco);
const models = new Map();
function load(url) {
  if (!models.has(url)) {
    const p = new Promise((ok, no) => loader.load(url, ok, undefined, no));
    models.set(url, p);
    p.catch(() => models.delete(url));
  }
  return models.get(url);
}

let R = null;
function renderer() {
  if (R) return R;
  const c = document.createElement('canvas');
  R = new THREE.WebGLRenderer({ canvas: c, antialias: true, alpha: true, preserveDrawingBuffer: true });
  R.setPixelRatio(1);
  R.setClearColor(0x000000, 0);
  R.outputColorSpace = THREE.SRGBColorSpace;
  return R;
}

// ---------------------------------------------------------------- the skeleton, read by its bones' names
const X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1);
function kindOf(name) {
  const n = name.replace(/_\d+$/, '').replace(/^pm\d+_\d+_?/, '');
  const m = n.match(/^([LR])(?=[A-Z])/), side = m ? (m[1] === 'L' ? 1 : -1) : 0, base = n.replace(/^[LR](?=[A-Z])/, '');
  let k = '';
  if (/^(Waist|Hips?|Pelvis)$/i.test(base)) k = 'hips';
  else if (/^(Spine|Chest|Body|Torso)\d*$/i.test(base)) k = 'spine';
  else if (/^Neck\d*$/i.test(base)) k = 'neck';
  else if (/^Head$/i.test(base)) k = 'head';
  else if (/^(Jaw|LowerBeak|Mouth|LowerJaw)$/i.test(base)) k = 'jaw';
  else if (/^(Shoulder|Clavicle)$/i.test(base)) k = 'shoulder';
  else if (/^(Arm|UpperArm)\d*$/i.test(base)) k = 'arm';
  else if (/^(ForeArm|LowerArm|Elbow)\d*$/i.test(base)) k = 'forearm';
  else if (/^(Hand|Wrist)$/i.test(base)) k = 'hand';
  else if (/^(Thigh|UpperLeg)\d*$/i.test(base)) k = 'thigh';
  else if (/^(Leg|Knee|Shin|LowerLeg)\d*$/i.test(base)) k = 'leg';
  else if (/^(Foot|Ankle)$/i.test(base)) k = 'foot';
  else if (/^Tail/i.test(base)) k = 'tail';
  else if (/Wing/i.test(base)) k = 'wing';
  else if (/(Feeler|Ear|Hair|Antenna|Ribbon|Horn|Fin|Leaf|Petal|Whisker|Crest|Plume|Mane)/i.test(base)) k = 'dangly';
  const num = parseInt((base.match(/(\d+)$/) || [])[1] || '1', 10);
  return { k, side, num };
}

// The nature's raised stat (the games' natures), for the body it shapes.
const UP = { Lonely: 'atk', Brave: 'atk', Adamant: 'atk', Naughty: 'atk', Bold: 'def', Relaxed: 'def', Impish: 'def', Lax: 'def', Timid: 'spe', Hasty: 'spe', Jolly: 'spe', Naive: 'spe', Modest: 'spa', Mild: 'spa', Quiet: 'spa', Rash: 'spa', Calm: 'spd', Gentle: 'spd', Sassy: 'spd', Careful: 'spd' };

// Its box: only the parts that are shown (a model also carries hidden spare parts, closed eyes and such, which would
// make it seem taller or lower than it is).
const tb = new THREE.Box3();
function boxOf(root) {
  const b = new THREE.Box3();
  root.updateMatrixWorld(true);
  root.traverse((o) => { if (o.isSkinnedMesh && o.skeleton) o.skeleton.update(); }); // (its bones' pose, as it will be drawn)
  root.traverseVisible((o) => { if (o.isMesh && o.geometry) { tb.makeEmpty(); tb.expandByObject(o, true); b.union(tb); } });
  return b.isEmpty() ? new THREE.Box3().setFromObject(root, true) : b;
}
const PH = (() => { const c = document.createElement('canvas'); c.width = c.height = 512; return c.toDataURL(); })(); // a clear picture the size of a view

// ---------------------------------------------------------------- one Pokémon, set up
async function build(o) {
  const gltf = await load(o.url);
  const model = SkeletonUtils.clone(gltf.scene);
  model.traverse((m) => {
    if (m.isMesh) {
      m.frustumCulled = false;
      const mats = Array.isArray(m.material) ? m.material : [m.material];
      mats.forEach((mt) => { if ('metalness' in mt) mt.metalness = Math.min(mt.metalness, 0.15); if ('roughness' in mt) mt.roughness = Math.max(mt.roughness, 0.55); });
    }
  });
  const pivot = new THREE.Group(); // the Pokémon's place: it turns, hops and lunges here
  const body = new THREE.Group(); // its build (wider or slimmer)
  const norm = new THREE.Group(); // its size: one unit tall, standing on the ground
  const rearG = new THREE.Group(); // its whole body turned about its hips: rearing up, leaning in, slumping
  const fixG = new THREE.Group(); // stood the right way up (some models come lying on their front)
  pivot.add(body); body.add(norm); norm.add(rearG); rearG.add(fixG); fixG.add(model);
  model.updateMatrixWorld(true);

  // Its bones, each with its rest pose and the model's axes seen from its parent.
  const bones = [];
  model.traverse((b) => { if (b.isBone) bones.push(Object.assign(kindOf(b.name || ''), { b, rest: b.quaternion.clone(), restS: b.scale.clone() })); });
  const inv = new THREE.Matrix4().copy(model.matrixWorld).invert(), mq = new THREE.Quaternion();
  for (const x of bones) {
    const pm = new THREE.Matrix4().multiplyMatrices(inv, x.b.parent ? x.b.parent.matrixWorld : model.matrixWorld);
    pm.decompose(new THREE.Vector3(), mq, new THREE.Vector3());
    x.pq = mq.clone().invert(); // model space into its parent's space
    x.pos = new THREE.Vector3().setFromMatrixPosition(new THREE.Matrix4().multiplyMatrices(inv, x.b.matrixWorld));
  }
  const find = (k, side) => bones.filter((x) => x.k === k && (side === undefined || x.side === side));
  // Which way is down for it: from the middle of its body toward its feet. If that isn't down, it is turned upright
  // (and every turn of its bones below is made in its upright frame).
  const fix = new THREE.Quaternion(), fixInv = new THREE.Quaternion();
  {
    const feet = find('foot'), mid = boxOf(model).getCenter(new THREE.Vector3());
    if (feet.length) {
      const fa = feet.reduce((a, f) => a.add(f.pos), new THREE.Vector3()).multiplyScalar(1 / feet.length);
      const down = fa.sub(mid);
      if (down.lengthSq() > 1e-8) { down.normalize(); if (down.dot(new THREE.Vector3(0, -1, 0)) < Math.cos(Math.PI / 4)) fix.setFromUnitVectors(down, new THREE.Vector3(0, -1, 0)); }
    }
    fixInv.copy(fix).invert();
    fixG.quaternion.copy(fix);
    for (const x of bones) x.pos.applyQuaternion(fix);
  }
  const hips = find('hips', 0)[0] || find('hips')[0] || find('spine')[0];
  const head = find('head')[0];
  const tails = find('tail').sort((a, b) => a.num - b.num);
  // Biped or on all fours: how upright its body runs from its hips to its head.
  let upright = 1;
  const box0 = boxOf(fixG), dim = new THREE.Vector3().subVectors(box0.max, box0.min);
  if (hips && head) { const v = head.pos.clone().sub(hips.pos); upright = v.length() ? v.y / v.length() : 1; }
  else if (!bones.length) upright = dim.z > dim.y * 1.25 ? 0.2 : 1; // (a model without a skeleton: long and low means on all fours)
  // the point it rears up about: its hips (or the back of its body)
  const hipAt = hips ? hips.pos.clone() : new THREE.Vector3((box0.min.x + box0.max.x) / 2, box0.min.y + dim.y * 0.25, box0.min.z + dim.z * 0.25);
  rearG.position.copy(hipAt); fixG.position.copy(hipAt).negate();
  const T = o.traits || { temper: 'steady', g: [0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5], build: 1, female: false, nature: '' };
  const up = UP[T.nature] || '';
  const male = o.gender === 'm', female = o.gender === 'f';

  // ---- its body, shaped once: the raised stat, its weight, its sex
  const sc = (list, x, y, z) => list.forEach((q) => q.b.scale.set(q.restS.x * x, q.restS.y * y, q.restS.z * z));
  const limb = up === 'atk' ? 1.32 : up === 'spe' ? 1.06 : 1;
  sc([...find('arm'), ...find('thigh'), ...find('shoulder')], limb * (male ? 1.06 : female ? 0.95 : 1), limb, limb * (male ? 1.06 : female ? 0.95 : 1));
  if (up === 'spe') sc([...find('leg')], 0.92, 1.16, 0.92);
  if (head) sc([head], up === 'spa' ? 1.15 : 1, up === 'spa' ? 1.15 : 1, up === 'spa' ? 1.15 : 1);
  const bulk = (up === 'def' ? 1.22 : up === 'spe' ? 0.9 : up === 'spd' ? 1.08 : 1) * (T.build || 1);
  if (hips) sc([hips], bulk, 1, bulk);
  find('spine').forEach((q) => q.b.scale.set(q.restS.x * Math.sqrt(bulk), q.restS.y, q.restS.z * Math.sqrt(bulk) * (up === 'spd' ? 1.1 : 1)));
  for (const x of bones) x.shape = x.b.scale.clone();

  // ---- its posture, from its manner
  const temper = T.temper, g = T.g;
  const P = { lean: 0, rear: 0, head: 0, headYaw: 0, jaw: 0, arms: 0, armsIn: 0, slump: 0 };
  if (temper === 'fierce') Object.assign(P, { lean: 0.22, head: 0.18, jaw: 0.22, arms: 0.55, rear: upright < 0.55 ? Math.acos(Math.max(-1, Math.min(1, upright))) * 0.8 : 0 });
  else if (temper === 'proud') Object.assign(P, { lean: -0.18, head: -0.32, arms: -0.25, rear: upright < 0.55 ? Math.acos(Math.max(-1, Math.min(1, upright))) * 0.45 : 0 });
  else if (temper === 'lazy') Object.assign(P, { lean: upright > 0.55 ? 0.3 : 0.12, head: 0.55, slump: 1, arms: -0.35 });
  else if (temper === 'timid') Object.assign(P, { lean: -0.12, head: 0.38, headYaw: 0.45, armsIn: 0.55 });
  else if (temper === 'lively') Object.assign(P, { head: -0.1, arms: 0.3 });
  else if (temper === 'calm') Object.assign(P, { head: -0.05 });
  else Object.assign(P, { lean: 0.05 });

  const tmp = new THREE.Quaternion();
  const turn = (x, axis, a) => { if (!a) return; const ax = axis.clone().applyQuaternion(fixInv).applyQuaternion(x.pq).normalize(); tmp.setFromAxisAngle(ax, a); x.b.quaternion.premultiply(tmp); };
  function pose(dyn) {
    for (const x of bones) x.b.quaternion.copy(x.rest);
    const d = dyn || {};
    const lean = P.lean + (d.lean || 0), rear = P.rear * (d.rearK ?? 1);
    // rearing up on its hind legs: its whole body turns up about its hips, its thighs stay under it (a model with no
    // skeleton leans, slumps and nods with its whole body)
    rearG.rotation.x = -rear + (bones.length ? 0 : lean * 0.6 + (P.head + (d.head || 0)) * 0.25);
    if (hips) turn(hips, X, lean * 0.5);
    find('thigh').forEach((q) => turn(q, X, rear));
    find('spine').forEach((q, i) => turn(q, X, lean * 0.5 + (d.breath || 0) * (i + 1) * 0.5 + (d.spineYaw ? 0 : 0)));
    find('spine').forEach((q) => turn(q, Y, d.spineYaw || 0));
    find('neck').forEach((q) => turn(q, X, (P.head + (d.head || 0)) * 0.4));
    if (head) { turn(head, X, (P.head + (d.head || 0)) * 0.6 - rear * 0.5); turn(head, Y, P.headYaw + (d.look || 0)); turn(head, Z, d.tilt || 0); }
    find('jaw').forEach((q) => turn(q, X, P.jaw + (d.jaw || 0)));
    for (const q of [...find('shoulder'), ...find('arm')]) { turn(q, Z, q.side * -(P.arms + (d.arms || 0)) * 0.9); turn(q, Y, q.side * (P.armsIn + (d.armsIn || 0)) * 0.7); turn(q, X, (d.swing || 0) * q.side); }
    find('forearm').forEach((q) => turn(q, X, -(P.arms > 0 ? 0.4 : 0) - (d.punch || 0)));
    tails.forEach((q, i) => { turn(q, Y, (d.tail || 0) * Math.sin((d.tp || 0) - i * 0.7) * (1 + i * 0.12)); turn(q, X, (d.tailUp || 0) + (P.slump ? 0.12 : 0)); });
    find('wing').forEach((q) => turn(q, Z, q.side * (d.wing || 0) * (q.num > 1 ? 0.6 : 1)));
    find('dangly').forEach((q) => turn(q, X, (d.jiggle || 0) * (q.side || 1)));
    for (const x of bones) x.b.scale.copy(x.shape);
    if (d.chest) find('spine').forEach((q) => q.b.scale.multiplyScalar(1 + d.chest));
  }
  pose();
  pivot.updateMatrixWorld(true);
  // Its size: stood on the ground, one unit tall in its own posture (its body; the battle sizes it by its height).
  const box = boxOf(rearG);
  const hgt = Math.max(1e-6, box.max.y - box.min.y);
  const k = 1 / hgt;
  norm.scale.setScalar(k);
  norm.position.set(-(box.min.x + box.max.x) / 2 * k, -box.min.y * k, -(box.min.z + box.max.z) / 2 * k);
  const size = new THREE.Vector3().subVectors(box.max, box.min).multiplyScalar(k);
  body.scale.set(T.hx || 1, T.hy || 1, T.hx || 1);
  pivot.updateMatrixWorld(true);

  // A female: a bow on her head (on the head bone, so it moves with her), for every Pokémon.
  if (female) {
    const bow = new THREE.Group(), mat = new THREE.MeshStandardMaterial({ color: 0xff4f9a, roughness: 0.5, metalness: 0 });
    const loop = new THREE.ConeGeometry(0.5, 1, 18); loop.rotateZ(Math.PI / 2);
    const a = new THREE.Mesh(loop, mat); a.position.x = 0.55; const b = new THREE.Mesh(loop, mat); b.rotation.z = Math.PI; b.position.x = -0.55;
    const knot = new THREE.Mesh(new THREE.SphereGeometry(0.28, 16, 12), new THREE.MeshStandardMaterial({ color: 0xff2a7f, roughness: 0.45 }));
    bow.add(a, b, knot);
    const s = 0.1 * Math.max(0.7, Math.min(1.3, size.x / size.y + 0.4)); // (in its own height: about a tenth)
    if (head) {
      // on the top of its head: the highest point of its body above its head bone, in the world it now stands in
      const all = boxOf(model);
      const hp = new THREE.Vector3().setFromMatrixPosition(head.b.matrixWorld);
      const at = new THREE.Vector3(hp.x, hp.y + Math.min(0.14, Math.max(0.04, (all.max.y - hp.y) * 0.35)), hp.z); // (on its head, not up at its ear tips)
      const bq = new THREE.Quaternion(); head.b.getWorldQuaternion(bq);
      head.b.add(bow); bow.quaternion.copy(bq.invert()); bow.position.copy(head.b.worldToLocal(at.clone()));
      const ws = new THREE.Vector3(); head.b.getWorldScale(ws);
      bow.scale.setScalar(s / Math.max(1e-6, ws.x));
    } else { body.add(bow); bow.position.set(0, 1.02, 0); bow.scale.setScalar(s); }
  }

  // ---- a costume (release 31a, the owner: "costumes should be 3d as well and costume pokemons 3d"): made in 3D and
  // worn on its skeleton, so it moves with it. A poncho in its Pokémon's colours with a hood; a detective's deerstalker.
  const wear = (bone, mesh, at, size) => {
    const hold = bone ? bone.b : body;
    hold.add(mesh);
    // (placed where it belongs and kept the right way up, whatever way its bone happens to point)
    if (bone) { const keep = mesh.quaternion.clone(), bq = new THREE.Quaternion(); bone.b.getWorldQuaternion(bq); mesh.quaternion.copy(bq.invert().multiply(keep)); mesh.position.copy(bone.b.worldToLocal(at.clone())); const ws = new THREE.Vector3(); bone.b.getWorldScale(ws); mesh.scale.setScalar(size / Math.max(1e-6, ws.x)); }
    else { mesh.position.copy(at); mesh.scale.setScalar(size); }
  };
  const PONCHO = { charizard: [0xf08030, 0xfff0c8], espeon: [0xd8a8e0, 0xb070c0], flareon: [0xf08838, 0xfff0b0], glaceon: [0x8fd8e8, 0x3a78a8], gyarados: [0x3a78c8, 0xf8e8a8], jolteon: [0xf8d030, 0xfffff0], leafeon: [0xa8d878, 0xf0e0b0], magikarp: [0xf05838, 0xf8f0d0], rayquaza: [0x3a9850, 0xf8d030], sylveon: [0xf8b8d0, 0x78c8f0], umbreon: [0x303040, 0xf8d030], vaporeon: [0x58a8e8, 0xf8f0a8] };
  const cost = String(o.costume || '');
  if (cost.startsWith('pikachu-poncho-') || cost === 'pikachu-detective') {
    const all = boxOf(model), top = all.max.y, wide = Math.max(all.max.x - all.min.x, all.max.z - all.min.z);
    const neck = find('neck')[0] || find('spine').sort((a, b) => b.pos.y - a.pos.y)[0] || hips;
    const headAt = head ? new THREE.Vector3().setFromMatrixPosition(head.b.matrixWorld) : new THREE.Vector3(0, top * 0.75, 0);
    const crownY = headAt.y + Math.min(0.14, Math.max(0.04, (top - headAt.y) * 0.35)); // (the top of its head, below its ear tips)
    if (cost === 'pikachu-detective') {
      const brown = new THREE.MeshStandardMaterial({ color: 0x8a5a32, roughness: 0.8 }), band = new THREE.MeshStandardMaterial({ color: 0x5a3a1e, roughness: 0.8 });
      const hat = new THREE.Group();
      const crown = new THREE.Mesh(new THREE.SphereGeometry(0.5, 24, 14, 0, Math.PI * 2, 0, Math.PI / 2), brown); crown.scale.set(1, 0.8, 1.1);
      const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.62, 0.05, 28), band); brim.scale.set(1, 1, 1.35);
      const knot = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 8), band); knot.position.set(0, 0.42, 0);
      hat.add(crown, brim, knot);
      wear(head, hat, new THREE.Vector3(headAt.x, crownY - 0.03, headAt.z), 0.3 * Math.max(0.6, wide * 0.8));
    } else {
      const [c1, c2] = PONCHO[cost.slice('pikachu-poncho-'.length)] || [0xf08030, 0xfff0c8];
      const cloth = new THREE.MeshStandardMaterial({ color: c1, roughness: 0.75, side: THREE.DoubleSide }), trim = new THREE.MeshStandardMaterial({ color: c2, roughness: 0.7, side: THREE.DoubleSide });
      const poncho = new THREE.Group();
      const cape = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.62, 0.62, 28, 1, true), cloth); cape.position.y = -0.31;
      const hem = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.035, 8, 32), trim); hem.rotation.x = Math.PI / 2; hem.position.y = -0.62;
      poncho.add(cape, hem);
      const at = neck ? new THREE.Vector3().setFromMatrixPosition(neck.b.matrixWorld) : new THREE.Vector3(0, top * 0.55, 0);
      wear(neck, poncho, at, Math.max(0.32, wide * 0.55));
      const hood = new THREE.Mesh(new THREE.SphereGeometry(0.5, 22, 14, 0, Math.PI * 2, 0, Math.PI * 0.55), cloth); hood.rotation.x = -0.35; hood.scale.set(1, 0.9, 1);
      wear(head, hood, new THREE.Vector3(headAt.x, crownY - 0.08, headAt.z - 0.04), 0.3 * Math.max(0.6, wide * 0.8));
    }
  }

  // ---- its moves over time
  const seed = (n) => g[n % g.length];
  const speed = { fierce: 1.6, lively: 1.9, timid: 2.2, lazy: 0.45, calm: 0.6, proud: 0.85, steady: 1 }[temper] || 1;
  let act = null; // { name, t0, dur }
  function play(name) { act = { name, t0: performance.now(), dur: { attack: 900, hit: 520, faint: 900, charge: 900, flinch: 900, hop: 900, nod: 1500, pose: 1200, float: 1600, shift: 1100 }[name] || 900 }; }
  function frame(now) {
    const t = now / 1000, w = speed * (0.8 + seed(0) * 0.4);
    const d = {
      breath: Math.sin(t * 2.2 * w) * 0.03 * (temper === 'lazy' ? 2 : 1),
      look: Math.sin(t * 0.37 * w + seed(1) * 6) * 0.22 + (temper === 'timid' ? Math.sin(t * 7) * 0.03 : 0),
      tilt: temper === 'lively' ? Math.sin(t * 2.4) * 0.18 : temper === 'calm' ? Math.sin(t * 0.5) * 0.08 : 0,
      tail: 0.18 + (temper === 'lively' ? 0.25 : temper === 'fierce' ? 0.12 : 0), tp: t * 2.4 * w,
      wing: Math.sin(t * 5.5 * w) * 0.35, jiggle: Math.sin(t * 6 * w + seed(2) * 4) * 0.08,
      swing: Math.sin(t * 1.3 * w) * 0.06, jaw: 0, lean: 0, head: 0, arms: 0, chest: Math.sin(t * 2.2 * w) * 0.015,
    };
    let hop = 0, lunge = 0, spin = 0, sink = 0;
    // its own habits now and then: a lazy one yawns, a fierce one snarls
    if (temper === 'lazy') { const q = (t * 0.12 + seed(3)) % 1; if (q < 0.15) { d.jaw += Math.sin((q / 0.15) * Math.PI) * 0.6; d.head -= Math.sin((q / 0.15) * Math.PI) * 0.4; } }
    if (temper === 'fierce') { const q = (t * 0.25 + seed(3)) % 1; if (q < 0.12) d.jaw += Math.sin((q / 0.12) * Math.PI) * 0.45; }
    if (temper === 'lively') hop += Math.abs(Math.sin(t * 3.2)) * 0.05;
    if (act) {
      const p = Math.min(1, (now - act.t0) / act.dur), s = Math.sin(p * Math.PI), big = 0.8 + seed(4) * 0.5;
      if (act.name === 'attack' || act.name === 'charge') {
        if (temper === 'fierce' || temper === 'steady') { const wind = p < 0.3 ? p / 0.3 : 0, go = p >= 0.3 ? Math.sin(((p - 0.3) / 0.7) * Math.PI) : 0; d.lean += -wind * 0.3 + go * 0.5 * big; lunge += go * 0.45 * big; d.jaw += go * 0.7; d.arms += go * 0.6; d.punch = go * 0.8; }
        else if (temper === 'timid') { lunge += Math.sin(p * Math.PI * 2) * 0.15 * (p < 0.5 ? 1 : -0.6); hop += s * 0.08; d.head += s * 0.2; }
        else if (temper === 'lazy') { lunge += s * 0.12; d.swing += s * 0.6; d.jaw += s * 0.25; }
        else if (temper === 'lively') { spin += p * Math.PI * 2; hop += s * 0.25; lunge += s * 0.3; }
        else if (temper === 'proud') { hop += (p < 0.5 ? s : 0) * 0.2; d.lean += p > 0.5 ? s * 0.5 : -s * 0.3; d.chest += s * 0.08; lunge += p > 0.5 ? s * 0.35 : 0; }
        else { lunge += s * 0.3; d.lean += s * 0.25; }
      } else if (act.name === 'hit' || act.name === 'flinch') { lunge -= s * (temper === 'timid' ? 0.3 : 0.18); d.lean -= s * 0.35; d.head -= s * 0.3; d.jaw += s * 0.3; }
      else if (act.name === 'hop') { hop += Math.abs(Math.sin(p * Math.PI * 2)) * 0.22; }
      else if (act.name === 'nod') { d.head += s * 0.7; d.jaw += s * 0.3; }
      else if (act.name === 'pose') { d.head -= s * 0.35; d.chest += s * 0.1; d.lean -= s * 0.2; d.arms += s * 0.5; }
      else if (act.name === 'float') { hop += s * 0.12; d.tilt += s * 0.15; }
      else if (act.name === 'shift') { d.spineYaw = Math.sin(p * Math.PI * 2) * 0.15; }
      else if (act.name === 'faint') { sink = p; d.head += p * 0.8; d.lean += p * 0.4; }
      if (p >= 1 && act.name !== 'faint') act = null;
    }
    pose(d);
    pivot.position.set(0, hop - sink * 0.15, lunge);
    pivot.userData.spin = spin;
  }
  return { pivot, model, size, frame, play, bones: bones.length };
}

// ---------------------------------------------------------------- a view: one Pokémon drawn into one picture
const views = new Set();
let raf = 0;
function loop(now) {
  raf = 0;
  const r = renderer();
  for (const v of [...views]) {
    if (!v.alive()) { views.delete(v); continue; }
    const W = v.canvas.width, H = v.canvas.height;
    if (!W || !H) continue;
    const s = r.getSize(new THREE.Vector2());
    if (s.x < W || s.y < H) r.setSize(Math.max(s.x, W), Math.max(s.y, H), false);
    const RH = r.domElement.height;
    v.step(now);
    r.setViewport(0, 0, W, H); r.setScissor(0, 0, W, H); r.setScissorTest(true);
    r.clear();
    r.render(v.scene, v.camera);
    const ctx = v.ctx;
    ctx.clearRect(0, 0, W, H);
    ctx.drawImage(r.domElement, 0, RH - H, W, H, 0, 0, W, H);
  }
  if (views.size) raf = requestAnimationFrame(loop);
}
function wake() { if (!raf && views.size) raf = requestAnimationFrame(loop); }

const YAW = { front: -0.6, back: Math.PI - 0.6, menu: -0.35 };
async function view(canvas, o) {
  const m = await build(o);
  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight(0xffffff, 0x8a8a9a, 2.1));
  const key = new THREE.DirectionalLight(0xffffff, 1.9); key.position.set(-2, 4, 3); scene.add(key);
  const rim = new THREE.DirectionalLight(0xdfe8ff, 1.1); rim.position.set(2, 2, -3); scene.add(rim);
  scene.add(m.pivot);
  const yaw = YAW[o.side] ?? YAW.front;
  m.pivot.rotation.y = yaw;
  // The camera: a little above, looking at it; far enough that it, with room to move, fills most of the picture.
  const camera = new THREE.PerspectiveCamera(24, 1, 0.05, 50);
  const ext = Math.max(1, m.size.x, m.size.z) * 0.85;
  const D = (Math.max(1, ext) * 1.35) / Math.tan((24 * Math.PI) / 360);
  camera.position.set(0, 0.62 + D * 0.12, D);
  camera.lookAt(0, 0.5, 0);
  // the lunge goes toward the foe: in front for the foe's side, away from us for ours
  const ctx = canvas.getContext('2d');
  const v = {
    canvas, ctx, scene, camera, model: m,
    alive: () => canvas.isConnected || !v.attached,
    attached: false,
    step: (now) => { m.frame(now); m.pivot.rotation.y = yaw + (m.pivot.userData.spin || 0); const p = m.pivot.position; const dir = new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw)); m.pivot.position.set(dir.x * p.z, p.y, dir.z * p.z); },
    play: (n) => m.play(n),
    dispose: () => { views.delete(v); canvas.remove(); },
    // where its body is in the picture (for sizing and aiming): its feet, its top, its sides
    box: () => {
      // drawn once at 512 × 512 and its solid pixels found: exactly where its body is, whatever its pose
      const r = renderer(), S = 512, sz = r.getSize(new THREE.Vector2());
      if (sz.x < S || sz.y < S) r.setSize(Math.max(sz.x, S), Math.max(sz.y, S), false);
      v.step(performance.now());
      r.setViewport(0, 0, S, S); r.setScissor(0, 0, S, S); r.setScissorTest(true); r.clear(); r.render(scene, camera);
      const c2 = document.createElement('canvas'); c2.width = c2.height = 128;
      const g2 = c2.getContext('2d', { willReadFrequently: true }); g2.drawImage(r.domElement, 0, r.domElement.height - S, S, S, 0, 0, 128, 128);
      const d = g2.getImageData(0, 0, 128, 128).data;
      let x0 = 128, y0 = 128, x1 = -1, y1 = -1;
      for (let y = 0; y < 128; y++) for (let x = 0; x < 128; x++) if (d[(y * 128 + x) * 4 + 3] > 30) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
      if (x1 < 0) return { x0: 0, y0: 0, x1: S, y1: S, w: S, h: S };
      return { x0: x0 * 4, y0: y0 * 4, x1: (x1 + 1) * 4, y1: (y1 + 1) * 4, w: S, h: S };
    },
  };
  views.add(v); wake();
  return v;
}

// ---------------------------------------------------------------- in battle: over its place on the field
// The battle's own picture of it stays where it is (a clear picture), so everything that moves and places it, its hits,
// lunges, faints and habits, works as before; the 3D picture follows it every frame, and the Pokémon acts them out too.
async function battle(img, o) {
  const canvas = document.createElement('canvas');
  canvas.className = 'wb-3d';
  canvas.setAttribute('aria-hidden', 'true');
  canvas.width = canvas.height = 512;
  const v = await view(canvas, o);
  // (in a menu nothing sizes it, so the picture is framed on its body: about three quarters of it, centred)
  if (o.side === 'menu') {
    const b = v.box(), cx = (b.x0 + b.x1) / 2, cy = (b.y0 + b.y1) / 2, span = Math.max(40, b.x1 - b.x0, b.y1 - b.y0) / 0.76;
    v.camera.setViewOffset(512, 512, cx - span / 2, cy - span / 2, span, span);
  }
  // (a picture in a menu may not be on the page yet: wait for it, up to ten seconds)
  for (let i = 0; i < 100 && !img.parentNode; i++) await new Promise((r) => setTimeout(r, 100));
  if (!img.parentNode) { v.dispose(); throw new Error('not shown'); }
  v.attached = true;
  if (o.side === 'menu') {
    // In a menu it takes the picture's place: the same size, styles and manner (its breath, habits and glow), the
    // picture hidden behind it.
    const st = getComputedStyle(img), dpr = Math.min(2.5, Math.max(1, window.devicePixelRatio || 1));
    canvas.className = `${img.className} wb-3d-menu`;
    canvas.style.cssText = img.style.cssText;
    const w = parseFloat(st.width) || img.offsetWidth || 160, h = parseFloat(st.height) || img.offsetHeight || w;
    Object.assign(canvas.style, { width: `${w}px`, height: `${h}px`, display: 'block', margin: st.margin });
    canvas.width = canvas.height = Math.min(1000, Math.round(Math.max(w, h) * dpr));
    img.before(canvas); img.style.display = 'none';
    const mo2 = new MutationObserver(() => { canvas.className = `${img.className} wb-3d-menu`; });
    mo2.observe(img, { attributes: true, attributeFilter: ['class'] });
    const iv = setInterval(() => { if (!canvas.isConnected) { clearInterval(iv); mo2.disconnect(); v.dispose(); } }, 2000);
    v.placeholder = img.src;
    return v;
  }
  img.after(canvas);
  const follow = () => {
    if (!img.isConnected || !canvas.isConnected) { v.dispose(); return; }
    const st = getComputedStyle(img), dpr = Math.min(2.5, Math.max(1, window.devicePixelRatio || 1));
    // its place and size on the page (before any of its moves, which follow below)
    const w = img.offsetWidth, h = img.offsetHeight;
    const px = Math.round(Math.max(w, h) * dpr);
    if (px > 0 && Math.abs(px - canvas.width) > 2) { canvas.width = canvas.height = Math.min(1400, px); }
    Object.assign(canvas.style, { left: `${img.offsetLeft}px`, top: `${img.offsetTop}px`, width: `${w}px`, height: `${h}px`, transform: st.transform, transformOrigin: st.transformOrigin, filter: st.filter, opacity: st.opacity, visibility: st.visibility, zIndex: st.zIndex });
    requestAnimationFrame(follow);
  };
  follow();
  // its hits, lunges, faints and habits, acted out by its body too
  const acts = { 'lunge-me': 'attack', 'lunge-foe': 'attack', hit: 'hit', faint: 'faint', 'tic-charge': 'charge', 'tic-flinch': 'flinch', 'tic-hop': 'hop', 'tic-nod': 'nod', 'tic-pose': 'pose', 'tic-float': 'float', 'tic-shift': 'shift' };
  let had = new Set(img.classList);
  const mo = new MutationObserver(() => { const now = new Set(img.classList); for (const c of now) if (!had.has(c) && acts[c]) v.play(acts[c]); had = now; });
  mo.observe(img, { attributes: true, attributeFilter: ['class'] });
  const dispose = v.dispose;
  v.dispose = () => { mo.disconnect(); dispose(); };
  v.placeholder = PH;
  return v;
}

// ---------------------------------------------------------------- in the menus: a picture of its own
function mount(canvas, o) {
  const dpr = Math.min(2.5, Math.max(1, window.devicePixelRatio || 1));
  const size = () => { const r = canvas.getBoundingClientRect(); const px = Math.round(Math.max(r.width, r.height, 120) * dpr); if (px !== canvas.width) canvas.width = canvas.height = Math.min(900, px); };
  canvas.width = canvas.height = 320;
  return view(canvas, o).then((v) => { v.attached = true; requestAnimationFrame(size); const iv = setInterval(() => { if (!canvas.isConnected) { clearInterval(iv); v.dispose(); } else size(); }, 1500); return v; });
}

window.WA3D = { battle, mount, PH };
