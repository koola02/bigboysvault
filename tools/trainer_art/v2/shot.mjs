// Renders one SVG to a PNG at its own size. node shot.mjs <svg> <png>
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
const require = createRequire('C:/Users/jolhi/Personal Claude Code/marcuru-rs/tests/browser/package.json');
const puppeteer = require('puppeteer-core');
const [src, out] = process.argv.slice(2);
const s = readFileSync(src, 'utf8'); const m = s.match(/width="(\d+)" height="(\d+)"/);
const b = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', args: ['--no-sandbox'] });
const p = await b.newPage(); await p.setViewport({ width: +m[1], height: +m[2], deviceScaleFactor: 1 });
await p.setContent(`<body style="margin:0">${s}</body>`); await p.screenshot({ path: out }); await b.close();
