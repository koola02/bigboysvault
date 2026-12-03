// Release 76 (the owner: "The waters are not yet live on game draft - please fix"): the Water Library (Draft Game
// Assets/Water Library, Water Tutorials W01-W11) in the Draft Game. Three water systems from one shader core
// (draft-water/water.js, the library's module): the sea along the beach and the cliff coast (waves that shoal, break,
// foam and run up the sand), the river from the northern mountains (flowing, faster on the steep stretch, foam round
// its rocks) and the pond it runs into (calm, wind ripples, rings). Beyond the landscape the far sea runs to the horizon.
// The meshes were made from the game's own landscape (build_game_water.py) in metres; they sit in a group scaled to
// squares like the landscape, and the shaders work in metres through setFrame(). The sky lights them every frame.
import * as THREE from 'three';
import * as WL from '/static/draft-water/water.js?v=1';

export function startWater({ scene, W, waterU, renderer, camera, quality = 'medium', MSQ = 0.68 }) {
  const base = '/static/draft-water/';
  const Q = WL.QUALITY[quality] || WL.QUALITY.medium;
  const group = new THREE.Group(); group.name = 'water';
  group.scale.setScalar(MSQ); group.position.set(28, 0, 28);              // metres -> squares; the town's centre on square 28, 28
  WL.setFrame(group.position, MSQ);
  const meshes = {};
  let t = 0;

  async function loadAll() {
    const [meta, buf, tex, shore] = await Promise.all([
      fetch(base + 'water_bodies.json?v=6').then((r) => r.json()),
      fetch(base + 'water_bodies.bin?v=6').then((r) => r.arrayBuffer()),
      WL.loadWaterTextures(base + 'tex/'),
      new THREE.TextureLoader().loadAsync(base + 'shore_game.png?v=3'),
    ]);
    shore.wrapS = shore.wrapT = THREE.ClampToEdgeWrapping;
    const geo = (e) => {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(buf, e.position.offset, e.position.count), 3));
      if (e.color) g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(buf, e.color.offset, e.color.count), 4));
      if (e.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(buf, e.uv.offset, e.uv.count), 2));
      g.setIndex(new THREE.BufferAttribute(new Uint32Array(buf, e.index.offset, e.index.count), 1));
      g.computeBoundingSphere(); g.computeBoundingBox(); return g;
    };
    const B = meta.bodies, C = meta.colours, sm = meta.shore_map;
    const mats = {
      sea: WL.beachMaterial(tex, shore, { x: sm.x, y: sm.y }, Q, { ...C.sea }),
      river: WL.riverMaterial(tex, Q, { ...C.river, rocks: (B.river.rocks || []).map((r) => r.slice(0, 4)), flowSpeed: 1.4 }),
      pond: WL.pondMaterial(tex, Q, { ...C.pond }),
      far: WL.farWaterMaterial(tex, Q, { deep: C.sea.deep, shallow: C.sea.deep }),
    };
    // (release 87, Stone Bridge Tutorials SB07) the canyon river under the stone bridge: the river's water, calm and slow,
    // breaking round the bridge's cutwaters and a few boulders
    if (B.canyon) mats.canyon = WL.riverMaterial(tex, Q, { ...C.river, rocks: (B.canyon.rocks || []).map((r) => r.slice(0, 4)), flowSpeed: 0.5 });
    // (release 88, Waterfall Tutorials WF04) the stream on the canyon's east top and the pool under the mountain waterfall
    if (B.stream) mats.stream = WL.riverMaterial(tex, Q, { ...C.river, rocks: [], flowSpeed: 1.6 });
    // every other water is drawn by its kind: a pond (calm) or a river ribbon (flowing) - a new pool or stream needs no code
    for (const k of Object.keys(B)) if (!mats[k]) mats[k] = B[k].type === 'pond' ? WL.pondMaterial(tex, Q, { ...C.pond }) : B[k].uv ? WL.riverMaterial(tex, Q, { ...C.river, rocks: (B[k].rocks || []).map((r) => r.slice(0, 4)), flowSpeed: 1.2 }) : null;
    for (const k of ['far', 'sea', 'pond', 'river', 'canyon', 'stream', ...Object.keys(B).filter((q) => !['far', 'sea', 'pond', 'river', 'canyon', 'stream'].includes(q))]) {
      if (!B[k] || !mats[k]) continue;
      if (mats[k] && mats[k].userData) mats[k].userData.noOcc = true;          // (release 83) the water never turns see-through
      const m = new THREE.Mesh(geo(B[k]), mats[k]); m.name = 'water_' + k;
      m.renderOrder = k === 'far' ? 0 : 2;                                      // the water after the solid world, as W10.3
      group.add(m); meshes[k] = m;
    }
    scene.add(group);
    if (renderer && camera) try { renderer.compile(group, camera, scene); } catch (_) { /* compiled on first sight instead */ }   // ready before the world shows: no stutter the first time the sea comes into view
    // the ground under and beside the water: wet near it, caustics under it (the landscape's shader reads these)
    if (waterU && W.waterLevel) {
      const nx = W.waterMaps.nx, ny = W.waterMaps.ny, d = new Uint16Array(nx * ny * 4), H = THREE.DataUtils.toHalfFloat;   // (release 78: 331 x 249)
      for (let i = 0; i < nx * ny; i++) { d[i * 4] = H(W.waterLevel[i]); d[i * 4 + 1] = H(W.waterKind[i] / 3); d[i * 4 + 2] = 0; d[i * 4 + 3] = H(1); }
      const lt = new THREE.DataTexture(d, nx, ny, THREE.RGBAFormat, THREE.HalfFloatType); lt.magFilter = lt.minFilter = THREE.LinearFilter; lt.needsUpdate = true;
      waterU.tWLvl.value = lt; waterU.tWCau.value = tex.caustics; waterU.uWOn.value = Q.caustics ? 2 : 1;
    }
  }

  const sunDir = new THREE.Vector3(), sunCol = new THREE.Color(), tmpC = new THREE.Color();
  function update(dt, env) {
    t += dt;
    if (env) {
      sunDir.copy(env.dir); sunCol.copy(env.sunCol);
      WL.setEnvironment({ time: t, sunDir, sunColor: sunCol, zenith: env.zen, horizon: env.hor, ambient: env.amb });
    } else WL.setEnvironment({ time: t });
    if (waterU) {
      waterU.uWT.value = t;
      waterU.uWSun.value.copy(tmpC.copy(WL.ENV.uSunCol.value).multiplyScalar(Math.max(WL.ENV.uSunDir.value.y, 0)));
    }
  }
  function stats() {
    const o = {}; for (const [k, m] of Object.entries(meshes)) o[k] = { tris: m.geometry.index.count / 3, visible: m.visible }; return o;
  }
  return { loadAll, update, stats, group, meshes };
}
