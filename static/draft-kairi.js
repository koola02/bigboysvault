// What moves on Kairi (id ray; the owner, 12 Dec 2026). His head is the owner's turnaround: a shape for every drawing of it (8, or the 15 of the finished one; whatever
// the model brings), and the two nearest to the side the camera sees, melted into one another (GPTcode/3d/out/kairi/anim/head.py). The graphics card can hold only a few
// shapes at a time, so each Kairi has two places for them, and the right two drawings are put there as the camera goes round.
// In his super only his hair changes: long locks grow out at his nape, down to his shoulders, and every lock whips about as if in a storm, each in its own time, its root
// where it is and its tip the farthest; at the end it settles and the long ones draw back in (which lock a corner is of, and how far along: anim/locks.py there).
// (since the 12 Dec sheets the longer hair is a whole head of hair of its own, off the owner's 24 longer-hair drawings: in his super it takes the place of the short one.)
// And his own lightning shines on him: static/draft-volt.js says where from and how much.
const RAD = 180 / Math.PI;
const MOVE = `
  uniform float uK, uG, uDs, uDa, uGrow, uWild, uT, uMore; attribute vec4 da, db, arm, lock, axis; varying float vHair;
  // p: where a corner is in the front drawing; d: what the drawing seen now changes.
  // The storm is one field over the whole head, the same for what lies side by side: so the drawing on the hair stays whole while it heaves, and only the ends go their own ways.
  vec3 turn(vec3 q, vec3 w) { float m = length(w); if (m < 1e-4) return q; w /= m; return q * cos(m) + cross(w, q) * sin(m) + w * dot(w, q) * (1.0 - cos(m)); }
  vec3 hair(vec3 p, vec3 d) {
    float id = floor(lock.x * 255.0 + 0.5), kind = lock.w, r1 = fract(id * 0.6180) - 0.5, r2 = fract(id * 0.3247 + 0.2) - 0.5, t = arm.w; vec3 back = arm.xyz * uDa;
    // the long locks (kind 1) grow out of their roots; the scalp under it all (number 255) comes with them
    if (kind > 0.1) { float on = step(0.02, uGrow), g = id > 254.5 ? on : clamp(uGrow * 1.5 - 0.5 * (r2 + 0.5), 0.0, 1.0) + max(0.0, uGrow - 1.0); d = d * g + back * (1.0 - g); } p += d;
    if (uMore > 0.5 && lock.y > 0.5 && lock.z < 0.5) { vec3 c = vec3(0.0, 0.755, 0.004); return c + (p - c) * (1.0 - 0.10 * smoothstep(0.775, 0.83, p.y)); }      // (the top of his head keeps out of the way)
    if (uWild < 0.001 || lock.z < 0.5 || id > 254.5) return p;
    vec3 o = p - vec3(0.0, 0.755, 0.004); float az = atan(o.x, -o.z), T = uT, own = t * t;      // (az 0 at the back)
    float gust = 0.72 + 0.28 * sin(T * 2.3 + 1.1 * sin(T * 1.3)), low = smoothstep(0.715, 0.50, p.y) * smoothstep(0.07, -0.01, o.z), front = smoothstep(-0.02, 0.10, o.z) * smoothstep(0.82, 0.70, p.y), out_ = smoothstep(0.095, 0.19, length(o)) * (1.0 - low);
    // the crown and the sides: they stand up and heave, a wave running round the head
    float a1 = T * 9.0 + 2.0 * az + 14.0 * o.y, a2 = T * 7.3 - 3.0 * az + 9.0 * o.y; vec3 up = normalize(o + vec3(0.0, 0.05, 0.0)), side = normalize(vec3(o.z, 0.0, -o.x) + 1e-4);
    vec3 m = side * (0.044 * sin(a1) + 0.030 * r1 * own * sin(T * 13.0 + id)) + up * (0.024 + 0.028 * sin(a2) + 0.020 * r2 * own) + vec3(0.0, 0.016 + 0.012 * sin(a2 + 1.0), 0.0);
    p += m * out_ * gust * uWild;
    // the fringe blows up and across, not off his brow
    p += vec3(0.020 * sin(T * 8.1 + 16.0 * o.x) + 0.008 * own * sin(T * 15.0 + id), 0.012 + 0.011 * sin(T * 6.7 + 12.0 * o.x), 0.014 + 0.008 * sin(T * 9.0 - 10.0 * o.x)) * front * (1.0 - out_) * uWild;
    // the long hair streams out behind and up, waves running down it to the ends, where it cracks
    float l = low * uWild, b1 = T * 8.5 - 4.2 * low + 1.6 * sin(az * 2.0 + 0.7) + 1.3 * r1, b2 = T * 11.0 - 5.0 * low + 2.1 * sin(az * 3.0 + T * 0.9) + 1.6 * r2; vec3 pin = vec3(p.x * 0.75, 0.715, min(p.z, -0.02) * 0.8 - 0.012);
    float lift = (0.88 + 0.62 * gust * (0.5 + 0.5 * sin(b1)) + 0.45 * r1), sway = 0.70 * sin(b2) + 0.28 * sin(T * 4.1) + 0.45 * sin(az) + 0.5 * r2 * low;
    return pin + turn(turn((p - pin) * (1.0 + 0.18 * l), vec3(lift, 0.0, 0.0) * l), vec3(0.0, sway * 0.8, sway * 0.6) * l * (1.0 - 0.75 * smoothstep(-0.05, 0.0, o.z))) + up * 0.02 * l + vec3(sign(p.x) * 0.030 * smoothstep(0.01, 0.04, abs(p.x)) * smoothstep(-0.06, 0.0, o.z) * l, 0.0, 0.0);      // (the locks at the side of his neck keep off his throat)
  }`;
