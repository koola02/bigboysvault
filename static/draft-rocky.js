// The Draft Game's rocky floor: one solid piece, the ground and every boulder on it (GPTcode/3d/out/rocky_claude: rocks.py made it,
// rocky_floor.blend shows it). Half the ground is Claude's drawing, in its own colour, with its cracks; half is Codex's, toned
// down, on plates a small step higher. Every patch lies turned to another part of the drawing, so nothing repeats. The boulders are walls (walls.json):
// nobody walks through them, and the camera stays in front of them. Nothing moves. The land falls away with distance as the
// meadow does (draft-grass.js), so it makes its own horizon.
const DIR = '/static/draft-rocky/', V = 1, LO = -70.5, SP = 200;
// where the rocks are: a third of the map, the middle and a little to the south-east. Under 0 among the rocks, over 0 out on the grass
export const bd = (x, y) => { x -= 38; y -= 38; const a = Math.atan2(y, x); return Math.hypot(x, y) - 45.2 * (1 + 0.09 * Math.sin(2 * a + 1) + 0.07 * Math.sin(3 * a + 2.3) + 0.045 * Math.sin(5 * a + 0.7)); };
export const BD = `float bd(vec2 p) { p -= vec2(38.0); float a = atan(p.y, p.x); return length(p) - 45.2 * (1.0 + 0.09 * sin(2.0 * a + 1.0) + 0.07 * sin(3.0 * a + 2.3) + 0.045 * sin(5.0 * a + 0.7)); }`;
const DROP = `vec3 sink(vec3 p) { p.y -= 0.0038 * pow(max(0.0, dot(p.xz - uEye, uFwd) - 3.0), 2.0); return p; }`;

