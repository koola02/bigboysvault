// The Alps round the Draft Game's map (Draft Game Assets/Alpine Mountain Library, Alpine Mountain Tutorials AM08).
//
// The mountains beyond the map reach 28 km; the game's own camera stops at 700 squares. They are drawn as a background
// in a pass of their own, after the sky and before the world (draft-3d.js):
//   1. the sky and these mountains, with a far camera (25,000 squares), on layer 1
//   2. the depth cleared, then the world as before (layer 0) - it always lies in front
// The ground is three height grids (alps_heights.bin: 40 m, 100 m, 400 m cells, each with a hole where the next nearer
// one lies, the first a hole where the map is), coloured by the terrain's baked colour (near.webp, far.webp: forests,
// meadows, rock, snow, no light baked in) and lit by the game's own sun and sky light, at any hour.
// (4 Dec 2026, the owner: 'Remove the atmosphere') no haze: the mountains are drawn clear to the horizon. ('the
// grass, trees and mountains are too dark') their colour is lifted by ALB (the map's Alpine slopes use the same, so
// the two still meet without a seam: draft-3d.js). A lake fills the low ground at 0 m.
import * as THREE from 'three';

const BASE = '/static/draft-alps/', V = 1;
const M = 0.68;                              // squares a metre
const X0 = 41.1765;                          // the map's (0, 0) metres: world (28, 28)
export const ALB = 2.2;                      // the baked colour's lift (linear), shared with the map's Alpine slopes

export async function startAlps({ scene, renderer, maxAniso, lift }) {
  const meta = await (await fetch(`${BASE}alps.json?v=${V}`)).json();
  const hbuf = new Float32Array(await (await fetch(`${BASE}alps_heights.bin?v=${V}`)).arrayBuffer());
  const ld = (f) => new Promise((ok, no) => new THREE.TextureLoader().load(`${BASE}${f}?v=${V}`, (t) => { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = maxAniso; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; ok(t); }, undefined, no));
  const tex = { near: await ld('near.webp'), far: await ld('far.webp') };
  const U = { uAlb: { value: ALB } };
  const clear = (m) => {
    m.userData.ll = true; m.userData.noOcc = true;                         // (not the lamps' or the rooms' patches)
    m.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, U);
      sh.vertexShader = 'varying vec3 vAWP;\n' + sh.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n  vAWP = (modelMatrix * vec4(transformed, 1.0)).xyz;');
      // the terrain: its forests' canopy turns towards the map's meadow green within 1.5 km of the map (ALPS_LIFT,
      // draft-3d.js), so the map's slopes and the mountains meet without a seam; the lake: only lifted
      sh.fragmentShader = 'uniform float uAlb;\nvarying vec3 vAWP;\n' + (lift || 'vec3 alpsLift(vec3 c, float n) { return c * 2.2; }') + '\n' + sh.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
#ifdef USE_MAP
  { float mX = vAWP.x / 0.68 - 41.1765, mY = 41.1765 - vAWP.z / 0.68;
    vec2 o = max(vec2(max(-165.5 - mX, mX - 315.5), max(-324.5 - mY, mY - 124.5)), 0.0);
    diffuseColor.rgb = alpsLift(diffuseColor.rgb, 1.0 - smoothstep(0.0, 1500.0, length(o))); }
#else
  diffuseColor.rgb *= uAlb;
#endif`);
    };
    m.fog = false; m.customProgramCacheKey = () => 'alps' + (m.map ? 'T' : 'C');   // (its own program: see draft-veg.js, blended)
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
    const mat = clear(new THREE.MeshStandardMaterial({ map: tex[r.tex], roughness: 0.95, metalness: 0 }));
    const mesh = new THREE.Mesh(g, mat); mesh.name = 'Alps_' + r.name; mesh.frustumCulled = false; mesh.layers.set(1);
    group.add(mesh); tris += idx.length / 3;
  }
  // the lake: the low ground's water at 0 m (the map's own sea lies over it near the shore)
  const lake = new THREE.Mesh(new THREE.PlaneGeometry(90000 * M, 90000 * M), clear(new THREE.MeshStandardMaterial({ color: 0x0b2630, roughness: 0.12, metalness: 0 })));
  lake.rotation.x = -Math.PI / 2; lake.position.set(M * X0, -0.35 * M, M * X0); lake.name = 'Alps_Lake'; lake.frustumCulled = false; lake.layers.set(1);
  group.add(lake);
  group.layers.set(1); scene.add(group);

  const far = new THREE.PerspectiveCamera(55, 1, 30, 25000);
  far.layers.set(1);
  let skyParts = null;
  return {
    group, tris,
    // the far camera follows the world's
    sync(camera) {
      far.position.copy(camera.position); far.quaternion.copy(camera.quaternion);
      if (far.fov !== camera.fov || far.aspect !== camera.aspect) { far.fov = camera.fov; far.aspect = camera.aspect; far.updateProjectionMatrix(); }
      return far;
    },
    // the sky's parts move to layer 1 (drawn in the first pass, behind the mountains); back to 0 when the Alps are off
    skyTo(layer, parts) { skyParts = parts || skyParts; for (const o of skyParts || []) o.layers.set(layer); },
    stats: () => ({ tris, rings: meta.rings.length }),
  };
}
