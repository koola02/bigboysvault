// Release 43 (the owner, 27 Nov 2026: "do a full audit to find out what is causing the lag on mobile devices when
// walking ... proceed with all"): the map Pokémon's walking, resting and flying sheets are made ready here, away from the
// game's screen, so walking never stops while a new Pokémon comes into view, and each sheet is kept only at the size it
// is drawn (a phone's memory is small). The look is the one approved in releases 41b and 41c: the sheet enlarged four
// times (Scale2x twice: smooth diagonals from its own colours), its dark outline thinned to a fine edge, then shrunk once,
// smoothly, to the size it is drawn on this screen. A shiny's colours are put on first, from its palette.
//
// In:  { id, png (base64), fw, fh, t (drawn pixels per sheet pixel), pal (shiny palette rows or null) }
// Out: { id, bmp (ImageBitmap), fw, fh (a frame, drawn pixels) } or { id, error }
'use strict';

function scale2x(a, w, h) {
  const W2 = w * 2, b = new Uint32Array(W2 * h * 2);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const P = a[y * w + x], A = y > 0 ? a[(y - 1) * w + x] : P, D = y < h - 1 ? a[(y + 1) * w + x] : P, C = x > 0 ? a[y * w + x - 1] : P, B = x < w - 1 ? a[y * w + x + 1] : P;
    const o = (y * 2) * W2 + x * 2;
    b[o] = C === A && C !== D && A !== B ? A : P;
    b[o + 1] = A === B && A !== C && B !== D ? B : P;
    b[o + W2] = D === C && D !== B && C !== A ? C : P;
    b[o + W2 + 1] = B === D && B !== A && D !== C ? D : P;
  }
  return b;
}

// The dark outline (edge pixels clearly darker than what lies just inside them) thinned to its outermost sliver on the
// enlarged sheet `b` (K times the source `a`); the rest of it takes the colour of its neighbour further in.
function thinEdge(b, W, H, a, sw, sh) {
  const op = (i) => (a[i] >>> 24) > 40, lum = (v) => (v & 255) * 3 + ((v >>> 8) & 255) * 6 + ((v >>> 16) & 255);
  const edge = new Uint8Array(sw * sh);
  for (let y = 0; y < sh; y++) for (let x = 0; x < sw; x++) {
    const i = y * sw + x; if (!op(i)) continue;
    if (x === 0 || y === 0 || x === sw - 1 || y === sh - 1 || !op(i - 1) || !op(i + 1) || !op(i - sw) || !op(i + sw)) edge[i] = 1;
  }
  const ink = new Set();
  for (let y = 1; y < sh - 1; y++) for (let x = 1; x < sw - 1; x++) {
    const i = y * sw + x; if (!edge[i]) continue;
    let n = 0, sum = 0;
    for (const j of [i - 1, i + 1, i - sw, i + sw]) if (op(j) && !edge[j]) { n++; sum += lum(a[j]); }
    if (n && lum(a[i]) < sum / n - 120) ink.add(a[i]);
  }
  if (!ink.size) return;
  const K = W / sw, bo = (i) => (b[i] >>> 24) > 40, dist = new Uint8Array(W * H);
  let layer = [];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x; if (!bo(i)) continue;
    if (x === 0 || y === 0 || x === W - 1 || y === H - 1 || !bo(i - 1) || !bo(i + 1) || !bo(i - W) || !bo(i + W)) { dist[i] = 1; layer.push(i); }
  }
  for (let k = 2; k <= K + 1 && layer.length; k++) {
    const next = [];
    for (const i of layer) for (const j of [i - 1, i + 1, i - W, i + W]) if (j >= 0 && j < W * H && !dist[j] && bo(j)) { dist[j] = k; next.push(j); }
    layer = next;
  }
  const todo = new Uint8Array(W * H), byK = [];
  for (let i = 0; i < W * H; i++) if (dist[i] >= 2 && ink.has(b[i])) { todo[i] = 1; (byK[dist[i]] = byK[dist[i]] || []).push(i); }
  for (let k = K + 1; k >= 2; k--) for (const i of byK[k] || []) {
    let got = 0;
    for (const j of [i - 1, i + 1, i - W, i + W, i - W - 1, i - W + 1, i + W - 1, i + W + 1]) if (j >= 0 && j < W * H && bo(j) && !todo[j] && (dist[j] === 0 || dist[j] > k)) { got = b[j]; break; }
    if (got) { b[i] = got; todo[i] = 0; }
  }
}

