// MEADOWLIGHT — face molds (Tutorial Part 7). The head is a lofted form shaped by face sliders; the anime face (eyes,
// brows, nose, mouth, blush) is DRAWN on a small canvas that is mapped straight onto the front of the head.
//
// Why drawn and not modelled: anime faces are graphic. The eyes, lash lines and highlights must stay crisp and stylised
// at every distance and from every angle, and an expression change must be instant. A drawn face gives exactly that,
// costs one small texture per character, and the head stays a smooth, simple form (no modelled eye sockets that would
// look realistic or shade badly in toon light).
//
// Head units: h = head height (chin to crown). Head space: y 0 at the chin, 1 at the crown; z 0 on the skull's vertical
// axis, +z the face; x to the character's left. The head mesh is placed under the head bone (see headGeometry()).
import * as THREE from 'three';
import { mono, toonCharMat } from './mold.js';
import { INK, CREAM, EYES, HAIR, LIP, BLUSH, SKIN, CLOTH, mixHex, shadeHex } from '../core/palette.js';

// face colours that are not swatches themselves, derived from the palette (Tutorial Part 7)
export const FACE_COL = {
  lidShadow: mixHex(CLOTH.lilac, INK, 0.25),       // the cool shadow under the upper lid on the eye white
  lidShadowSoft: mixHex(CLOTH.lilac, CREAM, 0.5),
  highlight: CLOTH.white,                          // eye highlights (the brightest white in the palette)
  tear: mixHex(CREAM, CLOTH.sky, 0.3),
  mouthInside: shadeHex(CLOTH.berry, 0.6),
  tongue: LIP[3],
  noseShade: LIP[2],
};

const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
const sm = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const gauss = (v, s) => Math.exp(-((v / s) ** 2));

// ------------------------------------------------------------------------------------------------ catalogues
export const FACE_SHAPES = ['oval', 'round', 'heart', 'squareSoft'];
export const EYE_SHAPES = ['round', 'almond', 'gentle', 'sharp', 'sleepy', 'sparkly', 'cat', 'smiling'];
export const BROW_SHAPES = ['soft', 'straight', 'arched', 'thick', 'thin', 'angled', 'short'];
export const NOSE_SHAPES = ['dot', 'line', 'button', 'hook', 'soft'];
export const MOUTH_SHAPES = ['small', 'smile', 'cat', 'open', 'pout', 'smirk', 'flat', 'grin'];
export const EAR_SHAPES = ['round', 'pointed', 'small'];
export const EXPRESSIONS = ['neutral', 'smile', 'laugh', 'talk', 'surprised', 'sad', 'angry', 'sleepy', 'blink'];
export const DEFAULT_FACE = { shape: 'oval', jaw: 0, cheeks: 0, chin: 0, forehead: 0, eyes: 'round', eyeSize: 0, brows: 'soft', nose: 'dot', mouth: 'small', ears: 'round' };

