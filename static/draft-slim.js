// A phone keeps everything once, and only what it needs (the owner, 14 Dec 2026: "check that every single phone loads the game properly"). Measured in Safari on an iPhone: what had been handed to the graphics chip was kept a
// second time by the page itself, unpacked: 200 MB of pictures in the lobby, 350 MB in a battle, and the shapes of the whole map; and every character anybody had looked at stayed for good, up to a gigabyte after all eight. That is
// what Safari closes a page for. Here, on phones only:
//   a picture, once it is on the chip, is let go by the page; it comes back by itself from its file, still packed, if it is ever drawn again;   the map's shapes too, but for those that move;
//   a character's pictures are together no more than a phone can show (`BUDGET`, in picture dots);   a character nobody has seen for a while leaves the chip and the page, and is read again, from this device's own store, when picked;
//   one character's file is opened at a time.
// `light` (0 to 3, static/draft-safe.js): smaller still, for a phone that has had to close the game before.
export function createSlim({ THREE, light = 0, inner = () => null }) {
  const MOST = [2048, 1280, 1024, 640][light], PEOPLE = [1536, 1024, 768, 512][light], BUDGET = [7.5e6, 4e6, 2.2e6, 1.2e6][light], SMALL = 100000, AWAY = 12000;
  const size = (i) => [i.naturalWidth || i.width || 0, i.naturalHeight || i.height || 0], is = (i, n) => typeof window[n] === 'function' && i instanceof window[n];
  const smaller = (i, most) => { const [w, h] = size(i), k = most / Math.max(w, h); if (!(k < 1)) return i; const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w * k)); c.height = Math.max(1, Math.round(h * k)); const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(i, 0, 0, c.width, c.height); c.way = wayOf(i, most); c.once = true; return c; };
  // where a picture came from, if it can be had again: {src, most} a file of its own, {blob, k} a piece of a character's file, packed
  const wayOf = (i, most = 0) => (i.way ? (i.way.blob ? i.way : { src: i.way.src, most: Math.min(i.way.most || 9999, most || 9999) }) : is(i, 'HTMLImageElement') && /^https?:/.test(i.src) ? { src: i.src, most } : null);
  const held = (i) => is(i, 'HTMLImageElement') || is(i, 'ImageBitmap') || (is(i, 'HTMLCanvasElement') && i.once);      // (a canvas is somebody's drawing, changed again and again, unless it was made here)
  // ---------------------------------------------------------------- before it goes to the chip: not bigger than it need be
  const set = Object.getOwnPropertyDescriptor(THREE.Texture.prototype, 'needsUpdate').set;
  Object.defineProperty(THREE.Texture.prototype, 'needsUpdate', { configurable: true, set(v) { if (v === true) try { fit(this); } catch (err) { console.error(err); } set.call(this, v); } });
  function fit(t) { const i = t.source && t.source.data; if (!i || i.gone || i.way || !(is(i, 'HTMLImageElement') || is(i, 'ImageBitmap'))) return; const c = smaller(i, /draft-people/.test(i.src || '') ? PEOPLE : MOST); if (c === i) return; t.source.data = c; if (i.close) i.close(); }
  // ---------------------------------------------------------------- once it is there: gone from the page
  const off = new Map(), seen = new Map(), keep = new WeakSet();      // (off: what the chip has let go, seen: the big ones on it, and when they were last in the game; keep: pictures that more than one thing is made of, each in its own way)
  function let1(t) {
    const s = t.source, i = s && s.data; if (!i || i.gone || keep.has(s)) return;
    if (t.isDataArrayTexture) { if (i.data && i.data.byteLength > SMALL) s.data = { data: null, width: i.width, height: i.height, depth: i.depth }; return; }      // (the faces' and bodies' other shapes, as the chip wants them)
    if (!held(i)) return; off.delete(s); const [w, h] = size(i); if (w * h < SMALL) return; const way = wayOf(i); if (way && /draft-swords/.test(way.src)) return;      // (these are drawn from again)
    s.data = { width: w, height: h, gone: true, way, get complete() { back(s); return false; } }; if (way && w * h > 3e5) seen.set(t, performance.now()); if (i.close) i.close(); if (is(i, 'HTMLCanvasElement')) i.width = i.height = 1;
  }
  Object.defineProperty(THREE.Texture.prototype, 'onUpdate', { configurable: true, get() { return this.then1 || let1; }, set(f) { this.then1 = f || null; } });
  // ... and back again
  const coming = new Map(), OPEN = { premultiplyAlpha: 'none', colorSpaceConversion: 'none' };
  async function unpack(way) {
    // (how big it is is known from the first time: unpacked and made smaller in one go, beside the game, not in it)
    if (way.w) { try { const c = await createImageBitmap(way.blob, { ...OPEN, resizeWidth: way.w, resizeHeight: way.h, resizeQuality: 'high' }); c.way = way; return c; } catch (_) { way.w = 0; } }
    const b = await createImageBitmap(way.blob, OPEN); let c = b;
    if (way.k < 1 && Math.max(b.width, b.height) > 512) { try { c = await createImageBitmap(b, { ...OPEN, resizeWidth: Math.max(1, Math.round(b.width * way.k)), resizeHeight: Math.max(1, Math.round(b.height * way.k)), resizeQuality: 'high' }); b.close(); way.w = c.width; way.h = c.height; } catch (_) { c = b; } } c.way = way; return c;
  }
  const image = (way) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(way.most ? smaller(i, way.most) : i); i.onerror = no; i.src = way.src; });
  function back(s) {
    const g = s.data; if (!g || !g.gone || !g.way) return Promise.resolve(); if (coming.has(s)) return coming.get(s);
    const p = (g.way.blob ? unpack(g.way) : image(g.way)).then((i) => { s.data = i; coming.delete(s); }, () => { setTimeout(() => coming.delete(s), 3000); }); coming.set(s, p); return p;
  }
  const letOff = (t) => { const i = t.image; if (i && (i.gone ? i.way : wayOf(i))) { t.dispose(); off.set(t.source, t); seen.delete(t); } };
  // (14 Dec 2026: `inner`, what a paint's own drawing program is handed, the renderer knows: the paving round the bases and the tall titan's hair are only there. Not counted, the paving left the chip every sixteen seconds and came
  // straight back, and the game stood still for it each time)
  const texturesOf = (group, f = () => {}) => { const had = new Set(), one = (t) => { if (t && t.isTexture && !t.isRenderTargetTexture && !had.has(t)) { had.add(t); f(t); } }; group.traverse((o) => { for (const m of o.material ? [].concat(o.material) : []) { for (const k of Object.keys(m)) one(m[k]); for (const l of [m.uniforms, inner(m)]) if (l) for (const u of Object.values(l)) one(u && u.value); } }); return had; };
  // are all of these on the chip, or on their way there with nothing missing? What is missing is sent for
  const sent = new Set(); function ready(list, renderer) {
    let all = true; for (const t of list) { const s = t.source; if (!off.has(s)) continue; all = false; if (sent.has(s)) continue; sent.add(s); back(s).then(() => { sent.delete(s); if (s.data && !s.data.gone) { off.delete(s); renderer.initTexture(t); } }); } return all;
  }
  // all that the chip has let go of one kind (its file's name), back on it
  async function again(kind, renderer) { for (const [s, t] of [...off]) { const w = s.data && s.data.way; if (!w || !kind.test(w.of || w.src || '')) continue; await back(s); if (s.data && !s.data.gone) { off.delete(s); renderer.initTexture(t); } } }
  // now and then: whatever big picture hasn't been in the game for a while leaves the chip
  function sweep(now) { const t0 = performance.now(); for (const t of now) if (seen.has(t)) seen.set(t, t0); for (const [t, at] of seen) if (t0 - at > AWAY) letOff(t); }
  // ---------------------------------------------------------------- a character's file: one at a time, its pictures together within the budget
  // how big a picture is, from its first bytes (PNG, WebP, JPEG)
  function dims(b, o, n) {
    const d = new DataView(b, o, n), k = d.getUint32(0); if (k === 0x89504E47) return d.getUint32(16) * d.getUint32(20);
    if (k === 0x52494646) { const q = d.getUint32(12); if (q === 0x56503858) return (1 + d.getUint16(24, true) + (d.getUint8(26) << 16)) * (1 + d.getUint16(27, true) + (d.getUint8(29) << 16)); if (q === 0x5650384C) { const v = d.getUint32(21, true); return ((v & 0x3fff) + 1) * (((v >> 14) & 0x3fff) + 1); } return (d.getUint16(26, true) & 0x3fff) * (d.getUint16(28, true) & 0x3fff); }
    if (d.getUint16(0) === 0xFFD8) for (let i = 2; i < n - 9; i += 2 + d.getUint16(i + 2)) { const m = d.getUint16(i); if (m >= 0xFFC0 && m <= 0xFFCF && ![0xFFC4, 0xFFC8, 0xFFCC].includes(m)) return d.getUint16(i + 5) * d.getUint16(i + 7); }
    return 0;
  }
  const dots = (b) => { const d = new DataView(b), n = d.getUint32(12, true), j = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 20, n))), at = 28 + n; let sum = 0; for (const i of j.images || []) { const v = j.bufferViews[i.bufferView]; if (v) sum += dims(b, at + (v.byteOffset || 0), v.byteLength); } return sum; };
  let scale = 1, of = ''; THREE.ImageBitmapLoader.prototype.load = function (url, ok, _, no) {
    const u = this.manager.resolveURL((this.path || '') + url), k = scale, who = of; this.manager.itemStart(u);
    fetch(u).then((r) => r.blob()).then((blob) => unpack({ blob, k, of: who })).then((b) => { ok(b); this.manager.itemEnd(u); }, (err) => { if (no) no(err); this.manager.itemError(u); this.manager.itemEnd(u); });
  };
  let turn = Promise.resolve(); const load = (gltf, url) => {
    const p = turn.then(async () => {
      const r = await fetch(url); if (!r.ok) throw new Error(`${r.status} ${url}`); const b = await r.arrayBuffer(); let n = 0; try { n = dots(b); } catch (_) { /* as it is */ } const most = /shade_|draft-titans/.test(url) ? BUDGET / 2 : BUDGET; scale = n > most ? Math.sqrt(most / n) : 1; of = url;
      try { const g = await gltf.parseAsync(b, url.slice(0, url.lastIndexOf('/') + 1)), by = new Map(); texturesOf(g.scene, (t) => { const l = by.get(t.source) || []; l.push([t.colorSpace, t.flipY, t.wrapS, t.wrapT, t.magFilter, t.minFilter, t.anisotropy, t.generateMipmaps].join()); by.set(t.source, l); }); for (const [s, l] of by) if (new Set(l).size > 1) keep.add(s); g.parser = null; return g; } finally { scale = 1; of = ''; }      // (the file itself is not needed any more)
    }); turn = p.catch(() => {}); return p;
  };
  // it has left: its shapes off the chip (its pictures go with the next sweep)
  const leave = (g) => g.scene.traverse((o) => { if (o.geometry) o.geometry.dispose(); });
  // ---------------------------------------------------------------- the two places
  // the shapes of a place that never change: the page lets them go once they are on the chip, where they stay
  function shapes(group, not = () => false) {
    group.traverse((o) => {
      const g = o.geometry; if (!g || !(o.isMesh || o.isLine) || o.isSkinnedMesh || o.isInstancedMesh || g.isInstancedBufferGeometry || not(o)) return; if (!g.boundingSphere) g.computeBoundingSphere();
      for (const a of [g.index, ...Object.values(g.attributes)]) { const b = a && (a.isInterleavedBufferAttribute ? a.data : a); if (!b || !b.array || b.usage !== THREE.StaticDrawUsage || b.array.byteLength < SMALL || b.slim) continue; b.slim = true; b.onUpload(function () { this.array = new this.array.constructor(0); }); }
    });
  }
  // the place that has been left: off the chip with every picture that can be had again
  const letGo = (group) => { for (const t of texturesOf(group)) letOff(t); };
  // the place that is being gone to: its pictures fetched, two at a time, and handed over, while the loading screen is still up
  async function handOver(group, renderer) {
    const l = [...texturesOf(group)], one = async () => { for (let t = l.shift(); t; t = l.shift()) { try { if (off.delete(t.source)) await back(t.source); if (t.image && !t.image.gone) renderer.initTexture(t); } catch (_) { /* when it is drawn, then */ } await 0; } };
    await Promise.race([Promise.all([one(), one()]), new Promise((ok) => setTimeout(ok, 12000))]);
  }
  return { load, leave, shapes, letGo, handOver, ready, again, sweep, texturesOf };
}
