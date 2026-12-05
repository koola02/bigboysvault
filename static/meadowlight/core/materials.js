// MEADOWLIGHT — the material system (Tutorial Part 1.3). One stylized shader for (almost) everything:
//   * soft toon light: a smooth four-step ramp, so forms read clearly without harsh cel bands;
//   * the palette colour comes in per vertex, so one material draws a whole house, a tree or a sofa (one draw call);
//   * fine surface detail comes from ONE shared greyscale atlas (plaster, wood, planks, brick, stone, tiles, roof
//     tiles, shingles, fabric, bark, cobbles...), tiled in metres; it only shades the colour, so any colour works;
//   * a soft rim of light on the edge away from the light, like anime key art;
//   * windows and lamp shades glow at night (aEmit), with the warm lamp colour.
import * as THREE from 'three';
import { rng } from './noise.js';
import { LAMP } from './palette.js';

export const TEX = { plaster: 0, wood: 1, planks: 2, logs: 3, brick: 4, stone: 5, tile: 6, roofTile: 7, shingle: 8, fabric: 9,
  bark: 10, cobble: 11, granite: 12, leaf: 13, carpet: 14, metal: 15 };
const SCALE = [0.8, 1.5, 1.0, 1.0, 1.25, 0.8, 2.0, 1.25, 1.6, 4.0, 1.5, 1.2, 1.2, 1.0, 3.0, 1.0];   // tiles per metre
const STRENGTH = [0.18, 0.28, 0.32, 0.38, 0.4, 0.4, 0.3, 0.42, 0.38, 0.18, 0.45, 0.42, 0.25, 0.22, 0.16, 0.08];

export const U = {                                  // shared by every Meadowlight material (sky/day-night update them)
  uAtlas: { value: null }, uNight: { value: 0 }, uWarm: { value: new THREE.Color(LAMP.window) },
  uRim: { value: 0.35 }, uRimCol: { value: new THREE.Color('#fff4dc') },
};

