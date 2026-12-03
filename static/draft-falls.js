// Release 88: the Draft Game's waterfalls (Waterfall Library; Waterfall Tutorials WF01-WF10). Every fall was traced over the
// landscape by gravity (build_falls.py): a ribbon that free-falls where the water is clear of the rock, slides and hops
// down it where it touches, and lands in its pool. Here each ribbon is drawn with one light, animated material:
//   - streaks that run down it, faster as the water speeds up, two layers at different scales (never a repeating pattern);
//   - white where it is turbulent (where it hits a ledge, near the bottom), clearer and darker where it falls smoothly;
//   - edges that break up (the sheet frays at its sides), transparency by the streaks;
//   - lit by the sun and the sky (dim at night);
// the impact: a foam ring that churns outwards on the pool and a few soft mist puffs (fewer for small falls), hidden
// beyond 60 squares (mobile: no particles far away; one draw a fall; the mist the only overdraw, kept small).
import * as THREE from 'three';

export function startFalls({ scene, MSQ = 0.68 }) {
  const group = new THREE.Group(); group.name = 'falls';
  group.scale.setScalar(MSQ); group.position.set(28, 0, 28);              // metres -> squares, as the water and the landscape
  const U = { uTime: { value: 0 }, uLight: { value: new THREE.Color(1, 1, 1) }, tStreak: { value: null } };
  const list = [];

  // the streak texture: vertical streaks of different widths and brightness, tiling both ways (drawn here: no file)
  function streakTexture() {
    const c = document.createElement('canvas'); c.width = 128; c.height = 256; const x = c.getContext('2d');
    x.fillStyle = '#3a3a3a'; x.fillRect(0, 0, 128, 256);
    let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 90; i++) {
      const px = rnd() * 128, w = 1 + rnd() * 5, y0 = rnd() * 256, len = 40 + rnd() * 200, v = 120 + rnd() * 135;
      const g = x.createLinearGradient(0, y0, 0, y0 + len); g.addColorStop(0, `rgba(${v},${v},${v},0)`); g.addColorStop(0.3, `rgba(${v},${v},${v},0.9)`); g.addColorStop(1, `rgba(${v},${v},${v},0)`);
      x.fillStyle = g;
      for (const ox of [-128, 0, 128]) for (const oy of [-256, 0, 256]) x.fillRect(px + ox - w / 2, y0 + oy, w, len);
    }
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
  }
  function mistTexture() {
    const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d');
    const g = x.createRadialGradient(64, 64, 4, 64, 64, 62); g.addColorStop(0, 'rgba(255,255,255,0.55)'); g.addColorStop(0.5, 'rgba(255,255,255,0.22)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = g; x.fillRect(0, 0, 128, 128);
    let seed = 3; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 40; i++) { const a = rnd() * 6.28, r = rnd() * 40, s = 8 + rnd() * 18; const gg = x.createRadialGradient(64 + Math.cos(a) * r, 64 + Math.sin(a) * r, 0, 64 + Math.cos(a) * r, 64 + Math.sin(a) * r, s); gg.addColorStop(0, 'rgba(255,255,255,0.12)'); gg.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = gg; x.fillRect(0, 0, 128, 128); }
    return new THREE.CanvasTexture(c);
  }
  U.tStreak.value = streakTexture();
  const mistTex = mistTexture();

  const ribbonMat = new THREE.ShaderMaterial({
    uniforms: U, transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false,
    vertexShader: `attribute vec4 color; varying vec2 vUv; varying vec4 vC;
      void main() { vUv = uv; vC = color; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `uniform float uTime; uniform vec3 uLight; uniform sampler2D tStreak; varying vec2 vUv; varying vec4 vC;
      void main() {
        float speed = vC.x, foam = vC.y, edge = vC.z, air = vC.w;
        float run = uTime * (1.2 + 5.5 * speed);
        float s1 = texture2D(tStreak, vec2(vUv.x * 1.7, (vUv.y - run) / 3.1)).r;
        float s2 = texture2D(tStreak, vec2(vUv.x * 3.3 + 0.37, (vUv.y - run * 1.35) / 1.7)).r;
        float st = s1 * 0.6 + s2 * 0.4;
        float white = clamp(0.3 + 0.75 * st * mix(0.7, 1.0, air) + foam * 0.7, 0.0, 1.0);
        vec3 deep = vec3(0.16, 0.30, 0.29), foamC = vec3(0.93, 0.96, 0.98);
        vec3 col = mix(deep, foamC, white) * uLight;
        float a = edge * (0.45 + 0.55 * st + 0.3 * foam);
        a *= smoothstep(0.0, 0.35, edge + (st - 0.5) * 0.45);                  // the sides fray
        if (a < 0.02) discard;
        gl_FragColor = vec4(col, clamp(a, 0.0, 0.95));
      }`,
  });
  const foamMat = new THREE.ShaderMaterial({
    uniforms: U, transparent: true, depthWrite: false, fog: false,
    vertexShader: `varying vec2 vP; void main() { vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `uniform float uTime; uniform vec3 uLight; uniform sampler2D tStreak; varying vec2 vP;
      void main() {
        float r = length(vP), a0 = atan(vP.y, vP.x);
        float n = texture2D(tStreak, vec2(a0 / 6.2832 * 3.0, r * 0.9 - uTime * 0.5)).r * 0.6 + texture2D(tStreak, vec2(a0 / 6.2832 * 7.0 + 0.3, r * 1.7 - uTime * 0.8)).r * 0.4;
        float a = (1.0 - smoothstep(0.35, 1.0, r)) * (0.35 + 0.65 * n);
        if (a < 0.03) discard;
        gl_FragColor = vec4(vec3(0.94, 0.97, 0.99) * uLight, a * 0.85);
      }`,
  });

  const vineTex = new THREE.TextureLoader().load('/static/draft-veg/tex/af_leaf_Palm.webp?v=6'); vineTex.flipY = false;
  const vineMat = new THREE.MeshLambertMaterial({ map: vineTex, color: new THREE.Color(0.22, 0.42, 0.2), alphaTest: 0.5, side: THREE.DoubleSide });
  async function loadAll() {
    const [meta, buf] = await Promise.all([fetch('/static/draft-falls/falls.json?v=1').then((r) => r.json()), fetch('/static/draft-falls/falls.bin?v=1').then((r) => r.arrayBuffer())]);
    for (const F of meta.falls) {
      const R = F.ribbon, g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(buf, R.position.offset, R.position.count), 3));
      g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(buf, R.uv.offset, R.uv.count), 2));
      g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(buf, R.color.offset, R.color.count), 4));
      g.setIndex(new THREE.BufferAttribute(new Uint32Array(buf, R.index.offset, R.index.count), 1));
      g.computeBoundingSphere();
      const ribbon = new THREE.Mesh(g, ribbonMat); ribbon.renderOrder = 3; ribbon.name = F.id; group.add(ribbon);
      const item = { F, ribbon, mists: [], foam: null, at: new THREE.Vector3(F.foot[0] * MSQ + 28, F.foot[2] * MSQ, -F.foot[1] * MSQ + 28) };
      if (F.foam) {
        const fg = new THREE.CircleGeometry(1, 28); const fm = new THREE.Mesh(fg, foamMat);
        fm.rotation.x = -Math.PI / 2; fm.scale.setScalar(F.foam.r); fm.position.set(F.foam.x, F.foam.z + 0.02, -F.foam.y); fm.renderOrder = 3; group.add(fm); item.foam = fm;
      }
      for (const [x, y, z, s] of F.mist) {
        const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: mistTex, transparent: true, depthWrite: false, opacity: 0.32, fog: false }));
        sp.position.set(x, z, -y); sp.scale.setScalar(s); sp.userData = { s, ph: Math.random() * 6.28, z }; sp.renderOrder = 4; group.add(sp); item.mists.push(sp);
      }
      // WF07 hanging vines down the wet cliff each side of the lip: leaf strips (the anime foliage's frond mask, dark green)
      for (const [x, y, z, L, w, fx, fy] of F.vines || []) {
        const vg = new THREE.PlaneGeometry(w, L, 1, 4); vg.translate(0, -L / 2, 0);
        const vm = new THREE.Mesh(vg, vineMat); vm.position.set(x, z, -y); vm.rotation.y = Math.atan2(fx, -fy); group.add(vm);
      }
      list.push(item);
    }
    scene.add(group);
  }
  // every frame: the time; the sky's light (night dims the water); the mist only near the camera
  function update(dt, camPos, light) {
    U.uTime.value += dt;
    if (light) U.uLight.value.copy(light);
    for (const it of list) {
      const d = camPos ? camPos.distanceTo(it.at) : 0, near = d < 60;
      for (const sp of it.mists) {
        sp.visible = near;
        if (near) { const u = sp.userData; u.ph += dt * 0.6; sp.scale.setScalar(u.s * (1 + 0.12 * Math.sin(u.ph))); sp.position.y = u.z + 0.4 * Math.sin(u.ph * 0.7); sp.material.rotation += dt * 0.05; }
      }
      if (it.foam) it.foam.visible = d < 120;
    }
  }
  return { loadAll, update, group, stats: () => list.map((it) => ({ id: it.F.id, tris: it.F.ribbon.triangles, mist: it.mists.length })) };
}
