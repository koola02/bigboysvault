// MEADOWLIGHT — 3D thumbnails for the interface (Tutorial Part 12.6). Catalog and inventory cards show the real model,
// rendered once from the same recipe the game builds, in the same toon light, from a fixed three-quarter view.
//
//   const url = await furnitureThumb(id, { colors, material, size })   // a PNG data URL (cached)
//   thumbImg(id, opts) -> <img> that fills in when its picture is ready (a soft placeholder until then)
//
// One small offscreen renderer draws the queue one picture per frame (the game never stalls), and it is released
// (WebGL context freed) a few seconds after the queue empties, so it costs nothing while menus are closed.
import * as THREE from 'three';
import { SKY_KEYS } from '../core/palette.js';

const cache = new Map();          // key -> data URL
const waiting = new Map();        // key -> [resolve]
const queue = [];
let R = null, scene = null, cam = null, idleTimer = 0, running = false, mods = null;

async function deps() {
  if (!mods) {
    const [fu, ma] = await Promise.all([import('../build/furniture.js'), import('../core/materials.js')]);
    mods = { furnitureGeometry: fu.furnitureGeometry, BY_ID: fu.BY_ID, mlMat: ma.mlMat };
  }
  return mods;
}
function setup(size) {
  if (R) { if (R.domElement.width !== size) R.setSize(size, size, false); return; }
  R = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true, powerPreference: 'low-power' });
  R.setPixelRatio(1); R.setSize(size, size, false); R.outputColorSpace = THREE.SRGBColorSpace;
  R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 1.08; R.setClearColor(0x000000, 0);
  scene = new THREE.Scene();
  const day = SKY_KEYS.find((k) => k.h === 9) || SKY_KEYS[3];          // the game's midday light
  scene.add(new THREE.HemisphereLight(day.amb[0], day.amb[1], 1.35));
  const sun = new THREE.DirectionalLight(day.sun, 2.3); sun.position.set(3, 5, 4); scene.add(sun);
  cam = new THREE.PerspectiveCamera(30, 1, 0.01, 100);
}
function release() { if (!R) return; R.dispose(); R.forceContextLoss?.(); R = null; scene = null; }

export function furnitureThumb(id, { colors = null, material = null, size = 192 } = {}) {
  const key = `f|${id}|${material || ''}|${colors ? JSON.stringify(colors) : ''}|${size}`;
  if (cache.has(key)) return Promise.resolve(cache.get(key));
  return new Promise((res) => {
    if (waiting.has(key)) { waiting.get(key).push(res); return; }
    waiting.set(key, [res]); queue.push({ key, id, colors, material, size }); pump();
  });
}
export const cachedThumb = (id, { colors = null, material = null, size = 192 } = {}) => cache.get(`f|${id}|${material || ''}|${colors ? JSON.stringify(colors) : ''}|${size}`) || null;

async function pump() {
  if (running) return; running = true; clearTimeout(idleTimer);
  const m = await deps().catch(() => null);
  while (queue.length) {
    const job = queue.shift(); let url = '';
    if (m && m.BY_ID[job.id]) {
      try {
        setup(job.size);
        const geo = m.furnitureGeometry(job.id, { colors: job.colors, material: job.material });
        const mesh = new THREE.Mesh(geo, m.mlMat()); scene.add(mesh);
        geo.computeBoundingBox(); const bb = geo.boundingBox, c = bb.getCenter(new THREE.Vector3()), s = bb.getSize(new THREE.Vector3());
        const r = Math.max(0.15, s.length() / 2);
        const flat = m.BY_ID[job.id].placeOn === 'wall';           // wall pieces are seen from the front
        const yaw = flat ? 0.28 : 0.62, pitch = flat ? 0.12 : 0.42, d = r / Math.sin((30 * Math.PI) / 360) * 1.04;
        cam.position.set(c.x + Math.sin(yaw) * Math.cos(pitch) * d, c.y + Math.sin(pitch) * d, c.z + Math.cos(yaw) * Math.cos(pitch) * d);
        cam.lookAt(c); cam.updateProjectionMatrix();
        R.render(scene, cam); url = R.domElement.toDataURL('image/png');
        scene.remove(mesh);
      } catch (e) { console.warn('[meadowlight ui] thumbnail failed', job.id, e); }
    }
    cache.set(job.key, url);
    for (const res of waiting.get(job.key) || []) res(url);
    waiting.delete(job.key);
    await new Promise((r) => requestAnimationFrame(() => r()));      // one picture per frame
  }
  running = false; idleTimer = setTimeout(release, 4000);
}

// an <img> that fills in when ready
export function thumbImg(id, opts = {}) {
  const img = document.createElement('img'); img.alt = ''; img.decoding = 'async'; img.className = 'ml-thumb';
  const ready = cachedThumb(id, opts);
  if (ready) img.src = ready; else { img.style.opacity = '0'; furnitureThumb(id, opts).then((u) => { if (u) { img.src = u; img.style.transition = 'opacity .25s'; img.style.opacity = '1'; } }); }
  return img;
}
