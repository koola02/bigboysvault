// The Draft Game's 3D World (release 65): the character on a blank stage, in three.js. The camera turns round the
// character (drag, or Q and E; pinch or the wheel to zoom) and the D-pad moves them the way the camera looks, as in
// GTA. A character shows the side of its sheet the camera sees (front, back, sides and between); a character with a 3D
// model (.glb) is that model, its walk, run and idle played. One map square is one unit; the map's x is x and its y is z.
// Release 98 (6 Dec 2026, the owner: "Remove them from the game draft as well. We will focus moving forward on different
// design"): the realistic sky, terrain, floors and stone bridge are out (saved in Draft Game Assets' Realistic Sky,
// Realistic Terrain and Realistic House and buildings folders). What is left: a plain floor, an even light, a plain
// background, and the character - a blank stage for the new design. Release 105: the floor is a drawn anime meadow.
import * as THREE from 'three';
import { createCameraRig } from '/static/draft-camera.js?v=231';
import { createTitans } from '/static/draft-titans.js?v=224';
import { createCreeps } from '/static/draft-creeps.js?v=204';
import { createFalls } from '/static/draft-falls.js?v=203';
import { createGrass } from '/static/draft-grass.js?v=209';
import { createRocky, bd } from '/static/draft-rocky.js?v=215';
import * as PLAN from '/static/draft-land.js?v=203'; const { LAND, landPicture, TOWERS, MAP } = PLAN; import { createTowers } from '/static/draft-towers.js?v=202'; import { createBushes } from '/static/draft-bushes.js?v=202'; import { createBorder, pavePicture, PAVING, CLEAR, LIP, edge, keep as fence, height as wallAt } from '/static/draft-border.js?v=205';      // (14 Dec 2026) the wall round the map, and the paving round the bases
import { createBases, spot, OFF, BASES, FOOT, seen } from '/static/draft-bases.js?v=207';      // (13 Dec 2026) the two sides' bases
import { createGuard } from '/static/draft-guard.js?v=207';      // and what guards them
import { createBasic, MOVES as FIGHT, ROUND } from '/static/draft-basic.js?v=214';      // (release 137)
import { createSkill, longAim, LASER } from '/static/draft-skill.js?v=211';      // (release 141)
import { createPower } from '/static/draft-power.js?v=208';
import { createCrows } from '/static/draft-crows.js?v=207';
import { createTrail } from '/static/draft-trail.js?v=205';      // (release 159) speed lines behind a runner
import { createReaper, FACES } from '/static/draft-reaper.js?v=207';      // (release 131) the Mourning Reaper: what moves on her
import { createFelis, FELIS_FACES } from '/static/draft-felis.js?v=203';      // (release 135) Felis: what moves on her
import { createSwords, lasts, HEAVY, OMNI } from '/static/draft-swords.js?v=210';      // (release 134) the samurai's
import { createSun } from '/static/draft-sun.js?v=204';      // (release 166) Taurion's
import { createTaurion } from '/static/draft-taurion.js?v=202';      // what Taurion's moves leave in the world, and his body on top of them
import { dealt, slowing, pushing, reachOf, farther, farPart, centreOf, shadowOf, quick as quickOf, swift, kindOf, tune } from '/static/draft-stats.js?v=232';
import { createYuna } from '/static/draft-yuna.js?v=204';      // Yuna: what moves on her
import { createEmissary } from '/static/draft-emissary.js?v=203';      // the White Emissary: what moves on her, and on her shadows
import { createShades, THROW, CALL, ALL, strikes } from '/static/draft-shades.js?v=216';      // and her powers
import { createAngel, SHEAR, STRING, SEND } from '/static/draft-angel.js?v=212';      // and her powers
import { createKairi } from '/static/draft-kairi.js?v=202';      // (the owner, 12 Dec 2026) Kairi the mage: his head by the side it is seen from, his rising hair
import { createVolt, VOLT, ORBS } from '/static/draft-volt.js?v=206';      // and his black and white lightning
import { createKaede } from '/static/draft-kaede.js?v=201';      // (release 168) what moves on Kaede as she fights
import { createAuras } from '/static/draft-auras.js?v=203'; import { createWarn } from '/static/draft-warn.js?v=1';
import { createHeal } from '/static/draft-heal.js?v=203';
import { createCats, CAT } from '/static/draft-cats.js?v=209';      // (release 135) Sora's (felis)
import { createFury, FURY } from '/static/draft-fury.js?v=202';      // (release 169) her killer instinct
import { createBody } from '/static/draft-body.js?v=210';
import { createHead } from '/static/draft-head.js?v=205';
// (release 125) the samurai's own sword: how soon the next cut can follow; `stop`: how long the blade bites when it meets somebody (release 151)
// (release 154, the owner: "they feel light and not masterful enough") longer, so that each cut lands before the next; `push`: how far it throws whoever it meets (map squares)
const cutOf = (busy, stop = 0.09, push = 0.3) => ({ busy, stop, push }), CUTS = { attack_draw: cutOf(0.42), attack_cut1: cutOf(0.42), attack_cut2: cutOf(0.42), attack_cut3: cutOf(0.44), attack_cut4: cutOf(0.46, 0.12, 0.6), attack_cut5: cutOf(0.8, 0.17, 1.8), attack_dash1: cutOf(0.4, 0.08), attack_dash2: cutOf(0.38, 0.08), attack_dash3: cutOf(0.56, 0.14, 1.3), attack_leap1: cutOf(0.86, 0.14, 2.2), attack_leap2: cutOf(0.9, 0.11, 3), attack_poise: cutOf(0.01, 0), attack_heavy: cutOf(HEAVY.end, 0.05, 2.6), attack_omni: cutOf(4, 0) }, WAITS = { from: 0.2, long: 2.4 }, FALLS = { attack_leap1: 0.355, attack_leap2: 0.462, 'taurion attack_leap1': 0.505, 'taurion attack_leap2': 0.605 }, AIRCUT = /^attack_leap/;
// (release 180) Taurion's own blows: how long each keeps him, how long the axe bites, how far it throws whoever it hits, and from when it can hit (not while it is only being raised)
const HIS = { taurion: { attack_cut1: [0.85, 0.1, 0.5, 0.525], attack_cut2: [0.783, 0.1, 0.45, 0.475], attack_cut3: [0.817, 0.1, 0.45, 0.475], attack_cut4: [0.883, 0.1, 0.5, 0.592], attack_cut5: [1.2, 0.12, 3, 0.625], attack_dash1: [0.683, 0.1, 0.9, 0.375], attack_dash2: [0.683, 0.1, 0.9, 0.375], attack_dash3: [1.05, 0.12, 2.4, 0.492], attack_leap1: [1.3, 0.12, 3.2, 0.508], attack_leap2: [1.45, 0.12, 4, 0.608], attack_heavy: [1.05, 0.12, 3.8, 0.442] } }; for (const l of Object.values(HIS)) for (const k of Object.keys(l)) l[k] = { ...cutOf(...l[k]), from: l[k][3] };
// Taurion's second attack (the owner, 12 Dec 2026: "His second attack is size became 1.8x larger and all his stats improves +1 each. He now have a larger hit mark"). Seconds: `busy` he can do nothing else, `at` he
// begins to grow, `up` that takes, `long` he stays so, `down` back again; `size` how many times as big
const GROW = { busy: 1.05, at: 0.3, up: 0.6, get long() { return tune('c.taurion.grow', 10); }, down: 0.6, get size() { return tune('c.taurion.size', 1.8); } };
const cutBy = (p, mv) => (HIS[p.c.id] && HIS[p.c.id][mv]) || CUTS[mv];
import { createSlim } from '/static/draft-slim.js?v=203';      // (14 Dec 2026) on phones: everything kept once
import { createBackdrop } from '/static/draft-backdrop.js?v=204';

