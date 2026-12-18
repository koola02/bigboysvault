// The creeps (the owner, 14 Dec 2026: "In game creeps. Blue - blue side (reference). Change color to red for the other side"): each side's infantry, casters and siege, walking the winding path to the other side's base and
// fighting on the way. Where each of them is, whom it strikes and what is left of it is worked out by the server, the same for everybody (src/draft_creep.rs); here they are shown: the model, its moves, what they throw,
// their shadows. To the rest of the game each is somebody who stands there and can be struck (`parts`), as high and as wide as it is.
// The models are GPTcode 3d/out/creeps (docs/CREEPS-BUILD.md): one for near by, a light one for far off, and one picture for each side.
import { tune } from '/static/draft-tune.js?v=201';

const V = 2, DIR = '/static/draft-creeps/';
// as src/draft_creep.rs has them. size: metres. walk and run: seconds and metres a second of those moves. lands: when, in its attack, the blow falls or the shot leaves; from: where from (its left, up, ahead; metres); flies: squares a second
export const CREEPS = [
  { id: 'melee', name: 'Melee Infantry', many: 3, health: 40, defense: 3, hit: 2, far: 1.6, see: 11, xp: 20, size: 1.3, lands: 0.4, moves: ['attack', 'attack2'], run: 2.4, wide: 0.3, shade: [1.2, 1.0] },
  { id: 'caster', name: 'Ranged Caster', many: 2, health: 50, defense: 4, hit: 3, far: 8.5, see: 12, xp: 28, size: 1.49, lands: 0.5, moves: ['attack', 'attack2'], run: 2.8, wide: 0.3, shade: [1.15, 1.05], from: [[-0.394, 1.073, 0.875], [-0.535, 1.212, 0.344]], flies: 11, ball: 0.09 },
  { id: 'siege', name: 'Heavy Siege', many: 1, health: 100, defense: 6, hit: 8, far: 10, see: 13, xp: 45, size: 2.05, lands: 0.9, moves: ['attack'], run: 2.0, wide: 0.5, shade: [1.9, 1.65], from: [[0, 1.55, 0.92]], flies: 13, ball: 0.13 },
];
const M = 1.765 / 2.4, LATE = 190, GLOW = [0x8fe6ff, 0xff8a4a], sizeOf = (K) => tune(`creep.${K.id}.size`, K.size), fastOf = (K) => tune(`creep.${K.id}.fast`, 100) / 100;

