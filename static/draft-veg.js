// The Draft Game's vegetation: trees, bushes, grass and flowers from the Vegetation Library (Draft Game Assets/Vegetation
// Library, made in the Vegetation Tutorials V01-V30). WORLD.veg lists every planted tree and bush (map squares).
// Release 71 (the owner: "Remove the swaying animation", "I get dizzy when they change their appearance when I'm far and
// when approaching them", "I don't like them to load bit by bit", "just don't load those that are really hidden like
// behind the mountain", "fill ground with same height small grass"):
//   - nothing sways;
//   - every model is loaded before the world is shown (loadAll), none one by one;
//   - no flat far pictures: a tree is always its own 3D model. Near, the full model; further, the lighter model. The two
//     blend into each other over a few squares, pixel by pixel, so there is no moment where a tree changes;
//   - plants hidden behind the land (a hill, a mountain, the canyon wall), out of view, too far away or beyond the map's
//     edge are not drawn (beyond the edge: not even loaded);
// Release 72 (the owner: "optimize the tree foliage system for mobile ... LOD0-LOD3 ... smooth transitions"; "inside the trees
// don't make it individual leaves anymore, just the outside"): every tree and bush is the Vegetation Library's crown shell
// (lesson V31) in three models, LOD0 near, LOD1 middle, LOD2 far, and trees beyond that are LOD3, a picture on two fixed
// crossed cards (they keep the tree's own turn: they never swing round to the camera). Each level fades into the next pixel
// by pixel over a few squares (aLs = where it starts and ends, and how long each fade is). The leaf cards are lit as the
// crown's skin (their normals from Blender), on both sides.
// Release 74 (the owner: "LODs design should match the shape and colors so that when going near or far from the trees/bushes
// transition won't be that noticeable"; lesson V32): LOD1 and LOD2 are now made from LOD0's own leaf clusters (the same
// places, fewer and bigger), so the outline and colour hold through every hand-over; the far pictures are baked from LOD2
// in these same textures, colour and facing, and lit here like the models (they were drawn with Blender's light baked
// in, much darker); the models' textures are read the glTF way up (v down; some leaves drew nothing before).
//   - the short grass: one even height, on the grass map's cells (80% of grass ground), in tiles round the player that
//     fade in at the edge; the ground beyond is painted the same grass (draft-3d.js), so no edge shows.
import * as THREE from 'three';

