// Draws the map's sprite sheets from map_sheets.py's frames: node map_sheets.mjs <workdir> <outdir> [look ...]
// Each look: 768 x 320 (12 frames x 4 rows, 64 x 80 each), a soft shadow under each frame as before, the figure scaled so
// it stands from 2 to 78 pixels in its frame (as tall as the map's people are now), centred.
import { createRequire } from 'node:module';
import { readFileSync, writeFileSync, readdirSync, mkdirSync } from 'node:fs';
const require = createRequire('C:/Users/jolhi/Personal Claude Code/marcuru-rs/tests/browser/package.json');
const puppeteer = require('puppeteer-core');
const [work, outdir, ...only] = process.argv.slice(2);
mkdirSync(outdir, { recursive: true });
const keys = only.length ? only : readdirSync(work).filter((f) => f.endsWith('.json')).map((f) => f.slice(0, -5));
const b = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', args: ['--no-sandbox'] });
const p = await b.newPage();
await p.setContent('<body></body>');
for (const key of keys) {
  const { frames } = JSON.parse(readFileSync(`${work}/${key}.json`, 'utf8'));
  const png = await p.evaluate(async (frames) => {
    const NS = 'http://www.w3.org/2000/svg';
    // the figure's top, from the standing front frame
    const probe = document.createElementNS(NS, 'svg'); probe.setAttribute('viewBox', '0 0 400 830'); probe.setAttribute('width', '400'); probe.setAttribute('height', '830');
    probe.innerHTML = frames[0].replace(/id="([\w-]+)"/g, 'id="pb-$1"').replace(/url\(#([\w-]+)\)/g, 'url(#pb-$1)');
    document.body.appendChild(probe);
    // the masked (unshortened) copy holds the true head; its bbox top is the figure's top
    let top = 1e9; for (const el of probe.querySelectorAll('path, ellipse, circle, rect')) { if (el.closest('clipPath, mask, defs')) continue; const r = el.getBoundingClientRect(); if (r.height > 0 && r.width > 0) top = Math.min(top, r.top - probe.getBoundingClientRect().top); }
    probe.remove();
    const bottom = 808, s = 76 / (bottom - top), H = 80 / s, W = 64 / s, y0 = top - 2 / s, x0 = 200 - W / 2;
    const cv = document.createElement('canvas'); cv.width = 768; cv.height = 320;
    const g = cv.getContext('2d');
    const load = (src) => new Promise((res, rej) => { const im = new Image(); im.onload = () => res(im); im.onerror = rej; im.src = src; });
    for (let i = 0; i < frames.length; i++) {
      const f = i % 12, row = Math.floor(i / 12);
      g.globalAlpha = 0.25; g.fillStyle = '#000'; g.beginPath(); g.ellipse(f * 64 + 32, row * 80 + 76.8, 19.2, 6, 0, 0, Math.PI * 2); g.fill(); g.globalAlpha = 1;
      const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${x0} ${y0} ${W} ${H}" width="256" height="320">${frames[i]}</svg>`;
      const im = await load('data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg));
      // an outline round the whole figure, as the map's people have always had (so they stand out from the ground)
      const c1 = document.createElement('canvas'); c1.width = 64; c1.height = 80;
      const x1 = c1.getContext('2d'); x1.imageSmoothingEnabled = true; x1.imageSmoothingQuality = 'high'; x1.drawImage(im, 0, 0, 64, 80);
      const o = document.createElement('canvas'); o.width = 64; o.height = 80;
      const og = o.getContext('2d'); og.drawImage(c1, 0, 0); og.globalCompositeOperation = 'source-in'; og.fillStyle = '#16131c'; og.fillRect(0, 0, 64, 80);
      for (let k = 0; k < 12; k++) { const a = (k / 12) * Math.PI * 2; g.drawImage(o, f * 64 + Math.cos(a) * 1.6, row * 80 + Math.sin(a) * 1.6); }
      g.drawImage(c1, f * 64, row * 80);
    }
    return cv.toDataURL('image/png');
  }, frames);
  writeFileSync(`${outdir}/${key}.png`, Buffer.from(png.split(',')[1], 'base64'));
  console.log('sheet', key);
}
await b.close();
