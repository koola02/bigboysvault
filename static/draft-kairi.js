// What moves on Kairi (id ray; the owner, 12 Dec 2026). His head is the owner's turnaround: a shape for every drawing of it (8, or the 15 of the finished one; whatever
// the model brings), and the two nearest to the side the camera sees, melted into one another (GPTcode/3d/out/kairi/anim/head.py). The graphics card can hold only a few
// shapes at a time, so each Kairi has two places for them, and the right two drawings are put there as the camera goes round. In his super his hair rises and stands,
// and the drawn lines of him flicker white; static/draft-volt.js says how far.
const RAD = 180 / Math.PI;
export function createKairi({ THREE }) {
  const all = new Map(), v = new THREE.Vector3(), M = new THREE.Matrix4(), WHITE = new THREE.Color(0xffffff), DARK = new THREE.Color(0x2a2e3c);
  const smooth = (x) => x * x * (3 - 2 * x);
  function build(p) {
    let D = null; p.body.traverse((o) => { if (!D && o.userData && o.userData.azs) D = o.userData; });
    const s = { body: p.body, head: p.body.getObjectByName('head'), azs: D ? D.azs : [0], parts: [], inks: [], at: '', rise: 0, vel: 0, t: Math.random() * 9, u: { uK: { value: 0 }, uDs: { value: D ? D.ds : 0.25 }, uRise: { value: 0 }, uT: { value: 0 }, uHot: { value: 0 } } };
    p.body.traverse((o) => {
      if (!o.isMesh) return; const g0 = o.geometry;
      if (!g0.attributes._rise) { if (/^Ink/.test(o.material.name)) { o.material = o.material.clone(); s.inks.push({ m: o.material, c: o.material.color.clone() }); } return; }
      // a geometry of his own over the same numbers: only the two places for the drawings differ from one Kairi to the next
      const g = new THREE.BufferGeometry(), A = g0.attributes, none = g0.userData.none || (g0.userData.none = new THREE.BufferAttribute(new Int16Array(A.position.count * 4), 4, true)); g.setIndex(g0.index); g.boundingSphere = g0.boundingSphere; g.boundingBox = g0.boundingBox;
      for (const k of ['position', 'uv', 'skinIndex', 'skinWeight']) if (A[k]) g.setAttribute(k, A[k]);
      const d = [none], u = A._u1 ? [A.uv] : null; for (let i = 1; i < s.azs.length; i++) { d.push(A[`_d${i}`] || none); if (u) u.push(A[`_u${i}`] || A.uv); }
      g.setAttribute('da', d[0]); g.setAttribute('db', d[1] || d[0]); g.setAttribute('rise', A._rise); if (u) { g.setAttribute('ua', u[0]); g.setAttribute('ub', u[1] || u[0]); }
      const m = o.material.clone(), ink = /^Ink/.test(m.name); if (ink) s.inks.push({ m, c: m.color.clone(), hair: /hair/i.test(m.name) });
      m.onBeforeCompile = (h) => {
        Object.assign(h.uniforms, s.u);
        h.vertexShader = h.vertexShader.replace('#include <common>', `#include <common>
          attribute vec4 da, db, rise; uniform float uK, uDs, uRise, uT; varying float vHair; ${u ? 'attribute vec2 ua, ub; varying vec2 vUa, vUb;' : ''}`)
          .replace('#include <begin_vertex>', `#include <begin_vertex>
          { float far = length(rise.xyz), w = 1.0 + 0.10 * sin(uT * 23.0 + position.y * 21.0 + position.x * 17.0) + 0.07 * sin(uT * 37.0 + position.x * 31.0);
            transformed += (mix(da.xyz, db.xyz, uK) + rise.xyz * uRise * w) * uDs; transformed.x += far * uRise * 0.035 * sin(uT * 19.0 + position.y * 26.0); vHair = rise.w; ${u ? 'vUa = ua; vUb = ub;' : ''} }`);
        h.fragmentShader = h.fragmentShader.replace('#include <common>', `#include <common>
          uniform float uK, uHot; varying float vHair; ${u ? 'varying vec2 vUa, vUb;' : ''}`)
          .replace('#include <map_fragment>', u ? 'diffuseColor *= mix(texture2D(map, vUa), texture2D(map, vUb), uK); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.0), uHot * vHair);' : `#include <map_fragment>
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.0), uHot * vHair${ink ? ' * 0.0' : ''});`);
      };
      m.customProgramCacheKey = () => `kairi-${u ? 'u' : ''}${ink ? 'i' : ''}`; o.geometry = g; o.material = m; s.parts.push({ g, d, u });
    });
    return s;
  }
  // `hot`: how far into his super he is, 0 to 1
  function update(p, dt, camera, hot = 0) {
    let s = all.get(p); if (!s || s.body !== p.body) { s = build(p); all.set(p, s); } if (!s.head) return;
    s.head.updateWorldMatrix(true, false); v.copy(camera.position).applyMatrix4(M.copy(s.head.matrixWorld).invert());
    const n = s.azs.length, a = ((Math.atan2(v.x, v.z) * RAD) % 360 + 360) % 360; let i = n - 1; while (i > 0 && s.azs[i] > a) i--;
    const j = (i + 1) % n, to = j ? s.azs[j] : 360, key = `${i},${j}`; s.u.uK.value = smooth(Math.min(1, Math.max(0, (a - s.azs[i]) / Math.max(1e-3, to - s.azs[i]))));
    if (key !== s.at) { s.at = key; for (const q of s.parts) { q.g.setAttribute('da', q.d[i]); q.g.setAttribute('db', q.d[j]); if (q.u) { q.g.setAttribute('ua', q.u[i]); q.g.setAttribute('ub', q.u[j]); } } }
    // the hair goes up like a spring: past where it will stand, and back to it
    const k = Math.min(dt, 1 / 30), w = hot > s.rise ? 17 : 8; for (let m = 0; m < 2; m++) { s.vel += ((hot - s.rise) * w * w - s.vel * 2 * w * (hot > 0.5 ? 0.42 : 0.9)) * k * 0.5; s.rise += s.vel * k * 0.5; }
    s.t += dt; s.u.uRise.value = Math.max(0, s.rise); s.u.uT.value = s.t; s.u.uHot.value = 0.65 * Math.min(1, Math.max(0, s.rise));
    const lit = hot > 0.02 ? hot * (Math.sin(Math.floor(s.t * 18) * 12.9898) * 43758.5 % 1 > 0.35 ? 0.85 : 0.1) : 0; if (hot > 0.02 || s.lit) for (const q of s.inks) q.m.color.copy(q.c).lerp(q.hair ? DARK : WHITE, q.hair ? Math.min(1, hot) : lit); // (his hair: its lines go dark, or the white hair would be one blank shape) s.lit = lit || hot > 0.02;
  }
  return { update, put: (p) => { const s = all.get(p); if (!s) return; all.delete(p); for (const q of s.parts) { for (const k of Object.keys(q.g.attributes)) q.g.deleteAttribute(k); q.g.setIndex(null); q.g.dispose(); } /* (the numbers themselves are the model's: the next Kairi uses them) */ for (const q of s.inks) q.m.dispose(); }, info: (p) => { const s = all.get(p); return s && { at: s.at, k: s.u.uK.value, rise: s.rise, keys: s.azs.length }; } };
}
