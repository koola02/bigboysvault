// Whatever the phone, the game starts (the owner, 14 Dec 2026: "check that every single phone loads the game properly"). A phone's browser closes a page that keeps more than that phone has room for, and says nothing: in Safari
// "A problem repeatedly occurred". Nobody is told beforehand, and no two phones have the same room. So the page leaves a mark on the device every two seconds while it is in front. When it finds, at the start, that the last one was
// cut off in the middle, the game is made lighter (`light`, 0 to 3: static/draft-3d.js), by itself, and stays so on that phone. Safari loads a closed page again at once, so this is all a player sees of it.
// The site is told which kind of phone started, or stopped and at which step (src/draft_phone.rs); never whose it is.
(() => {
  const read = (k, s = localStorage) => { try { return JSON.parse(s.getItem(k)) || {}; } catch (_) { return {}; } }, write = (k, o, s = localStorage) => { try { s.setItem(k, JSON.stringify(o)); } catch (_) { /* nothing is kept on this device */ } };
  const phone = matchMedia('(pointer: coarse)').matches, RUN = 'vwRun', t0 = Date.now(), DAY = 864e5, was = read(RUN), v = () => { const e = document.querySelector('script[src*="draft-game.js"]'); return (e && e.src.split('v=')[1]) || ''; }, asked = /[?&]light=([0-3])/.exec(location.search);
  let tab = read('vwTab', sessionStorage).id; const same = !!tab; if (!tab) { tab = Math.random().toString(36).slice(2, 9); write('vwTab', { id: tab }, sessionStorage); }
  // cut off: it was in front, and never said goodbye. (Another window of the game, open right now, is no such thing)
  const cut = !!was.open && t0 - was.on < 3 * DAY && ((same && was.tab === tab) || t0 - was.on > 6000);
  let light = was.light || 0, since = was.since || t0;
  if (light && !cut && t0 - since > 14 * DAY) { light--; since = t0; }
  if (cut) { light = Math.min(3, light + (was.on - was.from < 60000 || /loading/.test(was.step || '') ? 2 : 1)); since = t0; }
  if (phone && !light) { const gb = navigator.deviceMemory || 0; if (gb && gb <= 3) light = gb <= 2 ? 2 : 1;      // (Android says how much room there is; an iPhone doesn't, but the old ones with 2 or 3 GB are known by their small screens: iPhone 6 to 8 and SE)
    const w = Math.min(screen.width, screen.height), h = Math.max(screen.width, screen.height); if (!gb && /iPhone|iPod/.test(navigator.userAgent) && devicePixelRatio <= 2 && h <= 667) light = w <= 320 ? 2 : 1; }
  if (asked) light = +asked[1];
  const told = read('vwTold'), tell = (k, more = {}) => { try { navigator.sendBeacon('/arcade/draft-game/phone', JSON.stringify({ k, light, v: v(), size: `${screen.width}x${screen.height} x${devicePixelRatio}`, secs: Math.round((Date.now() - t0) / 1000), ...more })); } catch (_) { /* only telling */ } };
  const once = (k) => { const id = `${v()}|${light}`; if (told[k] === id) return; told[k] = id; write('vwTold', told); tell(k, { step: step() }); };
  const step = () => { const g = window.__dg, h = document.getElementById('dg3d'), p = g && g.place, w = !p ? 'the page' : p === 'lobby' ? 'lobby' : p === 'field' ? 'battle' : 'match'; return !g || !g.view3d || (h && h.style.visibility === 'hidden') || document.querySelector('.dl-wait:not([hidden])') ? `loading ${w}` : w; };
  let open = !document.hidden, inBattle = 0; const mark = () => write(RUN, { open, on: Date.now(), from: t0, tab, light, since, step: step() });
  if (cut) tell('stopped', { step: was.step || '', secs: Math.round((was.on - was.from) / 1000), light: was.light || 0 });
  mark();
  setInterval(() => { if (document.hidden) return; open = true; mark(); const s = step(); if (s === 'lobby') once('start'); if (s === 'battle' || s === 'match') { if ((inBattle += 2) >= 20) once('battle'); } else inBattle = 0; }, 2000);
  document.addEventListener('visibilitychange', () => { open = !document.hidden; mark(); }); addEventListener('pagehide', () => { open = false; mark(); }); addEventListener('pageshow', () => { open = !document.hidden; mark(); });
  // the graphics chip has let go of the game (no room there): loaded again, lighter, rather than a picture that stands still
  document.addEventListener('webglcontextlost', (e) => {
    if (!e.target || !e.target.closest || !e.target.closest('#dg3d') || document.hidden) return; const n = read('vwLost', sessionStorage).n || 0; if (n > 3) return; write('vwLost', { n: n + 1 }, sessionStorage);
    tell('stopped', { step: step(), why: 'the graphics let go' }); light = Math.min(3, light + 1); since = Date.now(); open = false; mark(); setTimeout(() => location.reload(), 400);
  }, true);
  window.__safe = { light, cut, cant: (why) => tell('cant', { step: step(), why: String(why).slice(0, 160) }) };
})();
