// Kaede's super power (release 114): the light that goes with her attack_power move (made by Codex, GPTcode/3d/out/kaede_codex_attacks;
// the pictures too, GPTcode/art/power_fx). A lotus of light grows between her hands while petals gather, then it flies off to
// the mark the view is on (release 120) and bursts into a great blossom there, or on the first rock in its way; she may walk on meanwhile. It only
// shows; nothing is hurt by it. Whoever is near sees it, and the camera is left alone.
const DIR = '/static/draft-power/', V = 1, BURST = 1.3, FLY = 0.95, FAR = 12.5, ARC = 0.03, MOVE = 'attack_power';
// (release 168, the owner: "Increase the Super Attack width/area ... any target blocking its path or passing through it intercepts the attack") half the width
// of the way it goes along, and how far round the place it bursts (it was 1.75)
const LANE = 0.95, WIDE = 2.35;
// where the lotus is between her hands, thirty a second (her model's own measure: x, y, z, half width, how bright)
const HANDS = [[0.005,-0.025,0.105,0.067,0],[0.005,-0.032,0.098,0.067,0],[0.005,-0.062,0.073,0.067,0],[0.006,-0.098,0.042,0.067,0],[0.008,-0.122,0.035,0.067,0],[0.009,-0.157,0.044,0.067,0],[0.01,-0.194,0.047,0.067,0.044],[0.012,-0.208,0.053,0.067,0.137],[0.014,-0.219,0.063,0.067,0.22],[0.015,-0.23,0.086,0.068,0.281],[0.017,-0.234,0.122,0.072,0.343],[0.015,-0.222,0.166,0.078,0.406],[0.011,-0.197,0.208,0.085,0.469],[0.006,-0.154,0.247,0.094,0.531],[-0,-0.1,0.282,0.104,0.593],[-0.006,-0.041,0.306,0.114,0.652],[-0.009,0.014,0.319,0.126,0.709],[-0.01,0.054,0.325,0.137,0.763],[-0.011,0.085,0.328,0.148,0.813],[-0.012,0.119,0.329,0.159,0.859],[-0.013,0.154,0.33,0.169,0.899],[-0.013,0.188,0.33,0.178,0.934],[-0.014,0.218,0.331,0.185,0.962],[-0.014,0.242,0.332,0.191,0.983],[-0.015,0.259,0.337,0.194,0.996],[-0.015,0.265,0.344,0.196,1],[-0.015,0.256,0.358,0.196,0.999],[-0.015,0.233,0.38,0.196,0.995],[-0.015,0.201,0.408,0.196,0.989],[-0.015,0.163,0.44,0.196,0.982],[-0.015,0.125,0.475,0.196,0.974],[-0.015,0.09,0.512,0.196,0.966],[-0.015,0.064,0.55,0.196,0.958],[-0.014,0.042,0.595,0.196,0.951],[-0.011,0.02,0.652,0.196,0.945],[-0.007,0.004,0.717,0.196,0.941],[-0.001,0,0.785,0.196,0.94],[0.009,0.092,0.912,0.196,0.956],[0.009,0.23,1.087,0.196,0.984],[0.005,0.281,1.183,0.196,1]];

