// MEADOWLIGHT — sky, sun, moon, stars, clouds, weather and the day/night cycle (Tutorial Part 4.2–4.4).
// One continuous clock drives everything: the sky's colours (palette SKY_KEYS), the sun's path (rises in the east at
// about 6:00, sets in the west at about 18:30), the sun and ambient light colours, the fog, the moon and stars, and the
// night value every material uses to light its windows and lamps.
import * as THREE from 'three';
import { SKY_KEYS, CREAM } from '../core/palette.js';
import { U } from '../core/materials.js';
import { blob } from '../core/geom.js';
import { mergeGeometries } from '../../vendor/three/jsm/utils/BufferGeometryUtils.js';
import { rng, smooth, clamp, lerp } from '../core/noise.js';

const C = (h) => new THREE.Color(h);
const KEYS = SKY_KEYS.map((k) => ({ ...k, zen: C(k.zen), hor: C(k.hor), sun: C(k.sun), amb0: C(k.amb[0]), amb1: C(k.amb[1]), fog: C(k.fog) }));
function keyAt(h) {
  let a = KEYS[0], b = KEYS[1];
  for (let i = 0; i < KEYS.length - 1; i++) if (h >= KEYS[i].h && h <= KEYS[i + 1].h) { a = KEYS[i]; b = KEYS[i + 1]; break; }
  const t = smooth(0, 1, (h - a.h) / Math.max(1e-3, b.h - a.h));
  return { t, a, b };
}

