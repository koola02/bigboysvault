// core check: the shape kit + the material, a few soft parts in palette colours
import * as THREE from 'three';
import { rbox, softCyl, blob, tube, finish, merge, place } from '../core/geom.js';
import { mlMat, TEX } from '../core/materials.js';
import { WALL, ROOF, FOLIAGE, BARK } from '../core/palette.js';
import { hexToLin } from '../core/palette.js';
export function showcase(scene) {
  const parts = [
    place(finish(rbox(3, 2.4, 3, 0.08), WALL.peach, { tex: TEX.plaster, ao: { y0: -1.2, y1: 1.2, min: 0.75 } }), { y: 1.2 }),
    place(finish(rbox(3.4, 0.3, 3.4, 0.1), ROOF.teal, { tex: TEX.roofTile }), { y: 2.55 }),
    place(finish(softCyl(0.25, 2.2), BARK.oak, { tex: TEX.bark }), { x: 5 }),
    place(finish(blob(1.6, 3, { seed: 3, sy: 0.85, amp: 0.2 }), (x, y, z, nx, ny) => { const [a, b, c] = [hexToLin(FOLIAGE.oak[0]), hexToLin(FOLIAGE.oak[1]), hexToLin(FOLIAGE.oak[2])]; const t = ny * 0.5 + 0.5; return t > 0.6 ? b : t < 0.35 ? c : a; }, { tex: TEX.leaf }), { x: 5, y: 3.2 }),
    finish(tube([[-5, 0.2, 0], [-4.5, 1, 0.5], [-4, 2, 0]], (t) => 0.3 * (1 - t * 0.6), 10), BARK.birch, { tex: TEX.bark }),
  ];
  const m = new THREE.Mesh(merge(parts), mlMat()); m.castShadow = m.receiveShadow = true; scene.add(m);
  return { info: 'core ok: ' + (m.geometry.attributes.position.count / 3) + ' tris' };
}
