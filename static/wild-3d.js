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
//   - its weight its build; a female smaller, with wider hips and narrower shoulders, slimmer arms and smaller wings,
//     a male as his kind is, a touch broader (release 31b; no ribbons);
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
// (release 33f: the models' version in their address, so a browser that kept an old one fetches the new: the owner saw
// Zygarde's old one after it changed; raise it whenever data/p3d_models.json changes)
const MODEL_REV = '33f';
function load(url) {
  if (!models.has(url)) {
    const p = new Promise((ok, no) => loader.load(`${url}${url.includes('?') ? '&' : '?'}r=${MODEL_REV}`, ok, undefined, no));
    models.set(url, p);
    p.catch(() => models.delete(url));
  }
  return models.get(url);
}

let R = null, lost = 0;
function renderer() {
  if (R) return R;
  const c = document.createElement('canvas');
  R = new THREE.WebGLRenderer({ canvas: c, antialias: true, alpha: true, preserveDrawingBuffer: true });
  // (release 33a: if the device takes its drawing surface back, it is asked for again rather than left blank)
  c.addEventListener('webglcontextlost', (e) => { e.preventDefault(); lost++; });
  R.setPixelRatio(1);
  R.setClearColor(0x000000, 0);
  R.outputColorSpace = THREE.SRGBColorSpace;
  return R;
}

