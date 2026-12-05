// MEADOWLIGHT — clothing and accessories (Tutorial Part 8).
//
// Every garment is generated FROM THE BODY MOLD: a shirt is the mold's own torso and arm surfaces sampled again with a
// thickness offset over the range the shirt covers (neckline to hem, shoulder to cuff). So a garment fits every body type
// and every slider by construction, and it carries the body's own skin weights — it bends exactly like the skin under
// it and cannot clip through it. Layers keep fixed offsets (bottoms 7 mm, tops 10 mm, dresses 9 mm, outerwear 22 mm),
// so a top always covers a waistband and a coat always covers a top. Hollows are bridged (a sweater spans the cleavage).
// Skirts, dresses and coat tails are flared lofts round the hips that clear the legs, skinned to the 8 skirt spring
// bones (anim.js swings them and pushes them out of the thighs). Body regions fully under a garment are hidden.
//
// garmentGeometry(id, body, colors) -> { geometry, hides: Set(region names) } ; body = character body context:
//   { P, parts, F (head form), hatFit, headRest (Matrix4), pivot } ; colors: [primary, secondary, accent] hex or CLOTH keys
import * as THREE from 'three';
import { B, sampleLoft, lofsToGeometry, partPoint, mono, SKIRT_BONES, hipNormalSmoother } from './mold.js';
import { headPoint } from './face.js';
import { TEX } from '../core/materials.js';
import { CLOTH, METAL, WOOD, CREAM, INK, hexToLin, mixHex, shadeHex } from '../core/palette.js';

const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
const sm = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const PI = Math.PI, FRONT = PI / 2;
let QK = 1;   // garment mesh density (quality): set per build from body.q
const QN = (n, min = 3) => Math.max(min, Math.round(n * QK));
const QE = (n, min = 4) => Math.max(min, Math.round(n * QK / 2) * 2);
const angDist = (a, b) => { let d = Math.abs(((a - b) % (2 * PI) + 3 * PI) % (2 * PI) - PI); return d; };
// colours used by trims that are not in the cloth swatches: derived from the palette (documented in Part 8)
export const TRIM = { sole: CREAM, soleDark: mixHex(CLOTH.charcoal, CREAM, 0.15), leather: mixHex(CLOTH.brown, CLOTH.camel, 0.35), lens: mixHex(INK, CLOTH.navy, 0.35), straw: mixHex(CLOTH.camel, CLOTH.butter, 0.5), rubber: shadeHex(CLOTH.charcoal, 0.9) };
const CLEAN = true;   // anime cloth is clean colour; set false to use the atlas fabric detail
const LAYER = { bottom: 0.007, top: 0.010, dress: 0.0095, outer: 0.018, shoe: 0.007 };

