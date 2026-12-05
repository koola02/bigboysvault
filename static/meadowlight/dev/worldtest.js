// World test (development): terrain + roads + water + sky with the real map, viewed from a chosen spot.
// viewer.html?mod=./worldtest.js&noground=1&cx=0&cz=0&yaw=0.6&pitch=0.35&dist=80&t=10   (cx/cz: the target on the map)
import * as THREE from 'three';
import { buildTerrain, buildTerrainMeshes, heightAt } from '../world/terrain.js';
import { buildRoads } from '../world/roads.js';
import { createWater } from '../world/water.js';
import { createSky } from '../world/sky.js';
export async function showcase(scene, ctx) {
  const t0 = performance.now();
  buildTerrain(); const t1 = performance.now();
  const quality = { terrainFar: 140, shadows: 2048, shadowSpan: 90, fogNear: 220, fogFar: 1100, stars: 900, clouds: 24 };
  buildTerrainMeshes(scene, quality); buildRoads(scene);
  const sky = createSky(scene, ctx.renderer, { quality }); const water = ctx.q.get('nowater') ? { update() {} } : createWater(scene, { quality });
  if (ctx.q.get('nodome')) sky.dome.visible = false;
  ctx.sun.visible = false; ctx.hemi.visible = false; scene.background = null;
  const q = ctx.q, cx = +(q.get('cx') || 0), cz = +(q.get('cz') || 0), yaw = +(q.get('yaw') || 0.6), pitch = +(q.get('pitch') || 0.35), dist = +(q.get('dist') || 80);
  const ty = heightAt(cx, cz) + 1.6, cam = ctx.camera;
  cam.position.set(cx + Math.sin(yaw) * Math.cos(pitch) * dist, ty + Math.sin(pitch) * dist, cz + Math.cos(yaw) * Math.cos(pitch) * dist); cam.lookAt(cx, ty, cz);
  cam.far = 3000; cam.updateProjectionMatrix();
  ctx.renderer.shadowMap.enabled = true; ctx.renderer.toneMapping = THREE.ACESFilmicToneMapping;
  sky.setHour(+(q.get('t') || 10)); if (q.get('w')) sky.setWeather(q.get('w'));
  const focus = new THREE.Vector3(cx, ty, cz);
  return { info: `terrain ${Math.round(t1 - t0)} ms, all ${Math.round(performance.now() - t0)} ms`, update(dt) { sky.update(dt, cam, focus); water.update(dt, sky); } };
}
