// The buildings' sample sheet: node buildings_sheet.mjs <json> <floors dir> <out.png>
// Each building on its own patch of floor, at true scale, Ash standing beside it for size.
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
const require = createRequire('C:/Users/jolhi/Personal Claude Code/marcuru-rs/tests/browser/package.json');
const puppeteer = require('puppeteer-core');
const [json, floors, out] = process.argv.slice(2);
const { items } = JSON.parse(readFileSync(json, 'utf8'));
const b64 = (p) => readFileSync(p).toString('base64');
const ash = b64('C:/Users/jolhi/Personal Claude Code/marcuru-rs/static/wild-people/ash.png');
const cells = items.map(([name, g, w, h, fl]) => {
  const W = Math.round(w + 130), H = Math.round(h + 60);
  return `<div style="width:${W}px;font:700 15px sans-serif;color:#1e2128">
    <div style="position:relative;width:${W}px;height:${H}px;background:url(data:image/png;base64,${b64(`${floors}/${fl}.png`)}) repeat;overflow:hidden;border-radius:6px">
      <svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="-90 ${-h - 10} ${W} ${H}" style="position:absolute;left:0;top:0">${g}</svg>
      <div style="position:absolute;left:10px;top:${h + 10 - 76 + 14}px;width:64px;height:80px;background:url(data:image/png;base64,${ash}) 0 0/768px 320px no-repeat"></div>
    </div>${name}</div>`;
}).join('');
const b = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', args: ['--no-sandbox'] });
const p = await b.newPage(); await p.setViewport({ width: +(process.env.WIDTH || 2200), height: 800 });
await p.setContent(`<body style="margin:12px;background:#e8ecf0;display:flex;flex-wrap:wrap;align-items:flex-end;align-content:flex-start;gap:14px">${cells}</body>`);
await p.screenshot({ path: out, fullPage: true }); await b.close();
