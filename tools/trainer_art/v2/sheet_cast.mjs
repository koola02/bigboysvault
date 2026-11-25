// Review sheets for the cast: node sheet_cast.mjs <outdir> <id...> -> <outdir>/<id>.png (front, side, back, running)
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
const require = createRequire('C:/Users/jolhi/Personal Claude Code/marcuru-rs/tests/browser/package.json');
const puppeteer = require('puppeteer-core');
const D = 'C:/Users/jolhi/Personal Claude Code/marcuru-rs/tools/trainer_art/v2/cast';
const [outdir, ...ids] = process.argv.slice(2);
const views = [['front', 'Front'], ['side', 'Side'], ['back', 'Back'], ['run', 'Running']];
const b = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', args: ['--no-sandbox'] });
const p = await b.newPage(); await p.setViewport({ width: 1780, height: 900, deviceScaleFactor: 1 });
for (const id of ids) {
  const cell = ([v, label]) => { const s = readFileSync(`${D}/${id}-${v}.svg`, 'utf8').replace(/id="([\w-]+)"/g, `id="${v}-$1"`).replace(/url\(#([\w-]+)\)/g, `url(#${v}-$1)`);
    return `<div style="display:flex;flex-direction:column;align-items:center;min-width:400px"><div>${s}</div><b style="font:800 22px sans-serif;color:#1d1b22">${label}</b></div>`; };
  await p.setContent(`<body style="margin:0;background:#dfe8ee;display:flex;gap:10px;padding:12px">${views.map(cell).join('')}</body>`);
  await p.screenshot({ path: `${outdir}/${id}.png` });
}
await b.close();
