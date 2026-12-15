// The plan of the battle map (the owner, 15 Dec 2026, with a picture: GPTcode/docs/MAP-LAYOUT-15DEC.png): "We will add two lanes left and right parts of the map - a bit smaller ground pathway - keep the curvy design;
// the middle part is the dangerous area where titans chase and attack - existing rocky ground terrain"; "the river area is safe to go to as well"; "Cut off the extra spaces specially the back of the bases"; "All the rocky
// ground terrain are the titans chase attack area"; "The curve rocks on the map make them a bit tall - they serve as a wall". One plan for everything that goes by it: the ground's drawing, the wall round the map, the small map,
// the titans, and the programs that make the rocks (GPTcode/3d/out/small_map/land.mjs). Turned half round it is the same map: what is written here is one half, `half` gives the other.
// (16 Dec 2026, the owner, with four marked pictures: GPTcode/docs/map-shrink-15dec: "The map is too big and there are so many unnecessary spaces. shrink the overall size", "make the ground pathway thinner on both left and right
// lanes as well as the middle lane", "Shrink the size of the middle rocky terrain as well", "Make sure the stairs are facing the adjusted pathway": all of it smaller, the programs now in GPTcode/3d/out/small_map.)
// Written in map squares from the map's own middle, the dark base up (under 0), the blue one down; the middle lies at (28, 28).
const MID = 28, half = ([x, y]) => [-x || 0, -y || 0], put = (l) => l.map(([x, y]) => [x + MID, y + MID]);
// a line through all of these, round at every one (n pieces between two)
export function round(p, n) { const q = [p[0], ...p, p[p.length - 1]], out = []; for (let i = 1; i < q.length - 2; i++) { const [a, b, c, d] = q.slice(i - 1, i + 3); for (let k = 0; k < n; k++) { const t = k / n, f = (j) => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t * t * t); out.push([f(0), f(1)]); } } out.push(p[p.length - 1]); return out; }
const back = (l) => [...l].reverse();
// how far each base's middle is from the map's, and which way its stairs look: 35 degrees to the front of straight sideways. A lane sets out along that very line, so that it runs into the middle of them
const BASE = 84, DOOR = (35 * Math.PI) / 180, out = (side, r) => [side * Math.cos(DOOR) * r, -BASE + Math.sin(DOOR) * r], START = [17, 20, 23, 26, 29, 32.5].map((r) => out(-1, r));
const LEFT = [...START, [-30.4, -62.3], [-33.4, -58.9], [-36.4, -53.6], [-38.9, -46.3], [-39.5, -39], [-38.1, -29.5], [-35.9, -18.6], [-36.3, -7.9], [-38.6, 3.5], [-39.6, 14.8], [-39.1, 26], [-36.9, 37], [-36.2, 46], [-35.9, 53.2], [-33.6, 58.7], [-30.4, 62.3], ...back(START).map(([x, y]) => [x, -y])], CROSSING = [[-35.9, -18.9], [-26.2, -15.7], [-13.7, -9], [0, 0], [13.7, 9], [26.2, 15.7], [35.9, 18.9]];
// the border, all the way round (the owner, 16 Dec 2026, over a drawing of it: "I dont want the border curvy"): close round the back of each base, from beside it straight out on a slant, then one long straight side, and straight in again to the other base; the corners soft
const ROUND = 21.8, SIDE = 44, SOFT = 12, turn = (cx, cy, r, from, to, n) => Array.from({ length: n + 1 }, (_, i) => { const a = ((from + ((to - from) * i) / n) * Math.PI) / 180; return [cx - Math.sin(a) * r, cy - Math.cos(a) * r]; }), along = (a, b, n) => Array.from({ length: n - 1 }, (_, i) => [a[0] + ((b[0] - a[0]) * (i + 1)) / n, a[1] + ((b[1] - a[1]) * (i + 1)) / n]);
const CORNER = -BASE + (ROUND - (SIDE - SOFT) * Math.cos(Math.PI / 6) - SOFT) / -0.5, HEAD = turn(0, -BASE, ROUND, 0, 60, 6), BEND = turn(SOFT - SIDE, CORNER, SOFT, 60, 90, 4), TOP = [...HEAD, ...along(HEAD[6], BEND[0], 8), ...BEND], WEST = [...TOP, ...along(BEND[4], [-SIDE, -CORNER], 16), ...back(TOP).map(([x, y]) => [x, -y])];
export const border = (n) => { const p = [...WEST, ...WEST.map(half).slice(1)]; return put(round([p[p.length - 2], ...p, p[1]], n).slice(n, -n - 1)); };
// (16 Dec 2026, the owner: "Can we make sure we remove the old ones when we patch or update so it wont return to their old state") whatever goes by the map reads it here, nobody keeps numbers of their own; the server's
// (src/draft_plan.rs) are made from these by tests/browser/plan.mjs, and tests/browser/border.mjs looks whether all of it lies on this map:
// the piece of land the game works with, the small map's picture too: the border and a little more
export const MAP = { x0: MID - SIDE - 2, x1: MID + SIDE + 2, y0: Math.floor(MID - BASE - ROUND - 1), y1: Math.ceil(MID + BASE + ROUND + 1), mid: MID };
// the bases' middles (the blue one first) and their stairs: from which angle to which, left and right as whoever comes from the field sees them, their middle looking along the lanes' beginning; how far out the bases' floor goes, and how far the stairs' foot
export const MIDDLES = [{ x: MID, y: MID + BASE }, { x: MID, y: MID - BASE }], DOORS = ((d) => [[180 + d - 27, 180 + d + 27], [360 - d - 27, 360 - d + 27]])(Math.round((DOOR * 180) / Math.PI)), FLOOR = 12.7, FOOT = 17.3;
// which half of the rocky ground (0 the dark base's, 1 the blue one's): the safe way across lies between them
export const halfOf = (x, y) => (y < MID + (CROSSING[0][1] / CROSSING[0][0]) * (x - MID) ? 0 : 1);
// where somebody to practise on stands (static/draft-enemy.js, for checks only): on the open ground before the dark base, far from where players set out and as far as can be from the titans' homes
export const PRACTICE = { x: MID + 0.5, y: MID - 60 };
// and where the checks have their players meet (tests/browser): open level ground between the blue base and the middle
export const MEET = { x: MID, y: MID + 32 };
// the two lanes, each from the dark base (the upper one) to the blue one: 0 the left one, 1 the right one; and the safe way across, from the left lane to the right
export const lanes = (n) => [put(round(LEFT, n)), put(round(back(LEFT).map(half), n))], crossing = (n) => put(round(CROSSING, n));
// (half as wide as they are; a lane opens out towards the foot of its stairs; VERGE: the strip of meadow along each)
export const LANE = 1.9, OPEN = 2.1, CROSS = 2.5, VERGE = 1.6;
// the rocky ground, up to the lanes' strips and near to the bases' foot
const FIELD = [[0, -61.6], [-9.4, -63], [-15.5, -65.2], [-20.6, -65.5], [-24.7, -62.4], [-27.8, -58.9], [-30.5, -55.8], [-33.8, -49.3], [-35.6, -39.1], [-33.7, -28.2], [-31.8, -17.9], [-32.3, -7.3], [-35, 4.6], [-35.8, 15.5], [-34.8, 27.4], [-32.7, 38.4], [-32.1, 49.1], [-29.8, 56.7], [-27.3, 59.8], [-24.4, 62.8], [-20.6, 65.5], [-15.5, 65.2], [-9.4, 63]], field = (n) => { const p = [...FIELD, ...FIELD.map(half)]; return put(round([...p, p[0]], n)); };
const both = (l) => [...l, ...l.map((g) => g.map(half))].map(put);
// the walls of rock, bowed as drawn; and the low walls of stone against the side of them the paths go by, neither end covered (the owner, 15 Dec 2026; GPTcode/3d/out/small_map/hug.py)
export const ROCKS = both([[[-9.5, -60], [-17.2, -61.8], [-23.9, -59.2], [-27.8, -52.7], [-31.6, -43.4], [-31.2, -34.2]], [[10.1, -60], [17.8, -61.9], [23.4, -59], [28.1, -51.7], [28.5, -41], [30.2, -31.6]], [[-6.5, -39.5], [-12.1, -34.1], [-14.5, -25.8], [-10.7, -17.9], [-4.8, -13.1]], [[31.6, -16.7], [31.4, -6.9], [30.2, 0.8], [26.9, 4.8], [21.2, 3.7], [14, -0.6], [7.7, -4.5]]]);
export const FENCES = both([[[-13.1, -64.7], [-20.0, -65.2], [-26.7, -61.8], [-30.4, -56.1], [-32.9, -51.1], [-35.2, -45.2], [-35.2, -38.6]], [[13.6, -64.7], [21.5, -65.0], [27.3, -60.4], [30.8, -54.5], [31.5, -47.6], [31.4, -42.1], [31.6, -36.5]], [[-12.5, -39.1], [-16.2, -33.0], [-17.5, -25.7], [-15.7, -18.4], [-10.8, -13.1]], [[35.5, -11.9], [35.3, -6.8], [34.8, -1.5], [32.0, 4.6], [25.0, 8.7], [18.6, 6.7], [14.0, 3.9], [9.9, 0.9]]]);
// where the titans live, four on each half (the dark one's, then the same turned half round); the towers: [side (0 the blue one), lane, which of the two (0 the outer, 1 the one by the base), x, y]
const HOMES = [[-19.5, -47], [15.5, -49], [-5, -26], [22, -11]];
export const DENS = put([...HOMES, ...HOMES.map(half)]);
const DARK = [[0, 1, -28.6, -70], [0, 0, -42, -31], [1, 1, 28.6, -70], [1, 0, 42, -31]];
export const TOWERS = [...DARK.map(([l, t, x, y]) => { const [a, b] = half([x, y]); return [0, 1 - l, t, a + MID, b + MID]; }), ...DARK.map(([l, t, x, y]) => [1, l, t, x + MID, y + MID])];
// the bases' middles, and the paving round them: only a narrow way along the foot of each, from one stair to the other
export const PAVED = MIDDLES.map((p) => ({ ...p, r: 20.5 }));

