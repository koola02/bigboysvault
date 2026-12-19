/* The Shift Desk (templates/shift_desk.html, src/desk.rs): one trainer's lists for planning their team's shifts. Everything is kept the moment it is
   changed; a list copied from a Google Sheet is read here, in the browser, and shown before it is added. E-mail addresses in it are never sent. */
(() => {
  const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'], $ = (id) => document.getElementById(id);
  const squash = (s) => String(s || '').replace(/[\u200b\ufeff]/g, '').replace(/\s+/g, ' ').trim(), key = (s) => squash(s).toLowerCase();

  // ---------------------------------------------------------------- reading a copied list
  // What Google Sheets copies: tabs between the columns, and quotes round a cell with a line break in it.
  function cells(text) {
    const rows = [[]], t = String(text).replace(/\r\n?/g, '\n'); let cell = '', quoted = false;
    const end = () => { rows[rows.length - 1].push(squash(cell)); cell = ''; };
    for (let i = 0; i < t.length; i++) {
      const c = t[i];
      if (quoted) { if (c !== '"') cell += c; else if (t[i + 1] === '"') { cell += '"'; i++; } else quoted = false; }
      else if (c === '"' && !cell) quoted = true;
      else if (c === '\t') end();
      else if (c === '\n') { end(); rows.push([]); }
      else cell += c;
    }
    end();
    return rows.filter((r) => r.some(Boolean));
  }
  const DAY = '(sun|mon|tue|wed|thu|fri|sat)[a-z]*\\.?', dayOf = (s) => DAYS.findIndex((d) => d.toLowerCase() === s.slice(0, 3).toLowerCase());
  const RANGE = new RegExp(`^${DAY}\\s*(?:-|–|—|to|until)\\s*${DAY}$`, 'i'), ONE = new RegExp(`^${DAY}$`, 'i');
  // "Sat - Tue": round the end of the week; or the days one by one. 0: not days.
  function days(s) {
    const r = RANGE.exec(squash(s)); let m = 0;
    if (r) for (let i = dayOf(r[1]); ; i = (i + 1) % 7) { m |= 1 << i; if (i === dayOf(r[2])) return m; }
    for (const w of squash(s).split(/[\s,;/&+]+|\band\b/i).filter(Boolean)) { const x = ONE.exec(w); if (!x) return 0; m |= 1 << dayOf(x[1]); }
    return m;
  }
  // "8pm-8am", "20:00 - 08:00": when it begins and ends, in minutes after midnight.
  const TIME = '(\\d{1,2})(?::?([0-5]\\d))?\\s*(?:([ap])\\.?m\\.?)?', SPAN = new RegExp(`^${TIME}\\s*(?:-|–|—|to)\\s*${TIME}`, 'i');
  function hours(s) {
    const r = SPAN.exec(key(s)); if (!r) return null;
    const at = (h, m, half) => (half ? (h >= 1 && h <= 12 ? (h % 12) * 60 + (half === 'p' ? 720 : 0) + m : -1) : h < 24 ? h * 60 + m : -1), l = [at(+r[1], +(r[2] || 0), r[3]), at(+r[4], +(r[5] || 0), r[6])];
    return l.includes(-1) ? null : l;
  }
  // Which shift that is, by when it begins; "GY" and the like too.
  function shift(s) {
    const h = hours(s), t = key(s); if (h) return h[0] >= 720 ? 'PM' : 'AM';
    return /^(gy|pm|night|graveyard|ns)( shift)?$/.test(t) ? 'PM' : /^(am|day|morning|ds)( shift)?$/.test(t) ? 'AM' : '';
  }
  /* "Oak, Ash - PM - Sun to Wed": days, hours and AM or PM written beside a name, on either side of it. What is left is the name. */
  const WD = '(?:sun(?:day)?|mon(?:day)?|tue(?:s|sday)?|wed(?:nesday)?|thu(?:rs?|rsday)?|fri(?:day)?|sat(?:urday)?)', IN_DAYS = new RegExp(`\\b${WD}\\s*(?:-|–|—|to|until)\\s*${WD}\\b`, 'i'), IN_TIME = /\b\d{1,2}(?::\d\d)?\s*(?:[ap]m)?\s*(?:-|–|—|to)\s*\d{1,2}(?::\d\d)?\s*(?:[ap]m)?(?![\w])/i, IN_HALF = /(^|[-–—|(,/:]\s*)(am|pm|gy)(?=\s*(?:$|[-–—|),/:]))|\s(AM|PM|GY)(?=\s|$)/i;
  function unpack(cell) {
    const out = { name: squash(cell), days: 0, shift: '', span: null }, take = (re) => { const m = re.exec(out.name); if (m) out.name = squash(`${out.name.slice(0, m.index)} - ${out.name.slice(m.index + m[0].length)}`); return m; };
    let m = take(IN_DAYS); if (m) out.days = days(m[0]); m = take(IN_TIME); if (m) { out.span = hours(m[0]); out.shift = shift(m[0]); }
    m = IN_HALF.exec(out.name); if (m && (m[2] || m[3] === m[3].toUpperCase())) { take(IN_HALF); out.shift = shift(m[2] || m[3]) || out.shift; }
    out.found = !!(out.days || out.shift); out.name = out.found ? squash(out.name.replace(/\(\s*\)/g, ' ').replace(/(?:\s+[-–—|/:(),]+)+(?=\s|$)/g, ' ').replace(/^[\s\-–—|/:,]+|[\s\-–—|/:,]+$/g, '')) : squash(cell); return out;
  }
  /* People whose days or shift had been taken for a part of their name: put right, and into whoever is there already under the name itself. */
  function mend(list) {
    const out = [], by = new Map(); let mended = 0;
    for (const p of [...list].sort((a, b) => unpack(a.name).found - unpack(b.name).found)) {
      const u = unpack(p.name); if (!u.found || !u.name) { out.push({ ...p }); by.set(key(p.name), out[out.length - 1]); continue; }
      let q = by.get(key(u.name)); if (!q) { q = { ...p, name: u.name }; out.push(q); by.set(key(u.name), q); }
      for (const k of ['days', 'shift']) if (!q[k]) q[k] = p[k] || u[k]; for (const k of ['alias', 'team']) if (!q[k]) q[k] = p[k]; mended++;
    }
    return { people: out, mended };
  }
  const PERSON = /\b(names?|agents?|analysts?)\b/i, TEAM = /\b(leads?|leaders?|tl|team)\b/i, ALIAS = /\b(sf|alias|nick\w*|display|system)\b/i;
  const MAIL = /\S+@\S+/g, COMMA = /^([^,]+), (?!(?:jr|sr|ii|iii|iv)\b)([^,]+)$/i;
  /* One list. Each column is known by what is in it, whatever it is called; its heading only tells the names apart. */
  function readOne(text, teams) {
    const odd = [], rows = cells(text).map((r) => r.map((s) => squash(s.replace(MAIL, '')))).filter((r) => { if (r.some(Boolean)) return true; odd.push('A row without a name: only an e-mail address'); return false; });
    // (a title and the like above the headings isn't a part of the list)
    const heading = (r) => r.some((s) => PERSON.test(s)) && !r.some((s) => days(s) || shift(s)), above = rows.slice(0, 10).findIndex((r) => r.filter(Boolean).length > 1 && heading(r)); if (above > 0 && !rows.slice(0, above).some((r) => r.some((s) => days(s) || shift(s)))) odd.push(...rows.splice(0, above).map((r) => `Not used, as it is above the headings: ${r.filter(Boolean).join(', ').slice(0, 60)}`));
    const wide = Math.max(0, ...rows.map((r) => r.length)), head = rows.length && heading(rows[0]) ? rows.shift() : null;
    const col = { name: -1, alias: -1, team: -1, days: -1, shift: -1 }, rest = [];
    for (let i = 0; i < wide; i++) {
      const l = rows.map((r) => r[i] || '').filter(Boolean), most = (f) => l.filter(f).length > l.length / 2, h = head ? head[i] || '' : '';
      if (!l.length || most((s) => /^[\d.,%:/-]+$/.test(s))) continue;
      if (col.days < 0 && most(days)) col.days = i;
      else if (col.shift < 0 && most(shift)) col.shift = i;
      else if (col.team < 0 && TEAM.test(h)) col.team = i;
      else if (col.alias < 0 && ALIAS.test(h)) col.alias = i;
      else if (col.name < 0 && PERSON.test(h)) col.name = i;
      else rest.push(i);
    }
    // Without headings: the names come first; a column where the same few come back, or the teams seen before, is the team leaders', any other is another name for them.
    if (!head) {
      if (rest.length) col.name = rest.shift();
      for (const i of rest) {
        const l = rows.map((r) => key(r[i])).filter(Boolean), few = l.filter((t) => teams.has(t)).length > l.length / 2 || (l.length > 2 && new Set(l).size <= l.length / 2);
        if (few && col.team < 0) col.team = i; else if (!few && col.alias < 0) col.alias = i;
      }
    } else if (col.name < 0) [col.name, col.alias] = [col.alias, -1];
    const at = (r, k) => (col[k] < 0 ? '' : r[col[k]] || ''), beside = new Map(rows.map((r) => [r, unpack(at(r, 'name'))])), turned = rows.filter((r) => COMMA.test(beside.get(r).name)).length > rows.length / 2, people = [];
    for (const r of rows) {
      // ("Oak, Ash": the family name first)
      const u = beside.get(r), name = turned ? u.name.replace(COMMA, '$2 $1') : u.name;
      if (!name) { odd.push(`A row without a name: ${r.filter(Boolean).join(', ').slice(0, 60)}`); continue; }
      const p = { name, alias: at(r, 'alias'), team: at(r, 'team'), days: days(at(r, 'days')) || u.days, shift: shift(at(r, 'shift')) || u.shift, span: hours(at(r, 'shift')) || u.span };
      if (key(p.alias) === key(name)) p.alias = '';
      const unclear = (k) => { const t = at(r, k); return t ? ` (${t})` : ''; };
      if (col.days >= 0 && !p.days) odd.push(`${name}: days not clear${unclear('days')}`);
      if (col.shift >= 0 && !p.shift) odd.push(`${name}: hours not clear${unclear('shift')}`);
      people.push(p);
    }
    return { people, odd, has: Object.keys(col).filter((k) => col[k] >= 0 || (k === 'days' || k === 'shift' ? people.some((p) => p[k]) : false)) };
  }
  /* All that was copied. A line of its own that says "Shift Leads" or "Agents" tells who comes under it; before any, they are what `lead` says. */
  const PART = /^\W*(?:(shift leads?|sls?)|agents?)(?:\W|\b(?:team|e-?mails?|names?|leads?|leaders?|list|shifts?|schedules?|days|hours)\b)*$/i;
  function read(text, lead = false) {
    const parts = [[lead, []]], out = { people: [], odd: [], has: [] }, seen = new Set(), teams = new Set();
    for (const t of String(text).split(/\r\n?|\n/)) { const m = t.includes('\t') ? null : PART.exec(squash(t)); if (m) parts.push([!!m[1], []]); else parts[parts.length - 1][1].push(t); }
    for (const [l, lines] of parts) {
      const got = readOne(lines.join('\n'), teams); got.people.forEach((p) => p.team && teams.add(key(p.team))); out.odd.push(...got.odd); out.has.push(...got.has.filter((k) => !out.has.includes(k)));
      for (const p of got.people) { if (seen.has(key(p.name))) { out.odd.push(`${p.name} is there twice. The first one is used.`); continue; } seen.add(key(p.name)); out.people.push({ ...p, lead: l }); }
    }
    return out;
  }
  /* Into the list: whoever is in it already gets what the copied one says (an empty cell changes nothing), the others are added, and nobody goes.
     `std`: each shift's own hours; only somebody with others keeps theirs. */
  function merge(list, got, std) {
    const out = list.map((p) => ({ ...p })), by = new Map(out.map((p) => [key(p.name), p])); let added = 0, changed = 0;
    for (const { span, ...g } of got.people) {
      let p = by.get(key(g.name)); const was = p && JSON.stringify(p); if (!p) { p = { id: 0, off: false, from: null, to: null, ...g }; out.push(p); added++; }
      for (const k of ['alias', 'team', 'days', 'shift']) if (g[k]) p[k] = g[k];
      p.lead = g.lead;
      if (span) { const h = std.find((x) => x.lead === p.lead && x.pm === (p.shift === 'PM')), own = !h || h.from !== span[0] || h.to !== span[1]; [p.from, p.to] = own ? span : [null, null]; }
      if (was && JSON.stringify(p) !== was) changed++;
    }
    return { people: out, added, changed, same: got.people.length - added - changed };
  }
  function spell(m) {
    if (!m) return 'No Days Yet'; if (m === 127) return 'Every Day';
    const on = DAYS.map((_, i) => !!(m & (1 << i))), n = on.filter(Boolean).length, s = on.findIndex((x, i) => x && !on[(i + 6) % 7]); let k = 0; while (on[(s + k) % 7]) k++;
    return k === n && n > 2 ? `${DAYS[s]} To ${DAYS[(s + n - 1) % 7]}` : DAYS.filter((_, i) => on[i]).join(', ');
  }
  const clock = (m) => `${Math.floor(m / 60) % 12 || 12}${m % 60 ? `:${String(m % 60).padStart(2, '0')}` : ''} ${m < 720 ? 'AM' : 'PM'}`;
  const brief = (m) => clock(m).replace(' ', '').toLowerCase();      // 8pm
  const startOf = (m) => { for (let i = 0; i < 7; i++) if (m & (1 << i) && !(m & (1 << ((i + 6) % 7)))) return i; return 7; };      // the first of somebody's working days
  /* Which day's shift it is at a moment, in the Philippines: after midnight the PM shift is still yesterday's. */
  function nowIs(std, when = new Date()) {
    const t = new Date(when.getTime() + 8 * 3600e3), m = t.getUTCHours() * 60 + t.getUTCMinutes(), am = std.find((h) => !h.lead && !h.pm), pm = std.find((h) => !h.lead && h.pm);
    if (m >= am.from && m < pm.from) return { day: t.getUTCDay(), shift: 'AM', date: t }; if (m >= pm.from) return { day: t.getUTCDay(), shift: 'PM', date: t };
    return { day: (t.getUTCDay() + 6) % 7, shift: 'PM', date: new Date(t.getTime() - 864e5) };
  }
  /* Who is meant by a name, of those in the list: their full name, with or without its accents; what they are also called; or a part of the full name,
     if it can be one person only ("Alex Oak Jr." is Alexander Oak Jr.). */
  function find(list, name) {
    const plain = (t) => key(t).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim(), n = plain(name), w = n.split(' '); if (!n) return null;
    const one = (f) => { const l = list.filter(f); return l.length === 1 ? l[0] : null; }, has = (p, f) => { const left = plain(p.name).split(' '); return w.length > 1 && w.every((x) => { const i = left.findIndex((y) => f(y, x)); return i >= 0 && left.splice(i, 1); }); };
    return one((p) => plain(p.name) === n) || one((p) => plain(p.alias) === n) || one((p) => has(p, (y, x) => y === x)) || one((p) => has(p, (y, x) => y === x || (x.length > 2 && y.startsWith(x))));
  }
  // The kinds of leave. With 1H or 2H after it, only that half of the shift; without, the whole day.
  const LEAVE = '(?:vl|sl|el|loa|bl|ml|pl)', LINE = new RegExp(`^(.*?)(\\s+[-–—]\\s*.*|\\s*\\(.*|\\s+\\d+\\s*(?:mins?|minutes?|hrs?|hours?|m|h)\\b.*|\\s+${LEAVE}\\s*(?:[12]\\s*h)?)?$`, 'i'), KINDS = new RegExp(`\\b(${LEAVE})\\s*(?:([12])\\s*h)?\\b`, 'gi'), HALF_DAY = new RegExp(`\\b${LEAVE}[12]h\\b`, 'i');
  /* Names typed or pasted, one on each line, with whatever is beside them ("- VL", "(17:00)"): who each is, and the line for the report, by their full name. */
  function names(list, text) {
    const out = [], seen = new Set();
    for (const t of String(text || '').split('\n').map((x) => squash(x.trim().replace(/\t+/g, ' - ')).replace(/^(?:[-–—•*★>]|\d{1,3}[.)])\s*/, '').replace(/\s+[-–—]$/, ''))) {
      if (!t || /^(?:planned|unplanned|leaves?|vr (?:poc|queue)|rdot|(?:[ap]m )?lates?(?: log ?ins?)?|ob|(?:[ap]m )?over ?breaks?|none|na|n\/a)\b[^a-z]*(?:(?:un)?planned leaves?)?[\s:()\d]*$/i.test(t)) continue;
      const m = LINE.exec(t); let p = find(list, m[1]);
      // ("Ash Oak in lieu": the name is the first words of it)
      for (let w = m[1].split(' '), n = w.length - 1; !p && n > 1; n--) { p = find(list, w.slice(0, n).join(' ')); if (p) m[2] = ` ${w.slice(n).join(' ')}${m[2] || ''}`; }
      const name = p ? p.name : m[1]; if (seen.has(key(name))) continue; seen.add(key(name)); 
      // "el2h": emergency leave, the second half of the shift. Half a day: on leave, and at work as well
      const beside = (m[2] || '').replace(/^\s+(?=[a-z])/i, ' - ').replace(KINDS, (_, k, n) => k.toUpperCase() + (n ? `${n}H` : '')); out.push({ p, name, beside, line: name + beside, half: HALF_DAY.test(beside) });
    }
    return out;
  }
  /* The report as it was changed by hand. It is read again in its parts: a heading of the report's own ("VR POC: 2"), or any other one typed the same way, and the names under it. */
  const HEADS = /^(SLs on shift|FPOC|Planned\/Unplanned Leaves|Total HC|MULTI QUEUE TASK|VR POC|LIVE CHAT RV|RDOT)\s*:\s*(.*)$/i, HEAD = /^([a-z][^:]{1,40}):(?:\s+(\d+))?$/i, SLS = 'sls on shift', AWAY = 'planned/unplanned leaves', HC = 'total hc', MULTI = 'multi queue task';
  const whose = (l) => key(squash(l).replace(/^(?:[-–—•*★>]|\d{1,3}[.)])\s*/, '').replace(/\s+[-–—(].*$/, '')), listed = (t) => squash(t).split(/\s*,\s*/).filter((x) => x && !/^n\/?a$/i.test(x));
  function parts(text) {
    const out = [{ name: '', lines: [] }];
    for (const l of text.split('\n')) { const t = squash(l), m = HEADS.exec(t) || HEAD.exec(t); if (m) out.push({ name: key(m[1]), head: l.trimEnd(), rest: (m[2] || '').trim(), lines: [] }); else out[out.length - 1].lines.push(l); }
    return out;
  }
  const whole = (l) => l.flatMap((x) => (x.head == null ? x.lines : [x.head, ...x.lines])).join('\n'), headed = (l, name) => l.find((x) => x.name === name);
  // Who is under a heading. A line after an empty one is a note, but for somebody of the team. `at`: { team: the names known, skip: those the total leaves out }
  function namesIn(x, at) {
    const out = new Set(); let gap = false;
    for (const l of x.lines) { const k = whose(l); if (!l.trim()) gap = out.size > 0; else if (k && (at.team.has(k) || (!gap && !/:(\s|$)/.test(l)))) out.add(k); }
    return out;
  }
  const atWork = (l, at) => new Set(l.flatMap((x) => (['', SLS, AWAY, HC].includes(x.name) ? [] : [...(x.name === 'fpoc' ? listed(x.rest).map(key) : []), ...namesIn(x, at)])).filter((k) => !at.skip.has(k)));
  /* The numbers go along with the names that were added or taken out, but for a number that was changed by hand itself. */
  function recount(before, after, at) {
    const a = parts(before), b = parts(after);
    for (const x of b) {
      const was = headed(a, x.name); if (!x.name || !was || was.rest !== x.rest || !/^\d+$/.test(x.rest)) continue;
      const n = +x.rest + (x.name === HC ? atWork(b, at).size - atWork(a, at).size : namesIn(x, at).size - namesIn(was, at).size); if (n !== +x.rest) x.head = x.head.replace(/\d+$/, Math.max(0, n));
    }
    return whole(b);
  }
  /* What was changed by hand stays when the report itself changes after it (a leave typed in its box): only what is different in it since (`base` to `now`) is changed in the text. */
  function carry({ base, text }, now, at) {
    if (base === now) return text;
    const [b, n, t] = [base, now, text].map(parts), here = atWork(n, at), gone = new Set([...atWork(b, at)].filter((k) => !here.has(k))), order = n.map((x) => x.name);
    for (const name of new Set([...b.map((x) => x.name), ...order])) {
      const was = headed(b, name), is = headed(n, name); let mine = headed(t, name);
      if (name === SLS || name === 'fpoc') { if (mine && was && is) { if (mine.head === was.head) mine.head = is.head; else if (name === 'fpoc') { const l = listed(mine.rest), left = l.filter((x) => !gone.has(key(x))); if (left.length < l.length) mine.head = `FPOC: ${left.join(', ') || 'NA'}`; } } continue; }
      if (!name || name === HC) continue;
      const old = new Map(was ? was.lines.filter((l) => l.trim()).map((l) => [whose(l), l]) : []), next = new Map(is ? is.lines.filter((l) => l.trim()).map((l) => [whose(l), l]) : []), fresh = [...next.keys()].filter((k) => !old.has(k));
      if (mine) {
        mine.lines = mine.lines.filter((l) => { const k = whose(l); return !k || !((old.has(k) && !next.has(k)) || (name !== AWAY && gone.has(k))); }).map((l) => { const k = whose(l); return old.get(k) === l && next.has(k) ? next.get(k) : l; });
        for (const k of fresh) { if (mine.lines.some((l) => whose(l) === k)) continue; const l = [...next.keys()]; let i = l.indexOf(k) - 1, to = -1; while (i >= 0 && to < 0) to = mine.lines.findIndex((y) => whose(y) === l[i--]); mine.lines.splice(to + 1, 0, next.get(k)); }
        if (!is && !mine.lines.some((l) => l.trim())) t.splice(t.indexOf(mine), 1);
      } else if (fresh.length) {
        const after = order.slice(order.indexOf(name) + 1), i = t.findIndex((x) => after.includes(x.name)), to = i < 0 ? t.length : i, last = t[to - 1]; mine = { name, head: is.head.replace(/\d+$/, fresh.length), rest: String(fresh.length), lines: [...fresh.map((k) => next.get(k)), ''] };
        if ((last.lines.length ? last.lines[last.lines.length - 1] : last.head || '').trim()) last.lines.push(''); t.splice(to, 0, mine);
      }
    }
    return recount(text, whole(t).trimEnd(), at);
  }
  /* The same for a text of any kind, line by line (the endorsement). A line that was changed by hand and has become another one in the text as well stays as it was typed; `left`: the newer
     lines that aren't in it because of that. */
  const COUNTED = /\b(?:no|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|[a-z]+teen|(?:twen|thir|for|fif|six|seven|eigh|nine)ty(?:-[a-z]+)?)\b/i;
  function weave({ base, text }, now) {
    if (base === now) return { text, left: [] };
    const b = base.split('\n'), kept = (to) => {      // each line of `base`: where it is in `to`, or -1
      const n = b.length, m = to.length, len = Array.from({ length: n + 1 }, () => new Uint16Array(m + 1)), out = new Array(n).fill(-1);
      for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) len[i][j] = b[i] === to[j] ? len[i + 1][j + 1] + 1 : Math.max(len[i + 1][j], len[i][j + 1]);
      for (let i = 0, j = 0; i < n && j < m;) { if (b[i] === to[j]) out[i++] = j++; else if (len[i + 1][j] >= len[i][j + 1]) i++; else j++; }
      return out;
    };
    const mine = text.split('\n'), next = now.split('\n'), [a, c] = [mine, next].map(kept), out = [], left = []; let i = 0, x = 0, y = 0;
    while (i <= b.length) {
      let e = i; while (e < b.length && (a[e] < 0 || c[e] < 0)) e++;      // up to the next line that is in all three
      const [ta, tc] = e < b.length ? [a[e], c[e]] : [mine.length, next.length], old = b.slice(i, e), l = mine.slice(x, ta), n = next.slice(y, tc), same = (p, q) => p.length === q.length && p.every((z, k) => z === q[k]);
      // "• Late logins: 1" and "• Late logins: 2" are one line, and so are "• No over break" and "• One (1) over break": by what isn't the number, each is looked at by itself
      if (!same(l, old) && !same(n, old)) for (const [k, o] of old.entries()) {
        const label = (z) => (/^([^:]{2,40}):/.exec(z) || [])[1] || (COUNTED.test(z) ? z.replace(/\([^)]*\)/g, '').replace(COUNTED, '#').replace(/\s+/g, ' ').trim() : ''), at = label(o) && [old, l, n].map((t) => t.flatMap((z, q) => (label(z) === label(o) ? [q] : []))); if (!at || at[0].length !== 1 || at[2].length !== 1 || at[1].length > 1) continue;
        // a sentence with more said in it by hand is still that one: it begins the same
        const like = (z) => { const m = label(z) || '', w = label(o); let k = 0; while (k < w.length && m[k] === w[k]) k++; return COUNTED.test(o) && !old.includes(z) && k >= w.length / 2; };
        const p = at[1].length ? at[1][0] : l.findIndex(like), q = at[2][0]; if (p < 0) { n[q] = o; continue; }      // (taken out by hand: it stays out)
        if (l[p] === o) old[k] = l[p] = n[q]; else { if (n[q] !== o && n[q] !== l[p]) left.push(n[q]); old[k] = n[q] = l[p]; }
      }
      if (same(l, old)) out.push(...n); else if (same(n, old) || same(n, l)) out.push(...l);
      else {
        // changed in both: what is gone from the newer one goes; what is new in it comes in after the line it follows, but where that line was changed by hand too
        const was = new Set(old), have = new Set(l), res = l.filter((z) => !was.has(z) || n.includes(z) || !z.trim()), hand = old.some((z) => z.trim() && !have.has(z) && !n.includes(z)), add = n.filter((z) => z.trim() && !was.has(z) && !have.has(z));
        if (hand) left.push(...add); else add.forEach((z) => { let at = -1; for (let k = n.indexOf(z) - 1; k >= 0 && at < 0; k--) if (n[k].trim()) at = res.indexOf(n[k]); res.splice(at + 1, 0, z); });
        out.push(...res);
      }
      if (e < b.length) out.push(b[e]); i = e + 1; x = ta + 1; y = tc + 1;
    }
    return { text: out.join('\n'), left };
  }
  // The report from the tasks on.
  const tasksOf = (t) => { const i = t.search(/^[ \t]*multi queue task\b/im), hc = /^[ \t]*total hc\b.*\n+/im.exec(t); return i >= 0 ? t.slice(i) : hc ? t.slice(hc.index + hc[0].length) : t; };
  /* "Full Name - 2 mins (Team Red)": somebody's line with their team at the end, from the team list, or as it was typed. */
  const WITH_TEAM = /\s*\(\s*team\b[^)]*\)/i, SUDDEN = /\b[se]l(?:[12]h)?\b/i;      // (the leaves nobody planned: SL and EL)
  function withTeam(y) {
    const own = WITH_TEAM.exec(y.beside), t = own ? squash(own[0]) : y.p && y.p.team && !y.p.lead ? `(${/^team\b/i.test(y.p.team) ? '' : 'Team '}${y.p.team})` : '', rest = y.beside.replace(WITH_TEAM, '').trimEnd().replace(/^\s*(?=\d)/, ' - ');
    return `${y.name}${rest}${t && ` ${t}`}`;
  }
  const RULE = '-----------------------------------';
  /* What was typed under a heading the report has itself: without that heading. */
  const under = (t, ...heads) => { const l = String(t || '').replace(/[ \t]+$/gm, '').split('\n'); while (l.length && (!l[0].trim() || heads.some((h) => h.test(l[0].trim())))) l.shift(); return l.join('\n').trimEnd(); };
  /* The counts of the queues, as they are copied ("On hold: 2Pending - 0Escalated - 1"), in lines that can be read. */
  function tidy(t) {
    const STATE = /(on hold|pending|escalated|open|new)\s*[-:]?\s*(\d+)/gi;
    return under(t, /^queues? backlog summary:?$/i).split('\n').filter((l) => l.trim()).map((l) => {
      const x = l.trim().replace(/^-\s+/, ''), of = [...x.matchAll(STATE)]; if (of.length && !x.replace(STATE, '').replace(/[\s|,-]/g, '')) return `   ${of.map((m) => `${m[1][0].toUpperCase()}${m[1].slice(1).toLowerCase()}: ${m[2]}`).join(' | ')}`;
      return squash(x).replace(/^\|\s*([^:]+?)\s*:\s*/, '• $1: ');
    }).join('\n').replace(/\n(?=[^•\s])/g, '\n\n');
  }
  /* The attendance in a few sentences. The wording is the trainer's own (`starts.narrative`); in it these are filled in, with "No" for nothing: [Live Chat] [Leaves] [Kinds] [Lates] [OB] [Lost] [PM]. */
  const TOLD = 'Team Attendance\n• [Live Chat] agent(s) on Live Chat\n• [Leaves] agent(s) on leave ([Kinds])\n• [Lates] late login(s) in the [PM] shift.\n• [OB] overbreak(s) in the [PM] shift.\n• Lost: [Lost] mins';
  const ONES = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'], TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
  const inWords = (n) => (n < 20 ? ONES[n] : n < 100 ? TENS[Math.floor(n / 10)] + (n % 10 ? `-${ONES[n % 10]}` : '') : ''), told = (n) => (!n ? 'no' : n < 100 ? `${inWords(n)} (${n})` : String(n));
  function narrate(wording, v) {
    const put = { 'live chat': told(v.chat), leaves: told(v.leaves), kinds: v.kinds, lates: told(v.lates), ob: told(v.ob), lost: String(v.lost), pm: v.pm };
    return (wording.trim() ? wording : TOLD).split('\n').map((l) => l.replace(v.kinds ? /$^/ : /\s*\(\s*\[kinds\]\s*\)/gi, '').replace(/\[(live chat|leaves|kinds|lates|ob|lost|pm)\]/gi, (_, k, i) => { const t = put[k.toLowerCase()]; return /[a-z0-9]/i.test(l.slice(0, i)) ? t : t.charAt(0).toUpperCase() + t.slice(1); }).trimEnd()).join('\n');
  }
  /* How many minutes late: as it is written ("15 mins"), or from when they came ("8:15 PM") and when they should have. */
  function lateBy(y, begins) {
    const t = y.beside.replace(/\([^)]*\)/g, ' '), h = /(\d+)\s*(?:hours?|hrs?|h)\b/i.exec(t), m = /(\d+)\s*(?:minutes?|mins?|m)\b/i.exec(t), at = /\b(\d{1,2})(?::(\d\d))?\s*([ap])\.?m\b/i.exec(t) || /\b(\d{1,2}):(\d\d)\b/.exec(t);
    if (h || m) return (h ? +h[1] * 60 : 0) + (m ? +m[1] : 0);
    if (at) { const c = (+at[1] % 12) * 60 + +(at[2] || 0), d = at[3] ? (c + (/p/i.test(at[3]) ? 720 : 0) - begins + 1440) % 1440 : (c - begins + 1440) % 720; return d < 360 ? d : 0; }
    const n = /\b(\d{1,3})\b/.exec(t); return n ? +n[1] : 0;
  }
  // A text whose lines come from a wording: each line that has changed since goes in, but where it was changed by hand.
  function renew({ base, text }, now) {
    const b = base.split('\n'), n = now.split('\n'); if (b.length !== n.length) return weave({ base, text }, now);
    const out = text.split('\n'), left = []; b.forEach((o, i) => { if (o === n[i]) return; const at = out.indexOf(o); if (at >= 0) out[at] = n[i]; else if (!out.includes(n[i])) left.push(n[i]); }); return { text: out.join('\n'), left };
  }
  /* The endorsement: how many there were, the attendance in its sentences (the EOS Attendance Narrative, as it is in its own box), who was away, late or too long on a break, and what was typed in; then the tasks and the queues. `x`: the report. */
  function endorse(d, v, typed, x) {
    const list = (n, l) => [n, ...(l.length ? l : ['None']).map((t) => `• ${t}`)], all = d.people.filter((p) => !p.off), lates = names(all, typed.lates), ob = names(all, typed.ob);
    const mins = (y) => { const t = y.beside.replace(/\([^)]*\)/g, ' '), h = /(\d+)\s*h/i.exec(t), m = /(\d+)\s*m/i.exec(t) || (!h && /(\d+)/.exec(t)); return (h ? +h[1] * 60 : 0) + (m ? +m[1] : 0); }, lost = ob.reduce((a, y) => a + mins(y), 0);
    const kinds = new Map(); x.leaves.forEach((y) => { const m = new RegExp(`\\b${LEAVE}(?:[12]h)?\\b`, 'i').exec(y.beside), k = m ? m[0] : 'Other'; kinds.set(k, (kinds.get(k) || 0) + 1); });
    const huddle = under(typed.huddle, /^updates (?:and|&) activities:?$/i, /^huddle:?$/i), fyi = under(typed.fyi, /^\W*fyis?( on sls?( end)?)?:?\W*$/i), backlog = tidy(typed.backlog), piece = (n, t) => (t.trim() ? [RULE, n, '', t] : []);
    const tasks = [`Multi Queue: ${x.n.multi}`, x.n.vr && `VR POC: ${x.n.vr}`, `Live Chat: ${x.n.chat}`, x.n.rdot && `RDOT: ${x.n.rdot}`].filter(Boolean).join(' | ');
    const pm = v.shift === 'PM', of = d.hours.find((h) => !h.lead && h.pm === pm), late = lates.reduce((a, y) => a + lateBy(y, y.p && y.p.from != null ? y.p.from : of ? of.from : pm ? 1200 : 480), 0);
    const tale = narrate((d.starts && d.starts.narrative) || '', { chat: x.n.chat, leaves: x.leaves.length, kinds: [...kinds].map(([k, n]) => `${n} ${k}`).join(', '), lates: lates.length, ob: ob.length, lost: lost + late, pm: v.shift }), narr = { auto: tale, ...(typed.narr ? renew(typed.narr, tale) : { text: tale, left: [] }) };
    const auto = ['ENDORSEMENT REPORT', x.title, '', `SLs on shift: ${x.leads.join(', ') || 'NA'}`, `FPOC: ${x.fpoc.join(', ') || 'NA'}`, `Total headcount: ${x.total}`, tasks, RULE, ...narr.text.split('\n'),
      RULE, 'ATTENDANCE', '', ...list('Planned/Unplanned Leaves', x.leaves.map((y) => y.line)), '', ...list('Late Logins', lates.map(withTeam)), '', ...list('Overbreaks', ob.map(withTeam)), ...piece('HUDDLE UPDATES & ACTIVITIES', huddle), ...piece('FYIs ON SLs END', fyi), ...piece('OTHER ISSUES/NOTABLES', under(typed.notable, /^other issues\W*notables?:?$/i)), ...piece('TASK ALLOCATION', tasksOf(x.text)), ...piece('QUEUES BACKLOG SUMMARY', backlog)].join('\n'), w = typed.ends ? weave(typed.ends, auto) : { text: auto, left: [] };
    return { ...w, auto, narr, late, count: { lates: lates.length, ob: ob.length }, lost, odd: { lates: lates.filter((y) => !y.p).map((y) => y.name), ob: ob.filter((y) => !y.p).map((y) => y.name) } };
  }
  /* Which shift somebody's report is for, at a moment: their own (AM or PM), and for the PM shift until noon the one that began yesterday. */
  function shiftFor(half, when = new Date()) {
    const t = new Date(when.getTime() + 8 * 3600e3); if (half === 'PM' && t.getUTCHours() < 12) t.setUTCDate(t.getUTCDate() - 1);
    return { date: t.toISOString().slice(0, 10), shift: half };
  }
  /* The report: who has a shift that day, agents by what they do, and what was typed in by hand. Those on leave are out of the rest, but for half a day; the VR POCs are out of the
     queues; those on rest day overtime are added. What is left blank isn't in it. The PM shift is the GY shift in it. `odd`: what to look at again. */
  function report(d, { date, shift: half }, typed = {}) {
    const day = new Date(`${date}T00:00:00Z`), team = d.people.filter((p) => !p.off), due = team.filter((p) => p.shift === half && p.days & (1 << day.getUTCDay())), [leaves, vr, rdot] = ['leaves', 'vr', 'rdot'].map((k) => names(team, typed[k]).map((x) => (k === 'leaves' && SUDDEN.test(x.beside) ? { ...x, line: withTeam(x) } : x)));
    const away = new Set(leaves.filter((x) => !x.half).map((x) => x.p)), on = due.filter((p) => !away.has(p)), agents = on.filter((p) => !p.lead).sort((a, b) => a.name.localeCompare(b.name)), poc = new Set(vr.map((x) => x.p)), by = (t) => agents.filter((p) => (p.task || '') === t).map((p) => p.name);
    const bosses = on.filter((p) => p.lead).sort((a, b) => (b.id === d.me) - (a.id === d.me) || a.name.localeCompare(b.name)), leads = bosses.map((p) => p.name.split(' ')[0]), fpoc = by('fpoc'), multi = agents.filter((p) => !p.task && !poc.has(p)).map((p) => p.name), chat = by('chat'), more = rdot.filter((x) => !x.p || !on.includes(x.p));
    const some = (name, l) => (l.length ? ['', `${name}: ${l.length}`, ...l.map((x) => x.line || x)] : []), total = agents.length + more.filter((x) => !x.p || !x.p.lead).length;
    const title = `${day.toLocaleDateString('en-US', { timeZone: 'UTC', weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })} | ${half === 'PM' ? 'GY' : 'AM'} Shift`, text = [title, '', `SLs on shift: ${leads.join(' ') || 'NA'}`, '', `FPOC: ${fpoc.join(', ') || 'NA'}`, ...some('Planned/Unplanned Leaves', leaves), '', `Total HC: ${total}`, '', `MULTI QUEUE TASK: ${multi.length}`, ...multi, ...some('VR POC', vr), '', `LIVE CHAT RV: ${chat.length}`, ...chat, ...some('RDOT', rdot)].join('\n');
    const tell = (l, f, why) => { const x = l.filter(f).map((y) => y.name); return x.length ? [`${why}: ${x.join(', ')}`] : []; }, strange = (l) => tell(l, (x) => !x.p, 'Not on your team list'), extra = new Set(more.map((x) => x.p));
    const odd = { leaves: [...strange(leaves), ...tell(leaves, (x) => x.p && !due.includes(x.p), 'No shift that day anyway')], vr: [...strange(vr), ...tell(vr, (x) => x.p && away.has(x.p), 'On leave'), ...tell(vr, (x) => x.p && !away.has(x.p) && !on.includes(x.p) && !extra.has(x.p), 'No shift that day, so not in the total')], rdot: [...strange(rdot), ...tell(rdot, (x) => x.p && on.includes(x.p), 'Has a shift already, so not counted twice')] };
    const made = { text, auto: text, title, total, leads, fpoc, leaves, n: { multi: multi.length, vr: vr.length, chat: chat.length, rdot: rdot.length }, multi, chat, count: { leaves: leaves.length, vr: vr.length, rdot: rdot.length }, odd };
    const at = { team: new Set(d.people.flatMap((p) => [key(p.name), key(p.alias)]).filter(Boolean)), skip: new Set([...vr.filter((x) => x.p && !away.has(x.p) && !on.includes(x.p) && !extra.has(x.p)), ...more.filter((x) => x.p && x.p.lead)].map((x) => key(x.name))) };
    let sls = [...bosses.filter((p) => p.id !== d.me), ...bosses.filter((p) => p.id === d.me)], pocs = agents.filter((p) => p.task === 'fpoc');
    // changed by hand: everything that is made from the report is made from that
    if (typed.edit) {
      const t = carry(typed.edit, text, at), l = parts(t), own = parts(text), of = (name) => headed(l, name), rest = (name) => { const x = of(name); return x ? x.rest : ''; }, n = (name) => { const x = of(name); return x ? (/^\d+/.test(x.rest) ? parseInt(x.rest, 10) : namesIn(x, at).size) : 0; }, same = (name) => rest(name) === headed(own, name).rest;
      Object.assign(made, { text: t, title: (l[0].lines.find((x) => x.trim()) || title).trim(), total: of(HC) ? n(HC) : total, leaves: of(AWAY) ? names(team, of(AWAY).lines.join('\n')) : [], n: { multi: n(MULTI), vr: n('vr poc'), chat: n('live chat rv'), rdot: n('rdot') } });
      if (!same(SLS)) { made.leads = rest(SLS).split(/[\s,&]+/).filter((x) => x && !/^(n\/?a|and)$/i.test(x)); sls = made.leads.map((x) => bosses.find((p) => key(p.name.split(' ')[0]) === key(x)) || team.find((p) => p.lead && key(p.name.split(' ')[0]) === key(x)) || { name: x, tag: x }).sort((a, b) => (a.id === d.me) - (b.id === d.me)); }
      if (!same('fpoc')) { made.fpoc = listed(rest('fpoc')); pocs = names(team, made.fpoc.join('\n')).map((x) => x.p || { name: x.name }); }
    }
    /* A message with the report under it. In what is on top, these are filled in: [evening] [GY] [PM] (or morning, AM, AM), [SLs], [POC]. */
    const call = (p) => `@${p.tag || (p.lead ? p.name.split(' ')[0] : p.name)}`, pm = half === 'PM';
    const blanks = { evening: pm ? 'evening' : 'morning', gy: pm ? 'GY' : 'AM', pm: half, sls: sls.map(call).join(' ') || 'NA', poc: pocs.length ? `w/ POC${pocs.length > 1 ? 's' : ''} ${pocs.map(call).join(' ')}` : '' };
    made.message = (m) => [m.top.replace(/\[(evening|gy|pm|sls|poc)\]/gi, (_, k) => blanks[k.toLowerCase()]).replace(/[ \t]+$/gm, '').trimEnd(), '', m.tasks ? tasksOf(made.text) : made.text].join('\n').trimStart(); made.settle = (before, after) => recount(before, after, at);
    return made;
  }
  /* The lists for a Google Sheet (static/shift-sheet.txt reads them there): rows for each of its tabs. The e-mail addresses come from the list as it was first pasted. */
  function forSheet(d) {
    const mails = new Map(), span = (p) => (p.from != null ? p : d.hours.find((h) => h.lead === p.lead && h.pm === (p.shift === 'PM')));
    for (const l of String(d.notes || '').split('\n')) {
      const m = /[^\s,;<>|]+@[^\s,;<>|]+\.[a-z]{2,}/i.exec(l); if (!m) continue;
      for (const c of l.split('\t').map((x) => squash(x.replace(m[0], ''))).filter(Boolean)) { const two = c.split(/\s*,\s*/), p = find(d.people, two.length === 2 ? `${two[1]} ${two[0]}` : c); if (p) { if (!mails.has(p.id)) mails.set(p.id, m[0]); break; } }
    }
    const when = (p) => { const h = p.shift && span(p); return [p.days ? spell(p.days).replace(' To ', ' - ') : '', p.shift, h ? `${brief(h.from)} - ${brief(h.to)}` : '']; }, end = (p) => [p.tag || '', p.off ? 'Inactive' : 'Active'], me = d.people.find((p) => p.id === d.me);
    const starts = d.starts || {}, set = [['My Name', me ? me.name : ''], ...(d.messages || []).flatMap((m, i) => [[`Message ${i + 1} Name`, m.name], [`Message ${i + 1} Text`, m.top], [`Message ${i + 1} Report Under It`, m.tasks ? 'From Multi Queue' : 'Whole']]),
      ['Huddle Default', starts.huddle], ['Other Issues Default', starts.notable], ['Queues Backlog Default', starts.backlog], ['EOS Narrative Wording', starts.narrative]].map(([k, v]) => [k, v || '']);
    return { kind: 'shift-desk', v: 1, settings: set, original: String(d.notes || '').trim() ? d.notes.trimEnd().split('\n').map((l) => l.split('\t')) : [],
      agents: d.people.filter((p) => !p.lead).map((p) => [p.name, p.alias || p.name, mails.get(p.id) || '', ...when(p), p.team, { chat: 'Live Chat', fpoc: 'FPOC' }[p.task] || 'Multi Queue', ...end(p)]),
      leads: d.people.filter((p) => p.lead).map((p) => [p.name, mails.get(p.id) || '', ...when(p), p.team, ...end(p)]) };
  }
  /* A new schedule for the Sheet: only what the pasted list says of each, so that nothing else of theirs is changed there. `got`: what `read` made of it. */
  function forNew(got, text, std) {
    const people = got.people.map((p, i) => ({ id: i + 1, off: false, tag: '', task: '', ...p, from: p.span ? p.span[0] : null, to: p.span ? p.span[1] : null })), f = forSheet({ people, hours: std, notes: text }), mail = new Map([...f.agents.map((r) => [r[0], r[2]]), ...f.leads.map((r) => [r[0], r[1]])]);
    return { kind: 'shift-desk-new', v: 1, people: people.map((p) => Object.fromEntries([['Full Name', p.name], ['Role', p.lead ? 'Shift Lead' : 'Agent'], ['SF Name', p.lead ? '' : p.alias], ['Email', mail.get(p.name)], ['Shift', p.days ? spell(p.days).replace(' To ', ' - ') : ''], ['AM/PM', p.shift], ['Schedule', p.span ? `${brief(p.from)} - ${brief(p.to)}` : ''], ['Team', p.team]].filter((x) => x[1]))) };
  }
  /* The code for the Sheet in one piece: what runs there, with this page and its looks put in at the mark. */
  const forScript = (gs, js, css, words = '') => gs.replace("const WORDING = '';", () => `const WORDING = ${JSON.stringify(words)};`).replace('/*:DESK:*/\n', () => `/* ---- The desk itself: the same page as on the website. */\nfunction deskPage() {\n${js.trim()}\n}\n\nconst DESK_STYLE = \`\n${css.trim()}\n\`;\n\n`);
  window.shiftDesk = { forSheet, forNew, forScript, report, endorse, withTeam, weave, renew, narrate, lateBy, tidy, shiftFor, names, find, read, merge, mend, unpack, days, hours, shift, spell, nowIs };      // (for the checks: tests/browser/shift-desk.mjs)

  // ---------------------------------------------------------------- the page
  const root = $('shiftDesk'); if (!root) return;
  const body = $('sdBody'), state = $('sdState'), undo = $('sdUndo'), DATA = '/me/shift-desk/data';
  let rev = 0, desk = null, tab = 'task', view = 'alloc', job = null, typed = null, busy = false, look = null, panel = null, side = false, left = 0;
  // the agents' table (false), of them those on Live Chat, and the shift leads' (true): each with its own search, filters and order
  const SHEET = !!window.shiftStore;      // in a Google Sheet the repository is no tab: the dashboard's numbers open it, to look at only, for the lists are its Sources tab
  const SIDES = [[false, 'Agents', (p) => !p.lead], ['chat', 'Live Chat', (p) => !p.lead && p.task === 'chat'], [true, 'Shift Leads', (p) => p.lead]], TASKS = [['', 'Multi Queue'], ['chat', 'Live Chat'], ['fpoc', 'FPOC']];
  const VIEW = new Map(SIDES.map((x) => x[0]).map((k) => [k, { find: '', only: {}, sort: { by: 'name', way: 1 } }]));
  const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
  const btn = (text, cls, go) => { const b = el('button', `btn ${cls}`.trim(), text); b.type = 'button'; b.onclick = go; return b; };
  const toast = (t, bad) => { if (window.bbvToast) window.bbvToast(t, bad); };
  const say = (t, bad) => { state.textContent = t; state.classList.toggle('bad', !!bad); };
  async function ask(url, what) {
    if (window.shiftStore) return window.shiftStore(url, what);      // (in a Google Sheet: static/shift-sheet.txt)
    const r = await fetch(url, { credentials: 'same-origin', ...(what ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(what) } : {}) });
    if (r.status === 404) throw new Error('You’re signed out. Log in again, then come back.');
    const j = await r.json(); if (!r.ok) throw new Error(j.error || 'That didn’t work. Please try again.'); return j;
  }
  // One thing at a time. False: it didn't work, and the lists are as they were.
  async function send(url, what, doing, done, not) {
    if (busy) return false; busy = true; say(doing);
    try { const j = await ask(url, what); ({ rev, desk } = j); undo.hidden = !j.undo; say(done); return true; } catch (e) { say(not, true); toast(e.message, true); return false; } finally { busy = false; }
  }
  // (what was typed while it was being saved is saved next: not "Saved" yet)
  const keep = async (change) => { const ok = await send(DATA, { rev, desk: { ...desk, ...change } }, 'Saving…', 'Saved', 'Not Saved'); if (ok && unkept()) say('Typing…'); return ok; };
  undo.onclick = async () => { if (await send('/me/shift-desk/undo', { rev }, 'Going back…', 'Last Change Undone', 'Not Undone')) { typed = null; draw(); } };

  const text = (v, ph = '') => { const i = el('input'); i.type = 'text'; i.value = v || ''; i.placeholder = ph; i.maxLength = 80; i.autocomplete = 'off'; return i; };
  const field = (name, node) => { const l = el('label', 'sd-f'); l.append(el('span', '', name), node); return l; };
  const group = (name, node) => { const g = el('div', 'sd-f'); node.setAttribute('role', 'group'); node.setAttribute('aria-label', name); g.append(el('span', '', name), node); return g; };
  function picks(l, is, set) {
    const g = el('div', 'sd-pick'), all = l.map(([v, t]) => { const b = el('button', 'chip', t); b.type = 'button'; b.onclick = () => { set(v); show(); }; g.append(b); return [b, v]; });
    const show = () => all.forEach(([b, v]) => b.setAttribute('aria-pressed', String(is(v)))); show(); return g;
  }
  const week = (is, set) => { const g = picks(DAYS.map((d, i) => [i, d]), is, set); g.classList.add('sd-week'); return g; };
  function sheet(title) {
    const back = document.activeElement, s = el('div', 'sd sd-sheet'), n = el('div', 'sd-in'), h = el('div', 'sd-h'), t = el('h2', 'h2', title), html = document.documentElement;
    const close = () => { s.remove(); html.classList.remove('sheet-open'); document.removeEventListener('keydown', esc); if (back && back.isConnected) back.focus(); };
    const esc = (e) => { if (e.key === 'Escape' && !document.querySelector('.bbv-ask')) close(); };
    t.id = 'sdTitle'; n.setAttribute('role', 'dialog'); n.setAttribute('aria-modal', 'true'); n.setAttribute('aria-labelledby', t.id);
    h.append(t, btn('Close', 'ghost sm', close)); n.append(h); s.append(n); document.addEventListener('keydown', esc); html.classList.add('sheet-open'); document.body.append(s); return { n, close };
  }
  const stamp = (m) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`, unstamp = (t) => { const m = /^(\d\d):(\d\d)/.exec(t); return m ? +m[1] * 60 + +m[2] : null; };
  const sure = (q, yes) => (window.bbvConfirm ? window.bbvConfirm(q, { yes, no: 'Keep', danger: true }) : Promise.resolve(confirm(q)));

  function person(p) {
    const it = { id: 0, name: '', alias: '', lead: side === true, task: side === 'chat' ? 'chat' : '', days: 0, shift: '', team: '', off: false, from: null, to: null, ...p }, { n, close } = sheet(p ? 'Change Person' : 'Add A Person');
    const name = text(it.name, 'Full Name'), alias = text(it.alias, 'Only If Different'), tag = text(it.tag, 'Without The @'), team = text(it.team), teams = el('datalist'), acts = el('div', 'sd-acts'), own = el('div', 'sd-two'), [from, to] = [['from', 'Start'], ['to', 'End']].map(([k, n]) => { const i = el('input'); i.type = 'time'; i.value = it[k] == null ? '' : stamp(it[k]); i.setAttribute('aria-label', `Own Hours ${n}`); own.append(i); return i; }); teams.id = 'sdTeams'; team.setAttribute('list', teams.id);
    new Set(desk.people.map((x) => x.team).filter(Boolean)).forEach((x) => { const o = el('option'); o.value = x; teams.append(o); });
    n.append(field('Name', name), field('SF Name', alias), field('Slack Name', tag),
      group('Role', picks([[false, 'Agent'], [true, 'Shift Lead']], (v) => it.lead === v, (v) => { it.lead = v; })),
      group('Working Days', week((i) => !!(it.days & (1 << i)), (i) => { it.days ^= 1 << i; })),
      group('Shift', picks([['AM', 'AM'], ['PM', 'PM']], (v) => it.shift === v, (v) => { it.shift = v; })), group('Task, Always When They Have A Shift', picks(TASKS, (v) => (it.task || '') === v, (v) => { it.task = v; })), group('Own Hours, Only If Different', own), field('Team Leader', team), teams,
      group('Status', picks([[false, 'Active'], [true, 'Inactive']], (v) => it.off === v, (v) => { it.off = v; })));
    const go = btn('Save', '', async () => {
      Object.assign(it, { name: squash(name.value), alias: squash(alias.value), tag: squash(tag.value), team: squash(team.value) });
      if (!it.name) { name.focus(); toast('Type a name first.', true); return; }
      [it.from, it.to] = [unstamp(from.value), unstamp(to.value)]; if ((it.from == null) !== (it.to == null)) { toast('Own hours need a start and an end.', true); return; }
      go.disabled = true; if (await keep({ people: p ? desk.people.map((x) => (x.id === p.id ? it : x)) : [...desk.people, it] })) { close(); draw(); } else go.disabled = false;
    });
    if (p) acts.append(btn('Remove', 'bad', async () => { if (await sure(`Remove ${p.name} from the list?`, 'Remove') && await keep({ people: desk.people.filter((x) => x.id !== p.id) })) { close(); draw(); } }));
    acts.append(go); n.append(acts); if (!p) name.focus();
  }

  /* A box to paste anything in, with a name and what it is for. It is kept as it was pasted, and changes nothing else; only when it is a whole list of people
     with their days, a second button offers to bring the team list up to date with it. */
  function paste(b) {
    const { n, close } = sheet(b ? 'Change Paste Box' : 'Paste Box'), name = text(b && b.name, 'Example: FPOC List'), about = el('textarea', 'sd-about'), box = el('textarea', 'sd-paste'), seen = el('div', 'sd-seen'), acts = el('div', 'sd-acts'); let rest = false;
    about.value = b ? b.about : ''; about.maxLength = 4000; about.placeholder = 'What it is, or what to do with it'; box.value = b ? b.text : ''; box.maxLength = 40000; box.placeholder = 'Paste Here'; box.spellcheck = false; seen.setAttribute('aria-live', 'polite');
    const go = btn('Save', '', async () => {
      if (!box.value.trim() && !about.value.trim()) { box.focus(); toast('Paste or type something first.', true); return; }
      const it = { id: b ? b.id : 0, name: squash(name.value) || 'No Name', about: about.value, text: box.value }; go.disabled = true;
      if (await keep({ boxes: b ? desk.boxes.map((x) => (x.id === b.id ? it : x)) : [...desk.boxes, it] })) { close(); draw(); toast('Saved, as you pasted it.'); } else go.disabled = false;
    });
    const list = () => { const got = read(box.value, side === true); return got.people.filter((p) => p.days && p.shift).length >= 3 ? got : null; };
    const up = btn('Update My Team List', 'ghost', async () => {
      const got = list(), m = merge(desk.people, got, desk.hours), l = new Set(rest ? away(got).map((p) => p.id) : []); up.disabled = true; m.people.forEach((p) => { if (l.has(p.id)) p.off = true; });
      if (await keep({ people: m.people })) { close(); draw(); toast(`${m.added} added, ${m.changed} changed${l.size ? `, ${l.size} marked as inactive` : ''}.`); } else up.disabled = false;
    });
    // A whole new list, and some of those here already aren't in it: perhaps they left.
    const away = (got) => { const names = new Set(got.people.map((p) => key(p.name))), roles = new Set(got.people.map((p) => p.lead)), l = desk.people.filter((p) => !p.off && roles.has(p.lead)), gone = l.filter((p) => !names.has(key(p.name))); return gone.length && gone.length < l.length / 2 ? gone : []; };
    const show = () => {
      const got = list(); seen.replaceChildren(); up.hidden = !got; if (!got) return; const m = merge(desk.people, got, desk.hours), gone = away(got);
      seen.append(el('p', 'good', `This Is A List Of People. ${got.people.length} Found: ${m.added} New, ${m.changed} Changed, ${m.same} The Same`));
      if (got.odd.length) { const u = el('ul'); got.odd.forEach((t) => u.append(el('li', '', t))); seen.append(el('p', '', 'Please check:'), u); }
      if (gone.length) seen.append(el('p', '', `On your list, but not in this one: ${gone.slice(0, 12).map((p) => p.name).join(', ')}${gone.length > 12 ? ` and ${gone.length - 12} more` : ''}.`), picks([[false, 'Keep Them'], [true, 'Mark As Inactive']], (v) => rest === v, (v) => { rest = v; up.disabled = !(m.added + m.changed || rest); }));
      up.disabled = !(m.added + m.changed || (rest && gone.length));
    };
    box.oninput = show; acts.append(up, go); n.append(field('Name', name), field('Description Or Instructions', about), field('Paste Here', box), seen, acts); show();
    // those that were saved before
    if (!b && desk.boxes.length) {
      const ul = el('ul', 'sd-list'); n.append(el('h2', 'h2', 'Saved Before'), ul);
      desk.boxes.forEach((x) => { const li = el('li', 'sd-line'); li.append(el('span', '', x.name), btn('Open', 'ghost sm', () => { close(); paste(x); }), btn('Remove', 'ghost sm', async () => { if (await sure(`Remove ${x.name}?`, 'Remove') && await keep({ boxes: desk.boxes.filter((y) => y.id !== x.id) })) li.remove(); })); ul.append(li); });
    } (b ? box : name).focus();
  }

  /* A new schedule, as messy as it was copied: read here, in the browser, shown as it was understood, and given back for the Sheet. None of it is kept here or sent anywhere. */
  function schedule() {
    const { n } = sheet('New Schedule For My Sheet'), box = el('textarea', 'sd-paste'), seen = el('div', 'sd-seen'), next = el('p', '', 'Then, in your Google Sheet: Shift Desk menu, Bring In My Lists, paste, and click Bring In. It shows what will change before anything does.'); let lead = false, got = null;
    const take = btn('Copy For My Sheet', '', async () => { try { await navigator.clipboard.writeText(JSON.stringify(forNew(got, box.value, desk.hours))); toast('Copied. Paste it in your Sheet, in Bring In My Lists.'); } catch (_) { toast('That didn’t copy. Please try again.', true); } });
    const show = () => {
      got = read(box.value, lead); const l = got.people, ok = l.filter((p) => p.days && p.shift).length; seen.replaceChildren(); take.hidden = next.hidden = !ok; if (!box.value.trim()) return;
      if (!ok) { seen.append(el('p', 'good', 'No list of people with days and hours was found in this. Copy the whole table, with its headings, and paste it again.')); return; }
      seen.append(el('p', 'good', `${many(l.length, 'Person', 'People')} Found, ${ok === l.length ? 'All' : ok} With Days And Hours`)); if (got.odd.length) { const u = el('ul'); got.odd.forEach((t) => u.append(el('li', '', t))); seen.append(el('p', '', 'Please check:'), u); }
      const t = el('table', 'sd-days sd-read'), hd = el('thead'), hr = el('tr'), tb = el('tbody'); ['Name', 'Shift', 'AM/PM', 'Schedule', 'Team'].forEach((x) => { const h = el('th', '', x); h.scope = 'col'; hr.append(h); }); hd.append(hr); l.forEach((p) => { const r = el('tr'); r.append(...[p.name, p.days ? spell(p.days).replace(' To ', '–') : 'Not Clear', p.shift || 'Not Clear', p.span ? `${brief(p.span[0])}–${brief(p.span[1])}` : '–', p.team || '–'].map((x) => el('td', '', x))); tb.append(r); }); t.append(hd, tb); seen.append(t);
    };
    box.placeholder = 'Paste Here'; box.spellcheck = false; seen.setAttribute('aria-live', 'polite'); box.oninput = show;
    n.append(el('p', '', 'Nothing you paste here is saved on this website.'), group('This Is A List Of', picks([[false, 'Agents'], [true, 'Shift Leads']], (v) => lead === v, (v) => { lead = v; show(); })), field('New Schedule', box), take, next, seen); show(); box.focus();
  }

  // Out of here, into a Google Sheet of their own: what to do, with the two things to copy.
  function move() {
    const file = (u) => fetch(u).then((r) => (r.ok ? r.text() : Promise.reject(new Error('The code didn’t load. Please try again.')))), at = (sel, of) => document.querySelector(sel)[of];
    const { n } = sheet('Move To Google Sheet'), ol = el('ol', 'sd-steps'), code = Promise.all([file('/static/shift-sheet.txt?v=6'), file(at('script[src*="/shift-desk.js"]', 'src')), file(at('link[href*="/shift-desk.css"]', 'href'))]).then((l) => forScript(...l, desk.starts.narrative || ''));
    const copy = (name, what) => btn(name, 'sm', async () => { try { await navigator.clipboard.writeText(await what()); toast('Copied.'); } catch (_) { toast('That didn’t copy. Please try again.', true); } }); code.catch(() => {});
    [['In your Google Sheet, click Extensions, then Apps Script. Delete everything in there.'], ['Copy the code, paste it there, then click Save.', copy('Copy The Code', () => code)], ['Go back to the Sheet and refresh it. In the Shift Desk menu, click Open Shift Desk. If Google asks, allow it, then click it again.'],
      ...!desk.people.length ? [] : [['Only if your lists aren’t in the Sheet yet: copy them, click Bring In My Lists in that menu, and paste them there.', copy('Copy My Lists', async () => JSON.stringify(forSheet(desk)))]]].forEach(([t, b]) => { const li = el('li'); li.append(el('p', '', t)); if (b) li.append(b); ol.append(li); });
    n.append(ol, el('p', '', 'Nothing here changes: your Shift Desk stays as it is.'));
  }

  // Somebody's hours: their own, or their shift's.
  const hoursOf = (p) => { if (p.from != null) return [p.from, p.to]; const h = p.shift && desk.hours.find((x) => x.lead === p.lead && x.pm === (p.shift === 'PM')); return h ? [h.from, h.to] : null; };
  const times = (h) => (h ? `${brief(h[0])}–${brief(h[1])}` : 'Not Set');
  // what each table can be filtered by: the name, and what somebody is there (more than one thing, for the days)
  const at = (m, on) => DAYS.map((_, i) => i).filter((i) => !!(m & (1 << i)) === on);
  const DAYS_OF = ['days', 'Shift', (p) => p.days], HALF = ['shift', 'AM/PM', (p) => p.shift || 'Not Set'], ON = ['on', 'With Shift', (p) => (p.days ? at(p.days, true) : [])], RD = ['rd', 'RD', (p) => (p.days ? at(p.days, false) : [])];
  const LAST = [['off', 'Status', (p) => (p.off ? 'Inactive' : 'Active')], ['fix', 'To Complete', (p) => (!p.off && (!p.days || !p.shift) ? 'Days Or Shift Missing' : [])]];
  const AGENTS = [['team', 'Lead', (p) => p.team || 'Not Set'], DAYS_OF, HALF, ['hours', 'Schedule', (p) => times(hoursOf(p))], ON, RD, ...LAST], FILTERS = new Map([[false, [['task', 'Task', (p) => TASKS.find((x) => x[0] === (p.task || ''))[1]], ...AGENTS]], ['chat', AGENTS], [true, [DAYS_OF, HALF, ON, RD, ...LAST]]]);
  const today = (p) => (!p.days ? 'Not Set' : p.days & (1 << nowIs(desk.hours).day) ? 'With Shift' : 'RD');
  // A number that opens the repository with those it counts. It looks as any other; none is none to open.
  const cell = (l, go, cls = '') => { const d = el('td', cls), b = l.length ? el('button', 'sd-num', String(l.length)) : '0'; if (l.length) { b.type = 'button'; b.onclick = go; } d.append(b); return d; };
  function drawDays(today) {
    const box = el('div', 'sd-box'), t = el('table', 'sd-days'), hd = el('thead'), hr = el('tr'), tb = el('tbody'), on = desk.people.filter((p) => !p.off);
    hr.append(el('td')); DAYS.forEach((d, i) => { const h = el('th', i === today ? 'now' : '', d); h.scope = 'col'; hr.append(h); }); hd.append(hr);
    for (const [name, lead, s] of [['Agents AM', false, 'AM'], ['Agents PM', false, 'PM'], ['Leads AM', true, 'AM'], ['Leads PM', true, 'PM']]) {
      const r = el('tr'), h = el('th', '', name); h.scope = 'row'; r.append(h);
      DAYS.forEach((_, i) => r.append(cell(on.filter((p) => p.lead === lead && p.shift === s && p.days & (1 << i)), () => open({ shift: [s], on: [i] }, lead), i === today ? 'now' : ''))); tb.append(r);
    }
    t.append(hd, tb); box.append(el('h2', 'h2', 'Scheduled Each Day'), t); body.append(box);
  }
  // ---- the dashboard: what is in the lists, at a glance
  const many = (n, one, more = `${one}s`) => `${n} ${n === 1 ? one : more}`;
  const open = (f = {}, lead = false) => { side = lead; left = scrollY; Object.assign(VIEW.get(lead), { find: '', only: Object.fromEntries(Object.entries({ ...f, ...(desk.people.some((p) => p.off) ? { off: ['Active'] } : {}) }).map(([k, l]) => [k, new Set(l)])) }); tab = 'people'; draw(); scrollTo(0, 0); };
  function drawFound() {
    const box = el('div', 'sd-box'); box.append(el('h2', 'h2', 'Start With Your Team'), el('p', '', 'Copy your agents from your Google Sheet and paste them in your repository. The dashboard fills itself.'), btn('Open My Repository', '', () => open())); body.append(box);
  }
  function wording(name, what, value, blanks, about, change) {
    const { n, close } = sheet(`Wording: ${name}`), a = el('textarea', 'sd-paste'), ul = el('ul', 'sd-steps'), go = btn('Save', '', async () => { go.disabled = true; if (await keep(change(a.value))) { close(); draw(); } else go.disabled = false; });
    a.value = value; a.maxLength = 4000; blanks.forEach(([k, t]) => ul.append(el('li', '', `${k}: ${t}`))); n.append(field(what, a), el('p', '', about), ul, go); a.focus();
  }
  const letter = (m) => wording(m.name, 'What Is On Top', m.top, [['[evening]', 'evening or morning'], ['[GY]', 'GY or AM'], ['[PM]', 'PM or AM'], ['[SLs]', 'the shift leads on shift'], ['[POC]', 'the FPOC on shift']],
    `These are filled in by themselves. ${m.tasks ? 'The lists, from Multi Queue on, come under it.' : 'The whole Task Allocation comes under it.'}`, (top) => ({ messages: desk.messages.map((x) => (x.id === m.id ? { ...x, top } : x)) }));
  const narrative = () => wording('EOS Attendance Narrative', 'Wording', desk.starts.narrative || TOLD, [['[Live Chat]', 'how many are on Live Chat'], ['[Leaves]', 'how many are on leave'], ['[Kinds]', 'which leaves, like 1 VL, 1 SL'], ['[Lates]', 'how many were late'], ['[OB]', 'how many had an overbreak'], ['[Lost]', 'minutes lost, from Lates and OB together'], ['[PM]', 'PM or AM']],
    'These are filled in by themselves, for every shift.', (t) => ({ starts: { ...desk.starts, narrative: t } }));
  // ---- the first tab: one button, and the report is there
  function drawTask() {
    if (!desk.people.length) { drawFound(); return; }
    const leads = desk.people.filter((p) => p.lead && !p.off), me = leads.find((p) => p.id === desk.me), fresh = () => shiftFor(me && me.shift ? me.shift : nowIs(desk.hours).shift); const f0 = fresh(), v = job || { ...f0, on: !!desk.alloc[`${f0.date} ${f0.shift}`] };
    const top = el('div', 'sd-box sd-start'), start = btn('Start', 'sd-go', async () => { if (!await flush()) return; job = { ...fresh(), on: true }; draw(); }), set = async (x) => { if (!await flush()) return; job = { ...v, ...x }; draw(); }, who = el('select'), date = el('input');
    who.append(...[[0, 'Choose Your Name'], ...leads.map((p) => [p.id, p.name])].map(([id, name]) => { const o = el('option', '', name); o.value = id; o.selected = id === (me ? me.id : 0); return o; })); who.onchange = async () => { if (await keep({ me: +who.value })) { job = job && { ...shiftFor((desk.people.find((p) => p.id === desk.me) || {}).shift || v.shift), on: job.on }; draw(); } };
    date.type = 'date'; date.value = v.date; date.onchange = () => { if (date.value) set({ date: date.value }); };
    top.append(start, field('Shift Lead', who), field('Date', date), group('Shift', picks([['AM', 'AM'], ['PM', 'PM']], (x) => x === v.shift, (x) => set({ shift: x })))); body.append(top); if (!v.on) return;
    // two pages of it: the report with all that is typed in for it and during the shift, and the messages that carry it
    const tabs = el('div', 'sd-sides'), id = `${v.date} ${v.shift}`; if (!typed || typed.id !== id) typed = { id, steps: { edit: [], ends: [], narr: [] }, ...BLANK, ...(desk.alloc[id] || {}) }; body.append(tabs);
    [['alloc', 'Task Allocation'], ['send', 'Messages']].forEach(([k, name]) => { const b = el('button', 'sd-side', name); b.type = 'button'; b.setAttribute('aria-pressed', String(k === view)); b.onclick = async () => { if (!await flush()) return; view = k; draw(); }; tabs.append(b); });
    // what is made follows every letter that is typed
    const tell = [], now = () => ({ ...typed, huddle: typed.huddle ?? desk.starts.huddle, notable: typed.notable ?? desk.starts.notable, backlog: typed.backlog != null && typed.backlog !== desk.starts.backlog ? typed.backlog : '' }), show = () => { const x = report(desk, v, typed), e = view === 'alloc' ? endorse(desk, v, now(), x) : null; tell.forEach((f) => f(x, e)); };
    const copy = (what) => btn('Copy', 'sm', async () => { try { await navigator.clipboard.writeText(what()); toast('Copied. Paste it in Slack.'); } catch (_) { toast('Select the text and copy it.', true); } });
    const fit = (a) => { if (CSS.supports('field-sizing', 'content')) return; const y = scrollY; a.style.height = '0'; a.style.height = `${a.scrollHeight + a.offsetHeight - a.clientHeight}px`; scrollTo(0, y); }, later = () => { say('Typing…'); clearTimeout(late); late = setTimeout(flush, 1200); };
    const made = (name, text, ...more) => { const b = el('div', 'sd-box sd-report'), h = el('div', 'sd-h'), o = el('pre', 'sd-out'); h.append(el('h2', 'h2', name), ...more, copy(() => o.textContent)); b.append(h, o); tell.push((x, e) => { o.textContent = text(x, e); }); return b; };
    /* A report that can be changed by hand (`k`: where that is kept; `of`: which one). When the typing is over the numbers follow, in the one that has `settle`; Undo Edit goes back one change,
       Reset to the report as it is made. */
    const hand = (name, k, of, ...more) => {
      const b = el('div', 'sd-box sd-report'), h = el('div', 'sd-h'), a = el('textarea', 'sd-names sd-whole'), t = el('h2', 'h2', name), w = el('div', 'sd-odd'), steps = typed.steps[k]; let from = null, was = null, x0 = null;
      const set = (text) => { typed[k] = text === x0.auto || !text.trim() ? null : { base: x0.auto, text }; }, go = (edit) => { typed[k] = edit; show(); flush(); };
      const back = btn('Undo Edit', 'ghost sm', () => { if (steps.length) go(steps.pop()); }), reset = btn('Reset', 'ghost sm', () => { if (typed[k]) { steps.push(typed[k]); go(null); toast('Your changes are out. Undo Edit brings them back.'); } });
      a.spellcheck = false; a.maxLength = 20000; a.setAttribute('aria-label', name); a.onfocus = () => { from = a.value; was = typed[k]; };
      a.oninput = () => { set(a.value); show(); later(); };
      a.onblur = () => { if (from != null && a.value !== from) { set(x0.settle ? x0.settle(from, a.value) : a.value); if (JSON.stringify(was) !== JSON.stringify(typed[k])) steps.push(was); } from = null; show(); flush(); };
      tell.push((...both) => {
        x0 = of(...both); if (from == null) a.value = x0.text; fit(a); back.disabled = !steps.length && (from == null || a.value === from); reset.disabled = !typed[k]; t.textContent = `${name}${typed[k] ? ' (Edited)' : ''}`;
        w.replaceChildren(...(x0.left && x0.left.length ? [el('p', '', `New, but not in here, as you changed that line yourself: ${x0.left.map((z) => z.trim()).join(' / ')}`)] : []));
      }); h.append(t, ...more, back, reset, copy(() => a.value)); b.append(h, a, w); return b;
    };
    /* A box to type or paste in. `head`: what is beside its name; `odd`: what to look at again. One that begins with something each time has that in `desk.starts`. */
    const box = (k, name, hint, cls, head = () => '', odd = () => []) => {
      const b = el('div', 'sd-box'), h = el('div', 'sd-h'), t = el('h2', 'h2'), a = el('textarea', `sd-names ${cls}`.trim()), w = el('div', 'sd-odd'), own = k in desk.starts; a.value = typed[k] ?? desk.starts[k]; a.maxLength = own || k === 'fyi' ? 20000 : 6000; a.placeholder = hint; a.spellcheck = false; a.setAttribute('aria-label', name); h.append(t);
      const def = own && btn('Make This My Default', 'ghost sm', async () => { if (!await flush()) return; const was = typed[k]; typed[k] = null; if (await keep({ starts: { ...desk.starts, [k]: a.value }, alloc: { ...desk.alloc, [id]: pack(typed) } })) toast('From now on it begins like this.'); else typed[k] = was; show(); }); if (def) h.append(def);
      a.oninput = () => { typed[k] = a.value; show(); later(); }; a.onblur = flush; tell.push((x, e) => { fit(a); t.textContent = `${name}${head(x, e)}`; w.replaceChildren(...odd(x, e).map((m) => el('p', '', m))); if (def) def.hidden = a.value === desk.starts[k] || !a.value.trim(); }); b.append(h, a, w); return b;
    };
    const n = (c) => (c ? ` (${c})` : ''), line = (k, name, hint) => box(k, name, hint, '', (x) => n(x.count[k]), (x) => x.odd[k]), log = (k, name, hint, head) => box(k, name, hint, '', head, (_, e) => (e.odd[k].length ? [`Not on your team list: ${e.odd[k].join(', ')}`] : []));
    if (view === 'send') { const c = el('div', 'sd-line2'); desk.messages.forEach((m) => c.append(made(m.name, (x) => x.message(m), btn('Edit Wording', 'ghost sm', async () => { if (await flush()) letter(m); })))); if (!desk.messages.length) c.append(el('p', 'sd-none', 'No messages yet.')); body.append(c); }
    else {
      const c = el('div', 'sd-work'), l = el('div', 'sd-col'), m = el('div', 'sd-col'), two = el('div', 'sd-line2');
      l.append(hand('Task Allocation', 'edit', (x) => x), line('leaves', 'Planned/Unplanned Leaves', 'One name on each line:\nFull Name - VL\nHalf day: add 1H or 2H, like VL1H'), line('vr', 'VR POC', 'One name on each line'), line('rdot', 'RDOT', 'One name on each line. Added to the Total HC.'));
      two.append(log('lates', 'Lates', 'One name on each line:\nFull Name - 15 mins', (_, e) => (e.count.lates ? ` (${e.count.lates}, ${e.late} min${e.late === 1 ? '' : 's'})` : '')), log('ob', 'OB', 'One name on each line:\nFull Name - 9 mins', (_, e) => (e.count.ob ? ` (${e.count.ob}, ${e.lost} min${e.lost === 1 ? '' : 's'})` : '')));
      m.append(two, box('huddle', 'Huddle Updates & Activities', 'Type Or Paste Here', ''), box('fyi', 'FYIs On SLs End', 'Type Or Paste Here', ''), box('notable', 'Other Issues/Notables', 'Type Or Paste Here', ''), box('backlog', 'Queues Backlog Summary', 'Type Or Paste Here', ''), hand('EOS Attendance Narrative', 'narr', (_, e) => e.narr, btn('Edit Wording', 'ghost sm', async () => { if (await flush()) narrative(); }))); c.append(l, m, hand('Endorsement Report', 'ends', (_, e) => e)); body.append(c);
    }
    show();
  }
  function drawBoard() {
    if (!desk.people.length) { drawFound(); return; }
    const on = desk.people.filter((p) => !p.off), agents = on.filter((p) => !p.lead), leads = on.filter((p) => p.lead), now = nowIs(desk.hours), v = look || { day: now.day, shift: now.shift }, teams = [...new Set(agents.map((p) => p.team || 'No Team Yet'))].sort((a, b) => a.localeCompare(b));
    const tiles = el('div', 'sd-tiles'), tile = (n, name, go) => { const b = el('button', 'sd-tile'); b.append(el('b', '', String(n)), el('span', '', name)); b.type = 'button'; b.onclick = go; tiles.append(b); };
    tile(agents.length, 'Agents', () => open()); tile(agents.filter((p) => p.shift === 'AM').length, 'Agents AM', () => open({ shift: ['AM'] })); tile(agents.filter((p) => p.shift === 'PM').length, 'Agents PM', () => open({ shift: ['PM'] })); tile(leads.length, 'Shift Leads', () => open({}, true)); body.append(tiles);
    // who is scheduled, on the day and shift that is picked: now, at first
    const box = el('div', 'sd-box'), top = el('h2', 'h2'), sub = el('p'), cards = el('div', 'sd-teams'), set = (k, x) => { look = { ...v, [k]: x }; draw(); }, l = on.filter((p) => p.shift === v.shift && p.days & (1 << v.day)), a = l.filter((p) => !p.lead), isNow = v.day === now.day && v.shift === now.shift;
    top.textContent = `${DAYS[v.day]} ${v.shift}: ${many(a.length, 'Agent')} Scheduled`; sub.textContent = isNow ? `The shift now: ${now.date.toLocaleDateString('en-US', { timeZone: 'UTC', weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })}.` : 'Before leaves and rest day overtime.';
    const back = btn('Show The Shift Now', 'ghost sm', () => { look = null; draw(); }); back.hidden = isNow;
    for (const t of teams) { const m = a.filter((p) => (p.team || 'No Team Yet') === t); if (!m.length) continue; const c = el('div', 'sd-team'), ul = el('ul'); c.append(el('b', '', `${t} (${m.length})`), ul); m.forEach((p) => ul.append(el('li', '', p.name))); cards.append(c); }
    const sl = l.filter((p) => p.lead); if (sl.length) { const c = el('div', 'sd-team lead'), ul = el('ul'); c.append(el('b', '', `Shift Leads (${sl.length})`), ul); sl.forEach((p) => ul.append(el('li', '', p.name))); cards.prepend(c); }
    box.append(top, sub, group('Day', week((i) => i === v.day, (i) => set('day', i))), group('Shift', picks([['AM', 'AM'], ['PM', 'PM']], (x) => x === v.shift, (x) => set('shift', x))), back, l.length ? cards : el('p', 'sd-none', 'Nobody is scheduled.')); body.append(box);
    drawDays(now.day);
    // the schedules and the teams, each with how many
    const pair = el('div', 'sd-duo'); body.append(pair);
    const table = (title, first, rows) => {
      const b = el('div', 'sd-box'), t = el('table', 'sd-days sd-sum'), hd = el('thead'), hr = el('tr'), tb = el('tbody'); [first, 'AM', 'PM', 'Total'].forEach((x) => { const h = el('th', '', x); h.scope = 'col'; hr.append(h); }); hd.append(hr);
      rows.forEach(([name, list, only]) => { const r = el('tr'), h = el('th'), x = el('button', 'sd-num', name); h.scope = 'row'; x.type = 'button'; x.onclick = () => open(only); h.append(x); r.append(h, ...['AM', 'PM'].map((s) => cell(list.filter((p) => p.shift === s), () => open({ ...only, shift: [s] }))), cell(list, () => open(only))); tb.append(r); }); t.append(hd, tb); b.append(el('h2', 'h2', title), t); pair.append(b);
    };
    table('Agents By Schedule', 'Days', [...new Set(agents.map((p) => p.days))].sort((x, y) => startOf(x) - startOf(y) || x - y).map((d) => [spell(d), agents.filter((p) => p.days === d), { days: [d] }]));
    table('Agents By Team Leader', 'Team', teams.map((t) => [t, agents.filter((p) => (p.team || 'No Team Yet') === t), { team: [t === 'No Team Yet' ? 'Not Set' : t] }]));
    const todo = on.filter((p) => !p.days || !p.shift), last = el('div', 'sd-box'), ul = el('ul', 'sd-todo'), line = (t, name, go) => { const li = el('li'); li.append(el('span', '', SHEET ? `${t}. Complete them in the Sources tab.` : t)); if (!SHEET) li.append(btn(name, 'soft sm', go)); ul.append(li); };
    if (todo.length) line(`${many(todo.length, 'person', 'people')} without days or shift: ${todo.slice(0, 8).map((p) => p.name).join(', ')}${todo.length > 8 ? '…' : ''}`, 'Complete', () => open({ fix: ['Days Or Shift Missing'] }, todo.every((p) => p.lead)));
    if (ul.children.length) { last.append(el('h2', 'h2', 'Still Needed'), ul); body.append(last); }
  }
  function drawPeople() {
    const v = VIEW.get(side), filters = FILTERS.get(side), [, what, of1] = SIDES.find((x) => x[0] === side), mine = desk.people.filter(of1);
    const top = el('div', 'sd-box'), acts = el('div', 'sd-acts'), box = el('div', 'sd-box'), head = el('h2', 'h2'), q = el('input'), picked = el('div', 'sd-filters'), all = btn('Clear Filters', 'ghost sm', () => { v.only = {}; v.find = q.value = ''; list(); }), chosen = el('div', 'sd-chosen'), fold = el('div', 'sd-fold'), press = btn('Filters', 'ghost', () => show(picked.hidden)), t = el('table', 'sd-table'), hd = el('thead'), hr = el('tr'), tb = el('tbody');
    if (!desk.people.length) top.append(el('h2', 'h2', 'Who Is On Your Team?'), el('p', '', 'Copy your agents from your Google Sheet, with their days and hours, and paste them in a Paste Box.'));
    if (SHEET) { acts.append(btn('Back To Dashboard', 'sm', () => { tab = 'board'; draw(); scrollTo(0, left); }), el('span', 'sd-note', 'To change somebody, use the Sources tab of your Sheet.')); body.append(acts); }
    else { acts.append(btn('Paste Box', '', () => paste()), btn('Add One Person', 'ghost', () => person())); acts.append(btn('New Schedule For My Sheet', 'ghost', schedule), btn('Move To Google Sheet', 'ghost', move)); top.append(acts); body.append(top); if (!desk.people.length) return; }
    const sides = el('div', 'sd-sides'); SIDES.forEach(([k, name, f]) => { const b = el('button', 'sd-side', `${name} (${desk.people.filter(f).length})`); b.type = 'button'; b.setAttribute('aria-pressed', String(k === side)); b.onclick = () => { side = k; draw(); }; sides.append(b); });
    // all the filters behind one button; what is picked stays in sight, and a tap on it takes it off
    const show = (yes) => { picked.hidden = !yes; press.setAttribute('aria-expanded', String(yes)); }; panel = { at: fold, close: () => { if (!picked.hidden) { show(false); press.focus(); } } }; show(false);
    // a row for each, in the columns of the sheet; tapping it opens the person, and tapping a heading puts them in its order
    const order = { name: () => 0, today, shift: (p) => p.shift || '~', days: (p) => startOf(p.days) * 200 + p.days, hours: (p) => { const h = hoursOf(p); return h ? h[0] * 1440 + h[1] : 1e9; }, team: (p) => key(p.team) || '\uffff' };
    const short = (m) => (m ? spell(m).replace(' To ', '–') : 'Not Set');
    const line = (p) => {
      const tr = el('tr', `sd-p${p.off ? ' off' : ''}`), n = el('td'), h = hoursOf(p), d = el('td');
      n.append(el('b', '', p.name)); const also = [p.off && 'Inactive', p.task === 'fpoc' && 'FPOC', p.task === 'chat' && side === false && 'Live Chat'].filter(Boolean); if (also.length) n.append(el('small', '', also.join(' · ')));
      d.append(el('span', `sd-s ${p.shift.toLowerCase()}`, p.shift || 'Not Set')); tr.append(n, el('td', '', short(p.days)), d, el('td', '', times(h)), el('td', '', p.team || '–'), el('td')); const w = today(p); tr.lastChild.append(el('span', `sd-tag${w === 'RD' ? ' rd' : w === 'Not Set' ? ' none' : ''}`, w)); if (!SHEET) { const b = btn('Edit', 'ghost sm', null), e = el('td'); b.setAttribute('aria-label', `Edit ${p.name}`); e.append(b); tr.append(e); tr.onclick = () => person(p); } return tr;
    };
    const list = () => {
      // Several may be picked: any of them in one row of filters, and every row that has one picked.
      const { only, sort } = v, w = key(v.find), by = order[sort.by], yes = (p, but) => filters.every(([k, , of]) => k === but || !only[k] || !only[k].size || [].concat(of(p)).some((x) => only[k].has(x))) && (!w || [p.name, p.alias, p.team].some((s) => key(s).includes(w))), l = mine.filter((p) => yes(p));
      l.sort((a, b) => { const x = by(a), y = by(b); return (x < y ? -1 : x > y ? 1 : 0) * sort.way || a.name.localeCompare(b.name) * (sort.by === 'name' ? sort.way : 1); });
      const none = el('tr'), c = el('td', 'sd-none', 'Nobody here.'); c.colSpan = 7; none.append(c);
      head.textContent = l.length === mine.length ? `${what} (${l.length})` : `${what} (${l.length} Of ${mine.length})`; tb.replaceChildren(...(l.length ? l.map(line) : [none])); all.hidden = !w && !Object.values(only).some((x) => x.size);
      // each choice with how many it would show beside what is picked in the other rows
      picked.replaceChildren(...filters.map(([k, name, of]) => {
        const row = el('div', 'sd-filter'), g = el('div', 'sd-pick'), n = new Map(), on = only[k] || (only[k] = new Set()); const week = k === 'on' || k === 'rd', now = nowIs(desk.hours).day; if (week) DAYS.forEach((_, i) => n.set(i, 0)); mine.forEach((p) => { const fits = yes(p, k) ? 1 : 0; for (const x of [].concat(of(p))) n.set(x, (n.get(x) || 0) + fits); }); [...on].forEach((v) => { if (!n.has(v)) on.delete(v); });
        const rank = week ? (v) => v : k === 'days' ? (v) => startOf(v) * 200 + v : k === 'hours' ? (v) => Math.min(...mine.filter((p) => of(p) === v).map(order.hours)) : (v) => (v === 'Not Set' ? '\uffff' : key(v)); if (!n.size || (k === 'off' && n.size < 2 && !on.size)) return '';
        [...n.keys()].sort((a, b) => (rank(a) < rank(b) ? -1 : 1)).forEach((v) => { const c = el('button', 'chip'); c.type = 'button'; c.append(week ? DAYS[v] + (v === now ? ' (Today)' : '') : k === 'days' ? short(v) : v, el('small', '', String(n.get(v)))); c.setAttribute('aria-pressed', String(on.has(v))); c.classList.toggle('none', !n.get(v) && !on.has(v)); c.onclick = () => { const i = [...g.children].indexOf(c); if (on.has(v)) on.delete(v); else on.add(v); list(); const again = picked.querySelector(`[data-f="${k}"]`); if (again && again.children[i]) again.children[i].focus(); }; g.append(c); });
        g.dataset.f = k; g.setAttribute('role', 'group'); g.setAttribute('aria-label', name); row.append(el('span', '', name), g); return row;
      }).filter(Boolean));
      const on = filters.flatMap(([k]) => [...only[k]].map((v) => [k, v])); press.textContent = on.length ? `Filters (${on.length})` : 'Filters'; chosen.hidden = !on.length;
      chosen.replaceChildren(...on.map(([k, v]) => { const name = k === 'on' ? `With Shift ${DAYS[v]}` : k === 'rd' ? `RD ${DAYS[v]}` : k === 'days' ? short(v) : v, c = el('button', 'chip on', name); c.type = 'button'; c.append(el('span', '', '✕')); c.setAttribute('aria-label', `Remove ${name}`); c.onclick = () => { only[k].delete(v); list(); }; return c; }));
      [...hr.children].filter((h) => h.dataset.by).forEach((h) => { const on = h.dataset.by === sort.by; h.setAttribute('aria-sort', on ? (sort.way > 0 ? 'ascending' : 'descending') : 'none'); });
    };
    for (const [by, name] of [['name', 'Name'], ['days', 'Shift'], ['shift', 'AM/PM'], ['hours', 'Schedule'], ['team', side === true ? 'Team' : 'Lead'], ['today', 'Today']]) { const h = el('th'), b = el('button', '', name); h.scope = 'col'; h.dataset.by = by; b.type = 'button'; b.onclick = () => { v.sort = { by, way: v.sort.by === by ? -v.sort.way : 1 }; list(); }; h.append(b); hr.append(h); } if (!SHEET) { const h = el('th'); h.scope = 'col'; h.append(el('span', 'sr', 'Edit')); hr.append(h); } hd.append(hr); t.append(hd, tb);
    q.type = 'search'; q.placeholder = side === true ? 'Find A Shift Lead' : 'Find A Name Or Team Leader'; q.setAttribute('aria-label', q.placeholder); q.value = v.find; q.oninput = () => { v.find = q.value; list(); }; { const bar = el('div', 'sd-h'); bar.append(head, all); fold.append(press, picked); const find1 = el('div', 'sd-find'); find1.append(q, fold); box.append(bar, find1, chosen, t); } list(); body.append(sides, box);
  }
  // What is typed in for a shift's report saves itself, a moment after the last letter.
  let late = 0; const BLANK = { leaves: '', vr: '', rdot: '', lates: '', ob: '', fyi: '', huddle: null, backlog: null, notable: null, edit: null, ends: null, narr: null };
  const pack = (t) => Object.fromEntries(Object.keys(BLANK).map((k) => [k, k === 'edit' || k === 'ends' || k === 'narr' ? (t[k] ? { base: t[k].base, text: t[k].text } : null) : k in desk.starts ? (t[k] == null || t[k] === desk.starts[k] ? null : t[k]) : (t[k] || '').trim() ? t[k] : '']));
  const unkept = () => !!typed && JSON.stringify(pack(typed)) !== JSON.stringify(pack(desk.alloc[typed.id] || BLANK));
  async function flush() { clearTimeout(late); while (busy) await new Promise((done) => setTimeout(done, 40)); if (!unkept()) { if (state.textContent === 'Typing…') say('Saved'); return true; } return keep({ alloc: { ...desk.alloc, [typed.id]: pack(typed) } }); }
  // The open filters close by a tap beside them, or Escape. (The path: a tapped choice is drawn anew, and no longer in the page by now.)
  document.addEventListener('click', (e) => { if (panel && panel.at.isConnected && !e.composedPath().includes(panel.at)) panel.close(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && panel && panel.at.isConnected && !document.querySelector('.sd-sheet')) panel.close(); });
  function draw() {
    document.querySelectorAll('.sd-tabs [data-tab]').forEach((b) => { const on = b.dataset.tab === (SHEET && tab === 'people' ? 'board' : tab); b.setAttribute('aria-selected', String(on)); b.classList.toggle('on', on); }); body.replaceChildren();
    if (tab === 'task') drawTask(); else if (tab === 'board') drawBoard(); else drawPeople();
  }
  document.querySelectorAll('.sd-tabs [data-tab]').forEach((b) => { b.onclick = async () => { if (!desk || !await flush()) return; tab = b.dataset.tab; draw(); if (SHEET && tab === 'board' && await send(DATA, null, 'Reading Sources…', '', '')) draw(); }; });      // (a Sheet can be changed beside it: the dashboard is always of what is there now)
  addEventListener('beforeunload', (e) => { if (desk && unkept()) { flush(); e.preventDefault(); } });
  ask(DATA).then(async (j) => {
    ({ rev, desk } = j); undo.hidden = !j.undo; if (j.note) toast(j.note); const m = mend(desk.people); if (m.mended && await keep({ people: m.people })) toast(`${many(m.mended, 'name')} put right: the days and shift are in their own columns now.`); draw();
  }).catch((e) => { body.replaceChildren(el('p', 'me-empty', e.message)); });
})();
