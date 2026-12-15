// The two lanes' towers (15 Dec 2026; the owner: "We will 2 towers along the each lane ... create these anime style towers that match the design of each base. Assign like area where towers start
// attacking"): the blue one cut from the sanctuary's white stone and gold, the dark one from the citadel's broken rock, each with its crystal floating over its cup, leaning out at whoever comes. Built by
// GPTcode/3d/out/towers (blue.py, dark.py, parts.py, pack.py) with the bases' own kit, light and brushwork. Here they are only drawn: who has how much health and whom they strike is told from outside.
//   const towers = createTowers({ THREE, scene, W, phone, maxAniso, warm });  await towers.ready();
//   towers.set([{ id, side, x, y, hp, dead, hot, face }]);      hp 0 to 1; hot: an enemy is inside its area (left out: worked out from `me`); face: which way its crystal rests, as a turn from straight ahead
//   towers.shoot(id, () => [x, y, z]);      the target as the map has it: x, y, and z how high; asked every moment, null once it is gone (the light then goes on to where it last was)
//   towers.step(dt, me);      me: { x, y, side } of this player
import { PAVED, edge } from '/static/draft-land.js?v=202';
const DIR = '/static/draft-towers/', V = 2, MAX = 8, PIECES = 10, UP = 14, PULL = 0.35;
export const SHOT = { charge: 0.28, flight: 0.42 }, AREA = 14, BREAK = 1.5;      // seconds from shoot() to its leaving, and from there to its landing; squares; seconds
export const SIZE = { foot: 1.32, body: 0.98, tall: 4.9, bar: 5.45, rubble: 0.8 };      // squares: the foot's reach (nobody walks in it), the body to aim at, how tall, where its health bar goes
const HUE = [['#37c8ff', '#c4f6ff', '#6f7dff'], ['#ff2f8a', '#ffc0dc', '#a844ff']], NAMES = ['blue', 'dark'];

