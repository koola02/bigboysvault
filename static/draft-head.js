// The samurai's head (release 130), drawn the way his pictures are: from the front, half turned, from the side and from behind.
// His model (GPTcode/3d/out/russguy/head2) carries those as shapes TR/TL (half turned, his left or right) and SR/SL (the side) and BR/BL (behind); as the
// camera goes round him his head glides from one to the next, and his painted face changes with it. He blinks: the eyes half shut and
// shut are on the face's own picture (2048 x 1536).
const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const KEYS = ['TR', 'TL', 'SR', 'SL', 'BR', 'BL'], MID = [...KEYS, 'MR', 'ML'];      // (release 133) head and hair have one drawing more, at 60 degrees
export function createHead({ THREE, camera }) {
  const v = new THREE.Vector3(), q = new THREE.Quaternion(), at = new THREE.Vector3();
  function ready(root) {
    const h = { meshes: [], bone: null, u: { uEyes: { value: 0 }, uMouth: { value: 0 }, uMoods: { value: true }, uTurn: { value: 0 }, uSide: { value: 0 }, uLeft: { value: 1 } } };
    let face = null;
    root.traverse((o) => {
      if (o.isBone && o.name === 'head') h.bone = o;
      if (!o.isMesh) return;
      const d = o.morphTargetDictionary;
      if (d && KEYS.every((k) => k in d)) { const mid = 'MR' in d; h.meshes.push([o, (mid ? MID : KEYS).map((k) => d[k]), mid]); }
      if (o.material.name === 'rshade') Object.assign(o.material, { transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: 0, polygonOffsetUnits: -4, blending: THREE.CustomBlending, blendEquation: THREE.MinEquation, blendEquationAlpha: THREE.MaxEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor });      // the shadows on his skin: wherever they lie, the darker of the two colours
      if (o.material.name === 'rface') face = o;
    });
    if (!h.bone || !face) return null;
    // which way is forward for his head, in the bone's own directions, while he stands as he was built
    const bones = face.skeleton, i = bones.bones.indexOf(h.bone);
    q.setFromRotationMatrix(new THREE.Matrix4().extractRotation(bones.boneInverses[i]));
    h.fwd = new THREE.Vector3(0, 0, 1).applyQuaternion(q); h.left = new THREE.Vector3(1, 0, 0).applyQuaternion(q);
    const m = face.material.clone();
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, h.u);
      s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
        attribute vec2 uv1, uv2, uv3; varying vec2 vF, vR, vL, vS;`).replace('#include <uv_vertex>', `#include <uv_vertex>
        vF = uv; vR = uv1; vL = uv2; vS = uv3;`);
      s.fragmentShader = s.fragmentShader.replace('#include <map_pars_fragment>', `#include <map_pars_fragment>
        uniform float uEyes, uTurn, uSide, uLeft; varying vec2 vF, vR, vL, vS;
        vec4 drawn(vec2 t, vec4 box, vec2 half_, vec2 shut) {      // one drawing; inside the eyes' box, the eyes half shut or shut
          vec2 p = t * vec2(2048.0, 1536.0); bool in_ = p.x > box.x && p.x < box.z && p.y > box.y && p.y < box.w;
          vec2 o = in_ && uEyes > 0.5 ? (uEyes > 1.5 ? shut : half_) : vec2(0.0);
          return textureGrad(map, (p + o) / vec2(2048.0, 1536.0), dFdx(t), dFdy(t));
        }`).replace('#include <map_fragment>', `
        vec4 fF = drawn(vF, vec4(0.0, 12.0, 744.0, 216.0), vec2(0.0, 688.0), vec2(752.0, 688.0));
        vec4 fT = drawn(uLeft > 0.5 ? vR : vL, vec4(752.0, 12.0, 1400.0, 252.0), vec2(648.0, -12.0), vec2(648.0, 248.0));
        vec4 fS = drawn(vS, vec4(1608.0, 568.0, 1860.0, 760.0), vec2(-1608.0, 352.0), vec2(-1308.0, 352.0));
        diffuseColor *= mix(mix(fF, fT, uTurn), fS, uSide);`);
    };
    m.customProgramCacheKey = () => 'rface'; face.material = m;
    return h;
  }
  function update(h) {
    h.bone.getWorldPosition(at); h.bone.getWorldQuaternion(q).invert();
    v.copy(camera.position).sub(at).applyQuaternion(q);
    const z = (Math.atan2(v.dot(h.left), v.dot(h.fwd)) * 180) / Math.PI, a = Math.abs(z), e = Math.min(a, 180 - a), S = sm(50, 80, e), t = sm(0, 30, e) * (1 - S), r = z >= 0, fr = a <= 90;
    const w = [fr && r ? t : 0, fr && !r ? t : 0, r ? S : 0, r ? 0 : S, !fr && !r ? t : 0, !fr && r ? t : 0];
    let w8 = [...w, 0, 0];
    if (fr) { const A = sm(33, 56, e), B = sm(62, 84, e), T = sm(0, 30, e) * (1 - A), m = A - B; w8 = r ? [T, 0, B, 0, 0, 0, m, 0] : [0, T, 0, B, 0, 0, 0, m]; }
    for (const [o, k, mid] of h.meshes) { const x = mid ? w8 : w; for (let i = 0; i < k.length; i++) o.morphTargetInfluences[k[i]] = x[i]; }
    h.u.uTurn.value = sm(16, 21, a); h.u.uSide.value = sm(62, 64, a); h.u.uLeft.value = r ? 1 : 0;
    h.z = z;
  }
  return { ready, update };
}