// ---------------------------------------------------------------- how far it is to each of these, worked out once for every square and some way round the map; between two of them in a straight line
export const GX = -34, GY = -95, GW = 125, GH = 249;      // (both one more than a fourfold: chart goes by fours)
const far = (l, shut) => { const m = l.length - (shut ? 0 : 1), S = new Float64Array(m * 5); for (let i = 0; i < m; i++) { const [a, b] = l[i], [c, d] = l[(i + 1) % l.length], x = c - a, y = d - b; S.set([a, b, x, y, 1 / Math.max(1e-9, x * x + y * y)], i * 5); }
  return (x, y) => { let best = 1e9, odd = false; for (let i = 0; i < S.length; i += 5) { const px = x - S[i], py = y - S[i + 1], vx = S[i + 2], vy = S[i + 3], t = Math.max(0, Math.min(1, (px * vx + py * vy) * S[i + 4])), ex = px - vx * t, ey = py - vy * t, d = ex * ex + ey * ey; if (d < best) best = d; if (shut && (py < 0) !== (py - vy < 0) && px < (py / vy) * vx) odd = !odd; } return odd ? -Math.sqrt(best) : Math.sqrt(best); }; };
function chart(f) {      // every fourth square first; those in between only near the line itself
  const v = new Float32Array(GW * GH), C = 4; for (let j = 0; j < GH; j += C) for (let i = 0; i < GW; i += C) v[j * GW + i] = f(GX + i, GY + j);
  for (let j = 0; j < GH - 1; j += C) for (let i = 0; i < GW - 1; i += C) { const a = v[j * GW + i], b = v[j * GW + i + C], c = v[(j + C) * GW + i], d = v[(j + C) * GW + i + C], near = Math.min(Math.abs(a), Math.abs(b), Math.abs(c), Math.abs(d)) < 13; for (let q = 0; q <= C; q++) for (let p = 0; p <= C; p++) { if (!(p % C) && !(q % C)) continue; const k = (j + q) * GW + i + p, s = p / C, t = q / C; v[k] = near ? f(GX + i + p, GY + j + q) : (a * (1 - s) + b * s) * (1 - t) + (c * (1 - s) + d * s) * t; } }
  return v;
}
// half of a lane's width here: wider towards a base
const wide = (x, y) => { const t = Math.max(0, Math.min(1, (36 - Math.hypot(x - MID, Math.abs(y - MID) - BASE)) / 18)); return LANE + OPEN * t * t * (3 - 2 * t); };
// (E: the border, F: the rocky ground, L: the nearest lane's edge, C: the middle of the crossing)
const E = chart(far(border(4), true)), F = chart(far(field(3), true)), L = (() => { const [a, b] = lanes(4).map((l) => far(l)); return chart((x, y) => Math.min(a(x, y), b(x, y)) - wide(x, y)); })(), C = chart(far(crossing(3)));
const at = (v, x, y) => { const X = Math.max(0, Math.min(GW - 1.001, x - GX)), Y = Math.max(0, Math.min(GH - 1.001, y - GY)), i = X | 0, j = Y | 0, s = X - i, t = Y - j, k = j * GW + i; return (v[k] * (1 - s) + v[k + 1] * s) * (1 - t) + (v[k + GW] * (1 - s) + v[k + GW + 1] * s) * t; };
// how far outside the map (x, y) is: under 0 inside
export const edge = (x, y) => at(E, x, y);
// bare earth: under 0 on the rocky ground, the lanes and the crossing, over 0 out on the grass, its rim a little uneven
const wave = (x, y) => 0.35 * Math.sin(0.31 * y + 0.12 * x + 1) + 0.3 * Math.sin(0.23 * x - 0.47 * y + 0.6), rim = (x, y) => 0.22 * Math.sin(0.9 * y + 0.5 * x);
// (the owner, 15 Dec 2026: "add thin strip of grassy area on the side of safe road") along both edges of the crossing, where the titans' ground begins, from lane to lane
// ("the entrance should have thinner grass area to signify an entrance") thinner where one goes in between the rocks: from where to where along the crossing, on its one side; on the other the same from its other end
const GATES = [[34.4, 43.4], [59.9, 74.4]], WAY = (() => { const l = crossing(8), s = [0]; for (let i = 1; i < l.length; i++) s.push(s[i - 1] + Math.hypot(l[i][0] - l[i - 1][0], l[i][1] - l[i - 1][1])); return { l, s }; })();
// how far from the nearest of these entrances: under 0 in it
export function gate(x, y) { const { l, s } = WAY, all = s[s.length - 1]; let best = 1e9, at = 0, left = true; for (let i = 0; i + 1 < l.length; i++) { const [a, b] = l[i], u = l[i + 1][0] - a, v = l[i + 1][1] - b, t = Math.max(0, Math.min(1, ((x - a) * u + (y - b) * v) / (u * u + v * v))), d = Math.hypot(x - a - u * t, y - b - v * t); if (d < best) { best = d; at = s[i] + t * (s[i + 1] - s[i]); left = u * (y - b) - v * (x - a) > 0; } } if (!left) at = all - at; return Math.min(...GATES.map(([a, b]) => Math.max(a - at, at - b))); }
const thick = (x, y) => { const t = Math.max(0, Math.min(1, (gate(x, y) + 2) / 3)); return 0.55 + 0.5 * t * t * (3 - 2 * t); };
// (and, 16 Dec 2026, "the side would still be the grass land": the same along both sides of the lanes. Steep, all of them: meadow all through, as anywhere else, not earth with tufts)
const strip = (x, y, k) => Math.max(C[k] > 9 ? -99 : Math.min(thick(x, y) - Math.abs(C[k] - CROSS - 0.65 - 0.15 * Math.sin(0.5 * x + 0.8 * y)), L[k] + rim(x, y)) * 6.5, L[k] > 9 ? -99 : Math.min(VERGE / 2 - Math.abs(L[k] - VERGE / 2 + rim(x, y)), C[k] - CROSS + rim(x, y)) * 6.5);
const B = new Float32Array(GW * GH), W = new Float32Array(GW * GH); for (let j = 0; j < GH; j++) for (let i = 0; i < GW; i++) { const k = j * GW + i, x = GX + i, y = GY + j, p = Math.min(L[k], C[k] - CROSS); W[k] = p; B[k] = Math.max(Math.min(F[k] + wave(x, y), (p + rim(x, y)) * 5), strip(x, y, k)); }
export const bd = (x, y) => at(B, x, y);
// how far from the edge of the nearest lane, or of the crossing: under 0 on them
export const way = (x, y) => at(W, x, y);
// the titans' own ground: under 0 on it. Never the lanes, the crossing or the bases' paving
export const wild = (x, y) => Math.max(at(F, x, y) + 1, 2 - at(W, x, y), ...PAVED.map((p) => p.r + 4 - Math.hypot(x - p.x, y - p.y)));
// for the shaders: the same in a picture (r: edge, g: bd, b: the way to the nearest lane or the crossing)
let pic = null;
export function landPicture(THREE) { if (pic) return pic; const d = new Uint16Array(GW * GH * 4), h = THREE.DataUtils.toHalfFloat; for (let k = 0; k < GW * GH; k++) { d[k * 4] = h(E[k]); d[k * 4 + 1] = h(B[k]); d[k * 4 + 2] = h(W[k]); d[k * 4 + 3] = h(F[k]); } pic = new THREE.DataTexture(d, GW, GH, THREE.RGBAFormat, THREE.HalfFloatType); pic.minFilter = pic.magFilter = THREE.LinearFilter; pic.generateMipmaps = false; pic.needsUpdate = true; return pic; }
export const LAND = `uniform highp sampler2D uLand; vec4 land(vec2 p) { return textureLod(uLand, (p - vec2(${GX}.0, ${GY}.0) + 0.5) / vec2(${GW}.0, ${GH}.0), 0.0); } float edge(vec2 p) { return land(p).r; } float bd(vec2 p) { return land(p).g; } `;
