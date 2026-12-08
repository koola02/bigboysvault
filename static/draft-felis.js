// Felis (release 135): what makes her more than a model that plays its moves, as the Mourning Reaper's static/draft-reaper.js.
// 1. Her head is drawn from eight sides and has the shape to go with each; two at a time, by the side of her head the camera sees
//    (when one takes over from the next: GPTcode/3d/out/felis/anim/hp.py, as the owner accepted her head). Her model carries them.
// 2. Her tail, ears, hair, skirt, bow and bags move by themselves: what she does moves them, nothing is played. The legs push the
//    skirt, and what hangs on the skirt lies on it. Her tail and ears also show how she feels.
const WHO = 'felis';
const mid = (x, a, b) => Math.min(b, Math.max(a, x)), sm = (a, b, x) => { const t = mid((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
// what swings: from which bone, how hard it comes back, how soon it rests, how the air holds it (at each joint), how much it hangs
// straight down, how far it may go, its breath of wind (size, how quick, how it runs down, round), what neighbours share
const SWING = {
  sk: { par: 'hips', K: 72, D: 7.5, W: 1.5, drag: [0.5, 1], hang: 0.45, far: [0.03, 0.075], wind: [0.014, 1.1, 0.6, 2], near: 0.2, ring: true },
  hb: { par: 'head', K: 92, D: 6.2, W: 1.2, drag: [0.45, 1], hang: 0.6, far: [0.02, 0.052], wind: [0.05, 1.5, 0.8, 2.3], near: 0.14, odd: 0.2, hair: true },
  fr: { par: 'head', K: 165, D: 8.5, W: 0.9, hang: 0.45, far: [0.014], wind: [0.028, 1.9, 0, 1.6], near: 0.12, hair: true },
  bl: { par: 'spine', K: 130, D: 7, W: 0.6, hang: 0.2, far: [0.022], wind: [0.04, 1.8, 0, 2.4], near: 0, odd: 0.2 },
  bt: { par: 'spine', K: 46, D: 4.2, W: 0.9, drag: [0.5, 1], hang: 0.7, far: [0.06, 0.11], wind: [0.06, 2, 0.9, 1.7], near: 0, odd: 0.25 },
  bg: { par: 'hips', K: 60, D: 4.6, W: 0.3, hang: 0.9, far: [0.05], wind: [0.008, 1, 0, 1.3], near: 0 },
  tl: { par: 'hips', K: 80, D: 7.5, W: 0.8, drag: [0.1, 0.25, 0.4, 0.6, 0.8, 0.9, 1], hang: 0.35, far: [0.02, 0.05, 0.09, 0.13, 0.18, 0.23, 0.28], wind: [0, 1, 0, 0], near: 0 } };
const LEGS = [['thigh', 'shin', 0.106, 0.08]], ON = { bt: 'sk', bg: 'sk' };
// her face in each drawing (front, turned, three-quarter, side): where in the picture of the head, where in the picture of the feelings
// (six across, six down), and where the mouth is. MIRROR: those that look otherwise from her other side
export const FELIS_FACES = [{ at: [0.003906, 0.039062, 0.28125, 0.158203], to: [0, 0, 0.098765, 0.083333], mouth: [0.633745, 0.503472, 0.217014] },
  { at: [0.303711, 0.039062, 0.240234, 0.158203], to: [0, 0.5, 0.084362, 0.083333], mouth: [0.633745, 0.589431, 0.211382] },
  { at: [0.566406, 0.039062, 0.193359, 0.158203], to: [0.592593, 0, 0.067901, 0.083333], mouth: [0.633745, 0.707071, 0.181818] },
  { at: [0.791016, 0.039062, 0.142578, 0.158203], to: [0.506173, 0.5, 0.050069, 0.083333], mouth: [0.633745, 0.808219, 0.205479] }];
const MIRROR = { 23: 30, 5: 31, 10: 32, 17: 33, 20: 34, 21: 35 };
// when one side takes over from the next (degrees round her): front, turned, three-quarter, side, behind and to the side, behind
const W = (...a) => a.map((x) => [x, x + 1.5]), SH = [[19.5, 26.5], [48, 54], [65, 73], [97, 109], [146, 160]], TX = W(22.5, 50.5, 68.5, 101, 152);
const EAR = [[19.5, 26.5], [48, 54], [65, 73], [109, 111.5], [126, 158]];
const NEAR_EAR = { sh: EAR, tx: [...W(22.5, 50.5, 68.5), [109, 109.5], [109.5, 111]] }, FAR_EAR = { tx: W(22.5, 50.5, 68.5, 94, 95) };
const PARTS = [{}, { tx: W(22.5, 50.5, 68.5, 171, 172) }, { tx: W(22.5, 50.5, 68.5, 106, 152) }, { tx: [[8, 11], [32, 35], [61, 64], [93, 97], [121, 122.5]] }, null, null, { tx: W(22.5, 50.5, 68.5, 134, 135) }, {}, {}, {}, {}];
NEAR_EAR.tx = W(22.5, 50.5, 68.5).concat([[109, 110.5], [109.5, 111]]);
// how her tail and ears show a feeling. Tail: how high (radians), how wide it sways, how quick. Ears: forward (-) or back (+), outward, quiver
const CALM = { up: 0.05, sway: 0.34, quick: 1.5, ear: 0, out: 0, q: 0 }, GLAD = { up: 0.55, sway: 0.5, quick: 2.7, ear: -0.08, out: -0.04, q: 0 }, LOW = { up: -0.12, sway: 0.12, quick: 0.9, ear: 0.3, out: 0.42, q: 0 }, CROSS = { up: 0.2, sway: 0.75, quick: 5.4, ear: 0.45, out: 0.28, q: 0 }, FRIGHT = { up: 0.8, sway: 0.1, quick: 13, ear: 0.4, out: 0.35, q: 0.03 }, START = { up: 0.95, sway: 0.12, quick: 2, ear: -0.14, out: -0.1, q: 0 };
const FEEL = { smile: { ...CALM, up: 0.25, sway: 0.42, quick: 2 }, happy: GLAD, laugh: { ...GLAD, quick: 3.6 }, joytears: GLAD, proud: { ...GLAD, sway: 0.3, quick: 1.8 }, wink: GLAD, sad: LOW, crying: LOW, worried: { ...LOW, sway: 0.2, quick: 1.6, out: 0.25 }, scared: FRIGHT, hurt: { ...LOW, quick: 2, ear: 0.4 }, lonely: LOW, annoyed: { ...CROSS, quick: 4, sway: 0.55, ear: 0.3 }, angry: CROSS, furious: { ...CROSS, quick: 7, q: 0.015 }, determined: { ...CALM, up: 0.3, sway: 0.25, quick: 2.4, ear: -0.1, out: -0.05 }, disgusted: { ...CROSS, quick: 2.6, sway: 0.4 }, jealous: { ...CROSS, quick: 3, sway: 0.45, ear: 0.3 }, surprised: START, shocked: { ...START, q: 0.02 }, embarrassed: { ...LOW, sway: 0.3, quick: 2.4, up: 0.1 }, thinking: { ...CALM, sway: 0.5, quick: 1.2, out: 0.12 }, sleepy: { ...LOW, sway: 0.15, quick: 0.7, out: 0.3, ear: 0.15 } };

// her arms and fingers while she works her cat's strings (3d/out/felis/anim/power.py)
const PUP = {"puppet":{"clav_L":[0.0,0.0,0.0035,1.0],"shalf_L":[-0.1304,-0.1016,0.0167,0.9861],"uarm_L":[-0.2571,-0.2004,0.0329,0.9448],"farm_L":[-0.4691,-0.3754,-0.1178,0.7907],"hand_L":[0.3568,-0.0929,0.138,0.9192],"ehalf_L":[-0.1669,-0.1336,-0.0419,0.976],"ehalg_L":[0.1669,0.1336,0.0419,0.976],"clav_R":[0.0,0.0,-0.0035,1.0],"shalf_R":[-0.1304,0.1016,-0.0167,0.9861],"uarm_R":[-0.2571,0.2004,-0.0329,0.9448],"farm_R":[-0.4691,0.3754,0.1178,0.7907],"hand_R":[0.3568,0.0929,-0.138,0.9192],"ehalf_R":[-0.1669,0.1336,0.0419,0.976],"ehalg_R":[0.1669,-0.1336,-0.0419,0.976]},"pupA":{"fi1_L":[-0.0501,-0.0608,-0.0883,0.993],"fi2_L":[0.0409,0.0006,-0.133,0.9903],"fi3_L":[0.0205,0.0003,-0.0667,0.9976],"fm1_L":[0.0079,-0.011,-0.1069,0.9942],"fm2_L":[0.0441,0.0106,-0.1676,0.9848],"fm3_L":[0.0221,0.0053,-0.0841,0.9962],"fr1_L":[0.0564,0.0438,-0.1078,0.9916],"fr2_L":[0.0406,0.0224,-0.1851,0.9816],"fr3_L":[0.0186,0.0103,-0.0845,0.9962],"fp1_L":[0.1035,0.0994,-0.0708,0.9871],"fp2_L":[0.0259,0.0283,-0.1517,0.9877],"fp3_L":[0.0115,0.0126,-0.0676,0.9976],"fi1_R":[-0.0501,0.0608,0.0883,0.993],"fi2_R":[0.0409,-0.0006,0.133,0.9903],"fi3_R":[0.0205,-0.0003,0.0667,0.9976],"fm1_R":[0.0079,0.011,0.1069,0.9942],"fm2_R":[0.0441,-0.0106,0.1676,0.9848],"fm3_R":[0.0221,-0.0053,0.0841,0.9962],"fr1_R":[0.0564,-0.0438,0.1078,0.9916],"fr2_R":[0.0406,-0.0224,0.1851,0.9816],"fr3_R":[0.0186,-0.0103,0.0845,0.9962],"fp1_R":[0.1035,-0.0994,0.0708,0.9871],"fp2_R":[0.0259,-0.0283,0.1517,0.9877],"fp3_R":[0.0115,-0.0126,0.0676,0.9976],"ft1_L":[-0.1081,-0.081,-0.0336,0.9903],"ft2_L":[0.0,0.0,-0.0,1.0],"ft1_R":[-0.1081,0.081,0.0336,0.9903],"ft2_R":[0.0,0.0,-0.0,1.0]},"pupB":{"fi1_L":[0.0299,-0.0749,-0.2956,0.9519],"fi2_L":[0.1004,0.0015,-0.3269,0.9397],"fi3_L":[0.0459,0.0007,-0.1495,0.9877],"fm1_L":[0.0638,-0.0022,-0.3034,0.9507],"fm2_L":[0.091,0.0219,-0.3459,0.9336],"fm3_L":[0.0397,0.0096,-0.151,0.9877],"fr1_L":[0.0929,0.0737,-0.306,0.9446],"fr2_L":[0.0763,0.0422,-0.3476,0.9336],"fr3_L":[0.0333,0.0184,-0.1517,0.9877],"fp1_L":[0.1178,0.1528,-0.2677,0.944],"fp2_L":[0.0538,0.0589,-0.3156,0.9455],"fp3_L":[0.023,0.0252,-0.1349,0.9903],"fi1_R":[0.0299,0.0749,0.2956,0.9519],"fi2_R":[0.1004,-0.0015,0.3269,0.9397],"fi3_R":[0.0459,-0.0007,0.1495,0.9877],"fm1_R":[0.0638,0.0022,0.3034,0.9507],"fm2_R":[0.091,-0.0219,0.3459,0.9336],"fm3_R":[0.0397,-0.0096,0.151,0.9877],"fr1_R":[0.0929,-0.0737,0.306,0.9446],"fr2_R":[0.0763,-0.0422,0.3476,0.9336],"fr3_R":[0.0333,-0.0184,0.1517,0.9877],"fp1_R":[0.1178,-0.1528,0.2677,0.944],"fp2_R":[0.0538,-0.0589,0.3156,0.9455],"fp3_R":[0.023,-0.0252,0.1349,0.9903],"ft1_L":[-0.1081,-0.081,-0.0336,0.9903],"ft2_L":[0.0,0.0,-0.0,1.0],"ft1_R":[-0.1081,0.081,0.0336,0.9903],"ft2_R":[0.0,0.0,-0.0,1.0]}};
export function createFelis({ THREE }) {
  const all = new WeakMap(), v = new THREE.Vector3(), q = new THREE.Quaternion(), q2 = new THREE.Quaternion(), s3 = new THREE.Vector3(), eu = new THREE.Euler();
  // ------------------------------------------------------------------ the look
  const V4 = (a) => `vec${a.length}(${a.map((x) => x.toFixed(6)).join(',')})`;
  function look(p, s) {
    const F = p.mood && p.mood.sides ? p.mood : null, three = (n) => Array.from({ length: n }, () => new THREE.Vector3());
    const U = { uShp: { value: three(11) }, uTx: { value: three(11) }, uDs: { value: s.ds }, uBack: { value: 0.01 } };
    p.body.traverse((o) => {
      if (o.isSkinnedMesh && !o.geometry.attributes._d0) {           // thighs: drawn as if a little further away, so that a lifted knee never shows through her skirt
        const m = o.material.clone(), id = ['thigh_L', 'thigh_R'].map((n) => o.skeleton.bones.findIndex((b) => b.name === n));
        m.onBeforeCompile = (x) => { x.uniforms.uBack = U.uBack; x.vertexShader = x.vertexShader.replace('#include <common>', `#include <common>
uniform float uBack;`).replace('#include <project_vertex>', `#include <project_vertex>
          { float th = 0.0; for (int i = 0; i < 4; i++) { float n = skinIndex[i]; if (abs(n - ${id[0]}.0) < 0.5 || abs(n - ${id[1]}.0) < 0.5) th += skinWeight[i]; } th *= smoothstep(-0.3, -0.16, position.y);
            vec4 q = projectionMatrix * vec4(mvPosition.xyz * (1.0 + uBack * 5.0 * th / length(mvPosition.xyz)), 1.0); gl_Position.z = q.z / q.w * gl_Position.w; }`); };
        m.customProgramCacheKey = () => 'felis-thigh'; o.material = m; o.frustumCulled = false; return;
      }
      if (!o.isMesh || !o.geometry.attributes._d0) return;
      const drawn = !!o.geometry.attributes._ua, m = o.material.clone();
      m.onBeforeCompile = (x) => {
        Object.assign(x.uniforms, U);
        x.vertexShader = x.vertexShader.replace('#include <common>', `#include <common>
          attribute vec4 _d0, _d1, _d2, _d3, _d4, _d5, _d6, _d7; uniform vec3 uShp[11]; uniform float uDs, uBack; float gone = 0.0;
          vec3 dOf(int i) { return i == 0 ? vec3(0.0) : i == 1 ? _d0.xyz : i == 2 ? _d1.xyz : i == 3 ? _d2.xyz : i == 4 ? _d3.xyz : i == 5 ? _d4.xyz : i == 6 ? _d5.xyz : i == 7 ? _d6.xyz : _d7.xyz; }
          ${drawn ? `attribute vec4 _ua, _ub, _uc; uniform vec3 uTx[11]; varying vec2 vA, vB; varying vec4 vDraw;
          vec2 uOf(int i) { return i == 0 ? uv : i == 1 ? _ua.xy : i == 2 ? _ua.zw : i == 3 ? _ub.xy : i == 4 ? _ub.zw : i == 5 ? _uc.xy : i == 6 ? _uc.zw : vec2(_d1.w, _d2.w); }
          float viewOf(int i) { return i == 0 ? 0.0 : i < 3 ? 1.0 : i < 5 ? 2.0 : i == 5 ? 3.0 : -1.0; }` : ''}`)
          .replace('#include <begin_vertex>', `#include <begin_vertex>
          { int g = int(_d0.w * 32767.0 / 2048.0 + 0.5); vec3 c = uShp[g]; gone = c.z < -0.5 ? 1.0 : 0.0; transformed += mix(dOf(int(c.x + 0.5)), dOf(int(c.y + 0.5)), max(c.z, 0.0)) * uDs;
          ${drawn ? 'vec3 t = uTx[g]; int a = int(t.x + 0.5), b = int(t.y + 0.5); vA = uOf(a); vB = uOf(b); vDraw = vec4(t.z, g == 1 ? viewOf(a) : -1.0, g == 1 ? viewOf(b) : -1.0, 0.0);' : ''} }`)
          .replace('#include <project_vertex>', `#include <project_vertex>
          ${drawn ? '' : 'gl_Position = projectionMatrix * vec4(mvPosition.xyz * (1.0 + uBack / length(mvPosition.xyz)), 1.0);'}
          if (gone > 0.5) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);`);
        if (!drawn || !m.map) return;
        if (F) Object.assign(x.uniforms, F.u);
        // the two drawings, and over the face in each the feeling for this moment: the eyes, and the mouth, each for itself
        x.fragmentShader = x.fragmentShader.replace('#include <map_pars_fragment>', `#include <map_pars_fragment>
          varying vec2 vA, vB; varying vec4 vDraw;
          ${F ? `uniform sampler2D uMoods; uniform vec4 uFace;
          const vec4 AT[4] = vec4[4](${F.sides.map((d) => V4(d.at)).join(',')}), TO[4] = vec4[4](${F.sides.map((d) => V4(d.to)).join(',')}); const vec3 MO[4] = vec3[4](${F.sides.map((d) => V4(d.mouth)).join(',')});` : ''}
          vec4 drawn(vec2 at, float view) { vec2 gx = dFdx(at), gy = dFdy(at); vec4 c = textureGrad(map, at, gx, gy);
            ${F ? `int i = int(view + 0.5); if (view > -0.5) { vec2 e = (at - AT[i].xy) / AT[i].zw, fc = i == 0 ? uFace.xy : uFace.zw;
              if (e.x > 0.003 && e.x < 0.997 && e.y > 0.003 && e.y < 0.997) { float k = e.y > MO[i].x && abs(e.x - MO[i].y) < MO[i].z ? fc.y : fc.x;
                if (k > 0.5) { vec4 f = textureGrad(uMoods, TO[i].xy + (vec2(mod(k, 6.0), floor(k / 6.0 + 0.001)) + e) * TO[i].zw, gx / AT[i].zw * TO[i].zw, gy / AT[i].zw * TO[i].zw);
                  vec3 l = mix(f.rgb / 12.92, pow((f.rgb + 0.055) / 1.055, vec3(2.4)), step(0.04045, f.rgb)); c.rgb = mix(c.rgb, l, f.a); } } }` : ''}
            return c; }`)
          .replace('#include <map_fragment>', 'diffuseColor.rgb *= (vDraw.x < 0.004 ? drawn(vA, vDraw.y) : vDraw.x > 0.996 ? drawn(vB, vDraw.z) : mix(drawn(vA, vDraw.y), drawn(vB, vDraw.z), vDraw.x)).rgb;');
      };
      m.customProgramCacheKey = () => `felis${drawn ? (F ? 'f' : 'd') : 'i'}`; o.material = m; o.frustumCulled = false;
    });
    s.U = U;
  }
  // which two of the sides, and how much of the second: front 0, turned R 1 L 2, three-quarter R 3 L 4, side 5, behind 6, and to the
  // side 7 8 (a drawing: 7)
  function pick(o, win, az, tex) {
    const b = Math.abs(az), R = az > 0, id = [0, R ? 1 : 2, R ? 3 : 4, 5, tex ? 7 : R ? 7 : 8, 6]; let i = 0; while (i < 5 && b >= win[i][1]) i++;
    if (i < 5 && b > win[i][0]) return o.set(id[i], id[i + 1], sm(win[i][0], win[i][1], b)); return o.set(id[i], id[i], 0);
  }
  function turn(p, s, camera) {
    const head = s.at.head.b; head.updateWorldMatrix(true, false); head.matrixWorld.decompose(v, q, s3); const k = s3.y; v.sub(camera.position).negate().applyQuaternion(q.invert());
    const az = (Math.atan2(v.x, v.z) * 180) / Math.PI, b = Math.abs(az); s.az = az; s.U.uBack.value = 0.01 * k;
    for (let g = 0; g < 11; g++) {
      const H = PARTS[g] || ((g === 4) === az < 0 ? FAR_EAR : NEAR_EAR); pick(s.U.uShp.value[g], H.sh || SH, az, false); pick(s.U.uTx.value[g], H.tx || TX, az, true);
      if (g > 6 && (g % 2 === 1) === az < 0 && b > (g < 9 ? 92 : 103) && b < 112) s.U.uShp.value[g].z = -1;
    }
    if (p.mood && p.mood.sides) { const u = p.mood.u, e = u.uEyes.value, m = u.uMouth.value, w = az > 0; u.uFace.value.set(e, m, (w && MIRROR[e]) || e, (w && MIRROR[m]) || m); }
  }
  function make(p) {
    let sk = null, tips = null, ds = 0.25; p.body.traverse((o) => { if (o.isSkinnedMesh && !sk) sk = o.skeleton; if (o.userData && o.userData.tips) { tips = o.userData.tips; ds = o.userData.ds; } });
    if (!sk || !tips) return null;
    const at = {}; sk.bones.forEach((b, i) => { at[b.name] = { b, p: new THREE.Vector3().setFromMatrixPosition(sk.boneInverses[i].clone().invert()) }; });
    const s = { at, ds, layers: {}, fresh: true, t: Math.random() * 50, wild: 0, yaw: null, vel: [0, 0, 0], was: null, body: {}, feel: { ...CALM }, sway: Math.random() * 6, ears: [0, 1].map(() => ({ a: [0, 0], v: [0, 0], at: [0, 0], tw: 0, next: 1 + Math.random() * 4 })) };
    for (const [n, C] of Object.entries(SWING)) {
      const L = { n, C, par: at[C.par], cols: [] };
      for (let k = 0; at[`${n}${k}a`]; k++) {
        const c = []; for (const l of 'abcdefg') { const b = at[`${n}${k}${l}`]; if (!b) break; c.push(b); }
        L.cols.push(c.map((b, j) => { const tip = j + 1 < c.length ? c[j + 1].p.toArray() : tips[`${n}${k}${'abcdefg'[j]}`], d = [tip[0] - b.p.x, tip[1] - b.p.y, tip[2] - b.p.z]; return { b: b.b, head: [b.p.x, b.p.y, b.p.z], d, L: Math.hypot(...d), x: [0, 0, 0], v: [0, 0, 0], g: [0, 0, 0], o: [0, 0, 0], s: [0, 0, 0], rest: tip }; }));
      }
      const rnd = (a) => { const z = Math.sin(a * 78.233 + n.length * 3.7 + n.charCodeAt(0)) * 43758.5453; return z - Math.floor(z); };
      L.cols.forEach((c, i) => {
        const e = c[c.length - 1].rest, oz = C.hair ? -0.03 : 0.02, r = Math.hypot(e[0], e[2] - oz) || 1; c.out = n === 'tl' || n === 'bt' || n === 'bl' ? [0, 0, -1] : n === 'bg' ? [0, 0, 1] : [e[0] / r, 0, (e[2] - oz) / r]; c.ang = Math.atan2(e[0], e[2] - oz); c.w = [0, 0, 0]; c.h = [0, 0, 0]; c.side = C.hair ? [1, 0, 0] : [c.out[2], 0, -c.out[0]];
        const u = C.odd || 0; c.kk = 1 + u * 0.4 * (2 * rnd(i + 1) - 1); c.dd = 1 + u * (2 * rnd(i + 31) - 1); c.qq = 1 + u * 0.7 * (2 * rnd(i + 57) - 1); c.ph = u ? 6.283 * rnd(i + 91) : 0; c.y = [c[0].head[1], ...c.map((J) => J.rest[1])];
      });
      s.layers[n] = L;
    }
    look(p, s); all.set(p, s); return s;
  }
  // ------------------------------------------------------------------ small sums on triples
  const rot = (o, Q, a) => { const x = a[0], y = a[1], z = a[2], qx = Q.x, qy = Q.y, qz = Q.z, qw = Q.w, tx = 2 * (qy * z - qz * y), ty = 2 * (qz * x - qx * z), tz = 2 * (qx * y - qy * x); o[0] = x + qw * tx + qy * tz - qz * ty; o[1] = y + qw * ty + qz * tx - qx * tz; o[2] = z + qw * tz + qx * ty - qy * tx; return o; };
  const A = [0, 0, 0], B = [0, 0, 0], N = [0, 0, 0], H = [0, 0, 0], T = [0, 0, 0], M = [0, 0, 0], O2 = [0, 0.25, 0], E = [0, 0, 0], FWD = [0, 0, 1], Qp = new THREE.Quaternion(), Qn = new THREE.Quaternion(), Qi = new THREE.Quaternion();
  // a place pushed out of a leg, the way that is out for it
  function push(x, l, o) {
    const c0 = ((x[0] - l.a[0]) * l.d[0] + (x[1] - l.a[1]) * l.d[1] + (x[2] - l.a[2]) * l.d[2]) / l.L; if (c0 < -0.1 || c0 > 1.04) return false;
    const c = mid(c0, 0, 1), r = l.ra + (l.rb - l.ra) * c, vx = x[0] - l.a[0] - l.d[0] * c * l.L, vy = x[1] - l.a[1] - l.d[1] * c * l.L, vz = x[2] - l.a[2] - l.d[2] * c * l.L;
    let ox = o[0], oy = 0.25 + o[1], oz = o[2]; const k = ox * l.d[0] + oy * l.d[1] + oz * l.d[2]; ox -= k * l.d[0]; oy -= k * l.d[1]; oz -= k * l.d[2]; const n = Math.hypot(ox, oy, oz); if (n < 0.15) return false; ox /= n; oy /= n; oz /= n;
    const w = vx * ox + vy * oy + vz * oz; if (w > r || w < -0.9 * r - 0.14) return false; const e = vx * l.d[0] + vy * l.d[1] + vz * l.d[2], lat = vx * vx + vy * vy + vz * vz - w * w - e * e; if (lat >= r * r) return false;
    const g = Math.sqrt(r * r - Math.max(0, lat)) - w; if (g <= 0) return false; N[0] = ox * g; N[1] = oy * g; N[2] = oz * g; return true;
  }
  const turnTo = (Q, a, b) => {           // the smallest turn that takes a to b, after Q
    const la = Math.hypot(a[0], a[1], a[2]), lb = Math.hypot(b[0], b[1], b[2]), d = (a[0] * b[0] + a[1] * b[1] + a[2] * b[2]) / (la * lb || 1); if (d < -0.9995) return Q;
    q2.set((a[1] * b[2] - a[2] * b[1]) / (la * lb), (a[2] * b[0] - a[0] * b[2]) / (la * lb), (a[0] * b[1] - a[1] * b[0]) / (la * lb), 1 + d).normalize(); return Q.premultiply(q2);
  };
  // (release 141, the owner: "the legs are not coming out of the skirt") folded up deep, her thighs take the front and the sides of the skirt
  // with them, so that it lies on them and they come out of it at its edge
  const qa = new THREE.Quaternion(), qb = new THREE.Quaternion(), qi = new THREE.Quaternion(), hang = new THREE.Quaternion(), va = new THREE.Vector3(), vb = new THREE.Vector3();
  function drape(p, s, hips, legs) {
    const Q = [qa, qb]; let fold = 0; ['_L', '_R'].forEach((sd, i) => { va.copy(s.at['shin' + sd].p).sub(s.at['thigh' + sd].p).normalize(); rot(A, hips.i, legs[i].d); vb.set(A[0], A[1], A[2]).normalize(); Q[i].setFromUnitVectors(va, vb); fold += Math.max(0, Math.acos(mid(va.dot(vb), -1, 1))) / 2; });
    s.squat = sm(1.1, 1.5, fold); if (s.squat <= 0) return; p.body.getWorldQuaternion(hang).premultiply(hips.i).slerp(qi.identity(), 0.45);           // behind, it hangs down over her
    for (const col of s.layers.sk.cols) { col.f = sm(-0.75, 0.35, col.out[2]); (col.Q || (col.Q = new THREE.Quaternion())).copy(qb).slerp(qa, sm(-0.45, 0.45, col.out[0])); col.Q.slerp(qi.copy(hang), 1 - col.f * 0.94); }
  }
  // ------------------------------------------------------------------ one moment
  function swing(p, s, dt) {
    const k = p.body.getWorldScale(s3).y || 1, pose = (n) => { const t = s.body[n] || (s.body[n] = { q: new THREE.Quaternion(), p: [0, 0, 0], i: new THREE.Quaternion() }); const b = s.at[n].b; b.updateWorldMatrix(true, false); b.matrixWorld.decompose(v, t.q, s3); t.p[0] = v.x / k; t.p[1] = v.y / k; t.p[2] = v.z / k; t.i.copy(t.q).invert(); return t; };
    const hips = pose('hips'); pose('spine'); pose('head'); s.hands = s.hands || [[0, 0, 0], [0, 0, 0]]; ['_L', '_R'].forEach((sd, i) => { const w = pose('hand' + sd).p, f = pose('fm1' + sd).p; for (let k = 0; k < 3; k++) s.hands[i][k] = w[k] * 0.3 + f[k] * 0.7; });
    const legs = s.legs || (s.legs = []); let li = 0;
    for (const sd of ['_L', '_R']) for (const [a, b, ra, rb] of LEGS) { const l = legs[li] || (legs[li] = { a: [0, 0, 0], d: [0, 0, 0] }); li++; const f = pose(a + sd).p, t = pose(b + sd).p; for (let i = 0; i < 3; i++) { l.a[i] = f[i]; l.d[i] = t[i] - f[i]; } l.L = Math.hypot(l.d[0], l.d[1], l.d[2]); for (let i = 0; i < 3; i++) l.d[i] /= l.L; l.ra = ra * (1 + 0.3 * (p.swell || 0)); l.rb = rb * (1 + 0.3 * (p.swell || 0)); }
    drape(p, s, hips, legs);
    p.body.getWorldQuaternion(q); const up = s.up || (s.up = new THREE.Quaternion()); up.copy(q);             // upright, the way she faces
    const root = [hips.p[0], hips.p[1], hips.p[2]]; if (s.was && Math.hypot(root[0] - s.was[0], root[1] - s.was[1], root[2] - s.was[2]) > 1.2) s.fresh = true;
    const fresh = s.fresh || !s.was; if (fresh) s.was = root.slice();
    const e = 1 - Math.exp(-dt * 12); if (dt > 0) for (let i = 0; i < 3; i++) s.vel[i] += ((root[i] - s.was[i]) / Math.max(dt, 1e-3) - s.vel[i]) * e; s.was = root;
    // she turns quickly: what hangs on her goes round with her, the hair and tail less, and the skirt flies out
    rot(A, up, FWD); const yaw = Math.atan2(A[0], A[2]), dy = fresh || s.yaw === null ? 0 : Math.atan2(Math.sin(yaw - s.yaw), Math.cos(yaw - s.yaw)); s.yaw = yaw; if (dt > 0) s.spin = (s.spin || 0) + (mid(Math.abs(dy) / dt / 11, 0, 1) - (s.spin || 0)) * (1 - Math.exp(-dt * (Math.abs(dy) / dt > 3 ? 16 : 5)));
    if (Math.abs(dy) > 0.0005) for (const name in s.layers) { const a = dy * (name === 'tl' || s.layers[name].C.hair ? 0.6 : 0.9), co = Math.cos(a), si = Math.sin(a); for (const col of s.layers[name].cols) for (const J of col) { const x = J.x[0] - hips.p[0], z = J.x[2] - hips.p[2], a0 = J.v[0], a2 = J.v[2]; J.x[0] = hips.p[0] + x * co + z * si; J.x[2] = hips.p[2] - x * si + z * co; J.v[0] = a0 * co + a2 * si; J.v[2] = a2 * co - a0 * si; } }
    const spin = s.spin || 0, rush = mid(-s.vel[1], 0, 4), fast = mid(Math.hypot(s.vel[0], s.vel[2]) / 2.6, 0, 1); s.t += dt;
    const hit = p.hit && p.hit.mv === 'attack_power' ? p.hit.t : -1, wild = hit >= 0 ? sm(0.15, 0.6, hit) * (1 - sm(1.35, 1.95, hit)) : 0; s.wild += (wild - s.wild) * (1 - Math.exp(-dt * 9)); const wl = s.wild;
    // how she feels, in her tail and her ears
    const f = s.feel, want = wl > 0.3 ? { ...START, sway: 0.5, quick: 5 } : (p.mood && FEEL[p.mood.to]) || CALM, ek = 1 - Math.exp(-dt * 5); for (const n in f) f[n] += (want[n] - f[n]) * ek; s.sway += dt * f.quick * (1 + 0.5 * fast);
    if (dt <= 0 && !fresh) return;
    const n = fresh ? 40 : Math.max(1, Math.min(4, Math.ceil(dt / 0.0125))), h = fresh ? 1 / 60 : dt / n;
    for (let st = 0; st < n; st++) {
      for (const name in s.layers) {
        const L = s.layers[name], C = L.C, par = s.body[C.par], pr = L.par.p, tail = name === 'tl', [wa, wq, wd, wr] = C.wind, cn = L.cols.length;
        for (let c = 0; c < cn; c++) {
          const col = L.cols[c]; A[0] = col[0].head[0] - pr.x; A[1] = col[0].head[1] - pr.y; A[2] = col[0].head[2] - pr.z; rot(H, par.q, A); H[0] += par.p[0]; H[1] += par.p[1]; H[2] += par.p[2]; col.h[0] = H[0]; col.h[1] = H[1]; col.h[2] = H[2]; rot(col.w, up, col.out); rot(N, up, col.side); if (name === 'sk' && s.squat > 0) { rot(B, par.q, rot(A, col.Q, col.out)); for (let i = 0; i < 3; i++) col.w[i] += (B[i] - col.w[i]) * s.squat * col.f; }
          for (let j = 0; j < col.length; j++) {
            const J = col[j]; let d = J.d;
            if (tail) {           // alive: raised as she feels, a slow wave running down it to a curling tip
              const u = j / 6, a = f.sway * (1 + 0.5 * fast) * (0.15 + 0.95 * u) * Math.sin(s.sway - u * 2.1), b = (f.up + 0.5 * fast) * sm(0, 0.35, u) * (1 - 0.35 * u) + 0.22 * u * u * Math.sin(s.sway * 0.63 + 1 - u * 1.6), ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b), y = d[1] * cb - d[2] * sb, z = d[1] * sb + d[2] * cb; E[0] = d[0] * ca + z * sa; E[1] = y; E[2] = z * ca - d[0] * sa; d = E;
            }
            rot(A, par.q, d); rot(B, up, d); T[0] = A[0] + (B[0] - A[0]) * C.hang; T[1] = A[1] + (B[1] - A[1]) * C.hang; T[2] = A[2] + (B[2] - A[2]) * C.hang;
            if (name === 'sk' && s.squat > 0) { rot(B, par.q, rot(A, col.Q, d)); for (let i = 0; i < 3; i++) T[i] += (B[i] - T[i]) * s.squat; }
            const ph = s.t * wq * col.qq * 2.2 + c * wr + col.ph - j * wd, g = wa * (0.5 + 0.5 * j) * (Math.sin(ph) + 0.45 * Math.sin(ph * 1.73 + c)) * J.L, g2 = wa * 0.6 * (0.5 + 0.5 * j) * Math.sin(ph * 0.83 + 1.3 + c * 0.7) * J.L;
            T[0] += N[0] * g + col.w[0] * g2; T[1] += N[1] * g; T[2] += N[2] * g + col.w[2] * g2;
            if (wl > 0.01 && !tail) { const y = wl * J.L * (C.hair ? 0.34 : name === 'sk' ? 0.16 : 0.4) * (1 + 0.45 * Math.sin(s.t * 9 + c * 1.9 - j)); T[0] += col.w[0] * y; T[1] += (C.hair ? 0.5 : name === 'sk' ? 0 : 0.5) * y; T[2] += col.w[2] * y; }
            if (spin > 0.01 && name === 'sk') { const y = spin * 0.16 * J.L; T[0] += col.w[0] * y; T[2] += col.w[2] * y; }
            if (rush > 0 && (name === 'sk' || name === 'bt')) { const y = rush * 0.045 * J.L * (1 + j); T[0] += col.w[0] * y; T[2] += col.w[2] * y; }
            const tl = J.L / Math.hypot(T[0], T[1], T[2]); J.g[0] = H[0] + T[0] * tl; J.g[1] = H[1] + T[1] * tl; J.g[2] = H[2] + T[2] * tl;
            if (fresh && st === 0) { J.x[0] = J.g[0]; J.x[1] = J.g[1]; J.x[2] = J.g[2]; J.v[0] = J.v[1] = J.v[2] = 0; }
            J.o[0] = J.x[0]; J.o[1] = J.x[1]; J.o[2] = J.x[2];
            const kk = C.K * col.kk / (name === 'sk' || tail ? 1 + 0.25 * j : 1), D = C.D * col.dd, dn = 1 / (1 + h * (D + C.W * (C.drag ? C.drag[j] : 1)) + kk * h * h);
            for (let i = 0; i < 3; i++) { J.v[i] = (J.v[i] + h * (kk * (J.g[i] - J.x[i]) + D * (i === 1 ? 0.5 * s.vel[1] : s.vel[i]))) * dn; J.x[i] += J.v[i] * h; }
            H[0] = J.g[0]; H[1] = J.g[1]; H[2] = J.g[2];
          }
        }
        if (C.near && cn > 2) for (let j = 0; j < L.cols[0].length; j++) {           // neighbours share what moves them
          for (let c = 0; c < cn; c++) { const J = L.cols[c][j], a = C.ring ? L.cols[(c + cn - 1) % cn][j] : L.cols[Math.max(0, c - 1)][j], b = C.ring ? L.cols[(c + 1) % cn][j] : L.cols[Math.min(cn - 1, c + 1)][j]; for (let i = 0; i < 3; i++) J.s[i] = (a.x[i] - a.g[i] + b.x[i] - b.g[i]) / 2 - (J.x[i] - J.g[i]); }
          for (let c = 0; c < cn; c++) { const J = L.cols[c][j]; for (let i = 0; i < 3; i++) J.x[i] += J.s[i] * C.near; }
        }
        if (name === 'sk') for (const col of L.cols) for (let j = 0; j < 2; j++) {           // it never flies up: so far, and no further (but for a leg inside)
          const J = col[j], lim = C.far[j], d = Math.hypot(J.x[0] - J.g[0], J.x[1] - J.g[1], J.x[2] - J.g[2]), m = d > lim ? lim / d : 1; for (let i = 0; i < 3; i++) J.x[i] = J.g[i] + (J.x[i] - J.g[i]) * m; J.x[1] = Math.min(J.x[1], J.g[1] + lim * 0.35);
        }
        if (name === 'sk') for (let it = 0; it < 2; it++) for (let c = 0; c < cn; c++) {           // the legs
          const col = L.cols[c], nx = L.cols[(c + 1) % cn];
          for (let j = 0; j < 2; j++) {
            const J = col[j], Jn = nx[j], U = j ? col[0].x : col.h; O2[0] = col.w[0] + nx.w[0]; O2[1] = col.w[1] + nx.w[1]; O2[2] = col.w[2] + nx.w[2];
            for (const g of legs) {
              if (push(J.x, g, col.w)) for (let i = 0; i < 3; i++) J.x[i] += N[i];
              if (j) { for (let i = 0; i < 3; i++) M[i] = (U[i] + J.x[i]) / 2; if (push(M, g, col.w)) for (let i = 0; i < 3; i++) { J.x[i] += N[i]; U[i] += 0.5 * N[i]; } }
              for (let i = 0; i < 3; i++) M[i] = (J.x[i] + Jn.x[i]) / 2; if (push(M, g, O2)) for (let i = 0; i < 3; i++) { J.x[i] += N[i]; Jn.x[i] += N[i]; }
            }
          }
        }
        if (name === 'sk') for (const hd of s.hands) for (const col of L.cols) for (const J of col) {           // a hand at her side rests on the skirt: it gives
          const dx = J.x[0] - hd[0], dy = J.x[1] - hd[1], dz = J.x[2] - hd[2], d = Math.hypot(dx, dy * 0.6, dz); if (d < 0.07) { const g = 0.07 - d, o = (hd[0] - hips.p[0]) * col.w[0] + (hd[2] - hips.p[2]) * col.w[2]; if (o > 0) { J.x[0] -= col.w[0] * g; J.x[2] -= col.w[2] * g; } }
        }
        // no further than it may go; not into what it lies on; as long as it is
        const I = ON[name] && s.layers[ON[name]];
        for (let c = 0; c < cn; c++) {
          const col = L.cols[c]; let U = col.h;
          for (let j = 0; j < col.length; j++) {
            const J = col[j], lim = C.far[j] * (1 + (C.hair ? 1.2 : 0.4) * wl); let dx = J.x[0] - J.g[0], dy = J.x[1] - J.g[1], dz = J.x[2] - J.g[2]; const d = Math.hypot(dx, dy, dz), cloth = name === 'sk'; if (d > lim && !cloth) { const m = lim / d; J.x[0] = J.g[0] + dx * m; J.x[1] = J.g[1] + dy * m; J.x[2] = J.g[2] + dz * m; }
            if (I) {
              const z = ((col.ang / 6.2832) * 16 + 16) % 16, i0 = Math.floor(z) % 16, m = z - Math.floor(z), w = mid((I.cols[0].y[0] - col.y[j + 1]) / (I.cols[0].y[0] - I.cols[0].y[2]), 0, 1) * 2, seg = Math.min(1, Math.floor(w)), wf = w - seg, dev = (cc, jj) => (jj < 0 ? 0 : (cc[jj].x[0] - cc[jj].g[0]) * col.w[0] + (cc[jj].x[2] - cc[jj].g[2]) * col.w[2]), at = (cc) => dev(cc, seg - 1) * (1 - wf) + dev(cc, seg) * wf;
              const inn = Math.max(0, at(I.cols[i0]) * (1 - m) + at(I.cols[(i0 + 1) % 16]) * m, at(I.cols[i0]) * 0.8), own = (J.x[0] - J.g[0]) * col.w[0] + (J.x[2] - J.g[2]) * col.w[2]; if (own < inn - 0.002) { J.x[0] += col.w[0] * (inn - own); J.x[2] += col.w[2] * (inn - own); }
            }
            if (tail && j > 1) { const ox = (J.x[0] - hips.p[0]) * col.w[0] + (J.x[2] - hips.p[2]) * col.w[2]; if (ox < 0.17) { J.x[0] += col.w[0] * (0.17 - ox); J.x[2] += col.w[2] * (0.17 - ox); } }           // the tail stays behind her
            dx = J.x[0] - U[0]; dy = J.x[1] - U[1]; dz = J.x[2] - U[2]; const m = J.L / (Math.hypot(dx, dy, dz) || 1); J.x[0] = U[0] + dx * m; J.x[1] = U[1] + dy * m; J.x[2] = U[2] + dz * m; U = J.x;
          }
          for (const J of col) for (let i = 0; i < 3; i++) { const nv = (J.x[i] - J.o[i]) / h; J.v[i] += mid(nv - J.v[i], -6, 6); }
        }
      }
    }
    s.fresh = false;
    for (const name in s.layers) {
      const L = s.layers[name], par = s.body[L.C.par];
      for (const col of L.cols) { Qp.copy(par.q); let U = col.h; for (let j = 0; j < col.length; j++) { const J = col[j]; rot(A, Qp, J.d); B[0] = J.x[0] - U[0]; B[1] = J.x[1] - U[1]; B[2] = J.x[2] - U[2]; Qn.copy(Qp); turnTo(Qn, A, B); J.b.quaternion.copy(j ? Qi.copy(Qp).invert() : par.i).multiply(Qn); Qp.copy(Qn); U = J.x; } }
    }
    ears(p, s, dt, fast);
  }
  // her ears: the feeling, a flick now and then (one, or the other), back a little as she runs, and a soft give as her head moves
  function ears(p, s, dt, fast) {
    const hd = s.body.head, w = s.earWas, yv = w && dt > 0 ? mid((hd.p[1] - w[1]) / dt, -3, 3) : 0; s.earWas = [hd.p[0], hd.p[1], hd.p[2]];
    s.ears.forEach((e, i) => {
      const sd = i ? -1 : 1, f = s.feel; e.next -= dt; if (e.next <= 0) { e.tw = 0.34; e.next = 1.6 + Math.random() * 5; e.two = Math.random() < 0.35; } if (e.tw > 0) e.tw -= dt; else if (e.two) { e.two = false; e.tw = 0.3; }
      const flick = e.tw > 0 ? Math.sin((1 - e.tw / 0.34) * Math.PI * 2) * 0.24 : 0, q0 = f.q * Math.sin(s.t * 47 + i * 2);
      e.at[0] = f.ear + 0.22 * fast + flick * 0.6 + 0.03 * Math.sin(s.t * 1.3 + i) + 0.06 * yv; e.at[1] = f.out + Math.abs(flick) * 0.8 + 0.02 * Math.sin(s.t * 1.7 + i * 2) + q0;
      for (let k = 0; k < 2; k++) { const K = 260, D = 18, dn = 1 / (1 + dt * D + K * dt * dt); e.v[k] = (e.v[k] + dt * K * (e.at[k] - e.a[k])) * dn; e.a[k] = mid(e.a[k] + e.v[k] * dt, -0.5, 0.7); }
      const a = s.at[`ea${i}a`], b = s.at[`ea${i}b`]; if (!a) return;
      a.b.quaternion.setFromEuler(eu.set(-0.5 * e.a[0], -sd * 0.2 * e.a[1], -sd * 0.45 * e.a[1])); b.b.quaternion.setFromEuler(eu.set(-0.12 * e.a[0] - 0.012 * e.v[0], 0, -sd * (0.08 * e.a[1] + 0.014 * e.v[1])));
    });
  }
  // (release 135) while her cat is out: both hands held before her, every finger pulling its own string
  const pq = new THREE.Quaternion(), pb = new THREE.Quaternion(), pe = new THREE.Euler();
  function puppet(p, s, dt) {
    const want = p.tied && (!p.hit || (p.hit.mv === 'attack_power' && p.hit.t > 1.15)) ? 1 : 0; s.pup = (s.pup || 0) + (want - (s.pup || 0)) * (1 - Math.exp(-dt * (want ? 9 : 7))); s.mine = s.mine || []; const k = s.pup; if (k < 0.01) return;
    const put = (n, to) => { const b = s.at[n] && s.at[n].b; if (!b) return; s.mine.push([b, b.quaternion.clone()]); b.quaternion.slerp(to, k); };
    for (const n in PUP.puppet) { const l = /_L$/.test(n) ? 0 : 1; pq.fromArray(PUP.puppet[n]); if (n.startsWith('hand')) pq.multiply(pb.setFromEuler(pe.set(0.13 * Math.sin(s.t * 4.3 + l * 2.2), 0, 0.10 * Math.sin(s.t * 3.1 + l)))); else if (n.startsWith('uarm')) pq.multiply(pb.setFromEuler(pe.set(0.05 * Math.sin(s.t * 2.7 + l * 1.9), 0, 0))); put(n, pq); }
    for (const n in PUP.pupA) { const l = /_L$/.test(n) ? 0 : 1, f = 'timrp'.indexOf(n[1]), w = 0.5 + 0.5 * Math.sin(s.t * 5.2 + f * 1.35 + l * 2.4); put(n, pq.fromArray(PUP.pupA[n]).slerp(pb.fromArray((PUP.pupB[n] || PUP.pupA[n])), w)); }
  }
  // before her own move is worked out: her arms as that move last left them
  function before(p) { const s = all.get(p); if (s && s.mine) { for (let i = s.mine.length - 1; i >= 0; i--) s.mine[i][0].quaternion.copy(s.mine[i][1]); s.mine.length = 0; } }
  // ------------------------------------------------------------------ every picture
  function update(p, dt, camera) {
    if (p.c.id !== WHO || !p.body) return; const s = all.get(p) || make(p); if (!s) return;
    puppet(p, s, dt); swing(p, s, Math.min(dt, 0.08)); turn(p, s, camera);
  }
  // where the tips of her fingers are, in the world: thumb to little finger, of her left hand, then her right
  const TIPS = ['ft2', 'fi3', 'fm3', 'fr3', 'fp3'];
  function fingers(p, to) {
    const s = all.get(p); if (!s) return null;
    for (let i = 0; i < 10; i++) { const b = s.at[`${TIPS[i % 5]}_${i < 5 ? 'L' : 'R'}`].b; b.updateWorldMatrix(true, false); const L = i % 5 ? 0.02 : 0.024; b.matrixWorld.decompose(to[i], q, s3); const d = s.tipD || (s.tipD = {}); const k = i; if (!d[k]) { const par = s.at[`${TIPS[i % 5].slice(0, 2)}${i % 5 ? 2 : 1}_${i < 5 ? 'L' : 'R'}`].p, me = s.at[`${TIPS[i % 5]}_${i < 5 ? 'L' : 'R'}`].p; d[k] = me.clone().sub(par).normalize().multiplyScalar(L); } to[i].add(v.copy(d[k]).multiplyScalar(s3.y).applyQuaternion(q)); }
    return to;
  }
  return { update, before, fingers, has: (p) => all.has(p), state: (p) => all.get(p) };
}
