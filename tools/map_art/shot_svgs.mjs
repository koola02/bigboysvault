// Release 40: each <svg id="..."> of an HTML page photographed to <out dir>/<id>.png at its own size.
//   node shot_svgs.mjs <page.html> <out dir>
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
const require = createRequire('C:/Users/jolhi/Personal Claude Code/marcuru-rs/tests/browser/package.json');
const puppeteer = require('puppeteer-core');
const [page, out] = process.argv.slice(2);
const b = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', args: ['--no-sandbox'] });
const p = await b.newPage(); await p.setViewport({ width: 1600, height: 1000 });
await p.setContent(readFileSync(page, 'utf8'));
for (const id of await p.$$eval('svg[id]', (l) => l.map((e) => e.id))) {
  const el = await p.$(`#${id}`); await el.screenshot({ path: `${out}/${id}.png` });
}
await b.close();
