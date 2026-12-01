// The Draft Game's vegetation (release 70): trees, bushes, grass and flowers from the Vegetation Library
// (Draft Game Assets/Vegetation Library, made in the Vegetation Tutorials V01-V31). WORLD.veg lists every planted tree
// and bush (map squares); grass and flowers grow at run time in a ring round the player from density maps.
//   near:   the model's near quality (LOD0), wind in the leaves
//   middle: the far quality (LOD1)
//   far:    a picture (impostor: two crossed cards from one sheet for all trees), one draw call for all of them
// Models are fetched only when the player comes near (streaming); until then the impostor stands in.
import * as THREE from 'three';

const BASE = '/static/draft-veg/';
export function startVeg({ scene, W, maxAniso, gltfLoader }) {
  const M = 0.68, man = W.vegManifest, items = W.veg || [];
  const coarse = matchMedia('(pointer: coarse)').matches;
  const R_MID = coarse ? 55 : 75, R_FAR = 230, R_BUSH = coarse ? 32 : 45, GRASS_R = coarse ? 26 : 38;
  const uni = { uTime: { value: 0 }, uWind: { value: 1 } };
  const tl = new THREE.TextureLoader(), texCache = new Map();
  const tex = (f, srgb) => {
    if (!texCache.has(f)) { const t = tl.load(BASE + f); t.anisotropy = maxAniso; t.wrapS = t.wrapT = THREE.RepeatWrapping; if (srgb) t.colorSpace = THREE.SRGBColorSpace; texCache.set(f, t); }
    return texCache.get(f);
  };
  // wind: COLOR_0 of every model (exported as 'wind'): R sway (0 at the base), G leaf flutter, B phase
  function windy(mat, grass) {
    mat.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, uni);
      sh.vertexShader = (grass ? 'attribute float aCell; attribute float aQuad;\n' : 'attribute vec4 wind;\n') + 'uniform float uTime; uniform float uWind;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
  #ifdef USE_INSTANCING
    vec3 ip = vec3(instanceMatrix[3][0], instanceMatrix[3][1], instanceMatrix[3][2]);
  #else
    vec3 ip = vec3(0.0);
  #endif
  ${grass ? `float hh = position.y * position.y;
    transformed.x += sin(uTime * 1.9 + ip.x * 0.7 + ip.z * 0.45) * hh * 0.22 * uWind;
    transformed.z += cos(uTime * 1.5 + ip.x * 0.4 + ip.z * 0.8) * hh * 0.12 * uWind;` : `float ph = wind.b * 6.2831 + ip.x * 0.37 + ip.z * 0.29;
    float sw = wind.r * uWind;
    transformed.x += sin(uTime * 1.25 + ph) * sw * 0.16;
    transformed.z += cos(uTime * 1.05 + ph * 1.3) * sw * 0.11;
    transformed += objectNormal * sin(uTime * 6.5 + ph * 17.0 + transformed.y * 2.0) * wind.g * uWind * 0.03;`}`);
      if (grass) sh.vertexShader = sh.vertexShader.replace('#include <uv_vertex>', `#include <uv_vertex>
  float cq = mod(aQuad + aCell, 4.0);
  vMapUv = uv * 0.5 + vec2(mod(cq, 2.0), floor(cq / 2.0)) * 0.5;`);
    };
    return mat;
  }
  const mats = new Map();
  function materialFor(name, kind) {        // the .glb carries material names only; the textures come from the manifest
    const key = kind + ':' + name;
    if (mats.has(key)) return mats.get(key);
    let m;
    const bark = /^VEG_Bark_(.+)_GAME/.exec(name), leaf = /^VEG_Leaf_(.+)$/.exec(name), orn = /^VEG_Orn_(.+)$/.exec(name);
    if (bark && man.textures['bark:' + bark[1]]) { const t = man.textures['bark:' + bark[1]]; m = new THREE.MeshStandardMaterial({ map: tex(t.map, true), normalMap: tex(t.normal), roughness: 0.95, metalness: 0 }); }
    else if (leaf && man.textures['leaf:' + leaf[1]]) { const t = man.textures['leaf:' + leaf[1]]; m = new THREE.MeshStandardMaterial({ map: tex(t.map, true), normalMap: tex(t.normal), alphaTest: 0.45, side: THREE.DoubleSide, roughness: 0.8, metalness: 0 }); }
    else if (orn) { const k = Object.keys(man.ornaments).find((x) => orn[1].endsWith(x) || orn[1].startsWith(x)); m = new THREE.MeshStandardMaterial({ color: new THREE.Color(man.ornaments[k] || '#8A6A4A'), roughness: 0.5 }); }
    else m = new THREE.MeshStandardMaterial({ color: 0x6b5a48, roughness: 0.9 });
    windy(m); mats.set(key, m); return m;
  }

  // ------------------------------------------------------------------ groups of planted items, one per model
  const sets = new Map();
  for (const it of items) {
    const def = (it.k === 'b' ? man.bushes : man.trees)[it.id]; if (!def) continue;
    if (!sets.has(it.id)) sets.set(it.id, { id: it.id, def, bush: it.k === 'b', items: [], state: 'idle', parts: [[], []] });
    const m4 = new THREE.Matrix4(), s = M * (it.sc || 1);
    m4.compose(new THREE.Vector3(it.x, W.terrainAt(it.x, it.y) - (it.sink || 0) * M, it.y), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), it.r || 0), new THREE.Vector3(s, s, s));
    sets.get(it.id).items.push({ x: it.x, y: it.y, m: m4, sc: it.sc || 1 });
  }
  let loading = 0;
  async function load(set) {
    set.state = 'loading'; loading++;
    try {
      const g = await gltfLoader.loadAsync(BASE + set.def.file + '?v=1');
      g.scene.updateMatrixWorld(true);
      g.scene.traverse((o) => {
        if (!o.isMesh) return;
        let q = o, lod = -1; while (q) { if (/^LOD0/.test(q.name)) lod = 0; else if (/^LOD1/.test(q.name)) lod = 1; q = q.parent; }
        if (lod < 0) return;
        const geo = o.geometry.clone(); geo.applyMatrix4(o.matrixWorld);
        const c = geo.getAttribute('color'); if (c) { geo.setAttribute('wind', c); geo.deleteAttribute('color'); } else geo.setAttribute('wind', new THREE.Float32BufferAttribute(new Float32Array(geo.getAttribute('position').count * 4), 4));
        const mat = materialFor(o.material.name || '', 'm');
        const im = new THREE.InstancedMesh(geo, mat, set.items.length); im.count = 0; im.visible = false; im.frustumCulled = false; scene.add(im);
        set.parts[lod].push(im);
      });
      set.state = 'ready';
    } catch (e) { console.warn('vegetation', set.id, e); set.state = 'failed'; }
    loading--;
  }

  // ------------------------------------------------------------------ impostors: two crossed cards per far tree, one sheet for all
  const impItems = [...sets.values()].filter((s) => !s.bush && s.def.cell != null);
  const impCap = impItems.reduce((n, s) => n + s.items.length, 0);
  const ig = new THREE.BufferGeometry();
  { // quad A (front view) in XY, quad B (side view) in ZY; unit size, base at 0
    const p = [-0.5, 0, 0, 0.5, 0, 0, 0.5, 1, 0, -0.5, 1, 0, 0, 0, -0.5, 0, 0, 0.5, 0, 1, 0.5, 0, 1, -0.5];
    const uv = [0, 0, 0.5, 0, 0.5, 1, 0, 1, 0.5, 0, 1, 0, 1, 1, 0.5, 1];
    ig.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); ig.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    ig.setAttribute('normal', new THREE.Float32BufferAttribute(new Array(24).fill(0).map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
    ig.setIndex([0, 1, 2, 0, 2, 3, 4, 5, 6, 4, 6, 7]);
  }
  const cellAttr = new THREE.InstancedBufferAttribute(new Float32Array(Math.max(1, impCap) * 2), 2); ig.setAttribute('aCellXY', cellAttr);
  const impMat = new THREE.MeshLambertMaterial({ map: tex(man.impostor.file, true), alphaTest: 0.5, side: THREE.DoubleSide });
  impMat.onBeforeCompile = (sh) => {
    sh.vertexShader = 'attribute vec2 aCellXY;\n' + sh.vertexShader.replace('#include <uv_vertex>', `#include <uv_vertex>
  vMapUv = (aCellXY + vec2(uv.x, 1.0 - uv.y)) / 16.0; vMapUv.y = 1.0 - vMapUv.y;`);
  };
  const imp = new THREE.InstancedMesh(ig, impMat, Math.max(1, impCap)); imp.count = 0; imp.frustumCulled = false; scene.add(imp);

  // soft round shadows under trees and bushes (near and middle distance)
  const shc = document.createElement('canvas'); shc.width = shc.height = 64;
  { const x = shc.getContext('2d'), gd = x.createRadialGradient(32, 32, 0, 32, 32, 32); gd.addColorStop(0, 'rgba(0,0,0,.42)'); gd.addColorStop(0.6, 'rgba(0,0,0,.2)'); gd.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = gd; x.fillRect(0, 0, 64, 64); }
  const shGeo = new THREE.PlaneGeometry(1, 1); shGeo.rotateX(-Math.PI / 2);
  const shCap = items.length || 1, shadows = new THREE.InstancedMesh(shGeo, new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(shc), transparent: true, depthWrite: false }), shCap);
  shadows.count = 0; shadows.frustumCulled = false; shadows.renderOrder = 1; scene.add(shadows);

  // ------------------------------------------------------------------ grass and flowers: a ring round the player
  const dens = W.vegDensity, layers = (W.vegDensityLayers || []);
  const kinds = [];
  for (const [name, d] of Object.entries(man.grass || {})) kinds.push({ name: 'GRS_' + name, d, grass: true });
  for (const [name, d] of Object.entries(man.flowers || {})) kinds.push({ name: 'FLW_' + name, d, grass: false });
  const RING_CAP = coarse ? 2600 : 6000;
  const cardGeo = new THREE.BufferGeometry();
  { const p = [], uv = [], q = [], n = [], idx = [];
    for (let k = 0; k < 3; k++) {
      const a = (k * Math.PI) / 3, c = Math.cos(a), s = Math.sin(a), b = p.length / 3;
      for (const [x, y, u, v] of [[-0.5, 0, 0, 0], [0.5, 0, 1, 0], [0.56, 1, 1, 1], [-0.56, 1, 0, 1]]) { p.push(x * c, y, x * s); uv.push(u, v); q.push(k); n.push(0, 1, 0); }
      idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
    }
    cardGeo.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); cardGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    cardGeo.setAttribute('aQuad', new THREE.Float32BufferAttribute(q, 1)); cardGeo.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); cardGeo.setIndex(idx);
  }
  for (const k of kinds) {
    const geo = cardGeo.clone(); k.cell = new THREE.InstancedBufferAttribute(new Float32Array(RING_CAP), 1); geo.setAttribute('aCell', k.cell);
    k.mesh = new THREE.InstancedMesh(geo, windy(new THREE.MeshStandardMaterial({ map: tex(k.d.map, true), alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.9 }), true), RING_CAP);
    k.mesh.count = 0; k.mesh.frustumCulled = false; scene.add(k.mesh); k.n = 0;
    k.layer = layers.indexOf(k.name);
  }
  const NPD = 249, NL = layers.length;
  const densAt = (L, X, Y) => {           // metres -> 0..1 (nearest point of the 1 m map)
    if (!dens || L < 0) return 0;
    const c = Math.round(X + 124), r = Math.round(Y + 124); if (c < 0 || r < 0 || c >= NPD || r >= NPD) return 0;
    return dens[(r * NPD + c) * NL + L] / 255;
  };
  const hash = (a, b, s) => { let h = (a * 374761393 + b * 668265263 + s * 2147483647) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16; return (h >>> 0) / 4294967296; };
  const tmpM = new THREE.Matrix4(), tmpQ = new THREE.Quaternion(), tmpS = new THREE.Vector3(), tmpP = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
  let ringAt = null;
  function rebuildRing(px, py) {
    ringAt = [px, py]; for (const k of kinds) k.n = 0;
    const step = 0.55, R = GRASS_R, i0 = Math.floor((px - R) / step), i1 = Math.ceil((px + R) / step), j0 = Math.floor((py - R) / step), j1 = Math.ceil((py + R) / step);
    const town = W.vegTown || null;
    for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) {
      const x = (i + hash(i, j, 1)) * step, y = (j + hash(i, j, 2)) * step, dx = x - px, dy = y - py, d = Math.hypot(dx, dy);
      if (d > R) continue;
      const X = (x - 28) / M, Y = -(y - 28) / M;
      // the layers' densities here (the town has its own: lawns on bare soil, flower beds)
      let tot = 0; const w = [];
      const inTown = Math.abs(X) < 43 && Math.abs(Y) < 43;
      for (const k of kinds) {
        let v = inTown ? (town ? town(k.name, x, y) : 0) : densAt(k.layer, X, Y);
        w.push(v); tot += v;
      }
      if (tot <= 0.001) continue;
      const r1 = hash(i, j, 3); if (r1 > Math.min(1, tot) * 0.92) continue;
      if (hash(i, j, 9) > Math.min(1, (R - d) / 6 + 0.15)) continue;          // thinner towards the ring's edge (no hard line)
      if (W.onFloor && W.onFloor(x, y, 0.1)) continue;
      let pick = hash(i, j, 4) * tot, ki = 0; for (; ki < w.length - 1; ki++) { pick -= w[ki]; if (pick <= 0) break; }
      const k = kinds[ki]; if (k.n >= RING_CAP) continue;
      const s = k.d.size * M * (0.75 + 0.5 * hash(i, j, 5)) * (k.grass ? 1 : 0.9);
      tmpP.set(x, W.terrainAt(x, y) - 0.03, y); tmpQ.setFromAxisAngle(UP, hash(i, j, 6) * 6.283); tmpS.set(s, s, s);
      tmpM.compose(tmpP, tmpQ, tmpS); k.mesh.setMatrixAt(k.n, tmpM); k.cell.setX(k.n, Math.floor(hash(i, j, 7) * 4)); k.n++;
    }
    for (const k of kinds) { k.mesh.count = k.n; k.mesh.visible = k.n > 0; k.mesh.instanceMatrix.needsUpdate = true; k.cell.needsUpdate = true; }
  }

  // ------------------------------------------------------------------ every few frames: which quality each item shows
  let acc = 1, last = null;
  function update(dt, camPos, P) {
    uni.uTime.value += dt;
    acc += dt; if (!ringAt || Math.hypot(P.x - ringAt[0], P.y - ringAt[1]) > 5) rebuildRing(P.x, P.y);
    const moved = !last || Math.hypot(camPos.x - last.x, camPos.z - last.z) > 0.8;
    if (acc < 0.25 && !moved) return;
    acc = 0; last = { x: camPos.x, z: camPos.z };
    let ni = 0, ns = 0;
    for (const set of sets.values()) {
      // heavier models switch to their far quality, and trees to their picture, sooner (a triangle budget, not one distance)
      const t0 = (set.def.tris || [20000, 4000])[0], t1 = (set.def.tris || [20000, 4000])[1], k = coarse ? 0.7 : 1;
      const r0 = (set.bush ? Math.min(14, Math.max(6, 120000 / t0)) : Math.min(22, Math.max(7, 300000 / t0))) * k;
      const r1 = (set.bush ? R_BUSH : Math.min(R_MID, Math.max(24, 220000 / t1))) * k;
      const c = [0, 0]; let near = false;
      const ready = set.state === 'ready';
      for (const it of set.items) {
        const d = Math.hypot(it.x - camPos.x, it.y - camPos.z);
        if (d < r1 + 15) near = true;
        if (ready && d < r1) {
          const lv = d < r0 ? 0 : 1; for (const im of set.parts[lv]) im.setMatrixAt(c[lv], it.m); c[lv]++;
        } else if (!set.bush && d < R_FAR && set.def.cell != null && ni < impCap) {
          const s = M * it.sc; tmpP.setFromMatrixPosition(it.m); tmpQ.setFromAxisAngle(UP, Math.atan2(camPos.x - it.x, camPos.z - it.y)); tmpS.set(set.def.w * s * 0.92, set.def.h * s, set.def.w * s * 0.92);
          tmpM.compose(tmpP, tmpQ, tmpS); imp.setMatrixAt(ni, tmpM); cellAttr.setXY(ni, set.def.cell % 16, Math.floor(set.def.cell / 16)); ni++;
        }
        if (d < r1 && ns < shCap) {
          const w = Math.max(0.6, set.def.w * 0.55) * M * it.sc; tmpP.setFromMatrixPosition(it.m); tmpP.y += 0.04; tmpQ.identity(); tmpS.set(w, 1, w);
          tmpM.compose(tmpP, tmpQ, tmpS); shadows.setMatrixAt(ns++, tmpM);
        }
      }
      if (ready) for (const lv of [0, 1]) for (const im of set.parts[lv]) { im.count = c[lv]; im.visible = c[lv] > 0; im.instanceMatrix.needsUpdate = true; }
      if (near && set.state === 'idle' && loading < 3) load(set);
    }
    imp.count = ni; imp.visible = ni > 0; imp.instanceMatrix.needsUpdate = true; cellAttr.needsUpdate = true;
    shadows.count = ns; shadows.visible = ns > 0; shadows.instanceMatrix.needsUpdate = true;
  }
  function setLight(tod) { uni.uWind.value = tod === 'night' ? 0.6 : 1; }
  return { update, setLight, stats: () => ({ models: [...sets.values()].filter((s) => s.state === 'ready').length, sets: sets.size, items: items.length, grass: kinds.reduce((n, k) => n + k.n, 0) }) };
}