// ------------------------------------------------------------------------------------------------ the catalogue
// spec: the generator recipe. colors: default swatch keys (CLOTH) for [primary, secondary, accent].
const I = (id, name, slot, category, price, unlockLevel, colors, spec, extra = {}) => ({ id, name, slot, category, price, unlockLevel, colors, colorable: extra.colorable ?? true, materials: extra.materials || ['fabric'], spec });
export const WARDROBE = [
  // ---- tops
  I('tee', 'Cotton Tee', 'top', 'shirt', 120, 1, ['white', 'sky'], { kind: 'top', neck: 'crew', hem: 'hip', sleeve: 'short', loose: 0.006 }),
  I('longTee', 'Long-Sleeve Tee', 'top', 'shirt', 150, 1, ['butter', 'cream'], { kind: 'top', neck: 'crew', hem: 'hip', sleeve: 'long', loose: 0.006 }),
  I('stripeTee', 'Striped Tee', 'top', 'casual', 160, 2, ['cream', 'navy'], { kind: 'top', neck: 'boat', hem: 'hip', sleeve: 'short', loose: 0.007, stripes: 1 }),
  I('blouse', 'Puff-Sleeve Blouse', 'top', 'blouse', 220, 2, ['white', 'rose'], { kind: 'top', neck: 'collar', hem: 'hip', sleeve: 'short', puff: 0.018, loose: 0.008, buttons: 4 }),
  I('shirt', 'Button Shirt', 'top', 'shirt', 200, 1, ['sky', 'white'], { kind: 'top', neck: 'collar', hem: 'low', sleeve: 'long', loose: 0.008, buttons: 5, cuff: 1 }),
  I('tank', 'Tank Top', 'top', 'casual', 90, 1, ['mint'], { kind: 'top', neck: 'strap', hem: 'hip', sleeve: 'none', loose: 0.004 }),
  I('sweater', 'Knit Sweater', 'top', 'sweater', 280, 2, ['mustard', 'cream'], { kind: 'top', neck: 'crew', hem: 'low', sleeve: 'long', loose: 0.016, rib: 1, knit: 1, base: 0.014 }),
  I('hoodie', 'Cozy Hoodie', 'top', 'sweater', 300, 3, ['lilac', 'cream'], { kind: 'top', neck: 'crew', hem: 'low', sleeve: 'long', loose: 0.016, rib: 1, hood: 1, base: 0.014, pocket: 1 }),
  I('turtleneck', 'Turtleneck', 'top', 'sweater', 260, 3, ['charcoal'], { kind: 'top', neck: 'turtle', hem: 'hip', sleeve: 'long', loose: 0.008, rib: 1, knit: 1 }),
  I('sailor', 'Sailor Top', 'top', 'blouse', 260, 4, ['white', 'navy', 'red'], { kind: 'top', neck: 'sailor', hem: 'hip', sleeve: 'short', loose: 0.008, cuff: 1 }),
  I('polo', 'Polo Shirt', 'top', 'shirt', 180, 2, ['forest', 'white'], { kind: 'top', neck: 'collar', hem: 'hip', sleeve: 'short', loose: 0.006, buttons: 2 }),
  I('croptee', 'Crop Tee', 'top', 'casual', 140, 3, ['coral'], { kind: 'top', neck: 'crew', hem: 'crop', sleeve: 'short', loose: 0.004 }),
  I('offShoulder', 'Off-Shoulder Top', 'top', 'blouse', 240, 4, ['peach'], { kind: 'top', neck: 'offShoulder', hem: 'hip', sleeve: 'elbow', loose: 0.01, flareSleeve: 0.02 }),
  I('vest', 'Knit Vest', 'top', 'sweater', 210, 3, ['camel', 'cream'], { kind: 'top', neck: 'v', hem: 'hip', sleeve: 'none', loose: 0.01, rib: 1, knit: 1, base: 0.012 }),
  // ---- bottoms
  I('jeans', 'Denim Jeans', 'bottom', 'trousers', 220, 1, ['denim', 'butter'], { kind: 'bottom', hem: 'ankle', loose: 0.004, waistband: 1 }),
  I('chinos', 'Chinos', 'bottom', 'trousers', 200, 2, ['camel'], { kind: 'bottom', hem: 'ankle', loose: 0.006, waistband: 1 }),
  I('wideTrousers', 'Wide Trousers', 'bottom', 'trousers', 260, 3, ['sage'], { kind: 'bottom', hem: 'floor', loose: 0.008, flare: 0.05, waistband: 1 }),
  I('shorts', 'Summer Shorts', 'bottom', 'shorts', 120, 1, ['sky'], { kind: 'bottom', hem: 'midThigh', loose: 0.012, flare: 0.012, waistband: 1 }),
  I('denimShorts', 'Denim Shorts', 'bottom', 'shorts', 140, 2, ['denim'], { kind: 'bottom', hem: 'highThigh', loose: 0.008, flare: 0.006, waistband: 1, cuffHem: 1 }),
  I('leggings', 'Leggings', 'bottom', 'casual', 110, 1, ['black'], { kind: 'bottom', hem: 'ankle', loose: 0, base: 0.004 }),
  I('joggers', 'Joggers', 'bottom', 'casual', 170, 2, ['grey'], { kind: 'bottom', hem: 'ankle', loose: 0.012, cuffHem: 1, waistband: 1 }),
  I('capris', 'Capri Pants', 'bottom', 'trousers', 170, 3, ['butter'], { kind: 'bottom', hem: 'calf', loose: 0.006, waistband: 1 }),
  // ---- skirts (bottom slot)
  I('pleatedSkirt', 'Pleated Skirt', 'bottom', 'skirt', 200, 1, ['navy'], { kind: 'skirt', len: 0.2, flare: 0.5, pleats: 18 }),
  I('aLineSkirt', 'A-Line Skirt', 'bottom', 'skirt', 190, 2, ['rose'], { kind: 'skirt', len: 0.24, flare: 0.42 }),
  I('longSkirt', 'Long Flowing Skirt', 'bottom', 'skirt', 240, 3, ['sage'], { kind: 'skirt', len: 0.47, flare: 0.3, soft: 1 }),
  I('miniSkirt', 'Mini Skirt', 'bottom', 'skirt', 160, 3, ['plum'], { kind: 'skirt', len: 0.14, flare: 0.35 }),
  I('tieredSkirt', 'Tiered Skirt', 'bottom', 'skirt', 230, 4, ['butter', 'cream'], { kind: 'skirt', len: 0.3, flare: 0.45, tiers: 3 }),
  // ---- dresses (and one-piece sets)
  I('sundress', 'Sundress', 'dress', 'dress', 300, 2, ['butter', 'white'], { kind: 'dress', neck: 'strap', sleeve: 'none', len: 0.28, flare: 0.48 }),
  I('summerDress', 'Summer Dress', 'dress', 'dress', 320, 2, ['sky', 'white'], { kind: 'dress', neck: 'scoop', sleeve: 'short', puff: 0.012, len: 0.3, flare: 0.45, sash: 1 }),
  I('longDress', 'Long Dress', 'dress', 'dress', 380, 4, ['lilac'], { kind: 'dress', neck: 'v', sleeve: 'elbow', flareSleeve: 0.015, len: 0.5, flare: 0.32 }),
  I('pinafore', 'Pinafore Dress', 'dress', 'dress', 300, 3, ['denim', 'butter'], { kind: 'dress', neck: 'pinafore', sleeve: 'none', len: 0.24, flare: 0.4, overTop: 1, base: 0.016 }),
  I('nightgown', 'Nightgown', 'dress', 'pajamas', 200, 1, ['lilac', 'white'], { kind: 'dress', neck: 'scoop', sleeve: 'short', puff: 0.01, len: 0.46, flare: 0.36, soft: 1 }),
  I('yukata', 'Summer Yukata', 'dress', 'seasonal', 520, 6, ['navy', 'rose', 'butter'], { kind: 'dress', neck: 'wrap', sleeve: 'wide', len: 0.52, flare: 0.1, obi: 1 }),
  I('gown', 'Evening Gown', 'dress', 'formal', 680, 8, ['berry'], { kind: 'dress', neck: 'offShoulder', sleeve: 'none', len: 0.55, flare: 0.36, sash: 1 }),
  I('shirtDress', 'Shirt Dress', 'dress', 'dress', 340, 4, ['sage', 'cream'], { kind: 'dress', neck: 'collar', sleeve: 'short', buttons: 6, len: 0.3, flare: 0.28, sash: 1 }),
  I('pajamaSet', 'Pajama Set', 'dress', 'pajamas', 240, 1, ['sky', 'white'], { kind: 'set', top: { neck: 'collar', hem: 'low', sleeve: 'long', loose: 0.014, buttons: 4, cuff: 1, piping: 1 }, bottom: { hem: 'ankle', loose: 0.014, cuffHem: 1, piping: 1 } }),
  I('overalls', 'Garden Overalls', 'dress', 'outdoor', 360, 2, ['denim', 'cream', 'mustard'], { kind: 'set', under: { neck: 'crew', hem: 'waist', sleeve: 'short', loose: 0.004 }, bib: 1, bottom: { hem: 'ankle', loose: 0.012, cuffHem: 1, base: 0.022 } }),
  I('tracksuit', 'Tracksuit', 'dress', 'outdoor', 380, 4, ['teal', 'white'], { kind: 'set', top: { neck: 'turtle', hem: 'hip', sleeve: 'long', loose: 0.012, zip: 1, stripes2: 1, rib: 1 }, bottom: { hem: 'ankle', loose: 0.012, cuffHem: 1, stripes2: 1 } }),
  I('suit', 'Smart Suit', 'dress', 'formal', 720, 7, ['navy', 'white', 'red'], { kind: 'set', under: { neck: 'collar', hem: 'low', sleeve: 'long', loose: 0.006, tie: 1 }, top: { neck: 'lapel', hem: 'low', sleeve: 'long', loose: 0.012, buttons: 2, open: 0.22, base: 0.016, layer: 'outerLite' }, bottom: { hem: 'ankle', loose: 0.006, waistband: 1 } }),
  // ---- outerwear
  I('cardigan', 'Soft Cardigan', 'outer', 'sweater', 300, 2, ['rose', 'cream'], { kind: 'outer', neck: 'v', hem: 'low', sleeve: 'long', loose: 0.005, open: 0.18, rib: 1, knit: 1, buttons: 5, base: 0.015 }),
  I('denimJacket', 'Denim Jacket', 'outer', 'jacket', 380, 3, ['denim', 'butter'], { kind: 'outer', neck: 'lapel', hem: 'hip', sleeve: 'long', loose: 0.012, open: 0.26, cuff: 1, waistHem: 1 }),
  I('blazer', 'Blazer', 'outer', 'formal', 460, 5, ['charcoal'], { kind: 'outer', neck: 'lapel', hem: 'low', sleeve: 'long', loose: 0.012, open: 0.24, buttons: 2 }),
  I('raincoat', 'Raincoat', 'outer', 'outdoor', 420, 3, ['butter', 'cream'], { kind: 'outer', neck: 'lapel', hem: 'knee', sleeve: 'long', loose: 0.016, open: 0.06, buttons: 5, tails: 1, hood: 1 }),
  I('winterCoat', 'Winter Coat', 'outer', 'seasonal', 600, 5, ['red', 'cream'], { kind: 'outer', neck: 'collar', hem: 'knee', sleeve: 'long', loose: 0.02, open: 0.05, buttons: 4, tails: 1, fur: 1 }),
  I('apron', 'Cafe Apron', 'outer', 'casual', 160, 2, ['cream', 'camel'], { kind: 'apron' }),
  I('puffer', 'Puffer Vest', 'outer', 'outdoor', 340, 4, ['teal'], { kind: 'outer', neck: 'turtle', hem: 'hip', sleeve: 'none', loose: 0.02, open: 0.04, quilt: 1, base: 0.03 }),
  // ---- shoes
  I('sneakers', 'Sneakers', 'shoes', 'shoes', 180, 1, ['white', 'sky'], { kind: 'shoe', style: 'sneaker' }),
  I('loafers', 'Loafers', 'shoes', 'shoes', 220, 3, ['brown'], { kind: 'shoe', style: 'loafer' }, { materials: ['leather'] }),
  I('maryJanes', 'Mary Janes', 'shoes', 'shoes', 200, 2, ['black'], { kind: 'shoe', style: 'maryjane' }, { materials: ['leather'] }),
  I('boots', 'Ankle Boots', 'shoes', 'boots', 300, 3, ['camel'], { kind: 'shoe', style: 'boot', shaft: 0.3 }, { materials: ['leather'] }),
  I('rainBoots', 'Rain Boots', 'shoes', 'boots', 240, 2, ['butter'], { kind: 'shoe', style: 'boot', shaft: 0.62, rubber: 1 }, { materials: ['rubber'] }),
  I('hikingBoots', 'Hiking Boots', 'shoes', 'boots', 340, 4, ['brown', 'red'], { kind: 'shoe', style: 'boot', shaft: 0.22, laces: 1, chunky: 1 }, { materials: ['leather'] }),
  I('sandals', 'Sandals', 'shoes', 'sandals', 140, 1, ['camel'], { kind: 'shoe', style: 'sandal' }, { materials: ['leather'] }),
  I('slippers', 'Fluffy Slippers', 'shoes', 'shoes', 120, 1, ['rose'], { kind: 'shoe', style: 'slipper' }),
  // ---- hats and hair accessories
  I('strawHat', 'Straw Sun Hat', 'hat', 'hat', 200, 1, ['camel', 'red'], { kind: 'hat', style: 'straw' }, { materials: ['straw'] }),
  I('beanie', 'Knit Beanie', 'hat', 'hat', 140, 2, ['mustard'], { kind: 'hat', style: 'beanie' }),
  I('cap', 'Baseball Cap', 'hat', 'hat', 150, 1, ['red', 'white'], { kind: 'hat', style: 'cap' }),
  I('beret', 'Beret', 'hat', 'hat', 170, 3, ['berry'], { kind: 'hat', style: 'beret' }),
  I('sunHat', 'Floppy Sun Hat', 'hat', 'hat', 240, 4, ['cream', 'sage'], { kind: 'hat', style: 'floppy' }),
  I('bucketHat', 'Bucket Hat', 'hat', 'hat', 160, 2, ['sage'], { kind: 'hat', style: 'bucket' }),
  I('ribbonBow', 'Ribbon Bow', 'hat', 'hat', 90, 1, ['red'], { kind: 'hat', style: 'bow' }),
  I('flowerCrown', 'Flower Crown', 'hat', 'seasonal', 260, 5, ['rose', 'butter', 'forest'], { kind: 'hat', style: 'flowers' }),
  I('witchHat', 'Harvest Witch Hat', 'hat', 'seasonal', 420, 7, ['plum', 'mustard'], { kind: 'hat', style: 'witch' }),
  // ---- bags
  I('backpack', 'Backpack', 'bag', 'bag', 260, 2, ['coral', 'camel'], { kind: 'bag', style: 'backpack' }),
  I('tote', 'Canvas Tote', 'bag', 'bag', 140, 1, ['cream', 'forest'], { kind: 'bag', style: 'tote' }),
  I('satchel', 'Leather Satchel', 'bag', 'bag', 320, 4, ['brown'], { kind: 'bag', style: 'satchel' }, { materials: ['leather'] }),
  // ---- glasses
  I('roundGlasses', 'Round Glasses', 'glasses', 'glasses', 160, 1, ['brown'], { kind: 'glasses', style: 'round' }, { materials: ['metal'] }),
  I('squareGlasses', 'Square Glasses', 'glasses', 'glasses', 160, 2, ['black'], { kind: 'glasses', style: 'square' }, { materials: ['plastic'] }),
  I('sunglasses', 'Sunglasses', 'glasses', 'glasses', 220, 3, ['black'], { kind: 'glasses', style: 'sun' }, { materials: ['plastic'] }),
  // ---- jewelry and small accessories
  I('necklace', 'Fine Necklace', 'jewelry', 'jewelry', 260, 3, ['butter'], { kind: 'jewelry', style: 'necklace' }, { colorable: false, materials: ['metal'] }),
  I('pendant', 'Heart Pendant', 'jewelry', 'jewelry', 300, 4, ['butter', 'rose'], { kind: 'jewelry', style: 'pendant' }, { materials: ['metal'] }),
  I('earrings', 'Pearl Earrings', 'jewelry', 'jewelry', 240, 3, ['white'], { kind: 'jewelry', style: 'earrings' }, { materials: ['pearl'] }),
  I('bracelet', 'Charm Bracelet', 'jewelry', 'jewelry', 180, 2, ['butter'], { kind: 'jewelry', style: 'bracelet' }, { materials: ['metal'] }),
  I('scarf', 'Wool Scarf', 'jewelry', 'seasonal', 200, 3, ['red', 'cream'], { kind: 'jewelry', style: 'scarf' }),
  I('hairClip', 'Star Hair Clip', 'jewelry', 'jewelry', 80, 1, ['butter'], { kind: 'jewelry', style: 'clip' }, { materials: ['plastic'] }),
];
export const WARDROBE_BY_ID = Object.fromEntries(WARDROBE.map((w) => [w.id, w]));
export const SLOTS = ['top', 'bottom', 'dress', 'outer', 'shoes', 'hat', 'bag', 'glasses', 'jewelry'];

