// What the server has to know of the map's plan (static/draft-land.js): the two lanes, the safe way across, the towers and the titans' homes. After the plan has changed, make it again:
//   node tests/browser/plan.mjs      writes src/draft_plan.rs
import { readFileSync, writeFileSync } from 'node:fs';
const L = await import('data:text/javascript;base64,' + readFileSync(new URL('../../static/draft-land.js', import.meta.url)).toString('base64')), f = (v) => { const s = String(+v.toFixed(2)); return s.includes('.') ? s : s + '.0'; }, pt = (p) => `(${f(p[0])}, ${f(p[1])})`;
// a point every three squares or so
const even = (l) => { const out = [l[0]]; let go = 0; for (let i = 1; i < l.length; i++) { go += Math.hypot(l[i][0] - l[i - 1][0], l[i][1] - l[i - 1][1]); if (go >= 3) { out.push(l[i]); go = 0; } } return out; };
const line = (name, doc, l) => `/// ${doc}\npub const ${name}: [(f64, f64); ${l.length}] = [${l.map(pt).join(', ')}];\n`, [left, right] = L.lanes(8).map(even);
writeFileSync(new URL('../../src/draft_plan.rs', import.meta.url), `//! The map's plan, as far as the server goes by it. Made by tests/browser/plan.mjs from static/draft-land.js: not to be changed by hand.

#![cfg_attr(rustfmt, rustfmt_skip)]
${line('LEFT', 'The left lane, from the dark base to the blue one.', left)}${line('RIGHT', 'The right lane, the same way.', right)}${line('CROSSING', 'The safe way across, from the left lane to the right.', even(L.crossing(8)))}/// Each side's towers (0 blue, 1 dark): the left lane's outer one and the one by the base, then the right lane's.
pub const TOWERS: [[(f64, f64); 4]; 2] = [${[0, 1].map((s) => `[${[0, 1, 2, 3].map((i) => { const t = L.TOWERS.find((q) => q[0] === s && q[1] === i >> 1 && q[2] === (i & 1)); return pt([t[3], t[4]]); }).join(', ')}]`).join(', ')}];
`); console.log('left', left.length, 'right', right.length);
