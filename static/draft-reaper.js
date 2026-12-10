// The Mourning Reaper (release 130): what makes her more than a model that plays its moves.
// 1. Her head is drawn five times over (front, turned to either side, side, back) and has the shape to go with each; the drawing and the
//    shape follow the side of her head the camera sees. Her model (GPTcode/3d/out/reaper2/anim2/pack.py) carries them in every corner.
// 2. Her hair, her bows and ribbon, her bag and each layer of her dress move by themselves: what she does moves them, nothing is played.
//    The legs inside push the innermost skirt, and each layer lies on the one under it. It all runs in the browser.
const WHO = 'reaper', TAU = Math.PI * 2;
const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); }, mid = (x, a, b) => Math.min(b, Math.max(a, x));
// when each part of the head changes from the front drawing to the turned one, and from that to the side one (degrees)
const PARTS = [[14, 22, 46, 66], [1, 9, 33, 48], [4, 20, 40, 70], [8, 21, 58, 82], [8, 21, 56, 78], [1, 9, 34, 50], [4, 16, 45, 62], [1, 9, 40, 58]];
// what swings: from which bone, how hard it comes back to its place, how soon it comes to rest, how the air holds it as she goes (and how much of
// that at each joint), how much it hangs straight down, how far it may go from its place, its breath of wind (size, how quick, how it runs
// down, round), what neighbours share, how unlike each other they are
const SWING = {
  su: { par: 'hips', K: 62, D: 7.5, W: 1.5, drag: [0.4, 0.7, 1], hang: 0.55, far: [0.16, 0.30, 0.40], wind: [0.010, 1.1, 0.5, 2], near: 0.22 },
  sm: { par: 'hips', K: 44, D: 5.2, W: 1.3, drag: [0.5, 1], hang: 0.6, far: [0.05, 0.10], wind: [0.016, 1.45, 0.7, 3], near: 0.16, odd: 0.12 },
  st: { par: 'hips', K: 34, D: 4.2, W: 1.1, drag: [0.5, 1], hang: 0.6, far: [0.05, 0.10], wind: [0.020, 1.8, 0.8, 2], near: 0.14, odd: 0.12 },
  sp: { par: 'hips', K: 38, D: 4.6, W: 0.8, drag: [0.5, 1], hang: 0.6, far: [0.04, 0.08], wind: [0.018, 1.3, 0.9, 1], near: 0.2 },
  pe: { par: 'spine', K: 120, D: 7, W: 1.5, hang: 0.3, far: [0.03], wind: [0.03, 2.1, 0, 2], near: 0.12 },
  hb: { par: 'head', K: 34, D: 3.6, W: 1.25, drag: [0.18, 0.55, 1], hang: 0.8, far: [0.04, 0.11, 0.22], wind: [0.085, 1.5, 0.8, 2.4], near: 0.03, hair: 1, odd: 0.34 },
  hs: { par: 'head', K: 30, D: 3.0, W: 1.4, drag: [0.3, 1], hang: 0.85, far: [0.06, 0.16], wind: [0.11, 1.9, 0.9, 2.1], near: 0, hair: 1, odd: 0.2 },
  hl: { par: 'head', K: 46, D: 4.4, W: 0.95, drag: [0.3, 0.6, 1], hang: 0.85, far: [0.03, 0.07, 0.12], wind: [0.055, 1.7, 0.8, 2.6], near: 0, hair: 1, odd: 0.2 },
  bw: { par: 'head', K: 70, D: 4.6, W: 1.4, drag: [0.5, 1], hang: 0.6, far: [0.03, 0.07], wind: [0.10, 2.2, 1.0, 2.1], near: 0, hair: 1, odd: 0.2 },
  jb: { par: 'chest', K: 300, D: 14, W: 0.6, hang: 0.4, far: [0.010, 0.018], wind: [0.02, 1.9, 0.6, 0], near: 0 },
  rl: { par: 'spine', K: 110, D: 7, W: 0.5, hang: 0.5, far: [0.03], wind: [0.03, 1.7, 0, 2.4], near: 0, odd: 0.2 },
  rt: { par: 'spine', K: 46, D: 4.2, W: 0.4, drag: [0.5, 1], hang: 0.7, far: [0.04, 0.07], wind: [0.06, 2.0, 0.9, 1.7], near: 0, odd: 0.25 },
  bag: { par: 'hand_R', K: 46, D: 6.5, W: 0.25, hang: 1, far: [0.14], wind: [0.010, 1.0, 0, 0], near: 0 } };
// the legs inside: from one joint to the next, how thick
const LEGS = [['thigh', 'shin', 0.084, 0.068], ['shin', 'foot', 0.066, 0.060], ['foot', 'toe', 0.066, 0.058]];
// what lies on what: the outer one, the inner one, how far in, and out, it may go from it
const ON = [['sm', 'su', 0.001, 0.085], ['st', 'sm', 0.001, 0.08], ['sp', 'su', 0, 0.03], ['sp', 'sm', 1, 0.004], ['sp', 'st', 1, 0.006], ['bw', 'hb', 0, 0.06], ['rt', 'st', 0.0, 0.06], ['rl', 'st', 0.0, 0.05]];

// her face in each drawing of her (front, three-quarter, side): where in the picture of the head, where in the picture of the
// feelings (six across, six down), and where the mouth begins. MIRROR: those that look otherwise from her other side.
export const FACES = [{"at": [0.57194, 0.195801, 0.141195, 0.118001], "to": [0, 0, 0.114139, 0.083333], "mouth": [0.715517, 0.5, 0.180115]},
  {"at": [0.850749, 0.365234, 0.132243, 0.118001], "to": [0, 0.5, 0.10703, 0.083333], "mouth": [0.715517, 0.401538, 0.161538]},
  {"at": [0.580892, 0.026367, 0.065104, 0.118001], "to": [0.684834, 0, 0.052528, 0.083333], "mouth": [0.715517, 0.203125, 0.21875]}];