export function createPower({ THREE, scene, camera, maxAniso, land, drop, aim, onBurst, muzzle, inWay }) {
  const tex = {}, load = (n) => new Promise((ok, no) => new THREE.TextureLoader().load(`${DIR}${n}.webp?v=${V}`, (t) => { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = maxAniso; tex[n] = t; ok(); }, undefined, no));
  // a soft round glow
  { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'), g = x.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, 'rgba(255,252,236,.95)'); g.addColorStop(0.25, 'rgba(255,226,150,.62)'); g.addColorStop(0.55, 'rgba(255,168,196,.26)'); g.addColorStop(1, 'rgba(255,168,196,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); tex.glow = new THREE.CanvasTexture(c); tex.glow.colorSpace = THREE.SRGBColorSpace; }
  // a bubble, as her gun's shots are
  { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 8, 32, 32, 29); g.addColorStop(0, 'rgba(255,214,228,.16)'); g.addColorStop(0.62, 'rgba(255,150,186,.34)'); g.addColorStop(0.86, 'rgba(255,96,146,.82)'); g.addColorStop(0.96, 'rgba(226,44,92,.95)'); g.addColorStop(1, 'rgba(226,44,92,0)'); x.fillStyle = g; x.beginPath(); x.arc(32, 32, 29, 0, 7); x.fill(); x.lineCap = 'round'; x.strokeStyle = '#fff'; x.lineWidth = 5; x.beginPath(); x.arc(32, 32, 20, 3.5, 4.5); x.stroke(); tex.bubble = new THREE.CanvasTexture(c); tex.bubble.colorSpace = THREE.SRGBColorSpace; }
  let on = false, swarm = [];
  const ready = Promise.all(['lotus', 'blossom', 'ring', 'petal_a', 'petal_b', 'spark'].map(load)).then(() => { swarm = ['petal_a', 'petal_b', 'spark', 'bubble'].map(flock); on = true; });
  const rnd = (a, b) => a + Math.random() * (b - a), ease = (k) => 1 - (1 - k) ** 3, v = new THREE.Vector3(), w = new THREE.Vector3(), q = new THREE.Quaternion(), M = new THREE.Matrix4(), E = new THREE.Euler(), one = new THREE.Vector3();
  function sprite(t, order) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex[t], transparent: true, depthWrite: false, opacity: 0 })); s.renderOrder = order; scene.add(s); return s; }
  const flatGeo = new THREE.PlaneGeometry(1, 1); flatGeo.rotateX(-Math.PI / 2);
  function ring(lying) { const m = new THREE.Mesh(lying ? flatGeo : new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: tex.ring, transparent: true, depthWrite: false, opacity: 0, side: THREE.DoubleSide, polygonOffset: lying, polygonOffsetFactor: -4, polygonOffsetUnits: -8 })); m.renderOrder = 8; scene.add(m); return m; }
  // a picture spread over the ground, up and down its steps: how wide, how far turned
  const CUT = 28;
  function cloth(t, order = 7) { const g = new THREE.PlaneGeometry(1, 1, CUT, CUT), m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: tex[t], transparent: true, depthWrite: false, opacity: 0, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -20 })); m.renderOrder = order; m.frustumCulled = false; scene.add(m); return m; }
  function spread(m, x, z, wide, turn) { const P = m.geometry.attributes.position, c = Math.cos(turn) * wide, s = Math.sin(turn) * wide, n = CUT + 1, base = land(x, z); for (let i = 0; i < n * n; i++) { const a = (i % n) / CUT - 0.5, b = Math.floor(i / n) / CUT - 0.5, px = x + a * c - b * s, pz = z + a * s + b * c, l = land(px, pz); P.setXYZ(i, px, (l > base + 0.3 ? base : l) + 0.1 - drop(px, pz), pz); } P.needsUpdate = true; }
  const away = (...l) => { for (const o of l) if (o) { scene.remove(o); o.material.dispose(); } };
  // petals and twinkles: many of one picture, drawn at once
  function flock(t) {
    const n = 110, m = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: tex[t], transparent: true, depthWrite: false, side: THREE.DoubleSide, alphaTest: 0.02 }), n);
    m.count = 0; m.frustumCulled = false; m.renderOrder = 12; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); scene.add(m); return { m, n, list: [], flat: t === 'spark' || t === 'bubble' };
  }
  // one bit: where, which way, how long, how big; pull: the place it gathers to; fall: how it drops
  function bit(kind, x, y, z, vx, vy, vz, life, size, more = {}) { const f = swarm[kind === 'spark' ? 2 : kind === 'bubble' ? 3 : Math.random() < 0.5 ? 0 : 1]; if (f.list.length >= f.n) f.list.shift(); f.list.push({ x, y, z, vx, vy, vz, t: 0, life, size, a: rnd(0, 6.28), b: rnd(0, 6.28), s: rnd(2, 6) * (Math.random() < 0.5 ? -1 : 1), ...more }); }
  function bits(dt) {
    for (const f of swarm) {
      f.list = f.list.filter((p) => (p.t += dt) < p.life);
      f.list.forEach((p, i) => {
        if (p.to) { const k = p.t / p.life, r = p.r * (1 - ease(k)), a = p.a0 + p.turn * k; p.x = p.to.x + Math.cos(a) * r; p.z = p.to.z + Math.sin(a) * r; p.y = p.y0 + (p.to.y - p.y0) * k * k; }
        else { const d = Math.exp(-(p.drag || 0) * dt); p.vx *= d; p.vy = p.vy * d - (p.fall || 0) * dt; p.vz *= d; p.x += (p.vx + (p.fall ? Math.sin(p.t * 3 + p.b) * 0.35 : 0)) * dt; p.y += p.vy * dt; p.z += (p.vz + (p.fall ? Math.cos(p.t * 2.6 + p.a) * 0.35 : 0)) * dt; if (p.fall) { const g = land(p.x, p.z) + 0.03; if (p.y < g) { p.y = g; p.vx = p.vy = p.vz = 0; } } }
        const k = p.t / p.life, size = p.size * Math.min(1, k * 8) * Math.min(1, (1 - k) * 3.2);
        if (f.flat) { q.setFromAxisAngle(w.set(0, 0, 1), p.a + p.t * p.s * 0.4); q.premultiply(camera.quaternion); } else q.setFromEuler(E.set(p.a + p.t * p.s, p.b + p.t * p.s * 0.7, p.a * 2 + p.t * 1.5));
        M.compose(v.set(p.x, p.y - drop(p.x, p.z), p.z), q, one.setScalar(size)); f.m.setMatrixAt(i, M);
      });
      f.m.count = f.list.length; if (f.list.length) f.m.instanceMatrix.needsUpdate = true;
    }
  }
  const clearOf = (o) => { const d = camera.position.distanceTo(o); return Math.min(1, Math.max(0, (d - 0.9) / 2.2)); };      // thin air right in front of the camera
  const charges = new Map(), shots = [], blooms = [], lanes = [];
  // (release 168, the owner: "a trailing animation along the path ... so its travel lane, width, and forward momentum stay clearly readable"; and then
  // "on the ground is the subtle shadow of the super while it is traveling") behind the lotus a stream through the air, from the gun's mouth to the lotus
  // and as wide as what it catches: strands of pink silk, gold at the two sides, light rushing forward in them. On the ground under the lotus, only its soft shadow.
  const LN = 64, LM = 30, SN = 18;
  const gridGeo = (n, m) => { const g = new THREE.BufferGeometry(), c = (n + 1) * (m + 1), ix = []; g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(c * 3), 3)); g.setAttribute('k', new THREE.BufferAttribute(new Float32Array(c * 2), 2)); for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const a = i * (m + 1) + j; ix.push(a, a + 1, a + m + 2, a, a + m + 2, a + m + 1); } g.setIndex(ix); return g; };
  const VERT = 'attribute vec2 k; varying vec2 q; varying float near_; void main() { q = k; vec4 e = viewMatrix * vec4(position, 1.0); near_ = clamp((length(e.xyz) - 1.0) / 2.4, 0.0, 1.0); gl_Position = projectionMatrix * e; }';
  function makeStream() {
    const m = new THREE.Mesh(gridGeo(LN, LM), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uH: { value: 0 }, uT: { value: 0 }, uG: { value: -1 }, uO: { value: 1 }, uF: { value: 0.35 } }, vertexShader: VERT, fragmentShader: `
      varying vec2 q; varying float near_; uniform float uH, uT, uG, uO, uF;
      float hash(float n) { return fract(sin(n * 91.7) * 4375.5); }
      void main() {
        float d = q.x, back = max(uH - d, 0.0), run = d - uT * 11.0, u = abs(q.y), far_ = clamp(back / max(uH, 0.01), 0.0, 1.0);
        float a = q.y + (0.07 * sin(run * 0.8) + 0.03 * sin(run * 1.7 + q.y * 5.0)) * (1.0 - u * u);
        float s0 = (a * 0.5 + 0.5) * 9.0, id = floor(s0), m = abs(fract(s0) - 0.5) * 2.0, h = hash(id + 1.0);
        float thick = (0.55 + 0.45 * h) * (1.0 - 0.35 * far_) * (0.85 + 0.15 * sin(run * 0.9 + id * 2.4)), silk = (1.0 - smoothstep(0.0, thick + 0.15, m)) * (0.45 + 0.55 * hash(id + 7.0)), vein = 1.0 - smoothstep(0.0, thick * 0.34, m);
        float c = fract((d - uT * (13.0 + h * 6.0)) * 0.20 + h * 5.0), dart = smoothstep(0.55, 0.96, c) * smoothstep(0.0, 0.06, 1.0 - c) * (1.0 - smoothstep(0.10, 0.45, m));
        float edge = smoothstep(0.80, 0.93, u) * (1.0 - smoothstep(0.93, 1.0, u)), hot = exp(-back * 0.8);
        vec3 col = mix(vec3(0.98, 0.30, 0.58), vec3(1.0, 0.55, 0.74), h); col = mix(col, vec3(1.0, 0.97, 0.97), clamp(vein * silk * 0.45 + dart + hot * 0.25, 0.0, 1.0)); col = mix(col, vec3(1.0, 0.80, 0.40), clamp(edge * 0.75 + step(0.8, h) * silk * 0.55, 0.0, 1.0));
        float on = smoothstep(0.1 + 0.9 * h, 1.2 + 1.6 * h, d + 0.5) * smoothstep(0.0, uF, back) * smoothstep(uG, uG + 2.2, d) * (1.0 - smoothstep(0.86, 1.0, u));
        gl_FragColor = vec4(col, clamp((0.24 + 0.56 * silk + 0.10 * vein * silk + 0.42 * dart + 0.22 * edge) * (0.62 + 0.38 * exp(-back * 0.30)) * on * near_ * uO, 0.0, 0.92));
      }` }));
    m.renderOrder = 7; m.frustumCulled = false; scene.add(m); return m;
  }
  // how high it is seen to go, d squares along its way: the way it is aimed, but never so low that the ground cuts the lotus (measured once, smoothly)
  const WN = 48;
  function wayOf(s) {
    let w = []; for (let i = 0; i <= WN; i++) { const f = i / WN, d = s.far * f; w.push(Math.max(s.y0 + (s.to.y - s.y0) * f + s.far * ARC * Math.sin(Math.PI * f), land(s.x0 + s.dx * d, s.z0 + s.dz * d) + 0.66 * (1.15 + 0.75 * f) * Math.min(1, f * 5 + 0.4))); }
    for (let n = 0; n < 3; n++) w = w.map((y, i) => (i === 0 ? y : (w[Math.max(0, i - 2)] + w[Math.max(0, i - 1)] + y + w[Math.min(WN, i + 1)] + w[Math.min(WN, i + 2)]) / 5)); return w;
  }
  const wayY = (s, d) => { const k = Math.max(0, Math.min(WN - 1e-4, (d / Math.max(0.01, s.far)) * WN)), i = Math.floor(k); return s.way[i] + (s.way[i + 1] - s.way[i]) * (k - i); };
  // the stream, laid along the way from the gun to H squares out: a band of silk at the lotus's own height, its sides turned up, rippling
  function layStream(s, m, H, t) {
    const P = m.geometry.attributes.position, K = m.geometry.attributes.k;
    for (let i = 0; i <= LN; i++) {
      const d = (H * i) / LN, o = Math.min(1, d / 3.0), e = Math.min(1, (H - d) / 1.3), W = (0.12 + (LANE - 0.12) * o * o * (3 - 2 * o)) * (0.45 + 0.55 * Math.sqrt(Math.max(0, 1 - (1 - e) ** 2))), x = s.x0 + s.dx * d, z = s.z0 + s.dz * d, u = d / H, hang = Math.min(0.2, H * 0.04) * 4 * u * (1 - u), y = wayY(s, d) - hang - drop(x, z), amp = 0.045 * o;
      for (let j = 0; j <= LM; j++) { const a = (j / LM) * 2 - 1, n = i * (LM + 1) + j; P.setXYZ(n, x - s.dz * a * W, y - 0.15 * o + 0.42 * o * a * a + amp * Math.sin(d * 1.1 - t * 12 + a * 1.6), z + s.dx * a * W); K.setXY(n, d, a); }
    }
    P.needsUpdate = K.needsUpdate = true;
  }
  function makeShade() {
    const m = new THREE.Mesh(gridGeo(SN, SN), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -12, uniforms: { uO: { value: 0 } }, vertexShader: VERT, fragmentShader: 'varying vec2 q; uniform float uO; void main() { float r = length(vec2(q.x, q.y > 0.35 ? (q.y - 0.35) / 0.65 : (q.y - 0.35) / 1.35)); gl_FragColor = vec4(0.23, 0.12, 0.20, uO * pow(1.0 - smoothstep(0.0, 1.0, r), 1.15)); }' }));
    m.renderOrder = 5; m.frustumCulled = false; scene.add(m); return m;
  }
  // its shadow: rounder in front, drawn out behind
  function layShade(s, m, wide) {
    const P = m.geometry.attributes.position, K = m.geometry.attributes.k, base = land(s.x, s.z);
    for (let i = 0; i <= SN; i++) for (let j = 0; j <= SN; j++) { const a = (i / SN) * 2 - 1, b = (j / SN) * 2 - 1, al = (b - 0.35) * wide * 1.5, x = s.x + s.dx * al - s.dz * a * wide, z = s.z + s.dz * al + s.dx * a * wide, h = land(x, z), n = i * (SN + 1) + j; P.setXYZ(n, x, (h > base + 0.3 ? base : h) + 0.06 - drop(x, z), z); K.setXY(n, a, b); }
    P.needsUpdate = K.needsUpdate = true; return base;
  }
  // ribbons in the air, turned to whoever looks: pts are [x, y, z, age]
  const RN = 30;
  function ribbon(wide, tint, life) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(RN * 6), 3)); g.setAttribute('k', new THREE.BufferAttribute(new Float32Array(RN * 4), 2)); const ix = []; for (let i = 0; i < RN - 1; i++) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); g.setIndex(ix); g.setDrawRange(0, 0);
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uC: { value: new THREE.Color(tint) }, uO: { value: 1 } }, vertexShader: 'attribute vec2 k; varying vec2 q; void main() { q = k; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }', fragmentShader: 'varying vec2 q; uniform vec3 uC; uniform float uO; void main() { float a = 1.0 - abs(q.y), core = smoothstep(0.55, 0.95, a); gl_FragColor = vec4(mix(uC, vec3(1.0, 0.98, 0.94), core), uO * q.x * (0.75 * core + 0.55 * smoothstep(0.0, 0.6, a))); }' })); m.renderOrder = 9; m.frustumCulled = false; scene.add(m); return { m, wide, life, pts: [] }; }
  const R1 = new THREE.Vector3(), R2 = new THREE.Vector3(), R3 = new THREE.Vector3();
  function drawRibbon(r, dt) {
    for (const p of r.pts) p[3] += dt; while (r.pts.length && r.pts[0][3] > r.life) r.pts.shift(); while (r.pts.length > RN) r.pts.shift();
    const n = r.pts.length, P = r.m.geometry.attributes.position, K = r.m.geometry.attributes.k; if (n < 2) { r.m.geometry.setDrawRange(0, 0); return; }
    for (let i = 0; i < n; i++) { const p = r.pts[i], a = r.pts[Math.max(0, i - 1)], b = r.pts[Math.min(n - 1, i + 1)]; R1.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]); R2.set(p[0], p[1], p[2]).sub(camera.position); R3.crossVectors(R1, R2).normalize(); const k = (1 - p[3] / r.life), w2 = r.wide * (0.25 + 0.75 * k); P.setXYZ(i * 2, p[0] + R3.x * w2, p[1] + R3.y * w2, p[2] + R3.z * w2); P.setXYZ(i * 2 + 1, p[0] - R3.x * w2, p[1] - R3.y * w2, p[2] - R3.z * w2); K.setXY(i * 2, k, -1); K.setXY(i * 2 + 1, k, 1); }
    P.needsUpdate = K.needsUpdate = true; r.m.geometry.setDrawRange(0, (n - 1) * 6);
  }
  function trailOf(s) { s.trail = { s, stream: makeStream(), shade: makeShade(), tail: ribbon(LANE * 0.5, 0xff8fc0, 0.42), H: 0, t: 0, gone: 0, dots: 0 }; lanes.push(s.trail); }
  function stepTrail(s, dt) {      // while it flies
    const r = s.trail; r.H = Math.hypot(s.x - s.x0, s.z - s.z0); const up = wayY(s, r.H), y = up - drop(s.x, s.z); r.tail.pts.push([s.x, y, s.z, 0]);
    const g = layShade(s, r.shade, LANE * 1.3); r.shade.material.uniforms.uO.value = 0.62 * Math.min(1, s.t * 8) * Math.max(0.25, 1 - Math.max(0, up - g - 1) / 7);
    // petals and bubbles carried round in it
    r.dots += dt * 60; while (r.dots > 1) { r.dots--; const A = rnd(0, 6.28), R = LANE * rnd(0.55, 1), c = Math.cos(A), n = Math.sin(A), bk = rnd(0, 1.4), x = s.x - s.dx * bk - s.dz * c * R, z = s.z - s.dz * bk + s.dx * c * R, W = rnd(2, 3.5), F = rnd(2, 5); if (r.H < bk + 0.8) continue; bit(Math.random() < 0.8 ? 'petal' : 'bubble', x, up + n * R, z, s.dx * F + s.dz * n * W, c * W, s.dz * F - s.dx * n * W, rnd(0.45, 0.9), rnd(0.1, 0.2), { drag: 1.6, fall: 0.5 }); }
  }
  function stepLanes(dt) {
    for (let i = lanes.length - 1; i >= 0; i--) {
      const r = lanes[i], U = r.stream.material.uniforms; r.t += dt; U.uT.value = r.t; if (r.over) { r.gone += dt; r.shade.material.uniforms.uO.value *= Math.exp(-dt * 14); }
      const k = Math.min(1, r.gone / 0.42); U.uF.value = 0.35 + r.gone * 8; if (r.H > 0.3) layStream(r.s, r.stream, r.H, r.t); U.uH.value = r.H; U.uG.value = -2.2 + (r.H + 2.4) * k * k; U.uO.value = Math.min(1, r.t * 12) * (1 - Math.max(0, k - 0.6) / 0.4);
      drawRibbon(r.tail, dt);
      if (k >= 1) { for (const o of [r.stream, r.shade, r.tail.m]) { away(o); o.geometry.dispose(); } lanes.splice(i, 1); }
    }
  }
  // between her hands, while she gathers it
  function charge(p, t, dt) {
    let c = charges.get(p); if (!c) { c = { lotus: sprite('lotus', 11), glow: sprite('glow', 10), ring: ring(true), dots: 0, hands: new THREE.Vector3(), k: 1 }; charges.set(p, c); }
    c.gun = !!muzzle; const i = Math.min(HANDS.length - 1.001, t * 30), a = HANDS[Math.floor(i)], b = HANDS[Math.floor(i) + 1], k = i % 1, h = a.map((x, n) => x + (b[n] - x) * k);
    c.hands.set(h[0], h[1], h[2]); p.body.localToWorld(c.hands); c.unit = p.body.getWorldScale(v).x;
    // (release 137, the owner: "Kaedes super attack should also come from that gun") it gathers at the gun's mouth, and grows there
    if (muzzle) { const there = muzzle(p, w); if (there) { const g = Math.min(1, Math.max(0, (t - 0.5) / 0.62)), r = 0.03 + 0.15 * g * g; h[3] = r; h[4] = Math.min(1, g * 2.2); v.copy(aim(p)).sub(w).normalize(); c.hands.copy(w).addScaledVector(v, r * 0.75 * c.unit); } else { h[4] = 0; } }
    const e = p.e, up = e.other ? e.z || 0 : e.up || 0, sink = drop(e.x, e.y), full = Math.min(1, t / 0.75), beat = 1 + 0.07 * Math.sin(t * 26);
    c.lotus.position.copy(c.hands); c.lotus.scale.setScalar(((2 * h[3]) / 0.64) * c.unit * beat); c.lotus.material.opacity = h[4];
    c.glow.position.copy(c.hands).addScaledVector(camera.getWorldDirection(w), 0.6); c.glow.scale.setScalar((c.gun ? 0.35 + 1.15 * h[4] * full : 0.6 + 2.0 * full) * beat); c.glow.material.opacity = 0.8 * (c.gun ? h[4] : full);
    c.ring.position.set(e.x, up + 0.035 - sink, e.y); c.ring.rotation.y = -t * 5; c.ring.scale.setScalar(0.5 + 1.7 * ease(full)); c.ring.material.opacity = Math.min(1, full * 1.3) * Math.min(1, (BURST - t) * 8);
    c.dots += c.gun && t < 0.45 ? 0 : dt * 60;
    while (c.dots > 1) { c.dots--; const A = rnd(0, 6.28), to = { x: c.hands.x, y: c.hands.y + sink, z: c.hands.z };
      if (Math.random() < 0.62) bit('petal', 0, 0, 0, 0, 0, 0, rnd(0.4, 0.7), rnd(0.07, 0.13), { to, r: rnd(0.7, 1.4), a0: A, turn: rnd(2.2, 3.6), y0: up + rnd(0.1, 1.7) });
      else if (Math.random() < 0.5) bit('bubble', 0, 0, 0, 0, 0, 0, rnd(0.35, 0.6), rnd(0.08, 0.16), { to, r: rnd(0.5, 1.1), a0: A, turn: rnd(-3, -1.5), y0: up + rnd(0.2, 1.5) });
      else bit('spark', e.x + Math.cos(A) * rnd(0.35, 0.8), up + rnd(0, 0.3), e.y + Math.sin(A) * rnd(0.35, 0.8), 0, rnd(1.2, 2.6), 0, rnd(0.4, 0.75), rnd(0.07, 0.16)); }
  }
  function fire(p, c) {
    const at = aim(p), foot = at.foot && { ...at.foot }, to = at.clone(), d = w.set(to.x - c.hands.x, 0, to.z - c.hands.z); d.normalize();
    const s = { x: c.hands.x, y: c.hands.y + drop(c.hands.x, c.hands.z), z: c.hands.z, dx: d.x, dz: d.z, t: 0, dots: 0, lotus: c.lotus, glow: c.glow, flash: sprite('spark', 13), hoop: ring(false), at: c.hands.clone() };
    s.x0 = s.x; s.y0 = s.y; s.z0 = s.z; s.by = p; s.to = to; s.foot = foot || s.to; s.far = Math.hypot(to.x - s.x, to.z - s.z); s.fly = FLY * Math.min(1.7, Math.max(0.5, s.far / FAR)); s.hoop.position.copy(s.at); s.hoop.rotation.y = Math.atan2(d.x, d.z); s.flash.position.copy(s.at); s.way = wayOf(s); away(c.ring); charges.delete(p); shots.push(s); trailOf(s);
    s.gun = c.gun; if (s.gun) for (let i = 0; i < 12; i++) { const A = rnd(0, 6.28), r = rnd(0.5, 2.2); bit('bubble', s.x, s.y, s.z, d.x * rnd(2, 6) + Math.cos(A) * r * -d.z, Math.sin(A) * r, d.z * rnd(2, 6) + Math.cos(A) * r * d.x, rnd(0.35, 0.8), rnd(0.1, 0.22), { drag: 2.6 }); }
    for (let i = 0; i < 14; i++) { const A = rnd(0, 6.28), r = rnd(1, 3); bit('petal', s.x, s.y, s.z, d.x * rnd(1, 4) + Math.cos(A) * r * -d.z, Math.sin(A) * r, d.z * rnd(1, 4) + Math.cos(A) * r * d.x, rnd(0.5, 1), rnd(0.08, 0.14), { drag: 2.2, fall: 0.8 }); }
  }
  // (release 120, the owner's drawing) the hit in the middle, on whoever stands there; the blossom open above them; and round
  // their feet the area of damage, alive: its edge turning, waves running out through it, petals and light spiralling up from it
  const LAST = 1.9, clip = (x) => Math.min(1, Math.max(0, x));
  function burst(s) {
    away(s.lotus, s.glow); s.lotus = s.glow = null;     const there = s.t >= s.fly, x = there ? s.foot.x : s.x, z = there ? s.foot.z : s.z, g = land(x, z), size = Math.min(1.6, Math.max(1.15, Math.hypot(s.x - s.x0, s.z - s.z0) / 6.5)); if (s.trail) s.trail.over = true;
    const b = { x: s.x, y: s.y, z: s.z, t: 0, size, up: 1.55 * size, flower: sprite('blossom', 11), glow: sprite('glow', 10), hit: sprite('spark', 13), turn: rnd(-0.3, 0.3), dots: 0, cx: x, cz: z, g, r: WIDE * size, cloths: null }; blooms.push(b); if (onBurst) onBurst(s.x, s.z, s.by, x, z, b.r);
    if (b.y - g < 3.2) { const c = { shine: cloth('glow', 6), bed: cloth('blossom', 7), edge: cloth('ring', 8), w1: cloth('ring', 8), w2: cloth('ring', 8), w3: cloth('ring', 8) }; c.shine.material.color.set(0xff86c4); b.cloths = c; }
    for (let i = 0; i < 46; i++) { const A = rnd(0, 6.28), u = rnd(-0.6, 1), r = Math.sqrt(1 - u * u), f = rnd(1.5, 6) * size; bit('petal', b.x, b.y + b.up, b.z, Math.cos(A) * r * f, u * f, Math.sin(A) * r * f, rnd(1.3, 2.4), rnd(0.1, 0.22), { drag: 2.2, fall: 1.5 }); }
    for (let i = 0; i < 30; i++) { const A = rnd(0, 6.28), u = rnd(-0.7, 1), r = Math.sqrt(1 - u * u), f = rnd(2, 6) * size; bit('spark', b.x, b.y, b.z, Math.cos(A) * r * f, u * f, Math.sin(A) * r * f, rnd(0.35, 0.8), rnd(0.15, 0.4), { drag: 2.8 }); }
  }
  function update(people, dt) {
    if (!on) return;
    for (const p of people) {
      const act = p.body && p.acts && p.acts[MOVE], t = act && p.hit && p.hit.mv === MOVE ? p.hit.t : -1, c = charges.get(p);
      if (t >= 0 && t < BURST) charge(p, t, dt);
      else if (c && t >= BURST) fire(p, c);
    }
    for (const [p, c] of charges) if (!(p.hit && p.hit.mv === MOVE && people.includes(p))) { c.k -= dt * 5; for (const o of [c.lotus, c.glow, c.ring]) o.material.opacity *= Math.max(0, c.k); if (c.k <= 0) { away(c.lotus, c.glow, c.ring); charges.delete(p); } }
    for (let i = shots.length - 1; i >= 0; i--) {
      const s = shots[i]; s.t += dt;
      if (s.lotus) {
        const k = Math.min(1, s.t / s.fly), go = 0.25 * k + 0.75 * (k - (k * k) / 2) * 2, size = 1.15 + 0.75 * k, px = s.x, py = s.y, pz = s.z; s.x = s.x0 + (s.to.x - s.x0) * go; s.z = s.z0 + (s.to.z - s.z0) * go; s.y = s.y0 + (s.to.y - s.y0) * go + s.far * ARC * Math.sin(Math.PI * go);
        const y = wayY(s, Math.hypot(s.x - s.x0, s.z - s.z0)) - drop(s.x, s.z); s.lotus.position.set(s.x, y, s.z); s.lotus.scale.setScalar(size / 0.64); s.lotus.material.opacity = clearOf(s.lotus.position); s.lotus.material.rotation = Math.sin(s.t * 14) * 0.12; s.glow.position.copy(s.lotus.position); { const D = camera.position.distanceTo(s.lotus.position), n = Math.min(0.6, D * 0.2); s.lotus.position.lerp(camera.position, n / D); s.lotus.scale.multiplyScalar(1 - n / D); } s.glow.scale.setScalar(size * 2.6); s.glow.material.opacity = 0.85 * s.lotus.material.opacity;
        s.dots += dt * 80; while (s.dots > 1) { s.dots--; const j = () => rnd(-0.25, 0.25) * size; if (s.gun && Math.random() < 0.28) { const A = s.t * 22 + rnd(0, 0.6), R = 0.42 * size; bit('bubble', s.x - s.dz * Math.cos(A) * R, s.y + Math.sin(A) * R, s.z + s.dx * Math.cos(A) * R, 0, rnd(0.1, 0.4), 0, rnd(0.4, 0.8), rnd(0.12, 0.26)); } else if (Math.random() < 0.6) bit('petal', s.x + j(), s.y + j(), s.z + j(), rnd(-0.8, 0.8), rnd(-0.4, 1), rnd(-0.8, 0.8), rnd(0.7, 1.4), rnd(0.08, 0.16), { drag: 1, fall: 1.1 }); else bit('spark', s.x + j(), s.y + j(), s.z + j(), rnd(-1, 1), rnd(-1, 1), rnd(-1, 1), rnd(0.25, 0.55), rnd(0.1, 0.24), { drag: 2 }); }
        stepTrail(s, dt);
        // whoever stands in the way, or crosses it: it stops on them, and bursts there
        let hit = null; if (inWay) for (let n = Math.max(1, Math.ceil(Math.hypot(s.x - px, s.z - pz) / 0.15)), j = 1; j <= n && !hit; j++) { const f = j / n; hit = inWay(s.by, px + (s.x - px) * f, py + (s.y - py) * f, pz + (s.z - pz) * f, LANE); }
        if (hit) { s.x = hit.x; s.y = hit.y; s.z = hit.z; s.t = Math.min(s.t, s.fly - 1e-6); s.lotus.position.set(s.x, s.y - drop(s.x, s.z), s.z); s.trail.H = Math.hypot(s.x - s.x0, s.z - s.z0); burst(s); }
        else if (k >= 1 || (s.t > 0.06 && land(s.x + s.dx * 0.3, s.z + s.dz * 0.3) > s.y + 0.1)) burst(s);
      }
      const f = s.t / 0.22, h = s.t / 0.4; s.flash.scale.setScalar(0.4 + 2.4 * ease(Math.min(1, f))); s.flash.material.opacity = Math.max(0, 1 - f) * clearOf(s.flash.position); s.hoop.scale.setScalar(0.3 + 2.1 * ease(Math.min(1, h))); s.hoop.material.opacity = Math.max(0, 1 - h) * clearOf(s.hoop.position);
      if (!s.lotus && h > 1) { away(s.flash, s.hoop); s.hoop.geometry.dispose(); shots.splice(i, 1); }
    }
    for (let i = blooms.length - 1; i >= 0; i--) {
      const b = blooms[i]; b.t += dt; const k = ease(clip(b.t / 0.25)), out = clip((b.t - 1.05) / 0.6), size = (0.5 + 1.75 * k) * (1 + 0.06 * b.t) * b.size;
      b.flower.position.set(b.x, b.y + b.up * k - drop(b.x, b.z), b.z); b.flower.scale.setScalar(size); b.flower.material.rotation = b.turn + b.t * 0.25; b.flower.material.opacity = (1 - out) * clearOf(b.flower.position);
      b.glow.position.copy(b.flower.position); b.glow.scale.setScalar((2 + 3 * k) * b.size); b.glow.material.opacity = Math.max(0, 1 - b.t / 0.9) * clearOf(b.glow.position);
      const h = clip(b.t / 0.4); b.hit.position.set(b.x, b.y - drop(b.x, b.z), b.z).addScaledVector(camera.getWorldDirection(w), -0.3); b.hit.scale.setScalar((0.4 + 1.5 * ease(h)) * b.size); b.hit.material.rotation = b.t * 0.8; b.hit.material.opacity = (1 - h * h) * clearOf(b.hit.position);
      if (b.cloths) {
        const c = b.cloths, r = ease(clip(b.t / 0.3)), f = clip(b.t * 12) * (1 - clip((b.t - 1.35) / 0.5)), W = 2 * b.r, beat = 0.5 + 0.5 * Math.cos(b.t * 15);
        spread(c.shine, b.cx, b.cz, W * 1.35 * r, 0); c.shine.material.opacity = f * (0.75 + 0.25 * beat);
        spread(c.bed, b.cx, b.cz, W * (0.72 + 0.06 * beat) * r, b.t * 0.9); c.bed.material.opacity = f * 0.8;
        spread(c.edge, b.cx, b.cz, W * 1.12 * r, -b.t * 2.4); c.edge.material.opacity = f;
        [c.w1, c.w2, c.w3].forEach((m, n) => { const q = b.t - n * 0.38, e = clip(q / 0.55); if (q <= 0 || e >= 1) { m.material.opacity = 0; return; } spread(m, b.cx, b.cz, W * (0.15 + 1.15 * ease(e)), q * 2 + n); m.material.opacity = (1 - e) * 0.95; });
        b.dots += dt * 70 * f; while (b.dots > 1) { b.dots--; const A = rnd(0, 6.28), R = b.r * (Math.random() < 0.6 ? rnd(0.85, 1) : Math.sqrt(Math.random())) * r, x = b.cx + Math.cos(A) * R, z = b.cz + Math.sin(A) * R, v2 = rnd(0.8, 1.8), gy = land(x, z) + 0.1; if (Math.random() < 0.55) bit('petal', x, gy, z, Math.sin(A) * v2, rnd(1.3, 2.8), -Math.cos(A) * v2, rnd(0.6, 1.1), rnd(0.09, 0.17), { drag: 0.9 }); else bit('spark', x, gy, z, 0, rnd(1.4, 3.2), 0, rnd(0.4, 0.8), rnd(0.12, 0.28)); }
      }
      if (b.t > LAST) { const c = b.cloths ? Object.values(b.cloths) : []; for (const o of c) o.geometry.dispose(); away(b.flower, b.glow, b.hit, ...c); blooms.splice(i, 1); }
    }
    stepLanes(dt); bits(dt);
  }
  return { ready, update, count: () => ({ charges: charges.size, shots: shots.length, blooms: blooms.length, bits: swarm.reduce((n, f) => n + f.list.length, 0) }) };
}
