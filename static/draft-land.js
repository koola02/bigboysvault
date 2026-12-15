// The plan of the battle map (the owner, 15 Dec 2026, with a picture: GPTcode/docs/MAP-LAYOUT-15DEC.png): "We will add two lanes left and right parts of the map - a bit smaller ground pathway - keep the curvy design;
// the middle part is the dangerous area where titans chase and attack - existing rocky ground terrain"; "the river area is safe to go to as well"; "Cut off the extra spaces specially the back of the bases"; "All the rocky
// ground terrain are the titans chase attack area"; "The curve rocks on the map make them a bit tall - they serve as a wall". One plan for everything that goes by it: the ground's drawing, the wall round the map, the small map,
// the titans, and the programs that make the rocks (GPTcode/3d/out/two_lanes/land.mjs). Turned half round it is the same map: what is written here is one half, `half` gives the other.
// Written in the squares of the owner's picture, 140 x 280 from its upper left corner; the map's own begin at (-42, -112).
const X0 = -42, Y0 = -112, half = ([x, y]) => [140 - x, 280 - y], put = (l) => l.map(([x, y]) => [x + X0, y + Y0]);
// a line through all of these, round at every one (n pieces between two)
export function round(p, n) { const q = [p[0], ...p, p[p.length - 1]], out = []; for (let i = 1; i < q.length - 2; i++) { const [a, b, c, d] = q.slice(i - 1, i + 3); for (let k = 0; k < n; k++) { const t = k / n, f = (j) => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t * t * t); out.push([f(0), f(1)]); } } out.push(p[p.length - 1]); return out; }
const back = (l) => [...l].reverse(), CORNER = [[70, -0.2], [59, 1], [50, 7], [45, 17], [37, 25], [23, 30], [11, 38], [4.5, 50], [1.8, 66], [0.8, 90], [0.6, 140]];
const WEST = [...CORNER, ...back(CORNER.slice(0, -1)).map(([x, y]) => [x, 280 - y])];
// the border, all the way round
export const border = (n) => { const w = round(WEST, n); return put([...w, ...back(w).slice(1, -1).map(([x, y]) => [140 - x, y])]); };
const LEFT = [[50, 35], [42, 37], [32, 42], [19, 56], [12.5, 77], [13, 96], [18, 110], [16, 124], [12, 138], [13, 158], [16, 176], [12, 200], [17, 223], [32, 239], [42, 244], [51, 246]], CROSSING = [[17, 113], [28, 116], [48, 125], [70, 140], [92, 155], [112, 164], [123, 167]];
// the two lanes, each from the dark base (the upper one) to the blue one: 0 the left one, 1 the right one; and the safe way across, from the left lane to the right
export const lanes = (n) => [put(round(LEFT, n)), put(round(back(LEFT).map(half), n))], crossing = (n) => put(round(CROSSING, n));
export const LANE = 3.6, CROSS = 4.6, VERGE = 5.1;      // (half as wide as they are)
// the rocky ground
const FIELD = [[70, 54], [43, 55], [24, 62], [21, 80], [24, 96], [19, 110], [21, 122], [24, 140], [30, 152], [29, 168], [23, 180], [20, 200], [24, 221], [42, 228]], field = (n) => { const p = [...FIELD, ...FIELD.map(half)]; return put(round([...p, p[0]], n)); };
const both = (l) => [...l, ...l.map((g) => g.map(half))].map(put);
// the walls of rock, bowed as drawn; and the low walls of stone against the side of them the paths go by, neither end covered (the owner, 15 Dec 2026; GPTcode/3d/out/two_lanes/hug.py)
export const ROCKS = both([[[55.2, 64.1], [44.8, 62.1], [35.3, 67], [28.9, 76.9], [27.8, 89.2], [32.6, 99.8]], [[82.2, 71.1], [88.6, 62.5], [98.9, 61.5], [108.9, 68.4], [113.2, 79.3], [111.1, 92.5]], [[56, 99.8], [51.5, 108.4], [57.1, 116.7], [64.7, 119.8]], [[107.6, 119.8], [111.1, 129.3], [110.8, 140], [106, 147], [97.3, 146.1], [88.9, 140.5], [83.5, 134.6]]]);
export const FENCES = both([[[48.8, 58.4], [42.2, 59.0], [36.5, 62.4], [32.0, 66.2], [27.9, 70.8], [25.1, 76.5], [24.7, 82.4], [24.4, 88.6], [25.9, 94.9]], [[84.0, 63.5], [88.2, 59.3], [94.3, 57.6], [100.6, 58.1], [105.8, 61.0], [109.8, 64.7], [113.6, 69.2], [115.8, 74.7], [116.6, 80.5], [116.4, 86.2]], [[50.7, 103.7], [49.0, 108.7], [50.0, 114.4], [53.2, 118.0], [57.7, 120.7]], [[113.9, 125.2], [114.7, 131.1], [115.0, 137.2], [113.4, 143.1], [109.3, 149.0], [101.8, 150.6], [95.8, 149.3], [90.7, 145.8], [86.2, 142.1]]]);
// where the titans live, four on each half (the dark one's, then the same turned half round); the towers: [side (0 the blue one), lane, which of the two (0 the outer, 1 the one by the base), x, y]
const HOMES = [[46, 82], [95.5, 80.5], [72, 104], [104, 124]];
export const DENS = put([...HOMES, ...HOMES.map(half)]);
const DARK = [[0, 1, 17.5, 48.4], [0, 0, 6.8, 93], [1, 1, 122.5, 48.4], [1, 0, 130.4, 106]];
export const TOWERS = [...DARK.map(([l, t, x, y]) => { const [a, b] = half([x, y]); return [0, 1 - l, t, a + X0, b + Y0]; }), ...DARK.map(([l, t, x, y]) => [1, l, t, x + X0, y + Y0])];
export const PAVED = [{ x: 28, y: 147, r: 34 }, { x: 28, y: -91, r: 34 }];

