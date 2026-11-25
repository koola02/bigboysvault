// Close-ups of the heads (front, side, back) for checking hair: node heads_sheet.mjs <out.png> <id...>
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
const require = createRequire('C:/Users/jolhi/Personal Claude Code/marcuru-rs/tests/browser/package.json');
const puppeteer = require('puppeteer-core');
const D = 'C:/Users/jolhi/Personal Claude Code/marcuru-rs/tools/trainer_art/v2/cast';
const [out, ...ids] = process.argv.slice(2);
const b = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', args: ['--no-sandbox'] });
const p = await b.newPage(); await p.setViewport({ width: 3 * 330 + 40, height: ids.length * 340 + 20, deviceScaleFactor: 1 });
let i = 0;
const cell = (id, v) => { i++; const vb = v === 'side' ? '110 100 220 220' : '90 100 220 220';
  const s = readFileSync(`${D}/${id}-${v}.svg`, 'utf8').replace(/id="([\w-]+)"/g, `id="h${i}-$1"`).replace(/url\(#([\w-]+)\)/g, `url(#h${i}-$1)`)
    .replace(/viewBox="[^"]*" width="\d+" height="830"/, `viewBox="${vb}" width="320" height="330"`);
  return `<div style="width:320px;height:330px;background:#fff">${s}</div>`; };
await p.setContent(`<body style="margin:0;background:#dfe8ee;display:grid;grid-template-columns:repeat(3,320px);gap:8px;padding:10px">${ids.map((id) => ['front', 'side', 'back'].map((v) => cell(id, v)).join('')).join('')}</body>`);
await p.screenshot({ path: out, fullPage: true }); await b.close();
