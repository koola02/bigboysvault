// Town layout proposal (the owner, 26 Nov 2026: "Propose a template for organizing towns in each region ... Plan."):
// draws the template and each town's square as it is today, from the game's own map, for the owner's approval.
//   node towns_plan.mjs <out dir>
import { createRequire } from 'node:module';
import { readFileSync, writeFileSync } from 'node:fs';
const require = createRequire('C:/Users/jolhi/Personal Claude Code/marcuru-rs/tests/browser/package.json');
const puppeteer = require('puppeteer-core');
const out = process.argv[2];
globalThis.window = globalThis; globalThis.document = { createElement: () => ({ getContext: () => null }) };
eval(readFileSync('C:/Users/jolhi/Personal Claude Code/marcuru-rs/static/wild-map.js', 'utf8'));
const M = WAMap.build();
const TOWNS = [['valley', 'village', 'Pinewood Village (Region 1)'], ['emberfall', 'cinderpeak', 'Cinderpeak Town (Region 2)'], ['azure', 'azureport', 'Azureport City (Region 3)'],
  ['frostveil', 'snowcrest', 'Snowcrest Town (Region 4)'], ['duskmire', 'murkhollow', 'Murkhollow Town (Region 5)'], ['solstice', 'sunspire', 'Sunspire City (Region 7)'], ['celestial', 'haloreach', 'Haloreach (Region 8)']];
const CAT = (k) => /^gym/.test(k) ? ['#7a4ab8', 'GYM'] : /^arena/.test(k) ? ['#e07a2a', 'ARENA'] : /^center/.test(k) ? ['#d8423c', 'CENTER'] : /^mart/.test(k) ? ['#2a5ab8', 'MART']
  : /^(training|toolshop)/.test(k) ? ['#2f9e5a', k === 'toolshop' ? 'TOOLS' : 'TRAIN'] : /^(house|home|swamp|adobe|chalet|beach|eh_|modern)/.test(k) ? ['#8a8e96', 'HOME'] : ['#e8b02a', 'SHOP'];
const K = 12;
function townSvg([id, z, title]) {
  const m = M[id]; let x0 = 1e9, y0 = 1e9, x1 = -1, y1 = -1;
  for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) if (m.z[y][x] === z) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
  x0 = Math.max(0, x0 - 3); y0 = Math.max(0, y0 - 3); x1 = Math.min(m.w - 1, x1 + 3); y1 = Math.min(m.h - 1, y1 + 3);
  const W = (x1 - x0 + 1) * K, H = (y1 - y0 + 1) * K; let s = '';
  const COL = { '{': '#b8644a', '}': '#d08a60', G: '#8fc870', T: '#6fae54', F: '#a8d880', P: '#d8c8a0', L: '#d0d0cc', S: '#ecd8a0', W: '#6ab0d8', E: '#3f7a3a', B: '#5a9a44', A: '#6a6e76', J: '#9a9ea6', d: '#b88a5a', M: '#8a8478', X: '#a08060' };
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const c = m.t[y][x]; const col = COL[c] || (c === 'H' || c === 'O' ? '#d0d0cc' : '#b8c0a8'); s += `<rect x="${(x - x0) * K}" y="${(y - y0) * K}" width="${K}" height="${K}" fill="${col}"/>`; }
  for (const b of m.buildings || []) {
    if (b.x + b.w < x0 || b.x > x1 || b.y + b.h < y0 || b.y > y1) continue;
    const [col, lab] = CAT(b.kind);
    s += `<rect x="${(b.x - x0) * K + 1}" y="${(b.y - y0) * K + 1}" width="${b.w * K - 2}" height="${b.h * K - 2}" rx="3" fill="${col}" stroke="#1e2128" stroke-width="1.5"/><text x="${(b.x - x0 + b.w / 2) * K}" y="${(b.y - y0 + b.h / 2) * K + 4}" text-anchor="middle" font-family="Arial Black" font-size="${b.w >= 5 ? 10 : 8}" fill="#fff">${lab}</text>`;
  }
  for (const o of m.monuments || []) if (o.x >= x0 && o.x <= x1 && o.y >= y0 && o.y <= y1) s += `<rect x="${(o.x - x0) * K}" y="${(o.y - y0) * K}" width="${o.w * K}" height="${o.h * K}" fill="none" stroke="#1e2128" stroke-dasharray="4 3"/>`;
  return [title, `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">${s}</svg>`, W];
}