// ------------------------------------------------------------------------------------------------ helpers
const hexOf = (c) => (!c ? null : c[0] === '#' ? c : CLOTH[c] || METAL[c] || null);
function palette(item, colors) {
  const def = (item.colors || []).map(hexOf);
  const given = (Array.isArray(colors) ? colors : colors ? [colors] : []).map(hexOf);
  const p = given[0] || def[0] || CLOTH.cream, s = given[1] || def[1] || mixHex(p, CREAM, 0.55), a = given[2] || def[2] || shadeHex(p, 0.75);
  return [p, s, a];
}
// torso landmarks (d down from the neck base) and named hems
function torsoMarks(T) {
  const u = T.us;
  return {
    ...u,
    crop: lerp(u.bust, u.waist, 0.42), waistband: u.waist + (u.hip - u.waist) * 0.35, hipHem: lerp(u.waist, u.hip, 0.95), low: lerp(u.hip, u.crotch, 0.55), crotchHem: u.crotch + 0.012,
  };
}
const HEM = (M, n) => ({ crop: M.crop, waist: M.waist, hip: M.hipHem, low: M.low, crotch: M.crotchHem })[n] ?? M.hipHem;
// neckline: d of the garment's top edge at angle th
function neckline(kind, M, k) {
  const front = (th, w) => Math.max(0, 1 - angDist(th, FRONT) / w);
  const sideMask = (th) => Math.exp(-(((Math.abs(Math.cos(th)) - 1) / 0.08) ** 2));
  const deep = (M.armpit - M.top);
  switch (kind) {
    case 'v': return (th) => 0.01 * k + deep * 0.85 * Math.pow(front(th, 0.75), 1.4);
    case 'scoop': return (th) => 0.012 * k + deep * 0.6 * Math.pow(Math.max(0, Math.sin(th)), 2.2);
    case 'boat': return (th) => 0.016 * k + 0.012 * k * Math.abs(Math.sin(th));
    case 'turtle': return () => -0.055 * k;
    case 'offShoulder': return (th) => deep * 0.62 + deep * 0.12 * Math.max(0, Math.sin(th));
    case 'strap': return (th) => lerp(deep * (Math.sin(th) > 0 ? 0.78 : 0.7), 0.012 * k, sideMask(th));
    case 'pinafore': return (th) => lerp(deep * 1.02, 0.014 * k, Math.exp(-(((Math.abs(Math.cos(th)) - 0.82) / 0.1) ** 2)));
    case 'wrap': return (th) => 0.006 * k + deep * 0.75 * Math.pow(front(th, 0.6), 1.1) * (Math.cos(th) > 0 ? 1 : 0.85);
    case 'lapel': return (th) => 0.006 * k + deep * 0.95 * Math.pow(front(th, 0.6), 1.2);
    case 'sailor': return (th) => 0.01 * k + deep * 0.85 * Math.pow(front(th, 0.6), 1.3);
    default: return () => 0.009 * k;      // crew, collar
  }
}
// a loft piece -> attach colours (fn(d, th, pos) -> hex) and the detail texture
function colourise(piece, fn, tex = -1, emit = 0) {
  tex = CLEAN ? -1 : tex;
  const n = piece.pos.length / 3, col = new Float32Array(n * 3), cache = new Map();
  for (let i = 0; i < n; i++) {
    const hex = typeof fn === 'string' ? fn : fn(piece.ds[i], piece.ths ? piece.ths[i] : 0, [piece.pos[i * 3], piece.pos[i * 3 + 1], piece.pos[i * 3 + 2]], i);
    let c = cache.get(hex); if (!c) { c = hexToLin(hex); cache.set(hex, c); }
    col[i * 3] = c[0]; col[i * 3 + 1] = c[1]; col[i * 3 + 2] = c[2];
  }
  piece.col = col; piece.tex = tex; piece.emit = emit; return piece;
}
// a rigid accessory (THREE geometry, already in character space) bound to one bone (or a weight function)
function rigid(geo, bone, hex, tex = -1) {
  const g = geo.index ? geo.toNonIndexed() : geo; if (!g.attributes.normal) g.computeVertexNormals();
  const n = g.attributes.position.count, pos = Array.from(g.attributes.position.array), idx = [...Array(n).keys()];
  const skI = [], skW = [];
  for (let i = 0; i < n; i++) {
    if (typeof bone === 'function') { const w = bone(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]); skI.push(...w[0]); skW.push(...w[1]); }
    else { skI.push(bone, 0, 0, 0); skW.push(1, 0, 0, 0); }
  }
  const uv = g.attributes.uv ? Array.from(g.attributes.uv.array) : new Array(n * 2).fill(0);
  const p = { pos, idx, skI, skW, uvs: uv, ds: new Array(n).fill(0), ths: new Array(n).fill(0), flip: false, rigidNormals: Array.from(g.attributes.normal.array) };
  return colourise(p, hex, tex);
}
// skirt bone weights for an angle th (0 = +x/left, pi/2 = front), blended with the hips by drop t
function skirtWeights(th, t, k0 = 0.12, k1 = 0.55, extra = null) {
  const a = ((FRONT - th) % (2 * PI) + 2 * PI) % (2 * PI), f = (a / (2 * PI)) * SKIRT_BONES, i0 = Math.floor(f) % SKIRT_BONES, i1 = (i0 + 1) % SKIRT_BONES, fr = f - Math.floor(f);
  const w = sm(k0, k1, t);
  // the front and back panels also follow the thighs a little, so a knee lifted in a run or a step up the stairs
  // carries the skirt with it instead of passing through it (the springs then add the swing)
  const c = Math.cos(th), sn = Math.abs(Math.sin(th)), legW = 0.5 * Math.pow(sn, 0.7) * sm(0.05, 0.5, t);
  const wl = legW * clamp(0.5 + c * 2.5), wr = legW * clamp(0.5 - c * 2.5);
  const rest = 1 - wl - wr;
  const out = [[B.hips, (1 - w) * rest], [B['skirt' + i0], w * (1 - fr) * rest], [B['skirt' + i1], w * fr * rest], [B.upperLegL, wl], [B.upperLegR, wr]];
  if (extra) out.push(...extra);
  return out;
}

// how far a garment must stand out from the torso at (d, th) to clear the tops of the thighs (shirts over hips)
function legClearance(body) {
  const { parts } = body, T = parts.torso, legs = ['L', 'R'].map((sd) => parts['leg' + sd]), v = new THREE.Vector3();
  return (d, th) => {
    const y = T.axis.o.y - d; let need = 0;
    const cx = T.prof.cx(d), cz = T.prof.cz(d);
    partPoint(T, d, th, 0, true, v); const rt = Math.hypot(v.x - cx, v.z - cz);
    const c = Math.cos(th), sn = Math.sin(th);
    for (const L of legs) {
      const dl = L.axis.o.y - y; if (dl < L.prof.d0 || dl > L.prof.d1) continue;
      const lr = Math.max(L.prof.ro(dl), L.prof.zf(dl), L.prof.zb(dl)) * 0.97;
      need = Math.max(need, L.axis.o.x * c + (L.axis.o.z - cz) * sn + lr - rt);
    }
    return Math.max(0, need);
  };
}

