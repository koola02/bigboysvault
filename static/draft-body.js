// A working body (release 125), for Russ Guy1 only: under his moves, his muscles, tendons, breath and blood do what the move asks of them.
// His model carries a small bone in each muscle (GPTcode/3d/out/russguy/samurai). Each moment the engine reads what his joints do (how far,
// how fast, against what), works out how hard each muscle pulls, and the muscle thickens and shortens, or hangs loose and swings. Effort
// drives the heart and the breath; the heart drives what shows in the skin (the pictures russguy-body-*: red veins, green the edge a tight
// muscle throws and the cords, blue where blood comes up). It all runs in the browser, nothing is asked of the server.
const WHO = new Set(['russguy']);
// each muscle: how much thicker when it pulls, how much shorter, how far it stands out (of its own depth), how loose it is at rest
const MUSCLE = { bicep: [0.32, -0.12, 0.008, 1], tricep: [0.26, -0.08, 0.006, 1], delt: [0.18, -0.06, 0.004, 0.6], foreA: [0.3, -0.06, 0.003, 0.5], foreB: [0.3, -0.06, 0.003, 0.5], pec: [0.22, -0.04, 0.006, 1.2], lat: [0.2, -0.03, 0.005, 0.8], trap: [0.24, -0.06, 0.006, 0.5], scap: [0.18, 0, 0.006, 0.3], serr: [0.22, -0.03, 0.004, 0.4], abU: [0.16, -0.04, 0.003, 0.5], abM: [0.16, -0.04, 0.003, 0.6], obl: [0.18, -0.03, 0.004, 0.7], scm: [0.5, -0.04, 0.003, 0.2] };
// cloth and plates that swing: [how quick, how long it hangs, how far it may go (radians)]
const HANG = { gd: [13, 0.16, 0.34], ss: [17, 0.09, 0.3], pf: [15, 0.12, 0.22] };
// (release 127, the owner) his sword: in its scabbard until he attacks, and back there when he runs, or has not used it for a while.
// The seconds into the two moves at which it is in his hand, and home again
const DRAWN = 0.115, HOME = 0.675, REST = 3.2;
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), ease = (now, to, dt, t) => now + (to - now) * (1 - Math.exp(-dt / t));

