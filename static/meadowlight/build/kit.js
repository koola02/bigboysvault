// MEADOWLIGHT — the building kit (Tutorial Part 5.1). Every building in the game is assembled from these components:
// wall runs with openings, roofs (gable, hip, mansard, flat with parapet, shed, conical turret, rounded thatch, hip with
// a kicked eave), windows (sash, casement, arched, round, shop, lattice), doors (panel, glazed, plank, double, shop),
// trims (cornice, band course, quoins, plinth), balconies, railings, stairs (straight and L), chimneys, columns, porches,
// wall lanterns, awnings, signs and shopfronts.
//
// Conventions
//   * Units are metres. A component is built in its own small frame and returns FINISHED parts (core/geom.js finish()),
//     so a whole building merges into one geometry. Parts carry colour, the detail-atlas cell (aTex) and night glow (aEmit).
//   * Wall-mounted components (windows, doors, lanterns, signs) use the WALL FRAME: x along the wall (to the right when
//     seen from outside), y up from the bottom of the opening, z out of the wall; the origin is the middle of the wall's
//     thickness. The building turns the frame onto the wall with `onWall()`.
//   * Scale for anime characters about 1.6 m tall: doors 1.0 x 2.1 m, ceilings 2.7-2.8 m, stair rise 0.18 / tread 0.28,
//     counters 0.9 m, chair seats 0.45 m.
//   * Nothing is coplanar: trims sit at least 2 mm proud of the surface they decorate.
//   * Geometry code never touches the DOM (it runs in node for tests). Only signTexture() draws on a canvas.
import * as THREE from 'three';
import { softCyl, lathe, sphere, slab, boxUV, finish, place, tube } from '../core/geom.js';
import { TEX, toonRamp } from '../core/materials.js';
import { hexToLin, mixHex, shadeHex, CREAM, INK, WALL, ROOF, TRIM, DOOR, GLASS, LAMP, METAL, WOOD, FLOWER, FOLIAGE, ROAD } from '../core/palette.js';
import { rng } from '../core/noise.js';

export const DIM = { doorW: 1.0, doorH: 2.1, ext: 0.24, int: 0.12, rise: 0.18, tread: 0.28, slab: 0.2, base: 0.18, lining: 0.02 };

// colours the kit derives from the palette (no ad-hoc colours: each is a mix or shade of palette entries)
export const KC = {
  plinth: shadeHex(WALL.stone, 0.88),
  ceiling: mixHex(CREAM, WALL.cream, 0.5),
  soffit: mixHex(CREAM, TRIM.cream, 0.6),
  glassTop: mixHex(GLASS.day, CREAM, 0.32),
  glassLow: shadeHex(GLASS.day, 0.8),
  lampGlass: mixHex(LAMP.warm, CREAM, 0.35),
  ironwork: METAL.black,
  timber: shadeHex(WOOD.walnut, 0.92),
  stairTread: WOOD.honey,
  mortarStone: shadeHex(WALL.stone, 0.95),
  leafBox: FOLIAGE.bush[0],
  leafBoxLight: FOLIAGE.bush[1],
  rubber: shadeHex(METAL.black, 1.1),
};

