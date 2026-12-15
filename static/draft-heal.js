// Healing (release 123, the owner: "Add healing animation / Subtle"): a faint green ring at the feet and a few soft lights
// drifting up round whoever heals. It fades in and out; nothing flashes.
// (release 126) and the same in plum, sinking, round whoever is slowed
export function createHeal({ THREE, scene, drop, dark }) {
  const T = dark ? { in: '196,168,232', dot: '74,44,112', ring: '92,58,138', rim: '60,36,96' } : { in: '206,255,222', dot: '96,222,142', ring: '150,255,186', rim: '226,255,234' };
  const N = 20, on = new Map();
  const pic = (draw) => { const c = document.createElement('canvas'); c.width = c.height = 128; draw(c.getContext('2d')); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; };
  const dot = pic((x) => { const g = x.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, dark ? `rgba(${T.in},1)` : 'rgba(255,255,255,1)'); g.addColorStop(0.28, `rgba(${dark ? T.dot : T.in},.95)`); g.addColorStop(0.6, `rgba(${T.dot},.4)`); g.addColorStop(1, `rgba(${T.dot},0)`); x.fillStyle = g; x.fillRect(0, 0, 128, 128); });
  const hoop = pic((x) => { const g = x.createRadialGradient(64, 64, 20, 64, 64, 64); g.addColorStop(0, `rgba(${T.ring},0)`); g.addColorStop(0.62, `rgba(${T.ring},.28)`); g.addColorStop(0.84, `rgba(${T.rim},.8)`); g.addColorStop(1, `rgba(${T.ring},0)`); x.fillStyle = g; x.fillRect(0, 0, 128, 128); });
  const flat = new THREE.PlaneGeometry(1, 1); flat.rotateX(-Math.PI / 2);
  const lights = new THREE.PointsMaterial({ map: dot, size: 0.13, vertexColors: true, transparent: true, depthWrite: false });      // (one for all, and kept: thrown away with each of them, the next healing made its drawing program anew)
  function start(p, secs) {
    let h = on.get(p); if (h) { h.left = secs; return; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 3), 3)); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(N * 4).fill(1), 4));
    h = { left: secs, t: 0, k: 0, seed: Array.from({ length: N }, (_, i) => ((i * 7) % N) * (6.283 / N) + Math.random() * 0.25), dots: new THREE.Points(g, lights), ring: new THREE.Mesh(flat, new THREE.MeshBasicMaterial({ map: hoop, transparent: true, depthWrite: false, opacity: 0, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -12 })) };
    h.dots.frustumCulled = false; h.dots.renderOrder = 12; h.ring.renderOrder = 8; scene.add(h.dots, h.ring); on.set(p, h);
  }
  function stop(p) { const h = on.get(p); if (h) h.left = 0; }
  function update(dt) {
    for (const [p, h] of on) {
      h.t += dt; h.left -= dt; h.k += ((h.left > 0 && p.root.parent ? 1 : 0) - h.k) * (1 - Math.exp(-dt * 5));
      if ((h.left <= 0 && h.k < 0.02) || !p.root.parent) { scene.remove(h.dots, h.ring); h.dots.geometry.dispose(); h.ring.material.dispose(); on.delete(p); continue; }
      const e = p.e, y = (e.other ? e.z || 0 : e.up || 0) - drop(e.x, e.y), P = h.dots.geometry.attributes.position, C = h.dots.geometry.attributes.color;
      for (let i = 0; i < N; i++) {
        const u = (h.t * 0.36 + i / N) % 1, a = h.seed[i] + h.t * 0.7, r = p.size * (0.3 + 0.06 * Math.sin(i * 1.7 + h.t)) * (1 - 0.25 * u);
        P.setXYZ(i, e.x + Math.cos(a) * r, y + p.size * (dark ? 0.6 * (1 - u) + 0.05 : 0.05 + 1.0 * u), e.y + Math.sin(a) * r); C.setW(i, Math.sin(Math.PI * u) ** 1.2 * 0.85 * h.k);
      }
      P.needsUpdate = C.needsUpdate = true;
      const b = 1 + 0.05 * Math.sin(h.t * 3); h.ring.position.set(e.x, y - (e.other ? 0 : e.z || 0) + 0.05, e.y); h.ring.scale.setScalar(p.size * 0.8 * b); h.ring.material.opacity = 0.6 * h.k;
    }
  }
  return { start, stop, update, count: () => on.size };
}