// light with no direction to it (the model has no such numbers): near one of the four places it is bright, and it falls off within a hand's breadth or two
const LIGHT = `uniform vec4 uL[4]; varying vec3 vAt; float lit() { float s = 0.0; for (int i = 0; i < 4; i++) { vec3 d = vAt - uL[i].xyz; s += uL[i].w / (1.0 + dot(d, d) * 60.0); } return min(s, 1.1); }`;
// The finished head (12 Dec 2026): a corner's place in the plane of the drawing is its place in that drawing's picture, and the picture's own edge, the owner's line, cuts the hair and the
// face out of shapes a hair wider than they are. What lies too slanting to the drawing would smear: it wears the plain colour round there, and so do the long locks and a lock's far side.
// uBox: a picture's place in the plane (least, most), uPut: from there into the atlas; hair, then face, of the two drawings in the two places.
const SHARP = '-0.2', LINE = '0.95';
const CUTV = `varying vec3 vP, vQ; varying vec4 vKind;`, CUTF = `uniform sampler2D uPic; uniform vec4 uBox[4]; uniform vec2 uPut[4], uBare[2]; uniform vec4 uMid[2]; uniform vec2 uSize; uniform vec3 uEye, uCut; uniform float uWild; uniform vec2 uOff; varying vec3 vP, vQ; varying vec4 vKind;
  // (the picture's alpha is how far the cut is: a half at it, whole six picture points inside)
  vec4 worn(int i, vec3 p, vec3 n, float way) {
    bool hair = vKind.z > 0.5, far = vKind.w > 0.9; vec4 mid = i == 0 ? uMid[0] : uMid[1], b = hair ? (i == 0 ? uBox[0] : uBox[2]) : (i == 0 ? uBox[1] : uBox[3]); vec2 put = hair ? (i == 0 ? uPut[0] : uPut[2]) : (i == 0 ? uPut[1] : uPut[3]);
    float c = cos(mid.x), s = sin(mid.x); vec2 q = vec2(mid.z + mid.y * (p.x * c - p.z * s) * uCut.x, mid.w - (p.y - uCut.y) * uCut.x), e = clamp(q, b.xy + 1.5, b.zw - 1.5), f = clamp(q, b.xy + 12.0, b.zw - 12.0);
    float a = dot(n, vec3(s, 0.0, c)) / max(way, 0.2), w = far ? 0.0 : mix(uWild > 0.01 ? smoothstep(0.22, 0.45, dot(n, vec3(s, 0.0, c))) : 1.0, smoothstep(0.4, 0.7, a), i == 0 ? uOff.x : uOff.y), cut = far ? 1.0 : texture2D(uPic, (e - b.xy + put) / uSize).a; float edge = smoothstep(0.35, 0.65, a); if (!hair) edge = 1.0 - (i == 0 ? uOff.x : uOff.y);      // (seen from farther round, the drawn line at his profile would spread out: his own outline does it there)
    vec3 t = texture2D(uPic, (e - b.xy + put) / uSize, SHARP).rgb, l = textureLod(uPic, (f - b.xy + put) / uSize, 4.5).rgb;
    if (!hair) w *= mix(1.0, smoothstep(0.85, 1.0, cut), i == 0 ? uOff.x : uOff.y);
    // (under his hair his skin wears the sheet's hair too; in the super, when the locks lift, it is bare)
    l = hair ? max(l, vec3(0.53, 0.52, 0.61)) : vec3(0.955, 0.76, 0.63);
    if (!hair) { vec4 h = i == 0 ? uBox[0] : uBox[2]; vec2 k = i == 0 ? uPut[0] : uPut[2]; if (all(greaterThan(q, h.xy)) && all(lessThan(q, h.zw)) && textureLod(uPic, (q - h.xy + k) / uSize, 0.0).a > (uWild > 0.01 ? 0.06 : 0.5)) { if (uWild > 0.01) { vec4 bare = textureLod(uPic, ((e - b.xy) / 3.0 + (i == 0 ? uBare[0] : uBare[1])) / uSize, 0.0); cut = bare.a; l = mix(bare.rgb, vec3(0.06, 0.028, 0.02), 1.0 - smoothstep(0.62, 0.68, cut)); return vec4(l, cut); } else l = vec3(0.60, 0.59, 0.68); } }
    // along the cut the line, as wide as it is drawn, also where the surface slants
    float wide = 1.9 / max(length(dFdx(q)), length(dFdy(q))), on = far || a < 0.35 ? 0.0 : edge * (1.0 - smoothstep(wide, wide + 1.0, (cut - 0.5) / max(fwidth(cut), 1e-4))); l = mix(l, hair ? vec3(0.055, 0.045, 0.06) : vec3(0.06, 0.028, 0.02), on * step(0.5, vKind.z + step(q.y, b.w - 14.0) * 0.6));
    vec3 o = mix(l, t, w); if (vKind.z > 0.5 || q.y < b.w - 14.0) {      // the line at the edge is never thinner than a point and a half of the screen, and full dark: crisp from far off too
      float px = max(length(dFdx(q)), length(dFdy(q))), near = textureLod(uPic, (e - b.xy + put) / uSize, max(0.0, log2(px) + 1.0)).a; o = mix(o, hair ? vec3(0.030, 0.028, 0.045) : vec3(0.05, 0.022, 0.016), (1.0 - smoothstep(0.60, 1.0, near)) * smoothstep(0.35, 1.1, px) * (far ? 0.0 : LINE) * edge); }
    return vec4(o, cut); }
  // each drawing is looked up where its own shape has the corner: so an eye stays on the eye while one drawing gives way to the next
  vec4 wear(int i) { vec3 p = i == 0 ? vP : vQ, n = i == 0 ? cross(dFdx(vP), dFdy(vP)) : cross(dFdx(vQ), dFdy(vQ)); n = normalize(n + 1e-12); float way = dot(n, uEye); if (way < 0.0) { n = -n; way = -way; } if (!gl_FrontFacing) n = -n; return worn(i, p, n, way); }`.replace('SHARP', SHARP).replace('LINE', LINE);