// ---------------------------------------------------------------- base shapes
// A chamfered box: 44 triangles, the edges cut at 45 degrees so they catch a thin line of light (the soft-bevel look
// at a fraction of the cost of a rounded box). Centred on the origin, with normals and metre UVs.
export function cbox(w, h, d, b = 0.02) {
  b = Math.max(0.0015, Math.min(b, w * 0.45, h * 0.45, d * 0.45));
  const X = w / 2, Y = h / 2, Z = d / 2, x = X - b, y = Y - b, z = Z - b;
  const pt = (sx, sy, sz, f) => (f === 0 ? [sx * X, sy * y, sz * z] : f === 1 ? [sx * x, sy * Y, sz * z] : [sx * x, sy * y, sz * Z]);
  const pos = [], nor = [];
  const tri = (a, bb, c, n) => {
    const ux = bb[0] - a[0], uy = bb[1] - a[1], uz = bb[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    const cx = uy * vz - uz * vy, cy = uz * vx - ux * vz, cz = ux * vy - uy * vx;
    if (cx * n[0] + cy * n[1] + cz * n[2] < 0) { const t = bb; bb = c; c = t; }
    const l = Math.hypot(n[0], n[1], n[2]);
    pos.push(...a, ...bb, ...c); for (let i = 0; i < 3; i++) nor.push(n[0] / l, n[1] / l, n[2] / l);
  };
  const quad = (a, bb, c, d2, n) => { tri(a, bb, c, n); tri(a, c, d2, n); };
  for (const s of [-1, 1]) {
    quad(pt(s, -1, -1, 0), pt(s, 1, -1, 0), pt(s, 1, 1, 0), pt(s, -1, 1, 0), [s, 0, 0]);
    quad(pt(-1, s, -1, 1), pt(1, s, -1, 1), pt(1, s, 1, 1), pt(-1, s, 1, 1), [0, s, 0]);
    quad(pt(-1, -1, s, 2), pt(1, -1, s, 2), pt(1, 1, s, 2), pt(-1, 1, s, 2), [0, 0, s]);
  }
  for (const a of [-1, 1]) for (const c of [-1, 1]) {
    quad(pt(a, c, -1, 0), pt(a, c, 1, 0), pt(a, c, 1, 1), pt(a, c, -1, 1), [a, c, 0]);
    quad(pt(a, -1, c, 0), pt(a, 1, c, 0), pt(a, 1, c, 2), pt(a, -1, c, 2), [a, 0, c]);
    quad(pt(-1, a, c, 1), pt(1, a, c, 1), pt(1, a, c, 2), pt(-1, a, c, 2), [0, a, c]);
  }
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (const sz of [-1, 1]) tri(pt(sx, sy, sz, 0), pt(sx, sy, sz, 1), pt(sx, sy, sz, 2), [sx, sy, sz]);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  return boxUV(g, 1);
}
// a plain box (12 triangles) for wall bodies, linings and slabs: flat surfaces that meet other pieces seamlessly
export function bx(w, h, d) { const g = new THREE.BoxGeometry(w, h, d).toNonIndexed(); return boxUV(g, 1); }

// finish a part and place it. o.wuv: place first, then map the detail texture in the building's frame, so neighbouring
// wall pieces continue the same plaster/brick pattern without seams.
export function P(g, color, o = {}, tr = null) {
  if (o.wuv) { if (tr) place(g, tr); boxUV(g, 1); return finish(g, color, o); }
  const f = finish(g, color, o); return tr ? place(f, tr) : f;
}
// move a list of parts from a wall frame onto a wall: rotation ry about y, then translation
export function onWall(parts, { x = 0, y = 0, z = 0, ry = 0 }) { for (const g of parts) place(g, { x, y, z, ry }); return parts; }
const lin = hexToLin;
const vgrad = (lo, hi, y0, y1) => { const a = lin(lo), b = lin(hi); return (x, y) => { const t = Math.max(0, Math.min(1, (y - y0) / (y1 - y0))); return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }; };

// ---------------------------------------------------------------- walls
// cut a wall of length len and height h by rectangular openings [{s0, s1, y0, y1}] -> solid rectangles [s0, s1, y0, y1]
export function wallRects(len, h, openings = []) {
  const ops = openings.map((o) => ({ s0: Math.max(0, o.s0), s1: Math.min(len, o.s1), y0: Math.max(0, o.y0), y1: Math.min(h, o.y1) }))
    .filter((o) => o.s1 - o.s0 > 0.01).sort((a, b) => a.s0 - b.s0);
  const cuts = [...new Set([0, len, ...ops.flatMap((o) => [o.s0, o.s1])])].sort((a, b) => a - b), out = [];
  for (let i = 0; i < cuts.length - 1; i++) {
    const s0 = cuts[i], s1 = cuts[i + 1]; if (s1 - s0 < 1e-4) continue; const m = (s0 + s1) / 2;
    const inside = ops.filter((o) => m > o.s0 && m < o.s1).sort((a, b) => a.y0 - b.y0);
    let y = 0; for (const o of inside) { if (o.y0 - y > 0.005) out.push([s0, s1, y, o.y0]); y = Math.max(y, o.y1); }
    if (h - y > 0.005) out.push([s0, s1, y, h]);
  }
  // join neighbouring rectangles that have the same height band (fewer pieces)
  const res = [];
  for (const r of out) { const p = res.find((q) => Math.abs(q[1] - r[0]) < 1e-4 && Math.abs(q[2] - r[2]) < 1e-4 && Math.abs(q[3] - r[3]) < 1e-4); if (p) p[1] = r[1]; else res.push(r.slice()); }
  return res;
}
// a straight wall run along an axis: axis 'x' runs along x at z = c (from a0 to a1); axis 'z' runs along z at x = c.
// Returns { parts, boxes } — boxes are collision boxes in the same frame.
export function wallRun({ axis, c, a0, a1, y0 = 0, h, t, openings = [], color, tex = -1, ao = null, collide = true }) {
  const parts = [], boxes = [], len = a1 - a0;
  for (const [s0, s1, r0, r1] of wallRects(len, h, openings)) {
    const m = a0 + (s0 + s1) / 2, ym = y0 + (r0 + r1) / 2, L = s1 - s0, H = r1 - r0;
    const g = axis === 'x' ? bx(L, H, t) : bx(t, H, L);
    parts.push(P(g, color, { tex, wuv: true, ao }, axis === 'x' ? { x: m, y: ym, z: c } : { x: c, y: ym, z: m }));
    if (collide) boxes.push(axis === 'x' ? { x0: a0 + s0, x1: a0 + s1, z0: c - t / 2, z1: c + t / 2, y0: y0 + r0, y1: y0 + r1 } : { x0: c - t / 2, x1: c + t / 2, z0: a0 + s0, z1: a0 + s1, y0: y0 + r0, y1: y0 + r1 });
  }
  return { parts, boxes };
}

// ---------------------------------------------------------------- windows (wall frame; origin = middle of the wall at
// the bottom of the opening). style: sash | casement | arched | round | shop | lattice | slim. Returns finished parts.
// The opening the wall must leave is w x h (round: w x w). o: { t (wall thickness), colors: { frame, sill, shutter,
// box, wall, inner }, shutters, flowerBox, lod, seed, wallTex }
export function windowUnit(style, w, h, o = {}) {
  const t = o.t ?? DIM.ext, C = o.colors || {}, lod = o.lod || 0, r = rng(o.seed || 7);
  const fr = C.frame || TRIM.white, sillC = C.sill || C.frame || TRIM.white, parts = [];
  const fz = t / 2 - 0.07;                                  // the frame sits 7 cm back from the outer face
  const glass = (gw, gh, x = 0, y = 0, z = fz) => parts.push(P(bx(gw, gh, 0.02), vgrad(KC.glassLow, KC.glassTop, -gh / 2, gh / 2), { emit: 1 }, { x, y: y + gh / 2, z }));
  const bar = (bw, bh, x, y, z = fz + 0.005, d = 0.07) => parts.push(P(bx(bw, bh, d), fr, {}, { x, y, z }));
  if (style === 'round') h = w;
  const archR = style === 'arched' ? w / 2 : 0, rectH = h - archR;
  if (lod) {
    // LOD1 (far): the wall has no hole; the window is painted on in front of it — a frame-coloured quad, the glass
    // quad 1.5 cm in front, the sill, the shutters. Same outline and colours as LOD0, about 20 triangles.
    const zf = t / 2 + 0.015, zg = t / 2 + 0.03, quad = (qw, qh, c, x, y, z, e = 0) => parts.push(P(new THREE.PlaneGeometry(qw, qh), c, { emit: e }, { x, y, z }));
    const disc = (R, c, y, z, e = 0, half = false) => parts.push(P(new THREE.CircleGeometry(R, 10, 0, half ? Math.PI : Math.PI * 2), c, { emit: e }, { y, z }));
    if (style === 'round') { disc(w / 2 + 0.05, fr, w / 2, zf); disc(w / 2 - 0.05, KC.glassLow, w / 2, zg, 1); return parts; }
    quad(w + 0.06, rectH + 0.04, fr, 0, rectH / 2, zf); quad(w - 0.1, rectH - 0.1, KC.glassLow, 0, rectH / 2, zg, 1);
    if (archR) { disc(archR + 0.03, fr, rectH, zf, 0, true); disc(archR - 0.05, KC.glassLow, rectH, zg, 1, true); }
    parts.push(P(bx(w + 0.14, 0.06, 0.14), sillC, {}, { y: -0.03, z: t / 2 + 0.06 }));
    if (o.shutters && style !== 'shop') for (const s of [-1, 1]) quad(Math.min(0.62, w * 0.5), rectH, C.shutter || DOOR.green, s * (w / 2 + Math.min(0.62, w * 0.5) / 2 + 0.07), rectH / 2, zf);
    if (o.flowerBox && style !== 'shop') parts.push(P(bx(w + 0.06, 0.32, 0.22), KC.leafBox, {}, { y: -0.12, z: t / 2 + 0.14 }));
    return parts;
  }
  const fw = 0.07;                                           // frame bar width
  if (style === 'round') {
    const R = w / 2, cy = R;
    parts.push(P(new THREE.CircleGeometry(R - 0.03, 20), vgrad(KC.glassLow, KC.glassTop, -R, R), { emit: 1 }, { y: cy, z: fz }));
    parts.push(P(new THREE.TorusGeometry(R - 0.03, 0.045, 5, 20), fr, {}, { y: cy, z: fz + 0.01 }));
    parts.push(P(new THREE.TorusGeometry(R + 0.06, 0.05, 5, 20), C.sill || fr, {}, { y: cy, z: t / 2 + 0.01 }));
    bar(0.04, w - 0.08, 0, cy); bar(w - 0.08, 0.04, 0, cy);
    parts.push(...spandrel('round', w, w, t, C.wall || WALL.cream, C.inner || CREAM, o.wallTex ?? -1, 0));
    return parts;
  }
  // the rectangle part of the frame
  glass(w - 0.06, rectH - 0.03, 0, 0.02);
  bar(fw, rectH, -w / 2 + fw / 2, rectH / 2); bar(fw, rectH, w / 2 - fw / 2, rectH / 2);
  bar(w, fw, 0, fw / 2 - 0.01);
  if (!archR) bar(w, fw, 0, rectH - fw / 2);
  if (style === 'sash') {
    bar(w - 0.1, 0.06, 0, rectH * 0.5); bar(0.035, rectH * 0.45, 0, rectH * 0.75); bar(w - 0.1, 0.03, 0, rectH * 0.75, fz + 0.012, 0.04);
    bar(0.035, rectH * 0.45, 0, rectH * 0.25);
  } else if (style === 'casement') {
    bar(0.06, rectH - 0.1, 0, rectH / 2); bar(w - 0.1, 0.05, 0, rectH * 0.72);
  } else if (style === 'lattice') {                         // shoji-like lattice (traditional house)
    for (let i = 1; i < 4; i++) bar(0.03, rectH - 0.1, -w / 2 + (w * i) / 4, rectH / 2, fz + 0.012, 0.035);
    for (let i = 1; i < 5; i++) bar(w - 0.1, 0.03, 0, (rectH * i) / 5, fz + 0.012, 0.035);
  } else if (style === 'shop') {
    bar(w - 0.1, 0.08, 0, rectH * 0.8); if (w > 1.8) bar(0.07, rectH - 0.1, 0, rectH / 2);
  } else if (style === 'slim') {
    bar(0.05, rectH - 0.1, 0, rectH / 2);
  }
  if (archR) {
    parts.push(P(new THREE.CircleGeometry(archR - 0.04, 10, 0, Math.PI), vgrad(KC.glassLow, KC.glassTop, 0, archR), { emit: 1 }, { y: rectH, z: fz }));
    parts.push(P(arcTube(archR - fw / 2, 0.04, 9), fr, {}, { y: rectH, z: fz + 0.01 }));
    bar(w - 0.1, 0.05, 0, rectH);
    for (const a of [Math.PI / 4, Math.PI / 2, (3 * Math.PI) / 4]) parts.push(P(bx(0.03, archR - 0.06, 0.035), fr, {}, { x: Math.cos(a) * (archR - 0.06) / 2, y: rectH + Math.sin(a) * (archR - 0.06) / 2, z: fz + 0.012, rz: a - Math.PI / 2 }));
    parts.push(...spandrel('arched', w, h, t, C.wall || WALL.cream, C.inner || CREAM, o.wallTex ?? -1, 0));
    // arch moulding and keystone, proud of the wall
    parts.push(P(arcTube(archR + 0.07, 0.05, 10, 0.5), C.sill || fr, {}, { y: rectH, z: t / 2 + 0.015 }));
    parts.push(P(cbox(0.16, 0.2, 0.08, 0.02), C.sill || fr, {}, { y: h + 0.05, z: t / 2 + 0.03 }));
  } else if (style !== 'shop') {
    parts.push(P(bx(w + 0.22, 0.1, 0.07), C.head || fr, {}, { y: h + 0.07, z: t / 2 + 0.03 }));                   // head trim
  }
  parts.push(P(cbox(w + 0.16, 0.06, 0.17, 0.02), sillC, {}, { y: -0.03, z: t / 2 + 0.03 }));                    // outer sill
  parts.push(P(bx(w + 0.06, 0.04, 0.12), C.innerSill || WOOD.white, {}, { y: -0.02, z: -t / 2 - 0.03 }));        // window board inside
  if (o.shutters && style !== 'shop') {
    const sw = Math.min(0.62, w * 0.5), sh = rectH - 0.02;
    for (const s of [-1, 1]) {
      const sx = s * (w / 2 + sw / 2 + 0.07), sc = C.shutter || DOOR.green;
      parts.push(P(bx(sw, sh, 0.04), sc, {}, { x: sx, y: sh / 2, z: t / 2 + 0.025 }));
      // louvre panels: two recessed fields with a rail between, in the shutter's shade colour
      for (const [fy, fh] of [[sh * 0.28, sh * 0.42], [sh * 0.74, sh * 0.38]]) parts.push(P(bx(sw - 0.12, fh, 0.012), shadeHex(sc, 0.86), { tex: TEX.planks }, { x: sx, y: fy, z: t / 2 + 0.047 }));
    }
  }
  if (o.flowerBox && style !== 'shop') parts.push(...flowerBox(w + 0.06, { z: t / 2 + 0.16, y: -0.16, color: C.box || C.shutter || WOOD.oak, seed: o.seed || 3 }));
  return parts;
}
// the wall infill that turns a rectangular opening into an arch or a circle (outer face wall colour, inner face inner colour)
function spandrel(style, w, h, t, wallC, innerC, wallTex, lod) {
  const R = w / 2, out = [];
  const side = (x, y, z, nx, ny, nz) => (nz > 0.5 ? lin(wallC) : nz < -0.5 ? lin(innerC) : lin(shadeHex(wallC, 0.97)));
  if (style === 'arched') {
    const s = new THREE.Shape(); s.moveTo(-R, 0); s.lineTo(-R, R + 0.002); s.lineTo(R, R + 0.002); s.lineTo(R, 0);
    s.absarc(0, 0, R - 0.001, 0, Math.PI, false); s.closePath();
    const g = new THREE.ExtrudeGeometry(s, { depth: t - 0.004, bevelEnabled: false, curveSegments: 7 }); g.translate(0, 0, -(t - 0.004) / 2);
    out.push(P(boxUV(g, 1), side, { tex: wallTex }, { y: h - R }));
  } else {
    const s = new THREE.Shape(); s.moveTo(-R, -R); s.lineTo(R, -R); s.lineTo(R, R); s.lineTo(-R, R); s.closePath();
    const hole = new THREE.Path(); hole.absarc(0, 0, R - 0.002, 0, Math.PI * 2, true); s.holes.push(hole);
    const g = new THREE.ExtrudeGeometry(s, { depth: t - 0.004, bevelEnabled: false, curveSegments: 8 }); g.translate(0, 0, -(t - 0.004) / 2);
    out.push(P(boxUV(g, 1), side, { tex: wallTex }, { y: R }));
  }
  return out;
}
export function semiShape(R, seg = 12) { const s = new THREE.Shape(); s.moveTo(R, 0); s.absarc(0, 0, R, 0, Math.PI, false); s.lineTo(R, 0); return s; }
export function circleShape(R) { const s = new THREE.Shape(); s.absarc(0, 0, R, 0, Math.PI * 2, false); return s; }
// a soft half-ring (arch moulding): tube along a semicircle of radius R in the x-y plane
export function arcTube(R, r, n = 12, flat = 1, a0 = 0, a1 = Math.PI) {
  const pts = []; for (let i = 0; i <= n; i++) { const a = a0 + ((a1 - a0) * i) / n; pts.push([Math.cos(a) * R, Math.sin(a) * R, 0]); }
  return tube(pts, r, 6, { cap: true, flat });
}

// a small round bud (flower heads, fruit): a 20-triangle icosahedron with smooth normals — reads as round at this size
export function bud(r) {
  const g = new THREE.IcosahedronGeometry(r, 0), p = g.attributes.position, n = g.attributes.normal;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), l = Math.hypot(x, y, z) || 1; n.setXYZ(i, x / l, y / l, z / l); }
  return boxUV(g, 1);
}
// a planter box under a window with a full, rounded mass of leaves and flowers (no single countable leaves)
export function flowerBox(w, { x = 0, y = 0, z = 0, color = WOOD.oak, seed = 3, lod = 0 } = {}) {
  const r = rng(seed), out = [];
  out.push(P(cbox(w, 0.2, 0.22, 0.025), color, { tex: TEX.planks }, { x, y, z }));
  if (lod) return out;
  const fl = [FLOWER.tulip[0], FLOWER.tulip[3], FLOWER.tulip[2], FLOWER.wild[2], FLOWER.tulip[5], FLOWER.rose[1]];
  out.push(P(place(sphere(1, 7), { sx: w * 0.5, sy: 0.12, sz: 0.13 }), (X, Y, Z, nx, ny) => lin(ny > 0.3 ? KC.leafBoxLight : KC.leafBox), { tex: TEX.leaf }, { x, y: y + 0.14, z }));
  const n = Math.max(3, Math.round(w / 0.32)), c1 = fl[Math.floor(r() * fl.length)], c2 = fl[Math.floor(r() * fl.length)];
  for (let i = 0; i < n; i++) {
    const fx = x - w / 2 + 0.1 + ((w - 0.2) * (i + 0.5)) / n + (r() - 0.5) * 0.04, c = i % 2 ? c1 : c2;
    out.push(P(bud(0.07), c, {}, { x: fx, y: y + 0.23 + r() * 0.04, z: z + (r() - 0.5) * 0.06, sy: 0.7 }));
  }
  return out;
}

