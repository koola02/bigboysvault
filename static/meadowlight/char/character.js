// MEADOWLIGHT — characters (Tutorial Parts 7-9). createCharacter(appearance) assembles a person from the molds:
//   body (mold.js) + head and drawn face (face.js) + hair (hair.js) + clothes (wardrobe.js) on ONE shared skeleton,
//   animated by anim.js. Draw calls per character: body, head/face, hair, clothes (+1 for a held prop) = 4-5.
//
// THE APPEARANCE (saved with the player profile; JSON, version 1)
// {
//   v: 1,
//   body:    { type: 'female'|'male'|'girl'|'boy', build: (female) slim|average|athletic|curvy|short|tall,
//              (male) slim|average|muscular|heavyset|short|tall, (girl/boy) young|older },
//   sliders: { height, shoulders, chest, waist, hips, armLength, legLength, headSize, neck, hands, feet, weight }
//            each -1 .. 1 (0 = the build's own value; see mold.js SLIDERS for the ranges),
//   face:    { shape: oval|round|heart|squareSoft, jaw, cheeks, chin, forehead (-1..1),
//              eyes: round|almond|gentle|sharp|sleepy|sparkly|cat|smiling, eyeSize (-1..1),
//              brows: soft|straight|arched|thick|thin|angled|short, nose: dot|line|button|hook|soft,
//              mouth: small|smile|cat|open|pout|smirk|flat|grin, ears: round|pointed|small },
//   colors:  { skin (SKIN swatch), eyes (EYES), hair (HAIR), hairTip? (HAIR, optional ombre), lips (LIP), blush },
//   hair:    { style: one of hair.js HAIRSTYLES, fringe?: auto|blunt|side|parted|wispy|none },
//   outfit:  { top, bottom, dress, outer, shoes, hat, bag, glasses, jewelry }  (wardrobe ids or null; a 'set' item
//            such as pajamas or overalls goes in `dress` and replaces top and bottom),
//   outfitColors: { slot: hex | [hex, hex, hex] }   (only for colorable items; palette CLOTH swatches)
// }
import * as THREE from 'three';
import { bodyParams, moldParts, buildBody, createSkeleton, setRestBones, setBodyRegions, toonCharMat, torsoCollider, BODY_TYPES, SLIDERS } from './mold.js';
import { createFace, FACE_SHAPES, EYE_SHAPES, BROW_SHAPES, NOSE_SHAPES, MOUTH_SHAPES, EAR_SHAPES, EXPRESSIONS } from './face.js';
import { buildHair, HAIRSTYLES, FRINGES } from './hair.js';
import { WARDROBE, WARDROBE_BY_ID, outfitGeometry, SLOTS } from './wardrobe.js';
import { createAnimator, ACTIONS } from './anim.js';
import { mlMat } from '../core/materials.js';
import { rng, hashStr } from '../core/noise.js';
import { SKIN, HAIR, EYES, LIP, BLUSH, CLOTH } from '../core/palette.js';

const PIVOT = [0, 0.2, -0.1];
const clone = (o) => JSON.parse(JSON.stringify(o));

