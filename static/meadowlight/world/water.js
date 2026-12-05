// MEADOWLIGHT — water (Tutorial Part 4.1): the lake, the pond, the river, the stream, the sea and its beach, the
// swimming cove, the waterfall and the plaza fountain. One stylized water shader: clear turquoise in the shallows,
// deeper blue further out (from the real depth under each point), soft ripples, a gentle sun glint, foam where the water
// meets the shore (moving with the waves), streaks that flow downstream on the river, and the night sky's colour after dark.
import * as THREE from 'three';
import { WATER, CREAM, ROCK, WALL, hexToLin } from '../core/palette.js';
import { lathe, softCyl, finish, merge, place, blob, sphere } from '../core/geom.js';
import { mlMat, TEX } from '../core/materials.js';
import { rng, clamp } from '../core/noise.js';
import { LAKE, POND, RIVER, STREAM, WATERFALL, FOUNTAIN, SWIM, COAST, WORLD } from './layout.js';
import { heightAt, waterLevelAt, coastZ, curves, riverLevel, streamLevel, TU } from './terrain.js';
import { sampleCurve } from './splines.js';

export const WU = {
  uTime: { value: 0 }, uShallow: { value: new THREE.Color(WATER.shallow) }, uDeep: { value: new THREE.Color(WATER.deep) },
  uFoam: { value: new THREE.Color(WATER.foam) }, uSunDir: { value: new THREE.Vector3(0, 1, 0) }, uSunCol: { value: new THREE.Color(1, 1, 1) },
  uSky: { value: new THREE.Color('#bfe3fb') }, uNight: { value: 0 }, uNoise: TU.uNoise,
};
function waterMaterial({ sea = false, flowing = false } = {}) {
  return new THREE.ShaderMaterial({
    uniforms: Object.assign(THREE.UniformsUtils.clone(THREE.UniformsLib.fog), WU), transparent: true, depthWrite: false, fog: true,
    vertexShader: `attribute float aDepth; attribute vec2 aFlow; uniform float uTime;
varying float vDepth; varying vec2 vFlow; varying vec3 vWP; varying vec3 vView;
#include <fog_pars_vertex>
void main(){
  vec3 p = position; vDepth = aDepth; vFlow = aFlow;
  ${sea ? 'p.y += (sin(p.x * 0.09 + uTime * 0.9) * 0.12 + sin(p.z * 0.13 - uTime * 1.1) * 0.1) * smoothstep(0.0, 3.0, aDepth);' : ''}
  vec4 wp = modelMatrix * vec4(p, 1.0); vWP = wp.xyz; vView = cameraPosition - wp.xyz;
  vec4 mvPosition = viewMatrix * wp; gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`,
    fragmentShader: `uniform float uTime, uNight; uniform vec3 uShallow, uDeep, uFoam, uSunDir, uSunCol, uSky; uniform sampler2D uNoise;
varying float vDepth; varying vec2 vFlow; varying vec3 vWP; varying vec3 vView;
#include <fog_pars_fragment>
void main(){
  vec2 p = vWP.xz; float t = uTime;
  vec2 fl = vFlow * t;
  vec4 n1 = texture2D(uNoise, p / 11.0 + vec2(0.012, 0.008) * t - fl / 11.0);
  vec4 n2 = texture2D(uNoise, p / 4.3 - vec2(0.02, -0.013) * t - fl / 4.3);
  vec3 nrm = normalize(vec3((n1.r - 0.5) * 0.5 + (n2.g - 0.5) * 0.35, 1.0, (n1.g - 0.5) * 0.5 + (n2.r - 0.5) * 0.35));
  vec3 V = normalize(vView);
  float d = max(vDepth, 0.0);
  vec3 col = mix(uShallow, uDeep, smoothstep(0.2, 4.5, d));
  float fres = pow(1.0 - max(dot(V, nrm), 0.0), 4.0);
  col = mix(col, uSky, fres * 0.55);
  vec3 H = normalize(uSunDir + V); float sp = pow(max(dot(nrm, H), 0.0), 220.0);
  col += uSunCol * smoothstep(0.35, 0.6, sp) * 0.9 * (1.0 - uNight);                 // a soft toon glint
  // ripple light bands (anime water)
  float band = smoothstep(0.62, 0.7, n2.b) * 0.08 * (1.0 - uNight);
  col += band;
  // the shore's foam, moving with small waves; the river's flowing streaks
  float wave = 0.5 + 0.5 * sin(t * 1.4 + n1.b * 6.0 + p.x * 0.05);
  float foam = 1.0 - smoothstep(0.03, 0.22 + 0.16 * wave, d + (n2.a - 0.5) * 0.12);
  float streak = length(vFlow) > 0.01 ? smoothstep(0.72, 0.8, texture2D(uNoise, vec2(p.x, p.y) / vec2(2.0, 2.0) - fl * 0.5).a) * 0.35 : 0.0;
  col = mix(col, uFoam, clamp(foam * 0.85 + streak, 0.0, 1.0));
  col *= mix(1.0, 0.55, uNight);
  float a = mix(0.5, 0.93, smoothstep(0.0, 1.4, d)) ;
  a = max(a, foam * 0.9);
  gl_FragColor = vec4(col, a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
}`,
  });
}