// ---------------------------------------------------------------- doors
// A door unit: the static frame (merged into the building) + the leaf (a separate geometry with its hinge at the origin,
// leaf extending to +x, front face +z). style: panel | glazed | plank | shop | double (two leaves).
// Returns { frame: [parts], leaves: [{ geo, hingeX, width, dir }] } — hingeX in the wall frame, dir +1 = hinge on the left.
export function doorUnit(style, w = DIM.doorW, h = DIM.doorH, o = {}) {
  const t = o.t ?? DIM.ext, C = o.colors || {}, lod = o.lod || 0, frame = [], leaves = [];
  const fc = C.frame || TRIM.white, dc = C.door || DOOR.wood;
  // casing (both faces) and threshold
  for (const side of [1, -1]) {
    const z = side * (t / 2 + 0.025), cc = side > 0 ? fc : C.innerFrame || WOOD.white;
    frame.push(P(cbox(0.1, h + 0.1, 0.05, 0.015), cc, {}, { x: -w / 2 - 0.05, y: (h + 0.1) / 2, z }));
    frame.push(P(cbox(0.1, h + 0.1, 0.05, 0.015), cc, {}, { x: w / 2 + 0.05, y: (h + 0.1) / 2, z }));
    frame.push(P(cbox(w + 0.3, 0.12, 0.06, 0.02), cc, {}, { x: 0, y: h + 0.06, z }));
  }
  frame.push(P(cbox(w + 0.04, 0.04, t + 0.04, 0.01), C.threshold || KC.plinth, { tex: TEX.stone }, { y: -0.02 }));
  // the reveal linings inside the opening
  for (const s of [-1, 1]) frame.push(P(bx(0.02, h, t - 0.01), WOOD.white, {}, { x: s * (w / 2 - 0.01), y: h / 2 }));
  frame.push(P(bx(w, 0.02, t - 0.01), WOOD.white, {}, { y: h - 0.01 }));
  if (o.transom && !lod) {                                  // a fanlight above the door (the wall opening is h + 0.12 + w/2 tall)
    const R = w / 2;
    frame.push(P(new THREE.CircleGeometry(R - 0.03, 12, 0, Math.PI), vgrad(KC.glassLow, KC.glassTop, 0, R), { emit: 1 }, { y: h + 0.12, z: t / 2 - 0.06 }));
    frame.push(P(arcTube(R - 0.03, 0.035, 10), fc, {}, { y: h + 0.12, z: t / 2 - 0.05 }));
    frame.push(P(arcTube(R + 0.08, 0.05, 10, 0.5), fc, {}, { y: h + 0.12, z: t / 2 + 0.015 }));
    for (const a of [Math.PI / 4, Math.PI / 2, (3 * Math.PI) / 4]) frame.push(P(bx(0.025, R - 0.05, 0.03), fc, {}, { x: (Math.cos(a) * (R - 0.03)) / 2, y: h + 0.12 + (Math.sin(a) * (R - 0.03)) / 2, z: t / 2 - 0.05, rz: a - Math.PI / 2 }));
    frame.push(...spandrel('arched', w, R, t, C.wall || WALL.cream, C.inner || CREAM, o.wallTex ?? -1, 0).map((g) => place(g, { y: h + 0.12 })));
    frame.push(P(bx(w, 0.12, t - 0.01), C.wall || WALL.cream, { tex: o.wallTex ?? -1 }, { y: h + 0.06 }));
  }
  if (lod) {                                                // LOD1: the door painted on the closed wall (frame + leaf quads)
    const zf = t / 2 + 0.015, zl = t / 2 + 0.03;
    const quad = (qw, qh, c, x, y, z) => frame.push(P(new THREE.PlaneGeometry(qw, qh), c, {}, { x, y, z }));
    const f2 = frame.splice(0); quad(w + 0.2, h + 0.1, fc, 0, (h + 0.1) / 2, zf); quad(w - 0.02, h - 0.02, style === 'shop' ? KC.glassLow : dc, 0, h / 2, zl);
    return { frame, leaves: [], f2 };
  }
  const two = style === 'double', lw = two ? w / 2 - 0.01 : w - 0.02;
  const mk = () => {
    const p = [], lt = 0.05;
    if (style === 'shop') {
      p.push(P(cbox(lw, h - 0.02, lt, 0.012), C.door || METAL.black, {}, { x: lw / 2, y: (h - 0.02) / 2 }));
      if (!lod) {
        p.push(P(bx(lw - 0.16, h - 0.5, 0.02), vgrad(KC.glassLow, KC.glassTop, -1, 1), { emit: 0.6 }, { x: lw / 2, y: h * 0.56, z: 0.02 }));
        p.push(P(bx(lw - 0.16, h - 0.5, 0.02), vgrad(KC.glassLow, KC.glassTop, -1, 1), { emit: 0.6 }, { x: lw / 2, y: h * 0.56, z: -0.02 }));
        p.push(P(softCyl(0.018, 0.5, 8), METAL.brass, {}, { x: lw - 0.12, y: 0.8, z: 0.06, rz: 0 }));
      }
    } else {
      p.push(P(cbox(lw, h - 0.02, lt, 0.015), dc, { tex: style === 'plank' ? TEX.planks : TEX.wood }, { x: lw / 2, y: (h - 0.02) / 2 }));
      if (!lod) {
        const pc = shadeHex(dc, 0.9);
        if (style === 'plank') {
          for (let i = 1; i < 5; i++) p.push(P(bx(0.012, h - 0.1, 0.012), shadeHex(dc, 0.8), {}, { x: (lw * i) / 5, y: h / 2, z: lt / 2 + 0.004 }));
          for (const yy of [0.35, h - 0.45]) p.push(P(cbox(lw - 0.1, 0.12, 0.03, 0.01), pc, { tex: TEX.wood }, { x: lw / 2, y: yy, z: lt / 2 + 0.014 }));
          p.push(P(new THREE.TorusGeometry(0.06, 0.012, 5, 12), KC.ironwork, {}, { x: lw - 0.16, y: 1.0, z: lt / 2 + 0.03 }));
        } else if (style === 'glazed') {
          p.push(P(bx(lw - 0.24, h * 0.42, 0.02), vgrad(KC.glassLow, KC.glassTop, -0.4, 0.4), { emit: 0.8 }, { x: lw / 2, y: h * 0.7, z: lt / 2 + 0.004 }));
          p.push(P(bx(lw - 0.24, h * 0.42, 0.02), vgrad(KC.glassLow, KC.glassTop, -0.4, 0.4), { emit: 0.8 }, { x: lw / 2, y: h * 0.7, z: -lt / 2 - 0.004 }));
          p.push(P(cbox(0.03, h * 0.42, 0.03, 0.01), pc, {}, { x: lw / 2, y: h * 0.7, z: lt / 2 + 0.012 }));
          p.push(P(cbox(lw - 0.24, 0.03, 0.03, 0.01), pc, {}, { x: lw / 2, y: h * 0.7, z: lt / 2 + 0.012 }));
          p.push(P(cbox(lw - 0.2, h * 0.32, 0.03, 0.012), pc, {}, { x: lw / 2, y: h * 0.25, z: lt / 2 + 0.01 }));
        } else {                                              // four raised panels
          for (const [px, py, ph] of [[0.27, 0.62, 0.86], [0.73, 0.62, 0.86], [0.27, 1.55, 0.7], [0.73, 1.55, 0.7]]) {
            p.push(P(cbox(lw * 0.36, ph * (h / 2.1), 0.03, 0.012), pc, { tex: TEX.wood }, { x: lw * px, y: py * (h / 2.1), z: lt / 2 + 0.01 }));
            p.push(P(cbox(lw * 0.36, ph * (h / 2.1), 0.03, 0.012), pc, { tex: TEX.wood }, { x: lw * px, y: py * (h / 2.1), z: -lt / 2 - 0.01 }));
          }
        }
        if (style !== 'plank') {
          p.push(P(sphere(0.035, 8), METAL.brass, {}, { x: lw - 0.09, y: 1.0, z: lt / 2 + 0.04 }));
          p.push(P(sphere(0.035, 8), METAL.brass, {}, { x: lw - 0.09, y: 1.0, z: -lt / 2 - 0.04 }));
          p.push(P(cbox(0.06, 0.18, 0.012, 0.004), METAL.brass, {}, { x: lw - 0.09, y: 1.0, z: lt / 2 + 0.008 }));
        }
      }
    }
    return p;
  };
  if (two) {
    leaves.push({ parts: mk(), hingeX: -w / 2 + 0.005, width: lw, dir: 1 });
    leaves.push({ parts: mk(), hingeX: w / 2 - 0.005, width: lw, dir: -1 });
  } else leaves.push({ parts: mk(), hingeX: -w / 2 + 0.01, width: lw, dir: 1 });
  return { frame, leaves };
}