export function createTowers({ THREE, scene, W, phone = false, maxAniso = 4, warm = null, noise = () => {}, dir = DIR, tiles = '/static/draft-bases/tile.webp?v=5', area = AREA }) {
  const T = { value: 0 }, V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), rnd = (a, b) => a + Math.random() * (b - a), C = (h) => new THREE.Color().setStyle(h, THREE.LinearSRGBColorSpace), cols = HUE.map((h) => h.map(C)), lerp = (a, b, k) => a + (b - a) * k, ease = (k) => k * k * (3 - 2 * k), clamp = (v) => Math.max(0, Math.min(1, v));
  const root = new THREE.Group(); root.name = 'Towers'; scene.add(root); const kinds = [], all = new Map(); let on = false, tris = 0, late = null;
  // ---------------------------------------------------------------- the paint: the bases' own (static/draft-bases.js), with the pieces that can fall, the cracks of a hurt one, and the ink in the same stroke
  const bodyOf = (side, gem) => new THREE.ShaderMaterial({ defines: { ...(side ? { DARK: 1 } : {}), ...(gem ? { GEM: 1 } : {}) }, uniforms: { T, uTile: { value: null }, uAt: { value: [] }, uTurn: { value: [] }, uMid: { value: [] }, uOpen: { value: 0 }, uLit: { value: 1 }, uHurt: { value: 0 }, uFlash: { value: 0 }, uCharge: { value: 0 }, uHot: { value: V3(...(side ? [1, 0.40, 0.66] : [0.55, 0.95, 1])) } },
    vertexShader: `attribute vec4 aC, aX; attribute vec2 aU; varying vec3 vN, vW, vC; varying vec4 vX; varying vec2 vU; varying float vD, vK;
      #ifndef GEM
        uniform vec3 uMid[${PIECES}]; uniform vec4 uAt[${PIECES}], uTurn[${PIECES}]; vec3 spun(vec4 q, vec3 p) { return p + 2.0 * cross(q.xyz, cross(q.xyz, p) + q.w * p); }
      #endif
      uniform float uOpen;
      void main() { vec3 at = position, n = normal; vK = floor(aC.a * 255.0 + 0.5);
      #ifndef GEM
        int i = int(aX.w * 255.0 + 0.5); at = spun(uTurn[i], at - uMid[i]) * uAt[i].w + uMid[i] + uAt[i].xyz; n = spun(uTurn[i], n);
      #endif
        vec4 w = modelMatrix * vec4(at, 1.0); vN = normalize(mat3(modelMatrix) * n); vec4 m = viewMatrix * w;
        if (vK > 8.5) { float s = aU.x < 0.0 ? -aU.x * uOpen : aU.x; w.xyz += vN * clamp(-m.z * 0.0011, 0.0045, 0.060) * s; m = viewMatrix * w; }
        vC = aC.rgb; vX = aX; vU = aU; vW = w.xyz; vD = -m.z; gl_Position = projectionMatrix * m; }`,
    fragmentShader: `varying vec3 vN, vW, vC; varying vec4 vX; varying vec2 vU; varying float vD, vK; uniform float T, uLit, uHurt, uFlash, uCharge, uOpen; uniform vec3 uHot; uniform sampler2D uTile;
      float ln(float d, float w, float px) { return (1.0 - smoothstep(w - px * 0.5, w + px, d)) * min(1.0, w * 2.2 / px); }
      void main() {
        vec3 c = vC; float k = floor(vK + 0.5), glow = vX.z; vec3 far = vec3(0.80, 0.88, 0.94); if (k > 8.5) { gl_FragColor = vec4(mix(c, far, 0.42 * smoothstep(40.0, 190.0, vD)), 1.0); return; }
        vec3 n = normalize(vN), eye = normalize(cameraPosition - vW); float rim = 1.0 - abs(dot(n, eye));
        if (k < 0.5) {      // stone: brushwork, the joints between its blocks, the cracks of a hurt one
          vec3 b = texture2D(uTile, vU * 0.42).rgb; float b2 = texture2D(uTile, vU * 0.13 + 0.37).r; c *= 0.84 + 0.20 * b.r + 0.14 * b2; float bw = vX.x * 2.55, bh = vX.y * 2.55; vec2 px = fwidth(vU) + 1e-4;
          if (bw > 0.1) {
            float row = bh > 0.1 ? floor(vU.y / bh) : 0.0, u = vU.x / bw + 0.5 * mod(row, 2.0) + 0.21 * row, fu = fract(u), du = min(fu, 1.0 - fu) * bw, fv = bh > 0.1 ? fract(vU.y / bh) : 0.5, dv = bh > 0.1 ? min(fv, 1.0 - fv) * bh : 9.0; c *= 0.955 + 0.09 * fract(sin(floor(u) * 12.9 + row * 78.2) * 437.5);
            #ifdef DARK
              float j = max(ln(du, 0.012, px.x), bh > 0.1 ? ln(dv, 0.012, px.y) : 0.0); c = mix(c, vec3(0.075, 0.068, 0.088), j * 0.9);
            #else
              float j = max(ln(du, 0.008, px.x), bh > 0.1 ? ln(dv, 0.008, px.y) : 0.0), e = ln(abs(du - 0.024), 0.009, px.x); c = mix(c, c * 1.07, e * 0.7); c = mix(c, c * vec3(0.62, 0.60, 0.60), j);
            #endif
          }
          if (uHurt > 0.01) {
            vec2 g = vU * 0.31 + 0.13; float d = texture2D(uTile, g).b, w = fwidth(g.x) * 9.0, some = smoothstep(0.62 - uHurt * 0.45, 0.70 - uHurt * 0.45, texture2D(uTile, vU * 0.055 + 0.6).r + 0.12), wide = 0.015 + 0.055 * uHurt;
            float line = (1.0 - smoothstep(wide, wide + 0.025 + w, d)) * some; c = mix(c, c * 1.12, (1.0 - smoothstep(wide + 0.08, wide + 0.18 + w, d)) * some * 0.6);
            #ifdef DARK
              c = mix(c, vec3(0.05, 0.02, 0.06), line * 0.95); c = mix(c, vec3(1.0, 0.36, 0.62), (1.0 - smoothstep(wide * 0.3, wide * 0.3 + 0.02 + w, d)) * some * uLit * 0.85);
            #else
              c = mix(c, vec3(0.25, 0.23, 0.27), line * 0.92);
            #endif
          }
        } else if (k < 2.5) {
          if (glow < 0.2) c *= 0.93 + 0.14 * texture2D(uTile, vU * 0.5).r; else { float l = max(0.0, dot(c, vec3(0.33))); c = mix(vec3(0.24, 0.25, 0.30) * (0.5 + l * 0.5), c, uLit); c += uHot * uCharge * 0.25; }
        } else {      // crystal: clouds inside, bright at its rim; out: grey glass
          float f = pow(rim, 2.5), q = texture2D(uTile, vU * 0.46 + vC.rg * 0.02).r; c *= 0.88 + 0.26 * q; c = mix(c, vec3(1.0), smoothstep(0.62, 0.70, q) * 0.16);
          #ifdef DARK
            c += vec3(0.24, 0.05, 0.16) * f * (0.4 + glow);
          #else
            c += vec3(0.06, 0.16, 0.18) * f;
          #endif
          c *= 1.0 + 0.06 * glow * sin(T * 2.1 + vW.y); c = mix(vec3(dot(c, vec3(0.3, 0.5, 0.2))) * vec3(0.50, 0.50, 0.58), c, uLit); c = mix(c, uHot * 1.1 + 0.1, uCharge * (0.35 + 0.5 * f)); c = mix(c, vec3(1.0), uCharge * uCharge * 0.45);
        }
        #ifdef DARK
          c = mix(c, c * 1.35 + vec3(0.07, 0.065, 0.08), uOpen * (k < 0.5 ? 1.0 : 0.4));      // (its rubble: lighter, so the pieces can be told apart)
        #else
          c += vec3(0.25, 0.235, 0.21) * (1.0 - smoothstep(0.22, 0.62, dot(c, vec3(0.33)))) * uOpen * (k < 0.5 ? 1.0 : 0.3);
        #endif
        c = mix(c, uHot, uFlash * (0.22 + 0.45 * pow(rim, 1.5))); c = mix(c, far, 0.30 * smoothstep(40.0, 190.0, vD)); gl_FragColor = vec4(c, 1.0);
      }` });
  // what lies on the ground is drawn a little nearer to the eye than it is, so the grass doesn't cut it up
  const FLAT = (pull) => `vec4 flat_(vec3 p) { vec4 w = modelMatrix * vec4(p, 1.0); vec4 a = projectionMatrix * viewMatrix * w; w.xyz += normalize(cameraPosition - w.xyz) * ${pull.toFixed(2)}; vec4 b = projectionMatrix * viewMatrix * w; a.z = b.z / b.w * a.w; return a; }`;
  const shadeMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.DstColorFactor, blendDst: THREE.ZeroFactor, uniforms: { uP: { value: null }, uOpen: { value: 0 }, uTint: { value: V3(0.66, 0.77, 0.70) } }, vertexShader: `varying vec2 vU; varying vec3 vP; ${FLAT(0.22)} void main() { vU = uv; vP = position; gl_Position = flat_(position); }`,
    fragmentShader: 'varying vec2 vU; varying vec3 vP; uniform sampler2D uP; uniform float uOpen; uniform vec3 uTint; void main() { if (length(vP.xz) < 1.27) discard; vec4 t = texture2D(uP, vU); float s = mix(t.r, t.g, uOpen), w = max(0.10, fwidth(s)), k = smoothstep(0.5 - w, 0.5 + w, s); float r = 1.0 - smoothstep(1.25, 1.62, length(vP.xz)); gl_FragColor = vec4(mix(vec3(1.0), uTint, max(k, r * 0.75)), 1.0); }' });
  const ringMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { T, uA: { value: 0 }, uWarn: { value: 0 }, uC: { value: C('#ffffff') }, uL: { value: C('#ffffff') } }, vertexShader: `varying vec2 vU; ${FLAT(PULL)} void main() { vU = uv; gl_Position = flat_(position); }`,
    fragmentShader: `varying vec2 vU; uniform float T, uA, uWarn; uniform vec3 uC, uL;
      void main() { float r = vU.x, px = fwidth(r) + 1e-4, lw = max(0.045, px * 1.2), line = 1.0 - smoothstep(lw - px * 0.5, lw + px, abs(r)), in_ = r < 0.0 ? smoothstep(-0.95, 0.0, r) : 0.0;      // (the owner, 15 Dec: "tone down the ring color": one thin soft line, half see-through)
        vec3 c = mix(uC, uL, uWarn); float a = max(line, in_ * in_ * (0.10 + 0.12 * uWarn)) * uA * (1.0 - 0.06 * uWarn * (1.0 - sin(T * 3.0))); gl_FragColor = vec4(c * a, a); }` });
  // ---------------------------------------------------------------- everything of light and dust, in one stroke: 0 a glow, 1 a ball with its tail, 2 a star, 3 a puff of dust, 4 a ring that runs out over the ground, 5 a chip of stone or crystal
  const N = phone ? 120 : 200, sg = new THREE.InstancedBufferGeometry(), aP = new Float32Array(N * 4), aK = new Float32Array(N * 4), aD = new Float32Array(N * 4), motes = Array.from({ length: N - 3 * MAX }, () => ({ t: 9, life: 1, p: V3(), v: V3(), r: 0.2, c: C('#ffffff'), kind: 0, drop: 0, grow: 0, a: 1, turn: 0, spin: 0, floor: -1e9 })); let turn = 0, n = 0;
  sg.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); sg.setIndex([0, 1, 2, 0, 2, 3]); for (const [k, a] of [['aP', aP], ['aK', aK], ['aD', aD]]) sg.setAttribute(k, new THREE.InstancedBufferAttribute(a, 4).setUsage(THREE.DynamicDrawUsage)); sg.instanceCount = 0;
  const fxMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    vertexShader: `attribute vec4 aP, aK, aD; varying vec2 vU; varying vec3 vC; varying float vA, vT, vS; void main() { vU = position.xy; vC = aK.rgb; vT = floor(aD.w + 0.5); vS = 0.0; vA = aK.a; vec4 m = viewMatrix * vec4(aP.xyz, 1.0); float r = aP.w;
        if (vT > 3.5 && vT < 4.5) { m = viewMatrix * vec4(aP.xyz + vec3(position.x, 0.0, position.y) * r, 1.0); gl_Position = projectionMatrix * m; m.xyz *= 1.0 - ${PULL.toFixed(2)} / max(1.0, length(m.xyz)); vec4 b = projectionMatrix * m; gl_Position.z = b.z / b.w * gl_Position.w; return; }
        if (vT > 0.5 && vT < 1.5) { vec3 e = (viewMatrix * vec4(aP.xyz + aD.xyz, 1.0)).xyz - m.xyz; float l = length(e.xy); vec2 d = l > 1e-4 ? e.xy / l : vec2(1.0, 0.0), s = vec2(-d.y, d.x); float x = position.x * 0.5 + 0.5; m.xyz += e * x; m.xy += d * (2.0 * x - 1.0) * r + s * position.y * r; vU = vec2((x * (l + 2.0 * r) - r) / r, position.y); vS = l / r; }
        else { float a = aD.x; m.xy += mat2(cos(a), sin(a), -sin(a), cos(a)) * position.xy * r; } gl_Position = projectionMatrix * m; }`,
    fragmentShader: `varying vec2 vU; varying vec3 vC; varying float vA, vT, vS;
      void main() { float d = length(vU);
        if (vT < 0.5) { float a = pow(max(0.0, 1.0 - d), 2.2) * vA; gl_FragColor = vec4(vC * a, 0.0); }
        else if (vT < 1.5) { float x = max(0.0, vU.x), k = clamp(x / max(vS, 0.01), 0.0, 1.0), w = mix(0.62, 0.02, pow(k, 0.7)), e = vU.x < 0.0 ? d : abs(vU.y), o = 1.0 - smoothstep(w * 0.82, w, e), h = 1.0 - smoothstep(w * 0.42, w * 0.55, e), g = exp(-e * e * 5.0) * (1.0 - k) * (1.0 - smoothstep(0.75, 1.0, max(abs(vU.y), -vU.x))); float a = o * (1.0 - 0.75 * k); gl_FragColor = vec4((mix(vC, vec3(1.0), h * (1.0 - k * 0.7)) * a + vC * g * 0.6) * vA, a * 0.8 * vA); }
        else if (vT < 2.5) { vec2 q = abs(vU); float b = pow(q.x, 0.52) + pow(q.y, 0.52), s = 1.0 - smoothstep(0.94, 1.0, b), i = 1.0 - smoothstep(0.70, 0.76, b); if (s < 0.01) discard; gl_FragColor = vec4(mix(vC, vec3(1.0), i) * s * vA, s * vA * 0.7); }
        else if (vT < 3.5) { float b = min(d, min(length(vU - vec2(0.42, 0.12)) + 0.34, length(vU + vec2(0.40, 0.16)) + 0.38)), o = 1.0 - smoothstep(0.70, 0.76, b); if (o < 0.01) discard; float l = smoothstep(-0.10, 0.0, vU.y * 0.8 - vU.x * 0.4 + 0.1); gl_FragColor = vec4(vC * mix(0.80, 1.06, l) * o * vA, o * vA); }
        else if (vT < 4.5) { float px = fwidth(d), w = 0.05 + 0.10 * vA, o = smoothstep(1.0 - w - px, 1.0 - w, d) * (1.0 - smoothstep(0.98 - px, 0.98, d)), g = smoothstep(0.45, 1.0, d) * (1.0 - smoothstep(0.96, 0.98, d)) * 0.22; float a = min(1.0, vA * 1.4); gl_FragColor = vec4((mix(vC, vec3(1.0), 0.45) * o + vC * g) * a, o * a * 0.6); }
        else { float b = abs(vU.x) * 0.9 + abs(vU.y) * 0.62, o = 1.0 - smoothstep(0.52, 0.58, b); if (o < 0.5) discard; gl_FragColor = vec4((b > 0.40 ? vC * 0.35 : vC * (vU.x > 0.05 ? 0.82 : 1.1)) * vA, vA); }
      }` });
  const lights = new THREE.Mesh(sg, fxMat); lights.frustumCulled = false; lights.renderOrder = 8; root.add(lights);
  const draw = (p, r, c, a, kind, x = 0, y = 0, z = 0) => { if (n >= N || a <= 0.004) return; const i = n * 4; aP[i] = p.x; aP[i + 1] = p.y; aP[i + 2] = p.z; aP[i + 3] = r; aK[i] = c.r; aK[i + 1] = c.g; aK[i + 2] = c.b; aK[i + 3] = a; aD[i] = x; aD[i + 1] = y; aD[i + 2] = z; aD[i + 3] = kind; n++; };
  function mote(kind, x, y, z, r, life, c, o = {}) { const s = motes[turn = (turn + 1) % motes.length]; s.kind = kind; s.t = -(o.wait || 0); s.life = life; s.p.set(x, y, z); s.v.set(o.vx || 0, o.vy || 0, o.vz || 0); s.r = r; s.c.copy(c); s.drop = o.drop || 0; s.grow = o.grow || 0; s.a = o.a ?? 1; s.turn = o.turn ?? 0; s.spin = o.spin || 0; s.floor = o.floor ?? -1e9; }
  function stepMotes(dt) {
    for (const s of motes) {
      if (s.t >= s.life) continue; s.t += dt; if (s.t < 0 || s.t >= s.life) continue; s.p.addScaledVector(s.v, dt); s.v.y -= s.drop * dt; if (s.p.y < s.floor) { s.p.y = s.floor; s.v.y *= -0.32; s.v.x *= 0.6; s.v.z *= 0.6; s.spin *= 0.5; } s.v.multiplyScalar(Math.exp(-dt * (s.kind === 3 ? 2.6 : 0.9))); s.turn += s.spin * dt;
      const k = s.t / s.life, hard = s.kind === 3 || s.kind === 5; draw(s.p, s.kind === 4 ? s.r * (1 - (1 - k) ** 2.6) + 0.05 : s.r * (1 + s.grow * (1 - (1 - k) ** 2)) * (s.kind === 3 ? 1 - k ** 3 : hard ? 1 : 1 - 0.35 * k), s.c, s.a * (s.kind === 3 ? 1 : hard ? Math.min(1, (1 - k) * 2.6) : (1 - k) ** 1.3), s.kind, s.turn);
    }
  }
  // ---------------------------------------------------------------- the files
  const got = (r) => { if (!r.ok) throw new Error('towers'); return r; }, picture = (url, f) => new Promise((ok, no) => new THREE.TextureLoader().load(url, (t) => { t.colorSpace = THREE.NoColorSpace; t.flipY = false; f(t); ok(t); }, undefined, no));
  const tile = picture(tiles, (t) => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = Math.min(4, maxAniso); });
  async function bring(side) {
    const name = NAMES[side], [bin, shade, tl] = await Promise.all([fetch(`${dir}${name}.bin?v=${V}`).then(got).then((r) => r.arrayBuffer()), picture(`${dir}${name}_shade.webp?v=${V}`, (t) => { t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; }), tile]), len = new Uint32Array(bin, 0, 1)[0], meta = JSON.parse(new TextDecoder().decode(new Uint8Array(bin, 4, len))); let o = 4 + len; const pad = (k) => { o += k + (-k & 3); };
    const geo = meta.parts.map((m) => {
      const g = new THREE.BufferGeometry(), s = new Int16Array(bin, o, m.nv * 3), p = new Float32Array(m.nv * 3); for (let i = 0; i < p.length; i++) p[i] = (s[i] / 32767) * 8; pad(m.nv * 6); g.setAttribute('position', new THREE.BufferAttribute(p, 3));
      const b = new Int8Array(bin, o, m.nv * 3), q = new Int8Array(m.nv * 4); for (let i = 0; i < m.nv; i++) { q[i * 4] = b[i * 3]; q[i * 4 + 1] = b[i * 3 + 1]; q[i * 4 + 2] = b[i * 3 + 2]; } pad(m.nv * 3); g.setAttribute('normal', new THREE.BufferAttribute(q, 4, true)); g.setAttribute('aC', new THREE.BufferAttribute(new Uint8Array(bin.slice(o, o + m.nv * 4)), 4, true)); pad(m.nv * 4);
      const u = new Int16Array(bin, o, m.nv * 2), w = new Float32Array(m.nv * 2); for (let i = 0; i < w.length; i++) w[i] = u[i] / 1000; pad(m.nv * 4); g.setAttribute('aU', new THREE.BufferAttribute(w, 2)); g.setAttribute('aX', new THREE.BufferAttribute(new Uint8Array(bin.slice(o, o + m.nv * 4)), 4, true)); pad(m.nv * 4);
      g.setIndex(new THREE.BufferAttribute(new Uint16Array(bin.slice(o, o + m.ni * 2)), 1)); pad(m.ni * 2); g.boundingSphere = m.name === 'body' ? new THREE.Sphere(V3(0, 2, 0), 4) : new THREE.Sphere(V3(0, 0.5, 0), 1.7); tris += m.ni / 3; return g;
    });
    const [x0, y0, x1, y1] = meta.shade, f = new THREE.BufferGeometry(); f.setAttribute('position', new THREE.Float32BufferAttribute([x0, 0.04, -y0, x1, 0.04, -y0, x1, 0.04, -y1, x0, 0.04, -y1], 3)); f.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2)); f.setIndex([0, 1, 2, 0, 2, 3]);
    const mat = [bodyOf(side, false), bodyOf(side, true)]; for (const m of mat) m.uniforms.uTile.value = tl; const sm = shadeMat.clone(), rm = ringMat.clone(); sm.uniforms.uP.value = shade; rm.uniforms.uC.value = C(side ? '#b27ba6' : '#8fb4c8'); rm.uniforms.uL.value = C('#cf8468');
    kinds[side] = { side, meta, geo, mat, sm, rm, flat: f, mid: meta.pieces.slice(0, PIECES).map((p) => (p ? V3(...p.c) : V3())) };
  }
  const own = (m) => { const c = m.clone(); if (c.uniforms.T) c.uniforms.T = T; for (const k of ['uTile', 'uP']) if (c.uniforms[k]) c.uniforms[k].value = m.uniforms[k].value; return c; };      // (a tower's own numbers; the pictures and the drawing program are shared)
  // ---------------------------------------------------------------- one tower
  const Y = V3(0, 1, 0), qa = new THREE.Quaternion(), qb = new THREE.Quaternion(), va = V3(), vb = V3();
  function build(id, side, x, y) {
    const K = kinds[side], g = new THREE.Group(), mb = own(K.mat[0]), mg = own(K.mat[1]), ms = own(K.sm), mr = own(K.rm), z = W.heightAt(x, y); g.name = `Tower ${id}`; g.position.set(x, z, y); g.rotation.y = side ? 0 : Math.PI; mb.uniforms.uAt.value = Array.from({ length: PIECES }, () => new THREE.Vector4(0, 0, 0, 1)); mb.uniforms.uTurn.value = Array.from({ length: PIECES }, () => new THREE.Vector4(0, 0, 0, 1)); mb.uniforms.uMid.value = K.mid;
    const body = new THREE.Mesh(K.geo[0], mb), gem = new THREE.Mesh(K.geo[1], mg), shade = new THREE.Mesh(K.flat, ms); shade.renderOrder = 1; gem.position.set(...K.meta.gem); g.add(body, gem, shade); root.add(g); g.updateMatrixWorld(true);
    const t = { id, side, K, x, y, z, g, body, gem, shade, mats: [mb, mg], mr, hp: 1, dead: false, fall: -1, flash: 0, charge: 0, hurt: 0, lit: 1, spin: Math.random() * 6, yaw: 0, want: 0, rest: 0, hold: 0, pitch: K.meta.pitch, shots: [], hot: null, warn: 0, show: 0, ring: null, r: 0, tip: V3(x, z + 5, y), mid: V3(x, z + 4, y), landed: 0, kick: 0, q0: new THREE.Quaternion() }; pose(t, 0); return t;
  }
  // its area on the ground: a band that follows the land, up the stairs of a base too, but never up the rocks
  function ringOf(t, r) {
    if (t.ring) { t.ring.geometry.dispose(); root.remove(t.ring); } const m = phone ? 96 : 144, p = [], u = [], ix = [], h = [], laps = Math.round((r * Math.PI * 2) / 1.6); for (let i = 0; i < m; i++) { const a = (i / m) * Math.PI * 2; const x = t.x + Math.cos(a) * r, y = t.y + Math.sin(a) * r, up = W.heightAt(x, y); h.push(PAVED.some((q) => Math.hypot(x - q.x, y - q.y) < q.r) ? up : Math.min(up, t.z + 0.1)); }
    for (let i = 0; i <= m; i++) { const a = (i / m) * Math.PI * 2, z = Math.min(...[-3, -2, -1, 0, 1, 2, 3].map((k) => h[(i + k + m) % m])) + 0.05; for (const d of [-0.95, 0.5]) { p.push(t.x + Math.cos(a) * (r + d), z, t.y + Math.sin(a) * (r + d)); u.push(d, (i / m) * laps); } const out = (b) => edge(t.x + Math.cos(b) * (r + 0.5), t.y + Math.sin(b) * (r + 0.5)) > -0.3;      /* (16 Dec 2026: it ends at the map's wall, nothing of it over the gorge) */ if (i < m && !out(a) && !out(((i + 1) / m) * Math.PI * 2)) { const k = i * 2; ix.push(k, k + 1, k + 3, k, k + 3, k + 2); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setIndex(ix); g.computeBoundingSphere(); t.ring = new THREE.Mesh(g, t.mr); t.ring.renderOrder = 2; t.ring.visible = false; root.add(t.ring); t.r = r;
  }
  function gone(t) { root.remove(t.g); if (t.ring) { root.remove(t.ring); t.ring.geometry.dispose(); } for (const m of [...t.mats, t.shade.material, t.mr]) m.dispose(); all.delete(t.id); }
  // how far each piece has come, `s` seconds after it broke (past the end: lying there)
  function pose(t, s) {
    const U = t.mats[0].uniforms, at = U.uAt.value, q = U.uTurn.value, P = t.K.meta.pieces; U.uOpen.value = s > 0 ? Math.min(1, s * 6) : 0; t.mats[1].uniforms.uOpen.value = 1; t.shade.material.uniforms.uOpen.value = ease(clamp((s - 0.25) / 0.7));
    for (let i = 1; i < PIECES; i++) {
      const p = P[i], c = at[i], w = q[i]; if (!p || s <= 0) { c.set(0, 0, 0, 1); w.set(0, 0, 0, 1); continue; } const dy = p.c[1] - p.p[1], v = 2.2 * p.up, wait = 0.12 + p.at * 2.2, T1 = (v + Math.sqrt(v * v + 2 * UP * Math.max(0.05, dy))) / UP, f = Math.max(0, s - wait), k = clamp(f / T1), b = f - T1;
      let y = k < 1 ? p.c[1] + v * f - 0.5 * UP * f * f : p.p[1]; if (k >= 1 && b < 0.26) y += 0.16 * 4 * (b / 0.26) * (1 - b / 0.26); const e = k * (1.25 - 0.25 * k); c.set((p.p[0] - p.c[0]) * e, y - p.c[1], (p.p[2] - p.c[2]) * e, lerp(1, p.s, ease(clamp((k - 0.5) / 0.5)))); if (wait > s) { c.x += Math.sin(s * 90 + i) * 0.012; c.z += Math.cos(s * 83 + i * 2) * 0.012; }
      qa.set(...p.q); if (k < 1) { qb.identity().slerp(qa, ease(k) * 0.35 + k * 0.65); qa.copy(qb); } w.set(qa.x, qa.y, qa.z, qa.w); if (k >= 1 && !(t.landed & (1 << i))) { t.landed |= 1 << i; if (t.fall >= 0 && s < 3) { vb.set(p.p[0], 0.12, p.p[2]); t.g.localToWorld(vb); dust(t.side, vb, 3, 0.5); for (let j = 0; j < 2; j++) mote(5, vb.x, vb.y + 0.2, vb.z, rnd(0.06, 0.13), rnd(0.5, 0.9), STONE[t.side], { vx: rnd(-2, 2), vy: rnd(1, 3), vz: rnd(-2, 2), drop: 12, spin: rnd(-9, 9), floor: t.z + 0.06, turn: j }); } }
    }
  }
  const DUST = [new THREE.Color(0.86, 0.82, 0.75), new THREE.Color(0.46, 0.43, 0.50)], STONE = [new THREE.Color(0.82, 0.77, 0.68), new THREE.Color(0.34, 0.33, 0.38)];
  function dust(side, p, k, r) { for (let i = 0; i < k; i++) { const a = rnd(0, 6.283), s = rnd(0.6, 1.9); mote(3, p.x, p.y + rnd(0, 0.2), p.z, r * rnd(0.6, 1.1), rnd(0.55, 1.0), DUST[side], { vx: Math.cos(a) * s, vy: rnd(0.4, 1.3), vz: Math.sin(a) * s, grow: 0.9, turn: rnd(-0.6, 0.6) }); } }
  function broke(t) {
    t.fall = 0; t.landed = 0; t.shots.length = 0; t.q0.copy(t.gem.quaternion); const [c0, c1, c2] = cols[t.side], m = t.mid; noise('power_burst', t.x, t.y, 1); noise('slam', t.x, t.y, 0.9); mote(0, m.x, m.y, m.z, 4.2, 0.4, c0); mote(2, m.x, m.y, m.z, 2.1, 0.26, c1, { turn: 0.4 }); mote(4, t.x, t.z + 0.08, t.y, 5.5, 0.7, c0);
    for (let i = 0; i < (phone ? 10 : 18); i++) { const a = rnd(0, 6.283), s = rnd(1.5, 5); mote(5, m.x, m.y, m.z, rnd(0.08, 0.17), rnd(0.8, 1.4), i % 3 ? c0 : c2, { vx: Math.cos(a) * s, vy: rnd(1, 5), vz: Math.sin(a) * s, drop: 12, spin: rnd(-12, 12), floor: t.z + 0.06, turn: a }); }
    for (let i = 0; i < (phone ? 9 : 16); i++) { const a = rnd(0, 6.283), s = rnd(1, 3.4); mote(5, t.x + Math.cos(a) * 0.5, t.z + rnd(1, 3), t.y + Math.sin(a) * 0.5, rnd(0.07, 0.18), rnd(1.0, 1.7), STONE[t.side], { vx: Math.cos(a) * s, vy: rnd(0.5, 3.5), vz: Math.sin(a) * s, drop: 12, spin: rnd(-10, 10), floor: t.z + 0.07, turn: a, wait: rnd(0, 0.25) }); }
    va.set(t.x, t.z + 1.1, t.y); dust(t.side, va, phone ? 4 : 7, 0.8);
  }
  // ---------------------------------------------------------------- what is told from outside
  function set(list) {
    if (!on) { late = list; return; } const seen = new Set();
    for (const o of list) {
      seen.add(o.id); let t = all.get(o.id); const side = o.side ? 1 : 0, fresh = !t || t.side !== side || t.x !== o.x || t.y !== o.y, dead = !!o.dead, hp = clamp(o.hp ?? 1); if (fresh) { if (t) gone(t); t = build(o.id, side, o.x, o.y); all.set(o.id, t); t.yaw = o.face || 0; }
      if (!t.ring || t.r !== (o.r || area)) ringOf(t, o.r || area); t.rest = o.face || 0; t.hot = o.hot ?? null; if (hp < t.hp - 0.001 && !dead && !fresh) t.flash = Math.max(t.flash, 0.7); t.hp = hp;
      if (dead && !t.dead) { t.dead = true; if (fresh) { t.fall = 99; t.landed = ~0; t.lit = 0; t.hurt = 1; pose(t, 99); } else broke(t); } else if (!dead && t.dead) { t.dead = false; t.fall = -1; t.lit = 1; t.landed = 0; pose(t, 0); }
    }
    for (const t of [...all.values()]) if (!seen.has(t.id)) gone(t);
  }
  function shoot(id, to) { const t = all.get(id); if (!t || t.dead) return false; const q = to(); if (!q) return false; t.shots.push({ to, t: 0, out: false, b: V3(q[0], q[2], q[1]), a: V3(), p: V3(), tail: V3() }); noise('power_charge', t.x, t.y, 0.4); return true; }
  function burst(t, s) {
    const [c0, c1, c2] = cols[t.side], { x, y, z } = s.b, g = W.heightAt(x, z); noise('power_burst', x, z, 0.6); mote(0, x, y, z, 1.9, 0.26, c0); mote(2, x, y, z, 1.15, 0.2, c1, { turn: rnd(0, 1.5), spin: 3 }); mote(2, x, y, z, 0.7, 0.3, c0, { turn: rnd(0, 1.5) + 0.78, spin: -2 }); mote(4, x, g + 0.08, z, 1.5, 0.4, c0);
    for (let i = 0; i < (phone ? 7 : 12); i++) { const a = rnd(0, 6.283), v = rnd(1.6, 4.6); mote(i % 3 ? 0 : 5, x, y, z, i % 3 ? rnd(0.10, 0.22) : rnd(0.05, 0.10), rnd(0.3, 0.6), i % 2 ? c0 : c2, { vx: Math.cos(a) * v, vy: rnd(0.4, 4), vz: Math.sin(a) * v, drop: 10, spin: 9, turn: a, floor: g + 0.05 }); }
  }
  // ---------------------------------------------------------------- each moment
  const out = V3(), goal = new THREE.Quaternion(), along = (k) => k * (0.55 + 0.45 * k); const way = (s, k, p, over) => { p.lerpVectors(s.a, s.b, along(k)); p.y += Math.sin(k * Math.PI) * over; };
  function step(dt, me = null) {
    if (!on) return; dt = Math.min(0.1, dt); T.value = (T.value + dt) % 3600; n = 0; const time = T.value;
    for (const t of all.values()) {
      const [c0, c1] = cols[t.side], G = t.K.meta.gem, P = t.K.meta.pieces[PIECES]; t.flash = Math.max(0, t.flash - dt * 4.5); t.kick = Math.max(0, t.kick - dt * 4);
      const s0 = t.shots.find((s) => !s.out), hurt = t.dead ? 0.15 : t.hp < 0.5 ? 0.35 + 0.65 * (1 - t.hp * 2) : 0; t.hurt += (hurt - t.hurt) * (1 - Math.exp(-dt * 5));
      if (s0) { const w = t.side ? 1 : -1; t.want = Math.max(-0.95, Math.min(0.95, Math.atan2((s0.b.x - t.x) * w, (s0.b.z - t.y) * w))); t.hold = 1.2; } else if ((t.hold -= dt) <= 0) t.want = t.rest + 0.10 * Math.sin(time * 0.5 + t.x); t.yaw += (t.want - t.yaw) * (1 - Math.exp(-dt * (s0 ? 14 : 2.5)));
      t.charge += ((s0 ? clamp(s0.t / SHOT.charge) : 0) - t.charge) * (1 - Math.exp(-dt * (s0 ? 30 : 7)));
      if (t.dead) { if (t.fall < 8) { t.fall += dt; pose(t, t.fall); if (t.fall < 1.0 && Math.random() < dt * 14) { va.set(t.x + rnd(-1, 1), t.z + rnd(0.2, 1.2), t.y + rnd(-1, 1)); dust(t.side, va, 1, 0.5); } } t.lit = t.fall < 0.35 ? (Math.sin(t.fall * 70) > 0 ? 1 : 0.35) : Math.max(0, t.lit - dt * 3.2); }
      else t.lit = t.hp < 0.5 ? 0.86 - 0.30 * (1 - t.hp * 2) - (Math.sin(time * 23 + t.x) * Math.sin(time * 7.3) > 0.72 ? 0.22 : 0) : 1;
      // the crystal: out over the front, turning slowly on its own length; at the target as it strikes
      if (t.dead) { const f = Math.max(0, t.fall - 0.25), v = 1.4, T1 = (v + Math.sqrt(v * v + 2 * UP * (G[1] - P.p[1]))) / UP, k = clamp(f / T1), b = f - T1; t.gem.position.set(lerp(G[0], P.p[0], k), (k < 1 ? G[1] + v * f - 0.5 * UP * f * f : P.p[1]) + (b > 0 && b < 0.22 ? 0.4 * (b / 0.22) * (1 - b / 0.22) : 0), lerp(G[2], P.p[2], k)); t.gem.quaternion.copy(t.q0).slerp(qa.set(...P.q), ease(k)); t.gem.scale.setScalar(lerp(1, P.s, ease(clamp((k - 0.5) / 0.5)))); }
      else { t.spin = (t.spin + dt * (0.55 + 5 * t.charge)) % 6.2831853; const a = (t.pitch * Math.PI) / 180, ca = Math.cos(a); out.set(Math.sin(t.yaw) * ca, Math.sin(a), Math.cos(t.yaw) * ca); goal.setFromUnitVectors(Y, out).multiply(qb.setFromAxisAngle(Y, t.spin)); t.gem.position.set(G[0], G[1] + Math.sin(time * 1.3 + t.x) * 0.06, G[2]).addScaledVector(out, -0.18 * t.charge - 0.22 * t.kick); t.gem.quaternion.copy(goal); t.gem.scale.setScalar(1); }
      t.gem.updateMatrixWorld(); t.gem.getWorldPosition(t.mid); t.tip.set(0, 1.66, 0); t.gem.localToWorld(t.tip);
      for (const m of t.mats) { const u = m.uniforms; u.uLit.value = t.lit; u.uHurt.value = t.hurt; u.uFlash.value = t.flash; u.uCharge.value = t.dead ? 0 : t.charge; }
      if (t.lit > 0.02) { va.copy(t.mid).lerp(t.tip, 0.3); draw(va, 1.75 + 0.5 * t.charge, c0, (0.34 + 0.05 * Math.sin(time * 2.1) + 0.5 * t.charge) * t.lit, 0); } if (t.charge > 0.05 && !t.dead) { draw(t.tip, 0.25 + 0.55 * t.charge, c1, t.charge, 0); draw(t.tip, 0.16 + 0.5 * t.charge, c1, t.charge * 0.9, 2, time * 4); }
      for (let i = t.shots.length - 1; i >= 0; i--) {
        const s = t.shots[i], q = s.to(); if (q) s.b.set(q[0], q[2], q[1]); s.t += dt;
        if (!s.out) { if (s.t < SHOT.charge) continue; s.out = true; s.t -= SHOT.charge; s.a.copy(t.tip); t.kick = 1; noise('power_throw', t.x, t.y, 0.6); mote(0, t.tip.x, t.tip.y, t.tip.z, 1.3, 0.18, c0); mote(2, t.tip.x, t.tip.y, t.tip.z, 0.9, 0.14, c1, { turn: rnd(0, 1.5) }); }
        const k = clamp(s.t / SHOT.flight), over = 0.06 * s.a.distanceTo(s.b); way(s, k, s.p, over); way(s, clamp((s.t - 0.11) / SHOT.flight), s.tail, over); draw(s.p, 0.40, c0, 1, 1, s.tail.x - s.p.x, s.tail.y - s.p.y, s.tail.z - s.p.z); draw(s.p, 1.0, c0, 0.55, 0);
        if (Math.random() < dt * (phone ? 26 : 50)) mote(0, s.p.x + rnd(-0.12, 0.12), s.p.y + rnd(-0.12, 0.12), s.p.z + rnd(-0.12, 0.12), rnd(0.08, 0.18), 0.35, Math.random() < 0.5 ? c0 : c1, { vy: rnd(-0.5, 0.5) }); if (k >= 1) { burst(t, s); t.shots.splice(i, 1); }
      }
      // its area: a quiet line, only near it; a little stronger and warmer while an enemy is inside
      const d = me ? Math.hypot(me.x - t.x, me.y - t.y) : 0, hot = t.hot ?? (!!me && me.side != null && (me.side ? 1 : 0) !== t.side && d < t.r), show = t.dead ? 0 : hot ? 0.72 : 0.48 * clamp((t.r + 14 - d) / 8); t.warn += ((hot && !t.dead ? 1 : 0) - t.warn) * (1 - Math.exp(-dt * 7)); t.show += (show - t.show) * (1 - Math.exp(-dt * 5)); t.ring.visible = t.show > 0.01; t.mr.uniforms.uA.value = t.show; t.mr.uniforms.uWarn.value = t.warn;
    }
    stepMotes(dt); sg.instanceCount = n; lights.visible = n > 0; if (n) sg.attributes.aP.needsUpdate = sg.attributes.aK.needsUpdate = sg.attributes.aD.needsUpdate = true;
  }
  // everything loaded, and one of everything drawn once (far under the land) so nothing is made ready in the middle of a fight
  const keep = [];      // (one of each stays by, unseen: three lets a drawing program go with the last thing that uses it)
  const loaded = Promise.all([bring(0), bring(1)]).then(async () => {
    for (const s of [0, 1]) { const t = build(`warm ${s}`, s, 0, 0); t.g.position.y = -400; ringOf(t, 2); t.ring.position.y = -400; t.ring.visible = true; for (const m of [t.body, t.gem, t.shade, t.ring]) m.frustumCulled = false; t.g.updateMatrixWorld(true); keep.push(t); }
    sg.instanceCount = 1; aP.set([0, -400, 0, 0.1]); lights.visible = true;
    if (warm) { try { await warm([root], [keep[0].mats[0].uniforms.uTile.value, ...keep.map((t) => t.shade.material.uniforms.uP.value)]); } catch (err) { console.error(err); } }
    await new Promise((ok) => { let k = 0; keep[1].ring.onAfterRender = () => { if (++k === 2) ok(); }; setTimeout(ok, 1500); }); for (const t of keep) t.g.visible = t.ring.visible = false; on = true; if (late) { const l = late; late = null; set(l); }
  });
  return { ready: () => loaded, set, reach(r) { area = r; }, shoot, step, get on() { return on; }, count: () => tris,
    top: (id) => { const t = all.get(id); return t ? [t.x, t.y, t.z + (t.dead ? SIZE.rubble + 0.4 : SIZE.bar)] : null; }, tip: (id) => { const t = all.get(id); return t ? [t.tip.x, t.tip.z, t.tip.y] : null; },
    hits: () => [...all.values()].map((t) => ({ id: t.id, side: t.side, x: t.x, y: t.y, r: SIZE.body, foot: SIZE.foot, z: t.z, h: t.dead ? SIZE.rubble : SIZE.tall, dead: t.dead })), area: (id) => { const t = all.get(id); return t ? t.r : 0; },
    flash: (id, v = 1) => { const t = all.get(id); if (t) t.flash = v; }, drop() { for (const t of [...all.values(), ...keep]) gone(t); scene.remove(root); sg.dispose(); fxMat.dispose(); } };
}
