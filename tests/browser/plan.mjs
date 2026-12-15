// What the server has to know of the map's plan (static/draft-land.js): the two lanes, the safe way across, the towers the titans' homes and the bases. After the plan has changed, make it again:
//   node tests/browser/plan.mjs      writes src/draft_plan.rs
import { writeFileSync } from 'node:fs'; import L from './land.mjs';
const f = (v) => { const s = String(+v.toFixed(2)); return s.includes('.') ? s : s + '.0'; }, pt = (p) => `(${f(p[0])}, ${f(p[1])})`;
// a point every three squares or so
const even = (l) => { const out = [l[0]]; let go = 0; for (let i = 1; i < l.length; i++) { go += Math.hypot(l[i][0] - l[i - 1][0], l[i][1] - l[i - 1][1]); if (go >= 3) { out.push(l[i]); go = 0; } } return out; };
const line = (name, doc, l) => `/// ${doc}\npub const ${name}: [(f64, f64); ${l.length}] = [${l.map(pt).join(', ')}];\n`, [left, right] = L.lanes(8).map(even);
writeFileSync(new URL('../../src/draft_plan.rs', import.meta.url), `//! The map's plan, as far as the server goes by it. Made by tests/browser/plan.mjs from static/draft-land.js: not to be changed by hand.

#![cfg_attr(rustfmt, rustfmt_skip)]
${line('LEFT', 'The left lane, from the dark base to the blue one.', left)}${line('RIGHT', 'The right lane, the same way.', right)}${line('CROSSING', 'The safe way across, from the left lane to the right.', even(L.crossing(8)))}/// The piece of land the game works with: from where to where across, and along.
pub const ACROSS: (f64, f64) = ${pt([L.MAP.x0, L.MAP.x1])};
pub const ALONG: (f64, f64) = ${pt([L.MAP.y0, L.MAP.y1])};
/// The bases' middles, and which way their front looks along the map: side 0 blue, side 1 dark.
pub const AT: [(f64, f64, f64); 2] = [${L.MIDDLES.map((p) => `(${f(p.x)}, ${f(p.y)}, ${f(Math.sign(L.MAP.mid - p.y))})`).join(', ')}];
/// The stairs of each, left and right as whoever comes from the field sees them: from which angle to which (degrees).
pub const STAIRS: [(f64, f64); 2] = [${L.DOORS.map(pt).join(', ')}];
/// How far from the middle the bases' floor goes, and their stairs.
pub const FLOOR: f64 = ${f(L.FLOOR)};
pub const FOOT: f64 = ${f(L.FOOT)};
/// Each side's towers (0 blue, 1 dark): the left lane's outer one and the one by the base, then the right lane's.
pub const TOWERS: [[(f64, f64); 4]; 2] = [${[0, 1].map((s) => `[${[0, 1, 2, 3].map((i) => { const t = L.TOWERS.find((q) => q[0] === s && q[1] === i >> 1 && q[2] === (i & 1)); return pt([t[3], t[4]]); }).join(', ')}]`).join(', ')}];
`); console.log('left', left.length, 'right', right.length);