const BASE = '/static/draft-veg/', VV = 7;           // VV: the library's version (new files, same names)
// (4 Dec 2026, the owner: 'the grass, trees and mountains are too dark') the colour lifts (linear); the leaves' far
// pictures take the leaves' own, so a tree does not change at its hand-over
// (5 Dec 2026) the world is now lit by one even light, not a sun from one side (draft-sky.js FLAT): the leaves no
// longer need lifting out of the sun's shade, so they are brightened less (they washed out pale lime at 1.75)
const LEAF_B = 1.25, BARK_B = 1.15, GRASS_B = 2.1, FLOWER_B = 1.5;
const BAND = 5, BAND3 = 10, FAR_FADE = 15;        // squares: the blend between models, into the far picture, and out at the far limit
const BAYER = `float vegBayer(vec2 p) {
  ivec2 q = ivec2(mod(p, 4.0));
  int i = q.x + q.y * 4;
  float m[16] = float[16](0.0, 8.0, 2.0, 10.0, 12.0, 4.0, 14.0, 6.0, 3.0, 11.0, 1.0, 9.0, 15.0, 7.0, 13.0, 5.0);
  return (m[i] + 0.5) / 16.0;
}
`;
// (release 90) a cut-out leaf or blade keeps its fullness at a distance: further away the graphics chip reads smaller,
// blurrier copies of the picture (mipmaps), whose soft edges fall under the cut-out test, so leaves and grass thinned out
// and vanished with distance. The picture's alpha is raised by how far down the copies it reads (a quarter per level).
const MIP_ALPHA = `#include <map_fragment>
#ifdef USE_MAP
  { vec2 mts = vec2(textureSize(map, 0)), mdu = dFdx(vMapUv * mts), mdv = dFdy(vMapUv * mts);
    diffuseColor.a *= 1.0 + 0.25 * max(0.0, 0.5 * log2(max(dot(mdu, mdu), dot(mdv, mdv)))); }
#endif`;
const IP = `#ifdef USE_INSTANCING
    vec3 ip = vec3(instanceMatrix[3][0], instanceMatrix[3][1], instanceMatrix[3][2]);
  #else
    vec3 ip = vec3(0.0);
  #endif
`;
export function startVeg({ scene, W, maxAniso, gltfLoader }) {
  // plants beyond the map's edge (where the player can never go) are neither loaded nor drawn
  const inMap = (v) => W.x0 == null || (v.x >= W.x0 && v.x <= W.x1 && v.y >= W.y0 && v.y <= W.y1);
  const M = 0.68, man = W.vegManifest, items = (W.veg || []).filter(inMap);
  const coarse = matchMedia('(pointer: coarse)').matches;
  // (release 90, the owner: "the distance or LODs of bushes and grasses: they're vanishing even if they're still near or
  // within the sight and only appear slowly when just super near") bushes drawn much further, grass tufts further and
  // grown in over a longer stretch; the leaves and blades keep their fullness at a distance (MIP_ALPHA below)
  // (AM08) with the Alps the fog thins, so the trees reach across the map: LOD0-2 at the agreed distances, then the far
  // pictures (two fixed crossed cards each) out to TREE_FAR
  const TREE_FAR = man.impostor ? (coarse ? 400 : 600) : (coarse ? 110 : 150), BUSH_FAR = coarse ? 75 : 100, BUSH_FADE = 20, SHADOW_FAR = coarse ? 40 : 60;   // too far away: not drawn (they thin out into the haze)
  const GR = coarse ? 24 : 32, GFADE = 9, GSTEP = coarse ? 0.38 : 0.33, TS = 12, GRASS_M = 0.32;   // (release 72) tufts to 24 squares; beyond, the painted grass ground
  const uni = { uCam: { value: new THREE.Vector3() }, uPlayer: { value: new THREE.Vector3() }, uR: { value: GR }, uGF: { value: GFADE } };
  const tl = new THREE.TextureLoader(), texCache = new Map(), texWait = [];
  const tex = (f, srgb, model) => {        // model: a texture of the .glb models (their coordinates are glTF's: v runs down)
    if (!texCache.has(f)) {
      let t; texWait.push(new Promise((ok) => { t = tl.load(BASE + f + '?v=' + VV, ok, undefined, ok); }));
      t.anisotropy = maxAniso; t.wrapS = t.wrapT = THREE.RepeatWrapping; if (model) t.flipY = false; if (srgb) t.colorSpace = THREE.SRGBColorSpace; texCache.set(f, t);
    }
    return texCache.get(f);
  };
  // the blend between levels: aLs = (starts at, ends at, fade in over, fade out over) in squares from the camera. A level
  // shows the pixels whose dither value lies between its fade-out and its fade-in, so two neighbouring levels always share
  // the pixels between them exactly (never both, never neither)
  const SHOW = `float dd = distance(ip.xz, uCam.xz);
  float fin = aLs.x < -50.0 ? 1.0 : clamp((dd - aLs.x + aLs.z) / aLs.z, 0.0, 1.0);
  float fout = clamp((dd - aLs.y + aLs.w) / aLs.w, 0.0, 1.0);
  vShow = vec2(fout, fin);`;
  function blended(mat, leaf, inst) {
    mat.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, uni);
      sh.vertexShader = `${inst ? 'attribute vec2 aCellXY;\n' : ''}attribute vec4 aLs;\nuniform vec3 uCam;\nvarying vec2 vShow;\n` + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
  ${IP}
  ${SHOW}`);
      if (inst) sh.vertexShader = sh.vertexShader.replace('#include <uv_vertex>', `#include <uv_vertex>
  vMapUv = (aCellXY + vec2(uv.x, 1.0 - uv.y)) / 16.0; vMapUv.y = 1.0 - vMapUv.y;`);
      sh.fragmentShader = 'varying vec2 vShow;\n' + BAYER + sh.fragmentShader.replace('void main() {', `void main() {
  float vb = vegBayer(gl_FragCoord.xy);
  if (vb < vShow.x || vb >= vShow.y) discard;`);
      // leaves: lit as the crown's skin on both sides (the back of a card is not the shade under it)
      if (leaf) sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n  normal = normalize(vNormal);');
      if (leaf) sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', MIP_ALPHA);
    };
    // (AM08) its own shader key: three.js shares one compiled program between materials whose settings match, whatever
    // their onBeforeCompile does - the lit far pictures once matched the road paint, which then drew with their shader
    // (and vanished)
    mat.customProgramCacheKey = () => 'veg' + (leaf ? 'L' : 'B') + (inst ? 'I' : '');
    return mat;
  }
  const mats = new Map();
  // (release 85) the anime foliage (Anime Foliage Tutorials F05): cel shading. The leaf textures are white silhouettes; the
  // colour is the species' palette in crisp bands by how much a surface faces the sun (shadow -> body -> light -> highlight),
  // the core tone mixed in by the model's ambient occlusion (vertex colour), flowers keep their own colour. Leaf cards seen
  // edge-on fade out (no streaks). The bark is mapped from the model's own axes (no stretching). Night: the sun's colour
  // and strength scale it all; the street and window lamps add their light (draft-lights.js patches these materials too).
  const AF = man.af || null;
  const lin = (h) => new THREE.Color(h);
  function afMaterial(kind, texKey, palKey) {
    const leaf = kind === 'leaf';
    const tones = (leaf ? AF.pal[palKey] : AF.bark[palKey]) || ['#203020', '#304a30', '#4a6a40', '#70904c', '#a8c870'];
    const t5 = leaf ? tones : [tones[0], tones[0], tones[1], tones[2], tones[3]];
    const file = leaf ? AF.masks[texKey] : AF.barkTex[palKey];
    const m = new THREE.MeshLambertMaterial({ map: file ? tex(file, true, true) : null, alphaTest: leaf ? 0.5 : 0, side: leaf ? THREE.DoubleSide : THREE.FrontSide });
    blended(m, leaf);
    const base = m.onBeforeCompile;
    const U = { uP0: { value: lin(t5[0]) }, uP1: { value: lin(t5[1]) }, uP2: { value: lin(t5[2]) }, uP3: { value: lin(t5[3]) }, uP4: { value: lin(t5[4]) } };
    m.onBeforeCompile = (sh, r) => {
      base(sh, r);
      Object.assign(sh.uniforms, U);
      sh.vertexShader = `#ifndef USE_COLOR
attribute vec4 color;
#endif
varying float vAfAO;
varying vec3 vAfP;
varying vec3 vAfN;
` + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
  vAfAO = color.r; vAfP = position; vAfN = normal;`);
      let f = `uniform vec3 uP0, uP1, uP2, uP3, uP4;
varying float vAfAO;
varying vec3 vAfP;
varying vec3 vAfN;
` + sh.fragmentShader;
      if (!leaf) f = f.replace('#include <map_fragment>', `{ vec3 an = abs(normalize(vAfN)); an /= (an.x + an.y + an.z);
    vec4 tb = texture2D(map, vAfP.zy * vec2(1.1, 0.42)) * an.x + texture2D(map, vAfP.xz * 1.1) * an.y + texture2D(map, vAfP.xy * vec2(1.1, 0.42)) * an.z;
    diffuseColor *= tb; }`);
      else f = f.replace('#include <alphatest_fragment>', `#include <alphatest_fragment>
  { vec3 gN = normalize(cross(dFdx(vViewPosition), dFdy(vViewPosition)));
    if (abs(dot(gN, normalize(vViewPosition))) < 0.12) discard; }`);
      f = f.replace('#include <opaque_fragment>', `
  #if NUM_DIR_LIGHTS > 0
  { vec3 sd = directionalLights[0].direction; float ndl = dot(normal, sd);
    float sunK = length(directionalLights[0].color) / 2.944;
    vec3 c = mix(uP1, uP2, smoothstep(-0.06, 0.0, ndl));
    c = mix(c, uP3, smoothstep(0.30, 0.36, ndl));
    c = mix(c, uP4, smoothstep(0.80, 0.86, ndl));
    c = mix(uP0, c, clamp(vAfAO, 0.0, 1.0));
    float tl = dot(diffuseColor.rgb, vec3(0.3333));
    vec3 cel = c * tl;
    float mx = max(max(diffuseColor.r, diffuseColor.g), diffuseColor.b), mn = min(min(diffuseColor.r, diffuseColor.g), diffuseColor.b);
    float sat = (mx - mn) / max(mx, 1e-3);
    cel = mix(cel, diffuseColor.rgb * dot(c, vec3(0.3333)) / max(dot(uP2, vec3(0.3333)), 1e-3), smoothstep(0.12, 0.3, sat));
    vec3 sunCol = directionalLights[0].color / max(length(directionalLights[0].color), 1e-3) * 1.732;
    vec3 lamp = max(reflectedLight.directDiffuse / max(diffuseColor.rgb, vec3(0.03)) - directionalLights[0].color * max(ndl, 0.0) * RECIPROCAL_PI, vec3(0.0));
    outgoingLight = cel * mix(vec3(0.24, 0.26, 0.34), sunCol, clamp(sunK, 0.0, 1.15)) + cel * lamp * 1.1; }
  #endif
  #include <opaque_fragment>`);
      sh.fragmentShader = f;
    };
    m.customProgramCacheKey = () => 'af' + (leaf ? 'L' : 'B') + texKey + palKey;          // one program per palette (their uniforms differ)
    return m;
  }
  // (AM08, the owner: "If our current foliage designs dont match the alpine design ... feel free to completely redesign
  // them") the Alpine Foliage Library (Draft Game Assets/Alpine Foliage Library, Alpine Mountain Tutorials AM06): cards
  // baked from film-quality scans in one atlas, each card tinted (its vertex colour, stored at half strength: doubled
  // here), lit as the crown's skin (the models' bent normals); cards seen edge-on fade out (no streaks)
  const ALP = man.alp || null;
  function alpMaterial(leaf, bark) {
    const m = leaf ? new THREE.MeshStandardMaterial({ map: tex(ALP.atlas, true, true), normalMap: tex(ALP.atlasN, false, true), alphaTest: 0.4, side: THREE.DoubleSide, roughness: 0.78, metalness: 0, vertexColors: true })
      : new THREE.MeshStandardMaterial({ map: tex(ALP.bark[bark].map, true, true), normalMap: tex(ALP.bark[bark].normal, false, true), roughness: 0.92, metalness: 0 });
    blended(m, leaf);
    const base = m.onBeforeCompile, tx = (ALP.tint_x || 2).toFixed(2);
    m.onBeforeCompile = (sh, r) => {
      base(sh, r);
      if (!leaf) { sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
  diffuseColor.rgb *= ${BARK_B.toFixed(2)};`); return; }
      sh.fragmentShader = sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
  diffuseColor.rgb *= ${tx} * ${LEAF_B.toFixed(2)};`).replace('#include <alphatest_fragment>', `#include <alphatest_fragment>
  { vec3 gN = normalize(cross(dFdx(vViewPosition), dFdy(vViewPosition)));
    if (abs(dot(gN, normalize(vViewPosition))) < 0.1) discard; }`);
    };
    m.customProgramCacheKey = () => 'alp' + (leaf ? 'L' : 'B');
    return m;
  }
  function materialFor(name) {        // the .glb carries material names only; the textures come from the manifest
    if (mats.has(name)) return mats.get(name);
    let m;
    if (ALP && (name === 'AF_Cards' || /^AF_Bark_/.test(name))) {
      const bk = name.replace(/^AF_Bark_/, ''); m = alpMaterial(name === 'AF_Cards', ALP.bark[bk] ? bk : Object.keys(ALP.bark)[0]); mats.set(name, m); return m;
    }
    const afL = AF && /^VEG_Leaf_AF_([A-Za-z]+)__([A-Za-z]+)/.exec(name), afB = AF && /^VEG_Bark_AF_([A-Za-z]+)_GAME/.exec(name);
    if (afL || afB) { m = afL ? afMaterial('leaf', afL[1], afL[2]) : afMaterial('bark', null, afB[1]); mats.set(name, m); return m; }
    const bark = /^VEG_Bark_(.+)_GAME/.exec(name), leaf = /^VEG_Leaf_(.+)$/.exec(name), orn = /^VEG_Orn_(.+)$/.exec(name);
    const gl = man.version >= 3;          // (release 74) the models' textures the glTF way up
    if (bark && man.textures['bark:' + bark[1]]) { const t = man.textures['bark:' + bark[1]]; m = new THREE.MeshStandardMaterial({ map: tex(t.map, true, gl), normalMap: tex(t.normal, false, gl), roughness: 0.95, metalness: 0 }); }
    else if (leaf && man.textures['leaf:' + leaf[1]]) { const t = man.textures['leaf:' + leaf[1]]; m = new THREE.MeshStandardMaterial({ map: tex(t.map, true, gl), normalMap: tex(t.normal, false, gl), alphaTest: 0.45, side: THREE.DoubleSide, roughness: 0.8, metalness: 0 }); }
    else if (orn) { const k = Object.keys(man.ornaments).find((x) => orn[1].endsWith(x) || orn[1].startsWith(x)); m = new THREE.MeshStandardMaterial({ color: new THREE.Color(man.ornaments[k] || '#8A6A4A'), roughness: 0.5 }); }
    else m = new THREE.MeshStandardMaterial({ color: 0x6b5a48, roughness: 0.9 });
    blended(m, !!leaf); mats.set(name, m); return m;
  }

  // ------------------------------------------------------------------ groups of planted items, one per model
  const sets = new Map();
  for (const it of items) {
    const def = (it.k === 'b' ? man.bushes : man.trees)[it.id]; if (!def) continue;
    if (!sets.has(it.id)) {
      // heavier models hand over to their lighter model sooner (a triangle budget, not one distance for all)
      const t = def.tris || [20000, 4000, 1000], k = coarse ? 0.7 : 1, bush = it.k === 'b', cl = (v, a, b) => Math.min(b, Math.max(a, v));
      const s1 = (bush ? cl(40000 / t[0], 7, 16) : cl(150000 / t[0], 10, 28)) * k, s2 = (bush ? cl(12000 / t[1], 16, 34) : cl(80000 / t[1], 28, 60)) * k;
      const far = bush ? BUSH_FAR : TREE_FAR, s3 = !bush && def.cell != null ? Math.min(cl(40000 / (t[2] || 400), 70, 110) * k, far - 20) : Infinity;
      const lv = [[-100, s1, 1, BAND], [s1, s2, BAND, BAND], [s2, Math.min(s3, far), BAND, s3 < far ? BAND3 : bush ? BUSH_FADE : FAR_FADE]];
      sets.set(it.id, { id: it.id, def, bush, lv, s3, far, items: [], state: 'idle', parts: [[], [], []] });
    }
    const isc = (it.sc || 1) * (def.scale || 1);                        // (AM08) an Alpine tree sized to the old tree's height
    const m4 = new THREE.Matrix4(), s = M * isc, base = W.terrainAt(it.x, it.y) - (it.sink || 0) * M;
    m4.compose(new THREE.Vector3(it.x, base, it.y), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), it.r || 0), new THREE.Vector3(s, s, s));
    sets.get(it.id).items.push({ x: it.x, y: it.y, m: m4, r: it.r || 0, sc: isc, base, top: (def.h || 3) * s, hid: false });
  }
  async function load(set) {
    set.state = 'loading';
    try {
      const g = await gltfLoader.loadAsync(BASE + set.def.file + '?v=' + VV);
      g.scene.updateMatrixWorld(true);
      g.scene.traverse((o) => {
        if (!o.isMesh) return;
        let q = o, lod = -1; while (q) { const mm = /^LOD([012])/.exec(q.name); if (mm) lod = +mm[1]; q = q.parent; }
        if (lod < 0) return;
        const geo = o.geometry.clone(); geo.applyMatrix4(o.matrixWorld);
        if (geo.getAttribute('color') && !set.def.af && !set.def.alp) geo.deleteAttribute('color');          // the wind colours: nothing sways now (the anime models' colour is their ambient occlusion: kept)
        const n = geo.getAttribute('position').count, ls = new Float32Array(n * 4), L = set.lv[lod];
        for (let i = 0; i < n; i++) ls.set(L, i * 4);
        geo.setAttribute('aLs', new THREE.BufferAttribute(ls, 4));
        const im = new THREE.InstancedMesh(geo, materialFor(o.material.name || ''), set.items.length); im.count = 0; im.visible = false; im.frustumCulled = false; scene.add(im);
        set.parts[lod].push(im);
      });
      set.state = 'ready';
    } catch (e) { console.warn('vegetation', set.id, e); set.state = 'failed'; }
  }
  // every model at once, before the world is shown (six downloads at a time), then every texture they use
  async function loadAll(progress) {
    const todo = [...sets.values()], all = todo.length + 1; let done = 0;
    const worker = async () => { while (todo.length) { await load(todo.shift()); done++; if (progress) progress(done, all); } };
    await Promise.all(Array.from({ length: 6 }, worker));
    for (let n = 0; n < texWait.length; n = texWait.length) await Promise.all(texWait.slice(n));
    if (progress) progress(all, all);
  }

  // ------------------------------------------------------------------ LOD3: far trees as pictures on two fixed crossed cards
  // (front and side views rendered from LOD0; one sheet, one draw for all of them). The cards turn with the tree, never
  // with the camera, and match the model where they take over.
  const impItems = [...sets.values()].filter((s) => s.s3 < Infinity);
  const impCap = Math.max(1, impItems.reduce((n, s) => n + s.items.length, 0));
  const ig = new THREE.BufferGeometry();
  { // quad A (front view, seen from -z) in XY; quad B (side view, seen from +x) in ZY; unit size, base at 0
    const p = [-0.5, 0, 0, 0.5, 0, 0, 0.5, 1, 0, -0.5, 1, 0, 0, 0, 0.5, 0, 0, -0.5, 0, 1, -0.5, 0, 1, 0.5];
    const uv = [0, 0, 0.5, 0, 0.5, 1, 0, 1, 0.5, 0, 1, 0, 1, 1, 0.5, 1];
    ig.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); ig.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    // (release 74) each card's own facing (A faces +z, B faces +x) and the direction along it (A +x, B -z): the facing sheet is
    // read in these
    ig.setAttribute('normal', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0], 3));
    ig.setAttribute('aT', new THREE.Float32BufferAttribute([1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, -1, 0, 0, -1, 0, 0, -1, 0, 0, -1], 3));
    ig.setIndex([0, 1, 2, 0, 2, 3, 4, 5, 6, 4, 6, 7]);
  }
  const impCell = new THREE.InstancedBufferAttribute(new Float32Array(impCap * 2), 2), impLs = new THREE.InstancedBufferAttribute(new Float32Array(impCap * 4), 4);
  ig.setAttribute('aCellXY', impCell); ig.setAttribute('aLs', impLs);
  // (release 74) lit like the models: the leaves' own colour (no light baked in) and, per pixel, which way the crown faces
  // there (in the card's space), turned with the tree; the same material model as the leaves (roughness 0.8)
  const impLit = !!(man.impostor && man.impostor.lit && man.impostor.normal);
  const impMat = impLit ? new THREE.MeshStandardMaterial({ map: tex(man.impostor.file, true), alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.8, metalness: 0 })
    : new THREE.MeshLambertMaterial({ map: man.impostor ? tex(man.impostor.file, true) : null, alphaTest: 0.5, side: THREE.DoubleSide });
  blended(impMat, false, true);
  if (impLit) {
    const impN = tex(man.impostor.normal, false), base = impMat.onBeforeCompile;
    impMat.onBeforeCompile = (sh) => {
      base(sh); sh.uniforms.tImpN = { value: impN };
      if (man.alp) sh.fragmentShader = sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
  diffuseColor.rgb *= ${LEAF_B.toFixed(2)};`);
      sh.vertexShader = 'attribute vec3 aT;\nvarying vec3 vImpT;\nvarying vec3 vImpN;\nvarying vec3 vImpU;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
  mat3 im3 = mat3(instanceMatrix);
  vImpT = normalize(normalMatrix * (im3 * aT)); vImpN = normalize(normalMatrix * (im3 * normal)); vImpU = normalize(normalMatrix * vec3(0.0, 1.0, 0.0));`);
      sh.fragmentShader = 'uniform sampler2D tImpN;\nvarying vec3 vImpT;\nvarying vec3 vImpN;\nvarying vec3 vImpU;\n' + sh.fragmentShader.replace('#include <normal_fragment_begin>', `#include <normal_fragment_begin>
  { vec3 nt = texture2D(tImpN, vMapUv).xyz * 2.0 - 1.0; if (!gl_FrontFacing) nt.z = -nt.z; normal = normalize(nt.x * vImpT + nt.y * vImpU + nt.z * vImpN); }`);
    };
  }
  const imp = new THREE.InstancedMesh(ig, impMat, impCap);
  imp.count = 0; imp.visible = false; imp.frustumCulled = false; scene.add(imp);

  // soft round shadows under trees and bushes, fading out with distance
  const shc = document.createElement('canvas'); shc.width = shc.height = 64;
  { const x = shc.getContext('2d'), gd = x.createRadialGradient(32, 32, 0, 32, 32, 32); gd.addColorStop(0, 'rgba(0,0,0,.42)'); gd.addColorStop(0.6, 'rgba(0,0,0,.2)'); gd.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = gd; x.fillRect(0, 0, 64, 64); }
  const shGeo = new THREE.PlaneGeometry(1, 1); shGeo.rotateX(-Math.PI / 2);
  const shMat = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(shc), transparent: true, depthWrite: false });
  shMat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, uni);
    sh.vertexShader = 'uniform vec3 uCam;\nvarying float vA;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
  ${IP}
  vA = 1.0 - smoothstep(${(SHADOW_FAR - 12).toFixed(1)}, ${SHADOW_FAR.toFixed(1)}, distance(ip.xz, uCam.xz));`);
    sh.fragmentShader = 'varying float vA;\n' + sh.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n  diffuseColor.a *= vA;');
  };
  const shCap = items.length || 1, shadows = new THREE.InstancedMesh(shGeo, shMat, shCap);
  shadows.count = 0; shadows.frustumCulled = false; shadows.renderOrder = 1; scene.add(shadows);

  // ------------------------------------------------------------------ the short grass and the flowers, in tiles round the player
  const gmap = W.grassMap, dens = W.vegDensity, layers = W.vegDensityLayers || [], NPD = 249, NL = layers.length;
  const flowers = Object.entries(man.flowers || {}).map(([name, d]) => ({ name: 'FLW_' + name, d, layer: layers.indexOf('FLW_' + name) }));
  const cardGeo = new THREE.BufferGeometry();
  { const p = [], uv = [], q = [], n = [], idx = [];
    for (let k = 0; k < 2; k++) {          // two crossed cards (release 72: three cost a third more for no visible gain)
      const a = (k * Math.PI) / 2 + 0.4, c = Math.cos(a), s = Math.sin(a), b = p.length / 3;
      for (const [x, y, u, v] of [[-0.5, 0, 0, 0], [0.5, 0, 1, 0], [0.56, 1, 1, 1], [-0.56, 1, 0, 1]]) { p.push(x * c, y, x * s); uv.push(u, v); q.push(k); n.push(0, 1, 0); }
      idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
    }
    cardGeo.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); cardGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    cardGeo.setAttribute('aQuad', new THREE.Float32BufferAttribute(q, 1)); cardGeo.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); cardGeo.setIndex(idx);
  }
  // a card picks one of its sheet's four pictures; it grows in from nothing at its outer edge (no line, no pop), and a far
  // layer grows in where a near one shrinks away (uIn: its inner edge; -100: none)
  function cardMat(map, own, lift = GRASS_B) {
    const m = new THREE.MeshLambertMaterial({ map: tex(map, true), alphaTest: 0.5, side: THREE.DoubleSide });   // (release 72) simple lighting: the grass is the most-drawn thing on screen
    m.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, uni, own || {});
      sh.vertexShader = 'attribute float aCell; attribute float aQuad;\nuniform vec3 uPlayer; uniform float uR; uniform float uGF; uniform float uIn; uniform float uIF;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
  ${IP}
  float pd = distance(ip.xz, uPlayer.xz);
  transformed *= (1.0 - smoothstep(uR - uGF, uR, pd)) * smoothstep(uIn - uIF, uIn, pd);`)
        .replace('#include <uv_vertex>', `#include <uv_vertex>
  float cq = mod(aQuad + aCell, 4.0);
  vMapUv = uv * 0.5 + vec2(mod(cq, 2.0), floor(cq / 2.0)) * 0.5;`);
      // both sides of a card are lit from above (the back of a blade is not the shade under it)
      sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n  normal = normalize(vNormal);').replace('#include <map_fragment>', MIP_ALPHA + `
  diffuseColor.rgb *= ${lift.toFixed(2)};`);
    };
    m.customProgramCacheKey = () => 'card' + lift;                    // (grass and flowers lift differently: their own programs)
    return m;
  }
  // (release 91, the owner: "The sunflower is not yet showing on this distance. It should be and farther. As long as the
  // area can be seen they should have already appeared along with other bushes and grasses") the flowers are no longer
  // part of the small grass patch round the player: each kind is one batch reaching as far as the bushes (a small kind
  // less far: it would be under a pixel), and a lighter outer ring of grass (fewer, bigger tufts) carries the grass on
  // from where the dense near grass ends
  const FR = coarse ? 75 : 100, GFAR = coarse ? 55 : 80, FFADE = 12, FGSTEP = GSTEP * 2.2, FGSIZE = 1.5;
  const grassMat = cardMat(man.grass.Lawn.map, { uIn: { value: -100 }, uIF: { value: 1 } });
  const farGrassMat = cardMat(man.grass.Lawn.map, { uR: { value: GFAR }, uGF: { value: FFADE }, uIn: { value: GR }, uIF: { value: GFADE } });
  for (const f of flowers) { f.R = FR * Math.min(1, Math.max(0.4, f.d.size / 0.8)); f.mat = cardMat(f.d.map, { uR: { value: f.R }, uGF: { value: FFADE }, uIn: { value: -100 }, uIF: { value: 1 } }, FLOWER_B); }
  const GN = gmap ? gmap.n : 0, GNY = gmap ? (gmap.ny || gmap.n) : 0, GHY = gmap ? (gmap.halfY || gmap.half) : 0;   // (release 78: wider than tall)
  const unwarpX = W.unwarpX || ((X) => X);
  const grassAt = (x, y, out) => {            // the grass map (bilinear) at a map square: [grows 0..1, dry 0..1]
    if (!gmap) { out[0] = out[1] = 0; return out; }
    const fc = Math.max(0, Math.min(GN - 1.001, ((x - 28) / M + gmap.half) * 2 - 0.5)), fr = Math.max(0, Math.min(GNY - 1.001, (GHY - (y - 28) / M) * 2 - 0.5));
    const c0 = Math.floor(fc), r0 = Math.floor(fr), a = fc - c0, b = fr - r0, d = gmap.data;
    for (let ch = 0; ch < 2; ch++) {
      const i = (r0 * GN + c0) * 4 + ch, j = i + GN * 4;
      out[ch] = ((d[i] * (1 - a) + d[i + 4] * a) * (1 - b) + (d[j] * (1 - a) + d[j + 4] * a) * b) / 255;
    }
    return out;
  };
  const densAt = (L, X, Y) => {
    if (!dens || L < 0) return 0;
    const c = Math.round(unwarpX(X) + 124), r = Math.round(Y + 124); if (c < 0 || r < 0 || c >= NPD || r >= NPD) return 0;   // (the density maps are in the lessons' metres)
    return dens[(r * NPD + c) * NL + L] / 255;
  };
  const hash = (a, b, s) => { let h = (a * 374761393 + b * 668265263 + s * 2147483647) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16; return (h >>> 0) / 4294967296; };
  const tmpM = new THREE.Matrix4(), tmpQ = new THREE.Quaternion(), tmpS = new THREE.Vector3(), tmpP = new THREE.Vector3(), tmpC = new THREE.Color(), UP = new THREE.Vector3(0, 1, 0), ga = [0, 0];
  function cardMesh(mat, list, tinted, wide = 1) {
    const geo = cardGeo.clone(), cell = new Float32Array(list.length);
    const im = new THREE.InstancedMesh(geo, mat, list.length); im.frustumCulled = false;
    list.forEach((c, n) => {
      tmpP.set(c[0], c[1], c[2]); tmpQ.setFromAxisAngle(UP, c[3]); tmpS.set(c[4] * wide, c[4], c[4] * wide); tmpM.compose(tmpP, tmpQ, tmpS); im.setMatrixAt(n, tmpM); cell[n] = c[5];
      if (tinted) im.setColorAt(n, tmpC.setRGB(c[6], c[7], c[8]));
    });
    geo.setAttribute('aCell', new THREE.InstancedBufferAttribute(cell, 1));
    scene.add(im); return im;
  }
  const tiles = new Map();
  function buildTile(ti, tj) {
    const x0 = ti * TS, y0 = tj * TS, grass = [];
    const s = GRASS_M * M;
    // the short grass: every lattice cell whose grass map says grass, all one height
    for (let i = Math.ceil(x0 / GSTEP); i < Math.ceil((x0 + TS) / GSTEP); i++) for (let j = Math.ceil(y0 / GSTEP); j < Math.ceil((y0 + TS) / GSTEP); j++) {
      const x = (i + hash(i, j, 1)) * GSTEP, y = (j + hash(i, j, 2)) * GSTEP;
      grassAt(x, y, ga); if (ga[0] < 0.5) continue;
      const v = 0.9 + 0.12 * hash(i, j, 5), dry = ga[1];
      grass.push([x, W.terrainAt(x, y) - 0.02, y, hash(i, j, 6) * 6.283, s * (0.96 + 0.08 * hash(i, j, 8)), Math.floor(hash(i, j, 7) * 4), v * (1 + 0.15 * dry), v * (1 - 0.05 * dry), v * (1 - 0.5 * dry)]);
    }
    const meshes = [];
    if (grass.length) meshes.push(cardMesh(grassMat, grass, true, 1.9));          // wide tufts that join into one carpet
    tiles.set(ti + ',' + tj, { ti, tj, meshes, n: grass.length });
  }
  const tileDist = (ti, tj, px, py) => Math.hypot(Math.max(ti * TS - px, 0, px - (ti + 1) * TS), Math.max(tj * TS - py, 0, py - (tj + 1) * TS));
  function keepTiles(px, py, all) {
    for (const [k, t] of tiles) if (tileDist(t.ti, t.tj, px, py) > GR + 6) { for (const m of t.meshes) { scene.remove(m); m.geometry.dispose(); m.dispose(); } tiles.delete(k); }
    const want = [];
    for (let ti = Math.floor((px - GR) / TS); ti <= Math.floor((px + GR) / TS); ti++) for (let tj = Math.floor((py - GR) / TS); tj <= Math.floor((py + GR) / TS); tj++) {
      const d = tileDist(ti, tj, px, py); if (d < GR && !tiles.has(ti + ',' + tj)) want.push([d, ti, tj]);
    }
    want.sort((a, b) => a[0] - b[0]);
    for (const [, ti, tj] of all ? want : want.slice(0, 1)) buildTile(ti, tj);
  }

  // ------------------------------------------------------------------ (release 91) the flowers and the far grass
  // Each tile's cards are worked out once (kept while it is in reach) and copied into one batch per kind: few draws.
  const farTiles = new Map();
  function pack(list, tinted, wide) {
    const n = list.length, m = new Float32Array(n * 16), c = new Float32Array(n), col = tinted ? new Float32Array(n * 3) : null;
    list.forEach((q, k) => {
      tmpP.set(q[0], q[1], q[2]); tmpQ.setFromAxisAngle(UP, q[3]); tmpS.set(q[4] * wide, q[4], q[4] * wide); tmpM.compose(tmpP, tmpQ, tmpS); tmpM.toArray(m, k * 16); c[k] = q[5];
      if (tinted) { col[k * 3] = q[6]; col[k * 3 + 1] = q[7]; col[k * 3 + 2] = q[8]; }
    });
    return { m, c, col, n };
  }
  function farTile(ti, tj) {
    const x0 = ti * TS, y0 = tj * TS, fl = flowers.map(() => []), g = [], town = W.vegTown || null;
    // flowers: the density maps' flowers, the town's flower beds (a coarser lattice)
    const FST = 0.55;
    for (let i = Math.ceil(x0 / FST); i < Math.ceil((x0 + TS) / FST); i++) for (let j = Math.ceil(y0 / FST); j < Math.ceil((y0 + TS) / FST); j++) {
      const x = (i + hash(i, j, 11)) * FST, y = (j + hash(i, j, 12)) * FST, X = (x - 28) / M, Y = -(y - 28) / M;
      const inTown = Math.abs(unwarpX(X)) < 43 && Math.abs(Y) < 43;
      let tot = 0; const w = flowers.map((f) => { const v = inTown ? (town ? town(f.name, x, y) : 0) : densAt(f.layer, X, Y); tot += v; return v; });
      if (tot <= 0.001 || hash(i, j, 13) > Math.min(1, tot) * 0.92) continue;
      if (inTown && W.onFloor && W.onFloor(x, y, 0.1)) continue;
      if (W.waterAt) { const l = W.waterAt(x, y); if (l != null && W.terrainAt(x, y) - l < 0.12 * M) continue; }   // (release 76) no flowers in the water
      let pick = hash(i, j, 14) * tot, k = 0; for (; k < w.length - 1; k++) { pick -= w[k]; if (pick <= 0) break; }
      fl[k].push([x, W.terrainAt(x, y) - 0.03, y, hash(i, j, 16) * 6.283, flowers[k].d.size * M * 0.9 * (0.85 + 0.3 * hash(i, j, 15)), Math.floor(hash(i, j, 17) * 4)]);
    }
    // the far grass: a coarser lattice of bigger tufts, the same greens
    const s = GRASS_M * M * FGSIZE;
    for (let i = Math.ceil(x0 / FGSTEP); i < Math.ceil((x0 + TS) / FGSTEP); i++) for (let j = Math.ceil(y0 / FGSTEP); j < Math.ceil((y0 + TS) / FGSTEP); j++) {
      const x = (i + hash(i, j, 21)) * FGSTEP, y = (j + hash(i, j, 22)) * FGSTEP;
      grassAt(x, y, ga); if (ga[0] < 0.5) continue;
      const v = 0.9 + 0.12 * hash(i, j, 25), dry = ga[1];
      g.push([x, W.terrainAt(x, y) - 0.02, y, hash(i, j, 26) * 6.283, s * (0.96 + 0.08 * hash(i, j, 28)), Math.floor(hash(i, j, 27) * 4), v * (1 + 0.15 * dry), v * (1 - 0.05 * dry), v * (1 - 0.5 * dry)]);
    }
    farTiles.set(ti + ',' + tj, { ti, tj, fl: fl.map((l) => pack(l, false, 1)), g: pack(g, true, 1.9) });
  }
  // one batch per kind: grown when it must hold more
  const batches = new Map();
  function fillBatch(key, mat, parts, tinted) {
    let n = 0; for (const q of parts) n += q.n;
    let im = batches.get(key);
    if (!im || im.userData.cap < n) {
      if (im) { scene.remove(im); im.geometry.dispose(); im.dispose(); }
      const cap = Math.ceil(n * 1.3) + 256, geo = cardGeo.clone();
      geo.setAttribute('aCell', new THREE.InstancedBufferAttribute(new Float32Array(cap), 1));
      im = new THREE.InstancedMesh(geo, mat, cap); im.userData.cap = cap; im.frustumCulled = false;
      if (tinted) im.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3);
      scene.add(im); batches.set(key, im);
    }
    const M16 = im.instanceMatrix.array, C = im.geometry.getAttribute('aCell'), CO = im.instanceColor;
    let o = 0;
    for (const q of parts) { M16.set(q.m, o * 16); C.array.set(q.c, o); if (tinted) CO.array.set(q.col, o * 3); o += q.n; }
    im.count = n; im.visible = n > 0; im.instanceMatrix.needsUpdate = true; C.needsUpdate = true; if (tinted) CO.needsUpdate = true;
  }
  let farAt = null;
  function keepFar(px, py, all) {
    const R = Math.max(FR, GFAR), want = [];
    for (const [k, t] of farTiles) if (tileDist(t.ti, t.tj, px, py) > R + 24) farTiles.delete(k);
    for (let ti = Math.floor((px - R) / TS); ti <= Math.floor((px + R) / TS); ti++) for (let tj = Math.floor((py - R) / TS); tj <= Math.floor((py + R) / TS); tj++) {
      const d = tileDist(ti, tj, px, py); if (d < R && !farTiles.has(ti + ',' + tj)) want.push([d, ti, tj]);
    }
    want.sort((a, b) => a[0] - b[0]);
    const todo = all ? want : want.slice(0, 3);
    for (const [, ti, tj] of todo) farTile(ti, tj);
    if (!todo.length && farAt && Math.hypot(px - farAt[0], py - farAt[1]) < 3) return;
    farAt = [px, py];
    // each kind: the tiles within its reach; the far grass: not the tiles wholly inside the dense near grass
    const far = (t) => Math.hypot(Math.max(Math.abs(t.ti * TS - px), Math.abs((t.ti + 1) * TS - px)), Math.max(Math.abs(t.tj * TS - py), Math.abs((t.tj + 1) * TS - py)));
    const list = [...farTiles.values()].map((t) => [t, tileDist(t.ti, t.tj, px, py)]);
    flowers.forEach((f, k) => fillBatch('f' + k, f.mat, list.filter(([t, d]) => d < f.R && t.fl[k].n).map(([t]) => t.fl[k]), false));
    fillBatch('g', farGrassMat, list.filter(([t, d]) => d < GFAR && t.g.n && far(t) > GR - GFADE).map(([t]) => t.g), true);
  }

  // ------------------------------------------------------------------ plants hidden behind the land are not drawn
  // a plant counts as seen while a point a little above its top can be seen from the camera (so it is already there as it
  // comes into view over a ridge)
  function hiddenFrom(cx, cy, cz, it) {
    const dx = it.x - cx, dz = it.y - cz, d = Math.hypot(dx, dz); if (d < 18) return false;
    const ty = it.base + it.top + 2 + d * 0.03, n = Math.ceil(d / 2.5);
    for (let k = 1; k < n; k++) { const f = k / n; if (W.terrainAt(cx + dx * f, cz + dz * f) > cy + (ty - cy) * f + 0.2) return true; }
    return false;
  }

  // ------------------------------------------------------------------ every few frames: which plants are drawn, near or far
  // plants out of the camera's view are not drawn either; the view is taken wider than the screen (and checked again
  // as soon as the camera turns a little), so a plant is always there before it reaches the screen's edge
  let acc = 1, occAcc = 1, lastA = null, lastO = null, started = false, lastIns = null;
  const lastQ = new THREE.Quaternion(), frus = new THREE.Frustum(), pm = new THREE.Matrix4(), sph = new THREE.Sphere();
  const far = (a, p, h, v) => !a || Math.hypot(p.x - a.x, p.z - a.z) > h || Math.abs(p.y - a.y) > v;
  function update(dt, camPos, P, camera) {
    uni.uCam.value.copy(camPos); uni.uPlayer.value.set(P.x, 0, P.y);
    keepTiles(P.x, P.y, !started); keepFar(P.x, P.y, !started); started = true;
    acc += dt; occAcc += dt;
    const turned = camera && camera.quaternion.angleTo(lastQ) > 0.03;
    // (release 75) inside a house the camera looks down into it: the trees and bushes round it are not drawn then
    const ins = W.insideHouse || null; if (ins !== lastIns) { lastIns = ins; acc = 1; }
    if (acc < 0.2 && !turned && !far(lastA, camPos, 0.8, 0.8)) return;
    acc = 0; lastA = { x: camPos.x, y: camPos.y, z: camPos.z };
    if (camera) { lastQ.copy(camera.quaternion); camera.updateMatrixWorld(); pm.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse); frus.setFromProjectionMatrix(pm); }
    const occ = occAcc > 0.3 || far(lastO, camPos, 2, 1);
    if (occ) { occAcc = 0; lastO = { x: camPos.x, y: camPos.y, z: camPos.z }; }
    let ns = 0, ni = 0;
    for (const set of sets.values()) {
      if (set.state !== 'ready') continue;
      const c = [0, 0, 0];
      for (const it of set.items) {
        if (occ) it.hid = hiddenFrom(camPos.x, camPos.y, camPos.z, it);
        if (it.hid) continue;
        if (ins && it.x > ins.box[0] - 4 && it.x < ins.box[1] + 4 && it.y > ins.box[2] - 4 && it.y < ins.box[3] + 4) continue;
        const d = Math.hypot(it.x - camPos.x, it.y - camPos.z);
        if (d > set.far) continue;
        if (camera && d > 6) { sph.center.set(it.x, it.base + it.top * 0.5, it.y); sph.radius = it.top * 0.6 + Math.max(set.def.w || 2, 2) * M * it.sc * 0.5 + 2 + d * 0.2; if (!frus.intersectsSphere(sph)) continue; }
        for (let l = 0; l < 3; l++) {
          const L = set.lv[l]; if (d < L[0] - L[2] - 1 || d > L[1] + 1) continue;
          for (const im of set.parts[l]) im.setMatrixAt(c[l], it.m); c[l]++;
        }
        if (d > set.s3 - BAND3 - 1 && ni < impCap) {
          // the picture's frame (as rendered): ortho = max(h x 1.04, w x 2.08) tall, half as wide, its foot 5% of h below the ground
          const s = M * it.sc, h = set.def.h, ortho = Math.max(h * 1.04, set.def.w * 2.08);
          tmpP.setFromMatrixPosition(it.m); tmpP.y -= 0.05 * h * s; tmpQ.setFromAxisAngle(UP, it.r); tmpS.set(ortho * 0.5 * s, ortho * s, ortho * 0.5 * s);
          tmpM.compose(tmpP, tmpQ, tmpS); imp.setMatrixAt(ni, tmpM); impCell.setXY(ni, set.def.cell % 16, Math.floor(set.def.cell / 16)); impLs.setXYZW(ni, set.s3, set.far, BAND3, FAR_FADE); ni++;
        }
        if (d < SHADOW_FAR && ns < shCap) {
          const w = Math.max(0.6, set.def.w * 0.55) * M * it.sc; tmpP.setFromMatrixPosition(it.m); tmpP.y += 0.04; tmpQ.identity(); tmpS.set(w, 1, w);
          tmpM.compose(tmpP, tmpQ, tmpS); shadows.setMatrixAt(ns++, tmpM);
        }
      }
      for (const lv of [0, 1, 2]) for (const im of set.parts[lv]) { im.count = c[lv]; im.visible = c[lv] > 0; im.instanceMatrix.needsUpdate = true; }
    }
    imp.count = ni; imp.visible = ni > 0; imp.instanceMatrix.needsUpdate = true; impCell.needsUpdate = true; impLs.needsUpdate = true;
    shadows.count = ns; shadows.visible = ns > 0; shadows.instanceMatrix.needsUpdate = true;
  }
  function setLight() {}
  return {
    loadAll, update, setLight, _sets: () => sets, _uni: uni,
    stats: () => ({ models: [...sets.values()].filter((s) => s.state === 'ready').length, sets: sets.size, items: items.length, hidden: [...sets.values()].reduce((n, s) => n + s.items.filter((i) => i.hid).length, 0), tiles: tiles.size, grass: [...tiles.values()].reduce((n, t) => n + t.n, 0), far: Object.fromEntries([...batches].map(([k, im]) => [k, im.count])) }),
  };
}
