// The jungle's titans (the owner, 13 Dec 2026: "They will be the jungle monster character in the map - not one of the characters, they are twice the size of
// taurion"). Each has a den far out on the battle map and lives there: sways, wanders, eats. It sees you from far off, or feels a blow, and then it hunts: creeps at you with
// its eyes nailed on you, breaks into one of its runs or comes on all fours, hops over the last of the way or to one side, and fights with seven attacks, pulling another
// face each time; get far enough away and it goes home. Beaten, it falls, steams away, and is back a while later. Nobody can play them.
// (the owner, 13 Dec 2026, afternoon: "more realistic movements, crawls, run, hops, attacks, all with variations; bigger distance to trigger them; they will look at who
// they target and aggressively run or hunt; scarier expressions with variations; double their current speed and attack speed".)
// (the same evening: "Their entire body should be a hit point. Double all their current stats. Add animation where they can randomly realistically grab a character and a shadow character and bite them half
// their body. That move automatically drained the characters health. Their health bar and name should always be on top of their head. Make them smaller. Remove the titan from their names".) So: every part of
// them can be hit (`skin`), everything they have is twice what it was (TWICE), they go for the player, the practice enemy or a shadow, whoever is at hand (`folk`), and now and then they take one up and bite (devour).
// Their moves and their numbers (how long, how fast, when and where it hits) come with each model: /static/draft-titans/<name>.glb and .json (made in GPTcode 3d/out/titan_*).
import { tune, part as hundredths } from '/static/draft-tune.js?v=201';
import { DENS, wild } from '/static/draft-land.js?v=202';
import { createWay } from '/static/draft-way.js?v=201';
import { hairOn } from '/static/draft-smiling.js?v=216';
const V = 7, AT = '/static/draft-titans/', METRE = 1.765 / 2.4, TALL = 4.8 * METRE;      // (METRE: how many squares; Taurion, 2.4 m, is 1.765 of them)
const KIND = [
  { id: 'bigeye', name: 'Big-Eyed', wide: 0.75, harm: { attack1: 22, attack2: 24, attack3: 20, attack4: 22, attack5: 18, attack6: 22, attack7: 27 } },
  { id: 'snout', name: 'Long-Snouted', wide: 1.0, stop: 1.6, harm: { attack1: 18, attack2: 16, attack3: 24, attack4: 24, attack5: 22, attack6: 22, attack7: 18 } },
  { id: 'longhair', name: 'Long-Haired', wide: 0.75, harm: { attack1: 18, attack2: 22, attack3: 20, attack4: 27, attack5: 18, attack6: 24, attack7: 18 } },
  // (`pace`: the owner, 13 Dec 2026, night: "that tall titan should be 30% slower as he has big steps": his legs, not his blows)
  // (the owner, 13 Dec 2026: "he's tall titan 3x the height of other titan. His running is scary, like how other jolly looking titans run") `big`: how many times the others' height; he is played just as his moves were made
  // (the owner, 15 Dec 2026: "Decrease size of tall titan by 35%") `size`: how much of its model's own size; its steps are that much smaller too, and as it was 30% slower than its moves were made, it now goes over the ground nearly as fast as before
  { id: 'smiling', name: 'Smiling', wide: 1.45, big: 1.95, size: 0.65, stop: 1.6, see: 58, near: 24, tough: 0.5, hair: true, harm: { attack1: 34, attack2: 40, attack3: 30, attack4: 36, attack5: 34, attack6: 46, attack7: 32 } },
].filter((k) => !k.soon);      // (harm: the whole attack; one with two or three blows shares it among them; stop: so near its body comes to you, never through you)
// SEE: in plain sight from here it has seen you; NEAR: here it knows of you behind a tree too; LOSE: so far from you it gives up.
const SEE = 26, NEAR = 11, GIVEUP = 46, STEP = 0.75, TWICE = 2, TOUGH = 0.34 / TWICE, HIGH = 1.1;      // (TOUGH: how much of a blow reaches its hundred of health; HIGH: jump this high and the ground blows miss)

