// The five original trainers (marcuru-rs/v3 characters): added to the LOCAL test copy only, each sheet split by the
// page's own splitter, given its walk style, and every view exported for Blender: the clean cut-out (PNG), the mesh
// (UVs, triangles by layer) and each sheet frame's vertex positions from the page's rig (front, three-quarter, side
// with its far limbs, back). Output: <scratch>/v3/<id>/<view>.png and <id>.json.
import { createRequire } from 'node:module';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
const require = createRequire('C:/Users/jolhi/Personal Claude Code/marcuru-rs/tests/browser/package.json');
const puppeteer = require('puppeteer-core');
const SP = 'C:/Users/jolhi/AppData/Local/Temp/claude/e9227649865ccbe9/ca934a01-a07f-4e8e-9a9a-ef4e761cd1b1/scratchpad';
const SRC = SP + '/wt-anim/static/anim-admin.js';
const DIR = 'C:/Users/jolhi/Personal Claude Code/marcuru-rs/v3 characters/';
const BASE = 'http://127.0.0.1:3461';
const CAST = [
  ['kai', 'Kai Arden', 'kid', 'kai arden.jpg', 'energetic'],
  ['coral', 'Coral Vey', 'kid', 'coral vey.jpg', 'confident'],
  ['tobin', 'Tobin Marsh', 'teen', 'tobin marsh.jpg', 'relaxed'],
  ['wren', 'Sister Wren', 'adult', 'sister wren.jpg', 'proud'],
  ['hale', 'Professor Hale Oduya', 'old', 'professor hale.jpg', 'relaxed'],
];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const b = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await b.newPage(); const errs = [];
p.on('pageerror', (e) => errs.push('pageerror: ' + String(e.stack || e).slice(0, 300)));
await p.setRequestInterception(true);
p.on('request', (r) => {
  if (r.url().includes('/static/anim-admin.js')) {
    const src = readFileSync(SRC, 'utf8').replace(/  refresh\(\);\r?\n\}\)\(\);\s*$/, '  window.__wa = { S, ui, entry, info, rigFor, bonesFor, shapeRig, shapeOf, pose, dialsOf, picsOf, STYLES };\n  refresh();\n})();\n');
    r.respond({ status: 200, contentType: 'application/javascript', body: src });
  } else r.continue();
});
await p.setCookie({ name: 'marcuru_admin', value: 'local-anim-test-key-7d2f9a', domain: '127.0.0.1', path: '/' });
await p.setViewport({ width: 1440, height: 900 });
await p.goto(BASE + '/admin/wild-access/animations', { waitUntil: 'networkidle2' }); await sleep(1200);
if (!(await p.evaluate(() => !!window.__wa))) { console.log('no hook'); process.exit(1); }

