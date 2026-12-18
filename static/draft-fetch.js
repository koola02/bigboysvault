// The lobby's download bar (12 Dec 2026; the owner: "for the game add a progress bar indicator in the lobby to show the game is still downloading the resources percentage bar. it
// shouldnt stop the game but just appear in the lobby in real time"; "does that include resource per character?"). Once the lobby is up, everything else the game may need (the battle
// map, every character, the Emissary's shadows) is fetched quietly by static/draft-fetch-worker.js, and the bar says how much of it all has come, and what is coming now. The sizes are
// the server's (src/draft.rs, file_sizes), true at every release. It is all kept in a store of the game's own on this device (a browser's ordinary one refuses files as big as Kairi's, and would fetch them again every time), and the game
// takes its models from there, each under a fingerprint of what is in it (the server's too): after a release only what has really changed is fetched again, whatever its number (?v=).
//
// What isn't a character's own file: [whose it is, the folder's files, the folder's V in its own module]. src/draft.rs has a test that these numbers are the modules' own.
export const EXTRA = [
  ['map', '/static/draft-border/', 4, ['wall.bin', 'paving.webp']],
  ['map', '/static/draft-rocky/', 6, ['rocky.bin', 'heights.bin', 'map.webp', 'codex.webp', 'cracks.webp', 'mine.webp']],
  ['map', '/static/draft-bases/', 5, ['blue.bin', 'dark.bin', 'blue_heights.bin', 'dark_heights.bin', 'blue_floor.webp', 'dark_floor.webp', 'dark_ground.webp', 'blue_shade.webp', 'dark_shade.webp', 'tile.webp']],
  ['map', '/static/draft-towers/', 2, ['blue.bin', 'dark.bin']],
  ['map', '/static/draft-bushes/', 1, ['leaves.webp']],
  ['map', '/static/draft-grass/', 1, ['ground.webp', 'pieces.bin', 'pieces.webp']],
  ['map', '/static/draft-backdrop/', 3, ['gorge1.webp', 'gorge2.webp']],
  ['map', '/static/draft-titans/', 7, ['bigeye.glb', 'snout.glb', 'longhair.glb', 'smiling.glb', 'smiling-hair.webp']],
  ['map', '/static/draft-creeps/', 2, ['melee.glb', 'melee-far.glb', 'melee-blue.webp', 'melee-red.webp', 'caster.glb', 'caster-far.glb', 'caster-blue.webp', 'caster-red.webp', 'siege.glb', 'siege-far.glb', 'siege-blue.webp', 'siege-red.webp']],
  ['kaede', '/static/draft-falls/', 201, ['kaede.glb']],
  ['russguy', '/static/draft-falls/', 201, ['russguy.glb']],
  ['reaper', '/static/draft-falls/', 201, ['reaper.glb']],
  ['felis', '/static/draft-falls/', 201, ['felis.glb']],
  ['ray', '/static/draft-falls/', 201, ['ray.glb']],
  ['yuna', '/static/draft-falls/', 201, ['yuna.glb']],
  ['taurion', '/static/draft-falls/', 201, ['taurion.glb']],
  ['emissary', '/static/draft-falls/', 201, ['emissary.glb', 'shade_spearman.glb', 'shade_greatsword.glb', 'shade_warlock.glb', 'shade_monk.glb']],
  ['reaper', '/static/draft-skill/', 1, ['scythe.glb']],
  ['reaper', '/static/draft-crows/', 1, ['omen.webp', 'circle.webp']],
  ['russguy', '/static/draft-swords/', 1, ['enso.webp', 'cracks.webp', 'blade.glb']],
  ['felis', '/static/draft-cats/', 3, ['cats_black.bin', 'fur_black.webp', 'ring_black.webp']],
];
const HEAD = { who: 'russguy', v: 3, files: ['russguy-head.bin.gz', 'russguy-head1.webp', 'russguy-head2.webp'] };      // (static/draft-head.js)
const STORE = 'vault-war', PEOPLE = '/static/draft-people/', BIG = /\.(glb|bin|gz)$/, PIC = /\.(webp|png|jpe?g)$/, LOBBY = '/static/draft-lobby/';      // (the lobby's own are fetched by the lobby, before it opens)
let FILES = {}; try { FILES = JSON.parse(document.getElementById('dg').dataset.files || '{}'); } catch (_) { /* none: everything as before */ }
const here0 = new Set();      // (what this very visit has kept: not a sign that the game was here before)
const pathOf = (u) => u.replace(location.origin, '').split('?')[0], keyOf = (path) => `${path}?is=${FILES[path][1]}`;