// ------------------------------------------------------------------------------------------------ defaults
export const DEFAULT_APPEARANCES = {
  female: { v: 1, body: { type: 'female', build: 'average' }, sliders: {},
    face: { shape: 'oval', eyes: 'round', eyeSize: 0.2, brows: 'soft', nose: 'dot', mouth: 'smile', ears: 'round' },
    colors: { skin: SKIN[1], eyes: EYES[3], hair: HAIR[3], lips: LIP[0], blush: BLUSH }, hair: { style: 'long', fringe: 'auto' },
    outfit: { dress: 'summerDress', shoes: 'maryJanes', hat: null, jewelry: 'hairClip' }, outfitColors: { dress: [CLOTH.sky, CLOTH.white], shoes: CLOTH.brown } },
  male: { v: 1, body: { type: 'male', build: 'average' }, sliders: {},
    face: { shape: 'squareSoft', eyes: 'almond', eyeSize: -0.3, brows: 'thick', nose: 'line', mouth: 'small', ears: 'round', jaw: 0.2 },
    colors: { skin: SKIN[2], eyes: EYES[4], hair: HAIR[1], lips: LIP[3], blush: BLUSH }, hair: { style: 'sideSwept' },
    outfit: { top: 'tee', bottom: 'chinos', outer: 'cardigan', shoes: 'sneakers' }, outfitColors: { top: CLOTH.white, bottom: CLOTH.camel, outer: [CLOTH.sage, CLOTH.cream], shoes: [CLOTH.white, CLOTH.navy] } },
  girl: { v: 1, body: { type: 'girl', build: 'young' }, sliders: {},
    face: { shape: 'round', eyes: 'sparkly', eyeSize: 0.4, brows: 'short', nose: 'button', mouth: 'open', ears: 'round' },
    colors: { skin: SKIN[0], eyes: EYES[6], hair: HAIR[5], lips: LIP[3], blush: BLUSH }, hair: { style: 'twinTails' },
    outfit: { top: 'blouse', dress: 'pinafore', shoes: 'maryJanes', hat: 'ribbonBow' }, outfitColors: { dress: [CLOTH.rose, CLOTH.cream], hat: CLOTH.rose, shoes: CLOTH.red } },
  boy: { v: 1, body: { type: 'boy', build: 'young' }, sliders: {},
    face: { shape: 'round', eyes: 'round', eyeSize: 0.3, brows: 'thick', nose: 'dot', mouth: 'grin', ears: 'round' },
    colors: { skin: SKIN[3], eyes: EYES[1], hair: HAIR[0], lips: LIP[3], blush: BLUSH }, hair: { style: 'spiky' },
    outfit: { top: 'hoodie', bottom: 'shorts', shoes: 'sneakers', bag: 'backpack' }, outfitColors: { top: [CLOTH.mustard, CLOTH.cream], bottom: CLOTH.denim, shoes: [CLOTH.white, CLOTH.red] } },
};
export function normalizeAppearance(a = {}) {
  const type = a.body && BODY_TYPES[a.body.type] ? a.body.type : 'female';
  const d = DEFAULT_APPEARANCES[type];
  return {
    v: 1, body: { ...d.body, ...(a.body || {}) }, sliders: { ...(a.sliders || {}) }, face: { ...d.face, ...(a.face || {}) },
    colors: { ...d.colors, ...(a.colors || {}) }, hair: { ...d.hair, ...(a.hair || {}) },
    outfit: a.outfit ? { ...a.outfit } : { ...d.outfit }, outfitColors: { ...(a.outfit ? a.outfitColors || {} : d.outfitColors) },
  };
}

