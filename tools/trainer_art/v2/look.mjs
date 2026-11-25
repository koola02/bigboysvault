// Renders a v2 drawing: full body, the face in a big circle and at icon size. node look.mjs <file-without-.svg> [faceViewBox]
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
const require = createRequire('C:/Users/jolhi/Personal Claude Code/marcuru-rs/tests/browser/package.json');
const puppeteer = require('puppeteer-core');
const D = 'C:/Users/jolhi/Personal Claude Code/marcuru-rs/tools/trainer_art/v2';
const OUT = 'C:/Users/jolhi/AppData/Local/Temp/claude/e9227649865ccbe9/343ea0fa-f4f3-4737-b969-875b26647e3f/scratchpad/trainers';
const names = process.argv[2].split(','), vb = process.argv[3] || '98 40 204 214';
const b = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', args: ['--no-sandbox'] });
const p = await b.newPage(); await p.setViewport({ width: 560 * names.length + 20, height: 860, deviceScaleFactor: 1 });
const cell = (n) => { const s = readFileSync(`${D}/${n}.svg`, 'utf8').replace(/id="(\w+)"/g, `id="${n}-$1"`).replace(/url\(#(\w+)\)/g, `url(#${n}-$1)`).replace(/clip-path="url\(#/g, `clip-path="url(#`);
  const face = s.replace('viewBox="0 0 400 830"', `viewBox="${vb}"`);
  return `<div style="display:flex;gap:16px;align-items:center;width:540px"><div>${s}</div><div style="display:flex;flex-direction:column;gap:16px;align-items:center">
  <div style="width:130px;height:130px;border-radius:50%;overflow:hidden;background:radial-gradient(circle at 50% 35%,#fff,#cfe9f1);box-shadow:0 0 0 2px #111">${face.replace('width="400" height="830"', 'width="130" height="136"')}</div>
  <div style="width:42px;height:42px;border-radius:50%;overflow:hidden;background:radial-gradient(circle at 50% 35%,#fff,#cfe9f1);box-shadow:0 0 0 1.5px #111">${face.replace('width="400" height="830"', 'width="42" height="44"')}</div></div></div>`; };
await p.setContent(`<body style="margin:0;background:#2a6f86;display:flex;gap:20px;padding:20px">${names.map(cell).join('')}</body>`);
await p.screenshot({ path: `${OUT}/look-${names.join('-')}.png` });
await b.close();