const MIRROR = { 23: 30, 5: 31, 10: 32, 17: 33, 20: 34, 21: 35 };

export function createReaper({ THREE }) {
  const all = new WeakMap(), v = new THREE.Vector3(), q = new THREE.Quaternion(), q2 = new THREE.Quaternion(), s3 = new THREE.Vector3();
  // ------------------------------------------------------------------ the look
  function look(p, s) {
    const F = p.mood && p.mood.sides ? p.mood : null, v4 = (a, n = 4) => `vec${n}(${a.map((x) => x.toFixed(6)).join(',')})`;
    const U = { uShape: { value: new THREE.Vector4() }, uAz: { value: 0 }, uDs: { value: s.ds } };
    p.body.traverse((o) => {
      if (!o.isMesh || !o.geometry.attributes._dtr) return;
      const drawn = !!o.geometry.attributes._ua, m = o.material.clone(), was = null;
      m.onBeforeCompile = (x, r) => {
        if (was) was.call(m, x, r); Object.assign(x.uniforms, U);
        x.vertexShader = x.vertexShader.replace('#include <common>', `#include <common>
          attribute vec4 _dtr, _dtl, _ds, _db; uniform vec4 uShape; uniform float uDs;
          ${drawn ? `attribute vec4 _ua, _ub; uniform float uAz; varying vec4 vDraw; varying vec2 vT, vS, vB;
          const vec4 PT[8] = vec4[8](${PARTS.map((a) => `vec4(${a.map((n) => n.toFixed(1)).join(',')})`).join(',')});` : ''}`)
          .replace('#include <begin_vertex>', `#include <begin_vertex>
          transformed += (_dtr.xyz * uShape.x + _dtl.xyz * uShape.y + _ds.xyz * uShape.z + _db.xyz * uShape.w) * uDs;
          ${drawn ? `{ vec4 t = PT[int(_dtr.w * 32767.0 / 4096.0 + 0.5)]; float b = abs(uAz), f = 1.0 - smoothstep(t.x, t.y, b), d = smoothstep(t.z, t.w, b), k = smoothstep(92.0, 118.0, b);
            vDraw = vec4(f, max(0.0, 1.0 - f - d), d * (1.0 - k), d * k); vT = uAz > 0.0 ? _ua.xy : _ua.zw; vS = _ub.xy; vB = _ub.zw; }` : ''}`);
        if (!drawn || !m.map) return;
        if (F) Object.assign(x.uniforms, F.u);
        // each drawing, and over its face the feeling for this moment: eyes and brows, and the mouth, each for itself
        x.fragmentShader = x.fragmentShader.replace('#include <map_pars_fragment>', `#include <map_pars_fragment>
          varying vec4 vDraw; varying vec2 vT, vS, vB;
          ${F ? `uniform sampler2D uMoods; uniform vec4 uFace;
          const vec4 AT[3] = vec4[3](${F.sides.map((d) => v4(d.at)).join(',')}), TO[3] = vec4[3](${F.sides.map((d) => v4(d.to)).join(',')}); const vec3 MO[3] = vec3[3](${F.sides.map((d) => v4(d.mouth, 3)).join(',')});
          vec4 drawn(vec2 uv, int i, vec2 fc) { vec2 gx = dFdx(uv), gy = dFdy(uv); vec4 c = textureGrad(map, uv, gx, gy); vec2 q = (uv - AT[i].xy) / AT[i].zw;
            if (q.x > 0.003 && q.x < 0.997 && q.y > 0.003 && q.y < 0.997) { float k = q.y > MO[i].x && abs(q.x - MO[i].y) < MO[i].z ? fc.y : fc.x;
              if (k > 0.5) { vec4 f = textureGrad(uMoods, TO[i].xy + (vec2(mod(k, 6.0), floor(k / 6.0 + 0.001)) + q) * TO[i].zw, gx / AT[i].zw * TO[i].zw, gy / AT[i].zw * TO[i].zw);
                vec3 l = mix(f.rgb / 12.92, pow((f.rgb + 0.055) / 1.055, vec3(2.4)), step(0.04045, f.rgb)); c.rgb = mix(c.rgb, l, f.a); } }
            return c; }` : ''}`)
          .replace('#include <map_fragment>', `{ vec4 c = vec4(0.0); ${F ? 'if (vDraw.x > 0.003) c += drawn(vMapUv, 0, uFace.xy) * vDraw.x; if (vDraw.y > 0.003) c += drawn(vT, 1, uFace.zw) * vDraw.y; if (vDraw.z > 0.003) c += drawn(vS, 2, uFace.zw) * vDraw.z;'
            : 'if (vDraw.x > 0.003) c += texture2D(map, vMapUv) * vDraw.x; if (vDraw.y > 0.003) c += texture2D(map, vT) * vDraw.y; if (vDraw.z > 0.003) c += texture2D(map, vS) * vDraw.z;'} if (vDraw.w > 0.003) c += texture2D(map, vB) * vDraw.w; diffuseColor *= vec4(c.rgb, 1.0); }`);
      };
      const k0 = m.customProgramCacheKey ? m.customProgramCacheKey() : ''; m.customProgramCacheKey = () => `reaper${drawn ? (F ? 'f' : 'd') : 'i'}${String(k0).length > 40 ? '' : k0}`; o.material = m; o.frustumCulled = false;
    });
    s.U = U;
  }
  function make(p) {
    let sk = null, tips = null, ds = 0.25; p.body.traverse((o) => { if (o.isSkinnedMesh && !sk) sk = o.skeleton; if (o.userData && o.userData.tips) { tips = o.userData.tips; ds = o.userData.ds; } });
    if (!sk || !tips) return null;
    const at = {}; sk.bones.forEach((b, i) => { at[b.name] = { b, p: new THREE.Vector3().setFromMatrixPosition(sk.boneInverses[i].clone().invert()) }; });
    const s = { at, ds, layers: {}, fresh: true, t: Math.random() * 50, wild: 0, yaw: null, vel: [0, 0, 0], was: null, body: {}, sk };
    for (const [n, C] of Object.entries(SWING)) {
      const L = { n, C, par: at[C.par], cols: [], open: !/^(su|sm|st|pe)$/.test(n) };
      for (let k = 0; at[`${n}${k}a`]; k++) {
        const c = []; for (const l of 'abcd') { const b = at[`${n}${k}${l}`]; if (!b) break; c.push(b); }
        L.cols.push(c.map((b, j) => { const tip = j + 1 < c.length ? c[j + 1].p.toArray() : tips[`${n}${k}${'abcd'[j]}`], d = [tip[0] - b.p.x, tip[1] - b.p.y, tip[2] - b.p.z]; return { b: b.b, head: [b.p.x, b.p.y, b.p.z], d, L: Math.hypot(...d), x: [0, 0, 0], v: [0, 0, 0], g: [0, 0, 0], o: [0, 0, 0], rest: tip }; }));
      }
      // which way is out, for each place round the skirt
      const rnd = (a) => { const z = Math.sin(a * 78.233 + n.length * 3.7) * 43758.5453; return z - Math.floor(z); };
      L.cols.forEach((c, i) => {
        const e = c[c.length - 1].rest, oz = C.hair ? -0.03 : 0.03, r = Math.hypot(e[0], e[2] - oz) || 1; c.out = n[0] === 'r' || n === 'bw' ? [0, 0, -1] : [e[0] / r, 0, (e[2] - oz) / r]; c.ang = Math.atan2(e[0], e[2] - oz); c.w = [0, 0, 0]; c.h = [0, 0, 0]; c.side = C.hair ? [1, 0, 0] : [c.out[2], 0, -c.out[0]];
        const u = C.odd || 0; c.blow = n === 'hb' ? [c.out[0], 0, c.out[2] - 0.15] : [Math.sign(e[0]), 0, -0.7]; c.kk = 1 + u * 0.4 * (2 * rnd(i + 1) - 1); c.dd = 1 + u * (2 * rnd(i + 31) - 1); c.qq = 1 + u * 0.7 * (2 * rnd(i + 57) - 1); c.ph = c.length && u ? TAU * rnd(i + 91) : 0; for (const J of c) J.D = [0, 0, 0];
        c.y = [c[0].head[1], ...c.map((J) => J.rest[1])];
      });
      s.layers[n] = L;
    }
    look(p, s); all.set(p, s); return s;
  }
  // ------------------------------------------------------------------ small sums on triples
  const rot = (o, Q, a) => { const x = a[0], y = a[1], z = a[2], qx = Q.x, qy = Q.y, qz = Q.z, qw = Q.w, tx = 2 * (qy * z - qz * y), ty = 2 * (qz * x - qx * z), tz = 2 * (qx * y - qy * x); o[0] = x + qw * tx + qy * tz - qz * ty; o[1] = y + qw * ty + qz * tx - qx * tz; o[2] = z + qw * tz + qx * ty - qy * tx; return o; };
  const A = [0, 0, 0], B = [0, 0, 0], N = [0, 0, 0], H = [0, 0, 0], T = [0, 0, 0];
  // a place pushed out of a leg, the way that is out for it; how far it went
  function push(x, l, o) {
    const s = ((x[0] - l.a[0]) * l.d[0] + (x[1] - l.a[1]) * l.d[1] + (x[2] - l.a[2]) * l.d[2]) / l.L; if (s < -0.06 || s > 1.04) return 0;
    const c = mid(s, 0, 1), r = l.ra + (l.rb - l.ra) * c, vx = x[0] - l.a[0] - l.d[0] * c * l.L, vy = x[1] - l.a[1] - l.d[1] * c * l.L, vz = x[2] - l.a[2] - l.d[2] * c * l.L;
    let ox = o[0], oy = 0.25, oz = o[2]; const k = ox * l.d[0] + oy * l.d[1] + oz * l.d[2]; ox -= k * l.d[0]; oy -= k * l.d[1]; oz -= k * l.d[2]; const n = Math.hypot(ox, oy, oz); if (n < 0.15) return 0; ox /= n; oy /= n; oz /= n;
    const w = vx * ox + vy * oy + vz * oz; if (w > r || w < -0.9 * r - 0.14) return 0; const e = vx * l.d[0] + vy * l.d[1] + vz * l.d[2], lat = vx * vx + vy * vy + vz * vz - w * w - e * e; if (lat >= r * r) return 0;
    const g = Math.sqrt(r * r - Math.max(0, lat)) - w; if (g <= 0) return 0; N[0] = ox * g; N[1] = oy * g; N[2] = oz * g; return g;
  }
  const turnTo = (Q, a, b) => {           // the smallest turn that takes a to b, after Q
    const la = Math.hypot(a[0], a[1], a[2]), lb = Math.hypot(b[0], b[1], b[2]), d = (a[0] * b[0] + a[1] * b[1] + a[2] * b[2]) / (la * lb || 1); if (d < -0.9995) return Q;
    q2.set((a[1] * b[2] - a[2] * b[1]) / (la * lb), (a[2] * b[0] - a[0] * b[2]) / (la * lb), (a[0] * b[1] - a[1] * b[0]) / (la * lb), 1 + d).normalize(); return Q.premultiply(q2);
  };
  // ------------------------------------------------------------------ one moment
  function swing(p, s, dt, weapon) {
    const k = p.body.getWorldScale(s3).y || 1, pose = (n) => { const t = s.body[n] || (s.body[n] = { q: new THREE.Quaternion(), p: [0, 0, 0], i: new THREE.Quaternion() }); const b = s.at[n].b; b.updateWorldMatrix(true, false); b.matrixWorld.decompose(v, t.q, s3); t.p[0] = v.x / k; t.p[1] = v.y / k; t.p[2] = v.z / k; t.i.copy(t.q).invert(); return t; };
    const hips = pose('hips'), chest = pose('chest'); pose('spine'); const head = pose('head'); pose('hand_R');
    const legs = s.legs || (s.legs = []); let li = 0;
    for (const sd of ['_L', '_R']) for (const n of ['thigh', 'shin', 'foot', 'toe']) pose(n + sd);
    for (const sd of ['_L', '_R']) for (const [a, b, ra, rb] of LEGS) { const l = legs[li] || (legs[li] = { a: [0, 0, 0], d: [0, 0, 0] }); li++; const f = s.body[a + sd].p, t = s.body[b + sd].p; l.a[0] = f[0]; l.a[1] = f[1]; l.a[2] = f[2]; l.d[0] = t[0] - f[0]; l.d[1] = t[1] - f[1]; l.d[2] = t[2] - f[2]; l.L = Math.hypot(l.d[0], l.d[1], l.d[2]); l.d[0] /= l.L; l.d[1] /= l.L; l.d[2] /= l.L; l.ra = ra; l.rb = rb; }
    // upright, the way she faces: how everything hangs when she leans
    p.body.getWorldQuaternion(q); const up = s.up || (s.up = new THREE.Quaternion()); up.copy(q);
    const root = [hips.p[0], hips.p[1], hips.p[2]]; if (s.was && Math.hypot(root[0] - s.was[0], root[1] - s.was[1], root[2] - s.was[2]) > 1.2) s.fresh = true;
    const fresh = s.fresh || !s.was; if (fresh) s.was = root.slice();
    const vx = (root[0] - s.was[0]) / Math.max(dt, 1e-3), vy = (root[1] - s.was[1]) / Math.max(dt, 1e-3), vz = (root[2] - s.was[2]) / Math.max(dt, 1e-3), e = 1 - Math.exp(-dt * 12); if (dt > 0) { s.vel[0] += (vx - s.vel[0]) * e; s.vel[1] += (vy - s.vel[1]) * e; s.vel[2] += (vz - s.vel[2]) * e; } s.was = root;
    // she turns quickly: what hangs on her goes round with her, the hair less, and the skirts fly out
    rot(C1, up, FWD); const yaw = Math.atan2(C1[0], C1[2]), dy = fresh || s.yaw === null ? 0 : Math.atan2(Math.sin(yaw - s.yaw), Math.cos(yaw - s.yaw)); s.yaw = yaw; if (dt > 0) s.spin = (s.spin || 0) + (mid(Math.abs(dy) / dt / 11, 0, 1) - (s.spin || 0)) * (1 - Math.exp(-dt * (Math.abs(dy) / dt > 3 ? 16 : 5)));
    if (Math.abs(dy) > 0.0005) for (const name in s.layers) { const a = dy * (name === 'bag' ? 0.9 : s.layers[name].C.hair ? 0.6 : 0.9), co = Math.cos(a), si = Math.sin(a); for (const col of s.layers[name].cols) for (const J of col) { const x = J.x[0] - hips.p[0], z = J.x[2] - hips.p[2], a0 = J.v[0], a2 = J.v[2]; J.x[0] = hips.p[0] + x * co + z * si; J.x[2] = hips.p[2] - x * si + z * co; J.v[0] = a0 * co + a2 * si; J.v[2] = a2 * co - a0 * si; } }
    const spin = s.spin || 0;
    // (release 160) coming down, the hem lifts lightly (from 0.8 m/s, capped), not into a bell
    s.t += dt; const hit = p.hit && p.hit.mv === 'attack_power' ? p.hit.t : -1, wild = hit >= 0 ? sm(0.12, 0.6, hit) * (1 - sm(1.3, 1.95, hit)) : 0; s.wild += (wild - s.wild) * (1 - Math.exp(-dt * 9)); const wl = s.wild, rush = mid(-s.vel[1] - 0.8, 0, 2.2), sp = Math.hypot(s.vel[0], s.vel[2]), fly = mid((sp - 3) / 4, 0, 1) * (1 - mid(wl * 3, 0, 1));      // fly (release 159): how fast she runs; her hair, ribbons and skirts stream back
    // the bag at her side presses the skirt in a little
    const hb = s.body.hand_R.p, hc = s.at.hips.p; C1[0] = hb[0] - hips.p[0]; C1[1] = hb[1] - hips.p[1]; C1[2] = hb[2] - hips.p[2]; Qi.copy(up).invert(); rot(C2, Qi, C1); const bx = C2[0] + hc.x, by = C2[1] + hc.y - 0.3, bz = C2[2] + hc.z - 0.03, bw = lerp(by, SKY, SKW) + 0.035, br = Math.hypot(bx, bz * (bw / (bw + 0.1)));
    const pr = wl > 0.1 || weapon > 0.5 || by > 0.1 ? 0 : mid(bw - br, 0, 0.06); s.press = s.press === undefined || fresh ? pr : s.press + (pr - s.press) * (1 - Math.exp(-dt * 14)); const ba = Math.atan2(bx, bz);
    const n = fresh ? 40 : Math.max(1, Math.min(4, Math.ceil(dt / 0.0125))), h = fresh ? 1 / 60 : dt / n; if (dt <= 0 && !fresh) return;
    for (let st = 0; st < n; st++) {
      for (const name in s.layers) {
        const L = s.layers[name], C = L.C, par = s.body[C.par], pr = L.par.p, skirt = name === 'su', hair = C.hair, K = C.K * (hair ? 1 + 0.6 * wl : 1), [wa, wq, wd, wr] = C.wind;
        for (let c = 0; c < L.cols.length; c++) {
          const col = L.cols[c]; A[0] = col[0].head[0] - pr.x; A[1] = col[0].head[1] - pr.y; A[2] = col[0].head[2] - pr.z; rot(H, par.q, A); H[0] += par.p[0]; H[1] += par.p[1]; H[2] += par.p[2]; col.h[0] = H[0]; col.h[1] = H[1]; col.h[2] = H[2]; rot(col.w, up, col.out);
          for (let j = 0; j < col.length; j++) {
            const J = col[j]; rot(A, par.q, J.d); rot(B, up, J.d); T[0] = A[0] + (B[0] - A[0]) * C.hang; T[1] = A[1] + (B[1] - A[1]) * C.hang; T[2] = A[2] + (B[2] - A[2]) * C.hang;
            // a breath of wind, running down it and round; the power's storm
            const ph = s.t * wq * col.qq * 2.2 + c * wr + col.ph - j * wd, g = wa * (0.5 + 0.5 * j) * (Math.sin(ph) + 0.45 * Math.sin(ph * 1.73 + c)) * J.L, g2 = wa * 0.6 * (0.5 + 0.5 * j) * Math.sin(ph * 0.83 + 1.3 + c * 0.7) * J.L;
            rot(N, up, col.side);
            T[0] += N[0] * g + col.w[0] * g2; T[1] += N[1] * g; T[2] += N[2] * g + col.w[2] * g2;
            if (wl > 0.01) {
              const f = s.t * 8.5 + c * 1.9 - j * 1.15, a = wl * J.L;
              if (hair) {            // out from her, then up, every lock on its own wave
                if (name === 'hb') {      // the back hair: spread wide on both sides and up, each lock whipping on its own
                  const e0 = mid(col[col.length - 1].rest[0] / 0.13, -1, 1), e = Math.sign(e0) * Math.pow(Math.abs(e0), 0.7), th = e * [0.6, 1.3, 1.62][j] * (0.92 + 0.12 * Math.sin(s.t * 4.6 + e * 2)) + (0.1 + 0.3 * j) * (1 - 0.35 * Math.abs(e)) * Math.sin(s.t * 8.5 + e * 2.6 - j * 1.25);
                  C1[0] = Math.sin(th); C1[1] = -Math.cos(th); C1[2] = -0.34 + 0.12 * Math.sin(f * 0.8 + c); const l = J.L / Math.hypot(C1[0], C1[1], C1[2]); rot(V1, up, C1); for (let i = 0; i < 3; i++) T[i] += (V1[i] * l - T[i]) * wl * 0.94;
                } else { rot(B, up, col.blow); const u = (name === 'hb' ? [-0.15, 0.75, 1.5] : [-0.55, -0.1, 0.1])[j] + 0.25 * Math.sin(f * 0.9 + 2), w = 0.28 + 0.34 * j, sw = Math.sin(f) * w; V1[0] = B[0] + N[0] * sw; V1[1] = u; V1[2] = B[2] + N[2] * sw; const l = J.L / Math.hypot(V1[0], V1[1], V1[2]); for (let i = 0; i < 3; i++) T[i] += (V1[i] * l - T[i]) * wl * (name === 'hl' ? 0.16 : name === 'bw' ? 0.6 : 0.8); }
              }
              else if (name !== 'bag') { const y = (name === 'st' ? 0.22 : name === 'sm' ? 0.17 : name === 'su' ? 0.11 : 0.13) * a * (1 + 0.4 * Math.sin(f * 0.7)); T[0] += col.w[0] * y; T[1] += 0.4 * y; T[2] += col.w[2] * y; }
            }
            if (spin > 0.01 && (skirt || name === 'sm' || name === 'st' || name === 'sp')) { const y = spin * (name === 'st' ? 0.09 : name === 'sm' ? 0.12 : 0.18) * J.L; T[0] += col.w[0] * y; T[1] += 0.3 * y; T[2] += col.w[2] * y; }
            if (fly > 0.01 && name !== 'bag' && name !== 'jb') { const y = fly * (FLY[name] || 0.2) * J.L * (0.55 + 0.45 * j) * (1 + 0.22 * Math.sin(s.t * 8.2 + c * 1.3 - j * 1.2)); T[0] -= (s.vel[0] / sp) * y; T[2] -= (s.vel[2] / sp) * y; T[1] += (hair ? 0.3 : 0.12) * y; }
            if (rush > 0 && !hair && name !== 'bag') { const y = rush * 0.032 * J.L * (1 + j); T[0] += col.w[0] * y; T[2] += col.w[2] * y; }
            if (s.press > 0.001 && (name === 'su' || name === 'sm' || name === 'st')) { const da = Math.abs(Math.atan2(Math.sin(col.ang - ba), Math.cos(col.ang - ba))), y = J.rest[1], f = s.press * (1 - sm(0.25, 0.95, da)) * sm(by - 0.42, by - 0.12, y) * (1 - sm(by + 0.12, by + 0.26, y)), f0 = j ? col[j - 1].pr : 0; J.pr = f; T[0] -= col.w[0] * (f - f0); T[2] -= col.w[2] * (f - f0); } else J.pr = 0;
            const tl = J.L / Math.hypot(T[0], T[1], T[2]); J.g[0] = H[0] + T[0] * tl; J.g[1] = H[1] + T[1] * tl; J.g[2] = H[2] + T[2] * tl;
            if (fresh && st === 0) { J.x[0] = J.g[0]; J.x[1] = J.g[1]; J.x[2] = J.g[2]; J.v[0] = J.v[1] = J.v[2] = 0; }
            J.o[0] = J.x[0]; J.o[1] = J.x[1]; J.o[2] = J.x[2];
            const kk = K * col.kk * (name[0] === 's' ? 1 / (1 + 0.28 * j) : 1), D = C.D * col.dd, dn = 1 / (1 + h * (D + C.W * (C.drag ? C.drag[j] : 1)) + kk * h * h);
            for (let i = 0; i < 3; i++) { J.v[i] = (J.v[i] + h * (kk * (J.g[i] - J.x[i]) + D * (i === 1 ? 0.5 * s.vel[1] : s.vel[i]))) * dn; J.x[i] += J.v[i] * h; }
            H[0] = J.g[0]; H[1] = J.g[1]; H[2] = J.g[2];
          }
        }
        // neighbours share what moves them
        const cn = L.cols.length; if (C.near && cn > 2) for (let j = 0; j < L.cols[0].length; j++) {
          for (let c = 0; c < cn; c++) { const J = L.cols[c][j], a = L.open ? L.cols[Math.max(0, c - 1)][j] : L.cols[(c + cn - 1) % cn][j], b = L.open ? L.cols[Math.min(cn - 1, c + 1)][j] : L.cols[(c + 1) % cn][j]; J.s = J.s || [0, 0, 0]; for (let i = 0; i < 3; i++) J.s[i] = (a.x[i] - a.g[i] + b.x[i] - b.g[i]) / 2 - (J.x[i] - J.g[i]); }
          for (let c = 0; c < cn; c++) { const J = L.cols[c][j]; for (let i = 0; i < 3; i++) J.x[i] += J.s[i] * C.near; }
        }
        if (skirt) for (let it = 0; it < 2; it++) for (let c = 0; c < cn; c++) {           // the legs
          const col = L.cols[c], nx = L.cols[(c + 1) % cn];
          for (let j = 0; j < col.length; j++) {
            const J = col[j], Jn = nx[j], U = j ? col[j - 1].x : col.h, Un = j ? nx[j - 1].x : nx.h || Jn.x; O2[0] = col.w[0] + nx.w[0]; O2[2] = col.w[2] + nx.w[2];
            for (let l = 0; l < legs.length; l++) {
              const g = legs[l]; if (push(J.x, g, col.w)) { J.x[0] += N[0]; J.x[1] += N[1]; J.x[2] += N[2]; }
              for (let w = 0.34; w < 0.9; w += 0.33) { M1[0] = U[0] + (J.x[0] - U[0]) * w; M1[1] = U[1] + (J.x[1] - U[1]) * w; M1[2] = U[2] + (J.x[2] - U[2]) * w; if (push(M1, g, col.w)) { const f = 0.9 / Math.max(w, 0.5); J.x[0] += N[0] * f; J.x[1] += N[1] * f; J.x[2] += N[2] * f; if (j) { U[0] += N[0] * (1 - w); U[1] += N[1] * (1 - w); U[2] += N[2] * (1 - w); } } }
              M1[0] = (J.x[0] + Jn.x[0]) / 2; M1[1] = (J.x[1] + Jn.x[1]) / 2; M1[2] = (J.x[2] + Jn.x[2]) / 2; if (push(M1, g, O2)) { J.x[0] += N[0]; J.x[1] += N[1]; J.x[2] += N[2]; Jn.x[0] += N[0]; Jn.x[1] += N[1]; Jn.x[2] += N[2]; }
            }
          }
        }
        // no further than it may go; never through her; as long as it is
        const on = ON.filter((r) => r[0] === name);
        for (let c = 0; c < cn; c++) {
          const col = L.cols[c];
          for (const J of col) { J.D[0] = J.D[1] = J.D[2] = 0; }
          if (on.length) { const I = s.layers[on[0][1]]; near2(col, I, name, c); for (let j = 0; j < col.length; j++) under(col[j].D, I, col.y[j + 1]); }        // what carries it goes: so does it
          for (let it = 0; it < (on.length ? 2 : 1); it++) {
            let U = col.h;
            for (let j = 0; j < col.length; j++) {
              const J = col[j], lim = hair ? C.far[j] + wl * (name === 'hl' ? 0.02 : 0.17) * (j + 1) : C.far[j] * (1 + 0.5 * wl); let dx = J.x[0] - J.g[0] - J.D[0], dy = J.x[1] - J.g[1] - J.D[1], dz = J.x[2] - J.g[2] - J.D[2]; const d = Math.hypot(dx, dy, dz); if (d > lim) { const f = lim / d; J.x[0] = J.g[0] + J.D[0] + dx * f; J.x[1] = J.g[1] + J.D[1] + dy * f; J.x[2] = J.g[2] + J.D[2] + dz * f; }
              if (hair && name !== 'bw') keepOff(J, name, chest, s); if (name === 'bag') bagOff(J, hips, s);
              dx = J.x[0] - U[0]; dy = J.x[1] - U[1]; dz = J.x[2] - U[2];
              if ((hair || skirt || name === 'sp') && j) {            // a lock bends, cloth rounds; it never breaks
                const W0 = j > 1 ? col[j - 2].x : col.h, ax = U[0] - W0[0], ay = U[1] - W0[1], az = U[2] - W0[2], la = Math.hypot(ax, ay, az) || 1, ld = Math.hypot(dx, dy, dz) || 1, k = (ax * dx + ay * dy + az * dz) / (la * ld);
                const kb = hair ? 0.68 : 0.84, sb = hair ? 0.733 : 0.543; if (k < kb) { const px = dx / ld - (ax / la) * k, py = dy / ld - (ay / la) * k, pz = dz / ld - (az / la) * k, lp = Math.hypot(px, py, pz) || 1; dx = (ax / la) * kb + (px / lp) * sb; dy = (ay / la) * kb + (py / lp) * sb; dz = (az / la) * kb + (pz / lp) * sb; }
              }
              const f = J.L / (Math.hypot(dx, dy, dz) || 1); J.x[0] = U[0] + dx * f; J.x[1] = U[1] + dy * f; J.x[2] = U[2] + dz * f; U = J.x;
            }
            for (const [, b, inn, outw] of on) lie(col, s.layers[b], name, c, inn, outw);
          }
          for (const J of col) for (let i = 0; i < 3; i++) { const nv = (J.x[i] - J.o[i]) / h; J.v[i] += mid(nv - J.v[i], -6, 6); }
        }
      }
    }
    s.fresh = false;
    // the bones
    for (const name in s.layers) {
      const L = s.layers[name], par = s.body[L.C.par];
      for (const col of L.cols) {
        if (name === 'bag') {            // its long side along the skirt, wherever round her the hand has it
          C1[0] = par.p[0] - hips.p[0]; C1[1] = 0; C1[2] = par.p[2] - hips.p[2]; Qi.copy(up).invert(); rot(C2, Qi, C1); const to = Math.atan2(C2[2], -C2[0]) - 0.08; s.bagYaw = s.bagYaw === undefined || dt <= 0 ? to : s.bagYaw + Math.atan2(Math.sin(to - s.bagYaw), Math.cos(to - s.bagYaw)) * (1 - Math.exp(-dt * 6)); Qp.copy(up).multiply(q2.setFromAxisAngle(Y1, s.bagYaw));
        } else Qp.copy(par.q);
        let U = col.h;
        for (let j = 0; j < col.length; j++) { const J = col[j]; rot(A, Qp, J.d); B[0] = J.x[0] - U[0]; B[1] = J.x[1] - U[1]; B[2] = J.x[2] - U[2]; Qn.copy(Qp); turnTo(Qn, A, B); J.b.quaternion.copy(j ? Qi.copy(Qp).invert() : par.i).multiply(Qn); Qp.copy(Qn); U = J.x; }
      }
    }
  }
  // which of the inner layer's places round her are next to this one
  let I0 = 0, I1 = 0, If = 0; const DV = [0, 0, 0];
  function near2(col, I, name, c) { const n = I.cols.length; if (name === 'bw') { I0 = c ? 9 : 5; I1 = c ? 8 : 6; If = 0.5; return; } if (name === 'sm' || name === 'st') { I0 = I1 = c; If = 0; return; } const z = ((col.ang / TAU) * n + n) % n; I0 = Math.floor(z) % n; I1 = (I0 + 1) % n; If = z - Math.floor(z); If = If * If * (3 - 2 * If); }
  // how far the inner layer has gone from its place, at a height
  function under(o, I, y) {
    const P = I.cols[I0], Q = I.cols[I1], Y = P.y; let j = 0; while (j < P.length - 1 && y < Y[j + 1]) j++; const w = mid((Y[j] - y) / (Y[j] - Y[j + 1]), 0, 1);
    for (let i = 0; i < 3; i++) { const a = j ? (P[j - 1].x[i] - P[j - 1].g[i]) * (1 - If) + (Q[j - 1].x[i] - Q[j - 1].g[i]) * If : 0, b = (P[j].x[i] - P[j].g[i]) * (1 - If) + (Q[j].x[i] - Q[j].g[i]) * If; o[i] = a + (b - a) * w; } return o;
  }
  function lie(col, I, name, c, inn, outw) {
    near2(col, I, name, c); const w = col.w, e = (J) => (J.x[0] - J.g[0]) * w[0] + (J.x[2] - J.g[2]) * w[2], out = (J, t) => { J.x[0] += w[0] * t; J.x[2] += w[2] * t; };
    for (let j = 0; j < col.length; j++) { const J = col[j]; under(DV, I, col.y[j + 1]); let d = DV[0] * w[0] + DV[2] * w[2]; const a = e(J); if (d > 0 && name === 'bw') d += Math.min(0.02, 0.35 * d); else if (d > 0 && name[0] === 's' && I.n[0] === 's') d += (name === 'sp' ? Math.min(0.05, 0.36 * d) : Math.min(0.028, 0.05 * d)); if (a < d - inn) { if (inn < 0.5) out(J, d - inn - a); } else if (a > d + outw) out(J, d + outw - a); }
    // and between its own joints, wherever the inner one bends
    const Y = I.cols[I0].y; for (let m = 1; m < Y.length; m++) for (let j = 0; j < col.length; j++) if (Y[m] < col.y[j] - 0.01 && Y[m] > col.y[j + 1] + 0.01) { const t = (col.y[j] - Y[m]) / (col.y[j] - col.y[j + 1]), a = (j ? e(col[j - 1]) : 0) * (1 - t) + e(col[j]) * t; under(DV, I, Y[m]); const g = DV[0] * w[0] + DV[2] * w[2] - inn - a; if (g > 0 && inn < 0.5) { if (j) { out(col[j - 1], g); out(col[j], g); } else out(col[j], g / Math.max(t, 0.5)); } }
  }
  const FLY = { hb: 0.85, hs: 0.7, hl: 0.35, bw: 0.6, rt: 0.4, rl: 0.25, pe: 0.3, st: 0.42, sm: 0.34, sp: 0.36, su: 0.2 };      // how far each part streams back when she runs
  const FWD = [0, 0, 1], V1 = [0, 0, 0], Y1 = new THREE.Vector3(0, 1, 0), O2 = [0, 0, 0], M1 = [0, 0, 0], Qp = new THREE.Quaternion(), Qn = new THREE.Quaternion(), Qi = new THREE.Quaternion(), C1 = [0, 0, 0], C2 = [0, 0, 0];
  const lerp = (x, X, F) => { if (x <= X[0]) return F[0]; for (let i = 1; i < X.length; i++) if (x <= X[i]) return F[i - 1] + ((F[i] - F[i - 1]) * (x - X[i - 1])) / (X[i] - X[i - 1]); return F[F.length - 1]; };
  // hair never into her back, shoulders or chest (the model's own numbers: up, and how far back or forward she is there)
  const BH = [0.28, 0.36, 0.44, 0.52, 0.58, 0.65], BB = [0.075, 0.07, 0.085, 0.102, 0.1, 0.085];
  function keepOff(J, name, chest, s) {
    const c = s.at.chest.p; C1[0] = J.x[0] - chest.p[0]; C1[1] = J.x[1] - chest.p[1]; C1[2] = J.x[2] - chest.p[2]; rot(C2, chest.i, C1); const x = C2[0] + c.x, y = C2[1] + c.y, z = C2[2] + c.z; let nz = z;
    if (name === 'hb' || name === 'hs') { if (y < 0.64 && y > 0.2 && Math.abs(x) < 0.21) nz = Math.min(z, -Math.min(lerp(y, BH, BB) - 0.0, -J.rest[2])); } else if (y < 0.62 && y > 0.25) nz = Math.max(z, J.rest[2] - 0.026);
    if (nz !== z) { C2[2] = nz - c.z; rot(C1, chest.q, C2); J.x[0] = C1[0] + chest.p[0]; J.x[1] = C1[1] + chest.p[1]; J.x[2] = C1[2] + chest.p[2]; }
  }
  const SKY = [-0.75, -0.46, -0.13, 0.2], SKW = [0.37, 0.315, 0.245, 0.165];
  // the bag never into the skirt
  function bagOff(J, hips, s) {
    const c = s.at.hips.p; C1[0] = J.x[0] - hips.p[0]; C1[1] = J.x[1] - hips.p[1]; C1[2] = J.x[2] - hips.p[2]; Qi.copy(s.up).invert(); rot(C2, Qi, C1); const x = C2[0] + c.x, y = C2[1] + c.y, z = C2[2] + c.z - 0.03;
    const w = lerp(y, SKY, SKW) + 0.035 - s.press, d = w + 0.1, r = Math.hypot(x / w, z / d); if (y < 0.25 && r < 1 && r > 0.01) { C2[0] = x / r - c.x; C2[2] = z / r + 0.03 - c.z; rot(C1, s.up, C2); J.x[0] = C1[0] + hips.p[0]; J.x[1] = C1[1] + hips.p[1]; J.x[2] = C1[2] + hips.p[2]; }
  }
  // ------------------------------------------------------------------ every picture
  function update(p, dt, camera, weapon = 0) {
    if (p.c.id !== WHO || !p.body) return; const s = all.get(p) || make(p); if (!s) return;
    swing(p, s, Math.min(dt, 0.08), weapon);
    const head = s.at.head.b; head.updateWorldMatrix(true, false); head.matrixWorld.decompose(v, q, s3); v.sub(camera.position).negate().applyQuaternion(q.invert());
    const az = (Math.atan2(v.x, v.z) * 180) / Math.PI;
    if (p.mood && p.mood.sides) { const u = p.mood.u, e = u.uEyes.value, m = u.uMouth.value, w = az < 0; u.uFace.value.set(e, m, w && MIRROR[e] || e, w && MIRROR[m] || m); }
    const b = Math.abs(az), wb = sm(100, 158, b), t = sm(0, 28.4, b) * (1 - sm(28.4, 80, b)); s.U.uAz.value = az; s.U.uShape.value.set(az > 0 ? t : 0, az < 0 ? t : 0, sm(28.4, 86, b) * (1 - wb), wb);
    const bag = s.at.bag0a.b; s.bagK = Math.max(0.001, 1 - weapon); bag.scale.setScalar(s.bagK); bag.visible = true;
  }
  // where the bag opens, in the world
  function mouth(p, to) { const s = all.get(p); if (!s) return null; const b = s.at.bag0a.b; b.updateWorldMatrix(true, false); return to.set(0, -0.13, 0).applyMatrix4(b.matrixWorld); }
  const bag = (p) => { const s = all.get(p); return s ? s.at.bag0a.b : null; };
  return { update, mouth, bag, has: (p) => all.has(p), state: (p) => all.get(p) };
}
