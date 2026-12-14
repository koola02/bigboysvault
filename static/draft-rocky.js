// The Draft Game's rocky floor: one solid piece, the ground and every boulder on it (GPTcode/3d/out/rocky_claude: rocks.py made it,
// rocky_floor.blend shows it). Half the ground is Claude's drawing, in its own colour, with its cracks; half is Codex's, toned
// down, on plates a small step higher. Every patch lies turned to another part of the drawing, so nothing repeats. Nobody walks through the boulders, but (release 113)
// anyone can walk up their slopes, jump onto them and stand on top: heights.bin says how high the land is everywhere
// (heights.py made it). They never move the camera (release 122). Nothing moves. The land is flat (release 117).
// (14 Dec 2026, the owner: "Reduced the number of rocks greatly. I want just the same amount and variation as the previous ones. I dont like those elevated rock floors as well") as many rocks to the square, of the same kinds and
// sizes, as on the map before this one, and no raised ground at all: the plates and the great flat-topped ones are gone (GPTcode/3d/out/rocky_sides: edit.py).
import { CLEAR } from '/static/draft-border.js?v=202';
const DIR = '/static/draft-rocky/', V = 4, LO = -70.5, SP = 200, ZLO = -140.5, ZSP = 340, STRIPS = 7;
// where the rocks are (the owner's drawing, 14 Dec 2026: GPTcode/docs/MAP-LAYOUT-14DEC.jpg; GPTcode/3d/out/rocky_sides): along the two long sides, two bulges each and a waist between them where a titan stands, a green lane in the middle with a winding path of bare earth from one base's paving to the other's ("like a bit wide curvy ground pathway from base a to base b"). Under 0 among the rocks, over 0 out on the grass
export const bd = (x, y) => { let e = 70 - Math.abs(x - 28); if (e < 0) e *= -1.7; const t = Math.abs(y - 28), a = (Math.hypot(e / 45, (t - 33) / 30) - 1) * 36, b = (Math.hypot(e / 33.5, t / 34) - 1) * 33, h = Math.max(0, Math.min(1, 0.5 + (b - a) / 12)); const u = (y + 49) * 0.0590891, way = Math.max((Math.abs(x - 28 - 9 * Math.sin(u)) / Math.hypot(1, 0.531802 * Math.cos(u)) - 5.2 + 0.5 * Math.sin(0.9 * y + 0.5 * x)) * 1.8, Math.max(-53 - y, y - 114) * 3); return Math.min(way, b + (a - b) * h - 6 * h * (1 - h) + 1.5 * Math.sin(0.31 * y + 0.12 * x + 1) + 1.1 * Math.sin(0.23 * x - 0.47 * y + 0.6)); };
export const BD = `float bd(vec2 p) { float e = 70.0 - abs(p.x - 28.0); if (e < 0.0) e *= -1.7; float t = abs(p.y - 28.0), a = (length(vec2(e / 45.0, (t - 33.0) / 30.0)) - 1.0) * 36.0, b = (length(vec2(e / 33.5, t / 34.0)) - 1.0) * 33.0, h = clamp(0.5 + (b - a) / 12.0, 0.0, 1.0); float u = (p.y + 49.0) * 0.0590891, way = max((abs(p.x - 28.0 - 9.0 * sin(u)) / length(vec2(1.0, 0.531802 * cos(u))) - 5.2 + 0.5 * sin(0.9 * p.y + 0.5 * p.x)) * 1.8, max(-53.0 - p.y, p.y - 114.0) * 3.0); return min(way, b + (a - b) * h - 6.0 * h * (1.0 - h) + 1.5 * sin(0.31 * p.y + 0.12 * p.x + 1.0) + 1.1 * sin(0.23 * p.x - 0.47 * p.y + 0.6)); }`;

