// The Alps round the Draft Game's map (Draft Game Assets/Alpine Mountain Library, Alpine Mountain Tutorials AM08).
//
// The mountains beyond the map reach 28 km; the game's own camera stops at 700 squares. They are drawn as a background
// in a pass of their own, after the sky and before the world (draft-3d.js):
//   1. the sky and these mountains, with a far camera (25,000 squares), on layer 1
//   2. the depth cleared, then the world as before (layer 0) - it always lies in front
// The ground is three height grids (alps_heights.bin: 40 m, 100 m, 400 m cells, each with a hole where the next nearer
// one lies, the first a hole where the map is), coloured by the terrain's baked colour (near.webp, far.webp: forests,
// meadows, rock, snow, no light baked in) and lit by the game's own sun and sky light, at any hour.
// The air: the haze thickens with distance and thins with height (the valleys hazy, the high snow crisp), in the sky's
// horizon colour of the moment (the fog's), and as thick as the weather's fog (draft-sky.js) makes it. A lake fills
// the low ground at 0 m.
import * as THREE from 'three';

const BASE = '/static/draft-alps/', V = 1;
const M = 0.68;                              // squares a metre
const X0 = 41.1765;                          // the map's (0, 0) metres: world (28, 28)
const HAZE_H = 1400 * M;                     // the haze's scale height (it halves every ~970 m up)
const HAZE_RHO = 1 / (26000 * M);            // its thickness at the valley floor in clear weather (1/e over 26 km)

export async function startAlps({ scene, renderer, maxAniso }) {
  const meta = await (await fetch(`${BASE}alps.json?v=${V}`)).json();
  const hbuf = new Float32Array(await (await fetch(`${BASE}alps_heights.bin?v=${V}`)).arrayBuffer());
  const ld = (f) => new Promise((ok, no) => new THREE.TextureLoader().load(`${BASE}${f}?v=${V}`, (t) => { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = maxAniso; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; ok(t); }, undefined, no));
  const tex = { near: await ld('near.webp'), far: await ld('far.webp') };
  const U = { uHazeCol: { value: new THREE.Color(0xb8c8dc) }, uHazeRho: { value: HAZE_RHO }, uHazeH: { value: HAZE_H } };
  const haze = (m) => {
    m.fog = false; m.userData.ll = true; m.userData.noOcc = true;          // (not the lamps' or the rooms' patches)
    m.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, U);
      sh.vertexShader = 'varying vec3 vAWP;\n' + sh.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n  vAWP = (modelMatrix * vec4(transformed, 1.0)).xyz;');
      sh.fragmentShader = 'uniform vec3 uHazeCol; uniform float uHazeRho, uHazeH;\nvarying vec3 vAWP;\n' + sh.fragmentShader.replace('#include <fog_fragment>', `
  {
    // the air between the eye and this point: its haze thins with height (a closed form of the integral along the ray)
    float d = length(vAWP - cameraPosition), hc = cameraPosition.y, k = (vAWP.y - hc) / uHazeH;
    float f = abs(k) < 1e-3 ? 1.0 : (1.0 - exp(-k)) / k;
    float tau = uHazeRho * d * exp(-max(hc, -100.0) / uHazeH) * f;
    gl_FragColor.rgb = mix(gl_FragColor.rgb, uHazeCol, 1.0 - exp(-tau));
  }`);
    };
    m.customProgramCacheKey = () => 'alps' + (m.map ? 'T' : 'C');        // (its own program: see draft-veg.js, blended)
    return m;
  };
  const group = new THREE.Group(); group.name = 'Alps';
  let tris = 0;
  for (const r of meta.rings) {
    const n = r.n, h = hbuf.subarray(r.offset, r.offset + n * n), T = meta.textures[r.tex];
    const pos = new Float32Array(n * n * 3), uv = new Float32Array(n * n * 2);
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const x = r.x0 + i * r.cell, y = r.y0 + j * r.cell, k = j * n + i;
      pos[k * 3] = M * (x + X0); pos[k * 3 + 1] = M * h[k]; pos[k * 3 + 2] = M * (X0 - y);
      uv[k * 2] = (x - T.x0) / T.size_m; uv[k * 2 + 1] = (y - T.y0) / T.size_m;
    }
    const [hx0, hx1, hy0, hy1] = r.hole, idx = [];
    for (let j = 0; j < n - 1; j++) for (let i = 0; i < n - 1; i++) {
      const cx = r.x0 + (i + 0.5) * r.cell, cy = r.y0 + (j + 0.5) * r.cell;
      if (cx > hx0 && cx < hx1 && cy > hy0 && cy < hy1) continue;                    // the next nearer ring (or the map) lies here
      const a = j * n + i, b = a + 1, c = a + n, d = c + 1;
      idx.push(a, b, d, a, d, c);                                                     // (counter-clockwise seen from above: x east, z south)
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    g.setIndex(idx); g.computeVertexNormals(); g.computeBoundingSphere();
    const mat = haze(new THREE.MeshStandardMaterial({ map: tex[r.tex], roughness: 0.95, metalness: 0 }));
    const mesh = new THREE.Mesh(g, mat); mesh.name = 'Alps_' + r.name; mesh.frustumCulled = false; mesh.layers.set(1);
    group.add(mesh); tris += idx.length / 3;
  }
  // the lake: the low ground's water at 0 m (the map's own sea lies over it near the shore)
  const lake = new THREE.Mesh(new THREE.PlaneGeometry(90000 * M, 90000 * M), haze(new THREE.MeshStandardMaterial({ color: 0x0b2630, roughness: 0.12, metalness: 0 })));
  lake.rotation.x = -Math.PI / 2; lake.position.set(M * X0, -0.35 * M, M * X0); lake.name = 'Alps_Lake'; lake.frustumCulled = false; lake.layers.set(1);
  group.add(lake);
  group.layers.set(1); scene.add(group);

  const far = new THREE.PerspectiveCamera(55, 1, 30, 25000);
  far.layers.set(1);
  let skyParts = null;
  return {
    group, tris,
    // the far camera follows the world's; the haze takes the fog's colour (the sky's horizon) and the weather's thickness
    sync(camera, fogFar) {
      far.position.copy(camera.position); far.quaternion.copy(camera.quaternion);
      if (far.fov !== camera.fov || far.aspect !== camera.aspect) { far.fov = camera.fov; far.aspect = camera.aspect; far.updateProjectionMatrix(); }
      if (scene.fog) U.uHazeCol.value.copy(scene.fog.color);
      U.uHazeRho.value = HAZE_RHO * (230 / Math.max(60, fogFar || 230));
      return far;
    },
    // the sky's parts move to layer 1 (drawn in the first pass, behind the mountains); back to 0 when the Alps are off
    skyTo(layer, parts) { skyParts = parts || skyParts; for (const o of skyParts || []) o.layers.set(layer); },
    stats: () => ({ tris, rings: meta.rings.length }),
  };
}
