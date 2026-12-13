// Surrender (static/draft-surrender.js, src/draft_surrender.rs): in a battle the Menu has no other way out; a side of three votes, sees the vote while it plays, and goes on when two are against; half of it
// ends the match, and each side reads what happened; in the casual game it is only that player who goes.
//
//   DRAFT_ADMIN=<the local copy's admin token> node tests/browser/surrender.mjs http://127.0.0.1:3000 [a folder for pictures]
//
// Two real pages, a computer's and a phone's; the other players are only their messages. About four minutes. Needs what smoke.mjs needs. Ends with code 1 when any check fails.
import puppeteer from 'puppeteer-core';

const BASE = (process.argv[2] || 'http://localhost:3000').replace(/\/+$/, ''), host = new URL(BASE).hostname, OUT = process.argv[3], KEY = process.env.DRAFT_ADMIN || '';
if (!/^(localhost|127\.0\.0\.1)$/.test(host)) { console.error('Only for a local copy.'); process.exit(2); }
const sleep = (ms) => new Promise((r) => setTimeout(r, ms)), errs = []; let bad = 0;
const say = (ok, what, got = '') => { if (!ok) bad++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}: ${got}`); };
// somebody who is only messages: `c` is who they play; `room` follows their match
const bot = (c) => {
  const o = { k: 0, id: '', acts: [], room: 'lobby', war: null, on: true }; (async () => {
    while (o.on) {
      try {
        const deed = o.acts[0], r = await fetch(`${BASE}/arcade/draft-game/live`, { method: 'POST', headers: { 'Content-Type': 'application/json', Origin: BASE, Cookie: `marcuru_admin=${KEY}` }, body: JSON.stringify({ id: o.id, c, x: 28, y: 30, z: 0, f: 0, m: 'stand', h: 100, r: o.room, want: true, act: deed }) });
        if (r.ok) { const j = await r.json(); o.k = j.k; o.id = j.id; o.war = j.war || null; if (deed) o.acts.shift(); const g = j.game || null; o.game = g; if (!g && !o.acts.length && j.asks && j.asks[0]) o.acts.push({ do: 'join', n: j.asks[0].n }); if (g && g.began) o.room = `m${g.n}`; else if (!g) o.room = 'lobby'; if (g && g.pick != null && !g.began) o.acts = [{ do: 'set', c }]; if (g && g.phase === 'load' && !o.acts.length) o.acts.push({ do: 'ready' }); }
      } catch (_) { /* the next one */ } await sleep(250);
    }
  })(); return o;
};
const bs = await Promise.all([0, 1].map(() => puppeteer.launch({ executablePath: process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', args: ['--ignore-gpu-blocklist', '--enable-gpu', '--disable-renderer-backgrounding', '--disable-background-timer-throttling', '--disable-backgrounding-occluded-windows'] }))), bots = [];
try {
  const [A, B] = await Promise.all(bs.map(async (b, i) => { const p = await b.newPage(); p.on('pageerror', (e) => { errs.push(e.message); console.log('     ERROR', (e.stack || '').slice(0, 500)); }); p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text().slice(0, 300)); }); await p.setCookie({ name: 'marcuru_admin', value: KEY, domain: host, path: '/' }); await p.setViewport(i ? { width: 844, height: 390, isMobile: true, hasTouch: true, deviceScaleFactor: 2 } : { width: 1280, height: 720 }); await p.goto(`${BASE}/arcade/draft-game`); await p.waitForFunction(() => window.__dg && __dg.view3d && __dg.surrender && __dg.net && __dg.net.me() && __dg.war && document.getElementById('dg3d').style.visibility !== 'hidden', { timeout: 90000 }); return p; }));
  const shot = async (p, n) => { if (OUT) await p.screenshot({ path: `${OUT}/${n}.png` }); }, act = (p, a) => p.evaluate((a) => __dg.net.act(a), a), k = (p) => p.evaluate(() => __dg.net.me()), [ka, kb] = [await k(A), await k(B)];
  const C = bot('taurion'), D = bot('yuna'); bots.push(C, D); for (let i = 0; i < 40 && !(C.k && D.k); i++) await sleep(250);
  const menu = (p) => p.evaluate(() => { if (document.getElementById('dgMenu').hidden) document.getElementById('dgSelect').click(); const t = [...document.querySelectorAll('.dg-tabs [role="tab"]')].find((b) => b.dataset.tab === 'opts'); if (t) t.click(); return [...document.querySelectorAll('#dgOpts button, #dgOpts a')].map((b) => b.textContent.trim()).join('|') + ' # ' + (document.querySelector('.su-row') || { textContent: '' }).textContent; }), tap = (p, d) => p.evaluate((d) => document.querySelector(`.su-row [data-do="${d}"]`).click(), d), vote = (p) => p.evaluate(() => { const b = document.querySelector('.su-vote'); return b.hidden ? '' : b.innerText.replace(/\s+/g, ' '); }), away = (p) => p.evaluate(() => { const b = document.querySelector('.dg-pill').getBoundingClientRect(); return b.width === 0; });
  // a match: `sides` says who is where, the first being whoever makes it
  const match = async (sides) => {
    await act(A, { do: 'make', mode: 'custom' }); await sleep(1500); for (const q of sides) if (q.who !== A && q.who !== B) await act(A, { do: 'invite', k: q.who.k }); for (let i = 0; i < 40 && !(C.game && C.game.mem.length > 2); i++) await sleep(250);
    await act(A, { do: 'invite', k: kb }); await sleep(2000); await act(B, { do: 'join', n: C.game.n }); await sleep(1500);
    for (const round of [0, 1]) for (const q of sides) { const a = { do: 'team', t: q.t }; if (q.who === A || q.who === B) await act(q.who, a); else q.who.acts.push(a); await sleep(500); }      // (twice: a side may have been full)
    await act(A, { do: 'start' }); for (let i = 0; i < 260; i++) { await sleep(500); await A.evaluate(() => { if (__dg.place === 'lobby') __dg.net.act({ do: 'set', c: 'kaede' }); }); await B.evaluate(() => { if (__dg.place === 'lobby') __dg.net.act({ do: 'set', c: 'russguy' }); }); if ((await Promise.all([A, B].map((p) => p.evaluate(() => /^m\d/.test(__dg.place))))).every(Boolean)) break; }
    await sleep(13000);
  };
  // ------------------------------------------------ three in a side: two against, and it goes on
  say(!(await away(A)), 'the lobby keeps its way out');
  await match([{ who: A, t: 0 }, { who: B, t: 0 }, { who: C, t: 0 }, { who: D, t: 1 }]);
  let m = await menu(A); say(/^Surrender\|On/.test(m) && !/Back To|Sign Out/.test(m) && await away(A) && await away(B), 'in a battle the Menu offers Surrender and no other way out', m); await shot(A, 'su_menu'); await menu(B); await shot(B, 'su_menu_phone'); await B.evaluate(() => document.getElementById('dgDone').click());
  await act(A, { do: 'leave' }); await act(A, { do: 'make', mode: '1v1' }); await sleep(2500); say(await A.evaluate(() => /^m\d/.test(__dg.place)), 'nothing else lets them out', await A.evaluate(() => __dg.place));
  await tap(A, 'ask'); await sleep(300); m = await A.evaluate(() => document.querySelector('.su-row').innerText.replace(/\s+/g, ' ')); say(/2 Of 3 Must Agree/.test(m), 'it asks once more, and says how many must agree', m); await shot(A, 'su_ask'); await tap(A, 'yes'); await sleep(1500);
  m = [await vote(A), await vote(B)]; say(/You Want To Surrender 1 Of 2 Votes You Voted Yes/.test(m[0]) && /Wants To Surrender 1 Of 2 Votes Play On Surrender/.test(m[1]) && !!C.war.sur.poll && !D.war.sur.poll, 'their side is asked, the other side hears nothing', m.join(' / ')); await shot(A, 'su_vote'); await shot(B, 'su_vote_phone');
  say(await B.evaluate(() => { const b = document.querySelector('.su-vote').getBoundingClientRect(), hit = [...document.querySelectorAll('.dg-btns button, .dg-stick, .vw-score, .dg-menu-btn')].filter((e) => { const q = e.getBoundingClientRect(); return q.width && q.left < b.right && q.right > b.left && q.top < b.bottom && q.bottom > b.top; }); return hit.map((e) => e.className || e.id).join() || 'clear'; }) === 'clear', 'the window covers no button on the phone');
  const no = await B.$('.su-vote [data-v="0"]'); await no.tap(); await sleep(900); say(/You Voted No/.test(await vote(B)), 'a tap votes', await vote(B)); await shot(B, 'su_voted_phone'); C.acts.push({ do: 'vote', t: 0 }); await sleep(1500);
  m = await A.evaluate(() => __dg.surrender.info().note); say(/The Match Goes On/.test(m) && !(await vote(A)) && await A.evaluate(() => __dg.war.info().w.won == null), 'two against: the match goes on', m); await shot(A, 'su_failed');
  m = await menu(A); say(/Comes Back In [45]:\d\d/.test(m) && !/Surrender #|\|Surrender/.test(m), 'and Surrender is gone for five minutes', m); await shot(A, 'su_wait'); await A.evaluate(() => document.getElementById('dgDone').click());
  // ------------------------------------------------ over for lack of the other side; then the other way: half of a side ends it
  D.on = false; await Promise.all([A, B].map((p) => p.waitForSelector('.vw-end.won', { visible: true, timeout: 90000 }))).then(async () => say(/The Enemy Team Left/.test(await A.$eval('.vw-say p', (e) => e.textContent)), 'nobody left on the other side: the battle is theirs', 'The Enemy Team Left'), (e) => say(false, 'nobody left on the other side: the battle is theirs', e.message));
  C.acts.push({ do: 'leave' }); await Promise.all([A, B].map((p) => p.evaluate(() => document.querySelector('.vw-go button').click()))); await Promise.all([A, B].map((p) => p.waitForFunction(() => __dg.place === 'lobby', { timeout: 20000 }))); await sleep(3500);
  const E = bot('yuna'); bots.push(E); await sleep(2000); await match([{ who: A, t: 0 }, { who: C, t: 0 }, { who: E, t: 0 }, { who: B, t: 1 }]);
  say(await A.evaluate(() => !!(__dg.surrender.info().now)), 'a new match, a new vote'); await menu(A); await tap(A, 'ask'); await tap(A, 'yes'); await sleep(1200); const before = await vote(B); C.acts.push({ do: 'vote', t: 1 });
  await Promise.all([A.waitForSelector('.vw-end.lost', { visible: true, timeout: 12000 }), B.waitForSelector('.vw-end.won', { visible: true, timeout: 12000 })]).catch(() => {}); m = await Promise.all([A, B].map((p) => p.evaluate(() => (document.querySelector('.vw-say p') || {}).textContent || ''))); say(m.join('|') === 'Your Team Surrendered|The Enemy Team Surrendered' && before === '', 'two of three end it: Defeat and Victory', m.join(' | ')); await sleep(1500); await shot(A, 'su_lost'); await shot(B, 'su_won_phone');
  m = await B.evaluate(() => { for (const b of document.querySelectorAll('.vw-say tbody')) while (b.rows.length < 5) b.append(b.rows[0].cloneNode(true)); const s = document.querySelector('.vw-say'), q = document.querySelector('.vw-go button').getBoundingClientRect(), w = document.querySelector('.vw-word').getBoundingClientRect(); return { rows: document.querySelectorAll('.vw-say tbody tr').length, top: Math.round(w.top), end: Math.round(q.bottom), h: innerHeight }; }); say(m.rows === 10 && m.top >= -2 && m.end <= m.h, 'five a side fit the phone, the way back too', JSON.stringify(m)); await shot(B, 'su_won5_phone');
  await Promise.all([A, B].map((p) => p.evaluate(() => document.querySelector('.vw-go button').click()))); await Promise.all([A, B].map((p) => p.waitForFunction(() => __dg.place === 'lobby', { timeout: 20000 }))).then(() => say(true, 'and back to the lobby'), () => say(false, 'and back to the lobby')); await sleep(2500);
  // ------------------------------------------------ the casual game: only they go
  await A.evaluate(() => __dg.go('field')); await A.waitForFunction(() => __dg.place === 'field', { timeout: 40000 }); await sleep(3000); m = await menu(A); await tap(A, 'ask'); await sleep(200); const t = await A.evaluate(() => document.querySelector('.su-row').innerText.replace(/\s+/g, ' ')); await shot(A, 'su_casual'); await tap(A, 'yes'); await A.waitForFunction(() => __dg.place === 'lobby', { timeout: 20000 }).then(() => say(/Others Play On Without You/.test(t) && !/Back To|Sign Out/.test(m), 'in the casual game only they go', t), () => say(false, 'in the casual game only they go', t));
  say(!errs.length, 'no errors on either page', [...new Set(errs)].join(' | '));
} catch (e) { bad++; console.log('FAIL', e.stack || e.message, [...new Set(errs)].join(' | ')); } finally { for (const b of bots) b.on = false; await Promise.all(bs.map((b) => b.close())); }
console.log(bad ? `${bad} FAILED` : 'ALL GOOD'); process.exit(bad ? 1 : 0);
