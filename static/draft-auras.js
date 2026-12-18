// What the battle spells look like on whoever has one on (static/draft-spells.js BITS): everybody sees everybody's. Aegis, and any shield: a golden bubble; Vengeance: a red one with spikes going round; Inspire: fire
// rising; Sprint: green wind at the heels; Purify: white light going up, and a ring going out; Flicker: a flash where they were and where they are. Made once, kept, and drawn only while they are on.
const LOOK = { 1: [0xff8a2a, 'rise'], 2: [0xff3b4e, 'shell'], 4: [0xffc94a, 'shell'], 8: [0x7dffb0, 'wind'], 16: [0xd6fbff, 'rise'], 64: [0xffb52e, 'shell'], 128: [0xbfffe6, 'wind'] };
export function createAuras({ THREE, scene, waist }) {
  const N = 26, on = new Map(), flashes = [], add = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false };
  const dot = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, '#fff'); g.addColorStop(0.3, 'rgba(255,255,255,.8)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })();
  const hoop = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'), g = x.createRadialGradient(64, 64, 26, 64, 64, 64); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.7, 'rgba(255,255,255,.35)'); g.addColorStop(0.86, '#fff'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(c); })();
  const ball = new THREE.SphereGeometry(1, 28, 18), flat = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), spike = new THREE.ConeGeometry(0.07, 0.34, 5).rotateZ(-Math.PI / 2).translate(1.06, 0, 0);
  // (only its edge shines, so that whoever is inside is seen as before)
  const shellMat = (c) => new THREE.ShaderMaterial({ ...add, side: THREE.FrontSide, uniforms: { c: { value: new THREE.Color(c) }, k: { value: 0 }, t: { value: 0 } }, vertexShader: 'varying vec3 n,v,p;void main(){n=normalize(normalMatrix*normal);vec4 q=modelViewMatrix*vec4(position,1.);v=normalize(-q.xyz);p=position;gl_Position=projectionMatrix*q;}', fragmentShader: 'uniform vec3 c;uniform float k,t;varying vec3 n,v,p;void main(){float f=pow(1.-abs(dot(n,v)),2.6),s=smoothstep(.94,1.,sin(p.y*5.-t*2.6));gl_FragColor=vec4(c*(f*1.25+s*.12+.03)*k,1.);}' });
  function make(p, bit) {
    const [c, how] = LOOK[bit], g = new THREE.Group(), h = { p, bit, how, g, k: 0, t: 0, live: true }; g.renderOrder = 13;
    h.ring = new THREE.Mesh(flat, new THREE.MeshBasicMaterial({ ...add, map: hoop, color: c, opacity: 0, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -12 })); g.add(h.ring);
    if (how === 'shell') { h.ball = new THREE.Mesh(ball, shellMat(c)); g.add(h.ball); if (bit === 2) { h.spikes = new THREE.InstancedMesh(spike, new THREE.MeshBasicMaterial({ ...add, color: c, opacity: 0 }), 9); const m = new THREE.Matrix4(); for (let i = 0; i < 9; i++) h.spikes.setMatrixAt(i, m.makeRotationY((i * Math.PI * 2) / 9)); h.spikes.frustumCulled = false; g.add(h.spikes); } }
    else { const b = new THREE.BufferGeometry(); b.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 3), 3)); h.dots = new THREE.Points(b, new THREE.PointsMaterial({ ...add, map: dot, color: c, size: 0.2, opacity: 0 })); h.dots.frustumCulled = false; g.add(h.dots); }
    scene.add(g); return h;
  }
  /* (one of each kind of paint stays, so that its drawing program need not be made again for the next spell) */ const paints = new Map(), unpaint = (o, m) => { const k = `${o.type}${o.isInstancedMesh ? 'many' : ''} ${m.type}`; if (!paints.has(k) || paints.get(k) === m) paints.set(k, m); else m.dispose(); };
  const drop = (h) => { scene.remove(h.g); h.g.traverse((o) => { if (o.material) unpaint(o, o.material); if (o === h.dots) o.geometry.dispose(); if (o.isInstancedMesh) o.dispose(); }); };
  function flash(x, y, z) { const m = new THREE.Sprite(new THREE.SpriteMaterial({ ...add, map: dot, color: 0xc9a8ff })), r = new THREE.Mesh(flat, new THREE.MeshBasicMaterial({ ...add, map: hoop, color: 0x9a6bff })); m.position.set(x, y, z); r.position.set(x, y - 0.65, z); scene.add(m, r); flashes.push({ m, r, t: 0 }); }
  // somebody's spells now
  function set(p, bits) {
    const l = on.get(p) || on.set(p, { was: 0, h: new Map() }).get(p), c = waist(p); for (const b of [1, 2, 4, 8, 16, 64, 128]) { const h = l.h.get(b); if (bits & b) { if (h) h.live = true; else l.h.set(b, make(p, b)); } else if (h) h.live = false; }
    if ((bits & 32) && !(l.was & 32)) { if (l.at && Math.hypot(l.at[0] - c.x, l.at[2] - c.z) < 12) flash(...l.at); flash(c.x, c.y, c.z); } if (!(bits & 32)) l.at = [c.x, c.y, c.z]; l.was = bits;
  }
  // a charm as it is used: a ring going out on the ground, in its own colour, as wide as it reaches (the owner, 18 Dec 2026, "Shop: 1")
  const CHARM = { repel: [0xff9a3c, 4.2], frostnova: [0x8fd8ff, 6.2], link: [0xffd36a, 2.2], rush: [0xa77bff, 1.6], hourglass: [0xffc64a, 1.8], wind: [0xbfffe6, 1.8] }, rings = [];
  function charm(p, id, metres = 0) { const c = CHARM[id]; if (!c || !p) return; const w = waist(p), r = new THREE.Mesh(flat, new THREE.MeshBasicMaterial({ ...add, map: hoop, color: c[0], polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -12 })); r.position.set(w.x, w.y - (p.size || 1.3) * 0.5 + 0.07, w.z); r.renderOrder = 13; scene.add(r); rings.push({ r, t: 0, to: ((metres || c[1]) / 1.36) * 2 }); }
  function update(dt) {
    for (let i = rings.length - 1; i >= 0; i--) { const q = rings[i], k = (q.t += dt) / 0.45; if (k >= 1) { scene.remove(q.r); unpaint(q.r, q.r.material); rings.splice(i, 1); continue; } q.r.scale.setScalar(0.4 + (q.to - 0.4) * (1 - (1 - k) ** 3)); q.r.material.opacity = 1 - k * k; }
    for (const [p, l] of on) {
      const gone = !p.root.parent; for (const [b, h] of l.h) {
        h.t += dt; h.k += ((h.live && !gone ? 1 : 0) - h.k) * (1 - Math.exp(-dt * 9)); if (gone || (!h.live && h.k < 0.02)) { drop(h); l.h.delete(b); continue; }
        const c = waist(p), s = p.size || 1.3, foot = c.y - s * 0.5; h.ring.position.set(c.x, foot + 0.06, c.z); h.ring.scale.setScalar(s * (0.95 + 0.06 * Math.sin(h.t * 5))); h.ring.material.opacity = 0.75 * h.k;
        if (h.ball) { h.ball.position.set(c.x, c.y, c.z); h.ball.scale.setScalar(s * (0.58 + 0.015 * Math.sin(h.t * 4)) * (0.8 + 0.2 * h.k)); h.ball.material.uniforms.k.value = h.k; h.ball.material.uniforms.t.value = h.t; }
        if (h.spikes) { h.spikes.position.copy(h.ball.position); h.spikes.scale.copy(h.ball.scale); h.spikes.rotation.y = h.t * 2.4; h.spikes.material.opacity = 0.9 * h.k; }
        if (h.dots) { const P = h.dots.geometry.attributes.position, wind = h.how === 'wind'; for (let i = 0; i < N; i++) { const u = (h.t * (wind ? 1.5 : 1.1) + i / N) % 1, a = i * 2.4 + h.t * (wind ? 5 : 1.2), r = s * (wind ? 0.22 + 0.4 * u : 0.36 - 0.14 * u); P.setXYZ(i, c.x + Math.cos(a) * r, foot + s * (wind ? 0.05 + 0.3 * u : 1.15 * u), c.z + Math.sin(a) * r); } P.needsUpdate = true; h.dots.material.opacity = 0.85 * h.k; }
      }
      if (gone) on.delete(p);
    }
    for (let i = flashes.length - 1; i >= 0; i--) { const f = flashes[i], k = (f.t += dt) / 0.42; if (k >= 1) { scene.remove(f.m, f.r); unpaint(f.m, f.m.material); unpaint(f.r, f.r.material); flashes.splice(i, 1); continue; } f.m.scale.setScalar(0.6 + 2.6 * Math.sqrt(k)); f.m.material.opacity = (1 - k) ** 1.5; f.r.scale.setScalar(0.5 + 2.4 * k); f.r.material.opacity = 1 - k; }
  }
  return { set, update, charm, count: () => [...on.values()].reduce((a, l) => a + l.h.size, flashes.length) };
}