export function createRocky({ THREE, scene, ground, maxAniso }) {
  const SH = 10, u = { uSh: { value: Array.from({ length: SH }, () => new THREE.Vector4(0, 0, 1, 0)) }, uEye: { value: new THREE.Vector2(28.5, 33) }, uFwd: { value: new THREE.Vector2(0, -1) }, uCodex: { value: null }, uMine: { value: null }, uCracks: { value: null }, uMap: { value: null }, uGrass: { value: null } };
  let on = false, tris = 0, walls = [];
  const picture = (name, o = {}) => new Promise((ok, no) => new THREE.TextureLoader().load(`${DIR}${name}.webp?v=${V}`, (t) => { t.colorSpace = THREE.NoColorSpace; t.anisotropy = maxAniso; t.wrapS = t.wrapT = o.clamp ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping; ok(t); }, undefined, no));
  const got = (r) => { if (!r.ok) throw new Error('rocky floor'); return r; };
  const mat = new THREE.ShaderMaterial({ uniforms: u, side: THREE.DoubleSide,
    vertexShader: `attribute vec3 aN; attribute vec4 aC; varying vec3 vP, vN; varying vec4 vC; varying float vD; uniform vec2 uEye, uFwd; ${DROP}
      void main() { vP = position; vN = aN; vC = aC; vec4 m = viewMatrix * vec4(sink(position), 1.0); vD = -m.z; gl_Position = projectionMatrix * m; }`,
    fragmentShader: `varying vec3 vP, vN; varying vec4 vC; varying float vD; uniform sampler2D uCodex, uMine, uCracks, uMap, uGrass; ${BD} uniform vec4 uSh[${SH}];
      vec2 h2(vec2 p) { vec3 q = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973)); q += dot(q, q.yzx + 33.33); return fract((q.xx + q.yz) * q.zy); }
      void main() {
        vec3 c; float kind = vC.a * 2.55, green = 0.0;
        vec2 p = vP.xz; float out_ = bd(p); if (kind < 0.5 && out_ > 9.5) discard;
        vec4 m = texture2D(uMap, (p + 70.0) / 196.0);
        if (kind > 1.5) c = vC.rgb;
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
            B = mix(B, vec3(0.60, 0.395, 0.28), crk * (1.0 - smoothstep(-px, px, f))); B = mix(B, vec3(0.20, 0.135, 0.15), crk * (1.0 - smoothstep(-px, px, d)) * (1.0 - 0.35 * far));
          }
          c = mix(A, B, a);
          if (out_ > -9.0 && vP.y < 0.08) {      // where the rocks end: bare earth first in tufts, then the meadow itself, over some fifteen steps
            vec2 gu = vec2((28.5 - p.x) / 3.088235 + 0.46, (p.y - 33.0) / 3.088235 + 0.5); vec3 gr = texture2D(uGrass, gu).rgb;
            float edge = out_ + (m.g - 0.5) * 8.0 + (m.b - 0.5) * 6.0 + (grain - 0.54) * 7.0, leaf = (0.62 - gr.g) * 5.0;      // the dark drawn tufts reach furthest into the bare earth
            vec3 dry = mix(c, vec3(0.70, 0.66, 0.36), 0.75); c = mix(c, dry, smoothstep(-5.5, 1.5, edge)); green = smoothstep(-0.55, 0.55, edge + leaf);
            c = mix(c, gr, green);
          }
          float s = (m.r - 0.5) * 1.53, sx = max(0.012, (fwidth(p.x) + fwidth(p.y)) * 0.5); c *= mix(vec3(1.0), vec3(0.64, 0.53, 0.60), smoothstep(-sx, sx, s));
        }
        if (vP.y < 0.5) { float k = 0.0; for (int i = 0; i < ${SH}; i++) if (uSh[i].w > 0.0) k = max(k, uSh[i].w * (1.0 - smoothstep(0.86, 1.0, length((p - uSh[i].xy) / uSh[i].z)))); c *= mix(vec3(1.0), mix(vec3(0.60, 0.50, 0.57), vec3(0.40, 0.56, 0.46), green), k); }
        c = mix(c, vec3(0.91, 0.76, 0.62), (1.0 - green) * 0.30 * smoothstep(12.0, 44.0, vD));
        gl_FragColor = vec4(c, 1.0);
      }` });
  const ink = new THREE.ShaderMaterial({ uniforms: u, side: THREE.BackSide,
    vertexShader: `attribute vec3 aN; uniform vec2 uEye, uFwd; ${DROP} void main() { vec4 m = viewMatrix * vec4(sink(position), 1.0); float w = clamp(-m.z * 0.0010, 0.0022, 0.016); gl_Position = projectionMatrix * viewMatrix * vec4(sink(position + aN * w), 1.0); }`,
    fragmentShader: `void main() { gl_FragColor = vec4(0.30, 0.20, 0.19, 1.0); }` });
  const ready = Promise.all([picture('codex'), picture('mine'), picture('cracks'), picture('map', { clamp: 1 }), new Promise((ok, no) => new THREE.TextureLoader().load('/static/draft-grass/ground.webp?v=1', (t) => { t.colorSpace = THREE.NoColorSpace; t.anisotropy = maxAniso; t.wrapS = t.wrapT = THREE.RepeatWrapping; ok(t); }, undefined, no)), fetch(`${DIR}rocky.bin?v=${V}`).then(got).then((r) => r.arrayBuffer()), fetch(`${DIR}walls.json?v=${V}`).then(got).then((r) => r.json()), new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = `${DIR}plates.png?v=${V}`; })]).then(([a, b, c, d, gt, bin, w, pl]) => {
    u.uGrass.value = gt;
    { const q = document.createElement('canvas'); q.width = q.height = G.n; const x = q.getContext('2d', { willReadFrequently: true }); x.drawImage(pl, 0, 0); const r = x.getImageData(0, 0, G.n, G.n).data; plate = new Uint8Array(G.n * G.n); for (let i = 0; i < plate.length; i++) plate[i] = r[i * 4] > 127 ? 1 : 0; }
    u.uCodex.value = a; u.uMine.value = b; u.uCracks.value = c; u.uMap.value = d; d.generateMipmaps = false; d.minFilter = THREE.LinearFilter; d.flipY = a.flipY = b.flipY = c.flipY = false;
    for (const t of [a, b, c, d]) t.needsUpdate = true;
    const [nv, ni, ov, oi] = new Uint32Array(bin, 0, 4); let o = 16;
    const spots = (n) => { const s = new Uint16Array(bin, o, n * 4), p = new Float32Array(n * 3); o += n * 8; for (let i = 0; i < n; i++) { p[i * 3] = (s[i * 4] / 65535) * SP + LO; p[i * 3 + 1] = (s[i * 4 + 1] / 65535) * 24 - 1; p[i * 3 + 2] = (s[i * 4 + 2] / 65535) * SP + LO; } return new THREE.BufferAttribute(p, 3); };
    const part = (n) => { const s = new Int8Array(bin, o, n * 4); o += n * 4; return new THREE.InterleavedBufferAttribute(new THREE.InterleavedBuffer(s, 4), 3, 0, true); };
    const order = (n) => { const s = new Uint32Array(bin, o, n); o += n * 4; return new THREE.BufferAttribute(s, 1); };
    const g = new THREE.BufferGeometry(); g.setAttribute('position', spots(nv)); g.setAttribute('aN', part(nv)); g.setAttribute('aC', new THREE.BufferAttribute(new Uint8Array(bin, o, nv * 4), 4, true)); o += nv * 4; g.setIndex(order(ni));
    const l = new THREE.BufferGeometry(); l.setAttribute('position', spots(ov)); l.setAttribute('aN', part(ov)); l.setIndex(order(oi));
    for (const [q, t] of [[g, mat], [l, ink]]) { const x = new THREE.Mesh(q, t); x.frustumCulled = false; scene.add(x); }
    tris = (ni + oi) / 3; ground.visible = false;
    walls = w.map(([h, ...f]) => { const pts = []; let cx = 0, cy = 0; for (let i = 0; i < f.length; i += 2) { pts.push([f[i], f[i + 1]]); cx += f[i]; cy += f[i + 1]; } cx /= pts.length; cy /= pts.length;
      const e = pts.map((p, i) => { const q = pts[(i + 1) % pts.length]; let nx = q[1] - p[1], ny = p[0] - q[0]; const L = Math.hypot(nx, ny) || 1; nx /= L; ny /= L; if (nx * (p[0] - cx) + ny * (p[1] - cy) < 0) { nx = -nx; ny = -ny; } return [nx, ny, nx * p[0] + ny * p[1]]; });
      return { h, e, cx, cy, r: Math.max(...pts.map((p) => Math.hypot(p[0] - cx, p[1] - cy))) }; });
    on = true;
  });
  // how high the ground is here: Codex's plates lie a step up, with a short slope so nobody jumps at their edge
  const G = { n: 1120, r0: -42, span: 140, e: 0.15 }; let plate = null;
  function height(x, y) {
    if (!on || !plate) return 0;
    let k = 0; for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) { const i = Math.round(((x + a * 0.07 - G.r0) / G.span) * G.n), j = Math.round(((y + b * 0.07 - G.r0) / G.span) * G.n); if (i >= 0 && j >= 0 && i < G.n && j < G.n && plate[j * G.n + i]) k++; }
    return (k / 25) * G.e;
  }
  // how far a spot is inside (under 0) or outside a wall, and which way out is nearest
  const reach = (w, x, y) => { let d = -1e9, n = null; for (const e of w.e) { const k = e[0] * x + e[1] * y - e[2]; if (k > d) { d = k; n = e; } } return [d, n]; };
  function push(e, r = 0.26) {
    if (!on) return;
    for (let t = 0; t < 4; t++) { let moved = false; for (const w of walls) { if (Math.hypot(e.x - w.cx, e.y - w.cy) > w.r + r) continue; const [d, n] = reach(w, e.x, e.y); if (d < r) { e.x += n[0] * (r - d + 1e-4); e.y += n[1] * (r - d + 1e-4); moved = true; } } if (!moved) return; }
  }
  // the camera never goes into a boulder: it stops just in front, on the line from the player to where it would be
  function clear(camera, e, head) {
    if (!on || !e) return;
    const c = camera.position, dx = c.x - e.x, dy = c.y - head, dz = c.z - e.y, n = 28, near = walls.filter((w) => Math.hypot(w.cx - e.x, w.cy - e.y) < w.r + Math.hypot(dx, dz) + 0.6);
    for (let i = 4; i <= n; i++) { const k = i / n, x = e.x + dx * k, y = head + dy * k, z = e.y + dz * k; for (const w of near) if (y < w.h + 0.15 && reach(w, x, z)[0] < 0.18) { const q = (i - 1) / n; c.set(e.x + dx * q, head + dy * q, e.y + dz * q); return; } }
  }
  function update(p, yaw, more = []) {
    const e = p && p.e; if (!on || !e) return;
    [p, ...more].slice(0, SH).forEach((q, i) => { const up = q.e.z || 0; u.uSh.value[i].set(q.e.x, q.e.y, q.size * (0.28 - Math.min(0.08, up * 0.05)), Math.max(0.25, 1 - up * 0.5)); });
    for (let i = 1 + more.length; i < SH; i++) u.uSh.value[i].w = 0;
    u.uEye.value.set(e.x, e.y); u.uFwd.value.set(-Math.sin(yaw), -Math.cos(yaw));
  }
  const drop = (x, y) => (on ? 0.0038 * Math.max(0, (x - u.uEye.value.x) * u.uFwd.value.x + (y - u.uEye.value.y) * u.uFwd.value.y - 3) ** 2 : 0);
  return { ready, update, drop, push, clear, height, get on() { return on; }, count: () => tris };
}