export function createRocky({ THREE, scene, ground, maxAniso, small = false }) {
  const less = (t, most) => { const i = t.image, w = i.naturalWidth || i.width, h = i.naturalHeight || i.height, k = most / Math.max(w, h); if (k >= 1) return t; const c = document.createElement('canvas'); c.width = Math.round(w * k); c.height = Math.round(h * k); const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(i, 0, 0, c.width, c.height); c.way = i.way ? { src: i.way.src, most } : /^https?:/.test(i.src) ? { src: i.src, most } : null; c.once = !!c.way; t.image = c; return t; };      // (a phone's pictures: smaller, to keep within what it can hold)
  const SH = 10, u = { uSh: { value: Array.from({ length: SH }, () => new THREE.Vector4(0, 0, 1, 0)) }, uFt: { value: new Float32Array(SH) }, uEye: { value: new THREE.Vector2(28.5, 33) }, uFwd: { value: new THREE.Vector2(0, -1) }, uCodex: { value: null }, uMine: { value: null }, uCracks: { value: null }, uMap: { value: null }, uGrass: { value: null } };
  let on = false, tris = 0;
  const picture = (name, o = {}) => new Promise((ok, no) => new THREE.TextureLoader().load(`${DIR}${name}.webp?v=${V}`, (t) => { if (small && name === 'map') less(t, 1536); t.colorSpace = THREE.NoColorSpace; t.anisotropy = maxAniso; t.wrapS = t.wrapT = o.clamp ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping; ok(t); }, undefined, no));
  const got = (r) => { if (!r.ok) throw new Error('rocky floor'); return r; };
  const mat = new THREE.ShaderMaterial({ uniforms: u, side: THREE.DoubleSide,
    vertexShader: `attribute vec3 aN; attribute vec4 aC; varying vec3 vP, vN; varying vec4 vC; varying float vD; uniform vec2 uEye, uFwd;
      void main() { vP = position; vN = aN; vC = aC; vec4 m = viewMatrix * vec4(position, 1.0); vD = -m.z; gl_Position = projectionMatrix * m; }`,
    fragmentShader: `varying vec3 vP, vN; varying vec4 vC; varying float vD; uniform sampler2D uCodex, uMine, uCracks, uMap, uGrass; ${BD} ${CLEAR} uniform vec4 uSh[${SH}]; uniform float uFt[${SH}]; uniform vec2 uEye;
      vec2 h2(vec2 p) { vec3 q = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973)); q += dot(q, q.yzx + 33.33); return fract((q.xx + q.yz) * q.zy); }
      // (release 116, the owner: "They are overpowering the character") rock and bare ground are toned down: less colour, less contrast
      vec3 soft(vec3 c) { float l = dot(c, vec3(0.30, 0.59, 0.11)); c = mix(vec3(l), c, 0.78); return mix(c, vec3(0.870, 0.775, 0.665), 0.25); }
      void main() {
        vec3 c; float kind = vC.a * 2.55, green = 0.0;
        vec2 p = vP.xz; float out_ = bd(p); if (kind < 0.5 && (out_ > 9.5 || clearOf(p) < 0.0)) discard;
        vec4 m = texture2D(uMap, (p + vec2(70.0, 140.0)) / vec2(196.0, 336.0));
        if (kind > 1.5) c = mix(vC.rgb, vec3(0.66, 0.50, 0.42), 0.62);
        else if (kind > 0.5) {
          vec3 a = abs(vN); vec2 q = a.y > 0.6 ? vP.xz : a.x > a.z ? vP.zy : vP.xy;
          float l = dot(texture2D(uCodex, q / 4.4 + floor(vN.xz * 3.0) * 0.37).rgb, vec3(0.30, 0.59, 0.11)) / 0.60;
          c = vC.rgb * (0.30 + 0.70 * pow(clamp(l, 0.45, 1.35), 1.25));
        } else {
          // which part of the drawing lies here: uneven patches, each turned to its own part, their edges broken like brushwork
          vec2 g = p / 4.6 + (m.gb - 0.5) * 1.1, cell = floor(g); float d1 = 9.0, d2 = 9.0; vec2 c1 = cell, c2 = cell;
          for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 k = cell + vec2(float(x), float(y)); float d = length(g - k - 0.15 - 0.7 * h2(k)); if (d < d1) { d2 = d1; c2 = c1; d1 = d; c1 = k; } else if (d < d2) { d2 = d; c2 = k; } }
          vec2 X = dFdx(p), Y = dFdy(p);
          float grain = textureGrad(uCodex, p / 2.3, X / 2.3, Y / 2.3).g;
          float e = smoothstep(-0.012, 0.012, (d2 - d1) * 0.5 + (grain - 0.54) * 0.16), far = smoothstep(16.0, 30.0, vD);
          float crk = 1.0 - smoothstep(-9.0, -3.0, out_ + (m.g - 0.5) * 6.0), a = kind > 0.15 ? 1.0 : step(vP.y, 0.08);      // low ground is Claude's, the plates a step higher are Codex's
          vec3 A = vec3(0.0), B = vec3(0.0);
          if (a < 1.0) { const float S = 6.6; A = textureGrad(uCodex, p / S + h2(c1 + 7.0), X / S, Y / S).rgb; if (e < 1.0) A = mix(textureGrad(uCodex, p / S + h2(c2 + 7.0), X / S, Y / S).rgb, A, e); }
          else {
            const float S = 5.6; B = textureGrad(uMine, p / S + h2(c1 + 3.0), X / S, Y / S).rgb; if (e < 1.0) B = mix(textureGrad(uMine, p / S + h2(c2 + 3.0), X / S, Y / S).rgb, B, e);
            vec2 w = (p + (m.gb - 0.5) * 2.2) / 12.0; float px = max(0.0022, (fwidth(p.x) + fwidth(p.y)) * 0.5);
            float d = (texture2D(uCracks, w).r - 0.502) * 0.22, f = (texture2D(uCracks, w + vec2(0.0, 0.0017)).r - 0.502) * 0.22;
            B = mix(B, vec3(0.70, 0.50, 0.37), crk * (1.0 - smoothstep(-px, px, f))); B = mix(B, vec3(0.44, 0.32, 0.27), crk * (1.0 - smoothstep(-px, px, d)) * (1.0 - 0.35 * far));
          }
          c = mix(A, B, a);
          if (out_ > -9.0 && vP.y < 0.08) {      // where the rocks end: bare earth first in tufts, then the meadow itself, over some fifteen steps
            vec2 gu = vec2((28.5 - p.x) / 3.088235 + 0.46, (p.y - 33.0) / 3.088235 + 0.5); vec3 gr = texture2D(uGrass, gu).rgb;
            float edge = out_ + (m.g - 0.5) * 8.0 + (m.b - 0.5) * 6.0 + (grain - 0.54) * 7.0, leaf = (0.62 - gr.g) * 5.0;      // the dark drawn tufts reach furthest into the bare earth
            vec3 dry = mix(c, vec3(0.70, 0.66, 0.36), 0.75); c = mix(c, dry, smoothstep(-5.5, 1.5, edge)); green = smoothstep(-0.55, 0.55, edge + leaf);
            gr = mix(gr, vec3(0.612, 0.769, 0.338), smoothstep(9.0, 46.0, distance(p, uEye))); c = mix(c, gr, green);
          }
          float s = (m.r - 0.5) * 1.53, sx = max(0.012, (fwidth(p.x) + fwidth(p.y)) * 0.5); c *= mix(vec3(1.0), vec3(0.82, 0.76, 0.78), smoothstep(-sx, sx, s));
        }
        if (vN.y > 0.25) { float k = 0.0; for (int i = 0; i < ${SH}; i++) if (uSh[i].w > 0.0 && abs(vP.y - uFt[i]) < 0.45) k = max(k, uSh[i].w * (1.0 - smoothstep(0.86, 1.0, length((p - uSh[i].xy) / uSh[i].z)))); c *= mix(vec3(1.0), mix(vec3(0.74, 0.67, 0.69), vec3(0.40, 0.56, 0.46), green), k); }
        c = mix(soft(c), c, green);
        c = mix(c, vec3(0.90, 0.81, 0.71), (1.0 - green) * 0.24 * smoothstep(12.0, 44.0, vD));
        gl_FragColor = vec4(c, 1.0);
      }` });
  const ink = new THREE.ShaderMaterial({ uniforms: u, side: THREE.BackSide,
    vertexShader: `attribute vec3 aN; uniform vec2 uEye, uFwd; void main() { vec4 m = viewMatrix * vec4(position, 1.0); float w = clamp(-m.z * 0.0007, 0.0016, 0.010); gl_Position = projectionMatrix * viewMatrix * vec4(position + aN * w, 1.0); }`,
    fragmentShader: `void main() { gl_FragColor = vec4(0.63, 0.51, 0.45, 1.0); }` });
  const ready = Promise.all([picture('codex'), picture('mine'), picture('cracks'), picture('map', { clamp: 1 }), new Promise((ok, no) => new THREE.TextureLoader().load('/static/draft-grass/ground.webp?v=1', (t) => { t.colorSpace = THREE.NoColorSpace; t.anisotropy = maxAniso; t.wrapS = t.wrapT = THREE.RepeatWrapping; ok(t); }, undefined, no)), fetch(`${DIR}rocky.bin?v=${V}`).then(got).then((r) => r.arrayBuffer()), fetch(`${DIR}heights.bin?v=${V}`).then(got).then((r) => r.arrayBuffer())]).then(([a, b, c, d, gt, bin, hb]) => {
    u.uGrass.value = gt;
    land = new Uint8Array(hb); if (land.length !== G.n * G.m) throw new Error('rocky floor heights');
    u.uCodex.value = a; u.uMine.value = b; u.uCracks.value = c; u.uMap.value = d; d.generateMipmaps = false; d.minFilter = THREE.LinearFilter; d.flipY = a.flipY = b.flipY = c.flipY = false;
    for (const t of [a, b, c, d]) t.needsUpdate = true;
    const [nv, ni, ov, oi] = new Uint32Array(bin, 0, 4), cuts = new Uint32Array(bin, 16, STRIPS * 2); let o = 16 + STRIPS * 8;
    const spots = (n) => { const s = new Uint16Array(bin, o, n * 4), p = new Float32Array(n * 3); o += n * 8; for (let i = 0; i < n; i++) { p[i * 3] = (s[i * 4] / 65535) * SP + LO; p[i * 3 + 1] = (s[i * 4 + 1] / 65535) * 24 - 1; p[i * 3 + 2] = (s[i * 4 + 2] / 65535) * ZSP + ZLO; } return new THREE.BufferAttribute(p, 3); };
    const part = (n) => { const s = new Int8Array(bin, o, n * 4); o += n * 4; return new THREE.InterleavedBufferAttribute(new THREE.InterleavedBuffer(s, 4), 3, 0, true); };
    const order = (n) => { const s = new Uint32Array(bin, o, n); o += n * 4; return new THREE.BufferAttribute(s, 1); };
    const g = new THREE.BufferGeometry(); g.setAttribute('position', spots(nv)); g.setAttribute('aN', part(nv)); g.setAttribute('aC', new THREE.BufferAttribute(new Uint8Array(bin, o, nv * 4), 4, true)); o += nv * 4; g.setIndex(order(ni));
    const l = new THREE.BufferGeometry(); l.setAttribute('position', spots(ov)); l.setAttribute('aN', part(ov)); l.setIndex(order(oi));
    // in seven strips across, so that what lies behind the eye isn't drawn
    [[g, mat], [l, ink]].forEach(([q, t], w) => { let from = 0; for (let k = 0; k < STRIPS; k++) { const n = cuts[w * STRIPS + k], ix = q.index.array.subarray(from, from + n); from += n; if (!n) continue; const h = new THREE.BufferGeometry(); for (const a of Object.keys(q.attributes)) h.setAttribute(a, q.attributes[a]); h.setIndex(new THREE.BufferAttribute(ix, 1)); const P = q.attributes.position.array, B = new THREE.Box3(), v = new THREE.Vector3(); for (let i = 0; i < n; i++) B.expandByPoint(v.fromArray(P, ix[i] * 3)); h.boundingSphere = B.getBoundingSphere(new THREE.Sphere()); scene.add(new THREE.Mesh(h, t)); } });
    tris = (ni + oi) / 3; ground.visible = false;
    on = true;
  });
  // how high the land is here: the ledges and every boulder's top, smooth between the map's dots (16 to a square)
  const G = { n: 2240, m: 2176, r0: -42, s0: -40, q: 16, unit: 0.016 }; let land = null;
  function height(x, y) {
    if (!on) return 0;
    const fx = (x - G.r0) * G.q, fy = (y - G.s0) * G.q, i = Math.floor(fx), j = Math.floor(fy); if (i < 0 || j < 0 || i >= G.n - 1 || j >= G.m - 1) return 0;
    const u = fx - i, v = fy - j, k = j * G.n + i; return ((land[k] * (1 - u) + land[k + 1] * u) * (1 - v) + (land[k + G.n] * (1 - u) + land[k + G.n + 1] * u) * v) * G.unit;
  }
  function update(p, yaw, more = []) {
    const e = p && p.e; if (!on || !e) return;
    [p, ...more].slice(0, SH).forEach((q, i) => { const g = height(q.e.x, q.e.y), up = Math.max(0, q.e.other ? (q.e.z || 0) - g : q.e.z || 0); u.uFt.value[i] = g; u.uSh.value[i].set(q.lieAt ? q.lieAt[0] : q.e.x, q.lieAt ? q.lieAt[1] : q.e.y, q.size * ((q.lieAt ? q.lieAt[2] : 0.28) - Math.min(0.08, up * 0.05)), Math.max(0.25, 1 - up * 0.5)); });
    for (let i = 1 + more.length; i < SH; i++) u.uSh.value[i].w = 0;
    u.uEye.value.set(e.x, e.y); u.uFwd.value.set(-Math.sin(yaw), -Math.cos(yaw));
  }
  const drop = () => 0;
  return { ready, update, drop, height, get brush() { return u.uCodex.value; }, get on() { return on; }, count: () => tris };
}
