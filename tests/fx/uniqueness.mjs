// Battle animations: is every move its own, for every Pokémon, and is every recipe made of real pieces? (release 14f)
//
// Loads static/wild-fx.js on its own (no browser, nothing drawn) with the game's data, and for every one of the moves
// works out what four different Pokémon would play, then checks:
//   1. Nothing breaks: every move's recipe and landing come out for every Pokémon.
//   2. Every step is a real piece of the engine, every place is a real point on a Pokémon (centre, mouth, feet, head,
//      top, tail, hand), every colour is a colour or a known name for one.
//   3. Every attack is its own: for one Pokémon, no two moves play the same (the steps, their numbers and the
//      Pokémon's timing for that move all count).
//   4. Every Pokémon is its own: one move played by two Pokémon of the same kind with different DNA differs (for at
//      least 99 of every 100 moves), and so does one move played by different kinds.
//   5. Moves don't differ only in small numbers: there are many different shapes of recipe (the run of pieces).
//
//   node tests/fx/uniqueness.mjs
// Ends with code 1 when any check fails.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const src = fs.readFileSync(path.join(ROOT, 'static', 'wild-fx.js'), 'utf8');
globalThis.window = globalThis;
new Function(src)();
const FX = globalThis.WAFX;
const D = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'wild.json'), 'utf8'));

let failed = 0;
const ok = (cond, what) => { console.log(`${cond ? 'ok  ' : 'FAIL'} ${what}`); if (!cond) failed++; };

// The engine's pieces, read from its own source (every `case '...'` of the step player).
const body = src.slice(src.indexOf('function P('), src.indexOf("default: return Promise.resolve();"));
const PIECES = new Set([...body.matchAll(/case '([a-zA-Z]+)'/g)].map((m) => m[1]));
const PLACE = /^(user|target)\.(center|mouth|feet|head|top|tail|hand)$/;
const COLOUR = /^(#[0-9a-f]{6}|type|type\.primary|type\.secondary|status|trail|motif|user\.pal(\.(vibrant|main|second|dark))?)$/i;

// Four Pokémon of different shapes and the same target.
const DNA = ['0f1e2d3c4b5a69788796a5b4c3d2e1f0', 'a1b2c3d4e5f60718293a4b5c6d7e8f90', '5555aaaa5555aaaa5555aaaa5555aaaa', '13579bdf02468ace13579bdf02468ace'];
const USERS = [['charizard', DNA[0]], ['pikachu', DNA[1]], ['gyarados', DNA[2]], ['machamp', DNA[3]]];
const look = (sp) => D.species[sp].look || null;
const ctx = (sp, dna, slug) => {
  const md = Object.assign({ slug }, D.moves[slug]);
  const o = { user: 'me', target: 'foe', userMon: { sp, dna, level: 50, friend: 70, gender: 'm', size: 128, pers: 'calm', nature: 'hardy' }, targetMon: { sp: 'blastoise' },
    ulook: look(sp), tlook: look('blastoise'), kind: D.species[sp], tkind: D.species.blastoise, type: md.type, move: slug, moveData: md };
  return { md, cx: FX.contextFor(o) };
};
// What is seen: the steps (numbers rounded), the Pokémon's timing for this move, its dialect, the move's own genes.
const round = (v) => (typeof v === 'number' ? Math.round(v * 1000) / 1000 : v);
const sig = (md, cx, steps) => JSON.stringify({ steps: steps.map((s) => Object.fromEntries(Object.entries(s).map(([k, v]) => [k, round(v)]))), tempo: round(cx.tempo), scale: round(cx.scale), dialect: cx.dialect, mg: FX.moveGenes(md) });

const moves = Object.keys(D.moves).sort();
const broken = [], badPiece = new Set(), badPlace = new Set(), badColour = new Set();
const sigs = USERS.map(() => new Map());
const shapes = new Set();
for (const slug of moves) {
  USERS.forEach(([sp, dna], ui) => {
    let steps = [], land = [];
    try {
      const { md, cx } = ctx(sp, dna, slug);
      steps = FX.recipeFor(md, cx) || [];
      land = md.cls === 'status' ? [] : FX.impactFor(md, cx, { crit: false, eff: 1 });
      FX.impactFor(md, cx, { crit: true, eff: 2 }); FX.impactFor(md, cx, { crit: false, eff: 0.5 });
      sigs[ui].set(slug, sig(md, cx, steps));
      if (ui === 0) shapes.add(steps.map((s) => s.do).join('>'));
    } catch (e) { broken.push(`${slug} (${sp}): ${e.message}`); return; }
    for (const s of [...steps, ...land]) {
      if (!PIECES.has(s.do)) badPiece.add(`${slug}: ${s.do}`);
      for (const k of ['pos', 'from', 'to']) if (s[k] && !PLACE.test(s[k]) && !['user', 'target'].includes(s[k])) badPlace.add(`${slug}: ${k} ${s[k]}`);
      for (const k of ['color', 'color2', 'trail']) if (s[k] && !COLOUR.test(s[k])) badColour.add(`${slug}: ${k} ${s[k]}`);
    }
  });
}
ok(!broken.length, `every move's recipe and landing come out for four Pokémon (${moves.length} moves)${broken.length ? ': ' + broken.slice(0, 5).join('; ') : ''}`);
ok(!badPiece.size, `every step is a real piece (${PIECES.size} pieces)${badPiece.size ? ': ' + [...badPiece].slice(0, 8).join(', ') : ''}`);
ok(!badPlace.size, `every place is a real point on a Pokémon${badPlace.size ? ': ' + [...badPlace].slice(0, 8).join(', ') : ''}`);
ok(!badColour.size, `every colour is a colour or a known name${badColour.size ? ': ' + [...badColour].slice(0, 8).join(', ') : ''}`);

// 3. Every attack its own, for each Pokémon.
USERS.forEach(([sp], ui) => {
  const seen = new Map(), dup = [];
  for (const [slug, s] of sigs[ui]) { if (seen.has(s)) dup.push(`${seen.get(s)} = ${slug}`); else seen.set(s, slug); }
  ok(!dup.length, `${sp}: all ${sigs[ui].size} moves play differently${dup.length ? ': ' + dup.slice(0, 5).join(', ') : ''}`);
});

// 4. Every Pokémon its own: same kind, other DNA; and other kinds.
let same = 0;
for (const slug of moves) {
  const a = ctx('charizard', DNA[0], slug), b = ctx('charizard', DNA[2], slug);
  if (sig(a.md, a.cx, FX.recipeFor(a.md, a.cx)) === sig(b.md, b.cx, FX.recipeFor(b.md, b.cx))) same++;
}
ok(same <= moves.length / 100, `two Charizard with different DNA play ${moves.length - same} of ${moves.length} moves differently`);
let kindSame = 0;
for (const slug of moves) if (new Set(sigs.map((m) => m.get(slug))).size < USERS.length) kindSame++;
ok(kindSame <= moves.length / 100, `four different Pokémon play ${moves.length - kindSame} of ${moves.length} moves each their own way`);

// 5. Many shapes, not only many numbers.
ok(shapes.size >= 150, `${shapes.size} different shapes of recipe across the moves (at least 150)`);

console.log(failed ? `\nNOT READY: ${failed} check(s) failed` : '\nREADY: every check passed');
process.exit(failed ? 1 : 0);
