// Draws the menus' sharp pictures from portraits.py: node portraits.mjs <workdir> <outdir>
// _full: the whole figure cropped to itself, 720 px tall; _face: the head, 256 x 256. Transparent backgrounds.
import { createRequire } from 'node:module';
import { readFileSync, writeFileSync } from 'node:fs';
const require = createRequire('C:/Users/jolhi/Personal Claude Code/marcuru-rs/tests/browser/package.json');
const puppeteer = require('puppeteer-core');
const [work, outdir] = process.argv.slice(2);
const jobs = JSON.parse(readFileSync(`${work}/portraits.json`, 'utf8'));
const b = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', args: ['--no-sandbox'] });
const p = await b.newPage(); await p.setContent('<body></body>');
for (const j of jobs) {
  const png = await p.evaluate(async (j) => {
    const NS = 'http://www.w3.org/2000/svg';
    let vb = j.vb;
    if (!vb) {
      // the figure's own box (the clip/mask copies of the shortening left out by measuring what is drawn)
      const pr = document.createElementNS(NS, 'svg'); pr.setAttribute('viewBox', '-60 0 520 830'); pr.setAttribute('width', '520'); pr.setAttribute('height', '830');
      pr.innerHTML = j.svg.replace(/id="([\w-]+)"/g, 'id="pq-$1"').replace(/url\(#([\w-]+)\)/g, 'url(#pq-$1)');
      document.body.appendChild(pr);
      const cv0 = document.createElement('canvas'); cv0.width = 520; cv0.height = 830;
      const im0 = await new Promise((res) => { const im = new Image(); im.onload = () => res(im); im.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="-60 0 520 830" width="520" height="830">${j.svg}</svg>`); });
      const g0 = cv0.getContext('2d'); g0.drawImage(im0, 0, 0); const d = g0.getImageData(0, 0, 520, 830).data;
      let t = 1e9, bt = -1, l = 1e9, r = -1;
      for (let y = 0; y < 830; y++) for (let x = 0; x < 520; x++) if (d[(y * 520 + x) * 4 + 3] > 20) { t = Math.min(t, y); bt = Math.max(bt, y); l = Math.min(l, x); r = Math.max(r, x); }
      pr.remove();
      const pad = 8; vb = [l - 60 - pad, t - pad, r - l + 2 * pad, bt - t + 2 * pad];
    }
    const H = j.h, W = Math.round(H * vb[2] / vb[3]);
    const im = await new Promise((res) => { const im = new Image(); im.onload = () => res(im); im.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb.join(' ')}" width="${W}" height="${H}">${j.svg}</svg>`); });
    const cv = document.createElement('canvas'); cv.width = W; cv.height = H; cv.getContext('2d').drawImage(im, 0, 0, W, H);
    return cv.toDataURL('image/png');
  }, j);
  writeFileSync(`${outdir}/${j.name}.png`, Buffer.from(png.split(',')[1], 'base64'));
  console.log('pic', j.name);
}
await b.close();
