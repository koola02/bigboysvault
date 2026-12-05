// The Draft Game's 3D World (release 65): the same world as the 2D Map, in three.js. The camera turns round the
// character (drag, or Q and E; pinch or the wheel to zoom) and the D-pad moves them the way the camera looks, as in
// GTA. Pictures stand upright, always turned to the camera; a character shows the side of its sheet the camera sees
// (front, back, sides and between). A thing with a 3D model (.glb) is that model, its walk, run and idle played.
// One map square is one unit; the map's x is x and its y is z.
import * as THREE from 'three';
import { createLights } from '/static/draft-lights.js?v=10';
import { createCameraRig } from '/static/draft-camera.js?v=17';

// (4 Dec 2026, the owner: "This mountain is too dark") the Alps' baked colour shows a forest as its canopy seen from
// above, a near-black green. The map's own Alpine slopes carry few trees, so their bare ground took that colour (and
// went almost black on the side away from the sun); they now take the Alpine meadow's green, and the far mountains'
// forests turn to it towards the map, so map and mountains still meet without a seam. One function for both shaders
// (the ground's here, the Alps' in draft-alps.js). c: the baked colour (linear); near: 1 on and beside the map, 0 far out
export const ALPS_LIFT = `
vec3 alpsLift(vec3 c, float near) {
  float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
  float forest = (1.0 - smoothstep(0.03, 0.08, l)) * smoothstep(-0.005, 0.01, c.g - c.r);
  vec3 tgt = mix(vec3(0.055, 0.095, 0.03), vec3(0.11, 0.175, 0.042), near) * (0.85 + 0.3 * smoothstep(0.01, 0.06, l));
  return mix(c * 2.2, tgt, forest);
}`;
export function start(ctx) {
  const { host, world: W, P, walkers, opt, frameOf, dirOfAngle, ready, things } = ctx;
  let veg = null;                           // (release 70) the vegetation module, once loaded
  let sky = null;                           // (release 73) the sky module, once loaded
  let houses = null;                        // (release 75) the bungalows, once loaded
  let water = null;                         // (release 76) the sea, the river and the pond, once loaded
  // (release 76) what the landscape's shader needs from the water: the water's level map (wet ground beside it), the
  // caustics texture (light patterns under it), the time and the sun. Filled in once the water has loaded.
  const blankT = new THREE.DataTexture(new Uint8Array(4), 1, 1); blankT.needsUpdate = true;
  const waterU = { tWLvl: { value: blankT }, tWCau: { value: blankT }, uWT: { value: 0 }, uWSun: { value: new THREE.Color(0, 0, 0) }, uWOn: { value: 0 } };
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  host.append(renderer.domElement);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(55, 1, 0.1, 700);
  const hemi = new THREE.HemisphereLight(0xe6f2ff, 0x4d6b3b, 1.2);
  const sun = new THREE.DirectionalLight(0xffffff, 1.7); sun.position.set(-30, 50, 20);
  scene.add(hemi, sun, sun.target);
  hemi.layers.enable(1); sun.layers.enable(1);           // (stage AM08) they light the Alps' pass too (layer 1)
  const maxAniso = renderer.capabilities.getMaxAnisotropy();
  const texOf = new Map();
  function tex(img) {
    if (!texOf.has(img)) { const t = new THREE.Texture(img); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = maxAniso; t.needsUpdate = true; texOf.set(img, t); }
    return texOf.get(img);
  }
  const wOf = (im) => im.naturalWidth || im.width, hOf = (im) => im.naturalHeight || im.height;

  // a soft sky-to-earth environment for reflections (release 68): metals (the lamps' and plaza's brass) and wet or
  // polished surfaces need something to reflect, or they render black
  {
    const pm = new THREE.PMREMGenerator(renderer), es = new THREE.Scene(), g = new THREE.SphereGeometry(50, 32, 16), p = g.attributes.position, cols = [];
    const top = new THREE.Color(0xbfdcf5), hor = new THREE.Color(0xf2eadc), bot = new THREE.Color(0x6b5a48), c = new THREE.Color();
    for (let i = 0; i < p.count; i++) { const t = p.getY(i) / 50; if (t >= 0) c.copy(hor).lerp(top, Math.min(1, t * 1.6)); else c.copy(hor).lerp(bot, Math.min(1, -t * 3)); cols.push(c.r, c.g, c.b); }
    g.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
    es.add(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide })));
    scene.environment = pm.fromScene(es, 0.02).texture; pm.dispose(); g.dispose();
  }

  // ------------------------------------------------------------------ ground (release 68: the Ground Library's compacted soil), grid
  const gr = things.GROUNDS[0], span = Math.max(W.w, W.h) * 4;
  let ground;
  if (gr && !gr.builtin && gr.img) {      // a ground picture uploaded on Game Access still wins
    const gtex = tex(gr.img); gtex.wrapS = gtex.wrapT = THREE.RepeatWrapping; gtex.repeat.set(span / gr.size, span / gr.size);
    ground = new THREE.Mesh(new THREE.PlaneGeometry(span, span), new THREE.MeshStandardMaterial({ map: gtex, roughness: 1 }));
  } else {
    const tl = new THREE.TextureLoader(), rep = span / (4 * 0.68);
    const ld = (n, srgb) => { const t = tl.load(`/static/draft-ground/soil_${n}.webp`); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep, rep); t.anisotropy = maxAniso; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; };
    const orm = ld('orm'), geo = new THREE.PlaneGeometry(span, span, 112, 112), pos = geo.attributes.position, col = [];
    // broad soft patches (5-20 m across) so the 4 m soil texture never shows a repeat
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), y = pos.getY(i);
      const n = 0.5 + 0.22 * Math.sin(x * 0.21 + 1.3) * Math.sin(y * 0.17 + 0.4) + 0.16 * Math.sin(x * 0.53 + y * 0.41 + 2.1) + 0.12 * Math.sin(x * 0.09 - y * 0.13);
      const v = 0.84 + 0.2 * n; col.push(v, v * 0.985, v * 0.965);
    }
    geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    ground = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: ld('basecolor', true), normalMap: ld('normal'), roughnessMap: orm, aoMap: orm, vertexColors: true, roughness: 1, metalness: 0 }));
  }
  ground.rotation.x = -Math.PI / 2; ground.position.set(W.w / 2, 0, W.h / 2); ground.material.userData.noOcc = true;
  if (W.hasTerrain) {
    // (release 69) the landscape replaces the flat soil: the soil stays only as the far ground outside the map's square,
    // just below the sea floor's edge (four strips round the landscape, so it never shows through the canyon or pond)
    // (release 88) round the extended landscape: x -165..315 m, y -124..324 m
    const ex = W.ext || { x0: -165, x1: 165, y0: -124, y1: 124 }, xa = 28 + ex.x0 * 0.68, xb = 28 + ex.x1 * 0.68, za = 28 - ex.y1 * 0.68, zb = 28 - ex.y0 * 0.68, out = 400;
    for (const [cx, cz, w, d] of [[(xa + xb) / 2, za - out / 2, xb - xa + 2 * out, out], [(xa + xb) / 2, zb + out / 2, xb - xa + 2 * out, out], [xa - out / 2, (za + zb) / 2, out, zb - za], [xb + out / 2, (za + zb) / 2, out, zb - za]]) {
      const gg = new THREE.PlaneGeometry(w, d), uv = gg.attributes.uv;
      for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) * w) / span, (uv.getY(i) * d) / span);     // same texture size as the town's soil
      gg.setAttribute('color', new THREE.Float32BufferAttribute(new Array(uv.count * 3).fill(0.9), 3));
      const g = ground.clone(); g.geometry = gg; g.position.set(cx, -2.4, cz); scene.add(g);
    }
    setTimeout(() => layTerrain().catch((e) => console.warn('terrain', e)), 0);
  } else scene.add(ground);

  // ------------------------------------------------------------------ (release 69) the landscape: Ground Tutorials 12-17
  // 8 x 8 chunks, each with a near (1 m grid) and a far (2 m grid) quality, swapped past 60 squares (about 90 m). One
  // material blends five ground textures by the colour the landscape carries (R dirt, G sand, B rock, A mud; soil where
  // all are 0): the flooring follows the terrain. Rock is projected from three sides, so cliff faces aren't streaked.
  const TL = new THREE.TextureLoader();
  // (release 86) the anime grass ground has a new address (files are cached for a year)
  const ldT = (n, srgb) => { const t = TL.load(`/static/draft-ground/${n}.webp${n === 'terrain_grass_basecolor' ? '?v=93' : ''}`); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = maxAniso; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; };
  function splatMaterial() {
    const u = {};
    for (const k of ['dirt', 'sand', 'rock', 'mud']) u[`t_${k}`] = { value: ldT(`terrain_${k}_basecolor`, true) };
    // (release 78) the four surface normals packed two to a texture (XY each; Z rebuilt): a phone's 16 texture units hold
    // the town's granite as well
    u.n_ds = { value: ldT('terrain_normals_dirt_sand') }; u.n_rm = { value: ldT('terrain_normals_rock_mud') };
    // (release 71) the grass ground: where the grass map says grass, the soil is painted short grass (the same grass the
    // blades are, so the ground far away matches the blades near the player); the map's bare patches stay soil
    u.t_grass = { value: ldT('terrain_grass_basecolor', true) };
    // (release 78, the owner: "Fill the town first with pavement stone granite"): the town's ground is the Ground Library's
    // granite flags (GRD_Stone_Granite, the pavement piece's own surface), painted on the flat town (no pieces to overlap)
    // (release 80, the owner: "Replace plaza area floors with payment stone sandstone"): the square (the town's east half)
    // in the Ground Library's sandstone flags (GRD_Stone_Sandstone). Both stones share one picture side by side and one
    // normal picture (granite XY, sandstone XY), so the phone's texture units stay as they were
    u.t_pave = { value: ldT('town_paving_basecolor', true) }; u.n_pave = { value: ldT('town_paving_normals') };
    const gm = W.grassMap || { data: new Uint8Array(4), n: 1 };
    const gt = new THREE.DataTexture(gm.data, gm.n, gm.ny || gm.n, THREE.RGBAFormat); gt.magFilter = gt.minFilter = THREE.LinearFilter; gt.needsUpdate = true;
    u.t_gmask = { value: gt };
    const m = new THREE.MeshStandardMaterial({ map: ldT('soil_basecolor', true), normalMap: ldT('soil_normal'), roughness: 0.95, metalness: 0 });
    m.userData.noOcc = true;          // (release 83) the ground never turns see-through   // one-sided: the skirts face outwards, and a skirt's back never shows as a dark line along a chunk edge
    m.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, u, waterU);
      sh.vertexShader = 'attribute vec4 splat;\nattribute vec4 alps;\nvarying vec4 vAlps;\nvarying vec4 vSplat;\nvarying vec3 vTP;\nvarying vec3 vTN;\n' + sh.vertexShader.replace('#include <begin_vertex>',
        '#include <begin_vertex>\n  vSplat = splat; vAlps = alps; vTP = (modelMatrix * vec4(position, 1.0)).xyz / 0.68; vTN = normalize(mat3(modelMatrix) * normal);');
      sh.fragmentShader = sh.fragmentShader.replace('void main() {', `
uniform sampler2D t_dirt, t_sand, t_rock, t_mud, n_ds, n_rm, t_grass, t_gmask, t_pave, n_pave;
vec3 nUnpack(vec2 e) { vec2 v = e * 2.0 - 1.0; return vec3(e, sqrt(max(0.0, 1.0 - dot(v, v))) * 0.5 + 0.5); }
uniform sampler2D tWLvl, tWCau; uniform float uWT, uWOn; uniform vec3 uWSun;
float wWet = 0.0;
varying vec4 vSplat; varying vec4 vAlps; varying vec3 vTP; varying vec3 vTN;
${ALPS_LIFT}
float paved() { vec2 m = vec2(vTP.x - 41.1765, 41.1765 - vTP.z); float sea = step(-1.5, m.x) * (1.0 - smoothstep(84.2, 84.6, vTP.z)) * step(m.y, 0.0);   // (release 81) the seafront promenade: the east half to map y 57.4
  return (1.0 - smoothstep(80.6, 81.0, abs(m.x))) * max(1.0 - smoothstep(40.8, 41.2, abs(m.y)), sea); }   // the town: 162 x 82 m
float squareSide() { return step(0.0, vTP.x - 41.1765) * (1.0 - step(78.235, vTP.z)); }      // (release 80) the east half: sandstone; (release 81) but granite on the seafront promenade (map y 53.2-57.4)
vec4 paveAlbedo(vec2 uv) { vec2 g = uv * vec2(0.5, 1.0); return textureGrad(t_pave, vec2(fract(uv.x) * 0.5 + 0.5 * squareSide(), uv.y), dFdx(g), dFdy(g)); }
vec2 grassAt() { return texture2D(t_gmask, vec2(vTP.x - 41.1765 + 165.5, 41.1765 - vTP.z + 124.5) / vec2(481.0, 449.0)).rg; }   // (release 88: 481 x 449 m)
vec3 triW() { vec3 w = pow(abs(normalize(vTN)), vec3(4.0)); return w / (w.x + w.y + w.z); }
vec4 tri(sampler2D t) { vec3 w = triW(), p = vTP / 8.0; return texture2D(t, p.zy) * w.x + texture2D(t, p.xz) * w.y + texture2D(t, p.xy) * w.z; }
float macro() { vec2 p = vTP.xz; return 0.9 + 0.06 * sin(p.x * 0.143 + 1.3) * sin(p.y * 0.116 + 0.4) + 0.05 * sin(p.x * 0.36 + p.y * 0.28 + 2.1) + 0.04 * sin(p.x * 0.061 - p.y * 0.088); }
vec4 splatAlbedo(vec2 uv) {
  vec4 c = texture2D(map, uv);
  vec2 g = grassAt(); vec3 gc = texture2D(t_grass, vTP.xz / 2.4).rgb * vec3(1.45, 1.44, 1.25);   // (lifted 4 Dec 2026: too dark)
  gc = mix(gc, vec3(dot(gc, vec3(0.45, 0.45, 0.1))) * vec3(1.18, 1.0, 0.62), g.g * 0.85);          // dry ground: straw
  c.rgb = mix(c.rgb, gc, smoothstep(0.3, 0.7, g.r));
  c = mix(c, texture2D(t_dirt, uv), vSplat.r); c = mix(c, texture2D(t_sand, uv), vSplat.g);
  c = mix(c, tri(t_rock), vSplat.b); c = mix(c, texture2D(t_mud, uv), vSplat.a);
  c.rgb *= macro();
  { // (AM08) the Alpine slopes: the Alps' colour (the background's: AM05's layers, the forest's canopy), lit like the rest;
    // the local textures keep the detail (their brightness about its mean). Carried by the vertices: this shader has
    // no texture units left (a GPU allows 16)
    if (vAlps.a > 0.004) { float det = clamp(dot(c.rgb, vec3(0.3333)) / 0.42, 0.85, 1.25); c.rgb = mix(c.rgb, alpsLift(vAlps.rgb, 1.0) * det, vAlps.a); }   // (ALPS_LIFT)
  }
  c = mix(c, paveAlbedo(uv) * vec4(vec3(0.96 + 0.08 * macro() - 0.072), 1.0), paved());
  // (release 76) beside and under the water (Water Tutorials W04.6, W05.6, W06.6): the ground darkens and turns glossy
  // where it is wet, in a band above the water (on the beach it breathes with the waves); under the water the sun's
  // light gathers into moving caustics, fading with depth
  if (uWOn > 0.5) {
    vec4 wl = texture2D(tWLvl, vec2(vTP.x - 41.1765 + 165.5, 41.1765 - vTP.z + 124.5) / vec2(481.0, 449.0));   // (release 88)
    if (wl.r > -50.0) {
      float above = vTP.y - wl.r, sea = 1.0 - smoothstep(0.34, 0.5, wl.g);
      float reach = mix(0.16, 0.3, sea) + sea * 0.14 * (0.5 + 0.5 * sin(uWT * 0.78 + vTP.x * 0.05 + vTP.z * 0.02));
      wWet = 1.0 - smoothstep(reach * 0.35, reach, above);
      c.rgb *= mix(1.0, 0.62, wWet);
      float under = -above;
      if (uWOn > 1.5 && under > 0.0) {
        float k = min(texture2D(tWCau, vTP.xz * 0.21 + vec2(0.03, 0.02) * uWT).r, texture2D(tWCau, vTP.xz * 0.27 - vec2(0.02, 0.035) * uWT).r);
        c.rgb += uWSun * k * 0.2 * exp(-under * 0.7) * smoothstep(0.05, 0.3, under);       // soft: a shimmer on the bed, not a net
      }
    }
  }
  return c;
}
vec3 splatNormal(vec2 uv) {
  vec3 n = mix(texture2D(normalMap, uv).xyz, vec3(0.5, 0.5, 1.0), smoothstep(0.3, 0.7, grassAt().r) * 0.7);
  vec4 nDS = texture2D(n_ds, uv), nRM = texture2D(n_rm, uv);
  n = mix(n, nUnpack(nDS.rg), vSplat.r); n = mix(n, nUnpack(nDS.ba), vSplat.g);
  n = mix(n, mix(vec3(0.5, 0.5, 1.0), nUnpack(nRM.rg), 0.3 + 0.7 * triW().y), vSplat.b); n = mix(n, nUnpack(nRM.ba), vSplat.a);
  vec4 np = texture2D(n_pave, uv); n = mix(n, nUnpack(mix(np.rg, np.ba, squareSide())), paved());   // (release 78) the town's granite; (release 80) the square's sandstone
  return n;
}
void main() {`)
        // (the shader still holds its #include lines here: the three chunks are swapped for the blended versions)
        .replace('#include <map_fragment>', 'vec4 sampledDiffuseColor = splatAlbedo( vMapUv ); diffuseColor *= sampledDiffuseColor;')
        .replace('#include <normal_fragment_maps>', 'vec3 mapN = splatNormal( vNormalMapUv ) * 2.0 - 1.0; mapN.xy *= normalScale; normal = normalize( tbn * mapN );')
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix( mix( mix( roughness, 0.55, vSplat.a ), 0.3, wWet ), mix(0.82, 0.88, squareSide()), paved() );');
    };
    return m;
  }
  async function layTerrain() {
    if (!gltf) {
      const [{ GLTFLoader }, SU, { DRACOLoader }] = await Promise.all([import('/static/vendor/three/jsm/loaders/GLTFLoader.js'), import('/static/vendor/three/jsm/utils/SkeletonUtils.js'), import('/static/vendor/three/jsm/loaders/DRACOLoader.js')]);
      gltf = new GLTFLoader(); cloneSkinned = SU.clone;
      // (release 87) the stone bridge is Draco-compressed (its 20,000 triangles in a fraction of the size)
      const dr = new DRACOLoader(); dr.setDecoderPath('/static/vendor/three/draco/'); gltf.setDRACOLoader(dr);
    }
    const src = await gltf.loadAsync('/static/draft-ground/GRD_Terrain_DraftGame.glb?v=7');
    // (AM08) the Alpine slopes' colour: the background's own picture (draft-alps/near.webp: 14,390 m from x -7,125, y -7,100,
    // its top row the north) over the map, read per vertex (linear) where the ground was reshaped (W.alpsWeight)
    let aPx = null;
    try {
      const img = new Image(); img.src = '/static/draft-alps/near.webp?v=1'; await img.decode();
      const S = img.width / 14390, x0 = Math.floor((-165 + 7125) * S) - 2, y0 = Math.floor((7290 - 324) * S) - 2, w = Math.ceil(480 * S) + 6, h = Math.ceil(448 * S) + 6;
      const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const cx = cv.getContext('2d', { willReadFrequently: true });
      cx.drawImage(img, -x0, -y0); aPx = { d: cx.getImageData(0, 0, w, h).data, w, h, x0, y0, S };
    } catch (e) { console.warn('alps colour', e); }
    const lin = (b) => { const c = b / 255; return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); };
    const alpsAttr = (geo) => {
      const p = geo.getAttribute('position'), a = new Float32Array(p.count * 4);
      if (aPx && W.alpsWeight) for (let i = 0; i < p.count; i++) {
        const X = p.getX(i), Y = -p.getZ(i), wt = W.alpsWeight(X, Y) / 255; if (!(wt > 0)) continue;
        const fx = Math.max(0, Math.min(aPx.w - 1.001, (X + 7125) * aPx.S - aPx.x0 - 0.5)), fy = Math.max(0, Math.min(aPx.h - 1.001, (7290 - Y) * aPx.S - aPx.y0 - 0.5));
        const ix = Math.floor(fx), iy = Math.floor(fy), tx = fx - ix, ty = fy - iy, at = (x, y, c) => aPx.d[(y * aPx.w + x) * 4 + c];
        for (let c = 0; c < 3; c++) a[i * 4 + c] = lin((at(ix, iy, c) * (1 - tx) + at(ix + 1, iy, c) * tx) * (1 - ty) + (at(ix, iy + 1, c) * (1 - tx) + at(ix + 1, iy + 1, c) * tx) * ty);
        a[i * 4 + 3] = wt;
      }
      geo.setAttribute('alps', new THREE.BufferAttribute(a, 4));
    };
    src.scene.updateMatrixWorld(true);
    const mat = splatMaterial(), chunks = new Map(), land = new THREE.Group();
    land.scale.setScalar(MSQ); land.position.set(28, 0, 28); scene.add(land);   // metres -> squares; the town's centre on square 28, 28
    src.scene.traverse((o) => {
      if (!o.isMesh) return;
      const m = /^LOD([01])_(\d+)_(\d+)/.exec(o.name); if (!m) return;
      const geo = o.geometry.clone(); geo.applyMatrix4(o.matrixWorld);
      const col = geo.getAttribute('color');
      if (col) {
        let sp = col; if (col.itemSize === 3) { const a = new Float32Array(col.count * 4); for (let i = 0; i < col.count; i++) { a[i * 4] = col.getX(i); a[i * 4 + 1] = col.getY(i); a[i * 4 + 2] = col.getZ(i); } sp = new THREE.BufferAttribute(a, 4); }
        geo.setAttribute('splat', sp); geo.deleteAttribute('color');
      } else geo.setAttribute('splat', new THREE.BufferAttribute(new Float32Array(geo.getAttribute('position').count * 4), 4));
      alpsAttr(geo);
      const key = `${m[2]}_${m[3]}`; if (!chunks.has(key)) chunks.set(key, []);
      chunks.get(key)[+m[1]] = geo;
    });
    for (const [, [g0, g1]] of chunks) {
      if (!g0) continue;
      g0.computeBoundingBox(); const c = g0.boundingBox.getCenter(new THREE.Vector3());
      const lod = new THREE.LOD(); lod.position.copy(c);
      // the points keep their exact landscape positions (moving them would round neighbouring chunks' shared edges
      // differently and open hairline cracks): the LOD sits at the chunk's centre, its meshes are set back by as much
      for (const [i, g] of [[0, g0], [1, g1]]) { if (!g) continue; g.computeBoundingSphere(); const me = new THREE.Mesh(g, mat); me.position.set(-c.x, -c.y, -c.z); lod.addLevel(me, i ? 60 : 0); }
      land.add(lod);
    }
  }

  // the town's ground pieces (release 68): each Ground Library piece loaded once and drawn instanced (one draw per part,
  // however many are laid), at full quality, in metres scaled to squares, lifted where the piece needs it (roads, sidewalks)
  const MSQ = 0.68;
  async function layFloors() {
    if (!W.floors || !W.floors.length) return;
    if (!gltf) {
      const [{ GLTFLoader }, SU, { DRACOLoader }] = await Promise.all([import('/static/vendor/three/jsm/loaders/GLTFLoader.js'), import('/static/vendor/three/jsm/utils/SkeletonUtils.js'), import('/static/vendor/three/jsm/loaders/DRACOLoader.js')]);
      gltf = new GLTFLoader(); cloneSkinned = SU.clone;
      // (release 87) the stone bridge is Draco-compressed (its 20,000 triangles in a fraction of the size)
      const dr = new DRACOLoader(); dr.setDecoderPath('/static/vendor/three/draco/'); gltf.setDRACOLoader(dr);
    }
    const byId = new Map();
    for (const f of W.floors) { if (!byId.has(f.id)) byId.set(f.id, []); byId.get(f.id).push(f); }
    await Promise.all([...byId].map(async ([id, list]) => {
      // (release 87) each piece on its own: one that fails to load never takes the others with it
      let src; try { src = await gltf.loadAsync(`/static/draft-ground/${id}.glb?v=1`); } catch (e) { console.warn('ground piece', id, e); return; }
      src.scene.updateMatrixWorld(true);
      const parts = [];
      src.scene.traverse((o) => { if (!o.isMesh) return; let q = o, far = false; while (q) { if (/^LOD1/.test(q.name)) far = true; q = q.parent; } if (!far) parts.push(o); });
      const place = new THREE.Matrix4(), rot = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), sc = new THREE.Vector3(MSQ, MSQ, MSQ), at = new THREE.Vector3(), mm = new THREE.Matrix4();
      for (const o of parts) {
        for (const m of [].concat(o.material)) {
          for (const k of ['map', 'normalMap', 'roughnessMap', 'aoMap', 'metalnessMap']) if (m[k]) m[k].anisotropy = maxAniso;
          if (m.alphaTest > 0) { m.polygonOffset = true; m.polygonOffsetFactor = -2; m.polygonOffsetUnits = -2; }   // road paint never flickers
        }
        const inst = new THREE.InstancedMesh(o.geometry, o.material, list.length);
        // (release 87) a piece with abs (the stone bridge) stands at its own height, not on the ground
        list.forEach((f, i) => { rot.setFromAxisAngle(up, f.rot); at.set(f.x, f.abs != null ? f.abs * MSQ : W.liftOf(f) * MSQ + W.terrainAt(f.x, f.y), f.y); sc.setScalar(MSQ * (f.s || 1)); place.compose(at, rot, sc); mm.multiplyMatrices(place, o.matrixWorld); inst.setMatrixAt(i, mm); });
        inst.instanceMatrix.needsUpdate = true; inst.computeBoundingSphere(); scene.add(inst);
      }
    }));
  }
  setTimeout(() => layFloors().catch((e) => console.warn('ground pieces', e)), 0);   // after this module's own setup has run
  const grid = new THREE.GridHelper(W.w, W.w, 0xffffff, 0xffffff); grid.material.opacity = 0.18; grid.material.transparent = true; grid.position.set(W.w / 2, 0.02, W.h / 2); scene.add(grid);

  // a soft round shadow under things that stand
  const shc = document.createElement('canvas'); shc.width = shc.height = 64;
  { const x = shc.getContext('2d'), gd = x.createRadialGradient(32, 32, 0, 32, 32, 32); gd.addColorStop(0, 'rgba(0,0,0,.45)'); gd.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = gd; x.fillRect(0, 0, 64, 64); }
  const shMat = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(shc), transparent: true, depthWrite: false });
  const shGeo = new THREE.PlaneGeometry(1, 1); shGeo.rotateX(-Math.PI / 2);
  function shadow(w, d) { const m = new THREE.Mesh(shGeo, shMat); m.scale.set(w, 1, d); m.position.y = 0.015; return m; }

  // ------------------------------------------------------------------ things: models, built-in shapes, or upright pictures
  const billboards = [];
  function picture(img, h, w) {
    const geo = new THREE.PlaneGeometry(w, h); geo.translate(0, h / 2, 0);
    const mat = new THREE.MeshBasicMaterial({ map: tex(img), alphaTest: 0.5, alphaToCoverage: true, side: THREE.DoubleSide });
    const m = new THREE.Mesh(geo, mat); m.rotation.order = 'YXZ'; billboards.push(m); return m;
  }
  const std = (c, flat) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.9, flatShading: !!flat });
  function builtinHouse(w, d, h) {
    const g = new THREE.Group(), wallH = h * 0.55;
    const walls = new THREE.Mesh(new THREE.BoxGeometry(w, wallH, d), std(0xefe3cf)); walls.position.y = wallH / 2; g.add(walls);
    const roof = new THREE.Mesh(new THREE.ConeGeometry(Math.hypot(w, d) / 2 * 1.08, h * 0.45, 4, 1), std(0xb5443a, true)); roof.rotation.y = Math.PI / 4; roof.scale.set(w / Math.hypot(w, d) * 1.41, 1, d / Math.hypot(w, d) * 1.41); roof.position.y = wallH + h * 0.225; g.add(roof);
    const door = new THREE.Mesh(new THREE.BoxGeometry(w * 0.14, wallH * 0.55, 0.08), std(0x6b4a2e)); door.position.set(0, wallH * 0.275, d / 2 + 0.03); g.add(door);
    for (const sx of [-0.3, 0.3]) { const win = new THREE.Mesh(new THREE.BoxGeometry(w * 0.16, wallH * 0.22, 0.06), new THREE.MeshStandardMaterial({ color: 0x8fc4e8, roughness: 0.2, metalness: 0.1 })); win.position.set(w * sx, wallH * 0.6, d / 2 + 0.03); g.add(win); }
    return g;
  }
  function builtinTree(h) {
    const g = new THREE.Group();
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.18, h * 0.45, 7), std(0x6b4a2e)); trunk.position.y = h * 0.225; g.add(trunk);
    for (const [y, r, c] of [[0.5, 0.42, 0x2f6b33], [0.7, 0.34, 0x3d8a3f], [0.86, 0.22, 0x5aab4f]]) { const b = new THREE.Mesh(new THREE.IcosahedronGeometry(h * r * 0.6, 1), std(c, true)); b.position.y = h * y; g.add(b); }
    return g;
  }
  function builtinLamp(h) {
    const g = new THREE.Group();
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.06, h, 8), std(0x2b2f3a)); pole.position.y = h / 2; g.add(pole);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.16, 16, 12), new THREE.MeshStandardMaterial({ color: 0xfff2b8, emissive: 0xffe08a, emissiveIntensity: 0.8 })); bulb.position.y = h; g.add(bulb);
    return g;
  }
  // 3D models, loaded only when the library has one
  let gltf = null, cloneSkinned = null;
  const models = new Map();
  async function model(url) {
    if (!gltf) {
      const [{ GLTFLoader }, SU, { DRACOLoader }] = await Promise.all([import('/static/vendor/three/jsm/loaders/GLTFLoader.js'), import('/static/vendor/three/jsm/utils/SkeletonUtils.js'), import('/static/vendor/three/jsm/loaders/DRACOLoader.js')]);
      gltf = new GLTFLoader(); cloneSkinned = SU.clone;
      // (release 87) the stone bridge is Draco-compressed (its 20,000 triangles in a fraction of the size)
      const dr = new DRACOLoader(); dr.setDecoderPath('/static/vendor/three/draco/'); gltf.setDRACOLoader(dr);
    }
    if (!models.has(url)) models.set(url, gltf.loadAsync(url));
    const src = await models.get(url);
    const sc0 = cloneSkinned(src.scene); lodify(sc0);
    return { scene: sc0, clips: src.animations || [] };
  }
  // (release 67) a model made with two qualities (Soft Civic assets: LOD0 near, LOD1 lighter for far off) shows the
  // near one close to the camera and the far one past LOD_FAR squares, so it is sharp up close and light at a distance
  const LOD_FAR = 16;
  function lodify(root) {
    const near = [], far = [];
    root.traverse((o) => { if (/^LOD0/.test(o.name)) near.push(o); else if (/^LOD1/.test(o.name)) far.push(o); });
    for (const a of near) {
      const b = far.find((x) => x.parent === a.parent); if (!b) continue;
      const parent = a.parent, lod = new THREE.LOD();
      lod.position.copy(a.position); a.position.set(0, 0, 0); b.position.set(0, 0, 0);
      parent.remove(a); parent.remove(b); b.visible = true;
      lod.addLevel(a, 0); lod.addLevel(b, LOD_FAR); parent.add(lod);
    }
  }
  function fitModel(obj, h) {
    const box = new THREE.Box3().setFromObject(obj), size = box.getSize(new THREE.Vector3()), k = size.y > 0 ? h / size.y : 1;
    obj.scale.multiplyScalar(k); const b2 = new THREE.Box3().setFromObject(obj); obj.position.y -= b2.min.y;
    const wrap = new THREE.Group(); wrap.add(obj); return wrap;
  }
  const thingsGroup = new THREE.Group(); scene.add(thingsGroup);
  // (release 83) the local lights: lamps, lanterns, lit windows and room lights that light the world (draft-lights.js)
  const lights = createLights({ W, M: 0.68 });
  let night = 0, patchAcc = 0, bulbs = [];
  for (const o of W.things) {
    if (o.veg) continue;                     // (release 70) a garden tree: drawn by the vegetation module below
    const t = o.t, at = new THREE.Group();
    if (t.kind === 'building') at.position.set(o.x, W.terrainAt(o.x, o.y), o.y - (o.depth || 2) / 2); else at.position.set(o.x, W.heightAt(o.x, o.y, W.terrainAt(o.x, o.y)), o.y);   // on the sidewalk, plaza or promenade
    thingsGroup.add(at);
    if (t.model) {
      model(t.model).then(({ scene: s }) => { const m = fitModel(s, t.size); if (t.kind === 'building') { const box = new THREE.Box3().setFromObject(m).getSize(new THREE.Vector3()); m.scale.multiplyScalar(Math.min(1, (o.wsq || box.x) / Math.max(box.x, 0.01))); } at.add(m); }).catch(() => {});
      at.add(shadow(t.kind === 'building' ? o.wsq : t.size * 0.6, t.kind === 'building' ? o.depth : t.size * 0.6));
    } else if (t.builtin) {
      if (t.kind === 'building') at.add(builtinHouse(o.wsq, o.depth || 3, t.size));
      else if (t.kind === 'tree') at.add(builtinTree(t.size), shadow(1.8, 1.8));
      else at.add(builtinLamp(t.size), shadow(0.6, 0.6));
    } else if (t.img && ready(t.img)) {
      const h = t.size, w = h * (wOf(t.img) / hOf(t.img));
      if (t.kind === 'building') { const m = picture(t.img, h, w); m.userData.upright = true; m.position.z = (o.depth || 2) / 2; at.add(m, shadow(w, (o.depth || 2) * 1.2)); }
      else at.add(picture(t.img, h, w), shadow(w * 0.7, w * 0.35));
    }
  }

  // ------------------------------------------------------------------ people: the sheet's frame for the camera's side, or their model
  function person(e) {
    const c = e.c, p = { e, root: new THREE.Group(), key: '' };
    p.root.add(shadow(c.size * 0.45, c.size * 0.3));
    if (c.model) {
      model(c.model).then(({ scene: s, clips }) => {
        const m = fitModel(s, c.size); p.model = m; p.root.add(m);
        p.mixer = new THREE.AnimationMixer(s);
        const find = (re) => clips.find((a) => re.test(a.name));
        p.acts = { stand: find(/idle|stand|breath/i), walk: find(/walk/i), run: find(/run|sprint|jog/i), jump: find(/jump|fall|air/i) };
        for (const k of Object.keys(p.acts)) p.acts[k] = p.acts[k] ? p.mixer.clipAction(p.acts[k]) : null;
        p.cur = null;
      }).catch(() => {});
    } else if (ready(c.img)) {
      const fr = frameOf(c, 'down', 'stand', 0), cw = Math.max(1, Math.round(fr.sw)), ch = Math.max(1, Math.round(fr.sh));
      p.cv = document.createElement('canvas'); p.cv.width = cw; p.cv.height = ch; p.cx = p.cv.getContext('2d');
      p.tex = new THREE.CanvasTexture(p.cv); p.tex.colorSpace = THREE.SRGBColorSpace; p.tex.anisotropy = maxAniso;
      const h = c.size, w = h * (cw / ch), geo = new THREE.PlaneGeometry(w, h); geo.translate(0, h / 2, 0);
      p.sprite = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: p.tex, alphaTest: 0.5, alphaToCoverage: true, side: THREE.DoubleSide }));
      p.sprite.rotation.order = 'YXZ';
      p.root.add(p.sprite);
      // (release 83) no silhouette any more: release 82 drew the player faintly through whatever stood in front of them -
      // through a sofa or a table it looked as if they walked through it. Tall things in the way turn see-through instead
      // (the see-through tube); low furniture hides the legs, as it really would.
    }
    scene.add(p.root);
    return p;
  }
  function update(p, yaw, pitch, dt) {
    const e = p.e, c = e.c;
    p.root.position.set(e.x, e.floor != null ? e.floor : W.heightAt(e.x, e.y, W.terrainAt(e.x, e.y)), e.y);   // on the kerb, sidewalk, plaza or boardwalk; (release 79) or the floor of the storey they're on
    if (p.sprite) {
      // (release 83) the people are flat pictures (unlit): tinted by the night and by the lights they stand in
      { const R = p.root.position, l = lights.sample(R.x, R.y + c.size * 0.55, R.z), amb = 1 - 0.66 * night, v = Math.min(1.12, amb + l * 0.85);
        p.sprite.material.color.setRGB(Math.min(1.15, amb + l * 0.95), Math.min(1.1, amb + l * 0.78), Math.min(1.05, amb + l * 0.6)); void v; }
      // (release 83, the owner: "Walls and furnitures shouldnt be passable") the picture stands UPRIGHT at the player's
      // feet, turned to the camera, and stretched by 1 / cos(pitch) so it looks the same height on screen as a picture
      // leaning back to face a camera looking down. Release 82 leaned it back and pulled it towards the camera so the
      // wall behind could not cut it - which drew the player over the table, bed or wall in front of them, as if they
      // walked through it. Upright, it sits at its true depth: what is in front covers it (the see-through tube and the
      // silhouette take care of that), and it can never reach into the wall behind.
      const st = 1 / Math.max(0.36, Math.cos(Math.min(1.2, Math.max(0, pitch))));
      for (const m of [p.sprite]) {
        m.position.set(0, e.z || 0, 0); m.scale.set(1, st, 1); m.rotation.y = yaw; m.rotation.x = 0;
      }
      // the facing seen from the camera: right of the screen, and towards the camera ("down" on the sheet)
      const fx = Math.cos(e.face), fz = Math.sin(e.face), right = fx * Math.cos(yaw) - fz * Math.sin(yaw), toward = fx * Math.sin(yaw) + fz * Math.cos(yaw);
      const dir = dirOfAngle(Math.atan2(toward, right)), fr = frameOf(c, dir, e.move, e.t, (pitch * 180) / Math.PI, e.cyc);
      const key = `${fr.sx}|${fr.sy}|${fr.flip}`;
      if (key !== p.key) {
        p.key = key; const x = p.cx; x.clearRect(0, 0, p.cv.width, p.cv.height); x.save();
        if (fr.flip) { x.translate(p.cv.width, 0); x.scale(-1, 1); }
        x.drawImage(c.img, fr.sx, fr.sy, fr.sw, fr.sh, 0, 0, p.cv.width, p.cv.height); x.restore(); p.tex.needsUpdate = true;
      }
    }
    if (p.model) {
      p.model.position.y = e.z || 0; p.model.rotation.y = Math.atan2(Math.cos(e.face), Math.sin(e.face));
      const want = p.acts[e.move] || p.acts.walk || p.acts.stand;
      if (want && want !== p.cur) { want.reset().fadeIn(0.15).play(); if (p.cur) p.cur.fadeOut(0.15); p.cur = want; }
      if (p.cur) p.cur.timeScale = e.move === 'run' && !p.acts.run ? 1.7 : 1;
      p.mixer.update(dt);
    }
  }
  let people = [];
  function makePeople() {
    for (const p of people) scene.remove(p.root);
    people = [person(P), ...walkers.map(person)];
  }
  makePeople();

  // ------------------------------------------------------------------ the camera: turned by dragging, Q and E; zoomed by pinching or the wheel
  // (release 82) the camera rig (draft-camera.js, Indoor Camera Tutorials IC01-IC10): presets by room, smooth moves,
  // collision; `cam` stays as the old handle (yaw, pitch, dist: the player's outdoor view; setting them moves at once)
  const rig = createCameraRig({ W, P, M: 0.68, camera, opt });
  const cam = {
    get yaw() { return rig.yaw; }, set yaw(v) { rig.snap({ yaw: v }); },
    get pitch() { return rig.user.pitch; }, set pitch(v) { rig.snap({ pitch: v }); },
    get dist() { return rig.user.dist; }, set dist(v) { rig.snap({ dist: v }); },
  };
  const el = renderer.domElement, pts = new Map(); let pinch0 = 0, moved = 0, pinched = false, axis = null, sx = 0, sy = 0, gIn = false;
  // (release 89) the input goes only to the controller in use: outdoors, the player's camera; indoors, nothing (the room
  // camera is fixed: no pinch, no swipe, no wheel, no Q/E). A touch that began indoors stays dead until every finger lifts.
  // one finger or the mouse turns the camera (after a few pixels, so a tap never jolts it); two fingers pinch to zoom
  const onDown = (e) => { if (pts.size === 0) gIn = rig.indoor; el.setPointerCapture(e.pointerId); pts.set(e.pointerId, [e.clientX, e.clientY]); moved = 0; axis = null; sx = sy = 0; if (pts.size === 2) { pinched = true; const [a, b] = [...pts.values()]; pinch0 = Math.hypot(a[0] - b[0], a[1] - b[1]); } };
  const onMove = (e) => {
    if (!pts.has(e.pointerId)) return;
    const [px, py] = pts.get(e.pointerId); pts.set(e.pointerId, [e.clientX, e.clientY]);
    if (gIn || rig.indoor) { if (pts.size === 2) pinched = true; return; }
    // (release 83) one finger moves the camera (after a few pixels, so a tap never jolts it) - but not the finger left
    // down after a pinch, until every finger is lifted
    // (the owner, 3 Dec 2026: "making the swipe controls strictly directional") the swipe's main direction is found over
    // its first 10 pixels and kept until the finger lifts: within 35 degrees of level it only turns the camera left or
    // right, within 35 degrees of upright it only moves it up or down; only a clear diagonal (35-55 degrees) moves both
    if (pts.size === 1 && !pinched) {
      const dx = e.clientX - px, dy = e.clientY - py; sx += dx; sy += dy; moved = Math.hypot(sx, sy);
      if (!axis && moved > 10) { const a = Math.atan2(Math.abs(sy), Math.abs(sx)) * 180 / Math.PI; axis = a < 35 ? 'h' : a > 55 ? 'v' : 'd'; }
      if (axis) rig.rotate(axis === 'v' ? 0 : dx, axis === 'h' ? 0 : dy);
    }
    else if (pts.size === 2 && pinch0) { const [a, b] = [...pts.values()], d = Math.max(1, Math.hypot(a[0] - b[0], a[1] - b[1])); rig.zoom(pinch0 / d); pinch0 = d; }
  };
  const onUp = (e) => { pts.delete(e.pointerId); if (pts.size < 2) pinch0 = 0; if (pts.size === 0) pinched = false; };
  const onWheel = (e) => { e.preventDefault(); if (!rig.indoor) rig.zoom(e.deltaY > 0 ? 1.1 : 0.9); };
  const held = new Set();
  const onKey = (e) => { const k = e.key.toLowerCase(); if (k === 'q' || k === 'e') { if (e.type === 'keydown') held.add(k); else held.delete(k); } };
  el.addEventListener('pointerdown', onDown); el.addEventListener('pointermove', onMove); el.addEventListener('pointerup', onUp); el.addEventListener('pointercancel', onUp);
  el.addEventListener('wheel', onWheel, { passive: false }); addEventListener('keydown', onKey); addEventListener('keyup', onKey);
  el.style.touchAction = 'none';

  // ------------------------------------------------------------------ time of day, grid, walkers
  const SKY = { day: [0x9fd2f4, 1.0, 1.7], sunset: [0xf0a070, 0.75, 1.1], night: [0x17214a, 0.32, 0.35] };
  function refresh() {
    if (sky) applySky();                    // (release 73) the sky module lights the world, by the clock and the weather
    else {
      const [col, h, s] = SKY[opt.tod] || SKY.day;
      scene.background = new THREE.Color(col); scene.fog = new THREE.Fog(col, 45, 220);          // far enough to see the mountains from the town
      // (5 Dec 2026) the same even light as the sky module's (no sun direction): night dims it, nothing else
      hemi.color.setRGB(1, 1, 1); hemi.groundColor.setRGB(1, 1, 1); hemi.intensity = { day: 2.2, sunset: 1.5, night: 0.55 }[opt.tod] ?? 2.2; sun.intensity = 0; void h; void s;
      scene.environmentIntensity = { day: 0.5, sunset: 0.32, night: 0.08 }[opt.tod] ?? 0.5;
    }
    if (veg) veg.setLight(opt.tod);
    grid.visible = !!opt.grid;
    if (people[0] && people[0].e.c !== P.c) makePeople();
    else if (people.length !== walkers.length + 1 || people.slice(1).some((p, i) => p.e !== walkers[i])) makePeople();
    for (const p of people.slice(1)) p.root.visible = !!opt.walkers;
  }
  refresh();

  // ------------------------------------------------------------------ (release 70) vegetation: trees, bushes, grass, flowers
  // (release 73) the sky (Draft Game Assets/Sky Library, Sky Tutorials S01-S14): the day-night cycle, the weather, the sun,
  // moon and stars, the clouds; it sets the world's light and the fog colour every frame
  const skyReady = import('/static/draft-sky.js?v=4').then((m) => m.startSky({ scene, camera, renderer, hemi, sun, lat: 35 }))
    .then((s) => { sky = s; applySky(); }).catch((e) => console.warn('sky', e));
  // (AM08, the owner's Swiss Alps round the map: Draft Game Assets/Alpine Mountain Library) the mountains beyond the map,
  // drawn in a pass of their own between the sky and the world (draft-alps.js); with them there is no fog outdoors
  let alps = null, alpsSky = false;
  const alpsReady = import('/static/draft-alps.js?v=3').then((m) => m.startAlps({ scene, renderer, maxAniso, lift: ALPS_LIFT })).then((a) => { alps = a; }).catch((e) => console.warn('alps', e));
  function applySky() {
    const o = opt.sky || {};
    sky.set({ speed: o.speed ?? 24, weather: o.weather || 'fair' });
    if (o.jump != null) { sky.set({ time: o.jump }); o.jump = null; }
    scene.background = null; if (!scene.fog) scene.fog = new THREE.Fog(0xffffff, 45, 220);
  }
  // (release 71) every plant is loaded before the world is shown (draft-game.js waits on plantsReady), never bit by bit
  let plantsProgress = null;
  const plantsReady = !W.vegManifest ? Promise.resolve() : (async () => {
    const [{ GLTFLoader }, { DRACOLoader }, mod] = await Promise.all([import('/static/vendor/three/jsm/loaders/GLTFLoader.js'), import('/static/vendor/three/jsm/loaders/DRACOLoader.js'), import('/static/draft-veg.js?v=17')]);
    const gl = new GLTFLoader(), dr = new DRACOLoader(); dr.setDecoderPath('/static/vendor/three/draco/'); gl.setDRACOLoader(dr);
    const v = mod.startVeg({ scene, W, maxAniso, gltfLoader: gl });
    await v.loadAll((done, all) => { if (plantsProgress) plantsProgress(done, all); });
    veg = v; veg.setLight(opt.tod);
  })().catch((e) => console.warn('vegetation', e));
  // (release 75) the bungalows (Draft Game Assets/Bungalow Library, Bungalow Tutorials B01-B12): loaded with the plants,
  // before the world shows
  const housesReady = !(W.houses && W.houses.length) ? Promise.resolve() : (async () => {
    const [{ GLTFLoader }, { DRACOLoader }, mod] = await Promise.all([import('/static/vendor/three/jsm/loaders/GLTFLoader.js'), import('/static/vendor/three/jsm/loaders/DRACOLoader.js'), import('/static/draft-houses.js?v=14')]);
    const gl = new GLTFLoader(), dr = new DRACOLoader(); dr.setDecoderPath('/static/vendor/three/draco/'); gl.setDRACOLoader(dr);
    const h = mod.startHouses({ scene, W, renderer, gltfLoader: gl });
    await h.loadAll(); houses = h;
  })().catch((e) => console.warn('houses', e));

  // (release 76) the water (Draft Game Assets/Water Library, Water Tutorials W01-W11): loaded with the plants, before the world shows
  const waterReady = !W.waterLevel ? Promise.resolve() : (async () => {
    const mod = await import('/static/draft-water.js?v=5');
    const w = mod.startWater({ scene, W, waterU, renderer, camera, quality: 'medium', MSQ });
    await w.loadAll(); water = w;
  })().catch((e) => console.warn('water', e));

  // (release 88) the waterfalls (Waterfall Library, Waterfall Tutorials WF01-WF10): loaded with the water
  let falls = null;
  const fallsReady = (async () => {
    const mod = await import('/static/draft-falls.js?v=1');
    const f = mod.startFalls({ scene, MSQ }); await f.loadAll(); falls = f;
  })().catch((e) => console.warn('falls', e));
  const fallLight = new THREE.Color();
  // (release 88, Cave Tutorials CV07/CV10) the cave in the east massif. Its light is baked into its rock (daylight from the
  // mouth, torches, crystals, mushrooms): the rock shows that light whatever the sun does (an emissive term of its own
  // colour); inside, the sun and the sky are turned down so the cave is dark but for its own lights. The light shafts at
  // the mouth are drawn additive; the torches' flames flicker.
  let cave = null; const flames = [];
  const caveReady = (async () => {
    const { GLTFLoader } = await import('/static/vendor/three/jsm/loaders/GLTFLoader.js'), { DRACOLoader } = await import('/static/vendor/three/jsm/loaders/DRACOLoader.js');
    const gl = new GLTFLoader(), dr = new DRACOLoader(); dr.setDecoderPath('/static/vendor/three/draco/'); gl.setDRACOLoader(dr);
    const g = await gl.loadAsync('/static/draft-caves/CV_Massif_Cave.glb?v=1');
    const grp = new THREE.Group(); grp.scale.setScalar(MSQ); grp.position.set(28, 0, 28); grp.add(g.scene); grp.name = 'cave';
    g.scene.traverse((o) => {
      if (!o.isMesh) return;
      const m = o.material, nm = m.name || '';
      if (/Shaft/.test(nm)) { o.material = new THREE.MeshBasicMaterial({ color: 0xfff4dd, transparent: true, opacity: 0.16, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }); o.renderOrder = 5; return; }
      if (/Flame/.test(nm)) { flames.push(m); m.userData.e0 = Math.min(m.emissiveIntensity || 1, 1.2); return; }
      if (m.emissive && m.emissive.getHex() && !/Flame/.test(nm)) { m.emissiveIntensity = Math.min(m.emissiveIntensity || 1, 0.85); return; }   // crystals, mushrooms, lava: their own glow, soft
      m.userData.noOcc = true;
      m.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
  totalEmissiveRadiance += diffuseColor.rgb * 0.95;`); };
      m.needsUpdate = true;
    });
    scene.add(grp); cave = grp;
  })().catch((e) => console.warn('cave', e));
  let W0 = 1, H0 = 1, view = { yaw: 0, pitch: 0.42 };
  const X1 = new THREE.Vector3(1, 0, 0), XN = new THREE.Vector3(-1, 0, 0), Y1 = new THREE.Vector3(0, 1, 0), YN = new THREE.Vector3(0, -1, 0), Z1 = new THREE.Vector3(0, 0, 1), ZN = new THREE.Vector3(0, 0, -1);
  const clipPl = [X1, XN, Z1, ZN, Y1, YN].map((n) => new THREE.Plane(n.clone(), 1e7));
  renderer.clippingPlanes = clipPl;
  let clipOn = false, skyParts = null, skyHid = false, bgWas = null, caveDim = 0, flickT = 0; const bgOut = new THREE.Color(0xdfe6ea);
  // (release 89) only the room is drawn indoors, for everything: the water's and the waterfalls' own shaders take part in
  // the room's clipping too (three only clips a ShaderMaterial that asks for it and has the clipping code), so the far
  // sea or an outdoor waterfall can never show through a doorway, a window or a cave's opening. The sky is hidden instead.
  const MAIN = /void\s+main\s*\(\s*\)/;
  function clipPatch(root) {
    root.traverse((o) => {
      if (!o.material || (o.renderOrder <= -960 && o.renderOrder >= -1000)) return;
      for (const m of [].concat(o.material)) {
        if (!m.isShaderMaterial || m.isRawShaderMaterial || m.clipping || m.userData.clipPatched) continue;
        m.userData.clipPatched = true;
        if (!MAIN.test(m.vertexShader) || !MAIN.test(m.fragmentShader)) continue;
        m.vertexShader = `#include <clipping_planes_pars_vertex>
${m.vertexShader.replace(MAIN, 'void main_0()')}
void main() { main_0();
#if NUM_CLIPPING_PLANES > 0
  vClipPosition = -(modelViewMatrix * vec4(position, 1.0)).xyz;
#endif
}
`;
        m.fragmentShader = `#include <clipping_planes_pars_fragment>
${m.fragmentShader.replace(MAIN, 'void main_0()')}
void main() {
#include <clipping_planes_fragment>
  main_0();
}
`;
        m.clipping = true; m.needsUpdate = true;
      }
    });
  }
  function resize(w, h) { W0 = w; H0 = h; renderer.setSize(w, h); camera.aspect = w / Math.max(1, h); camera.updateProjectionMatrix(); }
  function frame(dt) {
    if (held.has('q') && !rig.indoor) rig.turn(dt * 1.8 * ((opt && opt.camSens) || 1));
    if (held.has('e') && !rig.indoor) rig.turn(-dt * 1.8 * ((opt && opt.camSens) || 1));
    // (release 82) the rig places the camera: the room's preset, eased; clear of other buildings; never in a hill or the water
    const inCave = W.caveInside ? W.caveInside() : null;                   // (release 88) the cave is a room for the camera too
    view = rig.update(dt, (houses ? houses.inside() : null) || inCave);
    // (release 86) the see-through tube is gone (the owner: "Completely remove the existing see-through solid camera");
    // in a room only that room is drawn: six clipping planes round its box (always six, so no material recompiles)
    const clip = rig.clip();
    if (clip) { clipPl[0].set(X1, -clip[0]); clipPl[1].set(XN, clip[1]); clipPl[2].set(Z1, -clip[2]); clipPl[3].set(ZN, clip[3]); clipPl[4].set(Y1, -clip[4]); clipPl[5].set(YN, clip[5]); }
    else if (clipOn) for (const p of clipPl) p.constant = 1e7;
    clipOn = !!clip;
    // (the owner, 3 Dec 2026: no see-through anywhere, indoors too: furniture or a wall really in front of the player hides them)
    for (const b of billboards) { b.rotation.y = view.yaw; b.rotation.x = b.userData.upright ? 0 : -view.pitch * 0.85; }
    if (people[0] && people[0].e.c !== P.c) makePeople();
    for (const p of people) if (p.root.visible) update(p, view.yaw, view.pitch, dt);
    if (sky) sky.update(dt, camera);
    // (AM08) the sky module sets the weather's fog every frame; (4 Dec 2026, the owner: 'Remove the atmosphere') with the
    // Alps outdoors there is none: it starts beyond the camera's reach (the fog keeps its colour for doorways and rooms)
    if (alps && sky && scene.fog && !clipOn) { scene.fog.near = 1e5; scene.fog.far = 2e5; }
    // (release 88) in the cave: the sun and the sky far down (the cave's own light does the rest); torches flicker
    caveDim += ((inCave ? 1 : 0) - caveDim) * Math.min(1, dt * 2.5);
    if (caveDim > 0.002) { sun.intensity *= 1 - 0.85 * caveDim; hemi.intensity *= 1 - 0.75 * caveDim; }
    if (flames.length) { flickT += dt; const f = 0.8 + 0.2 * Math.sin(flickT * 11) * Math.sin(flickT * 7.3 + 1); for (const m of flames) m.emissiveIntensity = m.userData.e0 * f; }
    // (release 86) in a room the sky is hidden; doorways and windows show the outside light's colour (the fog's)
    if (sky && !skyParts) skyParts = scene.children.filter((o) => o.renderOrder <= -960 && o.renderOrder >= -1000);
    if (clipOn) { for (const o of skyParts || []) o.visible = false; if (!scene.background || !scene.background.isColor) scene.background = new THREE.Color(); if (inCave) scene.background.setRGB(0.012, 0.014, 0.02); else scene.background.copy(scene.fog ? scene.fog.color : bgOut); skyHid = true; }   // (release 88: a cave's dark)
    else if (skyHid) { for (const o of skyParts || []) if (o.renderOrder !== -960) o.visible = true; scene.background = bgWas; skyHid = false; }
    if (!skyHid) bgWas = scene.background;
    if (veg) veg.update(dt, camera.position, P, camera);
    night = sky ? sky.info().night : (opt.tod === 'night' ? 1 : 0);
    lights.update(dt, camera.position, P, night);
    // (release 83) materials loaded late (a lamp's model) receive the lights too; lamp bulbs glow at night, dimly by day
    patchAcc += dt; if (patchAcc > 2) { patchAcc = 0; lights.patchScene(scene); clipPatch(scene); bulbs = []; thingsGroup.traverse((o) => { if (o.material) for (const m of [].concat(o.material)) if (m.emissive && m.emissive.getHex() && m.userData.e0 == null) { m.userData.e0 = m.emissiveIntensity; } if (o.material) for (const m of [].concat(o.material)) if (m.userData.e0 != null) bulbs.push(m); }); }
    { const on = lights.U.uLLOn.value; for (const m of bulbs) m.emissiveIntensity = m.userData.e0 * (0.25 + 1.1 * on); }
    if (houses && houses.setCutaway) houses.setCutaway(false);           // (release 89) one fixed room camera indoors: no cut-away
    if (houses) houses.update(dt, camera.position, P, sky ? sky.info().night : (opt.tod === 'night' ? 1 : 0), camera);
    if (water) water.update(dt, sky ? sky.env() : null);
    if (falls) { const nt = sky ? sky.info().night : 0; fallLight.setRGB(1, 1, 1).multiplyScalar(1 - 0.7 * nt); falls.update(dt, camera.position, fallLight); }
    renderer.info.autoReset = false; renderer.info.reset();             // (AM08) the counts cover both passes
    if (alps && sky && !clipOn && skyParts) {
      // (AM08) 1. the sky and the Alps with the far camera (layer 1); 2. the depth cleared, the world in front (layer 0)
      if (!alpsSky) { alps.skyTo(1, skyParts); alpsSky = true; }
      const far = alps.sync(camera);
      renderer.autoClear = false; renderer.clear();
      renderer.render(scene, far); renderer.clearDepth(); renderer.render(scene, camera);
      renderer.autoClear = true;
    } else {
      if (alpsSky) { alps.skyTo(0); alpsSky = false; }
      renderer.render(scene, camera);
    }
  }
  // the D-pad turned by the camera: up walks away from it, right walks to its right
  function toWorld(ix, iy) {
    const s = Math.sin(rig.yaw), c = Math.cos(rig.yaw);
    return [ix * c + iy * s, -ix * s + iy * c];
  }
  function destroy() {
    removeEventListener('keydown', onKey); removeEventListener('keyup', onKey);
    renderer.dispose(); el.remove();
    scene.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material) [].concat(o.material).forEach((m) => { if (m.map) m.map.dispose(); m.dispose(); }); });
  }
  void W0; void H0;
  const pv = new THREE.Vector3();
  return { scene, cam, rig, lights, camPos: () => [camera.position.x, camera.position.y, camera.position.z], camState: () => ({ pos: camera.position.toArray(), quat: camera.quaternion.toArray(), fov: camera.fov }), project: (x, y, z) => { pv.set(x, y, z).project(camera); return [+((pv.x + 1) / 2).toFixed(3), +((1 - pv.y) / 2).toFixed(3)]; }, frame, toWorld, resize, refresh, destroy, plantsReady: Promise.all([plantsReady, skyReady, housesReady, waterReady, fallsReady, caveReady, alpsReady]).then(() => { lights.patchScene(scene); clipPatch(scene); if (houses && houses.prewarm) houses.prewarm(); try { renderer.compile(scene, camera); } catch (_) { /* compiled on first use */ } }), waterStats: () => (water ? water.stats() : null), fallsStats: () => (falls ? falls.stats() : null), _water: () => water, houseStats: () => (houses ? houses.stats() : null), _houses: () => houses, skyInfo: () => (sky ? sky.info() : null), skyPeriod: () => (sky ? sky.period() : opt.tod), onPlants: (f) => { plantsProgress = f; }, vegStats: () => (veg ? veg.stats() : null), alpsStats: () => (alps ? alps.stats() : null), _veg: () => veg, drawInfo: () => ({ calls: renderer.info.render.calls, tris: renderer.info.render.triangles }) };
}
