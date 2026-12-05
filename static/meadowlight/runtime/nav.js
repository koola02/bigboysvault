// MEADOWLIGHT — navigation for villagers (Tutorial Part 11.6). A 2 m grid over the playable land says where people may
// walk (not in water, not up cliffs, not through buildings) and what it costs (roads and paths are cheapest, so
// villagers keep to them like real people). Routes are found with A* and then smoothed into natural lines.
import { heightAt, waterLevelAt, slopeAt, curves } from '../world/terrain.js';
import { WORLD, FOUNTAIN } from '../world/layout.js';

const GS = 2, H = WORLD.half - 8, N = Math.floor((H * 2) / GS);
export function createNav(buildings) {
  const cost = new Float32Array(N * N);              // 0 = blocked
  const cx = (x) => Math.floor((x + H) / GS), cz = (z) => Math.floor((z + H) / GS), wx = (i) => -H + (i + 0.5) * GS;
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const x = wx(i), z = wx(j), wl = waterLevelAt(x, z), h = heightAt(x, z);
    let c = 3;
    if (wl != null && wl - h > 0.15) c = 0;
    else if (slopeAt(x, z) > 0.32) c = 0;
    else { for (const n of curves.near(x, z, 6)) if (n.data.kind === 'road' && n.d < n.data.road.width / 2 + 1.5) { c = 1; break; } }
    if (Math.hypot(x - FOUNTAIN.x, z - FOUNTAIN.z) < FOUNTAIN.r + 0.8) c = 0;
    cost[j * N + i] = c;
  }
  // buildings block their footprint; their entrance cell stays open
  for (const b of buildings) {
    const f = b.footprint; if (!f) continue;
    for (let j = Math.max(0, cz(f.z0) - 1); j <= Math.min(N - 1, cz(f.z1) + 1); j++) for (let i = Math.max(0, cx(f.x0) - 1); i <= Math.min(N - 1, cx(f.x1) + 1); i++) cost[j * N + i] = 0;
    if (b.entrance) { const i = cx(b.entrance.x), j = cz(b.entrance.z); for (let a = -1; a <= 1; a++) for (let c2 = -1; c2 <= 1; c2++) { const k = (j + c2) * N + (i + a); if (k >= 0 && k < N * N && cost[k] === 0 && Math.hypot(wx(i + a) - b.entrance.x, wx(j + c2) - b.entrance.z) < 2.2) cost[k] = 2; } }
  }
  const open = new Float32Array(N * N), came = new Int32Array(N * N), gScore = new Float32Array(N * N), stamp = new Uint32Array(N * N); let run = 1;
  const heap = [];
  const push = (k, f) => { heap.push([f, k]); let i = heap.length - 1; while (i > 0) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } };
  const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let i = 0; for (;;) { const l = 2 * i + 1, r = l + 1; let m = i; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (r < heap.length && heap[r][0] < heap[m][0]) m = r; if (m === i) break; [heap[m], heap[i]] = [heap[i], heap[m]]; i = m; } } return top; };
  function nearestOpen(i, j) { for (let r = 0; r < 8; r++) for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) { const ii = i + a, jj = j + b; if (ii >= 0 && jj >= 0 && ii < N && jj < N && cost[jj * N + ii] > 0) return [ii, jj]; } return null; }
  function line(a, b) {          // is the straight line between two cells all walkable? (for smoothing)
    const [i0, j0] = a, [i1, j1] = b, n = Math.max(Math.abs(i1 - i0), Math.abs(j1 - j0));
    for (let s = 0; s <= n; s++) { const i = Math.round(i0 + ((i1 - i0) * s) / n), j = Math.round(j0 + ((j1 - j0) * s) / n); const c = cost[j * N + i]; if (!c || c > 2.5 && cost[j0 * N + i0] < 2) return false; }
    return true;
  }
  return {
    // a list of [x, z] points from a to b (both world positions), or null when there is no way
    path(ax, az, bx, bz, maxNodes = 40000) {
      let s = nearestOpen(cx(ax), cz(az)), g = nearestOpen(cx(bx), cz(bz)); if (!s || !g) return null;
      run++; heap.length = 0; const S = s[1] * N + s[0], G = g[1] * N + g[0];
      stamp[S] = run; gScore[S] = 0; came[S] = -1; push(S, 0); let n = 0, found = false;
      while (heap.length && n++ < maxNodes) {
        const [, k] = pop(); if (k === G) { found = true; break; }
        const i = k % N, j = (k / N) | 0;
        for (let d = 0; d < 8; d++) {
          const di = [1, -1, 0, 0, 1, 1, -1, -1][d], dj = [0, 0, 1, -1, 1, -1, 1, -1][d], ii = i + di, jj = j + dj;
          if (ii < 0 || jj < 0 || ii >= N || jj >= N) continue; const kk = jj * N + ii, c = cost[kk]; if (!c) continue;
          if (di && dj && (!cost[j * N + ii] || !cost[jj * N + i])) continue;
          const ng = gScore[k] + c * (di && dj ? 1.414 : 1);
          if (stamp[kk] !== run || ng < gScore[kk]) { stamp[kk] = run; gScore[kk] = ng; came[kk] = k; push(kk, ng + Math.hypot(ii - g[0], jj - g[1]) * 1.0); }
        }
      }
      if (!found) return null;
      const cells = []; for (let k = G; k !== -1; k = came[k]) cells.push([k % N, (k / N) | 0]); cells.reverse();
      // smooth: skip cells while a straight walk is clear
      const out = [cells[0]]; let a = 0;
      for (let k = 2; k < cells.length; k++) if (!line(cells[a], cells[k])) { out.push(cells[k - 1]); a = k - 1; }
      out.push(cells[cells.length - 1]);
      const pts = out.map(([i, j]) => [wx(i), wx(j)]); pts[pts.length - 1] = [bx, bz]; return pts;
    },
    open(x, z) { const i = cx(x), j = cz(z); return i >= 0 && j >= 0 && i < N && j < N && cost[j * N + i] > 0; },
  };
}