// ---------------------------------------------------------------- roofs
// All roofs are built over a rectangle W (along x) by D (along z) whose eave line (top of the walls) is at y = 0,
// centred on the origin. They return { parts, top } where top is the highest point. Roof cover textures run with the
// eaves (tile rows parallel to the eave line).
// gable: ridge along x. o: { pitch (rad), over (eave overhang), overG (gable overhang), t, color, tex, wallColor, wallTex, trim, lod }
export function gableRoof(W, D, o = {}) {
  const p = o.pitch ?? 0.62, oe = o.over ?? 0.45, og = o.overG ?? 0.35, t = o.t ?? 0.16, lod = o.lod || 0, parts = [];
  const tanp = Math.tan(p), rise = (D / 2) * tanp, s = D / 2 + oe, L = s / Math.cos(p);
  const len = W + 2 * og, col = o.color || ROOF.red, tex = o.tex ?? TEX.roofTile;
  for (const side of [-1, 1]) {
    // the plane: underside runs from the eave line (z = D/2, y = 0) to the ridge (z = 0, y = rise); extended by the overhang
    const g = lod ? bx(len, t, L) : cbox(len, t, L, 0.03); setSlopeUV(g, len, L);
    const zc = side * (s / 2), yc = rise - (s / 2) * tanp + (t / 2) / Math.cos(p) + 0.002;
    parts.push(P(g, roofShade(col), { tex }, { x: 0, y: yc, z: zc, rx: side * p }));
  }
  // ridge cap
  parts.push(P(lod ? bx(len + 0.02, 0.14, 0.16) : softCylX(0.11, len + 0.04), shadeHex(col, 0.85), {}, { y: rise + t / Math.cos(p) - 0.02 }));
  // the gable ends: wall triangles under the roof, set into the wall line, with bargeboards along the verges
  for (const sx of [-1, 1]) {
    const tri = new THREE.Shape(); tri.moveTo(-D / 2, 0); tri.lineTo(D / 2, 0); tri.lineTo(0, rise - 0.01); tri.closePath();
    const g = new THREE.ExtrudeGeometry(tri, { depth: o.wallT ?? DIM.ext, bevelEnabled: false }); g.translate(0, 0, -(o.wallT ?? DIM.ext) / 2); boxUV(g, 1);
    parts.push(P(g, o.wallColor || WALL.cream, { tex: o.wallTex ?? TEX.plaster }, { x: sx * (W / 2 - (o.wallT ?? DIM.ext) / 2), ry: Math.PI / 2 }));
    if (!lod) for (const side of [-1, 1]) {
      const bg = cbox(0.06, 0.2, L + 0.04, 0.015);
      parts.push(P(bg, o.trim || TRIM.white, {}, { x: sx * (len / 2 + 0.02), y: rise - (s / 2) * tanp + 0.02, z: side * (s / 2), rx: side * p }));
    }
  }
  // fascia boards along the eaves and the soffit under the overhang
  for (const side of [-1, 1]) {
    const ze = side * (s - 0.02), ye = rise - s * tanp;
    parts.push(P(lod ? bx(len, 0.16, 0.05) : cbox(len, 0.16, 0.05, 0.015), o.trim || TRIM.white, {}, { y: ye + 0.02, z: ze + side * 0.02 }));
    parts.push(P(bx(W, 0.02, oe - 0.02), KC.soffit, {}, { y: ye + 0.01 - 0.0, z: side * (D / 2 + (oe - 0.02) / 2) }));
  }
  return { parts, top: rise + t + 0.1 };
}
// a soft cylinder lying along x, centred
function softCylX(r, len) { const g = softCyl(r, len, 10, 0.4); g.translate(0, -len / 2, 0); g.rotateZ(Math.PI / 2); return g; }
const roofShade = (col) => { const a = lin(col), b = lin(shadeHex(col, 0.86)); return (x, y, z, nx, ny) => (ny < -0.2 ? lin(KC.soffit) : ny > 0.1 ? a : b); };
// slope UVs for a roof plane built along x (u) and z (v)
function setSlopeUV(g, len, L) { const p = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i), p.getZ(i)); }

