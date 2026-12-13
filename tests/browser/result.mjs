// How a match is counted and ends (the owner, 13 Dec 2026: "create a victory and loss match result ... With kill counts and kda and mvp"), with two players in two browsers on a local copy of the site:
//   the board counts each side's kills; five win a 1v1; the winner sees Victory, the other Defeat, both the same numbers and the MVP; then both are back in the lobby, in the same match lobby, for another one.
//   With a folder given it also draws the result of every size of match, from made-up players.
//
//   DRAFT_ADMIN=<the local copy's admin token> node tests/browser/result.mjs http://127.0.0.1:3000 [a folder for pictures]
//
// Needs what smoke.mjs needs; takes about two and a half minutes. Ends with code 1 when any check fails.
import puppeteer from 'puppeteer-core';

const BASE = (process.argv[2] || 'http://localhost:3000').replace(/\/+$/, ''), host = new URL(BASE).hostname, OUT = process.argv[3];
if (!/^(localhost|127\.0\.0\.1)$/.test(host)) { console.error('Only for a local copy.'); process.exit(2); }
const sleep = (ms) => new Promise((r) => setTimeout(r, ms)), errs = []; let bad = 0;
const say = (ok, what, got = '') => { if (!ok) bad++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}: ${got}`); };
const b = await puppeteer.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new',
  args: ['--ignore-gpu-blocklist', '--enable-gpu', '--mute-audio', '--disable-renderer-backgrounding', '--disable-background-timer-throttling', '--disable-backgrounding-occluded-windows'] });
try {
  const open = async () => {
    const p = await (await b.createBrowserContext()).newPage(); p.on('pageerror', (e) => errs.push(e.message)); await p.setCookie({ name: 'marcuru_admin', value: process.env.DRAFT_ADMIN || '', domain: host, path: '/' });
    await p.setViewport({ width: 844, height: 390, isMobile: true, hasTouch: true, deviceScaleFactor: 2 }); await p.goto(`${BASE}/arcade/draft-game`);
    await p.waitForFunction(() => window.__dg && window.__dg.ui && window.__dg.net && window.__dg.view3d && document.getElementById('dg3d').style.visibility !== 'hidden', { timeout: 120000 }); await sleep(2500); return p;
  };
  const A = await open(), B = await open(), q = (p, s) => p.evaluate((s) => { const e = document.querySelector(s); return e ? e.textContent.trim().replace(/\s+/g, ' ') : null; }, s), tap = (p, s) => p.evaluate((s) => { const e = document.querySelector(s); if (e) e.click(); return !!e; }, s);
  const till = async (p, f, ms = 15000, ...a) => p.waitForFunction(f, { timeout: ms, polling: 100 }, ...a).then(() => true, () => false), shot = async (p, n) => { if (OUT) await p.screenshot({ path: `${OUT}/${n}.png` }); };
  await A.evaluate(() => { window.__dg.pickChar(window.__dg.CHARS.find((c) => c.id === 'kaede')); window.__dg.ui.open('games'); }); await tap(A, '[data-six]'); await sleep(200); await tap(A, '[data-make="1v1"]'); await till(A, () => document.querySelector('[data-invite]')); await tap(A, '[data-invite]');
  await till(B, () => !document.querySelector('.dl-ask').hidden); await tap(B, '.dl-ask [data-yes]'); await till(A, () => document.querySelectorAll('.dl-sq.on').length === 2); await sleep(400); await tap(A, '[data-start]');
  say((await till(A, () => document.querySelector('.dl-draft'))) && (await till(B, () => document.querySelector('.dl-draft'))), 'Start opens the picking for both'); await sleep(600);
  await tap(A, '[data-look="felis"]'); await sleep(200); await tap(A, '[data-take]'); await till(B, () => /YOUR TURN/.test(document.querySelector('.dl-mid h2').textContent)); await sleep(300); await tap(B, '[data-look="reaper"]'); await sleep(200); await tap(B, '[data-take]');
  say((await till(A, () => /^m/.test(window.__dg.place) && !document.querySelector('.dl-versus'), 110000)) && (await till(B, () => /^m/.test(window.__dg.place) && !document.querySelector('.dl-versus'), 60000)), 'picked, and in the battle'); await sleep(1500);
  const board = (p) => p.evaluate(() => { const e = document.querySelector('.dl-board'); return e.hidden ? null : [...e.querySelectorAll('.sc b, .sc i, .sc small')].map((x) => x.textContent); }); const b0 = await board(A); say(b0 && b0[0] === '0' && b0[3] === '0' && /^(10:00|9:)/.test(b0[1]) && b0[2] === 'FIRST TO 5', 'the board: nothing yet, ten minutes, first to five', JSON.stringify(b0)); await shot(A, 'r0');
  const hit = (p, d) => p.evaluate((d) => { const n = window.__dg.net, o = n.others()[0]; if (o) n.hit(o.k, d); }, d), hp = (p) => p.evaluate(() => window.__dg.P.hp);
  // the other way round once: Defeat has a kill too
  const fell = async (by, who, n) => { for (let i = 0; i < 60 && (await hp(who)) < 99; i++) await sleep(150); await sleep(500); await hit(by, 60); await sleep(250); await hit(by, 60); await sleep(250); await hit(by, 60); const ok = await till(by, (n) => { const t = window.__dg.ui.game() && window.__dg.ui.game().fight; return t && t.score[0] + t.score[1] >= n; }, 6000, n); return ok; };
  say(await fell(B, A, 1), 'a kill is counted'); await sleep(300); say(/Defeated/.test(await q(A, '.dl-board p')), 'and said', await q(A, '.dl-board p')); await shot(A, 'r1'); const b1 = await board(A); say(b1 && b1[0] === '0' && b1[3] === '1', 'on the right side\'s count', JSON.stringify(b1));
  for (let i = 0; i < 5; i++) if (!(await fell(A, B, i + 2))) say(false, 'kill', i + 2);
  say((await till(A, () => document.querySelector('.dl-result'), 8000)) && (await till(B, () => document.querySelector('.dl-result'), 8000)), 'five kills: it is over for both'); await sleep(900); await shot(A, 'r2'); await shot(B, 'r3');
  const res = (p) => p.evaluate(() => ({ h: document.querySelector('.dl-result h1').textContent, s: document.querySelector('.dl-result header p').textContent, mvp: document.querySelector('.dl-out aside .dl-hc b').textContent, rows: [...document.querySelectorAll('.dl-tab tbody tr')].map((r) => [...r.querySelectorAll('td')].map((t) => t.textContent).join(' ')), first: document.querySelector('.dl-tab h3 b').textContent }));
  const ra = await res(A), rb = await res(B); say(ra.h === 'VICTORY' && rb.h === 'DEFEAT', 'Victory for one, Defeat for the other', `${ra.h} / ${rb.h}`); say(ra.s === '5-1' && rb.s === '5-1' && ra.mvp === 'SORA' && rb.mvp === 'SORA', 'the same score and MVP', `${ra.s}, ${ra.mvp}`); say(/^5 1 0 5\.0 \d+/.test(ra.rows[0]) && /^1 5 0 0\.2 \d+/.test(ra.rows[1]) && ra.rows[0] === rb.rows[1] && ra.first === 'YOUR TEAM' && rb.first === 'YOUR TEAM', 'kills, deaths, assists, KDA, damage; one\'s own team first', JSON.stringify([ra.rows, rb.rows]));
  await tap(A, '[data-home]'); say(await till(A, () => window.__dg.place === 'lobby' && !document.querySelector('.dl-result'), 30000), 'the button goes back to the lobby'); await tap(B, '[data-home]'); await till(B, () => window.__dg.place === 'lobby', 30000);
  say((await till(A, () => document.querySelectorAll('.s-match .dl-sq.on').length === 2, 20000)) && (await till(B, () => document.querySelector('.s-match'), 20000)), 'and the same two are in their match lobby again'); await sleep(600); await shot(A, 'r4');
  if (OUT) {
    await B.evaluate(() => { window.__dg.net.stop(); window.__dg.ui.shut(); }); const ME = await B.evaluate(() => window.__dg.net.me()), all = ['kaede', 'russguy', 'felis', 'reaper', 'taurion', 'yuna', 'ray', 'emissary'], N = ['Marcus', 'Jayme', 'Russ', 'Kuru', 'Anna Marie', 'Big Boy Leo', 'Sol', 'Mika', 'Pat', 'Drew'], K = [[9, 3, 4, 1120], [6, 4, 7, 930], [4, 5, 9, 702], [3, 6, 5, 611], [3, 4, 11, 480], [8, 5, 2, 1015], [5, 5, 6, 820], [4, 5, 3, 640], [2, 5, 7, 390], [1, 5, 4, 310]];
    for (const [n, win] of [[2, 0], [3, 1], [5, 0], [4, -1]]) { await B.evaluate((g) => window.__dg.ui.peek(g), { n: 900 + n, mode: `${n}v${n}`, host: 1, began: true, mem: [], order: [], picks: [], fight: { score: win < 0 ? [14, 14] : win ? [12, 15] : [5 * n, 4 * n - 1], goal: 5 * n, time: 0, feed: [], tally: Array.from({ length: 2 * n }, (_, i) => [i === 0 ? ME : 500 + i, N[i], all[i % 8], i < n ? 0 : 1, ...K[i < n ? i : 5 + i - n]]), over: { win, mvp: win === 1 ? 500 + n : ME } } }); await sleep(900); await shot(B, `t${n}_result`); await B.evaluate(() => window.__dg.ui.shut()); }
  }
  say(!errs.length, 'no script broke', errs.slice(0, 3).join(' | ') || 'none');
} finally { await b.close(); }
process.exit(bad ? 1 : 0);