export function createCreeps({ THREE, scene, W, phone, mine, sound, warm }) {
  const got = [], all = new Map(), spare = new Map(), balls = [], NEAR = phone ? 5 : 13, v = new THREE.Vector3(), cone = new THREE.Frustum(), mat4 = new THREE.Matrix4(), ball = new THREE.Sphere(new THREE.Vector3(), 1.5); let coming = null, shown = false, Skel = null;
  // its shadow on the ground, with the same clear edge as a character's (those are drawn by the ground itself, which has room for ten: static/draft-grass.js), a little over the ground so that none of it is hidden in it
  const shadeM = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'), g = x.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, 'rgba(34,28,40,.46)'); g.addColorStop(0.84, 'rgba(34,28,40,.46)'); g.addColorStop(1, 'rgba(34,28,40,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -8 }); })(), shadeG = new THREE.PlaneGeometry(1, 1); shadeG.rotateX(-Math.PI / 2);
  const shadow = () => { const m = new THREE.Mesh(shadeG, shadeM); m.renderOrder = 1; return m; };
  // ---------------------------------------------------------------- the models, fetched once, before the battle opens
  async function picture(url) {
    const t = await new THREE.TextureLoader().loadAsync(url); if (phone) { const c = document.createElement('canvas'); c.width = c.height = 512; const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(t.image, 0, 0, 512, 512); t.image = c; }
    t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
  }
  function ready(rest = async () => {}) {
    if (coming) return coming; coming = (async () => {
      const [{ GLTFLoader }, SU, { DRACOLoader }] = await Promise.all([import('/static/vendor/three/jsm/loaders/GLTFLoader.js'), import('/static/vendor/three/jsm/utils/SkeletonUtils.js'), import('/static/vendor/three/jsm/loaders/DRACOLoader.js')]), L = new GLTFLoader(), dr = new DRACOLoader(); Skel = SU.clone; dr.setDecoderPath('/static/vendor/three/draco/'); L.setDRACOLoader(dr);
      for (const [i, K] of CREEPS.entries()) {
        await rest(); const f = (n) => `${DIR}${K.id}${n}?v=${V}`, [near, far, ...pic] = await Promise.all([L.loadAsync(f('.glb')), L.loadAsync(f('-far.glb')), picture(f('-blue.webp')), picture(f('-red.webp'))]);
        const G = { near, far, paint: pic.map((map) => new THREE.MeshBasicMaterial({ map, toneMapped: false })), clips: new Map(near.animations.map((c) => [c.name, c])) }; let side = THREE.FrontSide;
        for (const g of [near, far]) { g.scene.updateMatrixWorld(true); g.scene.traverse((o) => { if (!o.isMesh) return; const ink = /Ink/.test(o.material.name); o.userData.ink = ink; if (ink) { G.ink = G.ink || new THREE.MeshBasicMaterial({ color: 0x14161c, side: o.material.side, toneMapped: false }); o.material = G.ink; } else { side = o.material.side; o.material = G.paint[0]; } o.frustumCulled = false; }); }
        for (const m of G.paint) m.side = side;
        if (warm) for (const g of [near, far]) for (const m of G.paint) { paint(g.scene, m); await warm(g.scene); await rest(); } got[i] = G;
      }
    })().catch((err) => { console.error(err); coming = null; }); return coming;
  }
  const paint = (root, m) => root.traverse((o) => { if (o.isMesh && !o.userData.ink) o.material = m; });
  // one body: near by, or light. Those no longer needed wait for the next wave
  function body(i, far) {
    const key = `${i}${far}`, l = spare.get(key); if (l && l.length) return l.pop(); const G = got[i], root = Skel((far ? G.far : G.near).scene), mixer = new THREE.AnimationMixer(root), acts = {}; root.traverse((o) => { if (o.isMesh) o.frustumCulled = false; });
    for (const c of (far ? G.far : G.near).animations) { const a = acts[c.name] = mixer.clipAction(c); if (!/^(idle|walk|run)$/.test(c.name)) { a.setLoop(THREE.LoopOnce, 1); a.clampWhenFinished = true; } } return { key, root, mixer, acts, now: '' };
  }
  function free(b) { b.root.removeFromParent(); b.mixer.stopAllAction(); b.now = ''; if (!spare.has(b.key)) spare.set(b.key, []); spare.get(b.key).push(b); }
  function wear(q, far) {
    const was = q.b, b = body(q.kind, far), t = was && was.acts[was.now] ? was.acts[was.now].time : 0; paint(b.root, got[q.kind].paint[q.side]); q.model.add(b.root); q.b = b; q.far = far; play(q, was ? was.now : 'idle', 0, t); if (was) free(was); }
  function play(q, name, fade = 0.15, at = 0, rate = 1) {
    const b = q.b, a = b.acts[name]; if (!a) return; if (b.now === name && a.loop !== THREE.LoopOnce) { a.timeScale = rate; return; } const o = b.acts[b.now]; a.reset(); a.time = at; a.timeScale = rate; a.play();
    if (o && o !== a) { if (fade) a.crossFadeFrom(o, fade, false); else o.stop(); } b.now = name;
  }
  // ---------------------------------------------------------------- the server's news
  const rows = (w) => (w && w.cr) || [];
  function take(w) {
    const now = performance.now(), here = new Set();
    for (const [k, kind, side, wave, x, y, f, act, hp, n, ax, ay, breaker] of rows(w)) {
      here.add(k); let q = all.get(k); const K = CREEPS[kind]; if (!K) continue;
      if (!q) { const c = { id: 'creep', name: K.name, size: K.size * M }; q = { k, kind, side, K, c, creep: true, done: false, size: c.size, wide: 0, u: { hp, show: 0 }, s: [], n, e: { c, x, y, z: 0, face: f, move: 'stand', t: 0, cyc: 0, floor: 0, other: true }, root: new THREE.Group(), model: new THREE.Group(), blows: [], owe: Math.random() * 0.05, fell: 0 }; q.root.add(q.model); all.set(k, q); if (breaker) { q.breaker = true; q.size *= 1.28; q.model.scale.multiplyScalar(1.28); } }      // (behind a fallen tower by the base: bigger and stronger, the owner, 18 Dec 2026)
      q.wave = wave; if (hp < q.u.hp) q.u.show = 4; q.u.hp = hp; if (n !== q.n) { q.blows.push({ t: now, n, x: ax, y: ay }); q.n = n; }
      q.s.push({ t: now, x, y, f, act }); if (q.s.length > 12) q.s.shift();
    }
    for (const [k, q] of all) if (!here.has(k)) { if (!q.out) q.out = now; }
  }
  function drop(q) { if (q.b) free(q.b); q.b = null; q.root.removeFromParent(); all.delete(q.k); }
  function clear() { for (const q of [...all.values()]) drop(q); for (const b of balls) { b.m.removeFromParent(); b.on = false; } }
  // ---------------------------------------------------------------- what they throw: a ball of light, and where it bursts
  const ballG = new THREE.SphereGeometry(1, 14, 10), haloT = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,.9)'); g.addColorStop(0.35, 'rgba(255,255,255,.35)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })();
  const coreM = GLOW.map((g) => new THREE.MeshBasicMaterial({ color: new THREE.Color(g).lerp(new THREE.Color(0xffffff), 0.55), toneMapped: false })), ironM = new THREE.MeshBasicMaterial({ color: 0x2a2d35, toneMapped: false });
  function shot() { let b = balls.find((z) => !z.on); if (!b) { const m = new THREE.Group(), core = new THREE.Mesh(ballG, coreM[0]), halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloT, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false })); m.add(core, halo); b = { m, core, halo, a: new THREE.Vector3(), b: new THREE.Vector3() }; balls.push(b); } b.on = true; b.t = 0; scene.add(b.m); return b; }
  function fire(q, to) {
    const K = q.K, i = to.n % K.moves.length, o = K.from[i], s = (sizeOf(K) / K.size) * M, c = Math.cos(q.e.face), n = Math.sin(q.e.face), b = shot(), big = K.ball * (sizeOf(K) / K.size); b.a.set(q.e.x + (c * o[2] + n * o[0]) * s, W.heightAt(q.e.x, q.e.y) + o[1] * s, q.e.y + (n * o[2] - c * o[0]) * s);
    const who = [...all.values()].find((z) => z !== q && Math.hypot(z.e.x - to.x, z.e.y - to.y) < 1); b.who = who || null; b.b.set(to.x, W.heightAt(to.x, to.y) + (who ? who.size * 0.55 : 0.75), to.y); b.long = Math.max(0.1, Math.hypot(b.b.x - b.a.x, b.b.z - b.a.z) / K.flies); b.big = big; b.heavy = q.kind === 2; b.core.visible = true; b.core.material = b.heavy ? ironM : coreM[q.side]; b.core.scale.setScalar(big); b.halo.material.color.setHex(GLOW[q.side]); b.halo.scale.setScalar(big * 7); b.halo.material.opacity = 1; b.m.position.copy(b.a);
    noise(b.heavy ? 'slam' : 'power_burst', q.e, b.heavy ? 0.35 : 0.12);
  }
  const noise = (n, e, vol) => { const s = sound && sound(); if (s) s.at(n, e.x, e.y, vol); };
  function fly(dt) {
    for (const b of balls) { if (!b.on) continue; b.t += dt; const k = b.t / b.long;
      if (k < 1) { if (b.who && b.who.done && !b.who.fell) b.b.set(b.who.e.x, W.heightAt(b.who.e.x, b.who.e.y) + b.who.size * 0.55, b.who.e.y); b.m.position.lerpVectors(b.a, b.b, k); if (b.heavy) b.m.position.y += 4 * k * (1 - k) * Math.min(1.2, b.long); }
      else { const u = (b.t - b.long) / 0.28; if (u >= 1) { b.on = false; b.m.removeFromParent(); continue; } if (b.core.visible) { b.core.visible = false; b.m.position.copy(b.b); noise(b.heavy ? 'hit_ground' : 'bite', { x: b.b.x, y: b.b.z }, b.heavy ? 0.4 : 0.12); } b.halo.scale.setScalar(b.big * (b.heavy ? 15 : 10) * (0.6 + u)); b.halo.material.opacity = 1 - u; } }
  }
  // ---------------------------------------------------------------- a moment
  const turn = (a, b, k) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * k;
  function update(dt, on, camera) {
    if (!on) { if (shown) { shown = false; clear(); } return; } shown = true; const now = performance.now(); fly(dt); if (!all.size) return; camera.updateMatrixWorld(); cone.setFromProjectionMatrix(mat4.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    for (const q of [...all.values()]) {
      const K = q.K, G = got[q.kind], e = q.e, t = now - LATE, s = q.s; if (!G) { ready(); continue; } if (q.out && t > q.out) { drop(q); continue; }
      // where it is now, between the places the server told
      while (s.length > 2 && s[1].t <= t) s.shift(); const a = s[0], b = s[1]; if (!a) continue; let x = a.x, y = a.y, f = a.f; const act = b && t >= b.t ? b.act : a.act; if (b && t > a.t) { const k = Math.min(1, (t - a.t) / Math.max(1, b.t - a.t)); if (Math.hypot(b.x - a.x, b.y - a.y) < 4) { x = a.x + (b.x - a.x) * k; y = a.y + (b.y - a.y) * k; } else { x = b.x; y = b.y; } f = turn(a.f, b.f, k); }
      const moved = Math.hypot(x - e.x, y - e.y); if (dt > 0 && moved < 3) q.pace = (q.pace || 0) + (moved / dt - (q.pace || 0)) * Math.min(1, dt * 8); e.x = x; e.y = y; const g = W.heightAt(x, y); q.g = q.g == null || Math.abs(g - q.g) > 1 ? g : q.g + (g - q.g) * Math.min(1, dt * 12); e.z = q.g; e.face = q.done ? turn(e.face, f, Math.min(1, dt * 12)) : f;
      const big = sizeOf(K) / K.size; q.size = q.c.size = K.size * big * M; q.wide = Math.max(0, K.wide * big * M - 0.12); q.model.scale.setScalar(big * M);
      const d = Math.hypot(camera.position.x - x, camera.position.z - y), far = q.far ? d > NEAR - 1 : d > NEAR; if (!q.b || (far !== q.far && !q.fell)) wear(q, far);
      if (!q.done) { q.shade = shadow(); q.model.rotation.y = 0; q.root.add(q.shade); scene.add(q.root); q.done = true; }
      q.root.position.set(x, q.g, y); q.model.rotation.y = Math.PI / 2 - e.face; q.shade.rotation.y = q.model.rotation.y; e.move = act === 1 ? 'run' : 'stand'; e.dead = act === 2; if (e.dead) q.u.hp = 0;
      // its move: falling, striking, going, standing
      if (act === 2) { if (!q.fell) { q.fell = now; q.hit = null; play(q, q.k % 2 ? 'fall' : 'fall2', 0.12); noise('land_rock', e, 0.25); } }
      else {
        const w = q.blows[0]; if (w && w.t <= t) { q.blows.shift(); q.hit = { t: 0, w, rate: Math.max(1, fastOf(K)), shot: false }; play(q, K.moves[w.n % K.moves.length], 0.1, 0, q.hit.rate); }
        const h = q.hit; if (h) { h.t += dt * h.rate; if (!h.shot && h.t >= K.lands) { h.shot = true; if (K.from) fire(q, h.w); else noise('bite', e, 0.18); } const c = G.clips.get(q.b.now); if ((h.t > K.lands + 0.25 && act === 1) || !c || h.t >= c.duration - 0.02) q.hit = null; }
        if (!q.hit) { if (act === 1 || q.pace > 0.5) play(q, 'run', 0.18, 0, Math.max(0.5, Math.min(2.2, (q.pace || 1) / (K.run * big * M)))); else play(q, 'idle', 0.2); }
      }
      // beaten, it lies there a while, and then it is gone into the ground
      const lies = q.fell ? (now - q.fell) / 1000 : 0, down = Math.max(0, lies - 3.6) / 1.2; q.model.position.y = -down * down * 0.6 * big; q.shade.scale.set(K.shade[0] * big * M * (1 + Math.min(1, lies) * 0.5), 1, K.shade[1] * big * M * (1 + Math.min(1, lies) * 0.8)); q.shade.visible = down < 0.8; q.shade.position.y = 0.06;
      // (who can't be seen doesn't move its joints; far off a little less often)
      ball.center.set(x, q.g + q.size / 2, y); const seen = d < 75 && cone.intersectsSphere(ball); q.root.visible = seen; q.owe += dt; if (seen && q.owe >= (d > 35 ? 0.1 : d > NEAR ? (phone ? 0.05 : 0.033) : phone ? 0.03 : 0)) { q.b.mixer.update(q.owe); q.owe = 0; } else if (!seen && q.owe > 0.5) { q.b.mixer.update(q.owe); q.owe = 0; }
    }
  }
  const up = () => (shown ? [...all.values()].filter((q) => q.done && !q.fell && !q.out) : []);
  return { ready, take, update, clear, parts: up, side: (q) => (q.side === mine() ? 'mate' : 'foe'), of: (k) => all.get(k) || null, struck: (k) => { const q = all.get(k); if (q) q.u.show = 4; }, all: () => [...all.values()], list: () => up().map((q) => ({ k: q.k, name: q.K.name, u: q.u, e: q.e, side: q.side === mine() ? 'mate' : 'foe' })), count: () => ({ all: all.size, near: [...all.values()].filter((q) => q.b && !q.far).length, balls: balls.filter((b) => b.on).length, got: got.filter(Boolean).length }) };
}