// ------------------------------------------------------------------------------------------------ NPCs: tasteful random people
// Outfits are drawn from coherent looks with harmonious colours (one main colour, one neutral, neutral shoes).
const LOOKS = {
  adult: [
    { top: ['tee', 'stripeTee', 'longTee', 'polo'], bottom: ['jeans', 'chinos', 'shorts'], outer: [null, null, 'cardigan', 'denimJacket'], shoes: ['sneakers', 'loafers'] },
    { top: ['blouse', 'sweater', 'turtleneck'], bottom: ['aLineSkirt', 'longSkirt', 'wideTrousers', 'pleatedSkirt'], outer: [null, 'cardigan'], shoes: ['maryJanes', 'loafers', 'boots'], fem: 1 },
    { dress: ['summerDress', 'sundress', 'longDress', 'shirtDress'], outer: [null, null, 'cardigan'], shoes: ['sandals', 'maryJanes'], hat: [null, 'strawHat', 'sunHat'], fem: 1 },
    { top: ['shirt', 'sweater', 'hoodie'], bottom: ['chinos', 'jeans', 'joggers'], outer: [null, 'blazer', 'denimJacket'], shoes: ['sneakers', 'loafers', 'hikingBoots'] },
    { dress: ['overalls'], shoes: ['rainBoots', 'hikingBoots'], hat: ['strawHat', 'bucketHat', null] },
  ],
  child: [
    { top: ['tee', 'stripeTee', 'hoodie'], bottom: ['shorts', 'denimShorts', 'joggers'], shoes: ['sneakers'], bag: [null, 'backpack'], hat: [null, 'cap'] },
    { top: ['blouse', 'sailor'], dress: [null, 'pinafore'], bottom: ['pleatedSkirt', 'aLineSkirt'], shoes: ['maryJanes'], hat: [null, 'ribbonBow'], fem: 1 },
    { dress: ['summerDress', 'sundress'], shoes: ['sandals', 'maryJanes'], hat: [null, 'strawHat', 'ribbonBow'], fem: 1 },
  ],
};
const MAIN = ['rose', 'coral', 'peach', 'butter', 'mustard', 'mint', 'sage', 'forest', 'sky', 'denim', 'navy', 'lilac', 'plum', 'berry', 'teal', 'red'];
const NEUTRAL = ['cream', 'white', 'camel', 'grey', 'charcoal', 'brown', 'denim', 'navy'];
export function randomAppearance(seed = 1, { type = null } = {}) {
  const r = rng(typeof seed === 'string' ? hashStr(seed) : seed), pick = (l) => l[Math.floor(r() * l.length) % l.length];
  const t = type || pick(['female', 'female', 'male', 'male', 'girl', 'boy']);
  const build = pick(BODY_TYPES[t]), child = t === 'girl' || t === 'boy', fem = t === 'female' || t === 'girl';
  const sl = {}; for (const k of ['height', 'shoulders', 'waist', 'hips', 'weight', 'headSize']) sl[k] = +((r() - 0.5) * 0.8).toFixed(2);
  const natural = r() < 0.72;
  const hairC = natural ? pick(HAIR.slice(0, 8)) : pick(HAIR.slice(8));
  const femStyles = ['long', 'longWavy', 'bob', 'ponytail', 'lowPonytail', 'twinTails', 'bun', 'braid', 'wavy', 'curtain', 'layered', 'curly', 'twinBuns', 'twinBraids', 'pixie'];
  const mascStyles = ['short', 'spiky', 'sideSwept', 'pixie', 'curly', 'layered'];
  const style = fem ? pick(femStyles) : pick(mascStyles);
  const lookList = (child ? LOOKS.child : LOOKS.adult).filter((l) => fem || !l.fem);
  const look = pick(lookList), outfit = {}, outfitColors = {};
  const main = CLOTH[pick(MAIN)], neutral = CLOTH[pick(NEUTRAL)], accent = CLOTH[pick(MAIN)];
  for (const slot of ['top', 'bottom', 'dress', 'outer', 'shoes', 'hat', 'bag']) if (look[slot]) outfit[slot] = pick(look[slot]);
  if (outfit.dress && !WARDROBE_BY_ID[outfit.dress].spec.overTop) { outfit.top = null; outfit.bottom = null; }
  if (outfit.dress && WARDROBE_BY_ID[outfit.dress].spec.overTop) outfit.bottom = null;
  // colours: tops and dresses take the main colour, bottoms and outerwear a neutral, shoes a neutral
  if (outfit.top) outfitColors.top = outfit.dress ? [CLOTH.white, neutral] : [main, neutral];
  if (outfit.dress) outfitColors.dress = [main, CLOTH.cream, accent];
  if (outfit.bottom) outfitColors.bottom = outfit.bottom === 'jeans' || outfit.bottom === 'denimShorts' ? CLOTH.denim : neutral === main ? CLOTH.cream : neutral;
  if (outfit.outer) outfitColors.outer = [r() < 0.5 ? neutral : accent, CLOTH.cream];
  if (outfit.shoes) outfitColors.shoes = [pick([CLOTH.white, CLOTH.brown, CLOTH.camel, CLOTH.charcoal, CLOTH.black]), main];
  if (outfit.hat) outfitColors.hat = [WARDROBE_BY_ID[outfit.hat].colors.includes('camel') ? CLOTH.camel : main, accent];
  if (fem && r() < 0.3) outfit.jewelry = pick(['necklace', 'hairClip', 'earrings', 'bracelet']);
  if (r() < 0.12) outfit.glasses = pick(['roundGlasses', 'squareGlasses']);
  const face = {
    shape: child ? pick(['round', 'oval', 'round']) : pick(FACE_SHAPES), jaw: +((r() - 0.5) * (fem ? 0.6 : 1)).toFixed(2), cheeks: +((r() - 0.5) * 0.8).toFixed(2), chin: +((r() - 0.5) * 0.8).toFixed(2),
    eyes: fem ? pick(['round', 'almond', 'gentle', 'sparkly', 'cat', 'smiling', 'sleepy']) : pick(['almond', 'sharp', 'gentle', 'round', 'sleepy', 'smiling']),
    eyeSize: +((r() - 0.3) * 0.8 + (child ? 0.3 : 0)).toFixed(2), brows: fem ? pick(['soft', 'arched', 'thin', 'short']) : pick(['straight', 'thick', 'angled', 'soft']),
    nose: pick(NOSE_SHAPES), mouth: pick(['small', 'smile', 'cat', 'small', 'smile', 'flat', 'pout']), ears: r() < 0.06 ? 'pointed' : pick(['round', 'small']),
  };
  return normalizeAppearance({ body: { type: t, build }, sliders: sl, face, colors: { skin: pick(SKIN), eyes: pick(EYES), hair: hairC, lips: pick(LIP), blush: BLUSH, hairTip: r() < 0.08 ? pick(HAIR.slice(8)) : undefined }, hair: { style }, outfit, outfitColors });
}