// ------------------------------------------------------------------------------------------------ garment builders
function topPieces(body, s, cols, layer = 'top') {
  const { parts, P } = body, T = parts.torso, M = torsoMarks(T), k = P.k, out = [], hides = [];
  const [c1, c2, c3] = cols;
  const base = (s.base ?? (layer === 'outer' ? LAYER.outer : layer === 'dress' ? LAYER.dress : layer === 'outerLite' ? 0.016 : LAYER.top));
  const hem = s.hemD ?? HEM(M, s.hem || 'hip');
  const neck = neckline(s.neck, M, k);
  const open = s.open || 0;                                     // a front opening (radians either side of the front)
  const loose = s.loose || 0;
  const clear = legClearance(body);
  const off = (d, th) => base + loose * sm(M.bust, M.waist, d) * 0.7 + loose * sm(M.waist, M.hip, d) * 0.6 + (s.quilt ? 0.004 * Math.abs(Math.sin(d * 60)) : 0) + (d > M.waist ? clear(d, th) * 1.0 + 0.004 * sm(M.waist, M.hip, d) : 0);
  const rib = s.rib ? 0.028 * k : 0;
  const colour = (d, th, p) => {
    if (s.rib && d > hem - rib) return shadeHex(c1, 0.9);
    if (s.piping && d > hem - 0.02 * k) return c2;
    if (s.stripes && Math.floor((d + 0.5) / (0.028 * k)) % 2 === 0) return c2;
    if (s.dots && (Math.floor(d / 0.03) + Math.floor(th / 0.35)) % 2 === 0 && ((d * 97 + th * 13) % 1) < 0.3) return c2;
    if (s.stripes2 && angDist(th, 0) < 0.12) return c2;
    if (s.stripes2 && angDist(th, PI) < 0.12) return c2;
    if (open && angDist(th, FRONT) < open + 0.07) return s.neck === 'lapel' ? shadeHex(c1, 0.88) : c1;
    if (s.zip && angDist(th, FRONT) < 0.03) return c2;
    return c1;
  };
  const span = 2 * PI - 2 * open, seam = FRONT + open;
  const rings = QN(13, 8), radial = QE(24, 16);
  const tp = sampleLoft(T, { d0fn: neck, d1: hem, rings, radial, off, bridge: true, seam: open ? seam : -PI / 2, span: open ? span : 2 * PI });
  out.push(colourise(tp, colour, TEX.fabric));
  if (open) { const inner = sampleLoft(T, { d0fn: neck, d1: hem, rings, radial, off: (d, th) => off(d, th) - 0.003, bridge: true, seam, span, inner: true }); out.push(colourise(inner, shadeHex(c1, 0.8))); }
  // sleeves
  const ua = P.upperArm, fa = P.foreArm;
  const sleeveEnd = { none: null, cap: ua * 0.2, short: ua * 0.52, elbow: ua * 1.04, threeQ: ua + fa * 0.5, long: ua + fa * 0.96, wide: ua + fa * 0.7 }[s.sleeve || 'short'];
  if (sleeveEnd != null) {
    for (const side of ['L', 'R']) {
      const A = parts['arm' + side], d0 = A.prof.d0, puff = s.puff || 0, flare = s.flareSleeve || (s.sleeve === 'wide' ? 0.06 : 0);
      const soff = (d) => (layer === 'outer' ? 0.017 : base * 0.9 + 0.001) + puff * Math.sin(clamp((d - d0) / (sleeveEnd - d0)) * PI) * (s.sleeve === 'short' ? 1 : 0.6) + flare * sm(d0 + (sleeveEnd - d0) * 0.4, sleeveEnd, d) + loose * 0.3;
      const cuff = s.cuff || s.rib ? 0.022 * k : 0;
      const sl = sampleLoft(A, { d0: d0 * 0.7, d1: sleeveEnd, rings: QN(Math.max(5, Math.round((sleeveEnd - d0) / (0.04 * k)))), radial: QN(10, 8), off: soff, capStart: true, capPush: 0.0005, seam: PI });
      out.push(colourise(sl, (d) => (cuff && d > sleeveEnd - cuff ? (s.cuff && (s.neck === 'sailor' || s.piping) ? c2 : shadeHex(c1, 0.9)) : s.stripes && Math.floor((d + 0.5) / (0.028 * k)) % 2 === 0 ? c2 : c1)));
      for (const [r, a0, a1] of A.regions) if (a0 >= -0.5 ? a0 >= d0 && a1 <= sleeveEnd : a1 <= sleeveEnd) hides.push(r);
      if (s.sleeve === 'wide') { const inner = sampleLoft(A, { d0: ua * 0.3, d1: sleeveEnd, rings: 6, radial: 12, off: (d) => soff(d) - 0.004, seam: PI, inner: true }); out.push(colourise(inner, shadeHex(c1, 0.75))); }
    }
  }
  // collars, hoods, buttons, ties
  if (s.neck === 'collar' || s.neck === 'sailor' || s.neck === 'lapel') out.push(...collar(body, s, cols, base, neck, M));
  if (s.hood) out.push(...hood(body, c1, base));
  if (s.buttons) out.push(...buttons(body, s.buttons, neck(FRONT) + 0.03 * k, hem - 0.03 * k, base + 0.004, open ? open + 0.04 : 0, s.neck === 'lapel' ? c3 : mixHex(c2, CREAM, 0.3)));
  if (s.tie) out.push(neckTie(body, c3, base));
  if (s.pocket) out.push(pouchPocket(body, shadeHex(c1, 0.92), base, M));
  // hidden regions: torso regions fully between the highest neckline point and the hem
  let maxTop = -1; for (let i = 0; i < 48; i++) maxTop = Math.max(maxTop, neck((i / 48) * 2 * PI));
  if (!open) for (const [r, a0, a1] of T.regions) if ((r !== 'collar' || s.neck === 'turtle') && (a0 < 0 ? maxTop <= 0.012 * k : maxTop <= a0) && a1 <= hem) hides.push(r);
  return { pieces: out, hides };
}
function collar(body, s, cols, base, neck, M) {
  const { parts, P } = body, T = parts.torso, k = P.k, [c1, c2] = cols;
  const out = [];
  if (s.neck === 'sailor') {    // a wide square collar lying on the back and shoulders, with a scarf knot at the front
    const sc = sampleLoft(T, { d0: -0.004 * k, d1: (M.armpit - M.top) * 0.55, rings: 4, radial: 26, off: (d, th) => base + 0.004 + 0.002 * Math.sin(th), d1fn: (th) => (Math.sin(th) < 0 ? (M.armpit - M.top) * 0.7 : neck(th) + 0.01 * k), bridge: true });
    out.push(colourise(sc, (d, th) => (Math.sin(th) < 0 && d > (M.armpit - M.top) * 0.6 ? CREAM : c2)));
    const knot = new THREE.SphereGeometry(0.018 * k, 8, 6); knot.scale(1.2, 0.8, 0.6);
    const p = partPoint(T, neck(FRONT) + 0.01 * k, FRONT, base + 0.012); knot.translate(p.x, p.y, p.z);
    out.push(rigid(knot, B.chest, cols[2]));
    return out;
  }
  // a turned-down collar: a short band round the neckline flaring outwards, with points at the front
  const h = (s.neck === 'lapel' ? 0.05 : 0.032) * k;
  const lap = s.neck === 'lapel';
  const piece = sampleLoft(T, {
    d0fn: (th) => neck(th) - (lap ? 0.0 : 0.012 * k) * (1 - Math.max(0, Math.sin(th)) ** 2), d1fn: (th) => neck(th) + h * (lap ? 1.6 * Math.max(0.35, Math.sin(th)) : 0.6 + 0.9 * Math.max(0, Math.sin(th)) ** 6),
    rings: 3, radial: 28, off: (d, th, t) => base + 0.003 + t * 0.006 * k, bridge: true, seam: FRONT + 0.03, span: 2 * PI - 0.06,
  });
  out.push(colourise(piece, lap ? shadeHex(c1, 0.92) : s.neck === 'collar' && cols[1] ? mixHex(c1, CREAM, 0.25) : c1));
  return out;
}
function hood(body, c, base) {
  const { parts, P } = body, T = parts.torso, k = P.k;
  const piece = sampleLoft(T, { d0: -0.02 * k, d1: 0.11 * k, rings: 5, radial: 16, seam: -PI + 0.15, span: PI - 0.3, off: (d, th, t) => base + 0.004 + 0.045 * k * Math.sin(t * PI) * Math.pow(Math.max(0, -Math.sin(th)), 0.6), bridge: true });
  const inner = sampleLoft(T, { d0: -0.02 * k, d1: 0.11 * k, rings: 5, radial: 16, seam: -PI + 0.15, span: PI - 0.3, off: (d, th, t) => base + 0.002, bridge: true, inner: true });
  colourise(inner, shadeHex(c, 0.7));
  return [colourise(piece, shadeHex(c, 0.96)), inner];
}
function buttons(body, n, d0, d1, off, ang, hex) {
  const { parts, P } = body, T = parts.torso, out = [], r = 0.0065 * P.k;
  for (let i = 0; i < n; i++) {
    const d = lerp(d0, d1, n === 1 ? 0.5 : i / (n - 1));
    const p = partPoint(T, d, FRONT - (ang ? ang : 0), off, true);
    const g = new THREE.CylinderGeometry(r, r, 0.003, 8); g.rotateX(PI / 2); g.translate(p.x, p.y, p.z + 0.001);
    const w = T.weights(d, FRONT, p);
    out.push(rigid(g, () => normW(w), hex, -1));
  }
  return out;
}
function normW(list) { const a = list.filter((x) => x[1] > 1e-4).sort((x, y) => y[1] - x[1]).slice(0, 4), s = a.reduce((q, x) => q + x[1], 0) || 1; const I4 = [0, 0, 0, 0], W4 = [0, 0, 0, 0]; a.forEach(([b, w], i) => { I4[i] = b; W4[i] = w / s; }); return [I4, W4]; }
function neckTie(body, hex, base) {
  const { parts, P } = body, T = parts.torso, k = P.k, M = torsoMarks(T);
  const shape = new THREE.Shape(); shape.moveTo(-0.012 * k, 0); shape.lineTo(0.012 * k, 0); shape.lineTo(0.022 * k, -0.2 * k); shape.lineTo(0, -0.225 * k); shape.lineTo(-0.022 * k, -0.2 * k); shape.closePath();
  const g = new THREE.ExtrudeGeometry(shape, { depth: 0.004, bevelEnabled: true, bevelThickness: 0.002, bevelSize: 0.002, bevelSegments: 1 });
  const p = partPoint(T, 0.025 * k, FRONT, base + 0.004, true); g.translate(p.x, p.y, p.z);
  // follow the chest curve: push each vertex out to the torso surface
  const pp = g.attributes.position;
  for (let i = 0; i < pp.count; i++) { const d = T.axis.o.y - pp.getY(i), s2 = partPoint(T, d, FRONT, base + 0.006, true); pp.setZ(i, s2.z + (pp.getZ(i) - p.z)); }
  g.computeVertexNormals();
  return rigid(g, B.chest, hex);
}
function pouchPocket(body, hex, base, M) {
  const { parts } = body, T = parts.torso;
  const piece = sampleLoft(T, { d0: lerp(M.waist, M.hip, 0.15), d1: lerp(M.waist, M.hip, 0.9), rings: 3, radial: 6, seam: FRONT - 0.55, span: 1.1, off: (d, th, t) => base + 0.004 + 0.003 * Math.sin(t * PI), bridge: true });
  return colourise(piece, hex);
}

