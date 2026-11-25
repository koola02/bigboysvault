// Renders each approved prop and tree SVG to its own transparent PNG, cut to its drawn size (64 px a map square),
// and records where its foot (the SVG origin) falls: node export_sprites.mjs <in.json> <out dir>
import { createRequire } from 'node:module';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
const require = createRequire('C:/Users/jolhi/Personal Claude Code/marcuru-rs/tests/browser/package.json');
const puppeteer = require('puppeteer-core');
const [inp, out] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const { defs, items } = JSON.parse(readFileSync(inp, 'utf8'));
const b = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', args: ['--no-sandbox'] });
const p = await b.newPage(); await p.setViewport({ width: 1200, height: 1200 });
const index = {};
for (const [key, g] of items) {
  await p.setContent(`<body style="margin:0;background:transparent"><svg id="s" xmlns="http://www.w3.org/2000/svg" width="10" height="10">${defs}<g id="g">${g}</g></svg></body>`);
  const bb = await p.evaluate(() => { const r = document.getElementById('g').getBBox(); return { x: r.x, y: r.y, w: r.width, h: r.height }; });
  const pad = 4, x = Math.floor(bb.x - pad), y = Math.floor(bb.y - pad), w = Math.ceil(bb.w + 2 * pad), h = Math.ceil(bb.h + 2 * pad);
  await p.evaluate((x, y, w, h) => { const s = document.getElementById('s'); s.setAttribute('width', w); s.setAttribute('height', h); s.setAttribute('viewBox', `${x} ${y} ${w} ${h}`); }, x, y, w, h);
  const el = await p.$('#s');
  await el.screenshot({ path: `${out}/${key}.png`, omitBackground: true });
  index[key] = [w, h, -x, -y];   // size, and the foot's place in the picture
}
writeFileSync(`${out}/index.json`, JSON.stringify(index));
await b.close();
console.log('rendered', Object.keys(index).length);
