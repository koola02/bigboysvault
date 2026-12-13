// Everybody falls when their health is gone, and lies there until they are back (the owner, 13 Dec 2026: "create a dead or slain animation of all
// characters and shadows ... Make it so realistic ... their lying on the ground animation - should be different per character which suits to their
// costumes ... Their body will remain there until they respawn. Respawn time is 10 seconds ... Assign a respawn point at the very end of the map -
// 1 each per team").
//
// The falls are files of their own, one for each character (static/draft-falls/<id>.glb: no shape and no picture, only the character's bones and two
// moves, `fall` and `lie`), so that nobody's own file had to be touched. How they are made: GPTcode/docs/ORDER-FALLS-13DEC.md, GPTcode/3d/kits/fall.
// A character whose file isn't there yet (or doesn't load) simply goes over backwards.
const DIR = '/static/draft-falls/';
const V = 1;                                                    // raise it when one of the files changes (and the same number in draft-fetch.js)
// per character: when which part meets the ground ([seconds, how hard 0 to 1]), the middle of the lying body as the character stands (to the side, ahead; metres of the model), how long it is
export const BODIES = {};
// whoever has no drawing with shut eyes gets lids: where the eyes are on the face as it was made (middle, half as wide, half as high; metres of the model), how far forward the face is there (in the middle of an eye, and how fast
// it goes back towards the ear), the colour of the skin round them and of the lashes. (The Emissary and the shadows have no eyes to be seen.)
const LIDS = {
  ray: { mesh: /^Kairi_head/, eyes: [[-0.0436, 0.6905, 0.0215, 0.0150], [0.0414, 0.6913, 0.0215, 0.0150]], z: [0.124, 0.78, 0.014], skin: '#f8e3d8', line: '#2a2030' },
  yuna: { mesh: /^Drawn/, eyes: [[-0.0342, 0.6590, 0.0265, 0.0205], [0.0590, 0.6612, 0.0265, 0.0205]], z: [0.070, 0.60, 0.016], skin: '#fbe6dc', line: '#4a2430' },
  taurion: { mesh: /^Taurion_body/, mat: /^Taurion head/, own: true, eyes: [[-0.0387, 0.7968, 0.0205, 0.0098], [0.0370, 0.7979, 0.0205, 0.0098]], z: [0.090, 0.70, 0.016], skin: '#c99a80', line: '#3a2620' },
};
const PLAIN = { hits: [[0.5, 0.7]], lie: [0, -0.8], long: 1.6 }, TILT = 0.62;      // (TILT: how long going over takes without a file)

