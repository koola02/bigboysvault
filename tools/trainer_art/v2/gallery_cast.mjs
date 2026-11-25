// The whole cast side by side (front views): node gallery_cast.mjs <out.png> [view]
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
const require = createRequire('C:/Users/jolhi/Personal Claude Code/marcuru-rs/tests/browser/package.json');
const puppeteer = require('puppeteer-core');
const V2 = 'C:/Users/jolhi/Personal Claude Code/marcuru-rs/tools/trainer_art/v2';
const [out, view = 'front'] = process.argv.slice(2);
const cast = [['Ash', `cast/ash-${view}.svg`], ['Serena', `cast/serena-${view}.svg`],
  ...[['Misty', 'misty'], ['Brock', 'brock'], ['Gary', 'gary'], ['May', 'may'], ['Dawn', 'dawn'], ['Tracey', 'tracey'], ['Jessie', 'jessie'], ['James', 'james'],
     ['Butch', 'butch'], ['Cassidy', 'cassidy'], ['Professor Oak', 'oak'], ['Nurse Joy', 'joy'], ['Officer Jenny', 'jenny'], ['Blaine', 'blaine'], ['Flannery', 'flannery']]
    .map(([n, id]) => [n, `cast/${id}-${view}.svg`])];
const b = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', args: ['--no-sandbox'] });
const p = await b.newPage(); await p.setViewport({ width: 9 * 210 + 40, height: 2 * 470 + 40, deviceScaleFactor: 1 });
const cell = ([name, f], i) => {
  const s = readFileSync(`${V2}/${f}`, 'utf8').replace(/id="([\w-]+)"/g, `id="c${i}-$1"`).replace(/url\(#([\w-]+)\)/g, `url(#c${i}-$1)`)
    .replace(/width="\d+" height="830"/, 'width="200" height="415"');
  return `<div style="display:flex;flex-direction:column;align-items:center;width:200px">${s}<b style="font:800 15px sans-serif;color:#1d1b22;margin-top:4px">${name}</b></div>`;
};
await p.setContent(`<body style="margin:0;background:#dfe8ee;display:grid;grid-template-columns:repeat(9,200px);gap:10px;padding:16px">${cast.map(cell).join('')}</body>`);
await p.screenshot({ path: out, fullPage: true }); await b.close();
