// The props' sample sheet: node props_sheet.mjs <workdir> <floors dir> <out.png>
// Each prop on a patch of the new floors (pavers for the street things, lawn for the park ones), Ash beside it for size.
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
const require = createRequire('C:/Users/jolhi/Personal Claude Code/marcuru-rs/tests/browser/package.json');
const puppeteer = require('puppeteer-core');
const [work, floors, out] = process.argv.slice(2);
const { defs, props, floors: FL, wide: WIDE_LIST } = JSON.parse(readFileSync(`${work}/${process.env.SET || 'props'}.json`, 'utf8'));
const b64 = (p) => readFileSync(p).toString('base64');
const ash = b64('C:/Users/jolhi/Personal Claude Code/marcuru-rs/static/wild-people/ash.png');
const grassy = new Set(['Shrub', 'Wooden Rail Fence', 'Iron Fence', 'Picket Fence', 'Hedge', 'Rocks', 'Dead Tree', 'Park Bench', 'Fountain', 'Ruined Column', 'Statue', 'Flower Planter', 'Stone Well', 'Sky Crystal', 'Signpost', 'Obelisk', 'Marble Column']);
const pav = b64(`${floors}/concrete_pavers.png`), lawn = b64(`${floors}/lawn.png`), marble = b64(`${floors}/marble.png`), beach = b64(`${floors}/beach_sand.png`), desert = b64(`${floors}/desert_sand.png`), basalt = b64(`${floors}/flagstone.png`), deck = b64(`${floors}/wooden_deck.png`);
const SANDY = new Set(['Beach Umbrella And Towel', 'Surfboard']), DESERT = new Set(['Saguaro Cactus', 'Agave', 'Bones', 'Desert Lantern']), TEMPLE = new Set(['Standing Torch', 'Brazier', 'Temple Banner']), DOCK = new Set(['Crates And Barrel']);
const W0 = 230, H = 330, WIDE = new Set(WIDE_LIST || []), COLS = +(process.env.COLS || 5);
const cells = props.map(([name, g], i) => {
  const W = WIDE.has(name) ? 2 * W0 + 12 : W0;
  const floor = FL && FL[name] ? b64(`${floors}/${FL[name]}.png`) : SANDY.has(name) ? beach : DESERT.has(name) ? desert : TEMPLE.has(name) ? basalt : DOCK.has(name) ? deck : name === 'Marble Column' || name === 'Sky Crystal' ? marble : grassy.has(name) ? lawn : pav;
  return `<div style="width:${W}px;font:700 14px sans-serif;color:#1e2128">
    <div style="position:relative;width:${W}px;height:${H}px;background:url(data:image/png;base64,${floor}) repeat;overflow:hidden;border-radius:6px">
      <svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="${-W / 2 + (WIDE.has(name) ? 26 : 12)} ${-H + 24} ${W} ${H}" style="position:absolute;left:0;top:0">${defs.replace(/id="(\w+)"/g, `id="p${i}$1"`)}${g.replace(/id="(\w+)"/g, `id="p${i}$1"`).replace(/url\(#(\w+)\)/g, `url(#p${i}$1)`)}</svg>
      <div style="position:absolute;left:4px;bottom:2px;width:64px;height:80px;background:url(data:image/png;base64,${ash}) 0 0/768px 320px no-repeat"></div>
    </div>${name}</div>`;
}).join('');
const b = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', args: ['--no-sandbox'] });
const p = await b.newPage(); await p.setViewport({ width: COLS * (W0 + 12) + 24, height: 1600 });
await p.setContent(`<body style="margin:12px;background:#e8ecf0;display:flex;flex-wrap:wrap;align-content:flex-start;gap:12px">${cells}</body>`);
await p.screenshot({ path: out, fullPage: true }); await b.close();