function waterGeometry(build) {
  const pos = [], depth = [], flow = [], idx = [];
  build({ pos, depth, flow, idx });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aDepth', new THREE.Float32BufferAttribute(depth, 1));
  g.setAttribute('aFlow', new THREE.Float32BufferAttribute(flow, 2)); g.setIndex(idx); g.computeBoundingSphere(); return g;
}
// a flat surface over a region at a level: a grid, keeping only cells where the ground is under the water
function surfaceGrid(x0, z0, x1, z1, step, level, inside) {
  return waterGeometry(({ pos, depth, flow, idx }) => {
    const nx = Math.ceil((x1 - x0) / step) + 1, nz = Math.ceil((z1 - z0) / step) + 1, keep = new Int32Array(nx * nz).fill(-1);
    const at = (i, j) => { const k = j * nx + i; if (keep[k] >= 0) return keep[k]; const x = x0 + i * step, z = z0 + j * step; keep[k] = pos.length / 3; pos.push(x, level, z); depth.push(level - heightAt(x, z)); flow.push(0, 0); return keep[k]; };
    for (let j = 0; j < nz - 1; j++) for (let i = 0; i < nx - 1; i++) {
      const xs = [x0 + i * step, x0 + (i + 1) * step], zs = [z0 + j * step, z0 + (j + 1) * step];
      let wet = false; for (const x of xs) for (const z of zs) if (inside(x, z) && heightAt(x, z) < level + 0.05) wet = true;
      if (!wet) continue;
      const a = at(i, j), b = at(i + 1, j), c = at(i, j + 1), d = at(i + 1, j + 1); idx.push(a, c, b, b, c, d);
    }
  });
}
function ribbon(points, levelOf, extra = 1.5, flowSpeed = 0.35) {
  const P = sampleCurve(points, { step: 2 });
  return waterGeometry(({ pos, depth, flow, idx }) => {
    const cols = 5;
    P.forEach((q, i) => {
      const half = q.w / 2 + extra, lvl = levelOf(q.s), nx = -q.dz, nz = q.dx;
      for (let c = 0; c < cols; c++) { const u = (c / (cols - 1)) * 2 - 1, x = q.x + nx * half * u, z = q.z + nz * half * u; pos.push(x, lvl, z); depth.push(lvl - heightAt(x, z)); flow.push(q.dx * flowSpeed, q.dz * flowSpeed); }
      if (i > 0) for (let c = 0; c < cols - 1; c++) { const a = (i - 1) * cols + c, b = a + 1, d = i * cols + c, e = d + 1; idx.push(a, b, d, b, e, d); }
    });
  });
}

