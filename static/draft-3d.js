// The Draft Game's 3D World (release 65): the same world as the 2D Map, in three.js. The camera turns round the
// character (drag, or Q and E; pinch or the wheel to zoom) and the D-pad moves them the way the camera looks, as in
// GTA. Pictures stand upright, always turned to the camera; a character shows the side of its sheet the camera sees
// (front, back, sides and between). A thing with a 3D model (.glb) is that model, its walk, run and idle played.
// One map square is one unit; the map's x is x and its y is z.
import * as THREE from 'three';

export function start(ctx) {
  const { host, world: W, P, walkers, opt, frameOf, dirOfAngle, ready, things } = ctx;
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  host.append(renderer.domElement);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(55, 1, 0.1, 500);
  const hemi = new THREE.HemisphereLight(0xe6f2ff, 0x4d6b3b, 1.2);
  const sun = new THREE.DirectionalLight(0xffffff, 1.7); sun.position.set(-30, 50, 20);
  scene.add(hemi, sun);
  const maxAniso = renderer.capabilities.getMaxAnisotropy();
  const texOf = new Map();
  function tex(img) {
    if (!texOf.has(img)) { const t = new THREE.Texture(img); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = maxAniso; t.needsUpdate = true; texOf.set(img, t); }
    return texOf.get(img);
  }
  const wOf = (im) => im.naturalWidth || im.width, hOf = (im) => im.naturalHeight || im.height;

  // ------------------------------------------------------------------ ground, roads, grid
  const gr = things.GROUNDS[0], span = Math.max(W.w, W.h) * 4;
  const gtex = tex(gr.img); gtex.wrapS = gtex.wrapT = THREE.RepeatWrapping; gtex.repeat.set(span / gr.size, span / gr.size);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(span, span), new THREE.MeshStandardMaterial({ map: gtex, roughness: 1 }));
  ground.rotation.x = -Math.PI / 2; ground.position.set(W.w / 2, 0, W.h / 2); scene.add(ground);
  const roadMat = new THREE.MeshStandardMaterial({ color: 0xc8b089, roughness: 1 });
  for (const [x, y, w, h] of W.roads) { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), roadMat); m.rotation.x = -Math.PI / 2; m.position.set(x + w / 2, 0.01, y + h / 2); scene.add(m); }
  const grid = new THREE.GridHelper(W.w, W.w, 0xffffff, 0xffffff); grid.material.opacity = 0.18; grid.material.transparent = true; grid.position.set(W.w / 2, 0.02, W.h / 2); scene.add(grid);

  // a soft round shadow under things that stand
  const shc = document.createElement('canvas'); shc.width = shc.height = 64;
  { const x = shc.getContext('2d'), gd = x.createRadialGradient(32, 32, 0, 32, 32, 32); gd.addColorStop(0, 'rgba(0,0,0,.45)'); gd.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = gd; x.fillRect(0, 0, 64, 64); }
  const shMat = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(shc), transparent: true, depthWrite: false });
  const shGeo = new THREE.PlaneGeometry(1, 1); shGeo.rotateX(-Math.PI / 2);
  function shadow(w, d) { const m = new THREE.Mesh(shGeo, shMat); m.scale.set(w, 1, d); m.position.y = 0.015; return m; }

  // ------------------------------------------------------------------ things: models, built-in shapes, or upright pictures
  const billboards = [];
  function picture(img, h, w) {
    const geo = new THREE.PlaneGeometry(w, h); geo.translate(0, h / 2, 0);
    const mat = new THREE.MeshBasicMaterial({ map: tex(img), alphaTest: 0.5, alphaToCoverage: true, side: THREE.DoubleSide });
    const m = new THREE.Mesh(geo, mat); m.rotation.order = 'YXZ'; billboards.push(m); return m;
  }
  const std = (c, flat) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.9, flatShading: !!flat });
  function builtinHouse(w, d, h) {
    const g = new THREE.Group(), wallH = h * 0.55;
    const walls = new THREE.Mesh(new THREE.BoxGeometry(w, wallH, d), std(0xefe3cf)); walls.position.y = wallH / 2; g.add(walls);
    const roof = new THREE.Mesh(new THREE.ConeGeometry(Math.hypot(w, d) / 2 * 1.08, h * 0.45, 4, 1), std(0xb5443a, true)); roof.rotation.y = Math.PI / 4; roof.scale.set(w / Math.hypot(w, d) * 1.41, 1, d / Math.hypot(w, d) * 1.41); roof.position.y = wallH + h * 0.225; g.add(roof);
    const door = new THREE.Mesh(new THREE.BoxGeometry(w * 0.14, wallH * 0.55, 0.08), std(0x6b4a2e)); door.position.set(0, wallH * 0.275, d / 2 + 0.03); g.add(door);
    for (const sx of [-0.3, 0.3]) { const win = new THREE.Mesh(new THREE.BoxGeometry(w * 0.16, wallH * 0.22, 0.06), new THREE.MeshStandardMaterial({ color: 0x8fc4e8, roughness: 0.2, metalness: 0.1 })); win.position.set(w * sx, wallH * 0.6, d / 2 + 0.03); g.add(win); }
    return g;
  }
  function builtinTree(h) {
    const g = new THREE.Group();
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.18, h * 0.45, 7), std(0x6b4a2e)); trunk.position.y = h * 0.225; g.add(trunk);
    for (const [y, r, c] of [[0.5, 0.42, 0x2f6b33], [0.7, 0.34, 0x3d8a3f], [0.86, 0.22, 0x5aab4f]]) { const b = new THREE.Mesh(new THREE.IcosahedronGeometry(h * r * 0.6, 1), std(c, true)); b.position.y = h * y; g.add(b); }
    return g;
  }
  function builtinLamp(h) {
    const g = new THREE.Group();
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.06, h, 8), std(0x2b2f3a)); pole.position.y = h / 2; g.add(pole);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.16, 16, 12), new THREE.MeshStandardMaterial({ color: 0xfff2b8, emissive: 0xffe08a, emissiveIntensity: 0.8 })); bulb.position.y = h; g.add(bulb);
    return g;
  }
  // 3D models, loaded only when the library has one
  let gltf = null, cloneSkinned = null;
  const models = new Map();
  async function model(url) {
    if (!gltf) {
      const [{ GLTFLoader }, SU] = await Promise.all([import('/static/vendor/three/jsm/loaders/GLTFLoader.js'), import('/static/vendor/three/jsm/utils/SkeletonUtils.js')]);
      gltf = new GLTFLoader(); cloneSkinned = SU.clone;
    }
    if (!models.has(url)) models.set(url, gltf.loadAsync(url));
    const src = await models.get(url);
    const sc0 = cloneSkinned(src.scene); lodify(sc0);
    return { scene: sc0, clips: src.animations || [] };
  }
  // (release 67) a model made with two qualities (Soft Civic assets: LOD0 near, LOD1 lighter for far off) shows the
  // near one close to the camera and the far one past LOD_FAR squares, so it is sharp up close and light at a distance
  const LOD_FAR = 16;
  function lodify(root) {
    const near = [], far = [];
    root.traverse((o) => { if (/^LOD0/.test(o.name)) near.push(o); else if (/^LOD1/.test(o.name)) far.push(o); });
    for (const a of near) {
      const b = far.find((x) => x.parent === a.parent); if (!b) continue;
      const parent = a.parent, lod = new THREE.LOD();
      lod.position.copy(a.position); a.position.set(0, 0, 0); b.position.set(0, 0, 0);
      parent.remove(a); parent.remove(b); b.visible = true;
      lod.addLevel(a, 0); lod.addLevel(b, LOD_FAR); parent.add(lod);
    }
  }
  function fitModel(obj, h) {
    const box = new THREE.Box3().setFromObject(obj), size = box.getSize(new THREE.Vector3()), k = size.y > 0 ? h / size.y : 1;
    obj.scale.multiplyScalar(k); const b2 = new THREE.Box3().setFromObject(obj); obj.position.y -= b2.min.y;
    const wrap = new THREE.Group(); wrap.add(obj); return wrap;
  }
  const thingsGroup = new THREE.Group(); scene.add(thingsGroup);
  for (const o of W.things) {
    const t = o.t, at = new THREE.Group();
    if (t.kind === 'building') at.position.set(o.x, 0, o.y - (o.depth || 2) / 2); else at.position.set(o.x, 0, o.y);
    thingsGroup.add(at);
    if (t.model) {
      model(t.model).then(({ scene: s }) => { const m = fitModel(s, t.size); if (t.kind === 'building') { const box = new THREE.Box3().setFromObject(m).getSize(new THREE.Vector3()); m.scale.multiplyScalar(Math.min(1, (o.wsq || box.x) / Math.max(box.x, 0.01))); } at.add(m); }).catch(() => {});
      at.add(shadow(t.kind === 'building' ? o.wsq : t.size * 0.6, t.kind === 'building' ? o.depth : t.size * 0.6));
    } else if (t.builtin) {
      if (t.kind === 'building') at.add(builtinHouse(o.wsq, o.depth || 3, t.size));
      else if (t.kind === 'tree') at.add(builtinTree(t.size), shadow(1.8, 1.8));
      else at.add(builtinLamp(t.size), shadow(0.6, 0.6));
    } else if (t.img && ready(t.img)) {
      const h = t.size, w = h * (wOf(t.img) / hOf(t.img));
      if (t.kind === 'building') { const m = picture(t.img, h, w); m.userData.upright = true; m.position.z = (o.depth || 2) / 2; at.add(m, shadow(w, (o.depth || 2) * 1.2)); }
      else at.add(picture(t.img, h, w), shadow(w * 0.7, w * 0.35));
    }
  }

  // ------------------------------------------------------------------ people: the sheet's frame for the camera's side, or their model
  function person(e) {
    const c = e.c, p = { e, root: new THREE.Group(), key: '' };
    p.root.add(shadow(c.size * 0.45, c.size * 0.3));
    if (c.model) {
      model(c.model).then(({ scene: s, clips }) => {
        const m = fitModel(s, c.size); p.model = m; p.root.add(m);
        p.mixer = new THREE.AnimationMixer(s);
        const find = (re) => clips.find((a) => re.test(a.name));
        p.acts = { stand: find(/idle|stand|breath/i), walk: find(/walk/i), run: find(/run|sprint|jog/i), jump: find(/jump|fall|air/i) };
        for (const k of Object.keys(p.acts)) p.acts[k] = p.acts[k] ? p.mixer.clipAction(p.acts[k]) : null;
        p.cur = null;
      }).catch(() => {});
    } else if (ready(c.img)) {
      const fr = frameOf(c, 'down', 'stand', 0), cw = Math.max(1, Math.round(fr.sw)), ch = Math.max(1, Math.round(fr.sh));
      p.cv = document.createElement('canvas'); p.cv.width = cw; p.cv.height = ch; p.cx = p.cv.getContext('2d');
      p.tex = new THREE.CanvasTexture(p.cv); p.tex.colorSpace = THREE.SRGBColorSpace; p.tex.anisotropy = maxAniso;
      const h = c.size, w = h * (cw / ch), geo = new THREE.PlaneGeometry(w, h); geo.translate(0, h / 2, 0);
      p.sprite = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: p.tex, alphaTest: 0.5, alphaToCoverage: true, side: THREE.DoubleSide }));
      p.sprite.rotation.order = 'YXZ';
      p.root.add(p.sprite);
    }
    scene.add(p.root);
    return p;
  }
  function update(p, yaw, pitch, dt) {
    const e = p.e, c = e.c;
    p.root.position.set(e.x, 0, e.y);
    if (p.sprite) {
      // turned fully to the camera (leaning back as it looks down), with the sheet's row for its height
      p.sprite.position.y = e.z || 0; p.sprite.rotation.y = yaw; p.sprite.rotation.x = -pitch;
      // the facing seen from the camera: right of the screen, and towards the camera ("down" on the sheet)
      const fx = Math.cos(e.face), fz = Math.sin(e.face), right = fx * Math.cos(yaw) - fz * Math.sin(yaw), toward = fx * Math.sin(yaw) + fz * Math.cos(yaw);
      const dir = dirOfAngle(Math.atan2(toward, right)), fr = frameOf(c, dir, e.move, e.t, (pitch * 180) / Math.PI, e.cyc);
      const key = `${fr.sx}|${fr.sy}|${fr.flip}`;
      if (key !== p.key) {
        p.key = key; const x = p.cx; x.clearRect(0, 0, p.cv.width, p.cv.height); x.save();
        if (fr.flip) { x.translate(p.cv.width, 0); x.scale(-1, 1); }
        x.drawImage(c.img, fr.sx, fr.sy, fr.sw, fr.sh, 0, 0, p.cv.width, p.cv.height); x.restore(); p.tex.needsUpdate = true;
      }
    }
    if (p.model) {
      p.model.position.y = e.z || 0; p.model.rotation.y = Math.atan2(Math.cos(e.face), Math.sin(e.face));
      const want = p.acts[e.move] || p.acts.walk || p.acts.stand;
      if (want && want !== p.cur) { want.reset().fadeIn(0.15).play(); if (p.cur) p.cur.fadeOut(0.15); p.cur = want; }
      if (p.cur) p.cur.timeScale = e.move === 'run' && !p.acts.run ? 1.7 : 1;
      p.mixer.update(dt);
    }
  }
  let people = [];
  function makePeople() {
    for (const p of people) scene.remove(p.root);
    people = [person(P), ...walkers.map(person)];
  }
  makePeople();

  // ------------------------------------------------------------------ the camera: turned by dragging, Q and E; zoomed by pinching or the wheel
  const cam = { yaw: 0.0, pitch: 0.42, dist: 7.5 };
  const el = renderer.domElement, pts = new Map(); let pinch0 = 0, dist0 = 0;
  const onDown = (e) => { el.setPointerCapture(e.pointerId); pts.set(e.pointerId, [e.clientX, e.clientY]); if (pts.size === 2) { const [a, b] = [...pts.values()]; pinch0 = Math.hypot(a[0] - b[0], a[1] - b[1]); dist0 = cam.dist; } };
  const onMove = (e) => {
    if (!pts.has(e.pointerId)) return;
    const [px, py] = pts.get(e.pointerId); pts.set(e.pointerId, [e.clientX, e.clientY]);
    if (pts.size === 1) { cam.yaw -= (e.clientX - px) * 0.008; cam.pitch = Math.max(0.08, Math.min(1.35, cam.pitch + (e.clientY - py) * 0.006)); }
    else if (pts.size === 2 && pinch0) { const [a, b] = [...pts.values()]; cam.dist = Math.max(2.5, Math.min(30, dist0 * pinch0 / Math.max(1, Math.hypot(a[0] - b[0], a[1] - b[1])))); }
  };
  const onUp = (e) => { pts.delete(e.pointerId); if (pts.size < 2) pinch0 = 0; };
  const onWheel = (e) => { e.preventDefault(); cam.dist = Math.max(2.5, Math.min(30, cam.dist * (e.deltaY > 0 ? 1.1 : 0.9))); };
  const held = new Set();
  const onKey = (e) => { const k = e.key.toLowerCase(); if (k === 'q' || k === 'e') { if (e.type === 'keydown') held.add(k); else held.delete(k); } };
  el.addEventListener('pointerdown', onDown); el.addEventListener('pointermove', onMove); el.addEventListener('pointerup', onUp); el.addEventListener('pointercancel', onUp);
  el.addEventListener('wheel', onWheel, { passive: false }); addEventListener('keydown', onKey); addEventListener('keyup', onKey);
  el.style.touchAction = 'none';

  // ------------------------------------------------------------------ time of day, grid, walkers
  const SKY = { day: [0x9fd2f4, 1.2, 1.7], sunset: [0xf0a070, 0.85, 1.1], night: [0x17214a, 0.35, 0.35] };
  function refresh() {
    const [col, h, s] = SKY[opt.tod] || SKY.day;
    scene.background = new THREE.Color(col); scene.fog = new THREE.Fog(col, 30, 120);
    hemi.intensity = h; sun.intensity = s; sun.color.set(opt.tod === 'sunset' ? 0xffc08a : 0xffffff);
    grid.visible = !!opt.grid;
    if (people[0] && people[0].e.c !== P.c) makePeople();
    else if (people.length !== walkers.length + 1 || people.slice(1).some((p, i) => p.e !== walkers[i])) makePeople();
    for (const p of people.slice(1)) p.root.visible = !!opt.walkers;
  }
  refresh();

  let W0 = 1, H0 = 1;
  function resize(w, h) { W0 = w; H0 = h; renderer.setSize(w, h); camera.aspect = w / Math.max(1, h); camera.updateProjectionMatrix(); }
  function frame(dt) {
    if (held.has('q')) cam.yaw += dt * 1.8;
    if (held.has('e')) cam.yaw -= dt * 1.8;
    const tx = P.x, ty = (P.z || 0) * 0.5 + P.c.size * 0.7, tz = P.y;
    camera.position.set(tx + Math.sin(cam.yaw) * Math.cos(cam.pitch) * cam.dist, ty + Math.sin(cam.pitch) * cam.dist, tz + Math.cos(cam.yaw) * Math.cos(cam.pitch) * cam.dist);
    camera.lookAt(tx, ty, tz);
    for (const b of billboards) { b.rotation.y = cam.yaw; b.rotation.x = b.userData.upright ? 0 : -cam.pitch * 0.85; }
    if (people[0] && people[0].e.c !== P.c) makePeople();
    for (const p of people) if (p.root.visible) update(p, cam.yaw, cam.pitch, dt);
    renderer.render(scene, camera);
  }
  // the D-pad turned by the camera: up walks away from it, right walks to its right
  function toWorld(ix, iy) {
    const s = Math.sin(cam.yaw), c = Math.cos(cam.yaw);
    return [ix * c + iy * s, -ix * s + iy * c];
  }
  function destroy() {
    removeEventListener('keydown', onKey); removeEventListener('keyup', onKey);
    renderer.dispose(); el.remove();
    scene.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material) [].concat(o.material).forEach((m) => { if (m.map) m.map.dispose(); m.dispose(); }); });
  }
  void W0; void H0;
  return { frame, toWorld, resize, refresh, destroy };
}