export function createFalls({ THREE, W, model, sunk = () => 0, onLand = () => {}, bases: BASES = [], off = false }) {
  const asked = new Map();
  const soft = (k) => { k = Math.max(0, Math.min(1, k)); return k * k * (3 - 2 * k); };
  const clipsOf = (id) => { if (!asked.has(id)) asked.set(id, model(`${DIR}${id}.glb?v=${V}`).then((m) => m.clips, () => { setTimeout(() => asked.delete(id), 20000); return []; })); return asked.get(id); };
  // its two moves, brought as soon as it is in the battle, so that they are there when they are needed
  function fetch(p) {
    if (p.fallAsked || !p.done || !p.mixer || !BODIES[p.c.id]) return; p.fallAsked = true;
    clipsOf(p.c.id).then((clips) => {
      if (p.gone || !p.mixer) return; for (const k of ['fall', 'lie']) { const c = clips.find((q) => q.name === k); if (!c) continue; const a = p.mixer.clipAction(c); if (k === 'fall') { a.setLoop(THREE.LoopOnce, 1); a.clampWhenFinished = true; } p.acts[k] = a; }
      if (!clips.length) p.fallAsked = false;
    });
  }
  // how the ground lies under a body lying there: its height in the middle, and its slope ahead and to the right
  function ground(p, B, k) {
    const e = p.e, f = e.face, s = p.size / (B.tall || 1.7), ax = Math.cos(f), ay = Math.sin(f), rx = -ay, ry = ax, at = (a, r) => W.heightAt(e.x + ax * a - rx * r, e.y + ay * a - ry * r);      // (r: to the body's own left, as its file has it)
    const ca = B.lie[1] * s, cr = B.lie[0] * s, h = B.long * s * 0.42, w = 0.28 * s, lim = (v) => Math.max(-0.42, Math.min(0.42, v));
    const sa = lim((at(ca + h, cr) - at(ca - h, cr)) / (2 * h)), sr = lim((at(ca, cr + w) - at(ca, cr - w)) / (2 * w)), y = (at(ca, cr) * 2 + at(ca + h, cr) + at(ca - h, cr)) / 4 - sa * ca - sr * cr;
    const g = W.heightAt(e.x, e.y); return { y: Math.max(-0.5, Math.min(0.5, y - g)) * k, a: Math.atan(sa) * k, r: Math.atan(sr) * k };
  }
  // the lids: drawn over the eyes on the face itself, so they are right from every side
  function lids(p) {
    const L = LIDS[p.c.id]; if (!L || p.lid || !p.body || (p.lidWait = (p.lidWait || 0) + 1) < 4) return; const u = p.lid = { uLid: { value: 0 } }, V = (a) => `vec4(${a.map((n) => n.toFixed(5)).join(',')})`, C = (h) => { const c = new THREE.Color(h); return `vec3(${c.r.toFixed(4)},${c.g.toFixed(4)},${c.b.toFixed(4)})`; }, done = new Map();
    p.body.traverse((o) => {
      if (!o.isMesh || !L.mesh.test(o.name) || Array.isArray(o.material) || /Ink/.test(o.material.name) || (L.mat && !L.mat.test(o.material.name))) return; let m = o.material; if (done.has(m)) { o.material = done.get(m); return; }
      const was = m.onBeforeCompile, key = m.customProgramCacheKey.bind(m), m0 = m; if (L.own) m = m.clone(); done.set(m0, m); o.material = m;
      m.onBeforeCompile = (h, r) => {
        was.call(m0, h, r); Object.assign(h.uniforms, u); h.vertexShader = h.vertexShader.replace('void main() {', 'varying vec3 vLid;\nvoid main() {\n  vLid = position;');
        h.fragmentShader = h.fragmentShader.replace('void main() {', `varying vec3 vLid; uniform float uLid;
          vec3 lidded(vec3 c) { if (uLid < 0.01) return c; for (int i = 0; i < 2; i++) { vec4 E = i == 0 ? ${V(L.eyes[0])} : ${V(L.eyes[1])}; vec2 e = (vLid.xy - E.xy) / E.zw; float w = max(fwidth(e.y), 0.02); if (abs(e.x) > 1.25 || abs(e.y) > 1.4) continue;
            if (abs(vLid.z - (${L.z[0].toFixed(4)} - ${L.z[1].toFixed(4)} * (abs(vLid.x) - abs(E.x)))) > ${L.z[2].toFixed(4)}) continue;
            float on = 1.0 - smoothstep(0.90, 1.10, length(e * vec2(0.93, 0.90))), shut = -0.20 - 0.34 * (1.0 - e.x * e.x), rim = mix(1.1, shut, uLid), over = smoothstep(rim - w, rim + w, e.y); if (uLid > 0.97) over = 1.0;
            c = mix(c, ${C(L.skin)}, on * over); float thick = 0.15 * (1.0 - 0.75 * e.x * e.x), line = (1.0 - smoothstep(thick - w, thick + w, abs(e.y - rim))) * (1.0 - smoothstep(0.98, 1.08, abs(e.x))); c = mix(c, ${C(L.line)}, line * smoothstep(0.05, 0.3, uLid)); } return c; }
          void main() {`).replace('#include <opaque_fragment>', 'outgoingLight = lidded(outgoingLight);\n#include <opaque_fragment>');
      };
      m.customProgramCacheKey = () => key() + '-lid' + p.c.id; m.needsUpdate = true;
    });
  }
  // before its move: is it falling, lying, or up again? -> the move to play now, or nothing
  function step(p, dt) {
    const e = p.e; if (!off) fetch(p); lids(p); if (p.lid) p.lid.uLid.value = e.dead && p.down ? soft((p.down.t - 0.3) / 0.35) : 0;
    if (!e.dead) { e.laid = false; if (p.down) up(p); return ''; } if (e.seized) return '';      // (in a titan's fist: hanging there)
    if (!p.down) {      // the blow that did it
      p.down = { t: 0, n: 0 }; if (e.laid) { p.down.t = p.acts.fall ? p.acts.fall.getClip().duration - 0.02 : TILT; p.down.n = 99; p.cur = null; }      // (let fall by a titan: on the ground already)
      p.hit = null; p.once = p.greet = ''; p.dip = 0; p.still = 0; p.holds = null; p.want = null; if (p.mood) p.mood.holdT = 0;
    }
    p.hit = null; p.once = p.greet = ''; p.still = 0; if (p.vital && p.vital.steel) Object.assign(p.vital.steel, { out: true, rest: 0, after: '' });      // (the samurai's sword is out of its scabbard, or what lies on the ground would be hidden as if put away)
    const d = p.down; if (d.t === 0 && !e.other && (e.z > 0.02 || e.vz > 0)) return 'jump';      // (in the air: to the ground first)
    d.t += dt; e.move = 'stand'; const a = p.acts, B = BODIES[p.c.id] || PLAIN, len = a.fall ? a.fall.getClip().duration : TILT;
    for (const q of a.fall ? B.hits : PLAIN.hits) if (d.n < (a.fall ? B.hits : PLAIN.hits).indexOf(q) + 1 && d.t >= q[0]) { d.n++; onLand(p, q[1], d.n); }
    if (!a.fall) return 'stand'; if (d.t >= len && a.lie) { if (!d.lies) { d.lies = true; a.lie.reset(); a.lie.mix = 1; a.lie.mixV = 0; a.lie.enabled = true; a.lie.play(); a.fall.mix = 0; a.fall.stop(); p.cur = a.lie; } return 'lie'; } return 'fall';
  }
  // after it: the body lies as the ground does
  function lay(p) {
    const d = p.down; if (!d || !p.model) return; const a = p.acts, B = a.fall ? BODIES[p.c.id] || PLAIN : PLAIN, len = a.fall ? a.fall.getClip().duration : TILT, k = soft(d.t / (len * 0.8)), g = ground(p, B, k), m = p.model;
    // (a body on the ground has its cloth folded over itself: the ink line behind it is moved further back, so that it never shows through as a black patch)
    if (!d.inks) { d.inks = []; m.traverse((o) => { const q = o.isMesh && o.material && !Array.isArray(o.material) && o.material.userData.back; if (q && !d.inks.includes(o.material)) d.inks.push(o.material); }); } for (const q of d.inks) q.userData.back.value = q.userData.rest + (Math.max(0.07, q.userData.rest) - q.userData.rest) * Math.min(1, d.t / 0.5);
    m.rotation.order = 'YXZ'; m.position.y += g.y; m.rotation.x = -g.a; m.rotation.z = g.r;
    if (!a.fall) { const t = Math.min(1, d.t / TILT); m.rotation.x -= (Math.PI / 2 - 0.06) * t * t; m.position.y += 0.1 * p.size * t * t; }
    { const s = (p.size / (B.tall || 1.7)) * k, f = p.e.face, l = p.lieAt || (p.lieAt = [0, 0, 0]); const h = a.fall ? p.hipsB || (p.hipsB = p.body.getObjectByName('hips')) : null, end = soft((d.t / len - 0.6) / 0.4), X = p.e.x + (Math.cos(f) * B.lie[1] + Math.sin(f) * B.lie[0]) * s, Y = p.e.y + (Math.sin(f) * B.lie[1] - Math.cos(f) * B.lie[0]) * s; let hx = X, hy = Y; if (h) { h.updateWorldMatrix(true, false); hx = h.matrixWorld.elements[12]; hy = h.matrixWorld.elements[14]; } l[0] = hx + (X - hx) * end; l[1] = hy + (Y - hy) * end; l[2] = 0.28 + 0.14 * end; }      // (the shadow on the ground is under the body)
    if (p.shade) { const s = p.size / (B.tall || 1.7), f = p.e.face, q = k; p.shade.position.x = (Math.cos(f) * B.lie[1] + Math.sin(f) * B.lie[0]) * s * q; p.shade.position.z = (Math.sin(f) * B.lie[1] - Math.cos(f) * B.lie[0]) * s * q; if (!d.was) d.was = p.shade.scale.clone(); p.shade.rotation.y = -f; p.shade.scale.set(d.was.x + (B.long * s * 1.15 - d.was.x) * q, 1, d.was.z + (0.62 * s * 1.3 - d.was.z) * q); }
  }
  // up again, somewhere else: straight into standing there, nothing of the fall left
  function up(p) {
    for (const q of p.down.inks || []) q.userData.back.value = q.userData.rest;
    if (p.shade && p.down.was) { p.shade.scale.copy(p.down.was); p.shade.rotation.y = 0; } p.down = null; p.lieAt = null; const a = p.acts; if (!a) return; for (const k of Object.keys(a)) if (a[k]) { a[k].stop(); if (a[k].mix !== undefined) { a[k].mix = 0; a[k].mixV = 0; } } for (const k of Object.keys(p.over || {})) { p.over[k].k = 0; p.over[k].act.stop(); }
    if (a.stand) { a.stand.reset(); a.stand.mix = 1; a.stand.play(); p.cur = a.stand; p.mixer.update(0); } p.last = 'stand'; p.yaw = null; p.hit = null; p.once = p.greet = '';
    if (p.model) { p.model.rotation.x = p.model.rotation.z = 0; } if (p.shade) p.shade.position.x = p.shade.position.z = 0;
  }
  // what swings by itself on somebody standing (hair, a coat, a breath) has no say in a body that lies there: its bones are kept as the move has them
  function keep(p) { const d = p.down; if (!d || !p.acts.fall || !p.body) return; if (!d.bones) { d.bones = []; p.body.traverse((o) => { if (o.isBone) d.bones.push([o, o.quaternion.clone(), o.position.clone(), o.scale.clone()]); }); } for (const [o, q, v, s] of d.bones) { q.copy(o.quaternion); v.copy(o.position); s.copy(o.scale); } }
  function back(p) { const d = p.down; if (!d || !d.bones) return; const k = soft(d.t / 0.2); for (const [o, q, v, s] of d.bones) { if (k >= 1) { o.quaternion.copy(q); o.position.copy(v); o.scale.copy(s); } else { o.quaternion.slerp(q, k); o.position.lerp(v, k); o.scale.lerp(s, k); } } }

  // ---------------------------------------------------------------- where the two sides come back: a ring of light on the ground, blue for one's own side and red for the other
  const marks = [];
  function base(scene, i) {
    const g = new THREE.RingGeometry(1.55, 1.75, 56), g2 = new THREE.CircleGeometry(1.5, 48), mat = (o) => new THREE.MeshBasicMaterial({ color: 0x6fc3ff, transparent: true, opacity: o, depthWrite: false, side: THREE.DoubleSide }), w = new THREE.Group(); w.add(new THREE.Mesh(g, mat(0.85)), new THREE.Mesh(g2, mat(0.16)));
    const [x, y] = BASES[i]; for (const m of w.children) { m.geometry.rotateX(-Math.PI / 2); const a = m.geometry.attributes.position; for (let j = 0; j < a.count; j++) a.setY(j, W.heightAt(x + a.getX(j), y + a.getZ(j)) + 0.05); m.frustumCulled = true; m.geometry.computeBoundingSphere(); }
    w.position.set(x, 0, y); scene.add(w); marks[i] = w;
  }
  let pulse = 0;
  function bases(scene, show, mine, dt) {
    if (!show) { for (const m of marks) if (m) m.visible = false; return; } pulse += dt;
    for (let i = 0; i < BASES.length; i++) { if (!marks[i]) base(scene, i); const m = marks[i]; m.visible = true; const c = i === mine ? 0x6fc3ff : 0xff7a6b; m.children.forEach((q, j) => { q.material.color.setHex(c); q.material.opacity = j ? 0.13 + 0.05 * Math.sin(pulse * 2) : 0.8; }); }
  }
  return { step, lay, keep, back, bases, info: (p) => (p && p.down ? { t: +p.down.t.toFixed(2), lies: !!p.down.lies, file: !!(p.acts && p.acts.fall) } : null) };
}
