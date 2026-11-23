// Release 23e: builds data/wild_story.json from the story's sources (tools/story/*.mjs): the eras, the pieces of
// history, the people, the story trainers and the storylines. People and stones are written with a landmark
// ("near Professor Oak's Lab", "in Mosswood Forest"); this places each on a real open tile of the map (static/wild-map.js),
// one that keeps every door, person and sign reachable, and checks the result.
//
//   node tools/story_build.mjs
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

globalThis.window = globalThis;
new Function(fs.readFileSync('static/wild-map.js', 'utf8'))();
const maps = globalThis.WAMap.build();
const WALK = globalThis.WAMap.WALK, ROAD = globalThis.WAMap.ROAD;

const dir = 'tools/story';
const parts = [];
for (const f of fs.readdirSync(dir).filter((x) => x.endsWith('.mjs')).sort()) parts.push((await import(pathToFileURL(path.resolve(dir, f)).href)).default);
const out = { eras: [], fragments: {}, people: {}, trainers: [], lines: [] };
for (const p of parts) {
  out.eras.push(...(p.eras || []));
  Object.assign(out.fragments, p.fragments || {});
  Object.assign(out.people, p.people || {});
  out.trainers.push(...(p.trainers || []));
  out.lines.push(...(p.lines || []));
}

// ---- placing
const taken = {}; // map -> Set of "x,y" used by placements
const key = (x, y) => `${x},${y}`;
const inb = (m, x, y) => x >= 0 && y >= 0 && x < m.w && y < m.h;
function blockedSet(m) {
  const s = new Set(m.npcs.map((n) => key(n.x, n.y)));
  for (const k of taken[m.id] || []) s.add(k);
  return s;
}
function reach(m, extraBlock) {
  const block = blockedSet(m); if (extraBlock) block.add(extraBlock);
  const start = m.warps.find((w) => inb(m, w.x, w.y) && WALK.has(m.t[w.y][w.x]) && !block.has(key(w.x, w.y)));
  const seen = new Set();
  if (!start) return seen;
  const q = [[start.x, start.y]]; seen.add(key(start.x, start.y));
  while (q.length) {
    const [x, y] = q.shift();
    for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + a, ny = y + b, k = key(nx, ny);
      if (seen.has(k) || block.has(k) || !inb(m, nx, ny) || !m.walk(nx, ny)) continue; // (m.walk: street furniture too, release 25b)
      seen.add(k); q.push([nx, ny]);
    }
  }
  return seen;
}
// What must stay reachable: every warp, door, person and sign (a neighbour of it).
function targets(m) {
  const t = [];
  for (const w of m.warps) t.push([w.x, w.y, true]);
  for (const b of m.buildings) if (b.door && b.door[0] >= 0) t.push([b.door[0], b.door[1] + 1, true]);
  for (const n of m.npcs) t.push([n.x, n.y, false]);
  for (const s of m.signs) t.push([s.x, s.y, false]);
  for (const k of taken[m.id] || []) { const [x, y] = k.split(',').map(Number); t.push([x, y, false]); }
  return t;
}
function ok(m, R, [x, y, exact]) {
  if (exact) return R.has(key(x, y)) || [[0, 1], [0, -1], [1, 0], [-1, 0]].some(([a, b]) => R.has(key(x + a, y + b)));
  return [[0, 1], [0, -1], [1, 0], [-1, 0]].some(([a, b]) => R.has(key(x + a, y + b)));
}
function centre(m, a) {
  if (a.xy) return a.xy;
  if (a.near) {
    const [kind, what] = a.near.split(':');
    if (kind === 'npc') { const n = m.npcs.find((x) => x.id === what); if (n) return [n.x, n.y]; }
    if (kind === 'bld') { const b = m.buildings.find((x) => x.name === what); if (b) return [b.door[0] >= 0 ? b.door[0] : b.x + (b.w >> 1), b.y + b.h + 1]; }
    if (kind === 'sign') { const s = m.signs.find((x) => String(x.text).includes(what)); if (s) return [s.x, s.y]; }
    throw new Error(`${m.id}: no landmark ${a.near}`);
  }
  if (a.zone) {
    let sx = 0, sy = 0, n = 0;
    for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) if (m.z[y][x] === a.zone) { sx += x; sy += y; n++; }
    if (!n) throw new Error(`${m.id}: no zone ${a.zone}`);
    return [Math.round(sx / n), Math.round(sy / n)];
  }
  throw new Error('a place needs xy, near or zone');
}
// Place one thing near an anchor: a person (stands on an open tile) or a stone (the tile becomes solid).
function place(a, what) {
  const m = maps[a.map];
  if (!m) throw new Error(`no map ${a.map}`);
  taken[m.id] = taken[m.id] || new Set();
  const [cx, cy] = centre(m, a);
  const off = a.off || [0, 0];
  const R0 = reach(m);
  const T = targets(m).filter((t) => ok(m, R0, t)); // what can be reached now must stay so
  const cands = [];
  for (let r = 0; r <= 30; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
    if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
    const x = cx + off[0] + dx, y = cy + off[1] + dy;
    if (!inb(m, x, y) || !m.walk(x, y) || !R0.has(key(x, y))) continue;
    if (a.zone && a.strict !== false && m.z[y][x] !== a.zone) continue;
    if (m.t[y][x] === 'A' || m.t[y][x] === 'J') continue; // never in a road cars drive on (release 25a)
    if (m.signs.some((s) => s.x === x && s.y === y) || m.warps.some((w) => Math.abs(w.x - x) + Math.abs(w.y - y) < 3)) continue;
    if (m.buildings.some((b) => b.door && Math.abs(b.door[0] - x) + Math.abs(b.door[1] - y) < 3)) continue;
    if ([...taken[m.id]].some((k) => { const [tx, ty] = k.split(',').map(Number); return Math.abs(tx - x) + Math.abs(ty - y) < 2; })) continue;
    if (m.npcs.some((n) => Math.abs(n.x - x) + Math.abs(n.y - y) < 2)) continue;
    // The nearest spot; paved ground (paths, plazas) counts two tiles further, so people stand beside roads, not on them.
    cands.push([x, y, r + (ROAD.has(m.t[y][x]) && a.road !== true ? 2 : 0)]);
  }
  cands.sort((p, q) => p[2] - q[2]);
  for (const [x, y] of cands) {
    const R = reach(m, key(x, y));
    if (!R.size) continue;
    if (!T.every((t) => ok(m, R, t))) continue;
    if (![[0, 1], [0, -1], [1, 0], [-1, 0]].some(([p, q]) => R.has(key(x + p, y + q)))) continue;
    taken[m.id].add(key(x, y));
    if (what === 'stone') m.t[y][x] = 'K';
    return { map: m.id, x, y };
  }
  throw new Error(`nowhere to place ${what} near ${JSON.stringify(a)}`);
}

