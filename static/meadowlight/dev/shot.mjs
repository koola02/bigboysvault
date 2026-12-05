// Screenshot tool for Meadowlight development (Tutorial Part 18, testing). Serve the worktree root first:
//   python -m http.server <port>      (run from the marcuru-rs worktree root, so /static/... resolves)
// then:  node static/meadowlight/dev/shot.mjs <port> "<page path and query>" <out.jpg> [width] [height] [waitMs]
// e.g.   node static/meadowlight/dev/shot.mjs 8701 "/static/meadowlight/dev/viewer.html?mod=../world/vegetation.js&dist=40" veg.jpg
// Prints JSON: page errors, console errors, failed requests, draw calls / triangles. Closes only its own browser.
import { createRequire } from 'node:module';
const require = createRequire('C:/Users/jolhi/Personal Claude Code/marcuru-rs/tests/browser/package.json');
const puppeteer = require('puppeteer-core');
const [port, path, out, w = '1280', h = '800', wait = '2500'] = process.argv.slice(2);
const b = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', protocolTimeout: 300000, args: ['--no-sandbox', '--ignore-gpu-blocklist', '--enable-gpu', '--use-angle=d3d11', '--autoplay-policy=no-user-gesture-required'] });
try {
  const p = await b.newPage(); const errs = [], cons = [], bad = [];
  p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') cons.push(m.text().slice(0, 300)); });
  p.on('requestfailed', (r) => bad.push(r.url())); p.on('response', (r) => { if (r.status() >= 400) bad.push(r.status() + ' ' + r.url()); });
  await p.setViewport({ width: +w, height: +h });
  await p.goto(`http://127.0.0.1:${port}${path}`, { waitUntil: 'load', timeout: 120000 });
  await new Promise((r) => setTimeout(r, +wait));
  await p.screenshot({ path: out, type: out.endsWith('.png') ? 'png' : 'jpeg', ...(out.endsWith('.png') ? {} : { quality: 88 }) });
  const stats = await p.evaluate(() => ({ stats: window.__stats || null, frames: window.__frames || 0, info: (document.getElementById('info') || {}).textContent || '', extra: window.__mlTest || null }));
  console.log(JSON.stringify({ errs, cons: [...new Set(cons)].slice(0, 12), bad: bad.slice(0, 12), ...stats }, null, 1));
} finally { await b.close(); }
