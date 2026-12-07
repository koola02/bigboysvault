// The Draft Game's far background (release 106): the Swiss Alps and the sky of releases 73 to 97, as still pictures. They were
// painted once from the old 3D mountains and sky (GPTcode/art/backdrop), all the way round, so they cost a few hundred
// triangles and nothing in them ever moves. They stand round the camera, so they never come nearer.
//   sky.webp        the sky from 10 degrees up to straight overhead
//   far1, far2      the mountains and the sky behind them, half the way round each (14 degrees under level to 17 over it)
const DIR = '/static/draft-backdrop/', V = 1, R = 400, LOW = Math.tan((-14 * Math.PI) / 180), HIGH = Math.tan((17 * Math.PI) / 180);

export function createBackdrop({ THREE, scene, maxAniso }) {
  const root = new THREE.Group(); root.name = 'Backdrop'; root.visible = false; scene.add(root);
  const picture = (name) => new Promise((ok, no) => new THREE.TextureLoader().load(`${DIR}${name}?v=${V}`, (t) => { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = maxAniso; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; ok(t); }, undefined, no));
  // a piece of a ring or a dome, seen from inside: u runs to the right as the view turns right; -z (the start's view) is the middle
  function shell(u0, u1, n, rows, at) {
    const p = [], uv = [], ix = [];
    for (let j = 0; j <= rows; j++) for (let i = 0; i <= n; i++) { const a = (u0 + (u1 - u0) * (i / n)) * 2 * Math.PI - Math.PI, [r, y] = at(j / rows); p.push(Math.sin(a) * r, y, -Math.cos(a) * r); uv.push(i / n, j / rows); }
    for (let j = 0; j < rows; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i, b = a + 1, c = a + n + 1, d = c + 1; ix.push(a, b, d, a, d, c); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); return g;
  }
  const add = (g, t, order) => { const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: t, side: THREE.DoubleSide, depthWrite: false, depthTest: false, fog: false })); m.renderOrder = order; m.frustumCulled = false; root.add(m); };
  const ready = Promise.all(['sky.webp', 'far1.webp', 'far2.webp'].map(picture)).then(([s, a, b]) => {
    add(shell(0, 1, 48, 16, (t) => { const e = ((10 + 80 * t) * Math.PI) / 180; return [Math.cos(e) * R, Math.sin(e) * R]; }), s, -20);
    const ring = (t) => [R * 0.9, R * 0.9 * (LOW + (HIGH - LOW) * t)];
    add(shell(0, 0.5, 32, 1, ring), a, -19); add(shell(0.5, 1, 32, 1, ring), b, -19);
    root.visible = true;
  });
  return { ready, update: (camera) => root.position.copy(camera.position) };
}