// ---------------------------------------------------------------- the detail atlas (4 x 4 cells, 256 px each)
function makeAtlas() {
  const S = 256, cv = document.createElement('canvas'); cv.width = cv.height = S * 4; const x = cv.getContext('2d');
  x.fillStyle = '#c0c0c0'; x.fillRect(0, 0, S * 4, S * 4);
  const cell = (i, draw) => { const cx = (i % 4) * S, cy = Math.floor(i / 4) * S; x.save(); x.beginPath(); x.rect(cx, cy, S, S); x.clip(); x.translate(cx, cy); draw(x, rng(i * 97 + 5)); x.restore(); };
  const base = (c, v) => { c.fillStyle = `rgb(${v},${v},${v})`; c.fillRect(0, 0, S, S); };
  const speck = (c, r, n, lo, hi, sz = 2) => { for (let k = 0; k < n; k++) { const v = Math.round(lo + r() * (hi - lo)); c.fillStyle = `rgba(${v},${v},${v},0.5)`; c.fillRect(r() * S, r() * S, sz + r() * sz, sz + r() * sz); } };
  // tiles must wrap: draw shapes at x and x +- S
  const wrapRect = (c, X, Y, W, H) => { for (const dx of [-S, 0, S]) for (const dy of [-S, 0, S]) c.fillRect(X + dx, Y + dy, W, H); };
  const wrapRR = (c, X, Y, W, H, R) => { for (const dx of [-S, 0, S]) for (const dy of [-S, 0, S]) { c.beginPath(); c.roundRect(X + dx, Y + dy, W, H, R); c.fill(); } };
  cell(TEX.plaster, (c, r) => { base(c, 200); speck(c, r, 900, 170, 230, 3); speck(c, r, 200, 150, 200, 6); });
  cell(TEX.wood, (c, r) => { base(c, 190); for (let y = 0; y < S; y += 3) { const v = 170 + Math.round(30 * Math.sin(y * 0.21 + r() * 2)); c.fillStyle = `rgb(${v},${v},${v})`; c.fillRect(0, y, S, 2); } });
  cell(TEX.planks, (c, r) => { base(c, 196); for (let k = 0; k < 4; k++) { const y = k * 64; c.fillStyle = `rgb(${180 + Math.round(r() * 30)},${180},${180})`; wrapRect(c, 0, y + 3, S, 58); c.fillStyle = 'rgb(120,120,120)'; wrapRect(c, 0, y, S, 3); const jx = Math.round(r() * S); wrapRect(c, jx, y, 3, 64); } speck(c, r, 300, 160, 210, 2); });
  cell(TEX.logs, (c, r) => { base(c, 170); for (let k = 0; k < 4; k++) { const y = k * 64; const g = c.createLinearGradient(0, y, 0, y + 64); g.addColorStop(0, 'rgb(120,120,120)'); g.addColorStop(0.18, 'rgb(205,205,205)'); g.addColorStop(0.6, 'rgb(190,190,190)'); g.addColorStop(1, 'rgb(110,110,110)'); c.fillStyle = g; wrapRect(c, 0, y, S, 64); } speck(c, r, 200, 150, 200, 2); });
  cell(TEX.brick, (c, r) => { base(c, 150); for (let row = 0; row < 8; row++) for (let k = -1; k < 5; k++) { const v = 185 + Math.round(r() * 35); c.fillStyle = `rgb(${v},${v},${v})`; wrapRR(c, k * 64 + (row % 2) * 32 + 3, row * 32 + 3, 58, 26, 4); } });
  cell(TEX.stone, (c, r) => { base(c, 140); for (let k = 0; k < 26; k++) { const v = 175 + Math.round(r() * 50); c.fillStyle = `rgb(${v},${v},${v})`; wrapRR(c, r() * S, r() * S, 40 + r() * 50, 30 + r() * 40, 12); } speck(c, r, 300, 150, 220, 2); });
  cell(TEX.tile, (c, r) => { base(c, 160); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { const v = 205 + Math.round(r() * 25); c.fillStyle = `rgb(${v},${v},${v})`; c.fillRect(i * 64 + 2, j * 64 + 2, 60, 60); } });
  cell(TEX.roofTile, (c, r) => { base(c, 150); for (let row = 0; row < 6; row++) for (let k = -1; k < 6; k++) { const v = 180 + Math.round(r() * 40), X = k * 48 + (row % 2) * 24, Y = row * 43; const g = c.createLinearGradient(0, Y, 0, Y + 43); g.addColorStop(0, `rgb(${v - 40},${v - 40},${v - 40})`); g.addColorStop(0.35, `rgb(${v},${v},${v})`); g.addColorStop(1, `rgb(${v - 15},${v - 15},${v - 15})`); c.fillStyle = g; wrapRR(c, X + 2, Y, 44, 43, 14); } });
  cell(TEX.shingle, (c, r) => { base(c, 140); for (let row = 0; row < 8; row++) for (let k = -1; k < 9; k++) { const v = 175 + Math.round(r() * 45); c.fillStyle = `rgb(${v},${v},${v})`; wrapRR(c, k * 32 + (row % 2) * 16 + 1, row * 32 + 2, 30, 30, 3); } });
  cell(TEX.fabric, (c, r) => { base(c, 200); for (let k = 0; k < S; k += 4) { c.fillStyle = 'rgba(170,170,170,0.5)'; c.fillRect(k, 0, 1, S); c.fillRect(0, k, S, 1); } speck(c, r, 400, 180, 220, 1); });
  cell(TEX.bark, (c, r) => { base(c, 160); for (let k = 0; k < 40; k++) { const X = r() * S, v = 110 + Math.round(r() * 40); c.fillStyle = `rgb(${v},${v},${v})`; c.beginPath(); c.ellipse(X, r() * S, 3 + r() * 4, 20 + r() * 40, 0, 0, Math.PI * 2); c.fill(); } speck(c, r, 400, 150, 210, 2); });
  cell(TEX.cobble, (c, r) => { base(c, 120); for (let i = 0; i < 6; i++) for (let j = 0; j < 6; j++) { const v = 175 + Math.round(r() * 45); c.fillStyle = `rgb(${v},${v},${v})`; wrapRR(c, i * 43 + (j % 2) * 21 + 3, j * 43 + 3, 37, 37, 12); } });
  cell(TEX.granite, (c, r) => { base(c, 195); speck(c, r, 2500, 140, 235, 2); for (let i = 0; i < 2; i++) { c.fillStyle = 'rgb(150,150,150)'; c.fillRect(i * 128, 0, 2, S); c.fillRect(0, i * 128, S, 2); } });
  cell(TEX.leaf, (c, r) => { base(c, 200); for (let k = 0; k < 160; k++) { const v = 160 + Math.round(r() * 70); c.fillStyle = `rgb(${v},${v},${v})`; c.beginPath(); c.ellipse(r() * S, r() * S, 6 + r() * 6, 3 + r() * 3, r() * 3, 0, Math.PI * 2); c.fill(); } });
  cell(TEX.carpet, (c, r) => { base(c, 205); speck(c, r, 3000, 185, 225, 1); });
  cell(TEX.metal, (c, r) => { const g = c.createLinearGradient(0, 0, S, S); g.addColorStop(0, 'rgb(215,215,215)'); g.addColorStop(1, 'rgb(190,190,190)'); c.fillStyle = g; c.fillRect(0, 0, S, S); });
  const t = new THREE.CanvasTexture(cv); t.flipY = false; t.colorSpace = THREE.NoColorSpace;   // rows addressed top-down, as drawn t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  t.anisotropy = 4; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; return t;
}
let ramp = null;
export function toonRamp() {
  if (ramp) return ramp;
  const d = new Uint8Array([120, 120, 120, 255, 168, 168, 168, 255, 214, 214, 214, 255, 255, 255, 255, 255]);   // shade .. lit
  ramp = new THREE.DataTexture(d, 4, 1, THREE.RGBAFormat); ramp.minFilter = ramp.magFilter = THREE.LinearFilter; ramp.needsUpdate = true; return ramp;
}

