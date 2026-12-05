// MEADOWLIGHT — furniture (Tutorial Part 6.2). The FURNITURE catalog and its geometry recipes.
// Every piece: origin at the middle of its footprint on the floor (or the middle of its back on a wall, or its top on a
// ceiling), front facing +z, size [w, h, d] in metres (w along x, h up, d along z). Pieces are built from the same soft
// shapes as everything else and merge into a room's single mesh. Colour slots (`colorable`) take palette colours; the
// `materials` list names wood finishes (palette WOOD keys) for the `wood` slot.
//   placeOn: floor | surface (on a table top) | wall (back against a wall; y = mounting height of its bottom) | ceiling
//   surfaces: [{ y, w, d }] tops other pieces can stand on (y above the piece's origin)
//   interact: { kind, label, at: [dx, dz] where the character goes (piece frame), face: 'out' (looks the way the piece
//             faces, e.g. sitting) | 'in' (looks at the piece, e.g. cooking) }
//   light: { color, range, y } a real light the lighting system creates at night (lamps)
import * as THREE from 'three';
import { rbox, softCyl, lathe, sphere, blob, tube, slab, roundedRectShape, finish, place, merge, tris } from '../core/geom.js';
import { mlMat, TEX } from '../core/materials.js';
import { hexToLin, mixHex, shadeHex, CREAM, INK, WOOD, FABRIC, METAL, FLOWER, FOLIAGE, GLASS, LAMP, CLOTH, FLOOR, WALL, TRIM, ROOF, GROUND } from '../core/palette.js';
import { cbox, bx, P, arcTube, KC, bud } from './kit.js';
import { rng } from '../core/noise.js';

const lin = hexToLin;
// derived colours used by furniture (all from palette entries)
export const FC = {
  pot: ROOF.terracotta, potLight: shadeHex(ROOF.terracotta, 1.12), soil: shadeHex(GROUND.soil, 0.8), leaf: FOLIAGE.bush[0], leafLight: FOLIAGE.bush[1], leafDark: FOLIAGE.bush[2],
  mirror: mixHex(GLASS.day, CREAM, 0.5), screen: shadeHex(INK, 1.25), screenGlow: mixHex(FABRIC.sky, CREAM, 0.3), felt: shadeHex(FABRIC.teal, 0.85), porcelain: CREAM,
  chalk: shadeHex(INK, 1.15), cork: shadeHex(WOOD.honey, 0.9), steel: METAL.silver, water: mixHex(GLASS.day, FABRIC.sky, 0.5), bread: shadeHex(WOOD.honey, 1.05),
  crust: shadeHex(WOOD.oak, 0.95), flame: LAMP.warm, ember: shadeHex(FABRIC.coral, 0.95),
};
const leafFn = (a = FC.leaf, b = FC.leafLight, c = FC.leafDark) => { const A = lin(a), B = lin(b), C = lin(c); return (x, y, z, nx, ny) => (ny > 0.35 ? B : ny < -0.25 ? C : A); };
const vg = (lo, hi, y0, y1) => { const a = lin(lo), b = lin(hi); return (x, y) => { const t = Math.max(0, Math.min(1, (y - y0) / (y1 - y0))); return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }; };

// ---------------------------------------------------------------- small builders
const legs4 = (w, d, h, c, r = 0.025, inset = 0.06, taper = 0.7) => [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([sx, sz]) =>
  P(lathe([[r, 0], [r * taper * 1.1, 0.02], [r, h * 0.6], [r * 1.1, h]], 6), c, { tex: TEX.wood }, { x: sx * (w / 2 - inset), z: sz * (d / 2 - inset) }));
const cushion = (w, h, d, c, tr, tex = TEX.fabric) => P(rbox(w, h, d, Math.min(h * 0.45, 0.06), 1), c, { tex }, tr);
const potPlant = (r, h, c = FC.pot) => [P(lathe([[r * 0.7, 0], [r * 0.78, 0.02], [r, h * 0.85], [r * 1.08, h * 0.9], [r * 1.06, h]], r < 0.1 ? 8 : 12), c, {}),
  P(new THREE.CircleGeometry(r * 0.98, r < 0.1 ? 8 : 12).rotateX(-Math.PI / 2), FC.soil, {}, { y: h - 0.03 })];
const book = (w, h, d, c, tr) => P(bx(w, h, d), c, {}, tr);
const BOOKC = [FABRIC.coral, FABRIC.teal, FABRIC.mustard, FABRIC.navy, FABRIC.sage, FABRIC.rose, FABRIC.lilac, CREAM, FABRIC.terracotta, FABRIC.sky];
function bookRow(len, y, z, depth, seed, maxH = 0.28) {
  const r = rng(seed), out = []; let x = -len / 2 + 0.02;
  while (x < len / 2 - 0.06) {
    const w = 0.03 + r() * 0.035, h = maxH * (0.72 + r() * 0.28);
    if (r() < 0.12 && x < len / 2 - 0.3) { const L = 0.22 + r() * 0.06; out.push(book(L, 0.035, depth * 0.85, BOOKC[Math.floor(r() * BOOKC.length)], { x: x + L / 2, y: y + 0.0175, z })); out.push(book(L - 0.03, 0.035, depth * 0.8, BOOKC[Math.floor(r() * BOOKC.length)], { x: x + L / 2, y: y + 0.0525, z })); x += L + 0.02; continue; }
    out.push(book(w, h, depth * (0.8 + r() * 0.15), BOOKC[Math.floor(r() * BOOKC.length)], { x: x + w / 2, y: y + h / 2, z }));
    x += w + 0.003;
    if (r() < 0.08) x += 0.08;
  }
  return out;
}
// an original little picture made of shapes (no textures): sky, land, sun/moon, flowers. kind: hills | sea | flowers | sunset
function art(kind, w, h, z) {
  const out = [], L = (sh, c, dz) => out.push(P(new THREE.ShapeGeometry(sh, 10), c, {}, { z: z + dz }));
  const rect = (x0, y0, x1, y1) => { const s = new THREE.Shape(); s.moveTo(x0, y0); s.lineTo(x1, y0); s.lineTo(x1, y1); s.lineTo(x0, y1); s.closePath(); return s; };
  const hill = (x0, x1, y0, peak, cx) => { const s = new THREE.Shape(); s.moveTo(x0, y0); s.quadraticCurveTo(cx, peak * 2 - y0, x1, y0); s.closePath(); return s; };
  const disc = (cx, cy, r) => { const s = new THREE.Shape(); s.absarc(cx, cy, r, 0, Math.PI * 2, false); return s; };
  const W = w / 2, H = h / 2;
  const sky = { hills: [mixHex(FABRIC.sky, CREAM, 0.15), CREAM], sea: [FABRIC.sky, CREAM], flowers: [FABRIC.mint, CREAM], sunset: [FABRIC.coral, FABRIC.mustard] }[kind];
  out.push(P(new THREE.PlaneGeometry(w, h, 1, 4), vg(mixHex(sky[0], CREAM, 0.15), mixHex(sky[0], sky[1], 0.6), H, -H), {}, { z }));
  if (kind === 'hills') {
    L(disc(W * 0.45, H * 0.45, h * 0.12), FABRIC.mustard, 0.002);
    L(hill(-W, W * 0.6, -H, H * 0.25, -W * 0.3), FOLIAGE.birch[0], 0.004); L(hill(-W * 0.2, W, -H, H * 0.05, W * 0.5), FOLIAGE.oak[1], 0.006);
    L(rect(-W, -H, W, -H * 0.55), FOLIAGE.oak[0], 0.008);
    for (let i = 0; i < 5; i++) L(disc(-W * 0.7 + i * W * 0.35, -H * 0.72, h * 0.035), [FLOWER.tulip[0], FLOWER.tulip[2], CREAM, FLOWER.tulip[3], FLOWER.tulip[2]][i], 0.01);
  } else if (kind === 'sea') {
    L(disc(-W * 0.4, H * 0.4, h * 0.1), CREAM, 0.002);
    L(rect(-W, -H, W, -H * 0.1), FABRIC.teal, 0.004); L(rect(-W, -H, W, -H * 0.45), mixHex(FABRIC.teal, FABRIC.navy, 0.4), 0.006);
    const sail = new THREE.Shape(); sail.moveTo(W * 0.2, -H * 0.15); sail.lineTo(W * 0.45, -H * 0.15); sail.lineTo(W * 0.32, H * 0.45); sail.closePath(); L(sail, CREAM, 0.008);
    L(rect(W * 0.12, -H * 0.25, W * 0.52, -H * 0.12), FABRIC.coral, 0.008);
  } else if (kind === 'flowers') {
    L(disc(0, -H * 0.05, h * 0.3), mixHex(FABRIC.mint, CREAM, 0.5), 0.002);
    const vase = new THREE.Shape(); vase.moveTo(-W * 0.22, -H * 0.85); vase.lineTo(W * 0.22, -H * 0.85); vase.quadraticCurveTo(W * 0.35, -H * 0.4, W * 0.12, -H * 0.15); vase.lineTo(-W * 0.12, -H * 0.15); vase.quadraticCurveTo(-W * 0.35, -H * 0.4, -W * 0.22, -H * 0.85); L(vase, FABRIC.navy, 0.004);
    const fl = [FLOWER.tulip[0], FLOWER.tulip[3], FLOWER.tulip[2], FLOWER.hydrangea[1], FLOWER.tulip[1]];
    for (let i = 0; i < 5; i++) { const a = -0.9 + i * 0.45; L(disc(Math.sin(a) * W * 0.45, H * 0.1 + Math.cos(a) * H * 0.4, h * 0.1), fl[i], 0.006); L(disc(Math.sin(a) * W * 0.45, H * 0.1 + Math.cos(a) * H * 0.4, h * 0.035), FLOWER.centre, 0.008); }
  } else {
    L(disc(0, -H * 0.2, h * 0.22), mixHex(FABRIC.mustard, CREAM, 0.4), 0.002);
    L(hill(-W, W, -H, -H * 0.15, 0), FABRIC.plum || FABRIC.lilac, 0.004); L(rect(-W, -H, W, -H * 0.6), mixHex(FABRIC.navy, FABRIC.lilac, 0.4), 0.006);
    for (let i = 0; i < 3; i++) L(disc(-W * 0.5 + i * W * 0.5, H * 0.55 - i * H * 0.08, h * 0.02), CREAM, 0.004);
  }
  return out;
}

// ---------------------------------------------------------------- the catalog
const S = (id, name, category, size, price, unlockLevel, defaults, build, more = {}) => ({ id, name, category, size, price, unlockLevel, defaults,
  colorable: Object.keys(defaults), materials: defaults.wood ? ['oak', 'walnut', 'light', 'honey', 'cherry', 'white', 'black'] : [], placeOn: 'floor', scalable: false, surfaces: [], rooms: [], build, ...more });