// A shiny's colours: every colour takes the shiny colour of its nearest usual colour, keeping its own shade.
function recolour(a, pal) {
  const memo = new Map(), cl = (v) => Math.max(0, Math.min(255, Math.round(v)));
  for (let i = 0; i < a.length; i++) {
    const v = a[i]; if (!(v >>> 24)) continue;
    let o = memo.get(v);
    if (o === undefined) {
      const r = v & 255, g = (v >>> 8) & 255, bl = (v >>> 16) & 255;
      let bd = Infinity, bp = null;
      for (const p of pal) { const dr = r - p[0], dg = g - p[1], db = bl - p[2], d = dr * dr * 3 + dg * dg * 4 + db * db * 2; if (d < bd) { bd = d; bp = p; } }
      o = bp && bd < 9 * 70 * 70 ? ((v & 0xff000000) | (cl(bp[5] + bl - bp[2]) << 16) | (cl(bp[4] + g - bp[1]) << 8) | cl(bp[3] + r - bp[0])) >>> 0 : v;
      memo.set(v, o);
    }
    a[i] = o;
  }
}

async function make(q) {
  const bin = atob(q.png), bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  const src = await createImageBitmap(new Blob([bytes], { type: 'image/png' }));
  const w = src.width, h = src.height, sc = new OffscreenCanvas(w, h), sg = sc.getContext('2d');
  sg.drawImage(src, 0, 0); src.close();
  const a = new Uint32Array(sg.getImageData(0, 0, w, h).data.buffer);
  if (q.pal) recolour(a, q.pal);
  const b = scale2x(scale2x(a, w, h), w * 2, h * 2);
  thinEdge(b, w * 4, h * 4, a, w, h);
  const big = new OffscreenCanvas(w * 4, h * 4);
  big.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(b.buffer), w * 4, h * 4), 0, 0);
  const n = Math.max(1, Math.round(w / q.fw)), rows = Math.max(1, Math.round(h / q.fh));
  const fw = Math.max(1, Math.round(q.fw * q.t)), fh = Math.max(1, Math.round(q.fh * q.t));
  // shrunk in halves until it is less than twice its drawn size, then once to the size: smooth, never blurred
  let cur = big, cw = w * 4, ch = h * 4;
  while (cw / 2 >= n * fw * 1.2 && ch / 2 >= rows * fh * 1.2) {
    const half = new OffscreenCanvas(Math.ceil(cw / 2), Math.ceil(ch / 2)), hg = half.getContext('2d');
    hg.imageSmoothingEnabled = true; hg.imageSmoothingQuality = 'high'; hg.drawImage(cur, 0, 0, half.width, half.height);
    cur = half; cw = half.width; ch = half.height;
  }
  const kx = cw / w, ky = ch / h;
  const out = new OffscreenCanvas(n * fw, rows * fh), og = out.getContext('2d');
  og.imageSmoothingEnabled = true; og.imageSmoothingQuality = 'high';
  for (let r = 0; r < rows; r++) for (let f = 0; f < n; f++) og.drawImage(cur, f * q.fw * kx, r * q.fh * ky, q.fw * kx, q.fh * ky, f * fw, r * fh, fw, fh);
  return { bmp: out.transferToImageBitmap(), fw, fh };
}

self.onmessage = (e) => {
  const q = e.data;
  make(q).then((r) => self.postMessage({ id: q.id, ...r }, [r.bmp])).catch((err) => self.postMessage({ id: q.id, error: String(err && err.message || err) }));
};