export function createSky(scene, renderer, { quality }) {
  const R = 1400;
  // ---------------------------------------------------------------- the dome
  const skyU = { uZen: { value: new THREE.Color() }, uHor: { value: new THREE.Color() }, uSunDir: { value: new THREE.Vector3(0, 1, 0) }, uSunCol: { value: new THREE.Color() },
    uSunVis: { value: 1 }, uMoonDir: { value: new THREE.Vector3(0, -1, 0) }, uMoonVis: { value: 0 }, uCloud: { value: 0.3 }, uTime: { value: 0 } };
  const dome = new THREE.Mesh(new THREE.SphereGeometry(R, 32, 16), new THREE.ShaderMaterial({
    uniforms: skyU, side: THREE.BackSide, depthWrite: false, fog: false,
    vertexShader: 'varying vec3 vDir; void main(){ vDir = normalize(position); vec4 p = projectionMatrix * modelViewMatrix * vec4(position,1.0); gl_Position = p.xyww; }',
    fragmentShader: `uniform vec3 uZen, uHor, uSunDir, uSunCol, uMoonDir; uniform float uSunVis, uMoonVis, uCloud;
varying vec3 vDir;
void main(){
  vec3 d = normalize(vDir); float y = max(d.y, -0.2);
  vec3 col = mix(uHor, uZen, pow(smoothstep(-0.05, 0.85, y), 0.75));
  col = mix(col, uHor * 0.92, smoothstep(0.0, -0.2, d.y));                        // below the horizon: the haze colour
  float s = max(dot(d, uSunDir), 0.0);
  col += uSunCol * (pow(s, 6.0) * 0.18 + pow(s, 48.0) * 0.35) * uSunVis;          // the glow round the sun
  col = mix(col, vec3(1.0, 0.98, 0.9), smoothstep(0.9993, 0.9996, s) * uSunVis);    // the sun's soft disc
  float m = max(dot(d, uMoonDir), 0.0);
  col += vec3(0.6, 0.7, 1.0) * pow(m, 64.0) * 0.25 * uMoonVis;
  col = mix(col, vec3(0.95, 0.96, 1.0), smoothstep(0.99955, 0.99975, m) * uMoonVis);
  col = mix(col, col * 0.86 + vec3(0.05), uCloud * 0.35 * smoothstep(0.0, 0.6, y)); // overcast greys the sky a little
  gl_FragColor = vec4(col, 1.0);
  #include <colorspace_fragment>
}` }));
  dome.renderOrder = -1000; dome.frustumCulled = false; scene.add(dome);

  // ---------------------------------------------------------------- stars (points that twinkle softly, only at night)
  const starN = quality.stars ?? 900, sp = new Float32Array(starN * 3), sa = new Float32Array(starN), r0 = rng(77);
  for (let i = 0; i < starN; i++) { const u = r0() * 2 - 1, a = r0() * Math.PI * 2, y = 0.08 + Math.abs(u) * 0.92, rr = Math.sqrt(1 - y * y); sp[i * 3] = Math.cos(a) * rr * (R - 50); sp[i * 3 + 1] = y * (R - 50); sp[i * 3 + 2] = Math.sin(a) * rr * (R - 50); sa[i] = 0.4 + r0() * 0.6; }
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(sp, 3)); sg.setAttribute('aB', new THREE.BufferAttribute(sa, 1));
  const starU = { uVis: { value: 0 }, uTime: { value: 0 } };
  const stars = new THREE.Points(sg, new THREE.ShaderMaterial({ uniforms: starU, transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending,
    vertexShader: 'attribute float aB; uniform float uTime; varying float vB; void main(){ vB = aB * (0.75 + 0.25 * sin(uTime * (1.0 + aB * 2.0) + position.x)); vec4 p = projectionMatrix * modelViewMatrix * vec4(position,1.0); gl_Position = p.xyww; gl_PointSize = 1.5 + aB * 2.2; }',
    fragmentShader: 'uniform float uVis; varying float vB; void main(){ vec2 c = gl_PointCoord - 0.5; float a = smoothstep(0.5, 0.0, length(c)); gl_FragColor = vec4(vec3(1.0, 0.97, 0.9), a * vB * uVis); }' }));
  stars.renderOrder = -999; stars.frustumCulled = false; scene.add(stars);

  // ---------------------------------------------------------------- clouds: soft cumulus puffs, toon-lit, drifting
  const cloudGroup = new THREE.Group(); scene.add(cloudGroup);
  const cloudMat = new THREE.MeshLambertMaterial({ color: C(CREAM), emissive: C('#9fb6d8'), emissiveIntensity: 0.32, fog: false, flatShading: false });
  // four cloud shapes, each merged into one geometry and drawn as one instanced mesh (4 draw calls for every cloud)
  const shapeGeos = [];
  for (let k = 0; k < 4; k++) {
    const r = rng(300 + k), parts = [], n = 4 + Math.floor(r() * 3);
    for (let i = 0; i < n; i++) { const g = blob(14 + r() * 14, 2, { seed: k * 10 + i, amp: 0.12, sy: 0.62, flatBottom: 0.35 }); g.translate((i - n / 2) * 18 + r() * 8, r() * 6, (r() - 0.5) * 16); parts.push(g); }
    const top = blob(18 + r() * 8, 2, { seed: k * 31, amp: 0.1, sy: 0.75, flatBottom: 0.4 }); top.translate(r() * 10 - 5, 10, 0); parts.push(top);
    shapeGeos.push(mergeGeometries(parts.map((g) => (g.index ? g.toNonIndexed() : g)), false));
  }
  const rc = rng(9), cloudCount = quality.clouds ?? 24, perShape = Math.ceil(cloudCount / 4), clouds = [];
  const cloudMeshes = shapeGeos.map((g) => { const m = new THREE.InstancedMesh(g, cloudMat, perShape); m.frustumCulled = false; cloudGroup.add(m); return m; });
  for (let i = 0; i < cloudCount; i++) {
    const a = rc() * Math.PI * 2, d = 380 + rc() * 520;
    clouds.push({ mesh: cloudMeshes[i % 4], slot: Math.floor(i / 4), x: Math.cos(a) * d, y: 210 + rc() * 120, z: Math.sin(a) * d, s: 0.8 + rc() * 0.9, ry: rc() * Math.PI, speed: 2 + rc() * 3, cover: rc() });
  }
  const cm = new THREE.Matrix4(), cq = new THREE.Quaternion(), cv = new THREE.Vector3(), cs = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  cloudMeshes.forEach((m, k) => { m.count = clouds.filter((c) => c.mesh === m).length; });   // no unused slot may sit at the origin
  function placeClouds(cover) {
    for (const c of clouds) {
      const vis = c.cover < 0.35 + cover * 0.75; cq.setFromAxisAngle(up, c.ry); cs.setScalar(vis ? c.s : 0.0001);
      c.mesh.setMatrixAt(c.slot, cm.compose(cv.set(c.x, c.y, c.z), cq, cs));
    }
    for (const m of cloudMeshes) m.instanceMatrix.needsUpdate = true;
  }

  // ---------------------------------------------------------------- the lights
  const sun = new THREE.DirectionalLight(0xffffff, 2.2); sun.castShadow = quality.shadows > 0;
  if (sun.castShadow) { sun.shadow.mapSize.set(quality.shadows, quality.shadows); const sc = sun.shadow.camera; sc.left = -quality.shadowSpan; sc.right = quality.shadowSpan; sc.top = quality.shadowSpan; sc.bottom = -quality.shadowSpan; sc.near = 1; sc.far = 400; sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.04; }
  const hemi = new THREE.HemisphereLight(0xffffff, 0x888888, 0.9);
  scene.add(sun, sun.target, hemi);
  scene.fog = new THREE.Fog(0xd6ecfb, quality.fogNear, quality.fogFar);

  // ---------------------------------------------------------------- rain (a box of streaks round the camera)
  const rainN = quality.rain ?? 1500, rp = new Float32Array(rainN * 6), rr = rng(5);
  for (let i = 0; i < rainN; i++) { const x = (rr() - 0.5) * 60, y = rr() * 30, z = (rr() - 0.5) * 60; rp.set([x, y, z, x - 0.05, y - 0.7, z], i * 6); }
  const rg = new THREE.BufferGeometry(); rg.setAttribute('position', new THREE.BufferAttribute(rp, 3));
  const rainU = { uT: { value: 0 }, uA: { value: 0 } };
  const rain = new THREE.LineSegments(rg, new THREE.ShaderMaterial({ uniforms: rainU, transparent: true, depthWrite: false,
    vertexShader: 'uniform float uT; void main(){ vec3 p = position; p.y = mod(p.y - uT * 22.0, 30.0) - 6.0; vec4 m = modelViewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * m; }',
    fragmentShader: 'uniform float uA; void main(){ gl_FragColor = vec4(0.85, 0.9, 1.0, 0.35 * uA); }' }));
  rain.frustumCulled = false; rain.visible = false; scene.add(rain);

  // ---------------------------------------------------------------- the clock
  const state = { hour: 9, weather: 'sunny', cover: 0.3, night: 0, sunDir: new THREE.Vector3(), indoor: false };
  const tmp = new THREE.Color(), tmp2 = new THREE.Color();
  function sunDirection(h, out) {
    // sunrise ~6.0 (east, +x), noon high in the south (+z), sunset ~18.5 (west)
    const day = (h - 6.0) / 12.5, a = day * Math.PI;
    const el = Math.sin(a) * 1.05 - 0.08, az = a;
    out.set(Math.cos(az), Math.max(-0.6, el), 0.55 * Math.sin(az) + 0.25).normalize(); return out;
  }
  function apply(h) {
    const { t, a, b } = keyAt(((h % 24) + 24) % 24);
    skyU.uZen.value.copy(a.zen).lerp(b.zen, t); skyU.uHor.value.copy(a.hor).lerp(b.hor, t);
    const cover = state.cover, grey = clamp((cover - 0.45) * 1.4);
    if (grey > 0) { tmp.set('#b7c3d0'); skyU.uZen.value.lerp(tmp, grey * 0.55 * (1 - state.night)); skyU.uHor.value.lerp(tmp2.set('#d5dbe2'), grey * 0.5 * (1 - state.night)); }
    sunDirection(h, state.sunDir); skyU.uSunDir.value.copy(state.sunDir);
    const sunI = lerp(a.sunI, b.sunI, t) * (1 - grey * 0.55), moonI = lerp(a.moonI, b.moonI, t);
    skyU.uSunCol.value.copy(a.sun).lerp(b.sun, t); skyU.uSunVis.value = clamp(state.sunDir.y * 6 + 0.4) * (1 - grey * 0.8);
    skyU.uMoonDir.value.copy(state.sunDir).multiplyScalar(-1); skyU.uMoonDir.value.y = Math.abs(skyU.uMoonDir.value.y) * 0.8 + 0.15; skyU.uMoonDir.value.normalize();
    skyU.uMoonVis.value = clamp(moonI * 2); skyU.uCloud.value = cover;
    state.night = clamp(1 - (sunI / 1.4)); state.night = smooth(0, 1, state.night);
    // the key light: the sun by day, the moon by night (cool and soft)
    if (sunI > 0.05) { sun.color.copy(skyU.uSunCol.value); sun.intensity = sunI; sun.position.copy(state.sunDir).multiplyScalar(180); }
    else { sun.color.set('#9fb4ff'); sun.intensity = moonI * 0.55; sun.position.copy(skyU.uMoonDir.value).multiplyScalar(180); }
    hemi.color.copy(a.amb0).lerp(b.amb0, t); hemi.groundColor.copy(a.amb1).lerp(b.amb1, t); hemi.intensity = lerp(a.ambI, b.ambI, t) * (1 + grey * 0.15) * 1.25;
    scene.fog.color.copy(a.fog).lerp(b.fog, t); if (grey > 0) scene.fog.color.lerp(tmp2.set('#cfd6de'), grey * 0.5 * (1 - state.night));
    starU.uVis.value = smooth(0.55, 0.95, state.night) * (1 - grey * 0.8);
    U.uNight.value = state.night; U.uRim.value = 0.32 * (1 - state.night * 0.6);
    cloudMat.emissive.copy(skyU.uHor.value).lerp(skyU.uZen.value, 0.5); cloudMat.emissiveIntensity = 0.45 - state.night * 0.25;
    cloudMat.color.set(CREAM).lerp(tmp.copy(skyU.uSunCol.value), 0.25).multiplyScalar(0.6 + 0.4 * (1 - state.night));
  }
  let t = 0;
  return {
    sun, hemi, dome, state,
    setHour(h) { state.hour = ((h % 24) + 24) % 24; apply(state.hour); },
    setWeather(w) { state.weather = w; state.coverTarget = w === 'rain' ? 0.92 : w === 'cloudy' ? 0.68 : 0.28; },
    // keep the sun's shadow box centred on the player, the dome on the camera
    update(dt, camera, focus) {
      t += dt; skyU.uTime.value = t; starU.uTime.value = t;
      if (state.coverTarget != null) state.cover += (state.coverTarget - state.cover) * Math.min(1, dt * 0.2);
      apply(state.hour);
      dome.position.copy(camera.position); stars.position.copy(camera.position);
      if (focus) { sun.target.position.copy(focus); sun.position.add(focus); sun.target.updateMatrixWorld(); }
      for (const c of clouds) { c.x += c.speed * dt; if (c.x > 900) c.x -= 1800; }
      placeClouds(state.cover);
      cloudGroup.position.set(camera.position.x * 0.9, 0, camera.position.z * 0.9);
      const raining = state.weather === 'rain' && !state.indoor; rain.visible = raining || rainU.uA.value > 0.01;
      rainU.uA.value += ((raining ? 1 : 0) - rainU.uA.value) * Math.min(1, dt * 0.8); rainU.uT.value = t; rain.position.set(camera.position.x, camera.position.y - 4, camera.position.z);
    },
    get night() { return state.night; },
  };
}
