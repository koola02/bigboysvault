// MEADOWLIGHT — the live character preview (Tutorial Part 12.7), shared by the creator, the wardrobe and the profile.
// Its own small renderer (released on dispose), the character built by char/character.js createCharacter(appearance),
// soft studio light in the game's palette, a turntable by drag, zoom by pinch or wheel, and framing presets
// (full body, upper body, face).
//
//   const pv = createPreview(hostEl, { createCharacter, appearance, frame: 'body' | 'upper' | 'face', spin: true })
//   pv.setAppearance(a)  pv.setFrame('face')  pv.zoom(f)  pv.dispose()
//   pv.ok -> false when no character builder is available (the host shows its own fallback)
import * as THREE from 'three';
import { SKY_KEYS, LAMP } from '../core/palette.js';
const DAY = SKY_KEYS.find((k) => k.h === 9) || SKY_KEYS[3];

const FRAMES = { body: { y: 0.82, dist: 3.75, w: 1.05 }, upper: { y: 1.2, dist: 2.35, w: 0.95 }, face: { y: 1.44, dist: 1.35, w: 0.62 } };
const TAN = Math.tan((30 * Math.PI) / 360);   // half the vertical field of view (30 degrees)

// padTop: pixels at the top of the view covered by other controls (the figure is framed in the space below them)
export function createPreview(host, { createCharacter = null, appearance = null, frame = 'body', spin = false, interactive = true, pixelRatio = 2, padTop = 0 } = {}) {
  const pv = { ok: false, setAppearance() {}, setFrame() {}, zoom() {}, dispose() {}, character: null };
  if (typeof createCharacter !== 'function') return pv;
  let R;
  try { R = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' }); } catch { return pv; }
  R.setPixelRatio(Math.min(devicePixelRatio || 1, pixelRatio)); R.outputColorSpace = THREE.SRGBColorSpace;
  R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 1.08; R.setClearColor(0x000000, 0);
  R.domElement.style.touchAction = 'none';
  host.append(R.domElement);
  const scene = new THREE.Scene();
  // the game's midday light (core/palette.js SKY_KEYS): sky and ground ambience, the sun as key, a cool rim
  scene.add(new THREE.HemisphereLight(DAY.amb[0], DAY.amb[1], 1.4));
  const key = new THREE.DirectionalLight(DAY.sun, 2.2); key.position.set(2.5, 4, 3.5); scene.add(key);
  const rim = new THREE.DirectionalLight(LAMP.cool, 0.9); rim.position.set(-3, 2.5, -3); scene.add(rim);
  const cam = new THREE.PerspectiveCamera(30, 1, 0.05, 50);
  const turn = new THREE.Group(); scene.add(turn);
  let ch = null, yaw = 0.25, zoomK = 1, fr = FRAMES[frame] || FRAMES.body, fy = fr.y, fd = fr.dist, alive = true;

  function build(a) {
    if (ch) { turn.remove(objOf(ch)); try { ch.dispose && ch.dispose(); } catch { /* ignore */ } ch = null; }
    try { ch = createCharacter(a || undefined); } catch (e) { console.warn('[meadowlight ui] preview: createCharacter failed', e); ch = null; }
    const o = objOf(ch); if (o) { turn.add(o); pv.ok = true; }
    pv.character = ch;
  }
  const objOf = (c) => (c && (c.isObject3D ? c : c.root || c.group || c.object || c.mesh)) || null;
  build(appearance);
  if (!pv.ok) { R.dispose(); R.domElement.remove(); return pv; }

  const size = () => { const w = host.clientWidth || 300, h = host.clientHeight || 400; R.setSize(w, h, false); cam.aspect = w / Math.max(1, h); cam.updateProjectionMatrix(); };
  const ro = new ResizeObserver(size); ro.observe(host); size();

  // turntable + zoom gestures (own element, own pointers: they never reach the game camera)
  const pts = new Map(); let pinch0 = 0;
  const el = R.domElement;
  if (interactive) {
    el.addEventListener('pointerdown', (e) => { e.stopPropagation(); e.mlUi = true; el.setPointerCapture?.(e.pointerId); pts.set(e.pointerId, [e.clientX, e.clientY]); if (pts.size === 2) { const [p, q] = [...pts.values()]; pinch0 = Math.hypot(p[0] - q[0], p[1] - q[1]); } spin = false; });
    el.addEventListener('pointermove', (e) => {
      if (!pts.has(e.pointerId)) return; const prev = pts.get(e.pointerId); pts.set(e.pointerId, [e.clientX, e.clientY]);
      if (pts.size === 1) yaw += (e.clientX - prev[0]) * 0.012;
      else if (pts.size === 2) { const [p, q] = [...pts.values()], d = Math.hypot(p[0] - q[0], p[1] - q[1]); if (pinch0 > 0) pv.zoom(pinch0 / Math.max(1, d)); pinch0 = d; }
    });
    const up = (e) => { pts.delete(e.pointerId); if (pts.size < 2) pinch0 = 0; };
    el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
    el.addEventListener('wheel', (e) => { e.preventDefault(); e.stopPropagation(); pv.zoom(e.deltaY > 0 ? 1.1 : 0.91); }, { passive: false });
  }

  let last = performance.now();
  const loop = (now) => {
    if (!alive) return;
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (spin) yaw += dt * 0.5;
    turn.rotation.y = yaw;
    const fitW = Math.max(1, fr.w / (2 * fr.dist * TAN * Math.max(0.2, cam.aspect)));          // narrow views step back so the figure fits across
    const pt = Math.min(0.35, (typeof pv.padTop === 'number' ? pv.padTop : padTop) / Math.max(1, host.clientHeight || 1));   // covered fraction at the top
    const dist = fr.dist * fitW * zoomK / (1 - pt), ty = fr.y + pt * dist * TAN;               // step back and aim higher: the figure sits in the free part
    fy += (ty - fy) * Math.min(1, dt * 7); fd += (dist - fd) * Math.min(1, dt * 7);
    cam.position.set(0, fy + 0.08, fd); cam.lookAt(0, fy, 0);
    if (ch && ch.update) { try { ch.update(dt, { idle: true }); } catch { /* the builder's own frame update */ } }
    R.render(scene, cam);
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);

  Object.assign(pv, {
    renderer: R, scene, camera: cam,
    setAppearance(a) { if (ch && typeof ch.setAppearance === 'function') { try { ch.setAppearance(a); return; } catch (e) { console.warn('[meadowlight ui] preview: setAppearance failed, rebuilding', e); } } build(a); },
    setFrame(name) { fr = FRAMES[name] || FRAMES.body; zoomK = 1; },
    zoom(f) { zoomK = Math.max(0.45, Math.min(1.6, zoomK * f)); },
    setYaw(v) { yaw = v; },
    dispose() { alive = false; ro.disconnect(); if (ch) { try { ch.dispose && ch.dispose(); } catch { /* ignore */ } } R.dispose(); R.forceContextLoss?.(); el.remove(); },
  });
  return pv;
}
