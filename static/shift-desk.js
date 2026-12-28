/* The Shift Desk in a Google Sheet: the page that makes a shift's reports from the lists in its Sources tab. The website only hands it out, put together
   with static/shift-sheet.txt by static/shift-paste.js; the lists come from the Sheet and stay there (`window.shiftStore`, in shift-sheet.txt). */
(() => {
  const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'], $ = (id) => document.getElementById(id);
  const squash = (s) => String(s || '').replace(/[\u200b\ufeff]/g, '').replace(/\s+/g, ' ').trim(), key = (s) => squash(s).toLowerCase();

  // ---------------------------------------------------------------- what stands in the Sources tab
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
  const HEADS = /^(SLs on shift|FPOC|POC|Planned\/Unplanned Leaves|Total HC|MULTI QUEUE TASK|VR POC|LIVE CHAT RV|RDOT)\s*:\s*(.*)$/i, HEAD = /^([a-z][^:]{1,40}):(?:\s+(\d+))?$/i, SLS = 'sls on shift', AWAY = 'planned/unplanned leaves', HC = 'total hc', MULTI = 'multi queue task';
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
  const atWork = (l, at) => new Set(l.flatMap((x) => (['', SLS, AWAY, HC, 'poc'].includes(x.name) ? [] : [...(x.name === 'fpoc' ? listed(x.rest).map(key) : []), ...namesIn(x, at)])).filter((k) => !at.skip.has(k)));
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
      if (name === 'poc') {
        const f = headed(t, 'fpoc') || headed(t, SLS); if (mine && was && mine.head === was.head) { if (is) mine.head = is.head; else { const i = t.indexOf(mine); t[i - 1].lines.push(...mine.lines); t.splice(i, 1); } }
        else if (!mine && !was && is && f) t.splice(t.indexOf(f) + 1, 0, { ...is, lines: f.lines.splice(0) }); continue;
      }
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
  // (an empty line before it, always: Slack takes a line of dashes right under a text for a heading, and puts all of that text on one line)
  const RULE = '-----------------------------------';
  /* What was typed under a heading the report has itself: without that heading. */
  const under = (t, ...heads) => { const l = String(t || '').replace(/[ \t]+$/gm, '').split('\n'); while (l.length && (!l[0].trim() || heads.some((h) => h.test(l[0].trim())))) l.shift(); return l.join('\n').trimEnd(); };
  /* The counts of the queues, as they are copied ("On hold: 2Pending - 0Escalated - 1"), in lines that can be read. */
  function tidy(t) {
    const STATE = /(on hold|pending|escalated|open|new)\s*[-:]?\s*(\d+)/gi;
    return under(t, /^queues? backlog summary:?$/i).split('\n').filter((l) => l.trim()).map((l) => {
      const x = l.trim().replace(/^-\s+/, ''), of = /^\|/.test(x) ? [] : [...x.matchAll(STATE)]; if (of.length && !x.replace(STATE, '').replace(/[\s|,-]/g, '')) return `   ${of.map((m) => `${m[1][0].toUpperCase()}${m[1].slice(1).toLowerCase()}: ${m[2]}`).join(' | ')}`;
      return squash(x).replace(/^\|\s*([^:]+?)\s*:\s*/, '• $1: ').trimEnd();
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
  /* What is beside a name without its team ("(Team Red)"): what else is in brackets counts ("(12 mins)", "(8:15 PM)"). Hours and minutes as they are written: a number of its own, so
     a half day's leave ("VL1H") is no hour. */
  const teamless = (t) => t.replace(/\(\s*team\b[^)]*\)/gi, ' '), HOURS = /\b(\d+)\s*(?:hours?|hrs?|h)\b/i, MINS = /\b(\d+)\s*(?:minutes?|mins?|m)\b/i;
  /* How many minutes late: as it is written ("15 mins"), or from when they came ("8:15 PM") and when they should have. */
  function lateBy(y, begins) {
    const t = teamless(y.beside), h = HOURS.exec(t), m = MINS.exec(t), at = /\b(\d{1,2})(?::(\d\d))?\s*([ap])\.?m\b/i.exec(t) || /\b(\d{1,2}):(\d\d)\b/.exec(t);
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
    // over a break: "12 mins", "1 hr 5 mins", "1:05" (an hour and five minutes), or a number alone
    const mins = (y) => { const t = teamless(y.beside), h = HOURS.exec(t), m = MINS.exec(t), hm = !h && !m && /\b(\d{1,2}):(\d\d)\b/.exec(t), n = !h && !m && !hm && /\b(\d+)\b/.exec(t); return hm ? +hm[1] * 60 + +hm[2] : (h ? +h[1] * 60 : 0) + (m ? +m[1] : n ? +n[1] : 0); }, lost = ob.reduce((a, y) => a + mins(y), 0);
    const kinds = new Map(); x.leaves.forEach((y) => { const m = new RegExp(`\\b${LEAVE}(?:[12]h)?\\b`, 'i').exec(y.beside), k = m ? m[0] : 'Other'; kinds.set(k, (kinds.get(k) || 0) + 1); });
    const huddle = under(typed.huddle, /^updates (?:and|&) activities:?$/i, /^huddle:?$/i), fyi = under(typed.fyi, /^\W*fyis?( on sls?( end)?)?:?\W*$/i), backlog = tidy(typed.backlog), notable = under(typed.notable, /^other issues\W*notables?:?$/i), piece = (n, t) => (t.trim() ? ['', RULE, n, '', t] : []);
    const tasks = [`Multi Queue: ${x.n.multi}`, x.n.vr && `VR POC: ${x.n.vr}`, `Live Chat: ${x.n.chat}`, x.n.rdot && `RDOT: ${x.n.rdot}`].filter(Boolean).join(' | ');
    const pm = v.shift === 'PM', of = d.hours.find((h) => !h.lead && h.pm === pm), late = lates.reduce((a, y) => a + lateBy(y, y.p && y.p.from != null ? y.p.from : of ? of.from : pm ? 1200 : 480), 0);
    const tale = narrate((d.starts && d.starts.narrative) || '', { chat: x.n.chat, leaves: x.leaves.length, kinds: [...kinds].map(([k, n]) => `${n} ${k}`).join(', '), lates: lates.length, ob: ob.length, lost: lost + late, pm: v.shift }), narr = { auto: tale, ...(typed.narr ? renew(typed.narr, tale) : { text: tale, left: [] }) };
    const auto = ['ENDORSEMENT REPORT', x.title, '', `SLs on shift: ${x.leads.join(', ') || 'NA'}`, `FPOC: ${x.fpoc.join(', ') || 'NA'}`, ...(x.poc.length ? [`POC: ${x.poc.join(', ')}`] : []), `Total headcount: ${x.total}`, tasks, '', RULE, ...narr.text.split('\n'),
      '', RULE, 'ATTENDANCE', '', ...list('Planned/Unplanned Leaves', x.leaves.map((y) => y.line)), '', ...list('Late Logins', lates.map(withTeam)), '', ...list('Overbreaks', ob.map(withTeam)), ...piece('HUDDLE UPDATES & ACTIVITIES', huddle), ...piece('FYIs ON SLs END', fyi.trim() ? fyi : '• None'), ...piece('OTHER ISSUES/NOTABLES', notable), ...piece('TASK ALLOCATION', tasksOf(x.text)), ...piece('QUEUES BACKLOG SUMMARY', backlog || '• None')].join('\n'), w = typed.ends ? weave(typed.ends, auto) : { text: auto, left: [] };
    return { ...w, auto, narr, late, parts: { huddle, fyi, notable, backlog: typed.backlog || '', lates: lates.map(withTeam), ob: ob.map(withTeam) }, count: { lates: lates.length, ob: ob.length }, lost, odd: { lates: lates.filter((y) => !y.p).map((y) => y.name), ob: ob.filter((y) => !y.p).map((y) => y.name) } };
  }
  /* Which shift somebody's report is for, at a moment: their own (AM or PM), and for the PM shift until noon the one that began yesterday. */
  function shiftFor(half, when = new Date()) {
    const t = new Date(when.getTime() + 8 * 3600e3); if (half === 'PM' && t.getUTCHours() < 12) t.setUTCDate(t.getUTCDate() - 1);
    return { date: t.toISOString().slice(0, 10), shift: half };
  }
  // What somebody does on a day of the week: nobody is on Live Chat on Saturday and Sunday, those agents are in the queues then.
  const taskOn = (p, d) => (p.task === 'chat' && (d === 0 || d === 6) ? '' : p.task || '');
  /* The report: who has a shift that day, agents by what they do, and what was typed in by hand. Those on leave are out of the rest, but for half a day; the VR POCs are out of the
     queues; those on rest day overtime are added. What is left blank isn't in it. The PM shift is the GY shift in it. `odd`: what to look at again. */
  function report(d, { date, shift: half }, typed = {}) {
    const day = new Date(`${date}T00:00:00Z`), team = d.people.filter((p) => !p.off), due = team.filter((p) => p.shift === half && p.days & (1 << day.getUTCDay())), [leaves, vr, rdot, forDay] = ['leaves', 'vr', 'rdot', 'poc'].map((k) => names(team, typed[k]).map((x) => (k === 'leaves' && SUDDEN.test(x.beside) ? { ...x, line: withTeam(x) } : x)));
    const away = new Set(leaves.filter((x) => !x.half).map((x) => x.p)), on = due.filter((p) => !away.has(p)), agents = on.filter((p) => !p.lead).sort((a, b) => a.name.localeCompare(b.name)), poc = new Set(vr.map((x) => x.p)), task = (p) => taskOn(p, day.getUTCDay()), by = (t) => agents.filter((p) => task(p) === t).map((p) => p.name);
    const bosses = on.filter((p) => p.lead).sort((a, b) => (b.id === d.me) - (a.id === d.me) || a.name.localeCompare(b.name)), leads = bosses.map((p) => p.name.split(' ')[0]), fpoc = by('fpoc'), multi = agents.filter((p) => !task(p) && !poc.has(p)).map((p) => p.name), chat = by('chat'), more = rdot.filter((x) => !x.p || !on.includes(x.p));
    const some = (name, l) => (l.length ? ['', `${name}: ${l.length}`, ...l.map((x) => x.line || x)] : []), total = agents.length + more.filter((x) => !x.p || !x.p.lead).length;
    const title = `${day.toLocaleDateString('en-US', { timeZone: 'UTC', weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })} | ${half === 'PM' ? 'GY' : 'AM'} Shift`, text = [title, '', `SLs on shift: ${leads.join(' ') || 'NA'}`, '', `FPOC: ${fpoc.join(', ') || 'NA'}`, ...(forDay.length ? [`POC: ${forDay.map((x) => x.line).join(', ')}`] : []), ...some('Planned/Unplanned Leaves', leaves), '', `Total HC: ${total}`, '', `MULTI QUEUE TASK: ${multi.length}`, ...multi, ...some('VR POC', vr), '', `LIVE CHAT RV: ${chat.length}`, ...chat, ...some('RDOT', rdot)].join('\n');
    const tell = (l, f, why) => { const x = l.filter(f).map((y) => y.name); return x.length ? [`${why}: ${x.join(', ')}`] : []; }, strange = (l) => tell(l, (x) => !x.p, 'Not on your team list'), extra = new Set(more.map((x) => x.p));
    const odd = { poc: [...strange(forDay), ...tell(forDay, (x) => x.p && away.has(x.p), 'On leave'), ...tell(forDay, (x) => x.p && !away.has(x.p) && !on.includes(x.p) && !extra.has(x.p), 'No shift that day')], leaves: [...strange(leaves), ...tell(leaves, (x) => x.p && !due.includes(x.p), 'No shift that day anyway')], vr: [...strange(vr), ...tell(vr, (x) => x.p && away.has(x.p), 'On leave'), ...tell(vr, (x) => x.p && !away.has(x.p) && !on.includes(x.p) && !extra.has(x.p), 'No shift that day, so not in the total')], rdot: [...strange(rdot), ...tell(rdot, (x) => x.p && on.includes(x.p), 'Has a shift already, so not counted twice')] };
    const made = { text, auto: text, title, total, leads, fpoc, poc: forDay.map((x) => x.line), leaves, n: { multi: multi.length, vr: vr.length, chat: chat.length, rdot: rdot.length }, multi, chat, vr: vr.map((x) => x.line), rdot: rdot.map((x) => x.line), count: { poc: forDay.length, leaves: leaves.length, vr: vr.length, rdot: rdot.length }, unknown: Object.fromEntries([['poc', forDay], ['leaves', leaves], ['vr', vr], ['rdot', rdot]].map(([k, l]) => [k, l.filter((x) => !x.p).length])), odd };
    const at = { team: new Set(d.people.flatMap((p) => [key(p.name), key(p.alias)]).filter(Boolean)), skip: new Set([...vr.filter((x) => x.p && !away.has(x.p) && !on.includes(x.p) && !extra.has(x.p)), ...more.filter((x) => x.p && x.p.lead)].map((x) => key(x.name))) };
    let sls = [...bosses.filter((p) => p.id !== d.me), ...bosses.filter((p) => p.id === d.me)], pocs = agents.filter((p) => p.task === 'fpoc'), day1 = forDay.map((x) => x.p || { name: x.name });
    // changed by hand: everything that is made from the report is made from that
    if (typed.edit) {
      const t = carry(typed.edit, text, at), l = parts(t), own = parts(text), of = (name) => headed(l, name), rest = (name) => { const x = of(name); return x ? x.rest : ''; }, n = (name) => { const x = of(name); return x ? (/^\d+/.test(x.rest) ? parseInt(x.rest, 10) : namesIn(x, at).size) : 0; }, same = (name) => rest(name) === (headed(own, name) || { rest: '' }).rest;
      Object.assign(made, { text: t, title: (l[0].lines.find((x) => x.trim()) || title).trim(), total: of(HC) ? n(HC) : total, leaves: of(AWAY) ? names(team, of(AWAY).lines.join('\n')) : [], n: { multi: n(MULTI), vr: n('vr poc'), chat: n('live chat rv'), rdot: n('rdot') } });
      if (!same(SLS)) { made.leads = rest(SLS).split(/[\s,&]+/).filter((x) => x && !/^(n\/?a|and)$/i.test(x)); sls = made.leads.map((x) => bosses.find((p) => key(p.name.split(' ')[0]) === key(x)) || team.find((p) => p.lead && key(p.name.split(' ')[0]) === key(x)) || { name: x, tag: x }).sort((a, b) => (a.id === d.me) - (b.id === d.me)); }
      ['chat', 'vr', 'rdot'].forEach((k) => { const h = { chat: 'live chat rv', vr: 'vr poc', rdot: 'rdot' }[k], y = of(h); if (!y) made[k] = []; else if (whole([y]) !== whole([headed(own, h) || { name: h, lines: [] }])) made[k] = names(team, y.lines.join('\n')).map((z) => z.line); });
      if (!same('fpoc')) { made.fpoc = listed(rest('fpoc')); pocs = names(team, made.fpoc.join('\n')).map((x) => x.p || { name: x.name }); }
      if (!same('poc')) { made.poc = listed(rest('poc')); day1 = names(team, made.poc.join('\n')).map((x) => x.p || { name: x.name }); }
    }
    /* A message with the report under it. In what is on top, these are filled in: [evening] [GY] [PM] (or morning, AM, AM), [SLs], [POC]. */
    const call = (p) => `@${p.tag || (p.lead ? p.name.split(' ')[0] : p.name)}`, pm = half === 'PM';
    pocs = [...pocs, ...day1.filter((p) => !pocs.some((q) => q.name === p.name))];      // (who to ask: the FPOC, and whoever is the POC that day)
    const blanks = { evening: pm ? 'evening' : 'morning', gy: pm ? 'GY' : 'AM', pm: half, sls: sls.map(call).join(' ') || 'NA', poc: pocs.length ? `w/ POC${pocs.length > 1 ? 's' : ''} ${pocs.map(call).join(' ')}` : '' };
    made.message = (m) => [m.top.replace(/\[(evening|gy|pm|sls|poc)\]/gi, (_, k) => blanks[k.toLowerCase()]).replace(/[ \t]+$/gm, '').trimEnd(), '', m.tasks ? tasksOf(made.text) : made.text].join('\n').trimStart(); made.settle = (before, after) => recount(before, after, at);
    return made;
  }
  // ---------------------------------------------------------------- the OB checker
  /* Salesforce's report of the statuses, as it is pasted: a line for each, with who, which status, from when to when (to the minute) and how long it was (in seconds). Offline has no line:
     it is the empty time up to the next status. The columns may stand in any order, as long as the headings are there. */
  const COLUMNS = [['what', /presence status/i], ['from', /start date/i], ['to', /end date/i], ['long', /^status duration/i], ['who', /^(full name|agent|user)/i], ['kind', /bucket/i]];
  function moment(s) {
    const m = /^(\d{1,4})[/-](\d{1,2})[/-](\d{1,4}),?\s+(\d{1,2}):(\d\d)(?::(\d\d))?\s*(?:([ap])\.?m)?/i.exec(squash(s)); if (!m) return null;
    let [y, mo, d] = +m[1] > 31 ? [+m[1], +m[2], +m[3]] : [+m[3], +m[1], +m[2]]; if (mo > 12) [mo, d] = [d, mo]; if (y < 100) y += 2000;
    return { at: Date.UTC(y, mo - 1, d, m[7] ? (+m[4] % 12) + (/p/i.test(m[7]) ? 12 : 0) : +m[4], +m[5], +(m[6] || 0)) / 1000, wide: m[6] ? 1 : 60 };
  }
  function statuses(text) {
    let at = { what: 0, from: 1, to: 2, long: 4, who: 6, kind: 7 }; const out = [], seen = new Set();
    for (const l of String(text || '').split(/\r?\n/)) {
      const c = l.split('\t').map(squash); if (c.length < 4) continue;
      const head = Object.fromEntries(COLUMNS.map(([k, is]) => [k, c.findIndex((x) => is.test(x))])); if (head.from >= 0 && head.who >= 0) { at = head; continue; }
      const f = moment(c[at.from]), who = c[at.who], id = c.join('\t'); if (!f || !who || seen.has(id)) continue; seen.add(id);
      const t = moment(c[at.to]), n = parseFloat(String(c[at.long] || '').replace(/,/g, '')), what = `${c[at.what] || ''}`, of = /lunch/i.test(what) ? 'Lunch' : /break/i.test(what) ? 'Break' : '';
      out.push({ who, of, from: f.at, wide: f.wide, to: t && t.at, long: t ? (Number.isFinite(n) ? n : Math.max(0, t.at - f.at)) : 0 });
    }
    return out;
  }
  /* Who had how much break, in each shift that is in the report. A break or lunch counts from its tag until the next status of any kind, so with the Offline after it. `when`: for those on a
     break as it was pasted. The times are to the minute, so each Offline is `low` to `high`; what stands beside it in the report makes that as narrow as it can be. */
  const ALLOWED = 7200, TURN = 43200;
  function breaks(d, text, when = new Date()) {
    const rows = statuses(text), by = new Map(), shifts = new Map(); if (!rows.length) return [];
    rows.forEach((r) => { const k = key(r.who); if (!by.has(k)) by.set(k, []); by.get(k).push(r); });
    const last = rows.reduce((a, r) => Math.max(a, r.from, r.to || 0), 0), clockNow = when.getTime() / 1000 + 8 * 3600, until = clockNow >= last && clockNow - last < 3 * 3600 ? clockNow : last;
    const sf = d.people.map((p) => ({ name: p.alias || p.name, p })), whoIs = (n) => { const x = find(sf, n); return x ? x.p : find(d.people, n); };
    for (const l of by.values()) {
      l.sort((a, b) => a.from - b.from || (a.to || Infinity) - (b.to || Infinity)); const parts = [[]];
      l.forEach((r, i) => { if (i && r.from - (l[i - 1].to || l[i - 1].from) > 5 * 3600) parts.push([]); parts[parts.length - 1].push(r); });
      for (const s of parts) {
        // the shift it is most in, 8 to 8; the PM shift is of the day it began
        const a = s[0].from, z = Math.max(a + 60, ...s.map((r) => r.to || r.from)), first = Math.floor((a - 8 * 3600) / TURN); let n = first, most = -1;
        for (let i = first; i * TURN + 8 * 3600 < z; i++) { const b = i * TURN + 8 * 3600, part = Math.min(z, b + TURN) - Math.max(a, b); if (part > most) { most = part; n = i; } }
        const begins = n * TURN + 8 * 3600, half = begins % 86400 < TURN ? 'AM' : 'PM', date = new Date(begins * 1000).toISOString().slice(0, 10), id = `${date} ${half}`, end = Math.min(until, begins + TURN), done = until >= begins + TURN - 900;      // (the last ones log out some minutes before it ends)
        // in which seconds each one can have begun: by its own two times, and by those it follows at once
        const cut = (x, lo, hi) => { const p = Math.max(x[0], lo), q = Math.min(x[1], hi); if (p <= q) { x[0] = p; x[1] = q; } }, at = s.map((r) => { const x = [r.from, r.from + r.wide]; if (r.to) cut(x, r.to - r.long - 1, r.to + r.wide - r.long + 1); return x; }), on = (i) => s[i].to && s[i + 1] && s[i + 1].from === s[i].to;
        s.forEach((r, i) => { if (on(i)) cut(at[i + 1], at[i][0] + r.long - 1, at[i][1] + r.long + 2); }); for (let i = s.length - 2; i >= 0; i--) if (on(i)) cut(at[i], at[i + 1][0] - s[i].long - 2, at[i + 1][1] - s[i].long + 1);
        const x = { who: s[0].who, p: whoIs(s[0].who), list: [], tagged: 0, low: 0, high: 0, now: '', end: z };
        s.forEach((r, i) => {
          if (!r.of) return; const next = s[i + 1], b = { of: r.of, at: r.from, back: next ? next.from : r.to || end, tagged: r.long, low: 0, high: 0 };
          if (!r.to) { b.tagged = next ? Math.max(0, next.from - r.from) : Math.max(0, end - r.from); if (!next && !done) x.now = r.of; }
          else if (next && !on(i)) { b.low = Math.max(0, at[i + 1][0] - at[i][1] - r.long); b.high = Math.max(0, at[i + 1][1] - at[i][0] - r.long); }
          else if (!next && end > r.to + 60) { b.low = b.high = end - at[i][0] - r.long; x.now = r.of; x.gone = true; }
          if (x.gone) b.back = done ? r.to : end; if (x.gone && done) b.low = b.high = 0; x.list.push(b); x.tagged += b.tagged; x.low += b.low; x.high += b.high;
        });
        x.off = (x.low + x.high) / 2; x.total = x.tagged + x.off; x.over = Math.max(0, Math.floor((x.total - ALLOWED) / 60));      // (whole minutes, the lower: 120 and 57 seconds is 120)
        const g = shifts.get(id) || { id, date, shift: half, until: end, done, all: [] }; g.all.push(x); shifts.set(id, g);
      }
    }
    return [...shifts.values()].sort((a, b) => (a.id < b.id ? -1 : 1));
  }

  // ---------------------------------------------------------------- the slides for the talk with the next shift
  /* The queues in the backlog, as it is typed: { at: '6:45 AM', rows: [[name, number]], more: the queues that have a start and an end count, by their end count }. A number with more said
     after it ("1,204 (+30)", "7 cases") is that number; the lines put in under a queue with an end count (tidy() indents them) are its details, whatever they say. */
  function queuesIn(text) {
    const out = { at: '', rows: [], more: [] }; let last = null;
    for (const l of tidy(text).split('\n')) {
      const t = l.trim(), under1 = last && /^\s/.test(l), as = /\bas of\s+(.+?)\s*:?$/i.exec(t), one = !under1 && !as && /^(?:•\s*)?([^:•]{1,60}):\s*([\d,]*)(?:\s+[^:]*)?$/.exec(t), two = /^(?:•\s*)?([^:•]{1,80}):.*\bend(?:ing)? count\s*\(?\s*([\d,]+)/i.exec(t);
      if (two) { last = [two[1].trim(), two[2].replace(/,/g, '')]; out.more.push(last); } else if (as && !out.at) out.at = as[1]; else if (last && t && !one) last.push(t); else if (one) { last = null; if (one[2] || !/\b(?:status|summary)\b/i.test(one[1])) out.rows.push([squash(one[1]), one[2].replace(/,/g, '')]); }
    }
    return out;
  }
  /* What each slide says, in the order it is talked about: the queues at the two checks, who was there, the attendance in a few sentences, who was late, the huddle, the FYIs, the issues. What is empty isn't in it, but for the attendance, the lates and the OB: those are always talked about. `x`: the report; `e`: the endorsement;
     `kept.first`: the numbers of the first check, typed on the slide itself. */
  function deck(v, x, e, kept = {}) {
    const list = (l) => l.join('\n'), pm = v.shift === 'PM', said = (n) => `${n} min${n === 1 ? '' : 's'}`, slide = (id, title, parts, fig) => { const l = parts.filter((p) => (p.text || '').trim()).map((p) => ({ num: '', ...p })), f = fig && fig.num ? fig : null; return { id, title, parts: l.length || !f ? l : [{ text: '', ...f }], fig: l.length ? f : null }; };
    const q = queuesIn(e.parts.backlog), first = kept.first || {}, names = [...new Set([...q.rows.map((r) => r[0]), ...Object.keys(first)])], i = e.parts.huddle.search(/^.*\btopics? discussed\b.*$/im), topics = i < 0 ? '' : e.parts.huddle.slice(i).replace(/^.*\n?/, '').trim(), lost = e.lost + e.late;
    return [
      { id: 'queues', title: 'SF Queues Backlog', parts: [], more: q.more.reverse().map((l) => ({ name: l[0], num: l[1], text: l.slice(2).join('\n') })), queues: { at: [`9:00 ${pm ? 'PM' : 'AM'}`, q.at || `6:45 ${pm ? 'AM' : 'PM'}`], rows: names.map((n) => [n, first[n] || '', (q.rows.find((r) => r[0] === n) || [])[1] || '']) } },
      slide('people', 'Headcount', [{ k: 'sls', name: 'SLs On Shift', text: x.leads.join(', ') }, { k: 'fpoc', name: 'FPOC', list: true, text: list(x.fpoc) }, { k: 'poc', name: 'POC', list: true, text: list(x.poc) }, { k: 'leaves', name: `Leaves (${x.leaves.length})`, list: true, text: list(x.leaves.map((y) => y.line)) }], { k: 'total', name: 'Total HC', num: String(x.total) }),
      slide('tasks', 'Live Chat And Other Tasks', [{ k: 'chat', name: `Live Chat (${x.n.chat})`, list: true, text: list(x.chat) }, { k: 'vr', name: `VR POC (${x.n.vr})`, list: true, text: list(x.vr) }], { k: 'multi', name: 'Multi Queue', num: x.n.multi ? String(x.n.multi) : '' }),
      slide('narr', 'EOS Attendance Narrative', [{ k: 'narr', name: '', text: e.narr.text }]),
      slide('time', 'RDOT, Lates And OB', [{ k: 'rdot', name: `RDOT (${x.n.rdot})`, list: true, text: list(x.rdot) }, { k: 'lates', name: `Lates (${e.count.lates})`, list: true, text: list(e.parts.lates) || 'None' }, { k: 'ob', name: `OB (${e.count.ob})`, list: true, text: list(e.parts.ob) || 'None' }], { k: 'lost', name: 'Total Lost', num: lost ? said(lost) : '' }),
      slide('huddle', 'Huddle Updates', [{ k: 'when', name: 'Huddle Duration', list: true, text: (i < 0 ? e.parts.huddle : e.parts.huddle.slice(0, i)).trim() }, { k: 'topics', name: 'Topics Discussed', text: topics }]),
      slide('fyi', 'FYIs On SLs End', [{ k: 'fyi', name: '', text: e.parts.fyi }]),
      slide('notable', 'Other Issues', [{ k: 'notable', name: '', text: e.parts.notable }]),
    ].filter((s) => s.queues || s.parts.length);
  }
  // ---------------------------------------------------------------- a list from another file, beside this one
  /* Who is in a pasted list: a name on each line, or rows of a sheet with the name in one of the columns. `like`: how far one name is from another (from the Sheet's code). Nobody is guessed: who is
     only nearly somebody comes out as `maybe`. */
  function pasted(list, text, like = () => 9) {
    const out = [], bare = (c) => squash(c).replace(/^(?:[-–—•*★>]|\d{1,3}[.)])\s*/, ''), HEADING = /^(?:(?:full |agent'?s? ?|sf |employee )?names?|agents?|employees?|no\.?|#)(?:\s*[(:].*)?$/i;
    for (const l of String(text || '').split(/\r?\n/)) {
      const c = l.split('\t').map(bare).filter((x) => /[a-z]/i.test(x)); if (!c.length || c.some((x) => HEADING.test(x))) continue;
      const who = c.map((x) => find(list, x) || (names(list, x)[0] || {}).p || null), p = who.find((x) => x && !x.lead) || who[0]; if (p) { out.push({ p, name: p.name }); continue; }
      const name = c.find((x) => !/@/.test(x) && /[a-z.]+[\s,]+[a-z]/i.test(x)) || c[0], near = list.map((x) => [x, Math.min(like(name, x.name), x.alias ? like(name, x.alias) : 9)]).filter((x) => x[1] < 9).sort((a, b) => a[1] - b[1])[0];
      out.push({ p: null, name, maybe: near ? near[0] : null });
    }
    return out;
  }
  window.shiftDesk = { report, queuesIn, deck, pasted, breaks, endorse, withTeam, weave, renew, narrate, lateBy, tidy, shiftFor, names, find, days, hours, shift, spell, nowIs };      // (for the checks: tests/browser/shift-desk.mjs)

  // ---------------------------------------------------------------- the page
  const root = $('shiftDesk'); if (!root) return;
  const body = $('sdBody'), state = $('sdState'), store = window.shiftStore, team = window.shiftTeam;      // (`team`: in the Sheet and on its link, the reports that are saved for everybody)
  // text on the desk can't be dragged: a selection pressed on and moved a little would drop all of it into the box under the mouse (text from elsewhere can still be dropped in)
  const noDrag = (e) => e.preventDefault(); root.addEventListener('dragstart', noDrag);
  let rev = 0, desk = null, tab = 'task', view = 'alloc', job = null, typed = null, busy = false, look = null, panel = null, side = false, left = 0;
  // The repository is no tab: the dashboard's numbers open it, to look at only, for the lists are the Sources tab.
  // The agents' table (false), of them those on Live Chat, and the shift leads' (true): each with its own search, filters and order
  const SIDES = [[false, 'Agents', (p) => !p.lead], ['chat', 'Live Chat', (p) => !p.lead && p.task === 'chat'], [true, 'Shift Leads', (p) => p.lead]], TASKS = [['', 'Multi Queue'], ['chat', 'Live Chat'], ['fpoc', 'FPOC']];
  const VIEW = new Map(SIDES.map((x) => x[0]).map((k) => [k, { find: '', only: {}, sort: { by: 'name', way: 1 } }]));
  const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; if (tag === 'textarea' && desk && desk.view) n.readOnly = true; return n; };
  const CHANGE = new Set(['Undo Edit', 'Reset', 'Edit Wording', 'Make This My Default', 'Skip This Slide', 'Reset This Slide']);
  const btn = (text, cls, go) => { const b = el('button', `btn ${cls}`.trim(), text); b.type = 'button'; b.dataset.b = text; b.onclick = go; if (CHANGE.has(text)) b.classList.add('sd-change'); return b; };      // (`sd-change`: not there for somebody who only looks)
  const toast = (t, bad) => { if (window.bbvToast) window.bbvToast(t, bad); };
  const say = (t, bad) => { [state, ...document.querySelectorAll('.sl-state')].forEach((x) => { x.textContent = t; x.classList.toggle('bad', !!bad); }); };
  // One thing at a time. False: it didn't work, and the lists are as they were.
  async function send(what, doing, done, not) {
    if (busy) return false; busy = true; say(doing);
    try { ({ rev, desk } = await store(what)); say(done); return true; } catch (e) { say(not, true); toast(e.message, true); return false; } finally { busy = false; }
  }
  // a shift from long ago, from the Sheet (once: if it doesn't open, picking its date again tries again)
  const tried = new Set(), opening = async (id) => { tried.add(id); while (busy) await new Promise((done) => setTimeout(done, 40)); if (await send({ rev, load: id }, 'Opening…', '', 'Not Opened')) { tried.delete(id); draw(); } else draw(); };
  // (what was typed while it was being saved is saved next: not "Saved" yet)
  const keep = async (change) => { const ok = await send({ rev, desk: { ...desk, ...change } }, 'Saving…', 'Saved', 'Not Saved'); if (ok && unkept()) say('Typing…'); return ok; };
  const field = (name, node) => { const l = el('label', 'sd-f'); l.append(el('span', '', name), node); return l; };
  const group = (name, node) => { const g = el('div', 'sd-f'); node.setAttribute('role', 'group'); node.setAttribute('aria-label', name); g.append(el('span', '', name), node); return g; };
  function picks(l, is, set) {
    const g = el('div', 'sd-pick'), all = l.map(([v, t]) => { const b = el('button', 'chip', t); b.type = 'button'; b.dataset.v = v; b.onclick = () => { set(v); show(); }; g.append(b); return [b, v]; });
    const show = () => all.forEach(([b, v]) => b.setAttribute('aria-pressed', String(is(v)))); show(); return g;
  }
  const week = (is, set) => { const g = picks(DAYS.map((d, i) => [i, d]), is, set); g.classList.add('sd-week'); return g; };
  function sheet(title) {
    const back = document.activeElement, s = el('div', 'sd sd-sheet'), n = el('div', 'sd-in'), h = el('div', 'sd-h'), t = el('h2', 'h2', title), html = document.documentElement;
    const close = () => { s.remove(); html.classList.remove('sheet-open'); document.removeEventListener('keydown', esc); if (back && back.isConnected) back.focus(); };
    const esc = (e) => { if (e.key === 'Escape') close(); };
    t.id = 'sdTitle'; n.setAttribute('role', 'dialog'); n.setAttribute('aria-modal', 'true'); n.setAttribute('aria-labelledby', t.id);
    h.append(t, btn('Close', 'ghost sm', close)); n.append(h); s.append(n); document.addEventListener('keydown', esc); html.classList.add('sheet-open'); s.addEventListener('dragstart', noDrag); document.body.append(s); return { n, close };
  }
  const hoursOf = (p) => { if (p.from != null) return [p.from, p.to]; const h = p.shift && desk.hours.find((x) => x.lead === p.lead && x.pm === (p.shift === 'PM')); return h ? [h.from, h.to] : null; };
  const times = (h) => (h ? `${brief(h[0])}–${brief(h[1])}` : 'Not Set');
  // what each table can be filtered by: the name, and what somebody is there (more than one thing, for the days)
  const at = (m, on) => DAYS.map((_, i) => i).filter((i) => !!(m & (1 << i)) === on);
  const DAYS_OF = ['days', 'Shift', (p) => p.days], HALF = ['shift', 'AM/PM', (p) => p.shift || 'Not Set'], ON = ['on', 'With Shift', (p) => (p.days ? at(p.days, true) : [])], RD = ['rd', 'RD', (p) => (p.days ? at(p.days, false) : [])];
  const LAST = [['off', 'Status', (p) => (p.off ? 'Inactive' : 'Active')], ['fix', 'To Complete', (p) => (!p.off && (!p.days || !p.shift) ? 'Days Or Shift Missing' : [])]];
  const AGENTS = [['team', 'Lead', (p) => p.team || 'Not Set'], DAYS_OF, HALF, ['hours', 'Schedule', (p) => times(hoursOf(p))], ON, RD, ...LAST], FILTERS = new Map([[false, [['task', 'Task', (p) => TASKS.find((x) => x[0] === (p.task || ''))[1]], ...AGENTS]], ['chat', AGENTS], [true, [DAYS_OF, HALF, ON, RD, ...LAST]]]);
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
  const open = (f = {}, lead = false) => { side = lead; left = scrollY; Object.assign(VIEW.get(lead), { find: '', only: Object.fromEntries(Object.entries({ ...f, ...(desk.people.some((p) => p.off) ? { off: ['Active'] } : {}) }).map(([k, l]) => [k, new Set(l)])) }); const n = nowIs(desk.hours), d = new Date(n.date); if (f.on) d.setUTCDate(d.getUTCDate() + (f.on[0] - d.getUTCDay() + 7) % 7); dateAt = f.on ? d.toISOString().slice(0, 10) : ''; tab = 'people'; draw(); scrollTo(0, 0); };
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
    const leads = desk.people.filter((p) => p.lead && !p.off && (!desk.fixed || p.id === desk.me)), me = leads.find((p) => p.id === desk.me), fresh = () => shiftFor(me && me.shift ? me.shift : nowIs(desk.hours).shift); const f0 = fresh(), v = desk.only ? { date: desk.only.slice(0, 10), shift: desk.only.slice(11), on: true } : job || { ...f0, on: !!desk.alloc[`${f0.date} ${f0.shift}`] };
    const top = el('div', 'sd-box sd-start'), start = btn('Start', 'sd-go', async () => { if (!await flush()) return; job = { ...fresh(), on: true }; draw(); }), set = async (x) => { if (!await flush()) return; job = { ...v, ...x }; draw(); }, who = el('select'), date = el('input');
    who.append(...[[0, desk.fixed && !me ? desk.name : 'Choose Your Name'], ...leads.map((p) => [p.id, p.name])].map(([id, name]) => { const o = el('option', '', name); o.value = id; o.selected = id === (me ? me.id : 0); return o; })); who.disabled = !!desk.fixed; who.onchange = async () => { if (await keep({ me: +who.value })) { job = job && { ...shiftFor((desk.people.find((p) => p.id === desk.me) || {}).shift || v.shift), on: job.on }; draw(); } };
    date.type = 'date'; date.value = v.date; date.onchange = () => { if (date.value) { tried.delete(`${date.value} ${v.shift}`); set({ date: date.value }); } };
    top.append(start, field('Shift Lead', who), field('Date', date), group('Shift', picks([['AM', 'AM'], ['PM', 'PM']], (x) => x === v.shift, (x) => set({ shift: x })))); if (desk.only) { start.hidden = date.disabled = true; top.querySelectorAll('.chip').forEach((b) => { b.disabled = true; }); } body.append(top); if (!v.on) return;
    // two pages of it: the report with all that is typed in for it and during the shift, and the messages that carry it
    const tabs = el('div', 'sd-sides'), id = `${v.date} ${v.shift}`;
    // a shift from long ago isn't read with the others: it is opened from the Sheet first, so nothing typed in it is put over what it has there
    if (!desk.alloc[id] && (desk.older || []).includes(id)) { body.append(el('p', 'me-empty', tried.has(id) ? 'This shift didn’t open. Pick its date again.' : 'Opening this shift…')); if (!tried.has(id)) opening(id); return; }
    if (!typed || typed.id !== id) typed = { id, steps: { edit: [], ends: [], narr: [] }, ...BLANK, ...(desk.alloc[id] || {}) }; body.append(tabs);
    [['alloc', 'Task Allocation'], ['send', 'Templates']].forEach(([k, name]) => { const b = el('button', 'sd-side', name); b.type = 'button'; b.dataset.b = name; b.setAttribute('aria-pressed', String(k === view)); b.onclick = async () => { if (!await flush()) return; view = k; draw(); }; tabs.append(b); });
    const go = btn('Present', 'sm sd-present', async () => { if (!await flush()) return; present({ ...v, title: report(desk, v, typed).title }, () => { const x = report(desk, v, typed); return deck(v, x, endorse(desk, v, now(), x), typed.slides || {}); }); }); tabs.append(go);
    if (team && (desk.link || desk.only || !desk.fixed)) {
      const done = btn('Save Endorsement', 'sm sd-done', async () => { if (done.disabled || !await flush()) return; done.disabled = true; say('Saving…'); try { const x = report(desk, v, typed), k = await team.endorse(id, endorse(desk, v, now(), x).text); saved = null; say('Saved'); toast(k.same ? `Nothing is new since version ${k.version}, so that one stays.` : `Saved in Daily Endorsement Reports${k.version > 1 ? `, version ${k.version}` : ''}.`); } catch (e) { say('Not Saved', true); toast(e.message, true); } done.disabled = false; });
      done.title = 'Everybody can read it in Daily Endorsement Reports'; tabs.append(done);
      // others of the shift leads in this one shift: each with their own password, and only until some hours after it
      if (!desk.only && desk.team.length) { const on = (desk.shared[id] || []), sh = btn(on.length ? `Shared With ${on.map((n) => (n === 'SL Test' ? n : n.split(/\s+/)[0])).join(', ')}` : 'Share This Shift', 'sm sd-share', async () => { if (await flush()) sharing(id, desk.shared[id] || []); }); tabs.append(sh); }
    }
    if (desk.edited && desk.edited[id]) body.append(el('p', 'sd-by', `${desk.edited[id]}.`));
    // what is made follows every letter that is typed
    const tell = [], now = () => ({ ...typed, huddle: typed.huddle ?? desk.starts.huddle, notable: typed.notable ?? desk.starts.notable, backlog: typed.backlog ?? desk.starts.backlog }), show = () => { const x = report(desk, v, typed), e = view === 'alloc' ? endorse(desk, v, now(), x) : null; tell.forEach((f) => f(x, e)); };
    const copy = (what) => btn('Copy', 'sm', async () => { try { await navigator.clipboard.writeText(what()); toast('Copied. Paste it in Slack.'); } catch (_) { toast('Select the text and copy it.', true); } });
    const fit = (a) => { if (CSS.supports('field-sizing', 'content')) return; const y = scrollY; a.style.height = '0'; a.style.height = `${a.scrollHeight + a.offsetHeight - a.clientHeight}px`; scrollTo(0, y); }, later = () => { say('Typing…'); if (soon && (desk.only || desk.shared && desk.shared[id])) return; clearTimeout(late); soon = true; late = setTimeout(flush, desk.only || desk.shared && desk.shared[id] ? 500 : 1200); };      // (with others on the shift it is saved also while the typing goes on)
    const made = (name, text, ...more) => { const b = el('div', 'sd-box sd-report sd-pg pg-send'), h = el('div', 'sd-h'), o = el('pre', 'sd-out'); h.append(el('h2', 'h2', name), ...more, copy(() => o.textContent)); b.append(h, o); tell.push((x, e) => { o.textContent = text(x, e); }); return b; };
    /* A report that can be changed by hand (`k`: where that is kept; `of`: which one). When the typing is over the numbers follow, in the one that has `settle`; Undo Edit goes back one change,
       Reset to the report as it is made. */
    const hand = (name, k, of, ...more) => {
      const b = el('div', `sd-box sd-report sd-pg pg-${k}`), h = el('div', 'sd-h'), a = el('textarea', 'sd-names sd-whole'), t = el('h2', 'h2', name), w = el('div', 'sd-odd'), steps = typed.steps[k]; let from = null, was = null, x0 = null;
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
      const b = el('div', `sd-box sd-pg pg-${k}`), h = el('div', 'sd-h'), t = el('h2', 'h2'), a = el('textarea', `sd-names ${cls}`.trim()), w = el('div', 'sd-odd'), own = k in desk.starts; a.value = typed[k] ?? desk.starts[k]; a.maxLength = own || k === 'fyi' ? 20000 : 6000; a.placeholder = hint; a.spellcheck = false; a.setAttribute('aria-label', name); h.append(t);
      const def = own && btn('Make This My Default', 'ghost sm', async () => { if (!await flush()) return; const was = typed[k]; typed[k] = null; if (await keep({ starts: { ...desk.starts, [k]: a.value }, alloc: { ...desk.alloc, [id]: pack(typed) } })) toast('From now on it begins like this.'); else typed[k] = was; show(); }); if (def) h.append(def);
      a.oninput = () => { typed[k] = a.value; show(); later(); }; a.onblur = flush; tell.push((x, e) => { if (document.activeElement !== a && !late1(k)) a.value = typed[k] ?? desk.starts[k]; fit(a); t.textContent = `${name}${head(x, e)}`; w.replaceChildren(...odd(x, e).map((m) => el('p', '', m))); if (def) def.hidden = a.value === desk.starts[k] || !a.value.trim(); }); b.append(h, a, w); return b;
    };
    const n = (c) => (c ? ` (${c})` : ''), line = (k, name, hint) => box(k, name, hint, '', (x) => `${n(x.count[k])}${x.unknown[k] ? ` · ${x.unknown[k]} not on your team list` : ''}`, (x) => x.odd[k]), log = (k, name, hint, head) => box(k, name, hint, '', head, (_, e) => (e.odd[k].length ? [`Not on your team list: ${e.odd[k].join(', ')}`] : []));
    if (view === 'send') { const c = el('div', 'sd-line2'); desk.messages.forEach((m) => c.append(made(m.name, (x) => x.message(m), btn('Edit Wording', 'ghost sm', async () => { if (await flush()) letter(m); })))); if (!desk.messages.length) c.append(el('p', 'sd-none', 'No templates yet.')); body.append(c); }
    else {
      const c = el('div', 'sd-work'), l = el('div', 'sd-col'), m = el('div', 'sd-col'), two = el('div', 'sd-line2'), who = el('div', 'sd-line2');
      l.append(hand('Task Allocation', 'edit', (x) => x)); who.append(line('poc', 'POC', 'One name on each line. They stay in their own task.'), line('leaves', 'Planned/Unplanned Leaves', 'One name on each line:\nFull Name - VL\nHalf day: add 1H or 2H, like VL1H'), line('vr', 'VR POC', 'One name on each line'), line('rdot', 'RDOT', 'One name on each line. Added to the Total HC.'));
      two.append(log('lates', 'Lates', 'One name on each line:\nFull Name - 15 mins', (_, e) => (e.count.lates ? ` (${e.count.lates}, ${e.late} min${e.late === 1 ? '' : 's'})` : '')), log('ob', 'OB', 'One name on each line:\nFull Name - 9 mins', (_, e) => (e.count.ob ? ` (${e.count.ob}, ${e.lost} min${e.lost === 1 ? '' : 's'})` : '')));
      m.append(who, el('div', 'sd-cut'), two, box('huddle', 'Huddle Updates & Activities', 'Type Or Paste Here', ''), box('fyi', 'FYIs On SLs End', 'Type Or Paste Here', ''), box('notable', 'Other Issues/Notables', 'Type Or Paste Here', ''), box('backlog', 'Queues Backlog Summary', 'Type Or Paste Here', ''), hand('EOS Attendance Narrative', 'narr', (_, e) => e.narr, btn('Edit Wording', 'ghost sm', async () => { if (await flush()) narrative(); }))); c.append(l, m, hand('Endorsement Report', 'ends', (_, e) => e)); body.append(c);
    }
    soft = show; show();
  }
  let soft = null; const late1 = (k) => { const a = document.activeElement; return !!a && !!a.closest && !!a.closest(`.pg-${k}`); };
  function sharing(id, on) {
    const { n, close } = sheet('Share This Shift'), l = el('div', 'sd-mates'), all = desk.team.map((name) => { const c = el('input'), w = el('label', 'sd-mate'); c.type = 'checkbox'; c.checked = on.includes(name); w.append(c, el('span', '', name)); l.append(w); return [c, name]; });
    const put = async (names) => { [go, stop].forEach((b) => { b.disabled = true; }); try { await team.share(id, names); close(); draw(); toast(names.length ? 'Shared. It shows at the top of their desk in a few seconds.' : 'This shift is only yours again.'); } catch (e) { toast(e.message, true); [go, stop].forEach((b) => { b.disabled = false; }); } }, go = btn('Share', '', () => { const x = all.filter(([c]) => c.checked).map((y) => y[1]); if (!x.length && !on.length) return toast('Choose who works on it with you.', true); put(x); }), stop = btn('Stop Sharing', 'ghost', () => put([])), acts = el('div', 'sd-acts'); stop.hidden = !on.length; acts.append(go, stop);
    n.append(el('p', '', 'Who works on this shift with you? They open it with their own password, and see only this shift. It ends by itself 3 hours after the shift.'), l, acts);
  }
  // ---- the slides: over the whole window, one topic on each, and every word on them can be changed. What is changed here is kept for the shift, and the endorsement stays as it is.
  function present(v, all) {
    const has = () => typed.slides || {}, put = (change) => { typed.slides = { ...has(), ...change }; say('Typing…'); clearTimeout(late); late = setTimeout(flush, 1200); }, back = document.activeElement, html = document.documentElement;
    // a text as it was changed, and with what is new in the desk since; a number that is newer in the desk is that one
    // (`stale`, by slide: lines that are new in the desk but not on the slide, because a line there was changed by hand: the bar says so)
    let stale = {}; const read = (k, auto, one) => { const c = (has().f || {})[k]; if (!c) return auto; if (c.base === auto) return c.text; if (one) return auto; const w = weave(c, auto), s = k.split('.')[0]; (stale[s] = stale[s] || []).push(...w.left.filter((x) => x.trim())); return w.text; }, write = (k, auto, text) => { const f = { ...(has().f || {}) }; if (text === auto) delete f[k]; else f[k] = { base: auto, text }; put({ f }); };
    const s = el('div', 'sd sl'), page = el('div', 'sl-page'), bar = el('div', 'sl-bar'), where = el('span', 'sl-n'), skip = btn('Skip This Slide', 'ghost sm', () => { put({ skip: [...(has().skip || []), now.s.id] }); show(at, 1); }), unskip = btn('', 'ghost sm', () => { put({ skip: [] }); show(at); }), reset = btn('Reset This Slide', 'ghost sm', () => { const mine = (k) => k.startsWith(`${now.s.id}.`); put({ f: Object.fromEntries(Object.entries(has().f || {}).filter(([k]) => !mine(k))) }); show(at); });
    const prev = btn('Back', 'sm', () => show(at - 1, -1)), next = btn('Next', 'sm', () => show(at + 1, 1)), close = btn('Close', 'ghost sm', async () => { document.removeEventListener('keydown', keys); removeEventListener('resize', sized); s.remove(); html.classList.remove('sheet-open'); await flush(); if (back && back.isConnected) back.focus(); }); const dots = el('div', 'sl-dots'), newer = el('span', 'sl-newer'); let at = 0, now = null, pages = [], cut = {}, total = null, wide = 0;
    const area = (cls, value, name, input) => { const a = el('textarea', cls); a.value = value; a.rows = 1; a.spellcheck = false; a.maxLength = 20000; a.setAttribute('aria-label', name); a.oninput = () => { input(a.value); grow(a); }; return a; }, grow = (a) => { if (CSS.supports('field-sizing', 'content')) return; a.style.height = '0'; a.style.height = `${a.scrollHeight}px`; };
    const unit = () => Math.max(.62, Math.min(1.5, Math.min(page.clientWidth / 1452, page.clientHeight / 742))), size = (n) => { page.style.setProperty('--fs', `${n}px`); page.style.setProperty('--u', unit()); }, over = () => { const b = page.querySelector('.sl-body'); return b.scrollHeight > b.clientHeight + 1; }, bent = () => [...page.querySelectorAll('.sl-list .sl-text')].some((a) => a.scrollHeight > (a.value.split('\n').length + .6) * parseFloat(getComputedStyle(a).lineHeight));
    /* All the queues together, at the side: how many now, and how many more or less than at the first check when every one has both numbers. */
    const sum = () => {
      if (!total) return; const r = [...page.querySelectorAll('.sl-queue')], is = r.filter((x) => x.dataset.is), n = is.reduce((y, x) => y + +x.dataset.is, 0), d = n - r.reduce((y, x) => y + +x.dataset.was, 0), since = (page.querySelector('.sl-q thead input') || { value: '' }).value.replace(/^as of\s*/i, '');
      total.hidden = !is.length; total.querySelector('.sl-num').textContent = String(n); total.querySelector('.sl-sub').textContent = r.length && is.length === r.length && r.every((x) => x.dataset.was) ? `${d > 0 ? `▲ ${d} more` : d < 0 ? `▼ ${-d} less` : 'The same'} since ${since}` : '';
    };
    /* The queues at the two checks beside each other, and under them the two others by their end count. A whole check can be pasted into the first one. */
    function table(sl) {
      const { at: times, rows } = sl.queues, t = el('table', 'sl-q'), hd = el('thead'), hr = el('tr'), tb = el('tbody'), first = (n, x) => { const f = { ...(has().first || {}) }; if (x) f[n] = x; else delete f[n]; put({ first: f }); };
      const took = (text) => { const q = queuesIn(text); if (!q.rows.length) return false; put({ first: { ...(has().first || {}), ...Object.fromEntries(q.rows.filter((r) => r[1])) }, ...(q.at ? { f: { ...(has().f || {}), 'queues.at0': { base: `As Of ${times[0]}`, text: `As Of ${q.at}` } } } : {}) }); show(at); return true; };
      const box1 = (cls, value, name, input) => { const n = el('input', cls); n.type = 'text'; n.value = value; n.setAttribute('aria-label', name); n.oninput = () => input(n.value); return n; };
      hr.append(el('th', '', 'Queue')); times.forEach((x, i) => { const c = el('th', `sl-t${i + 1}`), h = `As Of ${x}`, k = `queues.at${i}`; c.append(box1('', read(k, h, true), i ? 'Second Check' : 'First Check', (y) => { write(k, h, y); sum(); })); hr.append(c); }); hr.append(el('th', '', 'Shift Change')); hd.append(hr);
      rows.forEach(([name, a, b], i) => {
        const r = el('tr', 'sl-queue'), d = el('td'), dd = el('span', 'sl-d'), cells = [a, read(`queues.${name}`, b, true)].map((x, i) => { const c = el('td'), n = box1('', x, `${name}, ${i ? 'second' : 'first'} check`, (y) => { if (i) write(`queues.${name}`, b, y.trim()); else first(name, y.trim()); diff(); }); n.inputMode = 'numeric'; n.placeholder = '–'; n.onpaste = (e) => { const p = e.clipboardData && e.clipboardData.getData('text'); if (!i && p && took(p)) e.preventDefault(); }; c.append(n); return [c, n]; });
        const diff = () => { const [p, q] = cells.map((x) => (/^\d[\d,]*$/.test(x[1].value.trim()) ? +x[1].value.replace(/,/g, '') : null)), n = p == null || q == null ? null : q - p; dd.textContent = n == null ? '–' : n > 0 ? `▲ ${n}` : n < 0 ? `▼ ${-n}` : 'Same'; dd.className = `sl-d${n > 0 ? ' up' : n < 0 ? ' down' : n == null ? ' none' : ''}`; r.dataset.was = p ?? ''; r.dataset.is = q ?? ''; sum(); };
        const h = el('th'); h.append(el('span', 'sl-qn', name)); h.scope = 'row'; d.append(dd); r.style.setProperty('--n', i); r.append(h, ...cells.map((x) => x[0]), d); diff(); tb.append(r);
      });
      t.append(hd, tb);
      const chips = (k, text, name) => { const w = el('div', 'sl-note'), l = read(k, text).split(/\s*\|\s*|\n/).map((x) => x.trim()).filter(Boolean), all = l.map((x, i) => { const n = box1('', x, `${name}, ${x.replace(/:.*/, '')}`, () => write(k, text, all.map((y) => y.value.trim()).filter(Boolean).join(' | '))); n.size = Math.max(4, x.length); return n; }); w.append(...all); return w; };
      const sups = el('div', 'sl-sups'); sl.more.forEach((x, i) => { const r = el('div', 'sl-sup'), c = el('div', 'sl-circ'), k = `queues.more.${x.name}`, n = box1('sl-big', read(`${k}.n`, x.num, true), x.name, (y) => write(`${k}.n`, x.num, y)); n.inputMode = 'numeric'; c.append(n); r.style.setProperty('--n', rows.length + i); r.append(el('span', 'sl-name', x.name)); if (x.text) r.append(chips(k, x.text, x.name)); r.append(c); sups.append(r); });
      const box = el('div', 'sl-queues'); if (rows.length) box.append(t);
      if (rows.length && !rows.some((r) => r[1])) { const p = area('sl-first', '', 'First Check', (x) => { if (x.trim()) took(x); }); p.placeholder = `Paste the ${times[0]} check here, or type its numbers in the table.`; box.append(p); } if (sl.more.length) box.append(sups); return box;
    }
    /* One slide as it is seen. All are made alike: at the top its name in a navy tab, the day, and at the right the one number to remember in a circle; under it what there is to say, each thing in a card of its own.
       `items`: what is on this page, and of a long text which piece (`j`). */
    function build({ s: sl, items, part = 1, of = 1 }) {
      const head = el('div', 'sl-head'), tab = el('div', 'sl-tab'), figs = el('div', 'sl-figs'), b = el('div', 'sl-body'), parts = el('div', 'sl-parts'), tk = `${sl.id}.title`, title = area('sl-title', read(tk, sl.title, true), 'Title', (x) => write(tk, sl.title, x.replace(/\s*\n\s*/g, ' '))), big = (name, value, sub) => { const f = el('div', 'sl-fig'), c = el('div', 'sl-circ'); c.append(value); f.append(el('span', 'sl-k', name), c); if (sub) f.append(sub); figs.append(f); return f; };
      const num = (p) => { const k = `${sl.id}.${p.k}.n`, m = el('input', 'sl-num'); m.type = 'text'; m.value = read(k, p.num, true); m.setAttribute('aria-label', p.name); m.oninput = () => write(k, p.num, m.value); return m; };
      title.maxLength = 80; tab.append(title); const day = el('p', 'sl-day', v.title.replace(/\s*\|\s*/, '  |  ')); if (of > 1) day.append(el('span', 'sl-of', `  ·  Part ${part} Of ${of}`)); head.append(tab, day, figs); total = sl.queues ? big('All SF Queues', el('output', 'sl-num'), el('span', 'sl-sub')) : null; if (sl.fig) big(sl.fig.name, num(sl.fig));
      items.forEach(({ p, j }, i) => {
        if (!p) { parts.append(table(sl)); return; }
        const k = `${sl.id}.${p.k}`, c = el('div', `sl-part${p.name ? '' : ' sl-alone'}${p.list ? ' sl-list' : ''} sl-p-${p.k}`); c.style.setProperty('--n', i); if (p.name) c.append(el('h3', 'sl-k', p.name));
        c.append(p.num ? num(p) : area('sl-text', cut[k][j], p.name || sl.title, (x) => { cut[k][j] = x; write(k, p.text, cut[k].join('\n')); })); parts.append(c);
      });
      b.append(parts); page.replaceChildren(head, b); if (desk.view) page.querySelectorAll('input, textarea').forEach((x) => { x.readOnly = true; }); sum(); page.querySelectorAll('textarea').forEach(grow); return b;
    }
    /* How big the letters are: one of a few sizes, the biggest that fits, with no name broken over two lines if that can be. */
    const SIZES = [58, 52, 46, 42, 38, 34, 30, 27, 24, 21];
    function fit(p) {
      const u = unit(), low = p.s.queues ? 21 : 34; const at1 = (n) => size(Math.round(n * u)), got = (n) => ({ n: Math.round(n * u) }); build(p); for (const n of SIZES) { if (n < low) break; at1(n); if (!over() && !bent()) return got(n); }
      at1(low); if (over()) { if (p.s.queues || !p.items.every((x) => x.p.list || x.p.k === 'sls')) return null; at1(30); return over() || bent() ? null : got(30); } for (const n of [30, 27]) { at1(n); if (!bent()) return got(n); } return got(low);
    }
    function lay() {
      const out = [], skipped = has().skip || []; cut = {}; stale = {}; page.classList.remove('go');
      for (const sl of all()) {
        if (skipped.includes(sl.id)) continue; const key = (p) => `${sl.id}.${p.k}`; sl.parts.forEach((p) => { cut[key(p)] = [p.text ? read(key(p), p.text) : '']; }); const whole = { s: sl, items: [...(sl.queues ? [{ p: null, j: 0 }] : []), ...sl.parts.map((p) => ({ p, j: 0 }))] }, f = fit(whole); if (f) { out.push({ ...whole, ...f }); continue; }
        // too much for one: at the smallest letters as many cards on each as there is room for, and a long list goes on on the next
        const some = []; let now1 = []; const room = (items) => fit({ s: sl, items }), next1 = () => { if (now1.length) some.push(now1); now1 = []; };
        for (const it of whole.items) {
          if (room([...now1, it])) { now1.push(it); continue; } const l = it.p && it.p.text ? cut[key(it.p)][0].split('\n') : []; if (l.length < 2) { next1(); now1.push(it); continue; }
          const c = cut[key(it.p)]; c.length = 0; while (l.length) {
            const j = c.length, put1 = (k) => { c[j] = l.slice(0, k).join('\n'); return room([...now1, { p: it.p, j }]); }; let lo = 1, hi = l.length, n = 0; while (lo <= hi) { const mid = (lo + hi) >> 1; if (put1(mid)) { n = mid; lo = mid + 1; } else hi = mid - 1; }
            if (now1.length && n < Math.min(2, l.length)) { c.length = j; next1(); continue; } n = Math.max(1, n); c[j] = l.splice(0, n).join('\n'); now1.push({ p: it.p, j }); if (l.length) next1();
          }
        }
        next1(); const u = Math.round((sl.queues ? 21 : 34) * unit()), pagesOf = some.map((items, i) => { const q = { s: sl, items, part: i + 1, of: some.length }; return { ...q, n: u, ...(fit(q) || {}) }; }); if (sl.parts.length === 1 || sl.id === 'huddle') { const n = Math.min(...pagesOf.map((q) => q.n)); pagesOf.forEach((q) => { q.n = n; }); } out.push(...pagesOf);
      }
      return out;
    }
    const paint = (p) => { build(p); size(p.n); };
    function show(to, move = 0) {
      pages = lay(); at = Math.max(0, Math.min(pages.length - 1, to)); now = pages[at]; const gone = (has().skip || []).length;
      if (now) { paint(now); if (move) page.classList.add('go'); } else page.replaceChildren(el('p', 'sl-none', 'Every slide is skipped.'));
      dots.replaceChildren(...pages.map((p, i) => { const d = el('button', i === at ? 'on' : i < at ? 'was' : ''); d.type = 'button'; d.title = p.s.title; d.setAttribute('aria-label', `Slide ${i + 1}: ${p.s.title}`); d.onclick = () => show(i, i < at ? -1 : 1); return d; }));
      const news = [...new Set(now ? stale[now.s.id] || [] : [])]; newer.hidden = !news.length; newer.textContent = `Newer in the report, not on this slide: ${news.join(' · ')}`; newer.title = `${news.join('\n')}\n\nReset This Slide puts them in (and takes out what was changed on it).`;
      where.textContent = now ? `${at + 1} of ${pages.length}` : ''; prev.disabled = at < 1; next.disabled = at >= pages.length - 1; skip.hidden = !now; unskip.hidden = !gone; unskip.textContent = `Show Skipped (${gone})`; reset.hidden = !now;
    }
    const sized = () => { clearTimeout(wide); wide = setTimeout(() => { if (s.isConnected && !page.contains(document.activeElement)) show(at); }, 150); }; addEventListener('resize', sized);
    const keys = (e) => { const inText = /^(input|textarea)$/i.test((document.activeElement || {}).tagName || ''); if (e.key === 'Escape') { if (inText) document.activeElement.blur(); else close.click(); } else if (e.key === 'PageDown' || (!inText && e.key === 'ArrowRight')) { e.preventDefault(); if (at < pages.length - 1) show(at + 1, 1); } else if (e.key === 'PageUp' || (!inText && e.key === 'ArrowLeft')) { e.preventDefault(); if (at) show(at - 1, -1); } };
    s.setAttribute('role', 'dialog'); s.setAttribute('aria-modal', 'true'); s.setAttribute('aria-label', 'Slides'); s.tabIndex = -1; bar.append(close, skip, unskip, reset, el('span', 'sd-state sl-state'), newer, dots, where, prev, next); s.append(page, bar); document.addEventListener('keydown', keys); html.classList.add('sheet-open'); body.append(s); s.focus(); show(0, 1);
  }
  function drawBoard() {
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
    const todo = on.filter((p) => !p.days || !p.shift), last = el('div', 'sd-box'); if (!todo.length) return;
    last.append(el('h2', 'h2', 'Still Needed'), el('p', 'sd-todo', `${many(todo.length, 'person', 'people')} without days or shift: ${todo.slice(0, 8).map((p) => p.name).join(', ')}${todo.length > 8 ? '…' : ''}.${desk.link ? '' : ' Complete them in the Sources tab.'}`)); body.append(last);
  }
  function drawPeople() {
    const nowAt = nowIs(desk.hours).date.toISOString().slice(0, 10), iso = dateAt || nowAt, theDay = new Date(`${iso}T00:00:00Z`), bit = 1 << theDay.getUTCDay(), dayName = theDay.toLocaleDateString('en-US', { timeZone: 'UTC', weekday: 'short', month: 'short', day: 'numeric' }), there = (p) => (!p.days ? 'Not Set' : p.days & bit ? 'With Shift' : 'RD');
    const v = VIEW.get(side), filters = FILTERS.get(side), [, what, of1] = SIDES.find((x) => x[0] === side), mine = desk.people.filter(of1);
    const acts = el('div', 'sd-acts'), box = el('div', 'sd-box'), head = el('h2', 'h2'), q = el('input'), picked = el('div', 'sd-filters'), all = btn('Clear Filters', 'ghost sm', () => { v.only = {}; v.find = q.value = ''; list(); }), chosen = el('div', 'sd-chosen'), fold = el('div', 'sd-fold'), press = btn('Filters', 'ghost', () => show(picked.hidden)), t = el('table', 'sd-table'), hd = el('thead'), hr = el('tr'), tb = el('tbody');
    acts.append(btn('Back To Dashboard', 'sm', () => { tab = 'board'; draw(); scrollTo(0, left); }), el('span', 'sd-note', desk.link ? `${desk.owner || 'The owner of the Sheet'} keeps these lists. Tell them if something has changed.` : 'To change somebody, use the Sources tab of your Sheet.')); body.append(acts);
    const sides = el('div', 'sd-sides'); SIDES.forEach(([k, name, f]) => { const b = el('button', 'sd-side', `${name} (${desk.people.filter(f).length})`); b.type = 'button'; b.setAttribute('aria-pressed', String(k === side)); b.onclick = () => { if (dateAt) VIEW.get(k).only.on = new Set([theDay.getUTCDay()]); side = k; draw(); }; sides.append(b); });
    // all the filters behind one button; what is picked stays in sight, and a tap on it takes it off
    const show = (yes) => { picked.hidden = !yes; press.setAttribute('aria-expanded', String(yes)); }; panel = { at: fold, close: () => { if (!picked.hidden) { show(false); press.focus(); } } }; show(false);
    // a row for each, in the columns of the sheet, and tapping a heading puts them in its order
    const order = { name: () => 0, today: there, shift: (p) => p.shift || '~', days: (p) => startOf(p.days) * 200 + p.days, hours: (p) => { const h = hoursOf(p); return h ? h[0] * 1440 + h[1] : 1e9; }, team: (p) => key(p.team) || '\uffff' };
    const short = (m) => (m ? spell(m).replace(' To ', '–') : 'Not Set');
    const line = (p) => {
      const tr = el('tr', `sd-p${p.off ? ' off' : ''}`), n = el('td'), h = hoursOf(p), d = el('td');
      n.append(el('b', '', p.name)); const also = [p.off && 'Inactive', p.task === 'fpoc' && 'FPOC', taskOn(p, theDay.getUTCDay()) === 'chat' && side === false && 'Live Chat'].filter(Boolean); if (also.length) n.append(el('small', '', also.join(' · ')));
      d.append(el('span', `sd-s ${p.shift.toLowerCase()}`, p.shift || 'Not Set')); tr.append(n, el('td', '', short(p.days)), d, el('td', '', times(h)), el('td', '', p.team || '–'), el('td')); const w = there(p); tr.lastChild.append(el('span', `sd-tag${w === 'RD' ? ' rd' : w === 'Not Set' ? ' none' : ''}`, w)); return tr;
    };
    // the date, outside the filters: with another one the list is of those with a shift then
    const dates = el('div', 'sd-dates'), date = el('input'), half = el('div', 'sd-pick sd-half'), goTo = (d) => { dateAt = d === nowAt ? '' : d; v.only.on = new Set([new Date(`${d}T00:00:00Z`).getUTCDay()]); delete v.only.rd; draw(); }, step = (n, name, sign) => { const b = btn(sign, 'ghost sm', () => { const d = new Date(theDay); d.setUTCDate(d.getUTCDate() + n); goTo(d.toISOString().slice(0, 10)); }); b.setAttribute('aria-label', name); return b; };
    date.type = 'date'; date.value = iso; date.setAttribute('aria-label', 'Date'); date.onchange = () => { if (date.value) goTo(date.value); }; dates.append(el('span', '', 'Date'), step(-1, 'The Day Before', '‹'), date, step(1, 'The Day After', '›'));
    const halves = [['All', ''], ['AM', 'AM'], ['PM', 'PM']].map(([name, h]) => { const b = el('button', 'chip', name); b.type = 'button'; b.onclick = () => { v.only.shift = new Set(h ? [h] : []); list(); }; half.append(b); return [b, h]; }); half.setAttribute('role', 'group'); half.setAttribute('aria-label', 'AM/PM');
    // ---- the list of another file beside it: who is in one and not in the other
    const side2 = el('div', 'sd-box sd-pg pg-comp'), ch = el('div', 'sd-h'), sum = el('p', 'ob-fine'), diff = el('div', 'ob-list'), a = el('textarea', 'sd-names'), told = [], wipe = btn('Clear', 'ghost sm', () => { file = a.value = ''; list(); fitFile(); a.focus(); }), take = btn('Copy', 'sm', async () => { try { await navigator.clipboard.writeText(told.join('\n').trim()); toast('Copied. Paste it in Slack.'); } catch (_) { toast('Select the text and copy it.', true); } });
    const fitFile = () => { if (CSS.supports('field-sizing', 'content')) return; a.style.height = '0'; a.style.height = `${a.scrollHeight}px`; };
    a.value = file; a.spellcheck = false; a.placeholder = 'Paste the agents from your resourcing file here, for the date and shift on the left.'; a.setAttribute('aria-label', 'Resourcing File'); a.oninput = () => { file = a.value; list(); fitFile(); }; ch.append(el('h2', 'h2', 'Compare With Resourcing File'), wipe, take); side2.append(ch, sum, diff, a);
    const compare = (here) => {
      diff.replaceChildren(); told.length = 0; const l = pasted(desk.people, file, window.shiftFar), some = l.length > 0; wipe.hidden = !file.trim(); sum.hidden = take.hidden = diff.hidden = !some; if (!some) return;
      const add = (title, m) => { if (!m.length) return; told.push(`${title}:`, ...m.map((x) => `• ${x}`), ''); const q = el('div'), u = el('ul'); m.forEach((x) => u.append(el('li', '', x))); q.append(el('b', '', `${title} (${m.length})`), u); diff.append(q); };
      const only = v.only.shift && v.only.shift.size === 1 ? [...v.only.shift][0] : '', typedIn = (p, k) => { const y = names(desk.people, (desk.alloc[`${iso} ${p.shift}`] || {})[k]).find((z) => z.p === p); return y ? (k === 'rdot' ? ', RDOT' : y.beside.replace(/^\s*-\s*/, '').trim() || 'On leave') : ''; };
      const known = l.filter((x) => x.p).map((x) => x.p), inFile = new Set(known), close = l.filter((x) => x.maybe && !inFile.has(x.maybe)), maybe = new Set(close.map((x) => x.maybe)), base = new Set(here), team = (p) => (p.team && !p.lead ? ` (Team ${p.team.replace(/^team\s+/i, '')})` : '');
      const why = (p) => (p.off ? 'Inactive' : p.lead && side !== true ? 'Shift Lead' : !p.days ? 'no days in Sources' : !(p.days & bit) ? `RD on ${dayName}${typedIn(p, 'rdot')}` : only && p.shift !== only ? `${p.shift || 'no'} shift` : 'not in the filters you picked');
      const missing = here.filter((p) => !inFile.has(p) && !maybe.has(p)), extra = [...inFile].filter((p) => !base.has(p)), strange = l.filter((x) => !x.p && !close.includes(x)), twice = [...inFile].filter((p) => known.filter((x) => x === p).length > 1), count = new Set([...known, ...l.filter((x) => !x.p).map((x) => key(x.name))]).size;
      sum.textContent = `${dayName}${only ? ` ${only}` : ''}: ${here.length} in Shift Desk, ${count} in your file, ${[...inFile].filter((p) => base.has(p)).length} in both.`; told.push(sum.textContent, '');
      add('In Shift Desk, Not In Your File', missing.map((p) => { const y = typedIn(p, 'leaves'); return `${p.name}${team(p)}${y ? `: ${y}` : ''}`; })); add('In Your File, Not In Shift Desk', extra.map((p) => `${p.name}${team(p)}: ${why(p)}`));
      add('Is This The Same Person?', close.map((x) => `${x.name}: maybe ${x.maybe.name}`)); add('Not In Your Sources Tab', strange.map((x) => x.name)); add('Twice In Your File', twice.map((p) => p.name)); if (!diff.children.length) diff.append(el('b', '', 'No discrepancies.'));
    };
    const list = () => {
      // Several may be picked: any of them in one row of filters, and every row that has one picked.
      const { only, sort } = v, w = key(v.find), by = order[sort.by], yes = (p, but) => filters.every(([k, , of]) => k === but || !only[k] || !only[k].size || [].concat(of(p)).some((x) => only[k].has(x))) && (!w || [p.name, p.alias, p.team].some((s) => key(s).includes(w))), l = mine.filter((p) => yes(p));
      l.sort((a, b) => { const x = by(a), y = by(b); return (x < y ? -1 : x > y ? 1 : 0) * sort.way || a.name.localeCompare(b.name) * (sort.by === 'name' ? sort.way : 1); });
      halves.forEach(([b, h]) => b.setAttribute('aria-pressed', String(h ? !!only.shift && only.shift.size === 1 && only.shift.has(h) : !only.shift || !only.shift.size))); compare(l.filter((p) => !p.off && p.days & bit));
      const none = el('tr'), c = el('td', 'sd-none', 'Nobody here.'); c.colSpan = 6; none.append(c);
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
    for (const [by, name] of [['name', 'Name'], ['days', 'Shift'], ['shift', 'AM/PM'], ['hours', 'Schedule'], ['team', side === true ? 'Team' : 'Lead'], ['today', iso === nowAt ? 'Today' : dayName]]) { const h = el('th'), b = el('button', '', name); h.scope = 'col'; h.dataset.by = by; b.type = 'button'; b.onclick = () => { v.sort = { by, way: v.sort.by === by ? -v.sort.way : 1 }; list(); }; h.append(b); hr.append(h); } hd.append(hr); t.append(hd, tb);
    q.type = 'search'; q.placeholder = side === true ? 'Find A Shift Lead' : 'Find A Name Or Team Leader'; q.setAttribute('aria-label', q.placeholder); q.value = v.find; q.oninput = () => { v.find = q.value; list(); }; { const bar = el('div', 'sd-h'); bar.append(head, all); fold.append(press, picked); const find1 = el('div', 'sd-find'); find1.append(q, fold, dates, half); box.append(bar, find1, chosen, t); } const two = el('div', 'sd-beside'); two.append(box, side2); list(); body.append(sides, two); fitFile();
  }
  // ---- the OB checker: the report is pasted, read, and not kept anywhere
  let ob = null, dateAt = '', file = '';      // (and for the repository: the date that is looked at, '' for now, and the list pasted beside it)
  function drawOb() {
    const v = ob || { text: '', pick: '', hand: {} }, set = (x) => { ob = { ...v, ...x }; draw(); }, mins = (s) => Math.floor(s / 60), said = (n) => `${n} min${n === 1 ? '' : 's'}`, hm = (t) => clock(Math.floor((t % 86400) / 60));
    const found = v.text ? breaks(desk, v.text, v.when) : [], g = found.find((x) => x.id === v.pick) || found[found.length - 1], dayName = (x) => new Date(`${x.date}T00:00:00Z`).toLocaleDateString('en-US', { timeZone: 'UTC', weekday: 'short', month: 'short', day: 'numeric' });
    const copy = (what) => btn('Copy', 'sm', async () => { try { await navigator.clipboard.writeText(what()); toast('Copied. Paste it in Slack.'); } catch (_) { toast('Select the text and copy it.', true); } });
    const p = el('div', 'sd-box sd-pg pg-paste'), ph = el('div', 'sd-h'), a = el('textarea', 'sd-names'), odd = el('div', 'sd-odd'); ph.append(el('h2', 'h2', 'Salesforce Report'));
    if (g) ph.append(btn('Clear', 'ghost sm', () => { ob = null; draw(); }));
    a.spellcheck = false; a.setAttribute('aria-label', 'Salesforce Report'); a.placeholder = g ? `${many(found.reduce((n, x) => n + x.all.length, 0), 'agent')} read. Paste a newer report here to check again.` : 'Copy the whole report from its Google Sheet, with the headings, and paste it here.';
    // a newer report pasted: what was changed by hand in the OB box stays (by shift and by person), and only Reset or Clear takes it away
    a.oninput = () => { const t = a.value; if (!t.trim()) { odd.replaceChildren(); return; } if (breaks(desk, t).length) set({ text: t, when: new Date(), pick: '' }); else odd.replaceChildren(el('p', '', 'This can’t be read as the Salesforce report. It needs the status, its start and end date, its duration and the full name, in columns.')); };
    p.append(ph, a, odd); body.append(p); if (!g) { a.focus({ preventScroll: true }); return; }
    if (found.length > 1) { const r = picks(found.map((x) => [x.id, `${dayName(x)} ${x.shift} (${x.all.length})`]), (x) => x === g.id, (x) => set({ pick: x })); r.classList.add('ob-pick'); body.append(r); }
    const nameOf = (x) => (x.p ? x.p.name : x.who), l = [...g.all].sort((x, y) => nameOf(x).localeCompare(nameOf(y))), over = l.filter((x) => x.over).sort((x, y) => y.over - x.over);
    /* ---- who is over, a line each, to be changed by hand where minutes are waived (an emptied line is out); clicking one opens what it is made of, of that one only. */
    const hand = v.hand[g.id] || (v.hand[g.id] = {}), auto = (x) => withTeam({ p: x.p, name: nameOf(x), beside: ` - ${said(x.over)}` }), line = (x) => hand[x.who] ?? auto(x), left = () => over.filter((x) => line(x).trim());
    const box = el('div', 'sd-box ob-box'), h = el('div', 'sd-h'), title = el('h2', 'h2'), list = el('div', 'ob-lines'), none = el('p', 'ob-fine', 'Nobody is over 120 minutes.'), reset = btn('Reset', 'ghost sm', () => { v.hand[g.id] = {}; draw(); }), rows = [];
    const count = () => { title.textContent = `OB ${dayName(g)} ${g.shift} (${left().length})`; reset.hidden = !over.some((x) => line(x) !== auto(x)); none.hidden = left().length > 0; }, openOne = (x) => rows.forEach((r) => { const on = r.x === x; r.more.hidden = !on; r.b.setAttribute('aria-expanded', String(on)); r.row.classList.toggle('on', on); });
    over.forEach((x) => {
      const row = el('div', 'ob-row'), b = el('button', 'ob-open'), i = el('input'), more = el('div', 'ob-more'), facts = el('p'), ul = el('ul'), low = mins(x.tagged + x.low), high = mins(x.tagged + x.high), total = mins(x.total);
      b.type = 'button'; b.setAttribute('aria-label', `Details: ${nameOf(x)}`); b.onclick = () => openOne(more.hidden ? x : null); i.type = 'text'; i.value = line(x); i.spellcheck = false; i.maxLength = 300; i.setAttribute('aria-label', `OB: ${nameOf(x)}`); i.onfocus = i.onclick = () => openOne(x);
      i.oninput = () => { hand[x.who] = i.value; count(); }; i.onblur = () => { if (!i.value.trim()) { row.hidden = more.hidden = true; } }; i.onkeydown = (e) => { if (e.key === 'Enter') i.blur(); };
      facts.textContent = `Total ${said(total)}: ${mins(x.tagged)} tagged + ${total - mins(x.tagged)} Offline${high > low ? ` (the report has no seconds, so ${low} to ${high})` : ''}${x.now && !g.done ? `. Still ${x.gone ? 'not back from' : 'on'} ${x.now}` : ''}`;
      x.list.forEach((z) => { const q = el('li'), off = mins((z.low + z.high) / 2); q.append(el('b', '', z.of), el('span', '', `${hm(z.at)} to ${hm(z.back)}`), el('span', '', `${said(mins(z.tagged))}${off ? ` + ${said(off)} Offline` : ''}`)); ul.append(q); }); if (x.p && x.p.alias && key(x.p.alias) !== key(x.p.name)) more.append(el('p', '', `SF Name: ${x.p.alias}`));
      more.append(facts, ul); more.hidden = true; row.hidden = !line(x).trim(); row.append(b, i); list.append(row, more); rows.push({ x, row, b, more });
    });
    h.append(title, reset); if (over.length) h.append(copy(() => left().map((x) => line(x).trim()).join('\n'))); box.append(h, list, none); count(); if (!g.done) box.append(el('p', 'ob-note', `Counted up to ${hm(g.until)}. The shift isn’t over yet.`));
    // ---- who to look at: no tags, a tag missing, nothing after a break, not in the report
    const check = el('div', 'sd-box sd-pg pg-check'), ch = el('div', 'sd-h'), ul = el('div', 'ob-list'), told = [], add = (title, m) => { if (!m.length) return; told.push(`${title}:`, ...m.map((x) => `• ${x}`), ''); const q = el('div'), u = el('ul'); m.forEach((x) => u.append(el('li', '', x))); q.append(el('b', '', `${title} (${m.length})`), u); ul.append(q); };
    const day = 1 << new Date(`${g.date}T00:00:00Z`).getUTCDay(), here = new Set(g.all.map((x) => x.p)), away = new Set(names(desk.people, (desk.alloc[g.id] || {}).leaves).filter((y) => !y.half).map((y) => y.p)), due = desk.people.filter((x) => !x.off && !x.lead && x.shift === g.shift && x.days & day);
    const lacks = (x) => { const n = (of) => x.list.filter((b, i) => { const c = x.list[i - 1]; return b.of === of && !(c && c.of === of && b.at - c.at - c.tagged - c.high < 300); }).length, k = [n('Break') < 2 && (n('Break') ? '1 Break' : '2 Breaks'), !n('Lunch') && 'Lunch'].filter(Boolean); return k.join(' and '); }, some = l.filter((x) => x.list.length);
    add('No Break Or Lunch Tagged', l.filter((x) => !x.list.length).map(nameOf)); add('Missing A Tag', some.filter(lacks).map((x) => `${nameOf(x)}: ${lacks(x)}`));
    add('No Status After Their Break', l.filter((x) => x.gone).map((x) => { const b = x.list[x.list.length - 1]; return `${nameOf(x)}: ${b.of} at ${hm(b.at)}`; }));
    add('Scheduled, But Not In The Report', due.filter((x) => !here.has(x) && !away.has(x)).map((x) => `${x.name}${x.team ? ` (Team ${x.team.replace(/^team\s+/i, '')})` : ''}`));
    add('SF Name Not In Your Sources Tab', l.filter((x) => !x.p).map((x) => x.who)); ch.append(el('h2', 'h2', 'Please Check'), copy(() => told.join('\n').trim())); check.append(ch, told.length ? ul : el('p', 'ob-fine', 'Nothing to check.'));
    const two = el('div', 'ob-two'); two.append(box, check); body.append(two);
  }
  /* ---- The endorsement reports that were saved: to read and copy, by everybody, and to change by nobody. */
  let saved = null, more = false, open1 = null, sift = { q: '', date: '', half: '', who: '' };
  function drawReps() {
    const box = el('div', 'sd-box sd-reps'), bar = el('div', 'sd-sift'), two = el('div', 'sd-two'), left = el('div', 'sd-rl'), right = el('div', 'sd-rr'), q = el('input'), date = el('input'), who = el('select'), t = el('table', 'sd-table'), hd = el('thead'), hr = el('tr'), tb = el('tbody'), none = el('p', 'sd-none'), of = (x) => `${x.date} ${x.shift} ${key(x.name.split(' + ')[0])}`;
    q.type = 'search'; q.placeholder = 'Find A Name Or Word'; q.setAttribute('aria-label', 'Find A Name Or Word'); q.value = sift.q; q.oninput = () => { sift.q = q.value; list(); }; date.type = 'date'; date.setAttribute('aria-label', 'Date'); date.value = sift.date; date.onchange = () => { sift.date = date.value; list(); }; who.setAttribute('aria-label', 'Shift Lead'); who.onchange = () => { sift.who = who.value; list(); };
    const half = picks([['', 'All'], ['AM', 'AM'], ['GY', 'GY']], (x) => x === sift.half, (x) => { sift.half = x; list(); }); half.setAttribute('role', 'group'); half.setAttribute('aria-label', 'Shift'); const all = btn('Clear Filters', 'ghost sm', () => { sift = { q: '', date: '', half: '', who: '' }; draw(); });
    bar.append(q, date, half, who, all); ['Date', 'Shift', 'Shift Lead', 'Saved', 'Version'].forEach((x) => { const h = el('th', '', x); h.scope = 'col'; hr.append(h); }); hd.append(hr); t.append(hd, tb); left.append(t, none); two.append(left, right); box.append(el('h2', 'h2', 'Daily Endorsement Reports'), bar, two); body.append(box);
    const long = (d, o) => new Date(`${d}T00:00:00Z`).toLocaleDateString('en-US', { timeZone: 'UTC', ...o });
    function read(x) {
      open1 = x; [...tb.children].forEach((r) => r.classList.toggle('on', r.x === x)); if (!x) { right.replaceChildren(); return; }
      const h = el('div', 'sd-h'); h.append(el('h2', 'h2', `${x.shift} Shift, ${long(x.date, { month: 'long', day: 'numeric', year: 'numeric' })}`), btn('Copy', 'sm', async () => { try { await navigator.clipboard.writeText(x.text); toast('Copied.'); } catch (_) { toast('Select the text and copy it.', true); } })); right.replaceChildren(h, el('p', 'sd-rby', `${x.name}, saved ${x.at}`), el('pre', 'sd-out', x.text));
    }
    let shown = 100; function list() {
      const have = saved || [], top = new Map(), names1 = [...new Map(have.flatMap((x) => x.name.split(' + ')).map((x) => [key(x), x])).values()].sort((a, b) => a.localeCompare(b)), words = key(sift.q).split(' ').filter(Boolean); have.forEach((x) => top.set(of(x), Math.max(top.get(of(x)) || 0, x.n)));
      who.replaceChildren(...['', ...names1].map((n) => { const o = el('option', '', n || 'All Shift Leads'); o.value = n; o.selected = n === sift.who; return o; })); all.hidden = !(sift.q || sift.date || sift.half || sift.who);
      const l = have.filter((x) => (!sift.date || x.date === sift.date) && (!sift.half || x.shift === sift.half) && (!sift.who || x.name.split(' + ').includes(sift.who)) && words.every((w) => key(`${x.name} ${x.text} ${long(x.date, { month: 'long', day: 'numeric', year: 'numeric' })}`).includes(w)));
      tb.replaceChildren(...l.slice(0, shown).map((x) => { const r = el('tr'), d = el('td'), b = el('button', 'sd-num', long(x.date, { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' })); b.type = 'button'; d.append(b); r.x = x; r.onclick = () => read(x); r.append(d, el('td', '', x.shift), el('td', '', x.name), el('td', '', x.at.replace(/, \d{4},/, ',')), el('td', '', `${x.n}${top.get(of(x)) > 1 && x.n === top.get(of(x)) ? ' (latest)' : ''}`)); return r; }));
      if (l.length > shown) { const r = el('tr'), d = el('td'); d.colSpan = 5; d.append(btn(`Show More (${l.length - shown})`, 'ghost sm', () => { shown += 200; list(); })); r.append(d); tb.append(r); }
      t.hidden = !l.length; none.hidden = !!l.length; none.textContent = !saved || (more && !l.length) ? 'Opening…' : have.length ? 'No report fits these filters.' : 'No reports yet. At the end of a shift, press Save Endorsement in Task Allocation and Reports.'; read(l.find((x) => open1 && of(x) === of(open1) && x.n === open1.n) || l[0] || null);
    }
    list(); if (saved && !more) return; more = true; team.reports((l, on) => { saved = [...l].sort((a, b) => b.date.localeCompare(a.date) || b.shift.localeCompare(a.shift)); more = on; if (box.isConnected) { if (document.activeElement === who) return; list(); } }).catch((e) => { more = false; none.hidden = false; none.textContent = e.message; toast(e.message, true); });
  }
  // ---- Personal Notes: one page, saved while they type. `kept`: as it is in the Sheet
  let note = null, noteLate = 0; const unnoted = () => !!note && note.text !== note.kept;
  async function keepNote() {
    clearTimeout(noteLate); while (note && note.going) await new Promise((done) => setTimeout(done, 40)); if (!unnoted()) return true; const n = note, t = n.text; n.going = true; say('Saving…');
    try { const now = await team.keepNotes(t, n.kept); if (n.text === t) { n.text = n.kept = now; if (now !== t && n.box && n.box.isConnected) n.box.value = now; } else n.kept = t; say(unnoted() ? 'Typing…' : 'Saved'); return true; }
    catch (e) { say('Not Saved', true); toast(e.message, true); return false; } finally { n.going = false; }
  }
  function drawNotes() {
    const box = el('div', 'sd-box sd-notes'), t = el('textarea'); t.setAttribute('aria-label', 'Personal Notes'); t.maxLength = 48000; t.readOnly = true; t.placeholder = 'Opening…'; box.append(el('h2', 'h2', 'Personal Notes'), el('p', 'sd-rby', 'Only for you. They are not in any report, and other shift leads don’t see them here.'), t); body.append(box);
    const fill = () => { note.box = t; t.value = note.text; t.readOnly = false; t.placeholder = 'Type Your Notes Here'; }; t.oninput = () => { if (!note) return; note.text = t.value; say('Typing…'); clearTimeout(noteLate); noteLate = setTimeout(keepNote, 1200); };
    if (note) fill(); else team.notes().then((x) => { if (!box.isConnected) return; note = { text: x, kept: x }; fill(); }).catch((e) => { t.placeholder = e.message; toast(e.message, true); });
  }
  // ---- How Tos And FAQs, from the settings: one list for everybody, which everybody can change. `B`: whose Sheet it is. What is not changed is as it is here.
  const OWNERS = 'For You, The Owner', guideOf = (B) => [
    ['Your Shift', [
      ['begin', 'How do I begin a shift?', 'Open Task Allocation and Reports and choose the Date and the Shift. Start opens the shift that is on now.'],
      ['boxes', 'How do I fill in the boxes?', 'Type or paste one name on each line, like “Full Name - 15 mins”. The reports on the same page follow what you type.'],
      ['save', 'Do I have to save?', 'No. It saves by itself while you type, and the upper right says Saved. If it says Not Saved, check your internet and type again.'],
      ['wording', 'Can I change the wording of a report?', 'Yes. Type in the report itself. Undo Edit takes back your last change, and Reset takes back all of them.'],
      ['slack', 'Where are the messages for Slack?', 'In Templates, beside Task Allocation. Copy takes the whole text, and Edit Wording changes how it begins.'],
      ['present', 'How do I show the endorsement in a meeting?', 'Press Present. The arrow keys go from slide to slide, and Escape closes it.'],
      ['endorse', 'How do I hand in my endorsement?', 'Press Save Endorsement. It goes to Daily Endorsement Reports, where every shift lead can read it. If you change something later, press it again: that is a new version, and the one before stays.']]],
    ['Working Together', [
      ['share', 'How do two of us work on the same shift?', 'Press Share This Shift, tick who works on it with you, then press Share. A tab with that shift shows at the top of their page in a few seconds, with no refresh. They click it.'],
      ['held', 'Why can’t I type in a box?', 'Somebody else is typing there, and the box says who. It opens again when they are done.'],
      ['stop', 'How do I stop sharing?', 'Press the same button, now called Shared With, then Stop Sharing. It also ends by itself 3 hours after the shift. What you both typed stays.'],
      ['message', 'How do I message another shift lead?', 'Open Messages and choose a name, a group or All Shift Leads. Enter sends, and Shift + Enter makes a new line.'],
      ['group', 'How do I make a group?', 'In Messages, press New Group, type a name and tick who is in it. Everybody in the group can change it with Edit Group, and leave it there.']]],
    ['Privacy', [
      ['desk', 'Who sees my desk?', `You, and ${B}, who can open it to help you. A change they make has their name on it. Other shift leads see only a shift that you share with them.`],
      ['notes', 'Who sees my notes and messages?', `Your Personal Notes show only on your own page, and a message only to who it is for. They are kept in the Google Sheet of ${B}, who could open them there.`]]],
    ['Passwords And Problems', [
      ['password', 'How do I change my password?', 'On your page, press the gear, then Change Password.'],
      ['forgot', 'I forgot my password. What now?', `Ask ${B} for a new code. On the login page, press First Time, Or Forgot It, enter the code and choose a new password. Your work stays.`],
      ['locked', 'Why does it ask for my password again?', 'It locks after 5 hours with no activity. Lock at the top does it at once, for a computer that others use too.'],
      ['wrong', 'Something doesn’t work. What now?', `Refresh the page first; what says Saved is safe. If it happens again, message ${B}. They can see the error and open your desk.`]]],
    ['More From The Team', []],
    [OWNERS, [
      ['own-access', 'How do I give a shift lead access?', 'In the Shift Desk menu of the Sheet, open SL Access and press Create Code beside their name. Send them the link and the code. A code works once, for 7 days.'],
      ['own-reset', 'Somebody forgot their password. What now?', 'Open SL Access and press Reset beside their name, then send them the new code. Their work stays.'],
      ['own-help', 'How do I help a shift lead with their desk?', 'Click their name at the top. You are only looking until you press Edit. What went wrong on their page is listed in SL Errors.'],
      ['own-update', 'How do I update Shift Desk?', 'Paste the new code in Apps Script and save it. For the link, open Deploy, then Manage deployments, click the pencil, choose New version, and press Deploy. The link stays the same.']]]];
  let faq = null, asked = null;                                                      // (`faq`: what was changed or added, as the Sheet has it; `asked`: the one being written, still there after Close)
  function guide(boss) {
    const { n } = sheet('How Tos And FAQs'), box = el('div', 'sd-faq'), opened = new Set(), MORE = 'More From The Team'; n.classList.add('sd-guide'); n.append(box);
    // every question as it is now: { k, part, q, a, by, when, at, gone, first } (`first`: as it is in here, for one of these)
    const list = () => {
      const rows = new Map((faq ? faq.rows : []).map((x) => [x.k, x])), own = faq ? faq.owner : team.owner, parts = guideOf(boss || 'the owner of the Sheet').filter(([p]) => own || p !== OWNERS), l = parts.flatMap(([part, qs]) => qs.map(([k, q, a]) => { const x = rows.get(k); rows.delete(k); return { q, a, ...(x && x.q ? x : { at: x ? x.at : '' }), k, part, first: true }; }));
      rows.forEach((x) => l.push({ ...x, part: parts.some(([p]) => p === x.part) ? x.part : MORE })); return { parts: parts.map(([p]) => p), l };
    };
    // an address in an answer can be clicked
    const words = (text) => { const p = el('p', 'sd-fa'); String(text).split(/(https:\/\/[^\s<>"]+[^\s<>".,;:!?)])/).forEach((t, i) => { if (!(i % 2)) { p.append(t); return; } const a = el('a', '', t); a.href = t; a.target = '_blank'; a.rel = 'noopener noreferrer'; p.append(a); }); return p; };
    async function keep(x, b) {
      if (b.disabled) return; b.disabled = true;
      try { faq = await team.keepFaq({ k: x.k, part: x.part, q: x.q, a: x.a, gone: !!x.gone }, x.at || ''); if (asked && asked.k === x.k) asked = null; paint(); return; }
      catch (e) { toast(e.message, true); b.disabled = false; try { const m = await team.faqs(); if (m) faq = m; const now = list().l.find((y) => y.k === x.k); if (asked && now && now.at !== asked.at) { asked.at = now.at; asked.theirs = now; paint(); } } catch (_) { /* it is said above */ } }
    }
    function form(x, parts) {
      const f = el('form', 'sd-ff'), row = (name, c) => { const w = el('label', 'sd-field'); c.readOnly = false; w.append(el('span', '', name), c); f.append(w); return c; };
      if (!x.first) { const s = row('Part', el('select')); parts.forEach((p) => { const o = el('option', '', p === OWNERS ? `${p} (Only You See It)` : p); o.value = p; s.append(o); }); s.value = x.part; s.onchange = () => { x.part = s.value; }; }
      const q = row('Question', el('input')), a = row('Answer', el('textarea')); q.type = 'text'; q.maxLength = 300; a.maxLength = 5000; a.rows = 5; q.value = x.q; a.value = x.a; q.oninput = () => { x.q = q.value; }; a.oninput = () => { x.a = a.value; };
      if (x.theirs) f.append(el('p', 'sd-fb', `${x.theirs.by || 'Somebody'} changed it while you were typing. Save puts your text in place of theirs:`), el('p', 'sd-fa', x.theirs.gone ? 'It was removed.' : `${x.theirs.q}\n${x.theirs.a}`));
      const go = btn('Save', 'sm', () => {}), acts = el('div', 'sd-acts'); go.type = 'submit'; acts.append(go, btn('Cancel', 'ghost sm', () => { asked = null; paint(); }));
      if (x.first && x.by) acts.append(btn('Original Text', 'ghost sm', (e) => keep({ ...x, q: '', a: '', gone: false }, e.currentTarget))); if (x.k) acts.append(btn('Remove', 'ghost sm', (e) => { const was = list().l.find((y) => y.k === x.k); keep({ ...was, gone: true, at: x.at }, e.currentTarget); }));
      f.append(acts); f.onsubmit = (e) => { e.preventDefault(); if (!x.q.trim() || !x.a.trim()) { toast('Type both the question and the answer.', true); (x.q.trim() ? a : q).focus(); return; } if (x.k) opened.add(x.k); keep(x, go); }; return f;
    }
    const write = (x) => { asked = x; paint(); const f = box.querySelector('.sd-ff'); f.scrollIntoView({ block: 'nearest' }); f.querySelector('input').focus(); };
    function paint() {
      const { parts, l } = list(), gone = l.filter((x) => x.gone), out = []; if (asked && !asked.k) out.push(form(asked, parts)); else { const add = btn('Add A Question', 'sm', () => write({ k: '', part: MORE, q: '', a: '', at: '' })), top = el('div', 'sd-acts'); add.disabled = !faq; top.append(add); out.push(top); }
      parts.forEach((p) => { const qs = l.filter((x) => x.part === p && !x.gone); if (!qs.length) return; out.push(el('h3', '', p)); qs.forEach((x) => {
        if (asked && asked.k === x.k) { out.push(form(asked, parts)); return; }
        const d = el('details'), foot = el('div', 'sd-fe'), edit = btn('Edit', 'ghost sm', () => write({ ...x })); edit.disabled = !faq; d.open = opened.has(x.k); d.ontoggle = () => { if (d.open) opened.add(x.k); else opened.delete(x.k); }; foot.append(el('small', '', x.by ? `Changed by ${x.by}, ${x.when}` : ''), edit); d.append(el('summary', '', x.q), words(x.a), foot); out.push(d); }); });
      if (gone.length) { const d = el('details', 'sd-gone'); d.open = opened.has(' gone'); d.ontoggle = () => { if (d.open) opened.add(' gone'); else opened.delete(' gone'); }; d.append(el('summary', '', `Removed (${gone.length})`), ...gone.map((x) => { const r = el('div', 'sd-fe'); r.append(el('span', '', x.q), btn('Bring Back', 'ghost sm', (e) => keep({ ...x, ...(x.by ? {} : { q: '', a: '' }), gone: false }, e.currentTarget))); return r; })); out.push(d); }
      box.replaceChildren(...out);
    }
    paint(); team.faqs().then((m) => { if (!m) return; faq = m; if (!box.isConnected) return; const typing = asked && box.contains(document.activeElement) && document.activeElement.matches('.sd-ff *'); if (!typing) paint(); }).catch((e) => toast(e.message, true));
  }
  // ---- Messages: to one shift lead or to all of them. `chat`: as the Sheet gave it; what is typed and not sent stays with the name it is for
  const ALL = 'Everyone', drafts = {}; let chat = null, chatWith = '', chatTo = '', chatNow = null;
  const isGroup = (n) => /^Group \d+$/i.test(n), crew = (n) => (chat ? chat.groups.find((g) => g.id === n) : null), everyone = () => (chat ? [...(chat.all ? [ALL] : []), ...chat.groups.map((g) => g.id), ...chat.mates] : []);
  const talk = (x) => (x[2] === ALL || isGroup(x[2]) ? x[2] : key(x[1]) === key(chat.me) ? x[2] : x[1]), fresh = (n) => (chat ? chat.rows.filter((x) => key(x[1]) !== key(chat.me) && key(talk(x)) === key(n) && x[0] > (chat.seen[key(n)] || 0)) : []), called = (n) => (n === ALL ? 'All Shift Leads' : (crew(n) || { name: n }).name);
  function badge() { const b = document.querySelector('.sd-tabs [data-tab="mail"]'); if (!b) return; const n = chat ? everyone().reduce((s, x) => s + fresh(x).length, 0) : 0; let s = b.querySelector('.sd-new'); if (!n) { if (s) s.remove(); return; } if (!s) { s = el('span', 'sd-new'); b.append(s); } s.textContent = String(n); s.setAttribute('aria-label', `${n} new`); }
  function mailed(m, quiet) {
    const old = chat; chat = m; if (!m) { faq = asked = null; chatWith = ''; Object.keys(drafts).forEach((k) => delete drafts[k]); badge(); return; }
    if (tab === 'mail' && chatNow) chatNow(); const last = !quiet ? m.rows.filter((x) => !(old ? old.rows : []).some((y) => y[0] === x[0]) && fresh(talk(x)).includes(x)).at(-1) : null; badge(); if (last) toast(`${last[1]}${isGroup(last[2]) ? `, ${called(last[2])}` : ''}: ${last[3].replace(/\s+/g, ' ').slice(0, 90)}`);
  }
  // a new group, or one that is changed: its name, and who is in it
  function grouping(g) {
    const { n, close } = sheet(g ? 'Edit Group' : 'New Group'), title = el('input'), w = el('label', 'sd-field'), l = el('div', 'sd-mates'), on = g ? g.who : [], all = [...chat.mates, ...on.filter((x) => key(x) !== key(chat.me) && !chat.mates.some((y) => key(y) === key(x)))].map((name) => { const c = el('input'), m = el('label', 'sd-mate'); c.type = 'checkbox'; c.checked = on.some((x) => key(x) === key(name)); m.append(c, el('span', '', name)); l.append(m); return [c, name, c.checked]; });
    title.type = 'text'; title.maxLength = 40; title.value = g ? g.name : ''; w.append(el('span', '', 'Group Name'), title); n.classList.add('sd-grp');
    const put = async (drop, add, left) => { [go, out].forEach((b) => { b.disabled = true; }); try { const m = await team.group(g ? g.id : '', title.value.trim() || (g ? g.name : ''), add, drop); if (!left) { chatWith = m.group; } close(); mailed(m, true); } catch (e) { toast(e.message, true); [go, out].forEach((b) => { b.disabled = false; }); } };
    const go = btn('Save', '', () => { if (!title.value.trim()) { toast('Type a name for the group.', true); title.focus(); return; } if (!all.some(([c]) => c.checked)) { toast('Choose who is in the group.', true); return; } put(all.filter(([c, , was]) => was && !c.checked).map((x) => x[1]), all.filter(([c, , was]) => !was && c.checked).map((x) => x[1])); }), out = btn('Leave Group', 'ghost', () => put([chat.me], [], true)), acts = el('div', 'sd-acts'); out.hidden = !g; acts.append(go, out);
    n.append(el('p', '', 'Everybody in the group reads and writes in it, and can change it. Somebody who is added later sees the messages from then on.'), w, l, acts); title.focus();
  }
  function drawChat() {
    const box = el('div', 'sd-box sd-chat'), two = el('div', 'sd-ct'), who = el('div', 'sd-cl'), right = el('div', 'sd-cr'), log = el('div', 'sd-log'), form = el('form', 'sd-cf'), t = el('textarea'), none = el('p', 'sd-none', 'Opening…'), title = el('h2', 'h2'); who.setAttribute('role', 'group'); who.setAttribute('aria-label', 'Shift Leads'); log.setAttribute('role', 'log'); log.setAttribute('aria-label', 'Messages'); log.tabIndex = 0;
    t.setAttribute('aria-label', 'Message'); t.placeholder = 'Type A Message'; t.rows = 2; t.maxLength = 4000; const go = btn('Send', '', () => {}); go.type = 'submit'; form.append(t, go); const top = el('div', 'sd-ch'), names = el('small'), change = btn('Edit Group', 'ghost sm', () => { const g = crew(chatWith); if (g) grouping(g); }), side = el('div', 'sd-cs'); top.append(title, names, change); side.append(who, btn('New Group', 'ghost sm', () => grouping(null))); right.append(top, log, form); two.append(side, right); two.hidden = true; box.append(el('h2', 'h2', 'Messages'), none, two); body.append(box);
    t.oninput = () => { drafts[key(chatWith)] = t.value; }; t.onkeydown = (e) => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); form.requestSubmit(); } };
    form.onsubmit = async (e) => { e.preventDefault(); const to = chatWith, x = t.value; if (go.disabled || !x.trim()) return; go.disabled = true; go.textContent = 'Sending…'; try { const m = await team.send(to, x); if (key(drafts[key(to)]) === key(x)) delete drafts[key(to)]; if (chatWith === to && t.value === x) t.value = ''; mailed(m); } catch (err) { toast(err.message, true); } go.disabled = false; go.textContent = 'Send'; };
    let shown = ''; const paint = chatNow = () => {
      if (!box.isConnected) { chatNow = null; return; } none.hidden = true; two.hidden = false; const all = everyone(); if (chatTo && !all.some((n) => key(n) === key(chatTo))) toast(`You can’t message ${chatTo} from here.`, true); chatTo = ''; if (!all.some((n) => key(n) === key(chatWith))) chatWith = all.find((n) => fresh(n).length) || all[0] || ''; if (!chatWith) { two.hidden = true; none.hidden = false; none.textContent = 'There is nobody to write to yet.'; return; }
      const l = chat.rows.filter((x) => key(talk(x)) === key(chatWith)), low = log.scrollHeight - log.scrollTop - log.clientHeight < 60 || shown !== chatWith; const last = l.length ? l[l.length - 1][0] : 0; if (fresh(chatWith).length && !document.hidden) { chat.seen[key(chatWith)] = last; team.seen(chatWith, last); }
      who.replaceChildren(...all.map((n) => { const b = el('button', 'sd-cw', called(n)), k = fresh(n).length; b.type = 'button'; b.setAttribute('aria-pressed', String(n === chatWith)); if (k) { const s = el('span', 'sd-new', String(k)); s.setAttribute('aria-label', `${k} new`); b.append(s); } b.onclick = () => { chatWith = n; t.value = drafts[key(n)] || ''; paint(); badge(); t.focus(); }; return b; }));
      title.textContent = called(chatWith); { const g = crew(chatWith); change.hidden = names.hidden = !g; names.textContent = g ? g.who.map((x) => (key(x) === key(chat.me) ? 'You' : x)).join(', ') : ''; } let day = ''; log.replaceChildren(...l.flatMap((x) => { const d = new Date(x[0]), on = d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' }), mine = key(x[1]) === key(chat.me), m = el('div', `sd-m${mine ? ' me' : ''}`); m.append(el('small', '', `${mine ? 'You' : x[1]}, ${d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}`), el('p', '', x[3])); if (on === day) return [m]; day = on; return [el('p', 'sd-day', on), m]; })); if (!l.length) log.append(el('p', 'sd-none', 'No messages yet.')); if (low) log.scrollTop = log.scrollHeight;
      if (shown !== chatWith) t.value = drafts[key(chatWith)] || ''; shown = chatWith; badge();
    };
    if (chat) paint(); else team.mail().then((m) => { if (m) { chat = m; paint(); } }).catch((e) => { none.textContent = e.message; toast(e.message, true); });
  }
  document.addEventListener('visibilitychange', () => { if (!document.hidden && tab === 'mail' && chatNow && chat) chatNow(); });
  // ---- for the owner: what went wrong at the shift leads'
  function drawErrs() {
    const box = el('div', 'sd-box sd-reps'), t = el('table', 'sd-table'), hd = el('thead'), hr = el('tr'), tb = el('tbody'), none = el('p', 'sd-none', 'Opening…'); ['When', 'Shift Lead', 'What They Were Doing', 'Message'].forEach((x) => { const h = el('th', '', x); h.scope = 'col'; hr.append(h); }); hd.append(hr); t.append(hd, tb); t.hidden = true; box.append(el('h2', 'h2', 'SL Errors'), t, none); body.append(box);
    team.errors().then((l) => { l.forEach((x) => { const r = el('tr'); r.append(...x.map((y) => el('td', '', y))); tb.append(r); }); t.hidden = !l.length; none.hidden = !!l.length; none.textContent = 'No errors.'; }).catch((e) => { none.textContent = e.message; });
  }
  // What is typed in for a shift's report saves itself, a moment after the last letter.
  let late = 0, soon = false; const BLANK = { poc: '', leaves: '', vr: '', rdot: '', lates: '', ob: '', fyi: '', huddle: null, backlog: null, notable: null, edit: null, ends: null, narr: null, slides: null };
  const pack = (t) => Object.fromEntries(Object.keys(BLANK).map((k) => [k, k === 'slides' ? t[k] || null : k === 'edit' || k === 'ends' || k === 'narr' ? (t[k] ? { base: t[k].base, text: t[k].text } : null) : k in desk.starts ? (t[k] == null || t[k] === desk.starts[k] ? null : t[k]) : (t[k] || '').trim() ? t[k] : '']));
  const unkept = () => !!typed && JSON.stringify(pack(typed)) !== JSON.stringify(pack(desk.alloc[typed.id] || BLANK));
  async function flush() { clearTimeout(late); soon = false; if (!await keepNote()) return false; if (desk && desk.view) return true; while (busy) await new Promise((done) => setTimeout(done, 40)); if (!unkept()) { if (state.textContent === 'Typing…') say('Saved'); return true; } return keep({ alloc: { ...desk.alloc, [typed.id]: pack(typed) } }); }
  // The open filters close by a tap beside them, or Escape. (The path: a tapped choice is drawn anew, and no longer in the page by now.)
  document.addEventListener('click', (e) => { if (panel && panel.at.isConnected && !e.composedPath().includes(panel.at)) panel.close(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && panel && panel.at.isConnected && !document.querySelector('.sd-sheet')) panel.close(); });
  function draw() {
    document.querySelectorAll('.sd-tabs [data-tab]').forEach((b) => { const on = b.dataset.tab === (tab === 'people' ? 'board' : tab); b.setAttribute('aria-selected', String(on)); b.classList.toggle('on', on); }); body.replaceChildren();
    if (tab === 'task') drawTask(); else if (tab === 'board') drawBoard(); else if (tab === 'ob') drawOb(); else if (tab === 'reps') drawReps(); else if (tab === 'notes') drawNotes(); else if (tab === 'mail') drawChat(); else if (tab === 'errs') drawErrs(); else drawPeople();
  }
  document.querySelectorAll('.sd-tabs [data-tab]').forEach((b) => { b.onclick = async () => { if (!desk || !await flush()) return; tab = b.dataset.tab; if (tab === 'reps') saved = null; if (tab === 'notes') note = null; draw(); if (tab !== 'task' && tab !== 'reps' && tab !== 'notes' && tab !== 'mail' && tab !== 'errs' && await send(null, 'Reading Sources…', '', '')) draw(); }; });      // (a Sheet can be changed beside it: the dashboard is always of what is there now)
  addEventListener('beforeunload', (e) => { if (desk && (unkept() || unnoted())) { flush(); e.preventDefault(); } });
  /* Another desk in this page (`anew`), or this one again, with what somebody else changed in it: only while nothing is being typed or shown over it. */
  if (window.shiftDesk) Object.assign(window.shiftDesk, { flush, guide, mailed, chatting: () => tab === 'mail', write: async (n) => { if (!desk || !await flush()) return; tab = 'mail'; chatWith = chatTo = n; draw(); }, openId: () => (tab === 'task' && typed ? typed.id : ''), again: async (anew) => {
    // somebody else on the same shift: what they changed comes in around the box that is being typed in
    const a = document.activeElement, p = a && a.tagName === 'TEXTAREA' && body.contains(a) ? a.closest('.sd-pg') : null; if (!anew && (p || (desk && typed && (desk.only || (desk.shared || {})[typed.id]))) && !busy && desk && typed && tab === 'task' && view === 'alloc' && soft && !unkept() && !document.querySelector('.sl, .sd-sheet')) {
      const box = p ? (/pg-(\w+)/.exec(p.className) || [])[1] : '', id = typed.id, said = state.textContent; if (!await send({ at: { id, box } }, said, said, said)) return false; if (!typed || typed.id !== id) return true;
      const x = desk.alloc[id] || BLANK; Object.keys(BLANK).forEach((k) => { if (k !== box) typed[k] = x[k] ?? BLANK[k]; }); soft(); return true;
    }
    if (!anew && (busy || !desk || unkept() || unnoted() || document.querySelector('.sl, .sd-sheet') || (body.contains(document.activeElement) && /^(input|textarea|select)$/i.test(document.activeElement.tagName)))) return false; while (busy) await new Promise((done) => setTimeout(done, 40));
    if (anew) { document.querySelectorAll('.sl, .sd-sheet').forEach((x) => x.remove()); document.documentElement.classList.remove('sheet-open'); clearTimeout(late); typed = job = look = saved = open1 = note = null; tried.clear(); dateAt = ''; if (tab === 'people') tab = 'board'; body.replaceChildren(el('p', 'me-empty', 'Opening…')); }
    if (!await send(null, 'Opening…', '', 'Not Opened')) { if (anew) body.replaceChildren(el('p', 'me-empty', 'That didn’t open. Please try again.')); return false; } typed = null; draw(); return true;
  } });
  store().then((j) => { ({ rev, desk } = j); draw(); }).catch((e) => { body.replaceChildren(el('p', 'me-empty', e.message)); });
})();