// ------------------------------------------------------------------ the game's own files, from the store when they are there: in place before the game asks for anything
const real = window.fetch.bind(window), store = window.caches ? caches.open(STORE).catch(() => null) : null, putting = new Set();
let coming = null;      // (url) => a promise, while the downloads are running: true once that file is in the store
const inStore = async (u) => { const b = await store; return (b && await b.match(keyOf(pathOf(u))).catch(() => null)) || null; };
if (store) window.fetch = async (what, how) => {
  const u = String((what && what.url) || what).replace(location.origin, ''), path = pathOf(u); if (!FILES[path] || (how && how.method && how.method !== 'GET')) return real(what, how);
  let r = await inStore(u); if (r) return r;
  if (coming) { const c = coming(u); if (c && await c) { r = await inStore(u); if (r) return r; } return real(what, how); }
  r = await real(what, how); if (r.ok) { const b = await store; if (b) { here0.add(keyOf(path)); const p = b.put(keyOf(path), r.clone()).catch(() => null).finally(() => putting.delete(p)); putting.add(p); } } return r;      // (before the lobby is up: kept as it comes)
};

// ------------------------------------------------------------------ the pictures too (19 Dec 2026): what is in the store is opened from there, whoever asks for it and whatever number (?v=) it has, never from the internet again
const pics = new Map(), src0 = Object.getOwnPropertyDescriptor(HTMLImageElement.prototype, 'src'), kept = [];
Object.defineProperty(HTMLImageElement.prototype, 'src', { configurable: true, enumerable: true, get() { return this.from0 || src0.get.call(this); }, set(v) { const u = String(v), b = pics.get(pathOf(u)); this.from0 = b ? new URL(u, location.href).href : ''; src0.set.call(this, b || u); } });
export async function inHand() { const b = await store; if (b) await Promise.all(Object.keys(FILES).filter((p) => PIC.test(p) && !p.startsWith(LOBBY) && !pics.has(p)).map(async (p) => { const r = await b.match(keyOf(p)).catch(() => null); if (r) pics.set(p, URL.createObjectURL(await r.blob())); })); }
// those that stand in the page's own text or its styles: open in the page from now on, so that they are there the moment they are shown
export const hold = (urls) => Promise.all([...new Set(urls)].filter((u) => !/^\/static\/draft-/.test(u) || FILES[pathOf(u)]).map((u) => new Promise((ok) => { const i = new Image(); i.onload = i.onerror = ok; src0.set.call(i, u); kept.push(i); })));
export function styled() { const out = []; for (const s of document.styleSheets) { let l = []; try { l = [...s.cssRules]; } catch (_) { /* another site's */ } for (const r of l) for (const m of r.cssText.matchAll(/url\("?([^")]+)"?\)/g)) { const u = m[1].replace(location.origin, ''); if (/^\/(static\/draft-|arcade\/preview\/)/.test(u) && PIC.test(u.split('?')[0]) && !u.startsWith(LOBBY)) out.push(u); } } return out; }

export async function createFetch({ root, CHARS, me, place, covered = () => false }) {
  const box = await store; if (!box || !window.Worker) return null;      // (no store: each thing comes when it is needed)
  await Promise.race([Promise.allSettled([...putting]), new Promise((ok) => setTimeout(ok, 5000))]);
  // ---------------------------------------------------------------- everything there is, in the order it comes: the map, whoever is being played, the others, the shadows
  const all = [], had = new Set(), add = (who, u) => { const path = pathOf(u); if (FILES[path] && !had.has(path)) { had.add(path); all.push({ who, u, key: keyOf(path), size: FILES[path][0], got: 0, done: false }); } };
  const extra = (who) => { for (const [w, dir, v, files] of EXTRA) if (w === who) for (const f of files) add(who, `${dir}${f}?v=${v}`); if (who === HEAD.who) for (const f of HEAD.files) add(who, `${PEOPLE}${f}?v=${HEAD.v}`); };
  extra('map'); const mine = me(); let v = '';
  for (const c of [mine, ...CHARS.filter((c) => c !== mine)]) { if (!c.model) continue; add(c.id, c.model); const m = /\?v=\w+$/.exec(c.model); if (c.model.startsWith(PEOPLE) && m) { v = m[0]; add(c.id, c.model.replace('.glb', '-moods.webp')); } extra(c.id); }
  if (v) for (const f of Object.keys(FILES)) if (f.startsWith(`${PEOPLE}shade_`) && f.endsWith('.glb')) add('emissary', f + v);
  // (the owner, 19 Dec 2026: "all resources must be downloaded in the lobby before starting the match for each player") and every other file there is, however small: buttons, items, effects, faces
  for (const path of Object.keys(FILES)) if (!path.startsWith(LOBBY)) add('rest', path);
  const total = all.reduce((a, x) => a + x.size, 0), by = new Map(all.map((x) => [pathOf(x.u), x])); if (!total) return null;
  // ---------------------------------------------------------------- what is in the store already; what an older release left there goes
  const got = (x) => { x.done = true; x.got = x.size; };
  const keys = new Map(all.map((x) => [x.key, x])), there = await box.keys(), before = there.some((q) => !here0.has(q.url.replace(location.origin, ''))); for (const q of there) { const k = q.url.replace(location.origin, ''), path = pathOf(k); if (keys.has(k)) got(keys.get(k)); else if (!FILES[path] || keyOf(path) !== k) box.delete(q); }
  const left = all.filter((x) => !x.done), sum0 = left.reduce((a, x) => a + x.size, 0); if (!left.length) return null;
  const here = new Set(performance.getEntriesByType('resource').map((e) => e.name.replace(location.origin, '')));
  // ---------------------------------------------------------------- the bar
  const bar = document.createElement('div'); bar.className = 'dl-load'; bar.hidden = true; bar.innerHTML = '<span></span><b></b><i role="progressbar" aria-label="Game Download" aria-valuemin="0" aria-valuemax="100"><u></u></i>'; root.append(bar);
  const [what, num, track] = bar.children, fill = track.firstChild; let pct = 0, over = false, lost = false, shown = '', now = left[0]; const asked = new Map();      // (asked: the files the game is waiting for)
  const nameOf = (who) => { if (who === 'map') return 'Battle Map'; if (who === 'rest') return 'Items And Effects'; const c = CHARS.find((x) => x.id === who); return c ? c.name : ''; };
  function draw() {
    const sum = all.reduce((a, x) => a + (x.done ? x.size : Math.min(x.got, x.size)), 0); pct = over ? 100 : Math.max(pct, Math.min(99, Math.floor((sum / total) * 100)));
    const t = over ? 'All Downloaded' : lost ? 'Waiting For Internet' : `Downloading ${nameOf(now.who)}`, k = `${pct}|${t}`; if (k === shown) return; shown = k;
    what.textContent = t; num.textContent = `${pct}%`; fill.style.transform = `scaleX(${pct / 100})`; track.setAttribute('aria-valuenow', pct);
  }
  const look = () => { bar.hidden = place() !== 'lobby' || covered(); }, answer = (u, ok) => { const a = asked.get(u); if (a) { asked.delete(u); a.ok(ok); } };
  const work = new Worker('/static/draft-fetch-worker.js?v=201');
  let whole1; const whole = new Promise((ok) => { whole1 = ok; });      // (everything is here)
  function stop() { over = true; coming = null; whole1(); work.terminate(); for (const u of [...asked.keys()]) answer(u, false); }
  function finish() { stop(); draw(); setTimeout(() => { bar.classList.add('bye'); setTimeout(() => bar.remove(), 500); }, 2500); }
  work.onerror = () => { stop(); bar.remove(); };
  work.onmessage = ({ data: { u, got: n, state } }) => {
    const x = by.get(pathOf(u)); if (!x || over) return; if (state === 'full') { stop(); bar.remove(); return; }
    if (state === 'lost') { lost = true; x.got = 0; answer(u, false); } else { if (n || state === 'done' || state === 'gone') lost = false; x.got = n; }
    if (state === 'done' || state === 'gone') { got(x); answer(u, state === 'done'); } const open = all.filter((y) => !y.done); if (!open.length) { finish(); return; }
    if (asked.has(u)) now = x; else if (now.done || (state === 'begun' && !now.got)) now = open.find((y) => y.got) || open.find((y) => y.u === u) || open[0]; draw();
  };
  // the game asks for a file that is still to come: it is fetched at once, once, and handed over
  coming = (u) => { const x = by.get(pathOf(u)); if (!x || x.done || over) return null; let a = asked.get(x.u); if (!a) { a = {}; a.p = new Promise((ok) => { a.ok = ok; }); asked.set(x.u, a); work.postMessage({ now: x.u }); } return a.p; };
  // where the player is: nothing new is begun in a battle
  const where = () => { if (!over) work.postMessage({ going: place() === 'lobby' }); look(); };
  draw(); work.postMessage({ list: left.map((x) => x.u), keys: Object.fromEntries(left.map((x) => [x.u, x.key])), here: left.filter((x) => here.has(x.u) || !BIG.test(pathOf(x.u))).map((x) => x.u) }); where();
  // (`got`, `sum`: of what had to come this time; `who`: whose each file is, and whether it is here; `before`: something of the game was on this device already)
  return { where, before, whole, state: () => ({ pct, over, lost, sum: sum0, got: left.reduce((a, x) => a + (x.done ? x.size : Math.min(x.got, x.size)), 0), now: nameOf(now.who), who: all.map((x) => [x.who, x.done]), all: all.map((x) => [x.u, x.size, x.got, x.done]) }) };
}