// ------------------------------------------------------------------------------------------------ head form
// Ring stations (y): centre z, side radius, front radius, back radius, front squareness, back squareness.
// Designed as an anime head: a large round cranium, a flat, gently curved face plane, a small soft chin.
const SHAPE_MOD = {   // per face shape: multipliers on the lower face width (jaw), cheek fullness, chin point and length
  oval: { jaw: 1.0, cheek: 1.0, chinW: 1.0, chinL: 1.0 },
  round: { jaw: 1.13, cheek: 1.06, chinW: 1.45, chinL: 0.86 },
  heart: { jaw: 0.9, cheek: 1.04, chinW: 0.7, chinL: 1.06 },
  squareSoft: { jaw: 1.16, cheek: 1.0, chinW: 1.7, chinL: 0.92 },
};
export function headForm(face = {}) {
  const f = { ...DEFAULT_FACE, ...face }, M = SHAPE_MOD[f.shape] || SHAPE_MOD.oval;
  const jaw = M.jaw * (1 + 0.1 * clamp(f.jaw, -1, 1)), cheek = M.cheek * (1 + 0.06 * clamp(f.cheeks, -1, 1));
  const chinW = M.chinW, chinL = M.chinL * (1 + 0.12 * clamp(f.chin, -1, 1)), fore = 1 + 0.06 * clamp(f.forehead, -1, 1);
  // rows: y, cz, rx, zf, zb, nf, nb  — the oval face; the face shape then widens / narrows it smoothly by height
  const ch = (y) => y * chinL;     // the chin length stretches the lowest part of the face
  const base = [
    [0.0, 0.255, 0.04, 0.022, 0.04, 2, 2],
    [ch(0.03), 0.24, 0.088, 0.05, 0.085, 2, 2],
    [ch(0.075), 0.205, 0.142, 0.095, 0.15, 2, 2.1],
    [0.13, 0.16, 0.2, 0.15, 0.22, 2.05, 2.2],
    [0.2, 0.11, 0.265, 0.22, 0.29, 2.15, 2.25],
    [0.28, 0.07, 0.318, 0.29, 0.355, 2.3, 2.2],
    [0.36, 0.035, 0.354, 0.345, 0.4, 2.45, 2.1],
    [0.45, 0.012, 0.372, 0.375, 0.392, 2.5, 2.1],
    [0.56, 0.0, 0.388 * lerp(1, fore, 0.5), 0.382 * fore, 0.428, 2.35, 2.05],
    [0.68, -0.01, 0.384 * lerp(1, fore, 0.5), 0.36 * fore, 0.43, 2.2, 2.0],
    [0.8, -0.02, 0.34, 0.3 * fore, 0.385, 2.1, 2.0],
    [0.9, -0.03, 0.258, 0.215, 0.29, 2.0, 2.0],
    [0.965, -0.035, 0.16, 0.13, 0.175, 2, 2],
    [1.0, -0.04, 0.03, 0.025, 0.03, 2, 2],
  ];
  const wy = mono([0, 0.06, 0.13, 0.22, 0.3, 0.4], [chinW, lerp(chinW, jaw, 0.6), jaw, lerp(jaw, 1, 0.35) * cheek, lerp(1, cheek, 0.8), 1]);
  const rows = base.map(([y, cz, rx, zf, zb, nf, nb]) => { const w = wy(y); return [y, cz, rx * w, zf * Math.pow(w, 0.6), zb, nf, nb]; });
  const ys = rows.map((r) => r[0]), col = (j) => mono(ys, rows.map((r) => r[j]));
  const F = { cz: col(1), rx: col(2), zf: col(3), zb: col(4), nf: col(5), nb: col(6), face: f };
  F.eye = { x: 0.172, y: 0.395, w: 0.172 * (1 + 0.12 * clamp(f.eyeSize, -1, 1)) };
  F.mouthY = 0.19 * lerp(1, chinL, 0.6) + 0.005; F.noseY = 0.285; F.browY = 0.525;
  return F;
}
// a point on the head surface (head units). th: 0 = left side (+x), pi/2 = face (+z), pi = right side, 3pi/2 = back.
export function headPoint(F, y, th, off = 0, out = new THREE.Vector3()) {
  const c = Math.cos(th), s = Math.sin(th);
  const n = s >= 0 ? F.nf(y) : F.nb(y), e = 2 / n;
  const rx = F.rx(y), rz = s >= 0 ? F.zf(y) : F.zb(y);
  let x = Math.sign(c) * Math.pow(Math.abs(c), e) * rx, z = Math.sign(s) * Math.pow(Math.abs(s), e) * rz;
  if (off) { const nx = c / Math.max(1e-4, rx), nz = s / Math.max(1e-4, rz), l = Math.hypot(nx, nz) || 1; x += (nx / l) * off; z += (nz / l) * off; }
  out.set(x, y, z + F.cz(y));
  // a tiny soft nose: just enough to catch the light in profile (the drawn nose does the rest)
  if (s > 0) out.z += 0.018 * gauss(x, 0.03) * gauss(y - F.noseY - 0.01, 0.045);
  return out;
}
// the face canvas covers head x -0.5..0.5, y 0..1 (1 head unit = the canvas size)
export function headGeometry(F, hu, pivot = [0, 0.2, -0.1], q = 1) {
  const R = Math.max(18, Math.round(30 * q) & ~1), N = Math.max(14, Math.round(22 * q));
  const pos = [], uv = [], nrm = [], idx = [], v = new THREE.Vector3(), c = new THREE.Vector3(0, 0.52, -0.02);
  const ys = [];
  for (let i = 0; i <= N; i++) { const t = i / N; ys.push(0.5 - 0.5 * Math.cos(t * Math.PI) * 0.15 + (t - 0.5) * 0.85); }   // a little denser at the ends
  ys[0] = 0; ys[N] = 1;
  const seam = -Math.PI / 2;
  for (let i = 0; i <= N; i++) for (let j = 0; j <= R; j++) {
    const th = seam + (j / R) * Math.PI * 2;
    headPoint(F, ys[i], th, 0, v);
    pos.push(v.x, v.y, v.z);
    const back = Math.sin(th) < -0.15;
    uv.push(back ? (v.x > 0 ? 0.995 : 0.005) : 0.5 + v.x, v.y);
  }
  const row = R + 1;
  for (let i = 0; i < N; i++) for (let j = 0; j < R; j++) { const a = i * row + j, b = a + 1, cc = a + row, d = cc + 1; idx.push(a, cc, b, b, cc, d); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx); g.computeVertexNormals();
  // weld the seam normals, then soften the face: blend each normal towards a rounded "egg" normal, so the toon light
  // falls on the face as one clean shape (no stray shadow shapes round the nose, mouth and jaw)
  const nm = g.attributes.normal, p = g.attributes.position, en = new THREE.Vector3(), cn = new THREE.Vector3();
  for (let i = 0; i <= N; i++) { const a = i * row, b = a + R; const x = nm.getX(a) + nm.getX(b), y = nm.getY(a) + nm.getY(b), z = nm.getZ(a) + nm.getZ(b), l = Math.hypot(x, y, z) || 1; nm.setXYZ(a, x / l, y / l, z / l); nm.setXYZ(b, x / l, y / l, z / l); }
  for (let i = 0; i < p.count; i++) {
    // a wide, flat-fronted ellipsoid: the whole face plane takes the light as one shape, only the sides turn away
    v.set(p.getX(i), p.getY(i), p.getZ(i)); en.set(v.x / 0.55, (v.y - 0.5) / 0.9, (v.z + 0.35) / 0.55).normalize();
    cn.set(nm.getX(i), nm.getY(i), nm.getZ(i));
    const front = sm(-0.05, 0.2, v.z) * (1 - sm(0.66, 0.85, v.y));
    cn.lerp(en, 0.92 * front).normalize(); nm.setXYZ(i, cn.x, cn.y, cn.z);
  }
  // pole caps are already closed by the rings converging; move into bone space
  g.translate(-pivot[0], -pivot[1], -pivot[2]); g.scale(hu, hu, hu);
  g.computeBoundingSphere();
  return g;
}
// ears: a soft shell with a rim, three shapes; returned in head space (scaled like the head)
export function earGeometry(F, shape = 'round', hu, pivot) {
  const parts = [];
  for (const sx of [1, -1]) {
    const pts = [], H = shape === 'small' ? 0.13 : 0.16, W = shape === 'small' ? 0.075 : 0.09;
    const Rr = 7, Rc = 10;
    const g = new THREE.SphereGeometry(1, Rc, Rr);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      let x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      // flatten to a shell, cup the front side
      let ex = x * 0.022, ey = y * H * 0.5, ez = z * W * 0.5;
      if (x > 0) ex *= 0.6;
      if (shape === 'pointed' && y > 0.2) { const t = (y - 0.2) / 0.8; ey += t * t * 0.07; ez -= t * t * 0.05; }
      ex -= 0.012 * (1 - y * y) * (1 - z * z) * (x > 0 ? 1 : 0.3);
      p.setXYZ(i, ex, ey, ez);
    }
    g.computeVertexNormals();
    const y0 = 0.37, zc = F.cz(y0) - 0.03, xr = F.rx(y0);
    const m = new THREE.Matrix4().compose(new THREE.Vector3(sx * (xr - 0.01), y0, zc), new THREE.Quaternion().setFromEuler(new THREE.Euler(0.12, sx * 0.25, sx * -0.12)), new THREE.Vector3(sx, 1, 1));
    g.applyMatrix4(m);
    if (sx < 0) { const ix = g.index.array; for (let i = 0; i < ix.length; i += 3) { const t = ix[i + 1]; ix[i + 1] = ix[i + 2]; ix[i + 2] = t; } g.computeVertexNormals(); }
    parts.push(g);
  }
  // uv: ears use a plain skin texel of the face canvas
  const out = new THREE.BufferGeometry(), list = parts.map((g) => g.toNonIndexed());
  let n = 0; list.forEach((g) => (n += g.attributes.position.count));
  const P = new Float32Array(n * 3), Nn = new Float32Array(n * 3), U = new Float32Array(n * 2).fill(0.004);
  let o = 0; for (const g of list) { P.set(g.attributes.position.array, o * 3); Nn.set(g.attributes.normal.array, o * 3); o += g.attributes.position.count; }
  out.setAttribute('position', new THREE.BufferAttribute(P, 3)); out.setAttribute('normal', new THREE.BufferAttribute(Nn, 3)); out.setAttribute('uv', new THREE.BufferAttribute(U, 2));
  out.translate(-pivot[0], -pivot[1], -pivot[2]); out.scale(hu, hu, hu);
  return out;
}

