// the real site, as a phone gets it: its own files, through its own network, one by one and all together
import { webkit } from 'playwright';
const b = await webkit.launch(), p = await b.newPage(); console.log('engine', b.version()); p.on('requestfailed', (r) => console.log('REQUEST FAILED', r.url(), r.failure() && r.failure().errorText)); p.on('response', (r) => { if (r.status() >= 400) console.log('STATUS', r.status(), r.url()); }); p.on('console', (m) => { if (m.type() === 'error') console.log('console', m.text().slice(0, 400)); });
await p.goto('https://www.bigboysvault.com/arcade/draft-game', { waitUntil: 'load' }); console.log('page', await p.title());
await p.setContent('<!doctype html><script type="importmap">{"imports":{"three":"/static/vendor/three/three.module.min.js"}}</script><canvas></canvas>', { waitUntil: 'load' }).catch((e) => console.log(e.message)); console.log('at', await p.evaluate(() => location.href));
console.log('3d', await p.evaluate(() => import('https://www.bigboysvault.com/static/draft-3d.js?v=147').then((m) => 'ok ' + Object.keys(m), (e) => `FAILED ${e.name}: ${e.message}`)));
await b.close();
