// The game lobby (the owner, 11 Dec 2026: "like they are inside a establishment ... exactly like this"): an anime game cafe, made in GPTcode/3d/out/lobby
// (room.py is the room, color.py bakes its light) from the owner's pictures (GPTcode/art/lobby/ref). Here it is drawn: painted surfaces under baked light, ink
// on every edge, the neon, the screens, the hologram. Metres, the stage to the north (-z); the game squares it down.
const DIR = '/static/draft-lobby/', V = 1;
export function createLobby({ THREE, GLTFLoader, DRACOLoader, aniso = 4 }) {
  const group = new THREE.Group(), U = { uT: { value: 0 } }, tl = new THREE.TextureLoader(), url = (n) => `${DIR}${n}?v=${V}`, loads = [], MET = 1.36, HOME = [28, 28];      // (136 cm are one map square; the room's middle is where the meadow's is)
  group.scale.setScalar(1 / MET); group.position.set(HOME[0], 0, HOME[1]);
  const tex = (n, { rep = false, data = false, flip = true } = {}) => { let t; loads.push(new Promise((ok) => { t = tl.load(url(n), ok, undefined, () => { console.error('lobby picture', n); ok(); }); })); t.colorSpace = data ? THREE.NoColorSpace : THREE.SRGBColorSpace; t.anisotropy = aniso; t.flipY = flip; if (rep) t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; };
  const at = (p) => new THREE.Vector3(p[0], p[2], -p[1]);
  const TONE = 'vec3 tone(vec3 c) { vec3 k = max(c - 0.62, 0.0); return min(c, 0.62) + 0.38 * (1.0 - exp(-k / 0.38)); }';
  const LIT = 'uniform sampler2D uL; vec3 lit(vec2 q) { vec3 l = texture2D(uL, q).rgb; l = l * l * 2.5; return l * 1.45 + vec3(0.10, 0.095, 0.115); }';
  // what a shiny thing at w shows in direction r: one picture of the room, taken once from its middle, laid on the room's own walls
  const SEEN = 'uniform samplerCube uC; uniform float uK; vec3 seen(vec3 w, vec3 r, float soft) { vec3 lo = vec3(-7.8, 0.0, -9.0), hi = vec3(7.8, 7.4, 9.0), p = clamp(w, lo + 0.02, hi - 0.02), k = (mix(lo, hi, step(0.0, r)) - p) / (r + sign(r) * 1e-5 + 1e-6); float t = min(k.x, min(k.y, k.z)); return textureCube(uC, p + r * t - vec3(0.0, 2.6, 0.4), soft).rgb; }';
  const cube = { value: null }, shown = { value: 0 };
  async function build() {
    const g = new GLTFLoader(); const d = new DRACOLoader(); d.setDecoderPath('/static/vendor/three/draco/'); g.setDRACOLoader(d);
    const [glb, out, inkOut, info, ink] = await Promise.all([g.loadAsync(url('lobby.glb')), g.loadAsync(url('outside.glb')), fetch(url('outlines.bin')).then((r) => r.arrayBuffer()), fetch(url('lobby.json')).then((r) => r.json()), fetch(url('lines.bin')).then((r) => r.arrayBuffer())]); d.dispose();
    const light = tex('light.webp', { data: true, flip: true }); light.flipY = false; light.anisotropy = 1;
    const SCALE = { floor: 1 / 3.6, wood: 1 / 2.4, woodslat: 1 / 2.1, wooddeck: 1 / 2.4, concrete: 1 / 3 };
    const add = (m, order = 0) => { m.renderOrder = order; m.matrixAutoUpdate = false; m.updateMatrix(); group.add(m); return m; };
    for (const o of [...glb.scene.children]) {
      const n = o.name, geo = o.geometry; if (!geo) continue; let mat;
      if (SCALE[n]) mat = new THREE.ShaderMaterial({ uniforms: { uM: { value: tex(`${n}.webp`, { rep: true }) }, uL: { value: light }, uS: { value: SCALE[n] }, ...(n === 'floor' ? { uC: cube, uK: shown } : {}) },
        vertexShader: 'attribute vec2 uv1; varying vec2 a, b; varying vec3 w; uniform float uS; void main() { a = uv * uS; b = uv1; vec4 p = modelMatrix * vec4(position, 1.0); w = position; gl_Position = projectionMatrix * viewMatrix * p; }',
        fragmentShader: `varying vec2 a, b; varying vec3 w; uniform sampler2D uM; ${LIT} ${TONE} ${n === 'floor' ? SEEN : ''} void main() { vec3 c = texture2D(uM, a).rgb * lit(b);
          ${n === 'floor' ? `vec3 v = normalize(w - cameraPosition0); float up = -v.y; vec3 r = seen(w, vec3(v.x, up, v.z), 2.2); c = mix(c, r, uK * (0.05 + 0.40 * pow(1.0 - clamp(up, 0.0, 1.0), 4.0))) + r * 0.05 * uK;` : ''}
          gl_FragColor = vec4(tone(c), 1.0);\n#include <colorspace_fragment>\n}` });
      else if (n === 'flat') mat = new THREE.ShaderMaterial({ uniforms: { uL: { value: light } }, vertexColors: true, vertexShader: 'varying vec2 b; varying vec3 k; void main() { b = uv; k = color.rgb; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: `varying vec2 b; varying vec3 k; ${LIT} ${TONE} void main() { gl_FragColor = vec4(tone(k * lit(b)), 1.0);\n#include <colorspace_fragment>\n}` });
      else if (n === 'small') mat = new THREE.ShaderMaterial({ vertexColors: true, side: THREE.DoubleSide, vertexShader: 'varying vec3 k; void main() { k = color.rgb; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: `varying vec3 k; ${TONE} void main() { gl_FragColor = vec4(tone(k * 1.55 + 0.012), 1.0);\n#include <colorspace_fragment>\n}` });
      else if (n === 'holo') mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: U, vertexShader: 'varying vec3 w; varying float rim; void main() { w = position; vec3 n = normalize(vec3(position.x, 0.0, position.z + 7.0)); vec3 e = normalize(cameraPosition0 - position); rim = abs(dot(n, e)); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
        fragmentShader: 'varying vec3 w; varying float rim; uniform float uT; float h(float n) { return fract(sin(n * 91.3) * 4375.5); } void main() { float a = atan(w.z + 7.0, w.x) * 6.0, id = floor(a), y = (w.y - 0.87) / 3.4, f = fract(a), line = smoothstep(0.10, 0.0, abs(f - 0.5)) * step(0.45, h(id)), run = fract(y * 1.6 - uT * (0.15 + 0.2 * h(id + 5.0)) + h(id + 2.0)), dash = smoothstep(0.75, 0.8, run) * step(0.3, h(id + 9.0)) * smoothstep(0.5, 0.2, abs(f - 0.5)); float edge = pow(1.0 - rim, 2.0); float nearBy = clamp((length(w - cameraPosition0) - 1.0) / 2.5, 0.12, 1.0); float k = nearBy * (0.16 + 0.10 * (1.0 - y) + 0.55 * edge + 0.22 * line + 0.22 * dash); gl_FragColor = vec4(vec3(0.16, 0.86, 1.0) * k * smoothstep(1.0, 0.8, y) + vec3(0.1, 0.5, 0.6) * smoothstep(0.82, 1.0, y) * 0.4, 1.0); }' });
      else if (n === 'glass' || n === 'pane') mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uC: cube, uK: shown }, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, vertexShader: 'varying vec3 w; void main() { w = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
        // real glass: the room in it, stronger the more aslant it is seen; a breath of its own colour; long soft gleams across the pane
        fragmentShader: `varying vec3 w; ${SEEN} void main() { vec3 n = normalize(cross(dFdx(w), dFdy(w))), v = normalize(w - cameraPosition0); if (dot(n, v) > 0.0) n = -n; float f = 1.0 - clamp(-dot(n, v), 0.0, 1.0); vec3 r = reflect(v, n); float F = ${n === 'pane' ? '0.05 + 0.42' : '0.07 + 0.62'} * f * f * f;
          vec2 q = abs(n.x) > abs(n.z) ? vec2(w.z, w.y) : vec2(w.x, w.y); float d = fract((q.x * 0.62 + q.y) * 0.21 + dot(v, vec3(0.5, 0.0, 0.5)) * 0.35), g = smoothstep(0.0, 0.05, d) * (1.0 - smoothstep(0.16, 0.20, d)) + 0.55 * smoothstep(0.24, 0.26, d) * (1.0 - smoothstep(0.30, 0.33, d));
          vec3 m = sRGBTransferOETF(vec4(min(seen(w, r, 0.0), vec3(1.0)), 1.0)).rgb * uK; vec3 c = m * F + vec3(0.72, 0.86, 0.95) * (0.02 + ${n === 'pane' ? '0.050' : '0.038'} * g); gl_FragColor = vec4(c, ${n === 'pane' ? '0.04 + 0.6 * F' : '0.03 + 0.80 * F'}); }` });
      else { const c = { lamp: 0xffe2a6, led_cyan: 0x7ff2ff, led_pink: 0xff8ae0, led_warm: 0xffd08a, glowblue: 0x8fdcff }[n] || 0xffffff; mat = new THREE.MeshBasicMaterial({ color: c, side: THREE.DoubleSide }); }
      for (const k of ['vertexShader', 'fragmentShader']) if (mat[k]) mat[k] = mat[k].replaceAll('cameraPosition0', 'uEye0');
      if (mat.isShaderMaterial && /uEye0/.test(mat.vertexShader + mat.fragmentShader)) { mat.uniforms = { ...mat.uniforms, uEye0: eye }; mat.vertexShader = (/uEye0/.test(mat.vertexShader) ? 'uniform vec3 uEye0; ' : '') + mat.vertexShader; mat.fragmentShader = (/uEye0/.test(mat.fragmentShader) ? 'uniform vec3 uEye0; ' : '') + mat.fragmentShader; }
      const m = new THREE.Mesh(geo, mat); m.name = n; add(m, { holo: 6, glass: 4, pane: 5 }[n] || 0); if (n === 'glass' || n === 'pane') clear.push(m);
      if (n === 'pane') add(new THREE.LineSegments(new THREE.EdgesGeometry(geo, 40), new THREE.LineBasicMaterial({ color: 0xcfe6f2, transparent: true, opacity: 0.4, depthWrite: false })), 5);
    }
    // ink on the edges
    const inkOf = (buf, most) => { const s = new Int16Array(buf), p = new Float32Array(s.length); for (let i = 0; i < s.length; i += 3) { p[i] = s[i] / 1000; p[i + 1] = s[i + 2] / 1000; p[i + 2] = -s[i + 1] / 1000; } const ge = new THREE.BufferGeometry(); ge.setAttribute('position', new THREE.BufferAttribute(p, 3));
      return add(new THREE.LineSegments(ge, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uA: { value: most } }, vertexShader: 'varying float k; uniform float uA; void main() { vec4 e = modelViewMatrix * vec4(position, 1.0); float d = length(e.xyz); k = uA * clamp(6.0 / d, 0.16, 1.0); e.xyz *= 1.0 - 0.0035 - 0.006 / max(d, 0.5); gl_Position = projectionMatrix * e; }', fragmentShader: 'varying float k; void main() { gl_FragColor = vec4(0.012, 0.008, 0.014, k); }' })), 2); };
    inkOf(ink, 0.66);
    // flat pictures: neon, screens, posters
    const ATLAS = { screen: [4, 2], sign: [4, 1], picture: [4, 1] };
    for (const [n, c] of Object.entries(info.decals)) {
      const q = c.length / 4, P = [], T = [], I = [], [ax, ay] = ATLAS[n] || [1, 1];
      for (let i = 0; i < q; i++) { const cell = (n === 'sign' ? i : i * 3 + (i >> 2)) % (ax * ay), cx = cell % ax, cy = Math.floor(cell / ax); for (let j = 0; j < 4; j++) { P.push(...at(c[i * 4 + j]).toArray()); const u = j === 1 || j === 2 ? 1 : 0, v = j > 1 ? 1 : 0; T.push((cx + u) / ax, (cy + v) / ay); } I.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3); }
      const ge = new THREE.BufferGeometry(); ge.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); ge.setAttribute('uv', new THREE.Float32BufferAttribute(T, 2)); ge.setIndex(I);
      const neon = n.startsWith('neon'), holo = n.startsWith('holo_');
      const mat = holo ? new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { ...U, uM: { value: tex(`${n}.webp`) } }, vertexShader: 'varying vec2 a; void main() { a = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: 'varying vec2 a; uniform sampler2D uM; uniform float uT; void main() { vec4 c = texture2D(uM, a); float s = 0.93 + 0.07 * sin(a.y * 320.0 - uT * 5.0), sweep = smoothstep(0.06, 0.0, abs(fract(a.y * 0.5 + uT * 0.10) - 0.5) ) * 0.10; gl_FragColor = vec4(c.rgb * s + vec3(0.2, 0.7, 0.8) * sweep, c.a * 0.93);\n#include <colorspace_fragment>\n}' })
        : new THREE.MeshBasicMaterial({ map: tex(`${n}.webp`), transparent: neon, depthWrite: !neon, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, color: n === 'picture' ? 0xb09a8c : n.startsWith('poster') ? 0xe8e0e0 : 0xffffff });
      const m = new THREE.Mesh(ge, mat); m.name = n; add(m, holo ? 7 : neon ? 5 : 1);
    }
    // the city outside, modelled (outside.py), under the evening sky
    { const o = out.scene.children.find((x) => x.geometry); add(new THREE.Mesh(o.geometry, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide })), -2); inkOf(inkOut, 0.55);
      const t = tex('sky.webp'); t.wrapS = THREE.MirroredRepeatWrapping; t.repeat.set(2, 1); const sky = new THREE.Mesh(new THREE.CylinderGeometry(190, 190, 150, 48, 1, true), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: { uM: { value: t } }, vertexShader: 'varying vec2 a; varying float k; void main() { a = vec2(uv.x * 2.0, uv.y); k = -normalize(position.xz).y * 0.5 + 0.5; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: 'varying vec2 a; varying float k; uniform sampler2D uM; void main() { vec3 c = texture2D(uM, a).rgb, n = c * vec3(0.42, 0.46, 0.80); gl_FragColor = vec4(mix(c, n, smoothstep(0.25, 0.85, k)), 1.0); \n#include <colorspace_fragment>\n }' })); sky.position.y = 62; sky.frustumCulled = false; add(sky, -3); }
    // lamps' haze of light
    { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), gr = x.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.2, 'rgba(255,255,255,.42)'); gr.addColorStop(0.5, 'rgba(255,255,255,.12)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = gr; x.fillRect(0, 0, 64, 64); const t = new THREE.CanvasTexture(c);
      const P = [], S = [], C = []; const put = (p, s, r, g2, b) => { P.push(p.x, p.y, p.z); S.push(s); C.push(r, g2, b); };
      for (const [k, ...p] of info.lamps) { const v = at(p); if (k === 'pendant') put(v.setY(v.y - 0.03), 1.35, 0.46, 0.31, 0.13); else put(v, k === 'bulb' ? 1.1 : 1.5, 0.6, 0.38, 0.15); }
      put(new THREE.Vector3(0, 0.9, -7), 5, 0.04, 0.28, 0.34); put(new THREE.Vector3(0, 4.3, -7), 4.2, 0.10, 0.45, 0.5);
      const ge = new THREE.BufferGeometry(); ge.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); ge.setAttribute('s', new THREE.Float32BufferAttribute(S, 1)); ge.setAttribute('c', new THREE.Float32BufferAttribute(C, 3));
      const m = new THREE.Points(ge, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uM: { value: t }, uH: size }, vertexShader: 'attribute float s; attribute vec3 c; varying vec3 k; uniform float uH; void main() { k = c; vec4 e = modelViewMatrix * vec4(position, 1.0); e.xyz *= 1.0 - 0.25 / max(length(e.xyz), 0.5); gl_Position = projectionMatrix * e; gl_PointSize = s * uH * projectionMatrix[1][1] * 0.5 / max(-e.z, 0.3); }', fragmentShader: 'uniform sampler2D uM; varying vec3 k; void main() { gl_FragColor = vec4(k * texture2D(uM, gl_PointCoord).a, 1.0);\n#include <colorspace_fragment>\n}' })); m.frustumCulled = false; add(m, 8); }
    await Promise.all([...loads, fetch(url('walk.bin')).then((r) => r.arrayBuffer()).then((b) => { floor = new Uint8Array(b); })]);
    return group;
  }
  // how high its floor stands at a place on the map (made by walk.py: every 10 cm); what can't be crossed is as high as a wall
  let floor = null; const NX = 156, NY = 180, WALL = 20;
  function height(x, y) { const i = Math.floor(((x - HOME[0]) * MET + 7.8) / 0.1), j = Math.floor(((y - HOME[1]) * MET + 9) / 0.1); if (!floor || i < 0 || j < 0 || i >= NX || j >= NY) return WALL; const v = floor[j * NX + i]; return v === 255 ? WALL : v / 100 / MET; }
  const room = { x0: HOME[0] - 7.65 / MET, x1: HOME[0] + 7.65 / MET, z0: HOME[1] - 8.85 / MET, z1: HOME[1] + 8.85 / MET, top: 7.1 / MET };
  const eye = { value: new THREE.Vector3() }, size = { value: 800 }, inv = new THREE.Matrix4();
  // once, when everything is there: the picture of the room that the glass and the floor show
  const clear = [];
  function mirror(renderer, scene) {
    let own = null; if (!scene) { own = scene = new THREE.Scene(); scene.add(group); }
    const t = new THREE.WebGLCubeRenderTarget(384, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }), c = new THREE.CubeCamera(0.1, 400, t); c.position.set(0, 2.6, 0.4); group.add(c); group.updateWorldMatrix(true, true); for (const m of clear) m.visible = false; eye.value.copy(c.position); c.update(renderer, scene); for (const m of clear) m.visible = true; group.remove(c); if (own) own.remove(group); cube.value = t.texture; shown.value = 1;
  }
  // eachframe: the camera in the room's own measure, and how many pixels high the picture is
  function update(dt, camera, high) { U.uT.value += dt; size.value = high; group.updateWorldMatrix(true, false); inv.copy(group.matrixWorld).invert(); camera.getWorldPosition(eye.value).applyMatrix4(inv); }
  return { group, ready: build(), update, mirror, height, room };
}