const cache = new Map();
// the Meadowlight material. opts: { side, alphaTest, transparent, opacity, flat, rim, name }
export function mlMat(opts = {}) {
  const key = JSON.stringify(opts); if (cache.has(key)) return cache.get(key);
  if (!U.uAtlas.value) U.uAtlas.value = makeAtlas();
  const m = new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: toonRamp(), side: opts.side ?? THREE.FrontSide, transparent: !!opts.transparent, opacity: opts.opacity ?? 1 });
  if (opts.flat) m.flatShading = true;
  m.name = opts.name || 'ml';
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U, { uScale: { value: SCALE }, uStr: { value: STRENGTH } });
    sh.vertexShader = 'attribute float aTex;\nattribute float aEmit;\nvarying float vTex;\nvarying float vEmit;\nvarying vec2 vUvM;\n' +
      sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n  vTex = aTex; vEmit = aEmit; vUvM = uv;');
    sh.fragmentShader = 'uniform sampler2D uAtlas;\nuniform float uNight, uRim, uScale[16], uStr[16];\nuniform vec3 uWarm, uRimCol;\nvarying float vTex;\nvarying float vEmit;\nvarying vec2 vUvM;\n' +
      sh.fragmentShader
        .replace('#include <color_fragment>', `#include <color_fragment>
  if (vTex > -0.5) {
    float ti = floor(vTex + 0.5); int ii = int(ti); vec2 cell = vec2(mod(ti, 4.0), floor(ti / 4.0));
    vec2 tu = vUvM * uScale[ii];
    vec2 au = (cell + 0.004 + fract(tu) * 0.992) / 4.0;
    float d = textureGrad(uAtlas, au, dFdx(tu) / 4.0, dFdy(tu) / 4.0).r;
    diffuseColor.rgb *= 1.0 + (d - 0.78) * uStr[ii] * 1.6;
  }`)
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n  totalEmissiveRadiance += uWarm * vEmit * (0.12 + 1.35 * uNight);')
        .replace('#include <opaque_fragment>', `{ vec3 vd = normalize(vViewPosition); float fr = pow(1.0 - clamp(dot(normal, vd), 0.0, 1.0), 3.0);
  outgoingLight += uRimCol * fr * uRim * (0.35 + 0.65 * (1.0 - uNight)) * diffuseColor.rgb; }
#include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => 'ml' + (opts.flat ? 'f' : '');
  cache.set(key, m); return m;
}
// a plain coloured toon material (for things that carry no vertex colours: UI previews, effects)
export function plainMat(hex, opts = {}) {
  return new THREE.MeshToonMaterial({ color: new THREE.Color(hex), gradientMap: toonRamp(), ...opts });
}
