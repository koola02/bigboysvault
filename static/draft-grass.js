// The Draft Game's grass floor (release 105): the drawn anime meadow the owner chose, exactly as made in Blender
// (GPTcode/art/grassland/test3d/grass_floor.blend; game/export_final.py wrote static/draft-grass/pieces.bin). The ground is one
// drawn picture laid over and over; thick grass and flowers stand up out of it on flat crossed shapes (about 320 triangles
// a piece, four pieces). Nothing sways, and the same spot always looks the same. The player walks on the ground itself:
// the blades stand round the shoes. The character's shadow is one patch of darker green, on ground and grass alike. The
// land is flat and ends a few squares outside the map's wall, over the gorge (static/draft-border.js LIP); far off the drawing gives way to a plain
// green; the standing grass grows up out of it so gradually, far off, that none ever pops.
export const T = 4.2 / 1.36, HOME = [28.5, 33];      // (how big a piece of the drawing is, and where one lies: the rocky ground's green goes by the same, static/draft-rocky.js)
const R = 8, DIR = '/static/draft-grass/', V = 1;
const LAYOUT = '0313220103002133310002031222030132212320001010023300002201322222032221311222113133301103021312111211321202012033131210032';      // which piece lies where round the start, 11 x 11

export function createGrass({ THREE, scene, ground, maxAniso, hole, land = null, pave = null }) {      // (pave: the paving round the bases, static/draft-border.js: its sums, and its picture on the way)
  const SH = 10, u = { uSh: { value: Array.from({ length: SH }, () => new THREE.Vector4(0, 0, 1, 0)) }, uEye: { value: new THREE.Vector2(...HOME) }, uFwd: { value: new THREE.Vector2(0, -1) }, uHole: { value: 0 }, uLand: { value: land }, uPave: { value: null }, uLie: { value: Array.from({ length: 5 }, () => new THREE.Vector4(0, 0, 1, 0)) } };      // (uLie: whoever lies there presses the grass down under them: where, how far round, how much)
  const paint = (m, blades) => {
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, u);
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vG; uniform vec2 uEye, uFwd; uniform float uHole; uniform vec4 uLie[5];' + (hole ? hole.BD : ''))
        .replace('#include <begin_vertex>', `#include <begin_vertex>
        vG = (modelMatrix * ${blades ? 'instanceMatrix * ' : ''}vec4(position, 1.0)).xz; float far = distance(vG, uEye);
        ${blades ? `transformed.y *= 1.0 - smoothstep(${((R - 4) * T).toFixed(2)}, ${((R - 0.5) * T).toFixed(2)}, far);${hole ? ' if (uHole > 0.5) { float thin = smoothstep(-2.5, 6.5, bd(vG)), q = fract(sin(dot(floor(vG * 1.6), vec2(12.9898, 78.233))) * 43758.5453); transformed.y *= smoothstep(q - 0.12, q + 0.12, thin * 1.24 - 0.12); } transformed.y *= step(0.0, based(vG)) * smoothstep(-0.7, -1.1, lip(vG));' : ''} for (int i = 0; i < 5; i++) if (uLie[i].w > 0.0) transformed.y *= 1.0 - 0.94 * uLie[i].w * (1.0 - smoothstep(0.72, 1.0, length((vG - uLie[i].xy) / uLie[i].z)));` : `vMapUv = vec2((${HOME[0].toFixed(1)} - vG.x) / ${T.toFixed(6)} + 0.46, (vG.y - ${HOME[1].toFixed(1)}) / ${T.toFixed(6)} + 0.5);`}
`);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vG; uniform vec2 uEye; uniform vec4 uSh[' + SH + ']; uniform float uHole;' + (hole ? hole.BD : '') + (pave && !blades ? pave.PAVING.replace(pave.LAND, '') : ''))
        .replace('#include <map_fragment>', `#include <map_fragment>
        ${hole && !blades ? 'if (uHole > 0.5 && ((bd(vG) < 8.5 && clearOf(vG) > 0.0) || lip(vG) > 0.0)) discard;' : ''}
        ${blades ? '{ vec2 t = vMapUv * 512.0; float l = max(0.0, 0.5 * log2(max(dot(dFdx(t), dFdx(t)), dot(dFdy(t), dFdy(t))))); diffuseColor.a *= 1.0 + 0.28 * l; }      // far-off grass stays as thick as near' : ''}
        ${blades ? '' : 'diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.3325, 0.5520, 0.0930), smoothstep(9.0, 46.0, distance(vG, uEye)));'}
        ${pave && !blades ? 'float pvk = 0.0; { vec4 pv = paving(vG, pow(diffuseColor.rgb, vec3(0.4545)), distance(vG, uEye)); pvk = pv.a; if (pvk > 0.0) diffuseColor.rgb = mix(diffuseColor.rgb, pow(pv.rgb, vec3(2.2)), pvk); }' : ''}
        { float k = 0.0; for (int i = 0; i < ${SH}; i++) if (uSh[i].w > 0.0) k = max(k, uSh[i].w * (1.0 - smoothstep(0.80, 1.0, length((vG - uSh[i].xy) / uSh[i].z))));
          diffuseColor.rgb *= mix(vec3(1.0), ${pave && !blades ? 'mix(vec3(0.40, 0.56, 0.46), vec3(0.42, 0.40, 0.50), step(0.95, pvk))' : 'vec3(0.40, 0.56, 0.46)'}, k); }`);
    };
    m.customProgramCacheKey = () => (blades ? 'grass-blades' : 'grass-ground') + (hole ? '-hole' : '') + (pave ? '-paved' : '');
  };
  // the ground: a disc of rings that goes with the player (its drawing stays with the land)
  const rings = [12, 30, 70, 160, 330], N = 48, gp = [0, 0, 0], gi = [];
  rings.forEach((r, k) => { for (let i = 0; i < N; i++) { const a = (i / N) * Math.PI * 2; gp.push(Math.cos(a) * r, 0, -Math.sin(a) * r); const o = 1 + k * N, j = (i + 1) % N; if (!k) gi.push(0, 1 + i, 1 + j); else gi.push(o - N + i, o + i, o + j, o - N + i, o + j, o - N + j); } });
  const gg = new THREE.BufferGeometry(); gg.setAttribute('position', new THREE.Float32BufferAttribute(gp, 3)); gg.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((gp.length / 3) * 2), 2)); gg.setIndex(gi);
  let disc = null; const pieces = []; let at = '', on = false;
  const picture = (name) => new Promise((ok, no) => new THREE.TextureLoader().load(`${DIR}${name}?v=${V}`, (t) => { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = maxAniso; ok(t); }, undefined, no));
  const ready = Promise.all([picture('ground.webp'), picture('pieces.webp'), fetch(`${DIR}pieces.bin?v=${V}`).then((r) => { if (!r.ok) throw new Error('grass'); return r.arrayBuffer(); }), pave ? pave.picture : null]).then(([gt, pt, bin, pv]) => { u.uPave.value = pv;
    gt.wrapS = gt.wrapT = THREE.RepeatWrapping;
    const gm = new THREE.MeshBasicMaterial({ map: gt }); paint(gm, false); disc = new THREE.Mesh(gg, gm); disc.frustumCulled = false; disc.position.set(HOME[0], 0, HOME[1]); scene.add(disc); ground.visible = false;
    const pm = new THREE.MeshBasicMaterial({ map: pt, alphaTest: 0.5, alphaToCoverage: true, side: THREE.DoubleSide }); paint(pm, true);
    const head = new Uint32Array(bin, 0, 1)[0], counts = new Uint32Array(bin, 4, head); let o = 4 + head * 4;
    for (const n of counts) {                                                   // n flat shapes of four corners: x, y, z, u, v
      const d = new Float32Array(bin, o, n * 20), pos = new Float32Array(n * 12), uv = new Float32Array(n * 8), ix = new Uint16Array(n * 6); o += n * 80;
      for (let i = 0; i < n * 4; i++) { pos.set(d.subarray(i * 5, i * 5 + 3), i * 3); uv.set(d.subarray(i * 5 + 3, i * 5 + 5), i * 2); }
      for (let q = 0; q < n; q++) ix.set([0, 1, 2, 0, 2, 3].map((k) => q * 4 + k), q * 6);
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(new THREE.BufferAttribute(ix, 1));
      const m = new THREE.InstancedMesh(g, pm, (2 * R + 1) ** 2); m.count = 0; m.frustumCulled = false; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); scene.add(m); pieces.push(m);
    }
    on = true;
  });
  const M = new THREE.Matrix4();
  // the pieces round the player, not those well behind the camera; worked out again only on stepping into another piece or turning
  function update(p, yaw, more = []) {
    const e = p && p.e; if (!on || !e) return;
    [p, ...more].slice(0, SH).forEach((q, i) => { const up = q.e.z || 0; u.uSh.value[i].set(q.lieAt ? q.lieAt[0] : q.e.x, q.lieAt ? q.lieAt[1] : q.e.y, q.size * ((q.lieAt ? q.lieAt[2] : 0.28) - Math.min(0.08, up * 0.05)), Math.max(0.25, 1 - up * 0.5)); });
    for (let i = 1 + more.length; i < SH; i++) u.uSh.value[i].w = 0;
    { let n = 0; for (const q of [p, ...more]) if (q.lieAt && q.down && n < 5) u.uLie.value[n++].set(q.lieAt[0], q.lieAt[1], q.size * 0.78, Math.min(1, Math.max(0, (q.down.t - 0.5) / 0.7))); while (n < 5) u.uLie.value[n++].w = 0; }
    u.uEye.value.set(e.x, e.y); disc.position.set(e.x, 0, e.y); u.uFwd.value.set(-Math.sin(yaw), -Math.cos(yaw));
    const ci = Math.floor((HOME[0] - e.x) / T + 0.46), cj = Math.floor((e.y - HOME[1]) / T + 0.5), turn = Math.round(yaw / 0.3), key = `${ci},${cj},${turn}`;
    if (key === at) return;
    at = key; const fx = -Math.sin(turn * 0.3), fz = -Math.cos(turn * 0.3), n = pieces.map(() => 0);
    for (let a = -R; a <= R; a++) for (let b = -R; b <= R; b++) {
      if (a * a + b * b > (R + 0.3) ** 2 || -a * fx + b * fz < -2.6) continue;
      const i = ci + a, j = cj + b; if (hole && u.uHole.value && hole.bd(HOME[0] - (i - 0.46) * T, HOME[1] + (j - 0.5) * T) < -5.5) continue;
      const k = Math.abs(i) <= 5 && Math.abs(j) <= 5 ? +LAYOUT[(j + 5) * 11 + i + 5] : (Math.imul((i * 73856093) ^ (j * 19349663), 2654435761) >>> 13) % pieces.length;
      M.makeTranslation(HOME[0] - (i - 0.46) * T, 0, HOME[1] + (j - 0.5) * T); pieces[k].setMatrixAt(n[k]++, M);
    }
    pieces.forEach((m, k) => { m.count = n[k]; m.instanceMatrix.needsUpdate = true; });
  }
  const drop = () => 0;                                                          // (the land is flat)
  return { ready, update, drop, open: () => { u.uHole.value = 1; at = ''; }, get on() { return on; }, count: () => pieces.reduce((s, m) => s + (m.count * m.geometry.index.count) / 3, gi.length / 3) };
}