export const FURNITURE = [
  // ------------------------------------------------ sofas
  S('sofa_classic', 'Rolled-Arm Sofa', 'sofa', [2.1, 0.86, 0.92], 820, 1, { fabric: FABRIC.sage, cushion: FABRIC.cream, wood: WOOD.walnut }, (c) => {
    const p = [...legs4(2.0, 0.8, 0.12, c.wood, 0.035, 0.08)];
    p.push(P(cbox(2.0, 0.24, 0.84, 0.05), c.fabric, { tex: TEX.fabric }, { y: 0.24 }));
    p.push(P(cbox(1.98, 0.5, 0.22, 0.06), c.fabric, { tex: TEX.fabric }, { y: 0.58, z: -0.33, rx: -0.12 }));
    for (const s of [-1, 1]) { p.push(cushion(0.24, 0.36, 0.86, c.fabric, { x: s * 0.94, y: 0.42 })); p.push(P(tube([[0, 0, -0.38], [0, 0, 0.38]], 0.15, 9), shadeHex(c.fabric, 1.03), { tex: TEX.fabric }, { x: s * 0.94, y: 0.6, z: 0 })); }
    for (let i = 0; i < 3; i++) { p.push(cushion(0.56, 0.14, 0.62, shadeHex(c.fabric, 1.04), { x: -0.57 + i * 0.57, y: 0.42, z: 0.08 })); p.push(cushion(0.55, 0.38, 0.16, shadeHex(c.fabric, 1.06), { x: -0.57 + i * 0.57, y: 0.66, z: -0.2, rx: -0.18 })); }
    p.push(cushion(0.34, 0.3, 0.12, c.cushion, { x: -0.62, y: 0.62, z: -0.05, rx: -0.3, rz: 0.15 })); p.push(cushion(0.34, 0.3, 0.12, c.cushion, { x: 0.62, y: 0.62, z: -0.05, rx: -0.3, rz: -0.15 }));
    return p;
  }, { scalable: true, winH: 0.83, seat: { y: 0.46, n: 3 }, rooms: ['living'], interact: { kind: 'sit', label: 'Sit', at: [0, 0.1], face: 'out' } }),
  S('sofa_modern', 'Modern Sofa', 'sofa', [1.9, 0.78, 0.88], 760, 1, { fabric: FABRIC.charcoal, cushion: FABRIC.mustard, metal: METAL.black }, (c) => {
    const p = [];
    for (const [x, z] of [[-0.85, -0.35], [0.85, -0.35], [-0.85, 0.35], [0.85, 0.35]]) p.push(P(softCyl(0.02, 0.14, 6, 0.2), c.metal, {}, { x, z }));
    p.push(P(cbox(1.9, 0.22, 0.86, 0.04), c.fabric, { tex: TEX.fabric }, { y: 0.25 }));
    p.push(P(cbox(1.9, 0.42, 0.18, 0.05), c.fabric, { tex: TEX.fabric }, { y: 0.57, z: -0.34 }));
    for (const s of [-1, 1]) p.push(P(cbox(0.16, 0.34, 0.86, 0.05), c.fabric, { tex: TEX.fabric }, { x: s * 0.87, y: 0.52 }));
    for (const s of [-1, 1]) { p.push(cushion(0.78, 0.13, 0.64, shadeHex(c.fabric, 1.08), { x: s * 0.4, y: 0.42, z: 0.08 })); p.push(cushion(0.76, 0.36, 0.14, shadeHex(c.fabric, 1.1), { x: s * 0.4, y: 0.64, z: -0.2, rx: -0.12 })); }
    p.push(cushion(0.36, 0.32, 0.12, c.cushion, { x: 0.55, y: 0.62, z: -0.06, rx: -0.25, rz: -0.2 }));
    return p;
  }, { scalable: true, seat: { y: 0.45, n: 2 }, rooms: ['living', 'game'], interact: { kind: 'sit', label: 'Sit', at: [0, 0.1], face: 'out' } }),
  S('loveseat', 'Loveseat', 'sofa', [1.45, 0.86, 0.86], 560, 1, { fabric: FABRIC.rose, cushion: FABRIC.cream, wood: WOOD.honey }, (c) => {
    const p = [...legs4(1.35, 0.74, 0.12, c.wood, 0.03, 0.08)];
    p.push(cushion(1.35, 0.24, 0.8, c.fabric, { y: 0.24 }));
    p.push(P(rbox(1.33, 0.52, 0.2, 0.09, 1), c.fabric, { tex: TEX.fabric }, { y: 0.6, z: -0.31, rx: -0.12 }));
    for (const s of [-1, 1]) p.push(P(rbox(0.2, 0.42, 0.8, 0.09, 1), c.fabric, { tex: TEX.fabric }, { x: s * 0.64, y: 0.45 }));
    for (const s of [-1, 1]) p.push(cushion(0.52, 0.14, 0.58, shadeHex(c.fabric, 1.05), { x: s * 0.27, y: 0.42, z: 0.07 }));
    p.push(cushion(0.32, 0.28, 0.12, c.cushion, { x: -0.36, y: 0.6, z: -0.08, rx: -0.3, rz: 0.15 }));
    return p;
  }, { scalable: true, winH: 0.83, seat: { y: 0.46, n: 2 }, rooms: ['living', 'sunroom'], interact: { kind: 'sit', label: 'Sit', at: [0, 0.1], face: 'out' } }),
  S('armchair', 'Wingback Armchair', 'chair', [0.86, 1.0, 0.86], 380, 1, { fabric: FABRIC.mustard, wood: WOOD.walnut }, (c) => {
    const p = [...legs4(0.76, 0.72, 0.14, c.wood, 0.03, 0.06)];
    p.push(cushion(0.76, 0.24, 0.76, c.fabric, { y: 0.26 }));
    p.push(P(rbox(0.74, 0.72, 0.16, 0.07, 1), c.fabric, { tex: TEX.fabric }, { y: 0.66, z: -0.32, rx: -0.1 }));
    for (const s of [-1, 1]) { p.push(P(rbox(0.14, 0.32, 0.72, 0.06, 1), c.fabric, { tex: TEX.fabric }, { x: s * 0.36, y: 0.52 })); p.push(P(rbox(0.12, 0.42, 0.26, 0.05, 1), c.fabric, { tex: TEX.fabric }, { x: s * 0.33, y: 0.86, z: -0.24 })); }
    p.push(cushion(0.56, 0.12, 0.6, shadeHex(c.fabric, 1.06), { y: 0.43, z: 0.05 }));
    return p;
  }, { seat: { y: 0.46, n: 1 }, rooms: ['living', 'study', 'bedroom'], interact: { kind: 'sit', label: 'Sit', at: [0, 0.08], face: 'out' } }),
  S('rocking_chair', 'Rocking Chair', 'chair', [0.62, 1.05, 1.05], 340, 3, { wood: WOOD.honey, fabric: FABRIC.coral }, (c) => {
    const p = [];
    for (const s of [-1, 1]) { p.push(P(arcTube(1.4, 0.025, 12, 1, Math.PI * 1.38, Math.PI * 1.62).rotateY(Math.PI / 2), c.wood, {}, { x: s * 0.27, y: 1.42 })); }
    for (const [x, z] of [[-0.26, -0.22], [0.26, -0.22], [-0.26, 0.22], [0.26, 0.22]]) p.push(P(softCyl(0.022, 0.42, 6, 0.2), c.wood, {}, { x, y: 0.04, z }));
    p.push(P(cbox(0.58, 0.05, 0.52, 0.015), c.wood, { tex: TEX.wood }, { y: 0.46 }));
    p.push(cushion(0.5, 0.07, 0.46, c.fabric, { y: 0.51 }));
    for (const s of [-1, 1]) p.push(P(softCyl(0.022, 0.6, 6, 0.2), c.wood, {}, { x: s * 0.26, y: 0.46, z: -0.24, rx: -0.15 }));
    p.push(P(cbox(0.58, 0.08, 0.04, 0.015), c.wood, {}, { y: 1.0, z: -0.33, rx: -0.15 }));
    for (let i = 0; i < 5; i++) p.push(P(bx(0.025, 0.45, 0.025), c.wood, {}, { x: -0.18 + i * 0.09, y: 0.75, z: -0.28, rx: -0.15 }));
    for (const s of [-1, 1]) p.push(P(cbox(0.06, 0.04, 0.5, 0.012), c.wood, {}, { x: s * 0.28, y: 0.68, z: 0.0 }));
    return p;
  }, { seat: { y: 0.5, n: 1 }, rooms: ['living', 'sunroom', 'bedroom'], interact: { kind: 'sit', label: 'Rock', at: [0, 0.05], face: 'out' } }),
  S('chair_dining', 'Dining Chair', 'chair', [0.46, 0.92, 0.5], 90, 1, { wood: WOOD.oak, fabric: FABRIC.cream }, (c) => {
    const p = [...legs4(0.44, 0.46, 0.43, c.wood, 0.02, 0.04)];
    p.push(P(cbox(0.46, 0.05, 0.46, 0.012), c.wood, { tex: TEX.wood }, { y: 0.44 }));
    p.push(cushion(0.4, 0.04, 0.4, c.fabric, { y: 0.48, z: 0.01 }));
    for (const s of [-1, 1]) p.push(P(cbox(0.04, 0.48, 0.04, 0.01), c.wood, {}, { x: s * 0.2, y: 0.7, z: -0.21, rx: -0.06 }));
    p.push(P(cbox(0.44, 0.1, 0.035, 0.012), c.wood, { tex: TEX.wood }, { y: 0.88, z: -0.23, rx: -0.06 }));
    p.push(P(cbox(0.36, 0.05, 0.03, 0.01), c.wood, {}, { y: 0.68, z: -0.22, rx: -0.06 }));
    return p;
  }, { seat: { y: 0.46, n: 1 }, rooms: ['dining', 'kitchen'], interact: { kind: 'sit', label: 'Sit', at: [0, 0.02], face: 'out' } }),
  S('chair_cafe', 'Café Chair', 'chair', [0.44, 0.86, 0.48], 80, 1, { wood: WOOD.black, fabric: FABRIC.coral }, (c) => {
    const p = [];
    for (const [x, z] of [[-0.17, -0.17], [0.17, -0.17], [-0.17, 0.17], [0.17, 0.17]]) p.push(P(tube([[x * 1.15, 0, z * 1.15], [x, 0.44, z]], 0.016, 5), c.wood));
    p.push(P(new THREE.CylinderGeometry(0.21, 0.2, 0.05, 14), c.wood, { tex: TEX.wood }, { y: 0.455 }));
    p.push(P(new THREE.CylinderGeometry(0.18, 0.185, 0.035, 14), c.fabric, { tex: TEX.fabric }, { y: 0.4975 }));
    p.push(P(new THREE.TorusGeometry(0.17, 0.014, 4, 12), c.wood, {}, { y: 0.2, rx: Math.PI / 2 }));
    p.push(P(arcTube(0.19, 0.018, 8).rotateX(-0.12), c.wood, {}, { y: 0.66, z: -0.17 }));
    for (const s of [-1, 1]) p.push(P(tube([[s * 0.19, 0.46, -0.16], [s * 0.19, 0.68, -0.19]], 0.016, 5), c.wood));
    p.push(P(arcTube(0.12, 0.012, 6).rotateX(-0.12), c.wood, {}, { y: 0.66, z: -0.18 }));
    return p;
  }, { seat: { y: 0.46, n: 1 }, rooms: ['shop', 'kitchen'], interact: { kind: 'sit', label: 'Sit', at: [0, 0.02], face: 'out' } }),
  S('stool_bar', 'Bar Stool', 'chair', [0.4, 0.72, 0.4], 70, 2, { wood: WOOD.honey, metal: METAL.black }, (c) => {
    const p = [];
    for (const [x, z] of [[-0.13, -0.13], [0.13, -0.13], [-0.13, 0.13], [0.13, 0.13]]) p.push(P(tube([[x * 1.2, 0, z * 1.2], [x * 0.8, 0.68, z * 0.8]], 0.015, 5), c.metal));
    p.push(P(new THREE.TorusGeometry(0.15, 0.012, 5, 14), c.metal, {}, { y: 0.25, rx: Math.PI / 2 }));
    p.push(P(softCyl(0.19, 0.06, 14, 0.5), c.wood, { tex: TEX.wood }, { y: 0.67 }));
    return p;
  }, { seat: { y: 0.72, n: 1 }, rooms: ['kitchen', 'game'], interact: { kind: 'sit', label: 'Sit', at: [0, 0], face: 'out' } }),
  S('office_chair', 'Desk Chair', 'chair', [0.6, 1.0, 0.6], 160, 2, { fabric: FABRIC.navy, metal: METAL.black }, (c) => {
    const p = [];
    for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2; p.push(P(cbox(0.28, 0.04, 0.05, 0.012), c.metal, {}, { x: Math.sin(a) * 0.14, y: 0.06, z: Math.cos(a) * 0.14, ry: a + Math.PI / 2 })); p.push(P(sphere(0.03, 6), c.metal, {}, { x: Math.sin(a) * 0.27, y: 0.03, z: Math.cos(a) * 0.27 })); }
    p.push(P(softCyl(0.03, 0.34, 8, 0.2), METAL.silver, {}, { y: 0.08 }));
    p.push(cushion(0.5, 0.09, 0.48, c.fabric, { y: 0.46 }));
    p.push(P(rbox(0.46, 0.5, 0.08, 0.035, 1), c.fabric, { tex: TEX.fabric }, { y: 0.78, z: -0.24, rx: -0.08 }));
    for (const s of [-1, 1]) { p.push(P(cbox(0.05, 0.2, 0.04, 0.012), c.metal, {}, { x: s * 0.24, y: 0.56, z: 0.0 })); p.push(P(cbox(0.06, 0.035, 0.28, 0.012), c.metal, {}, { x: s * 0.24, y: 0.66, z: 0.02 })); }
    return p;
  }, { seat: { y: 0.5, n: 1 }, rooms: ['study', 'office'], interact: { kind: 'sit', label: 'Sit', at: [0, 0], face: 'out' } }),
  S('floor_cushion', 'Floor Cushion', 'chair', [0.6, 0.16, 0.6], 40, 1, { fabric: FABRIC.teal }, (c) => [
    P(rbox(0.6, 0.14, 0.6, 0.06, 1), c.fabric, { tex: TEX.fabric }, { y: 0.07 }), P(sphere(0.025, 6), shadeHex(c.fabric, 0.85), {}, { y: 0.14 })],
  { seat: { y: 0.15, n: 1 }, rooms: ['living'], interact: { kind: 'sit', label: 'Sit', at: [0, 0], face: 'out' } }),
  S('bench_wood', 'Hall Bench', 'chair', [1.2, 0.47, 0.4], 150, 1, { wood: WOOD.oak, fabric: FABRIC.sage }, (c) => [
    ...legs4(1.12, 0.34, 0.4, c.wood, 0.025, 0.05), P(cbox(1.2, 0.05, 0.4, 0.015), c.wood, { tex: TEX.wood }, { y: 0.42 }), cushion(1.1, 0.06, 0.34, c.fabric, { y: 0.47 }),
    P(cbox(1.08, 0.03, 0.3, 0.01), c.wood, { tex: TEX.wood }, { y: 0.12 })], { seat: { y: 0.48, n: 2 }, rooms: ['hall'], interact: { kind: 'sit', label: 'Sit', at: [0, 0.05], face: 'out' } }),
  // ------------------------------------------------ beds
  S('bed_double', 'Double Bed', 'bed', [1.72, 1.05, 2.15], 900, 1, { wood: WOOD.oak, bedding: FABRIC.sky, sheet: CREAM, accent: FABRIC.mustard }, (c) => {
    const p = [...legs4(1.66, 2.08, 0.16, c.wood, 0.035, 0.06)];
    p.push(P(cbox(1.72, 0.16, 2.1, 0.03), c.wood, { tex: TEX.wood }, { y: 0.24 }));
    const hb = roundedRectShape(1.72, 1.05, 0.22); p.push(P(slab(hb, 0.08, 0), c.wood, { tex: TEX.wood }, { y: 0.525, z: -1.04 }));
    p.push(P(slab(roundedRectShape(1.44, 0.62, 0.16), 0.03, 0), shadeHex(c.wood, 1.06), { tex: TEX.wood }, { y: 0.66, z: -0.99 }));
    p.push(P(cbox(1.72, 0.45, 0.06, 0.02), c.wood, { tex: TEX.wood }, { y: 0.28, z: 1.04 }));
    p.push(cushion(1.6, 0.2, 2.0, c.sheet, { y: 0.42, z: 0.0 }));
    p.push(P(rbox(1.68, 0.12, 1.45, 0.05, 1), c.bedding, { tex: TEX.fabric }, { y: 0.53, z: 0.3 }));
    p.push(P(rbox(1.66, 0.1, 0.36, 0.045, 1), shadeHex(c.bedding, 1.08), { tex: TEX.fabric }, { y: 0.6, z: -0.38 }));
    p.push(P(rbox(1.7, 0.08, 0.5, 0.035, 1), c.accent, { tex: TEX.fabric }, { y: 0.62, z: 0.72 }));
    for (const s of [-1, 1]) p.push(cushion(0.66, 0.14, 0.4, c.sheet, { x: s * 0.4, y: 0.6, z: -0.8, rx: -0.2 }));
    return p;
  }, { surfaces: [], rooms: ['bedroom'], interact: { kind: 'sleep', label: 'Sleep', at: [0, 0], face: 'out' } }),
  S('bed_single', 'Single Bed', 'bed', [1.02, 0.95, 2.08], 520, 1, { wood: WOOD.white, bedding: FABRIC.lilac, sheet: CREAM, accent: FABRIC.mint }, (c) => {
    const p = [...legs4(0.98, 2.02, 0.16, c.wood, 0.03, 0.05)];
    p.push(P(cbox(1.02, 0.14, 2.04, 0.025), c.wood, { tex: TEX.wood }, { y: 0.23 }));
    p.push(P(slab(roundedRectShape(1.02, 0.95, 0.2), 0.07, 0), c.wood, { tex: TEX.wood }, { y: 0.475, z: -1.0 }));
    p.push(cushion(0.94, 0.2, 1.94, c.sheet, { y: 0.4 }));
    p.push(P(rbox(0.98, 0.1, 1.4, 0.04, 1), c.bedding, { tex: TEX.fabric }, { y: 0.51, z: 0.28 }));
    p.push(P(rbox(1.0, 0.07, 0.4, 0.03, 1), c.accent, { tex: TEX.fabric }, { y: 0.57, z: 0.7 }));
    p.push(cushion(0.66, 0.14, 0.38, c.sheet, { y: 0.58, z: -0.76, rx: -0.2 }));
    return p;
  }, { rooms: ['bedroom'], interact: { kind: 'sleep', label: 'Sleep', at: [0, 0], face: 'out' } }),
  S('bed_bunk', 'Bunk Bed', 'bed', [1.06, 1.8, 2.1], 760, 3, { wood: WOOD.honey, bedding: FABRIC.coral, sheet: CREAM, accent: FABRIC.sky }, (c) => {
    const p = [];
    for (const [x, z] of [[-0.49, -1.0], [0.49, -1.0], [-0.49, 1.0], [0.49, 1.0]]) p.push(P(cbox(0.07, 1.8, 0.07, 0.015), c.wood, { tex: TEX.wood }, { x, y: 0.9, z }));
    for (const y of [0.3, 1.3]) {
      p.push(P(cbox(1.02, 0.1, 2.06, 0.02), c.wood, { tex: TEX.wood }, { y }));
      p.push(cushion(0.92, 0.16, 1.94, c.sheet, { y: y + 0.13 }));
      p.push(P(rbox(0.96, 0.08, 1.3, 0.035, 1), y < 1 ? c.bedding : c.accent, { tex: TEX.fabric }, { y: y + 0.23, z: 0.3 }));
      p.push(cushion(0.6, 0.12, 0.34, c.sheet, { y: y + 0.27, z: -0.76 }));
    }
    for (const z of [-0.5, 0.2]) p.push(P(cbox(0.04, 0.05, 0.04, 0.01), c.wood, {}, { x: 0.53, y: 1.62, z }));
    p.push(P(cbox(0.05, 0.05, 1.4, 0.015), c.wood, {}, { x: 0.52, y: 1.68, z: -0.2 }));
    for (const s of [-1, 1]) p.push(P(cbox(0.04, 1.4, 0.04, 0.01), c.wood, {}, { x: 0.55, y: 0.7, z: 0.6 + s * 0.2 }));
    for (let i = 0; i < 4; i++) p.push(P(cbox(0.03, 0.03, 0.4, 0.008), c.wood, {}, { x: 0.55, y: 0.35 + i * 0.3, z: 0.6 }));
    return p;
  }, { rooms: ['bedroom'], interact: { kind: 'sleep', label: 'Sleep', at: [0, 0], face: 'out' } }),
  S('bed_canopy', 'Canopy Bed', 'bed', [1.78, 2.2, 2.2], 1600, 5, { wood: WOOD.cherry, bedding: FABRIC.rose, sheet: CREAM, drape: FABRIC.cream }, (c) => {
    const p = [];
    for (const [x, z] of [[-0.84, -1.05], [0.84, -1.05], [-0.84, 1.05], [0.84, 1.05]]) p.push(P(lathe([[0.05, 0], [0.045, 0.3], [0.035, 1.2], [0.04, 2.05], [0.055, 2.12], [0.01, 2.2]], 6), c.wood, { tex: TEX.wood }, { x, z }));
    p.push(P(cbox(1.7, 0.16, 2.08, 0.03), c.wood, { tex: TEX.wood }, { y: 0.25 }));
    p.push(P(slab(roundedRectShape(1.62, 0.9, 0.3), 0.06, 0), c.wood, { tex: TEX.wood }, { y: 0.6, z: -1.04 }));
    p.push(cushion(1.58, 0.2, 2.0, c.sheet, { y: 0.43 }));
    p.push(P(rbox(1.64, 0.12, 1.4, 0.05, 1), c.bedding, { tex: TEX.fabric }, { y: 0.54, z: 0.32 }));
    for (const s of [-1, 1]) p.push(cushion(0.64, 0.15, 0.4, c.sheet, { x: s * 0.4, y: 0.61, z: -0.8, rx: -0.2 }));
    for (const s of [-1, 1]) { p.push(P(cbox(0.05, 0.08, 2.14, 0.015), c.wood, {}, { x: s * 0.84, y: 2.02 })); p.push(P(cbox(1.72, 0.08, 0.05, 0.015), c.wood, {}, { y: 2.02, z: s * 1.05 })); }
    p.push(P(rbox(1.7, 0.04, 2.12, 0.02, 1), c.drape, { tex: TEX.fabric }, { y: 2.07 }));
    for (const s of [-1, 1]) for (const zs of [-1, 1]) p.push(P(cbox(0.3, 1.5, 0.06, 0.025), c.drape, { tex: TEX.fabric }, { x: s * 0.78, y: 1.3, z: zs * 0.99, ry: s * 0.3 }));
    return p;
  }, { rooms: ['bedroom'], interact: { kind: 'sleep', label: 'Sleep', at: [0, 0], face: 'out' } }),
  // ------------------------------------------------ tables
  S('table_dining', 'Dining Table', 'table', [1.6, 0.76, 0.9], 420, 1, { wood: WOOD.oak }, (c) => [
    ...legs4(1.5, 0.8, 0.72, c.wood, 0.04, 0.08, 0.6), P(cbox(1.6, 0.05, 0.9, 0.02), c.wood, { tex: TEX.wood }, { y: 0.735 }),
    P(cbox(1.42, 0.09, 0.72, 0.015), shadeHex(c.wood, 0.92), { tex: TEX.wood }, { y: 0.665 })],
  { scalable: true, surfaces: [{ y: 0.76, w: 1.5, d: 0.8 }], rooms: ['dining', 'kitchen'], interact: { kind: 'eat', label: 'Eat', at: [0, 0.65], face: 'in' } }),
  S('table_round', 'Round Table', 'table', [0.8, 0.75, 0.8], 220, 1, { wood: WOOD.light, metal: METAL.black }, (c) => [
    P(new THREE.CylinderGeometry(0.4, 0.4, 0.045, 20), c.wood, { tex: TEX.wood }, { y: 0.727 }), P(lathe([[0.05, 0], [0.04, 0.3], [0.035, 0.6], [0.06, 0.705]], 8), c.metal, {}, { y: 0.0 }),
    P(new THREE.CylinderGeometry(0.22, 0.24, 0.035, 12), c.metal, {}, { y: 0.0175 })],
  { surfaces: [{ y: 0.75, w: 0.6, d: 0.6 }], rooms: ['kitchen', 'shop'], interact: { kind: 'eat', label: 'Eat', at: [0, 0.55], face: 'in' } }),
  S('coffee_table', 'Coffee Table', 'table', [1.1, 0.42, 0.6], 240, 1, { wood: WOOD.walnut }, (c) => [
    ...legs4(1.0, 0.52, 0.38, c.wood, 0.03, 0.06), P(cbox(1.1, 0.05, 0.6, 0.02), c.wood, { tex: TEX.wood }, { y: 0.395 }),
    P(cbox(0.96, 0.025, 0.46, 0.01), shadeHex(c.wood, 1.05), { tex: TEX.wood }, { y: 0.12 })],
  { scalable: true, surfaces: [{ y: 0.42, w: 1.0, d: 0.5 }], rooms: ['living'] }),
  S('side_table', 'Side Table', 'table', [0.45, 0.56, 0.45], 120, 1, { wood: WOOD.honey }, (c) => {
    const p = [P(softCyl(0.225, 0.04, 14, 0.4), c.wood, { tex: TEX.wood }, { y: 0.52 })];
    for (let i = 0; i < 3; i++) { const a = (i / 3) * Math.PI * 2; p.push(P(tube([[Math.sin(a) * 0.2, 0, Math.cos(a) * 0.2], [Math.sin(a) * 0.13, 0.53, Math.cos(a) * 0.13]], 0.018, 5), c.wood)); }
    p.push(P(softCyl(0.15, 0.02, 12, 0.4), c.wood, {}, { y: 0.2 }));
    return p;
  }, { surfaces: [{ y: 0.56, w: 0.35, d: 0.35 }], rooms: ['living', 'bedroom'] }),
  S('low_table', 'Low Table', 'table', [1.2, 0.36, 0.8], 260, 2, { wood: WOOD.walnut }, (c) => [
    P(cbox(1.2, 0.06, 0.8, 0.025), c.wood, { tex: TEX.wood }, { y: 0.33 }), ...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([sx, sz]) => P(cbox(0.08, 0.3, 0.08, 0.015), c.wood, {}, { x: sx * 0.52, y: 0.15, z: sz * 0.32 }))],
  { surfaces: [{ y: 0.36, w: 1.1, d: 0.7 }], rooms: ['living'], interact: { kind: 'eat', label: 'Eat', at: [0, 0.6], face: 'in' } }),
  S('table_display', 'Display Table', 'table', [1.4, 0.8, 0.8], 300, 2, { wood: WOOD.light }, (c) => [
    ...legs4(1.3, 0.7, 0.76, c.wood, 0.035, 0.06), P(cbox(1.4, 0.05, 0.8, 0.02), c.wood, { tex: TEX.wood }, { y: 0.775 }), P(cbox(1.26, 0.03, 0.66, 0.01), shadeHex(c.wood, 0.95), { tex: TEX.wood }, { y: 0.2 })],
  { scalable: true, surfaces: [{ y: 0.8, w: 1.3, d: 0.7 }], rooms: ['shop', 'greenhouse'] }),
  S('pool_table', 'Pool Table', 'table', [2.3, 0.82, 1.36], 1400, 6, { wood: WOOD.walnut, felt: FC.felt }, (c) => {
    const p = [];
    for (const [x, z] of [[-1.0, -0.55], [1.0, -0.55], [-1.0, 0.55], [1.0, 0.55]]) p.push(P(lathe([[0.08, 0], [0.06, 0.1], [0.07, 0.45], [0.09, 0.62]], 8), c.wood, { tex: TEX.wood }, { x, z }));
    p.push(P(cbox(2.3, 0.2, 1.36, 0.04), c.wood, { tex: TEX.wood }, { y: 0.68 }));
    p.push(P(bx(2.0, 0.02, 1.06), c.felt, { tex: TEX.carpet }, { y: 0.785 }));
    for (const s of [-1, 1]) { p.push(P(cbox(2.2, 0.06, 0.12, 0.02), c.wood, {}, { y: 0.8, z: s * 0.6 })); p.push(P(cbox(0.12, 0.06, 1.1, 0.02), c.wood, {}, { x: s * 1.08, y: 0.8 })); }
    for (const [x, z] of [[-1.0, -0.53], [0, -0.55], [1.0, -0.53], [-1.0, 0.53], [0, 0.55], [1.0, 0.53]]) p.push(P(new THREE.CylinderGeometry(0.05, 0.05, 0.02, 8), INK, {}, { x, y: 0.79, z }));
    const bc = [FABRIC.coral, FABRIC.mustard, FABRIC.navy, FABRIC.teal, FABRIC.rose, CREAM];
    for (let i = 0; i < 6; i++) p.push(P(sphere(0.03, 6), bc[i], {}, { x: 0.3 + (i % 3) * 0.06, y: 0.825, z: -0.06 + Math.floor(i / 3) * 0.07 + (i % 3) * 0.02 }));
    return p;
  }, { rooms: ['game'], interact: { kind: 'play', label: 'Play Pool', at: [0, 0.95], face: 'in' } }),
  // ------------------------------------------------ cabinets and storage
  S('dresser', 'Chest of Drawers', 'cabinet', [1.1, 0.86, 0.48], 360, 1, { wood: WOOD.white, knob: METAL.brass }, (c) => {
    const p = [...legs4(1.0, 0.4, 0.1, c.wood, 0.03, 0.06), P(cbox(1.08, 0.72, 0.46, 0.02), c.wood, { tex: TEX.wood }, { y: 0.46 }), P(cbox(1.12, 0.04, 0.48, 0.015), c.wood, { tex: TEX.wood }, { y: 0.84 })];
    for (let i = 0; i < 3; i++) { p.push(P(cbox(1.0, 0.2, 0.02, 0.01), shadeHex(c.wood, 0.97), { tex: TEX.wood }, { y: 0.23 + i * 0.23, z: 0.235 })); for (const s of [-1, 1]) p.push(P(sphere(0.022, 6), c.knob, {}, { x: s * 0.28, y: 0.23 + i * 0.23, z: 0.255 })); }
    return p;
  }, { surfaces: [{ y: 0.86, w: 1.0, d: 0.4 }], rooms: ['bedroom'] }),
  S('sideboard', 'Sideboard', 'cabinet', [1.5, 0.82, 0.46], 480, 2, { wood: WOOD.walnut, knob: METAL.brass }, (c) => {
    const p = [...legs4(1.42, 0.4, 0.14, c.wood, 0.025, 0.06), P(cbox(1.5, 0.64, 0.44, 0.02), c.wood, { tex: TEX.wood }, { y: 0.47 }), P(cbox(1.54, 0.04, 0.46, 0.015), c.wood, { tex: TEX.wood }, { y: 0.8 })];
    for (const x of [-0.53, 0, 0.53]) { p.push(P(cbox(0.46, 0.5, 0.02, 0.012), shadeHex(c.wood, 1.06), { tex: TEX.wood }, { x, y: 0.47, z: 0.225 })); p.push(P(cbox(0.02, 0.12, 0.02, 0.006), c.knob, {}, { x: x + 0.18, y: 0.5, z: 0.245 })); }
    return p;
  }, { surfaces: [{ y: 0.82, w: 1.4, d: 0.38 }], rooms: ['dining', 'living'] }),
  S('nightstand', 'Nightstand', 'cabinet', [0.45, 0.56, 0.4], 140, 1, { wood: WOOD.white, knob: METAL.brass }, (c) => [
    ...legs4(0.4, 0.34, 0.12, c.wood, 0.02, 0.04), P(cbox(0.44, 0.42, 0.38, 0.015), c.wood, { tex: TEX.wood }, { y: 0.33 }), P(cbox(0.47, 0.03, 0.4, 0.012), c.wood, {}, { y: 0.55 }),
    P(cbox(0.38, 0.16, 0.02, 0.008), shadeHex(c.wood, 0.97), {}, { y: 0.42, z: 0.19 }), P(sphere(0.02, 6), c.knob, {}, { y: 0.42, z: 0.21 })],
  { surfaces: [{ y: 0.56, w: 0.38, d: 0.32 }], rooms: ['bedroom'] }),
  S('tv_stand', 'Media Cabinet', 'cabinet', [1.4, 0.5, 0.42], 300, 1, { wood: WOOD.light, knob: METAL.black }, (c) => {
    const p = [...legs4(1.32, 0.34, 0.12, c.wood, 0.02, 0.05), P(cbox(1.4, 0.36, 0.4, 0.02), c.wood, { tex: TEX.wood }, { y: 0.3 })];
    p.push(P(bx(0.5, 0.26, 0.02), shadeHex(c.wood, 0.7), {}, { y: 0.3, z: 0.19 }));
    for (const s of [-1, 1]) { p.push(P(cbox(0.42, 0.3, 0.02, 0.01), shadeHex(c.wood, 1.05), { tex: TEX.wood }, { x: s * 0.46, y: 0.3, z: 0.205 })); p.push(P(cbox(0.1, 0.015, 0.02, 0.005), c.knob, {}, { x: s * 0.46, y: 0.4, z: 0.225 })); }
    p.push(book(0.2, 0.04, 0.16, FABRIC.coral, { x: -0.05, y: 0.21, z: 0.08 }));
    return p;
  }, { surfaces: [{ y: 0.5, w: 1.3, d: 0.36 }], rooms: ['living'] }),
  S('shoe_cabinet', 'Shoe Cabinet', 'cabinet', [0.9, 0.86, 0.32], 160, 1, { wood: WOOD.oak, knob: METAL.brass }, (c) => {
    const p = [P(cbox(0.9, 0.82, 0.32, 0.02), c.wood, { tex: TEX.wood }, { y: 0.43 }), P(cbox(0.94, 0.04, 0.34, 0.012), c.wood, {}, { y: 0.84 })];
    for (const s of [-1, 1]) { p.push(P(cbox(0.41, 0.72, 0.02, 0.01), shadeHex(c.wood, 1.06), { tex: TEX.planks }, { x: s * 0.215, y: 0.43, z: 0.16 })); p.push(P(sphere(0.02, 6), c.knob, {}, { x: s * 0.05, y: 0.55, z: 0.18 })); }
    return p;
  }, { surfaces: [{ y: 0.86, w: 0.84, d: 0.28 }], rooms: ['hall'] }),
  S('wardrobe', 'Wardrobe', 'wardrobe', [1.1, 2.0, 0.6], 640, 1, { wood: WOOD.oak, knob: METAL.brass }, (c) => {
    const p = [...legs4(1.0, 0.5, 0.08, c.wood, 0.03, 0.06), P(cbox(1.08, 1.86, 0.58, 0.025), c.wood, { tex: TEX.wood }, { y: 1.01 }), P(cbox(1.16, 0.08, 0.64, 0.02), c.wood, {}, { y: 1.97 })];
    for (const s of [-1, 1]) { p.push(P(cbox(0.5, 1.7, 0.025, 0.012), shadeHex(c.wood, 1.05), { tex: TEX.wood }, { x: s * 0.26, y: 1.0, z: 0.29 })); p.push(P(cbox(0.38, 0.56, 0.02, 0.01), shadeHex(c.wood, 0.96), { tex: TEX.wood }, { x: s * 0.26, y: 1.42, z: 0.305 })); p.push(P(cbox(0.38, 0.7, 0.02, 0.01), shadeHex(c.wood, 0.96), { tex: TEX.wood }, { x: s * 0.26, y: 0.6, z: 0.305 })); p.push(P(cbox(0.02, 0.14, 0.02, 0.006), c.knob, {}, { x: s * 0.04, y: 1.0, z: 0.32 })); }
    return p;
  }, { rooms: ['bedroom'], interact: { kind: 'inspect', label: 'Change Clothes', at: [0, 0.75], face: 'in' } }),
  S('armoire', 'Painted Armoire', 'wardrobe', [1.2, 2.05, 0.6], 820, 3, { wood: WOOD.white, accent: FABRIC.sky, knob: METAL.brass }, (c) => {
    const p = [P(cbox(1.18, 1.82, 0.58, 0.025), c.wood, { tex: TEX.wood }, { y: 1.0 }), P(cbox(1.26, 0.12, 0.64, 0.025), c.wood, {}, { y: 0.06 })];
    const top = new THREE.Shape(); top.moveTo(-0.62, 0); top.lineTo(0.62, 0); top.lineTo(0.62, 0.06); top.quadraticCurveTo(0, 0.3, -0.62, 0.06); top.closePath();
    p.push(P(slab(top, 0.62, 0.015), c.wood, {}, { y: 1.9 }));
    for (const s of [-1, 1]) {
      p.push(P(cbox(0.55, 1.6, 0.025, 0.012), c.wood, { tex: TEX.wood }, { x: s * 0.29, y: 1.0, z: 0.29 }));
      p.push(P(slab(roundedRectShape(0.4, 1.2, 0.15), 0.015, 0.006), c.accent, {}, { x: s * 0.29, y: 1.05, z: 0.305 }));
      p.push(P(sphere(0.025, 6), c.knob, {}, { x: s * 0.05, y: 1.0, z: 0.32 }));
    }
    return p;
  }, { rooms: ['bedroom'], interact: { kind: 'inspect', label: 'Change Clothes', at: [0, 0.75], face: 'in' } }),
  // ------------------------------------------------ shelves
  S('bookshelf', 'Bookcase', 'shelf', [0.9, 1.9, 0.36], 380, 1, { wood: WOOD.walnut }, (c) => {
    const p = [P(cbox(0.04, 1.9, 0.36, 0.012), c.wood, { tex: TEX.wood }, { x: -0.43, y: 0.95 }), P(cbox(0.04, 1.9, 0.36, 0.012), c.wood, { tex: TEX.wood }, { x: 0.43, y: 0.95 }),
      P(bx(0.84, 1.86, 0.02), shadeHex(c.wood, 0.85), {}, { y: 0.95, z: -0.17 }), P(cbox(0.96, 0.06, 0.4, 0.015), c.wood, {}, { y: 1.9 }), P(cbox(0.86, 0.1, 0.34, 0.012), c.wood, {}, { y: 0.05 })];
    for (let i = 0; i < 4; i++) { const y = 0.1 + i * 0.44; if (i) p.push(P(cbox(0.84, 0.03, 0.33, 0.008), c.wood, { tex: TEX.wood }, { y })); p.push(...bookRow(0.8, y + 0.015, 0.0, 0.26, 17 + i * 7, 0.32)); }
    return p;
  }, { rooms: ['living', 'study', 'library', 'shop'], interact: { kind: 'read', label: 'Read', at: [0, 0.65], face: 'in' } }),
  S('wall_shelf', 'Wall Shelf', 'shelf', [0.8, 0.3, 0.22], 90, 1, { wood: WOOD.oak, metal: METAL.black }, (c) => {
    const p = [P(cbox(0.8, 0.035, 0.22, 0.01), c.wood, { tex: TEX.wood }, { y: 0.02, z: 0.11 })];
    for (const s of [-1, 1]) p.push(P(cbox(0.03, 0.14, 0.16, 0.008), c.metal, {}, { x: s * 0.3, y: -0.05, z: 0.08 }));
    p.push(...bookRow(0.3, 0.04, 0.11, 0.16, 5, 0.2).map((g) => place(g, { x: -0.2 })));
    p.push(...potPlant(0.06, 0.1).map((g) => place(g, { x: 0.25, y: 0.04, z: 0.11 })), P(sphere(0.09, 8), leafFn(), { tex: TEX.leaf }, { x: 0.25, y: 0.2, z: 0.11, sy: 0.8 }));
    return p;
  }, { placeOn: 'wall', mountY: 1.5, rooms: ['living', 'study', 'kitchen'] }),
  S('display_cabinet', 'China Cabinet', 'shelf', [0.9, 1.85, 0.42], 560, 3, { wood: WOOD.cherry }, (c) => {
    const p = [...legs4(0.84, 0.36, 0.1, c.wood, 0.03, 0.05), P(cbox(0.9, 0.7, 0.42, 0.02), c.wood, { tex: TEX.wood }, { y: 0.45 }), P(cbox(0.86, 1.0, 0.36, 0.015), c.wood, { tex: TEX.wood }, { y: 1.3, z: -0.02 }),
      P(cbox(0.96, 0.06, 0.46, 0.015), c.wood, {}, { y: 1.82 }), P(cbox(0.92, 0.04, 0.44, 0.012), c.wood, {}, { y: 0.81 })];
    p.push(P(bx(0.78, 0.92, 0.02), vg(FC.mirror, CREAM, 0.85, 1.75), { emit: 0.1 }, { y: 1.3, z: 0.17 }));
    for (const y of [1.05, 1.42]) { p.push(P(bx(0.78, 0.02, 0.3), c.wood, {}, { y, z: -0.02 })); for (let i = 0; i < 4; i++) p.push(P(new THREE.CylinderGeometry(0.07, 0.07, 0.015, 12).rotateX(Math.PI / 2 - 0.25), FC.porcelain, {}, { x: -0.28 + i * 0.19, y: y + 0.08, z: -0.1 })); }
    for (const s of [-1, 1]) p.push(P(cbox(0.38, 0.6, 0.02, 0.01), shadeHex(c.wood, 1.05), { tex: TEX.wood }, { x: s * 0.2, y: 0.45, z: 0.215 }));
    return p;
  }, { rooms: ['dining', 'living'] }),
  S('cube_shelf', 'Cube Shelf', 'shelf', [1.2, 1.2, 0.38], 220, 1, { wood: WOOD.light, accent: FABRIC.sage }, (c) => {
    const p = [];
    for (let i = 0; i <= 3; i++) { p.push(P(cbox(0.03, 1.2, 0.38, 0.008), c.wood, {}, { x: -0.585 + i * 0.39, y: 0.6 })); p.push(P(cbox(1.2, 0.03, 0.38, 0.008), c.wood, { tex: TEX.wood }, { y: 0.015 + i * 0.39 })); }
    p.push(P(bx(1.16, 1.16, 0.015), shadeHex(c.wood, 0.9), {}, { y: 0.6, z: -0.18 }));
    const fill = [c.accent, null, FABRIC.cream, null, c.accent, FABRIC.mustard, FABRIC.cream, null, c.accent];
    for (let i = 0; i < 9; i++) { const x = -0.39 + (i % 3) * 0.39, y = 0.2 + Math.floor(i / 3) * 0.39; if (fill[i]) p.push(P(rbox(0.32, 0.3, 0.32, 0.03, 1), fill[i], { tex: TEX.fabric }, { x, y: y - 0.02, z: 0.01 })); else p.push(...bookRow(0.3, y - 0.17, 0, 0.26, 40 + i, 0.3).map((g) => place(g, { x }))); }
    return p;
  }, { surfaces: [{ y: 1.2, w: 1.1, d: 0.32 }], rooms: ['storage', 'study', 'office'] }),
  // ------------------------------------------------ desks
  S('desk_writing', 'Writing Desk', 'desk', [1.2, 0.76, 0.6], 340, 1, { wood: WOOD.oak, knob: METAL.brass }, (c) => {
    const p = [...legs4(1.12, 0.52, 0.72, c.wood, 0.03, 0.05), P(cbox(1.2, 0.04, 0.6, 0.015), c.wood, { tex: TEX.wood }, { y: 0.74 }),
      P(cbox(0.4, 0.5, 0.54, 0.015), c.wood, { tex: TEX.wood }, { x: 0.36, y: 0.47 })];
    for (let i = 0; i < 2; i++) { p.push(P(cbox(0.36, 0.2, 0.02, 0.008), shadeHex(c.wood, 1.05), {}, { x: 0.36, y: 0.35 + i * 0.24, z: 0.27 })); p.push(P(sphere(0.018, 6), c.knob, {}, { x: 0.36, y: 0.35 + i * 0.24, z: 0.29 })); }
    p.push(book(0.24, 0.04, 0.18, FABRIC.coral, { x: -0.3, y: 0.78, z: -0.1, ry: 0.2 }), book(0.22, 0.035, 0.16, FABRIC.teal, { x: -0.3, y: 0.82, z: -0.1, ry: 0.1 }));
    p.push(P(softCyl(0.035, 0.1, 8, 0.2), FABRIC.navy, {}, { x: 0.4, y: 0.76, z: -0.15 }));
    return p;
  }, { surfaces: [{ y: 0.76, w: 0.7, d: 0.5 }], rooms: ['study', 'office'], interact: { kind: 'read', label: 'Write', at: [0, 0.5], face: 'in' } }),
  S('desk_computer', 'Computer Desk', 'desk', [1.3, 1.35, 0.65], 620, 2, { wood: WOOD.white, metal: METAL.black }, (c) => {
    const p = [...legs4(1.22, 0.58, 0.72, c.wood, 0.025, 0.05), P(cbox(1.3, 0.04, 0.65, 0.015), c.wood, { tex: TEX.wood }, { y: 0.74 })];
    p.push(P(cbox(0.26, 0.02, 0.18, 0.008), c.metal, {}, { y: 0.77, z: -0.15 }), P(cbox(0.05, 0.24, 0.04, 0.012), c.metal, {}, { y: 0.88, z: -0.18 }));
    p.push(P(cbox(0.72, 0.42, 0.04, 0.015), c.metal, {}, { y: 1.12, z: -0.15 }), P(bx(0.66, 0.36, 0.01), vg(FC.screen, FC.screenGlow, 0.95, 1.3), { emit: 0.55 }, { y: 1.12, z: -0.128 }));
    p.push(P(cbox(0.46, 0.02, 0.15, 0.006), CREAM, {}, { y: 0.77, z: 0.12 }), P(rbox(0.06, 0.03, 0.1, 0.012, 1), CREAM, {}, { x: 0.36, y: 0.77, z: 0.12 }));
    return p;
  }, { rooms: ['study', 'office'], interact: { kind: 'computer', label: 'Use Computer', at: [0, 0.6], face: 'in' } }),
  S('vanity', 'Vanity Station', 'desk', [1.0, 1.8, 0.45], 520, 3, { wood: WOOD.white, frame: METAL.brass }, (c) => {
    const p = [P(cbox(1.0, 0.76, 0.45, 0.02), c.wood, { tex: TEX.wood }, { y: 0.38 }), P(cbox(1.04, 0.04, 0.47, 0.012), c.wood, {}, { y: 0.78 })];
    for (let i = 0; i < 2; i++) p.push(P(cbox(0.9, 0.3, 0.02, 0.01), shadeHex(c.wood, 1.04), {}, { y: 0.2 + i * 0.36, z: 0.225 }));
    p.push(P(slab(roundedRectShape(0.82, 0.92, 0.36), 0.04, 0.015), c.frame, {}, { y: 1.3, z: -0.18 }));
    p.push(P(new THREE.ShapeGeometry(roundedRectShape(0.74, 0.84, 0.32), 8), vg(FC.mirror, CREAM, 0.9, 1.7), { emit: 0.12 }, { y: 1.3, z: -0.155 }));
    for (let i = 0; i < 6; i++) { const a = -1.2 + i * 0.48; p.push(P(sphere(0.03, 6), LAMP.window, { emit: 1 }, { x: Math.sin(a) * 0.46, y: 1.3 + Math.cos(a) * 0.5, z: -0.14 })); }
    p.push(P(lathe([[0.04, 0], [0.045, 0.1], [0.02, 0.16]], 8), FABRIC.rose, {}, { x: 0.32, y: 0.8, z: 0.05 }), P(softCyl(0.05, 0.08, 8, 0.3), FABRIC.mint, {}, { x: -0.3, y: 0.8, z: 0.05 }));
    return p;
  }, { light: { color: LAMP.window, range: 2.5, y: 1.4 }, rooms: ['shop', 'bedroom'], interact: { kind: 'inspect', label: 'Restyle', at: [0, 0.7], face: 'in' } }),
  // ------------------------------------------------ lamps (they really light the room at night)
  S('floor_lamp', 'Floor Lamp', 'lamp', [0.45, 1.65, 0.45], 180, 1, { metal: METAL.brass, shade: FABRIC.cream }, (c) => [
    P(new THREE.CylinderGeometry(0.17, 0.18, 0.04, 14), c.metal, {}, { y: 0.02 }), P(new THREE.CylinderGeometry(0.015, 0.015, 1.3, 6), c.metal, {}, { y: 0.68 }),
    P(lathe([[0.22, 0], [0.2, 0.06], [0.13, 0.3], [0.12, 0.31]], 14), vg(LAMP.warm, c.shade, 1.3, 1.65), { emit: 0.85 }, { y: 1.3 }), P(sphere(0.04, 6), LAMP.window, { emit: 1 }, { y: 1.4 })],
  { light: { color: LAMP.warm, range: 5, y: 1.45 }, rooms: ['living', 'study', 'bedroom'] }),
  S('table_lamp', 'Table Lamp', 'lamp', [0.3, 0.5, 0.3], 90, 1, { base: FABRIC.teal, shade: FABRIC.cream }, (c) => [
    P(lathe([[0.07, 0], [0.1, 0.05], [0.11, 0.14], [0.06, 0.24], [0.02, 0.27]], 12), c.base, {}, {}), P(softCyl(0.01, 0.1, 6, 0.1), METAL.brass, {}, { y: 0.26 }),
    P(lathe([[0.15, 0], [0.14, 0.04], [0.09, 0.18], [0.085, 0.19]], 12), vg(LAMP.warm, c.shade, 0.3, 0.5), { emit: 0.85 }, { y: 0.3 })],
  { placeOn: 'surface', light: { color: LAMP.warm, range: 3, y: 0.38 }, rooms: ['living', 'bedroom', 'study'] }),
  S('pendant_lamp', 'Pendant Lamp', 'lamp', [0.5, 0.62, 0.5], 150, 1, { shade: FABRIC.mustard, metal: METAL.brass }, (c) => [
    P(new THREE.CylinderGeometry(0.06, 0.06, 0.03, 10), c.metal, {}, { y: -0.015 }), P(new THREE.CylinderGeometry(0.007, 0.007, 0.4, 4), INK, {}, { y: -0.23 }),
    P(lathe([[0.01, 0.0], [0.08, 0.02], [0.18, 0.1], [0.24, 0.2], [0.245, 0.21]], 12).rotateX(Math.PI), (x, y, z, nx, ny) => lin(ny > 0.3 ? LAMP.warm : c.shade), { emit: 0.6 }, { y: -0.42 }),
    P(sphere(0.05, 8), LAMP.window, { emit: 1 }, { y: -0.58 })],
  { placeOn: 'ceiling', light: { color: LAMP.warm, range: 6.5, y: -0.55 }, rooms: ['*'] }),
  S('ceiling_light', 'Ceiling Light', 'lamp', [0.42, 0.14, 0.42], 90, 1, { shade: CREAM, metal: METAL.brass }, (c) => [
    P(new THREE.CylinderGeometry(0.12, 0.12, 0.03, 12), c.metal, {}, { y: -0.015 }), P(lathe([[0.2, 0], [0.19, -0.05], [0.12, -0.1], [0.01, -0.12]], 12), vg(LAMP.window, c.shade, -0.12, 0), { emit: 0.9 }, { y: -0.02 })],
  { placeOn: 'ceiling', light: { color: LAMP.window, range: 5, y: -0.12 }, rooms: ['*'] }),
  S('wall_sconce', 'Wall Sconce', 'lamp', [0.22, 0.32, 0.2], 80, 1, { metal: METAL.brass, shade: CREAM }, (c) => [
    P(cbox(0.1, 0.16, 0.03, 0.01), c.metal, {}, { y: 0.1, z: 0.015 }), P(tube([[0, 0.1, 0.02], [0, 0.12, 0.12]], 0.012, 5), c.metal),
    P(lathe([[0.05, 0], [0.09, 0.14], [0.095, 0.15]], 12), vg(LAMP.warm, c.shade, 0, 0.15), { emit: 0.85 }, { y: 0.14, z: 0.12 })],
  { placeOn: 'wall', mountY: 1.6, light: { color: LAMP.warm, range: 3.5, y: 0.2 }, rooms: ['*'] }),
  // ------------------------------------------------ rugs (flat, under other things)
  S('rug_round', 'Round Rug', 'rug', [1.8, 0.02, 1.8], 160, 1, { main: FABRIC.rose, border: FABRIC.cream }, (c) => [
    P(new THREE.CylinderGeometry(0.9, 0.9, 0.012, 32), c.border, { tex: TEX.carpet }, { y: 0.006 }), P(new THREE.CylinderGeometry(0.78, 0.78, 0.004, 32), c.main, { tex: TEX.carpet }, { y: 0.014 }),
    P(new THREE.CylinderGeometry(0.4, 0.4, 0.004, 24), c.border, { tex: TEX.carpet }, { y: 0.016 }), P(new THREE.CylinderGeometry(0.3, 0.3, 0.004, 20), c.main, { tex: TEX.carpet }, { y: 0.018 })],
  { scalable: true, layer: 'rug', rooms: ['*'] }),
  S('rug_rect', 'Patterned Rug', 'rug', [2.4, 0.02, 1.7], 240, 1, { main: FABRIC.teal, border: FABRIC.cream, accent: FABRIC.mustard }, (c) => {
    const p = [P(bx(2.4, 0.012, 1.7), c.border, { tex: TEX.carpet }, { y: 0.006 }), P(bx(2.2, 0.004, 1.5), c.main, { tex: TEX.carpet }, { y: 0.014 })];
    for (let i = -2; i <= 2; i++) p.push(P(bx(0.1, 0.003, 1.2), i % 2 ? c.border : c.accent, { tex: TEX.carpet }, { x: i * 0.36, y: 0.0175 }));
    p.push(P(bx(1.9, 0.003, 0.06), c.accent, { tex: TEX.carpet }, { y: 0.0175, z: 0.62 }), P(bx(1.9, 0.003, 0.06), c.accent, { tex: TEX.carpet }, { y: 0.0175, z: -0.62 }));
    return p;
  }, { scalable: true, layer: 'rug', rooms: ['*'] }),
  S('rug_runner', 'Runner Rug', 'rug', [0.85, 0.02, 2.6], 120, 1, { main: FABRIC.terracotta, border: FABRIC.cream }, (c) => {
    const p = [P(bx(0.85, 0.012, 2.6), c.border, { tex: TEX.carpet }, { y: 0.006 }), P(bx(0.7, 0.004, 2.45), c.main, { tex: TEX.carpet }, { y: 0.014 })];
    for (let i = 0; i < 5; i++) p.push(P(bx(0.4, 0.003, 0.16).rotateY(Math.PI / 4), c.border, { tex: TEX.carpet }, { y: 0.0175, z: -1.0 + i * 0.5 }));
    return p;
  }, { scalable: true, layer: 'rug', rooms: ['hall', 'landing'] }),
  // ------------------------------------------------ curtains, mirrors, paintings (wall pieces)
  S('curtain_long', 'Long Curtains', 'curtain', [2.0, 2.6, 0.16], 140, 1, { fabric: FABRIC.cream, rod: METAL.brass }, (c) => {
    const p = [P(softCyl(0.015, 2.0, 6, 0.2).rotateZ(Math.PI / 2).translate(1.0, 0, 0), c.rod, {}, { y: 2.55, z: 0.09 })];
    for (const s of [-1, 1]) {
      p.push(P(sphere(0.035, 8), c.rod, {}, { x: s * 1.0, y: 2.55, z: 0.09 }));
      for (let k = 0; k < 4; k++) p.push(P(rbox(0.11, 2.5, 0.07, 0.03, 1), shadeHex(c.fabric, k % 2 ? 0.94 : 1.03), { tex: TEX.fabric }, { x: s * (0.72 + k * 0.075), y: 1.27, z: 0.09 + (k % 2) * 0.02 }));
      p.push(P(new THREE.TorusGeometry(0.1, 0.012, 5, 10), c.rod, {}, { x: s * 0.84, y: 1.0, z: 0.11, sz: 0.4 }));
    }
    return p;
  }, { placeOn: 'wall', mountY: 0.02, window: true, rooms: ['*'] }),
  S('curtain_cafe', 'Café Curtain', 'curtain', [1.3, 0.62, 0.1], 70, 1, { fabric: FABRIC.coral, rod: METAL.brass }, (c) => {
    const p = [P(softCyl(0.012, 1.3, 6, 0.2).rotateZ(Math.PI / 2).translate(0.65, 0, 0), c.rod, {}, { y: 0.6, z: 0.06 })];
    for (let k = 0; k < 9; k++) p.push(P(rbox(0.15, 0.56, 0.04, 0.018, 1), (x, y) => lin(Math.floor((y + 0.5) / 0.14) % 2 ? c.fabric : CREAM), { tex: TEX.fabric }, { x: -0.6 + k * 0.15, y: 0.31, z: 0.06 + (k % 2) * 0.012 }));
    return p;
  }, { placeOn: 'wall', mountY: 1.2, window: true, rooms: ['kitchen'] }),
  S('mirror_round', 'Round Mirror', 'mirror', [0.62, 0.62, 0.05], 160, 1, { frame: METAL.brass }, (c) => [
    P(new THREE.TorusGeometry(0.29, 0.025, 6, 28), c.frame, {}, { y: 0.31, z: 0.025 }), P(new THREE.CircleGeometry(0.28, 28), vg(FC.mirror, CREAM, 0.05, 0.6), { emit: 0.12 }, { y: 0.31, z: 0.02 }),
    P(bx(0.5, 0.5, 0.01), shadeHex(c.frame, 0.8), {}, { y: 0.31, z: 0.006, sx: 0.8, sy: 0.8 })],
  { placeOn: 'wall', mountY: 1.25, rooms: ['bathroom', 'hall', 'bedroom'] }),
  S('mirror_floor', 'Standing Mirror', 'mirror', [0.62, 1.72, 0.4], 240, 2, { wood: WOOD.honey }, (c) => [
    P(slab(roundedRectShape(0.56, 1.5, 0.26), 0.04, 0.015), c.wood, { tex: TEX.wood }, { y: 0.95, z: -0.02, rx: -0.08 }),
    P(new THREE.ShapeGeometry(roundedRectShape(0.48, 1.42, 0.22), 8), vg(FC.mirror, CREAM, 0.2, 1.7), { emit: 0.12 }, { y: 0.95, z: 0.005, rx: -0.08 }),
    P(tube([[-0.28, 0, 0.18], [-0.3, 0.9, -0.02]], 0.02, 5), c.wood), P(tube([[0.28, 0, 0.18], [0.3, 0.9, -0.02]], 0.02, 5), c.wood), P(tube([[-0.28, 0, -0.2], [-0.3, 0.9, -0.02]], 0.02, 5), c.wood), P(tube([[0.28, 0, -0.2], [0.3, 0.9, -0.02]], 0.02, 5), c.wood)],
  { rooms: ['bedroom', 'shop'], interact: { kind: 'inspect', label: 'Look', at: [0, 0.9], face: 'in' } }),
  ...['hills', 'sea', 'flowers', 'sunset'].map((k, i) => S('painting_' + k, ['Meadow Hills', 'Sailing Day', 'Flowers in a Vase', 'Evening Glow'][i] + ' (painting)', 'painting', [0.82, 0.62, 0.05], 180 + i * 40, 1 + i,
    { frame: [WOOD.honey, TRIM.white, WOOD.walnut, METAL.brass][i] }, (c) => [P(cbox(0.82, 0.62, 0.04, 0.012), c.frame, { tex: TEX.wood }, { y: 0.31, z: 0.02 }), ...art(k, 0.68, 0.48, 0.041).map((g) => place(g, { y: 0.31 }))],
    { placeOn: 'wall', mountY: 1.45, rooms: ['*'] })),
  // ------------------------------------------------ plants (full, rounded leaf masses; they never sway)
  S('plant_monstera', 'Leafy Floor Plant', 'plant', [0.75, 1.15, 0.75], 120, 1, { pot: FC.pot }, (c) => {
    const p = [...potPlant(0.2, 0.36, c.pot)];
    p.push(P(blob(0.34, 2, { seed: 4, amp: 0.22, sy: 0.85, lumpy: 0.4 }), leafFn(), { tex: TEX.leaf }, { y: 0.7 }));
    p.push(P(blob(0.24, 2, { seed: 7, amp: 0.25, sy: 0.85 }), leafFn(), { tex: TEX.leaf }, { x: 0.18, y: 0.95, z: 0.06 }));
    p.push(P(blob(0.22, 2, { seed: 9, amp: 0.25, sy: 0.85 }), leafFn(), { tex: TEX.leaf }, { x: -0.16, y: 0.9, z: -0.08 }));
    return p;
  }, { rooms: ['*'] }),
  S('plant_fern', 'Round Fern', 'plant', [0.5, 0.75, 0.5], 70, 1, { pot: FABRIC.cream }, (c) => [...potPlant(0.15, 0.3, c.pot),
    P(blob(0.27, 2, { seed: 11, amp: 0.2, sy: 0.75, flatBottom: 0.5, lumpy: 0.5 }), leafFn(FOLIAGE.fern[0], FOLIAGE.fern[1], FOLIAGE.fern[2]), { tex: TEX.leaf }, { y: 0.48 })],
  { rooms: ['*'] }),
  S('plant_tall', 'Tall Fig Tree', 'plant', [0.6, 1.75, 0.6], 160, 2, { pot: FABRIC.charcoal }, (c) => [...potPlant(0.18, 0.4, c.pot),
    P(tube([[0, 0.35, 0], [0.02, 0.9, 0.01], [-0.02, 1.25, 0]], 0.025, 6), KC.timber),
    P(blob(0.3, 2, { seed: 21, amp: 0.2, sy: 1.2, lumpy: 0.35 }), leafFn(FOLIAGE.linden[0], FOLIAGE.linden[1], FOLIAGE.linden[2]), { tex: TEX.leaf }, { y: 1.35 }),
    P(blob(0.2, 2, { seed: 23, amp: 0.2 }), leafFn(FOLIAGE.linden[0], FOLIAGE.linden[1], FOLIAGE.linden[2]), { tex: TEX.leaf }, { x: 0.12, y: 1.0, z: 0.05 })],
  { rooms: ['*'] }),
  S('plant_cactus', 'Potted Cactus', 'plant', [0.3, 0.5, 0.3], 50, 1, { pot: FC.potLight }, (c) => [...potPlant(0.1, 0.16, c.pot),
    P(softCyl(0.065, 0.32, 10, 0.9), FOLIAGE.cypress[0], {}, { y: 0.14 }), P(softCyl(0.04, 0.14, 8, 0.9), FOLIAGE.cypress[1], {}, { x: 0.07, y: 0.24, rz: -0.6 }),
    P(sphere(0.03, 6), FLOWER.tulip[3], {}, { y: 0.46 })],
  { placeOn: 'floor', rooms: ['*'] }),
  // ------------------------------------------------ decorative objects
  S('vase_flowers', 'Vase of Flowers', 'decor', [0.26, 0.5, 0.26], 60, 1, { vase: FABRIC.sky }, (c) => {
    const p = [P(lathe([[0.05, 0], [0.09, 0.06], [0.1, 0.14], [0.05, 0.22], [0.045, 0.24], [0.06, 0.26]], 12), c.vase, {}, {}),
      P(blob(0.1, 1, { seed: 3, amp: 0.2 }), leafFn(), { tex: TEX.leaf }, { y: 0.32, sy: 0.7 })];
    const fl = [FLOWER.tulip[0], FLOWER.tulip[3], FLOWER.tulip[2], CREAM, FLOWER.hydrangea[1]];
    for (let i = 0; i < 6; i++) { const a = i * 1.1; p.push(P(bud(0.045), fl[i % 5], {}, { x: Math.sin(a) * 0.08, y: 0.38 + (i % 2) * 0.05, z: Math.cos(a) * 0.08 })); }
    return p;
  }, { placeOn: 'surface', rooms: ['*'] }),
  S('book_stack', 'Book Stack', 'decor', [0.3, 0.16, 0.22], 30, 1, { cover: FABRIC.navy }, (c) => [book(0.28, 0.05, 0.2, c.cover, { y: 0.025 }), book(0.25, 0.045, 0.19, FABRIC.coral, { y: 0.073, ry: 0.15 }),
    book(0.22, 0.04, 0.16, FABRIC.mustard, { y: 0.115, ry: -0.1 })], { placeOn: 'surface', rooms: ['*'], interact: { kind: 'read', label: 'Read', at: [0, 0.5], face: 'in' } }),
  S('wall_clock', 'Wall Clock', 'decor', [0.42, 0.42, 0.06], 90, 1, { frame: WOOD.walnut, face: CREAM }, (c) => {
    const p = [P(new THREE.TorusGeometry(0.19, 0.025, 6, 24), c.frame, {}, { y: 0.21, z: 0.03 }), P(new THREE.CylinderGeometry(0.19, 0.19, 0.03, 24).rotateX(Math.PI / 2), c.face, {}, { y: 0.21, z: 0.02 })];
    for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; p.push(P(bx(0.012, i % 3 ? 0.02 : 0.035, 0.004), INK, {}, { x: Math.sin(a) * 0.155, y: 0.21 + Math.cos(a) * 0.155, z: 0.037, rz: -a })); }
    p.push(P(bx(0.012, 0.1, 0.004), INK, {}, { x: 0.03, y: 0.25, z: 0.04, rz: -0.6 }), P(bx(0.008, 0.14, 0.004), INK, {}, { x: -0.05, y: 0.21, z: 0.042, rz: Math.PI / 2 }));
    return p;
  }, { placeOn: 'wall', mountY: 1.85, rooms: ['*'] }),
  S('fruit_bowl', 'Fruit Bowl', 'decor', [0.32, 0.16, 0.32], 30, 1, { bowl: CREAM }, (c) => {
    const p = [P(lathe([[0.04, 0], [0.11, 0.03], [0.15, 0.08], [0.155, 0.09], [0.13, 0.085], [0.05, 0.02]], 14), c.bowl, {})];
    const f = [FABRIC.coral, FABRIC.mustard, FOLIAGE.apple[0], FABRIC.coral, FLOWER.tulip[1]];
    for (let i = 0; i < 5; i++) { const a = i * 1.3; p.push(P(sphere(0.045, 8), f[i], {}, { x: Math.sin(a) * 0.06 * (i ? 1 : 0), y: 0.09 + (i ? 0 : 0.04), z: Math.cos(a) * 0.06 * (i ? 1 : 0) })); }
    return p;
  }, { placeOn: 'surface', rooms: ['kitchen', 'dining'] }),
  S('candles', 'Candle Trio', 'decor', [0.3, 0.3, 0.12], 40, 1, { wax: CREAM, holder: METAL.brass }, (c) => {
    const p = [P(cbox(0.3, 0.02, 0.1, 0.008), c.holder, {}, { y: 0.01 })];
    [[-0.09, 0.2], [0, 0.26], [0.09, 0.16]].forEach(([x, h]) => { p.push(P(new THREE.CylinderGeometry(0.025, 0.025, h, 8), c.wax, {}, { x, y: 0.02 + h / 2 })); p.push(P(sphere(0.014, 6), FC.flame, { emit: 1 }, { x, y: 0.04 + h, sy: 1.6 })); });
    return p;
  }, { placeOn: 'surface', light: { color: LAMP.warm, range: 2, y: 0.3 }, rooms: ['dining', 'living'] }),
  S('piano', 'Upright Piano', 'decor', [1.48, 1.28, 0.62], 2200, 6, { wood: WOOD.black, keys: CREAM }, (c) => {
    const p = [P(cbox(1.48, 1.2, 0.36, 0.025), c.wood, { tex: TEX.wood }, { y: 0.66, z: -0.13 }), P(cbox(1.52, 0.05, 0.4, 0.015), c.wood, {}, { y: 1.27, z: -0.13 }),
      P(cbox(1.4, 0.08, 0.3, 0.015), c.wood, {}, { y: 0.7, z: 0.17 }), P(bx(1.3, 0.02, 0.16), c.keys, {}, { y: 0.75, z: 0.22 }), P(cbox(1.36, 0.12, 0.04, 0.012), c.wood, {}, { y: 0.84, z: 0.08 })];
    for (let i = 0; i < 18; i++) if (i % 7 !== 2 && i % 7 !== 6) p.push(P(bx(0.035, 0.025, 0.09), INK, {}, { x: -0.62 + i * 0.073, y: 0.77, z: 0.19 }));
    for (const s of [-1, 1]) p.push(P(cbox(0.06, 0.66, 0.08, 0.015), c.wood, {}, { x: s * 0.66, y: 0.33, z: 0.24 }));
    p.push(P(cbox(0.3, 0.2, 0.02, 0.008), CREAM, {}, { y: 1.0, z: 0.06, rx: -0.2 }));
    return p;
  }, { surfaces: [{ y: 1.28, w: 1.3, d: 0.3 }], rooms: ['game', 'living', 'event'], interact: { kind: 'instrument', label: 'Play Piano', at: [0, 0.75], face: 'in' } }),
  S('notice_board', 'Notice Board', 'decor', [1.2, 0.9, 0.05], 60, 1, { frame: WOOD.oak }, (c) => {
    const p = [P(cbox(1.2, 0.9, 0.04, 0.012), c.frame, { tex: TEX.wood }, { y: 0.45, z: 0.02 }), P(bx(1.08, 0.78, 0.01), FC.cork, { tex: TEX.carpet }, { y: 0.45, z: 0.042 })];
    const n = [[-0.3, 0.6, CREAM], [0.1, 0.62, FABRIC.mustard], [0.38, 0.5, FABRIC.mint], [-0.32, 0.25, FABRIC.rose], [0.05, 0.28, CREAM], [0.35, 0.2, FABRIC.sky]];
    n.forEach(([x, y, col], i) => { p.push(P(bx(0.24, 0.18, 0.004), col, {}, { x, y, z: 0.05, rz: (i % 3 - 1) * 0.08 })); p.push(P(sphere(0.012, 5), FABRIC.coral, {}, { x, y: y + 0.07, z: 0.056 })); });
    return p;
  }, { placeOn: 'wall', mountY: 1.0, rooms: ['event', 'meeting', 'shop', 'office'], interact: { kind: 'inspect', label: 'Read Notices', at: [0, 0.6], face: 'in' } }),
  S('coat_rack', 'Coat Stand', 'decor', [0.5, 1.8, 0.5], 80, 1, { wood: WOOD.walnut, coat: CLOTH.camel }, (c) => {
    const p = [P(lathe([[0.2, 0], [0.18, 0.03], [0.03, 0.06], [0.025, 1.7], [0.04, 1.75], [0.01, 1.8]], 10), c.wood, { tex: TEX.wood })];
    for (let i = 0; i < 4; i++) { const a = (i / 4) * Math.PI * 2; p.push(P(tube([[0, 1.6, 0], [Math.sin(a) * 0.16, 1.68, Math.cos(a) * 0.16]], 0.012, 5), c.wood)); }
    p.push(P(rbox(0.32, 0.8, 0.14, 0.06, 1), c.coat, { tex: TEX.fabric }, { x: 0.12, y: 1.22, ry: Math.PI / 2 }), P(rbox(0.26, 0.5, 0.12, 0.05, 1), CLOTH.sky, { tex: TEX.fabric }, { z: -0.13, y: 1.36 }));
    p.push(P(softCyl(0.12, 0.05, 12, 0.4), CLOTH.mustard, { tex: TEX.fabric }, { x: -0.1, y: 1.62, rz: 0.4 }));
    return p;
  }, { rooms: ['hall'] }),
  S('crate', 'Wooden Crate', 'decor', [0.6, 0.48, 0.45], 25, 1, { wood: WOOD.light, fill: FABRIC.coral }, (c) => {
    const p = [];
    for (let i = 0; i < 3; i++) { const y = 0.07 + i * 0.15; p.push(P(bx(0.6, 0.12, 0.02), c.wood, { tex: TEX.wood }, { y, z: 0.215 }), P(bx(0.6, 0.12, 0.02), c.wood, { tex: TEX.wood }, { y, z: -0.215 }), P(bx(0.02, 0.12, 0.41), c.wood, { tex: TEX.wood }, { x: 0.29, y }), P(bx(0.02, 0.12, 0.41), c.wood, { tex: TEX.wood }, { x: -0.29, y })); }
    p.push(P(bx(0.56, 0.02, 0.41), shadeHex(c.wood, 0.85), {}, { y: 0.02 }));
    for (const [x, z] of [[-0.28, -0.205], [0.28, -0.205], [-0.28, 0.205], [0.28, 0.205]]) p.push(P(bx(0.045, 0.46, 0.045), shadeHex(c.wood, 0.9), {}, { x, y: 0.23, z }));
    p.push(P(blob(0.25, 1, { seed: 5, amp: 0.1, sx: 1.05, sy: 0.35, sz: 0.75 }), c.fill, {}, { y: 0.4 }));
    for (let i = 0; i < 6; i++) p.push(P(sphere(0.06, 7), shadeHex(c.fill, 0.95 + (i % 3) * 0.05), {}, { x: -0.18 + (i % 3) * 0.18, y: 0.46, z: -0.08 + Math.floor(i / 3) * 0.16 }));
    return p;
  }, { rooms: ['storage', 'shop', 'backroom'] }),
  // ------------------------------------------------ kitchen
  S('stove', 'Cooker', 'kitchen', [0.62, 0.92, 0.62], 520, 1, { body: CREAM, metal: METAL.black, knob: METAL.silver }, (c) => {
    const p = [P(cbox(0.62, 0.88, 0.6, 0.025), c.body, {}, { y: 0.44 }), P(cbox(0.62, 0.04, 0.6, 0.012), c.metal, {}, { y: 0.9 })];
    for (const [x, z] of [[-0.15, -0.13], [0.15, -0.13], [-0.15, 0.13], [0.15, 0.13]]) p.push(P(new THREE.TorusGeometry(0.075, 0.012, 4, 12), shadeHex(c.metal, 1.2), {}, { x, y: 0.925, z, rx: Math.PI / 2 }));
    p.push(P(cbox(0.52, 0.42, 0.02, 0.012), shadeHex(c.body, 0.96), {}, { y: 0.4, z: 0.305 }), P(bx(0.36, 0.2, 0.01), FC.screen, { emit: 0.15 }, { y: 0.44, z: 0.318 }));
    p.push(P(softCyl(0.012, 0.4, 6, 0.2).rotateZ(Math.PI / 2).translate(0.2, 0, 0), c.knob, {}, { y: 0.66, z: 0.34 }));
    for (let i = 0; i < 4; i++) p.push(P(new THREE.CylinderGeometry(0.025, 0.025, 0.03, 8).rotateX(Math.PI / 2), c.knob, {}, { x: -0.21 + i * 0.14, y: 0.78, z: 0.31 }));
    p.push(P(cbox(0.62, 0.14, 0.04, 0.012), c.body, {}, { y: 0.99, z: -0.29 }));
    p.push(P(lathe([[0.1, 0], [0.11, 0.1], [0.115, 0.11]], 12), METAL.copper, {}, { x: 0.15, y: 0.93, z: 0.13 }));
    return p;
  }, { rooms: ['kitchen', 'ckitchen'], interact: { kind: 'cook', label: 'Cook', at: [0, 0.68], face: 'in' } }),
  S('fridge', 'Retro Fridge', 'kitchen', [0.7, 1.85, 0.68], 680, 1, { body: FABRIC.mint, metal: METAL.silver }, (c) => [
    P(rbox(0.7, 1.8, 0.66, 0.08, 1), c.body, {}, { y: 0.92 }), P(bx(0.62, 0.012, 0.01), shadeHex(c.body, 0.8), {}, { y: 1.28, z: 0.332 }),
    P(cbox(0.04, 0.3, 0.05, 0.015), c.metal, {}, { x: 0.25, y: 1.52, z: 0.35 }), P(cbox(0.04, 0.4, 0.05, 0.015), c.metal, {}, { x: 0.25, y: 0.95, z: 0.35 }),
    ...[[-0.25, -0.25], [0.25, -0.25], [-0.25, 0.25], [0.25, 0.25]].map(([x, z]) => P(softCyl(0.03, 0.04, 6, 0.3), c.metal, {}, { x, z }))],
  { rooms: ['kitchen', 'ckitchen'], interact: { kind: 'cook', label: 'Open Fridge', at: [0, 0.72], face: 'in' } }),
  S('counter', 'Kitchen Counter', 'kitchen', [0.6, 0.92, 0.62], 260, 1, { body: FABRIC.sage, top: WOOD.honey, knob: METAL.brass }, (c) => [
    P(cbox(0.6, 0.82, 0.56, 0.015), c.body, {}, { y: 0.45, z: -0.02 }), P(bx(0.56, 0.08, 0.5), INK, {}, { y: 0.04, z: -0.04 }),
    P(cbox(0.6, 0.04, 0.62, 0.012), c.top, { tex: TEX.wood }, { y: 0.9 }), P(cbox(0.52, 0.66, 0.02, 0.01), shadeHex(c.body, 1.05), {}, { y: 0.47, z: 0.265 }),
    P(cbox(0.14, 0.02, 0.02, 0.006), c.knob, {}, { y: 0.74, z: 0.285 })],
  { surfaces: [{ y: 0.92, w: 0.56, d: 0.5 }], rooms: ['kitchen', 'ckitchen'], interact: { kind: 'cook', label: 'Prepare Food', at: [0, 0.65], face: 'in' } }),
  S('sink_counter', 'Sink Counter', 'kitchen', [0.8, 1.2, 0.62], 380, 1, { body: FABRIC.sage, top: WOOD.honey, metal: METAL.silver }, (c) => [
    P(cbox(0.8, 0.82, 0.56, 0.015), c.body, {}, { y: 0.45, z: -0.02 }), P(bx(0.76, 0.08, 0.5), INK, {}, { y: 0.04, z: -0.04 }),
    P(cbox(0.8, 0.04, 0.16, 0.012), c.top, { tex: TEX.wood }, { y: 0.9, z: 0.23 }), P(cbox(0.8, 0.04, 0.1, 0.012), c.top, { tex: TEX.wood }, { y: 0.9, z: -0.26 }),
    P(cbox(0.12, 0.04, 0.38, 0.012), c.top, { tex: TEX.wood }, { x: 0.34, y: 0.9, z: -0.02 }), P(cbox(0.12, 0.04, 0.38, 0.012), c.top, { tex: TEX.wood }, { x: -0.34, y: 0.9, z: -0.02 }),
    P(cbox(0.56, 0.2, 0.38, 0.015), c.metal, {}, { y: 0.8, z: -0.02 }), P(bx(0.5, 0.01, 0.32), FC.water, {}, { y: 0.86, z: -0.02 }),
    P(tube([[0, 0.92, -0.25], [0, 1.15, -0.25], [0, 1.18, -0.12], [0, 1.1, -0.06]], 0.016, 6), c.metal),
    ...[-1, 1].map((s) => P(cbox(0.36, 0.66, 0.02, 0.01), shadeHex(c.body, 1.05), {}, { x: s * 0.19, y: 0.47, z: 0.265 }))],
  { winH: 0.92, rooms: ['kitchen', 'ckitchen'], interact: { kind: 'wash', label: 'Wash Up', at: [0, 0.65], face: 'in' } }),
  S('wall_cabinet', 'Wall Cupboard', 'kitchen', [0.6, 0.7, 0.34], 180, 1, { body: FABRIC.sage, knob: METAL.brass }, (c) => [
    P(cbox(0.6, 0.7, 0.34, 0.015), c.body, {}, { y: 0.35, z: 0.17 }), P(cbox(0.52, 0.6, 0.02, 0.01), shadeHex(c.body, 1.05), {}, { y: 0.35, z: 0.345 }),
    P(cbox(0.02, 0.12, 0.02, 0.006), c.knob, {}, { x: 0.2, y: 0.2, z: 0.365 }), P(cbox(0.64, 0.04, 0.36, 0.012), shadeHex(c.body, 0.95), {}, { y: 0.72, z: 0.17 })],
  { placeOn: 'wall', mountY: 1.48, rooms: ['kitchen', 'ckitchen'] }),
  S('pizza_oven', 'Stone Oven', 'kitchen', [1.2, 1.7, 1.05], 1200, 4, { stone: WALL.brick, base: WALL.stone }, (c) => [
    P(cbox(1.2, 0.85, 1.0, 0.03), c.base, { tex: TEX.stone }, { y: 0.425 }), P(cbox(1.26, 0.06, 1.05, 0.02), shadeHex(c.base, 0.95), {}, { y: 0.88 }),
    P(lathe([[0.55, 0], [0.54, 0.15], [0.46, 0.38], [0.3, 0.52], [0.01, 0.58]], 14), c.stone, { tex: TEX.brick }, { y: 0.91, z: -0.02 }),
    P(slab(archShape(0.26, 0.3), 0.05, 0.01), INK, {}, { y: 0.92, z: 0.5 }), P(slab(archShape(0.2, 0.24), 0.02, 0), FC.ember, { emit: 1 }, { y: 0.93, z: 0.47 }),
    P(slab(archShape(0.34, 0.36), 0.06, 0.01).translate(0, 0, 0), shadeHex(c.stone, 1.1), { tex: TEX.brick }, { y: 0.91, z: 0.53 }),
    P(cbox(0.24, 0.5, 0.24, 0.02), c.stone, { tex: TEX.brick }, { y: 1.55, z: -0.3 })],
  { light: { color: FC.ember, range: 3, y: 1.0 }, rooms: ['ckitchen', 'shop'], interact: { kind: 'cook', label: 'Bake', at: [0, 0.95], face: 'in' } }),
  S('coffee_machine', 'Espresso Machine', 'kitchen', [0.36, 0.42, 0.32], 240, 2, { body: METAL.silver, accent: FABRIC.coral }, (c) => [
    P(cbox(0.36, 0.34, 0.28, 0.03), c.body, {}, { y: 0.2 }), P(cbox(0.36, 0.04, 0.3, 0.01), c.accent, {}, { y: 0.39 }), P(cbox(0.3, 0.02, 0.1, 0.006), INK, {}, { y: 0.03, z: 0.12 }),
    P(softCyl(0.03, 0.06, 8, 0.3), INK, {}, { y: 0.17, z: 0.14 }), P(lathe([[0.03, 0], [0.04, 0.06], [0.042, 0.065]], 8), CREAM, {}, { y: 0.04, z: 0.12 }),
    P(sphere(0.02, 6), c.accent, { emit: 0.3 }, { x: 0.12, y: 0.3, z: 0.145 })],
  { placeOn: 'surface', rooms: ['kitchen', 'shop'], interact: { kind: 'cook', label: 'Make Coffee', at: [0, 0.6], face: 'in' } }),
  // ------------------------------------------------ bathroom
  S('bathtub', 'Clawfoot Bath', 'bath', [1.75, 0.9, 0.8], 760, 1, { body: CREAM, feet: METAL.brass }, (c) => [
    P(rbox(1.7, 0.5, 0.78, 0.2, 2), c.body, {}, { y: 0.38 }), P(rbox(1.5, 0.04, 0.6, 0.02, 1), FC.water, { emit: 0.05 }, { y: 0.56 }),
    P(new THREE.TorusGeometry(0.33, 0.035, 6, 20).scale(2.2, 1, 1), c.body, {}, { y: 0.62, rx: Math.PI / 2, sz: 1.0 }),
    ...[[-0.68, -0.26], [0.68, -0.26], [-0.68, 0.26], [0.68, 0.26]].map(([x, z]) => P(lathe([[0.05, 0], [0.035, 0.06], [0.04, 0.14]], 6), c.feet, {}, { x, z })),
    P(tube([[-0.86, 0.6, 0], [-0.86, 0.85, 0], [-0.72, 0.88, 0]], 0.018, 6), METAL.silver)],
  { rooms: ['bathroom'], interact: { kind: 'wash', label: 'Take a Bath', at: [0, 0], face: 'out' } }),
  S('toilet', 'Toilet', 'bath', [0.42, 0.82, 0.68], 260, 1, { body: CREAM, seat: WOOD.white }, (c) => [
    P(lathe([[0.12, 0], [0.13, 0.1], [0.17, 0.3], [0.19, 0.38], [0.18, 0.4]], 14).scale(1, 1, 1.3), c.body, {}, { z: 0.06 }), P(softCyl(0.19, 0.035, 14, 0.5).scale(1, 1, 1.3), c.seat, {}, { y: 0.4, z: 0.06 }),
    P(rbox(0.4, 0.4, 0.18, 0.05, 1), c.body, {}, { y: 0.6, z: -0.24 }), P(cbox(0.42, 0.04, 0.2, 0.015), c.body, {}, { y: 0.82, z: -0.24 }), P(cbox(0.06, 0.02, 0.03, 0.008), METAL.silver, {}, { x: 0.12, y: 0.74, z: -0.14 })],
  { rooms: ['bathroom'] }),
  S('basin', 'Pedestal Basin', 'bath', [0.56, 0.9, 0.46], 220, 1, { body: CREAM, metal: METAL.silver }, (c) => [
    P(lathe([[0.12, 0], [0.09, 0.1], [0.07, 0.5], [0.12, 0.72]], 12), c.body, {}, {}), P(rbox(0.56, 0.16, 0.44, 0.07, 1), c.body, {}, { y: 0.8 }),
    P(rbox(0.42, 0.02, 0.28, 0.01, 1), FC.water, {}, { y: 0.875, z: 0.03 }), P(tube([[0, 0.88, -0.17], [0, 1.0, -0.17], [0, 1.02, -0.08]], 0.014, 6), c.metal)],
  { rooms: ['bathroom'], interact: { kind: 'wash', label: 'Wash', at: [0, 0.6], face: 'in' } }),
  S('towel_rack', 'Towel Rail', 'bath', [0.62, 0.9, 0.14], 70, 1, { metal: METAL.silver, towel: FABRIC.mint }, (c) => [
    P(tube([[-0.28, 0, 0.06], [-0.28, 0.85, 0.06]], 0.015, 5), c.metal), P(tube([[0.28, 0, 0.06], [0.28, 0.85, 0.06]], 0.015, 5), c.metal),
    P(tube([[-0.28, 0.85, 0.06], [0.28, 0.85, 0.06]], 0.015, 5), c.metal), P(tube([[-0.28, 0.45, 0.06], [0.28, 0.45, 0.06]], 0.015, 5), c.metal),
    P(rbox(0.4, 0.5, 0.05, 0.02, 1), c.towel, { tex: TEX.fabric }, { y: 0.62, z: 0.06 }), P(rbox(0.3, 0.3, 0.04, 0.02, 1), FABRIC.cream, { tex: TEX.fabric }, { x: 0.05, y: 0.3, z: 0.06 })],
  { rooms: ['bathroom'] }),
  // ------------------------------------------------ appliances and games
  S('tv', 'Television', 'appliance', [1.0, 0.64, 0.2], 600, 1, { body: METAL.black }, (c) => [
    P(cbox(1.0, 0.58, 0.05, 0.02), c.body, {}, { y: 0.35 }), P(bx(0.94, 0.52, 0.01), vg(FC.screen, mixHex(FC.screen, FC.screenGlow, 0.4), 0.1, 0.6), { emit: 0.3 }, { y: 0.35, z: 0.027 }),
    P(cbox(0.06, 0.08, 0.05, 0.015), c.body, {}, { y: 0.05 }), P(cbox(0.36, 0.02, 0.18, 0.008), c.body, {}, { y: 0.01 })],
  { placeOn: 'surface', rooms: ['living', 'game'], interact: { kind: 'play', label: 'Watch TV', at: [0, 1.6], face: 'in' } }),
  S('washer', 'Washing Machine', 'appliance', [0.6, 0.86, 0.6], 420, 2, { body: CREAM, metal: METAL.silver }, (c) => [
    P(cbox(0.6, 0.84, 0.58, 0.03), c.body, {}, { y: 0.43 }), P(new THREE.TorusGeometry(0.17, 0.03, 6, 20), c.metal, {}, { y: 0.42, z: 0.3 }),
    P(new THREE.CircleGeometry(0.15, 20), FC.water, { emit: 0.05 }, { y: 0.42, z: 0.295 }), P(cbox(0.5, 0.08, 0.02, 0.008), shadeHex(c.body, 0.95), {}, { y: 0.76, z: 0.29 }),
    P(softCyl(0.025, 0.02, 8, 0.4).rotateX(Math.PI / 2), c.metal, {}, { x: 0.18, y: 0.76, z: 0.3 })],
  { rooms: ['bathroom', 'kitchen'] }),
  S('arcade', 'Arcade Cabinet', 'appliance', [0.72, 1.78, 0.78], 1600, 5, { body: FABRIC.navy, accent: FABRIC.coral }, (c) => {
    const p = [];
    const side = new THREE.Shape(); side.moveTo(-0.39, 0); side.lineTo(0.39, 0); side.lineTo(0.39, 0.9); side.lineTo(0.18, 1.05); side.lineTo(0.12, 1.5); side.lineTo(0.2, 1.78); side.lineTo(-0.39, 1.78); side.closePath();
    for (const s of [-1, 1]) p.push(P(slab(side, 0.04, 0.012), c.body, {}, { x: s * 0.34, ry: -Math.PI / 2 }));
    p.push(P(bx(0.64, 0.9, 0.7), c.body, {}, { y: 0.45, z: -0.03 }), P(bx(0.64, 0.8, 0.4), c.body, {}, { y: 1.35, z: -0.18 }));
    p.push(P(cbox(0.64, 0.06, 0.3, 0.015), c.accent, {}, { y: 0.95, z: 0.26, rx: 0.4 }));
    p.push(P(bx(0.56, 0.42, 0.01), vg(FC.screen, FC.screenGlow, 1.1, 1.5), { emit: 0.8 }, { y: 1.28, z: 0.1, rx: -0.15 }));
    p.push(P(cbox(0.64, 0.2, 0.06, 0.015), c.accent, { emit: 0.9 }, { y: 1.68, z: 0.17 }));
    p.push(P(softCyl(0.012, 0.08, 6, 0.2), INK, {}, { x: -0.15, y: 0.98, z: 0.28 }), P(sphere(0.025, 6), FABRIC.coral, {}, { x: -0.15, y: 1.07, z: 0.28 }));
    for (let i = 0; i < 3; i++) p.push(P(softCyl(0.022, 0.02, 8, 0.4), [FABRIC.mustard, FABRIC.teal, FABRIC.rose][i], {}, { x: 0.05 + i * 0.07, y: 0.98, z: 0.27 }));
    return p;
  }, { rooms: ['game'], interact: { kind: 'play', label: 'Play', at: [0, 0.75], face: 'in' } }),
  // ------------------------------------------------ outdoor
  S('garden_bench', 'Garden Bench', 'outdoor', [1.5, 0.86, 0.6], 220, 1, { wood: WOOD.honey, metal: METAL.black }, (c) => {
    const p = [];
    for (const s of [-1, 1]) { const g = new THREE.Shape(); g.moveTo(-0.28, 0); g.lineTo(0.26, 0); g.lineTo(0.22, 0.44); g.lineTo(0.26, 0.62); g.lineTo(0.18, 0.62); g.lineTo(0.12, 0.46); g.lineTo(-0.2, 0.44); g.lineTo(-0.3, 0.86); g.lineTo(-0.36, 0.86); g.lineTo(-0.26, 0.44); g.closePath(); p.push(P(slab(g, 0.04, 0.01), c.metal, {}, { x: s * 0.68, ry: -Math.PI / 2 })); }
    for (let i = 0; i < 4; i++) p.push(P(cbox(1.5, 0.03, 0.1, 0.01), c.wood, { tex: TEX.wood }, { y: 0.45, z: -0.18 + i * 0.12 }));
    for (let i = 0; i < 3; i++) p.push(P(cbox(1.46, 0.09, 0.025, 0.01), c.wood, { tex: TEX.wood }, { y: 0.56 + i * 0.12, z: -0.24 - i * 0.03, rx: -0.2 }));
    return p;
  }, { seat: { y: 0.46, n: 2 }, rooms: ['outdoor', 'hall', 'greenhouse', 'shop'], interact: { kind: 'sit', label: 'Sit', at: [0, 0.05], face: 'out' } }),
  S('parasol_set', 'Café Parasol Set', 'outdoor', [2.0, 2.3, 2.0], 480, 2, { fabric: FABRIC.coral, wood: WOOD.light, metal: METAL.black }, (c, o = {}) => {
    if (o.lod) return [P(lathe([[1.0, 0], [0.5, 0.32], [0.01, 0.46]], 8), c.fabric, {}, { y: 1.85 }), P(new THREE.CylinderGeometry(0.03, 0.03, 1.85, 5), c.wood, {}, { y: 0.92 }), P(new THREE.CylinderGeometry(0.35, 0.35, 0.05, 8), c.wood, {}, { y: 0.73 })];
    const p = [P(new THREE.CylinderGeometry(0.35, 0.35, 0.04, 16), c.wood, { tex: TEX.wood }, { y: 0.73 }), P(lathe([[0.04, 0], [0.03, 0.4], [0.05, 0.7]], 8), c.metal, {}, {}), P(new THREE.CylinderGeometry(0.22, 0.22, 0.03, 12), c.metal, {}, { y: 0.015 }),
      P(new THREE.CylinderGeometry(0.02, 0.02, 1.6, 6), c.wood, {}, { y: 1.5 })];
    const shade = lathe([[1.0, 0], [0.95, 0.05], [0.5, 0.32], [0.05, 0.45], [0.01, 0.46]], 16); const pc = shade.attributes.position;
    const A = lin(c.fabric), B = lin(CREAM);
    p.push(P(shade, (x, y, z) => (Math.floor(((Math.atan2(z, x) + Math.PI) / (Math.PI * 2)) * 8 + 0.5) % 2 ? A : B), { tex: TEX.fabric }, { y: 1.85 }));
    for (const s of [-1, 1]) {
      const ch = [];
      for (const [x, z] of [[-0.17, -0.17], [0.17, -0.17], [-0.17, 0.17], [0.17, 0.17]]) ch.push(P(tube([[x * 1.15, 0, z * 1.15], [x, 0.44, z]], 0.016, 5), c.metal));
      ch.push(P(new THREE.CylinderGeometry(0.21, 0.21, 0.05, 12), c.wood, { tex: TEX.wood }, { y: 0.455 }), P(arcTube(0.19, 0.018, 8), c.metal, {}, { y: 0.66, z: -0.17 }));
      for (const g of ch) place(g, { x: s * 0.68, ry: -s * Math.PI / 2 });
      p.push(...ch);
    }
    return p;
  }, { surfaces: [{ y: 0.75, w: 0.5, d: 0.5 }], rooms: ['outdoor'], interact: { kind: 'sit', label: 'Sit', at: [0.68, 0], face: 'out' } }),
  S('planter', 'Flower Planter', 'outdoor', [0.7, 0.95, 0.7], 90, 1, { box: WOOD.honey }, (c) => {
    const p = [P(cbox(0.7, 0.5, 0.7, 0.03), c.box, { tex: TEX.planks }, { y: 0.25 }), P(cbox(0.76, 0.05, 0.76, 0.015), shadeHex(c.box, 0.9), {}, { y: 0.5 })];
    p.push(P(blob(0.34, 1, { seed: 8, amp: 0.12, sy: 0.75, flatBottom: 0.4 }), leafFn(FOLIAGE.hedge[0], FOLIAGE.hedge[1], FOLIAGE.hedge[2]), { tex: TEX.leaf }, { y: 0.66 }));
    const fl = [FLOWER.tulip[0], FLOWER.tulip[3], FLOWER.tulip[2], CREAM, FLOWER.hydrangea[0]];
    for (let i = 0; i < 7; i++) { const a = i * 0.9; p.push(P(bud(0.055), fl[i % 5], {}, { x: Math.sin(a) * 0.22, y: 0.82 + (i % 3) * 0.03, z: Math.cos(a) * 0.22 })); }
    return p;
  }, { rooms: ['outdoor', 'greenhouse'] }),
  S('potting_bench', 'Potting Bench', 'outdoor', [1.4, 1.2, 0.6], 260, 2, { wood: WOOD.light }, (c) => {
    const p = [...legs4(1.34, 0.54, 0.86, c.wood, 0.03, 0.05), P(cbox(1.4, 0.05, 0.6, 0.015), c.wood, { tex: TEX.planks }, { y: 0.86 }), P(cbox(1.3, 0.03, 0.5, 0.01), c.wood, { tex: TEX.planks }, { y: 0.25 }),
      P(cbox(1.4, 0.3, 0.03, 0.01), c.wood, { tex: TEX.planks }, { y: 1.04, z: -0.28 }), P(cbox(1.4, 0.03, 0.18, 0.01), c.wood, {}, { y: 1.18, z: -0.2 })];
    for (let i = 0; i < 4; i++) { const x = -0.48 + i * 0.32; p.push(...potPlant(0.09, 0.14).map((g) => place(g, { x, y: 0.885, z: 0.05 }))); p.push(P(blob(0.12, 1, { seed: i + 3, amp: 0.2 }), leafFn(), { tex: TEX.leaf }, { x, y: 1.1, z: 0.05 })); if (i % 2) p.push(P(bud(0.045), FLOWER.tulip[i], {}, { x: x + 0.04, y: 1.2, z: 0.1 })); }
    for (let i = 0; i < 3; i++) p.push(...potPlant(0.06, 0.1, FC.potLight).map((g) => place(g, { x: -0.4 + i * 0.4, y: 1.2, z: -0.2 })));
    return p;
  }, { surfaces: [{ y: 0.89, w: 1.3, d: 0.3 }], rooms: ['greenhouse', 'shop'], interact: { kind: 'inspect', label: 'Tend Plants', at: [0, 0.65], face: 'in' } }),
  // ------------------------------------------------ shop fixtures
  S('shop_counter', 'Shop Counter', 'shop', [1.8, 1.0, 0.7], 600, 1, { wood: WOOD.honey, front: FABRIC.sage, top: WOOD.walnut }, (c) => {
    const p = [P(cbox(1.8, 0.94, 0.62, 0.02), c.wood, { tex: TEX.wood }, { y: 0.47, z: -0.03 }), P(cbox(1.88, 0.06, 0.7, 0.02), c.top, { tex: TEX.wood }, { y: 0.97 })];
    for (let i = 0; i < 3; i++) p.push(P(cbox(0.5, 0.66, 0.02, 0.012), c.front, {}, { x: -0.58 + i * 0.58, y: 0.48, z: 0.29 }));
    p.push(P(bx(1.76, 0.08, 0.6), INK, {}, { y: 0.04, z: -0.04 }));
    return p;
  }, { surfaces: [{ y: 1.0, w: 1.7, d: 0.55 }], rooms: ['shop'], interact: { kind: 'counter', label: 'Counter', at: [0, 0.75], face: 'in' } }),
  S('cash_register', 'Cash Register', 'shop', [0.4, 0.32, 0.36], 160, 1, { body: FABRIC.coral, metal: METAL.brass }, (c) => [
    P(cbox(0.4, 0.1, 0.36, 0.02), c.body, {}, { y: 0.05 }), P(cbox(0.36, 0.12, 0.2, 0.02), c.body, {}, { y: 0.15, z: -0.06, rx: -0.3 }),
    ...Array.from({ length: 9 }, (_, i) => P(bx(0.035, 0.015, 0.03), CREAM, {}, { x: -0.06 + (i % 3) * 0.06, y: 0.21 - Math.floor(i / 3) * 0.016, z: -0.05 + Math.floor(i / 3) * 0.05, rx: -0.3 })),
    P(cbox(0.16, 0.08, 0.04, 0.01), c.metal, {}, { y: 0.27, z: -0.13 }), P(bx(0.12, 0.04, 0.01), FC.screenGlow, { emit: 0.6 }, { y: 0.27, z: -0.107 })],
  { placeOn: 'surface', rooms: ['shop'], interact: { kind: 'shop', label: 'Buy', at: [0, 0.75], face: 'in' } }),
  S('display_shelf', 'Display Shelves', 'shop', [1.2, 1.62, 0.5], 360, 1, { wood: WOOD.light }, (c) => {
    const p = [P(cbox(0.04, 1.6, 0.5, 0.01), c.wood, { tex: TEX.wood }, { x: -0.58, y: 0.8 }), P(cbox(0.04, 1.6, 0.5, 0.01), c.wood, { tex: TEX.wood }, { x: 0.58, y: 0.8 }), P(bx(1.12, 1.56, 0.02), shadeHex(c.wood, 0.9), {}, { y: 0.8, z: -0.24 })];
    const goods = [FABRIC.coral, FABRIC.mustard, FABRIC.teal, FABRIC.rose, FABRIC.sky, FABRIC.mint, CREAM, FABRIC.terracotta];
    for (let i = 0; i < 4; i++) {
      const y = 0.08 + i * 0.4, d = 0.46 - i * 0.04;
      p.push(P(cbox(1.14, 0.03, d, 0.008), c.wood, { tex: TEX.wood }, { y, z: 0.25 - d / 2 - 0.02 }));
      for (let k = 0; k < 6; k++) { const x = -0.46 + k * 0.185, col = goods[(i * 3 + k) % goods.length]; if ((i + k) % 3 === 0) p.push(P(new THREE.CylinderGeometry(0.055, 0.055, 0.2, 8), col, {}, { x, y: y + 0.115, z: 0.05 })); else p.push(P(cbox(0.15, 0.22, 0.12, 0.015), col, {}, { x, y: y + 0.125, z: 0.04 })); }
    }
    return p;
  }, { rooms: ['shop'], interact: { kind: 'shop', label: 'Browse', at: [0, 0.75], face: 'in' } }),
  S('clothes_rack', 'Clothes Rail', 'shop', [1.3, 1.62, 0.55], 280, 1, { metal: METAL.brass, wood: WOOD.walnut }, (c) => {
    const p = [];
    for (const s of [-1, 1]) { p.push(P(tube([[s * 0.62, 0, -0.22], [s * 0.62, 1.55, 0], [s * 0.62, 0, 0.22]], 0.018, 6, { cap: true }), c.metal)); }
    p.push(P(softCyl(0.016, 1.3, 6, 0.1).rotateZ(Math.PI / 2).translate(0.65, 0, 0), c.metal, {}, { y: 1.55 }));
    p.push(P(cbox(1.2, 0.04, 0.45, 0.012), c.wood, { tex: TEX.wood }, { y: 0.2 }));
    const cl = [CLOTH.rose, CLOTH.sky, CLOTH.butter, CLOTH.mint, CLOTH.lilac, CLOTH.coral, CLOTH.cream, CLOTH.denim];
    for (let i = 0; i < 8; i++) { const x = -0.5 + i * 0.143; p.push(P(cbox(0.06, 0.78 - (i % 3) * 0.12, 0.42, 0.025), cl[i], { tex: TEX.fabric }, { x, y: 1.5 - (0.78 - (i % 3) * 0.12) / 2 - 0.04 })); p.push(P(bx(0.012, 0.012, 0.36), c.metal, {}, { x, y: 1.47 })); p.push(P(bx(0.008, 0.08, 0.008), c.metal, {}, { x, y: 1.52 })); }
    for (let i = 0; i < 3; i++) p.push(P(cbox(0.3, 0.12, 0.26, 0.04), [CLOTH.brown, CLOTH.black, CLOTH.camel][i], {}, { x: -0.36 + i * 0.36, y: 0.28 }));
    return p;
  }, { rooms: ['shop'], interact: { kind: 'shop', label: 'Browse Clothes', at: [0, 0.75], face: 'in' } }),
  S('bakery_case', 'Pastry Case', 'shop', [1.2, 1.15, 0.7], 520, 1, { wood: WOOD.walnut, body: CREAM }, (c) => {
    const p = [P(cbox(1.2, 0.8, 0.66, 0.02), c.wood, { tex: TEX.wood }, { y: 0.4 }), P(cbox(1.22, 0.04, 0.68, 0.012), c.body, {}, { y: 0.82 }),
      P(bx(1.14, 0.3, 0.01), mixHex(GLASS.day, CREAM, 0.6), { emit: 0.15 }, { y: 0.98, z: 0.3, rx: -0.25 }), P(bx(1.14, 0.01, 0.42), mixHex(GLASS.day, CREAM, 0.6), { emit: 0.15 }, { y: 1.14, z: 0.02 }),
      P(bx(0.02, 0.32, 0.6), mixHex(GLASS.day, CREAM, 0.6), {}, { x: -0.57, y: 0.99 }), P(bx(0.02, 0.32, 0.6), mixHex(GLASS.day, CREAM, 0.6), {}, { x: 0.57, y: 0.99 }),
      P(bx(1.12, 0.02, 0.5), c.body, {}, { y: 0.99, z: -0.02 })];
    const cols = [FC.bread, FC.crust, FABRIC.rose, FABRIC.mustard, FC.bread, CREAM];
    for (let i = 0; i < 10; i++) { const x = -0.45 + (i % 5) * 0.225, y = Math.floor(i / 5) ? 0.86 : 1.02; p.push(P(sphere(0.07, 7), cols[i % 6], {}, { x, y, z: Math.floor(i / 5) ? 0.05 : -0.12, sy: 0.55 })); }
    for (let i = 0; i < 4; i++) p.push(P(new THREE.CylinderGeometry(0.06, 0.06, 0.05, 10).translate(0, 0.025, 0), [FABRIC.rose, CREAM, FABRIC.mint, FABRIC.mustard][i], {}, { x: -0.36 + i * 0.24, y: 1.0, z: 0.12 }));
    return p;
  }, { surfaces: [{ y: 1.15, w: 1.1, d: 0.4 }], rooms: ['shop'], interact: { kind: 'shop', label: 'Choose Pastries', at: [0, 0.75], face: 'in' } }),
  S('flower_stand', 'Flower Stand', 'shop', [1.24, 1.3, 0.62], 300, 1, { wood: WOOD.white }, (c) => {
    const p = [];
    for (let i = 0; i < 3; i++) { const y = 0.3 + i * 0.3, z = 0.18 - i * 0.18; p.push(P(cbox(1.2, 0.04, 0.24, 0.01), c.wood, { tex: TEX.planks }, { y, z })); p.push(P(bx(1.2, y, 0.03), shadeHex(c.wood, 0.92), {}, { y: y / 2, z: z - 0.12 })); }
    for (const s of [-1, 1]) p.push(P(cbox(0.04, 1.0, 0.6, 0.01), c.wood, {}, { x: s * 0.6, y: 0.5 }));
    const fl = [FLOWER.tulip[0], FLOWER.sunflower[0], FLOWER.tulip[3], FLOWER.hydrangea[0], FLOWER.lavender[0], CREAM, FLOWER.rose[1], FLOWER.tulip[1], FLOWER.hydrangea[1]];
    for (let i = 0; i < 3; i++) for (let k = 0; k < 3; k++) {
      const x = -0.38 + k * 0.38, y = 0.32 + i * 0.3, z = 0.18 - i * 0.18;
      p.push(P(lathe([[0.08, 0], [0.1, 0.18], [0.105, 0.2]], 8), METAL.silver, {}, { x, y, z }));
      p.push(P(bud(0.13), leafFn(), { tex: TEX.leaf }, { x, y: y + 0.24, z, sy: 0.6 }));
      for (let f = 0; f < 4; f++) { const a = f * 1.6 + k; p.push(P(bud(0.05), fl[(i * 3 + k) % 9], {}, { x: x + Math.sin(a) * 0.06, y: y + 0.3 + (f % 2) * 0.03, z: z + Math.cos(a) * 0.06 })); }
    }
    return p;
  }, { rooms: ['shop'], interact: { kind: 'shop', label: 'Choose Flowers', at: [0, 0.8], face: 'in' } }),
  S('produce_stand', 'Produce Stand', 'shop', [1.2, 0.98, 0.82], 280, 1, { wood: WOOD.honey }, (c) => {
    const p = [...legs4(1.1, 0.72, 0.6, c.wood, 0.03, 0.05)];
    const prod = [FABRIC.coral, FOLIAGE.apple[0], FABRIC.mustard, FLOWER.tulip[1], FABRIC.terracotta, FOLIAGE.lemon[1]];
    for (let i = 0; i < 3; i++) {
      const x = -0.4 + i * 0.4;
      p.push(P(cbox(0.38, 0.14, 0.72, 0.01), c.wood, { tex: TEX.planks }, { x, y: 0.72, rx: 0.25 }));
      p.push(P(blob(0.18, 1, { seed: i, amp: 0.1, sx: 0.95, sy: 0.4, sz: 1.8 }), prod[i * 2], {}, { x, y: 0.82, z: 0.0, rx: 0.25 }));
      for (let k = 0; k < 4; k++) p.push(P(bud(0.06), prod[i * 2 + (k % 2)], {}, { x: x - 0.08 + (k % 2) * 0.16, y: 0.86 + Math.floor(k / 2) * 0.05 - 0.04, z: -0.15 + Math.floor(k / 2) * 0.3 }));
    }
    p.push(P(cbox(1.2, 0.08, 0.04, 0.012), c.wood, {}, { y: 0.55, z: 0.38 }));
    return p;
  }, { rooms: ['shop'], interact: { kind: 'shop', label: 'Choose Produce', at: [0, 0.85], face: 'in' } }),
  S('fridge_case', 'Drinks Fridge', 'shop', [1.2, 1.95, 0.72], 900, 1, { body: CREAM, trim: FABRIC.sky }, (c) => {
    const p = [P(cbox(1.2, 1.95, 0.7, 0.03), c.body, {}, { y: 0.975 }), P(cbox(1.2, 0.2, 0.04, 0.012), c.trim, { emit: 0.5 }, { y: 1.83, z: 0.35 })];
    for (const s of [-1, 1]) p.push(P(bx(0.54, 1.5, 0.01), mixHex(GLASS.day, CREAM, 0.5), { emit: 0.35 }, { x: s * 0.28, y: 0.95, z: 0.356 }));
    const cols = [FABRIC.coral, FABRIC.mint, FABRIC.mustard, FABRIC.sky, FABRIC.rose];
    for (let r = 0; r < 4; r++) { p.push(P(bx(1.1, 0.02, 0.6), shadeHex(c.body, 0.9), {}, { y: 0.3 + r * 0.38 })); for (let k = 0; k < 7; k++) p.push(P(new THREE.CylinderGeometry(0.035, 0.04, 0.24, 6), cols[(r + k) % 5], { emit: 0.15 }, { x: -0.45 + k * 0.15, y: 0.43 + r * 0.38, z: 0.18 })); }
    return p;
  }, { light: { color: LAMP.cool, range: 2.2, y: 1.0 }, rooms: ['shop'], interact: { kind: 'shop', label: 'Get a Drink', at: [0, 0.8], face: 'in' } }),
  S('salon_chair', 'Salon Chair', 'shop', [0.66, 1.05, 0.7], 540, 3, { fabric: FABRIC.rose, metal: METAL.silver }, (c) => [
    P(softCyl(0.28, 0.04, 16, 0.4), c.metal, {}, {}), P(softCyl(0.05, 0.36, 8, 0.2), c.metal, {}, { y: 0.03 }), cushion(0.56, 0.14, 0.54, c.fabric, { y: 0.46 }),
    P(rbox(0.54, 0.56, 0.12, 0.06, 1), c.fabric, { tex: TEX.fabric }, { y: 0.82, z: -0.24, rx: -0.1 }), cushion(0.26, 0.1, 0.1, c.fabric, { y: 1.06, z: -0.28 }),
    ...[-1, 1].map((s) => P(rbox(0.08, 0.06, 0.48, 0.03, 1), c.metal, {}, { x: s * 0.3, y: 0.66, z: 0.0 })), P(cbox(0.3, 0.03, 0.1, 0.01), c.metal, {}, { y: 0.2, z: 0.3 })],
  { seat: { y: 0.54, n: 1 }, rooms: ['shop'], interact: { kind: 'sit', label: 'Sit', at: [0, 0], face: 'out' } }),
  S('menu_board', 'Menu Board', 'shop', [0.62, 1.02, 0.5], 80, 1, { wood: WOOD.walnut }, (c) => {
    const p = [];
    for (const s of [-1, 1]) { p.push(P(cbox(0.62, 0.98, 0.03, 0.012), c.wood, { tex: TEX.wood }, { y: 0.49, z: s * 0.18, rx: -s * 0.18 })); p.push(P(bx(0.52, 0.82, 0.01), FC.chalk, {}, { y: 0.5, z: s * 0.198, rx: -s * 0.18 })); }
    for (let i = 0; i < 4; i++) p.push(P(bx(0.3 - (i % 2) * 0.08, 0.025, 0.005), i ? CREAM : FABRIC.mustard, {}, { x: -0.04, y: 0.78 - i * 0.12, z: 0.21 - i * 0.0215, rx: -0.18 }));
    return p;
  }, { rooms: ['shop', 'outdoor'], interact: { kind: 'inspect', label: 'Read Menu', at: [0, 0.6], face: 'in' } }),
];
function archShape(R, h) { const s = new THREE.Shape(); s.moveTo(-R, 0); s.lineTo(R, 0); s.lineTo(R, h - R * 0.5); s.absarc(0, h - R * 0.5, R, 0, Math.PI, false); s.lineTo(-R, 0); return s; }