function bottomPieces(body, s, cols, layer = 'bottom') {
  const { parts, P } = body, T = parts.torso, M = torsoMarks(T), k = P.k, out = [], hides = [];
  const [c1, c2] = cols, base = s.base ?? LAYER.bottom, loose = s.loose || 0;
  const pelvisStart = (T.regions.find((r) => r[0] === 'pelvis') || [0, M.waist])[1];
  const top = Math.min(s.top ?? M.waistband - 0.01 * k, pelvisStart - 0.012 * k);
  const wb = s.waistband ? 0.026 * k : 0;
  const tp = sampleLoft(T, { d0: top, d1: T.prof.d1, rings: QN(8, 5), radial: QE(22, 14), off: (d) => base + loose * sm(M.waist, M.hip, d) * 0.6, bridge: true, capEnd: true, capPush: 0.002 });
  tp.bodyFollow = true;
  out.push(colourise(tp, (d, th) => (wb && d < top + wb ? shadeHex(c1, 0.88) : s.dots && (Math.floor(d / 0.03) + Math.floor(th / 0.35)) % 2 === 0 ? c2 : s.stripes2 && (angDist(th, 0) < 0.1 || angDist(th, PI) < 0.1) ? c2 : c1)));
  for (const [r, a0] of T.regions) if (a0 >= M.waist - 0.06 * k && r === 'pelvis') hides.push(r);
  for (const side of ['L', 'R']) {
    const L = parts['leg' + side], u = L.us;
    const hem = { highThigh: u.midThigh * 0.55, midThigh: u.midThigh * 1.05, knee: u.knee * 1.06, calf: u.knee + (u.ankle - u.knee) * 0.62, ankle: u.ankle - 0.012 * k, floor: u.ankle + 0.01 * k }[s.hem || 'ankle'];
    const flare = s.flare || 0;
    const loff = (d) => base + loose * (1 - sm(0, u.knee, d) * 0.5) + flare * sm(u.midThigh * 0.5, hem, d);
    const cuff = s.cuffHem ? 0.03 * k : 0;
    const lg = sampleLoft(L, { d0: L.prof.d0, d1: hem, rings: QN(Math.max(6, Math.round((hem - L.prof.d0) / (0.055 * k))), 5), radial: QN(12, 8), off: loff, capStart: true, capPush: 0.0005, seam: PI });
    lg.bodyFollow = true;
    out.push(colourise(lg, (d, th) => (cuff && d > hem - cuff ? (s.piping ? c2 : shadeHex(c1, 0.88)) : s.dots && (Math.floor(d / 0.03) + Math.floor(th / 0.35)) % 2 === 0 ? c2 : s.stripes2 && angDist(th, 0) < 0.12 ? c2 : c1)));
    for (const [r, a0, a1] of L.regions) if (a1 <= hem) hides.push(r);
  }
  return { pieces: out, hides };
}
// the skirt envelope: for each angle and height, the distance from the hip centre that clears the torso and both legs
function skirtLoft(body, s, cols, { topD, inner = true, open = 0, startY = null, panel = 0 } = {}) {
  const { parts, P } = body, T = parts.torso, M = torsoMarks(T), k = P.k, out = [];
  const [c1, c2] = cols;
  const yTop = startY ?? T.axis.o.y - (topD ?? M.waist);
  const len = (s.len || 0.25) * P.H, rings = Math.max(s.tiers ? s.tiers * 4 : 6, QN(Math.round(len / (0.05 * k)))), radial = s.pleats ? QE(36, 24) : QE(26, 16);
  const legs = ['L', 'R'].map((sd) => parts['leg' + sd]);
  const v = new THREE.Vector3(), hipCz = T.prof.cz(M.hip);
  const envelope = (th, y) => {
    const c = Math.cos(th), sn = Math.sin(th);
    let r = 0;
    const d = T.axis.o.y - y;
    if (d >= T.prof.d0 && d <= T.prof.d1 - 0.01) { partPoint(T, d, th, 0, true, v); r = Math.hypot(v.x, v.z - hipCz); }
    for (const L of legs) {
      const dl = L.axis.o.y - y; if (dl < L.prof.d0 || dl > L.prof.d1) continue;
      const lr = Math.max(L.prof.ro(dl), L.prof.zf(dl), L.prof.zb(dl));
      r = Math.max(r, L.axis.o.x * c + (L.axis.o.z - hipCz) * sn + lr);
    }
    return r;
  };
  const r0 = []; const NA = radial;
  for (let j = 0; j <= NA; j++) { const th = -PI / 2 + (j / NA) * 2 * PI; r0.push(envelope(th, yTop)); }
  const flare = s.flare ?? 0.4, base = s.base ?? LAYER.dress;
  const build = (offK, inn) => {
    const pos = [], skI = [], skW = [], uvs = [], ds = [], ths = [], idx = [];
    const seam = panel ? FRONT - panel : open ? FRONT + open : -PI / 2, span = panel ? 2 * panel : open ? 2 * PI - 2 * open : 2 * PI;
    for (let i = 0; i <= rings; i++) {
      const t = i / rings, y = yTop - t * len, drop = t * len;
      for (let j = 0; j <= NA; j++) {
        const th = seam + (j / NA) * span;
        const env = envelope(th, y) + base + 0.004 + 0.012 * k * sm(0.0, 0.4, t);
        const top = envelope(th, yTop) + base;
        let r = Math.max(env, top + flare * drop * (s.soft ? 0.85 + 0.15 * t : 1));
        if (s.pleats) r += 0.008 * k * sm(0.02, 0.3, t) * Math.abs(((th / (2 * PI)) * s.pleats % 1) * 2 - 1);
        if (s.tiers) { const tt = (t * s.tiers) % 1; r += 0.012 * k * sm(0.6, 1, tt); }
        r += offK;
        pos.push(Math.cos(th) * r, y, hipCz + Math.sin(th) * r); ds.push(drop); ths.push(th);
        const w = normW(skirtWeights(th, t, 0.05, 0.4));
        skI.push(...w[0]); skW.push(...w[1]); uvs.push((j / NA) * span * 0.15, drop);
      }
    }
    const row = NA + 1;
    for (let i = 0; i < rings; i++) for (let j = 0; j < NA; j++) { const a = i * row + j, b = a + 1, c = a + row, d = c + 1; if (inn) idx.push(a, c, b, b, c, d); else idx.push(a, b, c, b, d, c); }
    return { pos, idx, skI, skW, uvs, ds, ths, row, rings, radial: NA, flip: false, closed: !open && !panel };
  };
  const outer = build(0, false);
  out.push(colourise(outer, (d, th) => (s.tiers && Math.floor((d / len) * s.tiers) % 2 === 1 ? c2 : s.hemBand && d > len - 0.02 ? c2 : c1)));
  if (inner) out.push(colourise(build(-0.004, true), shadeHex(c1, 0.72)));
  return { pieces: out, len, yTop };
}
function skirtPieces(body, s, cols) {
  const { parts, P } = body, T = parts.torso, M = torsoMarks(T), k = P.k;
  const under = body.layer && body.layer.hemD > M.waist + 0.03 * k ? body.layer.hemD - 0.03 * k : 0;
  const top = Math.max(M.waist + 0.004 * k, under);
  // a waistband ring on the torso
  const band = sampleLoft(T, { d0: top - 0.012 * k, d1: top + 0.014 * k, rings: 2, radial: 24, off: LAYER.dress + 0.002, bridge: true });
  const sk = skirtLoft(body, s, cols, { topD: top });
  return { pieces: [colourise(band, shadeHex(cols[0], 0.88)), ...sk.pieces], hides: [] };
}
function dressPieces(body, s, cols) {
  const { parts, P } = body, T = parts.torso, M = torsoMarks(T), k = P.k;
  const top = topPieces(body, { ...s, hemD: M.waist + 0.016 * k, loose: 0.002, base: s.base ?? LAYER.dress }, cols, 'dress');
  const sk = skirtLoft(body, s, cols, { topD: M.waist + 0.004 * k });
  const pieces = [...top.pieces, ...sk.pieces];
  if (s.sash || s.obi) {
    const h = (s.obi ? 0.07 : 0.03) * k;
    const band = sampleLoft(T, { d0: M.waist - h * 0.6, d1: M.waist + h * 0.6, rings: 2, radial: 24, off: (s.base ?? LAYER.dress) + 0.004 + (s.obi ? 0.004 : 0), bridge: true });
    pieces.push(colourise(band, cols[s.obi ? 2 : 1] || cols[1]));
    if (s.obi) { const bow = new THREE.SphereGeometry(0.05 * k, 10, 8); bow.scale(1.3, 0.8, 0.5); const p = partPoint(T, M.waist, -FRONT, 0.03); bow.translate(p.x, p.y, p.z); pieces.push(rigid(bow, B.spine, cols[2])); }
  }
  const hides = top.hides.filter((r) => r !== 'pelvis');
  return { pieces, hides };
}
function setPieces(body, s, cols) {
  const pieces = [], hides = [];
  if (s.under) { const u = topPieces(body, s.under, [cols[1], cols[1], cols[2]], 'top'); pieces.push(...u.pieces); hides.push(...u.hides); }
  if (s.bottom) { const b = bottomPieces(body, { ...s.bottom, base: s.bottom.base ?? (s.top ? LAYER.bottom : LAYER.bottom + 0.004) }, cols, 'bottom'); pieces.push(...b.pieces); hides.push(...b.hides); }
  if (s.top) { const t = topPieces(body, s.top, s.under ? cols : [cols[0], cols[1], cols[2]], s.top.layer || 'top'); pieces.push(...t.pieces); hides.push(...t.hides); }
  if (s.bib) pieces.push(...bib(body, cols));
  return { pieces, hides };
}
function bib(body, cols) {
  const { parts, P } = body, T = parts.torso, M = torsoMarks(T), k = P.k, out = [];
  const piece = sampleLoft(T, { d0: lerp(M.armpit, M.bust, 0.3), d1: M.waistband + 0.02 * k, rings: 6, radial: 8, seam: FRONT - 0.55, span: 1.1, off: 0.024, bridge: true });
  out.push(colourise(piece, cols[0]));
  for (const sx of [1, -1]) {  // straps over the shoulders
    const strap = sampleLoft(T, { d0: -0.01 * k, d1: lerp(M.armpit, M.bust, 0.35), rings: 8, radial: 3, seam: (sx > 0 ? 0.0 : PI) + (sx > 0 ? 0.35 : -0.35) - 0.08, span: 0.16, off: 0.02, bridge: true,
      d0fn: (th) => (Math.sin(th) > 0 ? lerp(M.armpit, M.bust, 0.3) : lerp(M.armpit, M.bust, 0.3)), d1fn: () => -0.005 * k, warp: null });
    out.push(colourise(strap, cols[0]));
    const bk = sampleLoft(T, { d0: -0.005 * k, d1: M.waistband, rings: 8, radial: 3, seam: sx > 0 ? -FRONT + 0.25 : -FRONT - 0.41, span: 0.16, off: 0.02, bridge: true });
    out.push(colourise(bk, cols[0]));
    const g = new THREE.CylinderGeometry(0.008 * k, 0.008 * k, 0.004, 8); g.rotateX(PI / 2); const p = partPoint(T, lerp(M.armpit, M.bust, 0.32), FRONT - sx * 0.4, 0.028, true); g.translate(p.x, p.y, p.z);
    out.push(rigid(g, B.chest, METAL.brass, TEX.metal));
  }
  return out;
}
function outerPieces(body, s, cols) {
  const { parts, P } = body, M = torsoMarks(parts.torso), k = P.k;
  if (body.layer && !s.layerFixed) s = { ...s, base: Math.max(s.base ?? LAYER.outer, body.layer.extent + 0.004) };
  const hemName = s.hem === 'knee' ? 'crotch' : s.hem;
  const t = topPieces(body, { ...s, hem: hemName, cuff: s.cuff, fur: 0 }, cols, 'outer');
  const pieces = [...t.pieces];
  if (s.tails) {   // coat skirt: an open flared panel from the hip down to the knee
    const sk = skirtLoft(body, { len: s.hem === 'knee' ? 0.15 : 0.1, flare: 0.07, base: LAYER.outer + 0.004 }, cols, { topD: HEM(M, 'crotch') - 0.04 * k, open: s.open + 0.02 });
    pieces.push(...sk.pieces);
  }
  if (s.fur) { const T = parts.torso; const f = sampleLoft(T, { d0: -0.03 * k, d1: 0.03 * k, rings: 3, radial: 24, off: (d, th, tt) => LAYER.outer + 0.01 + 0.01 * Math.sin(tt * PI), bridge: true }); pieces.push(colourise(f, cols[1] || CREAM)); }
  return { pieces, hides: [] };
}
function apronPieces(body, cols) {
  const { parts, P } = body, T = parts.torso, M = torsoMarks(T), k = P.k, out = [];
  const piece = sampleLoft(T, { d0: lerp(M.armpit, M.bust, 0.5), d1: M.waist, rings: 5, radial: 8, seam: FRONT - 0.7, span: 1.4, off: 0.03, bridge: true });
  out.push(colourise(piece, cols[0]));
  const sk = skirtLoft(body, { len: 0.22, flare: 0.2, base: 0.03 }, cols, { topD: M.waist, panel: 0.8, inner: true });
  sk.pieces.forEach((p) => out.push(p));
  const tie = sampleLoft(T, { d0: M.waist - 0.012 * k, d1: M.waist + 0.012 * k, rings: 2, radial: 24, off: 0.03, bridge: true }); out.push(colourise(tie, cols[1]));
  const pocket = sampleLoft(T, { d0: M.waist + 0.06 * k, d1: M.waist + 0.12 * k, rings: 2, radial: 4, seam: FRONT - 0.35, span: 0.7, off: 0.035, bridge: true });
  out.push(colourise(pocket, cols[1]));
  return { pieces: out, hides: [] };
}
// rebuild a skirt loft as a front-only panel (apron) — skirtLoft's `open` measures from the front, so flip it to the back
function shoePieces(body, s, cols) {
  const { parts, P } = body, k = P.k, out = [], hides = [];
  const [c1, c2] = cols;
  for (const side of ['L', 'R']) {
    const Fo = parts['foot' + side], L = parts['leg' + side];
    if (s.style === 'sandal') {
      // a sole and two straps; the foot stays visible
      const sole = sampleLoft(Fo, { d0: Fo.prof.d0, d1: Fo.prof.d1, rings: 9, radial: 12, off: 0.006, capStart: true, capEnd: true, capPush: 0.002, seam: -PI / 2, warp: (v) => { v.y = Math.min(v.y, 0.014 * k); } });
      out.push(colourise(sole, TRIM.leather, -1));
      for (const [a, b] of [[0.3, 0.38], [0.62, 0.7]]) { const st = sampleLoft(Fo, { d0: Fo.prof.d1 * a, d1: Fo.prof.d1 * b, rings: 2, radial: 12, off: 0.003, seam: -PI / 2 }); out.push(colourise(st, c1, -1)); }
      continue;
    }
    const chunky = s.chunky ? 0.006 : 0;
    const fluffy = s.style === 'slipper' ? 0.012 : 0;
    const soleH = (s.style === 'sneaker' ? 0.018 : s.style === 'boot' ? 0.016 : s.style === 'slipper' ? 0.014 : 0.01) * k + chunky;
    const sh = sampleLoft(Fo, { d0: Fo.prof.d0, d1: Fo.prof.d1, rings: QN(9, 6), radial: QN(12, 8), off: (d, th) => LAYER.shoe - 0.001 + chunky + fluffy + (s.style === 'sneaker' ? 0.002 : 0), capStart: true, capEnd: true, capPush: 0.003, seam: -PI / 2 });
    const toe = Fo.prof.d1;
    out.push(colourise(sh, (d, th, p) => {
      if (p[1] < soleH) return s.rubber ? shadeHex(c1, 0.85) : s.style === 'sneaker' ? TRIM.sole : s.style === 'boot' && !s.rubber ? TRIM.soleDark : s.style === 'slipper' ? CREAM : TRIM.soleDark;
      if (s.style === 'sneaker' && d > toe * 0.8) return TRIM.sole;
      if (s.style === 'sneaker' && Math.abs(Math.cos(th)) > 0.92 && d > toe * 0.3 && d < toe * 0.62) return c2;
      if (s.style === 'maryjane' && d > toe * 0.38 && d < toe * 0.46 && Math.sin(th) > 0.2) return shadeHex(c1, 0.7);
      if (s.laces && d > toe * 0.3 && d < toe * 0.6 && Math.sin(th) > 0.85) return c2;
      return c1;
    }, -1));
    hides.push('foot' + side);
    // the shoe's opening collar and the leg shaft for boots / loafers
    const shaft = s.shaft ? s.shaft : s.style === 'sneaker' ? 0.06 : s.style === 'slipper' ? 0.0 : 0.0;
    if (shaft > 0) {
      const u = L.us, top = u.ankle - (u.ankle - u.knee) * shaft;
      const bt = sampleLoft(L, { d0: top, d1: L.prof.d1, rings: Math.max(3, Math.round((L.prof.d1 - top) / (0.04 * k))), radial: 14, off: (d) => (s.style === 'boot' ? Math.max(0.02, (body.layer && body.layer.legExtent) || 0) : LAYER.shoe + 0.002) + chunky + (s.style === 'boot' ? 0.006 * sm(u.ankle - 0.02, top, d) : 0), seam: PI });
      out.push(colourise(bt, (d) => (s.style === 'boot' && d < top + 0.018 * k ? shadeHex(c1, s.rubber ? 0.9 : 0.85) : c1), -1));
      for (const [r, a0] of L.regions) if (a0 >= top && r.startsWith('shinB')) hides.push(r);
    }
    if (s.style === 'slipper') { const pom = new THREE.SphereGeometry(0.022 * k, 8, 6); const p = partPoint(Fo, Fo.prof.d1 * 0.62, FRONT, 0.02); pom.translate(p.x, p.y + Fo.centreY, p.z); out.push(rigid(pom, B['foot' + side], CREAM)); }
  }
  return { pieces: out, hides };
}

