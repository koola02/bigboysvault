// (release 159) Speed lines: thin streaks of wind round a runner. They drift on with her, slower, so they slide back past her and fade.
// Kurohime first (the owner, 10 Dec 2026: "clear directional arcs and speed lines"); the others get theirs with their own runs.
export function createTrail({ THREE, scene, camera }) {
  const WHO = { kaede: { tint: 0xfff4ee, rate: 14, op: 0.5 }, reaper: { tint: 0xf2f0ff, rate: 22, op: 0.7 }, ray: { tint: 0xffffff, rate: 18, op: 0.6 } };
  const tex = (() => { const c = document.createElement('canvas'); c.width = 128; c.height = 8; const g = c.getContext('2d'), l = g.createLinearGradient(0, 0, 128, 0); l.addColorStop(0, 'rgba(255,255,255,0)'); l.addColorStop(0.7, 'rgba(255,255,255,1)'); l.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = l; g.fillRect(0, 2, 128, 4); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();
  const geo = new THREE.PlaneGeometry(1, 1), lines = [], free = [], seen = new Map(), m4 = new THREE.Matrix4(), D = new THREE.Vector3(), N = new THREE.Vector3(), U = new THREE.Vector3(), P = new THREE.Vector3();
  const take = (tint) => { const m = free.pop() || new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, side: THREE.DoubleSide })); m.material.color.set(tint); m.renderOrder = 3; m.visible = true; if (!m.parent) scene.add(m); return m; };
  const rnd = (a, b) => a + Math.random() * (b - a);
  function update(people, dt) {
    if (dt <= 0) return;
    for (const p of people) {
      const w = WHO[p.c.id], e = p.e; if (!w || !p.model) continue;
      const s = seen.get(p) || { x: e.x, y: e.y, v: 0, acc: 0 }; seen.set(p, s);
      const dx = e.x - s.x, dy = e.y - s.y, d = Math.hypot(dx, dy), v = d / dt; s.x = e.x; s.y = e.y;
      if (d > 3) { s.v = 0; continue; }      // a jump across the map is not running
      s.v += (v - s.v) * (1 - Math.exp(-dt * 10)); const k = e.move === 'run' && p.model.visible && !p.warp ? Math.min(1, Math.max(0, (s.v / p.size - 2.4) / 2)) : 0;
      if (k <= 0 || d < 1e-5) continue;
      s.acc += w.rate * k * dt;
      while (s.acc >= 1) {
        s.acc -= 1; const h = p.size, side = rnd(-0.42, 0.42) * h, up = rnd(0.18, 1.05) * h, fx = dx / d, fy = dy / d;
        const m = take(w.tint), ah = rnd(-0.1, 0.6) * h; lines.push({ m, x: e.x + fx * ah - fy * side, z: e.y + fy * ah + fx * side, v: s.v * rnd(0.55, 0.75), y: (e.other ? e.z || 0 : e.up || 0) + up, fx, fy, len: rnd(0.55, 1.15) * h, wid: rnd(0.02, 0.038) * h, t: 0, life: rnd(0.3, 0.45), op: w.op * k });
      }
    }
    for (let i = lines.length - 1; i >= 0; i--) {
      const L = lines[i], q = (L.t += dt) / L.life; L.x += L.fx * L.v * dt; L.z += L.fy * L.v * dt; L.v *= Math.exp(-dt * 2);      // they go along with her a while, slower: she slides out past them
      if (q >= 1) { L.m.visible = false; free.push(L.m); lines.splice(i, 1); continue; }
      const grow = Math.min(1, q * 5), len = L.len * (0.35 + 0.65 * grow); D.set(L.fx, 0, L.fy); P.set(L.x - L.fx * len * 0.5, L.y, L.z - L.fy * len * 0.5);
      N.copy(camera.position).sub(P); N.addScaledVector(D, -N.dot(D)).normalize(); U.crossVectors(N, D);
      m4.makeBasis(D, U, N); L.m.quaternion.setFromRotationMatrix(m4); L.m.position.copy(P); L.m.scale.set(len, L.wid * (1 - 0.5 * q), 1); L.m.material.opacity = L.op * (1 - q * q) * Math.min(1, q * 8);
    }
    for (const p of seen.keys()) if (!people.includes(p)) seen.delete(p);
  }
  return { update, count: () => lines.length };
}