for (const [key, name, build, file, style] of CAST) {
  // the trainer, once (local copy only)
  let id = await p.evaluate((name) => (window.__wa.S.added.find((a) => a.name === name) || {}).id || '', name);
  if (!id) {
    await p.evaluate((name, build) => { document.getElementById('waAdd').click(); document.getElementById('waAddName').value = name; document.getElementById('waAddBuild').value = build; document.getElementById('waAddGo').click(); }, name, build); await sleep(1200);
    id = await p.evaluate((name) => window.__wa.S.added.find((a) => a.name === name).id, name);
  } else { await p.select('#waWho', id); await sleep(500); }
  const found = [];
  for (const view of ['front', 'quarter', 'side', 'back']) {
    const b64 = readFileSync(`${SP}/v3/clean/${key}/${view}.png`).toString('base64');
    const ok = await p.evaluate(async (id, view, b64, name) => {
      const bin = atob(b64), arr = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
      const fd = new FormData(); fd.append('who', name); fd.append('view', view); fd.append('photo', new Blob([arr], { type: 'image/png' }), view + '.png');
      const r = await fetch('/admin/wild-access/animations/picture', { method: 'POST', body: fd, credentials: 'same-origin' });
      const j = await r.json();
      if (!j.url) return 'fail ' + JSON.stringify(j);
      window.__wa.entry(id).pics[view] = { url: j.url, w: j.w, h: j.h, joints: {}, cut: false, tol: 30, faces: 'right' };
      return 'ok';
    }, id, view, b64, name);
    found.push(view + ':' + ok);
  }
  await p.evaluate((id, style) => { const W = window.__wa; W.entry(id).dials = { ...W.STYLES[style].v }; }, id, style);
  // export every view
  const data = await p.evaluate(async (id) => {
    const W = window.__wa, out = {};
    const FR = [['idle', 0, 0.5], ['walk', 0, 0], ['walk', 0.5, 0], ['idle', 0, 1.0], ['wave', 0, 0.17], ['walk', 0.125, 0], ['walk', 0.25, 0], ['walk', 0.375, 0], ['walk', 0.625, 0], ['walk', 0.75, 0], ['walk', 0.875, 0], ['ride', 0, 0]];
    for (const view of ['front', 'quarter', 'side', 'back']) {
      let rg = null;
      for (let k = 0; k < 200 && !rg; k++) { rg = W.rigFor(id, view); if (!rg) await new Promise((r) => setTimeout(r, 100)); }
      if (!rg) { out[view] = null; continue; }
      const sd = W.shapeRig(rg, W.shapeOf(id)), J = sd.J, dl = W.dialsOf(id);
      const skin = (M) => { const o = new Array(rg.nV * 2); for (let i = 0; i < rg.nV; i++) { let sx = 0, sy = 0; for (let k = 0; k < 3; k++) { const w = rg.wVal[i * 3 + k]; if (!w) continue; const m = M[rg.wIdx[i * 3 + k]], x = sd.pos[(i * 3 + k) * 2], y = sd.pos[(i * 3 + k) * 2 + 1]; sx += w * (m[0] * x + m[2] * y + m[4]); sy += w * (m[1] * x + m[3] * y + m[5]); } o[i * 2] = Math.round(sx * 10) / 10; o[i * 2 + 1] = Math.round(sy * 10) / 10; } return o; };
      const dir = view === 'back' ? 'up' : view === 'side' ? 'right' : 'down';
      const near = [], far = [], body = [];
      const armBones = (view === 'side' ? ['ua', 'fa', 'hd'] : ['uaL', 'faL', 'hdL', 'uaR', 'faR', 'hdR']).map((n) => rg.bi[n]);
      for (const [mv, ph, t] of FR) {
        const P = W.pose(dl, mv, ph, t);
        const M = W.bonesFor(rg, P, dir, false, J);
        near.push(skin(M));
        // the body on its own: the arms' parts follow the body, so nothing of the body is pulled along by an arm
        const MB = M.slice(); for (const b of armBones) MB[b] = M[rg.bi.torso];
        body.push(skin(MB));
        if (view === 'side') far.push(skin(W.bonesFor(rg, P, dir, true, J)));
      }
      out[view] = { png: rg.pr.cv.toDataURL('image/png'), W: rg.pr.W, H: rg.pr.H, uv: Array.from(rg.uv, (v) => Math.round(v * 1e5) / 1e5),
        body: Array.from(rg.body), arms: Array.from(rg.arms), legs: Array.from(rg.legs), tri: Array.from(rg.tri), Hb: rg.Hb, by: rg.pr.box.B,
        mx: view === 'side' ? J.hip[0] : (J.ftL[0] + J.ftR[0]) / 2, near, body, rest: Array.from(rg.pos, (v) => Math.round(v * 10) / 10), far: view === 'side' ? far : null };
    }
    return out;
  }, id);
  mkdirSync(`${SP}/v3/${key}`, { recursive: true });
  for (const [view, v] of Object.entries(data)) {
    if (!v) { console.log(key, view, 'MISSING'); continue; }
    writeFileSync(`${SP}/v3/${key}/${view}.png`, Buffer.from(v.png.split(',')[1], 'base64'));
    delete v.png;
  }
  writeFileSync(`${SP}/v3/${key}.json`, JSON.stringify(data));
  console.log(key, 'found', JSON.stringify(found), 'views', Object.keys(data).filter((k) => data[k]).length);
}
await sleep(1500);
console.log('errors:', JSON.stringify(errs));
await b.close();