// (the owner, 13 Dec 2026, night: "Titans level 1 current stats 20% less. Then back to current stats at level 2 after 10 mins. Plus 50% at level 3 after 20 mins. Killed titans would reappear in every 10, 20, 30 mins") By the battle's
// clock (the server's: src/draft_level.rs): how hard they hit and how much they bear at each level; a titan that was beaten is back at the next ten minutes at which it is there at all (`here`)
// (the owner, 14 Dec 2026: all of it can be set by the admins, static/draft-adjust.js; these are the game's own)
const MARK = { get secs() { return Math.max(30, tune('titan.mark', 10) * 60); } }, MIGHT = [80, 100, 150];
// (the owner, 15 Dec 2026, evening: "Put 4 titans on each side for fairness and harder to penetrate") All four kinds live on either half, eight in all, so both sides have the same before them; as the halves are alike nobody changes over any more.
// (the owner, 15 Dec 2026: "The rocky ground is the titan's dangerous zone"; "Add two titans each side"; "every 5 min mark - pair of titans switch sides. Fallen titan would also respawn every 5 min mark following their assigned switched
// location") All are there from the start, in the places the plan of the map has for them (DENS: static/draft-land.js). At every TURN whoever was beaten is back.
// They hunt over all of their half and never leave it: not the lanes, the bases, nor the safe way across between the halves
const TURN = { get secs() { return Math.max(20, tune('titan.turn', 5) * 60); } };
// which half of the map: 0 the dark base's (the upper one), 1 the blue one's
export const halfOf = (x, y) => (y < 28 + 0.51 * (x - 28) ? 0 : 1);
const dice = (n) => () => { n = (n + 0x6d2b79f5) | 0; let t = Math.imul(n ^ (n >>> 15), 1 | n); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
export const levelAt = (secs) => Math.min(MIGHT.length, 1 + Math.floor(Math.max(0, secs) / MARK.secs));
// the `n`-th one: of which kind, and on which half; and its place there, by the battle's number, so the same for everybody in it, and on the other half the same one turned half round
const HERD = KIND.length, MANY = HERD * 2, kindOf = (n) => KIND[n % HERD];
export const sideOf = (n) => (n < HERD ? 0 : 1);
export const denOf = (n, seed) => { const roll = dice(seed), l = KIND.map((_, i) => i); for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(roll() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; } return DENS[sideOf(n) * HERD + l[n % HERD]]; };

// what each of them is and does, as the admins set it or as the game has it: how much harm it bears at level 2, what a whole attack of its takes, how far it sees (map squares), how much of somebody's health its bite takes (hundredths)
// (the owner, 15 Dec 2026: "make the bite 80 base damage instead. Then +1 each mark") what being eaten takes, once: no longer all the health there is; one more at every mark of the battle's clock at which the beaten are back (TURN)
export const BITE = { base: 80, more: 1 };
export const TITANS = KIND, healthOwn = (K) => 100 / (TOUGH * (K.tough || 1)), harmOwn = (K, k) => (K.harm[k] || 18) * (K.big ? 1 : TWICE), sightOwn = (K) => K.see || SEE, LEVELS = MIGHT, FAROFF = GIVEUP * 1.36;
const healthOf = (K) => tune(`titan.${K.id}.health`, healthOwn(K)), harmOf = (K, k) => tune(`titan.${K.id}.${k}`, harmOwn(K, k)), biteOf = (K, marks) => tune(`titan.${K.id}.eat`, BITE.base) + marks * tune('titan.eatmore', BITE.more), sightOf = (K) => tune(`titan.${K.id}.see`, sightOwn(K) * 1.36) / 1.36;

export function createTitans({ THREE, scene, W, P, model, flat, shadow, clearTo, sound, others = () => [], me = () => null, onHurt, onShove, onSeize = () => {}, onDrain = () => {}, toll = (d) => d, warm = async () => {}, phone, pass = () => true, open = () => true, field = () => true }) {
  const all = [], V3 = (x, y, z) => new THREE.Vector3(x, y, z), rnd = (a, b) => a + Math.random() * (b - a); let t0 = 0, shown = false, coming = null, lost = 0, bots = [];
  // ---------------------------------------------------------------- dust and steam: soft puffs, a fixed few
  const puffs = [], puffPic = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 2, 32, 32, 31); g.addColorStop(0, 'rgba(255,255,255,.95)'); g.addColorStop(0.55, 'rgba(255,255,255,.5)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();
  for (let i = 0; i < (phone ? 26 : 48); i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: puffPic, transparent: true, depthWrite: false, opacity: 0 })); s.visible = false; scene.add(s); puffs.push({ s, t: 9, life: 1, v: V3(0, 0, 0), r: 1, o: 0.5 }); }
  let nextPuff = 0;
  function puff(x, y, z, r, o, life, up, white) { const q = puffs[nextPuff = (nextPuff + 1) % puffs.length]; q.s.position.set(x, y, z); q.t = 0; q.life = life; q.r = r; q.o = o; q.v.set(rnd(-0.5, 0.5), up, rnd(-0.5, 0.5)); q.s.material.color.set(white ? 0xf6f8fb : 0xcdbf9a); q.s.visible = true; }
  const dust = (x, z, n, r) => { const y = W.heightAt(x, z); for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, d = Math.random() * r; puff(x + Math.cos(a) * d, y + 0.12, z + Math.sin(a) * d, rnd(0.3, 0.55) * (0.6 + r * 0.5), 0.5, rnd(0.5, 0.9), rnd(0.3, 0.8), false); } };
  // ---------------------------------------------------------------- a flat, dry enough place by the den that is wanted
  function level(x, y) { const h = W.heightAt(x, y); let w = 0; for (const r of [0.8, 1.6, 2.6]) for (let k = 0; k < 8; k++) w = Math.max(w, Math.abs(W.heightAt(x + Math.cos(k * 0.785) * r, y + Math.sin(k * 0.785) * r) - h)); return w + h * 0.2; }
  function den(x, y, half) { const free = (X, Y) => wild(X, Y) < -2 && halfOf(X, Y) === half; let best = [x, y], at = free(x, y) ? level(x, y) : 1e9; for (let r = 2; r < 14 && at > 0.25; r += 1.5) for (let k = 0; k < 14; k++) { const a = k * 0.449 + r, X = x + Math.cos(a) * r, Y = y + Math.sin(a) * r, l = level(X, Y) + r * 0.01; if (l < at && free(X, Y)) { at = l; best = [X, Y]; } } return best; }
  // ---------------------------------------------------------------- the battle's clock and number, as the server last said; and where each of them lives at this time of it
  const life = { secs: 0, at: performance.now(), seed: 0 }, clock = () => life.secs + (performance.now() - life.at) / 1000, might = () => { const l = levelAt(clock()); return Math.max(0.01, hundredths(`titan.l${l}`, MIGHT[l - 1])); };
  // its place, and the level ground by it where it lives; found again whenever the battle's number changes
  const markNow = () => Math.floor(Math.max(0, clock()) / TURN.secs), seatAt = () => `${life.seed}`, ground = (x, y) => (wild(x, y) < -0.3 ? 1 + halfOf(x, y) : 0), way = createWay(W, ground);
  function seat(q) { const k = seatAt(); if (q.seat === k) return; const n = +q.k.slice(1); q.seat = k; q.half = sideOf(n); q.home = den(...denOf(n, life.seed), q.half); }
  // is somebody on its ground (`more`: so far off it still counts)?
  const inside = (q, f, more = 0) => wild(f.x, f.y) < more && halfOf(f.x, f.y) === q.half, LOSE = () => Math.max(4, tune('titan.lose', FAROFF) / 1.36);
  // The same for everybody in the battle (the owner, 13 Dec 2026: "Only the last hitter" gets a titan's XP; src/draft_titan.rs): its health is the server's. One player's game leads each of them (`mine`: the one it is after) and
  // works out what it does, and the others show the same (`follow`); a blow on it goes to the server, and to its lead. Without the server (`on` false) each game has its own, as before
  const together = { on: false, alone: false, me: 0 }, wire = () => ({ mine: true, known: false, claim: 0, ask: false, w: null, out: [], owed: 0, heard: 0, born: 0 }), led = (q) => !together.on || q.wire.mine;
  const away = (q) => { set(q, 'dead'); q.root.visible = false; q.fellAt = -1; }, up0 = (q) => !/^(die|dead)$/.test(q.mode);
  function settleIn(q, turn, hp = 100) { q.wire.w = null; q.leaves = false; q.cover = null; q.hurtBy.clear(); seat(q); [q.e.x, q.e.y] = q.good = [...q.home]; q.e.z = W.heightAt(...q.home); q.e.face = Math.random() * 6.283; q.yaw = yawOf(q.e.face); q.u.hp = hp; q.u.show = q.u.mine = 0; q.roared = false; q.born = life.seed; fade(q, 1); q.root.visible = true; set(q, 'calm', 'idle', 0); q.wait = rnd(2, 5); }
  // beaten, it falls; with a place of its own somewhere else (a new battle, while it held somebody) it lets go of them, goes off in steam and is there
  function fall(q) { letGo(q); q.leaves = false; set(q, 'die', 'die', 0.12); q.fellAt = clock(); q.fell = false; q.steam = 0; }
  function leave(q) { letGo(q); q.leaves = true; q.push = null; q.stun = q.slow = 0; set(q, 'die', 'idle', 0.3); q.fell = true; q.steam = 0; }
  function war(secs, seed) { life.secs = secs; life.at = performance.now(); if (seed && seed !== life.seed) { life.seed = seed; for (const q of all) if (!q.meal) settleIn(q, markNow()); } }
  // ---------------------------------------------------------------- one titan: `q` looks to the game like anybody else who can be hit
  // (15 Dec 2026, eight of them) from far off, where a titan is as high as a fingernail, the same body over a tenth of its triangles: points closer together than one point of the screen there (and moved by the same bone, painted from the
  // same corner of its picture) are taken as one. Only which points are joined is new: the points themselves are the body's own, and both of a kind share them
  const FAR = 62, thin = (g, bones) => g.userData.far || (g.userData.far = (() => {
    const A = g.attributes, I = g.index, n = A.position.count, box = new THREE.Box3().setFromBufferAttribute(A.position), s = box.getSize(V3(0, 0, 0)), c = Math.max(s.x, s.y, s.z) / 62, at = new Map(), to = new Uint32Array(n), whose = bones.map((b) => { let r = b; for (let x = b; x && x.isBone; x = x.parent) if (/head|hand|foot/i.test(x.name)) r = x; return bones.indexOf(r); });      // (a whole head, hand or foot is one)
    for (let i = 0; i < n; i++) { let b = 0, w = -1; for (let k = 0; k < 4; k++) { const x = A.skinWeight.getComponent(i, k); if (x > w) { w = x; b = A.skinIndex.getComponent(i, k); } } b = whose[b]; const key = `${Math.floor(A.position.getX(i) / c)},${Math.floor(A.position.getY(i) / c)},${Math.floor(A.position.getZ(i) / c)},${b}${A.uv ? `,${Math.floor(A.uv.getX(i) * 6)},${Math.floor(A.uv.getY(i) * 6)}` : ''}`, o = at.get(key); if (o === undefined) at.set(key, (to[i] = i)); else to[i] = o; }
    const l = [], had = new Set(); for (let i = 0; i < I.count; i += 3) { const a = to[I.getX(i)], b = to[I.getX(i + 1)], d = to[I.getX(i + 2)]; if (a === b || b === d || a === d) continue; const m = Math.min(a, b, d), k = a === m ? `${a},${b},${d}` : b === m ? `${b},${d},${a}` : `${d},${a},${b}`; if (had.has(k)) continue; had.add(k); l.push(a, b, d); }
    const r = new THREE.BufferGeometry(); r.name = `${g.name} far`; for (const k in A) r.setAttribute(k, A[k]); r.setIndex(l); r.boundingBox = g.boundingBox; r.boundingSphere = g.boundingSphere; return r;
  })());
  function far1(q, on) { if (q.far === on) return; q.far = on; for (const [o, g] of q.flesh1) o.geometry = on ? thin(g, o.skeleton.bones) : g; }
  const locksOf = {};
  async function bring(K, n) {
    const [{ scene: s, clips }, N, hair, locks] = await Promise.all([model(`${AT}${K.id}.glb?v=${V}`), fetch(`${AT}${K.id}.json?v=${V}`).then((r) => r.json()), K.hair && fetch(`${AT}${K.id}-hair.json?v=${V}`).then((r) => r.json()), K.hair && (locksOf[K.id] = locksOf[K.id] || new THREE.TextureLoader().loadAsync(`${AT}${K.id}-hair.webp?v=${V}`).catch((err) => { delete locksOf[K.id]; throw err; }))]);      // (two of each kind: one picture for both)
    flat(s); s.scale.setScalar(METRE * (K.size || 1)); const root = new THREE.Group(), turn = new THREE.Group(), mats = new Set(); turn.add(s); root.add(turn); const B = K.big || 1, sh = shadow(TALL * B * 0.5 * (K.id === 'snout' ? 1.3 : 1), TALL * B * 0.42); root.add(sh);
    s.traverse((o) => { if (!o.isMesh) return; o.material = o.material.clone(); mats.add(o.material); o.frustumCulled = false; });      // (its own paint, so that it can steam away alone)
    // (the owner, 14 Dec 2026: "You can fix the hair and side view") the tall one's hair is cut by the owner's own drawings, whichever is nearest to the side he is seen from: static/draft-smiling.js. And the line round him never breaks up from far off: `rim`
    let locked = null, rim = null; if (K.hair) { const o = s.getObjectByProperty('isMesh', true) && (() => { let h = null; s.traverse((x) => { if (x.isMesh && /hair/i.test(x.name + x.material.name)) h = x; }); return h; })(); if (o) { mats.delete(o.material); locked = hairOn({ THREE, mesh: o, json: hair, map: locks, head: s.getObjectByName('head'), light: phone }); mats.add(locked.material); } }
    s.traverse((o) => { if (o.isMesh && /^Ink/.test(o.material.name) && o.geometry.attributes._nr) rim = rimmed(o.material, rim); });
    const half = sideOf(n), [x, y] = den(...denOf(n, life.seed), half), m = METRE * (K.size || 1), e = { c: { id: 'titan', size: TALL * B, name: K.name }, x, y, z: W.heightAt(x, y), face: Math.random() * 6.283, move: 'stand', t: 0, cyc: 0, floor: 0, other: true };
    const q = { k: `t${n}`, c: e.c, e, B, twice: N.as_is ? 1 : TWICE, size: TALL * B, wide: K.wide, root, body: s, done: true, titan: true, K, N, m, half, home: [x, y], seat: seatAt(), heed: 0, cover: null, hurtBy: new Map(), road: null, roadT: 0, shot: {}, saw: null, good: [x, y], leaves: false, u: { hp: 100, show: 0, hurtT: 99 }, mixer: new THREE.AnimationMixer(s), acts: {}, cur: null, mode: 'calm', t: 0, wait: rnd(1, 4), go: null, rest: 0, turn, locked, rim, mats: [...mats], sh, yaw: 0, took: 0, tookT: 0, flinch: 0, slow: 0, stun: 0, push: null, was: 0, met: false, last: [], at: NOBODY, prey: 'me', preyT: 5, mealT: rnd(3, 8), hungry: 0, meal: null, stuck: 0, tried: -1, gait: 'run', gaitT: 0, hopT: 1, pv: [0, 0], pp: [P.x, P.y], lean: 0, pitch: 0, wire: wire() };
    for (const c of clips) { const a = q.acts[c.name] = q.mixer.clipAction(c); if (!(N.clips[c.name] || {}).loop) { a.setLoop(THREE.LoopOnce, 1); a.clampWhenFinished = true; } }
    q.far = false; q.flesh1 = []; s.traverse((o) => { if (o.isSkinnedMesh && !(locked && /hair/i.test(o.name + o.material.name))) { q.flesh1.push([o, o.geometry]); thin(o.geometry, o.skeleton.bones); } });
    q.jaw = s.getObjectByName('jaw') || s.getObjectByName('head'); q.yaw = yawOf(e.face); q.kit = Object.keys(N.clips); q.fights = q.kit.filter((k) => /^attack/.test(k)); face2(q, s); play(q, 'idle', 0); q.mixer.update(Math.random() * 3); return q;
  }
  // whoever they can go for: the player, and those this game itself moves: the practice enemy, the shadows of either (`net`: another player. Their own game hurts them, as it shows the same titan). `feet`: how high they stand, `air`: how high over the ground
  let folk = []; function meet() { const p = me(); folk = [{ k: 'me', me: true, p, e: P, x: P.x, y: P.y, feet: (P.floor || 0) + (P.z || 0), air: P.z || 0, out: P.hp <= 0 || !!P.down || (!P.seized && !open(P.x, P.y)), shut: !open(P.x, P.y), hp: () => P.hp, hurt: onHurt, set: onDrain }, ...others().filter((o) => !o.net || together.on).map((o) => { const g = W.heightAt(o.e.x, o.e.y); return { ...o, out: o.out || (!o.e.seized && !open(o.e.x, o.e.y)), x: o.e.x, y: o.e.y, feet: o.e.z || g, air: Math.max(0, (o.e.z || g) - g) }; })]; }
  const huge = (f) => (f.e.grow || 1) > 1.2;      // (the owner, 13 Dec 2026: "Big taurions is immune to bite") Taurion in his Titan Form is too big to be taken up
  const NOBODY = { k: '', x: 1e6, y: 1e6, feet: 0, air: 0, out: true, e: {} }, apart = (q, f) => Math.hypot(f.x - q.e.x, f.y - q.e.y);
  // (the owner, 15 Dec 2026: the titans "smartly") whoever is worth the most to it now: the near before the far, the weak, whoever hurts it most, whoever it can see; and a little for the one it is after already, so that it doesn't
  // run to and fro between two. Where another titan is on somebody too, that counts for a little: they hunt together, but not all of them one
  function worth(q, f) { const d = apart(q, f), hurt = q.hurtBy.get(f.k) || 0; return 3 * (1 - Math.min(1, d / (30 * q.B ** 0.5))) + 2.2 * (1 - Math.max(0, Math.min(100, f.hp ? f.hp() : 100)) / 100) + 2.4 * Math.min(1, hurt / 60) + (clear(q, f) ? 0.7 : 0) + (f.k === q.prey ? 0.8 : 0) - (f.k === q.fed && performance.now() < q.fedT ? 2.5 : 0) + (f.fade ? -0.9 : 0) + (all.some((o) => o !== q && o.half === q.half && o.prey === f.k && /^(chase|attack|hop)$/.test(o.mode)) ? 0.25 : 0) + Math.random() * 0.5; }
  // (fed: whoever it has just bitten lives through it now; it has had its bite of that one, so for a while it would sooner have somebody else who is there)
  function choose(q, most = LOSE()) { most *= q.B > 1 ? 1.6 : 1; let best = '', at = -1e9; for (const f of folk) { if (f.out || f.e.seized || apart(q, f) >= most || !inside(q, f)) continue; const w = worth(q, f); if (w > at) { at = w; best = f.k; } } return best; }
  const yawOf = (f) => Math.atan2(Math.cos(f), Math.sin(f)), far = (q) => apart(q, q.at), len = (q, k) => q.N.clips[k].seconds, turnTo = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));
  function play(q, k, melt = 0.22) { const a = q.acts[k] || q.acts.idle; if (q.cur === a && q.now === k && q.N.clips[k].loop) return; if (q.cur === a) a.stop(); a.reset(); a.enabled = true; a.setEffectiveWeight(1); a.setEffectiveTimeScale(1); a.play(); if (q.cur && q.cur !== a && melt > 0) a.crossFadeFrom(q.cur, melt, false); else if (q.cur && q.cur !== a) q.cur.stop(); q.cur = a; q.now = k; }
  const set = (q, mode, k, melt) => { q.mode = mode; q.t = 0; q.did = 0; q.was = 0; q.wasL = 0; if (k) play(q, k, melt); };
  const quiet = (q) => q.at.out, has = (q, k) => !!q.N.clips[k], any = (q, ...L) => { const a = L.filter((k) => has(q, k)); return a[Math.floor(Math.random() * a.length)] || L[0]; };
  const places = (c) => c.hit_places_m || (c.hit_s || [0]).map(() => c.hit_place_m || [0, 1, 1.5]), reach = (q, c) => (c.hit_radius_m || 1.3) * q.m;
  // how far ahead of itself an attack's first blow lands, and one that would reach somebody `d` away: never one of the last two, and only those that go with how it is coming (on its feet, on all fours)
  const lands = (q, k) => { const c = q.N.clips[k], i = Math.round((c.hit_s || [0.5])[0] * 30); return (((c.travel_by_frame_m || [])[i] || 0) + places(c)[0][2]) * q.m; };
  function pick(q, d) {
    const low = q.gait === 'crawl', L = q.fights.map((k) => [k, Math.abs(d - lands(q, k)) / reach(q, q.N.clips[k]), q.N.clips[k].from || ['run', 'crawl']]).filter((a) => !q.last.includes(a[0]) && (a[2].includes(low ? 'crawl' : 'run') || q.now === 'idle' || d < 2 * q.B));
    const can = L.filter((a) => a[1] < 0.8); if (can.length) {
      // which of them suits this: wide blows where several stand together, a leap at whoever strikes from far off or runs away, several quick ones on somebody who stands still, the hardest on the weak
      const T = q.at, crowd = folk.filter((f) => !f.out && f.k !== T.k && Math.hypot(f.x - T.x, f.y - T.y) < 2.6 * q.B).length, v = Math.hypot(...q.pv), flees = v > 2.5 && q.pv[0] * (T.x - q.e.x) + q.pv[1] * (T.y - q.e.y) > 0, shoots = T.k in q.shot && performance.now() - q.shot[T.k] < 4000, weak = T.hp && T.hp() < 30;
      const w = can.map(([k]) => { const c = q.N.clips[k], r = (c.hit_radius_m || 1.3) / (q.K.size ? 2.4 : 1), go = (c.travel_m || 0) / (q.K.size ? 3 : 1), n = (c.hit_s || [0]).length; return 1 + (crowd ? 2 * crowd * Math.max(0, r - 1) : 0) + (flees || shoots ? go * 0.6 : 0) + (!flees && v < 1 ? (n - 1) * 0.7 : 0) + (weak ? harmOf(q.K, k) / 14 : 0); }); let n = w.reduce((a, b) => a + b, 0) * Math.random(); for (let i = 0; i < can.length; i++) if ((n -= w[i]) <= 0) return can[i][0]; return can[0][0];
    } return d < 2 * q.B && L.length ? L.sort((a, b) => a[1] - b[1])[0][0] : '';
  }
  // ---------------------------------------------------------------- its face: one of its masks laid over what the move does anyway, another every little while; and its eyes, head and neck on its prey
  function face2(q, s) {
    const G = q.N.gaze || {}, b = (k) => (k ? s.getObjectByName(k) : null), V = (a, o) => V3(...(a || o)); q.look = { w: 0, neck: b(G.neck || 'neck'), head: b(G.head || 'head'), eyes: ['eye_L', 'eye_R'].map((k) => G[k] && { o: b(G[k].bone), f: V(G[k].forward).normalize(), r: b(G[k].bone) && b(G[k].bone).quaternion.clone() }).filter((x) => x && x.o), jaw: b((G.jaw || {}).bone || 'jaw'), axis: V((G.jaw || {}).axis, [1, 0, 0]).normalize() };
    q.look.all = [...new Set([q.look.neck, q.look.head, q.look.jaw, ...q.look.eyes.map((x) => x.o)].filter(Boolean))]; q.look.keep = q.look.all.map((o) => o.quaternion.clone());
    q.skins = []; s.traverse((o) => { if (o.isMesh && o.morphTargetDictionary) q.skins.push({ o, keep: [...o.morphTargetInfluences] }); }); q.masks = Object.keys(q.N.faces || {}); q.mask = {}; q.want = {}; q.maskT = 0;
  }
  const bare = (q) => { q.look.all.forEach((o, i) => o.quaternion.copy(q.look.keep[i])); for (const m of q.skins) for (let i = 0; i < m.keep.length; i++) m.o.morphTargetInfluences[i] = m.keep[i]; };      // (what the moves wrote last, before the next step of them)
  const Q1 = new THREE.Quaternion(), Q2 = new THREE.Quaternion(), Q3 = new THREE.Quaternion(), QI = new THREE.Quaternion(), va = V3(0, 0, 0), vb = V3(0, 0, 0), vp = V3(0, 0, 0), vw = V3(0, 0, 0);
  const spin = (o, k) => { o.parent.getWorldQuaternion(Q2); Q3.copy(Q2).invert(); Q1.slerpQuaternions(QI, spin.by, k); o.quaternion.premultiply(Q2).premultiply(Q1).premultiply(Q3); o.updateWorldMatrix(false, false); }; spin.by = new THREE.Quaternion();
  const lookAt = (q) => { const c = q.N.clips[q.now], L = c.look_by_frame; if (q.mode === 'die' || q.mode === 'dead' || q.mode === 'feast' || q.mode === 'home' || quiet(q)) return 0; if (q.mode === 'calm') return 0; return L ? L[Math.min(L.length - 1, Math.round(q.t * 30))] : c.look != null ? c.look : /^(run|notice|idle)/.test(q.now) ? 1 : 0.4; };
  function mien(q, dt) {
    const K = q.look; K.all.forEach((o, i) => K.keep[i].copy(o.quaternion)); for (const m of q.skins) for (let i = 0; i < m.keep.length; i++) m.keep[i] = m.o.morphTargetInfluences[i];
    // the mask
    const hunting = !/^(calm|home|dead|die|hurt)$/.test(q.mode); if ((q.maskT -= dt) <= 0 && q.masks.length) { q.maskT = hunting ? rnd(0.7, 2.2) : rnd(2.5, 6); q.want = hunting || Math.random() < 0.35 ? q.N.faces[q.masks[Math.floor(Math.random() * q.masks.length)]] : {}; q.strong = hunting ? rnd(0.65, 1) : rnd(0.3, 0.6); } if (!hunting && q.mode !== 'calm') q.want = {};
    const k = 1 - Math.exp(-dt * 14); for (const n of new Set([...Object.keys(q.want), ...Object.keys(q.mask)])) { q.mask[n] = (q.mask[n] || 0) + ((q.want[n] || 0) * (q.strong || 0) - (q.mask[n] || 0)) * k; if (!q.want[n] && q.mask[n] < 0.01) delete q.mask[n]; }
    for (const m of q.skins) for (const n in q.mask) { const i = m.o.morphTargetDictionary[n]; if (i !== undefined) m.o.morphTargetInfluences[i] = Math.max(m.o.morphTargetInfluences[i], q.mask[n]); }
    const attack = q.mode === 'attack'; if (K.jaw && q.mask.jaw_deg && !attack) K.jaw.quaternion.multiply(Q1.setFromAxisAngle(K.axis, (q.mask.jaw_deg * Math.PI) / 180));
    // the eyes and the head: where the move has them looking (dead ahead), turned to where the prey really is
    K.w += (lookAt(q) - K.w) * (1 - Math.exp(-dt * 11)); if (K.w < 0.02 || !K.head) return; K.head.updateWorldMatrix(true, false); K.head.getWorldPosition(vp); vw.set(q.at.x, q.at.feet + 1.1, q.at.y);
    const e = q.e; va.set(e.x + Math.cos(e.face) * 4.5 * q.B - vp.x, e.z + 0.9 - vp.y, e.y + Math.sin(e.face) * 4.5 * q.B - vp.z).normalize(); vb.copy(vw).sub(vp); const near = Math.hypot(vb.x, vb.z); if (near < 1.2) vb.multiplyScalar(1).setY(vb.y * (near / 1.2)); vb.normalize();
    spin.by.setFromUnitVectors(va, vb); const a = 2 * Math.acos(Math.min(1, Math.abs(spin.by.w))), most = 1.15; if (a > most) spin.by.slerpQuaternions(QI, Q1.copy(spin.by), most / a);
    if (K.neck) spin(K.neck, 0.4 * K.w); spin(K.head, 0.6 * K.w);
    // (each eye turns inside its own lids, so far to the side and so far up or down, or its iris would go under)
    const [my, mp] = [].concat((q.N.gaze || {}).eye_most_deg || [32, 20], [20]).map((d) => (d * Math.PI) / 180); for (const E of K.eyes) {
      E.o.parent.updateWorldMatrix(true, false); E.o.getWorldPosition(vp); E.o.parent.getWorldQuaternion(Q2).invert(); va.copy(E.f).applyQuaternion(E.r); vb.copy(vw).sub(vp).normalize().applyQuaternion(Q2); const y0 = Math.atan2(va.x, va.z), p0 = Math.asin(va.y), y = y0 + Math.max(-my, Math.min(my, turnTo(y0, Math.atan2(vb.x, vb.z)))), t = p0 + Math.max(-mp, Math.min(mp, Math.asin(vb.y) - p0));
      vb.set(Math.sin(y) * Math.cos(t), Math.sin(t), Math.cos(y) * Math.cos(t)); Q1.setFromUnitVectors(va, vb).multiply(E.r); E.o.quaternion.slerp(Q1, K.w); }
  }
  const clear = (q, f = q.at) => clearTo({ x: q.e.x, y: q.e.z + TALL * q.B * 0.8, z: q.e.y }, { x: f.x, y: f.feet + 0.8, z: f.y }) >= 1;
  // a step of `d` on its way at `a`, round whatever is too tall to step over
  const climb = (q) => (q.mode === 'hop' ? 1.5 : q.mode === 'attack' ? 1.2 : q.mode === 'chase' ? 1.1 : STEP) * Math.min(1.3, q.B);      // (how high a step it takes: on the hunt it clambers, and leaps higher still; never over the walls of rock: the owner, 15 Dec 2026, "they serve as a wall")
  // (the owner, 14 Dec 2026: no NPC into a base whose stairs' shields stand) its front stops at the shield, not its middle
  const goes = (q, X, Y, a) => pass(q.e.x, q.e.y, X, Y) && pass(q.e.x, q.e.y, X + Math.cos(a) * 0.7 * q.B, Y + Math.sin(a) * 0.7 * q.B);
  const ours = (q, X, Y) => inside(q, { x: X, y: Y }) || !inside(q, { x: q.e.x, y: q.e.y });      // (never off its own ground)
  function walk(q, a0, d) { const e = q.e, h = W.heightAt(e.x, e.y), STEP = climb(q); for (const s of [0, 0.4, -0.4, 0.8, -0.8, 1.3, -1.3]) { const a = a0 + s, X = e.x + Math.cos(a) * d, Y = e.y + Math.sin(a) * d; if (W.heightAt(X + Math.cos(a) * 0.6, Y + Math.sin(a) * 0.6) > h + STEP || !ours(q, X, Y) || X < W.x0 + 2 || X > W.x1 - 2 || Y < W.y0 + 2 || Y > W.y1 - 2 || (W.out && W.out(X, Y, 2) && !W.out(e.x, e.y, 2)) || !goes(q, X, Y, a)) continue; e.x = X; e.y = Y; return a; } return null; }
  function face(q, a, dt, quick) { const d = turnTo(q.e.face, a), m = quick * dt; q.e.face += Math.max(-m, Math.min(m, d)); return Math.abs(d); }
  function tread(q) {      // dust and a thud where and when a foot or a hand comes down
    const c = q.N.clips[q.now], S = c.steps || [[0.05, 0.3, 0.4, 'foot'], [c.seconds / 2 + 0.05, -0.3, 0.4, 'foot']], t = q.cur ? q.cur.time : 0, o = q.stepT == null || q.stepOf !== q.now ? t : q.stepT, f = [Math.cos(q.e.face), Math.sin(q.e.face)], fast = /^(run|crawl)/.test(q.now); q.stepT = t; q.stepOf = q.now;
    for (const [w, sx, sz] of S) if (t >= o ? w > o && w <= t : w > o || w <= t) { const x = q.e.x + (f[0] * sz + f[1] * sx) * q.m, y = q.e.y + (f[1] * sz - f[0] * sx) * q.m; if (fast || q.B > 1 || Math.random() < 0.5) dust(x, y, (fast ? 2 : 1) * q.B, 0.35 * q.B); if ((fast || q.B > 1) && sound()) sound().at(q.B > 1 ? 'slam' : 'bite_heavy', x, y, q.B > 1 ? 0.45 : 0.13); }
  }
  // ---------------------------------------------------------------- its blow, at the moment and on the place the move itself has it
  function strike(q, n) {
    const c = q.N.clips[q.now], e = q.e, f = [Math.cos(e.face), Math.sin(e.face)], P_ = places(c), p = P_[Math.min(n, P_.length - 1)], r = reach(q, c), x = e.x + (f[0] * p[2] + f[1] * p[0]) * q.m, y = e.y + (f[1] * p[2] - f[0] * p[0]) * q.m, ground = p[1] < 1.1;
    if (ground) { dust(x, y, 9, r * 0.8); if (sound()) sound().at('power_burst', x, y, 0.5); } else if (sound()) sound().at('bite_heavy', x, y, 0.8);
    let any1 = false; for (const f of folk) {
      // (whoever stands on safe ground is safe there. An AI player has no game of its own to be struck in: the one that leads the titan says so)
      if (f.out || (f.net && !(f.ai && led(q) && together.on)) || f.e.seized || !inside(q, f) || Math.hypot(f.x - x, f.y - y) > r + 0.3 || f.air > (ground ? HIGH : HIGH * 1.9) || !clear(q, f)) continue; any1 = true; { const d = Math.round(harmOf(q.K, q.now) * might() / Math.max(1, (c.hit_s || []).length)); if (f.net) bots.push([f.n, d]); else f.hurt(d); }
      if (f.me) { const l = Math.hypot(P.x - e.x, P.y - e.y) || 1, b = (c.hit_s || []).length > n + 1 ? 0.5 : 1.7; onShove(((P.x - e.x) / l) * b, ((P.y - e.y) / l) * b); }
    } return any1;
  }
  // ---------------------------------------------------------------- a blow of somebody's on it
  function hurt(k, d, slow, away) {
    const q = all.find((z) => z.k === k), now = performance.now(); if (!q || q.mode === 'dead' || q.mode === 'die') return;
    if (q.lastD === d && now - q.lastAt < 12) return; q.lastD = d; q.lastAt = now;      // (one blow that touches several parts of it at once is one blow)
    const part = (d * 100) / Math.max(1, healthOf(q.K)) / might(); q.u.show = q.u.mine = 4; q.u.hurtT = 0;
    if (together.on) { const w = q.wire; w.out.push([+k.slice(1), +part.toFixed(2), +(+d).toFixed(1), +(slow || 0), away ? +away[0].toFixed(2) : 0, away ? +away[1].toFixed(2) : 0]); w.owed += part; q.u.hp = Math.max(0.4, q.u.hp - part); if (!w.mine) return; }      // (whether it was the last one, the server says)
    else q.u.hp = Math.max(0, q.u.hp - part);
    feel(q, d, slow, away, 'me');
  }
  // what a blow does to it: `by`, whose
  function feel(q, d, slow, away, by) {
    q.took += d; q.tookT = 3; q.hurtBy.set(by, (q.hurtBy.get(by) || 0) + d); { const f = folk.find((z) => z.k === by); if (f && apart(q, f) > 5 * q.B) q.shot[by] = performance.now(); } if (slow) { q.slow = Math.max(q.slow, slow); q.slowTo = 0.5; } if (away) q.push = [away[0] / q.B, away[1] / q.B];      // (pushed as anybody else is; the biggest of them less far)
   
    if (q.u.hp <= 0) { fall(q); return; }
    // (struck by somebody on safe ground, whom it can't go for: behind the nearest rock, out of their sight; and if it has nobody else to go for it roars at them first, now and then)
    { const f = folk.find((z) => z.k === by), t = performance.now(); if (f && !inside(q, f, 0.5) && /^(calm|home|chase|watch)$/.test(q.mode) && !q.meal) { const k = q.mode === 'chase' && q.prey !== by ? choose(q, 18) : ''; if (k) { q.prey = k; return; } if (t > q.heed) { q.heed = t + 6000; hide(q, f); } return; } }
    if (q.mode === 'calm' || q.mode === 'home') { if (quiet(q) || by !== 'me') { q.prey = by; } alert(q, true); return; }
    if (q.took >= 60 && q.mode !== 'stagger') { q.took = 0; letGo(q); set(q, 'stagger', 'stagger', 0.1); } else if (q.flinch <= 0 && (q.mode === 'chase' || q.mode === 'watch')) { q.flinch = 3; set(q, 'hurt', 'hurt', 0.08); }
  }
  // behind a rock, where `f` can't see it; if there is none near, as far from them as it can
  function hide(q, f) {
    const e = q.e, h0 = { x: f.x, y: f.feet + 1.3, z: f.y }; let best = null, at = 1e9, off = null, most = 0; for (const r of [4, 7, 11, 16, 22]) for (let k = 0; k < 14; k++) { const a = k * 0.449 + r, x = e.x + Math.cos(a) * r, y = e.y + Math.sin(a) * r; if (!way.free(x, y, 1 + q.half)) continue; const d = Math.hypot(x - f.x, y - f.y); if (d > most) { most = d; off = [x, y]; } if (r >= at || clearTo(h0, { x, y: W.heightAt(x, y) + TALL * q.B * 0.55, z: y }) >= 1) continue; at = r; best = [x, y]; }
    q.cover = best || off; if (!q.cover) return; set(q, 'home', 'run', 0.25); q.roared = false;
  }
  // ---------------------------------------------------------------- taken up and bitten: whoever it holds goes where the move has them (prey_by_frame), and their health runs out while the teeth are in
  const lying = [], qa = new THREE.Quaternion(), qb = new THREE.Quaternion(), UP = V3(0, 1, 0), wa = V3(0, 0, 0), wb = V3(0, 0, 0), half = (f) => f.e.c.size * (f.e.grow || 1) * 0.5;
  function seize(q, f) { const e = f.e; e.seized = true; e.kick = 8; q.meal = { f, hp: f.me ? P.hp : f.hp(), t: 0, from: V3(f.x, f.feet + half(f), f.y), at: V3(f.x, f.feet + half(f), f.y), turn: new THREE.Quaternion() }; if (f.p) { f.p.hit = null; f.p.once = f.p.greet = ''; } if (f.me) onSeize(true); if (sound()) { sound().at('bite_heavy', f.x, f.y, 0.9); } }
  // where it has them at this moment, into `at` and `turn`
  function held(q) {
    const m = q.meal, L = q.N.clips.devour.prey_by_frame, i = Math.min(L.length - 1.001, Math.max(0, q.t * 30)), a = L[Math.floor(i)] || L.find(Boolean), b = L[Math.floor(i) + 1] || a, k = i % 1; qb.setFromAxisAngle(UP, q.yaw);
    wa.set(a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k).multiplyScalar(q.m).applyQuaternion(qb); wa.x += q.e.x; wa.y += q.e.z; wa.z += q.e.y; m.turn.set(a[3], a[4], a[5], a[6]).slerp(qa.set(b[3], b[4], b[5], b[6]), k).premultiply(qb); m.at.copy(wa).lerp(m.from, Math.max(0, 1 - m.t / 0.16));
    // somebody taller than the one the move was made with goes no deeper into the mouth than they did: they are drawn out again towards their feet by what they are too long
    { const c = q.N.clips.devour, S = (x) => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); }, k = S((q.t - c.bite_s + 0.2) / 0.2) * (1 - S((q.t - c.drop_s) / 0.25)), long = half(m.f) - 0.925 * q.m; if (k > 0 && long > 0) m.at.addScaledVector(wb.set(0, -1, 0).applyQuaternion(m.turn), long * k); } const g = W.heightAt(m.at.x, m.at.z) + 0.12; if (m.at.y < g) m.at.y = g;
  }
  // the person drawn there (their waist at `at`, turned by `turn`); where they are on the map goes with them
  function pose(f, at, turn) {
    const p = f.me ? me() : f.p, e = f.e, h = half(f); if (p && p.model && p.root) { qa.setFromAxisAngle(UP, -p.model.rotation.y); p.root.quaternion.copy(turn).multiply(qa); wb.set(0, p.model.position.y + h, 0).applyQuaternion(p.root.quaternion); p.root.position.copy(at).sub(wb); p.hit = null; }
    const g = W.heightAt(at.x, at.z); e.x = at.x; e.y = at.z; if (f.me) { P.z = P.vz = 0; P.floor = g; P.lift = Math.max(0, at.y - h - g); P.stun = 0.2; P.hurtT = Math.min(P.hurtT, P.hp > 0 ? 0 : P.hurtT); } else { e.z = Math.max(g, at.y - h); if (f.hold) f.hold(); }
  }
  function loose(f) { f.e.seized = false; f.e.kick = 0; const p = f.me ? me() : f.p; if (p && p.root) p.root.quaternion.identity(); if (f.me) { P.lift = 0; onSeize(false); } }
  // let go of: down to the ground, there a while if there is no life left in them, and up again
  function letGo(q, dead) { const m = q.meal; if (!m) return; q.meal = null; const f = m.f; if (dead && f.fade) { f.set(0); loose(f); return; } f.e.kick = 0; lying.push({ f, at: m.at.clone(), turn: m.turn.clone(), t: 0, v: 0, stay: dead ? 1.5 : 0.05 }); }
  // (the owner, 15 Dec 2026: "Purify can cancel out titans grip and eat") out of its fist, whatever it is at: down, and off at once; it doesn't take them up again straight away, and not at all while Purify lasts (P.pure)
  function free() { let any1 = false; for (const q of all) if (q.meal && q.meal.f.me) { letGo(q); lying[lying.length - 1].quick = true; q.mealT = rnd(8, 14); q.hungry = 0; any1 = true; if (q.mode === 'devour') hunt(q, 0.2); } for (const l of lying) if (l.f.me && P.hp > 0) l.quick = true; return any1; }
  function meals(dt) {
    for (const q of all) { const m = q.meal; if (!m) continue; const c = q.N.clips.devour; if (q.now !== 'devour' || !shown || huge(m.f)) { letGo(q); continue; } m.t += dt; held(q);
      if (q.t < c.bite_s) m.f.e.kick = 8; else { const k = Math.min(1, (q.t - c.bite_s) / Math.max(0.1, c.drop_s - c.bite_s)); m.f.e.kick = k < 0.7 ? 7 * (1 - k) : 0; { m.all = m.all ?? (m.f.me ? toll(biteOf(q.K, markNow())) : biteOf(q.K, markNow())); const to = Math.max(0, m.hp - k * m.all), d = (m.now ?? m.hp) - to; m.now = to; m.saved = (m.saved || 0) + (m.f.set(to + (m.saved || 0), d) || 0); } m.lives = m.f.me ? P.hp > 0 : m.hp > m.all;      /* ("Aegis also applies its effect": what a shield takes of the bite stays with them) */
        if (!m.bit) { m.bit = true; if (sound()) sound().at('bite_heavy', q.e.x, q.e.y, 1); } if (k >= 1 && m.f.fade && !m.lives) { letGo(q, true); continue; } }
      pose(m.f, m.at, m.turn); if (q.t >= (c.lies_s || c.seconds) - 0.02) letGo(q, !m.lives); }
    for (let i = lying.length - 1; i >= 0; i--) { const l = lying[i], f = l.f; l.t += dt; const g = W.heightAt(l.at.x, l.at.z), up = Math.max(0, Math.min(1, (l.t - (l.quick ? 0 : l.stay)) / (l.quick ? 0.22 : 0.55))), k = up * up * (3 - 2 * up), h = half(f), low = g + 0.15 + (h - 0.15) * k;
      if (l.at.y > low) { l.v += 24 * dt; l.at.y = Math.max(low, l.at.y - l.v * dt); } else l.at.y = low; qb.setFromAxisAngle(UP, yawOf(f.e.face)); qa.copy(l.turn).slerp(qb, k); wa.copy(l.at); const t = qa.clone(); pose(f, wa, t);
      if (f.e.dead && l.at.y <= g + 0.17) { f.e.laid = true; lying.splice(i, 1); loose(f); continue; }      // (no life left in them: they stay lying, as static/draft-falls.js has them, until they are back)
      if (up >= 1 || !shown) { lying.splice(i, 1); loose(f); } }
  }
  // ---------------------------------------------------------------- every part of it can be hit: balls along its bones, as big as the flesh round them, measured once from the model itself
  function flesh(s) {
    const out = [], v = V3(0, 0, 0); s.traverse((o) => {
      if (!o.isSkinnedMesh || /Ink/.test((o.material || {}).name || '') || /hair.line/.test(o.name)) return; const g = o.geometry.attributes, n = g.position.count, per = new Map(); for (let i = 0; i < n; i += 2) { let b = 0, w = -1; for (let k = 0; k < 4; k++) { const x = g.skinWeight.getComponent(i, k); if (x > w) { w = x; b = g.skinIndex.getComponent(i, k); } } if (w < 0.45) continue; v.fromBufferAttribute(g.position, i).applyMatrix4(o.bindMatrix).applyMatrix4(o.skeleton.boneInverses[b]); let l = per.get(b); if (!l) per.set(b, (l = [])); l.push(v.x, v.y, v.z); }
      for (const [b, l] of per) { const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (let i = 0; i < l.length; i++) { lo[i % 3] = Math.min(lo[i % 3], l[i]); hi[i % 3] = Math.max(hi[i % 3], l[i]); } out.push({ o: o.skeleton.bones[b], lo, hi }); }
    });
    const by = new Map(); for (const x of out) { const y = by.get(x.o); if (!y) by.set(x.o, x); else for (let i = 0; i < 3; i++) { y.lo[i] = Math.min(y.lo[i], x.lo[i]); y.hi[i] = Math.max(y.hi[i], x.hi[i]); } }
    const balls = []; for (const { o, lo, hi } of by.values()) { const d = [0, 1, 2].map((i) => hi[i] - lo[i]), long = d.indexOf(Math.max(...d)), thick = [0, 1, 2].filter((i) => i !== long).reduce((a, i) => a + d[i], 0) / 2, R = Math.max(thick / 2, 0.08); if (d[long] < 0.22) continue; const n = Math.max(1, Math.min(4, Math.round(d[long] / (R * 1.7)))); for (let k = 0; k < n; k++) { const c = [0, 1, 2].map((i) => (lo[i] + hi[i]) / 2); if (n > 1) c[long] = lo[long] + R * 0.85 + ((d[long] - R * 1.7) * k) / (n - 1); balls.push({ o, c: V3(...c), r: Math.max(n === 1 ? d[long] / 2.3 : R, R) }); } }
    return balls;
  }
  // (to the game each is somebody who stands there, as high and as wide as that part: `whole` is the one it belongs to)
  function skin(q) { if (!q.balls) { q.balls = flesh(q.body); q.parts = q.balls.map((b) => ({ k: q.k, whole: q, titan: true, c: q.c, u: q.u, root: q.root, done: true, size: 1, wide: 0.01, e: { c: q.c, x: 0, y: 0, z: 0, other: true, face: 0, move: 'stand' } })); q.high = { x: q.e.x, y: q.e.z + TALL * q.B, z: q.e.y }; }
    q.root.updateMatrixWorld(true); let top = -1e9; q.balls.forEach((b, i) => { wa.copy(b.c).applyMatrix4(b.o.matrixWorld); const r = b.r * q.m * 1.08, p = q.parts[i]; p.e.x = wa.x; p.e.y = wa.z; p.e.z = wa.y - r; p.size = 2 * r; p.wide = r - 0.24 || 0.001; p.e.face = q.e.face; if (b.o === q.look.head || (q.look.head && b.o.parent === q.look.head)) { if (wa.y + r > top) { top = wa.y + r; q.high.x = wa.x; q.high.z = wa.z; } } }); q.high.y = top > -1e8 ? top : q.e.z + TALL * q.B; q.size += (Math.max(1, q.high.y - q.e.z) - q.size) * 0.12; }
  function alert(q, struck) { q.met = true; q.maskT = 0; set(q, 'notice', struck ? any(q, 'roar', 'roar2') : any(q, 'notice', 'notice2'), 0.12); q.rest = 0; q.roared = !!struck; }
  // how it comes at you now: one of its runs, or all fours; from far off first a creep, sometimes
  function hunt(q, melt = 0.22, creep = false) { const was = q.gait; q.gait = creep && has(q, 'stalk') ? 'stalk' : Math.random() < 0.36 && has(q, 'crawl') && was !== 'crawl' ? 'crawl' : any(q, 'run', 'run2'); q.gaitT = q.gait === 'stalk' ? rnd(1, 2.2) : rnd(2.2, 4.6); q.hopT = Math.random() < 0.4 ? 0 : rnd(0.35, 1.5); set(q, 'chase', q.gait, melt); }
  // ---------------------------------------------------------------- each moment
  function live(q, dt) {
    for (const [k, v] of q.hurtBy) if (v < 1) q.hurtBy.delete(k); else q.hurtBy.set(k, v * Math.exp(-dt / 5));
    const e = q.e, u = q.u, d = far(q), home = Math.hypot(q.home[0] - e.x, q.home[1] - e.y), calm = quiet(q), T = q.at, FAST = /^(attack|run|walk|crawl|stalk|hop)/.test(q.now || '') ? q.twice * (/^attack/.test(q.now) ? Math.max(0.1, hundredths(`titan.${q.K.id}.fast`)) : (q.K.pace || 1) * Math.max(0.05, hundredths(`titan.${q.K.id}.run`))) : 1; u.hurtT += dt; q.flinch -= dt; q.slow = Math.max(0, q.slow - dt); if ((q.tookT -= dt) <= 0) q.took = 0;
    const pace = q.slow > 0 ? q.slowTo || 0.5 : 1, to = Math.atan2(T.y - e.y, T.x - e.x); const rate = q.stun > 0 ? 0.12 : (q.slow > 0 ? (q.mode === 'chase' || q.mode === 'home' ? pace : Math.max(0.5, pace)) : 1) * FAST; q.mixer.timeScale = rate; q.t += dt * rate;      /* (its moves and what they do go by one clock: stunned it hangs where it was, slowed it is slow to strike as well) */ q.mealT -= dt; { const k = dt > 0 ? 1 - Math.exp(-dt * 8) : 0, o = q.pp; if (dt > 0) { const vx = (T.x - o[0]) / dt, vy = (T.y - o[1]) / dt, v = Math.hypot(vx, vy); if (v < 14) { q.pv[0] += (vx - q.pv[0]) * k; q.pv[1] += (vy - q.pv[1]) * k; } o[0] = T.x; o[1] = T.y; } }
    if (q.stun > 0) { q.stun -= dt; return; }
    if (q.push) { const k = 1 - Math.exp(-7 * dt), X = e.x + q.push[0] * k, Y = e.y + q.push[1] * k; q.push[0] *= 1 - k; q.push[1] *= 1 - k; if (W.heightAt(X, Y) <= W.heightAt(e.x, e.y) + STEP && pass(e.x, e.y, X, Y)) { e.x = X; e.y = Y; } if (Math.hypot(...q.push) < 0.03) q.push = null; }
    // a move that carries it along (a lunge, a leap, a hop to one side, a creep that stops and goes): as far as the move itself has it, moment by moment
    const C = q.N.clips[q.now], at = (go, t) => { const i = Math.min(go.length - 1.001, t * 30); return (go[Math.floor(i)] + (go[Math.floor(i) + 1] - go[Math.floor(i)]) * (i % 1)) * q.m; }, bar = (X, Y, a) => W.heightAt(X + Math.cos(a) * 0.5, Y + Math.sin(a) * 0.5) >= W.heightAt(e.x, e.y) + climb(q) || !ours(q, X, Y) || X < W.x0 + 2 || X > W.x1 - 2 || Y < W.y0 + 2 || Y > W.y1 - 2 || (W.out && W.out(X, Y, 2) && !W.out(e.x, e.y, 2)) || !goes(q, X, Y, a);
    if (C.travel_by_frame_m && !C.loop) { const v = at(C.travel_by_frame_m, q.t), l = C.travel_side_by_frame_m ? at(C.travel_side_by_frame_m, q.t) : 0, s = v - q.was, z = l - (q.wasL || 0), c = Math.cos(e.face), n = Math.sin(e.face), gap = (T.x - e.x) * c + (T.y - e.y) * n, side = Math.abs((T.y - e.y) * c - (T.x - e.x) * n), s1 = s > 0 && !calm && side < 1 && gap > -0.4 && T.air < 2.5 ? Math.max(0, Math.min(s, gap - (q.K.stop || 0.95))) : s, X = e.x + c * s1 + n * z, Y = e.y + n * s1 - c * z; q.was = v; q.wasL = l; if ((s || z) && !bar(X, Y, Math.atan2(Y - e.y, X - e.x))) { e.x = X; e.y = Y; } }
    const stride = () => { if (!C.travel_by_frame_m) return (C.speed_m_s || 1) * q.m * dt * pace * FAST; const t = q.cur ? q.cur.time % C.seconds : 0, v = at(C.travel_by_frame_m, t), o = q.loopOf === q.now ? q.loopV : v, all = C.travel_by_frame_m[C.travel_by_frame_m.length - 1] * q.m; q.loopV = v; q.loopOf = q.now; return v >= o ? v - o : v - o + all; };
    const over = q.N.clips[q.now].loop ? false : q.t >= len(q, q.now) - 0.04;
    if (/^(attack|hop|watch|notice|devour)$/.test(q.mode)) q.preyT -= dt;      // (it thinks again while it fights too, not only while it runs: the next time it comes at somebody)
    if (q.mode === 'calm') {
      /* (the owner, 13 and 14 Dec 2026: "The titan should not heal") */
      { let best = null; for (const f of folk) if (!f.out && !f.e.seized && inside(q, f)) { const l = apart(q, f); if ((l < ((q.K.near || NEAR) * sightOf(q.K)) / (q.K.see || SEE) || (l < sightOf(q.K) && clear(q, f))) && (!best || l < apart(q, best))) best = f; } if (best) { q.prey = best.k; q.at = best; q.preyT = rnd(4, 8); alert(q, false); return; } }
      if (q.go) { const a = Math.atan2(q.go[1] - e.y, q.go[0] - e.x); face(q, a, dt, 1.5); if (Math.hypot(q.go[0] - e.x, q.go[1] - e.y) < 0.5 * q.B || q.t > 9 || walk(q, e.face, stride()) == null) { q.go = null; q.t = 0; q.wait = rnd(3, 6); play(q, any(q, 'idle', 'idle2', 'idle3'), 0.35); } else tread(q); }
      else if (q.t > q.wait) { q.t = 0; const r = Math.random(); if (r < 0.55) { const a = Math.random() * 6.283, l = rnd(3, 7) * (q.B > 1 ? 1.6 : 1); q.go = [q.home[0] + Math.cos(a) * l, q.home[1] + Math.sin(a) * l]; play(q, 'walk', 0.35); } else { q.wait = rnd(5, 9); play(q, any(q, 'idle', 'idle2', 'idle3', 'eat'), 0.4); } }
    } else if (q.mode === 'notice') {
      face(q, to, dt, 4.5); const sh = C.shout_s || [0.4, 1.2]; if (/^roar/.test(q.now) && q.t > sh[0] && q.t < sh[1] && Math.random() < dt * 22) breath(q);
      if (/^roar/.test(q.now) && !q.did && q.t > sh[0]) { q.did = 1; if (sound()) sound().at('power_burst', e.x, e.y, 0.7); }
      if (over) { if (!q.roared && Math.random() < 0.75) { q.roared = true; set(q, 'notice', any(q, 'roar', 'roar2'), 0.12); } else { q.roared = true; hunt(q, 0.2, d > 14 * q.B && Math.random() < 0.55); } }
    } else if (q.mode === 'chase') {
      const gone = !calm && !inside(q, T, 0.5);      /* (off its ground: somebody else who is on it, or home) */ if (calm || gone || (q.preyT -= dt) <= 0) { q.preyT = rnd(1.4, 2.8); const k = choose(q, calm ? SEE : LOSE()); if (k) q.prey = k; else if (gone) { set(q, 'home', 'walk', 0.4); q.roared = false; return; } else if (calm) { if (q.at.shut) { set(q, 'home', 'walk', 0.4); q.roared = false; } else set(q, 'feast', 'eat', 0.4); return; }      /* (whoever is behind the shields: it goes home) */ if (calm || gone) return; } if (d > LOSE() * (q.B > 1 ? 1.6 : 1)) { set(q, 'home', 'walk', 0.4); q.roared = false; return; }
      // it runs to where it will meet you, not where you are; and round the rocks, not into them
      // (within its reach it needs no road: where the ground between was too narrow for it to walk, it stood face to face with you and never struck)
      const v0 = Math.max(2, (q.N.clips[q.gait].speed_m_s || 6) * q.m * FAST * pace), lead = Math.min(1.5, d / v0), tx = T.x + q.pv[0] * lead, ty = T.y + q.pv[1] * lead, straight = (d < 3 * q.B && clear(q)) || way.clear(e.x, e.y, T.x, T.y, 1 + q.half); if (straight) q.road = null; else if ((q.roadT -= dt) <= 0 || !q.road) { q.roadT = 0.35; q.road = way.next(e.x, e.y, T.x, T.y, 1 + q.half); }
      const aim = q.road ? Math.atan2(q.road[1] - e.y, q.road[0] - e.x) : Math.atan2(ty - e.y, tx - e.x), off = face(q, aim, dt, q.gait === 'stalk' ? 3 : 8), sees = !q.road && clear(q); q.rest -= dt; if (T.hp && T.hp() < 40) q.mealT -= dt * 1.5;
      // (a great blow on its way, seen from far enough: now and then it springs aside)
      { const h = T.p && T.p.hit; if (h && h !== q.saw) { q.saw = h; if (d > 5 && sees && q.slow <= 0 && /^attack_(power|call|laser|string|bubble|orb|throw)/.test(h.mv) && Math.random() < 0.55) { const k = any(q, 'hop2', 'hop3'); if (has(q, k)) { q.hopT = rnd(1.4, 3); set(q, 'hop', k, 0.1); return; } } } }
      if (sees && d > 4 * q.B && (q.pv[0] * (T.x - e.x) + q.pv[1] * (T.y - e.y)) / Math.max(1, d) > 2.5) q.hopT -= dt * 1.5;      /* (you run: it leaps after you sooner) */ q.gaitT -= dt; q.hopT -= dt;
      // hops: over the last of the way, or to one side and back at you
      if (q.hopT <= 0 && !q.hungry && /^run/.test(q.gait) && sees && off < 0.4 && q.slow <= 0) { const L = (q.N.clips.hop || {}).travel_m * q.m || 99, k = d > L + 1.2 * q.B ? any(q, 'hop', 'hop', 'hop2', 'hop3') : d > Math.min(9, 4.5 * q.B) ? any(q, 'hop2', 'hop3') : ''; if (k && has(q, k)) { q.hopT = rnd(1.4, 3.4); set(q, 'hop', k, 0.1); q.did = 0; return; } }
      // now and then it wants to take hold of them: then it comes right up, and grabs
      if (huge(T) || T.net) q.hungry = 0; if (q.mealT <= 0 && has(q, 'devour') && d < 8 + 8 * (q.B - 1) && !q.hungry && !huge(T) && !T.net) { q.hungry = Math.random() < 0.7 ? 3 : 0; if (!q.hungry) q.mealT = rnd(3, 7); }
      if (q.hungry > 0) { q.hungry -= dt; const R = q.N.clips.devour.reach_m * q.m; if (sees && off < 0.4 && Math.abs(d - R) < 0.6 * q.B && T.air < HIGH) { q.hungry = 0; q.mealT = rnd(9, 18); q.maskT = 0; set(q, 'devour', 'devour', 0.1); return; } if (q.hungry <= 0) { q.hungry = 0; q.mealT = rnd(2, 5); } }
      const act = q.rest <= 0 && off < 0.45 && sees && !q.hungry ? pick(q, d) : ''; if (act) { q.last = [act, q.last[0]]; q.maskT = 0; set(q, 'attack', act, 0.1); return; }
      if (q.gait === 'stalk' ? q.gaitT <= 0 || d < 9 * q.B || q.u.hurtT < 0.3 : q.gaitT <= 0 && d > 4 * q.B) { hunt(q, 0.25); return; }
      if (q.road || d > Math.min((q.K.stop || 1.2) + (q.now === 'idle' ? 0.9 : 0.3), q.hungry > 0 ? q.N.clips.devour.reach_m * q.m + 0.5 * q.B : 99)) {      /* (hungry, it comes as near as it has to be to take hold: standing a little further off it only stared) */ if (q.now !== q.gait) play(q, q.gait, 0.2); const v = stride() * (off > 0.7 ? Math.max(0.35, Math.cos(off)) : 1); if (walk(q, q.road || Math.abs(turnTo(e.face, to)) < 1.2 ? e.face : to, q.road ? v : Math.min(v, Math.max(0, d - Math.max(1.2, q.K.stop || 0)))) == null) { q.stuck += dt; if (q.stuck > 0.3 && has(q, 'hop') && Math.floor(q.stuck * 2) !== q.tried) { q.tried = Math.floor(q.stuck * 2); set(q, 'hop', any(q, 'hop', 'hop2', 'hop3'), 0.1); return; } if (q.stuck > 6) { q.stuck = 0; set(q, 'home', 'walk', 0.4); } } else { q.stuck = Math.max(0, q.stuck - dt * 0.5); tread(q); } } else play(q, 'idle', 0.2);
    } else if (q.mode === 'hop') {
      face(q, to, dt, 1.6); const l = [].concat(C.lands_s || 0.55)[0]; if (!q.did && q.t >= l) { q.did = 1; dust(e.x, e.y, 10, 0.9); if (sound()) sound().at('power_burst', e.x, e.y, 0.35); }
      if (over) { if (C.ends === 'crawl') q.gait = 'crawl'; else if (!/^run/.test(q.gait)) q.gait = 'run'; const p = C.end_phase_s; q.mode = 'chase'; q.t = 0; play(q, p != null && has(q, 'run') ? (q.gait = 'run') : q.gait, 0.12); if (p != null) q.cur.time = p; }
    } else if (q.mode === 'attack') {
      const hits = C.hit_s || []; if (q.did < hits.length && q.t < hits[q.did] - 0.12) face(q, to, dt, q.did ? 3 : 4.5);      // (it follows you while it winds up; then it is thrown, and you can be gone)
      if (q.did < hits.length && q.t >= hits[q.did]) { strike(q, q.did); q.did++; }
      // what comes after: at you again at once, another blow, or a face pulled at you
      if (over) { const r = Math.random(); q.rest = rnd(0.1, 0.45); if (C.ends === 'crawl') { q.gait = 'crawl'; q.gaitT = rnd(1.5, 3); set(q, 'chase', 'crawl', 0.12); } else if (r < 0.34 && has(q, 'taunt')) { q.maskT = 0; set(q, 'watch', any(q, q.B > 2 && has(q, 'taunt2') ? 'taunt2' : 'taunt', 'taunt2'), 0.12); } else if (r < 0.46 && has(q, 'roar2') && d > 4 * q.B) { set(q, 'notice', any(q, 'roar', 'roar2'), 0.14); } else { hunt(q, 0.16); if (r > 0.72 && d > 4.2 * q.B && d < 12 * q.B && q.slow <= 0 && has(q, 'hop2') && clear(q)) { q.gait = 'run'; set(q, 'hop', any(q, 'hop2', 'hop3'), 0.12); } } }
    } else if (q.mode === 'devour') {
      if (!q.meal) {
        if (q.t < C.grab_s * 0.75) face(q, to, dt, 4.5);
        else if (!q.did && q.t >= C.grab_s) { q.did = 1; const R = C.reach_m * q.m, x = e.x + Math.cos(e.face) * R, y = e.y + Math.sin(e.face) * R, near = folk.filter((f) => !f.out && !f.net && !f.e.seized && !(f.me && P.pure) && f.p && !huge(f) && f.air < HIGH && inside(q, f) && Math.hypot(f.x - x, f.y - y) < (C.hit_radius_m || 0.95) * q.m + 0.3 && clear(q, f)).sort((a, b) => (b.k === q.prey) - (a.k === q.prey))[0]; dust(x, y, 6, 0.5); if (near) seize(q, near); }
        else if (q.did && q.t > C.grab_s + 0.14) hunt(q, 0.2);
      } else if (over) { q.rest = 0.2; q.fed = q.prey; q.fedT = performance.now() + 7000; q.preyT = 0; if (quiet(q) && !choose(q, SEE)) set(q, 'feast', 'idle', 0.3); else hunt(q, 0.25); }
    } else if (q.mode === 'watch') { face(q, to, dt, 4); if (calm) { hunt(q, 0.2); return; } if (C.loop ? q.t > q.rest : over) { q.rest = 0; hunt(q, 0.16); }
    } else if (q.mode === 'hurt' || q.mode === 'stagger') { if (over) { q.rest = 0.1; if (q.mode === 'stagger' && Math.random() < 0.6) set(q, 'notice', any(q, 'roar', 'roar2'), 0.12); else hunt(q, 0.16); }
    } else if (q.mode === 'feast') { if (q.t > 5) { set(q, 'home', 'walk', 0.5); q.roared = false; }
    } else if (q.mode === 'home') {
      const G = q.cover || q.home, far1 = Math.hypot(G[0] - e.x, G[1] - e.y); if ((q.roadT -= dt) <= 0 || !q.road) { q.roadT = 0.5; q.road = way.clear(e.x, e.y, G[0], G[1], 1 + q.half) ? G : way.next(e.x, e.y, G[0], G[1], 1 + q.half) || G; } const a = Math.atan2(q.road[1] - e.y, q.road[0] - e.x); face(q, a, dt, q.cover ? 6 : 2.5); const k = far1 > 10 || q.cover ? 'run' : 'walk'; if (q.now !== k) play(q, k, 0.35); tread(q);
      if (far1 < q.B || walk(q, e.face, (q.N.clips[q.now].speed_m_s || 1) * q.m * dt * FAST) == null || q.t > 80) { set(q, 'calm', 'idle', 0.4); q.go = null; q.wait = q.cover ? rnd(5, 8) : rnd(2, 5); q.cover = null; } else if (q.t > 4) { const k = choose(q, SEE * 0.6); if (k) { q.prey = k; hunt(q, 0.3); } }
    } else if (q.mode === 'die') {
      const f = q.N.clips.die.falls_s || 1.2; if (!q.fell && q.t > f) { q.fell = true; dust(e.x + Math.cos(e.face) * q.B, e.y + Math.sin(e.face) * q.B, 12, 1.6 * q.B); if (sound()) sound().at('power_burst', e.x, e.y, 0.6); }
      const s = q.leaves ? q.t - 0.8 : q.t - len(q, 'die') - 0.8; if (s > -0.8 && (q.steam -= dt) <= 0) { q.steam = 0.07; const a = Math.random() * 6.283, r = Math.random() * 1.6 * q.B; puff(e.x + Math.cos(a) * r, e.z + rnd(0.2, 0.9) * q.B, e.y + Math.sin(a) * r, rnd(0.7, 1.3) * q.B, 0.6, rnd(1, 1.8), rnd(0.7, 1.5), true); }
      if (s > 0) fade(q, 1 - s / 2.6); if (s > 2.6) { if (q.leaves) back(q, markNow(), q.u.hp); else { set(q, 'dead'); q.root.visible = false; } }
    } else if (q.mode === 'dead' && !together.on && markNow() > Math.floor(q.fellAt / TURN.secs)) back(q, markNow());
  }
  // it never leaves its ground, whatever carries it along: it slides along the edge of it; and two of them never stand in one another: whoever is farther from what it is after gives way
  function keep(q, dt) {
    if (/^(hold|die|dead)$/.test(q.mode)) return; const e = q.e, g = q.good, on = (x, y) => inside(q, { x, y }); if (on(e.x, e.y)) { g[0] = e.x; g[1] = e.y; } else if (on(e.x, g[1])) { e.y = g[1]; g[0] = e.x; } else if (on(g[0], e.y)) { e.x = g[0]; g[1] = e.y; } else if (on(g[0], g[1])) [e.x, e.y] = g; else { const l = Math.hypot(q.home[0] - e.x, q.home[1] - e.y) || 1, k = Math.min(1, (30 * dt) / l); e.x += (q.home[0] - e.x) * k; e.y += (q.home[1] - e.y) * k; }
    if (q.meal) return; for (const o of all) { if (o === q || !up0(o)) continue; const X = e.x - o.e.x, Y = e.y - o.e.y, l = Math.hypot(X, Y) || 0.01, want = q.K.wide + o.K.wide + 0.6; if (l >= want) continue; const mine = apart(q, q.at), its = apart(o, q.at); if (mine < its || (mine === its && q.k < o.k)) continue;
      const k = (want - l) * (1 - Math.exp(-12 * dt)), a = Math.atan2(Y, X) + (q.mode === 'chase' ? 0.6 : 0), nx = e.x + Math.cos(a) * k, ny = e.y + Math.sin(a) * k; if (W.heightAt(nx, ny) <= W.heightAt(e.x, e.y) + STEP * q.B && pass(e.x, e.y, nx, ny) && ours(q, nx, ny)) { e.x = nx; e.y = ny; } }
  }
  function back(q, turn, hp = 100) { settleIn(q, turn, hp); const e = q.e; for (let i = 0; i < 10; i++) puff(e.x + rnd(-1, 1), W.heightAt(e.x, e.y) + rnd(0.3, 2.6), e.y + rnd(-1, 1), rnd(0.8, 1.4), 0.6, rnd(0.8, 1.5), 0.6, true); }
  // ---------------------------------------------------------------- the same titan in every game (`together`)
  const runs = (k) => /^(run|crawl|stalk)/.test(k), along = (q, L, t) => { if (!L) return 0; const i = Math.min(L.length - 1.001, Math.max(0, t * 30)); return (L[Math.floor(i)] + (L[Math.floor(i) + 1] - L[Math.floor(i)]) * (i % 1)) * q.m; };
  // one that another game leads: where that game has it, a moment on, and at the same moment of the same move; its blows fall here on this player as they do there on its own
  function follow(q, dt) {
    const w = q.wire.w, e = q.e, u = q.u; u.hurtT += dt; q.flinch = 0; q.push = null; if (!w || !q.N.clips[w.clip]) { q.mixer.timeScale = 1; return; }
    const age = Math.min(0.35, (performance.now() - w.at) / 1000), C = q.N.clips[w.clip], hits = C.hit_s || [], now = w.t + age * w.rate; { const k = (w.mode !== 'devour' && w.hold) || w.lead; q.prey = k === together.me ? 'me' : `p${k}`; }
    if (q.now !== w.clip || (w.fresh && !C.loop && w.t < q.t - 0.5)) { set(q, w.mode, w.clip, 0.15); q.t = now; q.cur.time = Math.min(now, C.loop ? now % C.seconds : C.seconds); q.did = hits.filter((h) => h < now - 0.3).length; if (w.mode === 'hop') dust(e.x, e.y, 4, 0.6); if (w.mode === 'notice' && /^roar/.test(w.clip) && sound()) sound().at('power_burst', e.x, e.y, 0.7); }
    w.fresh = false; q.mode = w.mode; q.mixer.timeScale = w.rate; q.t += dt * w.rate; if (!C.loop && Math.abs(q.t - now) > 0.3 && age < 0.3) q.cur.time = q.t = Math.min(now, C.seconds);
    const X = w.x + w.vx * age, Y = w.y + w.vy * age, k = Math.hypot(X - e.x, Y - e.y) > 7 ? 1 : 1 - Math.exp(-dt * 10); e.x += (X - e.x) * k; e.y += (Y - e.y) * k; e.face += turnTo(e.face, w.f) * (1 - Math.exp(-dt * 10));
    if (w.mode === 'attack') while (q.did < hits.length && q.t >= hits[q.did]) { strike(q, q.did); q.did++; }
    if (w.mode === 'hop' && !q.did && q.t >= [].concat(C.lands_s || 0.55)[0]) { q.did = 1; dust(e.x, e.y, 10, 0.9); }
    if (/^(chase|home|calm)$/.test(w.mode) && (runs(w.clip) || /^walk/.test(w.clip))) tread(q);
    // somebody it holds there is seen in its fist here too
    if (w.mode === 'devour' && w.hold && !q.meal && q.t > C.grab_s && q.t < (C.lies_s || C.seconds) - 0.1) { const f = folk.find((f) => f.net && f.n === w.hold); if (f && !f.e.seized) { seize(q, f); q.meal.t = 1; } }
  }
  // this game leads it from now on (`true`), or another does
  function mine(q, on) {
    const s = q.wire; if (s.mine === on) return; s.mine = on; if (!on || q.meal) letGo(q); if (!on || /^(die|dead)$/.test(q.mode)) return; const C = q.N.clips[q.now];
    q.prey = 'me'; q.at = folk[0] || NOBODY; q.preyT = rnd(4, 8); q.rest = 0.2; q.hungry = 0; q.mealT = rnd(3, 8); q.stuck = 0; q.was = along(q, C.travel_by_frame_m, q.t); q.wasL = along(q, C.travel_side_by_frame_m, q.t); if (runs(q.now)) { q.gait = q.now; q.gaitT = rnd(1, 3); }
    if (q.mode === 'devour' || (q.mode === 'chase' && !runs(q.now) && q.now !== 'idle')) hunt(q, 0.2); if (q.mode === 'calm' || q.mode === 'feast') q.go = null;
  }
  // a stun or a pull of this player's: it is this game's, so that it hangs and goes as it is seen to here
  function claim(q, secs = 0) { const s = q.wire; if (!together.on) return; if (!s.mine) { mine(q, true); s.ask = true; } if (s.ask || s.claim) s.claim = performance.now() + Math.max(1500, secs * 1000 + 300); }
  // the server's word on all of them: health, beaten or not, whose game leads it, where that has it, how long ago, the others' blows on it, the number of the last one, and in which five minutes of the battle it came (`down`: 1 beaten)
  function share(L, me) {
    if (together.alone || !L) { if (together.on) for (const q of all) { mine(q, true); q.wire = wire(); } together.on = false; return; }
    together.on = true; together.me = me; const t = performance.now();
    for (const q of all) {
      const n = +q.k.slice(1), s = q.wire, [hp, down, lead, seen, age, blows, last, born] = L[n] || []; if (hp === undefined) continue; const first = !s.known; s.known = true; s.born = born;
      if (down) { if (first) { if (q.mode !== 'dead') { letGo(q); away(q); } } else if (up0(q)) { q.u.hp = 0; q.u.show = 4; fall(q); } s.heard = last; s.out = []; s.owed = 0; s.w = null; continue; }
      if (q.leaves) { s.heard = last; continue; } if (!up0(q)) back(q, markNow()); const left = Math.max(0.4, hp - s.owed); if (left < q.u.hp - 0.2) q.u.show = 4; q.u.hp = hp >= 100 && !s.owed ? 100 : left;
      if (t > s.claim) s.claim = 0; const own = lead === me || !!s.claim;
      if (seen && (!own || first) && halfOf(seen[1], seen[2]) === q.half) {      const o = s.w, at = t - age, w = { x: seen[1], y: seen[2], f: seen[3], clip: seen[4], t: seen[5], mode: seen[6], rate: seen[7], hold: seen[8], lead, at, vx: 0, vy: 0, fresh: true }; if (o && at - o.at > 30) { const k = 1000 / (at - o.at), vx = (w.x - o.x) * k, vy = (w.y - o.y) * k; if (Math.hypot(vx, vy) < 16) { w.vx = vx; w.vy = vy; } } if (!o || at - o.at > 30 || o.lead !== lead) s.w = w; else o.lead = lead; if (first) { [q.e.x, q.e.y] = [w.x, w.y]; q.e.z = W.heightAt(w.x, w.y); } }
      if (own !== s.mine) mine(q, own); if (own && !first) for (const [i, by, d, slow, px, py] of blows) if (i > s.heard) feel(q, d, slow, px || py ? [px, py] : null, `p${by}`); s.heard = last;
    }
  }
  // and this game's word to it
  function send() {
    if (!together.on) return {}; const o = { tt: [], ts: [], tc: [], tg: [], th: bots }; bots = []; for (const q of all) { const n = +q.k.slice(1), s = q.wire; if (!s.known) continue; o.tt.push(...s.out); s.out = []; s.owed = 0; if (s.ask) { o.tc.push(n); s.ask = false; } if (!s.mine || /^(die|dead)$/.test(q.mode)) continue;
      const c = q.N.clips[q.now]; o.ts.push([n, +q.e.x.toFixed(2), +q.e.y.toFixed(2), +Math.atan2(Math.sin(q.e.face), Math.cos(q.e.face)).toFixed(2), q.now, +(c.loop && q.cur ? q.cur.time : Math.min(q.t, 59)).toFixed(2), q.mode, +(q.mixer.timeScale || 1).toFixed(2), q.meal ? (q.meal.f.me ? together.me : 0) : q.at.ai ? q.at.n : 0]); if (/^p\d/.test(q.prey) && !q.meal && q.at.net && !q.at.ai) o.tg.push([n, +q.prey.slice(1)]); }
    return o;
  }
  // the line round its body: as thick as it was made (`_nr`.w), but from far off never thinner than a point of the screen: there it is a point wide and as much paler, so that it neither breaks into dots nor grows heavy
  function rimmed(m, u = { value: 0 }) { u = u || { value: 0 }; m.onBeforeCompile = (h) => { h.uniforms.uPoint = u; h.vertexShader = h.vertexShader.replace('#include <common>', '#include <common>\nuniform float uPoint; attribute vec4 _nr; varying float vPale;').replace('#include <begin_vertex>', '#include <begin_vertex>\n float thick = _nr.w * 0.008, more = max(0.0, uPoint - thick); transformed += _nr.xyz * more; vPale = clamp(thick / max(uPoint, 1e-5), 0.0, 1.0);'); h.fragmentShader = h.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vPale;').replace('#include <color_fragment>', '#include <color_fragment>\n diffuseColor.rgb = mix(vec3(0.42, 0.30, 0.23), diffuseColor.rgb, smoothstep(0.1, 1.0, vPale));'); }; m.customProgramCacheKey = () => 'titan-rim'; return u; }
  function fade(q, o) { for (const m of q.mats) { const t = o < 0.999; if (m.alphaHash !== t) { m.alphaHash = t; m.needsUpdate = true; } m.opacity = Math.max(0, o); }      // (grain by grain, so that nothing inside it shows through)
    q.sh.visible = o > 0.5; }
  const jv = V3(0, 0, 0); function breath(q) { if (!q.jaw) return; q.jaw.getWorldPosition(jv); puff(jv.x + Math.cos(q.e.face) * 0.7 * q.B, jv.y, jv.z + Math.sin(q.e.face) * 0.7 * q.B, rnd(0.3, 0.6) * q.B, 0.5, 0.7, 0.5, true); }
  // (the owner, 13 Dec 2026: "why does it lag when the titans appear on the map? They should appear instantly in the map even if not seen") all of them are fetched, unpacked, measured and handed to the graphics
  // card while the map is still being opened, so they stand there from the first moment and nothing stops for them later
  // (the owner, 14 Dec 2026: "whenever a titan dies it costs lag") the paint it steams away in is another drawing program than the one it lives in, and was only made when the first steam rose: the whole game stood still for it.
  // Both are made, and drawn once out of sight, while the place is still being opened; in the battle's own light (`field`), for another light makes it another program again
  async function paints(q) {
    const at = field(), seen = q.root.visible, both = (o) => { fade(q, o); if (q.locked) q.locked.edge.fade(); }; q.root.visible = q.turn.visible = true;
    try { for (const o of [0.5, 1]) { both(o); await warm(q.root); } } finally { q.root.visible = seen; q.drawn = at; }
  }
  async function prepare() { if (coming) await coming; for (const q of all) if (!q.drawn && q.mode !== 'die') await paints(q); }
  function ready(rest = async () => {}) {
    return coming || (coming = (async () => { for (let n = 0; n < MANY; n++) { if (all.some((q) => q.k === `t${n}`)) continue; try { await rest(); const q = await bring(kindOf(n), n); await rest(); q.balls = null; skin(q); await paints(q); all.push(q); all.sort((a, b) => (a.k < b.k ? -1 : 1)); if (shown) scene.add(q.root); } catch (err) { console.error(err); lost++; } } coming = null; })());
  }
  // ---------------------------------------------------------------- called by the game, every picture
  const eyes = new THREE.Frustum(), pm = new THREE.Matrix4(), ball = new THREE.Sphere();
  function update(dt, on, camera) {
    if (on !== shown) { shown = on; for (const q of all) if (on) scene.add(q.root); else q.root.removeFromParent(); }
    if (camera && on) { camera.updateMatrixWorld(); eyes.setFromProjectionMatrix(pm.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)); }
    meet(); if (!on) { meals(0); for (const z of puffs) z.s.visible = false; return; } t0 += dt;
    if (!coming && all.length < MANY && lost < 3 && t0 > 12) { t0 = 0; ready(); }      // (one that couldn't be fetched: tried again)
    for (const q of all) { if (q.seat !== seatAt()) { if (up0(q)) { if (q.mode !== 'hold') leave(q); } else if (q.mode === 'dead') seat(q); }      /* (another battle) */
      q.at = folk.find((f) => f.k === q.prey) || NOBODY; q.u.show = Math.max(0, q.u.show); if (q.mode === 'dead') { q.t += dt; live(q, 0); continue; }
      if (!open(q.e.x, q.e.y)) { for (let i = 0; i < 10; i++) puff(q.e.x + rnd(-1, 1), q.e.z + rnd(0.3, 2.6), q.e.y + rnd(-1, 1), rnd(0.8, 1.4), 0.6, rnd(0.8, 1.5), 0.6, true); letGo(q); [q.e.x, q.e.y] = q.home; q.push = null; set(q, 'calm', 'idle', 0); }      // (a new battle, the shields up again: not shut in there)
      if (led(q) || q.mode === 'die') { live(q, dt); if (q.mode === 'dead') continue; keep(q, dt); } else follow(q, dt); const e = q.e, d = camera ? Math.hypot(camera.position.x - e.x, camera.position.z - e.y) : 0; { const g = W.heightAt(e.x, e.y); e.z += (g - e.z) * (1 - Math.exp(-dt * (g > e.z ? 18 : 10))); e.z = Math.max(e.z, g - 0.35); }      /* (up a ledge quickly: never sunk in it) */ e.move = q.mode === 'chase' || q.mode === 'hop' ? 'run' : 'stand';
      const want = yawOf(e.face), turned = turnTo(q.yaw, want) * (1 - Math.exp(-dt * 14)); q.yaw += turned; q.turn.rotation.y = q.yaw; q.root.position.set(e.x, e.z, e.y);
      // it leans into its turns, and on all fours it lies along the slope
      if (dt > 0) { const go = q.mode === 'chase' ? 1 : 0, low = q.now === 'crawl' || q.K.id === 'snout' ? 0.9 : 0.25, c = Math.cos(e.face), n = Math.sin(e.face), up = (W.heightAt(e.x + c, e.y + n) - W.heightAt(e.x - c, e.y - n)) / 2, k = 1 - Math.exp(-dt * 7); q.lean += (Math.max(-0.3, Math.min(0.3, (-turned / dt) * 0.1 * go)) - q.lean) * k; q.pitch += (-Math.atan(Math.max(-0.7, Math.min(0.7, up))) * (go ? low : 0) - q.pitch) * k; q.body.rotation.set(q.pitch, 0, q.lean); }
      q.owe = (q.owe || 0) + dt; if (q.owe > (!q.turn.visible && d > 12 * q.B ? 0.1 : d > 45 * q.B ? 0.12 : d > 24 * q.B ? 0.05 : phone && d > 12 ? 0.032 : 0)) { bare(q); q.mixer.update(q.owe); mien(q, q.owe); q.owe = 0; if (d < 60 + 30 * (q.B - 1)) { skin(q); q.felt = true; } else q.felt = false; }
      // (eight of them) whoever is behind the player's back or past the edge of the picture isn't drawn
      if (camera) { const r = q.size * 1.1 + 1.5; ball.center.set(e.x, e.z + q.size * 0.5, e.y); ball.radius = r; q.turn.visible = d < r * 2 || eyes.intersectsSphere(ball); far1(q, d > (q.far ? FAR - 3 : FAR) * q.B); }
      if (camera && q.root.visible) { if (q.rim) q.rim.value = (2 * Math.max(0.5, d - q.size * 0.4) * Math.tan((camera.fov || 50) * Math.PI / 360) / Math.max(1, innerHeight)) / q.m; if (q.locked) q.locked.update(camera, dt); }
    }
    for (const z of puffs) { if (!z.s.visible) continue; z.t += dt; const k = z.t / z.life; if (k >= 1) { z.s.visible = false; continue; } z.s.position.addScaledVector(z.v, dt); z.v.multiplyScalar(1 - 1.6 * dt); z.s.scale.setScalar(z.r * (0.6 + 1.5 * k)); z.s.material.opacity = z.o * Math.min(1, k * 8) * (1 - k); }
  }
  const up1 = (q) => q.mode !== 'dead' && q.mode !== 'die' && q.root.parent;
  return { update, hurt, ready, prepare, war, share, send, together, alone: () => { together.alone = true; share(null); }, level: () => levelAt(clock()), clock, free, bite: (q) => toll(biteOf(q.K, markNow())), carry: meals, inside, way, turn: markNow, choose, hide, stats: { TWICE, SEE }, list: () => (shown ? all.filter(up1) : []), parts: () => (shown ? all.filter(up1).flatMap((q) => (q.felt && q.parts ? q.parts : [q])) : []), bodies: () => (shown ? all.filter((q) => q.mode !== 'dead') : []), slow: (q, s, left = 0.5) => { q = q.whole || q; claim(q, s); if (q.slow <= 0 || left <= (q.slowTo || 1)) q.slowTo = left; q.slow = Math.max(q.slow, s); }, stun: (k, s) => { const q = all.find((z) => z.k === k); if (q) { claim(q, s); q.stun = Math.max(q.stun, s); if (q.meal && s > 0.3) { letGo(q); hunt(q, 0.2); } } }, all: () => all, folk: () => folk };
}
