// The LRT proposal sheet: big panels (each its own view box), Ash drawn at the same scale for size.
//   node lrt_sheet.mjs <workdir> <floors dir> <out.png>
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
const require = createRequire('C:/Users/jolhi/Personal Claude Code/marcuru-rs/tests/browser/package.json');
const puppeteer = require('puppeteer-core');
const [work, floors, out] = process.argv.slice(2);
const { defs, panels } = JSON.parse(readFileSync(`${work}/lrt.json`, 'utf8'));
const b64 = (p) => readFileSync(p).toString('base64');
const ash = 'data:image/png;base64,' + b64('C:/Users/jolhi/Personal Claude Code/marcuru-rs/static/wild-people/ash.png');
const cells = panels.map(([name, g, floor, vb, k], i) => {
  const [x, y, w, h] = vb, W = Math.round(w * k), H = Math.round(h * k);
  const bg = floor ? `background:url(data:image/png;base64,${b64(`${floors}/${floor}.png`)}) repeat;` : 'background:#cfd6de;';
  // Ash: the first frame of his sheet (768 x 320, 12 x 4 frames of 64 x 80)
  const body = g.replace(/<image href="ASH" x="([-\d.]+)" y="([-\d.]+)" width="([\d.]+)" height="([\d.]+)"[^>]*\/>/g,
    (_, ax, ay, aw, ah) => `<svg x="${ax}" y="${ay}" width="${aw}" height="${ah}" viewBox="0 0 64 80"><image href="${ash}" width="768" height="320"/></svg>`);
  return `<div style="font:700 15px sans-serif;color:#1e2128"><div style="width:${W}px;height:${H}px;${bg}border-radius:8px;overflow:hidden">
    <svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="${x} ${y} ${w} ${h}">${defs.replace(/id="(\w+)"/g, `id="l${i}$1"`)}${body.replace(/id="(\w+)"/g, `id="l${i}$1"`).replace(/url\(#(\w+)\)/g, `url(#l${i}$1)`)}</svg></div>${name}</div>`;
}).join('');
const b = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', args: ['--no-sandbox'] });
const p = await b.newPage(); await p.setViewport({ width: 1560, height: 1200 });
await p.setContent(`<body style="margin:12px;background:#e8ecf0;display:flex;flex-wrap:wrap;gap:14px;align-items:flex-start">${cells}</body>`);
await p.screenshot({ path: out, fullPage: true }); await b.close();