// ------------------------------------------------------------------------------------------------ head accessories
// built in head units on the head form, moved to character space with the head bone's rest matrix
function headSpace(body, geo) {
  const { P, pivot, headRest } = body; const hu = P.hu;
  geo.translate(-pivot[0], -pivot[1], -pivot[2]); geo.scale(hu, hu, hu); geo.applyMatrix4(headRest); return geo;
}
function hatPieces(body, s, cols) {
  const { F, hatFit } = body, [c1, c2, c3] = cols, out = [];
  const top = (hatFit && hatFit.top) || 1.06, rad = Math.max(0.43, (hatFit && hatFit.radius) || 0.46);
  const cz = F.cz(0.7) - 0.02;
  const lathe = (prof, seg = 24) => { const g = new THREE.LatheGeometry(prof.map(([r, y]) => new THREE.Vector2(Math.max(1e-4, r), y)), seg); g.computeVertexNormals(); return g; };
  const crown = (h, r0, rTop, round = 0.6) => { const pts = []; for (let i = 0; i <= 8; i++) { const t = i / 8; pts.push([lerp(r0, rTop, Math.pow(t, 1.5)) * (t > 0.7 ? Math.cos(((t - 0.7) / 0.3) * PI * 0.5 * round) : 1), t * h]); } pts.push([0, h]); return pts; };
  const put = (g, y, tilt = -0.12, z = cz) => { g.rotateX(tilt); g.translate(0, y, z); return headSpace(body, g); };
  const brim = (rIn, rOut, droop = 0.04, thick = 0.02) => lathe([[rIn, thick], [rOut * 0.98, thick * 0.5 - droop], [rOut, -droop], [rOut * 0.97, -droop - thick * 0.6], [rIn, -thick * 0.3]], 28);
  const band = 0.74 + Math.max(0, top - 1.1) * 0.5;     // the hat band sits at the hairline height, a little higher on big hair
  const H = (h) => Math.max(h, top - band + 0.05);        // crowns always clear the top of the hair
  switch (s.style) {
    case 'straw': out.push(rigid(put(lathe(crown(H(0.24), rad * 0.98, rad * 0.86, 1.0)), band), B.head, TRIM.straw, TEX.fabric), rigid(put(lathe([[rad * 0.99, 0.065], [rad * 1.01, 0.03], [rad * 1.0, 0.0]]), band), B.head, c2), rigid(put(brim(rad * 0.95, rad * 1.9, 0.08, 0.025), band), B.head, TRIM.straw, TEX.fabric)); break;
    case 'floppy': out.push(rigid(put(lathe(crown(H(0.22), rad * 0.98, rad * 0.8, 1.0)), band), B.head, c1, TEX.fabric), rigid(put(lathe([[rad * 0.99, 0.06], [rad * 1.01, 0.02], [rad, 0]]), band), B.head, c2), rigid(put(brim(rad * 0.95, rad * 1.75, 0.16, 0.022), band), B.head, c1, TEX.fabric)); break;
    case 'bucket': out.push(rigid(put(lathe(crown(H(0.2), rad * 1.0, rad * 0.82, 1.0)), band), B.head, c1, TEX.fabric), rigid(put(brim(rad * 0.97, rad * 1.38, 0.1, 0.02), band), B.head, c1, TEX.fabric)); break;
    case 'witch': { const pts = []; for (let i = 0; i <= 10; i++) { const t = i / 10; pts.push([rad * (1 - t) ** 1.4 + 0.01, t * 0.75]); } out.push(rigid(put(lathe(pts), band, -0.2), B.head, c1, TEX.fabric), rigid(put(lathe([[rad * 0.99, 0.07], [rad * 1.0, 0.0]]), band), B.head, c2), rigid(put(brim(rad * 0.95, rad * 2.0, 0.06, 0.02), band), B.head, c1, TEX.fabric)); break; }
    case 'beanie': { const g = lathe(crown(H(0.3) + 0.04, rad * 1.02, rad * 0.95, 1.0)); out.push(rigid(put(g, band - 0.04, -0.2), B.head, c1, TEX.fabric), rigid(put(lathe([[rad * 1.05, 0.075], [rad * 1.07, 0.04], [rad * 1.05, 0.0]]), band - 0.04, -0.2), B.head, shadeHex(c1, 0.9), TEX.fabric));
      const pom = new THREE.SphereGeometry(0.09, 10, 8); out.push(rigid(put(pom, band - 0.04 + H(0.3) + 0.06, -0.2, cz - 0.04), B.head, mixHex(c1, CREAM, 0.5), TEX.fabric)); break; }
    case 'cap': { out.push(rigid(put(lathe(crown(H(0.22) + 0.02, rad * 1.0, rad * 0.9, 1.0)), band - 0.02, -0.18), B.head, c1, TEX.fabric));
      const vis = new THREE.CylinderGeometry(rad * 0.85, rad * 0.85, 0.02, 20, 1, false, -PI * 0.45, PI * 0.9); vis.scale(1, 1, 1.15); vis.translate(0, 0, rad * 0.35); out.push(rigid(put(vis, band - 0.01, -0.1), B.head, c2, TEX.fabric)); break; }
    case 'beret': { const g = lathe([[rad * 0.96, 0], [rad * 1.15, 0.06], [rad * 1.12, 0.12], [rad * 0.6, 0.17], [0, 0.18]], 24); g.rotateZ(0.25); out.push(rigid(put(g, Math.max(band + 0.07, top - 0.1), -0.15), B.head, c1, TEX.fabric)); break; }
    case 'bow': { // a ribbon bow on the side of the head
      const p = headPoint(F, 0.84, 0.35, 0.12);
      for (const sx of [1, -1]) { const lobe = new THREE.SphereGeometry(0.09, 10, 8); lobe.scale(1.1, 0.75, 0.4); lobe.rotateZ(sx * 0.35); lobe.translate(sx * 0.09, 0, 0); lobe.rotateY(0.9); lobe.translate(p.x, p.y, p.z); out.push(rigid(headSpace(body, lobe), B.head, c1, TEX.fabric)); }
      const knot = new THREE.SphereGeometry(0.045, 8, 6); knot.translate(p.x, p.y, p.z); out.push(rigid(headSpace(body, knot), B.head, shadeHex(c1, 0.85), TEX.fabric)); break; }
    case 'flowers': {
      const ring = []; for (let i = 0; i < 14; i++) { const th = (i / 14) * 2 * PI, p = headPoint(F, 0.78 + 0.05 * Math.sin(th), th, 0.1); ring.push(p); }
      ring.forEach((p, i) => { const fl = new THREE.SphereGeometry(i % 2 ? 0.05 : 0.065, 8, 6); fl.scale(1, 0.6, 1); fl.translate(p.x, p.y, p.z); out.push(rigid(headSpace(body, fl), B.head, i % 3 === 0 ? c2 : i % 3 === 1 ? c1 : CREAM, -1)); if (i % 2 === 0) { const lf = new THREE.SphereGeometry(0.04, 6, 4); lf.scale(1.4, 0.3, 0.7); lf.translate(p.x * 1.02, p.y - 0.03, p.z * 1.02); out.push(rigid(headSpace(body, lf), B.head, c3, -1)); } });
      break; }
  }
  return { pieces: out, hides: [] };
}
function glassesPieces(body, s, cols) {
  const { F } = body, out = [], E = F.eye, [c1] = cols;
  const y = E.y + 0.005, w = E.w * (s.style === 'sun' ? 0.68 : 0.62), h = E.w * (s.style === 'round' ? 0.62 : 0.5);
  for (const sx of [1, -1]) {
    const cx = sx * E.x, p = headPoint(F, y, Math.atan2(F.zf(y) * 0.9, cx / Math.max(0.05, F.rx(y)) * 0.6 + 1e-3) * 0 + (sx > 0 ? FRONT - 0.45 : FRONT + 0.45), 0.06);
    const zf = F.cz(y) + F.zf(y) + 0.055;
    const shape = s.style === 'round' ? new THREE.EllipseCurve(0, 0, w, h) : null;
    const pts = [];
    for (let i = 0; i <= 24; i++) { const a = (i / 24) * 2 * PI; let x = Math.cos(a) * w, yy = Math.sin(a) * h; if (s.style !== 'round') { const e = 0.35; x = Math.sign(Math.cos(a)) * Math.pow(Math.abs(Math.cos(a)), e) * w; yy = Math.sign(Math.sin(a)) * Math.pow(Math.abs(Math.sin(a)), e) * h; } pts.push(new THREE.Vector3(cx + x, y + yy, zf - Math.abs(x + cx) * 0.25 * Math.abs(x + cx))); }
    const frame = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true), 24, s.style === 'round' ? 0.008 : 0.012, 5, true);
    out.push(rigid(headSpace(body, frame), B.head, s.style === 'round' ? METAL.brass : c1, -1));
    if (s.style === 'sun') { const lens = new THREE.ShapeGeometry(new THREE.Shape(pts.map((p) => new THREE.Vector2(p.x, p.y)))); const lp = lens.attributes.position; for (let i = 0; i < lp.count; i++) lp.setZ(i, zf - 0.004 - Math.abs(lp.getX(i)) * 0.25 * Math.abs(lp.getX(i))); lens.computeVertexNormals(); out.push(rigid(headSpace(body, lens), B.head, TRIM.lens, -1)); }
    // the arm of the glasses back to the ear
    const arm = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(cx + sx * w, y + h * 0.3, zf - 0.02), new THREE.Vector3(sx * (F.rx(y) + 0.03), y + 0.02, F.cz(y) + 0.12), new THREE.Vector3(sx * (F.rx(y) + 0.02), y - 0.02, F.cz(y) - 0.05)]), 6, 0.007, 4);
    out.push(rigid(headSpace(body, arm), B.head, s.style === 'round' ? METAL.brass : c1, -1));
  }
  const bridgeC = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(E.x - w, y + h * 0.2, F.cz(y) + F.zf(y) + 0.05), new THREE.Vector3(0, y + h * 0.35, F.cz(y) + F.zf(y) + 0.065), new THREE.Vector3(-E.x + w, y + h * 0.2, F.cz(y) + F.zf(y) + 0.05)]), 6, 0.007, 4);
  out.push(rigid(headSpace(body, bridgeC), B.head, s.style === 'round' ? METAL.brass : c1, -1));
  return { pieces: out, hides: [] };
}
function jewelryPieces(body, s, cols) {
  const { parts, P, F } = body, T = parts.torso, M = torsoMarks(T), k = P.k, out = [], [c1, c2] = cols;
  const gold = s.style === 'necklace' ? METAL.brass : c1;
  if (s.style === 'necklace' || s.style === 'pendant') {
    const pts = []; for (let i = 0; i <= 32; i++) { const th = -PI / 2 + (i / 32) * 2 * PI, d = 0.012 * k + (M.armpit - M.top) * 0.35 * Math.pow(Math.max(0, Math.sin(th)), 2); pts.push(partPoint(T, d, th, 0.016, true)); }
    const chain = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true), 48, 0.0022 * k, 4, true);
    out.push(rigid(chain, B.chest, s.style === 'pendant' ? METAL.brass : gold, TEX.metal));
    if (s.style === 'pendant') { const p = pts[16]; const hrt = new THREE.SphereGeometry(0.011 * k, 8, 6); hrt.scale(1, 1, 0.5); hrt.translate(p.x, p.y - 0.012 * k, p.z + 0.004); out.push(rigid(hrt, B.chest, c2, -1)); }
  }
  if (s.style === 'earrings') for (const sx of [1, -1]) { const g = new THREE.SphereGeometry(0.028, 8, 6); g.translate(sx * (F.rx(0.3) + 0.0), 0.28, F.cz(0.3) - 0.03); out.push(rigid(headSpace(body, g), B.head, CREAM, -1)); }
  if (s.style === 'bracelet') { const A = parts.armL, d = P.upperArm + P.foreArm * 0.9; const pts = []; for (let i = 0; i <= 16; i++) pts.push(partPoint(A, d, (i / 16) * 2 * PI, 0.004)); const g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true), 20, 0.004 * k, 4, true); out.push(rigid(g, B.lowerArmL, c1, TEX.metal)); }
  if (s.style === 'scarf') {
    const sc = sampleLoft(T, { d0: -0.04 * k, d1: 0.035 * k, rings: 3, radial: 24, off: (d, th, t) => 0.024 + 0.014 * Math.sin(t * PI), bridge: true });
    out.push(colourise(sc, (d, th) => (Math.floor(th * 3) % 2 ? c1 : c2)));
    const tail = sampleLoft(T, { d0: 0.02 * k, d1: (M.bust - M.top) * 1.1, rings: 6, radial: 4, seam: FRONT - 0.42, span: 0.3, off: 0.032, bridge: true });
    out.push(colourise(tail, (d) => (Math.floor(d / (0.03 * k)) % 2 ? c1 : c2)));
  }
  if (s.style === 'clip') { const p = headPoint(F, 0.66, FRONT - 0.85, 0.09); const g = new THREE.CylinderGeometry(0.05, 0.05, 0.02, 5); g.rotateX(PI / 2); g.rotateY(0.6); g.translate(p.x, p.y, p.z); out.push(rigid(headSpace(body, g), B.head, c1, -1)); }
  return { pieces: out, hides: [] };
}
function bagPieces(body, s, cols) {
  const { parts, P } = body, T = parts.torso, M = torsoMarks(T), k = P.k, out = [], [c1, c2] = cols;
  const rbox = (w, h, d, r) => { const g = new THREE.BoxGeometry(w, h, d, 4, 4, 4), p = g.attributes.position, v = new THREE.Vector3(); for (let i = 0; i < p.count; i++) { v.set(p.getX(i), p.getY(i), p.getZ(i)); const ix = w / 2 - r, iy = h / 2 - r, iz = d / 2 - r; const c = new THREE.Vector3(clamp(v.x, -ix, ix), clamp(v.y, -iy, iy), clamp(v.z, -iz, iz)); const n = v.clone().sub(c); if (n.lengthSq() > 1e-10) n.normalize().multiplyScalar(r); p.setXYZ(i, c.x + n.x, c.y + n.y, c.z + n.z); } g.computeVertexNormals(); return g; };
  if (s.style === 'backpack') {
    const back = partPoint(T, M.bust + 0.02 * k, -FRONT, 0.0, true);
    const g = rbox(0.26 * k, 0.3 * k, 0.12 * k, 0.04 * k); g.translate(0, back.y, back.z - 0.075 * k); out.push(rigid(g, B.chest, c1, TEX.fabric));
    const pk = rbox(0.18 * k, 0.12 * k, 0.05 * k, 0.02 * k); pk.translate(0, back.y - 0.07 * k, back.z - 0.14 * k); out.push(rigid(pk, B.chest, c2, TEX.fabric));
    for (const sx of [1, -1]) { const st = sampleLoft(T, { d0: -0.01 * k, d1: M.bust, rings: 8, radial: 3, seam: (sx > 0 ? 0.32 : PI - 0.48), span: 0.16, off: 0.03, bridge: true }); out.push(colourise(st, shadeHex(c1, 0.8))); }
  } else if (s.style === 'tote') {
    const side = parts.torso, p = partPoint(side, M.hip, 0.15, 0.06, true);
    const g = rbox(0.08 * k, 0.3 * k, 0.26 * k, 0.015 * k); g.translate(p.x + 0.04 * k, p.y, p.z); out.push(rigid(g, (x, y, z) => normW([[B.hips, 0.6], [B.spine, 0.4]]), c1, TEX.fabric));
    const strap = sampleLoft(T, { d0: -0.005 * k, d1: M.hip - 0.12 * k, rings: 10, radial: 3, seam: 0.05, span: 0.16, off: (d) => 0.03 + 0.02 * sm(M.bust, M.hip, d), bridge: true });
    out.push(colourise(strap, c2));
  } else {
    // satchel: a cross-body strap from the right shoulder to a bag on the left hip
    const pts = []; for (let i = 0; i <= 16; i++) { const t = i / 16, d = lerp(-0.01 * k, M.hip, t), th = lerp(PI - 0.35, 0.35 + FRONT * 0.0, t); pts.push(partPoint(T, d, lerp(PI - 0.3, FRONT * 0.15, t) + (t < 0.5 ? 0 : 0), 0.028, true)); }
    const ptsF = []; for (let i = 0; i <= 16; i++) { const t = i / 16; ptsF.push(partPoint(T, lerp(-0.005 * k, M.waist + 0.04 * k, t), lerp(PI - 0.25, 0.25, t) + Math.sin(t * PI) * 1.2, 0.03, true)); }
    const strap = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(ptsF), 24, 0.009 * k, 4); strap.scale(1, 1, 1);
    out.push(rigid(strap, (x, y, z) => normW(T.weights(T.axis.o.y - y, 0, new THREE.Vector3(x, y, z))), shadeHex(c1, 0.85), -1));
    const end = ptsF[16]; const g = rbox(0.07 * k, 0.17 * k, 0.22 * k, 0.02 * k); g.translate(end.x + 0.035 * k, end.y - 0.08 * k, end.z); out.push(rigid(g, (x, y, z) => normW([[B.hips, 0.7], [B.spine, 0.3]]), c1, -1));
    const flap = rbox(0.075 * k, 0.09 * k, 0.225 * k, 0.015 * k); flap.translate(end.x + 0.04 * k, end.y - 0.04 * k, end.z); out.push(rigid(flap, (x, y, z) => normW([[B.hips, 0.7], [B.spine, 0.3]]), shadeHex(c1, 0.82), -1));
  }
  return { pieces: out, hides: [] };
}

