import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
const require = createRequire('C:/Users/jolhi/Personal Claude Code/marcuru-rs/tests/browser/package.json');
const puppeteer = require('puppeteer-core');
const D = 'C:/Users/jolhi/AppData/Local/Temp/claude/e9227649865ccbe9/343ea0fa-f4f3-4737-b969-875b26647e3f/scratchpad/trainers';
const N = (process.argv[2] || 'ash,misty,brock,gary,may,dawn,serena,jessie,james').split(',');
const get = (n) => readFileSync(`${D}/${n}.svg`, 'utf8').replace(/id="(\w+)"/g, `id="${n}-$1"`).replace(/url\(#(\w+)\)/g, `url(#${n}-$1)`);
const b = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', args: ['--no-sandbox'] });
const p = await b.newPage(); await p.setViewport({ width: 220 * N.length + 40, height: 760, deviceScaleFactor: 1 });
const cell = (n) => { const s = get(n); const face = s.replace('viewBox="0 0 400 820"', 'viewBox="96 86 208 200"');
  return `<div style="display:flex;flex-direction:column;align-items:center;gap:8px;width:210px"><div>${s.replace('width="400" height="820"', 'width="200" height="410"')}</div>
  <div style="width:150px;height:150px;border-radius:50%;overflow:hidden;background:radial-gradient(circle at 50% 35%,#fff,#cfe9f1);box-shadow:0 0 0 2px #111">${face.replace('width="400" height="820"', 'width="150" height="145"')}</div>
  <div style="width:42px;height:42px;border-radius:50%;overflow:hidden;background:radial-gradient(circle at 50% 35%,#fff,#cfe9f1);box-shadow:0 0 0 1.5px #111">${face.replace('width="400" height="820"', 'width="42" height="41"')}</div>
  <b style="color:#fff;font:700 16px sans-serif;text-transform:capitalize">${n}</b></div>`; };
await p.setContent(`<body style="margin:0;background:#2a6f86;display:flex;gap:10px;padding:20px">${N.map(cell).join('')}</body>`);
await p.screenshot({ path: `${D}/sheet.png` });
await b.close();
