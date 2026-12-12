// The samurai's head (12 December), made from the owner's two turnaround sheets: twenty drawings, ten from the front and ten from behind.
// At every drawn turn the head has the drawing's own shape and wears the drawing itself; as the camera goes round him the shape glides from
// one turn to the next and the two pictures pass into each other half way. One mesh, hung on his head and neck bones. Made in
// GPTcode/3d/out/russguy/head3 (pack.py writes the three files; the numbers of the pictures' boxes below are the same there).
const V = 2, AT = '/static/draft-people/russguy-head', K = 0.00114, FRONT = [0, 31, 35, 40, 90, -90, -48, -35, -31], BACK = [125, 143, 149, 180, -165, -149, -125];
const ease = (w, t, at = 0.5) => { const s = Math.min(Math.max((t - at + w / 2) / w, 0), 1); return s * s * (3 - 2 * s); }, rad = Math.PI / 180;
export function createHead({ THREE }) {
  const v = new THREE.Vector3(), q = new THREE.Quaternion(), at = new THREE.Vector3(), pulled = new WeakSet();
  let got = null;
  const picture = (u) => new Promise((ok, no) => { const t = new THREE.TextureLoader().load(u, () => ok(t), undefined, no); t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; });
  async function unpack() {
    const r = await fetch(`${AT}.bin.gz?v=${V}`); if (!r.ok) throw new Error('head');
    const b = new Uint8Array(await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()), hl = new DataView(b.buffer).getUint32(0, true), H = JSON.parse(new TextDecoder().decode(b.subarray(4, 4 + hl))), n = H.n, m = H.t * 3; let o = 4 + hl;
    const take = (k) => b.subarray(o, (o += k)), un = (z) => (z >>> 1) ^ -(z & 1), index = new Uint16Array(m);
    { const a = take(m), c = take(m), d = take(m); let p = 0; for (let i = 0; i < m; i++) { p += un(a[i] | (c[i] << 8) | (d[i] << 16)); index[i] = p; } }
    const flip = (k) => { const a = take(n * k), w = new Uint8Array(n * k); for (let i = 0; i < n; i++) for (let c = 0; c < k; c++) w[i * k + c] = a[c * n + i]; return w; };
    const kd = flip(2), si = flip(4), sw = flip(4), P = [];
    for (const k of H.seq) {      // each turn is written as how far it is from its neighbour
      const w = new Int16Array(n * 4), by = H.prev[k] < 0 ? null : P[H.prev[k]];
      for (let c = 0; c < 3; c++) { const a = take(n), d = take(n); let p = 0; for (let i = 0; i < n; i++) { p += un(a[i] | (d[i] << 8)); w[i * 4 + c] = p + (by ? by[i * 4 + c] : 0); } }
      if (H.pics.includes(H.ang[k])) { const a = take(n); let p = 0; for (let i = 0; i < n; i++) { p = (p + a[i]) & 255; w[i * 4 + 3] = p; } }
      P[k] = w;
    }
    const z = P[H.ang.indexOf(0)], pos = new Float32Array(n * 3); for (let i = 0; i < n; i++) for (let c = 0; c < 3; c++) pos[i * 3 + c] = H.lo[c] + H.step * z[i * 4 + c];
    return { H, index: new THREE.BufferAttribute(index, 1), kd: new THREE.BufferAttribute(kd, 2), si, sw: new THREE.BufferAttribute(sw, 4, true), P: P.map((w) => new THREE.BufferAttribute(w, 4)), pos: new THREE.BufferAttribute(pos, 3) };
  }
  // everything of his that has to be there before he is (once)
  const load = () => (got ||= Promise.all([unpack(), picture(`${AT}1.webp?v=${V}`), picture(`${AT}2.webp?v=${V}`)]).then(([d, a, b]) => Object.assign(d, { a, b })).catch((e) => { got = null; throw e; }));
  // his body's own neck steps back inside: the head brings its neck, down to the shoulders
  function pull(o) {
    const P = o.geometry.attributes.position, p = new THREE.Vector3(); if (pulled.has(P)) return; pulled.add(P);
    for (let i = 0; i < P.count; i++) { p.fromBufferAttribute(P, i); const r = 305 - (p.y - 0.6498) / K; if (r < 180 || r > 316 || Math.abs(p.x) > 0.09) continue; let t = Math.min(Math.max((r - 298) / 13, 0), 1); t = t * t * (3 - 2 * t); const k = 0.78 + 0.22 * t, ax = -0.004 - 18 * K; P.setXYZ(i, p.x * k, p.y, ax + (p.z - ax) * k); }
    P.needsUpdate = true;
    // four little faces in his armpit shared their colour with a spot on his arm: they have their own place in the picture
    const U = o.geometry.attributes.uv; if (o.name === 'Body_clean_2' && U) { for (let i = 0; i < U.count; i++) { const x = U.getX(i) * 2048, y = U.getY(i) * 2048; if (x > 655 && x < 683.5 && y > 344 && y < 369.5 && Math.abs(P.getX(i)) < 0.2) U.setXY(i, (x + 101) / 2048, (y + 27) / 2048); } U.needsUpdate = true; }
  }
  function attach(root, D) {
    let body = null, bone = null; root.traverse((o) => { if (o.isBone && o.name === 'head') bone = o; if (o.isSkinnedMesh && /Body/.test(o.name)) { if (/^Body/.test(o.name)) body ||= o; pull(o); } });
    if (!body || !bone) return null;
    const sk = body.skeleton, where = D.H.bones.map((n) => Math.max(0, sk.bones.findIndex((b) => b.name === n)));
    D.skin ||= new THREE.BufferAttribute(Uint8Array.from(D.si, (x) => where[x]), 4);
    const g = new THREE.BufferGeometry(); g.setIndex(D.index); g.setAttribute('position', D.pos); g.setAttribute('kd', D.kd); g.setAttribute('skinIndex', D.skin); g.setAttribute('skinWeight', D.sw);
    const u = { uT: { value: 0 }, uS: { value: 0 }, uN: { value: 0 }, uH: { value: 0 }, uA: { value: new THREE.Vector3() }, uB: { value: new THREE.Vector3() }, uCA: { value: new THREE.Vector3() }, uCB: { value: new THREE.Vector3() }, uHA: { value: new THREE.Vector2() }, uHB: { value: new THREE.Vector2() }, uLid: { value: 0 }, uSize: { value: 1 }, uMap2: { value: D.b }, uLo: { value: new THREE.Vector3(...D.H.lo) }, uStep: { value: D.H.step } };
    const m = new THREE.MeshBasicMaterial({ name: 'rface', map: D.a });
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, u);
      s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
        attribute vec4 pA, pB, qA, qB; attribute vec2 kd; uniform float uT, uStep, uSize; uniform vec3 uLo, uCA, uCB; varying vec3 vA, vB; varying float vK;
        vec3 onPic(vec4 p, vec3 c) { vec3 w = uLo + uStep * p.xyz; return vec3(480.0 + 3.0 * c.z * (w.x * c.x - (w.z + 0.004) * c.y) / ${K}, 3.0 * (290.0 - (w.y - 0.6498) / ${K}), p.w / 255.0); }      // where this spot lies on a turn's own drawing, and how much it faces it`)
        .replace('#include <begin_vertex>', 'vec3 transformed = uLo + uStep * mix(pA.xyz, pB.xyz, uT); vA = onPic(qA, uCA); vB = onPic(qB, uCB); vK = kd.x;')
        .replace('#include <project_vertex>', `#include <project_vertex>
        if (abs(kd.y - 10.0) > 0.5) { vec4 far_ = projectionMatrix * vec4(mvPosition.xy, mvPosition.z - (kd.y - 10.0) * 0.001 * uSize, 1.0); gl_Position.z = far_.z / far_.w * gl_Position.w; }      // these lines only stand against what is well behind them`);
      s.fragmentShader = s.fragmentShader.replace('#include <map_pars_fragment>', `#include <map_pars_fragment>
        uniform sampler2D uMap2; uniform float uS, uH, uN, uLid; uniform vec3 uA, uB; uniform vec2 uHA, uHB; varying vec3 vA, vB; varying float vK;
        vec4 cell(sampler2D t, vec2 p, vec2 at_, vec3 box, float k) { vec2 g = (p - box.xy) / box.z; return textureGrad(t, (at_ + clamp(g, 0.004, 0.996)) * k, dFdx(g) * k, dFdy(g) * k); }
        vec3 skin(vec2 p, vec3 a) {
          vec3 r;
          if (a.z > 0.5) r = cell(uMap2, p, a.xy, vec3(40.0, 25.0, 880.0), 0.2).rgb;
          else {
            vec4 c = cell(map, p, a.xy, vec3(150.0, 270.0, 660.0), 1.0 / 3.0); float o = (c.a * 255.0 - 128.0) / 112.0;      // (how far down the eye's opening this spot is: his lid comes down over it, the lash at its edge)
            r = c.rgb; if (uLid > 0.01 && o < 1.04 && o < uLid * 1.03) r = o > uLid * 1.03 - 0.17 ? vec3(0.006, 0.0045, 0.006) : vec3(0.863, 0.658, 0.515);
          }
          return r; }
        float part(float t) { float a = max(vA.z, 1e-4) * (1.0 - t), b = max(vB.z, 1e-4) * t; return b / max(a + b, 1e-7); }
        float own(float t) { float c = clamp(0.5 + 0.45 * (vA.z - vB.z), 0.1, 0.9); return smoothstep(c - 0.1, c + 0.1, t); }      // (his hair: each spot keeps the drawing that shows it best for as long as it can)`)
        .replace('#include <map_fragment>', `
        if (vK < 0.5 || vK > 3.5) diffuseColor.rgb *= mix(skin(vA.xy, uA), skin(vB.xy, uB), part(vK > 3.5 ? uN : uS));
        else if (vK > 1.5 && vK < 2.5) diffuseColor.rgb *= vec3(0.0176, 0.0086, 0.006);
        else { vec3 hb = vec3(40.0, 25.0, 880.0); vec4 h = mix(cell(uMap2, vA.xy, uHA, hb, 0.2), cell(uMap2, vB.xy, uHB, hb, 0.2), own(uH)); diffuseColor.rgb *= vK > 2.5 && h.a >= 0.6 ? vec3(0.0021, 0.0024, 0.0037) : h.rgb; }`);
    };
    m.customProgramCacheKey = () => 'rhead14';
    const o = new THREE.SkinnedMesh(g, m); o.name = 'Russ head'; o.frustumCulled = false; (body.parent && !body.parent.isBone ? body.parent : root).add(o); o.bind(sk, body.bindMatrix);
    // as tall as his head always was to whoever measures him
    o.boundingBox = new THREE.Box3(new THREE.Vector3(-0.17, 0.6, -0.2), new THREE.Vector3(0.17, 0.9612, 0.2)); o.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.79, 0), 0.3); g.boundingBox = o.boundingBox.clone(); g.boundingSphere = o.boundingSphere.clone();
    const h = { u: { uEyes: { value: 0 }, uMouth: { value: 0 }, uMoods: { value: D.b } }, s: u, g, D, bone, mesh: o, pose: '', pic: '', lid: 0 };
    q.setFromRotationMatrix(new THREE.Matrix4().extractRotation(sk.boneInverses[sk.bones.indexOf(bone)])); h.fwd = new THREE.Vector3(0, 0, 1).applyQuaternion(q); h.left = new THREE.Vector3(1, 0, 0).applyQuaternion(q);
    turn(h, 0); return h;
  }
  const cellOf = (a, to) => { const i = FRONT.indexOf(a); if (i >= 0) to.set(i % 3, Math.floor(i / 3), 0); else { const j = 16 + BACK.indexOf(a); to.set(j % 5, Math.floor(j / 5), 1); } }, hairOf = (a, to) => { const i = [...FRONT, ...BACK].indexOf(a); to.set(i % 5, Math.floor(i / 5)); };
  const between = (L, z) => { let i = L.length - 1; while (i >= 0 && L[i] > z) i--; const a = L[i < 0 ? L.length - 1 : i], b = L[(i + 1) % L.length], from = i < 0 ? a - 360 : a, to = i === L.length - 1 ? b + 360 : b; return [a, b, (z - from) / (to - from)]; };
  function turn(h, z) {      // z: how far round him the camera stands, 0 before his face, his left to 180
    const { D, g, s } = h, A = D.H.ang, [a, b, t] = between(A, z), [c, d, w] = between(D.H.pics, z);
    if (h.pose !== `${a},${b}`) { h.pose = `${a},${b}`; g.setAttribute('pA', D.P[A.indexOf(a)]); g.setAttribute('pB', D.P[A.indexOf(b)]); }
    if (h.pic !== `${c},${d}`) {
      h.pic = `${c},${d}`; g.setAttribute('qA', D.P[A.indexOf(c)]); g.setAttribute('qB', D.P[A.indexOf(d)]);
      for (const [x, at_, cs, hr] of [[c, s.uA.value, s.uCA.value, s.uHA.value], [d, s.uB.value, s.uCB.value, s.uHB.value]]) { const own = x === 165 ? -165 : x; cellOf(own, at_); hairOf(own, hr); cs.set(Math.cos(x * rad), Math.sin(x * rad), x === 165 ? -1 : 1); }      // (one turn behind him wears its neighbour's drawing, turned over)
    }
    s.uT.value = t; s.uS.value = ease(0.1, w, c === 90 ? 0.8 : d === -90 ? 0.2 : 0.5);      // (from the side to behind: his eye stays as long as it can be seen)
    s.uN.value = ease(0.3, w); s.uH.value = w; h.z = z;
  }
  function update(h, cam) {
    h.bone.getWorldPosition(at); h.bone.getWorldQuaternion(q).invert(); v.copy(cam.position).sub(at).applyQuaternion(q);
    turn(h, (Math.atan2(v.dot(h.left), v.dot(h.fwd)) * 180) / Math.PI); h.s.uSize.value = h.mesh.getWorldScale(v).x;
    h.s.uLid.value = h.u.uEyes.value > 1.5 ? 1 : h.u.uEyes.value > 0.5 ? 0.5 : 0;
  }
  return { load, attach, update };
}