export function start(ctx) {
  const { host, world: W, P, opt, frameOf, dirOfAngle, ready, things } = ctx;
  const PHONE = matchMedia('(pointer: coarse)').matches, LIGHT = (window.__safe && window.__safe.light) || 0, slim = PHONE ? createSlim({ THREE, inner: (m) => renderer.properties.get(m).uniforms, light: LIGHT }) : null;      // (LIGHT: static/draft-safe.js)
  const renderer = new THREE.WebGLRenderer({ antialias: LIGHT < 2 || (LIGHT === 3 && screen.width * screen.height < 6e5), alpha: true, powerPreference: 'high-performance' });
  // (the owner, 12 Dec 2026: "Why are his lines broken") on a plain computer screen everything is drawn twice as fine and then halved, so thin lines stay whole; a slow one goes back (`eased`)
  const DPR = Math.min(devicePixelRatio || 1, [2, 1.6, 1.4, 1][LIGHT]), FINE = matchMedia('(pointer: coarse)').matches ? DPR : 2; let fine = { n: 0, t: 0, was: 0 }; renderer.setPixelRatio(FINE);
  function eased() { if (!fine || FINE === DPR || document.hidden) return; const now = performance.now(), d = now - fine.was; fine.was = now; if (d > 250) return; fine.t += d; if (++fine.n === 90) { if (fine.t / 90 > 21) { renderer.setPixelRatio(DPR); fine = null; } else fine.n = fine.t = 0; } }
  renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.setClearColor(0, 1);
  host.append(renderer.domElement);
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0xdfe6ea);
  const camera = new THREE.PerspectiveCamera(55, 1, 0.1, 700);
  const hemi = new THREE.HemisphereLight(0xffffff, 0xffffff, 2.2);           // one even light, no sun (as since release 96)
  scene.add(hemi);
  const maxAniso = renderer.capabilities.getMaxAnisotropy();
  const texOf = new Map();
  function tex(img) {
    if (!texOf.has(img)) { const t = new THREE.Texture(img); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = maxAniso; t.needsUpdate = true; texOf.set(img, t); }
    return texOf.get(img);
  }

  // ------------------------------------------------------------------ the floor: plain, or a ground picture uploaded on Game Access
  // (release 169) two places: the game lobby (static/draft-lobby.js), where the game opens, and the battle map (the meadow), loaded the first time it is gone to
  if (W.mid == null) { P.x = MAP.mid + 0.5; P.y = MAP.mid + 5; }      /* (until a game says where somebody sets out) */ Object.assign(W, MAP); const meadow = new THREE.Group(); meadow.visible = false; scene.add(meadow);
  let grass = null, backdrop = null, lobby = null, inLobby = ctx.place === 'lobby', opening = {}; const sunk = (x, y) => (grass && !inLobby ? grass.drop(x, y) : 0);
  const span = Math.max(W.x1 - W.x0, W.y1 - W.y0) + 40, gr = things.GROUNDS[0];
  let gmat;
  if (gr && !gr.builtin && gr.img) {
    const gtex = tex(gr.img); gtex.wrapS = gtex.wrapT = THREE.RepeatWrapping; gtex.repeat.set(span / gr.size, span / gr.size);
    gmat = new THREE.MeshStandardMaterial({ map: gtex, roughness: 1 });
  } else gmat = new THREE.MeshStandardMaterial({ color: 0xc9ced3, roughness: 1, metalness: 0 });
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(span, span), gmat);
  ground.rotation.x = -Math.PI / 2; ground.position.set((W.x0 + W.x1) / 2, 0, (W.y0 + W.y1) / 2); meadow.add(ground);
  // the meadow all round, and the rocks in the middle of it (a third of the map), blended into one another
  let floor3 = null;
  // (15 Dec 2026) the lanes' towers stand in the way of whoever walks and of whatever flies, until they are rubble. Which are down: static/draft-war.js
  const down = new Set(), STOOD = TOWERS.map(([s, l, t, x, y]) => [`${s}${l * 2 + t}`, x, y]); function towerAt(x, y) { for (const [id, X, Y] of STOOD) { const a = x - X, b = y - Y; if (a < 1.3 && a > -1.3 && b < 1.3 && b > -1.3 && a * a + b * b < 1.69) return down.has(id) ? 0 : 4.8; } return 0; }
  const towers = { set(l) { down.clear(); for (const t of l) if (t.dead) down.add(t.id); if (floor3 && floor3.towers) floor3.towers.set(l); }, shoot(id, to) { if (floor3 && floor3.towers) floor3.towers.shoot(id, to); }, flash(id) { if (floor3 && floor3.towers && floor3.towers.flash) floor3.towers.flash(id); }, of: () => floor3 && floor3.towers };
  function createFloor() {
    const g = createGrass({ THREE, scene: meadow, ground, maxAniso, land: landPicture(THREE), pave: { PAVING, LAND, picture: pavePicture(THREE, maxAniso) }, hole: { bd, BD: LAND + LIP + CLEAR + OFF.replace('return min(', 'return min(clearOf(p), min(').replace('; }', '); }') } }), r = createRocky({ THREE, scene: meadow, ground, maxAniso, small: matchMedia('(pointer: coarse)').matches }), b = createBases({ THREE, scene: meadow, maxAniso, small: matchMedia('(pointer: coarse)').matches }); const w = createBorder({ THREE, scene: meadow, brush: r.ready.then(() => r.brush) }); const t = createTowers({ THREE, scene: meadow, W: { heightAt: (x, y) => Math.max(r.height(x, y), b.height(x, y)) } /* (the land they stand on, without themselves) */, phone: matchMedia('(pointer: coarse)').matches, maxAniso, noise: (n, x, y, v) => { const s = ctx.sound(); if (s) s.at(n, x, y, v); }, warm: async (l, pics) => { for (const o of l) await compiled(o, camera, scene).catch(() => {}); for (const x of pics || []) if (x) renderer.initTexture(x); } }); const h = createBushes({ THREE, scene: meadow, W: { heightAt: (x, y) => r.height(x, y) }, phone: matchMedia('(pointer: coarse)').matches, maxAniso }); floor3 = { rocky: r, bases: b, border: w, towers: t };
    return { ready: Promise.all([g.ready, r.ready.then(g.open).catch((err) => console.error(err)), b.ready.catch((err) => console.error(err)), w.ready.catch((err) => console.error(err)), t.ready().catch((err) => console.error(err)), h.ready().catch((err) => console.error(err))]), update: (...x) => { g.update(...x); r.update(...x); b.update(...x); }, drop: g.drop, height: (x, y) => Math.max(r.height(x, y), b.height(x, y), towerAt(x, y)) + wallAt(x, y) /* (the wall stands on the land under it, up on the cliffs too) */, get on() { return g.on; }, count: () => g.count() + r.count() + b.count() + w.count() + h.count() };
  }
  // (release 105) the drawn meadow, unless a ground picture was uploaded; if it can't load, the plain floor stays
  function openField() {
    return opening.field || (opening.field = (async () => {
      grass = gr && !gr.builtin && gr.img ? null : createFloor(); backdrop = createBackdrop({ THREE, scene: meadow, maxAniso });
      await Promise.race([Promise.all([grass ? grass.ready.catch((err) => console.error(err)) : null, backdrop.ready.catch((err) => console.error(err))]), new Promise((ok) => setTimeout(ok, 15000))]);
    })());
  }
  function openLobby() {
    return opening.lobby || (opening.lobby = (async () => {
      const [{ createLobby }, { GLTFLoader }, { DRACOLoader }] = await Promise.all([import('/static/draft-lobby.js?v=204'), import('/static/vendor/three/jsm/loaders/GLTFLoader.js'), import('/static/vendor/three/jsm/loaders/DRACOLoader.js')]);
      const l = createLobby({ THREE, GLTFLoader, DRACOLoader, aniso: Math.min(8, maxAniso) }); await l.ready; l.mirror(renderer); scene.add(l.group); lobby = l; if (slim) slim.shapes(l.group);
    })());
  }
  // (the owner, 13 Dec 2026: "Gabpogi gets an error": Safari closes a page that keeps too much) on a phone the place that has been left gives up its pictures and shapes on the graphics card; they are handed over again when it is gone back to
  // (static/draft-slim.js: letGo, handOver)
  // to the lobby, or to the battle map
  let isOpen = false, tidyAt = 0; const shadeScenes = [];
  // on a phone, every few seconds: whoever is not in the game any more leaves the memory
  function tidy() {
    const t = performance.now(); if (!slim || t - tidyAt < 4000) return; tidyAt = t; const here = [...people, next, mate, enemy, ...crowd.values()].filter(Boolean), now = slim.texturesOf(scene); for (const p of here) for (const x of picsOf(p)) now.add(x);
    if (!LIGHT && here.some((p) => p.c.id === 'emissary')) for (const s of shadeScenes) for (const x of slim.texturesOf(s)) now.add(x);      // (her shadows' pictures stay while she is there, where there is room: they rise again and again)
    slim.sweep(now); for (const [url, at] of left) if (here.some((p) => p.c.model === url)) left.delete(url); else if (t - at > 12000) { const g = models.get(url); left.delete(url); models.delete(url); if (g) g.then(slim.leave, () => {}); }
    for (const url of models.keys()) if (/draft-people\/(?!shade_)/.test(url) && !left.has(url) && !here.some((p) => p.c.model === url) && url !== P.c.model) left.set(url, t);
  }
  const left = new Map();
  // (the owner, 14 Dec 2026: "appearing dead in the lobby", "when we return to lobby, action from in game joins in the lobby") nothing of one place goes along to the other: everybody is made anew there, standing, and what was still
  // in the air (a ball, crows, a cat, a shadow, a light) is let finish at once, unseen and unheard, hurting nobody, behind the loading screen
  let been = false; const leftovers = () => { const n = (v) => (typeof v === 'number' ? Math.max(0, v) : Array.isArray(v) ? v.filter((x) => (typeof x === 'string' ? /[1-9a-z]/.test(x) : x)).length : v && typeof v === 'object' ? Object.values(v).reduce((a, x) => a + n(x), 0) : v ? 1 : 0), k = swords.count(), vo = volt.count(), an = angel.count(); return { power: n(power.count()), sun: n(sun.count()), crows: n(crows.count()), swords: k.charges + k.casts + k.more, cats: cats.count().length, basic: n(basic.count()), angel: an.flying + an.strings + an.spirits + an.bits, volt: vo.bolts + vo.booms + vo.flying.length, skill: skill.count(), heal: n(heal.count()) + n(heldBack.count()), fury: n(fury.count()), taurion: n(taurion.count()), shades: n(shades.count()), blows: blows.length, hauls: hauls.size, trail: trail.count() }; };
  function leave() {
    const was = {}; for (const k of Object.keys(ctx)) if (/^on[A-Z]/.test(k) && typeof ctx[k] === 'function') { was[k] = ctx[k]; ctx[k] = () => {}; } was.sound = ctx.sound; ctx.sound = () => null;
    try {
      const olds = [...people, enemy, mate, ...crowd.values()].filter(Boolean); for (const p of olds) { heal.stop(p); heldBack.stop(p); p.hit = p.reel = null; p.once = p.greet = ''; p.grown = null; p.fury = 0; p.e.grow = 1; if (p.model) p.model.scale.setScalar(1); p.gone = true; shades.put(p); skill.put(p); volt.put(p); angel.put(p); basic.put(p); if (p !== people[0] && !crowd.has(p.k)) p.gone = false; } for (const p of crowd.values()) away(p); crowd.clear(); listed = []; hauls.clear(); if (people[0]) people[0].stale = true;
      for (let i = 0; i < 320; i++) {
        blows.length = 0; for (const f of [power, sun, crows, trail, taurion, swords, fury]) f.update([], 0.1); stepCats([], 0.1); basic.step(0.1); angel.step(0.1); shades.step(0.1, camera.position); volt.step(0.1); skill.step(0.1); heal.update(0.1); heldBack.update(0.1);
        if (i % 10 === 9 && !Object.values(leftovers()).some((n) => n > 0)) break;
      }
    } catch (err) { console.error(err); } finally { Object.assign(ctx, was); }
  }
  async function enter(where) {
    const to = where === 'lobby'; isOpen = false; if (!to) hurry = true; if (NEAR === 5) { const old = to ? meadow : lobby && lobby.group; if (old && old.visible) { old.visible = false; slim.letGo(old); } } for (const p of [...people, enemy]) if (p) shades.put(p); await (to ? openLobby() : Promise.all([openField(), titans ? Promise.race([everybody(), new Promise((ok) => setTimeout(ok, 25000))]) : null])); if (slim) { const g = to ? lobby && lobby.group : meadow; if (g) { slim.shapes(g, (o) => { for (let q = o; q; q = q.parent) if (q.name === 'core') return true; return false; }); await slim.handOver(g, renderer); } if (!to) await slim.again(/draft-titans/, renderer); tidyAt = performance.now(); } if (been) leave(); been = true; renderer.debug.checkShaderErrors = /[?&]shaders\b/.test(location.search);      /* (asking after each one made the game stand still until the graphics card had answered; ?shaders asks again) */ inLobby = to; meadow.visible = !to; scene.background.set(to ? 0x14121a : 0xdfe6ea); if (lobby) lobby.group.visible = to;
    W.heightAt = to ? lobby.height : grass ? grass.height : () => 0; W.fence = to ? null : fence; W.out = to ? null : (x, y, pad = 0) => edge(x, y) > -pad; shMat.visible = to || !grass; grid.visible = !!opt.grid && !to;
    for (const p of [mate, enemy]) if (p && p.root.parent) p.root.removeFromParent();
    isOpen = true;      /* (nobody hunts behind the loading screen) */
  }
  // (release 106) the far mountains and the sky, still pictures; if they can't load, the plain background stays
  // (release 114) the super power's light; the game goes on without it if its pictures can't load
  // (release 121) hits: how hard each attack is, and the ones on their way
  // how tall somebody stands just now, and how much wider than anybody else they are to hit: Taurion is a big man, and bigger still grown
  const tall = (q) => q.size * (q.e.grow || 1), fat = (q) => q.wide || (q.c && q.c.id === 'taurion' ? 0.34 * (q.e.grow || 1) - 0.24 : 0), big = (p) => (p && p.e.grow > 1.4 ? 1 : 0);
  let creeps = null;      // (14 Dec 2026) each side's own little army: static/draft-creeps.js
  let titans = null;      // (the owner, 13 Dec 2026) the three monsters of the jungle: static/draft-titans.js
  const blows = [], harm = (p, mv) => dealt(p.c.id, mv, big(p)) * (p.fury > 0 && /^attack_throw/.test(mv) ? FURY.more : 1);      // (release 126) by whose it is
  // (release 122) big rocks, trees and walls stop what flies at them: how much of the way from a to b is clear (1: all of it)
  const clearTo = (a, b) => { const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, n = Math.max(1, Math.ceil(Math.hypot(dx, dy, dz) / 0.08)); for (let i = 3; i < n - 2; i++) { const k = i / n; if (W.heightAt(a.x + dx * k, a.z + dz * k) > a.y + dy * k) return k; } return 1; };
  const waist = (p) => ({ x: p.e.x, y: (p.e.other ? p.e.z || 0 : p.e.up || 0) + tall(p) * 0.6, z: p.e.y }), sees = (a, q) => q.fort || clearTo(a, waist(q)) >= 1;      // (a tower stands out in the open and is itself what is in the way)
  // (the owner, 14 Dec 2026: "character's any attack shouldnt target another character in the same team") the one rule of who may be struck: every attack, the player's own and everybody else's as this game
  // shows them, looks for people here and nowhere else, and nobody ever finds their own side. What heals looks in `friends`
  const owner = (p) => (p && p.ally ? p.ally.by : p), same = (a, b) => { a = owner(a); b = owner(b); if (!a || !b || a.titan || b.titan) return false; if (a === b) return true; const m = sideOf(a), n = sideOf(b); return (m === 'mate' && n === 'mate') || (m === 'foe' && n === 'foe' && !!ctx.sides && ctx.sides()); };      // (a shadow is of the side of whoever called it; where everybody is against everybody, two others are no team)
  const hits = (p) => p && p.done && p.root.parent && !p.e.dead, anybody = () => [people[0], enemy, ...crowd.values(), ...(shades ? shades.all().filter((s) => !s.over).map((s) => s.p) : []), ...(titans ? titans.parts() : []), ...(creeps ? creeps.parts() : [])];
  const foesOf = (by) => (by === enemy ? [people[0], ...(people[0] && shades ? shades.list(people[0]).map((s) => s.p) : [])] : [...anybody(), ...(sideOf(by) === 'mate' ? posts() : [])]).filter((q) => hits(q) && q !== by && !same(by, q)), foes = () => foesOf(people[0]);
  // (13 Dec 2026) what of the enemy's base this player can strike: a tower, or the whole body of the fountain. It is there where they look at it (static/draft-war.js says where)
  const FORT = [0, 1, 2, 3, 4].map((i) => { const c = { id: 'fort', size: 1.6, name: '' }, root = new THREE.Group(); return { k: `b${i}`, c, e: { c, x: 0, y: 0, z: 0, face: 0, move: 'stand', t: 0, cyc: 0, floor: 0, other: true }, size: 1.6, wide: 0.7, root, done: true, fort: true, i }; }); let fortAt = -1, fortNow = [];
  function posts() { const w = ctx.war && !inLobby ? ctx.war() : null; if (!w) return []; const t = performance.now(); if (t - fortAt < 8) return fortNow; fortAt = t; fortNow = w.targets(rig.yaw).map((o) => { const q = FORT[o.part]; q.e.x = o.x; q.e.y = o.y; q.e.z = o.z; q.root.position.set(o.x, o.z, o.y); if (!q.root.parent) scene.add(q.root); return q; }); return fortNow; }     // (a titan is all its parts: draft-titans.js `skin`)
  let shades = null;      // (12 Dec 2026) the others' shadows can be hit as they can
  const burst = (x, y, by, cx, cy, r) => { if (ctx.sound()) ctx.sound().at('power_burst', x, y); if (by === enemy && people[0] && Math.hypot(P.x - cx, P.y - cy) < r + 0.25 + fat(people[0]) && sees({ x: cx, y: W.heightAt(cx, cy) + 0.75, z: cy }, people[0])) ctx.onMine(harm(by, 'attack_power')); const had = new Set(); if (by === people[0]) for (const p of foes()) if (!had.has(p.k) && Math.hypot(p.e.x - cx, p.e.y - cy) < r + 0.25 + fat(p) && sees({ x: cx, y: W.heightAt(cx, cy) + 0.75, z: cy }, p)) { had.add(p.k); const s = slowing(by.c.id), far = pushing(by.c.id); let away = null; if (far) { const bx = cx - by.e.x, by2 = cy - by.e.y, bl = Math.hypot(bx, by2) || 1, vx = p.e.x - cx + bx / bl, vy = p.e.y - cy + by2 / bl, l = Math.hypot(vx, vy) || 1; away = [(vx / l) * far, (vy / l) * far]; } ctx.onHit(p.k, harm(by, 'attack_power'), s, away, 2); if (s && !crowd.has(p.k)) heldBack.start(p.whole || p, s); } };      // (release 126) slowed
  // a blade hurts whoever it, or the sweep it leaves in the air, really touches, on any side
  const low = (q) => (q.e.other ? q.e.z || 0 : q.e.up || 0), inside = (q, at, r) => at.y > low(q) - 0.1 && at.y < low(q) + tall(q) + 0.1 && Math.hypot(at.x - q.e.x, at.z - q.e.y) < 0.24 + r + fat(q);
  const A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3();
  function touch(p, pts, done, mv) {
    if (p !== people[0] && p !== enemy) return;
    const more = p !== enemy && CUTS[mv] ? farther(p.c.id, 'basic') : 0, off = (q) => Math.hypot(q.e.x - p.e.x, q.e.y - p.e.y) - fat(q);      // (the owner, 13 Dec 2026: the admins set how far each attack goes)
    for (const q of p === enemy ? people : foes()) if (!done.has(q.k) && sees(waist(p), q) && !(more < 0 && off(q) > reachOf(p.c.id, 'basic'))) look: for (let i = 0; i < pts.length; i++) for (let k = 0; k < 4; k++) {
      const m = pts[i], n = pts[Math.min(i + 1, pts.length - 1)]; A.lerpVectors(m[1], n[1], k / 4); B.lerpVectors(m[0], n[0], k / 4);
      for (let u = -0.35; u <= 1.01; u += 0.15) if (inside(q, C.lerpVectors(A, B, u), 0.06)) { done.add(q.k); if (CUTS[mv]) { if (/^attack_(heavy|poise|omni)$/.test(mv)) return; p.stop = cutBy(p, mv).stop; struck(p, q, mv, C, B.clone().sub(A)); } if (p === enemy) ctx.onMine(harm(p, mv)); else ctx.onHit(q.k, harm(p, mv), 0, CUTS[mv] ? thrown(p, q, cutBy(p, mv).push) : null, kindOf(mv)); break look; }
    }
    if (more > 0 && !/^attack_(heavy|poise|omni)$/.test(mv)) for (const q of foes()) if (!done.has(q.k) && off(q) <= reachOf(p.c.id, 'basic') && Math.abs(low(q) - low(p)) < 1.3 && swept(p, q, pts) && sees(waist(p), q)) fell(p, q, mv, done);
  }
  // whoever stands in the way the blade went round, further out than the blade itself
  const swept = (p, q, pts) => { const way = (v) => Math.atan2(v.z - p.e.y, v.x - p.e.x), turn = (a) => Math.atan2(Math.sin(a), Math.cos(a)), a = way(pts[0][0]), b = turn(way(pts[1][0]) - a), dx = q.e.x - p.e.x, dy = q.e.y - p.e.y, c = turn(Math.atan2(dy, dx) - a), near = Math.atan2(0.3 + fat(q), Math.hypot(dx, dy) || 1e-6); return b >= 0 ? c > -near && c < b + near : c < near && c > b - near; };
  // (release 154) where the samurai's blade meets somebody: seen, heard, and they are knocked back
  const thrown = (p, q, far) => { const x = q.e.x - p.e.x, y = q.e.y - p.e.y, l = Math.hypot(x, y) || 1; return [(x / l) * far, (y / l) * far]; }, BIG = /^attack_(cut5|leap|heavy|dash3)/;
  function struck(p, q, mv, at, along) {
    const big = BIG.test(mv) ? 1 : mv === 'attack_cut4' ? 0.5 : 0.15; along.transformDirection(camera.matrixWorldInverse); if (p.c.id === 'taurion') { const x = p.e.x - q.e.x, z = p.e.y - q.e.y, l = (Math.hypot(x, z) || 1) / 0.22; taurion.hit({ x: q.e.x + x / l, y: low(q) + q.size * (mv === 'attack_cut2' || mv === 'attack_cut4' ? 0.82 : 0.62) - sunk(q.e.x, q.e.y), z: q.e.y + z / l }, big); } else swords.strike(at.x, Math.max(low(q) + 0.3, Math.min(low(q) + q.size * 0.85, at.y)), at.z, Math.atan2(along.y, along.x) + Math.PI / 2, big); if (ctx.sound()) ctx.sound().at(big > 0.4 ? 'bite_heavy' : 'bite', q.e.x, q.e.y); const x = q.e.x - p.e.x, z = q.e.y - p.e.y, l = Math.hypot(x, z) || 1; q.reel = { t: 0, x: x / l, z: z / l, k: (0.2 + 0.2 * big) * (q.c.id === 'taurion' ? 0.3 : 1) };
  }
  // the heavy attack: whoever stands in its way
  function passed(p, a, b) { const m = farther(p.c.id, 'basic'); if (m) { const x = b.x - a.x, z = b.z - a.z, l = Math.hypot(x, z) || 1, k = Math.max(0.3, l + m) / l; b = { x: a.x + x * k, y: b.y, z: a.z + z * k }; } const dx = b.x - a.x, dz = b.z - a.z, l2 = dx * dx + dz * dz || 1; p.cutDown = (p === people[0] ? foes() : []).filter((q) => { const k = Math.max(0, Math.min(1, ((q.e.x - a.x) * dx + (q.e.y - a.z) * dz) / l2)); return Math.hypot(q.e.x - a.x - dx * k, q.e.y - a.z - dz * k) < 0.95 * (p.e.grow || 1) + fat(q) && Math.abs(low(q) - low(p)) < 1.3 && sees({ x: a.x + dx * k, y: a.y + 0.2, z: a.z + dz * k }, q); }); }
  function opened(p, a, b) { const l = p.cutDown || []; p.cutDown = null; if (l.length) p.stop = cutBy(p, 'attack_heavy').stop; const n = new THREE.Vector3(b.x - a.x, 0, b.z - a.z).normalize(); for (const q of l) if (q.done && q.root.parent) { struck(p, q, 'attack_heavy', new THREE.Vector3(q.e.x, low(q) + q.size * 0.55, q.e.y), new THREE.Vector3(0.5, 1, 0)); const s = (q.e.x - a.x) * -n.z + (q.e.y - a.z) * n.x < 0 ? -1 : 1; ctx.onHit(q.k, harm(p, 'attack_heavy'), 0, ahead(q, p, n) ? thrown(p, q, cutBy(p, 'attack_heavy').push) : [-n.z * s * 1.6, n.x * s * 1.6]); } }
  // (release 178) the samurai's second skill: each of its six cuts has whoever stands in the way of that dash, or just past its end, once; `n`: which
  function crossed(p, a, b, n) {
    const dx = b.x - a.x, dz = b.z - a.z, l2 = dx * dx + dz * dz || 1, last = n === 5; for (const q of p === people[0] ? foes() : []) { const k = Math.max(0, Math.min(1, ((q.e.x - a.x) * dx + (q.e.y - a.z) * dz) / l2)); if (Math.hypot(q.e.x - a.x - dx * k, q.e.y - a.z - dz * k) > OMNI.wide + fat(q) || Math.abs(low(q) - low(p)) > 1.3 || !sees({ x: a.x + dx * k, y: a.y + 0.2, z: a.z + dz * k }, q)) continue;
      struck(p, q, last ? 'attack_cut5' : 'attack_cut1', new THREE.Vector3(q.e.x, low(q) + q.size * 0.55, q.e.y), new THREE.Vector3(n % 2 ? -0.6 : 0.6, 1, 0)); ctx.onHit(q.k, dealt('russguy', 'attack_omni'), 0, last ? thrown(p, q, 1.6) : null, 1); }
  }
  // he grows, and shrinks again (each client does this for every Taurion it sees, off his move, so the others see it too)
  function growing(p, dt) {
    const h = p.hit, e = p.e, here = !(stage && stage.p === p); if (here && h && h.mv === 'attack_grow' && p.grewBy !== h) { p.grewBy = h; p.grown = { t: 0, from: e.grow || 1 }; }
    const g = p.grown; if (!g) { if (e.grow && e.grow !== 1) { e.grow = 1; p.model.scale.setScalar(1); } return; }
    const was = g.t; g.t += dt; if (g.end == null && (g.t > GROW.at + GROW.long || (p === people[0] && P.down) || inLobby)) { g.end = g.t; taurion.swell(p, false); }
    if (was < GROW.at && g.t >= GROW.at) { taurion.swell(p, true); if (ctx.sound()) ctx.sound().at('power_burst', e.x, e.y); }
    const soft = (x) => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); }, u = Math.max(0, g.t - GROW.at) / GROW.up, up = u <= 0 ? 0 : u >= 1 ? 1 : 1 + 2.2 * (u - 1) ** 3 + 1.2 * (u - 1) ** 2;      // (a little past, and back)
    let k = g.from + (GROW.size - g.from) * up; if (g.end != null) { const d = (g.t - g.end) / GROW.down; k = GROW.size + (1 - GROW.size) * soft(d); if (d >= 1) { k = 1; p.grown = null; } }
    e.grow = k; p.model.scale.setScalar(k); if (p.shade) p.shade.scale.set(p.c.size * 0.45 * k, 1, p.c.size * 0.3 * k);
  }
  const ahead = (q, p, n) => (q.e.x - p.e.x) * n.x + (q.e.y - p.e.y) * n.z > 0;
  // hit, they are knocked off their balance for a moment, and come back to it
  function reels(dt) { for (const q of new Set([...people, ...anybody(), mate].filter(hits))) if (q.reel) { const r = q.reel; r.t += dt; const k = r.k * Math.sin(Math.min(1, r.t / 0.07) * 1.571) * Math.exp(-Math.max(0, r.t - 0.07) * 6.5); q.root.rotation.set(k * r.z, 0, -k * r.x); if (r.t > 0.8) { q.root.rotation.set(0, 0, 0); q.reel = null; } } }
  // out of a jump: whoever stands where he comes down, if the blade has not already
  function landed(p, x, z, mv) { p.stop = cutBy(p, mv).stop; if (ctx.sound()) ctx.sound().at('slam', x, z); if (p !== people[0]) return; const done = doneBy(p); for (const q of foes()) if (!done.has(q.k) && Math.hypot(q.e.x - x, q.e.y - z) < Math.max(0.5, 1.45 * (p.e.grow || 1) + farther(p.c.id, 'basic')) + fat(q) && Math.abs(low(q) - low(p)) < 1.2) fell(p, q, mv, done); }
  const doneBy = (p) => (p.swing && p.swing.h === p.hit ? p.swing.done : p.hit ? p.hit.done || (p.hit.done = new Set()) : new Set()), fell = (p, q, mv, done) => { done.add(q.k); struck(p, q, mv, new THREE.Vector3(q.e.x, low(q) + q.size * 0.5, q.e.y), new THREE.Vector3(0, 1, 0)); ctx.onHit(q.k, harm(p, mv), 0, thrown(p, q, cutBy(p, mv).push), kindOf(mv)); };
  // held, out of a jump: whoever the split in the ground runs under (s: one split, whom it has had)
  function split(p, x, z, s) { if (p !== people[0]) return; s.had = s.had || new Set(doneBy(p)); for (const q of foes()) if (!s.had.has(q.k) && Math.hypot(q.e.x - x, q.e.y - z) < 0.62 * (p.e.grow || 1) + fat(q) && Math.abs(low(q) - W.heightAt(x, z)) < 0.9) fell(p, q, 'attack_leap2', s.had); }
  // the super power's first sword holds whoever it reaches for a second; the others are heard going through
  function pinned(p, x, z) { if (ctx.sound()) ctx.sound().at('bite_heavy', x, z); const at = (q) => q && Math.hypot(q.e.x - x, q.e.y - z) < 0.95 + fat(q) && sees({ x, y: W.heightAt(x, z) + 0.75, z }, q); if (p !== people[0]) { if (people[0] && !same(p, people[0]) && p.e.ct && ctOf(p.e.ct) === people[0] && at(people[0])) ctx.onStun('me');      // (only whom he aimed at: his own game says)
    } else if (enemy && at(enemy)) ctx.onStun('enemy'); }
  // (release 125) Russ Guy1's own sword is part of him: from its guard to its tip, as his hand carries it, while it is really swinging (release 166: and Taurion's axe)
  function ownBlade(p, h, dt) {
    if (!h || !CUTS[h.mv] || !p.body) { p.swing = null; return; }
    if (!p.blade) {
      let sw = null; p.body.traverse((o) => { if (o.isSkinnedMesh && /Russ[ _]sword|Taurion[ _]axe/.test(o.name)) sw = o; }); const i = sw ? sw.skeleton.bones.findIndex((b) => b.name === 'sword') : -1; if (i < 0) return;
      const at = sw.geometry.attributes.position, tip = new THREE.Vector3(), v = new THREE.Vector3(); let far = -1;
      for (let k = 0; k < at.count; k++) { v.fromBufferAttribute(at, k).applyMatrix4(sw.bindMatrix).applyMatrix4(sw.skeleton.boneInverses[i]); if (v.lengthSq() > far) { far = v.lengthSq(); tip.copy(v); } }
      // (release 180) Taurion also strikes with the butt of his axe: the point of it furthest from the head
      const butt = new THREE.Vector3(); far = -1; for (let k = 0; k < at.count; k++) { v.fromBufferAttribute(at, k).applyMatrix4(sw.bindMatrix).applyMatrix4(sw.skeleton.boneInverses[i]); if (v.distanceToSquared(tip) > far) { far = v.distanceToSquared(tip); butt.copy(v); } }
      p.blade = { hand: sw.skeleton.bones[i], tip, base: tip.clone().multiplyScalar(0.25), butt, neck: butt.clone().lerp(tip, 0.5) };
    }
    const b = p.blade; b.hand.updateWorldMatrix(true, false);
    const queue = false, now = [(queue ? b.butt : b.tip).clone().applyMatrix4(b.hand.matrixWorld), (queue ? b.neck : b.base).clone().applyMatrix4(b.hand.matrixWorld)];
    if (!p.swing || p.swing.h !== h) p.swing = { h, was: now, done: new Set() };
    const w = p.swing; if (h.t > (cutBy(p, h.mv).from || 0.05) && dt > 0 && now[0].distanceTo(w.was[0]) > p.size * 4 * dt) touch(p, [w.was, now], w.done, h.mv);
    w.was = now;
  }
  function stepBlows(dt) {
    const p = people[0], h = p && p.hit; if (p) ownBlade(p, h, dt);
    { const m = enemy && enemy.hit; if (m && m.mv === 'attack_palm' && m.t > 0.28 && m.t < 0.6 && !m.did && p) for (const n of ['hand_L', 'hand_R']) { const b = enemy.body.getObjectByName(n); if (b && !m.did && inside(p, b.getWorldPosition(pv), 0.22)) { m.did = true; ctx.onMine(harm(enemy, 'attack_palm')); } } }
    if (h && h.mv === 'attack_palm' && h.t > 0.28 && h.t < 0.6) { h.done = h.done || new Set(); for (const n of ['hand_L', 'hand_R']) { const b = p.body.getObjectByName(n); if (b) { b.getWorldPosition(pv); for (const q of foes()) if (!h.done.has(q.k) && inside(q, pv, 0.16) && sees(waist(p), q)) { h.done.add(q.k); ctx.onHit(q.k, harm(p, 'attack_palm')); } } } }
    for (let i = blows.length - 1; i >= 0; i--) if ((blows[i].t -= dt) <= 0) { const b = blows[i]; blows.splice(i, 1); if (b.by === enemy) { if (p && b.at.distanceTo(A.copy(waist(p))) < 0.5) ctx.onMine(b.d); } else for (const q of b.who ? [b.who, ...foes()] : foes()) if (q.done && q.root.parent && (inside(q, b.at, q === b.who ? 0.26 : 0.14) || (q.titan && q === b.who && Math.hypot(q.e.x - b.at.x, q.e.y - b.at.z) < 1 && Math.abs(q.e.z + q.size / 2 - b.at.y) < 1))) {      /* (a titan's hand or foot has moved on a little since it was thrown) */ ctx.onHit(q.k, b.d, 0, null, kindOf(b.mv || '')); break; } }
  }
  // (release 124, the owner: once an attack is released its aim stays where it was, wherever the character goes) the place is fixed as
  // the attack begins; `foot` is the ground there
  const mark = new THREE.Vector3(), aim = (p) => p.aim || (p.aim = aimNow(p));
  function aimNow(p) {
    if (p === people[0] && p.shot && p.hit && p.hit.mv === 'attack_power') return Object.assign(p.shot.at.clone(), { foot: { ...p.shot.foot }, who: p.shot.who });
    if (p === people[0] && p.kept) return Object.assign(p.kept.at.clone(), { foot: { ...p.kept.foot } });
    if (p === people[0]) return Object.assign(mark.clone(), { foot: mark.foot ? { ...mark.foot } : null, who: mark.who });
    if (p === enemy && people[0]) return Object.assign(new THREE.Vector3().copy(waist(people[0])), { foot: { x: P.x, z: P.y } });
    // (14 Dec 2026) an AI player's super: where the server says it comes down (src/draft_bot.rs)
    if (p.e.spot && p !== people[0] && p.c.id !== 'emissary' && (!p.hit || p.hit.mv === 'attack_power')) { const { x, y } = p.e.spot; return Object.assign(new THREE.Vector3(x, W.heightAt(x, y), y), { foot: { x, z: y } }); }
    // (release 134) another player's samurai: at whoever stands where he looked as he began
    if (p.e.from && (p.c.id === 'russguy' || p.c.id === 'taurion' || (p.hit && p.hit.mv !== 'attack_power'))) { const o = p.e.from, c = Math.cos(o.f), s = Math.sin(o.f); let who = null, far = Math.max(REACH, REACH + farther(p.c.id, farPart(p.hit ? p.hit.mv : ''))); for (const q of foesOf(p)) { const dx = q.e.x - o.x, dy = q.e.y - o.y, d = dx * c + dy * s; if (d > 0.4 && d < far && Math.abs(dy * c - dx * s) < 0.6 + d * 0.03) { who = q; far = d; } } if (who) return Object.assign(new THREE.Vector3().copy(waist(who)), { foot: { x: who.e.x, z: who.e.y }, who }); }
    const part = farPart(p.hit ? p.hit.mv : ''), on = farther(p.c.id, part) < 0 ? Math.min(13, Math.max(2, reachOf(p.c.id, part))) : 13, x = p.e.x + Math.cos(p.e.face) * on, z = p.e.y + Math.sin(p.e.face) * on; return Object.assign(new THREE.Vector3(x, W.heightAt(x, z), z), { foot: null });
  }
  // (release 137) the basic attacks. Whoever stands near a place: what is thrown sticks in them
  const near = (at, by) => { let who = null, far = 0.5; for (const q of foesOf(by)) if (at.y < low(q) + tall(q) + 0.2 && (!q.titan || at.y > low(q) - 0.2)) { const d = Math.hypot(q.e.x - at.x, q.e.y - at.z) - fat(q); if (d < far) { far = d; who = q; } } return who; };
  const inRound = (q, p, more = 0, far = ROUND) => Math.hypot(q.e.x - p.e.x, q.e.y - p.e.y) < far + 0.1 + more + fat(q) && Math.abs(low(q) - low(p)) < 1.6;
  // the Reaper's bag goes right round her: whoever is in its range is hit, for sure, on any side
  // (release 159, the owner) each swing of her scythe that hits gives her 2 health back
  function swung(p, far = reachOf(p.c.id, 'basic') - 0.2, mv = 'attack_swing1') { let hits = 0; const one = new Set(); for (const q of foesOf(p)) if (!one.has(q.k || q) && (inRound(q, p, 0, far) || (q === p.lock && inRound(q, p, 0.5, far)))) { one.add(q.k || q); basic.struck(q.root); hits++; if (p === people[0]) ctx.onHit(q.k, harm(p, mv), 0, null, kindOf(mv)); } if (hits && p === people[0] && /^attack_reap/.test(mv) && ctx.onSteal) ctx.onSteal(STEAL.n); }
  const STEAL = { get n() { return tune('c.reaper.steal', 2); } };
  const basic = createBasic({ onPop: (q) => { if (q && q !== people[0] && !q.reel && q.model) { const x = q.e.x - P.x, z = q.e.y - P.y, l = Math.hypot(x, z) || 1; q.reel = { t: 0, x: x / l, z: z / l, k: 0.09 }; } }, THREE, scene, aim, clearTo, near, bag: (p) => reaper.bag(p), round: (p) => reachOf(p.c.id, 'basic') - 0.2, onSwing: swung, onShot: (p, wait, part, at, who) => { if ((p === enemy || p === people[0]) && p.hit) blows.push({ t: wait, by: p, at: at || aim(p).clone(), who, d: harm(p, p.hit.mv) * part }); },
    // whom she throws at: whoever the mark is on, or somebody right in front of her, nearer than the mark can show
    whom: (p) => { if (p !== people[0]) return aim(p).who || null; if (aim(p).who) return aim(p).who; const x0 = -Math.sin(rig.yaw), z0 = -Math.cos(rig.yaw); let who = null, c = 0.6; for (const q of foes()) { const x = q.e.x - P.x, y = q.e.y - P.y, on = x * x0 + y * z0, off = Math.abs(x * z0 - y * x0) - fat(q); if (on > 0.1 && on < 3.4 && off < c && sees(waist(p), q)) { c = off; who = q; } } return who; }, model: (u) => model(u), land: (x, y) => W.heightAt(x, y), drop: (x, y) => sunk(x, y), warm: (list) => { for (const o of list) renderer.compile(o, camera, scene); } });
  // (release 141) the second skills. Where somebody's laser goes, at this moment
  const look = (p) => { if (p === people[0]) return mark; const o = p.e.from; p.e.from = { x: p.e.x, y: p.e.y, f: p.e.face }; const a = aimNow(p); p.e.from = o; if (!a.foot) a.y += 0.7; return a; };
  // it hurts whoever any part of it touches (releases 143 and 145, the owner's): right on the mark, 30 at once, and then 6 every second; going by, crossed, or
  // while it is moved about, the 6 every second
  function burn(p, a0, b, dt) {
    if (p !== people[0]) return; const l = Math.max(0.01, a0.distanceTo(b)), a = A.copy(a0).addScaledVector(B.copy(b).sub(a0), -0.45 / l), d = B.copy(b).sub(a0).divideScalar(l), much = harm(p, 'attack_laser');
    let r = p.ray; if (!r || r.hit !== p.hit) r = p.ray = { hit: p.hit, t: 0, still: 1, d: d.clone(), shot: new Set(), next: new Map() };
    r.still = d.angleTo(r.d) > 0.2 * dt + 0.0004 ? 0 : r.still + dt; r.d.copy(d); r.t += dt; const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, n = Math.ceil(Math.hypot(dx, dy, dz) / 0.15);
    const met = new Set(); for (const q of foes()) {
      const wait = Math.max(0, (r.next.get(q.k) || 0) - (met.has(q.k) ? 0 : dt)); met.add(q.k);      /* (a titan is many parts, and burns once) */ r.next.set(q.k, wait); const dead = mark.who === q && !r.shot.has(q.k) && (r.t < 0.12 || r.still > 0.25); if (wait > 0 && !dead) continue;
      let hit = false; for (let i = 0; i <= n && !hit; i++) hit = inside(q, C.set(a.x + (dx * i) / n, a.y + (dy * i) / n, a.z + (dz * i) / n), 0.16); if (!hit) continue;
      if (dead) r.shot.add(q.k); r.next.set(q.k, 1); ctx.onHit(q.k, dead ? much : much / 5, 0, null, 1);
    }
  }
  // (release 148) Sora's second skill: whom she claws, come down by them (release 169, the owner: twice as far; three claws, 10 each, a fifth more on whoever her cat holds)
  const clawable = (p, q, far) => q && q !== p && q.done && q.root.parent && Math.hypot(q.e.x - p.e.x, q.e.y - p.e.y) < far && Math.abs(low(q) - low(p)) < 1.2, prey = (p) => { const l = foesOf(p); if (p === people[0]) { const t = p.prey && p.prey.titan && (p.prey.whole || p.prey); if (t) return l.filter((q) => (q.whole || q) === t && clawable(p, q, 2.2)).sort((a, b) => Math.hypot(a.e.x - p.e.x, a.e.y - p.e.y) - Math.hypot(b.e.x - p.e.x, b.e.y - p.e.y))[0] || null; return l.includes(p.prey) && clawable(p, p.prey, 2) ? p.prey : null; } return p.prey && l.includes(p.prey) && clawable(p, p.prey, 2) ? p.prey : l.filter((q) => clawable(p, q, 1.7)).sort((a, b) => Math.hypot(a.e.x - p.e.x, a.e.y - p.e.y) - Math.hypot(b.e.x - p.e.x, b.e.y - p.e.y))[0] || null; };
  function scratched(p) { const q = prey(p); if (q && p === people[0]) { const c = cats.of(p); ctx.onHit(q.k, dealt('felis', 'attack_scratch') * (c && (c.who === q || c.who === q.whole) && c.in >= 0 && c.out < 0 ? FURY.more : 1), 0, null, 1); } return q; }
  // where she would come down now: nothing if it is out of reach
  function landing() { const f = mark.foot; return mark.out || !f || Math.hypot(f.x - P.x, f.z - P.y) > reachOf('felis', 'second') + 0.2 ? null : f; }
  const skill = createSkill({ THREE, scene, camera, basic, look, model: (u) => model(u), land: (x, y) => W.heightAt(x, y), drop: (x, y) => sunk(x, y), puff: (p) => crows.puff(p.e.x, feet(p), p.e.y, p.size), onBurn: burn, far: (p) => Math.max(1, reachOf(p.c.id, 'second') - 1), round: (p) => reachOf(p.c.id, 'second') - 0.2, onReap: (p) => swung(p, reachOf(p.c.id, 'second') - 0.2, 'attack_reap1'), onScratch: scratched, warm: (list) => { for (const o of list) renderer.compile(o, camera, scene); } });
  // (release 168) whoever stands in the way of her super power, or crosses it: where they are, and their middle
  const inWay = (by, x, y, z, r) => { let who = null, far = 1e9; for (const q of foesOf(by)) { const d = Math.hypot(q.e.x - x, q.e.y - z); if (d < r + 0.2 + fat(q) && d < far && y + r > low(q) && y - r < low(q) + tall(q)) { far = d; who = q; } } return who ? { x: who.e.x, y: low(who) + tall(who) * 0.6, z: who.e.y } : null; };
  const power = createPower({ inWay, muzzle: (p, o) => basic.muzzle(p, o), THREE, scene, camera, maxAniso, aim, land: (x, y) => W.heightAt(x, y), drop: (x, y) => sunk(x, y), onBurst: (...b) => burst(...b) }); power.ready.catch((err) => console.error(err));
  const reaper = createReaper({ THREE }), felis = createFelis({ THREE }), yuna = createYuna({ THREE }), robes = createEmissary({ THREE }), ROBED = /^(emissary|shade_)/, kaede = createKaede({ THREE }), kairi = createKairi({ THREE });
  const crows = createCrows({ THREE, scene, camera, maxAniso, aim, mouth: (p, to) => reaper.mouth(p, to), land: (x, y) => W.heightAt(x, y), drop: (x, y) => sunk(x, y), onBurst: (...b) => burst(...b), onWarp: (...b) => warp(...b) });      // (release 119) the Mourning Reaper's
  const trail = createTrail({ THREE, scene, camera });
  // (release 139, the owner's) where her crows come down she comes too, a step short of whoever stands there
  const feet = (p) => (p.e.other ? p.e.z || 0 : p.e.up || 0);
  // (release 162) who is flying or hovering: higher off the ground under them than any plain jump goes (1.14 m); the camera opens its limits for it
  const ALOFT = 1.3, aloft = () => ({ me: (P.z || 0) > ALOFT, them: [...crowd.values(), mate, enemy].some((q) => q && q.done && q.root.parent && feet(q) - W.heightAt(q.e.x, q.e.y) > ALOFT) });
  function warp(by, x, y, dx, dy) {
    if (!by.model) return; crows.puff(by.e.x, feet(by), by.e.y, by.size); by.warp = { t: 0, x: by.e.x, y: by.e.y, px: by.e.x, py: by.e.y };
    if (by !== people[0]) return; const q = foes().filter((f) => Math.hypot(f.e.x - x, f.e.y - y) < 0.8)[0]; if (q) { x = q.e.x - dx * 0.8; y = q.e.y - dy * 0.8; } ctx.onWarp(x, y, dx, dy);
  }
  function warping(p, dt) {
    const w = p.warp, e = p.e, step = Math.hypot(e.x - w.px, e.y - w.py); w.t += dt; w.px = e.x; w.py = e.y;
    if (p === people[0] ? P.warp : w.t < 0.7 && !(w.t > 0.15 && step < 0.05 && Math.hypot(e.x - w.x, e.y - w.y) > 0.4)) { p.model.visible = false; return; }
    p.model.visible = true; p.warp = null; const s = reaper.state(p); if (s) s.fresh = true; crows.puff(e.x, feet(p), e.y, p.size);
  }
  const swords = createSwords({ dash: (p) => reachOf(p.c.id, 'second'), THREE, scene, camera, maxAniso, aim, clearTo, model: (url) => model(url), land: (x, y) => W.heightAt(x, y), drop: (x, y) => sunk(x, y), onBurst: (...b) => burst(...b), onPass: passed, onCut: opened, onCross: crossed, onSlam: landed, onRift: split, onPin: pinned, onThrough: (p, at) => { if (ctx.sound()) ctx.sound().at('steel', at.x, at.z, 0.5); }, warm: (list, pics) => { for (const o of list) renderer.compile(o, camera, scene); for (const x of pics) if (x) renderer.initTexture(x); } });      // (release 134) the samurai's
  // (release 166) Taurion's sun, born in his left hand; his jump attacks landing
  const taurion = createTaurion({ THREE, scene, camera, land: (x, y) => W.heightAt(x, y), drop: (x, y) => sunk(x, y), warm: (list) => { for (const o of list) renderer.compile(o, camera, scene); } });      // (release 180)
  const sun = createSun({ fx: taurion, THREE, scene, camera, aim, land: (x, y) => W.heightAt(x, y), drop: (x, y) => sunk(x, y), onBurst: (...b) => burst(...b), onSlam: landed, onPass: passed, onCut: opened, hand: (p, to) => { const b = p.body && p.body.getObjectByName('hand_L'); if (!b) return false; b.getWorldPosition(to); return true; }, warm: (list) => { for (const o of list) renderer.compile(o, camera, scene); } });
  const heal = createHeal({ THREE, scene, drop: (x, y) => sunk(x, y) });      // (release 123)
  const warn = createWarn({ THREE, scene, me: () => people[0], foe: (p) => !same(people[0], p), aim: (p) => aim(p), at: (p) => (p.c.id === 'felis' ? (p.e.ct ? ctOf(p.e.ct) : null) : p.e.to && !p.e.to.heal ? ctOf(p.e.to.n) : null), high: (x, y) => W.heightAt(x, y) });      // (18 Dec 2026)
  const auras = createAuras({ THREE, scene, waist: (p) => waist(p) });      // (14 Dec 2026) the battle spells, on everybody
  const heldBack = createHeal({ THREE, scene, drop: (x, y) => sunk(x, y), dark: true });
  // (release 135) Felis's power: whom her cat goes to, and which cat; held from the moment she begins
  const CT = { enemy: -2, mate: -3 }, ctOf = (n) => (n === ctx.me() ? people[0] : n === -2 ? enemy : n === -3 ? mate : crowd.get(n));
  const friends = () => [mate, ...[...crowd.values()].filter((q) => sideOf(q) === 'mate')].filter(hits);
  // (the owner, 12 Dec 2026) Yuna's scissors, her string of light and her angel. Each player's game heals, slows and moves its own player, and shows the same of everybody else
  const sideOf = (p) => (!p ? '' : p.creep ? creeps.side(p) : p === people[0] || p === mate ? 'mate' : ctx.side && p.k ? ctx.side(p.k) : '');
  // her string pulls whoever it holds towards her, all the way, to a step in front of her (the owner, 13 Dec 2026: "Pull all the way rather"; static/draft-angel.js STRING). From the moment it is round them they are held still (`wait`), so
  // that every game has them in the same place as they begin to go; and how they go is worked out there once: stopped by rocks and walls, and never nearer her than a step
  const hauls = new Map(), HAUL = { wait: STRING.pull - STRING.catch, go: STRING.end - STRING.pull, near: 0.75, step: 0.34, body: 0.22 };
  function wayTo(q, by) {
    const x0 = q.e.x, y0 = q.e.y, dx = by.e.x - x0, dy = by.e.y - y0, d = Math.hypot(dx, dy) || 1e-6, ux = dx / d, uy = dy / d, far = Math.max(0, d - (q.titan ? 0.9 + 0.8 * q.B : HAUL.near)), up = q.titan ? 1.4 * q.B : HAUL.step; let at = 0, g = W.heightAt(x0, y0);
    while (at < far - 1e-9) { const s = Math.min(far, at + 0.08), x = x0 + ux * s, y = y0 + uy * s; let hit = false; for (let a = -1; a <= 1; a += 0.5) { const c = Math.cos(a), n = Math.sin(a); if (W.heightAt(x + (ux * c - uy * n) * HAUL.body, y + (uy * c + ux * n) * HAUL.body) > g + up) hit = true; } if (hit) break; g = W.heightAt(x, y); at = s; }
    return { x0, y0, x1: x0 + ux * at, y1: y0 + uy * at };
  }
  function caught(by, q, late) {
    if (q && q.whole) q = q.whole;      // (a titan by whichever part)
    if (q && q.creep) { if (by === people[0] && !same(by, q)) { const x = by.e.x - q.e.x, y = by.e.y - q.e.y, l = Math.hypot(x, y) || 1, s = Math.max(0, l - 0.9) / 0.8 / l; ctx.onHit(q.k, 0, 0, [x * s, y * s]); } return; }      // (a creep: the server moves it)
    if (q === by || same(by, q)) return; hauls.set(q, { by, t: late, way: null, back: 0, sp: 0 }); q.reel = null;
    if (q === people[0]) { if (q.hit && q.hit.mv === 'attack_laser') q.hit.t = Math.max(q.hit.t, LASER.off); ctx.onStun('me', HAUL.wait + HAUL.go + 0.05 - late); } else if (q === enemy && by === people[0]) ctx.onStun('enemy', HAUL.wait + HAUL.go + 0.05 - late); else if (q.titan && by === people[0]) titans.stun(q.k, HAUL.wait + HAUL.go + 0.05 - late);
  }
  function stepHauls(dt) {
    const soft = (x) => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };
    for (const [q, h] of hauls) {
      const e = q.e, own = q === people[0], there = own || crowd.has(q.k) ? !q.gone && (own || crowd.get(q.k) === q) : !!q.root.parent; h.t += dt; const t = h.t - HAUL.wait, k = soft(t / HAUL.go);
      if (!there || h.back >= 1 || h.by.gone) { q.root.rotation.set(0, 0, 0); hauls.delete(q); continue; }
      const dx = h.by.e.x - e.x, dy = h.by.e.y - e.y, l = Math.hypot(dx, dy) || 1;
      if (t >= 0) {
        if (!h.way) { h.way = wayTo(q, h.by); if (own) ctx.onHaul(h.way, HAUL.go, t); } const w = h.way, x = w.x0 + (w.x1 - w.x0) * k, y = w.y0 + (w.y1 - w.y0) * k, done = t > HAUL.go;
        if (own) { if (done) h.back += dt / 0.5; }
        else if (crowd.has(q.k)) {      // another player: their own game moves them; it is seen here at once, and given back to it as soon as its word of it has come
          const nx = e.x, ny = e.y, b = soft(h.back), was = h.last || [w.x0, w.y0]; if (done && t > HAUL.go + 0.25 && (Math.hypot(nx - w.x1, ny - w.y1) < 0.4 || t > HAUL.go + 1)) h.back += dt / 0.25; e.x = x + (nx - x) * b; e.y = y + (ny - y) * b; if (!done) { e.face = Math.atan2(dy, dx); run(e, Math.hypot(e.x - was[0], e.y - was[1]), dt); } h.last = [e.x, e.y];
        } else { if (h.by === people[0] && !h.fin) { h.fin = done; const m = Math.hypot(x - e.x, y - e.y); e.x = x; e.y = y; e.face = Math.atan2(dy, dx); run(e, m, dt); } if (done) h.back += dt / 0.5; }
      }
      // thrown off their balance: held back against it a moment, then after it, and a stumble as it lets go
      const a = -0.13 * Math.sin(Math.PI * Math.min(1, Math.max(0, (t + 0.12) / 0.3))) + 0.2 * soft((t - 0.12) / 0.25) * (1 - soft((t - HAUL.go * 0.8) / 0.45)) * (Math.hypot((h.way || e).x1 - (h.way || e).x0, (h.way || e).y1 - (h.way || e).y0) > 0.3 ? 1 : 0.3) || 0; q.root.rotation.set((a * dy) / l, 0, (-a * dx) / l);
    }
  }
  const run = (e, m, dt) => { if (m / Math.max(dt, 1e-3) > 0.6 && e.move !== 'jump') { e.move = 'run'; ctx.stepCycle(e, Math.min(m, 9 * dt), true, dt); } };      // (hauled a long way in under a second: their feet go no faster than a sprint)
  // whom her angel goes to, and what for: in this game as the button was let go (attack, below), in another's as their game says
  function goalOf(p) { if (p === people[0]) return p.send || null; const o = p.e.to, q = o && ctOf(o.n); return q && q.done && q.root.parent ? { q, heal: o.heal } : null; }
  // (the owner, 15 Dec 2026: attack points) her super upgraded, the angel gives back more
  const mends = (by) => (ctx.grown ? ctx.grown(2, by === people[0] ? undefined : by.k) : 1);
  const angel = createAngel({ reach: (p) => reachOf(p.c.id, 'second'), THREE, scene, camera, renderer, aim, land: (x, y) => W.heightAt(x, y), drop: (x, y) => sunk(x, y), feet, inside, me: () => people[0],
    figure: () => person({ c: ctx.chars.find((c) => c.id === 'yuna'), x: 0, y: 0, z: 0, up: 0, face: Math.PI / 2, move: 'jump', t: 0, cyc: 0, floor: 0, other: true }), move: (f, dt) => { yuna.before(f); f.mixer.update(dt); yuna.update(f, dt, camera); },
    prey: (p) => { if (p === people[0]) return p.prey && p.prey.root.parent ? p.prey : null; const q = p.e.to && !p.e.to.heal ? ctOf(p.e.to.n) : null; return q && q.done && q.root.parent && !same(p, q) ? q : null; }, goal: goalOf, warm: (list) => { for (const o of list) renderer.compile(o, camera, scene); },
    foes: foesOf,
    onTouch: (p, q, mv) => { if (q !== people[0] && !q.reel && q.model) { const x = q.e.x - p.e.x, z = q.e.y - p.e.y, l = Math.hypot(x, z) || 1; q.reel = { t: 0, x: x / l, z: z / l, k: 0.07 }; } if (ctx.sound()) ctx.sound().at('steel', q.e.x, q.e.y, 0.35); if (p === people[0]) ctx.onHit(q.k, harm(p, mv), 0, null, kindOf(mv)); },
    onCatch: caught,
    onMend: (by, q, dt) => { if (q === people[0]) { if (by === q || sideOf(by) === 'mate') ctx.onMend('me', SEND.heal * mends(by) * dt); } else if (q === mate && by === people[0]) ctx.onMend('mate', SEND.heal * mends(by) * dt); },
    onSlow: (by, q, secs) => { if (q === people[0]) { if (by !== q && sideOf(by) !== 'mate') ctx.onDrag('me', secs, SEND.left); } else if (q === enemy && by === people[0]) ctx.onDrag('enemy', secs, SEND.left); else if (q.titan && by === people[0]) titans.slow(q, secs, SEND.left); },
    onNoise: (n, x, y, vol) => { if (ctx.sound()) ctx.sound().at(n, x, y, vol); } });
  // (the owner, 12 Dec 2026) the White Emissary's fan and her four shadows (static/draft-shades.js)
  const teamOf = (p) => { const n = ctx.war && ctx.war() ? ctx.war().side() : null; return n == null ? -1 : p === people[0] || sideOf(p) === 'mate' ? n : 1 - n; };      // (which base is theirs)
  shades = createShades({ pass: (p, x, y, X, Y) => !(W.out && W.out(X, Y, 1) && !W.out(x, y, 1)) && (!ctx.war || !ctx.war() || ctx.war().pass(x, y, X, Y, teamOf(p))), open: (p, x, y) => !ctx.war || !ctx.war() || ctx.war().open(x, y, teamOf(p)), reach: (p) => (p === enemy ? Math.max(24, reachOf(p.c.id, 'basic')) : reachOf(p.c.id, 'basic') - 0.4), might: (i) => shadowOf(i), fan: () => dealt('emissary', 'attack_fan') / 5, THREE, scene, renderer, aim, land: (x, y) => W.heightAt(x, y), drop: (x, y) => sunk(x, y), feet, inside, low, sees: (a, q) => sees(waist(a), q), bounds: W, version: ctx.version || 1, stepCycle: ctx.stepCycle, person: (e) => person(e), away: (p) => away(p), draw: (p, dt) => update(p, view.yaw, view.pitch, dt),
    foes: foesOf,
    onTouch: (by, q, d, s) => { if (q !== people[0] && !q.reel && q.model) { const a = by.e, x = q.e.x - a.x, z = q.e.y - a.y, l = Math.hypot(x, z) || 1; q.reel = { t: 0, x: x / l, z: z / l, k: 0.1 }; } if (ctx.sound()) ctx.sound().at('bite', q.e.x, q.e.y, 0.5); if (by === people[0]) ctx.onHit(q.k, d, 0, null, s ? 3 + s.kind : 0); else if (by === enemy) { if (q === people[0]) ctx.onMine(d); else if (q.ally) shades.hurt(people[0], q.ally.kind, d); } },
    onNoise: (n, x, y, vol) => { if (ctx.sound()) ctx.sound().at(n, x, y, vol); } });
  // her shadows are fetched as soon as somebody plays her, so that the first one called comes up at once
  // (a phone has little room for pictures: the biggest of theirs, 4096 across, go in at half their size there, still twice what a phone shows of them)
  function lighten(t) { const im = t.image, w = im && (im.naturalWidth || im.width), h = im && (im.naturalHeight || im.height); if (NEAR !== 5 || !w || Math.max(w, h) < 3000 || t.userData.light) return; const c = document.createElement('canvas'); c.width = w >> 1; c.height = h >> 1; const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(im, 0, 0, c.width, c.height); t.image = c; t.userData.light = true; t.needsUpdate = true; }
  // everything's drawing programs made ready before it is drawn. (three's own compileAsync stumbles, and never answers, when a material is let go meanwhile: somebody left, or took another character)
  function compiled(what, cam, sc = null) {
    const left = renderer.compile(what, cam, sc), t0 = performance.now();
    return new Promise((ok) => { const look = () => { for (const m of left) { const q = renderer.properties.get(m).currentProgram; if (!q || q.isReady()) left.delete(m); } if (left.size && performance.now() - t0 < 15000) setTimeout(look, 10); else ok(what); }; look(); });
  }
  let fetched = null; function fetchShades(rest = async () => {}) { return fetched || (fetched = (async () => { for (const s of shades.chars) { try { await rest(); const { scene: o } = await model(s.model); shadeScenes.push(o); o.userData.deepInk = true; flat(o); o.traverse((m) => { if (m.isMesh && m.material.map) { lighten(m.material.map); renderer.initTexture(m.material.map); } }); await settle1(o); } catch (err) { console.error(err); } } })()); }
  // (the owner, 12 Dec 2026) Kairi's lightning. The player's own hurts whoever it reaches; a big ball stuns them for half a second (each player's game stuns its own player)
  const volt = createVolt({ reach: (p, part) => reachOf(p.c.id, part) - (part === 'power' ? 0.7 : 0), THREE, scene, camera, aim, look: (p) => look(p), land: (x, y) => W.heightAt(x, y), drop: (x, y) => sunk(x, y), feet, inside, warm: (list) => { for (const o of list) renderer.compile(o, camera, scene); },
    foes: foesOf,
    onTouch: (p, q, mv, big) => { jolt(p, q, big ? 0.16 : 0.07); if (p === people[0]) ctx.onHit(q.k, harm(p, mv), 0, null, kindOf(mv)); if (!big || same(p, q)) return; volt.stun(q, ORBS.stun); if (q === people[0]) ctx.onStun('me', ORBS.stun); else if (q === enemy && p === people[0]) ctx.onStun('enemy', ORBS.stun); else if (q.titan && p === people[0]) titans.stun(q.k, ORBS.stun); },
    // a quarter of a second of the beam: whoever any part of it touches
    onBeam: (p, a, b, mv) => { const once = new Set(), n = Math.ceil(a.distanceTo(b) / 0.15); for (const q of p === people[0] ? foes() : []) for (let i = 0; i <= n; i++) if (!once.has(q.k) && inside(q, C.lerpVectors(a, b, i / n), 0.16)) { once.add(q.k); volt.stun(q, 0.16); jolt(p, q, 0.05); ctx.onHit(q.k, harm(p, mv) / 4, 0, null, 2); break; } },
    onNoise: (n, x, y, vol) => { if (ctx.sound()) ctx.sound().at(n, x, y, vol); } });
  const jolt = (p, q, k) => { if (q === people[0] || q.reel || !q.model) return; const x = q.e.x - p.e.x, z = q.e.y - p.e.y, l = Math.hypot(x, z) || 1; q.reel = { t: 0, x: x / l, z: z / l, k }; };
  function choose(p) {
    if (p === people[0]) { const q = p.catWho && !p.catWho.gone && p.catWho.root.parent ? p.catWho : null; return { who: q, kind: 'black', at: aim(p), own: true }; }
    const q = p.e.ct ? ctOf(p.e.ct) : null; return { who: q && q.root.parent && !same(p, q) ? q : null, kind: 'black', at: aim(p), own: false };
  }
  const cats = createCats({ reach: () => reachOf('felis', 'power'), THREE, scene, camera, maxAniso, choose, warm: (list, pics) => { for (const o of list) renderer.compile(o, camera, scene); for (const x of pics) if (x) renderer.initTexture(x); }, fingers: (p, to) => felis.fingers(p, to), land: (x, y) => W.heightAt(x, y), drop: (x, y) => sunk(x, y),
    onHold: (c) => { heldBack.start(c.who, CAT.secs); if (ctx.sound()) ctx.sound().at('power_burst', c.who.e.x, c.who.e.y, 0.8); }, onStun: (c) => { const q = c.who; if (same(c.by, q)) return; if (q === people[0]) { if (q.hit && q.hit.mv === 'attack_laser') q.hit.t = Math.max(q.hit.t, LASER.off); ctx.onStun('me', CAT.stunned); } else if (c.own && q === enemy) ctx.onStun('enemy', CAT.stunned); else if (c.own && q.titan) titans.stun(q.k, CAT.stunned); if (ctx.sound()) ctx.sound().at('power_burst', q.e.x, q.e.y, 0.5); }, onEnd: (c) => { heldBack.stop(c.who); } });
  const fury = createFury({ THREE, scene, camera, drop: (x, y) => sunk(x, y), catOf: (p) => cats.of(p) });
  // (release 169, the owner) held: half as fast the first second, then 60 % slower, then 70 %; after three seconds not at all (draft-cats.js: CAT.stun)
  const leftOf = (c) => CAT.left[Math.min(CAT.left.length - 1, Math.floor(Math.max(0, c.in)))];
  function stepCats(all, dt) {
    cats.update(all, dt); for (const q of all) if (q.tied) q.still = 0; const p = people[0], own = p && cats.of(p), num = (q) => (q ? CT[q.k] || +q.k || 0 : 0);
    for (const q of crowd.values()) if (cats.of(q) && cats.of(q).who && !q.e.ct) cats.snap(q);
    for (const q of crowd.values()) { const c = cats.of(q); if (c && c.who === p && !same(q, p) && c.in >= 0 && c.out < 0) ctx.onCaught(leftOf(c)); }
    P.ct = own ? (own.out < 0 ? num(own.who) : 0) : p && /^(felis|russguy)$/.test(p.c.id) && ((p.hit && p.hit.mv === 'attack_power') || p.greet === 'attack_power') ? num(p.catWho) : 0;
    if (own && own.who && own.in >= 0 && own.out < 0) { if (own.who.titan) titans.slow(own.who, 0.25, leftOf(own)); ctx.onCat(own.who.k, leftOf(own), dt); }
    if (own && own.who && own.out < 0 && own.t > 0.3 && P.move === 'stand' && !(P.busy > 0)) P.face = Math.atan2(own.who.e.y - P.y, own.who.e.x - P.x);      // standing still, she faces her cat
  }
  const gN = Math.round(W.x1 - W.x0), grid = new THREE.GridHelper(gN, gN, 0xffffff, 0xffffff); grid.material.opacity = 0.35; grid.material.transparent = true;
  grid.position.set((W.x0 + W.x1) / 2, 0.01, (W.y0 + W.y1) / 2); scene.add(grid);

  // a soft round shadow under things that stand
  const shc = document.createElement('canvas'); shc.width = shc.height = 64;
  { const x = shc.getContext('2d'), gd = x.createRadialGradient(32, 32, 0, 32, 32, 32); gd.addColorStop(0, 'rgba(0,0,0,.45)'); gd.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = gd; x.fillRect(0, 0, 64, 64); }
  const shMat = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(shc), transparent: true, depthWrite: false });
  const shGeo = new THREE.PlaneGeometry(1, 1); shGeo.rotateX(-Math.PI / 2);
  function shadow(w, d) { const m = new THREE.Mesh(shGeo, shMat); m.scale.set(w, 1, d); m.position.y = 0.015; return m; }

  // ------------------------------------------------------------------ 3D models (a character's), loaded only when the library has one
  let gltf = null, cloneSkinned = null;
  const models = new Map();
  async function model(url, light = false) {
    if (!gltf) {
      const [{ GLTFLoader }, SU, { DRACOLoader }] = await Promise.all([import('/static/vendor/three/jsm/loaders/GLTFLoader.js'), import('/static/vendor/three/jsm/utils/SkeletonUtils.js'), import('/static/vendor/three/jsm/loaders/DRACOLoader.js')]);
      gltf = new GLTFLoader(); cloneSkinned = SU.clone;
      // (release 87) the stone bridge is Draco-compressed (its 20,000 triangles in a fraction of the size)
      const dr = new DRACOLoader(); dr.setDecoderPath('/static/vendor/three/draco/'); gltf.setDRACOLoader(dr);
    }
    if (!models.has(url)) models.set(url, slim ? slim.load(gltf, url) : gltf.loadAsync(url));
    const src = await models.get(url);
    // (14 Dec 2026) Emisari's shadows: measured once, not all four of them again every time they rise (that stopped the picture for a third of a second on a phone)
    if (!src.measured && /shade_/.test(url)) { src.measured = true; src.scene.updateMatrixWorld(true); src.scene.traverse((o) => { if (o.isSkinnedMesh) { o.computeBoundingBox(); o.computeBoundingSphere(); o.boundingSphere.radius *= 1.3; } }); }
    const sc0 = cloneSkinned(src.scene); oneSkeleton(src.scene, sc0); lodify(sc0);
    return { scene: sc0, clips: src.animations || [] };
  }
  // (release 170, the owner: "if not smooth out why and fix", "Speed changes on the lobby only") for the other players in the lobby, and since 15 Dec 2026 for everybody everywhere: a copy of a model gets a skeleton of its
  // own for every piece of it (Kaede has 35); the pieces that had one between them in the model have one between them here too, so its bones are worked out once
  function oneSkeleton(from, to) {
    const a = [], b = [], had = new Map(); from.traverse((o) => { if (o.isSkinnedMesh) a.push(o); }); to.traverse((o) => { if (o.isSkinnedMesh) b.push(o); }); if (a.length !== b.length) return;
    a.forEach((o, i) => { const s = had.get(o.skeleton); if (s) b[i].bind(s, b[i].bindMatrix); else had.set(o.skeleton, b[i].skeleton); });
  }
  // (release 67) a model made with two qualities (Soft Civic assets: LOD0 near, LOD1 lighter for far off) shows the
  // near one close to the camera and the far one past LOD_FAR squares, so it is sharp up close and light at a distance
  const LOD_FAR = 16;
  function lodify(root) {
    const near = [], far = [];
    root.traverse((o) => { if (/^LOD0/.test(o.name)) near.push(o); else if (/^LOD1/.test(o.name)) far.push(o); });
    for (const a of near) {
      const b = far.find((x) => x.parent === a.parent); if (!b) continue;
      const parent = a.parent, lod = new THREE.LOD();
      lod.position.copy(a.position); a.position.set(0, 0, 0); b.position.set(0, 0, 0);
      parent.remove(a); parent.remove(b); b.visible = true;
      lod.addLevel(a, 0); lod.addLevel(b, LOD_FAR); parent.add(lod);
    }
  }
  const fits = new Map();      // (release 170) how a model is fitted to a height: measured once (it goes over every point of it), then kept
  function fitModel(obj, h, of = '') {
    const key = `${of}|${h}`, had = of && fits.get(key); if (had) { obj.scale.multiplyScalar(had.k); obj.position.y -= had.y; const w = new THREE.Group(); w.add(obj); return w; }
    // (release 166) Taurion's axe lies past his feet in his resting pose: his body alone gives his height
    let only = null; obj.traverse((o) => { if (!only && /^Taurion[ _]body$/.test(o.name)) only = o; }); const by = only || obj; obj.updateMatrixWorld(true);
    // a shadow stands as tall as it is itself, whatever it holds
    const held = /shade_/.test(of) ? [] : null; if (held) obj.traverse((o) => { if (o.isMesh && /^(Spear|Sword)$/.test(o.name)) held.push([o, o.parent]); }); if (held) for (const [o] of held) o.parent.remove(o);
    const box = new THREE.Box3().setFromObject(by), size = box.getSize(new THREE.Vector3()), k = size.y > 0 ? h / size.y : 1;
    obj.scale.multiplyScalar(k); obj.updateMatrixWorld(true); const b2 = new THREE.Box3().setFromObject(by); if (held) for (const [o, q] of held) q.add(o); obj.position.y -= b2.min.y; if (of) fits.set(key, { k, y: b2.min.y });
    const wrap = new THREE.Group(); wrap.add(obj); return wrap;
  }

  // ------------------------------------------------------------------ people: the sheet's frame for the camera's side, or their model
  let turnOf = Promise.resolve(); const inTurn = (f) => { const r = turnOf.then(f, f); turnOf = r.then(() => new Promise((ok) => setTimeout(ok, 60)), () => {}); return r; };
  function person(e, light = false) {      // (light: another player in the lobby)
    const c = e.c, p = { e, c, size: c.size, root: new THREE.Group(), key: '', done: false };
    p.shade = shadow(c.size * 0.45, c.size * 0.3); p.root.add(p.shade);
    if (c.model) {
      (light ? inTurn(() => model(c.model, true)) : model(c.model)).then(async ({ scene: s, clips }) => {
        if (/^(emissary|shade_)/.test(c.id)) s.userData.deepInk = true; if (c.id === 'emissary') s.userData.turning = true; if (c.asset.face) flat(s);                                          // (release 101) the game's own people are painted: no shading over it
        if (MOODS[c.id] && MOODS[c.id].head) p.head = head.attach(s, await head.load());      // (release 182) the samurai's head is a piece of its own: static/draft-head.js
        const m = fitModel(s, c.size, light ? c.model : ''); if (light) s.traverse((o) => { if (o.isSkinnedMesh) { o.frustumCulled = false; const g = o.geometry; if (!g.boundingSphere) g.computeBoundingSphere(); o.boundingSphere = g.boundingSphere.clone(); } }); p.model = m; p.body = s; p.root.add(m);
        if (c.id === 'kaede') longAim(THREE, clips);
        p.mixer = new THREE.AnimationMixer(s);
        const find = (re) => clips.find((a) => re.test(a.name) && !/^(idle|walk|run|jump|land)_s$/.test(a.name));
        // (release 163) a clip with the very name first: the loose search found "happy_hair" for the jump ("air") once Kurohime's new jump came later in her file
        const named = (n) => clips.find((a) => a.name === n);
        p.acts = { stand: named('idle') || find(/idle|stand|breath/i), walk: named('walk') || find(/walk/i), run: named('run') || find(/run|sprint|jog/i), jump: named('jump') || find(/jump|fall|air/i) };
        for (const k of ['look', 'land', 'stop', 'angel', 'sprint', 'guard', ...GREETS, ...clips.map((q) => q.name).filter((q) => /^(feel|happy|attack)_/.test(q))]) p.acts[k] = find(new RegExp(`^${k}$`, 'i'));       // (release 104) moves played once
        for (const [k, n] of [['stand_s', 'idle_s'], ['walk_s', 'walk_s'], ['run_s', 'run_s'], ['jump_s', 'jump_s'], ['land_s', 'land_s']]) { const q = clips.find((a) => a.name === n); if (q) p.acts[k] = q; }       // (release 127) the same with his sword in his hand
        for (const k of Object.keys(p.acts)) {
          p.acts[k] = p.acts[k] ? p.mixer.clipAction(p.acts[k]) : null;
          if (p.acts[k] && (once(k) || k === 'land_s' || (/^jump(_s)?$/.test(k) && p.acts.land))) { p.acts[k].setLoop(THREE.LoopOnce, 1); p.acts[k].clampWhenFinished = true; }
        }
        p.over = uppers(s, clips, p.mixer);
        p.still = 0; p.lookAt = 3.5; p.bag = []; p.yaw = null; p.mood = MOODS[c.id] && !light ? moodOf(s, c, p) : null;      // (release 170: no feelings in the lobby, so the others there don't bring their big sheets of them)
         under(s, c);
        p.cur = null; p.done = true;
      }).catch((err) => { models.delete(c.model); console.error(err); p.failed = true; });
    } else if (ready(c.img)) {
      p.done = true;
      const fr = frameOf(c, 'down', 'stand', 0), cw = Math.max(1, Math.round(fr.sw)), ch = Math.max(1, Math.round(fr.sh));
      p.cv = document.createElement('canvas'); p.cv.width = cw; p.cv.height = ch; p.cx = p.cv.getContext('2d');
      p.tex = new THREE.CanvasTexture(p.cv); p.tex.colorSpace = THREE.SRGBColorSpace; p.tex.anisotropy = maxAniso;
      const h = c.size, w = h * (cw / ch), geo = new THREE.PlaneGeometry(w, h); geo.translate(0, h / 2, 0);
      p.sprite = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: p.tex, alphaTest: 0.5, alphaToCoverage: true, side: THREE.DoubleSide }));
      p.sprite.rotation.order = 'YXZ';
      p.root.add(p.sprite);
      // (release 83) no silhouette any more: release 82 drew the player faintly through whatever stood in front of them -
      // through a sofa or a table it looked as if they walked through it. Tall things in the way turn see-through instead
      // (the see-through tube); low furniture hides the legs, as it really would.
    }
    return p;
  }
  // (release 104) a face that blinks and feels: pictures of the eyes and mouth (drawn by Codex), laid over the painted face.
  // Where on the face's picture (x, y, width, height); how the pictures lie (across, down); below `split` is the mouth, so
  // the eyes can blink while the mouth keeps its feeling. The first, neutral, is the painted face itself.
  const GREETS = ['wave', 'bow', 'cheer'], ONCE = new Set(['look', 'land', 'stop', ...GREETS]), once = (k) => ONCE.has(k) || /^(feel|happy|attack)_/.test(k);
  const MOODS = { kaede: { mesh: 'Smooth head', at: [0.3, 0.34375, 0.4, 0.38194], split: 0.6, cols: 5, rows: 6,
    names: ['neutral', 'smile', 'happy', 'laugh', 'joytears', 'proud', 'sad', 'crying', 'worried', 'scared', 'hurt', 'lonely', 'annoyed', 'angry', 'furious', 'determined', 'disgusted', 'jealous', 'surprised', 'shocked', 'embarrassed', 'thinking', 'sleepy', 'wink', 'half', 'shut', 'a', 'i', 'u', 'o'] },
    reaper: { sides: FACES, calm: true, blank: true, names: null },      // (release 119) quiet: hardly ever smiles; her new head's face: static/draft-reaper.js; (release 159) blank, dreamy, unbothered

    felis: { sides: FELIS_FACES, names: ['neutral', 'half', 'shut', 'killer'] },      // (release 169) the assassin only blinks, and her killer instinct
    russguy: { head: true, names: ['neutral', 'half', 'shut'] } };   // (release 107) he only blinks; (release 130) his head: static/draft-head.js
  MOODS.reaper.names = MOODS.kaede.names;
  // standing still, every few seconds one of these happy little moments (moves called happy_*), and the face for each:
  // [from this far through, mouth, eyes]
  const HAPPY = { hum: [[0.08, 'laugh'], [0.45, 'smile', 'shut'], [0.86, 'smile']], tiptoe: [[0.08, 'smile', 'shut'], [0.6, 'smile']], hair: [[0.08, 'smile'], [0.6, 'embarrassed']], stretch: [[0.1, 'laugh'], [0.62, 'happy'], [0.85, 'smile']], giggle: [[0.08, 'laugh'], [0.8, 'smile']], peek: [[0.06, 'happy'], [0.45, 'smile'], [0.8, 'wink']], swish: [[0.08, 'smile'], [0.5, 'happy'], [0.85, 'smile']] };
  // (release 159, the owner's: "Blank, Dreamy & Unbothered") Kurohime's face: a flat mouth and open, blank eyes; every few seconds she drifts off
  // for a moment: [eyes, mouth, seconds]. She fights with bored lids; slow blinks.
  const DRIFT = [['thinking', 'half', 3.2], ['half', 'half', 2.6], ['surprised', 'u', 1.2], ['thinking', 'u', 2.2]];
  const NO_BLINK = new Set(['laugh', 'joytears', 'crying', 'hurt', 'wink', 'half', 'shut']);
  const moodPics = new Map();
  function moodOf(root, c, p) {
    if (MOODS[c.id].head) { const h = p.head; return h && { u: h.u, names: MOODS[c.id].names, calm: false, head: h, now: 'neutral', to: 'neutral', sw: 0, next: 2, t: 0, hold: '', holdT: 0 }; }
    const M = MOODS[c.id], u = { uEyes: { value: 0 }, uMouth: { value: 0 }, uMoods: { value: null } }; if (M.sides) u.uFace = { value: new THREE.Vector4() }; else u.uAt = { value: new THREE.Vector4(...M.at) };
    const url = c.model.replace('.glb', '-moods.webp');
    if (!moodPics.has(url)) moodPics.set(url, new Promise((ok) => { const t = new THREE.TextureLoader().load(url, () => ok(t), undefined, () => { moodPics.delete(url); ok(null); }); t.flipY = false; t.anisotropy = maxAniso; }));
    moodPics.get(url).then((t) => { u.uMoods.value = t; });
    if (M.sides) return { u, sides: M.sides, names: M.names, calm: !!M.calm, blank: !!M.blank, now: 'neutral', to: 'neutral', sw: 0, next: 2, t: 0, hold: '', holdT: 0 };
    let hit = null;
    root.traverse((o) => { if (o.isMesh && (M.mat ? o.material.name === M.mat : o.name === M.mesh || o.name === M.mesh.replace(/ /g, '_') || (o.userData && o.userData.name === M.mesh))) hit = o; });
    if (!hit) return null;
    const m = hit.material.clone();
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, u);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
        uniform float uEyes, uMouth; uniform sampler2D uMoods; uniform vec4 uAt;
        vec3 moodLin(vec3 c) { return mix(c / 12.92, pow((c + 0.055) / 1.055, vec3(2.4)), step(0.04045, c)); }`)
        .replace('#include <map_fragment>', `#include <map_fragment>
        { vec2 q = (vMapUv - uAt.xy) / uAt.zw, g = vec2(${M.cols}.0, ${M.rows}.0); float k = q.y < ${M.split.toFixed(2)} ? uEyes : uMouth;
          if (k > 0.5 && q.x > 0.002 && q.x < 0.998 && q.y > 0.002 && q.y < 0.998) {
            vec4 f = textureGrad(uMoods, (vec2(mod(k, g.x), floor(k / g.x + 0.001)) + q) / g, dFdx(vMapUv) / uAt.zw / g, dFdy(vMapUv) / uAt.zw / g);
            diffuseColor.rgb = mix(diffuseColor.rgb, moodLin(f.rgb), f.a); } }`);
    };
    m.customProgramCacheKey = () => `mood-${c.id}`; hit.material = m;
    return { u, names: M.names, calm: !!M.calm, now: 'neutral', to: 'neutral', sw: 0, next: 2, t: 0, hold: '', holdT: 0 };
  }
  // (release 104) thighs under a skirt: drawn as if a hand's breadth further away, so a lifted knee never shows through the
  // cloth. Which parts (by name), and between which heights of the standing model it comes in.
  const UNDER = { kaede: { parts: /^(Legs|Ink 112 98 94)/, low: -0.46, high: -0.36, push: 0.035 } };
  function under(root, c) {
    const U = UNDER[c.id]; if (!U) return;
    const done = new Map();
    root.traverse((o) => {
      if (!o.isMesh || !(U.parts.test(o.name) || U.parts.test(o.material.name))) return;
      if (!done.has(o.material)) {
        const m = o.material.clone(); done.set(o.material, m);
        m.onBeforeCompile = (s) => { s.vertexShader = s.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
          { float k = ${U.push.toFixed(3)} * smoothstep(${U.low.toFixed(2)}, ${U.high.toFixed(2)}, position.y);
            vec4 q = projectionMatrix * vec4(mvPosition.xyz * (1.0 + k / length(mvPosition.xyz)), 1.0); gl_Position.z = q.z / q.w * gl_Position.w; }`); };
        m.customProgramCacheKey = () => 'under';
      }
      o.material = done.get(o.material);
    });
  }
  // the face for this moment: what the move feels, and a blink every few seconds. One feeling changes to the next behind
  // half-shut eyes; a feeling that was chosen stays a little after its move.
  function faceNow(p, dt) {
    const m = p.mood; if (!m) return;
    if (p.down) { const on = !!m.u.uMoods.value, k = p.down.t, n = (q) => Math.max(0, m.names.indexOf(q)); m.now = m.to = 'neutral'; m.hold = ''; m.holdT = 0; m.u.uEyes.value = on ? n(k < 0.22 && !m.calm && !m.blank && m.names.includes('hurt') ? 'hurt' : k < 0.5 && m.names.includes('half') ? 'half' : 'shut') : 0; m.u.uMouth.value = on ? n(m.names.includes('half') ? 'half' : 'neutral') : 0; return; }
    const id = (n) => Math.max(0, m.names.indexOf(n)), cut = p.hit && p.hit.cut, once = cut ? p.hit.mv : p.once, a = cut ? p.hit.t / p.acts[once].getClip().duration : p.cur && p.once && p.acts[p.once] === p.cur ? p.cur.time / p.cur.getClip().duration : -1, mv = p.e.move;
    let want = mv === 'walk' ? 'smile' : mv === 'run' ? (p.c.id === 'felis' ? 'happy' : 'determined') : mv === 'jump' ? 'happy' : Math.floor(p.still / 3) % 2 ? 'smile' : 'neutral', shut = false, yawn = false;
    if (m.calm) want = mv === 'run' ? 'determined' : 'neutral';
    if (mv !== 'stand') m.holdT = 0;
    if (a >= 0) {
      if (once.startsWith('feel_')) { if (a > 0.05 && a < 0.97) { want = once.slice(5); m.hold = want; m.holdT = 2.5; if (want === 'smile') shut = a > 0.35 && a < 0.6; if (want === 'sleepy' && a > 0.25 && a < 0.6) yawn = true; } }
      else if (m.calm && (once === 'look' || once === 'wave' || once === 'cheer')) want = once !== 'look' && a > 0.15 && a < 0.9 ? 'smile' : want;
      else if (once === 'wave') want = a > 0.08 && a < 0.3 ? 'smile' : a >= 0.3 && a < 0.9 ? 'happy' : want;
      else if (once === 'cheer') want = a > 0.2 && a < 0.92 ? 'laugh' : want;
      else if (once === 'look') want = a > 0.1 && a < 0.9 ? 'smile' : want;
      else if (p.c.id === 'felis' && once.startsWith('attack_')) { if (a > 0.03 && a < 0.96) { want = once === 'attack_power' ? 'wink' : 'happy'; m.hold = want; m.holdT = once === 'attack_power' ? 0.2 : 0.7; } }      // (release 137, the owner's: she is happy as she fights, and winks with her super power)
      else if (m.calm && once === 'attack_power') { want = a > 0.1 && a < 0.8 ? 'determined' : want; shut = a > 0.06 && a < 0.3; }      // (release 119)
      else if (once === 'attack_power') { want = a > 0.07 && a < 0.74 ? 'determined' : a >= 0.74 && a < 0.97 ? 'smile' : want; shut = a > 0.745 && a < 0.785; }      // (release 114)
      else if (once.startsWith('attack_')) want = a > 0.06 && a < 0.82 ? 'determined' : want;      // (release 115)
      else if (once === 'bow') shut = a > 0.3 && a < 0.78;
    }
    if (a >= 0 && once.startsWith('happy_') && a < 0.97) for (const [from, mouth, eyes] of HAPPY[once.slice(6)] || []) if (a >= from) { want = m.calm && mouth !== 'smile' ? 'neutral' : mouth; shut = eyes === 'shut'; }
    let bEyes = '', bMouth = '';
    if (m.blank && !(a >= 0 && once.startsWith('feel_')) && !(a < 0 && m.holdT > 0)) {
      want = 'neutral'; const fight = a >= 0 && once.startsWith('attack_');
      if (m.dk) { m.dt -= dt; if (m.dt <= 0 || mv !== 'stand') { m.dk = null; m.dr = 5 + Math.random() * 5; } } else if ((m.dr = (m.dr === undefined ? 3 : m.dr) - dt) <= 0 && mv === 'stand') { m.dk = DRIFT[Math.floor(Math.random() * DRIFT.length)]; m.dt = m.dk[2]; }
      bEyes = fight ? (once === 'attack_power' ? 'neutral' : 'half') : m.dk ? m.dk[0] : 'neutral'; bMouth = m.dk && !fight ? m.dk[1] : 'half';
    }
    if (a < 0 && m.holdT > 0) { m.holdT -= dt; want = m.hold; }
    if (want !== m.to) { m.to = want; m.sw = 0.1; }
    if (m.sw > 0) { m.sw -= dt; if (m.sw <= 0.05) m.now = m.to; } else m.now = m.to;
    m.t += dt;
    let eyes = m.now; const still = !NO_BLINK.has(m.now) && !(p.c.id === 'felis' && once && once.startsWith('attack_'));      // (release 138) her eyes stay wide and happy as she fights
    if (m.sw > 0 && still && !NO_BLINK.has(m.to)) eyes = 'half';
    if (m.t > m.next) { const k = (m.t - m.next) * (m.blank ? 0.6 : 1); if (still) eyes = k < 0.05 || (k >= 0.12 && k < 0.18) ? 'half' : k < 0.12 ? 'shut' : eyes; if (k >= 0.18) { m.t = 0; m.next = 2 + Math.random() * 3.6; } }
    if (shut) eyes = 'shut';
    if (p.fury > 0 && p.c.id === 'felis') eyes = m.now = m.to = 'killer';      // (release 169)
    if (bEyes && eyes !== 'half' && eyes !== 'shut') eyes = bEyes;
    const on = !!m.u.uMoods.value; m.u.uEyes.value = on ? id(eyes) : 0; m.u.uMouth.value = on ? id(bMouth || (yawn ? 'o' : m.now === 'joytears' ? 'happy' : m.now)) : 0;
  }
  // which move plays now, and how (release 104): the steps go by the ground covered, a landing, a look round after a
  // while, a greeting; anything stops for walking, running or jumping
  // (release 120) the attacks for the upper body alone, for whoever walks or runs on: the legs go on walking. The waist takes
  // over the turn the hips make in the move.
  const UPPER = /^(sword|saya|spine|chest|neck|head|clav_|shalf_|uarm_|farm_|hand_|f[iprmt][12]_|ehal[fg]_)/;
  function uppers(body, clips, mixer) {
    const hips = body.getObjectByName('hips'), out = {}; if (!hips) return out;
    const rest = hips.quaternion.clone().invert(), q = new THREE.Quaternion(), h = new THREE.Quaternion();
    for (const c of clips) if (/^attack_/.test(c.name)) {
      const turn = c.tracks.find((t) => t.name === 'hips.quaternion'), at = turn && turn.createInterpolant(new Float32Array(4));
      const tracks = c.tracks.filter((t) => UPPER.test(t.name) && (t.name.endsWith('.quaternion') || t.name === 'sword.position')).map((t) => {
        if (t.name !== 'spine.quaternion' || !at || (c.name === 'attack_power' && body.getObjectByName('saya'))) return t;      // (release 154: the samurai turns right round in his)
        const k = t.clone(); for (let i = 0; i < k.times.length; i++) { h.fromArray(at.evaluate(k.times[i])); q.fromArray(k.values, i * 4).premultiply(h).premultiply(rest).toArray(k.values, i * 4); } return k;
      });
      const act = mixer.clipAction(new THREE.AnimationClip('upper_' + c.name, c.duration, tracks)); act.timeScale = 0; out[c.name] = { act, k: 0, hips: at && CUTS[c.name] ? { at, rest } : null };
    }
    return out;
  }
  // (release 151) cutting as he walks or runs, part of the turn is made by his hips, under legs that go on their way; what the hips take, his waist need not
  const hq = new THREE.Quaternion(), hr = new THREE.Quaternion(), none = new THREE.Quaternion();
  function hipsToo(p) {
    if (!p.over) return; hq.identity(); let any = false;
    for (const k of Object.keys(p.over)) { const o = p.over[k]; if (o.k > 0.02 && o.hips) { hr.fromArray(o.hips.at.evaluate(Math.min(o.act.time, o.act.getClip().duration))).premultiply(o.hips.rest); hr.slerp(none, 1 - 0.6 * o.k); hq.multiply(hr); any = true; } }
    if (!any) return; const B = p.hipB || (p.hipB = ['hips', 'spine', 'thigh_L', 'thigh_R'].map((n) => p.body.getObjectByName(n))); if (B.some((b) => !b)) return;
    p.hipWas = B.map((b) => [b, b.quaternion.clone()]); B[0].quaternion.multiply(hq); hq.invert(); for (let i = 1; i < 4; i++) B[i].quaternion.premultiply(hq);
  }
  function play(p, dt) {
    if (p.hipWas) { for (const [b, t] of p.hipWas) b.quaternion.copy(t); p.hipWas = null; }
    const gone = inLobby ? falls.up(p) : falls.step(p, dt);      // (the owner, 13 Dec 2026) no health left: it falls, and lies there (static/draft-falls.js)
    if (p.stop > 0) { p.stop -= dt; dt *= 0.06; }      // (release 151) the blade bites: for a moment he hardly moves
    const armed = p.vital && p.vital.steel && p.vital.steel.out, as = (k) => (armed && a0[k + '_s']) || a0[k], a0 = p.acts;
    const e = p.e, a = p.acts, going = e.move === 'walk' || e.move === 'run';
    // (release 120) an attack goes by its own clock, so whatever flies off does, even when the body has walked on meanwhile
    if (p.hit) { const quick = p.hit.mv === 'attack_aim' && p.hit.t < 0.47; p.rate = p.hit.mv === 'attack_power' && p.c.id === 'russguy' ? swords.pace(p, p.hit.t) : p.fury > 0 && /^attack_throw/.test(p.hit.mv) ? FURY.more : 1; p.rate *= p.ally ? strikes(p.ally.kind) : quickOf(p.c.id, p.hit.mv) * (ctx.haste && swift(p.hit.mv) ? ctx.haste(p === people[0] ? null : p.k) : 1); p.hit.t += quick ? dt * 2.4 * Math.max(1, p.rate) : dt * p.rate; if (quick && p.cur === a.attack_aim && !p.hit.cut) p.cur.time = p.hit.t; if (p.hit.t > a[p.hit.mv].getClip().duration - 0.16) { if (p.hit.mv === 'attack_pounce' && e.move === 'jump') p.hit.t = a.attack_pounce.getClip().duration - 0.16; else p.hit = null; } }
    if (p.hit && AIRCUT.test(p.hit.mv) && e.move === 'jump' && p.hit.t > (FALLS[`${p.c.id} ${p.hit.mv}`] || FALLS[p.hit.mv])) { p.hit.t = FALLS[`${p.c.id} ${p.hit.mv}`] || FALLS[p.hit.mv]; if (p.cur === a[p.hit.mv]) p.cur.time = p.hit.t; }      // (release 154) a long way down: the blade waits for the ground
    // (release 155, the owner: "i should be able to hold it indefinitely and will happen only when i release it") the samurai waits, one breath after another, until he is let go or called off
    if (p.hit && /^attack_(omni|beam)$/.test(p.hit.mv) && p.greet === 'neutral') { p.hit = null; p.once = ''; p.greet = ''; }
    if (p.hit && p.hit.mv === 'attack_poise') { if (p.greet === 'neutral') { p.hit = null; p.once = ''; p.greet = ''; } else { if (p.hit.t > WAITS.from + WAITS.long) p.hit.t -= WAITS.long; if (p.cur === a.attack_poise) p.cur.time = p.hit.t; } }
    if (p.hit && /^attack_(beam|zap)$/.test(p.hit.mv)) { if (p.hit.mv === 'attack_beam' && p.hit.t > 0.95) p.hit.t -= 0.3; if (p.cur === a[p.hit.mv]) p.cur.time = p.hit.t; }      // Kairi's beam: for as long as it is held
    if (p.hit && p.hit.mv === 'attack_pounce' && p.last === 'jump' && e.move !== 'jump') { p.hit = null; p.once = ''; }
    if (/^attack_/.test(p.greet) && a[p.greet]) { const again = p.greet === 'attack_aim' && p.hit && p.hit.mv === 'attack_aim' && p.hit.t > 0.46 && p.hit.t < 1; p.hit = { mv: p.greet, t: again ? 0.39 : 0, cut: again && p.hit.cut, since: CUTS[p.greet] ? p.since : 9 }; if (again && p.cur === a.attack_aim) p.cur.time = 0.39; p.aim = aimNow(p); }      // (release 137) the gun, already up, fires again at once
    const springs = p.hit && p.hit.mv === 'attack_pounce' && !p.hit.cut && e.move === 'jump'; if (springs) p.once = 'attack_pounce';
    // (release 151) an attack out of a jump is made with the whole of him, through the landing
    const leap = !!(p.hit && !p.ally && !p.hit.cut && AIRCUT.test(p.hit.mv) && (p.greet === p.hit.mv || p.once === p.hit.mv) && (e.move === 'jump' || e.move === 'stand' || p.hit.t < (FALLS[`${p.c.id} ${p.hit.mv}`] || FALLS[p.hit.mv]) + 0.27));
    if (leap && p.greet === p.hit.mv) { p.once = p.hit.mv; p.greet = ''; if (p.cur === a[p.once]) p.cur = null; }
    if (p.hit && !springs && !leap && (e.move !== 'stand' || (p.once !== p.hit.mv && p.greet !== p.hit.mv))) p.hit.cut = true;
    if (p.hit && /^attack_(poise|beam)$/.test(p.hit.mv) && e.move === 'stand' && !p.greet) { p.hit.cut = false; p.once = p.hit.mv; }
    if (springs || leap) p.still = 0; else if (e.move !== 'stand') { p.once = ''; p.still = 0; p.greet = ''; } else p.still += dt;
    if (!e.other && e.hurtT < 6) { p.still = 0; if (/^happy_/.test(p.once)) p.once = ''; }      // (release 123) no humming while somebody attacks
    if (e.move === 'stand') {
      if (p.last === 'jump' && a.land && !leap) { p.once = 'land'; p.dip = 0; } else if (p.last === 'run' && a.stop && !p.hit && !p.once && !p.greet) p.once = 'stop';      // (release 180) Taurion pulls up
      if (p.once && (!a[p.once] || ((p.cur === a[p.once] || p.cur === as(p.once)) && p.cur.time >= p.cur.getClip().duration - 0.16))) { p.once = ''; p.still = 0; }
      if (p.greet && (p.once !== 'land' || /^attack_/.test(p.greet))) { const g = p.greet === 'neutral' ? '' : a[p.greet] ? p.greet : a['feel_' + p.greet] ? 'feel_' + p.greet : p.once; if (p.mood && g !== p.once) p.mood.holdT = 0; p.once = g; p.still = 0; p.lookAt = Math.max(p.lookAt, 4); p.greet = ''; }
      if (p.once && basic.held(p) && p.once.startsWith('happy_')) { p.once = ''; p.still = 0; p.bag = []; }      // (release 115) whoever holds a weapon keeps hold of it
      if (!p.once && p.still > p.lookAt) {
        // the next little moment: each of them once before any comes round again, facing whoever is looking
        if (!p.bag.length) p.bag = Object.keys(a).filter((k) => a[k] && ((k.startsWith('happy_') && !basic.held(p)) || k === 'look')).sort(() => Math.random() - 0.5);
        p.once = p.bag.pop() || ''; p.lookAt = 3 + Math.random() * 3;
        if (p.once && !e.other) e.face = Math.atan2(Math.cos(rig.yaw), Math.sin(rig.yaw));
      }
    }
    if (p.last === 'jump' && going && a.land && !leap) { p.dip = 0.2; a.land.reset(); a.land.enabled = true; a.land.time = 0.06; a.land.play(); if (!a.land.mix) a.land.mix = 0.01; }
    if (p.dip > 0) p.dip -= dt;
    p.last = e.move;
    const key = gone || p.once || e.move, want = (key === 'run' && a.sprint && volt.hot(p) > 0.4 && a.sprint) || (key === 'stand' && !gone && p.ally && a.guard && (p.ally.near || p.ally.calm < 1.6) && a.guard) || as(key) || a.walk || a.stand;      // (Kairi's super: a sprint of its own, not his run played faster)
    // one move melts into the next from wherever the last change had got to, so a change cut short never jumps
    if (want && want !== p.cur) {
      const gait = going && p.cur && (p.cur === a.walk || p.cur === a.run || p.cur === a.walk_s || p.cur === a.run_s || (a.sprint && p.cur === a.sprint)); if (!want.mix) want.mix = p.cur ? 0 : 1;
      if (want.mix < 0.02 || once(key) || key === 'jump' || key === 'fall') want.reset();
      want.enabled = true; want.paused = false; want.play(); p.cur = want; p.fade = key === 'fall' ? 0.1 : p.ally && /^attack_(\d|dash|leap)/.test(key) ? (p.ally.calm < 0.1 ? 0.04 : 0.09) : key === 'jump' ? (p.c.id === 'kaede' ? 0.08 : p.c.id === 'felis' ? 0.06 : 0.17) : key === 'stop' ? 0.11 : key === 'land' ? 0.09 : going ? (gait ? 0.3 : 0.18) : CUT.test(key) ? (p.since < 0.55 || key === 'attack_draw' || key === 'attack_heavy' ? 0.06 : 0.13) : /^attack_(throw|swing|aim|reap|pounce|laser|scratch|shear|string|volt|orb|beam|zap)/.test(key) ? 0.1 : 0.22;
    }
    const w = 4.6 / (p.fade || 0.2), x = w * dt, ex = Math.exp(-x); let sum = 0;             // soft at both ends (a damped spring)
    for (const k of Object.keys(a)) if (a[k] && a[k].mix !== undefined) {
      const m = a[k], to = m === p.cur ? 1 : m === a.land && p.dip > 0 ? 1.1 : 0, d = m.mix - to, v = m.mixV || 0, q = (v + w * d) * dt;
      m.mixV = (v - w * q) * ex; m.mix = Math.max(0, to + (d + q) * ex);
      if (to === 0 && m.mix < 0.004) { m.mix = 0; m.mixV = 0; m.stop(); }
      sum += m.mix;
    }
    for (const k of Object.keys(a)) if (a[k] && a[k].mix) a[k].setEffectiveWeight(a[k].mix / sum);
    if (a.sprint) e.fast = (a.sprint.mix || 0) / ((a.sprint.mix || 0) + (a.run.mix || 0) || 1);      // how much of the sprint is in his run now: his stride grows with it, so the planted foot stays put
    if (!(p.rate > 0)) p.rate = 1;      // (15 Dec 2026) the first attack of somebody new: no pace yet in its first moment, and without one the move stood still and hit nobody
    if (p.cur) p.cur.timeScale = p.hit && p.cur === a.attack_power && p.hit.mv === 'attack_power' && p.rate < 1 ? p.rate : p.hit && p.rate !== 1 && p.cur === a[p.hit.mv] ? p.rate : e.move === 'run' && !a.run ? 1.7 : p.vital && p.cur && (p.cur === a.stand || p.cur === a.stand_s) ? p.vital.pace : 1;
    if (p.c.stride) for (const k of ['walk', 'run', 'walk_s', 'run_s', 'sprint']) if (a[k]) { a[k].timeScale = 0; if (going) a[k].time = ((((p.back ? -(e.cyc || 0) : e.cyc || 0) % 1) + 1) % 1) * a[k].getClip().duration; }
    let all = 0; for (const k of Object.keys(p.over)) {
      const o = p.over[k], on = (p.hit && p.hit.cut && p.hit.mv === k) || !!(p.holds && p.holds[k]); o.k += ((on ? 1 : 0) - o.k) * (1 - Math.exp(-dt * (p.hit && p.hit.since < 0.6 ? 34 : 14))); if (on) o.act.time = p.hit && p.hit.mv === k ? p.hit.t : 0; all += o.k;
    }
    for (const k of Object.keys(p.over)) {      // (release 151) from one cut to the next, walking or running never shows through between them
      const o = p.over[k], w = 0.985 * Math.min(1, all); if (o.k > 0.01) { o.act.play(); o.act.setEffectiveWeight((o.k / all) * (w / (1 - w))); } else if (o.k) { o.k = 0; o.act.stop(); }
    }
    p.mixer.update(dt);
    falls.keep(p); hipsToo(p); p.since = p.hit && CUTS[p.hit.mv] ? (p.hit.mv === 'attack_poise' ? 0 : p.hit.t) : 9;
  }
  // an ink line that stays behind thin cloth as it moves: drawn in the same place, only a little further from the eye
  const deep = (f, by = 0.022) => { const u = f.userData.back = { value: by }; f.userData.rest = by; f.customProgramCacheKey = () => 'deep'; f.onBeforeCompile = (h) => { h.uniforms.uBackBy = u; h.vertexShader = h.vertexShader.replace('void main() {', 'uniform float uBackBy;\nvoid main() {').replace('#include <project_vertex>', '#include <project_vertex>\nmvPosition.xyz *= 1.0 + uBackBy / max(0.2, length(mvPosition.xyz)); gl_Position = projectionMatrix * mvPosition;'); }; };
  // see-through cloth (the White Emissary's veil): thicker and with a fine line where it turns away from the eye, as it is drawn
  const sheer = (f) => { f.transparent = true; f.depthWrite = false; f.side = THREE.DoubleSide; f.onBeforeCompile = (h) => {
    h.vertexShader = h.vertexShader.replace('void main() {', 'varying vec3 vSheer;\nvoid main() {').replace('#include <project_vertex>', '#include <project_vertex>\nvSheer = mvPosition.xyz;');
    h.fragmentShader = h.fragmentShader.replace('void main() {', 'varying vec3 vSheer;\nvoid main() {').replace('#include <opaque_fragment>', 'float tn = 1.0 - abs(dot(normalize(cross(dFdx(vSheer), dFdy(vSheer))), normalize(vSheer))); diffuseColor.a = min(1.0, diffuseColor.a + 0.5 * smoothstep(0.55, 0.98, tn)); outgoingLight = mix(outgoingLight, vec3(0.42, 0.39, 0.47), 0.8 * smoothstep(0.86, 0.98, tn));\n#include <opaque_fragment>'); }; };
  // (the White Emissary) her drawing turns into a cool shadow towards every edge, which is what makes the cloth round: the same here, by how far it turns from the eye
  const turning = (f) => { f.onBeforeCompile = (h) => {
    h.vertexShader = h.vertexShader.replace('void main() {', 'varying vec3 vTurnN, vTurnV;\nvoid main() {').replace('#include <project_vertex>', '#include <project_vertex>\nvTurnN = transformedNormal; vTurnV = -mvPosition.xyz;');
    h.fragmentShader = h.fragmentShader.replace('void main() {', 'varying vec3 vTurnN, vTurnV;\nvoid main() {').replace('#include <opaque_fragment>', 'outgoingLight *= mix(vec3(1.0), vec3(0.62, 0.66, 0.80), smoothstep(0.5, 0.95, 1.0 - abs(dot(normalize(vTurnN), normalize(vTurnV)))));\n#include <opaque_fragment>'); }; };
  const flats = new Map();
  function flat(root) {
    root.traverse((o) => {
      if (!o.isMesh) return;
      const m = o.material;
      if (!flats.has(m)) { const f = new THREE.MeshBasicMaterial({ name: m.name, map: m.map, color: m.color, side: m.side }); if (m.transparent) sheer(f); else if (/Ink/.test(m.name) && root.userData.deepInk) deep(f, root.userData.turning ? 0.01 : 0.022); else if (root.userData.turning && o.isSkinnedMesh && m.map && !/^Hands/.test(m.name)) turning(f); flats.set(m, f); }
      o.material = flats.get(m); if (o.material.map) o.material.map.anisotropy = maxAniso;
    });
  }
  function update(p, yaw, pitch, dt) {
    const e = p.e, c = p.c; if (e.seized) { e.move = e.kick > 0.3 ? 'run' : 'stand'; if (e.kick > 0.3) ctx.stepCycle(e, e.kick * dt, true, dt); p.hit = null; p.once = p.greet = ''; }      // (in a titan's fist: their legs kick)
    p.root.position.set(e.x, e.other ? -sunk(e.x, e.y) : (e.up || 0) - (e.z || 0), e.y);                                   // (release 98) on the plain floor
    if (p.sprite) {
      // (release 83, the owner: "Walls and furnitures shouldnt be passable") the picture stands UPRIGHT at the player's
      // feet, turned to the camera, and stretched by 1 / cos(pitch) so it looks the same height on screen as a picture
      // leaning back to face a camera looking down. Release 82 leaned it back and pulled it towards the camera so the
      // wall behind could not cut it - which drew the player over the table, bed or wall in front of them, as if they
      // walked through it. Upright, it sits at its true depth: what is in front covers it (the see-through tube and the
      // silhouette take care of that), and it can never reach into the wall behind.
      const st = 1 / Math.max(0.36, Math.cos(Math.min(1.2, Math.max(0, pitch))));
      for (const m of [p.sprite]) {
        m.position.set(0, e.z || 0, 0); m.scale.set(1, st, 1); m.rotation.y = yaw; m.rotation.x = 0;
      }
      // the facing seen from the camera: right of the screen, and towards the camera ("down" on the sheet)
      const fx = Math.cos(e.face), fz = Math.sin(e.face), right = fx * Math.cos(yaw) - fz * Math.sin(yaw), toward = fx * Math.sin(yaw) + fz * Math.cos(yaw);
      const dir = dirOfAngle(Math.atan2(toward, right)), fr = frameOf(c, dir, e.move, e.t, (pitch * 180) / Math.PI, e.cyc);
      const key = `${fr.sx}|${fr.sy}|${fr.flip}`;
      if (key !== p.key) {
        p.key = key; const x = p.cx; x.clearRect(0, 0, p.cv.width, p.cv.height); x.save();
        if (fr.flip) { x.translate(p.cv.width, 0); x.scale(-1, 1); }
        x.drawImage(c.img, fr.sx, fr.sy, fr.sw, fr.sh, 0, 0, p.cv.width, p.cv.height); x.restore(); p.tex.needsUpdate = true;
      }
    }
    if (p.model) {
      if (p.warp) warping(p, dt);
      p.model.position.y = e.z || 0; // (release 104) it turns round, quickly, rather than flipping
      const turned = skill.face(p, dt, p === people[0]), to = Math.atan2(Math.cos(e.face + turned), Math.sin(e.face + turned));
      if (p.yaw == null) p.yaw = to; else { const w = 22, d = -Math.atan2(Math.sin(to - p.yaw), Math.cos(to - p.yaw)), ex = Math.exp(-w * dt), q = ((p.yawV || 0) + w * d) * dt; p.yawV = ((p.yawV || 0) - w * q) * ex; p.yaw += (d + q) * ex - d; }
      p.model.rotation.y = p.yaw;
      body.before(p); body.steel(p, dt); felis.before(p); if (p.c.id === 'yuna') yuna.before(p); if (ROBED.test(p.c.id)) robes.before(p); if (p.c.id === 'kaede') kaede.before(p); if (p.c.id === 'ray') volt.before(p); skill.before(p); basic.before(p); taurion.before(p); play(p, dt); body.update(p, dt); faceNow(p, dt); if (p.head) head.update(p.head, stage && stage.p === p ? sCam : camera); const game = !(stage && stage.p === p); if (game) skill.update(p, dt); basic.update(p, dt); if (p.c.id === 'kaede' && p.body && p.acts) kaede.update(p, dt, LASER); if (game) skill.after(p, dt); if (p.c.id === 'taurion') { taurion.after(p, dt); growing(p, dt); }
      if (p.c.id === 'reaper') { reaper.update(p, dt, stage && stage.p === p ? sCam : camera, skill.scythe(p)); if (!(stage && stage.p === p)) basic.bag(p, dt, camera); } else if (p.c.id === 'felis') felis.update(p, dt, stage && stage.p === p ? sCam : camera); else if (p.c.id === 'yuna') { yuna.update(p, dt, stage && stage.p === p ? sCam : camera); if (game) angel.update(p, dt); } else if (ROBED.test(p.c.id)) { robes.update(p, dt, stage && stage.p === p ? sCam : camera); if (game && !inLobby && !p.ally) shades.update(p, dt); } else if (p.c.id === 'ray' && p.acts) { if (game) volt.update(p, dt); kairi.update(p, dt, game ? camera : sCam, volt.hot(p), game ? volt.lit(p) : null); }
      if (p.down) { falls.back(p); if (game) falls.lay(p); }
    }
  }
  // whom else they can go for and take up: the practice enemy, and the shadows that this game itself moves (the player's own, and hers)
  const wildPrey = () => { const l = [], st = ctx.enemy() && ctx.enemy().st; if (enemy && enemy.done && enemy.root.parent && st) l.push({ k: 'enemy', p: enemy, e: enemy.e, out: st.hp <= 0, hp: () => st.hp, hurt: (d) => ctx.onHit('enemy', d), set: (h) => { st.hp = Math.max(0, h); st.hurtT = 0; st.show = 4; }, hold: () => { st.stun = Math.max(st.stun, 0.2); st.push = null; } });
    if (shades) for (const s of shades.all()) if (s.mine && !s.over && s.p.done && s.p.root.parent && s.t > 0.6 && (s.by === people[0] || s.by === enemy)) l.push({ k: `${s.k}${s.by === enemy ? 'e' : ''}`, p: s.p, e: s.e, out: s.hp <= 0, fade: true, hp: () => s.hp, hurt: (d) => shades.hurt(s.by, s.kind, d), set: (h) => { s.hp = Math.max(0, h); s.show = 4; } });
    for (const p of crowd.values()) if (p.done && p.root.parent) { const o = listed.find((o) => o.k === p.k); l.push({ k: `p${p.k}`, n: p.k, net: true, ai: !!(o && o.ai), p, e: p.e, out: !!p.e.dead, hp: () => (o ? o.hp : 100), hurt: () => {}, set: () => {} }); } return l; };      // (the other players: a titan is the same for all. `ai`: an AI plays them, who has no game of its own to be struck in: the one that leads the titan tells the server of it)
  // handed to the graphics card before it is needed: its paint, its shaders, and itself, drawn once far under the ground
  const settle1 = async (root) => { root.traverse((o) => { if (o.isMesh && o.material.map) renderer.initTexture(o.material.map); }); await compiled(root, camera, scene).catch(() => {}); const y = root.position.y, inIt = !!root.parent; root.position.y = -400; root.updateMatrixWorld(true); scene.add(root); const off = []; root.traverse((o) => { if (o.isMesh && o.frustumCulled) { o.frustumCulled = false; off.push(o); } }); renderer.render(scene, camera); for (const o of off) o.frustumCulled = true; if (!inIt) scene.remove(root); root.position.y = y; };      // (out of sight, down there: without this nothing of it was drawn, and all of it was handed over at its first step into the picture)
  // (the owner, 13 Dec 2026) everybody who is on the battle map from the start, made ready while it opens: the titans, the practice enemy and her shadows, the teammate. Nothing is unpacked later, in the middle of a run
  let all0 = null; const everybody = () => all0 || (all0 = (async () => { await titans.ready(rest); await creeps.ready(rest); for (const c of [ctx.npc && ctx.chars.find((x) => x.id === 'emissary'), NEAR === 5 ? null : pal]) if (c && c.model) { try { await rest(); const { scene: o } = await model(c.model); await rest(); flat(o); await settle1(o); } catch (err) { console.error(err); } } await rest(); if (ctx.npc) await fetchShades(rest); })());      // (Emisari and her shadows only where she stands to be practised on: ?npc. Whoever plays her brings them)
  // (begun in the lobby, a piece at a time, whenever the player has stood still a moment; on the way into the battle, `hurry`, all at once)
  let hurry = false, waited = 0; const rest = () => (hurry || !inLobby ? Promise.resolve() : new Promise((ok) => { let still = 0; const look = () => { still = P.move === 'stand' ? still + 1 : 0; if (hurry || still > 4) ok(); else setTimeout(look, 150); }; look(); }));
  titans = createTitans({ pass: (x, y, X, Y) => !ctx.war || !ctx.war() || ctx.war().pass(x, y, X, Y, -1), open: (x, y) => !ctx.war || !ctx.war() || ctx.war().open(x, y, -1), THREE, scene, W, P, model, flat, shadow, clearTo, sound: ctx.sound, others: wildPrey, me: () => people[0], onSeize: ctx.onSeize, onDrain: ctx.onDrain, toll: ctx.toll, warm: settle1, onHurt: ctx.onMine, onShove: ctx.onShove, phone: matchMedia('(pointer: coarse)').matches, field: () => !inLobby });
  creeps = createCreeps({ THREE, scene, W, phone: matchMedia('(pointer: coarse)').matches, mine: () => (ctx.mySide ? ctx.mySide() : 0), sound: ctx.sound, warm: settle1 });
  const head = createHead({ THREE });
  const body = createBody({ THREE }), CUT = /^attack_(cut\d|draw|dash\d|leap\d|heavy|poise|omni)/;      // (release 125) Russ Guy1's: static/draft-body.js, and his sword's moves
  const falls = createFalls({ THREE, W, model, bases: ctx.bases, onLand: (p, hard, n) => { const s = ctx.sound(); if (s) s.at(hard > 0.8 ? 'slam' : n === 1 ? 'hit_ground' : 'land_rock', p.e.x, p.e.y, 0.25 + 0.55 * hard * (p.c.id === 'taurion' ? 1.4 : 1)); } });
  let people = [];
  // (release 120) somebody to aim at: stood still, ahead of where the game starts. (the owner, 13 Dec 2026) Nobody now: the practice enemy, Emisari, stands there (static/draft-enemy.js)
  // (release 135) a teammate, for Felis to heal
  const pal = ctx.chars.find((c) => c.id === 'reaper'); let mate = null;
  function showMate() { if (!pal) return; if (NEAR === 5 && !/^(felis|yuna)$/.test(P.c.id)) { if (mate && mate.root.parent) scene.remove(mate.root); return; }      /* (a phone has enough to draw: there only for who heals) */ if (!mate) { mate = person({ c: pal, x: BASES[0].x - 2.1, y: BASES[0].y - BASES[0].way * 9.6, z: 0, face: Math.PI / 2, move: 'stand', t: 0, cyc: 0, floor: 0, other: true }); mate.k = 'mate'; } if (mate.done && !mate.root.parent) scene.add(mate.root); }
  // (release 123) somebody who fights back (static/draft-enemy.js); she comes once everything else is there
  let enemy = null; const HERS = 99999999;      // (her shadows' number, where another player's have theirs)
  function showEnemy() { const E = ctx.enemy(); if (!E) return; if (!enemy) { enemy = person(E.e); enemy.k = 'enemy'; enemy.no = HERS; } if (enemy.done) fetchShades(); if ((P.down || E.st.hp <= 0) && shades.list(enemy).length) shades.put(enemy);      /* (whoever she beat gets up with nobody round them; beaten, hers go too) */ if (enemy.done && !enemy.root.parent) scene.add(enemy.root); }
  // on a phone the practice team mate, who only stands there, is moved on every fourth picture (all of it at once); hit, hauled or doing something, every one
  function awake(p, dt) { p.owed = (p.owed || 0) + dt; if (NEAR !== 5 || p !== mate || p.once || p.greet || p.hit || hauls.has(p) || (p.hpWas != null && p.e.hp !== p.hpWas)) return true; p.lag = ((p.lag || 0) + 1) % 4; return !p.lag || !p.since2 && (p.since2 = 1); }
  // (release 108) the other players' characters (static/draft-net.js): the nearest few, the rest when they come closer
  const crowd = new Map(), NEAR = matchMedia('(pointer: coarse)').matches ? 5 : 9;
  function away(p) { drop(p); kaede.put(p); skill.put(p); basic.put(p); angel.put(p); if (!p.ally) shades.put(p); volt.put(p); kairi.put(p); p.gone = true; if (p.model) p.model.traverse((o) => { if (o.isSkinnedMesh) o.skeleton.dispose(); }); }
  // (release 170) in the lobby somebody new is made ready before they are seen, one picture at a time and their drawing programs beside, so that nothing stops as they come in
  const loaded = new WeakSet(), APPLE = /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Safari/.test(navigator.userAgent) && !/Chrome|Android/.test(navigator.userAgent)); let busyPic = false;
  const picsOf = (p) => { const l = new Set(p.c.id === 'russguy' ? body.pics.values() : []); p.root.traverse((o) => { for (const m of o.material ? [].concat(o.material) : []) { for (const k of ['map', 'alphaMap']) if (m[k]) l.add(m[k]); if (m.uniforms) for (const u of Object.values(m.uniforms)) if (u && u.value && u.value.isTexture) l.add(u.value); } }); if (p.mood && p.mood.u) for (const u of Object.values(p.mood.u)) if (u && u.value && u.value.isTexture) l.add(u.value); return l; };
  // (on a phone: whoever comes back after a while has their pictures first)
  const whole = (p) => { if (!slim || slim.ready(picsOf(p), renderer)) return true; p.owing = p.owing || performance.now(); return performance.now() - p.owing > 8000; };
  function ready1(p) {
    if (p.sprite || p.fit === 2) return true; if (p.fit === 1 || !whole(p)) return false;
    if (!p.pics) {
      if (!p.since) {
        p.since = performance.now(); try { update(p, view.yaw, view.pitch, 1 / 60); } catch (err) { console.error(err); }      // (the hair and faces some have are made the first time they move)
      }
      const l = picsOf(p);
      p.pics = [...l].filter((t) => !loaded.has(t));
    }
    if (busyPic) return false;      // (one a picture, whoever it is for)
    const late = performance.now() - p.since > 6000, i = p.pics.findIndex((t) => t.image || late);
    if (i >= 0) {
      busyPic = true; const t = p.pics.splice(i, 1)[0], im = t.image; if (!im) return false; loaded.add(t);
      if (im.decode && im.complete !== undefined) { p.fit = 1; const put = (bmp) => { if (bmp) t.image = bmp; if (bmp && slim) bmp.way = im.way || { src: im.src, most: 0 }; renderer.initTexture(t); if (bmp && !slim) { t.image = im; bmp.close(); } p.fit = 0; }; (APPLE || t.flipY ? im.decode().then(() => null) : createImageBitmap(im, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' })).then(put, () => put(null)); } else renderer.initTexture(t);      // (a picture is opened beside the game before it is handed over)
      return false;
    }
    if (p.pics.length) return false;
    p.fit = 1; const done = () => { p.fit = 2; }; compiled(p.root, camera, scene).then(done, done); return false;
  }
  let listed = []; function showOthers(list) {
    busyPic = false; listed = list;
    const d = (o) => Math.hypot(o.e.x - P.x, o.e.y - P.y), near = [...list].sort((a, b) => d(a) - d(b)).slice(0, NEAR), here = new Set(near.map((o) => o.k));
    for (const o of list) o.shown = false;
    for (const [k, p] of crowd) if (!here.has(k)) { away(p); crowd.delete(k); }
    for (const o of near) {
      let p = crowd.get(o.k);
      if (p && (p.c !== o.e.c || p.size !== o.e.c.size || p.e !== o.e || (!p.done && !p.c.model && ready(p.c.img)))) { away(p); p = null; }
      if (!p) { p = person(o.e, inLobby); p.k = o.k; crowd.set(o.k, p); }
      if (p.done && !p.root.parent && (inLobby ? ready1(p) : whole(p))) scene.add(p.root);
      if (o.greet === 'heal') { o.greet = ''; heal.start(p, 5); }
      if (/^charm_/.test(o.greet || '')) { if (p.done && !inLobby) auras.charm(p, o.greet.slice(6)); o.greet = ''; }      // (18 Dec 2026: the charm on their boots, static/draft-shop.js)
      if (/^(retreat|arrived)$/.test(o.greet)) { const G = guardOf(), s = ctx.side && ctx.side(o.k) === 'foe' ? 1 - ((ctx.war && ctx.war() && ctx.war().side()) || 0) : (ctx.war && ctx.war() && ctx.war().side()) || 0; if (G) { if (p.going) p.going.l.stop(); p.going = null; if (o.greet === 'retreat') p.going = { l: G.pillar(p.e.x, p.e.z || 0, p.e.y, 5, s), x: p.e.x, y: p.e.y, t: performance.now() }; else G.arrive(p.e.x, p.e.z || 0, p.e.y, s); } o.greet = ''; }
      if (p.going) { const g = p.going, t = performance.now() - g.t; if (t < 400) { g.x = p.e.x; g.y = p.e.y; g.l.move(p.e.x, p.e.z || 0, p.e.y); } if (t > 5600) p.going = null; else if (o.e.dead || o.hp < p.hpWas || /^attack/.test(o.greet || '') || Math.hypot(p.e.x - g.x, p.e.y - g.y) > 0.4) { g.l.stop(); p.going = null; } }      // (their recall is off: so is its light)
      if (p.done) auras.set(p, inLobby || o.e.dead ? 0 : o.bf || 0);
      if (o.slowed) { o.slowed = false; heldBack.start(p, slowing('reaper')); }
      if (o.hp > p.hpWas && !inLobby && BASES.some((q) => seen(q, o.e.x, o.e.y)[0] < FOOT)) heal.start(p, 1);      // (the owner, 14 Dec 2026: their own base heals them)
      if (o.hp < p.hpWas) { heal.stop(p); if (p.c.id === 'taurion' && p.done) taurion.struck(p); } p.hpWas = o.hp; if (!(o.hp > 0)) volt.calm(p); if (o.e.dead) { o.greet = ''; heal.stop(p); }
      if (o.greet === 'swap') { o.greet = ''; if (p.done && o.e.c.id === 'emissary') shades.flit(p); }      // (she changes places with her shadow)
      if (inLobby && /^(attack_|heal|swap)/.test(o.greet)) o.greet = '';      // (what they did last in a battle)
      if (p.done && o.greet) { p.greet = o.greet; o.greet = ''; }
      if (o.e.c.id === 'emissary') { fetchShades(); if (slim && !p.called) { p.called = true; slim.again(/shade_/, renderer); } } shades.follow(p, o.k, inLobby ? [] : o.sh || []);
      o.shown = p.done && !!p.root.parent;
    }
  }
  // (the owner, 14 Dec 2026: "make sure that the arena is full ready") everybody near who should be here (`many`, with the player), their pictures and shadows; all of the place handed to the graphics card, seen or not;
  // and then the game running smoothly. `most`: not longer than this for anybody who doesn't come
  // every effect that waits unseen for its first use (slashes, rings, bolts, bursts), drawn once: the first blow is as smooth as the second. Not the people (they are many, and their pictures big)
  const BIGGEST = 1024; function rehearse() {
    const shown = [], culled = [], kept = []; const person = new Set([...people, ...crowd.values()].filter(Boolean).map((p) => p.root)); if (next) person.add(next.root);
    const heavy = (o) => { for (const m of [].concat(o.material || [])) for (const t of [m.map, m.alphaMap]) if (t && t.image && Math.max(t.image.width || 0, t.image.height || 0) > BIGGEST && !renderer.properties.get(t).__webglTexture) return true; return false; };
    const walk = (o, seen) => { if (person.has(o) || o.isLight) return; const v = seen && o.visible; if (!v && (o.isSkinnedMesh || ((o.isMesh || o.isSprite) && heavy(o)))) { if (o.visible) { o.visible = false; kept.push(o); } return; } if (!o.visible) { o.visible = true; shown.push(o); } if (!v && o.frustumCulled) { o.frustumCulled = false; culled.push(o); } for (const c of [...o.children]) walk(c, v); };
    for (const o of [...scene.children]) walk(o, true);
    try { renderer.render(scene, camera); } catch (err) { console.error(err); } finally { for (const o of shown) o.visible = false; for (const o of culled) o.frustumCulled = true; for (const o of kept) o.visible = true; }
    rehearsed = shown.length;
  }
  let rehearsed = 0, beats = [], beaten = 0; async function settled(say = () => {}, { many = 1, most = 20000 } = {}) {
    const t0 = performance.now(), wait = (ms) => new Promise((ok) => setTimeout(ok, ms)), late = (ms) => performance.now() - t0 > ms;
    for (;;) {
      const p = people[0], me = isNow(p) && p.done && whole(p), near = listed.slice().sort((a, b) => Math.hypot(a.e.x - P.x, a.e.y - P.y) - Math.hypot(b.e.x - P.x, b.e.y - P.y)).slice(0, NEAR), all = Math.max(near.length, Math.min(many - 1, NEAR)), n = near.filter((o) => { const q = crowd.get(o.k); return q && q.c === o.e.c && q.done && q.root.parent; }).length;
      say(0.6 * ((me ? 1 : 0) + n) / (1 + all), n < all ? 'Waiting For Players' : ''); if ((me && n >= all) || late(most)) break; await wait(80);
    }
    if ([people[0], ...crowd.values()].some((p) => p && p.c.id === 'emissary')) await Promise.race([fetchShades(), wait(8000)]); say(0.7, '');
    // (drawn once, whichever way the camera looks: nothing is handed over for the first time in the middle of a fight)
    try { await Promise.race([compiled(scene, camera), wait(6000)]); const off = []; scene.traverseVisible((o) => { if ((o.isMesh || o.isLine || o.isPoints) && o.frustumCulled) { o.frustumCulled = false; off.push(o); } }); try { renderer.render(scene, camera); } finally { for (const o of off) o.frustumCulled = true; } rehearse(); } catch (err) { console.error(err); }
    if (titans && !inLobby) await Promise.race([titans.prepare(), wait(6000)]).catch((err) => console.error(err));
    say(0.85, ''); beats = []; const t1 = performance.now(); while (performance.now() - t1 < 5000) { await wait(60); const l = beats.slice(-12); if (l.length === 12 && l.every((d) => d < 50)) break; say(0.85 + 0.14 * Math.min(1, (performance.now() - t1) / 2500), ''); } say(1, '');
  }
  // (release 101) the character picked takes over once its model or picture is loaded; until then the old one stays
  const isNow = (p) => p && !p.stale && p.c === P.c && p.size === P.c.size;
  let hidden = false, next = null, readyNow; const firstReady = new Promise((ok) => { readyNow = ok; });
  function drop(p) { scene.remove(p.root); if (p.sprite) { p.sprite.geometry.dispose(); p.sprite.material.dispose(); p.tex.dispose(); } }
  function makePeople() {
    if (isNow(people[0])) { if (next) { drop(next); next = null; } return; }
    if (!isNow(next) || (!next.done && !P.c.model && ready(P.c.img))) { if (next) drop(next); next = person(P); }
    const im = !P.c.model && P.c.img;
    if (im && im.complete && im.naturalWidth === 0) next.failed = true;
    if (next.failed && !next.told) { next.told = true; readyNow(); ctx.onFail(P.c); }
    if (!next.done || (next.model && !whole(next))) return;
    people.forEach(away); if (next.c.id === 'emissary') { fetchShades(); if (slim) slim.again(/shade_/, renderer); } people = [next]; scene.add(next.root); next.root.visible = !hidden; next = null; readyNow(); ctx.onShow(people[0].c, GREETS.filter((g) => people[0].acts && people[0].acts[g]), people[0].mood ? people[0].mood.names : [], (n) => !!(people[0].acts && (n === 'neutral' || people[0].acts['feel_' + n])), people[0].acts && people[0].acts.attack_cut1 ? 'cuts' : !!(people[0].acts && (people[0].acts.attack_slash || people[0].acts.attack_shear1 || people[0].acts.attack_fan || people[0].acts.attack_volt)));
  }
  makePeople();

  // ------------------------------------------------------------------ the camera: turned by dragging, Q and E; zoomed by pinching or the wheel
  // (release 82) the camera rig (draft-camera.js, Indoor Camera Tutorials IC01-IC10): presets by room, smooth moves,
  // collision; `cam` stays as the old handle (yaw, pitch, dist: the player's outdoor view; setting them moves at once)
  const rig = createCameraRig({ W, P, M: 0.68, camera, opt, aloft });
  const cam = {
    get yaw() { return rig.yaw; }, set yaw(v) { rig.snap({ yaw: v }); },
    get pitch() { return rig.user.pitch; }, set pitch(v) { rig.snap({ pitch: v }); },
    get dist() { return rig.user.dist; }, set dist(v) { rig.snap({ dist: v }); },
  };
  const el = renderer.domElement, pts = new Map(); let pinch0 = 0, moved = 0, pinched = false, axis = null, sx = 0, sy = 0, gIn = false;
  // (release 89) the input goes only to the controller in use: outdoors, the player's camera; indoors, nothing (the room
  // camera is fixed: no pinch, no swipe, no wheel, no Q/E). A touch that began indoors stays dead until every finger lifts.
  // one finger or the mouse turns the camera (after a few pixels, so a tap never jolts it); two fingers pinch to zoom
  // (release 153, the owner: the screen zoomed in by itself and would not go back) a pinch is two fingers put on the picture together, with neither thumb on the joystick or a
  // button. Any other second finger only turns the camera, and a finger whose lifting the phone never told of is forgotten
  let turner = null, downAt = 0; const lift = () => { pts.clear(); pinch0 = 0; pinched = false; turner = null; };
  const onDown = (e) => {
    if (e.isPrimary || e.pointerType === 'mouse') lift();
    if (pts.size === 0) gIn = rig.indoor; pts.set(e.pointerId, [e.clientX, e.clientY]); try { el.setPointerCapture(e.pointerId); } catch (_) { /* gone already */ }
    const now = performance.now(), two = pts.size === 2 && now - downAt < 350 && moved < 12 && !opt.hands; downAt = now; moved = 0; axis = null; sx = sy = 0;
    if (two) { pinched = true; turner = null; const [a, b] = [...pts.values()]; pinch0 = Math.hypot(a[0] - b[0], a[1] - b[1]); } else if (!pinched) turner = e.pointerId;
  };
  const onMove = (e) => {
    if (!pts.has(e.pointerId)) return;
    const [px, py] = pts.get(e.pointerId); pts.set(e.pointerId, [e.clientX, e.clientY]);
    if (gIn || rig.indoor) return;
    // (release 83) one finger moves the camera (after a few pixels, so a tap never jolts it) - but not the finger left
    // down after a pinch, until every finger is lifted
    // (the owner, 3 Dec 2026: "making the swipe controls strictly directional") the swipe's main direction is found over
    // its first 10 pixels and kept until the finger lifts: within 35 degrees of level it only turns the camera left or
    // right, within 35 degrees of upright it only moves it up or down; only a clear diagonal (35-55 degrees) moves both
    // (release 156, the owner: "The Attacks buttons are now the only control used to adjust both vertical and horizontal camera angles. Keep zooming in and zooming out
    // available on screen") a finger on the picture no longer turns it (only the mouse does, on a computer); two fingers still zoom
    if (e.pointerId === turner && !pinched) {
      const dx = e.clientX - px, dy = e.clientY - py; sx += dx; sy += dy; moved = Math.hypot(sx, sy); if (e.pointerType !== 'mouse') return;
      if (!axis && moved > 10) { const a = Math.atan2(Math.abs(sy), Math.abs(sx)) * 180 / Math.PI; axis = a < 35 ? 'h' : a > 55 ? 'v' : 'd'; }
      if (axis) rig.rotate(axis === 'v' ? 0 : dx, axis === 'h' ? 0 : dy);
    }
    else if (pts.size === 2 && pinch0) { const [a, b] = [...pts.values()], d = Math.max(1, Math.hypot(a[0] - b[0], a[1] - b[1])); rig.zoom(pinch0 / d); pinch0 = d; }
  };
  const onUp = (e) => { pts.delete(e.pointerId); if (e.pointerId === turner) turner = null; if (pts.size < 2) pinch0 = 0; if (pts.size === 0) lift(); };
  const onWheel = (e) => { e.preventDefault(); if (!rig.indoor) rig.zoom(e.deltaY > 0 ? 1.1 : 0.9); };
  const noTouch = (e) => { if (!e.touches.length) lift(); };
  const held = new Set();
  const onKey = (e) => { const k = (e.key || '').toLowerCase(); if (k === 'q' || k === 'e') { if (e.type === 'keydown' && !(e.target instanceof HTMLInputElement)) held.add(k); else held.delete(k); } };
  el.addEventListener('pointerdown', onDown); el.addEventListener('pointermove', onMove); el.addEventListener('pointerup', onUp); el.addEventListener('pointercancel', onUp); el.addEventListener('lostpointercapture', onUp); for (const ev of ['touchend', 'touchcancel']) addEventListener(ev, noTouch, { passive: true }); addEventListener('blur', lift);
  el.addEventListener('wheel', onWheel, { passive: false }); addEventListener('keydown', onKey); addEventListener('keyup', onKey);
  el.style.touchAction = 'none';

  // ------------------------------------------------------------------ the grid, the character
  function refresh() {
    grid.visible = !!opt.grid && !inLobby;
    makePeople();
  }
  refresh();
  let view = { yaw: 0, pitch: 0.42 };
  // (release 170) in the lobby: whoever isn't in view isn't animated, and those far off a little less often
  const cone = new THREE.Frustum(), coneM = new THREE.Matrix4(), ball = new THREE.Sphere();
  function inView(p, dt) {
    p.owed = Math.min(0.25, (p.owed || 0) + dt); const e = p.e; p.root.position.set(e.x, 0, e.y); ball.center.set(e.x, (e.z || 0) + tall(p) * 0.6, e.y); ball.radius = tall(p) * 1.1;
    const v = p.root.visible = cone.intersectsSphere(ball); if (!v) return false; const d = camera.position.distanceTo(ball.center); return p.owed >= (d > 9 ? 1 / 20 : d > 5 ? 1 / 30 : 0) - 0.004;
  }

  // (13 Dec 2026) a fountain is being destroyed: everybody sees it, from over its front stairs, the view going slowly round
  const filmQ = new THREE.Quaternion(), filmP = new THREE.Vector3(), filmM = new THREE.Matrix4(), filmT = new THREE.Vector3(); let filmK = 0;
  function filmed(dt) {
    const w = ctx.war && !inLobby ? ctx.war() : null, f = w && w.film(); filmK = f ? Math.min(1, filmK + dt / 0.7) : 0; if (!f) return; const k = filmK * filmK * (3 - 2 * filmK), a = -0.5 + f.t * 0.10, r = 17.5 - Math.min(3, f.t * 0.6), b = f.b;
    filmP.set(b.x + Math.sin(a) * r, 8.6, b.y + b.way * Math.cos(a) * r); filmT.set(b.x, 4.2, b.y); if (f.t > 1.5 && f.t < 2.6) { const s = 0.35 * (1 - (f.t - 1.5) / 1.1); filmP.x += (Math.random() - 0.5) * s; filmP.y += (Math.random() - 0.5) * s; }
    filmM.lookAt(filmP, filmT, camera.up); filmQ.setFromRotationMatrix(filmM); if (k < 1 && camera.position.distanceTo(filmP) < 60) { camera.position.lerp(filmP, k); camera.quaternion.slerp(filmQ, k); } else { camera.position.copy(filmP); camera.quaternion.copy(filmQ); }
  }
  // what guards the bases (static/draft-guard.js), once they are there
  let guarding = null; function guardOf() { if (!guarding && floor3 && floor3.bases.on) guarding = createGuard({ THREE, scene: meadow, bases: floor3.bases.all, camera, W, noise: (n, x, y, v) => { const s = ctx.sound(); if (s) s.at(n, x, y, v); } }); return guarding; }
  function resize(w, h) { renderer.setSize(w, h); camera.aspect = w / Math.max(1, h); camera.updateProjectionMatrix(); }
  function frame(dt) {
    { const t = performance.now(); beats.push(t - beaten); beaten = t; if (beats.length > 60) beats.shift(); }
    if (held.has('q') && !rig.indoor) rig.turn(dt * 1.8 * ((opt && opt.camSens) || 1));
    if (held.has('e') && !rig.indoor) rig.turn(-dt * 1.8 * ((opt && opt.camSens) || 1));
    view = rig.update(dt, null); filmed(dt); if (inLobby) { camera.updateMatrixWorld(); cone.setFromProjectionMatrix(coneM.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)); }
    makePeople(); stepHauls(dt);
    for (const p of people) if (p.root.visible) update(p, view.yaw, view.pitch, dt);
    reels(dt); if (!inLobby && !opt.match) showMate(); if (mate && mate.done) mate.e.z = W.heightAt(mate.e.x, mate.e.y); if (!inLobby && !opt.match) showEnemy(); const shown = [...crowd.values(), mate, enemy].filter((p) => p && p.done && p.root.parent); for (const p of shown) if (inLobby ? inView(p, dt) : awake(p, dt)) { update(p, view.yaw, view.pitch, p.owed || dt); p.owed = 0; }
    tidy(); titans.update(dt, isOpen && !inLobby && !opt.versus, camera); creeps.update(dt, isOpen && !inLobby && !opt.versus, camera);      /* (versus: a match's loading screen) */ if (inLobby && !all0 && NEAR !== 5 && people[0] && (waited += dt) > 3) everybody();      /* (a phone has no room for them in the lobby: there they come on the way into the battle) */
    if (grass && !inLobby) grass.update(people[0], view.yaw, shades.bodies().length ? [...shades.bodies(), ...shown] : shown);
    { const snd = ctx.sound(); if (snd) { snd.listen(P.x, P.y, view.yaw); for (const p of people) if (p.root.visible) snd.person(p, true); for (const p of shown) snd.person(p, false); } }      // (release 118)
    falls.bases(scene, !inLobby, ctx.mySide ? ctx.mySide() : 0, dt); if (!inLobby && floor3 && floor3.towers) floor3.towers.step(dt, { x: P.x, y: P.y, side: ctx.mySide ? ctx.mySide() : 0 });
    basic.step(dt); angel.step(dt); shades.step(dt, camera.position); volt.step(dt); heal.update(dt); heldBack.update(dt); if (people[0] && people[0].done) auras.set(people[0], inLobby || !ctx.bits ? 0 : ctx.bits()); auras.update(dt); warn.step(dt, inLobby ? [] : shown); titans.carry(dt);
    { const all = [people[0], ...shown].filter(Boolean); if (inLobby) trail.update(all, dt); /* (release 170) no powers in the lobby */ else { power.update(all.filter((p) => p.c.id !== 'reaper' && p.c.id !== 'russguy' && p.c.id !== 'felis' && p.c.id !== 'taurion' && p.c.id !== 'yuna' && p.c.id !== 'emissary' && p.c.id !== 'ray'), dt); sun.update(all, dt); crows.update(all, dt); trail.update(all, dt); taurion.update(all, dt); swords.update(all, dt); stepCats(all, dt); fury.update(all, dt); } }
    if (people[0] && opt.aiming) findMark(); stepBlows(dt); { const j = P.pounce, f = people[0] && people[0].c.id === 'felis' ? (j ? { x: j.to.who ? j.to.who.x : j.to.x, z: j.to.who ? j.to.who.y : j.to.y } : opt.aiming && opt.leap ? landing() : null) : null; skill.spot(f, dt, !!j); }
    if (inLobby) { if (lobby) lobby.update(dt, camera, renderer.domElement.height, P); } else if (backdrop) backdrop.update(camera); drawStage(dt);
    eased(); renderer.render(scene, camera);
    if (stage && stage.clear) { const g = renderer.getContext(); g.colorMask(false, false, false, true); g.clearColor(0, 0, 0, 1); g.clear(g.COLOR_BUFFER_BIT); g.colorMask(true, true, true, true); renderer.resetState(); }
  }
  // (release 126) one character from the waist up, in the menu, turned with a finger. Drawn in a corner of this same picture and copied over
  // to the menu's, before the world is drawn over it: no second 3D picture to keep in memory
  const LIVELY = { kaede: ['wave', 'happy_hair', 'feel_wink', 'happy_giggle', 'cheer', 'happy_swish', 'feel_proud', 'happy_hum'], reaper: ['bow', 'happy_hair', 'feel_thinking', 'happy_hum', 'feel_proud'], yuna: [], emissary: [], ray: [], felis: ['wave', 'happy_hair', 'feel_wink', 'happy_giggle', 'feel_happy', 'happy_tiptoe', 'cheer', 'happy_peek'], any: ['wave', 'bow', 'cheer'] };
  let stage = null; const sSize = new THREE.Vector2(), sScene = new THREE.Scene(), sCam = new THREE.PerspectiveCamera(24, 1, 0.1, 50);
  { const c = document.createElement('canvas'); c.width = 4; c.height = 128; const x = c.getContext('2d'), g = x.createLinearGradient(0, 0, 0, 128); for (const [at, k] of [[0, '#6f8fd0'], [0.45, '#b7b3e0'], [0.75, '#f0cbd0'], [1, '#f5dcc0']]) g.addColorStop(at, k); x.fillStyle = g; x.fillRect(0, 0, 4, 128); sScene.background = new THREE.CanvasTexture(c); sScene.background.colorSpace = THREE.SRGBColorSpace; }
  sScene.add(new THREE.HemisphereLight(0xffffff, 0xffffff, 2.2));
  // (Codex's painting: an evening valley) fitted as the menu's own picture of it is: filling the space, the mountains at the bottom
  let sBack = null; const coverBack = (a) => { const t = sBack, r = t ? t.image.width / t.image.height : 1; if (!t) return; if (a > r) { t.repeat.set(1, r / a); t.offset.set(0, 0); } else { t.repeat.set(a / r, 1); t.offset.set((1 - a / r) / 2, 0); } };
  function show(st) { if (st && !sBack) new THREE.TextureLoader().load('/static/draft-people/stage.webp?v=1', (t) => { t.colorSpace = THREE.SRGBColorSpace; sBack = t; sScene.background = t; }); if (stage && stage.p) { const p = stage.p; p.root.removeFromParent(); away(p); } stage = st; }
  function drawStage(dt) {
    if (!stage) return;
    const st = stage, cv = st.canvas, w = cv.clientWidth, h = cv.clientHeight; if (!w || !h) return;
    if (!st.p) st.p = person({ c: st.c, x: 0, y: 0, z: 0, face: Math.PI / 2, move: 'stand', t: 0, cyc: 0, floor: 0, other: true });
    const p = st.p; if (!p.done || !p.model) return;
    if (!p.root.parent) sScene.add(p.root);
    // (the owner: "make it with animation") one little move after another, a breath between them
    if (!st.list) { st.list = (LIVELY[st.c.id] || LIVELY.any).filter((k) => p.acts && p.acts[k]); st.n = 0; st.gap = 0.5; }
    if (!p.once && st.list.length && (st.gap -= dt) <= 0) { p.once = st.list[st.n++ % st.list.length]; st.gap = 1.6; if (p.mood) p.mood.holdT = 0; }
    p.still = 0; update(p, 0, 0, dt); p.root.position.set(0, 0, 0); p.root.rotation.y = st.yaw;
    // (release 176) from where their feet really are to the top of them, measured once: Taurion stood above the plate, his head cut off
    if (st.full && !st.ends) { const box = new THREE.Box3(), v = new THREE.Vector3(); p.root.updateMatrixWorld(true); p.root.traverseVisible((o) => { if (!o.isSkinnedMesh) return; const n = o.geometry.attributes.position.count; for (let i = 0; i < n; i += 5) box.expandByPoint(o.getVertexPosition(i, v).applyMatrix4(o.matrixWorld)); }); st.ends = box.isEmpty() ? [0, p.size] : [box.min.y, box.max.y]; }
    const k = renderer.getPixelRatio(), pw = Math.round(w * k), ph = Math.round(h * k), full = st.full && st.ends[1] - st.ends[0], tall = st.full ? Math.max(full * 1.16, p.size * 1.08) : p.size * 0.58, mid = st.full ? (st.ends[0] + st.ends[1]) / 2 : p.size * 0.75, bg = sScene.background; if (cv.width !== pw || cv.height !== ph) { cv.width = pw; cv.height = ph; }
    coverBack(w / h); sCam.aspect = w / h; sCam.position.set(0, mid, tall / 2 / Math.tan((12 * Math.PI) / 180)); sCam.lookAt(0, mid, 0); sCam.updateProjectionMatrix();
    renderer.getSize(sSize); renderer.setViewport(0, 0, w, h); renderer.setScissor(0, 0, w, h); renderer.setScissorTest(true); if (st.clear) { sScene.background = null; renderer.setClearColor(0, 0); } renderer.render(sScene, sCam); if (st.clear) { sScene.background = bg; renderer.setClearColor(0, 1); cv.getContext('2d').clearRect(0, 0, pw, ph); }
    cv.getContext('2d').drawImage(renderer.domElement, 0, renderer.domElement.height - ph, pw, ph, 0, 0, pw, ph);
    renderer.setScissorTest(false); renderer.setViewport(0, 0, sSize.x, sSize.y);
    if (!st.on) { st.on = true; st.ready(); }
  }
  // (release 120, the owner's circle) what everything flies at: in the middle of the screen, 35 % of the way down, the ground
  // seen there, or whoever stands there
  let springing = false; const ray = new THREE.Vector3(), REACH = 24, RANGE = 22, WAIST = 0.62;
  // how far off the mark can be for one of a character's attacks: as far as that attack goes; those that stop by themselves (her laser, his beam, the string, the cat) can be pointed as far as ever
  const markFar = (id, part) => { const r = reachOf(id, part); return /^(reaper (basic|second)|taurion second|emissary power)$/.test(`${id} ${part}`) ? RANGE : /^(kaede second|ray power|yuna second|felis power)$/.test(`${id} ${part}`) ? Math.max(RANGE, r) : r; };
  // (the owner, 14 Dec 2026: "change the aim or target mark from white to green if its in range or can be hit by the attack") is whoever the mark is on near enough for the attack in hand, and somebody it can do something to?
  function canHit() {
    const q = mark.who, p = people[0]; if (!q || !p || !q.root || !q.root.parent || sideOf(q) === 'mate') return false; const id = p.c.id, part = /^(russguy|taurion)$/.test(id) ? 'power' : opt.leap ? 'second' : opt.part || 'basic', d = Math.hypot(q.e.x - P.x, q.e.y - P.y);
    if (id === 'yuna' && part !== 'basic') return !/^[sb]\d/.test(q.k) && d < reachOf(id, part); if (id === 'felis' && part === 'power') return d < reachOf(id, part);
    return id === 'emissary' && part === 'power' ? true : d - fat(q) < reachOf(id, part) + (id === 'reaper' && part !== 'power' ? 0 : 0.7);
  }
  function findMark(given) {
    const part = given || opt.part || 'basic';
    camera.updateMatrixWorld(); const o = camera.position, d = ray.set(0, 0.3, 0.5).unproject(camera).sub(o).normalize();
    const flat = Math.hypot(d.x, d.z) || 1e-6, from = Math.hypot(o.x - P.x, o.z - P.y) + 0.6, first = Math.min(6, from); let s = first, who = null;
    // (release 144, the owner: "The hit mark should actually go to the ground its pointing ... If pointing the sky or far from range it wont work") the very spot
    // of ground that is seen there; the sky, or ground further off than RANGE, is out of reach (the samurai's own, as it was)
    const own = people[0] && /^(russguy|taurion)$/.test(people[0].c.id), over = (k) => { const x = o.x + d.x * k, z = o.z + d.z * k; return o.y + d.y * k - (own ? W.heightAt(x, z) + WAIST : W.heightAt(x, z)); }, off = (k) => Math.hypot(o.x + d.x * k - P.x, o.z + d.z * k - P.y);
    const id = people[0] ? people[0].c.id : '', set = own, most = own ? reachOf(id, 'power') : springing || (opt.leap && id === 'felis') ? reachOf('felis', 'second') : markFar(id, part); let land = false; for (; own && !set ? s < REACH + Math.max(0, from - 3.8) : s < 60 && (off(s) <= most || s < from); s += 0.1) if (over(s) <= 0) { land = true; break; }
    if (!own && land && s > first) { let a = s - 0.1, b = s; for (let i = 0; i < 6; i++) { const m = (a + b) / 2; if (over(m) <= 0) b = m; else a = m; } s = b; }
    // (the owner, 12 Dec 2026) Yuna's finds her own side too (`mark.pal`: her angel goes to them), and takes a little less care
    const nurse = people[0] && people[0].c.id === 'yuna', wide = nurse ? 0.44 : 0.34, at1 = (people[0] && (people[0].greet || (people[0].hit && people[0].hit.mv))) || '', kin = nurse && (given ? given === 'power' : !/^attack_/.test(at1) || at1 === 'attack_power') ? friends() : [];      /* (only her angel goes to her own side: while her scissors or her string go, the mark is on nobody of hers) */ for (const p of [...foes(), ...kin]) { const e = p.e, t = ((e.x - o.x) * d.x + (e.y - o.z) * d.z) / (flat * flat), y = o.y + d.y * t - (e.z || 0); if (t > from && t < s + (own && !set ? 2.5 : 0.6) && Math.hypot(o.x + d.x * t - e.x, o.z + d.z * t - e.y) < wide + fat(p) && y > -0.05 && y < tall(p) + 0.05 && (!who || t < s) && people[0] && sees(waist(people[0]), p)) { s = t; who = p; } }
    if (nurse && !who) { let c = 0.93; for (const p of [...foes(), ...kin]) { const x = p.e.x - P.x, y = p.e.y - P.y, l = Math.hypot(x, y), k = l > 0.05 && l < 2.6 ? (x * d.x + y * d.z) / (l * flat) : 0; if (k > c && sees(waist(people[0]), p)) { c = k; who = p; } } }      // right in front of her, nearer than the mark can show
    // (13 Dec 2026) pointed between the tall titan's legs: the nearer leg (his middle is air up to the hips)
    let leg = null; if (!who && people[0]) { let c = 9; for (const p of foes()) { const g = p.whole; if (!g || g.B < 3) continue; const e = p.e, t = ((e.x - o.x) * d.x + (e.y - o.z) * d.z) / (flat * flat), y = o.y + d.y * t - (e.z || 0), k = Math.hypot(o.x + d.x * t - e.x, o.z + d.z * t - e.y); if (t > from && t < s + 2 && k < Math.min(c, 1.5) && Math.hypot(o.x + d.x * t - g.e.x, o.z + d.z * t - g.e.y) < 1.5 && (e.z || 0) - (g.e.z || 0) < 2.8 && y > -0.1 && y < tall(p) + 0.1 && sees(waist(people[0]), p)) { c = k; leg = p; s = t; } } who = leg; }
    mark.copy(o).addScaledVector(d, s); if (leg) { mark.x = leg.e.x; mark.z = leg.e.y; } if (!own) mark.y = land && !who ? W.heightAt(mark.x, mark.z) + 0.04 : mark.y; mark.pal = nurse && who && sideOf(who) === 'mate' ? who : null; mark.who = mark.pal ? null : who; mark.out = !own && !who && !land; mark.foot = who ? { x: who.e.x, z: who.e.y } : { x: mark.x, z: mark.z }; return mark;
  }
  // the D-pad turned by the camera: up walks away from it, right walks to its right
  // (the owner, 15 Dec 2026) where Flicker would take them while it is aimed: a ring on the ground there and the way to it
  let flick = null;
  function flickTo(to) {
    if (!to) { if (flick) flick.g.visible = false; return; } if (!flick) { const g = new THREE.Group(), m = new THREE.MeshBasicMaterial({ color: 0x9fe8ff, transparent: true, opacity: 0.85, depthTest: false, depthWrite: false, side: THREE.DoubleSide }), ring = new THREE.Mesh(new THREE.RingGeometry(0.46, 0.58, 36).rotateX(-Math.PI / 2), m), dot = new THREE.Mesh(new THREE.CircleGeometry(0.46, 30).rotateX(-Math.PI / 2), m.clone()), way = new THREE.Mesh(new THREE.PlaneGeometry(0.26, 1).rotateX(-Math.PI / 2), m.clone()); dot.material.opacity = 0.25; way.material.opacity = 0.45; g.add(ring, dot, way); for (const o of g.children) { o.renderOrder = 7; o.frustumCulled = false; } scene.add(g); flick = { g, ring, dot, way }; }
    const [x, y] = to, h = W.heightAt(x, y) + 0.06, a = { x: P.x, y: (P.up || 0) + 0.06, z: P.y }, d = Math.hypot(x - P.x, y - P.y); flick.g.visible = true; flick.ring.position.set(x, h, y); flick.dot.position.set(x, h, y); const s = Math.max(0.01, d - 1.1) / Math.max(0.01, d), k = 0.5; flick.way.position.set(a.x + (x - a.x) * k, a.y + (h - a.y) * k, a.z + (y - a.z) * k); flick.way.scale.set(1, 1, d * s); flick.way.lookAt(x, h, y);
  }
  function toWorld(ix, iy) {
    const s = Math.sin(rig.yaw), c = Math.cos(rig.yaw);
    return [ix * c + iy * s, -ix * s + iy * c];
  }
  function destroy() {
    removeEventListener('keydown', onKey); removeEventListener('keyup', onKey); for (const ev of ['touchend', 'touchcancel']) removeEventListener(ev, noTouch); removeEventListener('blur', lift);
    renderer.dispose(); el.remove();
    scene.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material) [].concat(o.material).forEach((m) => { if (m.map) m.map.dispose(); m.dispose(); }); });
  }
  const pv = new THREE.Vector3();
  // where on the screen (0 to 1 across and down) a place over a character's head is; nothing if it can't be seen
  function over(e) {
    pv.set(e.x, (e.z || 0) + e.c.size * (e.grow || 1) * 1.07 - sunk(e.x, e.y), e.y).project(camera);
    return pv.z < 1 && Math.abs(pv.x) < 1.15 && Math.abs(pv.y) < 1.1 ? [(pv.x + 1) / 2, (1 - pv.y) / 2] : null;
  }
  // (release 151) how far on there is before whoever stands in the way
  const room = (dx, dy, keep = 0.62) => { let m = 9; for (const q of foes()) { const x = q.e.x - P.x, y = q.e.y - P.y, d = x * dx + y * dy; if (d > 0 && Math.abs(x * dy - y * dx) < 0.5) m = Math.min(m, d - keep); } return Math.max(0, m); };      // (keep: how near he comes; Taurion's own is where the head of his axe passes: NEAR in draft-game.js)
  // whom the mark is on, if they are this near; with it on nobody, whoever is right in front of him
  const nearOne = (far) => { findMark(); const d = (q) => Math.hypot(q.e.x - P.x, q.e.y - P.y); if (mark.who) return d(mark.who) < far ? mark.who : null; return foes().filter((q) => d(q) < far && (q.e.x - P.x) * -Math.sin(rig.yaw) + (q.e.y - P.y) * -Math.cos(rig.yaw) > d(q) * 0.8).sort((a, b) => d(a) - d(b))[0] || null; }, beside = (far) => !!nearOne(far);
  const all1 = (q) => (q && q.whole) || q, away2 = (q) => Math.hypot(q.e.x - P.x, q.e.y - P.y), within = (q) => (q && away2(q) < reachOf('felis', 'power') ? q : null);
  // how far down the picture a titan's bar must stay to be under the map, the faces and whoever is being fought, the kills and the gold (the sizes of static/draft-hud.css: one point of a 390-point phone is q)
  const roomAt = (x) => { const cv = renderer.domElement, W = cv.clientWidth || 1, H = cv.clientHeight || 1, q = Math.min(1.4, Math.max(0.9, 0.002564 * Math.min(W, H))), slim = W < 540, at = x * W, off = Math.abs(at - W / 2), end = W - at; return (26 + Math.max(4, at < 82 * q + 50 ? 142 * q : 0, off < 60 * q + 50 ? (slim ? 94 : 48) * q : off < 150 * q + 50 ? (slim ? 50 : 27) * q : 0, end < 48 * q + 50 ? (slim ? 116 : W < 800 ? 94 : 76) * q : end < 170 * q + 50 ? (slim ? 71 : W < 800 ? 50 : 29) * q : 0)) / H; };
  return { spot, towers, floors: () => floor3, guard: guardOf, post: (i) => FORT[i].e, forts: () => posts().map((q) => [q.i, q.e.x, q.e.y, q.e.z]), away: (x, y, z) => camera.position.distanceTo(pv.set(x, y, z)), sees: (x, y, z) => clearTo(camera.position, { x, y, z }) >= 1, point: (x, y, z) => { pv.set(x, y, z).project(camera); return pv.z < 1 ? [(pv.x + 1) / 2, (1 - pv.y) / 2] : null; }, angel, yuna, bodies: () => shades.bodies().map((p) => p.c.id), falls: () => [people[0], ...crowd.values(), enemy].filter(Boolean).map((p) => [p.c.id, falls.info(p)]), fell: () => { const p = people[0]; if (!p) return; heal.stop(p); volt.calm(p, true); if (shades.list(p).length) shades.put(p); skill.put(p); if (p.c.id !== 'kaede') basic.put(p); }, faceTry: (n, e, mo) => { const p = people[0]; if (!p || !p.mood) return; if (e) { p.mood.dk = [e, mo || 'half', 99]; p.mood.dt = 99; return; } p.mood.dk = null; p.mood.hold = n; p.mood.holdT = n ? 99 : 0; },      // (release 159) for checking a face by hand
    flinch: () => { const p = people[0]; if (!p || !p.done || p.c.id !== 'taurion') return; taurion.struck(p); if (p.acts && p.acts.feel_hurt && p.e.move === 'stand' && !p.hit && !p.once) p.greet = 'feel_hurt'; }, taurionInfo: () => taurion.count(),      // (release 180) struck, Taurion takes it on the chest
    big: () => big(people[0]), near: beside, ahead: () => Math.atan2(-Math.cos(rig.yaw), -Math.sin(rig.yaw)), calm: () => { const p = people[0]; if (p && p.hit && /^attack_(poise|omni|beam)$/.test(p.hit.mv)) p.greet = 'neutral'; },
    // Kairi: his beam let go at once is one short burst; his big balls, or everything, over
    burst: () => { const p = people[0], h = p && p.hit; if (!h || h.mv !== 'attack_beam') return; h.mv = 'attack_zap'; if (p.once === 'attack_beam') p.once = 'attack_zap'; if (p.greet === 'attack_beam') p.greet = 'attack_zap'; }, unvolt: (all1) => volt.calm(people[0], all1), voltInfo: () => ({ ...volt.count(), head: people[0] && kairi.info(people[0]) }), voltSeat: (n, r) => volt.seat(people[0], n, r), room, reaping: () => skill.reaping(people[0]), lasing: () => !!(people[0] && people[0].hit && people[0].hit.mv === 'attack_laser' && people[0].hit.t < LASER.off), armed: () => { const p = people[0]; return !!(p && p.vital && p.vital.steel && p.vital.steel.out) || !(p && p.acts && p.acts.attack_draw); }, show, look: (dx, dy) => { if (!rig.indoor) rig.rotate(dx, dy); }, enemy: () => (inLobby || opt.match ? null : enemy), strike: (mv) => { if (!enemy || !enemy.done) return; if (mv === 'attack_call') enemy.want = { kind: ctx.enemy().shade(), spot: { x: P.x, y: P.y } }; else if (mv === 'attack_power') enemy.want = {}; enemy.greet = mv; }, hersHurt: (no, kind, d) => { if (no !== HERS || !enemy) return false; shades.hurt(enemy, kind, d); return true; }, heal: (secs) => { if (people[0]) { if (secs) heal.start(people[0], secs); else heal.stop(people[0]); } }, healing: () => heal.count(), slowed: (secs) => { if (secs && people[0]) heldBack.start(people[0], secs); return heldBack.count(); }, mate: () => (!inLobby && !opt.match && mate && mate.done && mate.root.parent ? mate.e : null), catsInfo: () => cats.count(), onMark: canHit, onPal: () => !!mark.pal, hauls: () => [...hauls].map(([q, h]) => ({ k: q.k || 'me', t: h.t, way: h.way })),
    // whom one of Yuna's goes for, for the others' games (static/draft-net.js): _h_ to heal, _s_ against, and who. Where the Emissary calls her shadow, and (18 Dec 2026) where Kaede's and Kurohime's super comes down: the others saw it 13 metres in front of them, wherever it really was
    tag: (mv) => { const p = people[0], to = !p ? null : mv === 'attack_call' ? p.spot : mv === 'attack_power' && /^(kaede|reaper)$/.test(p.c.id) && p.shot && p.shot.foot ? { x: p.shot.foot.x, y: p.shot.foot.z } : null; if (to) { const c = (v) => Math.max(0, Math.min(46655, Math.round((v + 500) * 10))).toString(36).padStart(3, '0'); return `_${c(to.x)}_${c(to.y)}`; } if (!p || p.c.id !== 'yuna') return ''; const o = mv === 'attack_string' ? p.prey && { q: p.prey } : mv === 'attack_power' ? p.send : null; if (!o || (o.q && (o.q.titan || o.q.creep))) return ''; const n = o.q === p ? ctx.me() : CT[o.q.k] || +o.q.k || 0; return `_${o.heal ? 'h' : 's'}_${n < 0 ? 'n' : ''}${Math.abs(n).toString(36)}`; }, outOfReach: () => !!mark.out || (!!opt.leap && !landing()), leapTo: () => people[0].leapTo, claw: () => { const p = people[0], q = p && p.acts && p.acts.attack_scratch ? prey(p) : null; if (!q) return null; p.prey = q; p.greet = 'attack_scratch'; return { t: 1.0, e: q.e }; }, showOthers, over, crowd: () => [...crowd].map(([k, p]) => ({ k, id: p.c.id, shown: !!p.root.parent, move: p.e.move, once: p.once || '', x: p.e.x, y: p.e.y, mouth: p.mood ? p.mood.now : '' })), scene, cam, rig, camPos: () => [camera.position.x, camera.position.y, camera.position.z], camState: () => ({ pos: camera.position.toArray(), quat: camera.quaternion.toArray(), fov: camera.fov }), project: (x, y, z) => { pv.set(x, y, z).project(camera); return [+((pv.x + 1) / 2).toFixed(3), +((1 - pv.y) / 2).toFixed(3)]; }, frame, flickTo, toWorld, resize, refresh, destroy, bones: (names) => { const P = people[0], o = { yaw: P ? P.yaw : 0 }; if (P && P.model) for (const n of names) { const b = P.model.getObjectByName(n); if (b) o[n] = b.getWorldPosition(new THREE.Vector3()).toArray(); } return o; }, greet: (g) => { const p = people[0]; if (!p) return; p.greet = g; if (p.e.move === 'stand') p.e.face = Math.atan2(Math.cos(rig.yaw), Math.sin(rig.yaw)); },
    // (release 114) an attack, the super power's or a weapon's (release 115), off the way the view looks; how long it takes
    attack: (mv, own) => { const p = people[0]; if (!p || p.c !== P.c || !p.acts || !p.acts[mv]) return 0; springing = mv === 'attack_pounce'; findMark(farPart(mv)); springing = false;
      // (release 169, the owner: "the Super button targets the nearest enemy in range without a manual hit first") Sora's goes to whoever the mark is on or by, or else the nearest
      const prize = all1(mv === 'attack_power' && p.c.id === 'felis' ? within(mark.who) || (mark.out ? null : foes().map((q) => [Math.hypot(q.e.x - mark.x, q.e.y - mark.z), q]).filter((q) => q[0] < 2 && within(q[1])).sort((a, b) => a[0] - b[0]).map((q) => q[1])[0]) || foes().filter((q) => within(q) && sees(waist(p), q)).sort((a, b) => away2(a) - away2(b))[0] || null : null);      // (a titan whole, not the part of it the mark is on)
      // Yuna's string goes for the enemy the mark is on, her angel to whoever it is on: her own side or an enemy; on nobody, the string misses and the angel stays by her
      if (p.c.id === 'yuna' && /^attack_(string|power)$/.test(mv)) {
        const on = (q, far) => (q && !/^[sb]\d/.test(q.k) && away2(q) < far ? q.whole || q : null); /* (people and, the owner, 13 Dec 2026: "all attacks are applicable to all titans", the titans; never the Emissary's shadows or a base) */ if (!own) P.face = Math.atan2(-Math.cos(rig.yaw), -Math.sin(rig.yaw)); let q = null;
        if (mv === 'attack_string') q = p.prey = on(mark.who, reachOf('yuna', 'second')); else { q = on(mark.pal || mark.who, reachOf('yuna', 'power')); p.send = { q: q || p, heal: !q || !!mark.pal }; }
        if (q) P.face = Math.atan2(q.e.y - P.y, q.e.x - P.x); p.greet = mv; p.was = mv; return mv === 'attack_power' ? SEND.busy : q ? STRING.busy : STRING.miss;
      }
      // the White Emissary has one fan: she throws it again once it is home. Her second attack calls the shadow she picked to where the mark is, her super all four
      if (p.c.id === 'emissary') { if (mv === 'attack_fan' && shades.out(p)) return 0; p.spot = null; if (mv === 'attack_call') { if (mark.out) return 0; p.want = { kind: opt.shade || 0, spot: { x: mark.foot.x, y: mark.foot.z } }; p.spot = p.want.spot; } else if (mv === 'attack_power') p.want = {}; }
      else if (mv === 'attack_power' && mark.out && !prize && p.c.id !== 'ray') return 0;
      // (release 154) the samurai hops back before his super power: it still goes where he aimed before that
      { const k = mv === 'attack_power' && p.was === 'attack_hop' && p.kept; p.kept = null; p.was = mv; if (mv === 'attack_hop') p.kept = { at: mark.clone(), foot: { ...mark.foot }, who: nearOne(4) || mark.who }; else if (k) { if (k.who && k.who.done && k.who.root.parent) { k.at.copy(waist(k.who)); k.foot = { x: k.who.e.x, z: k.who.e.y }; } else k.who = null; p.kept = k; mark.copy(k.at); mark.foot = { ...k.foot }; mark.who = k.who; } }
      // (the owner, 13 Dec 2026) a super that bursts is said to go as far as its edge: pointed further off than its middle can be, it goes off that much nearer, and still reaches whoever the mark is on
      p.shot = null; if (mv === 'attack_power' && mark.foot && /^(kaede|russguy|taurion|reaper)$/.test(p.c.id)) { const x = mark.foot.x - P.x, y = mark.foot.z - P.y, l = Math.hypot(x, y), most = centreOf(p.c.id); if (l > most) { const g = W.heightAt(mark.foot.x, mark.foot.z), X = P.x + (x / l) * most, Y = P.y + (y / l) * most; mark.set(X, W.heightAt(X, Y) + mark.y - g, Y); mark.foot = { x: X, z: Y }; } p.shot = { at: mark.clone(), foot: { ...mark.foot }, who: mark.who }; }
       if (mv === 'attack_pounce') { const f = landing(); if (!f) return 0; const q = mark.who || foes().find((x) => Math.hypot(x.e.x - f.x, x.e.y - f.z) < 0.9) || null; p.prey = q; p.leapTo = { x: f.x, y: f.z, who: q ? q.e : null }; } if (!own) P.face = Math.atan2(-Math.cos(rig.yaw), -Math.sin(rig.yaw)); const again = mv === 'attack_aim' && p.hit && p.hit.mv === mv && p.hit.t > 0.46; p.greet = mv; if (/^attack_(swing|reap)/.test(mv)) { p.lock = foes().filter((q) => inRound(q, p, 0.1, reachOf(p.c.id, farPart(mv)) - 0.2)).sort((a, b) => Math.hypot(a.e.x - P.x, a.e.y - P.y) - Math.hypot(b.e.x - P.x, b.e.y - P.y))[0] || null; if (p.lock) P.face = Math.atan2(p.lock.e.y - P.y, p.lock.e.x - P.x); } if (mv === 'attack_power') { p.catWho = p.c.id === 'felis' ? prize : mark.who || foes().map((q) => [Math.hypot(q.e.x - mark.x, q.e.y - mark.z), q]).filter((q) => q[0] < 2).sort((a, b) => a[0] - b[0]).map((q) => q[1])[0] || null; if (prize) P.face = Math.atan2(prize.e.y - P.y, prize.e.x - P.x); } return mv === 'attack_power' ? (p.c.id === 'russguy' ? lasts(Math.hypot(mark.foot.x - P.x, mark.foot.z - P.y)) : p.c.id === 'emissary' ? ALL.busy : p.c.id === 'ray' ? VOLT.attack_power.busy : 2) : again ? FIGHT[mv].again / quickOf(p.c.id, mv) : mv === 'attack_hop' ? 0.46 : (cutBy(p, mv) || FIGHT[mv] || SHEAR[mv] || THROW[mv] || (mv === 'attack_call' && CALL) || VOLT[mv] || (mv === 'attack_grow' && GROW)).busy / ((p.fury > 0 && /^attack_throw/.test(mv) ? FURY.more : 1) * quickOf(p.c.id, mv)); }, fury: () => (people[0] && people[0].fury > 0 ? FURY.more : 1), mark: () => { const m = findMark(), q = m.clone().project(camera); return { at: m.toArray(), x: (q.x + 1) / 2, y: (1 - q.y) / 2, hit: people[0] && people[0].hit }; }, basicInfo: () => basic.count(), person: () => people[0], seen: (k) => crowd.get(k) || null, leftovers, swordsInfo: () => swords.count(), sunInfo: () => sun.count(), powerInfo: () => ({ ...power.count(), once: people[0] && people[0].once }),
    // (12 Dec 2026) the Emissary's shadows: sent where the mark is; whether the one she called is still here, and all four; what the others' games are told; hits on them; and all there are, for their bars and names
    sendShade: () => { const p = people[0]; if (!p) return false; findMark('second'); return !mark.out && shades.send(p, { x: mark.foot.x, y: mark.foot.z }); }, shadeOut: () => !!people[0] && shades.called(people[0]), shadeKind: () => (people[0] ? shades.kind(people[0]) : -1), canSwap: () => !!people[0] && shades.canSwap(people[0]), canSend: () => !!people[0] && shades.canSend(people[0]), swapShade: () => (people[0] ? shades.swap(people[0]) : null), allOut: () => !!people[0] && shades.strong(people[0]), shadeWire: () => (people[0] ? shades.wire(people[0]) : []), shadeHurt: (i, d) => { if (people[0]) shades.hurt(people[0], i, d); },
    creeps: () => creeps, titans: () => titans, warn: () => warn.info(), charm: (id) => { if (people[0] && people[0].done) auras.charm(people[0], id); }, titanAt: (q) => { const h = q.high || { x: q.e.x, y: q.e.z + q.e.c.size, z: q.e.y }; pv.set(h.x, h.y + 0.16, h.z).project(camera); if (pv.z >= 1 || Math.abs(pv.x) > 1.1 || pv.y < -1.05) return null; const x = (pv.x + 1) / 2; return [x, Math.max(roomAt(x), (1 - pv.y) / 2)]; },      /* (always over its head; up close, when its head is over the top of the picture, as high as there is room, under what lies at the top: roomAt) */ // (for the maps, static/draft-hud.js) what else has eyes for this player's side: their shadows, the cat, the angel and whatever of theirs is flying; [x, y] each
    myShades: () => (people[0] ? shades.list(people[0]).filter((s) => s.hp > 0).map((s) => [s.e.x, s.e.y]) : []),
    scouts: (mine) => { const out = [], ours = (p) => p === people[0] || (!!p && mine(p.k)); for (const p of [people[0], ...crowd.values()]) { if (!p || !ours(p)) continue; for (const s of shades.list(p)) if (s.hp > 0) out.push([s.e.x, s.e.y]); const c = cats.of(p); if (c && c.out < 0) out.push(c.in < 0 ? [c.px ?? c.x0, c.pz ?? c.z0] : c.who ? [c.who.e.x, c.who.e.y] : [c.at.x, c.at.z]); }
      for (const s of angel.spirits()) if (!s.over && ours(s.by)) out.push([s.at.x, s.at.z]); for (const f of volt.away()) if (ours(f.p)) out.push([f.pos.x, f.pos.z]); for (const f of angel.away()) if (ours(f.p)) out.push([f.pos.x, f.pos.z]); return out; },
    land: PLAN, titanList: () => titans.list().map((q) => ({ k: q.k, e: q.e, u: q.u, name: q.K.name, big: q.B, high: q.felt ? q.high : null })), titanHurt: (k, d, slow, away) => titans.hurt(k, d, slow, away),
    shadeAt: (by, i) => { const s = shades && shades.all().find((s) => !s.over && s.kind === i && (by ? s.by && s.by.k === by : s.by === people[0])); return s ? s.e : null; }, shadeList: () => shades.all().filter((s) => s.p.done && s.p.root.parent).map((s) => ({ k: s.by === people[0] ? `s0_${s.kind}` : s.k, name: s.S.name, e: s.e, u: s, side: s.by === people[0] || sideOf(s.by) === 'mate' ? 'mate' : 'foe' })), shadesInfo: () => shades.count(),
    retry: () => { if (next) { drop(next); next = null; } }, enter, settled, lobbyOn: () => inLobby, // (on a computer, before the lobby opens: the battle map too, so that nothing of it is unpacked while somebody walks about)
    early: () => (NEAR === 5 ? Promise.resolve() : (hurry = true, Promise.race([Promise.all([openField(), titans ? everybody() : null]), new Promise((ok) => setTimeout(ok, 40000))]).catch((err) => console.error(err)))), hideMe: (v) => { hidden = !!v; if (people[0]) people[0].root.visible = !hidden; }, worldReady: Promise.all([Promise.race([firstReady, new Promise((ok) => setTimeout(ok, 15000))]), enter(ctx.place)]), people: () => people.map((p) => ({ id: p.c.id, size: p.size, model: !!p.model, sprite: !!p.sprite })), grass: () => (grass ? { on: grass.on, tris: grass.count() } : null), drawInfo: () => ({ calls: renderer.info.render.calls, tris: renderer.info.render.triangles }) };
}