// A frustum roof shell: base W0 x D0 at y = t (above a fascia band of height t), top W1 x D1 at y = t + H.
// W1 or D1 = 0 makes a ridge (hip roof); both 0 a pyramid; both > 0 leaves a flat top (mansard lower part).
export function frustumRoof(W0, D0, W1, D1, H, o = {}) {
  const t = o.t ?? 0.16, col = o.color || ROOF.red, tex = o.tex ?? TEX.roofTile, parts = [];
  const pos = [], uvs = [];
  const B = [[-W0 / 2, t, D0 / 2], [W0 / 2, t, D0 / 2], [W0 / 2, t, -D0 / 2], [-W0 / 2, t, -D0 / 2]];
  const T = [[-W1 / 2, t + H, D1 / 2], [W1 / 2, t + H, D1 / 2], [W1 / 2, t + H, -D1 / 2], [-W1 / 2, t + H, -D1 / 2]];
  const face = (a, b, c, d) => {   // quad a b (base edge) c d (top edge, c above b), uv along the edge and up the slope
    const ex = [b[0] - a[0], b[2] - a[2]], el = Math.hypot(ex[0], ex[1]) || 1, ux = ex[0] / el, uz = ex[1] / el;
    const uvOf = (q) => { const u = (q[0] - a[0]) * ux + (q[2] - a[2]) * uz, nx = -uz, nz = ux, hd = (q[0] - a[0]) * nx + (q[2] - a[2]) * nz; return [u, Math.hypot(hd, q[1] - a[1])]; };
    const tri = (p1, p2, p3) => { pos.push(...p1, ...p2, ...p3); uvs.push(...uvOf(p1), ...uvOf(p2), ...uvOf(p3)); };
    tri(a, b, c); if (Math.hypot(c[0] - d[0], c[2] - d[2]) > 1e-4) tri(a, c, d);
  };
  for (let i = 0; i < 4; i++) face(B[i], B[(i + 1) % 4], T[(i + 1) % 4], T[i]);
  if (W1 > 1e-3 && D1 > 1e-3) { const tri = (p1, p2, p3) => { pos.push(...p1, ...p2, ...p3); uvs.push(p1[0], p1[2], p2[0], p2[2], p3[0], p3[2]); }; tri(T[0], T[1], T[2]); tri(T[0], T[2], T[3]); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  fixWinding(g, [0, t + H * 0.3, 0]); g.computeVertexNormals();
  parts.push(P(g, roofShade(col), { tex }));
  if (o.fascia !== false) {
    // fascia band and soffit
    const fg = bx(W0, t, D0); parts.push(P(fg, (x, y, z, nx, ny) => lin(ny < -0.5 ? KC.soffit : o.trim || TRIM.white), {}, { y: t / 2 }));
  }
  if (o.caps && !o.lod) {                                   // hip and ridge caps
    const cc = shadeHex(col, 0.84);
    for (let i = 0; i < 4; i++) { const a = B[i], b = T[i]; parts.push(P(tube([[a[0], a[1] + 0.03, a[2]], [b[0], b[1] + 0.03, b[2]]], 0.06, 6), cc)); }
    if (W1 > 1e-3 && D1 < 1e-3) parts.push(P(tube([[T[0][0], T[0][1] + 0.03, 0], [T[1][0], T[1][1] + 0.03, 0]], 0.08, 6), cc));
    if (D1 > 1e-3 && W1 < 1e-3) parts.push(P(tube([[0, T[0][1] + 0.03, T[0][2]], [0, T[2][1] + 0.03, T[2][2]]], 0.08, 6), cc));
  }
  return { parts, top: t + H };
}
// make every triangle face away from a point inside the solid
function fixWinding(g, c) {
  const p = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i += 3) {
    const a = [p.getX(i), p.getY(i), p.getZ(i)], b = [p.getX(i + 1), p.getY(i + 1), p.getZ(i + 1)], d = [p.getX(i + 2), p.getY(i + 2), p.getZ(i + 2)];
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [d[0] - a[0], d[1] - a[1], d[2] - a[2]];
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    const m = [(a[0] + b[0] + d[0]) / 3 - c[0], (a[1] + b[1] + d[1]) / 3 - c[1], (a[2] + b[2] + d[2]) / 3 - c[2]];
    if (n[0] * m[0] + n[1] * m[1] + n[2] * m[2] < 0) {
      p.setXYZ(i + 1, d[0], d[1], d[2]); p.setXYZ(i + 2, b[0], b[1], b[2]);
      if (uv) { const u1 = uv.getX(i + 1), v1 = uv.getY(i + 1); uv.setXY(i + 1, uv.getX(i + 2), uv.getY(i + 2)); uv.setXY(i + 2, u1, v1); }
    }
  }
}
// hip roof over W x D (eave line y = 0) with overhang; optional kicked (flared) eave for the East-Asian-inspired house
export function hipRoof(W, D, o = {}) {
  const oe = o.over ?? 0.5, p = o.pitch ?? 0.55, W0 = W + 2 * oe, D0 = D + 2 * oe, parts = [];
  const H = (Math.min(W0, D0) / 2) * Math.tan(p), ridge = Math.max(0, W0 - D0), ridgeZ = Math.max(0, D0 - W0);
  const y0 = -oe * Math.tan(p) * 0.6;
  if (o.kick) {
    // a concave hip (East-Asian-inspired): three bands, flattest at the wide eaves, steepest at the ridge
    let w0 = W0 + 2 * o.kick, d0 = D0 + 2 * o.kick, y = y0 - 0.12;
    const bands = [[0.9, 0.2], [0.9, 0.5]];
    bands.forEach(([run, sl], i) => {
      const f = frustumRoof(w0, d0, w0 - 2 * run, d0 - 2 * run, run * Math.tan(sl), { ...o, caps: false, t: i ? 0 : 0.12, fascia: i === 0 });
      parts.push(...f.parts.map((g) => place(g, { y }))); y += (i ? 0 : 0.12) + run * Math.tan(sl); w0 -= 2 * run; d0 -= 2 * run;
    });
    const run = Math.min(w0, d0) / 2, top = frustumRoof(w0, d0, Math.max(0, w0 - d0), Math.max(0, d0 - w0), run * Math.tan(p * 1.3), { ...o, t: 0, fascia: false, caps: !o.lod });
    parts.push(...top.parts.map((g) => place(g, { y })));
    parts.push(P(bx(W0 + 2 * o.kick - 0.1, 0.02, D0 + 2 * o.kick - 0.1), KC.soffit, {}, { y: y0 - 0.125 }));
    return { parts, top: y + top.top };
  }
  const f = frustumRoof(W0, D0, ridge, ridgeZ, H, o);
  parts.push(...f.parts.map((g) => place(g, { y: y0 })));
  parts.push(P(bx(W0 - 0.1, 0.02, D0 - 0.1), KC.soffit, {}, { y: y0 - 0.005 }));
  return { parts, top: y0 + f.top };
}
// mansard: a steep lower slope with room inside (dormers), a shallow hip on top
export function mansardRoof(W, D, o = {}) {
  const oe = o.over ?? 0.3, h1 = o.h1 ?? 2.0, inset = o.inset ?? 0.7, parts = [];
  const W0 = W + 2 * oe, D0 = D + 2 * oe, W1 = W0 - 2 * inset - 2 * oe, D1 = D0 - 2 * inset - 2 * oe;
  const low = frustumRoof(W0, D0, W1, D1, h1, { ...o, caps: false });
  parts.push(...low.parts);
  const cornice = cbox(W1 + 0.2, 0.12, D1 + 0.2, 0.03); parts.push(P(cornice, o.trim || TRIM.white, {}, { y: low.top + 0.05 }));
  const top = frustumRoof(W1 + 0.1, D1 + 0.1, Math.max(0, W1 - D1), Math.max(0, D1 - W1), (Math.min(W1, D1) / 2) * Math.tan(0.35), { ...o, t: 0.08, caps: !o.lod });
  parts.push(...top.parts.map((g) => place(g, { y: low.top + 0.1 })));
  parts.push(P(bx(W0 - 0.1, 0.02, D0 - 0.1), KC.soffit, {}, { y: -0.005 }));
  return { parts, top: low.top + 0.1 + top.top, h1, W1, D1, oe };
}
// flat roof with a parapet and coping. o: { para (height), color (parapet = wall), cover (roof surface colour) }
export function flatRoof(W, D, o = {}) {
  const ph = o.para ?? 0.6, t = o.t ?? DIM.ext, parts = [], lod = o.lod || 0;
  parts.push(P(bx(W - 2 * t + 0.02, 0.08, D - 2 * t + 0.02), o.cover || ROOF.slate, { tex: TEX.granite }, { y: 0.04 }));
  const wc = o.color || WALL.white;
  parts.push(P(bx(W, ph, t), wc, { tex: o.wallTex ?? TEX.plaster, wuv: true }, { y: ph / 2, z: D / 2 - t / 2 }));
  parts.push(P(bx(W, ph, t), wc, { tex: o.wallTex ?? TEX.plaster, wuv: true }, { y: ph / 2, z: -D / 2 + t / 2 }));
  parts.push(P(bx(t, ph, D - 2 * t), wc, { tex: o.wallTex ?? TEX.plaster, wuv: true }, { y: ph / 2, x: W / 2 - t / 2 }));
  parts.push(P(bx(t, ph, D - 2 * t), wc, { tex: o.wallTex ?? TEX.plaster, wuv: true }, { y: ph / 2, x: -W / 2 + t / 2 }));
  const cc = o.trim || TRIM.cream;                           // coping
  for (const s of [-1, 1]) {
    parts.push(P(lod ? bx(W + 0.12, 0.08, t + 0.1) : cbox(W + 0.12, 0.08, t + 0.1, 0.02), cc, {}, { y: ph + 0.04, z: s * (D / 2 - t / 2) }));
    parts.push(P(lod ? bx(t + 0.1, 0.08, D - 2 * t - 0.1) : cbox(t + 0.1, 0.08, D - 2 * t - 0.1, 0.02), cc, {}, { y: ph + 0.04, x: s * (W / 2 - t / 2) }));
  }
  return { parts, top: ph + 0.08 };
}
// shed (mono-pitch) roof rising towards -z (the back) or +z; side walls filled with wall-coloured wedges
export function shedRoof(W, D, o = {}) {
  const p = o.pitch ?? 0.28, oe = o.over ?? 0.5, t = o.t ?? 0.16, dir = o.dir ?? -1, parts = [], col = o.color || ROOF.slate;
  const tanp = Math.tan(p), rise = D * tanp, s = D + 2 * oe, L = s / Math.cos(p), len = W + 2 * oe;
  const g = o.lod ? bx(len, t, L) : cbox(len, t, L, 0.03); setSlopeUV(g, len, L);
  parts.push(P(g, roofShade(col), { tex: o.tex ?? TEX.shingle }, { y: rise / 2 + (t / 2) / Math.cos(p) + 0.002, rx: -dir * p }));
  for (const sx of [-1, 1]) {
    const sh = new THREE.Shape(); sh.moveTo(-D / 2, 0); sh.lineTo(D / 2, 0); sh.lineTo(D / 2, dir < 0 ? rise : 0.001); sh.lineTo(-D / 2, dir < 0 ? 0.001 : rise); sh.closePath();
    const wg = new THREE.ExtrudeGeometry(sh, { depth: DIM.ext, bevelEnabled: false }); wg.translate(0, 0, -DIM.ext / 2); boxUV(wg, 1);
    parts.push(P(wg, o.wallColor || WALL.wood, { tex: o.wallTex ?? TEX.planks }, { x: sx * (W / 2 - DIM.ext / 2), ry: Math.PI / 2 }));
  }
  // the high wall strip above the eave line at the back (or front)
  parts.push(P(bx(W, Math.max(0.01, rise), DIM.ext), o.wallColor || WALL.wood, { tex: o.wallTex ?? TEX.planks, wuv: true }, { y: rise / 2, z: dir * (D / 2 - DIM.ext / 2) }));
  for (const sd of [-1, 1]) parts.push(P(cbox(len, 0.15, 0.05, 0.015), o.trim || TRIM.white, {}, { y: rise / 2 + sd * dir * (s / 2) * tanp + 0.03, z: sd * (s / 2 + 0.02) }));
  return { parts, top: rise + 0.3 };
}
// a conical turret roof (lathe), flared at the eave, with a finial
export function coneRoof(R, H, o = {}) {
  const col = o.color || ROOF.blue, oe = o.over ?? 0.25, parts = [], seg = o.lod ? 10 : 20;
  const prof = [[0.01, -0.05], [R + oe, -0.05], [R + oe + 0.04, 0.05], [R + oe * 0.6, 0.2], [R * 0.72, H * 0.32], [R * 0.4, H * 0.66], [R * 0.12, H * 0.94], [0.02, H]];
  const g = lathe(prof, seg); g.deleteAttribute('uv');
  const p = g.attributes.position, uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getZ(i), p.getX(i)); uv[i * 2] = a * R; uv[i * 2 + 1] = p.getY(i) * 1.15; }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  parts.push(P(g, roofShade(col), { tex: o.tex ?? TEX.shingle }));
  if (!o.lod) { parts.push(P(sphere(0.1, 8), METAL.brass, {}, { y: H + 0.05 })); parts.push(P(softCyl(0.025, 0.6, 6), METAL.brass, {}, { y: H })); }
  return { parts, top: H + 0.6 };
}
// a rounded thatch-like roof: soft, bulging hip with a rolled eave and a ridge roll (cottage, country)
export function roundRoof(W, D, o = {}) {
  const oe = o.over ?? 0.55, H = o.H ?? D * 0.46, col = o.color || ROOF.thatch, parts = [];
  const A = W / 2 + oe, B = D / 2 + oe, ridgeHalf = Math.max(0.3, A - B * 0.6);
  const K = o.lod ? 6 : 10, M = o.lod ? 4 : 8, ringN = 4 * K, rows = [];
  const ring = (a, b, rr, y) => { const pts = []; for (let q = 0; q < 4; q++) { const sx = q === 0 || q === 3 ? 1 : -1, sz = q < 2 ? 1 : -1, a0 = (q * Math.PI) / 2; for (let k = 0; k < K; k++) { const an = a0 + ((k + 0.5) / K) * (Math.PI / 2); pts.push([sx * Math.max(0, a - rr) + Math.cos(an) * rr, y, sz * Math.max(0, b - rr) + Math.sin(an) * rr]); } } return pts; };
  // the rolled eave lip, then the bulging slope, then the ridge
  rows.push(ring(A - 0.18, B - 0.18, Math.min(B, A) * 0.75, -0.28));
  rows.push(ring(A, B, Math.min(B, A) * 0.8, -0.12));
  for (let j = 1; j <= M; j++) {
    const v = j / M, a = ridgeHalf + (A - ridgeHalf) * (1 - v), b = Math.max(0.12, B * (1 - v)), y = H * Math.sin((v * Math.PI) / 2);
    rows.push(ring(a, b, Math.min(a, b) * 0.85, y));
  }
  const pos = [], uvs = [];
  for (let j = 0; j < rows.length - 1; j++) for (let k = 0; k < ringN; k++) {
    const a = rows[j][k], b = rows[j][(k + 1) % ringN], c = rows[j + 1][(k + 1) % ringN], d = rows[j + 1][k];
    const uOf = (q) => Math.atan2(q[2], q[0]) * (A + B) / 2, vOf = (jj) => jj * (H / M) * 1.2;
    let ua = uOf(a), ub = uOf(b); if (ub < ua - 1) ub += Math.PI * (A + B);
    pos.push(...a, ...b, ...c, ...a, ...c, ...d); uvs.push(ua, vOf(j), ub, vOf(j), ub, vOf(j + 1), ua, vOf(j), ub, vOf(j + 1), ua, vOf(j + 1));
  }
  // underside
  const r0 = rows[0], cy = -0.28;
  for (let k = 0; k < ringN; k++) { const a = r0[k], b = r0[(k + 1) % ringN]; pos.push(0, cy, 0, ...b, ...a); uvs.push(0, 0, b[0], b[2], a[0], a[2]); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  fixWinding(g, [0, H * 0.3, 0]); g.computeVertexNormals();
  const lo = lin(shadeHex(col, 0.86)), hi = lin(col), sf = lin(KC.soffit);
  parts.push(P(g, (x, y, z, nx, ny) => (ny < -0.5 ? sf : y < 0 ? lo : hi), { tex: o.tex ?? TEX.shingle }));
  // ridge roll
  const top = rows[rows.length - 1]; const yR = top[0][1];
  parts.push(P(softCylX(0.2, ridgeHalf * 2 + 0.5), shadeHex(col, 0.8), { tex: o.tex ?? TEX.shingle }, { y: yR + 0.05 }));
  return { parts, top: yR + 0.25 };
}

// ---------------------------------------------------------------- dormer (on a gable or mansard roof)
export function dormer(w, h, o = {}) {        // wall frame: x along the roof, z out; sits on y = 0
  const parts = [], d = o.d ?? 1.2, wc = o.wallColor || WALL.cream, rc = o.roofColor || ROOF.red;
  parts.push(P(bx(w + 0.3, h, d), wc, { tex: o.wallTex ?? TEX.plaster }, { y: h / 2, z: -d / 2 + 0.1 }));
  const win = windowUnit(o.style || 'casement', w - 0.3, h - 0.45, { t: 0.2, colors: o.colors, lod: o.lod });
  parts.push(...onWall(win, { y: 0.22, z: 0.1 - 0.0 + 0.0 }));
  const gr = gableRoof(d + 0.2, w + 0.3, { pitch: 0.7, over: 0.15, overG: 0.12, color: rc, wallColor: wc, wallT: 0.12, lod: 1, trim: o.trim });
  parts.push(...gr.parts.map((g) => place(g, { y: h, z: -d / 2 + 0.1, ry: Math.PI / 2 })));
  return parts;
}

// ---------------------------------------------------------------- trims
// a band of trim around a W x D rectangle at height y (band course, cornice, plinth). prof: [[height, proud], ...] bottom up
export function bandAround(W, D, y, prof, color, o = {}) {
  const parts = []; let yy = y;
  for (const [h, pr] of prof) {
    const ww = W + 2 * pr, dd = D + 2 * pr;
    parts.push(P(o.lod ? bx(ww, h, dd) : cbox(ww, h, dd, Math.min(0.02, h * 0.3)), color, { tex: o.tex ?? -1 }, { y: yy + h / 2 }));
    yy += h;
  }
  return parts;
}
// a band along one wall only (shopfront fascia, etc.): x0..x1 at z face
export function bandLine(x0, x1, z, y, h, proud, color, o = {}) {
  return [P(o.lod ? bx(x1 - x0, h, proud * 2) : cbox(x1 - x0, h, proud * 2, Math.min(0.02, h * 0.3)), color, { tex: o.tex ?? -1 }, { x: (x0 + x1) / 2, y: y + h / 2, z })];
}
// corner quoins: alternating long/short stone blocks up a corner. corner at (x, z) with signs (sx, sz) pointing outward
export function quoins(x, z, sx, sz, y0, y1, color, o = {}) {
  const parts = [], bh = 0.38, n = Math.floor((y1 - y0) / (bh + 0.04));
  for (let i = 0; i < n; i++) {
    const long = i % 2 === 0, y = y0 + 0.02 + i * (bh + 0.04) + bh / 2;
    const a = long ? 0.5 : 0.3, b = long ? 0.3 : 0.5;
    parts.push(P(bx(a, bh, 0.04), color, { tex: TEX.stone }, { x: x - sx * (a / 2 - 0.02), y, z: z + sz * 0.02 }));
    parts.push(P(bx(0.04, bh, b), color, { tex: TEX.stone }, { x: x + sx * 0.02, y, z: z - sz * (b / 2 - 0.02) }));
  }
  return parts;
}
// half-timbering on a wall face: posts, rails and braces (frame: x along the wall, y up, z out), in a W x H panel
export function halfTimber(W, H, color, o = {}) {
  const parts = [], c = color || KC.timber, d = 0.04, bw = 0.14;
  const add = (w, h, x, y, rz = 0) => parts.push(P(cbox(w, h, d, 0.012), c, { tex: TEX.wood }, { x, y, z: d / 2 + 0.003, rz }));
  add(W, bw, 0, bw / 2); add(W, bw, 0, H - bw / 2); add(W, bw * 0.8, 0, H * 0.45);
  const n = Math.max(2, Math.round(W / 1.4));
  for (let i = 0; i <= n; i++) add(bw, H, -W / 2 + bw / 2 + ((W - bw) * i) / n, H / 2);
  if (!o.lod) for (let i = 0; i < n; i++) {
    const xa = -W / 2 + bw + ((W - bw) * i) / n, xb = -W / 2 + ((W - bw) * (i + 1)) / n, cx = (xa + xb) / 2, hh = H * 0.45 - bw;
    if (o.skip && o.skip(cx)) continue;
    const L = Math.hypot(xb - xa, hh), a = Math.atan2(hh, xb - xa) * (i % 2 ? 1 : -1);
    add(bw * 0.8, L, cx, bw + hh / 2, Math.PI / 2 + a);
  }
  return parts;
}

// ---------------------------------------------------------------- stairs
// A straight flight rising along +z from the floor at (0, 0, 0): n risers of height `rise`, n - 1 treads of depth `tread`
// (the last riser lands on the upper floor at z = (n - 1) * tread, y = n * rise), width w across x. Closed stringers
// fill the sides down to the floor. o.rail: handrail side (-1 = -x, 1 = +x, 2 = both, 0 = none).
export function stairFlight(n, rise, tread, w, o = {}) {
  const parts = [], wood = o.color || KC.stairTread, side = o.rail ?? 1, lod = o.lod || 0;
  const L = (n - 1) * tread, H = n * rise;
  for (let i = 0; i < n - 1; i++) {
    const y = (i + 1) * rise;
    parts.push(P(lod ? bx(w, 0.05, tread + 0.03) : cbox(w, 0.05, tread + 0.03, 0.012), wood, { tex: TEX.wood }, { y: y - 0.025, z: i * tread + tread / 2 - 0.015 }));
  }
  for (let i = 0; i < n; i++) parts.push(P(bx(w - 0.01, rise - 0.05, 0.02), o.riser || WOOD.white, {}, { y: i * rise + (rise - 0.05) / 2, z: i * tread - 0.02 }));
  for (const s of [-1, 1]) {
    // closed stringers fill down to the floor (ground storey); open ones are sloped beams with a soffit board under
    const sh = new THREE.Shape(), k = rise / tread, top0 = rise + 0.06 - 0.05 * k;
    if (o.closed !== false) { sh.moveTo(-0.05, 0); sh.lineTo(L, 0); sh.lineTo(L, H + 0.06); sh.lineTo(-0.05, top0); }
    else { sh.moveTo(-0.05, top0 - 0.32); sh.lineTo(L, H - 0.26); sh.lineTo(L, H + 0.06); sh.lineTo(-0.05, top0); }
    sh.closePath();
    const g = new THREE.ExtrudeGeometry(sh, { depth: 0.05, bevelEnabled: false }); g.translate(0, 0, -0.025); boxUV(g, 1);
    parts.push(P(g, o.stringer || WOOD.white, {}, { x: s * (w / 2 + 0.025), ry: -Math.PI / 2 }));
  }
  if (o.closed === false) {
    const sl = Math.hypot(L + 0.05, H - rise), ang = Math.atan2(H - rise, L + 0.05);
    parts.push(P(bx(w, 0.03, sl), o.stringer || WOOD.white, {}, { y: (rise + H) / 2 - 0.27, z: L / 2 - 0.025, rx: -ang }));
  }
  if (!lod) for (const s of (side === 2 ? [-1, 1] : side ? [side] : [])) {
    const hx = s * (w / 2 + 0.03), hr = 0.9;
    parts.push(P(tube([[hx, rise + hr + 0.1, 0.05], [hx, H + hr, L - 0.05]], 0.03, 6), o.rail2 || WOOD.walnut));
    for (let i = 0; i < n - 1; i += 2) parts.push(P(bx(0.035, hr, 0.035), o.stringer || WOOD.white, {}, { x: hx, y: (i + 1) * rise + hr / 2 + 0.05, z: i * tread + tread / 2 }));
    parts.push(P(cbox(0.09, hr + 0.25, 0.09, 0.02), o.rail2 || WOOD.walnut, {}, { x: hx, y: (hr + 0.25) / 2, z: 0.02 }));
  }
  return parts;
}
// An L stair: flight 1 rises along +z from the origin, a square landing (w x w), flight 2 turns right (+x) or left (-x)
// and rises to the upper floor (n risers in total, height n * rise). Returns { parts, walk } — walk entries in the same
// frame as the building's walk data (ramps with y0 at the foot, y1 at the head, dir = the way they rise).
export function stairL(n, rise, tread, w, o = {}) {
  const turn = o.turn === 'l' ? -1 : 1, n1 = Math.ceil(n / 2), n2 = n - n1, run1 = (n1 - 1) * tread, run2 = (n2 - 1) * tread, yl = n1 * rise;
  const parts = [...stairFlight(n1, rise, tread, w, { ...o, rail: o.rail ?? -turn })];
  // landing: a block filled to the floor (closed) or a slab
  const lz = run1 + w / 2;
  parts.push(P(cbox(w + 0.02, 0.1, w, 0.012), o.color || KC.stairTread, { tex: TEX.wood }, { y: yl - 0.05, z: lz }));
  if (o.closed !== false) parts.push(P(bx(w, yl - 0.1, w - 0.02), o.stringer || WOOD.white, {}, { y: (yl - 0.1) / 2, z: lz }));
  const f2 = stairFlight(n2, rise, tread, w, { ...o, rail: o.rail ?? -turn });
  parts.push(...f2.map((g) => place(g, { x: turn * (w / 2), y: yl, z: lz, ry: turn * Math.PI / 2 })));
  const walk = [
    { x0: -w / 2, x1: w / 2, z0: 0, z1: run1, axis: 'z', dir: 1, y0: 0, y1: yl },
    { x0: -w / 2, x1: w / 2, z0: run1, z1: run1 + w, y: yl },
    turn > 0 ? { x0: w / 2, x1: w / 2 + run2, z0: run1, z1: run1 + w, axis: 'x', dir: 1, y0: yl, y1: n * rise } : { x0: -w / 2 - run2, x1: -w / 2, z0: run1, z1: run1 + w, axis: 'x', dir: -1, y0: yl, y1: n * rise },
  ];
  return { parts, walk, size: { x: w + run2, z: run1 + w } };
}
// a balustrade along x from x0 to x1 (posts, rail, balusters). For balconies, landings and stair holes.
export function railing(len, h = 0.95, o = {}) {
  const parts = [], c = o.color || TRIM.white, lod = o.lod || 0, style = o.style || 'baluster';
  parts.push(P(lod ? bx(len, 0.06, 0.08) : cbox(len, 0.06, 0.08, 0.02), o.top || c, { tex: o.tex ?? -1 }, { y: h - 0.03 }));
  if (style === 'glass') {
    parts.push(P(bx(len - 0.04, h - 0.12, 0.02), mixHex(GLASS.day, CREAM, 0.45), { emit: 0.1 }, { y: (h - 0.06) / 2 + 0.02 }));
  } else if (lod) {
    parts.push(P(bx(len, h * 0.7, 0.04), c, {}, { y: h * 0.4 }));
  } else {
    parts.push(P(cbox(len, 0.05, 0.06, 0.015), c, {}, { y: 0.1 }));
    const n = Math.max(1, Math.round(len / (style === 'iron' ? 0.12 : 0.14)));
    for (let i = 0; i <= n; i++) {
      const x = -len / 2 + (len * i) / n;
      if (style === 'iron') parts.push(P(bx(0.02, h - 0.12, 0.02), c, {}, { x, y: (h - 0.06) / 2 + 0.03 }));
      else parts.push(P(bx(0.045, h - 0.17, 0.045), c, {}, { x, y: 0.1 + (h - 0.17) / 2 }));
    }
    for (const x of [-len / 2, len / 2]) parts.push(P(cbox(0.1, h + 0.05, 0.1, 0.02), o.top || c, {}, { x, y: (h + 0.05) / 2 }));
  }
  return parts;
}
// a balcony slab with railing on three sides (wall frame: along x, sticks out to +z by depth)
export function balcony(w, depth, o = {}) {
  const parts = [], c = o.color || TRIM.white;
  parts.push(P(o.lod ? bx(w, 0.16, depth) : cbox(w, 0.16, depth, 0.03), o.slab || c, {}, { y: -0.08, z: depth / 2 }));
  if (!o.lod) for (let i = 0; i < 3; i++) parts.push(P(cbox(0.12, 0.25, depth * 0.8, 0.02), o.slab || c, {}, { x: -w / 2 + 0.3 + ((w - 0.6) * i) / 2, y: -0.28, z: depth * 0.4 }));
  const rs = o.rail || 'baluster';
  parts.push(...railing(w, 0.95, { color: o.railColor || c, style: rs, lod: o.lod }).map((g) => place(g, { z: depth - 0.05 })));
  for (const s of [-1, 1]) parts.push(...railing(depth - 0.1, 0.95, { color: o.railColor || c, style: rs, lod: o.lod }).map((g) => place(g, { x: s * (w / 2 - 0.05), z: depth / 2 - 0.05, ry: Math.PI / 2 })));
  return parts;
}
// ---------------------------------------------------------------- columns, chimneys, porches
export function column(h, r = 0.14, o = {}) {
  const c = o.color || TRIM.white, parts = [];
  if (o.square) { parts.push(P(cbox(r * 2, h - 0.3, r * 2, 0.02), c, { tex: o.tex ?? TEX.wood }, { y: h / 2 })); }
  else parts.push(P(lathe([[r * 1.0, 0.15], [r * 0.92, h * 0.5], [r * 0.85, h - 0.18]], o.lod ? 8 : 12), c, {}));
  parts.push(P(cbox(r * 2.6, 0.15, r * 2.6, 0.03), c, {}, { y: 0.075 }));
  parts.push(P(cbox(r * 2.6, 0.16, r * 2.6, 0.03), c, {}, { y: h - 0.08 }));
  if (!o.lod && !o.square) parts.push(P(lathe([[r * 0.85, 0], [r * 1.25, 0.06], [r * 1.0, 0.12]], 12), c, {}, { y: h - 0.3 }));
  return parts;
}
export function chimney(w, d, h, o = {}) {      // base at y = 0 (where it leaves the roof structure)
  const parts = [], c = o.color || WALL.brick, tex = o.tex ?? TEX.brick;
  parts.push(P(cbox(w, h, d, 0.02), c, { tex }, { y: h / 2 }));
  parts.push(P(cbox(w + 0.12, 0.12, d + 0.12, 0.03), o.cap || KC.plinth, {}, { y: h + 0.06 }));
  if (!o.lod) { const n = w > 0.8 ? 2 : 1; for (let i = 0; i < n; i++) parts.push(P(softCyl(0.1, 0.3, 10, 0.2), o.pot || ROOF.terracotta, {}, { x: n === 2 ? (i - 0.5) * 0.36 : 0, y: h + 0.12 })); }
  return parts;
}
// a front porch: deck (with steps), posts and a small roof. Wall frame: along x, out to +z by depth; roof at height h.
export function porch(w, depth, h, o = {}) {
  const parts = [], dc = o.deck || ROAD.wood, pc = o.post || TRIM.white, lod = o.lod || 0, deckY = o.deckY ?? DIM.base;
  parts.push(P(lod ? bx(w, deckY, depth) : cbox(w, deckY, depth, 0.02), dc, { tex: TEX.planks }, { y: deckY / 2, z: depth / 2 }));
  for (const s of [-1, 1]) parts.push(...column(h - deckY, 0.09, { color: pc, square: o.square, lod }).map((g) => place(g, { x: s * (w / 2 - 0.15), y: deckY, z: depth - 0.15 })));
  if (o.roof !== false) {
    const rf = o.flatRoof ? { parts: [P(cbox(w + 0.3, 0.16, depth + 0.3, 0.03), o.roofColor || ROOF.slate, {}, { y: 0.08 })] }
      : shedRoof(w, depth, { pitch: 0.3, over: 0.2, dir: -1, color: o.roofColor || ROOF.red, wallColor: o.wallColor, lod, tex: o.roofTex });
    const keep = o.flatRoof ? rf.parts : rf.parts.slice(0, 1).concat(rf.parts.slice(-2));   // no side wedges on an open porch
    parts.push(...keep.map((g) => place(g, { y: h, z: depth / 2 })));
    parts.push(P(cbox(w, 0.14, 0.1, 0.02), pc, {}, { y: h - 0.07, z: depth - 0.15 }));
  }
  if (o.rail && !lod) for (const s of [-1, 1]) parts.push(...railing(w / 2 - 0.9, 0.8, { color: pc }).map((g) => place(g, { x: s * (w / 4 + 0.45), y: deckY, z: depth - 0.15 })));
  return parts;
}

// ---------------------------------------------------------------- lights
// a wall lantern (wall frame, mounted at y = 0 = the lantern's middle): bracket, glass box glowing at night, cap
export function wallLantern(o = {}) {
  const parts = [], m = o.metal || KC.ironwork, lod = o.lod || 0;
  parts.push(P(cbox(0.08, 0.2, 0.03, 0.01), m, {}, { y: 0.05, z: 0.015 }));
  if (!lod) parts.push(P(tube([[0, 0.12, 0.02], [0, 0.18, 0.14], [0, 0.17, 0.2]], 0.012, 5), m));
  parts.push(P(lod ? bx(0.14, 0.22, 0.14) : cbox(0.15, 0.22, 0.15, 0.02), KC.lampGlass, { emit: 1 }, { y: 0.0, z: 0.2 }));
  if (!lod) {
    for (const [x, z] of [[-0.075, 0.125], [0.075, 0.125], [-0.075, 0.275], [0.075, 0.275]]) parts.push(P(bx(0.02, 0.23, 0.02), m, {}, { x, y: 0, z }));
    parts.push(P(lathe([[0.12, 0], [0.11, 0.04], [0.04, 0.1], [0.01, 0.13]], 4, Math.PI / 4), m, {}, { y: 0.11, z: 0.2 }));
    parts.push(P(cbox(0.16, 0.03, 0.16, 0.01), m, {}, { y: -0.12, z: 0.2 }));
  }
  return parts;
}

// ---------------------------------------------------------------- shops
// a striped fabric awning (wall frame: along x, mounted at y = 0, sloping out to +z by depth), scalloped valance
export function awning(w, depth, o = {}) {
  const parts = [], c1 = o.c1 || '#f09a7f', c2 = o.c2 || CREAM, lod = o.lod || 0, drop = o.drop ?? 0.45;
  const n = Math.max(3, Math.round(w / 0.36)), sw = w / n, slope = Math.atan2(drop, depth), L = Math.hypot(depth, drop);
  for (let i = 0; i < n; i++) {
    const c = i % 2 ? c2 : c1, x = -w / 2 + sw * (i + 0.5);
    parts.push(P(lod ? new THREE.PlaneGeometry(sw + 0.002, L).rotateX(-Math.PI / 2) : bx(sw + 0.002, 0.03, L), c, { tex: TEX.fabric }, { x, y: -drop / 2, z: depth / 2, rx: slope }));
    if (!lod) {
      const sc = new THREE.Shape(); sc.moveTo(-sw / 2, 0); sc.lineTo(sw / 2, 0); sc.lineTo(sw / 2, -0.12); sc.absarc(0, -0.12, sw / 2, 0, -Math.PI, true); sc.closePath();
      const sg = new THREE.ExtrudeGeometry(sc, { depth: 0.02, bevelEnabled: false, curveSegments: 5 }); boxUV(sg, 1); parts.push(P(sg, c, { tex: TEX.fabric }, { x, y: -drop, z: depth }));
    } else parts.push(P(new THREE.PlaneGeometry(sw, 0.2), c, {}, { x, y: -drop - 0.1, z: depth + 0.005 }));
  }
  // side cheeks and the iron frame
  for (const s of [-1, 1]) {
    const sh = new THREE.Shape(); sh.moveTo(0, 0); sh.lineTo(depth, -drop); sh.lineTo(depth, -drop - 0.12); sh.lineTo(0, -0.2); sh.closePath();
    const g = new THREE.ExtrudeGeometry(sh, { depth: 0.02, bevelEnabled: false }); g.translate(0, 0, -0.01); boxUV(g, 1);
    parts.push(P(g, c1, { tex: TEX.fabric }, { x: s * (w / 2 + 0.01), ry: -Math.PI / 2 }));
    if (!lod) parts.push(P(tube([[s * (w / 2 - 0.05), -0.9, 0.02], [s * (w / 2 - 0.05), -drop + 0.02, depth - 0.03]], 0.015, 5), KC.ironwork));
  }
  parts.push(P(cbox(w + 0.1, 0.08, 0.08, 0.02), KC.ironwork, {}, { y: 0.02, z: 0.04 }));
  return parts;
}
// the shopfront surround on a wall: pilasters, fascia board (for the sign) and stall riser. Wall frame: x0..x1 along the
// wall, from y = 0 up to fasciaY + fasciaH.
export function shopfront(x0, x1, fasciaY, o = {}) {
  const parts = [], c = o.color || TRIM.navy, fh = o.fasciaH ?? 0.55, t = o.t ?? DIM.ext, lod = o.lod || 0;
  for (const x of [x0, x1]) {
    parts.push(P(lod ? bx(0.3, fasciaY, 0.08) : cbox(0.3, fasciaY, 0.08, 0.02), c, {}, { x, y: fasciaY / 2, z: t / 2 + 0.04 }));
    if (!lod) parts.push(P(cbox(0.38, 0.14, 0.12, 0.02), shadeHex(c, 0.9), {}, { x, y: fasciaY - 0.07, z: t / 2 + 0.06 }));
    if (!lod) parts.push(P(cbox(0.36, 0.2, 0.11, 0.02), shadeHex(c, 0.9), {}, { x, y: 0.1, z: t / 2 + 0.055 }));
  }
  parts.push(P(lod ? bx(x1 - x0 + 0.4, fh, 0.12) : cbox(x1 - x0 + 0.4, fh, 0.12, 0.025), c, {}, { x: (x0 + x1) / 2, y: fasciaY + fh / 2, z: t / 2 + 0.06 }));
  if (!lod) parts.push(P(cbox(x1 - x0 + 0.55, 0.1, 0.2, 0.03), shadeHex(c, 0.9), {}, { x: (x0 + x1) / 2, y: fasciaY + fh + 0.05, z: t / 2 + 0.1 }));
  return parts;
}
// a hanging bracket sign (the board; the name is drawn on it by signMesh). Wall frame, bracket sticks out along +z.
export function hangingSignFrame(o = {}) {
  const parts = [], m = o.metal || KC.ironwork, w = o.w ?? 0.7, h = o.h ?? 0.5;
  parts.push(P(cbox(0.06, 0.3, 0.04, 0.01), m, {}, { y: 0, z: 0.02 }));
  parts.push(P(tube([[0, 0.1, 0.02], [0, 0.1, w + 0.25]], 0.018, 5), m));
  parts.push(P(tube([[0, -0.1, 0.03], [0, 0.08, 0.45]], 0.012, 5), m));
  for (const z of [0.25, w + 0.1]) parts.push(P(tube([[0, 0.1, z], [0, -0.05, z]], 0.008, 4), m));
  parts.push(P(cbox(0.05, h, w, 0.015), o.board || CREAM, {}, { y: -0.05 - h / 2, z: 0.175 + w / 2 }));
  parts.push(P(cbox(0.06, h + 0.06, w + 0.06, 0.02), o.edge || m, {}, { y: -0.05 - h / 2, z: 0.175 + w / 2, sx: 0.8 }));
  return parts;
}

// ---------------------------------------------------------------- sign text (the only DOM use in the kit)
const signCache = new Map();
export function signTexture(text, o = {}) {
  if (typeof document === 'undefined') return null;
  const key = text + '|' + (o.bg || '') + '|' + (o.fg || '') + '|' + (o.aspect || 4);
  if (signCache.has(key)) return signCache.get(key);
  const H = 128, W = Math.round(H * (o.aspect || 4)), cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const x = cv.getContext('2d');
  x.fillStyle = o.bg || CREAM; x.fillRect(0, 0, W, H);
  x.strokeStyle = o.fg || INK; x.globalAlpha = 0.35; x.lineWidth = 4; x.strokeRect(8, 8, W - 16, H - 16); x.globalAlpha = 1;
  let fs = 68; x.font = `600 ${fs}px Georgia, 'Times New Roman', serif`;
  while (x.measureText(text).width > W - 48 && fs > 20) { fs -= 2; x.font = `600 ${fs}px Georgia, 'Times New Roman', serif`; }
  x.fillStyle = o.fg || INK; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(text, W / 2, H / 2 + 4);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; signCache.set(key, t); return t;
}
// a sign face: a plane carrying the name, in its own small material (one draw call per shop sign, LOD0 only)
export function signMesh(text, w, h, o = {}) {
  const tex = signTexture(text, { ...o, aspect: w / h });
  if (!tex) return null;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshToonMaterial({ map: tex, gradientMap: toonRamp() }));
  m.name = 'sign'; return m;
}