export function createWater(scene, { quality }) {
  const group = new THREE.Group(); group.name = 'water'; scene.add(group);
  const still = waterMaterial(), sea = waterMaterial({ sea: true }), flowing = waterMaterial({ flowing: true });
  const add = (g, m, name) => { const mesh = new THREE.Mesh(g, m); mesh.name = name; mesh.renderOrder = 2; group.add(mesh); return mesh; };
  // the lake and the pond
  add(surfaceGrid(LAKE.x - LAKE.rx * 1.4, LAKE.z - LAKE.rz * 1.4, LAKE.x + LAKE.rx * 1.4, LAKE.z + LAKE.rz * 1.4, 2, LAKE.level, (x, z) => waterLevelAt(x, z) === LAKE.level), still, 'lake');
  add(surfaceGrid(POND.x - POND.r * 1.5, POND.z - POND.r * 1.5, POND.x + POND.r * 1.5, POND.z + POND.r * 1.5, 1, POND.level, (x, z) => Math.hypot(x - POND.x, z - POND.z) < POND.r * 1.3), still, 'pond');
  // the river and the stream (flowing)
  add(ribbon(RIVER, riverLevel, 1.6, 0.45), flowing, 'river');
  add(ribbon(STREAM, streamLevel, 1.2, 0.35), flowing, 'stream');
  // the sea: a fine band along the beach (foam needs the real depth), then a coarse plane to the horizon
  add(surfaceGrid(-WORLD.outer, COAST.z - 40, WORLD.outer, COAST.z + 90, 4, 0, (x, z) => z > coastZ(x) - 6), sea, 'sea-near');
  add(waterGeometry(({ pos, depth, flow, idx }) => {
    const R = 1600, z0 = COAST.z + 86; const pts = [[-R, z0], [R, z0], [-R, R], [R, R]];
    for (const [x, z] of pts) { pos.push(x, -0.02, z); depth.push(8); flow.push(0, 0); } idx.push(0, 2, 1, 1, 2, 3);
  }), sea, 'sea-far');
  // ---------------------------------------------------------------- the waterfall: a falling sheet, a lip, foam and mist
  const W = WATERFALL, fallU = { uTime: WU.uTime };
  const fallMat = new THREE.ShaderMaterial({
    uniforms: Object.assign(THREE.UniformsUtils.clone(THREE.UniformsLib.fog), fallU, { uNoise: TU.uNoise, uNight: WU.uNight }), transparent: true, depthWrite: false, fog: true, side: THREE.DoubleSide,
    vertexShader: 'varying vec2 vUv; varying vec3 vWP;\n#include <fog_pars_vertex>\nvoid main(){ vUv = uv; vec4 wp = modelMatrix * vec4(position,1.0); vWP = wp.xyz; vec4 mvPosition = viewMatrix * wp; gl_Position = projectionMatrix * mvPosition;\n#include <fog_vertex>\n}',
    fragmentShader: `uniform float uTime, uNight; uniform sampler2D uNoise; varying vec2 vUv; varying vec3 vWP;
#include <fog_pars_fragment>
void main(){
  float s = texture2D(uNoise, vec2(vUv.x * 3.0, vUv.y * 0.6 + uTime * 0.9)).r;
  float s2 = texture2D(uNoise, vec2(vUv.x * 7.0 + 0.3, vUv.y * 1.4 + uTime * 1.6)).g;
  vec3 col = mix(vec3(0.42, 0.78, 0.86), vec3(0.95, 0.99, 1.0), smoothstep(0.45, 0.75, s * 0.6 + s2 * 0.5));
  float edge = smoothstep(0.0, 0.12, vUv.x) * smoothstep(1.0, 0.88, vUv.x);
  col *= mix(1.0, 0.6, uNight);
  gl_FragColor = vec4(col, (0.78 + 0.2 * s2) * edge);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
}` });
  {
    const pos = [], uv = [], idx = [], rows = 14, cols = 6, topY = heightAt(W.x + 6, W.z) + 0.1, botY = W.bottom;
    for (let r = 0; r <= rows; r++) {
      const t = r / rows, y = topY + (botY - topY) * t, out = 3.2 * Math.sin(t * Math.PI * 0.5) * (1 - t * 0.3) + 0.6;   // the sheet arcs out from the cliff
      for (let c = 0; c <= cols; c++) { const u = c / cols, zz = W.z + (u - 0.5) * W.width * (1 + t * 0.15); pos.push(W.x + 1.5 - out - 0.8, y, zz); uv.push(u, t * 3); }
    }
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) { const a = r * (cols + 1) + c, b = a + 1, d = a + cols + 1, e = d + 1; idx.push(a, d, b, b, d, e); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeBoundingSphere();
    const m = new THREE.Mesh(g, fallMat); m.name = 'waterfall'; m.renderOrder = 3; group.add(m);
  }
  // the mist: soft round puffs that rise and fade at the foot of the falls (one instanced mesh)
  const mistN = 26, mistMat = new THREE.MeshBasicMaterial({ color: CREAM, transparent: true, opacity: 0.32, depthWrite: false, fog: true });
  const mist = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 2), mistMat, mistN); mist.name = 'mist'; group.add(mist);
  const mr = rng(11), mistP = Array.from({ length: mistN }, () => ({ x: W.x - 3 - mr() * 6, z: W.z + (mr() - 0.5) * W.width, ph: mr(), s: 1 + mr() * 1.6 }));
  // rocks round the falls' pool and on the lip
  const rockParts = [];
  for (let i = 0; i < 14; i++) { const a = (i / 14) * Math.PI * 2, r = 9 + mr() * 3, x = W.x - 8 + Math.cos(a) * r * 0.7, z = W.z + Math.sin(a) * r; if (Math.cos(a) > 0.6) continue; rockParts.push(place(finish(blob(0.9 + mr() * 1.2, 1, { seed: i + 40, amp: 0.25, sy: 0.6 }), ROCK[i % 4], { tex: TEX.stone }), { x, y: heightAt(x, z) + 0.2, z })); }
  for (let i = 0; i < 5; i++) { const z = W.z + (i / 4 - 0.5) * (W.width + 3); rockParts.push(place(finish(blob(1.1, 1, { seed: i + 90, amp: 0.2, sy: 0.55 }), ROCK[(i + 1) % 4], { tex: TEX.stone }), { x: W.x + 2, y: heightAt(W.x + 6, W.z) + 0.1, z })); }
  const rocks = new THREE.Mesh(merge(rockParts), mlMat()); rocks.castShadow = true; rocks.receiveShadow = true; group.add(rocks);
  // ---------------------------------------------------------------- the plaza fountain: two stone tiers, water, jets
  const F = FOUNTAIN, fy = heightAt(F.x, F.z), stone = WALL.stone;
  const basinProfile = [[0, 0], [F.r, 0], [F.r + 0.25, 0.08], [F.r + 0.3, 0.55], [F.r + 0.05, 0.62], [F.r - 0.25, 0.6], [F.r - 0.3, 0.2], [0, 0.18]];
  const fparts = [
    finish(lathe(basinProfile, 40), stone, { tex: TEX.stone }),
    place(finish(lathe([[0, 0], [0.55, 0], [0.42, 0.3], [0.34, 1.2], [0.4, 1.4], [0, 1.4]], 24), stone, { tex: TEX.stone }), { y: 0.15 }),
    place(finish(lathe([[0, 0], [1.4, 0.05], [1.55, 0.25], [1.35, 0.32], [0.3, 0.28], [0, 0.3]], 32), stone, { tex: TEX.stone }), { y: 1.5 }),
    place(finish(lathe([[0, 0], [0.22, 0], [0.16, 0.5], [0.24, 0.62], [0, 0.66]], 16), stone, { tex: TEX.stone }), { y: 1.78 }),
  ];
  const fountain = new THREE.Mesh(merge(fparts), mlMat()); fountain.position.set(F.x, fy, F.z); fountain.castShadow = fountain.receiveShadow = true; group.add(fountain);
  const pool = (r, y) => waterGeometry(({ pos, depth, flow, idx }) => { const n = 40; pos.push(0, y, 0); depth.push(0.5); flow.push(0, 0); for (let i = 0; i <= n; i++) { const a = (i / n) * Math.PI * 2; pos.push(Math.cos(a) * r, y, Math.sin(a) * r); depth.push(0.06); flow.push(0, 0); if (i) idx.push(0, i + 1, i); } });
  const fw1 = add(pool(F.r - 0.28, 0.45), still, 'fountain-water'); fw1.position.set(F.x, fy, F.z);
  const fw2 = add(pool(1.3, 0.27), still, 'fountain-water2'); fw2.position.set(F.x, fy + 1.5, F.z);
  // the jets: droplets on arcs from the top bowl's rim (one Points draw)
  const jetN = 360, jp = new Float32Array(jetN * 3), jd = new Float32Array(jetN * 2), jr = rng(4);
  for (let i = 0; i < jetN; i++) { jd[i * 2] = jr() * Math.PI * 2; jd[i * 2 + 1] = jr(); }
  const jg = new THREE.BufferGeometry(); jg.setAttribute('position', new THREE.BufferAttribute(jp, 3)); jg.setAttribute('aD', new THREE.BufferAttribute(jd, 2));
  const jetMat = new THREE.ShaderMaterial({ uniforms: { uTime: WU.uTime, uNight: WU.uNight }, transparent: true, depthWrite: false,
    vertexShader: 'attribute vec2 aD; uniform float uTime; varying float vA; void main(){ float t = fract(aD.y + uTime * 0.55); float a = aD.x; float top = step(0.5, fract(aD.y * 7.0)); vec3 p; if (top > 0.5) { float r = 0.15 + t * 1.1; p = vec3(cos(a) * r, 2.45 + t * 0.9 - t * t * 2.2, sin(a) * r); } else { float r = 1.35 + t * 1.6; p = vec3(cos(a) * r, 1.65 + t * 0.6 - t * t * 2.2, sin(a) * r); } vA = 1.0 - t * 0.5; vec4 mv = modelViewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = 26.0 / -mv.z; }',
    fragmentShader: 'uniform float uNight; varying float vA; void main(){ float d = length(gl_PointCoord - 0.5); gl_FragColor = vec4(mix(vec3(0.85,0.96,1.0), vec3(0.45,0.55,0.7), uNight), smoothstep(0.5, 0.2, d) * 0.85 * vA); }' });
  const jets = new THREE.Points(jg, jetMat); jets.position.set(F.x, fy, F.z); jets.frustumCulled = false; group.add(jets);
  // ---------------------------------------------------------------- the swimming cove's buoy line
  const buoys = [];
  for (let i = 0; i < 22; i++) { const a = Math.PI * (0.05 + 0.9 * i / 21), x = SWIM.x + Math.cos(a) * SWIM.r, z = SWIM.z + Math.sin(a) * SWIM.r * 0.8; buoys.push(place(finish(sphere(0.32, 10), i % 2 ? '#f3f0e8' : '#ef7a6a'), { x, y: 0.12, z })); }
  const buoyMesh = new THREE.Mesh(merge(buoys), mlMat()); buoyMesh.name = 'buoys'; group.add(buoyMesh);

  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(), s3 = new THREE.Vector3();
  return {
    group,
    update(dt, sky) {
      WU.uTime.value += dt;
      if (sky) { WU.uSunDir.value.copy(sky.state.sunDir); WU.uSunCol.value.copy(sky.sun.color); WU.uSky.value.copy(sky.dome.material.uniforms.uHor.value).lerp(sky.dome.material.uniforms.uZen.value, 0.35); WU.uNight.value = sky.night; }
      const t = WU.uTime.value;
      mistP.forEach((p, i) => { const k = (t * 0.25 + p.ph) % 1, s = p.s * (0.6 + k * 1.2); mist.setMatrixAt(i, m4.compose(v.set(p.x - k * 2, W.bottom + 0.4 + k * 3.5, p.z), q, s3.setScalar(s * (1 - k * 0.3)))); });
      mist.instanceMatrix.needsUpdate = true; mistMat.opacity = 0.3 * (1 - WU.uNight.value * 0.5);
    },
  };
}
// what kind of water is near a point and how far (for audio and fishing)
export function waterNear(x, z) {
  const W = WATERFALL; const df = Math.hypot(x - W.x, z - W.z); if (df < 60) return { kind: 'falls', distance: df };
  if (Math.hypot(x - FOUNTAIN.x, z - FOUNTAIN.z) < 25) return { kind: 'fountain', distance: Math.hypot(x - FOUNTAIN.x, z - FOUNTAIN.z) };
  const ds = coastZ(x) - z; if (ds < 60) return { kind: 'sea', distance: Math.max(0, ds) };
  for (const n of curves.near(x, z, 30)) if (n.data.kind === 'river' || n.data.kind === 'stream') return { kind: 'river', distance: n.d };
  const dl = Math.hypot((x - LAKE.x) / LAKE.rx, (z - LAKE.z) / LAKE.rz); if (dl < 1.8) return { kind: 'lake', distance: Math.max(0, (dl - 1) * LAKE.rx) };
  return null;
}
