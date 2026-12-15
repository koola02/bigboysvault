// The two teams' bases at the map's ends (13 Dec 2026; the owner: "Double the size of the in game map - stretch it like oblong then at the two end add spawn base for each team. Should be
// 3d and as exact look as the reference and proper elevation"): the blue sanctuary and the dark citadel, built from the owner's two pictures (GPTcode/3d/out/bases: blue.py, dark.py, paint.py,
// pack.py). Each is one solid piece with its ink round it, its floor painted; the light over the fountain, the runes, the shards and the black bolts are pieces of their own that move. The floor
// is 2.4 squares up, with real steps to it: <name>_heights.bin says how high everything is, so anybody can walk the stairs, jump the rails and stand on the walls.
const DIR = '/static/draft-bases/', V = 5, Q = 16, N = 640, UNIT = 0.03;
// where each stands: its middle, and which way its front looks along the map's y. Side 0 of a match starts in the blue one, side 1 in the dark one
import { MIDDLES, DOORS, FLOOR, FOOT } from '/static/draft-land.js?v=203';
export const BASES = [{ id: 'blue', ...MIDDLES[0], way: -1, r: 17.15 }, { id: 'dark', ...MIDDLES[1], way: 1, r: 18.2 }];
// the floor's height; the two stairs, left and right as whoever comes from the field sees them, each facing its lane: from which angle to which (static/draft-land.js; the server's are made from it); how far out the floor goes, the
// stairs, and the fountain's own body
export { FLOOR, FOOT }; export const UPON = 2.4, STAIRS = { blue: DOORS, dark: DOORS }, BODY = { blue: 5.5, dark: 4.05 };
// from a base's middle: how far, and at which angle (0 to 360)
export const seen = (b, x, y) => { const dx = (x - b.x) * b.way, dy = -(y - b.y) * b.way; return [Math.hypot(dx, dy), ((Math.atan2(dy, dx) * 180) / Math.PI + 360) % 360]; };
export const stairAt = (b, a) => STAIRS[b.id].findIndex(([p, q]) => (a >= p && a <= q) || (a + 360 >= p && a + 360 <= q));
// where the side's people stand when they come: in a bow over the front, looking at the field. i: the how-manieth
export function spot(side, i = 0) { const b = BASES[side ? 1 : 0], n = i % 5, a = ((n + 1) >> 1) * (n % 2 ? 0.2 : -0.2), r = 9.3; return [b.x + Math.sin(a) * r, b.y + b.way * Math.cos(a) * r, b.way > 0 ? Math.PI / 2 : -Math.PI / 2]; }
// no grass grows through them
export const OFF = `float based(vec2 p) { return min(${BASES.map((b) => `distance(p, vec2(${b.x.toFixed(1)}, ${b.y.toFixed(1)})) - ${b.r.toFixed(2)}`).join(', ')}); }`;