// ---------------------------------------------------------------- the skeleton, read by its bones' names
const X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1);
function kindOf(name) {
  const n = name.replace(/_\d+$/, '').replace(/^pm\d+_\d+_?/, '').replace(/^\d+[\s_]+/, '').trim(); // ("056 Head", "Head_25")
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
// The cel shading's three bands (release 31e).
const TOON_RAMP = (() => { const d = new Uint8Array([96, 96, 96, 255, 178, 178, 178, 255, 255, 255, 255, 255]); const t = new THREE.DataTexture(d, 3, 1, THREE.RGBAFormat); t.minFilter = t.magFilter = THREE.NearestFilter; t.generateMipmaps = false; t.needsUpdate = true; return t; })();
const PH = (() => { const c = document.createElement('canvas'); c.width = c.height = 512; return c.toDataURL(); })(); // a clear picture the size of a view

// ---------------------------------------------------------------- one Pokémon, set up
// Release 34b: the 3D library has no shiny model for most Pokémon (859 of them, nearly every shiny Mega): a shiny one
// without its own is its usual model in its shiny colours, read from its usual and shiny pictures (the same pose,
// pixel for pixel: which colour becomes which), so it stays 3D, never a flat picture.
// (off for now: the colours come out close for many (Moltres, Ledyba, Mega Charizard Y) but wrong for some (Mega
// Charizard X kept its usual black and blue, Gyarados's belly turned green), and a shiny in its usual colours would look
// like a plain one; until it is right, a shiny with no model of its own keeps its true shiny picture)
const SHINY_PAINT = false;
const pals = new Map();
function picture(src) { return new Promise((ok, no) => { const im = new Image(); im.crossOrigin = 'anonymous'; im.onload = () => ok(im); im.onerror = no; im.src = src; }); }
function shinyPalette(n) {
  if (!pals.has(n)) pals.set(n, (async () => {
    const base = '/arcade/wild-adventures/sprites/other/home/';
    const [a, b] = await Promise.all([picture(`${base}${n}.png`), picture(`${base}shiny/${n}.png`)]);
    const W = 128, read = (im) => { const c = document.createElement('canvas'); c.width = c.height = W; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0, W, W); return g.getImageData(0, 0, W, W).data; };
    const A = read(a), B = read(b), bins = new Map();
    for (let i = 0; i < A.length; i += 4) {
      if (A[i + 3] < 200 || B[i + 3] < 200) continue;
      const k = ((A[i] >> 4) << 8) | ((A[i + 1] >> 4) << 4) | (A[i + 2] >> 4);
      const e = bins.get(k) || [0, 0, 0, 0, 0, 0, 0]; e[0]++; e[1] += A[i]; e[2] += A[i + 1]; e[3] += A[i + 2]; e[4] += B[i]; e[5] += B[i + 1]; e[6] += B[i + 2]; bins.set(k, e);
    }
    // (each colour as hue, strength and brightness: matched by hue, a black, white or grey one by brightness)
    const hsv = (r, g, b2) => { const c = new THREE.Color(r / 255, g / 255, b2 / 255), o2 = {}; c.getHSL(o2); const mx = Math.max(c.r, c.g, c.b), mn = Math.min(c.r, c.g, c.b); return new THREE.Vector3(o2.h, mx > 0 ? (mx - mn) / mx : 0, mx); };
    const top = [...bins.values()].filter((e) => e[0] >= 6).sort((x, y) => y[0] - x[0]).slice(0, 12);
    return top.map((e) => ({ reg: hsv(e[1] / e[0], e[2] / e[0], e[3] / e[0]), sh: hsv(e[4] / e[0], e[5] / e[0], e[6] / e[0]) }));
  })());
  return pals.get(n);
}
async function build(o) {
  let gltf, pal = null;
  try { gltf = await load(o.url); }
  catch (e) {
    const m = String(o.url).match(/\/(\d+)-shiny\.glb/);
    if (!m || !SHINY_PAINT) throw e;
    gltf = await load(o.url.replace('-shiny.glb', '.glb'));
    pal = await shinyPalette(m[1]).catch(() => null);
    if (!pal || !pal.length) throw e;
  }
  const o2max = !!o.max, glows = [];
  const model = SkeletonUtils.clone(gltf.scene);
  // Release 31e (the owner: "currently they all look very bad and very uncanny with respect to how pokemon anime looks
  // and feels"): drawn as the anime draws them: flat cel shading in three bands (light, shade, deep shade) instead of
  // shiny plastic, and a dark ink outline round every part (which bends with it).
  const meshes = [];
  model.traverse((m) => { if (m.isMesh) meshes.push(m); });
  // Release 33c (the owner: "is the design of for example my moltres as is? It doesnt look like the rest, it looks way
  // low quality"): a sheet of fire, smoke or glow (Moltres's wings and tail, Charizard's tail flame) is drawn as its
  // maker drew it, soft-edged and glowing, without shading or ink; and the ink round a part with see-through bits
  // follows only what shows (it was drawn round the whole sheet, black scribbles along every flame).
  const FX = /fire|flame|faiya|honoo|hono|blaze|smoke|aura|glow|effect|^fx|_fx|spark/i;
  for (const m of meshes) {
    m.frustumCulled = false;
    // (each of its surfaces as it is: fire glowing, the rest cel-shaded)
    const src = Array.isArray(m.material) ? m.material : [m.material];
    const isFx = (mt) => !!mt && !!mt.map && FX.test(mt.name || '');
    const cutOf = (mt) => !!mt && !!mt.map && (mt.transparent || mt.alphaTest > 0);
    // (a flame drawn in grey, as some models carry it for the game to colour: coloured fire, orange to yellow by its
    // brightness, its dark parts see-through; a coloured one keeps its colours, its dark parts see-through too)
    const fx = (mt) => {
      const t = new THREE.MeshBasicMaterial({ map: mt.map || null, color: mt.color ? mt.color.clone() : new THREE.Color(1, 1, 1), transparent: true, opacity: mt.opacity ?? 1, side: THREE.DoubleSide, depthWrite: false, alphaTest: 0.03 });
      t.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', ['#include <map_fragment>', 'float fxHi = max(diffuseColor.r, max(diffuseColor.g, diffuseColor.b)), fxLo = min(diffuseColor.r, min(diffuseColor.g, diffuseColor.b));', 'float fxSat = fxHi - fxLo;', 'vec3 fxFire = mix(vec3(0.93, 0.28, 0.04), vec3(1.0, 0.86, 0.32), smoothstep(0.25, 0.95, fxHi));', 'diffuseColor.rgb = mix(fxFire, diffuseColor.rgb, smoothstep(0.08, 0.25, fxSat));', 'diffuseColor.a *= smoothstep(0.06, 0.45, fxHi);'].join(String.fromCharCode(10))); };
      t.customProgramCacheKey = () => 'wa3d-fire';
      t.name = mt.name; return t;
    };
    const toon = (mt) => {
      // (a body marked see-through though it is solid, as Mewtwo's: drawn solid, its cut-outs kept)
      const solid = mt.transparent && (mt.opacity ?? 1) >= 0.99;
      const t = new THREE.MeshToonMaterial({ map: mt.map || null, color: mt.color ? mt.color.clone() : new THREE.Color(1, 1, 1), gradientMap: TOON_RAMP,
        emissive: mt.emissive ? mt.emissive.clone() : new THREE.Color(0, 0, 0), emissiveMap: mt.emissiveMap || null, emissiveIntensity: mt.emissiveIntensity ?? 1,
        transparent: mt.transparent && !solid, opacity: mt.opacity ?? 1, alphaTest: solid ? 0.45 : mt.alphaTest || 0, side: mt.side, depthWrite: solid ? true : mt.depthWrite });
      t.name = mt.name;
      if (pal) {
        // (in its shiny colours: each colour near one of its usual ones takes that one's shiny shift, its shading kept)
        const R = Array.from({ length: 12 }, (_, i) => (pal[i] ? pal[i].reg : new THREE.Vector3(9, 9, 9)));
        const S = Array.from({ length: 12 }, (_, i) => (pal[i] ? pal[i].sh : new THREE.Vector3(9, 9, 9)));
        t.onBeforeCompile = (sh) => {
          sh.uniforms.uPalR = { value: R }; sh.uniforms.uPalS = { value: S };
          const NL = String.fromCharCode(10);
          sh.fragmentShader = ['uniform vec3 uPalR[12]; uniform vec3 uPalS[12];',
            'vec3 waHsv(vec3 c) { vec4 K = vec4(0.0, -1.0 / 3.0, 2.0 / 3.0, -1.0); vec4 p = mix(vec4(c.bg, K.wz), vec4(c.gb, K.xy), step(c.b, c.g)); vec4 q = mix(vec4(p.xyw, c.r), vec4(c.r, p.yzx), step(p.x, c.r)); float d = q.x - min(q.w, q.y); return vec3(abs(q.z + (q.w - q.y) / (6.0 * d + 1e-10)), d / (q.x + 1e-10), q.x); }',
            'vec3 waRgb(vec3 c) { vec3 p = abs(fract(c.xxx + vec3(1.0, 2.0 / 3.0, 1.0 / 3.0)) * 6.0 - 3.0); return c.z * mix(vec3(1.0), clamp(p - 1.0, 0.0, 1.0), c.y); }',
            ''].join(NL) + sh.fragmentShader.replace('#include <map_fragment>', ['#include <map_fragment>',
            '{ vec3 ps = pow(max(diffuseColor.rgb, vec3(0.0)), vec3(1.0 / 2.2)); vec3 ph = waHsv(ps); float bw = 0.0; vec3 pr = vec3(0.0), pt = vec3(0.0);',
            '  for (int i = 0; i < 12; i++) { vec3 r = uPalR[i]; float w;',
            '    if (r.y > 0.25 && ph.y > 0.18) { float dh = abs(ph.x - r.x); dh = min(dh, 1.0 - dh); w = 1.0 - smoothstep(0.06, 0.15, dh); }',
            '    else if (r.y <= 0.25 && ph.y <= 0.25) { w = 1.0 - smoothstep(0.18, 0.42, abs(ph.z - r.z)); } else { w = 0.0; }',
            '    if (w > bw + 0.05) { bw = w; pr = r; pt = uPalS[i]; } }',
            '  if (bw > 0.0) { float pv = clamp(ph.z * (pt.z + 0.05) / (pr.z + 0.05), 0.0, 1.0); vec3 nh = pr.y <= 0.25 && pt.y > 0.25 ? vec3(pt.x, pt.y, clamp(max(pv, pt.z * 0.55), 0.0, 1.0)) : vec3(fract(ph.x + pt.x - pr.x), clamp(ph.y * (pt.y + 0.05) / (pr.y + 0.05), 0.0, 1.0), pv);',
            '    diffuseColor.rgb = mix(diffuseColor.rgb, pow(waRgb(nh), vec3(2.2)), bw); } }'].join(NL));
        };
        t.customProgramCacheKey = () => 'wa3d-shiny';
      }
      return t;
    };
    const conv = src.map((mt) => (isFx(mt) ? fx(mt) : toon(mt)));
    m.material = Array.isArray(m.material) ? conv : conv[0];
    if (src.some(isFx)) m.renderOrder = 3;
    // its ink outline: the same shape, a little larger, drawn from inside in dark ink; none round fire, nor round a
    // two-sided sheet with see-through bits (feathers, a mane: its inside would show as a black sheet)
    const inked = (mt) => !isFx(mt) && !(cutOf(mt) && mt.side === THREE.DoubleSide);
    if (m.geometry && m.geometry.attributes.normal && src.some(inked) && !conv.every((t) => t.transparent)) {
      m.geometry.computeBoundingBox();
      const gb = m.geometry.boundingBox, span = Math.max(gb.max.x - gb.min.x, gb.max.y - gb.min.y, gb.max.z - gb.min.z);
      const out = Math.max(1e-5, span * 0.011);
      const inkOf = (mt) => {
        if (!inked(mt)) return new THREE.MeshBasicMaterial({ visible: false });
        const cut = cutOf(mt), ink = new THREE.MeshBasicMaterial({ color: 0x17141f, side: THREE.BackSide, map: cut ? mt.map : null, alphaTest: cut ? 0.45 : 0 });
        ink.onBeforeCompile = (sh) => { sh.uniforms.uOutT = { value: out }; sh.vertexShader = 'uniform float uOutT;' + String.fromCharCode(10) + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>' + String.fromCharCode(10) + 'transformed += normalize(normal) * uOutT;'); };
        ink.customProgramCacheKey = () => (cut ? 'wa3d-ink-cut' : 'wa3d-ink');
        return ink;
      };
      const ink = Array.isArray(m.material) ? src.map(inkOf) : inkOf(src[0]);
      const o = m.isSkinnedMesh ? new THREE.SkinnedMesh(m.geometry, ink) : new THREE.Mesh(m.geometry, ink);
      if (m.isSkinnedMesh) o.bind(m.skeleton, m.bindMatrix);
      o.position.copy(m.position); o.quaternion.copy(m.quaternion); o.scale.copy(m.scale);
      o.frustumCulled = false; o.userData.ink = true; o.renderOrder = -1;
      m.parent.add(o);
      if (o2max) {
        // Release 33b (the owner: "Dynamax should appear dynamax not just ordinary pokemon version only bigger"): the
        // Dynamax energy, a red glow pulsing round its whole body.
        const U2 = { value: span * 0.05 };
        const glow = new THREE.MeshBasicMaterial({ color: 0xff2a55, side: THREE.BackSide, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false });
        glow.onBeforeCompile = (sh) => { sh.uniforms.uOutT = U2; sh.vertexShader = 'uniform float uOutT;' + String.fromCharCode(10) + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>' + String.fromCharCode(10) + 'transformed += normalize(normal) * uOutT;'); };
        glow.customProgramCacheKey = () => 'wa3d-dmax';
        const g2 = m.isSkinnedMesh ? new THREE.SkinnedMesh(m.geometry, glow) : new THREE.Mesh(m.geometry, glow);
        if (m.isSkinnedMesh) g2.bind(m.skeleton, m.bindMatrix);
        g2.position.copy(m.position); g2.quaternion.copy(m.quaternion); g2.scale.copy(m.scale);
        g2.frustumCulled = false; g2.userData.ink = true; g2.userData.noMeasure = true; g2.renderOrder = 2;
        m.parent.add(g2);
        glows.push({ U: U2, base: span * 0.05, mat: glow });
      }
    }
  }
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
    // (release 31b, from the study of every model: its feet must be at the bottom. A model is turned only when its feet
    // are clearly not at the bottom as it comes, and another way up puts them right at the bottom; the head of one so
    // turned then points forward.)
    if (feet.length) {
      const bb0 = boxOf(model);
      const lowAlong = (u) => { const lo = Math.min(u.x * (u.x > 0 ? bb0.min.x : bb0.max.x), 0) + Math.min(u.y * (u.y > 0 ? bb0.min.y : bb0.max.y), 0) + Math.min(u.z * (u.z > 0 ? bb0.min.z : bb0.max.z), 0); return lo; };
      const feetLow = (u) => {
        const ext = Math.abs(u.x) * (bb0.max.x - bb0.min.x) + Math.abs(u.y) * (bb0.max.y - bb0.min.y) + Math.abs(u.z) * (bb0.max.z - bb0.min.z);
        const lo = u.x * (u.x > 0 ? bb0.min.x : bb0.max.x) + u.y * (u.y > 0 ? bb0.min.y : bb0.max.y) + u.z * (u.z > 0 ? bb0.min.z : bb0.max.z);
        return (Math.min(...feet.map((f) => f.pos.dot(u))) - lo) / Math.max(1e-6, ext);
      };
      void lowAlong;
      const own = feetLow(new THREE.Vector3(0, 1, 0));
      if (own > 0.3) {
        let best = null, bestLow = 1;
        for (const v of [[0, -1, 0], [1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1]]) { const u = new THREE.Vector3(...v), fl = feetLow(u); if (fl < bestLow) { bestLow = fl; best = u; } }
        if (best && bestLow < 0.12) {
          fix.setFromUnitVectors(best, new THREE.Vector3(0, 1, 0));
          const hipB = find('hips', 0)[0] || find('hips')[0] || find('spine')[0], headB = find('head')[0];
          if (hipB && headB) { const a1 = headB.pos.clone().sub(hipB.pos).applyQuaternion(fix), a2 = a1.clone(); a2.y = 0; if (a2.length() > 0.6 * a1.length() && a2.lengthSq() > 1e-8) { /* (only one whose body runs level) */ a2.normalize(); fix.premultiply(new THREE.Quaternion().setFromUnitVectors(a2, new THREE.Vector3(0, 0, 1))); } }
        }
      }
    }
    // A snake or worm with no legs, stood on end (its body far taller than wide): laid along the ground, head forward.
    if (!feet.length && !find('thigh').length && !find('leg').length) {
      const bb = boxOf(model), dm = new THREE.Vector3().subVectors(bb.max, bb.min);
      if (dm.y > 2.2 * Math.max(dm.x, dm.z, 1e-6)) {
        const hb = find('head')[0], headUp = hb ? hb.pos.y > (bb.min.y + bb.max.y) / 2 : true;
        fix.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), headUp ? Math.PI / 2 : -Math.PI / 2));
        var laid = true; // eslint-disable-line no-var
      }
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
  // Release 31b (the owner: "females shouldnt have ribbons they just need to be less muscular more feminine than their
  // male counterparts for example, female charizard is smaller than male charizard and wider hips, narrower shoulders
  // and wings, male charizards similar. applie concept to all"): a female has slimmer, less muscular arms and
  // shoulders, smaller wings and wider hips (and is smaller: static/wild-stage.js `tallOf`); a male is as his kind is,
  // a touch broader and more muscular. (A model with no skeleton: the same, by its body's shape as it is drawn.)
  const gArm = female ? 0.86 : male ? 1.06 : 1, gHip = female ? 1.14 : male ? 0.97 : 1, gWing = female ? 0.86 : male ? 1.05 : 1;
  sc([...find('arm'), ...find('shoulder')], limb * gArm, limb * (female ? 0.94 : 1), limb * gArm);
  sc(find('thigh'), limb * (female ? 1.04 : male ? 1.03 : 1), limb, limb * (female ? 1.04 : male ? 1.03 : 1));
  sc(find('wing').filter((q) => !q.b.parent || !q.b.parent.isBone || kindOf(q.b.parent.name || '').k !== 'wing'), gWing, gWing, gWing);
  if (up === 'spe') sc([...find('leg')], 0.92, 1.16, 0.92);
  if (head) sc([head], up === 'spa' ? 1.15 : 1, up === 'spa' ? 1.15 : 1, up === 'spa' ? 1.15 : 1);
  const bulk = (up === 'def' ? 1.22 : up === 'spe' ? 0.9 : up === 'spd' ? 1.08 : 1) * (T.build || 1);
  if (hips) {
    sc([hips], bulk * gHip, 1, bulk * gHip);
    // (wider hips only: the body above them is kept as it was)
    for (const c of hips.b.children) { const q = bones.find((y) => y.b === c); if (q && (q.k === 'spine' || q.k === 'neck' || q.k === 'head')) q.b.scale.set(q.restS.x / gHip, q.restS.y, q.restS.z / gHip); }
  }
  find('spine').forEach((q) => q.b.scale.set(q.restS.x * Math.sqrt(bulk), q.restS.y, q.restS.z * Math.sqrt(bulk) * (up === 'spd' ? 1.1 : 1)));
  for (const x of bones) x.shape = x.b.scale.clone();

  // ---- its posture, from its manner
  const temper = T.temper, g = T.g;
  const P = { lean: 0, rear: 0, head: 0, headYaw: 0, jaw: 0, arms: 0, armsIn: 0, slump: 0 };
  // (rearing up is for one that goes on all fours: by its kind's shape when known, else by its skeleton)
  const fours = o.shape ? ['quadruped', 'squiggle', 'legs', 'armor', 'heads'].includes(o.shape) && upright < 0.55 : upright < 0.55;
  if (temper === 'fierce') Object.assign(P, { lean: 0.22, head: 0.18, jaw: 0.22, arms: 0.55, rear: fours ? Math.acos(Math.max(-1, Math.min(1, upright))) * 0.8 : 0 });
  else if (temper === 'proud') Object.assign(P, { lean: -0.18, head: -0.32, arms: -0.25, rear: fours ? Math.acos(Math.max(-1, Math.min(1, upright))) * 0.45 : 0 });
  else if (temper === 'lazy') Object.assign(P, { lean: fours ? 0.12 : 0.3, head: 0.55, slump: 1, arms: -0.35 });
  else if (temper === 'timid') Object.assign(P, { lean: -0.12, head: 0.38, headYaw: 0.45, armsIn: 0.55 });
  else if (temper === 'lively') Object.assign(P, { head: -0.1, arms: 0.3 });
  else if (temper === 'calm') Object.assign(P, { head: -0.05 });
  else Object.assign(P, { lean: 0.05 });

  const tmp = new THREE.Quaternion();
  const turn = (x, axis, a) => { if (!a) return; const ax = axis.clone().applyQuaternion(fixInv).applyQuaternion(x.pq).normalize(); tmp.setFromAxisAngle(ax, a); x.b.quaternion.premultiply(tmp); };
  // Its natural rest (release 31b, from the study of every model: some come in the modeller's pose): arms held straight
  // out sideways are lowered to its sides; a long straight tail is given a curl; a laid snake or worm curves in an S.
  const base = [];
  {
    const dirOf = (x, want) => { const kids = bones.filter((y) => y.b.parent === x.b); const kid = kids.find((y) => y.k === want) || kids.sort((a, b) => b.pos.distanceTo(x.pos) - a.pos.distanceTo(x.pos))[0]; return kid && kid.pos.distanceTo(x.pos) > 1e-6 ? kid.pos.clone().sub(x.pos).normalize() : null; };
    // (an arm held out sideways: from the arm toward its forearm, or the shoulder toward the arm)
    for (const q of find('arm')) { const dv = dirOf(q, 'forearm'); if (dv && Math.abs(dv.y) < 0.4 && Math.abs(dv.x) > 0.65) base.push([q, Z, -Math.sign(dv.x) * 1.05]); }
    if (tails.length >= 3) {
      const d0 = dirOf(tails[0]), d1 = dirOf(tails[tails.length - 2]);
      if (d0 && d1 && d0.dot(d1) > 0.95) tails.forEach((q, i) => base.push([q, X, 0.16 + i * 0.01]));
    }
    if (typeof laid !== 'undefined' && laid) [...find('spine'), ...tails].forEach((q, i) => base.push([q, Y, Math.sin(i * 0.9) * 0.45]));
  }
  function pose(dyn) {
    for (const x of bones) x.b.quaternion.copy(x.rest);
    for (const [q, ax, a] of base) turn(q, ax, a);
    const d = dyn || {};
    const lean = P.lean + (d.lean || 0), rear = P.rear * (d.rearK ?? 1);
    // rearing up on its hind legs: its whole body turns up about its hips, its thighs stay under it (a model with no
    // skeleton leans, slumps and nods with its whole body)
    rearG.rotation.x = -rear + (bones.length ? 0 : lean * 0.6 + (P.head + (d.head || 0)) * 0.25);
    if (hips) turn(hips, X, lean * 0.5);
    find('thigh').forEach((q) => turn(q, X, rear + (d.walk || 0) * 0.5 * (q.side || 1)));
    if (d.walk) find('leg').forEach((q) => turn(q, X, Math.max(0, -(d.walk || 0) * (q.side || 1)) * 0.45));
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

  // Release 33b: the Dynamax cloud crown, dark red clouds turning over its head, and red sparks rising round it.
  let crown = null;
  if (o2max) {
    crown = new THREE.Group(); crown.userData.noMeasure = true;
    const puff = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'); const r = g.createRadialGradient(28, 26, 2, 32, 32, 31); r.addColorStop(0, 'rgba(255,110,140,1)'); r.addColorStop(0.3, 'rgba(190,20,55,0.95)'); r.addColorStop(0.7, 'rgba(95,0,25,0.85)'); r.addColorStop(1, 'rgba(60,0,15,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();
    for (let i = 0; i < 11; i++) {
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: puff, transparent: true, depthWrite: false, opacity: 0.95 }));
      const a = (i / 11) * Math.PI * 2, r = 0.16 + (i % 3) * 0.06;
      sp.position.set(Math.cos(a) * r, (i % 3) * 0.04 + (i % 2) * 0.03, Math.sin(a) * r); sp.scale.setScalar(0.16 + (i % 4) * 0.045);
      sp.userData.noMeasure = true; crown.add(sp);
    }
    crown.position.set(0, size.y * 1.0 + 0.08, 0);
    pivot.add(crown);
    for (let i = 0; i < 10; i++) {
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: puff, transparent: true, depthWrite: false, opacity: 0.8, blending: THREE.AdditiveBlending }));
      sp.scale.setScalar(0.06); sp.userData.noMeasure = true; sp.userData.spark = { a: (i / 10) * Math.PI * 2, k: (i * 0.37) % 1 };
      pivot.add(sp); glows.push({ spark: sp });
    }
  }
  // How it is moving on the map (release 33b): walking (its legs step, its arms swing) or flying (its wings open and
  // beat); in battle it stands.
  const gait = { moving: false, fly: false, speed: 1 };

  const worn = []; // (things worn by a model with no skeleton, moved with its bend)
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

  // ---- a model with no skeleton (release 31b: 416 of them, Snorlax among them): its body bends as it is drawn, so
  // it still breathes, leans in its manner, sways, squashes and stretches, rather than moving like a statue.
  const U = bones.length ? null : { uUp: { value: new THREE.Vector3() }, uFwd: { value: new THREE.Vector3() }, uSide: { value: new THREE.Vector3() }, uC: { value: new THREE.Vector3() }, uY0: { value: 0 }, uH: { value: 1 }, uBend: { value: 0 }, uSway: { value: 0 }, uBreath: { value: 0 }, uSquash: { value: 0 } };
  if (U) {
    pivot.updateMatrixWorld(true);
    model.traverse((m) => {
      if (!m.isMesh || !m.geometry) return;
      const wq = new THREE.Quaternion(); m.getWorldQuaternion(wq); const iq = wq.clone().invert();
      m.geometry.computeBoundingBox(); const gb = m.geometry.boundingBox;
      const up = new THREE.Vector3(0, 1, 0).applyQuaternion(iq).normalize();
      const own = { uUp: { value: up }, uFwd: { value: new THREE.Vector3(0, 0, 1).applyQuaternion(iq).normalize() }, uSide: { value: new THREE.Vector3(1, 0, 0).applyQuaternion(iq).normalize() }, uC: { value: gb.getCenter(new THREE.Vector3()) } };
      let lo = Infinity, hi = -Infinity;
      for (const cx of [gb.min.x, gb.max.x]) for (const cy of [gb.min.y, gb.max.y]) for (const cz of [gb.min.z, gb.max.z]) { const d = up.x * cx + up.y * cy + up.z * cz; lo = Math.min(lo, d); hi = Math.max(hi, d); }
      own.uY0 = { value: lo }; own.uH = { value: Math.max(1e-6, hi - lo) };
      // (a humanoid held in the modeller's pose, arms straight out: where its shoulders are, and how wide its body is,
      // so its arms can be swung down to its sides as it is drawn)
      own.uDroop = { value: 0 }; own.uW0 = { value: 1e9 }; own.uHs = { value: 1 };
      if (o.shape === 'humanoid' && m.geometry.attributes.position) {
        const P3 = m.geometry.attributes.position, side = own.uSide.value, cc = own.uC.value, bins = new Array(12).fill(0), H0 = hi - lo;
        for (let i = 0; i < P3.count; i += 1) {
          const x = P3.getX(i) - cc.x, y = P3.getY(i) - cc.y, z = P3.getZ(i) - cc.z;
          const hN = ((x + cc.x) * up.x + (y + cc.y) * up.y + (z + cc.z) * up.z - lo) / Math.max(1e-6, H0);
          const sd = Math.abs(x * side.x + y * side.y + z * side.z), b = Math.max(0, Math.min(11, Math.floor(hN * 12)));
          if (sd > bins[b]) bins[b] = sd;
        }
        const waist = Math.max(1e-6, (bins[4] + bins[5]) / 2);
        let best = -1; for (let b = 6; b < 11; b++) if (best < 0 || bins[b] > bins[best]) best = b;
        if (best >= 0 && bins[best] > waist * 1.9) { own.uDroop.value = 1.15; own.uW0.value = waist * 1.15; own.uHs.value = (best + 0.5) / 12; }
      }
      const mats = (Array.isArray(m.material) ? m.material : [m.material]).map((mt) => {
        const c = mt.clone();
        const inkT = mt.userData && mt.userData.outline;
        c.onBeforeCompile = (sh) => {
          Object.assign(sh.uniforms, own, { uBend: U.uBend, uSway: U.uSway, uBreath: U.uBreath, uSquash: U.uSquash, uSex: { value: female ? 1 : male ? -0.3 : 0 }, uOutT: { value: inkT || 0 } });
          sh.vertexShader = 'uniform vec3 uUp; uniform vec3 uFwd; uniform vec3 uSide; uniform vec3 uC; uniform float uY0; uniform float uH; uniform float uBend; uniform float uSway; uniform float uBreath; uniform float uSquash; uniform float uSex; uniform float uDroop; uniform float uW0; uniform float uHs; uniform float uOutT;' + String.fromCharCode(10) + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
            float hN = clamp((dot(transformed, uUp) - uY0) / uH, 0.0, 1.0);
            if (uDroop > 0.0) { vec3 relD = transformed - uC; float sD = dot(relD, uSide); float over = abs(sD) - uW0;
              if (over > 0.0 && hN > uHs - 0.22) { transformed -= uSide * sign(sD) * over * (1.0 - cos(uDroop)); transformed -= uUp * over * sin(uDroop); } }
            vec3 relC = transformed - uC; vec3 flatC = relC - uUp * dot(relC, uUp);
            transformed += flatC * uBreath * 4.0 * hN * (1.0 - hN);
            transformed += flatC * uSex * ((1.0 - hN) * (1.0 - hN) * 0.22 - hN * hN * 0.16);
            transformed += (uFwd * uBend + uSide * uSway) * uH * hN * hN;
            transformed += uUp * (dot(transformed, uUp) - uY0) * uSquash;
            transformed += normalize(normal) * uOutT;`);
        };
        c.customProgramCacheKey = () => (inkT ? 'wa3d-bend-ink' : 'wa3d-bend');
        return c;
      });
      m.material = Array.isArray(m.material) ? mats : mats[0];
    });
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
    // walking: its legs step and its arms swing with them; flying: its wings beat wide (release 33b)
    if (gait.fly) { d.wing = Math.sin(t * 9) * 0.75; d.lean += 0.18; hop += Math.sin(t * 9) * 0.02; }
    else if (gait.moving) { const ph = t * 7.5 * gait.speed; d.walk = Math.sin(ph); d.swing += Math.sin(ph) * 0.35; hop += Math.abs(Math.sin(ph)) * 0.035; }
    if (crown) {
      crown.rotation.y = t * 0.9;
      crown.children.forEach((c2, i) => { c2.material.opacity = 0.75 + 0.25 * Math.sin(t * 2 + i); });
      for (const gl of glows) {
        if (gl.U) { gl.U.value = gl.base * (1 + 0.35 * Math.sin(t * 3.2)); gl.mat.opacity = 0.38 + 0.2 * Math.sin(t * 3.2); }
        else if (gl.spark) { const q = (t * 0.45 + gl.spark.k) % 1; gl.spark.a += 0.004; gl.spark.position.set(Math.cos(gl.spark.a) * 0.42, q * size.y * 1.1, Math.sin(gl.spark.a) * 0.42); gl.spark.material.opacity = Math.sin(q * Math.PI) * 0.85; }
      }
    }
    pose(d);
    if (U) {
      // its whole body leans, breathes, sways and squashes (a model with no skeleton)
      U.uBend.value = Math.max(-0.28, Math.min(0.28, (P.lean + (d.lean || 0)) * 0.4 + (P.head + (d.head || 0)) * 0.08 - P.rear * 0.2 + lunge * 0.25));
      U.uSway.value = (d.tilt || 0) * 0.5 + Math.sin(t * 0.9 * w + seed(5) * 6) * 0.03 + (d.spineYaw || 0) * 0.3;
      U.uBreath.value = (d.breath || 0) * 1.6 + (d.chest || 0) * 0.8;
      U.uSquash.value = Math.max(-0.16, (temper === 'lazy' ? -0.06 : temper === 'proud' ? 0.04 : 0) + (hop > 0.02 ? 0.06 : 0) - sink * 0.3 + Math.sin(t * 2.2 * w) * 0.012);
      // (what it wears goes with its body's bend: at its top, as far as its top leans)
      for (const it of worn) it.o.position.set(it.p.x + U.uSway.value * 0.9, it.p.y * (1 + U.uSquash.value), it.p.z + U.uBend.value * 0.9);
    }
    pivot.position.set(0, hop - sink * 0.15, lunge);
    pivot.userData.spin = spin;
  }
  // (for the study of every model: its skeleton and how it stands)
  const info = (() => {
    pivot.updateMatrixWorld(true);
    const all = boxOf(model), h = Math.max(1e-6, all.max.y - all.min.y);
    const feet = find('foot').map((f) => new THREE.Vector3().setFromMatrixPosition(f.b.matrixWorld));
    const feetLow = feet.length ? Math.min(...feet.map((v) => (v.y - all.min.y) / h)) : null;
    return { laid: typeof laid !== 'undefined' && !!laid, bones: bones.length, feet: feet.length, feetLow, wings: find('wing').length, legs: find('leg').length + find('thigh').length, tails: tails.length, fixed: fix.w < 0.999, upright, size: [size.x, size.y, size.z].map((v) => Math.round(v * 100) / 100) };
  })();
  return { pivot, model, size, frame, play, bones: bones.length, info, gait };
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

const YAW = { front: -0.6, back: Math.PI - 0.6, menu: -0.35, map: -1.1 };
async function view(canvas, o) {
  const m = await build(o);
  const scene = new THREE.Scene();
  // (release 31e: lit for cel shading: a soft fill so its colours stay true, and one clear light from above in front
  // that makes the crisp shadow bands)
  scene.add(new THREE.AmbientLight(0xffffff, 1.05));
  const key = new THREE.DirectionalLight(0xffffff, 2.0); key.position.set(-1.5, 3.5, 3); scene.add(key);
  scene.add(m.pivot);
  let yaw = YAW[o.side] ?? YAW.front;
  m.pivot.rotation.y = yaw;
  if (o.tip) { m.pivot.rotation.order = 'YXZ'; m.pivot.rotation.x = o.tip[0]; m.pivot.rotation.z = o.tip[1] || 0; } // (the study: seen tipped over)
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
    setYaw: (y) => { yaw = y; },
    dispose: () => { views.delete(v); canvas.remove(); },
    // where its body is in the picture (for sizing and aiming): its feet, its top, its sides
    box: () => {
      // drawn once at 512 × 512 and its solid pixels found: exactly where its body is, whatever its pose
      const r = renderer(), S = 512, sz = r.getSize(new THREE.Vector2());
      if (sz.x < S || sz.y < S) r.setSize(Math.max(sz.x, S), Math.max(sz.y, S), false);
      v.step(performance.now());
      const hid = []; scene.traverse((x) => { if (x.userData.noMeasure && x.visible) { x.visible = false; hid.push(x); } });
      r.setViewport(0, 0, S, S); r.setScissor(0, 0, S, S); r.setScissorTest(true); r.clear(); r.render(scene, camera);
      for (const x of hid) x.visible = true;
      const c2 = document.createElement('canvas'); c2.width = c2.height = 128;
      const g2 = c2.getContext('2d', { willReadFrequently: true }); g2.drawImage(r.domElement, 0, r.domElement.height - S, S, S, 0, 0, 128, 128);
      const d = g2.getImageData(0, 0, 128, 128).data;
      let x0 = 128, y0 = 128, x1 = -1, y1 = -1;
      for (let y = 0; y < 128; y++) for (let x = 0; x < 128; x++) if (d[(y * 128 + x) * 4 + 3] > 30) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
      if (x1 < 0) return { x0: 0, y0: 0, x1: S, y1: S, w: S, h: S, empty: true };
      return { x0: x0 * 4, y0: y0 * 4, x1: (x1 + 1) * 4, y1: (y1 + 1) * 4, w: S, h: S };
    },
  };
  // (release 33a: its shading made ready before it is shown, or it can stay invisible for seconds on a slow device)
  try { const r = renderer(); if (r.compileAsync) await r.compileAsync(scene, camera); } catch (_) { /* drawn as it comes */ }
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
  // (its first drawings can come out empty or in part while its look is still being prepared: measured once it is
  // really drawn, the same three times running; release 33a: until then the battle keeps its moving picture, and if it
  // is never drawn the 3D one isn't used)
  const measure = v.box;
  {
    const t0 = performance.now(); let prev = null, same = 0, kept = null;
    while (!kept && performance.now() - t0 < 12000) {
      const b = measure(), ok = !b.empty && b.y1 - b.y0 >= 24 && b.x1 - b.x0 >= 12;
      if (ok && prev && Math.abs((b.y1 - b.y0) - (prev.y1 - prev.y0)) <= 10 && Math.abs((b.x1 - b.x0) - (prev.x1 - prev.x0)) <= 10) { if (++same >= 2) kept = b; } else same = 0;
      prev = ok ? b : null;
      await new Promise((r) => setTimeout(r, ok ? 70 : 140));
    }
    if (!kept) { v.dispose(); throw new Error('not drawn'); }
    v.box = () => kept;
    // (looked at again a little later: if it has grown since, as a part still being prepared came in, sized anew)
    for (const ms of [1500, 4000]) setTimeout(() => { if (!v.alive()) return; const b = measure(); if (!b.empty && (b.y1 - b.y0 > (kept.y1 - kept.y0) * 1.1 || b.x1 - b.x0 > (kept.x1 - kept.x0) * 1.1)) { kept = b; if (v.onbox) v.onbox(); } }, ms);
  }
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
    if (px > 0 && Math.abs(Math.min(1000, px) - canvas.width) > 2) { canvas.width = canvas.height = Math.min(1000, px); } // (release 33a: 1,000 at most: larger ones ran a phone out of drawing memory)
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
  // how it stands, from its model: 'walk' (on the ground), 'fly' (off it, in flight) or 'float'
  const I = v.model.info || {};
  v.stance = (kind) => {
    const grounded = I.feet > 0 && I.feetLow != null && I.feetLow < 0.12;
    if (kind === 'fly') return grounded ? 'walk' : 'fly';
    if (kind === 'float') return grounded ? 'walk' : 'float';
    if (!I.feet && !I.legs && !I.laid && I.bones > 0 && kind !== 'swim' && kind !== 'serpent') return I.wings ? 'fly' : kind;
    return kind;
  };
  return v;
}

// ---------------------------------------------------------------- in the menus: a picture of its own
function mount(canvas, o) {
  const dpr = Math.min(2.5, Math.max(1, window.devicePixelRatio || 1));
  const size = () => { const r = canvas.getBoundingClientRect(); const px = Math.round(Math.max(r.width, r.height, 120) * dpr); if (px !== canvas.width) canvas.width = canvas.height = Math.min(900, px); };
  canvas.width = canvas.height = 320;
  return view(canvas, o).then((v) => { v.attached = true; requestAnimationFrame(size); const iv = setInterval(() => { if (!canvas.isConnected) { clearInterval(iv); v.dispose(); } else size(); }, 1500); return v; });
}

// ---------------------------------------------------------------- on the map (release 33b)
// The owner: "Buddy mega and mega walkers still look like still images that are being dragged around and flipping like
// thin papers and very small ... Some npc flying pokemon dont even open their wings ... make sure all of pokemon in all
// regions must improve visually". A Pokémon on the map is its 3D model too: drawn small into a picture of its own,
// turned the way it walks, its legs stepping, its wings open and beating when it flies; kept while it is on screen
// (at most a dozen at a time; the rest keep their moving pictures).
// Release 34b (the owner: "my buddy charizard went back to being little ... some npcs went back to still images"): the
// places go by priority (the Buddy and the one carrying the trainer first, then a wild Pokémon met, then the rest); a
// lower one gives its place up to a higher, never the other way; sixteen at a time; each picture as sharp as it is
// drawn (`o.px`). (It was the first twelve drawn each frame: on a busy map the Buddy could lose its place.)
const sprites = new Map();
const MAP_PX = 200, MAP_MAX = 16;
const isLive = (x, now) => !x.out && now - x.seen < 1500;
const stats = { live: 0, refused: 0 };
function sprite(o) {
  const px = o.px || MAP_PX, prio = o.prio || 0;
  const key = `${o.url}|${o.key || ''}|${o.max ? 1 : 0}|${px}`;
  const now = performance.now();
  let s = sprites.get(key);
  if (!(s && isLive(s, now))) {
    const live = [...sprites.values()].filter((x) => x !== s && isLive(x, now));
    if (live.length >= MAP_MAX) {
      const victim = live.filter((x) => x.prio < prio).sort((a, b) => a.prio - b.prio || a.seen - b.seen)[0];
      if (!victim) { stats.refused++; return null; }
      victim.out = true;
    }
  }
  if (s) {
    s.seen = now; s.out = false; s.prio = prio;
    if (s.v && !views.has(s.v)) { views.add(s.v); wake(); }
    return s;
  }
  if (sprites.size >= MAP_MAX * 3) { let old = null; for (const [k2, x] of sprites) if (!isLive(x, now) && (!old || x.seen < old[1].seen)) old = [k2, x]; if (old) { if (old[1].v) old[1].v.dispose(); sprites.delete(old[0]); } }
  const canvas = document.createElement('canvas'); canvas.width = canvas.height = px;
  s = { ready: false, seen: now, canvas, box: null, failed: false, prio, out: false };
  sprites.set(key, s);
  view(canvas, Object.assign({}, o, { side: 'map' })).then(async (v) => {
    v.attached = true; v.alive = () => isLive(s, performance.now());
    let prev = null, kept = null;
    for (let i = 0; i < 60 && !kept; i++) { const b = v.box(); if (!b.empty && prev && Math.abs((b.y1 - b.y0) - (prev.y1 - prev.y0)) <= 10) kept = b; prev = b.empty ? null : b; await new Promise((r) => setTimeout(r, 90)); }
    if (!kept) { v.dispose(); s.failed = true; s.why = prev ? 'unsteady' : 'not drawn'; return; }
    const k = px / 512;
    s.box = { x0: kept.x0 * k, y0: kept.y0 * k, x1: kept.x1 * k, y1: kept.y1 * k };
    s.v = v; s.ready = true;
    s.set = (g) => { v.model.gait.moving = !!g.moving; v.model.gait.fly = !!g.fly; v.model.gait.speed = g.speed || 1; if (g.yaw != null) v.setYaw(g.yaw); };
  }, (e) => { s.failed = true; s.why = String(e && e.message || e).slice(0, 60); });
  return s;
}

// (the study of every model: build one and report its skeleton and how it stands)
async function audit(url) { const m = await build({ url, traits: null }); return m.info; }
window.WA3D = { battle, mount, PH, audit, sprite, palette: shinyPalette, lost: () => lost, mapStats: () => { const now = performance.now(); stats.live = [...sprites.values()].filter((x) => isLive(x, now)).length; return Object.assign({}, stats, { failed: [...sprites].filter(([, x]) => x.failed).map(([k, x]) => `${k.split('/').pop()} ${x.why || ''}`), waiting: [...sprites].filter(([, x]) => !x.ready && !x.failed).map(([k]) => k.split('/').pop()) }); } };