// ---------------------------------------------------------------- how far it is to each of these, worked out once for every square and some way round the map; between two of them in a straight line
export const GX = -72, GY = -142, GW = 201, GH = 341;
const far = (l, shut) => { const m = l.length - (shut ? 0 : 1), S = new Float64Array(m * 5); for (let i = 0; i < m; i++) { const [a, b] = l[i], [c, d] = l[(i + 1) % l.length], x = c - a, y = d - b; S.set([a, b, x, y, 1 / Math.max(1e-9, x * x + y * y)], i * 5); }
  return (x, y) => { let best = 1e9, odd = false; for (let i = 0; i < S.length; i += 5) { const px = x - S[i], py = y - S[i + 1], vx = S[i + 2], vy = S[i + 3], t = Math.max(0, Math.min(1, (px * vx + py * vy) * S[i + 4])), ex = px - vx * t, ey = py - vy * t, d = ex * ex + ey * ey; if (d < best) best = d; if (shut && (py < 0) !== (py - vy < 0) && px < (py / vy) * vx) odd = !odd; } return odd ? -Math.sqrt(best) : Math.sqrt(best); }; };
function chart(f) {      // every fourth square first; those in between only near the line itself
  const v = new Float32Array(GW * GH), C = 4; for (let j = 0; j < GH; j += C) for (let i = 0; i < GW; i += C) v[j * GW + i] = f(GX + i, GY + j);
  for (let j = 0; j < GH - 1; j += C) for (let i = 0; i < GW - 1; i += C) { const a = v[j * GW + i], b = v[j * GW + i + C], c = v[(j + C) * GW + i], d = v[(j + C) * GW + i + C], near = Math.min(Math.abs(a), Math.abs(b), Math.abs(c), Math.abs(d)) < 13; for (let q = 0; q <= C; q++) for (let p = 0; p <= C; p++) { if (!(p % C) && !(q % C)) continue; const k = (j + q) * GW + i + p, s = p / C, t = q / C; v[k] = near ? f(GX + i + p, GY + j + q) : (a * (1 - s) + b * s) * (1 - t) + (c * (1 - s) + d * s) * t; } }
  return v;
}
const E = chart(far(border(4), true)), F = chart(far(field(3), true)), L = (() => { const [a, b] = lanes(3).map((l) => far(l)); return chart((x, y) => Math.min(a(x, y), b(x, y))); })(), C = chart(far(crossing(3)));
const at = (v, x, y) => { const X = Math.max(0, Math.min(GW - 1.001, x - GX)), Y = Math.max(0, Math.min(GH - 1.001, y - GY)), i = X | 0, j = Y | 0, s = X - i, t = Y - j, k = j * GW + i; return (v[k] * (1 - s) + v[k + 1] * s) * (1 - t) + (v[k + GW] * (1 - s) + v[k + GW + 1] * s) * t; };
// how far outside the map (x, y) is: under 0 inside
export const edge = (x, y) => at(E, x, y);
// bare earth: under 0 on the rocky ground, the lanes and the crossing, over 0 out on the grass, its rim a little uneven
const wave = (x, y) => 0.9 * Math.sin(0.31 * y + 0.12 * x + 1) + 0.7 * Math.sin(0.23 * x - 0.47 * y + 0.6), rim = (x, y) => 0.4 * Math.sin(0.9 * y + 0.5 * x);
// (the owner, 15 Dec 2026: "add thin strip of grassy area on the side of safe road") along both edges of the crossing, where the titans' ground begins, from lane to lane
// ("the entrance should have thinner grass area to signify an entrance") thinner where one goes in between the rocks: from where to where along the crossing, on its one side; on the other the same from its other end
const GATES = [[12, 22.5], [53, 77], [90, 105]], WAY = (() => { const l = crossing(8), s = [0]; for (let i = 1; i < l.length; i++) s.push(s[i - 1] + Math.hypot(l[i][0] - l[i - 1][0], l[i][1] - l[i - 1][1])); return { l, s }; })();
// how far from the nearest of these entrances: under 0 in it
export function gate(x, y) { const { l, s } = WAY, all = s[s.length - 1]; let best = 1e9, at = 0, left = true; for (let i = 0; i + 1 < l.length; i++) { const [a, b] = l[i], u = l[i + 1][0] - a, v = l[i + 1][1] - b, t = Math.max(0, Math.min(1, ((x - a) * u + (y - b) * v) / (u * u + v * v))), d = Math.hypot(x - a - u * t, y - b - v * t); if (d < best) { best = d; at = s[i] + t * (s[i + 1] - s[i]); left = u * (y - b) - v * (x - a) > 0; } } if (!left) at = all - at; return Math.min(...GATES.map(([a, b]) => Math.max(a - at, at - b))); }
const thick = (x, y) => { const t = Math.max(0, Math.min(1, (gate(x, y) + 2.5) / 3.5)); return 0.85 + 0.9 * t * t * (3 - 2 * t); };
const verge = (x, y, k) => C[k] > 9 ? -99 : Math.min(1.7, thick(x, y) + 0.3 * Math.min(1, thick(x, y) - 0.5) * Math.sin(0.37 * x - 0.21 * y) - Math.abs(C[k] - VERGE - 0.25 * Math.sin(0.5 * x + 0.8 * y)), L[k] - LANE + rim(x, y)) * 6.5;      // (steep: meadow all through, as anywhere else, not earth with tufts)
const B = new Float32Array(GW * GH), W = new Float32Array(GW * GH); for (let j = 0; j < GH; j++) for (let i = 0; i < GW; i++) { const k = j * GW + i, x = GX + i, y = GY + j, p = Math.min(L[k] - LANE, C[k] - CROSS); W[k] = p; B[k] = Math.max(Math.min(F[k] + wave(x, y), (p + rim(x, y)) * 1.8), verge(x, y, k)); }
export const bd = (x, y) => at(B, x, y);
// the titans' own ground: under 0 on it. Never the lanes, the crossing or the bases' paving
export const wild = (x, y) => Math.max(at(F, x, y) + 1.5, 1.2 - at(W, x, y), ...PAVED.map((p) => p.r + 2 - Math.hypot(x - p.x, y - p.y)));
// for the shaders: the same in a picture (r: edge, g: bd, b: the way to the nearest lane or the crossing)
let pic = null;
export function landPicture(THREE) { if (pic) return pic; const d = new Uint16Array(GW * GH * 4), h = THREE.DataUtils.toHalfFloat; for (let k = 0; k < GW * GH; k++) { d[k * 4] = h(E[k]); d[k * 4 + 1] = h(B[k]); d[k * 4 + 2] = h(W[k]); d[k * 4 + 3] = h(F[k]); } pic = new THREE.DataTexture(d, GW, GH, THREE.RGBAFormat, THREE.HalfFloatType); pic.minFilter = pic.magFilter = THREE.LinearFilter; pic.generateMipmaps = false; pic.needsUpdate = true; return pic; }
export const LAND = `uniform highp sampler2D uLand; vec4 land(vec2 p) { return textureLod(uLand, (p - vec2(${GX}.0, ${GY}.0) + 0.5) / vec2(${GW}.0, ${GH}.0), 0.0); } float edge(vec2 p) { return land(p).r; } float bd(vec2 p) { return land(p).g; } `;