const SH = 10;
export function createBases({ THREE, scene, maxAniso, only, small = false }) {
  const less = (t, most) => { const i = t.image, w = i.naturalWidth || i.width, h = i.naturalHeight || i.height, k = most / Math.max(w, h); if (k >= 1) return t; const c = document.createElement('canvas'); c.width = Math.round(w * k); c.height = Math.round(h * k); const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(i, 0, 0, c.width, c.height); c.way = i.way ? { src: i.way.src, most } : /^https?:/.test(i.src) ? { src: i.src, most } : null; c.once = !!c.way; t.image = c; return t; };      // (a phone's pictures: smaller, to keep within what it can hold)
  const all = [], T = { value: 0 }, uSh = { value: Array.from({ length: SH }, () => new THREE.Vector4(0, 0, 1, 0)) }, uFt = { value: new Float32Array(SH) }; let on = false, tris = 0;
  const picture = (name, o = {}) => new Promise((ok, no) => new THREE.TextureLoader().load(`${DIR}${name}.webp?v=${V}`, (t) => { t.colorSpace = THREE.NoColorSpace; t.flipY = false; t.anisotropy = o.plain ? 1 : maxAniso; t.wrapS = t.wrapT = o.tile ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping; if (small) less(t, /ground/.test(name) ? 1024 : 1448); if (o.plain) { t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; } ok(t); }, undefined, no));
  const got = (r) => { if (!r.ok) throw new Error('bases'); return r; }, file = (n) => fetch(`${DIR}${n}?v=${V}`).then(got);
  const tile = picture('tile', { tile: 1 });
  // ---------------------------------------------------------------- the paint: what each kind of thing is made of (the numbers are kit.py's)
  const paint = (U, dark, burst) => new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { uFlash: { value: 0 }, uHot: { value: new THREE.Vector3(...(dark ? [1, 0.36, 0.42] : [0.55, 0.95, 1])) }, uGo: { value: 0 }, ...U, T, uSh, uFt }, defines: { ...(dark ? { DARK: 1 } : {}), ...(burst ? { BURST: 1 } : {}) },
    vertexShader: `attribute vec4 aC, aX; attribute vec2 aU; varying vec3 vP, vN, vW; varying vec4 vC, vX; varying vec2 vU; varying float vD, vK;
      #ifdef BURST
        attribute vec3 aS; attribute vec4 aR; uniform float uGo;
        vec3 spun(vec3 p, vec3 k, float a) { return p * cos(a) + cross(k, p) * sin(a) + k * dot(k, p) * (1.0 - cos(a)); }
      #endif
      void main() { vec3 at = position;
      #ifdef BURST
        // every piece flies off its own way, turning, comes down on the floor, and sinks away
        { float t = uGo, f = min(t, (aR.y * 9.0 + 2.0 + sqrt(pow(aR.y * 9.0 + 2.0, 2.0) + 2.0 * 14.0 * max(0.1, aS.y - 2.5))) / 14.0); vec2 o = normalize(aS.xz + vec2(aR.x - 0.5, aR.z - 0.5) * 2.5 + 1e-3); vec3 c = aS + vec3(o.x, 0.0, o.y) * (3.0 + aR.w * 8.0) * (1.0 - exp(-f * 1.5)) / 1.5; c.y += (aR.y * 9.0 + 2.0) * f - 7.0 * f * f; float s = 1.0 - smoothstep(3.2, 5.2, t + aR.x); at = c + spun(position - aS, normalize(aR.xyz - 0.5), f * (2.0 + aR.w * 7.0)) * s; }
      #endif
      vP = at; vC = aC; vK = aC.a * 255.0; vX = aX; vU = aU; vN = normalize(mat3(modelMatrix) * normal); vec4 w = modelMatrix * vec4(at, 1.0); vW = w.xyz; vec4 m = viewMatrix * w; vD = -m.z; gl_Position = projectionMatrix * m; }`,
    fragmentShader: `varying vec3 vP, vN, vW; varying vec4 vC, vX; varying vec2 vU; varying float vD, vK; uniform float T; uniform sampler2D uFloor, uGround, uTile, uShade; uniform vec4 uSh[${SH}]; uniform float uFt[${SH}]; uniform float uStill, uFlash; uniform vec3 uHot;
      float ln(float d, float w, float px) { return (1.0 - smoothstep(w - px * 0.5, w + px, d)) * min(1.0, w * 2.2 / px); }
      void main() {
        vec3 c = vC.rgb; float k = floor(vK + 0.5), glow = vX.z; vec3 n = normalize(vN); bool up = n.y > 0.6;
        if (k < 0.5) {      // stone: brushwork, and the joints between its blocks
          vec3 b = texture2D(uTile, vU * 0.21).rgb; float b2 = texture2D(uTile, vU * 0.061 + 0.37).r; c *= 0.84 + 0.20 * b.r + 0.14 * b2;
          float bw = vX.x * 12.75, bh = vX.y * 12.75; vec2 px = fwidth(vU) + 1e-4;
          if (bw > 0.1) {
            float row = bh > 0.1 ? floor(vU.y / bh) : 0.0, u = vU.x / bw + 0.5 * mod(row, 2.0) + 0.21 * row, fu = fract(u), du = min(fu, 1.0 - fu) * bw, fv = bh > 0.1 ? fract(vU.y / bh) : 0.5, dv = bh > 0.1 ? min(fv, 1.0 - fv) * bh : 9.0;
            c *= 0.955 + 0.09 * fract(sin(floor(u) * 12.9 + row * 78.2) * 437.5);
            #ifdef DARK
              float j = max(ln(du, 0.020, px.x), bh > 0.1 ? ln(dv, 0.020, px.y) : 0.0), e = bh > 0.1 ? ln(abs(fv * bh - (bh - 0.06)), 0.018, px.y) : 0.0; c = mix(c, c * 1.35, e * 0.6); c = mix(c, vec3(0.075, 0.068, 0.088), j * 0.9);
            #else
              float j = max(ln(du, 0.013, px.x), bh > 0.1 ? ln(dv, 0.013, px.y) : 0.0), e = ln(abs(du - 0.035), 0.013, px.x); c = mix(c, c * 1.07, e * 0.7); c = mix(c, c * vec3(0.62, 0.60, 0.60), j);
            #endif
          }
        } else if (k < 1.5) c = texture2D(uFloor, vU).rgb;
        else if (k < 2.5) { if (glow < 0.2) c *= 0.93 + 0.14 * texture2D(uTile, vU * 0.5).r; }
        else if (k < 3.5) {      // crystal: clouds inside, bright at its rim
          float f = pow(1.0 - abs(dot(n, normalize(cameraPosition - vW))), 2.5), q = texture2D(uTile, vU * 0.23 + vP.xz * 0.01).r; c *= 0.88 + 0.26 * q; c = mix(c, vec3(1.0), smoothstep(0.66, 0.74, q) * 0.12);
          #ifdef DARK
            c += vec3(0.20, 0.03, 0.10) * f * (0.4 + glow);
          #else
            c += vec3(0.06, 0.16, 0.18) * f;
          #endif
          c *= 1.0 + 0.05 * glow * sin(T * 1.7 + vW.x + vW.z);
        } else if (k < 4.5) c *= 0.55 + 0.95 * texture2D(uTile, vU * 0.62).g;
        else if (k < 5.5) {      // water, and the red light in the pool: streaks going round
          if (vX.x > 0.05) { float s = texture2D(uTile, vec2(vU.x * 0.9, vU.y * 0.16 - T * 0.5)).r; c = mix(c, vec3(1.0), smoothstep(0.52, 0.64, s) * 0.75); }
          else {
            float r = length(vU), a = atan(vU.y, vU.x) / 6.28318, lod = clamp(log2(max(vD, 1.0) / 9.0) + 1.0, 0.0, 6.0); vec2 g = vec2(a + r * 0.42 - T * 0.018, r * 0.30 - T * 0.006);
            float s = textureLod(uTile, g, lod).r, s2 = textureLod(uTile, vec2(a * 2.0 + r * 0.7 - T * 0.03, r * 0.55 + 0.4), lod).r;
            #ifdef DARK
              c = mix(c * 0.72, vec3(1.0, 0.30, 0.42), smoothstep(0.40, 0.62, s)); c = mix(c, vec3(1.0, 0.62, 0.68), smoothstep(0.55, 0.60, s2) * 0.55); float w = abs(fract(r * 3.0 - T * 0.12) - 0.5); c = mix(c, vec3(1.0, 0.55, 0.62), (1.0 - smoothstep(0.02, 0.09, w)) * 0.5); c = mix(c, vec3(1.0, 0.93, 0.84), exp(-r * r * 9.0) * (0.92 + 0.08 * sin(T * 3.0)));
            #else
              c = mix(c * 0.66, c * 1.28 + vec3(0.02, 0.09, 0.10), smoothstep(0.36, 0.62, s)); c = mix(c, vec3(0.80, 0.98, 1.0), (smoothstep(0.55, 0.58, s2) - smoothstep(0.60, 0.64, s2)) * (0.45 + glow)); float w = abs(fract(r * 2.6 - T * 0.10) - 0.5); c = mix(c, vec3(0.66, 0.95, 1.0), (1.0 - smoothstep(0.015, 0.06, w)) * 0.35 * (glow + 0.3)); c = mix(c, c * 0.62, smoothstep(0.86, 1.0, r));
            #endif
          }
        } else if (k < 7.5) {      // the great towers: dark glass with fire in its cracks, hottest at the foot
          float h = clamp(vU.y / 7.4, 0.0, 1.0), q = texture2D(uTile, vU * 0.19).r; c *= 0.80 + 0.42 * q; vec2 g = vec2(vU.x * 0.135, vU.y * 0.088); float d = texture2D(uTile, g).b, px = fwidth(g.x) * 8.0, heat = mix(1.25, 0.62, smoothstep(0.0, 0.8, h)) * (0.94 + 0.06 * sin(T * 2.2 + vU.y * 1.5));
          c += vec3(0.95, 0.10, 0.22) * exp(-d * 9.0) * 0.55 * heat; c = mix(c, vec3(1.0, 0.42, 0.44), (1.0 - smoothstep(0.045, 0.085 + px, d)) * heat * 0.85); c = mix(c, vec3(1.0, 0.86, 0.80), (1.0 - smoothstep(0.012, 0.040 + px * 0.5, d)) * heat * 0.8);
        } else { vec4 g = texture2D(uGround, vU); if (g.a < 0.5) discard; c = g.rgb; }
        if (uStill > 0.5 && up && !(k > 4.5 && k < 5.5)) {      // the sun's shadows, and everybody's own under their feet
          vec4 s = texture2D(uShade, vec2(vP.x, -vP.z) / 40.0 + 0.5); float w = max(0.04, fwidth(s.r) * 1.2), sh = smoothstep(0.5 - w, 0.5 + w, s.r), sel = k > 2.5 && k < 3.5 ? 0.35 : 1.0;
          #ifdef DARK
            c *= mix(vec3(1.0), vec3(0.60, 0.56, 0.66), sh * sel); c *= 1.0 - 0.34 * s.g * sel;
          #else
            c *= mix(vec3(1.0), vec3(0.67, 0.72, 0.82), sh * sel); c *= mix(vec3(1.0), vec3(0.76, 0.76, 0.80), s.g * sel);
          #endif
          float m = 0.0; for (int i = 0; i < ${SH}; i++) if (uSh[i].w > 0.0 && abs(vW.y - uFt[i]) < 0.45) m = max(m, uSh[i].w * (1.0 - smoothstep(0.86, 1.0, length((vW.xz - uSh[i].xy) / uSh[i].z)))); c *= mix(vec3(1.0), vec3(0.62, 0.60, 0.68), m);
        }
        c = mix(c, uHot, uFlash * (0.30 + 0.45 * pow(1.0 - abs(dot(n, normalize(cameraPosition - vW))), 1.5)));
        c = mix(c, vec3(0.80, 0.88, 0.94), 0.30 * smoothstep(40.0, 190.0, vD)); gl_FragColor = vec4(c, 1.0);
      }` });
  const inkMat = new THREE.ShaderMaterial({ side: THREE.BackSide, vertexShader: `attribute vec4 aI; attribute vec3 aC; varying vec3 vC; varying float vD; void main() { vC = aC; vec4 m = modelViewMatrix * vec4(position, 1.0); float w = clamp(-m.z * 0.0011, 0.0045, 0.060) * aI.w * 4.2333; vec4 q = modelViewMatrix * vec4(position + aI.xyz * w, 1.0); vD = -m.z; gl_Position = projectionMatrix * q; }`,
    fragmentShader: 'varying vec3 vC; varying float vD; void main() { gl_FragColor = vec4(mix(vC, vec3(0.80, 0.88, 0.94), 0.42 * smoothstep(40.0, 190.0, vD)), 1.0); }' });
  const lightOf = (dark) => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: dark ? THREE.NormalBlending : THREE.AdditiveBlending, uniforms: { T }, vertexShader: 'attribute vec4 aC, aX; attribute vec2 aU; varying vec3 vC; varying float vA, vE; void main() { vC = aC.rgb; vA = aX.z * aU.x; vE = aU.y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'varying vec3 vC; varying float vA, vE; void main() { float e = 1.0 - abs(vE * 2.0 - 1.0); gl_FragColor = vec4(vC, vA * (0.35 + 0.65 * smoothstep(0.0, 0.7, e))); }' });
  // fires and haloes: flat shapes that always face the eye
  const fxMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { T, uTile: { value: null } },
    vertexShader: `attribute vec4 aP, aK; attribute float aT; varying vec2 vU; varying vec4 vK; varying float vT, vS; void main() { vU = position.xy; vK = aK; vT = aT; vec4 w = modelMatrix * vec4(aP.xyz, 1.0); vS = fract(w.x * 0.37 + w.z * 0.71); vec4 m = viewMatrix * w; if (aT > 0.5) { vec3 u = (viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz; m.xyz += vec3(position.x * 0.5, 0.0, 0.0) * aP.w + u * (position.y * 0.5 + 0.5) * aP.w; } else m.xy += position.xy * aP.w * 0.5; gl_Position = projectionMatrix * m; }`,
    fragmentShader: `varying vec2 vU; varying vec4 vK; varying float vT, vS; uniform float T; uniform sampler2D uTile;
      float blob(vec2 p, float w, float lift) { float y = (p.y + 1.0) * 0.5; float a = texture2D(uTile, vec2(p.x * 0.16 + vS * 7.0, y * 0.20 - T * 0.42 + vS)).r - 0.5, b = texture2D(uTile, vec2(p.x * 0.30 + vS * 3.0, y * 0.42 - T * 0.75)).r - 0.5; float x = p.x + (a * 1.5 + b * 0.5) * y * 1.3; float r = w * pow(max(0.0, y), 0.35) * pow(max(0.0, 1.0 - y / lift), 0.85) * 1.5; return r - abs(x); }
      void main() {
        if (vT < 0.5) { float d = length(vU); float a = pow(max(0.0, 1.0 - d), 2.2) * vK.a * (0.93 + 0.07 * sin(T * 2.4 + vS * 20.0)); gl_FragColor = vec4(vK.rgb * a, 0.0); return; }
        float o = smoothstep(0.0, 0.05, blob(vU, 0.50, 1.0)), m = smoothstep(0.0, 0.06, blob(vU, 0.36, 0.74)), h = smoothstep(0.0, 0.10, blob(vU, 0.25, 0.48)); if (o < 0.01) discard;
        vec3 c = mix(vK.rgb, mix(vK.rgb, vec3(1.0), 0.45), m); c = mix(c, vec3(1.0, 0.95, 0.94), h); gl_FragColor = vec4(c * o * 0.96, o * 0.96);
      }` });
  async function bring(B) {
    const dark = B.id === 'dark', [meta, bin, hb, floor, shade, earth, tl] = await Promise.all([file(`${B.id}.json`).then((r) => r.json()), file(`${B.id}.bin`).then((r) => r.arrayBuffer()), file(`${B.id}_heights.bin`).then((r) => r.arrayBuffer()), picture(`${B.id}_floor`), picture(`${B.id}_shade`, { plain: 1 }), dark ? picture('dark_ground') : null, tile]);
    const root = new THREE.Group(); root.name = `Base ${B.id}`; root.position.set(B.x, 0, B.y); root.rotation.y = B.way > 0 ? 0 : Math.PI; fxMat.uniforms.uTile.value = tl;
    const U = { uFloor: { value: floor }, uGround: { value: earth }, uTile: { value: tl }, uShade: { value: shade } }, lightMat = lightOf(dark), still = paint({ ...U, uStill: { value: 1 } }, dark), loose = paint({ ...U, uStill: { value: 0 } }, dark), heart = paint({ ...U, uStill: { value: 1 } }, dark), moving = {}; let o = 0;
    const places = (n, pv) => { const s = new Uint16Array(bin.slice(o, o + n * 8)), p = new Float32Array(n * 3); o += n * 8; for (let i = 0; i < n; i++) { p[i * 3] = (s[i * 4] / 65535 - 0.5) * meta.span - pv[0]; p[i * 3 + 1] = (s[i * 4 + 2] / 65535) * meta.zs + meta.zl - pv[2]; p[i * 3 + 2] = -((s[i * 4 + 1] / 65535 - 0.5) * meta.span - pv[1]); } return new THREE.BufferAttribute(p, 3); };
    const ways = (n, w) => { const s = new Int8Array(bin.slice(o, o + n * 4)), p = new Int8Array(n * 4); o += n * 4; for (let i = 0; i < n; i++) { p[i * 4] = s[i * 4]; p[i * 4 + 1] = s[i * 4 + 2]; p[i * 4 + 2] = -s[i * 4 + 1]; p[i * 4 + 3] = s[i * 4 + 3]; } return new THREE.BufferAttribute(p, 4, true); };
    const bytes = (n, w = 4) => { const s = new Uint8Array(bin.slice(o, o + n * w)); o += n * w; return s; };
    for (const m of meta.parts) {
      const g = new THREE.BufferGeometry(), pos = places(m.nv, m.pivot); g.setAttribute('position', pos); g.setAttribute('normal', ways(m.nv)); const col = bytes(m.nv); g.setAttribute('aC', new THREE.BufferAttribute(col, 4, true)); g.setAttribute('aU', new THREE.BufferAttribute(new Float32Array(bin.slice(o, o + m.nv * 8)), 2)); o += m.nv * 8; g.setAttribute('aX', new THREE.BufferAttribute(bytes(m.nv), 4, true));
      const ix = new Uint32Array(bin.slice(o, o + m.ni * 4)), a = [], b = []; o += m.ni * 4; for (let i = 0; i < ix.length; i += 3) (col[ix[i] * 4 + 3] === 6 ? b : a).push(ix[i], ix[i + 1], ix[i + 2]);
      const at = new THREE.Group(); at.name = m.name; at.position.set(m.pivot[0], m.pivot[2], -m.pivot[1]); root.add(at); if (m.name !== 'still') moving[m.name] = at;
      const put = (list, mat, order = 0) => { if (!list.length) return; const q = new THREE.BufferGeometry(); for (const k of Object.keys(g.attributes)) q.setAttribute(k, g.attributes[k]); q.setIndex(new THREE.BufferAttribute(new Uint32Array(list), 1)); const x = new THREE.Mesh(q, mat); x.renderOrder = order; at.add(x); tris += list.length / 3; };
      put(a, m.name === 'still' ? still : m.name === 'core' ? heart : loose); put(b, lightMat, 3);
      if (m.ov) { const q = new THREE.BufferGeometry(); q.setAttribute('position', places(m.ov, m.pivot)); q.setAttribute('aI', ways(m.ov)); q.setAttribute('aC', new THREE.BufferAttribute(bytes(m.ov), 4, true)); q.setIndex(new THREE.BufferAttribute(new Uint32Array(bin.slice(o, o + m.oi * 4)), 1)); o += m.oi * 4; at.add(new THREE.Mesh(q, inkMat)); tris += m.oi / 3; }
    }
    const fx = new THREE.InstancedBufferGeometry(), n = meta.fx.length, P = new Float32Array(n * 4), K = new Float32Array(n * 4), TY = new Float32Array(n); fx.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); fx.setIndex([0, 1, 2, 0, 2, 3]);
    meta.fx.forEach((f, i) => { P.set([f[1], f[3], -f[2], f[4]], i * 4); K.set([f[5] / 255, f[6] / 255, f[7] / 255, f[8]], i * 4); TY[i] = f[0] === 'fire' ? 1 : 0; }); fx.setAttribute('aP', new THREE.InstancedBufferAttribute(P, 4)); fx.setAttribute('aK', new THREE.InstancedBufferAttribute(K, 4)); fx.setAttribute('aT', new THREE.InstancedBufferAttribute(TY, 1)); fx.instanceCount = n; fx.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 5, 0), 24);
    const lights = new THREE.Mesh(fx, fxMat); lights.renderOrder = 4; root.add(lights); scene.add(root); root.updateMatrixWorld(true);
    const H = new Uint8Array(hb); if (H.length !== N * N) throw new Error('base heights');
    // the fountain: struck (it lights up a moment), destroyed (it flies apart, with all that floats over it), and whole again
    let flash = 0, parts = null; const burstMat = paint({ ...U, uStill: { value: 0 } }, dark, true);
    const shards = () => { const src = moving.core.children[0].geometry, g = src.toNonIndexed(), p = g.attributes.position, n = p.count, S = new Float32Array(n * 3), R = new Float32Array(n * 4), seeds = Array.from({ length: 64 }, () => { const a = Math.random() * 6.283, r = Math.sqrt(Math.random()) * 5.6; return [Math.cos(a) * r, 2.4 + Math.random() * 3, Math.sin(a) * r, Math.random(), Math.random(), Math.random(), Math.random()]; }); for (let i = 0; i < n; i += 3) { const x = (p.getX(i) + p.getX(i + 1) + p.getX(i + 2)) / 3, y = (p.getY(i) + p.getY(i + 1) + p.getY(i + 2)) / 3, z = (p.getZ(i) + p.getZ(i + 1) + p.getZ(i + 2)) / 3; let b = null, d = 1e9; for (const s of seeds) { const e = (s[0] - x) ** 2 + (s[1] - y) ** 2 + (s[2] - z) ** 2; if (e < d) { d = e; b = s; } } for (let k = 0; k < 3; k++) { S.set(b.slice(0, 3), (i + k) * 3); R.set(b.slice(3), (i + k) * 4); } } g.setAttribute('aS', new THREE.BufferAttribute(S, 3)); g.setAttribute('aR', new THREE.BufferAttribute(R, 4)); const m = new THREE.Mesh(g, burstMat); m.frustumCulled = false; return m; };
    const dim = (v) => { meta.fx.forEach((f, i) => { if (Math.hypot(f[1], f[2]) < 4.2) K[i * 4 + 3] = f[8] * v; }); fx.attributes.aK.needsUpdate = true; };      // (the light round it)
    const me = { flash: (v) => { flash = Math.max(flash, v); }, shatter() { if (parts) return; parts = shards(); root.add(parts); dim(0); burstMat.uniforms.uGo.value = 0; for (const [k, g] of Object.entries(moving)) if (/^(core|orb|hoops|runes2?|wisps)$/.test(k)) g.visible = false; }, whole() { if (parts) { dim(1); parts.removeFromParent(); parts.geometry.dispose(); parts = null; } for (const g of Object.values(moving)) g.visible = true; flash = 0; }, go(dt) { flash = Math.max(0, flash - dt * 5); heart.uniforms.uFlash.value = loose.uniforms.uFlash.value = flash; if (parts) { burstMat.uniforms.uGo.value += dt; parts.visible = burstMat.uniforms.uGo.value < 7; } lights.visible = true; }, get whole_() { return !parts; } };
    all.push({ ...B, ...me, root, moving, H, y0: Object.fromEntries(Object.entries(moving).map(([k, g]) => [k, g.position.y])) });
  }
  const ready = Promise.all(BASES.filter((b) => !only || b.id === only).map(bring)).then(() => { all.sort((a, b) => BASES.findIndex((q) => q.id === a.id) - BASES.findIndex((q) => q.id === b.id)); on = true; });
  // how high the base is here (0 outside it): smooth between the dots, 16 to a square
  function height(x, y) {
    for (const b of all) {
      const dx = (x - b.x) * b.way, dy = -(y - b.y) * b.way; if (dx * dx + dy * dy > 396) continue;
      const fx = (dx + 20) * Q, fy = (dy + 20) * Q, i = Math.floor(fx), j = Math.floor(fy); if (i < 0 || j < 0 || i >= N - 1 || j >= N - 1) return 0;
      const u = fx - i, v = fy - j, k = j * N + i, H = b.H; return ((H[k] * (1 - u) + H[k + 1] * u) * (1 - v) + (H[k + N] * (1 - u) + H[k + N + 1] * u) * v) * UNIT;
    }
    return 0;
  }
  let t0 = 0;
  function update(p, yaw, more = []) {
    const now = performance.now() / 1000, dt = Math.min(0.1, now - (t0 || now)); T.value += dt; t0 = now; const t = T.value; if (!on) return; for (const b of all) b.go(dt);
    if (p && p.e) { [p, ...more].slice(0, SH).forEach((q, i) => { const g = height(q.e.x, q.e.y), up = Math.max(0, q.e.other ? (q.e.z || 0) - g : q.e.z || 0); uFt.value[i] = g; uSh.value[i].set(q.e.x, q.e.y, q.size * (0.28 - Math.min(0.08, up * 0.05)), Math.max(0.25, 1 - up * 0.5)); }); for (let i = 1 + more.length; i < SH; i++) uSh.value[i].w = 0; }
    for (const b of all) for (const [k, g] of Object.entries(b.moving)) {
      const y = b.y0[k];
      if (k === 'orb') { g.position.y = y + Math.sin(t * 1.1) * 0.14; g.rotation.y = t * 0.35; }
      else if (k === 'hoops') { g.position.y = y + Math.sin(t * 1.1) * 0.14; g.rotation.y = -t * 0.5; }
      else if (k === 'runes') g.rotation.y = t * 0.12; else if (k === 'runes2') g.rotation.y = -t * 0.18;
      else if (/^shards/.test(k)) { g.position.y = y + Math.sin(t * 0.9 + y) * 0.22; g.rotation.y = t * 0.16; } else if (/^bolts/.test(k)) g.rotation.y = -t * 0.28; else if (k === 'wisps') g.rotation.y = t * 0.5;
    }
  }
  return { ready, update, height, get on() { return on; }, count: () => tris, all };
}
