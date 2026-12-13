// Sora's killer instinct (release 169, the owner, 10 Dec 2026): for five seconds from her Super a dark, deep red aura stands up round her
// ("scary aura round her"), her basic attack is quicker and harder by a fifth (draft-3d.js, draft-game.js read `fury`), and while her cat holds
// somebody their life runs out of them, across to her ("blood-draining").
import { tune } from '/static/draft-tune.js?v=201';
export const FURY = { get secs() { return tune('c.felis.drain', 5); }, from: 0.2, get more() { return 1 + tune('c.felis.fury', 20) / 100; } };
const MOVE = 'attack_power';
export function createFury({ THREE, scene, camera, drop, catOf }) {
  const on = new Map(), rnd = (a, b) => a + Math.random() * (b - a), mid = (x) => Math.min(1, Math.max(0, x));
  const geo = new THREE.PlaneGeometry(1, 1), lay = new THREE.PlaneGeometry(1, 1); geo.translate(0, 0.5, 0); lay.rotateX(-Math.PI / 2);
  const noise = 'float h(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); } float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1.0, 0.0)), f.x), mix(h(i + vec2(0.0, 1.0)), h(i + vec2(1.0, 1.0)), f.x), f.y); } float fb(vec2 p) { return 0.52 * n(p) + 0.30 * n(p * 2.1 + 7.0) + 0.18 * n(p * 4.3 + 3.0); }';
  const vs = 'varying vec2 q; void main() { q = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';
  // the aura: black in the heart of it, deep red at its edge, its tongues licking upwards. `uF`: the thin part in front of her
  const fs = `varying vec2 q; uniform float uT, uO, uF; ${noise}
void main() { vec2 p = vec2((q.x - 0.5) * 2.0, q.y); float w = fb(vec2(p.x * 2.2 + uF * 9.0 + 0.35 * sin(p.y * 5.0 - uT * 4.0), p.y * 3.4 - uT * 2.6)), w2 = fb(vec2(p.x * 6.0 - uF * 4.0, p.y * 7.0 - uT * 5.0));
 float prof = p.y < 0.62 ? mix(0.44, 0.36, p.y / 0.62) * smoothstep(-0.16, 0.12, p.y) : 0.36 * sqrt(max(0.0, 1.0 - (p.y - 0.62) / 0.24)), reach = mix(0.10, 0.78, smoothstep(0.0, 0.8, p.y)); float d = prof - abs(p.x) * (1.0 + 0.35 * p.y) + (w - 0.52) * reach * 1.5 + (w2 - 0.5) * reach * 0.55 - smoothstep(0.80, 1.0, p.y) * 0.6 - smoothstep(0.82, 1.0, abs(p.x));
 float ink = smoothstep(0.0, 0.016, d), deep = smoothstep(0.018, 0.034, d), fire = smoothstep(0.05, 0.062, d) * (1.0 - smoothstep(0.085, 0.13, d)), core = smoothstep(0.10, 0.22, d);
 vec3 c = mix(vec3(0.05, 0.0, 0.015), vec3(0.42, 0.006, 0.04), deep); c = mix(c, vec3(0.90, 0.07, 0.11), fire); c = mix(c, vec3(0.06, 0.0, 0.02), core);
 float o = ink * mix(0.92, 0.34 + 0.25 * smoothstep(0.5, 0.7, w2), core) * smoothstep(0.0, 0.05, p.y); o = mix(o, ink * (1.0 - core) * 0.55 * smoothstep(0.50, 0.62, w), uF); gl_FragColor = vec4(c, uO * o); }`;
  const fr = `varying vec2 q; uniform float uT, uO; ${noise} void main() { vec2 p = (q - 0.5) * 2.0; float r = length(p), A = atan(p.y, p.x), w = fb(vec2(A * 1.9, r * 3.0 - uT * 1.6)) * smoothstep(3.14, 2.6, abs(A)) + 0.5 * smoothstep(2.6, 3.14, abs(A)); float d = 0.66 - r + (w - 0.5) * 0.5; float a = smoothstep(0.0, 0.25, d), rim = smoothstep(0.0, 0.06, d) * (1.0 - smoothstep(0.08, 0.28, d)); gl_FragColor = vec4(mix(vec3(0.03, 0.0, 0.015), vec3(0.55, 0.015, 0.06), rim), uO * a * 0.62); }`;
  const mat = (f, more = {}) => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uT: { value: rnd(0, 20) }, uO: { value: 0 }, uF: { value: 0 } }, vertexShader: vs, fragmentShader: f, ...more });
  const mesh = (g, m, order) => { const o = new THREE.Mesh(g, m); o.renderOrder = order; o.frustumCulled = false; scene.add(o); return o; };
  function make() { const a = { back: mesh(geo, mat(fs), 4), front: mesh(geo, mat(fs), 12), ring: mesh(lay, mat(fr, { polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -12 }), 3), k: 0, t: 0 }; a.front.material.uniforms.uF.value = 1; return a; }
  function put(a) { for (const o of [a.back, a.front, a.ring]) { scene.remove(o); o.material.dispose(); } }
  // the drops that run from whoever is held to her
  const MOST = 110, drops = [], M = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(), w = new THREE.Vector3(), one = new THREE.Vector3(), t0 = new THREE.Vector3();
  const pic = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(27, 27, 1, 32, 32, 30); g.addColorStop(0, '#ff9aa4'); g.addColorStop(0.2, '#e8122c'); g.addColorStop(0.55, '#8e0418'); g.addColorStop(0.8, 'rgba(60,0,12,.85)'); g.addColorStop(1, 'rgba(60,0,12,0)'); x.fillStyle = g; x.beginPath(); x.arc(32, 32, 30, 0, 7); x.fill(); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();
  const many = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: pic, transparent: true, depthWrite: false, alphaTest: 0.02 }), MOST); many.count = 0; many.frustumCulled = false; many.renderOrder = 13; scene.add(many);
  const chest = (p, o) => { const e = p.e; return o.set(e.x, (e.other ? e.z || 0 : e.up || 0) - drop(e.x, e.y) + p.size * 0.66, e.y); };
  const at = (p, k, o) => { chest(p.from, t0); chest(p.to, w); o.copy(t0).add(p.a); const x = (t0.x + w.x) / 2 + p.b.x, y = (t0.y + w.y) / 2 + p.b.y, z = (t0.z + w.z) / 2 + p.b.z, m = 1 - k; o.multiplyScalar(m * m); o.x += 2 * k * m * x + k * k * w.x; o.y += 2 * k * m * y + k * k * w.y; o.z += 2 * k * m * z + k * k * w.z; return o; };
  function stepDrops(dt) {
    let n = 0; const u = v;
    for (let i = drops.length - 1; i >= 0; i--) { const p = drops[i]; p.t += dt; if (p.t >= p.T || !p.from.root.parent || !p.to.root.parent) { drops.splice(i, 1); continue; } }
    for (const p of drops) {
      if (n >= MOST) break; const k = p.t / p.T, s = k * k * (3 - 2 * k) * 0.6 + k * 0.4; at(p, Math.min(1, s + 0.03), u); const ax = u.x, ay = u.y, az = u.z; at(p, s, u);
      // drawn out along the way it goes, facing the camera
      one.set(ax - u.x, ay - u.y, az - u.z); const l = one.length(); const X = one.multiplyScalar(1 / (l || 1)), Z = w.copy(camera.position).sub(u); Z.addScaledVector(X, -Z.dot(X)).normalize(); const Y = t0.crossVectors(Z, X), z = p.size * Math.min(1, k * 6) * Math.min(1, (1 - k) * 4);
      M.makeBasis(X.multiplyScalar(z * 2.1), Y.multiplyScalar(z), Z); M.setPosition(u.x, u.y, u.z); many.setMatrixAt(n++, M);
    }
    many.count = n; if (n) many.instanceMatrix.needsUpdate = true;
  }
  function update(people, dt) {
    for (const p of people) {
      if (p.c.id !== 'felis') continue; const t = p.hit && p.hit.mv === MOVE ? p.hit.t : -1, was = p.furyT === undefined ? -1 : p.furyT; p.furyT = t; if (t >= FURY.from && was < FURY.from) p.fury = FURY.secs; p.fury = Math.max(0, (p.fury || 0) - dt);
      if (p.fury > 0 && !on.has(p)) on.set(p, make());
      const c = catOf(p); if (c && c.who && c.out < 0) p.fury = Math.max(p.fury, 0.1); if (c && c.who && c.in >= 0 && c.out < 0 && c.who.root.parent) { p.bleed = (p.bleed || 0) + dt * 30; while (p.bleed > 1) { p.bleed--; if (drops.length < MOST) drops.push({ from: c.who, to: p, t: 0, T: rnd(0.5, 0.85), size: rnd(0.05, 0.12), a: new THREE.Vector3(rnd(-0.2, 0.2), rnd(-0.35, 0.3), rnd(-0.2, 0.2)), b: new THREE.Vector3(rnd(-0.6, 0.6), rnd(0.1, 1.1), rnd(-0.6, 0.6)) }); } }
    }
    for (const [p, a] of on) {
      const here = people.includes(p) && p.root.parent; a.t += dt; a.k += ((here && p.fury > 0 ? 1 : 0) - a.k) * (1 - Math.exp(-dt * (p.fury > 0 ? 7 : 5))); if (!here || (p.fury <= 0 && a.k < 0.02)) { put(a); on.delete(p); continue; }
      const e = p.e, s = p.size, y = (e.other ? e.z || 0 : e.up || 0) - drop(e.x, e.y), yaw = Math.atan2(camera.position.x - e.x, camera.position.z - e.y), jolt = 1 + 0.35 * Math.exp(-a.t * 5);
      for (const [o, far, wide, tall] of [[a.back, -0.24, 1.5, 1.5], [a.front, 0.3, 1.3, 1.2]]) { o.position.set(e.x + Math.sin(yaw) * far * s, y - 0.02, e.y + Math.cos(yaw) * far * s); o.rotation.y = yaw; o.scale.set(s * wide * jolt, s * tall * (0.6 + 0.4 * a.k) * jolt, 1); o.material.uniforms.uT.value += dt; o.material.uniforms.uO.value = a.k; }
      a.ring.position.set(e.x, y - (e.z && !e.other ? e.z : 0) + 0.06, e.y); a.ring.scale.setScalar(s * 1.5 * jolt); a.ring.material.uniforms.uT.value += dt; a.ring.material.uniforms.uO.value = a.k;
    }
    stepDrops(dt);
  }
  return { update, count: () => ({ on: on.size, drops: drops.length }) };
}