export const BY_ID = Object.fromEntries(FURNITURE.map((f) => [f.id, f]));
export const PAINTINGS = FURNITURE.filter((f) => f.category === 'painting').map((f) => f.id);

// the colours a piece gets: its defaults, then a material (wood finish), then explicit colour choices
export function resolveColors(def, colors = {}, material = null) {
  const c = { ...def.defaults };
  if (material && c.wood !== undefined && WOOD[material]) c.wood = WOOD[material];
  for (const [k, v] of Object.entries(colors || {})) if (k in c && v) c[k] = v;
  return c;
}
// the geometry of a piece (merged, cached by id + colours). lod 1: the same piece (furniture is only drawn near)
const cache = new Map();
export function furnitureGeometry(id, { colors = null, material = null, lod = 0 } = {}) {
  const def = BY_ID[id]; if (!def) throw new Error('unknown furniture ' + id);
  const c = resolveColors(def, colors, material), key = id + '|' + JSON.stringify(c);
  let g = cache.get(key);
  const k2 = key + (lod ? '|lod' : '');
  g = cache.get(k2);
  if (!g) { g = merge(def.build(c, { lod })); g.userData = { id, tris: tris(g) }; cache.set(k2, g); }
  return g;
}
export function clearFurnitureCache() { for (const g of cache.values()) g.dispose(); cache.clear(); }