// one head of hair and its drawings: the two places for them, the pictures' places
const cutU = (THREE, c) => ({ uK: { value: 0 }, uG: { value: 0 }, uPic: { value: null }, uBox: { value: Array.from({ length: 4 }, () => new THREE.Vector4()) }, uPut: { value: Array.from({ length: 4 }, () => new THREE.Vector2()) }, uBare: { value: [new THREE.Vector2(), new THREE.Vector2()] }, uMid: { value: [new THREE.Vector4(), new THREE.Vector4()] }, uSize: { value: new THREE.Vector2(...c.size) }, uOff: { value: new THREE.Vector2() }, uCut: { value: new THREE.Vector3(c.ts * 1000 / c.mm, c.up, 0) } });
export function createKairi({ THREE }) {
  const all = new Map(), v = new THREE.Vector3(), M = new THREE.Matrix4();
  const smooth = (x) => x * x * (3 - 2 * x);
  function build(p) {
    let D = null; p.body.traverse((o) => { if (!D && o.userData && o.userData.azs) D = o.userData; });
    const s = { body: p.body, head: p.body.getObjectByName('head'), azs: D ? D.azs : [0], parts: [], mats: [], at: '', wild: 0, grow: 0, vel: 0, t: Math.random() * 9, u: { uK: { value: 0 }, uDs: { value: D ? D.ds : 0.25 }, uDa: { value: (D && D.da) || 0.5 }, uMore: { value: 0 }, uInk: { value: 0 }, uG: { value: 0 }, uGrow: { value: 0 }, uWild: { value: 0 }, uT: { value: 0 }, uL: { value: Array.from({ length: 4 }, () => new THREE.Vector4()) } } }, CUT = D && D.cut;
    if (CUT) { s.u.uEye = { value: new THREE.Vector3(0, 0, 1) }; Object.assign(s, { cut: CUT, on: -1, to: -1, u: Object.assign(s.u, cutU(THREE, CUT)) }); }
    const N = CUT && D.long, long = N ? { azs: N.azs, cut: N.cut, parts: [], on: -1, to: -1, u: Object.assign({}, s.u, cutU(THREE, N.cut)), show: [] } : null; s.long = long;
    p.body.traverse((o) => {
      if (!o.isMesh) return; const g0 = o.geometry, ink = /^Ink/.test(o.material.name), head = !!g0.attributes._arm, cut = head && !!CUT, own = long && /^Kairi.long/.test(o.name) ? long : s; let u = null; if (cut && !ink) own.u.uPic.value = o.material.map; if (own === long) { long.show.push(o); o.visible = false; } const rim = ink && !head && !!g0.attributes._nr; if (ink && !head && !rim) return; const edge = cut && ink && /skin/.test(o.material.name), m = o.material.clone(); s.mats.push(m);      // (edge: the outline of his face, ears and neck)
      if (rim) {      // the line round his body and clothes: never thinner on the screen than a point and a bit, so it never breaks up from far off
        m.onBeforeCompile = (h) => { h.uniforms.uInk = s.u.uInk; h.vertexShader = h.vertexShader.replace('#include <common>', '#include <common>\nuniform float uInk; attribute vec4 _nr;').replace('#include <begin_vertex>', '#include <begin_vertex>\n float more = max(0.0, uInk - _nr.w * 0.008); transformed += _nr.xyz * more;').replace('#include <project_vertex>', '#include <project_vertex>\n { vec4 far = projectionMatrix * vec4(mvPosition.xyz + normalize(mvPosition.xyz) * more * 1.3, 1.0); gl_Position.z = far.z / far.w * gl_Position.w; }'); }; m.customProgramCacheKey = () => 'kairim-rim'; o.material = m; return;
      }
      if (head) {
        // a geometry of his own over the same numbers: only the two places for the drawings differ from one Kairi to the next
        const g = new THREE.BufferGeometry(), A = g0.attributes, none = g0.userData.none || (g0.userData.none = new THREE.BufferAttribute(new Int16Array(A.position.count * 4), 4, true)); g.setIndex(g0.index); g.boundingSphere = g0.boundingSphere; g.boundingBox = g0.boundingBox;
        for (const k of ['position', 'uv', 'skinIndex', 'skinWeight']) if (A[k]) g.setAttribute(k, A[k]);
        const d = [none]; u = A._u1 ? [A.uv] : null; for (let i = 1; i < own.azs.length; i++) { d.push(A[`_d${i}`] || none); if (u) u.push(A[`_u${i}`] || A.uv); }
        g.setAttribute('da', d[0]); g.setAttribute('db', d[1] || d[0]); g.setAttribute('arm', A._arm); g.setAttribute('lock', A._lock); g.setAttribute('axis', A._axis); if (u) { g.setAttribute('ua', u[0]); g.setAttribute('ub', u[1] || u[0]); }
        if (edge) { if (!g0.userData.out) { const q = new THREE.BufferGeometry(); q.setAttribute('position', A.position); q.setIndex(g0.index); q.computeVertexNormals(); g0.userData.out = q.attributes.normal; } g.setAttribute('out_', g0.userData.out); }
        o.geometry = g; own.parts.push({ g, d, u });
      }
      m.onBeforeCompile = (h) => {
        Object.assign(h.uniforms, own.u);
        h.vertexShader = h.vertexShader.replace('#include <common>', `#include <common>
          varying vec3 vAt; ${head ? MOVE : ''} ${cut ? CUTV : ''} ${edge ? 'uniform float uInk; attribute vec3 out_;' : ''} ${u ? 'attribute vec2 ua, ub; varying vec2 vUa, vUb;' : ''}`)
          .replace('#include <begin_vertex>', `#include <begin_vertex>
          ${head ? 'transformed = hair(transformed, mix(da.xyz, db.xyz, uG) * uDs); vHair = lock.z;' + (long && own === s ? ' if (uMore > 0.5 && lock.z > 0.5) transformed = vec3(0.0, 0.74, 0.0);' : '') : ''} ${cut ? 'vP = position + da.xyz * uDs; vQ = position + db.xyz * uDs; vKind = ' + (long ? 'vec4(lock.xyz, step(0.998, lock.x) * step(0.5, lock.z));' : 'lock;') : ''} ${u ? 'vUa = ua; vUb = ub;' : ''} ${edge ? 'transformed -= normalize(out_ + 1e-9) * uInk * 0.4;' : ''}`)
          .replace('#include <project_vertex>', `#include <project_vertex>
          ${cut && ink ? `{ vec4 far = projectionMatrix * vec4(mvPosition.xyz + normalize(mvPosition.xyz) * (lock.z > 0.5 ? 0.08 : 0.005), 1.0); gl_Position.z = far.z / far.w * gl_Position.w; }      // (his hair's outline only round the whole of it: between its locks the drawing has its own lines)` : ''}
          vAt = (modelMatrix * vec4(transformed, 1.0)).xyz;`);
        if (cut && ink) {      // his own outline: not where the drawing's is seen (nearly straight on), and cut where the hair is
          h.fragmentShader = h.fragmentShader.replace('#include <common>', `#include <common>
            uniform float uK; ${CUTF}`).replace('#include <map_fragment>', `#include <map_fragment>
            { vec3 n = normalize(cross(dFdx(vP), dFdy(vP))); if (vKind.z > 0.5 || vKind.y > 0.5) { if (uCut.z < (vKind.z > 0.5 ? 0.75 : 0.5) && uWild < 0.01) discard; float a = uK < 1.0 ? worn(0, vP, n, 1.0).a : 0.0; if (uK > 0.0) a = mix(a, worn(1, vQ, n, 1.0).a, uK); if (vKind.z < 0.5) a = max(a, mix(uOff.x, uOff.y, uK)); float e = clamp((a - 0.5) / max(fwidth(a), 1e-3) + 0.5, 0.0, 1.0); if (e < 0.02) discard; diffuseColor.a = e; } }`); return;
        }
        if (ink) return; h.fragmentShader = h.fragmentShader.replace('#include <common>', `#include <common>
          uniform float uK; ${cut ? '' : 'uniform float uWild;'} ${LIGHT} ${head ? 'varying float vHair;' : ''} ${u ? 'varying vec2 vUa, vUb;' : ''} ${cut ? CUTF : ''}`)
          .replace('#include <map_fragment>', `${cut ? `if (vKind.z > 0.5 || vKind.y > 0.5) { vec4 c = uK < 1.0 ? wear(0) : vec4(0.0); if (uK > 0.0) c = mix(c, wear(1), uK);
            float e = clamp((c.a - 0.5) / max(fwidth(c.a), 1e-3) + 0.5, 0.0, 1.0); if (e < 0.02) discard; diffuseColor = vec4(c.rgb, e); } else diffuseColor *= texture2D(map, vMapUv);` : u ? 'diffuseColor *= mix(texture2D(map, vUa), texture2D(map, vUb), uK);' : 'diffuseColor *= texture2D(map, vMapUv, -0.2);'}
          ${head && u ? 'diffuseColor.rgb = mix(diffuseColor.rgb, max(diffuseColor.rgb, vec3(0.23, 0.24, 0.34)), uWild * vHair);' : ''}      // (the drawn lines on a lock turn up where it lifts: not black)
          { float l = lit(); diffuseColor.rgb = min(vec3(1.0), diffuseColor.rgb * (1.0 + 0.16 * l) + 0.10 * l * (1.0 - diffuseColor.rgb)); }`);
      };
      m.customProgramCacheKey = () => `kairiu-${long ? own === s ? 's' : 'l' : ''}${cut ? 'c' : ''}${head ? 'h' : ''}${u ? 'u' : ''}${ink ? edge ? 'e' : 'i' : ''}`; if (m.map) m.map.anisotropy = 8; if (cut && ink) m.alphaToCoverage = true; if (cut && !ink) { m.alphaToCoverage = true; m.side = THREE.DoubleSide; /* (where the cut opens a lock its inside shows as hair, not as outline) */ m.map.colorSpace = THREE.SRGBColorSpace; } o.material = m;
    });
    return s;
  }
  // two drawings melted into one another by the angle (the head of before)
  function span(s) {
    const n = s.azs.length, a = ((Math.atan2(v.x, v.z) * RAD) % 360 + 360) % 360; let i = n - 1; while (i > 0 && s.azs[i] > a) i--;
    const j = (i + 1) % n, to = j ? s.azs[j] : 360, key = `${i},${j}`; s.u.uK.value = smooth(Math.min(1, Math.max(0, (a - s.azs[i]) / Math.max(1e-3, to - s.azs[i])))); s.u.uG.value = s.u.uK.value;
    if (key !== s.at) { s.at = key; for (const q of s.parts) { q.g.setAttribute('da', q.d[i]); q.g.setAttribute('db', q.d[j]); if (q.u) { q.g.setAttribute('ua', q.u[i]); q.g.setAttribute('ub', q.u[j]); } } }
  }
  function place(s, slot, i) {
    const d = s.cut.d[i], [h, f] = [d.hair, d.skin]; if (d.bare) s.u.uBare.value[slot].set(...d.bare); for (const q of s.parts) q.g.setAttribute(slot ? 'db' : 'da', q.d[i]);
    s.u.uMid.value[slot].set(d.az / RAD, d.m, d.cx, d.cy); [h, f].forEach((b, k) => { s.u.uBox.value[slot * 2 + k].set(b[2], b[3], b[4], b[5]); s.u.uPut.value[slot * 2 + k].set(b[0], b[1]); });
  }
  // His shape turns smoothly with the side he is seen from, from one drawing's to the next's; what is drawn on it is always one whole drawing, the nearest, and another takes over in a tenth of a second
  function near(s, dt) {
    v.copy(s.u.uEye.value); const n = s.azs.length, a = ((Math.atan2(v.x, v.z) * RAD) % 360 + 360) % 360; let i = n - 1; while (i > 0 && s.azs[i] > a) i--;
    const j = (i + 1) % n, A = s.azs[i], B = j ? s.azs[j] : 360 + s.azs[0], f = (a - A) / Math.max(1e-3, B - A), U = s.u;
    const now = s.on < 0 ? -1 : U.uK.value > 0.5 ? s.to : s.on;      // (which drawing he wears)
    if (s.on !== i || s.to !== j) { s.on = i; s.to = j; place(s, 0, i); place(s, 1, j); U.uK.value = now === j ? 1 : now === i ? 0 : f > 0.5 ? 1 : 0; s.aim = U.uK.value; }
    const over = 1 / Math.max(2, B - A); if (f > 0.5 + over) s.aim = 1; else if (f < 0.5 - over) s.aim = 0; const d = dt / 0.1; U.uK.value = s.aim ? Math.min(1, U.uK.value + d) : Math.max(0, U.uK.value - d);
    U.uG.value = smooth(Math.min(1, Math.max(0, f))); s.at = `${i},${j}`; const off = (k) => { const z = s.azs[k] / RAD; return Math.acos(Math.min(1, v.x * Math.sin(z) + v.z * Math.cos(z))) * RAD; }, g = [off(i), off(j)]; U.uOff.value.set(...g.map((x) => smooth(Math.min(1, Math.max(0, (x - 5) / 9)))));
    const w = U.uK.value > 0.5 ? 1 : 0, z = s.azs[w ? j : i]; U.uCut.value.z = g[w] > 6 ? 1 : z > 100 && z < 260 ? 0.6 : 0;      // (from behind, the sheet's collar hides the end of his jaw: there his own outline stays)
  }
  // `hot`: how far into his super he is, 0 to 1; `L`: what his lightning throws on him, four places (x, y, z, how strong)
  function update(p, dt, camera, hot = 0, L = null) {
    let s = all.get(p); if (!s || s.body !== p.body) { s = build(p); all.set(p, s); } if (!s.head) return;
    s.head.updateWorldMatrix(true, false); v.copy(camera.position).applyMatrix4(M.copy(s.head.matrixWorld).invert());
    s.u.uInk.value = Math.min(0.006, 2 * v.length() * Math.tan((camera.fov || 50) * Math.PI / 360) / Math.max(1, (camera.aspect > 1 ? Math.min(innerWidth, innerHeight) : innerHeight)) * 1.2);
    if (s.cut) { v.y -= 0.06; s.u.uEye.value.copy(v).normalize(); near(s, dt); } else span(s);
    // the long locks shoot out like a spring, a little past where they end; afterwards the storm dies down first and then they draw back in
    const k = Math.min(dt, 1 / 30), on = hot > 0.5 ? 1 : 0, w = on ? 13 : 7; s.wild += ((on ? 1 : 0) - s.wild) * (1 - Math.exp(-dt * (on ? 9 : 4.5))); if (!on && s.wild < 0.002) s.wild = 0; const want = on || s.wild > 0.35 ? (on || s.grow > 0.5 ? 1 : 0) : 0;
    for (let m = 0; m < 2; m++) { s.vel += ((want - s.grow) * w * w - s.vel * 2 * w * (on ? 0.5 : 1)) * k * 0.5; s.grow += s.vel * k * 0.5; } if (!want && s.grow < 0.003) { s.grow = 0; s.vel = 0; }
    if (s.long) { const m = on || s.wild > 0.002 || s.grow > 0.003; s.u.uMore.value = m ? 1 : 0; for (const o of s.long.show) o.visible = m; if (m) near(s.long, dt); else s.long.on = -1; }
    s.t += dt; s.u.uGrow.value = Math.max(0, s.grow); s.u.uWild.value = s.wild; s.u.uT.value = s.t; for (let m = 0; m < 4; m++) if (L) s.u.uL.value[m].copy(L[m]); else s.u.uL.value[m].w = 0;
  }
  return { update, put: (p) => { const s = all.get(p); if (!s) return; all.delete(p); for (const q of s.long ? s.parts.concat(s.long.parts) : s.parts) { for (const k of Object.keys(q.g.attributes)) q.g.deleteAttribute(k); q.g.setIndex(null); q.g.dispose(); } /* (the numbers themselves are the model's: the next Kairi uses them) */ for (const m of s.mats) m.dispose(); }, info: (p) => { const s = all.get(p); return s && { at: s.at, k: s.u.uK.value, rise: s.grow, wild: s.wild, keys: s.azs.length }; } };
}
