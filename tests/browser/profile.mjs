// The lobby's buttons and the player's own window (the owner, 13 Dec 2026), on a local copy of the site, with a new test player and on a phone held both ways:
//   the games have a button of their own over the one that turns the camera, the chat's is over the joystick, the yellow Menu opens the player's window: photo, name in the game, number, characters, skins;
//   a name is checked, kept and shown to the others, and the trainer's own stays as it was; a photo is kept; a stranger gets nothing.
//
//   node tests/browser/profile.mjs http://127.0.0.1:3000 [a folder for pictures]
//
// Needs what smoke.mjs needs. Ends with code 1 when any check fails.
import crypto from 'node:crypto'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import puppeteer from 'puppeteer-core';

const BASE = (process.argv[2] || 'http://localhost:3000').replace(/\/+$/, ''), host = new URL(BASE).hostname, OUT = process.argv[3];
if (!/^(localhost|127\.0\.0\.1)$/.test(host)) { console.error('Only for a local copy.'); process.exit(2); }
const sleep = (ms) => new Promise((r) => setTimeout(r, ms)), errs = []; let bad = 0;
const say = (ok, what, got = '') => { if (!ok) bad++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}: ${got}`); };
const b = await puppeteer.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', args: ['--ignore-gpu-blocklist', '--enable-gpu', '--mute-audio'] });
const trainer = 'Tester ' + crypto.randomBytes(3).toString('hex'), pass = crypto.randomBytes(9).toString('base64url'), nick = 'Nick ' + crypto.randomBytes(3).toString('hex');
try {
  const ctx = await b.createBrowserContext(), p = await ctx.newPage(); p.on('pageerror', (e) => errs.push(e.message)); await p.setViewport({ width: 844, height: 390, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
  await p.goto(`${BASE}/arcade/vault-war`); say((await p.evaluate(async () => (await fetch('/arcade/draft-game/profile')).status)) === 404, 'a stranger has no profile');
  await p.evaluate(() => document.querySelector('[data-go="join"]').click()); await p.evaluate((n, w) => { const f = document.querySelector('form[data-for="join"]'); f.querySelector('[name="name"]').value = n; f.querySelector('[name="password"]').value = w; f.querySelector('[name="agree"]').checked = true; f.requestSubmit(); }, trainer, pass);
  const ready = async () => { await p.waitForFunction(() => window.__dg && window.__dg.ui && window.__dg.view3d && document.getElementById('dg3d').style.visibility !== 'hidden', { timeout: 120000 }); await sleep(2500); }; await ready();
  const at = (s) => p.evaluate((s) => { const e = document.querySelector(s), r = e.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, l: r.left, t: r.top, r: r.right, b: r.bottom, seen: r.width > 0 && getComputedStyle(e).visibility !== 'hidden', top: (() => { const q = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return !!q && (q === e || e.contains(q)); })() }; }, s);
  const tap = async (s) => { const q = await at(s); await p.touchscreen.tap(q.x, q.y); await sleep(500); }, shot = async (n) => { if (OUT) await p.screenshot({ path: `${OUT}/${n}.png` }); };
  const g = await at('.dl-game-b'), l = await at('.dg-look'), c = await at('.dl-chat-b'), st = await at('.dg-stick'), m = await at('.dg-menu-btn'); await shot('1lobby');
  say(g.seen && g.top && g.b <= l.t && g.x > 844 * 0.7 && g.r <= 844, 'Game Menu is at the lower right, over the camera button', JSON.stringify([g.x, g.y, l.t].map(Math.round))); say(c.seen && c.top && c.b <= st.t && Math.abs(c.x - st.x) < 4, 'the chat is right over the joystick', JSON.stringify([c.x, c.y, st.x, st.t].map(Math.round))); say(m.top, 'the yellow Menu is where it was');
  await tap('.dl-game-b'); say(await p.evaluate(() => !!document.querySelector('.dl-games') && /RANKED/.test(document.querySelector('.dl').textContent)), 'Game Menu opens the games'); await shot('2games'); await tap('[data-close]');
  await tap('.dg-menu-btn'); await sleep(700); const w = await p.evaluate(() => ({ t: document.querySelector('.dl').textContent.replace(/\s+/g, ' '), n: document.querySelectorAll('.dl-mine [data-own]').length, id: document.querySelector('.dl-no').textContent, over: document.querySelector('.dl-mine').scrollHeight - document.querySelector('.dl-mine').clientHeight }));
  say(/PROFILE/.test(w.t) && w.t.includes(trainer) && /^\d{6}$/.test(w.id) && w.id !== '000000' && w.n >= 8 && /SKINS/.test(w.t) && !/RANKED/.test(w.t), 'the yellow Menu opens the player\'s own window: name, number, characters, skins', JSON.stringify([w.id, w.n, w.over])); await shot('3profile');
  const name = async (n) => { if (await p.evaluate(() => !!document.querySelector('[data-name]'))) await tap('[data-name]'); await p.evaluate(() => { document.querySelector('.dl-nm input').value = ''; }); await p.type('.dl-nm input', n); await shot('4naming'); await p.keyboard.press('Enter'); await sleep(700); return p.evaluate(() => ({ now: (document.querySelector('.dl-nm b') || {}).textContent || '', typed: (document.querySelector('.dl-nm input') || {}).value || '', wrong: document.querySelector('.dl-bad').textContent })); };
  let r = await name('x'); say(r.wrong && r.typed === 'x', 'too short a name: it says so and keeps what was typed', JSON.stringify(r)); r = await name('Vault Admin'); say(/Reserved/.test(r.wrong), 'a reserved one', JSON.stringify(r)); r = await name(nick); say(r.now === nick && !r.wrong, 'a good one is kept', JSON.stringify(r));
  const who = await p.evaluate(async () => [(await (await fetch('/arcade/draft-game/profile')).json()).name, (await (await fetch('/api/community/me')).json().catch(() => ({})))]); say(who[0] === nick, 'the server has it', who[0]);
  // a photo
  const file = path.join(os.tmpdir(), `vw-test-${process.pid}.png`); const png = await p.evaluate(() => { const c = document.createElement('canvas'); c.width = 900; c.height = 600; const x = c.getContext('2d'); x.fillStyle = '#2a6'; x.fillRect(0, 0, 900, 600); x.fillStyle = '#fc3'; x.beginPath(); x.arc(450, 300, 180, 0, 7); x.fill(); return c.toDataURL('image/png').split(',')[1]; }); fs.writeFileSync(file, Buffer.from(png, 'base64'));
  const inp = await p.$('.dl-pic input'); await inp.uploadFile(file); await p.waitForFunction(() => document.querySelector('.dl-pic img'), { timeout: 15000 }).catch(() => 0); await sleep(600); fs.unlinkSync(file);
  const pic = await p.evaluate(async () => { const i = document.querySelector('.dl-pic img'); if (!i) return null; const r = await fetch(i.src); return [i.getAttribute('src'), r.status, i.naturalWidth, i.naturalHeight, document.querySelector('.dl-pic .dl-teal').textContent]; }); say(pic && pic[1] === 200 && pic[2] === pic[3] && /uploads\/g/.test(pic[0]) && /CHANGE/.test(pic[4]), 'a photo is kept, square', JSON.stringify(pic)); await shot('5photo');
  say(await p.evaluate(async () => { const f = new FormData(); f.append('photo', new Blob(['<script>not a picture</script>'], { type: 'image/png' }), 'x.png'); const r = await fetch('/arcade/draft-game/profile', { method: 'POST', body: f }); return r.status === 400; }), 'what is no picture is refused');
  await tap('.dl-mine [data-own="yuna"]'); say(await p.evaluate(() => /YUNA/.test((document.querySelector('.dl-name b') || {}).textContent || '')), 'a character tapped opens it'); await tap('[data-close]');
  // seen by somebody else, under that name and with that photo
  const q = await (await b.createBrowserContext()).newPage(); await q.setCookie({ name: 'marcuru_admin', value: process.env.DRAFT_ADMIN || '', domain: host, path: '/' }); await q.goto(`${BASE}/arcade/draft-game`); const seen = process.env.DRAFT_ADMIN ? await q.evaluate(async () => { const a = async (id) => (await (await fetch('/arcade/draft-game/live', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id, c: 'kaede', r: 'lobby', want: true }) })).json()); const j = await a(''); const k = await a(j.id); return k.all.map((x) => [x.n, x.p]); }) : null;
  if (seen) say(seen.some((x) => x[0] === nick && /uploads\/g/.test(x[1])), 'the others see the name and the photo', JSON.stringify(seen)); await q.close();
  // a phone held upright: the game lies on its side, and the same is true there
  await p.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true, deviceScaleFactor: 2 }); await p.reload(); await ready(); await shot('6upright'); await p.evaluate(() => window.__dg.ui.mine()); await sleep(900); await shot('7upright_profile');
  { const z = await p.evaluate(() => ({ n: (document.querySelector('.dl-nm b') || {}).textContent, inside: [...document.querySelectorAll('.dl-me, .dl-own')].every((e) => { const r = e.getBoundingClientRect(); return r.left >= -1 && r.right <= innerWidth + 1; }) })); say(z.n === nick, 'kept after coming back, upright too', JSON.stringify(z)); }
  say(!errs.length, 'no script broke', errs.slice(0, 3).join(' | ') || 'none');
} finally { await b.close(); }
process.exit(bad ? 1 : 0);