// ------------------------------------------------------------------------------------------------ drawing the face
// Eye shapes in eye space: x -0.5 (inner corner) .. 0.5 (outer corner) times the eye width, y up.
// up/low: cubic control points of the upper lid (inner -> outer) and lower lid (outer -> inner).
const EYE = {
  round: { inner: [-0.5, -0.02], outer: [0.5, 0.06], up: [-0.44, 0.58, 0.34, 0.62], low: [0.42, -0.46, -0.38, -0.46], iris: [0.62, 0.98], lash: 0.12, wing: 0.1, crease: 1 },
  almond: { inner: [-0.5, -0.06], outer: [0.5, 0.12], up: [-0.32, 0.46, 0.3, 0.5], low: [0.3, -0.38, -0.3, -0.36], iris: [0.58, 0.86], lash: 0.12, wing: 0.13, crease: 1 },
  gentle: { inner: [-0.5, 0.06], outer: [0.5, -0.08], up: [-0.38, 0.56, 0.3, 0.44], low: [0.36, -0.4, -0.36, -0.4], iris: [0.62, 0.92], lash: 0.11, wing: 0.06, droop: 1, crease: 1 },
  sharp: { inner: [-0.5, -0.1], outer: [0.5, 0.18], up: [-0.22, 0.36, 0.32, 0.46], low: [0.32, -0.24, -0.3, -0.26], iris: [0.54, 0.78], lash: 0.13, wing: 0.16, crease: 0 },
  sleepy: { inner: [-0.5, -0.04], outer: [0.5, 0.0], up: [-0.34, 0.3, 0.32, 0.3], low: [0.36, -0.44, -0.36, -0.44], iris: [0.6, 0.92], lash: 0.12, wing: 0.05, crease: 1, lidLow: 1 },
  sparkly: { inner: [-0.5, -0.04], outer: [0.5, 0.06], up: [-0.44, 0.72, 0.4, 0.72], low: [0.42, -0.58, -0.42, -0.56], iris: [0.68, 1.04], lash: 0.12, wing: 0.11, crease: 1, sparkle: 1 },
  cat: { inner: [-0.5, -0.12], outer: [0.5, 0.24], up: [-0.3, 0.5, 0.24, 0.58], low: [0.26, -0.3, -0.34, -0.3], iris: [0.58, 0.9], lash: 0.13, wing: 0.2, crease: 0, slit: 1 },
  smiling: { inner: [-0.5, 0.0], outer: [0.5, 0.05], up: [-0.34, 0.44, 0.32, 0.44], low: [0.34, 0.0, -0.34, 0.0], iris: [0.6, 0.9], lash: 0.12, wing: 0.08, crease: 1 },
};
// expression -> face state. eyes: open (0..1), happy (closed smile arcs), lowLid (smile push-up), lidAngle (+ angry, - sad),
// iris scale; brows: raise, tilt (inner end: + up / - down); mouth: shape name
const EXPR = {
  neutral: { open: 1, brow: [0, 0], mouth: null },
  smile: { open: 0.92, lowLid: 0.28, brow: [0.012, 0.15], mouth: 'smile' },
  laugh: { open: 0, happy: 1, brow: [0.02, 0.2], mouth: 'laugh' },
  surprised: { open: 1.12, iris: 0.78, brow: [0.04, 0.2], mouth: 'o' },
  sad: { open: 0.82, lidAngle: -0.5, brow: [0.006, 0.9], mouth: 'frown', tear: 1 },
  angry: { open: 0.88, lidAngle: 0.8, brow: [-0.014, -1.1], mouth: 'angry' },
  sleepy: { open: 0.42, brow: [-0.004, 0.25], mouth: 'small' },
  blink: { open: 0, brow: [0, 0], mouth: null },
  talk: { open: 1, brow: [0.004, 0.1], mouth: null },
};
const VISEMES = ['closed', 'a', 'i', 'o', 'e'];

function bez(p0, c1, c2, p1, t) { const u = 1 - t; return [u * u * u * p0[0] + 3 * u * u * t * c1[0] + 3 * u * t * t * c2[0] + t * t * t * p1[0], u * u * u * p0[1] + 3 * u * u * t * c1[1] + 3 * u * t * t * c2[1] + t * t * t * p1[1]]; }