for (const [id, f] of Object.entries(out.fragments)) {
  if (!f.at) continue;
  const p = place(f.at, 'stone');
  Object.assign(f, p); delete f.at;
}
for (const [id, p] of Object.entries(out.people)) {
  p.places = p.at.map((a) => place(a, 'person')); delete p.at;
}

// ---- checks
const bad = [];
const ids = new Set();
for (const l of out.lines) { if (ids.has(l.id)) bad.push(`two lines called ${l.id}`); ids.add(l.id); }
for (const l of out.lines) for (const [i, s] of l.steps.entries()) {
  if (s.who && !out.people[s.who]) bad.push(`${l.id}/${i}: nobody called ${s.who}`);
  if (s.read && !(out.fragments[s.read] && out.fragments[s.read].map)) bad.push(`${l.id}/${i}: ${s.read} is not placed`);
  if (!s.note) bad.push(`${l.id}/${i}: no note`);
}
const eraIds = new Set(out.eras.map((e) => e.id));
for (const [id, f] of Object.entries(out.fragments)) if (!eraIds.has(f.era)) bad.push(`${id}: era ${f.era}`);
if (bad.length) { console.log(bad.join('\n')); process.exit(1); }
fs.writeFileSync('data/wild_story.json', JSON.stringify(out, null, 1) + '\n');
const byRegion = {};
for (const l of out.lines) { const r = (byRegion[l.region] = byRegion[l.region] || { main: 0, side: 0 }); r[l.kind]++; }
console.log('story:', out.lines.length, 'lines', JSON.stringify(byRegion), Object.keys(out.fragments).length, 'pieces,', Object.keys(out.people).length, 'people,', out.trainers.length, 'trainers');
