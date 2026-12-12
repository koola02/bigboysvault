// What moves on Kairi (id ray; the owner, 12 Dec 2026). His head is the owner's turnaround: a shape for every drawing of it (8, or the 15 of the finished one; whatever
// the model brings), and the two nearest to the side the camera sees, melted into one another (GPTcode/3d/out/kairi/anim/head.py). The graphics card can hold only a few
// shapes at a time, so each Kairi has two places for them, and the right two drawings are put there as the camera goes round.
// In his super only his hair changes: long locks grow out at his nape, down to his shoulders, and every lock whips about as if in a storm, each in its own time, its root
// where it is and its tip the farthest; at the end it settles and the long ones draw back in (which lock a corner is of, and how far along: anim/locks.py there).
// And his own lightning shines on him: static/draft-volt.js says where from and how much.
const RAD = 180 / Math.PI;
const MOVE = `
  uniform float uK, uDs, uDa, uGrow, uWild, uT; attribute vec4 da, db, arm, lock, axis; varying float vHair;
  // p: where a corner is in the front drawing; d: what the drawing seen now changes. A lock bends as one piece: it turns about its root, the farther along it the more, so it keeps its thickness
  vec3 hair(vec3 p, vec3 d) {
    float id = floor(lock.x * 255.0 + 0.5), len = lock.y * 0.4, kind = lock.w, r1 = fract(id * 0.6180), r2 = fract(id * 0.3247 + 0.2), r3 = fract(id * 0.7549 + 0.6), a = r1 * 40.0, t = arm.w; vec3 back = arm.xyz * uDa, root = p + back;
    // the long locks (kind 1), the far sides of the others (a half) and the scalp (number 255) are a point in the ordinary look; the plain lines (a fifth) make way for whole ones
    if (kind > 0.1) { float on = step(0.02, uGrow), g = kind < 0.3 ? 1.0 - on : kind < 0.75 || id > 254.5 ? on : clamp(uGrow * 1.5 - 0.5 * r2, 0.0, 1.0) + max(0.0, uGrow - 1.0); d = d * g + back * (1.0 - g); } p += d;
    if (uWild < 0.001 || len < 0.001 || t < 0.01) return p;
    vec3 ax = axis.xyz, o = normalize(root - vec3(0.0, 0.755, 0.004)), side = normalize(cross(ax, o) + 1e-4), off = cross(side, ax); float lng = step(0.75, kind);
    // gusts come and go, each lock its own; a wave runs out to the tip and cracks there; under it all a fine shiver
    float gust = clamp(0.62 + 0.55 * sin(uT * (2.3 + 1.9 * r1) + a) * sin(uT * (3.7 + 1.5 * r2) + a * 1.7) + 0.25 * sin(uT * 1.9), 0.22, 1.15), ph = uT * (11.0 + 8.0 * r3) + a - t * 1.5, s = sin(ph + 1.3 * sin(ph * 0.43 + a)), c = sin(ph * 1.31 + a * 2.0 + 0.9 * sin(ph * 0.7));
    s = sign(s) * pow(abs(s), 0.6); float shiver = 0.06 * sin(uT * 47.0 + a * 3.0 + t * 3.0), front = smoothstep(0.15, 0.75, o.z), top = smoothstep(0.75, 1.0, o.y) * (1.0 - smoothstep(0.1, 0.8, -ax.y));
    float sw = (0.62 * gust * s + shiver) * (1.0 - 0.45 * front), lift = (mix(0.14, 0.34, lng) + 0.50 * gust * (0.5 + 0.5 * c) + shiver) * (1.0 - 0.6 * top);
    vec3 v = side * sw + off * lift + vec3(0.0, 0.10 + 0.24 * front * gust + 0.20 * lng * gust * (0.5 + 0.5 * s), -0.40 * lng * smoothstep(-0.75, 0.0, o.z)), w = cross(ax, v);
    float m = length(w); if (m < 1e-4) return p; w /= m; m = min(m, 1.15) * uWild * t; vec3 q = p - root; return root + q * cos(m) + cross(w, q) * sin(m) + w * dot(w, q) * (1.0 - cos(m));
  }`;
