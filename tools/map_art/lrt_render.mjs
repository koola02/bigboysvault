// Release 44: each <svg id="..."> of a page rendered to <out dir>/<id>.webp with a transparent background, and its
// size and foot (bottom middle) printed for static/wild-art/index.json.
//   node lrt_render.mjs <page.html> <out dir>
import { createRequire } from 'node:module';
import { readFileSync, writeFileSync } from 'node:fs';
const require = createRequire('C:/Users/jolhi/Personal Claude Code/marcuru-rs/tests/browser/package.json');
const puppeteer = require('puppeteer-core');
const [page, out] = process.argv.slice(2);
const b = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', args: ['--no-sandbox'] });
const p = await b.newPage(); await p.setViewport({ width: 1800, height: 1200 });
await p.setContent(readFileSync(page, 'utf8'));
const sizes = {};
for (const id of await p.$$eval('svg[id]', (l) => l.map((e) => e.id))) {
  const el = await p.$(`#${id}`);
  const png = await el.screenshot({ omitBackground: true, type: 'png' });
  writeFileSync(`${out}/${id}.png`, png);
  sizes[id] = await p.$eval(`#${id}`, (e) => [e.width.baseVal.value, e.height.baseVal.value]);
}
writeFileSync(`${out}/sizes.json`, JSON.stringify(sizes));
await b.close();
console.log(JSON.stringify(sizes));