// ---- the template: the town square seen from above
function template() {
  const W = 900, H = 640, k = 20; let s = `<rect width="${W}" height="${H}" fill="#cfe0c0"/>`;
  s += `<rect x="60" y="40" width="780" height="560" rx="8" fill="#e6e2d8" stroke="#8a8478" stroke-width="3"/>`;                        // the big plot square
  s += `<rect x="60" y="300" width="780" height="40" fill="#d8c8a0"/><rect x="430" y="40" width="40" height="560" fill="#d8c8a0"/>`;       // the through roads to the other areas, kept open
  s += `<text x="450" y="30" text-anchor="middle" font-family="Arial Black" font-size="14" fill="#1e2128">↑ road to the next area stays open</text><text x="450" y="628" text-anchor="middle" font-family="Arial Black" font-size="14" fill="#1e2128">↓ town entrance, open plaza</text>`;
  s += `<text x="20" y="324" font-family="Arial Black" font-size="14" fill="#1e2128">←</text><text x="866" y="324" font-family="Arial Black" font-size="14" fill="#1e2128">→</text>`;
  s += `<ellipse cx="450" cy="330" rx="170" ry="120" fill="#c8bca8"/><ellipse cx="450" cy="330" rx="150" ry="102" fill="#8fc870" stroke="#5a8a44" stroke-width="3"/>`;                   // the walkway round the park, the park
  s += `<circle cx="450" cy="330" r="26" fill="#6ab0d8" stroke="#fff" stroke-width="4"/><text x="450" y="400" text-anchor="middle" font-family="Arial Black" font-size="15" fill="#2a4a24">PARK (own design per region)</text>`;
  s += [[380, 290], [520, 290], [380, 370], [520, 370]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="14" fill="#4f9a44"/>`).join('');
  const bld = (x, y, w, h, col, t) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="5" fill="${col}" stroke="#1e2128" stroke-width="2"/><text x="${x + w / 2}" y="${y + h / 2 + 5}" text-anchor="middle" font-family="Arial Black" font-size="13" fill="#fff">${t}</text>`;
  const tree = (x, y) => `<circle cx="${x}" cy="${y}" r="13" fill="#5fae4e" stroke="#2f6a2a" stroke-width="2"/><circle cx="${x - 4}" cy="${y - 4}" r="5" fill="#8cd070"/>`;
  s += bld(90, 60, 170, 100, '#7a4ab8', 'GYM') + tree(76, 110) + tree(276, 110);                                                    // top left
  s += bld(640, 60, 180, 100, '#e07a2a', 'ARENA') + tree(626, 110) + tree(836, 110);                                                 // top right
  s += bld(740, 200, 80, 70, '#d8423c', 'CENTER') + bld(740, 380, 80, 70, '#2a5ab8', 'MART') + `<rect x="716" y="200" width="18" height="250" fill="#d8c8a0"/>`;   // right edge, own pathway
  s += bld(80, 200, 80, 70, '#2f9e5a', 'TRAINING') + bld(80, 380, 80, 70, '#2f9e5a', 'TOOLS') + `<rect x="166" y="200" width="18" height="250" fill="#d8c8a0"/>`;   // left edge, own pathway
  s += [[300, 180], [560, 180], [250, 480], [330, 500], [560, 500], [640, 480]].map(([x, y]) => bld(x - 35, y - 22, 70, 44, '#e8b02a', 'SHOP')).join('');       // small shops in the free slots round the ring (none by the arena)
  s += `<rect x="62" y="566" width="776" height="32" fill="#e6e2d8"/><text x="450" y="588" text-anchor="middle" font-family="Arial" font-weight="700" font-size="13" fill="#5a5e66">bottom kept open: no other buildings</text>`;
  s += `<text x="450" y="660" text-anchor="middle" font-family="Arial" font-weight="700" font-size="13" fill="#1e2128">Houses and everything else: outside the square, as in Region 1</text>`;
  return ['The Template (from above)', `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H + 30}">${s}</svg>`, W];
}

const panels = [template(), ...TOWNS.map(townSvg)];
const legend = `<div style="font:700 13px sans-serif;margin:4px 0 10px">${[['#7a4ab8', 'Gym'], ['#e07a2a', 'Arena'], ['#d8423c', 'Pokémon Center'], ['#2a5ab8', 'Mart'], ['#2f9e5a', 'Training / Tools'], ['#e8b02a', 'Shop / stall'], ['#8a8e96', 'Home'], ['#6a6e76', 'Road'], ['#d8c8a0', 'Path']].map(([c, t]) => `<span style="display:inline-block;margin-right:14px"><i style="display:inline-block;width:14px;height:14px;background:${c};vertical-align:-2px;margin-right:4px;border-radius:3px"></i>${t}</span>`).join('')}</div>`;
const html = `<body style="margin:14px;background:#eef1f4;font-family:sans-serif">${legend}<div style="display:flex;flex-wrap:wrap;gap:16px;align-items:flex-start">${panels.map(([t, svg]) => `<div><div style="font:700 15px sans-serif;margin-bottom:4px">${t}${t.startsWith('The') ? '' : ' — today'}</div>${svg}</div>`).join('')}</div></body>`;
writeFileSync(`${out}/towns_plan.html`, html);
const b = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', args: ['--no-sandbox'] });
const p = await b.newPage(); await p.setViewport({ width: 1900, height: 1200 }); await p.setContent(html);
await p.screenshot({ path: `${out}/towns_plan.png`, fullPage: true }); await b.close(); console.log('ok');
