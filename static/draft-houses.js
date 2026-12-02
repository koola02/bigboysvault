// The Draft Game's houses (release 75): the Bungalow Library (Draft Game Assets/Bungalow Library, Bungalow Tutorials
// B01-B12). The owner: "create the actual bungalow house assets and implement them directly into the current game draft
// ... Replace the existing generic or placeholder houses ... proper scale, collision, placement, lighting, and
// interaction ... That can be entered inside".
//   - every design is one .glb with three quality levels (LOD0 with the inside, LOD1 the outside, LOD2 the massing); the
//     levels blend pixel by pixel over a few squares, as the plants do, and keep the same shape and colours;
//   - every solid surface of every house is one material: the 23 bungalow textures in two texture arrays (colour;
//     surface direction + roughness), the layer chosen per vertex, the paint colour and dirt in the vertex colour; so a
//     house costs one draw for its solid parts per level, plus glass and lamps; houses of the same design are instanced;
//   - glass reflects the sky by day and glows warm from inside at night; lanterns and lamps glow at night;
//   - doors swing open as you come near; inside, the roof is lifted away and the walls are cut at waist height, so the
//     camera sees the rooms (the player walks in through the door; the plan's walls keep them out of the rest).
import * as THREE from 'three';

// Release 79 (the owner: "Tutorial: Realistic European-Style Commercial Buildings (2-5 Floors) ... Place them strategically
// around the square"): the European Commercial Library's buildings share this renderer and one set of texture arrays with
// the bungalows (32 layers: the bungalow materials, then limestone, brick, slate, zinc, canvas, varnished wood, terrazzo,
// checker tiles and the sign atlas). Buildings have storeys: inside, the cut follows the floor the player stands on.
const BASE = '/static/draft-houses/', VV = 6, BAND = 5, INNER_FAR = 12;
const BAYER = `float hsBayer(vec2 p) { ivec2 q = ivec2(mod(p, 4.0)); int i = q.x + q.y * 4;
  float m[16] = float[16](0.0, 8.0, 2.0, 10.0, 12.0, 4.0, 14.0, 6.0, 3.0, 11.0, 1.0, 9.0, 15.0, 7.0, 13.0, 5.0); return (m[i] + 0.5) / 16.0; }
`;
const IP = `#ifdef USE_INSTANCING
    vec3 ip = vec3(modelMatrix * vec4(instanceMatrix[3][0], instanceMatrix[3][1], instanceMatrix[3][2], 1.0));
  #else
    vec3 ip = vec3(modelMatrix[3][0], modelMatrix[3][1], modelMatrix[3][2]);
  #endif
`;
export function startHouses({ scene, W, renderer, gltfLoader }) {
  const man = { data: null }, M = 0.68;
  const coarse = matchMedia('(pointer: coarse)').matches;
  const FAR = coarse ? 150 : 220;
  const uni = {
    uCam: { value: new THREE.Vector3() }, uNight: { value: 0 },
    uCutBox: { value: new THREE.Vector4(1e9, 1e9, 1e9, 1e9) }, uCutY: { value: 1e9 },
    // (release 82, Indoor Camera Tutorials IC05) the walls between the player and the camera come down to uLowY; the rest
    // stand to the storey's ceiling (uCutY); uSide: the player (x, z) and the way to the camera; uAnim: going in (0 -> 1)
    uLowY: { value: 1e9 }, uSide: { value: new THREE.Vector4(0, 0, 0, 1) }, uAnim: { value: 0 },
  };
  // ------------------------------------------------------------------ the two texture arrays
  async function arrays(m) {
    const load = (f) => fetch(BASE + f + '?v=' + VV).then((r) => r.blob()).then((b) => createImageBitmap(b, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }));
    const [alb, nrm] = await Promise.all([load(m.textures.albedo), load(m.textures.normal)]);
    const S = m.textures.size, N = m.layers.length, COLS = m.textures.cols || 1;
    // (the strips come in COLS columns; the array wants the layers one under another: each layer is drawn into place)
    const read = (bmp) => { const c = document.createElement('canvas'); c.width = S; c.height = S * N; const x = c.getContext('2d', { willReadFrequently: true }); for (let i = 0; i < N; i++) x.drawImage(bmp, (i % COLS) * S, Math.floor(i / COLS) * S, S, S, 0, i * S, S, S); return new Uint8Array(x.getImageData(0, 0, S, S * N).data.buffer); };
    const mk = (data, srgb) => {
      const t = new THREE.DataArrayTexture(data, S, S, N); t.format = THREE.RGBAFormat; t.type = THREE.UnsignedByteType;
      t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true;
      t.anisotropy = renderer.capabilities.getMaxAnisotropy(); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t;
    };
    return { alb: mk(read(alb), true), nrm: mk(read(nrm), false) };
  }
  // ------------------------------------------------------------------ materials
  // the cut: inside a house, everything of that house above waist height, and its roof (aPart 1), is not drawn; seen
  // from above, a cut wall shows its top as a plain cap
  // (release 82) not a flat cut at waist height any more: the room stands to its ceiling, and only what stands between the
  // camera and the player comes down - a cone from the player towards the camera, a square wide at the player and
  // widening (sd: towards the camera; lat: to the side), with soft dithered edges; the roof and the storeys above fade away
  // as you go in and come back as you leave
  const CUT = `vec3 hw = vHsW; bool inCut = hw.x > uCutBox.x && hw.x < uCutBox.y && hw.z > uCutBox.z && hw.z < uCutBox.w; float hsTop = 1e9;
  if (inCut) { float sd = dot(hw.xz - uSide.xy, uSide.zw), lat = abs(dot(hw.xz - uSide.xy, vec2(-uSide.w, uSide.z))), wd = 1.0 + 0.45 * max(sd, 0.0);
    hsTop = mix(uCutY, uLowY, smoothstep(0.02, 0.32, sd) * (1.0 - smoothstep(wd - 0.4, wd + 0.05, lat))) + (hsBayer(gl_FragCoord.xy) - 0.5) * 0.06; }`;
  function solidMaterial(tex, lvl) {
    const flat = new THREE.DataTexture(new Uint8Array([128, 128, 255, 255]), 1, 1); flat.needsUpdate = true;      // (a stand-in: it only switches on three's surface-direction code; the arrays do the work)
    const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0, normalMap: flat });
    m.userData.lvl = lvl;
    const ls = { value: new THREE.Vector4(-100, 1e6, 1, BAND) }; m.userData.ls = ls;
    m.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, uni, { tAlb: { value: tex.alb }, tNrm: { value: tex.nrm }, uLs: ls, uMetal: { value: man.data.metal.concat(new Array(40).fill(0)).slice(0, 40) } });
      sh.vertexShader = `attribute float aLayer; attribute float aPart; varying float vLayer; varying float vPart; varying vec3 vHsW; varying vec2 vShow; uniform vec3 uCam; uniform vec4 uLs;\n` + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
  vLayer = aLayer; vPart = aPart;
  ${IP}
  float dd = distance(ip.xz, uCam.xz);
  float fin = uLs.x < -50.0 ? 1.0 : clamp((dd - uLs.x + uLs.z) / uLs.z, 0.0, 1.0);
  float fout = clamp((dd - uLs.y + uLs.w) / uLs.w, 0.0, 1.0); vShow = vec2(fout, fin);`).replace('#include <worldpos_vertex>', `#include <worldpos_vertex>
  #ifdef USE_INSTANCING
    vHsW = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz;
  #else
    vHsW = (modelMatrix * vec4(transformed, 1.0)).xyz;
  #endif`);
      sh.fragmentShader = `#define HS_PART 1\nprecision highp sampler2DArray;\nuniform sampler2DArray tAlb, tNrm; uniform float uMetal[40]; uniform vec4 uCutBox; uniform float uCutY, uLowY, uAnim; uniform vec4 uSide;\nvarying float vLayer; varying float vPart; varying vec3 vHsW; varying vec2 vShow;\n${BAYER}` + sh.fragmentShader
        .replace('void main() {', `void main() {
  { float vb = hsBayer(gl_FragCoord.xy); if (vb < vShow.x || vb >= vShow.y) discard; }
  ${CUT}
  if (inCut && ((abs(vPart - 1.0) < 0.5 && hsBayer(gl_FragCoord.xy) < uAnim) || hw.y > hsTop)) discard;
  if (!gl_FrontFacing && (!inCut || hw.y < hsTop - 0.6)) discard;     // (release 82) back faces only in the band just under a cut, where they show as the wall's top: half the walls' drawing`)
        .replace('#include <map_fragment>', `vec4 hsAlb = texture(tAlb, vec3(vMapUv, vLayer)); diffuseColor *= hsAlb; if (!gl_FrontFacing) diffuseColor.rgb = vec3(0.42, 0.4, 0.37);`)
        .replace('#include <roughnessmap_fragment>', `vec4 hsN = texture(tNrm, vec3(vMapUv, vLayer)); float roughnessFactor = hsN.b;`)
        .replace('#include <metalnessmap_fragment>', `float metalnessFactor = uMetal[int(vLayer + 0.5)];`)
        .replace('#include <normal_fragment_maps>', `vec3 mapN = vec3(hsN.xy * 2.0 - 1.0, 0.0); mapN.z = sqrt(max(0.0, 1.0 - dot(mapN.xy, mapN.xy))); normal = normalize(tbn * mapN);`);
      // (the uv the map reads: three only makes vMapUv when a map is set; the normal map's uv is the same set)
      sh.fragmentShader = sh.fragmentShader.replace(/vMapUv/g, 'vNormalMapUv');
    };
    m.customProgramCacheKey = () => 'hs-solid';
    return m;
  }
  function glassMaterial(lvl) {
    const m = new THREE.MeshStandardMaterial({ color: 0x1c2a30, roughness: 0.06, metalness: 0.0, transparent: true, opacity: 0.42, depthWrite: false, side: THREE.DoubleSide, envMapIntensity: 1.4 });
    m.userData.llGlass = true;          // (release 83, Street & Window Lighting L05) its glow comes from its window's light (draft-lights.js)
    const ls = { value: new THREE.Vector4(-100, 1e6, 1, BAND) }; m.userData.ls = ls;
    m.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, uni, { uLs: ls });
      sh.vertexShader = 'varying vec3 vHsW; varying vec2 vShow; uniform vec3 uCam; uniform vec4 uLs;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
  ${IP}
  float dd = distance(ip.xz, uCam.xz); float fin = uLs.x < -50.0 ? 1.0 : clamp((dd - uLs.x + uLs.z) / uLs.z, 0.0, 1.0); float fout = clamp((dd - uLs.y + uLs.w) / uLs.w, 0.0, 1.0); vShow = vec2(fout, fin);`)
        .replace('#include <worldpos_vertex>', `#include <worldpos_vertex>
  #ifdef USE_INSTANCING
    vHsW = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz;
  #else
    vHsW = (modelMatrix * vec4(transformed, 1.0)).xyz;
  #endif`);
      // at night a window glows only if its room is lit: the glow is its window light's (draft-lights.js llWin), a lit
      // room's colour and strength; a faint sky-dark tint otherwise (release 83: no more whole facades glowing alike)
      sh.fragmentShader = 'uniform float uNight; uniform vec4 uCutBox; uniform float uCutY, uLowY, uAnim; uniform vec4 uSide; varying vec3 vHsW; varying vec2 vShow;\n' + BAYER + sh.fragmentShader
        .replace('void main() {', `void main() {
  { float vb = hsBayer(gl_FragCoord.xy); if (vb < vShow.x || vb >= vShow.y) discard; }
  ${CUT}
  if (inCut && hw.y > hsTop) discard;`)
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
  totalEmissiveRadiance += vec3(1.0, 0.72, 0.38) * uNight * 0.03;`)
        .replace('#include <opaque_fragment>', `#include <opaque_fragment>
  #ifdef LL_ON
    gl_FragColor.a = mix(gl_FragColor.a, mix(0.5, 0.88, smoothstep(8.0, 20.0, length(cameraPosition - vLLPos))), clamp(dot(llWin, vec3(0.6)), 0.0, 1.0));
  #endif`);
    };
    m.customProgramCacheKey = () => 'hs-glass';
    return m;
  }
  function glowMaterial() {
    const m = new THREE.MeshStandardMaterial({ color: 0xfff1d6, emissive: 0xffe3a3, emissiveIntensity: 0.25, roughness: 0.6 });
    m.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, uni);
      sh.vertexShader = 'varying vec3 vHsW;\n' + sh.vertexShader.replace('#include <worldpos_vertex>', `#include <worldpos_vertex>
  #ifdef USE_INSTANCING
    vHsW = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz;
  #else
    vHsW = (modelMatrix * vec4(transformed, 1.0)).xyz;
  #endif`);
      sh.fragmentShader = 'uniform float uNight; uniform vec4 uCutBox; uniform float uCutY, uLowY, uAnim; uniform vec4 uSide; varying vec3 vHsW;\n' + BAYER + sh.fragmentShader
        .replace('void main() {', `void main() {
  ${CUT}
  if (inCut && hw.y > hsTop) discard;`)
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n  totalEmissiveRadiance *= 1.0 + uNight * 4.0;');     // (release 83: 4, was 9: the shade glows, the light itself lights the room)
    };
    m.customProgramCacheKey = () => 'hs-glow';
    return m;
  }
  // ------------------------------------------------------------------ a design's geometry, merged per level and kind
  function merge(parts, layerOf) {
    // parts: [{ geo (world-applied BufferGeometry), mat name, part 0|1 }] -> one geometry with aLayer, aPart, color, uv
    let n = 0, ni = 0; for (const p of parts) { n += p.geo.attributes.position.count; ni += p.geo.index ? p.geo.index.count : p.geo.attributes.position.count; }
    const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = new Float32Array(n * 2), col = new Float32Array(n * 3), lay = new Float32Array(n), prt = new Float32Array(n), idx = new Uint32Array(ni);
    let o = 0, oi = 0;
    for (const p of parts) {
      const g = p.geo, c = g.attributes.position.count, L = layerOf(p.mat);
      pos.set(g.attributes.position.array, o * 3); nor.set(g.attributes.normal.array, o * 3);
      if (g.attributes.uv) uv.set(g.attributes.uv.array, o * 2);
      const ca = g.attributes.color;
      for (let i = 0; i < c; i++) { col[(o + i) * 3] = ca ? ca.getX(i) : 1; col[(o + i) * 3 + 1] = ca ? ca.getY(i) : 1; col[(o + i) * 3 + 2] = ca ? ca.getZ(i) : 1; lay[o + i] = L; prt[o + i] = p.part; }
      if (g.index) { for (let i = 0; i < g.index.count; i++) idx[oi + i] = g.index.getX(i) + o; oi += g.index.count; }
      else { for (let i = 0; i < c; i++) idx[oi + i] = o + i; oi += c; }
      o += c;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3)); geo.setAttribute('aLayer', new THREE.BufferAttribute(lay, 1)); geo.setAttribute('aPart', new THREE.BufferAttribute(prt, 1));
    geo.setIndex(new THREE.BufferAttribute(idx, 1)); geo.computeBoundingSphere(); return geo;
  }
  // ------------------------------------------------------------------ the houses and garden pieces in the world
  // W.houses: [{ id, x, y, rot, base, inside: [[x0, x1, y0, y1]], box: [x0, x1, z0, z1], cutY, r }] (map squares)
  // W.houseProps: [{ id, x, y, rot, base, r }]
  const designs = new Map();
  const placed = (W.houses || []).concat(W.houseProps || []);
  const doors = [];
  let mats = null;
  function waterMaterial() {
    const m = new THREE.MeshStandardMaterial({ color: 0x1a3a32, roughness: 0.04, metalness: 0.0, transparent: true, opacity: 0.88, envMapIntensity: 1.6 });
    m.customProgramCacheKey = () => 'hs-water'; return m;
  }
  async function loadAll(progress) {
    man.data = await fetch(BASE + 'houses_manifest.json?v=' + VV).then((r) => r.json());
    const layerOf = (name) => { const k = name.replace(/^(BNG|EUC|EUR)_/, '').replace(/\.\d+$/, ''); const i = man.data.layers.indexOf(k); return i < 0 ? 0 : i; };
    const tex = await arrays(man.data);
    mats = { solid: [0, 1, 2].map((l) => solidMaterial(tex, l)), glass: [0, 1, 2].map((l) => glassMaterial(l)), glow: glowMaterial(), water: waterMaterial() };
    // the hand-over distances (squares): near with the inside to 26, the outside only to 70, the massing beyond
    const LV = [[-100, 26, 1, BAND], [26, 70, BAND, BAND], [70, FAR, BAND, 12]];
    [0, 1, 2].forEach((l) => { mats.solid[l].userData.ls.value.set(...LV[l]); mats.glass[l].userData.ls.value.set(...LV[l]); });
    designs.LV = LV;
    const ids = [...new Set(placed.map((h) => h.id))]; let done = 0;
    await Promise.all(ids.map(async (id) => {
      const def = man.data.houses[id] || man.data.props[id]; if (!def) return;
      const g = await gltfLoader.loadAsync(BASE + def.file + '?v=' + VV); g.scene.updateMatrixWorld(true);
      const lv = [0, 1, 2].map(() => ({ solid: [], glass: [], glow: [], water: [], int: [], intglow: [], intglass: [] })), dg = {};
      g.scene.traverse((o) => {
        if (!o.isMesh) return;
        let q = o, L = -1, key = ''; while (q) { const mm = /^LOD(\d)_(\w+?)(?:\.\d+)?$/.exec(q.name); if (mm) { L = +mm[1]; key = mm[2]; } q = q.parent; }
        if (L < 0) return;
        const mats_ = [].concat(o.material), geo = o.geometry;
        const groups = geo.groups && geo.groups.length ? geo.groups : [{ start: 0, count: geo.index ? geo.index.count : geo.attributes.position.count, materialIndex: 0 }];
        for (const gr of groups) {
          const mat = mats_[gr.materialIndex] || mats_[0]; const name = (mat && mat.name) || '';
          const sub = geo.index ? subGeometry(geo, gr.start, gr.count) : geo.clone();
          if (key.startsWith('DOOR_')) { (dg[key] = dg[key] || []).push({ geo: sub, mat: name, part: 0 }); continue; }
          sub.applyMatrix4(o.matrixWorld);
          let bucket = /Glass/.test(name) ? 'glass' : /Lamp/.test(name) ? 'glow' : /Water/.test(name) ? 'water' : 'solid';
          if (key === 'INT') bucket = bucket === 'solid' ? 'int' : bucket === 'glow' ? 'intglow' : 'intglass';      // the inside: drawn only close by (or when you're in)
          lv[L][bucket].push({ geo: sub, mat: name, part: key === 'ROOF' ? 1 : key === 'INT' ? 2 : 0 });      // (release 84: 2 = the furniture)
        }
      });
      const d = { id, def, isProp: !man.data.houses[id], lv: lv.map((x) => Object.fromEntries(Object.entries(x).map(([k, v]) => [k, v.length ? merge(v, layerOf) : null]))), doors: {} };
      for (const [k, list] of Object.entries(dg)) d.doors[k.slice(5)] = { geo: merge(list.filter((p) => !/Glass/.test(p.mat)), layerOf), glass: list.some((p) => /Glass/.test(p.mat)) ? merge(list.filter((p) => /Glass/.test(p.mat)), layerOf) : null };
      designs.set(id, d); done++; if (progress) progress(done, ids.length);
    }));
    build(); prewarm();
  }
  function subGeometry(geo, start, count) {
    const idx = geo.index.array.slice(start, start + count), g = new THREE.BufferGeometry();
    for (const [k, a] of Object.entries(geo.attributes)) g.setAttribute(k, a.clone());
    g.setIndex(new THREE.BufferAttribute(new Uint32Array(idx), 1)); return g;
  }
  // per design and level: one instanced mesh per kind (solid, glass, lamps, water); which instances it draws is worked out
  // a few times a second (only the houses at that level's distance and in view), so far levels cost nothing
  const groupsByDesign = [];
  function build() {
    const byId = new Map(); for (const h of placed) { if (!designs.has(h.id)) continue; if (!byId.has(h.id)) byId.set(h.id, []); byId.get(h.id).push(h); }
    const q = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0), S = new THREE.Vector3(M, M, M);
    for (const [id, list] of byId) {
      const d = designs.get(id);
      for (const h of list) { q.setFromAxisAngle(UP, h.rot); h.m4 = new THREE.Matrix4().compose(new THREE.Vector3(h.x, h.base, h.y), q.clone(), S); }
      const G = { d, list, lv: [] };
      d.lv.forEach((L, l) => {
        const row = [];
        for (const [kind, geo] of Object.entries(L)) {
          if (!geo) continue;
          const mat = kind === 'solid' || kind === 'int' ? mats.solid[l] : kind === 'glass' || kind === 'intglass' ? mats.glass[l] : kind === 'water' ? mats.water : mats.glow;
          const im = new THREE.InstancedMesh(geo, mat, list.length); im.count = 0; im.visible = false; im.frustumCulled = false;
          im.renderOrder = kind === 'glass' || kind === 'water' || kind === 'intglass' ? 3 : 0; im.userData.inner = kind.startsWith('int'); scene.add(im); row.push(im);
        }
        G.lv[l] = row;
      });
      groupsByDesign.push(G);
      // doors: one mesh per house; turned about their hinge (the plan's hinge, in the house's metres)
      list.forEach((h) => {
        for (const dd of ((!d.isProp && d.def.plan && d.def.plan.doors) || [])) {
          const dgeo = d.doors[dd.name]; if (!dgeo) continue;
          const grp = new THREE.Group(); grp.matrixAutoUpdate = false; grp.matrix.copy(h.m4); grp.matrixWorldNeedsUpdate = true; scene.add(grp);
          const pivot = new THREE.Group(); pivot.position.set(dd.hinge[0], 0, -dd.hinge[1]); grp.add(pivot);       // Blender (x, y) -> glTF (x, -y)
          pivot.add(new THREE.Mesh(dgeo.geo, mats.solid[0])); if (dgeo.glass) pivot.add(new THREE.Mesh(dgeo.glass, mats.glass[0]));
          // inwards is -out: the turn that takes the leaf's direction towards -out
          const al = new THREE.Vector3(dd.along[0], 0, -dd.along[1]), inw = new THREE.Vector3(-dd.out[0], 0, dd.out[1]);
          const sign = Math.sign(new THREE.Vector3().crossVectors(al, inw).y) || 1;
          const c = Math.cos(h.rot), s = Math.sin(h.rot), lx = (dd.hinge[0] + dd.along[0] * dd.w / 2) * M, lz = -(dd.hinge[1] + dd.along[1] * dd.w / 2) * M;
          doors.push({ grp, pivot, sign, x: h.x + lx * c + lz * s, y: h.y - lx * s + lz * c, a: 0, house: h });
        }
      });
    }
  }
  // the inside view draws the solid parts two-sided: that shader is compiled now, while loading, so walking in never stutters
  function prewarm() {
    const shown = []; scene.traverse((o) => { if (o.isInstancedMesh && !o.visible && mats.solid.includes(o.material)) { o.visible = true; o.count = Math.max(1, o.count); shown.push(o); } });
    for (const m of mats.solid) { m.side = THREE.DoubleSide; m.needsUpdate = true; }
    try { renderer.compile(scene, new THREE.PerspectiveCamera()); } catch (_) { /* compiled on first use instead */ }
    for (const m of mats.solid) { m.side = THREE.FrontSide; m.needsUpdate = true; }
    try { renderer.compile(scene, new THREE.PerspectiveCamera()); } catch (_) { /* */ }
    for (const o of shown) { o.visible = false; o.count = 0; }
  }
  // ------------------------------------------------------------------ every frame
  let cutHouse = null, acc = 1, shown = null, anim = 0, lastFloor = 0, cutaway = false;      // (release 83: the cut-away is a choice; the room camera needs none)
  const frus = new THREE.Frustum(), pm = new THREE.Matrix4(), sph = new THREE.Sphere(), tmp = new THREE.Vector3();
  function assign(camPos, camera) {
    if (camera) { camera.updateMatrixWorld(); pm.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse); frus.setFromProjectionMatrix(pm); }
    const LV = designs.LV;
    for (const G of groupsByDesign) {
      const cnt = [0, 0, 0]; let ci = 0;
      for (const h of G.list) {
        const d = Math.hypot(h.x - camPos.x, h.y - camPos.z);
        if (camera) { const hh = h.hgt || (h.r || 4) * 0.8; sph.center.set(h.x, h.base + hh / 2, h.y); sph.radius = Math.max(h.r || 4, hh / 2) + 1; if (!frus.intersectsSphere(sph)) continue; }
        for (let l = 0; l < 3; l++) {
          const L = LV[l]; if (d < L[0] - L[2] - 1 || d > L[1] + 1) continue;
          for (const im of G.lv[l] || []) if (!im.userData.inner) im.setMatrixAt(cnt[l], h.m4); cnt[l]++;
        }
        // the inside (rooms, furniture, lamps): only within 12 squares of the camera, or the house you're in
        // (the house you're in: its inside always drawn)
        if (d < INNER_FAR || h === cutHouse || h === shown) { for (const im of G.lv[0] || []) if (im.userData.inner) im.setMatrixAt(ci, h.m4); ci++; }
      }
      for (let l = 0; l < 3; l++) for (const im of G.lv[l] || []) { const n = im.userData.inner ? ci : cnt[l]; im.count = n; im.visible = n > 0; im.instanceMatrix.needsUpdate = true; }
    }
    for (const d of doors) d.grp.visible = Math.hypot(d.x - camPos.x, d.y - camPos.z) < LV[0][1] + 1;
  }
  function update(dt, camPos, P, night, camera) {
    uni.uCam.value.copy(camPos); uni.uNight.value = night || 0;
    acc += dt; if (acc > 0.15) { acc = 0; assign(camPos, camera); }
    // doors open (about 100 degrees, inwards) when the player is within 1.6 squares, and close again behind them
    for (const d of doors) {
      const want = Math.hypot(P.x - d.x, P.y - d.y) < 1.6 || (cutHouse && cutHouse === d.house) ? 1 : 0;
      d.a += (want - d.a) * Math.min(1, dt * 5); d.pivot.rotation.y = d.sign * d.a * 1.75;
    }
    // inside a house: its roof and everything above waist height are lifted away
    const was = cutHouse; cutHouse = null;
    for (const h of W.houses || []) if (h.inside && h.inside.some((r) => P.x > r[0] && P.x < r[1] && P.y > r[2] && P.y < r[3])) { cutHouse = h; break; }
    if (was !== cutHouse) assign(camPos, camera);
    W.insideHouse = cutHouse;                 // (the plants clear the air above the house you're in)
    // (release 82, IC05) the cut eases in as you enter (the roof and storeys above fade, the walls on the camera's side
    // come down) and out as you leave; a house's cut stays shown until it has faded, then the next one's begins
    const cutFor = cutaway ? cutHouse : null;
    if (shown !== cutFor && (!shown || anim < 0.01)) { shown = cutFor; anim = 0; }
    const goal = shown && shown === cutFor ? 1 : 0;
    anim += (goal - anim) * (1 - Math.exp(-dt / 0.16)); if (goal === 0 && anim < 0.01) anim = 0;
    if (shown) {
      const b = shown.box; uni.uCutBox.value.set(b[0], b[1], b[2], b[3]);
      if (shown === cutHouse && P.floor != null) lastFloor = P.floor;
      // the storey's ceiling: the next level up less the slab (a building's levels), or 2.45 m over a bungalow's floor
      const next = (shown.levels || []).find((l) => l > lastFloor + 0.5 * M), ceil = next != null ? next - 0.34 * M : lastFloor + 2.45 * M;
      const full = shown.base + ((shown.plan.bounds[4] || 6) + 1) * M;
      uni.uCutY.value = full + (ceil - full) * anim; uni.uLowY.value = full + (lastFloor + 0.62 * M - full) * anim; uni.uAnim.value = anim;
      const dx = camPos.x - P.x, dz = camPos.z - P.y, dl = Math.hypot(dx, dz);
      // (the camera nearly straight above the player, risen over a neighbour: keep the last direction, not a jittery one)
      if (dl > 0.3) uni.uSide.value.set(P.x, P.y, dx / dl, dz / dl); else { uni.uSide.value.x = P.x; uni.uSide.value.y = P.y; }
    } else { uni.uCutBox.value.set(1e9, 1e9, 1e9, 1e9); uni.uCutY.value = 1e9; uni.uLowY.value = 1e9; uni.uAnim.value = 0; }
    const side = shown ? THREE.DoubleSide : THREE.FrontSide;
    for (const m of mats.solid) if (m.side !== side) { m.side = side; m.needsUpdate = true; }
  }
  return {
    loadAll, update, prewarm, setCutaway: (v) => { cutaway = !!v; }, inside: () => cutHouse, cutState: () => ({ house: shown && shown.id, anim, cutY: uni.uCutY.value, lowY: uni.uLowY.value }), _groups: groupsByDesign, _mats: () => mats, _uni: uni,
    stats: () => ({ designs: designs.size, houses: (W.houses || []).length, props: (W.houseProps || []).length, meshes: groupsByDesign.reduce((n, G) => n + G.lv.flat().filter((m) => m && m.visible).length, 0), doors: doors.length }),
  };
}
