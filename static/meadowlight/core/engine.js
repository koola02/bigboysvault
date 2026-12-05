// MEADOWLIGHT — the engine: quality tiers, the renderer, the frame loop, the local light manager and performance stats
// (Tutorial Parts 1.3, 15). Quality is chosen from the device and can be changed in Settings; every system reads the
// same numbers (shadow size, fog, view distances, vegetation density, how many real lights may shine at once).
import * as THREE from 'three';

export const QUALITY = {
  low:    { name: 'Low',    pixelRatio: 1.0,  shadows: 0,    shadowSpan: 0,  fogNear: 120, fogFar: 520,  terrainFar: 150,  vegDensity: 0.55, vegFar: 170, lod1At: 40, grassRadius: 0,  lights: 4,  stars: 400, clouds: 14, rain: 600,  buildingFar: 260, npcFar: 70,  aa: false },
  medium: { name: 'Medium', pixelRatio: 1.5,  shadows: 1024, shadowSpan: 55, fogNear: 180, fogFar: 760,  terrainFar: 200, vegDensity: 0.8, vegFar: 220, lod1At: 55, grassRadius: 22, lights: 8,  stars: 800, clouds: 22, rain: 1200, buildingFar: 380, npcFar: 110, aa: true },
  high:   { name: 'High',   pixelRatio: 2.0,  shadows: 2048, shadowSpan: 75, fogNear: 240, fogFar: 1100, terrainFar: 260, vegDensity: 1.1,  vegFar: 300, lod1At: 90, grassRadius: 32, lights: 12, stars: 1000, clouds: 26, rain: 1600, buildingFar: 560, npcFar: 160, aa: true },
};
export function pickQuality(saved) {
  if (saved && QUALITY[saved]) return saved;
  const touch = matchMedia('(pointer: coarse)').matches, mem = navigator.deviceMemory || 4, cores = navigator.hardwareConcurrency || 4;
  if (touch && (mem <= 3 || cores <= 4)) return 'low';
  if (touch) return 'medium';
  return mem >= 8 && cores >= 8 ? 'high' : 'medium';
}

export function createEngine(host, qualityKey) {
  const Q = { ...QUALITY[qualityKey], key: qualityKey };
  const renderer = new THREE.WebGLRenderer({ antialias: Q.aa, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, Q.pixelRatio));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.08;
  renderer.shadowMap.enabled = Q.shadows > 0; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.shadowMap.autoUpdate = true;
  host.append(renderer.domElement);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 2600);
  const resize = () => { const w = host.clientWidth || innerWidth, h = host.clientHeight || innerHeight; renderer.setSize(w, h); camera.aspect = w / Math.max(1, h); camera.updateProjectionMatrix(); };
  addEventListener('resize', resize); resize();
  // performance stats: frame time, an fps average, draw calls, triangles, JS heap (where the browser tells it)
  const stats = { fps: 60, ms: 16, calls: 0, tris: 0, heap: 0, frames: 0 };
  return { renderer, scene, camera, Q, resize, stats,
    render() { renderer.render(scene, camera); stats.calls = renderer.info.render.calls; stats.tris = renderer.info.render.triangles; },
    tick(dt) { stats.frames++; stats.ms += (dt * 1000 - stats.ms) * 0.05; stats.fps = Math.round(1000 / Math.max(1, stats.ms)); if (performance.memory && stats.frames % 120 === 0) stats.heap = Math.round(performance.memory.usedJSHeapSize / 1048576); },
  };
}

// ---------------------------------------------------------------- the light manager (Part 4.4)
// Every light source in the world registers here: street lamps, building exterior lanterns, lit windows' room lights,
// interior room lamps and furniture lamps. A small pool of real three.js PointLights (Q.lights) is given each frame-
// slice to the sources nearest the player that are switched on (lamps at night; rooms when you are inside or near),
// and their intensity eases in and out, so the nearest fixtures truly light the ground, walls, furniture and people.
export function createLights(scene, Q) {
  const pool = [], sources = [];
  for (let i = 0; i < Q.lights; i++) { const l = new THREE.PointLight(0xffc47a, 0, 12, 1.6); l.castShadow = false; scene.add(l); pool.push({ light: l, src: null, cur: 0 }); }
  let acc = 0;
  const P = new THREE.Vector3();
  return {
    add(src) { // { x, y, z, color, range, intensity, kind: 'street'|'exterior'|'room'|'lamp', on(night, ctx) -> 0..1, building? }
      src.intensity ??= src.kind === 'street' ? 6 : src.kind === 'room' ? 2.2 : 2.5; src.range ??= src.kind === 'street' ? 14 : 9; sources.push(src); return src;
    },
    remove(pred) { for (let i = sources.length - 1; i >= 0; i--) if (pred(sources[i])) sources.splice(i, 1); for (const p of pool) if (p.src && !sources.includes(p.src)) p.src = null; },
    get count() { return sources.length; },
    update(dt, focus, night, ctx) {
      acc += dt; P.copy(focus);
      if (acc > 0.25) {
        acc = 0;
        const want = [];
        for (const s of sources) { const on = s.on ? s.on(night, ctx) : night > 0.35 ? 1 : 0; if (on <= 0.01) continue; const d = (s.x - P.x) ** 2 + (s.y - P.y) ** 2 * 4 + (s.z - P.z) ** 2; if (d < 120 * 120) want.push([d, s, on]); }
        want.sort((a, b) => a[0] - b[0]); const top = want.slice(0, pool.length).map((w) => w[1]);
        for (const p of pool) if (p.src && !top.includes(p.src)) p.src = null;           // lights that are no longer needed fade out
        for (const s of top) if (!pool.some((p) => p.src === s)) { const free = pool.find((p) => !p.src && p.cur < 0.05) || pool.find((p) => !p.src); if (free) { free.src = s; free.light.position.set(s.x, s.y, s.z); free.light.color.set(s.color); free.light.distance = s.range; } }
      }
      for (const p of pool) {
        const target = p.src ? (p.src.on ? p.src.on(night, ctx) : night > 0.35 ? 1 : 0) * p.src.intensity : 0;
        p.cur += (target - p.cur) * Math.min(1, dt * 3); p.light.intensity = p.cur;   // never toggle visibility: a change in the number of lights recompiles every material
      }
    },
  };
}
