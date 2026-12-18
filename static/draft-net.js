// The Draft Game together (release 108): everybody who has the game open sees everybody else's character. This page tells
// the server where its own character is and gets the others back, in one short question and answer (src/draft_live.rs):
// about ten a second while there is company, once every second and a half when alone, none while the page is hidden.
// The others are shown a quarter of a second late, moving smoothly between the places they were really at.
const URL = '/arcade/draft-game/live', LATE = 260, WALKY = { walk: 1, run: 1 };

// Whoever loses the connection, closes the game or touches nothing has an AI in their place after a while (src/draft_live.rs, `stand`): `idle`: for how many seconds nothing has been touched; `onAuto`: an AI plays (1: it only minds
// the character, 2: it plays it); `onMine`: the character is this player's again, as it stands now; `onGone`: too late, it is the AI's.
export function startNet({ idle = () => 0, waits = () => [0, 0, 0], onAuto = () => {}, onMine = () => {}, onGone = () => {}, shades = () => [], onShadeHurt = () => {}, room = () => 'field', onMend = () => {}, onChill = () => {}, onCover = () => {}, onCrit = () => {}, bits = () => 0, onChat = () => {}, onNews = () => {}, want = () => false, onWar = () => {}, onTune = () => {}, quick = () => false, wild = () => ({}), ground = null, P, CHARS, stepCycle, onCount, onHurt, onSlow, onPush, taken, setPlace }) {
  let acts = [], forts = [], beaten = 0;      // (13 Dec 2026: what this player has struck of the enemy's base, and how many that aren't players they have beaten)
  let shits = [], shurt = [0, 0, 0, 0], hits = [], hurt = 0, slow = 0, slows = [], push = 0, pushes = [], kinds = [], mended = 0, chill = 0, cover = 0, crits = 0;                                            // (release 121) whom this game's player has hit, and how much the others have hit them
  const KEY = 'draftPlace', battle = () => room() === 'field' || /^m\d/.test(room()); let was = '', kept = 0, take1 = false, auto = 0, home = false; try { was = (JSON.parse(localStorage.getItem(KEY) || '{}').id || ''); } catch (_) { /* private browsing */ }
  const keep = (v) => { try { if (v) localStorage.setItem(KEY, JSON.stringify({ id })); else localStorage.removeItem(KEY); } catch (_) { /* private browsing */ } };
  let id = '', meK = 0, off = null, busy = false, stopped = false, fresh = true, sent = { g: 0, emo: '' }, timer = 0, wait = 0, count = -1, says = [], heard = 0, trip = 0;
  const others = new Map();                                            // the server's number for it -> { k, name, e, s: places, g }
  const byId = (c) => CHARS.find((x) => x.id === c) || CHARS[0];
  const tell = () => { const n = others.size - (others.has(meK) ? 1 : 0); if (n !== count) { count = n; onCount(count); } };
  async function ask() {
    clearTimeout(timer);
    if (busy || stopped || document.hidden) return;
    busy = true; const asked = take1, t0 = performance.now(), here = room(), mine = hits, hk = kinds, held = slows, thrown = pushes, dark = shits, said = says[0] || '', deed = acts[0], struck = forts, beat = beaten; forts = []; beaten = 0; hits = []; kinds = []; slows = []; pushes = []; shits = [];
    try {
      const r = await fetch(URL, { method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: AbortSignal.timeout(6000),
        body: JSON.stringify({ id, c: P.c.id, x: +P.x.toFixed(3), y: +P.y.toFixed(3), z: +((P.up || 0) - (P.lift || 0)).toFixed(3), f: +P.face.toFixed(3), m: P.move, h: P.down ? 0 : Math.max(1, Math.round(P.hp)), mp: Math.round((P.mp ?? 1) * 100), ct: P.ct || 0, hits: mine, hk, bf: bits(), slow: held, push: thrown, bh: struck, nk: Math.min(4, beat), ...wild(), sh: shades(), shits: dark, g: sent.g, emo: sent.emo, r: here, say: said, seen: heard, want: want(), act: deed, idle: +idle().toFixed(1), cd: waits(), take: take1, was: id ? '' : was }) });
      if (r.status === 409) wait = 50;                                 // a moment too late: join again
      else if (!r.ok) { id = ''; wait = r.status === 404 || r.status === 403 ? 30000 : 4000; clear(); }
      else { const j = await r.json(), old = id; was = ''; trip = performance.now() - t0; if (room() === here) take(j, performance.now()); else moving1(j); if (asked) take1 = false; if (old && j.id !== old && battle() && (auto || home)) { auto = 0; onGone(); } home = false; if (room() === here) { if (battle()) { if (t0 - kept > 2000 || old !== id) { kept = t0; keep(true); } } else if (!j.back) keep(false); } wait = 0; if (deed) acts.shift(); if (said && j.kept !== false) says.shift(); if (acts.length) wait = 30; else if (says.length) wait = j.kept === false ? 500 : 950; }
    } catch (_) { wait = Math.min(8000, (wait || 500) * 2); if (wait >= 4000) clear(); }
    busy = false;
    const moving = P.move !== 'stand' || [...others.values()].some((o) => o.e.move !== 'stand');
    timer = setTimeout(ask, wait || Math.max(10, (others.size || quick() ? (moving ? 95 : 170) : 1500) - (performance.now() - t0)));
  }
  // (the owner, 14 Dec 2026: "action from in game joins in the lobby") an answer from the place that has just been left: who is there, and what they do, is not for here; only what has been counted so far, so that none of it is taken for new
  function moving1(j) { meK = j.k; if (j.id !== id) { id = j.id; off = null; } hurt = j.hurt || 0; mended = j.mend || 0; chill = j.chill || 0; cover = j.cover ? j.cover[0] : 0; crits = j.cr ? j.cr[0] : 0; slow = j.slow; push = j.push ? j.push[0] : push; shurt = (j.shurt || shurt).slice(); }
  function clear() { others.clear(); tell(); }
  function take(j, now) {
    const far = auto; auto = j.ai || 0; if (j.id !== id || j.ai || j.mine) moving1(j); if (j.mine) { hurt = j.mine.hurt; auto = 0; onMine(j.mine); } else if (auto || far) onAuto(auto);      /* (what was done to the character while an AI had it, the AI has felt) */
    if (j.hurt > hurt) { onHurt(j.hurt - hurt); hurt = j.hurt; }
    if (j.mend > mended) onMend(j.mend - mended); mended = j.mend || 0; if (j.chill !== chill) { chill = j.chill || 0; if (chill) onChill(...(j.cold || [])); } if (j.cover && j.cover[0] !== cover) { cover = j.cover[0]; if (cover) onCover(j.cover[1], j.cover[2]); } const cr = j.cr || [0, 0]; if (cr[0] !== crits) { crits = cr[0]; if (crits) onCrit(cr[1]); }      // (14 Dec 2026, static/draft-shop.js) what its own blows have given back, and a Frost Wand's cold
    (j.shurt || []).forEach((v, i) => { if (v > shurt[i]) onShadeHurt(i, v - shurt[i]); shurt[i] = v; });      // (12 Dec 2026) the Emissary's shadows
    if (j.slow !== slow) { slow = j.slow; if (slow) onSlow(); }                // (release 126) held back
    if (j.push && j.push[0] !== push) { push = j.push[0]; if (push) onPush(j.push[1], j.push[2]); }      // (release 134) thrown back
    const d = now - j.t; off = off == null ? d : Math.min(d, off + 2);   // the server's clock, as near as the quickest answers show
    const here = new Set();
    for (const q of j.people) {
      here.add(q.k);
      let o = others.get(q.k);
      if (!o) { o = { k: q.k, name: q.n, s: [], g: q.g, sl: q.sl, slowed: false, greet: '', hp: q.h == null ? 100 : q.h, show: 0, sure: 0, e: { c: byId(q.c), x: q.x, y: q.y, z: q.z, face: q.f, move: q.m, t: 0, cyc: 0, floor: 0, other: true } }; others.set(q.k, o); }
      o.name = q.n; o.mana = q.mp ?? 100; o.bf = q.bf || 0; o.ai = !!q.ai; o.sh = (q.sh || []).map((h) => (q.ai && ground ? [h[0], h[1], h[2], ground(h[1], h[2]), ...h.slice(4)] : h)); o.e.ct = q.ct || 0; if (o.e.c.id !== q.c) o.e.c = byId(q.c);
      // their health: it shows when it drops; just after this player's own hit, what that hit should have left
      { const h = q.h == null ? 100 : q.h; if (h < o.hp - 0.5) { o.show = 4; o.hp = h; } else if (now > o.sure) o.hp = h; }
      o.e.dead = room() !== 'lobby' && q.h != null && q.h <= 0; if (o.e.dead) { o.show = 0; o.hp = 0; }      // (13 Dec 2026) fallen: they lie there until they are back (static/draft-falls.js)
      if (q.sl !== o.sl) { o.sl = q.sl; o.slowed = !!q.sl; }
      if (q.g !== o.g) { o.g = q.g; if (q.g) { const to = /^(attack_power|attack_string)_([hs])_(n?)([0-9a-z]+)$/.exec(q.emo); const sp = /^(attack_call|attack_power)_([0-9a-z]{3})_([0-9a-z]{3})$/.exec(q.emo), n = (v) => parseInt(v, 36) / 10 - 500; o.greet = to ? to[1] : sp ? sp[1] : q.emo; o.e.spot = sp ? { x: n(sp[2]), y: n(sp[3]) } : null; /* (the Emissary's: where she calls her shadow; an AI player's: where its super comes down) */ o.e.to = to ? { heal: to[2] === 'h', n: parseInt(to[4], 36) * (to[3] ? -1 : 1) } : null; /* (Yuna's: whom she sends her string or her angel to, and whether to heal) */ o.e.from = { x: q.x, y: q.y, f: q.f }; } }
      const s = o.s, b = s[s.length - 1];
      if (!b || q.t > b.t) { s.push({ t: q.t, x: q.x, y: q.y, z: q.z, f: q.f, m: q.m === 'walk' ? 'run' : q.m }); if (s.length > 24) s.shift(); }
    }
    for (const k of others.keys()) if (!here.has(k)) others.delete(k);
    if (j.chat && j.chat.length) { heard = j.chat[j.chat.length - 1].i; onChat(j.chat.map((c) => ({ ...c, mine: c.k === j.k }))); }
    onWar(j.war || null, j.k); onTune(j.tv);
    onNews({ back: j.back || null, name: j.n || '', on: j.on || 1, k: j.k, game: j.game || null, asks: j.asks || [], all: j.all || [] });
    if (fresh) { fresh = false; elbowRoom(j.people); }
    tell();
  }
  // arriving on top of somebody: a place of one's own close by
  function elbowRoom(list) {
    const free = (x, y) => list.every((q) => q.k === meK || Math.hypot(q.x - x, q.y - y) > 1.1);
    if (free(P.x, P.y)) return;
    for (const r of [1.5, 2.6, 3.8]) for (const a of [0, Math.PI, 0.6, Math.PI - 0.6, -0.6, Math.PI + 0.6]) { const x = P.x + Math.cos(a) * r, y = P.y + Math.sin(a) * r; if (free(x, y)) { setPlace(x, y); return; } }
  }
  const turn = (a, b, k) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * k;
  // where each of the others is at this moment
  function update(dt) {
    if (off == null) return;
    const t = performance.now() - off - LATE;
    for (const { e, s, ai } of others.values()) {
      if (!s.length) continue;
      while (s.length > 2 && s[1].t <= t) s.shift();
      const a = s[0], b = s[1]; let x = a.x, y = a.y, z = a.z, f = a.f, m = a.m;
      if (b && t > a.t) {
        const far = Math.hypot(b.x - a.x, b.y - a.y), span = b.t - a.t, k = far > 6 || (far > 1.2 && e.c.id === 'reaper') ? 1 : Math.min(1, (t - a.t) / span), over = t - b.t;
        x = a.x + (b.x - a.x) * k; y = a.y + (b.y - a.y) * k; z = a.z + (b.z - a.z) * k; f = turn(a.f, b.f, k); m = k < 1 ? (WALKY[a.m] && far < 0.004 ? b.m : a.m) : b.m; if (e.dead) m = 'stand';
        if (over > 0 && WALKY[b.m] && far <= 6) { const g = Math.min(over, 200) / span; x += (b.x - a.x) * g; y += (b.y - a.y) * g; if (over > 450) m = 'stand'; }   // no news for a moment: on the same way, then it waits
      }
      const moved = Math.hypot(x - e.x, y - e.y); e.x = x; e.y = y; e.z = ai && ground ? ground(x, y) + z : z; /* (an AI player's height is the land's, and how high it has leapt: src/draft_bot.rs) */ e.face = f; e.move = m; e.t += dt;
      if (WALKY[m] && moved < 6) stepCycle(e, moved, m === 'run', dt);
    }
  }
  function bye(hid) { if (!id) return; try { fetch(URL, { method: 'POST', keepalive: true, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id, bye: true, hid: hid === true }) }).catch(() => {}); } catch (_) { /* closing anyway */ } if (hid !== true) { was = battle() ? id : ''; id = ''; } }
  document.addEventListener('visibilitychange', () => { if (document.hidden) { clearTimeout(timer); bye(true); } else { wait = 0; clear(); take1 = home = battle(); ask(); } });
  addEventListener('pagehide', () => bye()); addEventListener('pageshow', (e) => { if (e.persisted) { take1 = battle(); ask(); } });
  ask();
  return { back() { take1 = true; ask(); }, self: () => others.get(meK) || null, all: () => [...others.values()], wild(k, d, held, away, kind = 0) { if (d > 0) { hits.push([k, d]); kinds.push(kind); } if (held) slows.push(k); if (away) pushes.push([k, +away[0].toFixed(2), +away[1].toFixed(2)]); ask(); }, say(t) { says.push(String(t).slice(0, 160)); if (says.length > 5) says.shift(); ask(); }, act(a) { acts.push(a); ask(); }, moved() { others.clear(); hits = []; kinds = []; slows = []; pushes = []; shits = []; forts = []; tell(); ask(); }, ping: () => Math.round(trip), update, me: () => meK, others: () => [...others.values()].filter((o) => o.k !== meK), fort(i, d) { forts.push([i, d]); ask(); }, beat(n) { beaten += n; ask(); }, poke() { ask(); }, emote(g) { sent = { g: sent.g + 1, emo: g }; ask(); }, hitShade(k, i, d) { shits.push([k, i, d]); ask(); }, hit(k, d, held, away, kind = 0) { const o = others.get(k); if (!o) return; o.hp = Math.max(0, o.hp - d * taken(o.e.c.id, o.k)); o.show = 4; o.sure = performance.now() + 1500; hits.push([k, d]); kinds.push(kind); if (held) slows.push(k); if (away) pushes.push([k, +away[0].toFixed(2), +away[1].toFixed(2)]); ask(); }, stop() { stopped = true; clearTimeout(timer); bye(); clear(); } };
}
