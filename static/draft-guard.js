// What guards the bases' fountains, to be seen (the owner, 13 Dec 2026): "an animation effect when a character is hitting ... the fountain which should be visible to all"; "the power sends powerful attack to the enemy one at a time"; "an animation
// of fountain got destroyed". What has happened is told by the server (src/draft_war.rs) and handed on by static/draft-war.js; here it is only drawn, in the bases' own colours. (The shields on the stairs are gone since 15 Dec 2026: towers guard the
// lanes now, static/draft-towers.js.)
import { UPON } from '/static/draft-bases.js?v=205';

const HUE = { blue: ['#37c8ff', '#b9f3ff', '#7a7cff'], dark: ['#ff2d55', '#ffb0b8', '#a03cff'] };
const FLIGHT = 0.52;      // (seconds: as long as the server's)

export function createGuard({ THREE, scene, bases, camera, W, noise = () => {} }) {
  const T = { value: 0 }, V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), rnd = (a, b) => a + Math.random() * (b - a), C = (h) => new THREE.Color().setStyle(h, THREE.LinearSRGBColorSpace);
  // ---------------------------------------------------------------- sparks: soft lights, a fixed number, used again and again
  const glowPic = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 1, 32, 32, 31); g.addColorStop(0, '#fff'); g.addColorStop(0.28, 'rgba(255,255,255,.75)'); g.addColorStop(0.6, 'rgba(255,255,255,.2)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })();
  const N = matchMedia('(pointer: coarse)').matches ? 110 : 200, sg = new THREE.InstancedBufferGeometry(), aP = new Float32Array(N * 4), aC = new Float32Array(N * 4), sparks = Array.from({ length: N }, () => ({ t: 9, life: 1, p: V3(), v: V3(), r: 0.2, c: C('#ffffff'), drop: 0, thick: 0 })); let turn = 0;
  sg.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); sg.setIndex([0, 1, 2, 0, 2, 3]); sg.setAttribute('aP', new THREE.InstancedBufferAttribute(aP, 4).setUsage(THREE.DynamicDrawUsage)); sg.setAttribute('aC', new THREE.InstancedBufferAttribute(aC, 4).setUsage(THREE.DynamicDrawUsage)); sg.instanceCount = 0;
  const sm = new THREE.Mesh(sg, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { uP: { value: glowPic } },
    vertexShader: 'attribute vec4 aP, aC; varying vec2 vU; varying vec4 vC; void main() { vU = position.xy * 0.5 + 0.5; vC = aC; vec4 m = viewMatrix * vec4(aP.xyz, 1.0); m.xy += position.xy * aP.w; gl_Position = projectionMatrix * m; }',
    fragmentShader: 'varying vec2 vU; varying vec4 vC; uniform sampler2D uP; void main() { float a = texture2D(uP, vU).r * texture2D(uP, vU).a; float w = abs(vC.a); gl_FragColor = vec4(mix(vC.rgb, vec3(1.0), a * a * 0.8) * a * w, vC.a < 0.0 ? a * w * 0.85 : 0.0); }' }));
  sm.frustumCulled = false; sm.renderOrder = 8; scene.add(sm);
  // (thick: it covers what is behind it, as smoke does, instead of only lighting it up)
  function spark(x, y, z, r, life, c, v = null, drop = 0, thick = 0) { const s = sparks[turn = (turn + 1) % N]; s.t = 0; s.life = life; s.p.set(x, y, z); if (v) s.v.copy(v); else s.v.set(0, 0, 0); s.r = r; s.c.copy(c); s.drop = drop; s.thick = thick; }
  function stepSparks(dt) { let n = 0; for (const s of sparks) { if (s.t >= s.life) continue; s.t += dt; s.p.addScaledVector(s.v, dt); s.v.y -= s.drop * dt; s.v.multiplyScalar(Math.exp(-dt * 1.2)); const k = s.t / s.life, a = (1 - k) ** 1.4 * Math.min(1, s.t / 0.04 + 0.4); if (k >= 1) continue; aP.set([s.p.x, s.p.y, s.p.z, s.r * (s.thick ? 0.6 + 0.9 * k : 1 - 0.45 * k)], n * 4); aC.set([s.c.r, s.c.g, s.c.b, s.thick ? -a : a], n * 4); n++; } sg.instanceCount = n; sm.visible = n > 0; if (n) { sg.attributes.aP.needsUpdate = sg.attributes.aC.needsUpdate = true; } }
  // ---------------------------------------------------------------- rings that run out over the ground
  const rings = Array.from({ length: 6 }, () => { const m = new THREE.Mesh(new THREE.RingGeometry(0.80, 1, 56, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, toneMapped: false })); m.visible = false; m.renderOrder = 7; scene.add(m); return { m, t: 9, life: 1, far: 1 }; }); let nextRing = 0;
  function ring(x, y, z, far, life, c) { const r = rings[nextRing = (nextRing + 1) % rings.length]; r.t = 0; r.life = life; r.far = far; r.m.position.set(x, y, z); r.m.material.color.copy(c); r.m.visible = true; }
  const forts = bases.map((b) => ({ b, id: b.id, col: HUE[b.id].map(C), glow: 0, blow: -1, bolt: 0, home: b.root.localToWorld(V3(0, (b.moving.orb || b.root).position.y, 0)) }));
  // ---------------------------------------------------------------- the power: a thin line to whoever it is after, and its light on its way
  const line = forts.map((f) => { const g = new THREE.CylinderGeometry(1, 1, 1, 5, 1, true).translate(0, 0.5, 0), m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: f.col[0], transparent: true, opacity: 0.4, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false })); m.visible = false; m.renderOrder = 6; scene.add(m); return m; });
  const bolts = [], va = V3(), vb = V3(), up = V3(0, 1, 0);
  const along = (m, a, b, w) => { va.copy(b).sub(a); const l = va.length() || 0.01; m.position.copy(a); m.quaternion.setFromUnitVectors(up, va.multiplyScalar(1 / l)); m.scale.set(w, l, w); };
  function fire(side, to) { const f = forts[side]; if (!f) return; const q0 = to(); bolts.push({ f, to, t: 0, a: f.home.clone(), b: q0 ? V3(q0.x, q0.y, q0.z) : f.home.clone(), was: f.home.clone() }); f.glow = 1; for (let i = 0; i < 10; i++) spark(f.home.x + rnd(-1, 1), f.home.y + rnd(-1, 1), f.home.z + rnd(-1, 1), rnd(0.3, 0.7), 0.3, f.col[i % 2]); ring(f.home.x, f.home.y, f.home.z, 2.6, 0.35, f.col[0]); noise('power_throw', f.home.x, f.home.z, 0.9); }
  function land(o) {
    const [c0, c1, c2] = o.f.col, { x, y, z } = o.b, g = W.heightAt(x, z); noise('power_burst', x, z, 1); ring(x, g + 0.08, z, 2.5, 0.5, c0); ring(x, g + 0.1, z, 1.4, 0.34, c1);
    spark(x, y, z, 1.15, 0.2, c0); for (let i = 0; i < 22; i++) { const a = rnd(0, 6.283), s = rnd(2, 6.5); spark(x, y, z, rnd(0.10, 0.30), rnd(0.35, 0.8), i % 3 ? c0 : c2, V3(Math.cos(a) * s, rnd(0.5, 5), Math.sin(a) * s), 9); }
  }
  // ---------------------------------------------------------------- a blow lands on a tower (0 to 3) or on the fountain (4), seen by everybody
  function struck(side, part, x, y, z) {
    const f = forts[side]; if (!f || f.blow >= 0) return; const [c0, c1, c2] = f.col;
    if (part === 4) { f.b.flash(1); f.shake = 0.3; }
    spark(x, y, z, 0.95, 0.18, c1); for (let i = 0; i < 9; i++) { const a = rnd(0, 6.283), s = rnd(1, 3.6); spark(x, y, z, rnd(0.06, 0.17), rnd(0.25, 0.55), i % 2 ? c0 : c2, V3(Math.cos(a) * s, rnd(0, 3), Math.sin(a) * s), 7); }
    noise('hit_ground', x, z, 0.55);
  }
  // ---------------------------------------------------------------- the fountain is destroyed: light breaks out of it, it bursts, and its pieces come down
  function destroy(side) { const f = forts[side]; if (!f || f.blow >= 0) return; f.blow = 0; f.did = 0; f.b.flash(1); noise('power_charge', f.home.x, f.home.z, 1); }
  function stepBlow(f, dt) {
    const t0 = f.blow, t = (f.blow += dt), { b, home: h, col: [c0, c1, c2] } = f, x = h.x, z = h.z; if (t > 14) return;
    if (t < 1.5) {
      const k = t / 1.5; b.flash(0.35 + 0.65 * k * (0.5 + 0.5 * Math.sin(t * 38))); f.shake = 0.08 + 0.4 * k; if (Math.floor(t * 34) !== Math.floor(t0 * 34)) for (let i = 0; i < 3; i++) { const a = rnd(0, 6.283), r = rnd(0.5, 4.6); spark(x + Math.cos(a) * r, UPON + rnd(0.2, 2.6), z + Math.sin(a) * r, rnd(0.2, 0.7), rnd(0.3, 0.7), i % 2 ? c1 : c0, V3(0, rnd(1.5, 5), 0)); }
      if (Math.floor(t * 3) !== Math.floor(t0 * 3)) { ring(x, UPON + 0.4, z, 5 + 4 * k, 0.5, c0); noise('hit_ground', x, z, 0.6 + 0.4 * k); }
    } else if (!f.did) {
      f.did = 1; b.shatter(); noise('power_burst', x, z, 1); noise('slam', x, z, 1); ring(x, UPON + 0.2, z, 24, 1.3, c1); ring(x, UPON + 1.4, z, 15, 0.9, c0); ring(x, UPON + 3.4, z, 9, 0.7, c2); spark(x, UPON + 2, z, 13, 0.55, c1); spark(x, UPON + 2.6, z, 8, 0.8, c0);
      for (let i = 0; i < 90; i++) { const a = rnd(0, 6.283), s = rnd(3, 13); spark(x, UPON + rnd(0.5, 3.5), z, rnd(0.18, 0.75), rnd(0.8, 2.2), [c0, c1, c2][i % 3], V3(Math.cos(a) * s, rnd(2, 13), Math.sin(a) * s), 9); }
    } else if (t < 8 && Math.floor(t * 12) !== Math.floor(t0 * 12)) { const a = rnd(0, 6.283), r = rnd(0, 4), g = new THREE.Color(0.30, 0.29, 0.33); spark(x + Math.cos(a) * r, UPON + 0.4, z + Math.sin(a) * r, rnd(0.9, 1.9) * (1 - t / 12), rnd(1.4, 2.4), g, V3(rnd(-0.3, 0.3), rnd(1.2, 2.4), rnd(-0.3, 0.3)), 0, 1); if (Math.random() < 0.6) spark(x + rnd(-3, 3), UPON + 0.5, z + rnd(-3, 3), rnd(0.08, 0.2), 1.2, c0, V3(0, rnd(1, 3), 0)); }
  }
  // ---------------------------------------------------------------- somebody goes home, or comes home (Retreat): a column of their own side's light
  const pillars = [];
  function pillar(x, y, z, secs, side) { const f = forts[side] || forts[0], g = new THREE.CylinderGeometry(0.40, 0.50, 1, 20, 1, true).translate(0, 0.5, 0), m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { T, uC: { value: f.col[0] }, uA: { value: 0 } }, vertexShader: 'varying vec2 vU; void main() { vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: 'varying vec2 vU; uniform float T, uA; uniform vec3 uC; void main() { float s = 0.5 + 0.5 * sin(vU.x * 50.0 + T * 3.0 + sin(vU.y * 8.0 - T * 6.0) * 1.5); gl_FragColor = vec4(mix(uC, vec3(1.0), s * 0.4), uA * pow(1.0 - vU.y, 1.5) * (0.12 + 0.26 * s)); }' })); m.position.set(x, y, z); m.scale.y = 2.6; m.renderOrder = 6; scene.add(m); const o = { m, t: 0, secs, f, over: false }; pillars.push(o); return { stop() { o.over = true; }, move(X, Y, Z) { m.position.set(X, Y, Z); } }; }
  function arrive(x, y, z, side) { const c = (forts[side] || forts[0]).col; ring(x, y + 0.06, z, 2.2, 0.6, c[0]); for (let i = 0; i < 18; i++) { const a = rnd(0, 6.283), r = rnd(0.2, 0.8); spark(x + Math.cos(a) * r, y + rnd(0, 1.5), z + Math.sin(a) * r, rnd(0.08, 0.22), rnd(0.5, 1), c[i % 2], V3(0, rnd(1, 4), 0)); } noise('power_ready', x, z, 0.7); pillar(x, y, z, 0.5, side); }
  // ---------------------------------------------------------------- each moment. `st`: whom each power is after
  function update(dt, st) {
    T.value += dt; stepSparks(dt); for (const r of rings) if (r.m.visible) { r.t += dt; const k = r.t / r.life; if (k >= 1) r.m.visible = false; else { r.m.scale.setScalar(r.far * (1 - (1 - k) ** 2.4) + 0.05); r.m.material.opacity = (1 - k) ** 1.5 * 0.95; } }
    forts.forEach((f, i) => {
      const e = st && st.aim[i] ? st.aim[i]() : null, m = line[i]; f.lock = (f.lock || 0) + ((e ? 1 : 0) - (f.lock || 0)) * (1 - Math.exp(-dt * 8)); if (e) { vb.set(e.x, e.y, e.z); (f.last = f.last || V3()).copy(vb); } m.visible = f.lock > 0.03 && !!f.last && f.blow < 0; if (m.visible) { along(m, f.home, f.last, 0.018 + 0.012 * Math.sin(T.value * 14)); m.material.opacity = 0.5 * f.lock; }
      f.glow = Math.max(0, f.glow - dt * 1.6); const orb = f.b.moving.orb; if (orb) orb.scale.setScalar(1 + 0.28 * f.glow + (e ? 0.05 * Math.sin(T.value * 12) : 0)); f.shake = Math.max(0, (f.shake || 0) - dt * 0.9); const core = f.b.moving.core; if (core) core.position.set(Math.sin(T.value * 71) * f.shake * 0.09, 0, Math.cos(T.value * 83) * f.shake * 0.09);
      if (f.blow >= 0) stepBlow(f, dt);
    });
    for (let i = bolts.length - 1; i >= 0; i--) {
      const o = bolts[i]; o.t += dt; const q = o.to(); if (q) o.b.set(q.x, q.y, q.z); const k = Math.min(1, o.t / FLIGHT), e = k * k * (1.6 - 0.6 * k), [c0, c1, c2] = o.f.col; va.lerpVectors(o.a, o.b, e); va.y += Math.sin(k * Math.PI) * 1.6; const d = va.distanceTo(o.was), n = Math.max(2, Math.min(12, Math.ceil(d / 0.3)));
      for (let j = 1; j <= n; j++) { vb.lerpVectors(o.was, va, j / n); spark(vb.x, vb.y, vb.z, rnd(0.16, 0.26), 0.22, j % 2 ? c0 : c2); } spark(va.x, va.y, va.z, 0.42, 0.06, c1); spark(va.x + rnd(-0.3, 0.3), va.y + rnd(-0.3, 0.3), va.z + rnd(-0.3, 0.3), rnd(0.1, 0.2), 0.5, c1, V3(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)), 3); o.was.copy(va); if (k >= 1) { land(o); bolts.splice(i, 1); }
    }
    for (let i = pillars.length - 1; i >= 0; i--) { const o = pillars[i]; o.t += dt; if (o.t > o.secs) o.over = true; o.a = Math.max(0, Math.min(1, (o.a || 0) + (o.over ? -dt * 3 : dt * 3))); o.m.material.uniforms.uA.value = o.a * (0.5 + 0.5 * Math.min(1, o.t / Math.max(0.5, o.secs))); if (!o.over && Math.random() < dt * 14) { const a = rnd(0, 6.283); spark(o.m.position.x + Math.cos(a) * 0.48, o.m.position.y + 0.1, o.m.position.z + Math.sin(a) * 0.48, rnd(0.05, 0.12), 0.8, o.f.col[1], V3(0, rnd(1.5, 3.5), 0)); } if (o.over && o.a <= 0) { scene.remove(o.m); o.m.geometry.dispose(); o.m.material.dispose(); pillars.splice(i, 1); } }
  }
  // a new war: everything whole again
  function mend() { for (const f of forts) { f.blow = -1; f.glow = 0; f.lock = 0; f.b.whole(); } bolts.length = 0; }
  return { update, struck, destroy, fire, pillar, arrive, mend, home: (i) => forts[i] && forts[i].home, gone: (i) => !!forts[i] && forts[i].blow >= 0, blast: (i) => (forts[i] ? forts[i].blow : -1), info: () => ({ bolts: bolts.length, line: line.map((m) => m.visible), blow: forts.map((f) => +f.blow.toFixed(2)), sparks: sg.instanceCount }) };
}