// ------------------------------------------------------------------------------------------------ public
export function garmentPieces(id, body, colors) {
  const item = WARDROBE_BY_ID[id]; if (!item) return null;
  const s = item.spec, cols = palette(item, colors);
  switch (s.kind) {
    case 'top': return topPieces(body, s, cols, 'top');
    case 'bottom': return bottomPieces(body, s, cols);
    case 'skirt': return skirtPieces(body, s, cols);
    case 'dress': { const r = dressPieces(body, s, cols); return r; }
    case 'set': return setPieces(body, s, cols);
    case 'outer': return outerPieces(body, s, cols);
    case 'apron': return apronPieces(body, cols);
    case 'shoe': return shoePieces(body, s, cols);
    case 'hat': return hatPieces(body, s, cols);
    case 'glasses': return glassesPieces(body, s, cols);
    case 'jewelry': return jewelryPieces(body, s, cols);
    case 'bag': return bagPieces(body, s, cols);
  }
  return null;
}
// many garments -> one skinned geometry (one draw call) + the set of hidden body regions
export function outfitGeometry(list, body) {
  QK = body.q || 1;
  const pieces = [], hides = new Set();
  // layering: what lies under what. A top's own thickness pushes outerwear out; a top that hangs below the waist makes a
  // skirt start under its hem (the skirt then flares from there, never through the top).
  const specs = list.map(({ id }) => WARDROBE_BY_ID[id] && WARDROBE_BY_ID[id].spec).filter(Boolean);
  const topSpec = specs.find((s) => s.kind === 'top') || (specs.find((s) => s.kind === 'set' && (s.top || s.under)) || {}).top || (specs.find((s) => s.kind === 'set') || {}).under;
  const M = torsoMarks(body.parts.torso), k = body.P.k;
  body.layer = topSpec ? { extent: (topSpec.base ?? LAYER.top) + (topSpec.loose || 0) * 1.4 + 0.006, hemD: topSpec.hemD ?? HEM(M, topSpec.hem || 'hip') } : { extent: LAYER.top, hemD: 0 };
  const bot = specs.find((s) => s.kind === 'bottom') || (specs.find((s) => s.kind === 'set' && s.bottom) || {}).bottom;
  body.layer.legExtent = bot ? (bot.base ?? LAYER.bottom) + (bot.loose || 0) * 0.6 + (bot.flare || 0) + 0.006 : 0;
  for (const { id, colors } of list) { const r = garmentPieces(id, body, colors); if (!r) continue; pieces.push(...r.pieces); r.hides.forEach((h) => hides.add(h)); }
  if (!pieces.length) return { geometry: null, hides };
  const geo = lofsToGeometry(pieces, { colors: true });
  // trousers get the same smooth hip normals as the body (no crease where the legs leave the seat)
  if (list.some(({ id }) => { const s = WARDROBE_BY_ID[id] && WARDROBE_BY_ID[id].spec; return s && (s.kind === 'bottom' || (s.kind === 'set' && s.bottom)); })) {
    const sub = new THREE.BufferGeometry(); sub.setAttribute('position', geo.attributes.position); sub.setAttribute('normal', geo.attributes.normal);
    const keep = new Float32Array(geo.attributes.normal.array);
    hipNormalSmoother(body.P, body.parts)(sub);
    // only pieces that follow the body surface (not skirts, coats, bags) take the smoothed normals
    for (const p of pieces) if (!p.bodyFollow) geo.attributes.normal.array.set(keep.subarray(p.vStart * 3, (p.vStart + p.pos.length / 3) * 3), p.vStart * 3);
  }
  // rigid accessories keep their own normals
  const nm = geo.attributes.normal;
  for (const p of pieces) if (p.rigidNormals) nm.array.set(p.rigidNormals, p.vStart * 3);
  const n = geo.attributes.position.count, tex = new Float32Array(n), emit = new Float32Array(n);
  for (const p of pieces) { const c = p.pos.length / 3; tex.fill(p.tex ?? -1, p.vStart, p.vStart + c); }
  geo.setAttribute('aTex', new THREE.BufferAttribute(tex, 1)); geo.setAttribute('aEmit', new THREE.BufferAttribute(emit, 1));
  geo.computeBoundingSphere();
  return { geometry: geo, hides };
}
export function garmentGeometry(id, body, colors) { const item = WARDROBE_BY_ID[id]; return outfitGeometry([{ id, colors }], body); }