// ------------------------------------------------------------------------------------------------ the character
const QUALITY = { low: { body: 0.75, face: 'low' }, medium: { body: 0.92, face: 'medium' }, high: { body: 1.0, face: 'high' } };
export function createCharacter(appearance, { quality = 'medium' } = {}) {
  const root = new THREE.Group(); root.name = 'character';
  const Q = QUALITY[quality] || QUALITY.medium;
  const st = { a: null, P: null, parts: null, sk: null, body: null, face: null, hair: null, hairInfo: null, clothes: null, anim: null, skinMat: null, hides: new Set() };
  const api = { root, get appearance() { return clone(st.a); }, get height() { return st.P.H; }, get P() { return st.P; } };

  function bodyCtx() { return { P: st.P, parts: st.parts, F: st.face.F, hatFit: st.hairInfo && st.hairInfo.hatFit, headRest: st.sk.restM.head, pivot: PIVOT, q: Q.body }; }
  function buildBodyAll() {
    if (st.sk) root.remove(st.sk.bones[0]);
    if (st.body) { root.remove(st.body); st.body.geometry.dispose(); }
    st.P = bodyParams(st.a.body, st.a.sliders); st.parts = moldParts(st.P); st.sk = createSkeleton(st.P);
    root.add(st.sk.bones[0]);
    st.skinMat ||= toonCharMat({ color: st.a.colors.skin });
    st.skinMat.color.set(st.a.colors.skin);
    const g = buildBody(st.P, st.parts, Q.body);
    st.body = new THREE.SkinnedMesh(g, st.skinMat); st.body.name = 'body'; st.body.castShadow = true; st.body.frustumCulled = false;
    root.add(st.body); st.body.bind(st.sk.skeleton, new THREE.Matrix4());
  }
  function buildFace() {
    if (st.face) { st.face.head.parent && st.face.head.parent.remove(st.face.head); st.face.dispose(); }
    st.face = createFace({ face: st.a.face, colors: { ...st.a.colors }, hu: st.P.hu, pivot: PIVOT, quality: Q.face, masc: st.P.fem ? 0 : 1 });
    st.sk.byName.head.add(st.face.head);
  }
  function buildHairMesh() {
    if (st.hair) { root.remove(st.hair); st.hair.geometry.dispose(); }
    const col = torsoCollider(st.parts), P = st.P;
    const collide = (p, r) => { const q = new THREE.Vector3(p.x * P.hu, P.chinY + p.y * P.hu, p.z * P.hu); if (col(q, r * P.hu)) { p.x = q.x / P.hu; p.z = q.z / P.hu; } };
    const h = buildHair(st.a.hair, st.face.F, { hu: P.hu, pivot: PIVOT, headRest: st.sk.restM.head, color: st.a.colors.hair, tip: st.a.colors.hairTip, collide, quality });
    setRestBones(st.sk, h.chainRest);
    st.hairInfo = h;
    st.hair = new THREE.SkinnedMesh(h.geometry, mlMat()); st.hair.name = 'hair'; st.hair.castShadow = true; st.hair.frustumCulled = false;
    root.add(st.hair); st.hair.bind(st.sk.skeleton, new THREE.Matrix4());
  }
  function outfitList() {
    const o = st.a.outfit || {}, c = st.a.outfitColors || {}, list = [];
    const dress = o.dress && WARDROBE_BY_ID[o.dress];
    const add = (slot) => { const id = o[slot]; if (id && WARDROBE_BY_ID[id]) list.push({ id, colors: c[slot], slot }); };
    if (dress) { if (dress.spec.overTop) add('top'); add('dress'); } else { add('top'); add('bottom'); }
    for (const s of ['outer', 'shoes', 'hat', 'bag', 'glasses', 'jewelry']) add(s);
    return list;
  }
  function buildClothes() {
    if (st.clothes) { root.remove(st.clothes); st.clothes.geometry.dispose(); st.clothes = null; }
    const list = outfitList();
    const { geometry, hides } = outfitGeometry(list, bodyCtx());
    st.hides = hides; setBodyRegions(st.body.geometry, hides);
    if (geometry) {
      st.clothes = new THREE.SkinnedMesh(geometry, mlMat()); st.clothes.name = 'clothes'; st.clothes.castShadow = true; st.clothes.frustumCulled = false;
      root.add(st.clothes); st.clothes.bind(st.sk.skeleton, new THREE.Matrix4());
    }
    st.skirt = list.some((x) => { const s = WARDROBE_BY_ID[x.id].spec; return s.kind === 'skirt' || s.kind === 'dress' || (s.kind === 'outer' && s.tails) || s.kind === 'apron'; });
    const sk = list.map((x) => WARDROBE_BY_ID[x.id].spec).find((s) => s.len);
    st.skirtLen = sk ? sk.len * st.P.H : 0.3;
  }
  function buildAnim() {
    const prev = st.anim;
    st.anim = createAnimator({ root, bones: st.sk.byName, P: st.P, face: st.face, hairChains: st.hairInfo ? st.hairInfo.usedChains : [], skirt: st.skirt, skirtLen: st.skirtLen });
    if (prev) { st.anim.setMove({ ...prev.move }); prev.dispose(); }
    api.anim = st.anim; api.face = st.face;
  }
  function rebuild(a, force = false) {
    const old = st.a; st.a = normalizeAppearance(a);
    const ch = (k) => force || !old || JSON.stringify(old[k]) !== JSON.stringify(st.a[k]);
    const bodyCh = ch('body') || ch('sliders');
    const headCh = bodyCh || !old || ['shape', 'jaw', 'cheeks', 'chin', 'forehead', 'ears'].some((k) => old.face[k] !== st.a.face[k]);
    const faceCh = headCh || ch('face') || ch('colors');
    const hairCh = headCh || ch('hair') || !old || old.colors.hair !== st.a.colors.hair || old.colors.hairTip !== st.a.colors.hairTip;
    const outCh = bodyCh || hairCh || ch('outfit') || ch('outfitColors');
    if (bodyCh) buildBodyAll();
    else if (old && old.colors.skin !== st.a.colors.skin) st.skinMat.color.set(st.a.colors.skin);
    if (faceCh) buildFace();
    if (hairCh) buildHairMesh();
    if (outCh) buildClothes();
    if (bodyCh || hairCh || outCh || faceCh) buildAnim();
  }
  rebuild(appearance, true);
  api.setAppearance = (a) => rebuild(a);
  api.lookAt = (v) => st.anim.lookAt(v);
  api.update = (dt) => st.anim.update(dt);
  api.stats = () => {
    const meshes = [st.body, st.face.head, st.face.head.getObjectByName('brows'), st.hair, st.clothes].filter(Boolean);
    let tris = 0; const parts = {};
    for (const m of meshes) { const t = (m.geometry.index ? m.geometry.index.count : m.geometry.attributes.position.count) / 3; tris += t; parts[m.name] = Math.round(t); }
    return { draws: meshes.length, tris: Math.round(tris), parts, hidden: [...st.hides] };
  };
  api.dispose = () => {
    for (const m of [st.body, st.hair, st.clothes]) if (m) m.geometry.dispose();
    st.face && st.face.dispose(); st.anim && st.anim.dispose(); st.skinMat && st.skinMat.dispose();
    root.parent && root.parent.remove(root);
  };
  return api;
}
export { WARDROBE, HAIRSTYLES, FRINGES, ACTIONS, EXPRESSIONS, SLIDERS, BODY_TYPES, SLOTS, FACE_SHAPES, EYE_SHAPES, BROW_SHAPES, NOSE_SHAPES, MOUTH_SHAPES, EAR_SHAPES };