export class FacePainter {
  // colors: { skin, eyes, hair, lips, blush } hex ; face: face params ; size: canvas pixels
  constructor(F, colors, size = 512, masc = 0) {
    this.F = F; this.S = size; this.colors = colors; this.masc = masc;
    this.canvas = document.createElement('canvas'); this.canvas.width = this.canvas.height = size;
    this.ctx = this.canvas.getContext('2d');
    this.texture = new THREE.CanvasTexture(this.canvas); this.texture.colorSpace = THREE.SRGBColorSpace;
    this.texture.anisotropy = 4; this.texture.generateMipmaps = true; this.texture.minFilter = THREE.LinearMipmapLinearFilter;
    this.cache = new Map(); this.key = ''; this.browKey = '';
    this._base = null;
    // the brows live on their own small transparent canvas: they are drawn on a decal that shows through the fringe
    // (as in anime, the brows stay readable over the bangs)
    this.browCanvas = document.createElement('canvas'); this.browCanvas.width = size; this.browCanvas.height = Math.round(size * BROW_SPAN);
    this.browTexture = new THREE.CanvasTexture(this.browCanvas); this.browTexture.colorSpace = THREE.SRGBColorSpace;
  }
  px(x) { return (0.5 + x) * this.S; }
  py(y) { return (1 - y) * this.S; }
  // the static layer: skin, blush, nose
  base() {
    if (this._base) return this._base;
    const S = this.S, cv = document.createElement('canvas'); cv.width = cv.height = S; const c = cv.getContext('2d');
    const { skin, blush } = this.colors, F = this.F;
    c.fillStyle = skin; c.fillRect(0, 0, S, S);
    // a whisper of warmth on the cheeks and the tip of the nose, and a soft shade under the lower lip
    const bl = blush || BLUSH;
    for (const sx of [1, -1]) {
      const x = this.px(sx * 0.2), y = this.py(0.3), r = 0.085 * S;
      const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, hexA(bl, 0.42)); g.addColorStop(0.6, hexA(bl, 0.16)); g.addColorStop(1, hexA(bl, 0));
      c.fillStyle = g; c.beginPath(); c.ellipse(x, y, r * 1.25, r * 0.75, 0, 0, Math.PI * 2); c.fill();
      // three tiny hatch lines (classic anime blush), very light
      c.strokeStyle = hexA(shadeHex(bl, 0.85), 0.32); c.lineWidth = S * 0.0045; c.lineCap = 'round';
      for (let k = -1; k <= 1; k++) { const hx = x + k * S * 0.018; c.beginPath(); c.moveTo(hx + S * 0.008, y - S * 0.012); c.lineTo(hx - S * 0.006, y + S * 0.012); c.stroke(); }
    }
    this.drawNose(c);
    this._base = cv; return cv;
  }
  drawNose(c) {
    const S = this.S, F = this.F, x = this.px(0), y = this.py(F.noseY), sh = mixHex(shadeHex(this.colors.skin, 0.7), FACE_COL.noseShade, 0.25);
    c.lineCap = 'round'; c.lineJoin = 'round';
    switch (F.face.nose) {
      case 'line': c.strokeStyle = hexA(sh, 0.8); c.lineWidth = S * 0.006; c.beginPath(); c.moveTo(x + S * 0.008, y - S * 0.03); c.quadraticCurveTo(x + S * 0.014, y - S * 0.005, x + S * 0.004, y + S * 0.006); c.stroke(); break;
      case 'button': c.fillStyle = hexA(sh, 0.55); c.beginPath(); c.ellipse(x, y + S * 0.004, S * 0.014, S * 0.007, 0, 0, Math.PI * 2); c.fill(); c.fillStyle = hexA(CREAM, 0.6); c.beginPath(); c.ellipse(x - S * 0.004, y - S * 0.01, S * 0.006, S * 0.004, 0, 0, Math.PI * 2); c.fill(); break;
      case 'hook': c.strokeStyle = hexA(sh, 0.85); c.lineWidth = S * 0.0055; c.beginPath(); c.moveTo(x + S * 0.01, y - S * 0.022); c.lineTo(x + S * 0.012, y + S * 0.002); c.lineTo(x + S * 0.0, y + S * 0.006); c.stroke(); break;
      case 'soft': { const g = c.createLinearGradient(x - S * 0.02, 0, x + S * 0.02, 0); g.addColorStop(0, hexA(sh, 0)); g.addColorStop(1, hexA(sh, 0.4)); c.fillStyle = g; c.beginPath(); c.moveTo(x + S * 0.002, y - S * 0.05); c.quadraticCurveTo(x + S * 0.024, y - S * 0.0, x + S * 0.012, y + S * 0.008); c.lineTo(x - S * 0.006, y + S * 0.008); c.closePath(); c.fill(); break; }
      default: c.fillStyle = hexA(sh, 0.75); c.beginPath(); c.ellipse(x + S * 0.003, y + S * 0.002, S * 0.0065, S * 0.0045, 0, 0, Math.PI * 2); c.fill();
    }
  }
  // ---------------------------------------------------------------- eyes
  eyeShape(state) {
    const sh = EYE[this.F.face.eyes] || EYE.round;
    // apply expression: open, lid angle, lower-lid push
    const open = state.open, la = state.lidAngle || 0, ll = state.lowLid || 0;
    let up = [...sh.up], low = [...sh.low], inner = [...sh.inner], outer = [...sh.outer];
    if (sh.lidLow) up = [up[0], up[1], up[2], up[3]];
    if (la > 0) { up[1] -= la * 0.5; up[3] -= la * 0.08; inner[1] -= la * 0.08; }           // angry: inner lid pressed down
    if (la < 0) { up[1] += -la * 0.12; up[3] -= -la * 0.18; outer[1] -= -la * 0.08; }       // sad: outer lid droops
    if (ll > 0) { low[1] += ll * 0.6; low[3] += ll * 0.6; }
    return { sh, up, low, inner, outer, open };
  }
  // draw one eye at canvas centre (cx, cy), width W px, mirrored for the right eye (sx = -1)
  drawEye(c, cx, cy, W, sx, state) {
    const { sh, up, low, inner, outer, open } = this.eyeShape(state);
    const T = (p) => [cx + sx * p[0] * W, cy - p[1] * W];
    const M = this.masc, lashCol = mixHex(INK, shadeHex(this.colors.hair, 0.6), 0.25), lineW = W * sh.lash;
    // closed eyes: a single soft lash curve (blink) or a happy arc (laugh)
    if (state.happy) {
      c.strokeStyle = lashCol; c.lineWidth = lineW * 0.75; c.lineCap = 'round';
      const a = T([inner[0] + 0.06, -0.02]), b = T([outer[0] - 0.04, -0.02]), m1 = T([-0.25, 0.42]), m2 = T([0.25, 0.42]);
      c.beginPath(); c.moveTo(...a); c.bezierCurveTo(...m1, ...m2, ...b); c.stroke(); return;
    }
    const upAt = (t) => bez(inner, [up[0], up[1]], [up[2], up[3]], outer, t), lowAt = (t) => bez(outer, [low[0], low[1]], [low[2], low[3]], inner, t);
    const o = clamp(open, 0, 1.15);
    // the upper lid comes down towards the lower lid as the eye closes
    const lidAt = (t) => { const u = upAt(t), l = lowAt(1 - t); return [u[0], lerp(l[1], u[1], o)]; };
    const N = 18;
    if (o < 0.12) {          // closed: a gently downward-curving lash line with a small outer flick
      c.fillStyle = lashCol; c.beginPath();
      const pts = []; for (let i = 0; i <= N; i++) { const t = i / N, l = lowAt(1 - t); pts.push([l[0], l[1] * 0.55 + 0.02]); }
      c.moveTo(...T(pts[0])); for (const p of pts) c.lineTo(...T(p));
      for (let i = N; i >= 0; i--) { const t = i / N, p = pts[i]; c.lineTo(...T([p[0], p[1] + (0.02 + 0.07 * Math.sin(Math.PI * Math.min(1, t * 1.1))) * (sh.lash / 0.085)])); }
      c.closePath(); c.fill();
      return;
    }
    // 1. the white of the eye with a soft shadow under the upper lid
    c.save(); c.beginPath();
    c.moveTo(...T(inner)); for (let i = 1; i <= N; i++) c.lineTo(...T(lidAt(i / N)));
    for (let i = 1; i <= N; i++) c.lineTo(...T(lowAt(i / N)));
    c.closePath();
    const top = cy - W * 0.6, bot = cy + W * 0.5;
    const gw = c.createLinearGradient(0, top, 0, bot); gw.addColorStop(0, mixHex(CREAM, FACE_COL.lidShadow, 0.55)); gw.addColorStop(0.42, mixHex(CREAM, FACE_COL.lidShadowSoft, 0.25)); gw.addColorStop(1, CREAM);
    c.fillStyle = gw; c.fill(); c.clip();
    // 2. iris: tall oval with a dark top, a bright lower half and a darker rim; pupil; lid shadow; reflections
    const iris = this.colors.eyes, isc = state.iris || 1;
    const iw = W * sh.iris[0] * isc * (M ? 0.92 : 1), ih = W * sh.iris[1] * isc * (M ? 0.9 : 1);
    const gx = (state.gaze ? state.gaze[0] : 0) * W * 0.16, gy = (state.gaze ? state.gaze[1] : 0) * W * 0.1;
    const ix = cx + sx * W * 0.03 + gx * 1, iy = cy - W * (sh.droop ? 0.0 : 0.02) - gy;
    const gi = c.createLinearGradient(0, iy - ih / 2, 0, iy + ih / 2);
    gi.addColorStop(0, shadeHex(iris, 0.42)); gi.addColorStop(0.45, shadeHex(iris, 0.82)); gi.addColorStop(0.78, iris); gi.addColorStop(1, mixHex(iris, CREAM, 0.38));
    c.fillStyle = gi; c.beginPath(); c.ellipse(ix, iy, iw / 2, ih / 2, 0, 0, Math.PI * 2); c.fill();
    c.strokeStyle = shadeHex(iris, 0.38); c.lineWidth = W * 0.03; c.stroke();
    // inner iris pattern: a lighter ring
    c.strokeStyle = hexA(mixHex(iris, CREAM, 0.3), 0.35); c.lineWidth = W * 0.02; c.beginPath(); c.ellipse(ix, iy + ih * 0.08, iw * 0.3, ih * 0.3, 0, 0.15 * Math.PI, 0.85 * Math.PI); c.stroke();
    // pupil
    c.fillStyle = mixHex(shadeHex(iris, 0.25), INK, 0.5); c.beginPath();
    if (sh.slit) c.ellipse(ix, iy, iw * 0.09, ih * 0.34, 0, 0, Math.PI * 2); else c.ellipse(ix, iy - ih * 0.02, iw * 0.2 * (isc < 1 ? 0.75 : 1), ih * 0.24 * (isc < 1 ? 0.75 : 1), 0, 0, Math.PI * 2);
    c.fill();
    // lid shadow over the top of the iris (multiply-like dark band)
    const gs = c.createLinearGradient(0, iy - ih / 2, 0, iy - ih * 0.05); gs.addColorStop(0, hexA(shadeHex(iris, 0.3), 0.55)); gs.addColorStop(1, hexA(shadeHex(iris, 0.3), 0));
    c.fillStyle = gs; c.fillRect(ix - iw, iy - ih, iw * 2, ih * 0.95);
    // reflections: one large soft highlight upper-left, one small lower-right, a sparkle for sparkly eyes (same side
    // on both eyes, like one light source)
    c.fillStyle = hexA(FACE_COL.highlight, 0.95);
    c.beginPath(); c.ellipse(ix - iw * 0.2, iy - ih * 0.2, iw * 0.2, ih * 0.15, -0.5, 0, Math.PI * 2); c.fill();
    c.beginPath(); c.ellipse(ix + iw * 0.22, iy + ih * 0.2, iw * 0.085, ih * 0.065, 0, 0, Math.PI * 2); c.fill();
    if (sh.sparkle) { c.fillStyle = hexA(FACE_COL.highlight, 0.85); star(c, ix + iw * 0.12, iy - ih * 0.3, iw * 0.09); c.beginPath(); c.arc(ix - iw * 0.26, iy + ih * 0.26, iw * 0.04, 0, Math.PI * 2); c.fill(); }
    // a soft lighter crescent at the bottom of the iris
    c.strokeStyle = hexA(mixHex(iris, CREAM, 0.55), 0.55); c.lineWidth = W * 0.035; c.beginPath(); c.ellipse(ix, iy, iw * 0.38, ih * 0.4, 0, 0.25 * Math.PI, 0.75 * Math.PI); c.stroke();
    if (state.tear) { c.fillStyle = hexA(FACE_COL.tear, 0.7); c.beginPath(); c.ellipse(cx + sx * W * 0.0, cy + W * 0.22, W * 0.32, W * 0.06, 0, 0, Math.PI * 2); c.fill(); }
    c.restore();
    // 3. upper lash line: a filled tapered band, thick at the outer corner, with a small wing
    c.fillStyle = lashCol; c.beginPath();
    const P = [], Q = [];
    for (let i = 0; i <= N; i++) { const t = i / N, p = lidAt(t); P.push(p); const th = (0.3 + 0.7 * sm(0, 0.6, t)) * (sh.lash) * (M ? 0.72 : 1) * (1 - 0.3 * sm(0.92, 1, t)); Q.push([p[0] + 0.004, p[1] + th]); }
    const wingTip = [outer[0] + sh.wing * (M ? 0.25 : 0.8), outer[1] + (sh.droop ? -0.02 : 0.06) + sh.wing * (sh.droop ? -0.3 : 0.25)];
    c.moveTo(...T(P[0])); for (const p of P) c.lineTo(...T(p));
    c.lineTo(...T(wingTip));
    for (let i = Q.length - 1; i >= 0; i--) c.lineTo(...T(Q[i]));
    c.closePath(); c.fill();
    // a few tiny lashes at the outer corner
    c.strokeStyle = lashCol; c.lineWidth = W * 0.022; c.lineCap = 'round';
    for (let k = 0; k < (M ? 0 : 2); k++) { const p = Q[Math.round(N * (0.72 + k * 0.14))]; c.beginPath(); c.moveTo(...T(p)); c.lineTo(...T([p[0] + 0.07 + k * 0.03, p[1] + 0.05 - k * 0.01])); c.stroke(); }
    // 4. lower lash: a short light stroke on the outer half
    c.strokeStyle = hexA(mixHex(lashCol, this.colors.skin, 0.45), 0.9); c.lineWidth = W * 0.022; c.beginPath();
    for (let i = 0; i <= 8; i++) { const p = lowAt(i / 8 * 0.42); if (i === 0) c.moveTo(...T([p[0] - 0.01, p[1] - 0.01])); else c.lineTo(...T([p[0], p[1] - 0.012])); }
    c.stroke();
    // 5. a light double-lid crease
    if (sh.crease && o > 0.6) {
      c.strokeStyle = hexA(mixHex(lashCol, this.colors.skin, 0.6), 0.65); c.lineWidth = W * 0.016; c.beginPath();
      for (let i = 0; i <= 10; i++) { const t = 0.25 + i / 10 * 0.62, p = upAt(t); const q = [p[0] + 0.02, p[1] + sh.lash + 0.06 + 0.03 * Math.sin(t * Math.PI)]; if (i === 0) c.moveTo(...T(q)); else c.lineTo(...T(q)); }
      c.stroke();
    }
  }
  // ---------------------------------------------------------------- brows
  drawBrow(c, cx, cy, W, sx, raise, tilt) {
    const shape = this.F.face.brows, col = mixHex(shadeHex(this.colors.hair, 0.72), INK, 0.3);
    const def = { soft: [[-0.48, 0.0], [-0.1, 0.1], [0.3, 0.1], [0.56, -0.04], 0.07], straight: [[-0.48, 0.02], [-0.1, 0.05], [0.3, 0.05], [0.56, 0.0], 0.07],
      arched: [[-0.48, -0.02], [-0.1, 0.16], [0.24, 0.16], [0.56, -0.08], 0.065], thick: [[-0.5, 0.0], [-0.1, 0.09], [0.3, 0.09], [0.56, -0.03], 0.11],
      thin: [[-0.46, 0.0], [-0.1, 0.09], [0.3, 0.09], [0.54, -0.04], 0.04], angled: [[-0.5, -0.04], [0.0, 0.1], [0.3, 0.14], [0.56, 0.02], 0.08],
      short: [[-0.3, 0.0], [-0.08, 0.06], [0.14, 0.06], [0.3, 0.0], 0.08] }[shape] || null;
    const d = def || [[-0.48, 0.0], [-0.1, 0.1], [0.3, 0.1], [0.56, -0.04], 0.07];
    const th = d[4];
    const tiltAt = (x) => tilt * 0.14 * (0.5 - x) * 0.9;           // + tilt lifts the inner end (worried), - lowers it (cross)
    const T = (p) => [cx + sx * p[0] * W, cy - (p[1] + raise / 0.155 + tiltAt(p[0])) * W];
    const pts = []; for (let i = 0; i <= 16; i++) { const t = i / 16; pts.push(bez(d[0], d[1], d[2], d[3], t)); }
    c.fillStyle = col; c.beginPath();
    c.moveTo(...T(pts[0]));
    pts.forEach((p, i) => { const t = i / 16, w = th * (0.55 + 0.45 * Math.sin(Math.min(1, t * 1.6) * Math.PI / 2)) * (1 - 0.8 * sm(0.75, 1, t)); c.lineTo(...T([p[0], p[1] + w * 0.5])); });
    for (let i = 16; i >= 0; i--) { const p = pts[i], t = i / 16, w = th * (0.55 + 0.45 * Math.sin(Math.min(1, t * 1.6) * Math.PI / 2)) * (1 - 0.8 * sm(0.75, 1, t)); c.lineTo(...T([p[0], p[1] - w * 0.5])); }
    c.closePath(); c.fill();
  }
  // ---------------------------------------------------------------- mouth
  drawMouth(c, shape, smile = 0) {
    const S = this.S, F = this.F, x = this.px(0), y = this.py(F.mouthY), u = S * 0.01;
    const lip = this.colors.lips || LIP[0], line = mixHex(mixHex(INK, lip, 0.45), this.colors.skin, 0.15), inside = mixHex(shadeHex(lip, 0.5), FACE_COL.mouthInside, 0.4), tongue = mixHex(lip, FACE_COL.tongue, 0.5);
    c.lineCap = 'round'; c.lineJoin = 'round'; c.strokeStyle = line; c.lineWidth = S * 0.0075;
    const openShape = (w, h, flatTop = 0.2, teeth = 0, tongueK = 0.5, curve = 0) => {
      c.fillStyle = inside; c.beginPath();
      c.moveTo(x - w, y - curve * u); c.bezierCurveTo(x - w * 0.5, y - h * flatTop - curve * u * 0.3, x + w * 0.5, y - h * flatTop - curve * u * 0.3, x + w, y - curve * u);
      c.bezierCurveTo(x + w * 0.8, y + h * 1.1, x - w * 0.8, y + h * 1.1, x - w, y - curve * u); c.closePath(); c.fill();
      c.save(); c.clip();
      if (tongueK > 0) { c.fillStyle = tongue; c.beginPath(); c.ellipse(x, y + h * 0.95, w * 0.62, h * tongueK, 0, 0, Math.PI * 2); c.fill(); }
      if (teeth) { c.fillStyle = CREAM; c.fillRect(x - w, y - h, w * 2, h * (0.8 + teeth * 0.2) - h * 0.55); }
      c.restore();
      c.lineWidth = S * 0.006; c.stroke();
    };
    switch (shape) {
      case 'smile': c.beginPath(); c.moveTo(x - 3.6 * u, y - 0.9 * u); c.quadraticCurveTo(x, y + 2.4 * u, x + 3.6 * u, y - 0.9 * u); c.stroke(); break;
      case 'cat': c.beginPath(); c.moveTo(x - 3.4 * u, y - 0.6 * u); c.quadraticCurveTo(x - 1.7 * u, y + 1.8 * u, x, y); c.quadraticCurveTo(x + 1.7 * u, y + 1.8 * u, x + 3.4 * u, y - 0.6 * u); c.stroke(); break;
      case 'open': openShape(2.6 * u, 2.0 * u, 0.1, 0, 0.55, 0.6); break;
      case 'pout': c.beginPath(); c.moveTo(x - 1.8 * u, y + 0.3 * u); c.quadraticCurveTo(x, y - 0.9 * u, x + 1.8 * u, y + 0.3 * u); c.stroke(); break;
      case 'smirk': c.beginPath(); c.moveTo(x - 2.6 * u, y + 0.2 * u); c.quadraticCurveTo(x + 0.6 * u, y + 1.2 * u, x + 3.0 * u, y - 1.2 * u); c.stroke(); break;
      case 'flat': c.beginPath(); c.moveTo(x - 2.4 * u, y); c.lineTo(x + 2.4 * u, y + 0.1 * u); c.stroke(); break;
      case 'grin': openShape(4.0 * u, 1.8 * u, 0.0, 1, 0.0, 1.2); break;
      case 'laugh': openShape(3.8 * u, 3.4 * u, 0.0, 0.6, 0.55, 1.0); break;
      case 'o': openShape(1.9 * u, 2.4 * u, 1.0, 0, 0.4, 0); break;
      case 'frown': c.beginPath(); c.moveTo(x - 3.0 * u, y + 1.0 * u); c.quadraticCurveTo(x, y - 1.4 * u, x + 3.0 * u, y + 1.0 * u); c.stroke(); break;
      case 'angry': openShape(3.0 * u, 1.3 * u, -0.6, 1, 0, -0.6); break;
      // visemes (talking)
      case 'v_a': openShape(2.8 * u, 2.6 * u, 0.15 - smile * 0.15, 0.3, 0.5, smile); break;
      case 'v_i': openShape(3.4 * u, 1.1 * u, 0.1, 1, 0, smile * 0.8); break;
      case 'v_o': openShape(1.8 * u, 2.2 * u, 1.0, 0, 0.4, 0); break;
      case 'v_e': openShape(3.0 * u, 1.7 * u, 0.15, 0.6, 0.35, smile * 0.6); break;
      default: c.beginPath(); c.moveTo(x - 2.3 * u, y - 0.4 * u); c.quadraticCurveTo(x, y + 1.0 * u, x + 2.3 * u, y - 0.4 * u); c.stroke();   // small
    }
  }
  // ---------------------------------------------------------------- compose a state (cached per state key)
  layer(key, w, h, draw) {
    let cv = this.cache.get(key); if (cv) return cv;
    cv = document.createElement('canvas'); cv.width = w; cv.height = h; draw(cv.getContext('2d')); this.cache.set(key, cv); return cv;
  }
  render(state) {
    const key = JSON.stringify(state);
    if (key === this.key) return false;
    this.key = key;
    const S = this.S, F = this.F, c = this.ctx, E = F.eye, W = E.w * S;
    c.drawImage(this.base(), 0, 0);
    // brows + eyes share one cached layer per eye state; the mouth has its own
    const ex0 = this.px(-0.5), ey0 = this.py(0.75), lw = S, lh = S * 0.55;
    const eyeKey = 'e' + JSON.stringify([state.open, state.happy, state.lowLid, state.lidAngle, state.iris, state.gaze, state.tear]);
    const eyes = this.layer(eyeKey, lw, lh, (cc) => {
      cc.translate(-ex0, -ey0);
      for (const sx of [1, -1]) this.drawEye(cc, this.px(sx * E.x), this.py(E.y), W, sx, state);
    });
    const bk = JSON.stringify(state.brow);
    if (bk !== this.browKey) {
      this.browKey = bk; const bc = this.browCanvas.getContext('2d');
      bc.clearRect(0, 0, this.browCanvas.width, this.browCanvas.height); bc.save(); bc.translate(0, -this.py(BROW_TOP));
      for (const sx of [1, -1]) this.drawBrow(bc, this.px(sx * (E.x + 0.005)), this.py(F.browY), W * 0.95, sx, state.brow[0], state.brow[1]);
      bc.restore(); this.browTexture.needsUpdate = true;
    }
    c.drawImage(eyes, ex0, ey0);
    const my0 = this.py(F.mouthY + 0.09), mh = S * 0.18;
    const mouth = this.layer('m' + state.mouth + (state.smile || 0), S, mh, (cc) => { cc.translate(0, -my0); this.drawMouth(cc, state.mouth, state.smile || 0); });
    c.drawImage(mouth, 0, my0);
    this.texture.needsUpdate = true;
    if (this.cache.size > 48) { const first = this.cache.keys().next().value; this.cache.delete(first); }
    return true;
  }
  dispose() { this.texture.dispose(); this.browTexture.dispose(); this.cache.clear(); }
}
const BROW_TOP = 0.7, BROW_SPAN = 0.26;
function hexA(hex, a) { const n = parseInt(hex.slice(1), 16); return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`; }
function star(c, x, y, r) { c.beginPath(); for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2, rr = i % 2 ? r * 0.28 : r; c.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); } c.closePath(); c.fill(); }

// ------------------------------------------------------------------------------------------------ the face controller
// createFace({ face, colors, hu, pivot, quality }) -> { head (Mesh for the head bone), F, setExpression, talk, setGaze,
// blinkNow, update(dt), state, dispose }
export function createFace({ face = {}, colors = {}, hu, pivot, quality = 'medium', masc = 0 }) {
  const F = headForm(face);
  const size = quality === 'low' ? 256 : quality === 'high' ? 512 : 384;
  const col = { skin: colors.skin || SKIN[1], eyes: colors.eyes || EYES[2], hair: colors.hair || HAIR[1], lips: colors.lips || LIP[0], blush: colors.blush || BLUSH };
  const painter = new FacePainter(F, col, size, masc);
  const q = quality === 'low' ? 0.7 : quality === 'high' ? 1.2 : 1;
  const headGeo = headGeometry(F, hu, pivot, q);
  const earGeo = earGeometry(F, face.ears || 'round', hu, pivot);
  const geo = mergeSimple([headGeo, earGeo]);
  const mat = toonCharMat({ color: '#ffffff', map: painter.texture, name: 'face', shade: [0.9, 0.8, 0.8] });
  const head = new THREE.Mesh(geo, mat); head.name = 'head'; head.castShadow = true;
  // the brow decal: a small patch on the forehead, drawn after the hair and pushed towards the camera a little, so the
  // brows show through the fringe but never through the head itself
  const browGeo = browDecalGeometry(F, hu, pivot);
  const browMat = new THREE.MeshBasicMaterial({ map: painter.browTexture, transparent: true, alphaTest: 0.04, depthWrite: false });
  browMat.userData.uPush = { value: hu * 0.13 };
  browMat.onBeforeCompile = (sh) => { sh.uniforms.uPush = browMat.userData.uPush; sh.vertexShader = 'uniform float uPush;' + String.fromCharCode(10) + sh.vertexShader.replace('#include <project_vertex>', 'vec4 mvPosition = modelViewMatrix * vec4( transformed, 1.0 ); mvPosition.xyz += normalize( -mvPosition.xyz ) * uPush; gl_Position = projectionMatrix * mvPosition;'); };
  browMat.customProgramCacheKey = () => 'mlbrow';
  const brows = new THREE.Mesh(browGeo, browMat); brows.name = 'brows'; brows.renderOrder = 2; head.add(brows);
  // ---- state
  const S = { expr: 'neutral', weight: 1, talking: false, talkT: 0, viseme: 'closed', visT: 0, blinkT: 2 + Math.random() * 3, blinkPhase: -1, gaze: [0, 0], gazeTarget: [0, 0] };
  const baseMouth = face.mouth || 'small';
  function compose() {
    const e = EXPR[S.expr] || EXPR.neutral, w = S.weight;
    const st = { open: lerp(1, e.open ?? 1, w), brow: [e.brow[0] * w, e.brow[1] * w], mouth: e.mouth && w > 0.35 ? e.mouth : baseMouth };
    if (e.happy && w > 0.5) st.happy = 1;
    if (e.lowLid) st.lowLid = +(e.lowLid * w).toFixed(2);
    if (e.lidAngle) st.lidAngle = +(e.lidAngle * w).toFixed(2);
    if (e.iris) st.iris = +lerp(1, e.iris, w).toFixed(2);
    if (e.tear && w > 0.6) st.tear = 1;
    if (S.expr === 'smile' || S.expr === 'laugh') st.smile = 1;
    // blinking overrides the lids (not when the eyes are already closed happy arcs)
    if (S.blinkPhase >= 0 && !st.happy) { const b = S.blinkPhase; const k = b < 0.5 ? 1 - b * 2 : (b - 0.5) * 2; st.open = Math.min(st.open, k < 0.25 ? 0 : k < 0.7 ? 0.5 : 1) * (k < 0.25 ? 0 : 1); if (k >= 0.25 && k < 0.7) st.open = Math.min(st.open, 0.5); }
    if (S.expr === 'blink') st.open = 0;
    st.open = st.open < 0.12 ? 0 : +(Math.round(st.open * 10) / 10).toFixed(1);
    st.brow = st.brow.map((v) => +v.toFixed(3));
    if (S.talking) st.mouth = S.viseme === 'closed' ? (st.smile ? 'smile' : baseMouth) : 'v_' + S.viseme;
    if (S.talking && st.mouth === 'laugh') st.mouth = 'v_a';
    st.gaze = [Math.round(S.gaze[0] * 3) / 3, Math.round(S.gaze[1] * 2) / 2];
    return st;
  }
  const api = {
    head, F, painter, material: mat,
    setExpression(name, weight = 1) { S.expr = EXPR[name] ? name : 'neutral'; S.weight = clamp(weight, 0, 1); if (name === 'talk') api.talk(true); },
    talk(on) { S.talking = !!on; if (!on) S.viseme = 'closed'; },
    setGaze(x, y) { S.gazeTarget[0] = clamp(x, -1, 1); S.gazeTarget[1] = clamp(y, -1, 1); },
    blinkNow() { S.blinkPhase = 0; },
    get state() { return { ...S }; },
    update(dt) {
      // blinking: every 2-6 s, 0.16 s long, sometimes a double blink
      if (S.blinkPhase >= 0) { S.blinkPhase += dt / 0.16; if (S.blinkPhase >= 1) { S.blinkPhase = -1; S.blinkT = Math.random() < 0.15 ? 0.25 : 2 + Math.random() * 4; } }
      else { S.blinkT -= dt; if (S.blinkT <= 0 && S.expr !== 'laugh') S.blinkPhase = 0; }
      // talking: visemes change 8-12 times a second, with short closes between words
      if (S.talking) { S.visT -= dt; if (S.visT <= 0) { const r = Math.random(); S.viseme = r < 0.22 ? 'closed' : VISEMES[1 + Math.floor(Math.random() * 4)]; S.visT = 0.07 + Math.random() * 0.07; } }
      // eyes follow the gaze target quickly (saccade-like)
      for (let i = 0; i < 2; i++) S.gaze[i] += (S.gazeTarget[i] - S.gaze[i]) * Math.min(1, dt * 14);
      painter.render(compose());
    },
    dispose() { geo.dispose(); mat.dispose(); browGeo.dispose(); browMat.dispose(); painter.dispose(); },
  };
  painter.render(compose());
  return api;
}
function browDecalGeometry(F, hu, pivot) {
  const C = 16, R = 4, pos = [], uv = [], idx = [], v = new THREE.Vector3();
  const y0 = BROW_TOP - BROW_SPAN + 0.01, y1 = BROW_TOP - 0.01;
  for (let i = 0; i <= R; i++) for (let j = 0; j <= C; j++) {
    const y = lerp(y0, y1, i / R), th = Math.PI / 2 + lerp(-1.05, 1.05, j / C);
    headPoint(F, y, th, 0.003, v);
    pos.push((v.x - pivot[0]) * hu, (v.y - pivot[1]) * hu, (v.z - pivot[2]) * hu);
    uv.push(0.5 + v.x, (v.y - (BROW_TOP - BROW_SPAN)) / BROW_SPAN);
  }
  for (let i = 0; i < R; i++) for (let j = 0; j < C; j++) { const a = i * (C + 1) + j, b = a + 1, c = a + C + 1, d = c + 1; idx.push(a, c, b, b, c, d); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
// merge non-skinned geometries with position/normal/uv
export function mergeSimple(list) {
  const nl = list.map((g) => (g.index ? g.toNonIndexed() : g));
  let n = 0; nl.forEach((g) => (n += g.attributes.position.count));
  const P = new Float32Array(n * 3), N = new Float32Array(n * 3), U = new Float32Array(n * 2);
  let o = 0; for (const g of nl) { P.set(g.attributes.position.array, o * 3); N.set(g.attributes.normal.array, o * 3); U.set(g.attributes.uv.array, o * 2); o += g.attributes.position.count; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.BufferAttribute(U, 2));
  g.computeBoundingSphere(); return g;
}