// light with no direction to it (the model has no such numbers): near one of the four places it is bright, and it falls off within a hand's breadth or two
const LIGHT = `uniform vec4 uL[4]; varying vec3 vAt; float lit() { float s = 0.0; for (int i = 0; i < 4; i++) { vec3 d = vAt - uL[i].xyz; s += uL[i].w / (1.0 + dot(d, d) * 60.0); } return min(s, 1.1); }`;
export function createKairi({ THREE }) {
  const all = new Map(), v = new THREE.Vector3(), M = new THREE.Matrix4();
  const smooth = (x) => x * x * (3 - 2 * x);
  function build(p) {
    let D = null; p.body.traverse((o) => { if (!D && o.userData && o.userData.azs) D = o.userData; });
    const s = { body: p.body, head: p.body.getObjectByName('head'), azs: D ? D.azs : [0], parts: [], mats: [], at: '', wild: 0, grow: 0, vel: 0, t: Math.random() * 9, u: { uK: { value: 0 }, uDs: { value: D ? D.ds : 0.25 }, uDa: { value: (D && D.da) || 0.5 }, uGrow: { value: 0 }, uWild: { value: 0 }, uT: { value: 0 }, uL: { value: Array.from({ length: 4 }, () => new THREE.Vector4()) } } };
    p.body.traverse((o) => {
      if (!o.isMesh) return; const g0 = o.geometry, ink = /^Ink/.test(o.material.name), head = !!g0.attributes._arm; let u = null; if (ink && !head) return; const m = o.material.clone(); s.mats.push(m);
      if (head) {
        // a geometry of his own over the same numbers: only the two places for the drawings differ from one Kairi to the next
        const g = new THREE.BufferGeometry(), A = g0.attributes, none = g0.userData.none || (g0.userData.none = new THREE.BufferAttribute(new Int16Array(A.position.count * 4), 4, true)); g.setIndex(g0.index); g.boundingSphere = g0.boundingSphere; g.boundingBox = g0.boundingBox;
        for (const k of ['position', 'uv', 'skinIndex', 'skinWeight']) if (A[k]) g.setAttribute(k, A[k]);
        const d = [none]; u = A._u1 ? [A.uv] : null; for (let i = 1; i < s.azs.length; i++) { d.push(A[`_d${i}`] || none); if (u) u.push(A[`_u${i}`] || A.uv); }
        g.setAttribute('da', d[0]); g.setAttribute('db', d[1] || d[0]); g.setAttribute('arm', A._arm); g.setAttribute('lock', A._lock); g.setAttribute('axis', A._axis); if (u) { g.setAttribute('ua', u[0]); g.setAttribute('ub', u[1] || u[0]); }
        o.geometry = g; s.parts.push({ g, d, u });
      }
      m.onBeforeCompile = (h) => {
        Object.assign(h.uniforms, s.u);
        h.vertexShader = h.vertexShader.replace('#include <common>', `#include <common>
          varying vec3 vAt; ${head ? MOVE : ''} ${u ? 'attribute vec2 ua, ub; varying vec2 vUa, vUb;' : ''}`)
          .replace('#include <begin_vertex>', `#include <begin_vertex>
          ${head ? 'transformed = hair(transformed, mix(da.xyz, db.xyz, uK) * uDs); vHair = lock.z;' : ''} ${u ? 'vUa = ua; vUb = ub;' : ''}`)
          .replace('#include <project_vertex>', `#include <project_vertex>
          vAt = (modelMatrix * vec4(transformed, 1.0)).xyz;`);
        if (ink) return; h.fragmentShader = h.fragmentShader.replace('#include <common>', `#include <common>
          uniform float uK, uWild; ${LIGHT} ${head ? 'varying float vHair;' : ''} ${u ? 'varying vec2 vUa, vUb;' : ''}`)
          .replace('#include <map_fragment>', `${u ? 'diffuseColor *= mix(texture2D(map, vUa), texture2D(map, vUb), uK);' : '#include <map_fragment>'}
          ${head && u ? 'diffuseColor.rgb = mix(diffuseColor.rgb, max(diffuseColor.rgb, vec3(0.23, 0.24, 0.34)), uWild * vHair);' : ''}      // (the drawn lines on a lock turn up where it lifts: not black)
          { float l = lit(); diffuseColor.rgb = min(vec3(1.0), diffuseColor.rgb * (1.0 + 0.16 * l) + 0.10 * l * (1.0 - diffuseColor.rgb)); }`);
      };
      m.customProgramCacheKey = () => `kairi2-${head ? 'h' : ''}${u ? 'u' : ''}${ink ? 'i' : ''}`; o.material = m;
    });
    return s;
  }
  // `hot`: how far into his super he is, 0 to 1; `L`: what his lightning throws on him, four places (x, y, z, how strong)
  function update(p, dt, camera, hot = 0, L = null) {
    let s = all.get(p); if (!s || s.body !== p.body) { s = build(p); all.set(p, s); } if (!s.head) return;
    s.head.updateWorldMatrix(true, false); v.copy(camera.position).applyMatrix4(M.copy(s.head.matrixWorld).invert());
    const n = s.azs.length, a = ((Math.atan2(v.x, v.z) * RAD) % 360 + 360) % 360; let i = n - 1; while (i > 0 && s.azs[i] > a) i--;
    const j = (i + 1) % n, to = j ? s.azs[j] : 360, key = `${i},${j}`; s.u.uK.value = smooth(Math.min(1, Math.max(0, (a - s.azs[i]) / Math.max(1e-3, to - s.azs[i]))));
    if (key !== s.at) { s.at = key; for (const q of s.parts) { q.g.setAttribute('da', q.d[i]); q.g.setAttribute('db', q.d[j]); if (q.u) { q.g.setAttribute('ua', q.u[i]); q.g.setAttribute('ub', q.u[j]); } } }
    // the long locks shoot out like a spring, a little past where they end; afterwards the storm dies down first and then they draw back in
    const k = Math.min(dt, 1 / 30), on = hot > 0.5 ? 1 : 0, w = on ? 13 : 7; s.wild += ((on ? 1 : 0) - s.wild) * (1 - Math.exp(-dt * (on ? 9 : 4.5))); if (!on && s.wild < 0.002) s.wild = 0; const want = on || s.wild > 0.35 ? (on || s.grow > 0.5 ? 1 : 0) : 0;
    for (let m = 0; m < 2; m++) { s.vel += ((want - s.grow) * w * w - s.vel * 2 * w * (on ? 0.5 : 1)) * k * 0.5; s.grow += s.vel * k * 0.5; } if (!want && s.grow < 0.003) { s.grow = 0; s.vel = 0; }
    s.t += dt; s.u.uGrow.value = Math.max(0, s.grow); s.u.uWild.value = s.wild; s.u.uT.value = s.t; for (let m = 0; m < 4; m++) if (L) s.u.uL.value[m].copy(L[m]); else s.u.uL.value[m].w = 0;
  }
  return { update, put: (p) => { const s = all.get(p); if (!s) return; all.delete(p); for (const q of s.parts) { for (const k of Object.keys(q.g.attributes)) q.g.deleteAttribute(k); q.g.setIndex(null); q.g.dispose(); } /* (the numbers themselves are the model's: the next Kairi uses them) */ for (const m of s.mats) m.dispose(); }, info: (p) => { const s = all.get(p); return s && { at: s.at, k: s.u.uK.value, rise: s.grow, wild: s.wild, keys: s.azs.length }; } };
}
