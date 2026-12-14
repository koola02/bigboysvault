// The way round the rocks for whoever this page moves by itself on the battle map: the titans (the owner, 15 Dec 2026: "Adjust the AI attack of the titans as well smartly"; "The curve rocks on the map ... serve as a wall").
// The ground in squares of two by two: which of them one can stand on, and from there the way to a place. `of(x, y)`: whose ground it is (0 nobody's); a way never leaves it.
export function createWay(W, of) {
  const C = 2, X0 = W.x0, Y0 = W.y0, NX = Math.ceil((W.x1 - X0) / C), NY = Math.ceil((W.y1 - Y0) / C), N = NX * NY; let ok = null;
  const mid = (i) => [X0 + ((i % NX) + 0.5) * C, Y0 + (Math.floor(i / NX) + 0.5) * C], cell = (x, y) => { const i = Math.floor((x - X0) / C), j = Math.floor((y - Y0) / C); return i < 0 || j < 0 || i >= NX || j >= NY ? -1 : j * NX + i; };
  function lay() { ok = new Uint8Array(N); for (let i = 0; i < N; i++) { const [x, y] = mid(i), s = of(x, y); if (!s) continue; let lo = 1e9, hi = -1e9; for (const [a, b] of [[0, 0], [0.9, 0], [-0.9, 0], [0, 0.9], [0, -0.9], [0.7, 0.7], [-0.7, 0.7], [0.7, -0.7], [-0.7, -0.7]]) { const h = W.heightAt(x + a, y + b); lo = Math.min(lo, h); hi = Math.max(hi, h); } if (hi - lo < 1.1 && hi < 1.6) ok[i] = s; } }
  // the nearest square one can stand on
  function near(x, y, s) { const c = cell(x, y); if (c >= 0 && ok[c] === s) return c; let best = -1, d = 1e9; const I = Math.floor((x - X0) / C), J = Math.floor((y - Y0) / C); for (let j = J - 4; j <= J + 4; j++) for (let i = I - 4; i <= I + 4; i++) { if (i < 0 || j < 0 || i >= NX || j >= NY) continue; const k = j * NX + i; if (ok[k] !== s) continue; const l = Math.hypot(i - I, j - J); if (l < d) { d = l; best = k; } } return best; }
  // nothing in the way, in a straight line?
  function clear(x, y, X, Y, s) { if (!ok) lay(); const n = Math.ceil(Math.hypot(X - x, Y - y) / 0.8); for (let k = 1; k < n; k++) { const c = cell(x + ((X - x) * k) / n, y + ((Y - y) * k) / n); if (c < 0 || ok[c] !== s) return false; } return true; }
  // from (x, y) to (X, Y): where to go first, as far along the way as one can see; null if there is none
  const far = new Uint16Array(N); let list = new Int32Array(N);
  function next(x, y, X, Y, s) {
    if (!ok) lay(); const a = near(x, y, s), b = near(X, Y, s); if (a < 0 || b < 0) return null; if (a === b) return [X, Y]; far.fill(65535); far[b] = 0; list[0] = b; let h = 0, t = 1;
    while (h < t && far[a] === 65535) { const c = list[h++], i = c % NX, j = (c / NX) | 0; for (const [p, q] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) { const I = i + p, J = j + q; if (I < 0 || J < 0 || I >= NX || J >= NY) continue; const k = J * NX + I; if (ok[k] !== s || far[k] !== 65535 || (p && q && (ok[c + p] !== s || ok[c + q * NX] !== s))) continue; far[k] = far[c] + 1; list[t++] = k; } }
    if (far[a] === 65535) return null; let c = a, to = mid(a); for (let n = 0; n < 14 && c !== b; n++) { const i = c % NX, j = (c / NX) | 0; let best = c; for (let q = -1; q <= 1; q++) for (let p = -1; p <= 1; p++) { const I = i + p, J = j + q; if (I < 0 || J < 0 || I >= NX || J >= NY) continue; const k = J * NX + I; if (far[k] < far[best] && !(p && q && (ok[c + p] !== s || ok[c + q * NX] !== s))) best = k; } if (best === c) break; c = best; const m = mid(c); if (n > 0 && !clear(x, y, m[0], m[1], s)) break; to = m; } return to;
  }
  return { next, clear, free: (x, y, s) => { if (!ok) lay(); const c = cell(x, y); return c >= 0 && ok[c] === s; } };
}
