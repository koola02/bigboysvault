// The Draft Game's 3D World (release 65): the character on a blank stage, in three.js. The camera turns round the
// character (drag, or Q and E; pinch or the wheel to zoom) and the D-pad moves them the way the camera looks, as in
// GTA. A character shows the side of its sheet the camera sees (front, back, sides and between); a character with a 3D
// model (.glb) is that model, its walk, run and idle played. One map square is one unit; the map's x is x and its y is z.
// Release 98 (6 Dec 2026, the owner: "Remove them from the game draft as well. We will focus moving forward on different
// design"): the realistic sky, terrain, floors and stone bridge are out (saved in Draft Game Assets' Realistic Sky,
// Realistic Terrain and Realistic House and buildings folders). What is left: a plain floor, an even light, a plain
// background, and the character - a blank stage for the new design.
import * as THREE from 'three';
import { createCameraRig } from '/static/draft-camera.js?v=19';

export function start(ctx) {
  const { host, world: W, P, opt, frameOf, dirOfAngle, ready, things } = ctx;
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  host.append(renderer.domElement);
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0xdfe6ea);
  const camera = new THREE.PerspectiveCamera(55, 1, 0.1, 700);
  const hemi = new THREE.HemisphereLight(0xffffff, 0xffffff, 2.2);           // one even light, no sun (as since release 96)
  scene.add(hemi);
  const maxAniso = renderer.capabilities.getMaxAnisotropy();
  const texOf = new Map();
  function tex(img) {
    if (!texOf.has(img)) { const t = new THREE.Texture(img); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = maxAniso; t.needsUpdate = true; texOf.set(img, t); }
    return texOf.get(img);
  }

  // ------------------------------------------------------------------ the floor: plain, or a ground picture uploaded on Game Access
  const span = Math.max(W.x1 - W.x0, W.y1 - W.y0) + 40, gr = things.GROUNDS[0];
  let gmat;
  if (gr && !gr.builtin && gr.img) {
    const gtex = tex(gr.img); gtex.wrapS = gtex.wrapT = THREE.RepeatWrapping; gtex.repeat.set(span / gr.size, span / gr.size);
    gmat = new THREE.MeshStandardMaterial({ map: gtex, roughness: 1 });
  } else gmat = new THREE.MeshStandardMaterial({ color: 0xc9ced3, roughness: 1, metalness: 0 });
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(span, span), gmat);
  ground.rotation.x = -Math.PI / 2; ground.position.set((W.x0 + W.x1) / 2, 0, (W.y0 + W.y1) / 2); scene.add(ground);
  const gN = Math.round(W.x1 - W.x0), grid = new THREE.GridHelper(gN, gN, 0xffffff, 0xffffff); grid.material.opacity = 0.35; grid.material.transparent = true;
  grid.position.set((W.x0 + W.x1) / 2, 0.01, (W.y0 + W.y1) / 2); scene.add(grid);

  // a soft round shadow under things that stand
  const shc = document.createElement('canvas'); shc.width = shc.height = 64;
  { const x = shc.getContext('2d'), gd = x.createRadialGradient(32, 32, 0, 32, 32, 32); gd.addColorStop(0, 'rgba(0,0,0,.45)'); gd.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = gd; x.fillRect(0, 0, 64, 64); }
  const shMat = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(shc), transparent: true, depthWrite: false });
  const shGeo = new THREE.PlaneGeometry(1, 1); shGeo.rotateX(-Math.PI / 2);
  function shadow(w, d) { const m = new THREE.Mesh(shGeo, shMat); m.scale.set(w, 1, d); m.position.y = 0.015; return m; }

  // ------------------------------------------------------------------ 3D models (a character's), loaded only when the library has one
  let gltf = null, cloneSkinned = null;
  const models = new Map();
  async function model(url) {
    if (!gltf) {
      const [{ GLTFLoader }, SU, { DRACOLoader }] = await Promise.all([import('/static/vendor/three/jsm/loaders/GLTFLoader.js'), import('/static/vendor/three/jsm/utils/SkeletonUtils.js'), import('/static/vendor/three/jsm/loaders/DRACOLoader.js')]);
      gltf = new GLTFLoader(); cloneSkinned = SU.clone;
      // (release 87) the stone bridge is Draco-compressed (its 20,000 triangles in a fraction of the size)
      const dr = new DRACOLoader(); dr.setDecoderPath('/static/vendor/three/draco/'); gltf.setDRACOLoader(dr);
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

  // ------------------------------------------------------------------ people: the sheet's frame for the camera's side, or their model
  function person(e) {
    const c = e.c, p = { e, c, size: c.size, root: new THREE.Group(), key: '', done: false };
    p.root.add(shadow(c.size * 0.45, c.size * 0.3));
    if (c.model) {
      model(c.model).then(({ scene: s, clips }) => {
        if (c.asset.face) flat(s);                                          // (release 101) the game's own people are painted: no shading over it
        const m = fitModel(s, c.size); p.model = m; p.root.add(m);
        p.mixer = new THREE.AnimationMixer(s);
        const find = (re) => clips.find((a) => re.test(a.name));
        p.acts = { stand: find(/idle|stand|breath/i), walk: find(/walk/i), run: find(/run|sprint|jog/i), jump: find(/jump|fall|air/i) };
        for (const k of Object.keys(p.acts)) p.acts[k] = p.acts[k] ? p.mixer.clipAction(p.acts[k]) : null;
        p.cur = null; p.done = true;
      }).catch((err) => { models.delete(c.model); console.error(err); p.failed = true; });
    } else if (ready(c.img)) {
      p.done = true;
      const fr = frameOf(c, 'down', 'stand', 0), cw = Math.max(1, Math.round(fr.sw)), ch = Math.max(1, Math.round(fr.sh));
      p.cv = document.createElement('canvas'); p.cv.width = cw; p.cv.height = ch; p.cx = p.cv.getContext('2d');
      p.tex = new THREE.CanvasTexture(p.cv); p.tex.colorSpace = THREE.SRGBColorSpace; p.tex.anisotropy = maxAniso;
      const h = c.size, w = h * (cw / ch), geo = new THREE.PlaneGeometry(w, h); geo.translate(0, h / 2, 0);
      p.sprite = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: p.tex, alphaTest: 0.5, alphaToCoverage: true, side: THREE.DoubleSide }));
      p.sprite.rotation.order = 'YXZ';
      p.root.add(p.sprite);
      // (release 83) no silhouette any more: release 82 drew the player faintly through whatever stood in front of them -
      // through a sofa or a table it looked as if they walked through it. Tall things in the way turn see-through instead
      // (the see-through tube); low furniture hides the legs, as it really would.
    }
    return p;
  }
  const flats = new Map();
  function flat(root) {
    root.traverse((o) => {
      if (!o.isMesh) return;
      const m = o.material;
      if (!flats.has(m)) flats.set(m, new THREE.MeshBasicMaterial({ map: m.map, color: m.color, side: m.side }));
      o.material = flats.get(m); if (o.material.map) o.material.map.anisotropy = maxAniso;
    });
  }
  function update(p, yaw, pitch, dt) {
    const e = p.e, c = p.c;
    p.root.position.set(e.x, 0, e.y);                                   // (release 98) on the plain floor
    if (p.sprite) {
      // (release 83, the owner: "Walls and furnitures shouldnt be passable") the picture stands UPRIGHT at the player's
      // feet, turned to the camera, and stretched by 1 / cos(pitch) so it looks the same height on screen as a picture
      // leaning back to face a camera looking down. Release 82 leaned it back and pulled it towards the camera so the
      // wall behind could not cut it - which drew the player over the table, bed or wall in front of them, as if they
      // walked through it. Upright, it sits at its true depth: what is in front covers it (the see-through tube and the
      // silhouette take care of that), and it can never reach into the wall behind.
      const st = 1 / Math.max(0.36, Math.cos(Math.min(1.2, Math.max(0, pitch))));
      for (const m of [p.sprite]) {
        m.position.set(0, e.z || 0, 0); m.scale.set(1, st, 1); m.rotation.y = yaw; m.rotation.x = 0;
      }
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
  // (release 101) the character picked takes over once its model or picture is loaded; until then the old one stays
  const isNow = (p) => p && p.c === P.c && p.size === P.c.size;
  let next = null, readyNow; const firstReady = new Promise((ok) => { readyNow = ok; });
  function drop(p) { scene.remove(p.root); if (p.sprite) { p.sprite.geometry.dispose(); p.sprite.material.dispose(); p.tex.dispose(); } }
  function makePeople() {
    if (isNow(people[0])) { if (next) { drop(next); next = null; } return; }
    if (!isNow(next) || (!next.done && !P.c.model && ready(P.c.img))) { if (next) drop(next); next = person(P); }
    const im = !P.c.model && P.c.img;
    if (im && im.complete && im.naturalWidth === 0) next.failed = true;
    if (next.failed && !next.told) { next.told = true; readyNow(); ctx.onFail(P.c); }
    if (!next.done) return;
    people.forEach(drop); people = [next]; scene.add(next.root); next = null; readyNow(); ctx.onShow(people[0].c);
  }
  makePeople();

  // ------------------------------------------------------------------ the camera: turned by dragging, Q and E; zoomed by pinching or the wheel
  // (release 82) the camera rig (draft-camera.js, Indoor Camera Tutorials IC01-IC10): presets by room, smooth moves,
  // collision; `cam` stays as the old handle (yaw, pitch, dist: the player's outdoor view; setting them moves at once)
  const rig = createCameraRig({ W, P, M: 0.68, camera, opt });
  const cam = {
    get yaw() { return rig.yaw; }, set yaw(v) { rig.snap({ yaw: v }); },
    get pitch() { return rig.user.pitch; }, set pitch(v) { rig.snap({ pitch: v }); },
    get dist() { return rig.user.dist; }, set dist(v) { rig.snap({ dist: v }); },
  };
  const el = renderer.domElement, pts = new Map(); let pinch0 = 0, moved = 0, pinched = false, axis = null, sx = 0, sy = 0, gIn = false;
  // (release 89) the input goes only to the controller in use: outdoors, the player's camera; indoors, nothing (the room
  // camera is fixed: no pinch, no swipe, no wheel, no Q/E). A touch that began indoors stays dead until every finger lifts.
  // one finger or the mouse turns the camera (after a few pixels, so a tap never jolts it); two fingers pinch to zoom
  const onDown = (e) => { if (pts.size === 0) gIn = rig.indoor; el.setPointerCapture(e.pointerId); pts.set(e.pointerId, [e.clientX, e.clientY]); moved = 0; axis = null; sx = sy = 0; if (pts.size === 2) { pinched = true; const [a, b] = [...pts.values()]; pinch0 = Math.hypot(a[0] - b[0], a[1] - b[1]); } };
  const onMove = (e) => {
    if (!pts.has(e.pointerId)) return;
    const [px, py] = pts.get(e.pointerId); pts.set(e.pointerId, [e.clientX, e.clientY]);
    if (gIn || rig.indoor) { if (pts.size === 2) pinched = true; return; }
    // (release 83) one finger moves the camera (after a few pixels, so a tap never jolts it) - but not the finger left
    // down after a pinch, until every finger is lifted
    // (the owner, 3 Dec 2026: "making the swipe controls strictly directional") the swipe's main direction is found over
    // its first 10 pixels and kept until the finger lifts: within 35 degrees of level it only turns the camera left or
    // right, within 35 degrees of upright it only moves it up or down; only a clear diagonal (35-55 degrees) moves both
    if (pts.size === 1 && !pinched) {
      const dx = e.clientX - px, dy = e.clientY - py; sx += dx; sy += dy; moved = Math.hypot(sx, sy);
      if (!axis && moved > 10) { const a = Math.atan2(Math.abs(sy), Math.abs(sx)) * 180 / Math.PI; axis = a < 35 ? 'h' : a > 55 ? 'v' : 'd'; }
      if (axis) rig.rotate(axis === 'v' ? 0 : dx, axis === 'h' ? 0 : dy);
    }
    else if (pts.size === 2 && pinch0) { const [a, b] = [...pts.values()], d = Math.max(1, Math.hypot(a[0] - b[0], a[1] - b[1])); rig.zoom(pinch0 / d); pinch0 = d; }
  };
  const onUp = (e) => { pts.delete(e.pointerId); if (pts.size < 2) pinch0 = 0; if (pts.size === 0) pinched = false; };
  const onWheel = (e) => { e.preventDefault(); if (!rig.indoor) rig.zoom(e.deltaY > 0 ? 1.1 : 0.9); };
  const held = new Set();
  const onKey = (e) => { const k = (e.key || '').toLowerCase(); if (k === 'q' || k === 'e') { if (e.type === 'keydown' && !(e.target instanceof HTMLInputElement)) held.add(k); else held.delete(k); } };
  el.addEventListener('pointerdown', onDown); el.addEventListener('pointermove', onMove); el.addEventListener('pointerup', onUp); el.addEventListener('pointercancel', onUp);
  el.addEventListener('wheel', onWheel, { passive: false }); addEventListener('keydown', onKey); addEventListener('keyup', onKey);
  el.style.touchAction = 'none';

  // ------------------------------------------------------------------ the grid, the character
  function refresh() {
    grid.visible = !!opt.grid;
    makePeople();
  }
  refresh();
  let view = { yaw: 0, pitch: 0.42 };

  function resize(w, h) { renderer.setSize(w, h); camera.aspect = w / Math.max(1, h); camera.updateProjectionMatrix(); }
  function frame(dt) {
    if (held.has('q') && !rig.indoor) rig.turn(dt * 1.8 * ((opt && opt.camSens) || 1));
    if (held.has('e') && !rig.indoor) rig.turn(-dt * 1.8 * ((opt && opt.camSens) || 1));
    view = rig.update(dt, null);
    makePeople();
    for (const p of people) if (p.root.visible) update(p, view.yaw, view.pitch, dt);
    renderer.render(scene, camera);
  }
  // the D-pad turned by the camera: up walks away from it, right walks to its right
  function toWorld(ix, iy) {
    const s = Math.sin(rig.yaw), c = Math.cos(rig.yaw);
    return [ix * c + iy * s, -ix * s + iy * c];
  }
  function destroy() {
    removeEventListener('keydown', onKey); removeEventListener('keyup', onKey);
    renderer.dispose(); el.remove();
    scene.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material) [].concat(o.material).forEach((m) => { if (m.map) m.map.dispose(); m.dispose(); }); });
  }
  const pv = new THREE.Vector3();
  return { scene, cam, rig, camPos: () => [camera.position.x, camera.position.y, camera.position.z], camState: () => ({ pos: camera.position.toArray(), quat: camera.quaternion.toArray(), fov: camera.fov }), project: (x, y, z) => { pv.set(x, y, z).project(camera); return [+((pv.x + 1) / 2).toFixed(3), +((1 - pv.y) / 2).toFixed(3)]; }, frame, toWorld, resize, refresh, destroy,
    retry: () => { if (next) { drop(next); next = null; } }, worldReady: Promise.race([firstReady, new Promise((ok) => setTimeout(ok, 15000))]), people: () => people.map((p) => ({ id: p.c.id, size: p.size, model: !!p.model, sprite: !!p.sprite })), drawInfo: () => ({ calls: renderer.info.render.calls, tris: renderer.info.render.triangles }) };
}