// ------------------------------------------------------------------------------------------------ showcase
// viewer.html?mod=../char/character.js&fn=showcase&mode=<lineup|views|faces|eyes|hair|wardrobe|anim|npcs>
//   lineup: all 16 body molds in default outfits (bare=1: no clothes);  views: one body (type, build) from the front,
//   three-quarter, side and back;  faces: every expression;  eyes: eye/brow/mouth combinations;  hair: all
//   hairstyles (row=0..2);  wardrobe: items by page (page=0..);  anim: a row of characters each playing an action
//   (set=0..3, t=seconds to pre-run);  npcs: random villagers (seed).
export function showcase(scene, ctx) {
  const q = ctx.q, mode = q.get('mode') || 'lineup', chars = [], quality = q.get('quality') || 'high';
  const add = (a, x, z = 0, ry = 0) => { const c = createCharacter(a, { quality }); c.root.position.set(x, 0, z); c.root.rotation.y = ry; scene.add(c.root); chars.push(c); return c; };
  const types = Object.entries(BODY_TYPES).flatMap(([t, bs]) => bs.map((b) => [t, b]));
  let info = mode;
  const bare = (a) => { a.outfit = {}; return a; };
  if (mode === 'lineup') {
    types.forEach(([t, b], i) => { const a = clone(DEFAULT_APPEARANCES[t]); a.body.build = b; if (q.has('bare')) bare(a); add(a, (i - (types.length - 1) / 2) * 0.72); });
  } else if (mode === 'views') {
    const t = q.get('type') || 'female', a = clone(DEFAULT_APPEARANCES[t]); a.body.build = q.get('build') || a.body.build; if (q.has('bare')) bare(a);
    if (q.get('hair')) a.hair.style = q.get('hair');
    if (q.get('outfit')) { a.outfit = JSON.parse(q.get('outfit')); a.outfitColors = {}; }
    [0, 0.8, Math.PI / 2, Math.PI].forEach((ry, i) => add(a, (i - 1.5) * 0.75, 0, ry));
  } else if (mode === 'faces') {
    const t = q.get('type') || 'female', list = EXPRESSIONS.filter((e) => e !== 'talk').concat(['talk']);
    list.forEach((e, i) => { const a = clone(DEFAULT_APPEARANCES[t]); const c = add(a, (i - (list.length - 1) / 2) * 0.42); c.face.setExpression(e); c.anim.holdFace = true; if (e === 'talk') { c.face.talk(true); c.anim.holdTalk = true; } });
    info = 'faces: ' + list.join(', ');
  } else if (mode === 'eyes') {
    const combos = EYE_SHAPES.map((e, i) => ({ eyes: e, brows: BROW_SHAPES[i % BROW_SHAPES.length], mouth: MOUTH_SHAPES[i % MOUTH_SHAPES.length], nose: NOSE_SHAPES[i % NOSE_SHAPES.length] }));
    combos.forEach((f, i) => { const a = clone(DEFAULT_APPEARANCES.female); Object.assign(a.face, f); a.colors.eyes = EYES[(i * 3) % EYES.length]; a.colors.hair = HAIR[(i * 5 + 2) % HAIR.length]; a.hair.style = ['bob', 'ponytail', 'short', 'long'][i % 4]; add(a, (i - (combos.length - 1) / 2) * 0.42); });
    info = 'eyes: ' + combos.map((c) => c.eyes + '/' + c.brows + '/' + c.mouth).join(', ');
  } else if (mode === 'hair') {
    const row = +(q.get('row') || 0), hs = HAIRSTYLES.slice(row * 6, row * 6 + 6);
    hs.forEach((h, i) => { const a = clone(DEFAULT_APPEARANCES.female); a.hair.style = h; a.hair.fringe = q.get('fringe') || 'auto'; a.colors.hair = HAIR[(i * 5 + row * 3) % HAIR.length]; a.outfit = { top: 'tee', bottom: 'jeans', shoes: 'sneakers' }; a.outfitColors = {}; add(a, (i - 2.5) * 0.6, 0, +(q.get('ry') || 0)); });
    info = 'hair: ' + hs.join(', ');
  } else if (mode === 'wardrobe') {
    const page = +(q.get('page') || 0), per = 8, items = WARDROBE.slice(page * per, page * per + per);
    items.forEach((it, i) => {
      const a = clone(DEFAULT_APPEARANCES[q.get('type') || 'female']); a.outfit = { top: 'tee', bottom: 'jeans', shoes: 'sneakers' }; a.outfitColors = { top: CLOTH.white, bottom: CLOTH.denim };
      if (it.slot === 'dress') { a.outfit.top = it.spec.overTop ? 'blouse' : null; a.outfit.bottom = null; }
      a.outfit[it.slot] = it.id; if (it.slot === 'hat' || it.slot === 'glasses') a.hair.style = 'bob';
      add(a, (i - (items.length - 1) / 2) * 0.62, 0, +(q.get('ry') || 0));
    });
    info = 'wardrobe p' + page + ': ' + items.map((i) => i.id).join(', ');
  } else if (mode === 'api') {
    // API check: build, then change one thing at a time with setAppearance; every step must keep working
    const c = add(clone(DEFAULT_APPEARANCES.female), 0), log = [];
    const step = (name, f) => { const a = c.appearance; f(a); const t0 = performance.now(); c.setAppearance(a); c.update(0.016); log.push(name + ' ' + (performance.now() - t0).toFixed(0) + 'ms ' + c.stats().tris); };
    step('hair', (a) => { a.hair.style = 'ponytail'; });
    step('hairColor', (a) => { a.colors.hair = HAIR[10]; });
    step('eyes', (a) => { a.face.eyes = 'cat'; a.colors.eyes = EYES[7]; });
    step('faceShape', (a) => { a.face.shape = 'heart'; });
    step('outfit', (a) => { a.outfit = { top: 'hoodie', bottom: 'pleatedSkirt', shoes: 'boots', hat: 'beret' }; a.outfitColors = {}; });
    step('skin', (a) => { a.colors.skin = SKIN[5]; });
    step('body', (a) => { a.body.build = 'tall'; a.sliders.legLength = 0.5; });
    step('type', (a) => { a.body = { type: 'male', build: 'muscular' }; a.hair.style = 'spiky'; });
    c.anim.play('wave'); c.anim.lookAt(new THREE.Vector3(1, 1.6, 2));
    info = 'api: ' + log.join(' | ');
  } else if (mode === 'stats') {
    // numbers for the asset library: molds, hairstyles, garments (medium quality, female average body for garments)
    const out = { molds: [], hair: [], garments: [] };
    for (const [t, b] of types) { const a = clone(DEFAULT_APPEARANCES[t]); a.body.build = b; a.outfit = {}; const c = createCharacter(a, { quality: 'medium' }); const P = c.P; out.molds.push({ t, b, H: +P.H.toFixed(3), heads: +(P.H / P.hu).toFixed(2), body: c.stats().parts.body, head: c.stats().parts.head, shoulders: +(P.sh * 2).toFixed(3), hips: +(P.hips * 2).toFixed(3) }); c.dispose(); }
    for (const h of HAIRSTYLES) { const a = clone(DEFAULT_APPEARANCES.female); a.hair.style = h; a.outfit = {}; const c = createCharacter(a, { quality: 'medium' }); out.hair.push({ h, tris: c.stats().parts.hair }); c.dispose(); }
    const base = createCharacter(Object.assign(clone(DEFAULT_APPEARANCES.female), { outfit: {} }), { quality: 'medium' });
    const st0 = base.stats().parts.body;
    for (const it of WARDROBE) { const a = clone(DEFAULT_APPEARANCES.female); a.outfit = { [it.slot]: it.id }; if (it.spec.overTop) a.outfit.top = null; const c = createCharacter(a, { quality: 'medium' }); const s2 = c.stats(); out.garments.push({ id: it.id, tris: s2.parts.clothes || 0, bodySaved: st0 - s2.parts.body, hides: s2.hidden.length }); c.dispose(); }
    window.__mlStats = out; info = 'stats ready';
  } else if (mode === 'npcs') {
    const s0 = +(q.get('seed') || 1); for (let i = 0; i < 10; i++) add(randomAppearance(s0 * 100 + i), (i - 4.5) * 0.62);
  } else if (mode === 'anim') {
    const sets = [['idle', 'walk', 'jog', 'run', 'turn', 'jump', 'crouch', 'swim'], ['sit', 'standUp', 'wave', 'greet', 'dance1', 'dance2', 'stairs', 'hug'],
      ['pickUp', 'place', 'waterPlants', 'garden', 'cook', 'eat', 'drink', 'read'], ['computer', 'sitTable', 'openDoor', 'fishing', 'fishReel', 'fishCatch', 'guitar', 'talk']];
    const set = q.get('acts') ? q.get('acts').split(',') : sets[+(q.get('set') || 0)] || sets[0];
    const looks = [DEFAULT_APPEARANCES.female, DEFAULT_APPEARANCES.male, DEFAULT_APPEARANCES.girl, DEFAULT_APPEARANCES.boy];
    set.forEach((name, i) => {
      const c = add(clone(looks[+(q.get('look') ?? i) % 4]), (i - (set.length - 1) / 2) * 0.85, 0, +(q.get('ry') || 0));
      const an = c.anim;
      const speeds = { walk: 1.2, jog: 2.6, run: 4.6 };
      if (speeds[name]) an.setMove({ speed: speeds[name] });
      else if (name === 'turn') an.setMove({ speed: 0, turnRate: 2 });
      else if (name === 'swim') an.setMove({ speed: 0.8, swimming: true });
      else if (name === 'stairs') an.setMove({ speed: 1.0, stairs: 0.6 });
      else if (name !== 'idle') an.play(name, { loop: true, seat: c.P.H * 0.27 });
      c.label = name;
    });
    info = 'anim: ' + set.join(', ');
  }
  // pre-run the animation to a chosen time (screenshots at several moments)
  const t0 = +(q.get('t') || 0);
  for (const c of chars) { c.update(0.016); for (let s = 0; s < t0 * 30; s++) c.update(1 / 30); }
  let tris = 0, draws = 0; for (const c of chars) { const s = c.stats(); tris += s.tris; draws += s.draws; }
  window.__mlTest = window.__mlStats || { chars: chars.length, tris, draws, per: chars.map((c) => c.stats()) };
  return { info: `${info} — ${chars.length} characters, ${Math.round(tris / Math.max(1, chars.length))} tris and ${(draws / Math.max(1, chars.length)).toFixed(1)} draws each`, update: (dt) => { if (!q.has('still')) for (const c of chars) c.update(dt); } };
}
