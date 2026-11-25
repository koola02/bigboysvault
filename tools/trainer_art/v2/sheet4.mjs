// The reference sheet: front, side, back and running views side by side. node sheet4.mjs <out.png> <names...>
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
const require = createRequire('C:/Users/jolhi/Personal Claude Code/marcuru-rs/tests/browser/package.json');
const puppeteer = require('puppeteer-core');
const D = 'C:/Users/jolhi/Personal Claude Code/marcuru-rs/tools/trainer_art/v2';
const [out, ...names] = process.argv.slice(2);
const labels = { 'ash-kalos': 'Front', 'ash-kalos-side': 'Side', 'ash-kalos-back': 'Back', 'ash-kalos-run': 'Running', 'serena-xyz2': 'Serena' };
const b = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', args: ['--no-sandbox'] });
const p = await b.newPage(); await p.setViewport({ width: 410 * names.length + 120, height: 900, deviceScaleFactor: 1 });
const cell = (n) => { const s = readFileSync(`${D}/${n}.svg`, 'utf8').replace(/id="(\w+)"/g, `id="${n}-$1"`).replace(/url\(#(\w+)\)/g, `url(#${n}-$1)`);
  return `<div style="display:flex;flex-direction:column;align-items:center;min-width:400px"><div>${s}</div><b style="font:800 22px sans-serif;color:#1d1b22">${labels[n] || n}</b></div>`; };
await p.setContent(`<body style="margin:0;background:#dfe8ee;display:flex;gap:10px;padding:12px">${names.map(cell).join('')}</body>`);
await p.screenshot({ path: out }); await b.close();