// ---------------------------------------------------------------- showcase: every piece on a grid, by category
export function showcase(scene, ctx = {}) {
  const q = ctx.q || new URLSearchParams(), only = q.get('cat');
  const list = FURNITURE.filter((f) => !only || f.category === only);
  const cols = +(q.get('cols') || 10), gap = 2.6, mat = mlMat(), parts = [];
  let maxT = 0, worst = '';
  const floorParts = [], wallParts = [];
  list.forEach((f, i) => {
    const cx = (i % cols - (cols - 1) / 2) * gap, cz = Math.floor(i / cols) * gap - 6;
    const g = furnitureGeometry(f.id).clone(), t = tris(g); if (t > maxT) { maxT = t; worst = f.id; }
    let y = 0;
    if (f.placeOn === 'wall') { y = f.mountY ?? 1.2; wallParts.push(P(bx(2.2, 2.8, 0.1), WALL.cream, { tex: TEX.plaster }, { x: cx, y: 1.4, z: cz - 0.06 })); }
    if (f.placeOn === 'ceiling') { y = 2.6; wallParts.push(P(bx(1.0, 0.08, 1.0), WALL.cream, {}, { x: cx, y: 2.64, z: cz })); }
    if (f.placeOn === 'surface') { y = 0.6; floorParts.push(P(cbox(0.8, 0.6, 0.6, 0.02), WOOD.light, { tex: TEX.wood }, { x: cx, y: 0.3, z: cz })); }
    floorParts.push(P(bx(2.3, 0.04, 2.3), FLOOR.ash, { tex: TEX.planks }, { x: cx, y: -0.015, z: cz }));
    parts.push(place(g, { x: cx, y, z: cz }));
  });
  const m = new THREE.Mesh(merge([...parts, ...floorParts, ...wallParts]), mat); m.castShadow = m.receiveShadow = true; scene.add(m);
  const total = list.reduce((a, f) => a + tris(furnitureGeometry(f.id)), 0);
  if (typeof window !== 'undefined') window.__mlTest = { pieces: list.length, maxTris: maxT, worst, list: list.map((f) => [f.id, tris(furnitureGeometry(f.id))]) };
  return { info: `furniture: ${list.length} pieces, ${total} tris total, largest ${worst} ${maxT} tris` };
}