export function createBody({ THREE }) {
  const all = new WeakMap(), pics = new Map(), v = new THREE.Vector3(), w = new THREE.Vector3(), q = new THREE.Quaternion(), q2 = new THREE.Quaternion(), e = new THREE.Euler(0, 0, 0, 'YXZ'), one = new THREE.Vector3(1, 1, 1), M = new THREE.Matrix4();
  const pic = (url, aniso) => { if (!pics.has(url)) { const t = new THREE.TextureLoader().load(url); t.flipY = false; t.anisotropy = aniso; pics.set(url, t); } return pics.get(url); };

  function make(p) {
    let sk = null; p.body.traverse((o) => { if (o.isSkinnedMesh && (!sk || o.skeleton.bones.length > sk.bones.length)) sk = o.skeleton; });
    const at = {}; if (!sk) return null; sk.bones.forEach((b, i) => { at[b.name] = i; }); if (at.m_rib === undefined) return null;
    const bind = sk.boneInverses.map((m) => m.clone().invert()), T = {};
    for (const b of sk.bones) {                                   // how every bone stood when he was made
      const i = at[b.name], k = b.parent && at[b.parent.name], L = k === undefined || k === null ? bind[i].clone() : M.copy(bind[k]).invert().multiply(bind[i]).clone(), t = { b, p: new THREE.Vector3(), q: new THREE.Quaternion(), up: new THREE.Quaternion() };
      L.decompose(t.p, t.q, w.set(1, 1, 1)); if (k !== undefined && k !== null) t.up.setFromRotationMatrix(bind[k]); t.inv = t.up.clone().invert(); t.qi = t.q.clone().invert(); T[b.name] = t;
    }
    const s = { T, muscles: [], hangs: [], mine: [], heart: 0, bpm: 64, effort: 0, breath: 0, deep: 0.3, pace: 0.6, load: 0, steel: T.sword && T.sheathed ? { out: false, rest: 0, k: 1, after: '', p: new THREE.Vector3(), q: new THREE.Quaternion() } : null, swordAt: null, pump: [0, 0], lean: 0, roll: 0, yawWas: null, nod: 0, nodV: 0, vel: new THREE.Vector3(), acc: new THREE.Vector3(), was: null, rates: {}, u: { uHeart: { value: 0 }, uFlush: { value: 0 }, uTense: { value: new THREE.Vector4() }, uPump: { value: new THREE.Vector2() }, uIn: { value: 0 }, uMouth: { value: new THREE.Vector3() }, uDeep: { value: new THREE.Vector3() } } };
    for (const n of Object.keys(T)) {
      const m = /^m_(\w+?)_([LR])$/.exec(n), h = /^(gd|ss|pf)_([LR])$/.exec(n);
      if (m && MUSCLE[m[1]]) s.muscles.push({ t: T[n], kind: m[1], side: m[2], K: MUSCLE[m[1]], par: sk.bones[at[n]].parent, pull: 0, x: new THREE.Vector3(), xv: new THREE.Vector3(), was: new THREE.Vector3(), vel: new THREE.Vector3(), fresh: true });
      if (h) s.hangs.push({ t: T[n], K: HANG[h[1]], par: sk.bones[at[n]].parent, x: new THREE.Vector3(), xv: new THREE.Vector3(), was: new THREE.Vector3(), vel: new THREE.Vector3(), fresh: true });
    }
    skin(p, s); p.vital = s; return s;
  }
  // his chest and back, and the ink round them, are drawn as if a finger further off, so the sash always lies over them
  const BEHIND = `#include <project_vertex>
    { float k = smoothstep(0.20, 0.15, abs(position.x)) * smoothstep(1.55, 1.51, position.y); vec4 z = projectionMatrix * (mvPosition - vec4(0.0, 0.0, 0.026 * k, 0.0)); gl_Position.z = z.z / z.w * gl_Position.w; }`;
  // his skin: veins and cords that come up, edges that darken, blood that comes and goes with the heart
  function skin(p, s) {
    const aniso = 4;
    p.body.traverse((o) => {
      // going into the scabbard, whatever of the sword is past its mouth is hidden, so the bent blade never shows through
      if (o.isMesh && /^(Russ[ _]sword|Outline[ _]sword)$/.test(o.name)) {
        const m = o.material.clone(); m.onBeforeCompile = (x) => {
          Object.assign(x.uniforms, { uIn: s.u.uIn, uMouth: s.u.uMouth, uDeep: s.u.uDeep });
          x.vertexShader = x.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vAt;').replace('#include <project_vertex>', '#include <project_vertex>\nvAt = transformed;');
          x.fragmentShader = x.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vAt; uniform float uIn; uniform vec3 uMouth, uDeep;').replace('#include <map_fragment>', 'if (uIn > 0.5 && dot(vAt - uMouth, uDeep) > 0.0) discard;\n#include <map_fragment>');
        }; m.customProgramCacheKey = () => 'sword' + m.name; o.material = m; s.swordMesh = o; return;
      }
      if (o.isMesh && o.material.name === 'Ink Body clean') { const m = o.material.clone(); m.onBeforeCompile = (x) => { x.vertexShader = x.vertexShader.replace('#include <project_vertex>', BEHIND); }; m.customProgramCacheKey = () => 'bodyink'; o.material = m; return; }
      if (!o.isMesh || !/^r(body|head|side)$/.test(o.material.name)) return;
      const m = o.material.clone(), name = o.material.name, u = Object.assign({ uBody: { value: pic(p.c.model.replace('.glb', `-body-${name}.webp`), aniso) } }, s.u);
      m.onBeforeCompile = (x) => {
        Object.assign(x.uniforms, u);
        x.vertexShader = x.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vStood;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvStood = position;').replace('#include <project_vertex>', BEHIND);
        x.fragmentShader = x.fragmentShader.replace('#include <common>', `#include <common>
          varying vec3 vStood; uniform sampler2D uBody; uniform float uHeart, uFlush; uniform vec4 uTense; uniform vec2 uPump;`)
          .replace('#include <map_fragment>', `#include <map_fragment>
          { vec3 b = texture2D(uBody, vMapUv).rgb; float arm = smoothstep(0.15, 0.21, abs(vStood.x)), l = step(0.0, vStood.x), nk = smoothstep(1.48, 1.53, vStood.y);
            float tense = mix(mix(uTense.z, uTense.w, nk), mix(uTense.x, uTense.y, l), arm), pump = mix(max(uPump.x, uPump.y) * 0.8, mix(uPump.x, uPump.y, l), arm);
            float edge = smoothstep(1.02 - 0.86 * tense, 1.16 - 0.86 * tense, b.g) * smoothstep(0.06, 0.4, tense);
            diffuseColor.rgb *= mix(vec3(1.0), vec3(0.80, 0.62, 0.56), edge * 0.85);
            float vein = smoothstep(0.25, 0.75, b.r) * clamp(0.22 * pump + 0.75 * tense * (0.45 + 0.55 * pump), 0.0, 1.0) * (0.82 + 0.18 * uHeart);
            diffuseColor.rgb *= mix(vec3(1.0), vec3(0.74, 0.62, 0.66), vein);
            diffuseColor.rgb *= mix(vec3(1.0), vec3(1.02, 0.80, 0.76), b.b * uFlush * (0.86 + 0.14 * uHeart)); }`);
      };
      m.customProgramCacheKey = () => 'body'; o.material = m;
    });
  }

  // turns a bone a little more, about the directions of the whole body (x: nod forward, y: turn left, z: tip right), remembered so it can be taken back
  function turn(s, name, x, y, z) {
    const t = s.T[name]; if (!t || Math.abs(x) + Math.abs(y) + Math.abs(z) < 1e-4) return;
    s.mine.push([t.b, t.b.quaternion.clone()]); q.setFromEuler(e.set(x, y, z)); q2.copy(t.inv).multiply(q).multiply(t.up); t.b.quaternion.premultiply(q2);
  }
  // how a bone is turned from how it stood, in the directions of the whole body
  const turned = (t, out) => out.copy(t.b.quaternion).multiply(t.qi).premultiply(t.up).multiply(t.inv);
  function before(p) { const s = all.get(p); if (!s) return; for (let i = s.mine.length - 1; i >= 0; i--) s.mine[i][0].quaternion.copy(s.mine[i][1]); s.mine.length = 0; if (s.swordAt) { s.T.sword.b.position.copy(s.swordAt); s.swordAt = null; } }
  // whether the sword is out, and when it goes back
  function steel(p, dt) {
    const s = all.get(p), t = s && s.steel; if (!t) return;
    const h = p.hit, e = p.e;
    if (h && /^attack_/.test(h.mv)) { t.rest = 0; t.call = /^attack_(power|leap|hop)/.test(h.mv); if (h.mv === 'attack_draw') t.out = h.t >= DRAWN; else if (h.mv === 'attack_heavy') { t.out = h.t >= 0.03; t.after = ''; } else if (h.mv === 'attack_omni') { if (h.t >= 0.43) t.out = true; else if (h.t >= 0.07) t.out = false; t.after = ''; } else if (h.mv === 'attack_poise') { if (h.t >= 0.07) t.out = false; t.after = ''; } else if (h.mv === 'attack_sheathe') t.out = h.t < HOME; else { t.out = true; t.after = ''; } return; }
    if (!t.out) { if (t.after && e.move === 'stand') p.greet = t.after; t.after = ''; return; }
    t.rest += dt; const other = p.once && !/^(land|look|attack_)/.test(p.once);
    if (!p.greet && p.acts.attack_sheathe && (t.rest > REST || (e.move === 'run' && t.rest > 1.4) || other)) { if (other) t.after = p.once; p.greet = 'attack_sheathe'; }
  }
  // the sword on its way between his hand and the scabbard; as it goes in (into), his hand holds it and its blade looks for the scabbard's mouth
  function carry(s, dt, into) {
    const t = s.steel; if (!t) return; t.k = ease(t.k, t.out ? 0 : 1, dt, t.out ? (t.call ? 0.055 : 0.01) : 0.03); if (t.k > 0.998) t.k = 1; else if (t.k < 0.002) t.k = 0; s.u.uIn.value = t.k > 0.5 || into > 0.5 ? 1 : 0; if (s.u.uIn.value && s.swordMesh) { const y = s.T.saya.b; y.updateWorldMatrix(true, false); s.swordMesh.updateWorldMatrix(true, false); M.copy(s.swordMesh.matrixWorld).invert().multiply(y.matrixWorld); s.u.uMouth.value.set(0, -0.115, 0).applyMatrix4(M); s.u.uDeep.value.set(0, 1, 0).transformDirection(M); } const g = !t.k && into > 0 ? into : t.k ? 1 : 0; if (!g) return;
    const b = s.T.sword.b, h = s.T.sheathed.b; h.updateWorldMatrix(true, false); b.parent.updateWorldMatrix(true, false); M.copy(b.parent.matrixWorld).invert().multiply(h.matrixWorld).decompose(t.p, t.q, w);
    s.mine.push([b, b.quaternion.clone()]); s.swordAt = b.position.clone(); if (into > 0) { v.set(0, 1, 0).applyQuaternion(t.q); w.copy(t.p).addScaledVector(v, 0.16).sub(b.position); if (w.lengthSq() > 4e-4) { q.setFromUnitVectors(v, w.normalize()); q2.copy(q).multiply(t.q); b.quaternion.slerp(q2, into); } } b.position.lerp(t.p, t.k); b.quaternion.slerp(t.q, t.k);
  }

  // something soft fixed to a bone: it stays behind when the bone is jerked, and swings back (metres of the model, in the bone's own directions)
  function swing(o, scale, hz, damp, dt, most, jolt) {
    o.par.updateWorldMatrix(false, false); w.copy(o.t.p).applyMatrix4(o.par.matrixWorld);
    if (o.fresh || w.distanceTo(o.was) > scale * 1.2) { o.fresh = false; o.was.copy(w); o.vel.set(0, 0, 0); o.x.set(0, 0, 0); o.xv.set(0, 0, 0); return; }
    v.copy(w).sub(o.was).divideScalar(dt * scale); o.was.copy(w); const ax = clamp((v.x - o.vel.x) / dt, -60, 60), ay = clamp((v.y - o.vel.y) / dt, -60, 60), az = clamp((v.z - o.vel.z) / dt, -60, 60); o.vel.copy(v);
    o.par.getWorldQuaternion(q).invert(); v.set(-ax, -ay, -az).multiplyScalar(jolt).applyQuaternion(q);
    const W = 2 * Math.PI * hz, n = 3, h = dt / n; for (let i = 0; i < n; i++) { o.xv.addScaledVector(v, h).addScaledVector(o.x, -W * W * h).multiplyScalar(Math.exp(-2 * damp * W * h)); o.x.addScaledVector(o.xv, h); }
    if (o.x.length() > most) o.x.setLength(most);
  }

  function update(p, dt) {
    if (!p.body || !p.acts || !WHO.has(p.c.id)) return;
    let s = all.get(p); if (s === undefined) { s = make(p); all.set(p, s); } if (!s) return;
    dt = clamp(dt, 0.004, 0.05); const T = s.T, en = p.e, hit = p.hit && /^attack_(cut|draw|dash|leap|heavy|poise)/.test(p.hit.mv) ? p.hit : null;
    // ---- what the work is: standing, going, or a cut (its wind-up, the cut, the held end)
    let load = en.move === 'run' ? 0.35 : en.move === 'jump' ? 0.5 : en.move === 'walk' ? 0.12 : 0.04, part = 1;
    if (hit && p.acts[hit.mv]) { part = hit.t / p.acts[hit.mv].getClip().duration; if (hit.mv === 'attack_poise') load = Math.max(load, 0.42); else load = Math.max(load, part < 0.1 ? 0.2 + 4 * part : part < 0.45 ? 0.6 : 0.6 - 1.2 * (part - 0.45)); }      // (release 151) with both hands and the whole body
    s.load = ease(s.load, clamp(load), dt, load > s.load ? 0.05 : 0.16);
    // ---- heart and breath: effort fills in seconds and drains in half a minute
    const work = Math.max(en.move === 'run' ? 0.62 : en.move === 'walk' ? 0.16 : 0.03, hit && part < 0.6 ? 0.25 : 0); s.effort = ease(s.effort, work, dt, work > s.effort ? (hit ? 4 : 9) : 24);
    s.bpm = ease(s.bpm, 62 + 108 * s.effort, dt, 1.2); s.heart = (s.heart + (dt * s.bpm) / 60) % 1; const beat = Math.exp(-s.heart * 5.5) * (1 - Math.exp(-s.heart * 40)) * 1.25 + 0.3 * Math.exp(-(((s.heart - 0.36) / 0.07) ** 2));
    s.pace = 0.62 + 0.75 * s.effort; s.deep = ease(s.deep, 0.3 + 0.7 * s.effort, dt, 1.5); s.breath += dt * 2 * Math.PI * 0.5 * s.pace;
    if (p.cur && (p.cur === p.acts.stand || p.cur === p.acts.stand_s)) { const c = ((p.cur.time / p.cur.getClip().duration) * 2) % 1, d = ((c * 2 * Math.PI - s.breath) % (2 * Math.PI) + 3 * Math.PI) % (2 * Math.PI) - Math.PI; s.breath += d * Math.min(1, dt * 5); }      // in step with the way he stands
    const brace = clamp(s.load * 1.2 - 0.3), air = Math.sin(s.breath) * s.deep * (1 - 0.8 * brace);           // a cut is made on a held breath
    // ---- how the whole of him goes: what it does to his back, neck and head
    p.root.getWorldPosition(w); const sc = p.size / 1.9 || 1;
    if (s.was && s.was.distanceTo(w) < sc * 1.2) { v.copy(w).sub(s.was).divideScalar(dt * sc); s.acc.lerp(q2v(v, s.vel, dt), 1 - Math.exp(-dt / 0.09)); s.vel.copy(v); } else { s.vel.set(0, 0, 0); s.acc.set(0, 0, 0); } (s.was || (s.was = new THREE.Vector3())).copy(w);
    const yaw = p.model ? p.model.rotation.y + p.root.rotation.y : 0, dy = s.yawWas === null ? 0 : ((yaw - s.yawWas + 3 * Math.PI) % (2 * Math.PI)) - Math.PI; s.yawWas = yaw; const spin = clamp(dy / dt, -9, 9), fwd = s.acc.x * Math.sin(yaw) + s.acc.z * Math.cos(yaw), speed = Math.hypot(s.vel.x, s.vel.z);
    s.lean = ease(s.lean, hit ? 0 : clamp(fwd * 0.012, -0.16, 0.14), dt, 0.12); s.roll = ease(s.roll, clamp(-spin * speed * 0.011, -0.16, 0.16), dt, 0.14); s.head = ease(s.head || 0, hit ? 0 : clamp(spin * 0.055, -0.3, 0.3), dt, 0.1);
    s.nodV += (-s.acc.y * 0.05 - s.nod * 150 - s.nodV * 11) * dt; s.nod = clamp(s.nod + s.nodV * dt, -0.12, 0.16);
    turn(s, 'spine', s.lean, 0, s.roll); turn(s, 'chest', s.lean * 0.6 - 0.012 * air, 0, s.roll * 0.5); turn(s, 'neck', s.nod - s.lean * 0.7 + 0.008 * air, s.head * 0.5, -s.roll * 0.6); turn(s, 'head', s.nod * 0.8 - s.lean * 0.5, s.head, -s.roll * 0.6);
    const lift = 0.03 * air * (hit ? 0.25 : 1); turn(s, 'clav_L', 0, 0, lift); turn(s, 'clav_R', 0, 0, -lift);
    // ---- what each joint does
    const rate = (k, x, t = 0.03) => { const r = s.rates[k] || (s.rates[k] = { x, v: 0 }); r.v = ease(r.v, clamp((x - r.x) / dt, -30, 30), dt, t); r.x = x; return r.v; };
    turned(T.spine, q); turned(T.chest, q2); q.multiply(q2); const bend = 2 * q.x * Math.sign(q.w || 1), twist = 2 * q.y * Math.sign(q.w || 1), twistV = rate('twist', twist), bendV = rate('bend', bend);
    turned(T.neck, q); turned(T.head, q2); q.multiply(q2); const look = 2 * q.y * Math.sign(q.w || 1), J = {};
    for (const sd of ['L', 'R']) {
      const g = sd === 'L' ? 1 : -1, U = T['uarm_' + sd], F = T['farm_' + sd], H = T['hand_' + sd]; if (!U || !F || !H) return;
      v.copy(H.p).applyQuaternion(F.b.quaternion); const flex = v.angleTo(F.p);
      v.copy(F.p).applyQuaternion(U.b.quaternion).applyQuaternion(T['clav_' + sd].b.quaternion).applyQuaternion(T['clav_' + sd].up).normalize();       // where the upper arm points, off the chest
      const up = Math.acos(clamp(-v.y, -1, 1)), out = g * v.x, f = v.z, fV = rate('f' + sd, flex), uV = rate('u' + sd, up), aV = rate('a' + sd, f), oV = rate('o' + sd, out), wr = 2 * Math.acos(clamp(Math.abs(q.copy(H.qi).multiply(H.b.quaternion).w))), wV = rate('w' + sd, wr);
      const hold = sd === 'R' || (s.steel && s.steel.out) ? 0.3 : 0.05, L = s.load * (sd === 'R' || (hit && hit.mv !== 'attack_draw') ? 1 : 0.5), bentK = clamp((flex - 0.3) / 1.9), fast = Math.hypot(uV, aV, oV);
      const Z = { bicep: 0.5 * bentK + clamp(fV * 0.05) + 0.5 * L + 0.12 * hold, tricep: clamp(-fV * 0.06) + 0.75 * L * (1 - 0.6 * bentK) + clamp(aV * 0.03), delt: 0.75 * clamp((up - 0.45) / 1.5) + clamp(fast * 0.035) + 0.2 * L, foreA: hold + 0.65 * L + clamp(Math.abs(wV) * 0.03), foreB: hold * 0.8 + 0.55 * L + clamp(Math.abs(wV) * 0.04),
        pec: 0.6 * clamp(0.3 - out) + clamp(aV * 0.05) + clamp(-oV * 0.05) + 0.4 * L, lat: clamp(-uV * 0.06) + 0.35 * L + 0.2 * clamp(-f), trap: 0.8 * clamp((up - 1.1) / 1.1) + 0.3 * L + 0.25 * s.effort * clamp(air), scap: clamp(-f + 0.2) * 0.8 + 0.3 * L, serr: 0.5 * clamp(f) * clamp(up) + 0.45 * L,
        abU: clamp(bend * 1.3) + clamp(bendV * 0.08) + 0.65 * s.load + 0.3 * s.effort * clamp(-air), abM: clamp(bend * 1.1) + clamp(bendV * 0.07) + 0.55 * s.load + 0.3 * s.effort * clamp(-air), obl: clamp(-g * twist * 0.7) + clamp(-g * twistV * 0.07) + 0.4 * s.load, scm: clamp(-g * look * 1.3 - 0.12) + 0.55 * s.load + 0.3 * s.effort * clamp(air) };
      J[sd] = Z; Z.f = f; Z.up = up;
    }
    // ---- and what each muscle does about it: tight in a twentieth of a second, loose again in twice that
    for (const m of s.muscles) {
      const Z = J[m.side], to = clamp(Z[m.kind]), K = m.K; m.pull = ease(m.pull, to, dt, to > m.pull ? 0.04 : 0.1); const a = m.pull, loose = K[3] * (1 - 0.75 * a);
      swing(m, sc, 6.5 + 8 * a, 0.2 + 0.2 * a, dt, 0.011, 0.4 * loose);
      const b = m.t.b; b.position.copy(m.t.p).add(m.x); v.set(0, K[1] * -0.06 * a, K[2] * a).applyQuaternion(m.t.q); b.position.add(v);
      if (m.kind === 'scap') { v.set(clamp(Z.f, -0.6, 0.9) * 0.012, clamp(Z.up - 0.5, 0, 2) * 0.007, 0); v.x *= m.side === 'L' ? 1 : -1; b.position.add(v.applyQuaternion(m.t.inv)); }       // the shoulder blade slides round the ribs
      b.scale.set(1 + 0.5 * K[0] * a, 1 + K[1] * a, 1 + K[0] * a);
    }
    { const r = T.m_rib, b = T.m_belly, k = air; r.b.scale.set(1 + 0.03 * k, 1 + 0.018 * k, 1 + 0.055 * k); v.set(0, 0.006 * k, 0.003 * k).applyQuaternion(r.inv); r.b.position.copy(r.p).add(v); if (b) { const j = Math.sin(s.breath - 0.7) * s.deep * (1 - brace) - 0.6 * brace; b.b.scale.set(1 + 0.01 * j, 1, 1 + 0.05 * j); } }
    // ---- cloth and plates
    for (const h of s.hangs) {
      swing(h, sc, h.K[0] / (2 * Math.PI), 0.3, dt, h.K[1] * h.K[2], 0.2); const b = h.t.b; v.copy(h.x).applyQuaternion(h.t.up); s.mine.push([b, b.quaternion.clone()]);
      w.set(0, -h.K[1], 0); v.add(w); q.setFromUnitVectors(w.normalize(), v.normalize()); q2.copy(h.t.inv).multiply(q).multiply(h.t.up); b.quaternion.premultiply(q2);
    }
    // ---- what shows in the skin
    const top = (Z) => Math.max(Z.bicep, Z.tricep, Z.foreA) , tz = s.u.uTense.value, tense = { x: top(J.R), y: top(J.L), z: clamp(0.5 * (J.L.abU + J.R.pec) ), w: clamp(Math.max(J.L.scm, J.R.scm, 0.8 * J.L.trap)) };
    for (const k of ['x', 'y', 'z', 'w']) tz[k] = ease(tz[k], clamp(tense[k]), dt, clamp(tense[k]) > tz[k] ? 0.05 : 0.14);
    s.pump[0] = ease(s.pump[0], clamp(0.5 * s.effort + 0.9 * s.load), dt, s.load > 0.5 ? 1.2 : 14); s.pump[1] = ease(s.pump[1], clamp(0.5 * s.effort + 0.7 * s.load), dt, s.load > 0.5 ? 1.6 : 14); s.u.uPump.value.set(s.pump[0], s.pump[1]);
    s.u.uFlush.value = ease(s.u.uFlush.value, clamp(0.08 + 0.95 * s.effort), dt, 1.5); s.u.uHeart.value = clamp(beat);
    { const x = p.hit && p.hit.mv === 'attack_sheathe' ? clamp((p.hit.t - 0.36) / 0.06) : 0; carry(s, dt, x * x * (3 - 2 * x)); }
  }
  function q2v(now, was, dt) { return acc.set(clamp((now.x - was.x) / dt, -45, 45), clamp((now.y - was.y) / dt, -45, 45), clamp((now.z - was.z) / dt, -45, 45)); }
  const acc = new THREE.Vector3();
  return { before, steel, update, pics };
}
