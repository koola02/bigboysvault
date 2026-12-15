// The Draft Game's far background: one anime painting all the way round, drawn by Codex and approved by the owner (16 Dec 2026, GPTcode/art/backdrop_gorge: "a deep gorge around and on the other
// side of that gorge there is another grass land and or rocky land. Then at the back of each basis is like a faraway palace"): the red palace straight ahead behind the red base, the blue one behind
// the blue base. It stands round the camera, so it never comes nearer, and nothing in it moves. The picture runs from 8 degrees under level to 37 over it; its plain top and bottom edges carry on from
// there: the sky overhead, the gorge's dark blue below. (Before: the Alps, saved in GPTcode/art/backdrop_anime.)
const DIR = '/static/draft-backdrop/', V = 3, R = 400, LOW = -8, HIGH = 37, SINK = -0.2;
// rows of the shell: the angle over level, and how far the sky deepens there
const ROWS = [[-90, 0], [-40, 0], [LOW, 0], [1, 0], [10, 0], [19, 0], [28, 0], [HIGH, 0], [48, 0.2], [60, 0.5], [75, 0.8], [90, 1]];

export function createBackdrop({ THREE, scene, maxAniso }) {
  const root = new THREE.Group(); root.name = 'Backdrop'; root.visible = false; scene.add(root);
  const picture = (name) => new Promise((ok, no) => new THREE.TextureLoader().load(`${DIR}${name}?v=${V}`, (t) => { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = maxAniso; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; ok(t); }, undefined, no));
  // half of the way round, seen from inside: u runs to the right as the view turns right; -z (the start's view) is the middle
  function half(u0, n) {
    const p = [], uv = [], col = [], ix = [];
    for (const [deg, deep] of ROWS) for (let i = 0; i <= n; i++) {
      const a = (u0 + i / n / 2) * 2 * Math.PI - Math.PI, e = ((deg - SINK) * Math.PI) / 180, r = Math.cos(e) * R;
      p.push(Math.sin(a) * r, Math.sin(e) * R, -Math.cos(a) * r); uv.push(i / n, Math.min(1, Math.max(0, (deg - LOW) / (HIGH - LOW)))); col.push(1 - 0.42 * deep, 1 - 0.3 * deep, 1 - 0.1 * deep);
    }
    for (let j = 0; j + 1 < ROWS.length; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i, b = a + 1, c = a + n + 1, d = c + 1; ix.push(a, b, d, a, d, c); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(ix); return g;
  }
  const ready = Promise.all(['gorge1.webp', 'gorge2.webp'].map(picture)).then((two) => {
    two.forEach((map, k) => { const m = new THREE.Mesh(half(k / 2, 48), new THREE.MeshBasicMaterial({ map, vertexColors: true, side: THREE.DoubleSide, depthWrite: false, depthTest: false, fog: false })); m.renderOrder = -20; m.frustumCulled = false; root.add(m); });
    root.visible = true;
  });
  return { ready, update: (camera) => root.position.copy(camera.position) };
}
