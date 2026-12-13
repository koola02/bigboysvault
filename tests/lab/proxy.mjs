// hands the local copy of the site on, signed in, plays through the places by itself, and writes down where the page is
import http from 'node:http'; import fs from 'node:fs';
function driver() {
  const t = (k, m) => { try { navigator.sendBeacon('/__say', k + ' | ' + m); } catch (e) { /* only telling */ } }, sleep = (s) => new Promise((r) => setTimeout(r, s * 1000)), at = async (f) => { for (let i = 0; i < 600; i++) { try { if (f()) return true; } catch (e) { /* not yet */ } await sleep(0.3); } return false; };
  addEventListener('error', (e) => t('error', (e.message || '') + ' ' + (e.filename || '') + ':' + e.lineno), true); addEventListener('unhandledrejection', (e) => t('rejection', String(e.reason && (e.reason.stack || e.reason)).slice(0, 600)));
  document.addEventListener('webglcontextlost', () => t('LOST', 'the graphics card let go'), true);
  t('loaded', navigator.userAgent + ' ' + innerWidth + 'x' + innerHeight + ' x' + devicePixelRatio);
  (async () => {
    const there = (w) => at(() => window.__dg && __dg.view3d && document.getElementById('dg3d').style.visibility !== 'hidden' && __dg.place === w);
    await there('lobby'); t('stage', 'lobby'); await sleep(40); t('stage', 'lobby40');
    for (let i = 1; i < 4; i++) { __dg.go('field'); await sleep(1); await there('field'); t('stage', 'battle' + i); await sleep(25); t('stage', 'battle' + i + 'b'); __dg.go('lobby'); await sleep(1); await there('lobby'); t('stage', 'back' + i); await sleep(12); t('stage', 'back' + i + 'b'); }
    for (const c of __dg.CHARS.filter((q) => q.model)) { __dg.pickChar(c); await at(() => { const q = __dg.view3d.person(); return q && q.c === c; }); await sleep(4); t('stage', 'picked_' + c.id); }
    await sleep(16); t('stage', 'all_tried'); __dg.go('field'); await sleep(1); await there('field'); await sleep(8); t('stage', 'battle_last'); await sleep(6); t('stage', 'over');
  })();
}
http.createServer((q, s) => {
  if (q.url.startsWith('/__say')) { let b = ''; q.on('data', (d) => { b += d; }); q.on('end', () => { console.log(new Date().toISOString().slice(11, 19), b.slice(0, 900)); const m = /^stage \| (\S+)/.exec(b); if (m) fs.writeFileSync('out/stage', m[1]); s.end(); }); return; }
  const r = http.request({ host: '127.0.0.1', port: 3900, path: q.url, method: q.method, headers: { ...q.headers, 'accept-encoding': 'identity', cookie: 'marcuru_admin=only-for-this-test-run' } }, (a) => {
    const h = { ...a.headers }; if (!/text\/html/.test(h['content-type'] || '')) { s.writeHead(a.statusCode, h); a.pipe(s); return; }
    let b = ''; a.setEncoding('utf8'); a.on('data', (d) => { b += d; }); a.on('end', () => { delete h['content-length']; delete h['content-security-policy']; s.writeHead(a.statusCode, h); s.end(b.replace('<head>', () => `<head><script>(${driver})()</script>`)); });
  }); r.on('error', () => { s.writeHead(502); s.end(); }); q.pipe(r);
}).listen(3901, '0.0.0.0');