// ---------------------------------------------------------------- showcase: the components side by side (viewer.html?mod=../build/kit.js)
export async function showcase(scene) {
  const { merge: mg, tris: tr } = await import('../core/geom.js');
  const { mlMat } = await import('../core/materials.js');
  const row = [], add = (parts, x, z = 0, y = 0) => row.push(...parts.map((g) => place(g, { x, y, z })));
  const wallBehind = (x, w, h) => add([P(bx(w, h, DIM.ext), WALL.cream, { tex: TEX.plaster })], x, 0, h / 2);
  ['sash', 'casement', 'arched', 'round', 'shop', 'lattice', 'slim'].forEach((st, i) => {
    const w = st === 'shop' ? 2.0 : st === 'slim' ? 1.5 : 1.0, h = st === 'round' ? 1.0 : 1.6, x = -12 + i * 3.2;
    const run = wallRun({ axis: 'x', c: 0, a0: x - 1.4, a1: x + 1.4, y0: 0, h: 3, t: DIM.ext, openings: [{ s0: 1.4 - w / 2, s1: 1.4 + w / 2, y0: 0.9, y1: 0.9 + h }], color: WALL.cream, tex: TEX.plaster });
    add(run.parts, 0); add(windowUnit(st, w, h, { shutters: st === 'sash' || st === 'casement', flowerBox: st !== 'shop' && st !== 'round', colors: { shutter: DOOR.green } }), x, 0, 0.9);
  });
  ['panel', 'glazed', 'plank', 'shop', 'double'].forEach((st, i) => {
    const w = st === 'double' ? 1.6 : 1.0, x = -12 + i * 3.2, d = doorUnit(st, w, 2.1, { colors: { door: [DOOR.blue, DOOR.red, DOOR.wood, METAL.black, DOOR.green][i] }, transom: i === 0 });
    const run = wallRun({ axis: 'x', c: 0, a0: x - 1.4, a1: x + 1.4, y0: 0, h: 3.2, t: DIM.ext, openings: [{ s0: 1.4 - w / 2, s1: 1.4 + w / 2, y0: 0, y1: 2.1 + (i === 0 ? 0.62 : 0) }], color: WALL.peach, tex: TEX.plaster });
    row.push(...run.parts.map((g) => place(g, { z: -6 })));
    add([...d.frame, ...d.leaves.flatMap((l) => l.parts.map((g) => place(g, { x: l.hingeX, ry: l.dir < 0 ? Math.PI : 0 })))], x, -6);
  });
  add(wallLantern(), 4.6, -6 + 0.12, 1.9); add(chimney(0.7, 0.6, 2.2), 7.5, -6);
  const roofs = [gableRoof(4, 3.4), hipRoof(4, 3.4, { caps: true }), hipRoof(4, 3.4, { kick: 0.4, caps: true, over: 0.6 }), mansardRoof(4, 3.4, { h1: 1.2, inset: 0.4 }), flatRoof(4, 3.4), shedRoof(4, 3.4), roundRoof(4, 3.4), coneRoof(1.2, 2.4)];
  roofs.forEach((r, i) => add(r.parts, -12 + i * 5.5, -13, 0.01));
  add(stairFlight(17, 3 / 17, 0.28, 1.0, { rail: 1 }), -12, -20); add(stairL(17, 3 / 17, 0.28, 1.0, { turn: 'r' }).parts, -8, -20);
  add(railing(3), -2, -20); add(balcony(3, 1.2), 2.5, -20, 1.0); add(porch(3.4, 1.6, 2.6, { rail: true }), 8, -21.6);
  add(awning(4, 1.3, { c1: '#f09a7f' }), 14, -20, 2.4); add(shopfront(12.2, 15.8, 2.5), 0, -20.12); add(hangingSignFrame(), 17, -20, 2.6);
  add(quoins(0, 0, 1, 1, 0, 3, TRIM.cream), 21, -19.9); add(column(2.6, 0.15), 22.5, -18);
  const m = new THREE.Mesh(mg(row), mlMat()); m.castShadow = m.receiveShadow = true; scene.add(m);
  return { info: `kit: windows (7 styles), doors (5 styles), 8 roofs, straight + L stairs, railing, balcony, porch, lantern, chimney, awning, shopfront, sign, quoins, column — ${tr(m.geometry)} tris` };
}
