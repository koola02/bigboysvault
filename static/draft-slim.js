// A phone keeps everything once (the owner, 14 Dec 2026: "check that every single phone loads the game properly"). Measured in Safari on an iPhone: what had been handed to the graphics chip was kept a second time by the page itself,
// unpacked: 200 MB of pictures in the lobby, 350 MB in a battle, and the shapes of the whole map. That is what Safari closed the page for. Here, on phones only: a picture, once it is on the graphics chip, is let go by the page (it
// is fetched again, from the phone's own store, if it is ever needed again); so are the map's shapes; and no picture is bigger than a phone can show. `light` (0 to 3, static/draft-safe.js): smaller still, for a phone that
// has had to close the game before.
export function createSlim({ THREE, light = 0 }) {
  const MOST = [2048, 1280, 1024, 640][light], SMALL = 100000, size = (i) => [i.naturalWidth || i.width || 0, i.naturalHeight || i.height || 0], is = (i, n) => typeof window[n] === 'function' && i instanceof window[n];
  const smaller = (i, most) => { const [w, h] = size(i), k = most / Math.max(w, h); if (!(k < 1)) return i; const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w * k)); c.height = Math.max(1, Math.round(h * k)); const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(i, 0, 0, c.width, c.height); c.way = wayOf(i, most); return c; };
  // where a picture came from, if it can be had again
  const wayOf = (i, most = 0) => (i.way ? { src: i.way.src, most: Math.min(i.way.most || 9999, most || 9999) } : is(i, 'HTMLImageElement') && /^https?:/.test(i.src) ? { src: i.src, most } : null);
  const held = (i) => is(i, 'HTMLImageElement') || is(i, 'ImageBitmap') || (is(i, 'HTMLCanvasElement') && i.once);      // (a canvas is somebody's drawing, changed again and again, unless it was made here)
  // ---------------------------------------------------------------- before it goes to the chip: not bigger than it need be
  const set = Object.getOwnPropertyDescriptor(THREE.Texture.prototype, 'needsUpdate').set;
  Object.defineProperty(THREE.Texture.prototype, 'needsUpdate', { configurable: true, set(v) { if (v === true) try { fit(this); } catch (err) { console.error(err); } set.call(this, v); } });
  function fit(t) { const i = t.source && t.source.data; if (!i || i.gone || !(is(i, 'HTMLImageElement') || is(i, 'ImageBitmap'))) return; const [w, h] = size(i); if (Math.max(w, h) <= MOST) return; const c = smaller(i, MOST); c.once = true; t.source.data = c; if (i.close) i.close(); }
  // ---------------------------------------------------------------- once it is there: gone from the page
  const off = new WeakSet(), keep = new WeakSet();      // (pictures that more than one thing is made of, each in its own way)
  function let1(t) {
    const s = t.source, i = s && s.data; if (!i || i.gone || keep.has(s)) return;
    if (t.isDataArrayTexture) { if (i.data && i.data.byteLength > SMALL) s.data = { data: null, width: i.width, height: i.height, depth: i.depth }; return; }      // (the faces' and bodies' other shapes, as the chip wants them)
    if (!held(i)) return; const [w, h] = size(i); if (w * h * 4 < SMALL * 4) return; const way = wayOf(i); if (way && /draft-swords/.test(way.src)) return;      // (these are drawn from again)
    s.data = { width: w, height: h, gone: true, way, get complete() { back(s); return false; } }; if (i.close) i.close(); if (is(i, 'HTMLCanvasElement')) i.width = i.height = 1;
  }
  Object.defineProperty(THREE.Texture.prototype, 'onUpdate', { configurable: true, get() { return this.then1 || let1; }, set(f) { this.then1 = f || null; } });
  // ... and back again, when the chip has let it go and it is drawn once more
  const coming = new Map();
  function back(s) {
    const g = s.data; if (!g || !g.gone || !g.way) return Promise.resolve(); if (coming.has(s)) return coming.get(s);
    const p = new Promise((ok) => { const i = new Image(); i.onload = () => { const c = g.way.most ? smaller(i, g.way.most) : i; if (c !== i) c.once = true; s.data = c; coming.delete(s); ok(); }; i.onerror = () => { setTimeout(() => coming.delete(s), 3000); ok(); }; i.src = g.way.src; });
    coming.set(s, p); return p;
  }
  const texturesOf = (group, f) => { const had = new Set(), one = (t) => { if (t && t.isTexture && !t.isRenderTargetTexture && !had.has(t)) { had.add(t); f(t); } }; group.traverse((o) => { for (const m of [].concat(o.material || [])) { for (const k of Object.keys(m)) one(m[k]); if (m.uniforms) for (const u of Object.values(m.uniforms)) one(u && u.value); } }); return had; };
  // a character's file has been read: the file itself is not needed any more
  function read(g) {
    const by = new Map(); texturesOf(g.scene, (t) => { const l = by.get(t.source) || []; l.push(t); by.set(t.source, l); }); for (const [s, l] of by) if (new Set(l.map((t) => [t.colorSpace, t.flipY, t.wrapS, t.wrapT, t.magFilter, t.minFilter, t.anisotropy, t.generateMipmaps].join())).size > 1) keep.add(s);
    g.parser = null; return g;
  }
  // the shapes of a place that never change: the page lets them go once they are on the chip, where they stay
  function shapes(group, not = () => false) {
    group.traverse((o) => {
      const g = o.geometry; if (!g || !(o.isMesh || o.isLine) || o.isSkinnedMesh || o.isInstancedMesh || g.isInstancedBufferGeometry || not(o)) return; if (!g.boundingSphere) g.computeBoundingSphere();
      for (const a of [g.index, ...Object.values(g.attributes)]) { const b = a && (a.isInterleavedBufferAttribute ? a.data : a); if (!b || !b.array || b.usage !== THREE.StaticDrawUsage || b.array.byteLength < SMALL || b.slim) continue; b.slim = true; b.onUpload(function () { this.array = new this.array.constructor(0); }); }
    });
  }
  // the place that has been left: off the chip with every picture that can be had again
  function letGo(group) { texturesOf(group, (t) => { const i = t.image; if (i && (i.gone ? i.way : wayOf(i))) { t.dispose(); off.add(t.source); } }); }
  // the place that is being gone to: its pictures fetched, two at a time, and handed over, while the loading screen is still up
  async function handOver(group, renderer) {
    const l = [...texturesOf(group, () => {})], one = async () => { for (let t = l.shift(); t; t = l.shift()) { try { if (off.delete(t.source)) await back(t.source); if (t.image && !t.image.gone) renderer.initTexture(t); } catch (_) { /* when it is drawn, then */ } await 0; } };
    await Promise.race([Promise.all([one(), one()]), new Promise((ok) => setTimeout(ok, 12000))]);
  }
  return { read, shapes, letGo, handOver, less: (t, most) => { const i = t.image, c = smaller(i, Math.min(most, MOST)); if (c !== i) { c.once = true; t.image = c; } return t; } };
}
